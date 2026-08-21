import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  computeLocalizedRevisionChecksum,
} from '../src/content/import/checksum';
import type {
  ImportPlan,
  ImportValidationReport,
} from '../src/content/import/types';
import { moduleImportV1Schema, type ModuleImportV1 } from '../src/content/schemas';
import { parsePhase4Arguments } from '../server/content-import/cliArguments';
import { writeDraftRevision } from '../server/content-import/draftWriter';
import { importDraftBatch } from '../server/content-import/importWorkflow';
import { phase4Paths } from '../server/content-import/paths';
import type { ServerPlanningState } from '../server/content-import/planningReader';
import {
  publishCohort,
  publishModuleLanguage,
  unpublishModuleLanguage,
} from '../server/content-import/publisher';
import {
  previewRollback,
  rollbackPublishedRevision,
} from '../server/content-import/rollback';
import {
  authorizeWriteTarget,
  formatWriteTarget,
  requireExplicitTarget,
} from '../server/content-import/safety';
import type {
  DraftWriteRequest,
  ExplicitFirebaseTarget,
} from '../server/content-import/types';
import { inspectDraft, verifyDraft } from '../server/content-import/verifier';
import { InMemoryContentStore } from './helpers/inMemoryContentStore';

const NOW = { seconds: 1, nanoseconds: 0 };
const IDENTITY = { actor: 'phase4-test' };
const MOCK_TARGET: ExplicitFirebaseTarget = {
  projectId: 'phase4-test-project',
  databaseId: '(default)',
  mode: 'emulator',
  emulatorHost: '127.0.0.1:8080',
};

function moduleFixture(overrides: Partial<ModuleImportV1> = {}): ModuleImportV1 {
  return moduleImportV1Schema.parse({
    schemaVersion: 1,
    id: 'beginner-01',
    courseId: 'beginner',
    moduleNumber: 1,
    order: 1,
    language: 'en',
    slug: 'placeholder-module',
    title: 'Placeholder module',
    description: 'Placeholder description',
    estimatedMinutes: 10,
    difficulty: 'beginner',
    access: 'authenticated',
    published: false,
    tags: ['placeholder'],
    expectedRevision: null,
    blocks: [{ id: 'text-01', order: 1, type: 'text', content: 'Placeholder text' }],
    ...overrides,
  });
}

function baseDocument(module: ModuleImportV1, languages: string[] = [], catalog = {}) {
  return {
    id: module.id,
    courseId: module.courseId,
    moduleNumber: module.moduleNumber,
    order: module.order,
    estimatedMinutes: module.estimatedMinutes,
    difficulty: module.difficulty,
    access: module.access,
    lifecycle: languages.length ? 'active' : 'draft',
    publishedLanguages: languages,
    publishedCatalog: catalog,
    createdAt: NOW,
    updatedAt: NOW,
  };
}

function revisionDocument(
  module: ModuleImportV1,
  revisionNumber: number,
  checksum = computeLocalizedRevisionChecksum(module)
) {
  return {
    schemaVersion: 1,
    revisionNumber,
    language: module.language,
    title: module.title,
    description: module.description,
    slug: module.slug,
    tags: module.tags,
    blocks: module.blocks,
    checksum,
    createdAt: NOW,
    createdBy: 'phase4-test',
    importBatchId: 'import-existing',
    sourceFile: `content/${module.courseId}/${module.id}/${module.language}.json`,
  };
}

function descriptorDocument(
  module: ModuleImportV1,
  options: {
    draft?: string | null;
    published?: string | null;
    next?: number;
    verified?: boolean;
  } = {}
) {
  const draft = options.draft ?? null;
  const checksum = computeLocalizedRevisionChecksum(module);
  return {
    moduleId: module.id,
    language: module.language,
    draftRevisionId: draft,
    publishedRevisionId: options.published ?? null,
    nextRevisionNumber: options.next ?? 1,
    hasUnpublishedChanges: draft !== (options.published ?? null),
    updatedAt: NOW,
    updatedBy: 'phase4-test',
    importBatchId: 'import-existing',
    verifiedDraftRevisionId: options.verified ? draft : null,
    verifiedDraftChecksum: options.verified ? checksum : null,
    verifiedAt: options.verified ? NOW : null,
    verifiedBy: options.verified ? 'phase4-test' : null,
  };
}

