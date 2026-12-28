# 词灵号：玩懂大模型 · TokenCraft 1.01 (RUN)

> 84 秒 11 镜头实时 3D 开场电影 + 全 8 站 `32,347` 个 Blender 4.5.9 倒角微零件（24 射线 BVH AO 烘焙）云海箱庭 + 10 位 3D 雕塑角色与 5 尊多关节机械巨兽（`3,273` 零件） + 活体三层火舌咕嘟 NPC 分步导学 + 默认 16 小节持续多声部田园配乐 + 23 张零假伤害真因果灵枢卡牌 + 星火币/5 阶领航员头衔/通关奖励宝箱 + `P` 键纯净壁纸摄影棚与 `1200x1600` 命定塔罗收藏卡离线导出，打包为单个零联网离线可玩的 WebGL2 HTML 文件。  
> 84s 11-shot real-time 3D opening film, `32,347` Blender 4.5.9 beveled micro-parts with 24-ray BVH AO across 8 diorama ports, 10 sculpted 3D characters and 5 articulated Night-Sea Bosses (`3,273` parts), living 3-layer flame Gudu step-by-step NPC tutor, default-on 16-bar polyphonic pastoral soundtrack, 23 causal spirit cards, Spark Coin & 5-Rank Navigator treasure chest progression, `P`-key Photo Studio, and `1200x1600` Tarot PNG export in a single offline HTML file.

## 1. 快速启动与官方视频 / Quick Start & Official Videos

- **在线试玩 / Live Demo**：`https://jiangweiken22-cmd.github.io/tokencraft/`
- **官方实机与原理视频 / Official `v1.01` Videos**：
  - 横版 `16:9` (`1920x1080`)：`https://github.com/jiangweiken22-cmd/tokencraft/releases/download/v1.01/tokencraft-1.01-16x9.mp4`
  - 竖版 `9:16` (`1080x1920`)：`https://github.com/jiangweiken22-cmd/tokencraft/releases/download/v1.01/tokencraft-1.01-9x16.mp4`
  - 竖版 `3:4` (`1080x1440`)：`https://github.com/jiangweiken22-cmd/tokencraft/releases/download/v1.01/tokencraft-1.01-3x4.mp4`
- **直接离线运行 / Offline HTML**：双击打开 `game/index.html`（内联 Three.js r187 与 `32,347` 零件 Blender + 24 射线 BVH AO 几何缓冲数据，零外网请求）。
- **本地静态服务 / Local HTTP**：`python3 -m http.server 8765 --directory game --bind 127.0.0.1`，访问 `http://127.0.0.1:8765/?lang=zh-CN`。
- **URL 启动参数 / URL Parameters**：
  - 语言：`?lang=zh-CN` 或 `?lang=en`
  - 开场电影控制：`?cinema=1`（强制播放 84 秒 11 镜开场电影）、`?skipCinema=1`（直达封面或目标航线）
  - 三档认知分层：`?tier=t1`（`9-11 探索`）、`?tier=t2`（`12-15 少年进阶`，默认）、`?tier=t3`（`16+ 深度学习代码`）
  - 画质档位：`?quality=low|medium|high`
  - 直达 6 座研究岛：`?island=1..6`（第 1 岛可配 `?act=1..3`，同时兼容 `?chapter=1..3`）
  - 直达夜海风暴古剧场五大巨兽对决：`?mode=clinic`
  - 直达破晓大理石造物圣殿（5 槽智能体与命定塔罗卡）：`?mode=forge`
  - 打开 8 站基础原理图鉴：`?codex=1`
  - 载入分享谜题或智能体配方：`#challenge=<Base64URL>`

## 2. 全 8 站 Blender 4.5.9 地标、10 位角色与真因果卡牌交互 / Ports, Characters & Gameplay

船上常驻 **活体三层火舌咕嘟**（正面炉膛）与 **少年领航员星梭**（顶层舰桥），开场电影藏书舱驻有 **护目镜持牌领航员**，并在各航线站点配备 7 位驻岛角色与 5 尊夜海机械巨兽：

