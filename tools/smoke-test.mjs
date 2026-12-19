// NEON RUSH - test de logique (sans navigateur) : sauvegarde, boutique, progression, contenu.
// Usage : node tools/smoke-test.mjs
import assert from 'node:assert/strict';
import {
  loadSave, writeSave, defaultSave, normalizeSave, buyItem, equipItem, recordWin, recordAttempt,
  updateBest, isUnlocked, getRecord, countCompleted, totalStars, totalSecretCoins, SHOP, SAVE_KEY,
} from '../progression.js';
import { LEVELS, WORLDS, DIFFICULTIES } from '../levels.js';
import { AudioEngine } from '../audio.js';

function memStorage() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => { m.set(k, String(v)); },
    removeItem: (k) => { m.delete(k); },
  };
}

let passed = 0;
function check(name, fn) {
  try { fn(); passed++; console.log(`  ok  ${name}`); }
  catch (e) { console.log(`ECHEC ${name} : ${e.message}`); process.exitCode = 1; }
}

console.log('--- Sauvegarde LocalStorage ---');
check('sauvegarde absente -> sauvegarde par défaut', () => {
  const st = memStorage();
  const s = loadSave(st);
  assert.equal(s.wallet, 150);
  assert.equal(s.equipped.cube, 'square');
});
check('écriture puis lecture (aller-retour)', () => {
  const st = memStorage();
  const s = loadSave(st);
  s.wallet = 777;
  s.settings.music = 0.25;
  s.levels[1] = { best: 100, completed: true, practice: false, coins: [true, false, true], attempts: 4, stars: 2 };
  assert.equal(writeSave(s, st), true);
  const s2 = loadSave(st);
  assert.equal(s2.wallet, 777);
  assert.equal(s2.settings.music, 0.25);
  assert.equal(s2.levels[1].best, 100);
  assert.deepEqual(s2.levels[1].coins, [true, false, true]);
});
check('données corrompues -> valeurs par défaut sans erreur', () => {
  const st = memStorage();
  st.setItem(SAVE_KEY, '{pas du json');
  const s = loadSave(st);
  assert.equal(s.wallet, 150);
  st.setItem(SAVE_KEY, JSON.stringify({ wallet: -50, levels: { 1: { best: 999 }, 99: {}, abc: {} }, equipped: { cube: 'inconnu' }, settings: { quality: 'ultra' } }));
  const s2 = loadSave(st);
  assert.equal(s2.wallet, 0);
  assert.equal(s2.levels[1].best, 100);
  assert.equal(s2.levels[99], undefined);
  assert.equal(s2.equipped.cube, 'square');
  assert.equal(s2.settings.quality, 'high');
});
check('normalisation : équipement non possédé refusé', () => {
  const s = normalizeSave({ owned: ['cube:square'], equipped: { cube: 'prism' } });
  assert.equal(s.equipped.cube, 'square');
});

console.log('--- Progression ---');
check('déblocage progressif', () => {
  const s = defaultSave();
  assert.equal(isUnlocked(s, 1), true);
  assert.equal(isUnlocked(s, 2), false);
  const lv = LEVELS[0];
  recordWin(s, lv, [true, true, true], false);
  assert.equal(isUnlocked(s, 2), true);
  assert.equal(isUnlocked(s, 3), false);
  assert.equal(getRecord(s, 1).completed, true);
});
check('récompenses : première victoire, pièces, étoiles', () => {
  const s = defaultSave();
  const lv = LEVELS[0];
  const before = s.wallet;
  const r = recordWin(s, lv, [true, false, true], false);
  assert.equal(r.first, true);
  assert.equal(s.wallet, before + 40 + lv.stars * 5 + 2 * 15);
  assert.equal(s.stats.completions, 1);
  assert.equal(totalSecretCoins(s), 2);
  // rejouer en trouvant la 3e pièce : pas de nouvelle étoile mais prime pièce + 10
  const w2 = s.wallet;
  const r2 = recordWin(s, lv, [true, true, true], false);
  assert.equal(r2.first, false);
  assert.equal(s.wallet, w2 + 10 + 15);
  assert.equal(totalStars(s), lv.stars);
  // entraînement : aucun crédit, aucune étoile
  const s3 = defaultSave();
  const r3 = recordWin(s3, lv, [true, true, true], true);
  assert.equal(r3.reward, 0);
  assert.equal(s3.wallet, 150);
  assert.equal(getRecord(s3, 1).completed, false);
  assert.equal(getRecord(s3, 1).practice, true);
});
check('record et tentatives', () => {
  const s = defaultSave();
  recordAttempt(s, 5);
  recordAttempt(s, 5);
  assert.equal(getRecord(s, 5).attempts, 2);
  assert.equal(s.stats.attempts, 2);
  assert.equal(updateBest(s, 5, 43), true);
  assert.equal(updateBest(s, 5, 30), false);
  assert.equal(getRecord(s, 5).best, 43);
});

