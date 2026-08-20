import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  CourseId,
  ModuleData,
  CourseData,
  ModuleStatus,
  UserLearningState,
  CourseSettings,
  ContentBlock,
} from '../types';
import { COURSES } from '../data/courses';
import {
  getStoredModules,
  saveStoredModules,
  getUserLearningState,
  recordModuleProgress,
  toggleBookmark as storageToggleBookmark,
  getCourseSettings,
  saveCourseSettings,
} from '../services/storageService';
import { useAuth } from './AuthContext';

interface CourseContextType {
  courses: Record<string, CourseData>;
  modules: ModuleData[];
  learningState: UserLearningState | null;
  settings: CourseSettings;
  loading: boolean;
  getModulesByCourse: (courseId: CourseId) => ModuleData[];
  getModuleById: (moduleId: string) => ModuleData | undefined;
  getModuleStatus: (moduleId: string) => ModuleStatus;
  isModuleUnlocked: (moduleId: string) => boolean;
  markModuleStatus: (moduleId: string, status: ModuleStatus) => Promise<void>;
  toggleModuleBookmark: (moduleId: string) => Promise<void>;
  updateCourseSettings: (newSettings: CourseSettings) => void;
  updateModuleContentBlocks: (moduleId: string, blocks: ContentBlock[]) => void;
  addNewModule: (module: ModuleData) => void;
  updateModuleMeta: (moduleId: string, updates: Partial<ModuleData>) => void;
  getNextModule: (currentModuleId: string) => ModuleData | null;
  getPreviousModule: (currentModuleId: string) => ModuleData | null;
  getCourseProgressStats: (courseId: CourseId) => { completed: number; total: number; percentage: number };
  refreshData: () => void;
}

const CourseContext = createContext<CourseContextType | undefined>(undefined);

export const CourseProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [modules, setModules] = useState<ModuleData[]>(() => getStoredModules());
  const [settings, setSettings] = useState<CourseSettings>(() => getCourseSettings());
  const [learningState, setLearningState] = useState<UserLearningState | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  // Load user progress
  const loadUserProgress = useCallback(async () => {
    if (!user) {
      setLearningState(null);
      setLoading(false);
      return;
    }
    try {
      const state = await getUserLearningState(user.uid);
      setLearningState(state);
    } catch (e) {
      console.error('Failed to load learning state:', e);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadUserProgress();
  }, [loadUserProgress]);

  const refreshData = () => {
    setModules(getStoredModules());
    setSettings(getCourseSettings());
    loadUserProgress();
  };

  const getModulesByCourse = useCallback(
    (courseId: CourseId) => {
      return modules
        .filter((m) => m.courseId === courseId)
        .sort((a, b) => a.order - b.order);
    },
    [modules]
  );

  const getModuleById = useCallback(
    (moduleId: string) => {
      return modules.find((m) => m.id === moduleId);
    },
    [modules]
  );

  const getModuleStatus = useCallback(
    (moduleId: string): ModuleStatus => {
      if (!learningState) return 'not_started';
      if (learningState.completedModuleIds.includes(moduleId)) return 'completed';
      if (learningState.inProgressModuleIds.includes(moduleId)) return 'in_progress';
      return 'not_started';
    },
    [learningState]
  );

  const isModuleUnlocked = useCallback(
    (moduleId: string): boolean => {
      const mod = getModuleById(moduleId);
      if (!mod) return false;

      const isSequential =
        mod.courseId === 'beginner'
          ? settings.beginnerSequential
          : settings.advancedSequential;

      if (!isSequential) return true; // Free access
      if (mod.order === 1) return true; // First module always open

      // Check if previous module is completed
      const courseMods = getModulesByCourse(mod.courseId);
      const prevMod = courseMods.find((m) => m.order === mod.order - 1);
      if (!prevMod) return true;

      return learningState?.completedModuleIds.includes(prevMod.id) ?? false;
    },
    [getModuleById, settings, getModulesByCourse, learningState]
  );

  const markModuleStatus = async (moduleId: string, status: ModuleStatus) => {
    if (!user) return;
    const mod = getModuleById(moduleId);
    if (!mod) return;

    const updated = await recordModuleProgress(user.uid, mod.courseId, moduleId, status);
    setLearningState(updated);
  };

  const toggleModuleBookmark = async (moduleId: string) => {
    if (!user) return;
    const updatedBookmarks = await storageToggleBookmark(user.uid, moduleId);
    if (learningState) {
      setLearningState({ ...learningState, bookmarkedModuleIds: updatedBookmarks });
    }
  };

  const updateCourseSettings = (newSettings: CourseSettings) => {
    setSettings(newSettings);
    saveCourseSettings(newSettings);
  };

  const updateModuleContentBlocks = (moduleId: string, blocks: ContentBlock[]) => {
    const updated = modules.map((m) => {
      if (m.id === moduleId) {
        return {
          ...m,
          blocks: blocks.map((b, idx) => ({ ...b, order: idx + 1 })),
        };
      }
      return m;
    });
    setModules(updated);
    saveStoredModules(updated);
  };

  const updateModuleMeta = (moduleId: string, updates: Partial<ModuleData>) => {
    const updated = modules.map((m) => (m.id === moduleId ? { ...m, ...updates } : m));
    setModules(updated);
    saveStoredModules(updated);
  };

  const addNewModule = (newMod: ModuleData) => {
    const updated = [...modules, newMod];
    setModules(updated);
    saveStoredModules(updated);
  };

  const getNextModule = useCallback(
    (currentModuleId: string): ModuleData | null => {
      const current = getModuleById(currentModuleId);
      if (!current) return null;
      const courseMods = getModulesByCourse(current.courseId);
      const idx = courseMods.findIndex((m) => m.id === currentModuleId);
      if (idx !== -1 && idx < courseMods.length - 1) {
        return courseMods[idx + 1];
      }
      return null;
    },
    [getModuleById, getModulesByCourse]
  );

  const getPreviousModule = useCallback(
    (currentModuleId: string): ModuleData | null => {
      const current = getModuleById(currentModuleId);
      if (!current) return null;
      const courseMods = getModulesByCourse(current.courseId);
      const idx = courseMods.findIndex((m) => m.id === currentModuleId);
      if (idx > 0) {
        return courseMods[idx - 1];
      }
      return null;
    },
    [getModuleById, getModulesByCourse]
  );

  const getCourseProgressStats = useCallback(
    (courseId: CourseId) => {
      const courseMods = getModulesByCourse(courseId);
      const total = courseMods.length;
      if (total === 0) return { completed: 0, total: 0, percentage: 0 };

      const completedCount = courseMods.filter((m) =>
        learningState?.completedModuleIds.includes(m.id)
      ).length;

      const percentage = Math.round((completedCount / total) * 100);
      return { completed: completedCount, total, percentage };
    },
    [getModulesByCourse, learningState]
  );

  return (
    <CourseContext.Provider
      value={{
        courses: COURSES,
        modules,
        learningState,
        settings,
        loading,
        getModulesByCourse,
        getModuleById,
        getModuleStatus,
        isModuleUnlocked,
        markModuleStatus,
        toggleModuleBookmark,
        updateCourseSettings,
        updateModuleContentBlocks,
        addNewModule,
        updateModuleMeta,
        getNextModule,
        getPreviousModule,
        getCourseProgressStats,
        refreshData,
      }}
    >
      {children}
    </CourseContext.Provider>
  );
};

export const useCourse = () => {
  const context = useContext(CourseContext);
  if (!context) throw new Error('useCourse must be used within a CourseProvider');
  return context;
};
