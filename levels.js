// NEON RUSH - 50 niveaux : 5 mondes x 10 niveaux
// Chaque niveau est assemblé à partir de motifs validés (patterns.js). Le constructeur insère
// automatiquement les portails nécessaires (forme, gravité, taille, vitesse) entre les motifs.
// La difficulté affichée est calculée à partir du contenu réel du niveau.

import { PATTERNS, S } from './patterns.js';
import { SPEEDS, GROUND_Y as GY, CEIL_Y as CY } from './physics.js';

export const DIFFICULTIES = [
  { id: 'easy', name: 'Easy', stars: 2, color: '#45d6ff' },
  { id: 'normal', name: 'Normal', stars: 3, color: '#57ff8f' },
  { id: 'hard', name: 'Hard', stars: 5, color: '#ffe45c' },
  { id: 'harder', name: 'Harder', stars: 7, color: '#ff9b42' },
  { id: 'insane', name: 'Insane', stars: 9, color: '#ff4d6d' },
  { id: 'demon', name: 'Extreme Demon', stars: 12, color: '#c45bff' },
];

// Difficulté de base de chaque motif (sert au calcul de la difficulté du niveau)
export const HARD = {
  flat: 0, flat_long: 0, spike1: 1, spike2: 2, spike3: 2.8, block_land: 2, saw1: 3, saw_pair: 4,
  pad_yellow: 1.2, pad_pink: 1.2, orb_jump: 4, orb_dash: 5, orb_blue: 5, grav_flip: 2, grav_flat: 0.6,
  ceil_spike1: 2.2, ceil_spike3: 3.6, grav_ceil_block: 3, zgrav_drift: 2.2, teleport_hop: 1.4,
  mirror_zone: 1.6, mini_run: 3, to_mini: 1, to_normal: 1, spike_slow: 1.2, spike_fast: 4,
  block_fast: 3, saw_fast: 5, platform_ride: 4, vanish_run: 5, door_run: 3, laser_jump: 4,
  ghost_spike: 5, break_blocks_cube: 1.4, bounce_platform: 4, combo_spike_block: 5,
  combo_pad_spikes: 2, stairs: 4, pad_blue: 2, ship_flat: 1, ship_pillars: 3, ship_zigzag: 3.5,
  ship_tunnel: 4, ship_saw: 4, ship_break: 3, ball_flat: 1, ball_spikes: 4, ball_ceil_spikes: 5.5,
  ufo_flat: 1, ufo_spikes: 4.5, wave_flat: 2, wave_zig: 6, wave_break: 3, robot_flat: 1,
  robot_tap: 3, robot_high: 5, spider_flat: 1, spider_spikes: 4, spider_zig: 5.5, swing_flat: 1,
  swing_spikes: 5, coin_jump: 0.8, coin_block: 0.8, coin_orb: 0.8, coin_ground: 0.5,
};

