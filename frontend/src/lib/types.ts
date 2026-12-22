// Match these exactly to the backend Pydantic schemas

export interface AuthUser {
  id: string;
  email: string;
  username: string;
  level: number;
  total_xp: number;
  rank: string;
  momentum_days: number;
  attributes: Record<string, number>;
  onboarding_completed: boolean;
  timezone: string;
}

export interface PlayerStats {
  id: string;
  username: string;
  email: string;
  level: number;
  total_xp: number;
  current_level_xp: number;
  xp_for_next_level: number;
  progress_pct: number;
  rank: string;
  promoted_early: boolean;
  momentum_days: number;
  momentum_multiplier: number;
  momentum_tier: string;
  next_tier_days: number | null;
  attributes: Record<string, number>;
  today_xp: number;
  quote: { quote: string; source: string };
  onboarding_completed: boolean;
  timezone: string;
}

export interface ActivityCreate {
  category: "STUDY" | "FITNESS" | "HOBBY";
  activity_name: string;
  count: number;
  duration_minutes?: number | null;
  difficulty?: "EASY" | "MEDIUM" | "HARD" | null;
  activity_date?: string | null;
}

export interface ActivityPreviewResponse {
  base_xp: number;
  momentum_multiplier: number;
  total_xp: number;
  attribute_gains: Record<string, number>;
}

export interface ActivityResponse {
  id: string;
  category: string;
  activity_name: string;
  count: number;
  duration_minutes: number | null;
  difficulty: string | null;
  base_xp: number;
  momentum_multiplier: number;
  total_xp_earned: number;
  attribute_gains: Record<string, number>;
  activity_date: string;
}

export interface AchievementEarned {
  key: string;
  title: string;
  icon: string;
  xp_reward: number;
}

export interface ActivityLogResult {
  activity: ActivityResponse;
  new_total_xp: number;
  new_level: number;
  new_rank: string;
  level_up: boolean;
  rank_up: boolean;
  new_momentum_days: number;
  new_momentum_multiplier: number;
  new_attributes: Record<string, number>;
  achievements_earned: AchievementEarned[];
  quests_completed: string[];
}

export interface QuestTemplate {
  id: string;
  quest_type: string;
  title: string;
  description: string;
  category: string;
  target_count: number | null;
  target_minutes: number | null;
  xp_reward: number;
  attribute_reward: Record<string, number> | null;
  difficulty_tag: string | null;
}

export interface UserQuest {
  id: string;
  quest_type: string;
  progress: number;
  target: number;
  completed: boolean;
  xp_earned: number;
  assigned_date: string;
  due_date: string;
  completed_at: string | null;
  template: QuestTemplate;
}

export interface ProgressSummary {
  total_study_minutes: number;
  total_gym_sessions: number;
  total_hobby_minutes: number;
  dsa_problems_solved: number;
  longest_momentum: number;
  current_momentum_days: number;
  total_activities: number;
  total_xp: number;
  level: number;
  rank: string;
  days_active: number;
}

export interface XPHistoryPoint {
  date: string;
  xp: number;
}

export interface CategoryBreakdown {
  category: string;
  total_minutes: number;
  total_count: number;
  total_xp: number;
}

export type Category = "STUDY" | "FITNESS" | "HOBBY";
export type Difficulty = "EASY" | "MEDIUM" | "HARD";
export type Rank = "E" | "D" | "C" | "B" | "A" | "S" | "SS";

export interface AchievementDef {
  id: string;
  key: string;
  title: string;
  description: string;
  icon: string;
  xp_reward: number;
}

export interface UserAchievement {
  id: string;
  earned_at: string;
  achievement_def: AchievementDef;
}

export type ExperienceLevel = "beginner" | "intermediate" | "advanced";
export type GymGoal =
  | "strength"
  | "hypertrophy"
  | "fat_loss"
  | "endurance"
  | "general_fitness";

export interface OptionItem {
  key: string;
  label: string;
}

export interface SubjectPreference {
  key: string;
  label: string;
  is_custom: boolean;
  current_level: ExperienceLevel;
  goal: string;
  target: string;
}

export interface HobbyPreference {
  key: string;
  label: string;
  is_custom: boolean;
  current_level: ExperienceLevel;
  goal: string;
}

export interface UserPreferences {
  onboarding_completed?: boolean;
  timezone: string;
  goals: string[];
  identity_target: string;
  academic_subjects: SubjectPreference[];
  gym_experience: ExperienceLevel;
  gym_goal: GymGoal;
  equipment: string[];
  gym_days_per_week: number;
  gym_session_minutes: number;
  injuries: string[];
  weekly_split: Record<string, string>;
  hobbies: HobbyPreference[];
  curiosities: string[];
  dislikes: string[];
  daily_time_minutes: number;
}

export interface OnboardingCatalog {
  goals: OptionItem[];
  academic_subjects: OptionItem[];
  gym_experience: OptionItem[];
  gym_goals: OptionItem[];
  equipment: OptionItem[];
  injuries: OptionItem[];
  split_options: OptionItem[];
  default_weekly_split: Record<string, string>;
  hobbies: OptionItem[];
  curiosities: OptionItem[];
  dislikes: OptionItem[];
  experience_levels: OptionItem[];
  safety_note: string;
}