function seedRevision(
  store: InMemoryContentStore,
  module: ModuleImportV1,
  revisionId: string,
  revisionNumber: number,
  checksum?: string
): void {
  store.seed(
    phase4Paths.revision(module.id, module.language, revisionId),
    revisionDocument(module, revisionNumber, checksum)
  );
}

function draftRequest(
  module: ModuleImportV1,
  overrides: Partial<DraftWriteRequest> = {}
): DraftWriteRequest {
  return {
    module,
    sourceFile: `content/${module.courseId}/${module.id}/${module.language}.json`,
    checksum: computeLocalizedRevisionChecksum(module),
    plannedAction: 'CREATE',
    plannedCurrentRevision: null,
    plannedNextRevisionNumber: 1,
    batchId: 'import-phase4-test',
    identity: IDENTITY,
    ...overrides,
  };
}

function validationReport(module: ModuleImportV1): ImportValidationReport {
  return {
    target: `content/${module.courseId}/${module.id}/${module.language}.json`,
    items: [{
      file: `content/${module.courseId}/${module.id}/${module.language}.json`,
      module,
      checksum: computeLocalizedRevisionChecksum(module),
      approximateBytes: 100,
      valid: true,
    }],
    issues: [],
    summary: { files: 1, valid: 1, invalid: 0, errors: 0, warnings: 0 },
  };
}

function importPlan(
  module: ModuleImportV1,
  status: 'CREATE' | 'UPDATE_DRAFT' | 'NO_OP' | 'CONFLICT' | 'INVALID' = 'CREATE',
  currentRevision: string | null = null
): ImportPlan {
  const counts = {
    create: status === 'CREATE' ? 1 : 0,
    updateDraft: status === 'UPDATE_DRAFT' ? 1 : 0,
    noOp: status === 'NO_OP' ? 1 : 0,
    conflict: status === 'CONFLICT' ? 1 : 0,
    invalid: status === 'INVALID' ? 1 : 0,
  };
  return {
    target: `content/${module.courseId}/${module.id}/${module.language}.json`,
    environment: { projectId: MOCK_TARGET.projectId, databaseId: '(default)', mode: 'mock' },
    items: [{
      file: `content/${module.courseId}/${module.id}/${module.language}.json`,
      moduleId: module.id,
      language: module.language,
      checksum: computeLocalizedRevisionChecksum(module),
      expectedRevision: module.expectedRevision,
      currentRevision,
      status,
      message: status,
      issues: [],
    }],
    issues: [],
    summary: { total: 1, ...counts, errors: counts.conflict + counts.invalid, warnings: 0 },
    noDataWasWritten: true,
  };
}

function snapshot(module: ModuleImportV1, next = 1): ServerPlanningState {
  return {
    base: null,
    descriptorExists: false,
    draftRevisionId: null,
    publishedRevisionId: null,
    draftChecksum: null,
    publishedChecksum: null,
    nextRevisionNumber: next,
  };
}

test('Phase 4 CLI defaults to dry-run and unknown flags fail', () => {
  const parsed = parsePhase4Arguments(['import', 'content/batches/example.json']);
  assert.equal(parsed.commit, false);
  assert.equal(parsed.allowLive, false);
  assert.throws(
    () => parsePhase4Arguments(['import', 'content/file.json', '--write-now']),
    /Unknown argument/
  );
  assert.equal(parsePhase4Arguments(['publish', '--help']).help, true);
});

test('write authorization requires commit, project, database, and extra live intent', () => {
  const base = {
    operation: 'IMPORT DRAFTS' as const,
    commit: true,
    allowLive: false,
  };
  assert.throws(() => authorizeWriteTarget({ ...base }), /--project/);
  assert.throws(
    () => authorizeWriteTarget({ ...base, projectId: 'phase4-project' }),
    /--database/
  );
  assert.throws(
    () => authorizeWriteTarget({
      ...base,
      projectId: 'phase4-project',
      databaseId: '(default)',
    }),
    /--allow-live/
  );
  assert.throws(
    () => authorizeWriteTarget({
      ...base,
      commit: false,
      projectId: 'phase4-project',
      databaseId: '(default)',
    }),
    /--commit/
  );
});