| 航线 / Port | Blender 4.5.9 + BVH AO 场景、驻岛角色与船体部件 | 咕嘟导学、灵枢卡与真因果计算核 / Gudu Tutor, Cards & Kernel |
|---|---|---|
| 第 1 岛 · 高山草海信驿 (`island-1`) | 6 座大字标编号词屋 (`1..6`) + 3.6 万株草海 + 镜像湖 + 驻岛老邮差 + 蒸汽炉心 | 咕嘟两步分步导学、3 个委托 + 自输短句切词、`clue_spotlight` 与 `cool_topp`（驱散 `curse_fever`）、零拦截采样（水果线索偏向 `果汁 76%`） |
| 第 2 岛 · 真话罗盘港 (`island-2`) | 悬索桥双生偏好灯塔 + 驻岛观星学者 + 诚实星罗盘 (`compass`) | 拖拽 `clean_pairs`（驱散 `curse_flattery`）与 `dpo_compass` 投向双灯塔落点，对比 `裸底座 / SFT / DPO` 与 KL 惩罚系数 `beta` |
| 第 3 岛 · 查书飞艇港 (`island-3`) | 威尼斯拱廊水上藏书院与泻湖 + 驻岛馆长 + 侧舷 KV 舱与飞艇 (`ragAirship`) | 将 `rag_airship` 投向 `机型铭牌书台` 或 `问题焦点书碑` 驱散 `curse_lost_middle`；打出 `kv_tank` 解码提速并为下一岛返还 `+1` 算力水晶 |
| 第 4 岛 · 打草稿副炉港 (`island-4`) | 哥特八角大钟塔与三环浑天仪 + 驻岛钟表匠 + 慢思考螺旋副炉 (`rlvrCoil`) | 在三环浑天仪叠加 `think_gears` 扩展多步草稿，将 `step_verifier` 投向山顶验算洪钟拦截 `curse_reward_hack` 跳步蒙答案漏洞 |
| 第 5 岛 · 双人把关船坞 (`island-5`) | 百工干船坞龙门吊与六角安全验权闸 + 船坞港务长 + 双人把关臂 (`mcpArms`) | 在六角验权闸组合 `hex_verifier`（驱散 `curse_solo_judge`）与 `ask_first`，实现权限分离与证据不足主动追问 `100/100` 满分安全拦截 |
| 第 6 岛 · 八路水晶星港 (`island-6`) | 八座水晶分工亭与徒弟小船停飞坞 + 水晶炼金师 + 8 瓣分流塔 (`moeTower`) | 打出 `expert_router`（驱散 `curse_router_collapse`）与 `distill_beam` 投向徒弟船坞，联动稀疏 MoE `Top-k` 路由与软标签蒸馏 `T_KD` |
| 终章 A · 夜蚀排障古剧场 (`clinic`) | 夜海风暴古剧场 + 旧版扳手蟹等 5 尊多关节失控巨兽（`3,273` 零件） | 2-3 回合盲测对决：第 1 回合锁故障舱，第 2 回合未见新工单盲测；打出 `0` 费 `patch_temp` 死记单题补丁将在盲测失效并触发 Boss 复活（第 3 回合重赛，50 分），根因修复获 `100/100` |
| 终章 B · 破晓天工圣殿 (`forge`) | 半环大理石柱廊圣殿 + 破晓天工星环 + 驻岛锻造宗师 + 天工锻造铁砧 | 在锻造铁砧混搭 5 槽、跑 30 步实时 `trainLoss/valLoss` 曲线、编辑 `E99/E22/F11` 私有 RAG 规则、实测古风诗与 `#TC-2026-...` 派单、离线导出 `1200x1600` 命定词灵塔罗收藏卡 PNG |

## 3. 目录结构 / Directory Structure

