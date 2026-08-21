import { CourseData } from '../../types';

export const SEED_COURSES: Record<string, CourseData> = {
  beginner: {
    id: 'beginner',
    title: 'Beginner Poker Fundamentals',
    description: 'Master Texas Hold’em mechanics, official hand rankings, table positions, and foundational preflop strategies to build a winning edge.',
    totalModules: 18,
    level: 'Beginner',
    estimatedHours: 8,
    badge: '18 Modules',
    iconName: 'Spade',
    color: 'emerald',
    prerequisites: ['No prior poker knowledge required'],
    sequentialOnly: false,
    published: true,
    access: 'authenticated',
  },
  advanced: {
    id: 'advanced',
    title: 'Advanced Poker Theory & GTO',
    description: 'Deep dive into Game Theory Optimal (GTO) play, 3-bet/4-bet range matrices, pot odds calculation, polarized betting, and river exploitation.',
    totalModules: 33,
    level: 'Advanced',
    estimatedHours: 24,
    badge: '33 Modules',
    iconName: 'Crown',
    color: 'indigo',
    prerequisites: ['Proficiency with fundamental rules and pot calculations'],
    sequentialOnly: false,
    published: true,
    access: 'authenticated',
  },
};
