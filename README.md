# ASCEND

> **Turn your real life into progression.**

ASCEND is a gamified life-progression app where **you are the Player**. Log real-life activities (studying, gym, hobbies) or complete personalized daily and long-running quests to earn XP, raise six attributes, build momentum, unlock achievements, and level up your character.

## Screenshots

| Dark Theme (`Abyssal Aether`) | Light Theme (`Ivory Cobalt Crest`) |
| --- | --- |
| ![ASCEND Dashboard — Abyssal Aether](docs/screenshots/dashboard-dark.jpg) | ![ASCEND Dashboard — Ivory Cobalt Crest](docs/screenshots/dashboard-light.jpg) |

| Sakura Theme (`Petal Horizon`) | Gym Quests & Exercise Logging |
| --- | --- |
| ![ASCEND Dashboard — Petal Horizon](docs/screenshots/dashboard-sakura.jpg) | ![ASCEND Gym Quests](docs/screenshots/quests-gym.jpg) |

| Profile & 7-Theme Picker | Mobile (`390×844`) |
| --- | --- |
| ![ASCEND Profile & Theme Picker](docs/screenshots/profile-themes.jpg) | <img src="docs/screenshots/mobile-dashboard.jpg" width="240" alt="ASCEND Mobile Dashboard" /> |

## Features

- **7 Living WCAG AA Themes** — `Abyssal Aether`, `Crimson Eclipse`, `Jade Tempest`, `Ivory Cobalt Crest`, `Astral`, `Iron Bastion`, and `Petal Horizon`. Instant switching persisted to your account (`PATCH /api/v1/profile/theme`), no flash on reload, unified single-canvas animated layers (swaying cloth on `01` & `03`, pulsing lava glow on `06`, theme-specific particles), motion toggle + OS reduced-motion support, and quiet cycling ambient quotes.
- **Layout B Art-Strip & 78-Icon SVG System** — Wide two-column layout with unobstructed per-theme right art strip at `>= 1360px` (cleanly hidden below `1360px` so cards never cover a figure), single-column stacking on phones, and a cohesive chamfered `24×24` SVG icon set replacing every emoji across UI and DB rows.
- **Personalized Onboarding & Profile** — Multi-step setup (`/onboarding`) covering theme, goals, academic subjects, gym experience/equipment/injuries, editable Mon–Sun split, hobbies, curiosities, dislikes, daily time budget, and timezone. Editable anytime from `/profile` (`/onboarding?edit=1`).
- **Rule-Based Quest Engine (`/quests`)** — Dedicated **Gym**, **Academics**, **Hobbies**, and **Frontier** tabs (no external AI API required):
  - **Gym**: Weekday split workouts with warm-up, movement-pattern variety, conservative injury/equipment filtering, strictly easier substitutes, per-exercise ticks (proportional partial XP), inline set/rep/weight/RIR logging for progressive overload, and momentum-safe rest days.
  - **Academics & Hobbies**: Concrete tasks with expected output, done criteria, 7-day no-repeat rotation, and partial/full completion.
  - **Frontier**: Up to 2 active 2–4 week quests with milestone XP, completion bonuses, attribute rewards, and swap-before-starting.
- **Deduplicated XP & Ledger Pipeline** — **Today's XP** equals `SUM(xp_ledger.xp_amount)` for the user's local calendar day. Logging an activity (`/add`) detects ambiguous matches (`409 QUEST_MATCH_AMBIGUOUS`) and lets you link or log separately to prevent double-counting.
- **Levels, Ranks & Momentum** — Quadratic XP curve (`100 × n²`), ranks `E → D → C → B → A → S → SS` (early promotion unlocked from Level 5+ with 4 strong attributes), and gentle momentum decay with scheduled rest-day protection.
- **Progress & PRs (`/progress`)** — Ledger-based 30-day XP chart, category time breakdown, milestone timeline, and per-section views including Gym Exercise PRs.

## Tech Stack

| Layer | Tech |
| --- | --- |
| Frontend | Next.js 16.4 (App Router, Turbopack) · React 19 · TypeScript (strict) · Tailwind CSS v4 · local variable fonts (`Inter`, `Space Grotesk`, `JetBrains Mono`) |
| Backend | FastAPI · SQLAlchemy 2.0 (async) · Alembic · Pydantic v2 |
| Database | PostgreSQL 16 (via Docker Compose) |
| Auth | Email/password with JWT (`python-jose`, `bcrypt`) |

## Prerequisites

- **Docker Desktop** (for PostgreSQL 16)
- **Python 3.13+**
- **Node.js 20+** (24+ recommended)

## Setup & Run

### 1. Clone & Configure Environment

Create local env files from the templates (never commit `.env` or `.env.local`):

```bash
cp .env.example .env
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env.local
```

Generate a strong `JWT_SECRET_KEY` (the backend rejects empty/placeholder secrets and has no hard-coded default):

