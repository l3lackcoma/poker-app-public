import {
  moduleRevisionDocumentSchema,
  type ModuleRevisionDocument,
} from '../../src/content/firestoreSchemas';
import {
  computeLocalizedRevisionContentChecksum,
  type LocalizedRevisionChecksumContent,
} from '../../src/content/import/checksum';
import type { ModuleImportV1 } from '../../src/content/schemas';
import { Phase4OperationError } from './types';

export function revisionChecksumContent(
  revision: Pick<
    ModuleRevisionDocument,
    'schemaVersion' | 'language' | 'slug' | 'title' | 'description' | 'tags' | 'blocks'
  >
): LocalizedRevisionChecksumContent {
  return {
    schemaVersion: revision.schemaVersion,
    language: revision.language,
    slug: revision.slug,
    title: revision.title,
    description: revision.description,
    tags: revision.tags,
    blocks: revision.blocks,
  };
}

export function parseAndVerifyRevision(
  raw: unknown,
  moduleId: string,
  language: ModuleImportV1['language'],
  revisionId: string
): ModuleRevisionDocument {
  const revision = moduleRevisionDocumentSchema.parse(raw);
  if (revision.language !== language) {
    throw new Phase4OperationError(
      'revision-language-mismatch',
      `Revision ${revisionId} does not belong to ${moduleId}/${language}`
    );
  }
  const computed = computeLocalizedRevisionContentChecksum(
    revisionChecksumContent(revision)
  );
  if (computed !== revision.checksum) {
    throw new Phase4OperationError(
      'revision-checksum-mismatch',
      `Revision ${revisionId} checksum does not match its immutable content`
    );
  }
  return revision;
}

