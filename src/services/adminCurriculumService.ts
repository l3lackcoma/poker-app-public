import {
  moduleBaseDocumentSchema,
  moduleRevisionDocumentSchema,
  moduleTranslationDocumentSchema,
  type ContentLifecycle,
  type ModuleBaseDocument,
  type ModuleRevisionDocument,
  type ModuleTranslationDocument,
} from '../content/firestoreSchemas';
import type { LanguageCode } from '../content/languages';
import { COURSE_MODULE_RANGES, parseStableModuleId } from '../content/model';
import {
  moduleImportV1Schema,
  type ContentBlock,
  type ModuleImportV1,
} from '../content/schemas';

export type AdminTranslationStatus =
  | 'UNTRANSLATED'
  | 'DRAFT'
  | 'PUBLISHED'
  | 'PUBLISHED_WITH_CHANGES';

export type AdminCmsErrorCode =
  | 'authorization'
  | 'conflict'
  | 'invalid-content'
  | 'missing-content'
  | 'unavailable';

export interface AdminValidationIssue {
  path: string;
  message: string;
  blockIndex?: number;
  blockId?: string;
}

export class AdminCmsError extends Error {
  constructor(
    public readonly code: AdminCmsErrorCode,
    message: string,
    public readonly issues: AdminValidationIssue[] = []
  ) {
    super(message);
    this.name = 'AdminCmsError';
  }
}

export interface AdminBaseMetadata {
  id: ModuleBaseDocument['id'];
  courseId: ModuleBaseDocument['courseId'];
  moduleNumber: number;
  order: number;
  estimatedMinutes: number;
  difficulty: ModuleBaseDocument['difficulty'];
  access: ModuleBaseDocument['access'];
  lifecycle: ContentLifecycle;
}

export interface AdminLocalizedContent {
  title: string;
  description: string;
  slug: string;
  tags: string[];
  blocks: ContentBlock[];
}

export interface AdminModuleListItem extends AdminBaseMetadata {
  language: LanguageCode;
  title: string;
  status: AdminTranslationStatus;
  draftRevisionId: string | null;
  publishedRevisionId: string | null;
  hasUnpublishedChanges: boolean;
}

export interface AdminModuleEditor {
  base: ModuleBaseDocument;
  baseMetadata: AdminBaseMetadata;
  baseFingerprint: string;
  language: LanguageCode;
  content: AdminLocalizedContent;
  descriptor: ModuleTranslationDocument | null;
  status: AdminTranslationStatus;
  loadedRevisionId: string | null;
  loadedFrom: 'draft' | 'published' | 'empty';
  expectedRevisionId: string | null;
  expectedPublishedRevisionId: string | null;
  expectedNextRevisionNumber: number;
}

export interface SaveAdminDraftRequest {
  moduleId: string;
  language: LanguageCode;
  baseMetadata: AdminBaseMetadata;
  baseFingerprint: string;
  content: AdminLocalizedContent;
  expectedRevisionId: string | null;
  expectedNextRevisionNumber: number;
}

export interface SaveAdminDraftResult {
  revisionId: string;
  revisionNumber: number;
  checksum: string;
  status: AdminTranslationStatus;
  descriptor: ModuleTranslationDocument;
  baseFingerprint: string;
}

export interface PublishAdminLanguageRequest {
  moduleId: string;
  language: LanguageCode;
  expectedDraftRevisionId: string;
}

export interface UnpublishAdminLanguageRequest {
  moduleId: string;
  language: LanguageCode;
  expectedPublishedRevisionId: string;
}

export interface AdminStoredDocument {
  id: string;
  exists: boolean;
  data: unknown | null;
}

export interface AdminCurriculumTransaction {
  get(path: string): Promise<AdminStoredDocument>;
  create(path: string, data: Record<string, unknown>): void;
  set(path: string, data: Record<string, unknown>): void;
  update(path: string, data: Record<string, unknown>): void;
}

export interface AdminCurriculumStore {
  listModuleBases(courseId: 'beginner' | 'advanced'): Promise<AdminStoredDocument[]>;
  getDocument(path: string): Promise<AdminStoredDocument>;
  runTransaction<T>(
    callback: (transaction: AdminCurriculumTransaction) => Promise<T>
  ): Promise<T>;
  now(): ModuleTranslationDocument['updatedAt'];
}

