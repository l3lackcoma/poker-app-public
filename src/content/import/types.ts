import type { ModuleImportV1 } from '../schemas';

export type ImportIssueSeverity = 'ERROR' | 'WARNING' | 'NO-OP' | 'INFO';

export interface ImportIssue {
  severity: ImportIssueSeverity;
  code: string;
  file: string;
  moduleId?: string;
  language?: string;
  blockId?: string;
  message: string;
}

export interface ValidatedImportItem {
  file: string;
  module?: ModuleImportV1;
  checksum?: string;
  approximateBytes?: number;
  valid: boolean;
}

export interface ImportValidationSummary {
  files: number;
  valid: number;
  invalid: number;
  errors: number;
  warnings: number;
}

export interface ImportValidationReport {
  target: string;
  batchName?: string;
  items: ValidatedImportItem[];
  issues: ImportIssue[];
  summary: ImportValidationSummary;
}

export type ImportPlanStatus =
  | 'CREATE'
  | 'UPDATE_DRAFT'
  | 'NO_OP'
  | 'CONFLICT'
  | 'INVALID';

export interface ImportItemPlan {
  file: string;
  moduleId?: string;
  language?: string;
  checksum?: string;
  expectedRevision?: string | null;
  currentRevision?: string | null;
  status: ImportPlanStatus;
  message: string;
  issues: ImportIssue[];
}

export interface ImportSummary {
  total: number;
  create: number;
  updateDraft: number;
  noOp: number;
  conflict: number;
  invalid: number;
  errors: number;
  warnings: number;
}

export interface ImportPlanningEnvironment {
  projectId: string;
  databaseId: string;
  mode: 'emulator' | 'live' | 'mock';
}

export interface ImportPlan {
  target: string;
  batchName?: string;
  environment: ImportPlanningEnvironment;
  items: ImportItemPlan[];
  issues: ImportIssue[];
  summary: ImportSummary;
  noDataWasWritten: true;
}
