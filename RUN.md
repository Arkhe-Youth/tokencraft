# 词灵号：玩懂大模型 · TokenCraft v6.0 (RUN)

> 84 秒 11 镜头实时 3D 开场电影 + 1,939 微零件蒸汽飞船 + 7 座云海立体微缩箱庭 + 23 张零假伤害真因果灵枢卡牌 + 夜班五大巨兽多回合盲测对决 + 天空造物港（含 `P` 键纯净壁纸摄影棚与 `1200x1600` 命定塔罗收藏卡离线导出），打包为单个零联网离线可玩的 WebGL2 HTML 文件。  
> 84s 11-shot real-time 3D opening film, 1,939-part procedural steam airship, 7 floating miniature cloud dioramas, 23 zero-fake-damage causal spirit cards, 5 Night-Shift Boss multi-turn card duels, Dawn Agent Forge, `P`-key Photo Studio, and `1200x1600` Tarot PNG export in a single offline HTML file.

## 1. 快速启动 / Quick Start

- **在线试玩 / Live Demo**：`https://jiangweiken22-cmd.github.io/tokencraft/`
- **直接离线运行 / Offline HTML**：双击打开 `game/index.html`（内联 Three.js r187 与 1,939 微零件船体数据，零外网请求）。
- **本地静态服务 / Local HTTP**：`python3 -m http.server 8765 --directory game --bind 127.0.0.1`，访问 `http://127.0.0.1:8765/?lang=zh-CN`。
- **URL 启动参数 / URL Parameters**：
  - 语言：`?lang=zh-CN` 或 `?lang=en`
  - 开场电影控制：`?cinema=1`（强制播放 84 秒 11 镜开场电影）、`?skipCinema=1`（直达封面或目标航线）
  - 去低幼三档认知分层：`?tier=t1`（`9-11 探索`）、`?tier=t2`（`12-15 透视`，默认）、`?tier=t3`（`16+ 深度学习代码`）
  - 画质档位：`?quality=low|medium|high`
  - 直达 6 座研究岛：`?island=1..6`（第 1 岛可配 `?act=1..3`，同时兼容 `?chapter=1..3`）
  - 直达夜班五大失控巨兽盲测对决：`?mode=clinic`
  - 直达天空造物港（5 槽智能体与命定塔罗卡）：`?mode=forge`
  - 打开 8 站基础原理图鉴：`?codex=1`
  - 载入分享谜题或智能体配方：`#challenge=<Base64URL>`

## 2. 八大航线与箱庭结构 / Ports, Dioramas & Card Mechanics

| 航线 / Port | 3D 场景与船体器官 / Stage & Organ | 灵枢卡与真因果计算核交互 / Spirit Cards & Causal Kernel |
|---|---|---|
| 第 1 岛 · 断桥风车信驿 (`island-1`) | 3.6 万株风吹高山草海 + 平面镜像反射湖 + 基础蒸汽炉心 (`transformer`) | 3 个委托 + 自输短句切词、`clue_spotlight` 与 `cool_topp`（驱散 `curse_fever`）、零拦截云海星环采样（水果线索真实偏向 `果汁 76%`）与算力 1-3 星评价 |
| 第 2 岛 · 双月天平礼仪港 (`island-2`) | 双月天平微缩箱庭 + 船首双针偏好罗盘 (`compass`) | 拖拽 `clean_pairs`（驱散 `curse_flattery`）与 `dpo_compass` 投向 `sft_demo` / `dpo_truth` 空间落点，对比 `裸底座 / SFT / DPO` 与 KL 惩罚系数 `beta` |
| 第 3 岛 · 云海水晶书库 (`island-3`) | 云海水晶书库箱庭 + 侧舷 KV 水箱与档案飞艇 (`ragAirship`) | 将 `rag_airship` 投向 `version_tag`（机型铭牌）或 `query_focus`（问题焦点）驱散 `curse_lost_middle`；打出 `kv_tank` 解码提速并为下一岛返还 `+1` 能量 |
| 第 4 岛 · 星盘钟表悬崖 (`island-4`) | 星盘钟表悬崖箱庭 + 船尾慢思考螺旋副炉 (`rlvrCoil`) | 叠加 `think_gears` 扩展测试时思考步数，将 `step_verifier` 投向 `rlvr_bell` 拦截 `curse_reward_hack` 跳步蒙答案漏洞 |
| 第 5 岛 · 百工蒸汽船坞 (`island-5`) | 百工蒸汽船坞箱庭 + 船底双联机械臂与验权盾 (`mcpArms`) | 组合 `hex_verifier`（驱散 `curse_solo_judge`）与 `ask_first` 投向 `mcp_gate`，实现三分离架构与证据不足主动追问 `100/100` 满分安全拦截 |
| 第 6 岛 · 极光棱镜群星港 (`island-6`) | 极光棱镜箱庭 + 塔顶 8 瓣分流塔与徒弟艇 (`moeTower`) | 打出 `expert_router`（驱散 `curse_router_collapse`）与 `distill_beam` 投向 `kd_cradle`，联动稀疏 MoE `Top-k` 路由与软标签蒸馏 `T_KD` |
| 终章 A · 夜蚀风暴巨兽对决 (`clinic`) | 夜蚀风暴祭坛箱庭 + 五大失控巨兽多回合对决 | 迎战旧版扳手蟹、急派铃铛魔、错账齿轮鳗、附和罗盘妖、沉页迷雾鲸：第 1 回合锁舱室，第 2 回合未见新工单盲测；打出 `0` 费 `patch_temp` 单题补丁将在盲测失效并触发 Boss 复活（第 3 回合重赛，50 分），真根因修复或满分拒派获 `100/100` |
| 终章 B · 破晓圣殿造物港 (`forge`) | 破晓造物圣殿箱庭 + 5 槽动态生长器官 + 塔罗台 | 4 套预设 + 5 槽自由混搭、30 步实时 `trainLoss/valLoss` 曲线、编辑 `E99/E22/F11` 私有 RAG 规则、古风诗与 `#TC-2026-...` 派单实测、离线导出 `1200x1600` 命定词灵塔罗收藏卡 PNG |

