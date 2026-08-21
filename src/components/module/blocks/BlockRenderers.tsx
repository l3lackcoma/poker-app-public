import React from 'react';
import {
  TextBlockData,
  HeadingBlockData,
  ImageBlockData,
  InfographicBlockData,
  PokerTipBlockData,
  WarningBlockData,
  KeyConceptBlockData,
  SummaryBlockData,
  DividerBlockData,
} from '../../../types';
import { Lightbulb, AlertTriangle, KeyRound, CheckSquare, Layers, ShieldCheck } from 'lucide-react';
import { validateImageSource } from '../../../security/contentSecurity';
import { pokerTextToPlainText, renderPokerText } from '../PokerText';

export function renderInlineMarkdown(text: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const tokenPattern = /(\*\*[^*\n]+?\*\*|`[^`\n]+?`|\*[^*\n]+?\*)/g;
  let cursor = 0;

  for (const match of text.matchAll(tokenPattern)) {
    const index = match.index ?? 0;
    if (index > cursor) {
      nodes.push(...renderPokerText(text.slice(cursor, index), `plain-${index}`));
    }

    const token = match[0];
    if (token.startsWith('**')) {
      nodes.push(
        <strong key={`strong-${index}`} className="text-white font-semibold">
          {renderPokerText(token.slice(2, -2), `strong-${index}`)}
        </strong>
      );
    } else if (token.startsWith('`')) {
      nodes.push(
        <code
          key={`code-${index}`}
          className="bg-slate-800 text-sky-300 px-1.5 py-0.5 rounded text-xs font-mono"
        >
          {renderPokerText(token.slice(1, -1), `code-${index}`)}
        </code>
      );
    } else {
      nodes.push(
        <em key={`em-${index}`} className="italic text-slate-300">
          {renderPokerText(token.slice(1, -1), `em-${index}`)}
        </em>
      );
    }
    cursor = index + token.length;
  }

  if (cursor < text.length) {
    nodes.push(...renderPokerText(text.slice(cursor), `tail-${cursor}`));
  }
  return nodes;
}

export const TextBlock: React.FC<{ block: TextBlockData }> = ({ block }) => {
  // Simple markdown / paragraph split renderer
  const paragraphs = block.content.split('\n\n');

  return (
    <div className="my-5 text-slate-200 text-base sm:text-[16.5px] leading-relaxed space-y-4 font-normal">
      {paragraphs.map((p, idx) => {
        if (p.startsWith('### ')) {
          return (
            <h3 key={idx} className="text-xl font-bold text-slate-100 mt-6 mb-2 tracking-tight">
              {renderPokerText(p.replace('### ', ''), `${block.id}-subheading-${idx}`)}
            </h3>
          );
        }
        if (p.startsWith('* ') || p.startsWith('- ')) {
          const items = p.split('\n');
          return (
            <ul key={idx} className="list-disc list-inside space-y-1.5 ps-2 text-slate-300">
              {items.map((item, i) => (
                <li key={i} className="leading-relaxed">
                  <span>{renderInlineMarkdown(item.replace(/^[*|-]\s+/, ''))}</span>
                </li>
              ))}
            </ul>
          );
        }
        return (
          <p key={idx}>{renderInlineMarkdown(p)}</p>
        );
      })}
    </div>
  );
};

export const HeadingBlock: React.FC<{ block: HeadingBlockData }> = ({ block }) => {
  if (block.level === 1) {
    return (
      <div className="mt-8 mb-4 border-b border-slate-800/80 pb-4">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
          {renderPokerText(block.title, `${block.id}-title`)}
        </h1>
        {block.subtitle && (
          <p className="mt-2 text-sm sm:text-base text-slate-400 font-medium">
            {renderPokerText(block.subtitle, `${block.id}-subtitle`)}
          </p>
        )}
      </div>
    );
  }
  if (block.level === 2) {
    return (
      <div className="mt-6 mb-3">
        <h2 className="text-xl sm:text-2xl font-bold text-slate-100 tracking-tight">
          {renderPokerText(block.title, `${block.id}-title`)}
        </h2>
        {block.subtitle && (
          <p className="mt-1 text-sm text-slate-400">{renderPokerText(block.subtitle, `${block.id}-subtitle`)}</p>
        )}
      </div>
    );
  }
  return (
    <div className="mt-5 mb-2">
      <h3 className="text-lg font-bold text-slate-200">{renderPokerText(block.title, `${block.id}-title`)}</h3>
      {block.subtitle && <p className="text-xs text-slate-400">{renderPokerText(block.subtitle, `${block.id}-subtitle`)}</p>}
    </div>
  );
};

