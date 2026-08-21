import type { User as FirebaseUser } from 'firebase/auth';
import {
  collection,
  doc,
  getDocFromServer,
  getDocsFromServer,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  where,
  type Firestore,
  type Transaction,
} from 'firebase/firestore';
import { isDemoModeEnabled } from '../config/env';
import type { LanguageCode } from '../content/languages';
import type { ModuleData } from '../types';
import { ALL_SEED_MODULES } from 'curriculum-seed-modules';
import {
  AdminCmsError,
  adminContentPaths,
  computeAdminRevisionChecksum,
  createAdminCurriculumService,
  type AdminCurriculumService,
  type AdminCurriculumStore,
  type AdminCurriculumTransaction,
  type AdminLocalizedContent,
  type AdminStoredDocument,
} from './adminCurriculumService';
import { auth, db, isLiveFirebase } from './firebase';

function snapshot(
  id: string,
  exists: boolean,
  data: unknown | null
): AdminStoredDocument {
  return { id, exists, data };
}

function firebaseTransactionAdapter(
  firestore: Firestore,
  transaction: Transaction
): AdminCurriculumTransaction {
  return {
    async get(path) {
      const result = await transaction.get(doc(firestore, path));
      return snapshot(result.id, result.exists(), result.exists() ? result.data() : null);
    },
    create(path, data) {
      // A prior transactional read establishes non-existence. If another writer
      // wins the race, Firestore retries and the service reports a conflict.
      transaction.set(doc(firestore, path), data);
    },
    set(path, data) {
      transaction.set(doc(firestore, path), data);
    },
    update(path, data) {
      transaction.update(doc(firestore, path), data);
    },
  };
}

export function createFirebaseAdminCurriculumStore(
  firestore: Firestore
): AdminCurriculumStore {
  return {
    async listModuleBases(courseId) {
      const result = await getDocsFromServer(
        query(
          collection(firestore, 'modules'),
          where('courseId', '==', courseId),
          where('lifecycle', 'in', ['draft', 'active', 'archived']),
          orderBy('order', 'asc')
        )
      );
      return result.docs.map((document) =>
        snapshot(document.id, true, document.data())
      );
    },
    async getDocument(path) {
      const result = await getDocFromServer(doc(firestore, path));
      return snapshot(result.id, result.exists(), result.exists() ? result.data() : null);
    },
    runTransaction(callback) {
      return runTransaction(firestore, (transaction) =>
        callback(firebaseTransactionAdapter(firestore, transaction))
      );
    },
    now: () => serverTimestamp(),
  };
}

async function requireClaimedFirebaseAdmin(
  currentUser: FirebaseUser | null
): Promise<string> {
  if (!currentUser || currentUser.uid.startsWith('demo-')) {
    throw new AdminCmsError(
      'authorization',
      'A real Firebase administrator session is required for curriculum access.'
    );
  }
  const token = await currentUser.getIdTokenResult();
  if (token.claims.admin !== true) {
    throw new AdminCmsError(
      'authorization',
      'The Firebase ID token does not contain the required admin: true claim.'
    );
  }
  return currentUser.uid;
}

export function createFirebaseAdminCourseRepository(
  firestore: Firestore,
  currentUser: () => FirebaseUser | null
): AdminCurriculumService {
  return createAdminCurriculumService(createFirebaseAdminCurriculumStore(firestore), {
    authorize: async () => {
      await requireClaimedFirebaseAdmin(currentUser());
    },
    actor: () => requireClaimedFirebaseAdmin(currentUser()),
  });
}

function clone<T>(value: T): T {
  return structuredClone(value);
}

class DemoRevisionStore implements AdminCurriculumStore {
  private documents = new Map<string, unknown>();
  private clock = 1;

  seed(path: string, data: unknown): void {
    this.documents.set(path, clone(data));
  }

  private read(path: string, documents = this.documents): AdminStoredDocument {
    const id = path.split('/').at(-1) ?? path;
    return snapshot(
      id,
      documents.has(path),
      documents.has(path) ? clone(documents.get(path)) : null
    );
  }

  async listModuleBases(courseId: 'beginner' | 'advanced') {
    return [...this.documents.entries()]
      .filter(([path, data]) => {
        if (!/^modules\/[^/]+$/.test(path)) return false;
        return (data as { courseId?: unknown }).courseId === courseId;
      })
      .map(([path]) => this.read(path))
      .sort((left, right) =>
        ((left.data as { order: number }).order ?? 0) -
        ((right.data as { order: number }).order ?? 0)
      );
  }

  async getDocument(path: string) {
    return this.read(path);
  }

