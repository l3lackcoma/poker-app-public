import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ModuleRenderer } from '../src/components/module/ModuleRenderer';
import {
  ContentRepositoryError,
  buildModuleListQuery,
  contentPaths,
  createCourseReadRepository,
  type CourseContentReadSource,
  type ModuleListQuerySpec,
  type RawContentDocument,
} from '../src/services/courseReadRepository';
import type { CourseData, ModuleData, ModuleProgressRecord } from '../src/types';

const timestamp = '2026-08-21T00:00:00.000Z';

function baseModule(
  id: 'beginner-07' | 'beginner-08' | 'advanced-01',
  options: {
    courseId?: 'beginner' | 'advanced';
    languages?: Array<'en' | 'de'>;
    lifecycle?: 'draft' | 'active';
  } = {}
) {
  const courseId = options.courseId ?? (id.startsWith('advanced') ? 'advanced' : 'beginner');
  const moduleNumber = Number(id.slice(-2));
  const languages = options.languages ?? ['en', 'de'];
  const catalog = Object.fromEntries(
    languages.map((language) => [
      language,
      {
        revisionId: `${language}-published`,
        title: `${language.toUpperCase()} title ${id}`,
        description: `${language.toUpperCase()} description ${id}`,
        slug: `${id}-${language}`,
        hasInteractive: language === 'en',
      },
    ])
  );

  return {
    id,
    courseId,
    moduleNumber,
    order: moduleNumber,
    estimatedMinutes: 20,
    difficulty: courseId === 'advanced' ? 'advanced' : 'beginner',
    access: 'authenticated',
    lifecycle: options.lifecycle ?? 'active',
    publishedLanguages: languages,
    publishedCatalog: catalog,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}

function revision(language: 'en' | 'de', title = `${language.toUpperCase()} lesson`) {
  return {
    schemaVersion: 1,
    revisionNumber: 1,
    language,
    title,
    description: `${language.toUpperCase()} localized description`,
    slug: `localized-${language}`,
    tags: ['placeholder'],
    blocks: [
      {
        id: 'heading-1',
        type: 'heading',
        order: 1,
        level: 1,
        title: `${language.toUpperCase()} placeholder heading`,
      },
    ],
    checksum: `${language}-checksum`,
    createdAt: timestamp,
    createdBy: 'test-admin',
  };
}

class MemoryReadSource implements CourseContentReadSource {
  readonly documents = new Map<string, RawContentDocument>();
  readonly readPaths: string[] = [];
  readonly queries: ModuleListQuerySpec[] = [];

  set(path: string, data: unknown): void {
    const id = path.split('/').at(-1) ?? path;
    this.documents.set(path, { id, data });
  }

  async getDocument(path: string): Promise<RawContentDocument | null> {
    this.readPaths.push(path);
    return this.documents.get(path) ?? null;
  }

  async queryModuleBases(spec: ModuleListQuerySpec): Promise<RawContentDocument[]> {
    this.queries.push(structuredClone(spec));
    return [...this.documents.entries()]
      .filter(([path]) => /^modules\/[^/]+$/.test(path))
      .map(([, document]) => document)
      .filter((document) => {
        const data = document.data as Record<string, unknown>;
        return spec.filters.every((filter) => {
          const value = data[filter.fieldPath];
          if (filter.operator === 'array-contains') {
            return Array.isArray(value) && value.includes(filter.value);
          }
          if (filter.operator === 'in') {
            return Array.isArray(filter.value) && filter.value.includes(String(value));
          }
          return value === filter.value;
        });
      })
      .sort((a, b) => {
        const left = (a.data as { order: number }).order;
        const right = (b.data as { order: number }).order;
        return left - right;
      });
  }
}

function populatedSource(): MemoryReadSource {
  const source = new MemoryReadSource();
  source.set(contentPaths.module('beginner-07'), baseModule('beginner-07'));
  source.set(
    contentPaths.moduleRevision('beginner-07', 'en', 'en-published'),
    revision('en')
  );
  source.set(
    contentPaths.moduleRevision('beginner-07', 'de', 'de-published'),
    revision('de')
  );
  source.set(contentPaths.module('advanced-01'), baseModule('advanced-01'));
  return source;
}

test('student module query requests only authorized base documents', () => {
  assert.deepEqual(buildModuleListQuery('beginner', 'de'), {
    filters: [
      { fieldPath: 'courseId', operator: '==', value: 'beginner' },
      { fieldPath: 'access', operator: '==', value: 'authenticated' },
      { fieldPath: 'lifecycle', operator: '==', value: 'active' },
      { fieldPath: 'publishedLanguages', operator: 'array-contains', value: 'de' },
    ],
    orderBy: { fieldPath: 'order', direction: 'asc' },
  });
  assert.deepEqual(buildModuleListQuery('beginner', 'en', true), {
    filters: [
      { fieldPath: 'courseId', operator: '==', value: 'beginner' },
      {
        fieldPath: 'lifecycle',
        operator: 'in',
        value: ['draft', 'active', 'archived'],
      },
    ],
    orderBy: { fieldPath: 'order', direction: 'asc' },
  });
});

test('module list filters by course and language and returns summaries without blocks', async () => {
  const source = populatedSource();
  source.set(
    contentPaths.module('beginner-08'),
    baseModule('beginner-08', { languages: ['de'] })
  );
  const repository = createCourseReadRepository({ mode: 'live', source });

  const english = await repository.getModules('beginner', 'en');
  assert.deepEqual(english.map(({ id }) => id), ['beginner-07']);
  assert.ok(english.every((summary) => !('blocks' in summary)));

  const german = await repository.getModules('beginner', 'de');
  assert.deepEqual(german.map(({ id }) => id), ['beginner-07', 'beginner-08']);
  assert.ok(german.every((summary) => summary.language === 'de'));

  const advanced = await repository.getModules('advanced', 'en');
  assert.deepEqual(advanced.map(({ id }) => id), ['advanced-01']);
});

test('getModule reads only the stable base and selected published language revision', async () => {
  const source = populatedSource();
  const repository = createCourseReadRepository({ mode: 'live', source });

  const module = await repository.getModule('beginner-07', 'de');
  assert.equal(module?.id, 'beginner-07');
  assert.equal(module?.language, 'de');
  assert.equal(module?.title, 'DE lesson');
  assert.deepEqual(source.readPaths, [
    contentPaths.module('beginner-07'),
    contentPaths.moduleRevision('beginner-07', 'de', 'de-published'),
  ]);
  assert.ok(source.readPaths.every((path) => !path.includes('/en/')));
  assert.ok(source.readPaths.every((path) => !/\/translations\/de$/.test(path)));
});

test('missing Persian curriculum is unavailable and never falls back to English', async () => {
  const source = populatedSource();
  const repository = createCourseReadRepository({ mode: 'live', source });

  await assert.rejects(
    repository.getModule('beginner-07', 'fa'),
    (error: unknown) =>
      error instanceof ContentRepositoryError && error.code === 'missing-language'
  );
  assert.deepEqual(source.readPaths, [contentPaths.module('beginner-07')]);
});

test('invalid published revision data is rejected before rendering', async () => {
  const source = populatedSource();
  const invalid = revision('en') as ReturnType<typeof revision> & {
    unexpected?: string;
  };
  invalid.unexpected = 'misspelled-field';
  source.set(
    contentPaths.moduleRevision('beginner-07', 'en', 'en-published'),
    invalid
  );
  const repository = createCourseReadRepository({ mode: 'live', source });

  await assert.rejects(
    repository.getModule('beginner-07', 'en'),
    (error: unknown) =>
      error instanceof ContentRepositoryError && error.code === 'invalid-content'
  );
});

test('language switch preserves stable identity while replacing localized content', async () => {
  const source = populatedSource();
  const repository = createCourseReadRepository({ mode: 'live', source });

  const english = await repository.getModule('beginner-07', 'en');
  const german = await repository.getModule('beginner-07', 'de');
  assert.equal(english?.id, german?.id);
  assert.equal(english?.courseId, german?.courseId);
  assert.notEqual(english?.title, german?.title);
});

test('published revision converts to an existing ModuleRenderer-compatible module', async () => {
  const source = populatedSource();
  const repository = createCourseReadRepository({ mode: 'live', source });
  const module = await repository.getModule('beginner-07', 'en');
  assert.ok(module);

  const markup = renderToStaticMarkup(<ModuleRenderer module={module} />);
  assert.match(markup, /EN placeholder heading/);
});

test('student listing excludes drafts while admin reads the selected draft revision', async () => {
  const source = new MemoryReadSource();
  source.set(
    contentPaths.module('beginner-08'),
    baseModule('beginner-08', { languages: [], lifecycle: 'draft' })
  );
  source.set(contentPaths.moduleTranslation('beginner-08', 'en'), {
    moduleId: 'beginner-08',
    language: 'en',
    draftRevisionId: 'en-draft',
    publishedRevisionId: null,
    nextRevisionNumber: 2,
    hasUnpublishedChanges: true,
    updatedAt: timestamp,
    updatedBy: 'test-admin',
  });
  source.set(
    contentPaths.moduleRevision('beginner-08', 'en', 'en-draft'),
    revision('en', 'Draft lesson')
  );
  const repository = createCourseReadRepository({ mode: 'live', source });

  assert.deepEqual(await repository.getModules('beginner', 'en'), []);
  await assert.rejects(
    repository.getModule('beginner-08', 'en'),
    (error: unknown) =>
      error instanceof ContentRepositoryError && error.code === 'missing-language'
  );
  const adminSummaries = await repository.getModules('beginner', 'en', {
    includeDrafts: true,
  });
  assert.equal(adminSummaries[0]?.translationStatus, 'missing');

  const draft = await repository.getModule('beginner-08', 'en', {
    includeDrafts: true,
  });
  assert.equal(draft?.title, 'Draft lesson');
  assert.equal(draft?.published, false);
});

test('course reads resolve only the requested translation and omit missing languages', async () => {
  const source = new MemoryReadSource();
  source.set(contentPaths.course('beginner'), {
    id: 'beginner',
    access: 'authenticated',
    lifecycle: 'active',
    publishedLanguages: ['en', 'de'],
    totalModules: 18,
    level: 'Beginner',
    estimatedHours: 12,
    iconName: 'spade',
    color: 'emerald',
    createdAt: timestamp,
    updatedAt: timestamp,
  });
  source.set(contentPaths.courseTranslation('beginner', 'en'), {
    language: 'en',
    title: 'English course',
    description: 'English description',
    badge: 'Beginner',
    prerequisites: [],
    published: true,
    revision: 1,
    updatedAt: timestamp,
    updatedBy: 'test-admin',
  });
  source.set(contentPaths.courseTranslation('beginner', 'de'), {
    language: 'de',
    title: 'Deutscher Kurs',
    description: 'Deutsche Beschreibung',
    badge: 'Anfänger',
    prerequisites: [],
    published: true,
    revision: 1,
    updatedAt: timestamp,
    updatedBy: 'test-admin',
  });
  const repository = createCourseReadRepository({ mode: 'live', source });

  assert.equal((await repository.getCourse('beginner', 'de'))?.title, 'Deutscher Kurs');
  assert.deepEqual(Object.keys(await repository.getCourses('de')), ['beginner']);
  assert.equal(await repository.getCourse('beginner', 'fr'), null);
});

test('existing progress identity remains language-independent', () => {
  const progress: ModuleProgressRecord = {
    moduleId: 'beginner-07',
    courseId: 'beginner',
    status: 'in_progress',
    percentage: 25,
    startedAt: timestamp,
    lastVisitedAt: timestamp,
    updatedAt: timestamp,
  };
  assert.equal(progress.moduleId, 'beginner-07');
  assert.ok(!('language' in progress));
});

test('explicit demo mode works without a Firestore source and never returns blocks in lists', async () => {
  const demoModule: ModuleData = {
    id: 'beginner-07',
    courseId: 'beginner',
    moduleNumber: 7,
    order: 7,
    title: 'Demo title',
    description: 'Demo description',
    estimatedMinutes: 15,
    difficulty: 'beginner',
    access: 'authenticated',
    published: true,
    blocks: [
      { id: 'demo-heading', type: 'heading', order: 1, level: 1, title: 'Demo heading' },
    ],
  };
  const demoCourses: Record<string, CourseData> = {
    beginner: {
      id: 'beginner',
      title: 'Demo course',
      description: 'Demo description',
      totalModules: 18,
      level: 'Beginner',
      estimatedHours: 10,
      badge: 'Demo',
      iconName: 'spade',
      color: 'emerald',
      published: true,
    },
  };
  const repository = createCourseReadRepository({
    mode: 'demo',
    demoCourses,
    demoModules: [demoModule],
  });

  const summaries = await repository.getModules('beginner', 'en');
  assert.equal(summaries.length, 1);
  assert.ok(!('blocks' in summaries[0]));
  assert.equal((await repository.getModule('beginner-07', 'en'))?.blocks.length, 1);
  assert.equal(await repository.getCourse('beginner', 'de'), null);
});

test('unavailable live content never silently falls back to supplied demo modules', async () => {
  const repository = createCourseReadRepository({
    mode: 'unavailable',
    demoModules: [
      {
        id: 'beginner-07',
        courseId: 'beginner',
        moduleNumber: 7,
        order: 7,
        title: 'Must not be returned',
        description: 'Must not be returned',
        estimatedMinutes: 15,
        difficulty: 'beginner',
        published: true,
        blocks: [
          { id: 'heading', type: 'heading', order: 1, level: 1, title: 'Hidden' },
        ],
      },
    ],
  });

  await assert.rejects(
    repository.getModules('beginner', 'en'),
    (error: unknown) =>
      error instanceof ContentRepositoryError && error.code === 'content-unavailable'
  );
});

test('live reads reject pre-migration module documents with embedded blocks', async () => {
  const source = new MemoryReadSource();
  source.set(contentPaths.module('beginner-07'), {
    id: 'beginner-07',
    courseId: 'beginner',
    moduleNumber: 7,
    order: 7,
    title: 'Legacy lesson',
    description: 'Must not bypass immutable revisions',
    estimatedMinutes: 15,
    difficulty: 'beginner',
    access: 'authenticated',
    published: true,
    blocks: [
      { id: 'legacy-heading', type: 'heading', order: 1, level: 1, title: 'Legacy' },
    ],
  });
  const repository = createCourseReadRepository({ mode: 'live', source });

  await assert.rejects(
    repository.getModule('beginner-07', 'en'),
    (error: unknown) =>
      error instanceof ContentRepositoryError && error.code === 'invalid-content'
  );
  assert.deepEqual(source.readPaths, [contentPaths.module('beginner-07')]);
});

test('Firestore rules bind student revision reads to publishedRevisionId and keep descriptors admin-only', () => {
  const rules = readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8');
  assert.match(rules, /translations\/\{language\}[\s\S]*allow read, write: if isAdmin\(\)/);
  assert.match(rules, /publishedRevisionId[\s\S]*== revisionId/);
  assert.match(rules, /isCurrentlyPublishedRevision/);
  assert.match(rules, /allow create: if isAdmin\(\);[\s\S]*allow update, delete: if false/);
  assert.match(rules, /match \/users\/\{userId\}[\s\S]*match \/progress\/\{moduleId\}/);
  const moduleRules = rules.slice(
    rules.indexOf('// Language-neutral module identity/catalog'),
    rules.indexOf('// Settings are part of the signed-in curriculum experience.')
  );
  assert.doesNotMatch(moduleRules, /Legacy|isLegacyPublishedCourse/);
});
