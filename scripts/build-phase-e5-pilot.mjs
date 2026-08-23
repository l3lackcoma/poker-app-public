import { join, resolve } from 'node:path';
import { buildInteractiveV2 } from './build-interactive-v2.mjs';
const root = resolve(import.meta.dirname, '..');
const exerciseDir = join(root, 'public', 'interactive', 'beginner', 'module-12', 'decision-pilot', 'en');
const result = buildInteractiveV2({ root, exerciseDir, title: 'Board Texture Decision Practice' });
console.log('PHASE E.5 PILOT BUILD: PASS');
console.log(`Runtime: ${result.runtimeVersion}`);
console.log(`Inline JS: ${result.scriptBytes} bytes`);
console.log(`Inline CSS: ${result.styleBytes} bytes`);