  async runTransaction<T>(
    callback: (transaction: AdminCurriculumTransaction) => Promise<T>
  ): Promise<T> {
    const staged = new Map(
      [...this.documents].map(([path, data]) => [path, clone(data)] as const)
    );
    const transaction: AdminCurriculumTransaction = {
      get: async (path) => this.read(path, staged),
      create: (path, data) => {
        if (staged.has(path)) throw new Error(`Document already exists: ${path}`);
        staged.set(path, clone(data));
      },
      set: (path, data) => staged.set(path, clone(data)),
      update: (path, data) => {
        const current = staged.get(path);
        if (!current || typeof current !== 'object') {
          throw new Error(`Document does not exist: ${path}`);
        }
        staged.set(path, { ...(current as Record<string, unknown>), ...clone(data) });
      },
    };
    const result = await callback(transaction);
    this.documents = staged;
    return result;
  }

  now(): { seconds: number; nanoseconds: number } {
    return { seconds: this.clock++, nanoseconds: 0 };
  }
}

function seedLocalizedContent(module: ModuleData): AdminLocalizedContent {
  const candidateSlug = module.slug ?? module.id;
  return {
    title: module.title,
    description: module.description,
    slug: /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(candidateSlug)
      ? candidateSlug
      : module.id,
    tags: module.tags ?? [],
    blocks: module.blocks.map((block, index) => ({ ...block, order: index + 1 })),
  };
}

async function createDemoAdminCourseRepository(): Promise<AdminCurriculumService> {
  const store = new DemoRevisionStore();
  const timestamp = { seconds: 1, nanoseconds: 0 };
  for (const module of ALL_SEED_MODULES) {
    const content = seedLocalizedContent(module);
    const checksum = await computeAdminRevisionChecksum('en', content);
    const revisionId = 'r1-demo-en';
    const isPublished = module.published === true || module.isPublished === true;
    store.seed(adminContentPaths.module(module.id), {
      id: module.id,
      courseId: module.courseId,
      moduleNumber: module.moduleNumber,
      order: module.order,
      estimatedMinutes: module.estimatedMinutes,
      difficulty:
        module.difficulty === 'intermediate' || module.difficulty === 'advanced'
          ? module.difficulty
          : 'beginner',
      access: 'authenticated',
      lifecycle: isPublished ? 'active' : 'draft',
      publishedLanguages: isPublished ? ['en'] : [],
      publishedCatalog: isPublished
        ? {
            en: {
              revisionId,
              title: content.title,
              description: content.description,
              slug: content.slug,
              hasInteractive: content.blocks.some(
                (block) => block.type === 'interactive-example'
              ),
            },
          }
        : {},
      createdAt: timestamp,
      updatedAt: timestamp,
    });
    store.seed(adminContentPaths.descriptor(module.id, 'en'), {
      moduleId: module.id,
      language: 'en',
      draftRevisionId: revisionId,
      publishedRevisionId: isPublished ? revisionId : null,
      nextRevisionNumber: 2,
      hasUnpublishedChanges: !isPublished,
      updatedAt: timestamp,
      updatedBy: 'demo-admin-isolated',
      importBatchId: null,
      verifiedDraftRevisionId: revisionId,
      verifiedDraftChecksum: checksum,
      verifiedAt: timestamp,
      verifiedBy: 'demo-admin-isolated',
    });
    store.seed(adminContentPaths.revision(module.id, 'en', revisionId), {
      schemaVersion: 1,
      revisionNumber: 1,
      language: 'en',
      ...content,
      checksum,
      createdAt: timestamp,
      createdBy: 'demo-admin-isolated',
      importBatchId: null,
      sourceFile: 'demo-fixture',
    });
  }
  return createAdminCurriculumService(store, {
    actor: async () => 'demo-admin-isolated',
  });
}

function unavailableRepository(): AdminCurriculumService {
  const fail = async (): Promise<never> => {
    throw new AdminCmsError(
      'unavailable',
      'The production Admin CMS requires configured Firebase Auth and Firestore.'
    );
  };
  return {
    listModules: fail,
    loadEditor: fail,
    saveDraft: fail,
    publishLanguage: fail,
    unpublishLanguage: fail,
  } as AdminCurriculumService;
}

let demoRepositoryPromise: Promise<AdminCurriculumService> | null = null;

async function selectedRepository(): Promise<AdminCurriculumService> {
  if (isDemoModeEnabled) {
    demoRepositoryPromise ??= createDemoAdminCourseRepository();
    return demoRepositoryPromise;
  }
  if (isLiveFirebase && db) {
    return createFirebaseAdminCourseRepository(db, () => auth?.currentUser ?? null);
  }
  return unavailableRepository();
}

export const adminCourseRepository: AdminCurriculumService = {
  async listModules(language: LanguageCode) {
    return (await selectedRepository()).listModules(language);
  },
  async loadEditor(moduleId: string, language: LanguageCode) {
    return (await selectedRepository()).loadEditor(moduleId, language);
  },
  async saveDraft(request) {
    return (await selectedRepository()).saveDraft(request);
  },
  async publishLanguage(request) {
    return (await selectedRepository()).publishLanguage(request);
  },
  async unpublishLanguage(request) {
    return (await selectedRepository()).unpublishLanguage(request);
  },
};
