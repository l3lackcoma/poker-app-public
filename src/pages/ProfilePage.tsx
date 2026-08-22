import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  User,
  Shield,
  Globe,
  Award,
  Flame,
  CheckCircle2,
  RotateCcw,
  BookOpen,
  ArrowLeft,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useCourse } from '../context/CourseContext';
import { progressService } from '../services/progressService';
import { LanguageCode } from '../types';
import { isSupportedLanguage } from '../content/languages';
import { COURSE_IDS } from '../content/model';
import type { CourseId } from '../types';

interface ProfilePageProps {
  onNavigate: (view: string, params?: Record<string, string>) => void;
}

export const ProfilePage: React.FC<ProfilePageProps> = ({ onNavigate }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, isAdmin, loginAsDemoStudent, loginAsDemoAdmin, isDemoMode } = useAuth();
  const { language, setLanguage, t, availableLanguages } = useLanguage();
  const { getCourseProgressStats, learningState, markModuleStatus, refreshData } = useCourse();

  const [resetToast, setResetToast] = useState(false);

  const handleLanguageChange = (newLang: LanguageCode) => {
    setLanguage(newLang);
    const segments = location.pathname.split('/');
    if (segments.length > 1 && isSupportedLanguage(segments[1])) {
      segments[1] = newLang;
      navigate(segments.join('/') + location.search + location.hash);
    } else {
      navigate(`/${newLang}/profile`);
    }
  };

  const courseStats = Object.fromEntries(
    COURSE_IDS.map((courseId) => [courseId, getCourseProgressStats(courseId)])
  ) as Record<CourseId, ReturnType<typeof getCourseProgressStats>>;
  const beginnerStats = courseStats.beginner;
  const advancedStats = courseStats.advanced;
  const totalCompleted = COURSE_IDS.reduce((sum, courseId) => sum + courseStats[courseId].completed, 0);

  const handleResetMyProgress = async () => {
    if (confirm('Reset your study completion progress? (This will clear your completed module checkboxes).')) {
      if (user) {
        try {
          await progressService.resetUserProgress(user.uid);
          await refreshData();
          setResetToast(true);
          setTimeout(() => setResetToast(false), 3000);
        } catch (err) {
          console.error('Failed to reset user progress on server:', err);
          alert('Unable to reset progress on the server. Please check your connection and try again.');
        }
      }
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8 space-y-8">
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

      {/* Profile Header */}
      <div className="rounded-2xl border border-slate-800 bg-[#161B22] p-6 sm:p-8">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 font-extrabold text-2xl">
              {user?.displayName ? user.displayName.charAt(0).toUpperCase() : 'P'}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-bold text-white">
                  {user?.displayName || 'Poker Student'}
                </h1>
                {isAdmin ? (
                  <span className="rounded-md bg-amber-500/10 px-2 py-0.5 text-xs font-bold text-amber-300 border border-amber-500/30 flex items-center gap-1">
                    <Shield className="h-3 w-3" /> Admin
                  </span>
                ) : (
                  <span className="rounded-md bg-emerald-500/10 px-2 py-0.5 text-xs font-bold text-emerald-300 border border-emerald-500/30">
                    Active Student
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400 mt-1">{user?.email}</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="rounded-xl border border-slate-800 bg-[#0D1117] px-4 py-3 text-center">
              <div className="text-xl font-bold text-amber-400 flex items-center justify-center gap-1 font-mono">
                <Flame className="h-4 w-4 fill-amber-400" />
                {learningState?.streakDays || 3}
              </div>
              <div className="text-[10px] text-slate-400 uppercase font-semibold">Streak Days</div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#0D1117] px-4 py-3 text-center">
              <div className="text-xl font-bold text-emerald-400 font-mono">{totalCompleted}/95</div>
              <div className="text-[10px] text-slate-400 uppercase font-semibold">Modules Done</div>
            </div>
          </div>
        </div>
      </div>

      {resetToast && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/60 p-4 text-xs font-bold text-emerald-300">
          ✓ Progress has been reset to starting state.
        </div>
      )}

      {/* Language Preferences Card */}
      <div className="rounded-2xl border border-slate-800 bg-[#161B22] p-6 space-y-4">
        <h2 className="text-base font-bold text-white flex items-center gap-2">
          <Globe className="h-4 w-4 text-sky-400" />
          Preferred Interface & Strategy Language
        </h2>
        <p className="text-xs text-slate-400">
          Changing language translates UI and presentation elements without affecting your module completion records.
        </p>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {availableLanguages.map((lang) => (
            <button
              key={lang.code}
              onClick={() => handleLanguageChange(lang.code as LanguageCode)}
              className={`flex items-center justify-center gap-2 rounded-xl border p-3 text-xs font-bold transition-all ${
                language === lang.code
                  ? 'border-emerald-500 bg-emerald-500/10 text-emerald-300 shadow-md'
                  : 'border-slate-800 bg-[#0D1117] text-slate-400 hover:border-slate-700 hover:text-white'
              }`}
            >
              <span className="text-lg">{lang.flag}</span>
              <span>{lang.label}</span>
              {language === lang.code && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 ms-auto" />}
            </button>
          ))}
        </div>
      </div>

      {/* Progress Breakdown Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-emerald-500/30 bg-[#161B22] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white">Beginner Curriculum</h3>
            <span className="text-xs font-bold text-emerald-400">{beginnerStats.percentage}%</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full bg-emerald-500 rounded-full"
              style={{ width: `${beginnerStats.percentage}%` }}
            />
          </div>
          <div className="flex justify-between text-xs text-slate-400">
            <span>{beginnerStats.completed} of 30 Modules Completed</span>
            <button
              onClick={() => onNavigate('course', { courseId: 'beginner' })}
              className="text-emerald-400 hover:underline font-semibold"
            >
              View Course &rarr;
            </button>
          </div>
        </div>

        <div className="rounded-2xl border border-indigo-500/30 bg-[#161B22] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white">Advanced Curriculum</h3>
            <span className="text-xs font-bold text-indigo-400">{advancedStats.percentage}%</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full bg-indigo-500 rounded-full"
              style={{ width: `${advancedStats.percentage}%` }}
            />
          </div>
          <div className="flex justify-between text-xs text-slate-400">
            <span>{advancedStats.completed} of 40 Modules Completed</span>
            <button
              onClick={() => onNavigate('course', { courseId: 'advanced' })}
              className="text-indigo-400 hover:underline font-semibold"
            >
              View Course &rarr;
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {([
          ['tournament', 'Tournament', 10],
          ['cash', 'Cash', 8],
          ['live', 'Live', 7],
        ] as const).map(([courseId, label, count]) => (
          <button
            key={courseId}
            onClick={() => onNavigate('course', { courseId })}
            className="rounded-xl border border-slate-800 bg-[#161B22] p-4 text-start hover:border-slate-700"
          >
            <div className="text-sm font-bold text-white">{label} Specialization</div>
            <div className="mt-1 text-xs text-slate-400">{courseStats[courseId].completed} of {count} modules completed</div>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-800">
              <div className="h-full rounded-full bg-slate-500" style={{ width: `${courseStats[courseId].percentage}%` }} />
            </div>
          </button>
        ))}
      </div>

      {/* Account Mode & Reset Options */}
      <div className="rounded-2xl border border-slate-800 bg-[#161B22] p-6 space-y-4">
        <h2 className="text-base font-bold text-white flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-amber-400" />
          {isDemoMode ? 'Role Switching & Local Data' : 'Account & Local Data'}
        </h2>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
          {isDemoMode && (
            <div className="flex gap-2">
              <button
                onClick={loginAsDemoStudent}
                className="rounded-lg border border-slate-700 bg-[#0D1117] px-3 py-2 text-xs font-bold text-slate-200 hover:bg-slate-800"
              >
                Switch to Demo Student
              </button>
              <button
                onClick={loginAsDemoAdmin}
                className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs font-bold text-amber-300 hover:bg-amber-500/20"
              >
                Switch to Demo Admin (Navid)
              </button>
            </div>
          )}

          <button
            onClick={handleResetMyProgress}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-900/50 bg-rose-950/30 px-3 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-900/40 ms-auto"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset My Progress
          </button>
        </div>
      </div>
    </div>
  );
};
