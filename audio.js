// NEON RUSH - audio 100 % Web Audio API : musiques procédurales (BPM / tonalité par niveau)
// et effets sonores synthétisés. Aucun fichier audio externe.
// L'AudioContext est créé au premier geste de l'utilisateur ; aucune erreur s'il est suspendu.

const SCALES = {
  minor: [0, 2, 3, 5, 7, 8, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  harmMinor: [0, 2, 3, 5, 7, 8, 11],
};

const WORLD_STYLE = {
  synthwave: { scale: 'minor', kick: 'four', snare: 'back', hat: 'eighth', bassMode: 'octave', lead: 'arp', pad: true, swing: 0 },
  techno: { scale: 'phrygian', kick: 'four', snare: 'clap', hat: 'sixteenth', bassMode: 'acid', lead: 'stab', pad: false, swing: 0 },
  spacesynth: { scale: 'dorian', kick: 'soft', snare: 'rim', hat: 'eighth', bassMode: 'long', lead: 'bell', pad: true, swing: 0 },
  cyber: { scale: 'harmMinor', kick: 'break', snare: 'clap', hat: 'sixteenth', bassMode: 'acid', lead: 'arp', pad: true, swing: 0.12 },
  core: { scale: 'phrygian', kick: 'double', snare: 'back', hat: 'sixteenth', bassMode: 'drive', lead: 'lead', pad: true, swing: 0 },
};

function mtof(m) { return 440 * Math.pow(2, (m - 69) / 12); }
function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.musicVol = 0.7;
    this.sfxVol = 0.8;
    this.timer = null;
    this.playing = false;
    this.track = null;
    this.step = 0;
    this.nextTime = 0;
    this.beatDur = 0.5;
    this.muted = false;
  }

  // À appeler sur le premier geste utilisateur (clic, touche, toucher)
  unlock() {
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return false;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.9;
        this.master.connect(this.ctx.destination);
        this.musicGain = this.ctx.createGain();
        this.musicGain.gain.value = this.musicVol;
        this.musicGain.connect(this.master);
        this.sfxGain = this.ctx.createGain();
        this.sfxGain.gain.value = this.sfxVol;
        this.sfxGain.connect(this.master);
        this.noiseBuf = this._makeNoise();
      }
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return true;
    } catch (e) {
      this.ctx = null;
      return false;
    }
  }

  _makeNoise() {
    const len = Math.floor(this.ctx.sampleRate * 0.6);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  setVolumes(music, sfx) {
    this.musicVol = clamp(music, 0, 1);
    this.sfxVol = clamp(sfx, 0, 1);
    if (this.musicGain) this.musicGain.gain.value = this.musicVol * 0.55;
    if (this.sfxGain) this.sfxGain.gain.value = this.sfxVol * 0.9;
  }

  ready() { return !!(this.ctx && this.ctx.state === 'running'); }

  // ------------------------------------------------------------------ SFX
  _env(node, t, a, d, peak = 1) {
    node.gain.setValueAtTime(0.0001, t);
    node.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
    node.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }

  _tone(type, f0, f1, dur, vol, dest) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    this._env(g, t, 0.008, dur, vol);
    o.connect(g); g.connect(dest || this.sfxGain);
    o.start(t); o.stop(t + dur + 0.05);
  }

  _noise(dur, vol, freq, q) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const s = this.ctx.createBufferSource();
    s.buffer = this.noiseBuf;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.value = freq || 1800; f.Q.value = q || 0.8;
    const g = this.ctx.createGain();
    this._env(g, t, 0.005, dur, vol);
    s.connect(f); f.connect(g); g.connect(this.sfxGain);
    s.start(t); s.stop(t + dur + 0.05);
  }

  playSfx(name) {
    if (!this.ready()) return;
    switch (name) {
      case 'jump': this._tone('square', 420, 760, 0.09, 0.16); break;
      case 'flip': this._tone('triangle', 300, 560, 0.1, 0.18); break;
      case 'spider': this._tone('sawtooth', 700, 240, 0.1, 0.14); break;
      case 'orb': this._tone('sine', 660, 1320, 0.14, 0.22); this._tone('triangle', 990, 1480, 0.1, 0.1); break;
      case 'pad': this._tone('square', 280, 900, 0.16, 0.18); break;
      case 'bounce': this._tone('triangle', 220, 880, 0.18, 0.24); break;
      case 'portal': this._tone('sawtooth', 280, 1100, 0.22, 0.14); this._tone('sine', 600, 1800, 0.2, 0.12); break;
      case 'teleport': this._tone('sine', 1200, 300, 0.2, 0.2); this._tone('square', 1500, 420, 0.16, 0.08); break;
      case 'break': this._noise(0.16, 0.35, 900, 0.6); this._tone('square', 180, 70, 0.14, 0.16); break;
      case 'coin': this._tone('sine', 988, 988, 0.07, 0.2); setTimeout(() => this._tone('sine', 1319, 1319, 0.16, 0.2), 70); break;
      case 'death': this._noise(0.35, 0.5, 500, 0.5); this._tone('sawtooth', 320, 55, 0.42, 0.3); break;
      case 'win': [523, 659, 784, 1047, 1319].forEach((f, i) => setTimeout(() => this._tone('triangle', f, f, 0.22, 0.22), i * 90)); break;
      case 'click': this._tone('square', 880, 660, 0.05, 0.1); break;
      case 'buy': this._tone('triangle', 660, 990, 0.1, 0.18); setTimeout(() => this._tone('triangle', 1320, 1320, 0.14, 0.16), 90); break;
      case 'error': this._tone('square', 180, 120, 0.16, 0.16); break;
      default: break;
    }
  }

  // ------------------------------------------------------------------ MUSIQUE
  buildTrack(level) {
    const style = WORLD_STYLE[level.music] || WORLD_STYLE.synthwave;
    const scale = SCALES[style.scale] || SCALES.minor;
    const rnd = mulberry(level.id * 9187 + level.bpm * 31);
    const root = 36 + (level.key || 0); // basse
    // grille de 32 pas (2 mesures de 16 doubles-croches)
    const prog = [0, 5, 3, 4].map(() => Math.floor(rnd() * 3) * 2); // degrés de basse
    const leadSeed = [];
    for (let i = 0; i < 16; i++) leadSeed.push(rnd() < 0.18 ? -1 : Math.floor(rnd() * 8));
    return { style, scale, root, prog, leadSeed, bpm: level.bpm, key: level.key || 0 };
  }

  startMusic(level) {
    this.stopMusic();
    if (!this.ctx) return;
    this.track = this.buildTrack(level);
    this.beatDur = 60 / this.track.bpm;
    this.step = 0;
    this.nextTime = this.ctx.currentTime + 0.08;
    this.playing = true;
    this.timer = setInterval(() => this._scheduler(), 25);
    this._scheduler();
  }

  stopMusic() {
    this.playing = false;
    if (this.timer) { clearInterval(this.timer); this.timer = null; }
  }

  setPaused(paused) {
    if (!this.ctx || !this.musicGain) return;
    const target = paused ? 0.0001 : this.musicVol * 0.55;
    try { this.musicGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.05); } catch (e) { /* ignore */ }
  }

  _scheduler() {
    if (!this.playing || !this.ctx || this.ctx.state !== 'running') return;
    const stepDur = this.beatDur / 4;
    let guard = 0;
    while (this.nextTime < this.ctx.currentTime + 0.12 && guard++ < 16) {
      try { this._scheduleStep(this.step, this.nextTime, stepDur); } catch (e) { /* ne jamais bloquer le jeu */ }
      this.step++;
      this.nextTime += stepDur;
    }
  }

  _scheduleStep(step, t, stepDur) {
    const tr = this.track;
    const st = tr.style;
    const bar = Math.floor(step / 16) % 4;
    const s16 = step % 16;
    const beat = s16 % 4;
    const dest = this.musicGain;
    const rnd = mulberry(step * 7 + tr.bpm);
    const degree = tr.prog[bar];

    // --- KICK
    let kick = false;
    if (st.kick === 'four') kick = beat === 0;
    else if (st.kick === 'double') kick = beat === 0 || s16 === 10 || s16 === 14;
    else if (st.kick === 'soft') kick = beat === 0 && s16 !== 8;
    else if (st.kick === 'break') kick = s16 === 0 || s16 === 3 || s16 === 8 || s16 === 11;
    if (kick) this._kick(t, st.kick === 'soft' ? 0.55 : 0.8, dest);

    // --- SNARE / RIM
    if (st.snare === 'back' && (s16 === 4 || s16 === 12)) this._snare(t, 0.42, dest);
    else if (st.snare === 'clap' && (s16 === 4 || s16 === 12)) this._snare(t, 0.34, dest, 1700);
    else if (st.snare === 'rim' && (s16 === 4 || s16 === 12)) this._noiseHit(t, 0.05, 0.22, 2400, 3, dest);

    // --- HATS
    if (st.hat === 'sixteenth') { if (s16 % 2 === 1) this._noiseHit(t, 0.035, 0.13, 8200, 1.2, dest); }
    else if (st.hat === 'eighth' && s16 % 2 === 0) this._noiseHit(t, 0.04, 0.12, 7600, 1.2, dest);

    // --- BASS
    const bassPlay = st.bassMode === 'long' ? s16 % 8 === 0 : st.bassMode === 'octave' ? s16 % 2 === 0 : true;
    if (bassPlay) {
      let deg = degree * 2 + tr.scale[0];
      if (st.bassMode === 'octave' && s16 % 4 === 2) deg += 12;
      if (st.bassMode === 'acid') deg += tr.scale[(s16 * 3 + bar) % 7];
      const midi = tr.root + deg;
      const dur = st.bassMode === 'long' ? stepDur * 7 : stepDur * (st.bassMode === 'drive' ? 0.85 : 1.7);
      this._bass(t, mtof(midi), dur, st.bassMode === 'drive' ? 0.24 : 0.2, st.bassMode === 'acid' ? 'sawtooth' : 'square', dest, st.bassMode);
    }

    // --- LEAD / STAB / BELL
    if (st.lead === 'arp') {
      if (s16 % 2 === 0) {
        const idx = (step / 2 + bar) % 7;
        const semi = tr.scale[Math.floor(idx)] + 24 + degree * 2;
        this._lead(t, mtof(tr.root + semi), stepDur * 1.8, 0.075, 'triangle', dest);
      }
    } else if (st.lead === 'stab') {
      if (s16 === 6 || s16 === 14) {
        const semi = tr.scale[(bar * 2) % 7] + 24;
        this._lead(t, mtof(tr.root + semi), stepDur * 1.5, 0.08, 'sawtooth', dest);
        this._lead(t, mtof(tr.root + semi + 7), stepDur * 1.5, 0.06, 'square', dest);
      }
    } else if (st.lead === 'bell') {
      const li = tr.leadSeed[s16 % 16];
      if (li >= 0) {
        const semi = tr.scale[li % 7] + 24 + Math.floor(li / 7) * 12;
        this._lead(t, mtof(tr.root + semi), stepDur * 3, 0.09, 'sine', dest);
      }
    } else if (st.lead === 'lead') {
      const li = tr.leadSeed[(s16 + bar * 3) % 16];
      if (li >= 0 && s16 % 2 === 0) {
        const semi = tr.scale[li % 7] + 24;
        this._lead(t, mtof(tr.root + semi), stepDur * 2.2, 0.085, 'sawtooth', dest);
      }
    }

    // --- PAD (une fois par mesure)
    if (st.pad && s16 === 0) {
      const semis = [0, tr.scale[2], tr.scale[4]].map((s) => tr.root + 12 + degree * 2 + s);
      for (const m of semis) this._pad(t, mtof(m), this.beatDur * 4, 0.03, dest);
    }
    void rnd;
  }

  // --- instruments
  _kick(t, vol, dest) {
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.14);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    o.connect(g); g.connect(dest);
    o.start(t); o.stop(t + 0.26);
  }

  _snare(t, vol, dest, freq) {
    const s = this.ctx.createBufferSource();
    s.buffer = this.noiseBuf;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.value = freq || 1900; f.Q.value = 0.7;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    s.connect(f); f.connect(g); g.connect(dest);
    s.start(t); s.stop(t + 0.2);
    const o = this.ctx.createOscillator();
    const og = this.ctx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(190, t);
    o.frequency.exponentialRampToValueAtTime(120, t + 0.08);
    og.gain.setValueAtTime(vol * 0.5, t);
    og.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
    o.connect(og); og.connect(dest);
    o.start(t); o.stop(t + 0.12);
  }

  _noiseHit(t, dur, vol, freq, q, dest) {
    const s = this.ctx.createBufferSource();
    s.buffer = this.noiseBuf;
    const f = this.ctx.createBiquadFilter();
    f.type = 'highpass'; f.frequency.value = freq; f.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(dest);
    s.start(t); s.stop(t + dur + 0.02);
  }

  _bass(t, freq, dur, vol, type, dest, mode) {
    const o = this.ctx.createOscillator();
    const f = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    f.type = 'lowpass';
    const base = mode === 'acid' ? 900 : mode === 'drive' ? 1300 : 700;
    f.frequency.setValueAtTime(base + 500, t);
    f.frequency.exponentialRampToValueAtTime(base * 0.5, t + dur);
    f.Q.value = mode === 'acid' ? 7 : 2;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(f); f.connect(g); g.connect(dest);
    o.start(t); o.stop(t + dur + 0.03);
  }

  _lead(t, freq, dur, vol, type, dest) {
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest);
    o.start(t); o.stop(t + dur + 0.03);
  }

  _pad(t, freq, dur, vol, dest) {
    for (const det of [-6, 6]) {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(freq, t);
      o.detune.setValueAtTime(det, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.25);
      g.gain.linearRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(dest);
      o.start(t); o.stop(t + dur + 0.05);
    }
  }
}

function mulberry(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
