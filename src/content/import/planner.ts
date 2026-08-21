import type { ModuleImportV1 } from '../schemas';
import type {
  ImportIssue,
  ImportItemPlan,
  ImportPlan,
  ImportPlanningEnvironment,
  ImportPlanStatus,
  ImportSummary,
  ImportValidationReport,
} from './types';

export type ModuleInvariantState = Pick<
  ModuleImportV1,
  'id' | 'courseId' | 'moduleNumber' | 'order' | 'estimatedMinutes' | 'difficulty' | 'access'
>;

export interface ExistingTranslationPlanningState {
  base: ModuleInvariantState | null;
  descriptorExists: boolean;
  draftRevisionId: string | null;
  publishedRevisionId: string | null;
  draftChecksum: string | null;
  publishedChecksum: string | null;
}

/** The Phase 3 planner deliberately exposes one read method and no write method. */
export interface ImportPlanningReadSource {
  getExistingTranslationState(
    moduleId: string,
    language: ModuleImportV1['language']
  ): Promise<ExistingTranslationPlanningState>;
}

const INVARIANT_FIELDS = [
  'id',
  'courseId',
  'moduleNumber',
  'order',
  'estimatedMinutes',
  'difficulty',
  'access',
] as const;

function plannerIssue(
  severity: ImportIssue['severity'],
  code: string,
  file: string,
  module: ModuleImportV1,
  message: string
): ImportIssue {
  return {
    severity,
    code,
    file,
    moduleId: module.id,
    language: module.language,
    message,
  };
}

function itemPlan(
  file: string,
  status: ImportPlanStatus,
  message: string,
  issues: ImportIssue[],
  module?: ModuleImportV1,
  checksum?: string,
  currentRevision?: string | null
): ImportItemPlan {
  return {
    file,
    moduleId: module?.id,
    language: module?.language,
    checksum,
    expectedRevision: module?.expectedRevision,
    currentRevision,
    status,
    message,
    issues,
  };
}

function summarize(items: ImportItemPlan[], issues: ImportIssue[]): ImportSummary {
  return {
    total: items.length,
    create: items.filter((item) => item.status === 'CREATE').length,
    updateDraft: items.filter((item) => item.status === 'UPDATE_DRAFT').length,
    noOp: items.filter((item) => item.status === 'NO_OP').length,
    conflict: items.filter((item) => item.status === 'CONFLICT').length,
    invalid: items.filter((item) => item.status === 'INVALID').length,
    errors: issues.filter((candidate) => candidate.severity === 'ERROR').length,
    warnings: issues.filter((candidate) => candidate.severity === 'WARNING').length,
  };
}

function planningStateError(state: ExistingTranslationPlanningState): string | null {
  if (!state.base && state.descriptorExists) {
    return 'Translation descriptor exists without a module base';
  }
  if (
    !state.descriptorExists &&
    (state.draftRevisionId !== null ||
      state.publishedRevisionId !== null ||
      state.draftChecksum !== null ||
      state.publishedChecksum !== null)
  ) {
    return 'Revision state exists without a translation descriptor';
  }
  if (state.draftRevisionId === null && state.draftChecksum !== null) {
    return 'Draft checksum exists without a draft revision ID';
  }
  if (state.publishedRevisionId === null && state.publishedChecksum !== null) {
    return 'Published checksum exists without a published revision ID';
  }
  return null;
}

function invariantConflict(
  module: ModuleImportV1,
  existing: ModuleInvariantState
): string | null {
  for (const field of INVARIANT_FIELDS) {
    if (module[field] !== existing[field]) {
      return `Existing base invariant ${field} is ${JSON.stringify(existing[field])}, input is ${JSON.stringify(module[field])}`;
    }
  }
  return null;
}

