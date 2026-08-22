import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import test from 'node:test';
import {
  DEFAULT_TRAINING_APPEARANCE,
  parseTrustedTrainingAppearanceEvent,
  sanitizeTrainingAppearance,
} from '../src/components/interactive/trainingAppearance';

const root = resolve(import.meta.dirname, '..');
const runtimeDir = join(root, 'public', 'interactive', 'runtime', 'v2');
const exerciseDir = join(root, 'public', 'interactive', 'beginner', 'module-12', 'decision-pilot', 'en');
const read = (path: string) => readFileSync(path, 'utf8').replace(/\r\n?/g, '\n');

test('training appearance sanitizer accepts only the supported visual options', () => {
  assert.deepEqual(
    sanitizeTrainingAppearance({
      cardFace: 'classic',
      cardBack: 'royal',
      cardScale: 'large',
      fourColorDeck: true,
      feltTheme: 'burgundy',
      orientation: 'fixed',
      reducedMotion: true,
    }),
    {
      cardFace: 'classic',
      cardBack: 'royal',
      cardScale: 'large',
      fourColorDeck: true,
      feltTheme: 'burgundy',
      orientation: 'fixed',
      reducedMotion: true,
    }
  );
  assert.deepEqual(
    sanitizeTrainingAppearance({ cardFace: 'remote-script', feltTheme: '<style>' }),
    DEFAULT_TRAINING_APPEARANCE
  );
});

test('appearance messages are bound to the exact opaque-origin iframe and reject extra fields', () => {
  const source = {} as MessageEventSource;
  const base = {
    source,
    origin: 'null',
    data: {
      source: 'poker-interactive-example',
      type: 'APPEARANCE_UPDATED',
      preferences: DEFAULT_TRAINING_APPEARANCE,
    },
  };
  assert.deepEqual(parseTrustedTrainingAppearanceEvent(base, source), DEFAULT_TRAINING_APPEARANCE);
  assert.equal(parseTrustedTrainingAppearanceEvent({ ...base, origin: 'https://example.com' }, source), null);
  assert.equal(parseTrustedTrainingAppearanceEvent(base, {} as MessageEventSource), null);
  assert.equal(
    parseTrustedTrainingAppearanceEvent(
      {
        ...base,
        data: {
          ...base.data,
          preferences: { ...DEFAULT_TRAINING_APPEARANCE, moduleId: 'beginner-12' },
        },
      },
      source
    ),
    null
  );
});

test('runtime v2 preserves poker-size card ratio and theme hooks', () => {
  const css = read(join(runtimeDir, 'styles.css'));
  assert.match(css, /aspect-ratio:2\.5\/3\.5/);
  assert.match(css, /data-card-face="jumbo"|data-card-face="classic"/);
  assert.match(css, /data-card-back="diamond"/);
  assert.match(css, /data-felt-theme="midnight"/);
  assert.match(css, /data-four-color="true"/);
});

test('runtime v2 has replay history, keyboard navigation, speed controls, and one-hand navigation suppression', () => {
  const runtime = read(join(runtimeDir, 'exercise-runtime.js'));
  assert.match(runtime, /Action history/);
  assert.match(runtime, /ArrowLeft/);
  assert.match(runtime, /ArrowRight/);
  assert.match(runtime, /Space/);
  assert.match(runtime, /playbackSpeed/);
  assert.match(runtime, /exercise\.hands\.length<=1\)navigation\.hidden=true/);
});

test('coaching output distinguishes strategic evidence, display assumptions, and unavailable solver frequencies', () => {
  const runtime = read(join(runtimeDir, 'exercise-runtime.js'));
  assert.match(runtime, /Display-only assumptions/);
  assert.match(runtime, /these are not used as strategic evidence/);
  assert.match(runtime, /no action-frequency distribution is available/i);
  assert.match(runtime, /Do not interpret it as “100%.”/);
  assert.match(runtime, /Board Texture/);
  assert.match(runtime, /Why Not the Alternatives\?/);
});

