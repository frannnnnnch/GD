// Validation des 50 niveaux avec le VRAI moteur physique (physics.js).
// Rejoue la solution de chaque niveau et vérifie : arrivée à 100 %, 3 pièces collectées,
// difficulté affichée, absence de niveau vide, vitesse et forme cohérentes.
// Usage : node tools/validate-levels.mjs [--verbose]
import { Engine, SPEEDS, DT } from '../physics.js';
import { LEVELS, DIFFICULTIES, WORLDS } from '../levels.js';
import { PATTERNS } from '../patterns.js';

const verbose = process.argv.includes('--verbose');

export function simulate(level) {
  const eng = new Engine(level);
  const events = level.solution;
  let ei = 0, down = false, steps = 0;
  const maxSteps = Math.ceil((level.length / SPEEDS.slow) * 120 * 3) + 2000;
  while (!eng.dead && !eng.finished && steps++ < maxSteps) {
    while (ei < events.length && events[ei].x <= eng.cx) {
      const e = events[ei++];
      if (e.down) down = true; else down = false;
    }
    eng.step({ down });
  }
  return { eng, steps, finished: eng.finished, dead: eng.dead, x: eng.cx, time: eng.time, coins: eng.coins };
}

let pass = 0;
const failures = [];
const rows = [];
const diffCounts = {};
for (const lv of LEVELS) {
  const probs = [];
  // 1. le niveau n'est pas vide
  if (!lv.objects || lv.objects.length < 10) probs.push('trop peu d\'objets');
  if (!lv.recipe || lv.recipe.length < 8) probs.push('trop peu de sections');
  const coins = lv.objects.filter((o) => o.t === 'coin');
  if (coins.length !== 3) probs.push(`pièces=${coins.length}`);
  // 2. difficulté
  const diff = DIFFICULTIES.find((d) => d.id === lv.difficulty);
  if (!diff) probs.push('difficulté inconnue');
  // 3. simulation avec le vrai moteur
  const r = simulate(lv);
  if (r.dead) probs.push(`mort(${r.eng.deathReason}) à x=${Math.round(r.x)} (${Math.round(100 * r.x / lv.length)}%)`);
  if (!r.finished) probs.push(`non terminé à x=${Math.round(r.x)}/${lv.length}`);
  if (r.finished && !(r.coins[0] && r.coins[1] && r.coins[2])) probs.push(`pièces manquées ${r.coins.map((c) => (c ? 1 : 0)).join('')}`);
  if (r.finished && r.eng.form !== 'cube') probs.push(`forme finale ${r.eng.form}`);
  // durée cohérente (ni instantanée, ni interminable)
  if (r.time < 8 || r.time > 90) probs.push(`durée ${r.time.toFixed(1)} s hors limites`);
  // 4. aucun appui ne doit être hors du niveau
  for (const e of lv.solution) if (e.x < 0 || e.x > lv.length) { probs.push('événement hors niveau'); break; }

  if (probs.length === 0) pass++; else failures.push({ id: lv.id, name: lv.name, probs });
  diffCounts[lv.difficulty] = (diffCounts[lv.difficulty] || 0) + 1;
  rows.push({
    id: lv.id, world: WORLDS[lv.world].name, name: lv.name, diff: diff ? diff.name : '?', stars: lv.stars,
    score: lv.diffScore, len: lv.length, objs: lv.objects.length, dur: r.time, steps: r.steps,
    presses: lv.solution.filter((e) => e.down).length, ok: probs.length === 0,
  });
}

if (verbose) {
  for (const row of rows) {
    console.log(
      `#${String(row.id).padStart(2)} [${row.world.padEnd(15)}] ${row.name.padEnd(24)} ${row.diff.padEnd(13)} score=${String(row.score).padEnd(5)} ` +
      `len=${String(row.len).padStart(5)} obj=${String(row.objs).padStart(3)} appuis=${String(row.presses).padStart(3)} durée=${row.dur.toFixed(1)}s ${row.ok ? 'OK' : 'ECHEC'}`,
    );
  }
  console.log('');
}
for (const f of failures) console.log(`ECHEC niveau ${f.id} (${f.name}) : ${f.probs.join(' | ')}`);
const byWorld = [0, 0, 0, 0, 0];
for (const row of rows) if (row.ok) byWorld[Math.floor((row.id - 1) / 10)]++;
console.log('Niveaux validés par monde : ' + byWorld.map((v, i) => `M${i + 1} ${v}/10`).join(', '));
console.log('Répartition des difficultés : ' + Object.entries(diffCounts).map(([k, v]) => `${k}=${v}`).join(', '));
console.log(`\nNIVEAUX VALIDÉS : ${pass}/${LEVELS.length}`);
process.exit(pass === LEVELS.length ? 0 : 1);
