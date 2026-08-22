import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const module1Path = join(root, 'content', 'beginner', 'beginner-01', 'en.json');
const module2Path = join(root, 'content', 'beginner', 'beginner-02', 'en.json');
const module8Path = join(root, 'content', 'beginner', 'beginner-08', 'en.json');
const module12Path = join(root, 'content', 'beginner', 'beginner-12', 'en.json');
const exerciseDir = join(root, 'public', 'interactive', 'beginner', 'module-12', 'decision-pilot', 'en');
const runtimeV1Dir = join(root, 'public', 'interactive', 'runtime', 'v1');
const runtimeDir = join(root, 'public', 'interactive', 'runtime', 'v2');
const catalogPath = join(root, 'content', 'curriculum-catalog-v1.json');

const read = (path) => readFileSync(path, 'utf8');
const normalizeNewlines = (value) => value.replace(/\r\n?/g, '\n');
const sha256 = (path) => createHash('sha256').update(readFileSync(path)).digest('hex');

const catalog = JSON.parse(read(catalogPath));
assert.equal(catalog.totalModules, 95);
assert.equal(catalog.modules.length, 95);
assert.deepEqual(
  catalog.modules.filter((module) => module.courseId === 'beginner').map((module) => module.title).slice(0, 12),
  [
    "Texas Hold'em Fundamentals",
    'Poker Hand Rankings & Reading Hands',
    'Poker Language & Table Literacy',
    'Position',
    'Starting Hands',
    'Opening Ranges',
    'Preflop Decision Making',
    'Introduction to 3-Betting',
    'Playing the Blinds',
    'Reading the Flop',
    'Draws & Outs',
    'Board Texture',
  ]
);

const module1 = JSON.parse(read(module1Path));
assert.equal(module1.title, "Texas Hold'em Fundamentals");
assert.equal(module1.blocks.filter((block) => block.type === 'interactive-example').length, 0);

const module2 = JSON.parse(read(module2Path));
assert.equal(module2.title, 'Poker Hand Rankings & Reading Hands');
const module2Interactives = module2.blocks.filter((block) => block.type === 'interactive-example');
assert.equal(module2Interactives.length, 1);
assert.equal(module2Interactives[0].htmlPath, '/interactive/beginner/module-02/hand-rankings/index.html');

const module8 = JSON.parse(read(module8Path));
assert.equal(module8.title, 'Introduction to 3-Betting');
assert.equal(module8.blocks.filter((block) => block.type === 'interactive-example').length, 0);

const module12 = JSON.parse(read(module12Path));
assert.equal(module12.title, 'Board Texture');
assert.equal(module12.published, false);
const interactives = module12.blocks.filter((block) => block.type === 'interactive-example');
assert.equal(interactives.length, 1, 'draft Module 12 must have exactly one progress-bearing Phase E interactive');
const block = interactives[0];
assert.equal(block.exampleId, 'beginner-12-decision-pilot');
assert.equal(block.htmlPath, '/interactive/beginner/module-12/decision-pilot/en/index.html');
assert.equal(block.title, 'Board Texture Decision Practice');
assert.equal(block.height, 900);

assert.deepEqual(readdirSync(exerciseDir).sort(), ['example-data.js', 'index.html']);
const legacyManifest = JSON.parse(read(join(runtimeV1Dir, 'runtime-manifest.json')));
assert.equal(legacyManifest.runtimeVersion, 'v1');
for (const file of legacyManifest.files) {
  const path = join(runtimeV1Dir, file.path);
  assert.ok(existsSync(path), `${file.path} is missing from immutable runtime v1`);
  assert.equal(`sha256:${sha256(path)}`, file.sha256, `${file.path} v1 checksum mismatch`);
}

const manifest = JSON.parse(read(join(runtimeDir, 'runtime-manifest.json')));
assert.equal(manifest.runtimeVersion, 'v2');
for (const file of manifest.files) {
  const path = join(runtimeDir, file.path);
  assert.ok(existsSync(path), `${file.path} is missing`);
  assert.equal(`sha256:${sha256(path)}`, file.sha256, `${file.path} checksum mismatch`);
}

const html = read(join(exerciseDir, 'index.html'));
for (const directive of ["default-src 'none'", "connect-src 'none'", "object-src 'none'", "frame-src 'none'", "form-action 'none'"]) {
  assert.ok(html.includes(directive), `missing CSP directive: ${directive}`);
}
assert.match(html, /script-src 'sha256-[A-Za-z0-9+/]+=*'/);
assert.match(html, /style-src 'sha256-[A-Za-z0-9+/]+=*'/);
assert.doesNotMatch(html, /allow-same-origin/);
assert.doesNotMatch(html, /https?:\/\//i);
assert.doesNotMatch(html, /<script\s+[^>]*src=/i);
assert.doesNotMatch(html, /<link\s+[^>]*href=/i);

const styleMatch = html.match(/<style>([\s\S]*?)<\/style>/);
const scriptMatch = html.match(/<script>([\s\S]*?)<\/script>/);
assert.ok(styleMatch);
assert.ok(scriptMatch);
const normalizedStyle = normalizeNewlines(styleMatch[1]);
const normalizedScript = normalizeNewlines(scriptMatch[1]);
const styleHash = createHash('sha256').update(normalizedStyle).digest('base64');
const scriptHash = createHash('sha256').update(normalizedScript).digest('base64');
assert.ok(html.includes(`style-src 'sha256-${styleHash}'`));
assert.ok(html.includes(`script-src 'sha256-${scriptHash}'`));

const expectedSandboxBundle = [
  join(runtimeDir, 'terminology.js'),
  join(runtimeDir, 'training-extensibility-contract.js'),
  join(runtimeDir, 'public-exercise-contract.js'),
  join(runtimeDir, 'academy-event-bridge.js'),
  join(exerciseDir, 'example-data.js'),
  join(runtimeDir, 'exercise-runtime.js'),
]
  .map((path) => normalizeNewlines(read(path)).trimEnd() + '\n')
  .join('\n');
assert.equal(normalizedScript, expectedSandboxBundle);
assert.equal(normalizedStyle, normalizeNewlines(read(join(runtimeDir, 'styles.css'))));

const data = read(join(exerciseDir, 'example-data.js'));
for (const forbidden of [/PokerBench/i, /TexasSolver/i, /master_example_library/i, /offline_example/i, /[A-Z]:\\/, /\/Users\//]) {
  assert.doesNotMatch(data, forbidden);
}
assert.match(data, /"exampleId": "beginner-12-decision-pilot"/);
assert.match(data, /"kind": "single-action"/);
assert.match(data, /"actionFrequencies": \{\}/);
assert.match(data, /"pot": 15/);
assert.match(data, /"potProvenance": "recorded"/);
assert.match(data, /"buttonSeat": "BTN"/);

const interactiveSource = read(join(root, 'src', 'components', 'interactive', 'InteractiveExample.tsx'));
assert.ok(interactiveSource.includes('sandbox="allow-scripts"'));
assert.doesNotMatch(interactiveSource, /allow-same-origin/);

console.log('PHASE E STATIC VERIFICATION: PASS');
console.log('Approved curriculum: 95 modules');
console.log('Beginner 01: Texas Hold\'em Fundamentals');
console.log('Beginner 02: hand-ranking exercise');
console.log('Beginner 08: Introduction to 3-Betting');
console.log(`Phase E pilot: ${block.exampleId} in Beginner Module 12 (Board Texture)`);
console.log(`Runtime v2 files verified: ${manifest.files.length}`);
console.log(`Runtime v1 immutable files verified: ${legacyManifest.files.length}`);
