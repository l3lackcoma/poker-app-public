import type { ContentBlock } from './schemas';

export const POKER_TERMINOLOGY_VERSION = 'poker-terminology/v1' as const;
export const POKER_TOKEN_ID_PATTERN = /^[A-Z][A-Z0-9_]*$/;

export type PokerTerminologyPolicy = 'protected' | 'policy-controlled';
export type PokerTermDirectionBehavior = 'ltr-isolate' | 'language-context';
export type PokerTermCategory =
  | 'position'
  | 'positional'
  | 'participant'
  | 'action'
  | 'street'
  | 'metric'
  | 'hand-draw'
  | 'strategy'
  | 'board-texture';

export interface PokerTermDefinition {
  id: string;
  canonicalDisplay: string;
  category: PokerTermCategory;
  policy: PokerTerminologyPolicy;
  glossaryDefinitionKey: string;
  directionBehavior: PokerTermDirectionBehavior;
}

function term<const Id extends string, const Display extends string>(
  id: Id,
  canonicalDisplay: Display,
  category: PokerTermCategory,
  policy: PokerTerminologyPolicy = 'protected',
  directionBehavior: PokerTermDirectionBehavior = 'ltr-isolate'
): PokerTermDefinition & { id: Id; canonicalDisplay: Display } {
  return {
    id,
    canonicalDisplay,
    category,
    policy,
    glossaryDefinitionKey: `poker.terms.${id.toLowerCase()}`,
    directionBehavior,
  };
}

/**
 * Source-neutral v1 poker vocabulary. Stable IDs, rather than translated
 * labels, are the identity used by curriculum and future Trainer exports.
 * Ordinary instructional prose deliberately does not belong in this registry.
 */
