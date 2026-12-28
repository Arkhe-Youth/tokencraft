<div align="center">

English | [简体中文](./README.zh-CN.md)

# TokenCraft v7.0: Voyage of the Word-Ship

A 3D WebGL2 causal deckbuilding game and interactive workbench for learning how modern Large Language Models and Agents operate. Packaged as a single offline HTML file with zero API keys and zero runtime network requests.

[![Live Demo](https://img.shields.io/badge/Live_Demo-Play_v7.0-ffb84d?style=flat-square)](https://jiangweiken22-cmd.github.io/tokencraft/?lang=en)
[![License: MIT](https://img.shields.io/badge/License-MIT-4f9d8f?style=flat-square)](./LICENSE)
[![Three.js r187](https://img.shields.io/badge/Three.js-r187_MIT-5c6bc0?style=flat-square)](./game/THIRD-PARTY-NOTICES.md)
[![10,650+ Blender Parts](https://img.shields.io/badge/3D_World-10%2C650%2B_Blender_Parts_%2B_BVH_AO-7e57c2?style=flat-square)](https://jiangweiken22-cmd.github.io/tokencraft/?island=3&lang=en)
[![3 Adaptive Tiers](https://img.shields.io/badge/Tiers-9--11_%7C_12--15_%7C_16%2B_PyTorch-d97724?style=flat-square)](https://jiangweiken22-cmd.github.io/tokencraft/?tier=t3&lang=en)
[![Bilingual EN/ZH](https://img.shields.io/badge/Languages-EN_%7C_%E4%B8%AD%E6%96%87-3f88c5?style=flat-square)](https://jiangweiken22-cmd.github.io/tokencraft/?lang=zh-CN)

### Launch Live Demo (Zero Install)

**[Play in English](https://jiangweiken22-cmd.github.io/tokencraft/?lang=en)** ·
**[启动简体中文版](https://jiangweiken22-cmd.github.io/tokencraft/?lang=zh-CN)** ·
**[84s 11-Shot 3D Opening Film](https://jiangweiken22-cmd.github.io/tokencraft/?cinema=1&lang=en)** ·
**[Island 1: Gudu NPC Guided Meadow](https://jiangweiken22-cmd.github.io/tokencraft/?island=1&lang=en)** ·
**[Islands 2-6: Blender Dioramas & Cards](https://jiangweiken22-cmd.github.io/tokencraft/?island=2&lang=en)** ·
**[Night-Shift Amphitheater Boss Duels](https://jiangweiken22-cmd.github.io/tokencraft/?mode=clinic&lang=en)** ·
**[Dawn Marble Forge & Tarot Studio](https://jiangweiken22-cmd.github.io/tokencraft/?mode=forge&lang=en)**

[![TokenCraft v7.0 preview](docs/media/social-preview.png)](https://jiangweiken22-cmd.github.io/tokencraft/?lang=en)

</div>

## World Story, 84-Second 11-Shot 3D Film, and Gudu NPC Guided Teaching

On first launch (or anytime via `?cinema=1`), TokenCraft renders an **84-second, 11-shot real-time 3D opening film** across four acts (`0s / 22s / 44s / 68s`):

1. **Act I · Letter Wind Isles (Shots 1-3)**: High in the Letter Wind Isles (`信风群岛`), messages ride the trade winds between floating ports until a magnetic storm scatters every sentence into fragments. One vessel keeps walking along the ridge: the steam airship **TokenCraft** (`词灵号`).
2. **Act II · Spark Spirit Gudu (Shots 4-6)**: Inside the front-facing brass furnace lives **Gudu** (`小火灵咕嘟`), sculpted as a living three-layer flame spirit. When words connect across coherent semantic context, Gudu burns them into sunlit steam clouds; mismatched clues make the furnace hiccup and stall.
3. **Act III · Navigator-Tuner & Six Organs (Shots 7-9)**: Inside the herringbone-walnut and cast-iron glass library cabin, you act as the **Navigator-Tuner** (`领航调律官`), playing spirit cards to focus attention on key clues while the hull grows six specialized mechanical LLM organs.
4. **Act IV · Night Sea & Dawn Sanctuary (Shots 10-11)**: Five runaway beasts emerge from the night sea to test every subsystem on unseen tickets before the ship reaches the Dawn Marble Forge Sanctuary (`破晓天工造物圣殿`), where you forge a companion agent of your own.

### Step-by-Step "Explain First, Then Play" Gudu NPC Tutor & 16-Bar Pastoral Music

- **Gudu NPC Guided Teaching (`game/src/npc/npc-tutor.js`)**: At every port, furnace spirit Gudu appears in the bottom-left briefing dock to explain the failure scenario and core mechanism in two concise steps before hands-on experimentation begins. Gudu highlights relevant 3D world landmarks, gives progressive hints on demand (`Ask Gudu`), and responds live to every card cast or clue toggle.
- **Default-On 16-Bar Polyphonic Pastoral Soundtrack (`game/src/audio.js`)**: A continuous 16-bar polyphonic Web Audio pastoral score plays automatically upon interaction (`Music: On`), shifting harmonic voicing across alpine meadows, cloud dioramas, storm Boss duels, coin bursts, and promotion fanfares.

## v7.0 Blender 4.5.9 + 24-Ray BVH AO Architecture (10,650+ 3D Parts)

All 8 playable stations, 5 runaway Bosses, and the walking steam airship are modeled in **Blender 4.5.9** (`tools/gen-*.py`) into **over 10,650 independent 3D parts** with **24-ray BVH ambient occlusion (AO) vertex baking**, staged using asymmetric storybook lighting and golden-ratio diorama composition:

- **Living Three-Layer Flame Gudu & Light-Reactive Steam Clouds**: The 1,939-part steam hull features an open front-facing furnace housing a multi-layered animated 3D flame mesh for Gudu (`gudu-flame-glb.js`) and volumetric steam plumes tinted dynamically by four real-time sky moods (`day`, `sunset`, `starlight`, `storm`).
- **8 Bespoke Blender 4.5.9 Dioramas**:
  - **Island 1**: Six numbered Blender word-cottages (`1..6`) with oversized rooftop plaques around 36,000 wind-blown alpine grass blades and a planar mirror-reflection alpine lake (`island1-glb.js`).
  - **Islands 2-5 (`islands-2to5-glb.js`)**: Twin Preference Lighthouses linked by a suspension bridge (Island 2), a Venetian Water Library arched colonnade and lagoon with moored RAG Airship (Island 3), a Gothic Octagonal Clocktower paired with a 3-Ring Armillary Sphere (Island 4), and a Sunset Dry Dock Gantry Crane with a Hexagonal Auth Gate (Island 5).
  - **Islands 6-8 & 5 Bosses (`islands-6to8-glb.js`)**: Eight Crystal Expert Pavilions and Apprentice Skiff Dock (Island 6), a Storm Amphitheater hosting five articulated mechanical Bosses led by the Brass Gear Wrench Crab (`clinic`), and a Dawn Marble Colonnade Sanctuary with a 3-Ring Sky Array and Forge Anvil (`forge`).

## Four-Step Micro-Loop, 23 Causal Spirit Cards, and Spark Coin Progression

Informed by curriculum design frameworks from Code.org (*How AI Works*), MIT (*Day of AI*), and DeepMind (*Experience AI*), gameplay follows a **four-step micro-loop**: Gudu's pre-play briefing on the failure scene -> dragging a parameter-patch spirit card along a golden Bezier arc onto a 3D target -> live recalculation in the deterministic 8-dimensional causal math kernel (`game/src/kernel.js`) -> unseen holdout verification and reward synthesis.

### 23 Zero-Fake-Damage Spirit Cards & 3 Adaptive Cognitive Tiers (`?tier=t1|t2|t3`)

The deck (`game/src/cards/deck-data.js`) contains **23 cards** with zero RPG attack or hit-point fields: **12 mechanism cards** and **6 curse cards** across the 6 islands, **4 domain corpus cards**, and **1 zero-cost single-ticket overfitting trap card** (`patch_temp`). Right-clicking any card or clicking `?` flips it in 3D to show `Real-World Mental Model -> Underlying Mechanism & Standard Term Badge -> Math Formula & 16+ Runnable PyTorch/MCP Code`:

| Tier | Label & Audience | What Changes Across the Deck and Inspector |
| :--- | :--- | :--- |
| **`t1`** | **`9-11 Discovery`** (`9-11 探索`) | Focuses on Gudu's field briefing and single-variable causal comparison without dense mathematical notation. |
| **`t2`** | **`12-15 X-Ray`** (`12-15 少年进阶`, Default) | Surfaces candidate probability ratios, **1-3 Star compute/energy efficiency ratings**, next-turn KV Cache energy refunds, and unseen holdout blind tests. |
| **`t3`** | **`16+ Deep Code`** (`16+ 深度学习代码`) | Exposes tensor shapes, live `8D` attention matrices, residual norms, Cross-Entropy / DPO / GRPO / KV byte bills, and runnable PyTorch/vLLM/RLVR/MCP snippets. |

### Spark Coins, 5-Rank Navigator Ladder & Painted Victory Treasure Chest (`rewards.js`)

Clearing an island or Boss blind test triggers a golden coin shower and opens a **painted Victory Treasure Chest** awarding **Spark Coins (`星火币`)**, XP, newly grown 3D ship organs, unlocked spirit cards, one of **8 Mastery Badges**, and a concise concept summary card. Players advance across **5 Navigator Ranks** (`Lv.1 Apprentice Stoker` -> `Lv.2 Word Seeker` -> `Lv.3 Trade-Wind Navigator` -> `Lv.4 Spark Core Engineer` -> `Lv.5 Dawn Architect`) and redeem Spark Coins for gilded collector card frames.

## 8 Playable Ports: 6 Islands, 5 Amphitheater Boss Duels, and Marble Forge

| Port | Direct Link | Blender 4.5.9 Landmark & Organ | Causal Card & Kernel Mechanics |
| :--- | :--- | :--- | :--- |
| **Island 1 · Windmill Relay** | [`?island=1`](https://jiangweiken22-cmd.github.io/tokencraft/?island=1&lang=en) | 6 Word-Cottages & Mirror Lake · Steam Core | Gudu step-by-step guided clue selection, 3 broken-letter acts, custom player sentences, `clue_spotlight` & `cool_topp` cards, and unblocked sampling (`Juice 76%` on fruit traps). |
| **Island 2 · Twin Lighthouses** | [`?island=2`](https://jiangweiken22-cmd.github.io/tokencraft/?island=2&lang=en) | Twin Lighthouses · Dual-Needle Compass | Cast `clean_pairs` (dispelling `curse_flattery`) and `dpo_compass` onto the Demonstration and Honest Correction Lighthouses to balance KL penalty $\beta$ across `Raw Base / SFT / DPO`. |
| **Island 3 · Water Library** | [`?island=3`](https://jiangweiken22-cmd.github.io/tokencraft/?island=3&lang=en) | Venetian Lagoon Library · KV Tank & Airship | Land `rag_airship` on `Model Plate Desk` or `Question Focus Stele` to dispel `curse_lost_middle`, and cast `kv_tank` for decode speedup plus a `+1` energy refund on Island 4. |
| **Island 4 · Gothic Clocktower** | [`?island=4`](https://jiangweiken22-cmd.github.io/tokencraft/?island=4&lang=en) | Octagonal Clocktower & 3-Ring Armillary · Coil | Stack `think_gears` on the 3-Ring Armillary for multi-step reasoning and land `step_verifier` on the Summit Bell to catch `curse_reward_hack` lucky guesses. |
| **Island 5 · Dry Dock Gantry** | [`?island=5`](https://jiangweiken22-cmd.github.io/tokencraft/?island=5&lang=en) | Gantry Crane & Hex Auth Gate · MCP Arms | Combine `hex_verifier` (dispelling `curse_solo_judge`) with `ask_first` at the Hex Auth Gate to enforce 2-person authorization and score **100/100 safe abstention** on missing evidence. |
| **Island 6 · Crystal Pavilions** | [`?island=6`](https://jiangweiken22-cmd.github.io/tokencraft/?island=6&lang=en) | 8 Crystal Pavilions & Skiff Dock · MoE Beacon | Cast `expert_router` (dispelling `curse_router_collapse`) and `distill_beam` onto the Apprentice Skiff Dock to pair sparse `Top-k` routing with soft-target distillation ($T_{\text{KD}}$). |
| **Finale A · Storm Amphitheater** | [`?mode=clinic`](https://jiangweiken22-cmd.github.io/tokencraft/?mode=clinic&lang=en) | Classical Amphitheater · 5 Mechanical Bosses | 2-3 turn card duels against *The Stale Wrench Crab*, *The Rush Bell Fiend*, *The Miscount Gear Eel*, *The Flattering Compass Imp*, and *The Buried Page Fog Whale*. Playing the `0`-cost `patch_temp` overfitting patch fails Turn 2's unseen holdout ticket and triggers **Boss revival into Turn 3 (50 pts)**; structural fixes score **100/100**. |
| **Finale B · Dawn Marble Forge** | [`?mode=forge`](https://jiangweiken22-cmd.github.io/tokencraft/?mode=forge&lang=en) | Marble Colonnade & Forge Anvil · 5-Slot Agent | Assemble 5 slots at the Forge Anvil, run a 30-step live `trainLoss / valLoss` curve, edit 3 private RAG fault rules (`E99`, `E22`, `F11`), test poetry or `#TC-2026-...` dispatch tickets, and mint a **`1200x1600` (`3:4`) Destined Spirit Tarot Collector Card** PNG offline. |

An **8-Station Core LLM Codex** (`?codex=1`) and the **Pure Cinema Wallpaper Photo Studio** (`P` key, 4 aspect ratios `16:9` / `3:4` / `9:16` / `1:1` and 4 film/tilt-shift grades) are available from any port.

## v7.0 Real-Time Gameplay Gallery

| Island 1: Gudu NPC Guided Teaching & 6 Blender Cottages | Island 2: Twin Preference Lighthouses Storybook View |
| :---: | :---: |
| ![Island 1 Gudu NPC guided teaching dock, 6 numbered Blender word-cottages, and living 3-layer flame Gudu in front furnace](docs/media/tc-01-title.jpg) | ![Island 2 Twin Preference Lighthouses in asymmetric dusk storybook lighting with 3D spirit card hand](docs/media/tc-02-onboarding.jpg) |
| **Island 3: Venetian Water Library & Moored RAG Airship** | **Island 4: Gothic Octagonal Clocktower & 3-Ring Armillary** |
| ![Island 3 Venetian Water Library arched colonnade around turquoise lagoon with RAG archive airship](docs/media/tc-03-island1-causal.jpg) | ![Island 4 Gothic Octagonal Clocktower and 3-Ring Armillary Sphere above twilight clouds](docs/media/tc-04-six-organs-ship.jpg) |
| **Island 5: Dry Dock Gantry Crane & Hexagonal Auth Gate** | **Night-Shift Amphitheater: Brass Gear Wrench Crab Boss Duel** |
| ![Island 5 Sunset Dry Dock Gantry Crane and Hexagonal Auth Gate with MCP guardrail cards](docs/media/tc-05-island3-rag-dl.jpg) | ![Night-Shift Storm Amphitheater multi-turn card duel against Brass Gear Stale Wrench Crab Boss](docs/media/tc-06-night-clinic.jpg) |
| **Stage-Clear Spark Coin Painted Chest & Rank Promotion** | **Dawn Marble Forge Anvil & `1200x1600` Destined Tarot Card** |
| ![Stage-clear painted Victory Treasure Chest awarding 240 Spark Coins, Lv.2 Word Seeker promotion, and Mastery Badge](docs/media/tc-07-forge-poetry.jpg) | ![Dawn Marble Colonnade Sanctuary and Forge Anvil alongside exported 1200x1600 Destined Spirit Tarot Collector Card](docs/media/tc-08-forge-appliance.jpg) |

## Controls and URL Parameters

| Action | Input |
| :--- | :--- |
| Follow Gudu NPC briefing / request hints | Click `Next` / `Start Hands-On` on Gudu's bottom-left card, or click `Ask Gudu` anytime |
| Drive ship on Island 1 or select clues | `W` `A` `S` `D`, Arrow keys, tap grass, virtual joystick, or click numbered cottage clues |
| Cast, undo, or flip 3D spirit cards | Drag card along golden Bezier arc onto 3D target (or click card); click `Undo` before committing; right-click or click `?` to flip card in 3D |
| Spark Coins, Ranks & Badge Workshop | Click top-bar Spark Coin / Rank capsule (`Lv.1..5`) to open the Mastery Badge Wall and Gilded Card Frame Shop |
| Orbit camera, sky moods & Photo Studio (`P`) | Drag canvas 360 degrees, scroll/pinch to zoom, press `V` for presets, toggle `Music: On/Off`, press `P` for HUD-free Wallpaper & Tarot Studio |
| URL deep links | `?cinema=1`, `?skipCinema=1`, `?island=1..6`, `?act=1..3`, `?mode=clinic`, `?mode=forge`, `?tier=t1\|t2\|t3`, `?quality=low\|medium\|high`, `?codex=1`, `?lang=en\|zh-CN`, `#challenge=<hash>` |

## Local Build and 46-Assertion Verification Suite

Open [`game/index.html`](./game/index.html) directly from disk in any WebGL2 browser, or serve locally:

```bash
python3 -m http.server 8765 --directory game --bind 127.0.0.1
# Open http://127.0.0.1:8765/?lang=en
```

Run the deterministic unit tests, single-file build + hygiene gate, and 46-assertion WebGL2 E2E verification suite with Node.js:

```bash
# 1. Verify deterministic 8D causal math kernel
node tools/verify-kernel.mjs

# 2. Verify 23 zero-fake-damage spirit cards, 5 Boss duels, and 10 Tarot personas
node tools/verify-cards.mjs

# 3. Bundle single-file game/index.html and sync docs/index.html with hygiene checks
node tools/build.mjs --pages

# 4. Run 46-assertion headless WebGL2 E2E suite (11 cinema shots, default pastoral audio, Gudu NPC briefing, Spark Coin chest, 8 Blender routes, Boss revival, 3D flip, P-photo, Tarot, mobile)
node tools/verify-v6-e2e.mjs --out-dir /tmp/tokencraft-v7-qa
```

Automation hooks on `window.__tcTest` (`npcTutor`, `rewards`, `getAudioState`, `openVictoryChestPreview`, `getState`, `navigate`, `playCard`, `undoCard`, `commitTurn`, `inspectCard`, `selectBoss`, `captureWallpaper`, `renderTarotPoster`) and `window.__game` are documented in [`RUN.md`](./RUN.md).

## Scope and License

- Production language models run thousands of embedding dimensions across dozens of transformer layers. TokenCraft executes a deterministic 8-dimensional causal kernel in the browser so every clue switch, card patch, DPO $\beta$ shift, RAG clause edit, and MoE routing update produces reproducible numerical outputs offline.
- Source code and Blender procedural 3D assets are released under the [MIT License](./LICENSE). Vendored `Three.js r187` is MIT licensed; see [`game/THIRD-PARTY-NOTICES.md`](./game/THIRD-PARTY-NOTICES.md).

Part of the **Arkhe Ecosystem**: [ArkheCamp](https://github.com/jiangweiken22-cmd/arkhe-camp) · [ArkheOS](https://github.com/jiangweiken22-cmd/arkhe-os) · [ArkheCoplay](https://github.com/jiangweiken22-cmd/arkhe-coplay)
