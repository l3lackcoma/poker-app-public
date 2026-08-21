/**
 * Core TypeScript definitions for Poker Academy Multilingual Learning Platform
 */

export type CourseId = 'beginner' | 'advanced';

export type ModuleStatus = 'not_started' | 'in_progress' | 'completed';

export type LanguageCode = 'en' | 'de' | 'es' | 'fr';

// Reserved for future authorization tiers. Only authenticated access is used today.
export type ContentAccess = 'public' | 'authenticated' | 'premium';

export type BlockType =
  | 'text'
  | 'heading'
  | 'image'
  | 'infographic'
  | 'interactive-example'
  | 'poker-tip'
  | 'warning'
  | 'key-concept'
  | 'summary'
  | 'divider';

// Individual block schemas
export interface TextBlockData {
  id: string;
  type: 'text';
  content: string; // Markdown or rich HTML formatted string
  order: number;
}

export interface HeadingBlockData {
  id: string;
  type: 'heading';
  level: 1 | 2 | 3;
  title: string;
  subtitle?: string;
  order: number;
}

export interface ImageBlockData {
  id: string;
  type: 'image';
  src: string;
  alt: string;
  caption?: string;
  order: number;
}

export interface InfographicBlockData {
  id: string;
  type: 'infographic';
  infographicType: 'hand_ranks' | 'positions_table' | 'pot_odds_matrix' | 'range_chart' | 'custom';
  title: string;
  data?: Record<string, unknown>;
  caption?: string;
  order: number;
}

export interface InteractiveExampleBlockData {
  id: string;
  type: 'interactive-example';
  exampleId: string;
  htmlPath: string; // E.g. /interactive/beginner/module-03/position-decision/index.html
  title: string;
  description: string;
  height?: number; // default e.g. 500
  question?: string;
  scenarioCards?: string[]; // e.g. ['As', 'Ks']
  tablePosition?: string; // e.g. 'BTN', 'UTG', 'CO'
  explanation?: string;
  order: number;
}

export interface PokerTipBlockData {
  id: string;
  type: 'poker-tip';
  title?: string;
  tip: string;
  authorNote?: string;
  order: number;
}

export interface WarningBlockData {
  id: string;
  type: 'warning';
  title?: string;
  message: string;
  order: number;
}

export interface KeyConceptBlockData {
  id: string;
  type: 'key-concept';
  concept: string;
  takeaway: string;
  order: number;
}

export interface SummaryBlockData {
  id: string;
  type: 'summary';
  title?: string;
  bullets: string[];
  order: number;
}

export interface DividerBlockData {
  id: string;
  type: 'divider';
  style?: 'subtle' | 'line' | 'cards';
  order: number;
}

export type ContentBlock =
  | TextBlockData
  | HeadingBlockData
  | ImageBlockData
  | InfographicBlockData
  | InteractiveExampleBlockData
  | PokerTipBlockData
  | WarningBlockData
  | KeyConceptBlockData
  | SummaryBlockData
  | DividerBlockData;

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
}

export interface CourseData {
  id: CourseId;
  title: string;
  description: string;
  totalModules: number;
  level: 'Beginner' | 'Advanced';
  estimatedHours: number;
  badge: string;
  iconName: string;
  color: string;
  prerequisites?: string[];
  sequentialOnly?: boolean; // Course setting
  published?: boolean;
  access?: ContentAccess;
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
