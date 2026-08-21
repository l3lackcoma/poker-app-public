import {
  moduleBaseDocumentSchema,
  moduleTranslationDocumentSchema,
} from '../../src/content/firestoreSchemas';
import type { LanguageCode } from '../../src/content/languages';
import { phase4Paths } from './paths';
import { parseAndVerifyRevision } from './revision';
import type {
  ContentReadStore,
  ContentWriteStore,
  ImportIdentity,
  PublicationResult,
  RollbackPreview,
} from './types';
import { Phase4OperationError } from './types';

export interface RollbackRequest {
  moduleId: string;
  language: LanguageCode;
  revisionId: string;
  identity: ImportIdentity;
}

export async function previewRollback(
  store: ContentReadStore,
  request: Omit<RollbackRequest, 'identity'>
): Promise<RollbackPreview> {
  const descriptorRaw = await store.getDocument(
    phase4Paths.descriptor(request.moduleId, request.language)
  );
  const revisionRaw = await store.getDocument(
    phase4Paths.revision(request.moduleId, request.language, request.revisionId)
  );
  if (!descriptorRaw.exists || !revisionRaw.exists) {
    throw new Phase4OperationError(
      'rollback-target-missing',
      'Rollback descriptor or target revision is missing'
    );
  }
  const descriptor = moduleTranslationDocumentSchema.parse(descriptorRaw.data);
  const revision = parseAndVerifyRevision(
    revisionRaw.data,
    request.moduleId,
    request.language,
    request.revisionId
  );
  return {
    moduleId: request.moduleId,
    language: request.language,
    currentRevisionId: descriptor.publishedRevisionId,
    targetRevisionId: request.revisionId,
    targetChecksum: revision.checksum,
    targetTitle: revision.title,
  };
}

export async function rollbackPublishedRevision(
  store: ContentWriteStore,
  request: RollbackRequest
): Promise<PublicationResult> {
  return store.runTransaction(async (transaction) => {
    const baseRaw = await transaction.get(phase4Paths.module(request.moduleId));
    const descriptorRaw = await transaction.get(
      phase4Paths.descriptor(request.moduleId, request.language)
    );
    const revisionRaw = await transaction.get(
      phase4Paths.revision(request.moduleId, request.language, request.revisionId)
    );
    if (!baseRaw.exists || !descriptorRaw.exists || !revisionRaw.exists) {
      throw new Phase4OperationError(
        'rollback-target-missing',
        'Rollback base, descriptor, or immutable revision is missing'
      );
    }
    const base = moduleBaseDocumentSchema.parse(baseRaw.data);
    const descriptor = moduleTranslationDocumentSchema.parse(descriptorRaw.data);
    const revision = parseAndVerifyRevision(
      revisionRaw.data,
      request.moduleId,
      request.language,
      request.revisionId
    );
    const now = store.now();
    const publishedCatalog = {
      ...base.publishedCatalog,
      [request.language]: {
        revisionId: request.revisionId,
        title: revision.title,
        description: revision.description,
        slug: revision.slug,
        hasInteractive: revision.blocks.some((block) => block.type === 'interactive-example'),
      },
    };
    const publishedLanguages = Array.from(
      new Set([...base.publishedLanguages, request.language])
    );
    transaction.update(phase4Paths.module(request.moduleId), {
      lifecycle: 'active',
      publishedLanguages,
      publishedCatalog,
      updatedAt: now,
    });
    transaction.update(
      phase4Paths.descriptor(request.moduleId, request.language),
      {
        publishedRevisionId: request.revisionId,
        hasUnpublishedChanges: descriptor.draftRevisionId !== request.revisionId,
        updatedAt: now,
        updatedBy: request.identity.actor,
      }
    );
    return {
      moduleId: request.moduleId,
      language: request.language,
      revisionId: request.revisionId,
      status: 'PUBLISHED' as const,
    };
  });
}

