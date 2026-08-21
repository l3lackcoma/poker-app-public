import React from 'react';
import { analyzePokerTokens } from '../../content/pokerTerminology';

// Narrow poker notation only. Ordinary numbers remain in the surrounding
// language direction so Persian typography is not globally forced to LTR.
const STRUCTURED_POKER_NOTATION =
  /(?:[2-9TJQKA](?:[cdhs♠♥♦♣])\s*){2,}|\b\d+(?:\.\d+)?bb\b|\bSPR\s+\d+(?:\.\d+)?\b|\b(?:UTG(?:\+[12])?|LJ|HJ|CO|BTN|SB|BB|IP|OOP)\s+vs\s+(?:UTG(?:\+[12])?|LJ|HJ|CO|BTN|SB|BB|IP|OOP)\b|\b\d+(?:\.\d+)?%|\b(?:bet|raises?(?:\s+to)?)\s+\d+(?:\.\d+)?(?:bb|%)?\b/gi;

function renderStructuredNotation(text: string, keyPrefix: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  let cursor = 0;
  let sequence = 0;

  for (const match of text.matchAll(STRUCTURED_POKER_NOTATION)) {
    const index = match.index ?? 0;
    if (index > cursor) nodes.push(text.slice(cursor, index));
    nodes.push(
      <bdi
        key={`${keyPrefix}-notation-${sequence}`}
        dir="ltr"
        className="poker-notation"
      >
        {match[0]}
      </bdi>
    );
    sequence += 1;
    cursor = index + match[0].length;
  }
  if (cursor < text.length) nodes.push(text.slice(cursor));
  return nodes;
}

/** Safely renders semantic terms and structured notation without raw HTML. */
export function renderPokerText(text: string, keyPrefix = 'poker-text'): React.ReactNode[] {
  const analysis = analyzePokerTokens(text);
  return analysis.segments.flatMap((segment, index) => {
    if (segment.type === 'text') {
      return renderStructuredNotation(segment.value, `${keyPrefix}-${index}`);
    }
    const { definition } = segment;
    if (definition.directionBehavior === 'ltr-isolate') {
      return [
        <bdi
          key={`${keyPrefix}-term-${index}`}
          dir="ltr"
          className="poker-term"
          data-poker-term={definition.id}
          data-glossary-key={definition.glossaryDefinitionKey}
        >
          {definition.canonicalDisplay}
        </bdi>,
      ];
    }
    return [definition.canonicalDisplay];
  });
}

/** Resolves tokens for attributes such as image alt text, where React nodes are invalid. */
export function pokerTextToPlainText(text: string): string {
  return analyzePokerTokens(text).segments
    .map((segment) =>
      segment.type === 'poker-term' ? segment.definition.canonicalDisplay : segment.value
    )
    .join('');
}