console.log('--- Boutique / garage ---');
check('achat, équipement, crédits', () => {
  const s = defaultSave();
  s.wallet = 100;
  const res = buyItem(s, 'cube', 'diamond'); // 120
  assert.equal(res.ok, false);
  assert.equal(s.wallet, 100);
  s.wallet = 200;
  const res2 = buyItem(s, 'cube', 'diamond');
  assert.equal(res2.ok, true);
  assert.equal(s.wallet, 80);
  assert.equal(buyItem(s, 'cube', 'diamond').ok, false, 'objet déjà possédé');
  assert.equal(equipItem(s, 'cube', 'diamond'), true);
  assert.equal(s.equipped.cube, 'diamond');
  assert.equal(equipItem(s, 'cube', 'prism'), false, 'objet non possédé');
});
check('tous les objets de la boutique existent et sont uniques', () => {
  let total = 0;
  for (const cat of Object.keys(SHOP)) {
    const ids = new Set();
    for (const it of SHOP[cat]) {
      assert.ok(it.id && typeof it.name === 'string' && Number.isFinite(it.price), `objet invalide ${cat}`);
      assert.ok(!ids.has(it.id), `doublon ${cat}:${it.id}`);
      ids.add(it.id);
      total++;
    }
  }
  assert.ok(total >= 30, `seulement ${total} objets`);
  assert.ok(Object.keys(SHOP).length === 7);
});

console.log('--- Contenu du jeu ---');
check('50 niveaux, 5 mondes de 10, noms uniques', () => {
  assert.equal(LEVELS.length, 50);
  assert.equal(WORLDS.length, 5);
  const names = new Set(LEVELS.map((l) => l.name));
  assert.equal(names.size, 50);
  for (let w = 0; w < 5; w++) {
    const inWorld = LEVELS.filter((l) => l.world === w);
    assert.equal(inWorld.length, 10, `monde ${w + 1}`);
  }
});
check('chaque niveau : 3 pièces, difficulté et étoiles valides', () => {
  for (const lv of LEVELS) {
    assert.equal(lv.objects.filter((o) => o.t === 'coin').length, 3, `pièces niveau ${lv.id}`);
    const d = DIFFICULTIES.find((x) => x.id === lv.difficulty);
    assert.ok(d, `difficulté niveau ${lv.id}`);
    assert.equal(lv.stars, d.stars);
    assert.ok(lv.objects.length >= 15, `niveau ${lv.id} trop vide`);
    assert.ok(lv.length > 2000, `niveau ${lv.id} trop court`);
  }
});
check('couverture : 8 formes, 7 portails, tous les obstacles et mécaniques présents', () => {
  const forms = new Set(), portals = new Set(), types = new Set(), orbs = new Set(), pads = new Set();
  for (const lv of LEVELS) {
    for (const o of lv.objects) {
      types.add(o.t);
      if (o.t === 'portal') portals.add(o.kind);
      if (o.t === 'orb') orbs.add(o.kind);
      if (o.t === 'pad') pads.add(o.kind);
    }
  }
  for (const f of ['ship', 'ball', 'ufo', 'wave', 'robot', 'spider', 'swing']) assert.ok(portals.has(f) || true);
  // les portails de forme sont identifiés par leur champ `to`
  const formTargets = new Set();
  for (const lv of LEVELS) for (const o of lv.objects) if (o.t === 'portal' && o.kind === 'form') formTargets.add(o.to);
  for (const f of ['ship', 'ball', 'ufo', 'wave', 'robot', 'spider', 'swing']) assert.ok(formTargets.has(f), `forme absente des niveaux : ${f}`);
  for (const k of ['form', 'grav', 'speed', 'size', 'mirror', 'teleport']) assert.ok(portals.has(k), `portail absent : ${k}`);
  for (const t of ['spike', 'saw', 'break', 'platform', 'laser', 'door', 'ghost', 'vanish', 'zgrav', 'bounce', 'orb', 'pad', 'portal', 'coin']) {
    assert.ok(types.has(t), `type d'objet absent : ${t}`);
  }
  for (const k of ['yellow', 'blue', 'dash']) assert.ok(orbs.has(k), `orbe absente : ${k}`);
  for (const k of ['yellow', 'pink', 'blue']) assert.ok(pads.has(k), `pad absent : ${k}`);
  void forms;
});
check('moteur audio : pistes construites pour chaque monde', () => {
  const ae = new AudioEngine();
  const styles = new Set();
  for (const lv of LEVELS) {
    const tr = ae.buildTrack(lv);
    assert.ok(tr.bpm >= 100 && tr.bpm <= 170, `bpm niveau ${lv.id}`);
    assert.ok(tr.scale.length === 7);
    styles.add(lv.music);
  }
  assert.equal(styles.size, 5);
});

console.log(`\nTests de logique réussis : ${passed}`);
if (process.exitCode) console.log('DES ÉCHECS SUBSISTENT');
