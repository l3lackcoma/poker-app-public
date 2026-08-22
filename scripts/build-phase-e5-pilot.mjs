import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const runtimeDir = join(root, 'public', 'interactive', 'runtime', 'v2');
const exerciseDir = join(
  root,
  'public',
  'interactive',
  'beginner',
  'module-12',
  'decision-pilot',
  'en'
);
const normalize = (value) => value.replace(/\r\n?/g, '\n');
const read = (path) => normalize(readFileSync(path, 'utf8'));
const hash = (value) => createHash('sha256').update(value).digest('base64');

const scriptFiles = [
  'terminology.js',
  'training-extensibility-contract.js',
  'public-exercise-contract.js',
  'academy-event-bridge.js',
].map((name) => join(runtimeDir, name));
scriptFiles.push(join(exerciseDir, 'example-data.js'));
scriptFiles.push(join(runtimeDir, 'exercise-runtime.js'));

const style = read(join(runtimeDir, 'styles.css'));
const script = scriptFiles.map((path) => read(path).trimEnd() + '\n').join('\n');
const csp = [
  "default-src 'none'",
  `script-src 'sha256-${hash(script)}'`,
  `style-src 'sha256-${hash(style)}'`,
  "img-src data:",
  "connect-src 'none'",
  "font-src 'none'",
  "object-src 'none'",
  "media-src 'none'",
  "frame-src 'none'",
  "child-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

const html = `<!doctype html>\n<html lang="en" dir="ltr">\n<head>\n  <meta charset="utf-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1">\n  <meta http-equiv="Content-Security-Policy" content="${csp}">\n  <title>Board Texture Decision Practice</title>\n  <style>${style}</style>\n</head>\n<body>\n  <main id="exercise-root" aria-live="polite">\n    <p class="exercise-error">This exercise could not be loaded.</p>\n  </main>\n  <script>${script}</script>\n</body>\n</html>\n`;

writeFileSync(join(exerciseDir, 'index.html'), html, 'utf8');
console.log('PHASE E.5 PILOT BUILD: PASS');
console.log(`Runtime: v2`);
console.log(`Inline JS: ${Buffer.byteLength(script)} bytes`);
console.log(`Inline CSS: ${Buffer.byteLength(style)} bytes`);
