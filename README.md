<div align="center">

English | [简体中文](./README.zh-CN.md)

# TokenCraft v6.0: Voyage of the Word-Ship

A 3D WebGL2 causal deckbuilding game and interactive workbench for learning how modern Large Language Models and Agents operate. Packaged as a single offline HTML file with zero API keys and zero runtime network requests.

[![Live Demo](https://img.shields.io/badge/Live_Demo-Play_v6.0-ffb84d?style=flat-square)](https://jiangweiken22-cmd.github.io/tokencraft/?lang=en)
[![License: MIT](https://img.shields.io/badge/License-MIT-4f9d8f?style=flat-square)](./LICENSE)
[![Three.js r187](https://img.shields.io/badge/Three.js-r187_MIT-5c6bc0?style=flat-square)](./game/THIRD-PARTY-NOTICES.md)
[![23 Causal Cards + 7 Dioramas](https://img.shields.io/badge/Deck-23_Causal_Cards_%2B_5_Bosses-7e57c2?style=flat-square)](https://jiangweiken22-cmd.github.io/tokencraft/?island=2&lang=en)
[![3 Adaptive Tiers](https://img.shields.io/badge/Tiers-9--11_%7C_12--15_%7C_16%2B_PyTorch-d97724?style=flat-square)](https://jiangweiken22-cmd.github.io/tokencraft/?tier=t3&lang=en)
[![Bilingual EN/ZH](https://img.shields.io/badge/Languages-EN_%7C_%E4%B8%AD%E6%96%87-3f88c5?style=flat-square)](https://jiangweiken22-cmd.github.io/tokencraft/?lang=zh-CN)

### Launch Live Demo (Zero Install)

**[Play in English](https://jiangweiken22-cmd.github.io/tokencraft/?lang=en)** ·
**[启动简体中文版](https://jiangweiken22-cmd.github.io/tokencraft/?lang=zh-CN)** ·
**[84s 11-Shot 3D Opening Film](https://jiangweiken22-cmd.github.io/tokencraft/?cinema=1&lang=en)** ·
**[Island 1: Alpine Relay](https://jiangweiken22-cmd.github.io/tokencraft/?island=1&lang=en)** ·
**[Islands 2-6: Cloud Dioramas & Cards](https://jiangweiken22-cmd.github.io/tokencraft/?island=2&lang=en)** ·
**[Night-Shift Boss Card Duels](https://jiangweiken22-cmd.github.io/tokencraft/?mode=clinic&lang=en)** ·
**[Dawn Agent Forge & Tarot Studio](https://jiangweiken22-cmd.github.io/tokencraft/?mode=forge&lang=en)**

[![TokenCraft v6.0 preview](docs/media/social-preview.png)](https://jiangweiken22-cmd.github.io/tokencraft/?lang=en)

</div>

## World Story and 84-Second 11-Shot Real-Time 3D Opening Film

On first launch (or anytime via `?cinema=1`), TokenCraft renders an **84-second, 11-shot real-time 3D opening film** across four acts (`0s / 22s / 44s / 68s`):

1. **Act I · Letter Wind Isles (Shots 1-3)**: High in the Letter Wind Isles (`信风群岛`), messages ride the trade winds between floating ports until a magnetic storm scatters every sentence into drifting fragments. One vessel keeps walking along the ridge: the steam airship **TokenCraft** (`词灵号`).
2. **Act II · Spark Spirit Gudu (Shots 4-6)**: Inside the brass furnace heart lives **Gudu** (`小火灵咕嘟`). When words connect across coherent semantic context, Gudu burns them into clean steam thrust; when mismatched clues are fed together, the furnace hiccups, puffs coal soot, and stalls.
3. **Act III · Navigator-Tuner & Six Organs (Shots 7-9)**: Stepping into the herringbone-walnut and cast-iron glass library cabin, you act as the **Navigator-Tuner** (`领航调律官`), playing spirit cards to focus attention on the right clues. Across six islands, the hull unfolds six specialized mechanical LLM organs.
4. **Act IV · Night Sea & Dawn Sanctuary (Shots 10-11)**: Five runaway beasts emerge from the night sea to test every subsystem on unseen cases before the ship reaches the Dawn Sanctuary Agent Forge (`天空造物港`), where you assemble a companion agent of your own.

## v6.0 3D Rendering Architecture and 7 Floating Cloud Dioramas

All geometry, shaders, textures, causal vector math, and stereo Web Audio synthesis run locally at 60 FPS on a vendored copy of Three.js r187:

- **1,939-Part Blender Procedural Airship**: Built via `tools/gen-castle-glb.py` into `game/src/assets/castle-glb.js`, the walking steam hull comprises 1,939 independent micro-parts with articulated legs, furnace shutters, and six animated LLM organs (`transformer`, `compass`, `ragAirship`, `rlvrCoil`, `mcpArms`, `moeTower`).
- **Single-Pass Linear HDR Pipeline & Procedural PMREM**: `game/src/render/pipeline.js` drives linear HDR lighting, tone mapping, and procedural PMREM metallic environment reflections across **four real-time sky moods**: Sunny Day (`day`), Rose Dusk (`sunset`), Starry Meteor Night (`starlight`), and Magnetic Thunderstorm (`storm`).
- **36,000 Wind-Blown Alpine Grass Blades & Planar Mirror Lake**: Island 1 features 36,000 GPU-instanced alpine grass blades swaying in wind waves around a planar mirror-reflection alpine lake and miniature cottage eaves with wooden token plaques.
- **7 Isolated Floating Cloud Dioramas**: Islands 2 through 6, the Night-Shift Eclipse Storm Altar, and the Dawn Sanctuary Agent Forge each mount an independent miniature 3D diorama above the cloud sea (`game/src/islands/dioramas.js`) with spatial drop targets and zero prop bleed from Island 1.

## Four-Step Micro-Loop, 23 Zero-Fake-Damage Spirit Cards, and 3 Cognitive Tiers

Informed by curriculum design principles from Code.org (*How AI Works*), MIT (*Day of AI*), and DeepMind (*Experience AI*), every port runs a consistent **four-step micro-loop** inside a single-line context bar:

1. **Observe the failure scene** on the floating diorama or incoming ticket.
2. **Cast a parameter-patch spirit card** by dragging a golden Bezier rune arc onto a 3D ship cabin or diorama drop target.
3. **Inspect live recalculation** from the deterministic 8-dimensional causal math kernel (`game/src/kernel.js`).
4. **Verify generalization** on an unseen holdout prompt and flip the card for progressive mechanism analysis.

### 23 Parameter-Patch Spirit Cards with 3D Flip Inspection

The deck (`game/src/cards/deck-data.js`) contains **23 cards** with zero RPG attack or hit-point fields: **12 mechanism cards** and **6 curse cards** across the 6 islands (every curse paired with a deterministic dispel mechanism), **4 domain corpus cards** for the Agent Forge, and **1 zero-cost single-ticket shortcut trap card** (`patch_temp`). Right-clicking any card or clicking `?` flips the card in 3D to reveal three progressive layers on its back:

1. **Real-World Mental Model**: Concrete operational analogy without jargon inflation.
2. **Underlying Mechanism & Standard Term Badge**: Exact engineering trade-off and canonical LLM terminology (`Top-k RAG`, `DPO Beta Leash`, `RLVR Step Verifier`, `MCP Auth Guard`, `Sparse MoE Router`).
3. **Math Formula & `16+` Runnable Code**: Exact objective equations, KV byte bills, live tensor outputs, and minimal runnable **PyTorch, vLLM, RLVR, and MCP** code.

### Three Non-Infantilized Adaptive Tiers (`?tier=t1|t2|t3`)

| Tier | Label & Audience | What Changes Across the Deck and Inspector |
| :--- | :--- | :--- |
| **`t1`** | **`9-11 Discovery`** (`9-11 探索`) | Focuses on field observation and single-variable causal experiments, hiding dense notation while preserving accurate statistical cause and effect. |
| **`t2`** | **`12-15 X-Ray`** (`12-15 透视`, Default) | Surfaces candidate probability ratios, **1-3 Star compute/energy budget ratings**, next-turn KV Cache energy refunds, and unseen holdout comparisons. |
| **`t3`** | **`16+ Deep Code`** (`16+ 深度学习代码`) | Exposes tensor shapes, live `8D` attention matrices, residual norms, Cross-Entropy / DPO / GRPO / KV byte bills, and runnable PyTorch/MCP snippets on flipped card backs and `#detailModal`. |

## 8 Playable Ports: 6 Islands, 5 Multi-Turn Boss Duels, and Dawn Agent Forge

| Port | Direct Link | 3D Diorama & Organ | Causal Card & Kernel Mechanics |
| :--- | :--- | :--- | :--- |
| **Island 1 · Windmill Relay** | [`?island=1`](https://jiangweiken22-cmd.github.io/tokencraft/?island=1&lang=en) | Alpine Mirror Lake · Steam Core | Three broken-letter acts plus custom player sentences, `clue_spotlight` and `cool_topp` cards (dispelling `curse_fever`), and unblocked causal sampling where fruit clues shift sky probabilities to `Juice 76%`. |
| **Island 2 · Twin-Moon Balance** | [`?island=2`](https://jiangweiken22-cmd.github.io/tokencraft/?island=2&lang=en) | Balance Port · Dual-Needle Compass | Cast `clean_pairs` (dispelling `curse_flattery`) and `dpo_compass` onto `sft_demo` / `dpo_truth` targets to balance KL penalty $\beta$ across `Raw Base`, `SFT`, and `DPO`. |
| **Island 3 · Crystal Archive** | [`?island=3`](https://jiangweiken22-cmd.github.io/tokencraft/?island=3&lang=en) | Cloud Library · KV Tank & Airship | Land `rag_airship` on spatial targets (`Model Plate` or `Question Focus`) to dispel `curse_lost_middle`, and cast `kv_tank` to earn a `+1` energy refund for Island 4. |
| **Island 4 · Astrolabe Cliff** | [`?island=4`](https://jiangweiken22-cmd.github.io/tokencraft/?island=4&lang=en) | Clockwork Cliff · Slow-Thinking Coil | Stack `think_gears` for multi-step test-time compute and land `step_verifier` on `rlvr_bell` to catch `curse_reward_hack` lucky guesses. |
| **Island 5 · Steam Dockyard** | [`?island=5`](https://jiangweiken22-cmd.github.io/tokencraft/?island=5&lang=en) | Brass Dockyard · MCP Arms & Shield | Combine `hex_verifier` (dispelling `curse_solo_judge`) with `ask_first` on `mcp_gate` to enforce 3-role separation and achieve **100/100 safe abstention** when fault proof is missing. |
| **Island 6 · Aurora Prism Port** | [`?island=6`](https://jiangweiken22-cmd.github.io/tokencraft/?island=6&lang=en) | Prism Sanctuary · MoE Beacon & Skiff | Cast `expert_router` (dispelling `curse_router_collapse`) and `distill_beam` onto `kd_cradle` to pair sparse `Top-k` routing with soft-target distillation ($T_{\text{KD}}$). |
| **Finale A · Eclipse Storm Boss Duels** | [`?mode=clinic`](https://jiangweiken22-cmd.github.io/tokencraft/?mode=clinic&lang=en) | Night Altar · 5 Runaway Beasts | 2-3 turn card duels against *The Stale Wrench Crab*, *The Rush Bell Fiend*, *The Miscount Gear Eel*, *The Flattering Compass Imp*, and *The Buried Page Fog Whale*. Turn 1 locks the faulty cabin; Turn 2 tests an unseen holdout ticket. Playing the `0`-cost `patch_temp` trap card fails the blind test and triggers **Boss revival into Turn 3 (50 pts)**; root-cause combos or guarded abstention score **100/100**. |
| **Finale B · Dawn Sanctuary Forge** | [`?mode=forge`](https://jiangweiken22-cmd.github.io/tokencraft/?mode=forge&lang=en) | Sky Forge · 5-Slot Agent & Tarot | Assemble 5 slots, run a 30-step live `trainLoss / valLoss` curve, edit 3 private RAG fault rules (`E99`, `E22`, `F11`), test classical poetry or `#TC-2026-...` dispatch tickets, and export a **`1200x1600` (`3:4`) Destined Spirit Tarot Collector Card** PNG offline. |

An **8-Station Core LLM Codex** (`?codex=1`) remains available from the top bar for isolated drills on tokenization, cosine similarity, RoPE order, attention, causal masking, residual connections, Top-p sampling, and autoregressive decoding.

## Built-In Cinema Wallpaper Studio (`P` Key) & `1200x1600` Tarot Exporter

- **Pure Cinema Wallpaper Mode (`P` Key)**: Press `P` at any port to hide all HUD elements, orbit the 3D camera freely or pick from 3 presets (`Isle Vista`, `Hero Low`, `Broadside`), switch between **4 aspect ratios** (`16:9` `1920x1080`, `3:4` `1200x1600`, `9:16` `1080x1920`, `1:1` `1440x1440`), apply **4 film and miniature tilt-shift grades** (`Original`, `Golden Dawn`, `Aurora Night`, `Tilt-Shift`), and export crisp offline PNG wallpapers.
- **Destined Spirit Tarot Collector Card (`1200x1600`, `3:4`)**: Evaluates your 5-slot Forge assembly and live agent run against 10 Major Arcana engineering personas (`0 The Fool · Recipe Tainted Poet` through `XVII The Star · Rule Keeping Master Dispatcher` and `XXI The World · Voyaging Apprentice Spirit`), rendering a gilded `1200x1600` collector PNG with your `#challenge=` signature for offline download.

## v6.0 Real-Time Gameplay Gallery

| Sunny Alpine Grass Sea, Mirror Lake & 1,939-Part Cover | 84s 11-Shot Opening Film: Navigator Library Cabin |
| :---: | :---: |
| ![v6.0 cover with 36,000 alpine grass blades, planar mirror lake, and 1,939-part TokenCraft hull](docs/media/tc-01-title.jpg) | ![84-second 11-shot opening film showing walnut library cabin and 3D spirit cards](docs/media/tc-02-onboarding.jpg) |
| **Island 1: Mirror Lake Cottages & True Causal Continuation** | **Island 4: Obsidian Clocktower Diorama & Gilded Spirit Hand** |
| ![Island 1 alpine mirror lake, matched Act 1 context bar, dark-emerald gilded action button, and cottage token plaques](docs/media/tc-03-island1-causal.jpg) | ![Island 4 octagonal obsidian and brass pointed-arch clocktower diorama above clouds with full bottom-revealed 3D spirit hand](docs/media/tc-04-six-organs-ship.jpg) |
| **3D Flipped Card Back: 3-Layer Progressive PyTorch View** | **Eclipse Storm Altar: 5 Runaway Beasts Multi-Turn Duel** |
| ![Fully flattened 3D flipped spirit card back showing mental model, mechanism badge, math formula, and runnable PyTorch code](docs/media/tc-05-island3-rag-dl.jpg) | ![Night-Shift Eclipse Storm Boss duel with Stale Wrench Crab and multi-turn holdout verification](docs/media/tc-06-night-clinic.jpg) |
| **Photo Studio (`P` Key): Pure `1920x1080` Golden Dawn Still** | **Dawn Sanctuary Forge & `1200x1600` Destined Tarot Card** |
| ![P-key Photo Mode pure 1920x1080 Golden Dawn HUD-free wallpaper capture](docs/media/tc-07-forge-poetry.jpg) | ![Dawn Sanctuary Agent Forge alongside exported 1200x1600 vertical Tarot collector card](docs/media/tc-08-forge-appliance.jpg) |

## Controls and URL Parameters

| Action | Input |
| :--- | :--- |
| Drive ship on Island 1 or select clues | `W` `A` `S` `D`, Arrow keys, tap grass, virtual joystick, or click token chips |
| Cast or inspect 3D spirit cards | Drag card along golden Bezier arc onto 3D cabin/diorama target (or click card); right-click or click `?` to flip card in 3D |
| Orbit & zoom 3D camera / cycle sky mood | Drag canvas 360 degrees, scroll or pinch to zoom, press `V` for camera presets, click top-bar sky mood pill (`Day / Sunset / Starlight / Storm`) |
| Pure Cinema Wallpaper & Tarot Studio | Press `P` to enter/exit HUD-free Photo Mode; click `Destined Tarot Card` in Forge or Photo Studio |
| Voyage Map & Deep-Dive Modals | Click route pill (`Island 1/8`) for `#voyageModal`, or `Lab & Principles` / `8D Matrix & PyTorch` for `#detailModal` (`ESC` closes) |
| URL deep links | `?cinema=1`, `?skipCinema=1`, `?island=1..6`, `?act=1..3`, `?mode=clinic`, `?mode=forge`, `?tier=t1\|t2\|t3`, `?quality=low\|medium\|high`, `?codex=1`, `?lang=en\|zh-CN`, `#challenge=<hash>` |

## Local Build and Verification Suite

Run offline directly from disk by opening [`game/index.html`](./game/index.html) in any WebGL2 browser, or serve locally:

```bash
python3 -m http.server 8765 --directory game --bind 127.0.0.1
# Open http://127.0.0.1:8765/?lang=en
```

Run the deterministic unit tests, single-file build + hygiene gate, and 38-assertion WebGL2 E2E verification suite with Node.js:

```bash
# 1. Verify deterministic 8D causal math kernel
node tools/verify-kernel.mjs

# 2. Verify 23 zero-fake-damage spirit cards, 5 Boss duels, and 10 Tarot personas
node tools/verify-cards.mjs

# 3. Bundle single-file game/index.html and sync docs/index.html with hygiene checks
node tools/build.mjs --pages

# 4. Run 38-assertion headless WebGL2 E2E verification (11 cinema shots, 8 routes, cards, Boss revival, flip, P-photo, Tarot, mobile)
node tools/verify-v6-e2e.mjs --out-dir /tmp/tokencraft-v6-qa
```

Automation hooks on `window.__tcTest` (`getState`, `jumpCinemaShot`, `skipCinema`, `navigate`, `setTier`, `setLang`, `setMood`, `getHand`, `playCard`, `commitTurn`, `inspectCard`, `selectBoss`, `enterPhotoMode`, `captureWallpaper`, `renderTarotPoster`, `getDioramaStage`) and `window.__game` are documented in [`RUN.md`](./RUN.md).

## Scope and License

- Production language models run thousands of embedding dimensions across dozens of transformer layers. TokenCraft executes a deterministic 8-dimensional causal kernel in the browser so every clue switch, card patch, DPO $\beta$ shift, RAG clause edit, and MoE routing update produces reproducible numerical outputs offline.
- Source code and procedural 3D assets are released under the [MIT License](./LICENSE). Vendored `Three.js r187` is MIT licensed; see [`game/THIRD-PARTY-NOTICES.md`](./game/THIRD-PARTY-NOTICES.md).

Part of the **Arkhe Ecosystem**: [ArkheCamp](https://github.com/jiangweiken22-cmd/arkhe-camp) · [ArkheOS](https://github.com/jiangweiken22-cmd/arkhe-os) · [ArkheCoplay](https://github.com/jiangweiken22-cmd/arkhe-coplay)