test('emulator mismatch, invalid database, demo-live, and project allowlist fail safely', () => {
  assert.throws(() => requireExplicitTarget('phase4-project', 'INVALID DB'), /Unsupported/);
  assert.throws(
    () => requireExplicitTarget('phase4-project', '(default)', 'firestore.googleapis.com.:8080'),
    /production Google\/Firebase host/
  );
  assert.throws(
    () => authorizeWriteTarget({
      operation: 'IMPORT DRAFTS', commit: true, allowLive: false,
      projectId: 'phase4-project', databaseId: '(default)',
      emulatorHost: '127.0.0.1:8080', configuredEmulatorHost: '127.0.0.1:9090',
    }),
    /same explicit --emulator/
  );
  assert.throws(
    () => authorizeWriteTarget({
      operation: 'IMPORT DRAFTS', commit: true, allowLive: true,
      projectId: 'phase4-project', databaseId: '(default)', sourceLabel: 'example-batch',
    }),
    /cannot target live/
  );
  assert.throws(
    () => authorizeWriteTarget({
      operation: 'PUBLISH', commit: true, allowLive: true,
      projectId: 'phase4-project', databaseId: '(default)',
      allowedProjects: 'approved-project',
    }),
    /not in CONTENT_IMPORT_ALLOWED_PROJECTS/
  );
});

test('write target confirmation is prominent and contains no credentials', () => {
  const output = formatWriteTarget(MOCK_TARGET, 'IMPORT DRAFTS');
  assert.match(output, /WRITE TARGET/);
  assert.match(output, /phase4-test-project/);
  assert.match(output, /Emulator: YES/);
  assert.doesNotMatch(output, /apiKey|private_key|credential/i);
});

test('CREATE atomically creates base, immutable revision, descriptor, and item record', async () => {
  const store = new InMemoryContentStore();
  const module = moduleFixture();
  const result = await writeDraftRevision(store, draftRequest(module), {
    revisionIdFactory: () => 'r1-create-safe',
  });
  assert.equal(result.status, 'CREATED');
  assert.ok(store.has(phase4Paths.module(module.id)));
  assert.ok(store.has(phase4Paths.revision(module.id, module.language, 'r1-create-safe')));
  const descriptor = store.read<Record<string, unknown>>(
    phase4Paths.descriptor(module.id, module.language)
  );
  assert.equal(descriptor?.draftRevisionId, 'r1-create-safe');
  assert.equal(descriptor?.publishedRevisionId, null);
  assert.equal(descriptor?.nextRevisionNumber, 2);
  assert.equal(
    store.writes.filter((write) => write.path.includes('/revisions/'))[0]?.operation,
    'create'
  );
});

test('UPDATE_DRAFT creates a new revision and preserves the published pointer', async () => {
  const store = new InMemoryContentStore();
  const oldModule = moduleFixture();
  const changed = moduleFixture({ title: 'Changed draft', expectedRevision: 'r1-old-safe' });
  store.seed(phase4Paths.module(changed.id), baseDocument(changed, ['en'], {
    en: { revisionId: 'r1-old-safe', title: oldModule.title, description: oldModule.description, slug: oldModule.slug },
  }));
  store.seed(
    phase4Paths.descriptor(changed.id, changed.language),
    descriptorDocument(oldModule, { draft: 'r1-old-safe', published: 'r1-old-safe', next: 2 })
  );
  seedRevision(store, oldModule, 'r1-old-safe', 1);

  const result = await writeDraftRevision(
    store,
    draftRequest(changed, {
      plannedAction: 'UPDATE_DRAFT',
      plannedCurrentRevision: 'r1-old-safe',
      plannedNextRevisionNumber: 2,
    }),
    { revisionIdFactory: () => 'r2-update-safe' }
  );
  assert.equal(result.status, 'UPDATED_DRAFT');
  const descriptor = store.read<Record<string, unknown>>(
    phase4Paths.descriptor(changed.id, changed.language)
  );
  assert.equal(descriptor?.draftRevisionId, 'r2-update-safe');
  assert.equal(descriptor?.publishedRevisionId, 'r1-old-safe');
  assert.ok(store.has(phase4Paths.revision(changed.id, changed.language, 'r1-old-safe')));
  assert.ok(store.has(phase4Paths.revision(changed.id, changed.language, 'r2-update-safe')));
});

test('same current checksum is idempotent and writes nothing', async () => {
  const store = new InMemoryContentStore();
  const module = moduleFixture({ expectedRevision: 'r1-current-safe' });
  store.seed(phase4Paths.module(module.id), baseDocument(module));
  store.seed(
    phase4Paths.descriptor(module.id, module.language),
    descriptorDocument(module, { draft: 'r1-current-safe', next: 2 })
  );
  seedRevision(store, module, 'r1-current-safe', 1);
  const result = await writeDraftRevision(
    store,
    draftRequest(module, {
      plannedAction: 'UPDATE_DRAFT',
      plannedCurrentRevision: 'r1-current-safe',
      plannedNextRevisionNumber: 2,
    })
  );
  assert.equal(result.status, 'NO_OP');
  assert.equal(store.writes.length, 0);
});

