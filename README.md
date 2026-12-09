# G0355 – Melody Maze

A complete, original 2D top-down rhythm puzzle adventure built from scratch with **HTML5**, **CSS3**, **JavaScript (ES Modules)**, **HTML5 Canvas**, and the **Web Audio API**.

In the magical world of **Harmonia**, the ancient musical pathways have fallen out of tune. As the **Melody Explorer**, you must listen carefully to procedurally generated musical sequences, distinguish lead melodies from hollow echoes and counter-harmonies, match rhythmic timing, and physically navigate four enchanted musical labyrinths to restore the Central Harmony Crystal.

---

## Core Features

- **Real-Time Web Audio Synthesizer & Scheduler**: Generates original polyphonic instrument tones (`garden` harp/celesta, `temple` marimba/bell, `labyrinth` synth lead, `harmonia` symphonic choir), ambient background music, stereo feedback reverb, echo distractors, bass harmony layers, and synchronized SFX with zero external copyrighted audio files.
- **Music-Driven Maze Gameplay**: Every generated musical sequence maps 1:1 onto branching physical maze corridors, glowing Note Pads, and locked Harmonic Gates. Stepping on the right note unlocks the pathway ahead; wrong choices trigger discordant warnings, penalties, or traps.
- **Rhythm & Timing Recognition**: Supports `Quick (♪)`, `Steady (♩)`, and `Hold (𝅗𝅥)` notes with a live BPM beat clock, shrinking visual pulse rings, optional **Click/Tap Beat-Snap Assist**, and fair timing tolerance windows (`PERFECT` / `GOOD`).
- **Practice Mode, Slow Tempo & Daily Seeds**: Toggle **0.75× Slow Playback (`T`)** anytime, practice with unlimited attempts/replays/hints and Right-Click/`Alt+Click` Note Preview, retry from the last **Checkpoint Fountain**, or play seeded **Daily Melody** and custom remix runs.
- **Melody Explorer Character**: Custom Canvas character with 7 animation states (`idle`, `walk`, `run`, `select`, `celebrate`, `error`, `victory`), smooth corner-assisted collision, and click/tap A* pathfinding.
- **Complete Progression & Persistence**: Combo multipliers, rhythm accuracy tracking, collectible Sound Fragments, 1–3 star level ratings, and local best-score saving.
- **Multi-Tier Hint & Clue System (`H` / `L` / `F`)**:
  - **Tier 1 Soft Clue (`H`)**: Plays the target note pitch, reveals pitch contour (`Higher ↑` / `Lower ↓`), shows an orbiting golden compass arrow + tile distance, and crosses out one decoy branch (`✕`).
  - **Tier 2 Exact Path (`H` again, free)**: Highlights the exact sequence slot and renders a golden A* path trail directly to the next pad.
  - **Clue History (`L`) & Fragment Radar (`F`)**: Re-read your latest clue anytime without spending another hint, ping the nearest uncollected Sound Fragment with golden sonar rings, and get automatic **Smart Pitch Coaching** (`Too Low! Listen Higher ↑` / `Too High! Listen Lower ↓`) on mistakes.
- **Selectable Global UI & Aurora Themes**: Switch live between **Astral Violet**, **Cyber Neon Cyan**, **Golden Sanctuary**, and **Sakura Resonance** from main-menu swatches or Settings, complete with synced Canvas aurora ribbons, menu horizon equalizer, translucent musical staff watermark, and realm-accented level cards.
- **Interactive Scale Reference Bar & Practice Audition**: View the stage's unique palette sorted low-to-high frequency with live active-note highlights, and click scale chips in Practice Mode to audition individual notes by ear.
- **UI/UX Polish**: Realm/Checkpoint transition banners, beat-strict **`NOW!`** sweet-spot cues, glowing Combo tier badges (`x2.0 MAX!`), live Realm Gate progress bar, floating toast notifications, Copy Run Card sharing, **Explorer's Melody Archive**, keyboard shortcuts cheat-sheet (`?`), and responsive mobile layout breakpoints.
- **Full Accessibility & Controls**: Keyboard (`WASD` / `Arrow Keys`, `Shift`, `Space`, `R`, `T`, `H`, `L`, `F`, `[`/`]`, `?`, `P`/`Esc`), Mouse (click-to-move), Touchscreen on-screen D-Pad, Pitch/Solfege/Scale-Degree notation options, Reduced Motion & Ear-Training toggles, Canvas Zoom (`0.75×–1.5×`), native accessible `<dialog>` modals, and distinct note glyphs + labels (never relying on color alone).

---

## The Four Playable Levels

1. **Level 1 – The First Melody (Easy)**
   - *Environment*: Enchanted twilight music garden with blue/violet bioluminescence.
   - *Mechanics*: Interactive guided tutorial, 3–4 note pentatonic sequences (`84–88 BPM`), unlimited replays, generous attempts.
2. **Level 2 – The Echoing Corridors (Medium)**
   - *Environment*: Subterranean resonance temple with carved stone & crystal pillars.
   - *Mechanics*: 5–6 note Dorian sequences (`96–104 BPM`), misleading hollow echo distractors, moving crystal barriers, Timed Harmony Gates, and limited replays.
