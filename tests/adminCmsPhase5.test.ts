import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  adminEditorFingerprint,
  createEditorBlock,
  deleteEditorBlock,
  hasUnsavedAdminChanges,
  infographicDataTextFromBlocks,
  materializeInfographicData,
  moveEditorBlock,
  previewModuleFromEditor,
  updateEditorBlock,
} from '../src/admin/curriculumEditorState';
import { LANGUAGE_REGISTRY } from '../src/content/languages';
import type { CourseId } from '../src/types';
import { computeLocalizedRevisionChecksum } from '../src/content/import/checksum';
import type { ContentBlock, ModuleImportV1 } from '../src/content/schemas';
import {
  AdminCmsError,
  adminBaseFingerprint,
  adminContentPaths,
  computeAdminRevisionChecksum,
  createAdminCurriculumService,
  emptyAdminLocalizedContent,
  getAdminTranslationStatus,
  type AdminBaseMetadata,
  type AdminCurriculumStore,
  type AdminCurriculumTransaction,
  type AdminLocalizedContent,
  type AdminStoredDocument,
} from '../src/services/adminCurriculumService';

const NOW = { seconds: 1, nanoseconds: 0 };

function clone<T>(value: T): T {
  return structuredClone(value);
}

class MemoryAdminStore implements AdminCurriculumStore {
  documents = new Map<string, unknown>();
  writes: Array<{ operation: string; path: string }> = [];
  failTransaction = false;
  beforeTransaction?: () => void;

  seed(documentPath: string, data: unknown): void {
    this.documents.set(documentPath, clone(data));
  }

  read<T>(documentPath: string): T | undefined {
    const value = this.documents.get(documentPath);
    return value === undefined ? undefined : clone(value as T);
  }

  private snapshot(documentPath: string, documents = this.documents): AdminStoredDocument {
    return {
      id: documentPath.split('/').at(-1) ?? documentPath,
      exists: documents.has(documentPath),
      data: documents.has(documentPath) ? clone(documents.get(documentPath)) : null,
    };
  }

  async listModuleBases(courseId: CourseId) {
    return [...this.documents.entries()]
      .filter(([documentPath, data]) =>
        /^modules\/[^/]+$/.test(documentPath) &&
        (data as { courseId?: unknown }).courseId === courseId
      )
      .map(([documentPath]) => this.snapshot(documentPath));
  }

  async getDocument(documentPath: string) {
    return this.snapshot(documentPath);
  }

  async runTransaction<T>(callback: (transaction: AdminCurriculumTransaction) => Promise<T>) {
    this.beforeTransaction?.();
    this.beforeTransaction = undefined;
    if (this.failTransaction) throw new Error('simulated Firestore failure');
    const staged = new Map([...this.documents].map(([key, value]) => [key, clone(value)]));
    const stagedWrites: MemoryAdminStore['writes'] = [];
    const transaction: AdminCurriculumTransaction = {
      get: async (documentPath) => this.snapshot(documentPath, staged),
      create: (documentPath, data) => {
        if (staged.has(documentPath)) throw new Error('document exists');
        staged.set(documentPath, clone(data));
        stagedWrites.push({ operation: 'create', path: documentPath });
      },
      set: (documentPath, data) => {
        staged.set(documentPath, clone(data));
        stagedWrites.push({ operation: 'set', path: documentPath });
      },
      update: (documentPath, data) => {
        const current = staged.get(documentPath);
        if (!current || typeof current !== 'object') throw new Error('document missing');
        staged.set(documentPath, { ...(current as object), ...clone(data) });
        stagedWrites.push({ operation: 'update', path: documentPath });
      },
    };
    const result = await callback(transaction);
    this.documents = staged;
    this.writes.push(...stagedWrites);
    return result;
  }

  now(): { seconds: number; nanoseconds: number } {
    return NOW;
  }
}

function baseDocument(languages: Array<'en' | 'de'> = [], catalog = {}) {
  return {
    id: 'beginner-01', courseId: 'beginner', moduleNumber: 1, order: 1,
    estimatedMinutes: 15, difficulty: 'beginner', access: 'authenticated',
    lifecycle: languages.length ? 'active' : 'draft', publishedLanguages: languages,
    publishedCatalog: catalog, createdAt: NOW, updatedAt: NOW,
  };
}

function localized(language: 'en' | 'de', title = `${language.toUpperCase()} lesson`): AdminLocalizedContent {
  return {
    title, description: `${language} description`, slug: `${language}-lesson`,
    tags: [language], blocks: [{ id: `${language}-text`, type: 'text', order: 1, content: `${language} content` }],
  };
}

