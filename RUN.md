# 词灵号：玩懂大模型 · TokenCraft v4.0 (RUN)

> 6 座真因果研究岛 + 同船三档分级（9-11 / 12-15 / 16+） + 夜班盲盒急诊台 + 5 槽词灵造物台，打包为单个零联网离线可玩的 3D HTML 文件。  
> 6 causal LLM research islands, 3 adaptive tiers, a Night-Shift Blind-Box Clinic, and a 5-Slot Agent Forge in a single zero-network offline 3D HTML file.

## 1. 快速启动 / Quick Start

- **在线试玩 / Live Demo**：`https://jiangweiken22-cmd.github.io/tokencraft/`
- **直接离线运行 / Offline HTML**：双击打开 `game/index.html`（内联 Three.js r187，零外网请求）。
- **本地静态服务 / Local HTTP**：`python3 -m http.server 8765 --directory game --bind 127.0.0.1`，访问 `http://127.0.0.1:8765/?lang=zh-CN`。
- **URL 启动参数 / URL Parameters**：
  - 语言：`?lang=zh-CN` 或 `?lang=en`
  - 分级档位：`?tier=t1`（9-11 岁）、`?tier=t2`（12-15 岁，默认）、`?tier=t3`（16+ 深度学习与代码）
  - 直达 6 座研究岛：`?island=1..6`（第 1 岛可配 `?act=1..3`，同时兼容 `?chapter=1..3`）
  - 直达夜班急诊台：`?mode=clinic`
  - 直达 5 槽词灵造物台：`?mode=forge`
  - 打开 8 站基础图鉴：`?codex=1`
  - 载入分享谜题或智能体配方：`#challenge=<Base64URL>`

## 2. 航线结构 / Islands & Finales

| 航线 / Port | 3D 船体器官 / Hull Organ | 核心计算与交互 / Causal Kernel & Gameplay |
|---|---|---|
| 第 1 岛 · 概率续写港 | 基础蒸汽炉心 (`transformer`) | 3 个委托 + 自输任意短句切词、零糊锅拦截、注意力权重与星环概率实时联动、算力 1-3 星账单、云海任意星环采样与翻车因果回放 |
| 第 2 岛 · 礼仪与偏好罗盘 | 船首双指针罗盘 (`compass`) | SFT / DPO / 裸底座三栏并排回复对比、KL 惩罚系数 β 滑杆、迎合脏样本污染开关、讨好幻觉率与事实纠偏分 |
| 第 3 岛 · 记忆水箱与档案飞艇 | 侧舷 KV 水箱与档案飞艇 (`ragAirship`) | KV Cache 解码计算步数与提速比、8 卷全塞上下文中间遗忘区 vs Top-k RAG 精准检索、插拔检修手册引用核验 |
| 第 4 岛 · 慢思考回环副炉 | 船尾螺旋慢思考副炉 (`rlvrCoil`) | 测试时思考步数 `0..6`、RLVR 可验证奖励、过程胡扯蒙对答案样本注入与步骤一致性防作弊核验 |
| 第 5 岛 · 百工机械臂与验权锁 | 船底双联机械臂与六边形护盾 (`mcpArms`) | 单 Agent 自写自审 vs 三分离架构、MCP 工具调用审计流、权限撤回拦截与证据不足主动拒派 100 分满分 |
| 第 6 岛 · 群星分流塔与徒弟艇 | 塔顶 8 瓣分流灯塔与伴飞徒弟艇 (`moeTower`) | 稀疏 MoE `Top-k (1/2/4/8)` 激活、负载均衡关闭触发路由坍缩、蒸馏温度 `T_KD` 软标签拟合与提速 |
| 终章 A · 夜班盲盒急诊台 | 6 大器官联合排障 (`?mode=clinic`) | 5 张无标签故障单：强制先押注病根器官 -> 单点修复 -> 自动运行第 2 张未见样本交叉复验 |
| 终章 B · 5 槽词灵造物台 | 5 槽动态伸缩器官 (`?mode=forge`) | 4 套典型预设 + 5 槽混搭、30 步实时 `trainLoss/valLoss` 曲线、可编辑 RAG 故障规则、实测对话轨迹与 `#challenge=` 分享 |

