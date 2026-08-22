import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { moduleImportV1Schema } from '../src/content/schemas';
import { ModuleRenderer } from '../src/components/module/ModuleRenderer';
import type { ModuleData } from '../src/types';
import { BEGINNER_SEED_MODULES } from '../src/data/seed/beginnerModules';

const root = resolve(import.meta.dirname, '..');
const module1Path = join(root, 'content', 'beginner', 'beginner-01', 'en.json');
const module2Path = join(root, 'content', 'beginner', 'beginner-02', 'en.json');
const module8Path = join(root, 'content', 'beginner', 'beginner-08', 'en.json');
const module12Path = join(root, 'content', 'beginner', 'beginner-12', 'en.json');
const exerciseDir = join(root, 'public', 'interactive', 'beginner', 'module-12', 'decision-pilot', 'en');
const runtimeV1Dir = join(root, 'public', 'interactive', 'runtime', 'v1');
const runtimeDir = join(root, 'public', 'interactive', 'runtime', 'v2');

const normalizeNewlines = (value: string) => value.replace(/\r\n?/g, '\n');
const sha256 = (path: string) => createHash('sha256').update(readFileSync(path)).digest('hex');

function parseModule(path: string): ModuleData {
  const parsed = moduleImportV1Schema.parse(JSON.parse(readFileSync(path, 'utf8')));
  return { ...parsed };
}

test('corrected beginner curriculum moves hand-ranking practice to Module 02 and leaves Module 01 fundamental', () => {
  const module1 = parseModule(module1Path);
  const module2 = parseModule(module2Path);
  assert.equal(module1.title, "Texas Hold'em Fundamentals");
  assert.equal(module1.blocks.filter((block) => block.type === 'interactive-example').length, 0);
  assert.equal(module2.title, 'Poker Hand Rankings & Reading Hands');
  const interactive = module2.blocks.find((block) => block.type === 'interactive-example');
  assert.ok(interactive && interactive.type === 'interactive-example');
  assert.equal(interactive.htmlPath, '/interactive/beginner/module-02/hand-rankings/index.html');
});

test('corrected curriculum keeps Module 08 as Introduction to 3-Betting', () => {
  const module8 = parseModule(module8Path);
  assert.equal(module8.title, 'Introduction to 3-Betting');
  assert.equal(module8.blocks.filter((block) => block.type === 'interactive-example').length, 0);
});

test('Phase E replay pilot belongs to Module 12 Board Texture and passes strict schema', () => {
  const module12 = parseModule(module12Path);
  assert.equal(module12.title, 'Board Texture');
  const interactives = module12.blocks.filter((block) => block.type === 'interactive-example');
  assert.equal(interactives.length, 1);
  const block = interactives[0];
  assert.equal(block.exampleId, 'beginner-12-decision-pilot');
  assert.equal(block.htmlPath, '/interactive/beginner/module-12/decision-pilot/en/index.html');
  assert.equal(block.title, 'Board Texture Decision Practice');
  assert.equal(block.height, 900);
  assert.equal(module12.published, false);
});

test('Phase E public exercise contains only reviewed per-exercise files', () => {
  assert.deepEqual(readdirSync(exerciseDir).sort(), ['example-data.js', 'index.html']);
  assert.equal(existsSync(join(exerciseDir, 'academy-block.json')), false);
  assert.equal(existsSync(join(exerciseDir, 'export-manifest.json')), false);
});

test('Phase E shared runtime v1 remains immutable while the pilot advances to runtime v2', () => {
  const legacyManifest = JSON.parse(readFileSync(join(runtimeV1Dir, 'runtime-manifest.json'), 'utf8')) as {
    runtimeVersion: string;
    files: Array<{ path: string; sha256: string }>;
  };
  assert.equal(legacyManifest.runtimeVersion, 'v1');
  for (const file of legacyManifest.files) {
    const expected = file.sha256.replace(/^sha256:/, '');
    const path = join(runtimeV1Dir, file.path);
    assert.ok(existsSync(path));
    assert.equal(sha256(path), expected);
  }

  const manifest = JSON.parse(readFileSync(join(runtimeDir, 'runtime-manifest.json'), 'utf8')) as {
    runtimeVersion: string;
    files: Array<{ path: string; sha256: string }>;
  };
  assert.equal(manifest.runtimeVersion, 'v2');
  for (const file of manifest.files) {
    const expected = file.sha256.replace(/^sha256:/, '');
    const path = join(runtimeDir, file.path);
    assert.ok(existsSync(path));
    assert.equal(sha256(path), expected);
  }
});

