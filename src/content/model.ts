/**
 * Language-neutral curriculum identity and access constants.
 *
 * Module identity is deliberately independent of translation language so that
 * progress can continue to use stable IDs such as `beginner-07`.
 */

export const COURSE_IDS = ['beginner', 'advanced'] as const;

export type CourseId = (typeof COURSE_IDS)[number];

export const COURSE_MODULE_RANGES: Record<CourseId, Readonly<{ min: number; max: number }>> = {
  beginner: { min: 1, max: 18 },
  advanced: { min: 1, max: 33 },
};

export const CONTENT_ACCESS_VALUES = ['public', 'authenticated', 'premium'] as const;
export type ContentAccess = (typeof CONTENT_ACCESS_VALUES)[number];

// Phase 1 enables only the existing authenticated curriculum behavior.
export const ENABLED_CONTENT_ACCESS_VALUES = ['authenticated'] as const;
export type EnabledContentAccess = (typeof ENABLED_CONTENT_ACCESS_VALUES)[number];

export const CURRICULUM_IMPORT_SCHEMA_VERSION = 1 as const;

export const CONTENT_BLOCK_TYPES = [
  'heading',
  'text',
  'image',
  'infographic',
  'interactive-example',
  'poker-tip',
  'warning',
  'key-concept',
  'summary',
  'divider',
] as const;

export type BlockType = (typeof CONTENT_BLOCK_TYPES)[number];

export interface StableModuleIdentity {
  id: string;
  courseId: CourseId;
  moduleNumber: number;
}

export function isCourseId(value: unknown): value is CourseId {
  return typeof value === 'string' && (COURSE_IDS as readonly string[]).includes(value);
}

export function formatStableModuleId(courseId: CourseId, moduleNumber: number): string {
  return `${courseId}-${String(moduleNumber).padStart(2, '0')}`;
}

/**
 * Parses only the 51 existing stable curriculum IDs.
 */
export function parseStableModuleId(
  value: unknown
): Pick<StableModuleIdentity, 'courseId' | 'moduleNumber'> | null {
  if (typeof value !== 'string') return null;

  const match = /^(beginner|advanced)-(\d{2})$/.exec(value);
  if (!match) return null;

  const courseId = match[1] as CourseId;
  const moduleNumber = Number(match[2]);
  const range = COURSE_MODULE_RANGES[courseId];
  if (moduleNumber < range.min || moduleNumber > range.max) return null;

  return { courseId, moduleNumber };
}
