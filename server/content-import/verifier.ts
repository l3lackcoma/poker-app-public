import { moduleTranslationDocumentSchema } from '../../src/content/firestoreSchemas';
import type { LanguageCode } from '../../src/content/languages';
import { phase4Paths } from './paths';
import { parseAndVerifyRevision } from './revision';
import type {
  ContentReadStore,
  ContentWriteStore,
  ImportIdentity,
  VerificationResult,
} from './types';

export interface VerifyDraftRequest {
  moduleId: string;
  language: LanguageCode;
  identity: ImportIdentity;
  persist: boolean;
  expectedRevisionId?: string;
  expectedChecksum?: string;
  batchId?: string;
}

export async function inspectDraft(
  store: ContentReadStore,
  request: VerifyDraftRequest
): Promise<VerificationResult> {
  const errors: string[] = [];
  const descriptorRaw = await store.getDocument(
    phase4Paths.descriptor(request.moduleId, request.language)
  );
  if (!descriptorRaw.exists) {
    return {
      moduleId: request.moduleId,
      language: request.language,
      revisionId: null,
      checksum: null,
      valid: false,
      persisted: false,
      errors: ['Translation descriptor is missing'],
    };
  }
  const descriptor = moduleTranslationDocumentSchema.parse(descriptorRaw.data);
  const revisionId = descriptor.draftRevisionId;
  if (!revisionId) errors.push('Translation has no draft revision');
  if (request.expectedRevisionId && revisionId !== request.expectedRevisionId) {
    errors.push(
      `Descriptor points to ${JSON.stringify(revisionId)}, expected ${request.expectedRevisionId}`
    );
  }

  let checksum: string | null = null;
  if (revisionId) {
    const revisionRaw = await store.getDocument(
      phase4Paths.revision(request.moduleId, request.language, revisionId)
    );
    if (!revisionRaw.exists) {
      errors.push(`Draft revision ${revisionId} is missing`);
    } else {
      try {
        const revision = parseAndVerifyRevision(
          revisionRaw.data,
          request.moduleId,
          request.language,
          revisionId
        );
        checksum = revision.checksum;
        if (request.expectedChecksum && checksum !== request.expectedChecksum) {
          errors.push(`Revision checksum ${checksum} does not match ${request.expectedChecksum}`);
        }
      } catch (error) {
        errors.push(error instanceof Error ? error.message : String(error));
      }
    }
  }
  return {
    moduleId: request.moduleId,
    language: request.language,
    revisionId,
    checksum,
    valid: errors.length === 0,
    persisted: false,
    errors,
  };
}

export async function verifyDraft(
  store: ContentWriteStore,
  request: VerifyDraftRequest
): Promise<VerificationResult> {
  const inspected = await inspectDraft(store, request);
  if (!inspected.valid || !request.persist || !inspected.revisionId || !inspected.checksum) {
    if (!inspected.valid && request.batchId) {
      await store.updateDocument(
        phase4Paths.importItem(
          request.batchId,
          request.moduleId,
          request.language
        ),
        {
          status: 'VERIFICATION_FAILED',
          error: inspected.errors.join('; '),
          updatedAt: store.now(),
        }
      );
    }
    return inspected;
  }

  const verifiedRevisionId = inspected.revisionId;
  const verifiedChecksum = inspected.checksum;

  await store.runTransaction(async (transaction) => {
    const descriptorPath = phase4Paths.descriptor(request.moduleId, request.language);
    const descriptorRaw = await transaction.get(descriptorPath);
    if (!descriptorRaw.exists) throw new Error('Descriptor disappeared during verification');
    const descriptor = moduleTranslationDocumentSchema.parse(descriptorRaw.data);
    if (descriptor.draftRevisionId !== verifiedRevisionId) {
      throw new Error('Draft pointer changed during verification');
    }
    const revisionRaw = await transaction.get(
      phase4Paths.revision(
        request.moduleId,
        request.language,
        verifiedRevisionId
      )
    );
    if (!revisionRaw.exists) throw new Error('Draft revision disappeared during verification');
    const revision = parseAndVerifyRevision(
      revisionRaw.data,
      request.moduleId,
      request.language,
      verifiedRevisionId
    );
    if (revision.checksum !== verifiedChecksum) {
      throw new Error('Draft checksum changed during verification');
    }
    const now = store.now();
    transaction.update(descriptorPath, {
      verifiedDraftRevisionId: verifiedRevisionId,
      verifiedDraftChecksum: verifiedChecksum,
      verifiedAt: now,
      verifiedBy: request.identity.actor,
      updatedAt: now,
      updatedBy: request.identity.actor,
    });
    if (request.batchId) {
      transaction.update(
        phase4Paths.importItem(
          request.batchId,
          request.moduleId,
          request.language
        ),
        { status: 'VERIFIED', error: null, verifiedAt: now, updatedAt: now }
      );
    }
  });
  return { ...inspected, persisted: true };
}
