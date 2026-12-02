// Lantern Deep — sound. Everything is synthesised with WebAudio: no audio
// files, no network. A tiny bass pulse loops under play; every game event
// gets its own short voice so the player hears why something happened.
export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.silent = false;
    this.musicTimer = 0;
    this.musicStep = 0;
    this.bassNotes = [55, 55, 65.41, 49];
  }

  ensure() {
    if (this.silent) return;
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    this.ctx = new AudioContext();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.32;
    this.master.connect(this.ctx.destination);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.32;
    return this.muted;
  }

  tone(freq, dur, type, vol, slideTo) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  noise(dur, vol, lowpass) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(t0);
  }

  shoot() {
    this.tone(880, 0.09, 'square', 0.08, 220);
  }

  pickup(combo) {
    const base = 520 * Math.pow(1.059, Math.min(combo, 12));
    this.tone(base, 0.12, 'sine', 0.16);
    this.tone(base * 1.5, 0.14, 'sine', 0.1);
  }

  explode(big) {
    this.noise(big ? 0.5 : 0.28, big ? 0.5 : 0.3, big ? 900 : 1400);
    this.tone(big ? 90 : 140, big ? 0.4 : 0.22, 'sawtooth', 0.2, 40);
  }

  hurt() {
    this.tone(220, 0.3, 'sawtooth', 0.25, 55);
    this.noise(0.2, 0.25, 700);
  }

  dash() {
    this.noise(0.16, 0.16, 3200);
  }

  waveClear() {
    [523, 659, 784, 1047].forEach((f, i) => {
      setTimeout(() => this.tone(f, 0.22, 'triangle', 0.18), i * 90);
    });
  }

  gameOver() {
    [392, 330, 262, 196].forEach((f, i) => {
      setTimeout(() => this.tone(f, 0.4, 'triangle', 0.2), i * 160);
    });
  }

  // Called once per frame while playing: a slow bass pulse, one note per
  // half second, that quickens as the wave number rises.
  updateMusic(dt, wave, playing) {
    if (!this.ctx || this.muted || !playing) return;
    this.musicTimer -= dt;
    if (this.musicTimer > 0) return;
    this.musicTimer = Math.max(0.28, 0.62 - wave * 0.03);
    const note = this.bassNotes[this.musicStep % this.bassNotes.length];
    this.musicStep++;
    this.tone(note, 0.5, 'triangle', 0.1);
  }
}