```text
spark-hearth-castle/
├─ LICENSE                           # MIT 开源协议
├─ README.md                         # 英文主页说明 (1.01)
├─ README.zh-CN.md                   # 简体中文主页说明 (1.01)
├─ RUN.md                            # 运行、架构、构建与自动化测试接口说明 (1.01)
├─ docs/
│  ├─ index.html                     # GitHub Pages 带 SEO/GEO JSON-LD 元数据单文件产物
│  ├─ llms.txt                       # 面向大模型与搜索引擎的结构化项目索引 (1.01)
│  ├─ og-card.png                    # 1280x640 Open Graph 社交分享卡片 (< 950 KB)
│  └─ media/                         # tc-01..08 (1600x1000) 实机画廊图与 social-preview.png (1280x640)
├─ tools/
│  ├─ gen-castle-glb.py              # Blender 4.5.9《词灵号》六足蒸汽船体建模与 AO 烘焙脚本
│  ├─ gen-gudu-flame-glb.py          # Blender 4.5.9 活体三层火舌精灵咕嘟建模与 AO 烘焙脚本
│  ├─ gen-characters-organs-glb.py   # Blender 4.5.9 舰桥领航员星梭、驻岛角色与 6 大机械部件建模脚本
│  ├─ gen-cinema-glb.py              # Blender 4.5.9 胡桃木藏书舱、持牌领航员、星盘与 140 册书架建模脚本
│  ├─ gen-island1-glb.py             # Blender 4.5.9 第 1 岛 6 座词屋、老邮差与广场建模脚本
│  ├─ gen-islands-2to5-glb.py        # Blender 4.5.9 第 2-5 岛建筑地标与驻岛学者 + 24 射线 BVH AO 脚本
│  ├─ gen-islands-6to8-glb.py        # Blender 4.5.9 第 6-8 站、驻岛工匠与 5 尊多关节巨兽 + BVH AO 脚本
│  ├─ verify-kernel.mjs              # 离线 8D 因果计算核确定性与边界单元测试
│  ├─ verify-cards.mjs               # 23 张零假伤害灵枢卡、5 大巨兽盲测与 10 种塔罗人格单测
│  ├─ build.mjs                      # 单文件打包器（--pages 同步 docs/index.html）+ 合规门禁
│  └─ verify-*-e2e.mjs               # 46 项断言的无头 WebGL2 E2E 全链路实机验收脚本
└─ game/
   ├─ index.html                     # 离线零外链单文件可玩产物
   ├─ THIRD-PARTY-NOTICES.md         # Three.js r187 MIT 许可声明
   ├─ vendor/three/                  # Three.js r187 源码
   └─ src/
      ├─ assets/
      │  ├─ castle-glb.js            # 六足蒸汽船体几何与材质缓冲数据
      │  ├─ gudu-flame-glb.js        # 活体三层火舌精灵咕嘟网格数据
      │  ├─ characters-organs-glb.js # 舰桥领航员星梭、驻岛角色与船体 6 大进化部件数据
      │  ├─ cinema-glb.js            # 开场电影领航藏书舱、持牌领航员与星盘网格数据
      │  ├─ island1-glb.js           # 第 1 岛 6 座词屋与驻岛场景资产数据
      │  ├─ islands-2to5-glb.js      # 第 2-5 岛双灯塔/水上书院/八角钟塔/干船坞资产数据
      │  └─ islands-6to8-glb.js      # 第 6 岛水晶亭/古剧场 5 尊巨兽/大理石造物圣殿资产数据
      ├─ npc/
      │  ├─ npc-tutor.js             # 咕嘟 NPC 分步导学、3D 目标脉冲与实时反应系统
      │  ├─ rewards.js               # 星火币、5 阶领航员头衔、8 枚真本事徽章墙、卡框工坊与通关宝箱
      │  └─ npc-styles.css           # 导学舱、顶栏星火币头衔胶囊、星火币雨与奖励宝箱样式
      ├─ render/pipeline.js          # 单次线性 HDR 光影管线与程序化 PMREM 金属环境反射
      ├─ shaders/paint.js            # 风吹草海、水面与昼夜受光蒸汽着色器模块
      ├─ islands/dioramas.js         # 全航线非对称云海箱庭装配、角色站位、机位与空间落点配置
      ├─ cards/                      # deck-data.js / card-engine.js / card-hand-ui.js / card-styles.css
      ├─ share/                      # photo-tarot.js (P 键壁纸摄影棚 + 1200x1600 塔罗导出) / share-styles.css
      ├─ cinematic.js                # 84 秒 11 镜头四幕实时 3D 开场电影导演系统
      ├─ castle.js                   # 船体装配、正面炉膛三层火舌咕嘟、舰桥星梭、受光蒸汽与 6 大部件动画
      ├─ world.js                    # 3.6 万株高山草海、平面镜像反射高山湖与四时段实时天色系统
      ├─ audio.js                    # 默认持续 16 小节多声部田园配乐、星火币音效、晋升号角与空间音效
      ├─ kernel.js                   # 聚合 kernel-core.js / kernel-labs.js / kernel-forge.js 离线 8D 计算核
      ├─ cabin.js                    # 一线情境条、第 2-6 岛/古剧场 Boss 对决/造物圣殿与二级深潜抽屉调度
      ├─ codex.js                    # 8 站基础原理微实验图鉴
      ├─ app.js                      # 主循环、路由状态机、导学/宝箱联动及 window.__tcTest / window.__game
      ├─ i18n.js / data.js / fx.js / helpers.js / onboarding.js / pedagogy.js / styles.css
      └─ index.template.html         # 单文件 HTML 构建模板
```