async function revision(language: 'en' | 'de', number: number, title?: string) {
  const content = localized(language, title);
  return {
    schemaVersion: 1, revisionNumber: number, language, ...content,
    checksum: await computeAdminRevisionChecksum(language, content),
    createdAt: NOW, createdBy: 'test-admin', importBatchId: null,
  };
}

function descriptor(
  language: 'en' | 'de',
  options: { draft?: string | null; published?: string | null; next?: number; checksum?: string | null } = {}
) {
  const draft = options.draft ?? null;
  const published = options.published ?? null;
  return {
    moduleId: 'beginner-01', language, draftRevisionId: draft,
    publishedRevisionId: published, nextRevisionNumber: options.next ?? 1,
    hasUnpublishedChanges: draft !== published, updatedAt: NOW, updatedBy: 'test-admin',
    importBatchId: null, verifiedDraftRevisionId: options.checksum ? draft : null,
    verifiedDraftChecksum: options.checksum ?? null,
    verifiedAt: options.checksum ? NOW : null,
    verifiedBy: options.checksum ? 'test-admin' : null,
  };
}

function service(store: MemoryAdminStore, authorize?: () => Promise<void>) {
  return createAdminCurriculumService(store, {
    authorize,
    actor: async () => 'test-admin',
    revisionIdFactory: (number) => `r${number}-admin-cms-test`,
  });
}

async function seedPublishedEnglish(store: MemoryAdminStore): Promise<void> {
  const english = await revision('en', 1);
  store.seed(adminContentPaths.module('beginner-01'), baseDocument(['en'], {
    en: { revisionId: 'r1-en-published', title: english.title, description: english.description, slug: english.slug },
  }));
  store.seed(adminContentPaths.revision('beginner-01', 'en', 'r1-en-published'), english);
  store.seed(adminContentPaths.descriptor('beginner-01', 'en'), descriptor('en', {
    draft: 'r1-en-published', published: 'r1-en-published', next: 2, checksum: english.checksum,
  }));
}

test('Admin CMS language selection uses the canonical registry and stable module identity', async () => {
  assert.deepEqual(LANGUAGE_REGISTRY.map(({ code }) => code), ['en', 'de', 'es', 'fr', 'fa']);
  const store = new MemoryAdminStore();
  await seedPublishedEnglish(store);
  const german = await revision('de', 1, 'Deutsche Lektion');
  store.seed(adminContentPaths.revision('beginner-01', 'de', 'r1-de-draft'), german);
  store.seed(adminContentPaths.descriptor('beginner-01', 'de'), descriptor('de', {
    draft: 'r1-de-draft', next: 2, checksum: german.checksum,
  }));
  const repository = service(store);
  const englishEditor = await repository.loadEditor('beginner-01', 'en');
  const germanEditor = await repository.loadEditor('beginner-01', 'de');
  assert.equal(englishEditor.base.id, germanEditor.base.id);
  assert.notEqual(englishEditor.content.title, germanEditor.content.title);
  assert.equal(englishEditor.status, 'PUBLISHED');
  assert.equal(germanEditor.status, 'DRAFT');
});

test('missing translation opens an empty read-only buffer without creating documents', async () => {
  const store = new MemoryAdminStore();
  store.seed(adminContentPaths.module('beginner-01'), baseDocument());
  const editor = await service(store).loadEditor('beginner-01', 'fr');
  assert.deepEqual(editor.content, emptyAdminLocalizedContent('beginner-01'));
  assert.equal(editor.status, 'UNTRANSLATED');
  assert.equal(editor.loadedFrom, 'empty');
  assert.equal(store.writes.length, 0);
});

test('when no draft exists, published content becomes the local editable buffer without a write', async () => {
  const store = new MemoryAdminStore();
  const english = await revision('en', 1);
  store.seed(adminContentPaths.module('beginner-01'), baseDocument(['en'], {
    en: { revisionId: 'r1-published-only', title: english.title, description: english.description, slug: english.slug },
  }));
  store.seed(adminContentPaths.revision('beginner-01', 'en', 'r1-published-only'), english);
  store.seed(adminContentPaths.descriptor('beginner-01', 'en'), descriptor('en', {
    published: 'r1-published-only', next: 2,
  }));
  const editor = await service(store).loadEditor('beginner-01', 'en');
  assert.equal(editor.loadedFrom, 'published');
  assert.equal(editor.expectedRevisionId, 'r1-published-only');
  assert.equal(editor.content.title, english.title);
  assert.equal(store.writes.length, 0);
});