export async function createImportPlan(
  validation: ImportValidationReport,
  source: ImportPlanningReadSource,
  environment: ImportPlanningEnvironment
): Promise<ImportPlan> {
  const items: ImportItemPlan[] = [];
  const planIssues: ImportIssue[] = [];

  for (const validated of validation.items) {
    const fileIssues = validation.issues.filter(
      (candidate) => candidate.file === validated.file && candidate.severity === 'ERROR'
    );
    if (!validated.valid || !validated.module || !validated.checksum) {
      items.push(
        itemPlan(
          validated.file,
          'INVALID',
          'Local validation failed; existing state was not read for this item',
          fileIssues,
          validated.module,
          validated.checksum
        )
      );
      continue;
    }

    const module = validated.module;
    let existing: ExistingTranslationPlanningState;
    try {
      existing = await source.getExistingTranslationState(module.id, module.language);
    } catch (error) {
      const readIssue = plannerIssue(
        'ERROR',
        'planning-read-failed',
        validated.file,
        module,
        error instanceof Error ? error.message : 'Unknown Firestore planning read failure'
      );
      planIssues.push(readIssue);
      items.push(
        itemPlan(
          validated.file,
          'INVALID',
          'Existing state could not be read safely',
          [readIssue],
          module,
          validated.checksum
        )
      );
      continue;
    }

    const inconsistentState = planningStateError(existing);
    if (inconsistentState) {
      const readIssue = plannerIssue(
        'ERROR',
        'planning-state-invalid',
        validated.file,
        module,
        inconsistentState
      );
      planIssues.push(readIssue);
      items.push(
        itemPlan(
          validated.file,
          'INVALID',
          inconsistentState,
          [readIssue],
          module,
          validated.checksum,
          existing.draftRevisionId ?? existing.publishedRevisionId
        )
      );
      continue;
    }

    if (existing.base) {
      const conflict = invariantConflict(module, existing.base);
      if (conflict) {
        const conflictIssue = plannerIssue(
          'ERROR',
          'existing-invariant-conflict',
          validated.file,
          module,
          conflict
        );
        planIssues.push(conflictIssue);
        items.push(
          itemPlan(
            validated.file,
            'CONFLICT',
            conflict,
            [conflictIssue],
            module,
            validated.checksum,
            existing.draftRevisionId ?? existing.publishedRevisionId
          )
        );
        continue;
      }
    }

    const currentRevision = existing.draftRevisionId ?? existing.publishedRevisionId;
    const currentChecksum = existing.draftRevisionId
      ? existing.draftChecksum
      : existing.publishedChecksum;

    if (currentRevision !== null && currentChecksum === null) {
      const readIssue = plannerIssue(
        'ERROR',
        'current-checksum-missing',
        validated.file,
        module,
        `Current revision ${currentRevision} has no readable checksum`
      );
      planIssues.push(readIssue);
      items.push(
        itemPlan(
          validated.file,
          'INVALID',
          readIssue.message,
          [readIssue],
          module,
          validated.checksum,
          currentRevision
        )
      );
      continue;
    }

    if (currentChecksum === validated.checksum) {
      const noOpIssue = plannerIssue(
        'NO-OP',
        'checksum-unchanged',
        validated.file,
        module,
        'Localized revision checksum is unchanged'
      );
      planIssues.push(noOpIssue);
      items.push(
        itemPlan(
          validated.file,
          'NO_OP',
          'No content change detected',
          [noOpIssue],
          module,
          validated.checksum,
          currentRevision
        )
      );
      continue;
    }

    if (!existing.descriptorExists || currentRevision === null) {
      if (module.expectedRevision !== null) {
        const conflictIssue = plannerIssue(
          'ERROR',
          'expected-revision-conflict',
          validated.file,
          module,
          `New translation has no current revision but expectedRevision is ${module.expectedRevision}`
        );
        planIssues.push(conflictIssue);
        items.push(
          itemPlan(
            validated.file,
            'CONFLICT',
            conflictIssue.message,
            [conflictIssue],
            module,
            validated.checksum,
            null
          )
        );
      } else {
        items.push(
          itemPlan(
            validated.file,
            'CREATE',
            existing.base
              ? 'Create a new language translation draft'
              : 'Create a new module base and language translation draft',
            [],
            module,
            validated.checksum,
            null
          )
        );
      }
      continue;
    }

    if (module.expectedRevision !== currentRevision) {
      const conflictIssue = plannerIssue(
        'ERROR',
        'expected-revision-conflict',
        validated.file,
        module,
        `expectedRevision ${JSON.stringify(module.expectedRevision)} does not match current revision ${JSON.stringify(currentRevision)}`
      );
      planIssues.push(conflictIssue);
      items.push(
        itemPlan(
          validated.file,
          'CONFLICT',
          conflictIssue.message,
          [conflictIssue],
          module,
          validated.checksum,
          currentRevision
        )
      );
      continue;
    }

    items.push(
      itemPlan(
        validated.file,
        'UPDATE_DRAFT',
        'Content changed and expectedRevision matches the current draft/published revision',
        [],
        module,
        validated.checksum,
        currentRevision
      )
    );
  }

  const issues = [...validation.issues, ...planIssues];
  return {
    target: validation.target,
    batchName: validation.batchName,
    environment,
    items,
    issues,
    summary: summarize(items, issues),
    noDataWasWritten: true,
  };
}
