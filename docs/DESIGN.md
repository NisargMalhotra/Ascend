# ASCEND — Design Document

> **Turn your real life into progression.**

## Core Idea

You are the Player. Everything you do in real life gives you XP, improves attributes, completes quests, and raises your level.

### Examples

- Study DSA for 90 min → +120 XP
- Gym: Push workout → +100 XP
- Guitar practice: 45 min → +60 XP
- Read 20 pages → +30 XP
- Complete today's planned tasks → bonus XP

### Player Profile Vision

```
╔════════════════════════════════╗
║          PLAYER PROFILE        ║
║                                ║
║  NISARG                        ║
║  Level 27       ███████░ 78%  ║
║                                ║
║  ⚔ STR  42     🧠 INT  67     ║
║  🏃 DEX  38     ❤️ VIT  51     ║
║  🎸 SKL  44     🔥 FOCUS 59   ║
║                                ║
║  Rank: A                        ║
║                                ║
║  Today's XP: 420 / 600         ║
╚════════════════════════════════╝
```

Stats come from real behavior — never arbitrary.

---

## Three Main Activity Systems

### 📚 Study
Subjects, DSA, programming, ML, exams, projects, reading, etc.

### 🏋️ Fitness
Gym workouts, running, steps, calories, personal records, consistency.

### 🎸 Hobbies
Guitar, drawing, photography, gaming, reading, language learning, etc.

### Post-MVP Categories
- 💼 Career
- 🧘 Personal
- 💰 Finance
- 🧠 Knowledge

---

## XP System

### Time-based Activities
| Duration | XP |
|----------|-----|
| 30 min studying | 40 XP |
| 60 min studying | 90 XP |
| 120 min studying | 200 XP |

### Difficulty-based Activities
| Activity | XP |
|----------|-----|
| Easy DSA problem | +20 XP |
| Medium DSA problem | +50 XP |
| Hard DSA problem | +100 XP |

### Achievement-based
| Achievement | XP |
|-------------|-----|
| Complete first project | +500 XP |
| Bench PR | +300 XP |
| Study 7 days consecutively | +250 XP |
| Finish a course | +1000 XP |

### XP Formula
```
XP = Base (difficulty/type) × Effort (duration) × Consistency multiplier
```

---

## Quests

### Daily Quests
```
DAILY QUEST
[ ] Study DSA for 1 hour       +100 XP
[ ] Gym workout                +120 XP
[ ] Practice guitar 30 min      +50 XP
```

### Daily Bonus
Complete all daily quests: **+200 XP**

### Weekly Challenges
```
⚔ WEEKLY CHALLENGE
Complete 5 study sessions
Complete 3 workouts
Practice hobby 3 times

Reward: +500 XP, +1 Attribute Point
```

---

## Attributes

| Attribute | Improved by |
|-----------|------------|
| 🧠 INT | Studying, solving problems |
| 💪 STR | Gym, strength training |
| 🏃 DEX | Running, sports, mobility |
| 🎯 FOCUS | Deep work, meditation |
| 🎨 CREATIVITY | Art, music, creative hobbies |
| ❤️ VITALITY | Sleep, exercise, healthy habits |

---

## Skill Trees (Post-MVP)

### Progression
```
LOCKED → NOVICE → BEGINNER → INTERMEDIATE → ADVANCED → MASTER
```

### Example: Programming
```
Programming
├── C++        (Basics → OOP → STL → Advanced)
├── DSA        (Arrays → Strings → Trees → Graphs → DP)
└── AI/ML      (Python → NumPy → ML → Deep Learning → LLMs)
```

---

## Levels & Ranks

| Level Range | Rank |
|-------------|------|
| 1–10 | E |
| 11–20 | D |
| 21–30 | C |
| 31–40 | B |
| 41–50 | A |
| 51–70 | S |
| 71–100 | SS |
| 100+ | ??? |

**Rank depends on overall progression, not just XP.**
Example: Level 42 + 5 strong skills = A Rank

---

## Momentum System

| Streak | Multiplier |
|--------|-----------|
| Normal | 1.0× |
| 3-day | 1.1× |
| 7-day | 1.25× |
| 30-day | 1.5× |

**On missed day:** Momentum decays gently (e.g. 8 → 7), never "streak broken."

Philosophy: **Consistency > Perfection**

---

## MVP Screens

1. **Dashboard** — Level, rank, XP bar, today's XP, attributes, active quests, "Start Quest"
2. **Add Activity** — Category, activity, duration, difficulty → calculated XP preview
3. **Quests** — Daily quests, completion bonus, weekly challenges
4. **Progress** — XP charts, time-per-category, character history timeline
5. **Profile** — Level, rank, attributes, achievements

---

## AI Quest Generator (Post-MVP)

User says: "I have my DBMS exam in 12 days" → App generates a 12-day questline.

---

## Core Loop

```
Choose Quest → Do the Work → Earn XP → Increase Stats → Unlock Skills → Level Up → Rank Up
```

---

## Product Principles

1. Must feel like developing a character, not a habit tracker with XP.
2. Stats come from real behavior, never arbitrary.
3. Consistency > perfection. Gentle momentum decay, quick recovery.
4. Don't reward everything equally. Effort × Difficulty × Consistency.
5. UI should feel like a game dashboard — dark theme, bold typography, progress bars, rank badges.
