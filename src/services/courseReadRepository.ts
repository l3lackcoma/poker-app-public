import { COURSE_IDS, parseStableModuleId } from '../content/model';
import type { LanguageCode } from '../content/languages';
import {
  courseBaseDocumentSchema,
  courseTranslationDocumentSchema,
  legacyCourseDocumentSchema,
  moduleBaseDocumentSchema,
  moduleRevisionDocumentSchema,
  moduleTranslationDocumentSchema,
  type ModuleBaseDocument,
  type ModuleRevisionDocument,
  type ModuleTranslationDocument,
} from '../content/firestoreSchemas';
import { moduleImportV1Schema } from '../content/schemas';
import type {
  CourseData,
  CourseId,
  ModuleData,
  ModuleSummary,
} from '../types';

export type ContentRepositoryErrorCode =
  | 'content-unavailable'
  | 'missing-language'
  | 'invalid-content';

export class ContentRepositoryError extends Error {
  constructor(
    public readonly code: ContentRepositoryErrorCode,
    message: string,
    public readonly path?: string,
    options?: ErrorOptions
  ) {
    super(message, options);
    this.name = 'ContentRepositoryError';
  }
}

export interface RawContentDocument {
  id: string;
  data: unknown;
}

export interface FirestoreQueryFilter {
  fieldPath: 'courseId' | 'access' | 'lifecycle' | 'publishedLanguages';
  operator: '==' | 'array-contains' | 'in';
  value: string | string[];
}

export interface ModuleListQuerySpec {
  filters: FirestoreQueryFilter[];
  orderBy: { fieldPath: 'order'; direction: 'asc' };
}

export interface CourseContentReadSource {
  getDocument(path: string): Promise<RawContentDocument | null>;
  queryModuleBases(spec: ModuleListQuerySpec): Promise<RawContentDocument[]>;
}

export interface CourseReadRepositoryOptions {
  mode: 'live' | 'demo' | 'unavailable';
  source?: CourseContentReadSource;
  demoCourses?: Record<string, CourseData>;
  demoModules?: ModuleData[];
  loadDemoModules?: () => ModuleData[];
}

export interface ReadOptions {
  includeDrafts?: boolean;
}

export const contentPaths = {
  course: (courseId: CourseId) => `courses/${courseId}`,
  courseTranslation: (courseId: CourseId, language: LanguageCode) =>
    `courses/${courseId}/translations/${language}`,
  module: (moduleId: string) => `modules/${moduleId}`,
  moduleTranslation: (moduleId: string, language: LanguageCode) =>
    `modules/${moduleId}/translations/${language}`,
  moduleRevision: (moduleId: string, language: LanguageCode, revisionId: string) =>
    `modules/${moduleId}/translations/${language}/revisions/${revisionId}`,
} as const;

export function buildModuleListQuery(
  courseId: CourseId,
  language: LanguageCode,
  includeDrafts = false
): ModuleListQuerySpec {
  const filters: FirestoreQueryFilter[] = [
    { fieldPath: 'courseId', operator: '==', value: courseId },
  ];

  if (includeDrafts) {
    // Excludes pre-migration documents that still contain full block arrays.
    filters.push({
      fieldPath: 'lifecycle',
      operator: 'in',
      value: ['draft', 'active', 'archived'],
    });
  } else {
    filters.push(
      { fieldPath: 'access', operator: '==', value: 'authenticated' },
      { fieldPath: 'lifecycle', operator: '==', value: 'active' },
      {
        fieldPath: 'publishedLanguages',
        operator: 'array-contains',
        value: language,
      }
    );
  }

  return {
    filters,
    orderBy: { fieldPath: 'order', direction: 'asc' },
  };
}

function isPermissionDenied(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const code = 'code' in error ? String(error.code) : '';
  return code === 'permission-denied' || code === 'firestore/permission-denied';
}

function invalidDocument(path: string, details: string, cause?: unknown): ContentRepositoryError {
  return new ContentRepositoryError(
    'invalid-content',
    `Invalid curriculum document at ${path}: ${details}`,
    path,
    cause === undefined ? undefined : { cause }
  );
}

function parseBaseModule(document: RawContentDocument, path: string): ModuleBaseDocument {
  const result = moduleBaseDocumentSchema.safeParse(document.data);
  if (!result.success) {
    throw invalidDocument(path, result.error.issues.map((issue) => issue.message).join('; '));
  }
  if (result.data.id !== document.id) {
    throw invalidDocument(path, `document ID ${document.id} does not match id ${result.data.id}`);
  }
  return result.data;
}

