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
const module8Path = join(root, 'content', 'beginner', 'beginner-08', 'en.json');
const exerciseDir = join(root, 'public', 'interactive', 'beginner', 'module-08', 'decision-pilot', 'en');
const runtimeDir = join(root, 'public', 'interactive', 'runtime', 'v1');


function normalizeNewlines(value: string): string {
  return value.replace(/\r\n?/g, '\n');
}

function sha256(path: string): string {
  return createHash('sha256').update(readFileSync(path)).digest('hex');
}

function toModuleData(parsed: ReturnType<typeof moduleImportV1Schema.parse>): ModuleData {
  return {
    id: parsed.id,
    courseId: parsed.courseId,
    moduleNumber: parsed.moduleNumber,
    order: parsed.order,
    language: parsed.language,
    slug: parsed.slug,
    title: parsed.title,
    description: parsed.description,
    estimatedMinutes: parsed.estimatedMinutes,
    difficulty: parsed.difficulty,
    access: parsed.access,
    published: parsed.published,
    tags: parsed.tags,
    blocks: parsed.blocks,
  };
}

test('Phase E preserves Beginner 01 beginner-friendly hand-ranking exercise', () => {
  const parsed = moduleImportV1Schema.parse(JSON.parse(readFileSync(module1Path, 'utf8')));
  const interactives = parsed.blocks.filter((block) => block.type === 'interactive-example');
  assert.equal(interactives.length, 1);
  assert.equal(interactives[0].exampleId, 'placeholder-hand-rankings');
  assert.equal(interactives[0].htmlPath, '/interactive/beginner/module-01/hand-rankings/index.html');
  assert.equal(
    existsSync(join(root, 'public', 'interactive', 'beginner', 'module-01', 'decision-pilot')),
    false
  );
});

test('Phase E Module 08 embeds exactly one draft progress-bearing replay pilot and passes strict schema', () => {
  const parsed = moduleImportV1Schema.parse(JSON.parse(readFileSync(module8Path, 'utf8')));
  const interactives = parsed.blocks.filter((block) => block.type === 'interactive-example');
  assert.equal(interactives.length, 1);
  const block = interactives[0];
  assert.equal(block.exampleId, 'beginner-08-decision-pilot');
  assert.equal(block.htmlPath, '/interactive/beginner/module-08/decision-pilot/en/index.html');
  assert.equal(block.title, 'Flop Decision Practice');
  assert.equal(block.height, 900);
  assert.equal(parsed.published, false);
});

test('Phase E public exercise contains only reviewed per-exercise files', () => {
  assert.deepEqual(readdirSync(exerciseDir).sort(), ['example-data.js', 'index.html']);
  assert.equal(existsSync(join(exerciseDir, 'academy-block.json')), false);
  assert.equal(existsSync(join(exerciseDir, 'export-manifest.json')), false);
});

test('Phase E shared runtime v1 matches immutable checksum manifest', () => {
  const manifest = JSON.parse(readFileSync(join(runtimeDir, 'runtime-manifest.json'), 'utf8')) as {
    runtimeVersion: string;
    files: Array<{ path: string; sha256: string }>;
  };
  assert.equal(manifest.runtimeVersion, 'v1');
  for (const file of manifest.files) {
    const expected = file.sha256.replace(/^sha256:/, '');
    const path = join(runtimeDir, file.path);
    assert.ok(existsSync(path), `${file.path} must exist`);
    assert.equal(sha256(path), expected, `${file.path} checksum must remain immutable`);
  }
});

test('Phase E iframe document uses an opaque-origin-safe self-contained sandbox bundle', () => {
  const html = readFileSync(join(exerciseDir, 'index.html'), 'utf8');
  assert.match(html, /Content-Security-Policy/);
  assert.match(html, /default-src 'none'/);
  assert.match(html, /script-src 'sha256-[A-Za-z0-9+/]+=*'/);
  assert.match(html, /style-src 'sha256-[A-Za-z0-9+/]+=*'/);
  assert.match(html, /connect-src 'none'/);
  assert.match(html, /form-action 'none'/);
  assert.doesNotMatch(html, /script-src 'self'/);
  assert.doesNotMatch(html, /style-src 'self'/);
  assert.doesNotMatch(html, /'unsafe-inline'/);
  assert.doesNotMatch(html, /'strict-dynamic'/);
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
  for (const pattern of [/PokerBench/i, /TexasSolver/i, /shard[_ -]?filename/i, /master_example_library/i, /[A-Z]:\\/, /\/Users\//]) {
    assert.doesNotMatch(data, pattern);
  }
  assert.match(data, /"exampleId": "beginner-08-decision-pilot"/);
  assert.doesNotMatch(data, /beginner-01-decision-pilot/);
  assert.match(data, /"kind": "single-action"/);
  assert.match(data, /"actionFrequencies": \{\}/);
  assert.match(data, /"pot": 15/);
  assert.match(data, /"potProvenance": "recorded"/);
});

test('Phase E Module 08 renders the trusted pilot through ModuleRenderer with only allow-scripts', () => {
  const parsed = moduleImportV1Schema.parse(JSON.parse(readFileSync(module8Path, 'utf8')));
  const markup = renderToStaticMarkup(<ModuleRenderer module={toModuleData(parsed)} />);
  assert.match(markup, /src="\/interactive\/beginner\/module-08\/decision-pilot\/en\/index\.html"/);
  assert.match(markup, /sandbox="allow-scripts"/);
  assert.doesNotMatch(markup, /allow-same-origin/);
  assert.match(markup, /height:900px/);
  assert.match(markup, /Flop Decision Practice/);
});

test('Phase E demo mode preserves Module 01 and places replay pilot in Module 08', () => {
  const module1 = BEGINNER_SEED_MODULES.find((module) => module.id === 'beginner-01');
  const module8 = BEGINNER_SEED_MODULES.find((module) => module.id === 'beginner-08');
  assert.ok(module1);
  assert.ok(module8);

  const module1Interactives = module1.blocks.filter((block) => block.type === 'interactive-example');
  assert.equal(module1Interactives.length, 1);
  assert.equal(module1Interactives[0].exampleId, 'ex-hand-ranks-01');
  assert.equal(module1Interactives[0].title, 'Interactive Hand Evaluation Exercise');

  const module8Interactives = module8.blocks.filter((block) => block.type === 'interactive-example');
  assert.equal(module8Interactives.length, 1);
  assert.equal(module8Interactives[0].exampleId, 'beginner-08-decision-pilot');
  assert.equal(module8Interactives[0].htmlPath, '/interactive/beginner/module-08/decision-pilot/en/index.html');
  assert.equal(module8Interactives[0].title, 'Flop Decision Practice');
});