// ---------------------------------------------------------------------------
// Mondes
// ---------------------------------------------------------------------------
export const WORLDS = [
  {
    id: 0, name: 'NEON CITY', tagline: 'Découverte et apprentissage',
    bg: ['#070b24', '#1b0a3d'], accent: '#00f0ff', accent2: '#ff2bd6', ground: '#120c33',
    groundLine: '#00f0ff', hazard: '#ff2bd6', deco: 'city', hue: 195,
    bpm: [112, 124], key: 0, music: 'synthwave',
    pools: {
      easy: ['flat', 'spike1', 'block_land', 'pad_yellow', 'ship_flat', 'coin_jump', 'coin_ground', 'combo_pad_spikes', 'break_blocks_cube', 'teleport_hop'],
      mid: ['spike2', 'spike3', 'saw1', 'pad_pink', 'orb_jump', 'bounce_platform', 'stairs', 'to_mini', 'mini_run', 'to_normal', 'ship_pillars', 'platform_ride', 'spike_slow', 'mirror_zone'],
      hard: ['saw_pair', 'spike_fast', 'block_fast', 'ship_zigzag', 'combo_spike_block', 'orb_dash'],
    },
    features: ['ship_pillars', 'spike3', 'mini_run', 'orb_jump', 'stairs', 'saw_pair', 'ship_zigzag', 'platform_ride', 'combo_spike_block', 'ship_saw'],
    speeds: ['normal', 'normal', 'normal', 'normal', 'normal', 'fast', 'normal', 'fast', 'normal', 'fast'],
    counts: [9, 10, 10, 11, 11, 12, 12, 12, 13, 13],
  },
  {
    id: 1, name: 'DIGITAL CHAOS', tagline: 'Nouvelles mécaniques et obstacles complexes',
    bg: ['#03110c', '#0b2a1c'], accent: '#39ff88', accent2: '#ff3b3b', ground: '#06140f',
    groundLine: '#39ff88', hazard: '#ff3b3b', deco: 'digital', hue: 140,
    bpm: [122, 134], key: 2, music: 'techno',
    pools: {
      easy: ['flat', 'spike1', 'pad_yellow', 'ship_flat', 'ball_flat', 'ufo_flat', 'to_mini', 'coin_jump', 'coin_block', 'laser_jump', 'grav_flip'],
      mid: ['spike2', 'spike3', 'saw1', 'door_run', 'vanish_run', 'orb_jump', 'orb_blue', 'ghost_spike', 'bounce_platform', 'mini_run', 'to_normal', 'ship_saw', 'ball_spikes', 'ufo_spikes', 'teleport_hop', 'ceil_spike1', 'grav_flat', 'ship_break', 'break_blocks_cube'],
      hard: ['saw_pair', 'ship_tunnel', 'ship_break', 'orb_dash', 'ball_ceil_spikes', 'wave_flat', 'spike_fast', 'combo_spike_block', 'laser_jump', 'grav_ceil_block'],
    },
    features: ['door_run', 'vanish_run', 'orb_blue', 'ghost_spike', 'ball_spikes', 'ufo_spikes', 'ship_tunnel', 'wave_flat', 'ball_ceil_spikes', 'orb_dash'],
    speeds: ['normal', 'normal', 'normal', 'fast', 'normal', 'fast', 'fast', 'normal', 'fast', 'fast'],
    counts: [11, 11, 12, 12, 12, 13, 13, 13, 14, 14],
  },
  {
    id: 2, name: 'GRAVITY WORLD', tagline: 'Gravité, portails et gameplay avancé',
    bg: ['#0b0524', '#2a0f4d'], accent: '#9b6bff', accent2: '#ff5cf0', ground: '#150a33',
    groundLine: '#9b6bff', hazard: '#ff5cf0', deco: 'space', hue: 265,
    bpm: [126, 138], key: 4, music: 'spacesynth',
    pools: {
      easy: ['flat', 'grav_flip', 'grav_flat', 'ceil_spike1', 'ball_flat', 'spider_flat', 'swing_flat', 'ufo_flat', 'pad_blue', 'ship_flat', 'coin_jump'],
      mid: ['spike2', 'spike3', 'ceil_spike3', 'grav_ceil_block', 'orb_blue', 'orb_jump', 'ball_spikes', 'spider_spikes', 'swing_spikes', 'ufo_spikes', 'zgrav_drift', 'ship_pillars', 'platform_ride', 'vanish_run', 'to_mini', 'mini_run', 'to_normal', 'teleport_hop', 'bounce_platform'],
      hard: ['ball_ceil_spikes', 'spider_zig', 'orb_dash', 'ship_zigzag', 'ship_tunnel', 'wave_zig', 'laser_jump', 'orb_jump', 'combo_spike_block', 'door_run'],
    },
    features: ['grav_flip', 'orb_blue', 'spider_spikes', 'swing_spikes', 'zgrav_drift', 'ball_ceil_spikes', 'spider_zig', 'ufo_spikes', 'pad_blue', 'wave_zig'],
    speeds: ['normal', 'normal', 'fast', 'normal', 'fast', 'fast', 'normal', 'fast', 'fast', 'faster'],
    counts: [12, 12, 12, 13, 13, 13, 14, 14, 14, 15],
  },
  {
    id: 3, name: 'CYBER DIMENSION', tagline: 'Combinaisons de mécaniques et passages techniques',
    bg: ['#04121c', '#161043'], accent: '#22f5e0', accent2: '#ff4fa3', ground: '#071426',
    groundLine: '#22f5e0', hazard: '#ff4fa3', deco: 'cyber', hue: 180,
    bpm: [132, 146], key: 5, music: 'cyber',
    pools: {
      easy: ['flat', 'robot_flat', 'wave_flat', 'to_mini', 'to_normal', 'grav_flip', 'grav_flat', 'mirror_zone', 'teleport_hop', 'ship_flat', 'ball_flat', 'coin_jump'],
      mid: ['robot_tap', 'robot_high', 'wave_zig', 'wave_break', 'mini_run', 'spider_zig', 'swing_spikes', 'ball_ceil_spikes', 'ceil_spike3', 'orb_dash', 'orb_blue', 'laser_jump', 'ghost_spike', 'vanish_run', 'door_run', 'platform_ride', 'ship_tunnel', 'ship_saw', 'ship_break', 'ufo_spikes', 'zgrav_drift', 'bounce_platform'],
      hard: ['wave_zig', 'spider_zig', 'ball_ceil_spikes', 'orb_dash', 'combos_spikes', 'ship_tunnel', 'combo_spike_block', 'stairs', 'saw_pair'],
    },
    features: ['robot_tap', 'wave_zig', 'robot_high', 'mirror_zone', 'spider_zig', 'wave_break', 'orb_dash', 'mini_run', 'zgrav_drift', 'wave_zig'],
    speeds: ['fast', 'normal', 'fast', 'fast', 'normal', 'fast', 'fast', 'faster', 'fast', 'faster'],
    counts: [13, 13, 14, 14, 14, 15, 15, 15, 16, 16],
  },
  {
    id: 4, name: 'THE FINAL CORE', tagline: 'Le défi ultime',
    bg: ['#1a0308', '#3d0a10'], accent: '#ffb300', accent2: '#ff2e4d', ground: '#1c0709',
    groundLine: '#ffb300', hazard: '#ff2e4d', deco: 'core', hue: 15,
    bpm: [140, 160], key: 7, music: 'core',
    pools: {
      easy: ['flat', 'ship_flat', 'ball_flat', 'robot_flat', 'spider_flat', 'swing_flat', 'wave_flat', 'ufo_flat', 'spike1', 'grav_flat', 'coin_jump'],
      mid: ['spike3', 'saw_pair', 'orb_jump', 'orb_dash', 'orb_blue', 'platform_ride', 'vanish_run', 'door_run', 'laser_jump', 'ghost_spike', 'bounce_platform', 'ball_ceil_spikes', 'spider_zig', 'swing_spikes', 'ufo_spikes', 'robot_high', 'wave_zig', 'ship_tunnel', 'ship_saw', 'ship_zigzag', 'mini_run', 'stairs', 'combo_spike_block', 'zgrav_drift', 'ceil_spike3', 'grav_ceil_block'],
      hard: ['wave_zig', 'spider_zig', 'ball_ceil_spikes', 'orb_dash', 'ship_tunnel', 'ghost_spike', 'vanish_run', 'robot_high', 'laser_jump', 'swing_spikes', 'combo_spike_block', 'saw_fast'],
    },
    features: ['wave_zig', 'orb_dash', 'ghost_spike', 'spider_zig', 'robot_high', 'zgrav_drift', 'ball_ceil_spikes', 'ship_tunnel', 'swing_spikes', 'wave_zig'],
    speeds: ['fast', 'fast', 'normal', 'fast', 'faster', 'fast', 'faster', 'fast', 'faster', 'faster'],
    counts: [15, 15, 16, 16, 16, 17, 17, 17, 18, 20],
  },
];

