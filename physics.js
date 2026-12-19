// NEON RUSH - moteur physique (pas fixe, déterministe, partagé navigateur / Node)
// Aucune dépendance DOM : ce module est importé par le jeu et par le solveur de niveaux.

export const CEIL_Y = 60;      // bas du plafond solide
export const GROUND_Y = 440;   // haut du sol solide
export const VIEW_W = 960;     // largeur logique de la vue
export const VIEW_H = 540;     // hauteur logique de la vue
export const DT = 1 / 120;     // pas physique fixe

export const SPEEDS = { slow: 300, normal: 360, fast: 450, faster: 540 };
export const SPEED_LABELS = { slow: 'Lent', normal: 'Normal', fast: 'Rapide', faster: 'Très rapide' };
export const FORMS = ['cube', 'ship', 'ball', 'ufo', 'wave', 'robot', 'spider', 'swing'];
export const FORM_LABELS = {
  cube: 'Cube', ship: 'Ship', ball: 'Ball', ufo: 'UFO',
  wave: 'Wave', robot: 'Robot', spider: 'Spider', swing: 'Swing',
};

export const G = 2400;
export const JUMP_V = 740;
export const ROBOT_V = 760;
export const MAX_FALL = 1500;
export const SHIP_UP = 2900;
export const SHIP_DOWN = 2000;
export const SHIP_MAX = 520;
export const UFO_G = 2200;
export const UFO_IMP = 560;
export const SWING_G = 1728;
export const WAVE_SLOPE = 0.95;
export const DASH_MULT = 1.8;
export const DASH_TIME = 0.32;
export const PAD_POWER = { yellow: 900, pink: 760, red: 640 };
export const BOUNCE_POWER = 880;
export const ORB_POWER = 740;
export const BASE_SIZE = 40;
export const MINI_SIZE = 20;

const EPS = 1e-6;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const mod1 = (v) => ((v % 1) + 1) % 1;

function overlap(ax, ay, aw, ah, bx, by, bw, bh) {
  return ax < bx + bw - EPS && ax + aw > bx + EPS && ay < by + bh - EPS && ay + ah > by + EPS;
}

// Distance entre un point et un rectangle (0 si dedans)
function pointRectDist(px, py, x, y, w, h) {
  const dx = Math.max(x - px, 0, px - (x + w));
  const dy = Math.max(y - py, 0, py - (y + h));
  return Math.hypot(dx, dy);
}

export class Engine {
  constructor(level) {
    this.level = level;
    this._prepare();
    this.reset();
  }

  _prepare() {
    const objs = this.level.objects;
    this.staticSolids = [
      { x: -1e6, y: GROUND_Y, w: 2e6, h: 1e6, obj: { t: 'ground' } },
      { x: -1e6, y: CEIL_Y - 1e6, w: 2e6, h: 1e6, obj: { t: 'ceil' } },
    ];
    this.dynObjects = [];
    this.spikes = [];
    this.saws = [];
    this.timedHazards = [];
    this.zones = [];
    this.pads = [];
    this.orbs = [];
    this.portals = [];
    this.coinObjs = [];
    this.solidsAll = [];
    objs.forEach((o, i) => {
      o._i = i;
      if (o.t === 'solid' || o.t === 'break' || o.t === 'bounce') {
        this.staticSolids.push({ x: o.x, y: o.y, w: o.w, h: o.h, obj: o });
      } else if (o.t === 'platform' || o.t === 'vanish' || o.t === 'door') {
        o.bx = o.x; o.by = o.y;
        o._on = true; o._dx = 0; o._dy = 0;
        this.dynObjects.push(o);
        this.solidsAll.push(o);
      } else if (o.t === 'spike') {
        this.spikes.push(o);
      } else if (o.t === 'saw') {
        this.saws.push(o);
      } else if (o.t === 'laser' || o.t === 'ghost') {
        this.timedHazards.push(o);
      } else if (o.t === 'zgrav') {
        this.zones.push(o);
      } else if (o.t === 'pad') {
        this.pads.push(o);
      } else if (o.t === 'orb') {
        this.orbs.push(o);
      } else if (o.t === 'portal') {
        this.portals.push(o);
      } else if (o.t === 'coin') {
        this.coinObjs.push(o);
      }
    });
  }

