# 词灵号：玩懂大模型 · TokenCraft 1.01 (RUN)

> 《词灵号》是一款在 WebGL2 浏览器中运行的大模型与智能体 3D 互动学习游戏。在线或本地 HTTP 服务下可加载 5 组 Meshopt 压缩 `.glb` 模型包（142 套开源模型、30 位多族裔角色群像）与 168 条带 12Hz 口型同步的中文角色语音，完整体验 12 章 48 关有声闯关航线、毕业专属迷你大模型玩具工坊及八站 23 张灵枢卡自由实验台；直接双击单文件 `game/index.html` 在 `file://` 下亦可自动无错降级离线畅玩。
>
> TokenCraft 1.01 runs in any WebGL2 browser without API keys. Served over HTTP (`docs/` or local server), it loads five Meshopt-compressed `.glb` packs (142 permissive open-source 3D models across a 30-character cast) and 168 Chinese character voice cues with 12Hz lip-sync across a 12-chapter, 48-encounter campaign, a Personal Mini-Model Toy Studio, and an eight-port 23-card sandbox. Opened directly via `file://`, `game/index.html` degrades cleanly to built-in procedural meshes and Web Audio synthesis for offline play.

## 1. 快速启动与官方视频 / Quick Start & Official Videos

- **在线试玩 / Live Demo**：`https://jiangweiken22-cmd.github.io/tokencraft/`
- **官方实机与原理视频 / Official `v1.01` Videos**：
  - 横版 `16:9` (`1920x1080`)：`https://github.com/jiangweiken22-cmd/tokencraft/releases/download/v1.01/tokencraft-1.01-16x9.mp4`
  - 竖版 `9:16` (`1080x1920`)：`https://github.com/jiangweiken22-cmd/tokencraft/releases/download/v1.01/tokencraft-1.01-9x16.mp4`
  - 竖版 `3:4` (`1080x1440`)：`https://github.com/jiangweiken22-cmd/tokencraft/releases/download/v1.01/tokencraft-1.01-3x4.mp4`
  - 纯配乐拟音横版 `16:9` (`1920x1080`)：`https://github.com/jiangweiken22-cmd/tokencraft/releases/download/v1.01/tokencraft-1.01-pure-16x9.mp4`
- **本地 HTTP 服务（推荐，加载完整 `.glb` 模型与语音） / Local HTTP** 在项目根目录运行 `python3 -m http.server 8765 --directory game --bind 127.0.0.1`，访问 `http://127.0.0.1:8765/?lang=zh-CN`。
- **单文件离线运行 / Offline `file://` HTML** 双击 `game/index.html`，内嵌 `Three.js r187`、`MeshoptDecoder` 与程序化场景数据，无外网请求自动降级运行。
- **启动参数 / URL parameters** 可组合使用，例如 `?campaign=1&tier=t2&lang=zh-CN` 或 `?campaign=0&island=3&tier=t3&lang=en`。
  - 语言：`?lang=zh-CN` 或 `?lang=en`
  - 12 章有声角色闯关航线：`?campaign=1..12` 或 `?chapter=ch01..ch12`（封面点开始默认进入 `ch01`）
  - 毕业专属迷你大模型玩具工坊：`?studio=1`
  - 切换到八站灵枢卡自由实验台：`?campaign=0` 或 `?legacy=1`
  - 开场电影控制：`?cinema=1`（播放 84 秒 11 镜开场电影）、`?skipCinema=1`（跳过开场片）
  - 三档教学深度：`?tier=t1`（9-11 因果探索 / Discovery）、`?tier=t2`（默认，12-15 工程进阶 / Engineering）、`?tier=t3`（16+ 算法与代码 / Math & Code）
  - 画质档位：`?quality=low|medium|high`
  - 八站自由实验台直达：`?island=1..6`（第 1 岛可配 `?act=1..3`）、`?mode=clinic`（夜海五尊巨兽新工单盲测）、`?mode=forge`（天工造物港五槽铁砧与塔罗导出）、`?codex=1`（8 站基础原理微实验图鉴）
  - 载入分享谜题或智能体配方：`#challenge=<Base64URL>`

## 2. 12 章五拍角色闯关航线与八站自由实验台 / 12-Chapter Campaign & 8-Port Sandbox

### 2.1 12 章五拍剧场与 48 场交互关卡（`?campaign=1..12`）

每章包含五拍闭环：`mentor_intro`（导师配合可点按 3D 教具讲清原理）-> `companion_brief`（同伴交代操作要领）-> `stage_play`（连续 3 个递进式 3D 机关子关）-> `mentor_debrief`（导师结合刚才的实测指标复盘）-> `boss_duel`（守关 3D Boss 三波变体实战问答考核）。

