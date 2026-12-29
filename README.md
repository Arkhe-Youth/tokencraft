<div align="center">

English | [简体中文](./README.zh-CN.md)

# TokenCraft 1.01: Voyage of the Word-Ship

TokenCraft is a 3D WebGL2 game about how language models and AI agents work, running in your browser without API keys. Sail with young navigator Xingsuo and hearth flame spirit Gudu through a 12-chapter voiced campaign (48 interactive encounters, roughly 1 to 2 hours) covering every core LLM module from tokenization, embeddings, RoPE, and attention to pretraining, sampling, RAG, alignment, reasoning, MCP tool safety, MoE, and quantization, then train your own miniature model in the graduation studio or run controlled card experiments across eight sandbox ports.

[![Live Demo](https://img.shields.io/badge/Live_Demo-Play_1.01-ffb84d?style=flat-square)](https://jiangweiken22-cmd.github.io/tokencraft/?lang=en)
[![License: MIT](https://img.shields.io/badge/License-MIT-4f9d8f?style=flat-square)](./LICENSE)
[![Three.js r187](https://img.shields.io/badge/Three.js-r187_%2B_Meshopt_MIT-5c6bc0?style=flat-square)](./game/THIRD-PARTY-NOTICES.md)
[![12-Chapter Campaign](https://img.shields.io/badge/Campaign-12_Chapters_%2F_48_Encounters_%2B_Studio-e07a2f?style=flat-square)](https://jiangweiken22-cmd.github.io/tokencraft/?campaign=1&lang=en)
[![142 Open 3D Models](https://img.shields.io/badge/3D_World-142_Open_Models_%2B_34%2C275%2B_Parts-7e57c2?style=flat-square)](https://jiangweiken22-cmd.github.io/tokencraft/?campaign=2&lang=en)
[![30 Characters & 168 Voice Lines](https://img.shields.io/badge/Cast_%26_Voice-30_Characters_%2B_168_Voice_Lines-2e7d6b?style=flat-square)](https://jiangweiken22-cmd.github.io/tokencraft/?campaign=3&lang=en)
[![3 learning levels](https://img.shields.io/badge/Tiers-9--11_%7C_12--15_%7C_16%2B_PyTorch-d97724?style=flat-square)](https://jiangweiken22-cmd.github.io/tokencraft/?tier=t3&lang=en)
[![Bilingual EN/ZH](https://img.shields.io/badge/Languages-EN_%7C_%E4%B8%AD%E6%96%87-3f88c5?style=flat-square)](https://jiangweiken22-cmd.github.io/tokencraft/?lang=zh-CN)

### Play in your browser

[Play in English](https://jiangweiken22-cmd.github.io/tokencraft/?lang=en) ·
[启动简体中文版](https://jiangweiken22-cmd.github.io/tokencraft/?lang=zh-CN) ·
[12-chapter voiced campaign](https://jiangweiken22-cmd.github.io/tokencraft/?campaign=1&lang=en) ·
**[Personal Mini-Model Toy Studio](https://jiangweiken22-cmd.github.io/tokencraft/?studio=1&lang=en)** ·
[84-second opening film](https://jiangweiken22-cmd.github.io/tokencraft/?cinema=1&lang=en) ·
[8-port card sandbox](https://jiangweiken22-cmd.github.io/tokencraft/?campaign=0&lang=en) ·
[Night-Sea Boss duels](https://jiangweiken22-cmd.github.io/tokencraft/?mode=clinic&lang=en) ·
[Agent Forge and tarot studio](https://jiangweiken22-cmd.github.io/tokencraft/?mode=forge&lang=en)

[![TokenCraft 1.01 preview](docs/media/social-preview.png)](https://jiangweiken22-cmd.github.io/tokencraft/?lang=en)

</div>

## Official Gameplay & Explainer Video (`16:9` / `9:16` / `3:4`)

This `01:48` (`108`-second, `60fps`) gameplay film is captured frame by frame in WebGL2 with Chinese narration, Foley sound effects, and a pastoral score. It walks through the ship assembly and normal-pass wipe, the PyTorch card flip, a Night-Sea Boss holdout test, and live training at the Agent Forge. Native `16:9`, `9:16`, and `3:4` cuts are available alongside a narration-free soundtrack cut.

[![TokenCraft 1.01 Official 3-Aspect Gameplay & Explainer Videos](docs/media/video-showcase.jpg)](https://github.com/jiangweiken22-cmd/tokencraft/releases/download/v1.01/tokencraft-1.01-16x9.mp4)

| Format | Resolution & Frame Rate | Direct Video Download / Stream (`v1.01` Release) |
| :--- | :--- | :--- |
| **Desktop & Widescreen** | `16:9 Landscape · 1920x1080 · 60fps` | [**Watch / Download `tokencraft-1.01-16x9.mp4`**](https://github.com/jiangweiken22-cmd/tokencraft/releases/download/v1.01/tokencraft-1.01-16x9.mp4) |
| **Mobile Vertical** | `9:16 Vertical · 1080x1920 · 60fps` | [**Watch / Download `tokencraft-1.01-9x16.mp4`**](https://github.com/jiangweiken22-cmd/tokencraft/releases/download/v1.01/tokencraft-1.01-9x16.mp4) |
| **Tablet & Social Portrait** | `3:4 Portrait · 1080x1440 · 60fps` | [**Watch / Download `tokencraft-1.01-3x4.mp4`**](https://github.com/jiangweiken22-cmd/tokencraft/releases/download/v1.01/tokencraft-1.01-3x4.mp4) |
| **Soundtrack & Foley Cut** | `16:9 Landscape · 1920x1080 · 60fps` | [**Watch / Download `tokencraft-1.01-pure-16x9.mp4`**](https://github.com/jiangweiken22-cmd/tokencraft/releases/download/v1.01/tokencraft-1.01-pure-16x9.mp4) |

## 12-chapter voiced campaign (48 interactive encounters)

Your first visit opens with a real-time 84-second, 11-shot 3D opening film across four acts (replay anytime via `?cinema=1`). Boarding from the title screen launches the 12-chapter campaign, a 1-to-2-hour route built from 36 progressive 3D contraption sub-stages and 12 three-wave Boss exams (48 encounters in all).

Every chapter follows a five-beat character theater loop:

1. **Mentor briefing with a clickable 3D teaching toy**: An island mentor demonstrates the chapter concept with an interactive 3D prop on stage, such as slicing a 3D strawberry block to count its three `r` tokens.
2. **Companion tactical briefing**: Xingsuo, Gudu, or an animal companion (clockwork owlet Kada, otter pup Tuantuan, hound Xiuxiu, or red fox Ali) highlights the controls and target metrics before play begins.
3. **Hands-on play across 6 families of 3D contraptions**: Clear three progressive sub-stages using purpose-built 3D machines: subword stamp and laser belts, 3D vector slingshots and multi-head spotlight prisms, royal RoPE carriages and autoregressive island cannons, four-wheel loss-valley minecarts with sampling cauldrons and preference balances, twin-hook RAG airships with reasoning gear bridges and UV X-ray customs airlocks, and eight-tower crystal pinball routers with distillation forges.
4. **Metric-driven mentor debrief**: The mentor reviews the actual slot counts, retrieval hits, compute savings, or safety blocks you recorded during the three stages.
5. **Three-wave 3D Boss exam**: A chapter Boss steps onto the ring and challenges you with three variant troubleshooting scenarios to test whether the principle transfers to unseen cases.

| Chapter & Link | Core LLM & Agent Module | Mentor & Companion | 3D Contraption & Chapter Boss |
| :--- | :--- | :--- | :--- |
| Ch.1 · Token Smithy<br>[`?campaign=1`](https://jiangweiken22-cmd.github.io/tokencraft/?campaign=1&lang=en) | Tokenization, vocabulary IDs, and BPE subword merges (`strawberry` letter counting) | Master Anvil · Gudu | 3D strawberry toy, BPE stamp & laser belt · **Glyph-Gulp Imp** |
| Ch.2 · Star-Vector Woods<br>[`?campaign=2`](https://jiangweiken22-cmd.github.io/tokencraft/?campaign=2&lang=en) | Word embeddings, cosine similarity, and semantic vector arithmetic | Lucia · Xingsuo | 3D astrolabe vector slingshot & 3 magnet rings · **Polysemy Jester** |
| Ch.3 · Royal Protocol Hall<br>[`?campaign=3`](https://jiangweiken22-cmd.github.io/tokencraft/?campaign=3&lang=en) | RoPE rotary positional encoding and causal triangle masking | King Otto · Kada | 3-car royal RoPE carriages & causal portcullis · **Reverse Clockwork** |
| Ch.4 · Three-Tower Prism Bay<br>[`?campaign=4`](https://jiangweiken22-cmd.github.io/tokencraft/?campaign=4&lang=en) | Q/K/V multi-head self-attention and square-root dimension scaling | Sylv · Xingsuo | Multi-head searchlight prism bay · **Blur-Beam Cyclops** |
| Ch.5 · Deep-Rock Layer Furnace<br>[`?campaign=5`](https://jiangweiken22-cmd.github.io/tokencraft/?campaign=5&lang=en) | Residual skip highways, RMSNorm layer normalization, and FFN memory | Bastion-7 · Gudu | 4-layer residual steam elevator tower · **Vanishing Ice Colossus** |
| Ch.6 · Pretraining Ore Valley<br>[`?campaign=6`](https://jiangweiken22-cmd.github.io/tokencraft/?campaign=6&lang=en) | Pretraining loss gradient descent, noisy data cleaning, and scaling laws | Pops Rockbeard · Xiuxiu | Ore scrubber & 4-wheel loss-valley rail minecart · **Poison-Slag Hoarder** |
| Ch.7 · Cloud-Sea Brew Tavern<br>[`?campaign=7`](https://jiangweiken22-cmd.github.io/tokencraft/?campaign=7&lang=en) | Logits, Softmax, Temperature, Top-P nucleus sampling, and autoregression | Granny Bobo · Gudu | Sampling brew cauldron & 5-shot island cannon · **Fever Repeat Parrot** |
| Ch.8 · Otter Airship Harbor<br>[`?campaign=8`](https://jiangweiken22-cmd.github.io/tokencraft/?campaign=8&lang=en) | Context windows, KV cache reuse, lost-in-the-middle, and hybrid RAG | Curator Inkclaw · Tuantuan | Chunking blade & twin-hook RAG airship · **Fog-Maw Kraken** |
| Ch.9 · Iron Counsel Court<br>[`?campaign=9`](https://jiangweiken22-cmd.github.io/tokencraft/?campaign=9&lang=en) | Supervised fine-tuning (SFT), DPO preference alignment, and anti-sycophancy | Queen Celine · Ali | SFT dialog mold & DPO preference balance · **Sycophant Dark Knight** |
| Ch.10 · Gothic Clocktower Peak<br>[`?campaign=10`](https://jiangweiken22-cmd.github.io/tokencraft/?campaign=10&lang=en) | Chain-of-thought (CoT), backtracking search, and stepwise RLVR / GRPO | Master Gewu · Xingsuo | Abyss CoT gear bridge & RLVR verification hammer · **Shortcut Guessing Lich** |
| Ch.11 · Obsidian Customs Airlock<br>[`?campaign=11`](https://jiangweiken22-cmd.github.io/tokencraft/?campaign=11&lang=en) | Tool-call schemas (MCP), least-privilege scopes, and prompt-injection defense | Commodore Yunfan · Tuantuan | Trojan UV X-ray customs scanner & permission airlock · **Trojan Galleon** |
| Ch.12 · Dawn Horizon Forge<br>[`?campaign=12`](https://jiangweiken22-cmd.github.io/tokencraft/?campaign=12&lang=en) | Sparse Top-2 MoE routing, distillation, INT4 outlier quantization, and graduation studio | Astra & Libra · Xingsuo | 8-tower crystal pinball router & spirit distillation forge · **Rote-Overfit Drake** |

### Graduation workshop: Personal Mini-Model Toy Studio (`?studio=1`)

Finish Chapter 12, click `Model Toy` in the top bar, or open [`?studio=1`](https://jiangweiken22-cmd.github.io/tokencraft/?studio=1&lang=en) directly to build and inspect your own miniature language model:

- Mix and match classical poetry, harbor regulations, fairy tales, dwarf repair logs, or custom lines of your own text, then choose layer depth, expert routing (`Top-1` vs. `Top-2` MoE), sampling temperature `T`, and three-role MCP safety verification.
- Run a 30-step training loop and watch solid `trainLoss` and dashed `valLoss` curves converge or diverge when training data is imbalanced.
- Chat with your trained miniature model in the live test bench while inspecting subword tokenization, self-attention weights, and activated MoE expert ratios for every prompt, then export a `1200x1600` collector tarot PNG offline.

## 30-character fantasy cast, 142 open 3D models, voice acting, and zero-flicker WebGL2

- **30-character multi-ancestry cast and 142 permissive open-source 3D models**: Meet the sculpted 23-bone young bridge navigator `Xingsuo` (星梭), hearth flame spirit `Gudu` (咕嘟), elf scholars, dwarf smiths and miners, 3.8-head-tall `King Otto` and `Queen Celine`, animal companions (owlet, red fox, otter, ginger cat, hound), 12 chapter 3D Bosses, meadow sheep, morphing birds, and medieval harbor villages. The world combines `34,275+` Blender 4.5.9 beveled parts (baked with 24-ray BVH vertex ambient occlusion) and five Meshopt-compressed `.glb` packs totaling `142` models under `CC0-1.0`, `MIT`, and `CC-BY-3.0` (documented in [`game/THIRD-PARTY-NOTICES.md`](./game/THIRD-PARTY-NOTICES.md)).
- **168 emotive voice lines with 12Hz lip-sync and pastoral score**: All 12 chapters include `168` Chinese character voice cues (`17m 32s` total) with `12Hz` amplitude envelopes driving real-time mouth animation. A 16-bar polyphonic Web Audio pastoral score starts after your first action and shifts instrumentation across meadows, cloud harbors, and storm arenas.
- **Zero-flicker WebGL2 rendering**: Single-pass linear HDR tone mapping, 3D texel-snapped directional shadows, gentle four-quadrant watercolor filtering, and a 60Hz distance-tiered skeleton scheduler keep grass fields, planar lake reflections, shadows, and floating stage labels stable during stationary views and 360-degree camera pans.

## Gameplay gallery (`1600x1000`)

| Xingsuo, Gudu, and the Island 1 highland village | Ch.1 Beat 1: Dwarf Mentor Anvil and 3D strawberry toy |
| :---: | :---: |
| ![Young navigator Xingsuo on the bridge, Gudu in the bow hearth, and dwarfs, elves, foxes, and sheep in the meadow village](docs/media/tc-01-title.jpg) | ![Dwarf mentor Master Anvil on stage with the clickable 3D strawberry subword slicer rolling out three r beads](docs/media/tc-02-onboarding.jpg) |
| Ch.2: Twin elf mentors and 3D vector slingshot | Ch.3: King Otto, Queen Celine, and royal RoPE carriages |
| ![Elf scholars guiding the 3D vector slingshot and three magnetic rings in Star-Vector Woods](docs/media/tc-03-island1-causal.jpg) | ![3.8-head-tall King Otto and Queen Celine beside three rotating royal word carriages](docs/media/tc-04-six-organs-ship.jpg) |
| Ch.6: Dwarf miner, hound, and loss-valley rail minecart | Ch.11: Trojan UV X-ray airlock and MCP permission gate |
| ![Pops Rockbeard and hound Xiuxiu guiding the four-wheel minecart down the 3D pretraining loss valley](docs/media/tc-05-island3-rag-dl.jpg) | ![UV X-ray customs scanner catching hidden prompt-injection Trojans before checking MCP schema types and scopes](docs/media/tc-06-night-clinic.jpg) |
| Ch.12: 3D Rote-Overfit Drake Boss arena | Graduation: Mini-Model Toy Studio curves and live chat X-ray |
| ![The 3D Rote-Overfit Drake challenging the player on sparse Top-2 MoE routing and load-balancing loss](docs/media/tc-07-forge-poetry.jpg) | ![Mini-Model Toy Studio displaying corpus mixing, 30-step dual loss curves, live chat, and MoE router inspection](docs/media/tc-08-forge-appliance.jpg) |

## Eight-port card sandbox and classroom connections (`?campaign=0`)

Alongside the 12-chapter campaign, TokenCraft preserves the eight-port card sandbox (open [`?campaign=0`](https://jiangweiken22-cmd.github.io/tokencraft/?campaign=0&lang=en), `?legacy=1`, or jump straight to `?island=1..6`, `?mode=clinic`, or `?mode=forge`). Use a deck of 23 spirit cards (12 mechanism cards, 6 fault curses, 4 training corpora, and 1 zero-cost single-case patch) to change one input or hyperparameter at a time in the offline 8-dimensional causal kernel (`game/src/kernel.js`).

Right-click any card or click `?` to flip it 180 degrees across three levels of detail (`?tier=t1|t2|t3`):

| Parameter | Level | What to look for |
| :--- | :--- | :--- |
| `t1` | 9-11 Discovery | Change one condition at a time. Keep the repair manual and disable the cache to check whether the answer still cites a passage. |
| `t2` | 12-15 Engineering (default) | Compare candidate probabilities, 1-3 star compute ratings, KV crystal refunds, and unseen holdout scores across accuracy, cost, and safety. |
| `t3` | 16+ Math & Code | Match PyTorch and MCP code on the flipped card back to tensor shapes, 8D attention matrices, residual norms, cross-entropy, DPO loss, GRPO advantages, and KV memory bytes. |

Three public curricula pair naturally with these experiments in class:

- Code.org's [How AI Works](https://code.org/en-US/curriculum/how-artificial-intelligence-works) introduces chatbots and next-word prediction. Pair it with Chapter 1 or Island 1 so students predict which word leads after context clues change.
- [Day of AI](https://dayofai.org/curriculum-resources), launched with MIT RAISE, examines how human-sounding replies shape trust. Pair it with Chapters 9 and 11 (or Islands 2 and 5) to separate polite tone from factual grounding and caller claims from verified permissions.
- [Experience AI](https://experience-ai.org/en/units/foundations-of-ai-11-14), developed by the Raspberry Pi Foundation and Google DeepMind, covers data bias and generalization. Pair it with Night-Sea holdout tickets (`?mode=clinic`) and 30-step training versus validation curves.

| Sandbox Port | Direct Link | Controlled Experiment |
| :--- | :--- | :--- |
| 1 · Highland Post | [`?island=1`](https://jiangweiken22-cmd.github.io/tokencraft/?island=1&lang=en) | Test pronoun resolution and polysemy with `Clue Spotlight`, then compare temperature and Top-p sampling with `Nucleus Sampling Valve`. |
| 2 · Preference Compass | [`?island=2`](https://jiangweiken22-cmd.github.io/tokencraft/?island=2&lang=en) | Compare base, SFT, and DPO replies; use `Clean Preference Pairs` and `KL Reference Tether` to curb `Sycophancy Bias`. |
| 3 · Archive Airship Port | [`?island=3`](https://jiangweiken22-cmd.github.io/tokencraft/?island=3&lang=en) | Retrieve two grounded passages with `Top-2 Retrieval Airship` and reuse projections with `KV Prefix Cache Bay` for a cross-island crystal refund. |
| 4 · Verification Workshop | [`?island=4`](https://jiangweiken22-cmd.github.io/tokencraft/?island=4&lang=en) | Add reasoning steps with `Chain-of-Thought Gears` and check each line with `Stepwise Code Verifier` (RLVR) to block lucky final-number guesses. |
| 5 · Tool Safety Port | [`?island=5`](https://jiangweiken22-cmd.github.io/tokencraft/?island=5&lang=en) | Separate diagnosis, dispatch, and approval with `Independent Audit Shield`, and pause when proof is missing via `Missing-Proof Inquiry`. |
| 6 · Eight-Way Prism Tower | [`?island=6`](https://jiangweiken22-cmd.github.io/tokencraft/?island=6&lang=en) | Activate 2 of 8 experts per token with `Balanced Top-2 Router` (saving 75% expert compute) and tune `T_KD` with `Soft-Target Distill Beam`. |
| 7 · Night-Sea Theatre | [`?mode=clinic`](https://jiangweiken22-cmd.github.io/tokencraft/?mode=clinic&lang=en) | Face five articulated bosses on unseen Turn 2 tickets; `Single-Case Hard Patch` scores 50 and revives the boss for Turn 3, while root-cause fixes score 100. |
| 8 · Agent Forge | [`?mode=forge`](https://jiangweiken22-cmd.github.io/tokencraft/?mode=forge&lang=en) | Compare 30-step loss curves on clean versus recipe-tainted verse, edit `E99 / E22 / F11` RAG rules without retraining, and export a `1200x1600` tarot PNG. |

## Controls and URL parameters

| Action | Input |
| :--- | :--- |
| 12-chapter atlas & studio | Click `12 Chapters` in the top bar to jump to any chapter; click `Model Toy` to open the Personal Mini-Model Toy Studio. |
| Theater & 3D contraptions | Click the 3D teaching prop during Beat 1, then use `A` `D`, `W` `S`, `1-3`, `Space`, `R`, or on-screen controls during Beat 3 stages. |
| Sandbox cards & inspection | Drag or click a card in the eight-port sandbox (`Undo` before committing); right-click or click `?` to flip a card 180 degrees. |
| Coins, ranks & photo studio | Open Victory Chests for Spark Coins, 8 mastery badges, and `Lv.1..5` ranks; press `V` for camera views or `P` for the four-aspect photo studio. |
| URL deep links | `?campaign=1..12` (or `?chapter=ch01..ch12`), `?studio=1`, `?campaign=0` (or `?legacy=1`), `?cinema=1`, `?skipCinema=1`, `?island=1..6`, `?act=1..3`, `?mode=clinic`, `?mode=forge`, `?tier=t1\|t2\|t3`, `?quality=low\|medium\|high`, `?codex=1`, `?lang=en\|zh-CN`, `#challenge=<hash>` |

## Online, local HTTP, offline single-file fallback, and automated QA

- **Full external `.glb` model packs and character voices (recommended)**: Serve `docs/` (as on GitHub Pages) or start a local HTTP server from the repository root so the browser streams `assets/models/*.glb` (142 models) and `assets/voices/zh-CN/*.mp3` (168 voice cues) on demand:

```bash
python3 -m http.server 8765 --directory game --bind 127.0.0.1
# Open http://127.0.0.1:8765/?lang=en
```

- **Offline `file://` single-file fallback**: Double-click [`game/index.html`](./game/index.html) directly from disk in any WebGL2 browser with no internet connection or local server. When `file://` restricts external pack fetches, the runtime degrades cleanly without errors to built-in procedural meshes and Web Audio synthesis, keeping all 12 campaign chapters, the Mini-Model Studio, and the eight sandbox ports playable offline.

Build and verification commands:

```bash
# 1. Run deterministic 8D kernel and 23-card unit tests
node tools/verify-kernel.mjs
node tools/verify-cards.mjs

# 2. Bundle single-file game/index.html and sync docs/index.html + docs/assets/** with hygiene checks
node tools/build.mjs --pages

# 3. Run 17 zero-flicker pixel gates, 142-model & 168-voice manifest audits, and 12-chapter campaign checks
node tools/verify-flicker-and-campaign.mjs --dry-check
node tools/verify-flicker-and-campaign.mjs --out-dir /tmp/tokencraft-101-qa

# 4. Run 46 WebGL2 regression checks covering cinema, audio, ports, boss revival, card flip, photos, tarot, and mobile
node tools/verify-*-e2e.mjs --out-dir /tmp/tokencraft-101-qa
```

[`RUN.md`](./RUN.md) documents the automation hooks exposed on `window.__tcTest`, `window.__tcTest.campaign`, and `window.__game`.

## Scope, community, and license

- Production language models run across thousands of dimensions and dozens of layers. TokenCraft uses deterministic browser kernels, curated examples, and simplified operation-count ratios so identical inputs and settings reproduce consistent numbers for classroom inspection. Tool calls and dispatch tickets run strictly inside a local simulation.
- TokenCraft grew out of [ArkheCamp](https://github.com/jiangweiken22-cmd/arkhe-camp), an open-source AI learning community for beginners, cross-industry founders, young people, and adult practitioners.
- Repository code and original procedural Blender assets use the [MIT license](./LICENSE). Bundled runtime libraries (`Three.js r187`, `meshoptimizer`) and external `.glb` model packs are distributed under permissive `MIT`, `CC0-1.0`, and `CC-BY-3.0` terms; see [`game/THIRD-PARTY-NOTICES.md`](./game/THIRD-PARTY-NOTICES.md) for complete attributions.

Part of the Arkhe Ecosystem: [ArkheCamp](https://github.com/jiangweiken22-cmd/arkhe-camp) · [ArkheOS](https://github.com/jiangweiken22-cmd/arkhe-os) · [ArkheCoplay](https://github.com/jiangweiken22-cmd/arkhe-coplay)