test('INVALID and CONFLICT plans start no import batch', async () => {
  for (const status of ['INVALID', 'CONFLICT'] as const) {
    const store = new InMemoryContentStore();
    const module = moduleFixture();
    await assert.rejects(
      importDraftBatch(store, {
        validation: validationReport(module),
        plan: importPlan(module, status),
        planningSnapshots: new Map([[`${module.id}/${module.language}`, snapshot(module)]]),
        target: MOCK_TARGET,
        identity: IDENTITY,
      }),
      /contains errors/
    );
    assert.equal(store.writes.length, 0);
  }
});

test('an all-NO_OP import produces no batch or item writes', async () => {
  const store = new InMemoryContentStore();
  const module = moduleFixture();
  const result = await importDraftBatch(store, {
    validation: validationReport(module),
    plan: importPlan(module, 'NO_OP', 'r1-current-safe'),
    planningSnapshots: new Map([[`${module.id}/${module.language}`, snapshot(module, 2)]]),
    target: MOCK_TARGET,
    identity: IDENTITY,
  });
  assert.equal(result.noOp, 1);
  assert.equal(result.batchId, 'NO_OP');
  assert.equal(store.writes.length, 0);
});

test('a concurrent identical revision is recorded as a batch NO_OP', async () => {
  const store = new InMemoryContentStore();
  const module = moduleFixture({ expectedRevision: null });
  store.beforeTransaction = () => {
    store.seed(phase4Paths.module(module.id), baseDocument(module));
    store.seed(
      phase4Paths.descriptor(module.id, module.language),
      descriptorDocument(module, { draft: 'r1-concurrent-safe', next: 2 })
    );
    seedRevision(store, module, 'r1-concurrent-safe', 1);
  };

  const result = await importDraftBatch(store, {
    validation: validationReport(module),
    plan: importPlan(module),
    planningSnapshots: new Map([[`${module.id}/${module.language}`, snapshot(module)]]),
    target: MOCK_TARGET,
    identity: IDENTITY,
    batchIdFactory: () => 'import-concurrent-safe',
  });

  assert.equal(result.status, 'COMPLETED');
  assert.equal(result.noOp, 1);
  const item = store.read<Record<string, unknown>>(
    phase4Paths.importItem('import-concurrent-safe', module.id, module.language)
  );
  assert.equal(item?.status, 'NO_OP');
  assert.equal(item?.resultingRevisionId, 'r1-concurrent-safe');
  assert.equal(
    store.allPaths().filter((docPath) => docPath.includes('/revisions/')).length,
    1
  );
});

test('revision ID collision, stale plan, expectedRevision, and next-number conflicts fail atomically', async () => {
  const module = moduleFixture();

  const collisionStore = new InMemoryContentStore();
  collisionStore.seed(phase4Paths.revision(module.id, module.language, 'r1-collision'), { occupied: true });
  await assert.rejects(
    writeDraftRevision(collisionStore, draftRequest(module), {
      revisionIdFactory: () => 'r1-collision',
    }),
    /already exists/
  );
  assert.equal(collisionStore.writes.length, 0);

  const existing = moduleFixture();
  const changed = moduleFixture({ title: 'Changed', expectedRevision: 'r1-old-safe' });
  const conflictStore = new InMemoryContentStore();
  conflictStore.seed(phase4Paths.module(changed.id), baseDocument(changed));
  conflictStore.seed(
    phase4Paths.descriptor(changed.id, changed.language),
    descriptorDocument(existing, { draft: 'r2-newer-safe', next: 3 })
  );
  seedRevision(conflictStore, existing, 'r2-newer-safe', 2);
  await assert.rejects(
    writeDraftRevision(conflictStore, draftRequest(changed, {
      plannedAction: 'UPDATE_DRAFT', plannedCurrentRevision: 'r1-old-safe', plannedNextRevisionNumber: 2,
    })),
    /Plan expected current revision/
  );
  assert.equal(conflictStore.writes.length, 0);

  const nextStore = new InMemoryContentStore();
  nextStore.seed(phase4Paths.module(changed.id), baseDocument(changed));
  nextStore.seed(
    phase4Paths.descriptor(changed.id, changed.language),
    descriptorDocument(existing, { draft: 'r1-old-safe', next: 9 })
  );
  seedRevision(nextStore, existing, 'r1-old-safe', 1);
  await assert.rejects(
    writeDraftRevision(nextStore, draftRequest(changed, {
      plannedAction: 'UPDATE_DRAFT', plannedCurrentRevision: 'r1-old-safe', plannedNextRevisionNumber: 2,
    })),
    /next revision/
  );
  assert.equal(nextStore.writes.length, 0);

  const expectedStore = new InMemoryContentStore();
  const wrongExpected = moduleFixture({ title: 'Changed', expectedRevision: 'r0-stale-safe' });
  expectedStore.seed(phase4Paths.module(wrongExpected.id), baseDocument(wrongExpected));
  expectedStore.seed(
    phase4Paths.descriptor(wrongExpected.id, wrongExpected.language),
    descriptorDocument(existing, { draft: 'r1-old-safe', next: 2 })
  );
  seedRevision(expectedStore, existing, 'r1-old-safe', 1);
  await assert.rejects(
    writeDraftRevision(expectedStore, draftRequest(wrongExpected, {
      plannedAction: 'UPDATE_DRAFT', plannedCurrentRevision: 'r1-old-safe', plannedNextRevisionNumber: 2,
    })),
    /expectedRevision/
  );
  assert.equal(expectedStore.writes.length, 0);
});

