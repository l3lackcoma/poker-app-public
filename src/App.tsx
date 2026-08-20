import React, { useState, useEffect } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LanguageProvider, useLanguage } from './context/LanguageContext';
import { CourseProvider, useCourse } from './context/CourseContext';
import { Navbar } from './components/layout/Navbar';
import { Footer } from './components/layout/Footer';
import { AuthModal } from './components/auth/AuthModal';
import { LandingPage } from './pages/LandingPage';
import { DashboardPage } from './pages/DashboardPage';
import { CourseOverviewPage } from './pages/CourseOverviewPage';
import { ModuleViewerPage } from './pages/ModuleViewerPage';
import { AdminPage } from './pages/AdminPage';
import { ProfilePage } from './pages/ProfilePage';
import { CourseId } from './types';

function MainApp() {
  const { user, isAdmin } = useAuth();
  const { t } = useLanguage();

  // Navigation State
  const [currentView, setCurrentView] = useState<string>(() => {
    // Default to dashboard if logged in, or landing
    return 'landing';
  });

  const [activeCourseId, setActiveCourseId] = useState<CourseId>('beginner');
  const [activeModuleId, setActiveModuleId] = useState<string>('beginner-01');
  const [authModalOpen, setAuthModalOpen] = useState(false);

  // Sync navigation
  const handleNavigate = (view: string, params?: Record<string, string>) => {
    if (view === 'course') {
      if (params?.courseId) {
        setActiveCourseId(params.courseId as CourseId);
      }
      setCurrentView('course');
    } else if (view === 'module') {
      if (params?.moduleId) {
        setActiveModuleId(params.moduleId);
      }
      setCurrentView('module');
    } else {
      setCurrentView(view);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenModule = (moduleId: string) => {
    setActiveModuleId(moduleId);
    setCurrentView('module');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#0B0E14] text-slate-300 font-sans antialiased selection:bg-emerald-500 selection:text-slate-900">
      {/* Header */}
      <Navbar
        currentView={
          currentView === 'course'
            ? `course-${activeCourseId}`
            : currentView
        }
        onNavigate={handleNavigate}
        onOpenAuth={() => setAuthModalOpen(true)}
      />

      {/* Main View Router */}
      <div className="flex-1">
        {currentView === 'landing' && (
          <LandingPage
            onNavigate={handleNavigate}
            onOpenAuth={() => setAuthModalOpen(true)}
          />
        )}

        {currentView === 'dashboard' && (
          <DashboardPage
            onNavigate={handleNavigate}
            onOpenAuth={() => setAuthModalOpen(true)}
          />
        )}

        {currentView === 'course' && (
          <CourseOverviewPage
            courseId={activeCourseId}
            onNavigate={handleNavigate}
            onOpenModule={handleOpenModule}
          />
        )}

        {currentView === 'module' && (
          <ModuleViewerPage
            moduleId={activeModuleId}
            onNavigate={handleNavigate}
            onSelectModule={handleOpenModule}
          />
        )}

        {currentView === 'admin' && (
          <AdminPage onNavigate={handleNavigate} />
        )}

        {currentView === 'profile' && (
          <ProfilePage onNavigate={handleNavigate} />
        )}
      </div>

      {/* Footer (hidden on module viewer to maintain distraction-free study space) */}
      {currentView !== 'module' && (
        <Footer onNavigate={handleNavigate} />
      )}

      {/* Authentication Modal */}
      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
      />
    </div>
  );
}

export function App() {
  return (
    <AuthProvider>
      <LanguageProvider>
        <CourseProvider>
          <MainApp />
        </CourseProvider>
      </LanguageProvider>
    </AuthProvider>
  );
}

export default App;
