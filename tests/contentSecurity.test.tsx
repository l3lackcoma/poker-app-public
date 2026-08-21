import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  parseInteractiveMessage,
  parseTrustedInteractiveEvent,
  validateImageSource,
  validateInteractivePath,
} from '../src/security/contentSecurity';
import {
  ImageBlock,
  InfographicBlock,
  renderInlineMarkdown,
} from '../src/components/module/blocks/BlockRenderers';
import { InteractiveExample } from '../src/components/interactive/InteractiveExample';
import { InteractiveExampleBlockData } from '../src/types';

const safeExampleBlock: InteractiveExampleBlockData = {
  id: 'interactive-test',
  type: 'interactive-example',
  exampleId: 'example-test',
  htmlPath: '/interactive/custom/exercise.html',
  title: 'Test Exercise',
  description: 'Test description',
  order: 1,
};

const validCompletedMessage = {
  source: 'poker-interactive-example',
  type: 'EXAMPLE_COMPLETED',
  exampleId: 'example-test',
  payload: { totalScore: 85 },
};

test('accepts trusted local interactive paths without requiring index.html', () => {
  assert.equal(
    validateInteractivePath('/interactive/custom/exercise.html'),
    '/interactive/custom/exercise.html'
  );
  assert.equal(
    validateInteractivePath('/interactive/custom/drill?mode=practice#table'),
    '/interactive/custom/drill?mode=practice#table'
  );
});

test('rejects unsafe or malformed interactive sources', () => {
  const rejected = [
    'https://example.com/interactive/exercise.html',
    '//example.com/interactive/exercise.html',
    'javascript:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    '/interactive/../admin',
    '/interactive/%2e%2e/admin',
    '/interactive/%252e%252e/admin',
    '/interactive/exercise.html?mode=%E0%A4%A',
    '/interactive/exercise%00.html',
    '/interactive\\exercise.html',
    '/interactive/%E0%A4%A',
    ' /interactive/exercise.html',
  ];

  for (const source of rejected) {
    assert.equal(validateInteractivePath(source), null, source);
  }
});

test('allows local and credential-free HTTPS image sources', () => {
  assert.equal(validateImageSource('/assets/poker/table.png'), '/assets/poker/table.png');
  assert.equal(
    validateImageSource('https://images.example.com/table.png'),
    'https://images.example.com/table.png'
  );
  assert.equal(
    validateImageSource(
      'https://firebasestorage.googleapis.com/v0/b/project.appspot.com/o/table.png?alt=media'
    ),
    'https://firebasestorage.googleapis.com/v0/b/project.appspot.com/o/table.png?alt=media'
  );
});

test('rejects dangerous, credential-bearing, and malformed image sources', () => {
  const rejected = [
    'javascript:alert(1)',
    'data:image/svg+xml,<svg onload=alert(1)>',
    '//images.example.com/table.png',
    'https://user:password@images.example.com/table.png',
    'http://images.example.com/table.png',
    '/assets/../private/image.png',
    '/assets/image%00.png',
    'https://',
  ];

  for (const source of rejected) {
    assert.equal(validateImageSource(source), null, source);
  }
});

test('ignores unknown message types and invalid event payloads', () => {
  assert.equal(
    parseInteractiveMessage({ ...validCompletedMessage, type: 'ADMIN_ACTION' }),
    null
  );
  assert.equal(
    parseInteractiveMessage({
      ...validCompletedMessage,
      payload: { totalScore: Number.POSITIVE_INFINITY },
    }),
    null
  );
  assert.equal(
    parseInteractiveMessage({ ...validCompletedMessage, payload: { totalScore: 101 } }),
    null
  );
  assert.equal(
    parseInteractiveMessage({
      source: 'poker-interactive-example',
      type: 'SCORE_UPDATED',
      exampleId: 'example-test',
      payload: { percentage: 50, correctCount: 2, totalAttempts: 1 },
    }),
    null
  );
});

