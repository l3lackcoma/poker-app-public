import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { resolve, join } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const read = (path) => readFileSync(path, 'utf8');
const catalog = JSON.parse(read(join(root, 'content', 'curriculum-catalog-v1.json')));

const expectedTitles = [
  "Texas Hold'em Fundamentals",
  "Poker Hand Rankings & Reading Hands",
  "Poker Language & Table Literacy",
  "Position",
  "Starting Hands",
  "Opening Ranges",
  "Preflop Decision Making",
  "Introduction to 3-Betting",
  "Playing the Blinds",
  "Reading the Flop",
  "Draws & Outs",
  "Board Texture",
  "Turn & River Fundamentals",
  "Poker Probability",
  "Equity",
  "Pot Odds",
  "Implied Odds & Fold Equity",
  "Why We Bet",
  "Bet Sizing",
  "Continuation Betting",
  "Playing as the Caller",
  "Playing Made Hands",
  "Playing Draws",
  "Turn Strategy",
  "River Strategy",
  "Introduction to Hand Reading",
  "Player Types & Basic Exploits",
  "Bankroll & Variance",
  "Tilt & Decision Quality",
  "Beginner Final Training",
  "Range vs Range Thinking",
  "Range Shapes",
  "Poker Combinatorics",
  "Advanced Preflop Ranges",
  "Expected Value (EV)",
  "Equity Realization",
  "Stack-to-Pot Ratio (SPR)",
  "Advanced Board Taxonomy",
  "Range Advantage",
  "Nut Advantage",
  "Board Coverage",
  "Advanced Flop Strategy",
  "Advanced C-Betting",
  "Check-Raising",
  "Advanced Turn Strategy",
  "Advanced River Strategy",
  "Overbetting",
  "Block Betting",
  "Blockers",
  "Unblockers & Bluff Selection",
  "Advanced Hand Reading",
  "Range Reconstruction",
  "Game Theory & GTO Fundamentals",
  "Frequencies & Mixed Strategies",
  "Bluff-to-Value Ratios",
  "Minimum Defense Frequency",
  "Understanding Solver Output",
  "Solver Study Method",
  "GTO vs Exploitative Strategy",
  "Population Exploits",
  "Exploiting Player Types",
  "Advanced Value Betting",
  "Advanced Bluffing",
  "Advanced Multiway Strategy",
  "Advanced Player Profiling",
  "Professional Mental Game",
  "Professional Hand Review",
  "Leak Detection",
  "Building a Poker Study System",
  "Advanced Final Assessment",
  "Tournament Fundamentals",
  "Stack-Depth Strategy",
  "Short-Stack Poker",
  "Push/Fold Strategy",
  "Rejamming",
  "Bubble Strategy",
  "ICM Fundamentals",
  "Risk Premium",
  "Final-Table Strategy",
  "PKO/Bounty Strategy",
  "Cash-Game Fundamentals",
  "Rake & Game Selection",
  "100 BB Strategy",
  "Deep-Stack Strategy",
  "Single-Raised Pots",
  "3-Bet Pots",
  "4-Bet Pots",
  "Cash-Game Exploits",
  "Live Poker Fundamentals",
  "Live Table Procedures",
  "Live Player Profiling",
  "Physical & Timing Tells",
  "Table Dynamics",
  "Live Exploitation",
  "Live Game Selection"
];

const expectedTracks = [
  ['beginner', 1, 30, 30],
  ['advanced', 31, 70, 40],
  ['tournament', 71, 80, 10],
  ['cash', 81, 88, 8],
  ['live', 89, 95, 7],
];

assert.equal(catalog.schemaVersion, 1);
assert.equal(catalog.totalModules, 95);
assert.equal(catalog.modules.length, 95);
assert.deepEqual(catalog.modules.map((module) => module.globalNumber), Array.from({ length: 95 }, (_, index) => index + 1));
assert.deepEqual(catalog.modules.map((module) => module.title), expectedTitles);