## 3. 目录结构 / Directory Structure

```text
spark-hearth-castle/
├─ LICENSE                         # MIT 开源协议
├─ README.md                       # 英文主页说明 (v6.0)
├─ README.zh-CN.md                 # 简体中文主页说明 (v6.0)
├─ RUN.md                          # 运行、架构、构建与自动化测试接口说明
├─ docs/
│  ├─ index.html                   # GitHub Pages 带 SEO/GEO JSON-LD 元数据单文件产物
│  ├─ llms.txt                     # 面向大模型与搜索引擎的结构化项目索引 (v6.0)
│  ├─ og-card.png                  # 1280x640 Open Graph 社交分享卡片
│  └─ media/                       # tc-01..08 实机高清画廊图与 social-preview.png
├─ tools/
│  ├─ gen-castle-glb.py            # Blender 1,939 微零件《词灵号》程序化建模导出脚本
│  ├─ verify-kernel.mjs            # 离线 8D 因果计算核确定性与边界单元测试
│  ├─ verify-cards.mjs             # 23 张零假伤害灵枢卡、5 大巨兽盲测与 10 种塔罗人格单测
│  ├─ build.mjs                    # 单文件打包器（--pages 同步 docs/index.html）+ 合规门禁
│  └─ verify-v6-e2e.mjs            # 38 项断言的无头 WebGL2 E2E 全链路实机验收脚本
└─ game/
   ├─ index.html                   # 离线零外链单文件可玩产物
   ├─ THIRD-PARTY-NOTICES.md       # Three.js r187 MIT 许可声明
   ├─ vendor/three/                # Three.js r187 源码
   └─ src/
      ├─ assets/castle-glb.js      # 内联 1,939 微零件船体几何与材质缓冲数据
      ├─ render/pipeline.js        # 单次线性 HDR 光影管线与程序化 PMREM 金属环境反射
      ├─ shaders/paint.js          # 风吹草海、水面与手绘质感着色器辅助模块
      ├─ islands/dioramas.js       # 7 座独立悬浮云海立体微缩箱庭与空间落点配置
      ├─ cards/
      │  ├─ deck-data.js           # 23 张灵枢卡牌目录、5 大巨兽盲测配置与 10 种塔罗人格
      │  ├─ card-engine.js         # 出牌参数补丁合成、跨岛能量返还与多回合盲测状态机
      │  ├─ card-hand-ui.js        # 底部 3D 烫金手牌、金色贝塞尔拖拽弧线与 3D 翻牌背面透视器
      │  └─ card-styles.css        # 灵枢手牌与 3D 翻牌动画样式
      ├─ share/
      │  ├─ photo-tarot.js         # P 键纯净电影壁纸摄影棚（4 画幅/4 滤镜）与 1200x1600 塔罗导出器
      │  └─ share-styles.css       # 摄影棚取景框与塔罗海报弹窗样式
      ├─ cinematic.js              # 84 秒 11 镜头四幕实时 3D 开场电影导演系统
      ├─ castle.js                 # 《词灵号》1,939 微零件船体装配、小火灵咕嘟与 6 大机械器官动画
      ├─ world.js                  # 3.6 万株高山草海、平面镜像反射高山湖与四时段实时天色系统
      ├─ kernel.js                 # 计算核统一导出入口（聚合 kernel-core / kernel-labs / kernel-forge）
      ├─ kernel-core.js            # 8D 向量空间、RoPE 旋转、注意力、因果遮罩与 Softmax 基础算子
      ├─ kernel-labs.js            # 第 1-6 岛确定性因果实验与 16+ 深度学习矩阵/账单计算
      ├─ kernel-forge.js           # 夜班 5 大故障评估核、5 槽造物 30 步训练核与 #challenge 编解码
      ├─ cabin.js                  # 四步微循环一线情境条、第 2-6 岛/夜班对决/造物台与二级深潜抽屉调度
      ├─ codex.js                  # 8 站基础原理微实验与 localStorage 徽章系统
      ├─ onboarding.js             # 世界观速览引导卡
      ├─ pedagogy.js               # 第 1 岛残信切词卡与线索偏移提示
      ├─ audio.js                  # 多情绪立体声 Web Audio 实时合成配乐与空间音效
      ├─ fx.js                     # 对象池化 3D 冲击波、折线闪电、诗笺花瓣与星尘粒子
      ├─ helpers.js                # 2D Canvas 手绘木纹/黄铜/羊皮纸贴图与描边工具
      ├─ data.js                   # 词片屋坐标、八大航线配置与图鉴基础常量
      ├─ i18n.js                   # 中英双语词典、三档认知分层与全航线文案
      ├─ app.js                    # 主循环、路由与状态机、天色/拍照调度及 window.__tcTest / window.__game
      ├─ styles.css                # 主界面响应式 HUD 与二级弹窗样式
      └─ index.template.html       # 单文件 HTML 构建模板
```