  reset() {
    const lv = this.level;
    this.t = 0;
    this.form = lv.startForm || 'cube';
    this.grav = lv.startGrav || 1;
    this.size = lv.startSize || 1;
    this.speedName = lv.speed || 'normal';
    this.speed = SPEEDS[this.speedName];
    this.w = this.size === 0.5 ? MINI_SIZE : BASE_SIZE;
    this.h = this.w;
    this.x = lv.startX ?? 0;          // coin haut-gauche ; centre = startX + 20 au départ
    this.y = this.grav < 0 ? CEIL_Y : GROUND_Y - this.h;
    this.vy = 0;
    this.grounded = true;
    this.prevDown = false;
    this.dashT = 0;
    this.dead = false;
    this.deathReason = null;
    this.finished = false;
    this.mirror = false;
    this.used = new Set();
    this.coins = [false, false, false];
    this.robotHold = 0;
    this.spiderCd = 0;
    this.ride = null;
    this.jumps = 0;
    this.maxX = this.x + this.w / 2;
    this.zgActive = false;
    this.zgT = 0;
    this.time = 0;
    // remise à zéro des objets dynamiques (ils sont mutés pendant la simulation)
    for (const o of this.dynObjects) { o.x = o.bx; o.y = o.by; o._on = true; o._dx = 0; o._dy = 0; }
    // les blocs cassés sont mémorisés dans used (clé 'b'+index) : rien à réinitialiser ici
  }

  get cx() { return this.x + this.w / 2; }
  get cy() { return this.y + this.h / 2; }

  progress() {
    const len = this.level.length;
    return clamp((this.maxX - 20) / (len - 20), 0, 1);
  }

  snapshot() {
    return {
      t: this.t, form: this.form, grav: this.grav, size: this.size,
      speedName: this.speedName, speed: this.speed, w: this.w, h: this.h,
      x: this.x, y: this.y, vy: this.vy, grounded: this.grounded, dashT: this.dashT,
      mirror: this.mirror, used: [...this.used], coins: [...this.coins],
      robotHold: this.robotHold, spiderCd: this.spiderCd,
      ride: this.ride ? this.ride._i : -1,
      jumps: this.jumps, maxX: this.maxX, time: this.time,
      zgActive: this.zgActive, zgT: this.zgT,
    };
  }

  restore(s) {
    this.t = s.t; this.form = s.form; this.grav = s.grav; this.size = s.size;
    this.speedName = s.speedName; this.speed = s.speed; this.w = s.w; this.h = s.h;
    this.x = s.x; this.y = s.y; this.vy = s.vy; this.grounded = s.grounded; this.dashT = s.dashT;
    this.mirror = s.mirror; this.used = new Set(s.used); this.coins = [...s.coins];
    this.robotHold = s.robotHold; this.spiderCd = s.spiderCd;
    this.ride = s.ride >= 0 ? this.solidsAll[s.ride] : null;
    this.jumps = s.jumps; this.maxX = s.maxX; this.time = s.time;
    this.zgActive = s.zgActive; this.zgT = s.zgT;
    this.prevDown = false; this.dead = false; this.finished = false; this.deathReason = null;
  }

  // --- dynamique des objets ---
  // L'horloge est basée sur la position du joueur : clock = (cx - x_objet) / vitesse de référence.
  // Le comportement ne dépend donc jamais de l'heure de départ du motif dans le niveau
  // (solutions reproductibles) tout en restant calé sur le tempo (périodes en secondes = battements).
  _clock(o, cx) {
    return (cx - (o.bx ?? o.x)) / (o.refSpeed || 360);
  }

