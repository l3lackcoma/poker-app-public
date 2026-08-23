import type { ContentBlock, CourseId, ModuleData } from '../../types';
import { formatStableModuleId } from '../../content/model';
import type { CurriculumCatalogEntry } from './curriculumCatalog';

const titleToSlug = (title: string) =>
  title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

const tagsFromEntry = (entry: CurriculumCatalogEntry): string[] => {
  const tags = [entry.phase.replace(/^Phase \d+ — /, '')];
  for (const topic of entry.topics.slice(0, 4)) {
    if (!tags.some((tag) => tag.toLocaleLowerCase() === topic.toLocaleLowerCase())) tags.push(topic);
  }
  return tags.slice(0, 5);
};

function outlineBlocks(entry: CurriculumCatalogEntry): ContentBlock[] {
  const global = String(entry.globalNumber).padStart(2, '0');
  const topicText = entry.topics.length
    ? entry.topics.map((topic) => `- ${topic}`).join('\n')
    : '- Detailed lesson content will be allocated during module-by-module production from the approved specialization track subjects.';

  return [
    {
      id: `outline-${global}-heading`,
      type: 'heading',
      level: 1,
      title: entry.title,
      subtitle: `Module ${global} of 95 • ${entry.phase}`,
      order: 1,
    },
    {
      id: `outline-${global}-topics`,
      type: 'text',
      content: `### Approved curriculum scope\n${topicText}\n\nThis demo outline reflects the approved curriculum map. Final teaching copy, worked examples, drills, assessments, and visuals are produced module by module.`,
      order: 2,
    },
    {
      id: `outline-${global}-summary`,
      type: 'summary',
      title: 'Production target',
      bullets: [
        'Teach the concept progressively using only prerequisites already introduced.',
        'Use practical poker decisions and interactive exercises when they materially improve learning.',
        'Explain why an action is strategically sound instead of presenting an answer without reasoning.',
      ],
      order: 3,
    },
  ];
}

function moduleDescription(entry: CurriculumCatalogEntry): string {
  if (!entry.topics.length) {
    return `${entry.title}, part of the approved ${entry.phase} track. Detailed lesson allocation will be completed during sequential module production.`;
  }
  const listed = entry.topics.slice(0, 6).join(', ');
  return `Covers ${listed}${entry.topics.length > 6 ? ', and related applications' : ''}.`;
}

function specialBlocks(entry: CurriculumCatalogEntry): ContentBlock[] | null {
  if (entry.globalNumber === 2) {
    return [
      ...outlineBlocks(entry).slice(0, 2),
      {
        id: 'beginner-02-hand-rankings',
        type: 'interactive-example',
        exampleId: 'ex-hand-ranks-01',
        htmlPath: '/interactive/beginner/module-02/hand-rankings/index.html',
        title: 'Interactive Hand Evaluation Exercise',
        description: 'Practice identifying the winning five-card showdown after learning the ranking hierarchy and best-five-card rule.',
        question: 'Which hand wins at showdown between Player A and Player B?',
        height: 620,
        order: 3,
      },
      { ...outlineBlocks(entry)[2], order: 4 },
    ];
  }

  if (entry.globalNumber === 4) {
    return [
      ...outlineBlocks(entry).slice(0, 2),
      {
        id: 'beginner-04-position-decision',
        type: 'interactive-example',
        exampleId: 'ex-btn-decision-01',
        htmlPath: '/interactive/beginner/module-04/position-decision/index.html',
        title: 'Position Decision Simulator',
        description: 'Apply table-position concepts after learning UTG, HJ, CO, BTN, SB, BB, and in-position versus out-of-position play.',
        height: 620,
        order: 3,
      },
      { ...outlineBlocks(entry)[2], order: 4 },
    ];
  }

  if (entry.globalNumber === 12) {
    return [
      ...outlineBlocks(entry).slice(0, 2),
      {
        id: 'interactive-06-board-texture-pilot',
        type: 'interactive-example',
        exampleId: 'beginner-12-decision-pilot',
        htmlPath: '/interactive/beginner/module-12/decision-pilot/en/index.html',
        title: 'Board Texture Decision Practice',
        description: 'Replay a monotone flop, reach Hero’s decision, and connect hand strength, draws, and board texture to the action.',
        height: 900,
        order: 3,
      },
      { ...outlineBlocks(entry)[2], order: 4 },
    ];
  }

  if (entry.globalNumber === 54) {
    return [
      ...outlineBlocks(entry).slice(0, 2),
      {
        id: 'interactive-03-mixed-strategy-pilot',
        type: 'interactive-example',
        exampleId: 'advanced-24-mixed-strategy-pilot',
        htmlPath: '/interactive/advanced/module-24/mixed-strategy-pilot/en/index.html',
        title: 'Mixed-Strategy Decision Practice',
        description: 'Choose an action first, then compare your choice with a genuine recorded solver mix. Multiple actions may be strategically supported.',
        height: 980,
        order: 3,
      },
      { ...outlineBlocks(entry)[2], order: 4 },
    ];
  }

  return null;
}

export function createSeedModule(entry: CurriculumCatalogEntry): ModuleData {
  const blocks = specialBlocks(entry) ?? outlineBlocks(entry);
  const difficulty = entry.courseId === 'beginner' ? 'beginner' : 'advanced';
  return {
    id: formatStableModuleId(entry.courseId, entry.moduleNumber),
    courseId: entry.courseId,
    moduleNumber: entry.moduleNumber,
    slug: titleToSlug(entry.title),
    title: entry.title,
    description: moduleDescription(entry),
    estimatedMinutes: 20,
    published: true,
    order: entry.moduleNumber,
    difficulty,
    access: 'authenticated',
    tags: tagsFromEntry(entry),
    blocks,
  };
}

export function modulesForCourse(entries: readonly CurriculumCatalogEntry[], courseId: CourseId): ModuleData[] {
  return entries.filter((entry) => entry.courseId === courseId).map(createSeedModule);
}
