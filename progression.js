// NEON RUSH - progression, sauvegarde LocalStorage, boutique cosmétique
// Aucun achat réel : la monnaie (crédits néon) ne s'obtient qu'en jouant.

export const SAVE_KEY = 'neonrush_save_v1';

export const CATEGORIES = [
  { id: 'cube', name: 'Forme', icon: '◆' },
  { id: 'pattern', name: 'Motif', icon: '▦' },
  { id: 'color', name: 'Couleur', icon: '●' },
  { id: 'trail', name: 'Traînée', icon: '≋' },
  { id: 'death', name: 'Mort', icon: '✸' },
  { id: 'glow', name: 'Lueur', icon: '✦' },
  { id: 'anim', name: 'Animation', icon: '↻' },
];

// prix en crédits néon (0 = possédé au départ)
export const SHOP = {
  cube: [
    { id: 'square', name: 'Carré Néon', price: 0 },
    { id: 'diamond', name: 'Losange', price: 120 },
    { id: 'hex', name: 'Hexagone', price: 160 },
    { id: 'circuit', name: 'Circuit', price: 220 },
    { id: 'glitch', name: 'Glitch', price: 280 },
    { id: 'crystal', name: 'Cristal', price: 340 },
    { id: 'star', name: 'Étoile', price: 420 },
    { id: 'prism', name: 'Prisme', price: 520 },
  ],
  pattern: [
    { id: 'none', name: 'Aucun', price: 0 },
    { id: 'stripes', name: 'Rayures', price: 80 },
    { id: 'checker', name: 'Damier', price: 90 },
    { id: 'grid', name: 'Grille', price: 100 },
    { id: 'dots', name: 'Points', price: 80 },
    { id: 'chevron', name: 'Chevrons', price: 130 },
    { id: 'scan', name: 'Scan', price: 150 },
  ],
  color: [
    { id: 'cyan', name: 'Cyan', price: 0, c1: '#00f0ff', c2: '#0a5cff' },
    { id: 'magenta', name: 'Magenta', price: 100, c1: '#ff2bd6', c2: '#7a00ff' },
    { id: 'lime', name: 'Lime', price: 100, c1: '#7dff3a', c2: '#009e4f' },
    { id: 'gold', name: 'Or', price: 180, c1: '#ffd23a', c2: '#ff7a00' },
    { id: 'violet', name: 'Violet', price: 140, c1: '#a56bff', c2: '#4b1fd1' },
    { id: 'crimson', name: 'Cramoisi', price: 160, c1: '#ff3b5c', c2: '#a3002b' },
    { id: 'ice', name: 'Glace', price: 140, c1: '#d6f6ff', c2: '#5ab8ff' },
    { id: 'rainbow', name: 'Arc-en-ciel', price: 500, c1: '#ff004c', c2: '#00f0ff', rainbow: true },
  ],
  trail: [
    { id: 'line', name: 'Ligne', price: 0 },
    { id: 'comet', name: 'Comète', price: 110 },
    { id: 'ribbon', name: 'Ruban', price: 150 },
    { id: 'pixels', name: 'Pixels', price: 130 },
    { id: 'wave', name: 'Onde', price: 170 },
    { id: 'stars', name: 'Étoiles', price: 210 },
  ],
  death: [
    { id: 'burst', name: 'Explosion', price: 0 },
    { id: 'ring', name: 'Anneau', price: 100 },
    { id: 'shards', name: 'Éclats', price: 140 },
    { id: 'glitch', name: 'Glitch', price: 160 },
    { id: 'void', name: 'Vortex', price: 200 },
    { id: 'nova', name: 'Nova', price: 260 },
  ],
  glow: [
    { id: 'soft', name: 'Douce', price: 0 },
    { id: 'neon', name: 'Néon', price: 120 },
    { id: 'pulse', name: 'Pulsation', price: 180 },
    { id: 'halo', name: 'Halo', price: 220 },
  ],
  anim: [
    { id: 'spin', name: 'Rotation', price: 0 },
    { id: 'pulse', name: 'Pulsation', price: 110 },
    { id: 'wobble', name: 'Oscillation', price: 130 },
    { id: 'float', name: 'Flottement', price: 130 },
    { id: 'tilt', name: 'Inclinaison', price: 150 },
  ],
};

export function shopItem(cat, id) {
  return (SHOP[cat] || []).find((x) => x.id === id) || null;
}

export function defaultSave() {
  return {
    version: 1,
    wallet: 150,
    levels: {},
    stats: {
      attempts: 0, jumps: 0, deaths: 0, completions: 0, coinsCollected: 0,
      playTime: 0, distance: 0, stars: 0,
    },
    owned: ['cube:square', 'pattern:none', 'color:cyan', 'trail:line', 'death:burst', 'glow:soft', 'anim:spin'],
    equipped: { cube: 'square', pattern: 'none', color: 'cyan', trail: 'line', death: 'burst', glow: 'soft', anim: 'spin' },
    settings: { music: 0.7, sfx: 0.8, quality: 'high', reduceFx: false, fullscreen: false },
    seenHelp: false,
  };
}

function num(v, def, lo, hi) {
  const n = Number(v);
  if (!Number.isFinite(n)) return def;
  return Math.min(hi, Math.max(lo, n));
}

