import { randomUUID } from 'node:crypto';
import type { ImportPlan, ImportValidationReport } from '../../src/content/import/types';
import type { ModuleImportV1 } from '../../src/content/schemas';
import { writeDraftRevision, type DraftWriterOptions } from './draftWriter';
import { phase4Paths } from './paths';
import type { ServerPlanningState } from './planningReader';
import type {
  ContentWriteStore,
  DraftWriteResult,
  ExplicitFirebaseTarget,
  ImportIdentity,
} from './types';
import { Phase4OperationError } from './types';
import { verifyDraft } from './verifier';

export interface DraftImportRequest {
  validation: ImportValidationReport;
  plan: ImportPlan;
  planningSnapshots: Map<string, ServerPlanningState>;
  target: ExplicitFirebaseTarget;
  identity: ImportIdentity;
  batchIdFactory?: () => string;
  draftWriterOptions?: DraftWriterOptions;
}

export interface DraftImportResult {
  batchId: string;
  status: 'COMPLETED' | 'PARTIAL' | 'FAILED';
  items: DraftWriteResult[];
  verified: number;
  failed: number;
  noOp: number;
}

function defaultBatchId(): string {
  return `import-${new Date().toISOString().replace(/[-:.TZ]/g, '').slice(0, 14)}-${randomUUID().replaceAll('-', '').slice(0, 16)}`;
}

function requireCommittablePlan(plan: ImportPlan): void {
  if (
    plan.summary.errors > 0 ||
    plan.summary.conflict > 0 ||
    plan.summary.invalid > 0
  ) {
    throw new Phase4OperationError(
      'plan-not-committable',
      'Import plan contains errors, conflicts, or invalid items; no batch was started'
    );
  }
}