  _updateDynamics(cx) {
    for (const o of this.dynObjects) {
      const tt = this._clock(o, cx) / o.period + (o.phase || 0);
      if (o.t === 'platform') {
        const off = o.amp * Math.sin(2 * Math.PI * tt);
        const dOff = o.amp * Math.cos(2 * Math.PI * tt) * (2 * Math.PI / o.period) * DT;
        if (o.axis === 'x') { o.x = o.bx + off; o.y = o.by; o._dx = dOff; o._dy = 0; }
        else { o.x = o.bx; o.y = o.by + off; o._dx = 0; o._dy = dOff; }
        o._on = true;
      } else if (o.t === 'vanish') {
        o._on = mod1(tt) < (o.duty ?? 0.55);
        o._dx = 0; o._dy = 0;
      } else if (o.t === 'door') {
        o._on = mod1(tt) < (o.closed ?? 0.5);
        o._dx = 0; o._dy = 0;
      }
    }
  }

  _breaking() {
    return this.form === 'ship' || this.form === 'wave' || this.dashT > 0;
  }

  // Renvoie true si (px,py,pw,ph) touche un solide. Les blocs destructibles traversés
  // par Ship / Wave / Dash sont détruits et ne bloquent pas.
  _touchSolid(px, py, pw, ph, out) {
    for (let i = 0; i < this.staticSolids.length; i++) {
      const s = this.staticSolids[i];
      if (!overlap(px, py, pw, ph, s.x, s.y, s.w, s.h)) continue;
      const o = s.obj;
      if (o.t === 'break') {
        const key = 'b' + o._i;
        if (this._breaking()) {
          if (!this.used.has(key)) { this.used.add(key); if (out) out.push('break'); }
          continue;
        }
        if (this.used.has(key)) continue;
      }
      return s;
    }
    for (let i = 0; i < this.dynObjects.length; i++) {
      const s = this.dynObjects[i];
      if (!s._on) continue;
      if (overlap(px, py, pw, ph, s.x, s.y, s.w, s.h)) return s;
    }
    return null;
  }

  _die(reason, out) {
    this.dead = true;
    this.deathReason = reason;
    out.push('death');
    return out;
  }

