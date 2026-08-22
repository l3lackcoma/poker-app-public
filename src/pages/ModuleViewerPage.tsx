import React, { useState, useEffect } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Bookmark,
  Menu,
  Clock,
  BookOpen,
  Share2,
  Sparkles,
  Award,
} from 'lucide-react';
import { useCourse } from '../context/CourseContext';
import { useLanguage } from '../context/LanguageContext';
import { ModuleSidebar } from '../components/module/ModuleSidebar';
import { ModuleRenderer } from '../components/module/ModuleRenderer';
import { renderPokerText } from '../components/module/PokerText';
import { ModuleData, ModuleStatus } from '../types';
import { getCurriculumGlobalModuleNumber } from '../content/model';
import { ContentRepositoryError } from '../services/courseReadRepository';

interface ModuleViewerPageProps {
  moduleId: string;
  onNavigate: (view: string, params?: Record<string, string>) => void;
  onSelectModule: (moduleId: string) => void;
}

export const ModuleViewerPage: React.FC<ModuleViewerPageProps> = ({
  moduleId,
  onNavigate,
  onSelectModule,
}) => {
  const {
    getModuleById,
    loadModule,
    getModuleStatus,
    markModuleStatus,
    toggleModuleBookmark,
    getNextModule,
    getPreviousModule,
    courses,
    learningState,
  } = useCourse();
  const { t } = useLanguage();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [moduleData, setModuleData] = useState<ModuleData | null>(null);
  const [moduleLoading, setModuleLoading] = useState(true);
  const [moduleError, setModuleError] = useState<string | null>(null);

  const moduleSummary = getModuleById(moduleId);

  // Lesson blocks are loaded only for the stable module ID and selected language.
  useEffect(() => {
    let cancelled = false;
    setModuleData(null);
    setModuleError(null);
    setModuleLoading(true);

    loadModule(moduleId)
      .then((loaded) => {
        if (cancelled) return;
        setModuleData(loaded);
        if (!loaded) setModuleError('The requested poker lesson does not exist.');
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        if (error instanceof ContentRepositoryError && error.code === 'missing-language') {
          setModuleError('This lesson is not available in the selected language.');
        } else if (
          error instanceof ContentRepositoryError &&
          error.code === 'invalid-content'
        ) {
          setModuleError('The lesson content failed validation and could not be displayed safely.');
        } else {
          setModuleError('The lesson could not be loaded. Please try again.');
        }
      })
      .finally(() => {
        if (!cancelled) setModuleLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [loadModule, moduleId]);

  // Auto record module as "in_progress" and update lastVisitedAt upon opening
  useEffect(() => {
    if (moduleData) {
      markModuleStatus(moduleId, 'in_progress');
    }
  }, [moduleId, moduleData?.id, moduleSummary?.id]);

  // Scroll to top on module change
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [moduleId]);

  if (moduleLoading) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center text-sm text-slate-400">
        Loading lesson…
      </div>
    );
  }

  if (!moduleData) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center">
        <h2 className="text-xl font-bold text-white">Lesson Unavailable</h2>
        <p className="mt-2 text-sm text-slate-400">
          {moduleError ?? 'The requested poker lesson does not exist.'}
        </p>
        <button
          onClick={() => onNavigate('dashboard')}
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-500"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Dashboard
        </button>
      </div>
    );
  }

  const course = courses[moduleData.courseId];
  const status = getModuleStatus(moduleId);
  const isCompleted = status === 'completed';
  const isBookmarked = learningState?.bookmarkedModuleIds?.includes(moduleId) ?? false;

  const nextMod = getNextModule(moduleSummary?.id ?? moduleId);
  const prevMod = getPreviousModule(moduleSummary?.id ?? moduleId);

  const handleToggleComplete = async () => {
    const newStatus: ModuleStatus = isCompleted ? 'in_progress' : 'completed';
    try {
      await markModuleStatus(moduleId, newStatus);
      if (newStatus === 'completed') {
        setToastMessage('🎉 Module Completed! Great job studying this concept.');
        setTimeout(() => setToastMessage(null), 4000);
      }
    } catch (err) {
      console.error('Failed to update module progress:', err);
      setToastMessage('⚠️ Unable to save progress to server. Please check your connection and retry.');
      setTimeout(() => setToastMessage(null), 5000);
    }
  };

  const handleInteractiveExampleDone = async (exampleId: string, score?: number) => {
    // Automatically register completion when interactive scenario is successfully cleared
    try {
      await markModuleStatus(moduleId, 'completed');
      setToastMessage(`🎯 Interactive simulation completed with accuracy score: ${score || 100}%!`);
      setTimeout(() => setToastMessage(null), 5000);
    } catch (err) {
      console.error('Failed to mark module completed on simulation finish:', err);
      setToastMessage('⚠️ Simulation cleared, but progress could not be saved to server.');
      setTimeout(() => setToastMessage(null), 5000);
    }
  };

  return (
    <div className="flex min-h-[calc(100vh-4rem)] bg-[#0B0E14]">
      {/* Sidebar navigation */}
      <ModuleSidebar
        currentModuleId={moduleId}
        courseId={moduleData.courseId}
        onSelectModule={onSelectModule}
        onBackToCourse={() => onNavigate('course', { courseId: moduleData.courseId })}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        
        {/* Top Sticky Lesson Bar */}
        <div className="sticky top-16 z-30 flex items-center justify-between border-b border-slate-800 bg-[#161B22] px-4 py-3 sm:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden flex h-8 w-8 items-center justify-center rounded-lg border border-slate-800 bg-[#0D1117] text-slate-300"
            >
              <Menu className="h-4 w-4" />
            </button>

            <div className="min-w-0">
              <div className="flex items-center gap-2 text-[11px] text-slate-400 font-medium uppercase tracking-wider">
                <span className="text-emerald-400 font-semibold">{course?.title ? renderPokerText(course.title, `${course?.id ?? 'course'}-breadcrumb`) : null}</span>
                <span>•</span>
                <span>Lesson {String(getCurriculumGlobalModuleNumber(moduleData.courseId, moduleData.moduleNumber)).padStart(2, '0')} of 95</span>
              </div>
              <h1 className="text-sm sm:text-base font-bold text-white truncate max-w-xl">
                {renderPokerText(moduleData.title, `${moduleData.id}-viewer-title`)}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => toggleModuleBookmark(moduleId)}
              className={`p-2 rounded-lg border transition-colors ${
                isBookmarked
                  ? 'border-amber-500/40 bg-amber-500/10 text-amber-400'
                  : 'border-slate-800 text-slate-400 hover:text-white hover:bg-slate-800'
              }`}
              title={isBookmarked ? 'Bookmarked' : 'Bookmark lesson'}
            >
              <Bookmark className="h-4 w-4" />
            </button>

            <button
              onClick={handleToggleComplete}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-all border ${
                isCompleted
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20'
                  : 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700 hover:text-white'
              }`}
            >
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
              <span className="hidden sm:inline">
                {isCompleted ? t.moduleViewer.completed : t.moduleViewer.markComplete}
              </span>
            </button>
          </div>
        </div>

        {/* Toast Alert */}
        {toastMessage && (
          <div className="mx-4 sm:mx-8 mt-4 rounded-xl border border-emerald-500/40 bg-emerald-950/60 p-4 text-xs font-semibold text-emerald-300 shadow-xl flex items-center justify-between animate-fade-in">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-emerald-400" />
              <span>{toastMessage}</span>
            </div>
            {nextMod && (
              <button
                onClick={() => onSelectModule(nextMod.id)}
                className="rounded bg-emerald-500 px-2.5 py-1 text-[11px] font-bold text-slate-900 hover:bg-emerald-400"
              >
                Next Lesson &rarr;
              </button>
            )}
          </div>
        )}

        {/* Lesson Reading Container */}
        <main className="flex-1 px-4 py-8 sm:px-8 lg:px-12 max-w-4xl mx-auto w-full">
          
          {/* Lesson Header Card */}
          <div className="mb-8 border-b border-slate-800 pb-6">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-400 mb-2">
              <span className="rounded bg-slate-800/80 px-2 py-0.5 text-slate-300 font-mono text-[11px]">
                Lesson #{getCurriculumGlobalModuleNumber(moduleData.courseId, moduleData.moduleNumber)}
              </span>
              <span className="flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" /> {moduleData.estimatedMinutes} {t.courseOverview.minutes}
              </span>
              <span>•</span>
              <span className="capitalize text-slate-400">{moduleData.difficulty}</span>
            </div>

            <h1 className="text-2xl sm:text-4xl font-extrabold text-white tracking-tight">
              {renderPokerText(moduleData.title, `${moduleData.id}-mobile-title`)}
            </h1>
            <p className="mt-3 text-base sm:text-lg text-slate-300 font-normal leading-relaxed">
              {renderPokerText(moduleData.description, `${moduleData.id}-viewer-description`)}
            </p>
          </div>

          {/* Render All Dynamic Content Blocks */}
          <ModuleRenderer
            module={moduleData}
            onExampleCompleted={handleInteractiveExampleDone}
          />

          {/* Module Navigation Footer */}
          <div className="mt-14 border-t border-slate-800 pt-8 flex flex-col sm:flex-row items-center justify-between gap-4">
            {prevMod ? (
              <button
                onClick={() => onSelectModule(prevMod.id)}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl border border-slate-800 bg-[#161B22] px-4 py-3 text-xs font-bold text-slate-200 hover:border-slate-700 hover:bg-slate-800 transition-colors"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>
                  {t.moduleViewer.previous}: #{getCurriculumGlobalModuleNumber(prevMod.courseId, prevMod.moduleNumber)} {renderPokerText(prevMod.title, `${prevMod.id}-previous-title`)}
                </span>
              </button>
            ) : (
              <div />
            )}

            <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
              <button
                onClick={handleToggleComplete}
                className={`w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-xs font-bold transition-all ${
                  isCompleted
                    ? 'bg-emerald-500/10 border border-emerald-500/40 text-emerald-400'
                    : 'bg-emerald-500 text-slate-900 hover:bg-emerald-400 shadow-lg shadow-emerald-500/20'
                }`}
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>{isCompleted ? 'Completed ✓' : t.moduleViewer.markComplete}</span>
              </button>

              {nextMod && (
                <button
                  onClick={() => onSelectModule(nextMod.id)}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-slate-800 border border-slate-700 px-5 py-3 text-xs font-bold text-white hover:bg-slate-700 transition-colors"
                >
                  <span>
                    {t.moduleViewer.next}: #{getCurriculumGlobalModuleNumber(nextMod.courseId, nextMod.moduleNumber)}
                  </span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
};
