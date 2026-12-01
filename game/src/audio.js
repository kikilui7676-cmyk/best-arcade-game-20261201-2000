// Synthesised sound effects for STARFORGE SALVAGE.
// One clear job: every noise the game makes, built from WebAudio oscillators
// and filtered noise — no audio files, no network, nothing to load.
// The context is created lazily on the first user gesture, so autoplay rules
// never block the game, and every call is safe before that.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.lastShoot = 0;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return true;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.32;
      this.master.connect(this.ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.32;
    return this.muted;
  }

  tone(freqA, freqB, dur, type, vol, delay = 0) {
    if (!this.ensure() || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqA, t0);
    if (freqB !== freqA) osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqB), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  noise(dur, vol, filterFreq, delay = 0) {
    if (!this.ensure() || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(t0);
  }

  // Thin laser tick, rate-limited so a held trigger never becomes a drone.
  shoot() {
    const now = performance.now();
    if (now - this.lastShoot < 45) return;
    this.lastShoot = now;
    this.tone(880, 220, 0.09, 'square', 0.10);
  }

  enemyShoot() {
    this.tone(320, 140, 0.14, 'sawtooth', 0.06);
  }

  explode(big) {
    this.noise(big ? 0.5 : 0.28, big ? 0.5 : 0.32, big ? 900 : 1400);
    this.tone(big ? 160 : 220, 40, big ? 0.45 : 0.25, 'sine', 0.35);
  }

  pickup(comboTier) {
    const base = 660 + Math.min(comboTier, 5) * 90;
    this.tone(base, base * 1.5, 0.08, 'sine', 0.16);
  }

  powerup() {
    [523, 659, 784, 1046].forEach((f, i) => this.tone(f, f, 0.12, 'triangle', 0.16, i * 0.07));
  }

  nova() {
    this.tone(180, 1400, 0.5, 'sawtooth', 0.22);
    this.noise(0.6, 0.4, 2400);
  }

  hit() {
    this.tone(140, 50, 0.3, 'sawtooth', 0.4);
    this.noise(0.25, 0.35, 700);
  }

  waveClear() {
    [392, 523, 659, 784].forEach((f, i) => this.tone(f, f, 0.16, 'triangle', 0.18, i * 0.09));
  }

  bossWarn() {
    this.tone(110, 110, 0.3, 'sawtooth', 0.3);
    this.tone(110, 110, 0.3, 'sawtooth', 0.3, 0.4);
    this.tone(165, 165, 0.5, 'sawtooth', 0.3, 0.8);
  }

  gameOver() {
    [392, 330, 262, 196].forEach((f, i) => this.tone(f, f * 0.97, 0.28, 'triangle', 0.2, i * 0.18));
  }
}
