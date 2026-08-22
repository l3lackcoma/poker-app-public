import type {
  AdminBaseMetadata,
  AdminLocalizedContent,
} from '../services/adminCurriculumService';
import type {
  BlockType,
  ContentBlock,
  InfographicBlockData,
  ModuleData,
} from '../types';

export type InfographicDataText = Record<string, string>;

export interface MaterializedBlocksResult {
  blocks: ContentBlock[];
  errors: Array<{ blockId: string; message: string }>;
}

export const ADMIN_NAVIGATION_REQUEST_EVENT =
  'poker-academy:admin-navigation-request';

export function requestAppNavigation(): boolean {
  return window.dispatchEvent(
    new Event(ADMIN_NAVIGATION_REQUEST_EVENT, { cancelable: true })
  );
}

export function normalizeBlockOrder(blocks: ContentBlock[]): ContentBlock[] {
  return blocks.map((block, index) => ({ ...block, order: index + 1 })) as ContentBlock[];
}

export function moveEditorBlock(
  blocks: ContentBlock[],
  index: number,
  direction: 'up' | 'down'
): ContentBlock[] {
  const target = direction === 'up' ? index - 1 : index + 1;
  if (index < 0 || index >= blocks.length || target < 0 || target >= blocks.length) {
    return blocks;
  }
  const moved = [...blocks];
  [moved[index], moved[target]] = [moved[target], moved[index]];
  return normalizeBlockOrder(moved);
}

export function deleteEditorBlock(blocks: ContentBlock[], index: number): ContentBlock[] {
  return normalizeBlockOrder(blocks.filter((_, blockIndex) => blockIndex !== index));
}

export function updateEditorBlock(
  blocks: ContentBlock[],
  index: number,
  update: (block: ContentBlock) => ContentBlock
): ContentBlock[] {
  return blocks.map((block, blockIndex) =>
    blockIndex === index ? update({ ...block }) : block
  );
}

export function createEditorBlock(
  type: BlockType,
  id: string,
  order: number
): ContentBlock {
  switch (type) {
    case 'heading':
      return { id, type, order, level: 2, title: 'New Section Title' };
    case 'text':
      return { id, type, order, content: 'Add lesson content here.' };
    case 'image':
      return {
        id,
        type,
        order,
        src: '/images/placeholder.webp',
        alt: 'Describe this image',
      };
    case 'infographic':
      return {
        id,
        type,
        order,
        infographicType: 'positions_table',
        title: 'New Infographic',
      };
    case 'interactive-example':
      return {
        id,
        type,
        order,
        exampleId: `example-${id}`,
        htmlPath: '/interactive/beginner/module-04/position-decision/index.html',
        title: 'Interactive Example',
        description: 'Practice this decision.',
        height: 520,
      };
    case 'poker-tip':
      return { id, type, order, tip: 'Add a concise strategic tip.' };
    case 'warning':
      return { id, type, order, message: 'Explain the common mistake.' };
    case 'key-concept':
      return {
        id,
        type,
        order,
        concept: 'Key concept',
        takeaway: 'Explain the practical takeaway.',
      };
    case 'summary':
      return { id, type, order, title: 'Key Takeaways', bullets: ['First takeaway'] };
    case 'divider':
      return { id, type, order, style: 'line' };
  }
}

export function infographicDataTextFromBlocks(
  blocks: ContentBlock[]
): InfographicDataText {
  return Object.fromEntries(
    blocks
      .filter((block): block is InfographicBlockData => block.type === 'infographic')
      .map((block) => [block.id, JSON.stringify(block.data ?? {}, null, 2)])
  );
}

export function materializeInfographicData(
  blocks: ContentBlock[],
  dataText: InfographicDataText
): MaterializedBlocksResult {
  const errors: MaterializedBlocksResult['errors'] = [];
  const materialized = blocks.map((block) => {
    if (block.type !== 'infographic') return block;
    const raw = dataText[block.id] ?? JSON.stringify(block.data ?? {});
    if (!raw.trim()) {
      const { data: _removed, ...withoutData } = block;
      return withoutData as ContentBlock;
    }
    try {
      const parsed = JSON.parse(raw) as unknown;
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('Infographic data must be a JSON object.');
      }
      return { ...block, data: parsed as Record<string, unknown> };
    } catch (error) {
      errors.push({
        blockId: block.id,
        message: error instanceof Error ? error.message : 'Infographic data is invalid JSON.',
      });
      return block;
    }
  }) as ContentBlock[];
  return { blocks: normalizeBlockOrder(materialized), errors };
}

function relevantInfographicText(
  blocks: ContentBlock[],
  dataText: InfographicDataText
): InfographicDataText {
  return Object.fromEntries(
    blocks
      .filter((block) => block.type === 'infographic')
      .map((block) => [block.id, dataText[block.id] ?? '{}'])
  );
}

export function adminEditorFingerprint(
  base: AdminBaseMetadata,
  content: AdminLocalizedContent,
  infographicDataText: InfographicDataText
): string {
  return JSON.stringify({
    base,
    content: {
      ...content,
      blocks: normalizeBlockOrder(content.blocks),
    },
    infographicDataText: relevantInfographicText(content.blocks, infographicDataText),
  });
}

export function hasUnsavedAdminChanges(
  savedFingerprint: string,
  base: AdminBaseMetadata,
  content: AdminLocalizedContent,
  infographicDataText: InfographicDataText
): boolean {
  return savedFingerprint !== adminEditorFingerprint(base, content, infographicDataText);
}

export function previewModuleFromEditor(
  base: AdminBaseMetadata,
  language: ModuleData['language'],
  content: AdminLocalizedContent,
  blocks: ContentBlock[]
): ModuleData {
  return {
    id: base.id,
    courseId: base.courseId,
    moduleNumber: base.moduleNumber,
    order: base.order,
    estimatedMinutes: base.estimatedMinutes,
    difficulty: base.difficulty,
    access: base.access,
    language,
    published: false,
    isPublished: false,
    title: content.title || base.id,
    description: content.description,
    slug: content.slug,
    tags: content.tags,
    blocks,
  };
}

