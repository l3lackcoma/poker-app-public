import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { CONTENT_BLOCK_TYPES } from '../src/content/model';
import {
  LANGUAGE_REGISTRY,
  SUPPORTED_LANGUAGE_CODES,
} from '../src/content/languages';
import {
  contentBlockSchema,
  moduleImportV1Schema,
  type ContentBlock,
  type ModuleImportV1,
} from '../src/content/schemas';
import {
  APPROXIMATE_DOCUMENT_ERROR_BYTES,
  APPROXIMATE_DOCUMENT_WARNING_BYTES,
  assessApproximateFirestoreRevisionSize,
  compareTranslationAlignment,
} from '../src/content/validation';

function readFixture(name: string): unknown {
  const path = fileURLToPath(new URL(`fixtures/content/${name}`, import.meta.url));
  return JSON.parse(readFileSync(path, 'utf8'));
}

function clone<T>(value: T): T {
  return structuredClone(value);
}

function parseFixture(name: string): ModuleImportV1 {
  return moduleImportV1Schema.parse(readFixture(name));
}

function assertInvalid(value: unknown, expectedPath?: string): void {
  const result = moduleImportV1Schema.safeParse(value);
  assert.equal(result.success, false);
  if (!result.success && expectedPath) {
    const paths = result.error.issues.map((issue) => issue.path.join('.'));
    assert.ok(
      paths.includes(expectedPath),
      `Expected issue at ${expectedPath}; received ${paths.join(', ')}`
    );
  }
}

test('canonical registry contains all supported languages', () => {
  assert.deepEqual(SUPPORTED_LANGUAGE_CODES, ['en', 'de', 'es', 'fr', 'fa']);
  assert.deepEqual(
    LANGUAGE_REGISTRY.map(({ code }) => code),
    SUPPORTED_LANGUAGE_CODES
  );
});

test('accepts a valid Beginner module-language fixture', () => {
  const parsed = parseFixture('valid-beginner-en.json');
  assert.equal(parsed.id, 'beginner-07');
  assert.equal(parsed.courseId, 'beginner');
  assert.equal(parsed.moduleNumber, 7);
  assert.equal(parsed.language, 'en');
});

test('accepts an Advanced module within the expanded 40-module range', () => {
  const parsed = parseFixture('valid-advanced-fr.json');
  assert.equal(parsed.id, 'advanced-33');
  assert.equal(parsed.moduleNumber, 33);
  assert.equal(parsed.language, 'fr');
});

test('rejects an invalid or out-of-range stable module ID', () => {
  const fixture = clone(readFixture('valid-beginner-en.json')) as Record<string, unknown>;
  fixture.id = 'beginner-31';
  assertInvalid(fixture, 'id');
});

test('rejects a module/course mismatch', () => {
  const fixture = clone(readFixture('valid-beginner-en.json')) as Record<string, unknown>;
  fixture.courseId = 'advanced';
  assertInvalid(fixture, 'courseId');
});

test('rejects a module-number mismatch', () => {
  const fixture = clone(readFixture('valid-beginner-en.json')) as Record<string, unknown>;
  fixture.moduleNumber = 8;
  assertInvalid(fixture, 'moduleNumber');
});

test('rejects unsupported language codes', () => {
  const fixture = clone(readFixture('valid-beginner-en.json')) as Record<string, unknown>;
  fixture.language = 'it';
  assertInvalid(fixture, 'language');
});

test('rejects access modes that are reserved but not enabled', () => {
  for (const access of ['public', 'premium']) {
    const fixture = clone(readFixture('valid-beginner-en.json')) as Record<string, unknown>;
    fixture.access = access;
    assertInvalid(fixture, 'access');
  }
});

test('rejects unknown module and nested block fields', () => {
  const moduleWithTypo = clone(readFixture('valid-beginner-en.json')) as Record<string, unknown>;
  moduleWithTypo.estmatedMinutes = 20;
  assertInvalid(moduleWithTypo, '');

  const blockWithTypo = clone(readFixture('valid-beginner-en.json')) as {
    blocks: Array<Record<string, unknown>>;
  };
  blockWithTypo.blocks[0].titel = 'Misspelled field';
  assertInvalid(blockWithTypo, 'blocks.0');
});

test('rejects duplicate block IDs with an issue on the offending block', () => {
  const fixture = clone(readFixture('valid-beginner-en.json')) as {
    blocks: Array<Record<string, unknown>>;
  };
  fixture.blocks[1].id = fixture.blocks[0].id;
  assertInvalid(fixture, 'blocks.1.id');
});

test('rejects duplicate block order values with an issue on the offending block', () => {
  const fixture = clone(readFixture('valid-beginner-en.json')) as {
    blocks: Array<Record<string, unknown>>;
  };
  fixture.blocks[1].order = fixture.blocks[0].order;
  assertInvalid(fixture, 'blocks.1.order');
});

test('rejects invalid module and block order values and unreasonable duration', () => {
  const moduleOrder = clone(readFixture('valid-beginner-en.json')) as Record<string, unknown>;
  moduleOrder.order = 31;
  assertInvalid(moduleOrder, 'order');

  const blockOrder = clone(readFixture('valid-beginner-en.json')) as {
    blocks: Array<Record<string, unknown>>;
  };
  blockOrder.blocks[0].order = 0;
  assertInvalid(blockOrder, 'blocks.0.order');

  const duration = clone(readFixture('valid-beginner-en.json')) as Record<string, unknown>;
  duration.estimatedMinutes = 0;
  assertInvalid(duration, 'estimatedMinutes');
});

