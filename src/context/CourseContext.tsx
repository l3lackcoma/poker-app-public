import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import {
  CourseId,
  ModuleData,
  CourseData,
  ModuleStatus,
  UserLearningState,
  CourseSettings,
  ContentBlock,
  ModuleSummary,
} from '../types';
import { courseRepository } from '../services/courseRepository';
import { SEED_COURSES } from '../data/seed/courses';
import { progressService } from '../services/progressService';
import { useAuth } from './AuthContext';
import { useLanguage } from './LanguageContext';

interface CourseContextType {
  courses: Partial<Record<CourseId, CourseData>>;
  modules: ModuleSummary[];
  learningState: UserLearningState | null;
  settings: CourseSettings;
  loading: boolean;
  getModulesByCourse: (courseId: CourseId) => ModuleSummary[];
  getModuleById: (moduleId: string) => ModuleSummary | undefined;
  loadModule: (moduleId: string) => Promise<ModuleData | null>;
  getModuleStatus: (moduleId: string) => ModuleStatus;
  isModuleUnlocked: (moduleId: string) => boolean;
  markModuleStatus: (moduleId: string, status: ModuleStatus) => Promise<void>;
  toggleModuleBookmark: (moduleId: string) => Promise<void>;
  updateCourseSettings: (newSettings: CourseSettings) => Promise<void>;
  updateModuleContentBlocks: (moduleId: string, blocks: ContentBlock[]) => Promise<void>;
  addNewModule: (module: ModuleData) => Promise<void>;
  updateModuleMeta: (moduleId: string, updates: Partial<ModuleData>) => Promise<void>;
  getNextModule: (currentModuleId: string) => ModuleSummary | null;
  getPreviousModule: (currentModuleId: string) => ModuleSummary | null;
  getCourseProgressStats: (courseId: CourseId) => { completed: number; total: number; percentage: number };
  refreshData: () => Promise<void>;
}

const CourseContext = createContext<CourseContextType | undefined>(undefined);

