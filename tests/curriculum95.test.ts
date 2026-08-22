import assert from 'node:assert/strict';
import test from 'node:test';
import { COURSE_IDS, COURSE_MODULE_RANGES, getCurriculumGlobalModuleNumber, parseStableModuleId } from '../src/content/model';
import { ALL_SEED_MODULES, CURRICULUM_CATALOG } from '../src/data/seed';
import { SEED_COURSES } from '../src/data/seed/courses';

const expectedTitles = new Map<number, string>([
  [1, "Texas Hold'em Fundamentals"],
  [2, 'Poker Hand Rankings & Reading Hands'],
  [3, 'Poker Language & Table Literacy'],
  [4, 'Position'],
  [8, 'Introduction to 3-Betting'],
  [12, 'Board Texture'],
  [30, 'Beginner Final Training'],
  [31, 'Range vs Range Thinking'],
  [35, 'Expected Value (EV)'],
  [53, 'Game Theory & GTO Fundamentals'],
  [70, 'Advanced Final Assessment'],
  [71, 'Tournament Fundamentals'],
  [80, 'PKO/Bounty Strategy'],
  [81, 'Cash-Game Fundamentals'],
  [88, 'Cash-Game Exploits'],
  [89, 'Live Poker Fundamentals'],
  [95, 'Live Game Selection'],
]);

test('approved curriculum contains exactly 95 globally numbered modules', () => {
  assert.equal(CURRICULUM_CATALOG.length, 95);
  assert.deepEqual(CURRICULUM_CATALOG.map((entry) => entry.globalNumber), Array.from({ length: 95 }, (_, index) => index + 1));
  for (const [number, title] of expectedTitles) {
    assert.equal(CURRICULUM_CATALOG.find((entry) => entry.globalNumber === number)?.title, title);
  }
});

test('approved track counts are 30 beginner, 40 advanced, 10 tournament, 8 cash, 7 live', () => {
  const counts = Object.fromEntries(COURSE_IDS.map((courseId) => [courseId, CURRICULUM_CATALOG.filter((entry) => entry.courseId === courseId).length]));
  assert.deepEqual(counts, { beginner: 30, advanced: 40, tournament: 10, cash: 8, live: 7 });
  for (const courseId of COURSE_IDS) assert.equal(SEED_COURSES[courseId].totalModules, counts[courseId]);
});

test('stable course-local IDs preserve progress identity while UI numbering maps to 1-95', () => {
  assert.equal(getCurriculumGlobalModuleNumber('beginner', 30), 30);
  assert.equal(getCurriculumGlobalModuleNumber('advanced', 1), 31);
  assert.equal(getCurriculumGlobalModuleNumber('advanced', 40), 70);
  assert.equal(getCurriculumGlobalModuleNumber('tournament', 1), 71);
  assert.equal(getCurriculumGlobalModuleNumber('cash', 1), 81);
  assert.equal(getCurriculumGlobalModuleNumber('live', 7), 95);
  assert.deepEqual(parseStableModuleId('advanced-40'), { courseId: 'advanced', moduleNumber: 40 });
  assert.deepEqual(parseStableModuleId('tournament-10'), { courseId: 'tournament', moduleNumber: 10 });
  assert.equal(parseStableModuleId('beginner-31'), null);
  assert.equal(parseStableModuleId('advanced-41'), null);
});

test('demo seed includes every approved module exactly once', () => {
  assert.equal(ALL_SEED_MODULES.length, 95);
  assert.equal(new Set(ALL_SEED_MODULES.map((module) => module.id)).size, 95);
  for (const courseId of COURSE_IDS) {
    const range = COURSE_MODULE_RANGES[courseId];
    const modules = ALL_SEED_MODULES.filter((module) => module.courseId === courseId);
    assert.equal(modules.length, range.max - range.min + 1);
  }
});