export interface AdminCurriculumServiceOptions {
  authorize?: (operation: 'read' | 'write') => Promise<void>;
  actor?: () => Promise<string>;
  checksum?: (content: LocalizedChecksumContent) => Promise<string>;
  revisionIdFactory?: (revisionNumber: number, checksum: string) => string;
}

export const adminContentPaths = {
  module: (moduleId: string) => `modules/${moduleId}`,
  descriptor: (moduleId: string, language: LanguageCode) =>
    `modules/${moduleId}/translations/${language}`,
  revision: (moduleId: string, language: LanguageCode, revisionId: string) =>
    `modules/${moduleId}/translations/${language}/revisions/${revisionId}`,
} as const;

export interface LocalizedChecksumContent {
  schemaVersion: 1;
  language: LanguageCode;
  slug: string;
  title: string;
  description: string;
  tags: string[];
  blocks: ContentBlock[];
}

function stableJsonValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stableJsonValue);
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0))
        .map(([key, child]) => [key, stableJsonValue(child)])
    );
  }
  return value;
}

function stableStringify(value: unknown): string {
  return JSON.stringify(stableJsonValue(value));
}

function checksumContent(
  language: LanguageCode,
  content: AdminLocalizedContent
): LocalizedChecksumContent {
  return {
    schemaVersion: 1,
    language,
    slug: content.slug,
    title: content.title,
    description: content.description,
    tags: [...content.tags].sort((left, right) =>
      left < right ? -1 : left > right ? 1 : 0
    ),
    blocks: [...content.blocks].sort((left, right) => left.order - right.order),
  };
}

export function computeAdminRevisionChecksum(
  language: LanguageCode,
  content: AdminLocalizedContent
): Promise<string> {
  return defaultChecksum(checksumContent(language, content));
}

async function defaultChecksum(content: LocalizedChecksumContent): Promise<string> {
  if (!globalThis.crypto?.subtle) {
    throw new AdminCmsError(
      'unavailable',
      'Secure browser hashing is unavailable; the draft was not written.'
    );
  }
  const digest = await globalThis.crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(stableStringify(content))
  );
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, '0')
  ).join('');
}

function defaultRevisionIdFactory(revisionNumber: number, checksum: string): string {
  const entropy = globalThis.crypto?.randomUUID?.().replaceAll('-', '').slice(0, 16);
  if (!entropy) {
    throw new AdminCmsError(
      'unavailable',
      'Secure revision ID generation is unavailable; the draft was not written.'
    );
  }
  return `r${revisionNumber}-${checksum.slice(0, 12)}-${entropy}`;
}

export function getAdminTranslationStatus(
  descriptor: ModuleTranslationDocument | null
): AdminTranslationStatus {
  if (!descriptor || (!descriptor.draftRevisionId && !descriptor.publishedRevisionId)) {
    return 'UNTRANSLATED';
  }
  if (!descriptor.publishedRevisionId) return 'DRAFT';
  if (
    descriptor.hasUnpublishedChanges ||
    (descriptor.draftRevisionId !== null &&
      descriptor.draftRevisionId !== descriptor.publishedRevisionId)
  ) {
    return 'PUBLISHED_WITH_CHANGES';
  }
  return 'PUBLISHED';
}

export function toAdminBaseMetadata(base: ModuleBaseDocument): AdminBaseMetadata {
  return {
    id: base.id,
    courseId: base.courseId,
    moduleNumber: base.moduleNumber,
    order: base.order,
    estimatedMinutes: base.estimatedMinutes,
    difficulty: base.difficulty,
    access: base.access,
    lifecycle: base.lifecycle,
  };
}

export function adminBaseFingerprint(base: AdminBaseMetadata): string {
  return stableStringify(base);
}

export function emptyAdminLocalizedContent(moduleId: string): AdminLocalizedContent {
  return {
    title: '',
    description: '',
    slug: moduleId,
    tags: [],
    blocks: [],
  };
}

function localizedContent(revision: ModuleRevisionDocument): AdminLocalizedContent {
  return {
    title: revision.title,
    description: revision.description,
    slug: revision.slug,
    tags: revision.tags,
    blocks: revision.blocks,
  };
}

