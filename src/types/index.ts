/**
 * Core TypeScript definitions for Poker Academy Multilingual Learning Platform
 */

import type {
  BlockType,
  ContentBlock,
  DividerBlockData,
  HeadingBlockData,
  ImageBlockData,
  InfographicBlockData,
  InteractiveExampleBlockData,
  KeyConceptBlockData,
  PokerTipBlockData,
  SummaryBlockData,
  TextBlockData,
  WarningBlockData,
} from '../content/schemas';
import type {
  ContentAccess,
  CourseId,
} from '../content/model';
import type { LanguageCode } from '../content/languages';

export type {
  BlockType,
  ContentAccess,
  ContentBlock,
  CourseId,
  DividerBlockData,
  HeadingBlockData,
  ImageBlockData,
  InfographicBlockData,
  InteractiveExampleBlockData,
  KeyConceptBlockData,
  LanguageCode,
  PokerTipBlockData,
  SummaryBlockData,
  TextBlockData,
  WarningBlockData,
};

export type ModuleStatus = 'not_started' | 'in_progress' | 'completed';

export interface ModuleData {
  id: string; // Stable ID: 'beginner-01', 'advanced-14'
  courseId: CourseId;
  moduleNumber: number;
  slug?: string;
  title: string;
  description: string;
  estimatedMinutes: number;
  difficulty?: 'beginner' | 'intermediate' | 'advanced' | string;
  published?: boolean;
  isPublished?: boolean;
  access?: ContentAccess;
  order: number;
  tags?: string[];
  blocks: ContentBlock[];
  language?: LanguageCode;
  revisionId?: string;
  revisionNumber?: number;
  checksum?: string;
}

export interface ModuleSummary {
  id: string;
  courseId: CourseId;
  moduleNumber: number;
  order: number;
  estimatedMinutes: number;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  access: ContentAccess;
  language: LanguageCode;
  title: string;
  description: string;
  slug: string;
  publishedRevisionId: string | null;
  published: boolean;
  isPublished: boolean;
  hasInteractive?: boolean;
  translationStatus: 'published' | 'missing';
}

export interface CourseData {
  id: CourseId;
  title: string;
  description: string;
  totalModules: number;
  level: 'Beginner' | 'Advanced' | 'Specialization';
  estimatedHours: number;
  badge: string;
  iconName: string;
  color: string;
  prerequisites?: string[];
  sequentialOnly?: boolean; // Course setting
  published?: boolean;
  access?: ContentAccess;
  language?: LanguageCode;
  revision?: number;
}

export interface ModuleProgressRecord {
  moduleId: string; // Stable ID: 'beginner-01', 'advanced-14'
  courseId: CourseId;
  status: ModuleStatus; // 'not_started' | 'in_progress' | 'completed'
  percentage: number; // 0 - 100
  startedAt: string;
  completedAt?: string;
  lastVisitedAt: string;
  updatedAt: string;
}

export type UserProgressRecord = ModuleProgressRecord;

export interface UserLearningState {
  userId: string;
  lastActiveCourse?: CourseId;
  lastActiveModuleId?: string;
  completedModuleIds: string[];
  inProgressModuleIds: string[];
  progressByModule: Record<string, ModuleProgressRecord>;
  streakDays: number;
  bookmarkedModuleIds: string[];
  updatedAt: string;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  preferredLanguage: LanguageCode;
  isAdmin?: boolean;
  createdAt: string;
}

export interface CourseSettings {
  beginnerSequential: boolean;
  advancedSequential: boolean;
}