  /**
   * Avance d'un pas fixe DT.
   * input: { down:boolean }  (état de la touche / de l'écran)
   * Retourne la liste des événements : jump, flip, spider, bounce, pad, orb, portal,
   * teleport, coin, break, death, win.
   */
  step(input) {
    const out = [];
    if (this.dead || this.finished) return out;
    const lv = this.level;

    const down = !!(input && input.down);
    const pressed = down && !this.prevDown;
    this.prevDown = down;
    this.t += DT;
    this.time += DT;
    if (this.spiderCd > 0) this.spiderCd -= DT;
    if (this.dashT > 0) this.dashT = Math.max(0, this.dashT - DT);

    this._updateDynamics(this.cx);

    // ---- actions de pression
    if (pressed) {
      switch (this.form) {
        case 'cube':
          if (this.grounded) { this.vy = -JUMP_V * this.grav; this.grounded = false; this.jumps++; out.push('jump'); }
          break;
        case 'robot':
          if (this.grounded) {
            this.vy = -ROBOT_V * this.grav; this.grounded = false; this.robotHold = 0;
            this.jumps++; out.push('jump');
          }
          break;
        case 'ball':
        case 'swing':
          this.grav = -this.grav; this.vy = 0; this.grounded = false; out.push('flip');
          break;
        case 'ufo':
          this.vy = -UFO_IMP * this.grav; out.push('jump');
          break;
        case 'spider':
          if (this.grounded && this.spiderCd <= 0) {
            this.grav = -this.grav;
            this.y = this.grav < 0 ? CEIL_Y : GROUND_Y - this.h;
            this.vy = 0; this.grounded = true; this.ride = null;
            this.spiderCd = 0.09; out.push('spider');
          }
          break;
        default: break;
      }
    }

    // ---- zones de gravité instable (horloge locale à l'entrée dans la zone)
    let inZone = false;
    for (const z of this.zones) {
      if (this.cx > z.x - this.w / 2 && this.cx < z.x + z.w + this.w / 2 &&
          this.cy > z.y - this.h / 2 && this.cy < z.y + z.h + this.h / 2) {
        inZone = true;
        if (!this.zgActive) { this.zgActive = true; this.zgT = 0; }
        this.zgT += DT;
        const period = z.period || 1;
        this.grav = ((this.zgT % period) / period) < 0.5 ? 1 : -1;
        break;
      }
    }
    if (!inZone) { this.zgActive = false; }

    // ---- gravité / vitesse verticale
    const f = this.form;
    if (this.dashT > 0) {
      this.vy = 0;
    } else if (f === 'wave') {
      this.vy = (down ? -1 : 1) * WAVE_SLOPE * this.speed * this.grav;
    } else if (f === 'ship') {
      this.vy += (down ? -SHIP_UP : SHIP_DOWN) * this.grav * DT;
      this.vy = clamp(this.vy, -SHIP_MAX, SHIP_MAX);
    } else if (f === 'ufo') {
      this.vy += UFO_G * this.grav * DT;
    } else if (f === 'swing') {
      this.vy += SWING_G * this.grav * DT;
    } else if (f === 'robot') {
      let gg = G;
      if (down && this.vy * this.grav < 0 && this.robotHold < 0.26) { gg = G * 0.42; this.robotHold += DT; }
      this.vy += gg * this.grav * DT;
    } else {
      this.vy += G * this.grav * DT;
    }
    this.vy = clamp(this.vy, -MAX_FALL, MAX_FALL);

    // ---- déplacement horizontal (toujours vers la droite ; le miroir n'est que visuel)
    const spd = this.speed * (this.dashT > 0 ? DASH_MULT : 1);
    if (this.ride && this.grounded) { this.x += this.ride._dx || 0; this.y += this.ride._dy || 0; }
    this.x += spd * DT;

    // collision latérale = crash (tolérance verticale de 1,5 px : contact de surface)
    if (this._touchSolid(this.x, this.y + 1.5, this.w, this.h - 3, out)) {
      return this._die('crash', out);
    }

    // ---- déplacement vertical + résolution
    this.y += this.vy * DT;
    this.grounded = false;
    let landed = false;
    for (let iter = 0; iter < 4; iter++) {
      const s = this._touchSolid(this.x, this.y, this.w, this.h, out);
      if (!s) break;
      if (this.form === 'wave') return this._die('crash', out);
      if (this.vy > 0) {
        this.y = s.y - this.h;
        if (this.grav > 0) { this.grounded = true; this.ride = s.obj || null; landed = true; }
        this.vy = 0;
      } else if (this.vy < 0) {
        this.y = s.y + s.h;
        if (this.grav < 0) { this.grounded = true; this.ride = s.obj || null; landed = true; }
        this.vy = 0;
      } else {
        if (this.grav > 0) { this.y = s.y - this.h; this.grounded = true; this.ride = s.obj || null; }
        else { this.y = s.y + s.h; this.grounded = true; this.ride = s.obj || null; }
        landed = true;
      }
    }

    // plateforme rebondissante
    if (landed && this.ride && this.ride.t === 'bounce') {
      this.vy = -BOUNCE_POWER * this.grav;
      this.grounded = false;
      this.ride = null;
      out.push('bounce');
    }

    // ---- dangers
    if (!this._hazardHit(this.cx)) return this._die('hazard', out);

    // ---- déclencheurs : pads, orbes, portails, pièces
    const px = this.x, py = this.y, pw = this.w, ph = this.h;
    for (const o of this.pads) {
      if (this.used.has('p' + o._i)) continue;
      if (!overlap(px, py, pw, ph, o.x, o.y, o.w || 44, o.h || 14)) continue;
      this.used.add('p' + o._i);
      const k = o.kind || 'yellow';
      if (k === 'blue') { this.grav = -this.grav; this.vy = 0; this.grounded = false; }
      else { this.vy = -(PAD_POWER[k] || 900) * this.grav; this.grounded = false; }
      out.push('pad');
    }
    if (pressed) {
      for (const o of this.orbs) {
        if (this.used.has('o' + o._i)) continue;
        const r = o.r || 22;
        if (pointRectDist(o.x, o.y, px, py, pw, ph) > r + 6) continue;
        this.used.add('o' + o._i);
        const k = o.kind || 'yellow';
        if (k === 'blue') { this.grav = -this.grav; this.vy = 0; this.grounded = false; }
        else if (k === 'dash') { this.dashT = DASH_TIME; this.vy = 0; }
        else { this.vy = -ORB_POWER * this.grav; this.grounded = false; }
        out.push('orb');
      }
    }
    for (const o of this.portals) {
      if (this.used.has('t' + o._i)) continue;
      if (!overlap(px, py, pw, ph, o.x, o.y, o.w, o.h)) continue;
      this.used.add('t' + o._i);
      this._applyPortal(o, out);
    }
    for (const o of this.coinObjs) {
      const idx = o.i ?? 0;
      if (this.coins[idx]) continue;
      if (overlap(px, py, pw, ph, o.x - 16, o.y - 16, 32, 32)) {
        this.coins[idx] = true;
        out.push('coin');
      }
    }

    if (this.cx > this.maxX) this.maxX = this.cx;

    // ---- arrivée
    if (this.cx >= lv.length) {
      this.finished = true;
      out.push('win');
    }
    return out;
  }