function parseBase(document: AdminStoredDocument, moduleId = document.id): ModuleBaseDocument {
  if (!document.exists) {
    throw new AdminCmsError('missing-content', `Base module ${moduleId} does not exist.`);
  }
  const result = moduleBaseDocumentSchema.safeParse(document.data);
  if (!result.success || result.data.id !== moduleId || document.id !== moduleId) {
    const details = result.success
      ? 'Module identity does not match its Firestore path.'
      : result.error.issues.map((issue) => issue.message).join('; ');
    throw new AdminCmsError('invalid-content', `Invalid base module ${moduleId}: ${details}`);
  }
  return result.data;
}

function parseDescriptor(
  document: AdminStoredDocument,
  moduleId: string,
  language: LanguageCode
): ModuleTranslationDocument | null {
  if (!document.exists) return null;
  const result = moduleTranslationDocumentSchema.safeParse(document.data);
  if (
    !result.success ||
    result.data.moduleId !== moduleId ||
    result.data.language !== language ||
    document.id !== language
  ) {
    const details = result.success
      ? 'Translation identity does not match its Firestore path.'
      : result.error.issues.map((issue) => issue.message).join('; ');
    throw new AdminCmsError(
      'invalid-content',
      `Invalid translation descriptor ${moduleId}/${language}: ${details}`
    );
  }
  return result.data;
}

function parseRevision(
  document: AdminStoredDocument,
  moduleId: string,
  language: LanguageCode,
  revisionId: string
): ModuleRevisionDocument {
  if (!document.exists) {
    throw new AdminCmsError(
      'missing-content',
      `Revision ${revisionId} is missing for ${moduleId}/${language}.`
    );
  }
  const result = moduleRevisionDocumentSchema.safeParse(document.data);
  if (
    !result.success ||
    result.data.language !== language ||
    document.id !== revisionId
  ) {
    const details = result.success
      ? 'Revision language or ID does not match its Firestore path.'
      : result.error.issues.map((issue) => issue.message).join('; ');
    throw new AdminCmsError(
      'invalid-content',
      `Invalid revision ${moduleId}/${language}/${revisionId}: ${details}`
    );
  }
  return result.data;
}

function validationIssues(
  module: ModuleImportV1 | null,
  issues: ReadonlyArray<{ path: PropertyKey[]; message: string }>,
  blocks: ContentBlock[]
): AdminValidationIssue[] {
  void module;
  return issues.map((issue) => {
    const path = issue.path.map(String).join('.');
    const blockIndex = issue.path[0] === 'blocks' && typeof issue.path[1] === 'number'
      ? issue.path[1]
      : undefined;
    return {
      path,
      message: issue.message,
      blockIndex,
      blockId: blockIndex === undefined ? undefined : blocks[blockIndex]?.id,
    };
  });
}

function validateDraftRequest(request: SaveAdminDraftRequest): ModuleImportV1 {
  if (request.moduleId !== request.baseMetadata.id) {
    throw new AdminCmsError('invalid-content', 'Stable module ID cannot be changed.');
  }
  const normalizedBlocks = request.content.blocks.map((block, index) => ({
    ...block,
    order: index + 1,
  })) as ContentBlock[];
  const result = moduleImportV1Schema.safeParse({
    schemaVersion: 1,
    id: request.baseMetadata.id,
    courseId: request.baseMetadata.courseId,
    moduleNumber: request.baseMetadata.moduleNumber,
    order: request.baseMetadata.order,
    estimatedMinutes: request.baseMetadata.estimatedMinutes,
    difficulty: request.baseMetadata.difficulty,
    access: request.baseMetadata.access,
    language: request.language,
    ...request.content,
    blocks: normalizedBlocks,
    published: false,
    expectedRevision: request.expectedRevisionId,
  });
  if (!result.success) {
    throw new AdminCmsError(
      'invalid-content',
      'Draft validation failed. No curriculum data was written.',
      validationIssues(null, result.error.issues, normalizedBlocks)
    );
  }
  return result.data;
}

function conflict(message: string): never {
  throw new AdminCmsError(
    'conflict',
    `${message} This module was changed elsewhere. Reload the latest draft before saving.`
  );
}

