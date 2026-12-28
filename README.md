<div align="center">

English | [简体中文](./README.zh-CN.md)

# TokenCraft 1.01: Voyage of the Word-Ship

TokenCraft is a 3D WebGL2 game about language models and AI agents. Sail with Gudu to eight ports. Change a clue to see which word becomes more likely, or rewrite a rule and check whether the simulated dispatcher sends a van. The game runs from one offline HTML file without an API key.

[![Live Demo](https://img.shields.io/badge/Live_Demo-Play_1.01-ffb84d?style=flat-square)](https://jiangweiken22-cmd.github.io/tokencraft/?lang=en)
[![License: MIT](https://img.shields.io/badge/License-MIT-4f9d8f?style=flat-square)](./LICENSE)
[![Three.js r187](https://img.shields.io/badge/Three.js-r187_MIT-5c6bc0?style=flat-square)](./game/THIRD-PARTY-NOTICES.md)
[![34,275+ Blender parts](https://img.shields.io/badge/3D_World-34%2C275%2B_Blender_Parts_%2B_BVH_AO-7e57c2?style=flat-square)](https://jiangweiken22-cmd.github.io/tokencraft/?island=3&lang=en)
[![10 3D Characters](https://img.shields.io/badge/Characters-10_3D_Characters_%2B_5_Bosses-2e7d6b?style=flat-square)](https://jiangweiken22-cmd.github.io/tokencraft/?cinema=1&lang=en)
[![3 learning levels](https://img.shields.io/badge/Tiers-9--11_%7C_12--15_%7C_16%2B_PyTorch-d97724?style=flat-square)](https://jiangweiken22-cmd.github.io/tokencraft/?tier=t3&lang=en)
[![Bilingual EN/ZH](https://img.shields.io/badge/Languages-EN_%7C_%E4%B8%AD%E6%96%87-3f88c5?style=flat-square)](https://jiangweiken22-cmd.github.io/tokencraft/?lang=zh-CN)

### Play in your browser

[Play in English](https://jiangweiken22-cmd.github.io/tokencraft/?lang=en) ·
[启动简体中文版](https://jiangweiken22-cmd.github.io/tokencraft/?lang=zh-CN) ·
[84-second opening film](https://jiangweiken22-cmd.github.io/tokencraft/?cinema=1&lang=en) ·
[Join Gudu on Island 1](https://jiangweiken22-cmd.github.io/tokencraft/?island=1&lang=en) ·
[Card experiments on Islands 2-6](https://jiangweiken22-cmd.github.io/tokencraft/?island=2&lang=en) ·
[Night Sea duels](https://jiangweiken22-cmd.github.io/tokencraft/?mode=clinic&lang=en) ·
**[Agent Forge and tarot studio](https://jiangweiken22-cmd.github.io/tokencraft/?mode=forge&lang=en)**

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

## Letters on the wind

The browser renders the 84-second opening film in real time on your first visit. Its 11 shots span four acts, beginning at 0, 22, 44, and 68 seconds. Replay it from the menu or open `?cinema=1`.

1. Letter Wind Isles (shots 1-3). Letters travel on the trade winds until a magnetic storm tears the sentences apart. Young navigator XingSuo (星梭) takes the helm of TokenCraft (词灵号), a six-legged steam airship that walks the ridge.
2. The hearth (shots 4-6). Gudu (咕嘟) lives in the open furnace at the bow. When the clues fit together, steam catches the light and propels the ship. When they clash, Gudu hiccups and the furnace stalls.
3. The Scriptorium (shots 7-9). An astrolabe turns beside 140 books in a cabin made of walnut and glass. A goggled navigator plays a card to pick out clues in a letter. Each of the six research islands adds a component to the ship.
4. The Night Sea (shots 10-11). Five mechanical beasts guard the amphitheater. Each tests a repair on a fresh ticket. On the far shore, the master blacksmith helps you assemble an agent at the Agent Forge.

### Gudu and the soundtrack

At each port, Gudu points out a problem and a detail worth watching. Make a prediction, try one change, and check the result. The briefing in the lower left highlights objects you can use and responds to your choices. Select `Ask Gudu` to reveal hints one at a time. See `game/src/npc/npc-tutor.js`.

The 16-bar pastoral score starts after your first interaction. The mix of voices changes as you cross the meadow, enter the cloud ports, and face the night sea. Coins chime and promotions get a fanfare. Toggle `Music:On` to mute it. The score uses Web Audio (`game/src/audio.js`).

## Ships, characters, and scenery

The scripts in `tools/gen-*.py` generate the ship, film set, and eight ports in Blender 4.5.9. The models contain `34,275+` beveled parts. The scripts bake ambient occlusion into the vertices using 24 rays per sample and a bounding volume hierarchy (BVH).

Three of the ten characters travel aboard the ship. Seven work at the ports.

- Gudu has an animated three-layer flame mesh (`gudu-flame-glb.js`). XingSuo stands on the bridge (`characters-organs-glb.js`). The card-wielding navigator appears in the opening film (`cinema-glb.js`).
- Meet the veteran postman, stargazer, library curator, clockmaker, harbormaster, and alchemist on the six islands, then the master blacksmith at the forge.
- The five articulated bosses have `3,273` parts in all. They are the Stale Wrench Crab, Rush Bell Fiend, Miscount Gear Eel, Flattering Compass Imp, and Buried Page Fog Whale (`islands-6to8-glb.js`).

The scenery lives in three files.

- `island1-glb.js` includes six cottages numbered 1 through 6. Around them, 36,000 blades of alpine grass sway beside a lake with planar reflections.
- `islands-2to5-glb.js` covers the suspension bridge between the two lighthouses, the Venetian colonnade and airship by the lagoon, the Gothic octagonal clocktower and armillary sphere, and the crane and hexagonal gate at the dry dock.
- `islands-6to8-glb.js` contains eight crystal pavilions and the skiff dock, the storm amphitheater, and the marble colonnade, three sky rings, and anvil at the forge.

## Try a controlled experiment

The manual on Island 3 tells you when to open a valve. Why does the answer lack a citation? Predict what will help, then drag a card along the aiming arc to a cabin or building. After the kernel (`game/src/kernel.js`) recalculates, record the answer and the operation count. Undo the card and try another. Which change supplied a source? Which saved work?

Three classroom connections can help teachers choose a starting point.

- Code.org’s [How AI Works](https://code.org/en-US/curriculum/how-artificial-intelligence-works) includes a lesson on chatbots and large language models. On Island 1, ask students to predict which word will lead after they change the context.
- [Day of AI](https://dayofai.org/curriculum-resources), launched with MIT RAISE, explores how human-sounding chatbots affect trust. On Island 2, separate a reply’s tone from the evidence behind it. On Island 5, ask whether a caller’s claim to be a manager grants permission.
- [Experience AI](https://experience-ai.org/en/units/foundations-of-ai-11-14), from the Raspberry Pi Foundation and Google DeepMind, covers data bias and model testing. Ports 7 and 8 ask students to check a repair on a new ticket and compare training with validation.

### The 23 cards and three levels of detail (`?tier=t1|t2|t3`)

The deck (`game/src/cards/deck-data.js`) has 12 mechanism cards, 6 curses that represent faults, 4 training corpora, and a single zero-cost patch. Cards change the inputs or settings of the simulation. The results determine your score. Right-click a card or select `?` to flip it 180 degrees. Switch levels to see the same experiment explained in a different way.

| Parameter | Level | What to look for |
| :--- | :--- | :--- |
| `t1` | 9-11 Discovery (9-11 因果探索) | Change one thing at a time. If you keep the manual and disable the cache, will the answer still cite a source? |
| `t2` | 12-15 Engineering (12-15 工程进阶, default) | Compare candidate probabilities, 1-3 star efficiency ratings, crystal refunds, and holdout scores. Investigate trade-offs among accuracy, cost, and safety. |
| `t3` | 16+ Math & Code (16+ 算法与代码) | Match the PyTorch and MCP examples to tensor shapes, attention over 8-dimensional vectors, residual norms, cross-entropy, DPO loss, GRPO advantages, and KV memory use. |

### Spark Coins and navigator ranks

When you win, a shower of Spark Coins accompanies the reward chest. Open it to check your XP, new ship components, cards, and badges. A brief note explains the result. Collect eight mastery badges and spend coins on card frames in the workshop.

XP determines your rank. You start at `Lv.1 Apprentice Stoker`, progress through `Lv.2 Word Seeker`, `Lv.3 Trade-Wind Navigator`, and `Lv.4 Spark Core Engineer`, and finish at `Lv.5 Dawn Architect`. See `game/src/npc/rewards.js`.

## Experiments at the eight ports

| Port | Link | Landmarks and crew | Experiment |
| :--- | :--- | :--- | :--- |
| 1 · Highland Post | [`?island=1`](https://jiangweiken22-cmd.github.io/tokencraft/?island=1&lang=en) | Postman, six cottages, steam core | Try three letters or enter a sentence. Use `Clue Spotlight` to change the context for “it” or “apple.” When `High-Temp Drift` flattens the odds, try `Nucleus Sampling Valve` and compare the effects of temperature and Top-p. |
| 2 · Preference Compass | [`?island=2`](https://jiangweiken22-cmd.github.io/tokencraft/?island=2&lang=en) | Stargazer and compass | Compare the output of a pretrained model with its replies after supervised fine-tuning (SFT) and direct preference optimization (DPO). Rewarding agreement can cause `Sycophancy Bias`. Switch to `Clean Preference Pairs` and vary β with the `KL Reference Tether`. Check the KL penalty for drifting from the SFT model. |
| 3 · Archive Airship Port | [`?island=3`](https://jiangweiken22-cmd.github.io/tokencraft/?island=3&lang=en) | Curator, archive, and airship | All eight volumes can trigger `Lost-in-the-Middle Fog`. Aim the `Top-2 Retrieval Airship` at the model plate desk or question stele to retrieve two passages by code, wording, and meaning. The `KV Prefix Cache Bay` uses memory to store and reuse K/V projections without changing the answer. A 2x projection speedup earns one extra crystal on Island 4. |
| 4 · Verification Workshop | [`?island=4`](https://jiangweiken22-cmd.github.io/tokencraft/?island=4&lang=en) | Clockmaker, armillary sphere, and coil | `Chain-of-Thought Gears` add intermediate steps and latency. Checking only the final number leaves the `Reward Hacking Loophole`. Send the `Stepwise Code Verifier` to the summit bell. Compare program rewards for each solution (RLVR) and relative advantages within the group (GRPO). |
| 5 · Tool Safety Port | [`?island=5`](https://jiangweiken22-cmd.github.io/tokencraft/?island=5&lang=en) | Harbormaster, gate, and guard arms | Can a caller authorize a repair by claiming to be a manager? The `Independent Audit Shield` separates diagnosis, dispatch, and approval to prevent `Solo Self-Approval Risk`. With permission but no evidence, `Missing-Proof Inquiry` holds dispatch and asks one question for 100 safety points. |
| 6 · Eight-Way Prism Tower | [`?island=6`](https://jiangweiken22-cmd.github.io/tokencraft/?island=6&lang=en) | Alchemist and skiff dock | Inspect the queue during `Expert Router Collapse`. The `Balanced Top-2 Router` uses 2 of 8 experts per token, saving 75% of expert computation. Aim the `Soft-Target Distill Beam` at the skiff dock. Change `T_KD` and compare the probabilities of the runners-up. |
| 7 · Night-Sea Theatre | [`?mode=clinic`](https://jiangweiken22-cmd.github.io/tokencraft/?mode=clinic&lang=en) | Five mechanical bosses | Locate the faulty module on turn 1. Turn 2 tests an unseen ticket. With the right diagnosis, the free `Single-Case Hard Patch` (`patch_temp`) fixes only the old case, scores 50, and brings the boss back for turn 3. A structural repair that passes both cases scores 100. |
| 8 · Agent Forge | [`?mode=forge`](https://jiangweiken22-cmd.github.io/tokencraft/?mode=forge&lang=en) | Master blacksmith and five-slot anvil | Train for 30 steps on `Clean Classical Verse`, then `Recipe-Tainted Verse`. In the second run, look for overfitting at step 13. Training loss (solid gold `trainLoss`) keeps falling while validation loss (dashed `valLoss`) rises. Try `Appliance Repair Corpus` and `Broad Web Chat Mix`. Combine domain tuning, DPO, RAG, RLVR, and MCP safeguards. Edit `E99 / E22 / F11` rules and retest without retraining. |

At the forge, write a poem or inspect a simulated `#TC-2026-...` dispatch ticket. Export your agent’s tarot card as a `1200x1600` PNG offline.

The codex (`?codex=1`) has eight more experiments. Press `P` to open the photo studio and choose among four filters, including tilt-shift. The aspect ratios are `16:9`, `3:4`, `9:16`, and `1:1`.

## Gameplay gallery (`1600x1000`)

| The six cottages on Island 1 | The Scriptorium |
| :---: | :---: |
| ![Gudu’s briefing and the postman beside the numbered cottages](docs/media/tc-01-title.jpg) | ![The navigator near the astrolabe and bookshelves](docs/media/tc-02-onboarding.jpg) |
| Water Library | Clocktower |
| ![The curator and airship by the lagoon](docs/media/tc-03-island1-causal.jpg) | ![The clockmaker, octagonal tower, and armillary sphere](docs/media/tc-04-six-organs-ship.jpg) |
| A DPO card back | Night Sea duel |
| ![A card back showing a DPO formula, tensor shapes, and PyTorch code](docs/media/tc-05-island3-rag-dl.jpg) | ![The Stale Wrench Crab in the storm amphitheater](docs/media/tc-06-night-clinic.jpg) |
| Rewards and promotion | Agent Forge and tarot card |
| ![A chest with 240 Spark Coins, a mastery badge, and promotion to Lv.2 Word Seeker](docs/media/tc-07-forge-poetry.jpg) | ![The master blacksmith and a 1200x1600 tarot card](docs/media/tc-08-forge-appliance.jpg) |

## Controls and URL parameters

| Action | Input |
| :--- | :--- |
| Ask for help | Select `Next` in the lower left, then `Try it` to begin. Use `Ask Gudu` for a hint. |
| Move or select clues | On Island 1 use `W` `A` `S` `D`, the arrow keys, or the virtual joystick. You can also click the grass, a numbered cottage, or a token in the top bar. |
| Play or inspect a card | Click a card or drag it to a target. Select `Undo` before you commit. Right-click or select `?` to flip it. |
| Check progress | Select your coins or rank (`Lv.1..5`) in the top bar to view badges or redeem coins for card frames. |
| Camera, lighting, and music | Drag to orbit, scroll or pinch to zoom, and press `V` for camera presets or `P` for photos. Use the top bar to switch among four skies or toggle `Music:On/OFF`. |
| URL deep links | `?cinema=1`, `?skipCinema=1`, `?island=1..6`, `?act=1..3`, `?mode=clinic`, `?mode=forge`, `?tier=t1\|t2\|t3`, `?quality=low\|medium\|high`, `?codex=1`, `?lang=en\|zh-CN`, `#challenge=<hash>` |

## Local build and 46 browser checks

Open [`game/index.html`](./game/index.html) from disk in a WebGL2 browser. To use a local server, run the following command from the repository root.

```bash
python3 -m http.server 8765 --directory game --bind 127.0.0.1
# Open http://127.0.0.1:8765/?lang=en
```

Use Node.js to run the unit tests, build both HTML files, and check the result in a headless WebGL2 browser.

```bash
# 1. Test the offline 8-dimensional kernel
node tools/verify-kernel.mjs

# 2. Test 23 cards, 5 boss duels, and 10 tarot personas
node tools/verify-cards.mjs

# 3. Bundle single-file game/index.html and sync docs/index.html with hygiene checks
node tools/build.mjs --pages

# 4. Check the film, sound, tutor, rewards, ports, duels, cards, photos, tarot export, and mobile layout
node tools/verify-*-e2e.mjs --out-dir /tmp/tokencraft-101-qa
```

[`RUN.md`](./RUN.md) documents the automation hooks in `window.__tcTest` and `window.__game`, including `npcTutor`, `rewards`, `getAudioState`, `openVictoryChestPreview`, `getState`, `navigate`, `playCard`, `undoCard`, `commitTurn`, `inspectCard`, `selectBoss`, `captureWallpaper`, and `renderTarotPoster`.

## Scope, community, and license

- A production model may use thousands of dimensions and dozens of layers. The browser simulation uses eight dimensions and fixed examples. The same inputs and settings produce the same probabilities, though individual draws can vary. Dispatch is simulated. Island 3 estimates speedup from the ratio of K/V projection operation counts.
- TokenCraft grew out of [ArkheCamp](https://github.com/jiangweiken22-cmd/arkhe-camp), an open-source AI learning community for beginners, young people, and practitioners across industries.
- The code and procedural Blender assets use the [MIT license](./LICENSE). The bundled Three.js r187 also uses MIT. See [third-party notices](./game/THIRD-PARTY-NOTICES.md).

Part of the Arkhe Ecosystem: [ArkheCamp](https://github.com/jiangweiken22-cmd/arkhe-camp) · [ArkheOS](https://github.com/jiangweiken22-cmd/arkhe-os) · [ArkheCoplay](https://github.com/jiangweiken22-cmd/arkhe-coplay)
