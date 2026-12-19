// NEON RUSH - rendu Canvas 2D procédural (aucune image externe)
// Fond animé + parallaxe par monde, obstacles néon, formes, traînée, particules, effets.

import { VIEW_W, VIEW_H, CEIL_Y, GROUND_Y, SPEEDS } from './physics.js';
import { shopItem } from './progression.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;

export function getSkin(save) {
  const eq = (save && save.equipped) || {};
  const col = shopItem('color', eq.color) || shopItem('color', 'cyan');
  return {
    cube: eq.cube || 'square',
    pattern: eq.pattern || 'none',
    colorId: col.id,
    c1: col.c1,
    c2: col.c2,
    rainbow: !!col.rainbow,
    trail: eq.trail || 'line',
    death: eq.death || 'burst',
    glow: eq.glow || 'soft',
    anim: eq.anim || 'spin',
  };
}

export function skinColors(skin, time) {
  if (skin.rainbow) {
    const h = (time * 90) % 360;
    return { c1: `hsl(${h}, 100%, 62%)`, c2: `hsl(${(h + 70) % 360}, 100%, 55%)` };
  }
  return { c1: skin.c1, c2: skin.c2 };
}

// ---------------------------------------------------------------------------
// Chemin de la forme du joueur (centré en 0,0, taille s)
// ---------------------------------------------------------------------------
function shapePath(ctx, id, s) {
  const r = s / 2;
  ctx.beginPath();
  switch (id) {
    case 'diamond':
      ctx.moveTo(0, -r * 1.1); ctx.lineTo(r * 1.1, 0); ctx.lineTo(0, r * 1.1); ctx.lineTo(-r * 1.1, 0); ctx.closePath();
      break;
    case 'hex': {
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU - Math.PI / 2;
        const x = Math.cos(a) * r, y = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.closePath();
      break;
    }
    case 'circuit': {
      const c = r * 0.25;
      ctx.moveTo(-r + c, -r); ctx.lineTo(r, -r); ctx.lineTo(r, r - c); ctx.lineTo(r - c, r);
      ctx.lineTo(-r, r); ctx.lineTo(-r, -r + c); ctx.closePath();
      break;
    }
    case 'glitch':
      ctx.rect(-r, -r, r * 1.7, r * 2); ctx.rect(-r * 0.7, -r * 0.75, r * 1.7, r * 1.7); ctx.rect(-r, -r * 0.6, r * 2, r * 1.2);
      break;
    case 'crystal':
      ctx.moveTo(0, -r * 1.15); ctx.lineTo(r * 0.85, -r * 0.35); ctx.lineTo(r * 0.55, r); ctx.lineTo(-r * 0.55, r);
      ctx.lineTo(-r * 0.85, -r * 0.35); ctx.closePath();
      break;
    case 'star': {
      for (let i = 0; i < 10; i++) {
        const rad = i % 2 === 0 ? r * 1.08 : r * 0.5;
        const a = (i / 10) * TAU - Math.PI / 2;
        const x = Math.cos(a) * rad, y = Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.closePath();
      break;
    }
    case 'prism':
      ctx.moveTo(0, -r * 1.1); ctx.lineTo(r * 1.05, r * 0.9); ctx.lineTo(-r * 1.05, r * 0.9); ctx.closePath();
      break;
    default:
      ctx.rect(-r, -r, s, s);
  }
}

function drawPattern(ctx, pattern, s, color) {
  const r = s / 2;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = Math.max(1.2, s * 0.06);
  switch (pattern) {
    case 'stripes':
      for (let i = -4; i <= 4; i++) { ctx.beginPath(); ctx.moveTo(-r + i * r * 0.5 - r, -r); ctx.lineTo(-r + i * r * 0.5 + r, r); ctx.stroke(); }
      break;
    case 'checker':
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2 === 0) ctx.fillRect(-r + i * r / 2, -r + j * r / 2, r / 2, r / 2);
      break;
    case 'grid':
      for (let i = 1; i < 4; i++) {
        ctx.beginPath(); ctx.moveTo(-r + (i * s) / 4, -r); ctx.lineTo(-r + (i * s) / 4, r); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-r, -r + (i * s) / 4); ctx.lineTo(r, -r + (i * s) / 4); ctx.stroke();
      }
      break;
    case 'dots':
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { ctx.beginPath(); ctx.arc(-r + r * 0.66 + i * r * 0.68 - r * 0.33, -r + r * 0.66 + j * r * 0.68 - r * 0.33, r * 0.16, 0, TAU); ctx.fill(); }
      break;
    case 'chevron':
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(-r * 0.7 + i * r * 0.6, -r * 0.5); ctx.lineTo(-r * 0.25 + i * r * 0.6, 0); ctx.lineTo(-r * 0.7 + i * r * 0.6, r * 0.5);
        ctx.stroke();
      }
      break;
    case 'scan':
      for (let i = 0; i < 5; i++) ctx.fillRect(-r, -r + (i * s) / 5 + s * 0.04, s, s * 0.055);
      break;
    default: break;
  }
  ctx.restore();
}

