import React from 'react';
import { CourseId } from '../../types';
import { CheckCircle2, Lock, Play, ArrowLeft, BookOpen, X } from 'lucide-react';
import { useCourse } from '../../context/CourseContext';
import { useLanguage } from '../../context/LanguageContext';
import { renderPokerText } from './PokerText';
import { getCurriculumGlobalModuleNumber } from '../../content/model';

interface ModuleSidebarProps {
  currentModuleId: string;
  courseId: CourseId;
  onSelectModule: (moduleId: string) => void;
  onBackToCourse: () => void;
  isOpen: boolean;
  onClose: () => void;
}

export const ModuleSidebar: React.FC<ModuleSidebarProps> = ({
  currentModuleId,
  courseId,
  onSelectModule,
  onBackToCourse,
  isOpen,
  onClose,
}) => {
  const { getModulesByCourse, getModuleStatus, isModuleUnlocked, courses, getCourseProgressStats } =
    useCourse();
  const { t } = useLanguage();

  const course = courses[courseId];
  const modules = getModulesByCourse(courseId);
  const stats = getCourseProgressStats(courseId);

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#0D1117] border-e border-slate-800 w-72 sm:w-80">
      {/* Header */}
      <div className="border-b border-slate-800 p-4 bg-[#161B22]/50">
        <div className="flex items-center justify-between">
          <button
            onClick={onBackToCourse}
            className="flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-white transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" />
            {t.moduleViewer.backToCourse}
          </button>
          <button
            onClick={onClose}
            className="lg:hidden rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <h3 className="mt-3 text-sm font-bold text-white truncate">{course?.title ? renderPokerText(course.title, `${courseId}-title`) : null}</h3>

        {/* Course Progress */}
        <div className="mt-3 space-y-1.5">
          <div className="flex justify-between text-[11px] font-medium text-slate-400">
            <span>Course Progress</span>
            <span className="text-emerald-400 font-bold">{stats.percentage}%</span>
          </div>
          <div className="h-1 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full bg-emerald-500 rounded-full transition-all duration-300"
              style={{ width: `${stats.percentage}%` }}
            />
          </div>
        </div>
      </div>

      {/* Module Index List */}
      <div className="flex-1 overflow-y-auto p-3 space-y-1">
        <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
          {t.moduleViewer.sidebar} ({modules.length} Lessons)
        </div>

        {modules.map((m) => {
          const isActive = m.id === currentModuleId;
          const status = getModuleStatus(m.id);
          const unlocked = isModuleUnlocked(m.id);
          const isCompleted = status === 'completed';
          const hasInteractive = m.hasInteractive === true;

          return (
            <button
              key={m.id}
              disabled={!unlocked}
              onClick={() => {
                if (unlocked) {
                  onSelectModule(m.id);
                  onClose();
                }
              }}
              className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-start text-xs transition-all ${
                isActive
                  ? 'bg-[#161B22] border-s-2 border-emerald-500 text-white font-semibold shadow-sm'
                  : isCompleted
                  ? 'text-slate-300 hover:bg-[#161B22]/60'
                  : !unlocked
                  ? 'text-slate-600 opacity-50 cursor-not-allowed'
                  : 'text-slate-400 hover:bg-[#161B22]/40 hover:text-slate-200'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className={`w-5 h-5 shrink-0 rounded-full flex items-center justify-center text-[10px] font-bold ${
                    isActive
                      ? 'bg-emerald-500 text-slate-900'
                      : isCompleted
                      ? 'bg-emerald-500/20 text-emerald-400'
                      : !unlocked
                      ? 'bg-slate-800/80 text-slate-600'
                      : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {isCompleted ? '✓' : getCurriculumGlobalModuleNumber(m.courseId, m.moduleNumber)}
                </div>
                <span className="truncate">{renderPokerText(m.title, `${m.id}-title`)}</span>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                {hasInteractive && <Play className="h-2.5 w-2.5 fill-emerald-400 text-emerald-400" />}
                {!unlocked && <Lock className="h-3 w-3 text-slate-600" />}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop static sidebar */}
      <aside className="hidden lg:block shrink-0">{sidebarContent}</aside>

      {/* Mobile Drawer Overlay */}
      {isOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
          <div className="fixed inset-y-0 start-0 z-50">{sidebarContent}</div>
        </div>
      )}
    </>
  );
};
