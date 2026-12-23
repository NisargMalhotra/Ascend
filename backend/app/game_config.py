"""ASCEND Game Configuration — Single source of truth for all game values.

Every XP rate, attribute weight, level threshold, rank boundary, momentum tier,
and quest template is defined here. NEVER hardcode game values elsewhere.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from enum import StrEnum


# ── Enums ─────────────────────────────────────────────────────────────────────

class Category(StrEnum):
    STUDY = "STUDY"
    FITNESS = "FITNESS"
    HOBBY = "HOBBY"


class Difficulty(StrEnum):
    EASY = "EASY"
    MEDIUM = "MEDIUM"
    HARD = "HARD"


class Rank(StrEnum):
    E = "E"
    D = "D"
    C = "C"
    B = "B"
    A = "A"
    S = "S"
    SS = "SS"


class Attribute(StrEnum):
    INT = "INT"
    STR = "STR"
    DEX = "DEX"
    FOCUS = "FOCUS"
    CREATIVITY = "CREATIVITY"
    VITALITY = "VITALITY"


# ── XP Configuration ─────────────────────────────────────────────────────────

# XP earned per minute of activity, by category
XP_PER_MINUTE: dict[Category, float] = {
    Category.STUDY: 1.5,
    Category.FITNESS: 2.0,
    Category.HOBBY: 1.2,
}

# Difficulty multiplier applied to time-based XP
DIFFICULTY_MULTIPLIER: dict[Difficulty | None, float] = {
    Difficulty.EASY: 0.8,
    Difficulty.MEDIUM: 1.0,
    Difficulty.HARD: 1.5,
    None: 1.0,
}

# XP per unit for count-based activities (e.g., per problem solved)
# Keyed by (category, difficulty)
COUNT_BASE_XP: dict[tuple[Category, Difficulty | None], int] = {
    # Study
    (Category.STUDY, Difficulty.EASY): 20,
    (Category.STUDY, Difficulty.MEDIUM): 50,
    (Category.STUDY, Difficulty.HARD): 100,
    (Category.STUDY, None): 30,
    # Fitness (per workout/exercise)
    (Category.FITNESS, Difficulty.EASY): 40,
    (Category.FITNESS, Difficulty.MEDIUM): 80,
    (Category.FITNESS, Difficulty.HARD): 120,
    (Category.FITNESS, None): 60,
    # Hobby
    (Category.HOBBY, Difficulty.EASY): 15,
    (Category.HOBBY, Difficulty.MEDIUM): 35,
    (Category.HOBBY, Difficulty.HARD): 70,
    (Category.HOBBY, None): 25,
}


# ── Attribute Weights ────────────────────────────────────────────────────────
# How XP distributes into attribute gains per category.
# Values must sum to 1.0 per category.

ATTRIBUTE_WEIGHTS: dict[Category, dict[Attribute, float]] = {
    Category.STUDY: {
        Attribute.INT: 0.5,
        Attribute.STR: 0.0,
        Attribute.DEX: 0.0,
        Attribute.FOCUS: 0.4,
        Attribute.CREATIVITY: 0.1,
        Attribute.VITALITY: 0.0,
    },
    Category.FITNESS: {
        Attribute.INT: 0.0,
        Attribute.STR: 0.4,
        Attribute.DEX: 0.2,
        Attribute.FOCUS: 0.1,
        Attribute.CREATIVITY: 0.0,
        Attribute.VITALITY: 0.3,
    },
    Category.HOBBY: {
        Attribute.INT: 0.1,
        Attribute.STR: 0.0,
        Attribute.DEX: 0.1,
        Attribute.FOCUS: 0.2,
        Attribute.CREATIVITY: 0.5,
        Attribute.VITALITY: 0.1,
    },
}


# ── Level Curve ──────────────────────────────────────────────────────────────
# XP required to reach level n: LEVEL_CURVE_BASE * n^LEVEL_CURVE_EXPONENT

LEVEL_CURVE_BASE: int = 100
LEVEL_CURVE_EXPONENT: int = 2  # quadratic: 100 * n²


# ── Rank Thresholds ──────────────────────────────────────────────────────────
# (min_level, max_level) -> Rank
# Rank can be promoted one tier early if user has enough "strong" attributes.

RANK_THRESHOLDS: list[tuple[int, int, Rank]] = [
    (1, 10, Rank.E),
    (11, 20, Rank.D),
    (21, 30, Rank.C),
    (31, 40, Rank.B),
    (41, 50, Rank.A),
    (51, 70, Rank.S),
    (71, 999, Rank.SS),
]

# An attribute is "strong" if its value >= level * this factor
STRONG_ATTRIBUTE_FACTOR: int = 5

# Number of strong attributes needed for an early rank promotion
STRONG_ATTRIBUTES_FOR_PROMOTION: int = 4

# Minimum player level required before early rank promotion is unlocked
EARLY_PROMOTION_MIN_LEVEL: int = 5


# ── Momentum System ──────────────────────────────────────────────────────────
# (min_days, multiplier) — sorted ascending. Pick the highest matching tier.

MOMENTUM_TIERS: list[tuple[int, float]] = [
    (0, 1.0),
    (3, 1.1),
    (7, 1.25),
    (30, 1.5),
]

# On missed days: momentum_days = max(0, momentum_days - missed_days * DECAY_RATE)
MOMENTUM_DECAY_RATE: float = 1.0  # lose 1 day of momentum per missed day


# ── Achievements (starter set) ───────────────────────────────────────────────

@dataclass
class AchievementConfig:
    key: str
    title: str
    description: str
    icon: str
    xp_reward: int
    condition: dict


STARTER_ACHIEVEMENTS: list[AchievementConfig] = [
    AchievementConfig(
        key="first_activity",
        title="First Step",
        description="Log your first activity",
        icon="ach_first_activity",
        xp_reward=50,
        condition={"type": "activity_count", "threshold": 1},
    ),
    AchievementConfig(
        key="momentum_3",
        title="Building Momentum",
        description="Reach a 3-day momentum streak",
        icon="ach_momentum_3",
        xp_reward=100,
        condition={"type": "momentum_days", "threshold": 3},
    ),
    AchievementConfig(
        key="momentum_7",
        title="Unstoppable",
        description="Reach a 7-day momentum streak",
        icon="ach_momentum_7",
        xp_reward=250,
        condition={"type": "momentum_days", "threshold": 7},
    ),
    AchievementConfig(
        key="momentum_30",
        title="Iron Will",
        description="Reach a 30-day momentum streak",
        icon="ach_momentum_30",
        xp_reward=1000,
        condition={"type": "momentum_days", "threshold": 30},
    ),
    AchievementConfig(
        key="level_5",
        title="Getting Serious",
        description="Reach Level 5",
        icon="ach_level_5",
        xp_reward=200,
        condition={"type": "level", "threshold": 5},
    ),
    AchievementConfig(
        key="level_10",
        title="Double Digits",
        description="Reach Level 10",
        icon="ach_level_10",
        xp_reward=500,
        condition={"type": "level", "threshold": 10},
    ),
    AchievementConfig(
        key="level_25",
        title="Quarter Century",
        description="Reach Level 25",
        icon="ach_level_25",
        xp_reward=1500,
        condition={"type": "level", "threshold": 25},
    ),
    AchievementConfig(
        key="first_study",
        title="Scholar's Path",
        description="Complete your first study session",
        icon="ach_first_study",
        xp_reward=50,
        condition={"type": "category_count", "category": "STUDY", "threshold": 1},
    ),
    AchievementConfig(
        key="first_fitness",
        title="Warrior's Beginning",
        description="Complete your first workout",
        icon="ach_first_fitness",
        xp_reward=50,
        condition={"type": "category_count", "category": "FITNESS", "threshold": 1},
    ),
    AchievementConfig(
        key="first_hobby",
        title="Creative Spark",
        description="Complete your first hobby session",
        icon="ach_first_hobby",
        xp_reward=50,
        condition={"type": "category_count", "category": "HOBBY", "threshold": 1},
    ),
    AchievementConfig(
        key="dsa_10",
        title="Algorithm Apprentice",
        description="Solve 10 DSA problems",
        icon="ach_dsa_10",
        xp_reward=300,
        condition={"type": "dsa_problems", "threshold": 10},
    ),
    AchievementConfig(
        key="dsa_50",
        title="Code Warrior",
        description="Solve 50 DSA problems",
        icon="ach_dsa_50",
        xp_reward=1000,
        condition={"type": "dsa_problems", "threshold": 50},
    ),
    AchievementConfig(
        key="rank_d",
        title="Rank Up: D",
        description="Achieve D Rank",
        icon="ach_rank_d",
        xp_reward=200,
        condition={"type": "rank", "rank": "D"},
    ),
    AchievementConfig(
        key="rank_c",
        title="Rank Up: C",
        description="Achieve C Rank",
        icon="ach_rank_c",
        xp_reward=500,
        condition={"type": "rank", "rank": "C"},
    ),
    AchievementConfig(
        key="rank_b",
        title="Rank Up: B",
        description="Achieve B Rank",
        icon="ach_rank_b",
        xp_reward=1000,
        condition={"type": "rank", "rank": "B"},
    ),
    AchievementConfig(
        key="rank_a",
        title="Rank Up: A",
        description="Achieve A Rank — Elite",
        icon="ach_rank_a",
        xp_reward=2000,
        condition={"type": "rank", "rank": "A"},
    ),
    AchievementConfig(
        key="all_categories",
        title="Renaissance Player",
        description="Log activities in all 3 categories in one day",
        icon="ach_all_categories",
        xp_reward=150,
        condition={"type": "daily_all_categories"},
    ),
    AchievementConfig(
        key="xp_1000_day",
        title="XP Surge",
        description="Earn 1,000 XP in a single day",
        icon="ach_xp_1000_day",
        xp_reward=300,
        condition={"type": "daily_xp", "threshold": 1000},
    ),
]


# ── Quest Templates (seeded into DB) ─────────────────────────────────────────

@dataclass
class QuestTemplateConfig:
    quest_type: str  # DAILY or WEEKLY
    title: str
    description: str
    category: str  # STUDY, FITNESS, HOBBY
    activity_match: str | None  # e.g., "DSA", None for any
    target_count: int | None
    target_minutes: int | None
    xp_reward: int
    attribute_reward: dict[str, int] | None = None
    difficulty_tag: str | None = None


QUEST_TEMPLATES: list[QuestTemplateConfig] = [
    # ── Daily Study Quests ──
    QuestTemplateConfig(
        quest_type="DAILY", title="Scholar's Focus",
        description="Study for 60 minutes",
        category="STUDY", activity_match=None,
        target_count=None, target_minutes=60,
        xp_reward=100, difficulty_tag="MEDIUM",
    ),
    QuestTemplateConfig(
        quest_type="DAILY", title="Problem Solver",
        description="Solve 2 DSA problems",
        category="STUDY", activity_match="DSA",
        target_count=2, target_minutes=None,
        xp_reward=120, difficulty_tag="MEDIUM",
    ),
    QuestTemplateConfig(
        quest_type="DAILY", title="Deep Dive",
        description="Study for 90 minutes on Hard difficulty",
        category="STUDY", activity_match=None,
        target_count=None, target_minutes=90,
        xp_reward=180, difficulty_tag="HARD",
    ),
    QuestTemplateConfig(
        quest_type="DAILY", title="Quick Review",
        description="Study for 30 minutes",
        category="STUDY", activity_match=None,
        target_count=None, target_minutes=30,
        xp_reward=50, difficulty_tag="EASY",
    ),
    # ── Daily Fitness Quests ──
    QuestTemplateConfig(
        quest_type="DAILY", title="Warrior's Training",
        description="Complete a gym workout",
        category="FITNESS", activity_match=None,
        target_count=1, target_minutes=None,
        xp_reward=120, difficulty_tag="MEDIUM",
    ),
    QuestTemplateConfig(
        quest_type="DAILY", title="Iron Will",
        description="Complete a Hard workout session",
        category="FITNESS", activity_match=None,
        target_count=1, target_minutes=None,
        xp_reward=180, difficulty_tag="HARD",
    ),
    QuestTemplateConfig(
        quest_type="DAILY", title="Active Recovery",
        description="Do a light exercise session (30 min)",
        category="FITNESS", activity_match=None,
        target_count=None, target_minutes=30,
        xp_reward=60, difficulty_tag="EASY",
    ),
    # ── Daily Hobby Quests ──
    QuestTemplateConfig(
        quest_type="DAILY", title="Creative Flow",
        description="Practice your hobby for 30 minutes",
        category="HOBBY", activity_match=None,
        target_count=None, target_minutes=30,
        xp_reward=50, difficulty_tag="EASY",
    ),
    QuestTemplateConfig(
        quest_type="DAILY", title="Artisan's Path",
        description="Practice your hobby for 60 minutes",
        category="HOBBY", activity_match=None,
        target_count=None, target_minutes=60,
        xp_reward=100, difficulty_tag="MEDIUM",
    ),
    QuestTemplateConfig(
        quest_type="DAILY", title="Mastery Session",
        description="Complete a challenging hobby session (90 min)",
        category="HOBBY", activity_match=None,
        target_count=None, target_minutes=90,
        xp_reward=160, difficulty_tag="HARD",
    ),
    # ── Weekly Challenges ──
    QuestTemplateConfig(
        quest_type="WEEKLY", title="Knowledge Seeker",
        description="Complete 5 study sessions this week",
        category="STUDY", activity_match=None,
        target_count=5, target_minutes=None,
        xp_reward=500,
        attribute_reward={"INT": 5, "FOCUS": 3},
        difficulty_tag="MEDIUM",
    ),
    QuestTemplateConfig(
        quest_type="WEEKLY", title="Gym Warrior",
        description="Complete 3 workouts this week",
        category="FITNESS", activity_match=None,
        target_count=3, target_minutes=None,
        xp_reward=400,
        attribute_reward={"STR": 5, "VITALITY": 3},
        difficulty_tag="MEDIUM",
    ),
    QuestTemplateConfig(
        quest_type="WEEKLY", title="Creative Explorer",
        description="Practice hobby 3 times this week",
        category="HOBBY", activity_match=None,
        target_count=3, target_minutes=None,
        xp_reward=350,
        attribute_reward={"CREATIVITY": 5, "DEX": 2},
        difficulty_tag="MEDIUM",
    ),
    QuestTemplateConfig(
        quest_type="WEEKLY", title="Renaissance Challenge",
        description="Log activities in all 3 categories, 3 times each",
        category="STUDY", activity_match=None,
        target_count=9, target_minutes=None,
        xp_reward=800,
        attribute_reward={"INT": 3, "STR": 3, "CREATIVITY": 3, "FOCUS": 2},
        difficulty_tag="HARD",
    ),
]


# ── Daily Completion Bonus ───────────────────────────────────────────────────

DAILY_COMPLETION_BONUS_XP: int = 200


# ── Motivational Quotes (anime-inspired) ─────────────────────────────────────

MOTIVATIONAL_QUOTES: list[dict[str, str]] = [
    {"quote": "I'll surpass my limits. Right here, right now.", "source": "Asta — Black Clover"},
    {"quote": "If you don't take risks, you can't create a future.", "source": "Luffy — One Piece"},
    {"quote": "The only one who can beat me is me.", "source": "Aomine — Kuroko no Basket"},
    {"quote": "A lesson without pain is meaningless.", "source": "Edward Elric — FMA"},
    {"quote": "I am not gonna run away. I never go back on my word.", "source": "Naruto Uzumaki"},
    {"quote": "Talent is something you make bloom, instinct is something you polish.", "source": "Oikawa — Haikyuu"},
    {"quote": "Power comes in response to a need, not a desire.", "source": "Goku — Dragon Ball Z"},
    {"quote": "The world isn't perfect. But it's there for us, doing the best it can.", "source": "Roy Mustang — FMA"},
    {"quote": "I don't want to conquer anything. I just think the guy with the most freedom is the Pirate King.", "source": "Luffy — One Piece"},
    {"quote": "Giving up kills people. When people reject giving up, they finally win.", "source": "Licht — Plunderer"},
    {"quote": "Even if I die, I can be replaced. But the feelings I carry cannot.", "source": "Lelouch — Code Geass"},
    {"quote": "If you want to be strong, smile. He who can smile even in hell is the strongest.", "source": "Corazon — One Piece"},
    {"quote": "People's lives don't end when they die. It ends when they lose faith.", "source": "Itachi — Naruto"},
    {"quote": "Being weak is nothing to be ashamed of. Staying weak is.", "source": "Fuegoleon — Black Clover"},
    {"quote": "Small things make perfection, but perfection is no small thing.", "source": "Yami — Black Clover"},
    {"quote": "I'll keep moving forward until all my enemies are destroyed.", "source": "Eren Yeager — AoT"},
    {"quote": "Arise.", "source": "Sung Jin-Woo — Solo Leveling"},
    {"quote": "I alone am the honored one.", "source": "Gojo Satoru — JJK"},
    {"quote": "The difference between the novice and the master is that the master has failed more times.", "source": "Koro-sensei — Assassination Classroom"},
    {"quote": "Do you have enough resolve to kill your own laziness?", "source": "Zoro — One Piece"},
]


# ── Onboarding & Personalization Constants ──────────────────────────────────

DEFAULT_TIMEZONE: str = "UTC"

WEEKDAYS: list[str] = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"]

DEFAULT_WEEKLY_SPLIT: dict[str, str] = {
    "mon": "chest_triceps",
    "tue": "back_biceps",
    "wed": "legs",
    "thu": "shoulders_core",
    "fri": "upper_body",
    "sat": "cardio_mobility",
    "sun": "rest",
}

SPLIT_OPTIONS: list[dict[str, str]] = [
    {"key": "chest_triceps", "label": "Chest + Triceps"},
    {"key": "back_biceps", "label": "Back + Biceps"},
    {"key": "legs", "label": "Legs"},
    {"key": "shoulders_core", "label": "Shoulders + Core"},
    {"key": "upper_body", "label": "Upper Body"},
    {"key": "lower_body", "label": "Lower Body"},
    {"key": "push", "label": "Push (Chest, Shoulders, Triceps)"},
    {"key": "pull", "label": "Pull (Back, Biceps)"},
    {"key": "full_body", "label": "Full Body"},
    {"key": "cardio_mobility", "label": "Cardio + Mobility"},
    {"key": "rest", "label": "Rest / Recovery"},
]

VALID_SPLIT_KEYS: set[str] = {opt["key"] for opt in SPLIT_OPTIONS}

EXPERIENCE_LEVEL_OPTIONS: list[dict[str, str]] = [
    {"key": "beginner", "label": "Beginner"},
    {"key": "intermediate", "label": "Intermediate"},
    {"key": "advanced", "label": "Advanced"},
]

GOAL_OPTIONS: list[dict[str, str]] = [
    {"key": "software_engineer", "label": "Crack SWE / Interviews"},
    {"key": "academic_excellence", "label": "Top Grades / Exam Mastery"},
    {"key": "build_muscle", "label": "Build Muscle & Aesthetics"},
    {"key": "get_stronger", "label": "Get Stronger"},
    {"key": "improve_fitness", "label": "Stamina, Mobility & Health"},
    {"key": "creative_mastery", "label": "Master a Creative Skill"},
    {"key": "ship_projects", "label": "Build & Ship Real Projects"},
    {"key": "deep_focus", "label": "Build Deep Focus & Discipline"},
]

ACADEMIC_SUBJECT_OPTIONS: list[dict[str, str]] = [
    {"key": "dsa", "label": "DSA"},
    {"key": "system_design", "label": "System Design"},
    {"key": "web_dev", "label": "Web Development"},
    {"key": "ml_ai", "label": "ML / AI"},
    {"key": "dbms", "label": "DBMS / SQL"},
    {"key": "operating_systems", "label": "Operating Systems"},
    {"key": "computer_networks", "label": "Computer Networks"},
    {"key": "oops", "label": "OOP & Design Patterns"},
    {"key": "math", "label": "Math / Probability"},
    {"key": "reading", "label": "Technical Reading"},
]

GYM_GOAL_OPTIONS: list[dict[str, str]] = [
    {"key": "strength", "label": "Strength"},
    {"key": "hypertrophy", "label": "Muscle Building (Hypertrophy)"},
    {"key": "fat_loss", "label": "Fat Loss & Conditioning"},
    {"key": "endurance", "label": "Endurance & Stamina"},
    {"key": "general_fitness", "label": "General Fitness"},
]

EQUIPMENT_OPTIONS: list[dict[str, str]] = [
    {"key": "bodyweight", "label": "Bodyweight Only"},
    {"key": "dumbbells", "label": "Dumbbells"},
    {"key": "barbell", "label": "Barbell & Rack"},
    {"key": "bench", "label": "Bench"},
    {"key": "cables", "label": "Cable Machine"},
    {"key": "machines", "label": "Gym Machines"},
    {"key": "pullup_bar", "label": "Pull-up Bar"},
    {"key": "kettlebell", "label": "Kettlebell"},
    {"key": "resistance_bands", "label": "Resistance Bands"},
    {"key": "cardio_machine", "label": "Treadmill / Bike / Rower"},
]

INJURY_OPTIONS: list[dict[str, str]] = [
    {"key": "shoulder", "label": "Shoulder"},
    {"key": "lower_back", "label": "Lower Back"},
    {"key": "knee", "label": "Knee"},
    {"key": "wrist", "label": "Wrist"},
    {"key": "elbow", "label": "Elbow"},
    {"key": "ankle", "label": "Ankle"},
    {"key": "hip", "label": "Hip"},
    {"key": "neck", "label": "Neck"},
]

HOBBY_OPTIONS: list[dict[str, str]] = [
    {"key": "guitar", "label": "Guitar"},
    {"key": "drawing", "label": "Drawing / Sketching"},
    {"key": "photography", "label": "Photography"},
    {"key": "writing", "label": "Writing"},
    {"key": "chess", "label": "Chess"},
    {"key": "cooking", "label": "Cooking"},
    {"key": "language_learning", "label": "Language Learning"},
    {"key": "piano", "label": "Piano / Keyboard"},
    {"key": "fiction_reading", "label": "Reading (Fiction / Non-fiction)"},
    {"key": "video_editing", "label": "Video Editing"},
]

CURIOSITY_OPTIONS: list[dict[str, str]] = [
    {"key": "rust", "label": "Rust / Systems Programming"},
    {"key": "ui_design", "label": "UI / Product Design"},
    {"key": "public_speaking", "label": "Public Speaking"},
    {"key": "photography", "label": "Photography"},
    {"key": "chess", "label": "Chess"},
    {"key": "writing", "label": "Technical / Creative Writing"},
    {"key": "cooking", "label": "Cooking"},
    {"key": "calisthenics", "label": "Calisthenics"},
    {"key": "music_theory", "label": "Music Theory"},
    {"key": "guitar", "label": "Guitar"},
    {"key": "drawing", "label": "Drawing / Sketching"},
    {"key": "open_source", "label": "Open Source Contributing"},
    {"key": "speed_reading", "label": "Structured Note-taking / Synthesis"},
    {"key": "running_5k", "label": "5K Running"},
]

DISLIKE_OPTIONS: list[dict[str, str]] = [
    {"key": "guitar", "label": "Guitar"},
    {"key": "piano", "label": "Piano / Keyboard"},
    {"key": "drawing", "label": "Drawing / Sketching"},
    {"key": "photography", "label": "Photography"},
    {"key": "writing", "label": "Writing"},
    {"key": "public_speaking", "label": "Public Speaking"},
    {"key": "running_5k", "label": "Running"},
    {"key": "cooking", "label": "Cooking"},
    {"key": "chess", "label": "Chess"},
    {"key": "language_learning", "label": "Language Learning"},
    {"key": "video_editing", "label": "Video Editing"},
    {"key": "math", "label": "Heavy Math"},
]

GYM_INJURY_SAFETY_NOTE: str = (
    "Injury filtering is informational only and not medical advice. "
    "Stop immediately if you feel sharp pain, dizziness, or unusual discomfort."
)

# Limits for Phase 1/2
FRONTIER_MAX_ACTIVE: int = 2
TOPIC_NO_REPEAT_DAYS: int = 7

# Time-budget & rest-day momentum tuning
MIN_SECTION_MINUTES: int = 15
MIN_GYM_MINUTES_WHEN_SQUEEZED: int = 20
TIME_SPLIT_WEIGHTS: dict[str, float] = {
    "ACADEMICS": 0.65,
    "HOBBIES": 0.35,
}
MAX_CONSECUTIVE_REST_DAYS_PROTECTED: int = 3

# Gym programming rules (beginners always conservative, never max-effort)
GYM_VOLUME_RULES: dict[str, dict[str, float | int]] = {
    "beginner": {
        "max_main_lifts": 1,
        "max_accessories": 3,
        "sets_delta": -1,
        "min_sets": 2,
        "max_sets": 3,
        "min_rir": 2.0,
        "warmup_minutes": 5,
        "cooldown_minutes": 4,
    },
    "intermediate": {
        "max_main_lifts": 2,
        "max_accessories": 3,
        "sets_delta": 0,
        "min_sets": 2,
        "max_sets": 4,
        "min_rir": 1.0,
        "warmup_minutes": 6,
        "cooldown_minutes": 5,
    },
    "advanced": {
        "max_main_lifts": 2,
        "max_accessories": 4,
        "sets_delta": 1,
        "min_sets": 3,
        "max_sets": 4,
        "min_rir": 1.0,
        "warmup_minutes": 7,
        "cooldown_minutes": 5,
    },
}

GYM_QUEST_BONUS_XP: dict[str, int] = {
    "beginner": 90,
    "intermediate": 120,
    "advanced": 150,
}

# Re-export tagged libraries so game_config remains the single import point
from app.game_data import (  # noqa: E402, F401
    ACADEMIC_TOPIC_LIBRARY,
    COOLDOWN_PRESETS,
    CUSTOM_HOBBY_ANGLES,
    CUSTOM_SUBJECT_ANGLES,
    EXERCISE_LIBRARY,
    FRONTIER_QUEST_LIBRARY,
    HOBBY_TOPIC_LIBRARY,
    SPLIT_MUSCLE_GROUPS,
    WARMUP_PRESETS,
    ExerciseConfig,
    FrontierMilestoneConfig,
    FrontierQuestConfig,
    TopicQuestConfig,
)

# Backfill profile for the seeded demo account (nisarg@ascend.dev)
DEFAULT_THEME: str = "abyssal_aether"
VALID_THEMES: tuple[str, ...] = (
    "abyssal_aether",
    "crimson_eclipse",
    "jade_tempest",
    "ivory_cobalt_crest",
    "astral_airy_blue",
    "iron_bastion_lava",
    "petal_horizon_sakura",
)

DEFAULT_DEMO_PROFILE: dict = {
    "email": "nisarg@ascend.dev",
    "onboarding_completed": True,
    "timezone": "Asia/Kolkata",
    "goals": ["software_engineer", "build_muscle", "creative_mastery"],
    "identity_target": "A disciplined CSE engineer with strong DSA skills, a consistent physique, and creative hobbies.",
    "academic_subjects": [
        {"key": "dsa", "label": "DSA", "is_custom": False, "current_level": "intermediate", "goal": "Solve interview problems cleanly with complexity analysis", "target": "2 problems/session"},
        {"key": "system_design", "label": "System Design", "is_custom": False, "current_level": "beginner", "goal": "Design scalable web architectures", "target": "1 case study/week"},
        {"key": "web_dev", "label": "Web Development", "is_custom": False, "current_level": "intermediate", "goal": "Ship full-stack portfolio apps", "target": "1 feature/session"},
        {"key": "ml_ai", "label": "ML / AI", "is_custom": False, "current_level": "beginner", "goal": "Understand core ML models and build demos", "target": "1 concept/session"},
        {"key": "reading", "label": "Technical Reading", "is_custom": False, "current_level": "intermediate", "goal": "Read and summarize engineering chapters", "target": "20 pages/session"},
    ],
    "gym_experience": "intermediate",
    "gym_goal": "hypertrophy",
    "equipment": ["bodyweight", "dumbbells", "barbell", "bench", "cables", "machines", "pullup_bar", "cardio_machine"],
    "gym_days_per_week": 6,
    "gym_session_minutes": 60,
    "injuries": [],
    "weekly_split": dict(DEFAULT_WEEKLY_SPLIT),
    "hobbies": [
        {"key": "guitar", "label": "Guitar", "is_custom": False, "current_level": "beginner", "goal": "Build clean chord transitions and play full songs"},
        {"key": "drawing", "label": "Drawing / Sketching", "is_custom": False, "current_level": "beginner", "goal": "Practice line control and perspective sketches"},
        {"key": "photography", "label": "Photography", "is_custom": False, "current_level": "beginner", "goal": "Improve composition and lighting"},
    ],
    "curiosities": ["open_source", "ui_design", "writing"],
    "dislikes": [],
    "daily_time_minutes": 120,
}