test('Save Draft creates a new immutable revision and preserves published student content', async () => {
  const store = new MemoryAdminStore();
  await seedPublishedEnglish(store);
  const repository = service(store);
  const editor = await repository.loadEditor('beginner-01', 'en');
  const changed = { ...editor.content, title: 'Changed draft title' };
  const result = await repository.saveDraft({
    moduleId: editor.base.id, language: 'en', baseMetadata: editor.baseMetadata,
    baseFingerprint: editor.baseFingerprint, content: changed,
    expectedRevisionId: editor.expectedRevisionId,
    expectedNextRevisionNumber: editor.expectedNextRevisionNumber,
  });
  assert.equal(result.revisionId, 'r2-admin-cms-test');
  assert.equal(result.status, 'PUBLISHED_WITH_CHANGES');
  assert.ok(store.read(adminContentPaths.revision('beginner-01', 'en', 'r1-en-published')));
  assert.ok(store.read(adminContentPaths.revision('beginner-01', 'en', result.revisionId)));
  const base = store.read<{ publishedCatalog: { en: { revisionId: string } } }>(adminContentPaths.module('beginner-01'));
  assert.equal(base?.publishedCatalog.en.revisionId, 'r1-en-published');
  assert.equal(result.descriptor.publishedRevisionId, 'r1-en-published');
  assert.equal(result.descriptor.verifiedDraftRevisionId, result.revisionId);
});

test('browser draft checksums are compatible with the Phase 4 importer checksum', async () => {
  const content = localized('en');
  const browserChecksum = await computeAdminRevisionChecksum('en', content);
  const module: ModuleImportV1 = {
    schemaVersion: 1, id: 'beginner-01', courseId: 'beginner', moduleNumber: 1,
    order: 1, language: 'en', ...content, estimatedMinutes: 15,
    difficulty: 'beginner', access: 'authenticated', published: false,
    expectedRevision: null,
  };
  assert.equal(browserChecksum, computeLocalizedRevisionChecksum(module));
});

test('a stale expected revision conflicts atomically and preserves the editor request', async () => {
  const store = new MemoryAdminStore();
  await seedPublishedEnglish(store);
  const repository = service(store);
  const editor = await repository.loadEditor('beginner-01', 'en');
  const requestContent = { ...editor.content, title: 'Unsaved local title' };
  const before = clone(requestContent);
  const newer = await revision('en', 2, 'Other admin draft');
  store.seed(adminContentPaths.revision('beginner-01', 'en', 'r2-other-admin'), newer);
  store.seed(adminContentPaths.descriptor('beginner-01', 'en'), descriptor('en', {
    draft: 'r2-other-admin', published: 'r1-en-published', next: 3, checksum: newer.checksum,
  }));
  await assert.rejects(
    repository.saveDraft({ moduleId: editor.base.id, language: 'en',
      baseMetadata: editor.baseMetadata, baseFingerprint: editor.baseFingerprint,
      content: requestContent, expectedRevisionId: editor.expectedRevisionId,
      expectedNextRevisionNumber: editor.expectedNextRevisionNumber }),
    (error: unknown) => error instanceof AdminCmsError && error.code === 'conflict'
  );
  assert.deepEqual(requestContent, before);
  assert.equal(store.writes.length, 0);
});

test('failed persistence and validation preserve the buffer and write nothing', async () => {
  const store = new MemoryAdminStore();
  await seedPublishedEnglish(store);
  const repository = service(store);
  const editor = await repository.loadEditor('beginner-01', 'en');
  const invalid = { ...editor.content, blocks: [] };
  await assert.rejects(
    repository.saveDraft({ moduleId: editor.base.id, language: 'en',
      baseMetadata: editor.baseMetadata, baseFingerprint: editor.baseFingerprint,
      content: invalid, expectedRevisionId: editor.expectedRevisionId,
      expectedNextRevisionNumber: editor.expectedNextRevisionNumber }),
    (error: unknown) => error instanceof AdminCmsError && error.issues.some(({ path }) => path === 'blocks')
  );
  assert.equal(store.writes.length, 0);
  assert.deepEqual(invalid.blocks, []);

  store.failTransaction = true;
  const valid = { ...editor.content, title: 'Still local after failure' };
  await assert.rejects(repository.saveDraft({ moduleId: editor.base.id, language: 'en',
    baseMetadata: editor.baseMetadata, baseFingerprint: editor.baseFingerprint,
    content: valid, expectedRevisionId: editor.expectedRevisionId,
    expectedNextRevisionNumber: editor.expectedNextRevisionNumber }), /simulated Firestore/);
  assert.equal(valid.title, 'Still local after failure');
  assert.equal(store.writes.length, 0);
});

