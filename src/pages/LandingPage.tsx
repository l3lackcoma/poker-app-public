import React from 'react';
import {
  Spade,
  Crown,
  Play,
  CheckCircle2,
  Globe,
  ArrowRight,
  TrendingUp,
  Award,
  Layers,
  Sparkles,
  Shield,
  HelpCircle,
} from 'lucide-react';
import { useCourse } from '../context/CourseContext';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { CourseCard } from '../components/course/CourseCard';
import { CourseId } from '../types';

interface LandingPageProps {
  onNavigate: (view: string, params?: Record<string, string>) => void;
  onOpenAuth: () => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({ onNavigate, onOpenAuth }) => {
  const { courses } = useCourse();
  const { user } = useAuth();
  const { t } = useLanguage();

  return (
    <div className="flex flex-col min-h-screen">
      {/* HERO SECTION */}
      <section className="relative overflow-hidden border-b border-slate-800 bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950 py-20 sm:py-28">
        {/* Subtle decorative background accents */}
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[300px] bg-emerald-500/5 blur-[120px] pointer-events-none" />
        <div className="absolute top-1/3 right-10 w-[350px] h-[350px] bg-indigo-500/5 blur-[100px] pointer-events-none" />

        <div className="relative mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 text-center">
          {/* Badge */}
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-950/40 px-3.5 py-1 text-xs font-bold text-emerald-400 mb-6">
            <Spade className="h-3.5 w-3.5 fill-emerald-400" />
            <span>{t.hero.badge}</span>
          </div>

          {/* Headline */}
          <h1 className="text-4xl sm:text-6xl font-black text-white tracking-tight leading-[1.15]">
            {t.hero.titleMain}
            <span className="block mt-2 bg-gradient-to-r from-emerald-400 via-teal-300 to-sky-400 bg-clip-text text-transparent">
              {t.hero.titleHighlight}
            </span>
          </h1>

          {/* Subtitle */}
          <p className="mx-auto mt-6 max-w-2xl text-base sm:text-lg text-slate-300 leading-relaxed font-normal">
            {t.hero.subtitle}
          </p>

          {/* CTAs */}
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
            <button
              onClick={() => (user ? onNavigate('dashboard') : onOpenAuth())}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-6 py-3.5 text-sm font-bold text-white shadow-xl shadow-emerald-950 hover:bg-emerald-500 transition-all transform hover:-translate-y-0.5"
            >
              <span>{user ? t.nav.dashboard : t.hero.startLearning}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              onClick={() => (user ? onNavigate('course', { courseId: 'beginner' }) : onOpenAuth())}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800/80 px-6 py-3.5 text-sm font-bold text-slate-200 hover:border-slate-600 hover:bg-slate-700 transition-all"
            >
              <span>{t.hero.viewCurriculum}</span>
            </button>
          </div>

          <div className="mt-4 text-xs text-slate-500 font-medium">
            {t.hero.noCardRequired}
          </div>
        </div>
      </section>

      {/* TWO LEARNING PATHS SECTION */}
      <section className="py-16 sm:py-24 bg-slate-950">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              Two Core Pathways + Three Specializations
            </h2>
            <p className="mt-2 text-sm text-slate-400">
              95 modules: a 70-module Beginner + Advanced core followed by optional Tournament, Cash-Game, and Live-Poker specializations.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-5xl mx-auto">
            <CourseCard
              course={courses.beginner}
              onSelectCourse={(id) => (user ? onNavigate('course', { courseId: id }) : onOpenAuth())}
              onContinueModule={(modId) => (user ? onNavigate('module', { moduleId: modId }) : onOpenAuth())}
            />
            <CourseCard
              course={courses.advanced}
              onSelectCourse={(id) => (user ? onNavigate('course', { courseId: id }) : onOpenAuth())}
              onContinueModule={(modId) => (user ? onNavigate('module', { moduleId: modId }) : onOpenAuth())}
            />
          </div>

          <div className="mt-8 grid grid-cols-1 lg:grid-cols-3 gap-5 max-w-7xl mx-auto">
            {(['tournament', 'cash', 'live'] as const).map((courseId) =>
              courses[courseId] ? (
                <CourseCard
                  key={courseId}
                  course={courses[courseId]!}
                  onSelectCourse={(id) => (user ? onNavigate('course', { courseId: id }) : onOpenAuth())}
                  onContinueModule={(modId) => (user ? onNavigate('module', { moduleId: modId }) : onOpenAuth())}
                />
              ) : null
            )}
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="border-t border-slate-800/80 bg-slate-900/60 py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">
              Methodology
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight mt-1">
              How You Master Poker
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              {
                step: '01',
                title: 'Learn Concepts',
                desc: 'Study block-based lessons detailing table positions, hand rankings, pot math, and range theory.',
                icon: Layers,
                color: 'text-emerald-400',
              },
              {
                step: '02',
                title: 'Study Infographics',
                desc: 'Visual seat diagrams, showdown hierarchy tables, pot odds matrix, and 3-bet range grids.',
                icon: Sparkles,
                color: 'text-sky-400',
              },
              {
                step: '03',
                title: 'Interactive Practice',
                desc: 'Execute showdown decisions, button 3-bets, and river equity evaluations in standalone simulations.',
                icon: Play,
                color: 'text-amber-400',
              },
              {
                step: '04',
                title: 'Track Progress',
                desc: 'Language-decoupled completion tracking with instant progress syncing across all 95 modules.',
                icon: TrendingUp,
                color: 'text-indigo-400',
              },
            ].map((item, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-slate-800 bg-slate-900/80 p-6 relative overflow-hidden"
              >
                <div className="text-3xl font-black text-slate-800 absolute right-4 top-4 select-none">
                  {item.step}
                </div>
                <item.icon className={`h-8 w-8 ${item.color} mb-4`} />
                <h3 className="text-base font-bold text-white mb-2">{item.title}</h3>
                <p className="text-xs text-slate-400 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* PLATFORM FEATURES */}
      <section className="py-16 sm:py-24 bg-slate-950 border-t border-slate-800">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">
              Features
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight mt-1">
              Built Specifically for Serious Poker Students
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 mb-4">
                <Layers className="h-5 w-5" />
              </div>
              <h3 className="text-base font-bold text-white">Structured Curriculum</h3>
              <p className="mt-2 text-xs text-slate-400 leading-relaxed">
                Clean progression from Beginner fundamentals to Advanced GTO theory across the 70-module core, then specialize through Modules 71–95.
              </p>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-sky-500/10 border border-sky-500/30 text-sky-400 mb-4">
                <Play className="h-5 w-5" />
              </div>
              <h3 className="text-base font-bold text-white">Embedded HTML Exercises</h3>
              <p className="mt-2 text-xs text-slate-400 leading-relaxed">
                Practice table decisions inside sandboxed standalone simulations with real-time postMessage scoring.
              </p>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-500/10 border border-indigo-500/30 text-indigo-400 mb-4">
                <Globe className="h-5 w-5" />
              </div>
              <h3 className="text-base font-bold text-white">Multilingual Architecture</h3>
              <p className="mt-2 text-xs text-slate-400 leading-relaxed">
                Switch between English, German, Spanish, and French without ever resetting your completion records.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* BOTTOM CTA BANNER */}
      <section className="border-t border-slate-800 bg-gradient-to-r from-emerald-950/40 via-slate-900 to-indigo-950/40 py-16">
        <div className="mx-auto max-w-4xl px-4 text-center">
          <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Ready to elevate your poker game?
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-sm text-slate-300">
            Start with Beginner Module 1 or dive directly into advanced 3-bet defense and Game Theory Optimal equity models.
          </p>
          <div className="mt-6">
            <button
              onClick={() => (user ? onNavigate('dashboard') : onOpenAuth())}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-7 py-3.5 text-sm font-bold text-white shadow-xl shadow-emerald-950 hover:bg-emerald-500 transition-all"
            >
              <span>{user ? t.nav.dashboard : t.hero.startLearning}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