export const POKER_TERMINOLOGY = [
  term('UTG', 'UTG', 'position'),
  term('UTG_1', 'UTG+1', 'position'),
  term('UTG_2', 'UTG+2', 'position'),
  term('LJ', 'LJ', 'position'),
  term('HJ', 'HJ', 'position'),
  term('CO', 'CO', 'position'),
  term('BTN', 'BTN', 'position'),
  term('SB', 'SB', 'position'),
  term('BB', 'BB', 'position'),
  term('IP', 'IP', 'positional'),
  term('OOP', 'OOP', 'positional'),
  term('HERO', 'Hero', 'participant', 'policy-controlled'),
  term('VILLAIN', 'Villain', 'participant', 'policy-controlled'),
  term('BB_UNIT', 'bb', 'metric'),
  term('CHECK', 'Check', 'action', 'policy-controlled'),
  term('BET', 'Bet', 'action', 'policy-controlled'),
  term('CALL', 'Call', 'action', 'policy-controlled'),
  term('FOLD', 'Fold', 'action', 'policy-controlled'),
  term('RAISE', 'Raise', 'action', 'policy-controlled'),
  term('ALL_IN', 'All-in', 'action'),
  term('OPEN', 'Open', 'action', 'policy-controlled'),
  term('TWO_BET', '2-bet', 'action'),
  term('THREE_BET', '3-bet', 'action'),
  term('FOUR_BET', '4-bet', 'action'),
  term('FIVE_BET', '5-bet', 'action'),
  term('LIMP', 'limp', 'action', 'policy-controlled'),
  term('ISO', 'iso', 'action'),
  term('CONTINUATION_BET', 'c-bet', 'action'),
  term('DONK_BET', 'donk bet', 'action', 'policy-controlled'),
  term('PROBE', 'probe', 'action', 'policy-controlled'),
  term('DELAYED_CONTINUATION_BET', 'delayed c-bet', 'action'),
  term('OVERBET', 'overbet', 'action', 'policy-controlled'),
  term('BLOCK_BET', 'block bet', 'action', 'policy-controlled'),
  term('CHECK_CALL', 'check-call', 'action', 'policy-controlled'),
  term('CHECK_FOLD', 'check-fold', 'action', 'policy-controlled'),
  term('CHECK_RAISE', 'check-raise', 'action', 'policy-controlled'),
  term('BET_CALL', 'bet-call', 'action', 'policy-controlled'),
  term('BET_FOLD', 'bet-fold', 'action', 'policy-controlled'),
  term('BET_RAISE', 'bet-raise', 'action', 'policy-controlled'),
  term('PREFLOP', 'Preflop', 'street', 'policy-controlled'),
  term('FLOP', 'Flop', 'street', 'policy-controlled'),
  term('TURN', 'Turn', 'street', 'policy-controlled'),
  term('RIVER', 'River', 'street', 'policy-controlled'),
  term('POT', 'Pot', 'metric', 'policy-controlled'),
  term('STACK', 'Stack', 'metric', 'policy-controlled'),
  term('EFFECTIVE_STACK', 'Effective stack', 'metric', 'policy-controlled'),
  term('EV', 'EV', 'metric'),
  term('EQUITY', 'Equity', 'metric', 'policy-controlled'),
  term('FOLD_EQUITY', 'Fold equity', 'metric', 'policy-controlled'),
  term('SPR', 'SPR', 'metric'),
  term('POT_ODDS', 'Pot odds', 'metric', 'policy-controlled'),
  term('TOP_PAIR', 'TP', 'hand-draw'),
  term('TWO_PAIR', '2P', 'hand-draw'),
  term('SET', 'set', 'hand-draw', 'policy-controlled'),
  term('TRIPS', 'trips', 'hand-draw', 'policy-controlled'),
  term('FLUSH_DRAW', 'FD', 'hand-draw'),
  term('NUT_FLUSH_DRAW', 'NFD', 'hand-draw'),
  term('OESD', 'OESD', 'hand-draw'),
  term('GUTSHOT', 'GS', 'hand-draw'),
  term('COMBO_DRAW', 'combo draw', 'hand-draw', 'policy-controlled'),
  term('OVERCARDS', 'overcards', 'hand-draw', 'policy-controlled'),
  term('VALUE_BET', 'value bet', 'strategy', 'policy-controlled'),
  term('BLUFF', 'bluff', 'strategy', 'policy-controlled'),
  term('SEMI_BLUFF', 'semi-bluff', 'strategy', 'policy-controlled'),
  term('THIN_VALUE', 'thin value', 'strategy', 'policy-controlled'),
  term('PROTECTION', 'protection', 'strategy', 'policy-controlled'),
  term('POT_CONTROL', 'pot control', 'strategy', 'policy-controlled'),
  term('RANGE', 'Range', 'strategy', 'policy-controlled'),
  term('POLARIZED', 'polarized', 'strategy', 'policy-controlled'),
  term('MERGED', 'merged', 'strategy', 'policy-controlled'),
  term('BLOCKER', 'Blocker', 'strategy', 'policy-controlled'),
  term('UNBLOCK', 'unblock', 'strategy', 'policy-controlled'),
  term('RANGE_ADVANTAGE', 'range advantage', 'strategy', 'policy-controlled'),
  term('NUT_ADVANTAGE', 'nut advantage', 'strategy', 'policy-controlled'),
  term('RAINBOW', 'rainbow', 'board-texture', 'policy-controlled'),
  term('TWO_TONE', 'two-tone', 'board-texture', 'policy-controlled'),
  term('MONOTONE', 'monotone', 'board-texture', 'policy-controlled'),
  term('PAIRED', 'paired', 'board-texture', 'policy-controlled'),
  term('CONNECTED', 'connected', 'board-texture', 'policy-controlled'),
  term('DRY', 'dry', 'board-texture', 'policy-controlled'),
  term('WET', 'wet', 'board-texture', 'policy-controlled'),
] as const satisfies ReadonlyArray<PokerTermDefinition>;

export const POKER_TERMINOLOGY_REGISTRY = Object.freeze({
  version: POKER_TERMINOLOGY_VERSION,
  terms: POKER_TERMINOLOGY,
});

export type PokerTermId = (typeof POKER_TERMINOLOGY)[number]['id'];

const TERM_BY_ID = new Map<string, PokerTermDefinition>(
  POKER_TERMINOLOGY.map((definition) => [definition.id, definition])
);

export function getPokerTerm(termId: string): PokerTermDefinition | undefined {
  return TERM_BY_ID.get(termId);
}

export type PokerTokenIssueCode = 'malformed-poker-token' | 'unknown-poker-term-id';

export interface PokerTokenIssue {
  code: PokerTokenIssueCode;
  index: number;
  token: string;
  termId?: string;
}

export type PokerTextSegment =
  | { type: 'text'; value: string }
  | { type: 'poker-term'; value: string; definition: PokerTermDefinition };

