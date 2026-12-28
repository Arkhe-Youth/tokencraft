# 词灵号：玩懂大模型 · TokenCraft 1.01 (RUN)

> 《词灵号》把八站 3D 实验打包成一个 HTML 文件，支持 WebGL2 的浏览器可以离线运行。咕嘟会带你用一套 23 张的灵枢卡，观察不同设置怎样改变候选词的概率、运算量和派单决定。
>
> TokenCraft runs eight 3D experiments from a single offline HTML file in a WebGL2 browser. With Gudu as your guide, use a deck of 23 cards to change a model’s inputs and compare predictions, computational costs, and simulated service calls.

## 1. 快速启动与官方视频 / Quick Start & Official Videos

- **在线试玩 / Live Demo**：`https://jiangweiken22-cmd.github.io/tokencraft/`
- **官方实机与原理视频 / Official `v1.01` Videos**：
  - 横版 `16:9` (`1920x1080`)：`https://github.com/jiangweiken22-cmd/tokencraft/releases/download/v1.01/tokencraft-1.01-16x9.mp4`
  - 竖版 `9:16` (`1080x1920`)：`https://github.com/jiangweiken22-cmd/tokencraft/releases/download/v1.01/tokencraft-1.01-9x16.mp4`
  - 竖版 `3:4` (`1080x1440`)：`https://github.com/jiangweiken22-cmd/tokencraft/releases/download/v1.01/tokencraft-1.01-3x4.mp4`
- **离线运行 / Offline HTML** 双击 `game/index.html`。文件已内嵌 Three.js r187 和场景数据，运行时无需外网或 API 密钥。
- **本地服务 / Local HTTP** 在项目根目录运行 `python3 -m http.server 8765 --directory game --bind 127.0.0.1`，访问 `http://127.0.0.1:8765/?lang=zh-CN`。
- **启动参数 / URL parameters** 可组合使用，例如 `?island=1&act=2&tier=t2&lang=zh-CN`。
  - 语言：`?lang=zh-CN` 或 `?lang=en`
  - 开场电影控制：`?cinema=1`（强制播放 84 秒 11 镜开场电影）、`?skipCinema=1`（直达封面或目标航线）
  - `?tier=t1` 选择 9-11 因果探索（9-11 Discovery），一次只改一项，核对前因后果。
  - `?tier=t2` 选择默认的 12-15 工程进阶（12-15 Engineering），比较概率、算力和安全评分。
  - `?tier=t3` 选择 16+ 算法与代码（16+ Math & Code），对照公式、张量和 PyTorch 或 MCP 示例。
  - 画质档位：`?quality=low|medium|high`
  - 直达 6 座研究岛：`?island=1..6`（第 1 岛可配 `?act=1..3`，同时兼容 `?chapter=1..3`）
  - `?mode=clinic` 直达夜海风暴古剧场，任选一场巨兽盲测。
  - `?mode=forge` 直达天工造物港，装配五个模块并导出塔罗卡。
  - 打开 8 站基础原理图鉴：`?codex=1`
  - 载入分享谜题或智能体配方：`#challenge=<Base64URL>`

## 2. 八站实验与验收方法 / Experiments at the eight ports

船上有炉火精灵咕嘟、舰桥上的星梭和开场电影藏书舱里的持牌领航员。另有 7 位角色驻守各站。八站场景共含 `34,275+` 个 Blender 4.5.9 倒角微零件，采用 24 射线 BVH 环境光遮蔽烘焙。

每次先记下咕嘟提示的观察项，再只改一个条件。可在结算前撤回手牌。卡名旁列出 `game/src/cards/deck-data.js` 中的 ID。普通手牌可用 `playCard` 测试，诅咒卡表示故障状态。