  _applyPortal(o, out) {
    const k = o.kind;
    if (k === 'form') {
      if (this.form !== o.to) {
        this.form = o.to;
        this.vy = 0;
        if (o.to === 'cube' || o.to === 'robot' || o.to === 'spider' || o.to === 'ball') {
          // la gravité reprend ses droits
        }
      }
      out.push('portal');
    } else if (k === 'grav') {
      this.grav = o.to === 'up' ? -1 : 1;
      this.vy = 0; this.grounded = false; this.ride = null;
      out.push('portal');
    } else if (k === 'speed') {
      this.speedName = o.to; this.speed = SPEEDS[o.to];
      out.push('portal');
    } else if (k === 'size') {
      const ns = o.to === 'mini' ? MINI_SIZE : BASE_SIZE;
      if (ns !== this.w) {
        const cx = this.cx, cy = this.cy;
        this.w = ns; this.h = ns;
        this.x = cx - ns / 2; this.y = cy - ns / 2;
        this.size = o.to === 'mini' ? 0.5 : 1;
        // si l'agrandissement chevauche un solide, on pousse le joueur vers le côté libre le plus proche
        if (this._touchSolid(this.x, this.y, this.w, this.h, null)) {
          let done = false;
          for (let k = 1; k <= 80 && !done; k++) {
            if (!this._touchSolid(this.x, this.y - k, this.w, this.h, null)) { this.y -= k; done = true; }
          }
          for (let k = 1; k <= 80 && !done; k++) {
            if (!this._touchSolid(this.x, this.y + k, this.w, this.h, null)) { this.y += k; done = true; }
          }
        }
      }
      out.push('portal');
    } else if (k === 'mirror') {
      this.mirror = !this.mirror;
      out.push('portal');
    } else if (k === 'teleport') {
      this.x = o.tx - this.w / 2;
      this.y = o.ty - this.h / 2;
      this.ride = null;
      out.push('teleport');
    }
  }

  _hazardHit(pcx) {
    // hitbox de danger légèrement réduite pour être juste avec le joueur
    const ix = this.x + 3, iy = this.y + 3, iw = this.w - 6, ih = this.h - 6;
    const cx = this.cx, cy = this.cy;

    for (const o of this.spikes) {
      const up = o.dir !== 'down';
      const hw = o.w * 0.45, hh = o.h * 0.62;
      const hx = o.x + (o.w - hw) / 2;
      const hy = up ? o.y + o.h - hh : o.y;
      if (overlap(ix, iy, iw, ih, hx, hy, hw, hh)) return false;
    }
    for (const o of this.saws) {
      const r = (o.r || 40) * 0.7;
      if (pointRectDist(o.x, o.y, ix, iy, iw, ih) < r) return false;
      void cx; void cy;
    }
    for (const o of this.timedHazards) {
      const ph = mod1(this._clock(o, pcx) / o.period + (o.phase || 0));
      const active = o.t === 'laser' ? ph < (o.duty ?? 0.5) : ph < (o.window ?? 0.25);
      if (!active) continue;
      if (overlap(ix, iy, iw, ih, o.x, o.y, o.w, o.h)) return false;
    }
    return true;
  }
}
