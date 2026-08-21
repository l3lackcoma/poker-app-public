import {
  moduleBaseDocumentSchema,
  moduleTranslationDocumentSchema,
  type ModuleBaseDocument,
  type ModuleRevisionDocument,
  type ModuleTranslationDocument,
} from '../../src/content/firestoreSchemas';
import { phase4Paths } from './paths';
import { parseAndVerifyRevision } from './revision';
import type {
  ContentWriteStore,
  ContentWriteTransaction,
  ContentReadStore,
  ImportIdentity,
  PublicationResult,
  PublicationTarget,
} from './types';
import { Phase4OperationError } from './types';

interface PublishState {
  target: PublicationTarget;
  base: ModuleBaseDocument;
  descriptor: ModuleTranslationDocument;
  revision: ModuleRevisionDocument;
  revisionId: string;
}

export interface PublishPreview extends PublicationTarget {
  revisionId: string;
  checksum: string;
  title: string;
}

export async function previewPublication(
  store: ContentReadStore,
  target: PublicationTarget
): Promise<PublishPreview> {
  const baseRaw = await store.getDocument(phase4Paths.module(target.moduleId));
  const descriptorRaw = await store.getDocument(
    phase4Paths.descriptor(target.moduleId, target.language)
  );
  if (!baseRaw.exists || !descriptorRaw.exists) {
    throw new Phase4OperationError(
      'publication-state-missing',
      `Base or descriptor is missing for ${target.moduleId}/${target.language}`
    );
  }
  moduleBaseDocumentSchema.parse(baseRaw.data);
  const descriptor = moduleTranslationDocumentSchema.parse(descriptorRaw.data);
  const revisionId = descriptor.draftRevisionId;
  if (!revisionId || descriptor.verifiedDraftRevisionId !== revisionId) {
    throw new Phase4OperationError(
      'draft-unverified',
      `${target.moduleId}/${target.language} does not have a verified draft`
    );
  }
  const revisionRaw = await store.getDocument(
    phase4Paths.revision(target.moduleId, target.language, revisionId)
  );
  if (!revisionRaw.exists) throw new Phase4OperationError('draft-missing', 'Draft is missing');
  const revision = parseAndVerifyRevision(
    revisionRaw.data,
    target.moduleId,
    target.language,
    revisionId
  );
  if (descriptor.verifiedDraftChecksum !== revision.checksum) {
    throw new Phase4OperationError(
      'verified-checksum-mismatch',
      'Persisted verification checksum does not match the draft'
    );
  }
  return {
    ...target,
    revisionId,
    checksum: revision.checksum,
    title: revision.title,
  };
}

async function readPublishState(
  transaction: ContentWriteTransaction,
  target: PublicationTarget
): Promise<PublishState> {
  const baseRaw = await transaction.get(phase4Paths.module(target.moduleId));
  const descriptorRaw = await transaction.get(
    phase4Paths.descriptor(target.moduleId, target.language)
  );
  if (!baseRaw.exists || !descriptorRaw.exists) {
    throw new Phase4OperationError(
      'publication-state-missing',
      `Base or descriptor is missing for ${target.moduleId}/${target.language}`
    );
  }
  const base = moduleBaseDocumentSchema.parse(baseRaw.data);
  const descriptor = moduleTranslationDocumentSchema.parse(descriptorRaw.data);
  const revisionId = descriptor.draftRevisionId;
  if (!revisionId) {
    throw new Phase4OperationError(
      'draft-missing',
      `${target.moduleId}/${target.language} has no draft to publish`
    );
  }
  if (
    descriptor.verifiedDraftRevisionId !== revisionId ||
    !descriptor.verifiedDraftChecksum
  ) {
    throw new Phase4OperationError(
      'draft-unverified',
      `${target.moduleId}/${target.language} draft ${revisionId} is not verified`
    );
  }
  const revisionRaw = await transaction.get(
    phase4Paths.revision(target.moduleId, target.language, revisionId)
  );
  if (!revisionRaw.exists) {
    throw new Phase4OperationError('draft-missing', `Draft revision ${revisionId} is missing`);
  }
  const revision = parseAndVerifyRevision(
    revisionRaw.data,
    target.moduleId,
    target.language,
    revisionId
  );
  if (revision.checksum !== descriptor.verifiedDraftChecksum) {
    throw new Phase4OperationError(
      'verified-checksum-mismatch',
      `Verified checksum no longer matches draft ${revisionId}`
    );
  }
  return { target, base, descriptor, revision, revisionId };
}