export const ImageBlock: React.FC<{ block: ImageBlockData }> = ({ block }) => {
  const safeSource = validateImageSource(block.src);

  return (
    <figure className="my-7 overflow-hidden rounded-xl border border-slate-800 bg-[#161B22] shadow-xl">
      {safeSource ? (
        <img
          src={safeSource}
          alt={pokerTextToPlainText(block.alt)}
          loading="lazy"
          referrerPolicy="no-referrer"
          className="w-full max-h-[420px] object-cover"
        />
      ) : (
        <div
          role="img"
          aria-label={pokerTextToPlainText(block.alt) || 'Unavailable lesson image'}
          className="flex min-h-40 items-center justify-center bg-slate-950 px-4 text-center text-xs text-slate-500"
        >
          Image unavailable: unsafe or invalid source
        </div>
      )}
      {block.caption && (
        <figcaption className="border-t border-slate-800 bg-[#0D1117] px-4 py-2.5 text-center text-xs text-slate-400 italic">
          {renderPokerText(block.caption, `${block.id}-caption`)}
        </figcaption>
      )}
    </figure>
  );
};

export const InfographicBlock: React.FC<{ block: InfographicBlockData }> = ({ block }) => {
  const safeSource = block.src ? validateImageSource(block.src) : null;

  return (
    <div className="my-7 rounded-xl border border-slate-800 bg-[#161B22] p-5 shadow-xl">
      <div className="flex items-center gap-2 mb-4">
        <Layers className="h-4 w-4 text-sky-400" />
        <h4 className="text-sm font-bold uppercase tracking-wider text-sky-300">
          {renderPokerText(block.title, `${block.id}-title`)}
        </h4>
      </div>

      {block.src &&
        (safeSource ? (
          <img
            src={safeSource}
            alt={pokerTextToPlainText(block.alt || block.title)}
            loading="lazy"
            referrerPolicy="no-referrer"
            className="mb-4 w-full max-h-[520px] rounded-lg border border-slate-800 bg-slate-950 object-contain"
          />
        ) : (
          <div
            role="img"
            aria-label={pokerTextToPlainText(block.alt || block.title)}
            className="mb-4 flex min-h-40 items-center justify-center rounded-lg border border-slate-800 bg-slate-950 px-4 text-center text-xs text-slate-500"
          >
            Infographic unavailable: unsafe or invalid source
          </div>
        ))}

      {block.infographicType === 'hand_ranks' && (
        <div dir="ltr" data-poker-spatial-boundary="hand-ranks" className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
          {[
            { rank: '1. Royal Flush', cards: 'A♥ K♥ Q♥ J♥ 10♥', desc: 'Unbeatable A-high suited run', tag: 'Best Hand' },
            { rank: '2. Straight Flush', cards: '9♠ 8♠ 7♠ 6♠ 5♠', desc: 'Five consecutive cards of same suit', tag: 'Ultra-Rare' },
            { rank: '3. Four of a Kind', cards: 'Q♠ Q♥ Q♦ Q♣ 4♦', desc: 'Four cards of identical numerical rank', tag: 'Quads' },
            { rank: '4. Full House', cards: 'J♥ J♦ J♠ 8♣ 8♥', desc: 'Three of a kind combined with a pair', tag: 'Boat' },
            { rank: '5. Flush', cards: 'A♦ 10♦ 7♦ 6♦ 2♦', desc: 'Any five cards of identical suit', tag: 'Non-consecutive' },
            { rank: '6. Straight', cards: '8♣ 7♥ 6♦ 5♠ 4♥', desc: 'Five consecutive cards of mixed suits', tag: 'Wheel/Broadway' },
            { rank: '7. Three of a Kind', cards: '7♠ 7♥ 7♦ K♣ 2♠', desc: 'Three cards of same numerical rank', tag: 'Set / Trips' },
            { rank: '8. Two Pair', cards: 'A♠ A♦ 9♥ 9♣ Q♦', desc: 'Two distinct pairs plus fifth kicker card', tag: 'Very Common' },
            { rank: '9. One Pair', cards: 'K♥ K♦ J♠ 8♣ 3♦', desc: 'Two cards of matching rank', tag: 'Base Showdown' },
            { rank: '10. High Card', cards: 'A♠ Q♦ 9♣ 7♥ 2♦', desc: 'No pair formed; highest single card counts', tag: 'Air' },
          ].map((item, i) => (
            <div key={i} className="flex items-center justify-between rounded-lg bg-[#0D1117] border border-slate-800 p-2.5">
              <div>
                <div className="font-bold text-slate-100">{item.rank}</div>
                <div className="text-[11px] text-slate-400 font-mono mt-0.5">{item.cards}</div>
              </div>
              <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] font-semibold text-slate-300 border border-slate-700">
                {item.tag}
              </span>
            </div>
          ))}
        </div>
      )}

      {block.infographicType === 'positions_table' && (
        <div dir="ltr" data-poker-spatial-boundary="positions" className="rounded-lg bg-[#0D1117] p-4 border border-slate-800">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center text-xs">
            <div className="rounded-md bg-rose-950/40 border border-rose-900/60 p-3">
              <div className="font-bold text-rose-400">Early (UTG / EP)</div>
              <div className="text-[11px] text-slate-400 mt-1">First to act. Open 12-15% of top hands only.</div>
            </div>
            <div className="rounded-md bg-amber-950/40 border border-amber-900/60 p-3">
              <div className="font-bold text-amber-400">Middle (MP / HJ)</div>
              <div className="text-[11px] text-slate-400 mt-1">Moderate flexibility. Open ~18-22% hands.</div>
            </div>
            <div className="rounded-md bg-emerald-950/40 border border-emerald-900/60 p-3">
              <div className="font-bold text-emerald-400">Late (CO / BTN)</div>
              <div className="text-[11px] text-slate-400 mt-1">Position leader! Open 30-50% starting hands.</div>
            </div>
            <div className="rounded-md bg-indigo-950/40 border border-indigo-900/60 p-3">
              <div className="font-bold text-indigo-400">Blinds (SB / BB)</div>
              <div className="text-[11px] text-slate-400 mt-1">Forced money. Act first on postflop streets.</div>
            </div>
          </div>
        </div>
      )}

      {block.infographicType === 'range_chart' && (
        <div dir="ltr" data-poker-spatial-boundary="range-chart" className="rounded-lg bg-[#0D1117] p-4 border border-slate-800">
          <div className="grid grid-cols-5 sm:grid-cols-8 gap-1.5 text-center font-mono text-[11px]">
            {['AA', 'AKs', 'AQs', 'AJs', 'ATs', 'A5s', 'A4s', 'KK', 'KQs', 'KJs', 'QQ', 'QJs', 'JJ', 'TT', '99', '88'].map((combo, idx) => (
              <div
                key={idx}
                className={`rounded p-1.5 font-bold ${
                  ['AA', 'KK', 'QQ', 'AKs'].includes(combo)
                    ? 'bg-emerald-500 text-slate-900'
                    : ['A5s', 'A4s'].includes(combo)
                    ? 'bg-sky-500 text-slate-900'
                    : 'bg-slate-800 text-slate-300 border border-slate-700'
                }`}
              >
                {combo}
              </div>
            ))}
          </div>
          <div className="flex gap-4 mt-3 text-[11px] text-slate-400 justify-center">
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded bg-emerald-500 inline-block"/> Pure 3-Bet Value</span>
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded bg-sky-500 inline-block"/> Polarized Wheel Bluff</span>
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded bg-slate-800 border border-slate-700 inline-block"/> Mixed Defense / Call</span>
          </div>
        </div>
      )}

      {block.infographicType === 'pot_odds_matrix' && (
        <div dir="ltr" data-poker-spatial-boundary="pot-odds" className="overflow-x-auto rounded-lg border border-slate-800">
          <table className="w-full text-start text-xs text-slate-300 bg-[#0D1117]">
            <thead className="bg-[#161B22] text-slate-400 uppercase text-[10px] font-bold border-b border-slate-800">
              <tr>
                <th className="p-2.5">Bet Sizing vs Pot</th>
                <th className="p-2.5">Pot Odds Offered</th>
                <th className="p-2.5">Required Equity to Call</th>
                <th className="p-2.5">Minimum Defense (MDF)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              <tr><td className="p-2.5 font-semibold text-white">25% Pot Bet</td><td className="p-2.5">5.0 to 1</td><td className="p-2.5 text-emerald-400 font-bold">16.7%</td><td className="p-2.5">80.0%</td></tr>
              <tr><td className="p-2.5 font-semibold text-white">33% Pot Bet</td><td className="p-2.5">4.0 to 1</td><td className="p-2.5 text-emerald-400 font-bold">20.0%</td><td className="p-2.5">75.0%</td></tr>
              <tr><td className="p-2.5 font-semibold text-white">50% Pot Bet</td><td className="p-2.5">3.0 to 1</td><td className="p-2.5 text-emerald-400 font-bold">25.0%</td><td className="p-2.5">66.7%</td></tr>
              <tr><td className="p-2.5 font-semibold text-white">75% Pot Bet</td><td className="p-2.5">2.3 to 1</td><td className="p-2.5 text-amber-400 font-bold">30.0%</td><td className="p-2.5">57.1%</td></tr>
              <tr><td className="p-2.5 font-semibold text-white">100% Pot (Pot Sized)</td><td className="p-2.5">2.0 to 1</td><td className="p-2.5 text-amber-400 font-bold">33.3%</td><td className="p-2.5">50.0%</td></tr>
              <tr><td className="p-2.5 font-semibold text-white">150% Pot (Overbet)</td><td className="p-2.5">1.67 to 1</td><td className="p-2.5 text-rose-400 font-bold">37.5%</td><td className="p-2.5">40.0%</td></tr>
            </tbody>
          </table>
        </div>
      )}

      {block.caption && (
        <div className="mt-2.5 text-center text-xs text-slate-400 italic">{renderPokerText(block.caption, `${block.id}-caption`)}</div>
      )}
    </div>
  );
};

