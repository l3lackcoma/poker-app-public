import type { LanguageCode } from '../../src/content/languages';
import type { ModuleImportV1 } from '../../src/content/schemas';

export interface StoredDocument {
  id: string;
  exists: boolean;
  data: unknown | null;
}

export interface ContentReadStore {
  getDocument(path: string): Promise<StoredDocument>;
}

export interface ContentWriteTransaction {
  get(path: string): Promise<StoredDocument>;
  create(path: string, data: Record<string, unknown>): void;
  set(path: string, data: Record<string, unknown>): void;
  update(path: string, data: Record<string, unknown>): void;
}

export interface ContentWriteStore extends ContentReadStore {
  runTransaction<T>(callback: (transaction: ContentWriteTransaction) => Promise<T>): Promise<T>;
  createDocument(path: string, data: Record<string, unknown>): Promise<void>;
  setDocument(path: string, data: Record<string, unknown>): Promise<void>;
  updateDocument(path: string, data: Record<string, unknown>): Promise<void>;
  now(): unknown;
}

export interface ExplicitFirebaseTarget {
  projectId: string;
  databaseId: string;
  mode: 'emulator' | 'live';
  emulatorHost?: string;
}

export type Phase4Operation = 'IMPORT DRAFTS' | 'VERIFY DRAFT' | 'PUBLISH' | 'UNPUBLISH' | 'ROLLBACK';

export interface WriteAuthorizationRequest {
  operation: Phase4Operation;
  commit: boolean;
  projectId?: string;
  databaseId?: string;
  emulatorHost?: string;
  configuredEmulatorHost?: string;
  allowLive: boolean;
  allowedProjects?: string;
  sourceLabel?: string;
}

export interface ImportIdentity {
  actor: string;
}

export type DraftWriteStatus = 'CREATED' | 'UPDATED_DRAFT' | 'NO_OP' | 'CONFLICT' | 'FAILED';

export interface DraftWriteResult {
  moduleId: string;
  language: LanguageCode;
  sourceFile: string;
  plannedAction: 'CREATE' | 'UPDATE_DRAFT';
  status: DraftWriteStatus;
  revisionId: string | null;
  revisionNumber: number | null;
  checksum: string;
  error?: string;
}

export interface DraftWriteRequest {
  module: ModuleImportV1;
  sourceFile: string;
  checksum: string;
  plannedAction: 'CREATE' | 'UPDATE_DRAFT';
  plannedCurrentRevision: string | null;
  plannedNextRevisionNumber: number;
  batchId: string;
  identity: ImportIdentity;
}

export interface VerificationResult {
  moduleId: string;
  language: LanguageCode;
  revisionId: string | null;
  checksum: string | null;
  valid: boolean;
  persisted: boolean;
  errors: string[];
}

export interface PublicationTarget {
  moduleId: string;
  language: LanguageCode;
}

export interface PublicationResult extends PublicationTarget {
  revisionId: string | null;
  status: 'PUBLISHED' | 'UNPUBLISHED';
}

export interface RollbackPreview extends PublicationTarget {
  currentRevisionId: string | null;
  targetRevisionId: string;
  targetChecksum: string;
  targetTitle: string;
}

export class Phase4OperationError extends Error {
  constructor(
    public readonly code: string,
    message: string
  ) {
    super(message);
    this.name = 'Phase4OperationError';
  }
}
