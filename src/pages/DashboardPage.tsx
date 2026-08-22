import React, { useState } from 'react';
import {
  Flame,
  ArrowRight,
  Bookmark,
  CheckCircle2,
  Clock,
  Play,
  Search,
} from 'lucide-react';
import { useCourse } from '../context/CourseContext';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { CourseCard } from '../components/course/CourseCard';
import type { CourseId, ModuleSummary } from '../types';
import { COURSE_IDS, getCurriculumGlobalModuleNumber } from '../content/model';
import { renderPokerText } from '../components/module/PokerText';

interface DashboardPageProps {
  onNavigate: (view: string, params?: Record<string, string>) => void;
  onOpenAuth: () => void;
}

type DashboardTab = 'all' | CourseId | 'bookmarked';

const COURSE_LABELS: Record<CourseId, string> = {
  beginner: 'Beginner',
  advanced: 'Advanced',
  tournament: 'Tournament',
  cash: 'Cash',
  live: 'Live',
};

const COURSE_COUNTS: Record<CourseId, number> = {
  beginner: 30,
  advanced: 40,
  tournament: 10,
  cash: 8,
  live: 7,
};

export const DashboardPage: React.FC<DashboardPageProps> = ({ onNavigate }) => {
  const {
    courses,
    modules,
    learningState,
    getCourseProgressStats,
    getModuleById,
    getModuleStatus,
    isModuleUnlocked,
  } = useCourse();
  const { user } = useAuth();
  const { t } = useLanguage();

  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<DashboardTab>('all');

  const courseStats = Object.fromEntries(
    COURSE_IDS.map((courseId) => [courseId, getCourseProgressStats(courseId)])
  ) as Record<CourseId, ReturnType<typeof getCourseProgressStats>>;
  const totalCompleted = COURSE_IDS.reduce((sum, courseId) => sum + courseStats[courseId].completed, 0);
  const totalModules = COURSE_IDS.reduce((sum, courseId) => sum + courseStats[courseId].total, 0);
  const totalPercentage = Math.round((totalCompleted / (totalModules || 1)) * 100);

  let continueModule: ModuleSummary | null = null;
  if (learningState?.lastActiveModuleId) {
    continueModule = getModuleById(learningState.lastActiveModuleId) || null;
  }
  if (!continueModule) {
    continueModule =
      modules.find(
        (module) =>
          module.courseId === 'beginner' &&
          !learningState?.completedModuleIds.includes(module.id)
      ) || modules[0] || null;
  }

  const filteredModules = modules.filter((module) => {
    if (COURSE_IDS.includes(activeTab as CourseId) && module.courseId !== activeTab) return false;
    if (
      activeTab === 'bookmarked' &&
      !learningState?.bookmarkedModuleIds?.includes(module.id)
    ) return false;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const globalNumber = getCurriculumGlobalModuleNumber(module.courseId, module.moduleNumber);
      return (
        module.title.toLowerCase().includes(q) ||
        module.description.toLowerCase().includes(q) ||
        `module ${globalNumber}`.includes(q)
      );
    }
    return true;
  });

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-8">
      <div className="rounded-2xl border border-slate-800 bg-gradient-to-r from-slate-900 via-slate-900 to-emerald-950/30 p-6 sm:p-8">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                Student Dashboard
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 px-2.5 py-0.5 text-xs font-semibold text-amber-400 border border-amber-500/30">
                <Flame className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                {learningState?.streakDays || 3} Day Study Streak
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
              {t.dashboard.welcome}, {user?.displayName || 'Poker Student'}
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              {t.dashboard.overallProgress}: {totalCompleted} of {totalModules} modules finished ({totalPercentage}%)
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {COURSE_IDS.map((courseId) => (
              <div key={courseId} className="rounded-xl border border-slate-800 bg-slate-950/80 px-3 py-2.5 text-center">
                <div className="text-base font-bold text-slate-100">{courseStats[courseId].completed}/{COURSE_COUNTS[courseId]}</div>
                <div className="text-[10px] text-slate-400 font-medium">{COURSE_LABELS[courseId]}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-6">
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800 border border-slate-700/50">
            <div
              className="h-full bg-gradient-to-r from-emerald-500 to-indigo-500 transition-all duration-500 rounded-full"
              style={{ width: `${totalPercentage}%` }}
            />
          </div>
        </div>
      </div>

      {continueModule && (
        <div className="rounded-2xl border border-emerald-500/40 bg-gradient-to-r from-emerald-950/30 via-slate-900 to-slate-900 p-6 shadow-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="space-y-1.5 min-w-0">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-xs font-bold text-emerald-300 border border-emerald-500/30">
                <Clock className="h-3 w-3" /> {t.dashboard.continueLearning}
              </span>
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                {COURSE_LABELS[continueModule.courseId]} • Module {getCurriculumGlobalModuleNumber(continueModule.courseId, continueModule.moduleNumber)}
              </span>
            </div>
            <h2 className="text-xl font-bold text-white truncate">
              {renderPokerText(continueModule.title, `${continueModule.id}-continue-title`)}
            </h2>
            <p className="text-xs text-slate-300 line-clamp-1">
              {renderPokerText(continueModule.description, `${continueModule.id}-continue-description`)}
            </p>
          </div>

          <button
            onClick={() => onNavigate('module', { moduleId: continueModule!.id })}
            className="shrink-0 inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-xs font-bold text-white hover:bg-emerald-500 shadow-lg shadow-emerald-950 transition-all transform hover:-translate-y-0.5"
          >
            <span>{t.dashboard.continueModule}</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      )}

      <div>
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-lg font-bold text-white tracking-tight">Core Learning Pathways</h2>
            <p className="text-xs text-slate-400">Complete the 70-module Beginner + Advanced core before specializing.</p>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {(['beginner', 'advanced'] as const).map((courseId) =>
            courses[courseId] ? (
              <CourseCard
                key={courseId}
                course={courses[courseId]!}
                onSelectCourse={(id) => onNavigate('course', { courseId: id })}
                onContinueModule={(modId) => onNavigate('module', { moduleId: modId })}
              />
            ) : (
              <div key={courseId} className="rounded-2xl border border-slate-800 bg-[#161B22] p-6 text-sm text-slate-400">
                {COURSE_LABELS[courseId]} course content is unavailable in the selected language.
              </div>
            )
          )}
        </div>
      </div>

      <div>
        <div className="mb-4">
          <h2 className="text-lg font-bold text-white tracking-tight">Optional Specializations</h2>
          <p className="text-xs text-slate-400">Tournament, cash-game, and live-poker tracks follow the 70-module core.</p>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {(['tournament', 'cash', 'live'] as const).map((courseId) =>
            courses[courseId] ? (
              <CourseCard
                key={courseId}
                course={courses[courseId]!}
                onSelectCourse={(id) => onNavigate('course', { courseId: id })}
                onContinueModule={(modId) => onNavigate('module', { moduleId: modId })}
              />
            ) : null
          )}
        </div>
      </div>

      <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-white">All 95 Curriculum Modules</h2>
            <p className="text-xs text-slate-400">Browse, search, or bookmark any module across the core and specializations.</p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="absolute start-3 top-2.5 h-4 w-4 text-slate-500" />
            <input
              type="text"
              placeholder="Search lessons..."
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 py-2 ps-9 pe-3 text-xs text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-3 text-xs font-semibold">
          <button onClick={() => setActiveTab('all')} className={`rounded-lg px-3 py-1.5 ${activeTab === 'all' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'}`}>
            All (95)
          </button>
          {COURSE_IDS.map((courseId) => (
            <button
              key={courseId}
              onClick={() => setActiveTab(courseId)}
              className={`rounded-lg px-3 py-1.5 ${activeTab === courseId ? 'bg-slate-800 text-white border border-slate-700' : 'text-slate-400 hover:text-white'}`}
            >
              {COURSE_LABELS[courseId]} ({COURSE_COUNTS[courseId]})
            </button>
          ))}
          <button
            onClick={() => setActiveTab('bookmarked')}
            className={`rounded-lg px-3 py-1.5 flex items-center gap-1.5 ${activeTab === 'bookmarked' ? 'bg-amber-950/80 text-amber-400 border border-amber-500/40' : 'text-slate-400 hover:text-white'}`}
          >
            <Bookmark className="h-3.5 w-3.5" /> Bookmarked ({learningState?.bookmarkedModuleIds?.length || 0})
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[520px] overflow-y-auto pe-1">
          {filteredModules.length === 0 ? (
            <div className="col-span-2 py-8 text-center text-xs text-slate-500">No modules match your criteria.</div>
          ) : (
            filteredModules.map((module) => {
              const status = getModuleStatus(module.id);
              const unlocked = isModuleUnlocked(module.id);
              const isCompleted = status === 'completed';
              const globalNumber = getCurriculumGlobalModuleNumber(module.courseId, module.moduleNumber);
              return (
                <div
                  key={module.id}
                  onClick={() => unlocked && onNavigate('module', { moduleId: module.id })}
                  className={`flex items-center justify-between gap-3 rounded-xl border p-3 text-xs transition-all ${
                    !unlocked
                      ? 'cursor-not-allowed opacity-50 border-slate-800/60 bg-slate-950/40'
                      : isCompleted
                        ? 'cursor-pointer border-emerald-500/30 bg-slate-950/80 hover:bg-slate-800'
                        : 'cursor-pointer border-slate-800 bg-slate-950 hover:bg-slate-800'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="font-mono font-bold text-slate-500">{String(globalNumber).padStart(2, '0')}</span>
                    <div className="min-w-0">
                      <div className="font-bold text-slate-200 truncate">{renderPokerText(module.title, `${module.id}-search-title`)}</div>
                      <div className="text-[11px] text-slate-400">{COURSE_LABELS[module.courseId]} • {module.estimatedMinutes}m</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {module.hasInteractive === true && <Play className="h-3 w-3 fill-emerald-400 text-emerald-400" />}
                    {isCompleted && <CheckCircle2 className="h-4 w-4 text-emerald-400" />}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