test('base invariant conflicts and concurrent descriptor changes never write', async () => {
  const module = moduleFixture();
  const store = new InMemoryContentStore();
  store.seed(phase4Paths.module(module.id), { ...baseDocument(module), order: 2 });
  await assert.rejects(writeDraftRevision(store, draftRequest(module)), /Base invariant order/);
  assert.equal(store.writes.length, 0);

  const concurrent = new InMemoryContentStore();
  concurrent.seed(phase4Paths.module(module.id), baseDocument(module));
  concurrent.beforeTransaction = () => {
    const newer = moduleFixture({ title: 'Concurrent content' });
    concurrent.seed(
      phase4Paths.descriptor(module.id, module.language),
      descriptorDocument(newer, { draft: 'r2-concurrent', next: 3 })
    );
    seedRevision(concurrent, newer, 'r2-concurrent', 2);
  };
  await assert.rejects(
    writeDraftRevision(concurrent, draftRequest(module)),
    /Plan expected current revision/
  );
  assert.equal(concurrent.writes.length, 0);
});

test('full draft import records a batch, verifies read-back, and marks descriptor verified', async () => {
  const store = new InMemoryContentStore();
  const module = moduleFixture();
  const result = await importDraftBatch(store, {
    validation: validationReport(module),
    plan: importPlan(module),
    planningSnapshots: new Map([[`${module.id}/${module.language}`, snapshot(module)]]),
    target: MOCK_TARGET,
    identity: IDENTITY,
    batchIdFactory: () => 'import-full-safe',
    draftWriterOptions: { revisionIdFactory: () => 'r1-import-safe' },
  });
  assert.equal(result.status, 'COMPLETED');
  assert.equal(result.verified, 1);
  const descriptor = store.read<Record<string, unknown>>(
    phase4Paths.descriptor(module.id, module.language)
  );
  assert.equal(descriptor?.draftRevisionId, 'r1-import-safe');
  assert.equal(descriptor?.verifiedDraftRevisionId, 'r1-import-safe');
  assert.equal(
    store.read<Record<string, unknown>>(phase4Paths.importBatch('import-full-safe'))?.status,
    'COMPLETED'
  );
  assert.equal(
    store.read<Record<string, unknown>>(
      phase4Paths.importItem('import-full-safe', module.id, module.language)
    )?.status,
    'VERIFIED'
  );
});

test('a verification-time concurrency conflict is reported once as a failed item', async () => {
  const store = new InMemoryContentStore();
  const module = moduleFixture();
  store.beforeTransaction = () => {
    store.beforeTransaction = () => {
      const newer = moduleFixture({ title: 'Intervening draft' });
      store.seed(
        phase4Paths.descriptor(module.id, module.language),
        descriptorDocument(newer, { draft: 'r2-intervening-safe', next: 3 })
      );
      seedRevision(store, newer, 'r2-intervening-safe', 2);
    };
  };

  const result = await importDraftBatch(store, {
    validation: validationReport(module),
    plan: importPlan(module),
    planningSnapshots: new Map([[`${module.id}/${module.language}`, snapshot(module)]]),
    target: MOCK_TARGET,
    identity: IDENTITY,
    batchIdFactory: () => 'import-verification-race',
    draftWriterOptions: { revisionIdFactory: () => 'r1-import-safe' },
  });

  assert.equal(result.status, 'FAILED');
  assert.equal(result.failed, 1);
  assert.equal(result.items.length, 1);
  assert.equal(result.items[0].status, 'FAILED');
  assert.match(result.items[0].error ?? '', /changed during verification/);
  assert.equal(
    store.read<Record<string, unknown>>(
      phase4Paths.importItem('import-verification-race', module.id, module.language)
    )?.status,
    'FAILED'
  );
});

