<div align="center">

English | [简体中文](./README.zh-CN.md)

# TokenCraft: Voyage of the Word-Ship

A 3D WebGL simulation and causal workbench for learning how modern Large Language Models and Agents operate. Packaged as a single offline HTML file with zero API keys and zero runtime network requests.

[![Live Demo](https://img.shields.io/badge/Live_Demo-Play_Now-ffb84d?style=flat-square)](https://jiangweiken22-cmd.github.io/tokencraft/?lang=en)
[![License: MIT](https://img.shields.io/badge/License-MIT-4f9d8f?style=flat-square)](./LICENSE)
[![Three.js r187](https://img.shields.io/badge/Three.js-r187_MIT-5c6bc0?style=flat-square)](./game/THIRD-PARTY-NOTICES.md)
[![6 Islands + Clinic + Forge](https://img.shields.io/badge/Content-6_Islands_%2B_Clinic_%2B_Forge-7e57c2?style=flat-square)](https://jiangweiken22-cmd.github.io/tokencraft/?island=1&lang=en)
[![3 Adaptive Tiers](https://img.shields.io/badge/Tiers-9--11_%7C_12--15_%7C_16%2B_PyTorch-d97724?style=flat-square)](https://jiangweiken22-cmd.github.io/tokencraft/?tier=t3&lang=en)
[![Bilingual EN/ZH](https://img.shields.io/badge/Languages-EN_%7C_%E4%B8%AD%E6%96%87-3f88c5?style=flat-square)](https://jiangweiken22-cmd.github.io/tokencraft/?lang=zh-CN)

### Launch Live Demo (Zero Install)

**[Play in English](https://jiangweiken22-cmd.github.io/tokencraft/?lang=en)** ·
**[启动简体中文版](https://jiangweiken22-cmd.github.io/tokencraft/?lang=zh-CN)** ·
**[Island 1: Next-Token Base](https://jiangweiken22-cmd.github.io/tokencraft/?island=1&lang=en)** ·
**[Islands 2-6: Modern LLM Organs](https://jiangweiken22-cmd.github.io/tokencraft/?island=2&lang=en)** ·
**[Night-Shift Clinic](https://jiangweiken22-cmd.github.io/tokencraft/?mode=clinic&lang=en)** ·
**[5-Slot Agent Forge](https://jiangweiken22-cmd.github.io/tokencraft/?mode=forge&lang=en)**

[![TokenCraft preview](docs/media/social-preview.png)](https://jiangweiken22-cmd.github.io/tokencraft/?lang=en)

</div>

## Worldview and Core Loop

A magnetic storm has severed the telegraph lines across an island archipelago, leaving residents with half-written letters. You command **TokenCraft** (`词灵号`), a steam-driven rail and sky ship. The ship holds no memorized book of finished replies. To complete a broken letter, it slices raw text into numbered tokens, weighs earlier context clues across multi-deck workshops, carves new features onto an exposed residual main beam (`+x`), and rises into the Cloud Wind-Wheel to sample one token by probability before rolling forward one step.

As a bare steam hull on Island 1, the ship only predicts likely continuations and can easily drift into orchard traps or high-temperature hallucinations. Across Islands 2 through 6, you dock at five engineering ports and physically grow five mechanical organs onto the 3D hull: a dual-needle bow preference compass, a calibrated glass KV memory tank with a tethered archive airship, a stern spiral slow-thinking furnace, twin brass MCP tool arms with a hexagonal permission shield, and an 8-petal MoE prism beacon paired with a miniature apprentice skiff.

All 3D meshes, procedural hand-painted textures, cel-shaded lighting, particle effects, deterministic 8D vector math, and Web Audio sound synthesis run locally in JavaScript on a vendored copy of Three.js r187. Mobile viewports (`375x667`, `390x844`, `844x390`) adapt automatically with a single-row top bar, left-thumb virtual joystick, and collapsible `40px` cabin dock bar so the 3D vessel stays clear and rotatable at 60 FPS.

## Three Adaptive Tiers on the Same Ship

Switch tiers at any moment from the cover screen, the top-bar pill, or `?tier=t1|t2|t3`:

| Tier | Audience | What Changes on Deck |
| :--- | :--- | :--- |
| **`t1` · Junior Navigator** | Ages 9-11 | Focuses on detective hypothesis testing: predict what the ship will say, flip context or organ switches, and watch the ship hit the target or derail in the clouds. Heavy equations stay hidden. |
| **`t2` · Mechanism Explorer** | Ages 12-15 (Default) | Displays live attention X-ray percentages, a **1-3 Star compute budget meter** rewarding minimal sufficient token selection, and one-click `#challenge=` puzzle URL generation. |
| **`t3` · Deep Learning & Code** | Ages 16+ & Adults | Auto-expands the tensor and framework inspector with live `8D` attention weight matrices, residual stream norms, Cross-Entropy Loss / DPO Margin / GRPO Advantage / KV byte bills, and minimal reference snippets in **PyTorch, vLLM, RLVR, and MCP**. |

## 6 Research Islands and 2 Engineering Finales

| Port | Direct Link | 3D Hull Organ | Causal Experiments |
| :--- | :--- | :--- | :--- |
| **Island 1 · Next-Token Base** | [`?island=1`](https://jiangweiken22-cmd.github.io/tokencraft/?island=1&lang=en) | Base Steam Transformer Core | Three broken-letter acts plus **custom user sentences**. Zero burnt-pot blocking: picking fruit-trap clues (`red apple + so sweet`) lets you refine and fly into the clouds where `Juice 76%` dominates, producing *"Bite red apple so sweet, pick up Apple new **Juice**"* with a full causal replay. |
| **Island 2 · Preference Compass** | [`?island=2`](https://jiangweiken22-cmd.github.io/tokencraft/?island=2&lang=en) | Dual-Needle Bow Compass | Compare `Raw Base`, `SFT`, and `DPO` replies side by side on leading prompts. Sweep KL penalty $\beta$ and inject or purge flattering poison pairs while watching the 3D compass needles and sycophancy warning lamp respond. |
| **Island 3 · KV Tank & Archive Airship** | [`?island=3`](https://jiangweiken22-cmd.github.io/tokencraft/?island=3&lang=en) | Portside Glass KV Tank & Airship | Toggle `KV Cache` to measure decode FLOPs speedup, pit **8-manual context stuffing** (triggering Lost-in-the-Middle recall drop and tank overload) against **Top-k RAG**, and unplug the manual cable to inspect citation grounding. |
| **Island 4 · Slow-Thinking Coil** | [`?island=4`](https://jiangweiken22-cmd.github.io/tokencraft/?island=4&lang=en) | Stern Spiral Sub-Furnace | Dial test-time thinking loops (`0..6`), toggle `RLVR` verifiable rewards, inject bogus-step lucky-answer samples, and enable the step-consistency verifier to catch reward hacking. |
| **Island 5 · Brass MCP Arms & Shield** | [`?island=5`](https://jiangweiken22-cmd.github.io/tokencraft/?island=5&lang=en) | Under-Hull Brass Arms & Hex Shield | Contrast a single self-approving agent against a 3-role split (`Diagnose + Dispatch + Auth Guard`). Disconnect MCP tools, revoke auth tokens, and verify why **abstaining and asking follow-up questions on incomplete evidence scores 100/100**. |
| **Island 6 · MoE Prism Beacon & Skiff** | [`?island=6`](https://jiangweiken22-cmd.github.io/tokencraft/?island=6&lang=en) | 8-Petal Prism Tower & Skiff | Sweep `Top-k (1/2/4/8)` active experts, disable load-balancing auxiliary loss to trigger router collapse, and tune distillation temperature $T_{\text{KD}}$ to train the accompanying apprentice skiff. |
| **Finale A · Night-Shift Blind-Box Clinic** | [`?mode=clinic`](https://jiangweiken22-cmd.github.io/tokencraft/?mode=clinic&lang=en) | All 6 Organs Active | 5 unlabelled failure tickets. Enforces **Step 1: bet root-cause organ -> Step 2: apply single-point fix -> Step 3: automatic 2nd unseen holdout cross-check**, separating genuine root-cause repair from lucky symptom masking. |
| **Finale B · 5-Slot Agent Forge** | [`?mode=forge`](https://jiangweiken22-cmd.github.io/tokencraft/?mode=forge&lang=en) | Dynamic Organ Assembly | Mix 5 core slots (or load presets from a classical poet to an industrial repair agent), plot a **30-step live `trainLoss / valLoss` curve**, edit custom RAG appliance fault rules (`E04`, `E99`) directly, torture-test via chat, and export a `#challenge=` share URL. |

An **8-Station Core LLM Codex** (`?codex=1`) is also accessible from the top bar at any time for quick isolated drills on tokenization, cosine similarity, positional order, attention, causal masking, residual retention, Top-p sampling, and autoregressive decoding.

## Screenshot Gallery

| Cover: 3 Adaptive Tiers & 8 Destinations | 3-Page Illustrated Steam-Rail Story Tour |
| :---: | :---: |
| ![Cover screen with 3 adaptive learner tiers and 8 voyage destinations](docs/media/tc-01-title.jpg) | ![3-page illustrated story tour explaining broken-letter tokenization and next-word sampling](docs/media/tc-02-onboarding.jpg) |
| **Island 1: True Causal Clues & 3-Star Budget** | **Evolved 3D Hull: 6 Mechanical LLM Organs** |
| ![Island 1 causal clue selection earning 3-Star compute efficiency](docs/media/tc-03-island1-causal.jpg) | ![3D TokenCraft ship equipped with dual-needle compass, KV tank, RAG airship, RLVR coil, MCP arms, and 8-petal MoE tower](docs/media/tc-04-six-organs-ship.jpg) |
| **Island 3 (`16+` Tier): KV/RAG & PyTorch Inspector** | **Finale A: Night-Shift Blind-Box Clinic** |
| ![Island 3 KV Cache and RAG dock with Tier 3 matrix and code inspector](docs/media/tc-05-island3-rag-dl.jpg) | ![Night-Shift Blind-Box Clinic root-cause diagnosis and holdout check](docs/media/tc-06-night-clinic.jpg) |
| **Finale B: 30-Step Loss & Poetry Cross-Test** | **Finale B: Editable RAG & Guarded MCP Dispatch** |
| ![5-Slot Agent Forge training curve and classical poetry cross-test](docs/media/tc-07-forge-poetry.jpg) | ![5-Slot Agent Forge custom RAG fault rules and guarded MCP technician dispatch](docs/media/tc-08-forge-appliance.jpg) |

## Controls and URL Parameters

| Action | Input |
| :--- | :--- |
| Drive ship on Island 1 or toggle clues | `W` `A` `S` `D`, Arrow keys, tap grass, left-thumb virtual joystick, or click left-panel quick token chips |
| Orbit & zoom 3D ship (all islands) | Drag canvas 360 degrees, scroll wheel or two-finger pinch to zoom, press `V` to cycle camera presets |
| Collect / Refine / Quick Refine & Fly | `Space`, `E`, `F`, or `Quick Refine & Fly` button |
| Clear selected clues / Reset flight | `R` or `Clear Clues (R)` |
| Collapse cabin dock for full 3D view | Click `Collapse Dock` on the `#cabinDock` header |
| URL deep links | `?island=1..6`, `?act=1..3`, `?mode=clinic`, `?mode=forge`, `?tier=t1\|t2\|t3`, `?codex=1`, `?lang=en\|zh-CN`, `#challenge=<hash>` |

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

`tools/build.mjs` enforces an automatic pre-write hygiene gate verifying zero external scripts or runtime URLs, zero local user paths, zero third-party IP terms, and zero em-dashes. Automation hooks on `window.__game` (`setTier`, `goToIsland`, `openClinic`, `openForge`, `getSnapshot`) are documented in [`RUN.md`](./RUN.md).

## Scope and License

- Production language models process thousands of dimensions across dozens of layers and heads. TokenCraft runs a deterministic 8-dimensional causal kernel in the browser so every clue switch, temperature change, DPO $\beta$ shift, RAG chunk edit, and MoE routing change produces reproducible mathematical outputs offline.
- Source code and procedural assets are released under the [MIT License](./LICENSE). Vendored `Three.js r187` is MIT licensed; see [`game/THIRD-PARTY-NOTICES.md`](./game/THIRD-PARTY-NOTICES.md).

Part of the **Arkhe Ecosystem**: [ArkheCamp](https://github.com/jiangweiken22-cmd/arkhe-camp) · [ArkheOS](https://github.com/jiangweiken22-cmd/arkhe-os) · [ArkheCoplay](https://github.com/jiangweiken22-cmd/arkhe-coplay)
