import { z } from 'zod';

const manifestFileSchema = z
  .string()
  .trim()
  .min(1, 'Manifest file path must not be empty')
  .max(500, 'Manifest file path is too long')
  .refine((value) => !value.includes('\\') && !value.includes('\0'), {
    message: 'Manifest file paths must be portable forward-slash paths',
  });

export const importBatchManifestShapeSchema = z.strictObject({
  schemaVersion: z.literal(1),
  batchName: z
    .string()
    .min(1)
    .max(160)
    .regex(
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      'Batch name must use lowercase URL-safe segments'
    ),
  files: z.array(manifestFileSchema).min(1, 'Batch manifest must list at least one file'),
});

export const importBatchManifestSchema = importBatchManifestShapeSchema.superRefine(
  (manifest, context) => {
    const seen = new Map<string, number>();
    manifest.files.forEach((file, index) => {
      const firstIndex = seen.get(file);
      if (firstIndex !== undefined) {
        context.addIssue({
          code: 'custom',
          path: ['files', index],
          message: `Duplicate manifest file entry "${file}"; first used at index ${firstIndex}`,
        });
      } else {
        seen.set(file, index);
      }
    });
  }
);

export type ImportBatchManifest = z.infer<typeof importBatchManifestSchema>;
