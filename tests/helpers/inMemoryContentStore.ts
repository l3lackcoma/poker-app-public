import path from 'node:path';
import type {
  ContentWriteStore,
  ContentWriteTransaction,
  StoredDocument,
} from '../../server/content-import/types';

export interface RecordedWrite {
  operation: 'create' | 'set' | 'update';
  path: string;
}

function clone<T>(value: T): T {
  return structuredClone(value);
}

function snapshot(docPath: string, documents: Map<string, unknown>): StoredDocument {
  const data = documents.get(docPath);
  return {
    id: path.posix.basename(docPath),
    exists: documents.has(docPath),
    data: documents.has(docPath) ? clone(data) : null,
  };
}

export class InMemoryContentStore implements ContentWriteStore {
  private documents = new Map<string, unknown>();
  private clock = 1;
  readonly writes: RecordedWrite[] = [];
  beforeTransaction?: () => void;

  seed(docPath: string, data: unknown): void {
    this.documents.set(docPath, clone(data));
  }

  read<T = unknown>(docPath: string): T | undefined {
    const value = this.documents.get(docPath);
    return value === undefined ? undefined : clone(value as T);
  }

  has(docPath: string): boolean {
    return this.documents.has(docPath);
  }

  allPaths(): string[] {
    return [...this.documents.keys()].sort();
  }

  async getDocument(docPath: string): Promise<StoredDocument> {
    return snapshot(docPath, this.documents);
  }

  async runTransaction<T>(
    callback: (transaction: ContentWriteTransaction) => Promise<T>
  ): Promise<T> {
    const beforeTransaction = this.beforeTransaction;
    this.beforeTransaction = undefined;
    beforeTransaction?.();
    const staged = new Map<string, unknown>(
      [...this.documents].map(([key, value]) => [key, clone(value)])
    );
    const stagedWrites: RecordedWrite[] = [];
    const transaction: ContentWriteTransaction = {
      get: async (docPath) => snapshot(docPath, staged),
      create: (docPath, data) => {
        if (staged.has(docPath)) throw new Error(`Document already exists: ${docPath}`);
        staged.set(docPath, clone(data));
        stagedWrites.push({ operation: 'create', path: docPath });
      },
      set: (docPath, data) => {
        staged.set(docPath, clone(data));
        stagedWrites.push({ operation: 'set', path: docPath });
      },
      update: (docPath, data) => {
        const current = staged.get(docPath);
        if (!current || typeof current !== 'object') {
          throw new Error(`Cannot update missing document: ${docPath}`);
        }
        staged.set(docPath, { ...(current as Record<string, unknown>), ...clone(data) });
        stagedWrites.push({ operation: 'update', path: docPath });
      },
    };
    const result = await callback(transaction);
    this.documents = staged;
    this.writes.push(...stagedWrites);
    return result;
  }

  async createDocument(docPath: string, data: Record<string, unknown>): Promise<void> {
    if (this.documents.has(docPath)) throw new Error(`Document already exists: ${docPath}`);
    this.documents.set(docPath, clone(data));
    this.writes.push({ operation: 'create', path: docPath });
  }

  async setDocument(docPath: string, data: Record<string, unknown>): Promise<void> {
    this.documents.set(docPath, clone(data));
    this.writes.push({ operation: 'set', path: docPath });
  }

  async updateDocument(docPath: string, data: Record<string, unknown>): Promise<void> {
    const current = this.documents.get(docPath);
    if (!current || typeof current !== 'object') {
      throw new Error(`Cannot update missing document: ${docPath}`);
    }
    this.documents.set(docPath, {
      ...(current as Record<string, unknown>),
      ...clone(data),
    });
    this.writes.push({ operation: 'update', path: docPath });
  }

  now(): unknown {
    const timestamp = { seconds: this.clock, nanoseconds: 0 };
    this.clock += 1;
    return timestamp;
  }
}