| 章节 ID | 章节标题 | 核心模块 | 3D 交互机关 ID 与名称 | 守关 3D Boss |
|---|---|---|---|---|
| `ch01` | 第一章 · 碎词铁匠铺 | 分词、词表编号与 BPE 子词合并 | `E1_PRESS` 活字传送带与切词激光台 | 吞字红小鬼 (`Glyph-Gulp Imp`) |
| `ch02` | 第二章 · 精灵观星林 | 词向量、余弦相似度与语义方向加减 | `E2_SLING` 三维星盘语义弹弓 | 混义小丑 (`Polysemy Jester`) |
| `ch03` | 第三章 · 双王礼仪宫 | RoPE 旋转位置编码与下三角因果掩码 | `E1_ROPE` 皇家相位发条与防偷看铁闸 | 颠倒发条机甲 (`Reverse Clockwork`) |
| `ch04` | 第四章 · 森语三塔湾 | Q/K/V 多头自注意力与根号维度缩放 | `E3_PRISM` 三色多头探照灯联防阵 | 散光独眼怪 (`Blur-Beam Cyclops`) |
| `ch05` | 第五章 · 深岩叠层炉 | 残差直通高速路、RMSNorm 与前馈网络 | `E3_TOWER` 四层残差蒸汽升降塔 | 断流冰巨像 (`Vanishing Ice Colossus`) |
| `ch06` | 第六章 · 炼丹矿脉谷 | 预训练损失梯度下降、脏数据清洗与规模定律 | `E4_MINECART` 洗矿拍板与三维损失山谷矿车 | 脏矿囤积魔 (`Poison-Slag Hoarder`) |
| `ch07` | 第七章 · 云海调酒馆 | Logits/Softmax、温度、核采样与自回归生成 | `E2_CANNON` 五连发自回归浮岛接力炮 | 高烧复读鹦鹉 (`Fever Repeat Parrot`) |
| `ch08` | 第八章 · 海獭飞艇港 | 上下文窗口、KV 缓存与混合检索增强（RAG） | `E5_SALVAGE` 语义裁刀与双钩迷雾打捞艇 | 深海迷雾海怪 (`Fog-Maw Kraken`) |
| `ch09` | 第九章 · 铁面谏议庭 | 指令微调（SFT）、偏好对齐（DPO）反迎合 | `E4_BALANCE` 指令模具与偏好拔河天平 | 溜须暗夜爵士 (`Sycophant Dark Knight`) |
| `ch10` | 第十章 · 哥特钟塔巅 | 思维链（CoT）、回溯与可验证奖励（RLVR/GRPO） | `E5_BRIDGE` 深渊推理齿轮桥与验算铁锤 | 蒙题骷髅巫妖 (`Shortcut Guessing Lich`) |
| `ch11` | 第十一章 · 黑曜海关闸 | 工具调用（MCP）最小权限与提示词注入防御 | `E6_AIRLOCK` 紫光安检镜与黑曜海关闸 | 特洛伊木马号 (`Trojan Galleon`) |
| `ch12` | 第十二章 · 破晓天工港 | 稀疏专家混合（MoE）、蒸馏、INT4 量化与工坊 | `E6_MOE_FORGE` 八塔分流台与小词灵蒸馏工坊 | 死记硬背过拟合飞龙 (`Rote-Overfit Drake`) |

毕业「专属迷你大模型玩具工坊」（`?studio=1`）支持多语料混搭、自定义私房语料、层数与 `Top-1`/`Top-2` MoE 路由、温度及 MCP 三岗护栏设置，点火运行 30 步双线损失曲线（`trainLoss` / `valLoss`），并在试聊台实时透视分词、自注意力权重与唤醒专家比重。

### 2.2 八站灵枢卡自由实验台（`?campaign=0`）

八站场景共含 `34,275+` 个 Blender 4.5.9 倒角微零件（24 射线 BVH 顶点 AO 烘焙），配合 23 张灵枢卡（`game/src/cards/deck-data.js`）做单变量对照实验：

