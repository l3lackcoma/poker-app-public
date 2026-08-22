import { z } from 'zod';
import { isSupportedLanguage } from './languages';
import {
  COURSE_MODULE_RANGES,
  CURRICULUM_IMPORT_SCHEMA_VERSION,
  parseStableModuleId,
} from './model';
import {
  contentBlockSchema,
  courseIdSchema,
  enabledContentAccessSchema,
  languageCodeSchema,
  stableModuleIdSchema,
  validateContentBlockIdentities,
} from './schemas';

const requiredText = (label: string, maxLength: number) =>
  z.string().trim().min(1, `${label} must not be empty`).max(maxLength);

const slugSchema = z
  .string()
  .min(1, 'Slug must not be empty')
  .max(160)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug must use lowercase URL-safe segments');

// Firestore Timestamp instances are deliberately treated as opaque read metadata.
// Repositories never use these fields for authorization or content rendering.
const firestoreTimestampSchema = z
  .unknown()
  .refine((value) => value !== null && value !== undefined, 'Timestamp is required');

export const contentLifecycleSchema = z.enum(['draft', 'active', 'archived']);

export const courseBaseDocumentSchema = z
  .strictObject({
    id: courseIdSchema,
    access: enabledContentAccessSchema,
    lifecycle: contentLifecycleSchema,
    publishedLanguages: z.array(languageCodeSchema).max(32),
    totalModules: z.number().int().positive().max(1_000),
    level: z.enum(['Beginner', 'Advanced', 'Specialization']),
    estimatedHours: z.number().positive().max(10_000),
    iconName: requiredText('Course icon name', 160),
    color: requiredText('Course color', 160),
    createdAt: firestoreTimestampSchema,
    updatedAt: firestoreTimestampSchema,
  })
  .superRefine((course, context) => {
    if (new Set(course.publishedLanguages).size !== course.publishedLanguages.length) {
      context.addIssue({
        code: 'custom',
        path: ['publishedLanguages'],
        message: 'Published course languages must be unique',
      });
    }
  });

export const courseTranslationDocumentSchema = z.strictObject({
  language: languageCodeSchema,
  title: requiredText('Course title', 500),
  description: requiredText('Course description', 5_000),
  badge: requiredText('Course badge', 500),
  prerequisites: z.array(requiredText('Course prerequisite', 1_000)).max(100),
  published: z.boolean(),
  revision: z.number().int().positive(),
  updatedAt: firestoreTimestampSchema,
  updatedBy: requiredText('Course translation updater', 256),
});

// Read-only compatibility for pre-migration English course documents. Unknown
// legacy fields are stripped and this schema is never used for the new model.
export const legacyCourseDocumentSchema = z.object({
  id: courseIdSchema,
  title: requiredText('Legacy course title', 500),
  description: requiredText('Legacy course description', 5_000),
  totalModules: z.number().int().positive().max(1_000),
  level: z.enum(['Beginner', 'Advanced', 'Specialization']),
  estimatedHours: z.number().positive().max(10_000),
  badge: requiredText('Legacy course badge', 500),
  iconName: requiredText('Legacy course icon name', 160),
  color: requiredText('Legacy course color', 160),
  prerequisites: z.array(requiredText('Legacy course prerequisite', 1_000)).max(100).optional(),
  sequentialOnly: z.boolean().optional(),
  published: z.boolean().optional(),
  access: enabledContentAccessSchema.optional(),
});

export const publishedCatalogEntrySchema = z.strictObject({
  revisionId: requiredText('Published revision ID', 160),
  title: requiredText('Published module title', 500),
  description: requiredText('Published module description', 5_000),
  slug: slugSchema,
  hasInteractive: z.boolean().optional(),
});