function assertDescriptorIdentity(
  descriptor: ModuleTranslationDocument | null,
  moduleId: string,
  language: LanguageCode
): void {
  if (
    descriptor &&
    (descriptor.moduleId !== moduleId || descriptor.language !== language)
  ) {
    throw new AdminCmsError(
      'invalid-content',
      `Descriptor identity is invalid for ${moduleId}/${language}.`
    );
  }
}

function currentEditableRevisionId(
  descriptor: ModuleTranslationDocument | null
): string | null {
  return descriptor?.draftRevisionId ?? descriptor?.publishedRevisionId ?? null;
}

function applyBaseMetadata(
  base: ModuleBaseDocument,
  metadata: AdminBaseMetadata,
  now: ModuleTranslationDocument['updatedAt']
): Record<string, unknown> {
  return {
    order: metadata.order,
    estimatedMinutes: metadata.estimatedMinutes,
    difficulty: metadata.difficulty,
    access: metadata.access,
    lifecycle: metadata.lifecycle,
    updatedAt: now,
  };
}

export function createAdminCurriculumService(
  store: AdminCurriculumStore,
  options: AdminCurriculumServiceOptions = {}
) {
  const authorize = options.authorize ?? (async () => undefined);
  const actor = options.actor ?? (async () => 'admin-cms');
  const computeChecksum = options.checksum ?? defaultChecksum;
  const revisionIdFactory = options.revisionIdFactory ?? defaultRevisionIdFactory;

  return {
    async listModules(language: LanguageCode): Promise<AdminModuleListItem[]> {
      await authorize('read');
      const bases = (
        await Promise.all([
          store.listModuleBases('beginner'),
          store.listModuleBases('advanced'),
        ])
      ).flat();

      return Promise.all(
        bases.map(async (document) => {
          const base = parseBase(document);
          const descriptor = parseDescriptor(
            await store.getDocument(adminContentPaths.descriptor(base.id, language)),
            base.id,
            language
          );
          const catalog = base.publishedCatalog[language];
          return {
            ...toAdminBaseMetadata(base),
            language,
            title: catalog?.title ?? base.id,
            status: getAdminTranslationStatus(descriptor),
            draftRevisionId: descriptor?.draftRevisionId ?? null,
            publishedRevisionId: descriptor?.publishedRevisionId ?? null,
            hasUnpublishedChanges: descriptor?.hasUnpublishedChanges ?? false,
          };
        })
      ).then((items) =>
        items.sort((left, right) =>
          left.courseId === right.courseId
            ? left.order - right.order
            : left.courseId === 'beginner'
              ? -1
              : 1
        )
      );
    },

    async loadEditor(
      moduleId: string,
      language: LanguageCode
    ): Promise<AdminModuleEditor> {
      await authorize('read');
      if (!parseStableModuleId(moduleId)) {
        throw new AdminCmsError('invalid-content', `Invalid stable module ID: ${moduleId}`);
      }
      const base = parseBase(
        await store.getDocument(adminContentPaths.module(moduleId)),
        moduleId
      );
      const descriptor = parseDescriptor(
        await store.getDocument(adminContentPaths.descriptor(moduleId, language)),
        moduleId,
        language
      );
      const revisionId = currentEditableRevisionId(descriptor);
      let content = emptyAdminLocalizedContent(moduleId);
      let loadedFrom: AdminModuleEditor['loadedFrom'] = 'empty';
      if (revisionId) {
        const revision = parseRevision(
          await store.getDocument(
            adminContentPaths.revision(moduleId, language, revisionId)
          ),
          moduleId,
          language,
          revisionId
        );
        content = localizedContent(revision);
        loadedFrom = descriptor?.draftRevisionId ? 'draft' : 'published';
      }
      const baseMetadata = toAdminBaseMetadata(base);
      return {
        base,
        baseMetadata,
        baseFingerprint: adminBaseFingerprint(baseMetadata),
        language,
        content,
        descriptor,
        status: getAdminTranslationStatus(descriptor),
        loadedRevisionId: revisionId,
        loadedFrom,
        expectedRevisionId: revisionId,
        expectedPublishedRevisionId: descriptor?.publishedRevisionId ?? null,
        expectedNextRevisionNumber: descriptor?.nextRevisionNumber ?? 1,
      };
    },

    async saveDraft(request: SaveAdminDraftRequest): Promise<SaveAdminDraftResult> {
      await authorize('write');
      const validated = validateDraftRequest(request);
      const content = checksumContent(request.language, {
        title: validated.title,
        description: validated.description,
        slug: validated.slug,
        tags: validated.tags,
        blocks: validated.blocks,
      });
      const checksum = await computeChecksum(content);
      const updater = await actor();

      return store.runTransaction(async (transaction) => {
        const basePath = adminContentPaths.module(request.moduleId);
        const descriptorPath = adminContentPaths.descriptor(
          request.moduleId,
          request.language
        );
        const base = parseBase(await transaction.get(basePath), request.moduleId);
        const descriptor = parseDescriptor(
          await transaction.get(descriptorPath),
          request.moduleId,
          request.language
        );
        assertDescriptorIdentity(descriptor, request.moduleId, request.language);

        if (adminBaseFingerprint(toAdminBaseMetadata(base)) !== request.baseFingerprint) {
          conflict('The stable module metadata changed after this editor was opened.');
        }
        if (
          request.baseMetadata.id !== base.id ||
          request.baseMetadata.courseId !== base.courseId ||
          request.baseMetadata.moduleNumber !== base.moduleNumber ||
          request.baseMetadata.order !== base.order
        ) {
          throw new AdminCmsError(
            'invalid-content',
            'Stable module identity and ordering fields cannot be changed.'
          );
        }
        if (
          request.baseMetadata.order >
          COURSE_MODULE_RANGES[request.baseMetadata.courseId].max
        ) {
          throw new AdminCmsError('invalid-content', 'Module order is outside its course range.');
        }
        if (
          base.publishedLanguages.length > 0 &&
          request.baseMetadata.lifecycle !== 'active'
        ) {
          throw new AdminCmsError(
            'invalid-content',
            'A module with published languages must remain active. Unpublish each language before changing lifecycle.'
          );
        }

        const currentRevisionId = currentEditableRevisionId(descriptor);
        if (currentRevisionId !== request.expectedRevisionId) {
          conflict(
            `Expected revision ${JSON.stringify(request.expectedRevisionId)}, but Firestore now points to ${JSON.stringify(currentRevisionId)}.`
          );
        }
        const nextRevisionNumber = descriptor?.nextRevisionNumber ?? 1;
        if (nextRevisionNumber !== request.expectedNextRevisionNumber) {
          conflict(
            `Expected revision number ${request.expectedNextRevisionNumber}, but Firestore now expects ${nextRevisionNumber}.`
          );
        }

        const revisionId = revisionIdFactory(nextRevisionNumber, checksum);
        if (!/^[A-Za-z0-9][A-Za-z0-9._:-]{5,159}$/.test(revisionId)) {
          throw new AdminCmsError(
            'invalid-content',
            `Generated revision ID is invalid: ${revisionId}`
          );
        }
        const revisionPath = adminContentPaths.revision(
          request.moduleId,
          request.language,
          revisionId
        );
        if ((await transaction.get(revisionPath)).exists) {
          conflict(`Immutable revision ${revisionId} already exists.`);
        }

        const now = store.now();
        const revision: Record<string, unknown> = {
          schemaVersion: 1,
          revisionNumber: nextRevisionNumber,
          language: request.language,
          title: validated.title,
          description: validated.description,
          slug: validated.slug,
          tags: validated.tags,
          blocks: validated.blocks,
          checksum,
          createdAt: now,
          createdBy: updater,
          importBatchId: null,
          sourceFile: 'admin-cms',
        };
        transaction.create(revisionPath, revision);

        const publishedRevisionId = descriptor?.publishedRevisionId ?? null;
        const nextDescriptor = {
          moduleId: request.moduleId,
          language: request.language,
          draftRevisionId: revisionId,
          publishedRevisionId,
          nextRevisionNumber: nextRevisionNumber + 1,
          hasUnpublishedChanges: revisionId !== publishedRevisionId,
          updatedAt: now,
          updatedBy: updater,
          importBatchId: null,
          verifiedDraftRevisionId: revisionId,
          verifiedDraftChecksum: checksum,
          verifiedAt: now,
          verifiedBy: updater,
        } satisfies ModuleTranslationDocument;
        transaction.set(descriptorPath, nextDescriptor as unknown as Record<string, unknown>);
        transaction.update(
          basePath,
          applyBaseMetadata(base, request.baseMetadata, now)
        );

        return {
          revisionId,
          revisionNumber: nextRevisionNumber,
          checksum,
          status: getAdminTranslationStatus(nextDescriptor),
          descriptor: nextDescriptor,
          baseFingerprint: adminBaseFingerprint(request.baseMetadata),
        };
      });
    },

    async publishLanguage(request: PublishAdminLanguageRequest): Promise<void> {
      await authorize('write');
      const updater = await actor();
      await store.runTransaction(async (transaction) => {
        const basePath = adminContentPaths.module(request.moduleId);
        const descriptorPath = adminContentPaths.descriptor(
          request.moduleId,
          request.language
        );
        const base = parseBase(await transaction.get(basePath), request.moduleId);
        const descriptor = parseDescriptor(
          await transaction.get(descriptorPath),
          request.moduleId,
          request.language
        );
        if (!descriptor?.draftRevisionId) {
          throw new AdminCmsError(
            'missing-content',
            `${request.moduleId}/${request.language} has no draft to publish.`
          );
        }
        if (descriptor.draftRevisionId !== request.expectedDraftRevisionId) {
          conflict('The selected draft is no longer current.');
        }
        const revisionId = descriptor.draftRevisionId;
        const revision = parseRevision(
          await transaction.get(
            adminContentPaths.revision(request.moduleId, request.language, revisionId)
          ),
          request.moduleId,
          request.language,
          revisionId
        );
        const checksum = await computeChecksum(
          checksumContent(request.language, localizedContent(revision))
        );
        if (
          checksum !== revision.checksum ||
          descriptor.verifiedDraftRevisionId !== revisionId ||
          descriptor.verifiedDraftChecksum !== checksum
        ) {
          throw new AdminCmsError(
            'invalid-content',
            'The current draft is invalid or has not been verified. Publication was denied.'
          );
        }

        const now = store.now();
        const publishedLanguages = Array.from(
          new Set([...base.publishedLanguages, request.language])
        );
        const publishedCatalog = {
          ...base.publishedCatalog,
          [request.language]: {
            revisionId,
            title: revision.title,
            description: revision.description,
            slug: revision.slug,
            hasInteractive: revision.blocks.some(
              (block) => block.type === 'interactive-example'
            ),
          },
        };
        transaction.update(basePath, {
          lifecycle: 'active',
          publishedLanguages,
          publishedCatalog,
          updatedAt: now,
        });
        transaction.update(descriptorPath, {
          publishedRevisionId: revisionId,
          hasUnpublishedChanges: false,
          updatedAt: now,
          updatedBy: updater,
        });
      });
    },

    async unpublishLanguage(request: UnpublishAdminLanguageRequest): Promise<void> {
      await authorize('write');
      const updater = await actor();
      await store.runTransaction(async (transaction) => {
        const basePath = adminContentPaths.module(request.moduleId);
        const descriptorPath = adminContentPaths.descriptor(
          request.moduleId,
          request.language
        );
        const base = parseBase(await transaction.get(basePath), request.moduleId);
        const descriptor = parseDescriptor(
          await transaction.get(descriptorPath),
          request.moduleId,
          request.language
        );
        if (!descriptor?.publishedRevisionId) {
          throw new AdminCmsError(
            'missing-content',
            `${request.moduleId}/${request.language} is not published.`
          );
        }
        if (descriptor.publishedRevisionId !== request.expectedPublishedRevisionId) {
          conflict('The published revision changed after this editor was opened.');
        }
        const publishedCatalog = { ...base.publishedCatalog };
        delete publishedCatalog[request.language];
        const now = store.now();
        transaction.update(basePath, {
          publishedLanguages: base.publishedLanguages.filter(
            (language) => language !== request.language
          ),
          publishedCatalog,
          updatedAt: now,
        });
        transaction.update(descriptorPath, {
          publishedRevisionId: null,
          hasUnpublishedChanges: descriptor.draftRevisionId !== null,
          updatedAt: now,
          updatedBy: updater,
        });
      });
    },
  };
}

export type AdminCurriculumService = ReturnType<typeof createAdminCurriculumService>;
