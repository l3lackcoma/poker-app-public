import React, { useState, useRef, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  Spade,
  Globe,
  ChevronDown,
  User,
  Shield,
  LogOut,
  BookOpen,
  LayoutDashboard,
  Check,
  Menu,
  X,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useCourse } from '../../context/CourseContext';
import { LanguageCode } from '../../types';
import { isSupportedLanguage } from '../../content/languages';
import { requestAppNavigation } from '../../admin/curriculumEditorState';

interface NavbarProps {
  currentView: string;
  onNavigate: (view: string, params?: Record<string, string>) => void;
  onOpenAuth: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({ currentView, onNavigate, onOpenAuth }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, loading, isAdmin, logout, loginAsDemoStudent, loginAsDemoAdmin, isDemoMode } = useAuth();
  const { language, setLanguage, t, availableLanguages } = useLanguage();
  const { getCourseProgressStats } = useCourse();

  const handleLanguageChange = (newLang: LanguageCode) => {
    setLanguage(newLang);
    setLangMenuOpen(false);
    // Replace the language segment in current pathname
    const segments = location.pathname.split('/');
    // segments[1] is the current lang code e.g. /en/...
    if (segments.length > 1 && isSupportedLanguage(segments[1])) {
      segments[1] = newLang;
      const newPath = segments.join('/') + location.search + location.hash;
      navigate(newPath);
    } else {
      navigate(`/${newLang}`);
    }
  };

  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const langRef = useRef<HTMLDivElement>(null);
  const userRef = useRef<HTMLDivElement>(null);