## 4. 本地构建与全链路校验 / Build & Verification

```bash
# 1. 语法静态检查
node --check game/src/*.js game/src/*/*.js tools/*.mjs

# 2. 离线 8D 因果计算核与 23 张灵枢卡牌单元测试
node tools/verify-kernel.mjs
node tools/verify-cards.mjs

# 3. 打包单文件 game/index.html 并同步 docs/index.html（自动执行合规门禁）
node tools/build.mjs
node tools/build.mjs --pages

# 4. 运行 38 项断言的无头 WebGL2 E2E 验收（或加 --dry-check 仅执行静态合规扫描）
node tools/verify-v6-e2e.mjs --out-dir /tmp/tokencraft-v6-qa
node tools/verify-v6-e2e.mjs --dry-check
```

`tools/build.mjs` 与 `.github/workflows/ci.yml` 自动校验：零外部脚本与运行时 URL、零本机用户路径、零第三方禁用 IP 词、零原始 Unicode Emoji（构建产物内）、零 `U+2014` 破折号，以及中英文 README 相对链接 100% 存在。

## 5. 自动化测试接口 / `window.__tcTest` & `window.__game` Hooks

v6.0 提供精简统一的端到端测试接口 `window.__tcTest`（同时挂载别名 `window.__TC_QA__`），并完整保留 `window.__game` 兼容接口：

### `window.__tcTest`（v6.0 推荐 E2E 验收接口）

- **全局状态与开场电影**：`getState()`、`jumpCinemaShot(0..10)`、`skipCinema()`
- **八大航线、分级、语言与四时段天色**：`navigate('island-1'..'island-6'|'clinic'|'forge', subOpts)`、`getDioramaStage(destKey)`、`setTier('t1'|'t2'|'t3')`、`setLang('zh-CN'|'en')`、`setMood('day'|'sunset'|'starlight'|'storm'|'auto')`
- **灵枢手牌、多回合 Boss 盲测与 3D 翻牌**：`getHand()`、`playCard(cardId, targetId)`、`commitTurn()`、`selectBoss(0..4)`、`inspectCard(cardId)`、`closeCardInspect()`
- **纯净壁纸摄影棚与命定塔罗导出**：`enterPhotoMode()`、`exitPhotoMode()`、`captureWallpaper({ aspectId: '16:9'|'3:4'|'9:16'|'1:1', filterId: 'none'|'dawn'|'aurora'|'tiltshift' })`、`renderTarotPoster(spec)`

### `window.__game`（详细底层控制接口）

- **开场电影与弹窗**：`startCinema()`、`skipCinema()`、`jumpCinemaAct(0..3)`、`jumpCinemaShot(0..10)`、`getCinemaState()`、`openVoyageMap()`、`closeVoyageMap()`、`openDetailModal(tabKey)`、`closeDetailModal()`、`openDeckModal(filterKey)`、`closeDeckModal()`
- **三档与航线切换**：`setTier('t1'|'t2'|'t3')`、`getTier()`、`goToIsland(1..6)`、`openClinic(caseIdx)`、`openForge(presetId)`、`setDockCollapsed(bool)`
- **第 1 岛真因果实验**：`selectIsland1Act(0..2)`、`setCustomSentence(text)`、`setSelectedSlots(['e','le'])`、`toggleSlotClue(slotId)`、`quickRefineAndFly()`、`setTemperature(t)`、`togglePosScramble(on)`、`toggleCausalMask(on)`、`toggleResidualBeam(on)`
- **急诊评估、造物微调与分享哈希**：`runClinicAttempt(caseId, guessedOrgan, fixActionId)`、`trainForge()`、`testForgeQuery(query)`、`exportChallengeUrl()`、`loadChallengeHash(hashStr)`
- **快照与相机控制**：`getSnapshot()`、`setCameraView(0..2)`、`setCameraOrbit(yaw,pitch,zoom)`、`openCodex(0..7)`、`closeCodex()`、`setLang('zh-CN'|'en')`、`toggleMute()`、`resize()`