test('verification detects missing revision, checksum mismatch, and descriptor mismatch', async () => {
  const module = moduleFixture();
  const missing = new InMemoryContentStore();
  missing.seed(
    phase4Paths.descriptor(module.id, module.language),
    descriptorDocument(module, { draft: 'r1-missing', next: 2 })
  );
  assert.equal((await inspectDraft(missing, {
    moduleId: module.id, language: module.language, identity: IDENTITY, persist: false,
  })).valid, false);

  const mismatch = new InMemoryContentStore();
  mismatch.seed(
    phase4Paths.descriptor(module.id, module.language),
    descriptorDocument(module, { draft: 'r1-bad-safe', next: 2 })
  );
  seedRevision(mismatch, module, 'r1-bad-safe', 1, 'wrong-checksum');
  const checksumResult = await inspectDraft(mismatch, {
    moduleId: module.id, language: module.language, identity: IDENTITY, persist: false,
  });
  assert.equal(checksumResult.valid, false);
  assert.match(checksumResult.errors.join(' '), /checksum/);

  const valid = new InMemoryContentStore();
  valid.seed(
    phase4Paths.descriptor(module.id, module.language),
    descriptorDocument(module, { draft: 'r1-valid-safe', next: 2 })
  );
  seedRevision(valid, module, 'r1-valid-safe', 1);
  const descriptorResult = await inspectDraft(valid, {
    moduleId: module.id, language: module.language, identity: IDENTITY, persist: false,
    expectedRevisionId: 'r2-other-safe',
  });
  assert.equal(descriptorResult.valid, false);
  assert.match(descriptorResult.errors.join(' '), /expected/);
});

test('verified draft publishes, updates catalog/language, preserves revision, and leaves other language untouched', async () => {
  const store = new InMemoryContentStore();
  const english = moduleFixture();
  const german = moduleFixture({ language: 'de', title: 'Deutsch' });
  const englishRevision = revisionDocument(english, 1);
  store.seed(phase4Paths.module(english.id), baseDocument(english, ['de'], {
    de: { revisionId: 'r1-de-safe', title: german.title, description: german.description, slug: german.slug },
  }));
  store.seed(
    phase4Paths.descriptor(english.id, english.language),
    descriptorDocument(english, { draft: 'r1-en-safe', verified: true, next: 2 })
  );
  store.seed(
    phase4Paths.descriptor(german.id, german.language),
    descriptorDocument(german, { draft: 'r1-de-safe', published: 'r1-de-safe', verified: true, next: 2 })
  );
  seedRevision(store, english, 'r1-en-safe', 1);
  seedRevision(store, german, 'r1-de-safe', 1);
  const beforeGerman = store.read(phase4Paths.descriptor(german.id, german.language));

  const result = await publishModuleLanguage(
    store,
    { moduleId: english.id, language: english.language },
    IDENTITY
  );
  assert.equal(result.status, 'PUBLISHED');
  const base = store.read<{ publishedLanguages: string[]; publishedCatalog: Record<string, { revisionId: string }> }>(phase4Paths.module(english.id));
  assert.deepEqual(new Set(base?.publishedLanguages), new Set(['de', 'en']));
  assert.equal(base?.publishedCatalog.en.revisionId, 'r1-en-safe');
  assert.deepEqual(
    store.read(phase4Paths.revision(english.id, english.language, 'r1-en-safe')),
    englishRevision
  );
  assert.deepEqual(store.read(phase4Paths.descriptor(german.id, german.language)), beforeGerman);
  assert.equal(
    store.writes.some((write) => write.path.includes('/revisions/')),
    false
  );
});

