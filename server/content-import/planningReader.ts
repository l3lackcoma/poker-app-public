import {
  moduleBaseDocumentSchema,
  moduleRevisionDocumentSchema,
  moduleTranslationDocumentSchema,
} from '../../src/content/firestoreSchemas';
import type { LanguageCode } from '../../src/content/languages';
import type {
  ExistingTranslationPlanningState,
  ImportPlanningReadSource,
} from '../../src/content/import/planner';
import { phase4Paths } from './paths';
import type { ContentReadStore } from './types';

export function createServerPlanningReader(
  store: ContentReadStore,
  capture?: Map<string, ServerPlanningState>
): ImportPlanningReadSource {
  return {
    async getExistingTranslationState(
      moduleId: string,
      language: LanguageCode
    ): Promise<ExistingTranslationPlanningState> {
      const baseRaw = await store.getDocument(phase4Paths.module(moduleId));
      const base = baseRaw.exists ? moduleBaseDocumentSchema.parse(baseRaw.data) : null;
      const descriptorRaw = await store.getDocument(
        phase4Paths.descriptor(moduleId, language)
      );
      if (!descriptorRaw.exists) {
        const state: ServerPlanningState = {
          base: base
            ? {
                id: base.id,
                courseId: base.courseId,
                moduleNumber: base.moduleNumber,
                order: base.order,
                estimatedMinutes: base.estimatedMinutes,
                difficulty: base.difficulty,
                access: base.access,
              }
            : null,
          descriptorExists: false,
          draftRevisionId: null,
          publishedRevisionId: null,
          draftChecksum: null,
          publishedChecksum: null,
          nextRevisionNumber: 1,
        };
        capture?.set(`${moduleId}/${language}`, state);
        return state;
      }
      if (!base) throw new Error(`${moduleId}/${language} descriptor exists without a base`);
      const descriptor = moduleTranslationDocumentSchema.parse(descriptorRaw.data);
      if (descriptor.moduleId !== moduleId || descriptor.language !== language) {
        throw new Error(`${moduleId}/${language} descriptor identity mismatch`);
      }

      const checksum = async (revisionId: string | null): Promise<string | null> => {
        if (!revisionId) return null;
        const raw = await store.getDocument(
          phase4Paths.revision(moduleId, language, revisionId)
        );
        if (!raw.exists) throw new Error(`Referenced revision ${revisionId} is missing`);
        const revision = moduleRevisionDocumentSchema.parse(raw.data);
        if (revision.language !== language) throw new Error(`Revision ${revisionId} language mismatch`);
        return revision.checksum;
      };

      const draftChecksum = await checksum(descriptor.draftRevisionId);
      const publishedChecksum = descriptor.publishedRevisionId === descriptor.draftRevisionId
        ? draftChecksum
        : await checksum(descriptor.publishedRevisionId);
      const state: ServerPlanningState = {
        base: {
          id: base.id,
          courseId: base.courseId,
          moduleNumber: base.moduleNumber,
          order: base.order,
          estimatedMinutes: base.estimatedMinutes,
          difficulty: base.difficulty,
          access: base.access,
        },
        descriptorExists: true,
        draftRevisionId: descriptor.draftRevisionId,
        publishedRevisionId: descriptor.publishedRevisionId,
        draftChecksum,
        publishedChecksum,
        nextRevisionNumber: descriptor.nextRevisionNumber,
      };
      capture?.set(`${moduleId}/${language}`, state);
      return state;
    },
  };
}

export interface ServerPlanningState extends ExistingTranslationPlanningState {
  nextRevisionNumber: number;
}

export interface CapturingPlanningReader {
  source: ImportPlanningReadSource;
  snapshots: Map<string, ServerPlanningState>;
}

export function createCapturingServerPlanningReader(
  store: ContentReadStore
): CapturingPlanningReader {
  const snapshots = new Map<string, ServerPlanningState>();
  return { source: createServerPlanningReader(store, snapshots), snapshots };
}

