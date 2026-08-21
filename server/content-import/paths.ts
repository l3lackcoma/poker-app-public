export const phase4Paths = {
  module: (moduleId: string) => `modules/${moduleId}`,
  descriptor: (moduleId: string, language: string) =>
    `modules/${moduleId}/translations/${language}`,
  revision: (moduleId: string, language: string, revisionId: string) =>
    `modules/${moduleId}/translations/${language}/revisions/${revisionId}`,
  importBatch: (batchId: string) => `importBatches/${batchId}`,
  importItem: (batchId: string, moduleId: string, language: string) =>
    `importBatches/${batchId}/items/${moduleId}_${language}`,
} as const;

