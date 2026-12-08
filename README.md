# Decodify: Circuit Breaker

An offline Phaser 3 and TypeScript puzzle-platformer for the Decode December
Online Preliminary Hackathon. Power relay bridges, cross four weather-themed
stages, and reach the exit with your run intact.

## Prerequisites and quickstart

Install **Node 22.12+ LTS** before the hackathon starts (`node -v` to verify).

```bash
npm install
npm run dev
```

On Windows PowerShell, if `npm` fails with a script execution policy error, run `npm.cmd` (or use Command Prompt or Git Bash). Open the printed URL, press Enter twice, and play.

## Keep the name

The game must remain named **Decodify** across the title screen, browser tab (`index.html`), this README heading, and `package.json`. Change the levels, hero, story, mechanics, art, and audio, but keep the name so judging compares every team against the same baseline.

## Version 4 changes

- Sound: music, ambience and effects are wired in (`src/config/audioManifest.ts`).
- Longer stages: 173, 247, 343 and 400 tiles, with more and faster enemies each stage.
- Checkpoints: dying respawns at the last beacon. `R` restarts the whole stage.
- New enemy, coin and item art, with particle effects and an exit progress bar.
- Fixes: jumps no longer snag on wall faces, the left edge is a wall, and
  restarting no longer lets you collect the same coins twice.

## Stages

| Stage               | Environment | Difficulty | Route                                                                                                                 |
| :------------------ | :---------- | :--------- | :-------------------------------------------------------------------------------------------------------------------- |
| 1-1 Sunlit Meadows  | Sun         | Easy       | Power your first bridge, learn the held jump, and pass the patrol.                                                    |
| 1-2 Storm Circuit   | Rain        | Medium     | Allow extra room to stop, then cross the spillway using the spring or moving lift.                                    |
| 1-3 Fogbound Ruins  | Fog         | Hard       | Start with the original independent relay, route A then B from stable landings, and look for the elevated coin cache. |
| 1-4 Frozen Overload | Ice         | Very Hard  | Build speed on the ice, route A and B, and clear the raised crossings and final spikes.                               |

Press **U** on Level Select to unlock every stage for judging. Normal play
unlocks the next stage at its predecessor's exit. Existing saves keep their
level IDs, unlocks, and best scores.

### Movement and relays

| Environment | Ground acceleration | Ground braking |
| :---------- | ------------------: | -------------: |
| Sun and Fog |                100% |           100% |
| Rain        |                 90% |            75% |
| Ice         |                 55% |            18% |

These multipliers apply to the live tuning values. Each stage applies its own
profile on entry. Jump height, air steering, and spring behavior use the
starter settings.

Step onto a marked pad to power its bridge. An outline marks a bridge without
collision. A powered deck has a solid fill and tread marks and supports a
landing from above. The original pads latch independently. Named pads route
power to every bridge in their circuit. Selecting A or B turns off the other
named circuit, and the HUD shows the choice. Switches sit on permanent ground.
A restart or respawn clears power for the new attempt.

### Visual and interface changes

The title, stage cards, HUD, and result screens share a circuit-themed layout.
The stage cards show a drawn preview, environment, difficulty, lock, and best
score. Stage artwork uses generated pixel-style scenery, layered parallax,
environment-specific terrain and platforms, and lightweight animated weather.
Fog draws behind the player, landings and hazards.

[Environment and traction definitions](src/config/theme.ts) ·
[Scenery and weather renderer](src/core/environmentArt.ts) ·
[Level and circuit authoring format](docs/LEVEL_FORMAT.md)

All V2 artwork is original procedural Canvas or Phaser drawing. The game
retains the starter's 32×32 frame size and player collision box.
Gameplay runs offline.

## Version 3 gameplay and audio

- Hit a **Mystery Energy Block** from underneath in Sunlit Meadows or Storm
  Circuit to earn a coin or 100 points. Each block pays out once per attempt.
  Restarting the stage resets the block.
- The existing exit raises its signal pennant before the Result screen. Stage
  completion and saved unlocks still use the same exit.
- The pause panel freezes gameplay and the HUD. It includes Resume, Restart
  Level, Level Select, master mute, and separate Music and Effects controls.
  Defaults are sound on, 30% music, and 70% effects. Preferences survive page
  refresh when local storage is available.

