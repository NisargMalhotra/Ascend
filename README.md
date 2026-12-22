# ASCEND

> **Turn your real life into progression.**

ASCEND is a gamified life-progression app where **you are the Player**. Log real-life activities (studying, gym, hobbies) or complete personalized daily and long-running quests to earn XP, raise attributes, build momentum, unlock achievements, and level up your character.

## Features

- **Personalized Onboarding & Profile** — Multi-step character setup (`/onboarding`) covering goals, academic subjects, gym experience/equipment/injuries, editable Mon–Sun split, hobbies, curiosities, dislikes, daily time budget, and timezone. Editable anytime from `/profile` (`/onboarding?edit=1`).
- **Rule-Based Quest Engine (`/quests`)** — Dedicated **Gym**, **Academics**, **Hobbies**, and **Frontier** tabs (zero external AI API calls):
  - **Gym**: Weekday split workouts with warm-up, movement-pattern variety, conservative injury/equipment filtering, strictly easier substitutes, per-exercise ticks (proportional partial XP), inline set/rep/weight/RIR logging for progressive overload, and protected rest days.
  - **Academics & Hobbies**: Concrete tasks with expected output, done criteria, 7-day no-repeat rotation, and partial/full completion.
  - **Frontier**: Up to 2 active 2–4 week quests with milestone XP, completion bonuses, attribute rewards, and swap-before-starting.
- **Deduplicated XP & Ledger Pipeline** — Single source of truth for **Today's XP** across Dashboard, Progress chart, and achievements (sum of all `xp_ledger` rows for the user's local calendar day). Activity logging (`/add`) detects ambiguous matches (`409 QUEST_MATCH_AMBIGUOUS`) and prompts you to link or log separately to prevent double-counting.
- **Levels, Ranks & Momentum** — Quadratic XP curve (`100 × n²`), ranks `E → D → C → B → A → S → SS` (early promotion unlocked from Level 5+ with 4 strong attributes), and gentle momentum decay with scheduled rest-day protection.
- **Progress & PRs (`/progress`)** — Ledger-based 30-day XP chart, category time breakdown, local-timezone milestone timeline, and per-section views including Gym Exercise PRs.

## Tech Stack

| Layer | Tech |
|-------|------|
| Frontend | Next.js 16.4 (App Router, Turbopack) · React 19 · TypeScript (strict) · Tailwind CSS v4 |
| Backend | FastAPI · SQLAlchemy 2.0 (async) · Alembic · Pydantic v2 |
| Database | PostgreSQL 16 (via Docker Compose) |
| Auth | Email/password with JWT (`python-jose`, `bcrypt`) |

## Prerequisites

- **Docker Desktop** (running PostgreSQL 16)
- **Python 3.13+**
- **Node.js 20+** (24+ recommended)

## Setup & Run

### 1. Clone & Configure Environment

Copy `.env.example` to `.env` at the repo root and set strong values for `SECRET_KEY` and database credentials if changing defaults.

```bash
cp .env.example .env
```

Optional frontend override (`frontend/.env.local`):

```bash
NEXT_PUBLIC_API_URL=http://localhost:8000/api/v1
```

### 2. Start PostgreSQL

```bash
docker compose up -d
```

Confirm container `ascend_db` is healthy before migrating:

```bash
docker ps
```

### 3. Backend Setup, Migrations & Seed

```bash
cd backend
python -m venv venv
```

Activate the virtual environment:

```powershell
# Windows (PowerShell)
.\venv\Scripts\Activate.ps1
```

```bash
# macOS / Linux
source venv/bin/activate
```

Install dependencies, apply Alembic migrations, seed starter data, and start FastAPI:

```bash
pip install -r requirements.txt
alembic upgrade head
python -m app.seed
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

Verify backend health at [http://localhost:8000/health](http://localhost:8000/health). API docs are at [http://localhost:8000/docs](http://localhost:8000/docs).

### 4. Frontend Setup & Dev Server

```bash
cd frontend
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Database Migrations

Always back up your database before applying new migrations to real data.

```bash
cd backend

# Check current migration state and model drift
alembic current
alembic check

# Upgrade to latest migration
alembic upgrade head

# Create a new migration after model changes
alembic revision --autogenerate -m "describe change"
```

Current migrations:
- `ead562f06187` — Initial schema (`users`, `user_stats`, `activities`, `xp_ledger`, `achievements_def`, `user_achievements`, `quest_templates`, `user_quests`)
- `b7e4c1a9f203` — Personalization & onboarding (`user_profiles`, `exercise_logs`, dedupe/ledger partial unique indexes, extended quest fields, retired legacy templates)

To test migrations safely on a copy in Docker:

```bash
docker exec ascend_db psql -U ascend -d postgres -c "CREATE DATABASE ascend_db_mig_test TEMPLATE ascend_db;"
# Run alembic upgrade head with DATABASE_URL pointing at ascend_db_mig_test
docker exec ascend_db psql -U ascend -d postgres -c "DROP DATABASE ascend_db_mig_test;"
```

## Running Tests & Production Build

### Backend Tests

```bash
cd backend
python -m pytest tests/ -v
```

### Frontend Typecheck, Lint & Production Build

```bash
cd frontend
npx tsc --noEmit
npm run lint
npm run build
npm run start
```

`next build` works offline (uses a native system sans font stack instead of fetching Google Fonts at build time).

## Project Structure

```text
ascend/
├── backend/
│   ├── alembic/versions/     # Database migrations
│   ├── app/
│   │   ├── main.py           # FastAPI entry point
│   │   ├── game_config.py    # Single import point for all tuning constants
│   │   ├── game_data.py      # Audited exercise, topic & Frontier libraries
│   │   ├── models/           # SQLAlchemy 2.0 ORM models
│   │   ├── schemas/          # Pydantic v2 schemas
│   │   ├── routers/          # REST API routers (/api/v1)
│   │   └── services/         # XP, ledger, level/rank, momentum, gym & quest engines
│   └── tests/                # Pytest unit & integration tests
├── frontend/
│   └── src/
│       ├── app/              # Next.js App Router pages (/, /add, /quests, /progress, /profile, /login, /register, /onboarding)
│       ├── components/       # Nav, PreferencesEditor, GymQuestCard, FrontierTab, modals
│       └── lib/              # API client, TS types, auth context, helpers
├── docs/
│   ├── DESIGN.md
│   └── PLAN.md
└── docker-compose.yml
```

## Core Formulas

- **Activity XP**: `max(count_xp, time_xp) × momentum_multiplier` (where difficulty scales time-based XP)
- **Today's XP**: `SUM(xp_ledger.xp_amount)` inside the user's local calendar day (includes activities, quest bonuses, daily bonus, Frontier milestones, and achievements)
- **Level Curve**: `xp_for_level(n) = 100 × n²`
- **Ranks**: `E` (1–10), `D` (11–20), `C` (21–30), `B` (31–40), `A` (41–50), `S` (51–70), `SS` (71+); early +1 rank promotion with 4 strong attributes unlocks at **Level 5+**
- **Momentum**: `1.0×` / `1.1×` / `1.25×` / `1.5×` at `0 / 3 / 7 / 30` days with gentle decay (`-1 day` per unprotected missed day; scheduled rest days protected up to 3 consecutive days per gap)

## Disclaimer

Gym injury filtering is informational only and not medical advice. Stop immediately if you feel sharp pain, dizziness, or unusual discomfort.

## License

MIT
