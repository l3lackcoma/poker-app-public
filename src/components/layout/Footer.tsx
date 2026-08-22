import React from 'react';
import { Spade, Shield, BookOpen, Globe, Award } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

export const Footer: React.FC<{ onNavigate: (view: string, params?: Record<string, string>) => void }> = ({
  onNavigate,
}) => {
  const { t } = useLanguage();

  return (
    <footer className="border-t border-slate-800 bg-[#161B22] text-slate-400 text-xs">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-8">
          
          {/* Col 1: Brand */}
          <div className="space-y-3 md:col-span-1">
            <div className="flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-400">
                <Spade className="h-4 w-4 fill-emerald-400" />
              </div>
              <span className="text-sm font-bold text-white tracking-tight">
                {t.appName}
              </span>
            </div>
            <p className="text-slate-400 leading-relaxed text-xs">
              Rigorous, block-based poker strategy curriculum with interactive exercises from fundamental mechanics to Game Theory Optimal execution.
            </p>
            <div className="flex items-center gap-2 text-slate-500 text-[11px]">
              <Shield className="h-3.5 w-3.5 text-emerald-400" />
              <span>Pure Strategy • Zero Gambling Clutter</span>
            </div>
          </div>

          {/* Col 2: Curriculum */}
          <div>
            <h4 className="font-bold text-slate-200 text-xs uppercase tracking-wider mb-3">
              Curriculum Paths
            </h4>
            <ul className="space-y-2">
              <li>
                <button
                  onClick={() => onNavigate('course', { courseId: 'beginner' })}
                  className="hover:text-emerald-400 transition-colors text-start"
                >
                  Beginner Fundamentals (30 Modules)
                </button>
              </li>
              <li>
                <button
                  onClick={() => onNavigate('course', { courseId: 'advanced' })}
                  className="hover:text-indigo-400 transition-colors text-start"
                >
                  Advanced Strategy (40 Modules)
                </button>
              </li>
              <li>
                <button
                  onClick={() => onNavigate('module', { moduleId: 'beginner-02' })}
                  className="hover:text-white transition-colors text-start"
                >
                  Hand Rankings & Reading Hands
                </button>
              </li>
              <li>
                <button
                  onClick={() => onNavigate('module', { moduleId: 'beginner-04' })}
                  className="hover:text-white transition-colors text-start"
                >
                  Position & Positional Advantage
                </button>
              </li>
            </ul>
          </div>

          {/* Col 3: Strategy Pillars */}
          <div>
            <h4 className="font-bold text-slate-200 text-xs uppercase tracking-wider mb-3">
              Strategic Pillars
            </h4>
            <ul className="space-y-2">
              <li className="text-slate-300">Pot Odds & Equity Realization (EQR)</li>
              <li className="text-slate-300">Minimum Defense Frequency (MDF)</li>
              <li className="text-slate-300">Polarized vs Condensed Sizing</li>
              <li className="text-slate-300">Blockers & Card Removal Effects</li>
              <li className="text-slate-300">Bankroll & Variance Management</li>
            </ul>
          </div>

          {/* Col 4: Multilingual & Platform */}
          <div>
            <h4 className="font-bold text-slate-200 text-xs uppercase tracking-wider mb-3">
              Platform Architecture
            </h4>
            <ul className="space-y-2">
              <li className="flex items-center gap-1.5 text-slate-300">
                <Globe className="h-3.5 w-3.5 text-sky-400" />
                <span>Multilingual (EN, DE, ES, FR)</span>
              </li>
              <li className="flex items-center gap-1.5 text-slate-300">
                <Award className="h-3.5 w-3.5 text-emerald-400" />
                <span>Stable ID Progress Decoupling</span>
              </li>
              <li className="flex items-center gap-1.5 text-slate-300">
                <BookOpen className="h-3.5 w-3.5 text-amber-400" />
                <span>Modular Block-Based CMS</span>
              </li>
            </ul>
          </div>

        </div>

        <div className="border-t border-slate-800 pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px] text-slate-500">
          <div>
            © {new Date().getFullYear()} Poker Academy. Educational Poker Training Platform. All rights reserved.
          </div>
          <div className="flex items-center gap-4">
            <span className="text-slate-600">No-Limit Texas Hold’em Curriculum</span>
            <span className="text-slate-600">•</span>
            <span className="text-emerald-500/80 font-mono">95 Total Lessons</span>
          </div>
        </div>
      </div>
    </footer>
  );
};
