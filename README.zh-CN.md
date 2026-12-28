<div align="center">

[English](./README.md) | 简体中文

# 词灵号：玩懂大模型 (TokenCraft v7.0)

一款由炉火精灵咕嘟分步导学、在 Blender 4.5.9 绘本级云海箱庭中用真因果灵枢卡牌拆解现代大语言模型与智能体原理的 3D WebGL2 互动游戏。打包为单个离线 HTML 文件，无需 API 密钥，运行时零外部网络请求。

[![在线试玩](https://img.shields.io/badge/%E5%9C%A8%E7%BA%BF%E8%AF%95%E7%8E%A9-%E7%AB%8B%E5%8D%B3%E7%99%BB%E8%88%B9_v7.0-ffb84d?style=flat-square)](https://jiangweiken22-cmd.github.io/tokencraft/?lang=zh-CN)
[![MIT 协议](https://img.shields.io/badge/License-MIT-4f9d8f?style=flat-square)](./LICENSE)
[![Three.js r187](https://img.shields.io/badge/Three.js-r187_MIT-5c6bc0?style=flat-square)](./game/THIRD-PARTY-NOTICES.md)
[![10,650+ 零件 Blender 建模](https://img.shields.io/badge/3D_%E7%AE%B1%E5%BA%AD-10%2C650%2B_Blender_%E9%9B%B6%E4%BB%B6_%2B_BVH_AO-7e57c2?style=flat-square)](https://jiangweiken22-cmd.github.io/tokencraft/?island=3&lang=zh-CN)
[![同船三档分级](https://img.shields.io/badge/%E5%88%86%E7%BA%A7-9--11_%7C_12--15_%7C_16%2B_PyTorch-d97724?style=flat-square)](https://jiangweiken22-cmd.github.io/tokencraft/?tier=t3&lang=zh-CN)
[![中英双语](https://img.shields.io/badge/%E8%AF%AD%E8%A8%80-EN_%7C_%E4%B8%AD%E6%96%87-3f88c5?style=flat-square)](https://jiangweiken22-cmd.github.io/tokencraft/?lang=en)

### 在线直达（免安装，打开即玩）

**[启动简体中文版](https://jiangweiken22-cmd.github.io/tokencraft/?lang=zh-CN)** ·
**[Play in English](https://jiangweiken22-cmd.github.io/tokencraft/?lang=en)** ·
**[84 秒 11 镜 3D 开场电影](https://jiangweiken22-cmd.github.io/tokencraft/?cinema=1&lang=zh-CN)** ·
**[第 1 岛：咕嘟导学与六座词屋](https://jiangweiken22-cmd.github.io/tokencraft/?island=1&lang=zh-CN)** ·
**[第 2-6 岛：Blender 绘本箱庭](https://jiangweiken22-cmd.github.io/tokencraft/?island=2&lang=zh-CN)** ·
**[夜班古剧场五大巨兽对决](https://jiangweiken22-cmd.github.io/tokencraft/?mode=clinic&lang=zh-CN)** ·
**[破晓大理石圣殿与命定塔罗](https://jiangweiken22-cmd.github.io/tokencraft/?mode=forge&lang=zh-CN)**

[![词灵号：玩懂大模型 v7.0 预览图](docs/media/social-preview.png)](https://jiangweiken22-cmd.github.io/tokencraft/?lang=zh-CN)

</div>

## 世界观、84 秒 11 镜头开场电影与咕嘟 NPC「先讲后玩」导学

首次打开页面（或随时点击「开场电影」及访问 `?cinema=1`），浏览器会实时渲染一段 **84 秒、11 个分镜的四幕 3D 开场电影**（幕次节点 `0s / 22s / 44s / 68s`）：

1. **第一幕 · 信风群岛（镜头 1-3）**：悬浮在云海上的信风群岛靠风传递书信，一场强磁暴把往来的话语吹散成残片，只有蒸汽步行飞船 **《词灵号》** 仍在山脊轨道上前行。
2. **第二幕 · 三层火舌小火灵咕嘟（镜头 4-6）**：飞船正面敞开的黄铜炉膛里住着活体三层火舌精灵 **咕嘟**。词与词接通真实语义时，炉膛会燃起受昼夜天光染色的立体蒸汽彩云推动飞船；一旦把无关线索硬凑在一起，咕嘟就会打嗝冒黑烟并原地熄火。
3. **第三幕 · 领航调律官与六岛进化（镜头 7-9）**：走进人字拼胡桃木与铸铁玻璃围合的领航藏书舱，你作为 **领航调律官** 打出灵枢卡牌聚焦关键线索，驶过六座岛屿依次解锁六套现代大模型机械部件。
4. **第四幕 · 夜海古剧场与破晓造物圣殿（镜头 10-11）**：夜海深处的风暴古剧场盘踞着五尊失控机械巨兽等待盲测检验；闯过夜海后抵达破晓大理石造物圣殿，在锻造铁砧上亲手炼制专属于你的词灵伙伴。

### 咕嘟 NPC 分步先讲后玩导学与默认持续 16 小节多声部田园配乐

- **咕嘟 NPC 分步先讲后玩导学（`game/src/npc/npc-tutor.js`）**：抵达每一座岛屿时，炉火精灵咕嘟会在左下角导学舱分两步把「眼前为什么会出错、将要动手改哪个机制」讲透，再高亮场景目标引导玩家实操；途中可随时点左下角 `问咕嘟` 胶囊索取递进提示，出牌后咕嘟也会根据因果核结果即时反馈。
- **默认开启 16 小节多声部持续田园配乐（`game/src/audio.js`）**：交互解锁后默认持续演奏 **16 小节多声部田园 Web Audio 原创配乐**（顶栏 `音乐:开` 可一键切换），随草海漫游、云海箱庭、夜班巨兽对决与通关庆典平滑切换编曲声部，并配有星火币入袋叮当声与晋升号角。

## v7.0 超 10,650 零件 Blender 4.5.9 + 24 射线 BVH AO 绘本级建模

全航线 8 座岛屿、5 尊失控巨兽、《词灵号》船体与活体火灵咕嘟均由 **Blender 4.5.9** 程序化建模管线（`tools/gen-*.py`）精细生成，累计超过 **10,650 个独立 3D 微零件**，全部烘焙 **24 射线 BVH 环境光遮蔽（AO）顶点光影**，并采用黄金分割非对称绘本光影构图：

- **正面敞开炉膛活体三层火舌咕嘟与受光蒸汽彩云**：1,939 微零件船体正面炉膛内置三层动态摇曳的 3D 火灵咕嘟网格（`gudu-flame-glb.js`），烟囱喷出的立体蒸汽团随 **晴昼 (`day`)、玫瑰暮霞 (`sunset`)、星夜流星 (`starlight`)、磁暴雷雨 (`storm`)** 四时段天光实时变色。
- **全 8 站独立 Blender 4.5.9 建筑地标**：
  - **第 1 岛（`island1-glb.js`）**：3.6 万株风吹高山草海与平面镜像反射高山湖畔，环绕 6 座带超大号屋顶编号字标（`1 词灵号` 至 `6 吃`）的 Blender 精细词屋。
  - **第 2-5 岛（`islands-2to5-glb.js`）**：悬索桥相连的双生偏好灯塔（第 2 岛）、环抱碧蓝泻湖的威尼斯拱廊水上藏书院与停泊飞艇（第 3 岛）、哥特八角大钟塔与三环黄铜浑天仪（第 4 岛）、暮霞百工干船坞龙门吊与双塔六角安全验权闸（第 5 岛）。
  - **第 6-8 站与 5 尊巨兽（`islands-6to8-glb.js`）**：八座水晶分工亭与徒弟小船停飞坞（第 6 岛）、夜蚀风暴古剧场与黄铜齿轮旧版扳手蟹等 5 尊失控巨兽（夜班对决）、半环大理石柱廊破晓造物圣殿与天工锻造铁砧（造物港）。

## 四步微循环、23 张零假伤害灵枢卡牌与星火币晋升宝箱

对标 Code.org《How AI Works》、MIT《Day of AI》与 DeepMind《Experience AI》的工程教学路径，全航线运行 **四步微循环**：咕嘟先讲清故障现场 -> 拖拽底部 3D 烫金灵枢手牌沿金色贝塞尔弧线投向船舱或建筑落点 -> 离线 8 维确定性因果计算核（`game/src/kernel.js`）实时重算 -> 未见样本盲测与通关宝箱复盘。

### 23 张参数补丁灵枢卡牌与三档认知分层（`?tier=t1|t2|t3`）

牌库（`game/src/cards/deck-data.js`）收录 **23 张灵枢卡牌**，零虚拟攻击力或血条字段：含 6 岛 **12 张机制调律卡**、**6 张失控诅咒卡**（一一对应机制解牌）、**4 张造物语料卡** 与 **1 张 `0` 费死记单题过拟合陷阱卡**（`patch_temp`）。右键或点卡牌 `?` 即可 **3D 翻牌** 查看「现实模型 -> 底层机制与标准术语徽章 -> 核心数学算式与 `16+` 可运行 PyTorch/MCP 代码」：

| 档位 | 标签与受众定位 | 甲板与牌背透视深度变化 |
| :--- | :--- | :--- |
| **`t1`** | **`9-11 探索`**（少年调查员） | 配合咕嘟分步导学聚焦单变量因果实验，收起复杂公式与英文缩写。 |
| **`t2`** | **`12-15 少年进阶`**（默认透视档） | 显示候选概率占比、**算力与能量 1-3 星评价**、跨岛 KV 缓存水晶返还及未见新题盲测对比。 |
| **`t3`** | **`16+ 深度学习代码`**（开发者与成人） | 在 3D 翻牌背面与 `#detailModal` 完整展开张量形状、`8D` 注意力矩阵、残差范数、Loss / DPO / GRPO / KV 字节账单与可运行 PyTorch/MCP 代码。 |

### 星火币、5 阶领航员头衔与厚涂通关奖励宝箱（`game/src/npc/rewards.js`）

每座岛屿或夜班巨兽通关后，画面洒落金色星火币雨并开启 **厚涂星火奖励宝箱**，结算 **星火币（Spark Coins）**、经验值、飞船新长出的 3D 机械部件、新解锁灵枢卡牌、**8 枚大模型真本事徽章** 与一句话原理收获卡。累计经验可从 **`Lv.1 见习司炉` -> `Lv.2 寻词学徒` -> `Lv.3 信风领航员` -> `Lv.4 灵枢工程师` -> `Lv.5 破晓造物主`** 逐级晋升，并可用星火币在工坊兑换烫金收藏卡框。

## 八大航线：6 座 Blender 研究岛、古剧场五兽对决与大理石造物圣殿

| 航线站点 | 直达参数 | Blender 4.5.9 地标与船体部件 | 真因果灵枢卡与计算核机制 |
| :--- | :--- | :--- | :--- |
| **第 1 岛 · 高山草海信驿** | [`?island=1`](https://jiangweiken22-cmd.github.io/tokencraft/?island=1&lang=zh-CN) | 6 座大字标词屋与镜像湖 · 蒸汽炉心 | 咕嘟分步导学挑关键线索词屋、3 个递进委托与自输短句实验；误选水果词不硬拦截，升空亲历 `果汁 76%` 真实偏航。 |
| **第 2 岛 · 真话罗盘港** | [`?island=2`](https://jiangweiken22-cmd.github.io/tokencraft/?island=2&lang=zh-CN) | 双生偏好灯塔 · 诚实黄金星罗盘 | 将 `真话对比集`（驱散顺话瞎附和）与 `防跑偏安全绳` 投向礼貌示范灯塔与诚实纠偏灯塔，调节 KL 系数 $\beta$ 对比 `裸底座 / SFT / DPO`。 |
| **第 3 岛 · 查书飞艇港** | [`?island=3`](https://jiangweiken22-cmd.github.io/tokencraft/?island=3&lang=zh-CN) | 威尼斯水上藏书院 · KV 舱与飞艇 | 将 `查书小飞艇` 投向 `机型铭牌书台` 或 `问题焦点书碑` 驱散厚书漏看中间页，打出 `草稿速记舱` 提速并为下一岛返还 `+1` 算力水晶。 |
| **第 4 岛 · 打草稿副炉港** | [`?island=4`](https://jiangweiken22-cmd.github.io/tokencraft/?island=4&lang=zh-CN) | 哥特八角大钟塔与三环浑天仪 · 副炉 | 在三环浑天仪叠加 `打草稿齿轮` 拆解多步算术，将 `逐行验算器` 投向山顶验算洪钟，拦截瞎凑算式蒙分的奖励漏洞。 |
| **第 5 岛 · 双人把关船坞** | [`?island=5`](https://jiangweiken22-cmd.github.io/tokencraft/?island=5&lang=zh-CN) | 百工龙门吊与六角验权闸 · 把关臂 | 在六角安全验权闸组合打出 `双人复核盾`（驱散自己盖章放行）与 `缺证先问卡`，现场证据不足时触发 **100 分满分安全拒派拦截**。 |
| **第 6 岛 · 八路水晶星港** | [`?island=6`](https://jiangweiken22-cmd.github.io/tokencraft/?island=6&lang=zh-CN) | 八座水晶分工亭与徒弟船坞 · 分流塔 | 打出 `均衡分流阀` 修复专家路由坍缩，将 `软标签蒸馏束` 投向徒弟小船停飞坞，联动稀疏 `Top-k` MoE 激活与软标签蒸馏（$T_{\text{KD}}$）。 |
| **终章 A · 夜蚀排障古剧场** | [`?mode=clinic`](https://jiangweiken22-cmd.github.io/tokencraft/?mode=clinic&lang=zh-CN) | 风暴古剧场 · 黄铜齿轮扳手蟹等五兽 | 迎战 *旧版扳手蟹、急派铃铛魔、错账齿轮鳗、附和罗盘妖、沉页迷雾鲸* 的 **2-3 回合盲测对决**。若在第 2 回合未见新工单盲测中打出 `0` 费 `死记单题补丁`（`patch_temp`），换新题即失效并触发 **Boss 复活进入第 3 回合重赛（封顶 50 分）**；真根因修复获 **100 分满分击破**。 |
| **终章 B · 破晓天工圣殿** | [`?mode=forge`](https://jiangweiken22-cmd.github.io/tokencraft/?mode=forge&lang=zh-CN) | 大理石柱廊与天工锻造铁砧 · 5 槽造物 | 在天工锻造铁砧混搭 5 大插槽并跑 30 步实时 `trainLoss / valLoss` 曲线，编辑 `E99 / E22 / F11` 3 条私有 RAG 规则，实测古风诗与 `#TC-2026-...` 派单，离线导出竖版 `1200x1600` 命定词灵塔罗收藏卡。 |

顶栏同时提供 **8 站基础原理图鉴**（`?codex=1`）以及 **`P` 键纯净电影壁纸摄影棚**（4 种画幅 `16:9` / `3:4` / `9:16` / `1:1` 与 4 档胶片移轴滤镜）。

## v7.0 实机高清画廊

| 第 1 岛：咕嘟 NPC 通俗导学、6 座大字标词屋与三层火舌炉膛 | 第 2 岛：双生偏好灯塔与非对称暮霞绘本光影构图 |
| :---: | :---: |
| ![第1岛炉火精灵咕嘟分步先讲后玩导学与6座Blender大字标词屋及正面炉膛三层火舌咕嘟](docs/media/tc-01-title.jpg) | ![第2岛礼貌示范灯塔与诚实纠偏双生灯塔非对称绘本光影构图](docs/media/tc-02-onboarding.jpg) |
| **第 3 岛：威尼斯拱廊水上藏书院与查书档案飞艇** | **第 4 岛：哥特八角大钟塔与三环黄铜浑天仪** |
| ![第3岛威尼斯水上藏书院碧蓝泻湖拱廊与查书飞艇](docs/media/tc-03-island1-causal.jpg) | ![第4岛哥特八角大钟塔山顶验算洪钟与三环浑天仪慢思考星盘轮](docs/media/tc-04-six-organs-ship.jpg) |
| **第 5 岛：百工干船坞龙门吊与双塔六角安全验权闸** | **夜班风暴古剧场：黄铜齿轮旧版扳手蟹多回合盲测对决** |
| ![第5岛暮霞百工干船坞派单龙门吊与六角安全验权闸](docs/media/tc-05-island3-rag-dl.jpg) | ![夜班风暴古剧场夜蚀排障星坛与黄铜齿轮旧版扳手蟹Boss卡牌对决](docs/media/tc-06-night-clinic.jpg) |
| **闯关成功：厚涂星火奖励宝箱、星火币与领航员晋升** | **破晓大理石造物圣殿、天工锻造铁砧与 `1200x1600` 塔罗卡** |
| ![闯关成功厚涂星火奖励宝箱结算240星火币与晋升Lv2寻词学徒头衔](docs/media/tc-07-forge-poetry.jpg) | ![破晓大理石柱廊造物圣殿与天工锻造铁砧及1200x1600命定词灵塔罗收藏卡](docs/media/tc-08-forge-appliance.jpg) |

## 操作方式与 URL 直达参数

| 功能 | 操作方式 |
| :--- | :--- |
| 咕嘟 NPC 分步导学与实时求助 | 阅读左下角咕嘟导学卡点「下一句 / 开始动手」，或随时点击左下角 `问咕嘟` 获取提示 |
| 第 1 岛移动与大字标线索词屋选择 | `W` `A` `S` `D`、方向键、点击草地、虚拟摇杆，或直接点选编号词屋与顶栏词块 |
| 拖拽出牌、撤回与 3D 翻牌透视 | 按住手牌沿金色贝塞尔弧线拖至船舱或建筑落点（或点手牌）；结算前可点 `撤回`；右键或点 `?` 3D 翻看背面三层解析与代码 |
| 星火币、领航员等级与烫金卡框工坊 | 点击顶栏星火币或头衔胶囊（`Lv.1..5`）打开真本事徽章墙与烫金卡框兑换工坊 |
| 镜头环绕、配乐开关与 `P` 键摄影棚 | 拖动画面 360 度旋转、滚轮缩放、`V` 键切机位、顶栏切换四时段天色与 `音乐:开/关`、按 `P` 键开启纯净壁纸与塔罗摄影棚 |
| URL 直达参数 | `?cinema=1`、`?skipCinema=1`、`?island=1..6`、`?act=1..3`、`?mode=clinic`、`?mode=forge`、`?tier=t1\|t2\|t3`、`?quality=low\|medium\|high`、`?codex=1`、`?lang=zh-CN\|en`、`#challenge=<编码>` |

## 本地构建与 46 项断言实机验收套件

双击 [`game/index.html`](./game/index.html) 即可在任意支持 WebGL2 的浏览器中离线运行，或启动本地静态服务：

```bash
python3 -m http.server 8765 --directory game --bind 127.0.0.1
# 浏览器打开 http://127.0.0.1:8765/?lang=zh-CN
```

使用 Node.js 运行离线数学核单测、23 张灵枢卡牌单测、单文件打包门禁与 `46/46` 全绿无头 WebGL2 端到端验收：

```bash
# 1. 运行离线 8D 确定性因果数学核单元测试
node tools/verify-kernel.mjs

# 2. 运行 23 张零假伤害灵枢卡、5 大巨兽盲测与 10 种塔罗人格单元测试
node tools/verify-cards.mjs

# 3. 打包单文件 game/index.html 并同步带 GitHub Pages 元数据的 docs/index.html
node tools/build.mjs --pages

# 4. 运行 46 项断言的无头 WebGL2 E2E 实机验收（11 镜大片、默认 16 小节配乐、咕嘟分步导学、星火币宝箱、8 座 Blender 箱庭、Boss 复活、3D 翻牌、P 键壁纸、塔罗导出、移动端零溢出）
node tools/verify-v6-e2e.mjs --out-dir /tmp/tokencraft-v7-qa
```

`tools/build.mjs` 在写出产物前自动执行合规门禁扫描（零外部脚本与运行时外链、零本机路径、零第三方禁用 IP 词、零 `U+2014` 破折号）。自动化测试接口 `window.__tcTest` 与 `window.__game` 详见 [`RUN.md`](./RUN.md)。

## 模型简化边界与开源协议

- 工业级大语言模型在数千维隐藏空间上并行运行数十层注意力网络；本作在浏览器内运行确定性的 8 维离线因果计算核，确保玩家每一次增减词片、拖拽灵枢卡补丁、调节 DPO $\beta$、改写私有 RAG 故障条款或切换稀疏 MoE 路由，都能在无网络环境下算出一致、可复验的数值结果。
- 本仓库源码与 Blender 程序化 3D 素材采用 [MIT 协议](./LICENSE)。内置三方库 `Three.js r187` 采用 MIT 协议，详见 [`game/THIRD-PARTY-NOTICES.md`](./game/THIRD-PARTY-NOTICES.md)。

属于 **Arkhe 生态**：[ArkheCamp](https://github.com/jiangweiken22-cmd/arkhe-camp) · [ArkheOS](https://github.com/jiangweiken22-cmd/arkhe-os) · [ArkheCoplay](https://github.com/jiangweiken22-cmd/arkhe-coplay)
