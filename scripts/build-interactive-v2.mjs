import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const normalize = (value) => value.replace(/\r\n?/g, '\n');
const read = (path) => normalize(readFileSync(path, 'utf8'));
const hash = (value) => createHash('sha256').update(value).digest('base64');

export function buildInteractiveV2({ root = resolve(import.meta.dirname, '..'), exerciseDir, title, language = 'en', direction = 'ltr' }) {
  const runtimeDir = join(root, 'public', 'interactive', 'runtime', 'v2');
  const scripts = [
    'terminology.js',
    'training-extensibility-contract.js',
    'public-exercise-contract.js',
    'academy-event-bridge.js',
  ].map((name) => join(runtimeDir, name));
  scripts.push(join(exerciseDir, 'example-data.js'));
  scripts.push(join(runtimeDir, 'exercise-runtime.js'));

  const style = read(join(runtimeDir, 'styles.css'));
  const script = scripts.map((path) => read(path).trimEnd() + '\n').join('\n');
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

  const html = `<!doctype html>\n<html lang="${language}" dir="${direction}">\n<head>\n  <meta charset="utf-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1">\n  <meta http-equiv="Content-Security-Policy" content="${csp}">\n  <title>${title}</title>\n  <style>${style}</style>\n</head>\n<body>\n  <main id="exercise-root" aria-live="polite">\n    <p class="exercise-error">This exercise could not be loaded.</p>\n  </main>\n  <script>${script}</script>\n</body>\n</html>\n`;
  writeFileSync(join(exerciseDir, 'index.html'), html, 'utf8');
  return { runtimeVersion: 'v2', scriptBytes: Buffer.byteLength(script), styleBytes: Buffer.byteLength(style) };
}