| 站点 / Port | 地标与部件 | 对照操作与预期结果 |
|---|---|---|
| 1 · 高山草海信驿（`island-1`） | 六座词屋、老邮差、蒸汽炉心。湖畔有 3.6 万株草。 | 三幕分别观察代词回指、苹果消歧和高温抽样，也能输入自己的短句。第 2 幕固定 `T=0.7`、`Top-p=0.95`，从「红苹果、很甜」换成「拿起、新」，检查榜首是否从「果汁」变成「手机」。<br>线索聚光镜（`clue_spotlight`）、稳健核采样阀（`cool_topp`）、高温扁平失控（`curse_fever`） |
| 2 · 诚实星罗盘（`island-2`） | 双灯塔、观星学者、诚实星罗盘（`compass`） | 先对比预训练、SFT、DPO 三种回复。保持 `beta` 不变，切换偏好样本，记录附和率。再固定样本调 `beta`，查看相对 SFT 参考模型的 KL 惩罚项。<br>择优纠偏样本集（`clean_pairs`）、基准锚定牵引索（`dpo_compass`）、谄媚迎合偏差（`curse_flattery`） |
| 3 · 档案飞艇港（`island-3`） | 水上藏书院、馆长、飞艇与键值缓存舱（`ragAirship`） | 按问题选择机型铭牌或问题焦点。以 `V04` 为例，八卷全放入时第 3 卷召回率为 36%，混合检索取前两段时为 100%。只切换缓存，回答应保持一致。投影加速达 2 倍时，第 4 岛多 1 颗水晶。<br>精准检索飞艇（`rag_airship`）、前文键值缓存舱（`kv_tank`）、长文中间淹没（`curse_lost_middle`） |
| 4 · 演算副炉坊（`island-4`） | 八角钟塔、钟表匠、推理副炉（`rlvrCoil`） | 在三环浑天仪增加草稿步数，对照耗时和通过率。用山顶的钟逐行验算，检查碰巧算对末尾数字的错误推导是否仍能得分。<br>分步推理齿轮（`think_gears`）、逐行程序验算器（`step_verifier`）、结果奖励漏洞（`curse_reward_hack`） |
| 5 · 机械臂安检港（`island-5`） | 龙门吊、港务长、机械臂（`mcpArms`） | 在六角验权闸检查工具连接、授权、证据和独立复核。已授权但缺证时，诊断、调度、验权三方分工，暂停派车并只追问一项信息，得 100 分。<br>独立权限审计盾（`hex_verifier`）、缺证安全追问令（`ask_first`）、单代理自审越权（`curse_solo_judge`） |
| 6 · 八路棱镜塔（`island-6`） | 八座水晶亭、炼金师、分流塔（`moeTower`） | 切换均衡开关比较批次负载。Top-2 从 8 组选 2 组，专家层节省 75% 计算量。在学徒船坞调 `T_KD`，比较教师与学生的输出分布。<br>均衡双专家路由（`expert_router`）、软标签蒸馏光束（`distill_beam`）、专家路由坍缩（`curse_router_collapse`） |
| 7 · 夜海风暴古剧场（`clinic`） | 风暴古剧场、五尊多关节巨兽，共 `3,273` 个零件。 | 首轮定位模块，第二轮用新工单盲测。定位正确时，零费补丁只能修好原题，得 50 分，巨兽复活进入第三轮。机制修复通过两张工单且首轮判断正确，得 100 分。<br>单题硬编码补丁（`patch_temp`） |
| 8 · 天工造物港（`forge`） | 大理石柱廊、天工星环、锻造宗师与五槽铁砧 | 用两种诗集各训练 30 步。纯净语料下两线同降。混入菜谱后，第 13 步起金色实线 `trainLoss` 继续降，虚线 `valLoss` 反弹。换到家电检修，编辑 `E99/E22/F11` 私有 RAG 规则后直接复测 `#TC-2026-...` 模拟工单。<br>纯净古典诗集（`poetry_clean`）、菜谱污染诗集（`poetry_contaminated`）、家电检修实录（`appliance_clean`）、通用网页杂谈集（`raw_chat`） |

造物港的五个槽位依次控制领域语料、偏好对齐、检索、推理和工具权限。修改可检索的故障条款，不用重跑训练。写诗、检修问答和模拟派单分别测试不同的能力。

首次操作后，16 小节多声部配乐默认开启。通关宝箱结算星火币与经验，领航员共 5 级。按 `P` 打开摄影棚保存壁纸，或离线导出 `1200x1600` 塔罗卡 PNG。

## 3. 目录结构 / Directory structure

