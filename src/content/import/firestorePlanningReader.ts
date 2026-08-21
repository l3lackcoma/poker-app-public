import { deleteApp, initializeApp } from 'firebase/app';
import {
  connectFirestoreEmulator,
  doc,
  getDoc,
  getFirestore,
} from 'firebase/firestore';
import {
  moduleBaseDocumentSchema,
  moduleRevisionDocumentSchema,
  moduleTranslationDocumentSchema,
} from '../firestoreSchemas';
import type { LanguageCode } from '../languages';
import type {
  ExistingTranslationPlanningState,
  ImportPlanningReadSource,
} from './planner';
import type { ImportPlanningEnvironment } from './types';

export interface FirestorePlanningReaderHandle {
  source: ImportPlanningReadSource;
  environment: ImportPlanningEnvironment;
  close(): Promise<void>;
}

export interface FirestorePlanningEnvironmentInput {
  VITE_FIREBASE_API_KEY?: string;
  VITE_FIREBASE_PROJECT_ID?: string;
  VITE_FIREBASE_DATABASE_ID?: string;
  FIRESTORE_EMULATOR_HOST?: string;
}

function parseEmulatorHost(value: string): { host: string; port: number } {
  const match = /^(?:https?:\/\/)?(\[[^\]]+\]|[^:]+):(\d+)$/.exec(value.trim());
  if (!match) throw new Error('FIRESTORE_EMULATOR_HOST must use host:port');
  const port = Number(match[2]);
  if (!Number.isInteger(port) || port < 1 || port > 65_535) {
    throw new Error('FIRESTORE_EMULATOR_HOST contains an invalid port');
  }
  return { host: match[1].replace(/^\[|\]$/g, ''), port };
}

function documentDataOrNull(snapshot: Awaited<ReturnType<typeof getDoc>>): unknown | null {
  return snapshot.exists() ? snapshot.data() : null;
}

export async function createFirestorePlanningReader(
  environmentInput: FirestorePlanningEnvironmentInput = process.env
): Promise<FirestorePlanningReaderHandle> {
  const emulatorHost = environmentInput.FIRESTORE_EMULATOR_HOST;
  const mode = emulatorHost ? 'emulator' : 'live';
  const projectId = environmentInput.VITE_FIREBASE_PROJECT_ID?.trim();
  const apiKey = environmentInput.VITE_FIREBASE_API_KEY?.trim();
  const configuredDatabase = environmentInput.VITE_FIREBASE_DATABASE_ID?.trim();
  const databaseId = configuredDatabase && configuredDatabase !== '(default)'
    ? configuredDatabase
    : '(default)';

  if (!projectId) {
    throw new Error('VITE_FIREBASE_PROJECT_ID is required for Firestore planning reads');
  }
  if (!apiKey && mode === 'live') {
    throw new Error('VITE_FIREBASE_API_KEY is required for live Firestore planning reads');
  }

  const app = initializeApp(
    {
      apiKey: apiKey ?? 'phase3-emulator-read-only',
      projectId,
      authDomain: `${projectId}.firebaseapp.com`,
    },
    `phase3-readonly-${Date.now()}-${Math.random().toString(36).slice(2)}`
  );
  const firestore = databaseId === '(default)'
    ? getFirestore(app)
    : getFirestore(app, databaseId);

  if (emulatorHost) {
    const emulator = parseEmulatorHost(emulatorHost);
    connectFirestoreEmulator(firestore, emulator.host, emulator.port, {
      mockUserToken: {
        sub: 'phase3-readonly-planner',
        user_id: 'phase3-readonly-planner',
        admin: true,
      },
    });
  }

  const source: ImportPlanningReadSource = {
    async getExistingTranslationState(
      moduleId: string,
      language: LanguageCode
    ): Promise<ExistingTranslationPlanningState> {
      const baseSnapshot = await getDoc(doc(firestore, 'modules', moduleId));
      const baseRaw = documentDataOrNull(baseSnapshot);
      const base = baseRaw === null ? null : moduleBaseDocumentSchema.parse(baseRaw);

      const descriptorSnapshot = await getDoc(
        doc(firestore, 'modules', moduleId, 'translations', language)
      );
      const descriptorRaw = documentDataOrNull(descriptorSnapshot);
      if (descriptorRaw === null) {
        return {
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
        };
      }

      if (!base) {
        throw new Error(
          `Translation descriptor ${moduleId}/${language} exists without a module base`
        );
      }

      const descriptor = moduleTranslationDocumentSchema.parse(descriptorRaw);
      if (descriptor.moduleId !== moduleId || descriptor.language !== language) {
        throw new Error(`Translation descriptor identity does not match ${moduleId}/${language}`);
      }

      const readChecksum = async (revisionId: string | null): Promise<string | null> => {
        if (!revisionId) return null;
        const revisionSnapshot = await getDoc(
          doc(
            firestore,
            'modules',
            moduleId,
            'translations',
            language,
            'revisions',
            revisionId
          )
        );
        const raw = documentDataOrNull(revisionSnapshot);
        if (raw === null) throw new Error(`Referenced revision ${revisionId} does not exist`);
        const revision = moduleRevisionDocumentSchema.parse(raw);
        if (revision.language !== language) {
          throw new Error(`Revision ${revisionId} language does not match ${language}`);
        }
        return revision.checksum;
      };

      const [draftChecksum, publishedChecksum] = await Promise.all([
        readChecksum(descriptor.draftRevisionId),
        descriptor.publishedRevisionId === descriptor.draftRevisionId
          ? readChecksum(null)
          : readChecksum(descriptor.publishedRevisionId),
      ]);

      return {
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
        descriptorExists: true,
        draftRevisionId: descriptor.draftRevisionId,
        publishedRevisionId: descriptor.publishedRevisionId,
        draftChecksum,
        publishedChecksum:
          descriptor.publishedRevisionId === descriptor.draftRevisionId
            ? draftChecksum
            : publishedChecksum,
      };
    },
  };

  return {
    source,
    environment: { projectId, databaseId, mode },
    close: () => deleteApp(app),
  };
}
