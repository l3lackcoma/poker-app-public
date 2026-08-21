import { randomUUID } from 'node:crypto';
import {
  moduleBaseDocumentSchema,
  moduleTranslationDocumentSchema,
  type ModuleBaseDocument,
  type ModuleTranslationDocument,
} from '../../src/content/firestoreSchemas';
import type { ModuleImportV1 } from '../../src/content/schemas';
import { phase4Paths } from './paths';
import { parseAndVerifyRevision } from './revision';
import type {
  ContentWriteStore,
  DraftWriteRequest,
  DraftWriteResult,
} from './types';
import { Phase4OperationError } from './types';

const INVARIANT_FIELDS = [
  'id',
  'courseId',
  'moduleNumber',
  'order',
  'estimatedMinutes',
  'difficulty',
  'access',
] as const;

export interface DraftWriterOptions {
  revisionIdFactory?: (revisionNumber: number, checksum: string) => string;
}

function defaultRevisionId(revisionNumber: number, checksum: string): string {
  return `r${revisionNumber}-${checksum.slice(0, 12)}-${randomUUID().replaceAll('-', '').slice(0, 16)}`;
}

function invariantConflict(
  module: ModuleImportV1,
  base: ModuleBaseDocument
): string | null {
  for (const field of INVARIANT_FIELDS) {
    if (module[field] !== base[field]) {
      return `Base invariant ${field} changed from ${JSON.stringify(base[field])} to ${JSON.stringify(module[field])}`;
    }
  }
  return null;
}

function newBase(module: ModuleImportV1, now: unknown): Record<string, unknown> {
  return {
    id: module.id,
    courseId: module.courseId,
    moduleNumber: module.moduleNumber,
    order: module.order,
    estimatedMinutes: module.estimatedMinutes,
    difficulty: module.difficulty,
    access: module.access,
    lifecycle: 'draft',
    publishedLanguages: [],
    publishedCatalog: {},
    createdAt: now,
    updatedAt: now,
  };
}

function currentRevisionId(descriptor: ModuleTranslationDocument | null): string | null {
  return descriptor?.draftRevisionId ?? descriptor?.publishedRevisionId ?? null;
}

