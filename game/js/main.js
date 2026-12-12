// ECHOCRYPT — a maze where your footsteps harden into walls.
// Game state machine (title / play / victory), movement and echo rules, click-to-walk
// routing, sonar, pickups and scoring. Rendering lives in render/ and ui/.
import { SoundBank } from './audio/sfx.js';
import { attachInput } from './core/input.js';
import { STAGE, tileGeometry } from './core/layout.js';
import { startLoop } from './core/loop.js';
import { Player } from './entities/player.js';
import { EchoTrail } from './maze/echoTrail.js';
import { FogOfWar } from './maze/fog.js';
import { DIFFICULTIES, generateMaze, hashSeed, mulberry32 } from './maze/generator.js';
import { findPath, isFloor, keyOf } from './maze/pathfinding.js';
import { SealGate } from './maze/sealGate.js';
import { drawWorld } from './render/worldRenderer.js';
import { stageShot } from './shots.js';
import { computeScore, rankFor } from './systems/score.js';
import { SONAR_COST_SECONDS, SONAR_RADIUS, SonarPulse } from './systems/sonar.js';
import { RunTimer } from './systems/timer.js';
import { drawFooter, drawSidebar, drawTopBar, sonarButtonRect } from './ui/hud.js';
import { drawHelp, drawTitle, drawVictory, titleButtons, victoryButtons } from './ui/screens.js';

const STEP_CADENCE = 0.145;

