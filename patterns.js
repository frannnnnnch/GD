// NEON RUSH - bibliothèque de motifs (sections de niveau)
// Chaque motif est un bloc de géométrie + sa solution d'entrées (événements x : appui/relâchement).
// Les événements sont exprimés en position horizontale du centre du joueur : la solution ne dépend
// donc jamais de la vitesse exacte ni de l'heure de départ du motif dans le niveau.
// Les portails de conversion (forme, gravité, taille, vitesse) sont insérés automatiquement par
// le constructeur (levels.js) entre deux motifs.

import { GROUND_Y as GY, CEIL_Y as CY, SPEEDS } from './physics.js';

export const S = SPEEDS;

// --- aides de construction ---
export const blk = (x, y, w, h, extra = {}) => ({ t: 'solid', x, y, w, h, ...extra });
export const brk = (x, y, w, h) => ({ t: 'break', x, y, w, h });
export const spike = (x, y = GY - 40, dir = 'up') => ({ t: 'spike', x, y, w: 40, h: 40, dir });
export const spikeOn = (x, surfaceY, dir = 'up') => ({
  t: 'spike', x, y: dir === 'down' ? surfaceY : surfaceY - 40, w: 40, h: 40, dir,
});
export const saw = (x, y, r = 40) => ({ t: 'saw', x, y, r });
export const pad = (x, kind = 'yellow', y = GY - 14) => ({ t: 'pad', kind, x, y, w: 44, h: 14 });
export const orb = (x, y, kind = 'yellow', r = 22) => ({ t: 'orb', kind, x, y, r });
export const plat = (x, y, w, h, opts) => ({ t: 'platform', x, y, w, h, ...opts });
export const vanish = (x, y, w, h, opts) => ({ t: 'vanish', x, y, w, h, ...opts });
export const door = (x, y, w, h, opts) => ({ t: 'door', x, y, w, h, ...opts });
export const laser = (x, y, w, h, opts) => ({ t: 'laser', x, y, w, h, ...opts });
export const ghost = (x, y, w, h, opts) => ({ t: 'ghost', x, y, w, h, ...opts });
export const bounce = (x, y, w, h) => ({ t: 'bounce', x, y, w, h });
export const zgrav = (x, y, w, h, opts) => ({ t: 'zgrav', x, y, w, h, ...opts });
export const coin = (x, y, i = 0) => ({ t: 'coin', x, y, i });
export const portal = (kind, x, extra = {}) => ({ t: 'portal', kind, x, y: CY, w: 28, h: GY - CY, ...extra });
export const ev = (x, down) => ({ x, down });
/** appui bref : down à x, relâchement à x + hold */
export const tap = (x, hold = 8) => [ev(x, true), ev(x + hold, false)];
/** maintien : down à x1, relâchement à x2 */
export const hold = (x1, x2) => [ev(x1, true), ev(x2, false)];

export const PATTERNS = {};
function def(id, opts, fn) {
  PATTERNS[id] = {
    id, form: 'cube', grav: 1, size: 1, speed: 'normal', len: 600,
    tags: [], exit: {}, ...opts, build: fn,
  };
}

// ============================================================================
// CUBE - gravité normale
// ============================================================================

def('flat', { len: 300 }, () => ({ objects: [], events: [] }));

def('flat_long', { len: 420 }, () => ({ objects: [], events: [] }));

def('spike1', { len: 440, tags: ['pic'] }, () => ({
  objects: [spike(200)], events: tap(174),
}));

def('spike2', { len: 500, tags: ['pics'] }, () => ({
  objects: [spike(200), spike(240)], events: tap(174),
}));

def('spike3', { len: 580, tags: ['pics'] }, () => ({
  objects: [spike(200), spike(240), spike(280)], events: tap(174),
}));

def('block_land', { len: 660, tags: ['bloc'] }, () => ({
  objects: [blk(180, 400, 160, 40)], events: tap(60),
}));

def('saw1', { len: 580, tags: ['scie'] }, () => ({
  objects: [saw(240, 440, 40)], events: tap(180),
}));

def('saw_pair', { len: 640, tags: ['scies'] }, () => ({
  objects: [saw(200, 440, 36), saw(280, 440, 36)], events: tap(140),
}));

def('pad_yellow', { len: 660, tags: ['pad'] }, () => ({
  objects: [pad(200, 'yellow'), spike(300), spike(340), spike(380)], events: [],
}));

def('pad_pink', { len: 580, tags: ['pad'] }, () => ({
  objects: [pad(200, 'pink'), spike(260), spike(300)], events: [],
}));

def('orb_jump', { len: 720, tags: ['orbe'] }, () => ({
  objects: [
    spike(340), spike(380), spike(420), spike(460),
    orb(300, 300, 'yellow'),
  ],
  events: [...tap(134), ...tap(280)],
}));

