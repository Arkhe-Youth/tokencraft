<div align="center">

English | [简体中文](./README.zh-CN.md)

# TokenCraft: Voyage of the Word-Ship

A 3D WebGL simulation and causal workbench for learning how modern Large Language Models and Agents operate. Packaged as a single offline HTML file with zero API keys and zero runtime network requests.

[![Live Demo](https://img.shields.io/badge/Live_Demo-Play_Now-ffb84d?style=flat-square)](https://jiangweiken22-cmd.github.io/tokencraft/?lang=en)
[![License: MIT](https://img.shields.io/badge/License-MIT-4f9d8f?style=flat-square)](./LICENSE)
[![Three.js r187](https://img.shields.io/badge/Three.js-r187_MIT-5c6bc0?style=flat-square)](./game/THIRD-PARTY-NOTICES.md)
[![6 Islands + Bosses + Forge](https://img.shields.io/badge/Content-6_Islands_%2B_5_Bosses_%2B_Forge-7e57c2?style=flat-square)](https://jiangweiken22-cmd.github.io/tokencraft/?island=1&lang=en)
[![3 Adaptive Tiers](https://img.shields.io/badge/Tiers-9--11_%7C_12--15_%7C_16%2B_PyTorch-d97724?style=flat-square)](https://jiangweiken22-cmd.github.io/tokencraft/?tier=t3&lang=en)
[![Bilingual EN/ZH](https://img.shields.io/badge/Languages-EN_%7C_%E4%B8%AD%E6%96%87-3f88c5?style=flat-square)](https://jiangweiken22-cmd.github.io/tokencraft/?lang=zh-CN)

### Launch Live Demo (Zero Install)

**[Play in English](https://jiangweiken22-cmd.github.io/tokencraft/?lang=en)** ·
**[启动简体中文版](https://jiangweiken22-cmd.github.io/tokencraft/?lang=zh-CN)** ·
**[32s 3D Opening Film](https://jiangweiken22-cmd.github.io/tokencraft/?cinema=1&lang=en)** ·
**[Island 1: Next-Token Base](https://jiangweiken22-cmd.github.io/tokencraft/?island=1&lang=en)** ·
**[Islands 2-6: Modern LLM Organs](https://jiangweiken22-cmd.github.io/tokencraft/?island=2&lang=en)** ·
**[Night-Shift Boss Battles](https://jiangweiken22-cmd.github.io/tokencraft/?mode=clinic&lang=en)** ·
**[5-Slot Agent Forge](https://jiangweiken22-cmd.github.io/tokencraft/?mode=forge&lang=en)**

[![TokenCraft preview](docs/media/social-preview.png)](https://jiangweiken22-cmd.github.io/tokencraft/?lang=en)

</div>

## Worldview, 4-Act 3D Opening Film, and Minimalist UI Layering

A magnetic storm has severed the telegraph lines across an island archipelago, leaving residents with half-written letters. You command **TokenCraft** (`词灵号`), a steam-driven rail and sky ship. On your first visit (or anytime via `?cinema=1`), a **32-second real-time 3D widescreen Opening Film** introduces the full journey across four acts:

1. **Act I · Origins**: Lightning severs the valley telegraph towers; the bare steam ship rides out through the fog to mend broken letters token by token.
2. **Act II · Six-Island Evolution**: Climbing above the clouds in a 360-degree crane orbit, the hull physically unfolds five modern mechanical organs (preference compass, KV tank & RAG airship, slow-thinking spiral furnace, brass MCP arms, and 8-petal MoE beacon).
3. **Act III · Night-Shift Boss Clash**: A towering 3D runaway anomaly Boss hurls hallucination lightning at the bow; the hexagonal auth shield blocks the strike before the archive airship and prism beacon shatter the Boss with a golden truth beam.
4. **Act IV · Dawn Agent Forge**: Floating poetry petals and aurora skies lead into the final Agent Forge, settling smoothly into the cover viewport.

To keep over **70% of the viewport open to the 3D vessel and valley**, TokenCraft v5.0 uses a two-layer interface:

- **Minimalist Primary HUD (65%+ less on-screen text)**: The cover screen, Island 1 continuation card, and `#cabinDock` show only interactive switches, sliders, visual meters, mini Loss curves, and a single-line verdict badge.
- **On-Demand Secondary Drawers**: Clicking the Voyage Map button opens `#voyageModal` (all 8 destinations and control reference), while clicking `Lab & Principles`, `8D Matrix & PyTorch`, or `Edit 3 Private Rules` opens `#detailModal` with full causal comparisons, custom phrase ablation switches, `8D` numerical matrices, PyTorch/vLLM/RLVR/MCP code snippets, and live-synced RAG rule tables.

All 3D geometry, hand-painted procedural textures, pooled 3D shockwaves, lightning arcs, poetry petals, deterministic 8D vector math, and stereo Web Audio music and spatial sound effects run locally on a vendored copy of Three.js r187 at 60 FPS across desktop and mobile (`375x667`, `390x844`, `844x390`).

## Three Adaptive Tiers on the Same Ship

Switch tiers at any moment from the cover pills, the top-bar capsule, or `?tier=t1|t2|t3`:

| Tier | Audience | What Changes Across Primary & Secondary Views |
| :--- | :--- | :--- |
| **`t1` · 9-11 Discovery** | Ages 9-11 | Focuses on hypothesis testing: flip context or organ switches on the clean primary deck, watch the 3D ship hit the target or derail in the clouds, and open `Why? Principles` for story analogies. |
| **`t2` · 12-15 X-Ray** | Ages 12-15 (Default) | Displays live attention percentages, a **1-3 Star compute budget badge** rewarding minimal sufficient token selection, and one-click `#challenge=` puzzle URL sharing. |
| **`t3` · 16+ Deep Code** | Ages 16+ & Adults | Adds a dedicated **`8D Matrix & PyTorch`** trigger on every island that opens `#detailModal` directly to live `8D` attention matrices, residual norms, Cross-Entropy / DPO / GRPO / KV byte bills, and minimal **PyTorch, vLLM, RLVR, and MCP** reference code without blocking the 3D hull. |

## 6 Research Islands, Night-Shift Boss Battles, and 5-Slot Agent Forge

| Port | Direct Link | 3D Hull Organ / Entity | Causal Experiments |
| :--- | :--- | :--- | :--- |
| **Island 1 · Next-Token Base** | [`?island=1`](https://jiangweiken22-cmd.github.io/tokencraft/?island=1&lang=en) | Base Steam Transformer Core | Three broken-letter acts plus **custom user phrases** and ablation switches in `#detailModal`. Zero blocking: picking fruit-trap clues (`red apple + so sweet`) lets you fly into the clouds where `Juice 76%` dominates, producing *"Bite red apple so sweet, pick up Apple new **Juice**"* with a full causal replay. |
| **Island 2 · Preference Compass** | [`?island=2`](https://jiangweiken22-cmd.github.io/tokencraft/?island=2&lang=en) | Dual-Needle Bow Compass | Sweep KL penalty $\beta$ and inject or purge flattering poison pairs while watching the 3D compass needles and sycophancy lamp react; inspect full `Raw Base / SFT / DPO` replies in `#detailModal`. |
| **Island 3 · KV Tank & Archive Airship** | [`?island=3`](https://jiangweiken22-cmd.github.io/tokencraft/?island=3&lang=en) | Portside Glass KV Tank & Airship | Toggle `KV Cache` to measure decode speedup, pit **8-manual context stuffing** (triggering Lost-in-the-Middle overload) against **Top-k RAG**, and unplug the manual cable to test citation grounding. |
| **Island 4 · Slow-Thinking Coil** | [`?island=4`](https://jiangweiken22-cmd.github.io/tokencraft/?island=4&lang=en) | Stern Spiral Sub-Furnace | Dial test-time thinking loops (`0..6`), toggle `RLVR` verifiable rewards, inject bogus-step lucky-answer samples, and enable the step-consistency verifier to catch reward hacking. |
| **Island 5 · Brass MCP Arms & Shield** | [`?island=5`](https://jiangweiken22-cmd.github.io/tokencraft/?island=5&lang=en) | Under-Hull Brass Arms & Hex Shield | Contrast a solo self-approving agent against a 3-role split (`Diagnose + Dispatch + Auth Guard`), triggering the 3D shield and **100/100 safe abstention** when field evidence is incomplete. |
| **Island 6 · MoE Prism Beacon & Skiff** | [`?island=6`](https://jiangweiken22-cmd.github.io/tokencraft/?island=6&lang=en) | 8-Petal Prism Tower & Skiff | Sweep `Top-k (1/2/4/8)` active experts, disable load-balancing auxiliary loss to observe router collapse, and tune distillation temperature $T_{\text{KD}}$ to train the starboard apprentice skiff. |
| **Finale A · Night-Shift Boss Battles** | [`?mode=clinic`](https://jiangweiken22-cmd.github.io/tokencraft/?mode=clinic&lang=en) | 5 Runaway 3D Bosses + All 6 Organs | Face *Stale-Rule Phantom, Reckless Dispatcher, Fast-Guess Glitch, Flattery Siren,* and *Mid-Context Void* hovering in the night sky. Enforces **Step 1: bet root-cause organ -> Step 2: apply single-point fix -> Step 3: unseen 2nd holdout cross-check**. Wrong bets trigger Boss lightning counter-attacks; true root fixes fire a truth beam that shatters the 3D Boss. |
| **Finale B · 5-Slot Agent Forge** | [`?mode=forge`](https://jiangweiken22-cmd.github.io/tokencraft/?mode=forge&lang=en) | Dynamic Organ Assembly | Mix 5 core slots, run a **30-step live `trainLoss / valLoss` curve** with progressive audio cues, open `#detailModal` to edit 3 private RAG appliance fault rules (`E99`, `E22`, `F11`) with instant write-back, generate classical poetry with petal bursts or stamped `#TC-2026-...` service tickets, and share via `#challenge=`. |

An **8-Station Core LLM Codex** (`?codex=1`) is also accessible at any time for isolated drills on tokenization, cosine similarity, positional order, attention, causal masking, residual retention, Top-p sampling, and autoregressive decoding.

## Screenshot Gallery

| Cover: Minimalist Poster & 3 Adaptive Tiers | 4-Act 3D Opening Film & Story Tour |
| :---: | :---: |
| ![Cover screen with 3 adaptive learner tiers and clean 3D valley view](docs/media/tc-01-title.jpg) | ![Opening film and story tour explaining broken-letter tokenization and next-word sampling](docs/media/tc-02-onboarding.jpg) |
| **Island 1: True Causal Clues & 3-Star Budget** | **Evolved 3D Hull: 6 Mechanical LLM Organs** |
| ![Island 1 causal clue selection earning 3-Star compute efficiency](docs/media/tc-03-island1-causal.jpg) | ![3D TokenCraft ship equipped with dual-needle compass, KV tank, RAG airship, RLVR coil, MCP arms, and 8-petal MoE tower](docs/media/tc-04-six-organs-ship.jpg) |
| **Island 3 (`16+` Tier): KV/RAG & PyTorch Drawer** | **Finale A: Night-Shift 3D Runaway Boss Battles** |
| ![Island 3 KV Cache and RAG dock with Tier 3 matrix and code inspector](docs/media/tc-05-island3-rag-dl.jpg) | ![Night-Shift Boss Battle root-cause diagnosis and holdout cross-check](docs/media/tc-06-night-clinic.jpg) |
| **Finale B: 30-Step Loss & Poetry Cross-Test** | **Finale B: Private RAG Rules & Guarded MCP Dispatch** |
| ![5-Slot Agent Forge training curve and classical poetry cross-test](docs/media/tc-07-forge-poetry.jpg) | ![5-Slot Agent Forge custom RAG fault rules and guarded MCP technician dispatch](docs/media/tc-08-forge-appliance.jpg) |

## Controls and URL Parameters

| Action | Input |
| :--- | :--- |
| Drive ship on Island 1 or toggle clues | `W` `A` `S` `D`, Arrow keys, tap grass, left-thumb virtual joystick, or click left-panel token chips |
| Orbit & zoom 3D ship (all ports) | Drag canvas 360 degrees, scroll wheel or two-finger pinch to zoom, press `V` to cycle camera presets |
| Collect / Refine / Refine & Fly | `Space`, `E`, `F`, or `Refine & Fly` button |
| Open 8-Port Voyage Map / Deep-Dive Drawer | Click top-bar route badge (`Island 1/8 ▾`) or any `Lab & Principles` / `8D Matrix & PyTorch` button (`ESC` closes) |
| Collapse cabin dock for full 3D view | Click `Fold ▾` on the `#cabinDock` header |
| URL deep links | `?cinema=1`, `?skipCinema=1`, `?island=1..6`, `?act=1..3`, `?mode=clinic`, `?mode=forge`, `?tier=t1\|t2\|t3`, `?codex=1`, `?lang=en\|zh-CN`, `#challenge=<hash>` |

## Local Build and Offline Verification

Open offline directly from disk:

- Double-click [`game/index.html`](./game/index.html) in Chrome, Edge, or Safari, or serve locally:

```bash
python3 -m http.server 8765 --directory game --bind 127.0.0.1
# Open http://127.0.0.1:8765/?lang=en
```

Rebuild from source with Node.js:

```bash
# Verify deterministic causal math kernel
node tools/verify-kernel.mjs

# Bundle single-file offline game/index.html + hygiene gate
node tools/build.mjs

# Sync docs/index.html with GitHub Pages metadata + hygiene gate
node tools/build.mjs --pages
```

`tools/build.mjs` runs an automatic pre-write hygiene gate verifying zero external scripts or runtime URLs, zero local user paths, zero third-party IP terms, and zero em-dashes. Automation hooks on `window.__game` (`startCinema`, `skipCinema`, `jumpCinemaAct`, `getCinemaState`, `openVoyageMap`, `openDetailModal`, `setTier`, `goToIsland`, `openClinic`, `openForge`, `getSnapshot`) are documented in [`RUN.md`](./RUN.md).

## Scope and License

- Production language models process thousands of dimensions across dozens of layers and heads. TokenCraft runs a deterministic 8-dimensional causal kernel in the browser so every clue switch, temperature change, DPO $\beta$ shift, RAG chunk edit, and MoE routing change produces reproducible mathematical outputs offline.
- Source code and procedural assets are released under the [MIT License](./LICENSE). Vendored `Three.js r187` is MIT licensed; see [`game/THIRD-PARTY-NOTICES.md`](./game/THIRD-PARTY-NOTICES.md).

Part of the **Arkhe Ecosystem**: [ArkheCamp](https://github.com/jiangweiken22-cmd/arkhe-camp) · [ArkheOS](https://github.com/jiangweiken22-cmd/arkhe-os) · [ArkheCoplay](https://github.com/jiangweiken22-cmd/arkhe-coplay)
