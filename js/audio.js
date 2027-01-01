/**
 * ============================================================
 *  AYHAM_OS Procedural Web Audio Engine
 *  صفر ملفات خارجية — كل الأصوات والموسيقى تتولد لحظياً بـ Web Audio API
 * ============================================================
 */
class AyhamAudioEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.musicTimer = null;
    this.musicPlaying = false;
    this.masterGain = null;
  }

  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return false;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.45;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return true;
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.45, this.ctx.currentTime, 0.03);
    }
  }

  toggleMute() {
    this.init();
    this.setMuted(!this.muted);
    return this.muted;
  }

  _tone(freq, duration, type = "sine", volume = 0.25, slideTo = null, delay = 0) {
    if (this.muted || !this.init()) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  _noise(duration, volume = 0.2, filterFreq = 1200, delay = 0) {
    if (this.muted || !this.init()) return;
    const now = this.ctx.currentTime + delay;
    const bufferSize = Math.floor(this.ctx.sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(filterFreq, now);
    filter.Q.value = 0.9;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  playKeyClick() {
    this._tone(680 + Math.random() * 220, 0.035, "square", 0.06, 260);
  }

  playError() {
    this._tone(210, 0.14, "sawtooth", 0.18, 120);
    this._tone(160, 0.18, "sawtooth", 0.18, 95, 0.12);
  }

  playAccessGranted() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this._tone(n, 0.18, "triangle", 0.24, null, idx * 0.08);
    });
  }

  playLaser() {
    this._tone(920 + Math.random() * 140, 0.075, "triangle", 0.09, 280);
  }

  playPulse() {
    this._tone(180, 0.35, "sawtooth", 0.24, 960);
    this._tone(520, 0.4, "sine", 0.22, 120, 0.05);
    this._noise(0.28, 0.2, 900);
  }

  playHit() {
    this._tone(280, 0.06, "square", 0.11, 90);
  }

  playEnemyDestroy() {
    this._tone(340, 0.11, "sawtooth", 0.14, 70);
    this._noise(0.11, 0.12, 1400);
  }

  playPowerup() {
    this._tone(587.33, 0.1, "triangle", 0.2, null, 0);
    this._tone(880, 0.12, "triangle", 0.2, null, 0.07);
    this._tone(1174.66, 0.2, "sine", 0.22, null, 0.14);
  }

  playPlayerDamage() {
    this._tone(170, 0.2, "sawtooth", 0.24, 55);
    this._noise(0.16, 0.18, 450);
  }

  playBossWarning() {
    for (let i = 0; i < 3; i++) {
      this._tone(220, 0.18, "sawtooth", 0.2, 330, i * 0.26);
      this._tone(165, 0.18, "square", 0.14, 110, i * 0.26 + 0.06);
    }
  }

  playBossDefeat() {
    this._noise(0.65, 0.32, 600);
    this._tone(220, 0.5, "sawtooth", 0.25, 45);
    const fanfare = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    fanfare.forEach((f, idx) => {
      this._tone(f, 0.32, "triangle", 0.24, null, 0.35 + idx * 0.1);
    });
  }

  playFirework() {
    this._tone(420 + Math.random() * 240, 0.18, "sine", 0.08, 1200);
    this._noise(0.32, 0.18, 1600 + Math.random() * 1200, 0.14);
    this._tone(140, 0.24, "sine", 0.16, 48, 0.14);
  }

  playCandleBlow() {
    this._noise(0.55, 0.25, 750);
    setTimeout(() => {
      this.playAccessGranted();
      this.playFirework();
    }, 320);
  }

  // Happy Birthday Synth Chiptune Melody (plays once or loops softly)
  playBirthdayMelody() {
    if (this.musicPlaying) return;
    if (!this.init()) return;
    this.musicPlaying = true;

    // Frequencies (C5 = 523.25)
    const G4 = 392.0, A4 = 440.0, B4 = 493.88;
    const C5 = 523.25, D5 = 587.33, E5 = 659.25, F5 = 698.46, G5 = 783.99;

    const melody = [
      [G4, 0.22], [G4, 0.16], [A4, 0.38], [G4, 0.38], [C5, 0.38], [B4, 0.72],
      [G4, 0.22], [G4, 0.16], [A4, 0.38], [G4, 0.38], [D5, 0.38], [C5, 0.72],
      [G4, 0.22], [G4, 0.16], [G5, 0.38], [E5, 0.38], [C5, 0.38], [B4, 0.38], [A4, 0.56],
      [F5, 0.22], [F5, 0.16], [E5, 0.38], [C5, 0.38], [D5, 0.38], [C5, 0.85]
    ];

    let offset = 0.05;
    melody.forEach(([freq, dur]) => {
      this._tone(freq, dur * 0.92, "triangle", 0.18, null, offset);
      // Warm harmonic bass pad on longer notes
      if (dur >= 0.38) {
        this._tone(freq / 2, dur * 0.9, "sine", 0.09, null, offset);
      }
      offset += dur + 0.04;
    });

    this.musicTimer = setTimeout(() => {
      this.musicPlaying = false;
    }, offset * 1000 + 200);
  }

  stopBirthdayMelody() {
    if (this.musicTimer) {
      clearTimeout(this.musicTimer);
      this.musicTimer = null;
    }
    this.musicPlaying = false;
  }
}

window.ayhamAudio = new AyhamAudioEngine();
