import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, Auth } from 'firebase/auth';
import { getFirestore, Firestore, doc, getDocFromServer } from 'firebase/firestore';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

// Read Firebase configuration from Vite environment variables
const rawDatabaseId = import.meta.env.VITE_FIREBASE_DATABASE_ID;
const databaseId = rawDatabaseId && rawDatabaseId !== '(default)' ? rawDatabaseId : undefined;

const envConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

// Check if valid production environment variables are provided
const hasValidConfig = Boolean(
  envConfig.apiKey &&
  envConfig.projectId &&
  !envConfig.apiKey.includes('FakeKey')
);

// Fallback preview config (for preview container testing when env vars not yet configured)
const previewFallbackConfig = {
  apiKey: envConfig.apiKey || "AIzaSyFakeKeyForPreview1234567890",
  authDomain: envConfig.authDomain || "poker-academy-preview.firebaseapp.com",
  projectId: envConfig.projectId || "poker-academy-preview",
  storageBucket: envConfig.storageBucket || "poker-academy-preview.appspot.com",
  messagingSenderId: envConfig.messagingSenderId || "1234567890",
  appId: envConfig.appId || "1:1234567890:web:abcdef123456"
};

let appInstance;
let authInstance: Auth | null = null;
let dbInstance: Firestore | null = null;
let isFirebaseAvailable = false;

try {
  const activeConfig = hasValidConfig ? envConfig : previewFallbackConfig;
  if (getApps().length === 0) {
    appInstance = initializeApp(activeConfig);
  } else {
    appInstance = getApp();
  }
  authInstance = getAuth(appInstance);
  // Initialize Firestore with custom databaseId if configured and not default
  if (databaseId) {
    dbInstance = getFirestore(appInstance, databaseId);
  } else {
    dbInstance = getFirestore(appInstance);
  }
  isFirebaseAvailable = true;
} catch (err) {
  console.warn("Firebase initialization warning (local storage fallback active):", err);
}

export const auth = authInstance;
export const db = dbInstance;
export const isLiveFirebase = isFirebaseAvailable && hasValidConfig;
export const isPreviewEnvironment = !hasValidConfig;

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  const currentAuth = auth?.currentUser;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: currentAuth?.uid || null,
      email: currentAuth?.email || null,
      emailVerified: currentAuth?.emailVerified || null,
      isAnonymous: currentAuth?.isAnonymous || null,
      tenantId: currentAuth?.tenantId || null,
      providerInfo: currentAuth?.providerData?.map(provider => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Connection tester helper
export async function testFirestoreConnection(): Promise<boolean> {
  if (!db) return false;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn("Firestore client is offline or using local cached fallback.");
    }
    return false;
  }
}