def('orb_dash', { len: 800, tags: ['orbe dash'] }, () => ({
  objects: [
    spike(300), spike(340), spike(380), spike(420), spike(460),
    orb(260, 300, 'dash'),
  ],
  events: [...tap(140), ...tap(240)],
}));

def('orb_blue', {
  len: 660, tags: ['orbe gravité'], exit: { grav: -1 },
}, () => ({
  objects: [
    spike(200), spike(240),
    orb(300, 300, 'blue'),
  ],
  events: [...tap(174), ...tap(280)],
}));

def('grav_flip', { len: 540, tags: ['portail gravité'], exit: { grav: -1 } }, () => ({
  objects: [portal('grav', 120, { to: 'up' })], events: [],
}));

def('grav_flat', { len: 360, grav: -1 }, () => ({ objects: [], events: [] }));

def('ceil_spike1', { len: 460, grav: -1, tags: ['pic plafond'] }, () => ({
  objects: [spike(200, CY, 'down')], events: tap(174),
}));

def('ceil_spike3', { len: 580, grav: -1, tags: ['pics plafond'] }, () => ({
  objects: [spike(200, CY, 'down'), spike(240, CY, 'down'), spike(280, CY, 'down')], events: tap(174),
}));

def('grav_ceil_block', { len: 640, grav: -1, tags: ['bloc plafond'] }, () => ({
  objects: [blk(180, CY, 160, 40)], events: tap(60),
}));

def('zgrav_drift', { len: 800, tags: ['gravité instable'] }, () => ({
  objects: [zgrav(120, 0, 360, 440, { period: 1.0 })], events: [],
}));

def('teleport_hop', { len: 800, tags: ['téléporteur'] }, () => ({
  objects: [
    portal('teleport', 200, { y: 340, h: 100, tx: 520, ty: 360 }),
    spike(280), spike(320), spike(360), spike(400),
  ],
  events: [],
}));

def('mirror_zone', { len: 760, tags: ['miroir'] }, () => ({
  objects: [portal('mirror', 100), portal('mirror', 600)], events: [],
}));

def('mini_run', {
  len: 600, size: 0.5, tags: ['mini'], exit: { size: 0.5 },
}, () => ({
  objects: [spike(200), spike(240), spike(280)], events: tap(174),
}));

def('to_mini', { len: 420, tags: ['mini'], exit: { size: 0.5 } }, () => ({
  objects: [portal('size', 120, { to: 'mini' })], events: [],
}));

def('to_normal', { len: 440, size: 0.5, tags: ['mini'], exit: { size: 1 } }, () => ({
  objects: [portal('size', 120, { to: 'normal' })], events: [],
}));

// vitesse
def('spike_slow', { len: 480, speed: 'slow', tags: ['pics'] }, () => ({
  objects: [spike(180), spike(220), spike(260)], events: tap(154),
}));

def('spike_fast', { len: 560, speed: 'fast', tags: ['pics'] }, () => ({
  objects: [spike(200), spike(240), spike(280), spike(320)], events: tap(174),
}));

def('block_fast', { len: 720, speed: 'fast', tags: ['bloc'] }, () => ({
  objects: [blk(200, 400, 180, 40)], events: tap(80),
}));

// plateforme mobile verticale
def('platform_ride', { len: 680, tags: ['plateforme mobile'] }, () => ({
  objects: [plat(220, 380, 140, 16, { axis: 'y', amp: 40, period: 1.6, phase: 0, refSpeed: 360 })],
  events: tap(100),
}));

// plateformes qui disparaissent
def('vanish_run', { len: 780, tags: ['plateforme disparition'] }, () => ({
  objects: [
    vanish(180, 400, 100, 16, { period: 1.2, phase: 0.08, duty: 0.62, refSpeed: 360 }),
    vanish(320, 400, 100, 16, { period: 1.2, phase: 0.08, duty: 0.62, refSpeed: 360 }),
    vanish(460, 400, 100, 16, { period: 1.2, phase: 0.08, duty: 0.62, refSpeed: 360 }),
    spike(290), spike(430),
  ],
  events: tap(60),
}));

// porte automatique
def('door_run', { len: 660, tags: ['porte'] }, () => ({
  objects: [door(240, 300, 30, 140, { period: 1.6, phase: 0.55, closed: 0.5, refSpeed: 360 })],
  events: [],
}));

// laser
def('laser_jump', { len: 660, tags: ['laser'] }, () => ({
  objects: [laser(240, 380, 16, 60, { period: 1.2, phase: 0, duty: 0.5, refSpeed: 360 })],
  events: tap(170),
}));