test('unverified draft is denied and cohort publication is all-or-nothing', async () => {
  const store = new InMemoryContentStore();
  const one = moduleFixture();
  const two = moduleFixture({ id: 'beginner-02', moduleNumber: 2, order: 2 });
  for (const [module, id, verified] of [[one, 'r1-one-safe', true], [two, 'r1-two-safe', false]] as const) {
    store.seed(phase4Paths.module(module.id), baseDocument(module));
    store.seed(
      phase4Paths.descriptor(module.id, module.language),
      descriptorDocument(module, { draft: id, verified, next: 2 })
    );
    seedRevision(store, module, id, 1);
  }
  await assert.rejects(
    publishCohort(store, [
      { moduleId: one.id, language: one.language },
      { moduleId: two.id, language: two.language },
    ], IDENTITY),
    /not verified/
  );
  assert.equal(store.writes.length, 0);
  assert.deepEqual(
    store.read<{ publishedLanguages: string[] }>(phase4Paths.module(one.id))?.publishedLanguages,
    []
  );
});

test('a valid publication cohort commits all selected pointer/catalog changes atomically', async () => {
  const store = new InMemoryContentStore();
  const one = moduleFixture();
  const two = moduleFixture({ id: 'beginner-02', moduleNumber: 2, order: 2, title: 'Second' });
  for (const [module, revisionId] of [[one, 'r1-one-safe'], [two, 'r1-two-safe']] as const) {
    store.seed(phase4Paths.module(module.id), baseDocument(module));
    store.seed(
      phase4Paths.descriptor(module.id, module.language),
      descriptorDocument(module, { draft: revisionId, verified: true, next: 2 })
    );
    seedRevision(store, module, revisionId, 1);
  }
  const results = await publishCohort(store, [
    { moduleId: one.id, language: one.language },
    { moduleId: two.id, language: two.language },
  ], IDENTITY);
  assert.equal(results.length, 2);
  assert.equal(
    store.read<{ publishedCatalog: { en: { revisionId: string } } }>(
      phase4Paths.module(one.id)
    )?.publishedCatalog.en.revisionId,
    'r1-one-safe'
  );
  assert.equal(
    store.read<{ publishedCatalog: { en: { revisionId: string } } }>(
      phase4Paths.module(two.id)
    )?.publishedCatalog.en.revisionId,
    'r1-two-safe'
  );
});

test('unpublish affects only one language and preserves revision history', async () => {
  const store = new InMemoryContentStore();
  const english = moduleFixture();
  const german = moduleFixture({ language: 'de' });
  store.seed(phase4Paths.module(english.id), baseDocument(english, ['en', 'de'], {
    en: { revisionId: 'r1-en-safe', title: english.title, description: english.description, slug: english.slug },
    de: { revisionId: 'r1-de-safe', title: german.title, description: german.description, slug: german.slug },
  }));
  store.seed(
    phase4Paths.descriptor(english.id, english.language),
    descriptorDocument(english, { draft: 'r1-en-safe', published: 'r1-en-safe', next: 2 })
  );
  seedRevision(store, english, 'r1-en-safe', 1);
  seedRevision(store, german, 'r1-de-safe', 1);
  await unpublishModuleLanguage(store, { moduleId: english.id, language: 'en' }, IDENTITY);
  const base = store.read<{ publishedLanguages: string[]; publishedCatalog: Record<string, unknown> }>(phase4Paths.module(english.id));
  assert.deepEqual(base?.publishedLanguages, ['de']);
  assert.equal('en' in (base?.publishedCatalog ?? {}), false);
  assert.equal('de' in (base?.publishedCatalog ?? {}), true);
  assert.ok(store.has(phase4Paths.revision(english.id, 'en', 'r1-en-safe')));
});

