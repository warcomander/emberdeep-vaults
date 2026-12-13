// audio-synth.js — procedural WebAudio: steps, bumps, key, gate, portal,
// warden alarm, fanfare and a low vault drone. No audio assets, offline.

export class VaultAudio {
  constructor() { this.ctx = null; this.muted = false; this.drone = null; }

  ensure() {
    if (this.ctx || typeof AudioContext === 'undefined') return;
    try {
      this.ctx = new AudioContext();
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine'; osc.frequency.value = 55;
      gain.gain.value = 0.015;
      osc.connect(gain).connect(this.ctx.destination);
      osc.start();
      this.drone = osc;
    } catch { this.ctx = null; }
  }

  tone(freq, dur = 0.12, type = 'sine', vol = 0.08, slide = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t); osc.stop(t + dur + 0.02);
  }

  step() { this.tone(180 + Math.random() * 40, 0.05, 'triangle', 0.02); }
  bump() { this.tone(90, 0.09, 'square', 0.04, -30); }
  gem() { this.tone(1180, 0.1, 'sine', 0.06); this.tone(1560, 0.14, 'sine', 0.05); }
  key() { [660, 880, 1320].forEach((f, i) => setTimeout(() => this.tone(f, 0.14, 'triangle', 0.07), i * 70)); }
  gate() { this.tone(140, 0.4, 'sawtooth', 0.05, 120); }
  portal() { this.tone(420, 0.3, 'sine', 0.07, 700); }
  dash() { this.tone(300, 0.16, 'sawtooth', 0.03, 500); }
  hurt() { this.tone(220, 0.25, 'square', 0.07, -140); }
  alarm() { this.tone(980, 0.09, 'square', 0.025); }
  freeze() { this.tone(1500, 0.3, 'sine', 0.05, -900); }
  fanfare() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.tone(f, 0.28, 'triangle', 0.08), i * 120)); }
}