export interface PokerTokenAnalysis {
  segments: PokerTextSegment[];
  termIds: string[];
  issues: PokerTokenIssue[];
}

/** Parses only the reserved exact form `{POKER:STABLE_ID}`. */
export function analyzePokerTokens(text: string): PokerTokenAnalysis {
  const segments: PokerTextSegment[] = [];
  const termIds: string[] = [];
  const issues: PokerTokenIssue[] = [];
  let cursor = 0;

  while (cursor < text.length) {
    const candidateOffset = text.slice(cursor).search(/\{\s*poker/i);
    const tokenStart = candidateOffset < 0 ? -1 : cursor + candidateOffset;
    if (tokenStart < 0) {
      if (cursor < text.length) segments.push({ type: 'text', value: text.slice(cursor) });
      break;
    }
    if (tokenStart > cursor) {
      segments.push({ type: 'text', value: text.slice(cursor, tokenStart) });
    }

    const tokenEnd = text.indexOf('}', tokenStart + 1);
    if (tokenEnd < 0) {
      const token = text.slice(tokenStart);
      issues.push({ code: 'malformed-poker-token', index: tokenStart, token });
      segments.push({ type: 'text', value: token });
      break;
    }

    const token = text.slice(tokenStart, tokenEnd + 1);
    const termId = token.startsWith('{POKER:') ? token.slice(7, -1) : '';
    if (!POKER_TOKEN_ID_PATTERN.test(termId)) {
      issues.push({ code: 'malformed-poker-token', index: tokenStart, token });
      segments.push({ type: 'text', value: token });
    } else {
      const definition = getPokerTerm(termId);
      if (!definition) {
        issues.push({ code: 'unknown-poker-term-id', index: tokenStart, token, termId });
        segments.push({ type: 'text', value: token });
      } else {
        termIds.push(termId);
        segments.push({ type: 'poker-term', value: token, definition });
      }
    }
    cursor = tokenEnd + 1;
  }

  return { segments, termIds, issues };
}

export function pokerTokenValidationMessage(text: string): string | null {
  const first = analyzePokerTokens(text).issues[0];
  if (!first) return null;
  return first.code === 'unknown-poker-term-id'
    ? `Unknown poker term ID "${first.termId}" in ${first.token}`
    : `Malformed poker token ${first.token}`;
}

function blockTranslatableText(block: ContentBlock): string[] {
  switch (block.type) {
    case 'heading':
      return [block.title, block.subtitle ?? ''];
    case 'text':
      return [block.content];
    case 'image':
      return [block.alt, block.caption ?? ''];
    case 'infographic':
      return [block.title, block.alt ?? '', block.caption ?? ''];
    case 'interactive-example':
      return [
        block.title,
        block.description,
        block.question ?? '',
        block.tablePosition ?? '',
        block.explanation ?? '',
      ];
    case 'poker-tip':
      return [block.title ?? '', block.tip, block.authorNote ?? ''];
    case 'warning':
      return [block.title ?? '', block.message];
    case 'key-concept':
      return [block.concept, block.takeaway];
    case 'summary':
      return [block.title ?? '', ...block.bullets];
    case 'divider':
      return [];
  }
}

export function pokerTokenCountsForBlock(block: ContentBlock): ReadonlyMap<string, number> {
  const counts = new Map<string, number>();
  for (const text of blockTranslatableText(block)) {
    for (const termId of analyzePokerTokens(text).termIds) {
      counts.set(termId, (counts.get(termId) ?? 0) + 1);
    }
  }
  return counts;
}

export interface PokerTokenParityDifference {
  termId: string;
  sourceCount: number;
  translationCount: number;
}

export function comparePokerTokenParity(
  source: ContentBlock,
  translation: ContentBlock
): PokerTokenParityDifference[] {
  const sourceCounts = pokerTokenCountsForBlock(source);
  const translationCounts = pokerTokenCountsForBlock(translation);
  const ids = new Set([...sourceCounts.keys(), ...translationCounts.keys()]);
  return [...ids]
    .sort()
    .flatMap((termId) => {
      const sourceCount = sourceCounts.get(termId) ?? 0;
      const translationCount = translationCounts.get(termId) ?? 0;
      return sourceCount === translationCount
        ? []
        : [{ termId, sourceCount, translationCount }];
    });
}
