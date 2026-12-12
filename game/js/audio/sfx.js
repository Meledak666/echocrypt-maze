// Procedural WebAudio sound: soft stone steps, crystal chimes for seals, a sonar
// sweep and a small win arpeggio. No audio files, nothing fetched, starts on first input.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  /** Create/resume the context inside a user gesture (browser autoplay rule). */
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  tone(freq, dur, { type = 'sine', gain = 0.08, slideTo = null, delay = 0 } = {}) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const amp = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    amp.gain.setValueAtTime(gain, t0);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(amp).connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  step() { this.tone(150 + Math.random() * 40, 0.07, { type: 'triangle', gain: 0.035 }); }
  bump() { this.tone(84, 0.12, { type: 'square', gain: 0.04, slideTo: 60 }); }
  echoHard() { this.tone(1180, 0.16, { type: 'sine', gain: 0.03, slideTo: 760 }); }
  shard() { this.tone(1560, 0.14, { gain: 0.05 }); this.tone(2090, 0.18, { gain: 0.035, delay: 0.05 }); }
  seal() { [660, 880, 1320].forEach((f, i) => this.tone(f, 0.32, { gain: 0.06, delay: i * 0.09 })); }
  gateOpen() { [392, 587, 784, 1175].forEach((f, i) => this.tone(f, 0.5, { type: 'triangle', gain: 0.07, delay: i * 0.11 })); }
  sonar() { this.tone(420, 0.7, { gain: 0.06, slideTo: 1680 }); }
  drift() { this.tone(300, 0.22, { type: 'sawtooth', gain: 0.025, slideTo: 620 }); }
  lantern() { this.tone(980, 0.3, { type: 'triangle', gain: 0.06, slideTo: 1470 }); }
  win() { [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, 0.55, { type: 'triangle', gain: 0.08, delay: i * 0.13 })); }
}
