import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
const root=resolve(import.meta.dirname,'..');
test('production package and environment contain no generative-AI SDK/API requirement',()=>{
 const pkg=readFileSync(join(root,'package.json'),'utf8');
 const env=readFileSync(join(root,'.env.example'),'utf8');
 const metadata=readFileSync(join(root,'metadata.json'),'utf8');
 assert.doesNotMatch(pkg,/@google\/genai|openai|anthropic/i);
 assert.doesNotMatch(env,/GEMINI_API_KEY|OPENAI_API_KEY|ANTHROPIC_API_KEY/i);
 assert.doesNotMatch(metadata,/GEMINI|GENERATIVE.?AI/i);
});