// Fusionne une sauvegarde lue avec le modèle par défaut (tolère les données anciennes ou corrompues)
export function normalizeSave(raw) {
  const base = defaultSave();
  if (!raw || typeof raw !== 'object') return base;
  const s = base;
  s.wallet = Math.floor(num(raw.wallet, base.wallet, 0, 1e9));
  if (raw.levels && typeof raw.levels === 'object') {
    for (const k of Object.keys(raw.levels)) {
      const id = Number(k);
      if (!Number.isInteger(id) || id < 1 || id > 50) continue;
      const r = raw.levels[k] || {};
      s.levels[id] = {
        best: num(r.best, 0, 0, 100),
        completed: !!r.completed,
        practice: !!r.practice,
        coins: [!!(r.coins && r.coins[0]), !!(r.coins && r.coins[1]), !!(r.coins && r.coins[2])],
        attempts: Math.floor(num(r.attempts, 0, 0, 1e9)),
        stars: Math.floor(num(r.stars, 0, 0, 100)),
      };
    }
  }
  if (raw.stats && typeof raw.stats === 'object') {
    for (const k of Object.keys(s.stats)) s.stats[k] = num(raw.stats[k], 0, 0, 1e12);
  }
  if (raw.settings && typeof raw.settings === 'object') {
    s.settings.music = num(raw.settings.music, 0.7, 0, 1);
    s.settings.sfx = num(raw.settings.sfx, 0.8, 0, 1);
    s.settings.quality = ['low', 'medium', 'high'].includes(raw.settings.quality) ? raw.settings.quality : 'high';
    s.settings.reduceFx = !!raw.settings.reduceFx;
    s.settings.fullscreen = !!raw.settings.fullscreen;
  }
  if (Array.isArray(raw.owned)) {
    const owned = new Set(s.owned);
    for (const it of raw.owned) {
      if (typeof it !== 'string') continue;
      const [cat, id] = it.split(':');
      if (shopItem(cat, id)) owned.add(it);
    }
    s.owned = [...owned];
  }
  if (raw.equipped && typeof raw.equipped === 'object') {
    for (const cat of Object.keys(s.equipped)) {
      const id = raw.equipped[cat];
      if (shopItem(cat, id) && s.owned.includes(`${cat}:${id}`)) s.equipped[cat] = id;
    }
  }
  s.seenHelp = !!raw.seenHelp;
  return s;
}

export function loadSave(storage) {
  const st = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
  if (!st) return defaultSave();
  try {
    const txt = st.getItem(SAVE_KEY);
    if (!txt) return defaultSave();
    return normalizeSave(JSON.parse(txt));
  } catch (e) {
    return defaultSave();
  }
}

export function writeSave(save, storage) {
  const st = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
  if (!st) return false;
  try {
    st.setItem(SAVE_KEY, JSON.stringify(save));
    return true;
  } catch (e) {
    return false;
  }
}

export function getRecord(save, id) {
  return save.levels[id] || { best: 0, completed: false, practice: false, coins: [false, false, false], attempts: 0, stars: 0 };
}

export function ensureRecord(save, id) {
  if (!save.levels[id]) save.levels[id] = { best: 0, completed: false, practice: false, coins: [false, false, false], attempts: 0, stars: 0 };
  return save.levels[id];
}

export function isUnlocked(save, id) {
  if (id <= 1) return true;
  return !!getRecord(save, id - 1).completed;
}

export function countCompleted(save) {
  let c = 0;
  for (let i = 1; i <= 50; i++) if (getRecord(save, i).completed) c++;
  return c;
}

export function totalStars(save) {
  let n = 0;
  for (let i = 1; i <= 50; i++) n += getRecord(save, i).stars;
  return n;
}

export function totalSecretCoins(save) {
  let n = 0;
  for (let i = 1; i <= 50; i++) {
    const c = getRecord(save, i).coins;
    n += (c[0] ? 1 : 0) + (c[1] ? 1 : 0) + (c[2] ? 1 : 0);
  }
  return n;
}

export function recordAttempt(save, id) {
  const r = ensureRecord(save, id);
  r.attempts++;
  save.stats.attempts++;
}

export function updateBest(save, id, percent) {
  const r = ensureRecord(save, id);
  const p = Math.max(0, Math.min(100, percent));
  if (p > r.best) { r.best = p; return true; }
  return false;
}

// Victoire : met à jour record, étoiles, pièces, crédits. Retourne le résumé des récompenses.
export function recordWin(save, level, coins, wasPractice) {
  const r = ensureRecord(save, level.id);
  const first = !r.completed;
  const newCoins = [];
  for (let i = 0; i < 3; i++) {
    if (coins && coins[i] && !r.coins[i]) { r.coins[i] = true; newCoins.push(i); }
  }
  let reward = 0;
  if (wasPractice) {
    r.practice = true;
    reward = 0;
  } else {
    const newStars = first ? level.stars : 0;
    r.stars = Math.max(r.stars, level.stars);
    r.best = 100;
    r.completed = true;
    reward = (first ? 40 + level.stars * 5 : 10) + newCoins.length * 15;
    if (first) save.stats.completions++;
    save.stats.coinsCollected += newCoins.length;
    save.stats.stars = totalStars(save);
  }
  save.wallet += reward;
  return { reward, newCoins, first, stars: r.stars };
}

export function buyItem(save, cat, id) {
  const item = shopItem(cat, id);
  if (!item) return { ok: false, reason: 'inconnu' };
  const key = `${cat}:${id}`;
  if (save.owned.includes(key)) return { ok: false, reason: 'possédé' };
  if (save.wallet < item.price) return { ok: false, reason: 'fonds' };
  save.wallet -= item.price;
  save.owned.push(key);
  return { ok: true, price: item.price };
}

export function equipItem(save, cat, id) {
  const key = `${cat}:${id}`;
  if (!save.owned.includes(key)) return false;
  save.equipped[cat] = id;
  return true;
}

export function isOwned(save, cat, id) {
  return save.owned.includes(`${cat}:${id}`);
}

export function formatTime(sec) {
  const s = Math.floor(sec % 60);
  const m = Math.floor(sec / 60) % 60;
  const h = Math.floor(sec / 3600);
  const pad = (v) => String(v).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}