`public/music/` is reserved for the supplied files. This revision contains
zero audio tracks, effects, or ambience, so the audio manifest has no
assignments and the game plays silently. The [audio inventory and cue map](docs/AUDIO_ASSETS.md)
records the current state and how to add verified assets. The Phaser
[AudioManager](src/systems/AudioManager.ts) handles gesture unlock, track and
ambience lifecycle, and volume. [AudioSettings](src/systems/AudioSettings.ts)
stores the independent audio preferences.

## Version 4 enemies and movement

- **Flying Drones** patrol above Storm Circuit, Fogbound Ruins, and Frozen
  Overload. Stomp from above or pass underneath their patrol lanes.
- **Batbots** show an exclamation mark before diving at the position where
  they spotted you. Move away during the warning. They climb back to their
  patrol lane after the dive.
- **Shellbots** fold into a stationary shell when stomped. Touch the shell
  from the side to kick it into other enemies. Frost Crawlers have bright
  spikes and damage players who try to stomp them.
- **Heart blocks** restore one of the three hearts. A full-heart hit shows
  `HEARTS FULL` and leaves the reward available.
- **Glossy ice** in Frozen Overload has bright streaks. It reduces regular
  ice braking to 15% of its usual strength and reduces acceleration during
  reversals to 16% of normal ice acceleration. Standard ice traction resumes
  after leaving the patch.

The orange hero has an animated visor, a running scarf, and distinct poses
for landing, skidding, sliding, stomping, and damage. Jump timing, movement
controls, and collision size use the existing settings. The new sound cues
use the existing audio manager and stay silent until assets are assigned.

## Controls

| Action                                  | Keys                                                       |
| :-------------------------------------- | :--------------------------------------------------------- |
| Move                                    | `A` / `D` or Left / Right                                  |
| Jump                                    | `Space`, `W`, `Z`, or Up                                   |
| Pause / resume                          | `Esc`, `P`, or the on-screen pause button when playing     |
| Restart level                           | `R`                                                        |
| Start / advance / retry after game over | `Enter` or the primary on-screen action                    |
| Navigate Level Select                   | Left / Right or `A` / `D`                                  |
| Play selected level                     | `Enter`, `Space`, or click the card                        |
| Quick select                            | `1`–`9` on Level Select                                    |
| Quit to Level Select                    | `Q` from Pause                                             |
| Toggle mute                             | `M` from Pause or the on-screen toggle                     |
| Adjust music / effects                  | Select the volume bar or use the adjacent buttons in Pause |
| Unlock all levels (Level Select)        | `U`                                                        |
| Tuning panel                            | `~` (backtick)                                             |
| Erase saved progress                    | `R` twice on the title screen                              |

Touch devices get on-screen controls automatically.

## Hackathon rules and judging

- **Time and cutoff:** 5 hours. The top 50 teams qualify for the Onsite Final.
- **AI coding assistants:** Cursor, Copilot, Claude, Codex, and similar tools are allowed. Test and understand every change you submit.
- **Originality rule:** Copying tutorial examples from [docs/CHALLENGES.md](docs/CHALLENGES.md) (`Bouncer`, `Gem`, `npc.keeper`) unchanged only meets the minimum `R3`/`R4` baseline. High Creativity scores require original mechanics, enemies, level design, or visual identity.
- **Deliverables:** Your GitHub repository (or project folder), a **2 to 5 minute demo or explanatory video** showing your changes and gameplay, and a short change summary in your README (plus offline AI proof if you implement the AI track; a live URL is optional).

### Scoring rubric (100% Base + Up to 15% Bonus)

| Criterion                       |   Weight   | What judges look for                                                       |
| :------------------------------ | :--------: | :------------------------------------------------------------------------- |
| Gameplay and Fun                |    30%     | Playable, readable, fair progression, enjoyable for a first-time player    |
| Technical Execution             |    25%     | Clean data-driven code, zero console errors, passes `npm run check`        |
| Creativity and Identity         |    25%     | Original mechanics, enemies, level ideas, art, or theme                    |
| Craft and Polish                |    20%     | Controls, visual readability, juice, feedback, audio                       |
| AI Integration (Optional Bonus) | Up to +15% | Runtime AI feature (dialogue, levels, cast) with graceful offline fallback |

A strong non-AI game competes at full 100% weight. If you add AI, the game must still boot and finish with the AI gateway switched off.

## What is in the box