// Noms des 50 niveaux
export const LEVEL_NAMES = [
  ['Premier Éveil', 'Rue des Néons', 'Circuit Bleu', 'Toits de Verre', 'Signal Perdu', 'Avenue 404', 'Pluie de Cyan', 'Horloge Néon', 'Pont Magnétique', 'Aube Électrique'],
  ['Bascule Numérique', 'Porte Quantique', 'Faille Laser', 'Écho Fantôme', 'Forge de Données', 'Marée Binaire', 'Protocole Rouge', 'Zéro Absolu', "Tempête d'Octets", 'Cœur du Routeur'],
  ['Orbite Basse', 'Lune Inversée', "Spirale d'Antigravité", 'Pendule Zéro', 'Anneaux de Saturne', 'Araignée Céleste', 'Balance Cosmique', 'Nébuleuse Rouge', 'Horizon des Événements', 'Singularité Douce'],
  ['Portail Fractal', 'Lames Spectrales', 'Réflexion Miroir', 'Trame Quantique', 'Labyrinthe de Verre', 'Robotique Sauvage', 'Vortex Néon', 'Dimension -1', 'Hypervitesse', 'Le Seuil'],
  ['Noyau Ardent', 'Surcharge Critique', 'Fusion Froide', 'Miroir Brisé', 'Tempête Finale', 'Zéro Kelvin', 'Oméga', 'Jugement', 'Dernier Souffle', 'NEON RUSH'],
];

