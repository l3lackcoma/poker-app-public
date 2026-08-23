import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { resolve, join } from 'node:path';
const root=resolve(import.meta.dirname,'..');
test('Module 54 does not ship a TexasSolver mixed-strategy pilot',()=>{
 const module=JSON.parse(readFileSync(join(root,'content','advanced','advanced-24','en.json'),'utf8'));
 assert.equal(module.blocks.some((b:any)=>b.type==='interactive-example'),false);
 assert.match(module.blocks.map((b:any)=>b.content||'').join('\n'),/must \*\*not\*\* infer mixing percentages from PokerBench/i);
 assert.equal(existsSync(join(root,'public','interactive','advanced','module-24','mixed-strategy-pilot')),false);
});
test('runtime explains single-action alternatives conditionally instead of claiming solver support',()=>{
 const runtime=readFileSync(join(root,'public','interactive','runtime','v2','exercise-runtime.js'),'utf8');
 assert.match(runtime,/conditionalAlternativeNote/);
 assert.match(runtime,/conditional poker factors, not claims that those conditions are present/i);
 assert.match(runtime,/Alternative — not preferred here/);
});