test('accepts trusted local interactive paths without requiring index.html', () => {
  const parsed = parseFixture('valid-beginner-en.json');
  const interactive = parsed.blocks.find((block) => block.type === 'interactive-example');
  assert.ok(interactive);
  assert.equal(
    interactive.htmlPath,
    '/interactive/beginner/module-07/example-name/exercise.html'
  );
});

test('rejects unsafe interactive paths', () => {
  const unsafePaths = [
    'https://example.com/exercise.html',
    '//example.com/exercise.html',
    '/interactive/../private/exercise.html',
    'javascript:alert(1)',
    'data:text/html,unsafe',
    '/interactive/%E0%A4%A',
  ];

  for (const htmlPath of unsafePaths) {
    const fixture = clone(readFixture('valid-beginner-en.json')) as {
      blocks: Array<Record<string, unknown>>;
    };
    const interactive = fixture.blocks.find((block) => block.type === 'interactive-example');
    assert.ok(interactive);
    interactive.htmlPath = htmlPath;
    assertInvalid(fixture, `blocks.${fixture.blocks.indexOf(interactive)}.htmlPath`);
  }
});

test('accepts valid local and HTTPS image sources', () => {
  const fixture = parseFixture('valid-beginner-en.json');
  const image = fixture.blocks.find((block) => block.type === 'image');
  const infographic = fixture.blocks.find((block) => block.type === 'infographic');
  assert.ok(image && infographic);
  assert.equal(image.src, '/images/beginner/module-07/example.webp');
  assert.equal(infographic.src, 'https://cdn.example.com/placeholder-infographic.webp');
});

test('rejects invalid image and infographic sources', () => {
  const unsafeSources = [
    'javascript:alert(1)',
    'data:image/png;base64,AAAA',
    '//cdn.example.com/image.webp',
    'http://cdn.example.com/image.webp',
    'https://user:pass@cdn.example.com/image.webp',
    '/images/../private/image.webp',
    'https://%',
  ];

  for (const src of unsafeSources) {
    const fixture = clone(readFixture('valid-beginner-en.json')) as {
      blocks: Array<Record<string, unknown>>;
    };
    const image = fixture.blocks.find((block) => block.type === 'image');
    assert.ok(image);
    image.src = src;
    assertInvalid(fixture, `blocks.${fixture.blocks.indexOf(image)}.src`);
  }

  const infographicFixture = clone(readFixture('valid-beginner-en.json')) as {
    blocks: Array<Record<string, unknown>>;
  };
  const infographic = infographicFixture.blocks.find((block) => block.type === 'infographic');
  assert.ok(infographic);
  infographic.src = 'data:image/svg+xml,unsafe';
  assertInvalid(
    infographicFixture,
    `blocks.${infographicFixture.blocks.indexOf(infographic)}.src`
  );
});

test('the discriminated union accepts every supported renderer block type', () => {
  const fixture = parseFixture('valid-beginner-en.json');
  const parsedTypes = new Set<string>();

  for (const block of fixture.blocks) {
    const result = contentBlockSchema.safeParse(block);
    assert.equal(result.success, true, block.type);
    parsedTypes.add(block.type);
  }

  assert.deepEqual([...parsedTypes].sort(), [...CONTENT_BLOCK_TYPES].sort());
});

test('reports a size warning at approximately 700 KiB', () => {
  const result = assessApproximateFirestoreRevisionSize({
    content: 'x'.repeat(APPROXIMATE_DOCUMENT_WARNING_BYTES),
  });
  assert.equal(result.severity, 'warning');
  assert.ok(result.bytes >= APPROXIMATE_DOCUMENT_WARNING_BYTES);
  assert.ok(result.bytes < APPROXIMATE_DOCUMENT_ERROR_BYTES);
});

test('reports a size error at approximately 900 KiB', () => {
  const result = assessApproximateFirestoreRevisionSize({
    content: 'x'.repeat(APPROXIMATE_DOCUMENT_ERROR_BYTES),
  });
  assert.equal(result.severity, 'error');
  assert.ok(result.bytes >= APPROXIMATE_DOCUMENT_ERROR_BYTES);
});

test('translation alignment differences are warning-level and do not fail schemas', () => {
  const sourceBlocks: ContentBlock[] = [
    { id: 'a', type: 'heading', order: 1, level: 1, title: 'Placeholder' },
    { id: 'b', type: 'text', order: 2, content: 'Placeholder' },
    { id: 'c', type: 'divider', order: 3, style: 'line' },
  ];
  const translatedBlocks: ContentBlock[] = [
    { id: 'c', type: 'divider', order: 1, style: 'line' },
    { id: 'a', type: 'text', order: 2, content: 'Texte fictif' },
    { id: 'd', type: 'summary', order: 3, bullets: ['Résumé fictif'] },
  ];

  const warnings = compareTranslationAlignment(
    { language: 'en', blocks: sourceBlocks },
    { language: 'fr', blocks: translatedBlocks }
  );
  const codes = new Set(warnings.map(({ code }) => code));

  assert.deepEqual(
    codes,
    new Set([
      'missing-block-id',
      'extra-block-id',
      'block-type-difference',
      'block-order-difference',
    ])
  );
  assert.ok(warnings.every(({ severity }) => severity === 'warning'));
});
