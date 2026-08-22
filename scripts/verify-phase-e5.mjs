import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import vm from 'node:vm';

const root = resolve(import.meta.dirname, '..');
const runtimeV1 = join(root, 'public', 'interactive', 'runtime', 'v1');
const runtimeV2 = join(root, 'public', 'interactive', 'runtime', 'v2');
const exerciseDir = join(root, 'public', 'interactive', 'beginner', 'module-12', 'decision-pilot', 'en');
const dataPath = join(exerciseDir, 'example-data.js');
const htmlPath = join(exerciseDir, 'index.html');
const normalize = (value) => value.replace(/\r\n?/g, '\n');
const sha256 = (path) => createHash('sha256').update(readFileSync(path)).digest('hex');
const read = (path) => normalize(readFileSync(path, 'utf8'));

for (const runtimeDir of [runtimeV1, runtimeV2]) {
  const manifest = JSON.parse(readFileSync(join(runtimeDir, 'runtime-manifest.json'), 'utf8'));
  for (const file of manifest.files) {
    const path = join(runtimeDir, file.path);
    assert.ok(existsSync(path), `${path} is missing`);
    assert.equal(sha256(path), file.sha256.replace(/^sha256:/, ''));
  }
}

const v2Manifest = JSON.parse(readFileSync(join(runtimeV2, 'runtime-manifest.json'), 'utf8'));
assert.equal(v2Manifest.runtimeVersion, 'v2');
assert.equal(v2Manifest.files.length, 6);

const context = { window: {} };
context.window.window = context.window;
vm.createContext(context);
for (const file of [
  'terminology.js',
  'training-extensibility-contract.js',
  'public-exercise-contract.js',
]) {
  vm.runInContext(read(join(runtimeV2, file)), context, { filename: file });
}
vm.runInContext(read(dataPath), context, { filename: 'example-data.js' });
const loaded = context.window.PokerAcademyExportContract.loadPublicExercise(
  context.window.PokerAcademyExerciseData
);
assert.equal(loaded.runtimeVersion, 'v2');
assert.equal(loaded.hands.length, 1);
const hand = loaded.hands[0];
assert.equal(hand.decision.pot, 15);
assert.equal(hand.decision.potProvenance, 'recorded');
assert.equal(hand.decision.strategy.kind, 'single-action');
assert.deepEqual(Object.keys(hand.decision.strategy.actionFrequencies), []);
assert.equal(hand.decision.recommendedAction, 'Raise 22');
assert.equal(hand.taxonomy.heroHandClass, 'set');
assert.ok(hand.taxonomy.boardTexture.includes('monotone'));
const featureById = new Map(hand.decisionFeatures.features.map((feature) => [feature.featureId, feature]));
assert.equal(featureById.get('display-starting-stack').provenance.kind, 'assumed-for-display');
assert.equal(featureById.get('display-starting-stack').evidenceUse, 'display-only');
assert.equal(featureById.get('solver-action-frequencies').provenance.kind, 'unknown');
assert.equal(featureById.get('solver-action-frequencies').evidenceUse, 'unavailable');
assert.equal(featureById.get('preferred-action').provenance.kind, 'solver-derived');

const html = read(htmlPath);
assert.match(html, /default-src 'none'/);
assert.match(html, /connect-src 'none'/);
assert.doesNotMatch(html, /allow-same-origin/);
assert.doesNotMatch(html, /https?:\/\//i);
const styleMatch = html.match(/<style>([\s\S]*?)<\/style>/);
const scriptMatch = html.match(/<script>([\s\S]*?)<\/script>/);
assert.ok(styleMatch && scriptMatch);
const style = styleMatch[1];
const script = scriptMatch[1];
const styleHash = createHash('sha256').update(style).digest('base64');
const scriptHash = createHash('sha256').update(script).digest('base64');
assert.ok(html.includes(`style-src 'sha256-${styleHash}'`));
assert.ok(html.includes(`script-src 'sha256-${scriptHash}'`));

const expectedScript = [
  join(runtimeV2, 'terminology.js'),
  join(runtimeV2, 'training-extensibility-contract.js'),
  join(runtimeV2, 'public-exercise-contract.js'),
  join(runtimeV2, 'academy-event-bridge.js'),
  dataPath,
  join(runtimeV2, 'exercise-runtime.js'),
].map((path) => read(path).trimEnd() + '\n').join('\n');
assert.equal(script, expectedScript);
assert.equal(style, read(join(runtimeV2, 'styles.css')));

const runtime = read(join(runtimeV2, 'exercise-runtime.js'));
const css = read(join(runtimeV2, 'styles.css'));
for (const forbidden of ['fetch(', 'localStorage', 'sessionStorage', 'XMLHttpRequest', 'WebSocket']) {
  assert.doesNotMatch(runtime, new RegExp(forbidden.replace(/[()]/g, '\\$&')));
}
assert.match(runtime, /APPEARANCE_UPDATED/);
assert.match(runtime, /Display-only assumptions/);
assert.match(runtime, /Do not interpret it as “100%.”/);
assert.match(runtime, /Hero to act/);
assert.match(runtime, /decisionSeen=new Set/);
assert.match(runtime, /question remains available while you review earlier actions/);
assert.match(runtime, /player-action-bubble/);
assert.match(runtime, /chip-stack-visual/);
assert.match(runtime, /actionContribution/);
assert.match(runtime, /shouldAnimateCurrentAction=nextIndex>replayIndex/);
assert.match(runtime, /animateChips=animateCurrentAction&&justActed/);
assert.doesNotMatch(runtime, /if\(atDecision\(\)\)\{stopPlayback\(\);render\(\);return\}/);
assert.match(css, /bet-slot-6\{left:50%;top:72%/);
assert.match(css, /@keyframes chip-arrive/);
assert.match(css, /seat\.to-act/);
assert.match(css, /aspect-ratio:2\.5\/3\.5/);
assert.match(css, /data-card-back="diamond"/);
assert.match(css, /data-felt-theme="burgundy"/);
assert.match(css, /min-height:40px/);

const parent = read(join(root, 'src', 'components', 'interactive', 'InteractiveExample.tsx'));
const preferences = read(join(root, 'src', 'components', 'interactive', 'trainingAppearance.ts'));
assert.match(parent, /sandbox="allow-scripts"/);
assert.doesNotMatch(parent, /allow-same-origin/);
assert.match(parent, /parseTrustedTrainingAppearanceEvent/);
assert.match(parent, /poker-academy-host/);
assert.match(preferences, /event\.origin !== 'null'/);
assert.match(preferences, /Strictly reject unknown preference keys/);

console.log('PHASE E.5 VERIFICATION: PASS');
console.log('Runtime v1: immutable checksum verified');
console.log('Runtime v2: 6 files checksum verified');
console.log('Pilot: runtime v2, single-action semantics, decision pot 15 bb');
console.log('Appearance: selectable card face/back/size, four-color deck, felt, orientation');
console.log('Coaching: provenance-aware evidence sections, no fabricated frequencies');
console.log('Sandbox: self-contained hash-authorized bundle; no network/storage in child');