3. **Level 3 – The Rhythm Labyrinth (Hard)**
   - *Environment*: Cyber-astral dimension with neon circuits and sound-wave sweepers.
   - *Mechanics*: 7–8 note sequences with shifting tempos (`112 → 130 BPM`), strict rhythm matching (`Quick`, `Steady`, `Hold` + rests), temporary Beat Bridges, gliding Moving Platforms, rotating Sonic Wave hazards, and dual Harmonic Conduits.
4. **Level 4 – The Heart of Harmonia (Expert / Final Stage)**
   - *Environment*: Grand cosmic palace housing the Central Harmony Crystal.
   - *Mechanics*: 3 interconnected sectors (`114 → 132 → 108 BPM`), dual-layer Lead + Bass harmonies, echo distractors, moving barriers, beat bridges, moving platforms, wave sweepers, twin Guardian Conduits, and a choreographed **Harmonia Restoration Victory Sequence**.

---

## Gameplay Controls

| Input | Action |
| :--- | :--- |
| `W A S D` or `Arrow Keys` | Move the Melody Explorer |
| `Shift` (hold) | Run faster |
| `Space` | Pulse / Trigger active Note Pad |
| `Left Click / Tap` on Maze | Pathfind & walk to tile (snaps to beat on strict Note Pads; click current tile to Pulse) |
| `Right Click` / `Alt+Click` | Preview Note Pad pitch (in Practice Mode) |
| `R` | Replay current stage melody (when replays remain) |
| `T` | Toggle `1×` / `0.75×` Slow Playback tempo |
| `H` | Tier 1 Soft Clue &rarr; press `H` again for Tier 2 Exact Path (free) |
| `L` | Free re-read of Last Unlocked Clue |
| `F` | Ping nearest uncollected Sound Fragment radar |
| `[` / `]` | Zoom maze view out / in (`0.75×`–`1.5×`) |
| `?` | Open / close Keyboard Shortcuts cheat-sheet |
| `P` or `Esc` | Pause / Resume game |
| On-Screen D-Pad | Touch movement, Run toggle, and Pulse button |

---

## Project Structure

```text
g0355-melody-maze/
├── index.html                 # Semantic HTML5 shell, HUD, native <dialog> modals, touch controls
├── package.json               # ES module metadata & verification test script
├── README.md                  # Project documentation
├── .gitignore                 # Ignore rules
├── styles/
│   └── main.css               # Dark fantasy theme, responsive 100dvh layout, accessible styling
├── src/
│   ├── main.js                # Entry point, screen/dialog navigation, input wiring
│   ├── core/
│   │   ├── constants.js       # Tiles, note frequencies/glyphs/colors, scoring, state enums
│   │   ├── state.js           # Persistent localStorage save data, personal bests & star calc
│   │   ├── themes.js          # 4 UI & Canvas aurora themes (Astral, Cyber, Sanctuary, Sakura)
│   │   ├── audioEngine.js     # Web Audio API synth, reverb, ambience, SFX, beat scheduler
│   │   ├── sequenceGen.js     # Procedural musical sequence & rhythm generator
│   │   └── pathfinder.js      # Grid A* pathfinder & BFS reachability utility
│   ├── levels/
│   │   ├── levelConfigs.js    # Configurations & verified maze blueprints for Levels 1–4
│   │   └── mazeBuilder.js     # Builds runtime grid, entities, and note-to-path mappings
│   ├── engine/
│   │   ├── player.js          # Melody Explorer movement, collision assist, 7 animations
│   │   ├── renderer.js        # HTML5 Canvas renderer, realm props, radar, overlays, mini-map
│   │   └── gameEngine.js      # rAF game loop, beat clock, clues, validation, scoring
│   └── ui/
│       └── hudController.js   # Live HUD, scale bar, progress meter, toast stack, beat cursor
└── tests/
    ├── verify_levels.mjs      # Automated solvability, anti-bypass, and sequence tests
    └── verify_gameplay.mjs    # End-to-end 4-level player walkthrough, theme & clue unit tests
```

---

## Installation & Local Execution

No build step or external runtime dependencies are required—the project uses standard ES Modules and browser APIs.

1. **Clone the repository**:
   ```bash
   git clone <your-repo-url>
   cd g0355-melody-maze
   ```

2. **Start a local static web server** (required for ES Modules):
   ```bash
   python3 -m http.server 8080
   ```
   *(Or use `npx serve .` / VS Code Live Server.)*

3. **Open in browser**:
   Navigate to `http://localhost:8080` and click **Play Adventure**.

4. **Run automated maze & sequence verification tests** (requires Node.js 18+):
   ```bash
   npm test
   ```

5. **GitHub Pages Deployment**:
   The included `.github/workflows/pages.yml` workflow automatically runs `npm test` on every push to `main` and publishes the static site to GitHub Pages when Pages is enabled in repository Settings (`Source: GitHub Actions`).
