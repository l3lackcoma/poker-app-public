import React from 'react';
import {
  Routes,
  Route,
  Navigate,
  useParams,
  useOutletContext,
} from 'react-router-dom';
import { CourseId } from '../types';
import { useLanguage } from '../context/LanguageContext';
import { LanguageLayout } from './LanguageLayout';
import { LandingPage } from '../pages/LandingPage';
import { DashboardPage } from '../pages/DashboardPage';
import { CourseOverviewPage } from '../pages/CourseOverviewPage';
import { ModuleViewerPage } from '../pages/ModuleViewerPage';
import { AdminPage } from '../pages/AdminPage';
import { ProfilePage } from '../pages/ProfilePage';

interface OutletContextType {
  onNavigate: (view: string, params?: Record<string, string>) => void;
  onOpenAuth: () => void;
}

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

  const validCourseId: CourseId =
    courseId === 'advanced' || courseId === 'beginner'
      ? (courseId as CourseId)
      : ('invalid' as CourseId);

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
  const validCourseId: CourseId =
    courseId === 'advanced' || targetModuleId.startsWith('advanced')
      ? 'advanced'
      : 'beginner';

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
        <Route path="dashboard" element={<DashboardRoute />} />
        <Route path="course/:courseId" element={<CourseOverviewRoute />} />
        <Route
          path="course/:courseId/module/:moduleId"
          element={<ModuleViewerRoute />}
        />
        <Route path="profile" element={<ProfileRoute />} />
        <Route path="admin" element={<AdminRoute />} />
      </Route>

      {/* Fallback */}
      <Route path="*" element={<Navigate to={`/${language || 'en'}`} replace />} />
    </Routes>
  );
};
