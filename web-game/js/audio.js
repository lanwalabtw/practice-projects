// Процедурный звуковой движок на Web Audio API (без внешних аудиофайлов)
class SoundFX {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  toggle() {
    this.muted = !this.muted;
    return this.muted;
  }

  tone(freq, endFreq, dur, type = 'sine', gainVal = 0.08) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + dur);
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + dur);
  }

  laser() { this.tone(760, 210, 0.08, 'triangle', 0.05); }
  enemyHit() { this.tone(240, 120, 0.05, 'square', 0.03); }
  explode(big = false) {
    this.tone(big ? 160 : 210, 32, big ? 0.42 : 0.2, 'sawtooth', big ? 0.11 : 0.07);
    if (big) this.tone(90, 25, 0.5, 'triangle', 0.09);
  }
  powerup() {
    this.tone(440, 660, 0.09, 'sine', 0.08);
    setTimeout(() => this.tone(660, 990, 0.12, 'sine', 0.08), 70);
  }
  playerHit() { this.tone(180, 45, 0.28, 'sawtooth', 0.12); }
  waveUp() {
    this.tone(330, 520, 0.12, 'triangle', 0.07);
    setTimeout(() => this.tone(520, 780, 0.18, 'triangle', 0.07), 110);
  }
}

window.sfx = new SoundFX();