## 4. 本地构建与 46 项全链路校验 / Build & Verification

```bash
# 1. 语法静态检查
node --check game/src/*.js game/src/*/*.js tools/*.mjs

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

`window.__tcTest`（别名 `window.__TC_QA__`）提供咕嘟导学、星火币宝箱、持续配乐状态与撤回手牌验收钩子：

- **导学、奖励宝箱与配乐钩子**：`npcTutor`（导学实例）、`rewards`（星火币/等级/宝箱实例）、`getAudioState()`（核验 16 小节默认配乐运行态）、`openVictoryChestPreview(payload)`、`resetIslandHand(islandNum)`
- **全局状态与 84 秒开场电影**：`getState()`、`jumpCinemaShot(0..10)`、`skipCinema()`
- **八大航线、分级、语言与四时段天色**：`navigate('island-1'..'island-6'|'clinic'|'forge', subOpts)`、`selectIsland1Act(0..2)`、`getDioramaStage(destKey)`、`setTier('t1'|'t2'|'t3')`、`setLang('zh-CN'|'en')`、`setMood('day'|'sunset'|'starlight'|'storm'|'auto')`
- **灵枢手牌、撤回、多回合 Boss 盲测与 3D 翻牌**：`getHand()`、`playCard(cardId, targetId)`、`undoCard()`、`commitTurn()`、`selectBoss(0..4, opts)`、`inspectCard(cardId)`、`closeCardInspect()`
- **纯净壁纸摄影棚与命定塔罗导出**：`enterPhotoMode()`、`exitPhotoMode()`、`captureWallpaper({ aspectId: '16:9'|'3:4'|'9:16'|'1:1', filterId: 'none'|'dawn'|'aurora'|'tiltshift' })`、`renderTarotPoster(spec)`
- **底层控制接口 `window.__game`**：保留 `version: '1.01'`、`getSnapshot()`、`goToIsland(1..6)`、`openClinic(caseIdx)`、`openForge(presetId)`、`trainForge()`、`testForgeQuery(q)`、`setCameraView(0..2)`、`setCameraOrbit(yaw,pitch,zoom)`、`toggleMute()` 等方法。

属于 **ArkheCamp** 开源 AI 学习社区（`https://github.com/jiangweiken22-cmd/arkhe-camp`）与 **Arkhe 生态**。