test('rollback previews and repoints catalog to a valid prior immutable revision', async () => {
  const store = new InMemoryContentStore();
  const old = moduleFixture({ title: 'Old title' });
  const current = moduleFixture({ title: 'Current title' });
  const german = moduleFixture({ language: 'de', title: 'Deutsch' });
  store.seed(phase4Paths.module(current.id), baseDocument(current, ['en', 'de'], {
    en: { revisionId: 'r2-current-safe', title: current.title, description: current.description, slug: current.slug },
    de: { revisionId: 'r1-de-safe', title: german.title, description: german.description, slug: german.slug },
  }));
  store.seed(
    phase4Paths.descriptor(current.id, current.language),
    descriptorDocument(current, { draft: 'r2-current-safe', published: 'r2-current-safe', verified: true, next: 3 })
  );
  seedRevision(store, old, 'r1-old-safe', 1);
  seedRevision(store, current, 'r2-current-safe', 2);
  store.seed(
    phase4Paths.descriptor(german.id, german.language),
    descriptorDocument(german, { draft: 'r1-de-safe', published: 'r1-de-safe', verified: true, next: 2 })
  );
  seedRevision(store, german, 'r1-de-safe', 1);
  const germanBefore = store.read(phase4Paths.descriptor(german.id, german.language));
  const preview = await previewRollback(store, {
    moduleId: current.id, language: current.language, revisionId: 'r1-old-safe',
  });
  assert.equal(preview.currentRevisionId, 'r2-current-safe');
  assert.equal(preview.targetTitle, 'Old title');
  await rollbackPublishedRevision(store, {
    moduleId: current.id, language: current.language, revisionId: 'r1-old-safe', identity: IDENTITY,
  });
  const descriptor = store.read<Record<string, unknown>>(phase4Paths.descriptor(current.id, 'en'));
  const base = store.read<{ publishedCatalog: Record<string, { revisionId: string; title: string }> }>(phase4Paths.module(current.id));
  assert.equal(descriptor?.publishedRevisionId, 'r1-old-safe');
  assert.equal(descriptor?.draftRevisionId, 'r2-current-safe');
  assert.equal(base?.publishedCatalog.en.revisionId, 'r1-old-safe');
  assert.equal(base?.publishedCatalog.en.title, 'Old title');
  assert.ok(store.has(phase4Paths.revision(current.id, 'en', 'r2-current-safe')));
  assert.ok(store.has(phase4Paths.revision(current.id, 'en', 'r1-old-safe')));
  assert.deepEqual(store.read(phase4Paths.descriptor(german.id, german.language)), germanBefore);
});

test('rollback rejects missing and wrong-language revisions without writes', async () => {
  const module = moduleFixture();
  const missing = new InMemoryContentStore();
  await assert.rejects(
    previewRollback(missing, { moduleId: module.id, language: 'en', revisionId: 'r1-missing' }),
    /missing/
  );

  const wrong = new InMemoryContentStore();
  const german = moduleFixture({ language: 'de' });
  wrong.seed(phase4Paths.module(module.id), baseDocument(module));
  wrong.seed(
    phase4Paths.descriptor(module.id, 'en'),
    descriptorDocument(module, { draft: 'r1-en-safe', published: 'r1-en-safe', next: 2 })
  );
  wrong.seed(
    phase4Paths.revision(module.id, 'en', 'r1-wrong-language'),
    revisionDocument(german, 1)
  );
  await assert.rejects(
    rollbackPublishedRevision(wrong, {
      moduleId: module.id, language: 'en', revisionId: 'r1-wrong-language', identity: IDENTITY,
    }),
    /does not belong/
  );
  assert.equal(wrong.writes.length, 0);
});

test('curriculum operations never touch student progress', async () => {
  const store = new InMemoryContentStore();
  const module = moduleFixture();
  const progressPath = `/users/student-1/progress/${module.id}`.replace(/^\//, '');
  const progress = { moduleId: module.id, courseId: 'beginner', status: 'completed', percentage: 100 };
  store.seed(progressPath, progress);
  await writeDraftRevision(store, draftRequest(module), {
    revisionIdFactory: () => 'r1-progress-safe',
  });
  assert.deepEqual(store.read(progressPath), progress);
  assert.equal(store.writes.some((write) => write.path.startsWith('users/')), false);
});

function sourceFiles(root: string): string[] {
  const result: string[] = [];
  for (const entry of readdirSync(root)) {
    const absolute = path.join(root, entry);
    if (statSync(absolute).isDirectory()) result.push(...sourceFiles(absolute));
    else if (/\.[cm]?[jt]sx?$/.test(entry)) result.push(absolute);
  }
  return result;
}

test('client rules remain strict and server writer is not imported by browser source', () => {
  const repositoryRoot = fileURLToPath(new URL('..', import.meta.url));
  const rules = readFileSync(path.join(repositoryRoot, 'firestore.rules'), 'utf8');
  assert.match(rules, /allow update, delete: if false/);
  assert.match(rules, /match \/progress\/\{moduleId\}/);
  assert.match(rules, /isOwner\(userId\)/);

  const browserSource = sourceFiles(path.join(repositoryRoot, 'src'))
    .map((file) => readFileSync(file, 'utf8'))
    .join('\n');
  assert.doesNotMatch(browserSource, /firebase-admin/);
  assert.doesNotMatch(browserSource, /server\/content-import/);
});
