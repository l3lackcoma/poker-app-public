import { CURRICULUM_CATALOG } from './curriculumCatalog';
import { modulesForCourse } from './moduleFactory';

export const BEGINNER_SEED_MODULES = modulesForCourse(CURRICULUM_CATALOG, 'beginner');