// ---------------------------------------------------------------------------
// Générateur pseudo-aléatoire déterministe
// ---------------------------------------------------------------------------
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------------------
// Construction d'un niveau à partir d'une suite de motifs
// ---------------------------------------------------------------------------
const COIN_PATTERNS = ['coin_jump', 'coin_block', 'coin_orb', 'coin_ground'];

function makeRecipe(world, wIdx, seed) {
  const rng = mulberry32(seed * 7919 + 13);
  const recipe = [];
  const n = world.counts[wIdx];
  const feature = world.features[wIdx];
  const pools = world.pools;

  // difficulté cible : monte à l'intérieur du monde et avec l'indice du monde
  const t = (world.id * 10 + wIdx) / 49; // 0 .. 1
  // Tirage pondéré : chaque section est choisie selon la difficulté cible du niveau
  // (rampe de 1,4 au niveau 1 à 6,0 au niveau 50).
  const tTarget = 0.6 + 4.2 * t + 1.2 * Math.pow(t, 6);
  const allPool = [...new Set([...pools.easy, ...pools.mid, ...pools.hard])]
    .filter((p) => PATTERNS[p] && !p.startsWith('coin_'));
  const pickWeighted = (avoid) => {
    const cand = allPool.filter((p) => p !== avoid);
    if (!cand.length) return allPool[0] || 'spike1';
    const ws = cand.map((p) => Math.exp(-Math.abs((HARD[p] ?? 3) - tTarget) / 0.8));
    let sum = 0;
    for (const w of ws) sum += w;
    let r = rng() * sum;
    for (let i = 0; i < cand.length; i++) {
      r -= ws[i];
      if (r <= 0) return cand[i];
    }
    return cand[cand.length - 1];
  };
  // évite de coller deux fois le même motif ou deux motifs très proches
  const pickVaried = (avoid) => {
    const a = pickWeighted(avoid);
    if (a !== avoid) return a;
    return pickWeighted(avoid);
  };
  void pickVaried;

  recipe.push('flat_long');
  const coinSlots = new Set([
    Math.max(2, Math.round(n * 0.22)),
    Math.round(n * 0.5),
    Math.min(n - 1, Math.round(n * 0.78)),
  ]);
  let coinIdx = 0;
  let last = 'flat_long';
  let lastForm = 'cube';
  let sinceCoin = 0;
  for (let i = 1; i < n - 1; i++) {
    if ((coinSlots.has(i) || i === n - 2) && coinIdx < 3) {
      // pièce : motif cube simple portant une pièce
      const cp = COIN_PATTERNS[coinIdx % COIN_PATTERNS.length];
      recipe.push(cp);
      coinIdx++; last = cp; lastForm = 'cube'; sinceCoin = 0;
      continue;
    }
    let id;
    if (i === Math.floor(n * 0.45) && feature) {
      id = feature;
      if (id === last) id = pickWeighted(last);
    } else {
      id = pickWeighted(last);
    }
    if (!id) id = 'spike1';
    recipe.push(id);
    last = id;
    lastForm = PATTERNS[id].exit.form || PATTERNS[id].form;
    sinceCoin++;
    void lastForm; void sinceCoin;
  }
  // garantir exactement 3 pièces
  while (coinIdx < 3) {
    recipe.splice(recipe.length - 1, 0, COIN_PATTERNS[coinIdx % COIN_PATTERNS.length]);
    coinIdx++;
  }
  recipe.push('flat');
  return recipe;
}

function boundaryPortal(kind, extra, x) {
  return { t: 'portal', kind, x, y: CY, w: 28, h: GY - CY, ...extra };
}

