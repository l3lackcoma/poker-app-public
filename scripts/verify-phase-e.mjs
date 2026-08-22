import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const module1Path = join(root, 'content', 'beginner', 'beginner-01', 'en.json');
const module8Path = join(root, 'content', 'beginner', 'beginner-08', 'en.json');
const exerciseDir = join(root, 'public', 'interactive', 'beginner', 'module-08', 'decision-pilot', 'en');
const obsoletePilotDir = join(root, 'public', 'interactive', 'beginner', 'module-01', 'decision-pilot');
const runtimeDir = join(root, 'public', 'interactive', 'runtime', 'v1');

const read = (path) => readFileSync(path, 'utf8');
const normalizeNewlines = (value) => value.replace(/\r\n?/g, '\n');
const sha256 = (path) => createHash('sha256').update(readFileSync(path)).digest('hex');

// Beginner 01 must remain the novice hand-ranking lesson.
const module1 = JSON.parse(read(module1Path));
assert.equal(module1.id, 'beginner-01');
const module1Interactives = module1.blocks.filter((block) => block.type === 'interactive-example');
assert.equal(module1Interactives.length, 1);
assert.equal(module1Interactives[0].exampleId, 'placeholder-hand-rankings');
assert.equal(module1Interactives[0].htmlPath, '/interactive/beginner/module-01/hand-rankings/index.html');
assert.equal(existsSync(obsoletePilotDir), false, 'obsolete Module 01 decision pilot must be removed');

// The replay pilot belongs at the first suitable flop-strategy checkpoint.
const module8 = JSON.parse(read(module8Path));
assert.equal(module8.id, 'beginner-08');
assert.equal(module8.language, 'en');
assert.equal(module8.published, false, 'Phase E pilot must remain unpublished');
const interactives = module8.blocks.filter((block) => block.type === 'interactive-example');
assert.equal(interactives.length, 1, 'draft Module 08 must have exactly one progress-bearing interactive');
const block = interactives[0];
assert.deepEqual(
  {
    id: block.id,
    exampleId: block.exampleId,
    htmlPath: block.htmlPath,
    title: block.title,
    description: block.description,
    height: block.height,
  },
  {
    id: 'interactive-06-decision-pilot',
    exampleId: 'beginner-08-decision-pilot',
    htmlPath: '/interactive/beginner/module-08/decision-pilot/en/index.html',
    title: 'Flop Decision Practice',
    description: "Replay the hand, reach Hero's decision, and choose the best action.",
    height: 900,
  }
);
assert.match(block.htmlPath, /^\/interactive\/[a-z0-9/_-]+\.html$/);
assert.doesNotMatch(block.htmlPath, /\.\.|%2e|\\/i);

assert.deepEqual(readdirSync(exerciseDir).sort(), ['example-data.js', 'index.html']);
assert.equal(existsSync(join(exerciseDir, 'academy-block.json')), false);
assert.equal(existsSync(join(exerciseDir, 'export-manifest.json')), false);

const manifest = JSON.parse(read(join(runtimeDir, 'runtime-manifest.json')));
assert.equal(manifest.runtimeVersion, 'v1');
for (const file of manifest.files) {
  const path = join(runtimeDir, file.path);
  assert.ok(existsSync(path), `${file.path} is missing`);
  assert.equal(`sha256:${sha256(path)}`, file.sha256, `${file.path} checksum mismatch`);
}