| 站点 / Port | 地标与部件 | 对照操作与卡牌 ID |
|---|---|---|
| 1 · 高山草海信驿（`island-1`） | 六座词屋、老邮差、蒸汽炉心、3.6 万株草海与镜像湖 | 观察代词回指、苹果消歧和高温核采样：`clue_spotlight`、`cool_topp`、`curse_fever` |
| 2 · 诚实星罗盘（`island-2`） | 双灯塔、观星学者、诚实星罗盘（`compass`） | 对比基座、SFT、DPO 回复与 KL 惩罚：`clean_pairs`、`dpo_compass`、`curse_flattery` |
| 3 · 档案飞艇港（`island-3`） | 水上藏书院、馆长、飞艇与缓存舱（`ragAirship`） | 混合检索两段原文与 KV 缓存跨岛水晶返还：`rag_airship`、`kv_tank`、`curse_lost_middle` |
| 4 · 演算副炉坊（`island-4`） | 八角钟塔、三环浑天仪、钟表匠、推理副炉（`rlvrCoil`） | 增加推理步数并在山顶洪钟逐行程序验算：`think_gears`、`step_verifier`、`curse_reward_hack` |
| 5 · 机械臂安检港（`island-5`） | 龙门吊、六角验权闸、港务长、机械臂（`mcpArms`） | 诊断/调度/验权三方分立与缺证追问满分拒派：`hex_verifier`、`ask_first`、`curse_solo_judge` |
| 6 · 八路棱镜塔（`island-6`） | 八座水晶亭、学徒船坞、炼金师、分流塔（`moeTower`） | Top-2 稀疏路由省 75% 专家算力与软标签蒸馏：`expert_router`、`distill_beam`、`curse_router_collapse` |
| 7 · 夜海风暴古剧场（`clinic`） | 风暴古剧场、五尊多关节巨兽（`3,273` 零件） | 第 2 回合新工单盲测，`patch_temp` 仅得 50 分并触发第 3 回合复活，机制修复得 100 分 |
| 8 · 天工造物港（`forge`） | 大理石柱廊、锻造宗师与五槽铁砧 | 对比 `poetry_clean` 与 `poetry_contaminated` 第 13 步过拟合分叉，编辑 `E99/E22/F11` 免重训复测 `appliance_clean` / `raw_chat` 并导出 `1200x1600` 塔罗卡 |

## 3. 目录结构 / Directory structure

```text
spark-hearth-castle/
├─ LICENSE                           # MIT 开源协议
├─ README.md                         # 英文主页说明 (1.01)
├─ README.zh-CN.md                   # 简体中文主页说明 (1.01)
├─ RUN.md                            # 运行、架构、构建与自动化测试接口说明 (1.01)
├─ design/knowledge.json             # 课程目标、概念依赖、易错点和验证方法
├─ docs/
│  ├─ index.html                     # GitHub Pages 带 SEO/GEO JSON-LD 元数据单文件产物
│  ├─ assets/                        # 与 game/assets 同步的模型包与角色语音包
│  ├─ llms.txt                       # 面向大模型与搜索引擎的结构化项目索引 (1.01)
│  ├─ og-card.png                    # 1280x640 Open Graph 社交分享卡片 (< 900 KB)
│  └─ media/                         # tc-01..08 (1600x1000) 实机画廊图、video-showcase.jpg 与 social-preview.png
├─ tools/
│  ├─ gen-*.py                       # Blender 4.5.9 船体、咕嘟、星梭、藏书舱与八站建模及 24 射线 BVH AO 脚本
│  ├─ pack-open-glbs.mjs             # 142 套宽松开源 3D 模型装配与 Meshopt 压缩打包脚本
│  ├─ gen-voice-sprites.mjs          # 30 位角色 168 条中文语音与 12Hz 口型振幅包络生成脚本
│  ├─ capture-epic-showcase.mjs      # 16 张高清实机画廊与 60FPS 性能采样脚本
│  ├─ verify-kernel.mjs              # 离线 8D 因果计算核确定性与边界单元测试
│  ├─ verify-cards.mjs               # 23 张灵枢卡、5 场巨兽盲测与 10 种塔罗人格单测
│  ├─ build.mjs                      # 单文件打包与合规检查，--pages 同步 docs/index.html 与 docs/assets
│  ├─ verify-flicker-and-campaign.mjs# 17 项零频闪像素门禁、资产许可审计与 12 章战役自动化验收脚本
│  └─ verify-*-e2e.mjs               # 46 项断言的无头 WebGL2 回归 E2E 浏览器测试脚本
└─ game/
   ├─ index.html                     # 离线可降级单文件 HTML 产物
   ├─ THIRD-PARTY-NOTICES.md         # Three.js r187、meshoptimizer 与 142 套开源 3D 资产许可声明
   ├─ assets/
   │  ├─ manifest.json               # 5 组 .glb 资产包与 142 套模型节点、骨骼动画及 SPDX 许可清单
   │  ├─ models/                     # tier1-heroes / pack-mentors-royals / companions-wildlife / bosses-12 / world-props.glb
   │  └─ voices/                     # voice-manifest.json (12Hz 口型包络) 与 zh-CN/ch01..ch12.mp3 (168 条语音)
   ├─ vendor/                        # three/ (Three.js r187 + GLTFLoader/SkeletonUtils) 与 meshopt_decoder.module.js
   └─ src/
      ├─ campaign/                   # 12 章五拍角色剧场、6 类 3D 交互机关 (minigames-3d.js) 与迷你大模型工坊
      ├─ assets/                     # glb-runtime.js 动态加载器与内置程序化几何缓冲数据 (*-glb.js)
      ├─ world-population.js         # 30 位角色群像布景与 60Hz 视距分级骨骼动作调度器
      ├─ render/pipeline.js          # 单次线性 HDR 色调映射、三维纹素对齐阴影与柔和四象限水彩滤波管线
      ├─ shaders/paint.js            # 风吹草海、平面镜像湖面与昼夜受光蒸汽着色器
      ├─ npc/                        # npc-tutor.js 分步导学与 rewards.js 星火币/5 阶头衔/通关宝箱
      ├─ cards/                      # 23 张灵枢卡数据、180 度 3D 翻牌与出牌交互
      ├─ share/                      # P 键四画幅摄影棚与 1200x1600 塔罗卡离线导出
      ├─ islands/dioramas.js         # 全航线云海箱庭装配、机位与空间落点配置
      ├─ cinematic.js / castle.js / world.js / audio.js / kernel*.js / cabin.js / codex.js
      └─ app.js / index.template.html
```