```text
spark-hearth-castle/
├─ LICENSE                           # MIT 开源协议
├─ README.md                         # 英文主页说明 (1.01)
├─ README.zh-CN.md                   # 简体中文主页说明 (1.01)
├─ RUN.md                            # 运行、架构、构建与自动化测试接口说明 (1.01)
├─ design/knowledge.json             # 八站课程目标、概念依赖、易错点和验证方法
├─ docs/
│  ├─ index.html                     # GitHub Pages 带 SEO/GEO JSON-LD 元数据单文件产物
│  ├─ llms.txt                       # 面向大模型与搜索引擎的结构化项目索引 (1.01)
│  ├─ og-card.png                    # 1280x640 Open Graph 社交分享卡片 (< 950 KB)
│  └─ media/                         # tc-01..08 (1600x1000) 实机画廊图与 social-preview.png (1280x640)
├─ tools/
│  ├─ gen-castle-glb.py              # Blender 4.5.9《词灵号》六足蒸汽船体建模与 AO 烘焙脚本
│  ├─ gen-gudu-flame-glb.py          # Blender 4.5.9 炉火精灵咕嘟建模与 AO 烘焙脚本
│  ├─ gen-characters-organs-glb.py   # Blender 4.5.9 舰桥领航员星梭、驻岛角色与 6 大机械部件建模脚本
│  ├─ gen-cinema-glb.py              # Blender 4.5.9 胡桃木藏书舱、持牌领航员、星盘与 140 册书架建模脚本
│  ├─ gen-island1-glb.py             # Blender 4.5.9 第 1 岛 6 座词屋、老邮差与广场建模脚本
│  ├─ gen-islands-2to5-glb.py        # Blender 4.5.9 第 2-5 岛建筑地标与驻岛学者与 24 射线 BVH AO 脚本
│  ├─ gen-islands-6to8-glb.py        # Blender 4.5.9 第 6-8 站、驻岛工匠与 5 尊多关节巨兽与 BVH AO 脚本
│  ├─ verify-kernel.mjs              # 离线 8D 因果计算核确定性与边界单元测试
│  ├─ verify-cards.mjs               # 23 张灵枢卡、5 大巨兽盲测与 10 种塔罗人格单测
│  ├─ build.mjs                      # 单文件打包与合规检查，--pages 同步 docs/index.html
│  └─ verify-*-e2e.mjs               # 46 项断言的无头 WebGL2 E2E 浏览器测试脚本
└─ game/
   ├─ index.html                     # 离线游戏单文件
   ├─ THIRD-PARTY-NOTICES.md         # Three.js r187 MIT 许可声明
   ├─ vendor/three/                  # Three.js r187 源码
   └─ src/
      ├─ assets/
      │  ├─ castle-glb.js            # 六足蒸汽船体几何与材质缓冲数据
      │  ├─ gudu-flame-glb.js        # 炉火精灵咕嘟网格数据
      │  ├─ characters-organs-glb.js # 舰桥领航员星梭、驻岛角色与船体 6 个部件数据
      │  ├─ cinema-glb.js            # 开场电影领航藏书舱、持牌领航员与星盘网格数据
      │  ├─ island1-glb.js           # 第 1 岛 6 座词屋与驻岛场景资产数据
      │  ├─ islands-2to5-glb.js      # 第 2-5 岛双灯塔/水上书院/八角钟塔/干船坞资产数据
      │  └─ islands-6to8-glb.js      # 第 6 岛水晶亭/古剧场 5 尊巨兽/大理石造物圣殿资产数据
      ├─ npc/
      │  ├─ npc-tutor.js             # 咕嘟 NPC 分步导学、3D 目标脉冲与实时反应系统
      │  ├─ rewards.js               # 星火币、5 阶领航员头衔、8 枚核心机制徽章、卡框工坊与通关宝箱
      │  └─ npc-styles.css           # 导学舱、顶栏星火币头衔胶囊、星火币雨与奖励宝箱样式
      ├─ render/pipeline.js          # 单次线性 HDR 光影管线与程序化 PMREM 金属环境反射
      ├─ shaders/paint.js            # 风吹草海、水面与昼夜受光蒸汽着色器模块
      ├─ islands/dioramas.js         # 全航线非对称云海箱庭装配、角色站位、机位与空间落点配置
      ├─ cards/                      # deck-data.js / card-engine.js / card-hand-ui.js / card-styles.css
      ├─ share/                      # photo-tarot.js (P 键壁纸摄影棚 + 1200x1600 塔罗导出) / share-styles.css
      ├─ cinematic.js                # 84 秒 11 镜头四幕实时 3D 开场电影导演系统
      ├─ castle.js                   # 船体装配、正面炉膛咕嘟、舰桥星梭、受光蒸汽与 六套部件动画
      ├─ world.js                    # 3.6 万株高山草海、平面镜像反射高山湖与四时段实时天色系统
      ├─ audio.js                    # 默认持续 16 小节多声部田园配乐、星火币音效、晋升号角与空间音效
      ├─ kernel.js                   # 聚合 kernel-core.js / kernel-labs.js / kernel-forge.js 离线 8D 计算核
      ├─ cabin.js                    # 顶栏情境提示条、第 2-6 岛实验、夜海盲测、天工造物港和二级原理面板
      ├─ codex.js                    # 8 站基础原理微实验图鉴
      ├─ app.js                      # 主循环、路由状态机、导学/宝箱联动及 window.__tcTest / window.__game
      ├─ i18n.js / data.js / fx.js / helpers.js / onboarding.js / pedagogy.js / styles.css
      └─ index.template.html         # 单文件 HTML 构建模板
```