export const CourseProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, isAdmin, isAuthenticated, loading: authLoading } = useAuth();
  const { language } = useLanguage();
  // High-level course cards are marketing data. Lesson documents start empty and
  // are loaded only after Firebase authentication has resolved successfully.
  const [courses, setCourses] = useState<Partial<Record<CourseId, CourseData>>>(() => SEED_COURSES);
  const [modules, setModules] = useState<ModuleSummary[]>([]);
  const [settings, setSettings] = useState<CourseSettings>({
    beginnerSequential: false,
    advancedSequential: false,
  });
  const [learningState, setLearningState] = useState<UserLearningState | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const curriculumRequestId = useRef(0);

  // Load course catalog & modules via CourseRepository (admins can view drafts)
  const loadCurriculum = useCallback(async () => {
    const requestId = ++curriculumRequestId.current;
    if (authLoading) return;
    if (!isAuthenticated) {
      setCourses(SEED_COURSES);
      setModules([]);
      setSettings({
        beginnerSequential: false,
        advancedSequential: false,
      });
      return;
    }

    try {
      setCourses({});
      setModules([]);
      const [fetchedCourses, beginnerModules, advancedModules, fetchedSettings] = await Promise.all([
        courseRepository.getCourses(language, { includeDrafts: isAdmin }),
        courseRepository.getModules('beginner', language, { includeDrafts: isAdmin }),
        courseRepository.getModules('advanced', language, { includeDrafts: isAdmin }),
        courseRepository.getCourseSettings(),
      ]);
      // Ignore a response from an earlier identity/claim after logout or role change.
      if (requestId !== curriculumRequestId.current) return;
      setCourses(fetchedCourses);
      setModules([...beginnerModules, ...advancedModules]);
      setSettings(fetchedSettings);
    } catch (err) {
      console.warn('Error loading curriculum from repository:', err);
      if (requestId !== curriculumRequestId.current) return;
      // Never replace a failed live Firestore read with demo lesson metadata.
      setCourses({});
      setModules([]);
    }
  }, [authLoading, isAdmin, isAuthenticated, language]);

  // Load user progress
  const loadUserProgress = useCallback(async () => {
    if (!user) {
      setLearningState(null);
      setLoading(false);
      return;
    }
    try {
      const state = await progressService.getUserLearningSummary(user.uid);
      setLearningState(state);
    } catch (e) {
      console.error('Failed to load learning state:', e);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadCurriculum();
  }, [loadCurriculum]);

  useEffect(() => {
    loadUserProgress();
  }, [loadUserProgress]);

  const refreshData = async () => {
    await Promise.all([loadCurriculum(), loadUserProgress()]);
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

  const loadModule = useCallback(
    async (moduleId: string): Promise<ModuleData | null> => {
      return courseRepository.getModule(moduleId, language, {
        includeDrafts: isAdmin,
      });
    },
    [isAdmin, language]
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

    if (status === 'completed') {
      await progressService.completeModule(user.uid, mod.courseId, moduleId);
    } else if (status === 'in_progress') {
      await progressService.startModule(user.uid, mod.courseId, moduleId);
    } else {
      await progressService.updateModuleProgress(user.uid, mod.courseId, moduleId, 0, 'not_started');
    }

    const updated = await progressService.getUserLearningSummary(user.uid);
    setLearningState(updated);
  };

  const toggleModuleBookmark = async (moduleId: string) => {
    if (!user) return;
    const updatedBookmarks = await progressService.toggleBookmark(user.uid, moduleId);
    if (learningState) {
      setLearningState({ ...learningState, bookmarkedModuleIds: updatedBookmarks });
    }
  };

  const updateCourseSettings = async (newSettings: CourseSettings) => {
    // 1. Await persistence first (Firestore is source of truth)
    await courseRepository.saveCourseSettings(newSettings);
    // 2. Only after confirmed success, update canonical React state
    setSettings(newSettings);
  };

  const updateModuleContentBlocks = async (moduleId: string, blocks: ContentBlock[]) => {
    const target = await loadModule(moduleId);
    if (!target) {
      throw new Error(`Module with ID ${moduleId} not found`);
    }
    const updatedModule: ModuleData = {
      ...target,
      blocks: blocks.map((b, idx) => ({ ...b, order: idx + 1 })),
    };

    // 1. Await persistence first (Firestore is source of truth)
    await courseRepository.saveModule(updatedModule);

    // 2. Only after confirmed success, update canonical React state
  };

  const updateModuleMeta = async (moduleId: string, updates: Partial<ModuleData>) => {
    const target = await loadModule(moduleId);
    if (!target) {
      throw new Error(`Module with ID ${moduleId} not found`);
    }
    const isPub =
      updates.published !== undefined
        ? updates.published
        : updates.isPublished !== undefined
        ? updates.isPublished
        : target.published ?? target.isPublished ?? true;

    const updatedModule: ModuleData = {
      ...target,
      ...updates,
      published: isPub,
      isPublished: isPub,
    };

    // 1. Await persistence first (Firestore is source of truth)
    await courseRepository.saveModule(updatedModule);

    // 2. Only after confirmed success, update canonical React state
    setModules((current) =>
      current.map((summary) =>
        summary.id === moduleId
          ? {
              ...summary,
              title: updatedModule.title,
              description: updatedModule.description,
              estimatedMinutes: updatedModule.estimatedMinutes,
              difficulty:
                updatedModule.difficulty === 'intermediate' ||
                updatedModule.difficulty === 'advanced'
                  ? updatedModule.difficulty
                  : 'beginner',
              published: updatedModule.published === true,
              isPublished: updatedModule.published === true,
            }
          : summary
      )
    );
  };

  const addNewModule = async (newMod: ModuleData) => {
    // 1. Await persistence first (Firestore is source of truth)
    await courseRepository.saveModule(newMod);

    // 2. Only after confirmed success, update canonical React state
    setModules((current) => [
      ...current,
      {
        id: newMod.id,
        courseId: newMod.courseId,
        moduleNumber: newMod.moduleNumber,
        order: newMod.order,
        estimatedMinutes: newMod.estimatedMinutes,
        difficulty:
          newMod.difficulty === 'intermediate' || newMod.difficulty === 'advanced'
            ? newMod.difficulty
            : 'beginner',
        access: newMod.access ?? 'authenticated',
        language,
        title: newMod.title,
        description: newMod.description,
        slug: newMod.slug ?? newMod.id,
        publishedRevisionId: null,
        published: newMod.published === true,
        isPublished: newMod.published === true,
        hasInteractive: newMod.blocks.some((block) => block.type === 'interactive-example'),
        translationStatus: newMod.published === true ? 'published' : 'missing',
      },
    ]);
  };

  const getNextModule = useCallback(
    (currentModuleId: string): ModuleSummary | null => {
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
    (currentModuleId: string): ModuleSummary | null => {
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
      const expectedTotal = courseId === 'beginner' ? 18 : 33;
      const total = courseMods.length > 0 ? courseMods.length : expectedTotal;

      const completedCount = courseMods.filter((m) =>
        learningState?.completedModuleIds?.includes(m.id)
      ).length;

      const percentage = Math.round((completedCount / (total || 1)) * 100);
      return { completed: completedCount, total, percentage };
    },
    [getModulesByCourse, learningState]
  );

  return (
    <CourseContext.Provider
      value={{
        courses,
        modules,
        learningState,
        settings,
        loading,
        getModulesByCourse,
        getModuleById,
        loadModule,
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
