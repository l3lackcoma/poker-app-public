import { z } from 'zod';
import { validateImageSource, validateInteractivePath } from '../security/contentSecurity';
import {
  CONTENT_BLOCK_TYPES,
  COURSE_IDS,
  COURSE_MODULE_RANGES,
  CURRICULUM_IMPORT_SCHEMA_VERSION,
  ENABLED_CONTENT_ACCESS_VALUES,
  parseStableModuleId,
} from './model';
import { SUPPORTED_LANGUAGE_CODES } from './languages';
import { pokerTokenValidationMessage } from './pokerTerminology';
import type { RefinementCtx } from 'zod';

const requiredText = (label: string, maxLength: number) =>
  z
    .string()
    .trim()
    .min(1, `${label} must not be empty`)
    .max(maxLength)
    .superRefine((value, context) => {
      const message = pokerTokenValidationMessage(value);
      if (message) context.addIssue({ code: 'custom', message });
    });

const optionalText = (label: string, maxLength: number) =>
  requiredText(label, maxLength).optional();

export const courseIdSchema = z.enum(COURSE_IDS);
export const languageCodeSchema = z.enum(SUPPORTED_LANGUAGE_CODES);
export const enabledContentAccessSchema = z.enum(ENABLED_CONTENT_ACCESS_VALUES);
export const blockTypeSchema = z.enum(CONTENT_BLOCK_TYPES);

export const stableModuleIdSchema = z
  .string()
  .refine((value) => parseStableModuleId(value) !== null, {
    message:
      'Module ID must be beginner-01 through beginner-18 or advanced-01 through advanced-33',
  });

export const interactivePathSchema = z
  .string()
  .min(1, 'Interactive path must not be empty')
  .refine((value) => validateInteractivePath(value) !== null, {
    message: 'Interactive path must be a trusted local path beneath /interactive/',
  });

export const imageSourceSchema = z
  .string()
  .min(1, 'Image source must not be empty')
  .refine((value) => validateImageSource(value) !== null, {
    message: 'Image source must be a safe local absolute path or credential-free HTTPS URL',
  });

const blockIdentityShape = {
  id: requiredText('Block ID', 160),
  order: z.number().int('Block order must be an integer').min(1).max(1_000),
};

export const headingBlockSchema = z.strictObject({
  ...blockIdentityShape,
  type: z.literal('heading'),
  level: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  title: requiredText('Heading title', 500),
  subtitle: optionalText('Heading subtitle', 1_000),
});

export const textBlockSchema = z.strictObject({
  ...blockIdentityShape,
  type: z.literal('text'),
  content: requiredText('Text content', 200_000),
});

export const imageBlockSchema = z.strictObject({
  ...blockIdentityShape,
  type: z.literal('image'),
  src: imageSourceSchema,
  alt: requiredText('Image alternative text', 1_000),
  caption: optionalText('Image caption', 2_000),
});

export const infographicBlockSchema = z.strictObject({
  ...blockIdentityShape,
  type: z.literal('infographic'),
  infographicType: z.enum([
    'hand_ranks',
    'positions_table',
    'pot_odds_matrix',
    'range_chart',
    'custom',
  ]),
  title: requiredText('Infographic title', 500),
  data: z.record(z.string(), z.unknown()).optional(),
  // Native infographic variants do not need an asset. Asset-backed variants may
  // provide one, and it follows the exact same approved image policy.
  src: imageSourceSchema.optional(),
  alt: optionalText('Infographic alternative text', 1_000),
  caption: optionalText('Infographic caption', 2_000),
});

export const interactiveExampleBlockSchema = z.strictObject({
  ...blockIdentityShape,
  type: z.literal('interactive-example'),
  exampleId: requiredText('Interactive example ID', 160),
  htmlPath: interactivePathSchema,
  title: requiredText('Interactive example title', 500),
  description: requiredText('Interactive example description', 2_000),
  height: z.number().int().min(200).max(2_000).optional(),
  question: optionalText('Interactive question', 2_000),
  scenarioCards: z.array(requiredText('Scenario card', 16)).max(20).optional(),
  tablePosition: optionalText('Table position', 64),
  explanation: optionalText('Interactive explanation', 10_000),
});

export const pokerTipBlockSchema = z.strictObject({
  ...blockIdentityShape,
  type: z.literal('poker-tip'),
  title: optionalText('Poker tip title', 500),
  tip: requiredText('Poker tip', 10_000),
  authorNote: optionalText('Poker tip author note', 1_000),
});

export const warningBlockSchema = z.strictObject({
  ...blockIdentityShape,
  type: z.literal('warning'),
  title: optionalText('Warning title', 500),
  message: requiredText('Warning message', 10_000),
});

export const keyConceptBlockSchema = z.strictObject({
  ...blockIdentityShape,
  type: z.literal('key-concept'),
  concept: requiredText('Key concept', 1_000),
  takeaway: requiredText('Key concept takeaway', 10_000),
});