test('binds accepted messages to the exact opaque-origin iframe source', () => {
  const expectedSource = {} as MessageEventSource;
  const otherSource = {} as MessageEventSource;

  assert.equal(
    parseTrustedInteractiveEvent(
      { source: otherSource, origin: 'null', data: validCompletedMessage },
      expectedSource
    ),
    null
  );
  assert.equal(
    parseTrustedInteractiveEvent(
      { source: expectedSource, origin: 'https://example.com', data: validCompletedMessage },
      expectedSource
    ),
    null
  );

  const accepted = parseTrustedInteractiveEvent(
    { source: expectedSource, origin: 'null', data: validCompletedMessage },
    expectedSource
  );
  assert.equal(accepted?.type, 'EXAMPLE_COMPLETED');
  assert.equal(accepted?.score, 85);
});

test('renders Markdown formatting while escaping dangerous raw HTML', () => {
  const markup = renderToStaticMarkup(
    <p>
      {renderInlineMarkdown(
        '<img src=x onerror="alert(1)"> **bold** *italic* `code`'
      )}
    </p>
  );

  assert.match(markup, /&lt;img src=x onerror=&quot;alert\(1\)&quot;&gt;/);
  assert.doesNotMatch(markup, /<img/);
  assert.match(markup, /<strong/);
  assert.match(markup, /<em/);
  assert.match(markup, /<code/);
});

test('renders only validated image URLs', () => {
  const unsafeMarkup = renderToStaticMarkup(
    <ImageBlock
      block={{
        id: 'image-test',
        type: 'image',
        src: 'javascript:alert(1)',
        alt: 'Unsafe image',
        order: 1,
      }}
    />
  );
  assert.doesNotMatch(unsafeMarkup, /<img/);
  assert.match(unsafeMarkup, /Image unavailable/);
});

test('renders a validated asset-backed infographic with alt text and caption', () => {
  const markup = renderToStaticMarkup(
    <InfographicBlock
      block={{
        id: 'infographic-safe',
        type: 'infographic',
        order: 1,
        infographicType: 'custom',
        title: 'Placeholder infographic',
        src: 'https://cdn.example.com/placeholder.webp',
        alt: 'Placeholder chart alternative text',
        caption: 'Placeholder caption',
      }}
    />
  );

  assert.match(markup, /<img/);
  assert.match(markup, /src="https:\/\/cdn\.example\.com\/placeholder\.webp"/);
  assert.match(markup, /alt="Placeholder chart alternative text"/);
  assert.match(markup, /Placeholder caption/);
});

test('keeps existing native infographic variants rendering', () => {
  const markup = renderToStaticMarkup(
    <InfographicBlock
      block={{
        id: 'infographic-native',
        type: 'infographic',
        order: 1,
        infographicType: 'hand_ranks',
        title: 'Native hand ranks',
      }}
    />
  );

  assert.match(markup, /Royal Flush/);
  assert.doesNotMatch(markup, /Infographic unavailable/);
});

test('does not render a dangerous infographic source', () => {
  const markup = renderToStaticMarkup(
    <InfographicBlock
      block={{
        id: 'infographic-unsafe',
        type: 'infographic',
        order: 1,
        infographicType: 'custom',
        title: 'Unsafe infographic',
        src: 'javascript:alert(1)',
        alt: 'Unsafe source',
      }}
    />
  );

  assert.doesNotMatch(markup, /<img/);
  assert.doesNotMatch(markup, /javascript:/);
  assert.match(markup, /Infographic unavailable/);
});

test('uses only allow-scripts and renders no iframe for an unsafe path', () => {
  const safeMarkup = renderToStaticMarkup(<InteractiveExample block={safeExampleBlock} />);
  assert.match(safeMarkup, /sandbox="allow-scripts"/);
  assert.doesNotMatch(safeMarkup, /allow-same-origin|allow-forms|allow-popups/);

  const unsafeMarkup = renderToStaticMarkup(
    <InteractiveExample
      block={{ ...safeExampleBlock, htmlPath: 'https://example.com/exercise.html' }}
    />
  );
  assert.doesNotMatch(unsafeMarkup, /<iframe/);
  assert.match(unsafeMarkup, /Unsafe interactive path rejected/);
});
