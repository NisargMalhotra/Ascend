# ⚔️ ASCEND

> **Turn your real life into progression.**

ASCEND is a gamified life-progression app where **you are the Player**. Log real-life activities (studying, gym, hobbies) to earn XP, raise attributes, complete quests, and level up your character.

## ✨ Features (MVP)

- 🎮 **XP Engine** — Time-based and count-based XP with difficulty multipliers
- 📊 **6 Attributes** — INT, STR, DEX, FOCUS, CREATIVITY, VITALITY — all derived from real behavior
- 🏆 **Ranks** — E → D → C → B → A → S → SS with attribute diversity bonuses
- 🔥 **Momentum** — Gentle streaks that decay instead of breaking
- ⚔️ **Quests** — Daily & weekly challenges you pick from a pool
- 🏅 **Achievements** — Milestone rewards for progression
- 📈 **Progress Tracking** — XP charts, category breakdowns, character history

## 🛠 Tech Stack

| Layer | Tech |
|-------|------|
| Frontend | Next.js 15 (App Router) · TypeScript (strict) · Tailwind CSS |
| Backend | FastAPI · SQLAlchemy 2.0 · Pydantic v2 |
| Database | PostgreSQL 16 (via Docker) |
| Auth | JWT (email/password) |

## 🚀 Quick Start

### Prerequisites
- Python 3.13+
- Node.js 24+
- Docker Desktop

### 1. Clone & Configure

```bash
git clone <repo-url>
cd ascend
cp .env.example .env
```

### 2. Start Database

```bash
docker compose up -d
```

### 3. Backend

```bash
cd backend
python -m venv venv

# Windows
.\venv\Scripts\activate

# macOS/Linux
source venv/bin/activate

pip install -r requirements.txt
alembic upgrade head
python -m app.seed          # Load demo data
uvicorn app.main:app --reload --port 8000
```

### 4. Frontend

```bash
cd frontend
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

### 5. Run Tests

```bash
cd backend
pytest -v
```

## 📁 Project Structure

```
ascend/
├── backend/
│   ├── app/
│   │   ├── main.py           # FastAPI app
│   │   ├── game_config.py    # ALL game values in one place
│   │   ├── models/           # SQLAlchemy ORM
│   │   ├── schemas/          # Pydantic schemas
│   │   ├── routers/          # API endpoints
│   │   └── services/         # Core game logic
│   └── tests/
├── frontend/
│   └── src/
│       ├── app/              # Next.js pages
│       ├── components/       # React components
│       └── lib/              # API client, types
├── docs/
│   ├── DESIGN.md
│   └── PLAN.md
└── docker-compose.yml
```

## 📐 Game Design

See [docs/DESIGN.md](docs/DESIGN.md) for the full vision and [docs/PLAN.md](docs/PLAN.md) for implementation details.

### XP Formula
```
total_xp = max(count_xp, time_xp) × momentum_multiplier
```

### Level Curve
```
xp_for_level(n) = 100 × n²
```

### Momentum (not streaks)
Miss a day? Momentum decays gently. No "streak broken" punishment.

## 📜 License

MIT