export const PokerTipBlock: React.FC<{ block: PokerTipBlockData }> = ({ block }) => {
  return (
    <div className="my-6 rounded-xl border border-emerald-500/30 bg-[#161B22] p-5 shadow-xl">
      <div className="flex items-start gap-3">
        <div className="rounded-lg bg-emerald-500/20 p-2 text-emerald-400 border border-emerald-500/30 shrink-0">
          <Lightbulb className="h-5 w-5" />
        </div>
        <div>
          <h4 className="text-sm font-bold uppercase tracking-wider text-emerald-400">
            {block.title ? renderPokerText(block.title, `${block.id}-title`) : 'Pro Strategy Tip'}
          </h4>
          <p className="mt-1.5 text-sm sm:text-base text-slate-200 leading-relaxed font-medium">
            {renderPokerText(block.tip, `${block.id}-tip`)}
          </p>
          {block.authorNote && (
            <p className="mt-2 text-xs text-emerald-300/80 italic">— {renderPokerText(block.authorNote, `${block.id}-author`)}</p>
          )}
        </div>
      </div>
    </div>
  );
};

export const WarningBlock: React.FC<{ block: WarningBlockData }> = ({ block }) => {
  return (
    <div className="my-6 rounded-xl border border-rose-500/30 bg-[#161B22] p-5 shadow-xl">
      <div className="flex items-start gap-3">
        <div className="rounded-lg bg-rose-500/20 p-2 text-rose-400 border border-rose-500/30 shrink-0">
          <AlertTriangle className="h-5 w-5" />
        </div>
        <div>
          <h4 className="text-sm font-bold uppercase tracking-wider text-rose-400">
            {block.title ? renderPokerText(block.title, `${block.id}-title`) : 'Common Pitfall Warning'}
          </h4>
          <p className="mt-1.5 text-sm sm:text-base text-slate-200 leading-relaxed font-medium">
            {renderPokerText(block.message, `${block.id}-message`)}
          </p>
        </div>
      </div>
    </div>
  );
};

