import React from 'react';
import { ModuleData, ContentBlock } from '../../types';
import {
  TextBlock,
  HeadingBlock,
  ImageBlock,
  InfographicBlock,
  PokerTipBlock,
  WarningBlock,
  KeyConceptBlock,
  SummaryBlock,
  DividerBlock,
} from './blocks/BlockRenderers';
import { InteractiveExample } from '../interactive/InteractiveExample';

interface ModuleRendererProps {
  module: ModuleData;
  onExampleCompleted?: (exampleId: string, score?: number) => void;
}

export const ModuleRenderer: React.FC<ModuleRendererProps> = ({ module, onExampleCompleted }) => {
  if (!module.blocks || module.blocks.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-slate-700 p-8 text-center text-slate-400">
        <p className="text-sm">This module has no content blocks yet.</p>
      </div>
    );
  }

  // Sort blocks by order property
  const sortedBlocks = [...module.blocks].sort((a, b) => a.order - b.order);

  return (
    <div className="module-content space-y-2 text-start">
      {sortedBlocks.map((block: ContentBlock) => {
        switch (block.type) {
          case 'text':
            return <TextBlock key={block.id} block={block} />;
          case 'heading':
            return <HeadingBlock key={block.id} block={block} />;
          case 'image':
            return <ImageBlock key={block.id} block={block} />;
          case 'infographic':
            return <InfographicBlock key={block.id} block={block} />;
          case 'interactive-example':
            return (
              <InteractiveExample
                key={block.id}
                block={block}
                onExampleCompleted={(score) => onExampleCompleted?.(block.exampleId, score)}
              />
            );
          case 'poker-tip':
            return <PokerTipBlock key={block.id} block={block} />;
          case 'warning':
            return <WarningBlock key={block.id} block={block} />;
          case 'key-concept':
            return <KeyConceptBlock key={block.id} block={block} />;
          case 'summary':
            return <SummaryBlock key={block.id} block={block} />;
          case 'divider':
            return <DividerBlock key={block.id} block={block} />;
          default:
            return null;
        }
      })}
    </div>
  );
};