export const summaryBlockSchema = z.strictObject({
  ...blockIdentityShape,
  type: z.literal('summary'),
  title: optionalText('Summary title', 500),
  bullets: z.array(requiredText('Summary bullet', 5_000)).min(1).max(100),
});

export const dividerBlockSchema = z.strictObject({
  ...blockIdentityShape,
  type: z.literal('divider'),
  style: z.enum(['subtle', 'line', 'cards']).optional(),
});

export const contentBlockSchema = z.discriminatedUnion('type', [
  headingBlockSchema,
  textBlockSchema,
  imageBlockSchema,
  infographicBlockSchema,
  interactiveExampleBlockSchema,
  pokerTipBlockSchema,
  warningBlockSchema,
  keyConceptBlockSchema,
  summaryBlockSchema,
  dividerBlockSchema,
]);

export function validateContentBlockIdentities(
  blocks: ReadonlyArray<{ id: string; order: number }>,
  context: RefinementCtx
): void {
  const blockIds = new Map<string, number>();
  const blockOrders = new Map<number, number>();

  blocks.forEach((block, index) => {
    const previousIdIndex = blockIds.get(block.id);
    if (previousIdIndex !== undefined) {
      context.addIssue({
        code: 'custom',
        path: ['blocks', index, 'id'],
        message: `Duplicate block ID "${block.id}"; first used by block ${previousIdIndex + 1}`,
      });
    } else {
      blockIds.set(block.id, index);
    }

    const previousOrderIndex = blockOrders.get(block.order);
    if (previousOrderIndex !== undefined) {
      context.addIssue({
        code: 'custom',
        path: ['blocks', index, 'order'],
        message: `Duplicate block order ${block.order}; first used by block ${previousOrderIndex + 1}`,
      });
    } else {
      blockOrders.set(block.order, index);
    }
  });
}

export const moduleImportV1Schema = z
  .strictObject({
    schemaVersion: z.literal(CURRICULUM_IMPORT_SCHEMA_VERSION),
    id: stableModuleIdSchema,
    courseId: courseIdSchema,
    moduleNumber: z.number().int().min(1).max(33),
    order: z.number().int('Module order must be an integer').min(1).max(33),
    language: languageCodeSchema,
    slug: z
      .string()
      .min(1, 'Slug must not be empty')
      .max(160)
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug must use lowercase URL-safe segments'),
    title: requiredText('Module title', 500),
    description: requiredText('Module description', 5_000),
    estimatedMinutes: z.number().int().min(1).max(480),
    difficulty: z.enum(['beginner', 'intermediate', 'advanced']),
    access: enabledContentAccessSchema,
    published: z.boolean(),
    tags: z.array(requiredText('Tag', 100)).max(32),
    expectedRevision: z
      .string()
      .trim()
      .min(1)
      .max(160)
      .regex(/^[A-Za-z0-9][A-Za-z0-9._:-]*$/, 'Expected revision contains invalid characters')
      .nullable(),
    blocks: z.array(contentBlockSchema).min(1).max(500),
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

    const courseRange = COURSE_MODULE_RANGES[module.courseId];
    if (module.order > courseRange.max) {
      context.addIssue({
        code: 'custom',
        path: ['order'],
        message: `Module order for ${module.courseId} must be between 1 and ${courseRange.max}`,
      });
    }

    validateContentBlockIdentities(module.blocks, context);

    const normalizedTags = new Set<string>();
    module.tags.forEach((tag, index) => {
      const normalized = tag.toLocaleLowerCase();
      if (normalizedTags.has(normalized)) {
        context.addIssue({
          code: 'custom',
          path: ['tags', index],
          message: `Duplicate tag "${tag}"`,
        });
      }
      normalizedTags.add(normalized);
    });
  });

export type CourseId = z.infer<typeof courseIdSchema>;
export type BlockType = z.infer<typeof blockTypeSchema>;
export type TextBlockData = z.infer<typeof textBlockSchema>;
export type HeadingBlockData = z.infer<typeof headingBlockSchema>;
export type ImageBlockData = z.infer<typeof imageBlockSchema>;
export type InfographicBlockData = z.infer<typeof infographicBlockSchema>;
export type InteractiveExampleBlockData = z.infer<typeof interactiveExampleBlockSchema>;
export type PokerTipBlockData = z.infer<typeof pokerTipBlockSchema>;
export type WarningBlockData = z.infer<typeof warningBlockSchema>;
export type KeyConceptBlockData = z.infer<typeof keyConceptBlockSchema>;
export type SummaryBlockData = z.infer<typeof summaryBlockSchema>;
export type DividerBlockData = z.infer<typeof dividerBlockSchema>;
export type ContentBlock = z.infer<typeof contentBlockSchema>;
export type ModuleImportV1 = z.infer<typeof moduleImportV1Schema>;