test('base metadata concurrency and stable order changes are rejected', async () => {
  const store = new MemoryAdminStore();
  await seedPublishedEnglish(store);
  const repository = service(store);
  const editor = await repository.loadEditor('beginner-01', 'en');
  const moved = { ...editor.baseMetadata, order: 2 };
  await assert.rejects(repository.saveDraft({ moduleId: editor.base.id, language: 'en',
    baseMetadata: moved, baseFingerprint: editor.baseFingerprint,
    content: editor.content, expectedRevisionId: editor.expectedRevisionId,
    expectedNextRevisionNumber: editor.expectedNextRevisionNumber }), /ordering fields cannot be changed/);

  store.seed(adminContentPaths.module('beginner-01'), { ...baseDocument(['en'], {
    en: { revisionId: 'r1-en-published', title: 'EN lesson', description: 'en description', slug: 'en-lesson' },
  }), estimatedMinutes: 99 });
  await assert.rejects(repository.saveDraft({ moduleId: editor.base.id, language: 'en',
    baseMetadata: editor.baseMetadata, baseFingerprint: editor.baseFingerprint,
    content: editor.content, expectedRevisionId: editor.expectedRevisionId,
    expectedNextRevisionNumber: editor.expectedNextRevisionNumber }), /metadata changed/);
});

test('publishing one verified language updates catalog and leaves the other language unchanged', async () => {
  const store = new MemoryAdminStore();
  await seedPublishedEnglish(store);
  const german = await revision('de', 1, 'Deutscher Entwurf');
  store.seed(adminContentPaths.revision('beginner-01', 'de', 'r1-de-draft'), german);
  store.seed(adminContentPaths.descriptor('beginner-01', 'de'), descriptor('de', {
    draft: 'r1-de-draft', next: 2, checksum: german.checksum,
  }));
  const englishBefore = store.read(adminContentPaths.descriptor('beginner-01', 'en'));
  await service(store).publishLanguage({ moduleId: 'beginner-01', language: 'de', expectedDraftRevisionId: 'r1-de-draft' });
  const base = store.read<{ publishedLanguages: string[]; publishedCatalog: Record<string, { revisionId: string }> }>(adminContentPaths.module('beginner-01'));
  assert.deepEqual(new Set(base?.publishedLanguages), new Set(['en', 'de']));
  assert.equal(base?.publishedCatalog.de.revisionId, 'r1-de-draft');
  assert.deepEqual(store.read(adminContentPaths.descriptor('beginner-01', 'en')), englishBefore);
  assert.equal(store.writes.some(({ path }) => path.includes('/revisions/')), false);
});

test('publishing invalid or unverified drafts is denied', async () => {
  const store = new MemoryAdminStore();
  store.seed(adminContentPaths.module('beginner-01'), baseDocument());
  const english = await revision('en', 1);
  store.seed(adminContentPaths.revision('beginner-01', 'en', 'r1-invalid'), { ...english, checksum: 'wrong' });
  store.seed(adminContentPaths.descriptor('beginner-01', 'en'), descriptor('en', {
    draft: 'r1-invalid', next: 2, checksum: 'wrong',
  }));
  await assert.rejects(service(store).publishLanguage({
    moduleId: 'beginner-01', language: 'en', expectedDraftRevisionId: 'r1-invalid',
  }), /invalid or has not been verified/);
  assert.equal(store.writes.length, 0);
});