function parseRevision(
  document: RawContentDocument,
  path: string,
  language: LanguageCode
): ModuleRevisionDocument {
  const result = moduleRevisionDocumentSchema.safeParse(document.data);
  if (!result.success) {
    throw invalidDocument(path, result.error.issues.map((issue) => issue.message).join('; '));
  }
  if (result.data.language !== language) {
    throw invalidDocument(path, `revision language ${result.data.language} does not match ${language}`);
  }
  return result.data;
}

function toSummary(
  base: ModuleBaseDocument,
  language: LanguageCode,
  allowMissingTranslation: boolean
): ModuleSummary | null {
  const catalog = base.publishedCatalog[language];
  if (!catalog && !allowMissingTranslation) return null;

  return {
    id: base.id,
    courseId: base.courseId,
    moduleNumber: base.moduleNumber,
    order: base.order,
    estimatedMinutes: base.estimatedMinutes,
    difficulty: base.difficulty,
    access: base.access,
    language,
    title: catalog?.title ?? base.id,
    description: catalog?.description ?? '',
    slug: catalog?.slug ?? base.id,
    publishedRevisionId: catalog?.revisionId ?? null,
    published: Boolean(catalog),
    isPublished: Boolean(catalog),
    hasInteractive: catalog?.hasInteractive,
    translationStatus: catalog ? 'published' : 'missing',
  };
}

function toLocalizedModule(
  base: ModuleBaseDocument,
  revision: ModuleRevisionDocument,
  revisionId: string,
  published: boolean
): ModuleData {
  return {
    id: base.id,
    courseId: base.courseId,
    moduleNumber: base.moduleNumber,
    order: base.order,
    estimatedMinutes: base.estimatedMinutes,
    difficulty: base.difficulty,
    access: base.access,
    published,
    isPublished: published,
    language: revision.language,
    revisionId,
    revisionNumber: revision.revisionNumber,
    checksum: revision.checksum,
    title: revision.title,
    description: revision.description,
    slug: revision.slug,
    tags: revision.tags,
    blocks: revision.blocks,
  };
}

function parseLegacyModule(
  raw: unknown,
  documentId: string,
  language: LanguageCode,
  includeDrafts: boolean
): ModuleData {
  if (language !== 'en') {
    throw new ContentRepositoryError(
      'missing-language',
      `Legacy module ${documentId} has no declared ${language} translation`,
      contentPaths.module(documentId)
    );
  }
  if (!raw || typeof raw !== 'object') {
    throw invalidDocument(contentPaths.module(documentId), 'legacy module is not an object');
  }

  const record = raw as Record<string, unknown>;
  const published = record.published === true || record.isPublished === true;
  const parsed = moduleImportV1Schema.safeParse({
    schemaVersion: 1,
    id: record.id ?? documentId,
    courseId: record.courseId,
    moduleNumber: record.moduleNumber,
    order: record.order,
    language,
    slug: record.slug ?? documentId,
    title: record.title,
    description: record.description,
    estimatedMinutes: record.estimatedMinutes,
    difficulty: record.difficulty ?? record.courseId,
    access: record.access ?? 'authenticated',
    published,
    tags: record.tags ?? [],
    expectedRevision: null,
    blocks: record.blocks,
  });

  if (!parsed.success) {
    throw invalidDocument(
      contentPaths.module(documentId),
      parsed.error.issues.map((issue) => issue.message).join('; ')
    );
  }
  if (!includeDrafts && !parsed.data.published) {
    throw new ContentRepositoryError(
      'content-unavailable',
      `Module ${documentId} is not published`,
      contentPaths.module(documentId)
    );
  }

  return {
    id: parsed.data.id,
    courseId: parsed.data.courseId,
    moduleNumber: parsed.data.moduleNumber,
    order: parsed.data.order,
    estimatedMinutes: parsed.data.estimatedMinutes,
    difficulty: parsed.data.difficulty,
    access: parsed.data.access,
    published: parsed.data.published,
    isPublished: parsed.data.published,
    language,
    title: parsed.data.title,
    description: parsed.data.description,
    slug: parsed.data.slug,
    tags: parsed.data.tags,
    blocks: parsed.data.blocks,
  };
}

function toDemoSummary(module: ModuleData, language: LanguageCode): ModuleSummary {
  return {
    id: module.id,
    courseId: module.courseId,
    moduleNumber: module.moduleNumber,
    order: module.order,
    estimatedMinutes: module.estimatedMinutes,
    difficulty:
      module.difficulty === 'intermediate' || module.difficulty === 'advanced'
        ? module.difficulty
        : 'beginner',
    access: module.access ?? 'authenticated',
    language,
    title: module.title,
    description: module.description,
    slug: module.slug ?? module.id,
    publishedRevisionId: 'demo',
    published: module.published === true,
    isPublished: module.published === true,
    hasInteractive: module.blocks.some((block) => block.type === 'interactive-example'),
    translationStatus: 'published',
  };
}

