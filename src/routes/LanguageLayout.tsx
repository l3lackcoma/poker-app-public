import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, useLocation, Outlet, Navigate } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';
import { CourseId } from '../types';
import { getLanguageDefinition, isSupportedLanguage } from '../content/languages';
import { Navbar } from '../components/layout/Navbar';
import { Footer } from '../components/layout/Footer';
import { AuthModal } from '../components/auth/AuthModal';
import { requestAppNavigation } from '../admin/curriculumEditorState';

export const LanguageLayout: React.FC = () => {
  const { lang } = useParams<{ lang: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const { language, setLanguage, direction } = useLanguage();
  const [authModalOpen, setAuthModalOpen] = useState(false);

  useEffect(() => {
    const routeState = location.state as { authRequired?: boolean } | null;
    if (routeState?.authRequired) {
      setAuthModalOpen(true);
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [location.pathname, location.state, navigate]);

  // Validate language param
  const isValidLang = isSupportedLanguage(lang);
  const routeDirection = isValidLang ? getLanguageDefinition(lang).direction : direction;

  // Sync route lang param with LanguageContext
  useEffect(() => {
    if (isValidLang && lang !== language) {
      setLanguage(lang);
    }
  }, [lang, isValidLang, language, setLanguage]);

  if (!isValidLang) {
    // Redirect invalid lang code to preferred or default 'en'
    const cleanPath = location.pathname.replace(/^\/[^/]+/, `/${language || 'en'}`);
    return <Navigate to={cleanPath || `/${language || 'en'}`} replace />;
  }

  // Derive current view for Navbar active state
  const pathname = location.pathname;
  let currentView = 'landing';
  if (pathname.includes('/dashboard')) currentView = 'dashboard';
  else if (pathname.includes('/course/beginner/module/')) currentView = 'module';
  else if (pathname.includes('/course/advanced/module/')) currentView = 'module';
  else if (pathname.includes('/course/beginner')) currentView = 'course-beginner';
  else if (pathname.includes('/course/advanced')) currentView = 'course-advanced';
  else if (pathname.includes('/profile')) currentView = 'profile';
  else if (pathname.includes('/admin')) currentView = 'admin';

  const isModulePage = pathname.includes('/module/');

  // Standardized router-backed navigation handler
  const handleNavigate = (view: string, params?: Record<string, string>) => {
    if (!requestAppNavigation()) return;
    const activeLang = lang || language || 'en';
    if (view === 'landing' || view === 'home') {
      navigate(`/${activeLang}`);
    } else if (view === 'dashboard') {
      navigate(`/${activeLang}/dashboard`);
    } else if (view === 'course') {
      const cId = params?.courseId || 'beginner';
      navigate(`/${activeLang}/course/${cId}`);
    } else if (view === 'module') {
      const mId = params?.moduleId || 'beginner-01';
      const cId = params?.courseId || (mId.startsWith('advanced') ? 'advanced' : 'beginner');
      navigate(`/${activeLang}/course/${cId}/module/${mId}`);
    } else if (view === 'profile') {
      navigate(`/${activeLang}/profile`);
    } else if (view === 'admin') {
      navigate(`/${activeLang}/admin`);
    } else {
      navigate(`/${activeLang}`);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div
      lang={lang}
      dir={routeDirection}
      data-language-direction={routeDirection}
      className="flex min-h-screen flex-col bg-[#0B0E14] text-start text-slate-300 font-sans antialiased selection:bg-emerald-500 selection:text-slate-900"
    >
      <Navbar
        currentView={currentView}
        onNavigate={handleNavigate}
        onOpenAuth={() => setAuthModalOpen(true)}
      />

      <main className="flex-1">
        <Outlet context={{ onNavigate: handleNavigate, onOpenAuth: () => setAuthModalOpen(true) }} />
      </main>

      {!isModulePage && <Footer onNavigate={handleNavigate} />}

      <AuthModal isOpen={authModalOpen} onClose={() => setAuthModalOpen(false)} />
    </div>
  );
};
