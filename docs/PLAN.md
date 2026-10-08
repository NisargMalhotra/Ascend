# ASCEND — Implementation Plan

> Approved by: _(pending)_
> Last updated: 2026-10-08

---

## Table of Contents

1. [Folder Structure](#1-folder-structure)
2. [Database Schema](#2-database-schema)
3. [XP / Level / Rank Formulas](#3-xp--level--rank-formulas)
4. [API Endpoints](#4-api-endpoints)
5. [Build Phases](#5-build-phases)
6. [Environment & Docker Note](#6-environment--docker-note)
7. [Design Decisions & Improvements](#7-design-decisions--improvements)
8. [Questions](#8-questions)

---

## 1. Folder Structure

```
ascend/
├── docker-compose.yml
├── .gitignore
├── .env.example
├── README.md
│
├── docs/
│   ├── DESIGN.md
│   └── PLAN.md              ← this file
│
├── backend/
│   ├── pyproject.toml        ← project metadata + deps (using pip)
│   ├── requirements.txt      ← pinned deps for reproducibility
│   ├── alembic.ini
│   ├── alembic/
│   │   ├── env.py
│   │   └── versions/
│   │
│   ├── app/
│   │   ├── __init__.py
│   │   ├── main.py           ← FastAPI app factory, CORS, lifespan
│   │   ├── config.py         ← Settings from env vars (pydantic-settings)
│   │   ├── database.py       ← engine, SessionLocal, Base
│   │   ├── dependencies.py   ← get_db, get_current_user
│   │   │
│   │   ├── models/           ← SQLAlchemy ORM models
│   │   │   ├── __init__.py
│   │   │   ├── user.py
│   │   │   ├── activity.py
│   │   │   ├── quest.py
│   │   │   └── achievement.py
│   │   │
│   │   ├── schemas/          ← Pydantic request/response schemas
│   │   │   ├── __init__.py
│   │   │   ├── user.py
│   │   │   ├── activity.py
│   │   │   ├── quest.py
│   │   │   ├── achievement.py
│   │   │   └── progression.py
│   │   │
│   │   ├── routers/          ← API route handlers
│   │   │   ├── __init__.py
│   │   │   ├── auth.py
│   │   │   ├── activities.py
│   │   │   ├── quests.py
│   │   │   ├── progress.py
│   │   │   └── profile.py
│   │   │
│   │   ├── services/         ← Business logic (the heart of the app)
│   │   │   ├── __init__.py
│   │   │   ├── xp_engine.py       ← XP calculation, attribute gains
│   │   │   ├── level_system.py    ← level curve, rank determination
│   │   │   ├── momentum.py        ← streak tracking, multiplier calc
│   │   │   ├── quest_service.py   ← quest generation, completion check
│   │   │   ├── achievement_service.py
│   │   │   └── activity_service.py ← orchestrates logging + XP + quests
│   │   │
│   │   ├── game_config.py    ← THE SINGLE CONFIG FILE for all game values
│   │   │                       XP rates, attribute weights, level curve,
│   │   │                       rank thresholds, momentum tiers, quest templates
│   │   │
│   │   └── seed.py           ← demo data seeder
│   │
│   └── tests/
│       ├── conftest.py
│       ├── test_xp_engine.py
│       ├── test_level_system.py
│       ├── test_momentum.py
│       ├── test_quest_service.py
│       └── test_achievement_service.py
│
└── frontend/
    ├── package.json
    ├── tsconfig.json
    ├── next.config.ts
    ├── tailwind.config.ts
    ├── postcss.config.js
    │
    ├── public/
    │   └── fonts/            ← game-style fonts if needed
    │
    └── src/
        ├── app/
        │   ├── layout.tsx        ← root layout, dark theme, nav
        │   ├── page.tsx          ← dashboard (home)
        │   ├── globals.css
        │   ├── add-activity/
        │   │   └── page.tsx
        │   ├── quests/
        │   │   └── page.tsx
        │   ├── progress/
        │   │   └── page.tsx
        │   ├── profile/
        │   │   └── page.tsx
        │   └── login/
        │       └── page.tsx
        │
        ├── components/
        │   ├── ui/               ← reusable primitives
        │   │   ├── ProgressBar.tsx
        │   │   ├── StatCard.tsx
        │   │   ├── RankBadge.tsx
        │   │   ├── XPCounter.tsx
        │   │   └── Card.tsx
        │   ├── dashboard/
        │   │   ├── PlayerHeader.tsx
        │   │   ├── AttributeGrid.tsx
        │   │   ├── ActiveQuests.tsx
        │   │   └── TodayXP.tsx
        │   ├── quests/
        │   │   ├── DailyQuestList.tsx
        │   │   └── WeeklyChallenge.tsx
        │   ├── progress/
        │   │   ├── XPChart.tsx
        │   │   ├── CategoryBreakdown.tsx
        │   │   └── CharacterTimeline.tsx
        │   └── layout/
        │       ├── Navbar.tsx
        │       └── Sidebar.tsx
        │
        ├── lib/
        │   ├── api.ts            ← axios/fetch wrapper, auth headers
        │   ├── types.ts          ← TypeScript interfaces mirroring backend schemas
        │   └── constants.ts      ← rank colors, attribute icons, etc.
        │
        └── hooks/
            ├── useAuth.ts
            ├── usePlayerStats.ts
            └── useQuests.ts
```

---

## 2. Database Schema

### Entity-Relationship Diagram

```mermaid
erDiagram
    users ||--o{ activities : logs
    users ||--o{ user_quests : has
    users ||--o{ user_achievements : earns
    users ||--|| user_stats : has
    quest_templates ||--o{ user_quests : instantiates

    users {
        uuid id PK
        string email UK
        string username
        string hashed_password
        int level
        int total_xp
        string rank
        float momentum_days
        date last_activity_date
        jsonb attributes
        timestamp created_at
        timestamp updated_at
    }

    user_stats {
        uuid id PK
        uuid user_id FK
        int total_study_hours
        int total_gym_sessions
        int total_hobby_hours
        int dsa_problems_solved
        int longest_momentum
        int current_momentum_days
        timestamp updated_at
    }

    activities {
        uuid id PK
        uuid user_id FK
        string category
        string activity_name
        int duration_minutes
        string difficulty
        int base_xp
        float momentum_multiplier
        int total_xp_earned
        jsonb attribute_gains
        date activity_date
        timestamp created_at
    }

    quest_templates {
        uuid id PK
        string quest_type
        string title
        string description
        string category
        string activity_match
        int target_count
        int target_minutes
        int xp_reward
        jsonb attribute_reward
        bool is_active
    }

    user_quests {
        uuid id PK
        uuid user_id FK
        uuid template_id FK
        string quest_type
        int progress
        int target
        bool completed
        int xp_earned
        date assigned_date
        date due_date
        timestamp completed_at
    }

    achievements_def {
        uuid id PK
        string key UK
        string title
        string description
        string icon
        int xp_reward
        jsonb condition
    }

    user_achievements {
        uuid id PK
        uuid user_id FK
        uuid achievement_id FK
        timestamp earned_at
    }

    xp_ledger {
        uuid id PK
        uuid user_id FK
        string source_type
        uuid source_id
        int xp_amount
        string description
        timestamp created_at
    }
```

### Table Details

#### `users`
The core player entity. Stores current progression state.

| Column | Type | Notes |
|--------|------|-------|
| `id` | UUID | PK, default gen |
| `email` | VARCHAR(255) | Unique, indexed |
| `username` | VARCHAR(50) | Display name |
| `hashed_password` | VARCHAR(255) | bcrypt hash |
| `level` | INTEGER | Default 1 |
| `total_xp` | INTEGER | Lifetime XP earned |
| `rank` | VARCHAR(5) | E/D/C/B/A/S/SS, computed from level + skills |
| `momentum_days` | FLOAT | Current momentum (can be fractional during decay) |
| `last_activity_date` | DATE | For momentum calculation |
| `attributes` | JSONB | `{"INT": 10, "STR": 5, "DEX": 3, "FOCUS": 8, "CREATIVITY": 4, "VITALITY": 6}` |
| `created_at` | TIMESTAMP | |
| `updated_at` | TIMESTAMP | |

**Why JSONB for attributes?** Six fixed attributes could be columns, but JSONB makes it trivial to add new attributes post-MVP without migrations. The keys are validated by Pydantic on every read/write.

#### `user_stats`
Aggregate counters for the Progress screen. Denormalized for fast reads — updated on each activity log.

#### `activities`
Every logged activity. Immutable after creation (no edits — you did the work or you didn't).

| Column | Type | Notes |
|--------|------|-------|
| `category` | VARCHAR(20) | STUDY / FITNESS / HOBBY |
| `activity_name` | VARCHAR(100) | "DSA", "Push Day", "Guitar" |
| `duration_minutes` | INTEGER | Nullable for count-based (e.g. problems solved) |
| `difficulty` | VARCHAR(10) | EASY / MEDIUM / HARD / null |
| `base_xp` | INTEGER | Before multiplier |
| `momentum_multiplier` | FLOAT | Snapshot of multiplier at log time |
| `total_xp_earned` | INTEGER | base_xp × multiplier (stored for auditability) |
| `attribute_gains` | JSONB | `{"INT": 3, "FOCUS": 2}` |
| `activity_date` | DATE | User-facing date (allows backdating same day) |

#### `quest_templates`
Admin-defined quest blueprints. Daily quests are randomly assigned from these each day; weekly challenges span a week.

| Column | Type | Notes |
|--------|------|-------|
| `quest_type` | VARCHAR(10) | DAILY / WEEKLY |
| `activity_match` | VARCHAR(100) | What activity counts (e.g. "DSA", "any_fitness") |
| `target_count` | INTEGER | e.g. "solve 2 problems" |
| `target_minutes` | INTEGER | e.g. "study 60 minutes" (one or both can be set) |

#### `user_quests`
Instance of a quest assigned to a user. Progress auto-incremented when matching activities are logged.

#### `achievements_def` / `user_achievements`
Achievement definitions are stored in DB (seeded from config). `condition` is a JSONB object like `{"type": "momentum_days", "threshold": 7}` — the achievement service evaluates these after each activity.

#### `xp_ledger`
Append-only audit trail of every XP grant. Source can be "activity", "quest_bonus", "daily_completion", "achievement". This lets us show accurate XP-over-time charts and debug any XP discrepancy.

### Post-MVP Readiness

- **Skill Trees:** Add `skill_trees`, `skill_nodes`, `user_skill_progress` tables. The `activities` table already has `category` and `activity_name` which map to skill tree branches.
- **AI Quest Generator:** Add a `generated_questlines` table linking to `user_quests`. The quest system already supports flexible templates.
- **Extra Categories:** Just add new enum values to `category`. No schema change needed.
- **Notifications:** Add a `notifications` table with `user_id`, `type`, `payload`, `read_at`.

---

## 3. XP / Level / Rank Formulas

### 3.1 XP Calculation

```
total_xp = base_xp × momentum_multiplier
```

Where `base_xp` depends on activity type:

#### Time-based activities

```python
base_xp = XP_PER_MINUTE[category] × duration_minutes × DIFFICULTY_MULTIPLIER[difficulty]
```

**`XP_PER_MINUTE` (configurable in game_config.py):**

| Category | XP/min |
|----------|--------|
| STUDY | 1.5 |
| FITNESS | 2.0 |
| HOBBY | 1.2 |

**`DIFFICULTY_MULTIPLIER`:**

| Difficulty | Multiplier |
|------------|-----------|
| EASY | 0.8 |
| MEDIUM | 1.0 |
| HARD | 1.5 |
| (none) | 1.0 |

#### Count-based activities (e.g. DSA problems)

```python
base_xp = PROBLEM_XP[difficulty]
```

| Difficulty | XP |
|------------|-----|
| EASY | 20 |
| MEDIUM | 50 |
| HARD | 100 |

#### Worked Example

> Nisarg studies DSA for 90 minutes on Hard difficulty, with 7-day momentum.

```
base_xp       = 1.5 × 90 × 1.5 = 202.5 → round to 203
momentum_mult = 1.25 (7-day tier)
total_xp      = 203 × 1.25 = 253.75 → round to 254

Attribute gains:
  INT   += floor(203 × 0.6) = 121  (60% weight for study→INT)
  FOCUS += floor(203 × 0.4) = 81   (40% weight for study→FOCUS)
```

### 3.2 Attribute Weights

Each category distributes gains across attributes:

| Category | INT | STR | DEX | FOCUS | CREATIVITY | VITALITY |
|----------|-----|-----|-----|-------|------------|----------|
| STUDY | 0.5 | 0 | 0 | 0.4 | 0.1 | 0 |
| FITNESS | 0 | 0.4 | 0.2 | 0.1 | 0 | 0.3 |
| HOBBY | 0.1 | 0 | 0.1 | 0.2 | 0.5 | 0.1 |

Gain per attribute = `floor(base_xp × weight)`. Weights are in `game_config.py`.

**Note:** Attribute gains use `base_xp` (before momentum), so momentum boosts XP but doesn't inflate stats. This prevents stat inflation from long streaks and keeps attributes as a pure reflection of effort invested.

### 3.3 Level Curve

Using a quadratic curve that starts easy and gets progressively harder:

```python
xp_for_level(n) = 100 × n²
```

| Level | Total XP Required | XP for This Level | Cumulative Study Hours (approx) |
|-------|-------------------|-------------------|-------------------------------|
| 1 | 0 | — | 0 |
| 2 | 100 | 100 | ~1h |
| 5 | 2,500 | 900 | ~5h |
| 10 | 10,000 | 1,900 | ~20h |
| 20 | 40,000 | 3,900 | ~80h |
| 30 | 90,000 | 5,900 | ~180h |
| 50 | 250,000 | 9,900 | ~500h |
| 100 | 1,000,000 | 19,900 | ~2000h |

This means:
- Levels 1-10: Quick wins, ~20 hours of total activity
- Levels 10-30: Solid grind, a few months of regular use
- Levels 30+: Long-term commitment, takes months to years

**Current level** is derived: `level = floor(sqrt(total_xp / 100))`.

**XP progress in current level:**

```python
current_level_xp = total_xp - 100 × level²
next_level_xp    = 100 × (level + 1)² - 100 × level²   # = 100 × (2 × level + 1)
progress_pct     = current_level_xp / next_level_xp
```

### 3.4 Rank System

Rank is based on level range, with a modifier for having diverse strong attributes (to encourage well-rounded development):

```python
BASE_RANK = {
    (1, 10):   "E",
    (11, 20):  "D",
    (21, 30):  "C",
    (31, 40):  "B",
    (41, 50):  "A",
    (51, 70):  "S",
    (71, 100): "SS",
}

# A "strong" attribute is one above the threshold for the current rank tier
STRONG_ATTR_THRESHOLD = level × 5

# Bonus: if 4+ attributes are "strong", rank up one tier early
# e.g., Level 38 with 4 strong attributes → A instead of B
```

This creates meaningful incentive to diversify activities rather than grinding one category.

### 3.5 Momentum System

```python
MOMENTUM_TIERS = [
    (0,  1.0),   # No streak
    (3,  1.1),   # 3+ days
    (7,  1.25),  # 7+ days
    (30, 1.5),   # 30+ days
]
```

**On activity logged:**
- If `last_activity_date == today`: no change to momentum_days
- If `last_activity_date == yesterday`: `momentum_days += 1`
- If missed N days: `momentum_days = max(0, momentum_days - N)` (gentle linear decay)

**Multiplier:** highest tier where `momentum_days >= threshold`.

**Worked Example:**
> User has 8-day momentum, misses 2 days, then logs again.
> - Day 0: momentum = 8, multiplier = 1.25×
> - Day 1: missed → momentum = 7
> - Day 2: missed → momentum = 6
> - Day 3: logs → momentum = 7, multiplier = 1.25×
>
> Quick recovery! They're back to 1.25× after one day.

---

## 4. API Endpoints

All endpoints prefixed with `/api/v1`.

### Auth

| Method | Path | Description |
|--------|------|-------------|
| `POST` | `/auth/register` | Create account (email, username, password) |
| `POST` | `/auth/login` | Get JWT access token |
| `GET` | `/auth/me` | Get current user (from token) |

### Activities

| Method | Path | Description |
|--------|------|-------------|
| `POST` | `/activities` | Log a new activity → returns XP earned, attribute gains, new totals |
| `GET` | `/activities` | List activities (paginated, filterable by date/category) |
| `POST` | `/activities/preview` | Preview XP/attribute gains without saving (for Add Activity screen) |

### Player / Profile

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/player/stats` | Full player state: level, xp, rank, attributes, momentum, today's XP |
| `GET` | `/player/achievements` | List earned achievements |

### Quests

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/quests/daily` | Get today's daily quests (auto-generates if none exist) |
| `GET` | `/quests/weekly` | Get current weekly challenge |
| `GET` | `/quests/history` | Past completed quests |

### Progress

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/progress/xp-history` | XP per day for last N days (for chart) |
| `GET` | `/progress/category-breakdown` | Time/count per category (for pie/bar chart) |
| `GET` | `/progress/timeline` | Level-up events, milestones (for character history) |
| `GET` | `/progress/summary` | Aggregate stats (total hours, sessions, longest momentum) |

---

## 5. Build Phases

### Phase 1 — Project Scaffold + Backend Core Engine
**Goal:** Monorepo structure, database, and the core game systems with tests.

**Tasks:**
1. Initialize git repo with `.gitignore`
2. Create `docker-compose.yml` for PostgreSQL, `.env.example`, `README.md`
3. Set up Python backend: virtualenv, FastAPI app, SQLAlchemy, Alembic
4. Create all database models and run initial migration
5. Implement `game_config.py` — single source of truth for all game values
6. Implement service layer:
   - `xp_engine.py` — XP calculation, attribute gain calculation
   - `level_system.py` — level from XP, rank determination, XP progress
   - `momentum.py` — momentum tracking, multiplier calculation, decay
7. Write comprehensive unit tests for all services
8. All tests pass ✅

**Commit:** `feat(backend): add core game engine — XP, levels, ranks, momentum`

### Phase 2 — API Layer + Auth + Quests + Achievements + Seed Data
**Goal:** Full REST API, quest system, achievements, demo data.

**Tasks:**
1. Implement JWT auth (register, login, middleware)
2. Build all API routers with Pydantic schemas
3. Implement quest service (daily generation, auto-tracking, completion)
4. Implement achievement service (condition evaluation, starter set)
5. Implement activity service (orchestration: log → XP → quests → achievements)
6. Create seed script with demo user and rich activity history
7. Add API tests for key endpoints
8. Run seed, verify data looks correct

**Commit:** `feat(backend): add API, auth, quests, achievements, seed data`

### Phase 3 — Frontend: Layout + Dashboard + Add Activity
**Goal:** Next.js app with game-themed UI, working dashboard and activity logging.

**Tasks:**
1. Initialize Next.js with TypeScript strict, Tailwind, App Router
2. Build dark-theme game-style layout (nav, sidebar)
3. Create reusable UI components (ProgressBar, StatCard, RankBadge, etc.)
4. Build Dashboard page — fetches player stats, shows level/XP/attributes/quests
5. Build Add Activity page — category/activity/duration/difficulty form with live XP preview
6. Connect to backend API with auth

**Commit:** `feat(frontend): add dashboard and add-activity screens`

### Phase 4 — Frontend: Quests + Progress + Profile + Polish
**Goal:** Remaining screens, charts, polish, and final integration.

**Tasks:**
1. Build Quests page — daily quest list with progress, weekly challenge card
2. Build Progress page — XP chart (recharts/chart.js), category breakdown, character timeline
3. Build Profile page — full stats, rank badge, achievements grid
4. Login page (minimal, functional)
5. UI polish: animations, transitions, loading states, empty states
6. End-to-end walkthrough: register → log activities → see XP → complete quests → level up
7. Final README with setup instructions

**Commit:** `feat(frontend): add quests, progress, profile screens + polish`

---

## 6. Environment & Docker Note

### ⚠️ Docker is NOT available on this machine.

**Plan:** I'll use a local PostgreSQL installation if available, or fall back to SQLite for development with a note that production uses PostgreSQL. Let me check for PostgreSQL availability before Phase 1.

**If PostgreSQL is available locally:** Use it directly with connection string in `.env`.

**If not:** I'll install PostgreSQL, or use SQLite with SQLAlchemy (same ORM code, just different connection string). The docker-compose.yml will still be included for anyone who wants to use Docker.

### Python Environment
- Python 3.13 available
- Will use `venv` for isolation
- Dependencies installed via `pip install -r requirements.txt`

### Node Environment
- Node 24.15 available
- Next.js via `npx create-next-app` or manual setup

---

## 7. Design Decisions & Improvements

### Decisions Made

1. **JSONB for attributes instead of 6 columns** — Extensible for post-MVP without migrations. Validated at the application layer.

2. **XP ledger (append-only) separate from activities** — Activities log what you did; the ledger tracks every XP grant (including quest bonuses, achievement rewards). This makes XP charts accurate and auditable, and prevents double-counting.

3. **Attribute gains from base_xp, not total_xp** — Momentum multiplier boosts XP (the reward) but not attribute growth (the character development). This prevents stat inflation during long streaks and keeps attributes as a pure measure of actual effort.

4. **Quest templates in DB, not config file** — Quests need to be queryable, assignable, and eventually AI-generated. Templates in the DB with a seed script gives us both configurability and flexibility.

5. **Level curve: `100 × n²`** — Simple, predictable, and the quadratic growth means early levels are quick wins (hook the user) while late levels require sustained effort. Easy to explain to the user: "Next level needs X more XP."

6. **Momentum as float with linear decay** — Instead of binary "streak broken", missing 2 days with 8-day momentum only drops you to 6. This is mathematically simple and emotionally gentle.

### Suggested Improvements

1. **"Daily XP Target" display** — Show a soft daily goal (e.g., 300 XP) on the dashboard. Not enforced, but gives direction. The target could scale with level.

2. **Activity presets** — Let users save frequent activities (e.g., "DSA Medium 60min") as one-tap presets. Just a `user_presets` table — easy post-MVP add.

3. **Rank "promotion quest"** — Instead of rank changing automatically at level thresholds, show a special quest: "Complete 3 activities in 3 different categories to promote to B Rank." Adds ceremony. *(Not building this for MVP, but worth considering.)*

---

## 8. Questions

I have **3 questions** before proceeding:

### Q1: PostgreSQL availability
Docker isn't installed. Do you have PostgreSQL installed locally, or should I:
- **(a)** Use SQLite for development (works fine with SQLAlchemy, just swap the connection string; docker-compose.yml still included for Postgres)
- **(b)** Guide you through installing PostgreSQL on Windows
- **(c)** Something else?

### Q2: Count-based vs. time-based activity logging
Your design mentions both time-based activities (study 90 min) and count-based (solve 3 DSA problems). For the Add Activity form, should I:
- **(a)** Have a single form where the user enters duration AND optionally a count (problems solved, pages read, etc.). XP = max of time-based or count-based calc, whichever is higher. This way "studied DSA 60 min and solved 2 mediums" gives proper credit.
- **(b)** Keep them separate — user picks either time-based or count-based per entry. Simpler but less flexible.
- **(c)** Always time-based for MVP, count-based post-MVP?

I recommend **(a)** — a unified form where time is always entered, and count is optional. The XP formula uses both: `base_xp = max(time_xp, count_xp)` to avoid double-dipping while still rewarding quality work.

### Q3: Daily quest generation
For daily quests, should I:
- **(a)** Auto-generate 3 quests each day from templates based on the user's recent activity patterns (e.g., if they've been doing Study and Fitness, assign those + one "try something new" quest)
- **(b)** Let the user pick from a pool of available quests each morning
- **(c)** Fixed set: always one Study, one Fitness, one Hobby quest, randomized from templates

I recommend **(c)** for MVP — one quest per category, randomly selected from templates. Simple, balanced, ensures the user is nudged toward all three categories. Can evolve to **(a)** post-MVP.  

---

**Awaiting your approval and answers to proceed to Phase 1.** 🎮