## 4. 本地构建与 46 项浏览器检查 / Build & Verification

单测需要 Node.js。构建脚本调用 esbuild，浏览器测试还需要 Playwright 和 Chromium。以下命令在仓库根目录运行。

```bash
# 1. 语法静态检查
for file in game/src/*.js game/src/*/*.js tools/*.mjs; do
  node --check "$file" || exit 1
done

# 2. 离线 8D 因果计算核与 23 张灵枢卡牌单元测试
node tools/verify-kernel.mjs
node tools/verify-cards.mjs

# 3. 打包单文件 game/index.html 并同步 docs/index.html（自动执行合规门禁）
node tools/build.mjs
node tools/build.mjs --pages

# 4. 运行 46 项断言的无头 WebGL2 E2E 验收（或加 --dry-check 仅执行静态合规扫描）
node tools/verify-*-e2e.mjs --out-dir /tmp/tokencraft-101-qa
node tools/verify-*-e2e.mjs --dry-check
```

## 5. 自动化测试接口 / `window.__tcTest` & `window.__game` Hooks

页面加载后，可在浏览器控制台通过 `window.__tcTest`（别名 `window.__TC_QA__`）检查下列功能。

- **导学、奖励宝箱与配乐钩子**：`npcTutor`（导学实例）、`rewards`（星火币/等级/宝箱实例）、`getAudioState()`（核验 16 小节默认配乐运行态）、`openVictoryChestPreview(payload)`、`resetIslandHand(islandNum)`
- **全局状态与 84 秒开场电影**：`getState()`、`jumpCinemaShot(0..10)`、`skipCinema()`
- **八大航线、分级、语言与四时段天色**：`navigate('island-1'..'island-6'|'clinic'|'forge', subOpts)`、`selectIsland1Act(0..2)`、`getDioramaStage(destKey)`、`setTier('t1'|'t2'|'t3')`、`setLang('zh-CN'|'en')`、`setMood('day'|'sunset'|'starlight'|'storm'|'auto')`
- **灵枢手牌、撤回、多回合 Boss 盲测与 3D 翻牌**：`getHand()`、`playCard(cardId, targetId)`、`undoCard()`、`commitTurn()`、`selectBoss(0..4, opts)`、`inspectCard(cardId)`、`closeCardInspect()`
- **纯净壁纸摄影棚与命定塔罗导出**：`enterPhotoMode()`、`exitPhotoMode()`、`captureWallpaper({ aspectId: '16:9'|'3:4'|'9:16'|'1:1', filterId: 'none'|'dawn'|'aurora'|'tiltshift' })`、`renderTarotPoster(spec)`
- **底层控制接口 `window.__game`**：保留 `version: '1.01'`、`getSnapshot()`、`goToIsland(1..6)`、`openClinic(caseIdx)`、`openForge(presetId)`、`trainForge()`、`testForgeQuery(q)`、`setCameraView(0..2)`、`setCameraOrbit(yaw,pitch,zoom)`、`toggleMute()` 等方法。

词灵号来自 Arkhe 生态的开源 AI 学习社区 [ArkheCamp](https://github.com/jiangweiken22-cmd/arkhe-camp)。