test('Phase E iframe document remains an opaque-origin-safe self-contained runtime v2 sandbox bundle', () => {
  const html = readFileSync(join(exerciseDir, 'index.html'), 'utf8');
  assert.match(html, /default-src 'none'/);
  assert.match(html, /script-src 'sha256-[A-Za-z0-9+/]+=*'/);
  assert.match(html, /style-src 'sha256-[A-Za-z0-9+/]+=*'/);
  assert.match(html, /connect-src 'none'/);
  assert.doesNotMatch(html, /allow-same-origin/);
  assert.doesNotMatch(html, /https?:\/\//i);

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

  const expectedBundle = [
    join(runtimeDir, 'terminology.js'),
    join(runtimeDir, 'training-extensibility-contract.js'),
    join(runtimeDir, 'public-exercise-contract.js'),
    join(runtimeDir, 'academy-event-bridge.js'),
    join(exerciseDir, 'example-data.js'),
    join(runtimeDir, 'exercise-runtime.js'),
  ]
    .map((path) => normalizeNewlines(readFileSync(path, 'utf8')).trimEnd() + '\n')
    .join('\n');
  assert.equal(normalizedScript, expectedBundle);
  assert.equal(normalizedStyle, normalizeNewlines(readFileSync(join(runtimeDir, 'styles.css'), 'utf8')));
});

test('Phase E public pilot is source-neutral and preserves single-action semantics', () => {
  const data = readFileSync(join(exerciseDir, 'example-data.js'), 'utf8');
  for (const pattern of [/PokerBench/i, /TexasSolver/i, /master_example_library/i, /[A-Z]:\\/, /\/Users\//]) {
    assert.doesNotMatch(data, pattern);
  }
  assert.match(data, /"exampleId": "beginner-12-decision-pilot"/);
  assert.match(data, /"kind": "single-action"/);
  assert.match(data, /"actionFrequencies": \{\}/);
  assert.match(data, /"pot": 15/);
  assert.match(data, /"potProvenance": "recorded"/);
});

test('Phase E Module 12 renders the trusted pilot through ModuleRenderer with only allow-scripts', () => {
  const module12 = parseModule(module12Path);
  const markup = renderToStaticMarkup(<ModuleRenderer module={module12} />);
  assert.match(markup, /src="\/interactive\/beginner\/module-12\/decision-pilot\/en\/index\.html"/);
  assert.match(markup, /sandbox="allow-scripts"/);
  assert.doesNotMatch(markup, /allow-same-origin/);
  assert.match(markup, /height:900px/);
  assert.match(markup, /Board Texture Decision Practice/);
});

test('demo seed follows approved Module 01, 02, 08, and 12 curriculum placement', () => {
  const byId = Object.fromEntries(BEGINNER_SEED_MODULES.map((module) => [module.id, module]));
  assert.equal(BEGINNER_SEED_MODULES.length, 30);
  assert.equal(byId['beginner-01'].title, "Texas Hold'em Fundamentals");
  assert.equal(byId['beginner-02'].title, 'Poker Hand Rankings & Reading Hands');
  assert.equal(byId['beginner-08'].title, 'Introduction to 3-Betting');
  assert.equal(byId['beginner-12'].title, 'Board Texture');
  assert.equal(byId['beginner-01'].blocks.filter((block) => block.type === 'interactive-example').length, 0);
  assert.equal(byId['beginner-02'].blocks.filter((block) => block.type === 'interactive-example').length, 1);
  const pilot = byId['beginner-12'].blocks.find((block) => block.type === 'interactive-example');
  assert.ok(pilot && pilot.type === 'interactive-example');
  assert.equal(pilot.exampleId, 'beginner-12-decision-pilot');
});
