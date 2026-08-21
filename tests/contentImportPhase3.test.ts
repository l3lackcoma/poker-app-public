import assert from 'node:assert/strict';
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test, { type TestContext } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  computeLocalizedRevisionChecksum,
  stableStringify,
} from '../src/content/import/checksum';
import { parseContentCliArguments } from '../src/content/import/cliArguments';
import {
  createImportPlan,
  type ExistingTranslationPlanningState,
  type ImportPlanningReadSource,
  type ModuleInvariantState,
} from '../src/content/import/planner';
import type { ImportPlanningEnvironment } from '../src/content/import/types';
import { validateImportTarget } from '../src/content/import/validator';
import { moduleImportV1Schema, type ModuleImportV1 } from '../src/content/schemas';

interface TestWorkspace {
  root: string;
  contentRoot: string;
  publicRoot: string;
}

function createWorkspace(context: TestContext): TestWorkspace {
  const root = mkdtempSync(path.join(tmpdir(), 'poker-content-phase3-'));
  const contentRoot = path.join(root, 'content');
  const publicRoot = path.join(root, 'public');
  mkdirSync(contentRoot, { recursive: true });
  mkdirSync(publicRoot, { recursive: true });
  context.after(() => rmSync(root, { recursive: true, force: true }));
  return { root, contentRoot, publicRoot };
}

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
    blocks: [
      { id: 'heading-01', order: 1, type: 'heading', level: 1, title: 'Heading' },
      { id: 'text-01', order: 2, type: 'text', content: 'Placeholder text' },
    ],
    ...overrides,
  });
}

