// Commercial Adventure Audio Engine:
// 1) Ultima II/III retro fanfare + era-evolving ambient soundtrack + footstep/interaction foley (WebAudio)
// 2) Real soma-voice MP3 playback with 60fps karaoke timestamp sync, 30fps jaw lip-sync envelope, and heard-line skip!

const HEARD_KEY = 'aporia_heard_lines_v2';

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.bgmVolume = 0.22;
    this.voiceVolume = 1.0;
    this.era = '2bit-mono';
    this.bgmTimer = null;
    this.bgmStep = 0;

    this.voices = {};
    this.voicesLoaded = false;
    this.activeAudio = null;
    this.activeVoiceId = null;
    this.fallbackStart = 0;
    this.fallbackDuration = 0;
    this.isFallbackTimer = false;

    this.heardSet = new Set();
    try {
      const saved = JSON.parse(localStorage.getItem(HEARD_KEY) || '[]');
      if (Array.isArray(saved)) saved.forEach((id) => this.heardSet.add(id));
    } catch (_) {}
  }

  async loadVoices() {
    if (this.voicesLoaded) return this.voices;
    try {
      const res = await fetch('assets/voices/voices.json');
      if (res.ok) {
        this.voices = await res.json();
        this.voicesLoaded = true;
      }
    } catch (_) {}
    return this.voices;
  }

  ensureCtx() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setMuted(m) {
    this.muted = Boolean(m);
    if (this.activeAudio) this.activeAudio.muted = this.muted;
    if (this.muted && this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    } else if (!this.muted) {
      this.startBgm(this.era);
    }
  }

  isHeard(voiceId) {
    return Boolean(voiceId && this.heardSet.has(voiceId));
  }

  markHeard(voiceId) {
    if (!voiceId) return;
    if (!this.heardSet.has(voiceId)) {
      this.heardSet.add(voiceId);
      try {
        localStorage.setItem(HEARD_KEY, JSON.stringify([...this.heardSet]));
      } catch (_) {}
    }
  }

  getVoiceMeta(voiceId) {
    return this.voices[voiceId] || null;
  }

  stopVoice() {
    if (this.activeAudio) {
      try {
        this.activeAudio.pause();
        this.activeAudio.currentTime = 0;
      } catch (_) {}
      this.activeAudio = null;
    }
    this.activeVoiceId = null;
    this.isFallbackTimer = false;
  }

  /**
   * Play a real soma-voice MP3 clip and notify onEnded cleanly.
   * Falls back to exact duration timer ONLY if browser blocks autoplay before user gesture.
   */
  playVoice(voiceId, onEnded) {
    this.stopVoice();
    const meta = this.getVoiceMeta(voiceId);
    this.activeVoiceId = voiceId;
    const dur = meta ? meta.duration : 3.2;
    this.fallbackDuration = dur;
    this.fallbackStart = performance.now();
    this.isFallbackTimer = false;

    if (!meta || !meta.file) {
      this.isFallbackTimer = true;
      return { duration: dur, meta: null };
    }

    const audio = new Audio(meta.file);
    audio.volume = this.muted ? 0 : this.voiceVolume;
    audio.muted = this.muted;
    audio.preload = 'auto';
    this.activeAudio = audio;

    audio.addEventListener('ended', () => {
      this.markHeard(voiceId);
      if (this.activeVoiceId === voiceId && onEnded) onEnded();
    });

    const p = audio.play();
    if (p && typeof p.catch === 'function') {
      p.catch(() => {
        // Autoplay blocked (e.g. headless test before user click): run exact wallclock karaoke timer
        if (this.activeVoiceId === voiceId) {
          this.isFallbackTimer = true;
          this.fallbackStart = performance.now();
        }
      });
    }
    return { duration: dur, meta };
  }

  /** Exact synchronized playback state for 60fps karaoke & 30fps Blender jaw lip-sync! */
  getVoicePlayback() {
    if (!this.activeVoiceId) return { active: false, time: 0, duration: 1, progress: 0, mouth: 0, finished: true };
    const meta = this.getVoiceMeta(this.activeVoiceId);
    const dur = (this.activeAudio && Number.isFinite(this.activeAudio.duration) && this.activeAudio.duration > 0)
      ? this.activeAudio.duration
      : (meta ? meta.duration : this.fallbackDuration || 3.0);

    let t = 0;
    let finished = false;
    if (this.isFallbackTimer || !this.activeAudio) {
      t = (performance.now() - this.fallbackStart) / 1000;
      if (t >= dur) {
        t = dur;
        finished = true;
      }
    } else {
      t = this.activeAudio.currentTime || 0;
      finished = this.activeAudio.ended || t >= dur - 0.02;
    }

    if (t >= dur * 0.85) {
      this.markHeard(this.activeVoiceId);
    }

    let mouth = 0;
    if (meta && Array.isArray(meta.env) && meta.env.length > 0 && !finished) {
      const idx = Math.min(meta.env.length - 1, Math.max(0, Math.floor(t * 30)));
      mouth = (meta.env[idx] || 0) / 100;
    } else if (!finished) {
      mouth = 0.25 + 0.35 * Math.abs(Math.sin(t * 14));
    }

    return {
      active: true,
      voiceId: this.activeVoiceId,
      time: t,
      duration: dur,
      progress: Math.min(1, Math.max(0, t / Math.max(0.1, dur))),
      mouth,
      finished,
    };
  }

  // --- Retro Foley & Era-Evolving WebAudio BGM ---
  playTone(freq, dur = 0.09, type = 'square', gainVal = 0.08, delay = 0) {
    const ctx = this.ensureCtx();
    if (!ctx || this.muted) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gainVal), now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  playFootstep() {
    const f = 90 + Math.random() * 45;
    this.playTone(f, 0.045, 'triangle', 0.035);
  }

  playClick() {
    this.playTone(540, 0.04, 'square', 0.045);
  }

  playPillTrip() {
    const notes = [220, 277, 330, 440, 554, 659, 880, 1108];
    notes.forEach((f, i) => this.playTone(f, 0.14, 'sawtooth', 0.07, i * 0.075));
  }

  playChestFanfare() {
    const notes = [392, 493.88, 587.33, 783.99, 987.77];
    notes.forEach((f, i) => this.playTone(f, 0.18, 'triangle', 0.09, i * 0.09));
  }

  playFallacyBuzz() {
    this.playTone(135, 0.14, 'sawtooth', 0.08, 0);
    this.playTone(104, 0.20, 'sawtooth', 0.08, 0.11);
  }

  startBgm(era) {
    this.era = era;
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
    if (this.muted) return;

    // Distinct musical themes: Ultima medieval harpsichord -> DMG chip -> Mediterranean 16-bit -> Painterly chamber -> Jazz 3D Cafe!
    const patterns = {
      'title': { bpm: 132, wave: 'square', notes: [293.66, 349.23, 440, 392, 349.23, 329.63, 293.66, 220, 261.63, 329.63, 392, 349.23, 329.63, 293.66, 261.63, 293.66] },
      '2bit-mono': { bpm: 92, wave: 'square', notes: [196, 0, 233.08, 0, 261.63, 0, 233.08, 196, 174.61, 0, 220, 0, 196, 0, 146.83, 0] },
      '8bit-bw': { bpm: 112, wave: 'square', notes: [261.63, 329.63, 392, 329.63, 293.66, 349.23, 440, 349.23] },
      '8bit-color': { bpm: 122, wave: 'triangle', notes: [293.66, 349.23, 440, 523.25, 440, 392, 349.23, 329.63] },
      '16bit-scumm': { bpm: 116, wave: 'triangle', notes: [220, 261.63, 329.63, 392, 440, 392, 329.63, 293.66] },
      'svga-painterly': { bpm: 96, wave: 'sine', notes: [261.63, 329.63, 392, 493.88, 440, 392, 329.63, 293.66] },
      '3d-webgl': { bpm: 88, wave: 'sine', notes: [196, 246.94, 293.66, 369.99, 329.63, 293.66, 246.94, 220] },
    };
    const pat = patterns[era] || patterns['8bit-color'];
    const stepMs = Math.round((60 / pat.bpm) * 500);
    this.bgmStep = 0;

    this.bgmTimer = setInterval(() => {
      if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
      // Duck BGM softly whenever a character voice is speaking!
      const duck = this.activeVoiceId ? 0.25 : 1.0;
      const f = pat.notes[this.bgmStep % pat.notes.length];
      this.bgmStep += 1;
      if (f > 0) {
        this.playTone(f, stepMs / 1200, pat.wave, 0.045 * this.bgmVolume * 4 * duck);
      }
    }, stepMs);
  }
}