test('Phase E.5 pilot data carries the evidence model without fabricating mixed strategy', () => {
  const data = read(join(exerciseDir, 'example-data.js'));
  assert.match(data, /"runtimeVersion": "v2"/);
  assert.match(data, /"heroHandClass": "set"/);
  assert.match(data, /"board-texture"/);
  assert.match(data, /"kind": "solver-derived"/);
  assert.match(data, /"featureId": "solver-action-frequencies"/);
  assert.match(data, /"kind": "unknown"/);
  assert.match(data, /"kind": "single-action"/);
  assert.match(data, /"actionFrequencies": \{\}/);
});

test('opaque-origin self-contained v2 bundle matches canonical runtime bytes and CSP hashes', () => {
  const html = read(join(exerciseDir, 'index.html'));
  const styleMatch = html.match(/<style>([\s\S]*?)<\/style>/);
  const scriptMatch = html.match(/<script>([\s\S]*?)<\/script>/);
  assert.ok(styleMatch && scriptMatch);
  const styleHash = createHash('sha256').update(styleMatch[1]).digest('base64');
  const scriptHash = createHash('sha256').update(scriptMatch[1]).digest('base64');
  assert.ok(html.includes(`style-src 'sha256-${styleHash}'`));
  assert.ok(html.includes(`script-src 'sha256-${scriptHash}'`));
  assert.match(html, /connect-src 'none'/);
  assert.doesNotMatch(html, /https?:\/\//i);
});


test('appearance toggles merge against current state so four-color and reduced-motion can stay enabled together', () => {
  const runtime = read(join(runtimeDir, 'exercise-runtime.js'));
  assert.match(runtime, /onChange\(\{\[key\]:input\.checked\}\)/);
  assert.match(runtime, /sanitizeAppearance\(\{\.\.\.preferences,\.\.\.patch\}\)/);
  assert.doesNotMatch(runtime, /onChange\(\{\.\.\.preferences,\[key\]:input\.checked\}\)/);
});

test('player actions are called out at the acting seat and committed chips stay on the felt', () => {
  const runtime = read(join(runtimeDir, 'exercise-runtime.js'));
  const css = read(join(runtimeDir, 'styles.css'));
  assert.match(runtime, /player-action-bubble/);
  assert.match(runtime, /actionBubbleText/);
  assert.match(runtime, /actionContribution/);
  assert.match(runtime, /chip-stack-visual/);
  assert.match(runtime, /chip-move-label/);
  assert.match(css, /bet-slot-0/);
  assert.match(css, /bet-slot-8/);
  assert.match(css, /@keyframes chip-arrive/);
});

test('once Hero decision has been reached the question remains available during replay review', () => {
  const runtime = read(join(runtimeDir, 'exercise-runtime.js'));
  assert.match(runtime, /decisionSeen=new Set/);
  assert.match(runtime, /decisionSeen\.add\(hand\.handId\)/);
  assert.match(runtime, /questionAvailable=reached\|\|decisionSeen\.has\(hand\.handId\)\|\|answered\.has\(hand\.handId\)/);
});


test('chip movement animates exactly once per forward replay transition, including the final raise', () => {
  const runtime = read(join(runtimeDir, 'exercise-runtime.js'));
  assert.match(runtime, /shouldAnimateCurrentAction=false/);
  assert.match(runtime, /shouldAnimateCurrentAction=nextIndex>replayIndex/);
  assert.match(runtime, /animateChips=animateCurrentAction&&justActed/);
  assert.match(runtime, /shouldAnimateCurrentAction=false;/);
  assert.match(runtime, /if\(atDecision\(\)\)\{stopPlayback\(\);return\}setReplayIndex\(replayIndex\+1\)/);
  assert.doesNotMatch(runtime, /if\(atDecision\(\)\)\{stopPlayback\(\);render\(\);return\}/);
});
