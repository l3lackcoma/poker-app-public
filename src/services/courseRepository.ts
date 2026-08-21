/**
 * Course Content Repository
 * Provides a clean architectural data access layer for courses and modules.
 * Reads from Firestore when live connection is configured. Seed lesson fallback
 * and local content caching are restricted to explicitly enabled demo builds.
 */
import { ModuleData, CourseSettings } from '../types';
import { SEED_COURSES } from '../data/seed/courses';
import { ALL_SEED_MODULES } from 'curriculum-seed-modules';
import { db, isLiveFirebase, handleFirestoreError, OperationType } from './firebase';
import { isDemoModeEnabled } from '../config/env';
import {
  createCourseReadRepository,
  type CourseContentReadSource,
  type ModuleListQuerySpec,
  type RawContentDocument,
} from './courseReadRepository';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  query,
  where,
  orderBy,
  type QueryConstraint,
} from 'firebase/firestore';

const LOCAL_STORAGE_KEYS = {
  MODULES: 'poker_academy_modules_v1',
  SETTINGS: 'poker_academy_course_settings_v1',
};

const DEFAULT_SETTINGS: CourseSettings = {
  beginnerSequential: false,
  advancedSequential: false,
};

// Memory & local cache helper
function getLocalCachedModules(): ModuleData[] {
  // Seed lesson blocks are demo-only. Production content must come from Firestore
  // after Firebase authentication and must not be recoverable from localStorage.
  if (import.meta.env.VITE_ENABLE_DEMO_MODE !== 'true') {
    localStorage.removeItem(LOCAL_STORAGE_KEYS.MODULES);
    return [];
  }

  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEYS.MODULES);
    if (!raw) {
      localStorage.setItem(LOCAL_STORAGE_KEYS.MODULES, JSON.stringify(ALL_SEED_MODULES));
      return ALL_SEED_MODULES;
    }
    const parsed = JSON.parse(raw) as ModuleData[];
    // Auto-heal if seed has new modules
    if (parsed.length < ALL_SEED_MODULES.length) {
      const mergedMap = new Map<string, ModuleData>();
      ALL_SEED_MODULES.forEach((m) => mergedMap.set(m.id, m));
      parsed.forEach((m) => mergedMap.set(m.id, m));
      const fullList = Array.from(mergedMap.values()).sort((a, b) => a.order - b.order);
      localStorage.setItem(LOCAL_STORAGE_KEYS.MODULES, JSON.stringify(fullList));
      return fullList;
    }
    return parsed;
  } catch {
    return ALL_SEED_MODULES;
  }
}

function saveLocalCachedModules(modules: ModuleData[]): void {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEYS.MODULES, JSON.stringify(modules));
  } catch (err) {
    console.warn('Local storage module cache save error:', err);
  }
}

const firestoreReadSource: CourseContentReadSource | undefined =
  isLiveFirebase && db
    ? {
        async getDocument(path: string): Promise<RawContentDocument | null> {
          const snapshot = await getDoc(doc(db, path));
          return snapshot.exists()
            ? { id: snapshot.id, data: snapshot.data() }
            : null;
        },

        async queryModuleBases(spec: ModuleListQuerySpec): Promise<RawContentDocument[]> {
          const constraints: QueryConstraint[] = spec.filters.map((filter) =>
            where(filter.fieldPath, filter.operator, filter.value)
          );
          constraints.push(orderBy(spec.orderBy.fieldPath, spec.orderBy.direction));

          const snapshot = await getDocs(
            query(collection(db, 'modules'), ...constraints)
          );
          return snapshot.docs.map((document) => ({
            id: document.id,
            data: document.data(),
          }));
        },
      }
    : undefined;

const readRepository = createCourseReadRepository({
  mode: firestoreReadSource ? 'live' : isDemoModeEnabled ? 'demo' : 'unavailable',
  source: firestoreReadSource,
  demoCourses: SEED_COURSES,
  loadDemoModules: getLocalCachedModules,
});

export const courseRepository = {
  getCourses: readRepository.getCourses,
  getCourse: readRepository.getCourse,
  getModules: readRepository.getModules,
  getModule: readRepository.getModule,
  getModuleTranslation: readRepository.getModuleTranslation,

  /**
   * Get course progression settings
   */
  async getCourseSettings(): Promise<CourseSettings> {
    if (isLiveFirebase && db) {
      try {
        // 1. Primary Firestore location: settings/courseProgression
        const snap = await getDoc(doc(db, 'settings', 'courseProgression'));
        if (snap.exists()) {
          const data = snap.data();
          const loaded: CourseSettings = {
            beginnerSequential: Boolean(data.beginnerSequential),
            advancedSequential: Boolean(data.advancedSequential),
          };
          // Sync to local cache
          try {
            localStorage.setItem(LOCAL_STORAGE_KEYS.SETTINGS, JSON.stringify(loaded));
          } catch {
            // Ignore cache errors
          }
          return loaded;
        }

        // 2. Legacy fallback: courses/settings
        const legacySnap = await getDoc(doc(db, 'courses', 'settings'));
        if (legacySnap.exists()) {
          const data = legacySnap.data();
          const loaded: CourseSettings = {
            beginnerSequential: Boolean(data.beginnerSequential),
            advancedSequential: Boolean(data.advancedSequential),
          };
          return loaded;
        }
      } catch (e) {
        console.warn('Firestore settings fetch error, checking local fallback:', e);
      }
    }

    // Optional local cache / demo fallback
    try {
      const raw = localStorage.getItem(LOCAL_STORAGE_KEYS.SETTINGS);
      return raw ? JSON.parse(raw) : DEFAULT_SETTINGS;
    } catch {
      return DEFAULT_SETTINGS;
    }
  },

  /**
   * Save course progression settings
   */
  async saveCourseSettings(settings: CourseSettings): Promise<void> {
    const payload = {
      beginnerSequential: Boolean(settings.beginnerSequential),
      advancedSequential: Boolean(settings.advancedSequential),
      updatedAt: new Date().toISOString(),
    };

    // 1. Persist to Firestore first if live (single source of truth in production)
    if (isLiveFirebase && db) {
      const path = 'settings/courseProgression';
      try {
        await setDoc(doc(db, 'settings', 'courseProgression'), payload, { merge: true });
      } catch (err) {
        console.error('Firestore saveCourseSettings failed:', err);
        handleFirestoreError(err, OperationType.WRITE, path);
      }
    }

    // 2. Update local cache only after Firestore confirms success (or in demo mode)
    try {
      localStorage.setItem(LOCAL_STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
    } catch (e) {
      console.warn('Course settings cache save error:', e);
    }
  },

};
