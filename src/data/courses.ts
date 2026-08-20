/**
 * Canonical Curriculum Data Exporter
 * Re-exports seed course structures and all 51 curriculum modules
 */
import { CourseData, ModuleData } from '../types';
import { SEED_COURSES, ALL_SEED_MODULES } from './seed';

export const COURSES: Record<string, CourseData> = SEED_COURSES;
export const INITIAL_MODULES: ModuleData[] = ALL_SEED_MODULES;