export async function importDraftBatch(
  store: ContentWriteStore,
  request: DraftImportRequest
): Promise<DraftImportResult> {
  requireCommittablePlan(request.plan);
  if (request.validation.summary.errors > 0) {
    throw new Phase4OperationError(
      'validation-not-committable',
      'Fresh local validation contains errors; no batch was started'
    );
  }
  const actionable = request.plan.summary.create + request.plan.summary.updateDraft;
  if (actionable === 0) {
    const items: DraftWriteResult[] = request.plan.items
      .filter(
        (item) =>
          item.status === 'NO_OP' &&
          item.moduleId &&
          item.language &&
          item.checksum
      )
      .map((item) => ({
        moduleId: item.moduleId!,
        language: item.language! as ModuleImportV1['language'],
        sourceFile: item.file,
        plannedAction: 'UPDATE_DRAFT' as const,
        status: 'NO_OP' as const,
        revisionId: item.currentRevision ?? null,
        revisionNumber: null,
        checksum: item.checksum!,
      }));
    return {
      batchId: 'NO_OP',
      status: 'COMPLETED',
      items,
      verified: 0,
      failed: 0,
      noOp: items.length,
    };
  }
  const batchId = (request.batchIdFactory ?? defaultBatchId)();
  if (!/^[A-Za-z0-9][A-Za-z0-9._:-]{5,159}$/.test(batchId)) {
    throw new Phase4OperationError('invalid-batch-id', `Generated batch ID is invalid: ${batchId}`);
  }
  const batchPath = phase4Paths.importBatch(batchId);
  if ((await store.getDocument(batchPath)).exists) {
    throw new Phase4OperationError(
      'batch-id-collision',
      `Import batch ${batchId} already exists`
    );
  }
  const startedAt = store.now();
  await store.createDocument(batchPath, {
    batchId,
    batchName: request.plan.batchName ?? null,
    source: request.plan.target,
    targetProject: request.target.projectId,
    targetDatabase: request.target.databaseId,
    emulator: request.target.mode === 'emulator',
    startedAt,
    completedAt: null,
    importer: request.identity.actor,
    status: 'RUNNING',
    planSummary: request.plan.summary,
    checksums: Object.fromEntries(
      request.plan.items
        .filter((item) => item.moduleId && item.language && item.checksum)
        .map((item) => [`${item.moduleId}_${item.language}`, item.checksum])
    ),
  });

  const results: DraftWriteResult[] = [];
  let verified = 0;
  let failed = 0;
  let noOp = 0;
  for (const planned of request.plan.items) {
    if (!planned.moduleId || !planned.language || !planned.checksum) continue;
    const validated = request.validation.items.find(
      (item) =>
        item.module?.id === planned.moduleId &&
        item.module?.language === planned.language
    );
    if (!validated?.module) {
      failed += 1;
      continue;
    }
    const module: ModuleImportV1 = validated.module;
    const itemPath = phase4Paths.importItem(
      batchId,
      planned.moduleId,
      planned.language
    );
    if (planned.status === 'NO_OP') {
      noOp += 1;
      const result: DraftWriteResult = {
        moduleId: module.id,
        language: module.language,
        sourceFile: validated.file,
        plannedAction: 'UPDATE_DRAFT',
        status: 'NO_OP',
        revisionId: planned.currentRevision ?? null,
        revisionNumber: null,
        checksum: planned.checksum,
      };
      results.push(result);
      await store.setDocument(itemPath, {
        moduleId: module.id,
        language: module.language,
        sourceFile: validated.file,
        plannedAction: 'NO_OP',
        resultingRevisionId: result.revisionId,
        checksum: planned.checksum,
        status: 'NO_OP',
        error: null,
        updatedAt: store.now(),
      });
      continue;
    }
    if (planned.status !== 'CREATE' && planned.status !== 'UPDATE_DRAFT') {
      failed += 1;
      continue;
    }

    const snapshot = request.planningSnapshots.get(
      `${planned.moduleId}/${planned.language}`
    );
    if (!snapshot) {
      failed += 1;
      await store.setDocument(itemPath, {
        moduleId: module.id,
        language: module.language,
        sourceFile: validated.file,
        plannedAction: planned.status,
        resultingRevisionId: null,
        checksum: planned.checksum,
        status: 'FAILED',
        error: 'Planning snapshot is missing',
        updatedAt: store.now(),
      });
      continue;
    }

    try {
      const result = await writeDraftRevision(
        store,
        {
          module,
          sourceFile: validated.file,
          checksum: planned.checksum,
          plannedAction: planned.status,
          plannedCurrentRevision: planned.currentRevision ?? null,
          plannedNextRevisionNumber: snapshot.nextRevisionNumber,
          batchId,
          identity: request.identity,
        },
        request.draftWriterOptions
      );
      if (result.status === 'NO_OP') {
        results.push(result);
        noOp += 1;
        await store.setDocument(itemPath, {
          moduleId: module.id,
          language: module.language,
          sourceFile: validated.file,
          plannedAction: planned.status,
          resultingRevisionId: result.revisionId,
          checksum: result.checksum,
          status: 'NO_OP',
          error: null,
          updatedAt: store.now(),
        });
        continue;
      }
      const verification = await verifyDraft(store, {
        moduleId: module.id,
        language: module.language,
        identity: request.identity,
        persist: true,
        expectedRevisionId: result.revisionId ?? undefined,
        expectedChecksum: result.checksum,
        batchId,
      });
      if (verification.valid && verification.persisted) verified += 1;
      else {
        failed += 1;
        result.status = 'FAILED';
        result.error = verification.errors.join('; ');
      }
      results.push(result);
    } catch (error) {
      failed += 1;
      const message = error instanceof Error ? error.message : String(error);
      const result: DraftWriteResult = {
        moduleId: module.id,
        language: module.language,
        sourceFile: validated.file,
        plannedAction: planned.status,
        status: error instanceof Phase4OperationError && /conflict|stale/.test(error.code)
          ? 'CONFLICT'
          : 'FAILED',
        revisionId: null,
        revisionNumber: null,
        checksum: planned.checksum,
        error: message,
      };
      results.push(result);
      await store.setDocument(itemPath, {
        moduleId: module.id,
        language: module.language,
        sourceFile: validated.file,
        plannedAction: planned.status,
        resultingRevisionId: null,
        checksum: planned.checksum,
        status: result.status,
        error: message,
        updatedAt: store.now(),
      });
    }
  }

  const status = failed === 0
    ? 'COMPLETED'
    : verified === 0 && actionable > 0
      ? 'FAILED'
      : 'PARTIAL';
  await store.updateDocument(batchPath, {
    status,
    completedAt: store.now(),
    itemCounts: {
      total: request.plan.summary.total,
      verified,
      failed,
      noOp,
    },
  });
  return { batchId, status, items: results, verified, failed, noOp };
}
