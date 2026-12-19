// NEON RUSH - interface : menus, sélection des niveaux, garage, réglages, statistiques, HUD.

import { Game } from './game.js';
import { AudioEngine } from './audio.js';
import { LEVELS, WORLDS, DIFFICULTIES, getLevel, levelPalette } from './levels.js';
import {
  loadSave, writeSave, defaultSave, SHOP, CATEGORIES, shopItem, isUnlocked, getRecord,
  countCompleted, totalStars, totalSecretCoins, buyItem, equipItem, isOwned, formatTime,
} from './progression.js';
import { Renderer, getSkin } from './render.js';
import { FORMS, FORM_LABELS } from './physics.js';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s).replace(/[&<>\"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '\"': '&quot;' }[c]));
const diffOf = (id) => DIFFICULTIES.find((d) => d.id === id) || DIFFICULTIES[0];

class UI {
  constructor() {
    this.save = loadSave();
    this.audio = new AudioEngine();
    this.audio.setVolumes(this.save.settings.music, this.save.settings.sfx);
    this.screen = 'menu';
    this.world = 0;
    this.garageCat = 'cube';
    this.previewForm = 'cube';
    this.deadTimer = null;
    this.toastTimer = null;
    this.winInfo = null;

    this.renderer = new Renderer($('#game-canvas'));
    this.game = new Game($('#game-canvas'), this.save, this.audio, {
      onState: (s) => this.onState(s),
      onHud: (h) => this.onHud(h),
      onGameOver: (i) => this.onGameOver(i),
      onWin: (i) => this.onWin(i),
      onToast: (m) => this.toast(m),
    });

    this.bind();
    this.refreshWallet();
    this.updateMenu();
    this.show('menu');
    requestAnimationFrame((t) => this.previewLoop(t));
  }

  // ------------------------------------------------------------------ audio au premier geste
  unlockAudio() { this.audio.unlock(); }

  // ------------------------------------------------------------------ navigation
  show(name) {
    this.screen = name;
    $$('.screen').forEach((s) => s.classList.toggle('active', s.id === `screen-${name}`));
    if (name === 'menu') this.updateMenu();
    if (name === 'levels') this.renderLevels();
    if (name === 'garage') this.renderGarage();
    if (name === 'settings') this.syncSettings();
    if (name === 'stats') this.renderStats();
    if (name === 'game') this.renderer.resize();
    window.scrollTo(0, 0);
  }

  refreshWallet() {
    $$('[data-wallet]').forEach((el) => { el.textContent = this.save.wallet; });
  }

  toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => t.classList.remove('show'), 1800);
  }

  updateMenu() {
    this.refreshWallet();
    $('#menu-progress-chip').textContent = `${countCompleted(this.save)}/50 niveaux · ★ ${totalStars(this.save)}`;
    const next = this.nextLevelToPlay();
    $('#btn-play').textContent = `▶ JOUER · Niveau ${next}`;
  }

  nextLevelToPlay() {
    for (let id = 1; id <= 50; id++) {
      if (isUnlocked(this.save, id) && !getRecord(this.save, id).completed) return id;
    }
    return 50;
  }

  // ------------------------------------------------------------------ liaison des boutons
  bind() {
    const unlock = () => this.audio.unlock();
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });

    $('#btn-play').addEventListener('click', () => { this.audio.playSfx('click'); this.startLevel(this.nextLevelToPlay(), false); });
    $('#btn-levels').addEventListener('click', () => { this.audio.playSfx('click'); this.show('levels'); });
    $('#btn-garage').addEventListener('click', () => { this.audio.playSfx('click'); this.show('garage'); });
    $('#btn-settings').addEventListener('click', () => { this.audio.playSfx('click'); this.show('settings'); });
    $('#btn-stats').addEventListener('click', () => { this.audio.playSfx('click'); this.show('stats'); });
    $('#btn-help').addEventListener('click', () => { this.audio.playSfx('click'); $('#help-modal').classList.remove('hidden'); });
    $('#btn-help-close').addEventListener('click', () => { this.audio.playSfx('click'); $('#help-modal').classList.add('hidden'); });
    $('#help-modal').addEventListener('click', (e) => { if (e.target.id === 'help-modal') $('#help-modal').classList.add('hidden'); });

    $$('[data-back]').forEach((b) => b.addEventListener('click', () => { this.audio.playSfx('click'); this.show(b.dataset.back); }));

    // sélection des niveaux (délégation)
    $('#world-tabs').addEventListener('click', (e) => {
      const b = e.target.closest('[data-world]');
      if (!b) return;
      this.world = Number(b.dataset.world);
      this.audio.playSfx('click');
      this.renderLevels();
    });
    $('#level-grid').addEventListener('click', (e) => {
      const card = e.target.closest('.level-card');
      if (!card) return;
      const id = Number(card.dataset.id);
      if (!isUnlocked(this.save, id)) {
        this.audio.playSfx('error');
        this.toast(`Termine le niveau ${id - 1} pour débloquer « ${getLevel(id).name} »`);
        return;
      }
      const practice = !!e.target.closest('.lc-train');
      this.audio.playSfx('click');
      this.startLevel(id, practice);
    });

    // garage
    $('#garage-tabs').addEventListener('click', (e) => {
      const b = e.target.closest('[data-cat]');
      if (!b) return;
      this.garageCat = b.dataset.cat;
      this.audio.playSfx('click');
      this.renderGarage();
    });
    $('#garage-items').addEventListener('click', (e) => {
      const b = e.target.closest('[data-item]');
      if (!b || b.classList.contains('equipped')) return;
      this.onGarageItem(b.dataset.cat, b.dataset.item);
    });
    $('#preview-forms').addEventListener('click', (e) => {
      const b = e.target.closest('[data-form]');
      if (!b) return;
      this.previewForm = b.dataset.form;
      this.audio.playSfx('click');
      this.renderGarage();
    });

    // jeu
    $('#btn-pause').addEventListener('click', () => { this.audio.playSfx('click'); this.game.pause(); });
    $('#btn-resume').addEventListener('click', () => { this.audio.playSfx('click'); this.game.resume(true); });
    $('#btn-restart').addEventListener('click', () => { this.audio.unlock(); this.audio.playSfx('click'); this.game.restartLevel(); this.hideOverlays(); });
    $('#btn-practice-toggle').addEventListener('click', () => {
      this.audio.playSfx('click');
      this.game.practice = !this.game.practice;
      this.game.checkpoint = null;
      this.game.restartLevel();
      this.hideOverlays();
      this.toast(this.game.practice ? 'Mode entraînement : checkpoints activés' : 'Mode normal : pas de checkpoint');
    });
    $('#btn-quit-level').addEventListener('click', () => { this.audio.playSfx('click'); this.game.quit(); this.hideOverlays(); this.show('levels'); });
    $('#btn-cp').addEventListener('click', () => { this.audio.playSfx('click'); this.game.placeCheckpoint(); });
    $('#btn-next').addEventListener('click', () => {
      if (!this.winInfo) return;
      const next = this.winInfo.level.id + 1;
      this.audio.playSfx('click');
      if (next <= 50 && isUnlocked(this.save, next)) this.startLevel(next, false);
      else this.toast('Termine ce niveau en mode normal pour débloquer la suite.');
    });
    $('#btn-replay').addEventListener('click', () => { this.audio.unlock(); this.audio.playSfx('click'); this.hideOverlays(); this.game.restartLevel(); });
    $('#btn-win-levels').addEventListener('click', () => { this.audio.playSfx('click'); this.game.quit(); this.hideOverlays(); this.show('levels'); });

    // réglages
    const music = $('#set-music');
    const sfx = $('#set-sfx');
    music.addEventListener('input', () => {
      this.save.settings.music = Number(music.value) / 100;
      $('#set-music-val').textContent = `${music.value}%`;
      this.audio.setVolumes(this.save.settings.music, this.save.settings.sfx);
      writeSave(this.save);
    });
    music.addEventListener('change', () => { this.audio.unlock(); this.audio.playSfx('orb'); });
    sfx.addEventListener('input', () => {
      this.save.settings.sfx = Number(sfx.value) / 100;
      $('#set-sfx-val').textContent = `${sfx.value}%`;
      this.audio.setVolumes(this.save.settings.music, this.save.settings.sfx);
      writeSave(this.save);
    });
    sfx.addEventListener('change', () => { this.audio.unlock(); this.audio.playSfx('orb'); });
    $('#set-quality').addEventListener('change', (e) => {
      this.save.settings.quality = e.target.value;
      writeSave(this.save);
      this.audio.playSfx('click');
    });
    $('#set-reduce').addEventListener('change', (e) => {
      this.save.settings.reduceFx = e.target.checked;
      writeSave(this.save);
      this.audio.playSfx('click');
    });
    $('#btn-fullscreen').addEventListener('click', () => this.toggleFullscreen());
    $('#btn-reset').addEventListener('click', () => {
      if (window.confirm('Effacer toute la progression, les crédits et les cosmétiques achetés ? Cette action est définitive.')) {
        this.save = defaultSave();
        writeSave(this.save);
        this.game.save = this.save;
        this.audio.setVolumes(this.save.settings.music, this.save.settings.sfx);
        this.syncSettings();
        this.refreshWallet();
        this.toast('Sauvegarde réinitialisée');
      }
    });
    document.addEventListener('fullscreenchange', () => {
      this.save.settings.fullscreen = !!document.fullscreenElement;
      writeSave(this.save);
    });

    // Échap dans les menus : retour au menu / fermeture de l'aide
    window.addEventListener('keydown', (e) => {
      if (e.code !== 'Escape') return;
      if (!$('#help-modal').classList.contains('hidden')) { $('#help-modal').classList.add('hidden'); return; }
      if (this.screen !== 'menu' && this.screen !== 'game') this.show('menu');
    });
  }

  toggleFullscreen() {
    const el = document.documentElement;
    try {
      if (!document.fullscreenElement) {
        const p = el.requestFullscreen?.();
        if (p && p.catch) p.catch(() => this.toast('Plein écran indisponible sur ce navigateur'));
      } else {
        document.exitFullscreen?.();
      }
    } catch (err) {
      this.toast('Plein écran indisponible sur ce navigateur');
    }
  }

  // ------------------------------------------------------------------ niveaux
  renderLevels() {
    this.refreshWallet();
    const tabs = $('#world-tabs');
    tabs.innerHTML = WORLDS.map((w) => {
      let done = 0;
      for (let i = 0; i < 10; i++) if (getRecord(this.save, w.id * 10 + i + 1).completed) done++;
      const unlocked = w.id === 0 || getRecord(this.save, w.id * 10).completed;
      return `<button class="world-tab ${w.id === this.world ? 'active' : ''} ${unlocked ? '' : 'w-locked'}" data-world="${w.id}" role="tab" style="--w-accent:${w.accent};--w-accent2:${w.accent2}">
        <span class="wt-num">MONDE ${w.id + 1}</span>
        <span class="wt-name">${w.name}</span>
        <span class="wt-count">${done}/10 ${unlocked ? '' : '🔒'}</span>
      </button>`;
    }).join('');

    const w = WORLDS[this.world];
    let done = 0, stars = 0;
    for (let i = 0; i < 10; i++) {
      const r = getRecord(this.save, w.id * 10 + i + 1);
      if (r.completed) done++;
      stars += r.stars;
    }
    $('#world-banner').style.setProperty('--w-accent', w.accent);
    $('#world-banner').style.setProperty('--w-accent2', w.accent2);
    $('#world-banner').innerHTML = `
      <div>
        <h3>MONDE ${w.id + 1} — ${w.name}</h3>
        <p>${w.tagline}</p>
      </div>
      <div class="wb-stats"><span>${done}/10 terminés</span><span>★ ${stars}</span><span>${w.bpm[0]}–${w.bpm[1]} BPM</span></div>`;

    const grid = $('#level-grid');
    const cards = [];
    for (let i = 0; i < 10; i++) {
      const lv = LEVELS[w.id * 10 + i];
      const rec = getRecord(this.save, lv.id);
      const locked = !isUnlocked(this.save, lv.id);
      const diff = diffOf(lv.difficulty);
      const coins = rec.coins.map((c) => `<i class="${c ? 'on' : ''}"></i>`).join('');
      cards.push(`<article class="level-card ${locked ? 'locked' : ''} ${rec.completed ? 'done' : ''}" data-id="${lv.id}" style="--diff:${diff.color}" tabindex="0">
        <div class="lc-top">
          <span class="lc-num">#${String(lv.id).padStart(2, '0')}</span>
          <span class="diff-chip" style="--diff:${diff.color}">${diff.name}</span>
        </div>
        <h3 class="lc-name">${esc(lv.name)}</h3>
        <div class="lc-meta-row"><span class="lc-stars">★ ${lv.stars}</span><span class="lc-coins">${coins}</span><span class="lc-rec">${rec.completed ? 'TERMINÉ' : (rec.practice ? 'Entraîné' : '')}</span></div>
        <div class="progress-track small"><div class="progress-fill" style="width:${rec.best}%;--diff:${diff.color}"></div></div>
        <div class="lc-meta"><span>Record : ${rec.best}%</span><span>${lv.bpm} BPM</span></div>
        <div class="lc-actions">
          ${locked
    ? `<span class="lc-lock">🔒 Termine le niveau ${lv.id - 1}</span>`
    : `<button class="btn btn-small btn-primary lc-play">▶ Jouer</button><button class="btn btn-small lc-train">◈ Entraînement</button>`}
        </div>
      </article>`);
    }
    grid.innerHTML = cards.join('');
  }

  // ------------------------------------------------------------------ garage
  renderGarage() {
    this.refreshWallet();
    const w = getSkin(this.save);
    const col = shopItem('color', w.colorId);
    $$('[data-cat]', $('#garage-tabs')).forEach((b) => b.classList.toggle('active', b.dataset.cat === this.garageCat));
    $('#garage-tabs').innerHTML = CATEGORIES.map((c) => `<button class="cat-tab ${c.id === this.garageCat ? 'active' : ''}" data-cat="${c.id}">${c.icon} ${c.name}</button>`).join('');
    $('#preview-forms').innerHTML = FORMS.map((f) => `<button class="form-chip ${f === this.previewForm ? 'active' : ''}" data-form="${f}">${FORM_LABELS[f]}</button>`).join('');
    const cur = shopItem(this.garageCat, this.save.equipped[this.garageCat]);
    $('#preview-name').textContent = `Équipé : ${cur ? cur.name : '—'}${col ? ` · ${col.name}` : ''}`;

    const items = SHOP[this.garageCat] || [];
    $('#garage-items').innerHTML = items.map((it) => {
      const key = `${this.garageCat}:${it.id}`;
      const owned = isOwned(this.save, this.garageCat, it.id);
      const equipped = this.save.equipped[this.garageCat] === it.id;
      const swatch = this.garageCat === 'color' ? `<span class="swatch" style="background:linear-gradient(135deg, ${it.c1}, ${it.c2})"></span>` : '';
      let state = '';
      if (equipped) state = '<span class="item-state eq">Équipé ✓</span>';
      else if (owned) state = '<span class="item-state own">Possédé</span>';
      else state = `<span class="item-state price">◈ ${it.price}</span>`;
      return `<button class="item-card ${equipped ? 'equipped' : ''} ${owned ? 'owned' : ''} ${!owned && this.save.wallet < it.price ? 'poor' : ''}" data-cat="${this.garageCat}" data-item="${it.id}">
        ${swatch}
        <span class="item-name">${esc(it.name)}</span>
        ${state}
      </button>`;
    }).join('');
  }

  onGarageItem(cat, id) {
    const item = shopItem(cat, id);
    if (!item) return;
    if (!isOwned(this.save, cat, id)) {
      const res = buyItem(this.save, cat, id);
      if (!res.ok) {
        this.audio.playSfx('error');
        this.toast('Pas assez de crédits : termine des niveaux ou trouve des pièces secrètes.');
        return;
      }
      equipItem(this.save, cat, id);
      writeSave(this.save);
      this.audio.playSfx('buy');
      this.toast(`Acheté et équipé : ${item.name} (−${item.price} crédits)`);
    } else {
      equipItem(this.save, cat, id);
      writeSave(this.save);
      this.audio.playSfx('click');
      this.toast(`Équipé : ${item.name}`);
    }
    this.game.skin = getSkin(this.save);
    this.renderGarage();
  }

  previewLoop(t) {
    requestAnimationFrame((tt) => this.previewLoop(tt));
    if (this.screen !== 'garage') return;
    const c = $('#garage-canvas');
    if (!c) return;
    this.renderer.previewFrame(c, getSkin(this.save), this.previewForm, t / 1000);
  }

  // ------------------------------------------------------------------ réglages
  syncSettings() {
    const s = this.save.settings;
    $('#set-music').value = Math.round(s.music * 100);
    $('#set-sfx').value = Math.round(s.sfx * 100);
    $('#set-music-val').textContent = `${Math.round(s.music * 100)}%`;
    $('#set-sfx-val').textContent = `${Math.round(s.sfx * 100)}%`;
    $('#set-quality').value = s.quality;
    $('#set-reduce').checked = !!s.reduceFx;
  }

  // ------------------------------------------------------------------ statistiques
  renderStats() {
    const st = this.save.stats;
    const tiles = [
      ['Niveaux terminés', `${countCompleted(this.save)}/50`],
      ['Étoiles', `★ ${totalStars(this.save)}`],
      ['Crédits disponibles', `◈ ${this.save.wallet}`],
      ['Pièces secrètes', `${totalSecretCoins(this.save)}/150`],
      ['Tentatives', st.attempts],
      ['Sauts et actions', st.jumps],
      ['Morts', st.deaths],
      ['Victoires', st.completions],
      ['Temps de jeu', formatTime(st.playTime)],
      ['Distance parcourue', `${(st.distance / 1000).toFixed(1)} km`],
    ];
    $('#stats-grid').innerHTML = tiles.map(([k, v]) => `<div class="stat-tile"><span class="stat-key">${k}</span><span class="stat-val">${v}</span></div>`).join('');
    $('#world-progress').innerHTML = '<h3>Progression par monde</h3>' + WORLDS.map((w) => {
      let done = 0, best = 0;
      for (let i = 0; i < 10; i++) {
        const r = getRecord(this.save, w.id * 10 + i + 1);
        if (r.completed) done++;
        best += r.best;
      }
      const avg = Math.round(best / 10);
      return `<div class="wp-row" style="--w-accent:${w.accent}">
        <span class="wp-name">${w.id + 1}. ${w.name}</span>
        <div class="progress-track"><div class="progress-fill" style="width:${avg}%;--diff:${w.accent}"></div></div>
        <span class="wp-val">${done}/10 · ${avg}%</span>
      </div>`;
    }).join('');
  }

  // ------------------------------------------------------------------ hooks du jeu
  hideOverlays() {
    $('#overlay-pause').classList.add('hidden');
    $('#overlay-win').classList.add('hidden');
    $('#overlay-dead').classList.add('hidden');
  }

  startLevel(id, practice) {
    this.hideOverlays();
    this.show('game');
    this.game.practice = !!practice;
    this.game.startLevel(id, !!practice);
    this.renderer.resize();
  }

  onState(state) {
    if (state === 'playing') {
      $('#overlay-pause').classList.add('hidden');
      $('#overlay-win').classList.add('hidden');
    } else if (state === 'paused') {
      const lv = this.game.level;
      if (lv) {
        const d = diffOf(lv.difficulty);
        $('#pause-level').textContent = `#${lv.id} — ${lv.name} · ${d.name}${this.game.practice ? ' · Entraînement' : ''}`;
      }
      $('#btn-practice-toggle').textContent = this.game.practice ? '◈ Passer en mode normal' : '◈ Mode entraînement';
      $('#overlay-pause').classList.remove('hidden');
    }
  }

  onHud(h) {
    const lv = h.level;
    const d = diffOf(lv.difficulty);
    $('#hud-level-name').textContent = `#${lv.id} · ${lv.name}`;
    const chip = $('#hud-diff');
    chip.textContent = d.name;
    chip.style.setProperty('--diff', d.color);
    $('#hud-bar').style.width = `${h.percent}%`;
    $('#hud-pct').textContent = `${h.percent}%`;
    $('#hud-attempts').textContent = h.attempts;
    $('#hud-best').textContent = `${h.best}%`;
    $$('#hud-coins i').forEach((el, i) => el.classList.toggle('on', !!h.coins[i]));
    const pr = $('#hud-practice');
    pr.classList.toggle('hidden', !h.practice);
    $('#hud-cp').textContent = h.checkpoints;
    this.refreshWallet();
  }

  onGameOver(info) {
    const tag = $('#overlay-dead');
    let txt = `${info.percent}% · Record ${info.best}% · Tentative ${info.attempts}`;
    if (info.practice && info.percent === undefined) txt = 'Retour au checkpoint';
    else if (info.practice) txt = `${info.percent}% · Checkpoint restauré`;
    tag.textContent = txt;
    tag.classList.remove('hidden');
    clearTimeout(this.deadTimer);
    this.deadTimer = setTimeout(() => tag.classList.add('hidden'), 560);
  }

  onWin(info) {
    this.winInfo = info;
    const lv = info.level;
    const d = diffOf(lv.difficulty);
    $('#win-level').textContent = `#${lv.id} — ${lv.name} · ${d.name}`;
    $('#win-stars').innerHTML = `<span style="color:${d.color}">★ ${info.stars}</span>`;
    const lines = [];
    lines.push(['Temps', `${info.time.toFixed(2)} s`]);
    lines.push(['Tentatives', info.attempts]);
    lines.push(['Pièces secrètes', `${info.coins.filter(Boolean).length}/3${info.newCoins.length ? ` (+${info.newCoins.length} nouvelle${info.newCoins.length > 1 ? 's' : ''})` : ''}`]);
    if (info.practice) lines.push(['Mode entraînement', 'Pas d\'étoile ni de déblocage']);
    else lines.push(['Crédits gagnés', `◈ +${info.reward}${info.first ? ' (première victoire)' : ''}`]);
    if (info.first && !info.practice) lines.push(['Niveau suivant', info.hasNext ? 'Débloqué ✓' : 'Dernier niveau du jeu !']);
    $('#win-stats').innerHTML = lines.map(([k, v]) => `<div class="ws-row"><span>${k}</span><b>${v}</b></div>`).join('');
    const next = $('#btn-next');
    if (!info.hasNext) next.style.display = 'none';
    else {
      next.style.display = '';
      next.textContent = info.practice ? '▶ Niveau suivant (mode normal requis)' : '▶ Niveau suivant';
    }
    this.refreshWallet();
    $('#overlay-win').classList.remove('hidden');
  }
}

window.addEventListener('DOMContentLoaded', () => {
  try {
    window.__neonrush = new UI();
  } catch (err) {
    console.error(err);
    const t = document.getElementById('toast');
    if (t) { t.textContent = 'Erreur au démarrage : ' + err.message; t.classList.add('show'); }
  }
});