## 4. 本地构建、17 项零频闪战役门禁与 46 项回归检查 / Build & Verification

单测需要 Node.js。构建脚本调用 esbuild，浏览器端到端检查需要 Playwright、Chromium 与 `sharp`。以下命令在仓库根目录运行：

```bash
# 1. 语法静态检查
for file in game/src/*.js game/src/*/*.js tools/*.mjs; do
  node --check "$file" || exit 1
done

# 2. 离线 8D 因果计算核与 23 张灵枢卡牌单元测试
node tools/verify-kernel.mjs
node tools/verify-cards.mjs

# 3. 打包单文件 game/index.html 并同步 docs/index.html 与 docs/assets/**（自动执行静态合规门禁）
node tools/build.mjs --pages

# 4. 运行 17 项零频闪像素稳定性、142 模型 / 168 语音清单及 12 章战役检查（或加 --dry-check 跑无浏览器静态检查）
node tools/verify-flicker-and-campaign.mjs --dry-check
node tools/verify-flicker-and-campaign.mjs --out-dir /tmp/tokencraft-101-qa

# 5. 运行 46 项断言的无头 WebGL2 回归 E2E 验收
node tools/verify-*-e2e.mjs --out-dir /tmp/tokencraft-101-qa
```

## 5. 自动化测试接口 / `window.__tcTest` & `window.__game` Hooks

页面加载后，可在浏览器控制台通过 `window.__tcTest`（别名 `window.__TC_QA__`）与 `window.__tcTest.campaign`（别名 `window.__tcCampaignTest`）驱动自动化验收：

- **12 章有声战役与毕业迷你大模型工坊钩子（`window.__tcTest.campaign`）**：`startChapter('ch01'..'ch12', beat)`、`advanceBeat()`、`skipDialogue()`、`interactToy()`、`playAction(action)`、`completeStage()`、`jumpToBoss()`、`setBeat(beat)`、`openAtlas()`、`closeAtlas()`、`openStudio()`、`closeStudio()`、`getStudioSnapshot()`、`getMiniGameDebug()`、`getSnapshot()`、`getRichnessStats()`、`exitCampaign()`
- **群像资产与配乐状态钩子**：`population`、`getRichnessStats()`（核验 142 套模型包、当前活跃骨骼角色与批次道具实例）、`npcTutor`、`rewards`、`getAudioState()`、`openVictoryChestPreview(payload)`、`resetIslandHand(islandNum)`
- **全局状态、84 秒开场电影与八站导航**：`getState()`、`jumpCinemaShot(0..10)`、`skipCinema()`、`navigate('island-1'..'island-6'|'clinic'|'forge', subOpts)`、`selectIsland1Act(0..2)`、`getDioramaStage(destKey)`、`setTier('t1'|'t2'|'t3')`、`setLang('zh-CN'|'en')`、`setMood('day'|'sunset'|'starlight'|'storm'|'auto')`
- **灵枢手牌、多回合巨兽盲测、3D 翻牌与摄影棚塔罗导出**：`getHand()`、`playCard(cardId, targetId)`、`undoCard()`、`commitTurn()`、`selectBoss(0..4, opts)`、`inspectCard(cardId)`、`closeCardInspect()`、`enterPhotoMode()`、`exitPhotoMode()`、`captureWallpaper(opts)`、`renderTarotPoster(spec)`
- **底层控制接口 `window.__game`**：保留 `version: '1.01'`、`campaign`、`getSnapshot()`、`goToIsland(1..6)`、`openClinic(caseIdx)`、`openForge(presetId)`、`trainForge()`、`testForgeQuery(q)`、`setCameraView(0..2)`、`setCameraOrbit(yaw,pitch,zoom)`、`toggleMute()` 等方法。

词灵号孵化自 Arkhe 生态的开源 AI 学习社区 [ArkheCamp](https://github.com/jiangweiken22-cmd/arkhe-camp)。
