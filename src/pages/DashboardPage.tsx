import React, { useState } from 'react';
import {
  Spade,
  Crown,
  Flame,
  ArrowRight,
  Bookmark,
  CheckCircle2,
  Clock,
  Play,
  Search,
  Filter,
  Layers,
} from 'lucide-react';
import { useCourse } from '../context/CourseContext';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { CourseCard } from '../components/course/CourseCard';
import { ModuleSummary } from '../types';
import { renderPokerText } from '../components/module/PokerText';

interface DashboardPageProps {
  onNavigate: (view: string, params?: Record<string, string>) => void;
  onOpenAuth: () => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({ onNavigate, onOpenAuth }) => {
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
  const [activeTab, setActiveTab] = useState<'all' | 'beginner' | 'advanced' | 'bookmarked'>('all');

  const beginnerStats = getCourseProgressStats('beginner');
  const advancedStats = getCourseProgressStats('advanced');
  const totalCompleted = beginnerStats.completed + advancedStats.completed;
  const totalModules = beginnerStats.total + advancedStats.total;
  const totalPercentage = Math.round((totalCompleted / (totalModules || 1)) * 100);

  // Determine continue learning module
  let continueModule: ModuleSummary | null = null;
  if (learningState?.lastActiveModuleId) {
    continueModule = getModuleById(learningState.lastActiveModuleId) || null;
  }
  if (!continueModule) {
    // Pick first uncompleted beginner module or first module
    continueModule =
      modules.find(
        (m) => m.courseId === 'beginner' && !learningState?.completedModuleIds.includes(m.id)
      ) || modules[0];
  }

  // Filter modules
  const filteredModules = modules.filter((m) => {
    if (activeTab === 'beginner' && m.courseId !== 'beginner') return false;
    if (activeTab === 'advanced' && m.courseId !== 'advanced') return false;
    if (activeTab === 'bookmarked' && !learningState?.bookmarkedModuleIds?.includes(m.id)) return false;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        m.title.toLowerCase().includes(q) ||
        m.description.toLowerCase().includes(q) ||
        `module ${m.moduleNumber}`.includes(q)
      );
    }
    return true;
  });

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-8">
      {/* Welcome & Progress Overview Banner */}
      <div className="rounded-2xl border border-slate-800 bg-gradient-to-r from-slate-900 via-slate-900 to-emerald-950/30 p-6 sm:p-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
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

          <div className="flex items-center gap-3">
            <div className="rounded-xl border border-slate-800 bg-slate-950/80 px-4 py-3 text-center">
              <div className="text-xl font-bold text-emerald-400">{beginnerStats.completed}/18</div>
              <div className="text-[11px] text-slate-400 font-medium">Beginner</div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950/80 px-4 py-3 text-center">
              <div className="text-xl font-bold text-indigo-400">{advancedStats.completed}/33</div>
              <div className="text-[11px] text-slate-400 font-medium">Advanced</div>
            </div>
          </div>
        </div>

        {/* Global Progress Bar */}
        <div className="mt-6">
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800 border border-slate-700/50">
            <div
              className="h-full bg-gradient-to-r from-emerald-500 to-indigo-500 transition-all duration-500 rounded-full"
              style={{ width: `${totalPercentage}%` }}
            />
          </div>
        </div>
      </div>

      {/* CONTINUE LEARNING HERO CARD */}
      {continueModule && (
        <div className="rounded-2xl border border-emerald-500/40 bg-gradient-to-r from-emerald-950/30 via-slate-900 to-slate-900 p-6 shadow-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="space-y-1.5 min-w-0">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-xs font-bold text-emerald-300 border border-emerald-500/30">
                <Clock className="h-3 w-3" /> {t.dashboard.continueLearning}
              </span>
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                {continueModule.courseId === 'beginner' ? 'Beginner Path' : 'Advanced Path'} • Module {continueModule.moduleNumber}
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

      {/* TWO PRIMARY COURSE CARDS */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold text-white tracking-tight">
            Learning Pathways
          </h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {courses.beginner ? (
            <CourseCard
              course={courses.beginner}
              onSelectCourse={(id) => onNavigate('course', { courseId: id })}
              onContinueModule={(modId) => onNavigate('module', { moduleId: modId })}
            />
          ) : (
            <div className="rounded-2xl border border-slate-800 bg-[#161B22] p-6 text-sm text-slate-400">
              Beginner course content is unavailable in the selected language.
            </div>
          )}
          {courses.advanced ? (
            <CourseCard
              course={courses.advanced}
              onSelectCourse={(id) => onNavigate('course', { courseId: id })}
              onContinueModule={(modId) => onNavigate('module', { moduleId: modId })}
            />
          ) : (
            <div className="rounded-2xl border border-slate-800 bg-[#161B22] p-6 text-sm text-slate-400">
              Advanced course content is unavailable in the selected language.
            </div>
          )}
        </div>
      </div>

      {/* ALL 51 MODULES EXPLORER */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-white">All 51 Curriculum Modules</h2>
            <p className="text-xs text-slate-400">
              Browse, search, or bookmark any module across the curriculum.
            </p>
          </div>

          {/* Search bar */}
          <div className="relative w-full sm:w-64">
            <Search className="absolute start-3 top-2.5 h-4 w-4 text-slate-500" />
            <input
              type="text"
              placeholder="Search lessons..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 py-2 ps-9 pe-3 text-xs text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
            />
          </div>
        </div>

        {/* Filter Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-3 text-xs font-semibold">
          <button
            onClick={() => setActiveTab('all')}
            className={`rounded-lg px-3 py-1.5 transition-colors ${
              activeTab === 'all'
                ? 'bg-slate-800 text-white'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            All Modules (51)
          </button>
          <button
            onClick={() => setActiveTab('beginner')}
            className={`rounded-lg px-3 py-1.5 transition-colors ${
              activeTab === 'beginner'
                ? 'bg-emerald-950/80 text-emerald-400 border border-emerald-500/40'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Beginner (18)
          </button>
          <button
            onClick={() => setActiveTab('advanced')}
            className={`rounded-lg px-3 py-1.5 transition-colors ${
              activeTab === 'advanced'
                ? 'bg-indigo-950/80 text-indigo-400 border border-indigo-500/40'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Advanced (33)
          </button>
          <button
            onClick={() => setActiveTab('bookmarked')}
            className={`rounded-lg px-3 py-1.5 flex items-center gap-1.5 transition-colors ${
              activeTab === 'bookmarked'
                ? 'bg-amber-950/80 text-amber-400 border border-amber-500/40'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Bookmark className="h-3.5 w-3.5" /> Bookmarked ({learningState?.bookmarkedModuleIds?.length || 0})
          </button>
        </div>

        {/* Module Rows */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[480px] overflow-y-auto pe-1">
          {filteredModules.length === 0 ? (
            <div className="col-span-2 py-8 text-center text-xs text-slate-500">
              No modules match your criteria.
            </div>
          ) : (
            filteredModules.map((m) => {
              const status = getModuleStatus(m.id);
              const unlocked = isModuleUnlocked(m.id);
              const isCompleted = status === 'completed';
              const hasInteractive = m.hasInteractive === true;

              return (
                <div
                  key={m.id}
                  onClick={() => unlocked && onNavigate('module', { moduleId: m.id })}
                  className={`flex items-center justify-between gap-3 rounded-xl border p-3 text-xs transition-all ${
                    !unlocked
                      ? 'cursor-not-allowed opacity-50 border-slate-800/60 bg-slate-950/40'
                      : isCompleted
                      ? 'cursor-pointer border-emerald-500/30 bg-slate-950/80 hover:bg-slate-800'
                      : 'cursor-pointer border-slate-800 bg-slate-950 hover:bg-slate-800'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="font-mono font-bold text-slate-500">
                      {String(m.moduleNumber).padStart(2, '0')}
                    </span>
                    <div className="min-w-0">
                      <div className="font-bold text-slate-200 truncate">{renderPokerText(m.title, `${m.id}-search-title`)}</div>
                      <div className="text-[11px] text-slate-400">
                        {m.courseId === 'beginner' ? 'Beginner' : 'Advanced'} • {m.estimatedMinutes}m
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {hasInteractive && <Play className="h-3 w-3 fill-emerald-400 text-emerald-400" />}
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
