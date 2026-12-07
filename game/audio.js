// Procedural WebAudio Evoland Synthesizer:
// Era 0 (8-bit B&W): 1-ch square beep
// Era 1 (8-bit Color): NES chiptune arpeggio
// Era 2 (16-bit Sam & Max): Detective jazzy bass + electric piano
// Era 3 (SVGA): Baroque harpsichord chime
// Era 4 (3D Modern): Ethereal ambient chord

export class EraAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.era = '8bit-bw';
  }

  unlock() {
    if (this.muted) return;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setEra(era) {
    this.era = era;
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  _tone(freq, dur, type = 'square', gainVal = 0.08, delay = 0) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(gainVal, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  playClick() {
    this.unlock();
    const wave = this.era === '8bit-bw' || this.era === '8bit-color' ? 'square' : 'triangle';
    this._tone(520, 0.06, wave, 0.05);
  }

  playClue() {
    this.unlock();
    if (this.era === '8bit-bw') {
      this._tone(440, 0.08, 'square', 0.06, 0);
      this._tone(660, 0.12, 'square', 0.06, 0.08);
    } else if (this.era === '3d-webgl') {
      this._tone(392, 0.28, 'sine', 0.06, 0);
      this._tone(587.3, 0.34, 'sine', 0.06, 0.06);
      this._tone(784, 0.42, 'triangle', 0.05, 0.14);
    } else {
      this._tone(523.25, 0.09, 'triangle', 0.07, 0);
      this._tone(659.25, 0.11, 'triangle', 0.07, 0.07);
      this._tone(783.99, 0.16, 'triangle', 0.07, 0.14);
    }
  }

  playSolved() {
    this.unlock();
    const notes = [523.25, 659.25, 783.99, 1046.5];
    const wave = this.era === '8bit-bw' ? 'square' : this.era === 'svga-painterly' ? 'sawtooth' : 'triangle';
    notes.forEach((n, i) => this._tone(n, 0.18, wave, 0.06, i * 0.075));
  }

  playFallacy() {
    this.unlock();
    this._tone(210, 0.14, 'sawtooth', 0.07, 0);
    this._tone(155, 0.24, 'sawtooth', 0.07, 0.12);
  }

  playEvolve() {
    this.unlock();
    // Iconic Evoland-style ascending chest fanfare!
    const notes = [261.63, 329.63, 392.0, 523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this._tone(n, 0.24, i < 3 ? 'square' : 'triangle', 0.07, i * 0.07);
    });
  }
}
