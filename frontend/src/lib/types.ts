// Match these exactly to the backend Pydantic schemas

export type QuestSection = "GYM" | "ACADEMICS" | "HOBBIES" | "FRONTIER";
export type Category = "STUDY" | "FITNESS" | "HOBBY";
export type Difficulty = "EASY" | "MEDIUM" | "HARD";
export type Rank = "E" | "D" | "C" | "B" | "A" | "S" | "SS";
export type ExperienceLevel = "beginner" | "intermediate" | "advanced";
export type ThemeKey =
  | "abyssal_aether"
  | "crimson_eclipse"
  | "jade_tempest"
  | "ivory_cobalt_crest"
  | "astral_airy_blue"
  | "iron_bastion_lava"
  | "petal_horizon_sakura";
export type GymGoal =
  | "strength"
  | "hypertrophy"
  | "fat_loss"
  | "endurance"
  | "general_fitness";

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
  theme?: ThemeKey;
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
  theme?: ThemeKey;
}

export interface ExerciseSetInput {
  reps: number;
  weight_kg?: number | null;
  rir?: number | null;
}

export interface ExerciseLogInput {
  exercise_key: string;
  exercise_name: string;
  sets_data: ExerciseSetInput[];
}

export interface ActivityCreate {
  category: Category;
  activity_name: string;
  count: number;
  duration_minutes?: number | null;
  difficulty?: Difficulty | null;
  activity_date?: string | null;
  link_quest_id?: string | null;
  create_separate?: boolean;
  exercise_logs?: ExerciseLogInput[] | null;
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

export interface QuestMatchCandidate {
  id: string;
  section: string | null;
  title: string;
  estimated_minutes: number | null;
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
  quest_bonus_xp: number;
  daily_bonus_xp: number;
  achievements_xp: number;
  total_xp_gained: number;
  linked_quest_id: string | null;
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
  section?: string | null;
  topic_tag?: string | null;
}

export interface GymExercisePayload {
  key: string;
  name: string;
  primary_group: string;
  muscle_groups: string[];
  movement_pattern: string;
  is_main_lift: boolean;
  sets: number;
  reps: string;
  reps_min: number;
  reps_max: number;
  rep_unit: string;
  rest_seconds: number;
  target_rir: number;
  suggested_weight_kg: number | null;
  effort_guidance: string;
  form_cues: string[];
  easier_substitute_key: string | null;
  easier_substitute: string;
  progression_note: string;
  estimated_minutes: number;
}

export interface QuestPayload {
  title?: string;
  description?: string;
  category?: string;
  difficulty_tag?: string | null;
  estimated_minutes?: number;
  xp_reward?: number;
  activity_name?: string;
  topic_tag?: string;
  task?: string;
  expected_output?: string;
  done_criteria?: string;
  subject_or_hobby?: string;
  subject_or_hobby_label?: string;
  target_count?: number;
  // Gym-specific fields
  is_rest_day?: boolean;
  limited_safe_options?: boolean;
  alternative_focus?: boolean;
  injury_guidance?: string | null;
  safety_note?: string;
  budget_note?: string | null;
  split_key?: string;
  split_label?: string;
  weekday?: string;
  warmup_minutes?: number;
  cooldown_minutes?: number;
  warm_up?: string[];
  cool_down?: string[];
  exercises?: GymExercisePayload[];
  // Frontier-specific fields
  frontier_key?: string;
  duration_days?: number;
  attribute_reward?: Record<string, number>;
}

export interface FrontierMilestoneState {
  index: number;
  title: string;
  expected_output: string;
  done_criteria: string;
  xp_reward: number;
  completed: boolean;
  completed_at: string | null;
}

export interface UserQuest {
  id: string;
  quest_type: string;
  section: string | null;
  topic_tag: string | null;
  status: string;
  progress: number;
  target: number;
  completed: boolean;
  completion_ratio: number;
  xp_earned: number;
  xp_awarded: boolean;
  assigned_date: string;
  due_date: string;
  started_at: string | null;
  completed_at: string | null;
  payload: QuestPayload | null;
  milestone_state: FrontierMilestoneState[] | null;
  completed_exercises: string[] | null;
  linked_activity_id: string | null;
  template: QuestTemplate | null;
  // Server-calculated real XP breakdown
  estimated_activity_xp: number;
  quest_bonus_xp: number;
  estimated_total_xp: number;
  milestone_xp_total: number;
  completion_bonus_xp: number;
  activity_xp_earned: number;
  total_xp_earned: number;
}

export interface TimeBudget {
  daily_time_minutes: number;
  allocated: Record<string, number>;
  total_estimated_minutes: number;
  notes: string[];
}

export interface TodayQuestsResponse {
  local_date: string;
  timezone: string;
  weekday: string;
  is_rest_day: boolean;
  quests: UserQuest[];
  time_budget: TimeBudget;
  daily_bonus_xp: number;
  daily_bonus_earned: boolean;
}

export interface QuestCompleteRequest {
  completion_ratio?: number | null;
  completed_exercises?: string[] | null;
  sets_data?: ExerciseLogInput[] | null;
  duration_minutes?: number | null;
}

export interface QuestCompleteResponse {
  quest: UserQuest;
  already_completed: boolean;
  xp_delta: number;
  activity_xp_delta: number;
  quest_bonus_delta: number;
  quest_total_xp: number;
  daily_bonus_xp: number;
  achievements_xp: number;
  total_xp_gained: number;
  new_total_xp: number;
  new_level: number;
  new_rank: string;
  level_up: boolean;
  rank_up: boolean;
  achievements_earned: AchievementEarned[];
}

export interface FrontierMilestoneTemplate {
  title: string;
  expected_output: string;
  done_criteria: string;
  xp_reward: number;
}

export interface FrontierTemplate {
  key: string;
  title: string;
  description: string;
  category: string;
  topic_tag: string;
  duration_days: number;
  xp_reward: number;
  milestone_xp_total: number;
  total_xp: number;
  attribute_reward: Record<string, number>;
  milestones: FrontierMilestoneTemplate[];
}

export interface FrontierOverviewResponse {
  max_active: number;
  active: UserQuest[];
  available: FrontierTemplate[];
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

export interface TimelineEvent {
  event_type: string;
  description: string;
  date: string;
  xp: number | null;
  level: number | null;
}

export interface ExercisePR {
  exercise_key: string;
  exercise_name: string;
  best_weight_kg: number | null;
  best_reps: number;
  last_logged: string;
  sessions: number;
}

export interface SectionBreakdownRow {
  name: string;
  count: number;
  minutes: number;
  xp: number;
}

export interface SectionProgressResponse {
  section: string;
  total_sessions: number;
  total_minutes: number;
  total_xp: number;
  completed_quests: number;
  recent_topics: string[];
  exercise_prs: ExercisePR[];
  breakdown: SectionBreakdownRow[];
}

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
  theme?: ThemeKey;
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