for (const [courseId, start, end, count] of expectedTracks) {
  const modules = catalog.modules.filter((module) => module.courseId === courseId);
  assert.equal(modules.length, count, `${courseId} count`);
  assert.equal(modules[0].globalNumber, start, `${courseId} first global number`);
  assert.equal(modules.at(-1).globalNumber, end, `${courseId} last global number`);
  assert.deepEqual(modules.map((module) => module.moduleNumber), Array.from({ length: count }, (_, index) => index + 1));
}

for (const module of catalog.modules.filter((module) => module.globalNumber <= 70)) {
  assert.ok(Array.isArray(module.topics) && module.topics.length > 0, `core module ${module.globalNumber} must preserve its approved topic/assessment list`);
}
for (const module of catalog.modules.filter((module) => module.globalNumber > 70)) {
  assert.deepEqual(module.topics, [], `specialization module ${module.globalNumber} must not invent per-module topics that were not assigned by the source`);
}

const model = read(join(root, 'src', 'content', 'model.ts'));
for (const literal of [
  "['beginner', 'advanced', 'tournament', 'cash', 'live']",
  'beginner: { min: 1, max: 30 }',
  'advanced: { min: 1, max: 40 }',
  'tournament: { min: 1, max: 10 }',
  'cash: { min: 1, max: 8 }',
  'live: { min: 1, max: 7 }',
  'advanced: 30',
  'tournament: 70',
  'cash: 80',
  'live: 88',
]) assert.ok(model.includes(literal), `model missing ${literal}`);

const phaseE = JSON.parse(read(join(root, 'content', 'beginner', 'beginner-12', 'en.json')));
assert.equal(phaseE.title, 'Board Texture');
const phaseEBlock = phaseE.blocks.find((block) => block.type === 'interactive-example');
assert.equal(phaseEBlock?.exampleId, 'beginner-12-decision-pilot');
assert.equal(phaseEBlock?.htmlPath, '/interactive/beginner/module-12/decision-pilot/en/index.html');

const fundamentals = JSON.parse(read(join(root, 'content', 'beginner', 'beginner-01', 'en.json')));
assert.equal(fundamentals.title, "Texas Hold'em Fundamentals");
assert.equal(fundamentals.blocks.filter((block) => block.type === 'interactive-example').length, 0);

const handRanks = JSON.parse(read(join(root, 'content', 'beginner', 'beginner-02', 'en.json')));
assert.equal(handRanks.title, 'Poker Hand Rankings & Reading Hands');
assert.ok(handRanks.blocks.some((block) => block.htmlPath === '/interactive/beginner/module-02/hand-rankings/index.html'));

const threeBet = JSON.parse(read(join(root, 'content', 'beginner', 'beginner-08', 'en.json')));
assert.equal(threeBet.title, 'Introduction to 3-Betting');
assert.equal(threeBet.blocks.filter((block) => block.type === 'interactive-example').length, 0);

for (const path of [
  'public/interactive/beginner/module-02/hand-rankings/index.html',
  'public/interactive/beginner/module-04/position-decision/index.html',
  'public/interactive/beginner/module-12/decision-pilot/en/index.html',
  'public/interactive/beginner/module-12/decision-pilot/en/example-data.js',
]) assert.ok(existsSync(join(root, path)), `missing ${path}`);

const progressService = read(join(root, 'src', 'services', 'progressService.ts'));
assert.ok(progressService.includes('parseStableModuleId(moduleId)'), 'progress course inference must support every curriculum track');
assert.ok(!progressService.includes("moduleId.startsWith('advanced') ? 'advanced' : 'beginner'"), 'two-course progress inference must be removed');

console.log('CURRICULUM 95 VERIFICATION: PASS');
console.log('Beginner: 30 | Advanced: 40 | Tournament: 10 | Cash: 8 | Live: 7');
console.log('Global curriculum numbering: 01-95');
console.log('Stable progress IDs remain course-local and language-independent.');
console.log('Phase E pilot placement: Module 12 — Board Texture');