function writeJson(absolutePath: string, value: unknown): void {
  mkdirSync(path.dirname(absolutePath), { recursive: true });
  writeFileSync(absolutePath, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
}

function portableRelative(from: string, to: string): string {
  return path.relative(from, to).replaceAll(path.sep, '/');
}

function writeModule(
  workspace: TestWorkspace,
  module: ModuleImportV1,
  pathIdentity: Pick<ModuleImportV1, 'courseId' | 'id' | 'language'> = module
): string {
  const file = path.join(
    workspace.contentRoot,
    pathIdentity.courseId,
    pathIdentity.id,
    `${pathIdentity.language}.json`
  );
  writeJson(file, module);
  return file;
}

function validate(workspace: TestWorkspace, target: string) {
  return validateImportTarget(target, {
    contentRoot: workspace.contentRoot,
    publicRoot: workspace.publicRoot,
  });
}

function codes(report: ReturnType<typeof validateImportTarget>): Set<string> {
  return new Set(report.issues.map((candidate) => candidate.code));
}

function invariant(module: ModuleImportV1): ModuleInvariantState {
  return {
    id: module.id,
    courseId: module.courseId,
    moduleNumber: module.moduleNumber,
    order: module.order,
    estimatedMinutes: module.estimatedMinutes,
    difficulty: module.difficulty,
    access: module.access,
  };
}

function emptyState(module: ModuleImportV1, includeBase = false): ExistingTranslationPlanningState {
  return {
    base: includeBase ? invariant(module) : null,
    descriptorExists: false,
    draftRevisionId: null,
    publishedRevisionId: null,
    draftChecksum: null,
    publishedChecksum: null,
  };
}

const MOCK_ENVIRONMENT: ImportPlanningEnvironment = {
  projectId: 'phase3-test',
  databaseId: '(default)',
  mode: 'mock',
};

test('validates one canonical module/language file and reports its checksum', (context) => {
  const workspace = createWorkspace(context);
  const file = writeModule(workspace, moduleFixture());
  const report = validate(workspace, file);

  assert.equal(report.summary.errors, 0);
  assert.equal(report.summary.valid, 1);
  assert.match(report.items[0].checksum ?? '', /^[a-f0-9]{64}$/);
  assert.ok(codes(report).has('revision-size-ok'));
});

test('rejects noncanonical module paths and path/body identity mismatches', (context) => {
  const workspace = createWorkspace(context);
  const nested = path.join(workspace.contentRoot, 'loose.json');
  writeJson(nested, moduleFixture());
  assert.ok(codes(validate(workspace, nested)).has('noncanonical-module-path'));

  const mismatched = writeModule(workspace, moduleFixture(), {
    courseId: 'beginner',
    id: 'beginner-02',
    language: 'en',
  });
  assert.ok(codes(validate(workspace, mismatched)).has('path-module-mismatch'));
});

test('rejects unsupported path languages, malformed JSON, and unknown schema fields', (context) => {
  const workspace = createWorkspace(context);
  const unsupported = path.join(workspace.contentRoot, 'beginner', 'beginner-01', 'it.json');
  writeJson(unsupported, { ...moduleFixture(), language: 'it' });
  assert.ok(codes(validate(workspace, unsupported)).has('unsupported-language'));

  const malformed = path.join(workspace.contentRoot, 'beginner', 'beginner-02', 'en.json');
  mkdirSync(path.dirname(malformed), { recursive: true });
  writeFileSync(malformed, '{not json', 'utf8');
  assert.ok(codes(validate(workspace, malformed)).has('json-malformed'));

  const unknown = path.join(workspace.contentRoot, 'beginner', 'beginner-03', 'en.json');
  writeJson(unknown, { ...moduleFixture({ id: 'beginner-03', moduleNumber: 3, order: 3 }), typo: true });
  assert.ok(codes(validate(workspace, unknown)).has('schema-invalid'));
});

test('strict batch manifests accept file references but reject inline objects, empty lists, and duplicates', (context) => {
  const workspace = createWorkspace(context);
  writeModule(workspace, moduleFixture());
  const manifest = path.join(workspace.contentRoot, 'batches', 'example.json');

  writeJson(manifest, {
    schemaVersion: 1,
    batchName: 'valid-batch',
    files: ['../beginner/beginner-01/en.json'],
  });
  assert.equal(validate(workspace, manifest).summary.errors, 0);

  writeJson(manifest, { schemaVersion: 1, batchName: 'inline', files: [moduleFixture()] });
  assert.ok(codes(validate(workspace, manifest)).has('schema-invalid'));

  writeJson(manifest, { schemaVersion: 1, batchName: 'empty', files: [] });
  assert.ok(codes(validate(workspace, manifest)).has('schema-invalid'));

  writeJson(manifest, {
    schemaVersion: 1,
    batchName: 'duplicate',
    files: ['../beginner/beginner-01/en.json', '../beginner/beginner-01/en.json'],
  });
  const duplicateReport = validate(workspace, manifest);
  assert.ok(codes(duplicateReport).has('duplicate-manifest-entry'));
  assert.equal(duplicateReport.items.length, 2);

  writeJson(manifest, {
    schemaVersion: 1,
    batchName: 'backslash',
    files: ['..\\beginner\\beginner-01\\en.json'],
  });
  assert.ok(codes(validate(workspace, manifest)).has('schema-invalid'));
});

test('batch paths cannot escape content root and missing files produce useful partial items', (context) => {
  const workspace = createWorkspace(context);
  const manifest = path.join(workspace.contentRoot, 'batches', 'unsafe.json');
  writeJson(manifest, {
    schemaVersion: 1,
    batchName: 'unsafe-batch',
    files: ['../../outside.json', '../beginner/beginner-01/en.json'],
  });

  const report = validate(workspace, manifest);
  assert.ok(codes(report).has('path-outside-root'));
  assert.ok(codes(report).has('path-missing'));
  assert.equal(report.items.length, 2);
  assert.equal(report.summary.invalid, 2);
});

test('detects duplicate module/language pairs and duplicate course order across different modules', (context) => {
  const workspace = createWorkspace(context);
  const one = writeModule(workspace, moduleFixture());
  const duplicateIdentity = writeModule(
    workspace,
    moduleFixture(),
    { courseId: 'beginner', id: 'beginner-02', language: 'en' }
  );
  const duplicateOrder = writeModule(
    workspace,
    moduleFixture({ id: 'beginner-03', moduleNumber: 3, order: 1 })
  );
  const manifest = path.join(workspace.contentRoot, 'batches', 'duplicates.json');
  writeJson(manifest, {
    schemaVersion: 1,
    batchName: 'duplicate-identities',
    files: [
      portableRelative(path.dirname(manifest), one),
      portableRelative(path.dirname(manifest), duplicateIdentity),
      portableRelative(path.dirname(manifest), duplicateOrder),
    ],
  });

  const reportCodes = codes(validate(workspace, manifest));
  assert.ok(reportCodes.has('duplicate-module-language'));
  assert.ok(reportCodes.has('duplicate-course-order'));
});

test('translations may localize content but language-neutral invariant conflicts are errors', (context) => {
  const workspace = createWorkspace(context);
  const english = writeModule(workspace, moduleFixture());
  const frenchModule = moduleFixture({
    language: 'fr',
    title: 'Titre fictif',
    description: 'Description fictive',
    slug: 'module-fictif',
  });
  const french = writeModule(workspace, frenchModule);
  const manifest = path.join(workspace.contentRoot, 'batches', 'translations.json');
  writeJson(manifest, {
    schemaVersion: 1,
    batchName: 'translations',
    files: [portableRelative(path.dirname(manifest), english), portableRelative(path.dirname(manifest), french)],
  });
  assert.equal(validate(workspace, manifest).summary.errors, 0);

  writeJson(french, { ...frenchModule, estimatedMinutes: 99 });
  assert.ok(codes(validate(workspace, manifest)).has('translation-invariant-conflict'));
});

test('translation block alignment differences remain warnings, not errors', (context) => {
  const workspace = createWorkspace(context);
  const english = writeModule(workspace, moduleFixture());
  const french = writeModule(
    workspace,
    moduleFixture({
      language: 'fr',
      blocks: [
        { id: 'different', order: 1, type: 'text', content: 'Texte fictif' },
      ],
    })
  );
  const manifest = path.join(workspace.contentRoot, 'batches', 'alignment.json');
  writeJson(manifest, {
    schemaVersion: 1,
    batchName: 'alignment',
    files: [portableRelative(path.dirname(manifest), english), portableRelative(path.dirname(manifest), french)],
  });

  const report = validate(workspace, manifest);
  assert.equal(report.summary.errors, 0);
  assert.ok(report.summary.warnings >= 2);
  assert.ok([...codes(report)].some((code) => code.startsWith('translation-')));
});

test('translation batch validation enforces semantic poker-token parity by stable block ID', (context) => {
  const workspace = createWorkspace(context);
  const englishModule = moduleFixture({
    blocks: [
      { id: 'text-01', order: 1, type: 'text', content: 'Play {POKER:BTN} against {POKER:BB}.' },
    ],
  });
  const frenchModule = moduleFixture({
    language: 'fr',
    slug: 'module-fictif',
    title: 'Titre fictif',
    description: 'Description fictive',
    blocks: [
      { id: 'text-01', order: 1, type: 'text', content: 'Jouez {POKER:BTN} contre {POKER:BB}.' },
    ],
  });
  const english = writeModule(workspace, englishModule);
  const french = writeModule(workspace, frenchModule);
  const manifest = path.join(workspace.contentRoot, 'batches', 'token-parity.json');
  writeJson(manifest, {
    schemaVersion: 1,
    batchName: 'token-parity',
    files: [portableRelative(path.dirname(manifest), english), portableRelative(path.dirname(manifest), french)],
  });

  assert.equal(validate(workspace, manifest).summary.errors, 0);
  writeJson(french, {
    ...frenchModule,
    blocks: [{ id: 'text-01', order: 1, type: 'text', content: 'Jouez {POKER:BTN}.' }],
  });
  const report = validate(workspace, manifest);
  assert.ok(codes(report).has('translation-poker-token-parity-difference'));
  assert.ok(report.issues.some(({ severity }) => severity === 'ERROR'));
});

test('duplicate block IDs and orders are reported with block context', (context) => {
  const workspace = createWorkspace(context);
  const raw = structuredClone(moduleFixture()) as ModuleImportV1;
  raw.blocks[1].id = raw.blocks[0].id;
  raw.blocks[1].order = raw.blocks[0].order;
  const file = path.join(workspace.contentRoot, 'beginner', 'beginner-01', 'en.json');
  writeJson(file, raw);

  const report = validate(workspace, file);
  assert.ok(codes(report).has('duplicate-block-id'));
  assert.ok(codes(report).has('duplicate-block-order'));
  assert.ok(report.issues.some((candidate) => candidate.blockId === raw.blocks[1].id));
});

test('valid local image and interactive files pass, while external HTTPS images are not fetched', (context) => {
  const workspace = createWorkspace(context);
  const image = path.join(workspace.publicRoot, 'images', 'module-01', 'chart.webp');
  const exercise = path.join(workspace.publicRoot, 'interactive', 'module-01', 'exercise.html');
  writeJson(image, { placeholder: true });
  mkdirSync(path.dirname(exercise), { recursive: true });
  writeFileSync(exercise, '<!doctype html><title>placeholder</title>', 'utf8');
  const file = writeModule(
    workspace,
    moduleFixture({
      blocks: [
        { id: 'image-local', order: 1, type: 'image', src: '/images/module-01/chart.webp', alt: 'Placeholder' },
        { id: 'image-remote', order: 2, type: 'image', src: 'https://cdn.invalid/no-network.webp', alt: 'Placeholder' },
        {
          id: 'exercise',
          order: 3,
          type: 'interactive-example',
          exampleId: 'exercise',
          htmlPath: '/interactive/module-01/exercise.html',
          title: 'Exercise',
          description: 'Placeholder exercise',
        },
      ],
    })
  );

  assert.equal(validate(workspace, file).summary.errors, 0);
});

test('missing assets and wrong-case image paths fail consistently on Windows and Linux', (context) => {
  const workspace = createWorkspace(context);
  const actual = path.join(workspace.publicRoot, 'images', 'Charts', 'Range.webp');
  mkdirSync(path.dirname(actual), { recursive: true });
  writeFileSync(actual, 'placeholder', 'utf8');
  const file = writeModule(
    workspace,
    moduleFixture({
      blocks: [
        { id: 'wrong-case', order: 1, type: 'image', src: '/images/charts/range.webp', alt: 'Placeholder' },
        { id: 'missing', order: 2, type: 'image', src: '/images/missing.webp', alt: 'Placeholder' },
      ],
    })
  );

  const reportCodes = codes(validate(workspace, file));
  assert.ok(reportCodes.has('image-path-case-mismatch'));
  assert.ok(reportCodes.has('image-asset-missing'));
});

test('wrong-case module targets fail even on case-insensitive filesystems', (context) => {
  const workspace = createWorkspace(context);
  const file = writeModule(workspace, moduleFixture());
  const wrongCase = file.replace(`${path.sep}beginner-01${path.sep}`, `${path.sep}Beginner-01${path.sep}`);
  const report = validate(workspace, wrongCase);
  assert.ok(codes(report).has('path-case-mismatch'));
});

test('filesystem links cannot escape the content root', (context) => {
  const workspace = createWorkspace(context);
  const outside = path.join(workspace.root, 'outside-module');
  mkdirSync(outside, { recursive: true });
  writeJson(path.join(outside, 'en.json'), moduleFixture());
  const linkedDirectory = path.join(workspace.contentRoot, 'beginner', 'beginner-01');
  mkdirSync(path.dirname(linkedDirectory), { recursive: true });
  try {
    symlinkSync(outside, linkedDirectory, process.platform === 'win32' ? 'junction' : 'dir');
  } catch (error) {
    context.skip(`Filesystem links are unavailable in this environment: ${String(error)}`);
    return;
  }

  assert.ok(
    codes(validate(workspace, path.join(linkedDirectory, 'en.json'))).has('path-outside-root')
  );
});

test('missing and wrong-case interactive files fail without executing HTML', (context) => {
  const workspace = createWorkspace(context);
  const actual = path.join(workspace.publicRoot, 'interactive', 'Module-01', 'Exercise.html');
  mkdirSync(path.dirname(actual), { recursive: true });
  writeFileSync(actual, '<script>throw new Error("must never execute")</script>', 'utf8');
  const file = writeModule(
    workspace,
    moduleFixture({
      blocks: [
        {
          id: 'wrong-case', order: 1, type: 'interactive-example', exampleId: 'one',
          htmlPath: '/interactive/module-01/exercise.html', title: 'One', description: 'Placeholder',
        },
        {
          id: 'missing', order: 2, type: 'interactive-example', exampleId: 'two',
          htmlPath: '/interactive/missing/exercise.html', title: 'Two', description: 'Placeholder',
        },
      ],
    })
  );

  const reportCodes = codes(validate(workspace, file));
  assert.ok(reportCodes.has('interactive-path-case-mismatch'));
  assert.ok(reportCodes.has('interactive-asset-missing'));
});

test('revision sizing warns at 700 KiB and errors at 900 KiB', (context) => {
  const workspace = createWorkspace(context);
  const largeBlocks = (count: number, length: number): ModuleImportV1['blocks'] =>
    Array.from({ length: count }, (_, index) => ({
      id: `text-${index}`,
      order: index + 1,
      type: 'text' as const,
      content: 'x'.repeat(length),
    }));

  const warningFile = writeModule(
    workspace,
    moduleFixture({ blocks: largeBlocks(5, 150_000) })
  );
  assert.ok(codes(validate(workspace, warningFile)).has('revision-size-warning'));

  const errorFile = writeModule(
    workspace,
    moduleFixture({ id: 'beginner-02', moduleNumber: 2, order: 2, blocks: largeBlocks(6, 160_000) })
  );
  assert.ok(codes(validate(workspace, errorFile)).has('revision-size-error'));
});

test('checksums are deterministic across object-key order and ignore volatile import metadata', () => {
  const original = moduleFixture({ tags: ['zeta', 'alpha'] });
  assert.equal(stableStringify({ z: 1, a: { d: 2, b: 3 } }), stableStringify({ a: { b: 3, d: 2 }, z: 1 }));

  const changedMetadata = moduleFixture({
    expectedRevision: 'revision-99',
    published: true,
    estimatedMinutes: 88,
    tags: original.tags,
  });
  assert.equal(
    computeLocalizedRevisionChecksum(original),
    computeLocalizedRevisionChecksum(changedMetadata)
  );

  const reorderedArrays = moduleFixture({
    tags: ['alpha', 'zeta'],
    blocks: [...original.blocks].reverse(),
  });
  assert.equal(
    computeLocalizedRevisionChecksum(original),
    computeLocalizedRevisionChecksum(reorderedArrays)
  );
});

test('checksums change when localized revision content changes', () => {
  const original = moduleFixture();
  assert.notEqual(
    computeLocalizedRevisionChecksum(original),
    computeLocalizedRevisionChecksum(moduleFixture({ title: 'Changed localized title' }))
  );
  assert.notEqual(
    computeLocalizedRevisionChecksum(original),
    computeLocalizedRevisionChecksum(moduleFixture({ blocks: [{ id: 'text', order: 1, type: 'text', content: 'Changed' }] }))
  );
});

test('planner classifies new modules and new translations as CREATE without writing', async (context) => {
  const workspace = createWorkspace(context);
  const module = moduleFixture();
  const report = validate(workspace, writeModule(workspace, module));
  let reads = 0;
  const source: ImportPlanningReadSource = {
    async getExistingTranslationState() {
      reads += 1;
      return emptyState(module);
    },
  };

  const plan = await createImportPlan(report, source, MOCK_ENVIRONMENT);
  assert.equal(plan.items[0].status, 'CREATE');
  assert.equal(plan.noDataWasWritten, true);
  assert.equal(reads, 1);

  source.getExistingTranslationState = async () => emptyState(module, true);
  const translationPlan = await createImportPlan(report, source, MOCK_ENVIRONMENT);
  assert.equal(translationPlan.items[0].status, 'CREATE');
  assert.match(translationPlan.items[0].message, /language translation/);
});

test('planner classifies matching checksum as NO_OP without requiring an overwrite', async (context) => {
  const workspace = createWorkspace(context);
  const module = moduleFixture({ expectedRevision: 'stale-but-no-write-occurs' });
  const report = validate(workspace, writeModule(workspace, module));
  const source: ImportPlanningReadSource = {
    async getExistingTranslationState() {
      return {
        ...emptyState(module, true),
        descriptorExists: true,
        draftRevisionId: 'revision-2',
        draftChecksum: report.items[0].checksum ?? null,
      };
    },
  };
  const plan = await createImportPlan(report, source, MOCK_ENVIRONMENT);
  assert.equal(plan.items[0].status, 'NO_OP');
  assert.ok(plan.issues.some((candidate) => candidate.severity === 'NO-OP'));
});

test('planner classifies changed content with matching expectedRevision as UPDATE_DRAFT', async (context) => {
  const workspace = createWorkspace(context);
  const module = moduleFixture({ expectedRevision: 'revision-2' });
  const report = validate(workspace, writeModule(workspace, module));
  const source: ImportPlanningReadSource = {
    async getExistingTranslationState() {
      return {
        ...emptyState(module, true),
        descriptorExists: true,
        draftRevisionId: 'revision-2',
        draftChecksum: 'different-checksum',
      };
    },
  };
  const plan = await createImportPlan(report, source, MOCK_ENVIRONMENT);
  assert.equal(plan.items[0].status, 'UPDATE_DRAFT');
});

test('stale expectedRevision and base invariant mismatches become CONFLICT', async (context) => {
  const workspace = createWorkspace(context);
  const module = moduleFixture({ expectedRevision: 'revision-1' });
  const report = validate(workspace, writeModule(workspace, module));
  const staleSource: ImportPlanningReadSource = {
    async getExistingTranslationState() {
      return {
        ...emptyState(module, true),
        descriptorExists: true,
        draftRevisionId: 'revision-2',
        draftChecksum: 'different-checksum',
      };
    },
  };
  assert.equal((await createImportPlan(report, staleSource, MOCK_ENVIRONMENT)).items[0].status, 'CONFLICT');

  const invariantSource: ImportPlanningReadSource = {
    async getExistingTranslationState() {
      return {
        ...emptyState(module, true),
        base: { ...invariant(module), estimatedMinutes: 999 },
      };
    },
  };
  assert.equal((await createImportPlan(report, invariantSource, MOCK_ENVIRONMENT)).items[0].status, 'CONFLICT');
});

test('new translations require expectedRevision null and invalid items skip state reads', async (context) => {
  const workspace = createWorkspace(context);
  const module = moduleFixture({ expectedRevision: 'unexpected' });
  const report = validate(workspace, writeModule(workspace, module));
  const source: ImportPlanningReadSource = {
    async getExistingTranslationState() {
      return emptyState(module, true);
    },
  };
  assert.equal((await createImportPlan(report, source, MOCK_ENVIRONMENT)).items[0].status, 'CONFLICT');

  const invalidFile = path.join(workspace.contentRoot, 'beginner', 'beginner-02', 'en.json');
  mkdirSync(path.dirname(invalidFile), { recursive: true });
  writeFileSync(invalidFile, '{}', 'utf8');
  const invalidReport = validate(workspace, invalidFile);
  let reads = 0;
  const countingSource: ImportPlanningReadSource = {
    async getExistingTranslationState() {
      reads += 1;
      return emptyState(module);
    },
  };
  const invalidPlan = await createImportPlan(invalidReport, countingSource, MOCK_ENVIRONMENT);
  assert.equal(invalidPlan.items[0].status, 'INVALID');
  assert.equal(reads, 0);
});

test('planning read failures are INVALID and retain the no-write guarantee', async (context) => {
  const workspace = createWorkspace(context);
  const report = validate(workspace, writeModule(workspace, moduleFixture()));
  const source: ImportPlanningReadSource = {
    async getExistingTranslationState() {
      throw new Error('permission denied');
    },
  };
  const plan = await createImportPlan(report, source, MOCK_ENVIRONMENT);
  assert.equal(plan.items[0].status, 'INVALID');
  assert.equal(plan.noDataWasWritten, true);
  assert.ok(codes({ ...report, issues: plan.issues }).has('planning-read-failed'));
});

test('a current revision without a readable checksum is INVALID, never an update', async (context) => {
  const workspace = createWorkspace(context);
  const module = moduleFixture({ expectedRevision: 'revision-2' });
  const report = validate(workspace, writeModule(workspace, module));
  const source: ImportPlanningReadSource = {
    async getExistingTranslationState() {
      return {
        ...emptyState(module, true),
        descriptorExists: true,
        draftRevisionId: 'revision-2',
      };
    },
  };
  const plan = await createImportPlan(report, source, MOCK_ENVIRONMENT);
  assert.equal(plan.items[0].status, 'INVALID');
  assert.ok(plan.issues.some((candidate) => candidate.code === 'current-checksum-missing'));
});

test('inconsistent existing descriptor/base state is INVALID', async (context) => {
  const workspace = createWorkspace(context);
  const report = validate(workspace, writeModule(workspace, moduleFixture()));
  const source: ImportPlanningReadSource = {
    async getExistingTranslationState() {
      return {
        base: null,
        descriptorExists: true,
        draftRevisionId: null,
        publishedRevisionId: null,
        draftChecksum: null,
        publishedChecksum: null,
      };
    },
  };
  const plan = await createImportPlan(report, source, MOCK_ENVIRONMENT);
  assert.equal(plan.items[0].status, 'INVALID');
  assert.ok(plan.issues.some((candidate) => candidate.code === 'planning-state-invalid'));
});

test('CLI argument parser rejects unknown, duplicate, missing, traversal-adjacent commit flags', () => {
  assert.deepEqual(parseContentCliArguments(['validate', 'content/file.json', '--json']), {
    command: 'validate', target: 'content/file.json', json: true, help: false,
  });
  assert.throws(() => parseContentCliArguments(['validate']), /required/);
  assert.throws(() => parseContentCliArguments(['validate', 'one', 'two']), /second target/);
  assert.throws(() => parseContentCliArguments(['validate', 'one', '--json', '--json']), /Duplicate/);
  assert.throws(() => parseContentCliArguments(['plan', 'one', '--commit']), /no write or commit/);
  assert.throws(() => parseContentCliArguments(['erase', 'one']), /Unknown command/);
});

test('Phase 3 runtime sources contain read APIs but no Firestore write capability', () => {
  const repositoryRoot = fileURLToPath(new URL('..', import.meta.url));
  const sourceFiles = [
    'src/content/import/firestorePlanningReader.ts',
    'src/content/import/planner.ts',
    'src/content/import/validator.ts',
    'scripts/content-cli.ts',
  ];
  const combined = sourceFiles
    .map((file) => readFileSync(path.join(repositoryRoot, file), 'utf8'))
    .join('\n');

  for (const forbidden of [
    'setDoc', 'addDoc', 'updateDoc', 'deleteDoc', 'writeBatch', 'runTransaction',
    'firebase-admin', '--commit',
  ]) {
    assert.equal(combined.includes(forbidden), false, `Unexpected write capability: ${forbidden}`);
  }
  assert.match(combined, /getDoc/);
  assert.match(combined, /NO DATA WAS WRITTEN/);
});