function tierOf(score) {
  const th = [2.5, 3.2, 4.0, 4.8, 5.8];
  let i = 0;
  while (i < th.length && score >= th[i]) i++;
  return i;
}

// Palier visé par niveau : rampe régulière sur les 50 niveaux (8/9 niveaux par palier)
export function targetTier(num) {
  if (num <= 8) return 0;
  if (num <= 17) return 1;
  if (num <= 25) return 2;
  if (num <= 33) return 3;
  if (num <= 41) return 4;
  return 5;
}

function assemble(world, wIdx, salt) {
  const num = world.id * 10 + wIdx + 1;
  const seed = 1000 + num * 37 + salt * 1009;
  const recipe = makeRecipe(world, wIdx, seed);
  const objects = [];
  const events = [];
  let x0 = 0;
  let cur = { form: 'cube', grav: 1, size: 1, speed: 'normal' };

  for (let ri = 0; ri < recipe.length; ri++) {
    const pid = recipe[ri];
    const p = PATTERNS[pid];
    // Zones tampons insérées automatiquement :
    // - avant une section Wave : cube posé au sol, sans entrée proche (conversion identique à chaque fois)
    // - lors d'un changement de gravité : le joueur doit avoir le temps de rejoindre l'autre surface
    let buffer = null;
    const isBuffer = pid === 'flat' || pid === 'grav_flat' || pid === 'flat_long';
    if (p.form === 'wave') {
      if (ri === 0 || recipe[ri - 1] !== 'flat') buffer = 'flat';
    } else if (p.grav !== cur.grav && !isBuffer) {
      buffer = p.grav < 0 ? 'grav_flat' : 'flat';
      if (ri > 0 && recipe[ri - 1] === buffer) buffer = null;
    }
    if (buffer) { recipe.splice(ri, 0, buffer); ri -= 1; continue; }
    const px = x0 === 0 ? 4 : x0 - 14;
    if (cur.form !== p.form) objects.push(boundaryPortal('form', { to: p.form }, px));
    if (cur.grav !== p.grav) objects.push(boundaryPortal('grav', { to: p.grav < 0 ? 'up' : 'down' }, px));
    if (cur.size !== p.size) objects.push(boundaryPortal('size', { to: p.size === 0.5 ? 'mini' : 'normal' }, px));
    if (cur.speed !== p.speed) objects.push(boundaryPortal('speed', { to: p.speed }, px));

    const res = p.build();
    for (const o of res.objects) {
      const c = { ...o, x: o.x + x0 };
      if (c.t === 'portal' && c.kind === 'teleport') c.tx = c.tx + x0;
      objects.push(c);
    }
    for (const e of res.events) events.push({ x: e.x + x0, down: e.down });

    cur = {
      form: p.exit.form || p.form,
      grav: p.exit.grav !== undefined ? p.exit.grav : p.grav,
      size: p.exit.size !== undefined ? p.exit.size : p.size,
      speed: p.speed,
    };
    x0 += p.len;
    // après une section Wave, on insère une zone calme : le joueur retrouve sa pose de repos
    if (cur.form === 'wave' && ri < recipe.length - 1) {
      const flat = PATTERNS.flat;
      const px2 = x0 - 14;
      objects.push(boundaryPortal('form', { to: 'cube' }, px2));
      for (const e of flat.build().events) events.push({ x: e.x + x0, down: e.down });
      cur = { form: 'cube', grav: 1, size: 1, speed: 'normal' };
      x0 += flat.len;
    }
  }
  const length = x0 + 300;
  events.sort((a, b) => a.x - b.x);

  // numérotation des pièces (0,1,2 dans l'ordre de lecture)
  const coins = objects.filter((o) => o.t === 'coin').sort((a, b) => a.x - b.x);
  coins.forEach((c, i) => { c.i = i % 3; });

  const level = {
    id: num,
    world: world.id,
    index: wIdx,
    name: LEVEL_NAMES[world.id][wIdx],
    speed: 'normal',
    startForm: 'cube',
    length,
    objects,
    solution: events,
    recipe,
    bpm: Math.round(world.bpm[0] + (world.bpm[1] - world.bpm[0]) * (wIdx / 9)),
    key: world.key,
    music: world.music,
    hue: world.hue + (wIdx - 4.5) * 9,
  };
  return level;
}