function applyPublication(
  transaction: ContentWriteTransaction,
  state: PublishState,
  identity: ImportIdentity,
  now: unknown
): void {
  const { target, base, descriptor, revision, revisionId } = state;
  const publishedLanguages = Array.from(
    new Set([...base.publishedLanguages, target.language])
  );
  const publishedCatalog = {
    ...base.publishedCatalog,
    [target.language]: {
      revisionId,
      title: revision.title,
      description: revision.description,
      slug: revision.slug,
      hasInteractive: revision.blocks.some((block) => block.type === 'interactive-example'),
    },
  };
  transaction.update(phase4Paths.module(target.moduleId), {
    lifecycle: 'active',
    publishedLanguages,
    publishedCatalog,
    updatedAt: now,
  });
  transaction.update(
    phase4Paths.descriptor(target.moduleId, target.language),
    {
      publishedRevisionId: revisionId,
      hasUnpublishedChanges: descriptor.draftRevisionId !== revisionId,
      updatedAt: now,
      updatedBy: identity.actor,
    }
  );
}

export async function publishCohort(
  store: ContentWriteStore,
  targets: PublicationTarget[],
  identity: ImportIdentity
): Promise<PublicationResult[]> {
  if (targets.length === 0) {
    throw new Phase4OperationError('empty-publication', 'No publication targets were selected');
  }
  if (targets.length > 200) {
    throw new Phase4OperationError(
      'publication-too-large',
      'Cohort publication is limited to 200 module/language targets per transaction'
    );
  }
  const unique = new Set(targets.map((target) => `${target.moduleId}/${target.language}`));
  if (unique.size !== targets.length) {
    throw new Phase4OperationError('duplicate-publication-target', 'Publication targets must be unique');
  }

  return store.runTransaction(async (transaction) => {
    // Firestore transactions require all reads before writes.
    const states: PublishState[] = [];
    for (const target of targets) states.push(await readPublishState(transaction, target));
    const now = store.now();
    for (const state of states) applyPublication(transaction, state, identity, now);
    return states.map(({ target, revisionId }) => ({
      ...target,
      revisionId,
      status: 'PUBLISHED' as const,
    }));
  });
}

export async function publishModuleLanguage(
  store: ContentWriteStore,
  target: PublicationTarget,
  identity: ImportIdentity
): Promise<PublicationResult> {
  return (await publishCohort(store, [target], identity))[0];
}

export async function unpublishModuleLanguage(
  store: ContentWriteStore,
  target: PublicationTarget,
  identity: ImportIdentity
): Promise<PublicationResult> {
  return store.runTransaction(async (transaction) => {
    const baseRaw = await transaction.get(phase4Paths.module(target.moduleId));
    const descriptorRaw = await transaction.get(
      phase4Paths.descriptor(target.moduleId, target.language)
    );
    if (!baseRaw.exists || !descriptorRaw.exists) {
      throw new Phase4OperationError(
        'unpublish-state-missing',
        `Base or descriptor is missing for ${target.moduleId}/${target.language}`
      );
    }
    const base = moduleBaseDocumentSchema.parse(baseRaw.data);
    const descriptor = moduleTranslationDocumentSchema.parse(descriptorRaw.data);
    const publishedCatalog = { ...base.publishedCatalog };
    delete publishedCatalog[target.language];
    const now = store.now();
    transaction.update(phase4Paths.module(target.moduleId), {
      publishedLanguages: base.publishedLanguages.filter(
        (language) => language !== target.language
      ),
      publishedCatalog,
      updatedAt: now,
    });
    transaction.update(
      phase4Paths.descriptor(target.moduleId, target.language),
      {
        publishedRevisionId: null,
        hasUnpublishedChanges: descriptor.draftRevisionId !== null,
        updatedAt: now,
        updatedBy: identity.actor,
      }
    );
    return { ...target, revisionId: null, status: 'UNPUBLISHED' as const };
  });
}