class EchocryptGame {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.sound = new SoundBank();
    this.screen = 'title';
    this.difficulty = 'medium';
    this.seed = 731947;
    this.seedLabel = '731947';
    this.now = 0;
    this.frozen = false;
    this.help = false;
    this.hoverId = null;
    this.hoverTile = null;
    this.message = null;
    this.result = null;
    this.particles = [];
    this.pathPreview = [];
    this.autoPath = [];
    this.autoTarget = null;
    this.pendingTarget = null; // clicked route waiting for echo to melt
    this.autoVisits = new Map(); // loop guard for click-to-walk
    this.stepCooldown = 0;
    this.queuedDir = null;
    this.mapPercent = 0;
    this.liveScore = 0;
    this.shardsCollected = 0;
    this.titleTrail = null;
    this.input = null;
  }

  get difficultyLabel() {
    return (DIFFICULTIES[this.difficulty] || DIFFICULTIES.medium).label;
  }

  /** Build a fresh crypt and reset every system; shared by title and runs. */
  buildCrypt(difficulty, seed, seedLabel) {
    this.difficulty = difficulty;
    this.seed = seed;
    this.seedLabel = seedLabel;
    this.maze = generateMaze(difficulty, seed);
    this.fog = new FogOfWar(this.maze);
    this.echo = new EchoTrail();
    this.gate = new SealGate(this.maze);
    this.player = new Player(this.maze.start);
    this.timer = new RunTimer();
    this.sonar = new SonarPulse();
    this.particles = [];
    this.pathPreview = [];
    this.autoPath = [];
    this.autoTarget = null;
    this.pendingTarget = null;
    this.message = null;
    this.result = null;
    this.shardsCollected = 0;
    this.rand = mulberry32(seed ^ 0x9e3779b9);
    this.refreshStats();
  }

  setupTitle(difficulty, seed, seedLabel) {
    this.buildCrypt(difficulty, seed, seedLabel);
    this.screen = 'title';
    this.titleTrail = findPath(this.maze, this.maze.start, this.maze.exit);
    if (this.titleTrail) this.titleTrail.unshift({ ...this.maze.start });
    // The cover shows the whole crypt lit, golden thread and portal included.
    for (let y = 0; y < this.maze.height; y += 1) {
      for (let x = 0; x < this.maze.width; x += 1) this.fog.seen.add(keyOf(x, y));
    }
    this.refreshStats();
    this.liveScore = 0; // no score before the run starts
  }

  startRun(difficulty, seed, seedLabel) {
    this.buildCrypt(difficulty, seed, seedLabel);
    this.screen = 'play';
    this.titleTrail = null;
    this.fog.revealAround(this.player.x, this.player.y, 5);
    this.timer.start();
    this.refreshStats();
    this.showMessage('Collect 3 seals — mind the echo behind you', '#a78bfa', 3.2);
  }

  showMessage(text, colour = '#38bdf8', seconds = 2.6) {
    this.message = { text, colour, until: this.now + seconds };
  }

  refreshStats() {
    this.mapPercent = this.fog.exploredPercent();
    const score = computeScore({
      difficulty: this.difficulty,
      time: this.timer.total,
      steps: this.timer.steps,
      seals: this.gate.collected,
      shards: this.shardsCollected,
      mapPercent: this.mapPercent,
      finished: this.screen === 'win',
    });
    this.liveScore = score.total;
    return score;
  }

  burst(x, y, colour, count = 16, speed = 2.6) {
    for (let i = 0; i < count; i += 1) {
      const a = this.rand() * Math.PI * 2;
      const v = (0.4 + this.rand() * 0.9) * speed;
      this.particles.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.7,
        bornAt: this.now, life: 0.55 + this.rand() * 0.6,
        size: 2.4 + this.rand() * 3.2, colour,
      });
    }
  }

  /**
   * One attempted step. Walls and hardened echo refuse with a bump; fresh echo is
   * walkable; the locked portal refuses until the seals are in. Returns true if moved.
   */
  stepDirection(dx, dy, simulated = false) {
    if (this.screen !== 'play') return false;
    const nx = this.player.x + dx;
    const ny = this.player.y + dy;
    if (!isFloor(this.maze, nx, ny)) {
      this.player.bump(dx, dy);
      if (!simulated) this.sound.bump();
      this.stepCooldown = 0.2;
      return false;
    }
    if (this.echo.isHard(nx, ny, this.timer.steps, this.now)) {
      this.player.bump(dx, dy);
      if (!simulated) this.sound.echoHard();
      this.showMessage('Hardened echo wall — it fades in a few seconds (X to wait)', '#38bdf8', 2.2);
      this.stepCooldown = 0.2;
      return false;
    }
    if (this.gate.isExit(nx, ny) && !this.gate.isOpen) {
      this.player.bump(dx, dy);
      if (!simulated) this.sound.bump();
      this.showMessage(`Portal chained — ${this.gate.remaining} seal${this.gate.remaining === 1 ? '' : 's'} still hidden`, '#34d399', 2.4);
      this.stepCooldown = 0.2;
      return false;
    }
    const originX = this.player.x;
    const originY = this.player.y;
    this.moveInto(nx, ny, simulated);
    // Drift chevrons slide the runner one extra tile, once, if the way is clear —
    // but never bounce them straight back onto the tile they just came from.
    const drift = this.maze.drifts.get(keyOf(nx, ny));
    if (drift && this.screen === 'play') {
      const tx = nx + drift.dx;
      const ty = ny + drift.dy;
      if (!(tx === originX && ty === originY) && isFloor(this.maze, tx, ty)
        && !this.echo.isHard(tx, ty, this.timer.steps, this.now)
        && !(this.gate.isExit(tx, ty) && !this.gate.isOpen)) {
        if (!simulated) this.sound.drift();
        this.showMessage('Drift tile!', '#f472b6', 1.1);
        this.moveInto(tx, ty, simulated);
      }
    }
    this.stepCooldown = STEP_CADENCE;
    return true;
  }

  /** Commit a move: echo behind, fog ahead, pickups, portal. */
  moveInto(nx, ny, simulated) {
    this.echo.leave(this.player.x, this.player.y, this.timer.steps, this.now);
    this.player.stepTo(nx, ny);
    if (simulated) this.player.teleport(nx, ny);
    this.timer.countStep();
    this.fog.revealAround(nx, ny, 5);
    if (!simulated) this.sound.step();

    const seal = this.gate.collectAt(nx, ny);
    if (seal) {
      this.burst(nx, ny, '#c4b5fd', 26, 3.2);
      if (!simulated) this.sound.seal();
      if (this.gate.isOpen) {
        this.showMessage('All seals collected — the portal is OPEN!', '#34d399', 3.4);
        if (!simulated) this.sound.gateOpen();
        this.burst(this.gate.exit.x, this.gate.exit.y, '#6ee7b7', 34, 3.6);
      } else {
        this.showMessage(`Seal ${this.gate.collected} of ${this.gate.total} collected`, '#a78bfa', 2.6);
      }
    }
    const shard = this.maze.shards.find((s) => !s.taken && s.x === nx && s.y === ny);
    if (shard) {
      shard.taken = true;
      this.shardsCollected += 1;
      this.burst(nx, ny, '#7dd3fc', 14, 2.4);
      if (!simulated) this.sound.shard();
    }
    const lantern = this.maze.lanterns.find((s) => !s.taken && s.x === nx && s.y === ny);
    if (lantern) {
      lantern.taken = true;
      this.echo.hastenFade();
      this.burst(nx, ny, '#fcd34d', 20, 2.8);
      if (!simulated) this.sound.lantern();
      this.showMessage('Lantern lit — your echo now fades faster', '#fbbf24', 2.8);
    }
    this.refreshStats();
    if (this.gate.isExit(nx, ny) && this.gate.isOpen) this.finishRun(simulated);
  }

  finishRun(simulated) {
    this.screen = 'win';
    this.timer.stop();
    this.autoPath = [];
    this.pathPreview = [];
    const score = this.refreshStats();
    const rank = rankFor(score, this.difficulty);
    const flavour = {
      S: 'The crypt barely had time to remember you.',
      A: 'A clean thread through the dark.',
      B: 'Out — with a few echoes still glowing behind you.',
      C: 'Out at last. The walls know your name now.',
    }[rank];
    this.result = {
      time: this.timer.total,
      steps: this.timer.steps,
      mapPercent: this.mapPercent,
      shards: this.shardsCollected,
      pulses: this.sonar.pulses,
      score,
      rank,
      flavour,
    };
    this.burst(this.player.x, this.player.y, '#6ee7b7', 42, 4.2);
    this.burst(this.player.x, this.player.y, '#fcd34d', 30, 3.2);
    if (!simulated) this.sound.win();
  }

  /** Sonar Pulse: map through walls for +3 seconds. */
  fireSonar(simulated = false) {
    if (this.screen !== 'play') return false;
    if (!this.sonar.fire(this.player.x, this.player.y, this.now)) {
      if (!simulated) this.showMessage('Sonar still recharging…', '#38bdf8', 1.2);
      return false;
    }
    this.timer.addPenalty(SONAR_COST_SECONDS);
    const fresh = this.fog.sonarReveal(this.player.x, this.player.y, SONAR_RADIUS);
    if (!simulated) this.sound.sonar();
    this.showMessage(`Sonar mapped ${fresh} new tiles  ·  +${SONAR_COST_SECONDS}.0s`, '#38bdf8', 2.4);
    this.refreshStats();
    return true;
  }

  waitInPlace() {
    if (this.screen !== 'play') return;
    this.autoPath = [];
    this.pathPreview = [];
    this.showMessage('Waiting for echo to fade…', '#fbbf24', 1.4);
  }

  /** Simulated seconds for screenshot staging: clock, echo ageing, no rendering. */
  advanceSim(dt) {
    this.now += dt;
    if (this.timer.running) this.timer.elapsed += dt;
    this.echo.prune(this.timer.steps, this.now);
    this.player.update(dt);
    this.refreshStats();
  }

  update(dt) {
    if (this.frozen || this.help) return;
    this.now += dt;
    this.player.update(dt);
    this.timer.update(dt);
    this.echo.prune(this.timer.steps, this.now);
    this.particles = this.particles.filter((p) => this.now - p.bornAt < p.life + 0.1);
    if (this.screen !== 'play') return;
    if (this.pendingTarget && this.autoPath.length === 0) {
      const path = this.routeTo(this.pendingTarget);
      if (path && path.length > 0) {
        this.autoPath = path;
        this.autoTarget = this.pendingTarget;
        this.pathPreview = path;
        this.pendingTarget = null;
        this.showMessage('Echo melted — route open', '#38bdf8', 1.6);
      }
    }
    this.stepCooldown -= dt;
    if (this.stepCooldown > 0) return;

    const held = this.input ? this.input.heldDir() : null;
    const dir = held || this.queuedDir;
    this.queuedDir = null;
    if (dir) {
      this.autoPath = [];
      this.pathPreview = [];
      this.stepDirection(dir.dx, dir.dy);
      return;
    }
    if (this.autoPath.length > 0) {
      const here = keyOf(this.player.x, this.player.y);
      const visits = (this.autoVisits.get(here) || 0) + 1;
      this.autoVisits.set(here, visits);
      if (visits > 12) {
        this.autoPath = [];
        this.pathPreview = [];
        this.pendingTarget = null;
        this.showMessage('Route looped on drift/echo — click a nearer tile', '#f472b6', 2.6);
        return;
      }
      const next = this.autoPath[0];
      const dx = next.x - this.player.x;
      const dy = next.y - this.player.y;
      if (Math.abs(dx) + Math.abs(dy) !== 1 || this.echo.isHard(next.x, next.y, this.timer.steps, this.now)) {
        // Route changed under us (our own echo): replan once, or give up gracefully.
        const replanned = this.autoTarget
          ? findPath(this.maze, this.player, this.autoTarget, this.echo.blockedSet(this.timer.steps, this.now))
          : null;
        if (!replanned || replanned.length === 0) {
          this.pendingTarget = this.autoTarget;
          this.autoPath = [];
          this.pathPreview = [];
          this.showMessage('Echo wall blocks that route — going when it melts', '#38bdf8', 2.4);
          return;
        }
        this.autoPath = replanned;
        this.pathPreview = replanned;
      }
      const step = this.autoPath.shift();
      this.pathPreview = this.autoPath;
      if (!this.stepDirection(step.x - this.player.x, step.y - this.player.y)) {
        this.autoPath = [];
        this.pathPreview = [];
      }
    }
  }

  render(t) {
    const ctx = this.ctx;
    const animT = this.frozen ? 12.34 : t;
    const bg = ctx.createLinearGradient(0, 0, 0, STAGE.height);
    bg.addColorStop(0, '#0a1120');
    bg.addColorStop(0.55, '#070b14');
    bg.addColorStop(1, '#04060c');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, STAGE.width, STAGE.height);
    drawWorld(ctx, this, animT);
    drawSidebar(ctx, this, animT);
    drawTopBar(ctx, this);
    drawFooter(ctx, this);
    if (this.screen === 'title') drawTitle(ctx, this, animT);
    if (this.screen === 'win') drawVictory(ctx, this, animT);
    if (this.help) drawHelp(ctx);
  }

  // ---- pointer / button handling ----
  buttonsForScreen() {
    if (this.screen === 'title') return titleButtons();
    if (this.screen === 'win') return victoryButtons();
    return [];
  }

  buttonAt(px, py) {
    for (const b of this.buttonsForScreen()) {
      if (px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) return b.id;
    }
    const sonar = sonarButtonRect();
    if (px >= sonar.x && px <= sonar.x + sonar.w && py >= sonar.y && py <= sonar.y + sonar.h) return 'sonar';
    return null;
  }

  tileAt(px, py) {
    const geo = tileGeometry(this.maze);
    const x = Math.floor((px - geo.originX) / geo.tile);
    const y = Math.floor((py - geo.originY) / geo.tile);
    return { x, y };
  }

  /** Click-to-walk route: avoid hardened echo and drift tiles when a clean route exists. */
  routeTo(tile) {
    const hard = this.echo.blockedSet(this.timer.steps, this.now);
    const careful = new Set(hard);
    for (const k of this.maze.drifts.keys()) careful.add(k);
    return findPath(this.maze, this.player, tile, careful)
      || findPath(this.maze, this.player, tile, hard);
  }

  onClick(px, py) {
    this.sound.unlock();
    if (this.help) { this.help = false; return; }
    const id = this.buttonAt(px, py);
    if (id) { this.activate(id); return; }
    if (this.screen !== 'play') return;
    const tile = this.tileAt(px, py);
    if (tile.x === this.player.x && tile.y === this.player.y) { this.fireSonar(); return; }
    if (!isFloor(this.maze, tile.x, tile.y)) return;
    if (this.gate.isExit(tile.x, tile.y) && !this.gate.isOpen) {
      this.showMessage(`Portal chained — ${this.gate.remaining} seals still hidden`, '#34d399', 2.2);
      return;
    }
    const path = this.routeTo(tile);
    if (!path || path.length === 0) {
      this.pendingTarget = tile;
      this.showMessage('Echo blocks that route — going when it melts', '#38bdf8', 2.4);
      return;
    }
    this.pendingTarget = null;
    this.autoVisits = new Map();
    this.autoPath = path;
    this.autoTarget = tile;
    this.pathPreview = path;
  }

  onHover(px, py) {
    this.hoverId = this.buttonAt(px, py);
    if (this.screen !== 'play' || this.autoPath.length > 0) return;
    const tile = this.tileAt(px, py);
    if (this.hoverTile && this.hoverTile.x === tile.x && this.hoverTile.y === tile.y) return;
    this.hoverTile = tile;
    if (!isFloor(this.maze, tile.x, tile.y) || (tile.x === this.player.x && tile.y === this.player.y)) {
      this.pathPreview = [];
      return;
    }
    this.pathPreview = this.routeTo(tile) || [];
  }

  activate(id) {
    this.sound.unlock();
    if (id === 'start') this.startRun(this.difficulty, this.seed, this.seedLabel);
    else if (id === 'daily') this.startDaily();
    else if (id === 'again') this.startRun(this.difficulty, this.seed, this.seedLabel);
    else if (id === 'newcrypt') this.newCrypt();
    else if (id === 'sonar') this.fireSonar();
    else if (DIFFICULTIES[id]) this.setDifficulty(id);
  }

  startDaily() {
    const now = new Date();
    const label = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    this.startRun(this.difficulty, hashSeed(`echocrypt-${label}`), `daily ${label}`);
  }

  newCrypt() {
    const seed = Math.floor(Math.random() * 900000) + 100000;
    if (this.screen === 'title') this.setupTitle(this.difficulty, seed, String(seed));
    else this.startRun(this.difficulty, seed, String(seed));
  }

  setDifficulty(id) {
    if (this.screen === 'title') this.setupTitle(id, this.seed, this.seedLabel);
    else this.startRun(id, this.seed, this.seedLabel);
  }
}

