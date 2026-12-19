// NEON RUSH - contrôleur de partie : boucle à pas fixe, entrées clavier/souris/tactile,
// effets, checkpoints d'entraînement, redémarrage instantané, statistiques.

import { Engine, DT, VIEW_W, VIEW_H, SPEEDS } from './physics.js';
import { getLevel, levelPalette, LEVELS } from './levels.js';
import { Renderer, getSkin, skinColors } from './render.js';
import {
  recordAttempt, recordWin, updateBest, writeSave, getRecord, countCompleted,
} from './progression.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export class Game {
  constructor(canvas, save, audio, hooks = {}) {
    this.canvas = canvas;
    this.save = save;
    this.audio = audio;
    this.hooks = hooks;
    this.renderer = new Renderer(canvas);
    this.mode = 'idle';          // idle | playing | paused | dead | won
    this.practice = false;
    this.level = null;
    this.eng = null;
    this.pal = null;
    this.down = false;
    this.acc = 0;
    this.lastTs = 0;
    this.camX = 0;
    this.attempts = 0;
    this.time = 0;
    this.deathTimer = 0;
    this.checkpoint = null;
    this.cpTimer = 0;
    this.cpCount = 0;
    this.saveTimer = 0;
    this.hudTimer = 0;
    this.fx = this._emptyFx();
    this.hudDirty = true;
    this._raf = this._raf.bind(this);
    this._bindInput();
    window.addEventListener('resize', () => this.renderer.resize());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.mode === 'playing') this.pause();
    });
    window.addEventListener('beforeunload', () => this.persist());
  }

  _emptyFx() {
    return { particles: [], trail: [], spin: 0, roll: 0, shake: 0, flash: 0, flashColor: '#ffffff', speedLines: 0 };
  }

  persist() {
    this.save.stats.playTime = Math.round(this.save.stats.playTime * 10) / 10;
    writeSave(this.save);
  }

  // ------------------------------------------------------------------ entrées
  _bindInput() {
    const isPlayKey = (e) => e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW';
    window.addEventListener('keydown', (e) => {
      if (this.mode === 'idle') return;
      if (isPlayKey(e)) {
        e.preventDefault();
        if (e.repeat) return;
        this.audio.unlock();
        if (this.mode === 'playing') this.setDown(true);
        return;
      }
      if (e.code === 'Escape' || e.code === 'KeyP') {
        e.preventDefault();
        if (this.mode === 'playing' || this.mode === 'paused') this.togglePause();
      } else if (e.code === 'KeyR') {
        if (this.mode === 'playing' || this.mode === 'dead' || this.mode === 'paused' || this.mode === 'won') {
          e.preventDefault();
          if (this.mode === 'paused') this.resume(false);
          this.restartAttempt(false);
        }
      } else if (e.code === 'KeyC') {
        if (this.practice && (this.mode === 'playing' || this.mode === 'paused')) this.placeCheckpoint();
      }
    });
    window.addEventListener('keyup', (e) => {
      if (this.mode === 'idle') return;
      if (isPlayKey(e)) { e.preventDefault(); this.setDown(false); }
    });
    // souris / tactile (Pointer Events couvre les deux)
    const c = this.canvas;
    c.addEventListener('pointerdown', (e) => {
      if (this.mode !== 'playing') return;
      e.preventDefault();
      this.audio.unlock();
      try { c.setPointerCapture?.(e.pointerId); } catch (err) { /* ignore */ }
      this.setDown(true);
    });
    const up = (e) => { if (this.mode === 'playing' || this.mode === 'dead') { e.preventDefault?.(); this.setDown(false); } };
    c.addEventListener('pointerup', up);
    c.addEventListener('pointercancel', up);
    c.addEventListener('pointerleave', up);
    c.addEventListener('contextmenu', (e) => e.preventDefault());
    // blocage du scroll et du zoom pendant le jeu
    c.addEventListener('touchstart', (e) => { if (this.mode === 'playing') e.preventDefault(); }, { passive: false });
    c.addEventListener('touchmove', (e) => { e.preventDefault(); }, { passive: false });
    document.addEventListener('gesturestart', (e) => { if (this.mode === 'playing') e.preventDefault(); });
    window.addEventListener('blur', () => { this.down = false; });
  }

  setDown(v) {
    const was = this.down;
    this.down = v;
    if (v && !was) this.hudDirty = true;
  }

  // ------------------------------------------------------------------ cycle de vie
  startLevel(id, practice = false) {
    const level = getLevel(id);
    this.level = level;
    this.pal = levelPalette(level);
    this.skin = getSkin(this.save);
    this.practice = !!practice;
    this.eng = new Engine(level);
    this.attempts = 0;
    this.checkpoint = null;
    this.cpTimer = 0;
    this.cpCount = 0;
    this.camX = this.eng.cx - 300;
    this.acc = 0;
    this.down = false;
    this.fx = this._emptyFx();
    this.renderer.resize();
    this.audio.unlock();
    this._newAttempt(true);
    this._pushHud();
    if (!this.running) { this.running = true; this.lastTs = performance.now(); requestAnimationFrame(this._raf); }
  }

  _newAttempt(first) {
    const id = this.level.id;
    this.attempts++;
    recordAttempt(this.save, id);
    if (!first) this.eng.reset();
    if (this.practice && this.checkpoint) this.eng.restore(this.checkpoint);
    else { this.eng.reset(); this.checkpoint = null; if (this.practice) this.checkpoint = this.eng.snapshot(); }
    this.down = !!this.down && false;
    this.fx.trail.length = 0;
    this.fx.spin = 0;
    this.fx.roll = 0;
    this.fx.shake = 0;
    this.fx.flash = 0;
    this.cpTimer = 0;
    this.camX = this.eng.cx - 300;
    this.mode = 'playing';
    this.lastTs = performance.now();
    this.acc = 0;
    this.audio.setPaused(false);
    this.audio.startMusic(this.level);
    this.hudDirty = true;
    this.hooks.onState?.('playing');
  }

  restartAttempt(instantFromStart) {
    if (!this.level) return;
    if (!this.practice) this.checkpoint = null;
    if (instantFromStart) this.checkpoint = this.practice ? this.eng.snapshot() : null;
    this.audio.unlock();
    this._newAttempt(false);
    this._pushHud();
  }

  restartLevel() {
    this.eng = new Engine(this.level);
    this.checkpoint = null;
    this.attempts = 0;
    this.cpCount = 0;
    this._newAttempt(true);
  }

  togglePause() {
    if (this.mode === 'playing') this.pause();
    else if (this.mode === 'paused') this.resume(true);
  }

  pause() {
    if (this.mode !== 'playing') return;
    this.mode = 'paused';
    this.down = false;
    this.audio.setPaused(true);
    this.persist();
    this.hooks.onState?.('paused');
  }

  resume(refocus) {
    if (this.mode !== 'paused') return;
    this.mode = 'playing';
    this.lastTs = performance.now();
    this.acc = 0;
    this.audio.setPaused(false);
    if (refocus) this.audio.unlock();
    this.hooks.onState?.('playing');
  }

  quit() {
    this.audio.stopMusic();
    this.audio.setPaused(false);
    this.mode = 'idle';
    this.down = false;
    this.persist();
    this.hooks.onState?.('idle');
  }

  placeCheckpoint() {
    if (!this.practice || !this.eng || this.mode !== 'playing') return;
    if (this.eng.dead) return;
    this.checkpoint = this.eng.snapshot();
    this.cpTimer = 0;
    this.cpCount++;
    this.hooks.onToast?.('Checkpoint placé');
    this.hudDirty = true;
  }

  // ------------------------------------------------------------------ boucle
  _raf(ts) {
    if (!this.running) return;
    requestAnimationFrame(this._raf);
    let dt = (ts - this.lastTs) / 1000;
    this.lastTs = ts;
    if (!Number.isFinite(dt) || dt < 0) dt = 0;
    dt = Math.min(dt, 0.05);
    this.time += dt;

    if (this.mode === 'playing') {
      this.acc += dt;
      let steps = 0;
      while (this.acc >= DT && steps < 12 && this.mode === 'playing') {
        this._stepOnce();
        this.acc -= DT;
        steps++;
      }
      if (steps >= 12) this.acc = 0;
      // statistiques de temps
      this.saveTimer += dt;
      this.hudTimer += dt;
      if (this.hudTimer > 0.1) { this.hudTimer = 0; this.hudDirty = true; }
      if (this.saveTimer > 5) { this.saveTimer = 0; writeSave(this.save); }
    } else if (this.mode === 'dead') {
      this.deathTimer += dt;
      if (this.deathTimer > 0.62) {
        this.deathTimer = 0;
        this._newAttempt(false);
      }
    }

    this._updateFx(dt);
    if (this.mode === 'paused') this.audio.setPaused(true);
    if (this.eng && this.level) this._render();
    if (this.hudDirty && this.mode !== 'idle') { this.hudDirty = false; this._pushHud(); }
  }

  _stepOnce() {
    const eng = this.eng;
    if (!eng || eng.dead || eng.finished) return;
    const events = eng.step({ down: this.down });
    this.save.stats.playTime += DT;
    this.save.stats.distance += (eng.speed * (eng.dashT > 0 ? 1.8 : 1)) * DT;
    // animations de forme
    if (eng.form === 'cube') {
      if (!eng.grounded) this.fx.spin += 8 * DT * eng.grav;
      else {
        const target = Math.round(this.fx.spin / (Math.PI / 2)) * (Math.PI / 2);
        this.fx.spin += (target - this.fx.spin) * 0.4;
      }
    } else {
      this.fx.spin = 0;
    }
    if (eng.form === 'ball' || eng.form === 'spider') this.fx.roll += 9 * DT;
    // traînée
    this.fx.trail.push({ x: eng.cx, y: eng.cy });
    if (this.fx.trail.length > 24) this.fx.trail.shift();
    // lignes de vitesse
    const fastTarget = (eng.speedName === 'fast' || eng.speedName === 'faster' || eng.dashT > 0) ? 1 : 0;
    this.fx.speedLines += (fastTarget - this.fx.speedLines) * 0.12;
    // particules d'ambiance de forme
    if (eng.form === 'ship' && Math.random() < 0.5) this._spawnTrailParticle(eng);
    if (eng.form === 'wave' && Math.random() < 0.7) this._spawnTrailParticle(eng);
    if (eng.dashT > 0 && Math.random() < 0.8) this._spawnTrailParticle(eng);

    for (const ev of events) this._onEvent(ev);
    if (eng.dead) return;
    if (eng.finished) { this._win(); return; }

    // checkpoints automatiques en entraînement
    if (this.practice) {
      this.cpTimer += DT;
      const canCp = eng.grounded && eng.dashT <= 0 && (eng.form === 'cube' || eng.form === 'ball' || eng.form === 'spider' || eng.form === 'robot' || eng.form === 'ship' || eng.form === 'ufo' || eng.form === 'swing');
      if (this.cpTimer > 1.7 && canCp) {
        this.checkpoint = eng.snapshot();
        this.cpTimer = 0;
        this.cpCount++;
        this.hudDirty = true;
      }
    }
    const best = Math.floor(clamp((eng.maxX - 20) / (eng.level.length - 20), 0, 1) * 100);
    if (best > (this._lastBest || 0)) {
      this._lastBest = best;
      if (updateBest(this.save, this.level.id, best)) this.hudDirty = true;
    }
  }

  _onEvent(ev) {
    const eng = this.eng;
    const x = eng.cx, y = eng.cy;
    const colors = skinColors(this.skin, this.time);
    switch (ev) {
      case 'jump':
        this.audio.playSfx('jump');
        this.save.stats.jumps++;
        this._burst(x - 10, eng.grav > 0 ? eng.y + eng.h : eng.y, 5, colors.c1, 120, 0.3, 3);
        break;
      case 'flip':
        this.audio.playSfx('flip');
        this._burst(x, y, 8, colors.c2, 150, 0.35, 3);
        this.fx.flash = 0.12; this.fx.flashColor = colors.c2;
        break;
      case 'spider':
        this.audio.playSfx('spider');
        this._burst(x, y, 10, colors.c1, 200, 0.35, 3);
        break;
      case 'bounce':
        this.audio.playSfx('bounce');
        this._burst(x, eng.grav > 0 ? eng.y + eng.h : eng.y, 10, '#7dff3a', 220, 0.4, 4);
        this.fx.shake = Math.max(this.fx.shake, 0.15);
        break;
      case 'pad':
        this.audio.playSfx('pad');
        this._burst(x, y, 12, '#ffe45c', 240, 0.4, 4);
        this.fx.flash = 0.14; this.fx.flashColor = '#ffe45c';
        break;
      case 'orb':
        this.audio.playSfx('orb');
        this._burst(x, y, 14, '#ffffff', 260, 0.45, 3);
        this.fx.flash = 0.16; this.fx.flashColor = '#ffe45c';
        this.fx.shake = Math.max(this.fx.shake, 0.1);
        break;
      case 'portal':
        this.audio.playSfx('portal');
        this.fx.flash = 0.2; this.fx.flashColor = this.pal.accent;
        this._burst(x, y, 12, this.pal.accent, 200, 0.4, 4);
        this.hudDirty = true;
        break;
      case 'teleport':
        this.audio.playSfx('teleport');
        this.fx.flash = 0.28; this.fx.flashColor = '#b388ff';
        this._burst(x, y, 16, '#b388ff', 260, 0.5, 4);
        this.fx.trail.length = 0;
        break;
      case 'break':
        this.audio.playSfx('break');
        this._burst(x + 16, y, 12, this.pal.accent2, 260, 0.5, 5);
        this.fx.shake = Math.max(this.fx.shake, 0.2);
        break;
      case 'coin':
        this.audio.playSfx('coin');
        this._burst(x, y, 18, '#ffd23a', 240, 0.7, 4);
        this.fx.flash = 0.12; this.fx.flashColor = '#ffd23a';
        this.hooks.onToast?.('Pièce secrète ' + (eng.coins.filter(Boolean).length) + '/3');
        this.hudDirty = true;
        break;
      case 'death':
        this._death();
        break;
      case 'win':
        this._win();
        break;
      default: break;
    }
  }

  _spawnTrailParticle(eng) {
    if (this.fx.particles.length > 320) return;
    const colors = skinColors(this.skin, this.time);
    const x = eng.cx - 14, y = eng.cy + (Math.random() - 0.5) * eng.h * 0.5;
    this.fx.particles.push({
      x, y, vx: -40 - Math.random() * 60, vy: (Math.random() - 0.5) * 60,
      life: 0.45, max: 0.45, size: 4 + Math.random() * 4, color: Math.random() < 0.5 ? colors.c1 : colors.c2, shape: 'sq',
    });
  }

  _burst(x, y, n, color, speed, life, size) {
    if (this.save.settings.quality === 'low') n = Math.ceil(n / 2);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU;
      const v = speed * (0.4 + Math.random() * 0.9);
      this.fx.particles.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
        life: life * (0.6 + Math.random() * 0.7), max: life, size: size * (0.6 + Math.random() * 0.8), color, shape: Math.random() < 0.35 ? 'line' : 'sq',
      });
    }
  }

  _death() {
    const eng = this.eng;
    this.mode = 'dead';
    this.deathTimer = 0;
    this.down = false;
    this.save.stats.deaths++;
    this.audio.playSfx('death');
    const colors = skinColors(this.skin, this.time);
    const x = eng.cx, y = eng.cy;
    const death = this.skin.death;
    if (death === 'burst') this._burst(x, y, 36, colors.c1, 420, 0.8, 6);
    else if (death === 'shards') {
      for (let i = 0; i < 26; i++) {
        const a = Math.random() * TAU, v = 260 + Math.random() * 320;
        this.fx.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.8, max: 0.8, size: 3 + Math.random() * 4, color: i % 2 ? colors.c1 : colors.c2, shape: 'line' });
      }
    } else if (death === 'glitch') {
      for (let i = 0; i < 30; i++) {
        this.fx.particles.push({ x: x + (Math.random() - 0.5) * 50, y: y + (Math.random() - 0.5) * 50, vx: (Math.random() - 0.5) * 160, vy: (Math.random() - 0.5) * 160, life: 0.7, max: 0.7, size: 6 + Math.random() * 12, color: ['#00f0ff', '#ff2bd6', '#ffffff', '#7dff3a'][i % 4], shape: 'sq' });
      }
    } else if (death === 'ring' || death === 'void' || death === 'nova') {
      const n = death === 'nova' ? 5 : 3;
      for (let i = 0; i < n; i++) {
        this.fx.particles.push({ x, y, vx: 0, vy: 0, life: 0.55 + i * 0.14, max: 0.55 + i * 0.14, size: 8, color: i % 2 ? colors.c2 : colors.c1, shape: 'ring' });
      }
      this._burst(x, y, death === 'nova' ? 46 : 22, colors.c1, death === 'nova' ? 520 : 340, 0.9, 5);
    }
    this.fx.shake = 0.85;
    this.fx.flash = 0.35; this.fx.flashColor = '#ff3b5c';
    this.fx.trail.length = 0;
    const rec = getRecord(this.save, this.level.id);
    updateBest(this.save, this.level.id, Math.floor(clamp((eng.maxX - 20) / (eng.level.length - 20), 0, 1) * 100));
    writeSave(this.save);
    this.hudDirty = true;
    this.hooks.onGameOver?.({
      percent: Math.floor(clamp((eng.maxX - 20) / (eng.level.length - 20), 0, 1) * 100),
      best: getRecord(this.save, this.level.id).best,
      attempts: this.attempts,
      practice: this.practice,
      coins: [...eng.coins],
      reason: eng.deathReason,
    });
  }

  _win() {
    const eng = this.eng;
    if (this.mode === 'won') return;
    this.mode = 'won';
    this.down = false;
    this.audio.playSfx('win');
    this.audio.setPaused(true);
    const level = this.level;
    const prevBest = getRecord(this.save, level.id).best;
    updateBest(this.save, level.id, 100);
    const wasPractice = this.practice;
    const summary = recordWin(this.save, level, eng.coins, wasPractice);
    const rec = getRecord(this.save, level.id);
    writeSave(this.save);
    const colors = skinColors(this.skin, this.time);
    for (let i = 0; i < 5; i++) {
      setTimeout(() => { if (this.mode === 'won') this._burst(eng.cx + (Math.random() - 0.5) * 200, 220 + Math.random() * 120, 24, colors.c1, 380, 1.0, 5); }, i * 140);
    }
    this.hudDirty = true;
    this.hooks.onWin?.({
      level, reward: summary.reward, newCoins: summary.newCoins, first: summary.first,
      stars: rec.stars, attempts: this.attempts, time: eng.time, coins: [...eng.coins],
      practice: wasPractice, unlockedNext: LEVELS[level.id] ? getRecord(this.save, level.id).completed : false,
      hasNext: level.id < 50,
      percentBefore: prevBest,
    });
  }

  _updateFx(dt) {
    const fx = this.fx;
    fx.shake = Math.max(0, fx.shake - dt * 2.6);
    fx.flash = Math.max(0, fx.flash - dt * 2.4);
    const ps = fx.particles;
    for (let i = ps.length - 1; i >= 0; i--) {
      const p = ps[i];
      p.life -= dt;
      if (p.life <= 0) { ps.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vx *= 1 - dt * 1.6; p.vy *= 1 - dt * 1.6;
    }
    if (ps.length > 420) ps.splice(0, ps.length - 420);
    // caméra
    if (this.eng) {
      const target = this.eng.cx - 300;
      this.camX += (target - this.camX) * Math.min(1, dt * 22);
    }
  }

  _pushHud() {
    if (!this.eng || !this.level) return;
    const eng = this.eng;
    const rec = getRecord(this.save, this.level.id);
    const percent = eng.finished ? 100 : Math.floor(clamp((eng.maxX - 20) / (this.level.length - 20), 0, 1) * 100);
    this.hooks.onHud?.({
      percent, best: Math.max(rec.best, percent), attempts: this.attempts, coins: [...eng.coins],
      practice: this.practice, form: eng.form, speedName: eng.speedName, level: this.level,
      checkpoints: this.cpCount, wallet: this.save.wallet,
    });
  }

  _render() {
    this.renderer.frame({
      eng: this.eng,
      level: this.level,
      pal: this.pal,
      skin: this.skin,
      camX: this.camX,
      time: this.time,
      quality: this.save.settings.quality,
      reduceFx: this.save.settings.reduceFx,
      fx: this.fx,
      hidePlayer: this.mode === 'dead',
    });
  }
}

// Accessibilité : quelques constantes utiles aux tests et à l'UI
export const GAME_CONSTANTS = { DT, VIEW_W, VIEW_H, SPEEDS };
