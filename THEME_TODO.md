# Theme & Living Background TODO

Tracks pending art layer work and follow-up polish for ASCEND's 7-theme redesign
(`abyssal_aether`, `crimson_eclipse`, `jade_tempest`, `ivory_cobalt_crest`,
`astral_airy_blue`, `iron_bastion_lava`, `petal_horizon_sakura`).

All theme assets live under `frontend/public/themes/<slug>/` and are referenced
exclusively through `frontend/src/lib/themes.ts` so replacing images or enabling
separate layers later requires **zero component changes**.

## Art Replacement Contract (No Component Edits)

Drop replacement files into `frontend/public/themes/<slug>/` and update only the
corresponding entry in `frontend/src/lib/themes.ts`:

- `bg.jpg` — clean background plate (`16:9`, calm left 58% for HUD/ledger, hero/subject on right 42%)
- `figure.png` — optional transparent isolated character body (no flowing cape/scarf)
- `cloth.png` — optional transparent isolated cape/scarf/coat sprite pinned at `x, y` on a traveling wind-wave canvas
- `overlay.png` — optional screen-blended breathing light/lava layer

## Pending Layered Art Work (blocked on image-generation quota reset)

- [ ] **01 Abyssal Aether (`abyssal_aether`)**: Current trailing coat flap is cleanly extracted from smooth mist and waved live (`cloth.png`). Optional later upgrade: full clean figure-free background + isolated figure + full-cloak sprite for broader movement.
- [ ] **02 Crimson Eclipse (`crimson_eclipse`)**: Currently uses static baked figure/cape (`bg.jpg`). Castle towers and cliffs sit behind the cape hem, so it cannot be cleanly separated from the flattened JPEG. Generate: (1) figure-free crimson eclipse background, (2) transparent traveler body, (3) transparent sweeping cape sprite.
- [ ] **03 Jade Tempest (`jade_tempest`)**: Current two scarf ribbons are cleanly extracted from flat sky and waved live (`cloth.png`). Optional later upgrade: separate lower coat tail / full ronin silhouette layer.
- [ ] **04B Ivory Vanguard — Cobalt Crest (`ivory_cobalt_crest`)**: Currently static figure, blue cape, and streaming crimson ribbons (`bg.jpg`). White viaduct arches and spires pass behind the cloth. Generate: (1) figure-free sky-aqueduct background, (2) transparent hunter body, (3) separate cape + crimson scarf/ribbon layers.
- [ ] **05 Astral — Airy Blue (`astral_airy_blue`)**: Already ships with a clean **figure-free** airy blue crystal-spire plate (`bg.jpg`). Generate: (1) matching watercolor-painterly pale-cloaked scholar/wanderer body on the empty bottom-right balcony ledge, (2) separate flowing cloak sprite.
- [ ] **06 Iron Bastion — Graphite & Lava (`iron_bastion_lava`)**: Currently uses `storm_citadel_v2` with volumetric lava-orange canyon underglow and a pulsing forge overlay (`overlay.png`), plus static hunter/cape (rock crack sits behind the cape tip). Once quota resets, optionally generate: (1) freshly painted brutalist graphite fortress directly over visible molten-orange lava rivers in the rock gorge (figure-free), (2) transparent armored warden body, (3) transparent tattered cape sprite.
- [ ] **07 Petal Horizon — Sakura Light (`petal_horizon_sakura`)**: Currently static figure and plum coat (`bg.jpg`). Distant hillside horizon passes behind the coat hem. Generate: (1) figure-free sakura overlook plate, (2) transparent figure body, (3) separate fluttering coat hem + hair strands.

## Pending Redesign Phases & Follow-Ups

- [ ] **Step 2, Order 3 (after Dashboard approval)**: Redesign remaining screens with the shared token/component set (`login`, `register`, `onboarding`, `add`, `quests`, `progress`, `profile`, popups, and `QUEST_MATCH_AMBIGUOUS` dialog).
- [ ] **Full screen-by-theme QA matrix**: After Order 3 completes, verify desktop & phone screenshots of every screen across all 7 themes and confirm zero horizontal overflow, WCAG AA legibility, and zero console errors.
- [ ] **Optional mobile layout tuning for `01`/`03` cloth sprites**: Currently `cloth.png` animates on desktop/landscape (`bgPos` matched via `object-fit: cover` math); verify exact anchor alignment across narrow/tall phone aspect ratios and disable cloth overlay if the figure crops off-screen on narrow portrait screens.
- [ ] **Ambient quote spacing check across remaining pages**: Verify quotes never sit behind form cards, charts, or dialogs on `/add`, `/quests`, `/progress`, `/profile`, `/onboarding`, `/login`, and `/register`.
- [ ] **Pre-existing ESLint warning**: `frontend/src/lib/api.ts:96` (`window.location.assign("/login")` rule notice).
- [ ] **Pre-existing pytest warning**: `pytest-asyncio` `asyncio_default_fixture_loop_scope` deprecation warning.