## 3. 目录结构 / Directory Structure

```text
spark-hearth-castle/
├─ LICENSE                     # MIT 开源协议
├─ README.md                   # 英文主页说明
├─ README.zh-CN.md             # 简体中文主页说明
├─ RUN.md                      # 运行、架构与调试接口说明
├─ tools/
│  ├─ verify-kernel.mjs        # 离线因果计算核确定性与边界自检脚本
│  └─ build.mjs                # 单文件打包器（--pages 同步 docs/index.html）+ 合规门禁
└─ game/
   ├─ index.html               # 离线单文件可玩产物
   ├─ THIRD-PARTY-NOTICES.md   # Three.js r187 MIT 许可声明
   ├─ vendor/three/            # Three.js r187 源码
   └─ src/
      ├─ kernel.js             # 6 岛真因果数学核、急诊评估器、5 槽造物训练/推理核与 #challenge 编解码
      ├─ cabin.js              # 三档星级/16+矩阵代码抽屉、第 2-6 岛甲板、夜班急诊台与 5 槽造物台 UI
      ├─ i18n.js               # 中英双语词典、30 秒原创世界观、三档与全航线文案
      ├─ data.js               # 词片屋坐标、航线目的地配置、数值稳定 Softmax 与图鉴数据
      ├─ onboarding.js         # 3 页手绘 SVG 磁暴断信与 6 代飞船改装开场故事
      ├─ pedagogy.js           # 残信切词登船卡、航行笔记浮条与线索偏移提示
      ├─ codex.js              # 8 站基础原理微实验与 localStorage 徽章系统
      ├─ audio.js              # Web Audio 实时合成音效
      ├─ helpers.js            # 2D Canvas 手绘贴图与招牌精灵工具
      ├─ fx.js                 # GPU 粒子系统与器官解锁星尘特效
      ├─ castle.js             # 《词灵号》3D 船体与 6 大可生长机械器官动画
      ├─ world.js              # 蒸汽导轨草甸、6 岛手绘气象主题、动态火苗权重、云海与星环
      ├─ app.js                # 主状态机、第 1 岛真因果交互、8 航线调度与 window.__game 接口
      ├─ styles.css            # 响应式黄铜羊皮纸玻璃驾驶台与移动端净空样式
      └─ index.template.html   # 单文件 HTML 模板
```

## 4. 本地构建与校验 / Build & Verification

```bash
node tools/verify-kernel.mjs
node tools/build.mjs
node tools/build.mjs --pages
```

`tools/build.mjs` 在写入产物前自动执行合规门禁：零外部脚本与运行时 URL、零本机用户路径、零第三方 IP 词、零 `U+2014` 破折号。

## 5. 自动化测试接口 / `window.__game` Hooks

浏览器控制台或 Playwright 测试脚本可直接调用 `window.__game`：

- **三档与航线切换**：`setTier('t1'|'t2'|'t3')`、`getTier()`、`goToIsland(1..6)`、`openClinic(caseIdx)`、`openForge(presetId)`、`setDockCollapsed(bool)`
- **第 1 岛真因果实验**：`selectIsland1Act(0..2)`、`setCustomSentence(text)`、`setSelectedSlots(['e','le'])`、`toggleSlotClue(slotId)`、`quickRefineAndFly()`、`setTemperature(t)`、`togglePosScramble(on)`、`toggleCausalMask(on)`、`toggleResidualBeam(on)`
- **急诊台、造物台与分享**：`runClinicAttempt(caseId, guessedOrgan, fixActionId)`、`trainForge()`、`testForgeQuery(query)`、`exportChallengeUrl()`、`loadChallengeHash(hashStr)`
- **状态快照与通用控制**：`getSnapshot()`、`start()`、`action()`、`resetBowl()`、`tryTakeoff()`、`teleport(x,z,yaw)`、`setFlight(x,y,z,yaw)`、`setCameraView(0..2)`、`setCameraOrbit(yaw,pitch,zoom)`、`openCodex(i)`、`closeCodex()`、`setLang('zh-CN'|'en')`、`toggleMute()`、`resize()`