export async function writeDraftRevision(
  store: ContentWriteStore,
  request: DraftWriteRequest,
  options: DraftWriterOptions = {}
): Promise<DraftWriteResult> {
  const makeRevisionId = options.revisionIdFactory ?? defaultRevisionId;
  const { module } = request;
  return store.runTransaction(async (transaction) => {
    const basePath = phase4Paths.module(module.id);
    const descriptorPath = phase4Paths.descriptor(module.id, module.language);
    const baseRaw = await transaction.get(basePath);
    const descriptorRaw = await transaction.get(descriptorPath);
    const base = baseRaw.exists ? moduleBaseDocumentSchema.parse(baseRaw.data) : null;
    const descriptor = descriptorRaw.exists
      ? moduleTranslationDocumentSchema.parse(descriptorRaw.data)
      : null;

    if (!base && descriptor) {
      throw new Phase4OperationError(
        'orphan-descriptor',
        `${module.id}/${module.language} descriptor exists without a base module`
      );
    }
    if (base) {
      const conflict = invariantConflict(module, base);
      if (conflict) throw new Phase4OperationError('base-invariant-conflict', conflict);
    }
    if (descriptor && (descriptor.moduleId !== module.id || descriptor.language !== module.language)) {
      throw new Phase4OperationError(
        'descriptor-identity-conflict',
        `${module.id}/${module.language} descriptor identity is invalid`
      );
    }

    const currentId = currentRevisionId(descriptor);
    let currentChecksum: string | null = null;
    if (currentId) {
      const currentRaw = await transaction.get(
        phase4Paths.revision(module.id, module.language, currentId)
      );
      if (!currentRaw.exists) {
        throw new Phase4OperationError(
          'current-revision-missing',
          `Current revision ${currentId} does not exist`
        );
      }
      currentChecksum = parseAndVerifyRevision(
        currentRaw.data,
        module.id,
        module.language,
        currentId
      ).checksum;
    }

    if (currentChecksum === request.checksum) {
      return {
        moduleId: module.id,
        language: module.language,
        sourceFile: request.sourceFile,
        plannedAction: request.plannedAction,
        status: 'NO_OP',
        revisionId: currentId,
        revisionNumber: null,
        checksum: request.checksum,
      };
    }

    if (currentId !== request.plannedCurrentRevision) {
      throw new Phase4OperationError(
        'stale-plan',
        `Plan expected current revision ${JSON.stringify(request.plannedCurrentRevision)}, transaction found ${JSON.stringify(currentId)}`
      );
    }
    const actualNextRevision = descriptor?.nextRevisionNumber ?? 1;
    if (actualNextRevision !== request.plannedNextRevisionNumber) {
      throw new Phase4OperationError(
        'next-revision-conflict',
        `Plan expected next revision ${request.plannedNextRevisionNumber}, transaction found ${actualNextRevision}`
      );
    }
    if (currentId === null) {
      if (module.expectedRevision !== null) {
        throw new Phase4OperationError(
          'expected-revision-conflict',
          'New translation requires expectedRevision null'
        );
      }
    } else if (module.expectedRevision !== currentId) {
      throw new Phase4OperationError(
        'expected-revision-conflict',
        `expectedRevision ${JSON.stringify(module.expectedRevision)} does not match ${currentId}`
      );
    }

    const revisionNumber = actualNextRevision;
    const revisionId = makeRevisionId(revisionNumber, request.checksum);
    if (!/^[A-Za-z0-9][A-Za-z0-9._:-]{5,159}$/.test(revisionId)) {
      throw new Phase4OperationError('invalid-revision-id', `Generated revision ID is invalid: ${revisionId}`);
    }
    const revisionPath = phase4Paths.revision(
      module.id,
      module.language,
      revisionId
    );
    const collision = await transaction.get(revisionPath);
    if (collision.exists) {
      throw new Phase4OperationError(
        'revision-id-collision',
        `Immutable revision ${revisionId} already exists`
      );
    }

    const now = store.now();
    if (!base) transaction.create(basePath, newBase(module, now));
    const revision = {
      schemaVersion: 1,
      revisionNumber,
      language: module.language,
      title: module.title,
      description: module.description,
      slug: module.slug,
      tags: module.tags,
      blocks: module.blocks,
      checksum: request.checksum,
      createdAt: now,
      createdBy: request.identity.actor,
      importBatchId: request.batchId,
      sourceFile: request.sourceFile,
    };
    transaction.create(revisionPath, revision);

    const nextDescriptor = {
      moduleId: module.id,
      language: module.language,
      draftRevisionId: revisionId,
      publishedRevisionId: descriptor?.publishedRevisionId ?? null,
      nextRevisionNumber: revisionNumber + 1,
      hasUnpublishedChanges: revisionId !== (descriptor?.publishedRevisionId ?? null),
      updatedAt: now,
      updatedBy: request.identity.actor,
      importBatchId: request.batchId,
      verifiedDraftRevisionId: null,
      verifiedDraftChecksum: null,
      verifiedAt: null,
      verifiedBy: null,
    };
    if (descriptor) transaction.set(descriptorPath, nextDescriptor);
    else transaction.create(descriptorPath, nextDescriptor);

    transaction.set(
      phase4Paths.importItem(request.batchId, module.id, module.language),
      {
        moduleId: module.id,
        language: module.language,
        sourceFile: request.sourceFile,
        plannedAction: request.plannedAction,
        resultingRevisionId: revisionId,
        checksum: request.checksum,
        status: 'IMPORTED_UNVERIFIED',
        error: null,
        updatedAt: now,
      }
    );

    return {
      moduleId: module.id,
      language: module.language,
      sourceFile: request.sourceFile,
      plannedAction: request.plannedAction,
      status: descriptor ? 'UPDATED_DRAFT' : 'CREATED',
      revisionId,
      revisionNumber,
      checksum: request.checksum,
    };
  });
}

