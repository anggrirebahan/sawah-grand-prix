// audio.js — every sound is synthesized with WebAudio: engine hum that follows
// speed, countdown beeps, item jingles, boost whoosh, hit thud and a light
// pentatonic gamelan-style loop under the race. No audio files, no network.
export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    this.startEngine();
    this.startMusic();
  }

  startEngine() {
    const ctx = this.ctx;
    this.engineOsc = ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.value = 55;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 620;
    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0.0;
    this.engineOsc.connect(filter).connect(this.engineGain).connect(this.master);
    this.engineOsc.start();
  }

  // speedRatio 0..1.2, boosting lifts the pitch like a little two-stroke.
  setEngine(speedRatio, boosting) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.engineOsc.frequency.setTargetAtTime(52 + speedRatio * 165 + (boosting ? 38 : 0), t, 0.06);
    this.engineGain.gain.setTargetAtTime(0.028 + speedRatio * 0.05, t, 0.1);
  }

  tone(freq, dur, type = 'sine', gain = 0.16, when = 0, slideTo = null) {
    if (!this.ctx) return;
    const ctx = this.ctx, t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g).connect(this.master);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }

  noise(dur, gain = 0.14, freq = 900) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const buffer = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const src = ctx.createBufferSource(); src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass'; filter.frequency.value = freq;
    const g = ctx.createGain(); g.gain.value = gain;
    src.connect(filter).connect(g).connect(this.master);
    src.start();
  }

  countdown(final) { this.tone(final ? 880 : 440, final ? 0.55 : 0.22, 'square', 0.14); }
  pickup() { [660, 880, 1320].forEach((f, i) => this.tone(f, 0.16, 'triangle', 0.15, i * 0.07)); }
  boost() { this.noise(0.55, 0.16, 1400); this.tone(300, 0.5, 'sawtooth', 0.05, 0, 900); }
  shieldUp() { this.tone(520, 0.35, 'sine', 0.14, 0, 1040); }
  throwShot() { this.noise(0.3, 0.1, 700); }
  hit() { this.tone(140, 0.4, 'square', 0.18, 0, 60); this.noise(0.3, 0.16, 300); }
  blocked() { this.tone(980, 0.25, 'triangle', 0.16); this.tone(1470, 0.3, 'triangle', 0.12, 0.08); }
  lap() { [784, 988, 1175].forEach((f, i) => this.tone(f, 0.22, 'triangle', 0.14, i * 0.1)); }
  finish() { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => this.tone(f, 0.34, 'triangle', 0.16, i * 0.16)); }
  driftCharge(level) { if (level > 0.98) this.tone(1560, 0.12, 'sine', 0.08); }

  // A gentle slendro-flavoured loop: metallophone plucks over a soft gong.
  startMusic() {
    const scale = [523.25, 587.33, 698.46, 783.99, 880.0, 1046.5];
    const melody = [0, 2, 4, 3, 2, 4, 5, 4, 2, 3, 1, 2, 0, 2, 3, 2];
    let step = 0;
    this.musicTimer = setInterval(() => {
      if (!this.ctx || this.muted) return;
      const note = scale[melody[step % melody.length]];
      this.tone(note, 0.5, 'triangle', 0.045);
      this.tone(note * 2, 0.22, 'sine', 0.016);
      if (step % 8 === 0) this.tone(130.81, 1.6, 'sine', 0.07); // gong
      if (step % 4 === 2) this.noise(0.05, 0.012, 5200); // soft shaker
      step++;
    }, 295);
  }
}
