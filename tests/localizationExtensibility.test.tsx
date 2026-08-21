import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  getLanguageDefinition,
  LANGUAGE_REGISTRY,
  SUPPORTED_LANGUAGE_CODES,
} from '../src/content/languages';
import { TRANSLATIONS } from '../src/data/translations';
import {
  analyzePokerTokens,
  comparePokerTokenParity,
  getPokerTerm,
  POKER_TERMINOLOGY,
  POKER_TERMINOLOGY_REGISTRY,
  POKER_TERMINOLOGY_VERSION,
} from '../src/content/pokerTerminology';
import { contentBlockSchema, type ContentBlock } from '../src/content/schemas';
import { compareTranslationAlignment } from '../src/content/validation';
import { renderPokerText } from '../src/components/module/PokerText';
import { renderInlineMarkdown } from '../src/components/module/blocks/BlockRenderers';

test('Persian is canonical RTL metadata while every existing language remains LTR', () => {
  assert.ok(SUPPORTED_LANGUAGE_CODES.includes('fa'));
  assert.equal(getLanguageDefinition('fa').direction, 'rtl');
  for (const language of LANGUAGE_REGISTRY.filter(({ code }) => code !== 'fa')) {
    assert.equal(language.direction, 'ltr', language.code);
  }
  assert.equal(TRANSLATIONS.fa, undefined, 'Phase B.5 must not invent a Persian UI dictionary');
});

test('representative v1 terminology IDs and canonical displays are stable', () => {
  assert.equal(POKER_TERMINOLOGY_VERSION, 'poker-terminology/v1');
  assert.equal(POKER_TERMINOLOGY_REGISTRY.version, POKER_TERMINOLOGY_VERSION);
  const expected = {
    BTN: 'BTN',
    BB: 'BB',
    THREE_BET: '3-bet',
    OOP: 'OOP',
    SPR: 'SPR',
    EV: 'EV',
    NUT_FLUSH_DRAW: 'NFD',
    OESD: 'OESD',
    CONTINUATION_BET: 'c-bet',
  } as const;
  for (const [id, display] of Object.entries(expected)) {
    const definition = getPokerTerm(id);
    assert.equal(definition?.canonicalDisplay, display, id);
    assert.match(definition?.glossaryDefinitionKey ?? '', /^poker\.terms\./);
  }
  assert.equal(new Set(POKER_TERMINOLOGY.map(({ id }) => id)).size, POKER_TERMINOLOGY.length);
  assert.ok(POKER_TERMINOLOGY.every(({ id }) => /^[A-Z][A-Z0-9_]*$/.test(id)));
});

test('semantic tokens render canonical terms with LTR isolation inside Persian prose', () => {
  const markup = renderToStaticMarkup(
    <p dir="rtl">
      {renderPokerText('از {POKER:BTN} در برابر {POKER:BB} یک {POKER:THREE_BET} کنید.')}
    </p>
  );
  assert.match(markup, /data-poker-term="BTN"/);
  assert.match(markup, /data-poker-term="BB"/);
  assert.match(markup, /data-poker-term="THREE_BET"/);
  assert.equal((markup.match(/<bdi[^>]*dir="ltr"/g) ?? []).length, 3);
  assert.match(markup, />3-bet<\/bdi>/);
});

test('structured poker notation is isolated narrowly and ordinary Persian numbers are not', () => {
  const markup = renderToStaticMarkup(
    <p dir="rtl">
      {renderPokerText('مثال ۱۲: A♠ K♠، AhKd، 12bb، SPR 4.2، BTN vs BB و 33%.')}
    </p>
  );
  for (const notation of ['A♠ K♠', 'AhKd', '12bb', 'SPR 4.2', 'BTN vs BB', '33%']) {
    assert.match(markup, new RegExp(`<bdi[^>]*>${notation.replace('.', '\\.')}<\\/bdi>`));
  }
  assert.doesNotMatch(markup, /<bdi[^>]*>۱۲<\/bdi>/);
});

test('malformed, modified, and unknown poker tokens fail validation', () => {
  assert.deepEqual(analyzePokerTokens('{POKER:BTN}').issues, []);
  assert.equal(analyzePokerTokens('{POKER:THREE-BET}').issues[0]?.code, 'malformed-poker-token');
  assert.equal(analyzePokerTokens('{POKER:BTN').issues[0]?.code, 'malformed-poker-token');
  assert.equal(analyzePokerTokens('{poker:BTN}').issues[0]?.code, 'malformed-poker-token');
  assert.equal(analyzePokerTokens('{POKER:NOT_A_TERM}').issues[0]?.code, 'unknown-poker-term-id');

  for (const content of ['Use {POKER:THREE-BET}.', 'Use {POKER:NOT_A_TERM}.']) {
    const result = contentBlockSchema.safeParse({ id: 'text-1', order: 1, type: 'text', content });
    assert.equal(result.success, false, content);
  }
});

test('translation token parity accepts translated prose and rejects missing or added terms', () => {
  const source: ContentBlock = {
    id: 'strategy-1', order: 1, type: 'text',
    content: 'Use {POKER:BTN} to pressure {POKER:BB}.',
  };
  const translated: ContentBlock = {
    id: 'strategy-1', order: 1, type: 'text',
    content: 'از {POKER:BTN} برای فشار بر {POKER:BB} استفاده کنید.',
  };
  assert.deepEqual(comparePokerTokenParity(source, translated), []);
  assert.deepEqual(compareTranslationAlignment(
    { language: 'en', blocks: [source] },
    { language: 'fa', blocks: [translated] }
  ), []);

  const missing = { ...translated, content: 'از {POKER:BTN} استفاده کنید.' };
  const differences = comparePokerTokenParity(source, missing);
  assert.deepEqual(differences, [{ termId: 'BB', sourceCount: 1, translationCount: 0 }]);
  const issues = compareTranslationAlignment(
    { language: 'en', blocks: [source] },
    { language: 'fa', blocks: [missing] }
  );
  assert.equal(issues[0]?.severity, 'error');
  assert.equal(issues[0]?.code, 'poker-token-parity-difference');
});

test('safe Markdown and token rendering never introduce authored raw HTML', () => {
  const markup = renderToStaticMarkup(
    <p>{renderInlineMarkdown('<script>alert(1)</script> **{POKER:EV}**')}</p>
  );
  assert.match(markup, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.doesNotMatch(markup, /<script/);
  assert.match(markup, /<strong/);
  assert.match(markup, /data-poker-term="EV"/);
});