  // Close popovers on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (langRef.current && !langRef.current.contains(e.target as Node)) {
        setLangMenuOpen(false);
      }
      if (userRef.current && !userRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const currentLangObj = availableLanguages.find((l) => l.code === language) || availableLanguages[0];
  const beginnerStats = getCourseProgressStats('beginner');

  return (
    <header className="sticky top-0 z-40 w-full h-16 bg-[#161B22] border-b border-slate-800 flex items-center justify-between px-4 sm:px-6 lg:px-8">
      <div className="mx-auto flex h-full w-full max-w-7xl items-center justify-between">
        
        {/* Brand Logo */}
        <div className="flex items-center gap-4 sm:gap-6">
          <button
            onClick={() => onNavigate('landing')}
            className="flex items-center gap-2.5 text-left group"
          >
            <div className="w-8 h-8 bg-emerald-500 rounded flex items-center justify-center font-bold text-slate-900 shadow-md shadow-emerald-500/20">
              P
            </div>
            <div>
              <span className="text-lg font-semibold text-white tracking-tight flex items-center gap-1.5">
                {t.appName} <span className="text-emerald-500 font-light italic">Pro</span>
              </span>
            </div>
          </button>

          <div className="hidden lg:block h-4 w-[1px] bg-slate-700 mx-1"></div>

          {/* Desktop Nav Links */}
          <nav className="hidden md:flex items-center gap-4 text-sm font-medium">
            <button
              onClick={() => onNavigate('dashboard')}
              className={`transition-colors pb-0.5 ${
                currentView === 'dashboard'
                  ? 'text-white border-b-2 border-emerald-500 font-semibold'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {t.nav.dashboard}
            </button>
            <button
              onClick={() => onNavigate('course', { courseId: 'beginner' })}
              className={`transition-colors pb-0.5 ${
                currentView === 'course-beginner'
                  ? 'text-white border-b-2 border-emerald-500 font-semibold'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {t.nav.beginner} (18)
            </button>
            <button
              onClick={() => onNavigate('course', { courseId: 'advanced' })}
              className={`transition-colors pb-0.5 ${
                currentView === 'course-advanced'
                  ? 'text-white border-b-2 border-emerald-500 font-semibold'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {t.nav.advanced} (33)
            </button>
            {isAdmin && (
              <button
                onClick={() => onNavigate('admin')}
                className={`flex items-center gap-1.5 transition-colors pb-0.5 ${
                  currentView === 'admin'
                    ? 'text-amber-300 border-b-2 border-amber-500 font-semibold'
                    : 'text-amber-400/80 hover:text-amber-300'
                }`}
              >
                <Shield className="h-3.5 w-3.5" />
                {t.nav.admin}
              </button>
            )}
          </nav>
        </div>

        {/* Right side controls */}
        <div className="flex items-center gap-4 sm:gap-6">
          
          {/* Header Course Progress Indicator */}
          <div className="hidden sm:flex flex-col items-end">
            <div className="flex items-center gap-2 mb-1">
              <span className="text-[10px] uppercase tracking-wider text-slate-500">Curriculum Progress</span>
              <span className="text-[10px] font-bold text-emerald-400">{beginnerStats.percentage}%</span>
            </div>
            <div className="w-28 sm:w-36 h-1 bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-emerald-500 transition-all duration-300 rounded-full"
                style={{ width: `${beginnerStats.percentage}%` }}
              ></div>
            </div>
          </div>

          <div className="flex items-center gap-2 border-l border-slate-800 pl-4 sm:pl-6">
            {/* Language Selector Dropdown */}
            <div className="relative" ref={langRef}>
              <button
                onClick={() => setLangMenuOpen(!langMenuOpen)}
                className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-[#0D1117] px-2.5 py-1.5 text-xs font-semibold text-slate-300 hover:border-slate-700 hover:text-white transition-colors"
                title="Change platform language"
              >
                <span className="text-sm">{currentLangObj.flag}</span>
                <span className="font-mono uppercase">{currentLangObj.code}</span>
                <ChevronDown className="h-3 w-3 text-slate-500" />
              </button>

              {langMenuOpen && (
                <div className="absolute right-0 mt-2 w-44 rounded-xl border border-slate-700 bg-[#161B22] py-1.5 shadow-2xl z-50">
                  <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-800">
                    Language
                  </div>
                  {availableLanguages.map((lang) => (
                    <button
                      key={lang.code}
                      onClick={() => handleLanguageChange(lang.code as LanguageCode)}
                      className={`flex w-full items-center justify-between px-3 py-2 text-xs font-medium transition-colors ${
                        language === lang.code
                          ? 'bg-emerald-500/10 text-emerald-400 font-semibold'
                          : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <span>{lang.flag}</span>
                        <span>{lang.label}</span>
                      </span>
                      {language === lang.code && <Check className="h-3.5 w-3.5 text-emerald-400" />}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* User Account / Auth */}
            {loading ? (
              <div className="h-8 w-20 rounded-lg bg-slate-800/60 animate-pulse" />
            ) : user ? (
              <div className="relative" ref={userRef}>
                <button
                  onClick={() => setUserMenuOpen(!userMenuOpen)}
                  className="flex items-center gap-2 rounded-full bg-slate-800 border border-slate-700 hover:border-slate-600 transition-colors p-0.5 pr-2"
                >
                  <div className="w-7 h-7 rounded-full bg-slate-700 border border-slate-600 flex items-center justify-center">
                    <span className="text-xs font-bold text-white">
                      {user.displayName.slice(0, 2).toUpperCase()}
                    </span>
                  </div>
                  <span className="hidden sm:inline max-w-[100px] truncate text-xs font-medium text-slate-300">
                    {user.displayName}
                  </span>
                  <ChevronDown className="h-3 w-3 text-slate-500" />
                </button>

                {userMenuOpen && (
                  <div className="absolute right-0 mt-2 w-56 rounded-xl border border-slate-700 bg-[#161B22] py-2 shadow-2xl z-50">
                    <div className="px-4 py-2 border-b border-slate-800">
                      <p className="text-xs font-bold text-white truncate">{user.displayName}</p>
                      <p className="text-[11px] text-slate-400 truncate">{user.email}</p>
                      {isAdmin && (
                        <span className="mt-1 inline-flex items-center gap-1 rounded bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-bold text-amber-300 border border-amber-500/30">
                          <Shield className="h-3 w-3" /> Administrator
                        </span>
                      )}
                    </div>

                    <div className="py-1">
                      <button
                        onClick={() => {
                          setUserMenuOpen(false);
                          onNavigate('dashboard');
                        }}
                        className="flex w-full items-center gap-2.5 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white"
                      >
                        <LayoutDashboard className="h-3.5 w-3.5 text-emerald-400" />
                        {t.nav.dashboard}
                      </button>
                      <button
                        onClick={() => {
                          setUserMenuOpen(false);
                          onNavigate('profile');
                        }}
                        className="flex w-full items-center gap-2.5 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white"
                      >
                        <User className="h-3.5 w-3.5 text-sky-400" />
                        {t.nav.profile}
                      </button>
                      {isAdmin && (
                        <button
                          onClick={() => {
                            setUserMenuOpen(false);
                            onNavigate('admin');
                          }}
                          className="flex w-full items-center gap-2.5 px-4 py-2 text-xs font-medium text-amber-300 hover:bg-slate-800"
                        >
                          <Shield className="h-3.5 w-3.5" />
                          {t.nav.admin}
                        </button>
                      )}
                    </div>

                    {isDemoMode && (
                      <div className="border-t border-slate-800 pt-1.5 px-2">
                        <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                          Demo Profiles
                        </div>
                        <button
                          onClick={() => {
                            if (!requestAppNavigation()) return;
                            loginAsDemoStudent();
                            setUserMenuOpen(false);
                          }}
                          className="flex w-full items-center gap-2 rounded px-2 py-1 text-[11px] text-slate-300 hover:bg-slate-800"
                        >
                          <User className="h-3 w-3 text-emerald-400" />
                          Demo Student
                        </button>
                        <button
                          onClick={() => {
                            if (!requestAppNavigation()) return;
                            loginAsDemoAdmin();
                            setUserMenuOpen(false);
                          }}
                          className="flex w-full items-center gap-2 rounded px-2 py-1 text-[11px] text-slate-300 hover:bg-slate-800"
                        >
                          <Shield className="h-3 w-3 text-amber-400" />
                          Demo Admin (CMS)
                        </button>
                      </div>
                    )}

                    <div className="border-t border-slate-800 mt-2 pt-1">
                      <button
                        onClick={() => {
                          if (!requestAppNavigation()) return;
                          setUserMenuOpen(false);
                          logout();
                        }}
                        className="flex w-full items-center gap-2.5 px-4 py-2 text-xs font-medium text-rose-400 hover:bg-rose-950/40"
                      >
                        <LogOut className="h-3.5 w-3.5" />
                        {t.nav.signOut}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  onClick={onOpenAuth}
                  className="rounded-lg border border-slate-700 bg-[#0D1117] px-3.5 py-1.5 text-xs font-semibold text-slate-300 hover:bg-slate-800 hover:text-white transition-colors"
                >
                  {t.nav.signIn}
                </button>
                <button
                  onClick={onOpenAuth}
                  className="rounded-lg bg-emerald-500 px-3.5 py-1.5 text-xs font-bold text-slate-900 hover:bg-emerald-400 shadow-md shadow-emerald-500/20 transition-colors"
                >
                  {t.nav.signUp}
                </button>
              </div>
            )}

            {/* Mobile hamburger */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="md:hidden flex h-8 w-8 items-center justify-center rounded-lg border border-slate-800 bg-[#0D1117] text-slate-300"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden fixed top-16 left-0 right-0 border-b border-slate-800 bg-[#161B22] px-4 py-4 space-y-2 z-50">
          <button
            onClick={() => {
              onNavigate('dashboard');
              setMobileMenuOpen(false);
            }}
            className="block w-full text-left py-2 text-sm font-medium text-slate-200 hover:text-emerald-400"
          >
            {t.nav.dashboard}
          </button>
          <button
            onClick={() => {
              onNavigate('course', { courseId: 'beginner' });
              setMobileMenuOpen(false);
            }}
            className="block w-full text-left py-2 text-sm font-medium text-slate-200 hover:text-emerald-400"
          >
            {t.nav.beginner} (18 Modules)
          </button>
          <button
            onClick={() => {
              onNavigate('course', { courseId: 'advanced' });
              setMobileMenuOpen(false);
            }}
            className="block w-full text-left py-2 text-sm font-medium text-slate-200 hover:text-indigo-400"
          >
            {t.nav.advanced} (33 Modules)
          </button>
          {isAdmin && (
            <button
              onClick={() => {
                onNavigate('admin');
                setMobileMenuOpen(false);
              }}
              className="block w-full text-left py-2 text-sm font-medium text-amber-300"
            >
              {t.nav.admin}
            </button>
          )}
          <button
            onClick={() => {
              onNavigate('profile');
              setMobileMenuOpen(false);
            }}
            className="block w-full text-left py-2 text-sm font-medium text-slate-200"
          >
            {t.nav.profile}
          </button>
        </div>
      )}
    </header>
  );
};