// Dessine le joueur (une forme) centré sur (0,0), taille s, sans translation
export function drawForm(ctx, form, s, skin, colors, opt = {}) {
  const r = s / 2;
  const { c1, c2 } = colors;
  ctx.save();
  if (skin.glow !== 'soft') {
    ctx.shadowColor = c1;
    ctx.shadowBlur = skin.glow === 'halo' ? 26 : skin.glow === 'pulse' ? 14 + 8 * Math.sin((opt.time || 0) * 6) : 16;
  }
  if (form === 'cube') {
    ctx.save();
    if (skin.anim !== 'float') ctx.rotate(opt.spin || 0);
    let sx = 1, sy = 1;
    if (skin.anim === 'pulse') { const k = 1 + 0.08 * Math.sin((opt.time || 0) * 8); sx = k; sy = k; }
    else if (skin.anim === 'wobble') { sx = 1 + 0.12 * Math.sin((opt.time || 0) * 10); sy = 2 - sx; }
    else if (skin.anim === 'tilt') ctx.rotate(Math.sin((opt.time || 0) * 4) * 0.18);
    ctx.scale(sx, sy);
    if (skin.anim === 'float') ctx.translate(0, Math.sin((opt.time || 0) * 3.5) * s * 0.08);
    ctx.fillStyle = c2;
    ctx.globalAlpha = 0.9;
    ctx.save(); ctx.translate(-s * 0.34, s * 0.34); shapePath(ctx, skin.cube, s); ctx.fill(); ctx.restore();
    ctx.globalAlpha = 1;
    shapePath(ctx, skin.cube, s);
    const g = ctx.createLinearGradient(-r, -r, r, r);
    g.addColorStop(0, c1); g.addColorStop(1, c2);
    ctx.fillStyle = g;
    ctx.fill();
    if (skin.pattern !== 'none') {
      ctx.save();
      shapePath(ctx, skin.cube, s);
      ctx.clip();
      drawPattern(ctx, skin.pattern, s, '#04101f');
      ctx.restore();
    }
    shapePath(ctx, skin.cube, s);
    ctx.lineWidth = Math.max(2, s * 0.07);
    ctx.strokeStyle = '#ffffff';
    ctx.globalAlpha = 0.85;
    ctx.stroke();
    ctx.restore();
  } else if (form === 'ship') {
    ctx.rotate(clamp((opt.vy || 0) / 520, -1, 1) * 0.55);
    ctx.beginPath();
    ctx.moveTo(r * 1.25, 0); ctx.lineTo(-r * 0.6, -r * 0.78); ctx.lineTo(-r * 0.95, 0); ctx.lineTo(-r * 0.6, r * 0.78); ctx.closePath();
    const g = ctx.createLinearGradient(-r, 0, r, 0); g.addColorStop(0, c2); g.addColorStop(1, c1);
    ctx.fillStyle = g; ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.globalAlpha = 0.85;
    ctx.beginPath(); ctx.ellipse(r * 0.25, 0, r * 0.32, r * 0.2, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = c1; ctx.lineWidth = 2.5; ctx.globalAlpha = 0.9; ctx.stroke();
    if (skin.pattern !== 'none') { ctx.save(); ctx.beginPath(); ctx.rect(-r, -r * 0.8, r * 1.6, r * 1.6); ctx.clip(); drawPattern(ctx, skin.pattern, s * 0.8, '#04101f'); ctx.restore(); }
  } else if (form === 'ball') {
    ctx.rotate((opt.roll || 0));
    const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.2, 0, 0, r);
    g.addColorStop(0, c1); g.addColorStop(1, c2);
    ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fillStyle = g; ctx.fill();
    if (skin.pattern !== 'none') { ctx.save(); ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.clip(); drawPattern(ctx, skin.pattern, s, '#04101f'); ctx.restore(); }
    ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.strokeStyle = '#fff'; ctx.globalAlpha = 0.8; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, r * 0.45, 0, TAU); ctx.stroke();
  } else if (form === 'ufo') {
    const g = ctx.createLinearGradient(0, -r, 0, r); g.addColorStop(0, c1); g.addColorStop(1, c2);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(0, r * 0.25, r * 1.15, r * 0.5, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(0, r * 0.05, r * 0.55, Math.PI, 0); ctx.closePath(); ctx.fillStyle = c1; ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.globalAlpha = 0.9;
    for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.arc(i * r * 0.42, r * 0.3, r * 0.1, 0, TAU); ctx.fill(); }
    ctx.beginPath(); ctx.arc(0, r * 0.05, r * 0.55, Math.PI, 0); ctx.closePath(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
  } else if (form === 'wave') {
    ctx.rotate((opt.vy || 0) > 0 ? Math.PI / 4 : -Math.PI / 4);
    ctx.beginPath(); ctx.moveTo(r * 0.95, 0); ctx.lineTo(-r * 0.85, -r * 0.7); ctx.lineTo(-r * 0.3, 0); ctx.lineTo(-r * 0.85, r * 0.7); ctx.closePath();
    const g = ctx.createLinearGradient(-r, 0, r, 0); g.addColorStop(0, c2); g.addColorStop(1, c1);
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.2; ctx.globalAlpha = 0.85; ctx.stroke();
  } else if (form === 'robot') {
    ctx.save();
    const bob = opt.grounded ? Math.sin((opt.time || 0) * 18) * 1.2 : 0;
    ctx.translate(0, bob);
    ctx.fillStyle = c2; ctx.fillRect(-r * 0.7, -r * 0.85, r * 1.4, r * 1.55);
    ctx.fillStyle = c1; ctx.fillRect(-r * 0.55, -r * 0.7, r * 1.1, r * 0.75);
    ctx.fillStyle = '#eaffff'; ctx.fillRect(-r * 0.38, -r * 0.5, r * 0.28, r * 0.24); ctx.fillRect(r * 0.1, -r * 0.5, r * 0.28, r * 0.24);
    ctx.fillStyle = c1; ctx.fillRect(-r * 0.9, r * 0.62, r * 0.5, r * 0.3); ctx.fillRect(r * 0.4, r * 0.62, r * 0.5, r * 0.3);
    ctx.beginPath(); ctx.moveTo(0, -r * 0.85); ctx.lineTo(0, -r * 1.15); ctx.strokeStyle = c1; ctx.lineWidth = 3; ctx.stroke();
    ctx.beginPath(); ctx.arc(0, -r * 1.2, r * 0.14, 0, TAU); ctx.fillStyle = '#fff'; ctx.fill();
    if (skin.pattern !== 'none') { ctx.save(); ctx.beginPath(); ctx.rect(-r * 0.7, -r * 0.85, r * 1.4, r * 1.55); ctx.clip(); drawPattern(ctx, skin.pattern, s * 0.85, '#04101f'); ctx.restore(); }
    ctx.restore();
  } else if (form === 'spider') {
    ctx.strokeStyle = c1; ctx.lineWidth = Math.max(2, s * 0.07); ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      const off = (i - 1.5) * r * 0.34;
      const w = Math.sin((opt.time || 0) * 22 + i) * r * 0.18;
      ctx.beginPath(); ctx.moveTo(-r * 0.5, off * 0.4); ctx.lineTo(-r * 1.05, off - r * 0.35 + w); ctx.lineTo(-r * 1.15, r * 0.85); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(r * 0.5, off * 0.4); ctx.lineTo(r * 1.05, off - r * 0.35 - w); ctx.lineTo(r * 1.15, r * 0.85); ctx.stroke();
    }
    ctx.beginPath();
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + Math.PI / 8; const x = Math.cos(a) * r * 0.72, y = Math.sin(a) * r * 0.72; if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
    ctx.closePath();
    const g = ctx.createLinearGradient(0, -r, 0, r); g.addColorStop(0, c1); g.addColorStop(1, c2);
    ctx.fillStyle = g; ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-r * 0.2, -r * 0.05, r * 0.12, 0, TAU); ctx.arc(r * 0.2, -r * 0.05, r * 0.12, 0, TAU); ctx.fill();
    if (skin.pattern !== 'none') { ctx.save(); ctx.beginPath(); ctx.arc(0, 0, r * 0.7, 0, TAU); ctx.clip(); drawPattern(ctx, skin.pattern, s * 0.8, '#04101f'); ctx.restore(); }
  } else if (form === 'swing') {
    ctx.strokeStyle = c1; ctx.lineWidth = Math.max(3, s * 0.1);
    ctx.beginPath(); ctx.arc(0, 0, r * 0.86, -0.9, 0.9); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, r * 0.86, Math.PI - 0.9, Math.PI + 0.9); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, r * 0.48, 0, TAU);
    const g = ctx.createLinearGradient(-r, -r, r, r); g.addColorStop(0, c1); g.addColorStop(1, c2);
    ctx.fillStyle = g; ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, r * 0.16, 0, TAU); ctx.fill();
  } else {
    shapePath(ctx, 'square', s); ctx.fillStyle = c1; ctx.fill();
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Rendu de scène
// ---------------------------------------------------------------------------
export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.scale = 1;
    this.preview = 0;
  }

  resize() {
    const c = this.canvas;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const rect = c.getBoundingClientRect();
    const w = Math.max(320, Math.round((rect.width || 960) * dpr));
    const h = Math.max(180, Math.round((rect.height || 540) * dpr));
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    this.scale = w / VIEW_W;
  }

  // --- Fond et décor (parallaxe)
  _deco(ctx, pal, camX, time, q) {
    const world = pal.deco;
    const w = VIEW_W, h = VIEW_H;
    if (world === 'city') {
      // deux rangées d'immeubles néon
      for (let layer = 0; layer < 2; layer++) {
        const par = layer === 0 ? 0.12 : 0.28;
        const sp = layer === 0 ? 90 : 70;
        const off = ((camX * par) % sp + sp) % sp;
        const baseY = layer === 0 ? 380 : 410;
        ctx.globalAlpha = layer === 0 ? 0.55 : 0.8;
        for (let i = -1; i < w / sp + 2; i++) {
          const seed = Math.floor((camX * par) / sp) + i;
          const hh = 60 + ((Math.abs(Math.sin(seed * 12.9898) * 43758.5453) % 1) * (layer === 0 ? 150 : 110));
          const bx = i * sp - off;
          ctx.fillStyle = layer === 0 ? '#140b3a' : '#0c0726';
          ctx.fillRect(bx, baseY - hh, sp - 8, hh + 60);
          ctx.strokeStyle = pal.accent; ctx.globalAlpha = layer === 0 ? 0.25 : 0.5; ctx.lineWidth = 1.5;
          ctx.strokeRect(bx, baseY - hh, sp - 8, hh + 60);
          // fenêtres
          ctx.fillStyle = layer === 0 ? pal.accent : pal.accent2;
          ctx.globalAlpha = layer === 0 ? 0.22 : 0.45;
          for (let wy = baseY - hh + 10; wy < baseY + 20; wy += 18) {
            for (let wx = bx + 8; wx < bx + sp - 18; wx += 16) {
              if (((wx * 7 + wy * 13 + seed * 31) | 0) % 5 < 2) ctx.fillRect(wx, wy, 6, 7);
            }
          }
          ctx.globalAlpha = layer === 0 ? 0.55 : 0.8;
        }
      }
      ctx.globalAlpha = 1;
      // lignes horizontales de vitesse au sol
      if (q !== 'low') {
        ctx.strokeStyle = pal.accent; ctx.globalAlpha = 0.12; ctx.lineWidth = 1;
        for (let i = 0; i < 5; i++) {
          const y = 445 + i * 18;
          const off = -((camX * (1.2 + i * 0.2)) % 120 + 120) % 120;
          ctx.beginPath(); ctx.moveTo(off, y); ctx.lineTo(w, y); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(off + 60, y); ctx.lineTo(w, y); ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
    } else if (world === 'digital') {
      // pluie de données
      const cols = 26;
      const cw = w / cols;
      for (let i = 0; i < cols; i++) {
        const seed = i * 17.13;
        const speed = 40 + ((Math.sin(seed) * 0.5 + 0.5) * 90);
        const x = i * cw + 6;
        const off = ((time * speed + seed * 100) % (h + 120)) - 60;
        const par = ((i * 37 - camX * 0.15) % w + w) % w;
        ctx.fillStyle = i % 3 === 0 ? pal.accent2 : pal.accent;
        ctx.globalAlpha = 0.08 + 0.05 * Math.sin(time * 2 + i);
        ctx.fillRect(par, off, 3, 70);
        if (q === 'high') { ctx.globalAlpha = 0.16; ctx.fillRect(par, off + 80, 3, 18); ctx.fillRect(par, off + 106, 3, 34); }
      }
      ctx.globalAlpha = 1;
      // circuits
      ctx.strokeStyle = pal.accent; ctx.globalAlpha = 0.1; ctx.lineWidth = 1.5;
      const grid = 80;
      const ox = -((camX * 0.3) % grid + grid) % grid;
      for (let x = ox; x < w; x += grid) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
      }
      for (let y = 70; y < h; y += grid) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
      ctx.globalAlpha = 1;
    } else if (world === 'space') {
      // étoiles (3 couches)
      for (let layer = 0; layer < 3; layer++) {
        const par = 0.05 + layer * 0.08;
        const n = 40 + layer * 25;
        ctx.fillStyle = layer === 1 ? pal.accent : '#ffffff';
        for (let i = 0; i < n; i++) {
          const sx = ((i * 137.5 + layer * 61) % w);
          const sy = ((i * 73.3 + layer * 29) % (h - 100)) + 10;
          const x = ((sx - camX * par) % w + w) % w;
          const tw = 0.4 + 0.6 * Math.abs(Math.sin(time * (1 + layer * 0.7) + i));
          ctx.globalAlpha = (0.25 + layer * 0.2) * tw;
          const r = 0.8 + layer * 0.6;
          ctx.fillRect(x, sy, r, r);
        }
      }
      ctx.globalAlpha = 1;
      // planètes et anneaux
      const px1 = 140 - ((camX * 0.06) % (w + 400));
      this._planet(ctx, px1 < -150 ? px1 + w + 400 : px1, 140, 62, pal.accent2, pal.accent, time);
      const px2 = ((w - 90 - camX * 0.1) % (w + 400) + (w + 400)) % (w + 400) - 150;
      this._planet(ctx, px2, 330, 34, pal.accent, '#ffffff', time + 3);
    } else if (world === 'cyber') {
      // grille hexagonale + anneaux
      ctx.strokeStyle = pal.accent; ctx.globalAlpha = 0.09; ctx.lineWidth = 1;
      const R = 46;
      const ox = -((camX * 0.25) % (R * 1.73) + R * 1.73) % (R * 1.73);
      for (let row = -1; row < 10; row++) {
        for (let col = -1; col < 32; col++) {
          const cx = ox + col * R * 1.73 + (row % 2 ? R * 0.866 : 0);
          const cy = row * R * 1.5 - 220;
          ctx.beginPath();
          for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU; const x = cx + Math.cos(a) * R * 0.92, y = cy + Math.sin(a) * R * 0.92; if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
          ctx.closePath(); ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
      for (let i = 0; i < 3; i++) {
        const cx = ((i * 380 - camX * 0.18) % (w + 300) + (w + 300)) % (w + 300) - 150;
        const cy = 130 + i * 105;
        ctx.save(); ctx.translate(cx, cy);
        ctx.rotate(time * (0.3 + i * 0.15) * (i % 2 ? -1 : 1));
        ctx.strokeStyle = i % 2 ? pal.accent2 : pal.accent; ctx.globalAlpha = 0.2; ctx.lineWidth = 3;
        ctx.beginPath();
        for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU; const x = Math.cos(a) * (48 + i * 14), y = Math.sin(a) * (48 + i * 14); if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
        ctx.closePath(); ctx.stroke();
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    } else {
      // core : anneaux de réacteur + braises
      const cx = 480 - ((camX * 0.08) % 2000 - 700);
      ctx.save(); ctx.translate(cx < -250 ? cx + 2000 : cx, 250);
      for (let i = 0; i < 5; i++) {
        const rr = 70 + i * 46;
        ctx.strokeStyle = i % 2 ? pal.accent2 : pal.accent;
        ctx.globalAlpha = 0.12 + 0.05 * Math.sin(time * 2 + i);
        ctx.lineWidth = 6;
        ctx.beginPath(); ctx.arc(0, 0, rr, time * (i % 2 ? -0.25 : 0.3) + i, time * (i % 2 ? -0.25 : 0.3) + i + 2.2); ctx.stroke();
      }
      const g = ctx.createRadialGradient(0, 0, 4, 0, 0, 70);
      g.addColorStop(0, pal.accent); g.addColorStop(0.5, 'rgba(255,120,0,0.25)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = 0.55; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 70, 0, TAU); ctx.fill();
      ctx.restore();
      ctx.globalAlpha = 1;
      // braises montantes
      for (let i = 0; i < 36; i++) {
        const x = ((i * 151.3 + Math.sin(time * 0.6 + i) * 40 - camX * 0.2) % (w + 80) + (w + 80)) % (w + 80) - 40;
        const y = h - ((time * (30 + (i % 5) * 16) + i * 97) % (h + 60));
        ctx.fillStyle = i % 3 === 0 ? pal.accent2 : pal.accent;
        ctx.globalAlpha = 0.25 + 0.25 * Math.sin(time * 3 + i);
        ctx.beginPath(); ctx.arc(x, y, 1.5 + (i % 3), 0, TAU); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  }

  _planet(ctx, x, y, r, c1, c2, time) {
    ctx.save();
    ctx.translate(x, y);
    const g = ctx.createRadialGradient(-r * 0.35, -r * 0.35, r * 0.1, 0, 0, r);
    g.addColorStop(0, c1); g.addColorStop(1, 'rgba(10,5,30,0.9)');
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
    ctx.globalAlpha = 0.35;
    ctx.strokeStyle = c2; ctx.lineWidth = 4;
    ctx.save(); ctx.rotate(-0.4 + Math.sin(time * 0.2) * 0.05); ctx.scale(1, 0.28);
    ctx.beginPath(); ctx.arc(0, 0, r * 1.55, 0, TAU); ctx.stroke(); ctx.restore();
    ctx.restore();
  }

  _ground(ctx, pal, camX, time) {
    // sol
    const gy = GROUND_Y;
    const gd = ctx.createLinearGradient(0, gy, 0, VIEW_H);
    gd.addColorStop(0, pal.ground); gd.addColorStop(1, '#03040c');
    ctx.fillStyle = gd; ctx.fillRect(0, gy, VIEW_W, VIEW_H - gy);
    ctx.save();
    ctx.shadowColor = pal.groundLine; ctx.shadowBlur = 18;
    ctx.fillStyle = pal.groundLine; ctx.fillRect(0, gy - 2, VIEW_W, 4);
    ctx.restore();
    // bandes défilantes
    ctx.save();
    ctx.beginPath(); ctx.rect(0, gy + 2, VIEW_W, VIEW_H - gy - 2); ctx.clip();
    ctx.strokeStyle = pal.groundLine; ctx.globalAlpha = 0.22; ctx.lineWidth = 2;
    const sp = 80;
    const off = -((camX * 1) % sp + sp) % sp;
    for (let x = off - sp; x < VIEW_W + sp; x += sp) {
      ctx.beginPath(); ctx.moveTo(x, gy + 4); ctx.lineTo(x - 60, VIEW_H); ctx.stroke();
    }
    ctx.globalAlpha = 0.12;
    for (let y = gy + 26; y < VIEW_H; y += 26) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(VIEW_W, y); ctx.stroke(); }
    ctx.restore();
    // plafond
    ctx.fillStyle = '#04050f'; ctx.fillRect(0, 0, VIEW_W, CEIL_Y);
    ctx.save();
    ctx.shadowColor = pal.groundLine; ctx.shadowBlur = 14;
    ctx.fillStyle = pal.groundLine; ctx.fillRect(0, CEIL_Y - 3, VIEW_W, 3);
    ctx.restore();
    ctx.strokeStyle = pal.groundLine; ctx.globalAlpha = 0.16; ctx.lineWidth = 2;
    const off2 = -((camX * 1) % sp + sp) % sp;
    for (let x = off2 - sp; x < VIEW_W + sp; x += sp) {
      ctx.beginPath(); ctx.moveTo(x, CEIL_Y); ctx.lineTo(x + 40, 0); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    void time;
  }

  // --- obstacles
  _objects(ctx, eng, lv, pal, camX, time, mirror, q, reduceFx) {
    const X = (x, w = 0) => (mirror ? VIEW_W - (x + w - camX) : x - camX);
    const glow = (c, b) => { if (q !== 'low' && !reduceFx) { ctx.shadowColor = c; ctx.shadowBlur = b; } };
    const noGlow = () => { ctx.shadowBlur = 0; ctx.shadowColor = 'transparent'; };
    const t = eng.t;
    const acc = pal.accent, acc2 = pal.accent2, haz = pal.hazard;
    for (const o of lv.objects) {
      let x = o.x, y = o.y, w = o.w, h = o.h;
      if (o.t === 'platform' || o.t === 'vanish' || o.t === 'door') { x = o.x; y = o.y; }
      const sx = X(x, w);
      if (sx + w < -40 || sx > VIEW_W + 40) continue;
      switch (o.t) {
        case 'solid':
        case 'break': {
          const brk = o.t === 'break';
          if (brk && eng.used.has('b' + o._i)) break;
          ctx.save();
          glow(brk ? acc2 : acc, 12);
          ctx.fillStyle = brk ? 'rgba(255,43,214,0.16)' : 'rgba(10,14,40,0.92)';
          ctx.fillRect(sx, y, w, h);
          noGlow();
          ctx.lineWidth = 2.5; ctx.strokeStyle = brk ? acc2 : acc;
          ctx.setLineDash(brk ? [8, 6] : []);
          ctx.strokeRect(sx + 1.5, y + 1.5, w - 3, h - 3);
          ctx.setLineDash([]);
          if (!brk) {
            ctx.globalAlpha = 0.25; ctx.strokeStyle = acc; ctx.lineWidth = 1;
            for (let i = 12; i < w; i += 18) { ctx.beginPath(); ctx.moveTo(sx + i, y + 3); ctx.lineTo(sx + i, y + h - 3); ctx.stroke(); }
            ctx.globalAlpha = 1;
            // arête lumineuse du haut
            ctx.fillStyle = acc; ctx.fillRect(sx + 2, y, w - 4, 3);
          } else {
            ctx.strokeStyle = acc2; ctx.lineWidth = 1.5; ctx.globalAlpha = 0.7;
            ctx.beginPath(); ctx.moveTo(sx + w * 0.3, y); ctx.lineTo(sx + w * 0.45, y + h * 0.4); ctx.lineTo(sx + w * 0.3, y + h * 0.7); ctx.lineTo(sx + w * 0.5, y + h); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(sx + w * 0.7, y); ctx.lineTo(sx + w * 0.6, y + h * 0.35); ctx.stroke();
            ctx.globalAlpha = 1;
          }
          ctx.restore();
          break;
        }
        case 'bounce': {
          ctx.save(); glow(acc, 14);
          ctx.fillStyle = '#062a3a'; ctx.fillRect(sx, y, w, h);
          noGlow();
          ctx.strokeStyle = acc; ctx.lineWidth = 3; ctx.strokeRect(sx + 1.5, y + 1.5, w - 3, h - 3);
          ctx.fillStyle = '#ffffff'; ctx.globalAlpha = 0.9;
          const up = eng.grav > 0;
          for (let i = 0; i < 3; i++) {
            const cx = sx + w * (0.25 + i * 0.25);
            ctx.beginPath();
            if (up) { ctx.moveTo(cx - 8, y + h * 0.68); ctx.lineTo(cx, y + h * 0.3); ctx.lineTo(cx + 8, y + h * 0.68); }
            else { ctx.moveTo(cx - 8, y + h * 0.32); ctx.lineTo(cx, y + h * 0.7); ctx.lineTo(cx + 8, y + h * 0.32); }
            ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
          }
          ctx.restore();
          break;
        }
        case 'spike': {
          const down = o.dir === 'down';
          const cx = sx + w / 2;
          ctx.save(); glow(haz, 10);
          ctx.beginPath();
          if (!down) { ctx.moveTo(sx, y + h); ctx.lineTo(cx, y); ctx.lineTo(sx + w, y + h); }
          else { ctx.moveTo(sx, y); ctx.lineTo(cx, y + h); ctx.lineTo(sx + w, y); }
          ctx.closePath();
          const g = ctx.createLinearGradient(0, y, 0, y + h);
          g.addColorStop(down ? 0 : 1, 'rgba(10,6,30,0.95)'); g.addColorStop(down ? 1 : 0, haz);
          ctx.fillStyle = g; ctx.fill();
          noGlow();
          ctx.strokeStyle = '#ffffff'; ctx.globalAlpha = 0.55; ctx.lineWidth = 1.5; ctx.stroke();
          ctx.restore();
          break;
        }
        case 'saw': {
          const cx = X(o.x, 0), cy = o.y;
          const r = o.r || 40;
          ctx.save(); ctx.translate(cx, cy); ctx.rotate((time * 4 + o._i) % TAU);
          glow(haz, 14);
          ctx.beginPath();
          const teeth = 10;
          for (let i = 0; i < teeth * 2; i++) {
            const a = (i / (teeth * 2)) * TAU;
            const rr = i % 2 === 0 ? r : r * 0.74;
            const px = Math.cos(a) * rr, py = Math.sin(a) * rr;
            if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fillStyle = 'rgba(20,6,30,0.95)'; ctx.fill();
          noGlow();
          ctx.strokeStyle = haz; ctx.lineWidth = 3; ctx.stroke();
          ctx.beginPath(); ctx.arc(0, 0, r * 0.34, 0, TAU); ctx.fillStyle = haz; ctx.fill();
          ctx.beginPath(); ctx.arc(0, 0, r * 0.14, 0, TAU); ctx.fillStyle = '#fff'; ctx.fill();
          ctx.restore();
          break;
        }
        case 'pad': {
          const col = o.kind === 'blue' ? '#3a8bff' : o.kind === 'pink' ? '#ff6bd6' : o.kind === 'red' ? '#ff4b4b' : '#ffe45c';
          const used = eng.used.has('p' + o._i);
          ctx.save(); glow(col, 14);
          ctx.globalAlpha = used ? 0.4 : 1;
          ctx.fillStyle = col; ctx.fillRect(sx, y + 4, w, h - 4);
          noGlow();
          ctx.fillStyle = '#ffffff'; ctx.globalAlpha = used ? 0.3 : 0.9;
          const up = o.kind === 'blue' ? eng.grav > 0 : eng.grav > 0;
          for (let i = 0; i < 2; i++) {
            const cx = sx + w * (0.3 + i * 0.4);
            ctx.beginPath();
            if (up) { ctx.moveTo(cx - 8, y + 9); ctx.lineTo(cx, y + 2); ctx.lineTo(cx + 8, y + 9); }
            else { ctx.moveTo(cx - 8, y + 2); ctx.lineTo(cx, y + 9); ctx.lineTo(cx + 8, y + 2); }
            ctx.fill();
          }
          ctx.restore();
          break;
        }
        case 'orb': {
          const cx = X(o.x, 0), cy = o.y;
          const r = o.r || 22;
          const used = eng.used.has('o' + o._i);
          const col = o.kind === 'blue' ? '#3a8bff' : o.kind === 'dash' ? '#ff2bd6' : '#ffe45c';
          const pulse = 1 + 0.12 * Math.sin(time * 6 + o._i);
          ctx.save(); glow(col, 18);
          ctx.globalAlpha = used ? 0.25 : 1;
          ctx.strokeStyle = col; ctx.lineWidth = 4;
          ctx.beginPath(); ctx.arc(cx, cy, r * pulse, 0, TAU); ctx.stroke();
          ctx.globalAlpha = used ? 0.12 : 0.35; ctx.fillStyle = col;
          ctx.beginPath(); ctx.arc(cx, cy, r * 0.62 * pulse, 0, TAU); ctx.fill();
          noGlow();
          ctx.globalAlpha = used ? 0.3 : 0.95; ctx.fillStyle = '#fff';
          if (o.kind === 'dash') { ctx.beginPath(); ctx.moveTo(cx + 9, cy); ctx.lineTo(cx - 5, cy - 8); ctx.lineTo(cx - 5, cy + 8); ctx.closePath(); ctx.fill(); }
          else if (o.kind === 'blue') { ctx.beginPath(); ctx.moveTo(cx, cy + 8); ctx.lineTo(cx - 7, cy - 3); ctx.lineTo(cx + 7, cy - 3); ctx.closePath(); ctx.fill(); }
          else { ctx.beginPath(); ctx.moveTo(cx, cy - 8); ctx.lineTo(cx - 7, cy + 3); ctx.lineTo(cx + 7, cy + 3); ctx.closePath(); ctx.fill(); }
          ctx.restore();
          break;
        }
        case 'portal': {
          this._portal(ctx, o, sx, time, pal, eng);
          break;
        }
        case 'coin': {
          if (eng.coins[o.i ?? 0]) break;
          const cx = X(o.x, 0), cy = o.y + Math.sin(time * 3 + o.x) * 5;
          const sc = Math.abs(Math.cos(time * 4 + o.x * 0.01));
          ctx.save(); ctx.translate(cx, cy);
          glow('#ffd23a', 16);
          ctx.fillStyle = '#ffd23a';
          ctx.beginPath(); ctx.ellipse(0, 0, 15 * (0.35 + 0.65 * sc), 15, 0, 0, TAU); ctx.fill();
          noGlow();
          ctx.strokeStyle = '#fff6c2'; ctx.lineWidth = 2.5; ctx.stroke();
          ctx.fillStyle = '#b8860b'; ctx.globalAlpha = 0.85;
          if (sc > 0.45) { ctx.beginPath(); ctx.ellipse(0, 0, 6 * sc, 6, 0, 0, TAU); ctx.fill(); }
          ctx.restore();
          break;
        }
        case 'platform': {
          ctx.save(); glow(acc, 12);
          ctx.fillStyle = '#101a3a'; ctx.fillRect(sx, y, w, h);
          noGlow();
          ctx.fillStyle = acc; ctx.fillRect(sx, y, w, 3);
          ctx.strokeStyle = acc; ctx.globalAlpha = 0.6; ctx.lineWidth = 1.5; ctx.strokeRect(sx + 1, y + 1, w - 2, h - 2);
          // rails de guidage
          ctx.globalAlpha = 0.22; ctx.setLineDash([5, 6]);
          ctx.beginPath(); ctx.moveTo(sx + w / 2, (o.by ?? o.y) - (o.amp || 0) - 12); ctx.lineTo(sx + w / 2, (o.by ?? o.y) + (o.amp || 0) + h + 12); ctx.stroke();
          ctx.restore();
          break;
        }
        case 'vanish': {
          const ph = (((eng._clock(o, eng.cx) / o.period + (o.phase || 0)) % 1) + 1) % 1;
          const duty = o.duty ?? 0.55;
          const on = ph < duty;
          const fade = on ? clamp((duty - ph) * 6, 0.35, 1) : 0.12;
          ctx.save();
          ctx.globalAlpha = on ? 1 : 0.4;
          glow(o._on ? acc : acc2, 10);
          ctx.fillStyle = on ? 'rgba(20,30,70,0.9)' : 'rgba(40,20,60,0.25)';
          ctx.fillRect(sx, y, w, h);
          noGlow();
          ctx.strokeStyle = o._on ? acc : acc2; ctx.lineWidth = 2; ctx.setLineDash(o._on ? [] : [6, 5]);
          ctx.globalAlpha = fade;
          ctx.strokeRect(sx + 1, y + 1, w - 2, h - 2);
          ctx.setLineDash([]);
          if (o._on) { ctx.globalAlpha = 0.8; ctx.fillStyle = acc; ctx.fillRect(sx, y, w, 3); }
          ctx.restore();
          break;
        }
        case 'door': {
          const on = o._on;
          ctx.save(); glow(acc2, 12);
          ctx.fillStyle = 'rgba(20,10,40,0.95)';
          ctx.fillRect(sx, y, w, h);
          noGlow();
          ctx.strokeStyle = acc2; ctx.lineWidth = 2.5; ctx.strokeRect(sx + 1.5, y + 1.5, w - 3, h - 3);
          // barre de fermeture
          ctx.fillStyle = on ? acc2 : 'rgba(255,255,255,0.12)';
          ctx.globalAlpha = on ? 0.9 : 0.5;
          for (let i = 8; i < h - 4; i += 16) ctx.fillRect(sx + 4, y + i, w - 8, 6);
          if (on) { ctx.globalAlpha = 0.9; ctx.fillStyle = '#fff'; ctx.fillRect(sx + 4, y + 6, w - 8, 3); }
          ctx.restore();
          break;
        }
        case 'laser': {
          const ph = (((eng._clock(o, eng.cx) / o.period + (o.phase || 0)) % 1) + 1) % 1;
          const active = ph < (o.duty ?? 0.5);
          const warn = !active && (((ph - (o.duty ?? 0.5)) / (1 - (o.duty ?? 0.5))) > 0.8);
          ctx.save();
          if (active) {
            glow(haz, 16);
            const g = ctx.createLinearGradient(sx, 0, sx + w, 0);
            g.addColorStop(0, haz); g.addColorStop(0.5, '#ffffff'); g.addColorStop(1, haz);
            ctx.fillStyle = g;
            const wob = 1 + 0.2 * Math.sin(time * 40);
            ctx.fillRect(sx - (w * (wob - 1)) / 2, y, w * wob, h);
            noGlow();
            ctx.fillStyle = haz;
            ctx.fillRect(sx - 8, y + h - 8, w + 16, 8);
            ctx.fillRect(sx - 8, y, w + 16, 8);
          } else {
            ctx.globalAlpha = warn ? 0.5 + 0.4 * Math.sin(time * 30) : 0.25;
            ctx.strokeStyle = haz; ctx.lineWidth = 2; ctx.setLineDash([4, 6]);
            ctx.beginPath(); ctx.moveTo(sx + w / 2, y + 8); ctx.lineTo(sx + w / 2, y + h - 8); ctx.stroke();
            ctx.setLineDash([]);
          }
          ctx.restore();
          break;
        }
        case 'ghost': {
          const ph = (((eng._clock(o, eng.cx) / o.period + (o.phase || 0)) % 1) + 1) % 1;
          const active = ph < (o.window ?? 0.25);
          ctx.save();
          if (active) {
            glow(haz, 18);
            ctx.fillStyle = 'rgba(255,60,90,0.85)';
            ctx.fillRect(sx, y, w, h);
            noGlow();
            ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.strokeRect(sx + 2, y + 2, w - 4, h - 4);
          } else {
            ctx.globalAlpha = 0.12 + 0.08 * Math.sin(time * 5 + o.x);
            ctx.strokeStyle = haz; ctx.lineWidth = 1.5; ctx.setLineDash([3, 6]);
            ctx.strokeRect(sx + 2, y + 2, w - 4, h - 4);
            ctx.fillStyle = haz; ctx.globalAlpha = 0.05; ctx.fillRect(sx, y, w, h);
          }
          ctx.restore();
          break;
        }
        case 'zgrav': {
          ctx.save();
          ctx.fillStyle = 'rgba(155,107,255,0.10)'; ctx.fillRect(sx, y, w, h);
          ctx.strokeStyle = '#b388ff'; ctx.globalAlpha = 0.6; ctx.lineWidth = 2; ctx.setLineDash([10, 8]);
          ctx.strokeRect(sx + 1, y + 1, w - 2, h - 2);
          ctx.setLineDash([]);
          ctx.globalAlpha = 0.4;
          for (let i = 0; i < 5; i++) {
            const yy = ((time * 60 + i * 90) % h);
            ctx.beginPath(); ctx.moveTo(sx + w * 0.2, y + yy); ctx.lineTo(sx + w * 0.8, y + yy - 14); ctx.stroke();
          }
          ctx.restore();
          break;
        }
        default: break;
      }
    }
    void t; void acc2;
  }

  _portal(ctx, o, sx, time, pal, eng) {
    const x = sx, y = o.y, w = o.w, h = o.h;
    const cx = x + w / 2, cy = y + h / 2;
    let c1 = pal.accent, c2 = '#ffffff', label = '';
    const kind = o.kind;
    if (kind === 'form') {
      const map = { ship: '#ff4fa3', ball: '#ffb300', ufo: '#7dff3a', wave: '#00f0ff', robot: '#ff7a3a', spider: '#b07bff', swing: '#4fd2ff', cube: '#4dff88' };
      c1 = map[o.to] || pal.accent; c2 = c1; label = o.to.toUpperCase().slice(0, 4);
    } else if (kind === 'grav') { c1 = o.to === 'up' ? '#ffe45c' : '#4d7cff'; c2 = c1; label = o.to === 'up' ? '▲' : '▼'; }
    else if (kind === 'speed') { c1 = o.to === 'faster' ? '#ff3b5c' : o.to === 'fast' ? '#ff9b42' : o.to === 'slow' ? '#4fd2ff' : '#4dff88'; c2 = c1; label = (SPEEDS[o.to] || '').toString(); }
    else if (kind === 'size') { c1 = o.to === 'mini' ? '#7dff3a' : '#ff7ad9'; c2 = c1; label = o.to === 'mini' ? '−' : '+'; }
    else if (kind === 'mirror') { c1 = '#d6f6ff'; c2 = '#a56bff'; label = '⇄'; }
    else if (kind === 'teleport') { c1 = '#b388ff'; c2 = '#00f0ff'; label = '◎'; }
    ctx.save();
    const pulse = 0.85 + 0.15 * Math.sin(time * 6 + o.x);
    ctx.globalAlpha = 0.95;
    ctx.shadowColor = c1; ctx.shadowBlur = 16;
    const g = ctx.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, 'rgba(0,0,0,0.55)'); g.addColorStop(0.5, c1); g.addColorStop(1, 'rgba(0,0,0,0.55)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(cx, cy, w * 0.75, h * 0.5 * pulse, 0, 0, TAU); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#ffffff'; ctx.globalAlpha = 0.75; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(cx, cy, w * 0.55, h * 0.44 * pulse, 0, 0, TAU); ctx.stroke();
    if (label) {
      ctx.fillStyle = '#ffffff'; ctx.globalAlpha = 0.95;
      ctx.font = `bold ${Math.max(10, Math.min(18, w * 0.9))}px "Orbitron", "Segoe UI", sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(-Math.PI / 2); ctx.fillText(label, 0, 0); ctx.restore();
    }
    ctx.restore();
    void c2; void eng;
  }

  // --- particules (coordonnées monde)
  _particles(ctx, fx, camX, mirror, q) {
    if (!fx.particles.length) return;
    const maxP = q === 'low' ? 60 : q === 'medium' ? 160 : 400;
    const arr = fx.particles.length > maxP ? fx.particles.slice(fx.particles.length - maxP) : fx.particles;
    const X = (x) => (mirror ? VIEW_W - (x - camX) : x - camX);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const p of arr) {
      const a = clamp(p.life / p.max, 0, 1);
      const px = X(p.x), py = p.y;
      if (px < -40 || px > VIEW_W + 40) continue;
      ctx.globalAlpha = a * (p.alpha ?? 1);
      ctx.fillStyle = p.color;
      if (p.shape === 'line') {
        ctx.strokeStyle = p.color; ctx.lineWidth = p.size;
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(X(p.x - p.vx * 0.03), py - p.vy * 0.03); ctx.stroke();
      } else if (p.shape === 'ring') {
        ctx.strokeStyle = p.color; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(px, py, p.size * (1 + (1 - a) * 5), 0, TAU); ctx.stroke();
      } else {
        const s = p.size * (0.4 + 0.6 * a);
        ctx.fillRect(px - s / 2, py - s / 2, s, s);
      }
    }
    ctx.restore();
  }

  // --- joueur + traînée
  _player(ctx, eng, skin, camX, mirror, fx, time, q, reduceFx) {
    const X = (x) => (mirror ? VIEW_W - (x - camX) : x - camX);
    const colors = skinColors(skin, time);
    const s = eng.w;
    const px = X(eng.cx), py = eng.cy;
    // traînée
    const hist = fx.trail;
    if (hist.length > 1 && skin.trail !== 'none' && q !== 'low') {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const n = hist.length;
      for (let i = 1; i < n; i++) {
        const a = i / n;
        const p0 = hist[i - 1], p1 = hist[i];
        const x0 = X(p0.x), y0 = p0.y, x1 = X(p1.x), y1 = p1.y;
        if (skin.trail === 'line' || skin.trail === 'comet') {
          ctx.strokeStyle = colors.c1; ctx.globalAlpha = a * (skin.trail === 'comet' ? 0.75 : 0.45);
          ctx.lineWidth = s * (skin.trail === 'comet' ? 0.5 * a + 0.08 : 0.28 * a);
          ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
        } else if (skin.trail === 'ribbon' || skin.trail === 'wave') {
          ctx.strokeStyle = i % 2 ? colors.c1 : colors.c2; ctx.globalAlpha = a * 0.6;
          ctx.lineWidth = s * 0.22 * a + 1;
          const wob = skin.trail === 'wave' ? Math.sin(i * 0.9 + time * 12) * 12 * (1 - a) : 0;
          ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1 + wob); ctx.stroke();
        } else if (skin.trail === 'pixels') {
          ctx.fillStyle = i % 3 === 0 ? colors.c2 : colors.c1; ctx.globalAlpha = a * 0.8;
          const sz = s * 0.24 * a + 2;
          ctx.fillRect(x1 - sz / 2 + Math.sin(i * 2.3) * 6, y1 - sz / 2 + Math.cos(i * 1.7) * 6, sz, sz);
        } else if (skin.trail === 'stars') {
          ctx.fillStyle = i % 2 ? colors.c1 : '#ffffff'; ctx.globalAlpha = a * 0.9;
          const r = s * 0.14 * a + 1.5;
          ctx.beginPath();
          for (let k = 0; k < 8; k++) { const an = (k / 8) * TAU + i; const rr = k % 2 ? r * 0.4 : r; const xx = x1 + Math.cos(an) * rr, yy = y1 + Math.sin(an) * rr + Math.sin(i + time * 6) * 5; if (k === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy); }
          ctx.closePath(); ctx.fill();
        }
      }
      ctx.restore();
    }
    // halo
    if (q !== 'low' && !reduceFx) {
      ctx.save();
      const g = ctx.createRadialGradient(px, py, s * 0.2, px, py, s * 1.9);
      g.addColorStop(0, colors.c1); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = 0.28; ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(px, py, s * 1.9, 0, TAU); ctx.fill();
      ctx.restore();
    }
    ctx.save();
    ctx.translate(px, py);
    drawForm(ctx, eng.form, s, skin, colors, {
      spin: fx.spin, time, vy: eng.vy * (mirror ? -1 : 1), grounded: eng.grounded, roll: fx.roll,
    });
    ctx.restore();
  }

  /**
   * Image complète d'une partie.
   * p = { eng, level, pal, skin, camX, time, quality, reduceFx, fx:{particles,trail,spin,roll,shake,flash,flashColor,speedLines}, mirror }
   */
  frame(p) {
    const ctx = this.ctx;
    const { eng, level, pal, skin, camX, time, quality, reduceFx, fx } = p;
    const mirror = !!eng.mirror;
    ctx.setTransform(this.scale, 0, 0, this.scale, 0, 0);
    ctx.clearRect(0, 0, VIEW_W, VIEW_H);
    ctx.save();
    // secousse de caméra
    if (fx.shake > 0.05 && !reduceFx && quality !== 'low') {
      ctx.translate((Math.random() - 0.5) * fx.shake * 14, (Math.random() - 0.5) * fx.shake * 10);
    }
    // fond
    const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    g.addColorStop(0, pal.bg[0]); g.addColorStop(0.65, pal.bg[1]); g.addColorStop(1, '#02030a');
    ctx.fillStyle = g; ctx.fillRect(-20, -20, VIEW_W + 40, VIEW_H + 40);
    this._deco(ctx, pal, camX, time, quality);
    // lignes de vitesse
    if (fx.speedLines > 0.05 && quality !== 'low' && !reduceFx) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const dir = mirror ? 1 : -1;
      for (let i = 0; i < 14; i++) {
        const yy = ((i * 53 + 17) % 420) + 70;
        const xx = ((time * 1800 * (0.6 + (i % 3) * 0.3) + i * 233) % (VIEW_W + 300)) - 150;
        const sx2 = dir < 0 ? xx : VIEW_W - xx;
        ctx.strokeStyle = pal.accent; ctx.globalAlpha = 0.10 * fx.speedLines;
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(sx2, yy); ctx.lineTo(sx2 + dir * 90, yy); ctx.stroke();
      }
      ctx.restore();
    }
    // obstacles
    this._objects(ctx, eng, level, pal, camX, time, mirror, quality, reduceFx);
    // sol / plafond
    this._ground(ctx, pal, camX, time);
    // particules derrière le joueur
    this._particles(ctx, fx, camX, mirror, quality);
    // joueur
    if (!p.hidePlayer) this._player(ctx, eng, skin, camX, mirror, fx, time, quality, reduceFx);
    // flash
    if (fx.flash > 0.01) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = clamp(fx.flash, 0, 0.55);
      ctx.fillStyle = fx.flashColor || '#ffffff';
      ctx.fillRect(-20, -20, VIEW_W + 40, VIEW_H + 40);
      ctx.restore();
    }
    // vignette
    if (quality === 'high' && !reduceFx) {
      const v = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.35, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.85);
      v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.45)');
      ctx.fillStyle = v; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    }
    ctx.restore();
  }

  // Aperçu du garage : cube (ou forme) avec le skin équipé, sur fond animé
  previewFrame(canvas, skin, form, time) {
    const ctx = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#070b24'); g.addColorStop(1, '#2a0f4d');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // grille
    ctx.strokeStyle = '#00f0ff'; ctx.globalAlpha = 0.12; ctx.lineWidth = 1;
    for (let x = ((time * 40) % 28); x < W; x += 28) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 0; y < H; y += 28) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    ctx.globalAlpha = 1;
    const colors = skinColors(skin, time);
    // traînée
    if (skin.trail !== 'none') {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 16; i++) {
        const a = 1 - i / 16;
        const x = W / 2 - 30 - i * 9 + Math.sin(time * 5 + i * 0.6) * (skin.trail === 'wave' ? 10 : 0);
        const y = H / 2 + Math.cos(time * 4 + i * 0.5) * (skin.trail === 'wave' ? 8 : 2);
        ctx.globalAlpha = a * 0.5;
        ctx.fillStyle = i % 2 ? colors.c1 : colors.c2;
        const sz = 14 * a + 2;
        if (skin.trail === 'pixels' || skin.trail === 'stars') ctx.fillRect(x - sz / 2, y - sz / 2, sz, sz);
        else { ctx.beginPath(); ctx.arc(x, y, sz / 2, 0, TAU); ctx.fill(); }
      }
      ctx.restore();
    }
    ctx.save();
    ctx.translate(W / 2, H / 2);
    drawForm(ctx, form, Math.min(W, H) * 0.46, skin, colors, {
      spin: form === 'cube' ? Math.sin(time * 1.2) * 0.25 : 0, time, vy: 0, grounded: false, roll: time * 2,
    });
    ctx.restore();
  }
}
