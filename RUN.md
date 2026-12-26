# 星火字堡：移动炉心城堡 · Spark Hearth: Moving Word-Castle (RUN)

> 3 幕闯关 + 8 站交互实验，把大语言模型与 Transformer 推理流程讲成一座会走、会吃、会煮、会飞的 3D 城堡。  
> 3 playable chapters and 8 interactive labs turning LLM and Transformer inference into a 3D castle that walks, tastes words, cooks layers, and flies.

MIT 开源交互科普游戏，全部 3D 场景、粒子特效与 Web Audio 音效均由代码实时生成，运行时零外部网络请求，打包为单个可离线运行的 HTML 文件。

## 1. 快速打开 / Quick Start

- **在线试玩 / Live Demo**：`https://jiangweiken22-cmd.github.io/spark-hearth/`
- **直接离线游玩 / Local Offline**：双击打开 `game/index.html`（单文件自包含，内联 Three.js r187，零外网请求）。
- **本地静态服务 / Local HTTP**：`python3 -m http.server 8765 --directory game --bind 127.0.0.1`，访问 `http://127.0.0.1:8765/?lang=zh-CN`。
- **URL 启动参数 / URL Parameters**：
  - 语言：`?lang=zh-CN` 或 `?lang=en`
  - 直达章节：`?chapter=1`、`?chapter=2`、`?chapter=3`
  - 启动打开图鉴：`?codex=1`

## 2. 操作方式 / Controls

| 操作 / Action | 键鼠与触屏 / Input |
|---|---|
| 移动与转向城堡 / Move & Turn | `W` `A` `S` `D`、`↑` `↓` `←` `→`，或直接点击/轻触地面自动走过去 |
| 主操作（吃字 / 开煮 / 糊锅倒掉 / 起飞） | `Space`、`E` 或底部主按钮 |
| 倒掉建材碗 / 飞行回起点 | `R` 或心愿牌「倒掉 (R)」按钮 |
| 集满 3 点星火后起飞 | `F` 或 `Space` |
| 云海飞行与调温 / Cloud Flight & Temperature | `←` `→`（`A` `D`）转向，`↑` `↓`（`W` `S`）升降；右侧实时滑杆调节炉温 `T=0.1..1.8`；触屏支持屏幕按键与拖动转向 |
| 玩法帮助 / 8 站图鉴 / 进阶标签 / 静音 / 语言 | `?`、`F1`、顶栏按钮 `图鉴` / `进阶标签` / `音效` / `EN` / `中文` |

## 3. 3 幕关卡与 8 站交互实验 / 3 Chapters & 8 Labs

| 章节 / Chapter | 句子与目标 / Sentence & Winner | 核心机制 / Key Mechanics |
|---|---|---|
| 第 1 幕：饥饿的城堡 / The Hungry Castle | 城堡饿了，它想吃 -> 星火 / Castle is hungry now, it wants to eat -> Sparks | 开场切词卡片、门牌号位置编码、自注意力香味配比、FFN 锅炉单煮、残差钢梁、3 层堆叠、Softmax 星环 |
| 第 2 幕：真假苹果大迷案 / The Two-Apples Mystery | 咬一口红苹果很甜，再打开苹果去拍照 -> 手机 / Bite red apple so sweet, then open Apple for photos -> Phone | 一词多义消歧、水果陷阱糊锅诊断、3D 因果遮罩未来迷雾墙、一键拆门牌号位置编码实验 |
| 第 3 幕：失控的炉温与接力长句 / Runaway Furnace & Word Relay | 宇航员登上月球，抬头看见闪亮 -> 地球 / Astronaut lands on the Moon, looks up and sees glowing -> Earth | 默认 `T=1.8` 过热起飞、实时 `Softmax(z/T)` 炉温旋钮、触发与修复 AI 幻觉、终章自回归逐词接力 |

