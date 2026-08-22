import { CourseId, ModuleData } from '../../types';
import { BEGINNER_SEED_MODULES } from './beginnerModules';
import { ADVANCED_SEED_MODULES } from './advancedModules';
import { CASH_SEED_MODULES, LIVE_SEED_MODULES, TOURNAMENT_SEED_MODULES } from './specializationModules';

export { SEED_COURSES } from './courses';
export { CURRICULUM_CATALOG, CURRICULUM_TOTAL_MODULES } from './curriculumCatalog';
export { BEGINNER_SEED_MODULES } from './beginnerModules';
export { ADVANCED_SEED_MODULES } from './advancedModules';
export { CASH_SEED_MODULES, LIVE_SEED_MODULES, TOURNAMENT_SEED_MODULES } from './specializationModules';

export const ALL_SEED_MODULES: ModuleData[] = [
  ...BEGINNER_SEED_MODULES,
  ...ADVANCED_SEED_MODULES,
  ...TOURNAMENT_SEED_MODULES,
  ...CASH_SEED_MODULES,
  ...LIVE_SEED_MODULES,
];

export function getSeedModulesByCourse(courseId: CourseId): ModuleData[] {
  return ALL_SEED_MODULES.filter((module) => module.courseId === courseId);
}

export function getSeedModuleById(id: string): ModuleData | undefined {
  return ALL_SEED_MODULES.find((module) => module.id === id);
}
