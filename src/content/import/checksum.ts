import { createHash } from 'node:crypto';
import type { ModuleImportV1 } from '../schemas';

export interface LocalizedRevisionChecksumContent {
  schemaVersion: 1;
  language: ModuleImportV1['language'];
  slug: string;
  title: string;
  description: string;
  tags: string[];
  blocks: ModuleImportV1['blocks'];
}

export function localizedRevisionChecksumContent(
  module: ModuleImportV1
): LocalizedRevisionChecksumContent {
  return {
    schemaVersion: 1,
    language: module.language,
    slug: module.slug,
    title: module.title,
    description: module.description,
    tags: [...module.tags].sort((left, right) =>
      left < right ? -1 : left > right ? 1 : 0
    ),
    blocks: [...module.blocks].sort((left, right) => left.order - right.order),
  };
}

function stableJsonValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stableJsonValue);
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0))
        .map(([key, child]) => [key, stableJsonValue(child)])
    );
  }
  return value;
}

export function stableStringify(value: unknown): string {
  return JSON.stringify(stableJsonValue(value));
}

export function computeLocalizedRevisionChecksum(module: ModuleImportV1): string {
  return computeLocalizedRevisionContentChecksum(
    localizedRevisionChecksumContent(module)
  );
}

export function computeLocalizedRevisionContentChecksum(
  content: LocalizedRevisionChecksumContent
): string {
  return createHash('sha256')
    .update(stableStringify(content), 'utf8')
    .digest('hex');
}
