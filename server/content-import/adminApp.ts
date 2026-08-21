import {
  applicationDefault,
  deleteApp,
  initializeApp,
  type App,
} from 'firebase-admin/app';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';
import type { ExplicitFirebaseTarget } from './types';

export interface AdminContentConnection {
  firestore: Firestore;
  close(): Promise<void>;
}

/**
 * Server/CLI-only Firebase Admin initialization. Live mode uses Application
 * Default Credentials (including GOOGLE_APPLICATION_CREDENTIALS). Emulator
 * mode uses the explicitly selected project without requiring a secret.
 */
export function createAdminContentConnection(
  target: ExplicitFirebaseTarget
): AdminContentConnection {
  const options = target.mode === 'live'
    ? { projectId: target.projectId, credential: applicationDefault() }
    : { projectId: target.projectId };
  const app: App = initializeApp(
    options,
    `content-phase4-${Date.now()}-${Math.random().toString(36).slice(2)}`
  );
  const firestore = getFirestore(app, target.databaseId);
  if (target.mode === 'emulator' && target.emulatorHost) {
    firestore.settings({ host: target.emulatorHost, ssl: false });
  }
  return {
    firestore,
    close: () => deleteApp(app),
  };
}