```bash
python -c "import secrets; print(secrets.token_urlsafe(48))"
```

Paste the generated value into `backend/.env` for `JWT_SECRET_KEY`, and update `DATABASE_URL` if you changed Postgres credentials in `docker-compose.yml` (the local Docker default user/password in `docker-compose.yml` is `ascend` / `ascend_secret` for local development only — override it outside local dev).

### 2. Start PostgreSQL

```bash
docker compose up -d
docker ps
```

Confirm container `ascend_db` is up before running migrations.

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

Install dependencies, apply Alembic migrations, optionally seed demo data, and start FastAPI:

```bash
pip install -r requirements.txt
alembic upgrade head
python -m app.seed
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

- Demo login (created by `app.seed` for local development only): `nisarg@ascend.dev` / `ascend123`
- Health check: [http://localhost:8000/health](http://localhost:8000/health)
- Interactive API docs: [http://localhost:8000/docs](http://localhost:8000/docs)

### 4. Frontend Setup & Run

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
alembic current
alembic check
alembic upgrade head
alembic revision --autogenerate -m "describe change"
```

Migration history:
- `ead562f06187` — Initial schema (`users`, `user_stats`, `activities`, `xp_ledger`, `achievements_def`, `user_achievements`, `quest_templates`, `user_quests`)
- `b7e4c1a9f203` — Personalization & onboarding (`user_profiles`, `exercise_logs`, dedupe/ledger partial unique indexes, extended quest fields, retired legacy templates)
- `c8f2a9d1e405` — Add `user_profiles.theme` preference column (defaults to `abyssal_aether`)
- `d9a3b7c2f510` — Replace stored emoji achievement icons in `achievements_def.icon` with SVG icon keys (`ach_*`)

## Running Tests & Production Build

### Backend Tests

```bash
cd backend
python -m pytest tests/ -v
```

`tests/conftest.py` supplies an ephemeral runtime `JWT_SECRET_KEY` when running without `backend/.env`, so tests work cleanly on a fresh clone.

### Frontend Typecheck, Lint & Production Build

```bash
cd frontend
npx tsc --noEmit
npm run lint
npm run build
npm run start
```

`next build` works fully offline because `Inter`, `Space Grotesk`, and `JetBrains Mono` variable fonts are bundled locally under `frontend/src/fonts/` via `next/font/local`.

## Project Structure

```text
ascend/
├── backend/
│   ├── alembic/versions/     # Database migrations
│   ├── app/
│   │   ├── config.py         # Settings (requires JWT_SECRET_KEY from env)
│   │   ├── main.py           # FastAPI entry point
│   │   ├── game_config.py    # Single source for XP/level/rank/achievement tuning
│   │   ├── game_data.py      # Audited exercise, topic & Frontier libraries
│   │   ├── models/           # SQLAlchemy 2.0 ORM models
│   │   ├── schemas/          # Pydantic v2 schemas
│   │   ├── routers/          # REST API routers (/api/v1)
│   │   └── services/         # XP, ledger, level/rank, momentum, gym & quest engines
│   ├── .env.example
│   └── tests/                # Pytest unit & integration tests
├── frontend/
│   ├── public/themes/        # 7 theme paintings & animation layer assets
│   ├── .env.example
│   └── src/
│       ├── app/              # App Router pages (/, /add, /quests, /progress, /profile, /login, /register, /onboarding)
│       ├── components/       # LivingBackground, AscendIcon, Nav, ThemePicker, GymQuestCard, FrontierTab, modals
│       ├── fonts/            # Local variable fonts (OFL licenses included)
│       └── lib/              # API client, theme registry & context, auth context, TS types
├── docs/
│   ├── DESIGN.md
│   ├── PLAN.md
│   └── screenshots/          # README screenshots
├── docker-compose.yml
├── THEME_TODO.md             # Pending painted layer artwork work
├── .env.example
└── README.md
```

## Core Formulas

- **Activity XP**: `max(count_xp, time_xp) × momentum_multiplier` (where difficulty scales time-based XP)
- **Today's XP**: `SUM(xp_ledger.xp_amount)` inside the user's local calendar day
- **Level Curve**: `xp_for_level(n) = 100 × n²`
- **Ranks**: `E` (1–10), `D` (11–20), `C` (21–30), `B` (31–40), `A` (41–50), `S` (51–70), `SS` (71+); early +1 rank promotion with 4 strong attributes unlocks at **Level 5+**
- **Momentum**: `1.0×` / `1.1×` / `1.25×` / `1.5×` at `0 / 3 / 7 / 30` days with gentle decay (`-1 day` per unprotected missed day; rest days protected up to 3 consecutive days)

## Disclaimer

Gym injury filtering is informational only and not medical advice. Stop immediately if you feel sharp pain, dizziness, or unusual discomfort.

## License

MIT