// Construit un niveau dont la difficulté calculée correspond au palier visé :
// on retire la graine (déterministe) jusqu'à ce que le score tombe dans la bonne tranche.
export function buildLevel(world, wIdx) {
  const num = world.id * 10 + wIdx + 1;
  const want = targetTier(num);
  let best = null;
  for (let salt = 0; salt < 60; salt++) {
    const lv = assemble(world, wIdx, salt);
    const d = computeDifficulty(lv);
    lv.difficulty = d.id;
    lv.diffScore = d.score;
    lv.stars = DIFFICULTIES.find((x) => x.id === d.id).stars;
    lv.coinCount = 3;
    if (!best || Math.abs(tierOf(d.score) - want) < best.gap) {
      best = { lv, gap: Math.abs(tierOf(d.score) - want) };
    }
    if (tierOf(d.score) === want) return lv;
  }
  return best.lv;
}

// Difficulté réelle calculée à partir du contenu (motifs, vitesse, densité d'entrées)
export function computeDifficulty(level) {
  const recipe = level.recipe || [];
  let hardSum = 0, hardMax = 0, n = 0;
  let evCount = 0;
  const forms = new Set();
  const speeds = new Set();
  const SKIP = new Set(['flat', 'flat_long', 'grav_flat', 'coin_jump', 'coin_block', 'coin_orb', 'coin_ground']);
  for (let i = 0; i < recipe.length; i++) {
    const p = PATTERNS[recipe[i]];
    if (!p || SKIP.has(p.id)) continue;
    const h = HARD[p.id] ?? 3;
    hardSum += h; hardMax = Math.max(hardMax, h); n++;
    forms.add(p.form);
    speeds.add(p.speed);
  }
  const mean = n ? hardSum / n : 0;
  const secs = level.length / SPEEDS.normal;
  evCount = (level.solution || []).length;
  const density = evCount / Math.max(1, secs); // appuis par seconde (à vitesse normale)
  const speedFactor = { slow: 0.85, normal: 1, fast: 1.12, faster: 1.22 };
  let sf = 1;
  if (recipe.length) {
    // vitesse dominante : celle du niveau (modes) + pics
    const counts = {};
    for (const r of recipe) { const s = PATTERNS[r].speed; counts[s] = (counts[s] || 0) + 1; }
    let best = 'normal', bc = 0;
    for (const k in counts) if (counts[k] > bc) { bc = counts[k]; best = k; }
    sf = speedFactor[best] * (speeds.size > 1 ? 1.04 : 1);
  }
  const formBonus = Math.min(0.5, Math.max(0, forms.size - 2) * 0.12);
  const score = mean * sf + hardMax * 0.16 + density * 0.35 + formBonus;
  const thresholds = [2.5, 3.2, 4.0, 4.8, 5.8];
  let idx = 0;
  while (idx < thresholds.length && score >= thresholds[idx]) idx++;
  return { id: DIFFICULTIES[idx].id, score: Math.round(score * 100) / 100 };
}

export const LEVELS = [];
for (const w of WORLDS) {
  for (let i = 0; i < 10; i++) LEVELS.push(buildLevel(w, i));
}

export function getWorld(id) { return WORLDS[id]; }
export function getLevel(id) { return LEVELS[id - 1]; }

// Palette concrète d'un niveau (couleurs dérivées du monde + variation par niveau)
export function levelPalette(level) {
  const w = WORLDS[level.world];
  const hue = ((level.hue % 360) + 360) % 360;
  const rot = (base, delta) => {
    // applique un décalage de teinte à une couleur hsl du monde
    const m = /^hsl\((\d+)/.exec(base);
    if (!m) return base;
    return base.replace(/^hsl\(\d+/, `hsl(${(Number(m[1]) + delta + 360) % 360}`);
  };
  void rot;
  return {
    bg: w.bg,
    accent: `hsl(${hue}, 100%, 62%)`,
    accent2: `hsl(${(hue + 140) % 360}, 100%, 64%)`,
    ground: w.ground,
    groundLine: `hsl(${hue}, 100%, 60%)`,
    hazard: `hsl(${(hue + 140) % 360}, 100%, 62%)`,
    deco: w.deco,
    hue,
  };
}
