import {
  ModuleData,
  CourseId,
  ModuleStatus,
  UserLearningState,
  CourseSettings,
  ContentBlock,
} from '../types';
import { ALL_SEED_MODULES as INITIAL_MODULES } from 'curriculum-seed-modules';
import { progressService } from './progressService';

const STORAGE_KEYS = {
  MODULES: 'poker_academy_modules_v1',
  SETTINGS: 'poker_academy_course_settings_v1',
  LANGUAGE: 'poker_academy_lang_pref',
};

// Default course settings
const DEFAULT_SETTINGS: CourseSettings = {
  beginnerSequential: false,
  advancedSequential: false,
};

// 1. MODULE MANAGEMENT (Admin & Learner offline fallback)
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

// 3. USER PROGRESS (Delegates to unified progressService)
export async function getUserLearningState(userId: string): Promise<UserLearningState> {
  return progressService.getUserLearningSummary(userId);
}

export async function recordModuleProgress(
  userId: string,
  courseId: CourseId,
  moduleId: string,
  status: ModuleStatus
): Promise<UserLearningState> {
  if (status === 'completed') {
    await progressService.completeModule(userId, courseId, moduleId);
  } else if (status === 'in_progress') {
    await progressService.startModule(userId, courseId, moduleId);
  } else {
    await progressService.updateModuleProgress(userId, courseId, moduleId, 0, 'not_started');
  }
  return progressService.getUserLearningSummary(userId);
}

export async function toggleBookmark(userId: string, moduleId: string): Promise<string[]> {
  return progressService.toggleBookmark(userId, moduleId);
}