test('unpublish affects only the selected language and preserves all revisions', async () => {
  const store = new MemoryAdminStore();
  await seedPublishedEnglish(store);
  const german = await revision('de', 1);
  const base = store.read<Record<string, unknown>>(adminContentPaths.module('beginner-01'))!;
  store.seed(adminContentPaths.module('beginner-01'), {
    ...base, publishedLanguages: ['en', 'de'], publishedCatalog: {
      ...(base.publishedCatalog as object),
      de: { revisionId: 'r1-de', title: german.title, description: german.description, slug: german.slug },
    },
  });
  store.seed(adminContentPaths.revision('beginner-01', 'de', 'r1-de'), german);
  store.seed(adminContentPaths.descriptor('beginner-01', 'de'), descriptor('de', {
    draft: 'r1-de', published: 'r1-de', next: 2, checksum: german.checksum,
  }));
  await service(store).unpublishLanguage({ moduleId: 'beginner-01', language: 'en', expectedPublishedRevisionId: 'r1-en-published' });
  const after = store.read<{ publishedLanguages: string[]; publishedCatalog: Record<string, unknown> }>(adminContentPaths.module('beginner-01'))!;
  assert.deepEqual(after.publishedLanguages, ['de']);
  assert.ok(after.publishedCatalog.de);
  assert.ok(!after.publishedCatalog.en);
  assert.ok(store.read(adminContentPaths.revision('beginner-01', 'en', 'r1-en-published')));
  assert.ok(store.read(adminContentPaths.revision('beginner-01', 'de', 'r1-de')));
});

test('translation status follows descriptor pointers and hasUnpublishedChanges', () => {
  assert.equal(getAdminTranslationStatus(null), 'UNTRANSLATED');
  assert.equal(getAdminTranslationStatus(descriptor('en', { draft: 'r1', next: 2 })), 'DRAFT');
  assert.equal(getAdminTranslationStatus(descriptor('en', { draft: 'r1', published: 'r1', next: 2 })), 'PUBLISHED');
  assert.equal(getAdminTranslationStatus(descriptor('en', { draft: 'r2', published: 'r1', next: 3 })), 'PUBLISHED_WITH_CHANGES');
});

test('block editor helpers add, edit, delete, reorder, and preserve infographic variants', () => {
  const heading = createEditorBlock('heading', 'heading-1', 1);
  const text = createEditorBlock('text', 'text-1', 2);
  const infographic = createEditorBlock('infographic', 'info-1', 3);
  const allTypes = ['heading', 'text', 'image', 'infographic', 'interactive-example', 'poker-tip', 'warning', 'key-concept', 'summary', 'divider'] as const;
  assert.deepEqual(allTypes.map((type, index) => createEditorBlock(type, `id-${index}`, index + 1).type), [...allTypes]);
  let blocks: ContentBlock[] = [heading, text, infographic];
  blocks = updateEditorBlock(blocks, 1, (block) => ({ ...block, content: 'Edited' } as ContentBlock));
  assert.equal((blocks[1] as { content: string }).content, 'Edited');
  blocks = moveEditorBlock(blocks, 2, 'up');
  assert.equal(blocks[1].type, 'infographic');
  blocks = deleteEditorBlock(blocks, 0);
  assert.deepEqual(blocks.map(({ order }) => order), [1, 2]);
  const json = infographicDataTextFromBlocks(blocks);
  json['info-1'] = '{"asset":"/images/chart.webp"}';
  const materialized = materializeInfographicData(blocks, json);
  assert.deepEqual(materialized.errors, []);
  assert.equal((materialized.blocks[0] as { data?: { asset?: string } }).data?.asset, '/images/chart.webp');
});

test('schema validation rejects unsafe image and interactive paths before a CMS write', async () => {
  const store = new MemoryAdminStore();
  await seedPublishedEnglish(store);
  const repository = service(store);
  const editor = await repository.loadEditor('beginner-01', 'en');
  const unsafe: AdminLocalizedContent = { ...editor.content, blocks: [
    { id: 'unsafe-image', type: 'image', order: 1, src: 'javascript:alert(1)', alt: 'unsafe' },
    { id: 'unsafe-example', type: 'interactive-example', order: 2, exampleId: 'unsafe', htmlPath: '../private.html', title: 'Unsafe', description: 'Unsafe' },
  ] };
  await assert.rejects(repository.saveDraft({ moduleId: editor.base.id, language: 'en',
    baseMetadata: editor.baseMetadata, baseFingerprint: editor.baseFingerprint,
    content: unsafe, expectedRevisionId: editor.expectedRevisionId,
    expectedNextRevisionNumber: editor.expectedNextRevisionNumber }),
  (error: unknown) => error instanceof AdminCmsError && error.issues.some(({ blockId }) => blockId === 'unsafe-image'));
  assert.equal(store.writes.length, 0);
});