const html = read(join(exerciseDir, 'index.html'));
for (const directive of [
  "default-src 'none'",
  "connect-src 'none'",
  "object-src 'none'",
  "frame-src 'none'",
  "form-action 'none'",
]) assert.ok(html.includes(directive), `missing CSP directive: ${directive}`);
assert.match(html, /script-src 'sha256-[A-Za-z0-9+/]+=*'/);
assert.match(html, /style-src 'sha256-[A-Za-z0-9+/]+=*'/);
assert.doesNotMatch(html, /script-src 'self'/);
assert.doesNotMatch(html, /style-src 'self'/);
assert.doesNotMatch(html, /'unsafe-inline'/);
assert.doesNotMatch(html, /'strict-dynamic'/);
assert.doesNotMatch(html, /https?:\/\//i);
assert.doesNotMatch(html, /<script\s+[^>]*src=/i, 'sandbox build must not fetch script subresources');
assert.doesNotMatch(html, /<link\s+[^>]*href=/i, 'sandbox build must not fetch stylesheet subresources');

const styleMatch = html.match(/<style>([\s\S]*?)<\/style>/);
const scriptMatch = html.match(/<script>([\s\S]*?)<\/script>/);
assert.ok(styleMatch, 'index.html must contain its hash-authorized inline stylesheet');
assert.ok(scriptMatch, 'index.html must contain its hash-authorized sandbox bundle');
const normalizedStyle = normalizeNewlines(styleMatch[1]);
const normalizedScript = normalizeNewlines(scriptMatch[1]);
const styleHash = createHash('sha256').update(normalizedStyle).digest('base64');
const scriptHash = createHash('sha256').update(normalizedScript).digest('base64');
assert.ok(html.includes(`style-src 'sha256-${styleHash}'`), 'inline style CSP hash mismatch');
assert.ok(html.includes(`script-src 'sha256-${scriptHash}'`), 'sandbox bundle CSP hash mismatch');

const sandboxBundleInputs = [
  join(runtimeDir, 'terminology.js'),
  join(runtimeDir, 'training-extensibility-contract.js'),
  join(runtimeDir, 'public-exercise-contract.js'),
  join(runtimeDir, 'academy-event-bridge.js'),
  join(exerciseDir, 'example-data.js'),
  join(runtimeDir, 'exercise-runtime.js'),
];
const expectedSandboxBundle = sandboxBundleInputs
  .map((path) => normalizeNewlines(read(path)).trimEnd() + '\n')
  .join('\n');
assert.equal(
  normalizedScript,
  expectedSandboxBundle,
  'inline sandbox bundle must be generated exactly from reviewed runtime v1 + exercise data'
);
assert.equal(normalizedStyle, normalizeNewlines(read(join(runtimeDir, 'styles.css'))), 'inline CSS must match runtime v1 styles.css');

const data = read(join(exerciseDir, 'example-data.js'));
for (const forbidden of [
  /PokerBench/i,
  /TexasSolver/i,
  /master_example_library/i,
  /offline_example/i,
  /shard[_ -]?(?:file|filename|path)/i,
  /[A-Z]:\\/,
  /\/Users\//,
]) assert.doesNotMatch(data, forbidden);
assert.match(data, /"exampleId": "beginner-08-decision-pilot"/);
assert.doesNotMatch(data, /beginner-01-decision-pilot/);
assert.match(data, /"kind": "single-action"/);
assert.match(data, /"actionFrequencies": \{\}/);
assert.match(data, /"pot": 15/);
assert.match(data, /"potProvenance": "recorded"/);
assert.match(data, /"buttonSeat": "BTN"/);
assert.match(data, /"villainSeats": \[\s*"BTN"\s*\]/);

const interactiveSource = read(join(root, 'src', 'components', 'interactive', 'InteractiveExample.tsx'));
assert.ok(interactiveSource.includes('sandbox="allow-scripts"'));
assert.ok(interactiveSource.includes('src={iframeSource}'));
assert.doesNotMatch(interactiveSource, /allow-same-origin/);

const demoSeed = read(join(root, 'src', 'data', 'seed', 'beginnerModules.ts'));
assert.ok(demoSeed.includes("exampleId: 'ex-hand-ranks-01'"), 'demo Beginner 01 must retain hand-ranking exercise');
assert.ok(demoSeed.includes("htmlPath: '/interactive/beginner/module-01/hand-rankings/index.html'"));
assert.ok(demoSeed.includes("item.num === 8"), 'demo Module 08 must conditionally receive the Phase E pilot');
assert.ok(demoSeed.includes("exampleId: 'beginner-08-decision-pilot'"));
assert.ok(demoSeed.includes("htmlPath: '/interactive/beginner/module-08/decision-pilot/en/index.html'"));
assert.doesNotMatch(demoSeed, /beginner-01-decision-pilot/);

console.log('PHASE E STATIC VERIFICATION: PASS');
console.log('Beginner 01 preserved: hand-ranking exercise');
console.log(`Runtime files verified: ${manifest.files.length}`);
console.log(`Exercise files: ${readdirSync(exerciseDir).sort().join(', ')}`);
console.log(`Embedded block: ${block.exampleId}`);
