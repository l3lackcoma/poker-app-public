import React, { useState } from 'react';
import { CourseId } from '../types';
import { useCourse } from '../context/CourseContext';
import { useLanguage } from '../context/LanguageContext';
import { ModuleListItem } from '../components/course/ModuleListItem';
import { renderPokerText } from '../components/module/PokerText';
import {
  Spade,
  Crown,
  Clock,
  BookOpen,
  ArrowLeft,
  CheckCircle2,
  Lock,
  Layers,
  Sparkles,
} from 'lucide-react';

interface CourseOverviewPageProps {
  courseId: CourseId;
  onNavigate: (view: string, params?: Record<string, string>) => void;
  onOpenModule: (moduleId: string) => void;
}

export const CourseOverviewPage: React.FC<CourseOverviewPageProps> = ({
  courseId,
  onNavigate,
  onOpenModule,
}) => {
  const { courses, getModulesByCourse, getCourseProgressStats, learningState, settings } = useCourse();
  const { t } = useLanguage();

  const [filter, setFilter] = useState<'all' | 'uncompleted' | 'completed'>('all');

  const course = courses[courseId];
  const modules = getModulesByCourse(courseId);
  const stats = getCourseProgressStats(courseId);

  if (!course) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center">
        <h2 className="text-xl font-bold text-white">Course Unavailable</h2>
        <p className="mt-2 text-sm text-slate-400">
          This course is not available in the selected language.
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

  const isBeginner = courseId === 'beginner';
  const isAdvanced = courseId === 'advanced';
  const isSequential = isBeginner
    ? settings.beginnerSequential
    : isAdvanced
      ? settings.advancedSequential
      : false;

  const filteredModules = modules.filter((m) => {
    const isCompleted = learningState?.completedModuleIds.includes(m.id);
    if (filter === 'completed') return isCompleted;
    if (filter === 'uncompleted') return !isCompleted;
    return true;
  });

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8 space-y-8">
      {/* Back button */}
      <div>
        <button
          onClick={() => onNavigate('dashboard')}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-white transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          {t.nav.dashboard}
        </button>
      </div>

      {/* Course Hero Banner */}
      <div
        className={`rounded-2xl border p-6 sm:p-8 ${
          isBeginner
            ? 'border-emerald-500/30 bg-[#161B22]'
            : 'border-indigo-500/30 bg-[#161B22]'
        }`}
      >
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span
                className={`inline-flex items-center gap-1 rounded-full px-3 py-0.5 text-xs font-bold uppercase tracking-wider border ${
                  isBeginner
                    ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                    : 'bg-indigo-500/10 text-indigo-400 border-indigo-500/30'
                }`}
              >
                {course?.badge}
              </span>
              <span className="text-xs text-slate-400 flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" /> ~{course?.estimatedHours} Total Study Hours
              </span>
            </div>

            <h1 className="text-2xl sm:text-4xl font-extrabold text-white tracking-tight">
              {course?.title ? renderPokerText(course.title, `${courseId}-overview-title`) : null}
            </h1>
            <p className="mt-2 max-w-2xl text-sm sm:text-base text-slate-300 leading-relaxed font-normal">
              {course?.description ? renderPokerText(course.description, `${courseId}-overview-description`) : null}
            </p>
          </div>

          <div
            className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border ${
              isBeginner
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                : 'bg-indigo-500/10 border-indigo-500/30 text-indigo-400'
            }`}
          >
            {isBeginner ? <Spade className="h-7 w-7 fill-emerald-400" /> : <Crown className="h-7 w-7 fill-indigo-400" />}
          </div>
        </div>

        {/* Progress & Sequential Notice */}
        <div className="mt-8 pt-6 border-t border-slate-800/80 grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
          <div>
            <div className="flex justify-between text-xs font-semibold mb-1.5">
              <span className="text-slate-300">
                {stats.completed} of {stats.total} Modules Completed
              </span>
              <span className={isBeginner ? 'text-emerald-400 font-bold' : 'text-indigo-400 font-bold'}>
                {stats.percentage}%
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  isBeginner ? 'bg-emerald-500' : 'bg-indigo-500'
                }`}
                style={{ width: `${stats.percentage}%` }}
              />
            </div>
          </div>

          <div className="flex items-center sm:justify-end gap-2 text-xs text-slate-400">
            {isSequential ? (
              <span className="inline-flex items-center gap-1.5 text-amber-300 bg-amber-500/10 border border-amber-500/30 px-3 py-1.5 rounded-lg">
                <Lock className="h-3.5 w-3.5" /> Sequential Progression: Complete modules in order
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 px-3 py-1.5 rounded-lg">
                <Sparkles className="h-3.5 w-3.5" /> Open Access: Jump to any module freely
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Curriculum Header & Filter */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-slate-400" />
              Course Curriculum ({modules.length} Modules)
            </h2>
            <p className="text-xs text-slate-400">
              Select any lesson to begin reading, studying infographics, or running interactive exercises.
            </p>
          </div>

          {/* Filter tabs */}
          <div className="flex gap-1.5 rounded-lg border border-slate-800 bg-[#161B22] p-1 text-xs font-semibold">
            <button
              onClick={() => setFilter('all')}
              className={`rounded-md px-2.5 py-1 transition-colors ${
                filter === 'all' ? 'bg-[#0D1117] text-white border border-slate-700' : 'text-slate-400 hover:text-white'
              }`}
            >
              All ({modules.length})
            </button>
            <button
              onClick={() => setFilter('uncompleted')}
              className={`rounded-md px-2.5 py-1 transition-colors ${
                filter === 'uncompleted'
                  ? 'bg-[#0D1117] text-white border border-slate-700'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Remaining ({modules.length - stats.completed})
            </button>
            <button
              onClick={() => setFilter('completed')}
              className={`rounded-md px-2.5 py-1 transition-colors ${
                filter === 'completed'
                  ? 'bg-[#0D1117] text-emerald-400 border border-slate-700'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Completed ({stats.completed})
            </button>
          </div>
        </div>

        {/* Modules List */}
        <div className="space-y-2.5">
          {filteredModules.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-800 p-8 text-center text-xs text-slate-500">
              No modules in this filter category.
            </div>
          ) : (
            filteredModules.map((module) => (
              <ModuleListItem
                key={module.id}
                module={module}
                onOpenModule={onOpenModule}
              />
            ))
          )}
        </div>
      </div>
    </div>
  );
};
