import React from 'react';
import { CourseData, CourseId } from '../../types';
import { Spade, Crown, ArrowRight, CheckCircle2, Clock, BookOpen } from 'lucide-react';
import { useCourse } from '../../context/CourseContext';
import { useLanguage } from '../../context/LanguageContext';
import { renderPokerText } from '../module/PokerText';

interface CourseCardProps {
  course: CourseData;
  onSelectCourse: (courseId: CourseId) => void;
  onContinueModule?: (moduleId: string) => void;
}

export const CourseCard: React.FC<CourseCardProps> = ({
  course,
  onSelectCourse,
  onContinueModule,
}) => {
  const { getCourseProgressStats, getModulesByCourse, learningState } = useCourse();
  const { t } = useLanguage();

  if (!course) return null;

  const stats = getCourseProgressStats(course.id);
  const courseModules = getModulesByCourse(course.id);

  // Find next module to study
  const nextUncompleted = courseModules.find(
    (m) => !learningState?.completedModuleIds.includes(m.id)
  ) || courseModules[0];

  const isBeginner = course.id === 'beginner';

  return (
    <div
      className={`group relative flex flex-col justify-between rounded-2xl border p-6 transition-all duration-200 hover:shadow-2xl ${
        isBeginner
          ? 'border-emerald-500/30 bg-[#161B22] hover:border-emerald-500/60'
          : 'border-indigo-500/30 bg-[#161B22] hover:border-indigo-500/60'
      }`}
    >
      <div>
        {/* Badge & Icon */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wider border ${
                isBeginner
                  ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                  : 'bg-indigo-500/10 text-indigo-400 border-indigo-500/30'
              }`}
            >
              {course.badge}
            </span>
            <span className="text-xs text-slate-400 font-medium flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" /> ~{course.estimatedHours}h
            </span>
          </div>

          <div
            className={`flex h-10 w-10 items-center justify-center rounded-xl border ${
              isBeginner
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                : 'bg-indigo-500/10 border-indigo-500/30 text-indigo-400'
            }`}
          >
            {isBeginner ? <Spade className="h-5 w-5 fill-emerald-400" /> : <Crown className="h-5 w-5 fill-indigo-400" />}
          </div>
        </div>

        {/* Title & Description */}
        <h3 className="text-xl font-bold text-white tracking-tight group-hover:text-slate-100 transition-colors">
          {renderPokerText(course.title, `${course.id}-title`)}
        </h3>
        <p className="mt-2 text-sm text-slate-400 leading-relaxed font-normal">
          {renderPokerText(course.description, `${course.id}-description`)}
        </p>

        {/* Progress Bar & Stats */}
        <div className="mt-6 space-y-2">
          <div className="flex justify-between text-xs font-semibold">
            <span className="text-slate-300">
              {stats.completed} of {stats.total} {t.dashboard.modules} {t.dashboard.completed}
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
      </div>

      {/* Action Buttons */}
      <div className="mt-6 pt-4 border-t border-slate-800/80 flex flex-wrap gap-2.5 items-center justify-between">
        <button
          onClick={() => onSelectCourse(course.id)}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-300 hover:text-white transition-colors"
        >
          <BookOpen className="h-3.5 w-3.5" />
          {t.dashboard.viewAllModules}
        </button>

        {nextUncompleted && onContinueModule ? (
          <button
            onClick={() => onContinueModule(nextUncompleted.id)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold shadow-lg transition-all ${
              isBeginner
                ? 'bg-emerald-500 text-slate-900 hover:bg-emerald-400 shadow-emerald-500/20'
                : 'bg-indigo-500 text-white hover:bg-indigo-400 shadow-indigo-500/20'
            }`}
          >
            <span>
              {stats.completed > 0 ? t.dashboard.continueModule : t.dashboard.startCourse}
            </span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        ) : (
          <button
            onClick={() => onSelectCourse(course.id)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 px-4 py-2 text-xs font-bold text-slate-200 hover:bg-slate-700"
          >
            {t.courseOverview.curriculum}
          </button>
        )}
      </div>
    </div>
  );
};