- **Four playable stages** plus `_template.json` for authoring.
- **Procedural canvas art** in `src/core/textures.ts` and `src/core/environmentArt.ts`, plus ready-to-load PNG examples in `public/assets/`.
- **Live tuning panel** (`~`) to adjust gravity, jump height, and acceleration during play.
- **Level validator** (`npm run validate`) checking ragged maps, unknown legend characters, spawns inside walls, and missing goals.
- **Unit and E2E tests** via Vitest and Playwright (`tests/`).
- **Optional AI seam** in `src/ai/client.ts` (`ask`, `askJson`, `askLines`, `25 s` timeout) wired through Vite's `/llm` dev proxy for FreeLLMAPI or any OpenAI-compatible `/v1` endpoint. Read [docs/AI.md](docs/AI.md) before using it.

## Project map

```text
src/
  main.ts                 Phaser config + scene list
  types.ts                shared, Phaser-free data types
  ai/client.ts            optional OpenAI-compatible client (unused by default)
  config/                 game size, depth, physics tuning, themes
  core/                   event bus, entity registry, procedural art, animations
  content/                hero spec + custom entity registrations
  data/legend.ts          map character -> tile kind rules
  entities/               Player, Enemy, Walker, Coin, Npc, Goal, MovingPlatform
  levels/                 worlds.ts + world1/*.json
  scenes/                 Boot, Title, LevelSelect, Game, HUD, Pause, Result
  systems/                input, save, run state, level builder
  ui/                     Button, TuningPanel, TouchControls
  utils/                  math, level validation
public/
  assets/                 custom character PNGs
  music/                  reserved for supplied audio media
scripts/
  validate-levels.ts      level JSON validator
  verify-submission.ts    one-command pre-submission check (npm run check)
docs/                     CHALLENGES.md, CHARACTERS.md, AI.md, EXTENDING.md, LEVEL_FORMAT.md, TUNING.md, ASSETS.md, Decodify_Problem_Statement.pdf
```

## Common tasks

| I want to...              | Do this                                                                                        |
| :------------------------ | :--------------------------------------------------------------------------------------------- |
| Draw a character          | Put art in `public/assets/`, load in `PreloadScene`, point a texture key at it                 |
| Change the hero's look    | Use an eight-frame 32px strip and set `PLAYER_SPEC.texture`, frame indices, and optional poses |
| Change how the hero moves | Subclass `Player` and return it from `createPlayer`                                            |
| Add an NPC                | Add `"type": "npc.keeper"` in level JSON, or register a type in `src/content/index.ts`         |
| Add an enemy              | Copy `Walker`, change `tick()`, register in `src/content/index.ts`                             |
| Add a level               | Copy `_template.json`, import and add it in `src/levels/worlds.ts`                             |
| Change physics feel       | Press `~` and tune live, then copy values into `src/config/physics.ts`                         |
| Add sound                 | See the [audio inventory and cue map](docs/AUDIO_ASSETS.md)                                    |
| Add runtime AI (Bonus)    | Follow [docs/AI.md](docs/AI.md)                                                                |

## Scripts and submission check

Run `npm run check` before submitting. It verifies that the `Decodify` name is intact, checks `src/` for hardcoded API keys, and runs `validate`, `typecheck`, `test`, and `build`.

| Command             | What it does                                                                           |
| :------------------ | :------------------------------------------------------------------------------------- |
| `npm run dev`       | Start Vite dev server with hot reload                                                  |
| `npm run check`     | Run Decodify identity check, secret scan, `validate`, `typecheck`, `test`, and `build` |
| `npm run build`     | Type-check and build static files into `dist/`                                         |
| `npm run preview`   | Serve the production build locally                                                     |
| `npm run typecheck` | Run `tsc --noEmit`                                                                     |
| `npm test`          | Run Vitest unit tests                                                                  |
| `npm run test:e2e`  | Run Playwright smoke test (`npx playwright install chromium` once)                     |
| `npm run validate`  | Validate every level JSON                                                              |
| `npm run format`    | Run Prettier across the project                                                        |

## Deploying (optional)

`vite.config.ts` sets `base: './'`, so `dist/` works on Vercel, Netlify, or GitHub Pages. Never commit `.env.local` or put real provider keys in `VITE_` variables.

## Note for organizers and judges

Read [docs/Decodify_Problem_Statement.pdf](docs/Decodify_Problem_Statement.pdf) and [docs/CHALLENGES.md](docs/CHALLENGES.md) before kickoff. On Level Select, press **`U`** to unlock every level in a team's build immediately so you can reach custom levels in seconds.
