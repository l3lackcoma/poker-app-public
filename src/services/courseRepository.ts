/**
 * Course Content Repository
 * Provides a clean architectural data access layer for courses and modules.
 * Reads from Firestore when live connection is configured, with seamless fallback
 * to seeded curriculum modules and local caching for development/offline.
 */
import { CourseData, CourseId, ModuleData, CourseSettings, ContentBlock } from '../types';
import { SEED_COURSES, ALL_SEED_MODULES } from '../data/seed';
import { db, isLiveFirebase, handleFirestoreError, OperationType } from './firebase';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  query,
  where,
  orderBy,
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

export const courseRepository = {
  /**
   * Fetch all courses metadata
   */
  async getCourses(): Promise<Record<string, CourseData>> {
    if (isLiveFirebase && db) {
      try {
        const snap = await getDocs(collection(db, 'courses'));
        if (!snap.empty) {
          const result: Record<string, CourseData> = {};
          snap.forEach((d) => {
            result[d.id] = d.data() as CourseData;
          });
          return result;
        }
      } catch (e) {
        console.warn('Firestore courses fetch fallback:', e);
      }
    }
    return SEED_COURSES;
  },

  /**
   * Fetch a single course by ID
   */
  async getCourse(courseId: CourseId): Promise<CourseData | null> {
    if (isLiveFirebase && db) {
      try {
        const snap = await getDoc(doc(db, 'courses', courseId));
        if (snap.exists()) {
          return snap.data() as CourseData;
        }
      } catch (e) {
        console.warn(`Firestore course fetch error for ${courseId}:`, e);
      }
    }
    return SEED_COURSES[courseId] || null;
  },

  /**
   * Fetch modules, optionally filtered by courseId and includeDrafts
   */
  async getModules(courseId?: CourseId, includeDrafts: boolean = false): Promise<ModuleData[]> {
    if (isLiveFirebase && db) {
      try {
        const modCol = collection(db, 'modules');
        // Students/public query ONLY published modules to satisfy Firestore security rules
        const q = includeDrafts
          ? query(modCol)
          : query(modCol, where('published', '==', true));

        const snap = await getDocs(q);
        if (!snap.empty) {
          const list: ModuleData[] = [];
          snap.forEach((d) => {
            const data = d.data() as ModuleData;
            if (!includeDrafts && (data.published === false || data.isPublished === false)) {
              return;
            }
            if (!courseId || data.courseId === courseId) {
              list.push(data);
            }
          });
          return list.sort((a, b) => a.order - b.order);
        }
      } catch (e) {
        console.warn('Firestore modules query fallback to local/seed:', e);
      }
    }

    const localList = getLocalCachedModules();
    const filteredByDraft = includeDrafts
      ? localList
      : localList.filter((m) => m.published !== false && m.isPublished !== false);

    if (courseId) {
      return filteredByDraft.filter((m) => m.courseId === courseId).sort((a, b) => a.order - b.order);
    }
    return filteredByDraft.sort((a, b) => a.order - b.order);
  },

  /**
   * Fetch a single module by stable ID
   */
  async getModule(moduleId: string, includeDrafts: boolean = false): Promise<ModuleData | null> {
    if (isLiveFirebase && db) {
      try {
        const snap = await getDoc(doc(db, 'modules', moduleId));
        if (snap.exists()) {
          const mod = snap.data() as ModuleData;
          if (!includeDrafts && (mod.published === false || mod.isPublished === false)) {
            return null;
          }
          return mod;
        }
      } catch (e) {
        console.warn(`Firestore module fetch error for ${moduleId}:`, e);
      }
    }

    const localList = getLocalCachedModules();
    const found = localList.find((m) => m.id === moduleId);
    if (!found) return null;
    if (!includeDrafts && (found.published === false || found.isPublished === false)) {
      return null;
    }
    return found;
  },

  /**
   * Save or update module content blocks and metadata
   */
  async saveModule(module: ModuleData): Promise<void> {
    const isPub = module.published ?? module.isPublished ?? true;
    const normalizedModule: ModuleData = {
      ...module,
      published: isPub,
      isPublished: isPub,
    };

    // 1. Persist to Firestore first if live
    if (isLiveFirebase && db) {
      const path = `modules/${normalizedModule.id}`;
      try {
        await setDoc(doc(db, 'modules', normalizedModule.id), normalizedModule, { merge: true });
      } catch (err) {
        console.error(`Firestore saveModule failed for ${normalizedModule.id}:`, err);
        handleFirestoreError(err, OperationType.WRITE, path);
      }
    }

    // 2. Update local cache ONLY after Firestore confirms success (or in demo/offline mode)
    const current = getLocalCachedModules();
    const idx = current.findIndex((m) => m.id === normalizedModule.id);
    if (idx >= 0) {
      current[idx] = normalizedModule;
    } else {
      current.push(normalizedModule);
    }
    saveLocalCachedModules(current);
  },

  /**
   * Update module publish status
   */
  async publishModule(moduleId: string, published: boolean): Promise<void> {
    // 1. Persist to Firestore first if live
    if (isLiveFirebase && db) {
      const path = `modules/${moduleId}`;
      try {
        await setDoc(
          doc(db, 'modules', moduleId),
          {
            published,
            isPublished: published,
          },
          { merge: true }
        );
      } catch (err) {
        console.error(`Firestore publishModule failed for ${moduleId}:`, err);
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    }

    // 2. Update local cache ONLY after Firestore confirms write
    const current = getLocalCachedModules();
    const mod = current.find((m) => m.id === moduleId);
    if (mod) {
      mod.published = published;
      mod.isPublished = published;
      saveLocalCachedModules(current);
    }
  },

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

  /**
   * Admin seed tool: populate Firestore with all 51 curriculum seed modules
   */
  async seedCurriculumToFirestore(): Promise<number> {
    if (!db) throw new Error('Firestore is not initialized');

    let count = 0;
    // 1. Seed courses
    for (const [courseKey, courseData] of Object.entries(SEED_COURSES)) {
      await setDoc(doc(db, 'courses', courseKey), courseData, { merge: true });
    }

    // 2. Seed all 51 modules
    for (const mod of ALL_SEED_MODULES) {
      await setDoc(doc(db, 'modules', mod.id), mod, { merge: true });
      count++;
    }

    return count;
  },
};