// obstacle invisible temporaire
def('ghost_spike', { len: 580, tags: ['obstacle invisible'] }, () => ({
  objects: [ghost(200, 380, 40, 60, { period: 1.4, phase: 0.1, window: 0.3, refSpeed: 360 })],
  events: tap(130),
}));

// blocs destructibles : traversés par Ship / Wave / Dash
def('break_blocks_cube', { len: 620, tags: ['bloc destructible'] }, () => ({
  objects: [blk(300, 320, 60, 60)],
  events: [],
}));

// plateforme rebondissante
def('bounce_platform', { len: 800, tags: ['rebond'] }, () => ({
  objects: [bounce(220, 360, 120, 16)],
  events: tap(60),
}));

// combos cube
def('combo_spike_block', { len: 900, tags: ['combo'] }, () => ({
  objects: [spike(200), spike(240), blk(560, 400, 140, 40)],
  events: [...tap(174), ...tap(440)],
}));

def('combo_pad_spikes', { len: 720, tags: ['pad'] }, () => ({
  objects: [pad(180, 'yellow'), spike(260), spike(300), spike(340)],
  events: [],
}));

def('stairs', { len: 800, tags: ['bloc'] }, () => ({
  objects: [blk(180, 400, 120, 40), blk(340, 360, 140, 80)],
  events: [...tap(60), ...tap(280)],
}));

def('block_spike_top', { len: 820, tags: ['bloc', 'pic'] }, () => ({
  objects: [blk(180, 400, 160, 40), spikeOn(260, 360, 'up'), spikeOn(300, 360, 'up')],
  // le joueur saute sur le bloc APRÈS les pics : il passe dessous ? Non : il doit sauter par-dessus le bloc.
  events: [],
}));
delete PATTERNS.block_spike_top;

def('pad_blue', {
  len: 660, tags: ['pad gravité'], exit: { grav: -1 },
}, () => ({
  objects: [pad(200, 'blue')], events: [],
}));

// ============================================================================
// CUBE - vitesse rapide (motifs dédiés)
// ============================================================================
def('saw_fast', { len: 640, speed: 'fast', tags: ['scie'] }, () => ({
  objects: [saw(260, 440, 40)], events: tap(195),
}));

// ============================================================================
// SHIP - gravité normale (entrée : y = 400, au sol)
// ============================================================================

def('ship_flat', { form: 'ship', len: 520, tags: ['ship'], exit: { form: 'ship' } }, () => ({
  objects: [], events: [],
}));

def('ship_pillars', { form: 'ship', len: 780, tags: ['ship', 'piliers'], exit: { form: 'ship' } }, () => ({
  objects: [blk(240, 300, 60, 140), blk(420, CY, 60, 140)],
  events: hold(60, 200),
}));

def('ship_zigzag', { form: 'ship', len: 720, tags: ['ship', 'couloir'], exit: { form: 'ship' } }, () => ({
  objects: [blk(200, 320, 60, 120), blk(340, CY, 60, 140)],
  events: hold(40, 170),
}));

def('ship_tunnel', { form: 'ship', len: 780, tags: ['ship', 'tunnel'], exit: { form: 'ship' } }, () => ({
  objects: [blk(180, CY, 360, 120), blk(180, 360, 360, 80)],
  events: hold(20, 280),
}));

def('ship_saw', { form: 'ship', len: 720, tags: ['ship', 'scie'], exit: { form: 'ship' } }, () => ({
  objects: [saw(260, 420, 44)],
  events: hold(60, 200),
}));

def('ship_break', { form: 'ship', len: 760, tags: ['ship', 'bloc destructible'], exit: { form: 'ship' } }, () => ({
  objects: [brk(260, 320, 60, 120), brk(340, 320, 60, 120)],
  events: [],
}));

// ============================================================================
// BALL
// ============================================================================

def('ball_flat', { form: 'ball', len: 520, tags: ['ball'], exit: { form: 'ball' } }, () => ({
  objects: [], events: [],
}));

def('ball_spikes', { form: 'ball', len: 920, tags: ['ball', 'pics'], exit: { form: 'ball' } }, () => ({
  objects: [spike(300), spike(340), spike(380), spike(420), spike(460), spike(500)],
  events: [...tap(200), ...tap(600)],
}));

def('ball_ceil_spikes', { form: 'ball', len: 920, tags: ['ball', 'pics'], exit: { form: 'ball' } }, () => ({
  objects: [
    spike(300), spike(340), spike(380),
    spike(520, CY, 'down'), spike(560, CY, 'down'), spike(600, CY, 'down'),
  ],
  events: [...tap(200), ...tap(440)],
}));

// ============================================================================
// UFO
// ============================================================================

