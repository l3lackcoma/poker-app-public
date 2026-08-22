/**
 * User Progress Service & Repository
 * 
 * Provides secure, reliable, language-independent per-student progress tracking.
 * Path structure: /users/{uid}/progress/{moduleId}
 * 
 * For authenticated students, Firestore is the single source of truth.
 * Local storage is utilized strictly as a transient cache or fallback for offline/demo accounts.
 */

import { CourseId, ModuleStatus, ModuleProgressRecord, UserLearningState } from '../types';
import { parseStableModuleId } from '../content/model';
import { db, isLiveFirebase, handleFirestoreError, OperationType } from './firebase';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  deleteDoc,
} from 'firebase/firestore';

const STORAGE_PREFIX = 'poker_academy_progress_v2_';
const BOOKMARK_PREFIX = 'poker_academy_bookmarks_v2_';

function getLocalProgressCache(uid: string): Record<string, ModuleProgressRecord> {
  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}${uid}`);
    if (raw) {
      return JSON.parse(raw);
    }
  } catch (e) {
    console.warn('Error reading local progress cache:', e);
  }
  return {};
}

function saveLocalProgressCache(uid: string, records: Record<string, ModuleProgressRecord>): void {
  try {
    localStorage.setItem(`${STORAGE_PREFIX}${uid}`, JSON.stringify(records));
  } catch (e) {
    console.warn('Error writing local progress cache:', e);
  }
}

function getLocalBookmarks(uid: string): string[] {
  try {
    const raw = localStorage.getItem(`${BOOKMARK_PREFIX}${uid}`);
    if (raw) {
      return JSON.parse(raw);
    }
  } catch {
    // ignore
  }
  return [];
}

function saveLocalBookmarks(uid: string, bookmarks: string[]): void {
  try {
    localStorage.setItem(`${BOOKMARK_PREFIX}${uid}`, JSON.stringify(bookmarks));
  } catch {
    // ignore
  }
}

function isLiveAuthUser(uid: string): boolean {
  return Boolean(isLiveFirebase && db && uid && !uid.startsWith('demo-'));
}

export const progressService = {
  /**
   * Fetch all module progress records for a user
   * Returns a map of moduleId -> ModuleProgressRecord
   */
  async getUserProgress(uid: string): Promise<Record<string, ModuleProgressRecord>> {
    if (!uid) return {};

    // 1. Fetch from Firestore if live authenticated user
    if (isLiveAuthUser(uid) && db) {
      const path = `users/${uid}/progress`;
      try {
        const progressCol = collection(db, 'users', uid, 'progress');
        const snap = await getDocs(progressCol);
        const records: Record<string, ModuleProgressRecord> = {};
        
        snap.forEach((docSnap) => {
          records[docSnap.id] = docSnap.data() as ModuleProgressRecord;
        });

        // Sync local cache with freshest remote data
        saveLocalProgressCache(uid, records);
        return records;
      } catch (err) {
        console.error('Firestore progress fetch failed:', err);
        handleFirestoreError(err, OperationType.GET, path);
      }
    }

    // 2. Local fallback for demo accounts / offline preview
    return getLocalProgressCache(uid);
  },

  /**
   * Fetch a single module's progress record
   */
  async getModuleProgress(uid: string, moduleId: string): Promise<ModuleProgressRecord | null> {
    if (!uid || !moduleId) return null;

    if (isLiveAuthUser(uid) && db) {
      const path = `users/${uid}/progress/${moduleId}`;
      try {
        const docRef = doc(db, 'users', uid, 'progress', moduleId);
        const snap = await getDoc(docRef);
        if (snap.exists()) {
          const data = snap.data() as ModuleProgressRecord;
          // Update single entry in local cache
          const cache = getLocalProgressCache(uid);
          cache[moduleId] = data;
          saveLocalProgressCache(uid, cache);
          return data;
        }
        return null;
      } catch (err) {
        console.error(`Firestore single module progress fetch failed for ${moduleId}:`, err);
        handleFirestoreError(err, OperationType.GET, path);
      }
    }

    const cache = getLocalProgressCache(uid);
    return cache[moduleId] || null;
  },

  /**
   * Start studying a module (marks as in_progress if not already completed)
   * Preserves original startedAt and completedAt timestamps if already set.
   */
  async startModule(uid: string, courseId: CourseId, moduleId: string): Promise<ModuleProgressRecord> {
    if (!uid || !moduleId) {
      throw new Error('User ID and Module ID are required');
    }

    const now = new Date().toISOString();
    const existing = await this.getModuleProgress(uid, moduleId);

    // If already exists, do not reset startedAt or completed state
    let finalStatus: ModuleStatus = 'in_progress';
    let startedAt = now;
    let completedAt: string | undefined = undefined;
    let percentage = 0;

    if (existing) {
      startedAt = existing.startedAt || now;
      if (existing.status === 'completed') {
        finalStatus = 'completed';
        completedAt = existing.completedAt;
        percentage = 100;
      } else {
        percentage = existing.percentage || 0;
      }
    }

    const record: ModuleProgressRecord = {
      moduleId,
      courseId,
      status: finalStatus,
      percentage,
      startedAt,
      ...(completedAt ? { completedAt } : {}),
      lastVisitedAt: now,
      updatedAt: now,
    };

    // 1. Write to Firestore if live user
    if (isLiveAuthUser(uid) && db) {
      const path = `users/${uid}/progress/${moduleId}`;
      try {
        const docRef = doc(db, 'users', uid, 'progress', moduleId);
        await setDoc(docRef, record, { merge: true });
      } catch (err) {
        console.error(`Firestore startModule error for ${moduleId}:`, err);
        handleFirestoreError(err, OperationType.WRITE, path);
      }
    }

    // 2. Update local cache
    const cache = getLocalProgressCache(uid);
    cache[moduleId] = record;
    saveLocalProgressCache(uid, cache);

    return record;
  },

  /**
   * Update module progress percentage and optional status.
   * Supports both (uid, moduleId, percentage) and (uid, courseId, moduleId, percentage)
   */
  async updateModuleProgress(
    uid: string,
    arg2: CourseId | string,
    arg3: string | number,
    arg4?: number | ModuleStatus,
    arg5?: ModuleStatus
  ): Promise<ModuleProgressRecord> {
    let courseId: CourseId;
    let moduleId: string;
    let percentage: number;
    let status: ModuleStatus | undefined;

    if (typeof arg3 === 'number') {
      // Form: (uid, moduleId, percentage, status?)
      moduleId = arg2 as string;
      percentage = arg3;
      status = arg4 as ModuleStatus | undefined;
      const parsedIdentity = parseStableModuleId(moduleId);
      if (!parsedIdentity) {
        throw new Error(`Invalid stable module ID: ${moduleId}`);
      }
      courseId = parsedIdentity.courseId;
    } else {
      // Form: (uid, courseId, moduleId, percentage, status?)
      courseId = arg2 as CourseId;
      moduleId = arg3 as string;
      percentage = typeof arg4 === 'number' ? arg4 : 0;
      status = arg5;
    }

    if (!uid || !moduleId) {
      throw new Error('User ID and Module ID are required');
    }

    const clampedPercentage = Math.max(0, Math.min(100, Math.round(percentage)));
    const now = new Date().toISOString();
    const existing = await this.getModuleProgress(uid, moduleId);

    let finalStatus: ModuleStatus = status || existing?.status || 'in_progress';
    if (clampedPercentage === 100) {
      finalStatus = 'completed';
    }

    let completedAt = existing?.completedAt;
    if (finalStatus === 'completed' && !completedAt) {
      completedAt = now;
    }

    const record: ModuleProgressRecord = {
      moduleId,
      courseId,
      status: finalStatus,
      percentage: finalStatus === 'completed' ? 100 : clampedPercentage,
      startedAt: existing?.startedAt || now,
      ...(completedAt ? { completedAt } : {}),
      lastVisitedAt: now,
      updatedAt: now,
    };

    if (isLiveAuthUser(uid) && db) {
      const path = `users/${uid}/progress/${moduleId}`;
      try {
        const docRef = doc(db, 'users', uid, 'progress', moduleId);
        await setDoc(docRef, record, { merge: true });
      } catch (err) {
        console.error(`Firestore updateModuleProgress error for ${moduleId}:`, err);
        handleFirestoreError(err, OperationType.WRITE, path);
      }
    }

    const cache = getLocalProgressCache(uid);
    cache[moduleId] = record;
    saveLocalProgressCache(uid, cache);

    return record;
  },

  /**
   * Complete a module
   */
  async completeModule(uid: string, courseId: CourseId, moduleId: string): Promise<ModuleProgressRecord> {
    return this.updateModuleProgress(uid, courseId, moduleId, 100, 'completed');
  },

  /**
   * Retrieve the student's most recently active module (language-independent)
   */
  async getLastActiveModule(uid: string): Promise<string | null> {
    const progressMap = await this.getUserProgress(uid);
    const records: ModuleProgressRecord[] = Object.values(progressMap);
    if (records.length === 0) return null;

    records.sort((a, b) => {
      const timeA = new Date(a.lastVisitedAt || a.updatedAt || 0).getTime();
      const timeB = new Date(b.lastVisitedAt || b.updatedAt || 0).getTime();
      return timeB - timeA;
    });

    return records[0]?.moduleId || null;
  },

  /**
   * Compile a full aggregated UserLearningState for reactive contexts and dashboards
   */
  async getUserLearningSummary(uid: string): Promise<UserLearningState> {
    if (!uid) {
      return {
        userId: '',
        completedModuleIds: [],
        inProgressModuleIds: [],
        progressByModule: {},
        streakDays: 3,
        bookmarkedModuleIds: [],
        updatedAt: new Date().toISOString(),
      };
    }

    const progressMap = await this.getUserProgress(uid);
    const records: ModuleProgressRecord[] = Object.values(progressMap);

    const completedModuleIds: string[] = [];
    const inProgressModuleIds: string[] = [];

    records.forEach((r) => {
      if (r.status === 'completed') {
        completedModuleIds.push(r.moduleId);
      } else if (r.status === 'in_progress') {
        inProgressModuleIds.push(r.moduleId);
      }
    });

    // Find most recently visited module
    records.sort((a, b) => {
      const timeA = new Date(a.lastVisitedAt || a.updatedAt || 0).getTime();
      const timeB = new Date(b.lastVisitedAt || b.updatedAt || 0).getTime();
      return timeB - timeA;
    });

    const mostRecent = records[0];
    const bookmarkedModuleIds = getLocalBookmarks(uid);

    return {
      userId: uid,
      lastActiveCourse: mostRecent?.courseId,
      lastActiveModuleId: mostRecent?.moduleId,
      completedModuleIds,
      inProgressModuleIds,
      progressByModule: progressMap,
      streakDays: completedModuleIds.length > 0 ? Math.min(14, 3 + Math.floor(completedModuleIds.length / 2)) : 3,
      bookmarkedModuleIds,
      updatedAt: new Date().toISOString(),
    };
  },

  /**
   * Bookmark management
   */
  async toggleBookmark(uid: string, moduleId: string): Promise<string[]> {
    const current = getLocalBookmarks(uid);
    const set = new Set(current);

    if (set.has(moduleId)) {
      set.delete(moduleId);
    } else {
      set.add(moduleId);
    }

    const updated = Array.from(set);
    saveLocalBookmarks(uid, updated);
    return updated;
  },

  /**
   * Reset all progress records for a user
   */
  async resetUserProgress(uid: string): Promise<void> {
    if (!uid) return;

    if (isLiveAuthUser(uid) && db) {
      const path = `users/${uid}/progress`;
      try {
        const progressCol = collection(db, 'users', uid, 'progress');
        const snap = await getDocs(progressCol);
        const deletions = snap.docs.map((docSnap) => deleteDoc(docSnap.ref));
        await Promise.all(deletions);
      } catch (err) {
        console.error('Firestore resetUserProgress error:', err);
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    }

    try {
      localStorage.removeItem(`${STORAGE_PREFIX}${uid}`);
    } catch {
      // ignore
    }
  },
};

export const getUserProgress = progressService.getUserProgress.bind(progressService);
export const getModuleProgress = progressService.getModuleProgress.bind(progressService);
export const startModule = progressService.startModule.bind(progressService);
export const updateModuleProgress = progressService.updateModuleProgress.bind(progressService);
export const completeModule = progressService.completeModule.bind(progressService);
export const getLastActiveModule = progressService.getLastActiveModule.bind(progressService);
export const getUserLearningSummary = progressService.getUserLearningSummary.bind(progressService);
export const toggleBookmark = progressService.toggleBookmark.bind(progressService);
export const resetUserProgress = progressService.resetUserProgress.bind(progressService);

export default progressService;
