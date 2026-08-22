import { CURRICULUM_CATALOG } from './curriculumCatalog';
import { modulesForCourse } from './moduleFactory';

export const TOURNAMENT_SEED_MODULES = modulesForCourse(CURRICULUM_CATALOG, 'tournament');
export const CASH_SEED_MODULES = modulesForCourse(CURRICULUM_CATALOG, 'cash');
export const LIVE_SEED_MODULES = modulesForCourse(CURRICULUM_CATALOG, 'live');