function boot() {
  const canvas = document.getElementById('game');
  const status = document.getElementById('status');
  const game = new EchocryptGame(canvas);
  const params = new URLSearchParams(window.location.search);
  const difficulty = DIFFICULTIES[params.get('difficulty')] ? params.get('difficulty') : 'medium';
  const seedParam = params.get('seed');
  const seed = seedParam
    ? (/^\d+$/.test(seedParam) ? Number(seedParam) >>> 0 : hashSeed(seedParam) % 900000 + 100000)
    : 731947;
  game.setupTitle(difficulty, seed, seedParam || '731947');

  game.input = attachInput(canvas, {
    onDirection: (dir) => {
      game.sound.unlock();
      if (game.screen === 'play') {
        game.autoPath = [];
        game.pathPreview = [];
        game.pendingTarget = null;
        if (game.stepCooldown <= 0) game.stepDirection(dir.dx, dir.dy);
        else game.queuedDir = dir;
      }
    },
    onSonar: () => { game.sound.unlock(); game.fireSonar(); },
    onSonarAt: () => { game.sound.unlock(); game.fireSonar(); },
    onWait: () => game.waitInPlace(),
    onRestart: () => { if (game.screen !== 'title') game.startRun(game.difficulty, game.seed, game.seedLabel); },
    onMute: () => {
      const muted = game.sound.toggleMute();
      game.showMessage(muted ? 'Sound off' : 'Sound on', '#94a3b8', 1.2);
    },
    onConfirm: () => {
      game.sound.unlock();
      if (game.screen === 'title') game.startRun(game.difficulty, game.seed, game.seedLabel);
      else if (game.screen === 'win') game.startRun(game.difficulty, game.seed, game.seedLabel);
    },
    onDifficulty: (id) => game.setDifficulty(id),
    onNewSeed: () => game.newCrypt(),
    onHelp: () => { game.help = !game.help; },
    onClick: (px, py) => game.onClick(px, py),
    onHover: (px, py) => game.onHover(px, py),
  });

  const shot = params.get('shot');
  if (shot) stageShot(game, shot);
  if (status) {
    status.textContent = 'ECHOCRYPT: collect three violet seals and reach the emerald portal. '
      + 'Your footsteps harden into walls behind you. WASD or arrows to run, right-click for sonar.';
  }
  window.__echocrypt = game;
  startLoop((dt) => game.update(dt), (t) => game.render(t));
}

boot();