8 站图鉴涵盖：1. 切词、2. 词向量、3. 位置编码、4. 自注意力、5. 因果遮罩、6. FFN 与残差 `+x`、7. 温度与 Top-p 采样、8. 自回归接力，本地 `localStorage` 持久保存 8 枚徽章与章节通关状态。

## 4. 目录结构 / Directory Structure

```text
spark-hearth-castle/
├─ .github/workflows/          # CI 校验与 GitHub Pages 自动部署
├─ LICENSE                     # MIT 开源协议
├─ README.md                   # 英文主页说明
├─ README.zh-CN.md             # 简体中文主页说明
├─ RUN.md                      # 本运行与开发说明
├─ ga.json                     # 作品元数据与冒烟步骤
├─ design/
│  └─ knowledge.json           # K0-K8 教学规则与教学简化边界
├─ docs/                       # GitHub Pages 静态发布目录
│  ├─ index.html               # 含 SEO/GEO 元数据的可离线运行入口
│  ├─ og-card.png              # 1280x640 社交预览卡片
│  ├─ llms.txt                 # GEO 结构化说明
│  ├─ robots.txt               # 爬虫指引
│  ├─ sitemap.xml              # 站点地图
│  └─ media/                   # 6 张 1600x1000 实机截图与社交卡片
├─ tools/
│  └─ build.mjs                # 单文件打包器（--pages 同步 docs/index.html）+ 合规自检
└─ game/
   ├─ index.html               # 离线单文件可玩版本
   ├─ THIRD-PARTY-NOTICES.md   # Three.js r187 MIT 许可声明
   ├─ vendor/three/            # Three.js r187 源码
   └─ src/
      ├─ i18n.js               # 双语词典、3 幕文案、8 站图鉴与进阶术语
      ├─ data.js               # 3 幕数据、字堡槽位、数值稳定 Softmax 与图鉴数据
      ├─ pedagogy.js           # 开场切词卡、微观小课堂浮条、糊锅诊断
      ├─ codex.js              # 8 站离线交互实验与 localStorage 徽章系统
      ├─ audio.js              # Web Audio 实时合成音效
      ├─ helpers.js            # 2D Canvas 招牌与精灵贴图工具
      ├─ fx.js                 # GPU 粒子系统
      ├─ castle.js             # 移动炉心城堡 3D 模型与动画
      ├─ world.js              # 暮色高地、注意力光带、未来迷雾墙、锅炉房、云海与星环
      ├─ app.js                # 3 幕状态机、炉温 Softmax、双语与触控输入
      ├─ styles.css            # 响应式暮色玻璃拟态样式
      └─ index.template.html   # 单文件 HTML 模板
```

## 5. 本地构建 / Build

在仓库根目录执行：

```bash
node tools/build.mjs
node tools/build.mjs --pages
```

`tools/build.mjs` 按以下顺序自动寻找 `esbuild`：`process.env.ESBUILD_BIN` -> 本地 `node_modules/.bin/esbuild` -> 全局 `PATH` 中的 `esbuild` -> `npx --yes esbuild`。写入前自动执行产物合规检查（零外部脚本与运行时 URL、零本机路径泄漏、零第三方 IP 残留、零破折号）。

## 6. 调试接口与许可 / Debug Hook & License

浏览器控制台可通过 `window.__game` 调用 `getSnapshot() / teleport(x,z,yaw) / setFlight(x,y,z,yaw) / start() / action() / resetBowl() / tryTakeoff() / selectChapter(idx, autoStart) / setTemperature(t) / openCodex(i) / closeCodex() / toggleProMode(on) / togglePosScramble(on) / dismissTokenize() / toggleMute() / setLang(lang) / toggleHelp(open) / resize()` 等辅助 QA 验证。

- 本项目代码与程序化素材采用 MIT 协议（见 `LICENSE`）。
- 附带的三方库 Three.js r187 采用 MIT 协议（见 `game/THIRD-PARTY-NOTICES.md`）。
