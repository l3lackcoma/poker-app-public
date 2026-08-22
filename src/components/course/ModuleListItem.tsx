import React from 'react';
import { ModuleSummary } from '../../types';
import { CheckCircle2, Clock, Play, Lock, ChevronRight, Bookmark } from 'lucide-react';
import { useCourse } from '../../context/CourseContext';
import { useLanguage } from '../../context/LanguageContext';
import { renderPokerText } from '../module/PokerText';
import { getCurriculumGlobalModuleNumber } from '../../content/model';

interface ModuleListItemProps {
  module: ModuleSummary;
  onOpenModule: (moduleId: string) => void;
}

export const ModuleListItem: React.FC<ModuleListItemProps> = ({ module, onOpenModule }) => {
  const { getModuleStatus, isModuleUnlocked, toggleModuleBookmark, learningState } = useCourse();
  const { t } = useLanguage();

  const status = getModuleStatus(module.id);
  const unlocked = isModuleUnlocked(module.id);
  const isBookmarked = learningState?.bookmarkedModuleIds?.includes(module.id) ?? false;

  const hasInteractive = module.hasInteractive === true;
  const isCompleted = status === 'completed';
  const isInProgress = status === 'in_progress';

  return (
    <div
      onClick={() => {
        if (unlocked) onOpenModule(module.id);
      }}
      className={`group relative flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 rounded-xl border p-4 transition-all duration-150 ${
        !unlocked
          ? 'cursor-not-allowed border-slate-800/60 bg-[#0D1117]/60 opacity-60'
          : isCompleted
          ? 'cursor-pointer border-emerald-500/30 bg-[#161B22] hover:border-emerald-500/60'
          : isInProgress
          ? 'cursor-pointer border-sky-500/40 bg-[#161B22] hover:border-sky-500/70'
          : 'cursor-pointer border-slate-800 bg-[#161B22] hover:border-slate-700'
      }`}
    >
      {/* Left Number & Title */}
      <div className="flex items-start sm:items-center gap-3.5 min-w-0">
        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl font-mono text-sm font-bold border ${
            isCompleted
              ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-400'
              : isInProgress
              ? 'bg-sky-500/10 border-sky-500/40 text-sky-400'
              : !unlocked
              ? 'bg-[#0D1117] border-slate-800 text-slate-600'
              : 'bg-[#0D1117] border-slate-700 text-slate-300'
          }`}
        >
          {isCompleted ? (
            <CheckCircle2 className="h-5 w-5 text-emerald-400" />
          ) : !unlocked ? (
            <Lock className="h-4 w-4 text-slate-600" />
          ) : (
            String(getCurriculumGlobalModuleNumber(module.courseId, module.moduleNumber)).padStart(2, '0')
          )}
        </div>

        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="text-sm sm:text-base font-bold text-white group-hover:text-slate-100 transition-colors truncate">
              {renderPokerText(module.title, `${module.id}-title`)}
            </h4>

            {hasInteractive && (
              <span className="inline-flex items-center gap-1 rounded bg-emerald-500/10 px-2 py-0.5 text-[10px] font-bold text-emerald-400 border border-emerald-500/30">
                <Play className="h-2.5 w-2.5 fill-emerald-400" /> Interactive Exercise
              </span>
            )}
          </div>

          <p className="mt-0.5 text-xs text-slate-400 line-clamp-1">
            {renderPokerText(module.description, `${module.id}-description`)}
          </p>
        </div>
      </div>

      {/* Right Meta & Actions */}
      <div className="flex items-center gap-3 self-end sm:self-center shrink-0">
        <span className="flex items-center gap-1 text-xs text-slate-400 font-medium">
          <Clock className="h-3.5 w-3.5" />
          {module.estimatedMinutes} {t.courseOverview.minutes}
        </span>

        {/* Status Chip */}
        <span
          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold border ${
            isCompleted
              ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
              : isInProgress
              ? 'bg-sky-500/10 text-sky-400 border-sky-500/30'
              : !unlocked
              ? 'bg-[#0D1117] text-slate-600 border-slate-800'
              : 'bg-[#0D1117] text-slate-400 border-slate-700'
          }`}
        >
          {isCompleted
            ? t.common.status.completed
            : isInProgress
            ? t.common.status.in_progress
            : !unlocked
            ? 'Locked'
            : t.common.status.not_started}
        </span>

        {/* Bookmark Toggle */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            toggleModuleBookmark(module.id);
          }}
          className={`p-1.5 rounded-lg border transition-colors ${
            isBookmarked
              ? 'border-amber-500/40 bg-amber-500/10 text-amber-400'
              : 'border-slate-800 text-slate-500 hover:text-slate-300 hover:border-slate-700'
          }`}
          title={isBookmarked ? 'Remove bookmark' : 'Bookmark lesson'}
        >
          <Bookmark className="h-3.5 w-3.5" />
        </button>

        <ChevronRight className="h-4 w-4 text-slate-600 group-hover:text-slate-300 transition-colors" />
      </div>
    </div>
  );
};
