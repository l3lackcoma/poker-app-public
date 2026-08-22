/**
 * Language-neutral curriculum identity and access constants.
 *
 * Stable module IDs remain course-local (for example `advanced-01`) so existing
 * progress/bookmark identities stay valid. The approved curriculum's global
 * numbering (Advanced 31-70, Tournament 71-80, etc.) is derived separately.
 */

export const COURSE_IDS = ['beginner', 'advanced', 'tournament', 'cash', 'live'] as const;

export type CourseId = (typeof COURSE_IDS)[number];

export const COURSE_MODULE_RANGES: Record<CourseId, Readonly<{ min: number; max: number }>> = {
  beginner: { min: 1, max: 30 },
  advanced: { min: 1, max: 40 },
  tournament: { min: 1, max: 10 },
  cash: { min: 1, max: 8 },
  live: { min: 1, max: 7 },
};

export const COURSE_GLOBAL_OFFSETS: Record<CourseId, number> = {
  beginner: 0,
  advanced: 30,
  tournament: 70,
  cash: 80,
  live: 88,
};

export function getCurriculumGlobalModuleNumber(courseId: CourseId, moduleNumber: number): number {
  return COURSE_GLOBAL_OFFSETS[courseId] + moduleNumber;
}

export const CONTENT_ACCESS_VALUES = ['public', 'authenticated', 'premium'] as const;
export type ContentAccess = (typeof CONTENT_ACCESS_VALUES)[number];

// Current production curriculum access remains authenticated for every track.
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

/** Parses only stable IDs that belong to the approved 95-module curriculum. */
export function parseStableModuleId(
  value: unknown
): Pick<StableModuleIdentity, 'courseId' | 'moduleNumber'> | null {
  if (typeof value !== 'string') return null;

  const match = /^([a-z]+)-(\d{2})$/.exec(value);
  if (!match || !isCourseId(match[1])) return null;

  const courseId = match[1];
  const moduleNumber = Number(match[2]);
  const range = COURSE_MODULE_RANGES[courseId];
  if (moduleNumber < range.min || moduleNumber > range.max) return null;

  return { courseId, moduleNumber };
}