export const moduleBaseDocumentSchema = z
  .strictObject({
    id: stableModuleIdSchema,
    courseId: courseIdSchema,
    moduleNumber: z.number().int().min(1).max(100),
    order: z.number().int().min(1).max(100),
    estimatedMinutes: z.number().int().positive().max(480),
    difficulty: z.enum(['beginner', 'intermediate', 'advanced']),
    access: enabledContentAccessSchema,
    lifecycle: contentLifecycleSchema,
    publishedLanguages: z.array(languageCodeSchema).max(32),
    publishedCatalog: z.partialRecord(languageCodeSchema, publishedCatalogEntrySchema),
    createdAt: firestoreTimestampSchema,
    updatedAt: firestoreTimestampSchema,
  })
  .superRefine((module, context) => {
    const identity = parseStableModuleId(module.id);
    if (!identity) return;

    if (identity.courseId !== module.courseId) {
      context.addIssue({
        code: 'custom',
        path: ['courseId'],
        message: `Course ID must be ${identity.courseId} to match module ID ${module.id}`,
      });
    }
    if (identity.moduleNumber !== module.moduleNumber) {
      context.addIssue({
        code: 'custom',
        path: ['moduleNumber'],
        message: `Module number must be ${identity.moduleNumber} to match module ID ${module.id}`,
      });
    }
    if (module.order > COURSE_MODULE_RANGES[module.courseId].max) {
      context.addIssue({
        code: 'custom',
        path: ['order'],
        message: `Module order for ${module.courseId} exceeds its supported range`,
      });
    }

    const languages = new Set(module.publishedLanguages);
    if (languages.size !== module.publishedLanguages.length) {
      context.addIssue({
        code: 'custom',
        path: ['publishedLanguages'],
        message: 'Published module languages must be unique',
      });
    }

    module.publishedLanguages.forEach((language, index) => {
      if (!module.publishedCatalog[language]) {
        context.addIssue({
          code: 'custom',
          path: ['publishedLanguages', index],
          message: `Published language ${language} requires a publishedCatalog entry`,
        });
      }
    });

    Object.keys(module.publishedCatalog).forEach((language) => {
      if (!isSupportedLanguage(language) || !languages.has(language)) {
        context.addIssue({
          code: 'custom',
          path: ['publishedCatalog', language],
          message: `Catalog language ${language} must be supported and listed as published`,
        });
      }
    });
  });

const nullableRevisionIdSchema = requiredText('Revision ID', 160).nullable();

export const moduleTranslationDocumentSchema = z.strictObject({
  moduleId: stableModuleIdSchema,
  language: languageCodeSchema,
  draftRevisionId: nullableRevisionIdSchema,
  publishedRevisionId: nullableRevisionIdSchema,
  nextRevisionNumber: z.number().int().positive(),
  hasUnpublishedChanges: z.boolean(),
  updatedAt: firestoreTimestampSchema,
  updatedBy: requiredText('Module translation updater', 256),
  importBatchId: requiredText('Import batch ID', 160).nullable().optional(),
  verifiedDraftRevisionId: nullableRevisionIdSchema.optional(),
  verifiedDraftChecksum: requiredText('Verified draft checksum', 512).nullable().optional(),
  verifiedAt: firestoreTimestampSchema.nullable().optional(),
  verifiedBy: requiredText('Draft verifier', 256).nullable().optional(),
});

export const moduleRevisionDocumentSchema = z
  .strictObject({
    schemaVersion: z.literal(CURRICULUM_IMPORT_SCHEMA_VERSION),
    revisionNumber: z.number().int().positive(),
    language: languageCodeSchema,
    title: requiredText('Module title', 500),
    description: requiredText('Module description', 5_000),
    slug: slugSchema,
    tags: z.array(requiredText('Tag', 100)).max(32),
    blocks: z.array(contentBlockSchema).min(1).max(500),
    checksum: requiredText('Revision checksum', 512),
    createdAt: firestoreTimestampSchema,
    createdBy: requiredText('Revision creator', 256),
    importBatchId: requiredText('Import batch ID', 160).nullable().optional(),
    sourceFile: requiredText('Revision source file', 1_000).optional(),
  })
  .superRefine((revision, context) => {
    validateContentBlockIdentities(revision.blocks, context);

    const tags = new Set<string>();
    revision.tags.forEach((tag, index) => {
      const normalized = tag.toLocaleLowerCase();
      if (tags.has(normalized)) {
        context.addIssue({
          code: 'custom',
          path: ['tags', index],
          message: `Duplicate tag "${tag}"`,
        });
      }
      tags.add(normalized);
    });
  });

export type ContentLifecycle = z.infer<typeof contentLifecycleSchema>;
export type CourseBaseDocument = z.infer<typeof courseBaseDocumentSchema>;
export type CourseTranslationDocument = z.infer<typeof courseTranslationDocumentSchema>;
export type LegacyCourseDocument = z.infer<typeof legacyCourseDocumentSchema>;
export type PublishedCatalogEntry = z.infer<typeof publishedCatalogEntrySchema>;
export type ModuleBaseDocument = z.infer<typeof moduleBaseDocumentSchema>;
export type ModuleTranslationDocument = z.infer<typeof moduleTranslationDocumentSchema>;
export type ModuleRevisionDocument = z.infer<typeof moduleRevisionDocumentSchema>;
