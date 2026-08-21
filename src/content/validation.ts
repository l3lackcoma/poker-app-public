import type { ContentBlock, ModuleImportV1 } from './schemas';
import { comparePokerTokenParity } from './pokerTerminology';

export const APPROXIMATE_DOCUMENT_WARNING_BYTES = 700 * 1024;
export const APPROXIMATE_DOCUMENT_ERROR_BYTES = 900 * 1024;

export type ApproximateDocumentSizeSeverity = 'ok' | 'warning' | 'error';

export interface ApproximateDocumentSizeResult {
  bytes: number;
  kibibytes: number;
  severity: ApproximateDocumentSizeSeverity;
  message: string;
}

/**
 * Estimates UTF-8 JSON size only. This is intentionally a conservative content
 * preflight and is not an exact Firestore wire-size or index-size calculation.
 */
export function estimateApproximateSerializedBytes(value: unknown): number {
  const serialized = JSON.stringify(value);
  if (serialized === undefined) {
    throw new TypeError('Value cannot be represented as JSON');
  }
  return new TextEncoder().encode(serialized).byteLength;
}

export function assessApproximateFirestoreRevisionSize(
  value: unknown
): ApproximateDocumentSizeResult {
  const bytes = estimateApproximateSerializedBytes(value);
  const kibibytes = bytes / 1024;

  if (bytes >= APPROXIMATE_DOCUMENT_ERROR_BYTES) {
    return {
      bytes,
      kibibytes,
      severity: 'error',
      message:
        'Approximate serialized revision size is at or above the conservative 900 KiB error threshold',
    };
  }

  if (bytes >= APPROXIMATE_DOCUMENT_WARNING_BYTES) {
    return {
      bytes,
      kibibytes,
      severity: 'warning',
      message:
        'Approximate serialized revision size is at or above the conservative 700 KiB warning threshold',
    };
  }

  return {
    bytes,
    kibibytes,
    severity: 'ok',
    message: 'Approximate serialized revision size is below the warning threshold',
  };
}

export type TranslationAlignmentWarningCode =
  | 'missing-block-id'
  | 'extra-block-id'
  | 'block-type-difference'
  | 'block-order-difference'
  | 'poker-token-parity-difference';

export interface TranslationAlignmentWarning {
  severity: 'warning' | 'error';
  code: TranslationAlignmentWarningCode;
  blockId?: string;
  message: string;
}

export type TranslationAlignmentInput = Pick<ModuleImportV1, 'language' | 'blocks'>;

function orderedBlocks(blocks: ContentBlock[]): ContentBlock[] {
  return [...blocks].sort((left, right) => left.order - right.order);
}

/**
 * Reports translation alignment differences without rejecting either module.
 * Translations are allowed to diverge when the language genuinely requires it.
 */
export function compareTranslationAlignment(
  source: TranslationAlignmentInput,
  translation: TranslationAlignmentInput
): TranslationAlignmentWarning[] {
  const warnings: TranslationAlignmentWarning[] = [];
  const sourceById = new Map(source.blocks.map((block) => [block.id, block]));
  const translationById = new Map(translation.blocks.map((block) => [block.id, block]));

  for (const sourceBlock of source.blocks) {
    const translatedBlock = translationById.get(sourceBlock.id);
    if (!translatedBlock) {
      warnings.push({
        severity: 'warning',
        code: 'missing-block-id',
        blockId: sourceBlock.id,
        message: `Translation ${translation.language} is missing source block ID "${sourceBlock.id}"`,
      });
      continue;
    }

    if (translatedBlock.type !== sourceBlock.type) {
      warnings.push({
        severity: 'warning',
        code: 'block-type-difference',
        blockId: sourceBlock.id,
        message: `Block "${sourceBlock.id}" changes type from ${sourceBlock.type} to ${translatedBlock.type}`,
      });
      continue;
    }

    for (const difference of comparePokerTokenParity(sourceBlock, translatedBlock)) {
      warnings.push({
        severity: 'error',
        code: 'poker-token-parity-difference',
        blockId: sourceBlock.id,
        message:
          `Block "${sourceBlock.id}" must preserve {POKER:${difference.termId}} token count ` +
          `(source ${difference.sourceCount}, translation ${difference.translationCount})`,
      });
    }
  }

  for (const translatedBlock of translation.blocks) {
    if (!sourceById.has(translatedBlock.id)) {
      warnings.push({
        severity: 'warning',
        code: 'extra-block-id',
        blockId: translatedBlock.id,
        message: `Translation ${translation.language} adds block ID "${translatedBlock.id}"`,
      });
    }
  }

  const sharedIds = new Set(
    source.blocks.filter((block) => translationById.has(block.id)).map((block) => block.id)
  );
  const sourceOrder = orderedBlocks(source.blocks)
    .map((block) => block.id)
    .filter((id) => sharedIds.has(id));
  const translationOrder = orderedBlocks(translation.blocks)
    .map((block) => block.id)
    .filter((id) => sharedIds.has(id));

  if (
    sourceOrder.length > 1 &&
    sourceOrder.some((blockId, index) => translationOrder[index] !== blockId)
  ) {
    warnings.push({
      severity: 'warning',
      code: 'block-order-difference',
      message: `Translation ${translation.language} materially changes the order of shared blocks`,
    });
  }

  return warnings;
}
