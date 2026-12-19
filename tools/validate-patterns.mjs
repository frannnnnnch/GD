// Valide chaque motif isolément avec le vrai moteur physique.
// Usage : node tools/validate-patterns.mjs [id ...]
import { Engine, DT, GROUND_Y, CEIL_Y, SPEEDS } from '../physics.js';
import { PATTERNS } from '../patterns.js';

function buildMiniLevel(p) {
  const objs = [];
  const wave = p.form === 'wave';
  const baseX = wave ? 4 : 14;
  if (p.form !== 'cube') objs.push({ t: 'portal', kind: 'form', to: p.form, x: baseX, y: CEIL_Y, w: 28, h: GROUND_Y - CEIL_Y });
  if (p.grav !== 1) objs.push({ t: 'portal', kind: 'grav', to: 'up', x: baseX, y: CEIL_Y, w: 28, h: GROUND_Y - CEIL_Y });
  const res = p.build();
  for (const o of res.objects) objs.push({ ...o });
  return {
    objects: objs,
    length: p.len,
    startForm: p.form,
    startGrav: p.grav,
    startSize: p.size,
    startX: wave ? -56 : 0,
    speed: p.speed,
  };
}

function runPattern(id) {
  const p = PATTERNS[id];
  const lv = buildMiniLevel(p);
  const eng = new Engine(lv);
  const events = p.build().events.map((e) => ({ ...e })).sort((a, b) => a.x - b.x);
  let ei = 0;
  let down = false;
  let guard = 0;
  const maxSteps = Math.ceil((p.len / SPEEDS[p.speed]) * 120 * 2.5) + 600;
  while (!eng.dead && !eng.finished && guard++ < maxSteps) {
    while (ei < events.length && events[ei].x <= eng.cx) {
      if (events[ei].down && !down) down = true;
      else if (!events[ei].down && down) down = false;
      ei++;
    }
    eng.step({ down });
  }
  const exitForm = p.exit.form || p.form;
  const exitGrav = p.exit.grav || p.grav;
  const exitSize = p.exit.size || p.size;
  const problems = [];
  if (eng.dead) problems.push(`mort(${eng.deathReason}) à x=${eng.cx.toFixed(0)}`);
  if (!eng.finished) problems.push(`non terminé, x=${eng.cx.toFixed(0)}/${p.len}`);
  if (eng.form !== exitForm) problems.push(`forme finale ${eng.form} != ${exitForm}`);
  if (eng.grav !== exitGrav) problems.push(`gravité finale ${eng.grav} != ${exitGrav}`);
  if (eng.size !== exitSize) problems.push(`taille finale ${eng.size} != ${exitSize}`);
  const h = eng.w;
  const expectY = exitGrav < 0 ? CEIL_Y : GROUND_Y - h;
  const needGround = ['cube', 'robot', 'ball', 'spider'].includes(exitForm) || exitForm === 'ship' || exitForm === 'ufo' || exitForm === 'swing';
  if (needGround) {
    if (Math.abs(eng.y - expectY) > 1.5) problems.push(`y final ${eng.y.toFixed(1)} != ${expectY}`);
    if (!eng.grounded) problems.push('non posé au sol à la sortie');
  } else if (exitForm === 'wave') {
    if (eng.y > 385 || eng.y < 100) problems.push(`y wave final ${eng.y.toFixed(1)} hors plage`);
  }
  return { id, ok: problems.length === 0, problems, x: eng.cx, ms: guard };
}

const args = process.argv.slice(2);
const ids = args.length ? args : Object.keys(PATTERNS);
let ok = 0;
const fails = [];
for (const id of ids) {
  if (!PATTERNS[id]) { console.log(`?? motif inconnu : ${id}`); continue; }
  const r = runPattern(id);
  if (r.ok) ok++;
  else fails.push(r);
}
for (const f of fails) console.log(`ECHEC ${f.id} : ${f.problems.join(' | ')}`);
console.log(`\nMotifs validés : ${ok}/${ids.length}`);
process.exit(fails.length === 0 && ok === ids.length ? 0 : 1);
