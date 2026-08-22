import React from 'react';
import {
  Routes,
  Route,
  Navigate,
  useParams,
  useOutletContext,
  useLocation,
} from 'react-router-dom';
import { CourseId } from '../types';
import { isCourseId, parseStableModuleId } from '../content/model';
import { useLanguage } from '../context/LanguageContext';
import { LanguageLayout } from './LanguageLayout';
import { LandingPage } from '../pages/LandingPage';
import { DashboardPage } from '../pages/DashboardPage';
import { CourseOverviewPage } from '../pages/CourseOverviewPage';
import { ModuleViewerPage } from '../pages/ModuleViewerPage';
import { AdminPage } from '../pages/AdminPage';
import { ProfilePage } from '../pages/ProfilePage';
import { useAuth } from '../context/AuthContext';

interface OutletContextType {
  onNavigate: (view: string, params?: Record<string, string>) => void;
  onOpenAuth: () => void;
}

const RouteLoading: React.FC = () => (
  <div className="flex min-h-[50vh] items-center justify-center text-sm text-slate-400">
    Checking access…
  </div>
);

const RequireAuthenticated: React.FC<{ children: React.ReactElement }> = ({ children }) => {
  const { isAuthenticated, loading } = useAuth();
  const { lang } = useParams<{ lang: string }>();
  const location = useLocation();

  if (loading) return <RouteLoading />;
  if (!isAuthenticated) {
    return (
      <Navigate
        to={`/${lang || 'en'}`}
        replace
        state={{ authRequired: true, from: location.pathname }}
      />
    );
  }
  return children;
};

const RequireAdmin: React.FC<{ children: React.ReactElement }> = ({ children }) => {
  const { isAuthenticated, isAdmin, loading } = useAuth();
  const { lang } = useParams<{ lang: string }>();

  if (loading) return <RouteLoading />;
  if (!isAuthenticated) {
    return <Navigate to={`/${lang || 'en'}`} replace state={{ authRequired: true }} />;
  }
  if (!isAdmin) {
    return <Navigate to={`/${lang || 'en'}/dashboard`} replace />;
  }
  return children;
};

const LandingRoute: React.FC = () => {
  const { onNavigate, onOpenAuth } = useOutletContext<OutletContextType>();
  return <LandingPage onNavigate={onNavigate} onOpenAuth={onOpenAuth} />;
};

const DashboardRoute: React.FC = () => {
  const { onNavigate, onOpenAuth } = useOutletContext<OutletContextType>();
  return <DashboardPage onNavigate={onNavigate} onOpenAuth={onOpenAuth} />;
};

const CourseOverviewRoute: React.FC = () => {
  const { courseId } = useParams<{ courseId: string }>();
  const { onNavigate } = useOutletContext<OutletContextType>();

  const validCourseId: CourseId = isCourseId(courseId)
    ? courseId
    : 'beginner';

  return (
    <CourseOverviewPage
      courseId={validCourseId}
      onNavigate={onNavigate}
      onOpenModule={(moduleId) =>
        onNavigate('module', { moduleId, courseId: validCourseId })
      }
    />
  );
};

const ModuleViewerRoute: React.FC = () => {
  const { courseId, moduleId } = useParams<{
    courseId: string;
    moduleId: string;
  }>();
  const { onNavigate } = useOutletContext<OutletContextType>();

  const targetModuleId = moduleId || '';
  const parsedModule = parseStableModuleId(targetModuleId);
  const validCourseId: CourseId = parsedModule?.courseId ?? (isCourseId(courseId) ? courseId : 'beginner');

  return (
    <ModuleViewerPage
      moduleId={targetModuleId}
      onNavigate={onNavigate}
      onSelectModule={(newModuleId) =>
        onNavigate('module', { moduleId: newModuleId, courseId: validCourseId })
      }
    />
  );
};

const ProfileRoute: React.FC = () => {
  const { onNavigate } = useOutletContext<OutletContextType>();
  return <ProfilePage onNavigate={onNavigate} />;
};

const AdminRoute: React.FC = () => {
  const { onNavigate } = useOutletContext<OutletContextType>();
  return <AdminPage onNavigate={onNavigate} />;
};

const RootRedirect: React.FC = () => {
  const { language } = useLanguage();
  return <Navigate to={`/${language || 'en'}`} replace />;
};

export const AppRoutes: React.FC = () => {
  const { language } = useLanguage();

  return (
    <Routes>
      {/* Root redirect to current selected language */}
      <Route path="/" element={<RootRedirect />} />

      {/* Language parameterized tree */}
      <Route path="/:lang" element={<LanguageLayout />}>
        <Route index element={<LandingRoute />} />
        <Route path="dashboard" element={<RequireAuthenticated><DashboardRoute /></RequireAuthenticated>} />
        <Route path="course/:courseId" element={<RequireAuthenticated><CourseOverviewRoute /></RequireAuthenticated>} />
        <Route
          path="course/:courseId/module/:moduleId"
          element={<RequireAuthenticated><ModuleViewerRoute /></RequireAuthenticated>}
        />
        <Route path="profile" element={<RequireAuthenticated><ProfileRoute /></RequireAuthenticated>} />
        <Route path="admin" element={<RequireAdmin><AdminRoute /></RequireAdmin>} />
      </Route>

      {/* Fallback */}
      <Route path="*" element={<Navigate to={`/${language || 'en'}`} replace />} />
    </Routes>
  );
};