test('preview and dirty-state helpers never persist curriculum', async () => {
  const store = new MemoryAdminStore();
  await seedPublishedEnglish(store);
  const editor = await service(store).loadEditor('beginner-01', 'en');
  const dataText = infographicDataTextFromBlocks(editor.content.blocks);
  const saved = adminEditorFingerprint(editor.baseMetadata, editor.content, dataText);
  assert.equal(hasUnsavedAdminChanges(saved, editor.baseMetadata, editor.content, dataText), false);
  const changed = { ...editor.content, title: 'Local preview title' };
  assert.equal(hasUnsavedAdminChanges(saved, editor.baseMetadata, changed, dataText), true);
  const preview = previewModuleFromEditor(editor.baseMetadata, 'en', changed, changed.blocks);
  assert.equal(preview.title, 'Local preview title');
  assert.equal(store.writes.length, 0);
});

test('student authorization failure prevents curriculum writes', async () => {
  const store = new MemoryAdminStore();
  await seedPublishedEnglish(store);
  const editor = await service(store).loadEditor('beginner-01', 'en');
  const denied = service(store, async () => {
    throw new AdminCmsError('authorization', 'admin: true required');
  });
  await assert.rejects(denied.saveDraft({ moduleId: editor.base.id, language: 'en',
    baseMetadata: editor.baseMetadata, baseFingerprint: editor.baseFingerprint,
    content: { ...editor.content, title: 'Denied' }, expectedRevisionId: editor.expectedRevisionId,
    expectedNextRevisionNumber: editor.expectedNextRevisionNumber }), /admin: true/);
  assert.equal(store.writes.length, 0);
});

function sourceFiles(root: string): string[] {
  return readdirSync(root).flatMap((entry) => {
    const target = path.join(root, entry);
    return statSync(target).isDirectory() ? sourceFiles(target) : /\.[jt]sx?$/.test(entry) ? [target] : [];
  });
}

test('browser CMS has no Admin SDK, legacy embedded writes, or production seed sync', () => {
  const root = fileURLToPath(new URL('..', import.meta.url));
  const browserSource = sourceFiles(path.join(root, 'src')).map((file) => readFileSync(file, 'utf8')).join('\n');
  const repository = readFileSync(path.join(root, 'src/services/courseRepository.ts'), 'utf8');
  const adminPage = readFileSync(path.join(root, 'src/pages/AdminPage.tsx'), 'utf8');
  const navbar = readFileSync(path.join(root, 'src/components/layout/Navbar.tsx'), 'utf8');
  const adminRepository = readFileSync(path.join(root, 'src/services/adminCourseRepository.ts'), 'utf8');
  const rules = readFileSync(path.join(root, 'firestore.rules'), 'utf8');
  assert.doesNotMatch(browserSource, /firebase-admin/);
  assert.doesNotMatch(repository, /saveModule\s*\(|publishModule\s*\(|seedCurriculumToFirestore/);
  assert.doesNotMatch(repository, /doc\(db,\s*'courses',\s*'settings'\)/);
  assert.match(repository, /mode: isDemoModeEnabled \? 'demo' : firestoreReadSource/);
  const settingsStart = repository.indexOf('async getCourseSettings');
  const demoSettings = repository.indexOf('if (isDemoModeEnabled)', settingsStart);
  const liveSettings = repository.indexOf('if (isLiveFirebase && db)', settingsStart);
  assert.ok(
    settingsStart >= 0 && demoSettings > settingsStart && liveSettings > demoSettings,
    'demo settings must be selected before live Firestore'
  );
  assert.doesNotMatch(adminPage, /Sync 51 Modules|Reset Default Seed/);
  assert.match(adminPage, /beforeunload/);
  assert.match(adminPage, /unsaved lesson changes/i);
  assert.match(navbar, /requestAppNavigation\(\)/);
  assert.match(adminRepository, /if \(isDemoModeEnabled\)[\s\S]*createDemoAdminCourseRepository/);
  assert.match(adminRepository, /admin: true/);
  assert.match(rules, /allow write: if isAdmin\(\)/);
  assert.match(rules, /allow update, delete: if false/);
  assert.match(rules, /match \/progress\/\{moduleId\}/);
});

test('base fingerprint separates stable metadata from localized content', () => {
  const base: AdminBaseMetadata = {
    id: 'beginner-01', courseId: 'beginner', moduleNumber: 1, order: 1,
    estimatedMinutes: 15, difficulty: 'beginner', access: 'authenticated', lifecycle: 'draft',
  };
  assert.notEqual(adminBaseFingerprint(base), adminBaseFingerprint({ ...base, estimatedMinutes: 20 }));
  assert.equal(adminBaseFingerprint(base), adminBaseFingerprint({ ...base }));
});
