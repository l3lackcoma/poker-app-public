import {
  ModuleData,
  CourseId,
  ModuleStatus,
  UserProgressRecord,
  UserLearningState,
  CourseSettings,
  ContentBlock,
} from '../types';
import { INITIAL_MODULES } from '../data/courses';
import { db, handleFirestoreError, OperationType } from './firebase';
import { doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';

const STORAGE_KEYS = {
  MODULES: 'poker_academy_modules_v1',
  PROGRESS: 'poker_academy_user_progress_v1',
  LEARNING_STATE: 'poker_academy_learning_state_v1',
  SETTINGS: 'poker_academy_course_settings_v1',
  LANGUAGE: 'poker_academy_lang_pref',
};

// Default course settings
const DEFAULT_SETTINGS: CourseSettings = {
  beginnerSequential: false,
  advancedSequential: false,
};

// 1. MODULE MANAGEMENT (Admin & Learner)
export function getStoredModules(): ModuleData[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.MODULES);
    if (!raw) {
      localStorage.setItem(STORAGE_KEYS.MODULES, JSON.stringify(INITIAL_MODULES));
      return INITIAL_MODULES;
    }
    const parsed = JSON.parse(raw) as ModuleData[];
    // Ensure all 51 modules are present
    if (parsed.length < INITIAL_MODULES.length) {
      const mergedMap = new Map<string, ModuleData>();
      INITIAL_MODULES.forEach(m => mergedMap.set(m.id, m));
      parsed.forEach(m => mergedMap.set(m.id, m));
      const fullList = Array.from(mergedMap.values()).sort((a, b) => a.order - b.order);
      localStorage.setItem(STORAGE_KEYS.MODULES, JSON.stringify(fullList));
      return fullList;
    }
    return parsed;
  } catch (err) {
    console.error('Error reading modules from local storage:', err);
    return INITIAL_MODULES;
  }
}

export function saveStoredModules(modules: ModuleData[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.MODULES, JSON.stringify(modules));
  } catch (err) {
    console.error('Error saving modules to local storage:', err);
  }
}

export function getModuleById(id: string): ModuleData | undefined {
  const all = getStoredModules();
  return all.find((m) => m.id === id);
}

export function updateModuleBlocks(moduleId: string, blocks: ContentBlock[]): boolean {
  const all = getStoredModules();
  const index = all.findIndex((m) => m.id === moduleId);
  if (index === -1) return false;

  all[index] = {
    ...all[index],
    blocks: blocks.map((b, idx) => ({ ...b, order: idx + 1 })),
  };

  saveStoredModules(all);
  return true;
}

export function updateModuleMetadata(moduleId: string, updates: Partial<ModuleData>): boolean {
  const all = getStoredModules();
  const index = all.findIndex((m) => m.id === moduleId);
  if (index === -1) return false;

  all[index] = { ...all[index], ...updates };
  saveStoredModules(all);
  return true;
}

export function addCustomModule(newModule: ModuleData): void {
  const all = getStoredModules();
  all.push(newModule);
  saveStoredModules(all);
}

export function resetModulesToDefault(): void {
  localStorage.setItem(STORAGE_KEYS.MODULES, JSON.stringify(INITIAL_MODULES));
}

// 2. COURSE SETTINGS
export function getCourseSettings(): CourseSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.SETTINGS);
    return raw ? JSON.parse(raw) : DEFAULT_SETTINGS;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveCourseSettings(settings: CourseSettings): void {
  try {
    localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
  } catch (err) {
    console.error('Error saving settings:', err);
  }
}

// 3. USER PROGRESS TRACKING (Language-Independent via stable ID)
export async function getUserLearningState(userId: string): Promise<UserLearningState> {
  // Try Firestore if live
  if (db && userId && !userId.startsWith('demo-')) {
    const path = `userLearningStates/${userId}`;
    try {
      const snap = await getDoc(doc(db, 'userLearningStates', userId));
      if (snap.exists()) {
        return snap.data() as UserLearningState;
      }
    } catch (err) {
      console.warn('Firestore learning state read error, falling back to local storage:', err);
    }
  }

  // Local Storage Fallback
  try {
    const raw = localStorage.getItem(`${STORAGE_KEYS.LEARNING_STATE}_${userId}`);
    if (raw) return JSON.parse(raw);
  } catch (e) {
    console.warn('Error reading local learning state', e);
  }

  const defaultState: UserLearningState = {
    userId,
    completedModuleIds: [],
    inProgressModuleIds: [],
    streakDays: 3,
    bookmarkedModuleIds: [],
    updatedAt: new Date().toISOString(),
  };
  return defaultState;
}

export async function saveUserLearningState(state: UserLearningState): Promise<void> {
  const updatedState = { ...state, updatedAt: new Date().toISOString() };

  // Local storage save
  try {
    localStorage.setItem(`${STORAGE_KEYS.LEARNING_STATE}_${state.userId}`, JSON.stringify(updatedState));
  } catch (e) {
    console.warn('Failed to save learning state to localStorage', e);
  }

  // Firestore save
  if (db && state.userId && !state.userId.startsWith('demo-')) {
    const path = `userLearningStates/${state.userId}`;
    try {
      await setDoc(doc(db, 'userLearningStates', state.userId), updatedState, { merge: true });
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.WRITE, path);
      } catch {
        // Logged, non-blocking
      }
    }
  }
}

export async function recordModuleProgress(
  userId: string,
  courseId: CourseId,
  moduleId: string,
  status: ModuleStatus
): Promise<UserLearningState> {
  const currentState = await getUserLearningState(userId);

  const completedSet = new Set(currentState.completedModuleIds);
  const inProgressSet = new Set(currentState.inProgressModuleIds);

  if (status === 'completed') {
    completedSet.add(moduleId);
    inProgressSet.delete(moduleId);
  } else if (status === 'in_progress') {
    if (!completedSet.has(moduleId)) {
      inProgressSet.add(moduleId);
    }
  } else if (status === 'not_started') {
    completedSet.delete(moduleId);
    inProgressSet.delete(moduleId);
  }

  const newState: UserLearningState = {
    ...currentState,
    lastActiveCourse: courseId,
    lastActiveModuleId: moduleId,
    completedModuleIds: Array.from(completedSet),
    inProgressModuleIds: Array.from(inProgressSet),
    updatedAt: new Date().toISOString(),
  };

  await saveUserLearningState(newState);
  return newState;
}

export async function toggleBookmark(userId: string, moduleId: string): Promise<string[]> {
  const currentState = await getUserLearningState(userId);
  const bookmarkedSet = new Set(currentState.bookmarkedModuleIds || []);

  if (bookmarkedSet.has(moduleId)) {
    bookmarkedSet.delete(moduleId);
  } else {
    bookmarkedSet.add(moduleId);
  }

  const updatedBookmarks = Array.from(bookmarkedSet);
  const newState = {
    ...currentState,
    bookmarkedModuleIds: updatedBookmarks,
  };

  await saveUserLearningState(newState);
  return updatedBookmarks;
}