def('ufo_flat', { form: 'ufo', len: 520, tags: ['ufo'], exit: { form: 'ufo' } }, () => ({
  objects: [], events: [],
}));

def('ufo_spikes', { form: 'ufo', len: 760, tags: ['ufo', 'pics'], exit: { form: 'ufo' } }, () => ({
  objects: [spike(300), spike(340), spike(380), spike(420), spike(460)],
  events: [...tap(230), ...tap(360)],
}));

// ============================================================================
// WAVE (le builder insère un portail de conversion après ; sortie : y <= 380)
// ============================================================================

// Le premier appui est placé AVANT le début du motif (-36) : le portail de conversion déclenche
// le mode wave vers x0-34, la onde doit déjà maintenir pour ne pas toucher le sol.
def('wave_flat', { form: 'wave', len: 520, tags: ['wave'], exit: { form: 'wave' } }, () => ({
  objects: [], events: hold(-36, 300),
}));

def('wave_zig', { form: 'wave', len: 920, tags: ['wave', 'couloir'], exit: { form: 'wave' } }, () => ({
  objects: [blk(260, CY, 100, 120), blk(620, 280, 100, 160)],
  events: [ev(-36, true), ev(100, false), ev(150, true), ev(280, false), ev(420, true), ev(660, false)],
}));

def('wave_break', { form: 'wave', len: 760, tags: ['wave', 'bloc destructible'], exit: { form: 'wave' } }, () => ({
  objects: [brk(300, 200, 60, 120), brk(300, 330, 60, 50)],
  events: [ev(-36, true), ev(200, false), ev(260, true), ev(380, false), ev(460, true), ev(560, false)],
}));

// ============================================================================
// ROBOT
// ============================================================================

def('robot_flat', { form: 'robot', len: 520, tags: ['robot'], exit: { form: 'robot' } }, () => ({
  objects: [], events: [],
}));

def('robot_tap', { form: 'robot', len: 620, tags: ['robot', 'pics'], exit: { form: 'robot' } }, () => ({
  objects: [spike(200), spike(240), spike(280)],
  events: tap(174),
}));

def('robot_high', { form: 'robot', len: 720, tags: ['robot', 'bloc'], exit: { form: 'robot' } }, () => ({
  objects: [blk(240, 280, 100, 160)],
  events: hold(100, 194),
}));

// ============================================================================
// SPIDER
// ============================================================================

def('spider_flat', { form: 'spider', len: 520, tags: ['spider'], exit: { form: 'spider' } }, () => ({
  objects: [], events: [],
}));

def('spider_spikes', { form: 'spider', len: 920, tags: ['spider', 'pics'], exit: { form: 'spider' } }, () => ({
  objects: [spike(300), spike(340), spike(380), spike(420), spike(460), spike(500)],
  events: [...tap(250), ...tap(650)],
}));

def('spider_zig', { form: 'spider', len: 1040, tags: ['spider', 'pics'], exit: { form: 'spider' } }, () => ({
  objects: [
    spike(260), spike(300), spike(340), spike(380), spike(420),
    spike(560, CY, 'down'), spike(600, CY, 'down'), spike(640, CY, 'down'), spike(680, CY, 'down'), spike(720, CY, 'down'),
  ],
  events: [...tap(220), ...tap(500)],
}));

// ============================================================================
// SWING
// ============================================================================

def('swing_flat', { form: 'swing', len: 520, tags: ['swing'], exit: { form: 'swing' } }, () => ({
  objects: [], events: [],
}));

def('swing_spikes', { form: 'swing', len: 1060, tags: ['swing', 'pics'], exit: { form: 'swing' } }, () => ({
  objects: [spike(320), spike(360), spike(400), spike(440), spike(480), spike(520), spike(560)],
  events: [...tap(220), ...tap(700)],
}));

// ============================================================================
// PIÈCES SECRÈTES (placées sur des trajectoires précises, validées par le solveur)
// ============================================================================

def('coin_jump', { len: 520, tags: ['pièce'] }, () => ({
  objects: [coin(225, 292, 0)], events: tap(114),
}));

def('coin_block', { len: 660, tags: ['pièce'] }, () => ({
  objects: [blk(180, 400, 160, 40), coin(260, 342, 0)], events: tap(60),
}));

def('coin_orb', { len: 720, tags: ['pièce'] }, () => ({
  objects: [
    spike(340), spike(380), spike(420), spike(460),
    orb(300, 300, 'yellow'), coin(391, 186, 0),
  ],
  events: [...tap(134), ...tap(280)],
}));

def('coin_ground', { len: 420, tags: ['pièce'] }, () => ({
  objects: [coin(220, 412, 0)], events: [],
}));
