// Keyboard and mouse input: WASD/arrows to run, click a corridor to auto-walk there,
// right-click or E for Sonar Pulse, X to wait for echo to fade, R restart, M mute.

const KEY_DIRS = {
  ArrowUp: { dx: 0, dy: -1 }, KeyW: { dx: 0, dy: -1 },
  ArrowDown: { dx: 0, dy: 1 }, KeyS: { dx: 0, dy: 1 },
  ArrowLeft: { dx: -1, dy: 0 }, KeyA: { dx: -1, dy: 0 },
  ArrowRight: { dx: 1, dy: 0 }, KeyD: { dx: 1, dy: 0 },
};

/**
 * Wire DOM events to game callbacks. Held movement keys are exposed as `heldDir()`
 * so the game loop can step at its own cadence instead of the OS key-repeat rate.
 */
export function attachInput(canvas, handlers) {
  const held = [];
  const press = (code) => { if (!held.includes(code)) held.push(code); };
  const release = (code) => {
    const i = held.indexOf(code);
    if (i >= 0) held.splice(i, 1);
  };

  window.addEventListener('keydown', (event) => {
    if (KEY_DIRS[event.code] || event.code === 'Space') event.preventDefault();
    if (event.repeat) return;
    if (KEY_DIRS[event.code]) { press(event.code); handlers.onDirection(KEY_DIRS[event.code]); }
    else if (event.code === 'KeyE' || event.code === 'Space') handlers.onSonar();
    else if (event.code === 'KeyX' || event.code === 'Period') handlers.onWait();
    else if (event.code === 'KeyR') handlers.onRestart();
    else if (event.code === 'KeyM') handlers.onMute();
    else if (event.code === 'Enter') handlers.onConfirm();
    else if (event.code === 'Digit1') handlers.onDifficulty('easy');
    else if (event.code === 'Digit2') handlers.onDifficulty('medium');
    else if (event.code === 'Digit3') handlers.onDifficulty('large');
    else if (event.code === 'KeyN') handlers.onNewSeed();
    else if (event.code === 'KeyH' || event.code === 'Escape') handlers.onHelp();
  });
  window.addEventListener('keyup', (event) => release(event.code));
  window.addEventListener('blur', () => { held.length = 0; });

  const toStage = (event) => {
    const rect = canvas.getBoundingClientRect();
    return {
      px: ((event.clientX - rect.left) / rect.width) * canvas.width,
      py: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  };
  canvas.addEventListener('pointerdown', (event) => {
    const { px, py } = toStage(event);
    if (event.button === 2) handlers.onSonarAt(px, py);
    else handlers.onClick(px, py);
  });
  canvas.addEventListener('pointermove', (event) => {
    const { px, py } = toStage(event);
    handlers.onHover(px, py);
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  return {
    heldDir() {
      for (let i = held.length - 1; i >= 0; i -= 1) {
        if (KEY_DIRS[held[i]]) return KEY_DIRS[held[i]];
      }
      return null;
    },
  };
}