export function createCourseReadRepository(options: CourseReadRepositoryOptions) {
  const getDemoModules = () => options.loadDemoModules?.() ?? options.demoModules ?? [];

  const requireLiveSource = (): CourseContentReadSource => {
    if (options.mode !== 'live' || !options.source) {
      throw new ContentRepositoryError(
        'content-unavailable',
        'Live Firestore curriculum is unavailable and demo mode is not enabled'
      );
    }
    return options.source;
  };

  const getModuleTranslation = async (
    moduleId: string,
    language: LanguageCode
  ): Promise<ModuleTranslationDocument | null> => {
    if (options.mode === 'demo') return null;
    const source = requireLiveSource();
    const path = contentPaths.moduleTranslation(moduleId, language);
    const document = await source.getDocument(path);
    if (!document) return null;

    const result = moduleTranslationDocumentSchema.safeParse(document.data);
    if (!result.success) {
      throw invalidDocument(path, result.error.issues.map((issue) => issue.message).join('; '));
    }
    if (result.data.moduleId !== moduleId || result.data.language !== language) {
      throw invalidDocument(path, 'descriptor identity does not match its Firestore path');
    }
    return result.data;
  };

  const repository = {
    async getCourses(
      language: LanguageCode,
      readOptions: ReadOptions = {}
    ): Promise<Partial<Record<CourseId, CourseData>>> {
      const entries = await Promise.all(
        COURSE_IDS.map(async (courseId) => {
          const course = await repository.getCourse(courseId, language, readOptions);
          return [courseId, course] as const;
        })
      );

      const courses: Partial<Record<CourseId, CourseData>> = {};
      entries.forEach(([courseId, course]) => {
        if (course) courses[courseId] = course;
      });
      return courses;
    },

    async getCourse(
      courseId: CourseId,
      language: LanguageCode,
      readOptions: ReadOptions = {}
    ): Promise<CourseData | null> {
      if (options.mode === 'demo') {
        if (language !== 'en') return null;
        const course = options.demoCourses?.[courseId] ?? null;
        if (!course || (!readOptions.includeDrafts && course.published !== true)) return null;
        return course;
      }

      const source = requireLiveSource();
      const basePath = contentPaths.course(courseId);
      let baseDocument: RawContentDocument | null;
      try {
        baseDocument = await source.getDocument(basePath);
      } catch (error) {
        if (isPermissionDenied(error)) return null;
        throw error;
      }
      if (!baseDocument) return null;

      const parsedBase = courseBaseDocumentSchema.safeParse(baseDocument.data);
      if (!parsedBase.success) {
        // Isolated compatibility for legacy English course documents.
        const legacy = legacyCourseDocumentSchema.safeParse(baseDocument.data);
        if (legacy.success && legacy.data.id === courseId) {
          if (language !== 'en') return null;
          if (!readOptions.includeDrafts && legacy.data.published !== true) return null;
          return legacy.data;
        }
        throw invalidDocument(
          basePath,
          parsedBase.error.issues.map((issue) => issue.message).join('; ')
        );
      }
      const base = parsedBase.data;
      if (base.id !== courseId || base.id !== baseDocument.id) {
        throw invalidDocument(basePath, 'course identity does not match its Firestore path');
      }
      const includeDrafts = readOptions.includeDrafts === true;
      if (
        !includeDrafts &&
        (base.access !== 'authenticated' ||
          base.lifecycle !== 'active' ||
          !base.publishedLanguages.includes(language))
      ) {
        return null;
      }

      const translationPath = contentPaths.courseTranslation(courseId, language);
      let translationDocument: RawContentDocument | null;
      try {
        translationDocument = await source.getDocument(translationPath);
      } catch (error) {
        if (isPermissionDenied(error)) return null;
        throw error;
      }
      if (!translationDocument) return null;

      const parsedTranslation = courseTranslationDocumentSchema.safeParse(
        translationDocument.data
      );
      if (!parsedTranslation.success) {
        throw invalidDocument(
          translationPath,
          parsedTranslation.error.issues.map((issue) => issue.message).join('; ')
        );
      }
      const translation = parsedTranslation.data;
      if (translation.language !== language || translationDocument.id !== language) {
        throw invalidDocument(translationPath, 'translation language does not match its path');
      }
      if (!includeDrafts && !translation.published) return null;

      return {
        id: base.id,
        title: translation.title,
        description: translation.description,
        totalModules: base.totalModules,
        level: base.level,
        estimatedHours: base.estimatedHours,
        badge: translation.badge,
        iconName: base.iconName,
        color: base.color,
        prerequisites: translation.prerequisites,
        published: translation.published,
        access: base.access,
        language,
        revision: translation.revision,
      };
    },

    async getModules(
      courseId: CourseId,
      language: LanguageCode,
      readOptions: ReadOptions = {}
    ): Promise<ModuleSummary[]> {
      const includeDrafts = readOptions.includeDrafts === true;
      if (options.mode === 'demo') {
        if (language !== 'en') return [];
        return getDemoModules()
          .filter((module) => module.courseId === courseId)
          .filter((module) => includeDrafts || module.published === true)
          .map((module) => toDemoSummary(module, language))
          .sort((a, b) => a.order - b.order);
      }

      const source = requireLiveSource();
      const documents = await source.queryModuleBases(
        buildModuleListQuery(courseId, language, includeDrafts)
      );
      const summaries: ModuleSummary[] = [];

      documents.forEach((document) => {
        const path = contentPaths.module(document.id);
        const base = parseBaseModule(document, path);
        if (base.courseId !== courseId) {
          throw invalidDocument(path, `module course ${base.courseId} does not match ${courseId}`);
        }
        if (
          !includeDrafts &&
          (base.access !== 'authenticated' ||
            base.lifecycle !== 'active' ||
            !base.publishedLanguages.includes(language))
        ) {
          throw invalidDocument(path, 'student module query returned unauthorized content');
        }
        const summary = toSummary(base, language, includeDrafts);
        if (summary) summaries.push(summary);
      });

      return summaries.sort((a, b) => a.order - b.order);
    },

    async getModule(
      moduleId: string,
      language: LanguageCode,
      readOptions: ReadOptions = {}
    ): Promise<ModuleData | null> {
      if (!parseStableModuleId(moduleId)) return null;
      const includeDrafts = readOptions.includeDrafts === true;

      if (options.mode === 'demo') {
        const module = getDemoModules().find((candidate) => candidate.id === moduleId);
        if (!module) return null;
        return parseLegacyModule(module, moduleId, language, includeDrafts);
      }

      const source = requireLiveSource();
      const basePath = contentPaths.module(moduleId);
      let baseDocument: RawContentDocument | null;
      try {
        baseDocument = await source.getDocument(basePath);
      } catch (error) {
        if (isPermissionDenied(error)) return null;
        throw error;
      }
      if (!baseDocument) return null;

      const baseResult = moduleBaseDocumentSchema.safeParse(baseDocument.data);
      if (!baseResult.success) {
        const record = baseDocument.data as { blocks?: unknown } | null;
        if (record && Array.isArray(record.blocks)) {
          return parseLegacyModule(baseDocument.data, moduleId, language, includeDrafts);
        }
        throw invalidDocument(
          basePath,
          baseResult.error.issues.map((issue) => issue.message).join('; ')
        );
      }
      const base = parseBaseModule(baseDocument, basePath);

      let revisionId: string | null;
      let isPublishedRevision = true;
      if (includeDrafts) {
        const descriptor = await getModuleTranslation(moduleId, language);
        if (!descriptor) {
          throw new ContentRepositoryError(
            'missing-language',
            `Module ${moduleId} has no ${language} translation descriptor`,
            contentPaths.moduleTranslation(moduleId, language)
          );
        }
        revisionId = descriptor.draftRevisionId ?? descriptor.publishedRevisionId;
        isPublishedRevision = revisionId === descriptor.publishedRevisionId;
      } else {
        if (
          base.access !== 'authenticated' ||
          base.lifecycle !== 'active' ||
          !base.publishedLanguages.includes(language)
        ) {
          throw new ContentRepositoryError(
            'missing-language',
            `Module ${moduleId} has no published ${language} translation`,
            basePath
          );
        }
        revisionId = base.publishedCatalog[language]?.revisionId ?? null;
      }

      if (!revisionId) {
        throw new ContentRepositoryError(
          'missing-language',
          `Module ${moduleId} has no readable ${language} revision`,
          basePath
        );
      }

      const revisionPath = contentPaths.moduleRevision(moduleId, language, revisionId);
      let revisionDocument: RawContentDocument | null;
      try {
        revisionDocument = await source.getDocument(revisionPath);
      } catch (error) {
        if (isPermissionDenied(error)) {
          throw invalidDocument(
            revisionPath,
            'selected revision is not the currently authorized published revision',
            error
          );
        }
        throw error;
      }
      if (!revisionDocument) {
        throw invalidDocument(revisionPath, 'selected revision does not exist');
      }
      if (revisionDocument.id !== revisionId) {
        throw invalidDocument(revisionPath, 'revision document ID does not match its path');
      }
      const revision = parseRevision(revisionDocument, revisionPath, language);
      return toLocalizedModule(base, revision, revisionId, isPublishedRevision);
    },

    getModuleTranslation,
  };

  return repository;
}

export type CourseReadRepository = ReturnType<typeof createCourseReadRepository>;