export const KeyConceptBlock: React.FC<{ block: KeyConceptBlockData }> = ({ block }) => {
  return (
    <div className="my-6 rounded-xl border border-sky-500/30 bg-[#161B22] p-5 shadow-xl">
      <div className="flex items-start gap-3">
        <div className="rounded-lg bg-sky-500/20 p-2 text-sky-400 border border-sky-500/30 shrink-0">
          <KeyRound className="h-5 w-5" />
        </div>
        <div>
          <h4 className="text-sm font-bold uppercase tracking-wider text-sky-300">
            {renderPokerText(block.concept, `${block.id}-concept`)}
          </h4>
          <p className="mt-1.5 text-sm sm:text-base text-slate-200 leading-relaxed"
          >
            {renderInlineMarkdown(block.takeaway)}
          </p>
        </div>
      </div>
    </div>
  );
};

export const SummaryBlock: React.FC<{ block: SummaryBlockData }> = ({ block }) => {
  return (
    <div className="my-8 rounded-xl border border-indigo-500/30 bg-[#161B22] p-6 shadow-xl">
      <div className="flex items-center gap-2 mb-4 border-b border-slate-800 pb-3">
        <ShieldCheck className="h-5 w-5 text-indigo-400" />
        <h4 className="text-base font-bold text-indigo-200">
          {block.title ? renderPokerText(block.title, `${block.id}-title`) : 'Module Key Takeaways'}
        </h4>
      </div>
      <ul className="space-y-2.5">
        {block.bullets.map((bullet, idx) => (
          <li key={idx} className="flex items-start gap-2.5 text-sm sm:text-base text-slate-200">
            <CheckSquare className="h-4 w-4 text-indigo-400 shrink-0 mt-1" />
            <span>{renderInlineMarkdown(bullet)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
};

export const DividerBlock: React.FC<{ block: DividerBlockData }> = ({ block }) => {
  if (block.style === 'cards') {
    return (
      <div className="my-8 flex items-center justify-center gap-2 text-slate-600 text-lg select-none">
        <span>♠</span>
        <span className="text-rose-500">♥</span>
        <span>♣</span>
        <span className="text-rose-500">♦</span>
      </div>
    );
  }
  return <hr className="my-8 border-slate-800" />;
};
