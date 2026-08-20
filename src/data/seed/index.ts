import { CourseData, ModuleData } from '../../types';
import { SEED_COURSES } from './courses';
import { BEGINNER_SEED_MODULES } from './beginnerModules';
import { ADVANCED_SEED_MODULES } from './advancedModules';

export { SEED_COURSES } from './courses';
export { BEGINNER_SEED_MODULES } from './beginnerModules';
export { ADVANCED_SEED_MODULES } from './advancedModules';

export const ALL_SEED_MODULES: ModuleData[] = [
  ...BEGINNER_SEED_MODULES,
  ...ADVANCED_SEED_MODULES,
];

export function getSeedModulesByCourse(courseId: 'beginner' | 'advanced'): ModuleData[] {
  return courseId === 'beginner' ? BEGINNER_SEED_MODULES : ADVANCED_SEED_MODULES;
}

export function getSeedModuleById(id: string): ModuleData | undefined {
  return ALL_SEED_MODULES.find((m) => m.id === id);
}
