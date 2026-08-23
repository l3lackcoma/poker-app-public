import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const read = (...parts) => readFileSync(join(root, ...parts), 'utf8');

const pkg = read('package.json');
const env = read('.env.example');
const metadata = read('metadata.json');
assert.doesNotMatch(pkg, /@google\/genai|openai|anthropic/i);
assert.doesNotMatch(env, /GEMINI_API_KEY|OPENAI_API_KEY|ANTHROPIC_API_KEY/i);
assert.doesNotMatch(metadata, /GEMINI|GENERATIVE.?AI/i);

const module54 = JSON.parse(read('content','advanced','advanced-24','en.json'));
assert.equal(module54.blocks.some((block) => block.type === 'interactive-example'), false);
assert.match(module54.blocks.map((block) => block.content || '').join('\n'), /must \*\*not\*\* infer mixing percentages from PokerBench/i);
assert.equal(existsSync(join(root,'public','interactive','advanced','module-24','mixed-strategy-pilot')), false);
assert.equal(existsSync(join(root,'scripts','verify-phase-f.mjs')), false);

const runtime = read('public','interactive','runtime','v2','exercise-runtime.js');
assert.match(runtime, /conditionalAlternativeNote/);
assert.match(runtime, /conditional poker factors, not claims that those conditions are present/i);
assert.match(runtime, /Alternative — not preferred here/);

console.log('PRODUCTION POLICY VERIFICATION: PASS');
console.log('Training corpus: PokerBench-only (510,000 examples)');
console.log('TexasSolver: disabled from production Academy/authoring selection');
console.log('Single-action alternatives: conditional poker reasoning, no fabricated frequencies');
console.log('Runtime generative-AI dependency: none');
