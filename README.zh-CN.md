<div align="center">

[English](./README.md) | 简体中文

# 词灵号：玩懂大模型 (TokenCraft 1.01)

一款由炉火精灵咕嘟分步导学、在 `32,347` 个 Blender 4.5.9 微零件构成的云海箱庭中用真因果灵枢卡牌拆解现代大语言模型与智能体机制的 3D WebGL2 互动游戏。打包为单个离线 HTML 文件，无需 API 密钥，运行时零外部网络请求。

[![在线试玩](https://img.shields.io/badge/%E5%9C%A8%E7%BA%BF%E8%AF%95%E7%8E%A9-%E7%AB%8B%E5%8D%B3%E7%99%BB%E8%88%B9_1.01-ffb84d?style=flat-square)](https://jiangweiken22-cmd.github.io/tokencraft/?lang=zh-CN)
[![MIT 协议](https://img.shields.io/badge/License-MIT-4f9d8f?style=flat-square)](./LICENSE)
[![Three.js r187](https://img.shields.io/badge/Three.js-r187_MIT-5c6bc0?style=flat-square)](./game/THIRD-PARTY-NOTICES.md)
[![32,347 零件 Blender 建模](https://img.shields.io/badge/3D_%E7%AE%B1%E5%BA%AD-32%2C347_Blender_%E9%9B%B6%E4%BB%B6_%2B_BVH_AO-7e57c2?style=flat-square)](https://jiangweiken22-cmd.github.io/tokencraft/?island=3&lang=zh-CN)
[![10 位 3D 角色](https://img.shields.io/badge/%E8%A7%92%E8%89%B2-10_%E4%BD%8D_3D_%E8%A7%92%E8%89%B2_%2B_5_%E5%B0%8A%E5%B7%A8%E5%85%BD-2e7d6b?style=flat-square)](https://jiangweiken22-cmd.github.io/tokencraft/?cinema=1&lang=zh-CN)
[![同船三档分级](https://img.shields.io/badge/%E5%88%86%E7%BA%A7-9--11_%7C_12--15_%7C_16%2B_PyTorch-d97724?style=flat-square)](https://jiangweiken22-cmd.github.io/tokencraft/?tier=t3&lang=zh-CN)
[![中英双语](https://img.shields.io/badge/%E8%AF%AD%E8%A8%80-EN_%7C_%E4%B8%AD%E6%96%87-3f88c5?style=flat-square)](https://jiangweiken22-cmd.github.io/tokencraft/?lang=en)

### 在线直达（免安装，打开即玩）

**[启动简体中文版](https://jiangweiken22-cmd.github.io/tokencraft/?lang=zh-CN)** ·
**[Play in English](https://jiangweiken22-cmd.github.io/tokencraft/?lang=en)** ·
**[84 秒 11 镜 3D 开场电影](https://jiangweiken22-cmd.github.io/tokencraft/?cinema=1&lang=zh-CN)** ·
**[第 1 岛：咕嘟导学与六座词屋](https://jiangweiken22-cmd.github.io/tokencraft/?island=1&lang=zh-CN)** ·
**[第 2-6 岛：Blender 云海箱庭](https://jiangweiken22-cmd.github.io/tokencraft/?island=2&lang=zh-CN)** ·
**[夜海古剧场五大巨兽对决](https://jiangweiken22-cmd.github.io/tokencraft/?mode=clinic&lang=zh-CN)** ·
**[破晓大理石圣殿与命定塔罗](https://jiangweiken22-cmd.github.io/tokencraft/?mode=forge&lang=zh-CN)**

[![词灵号：玩懂大模型 1.01 预览图](docs/media/social-preview.png)](https://jiangweiken22-cmd.github.io/tokencraft/?lang=zh-CN)

</div>

## 官方实机与原理介绍视频（横版 16:9 / 竖版 9:16 / 竖版 3:4）

`TokenCraft 1.01` 提供三种画幅的全代码实机演示与大模型机制导览视频（时长 `02:49`，配中文解说、八声部原创配乐与六组重点机制局部特写），适配桌面大屏、手机竖屏短视频与平板图文场景：

[![词灵号 TokenCraft 1.01 官方三画幅实机与原理介绍视频](docs/media/video-showcase.jpg)](https://github.com/jiangweiken22-cmd/tokencraft/releases/download/v1.01/tokencraft-1.01-16x9.mp4)

| 画幅规格 | 分辨率与比例 | 视频直连播放 / 下载（`v1.01` Release） |
| :--- | :--- | :--- |
| **桌面大屏横版** | `横版 16:9 · 1920x1080` | [**观看 / 下载 `tokencraft-1.01-16x9.mp4`**](https://github.com/jiangweiken22-cmd/tokencraft/releases/download/v1.01/tokencraft-1.01-16x9.mp4) |
| **手机全屏竖版** | `竖版 9:16 · 1080x1920` | [**观看 / 下载 `tokencraft-1.01-9x16.mp4`**](https://github.com/jiangweiken22-cmd/tokencraft/releases/download/v1.01/tokencraft-1.01-9x16.mp4) |
| **平板与图文竖版** | `竖版 3:4 · 1080x1440` | [**观看 / 下载 `tokencraft-1.01-3x4.mp4`**](https://github.com/jiangweiken22-cmd/tokencraft/releases/download/v1.01/tokencraft-1.01-3x4.mp4) |

## 世界观、84 秒 11 镜头开场电影与咕嘟分步导学

首次打开页面（或随时点击「开场电影」及访问 `?cinema=1`），浏览器会实时渲染一段 **84 秒、11 个分镜的四幕 3D 开场电影**（幕次节点 `0s / 22s / 44s / 68s`）：

1. **第一幕 · 信风群岛（镜头 1-3）**：悬浮在云海上的信风群岛靠季风传递书信，一场强磁暴把往来的话语吹散成残片。六足蒸汽步行飞船 **《词灵号》** 在舰桥少年领航员 **星梭** 掌舵下沿着山脊继续前行。
2. **第二幕 · 三层火舌炉火精灵咕嘟（镜头 4-6）**：飞船正面敞开的炉膛里住着活体三层火舌精灵 **咕嘟**。词与词接通真实语义时，炉膛会燃起受昼夜天光染色的立体蒸汽推动飞船；一旦把无关线索硬凑在一起，咕嘟就会打嗝冒烟并原地熄火。
3. **第三幕 · 领航藏书舱与六大部件（镜头 7-9）**：走进收纳 140 册典籍与旋转星盘的胡桃木玻璃领航藏书舱，头戴护目镜的 **持牌领航员** 打出灵枢卡牌聚焦关键线索，驶过六座岛屿依次长出六套现代大模型机械部件。
4. **第四幕 · 夜海古剧场与破晓造物圣殿（镜头 10-11）**：夜海深处的风暴古剧场盘踞着五尊失控机械巨兽等待盲测检验；闯过夜海后抵达破晓大理石造物圣殿，在驻岛锻造宗师身旁亲手炼制专属词灵伙伴。

### 咕嘟 NPC 分步导学与默认 16 小节多声部田园配乐

- **咕嘟 NPC 分步导学（`game/src/npc/npc-tutor.js`）**：抵达每一座岛屿时，炉火精灵咕嘟会在左下角导学舱分两步把「眼前为什么会出错、接下来要动手调哪个机制」交代清楚，再高亮 3D 场景目标引导玩家实操；途中可随时点左下角 `问咕嘟` 索取递进提示，出牌后咕嘟也会根据计算核结果即时回应。
- **默认开启 16 小节多声部持续田园配乐（`game/src/audio.js`）**：交互解锁后默认持续演奏 **16 小节多声部田园 Web Audio 原创配乐**（顶栏 `音乐:开` 可一键切换），随草海漫游、云海箱庭、夜海巨兽对决与通关结算自然切换编曲声部，并配有星火币入袋音效与晋升号角。

## `32,347` 零件 Blender 4.5.9 + 24 射线 BVH AO 建模与 10 位 3D 角色

全航线 8 座岛屿、10 位 3D 角色、5 尊多关节机械巨兽、开场电影藏书舱与六足步行飞船均由 **Blender 4.5.9** 程序化建模管线（`tools/gen-*.py`）生成，累计包含 **`32,347` 个倒角微零件**，全部烘焙 **24 射线 BVH 环境光遮蔽（AO）顶点光影**：

- **10 位精细雕塑 3D 角色**：
  - **飞船与藏书舱角色（3 位）**：正面敞开炉膛内的活体三层火舌精灵 **咕嘟**（`gudu-flame-glb.js`）、顶层舰桥掌舵少年领航员 **星梭**（`characters-organs-glb.js`）、以及开场电影 140 册胡桃木藏书舱内的护目镜 **持牌领航员**（`cinema-glb.js`）。
  - **第 1 岛老邮差与 6 站驻岛学者工匠（7 位）**：第 1 岛符文广场驻岛 **老邮差**、第 2 岛双灯塔 **观星学者**、第 3 岛威尼斯水院 **水上藏书院馆长**、第 4 岛浑天仪 **钟表匠**、第 5 岛干船坞 **船坞港务长**、第 6 岛水晶亭 **水晶炼金师**，以及破晓造物圣殿铁砧旁的 **天工锻造宗师**。
- **5 尊多关节夜海失控巨兽（合计 `3,273` 个零件）**：夜海风暴古剧场盘踞着 *旧版扳手蟹、急派铃铛魔、错账齿轮鳗、附和罗盘妖、沉页迷雾鲸* 五尊可动机械巨兽（`islands-6to8-glb.js`）。
- **全 8 站独立 Blender 4.5.9 建筑地标**：
  - **第 1 岛（`island1-glb.js`）**：3.6 万株风吹高山草海与平面镜像反射湖泊，环绕 6 座带屋顶编号大字标（`1 词灵号` 至 `6 吃`）的词屋。
  - **第 2-5 岛（`islands-2to5-glb.js`）**：悬索桥相连的双生偏好灯塔（第 2 岛）、环抱泻湖的威尼斯拱廊水上藏书院与停泊查书飞艇（第 3 岛）、哥特八角大钟塔与三环浑天仪（第 4 岛）、百工干船坞龙门吊与六角安全验权闸（第 5 岛）。
  - **第 6-8 站（`islands-6to8-glb.js`）**：八座水晶分工亭与徒弟小船停飞坞（第 6 岛）、夜海风暴古剧场（夜班对决）、半环大理石柱廊破晓造物圣殿与天工锻造铁砧（造物港）。

## 四步微循环、23 张零假伤害灵枢卡牌与星火币晋升宝箱

参考 Code.org《How AI Works》、MIT《Day of AI》与 DeepMind《Experience AI》的课程分层结构，全航线采用 **四步微循环**：咕嘟两步讲清故障现场 -> 拖拽底部 3D 灵枢手牌沿弧线瞄准轨迹投向船舱或建筑落点 -> 离线 8 维确定性因果计算核（`game/src/kernel.js`）实时重算 -> 未见样本盲测与通关宝箱复盘。

### 23 张参数补丁灵枢卡牌与三档认知分层（`?tier=t1|t2|t3`）

牌库（`game/src/cards/deck-data.js`）收录 **23 张灵枢卡牌**，零虚拟攻击力或血条字段：含 6 岛 **12 张机制调律卡**、**6 张失控诅咒卡**（一一对应机制解牌）、**4 张造物语料卡** 与 **1 张 `0` 费死记单题过拟合陷阱卡**（`patch_temp`）。右键或点卡牌 `?` 即可 **3D 180 度翻牌** 查看「现实心智模型 -> 底层机制与标准术语徽章 -> 核心数学算式与 `16+` 可运行 PyTorch/MCP 代码」：

| 档位 | 标签与受众定位 | 甲板与牌背透视深度变化 |
| :--- | :--- | :--- |
| **`t1`** | **`9-11 探索`**（少年调查员） | 配合咕嘟分步导学聚焦单变量因果实验，收起复杂公式与英文缩写。 |
| **`t2`** | **`12-15 少年进阶`**（默认透视档） | 显示候选概率占比、**算力与能量 1-3 星评价**、跨岛 KV 缓存水晶返还及未见新题盲测对比。 |
| **`t3`** | **`16+ 深度学习代码`**（开发者与成人） | 在 3D 翻牌背面与 `#detailModal` 完整展开张量形状、`8D` 注意力矩阵、残差范数、Loss / DPO / GRPO / KV 字节账单与可运行 PyTorch/MCP 代码。 |

### 星火币、5 阶领航员头衔与通关奖励宝箱（`game/src/npc/rewards.js`）

每座岛屿或夜班巨兽通关后，画面洒落星火币雨并开启 **通关星火奖励宝箱**，结算 **星火币（Spark Coins）**、经验值、飞船新长出的 3D 机械部件、新解锁灵枢卡牌、**8 枚大模型真本事徽章** 与一句话机制收获卡。累计经验可从 **`Lv.1 见习司炉` -> `Lv.2 寻词学徒` -> `Lv.3 信风领航员` -> `Lv.4 灵枢工程师` -> `Lv.5 破晓造物主`** 逐级晋升，并可用星火币在工坊兑换收藏卡框。

## 八大航线：6 座 Blender 研究岛、古剧场五兽对决与大理石造物圣殿

| 航线站点 | 直达参数 | Blender 4.5.9 地标、驻岛角色与船体部件 | 真因果灵枢卡与计算核机制 |
| :--- | :--- | :--- | :--- |
| **第 1 岛 · 高山草海信驿** | [`?island=1`](https://jiangweiken22-cmd.github.io/tokencraft/?island=1&lang=zh-CN) | 6 座大字标词屋、老邮差 · 蒸汽炉心 | 咕嘟分步导学挑关键线索词屋、3 个递进委托与自输短句实验；误选水果词不硬拦截，升空亲历 `果汁 76%` 概率偏航。 |
| **第 2 岛 · 真话罗盘港** | [`?island=2`](https://jiangweiken22-cmd.github.io/tokencraft/?island=2&lang=zh-CN) | 双生偏好灯塔、观星学者 · 诚实星罗盘 | 将 `真话对比集`（驱散顺话瞎附和）与 `防跑偏安全绳` 投向礼貌示范灯塔与诚实纠偏灯塔，调节 KL 系数 $\beta$ 对比 `裸底座 / SFT / DPO`。 |
| **第 3 岛 · 查书飞艇港** | [`?island=3`](https://jiangweiken22-cmd.github.io/tokencraft/?island=3&lang=zh-CN) | 威尼斯水上藏书院、馆长 · KV 舱与飞艇 | 将 `查书小飞艇` 投向 `机型铭牌书台` 或 `问题焦点书碑` 驱散厚书漏看中间页，打出 `草稿速记舱` 提速并为下一岛返还 `+1` 算力水晶。 |
| **第 4 岛 · 打草稿副炉港** | [`?island=4`](https://jiangweiken22-cmd.github.io/tokencraft/?island=4&lang=zh-CN) | 哥特八角大钟塔、钟表匠 · 推理副炉 | 在三环浑天仪叠加 `打草稿齿轮` 拆解多步算术，将 `逐行验算器` 投向山顶验算洪钟，拦截瞎凑算式蒙分的奖励漏洞。 |
| **第 5 岛 · 双人把关船坞** | [`?island=5`](https://jiangweiken22-cmd.github.io/tokencraft/?island=5&lang=zh-CN) | 百工龙门吊、港务长 · 把关机械臂 | 在六角安全验权闸组合打出 `双人复核盾`（驱散自己盖章放行）与 `缺证先问卡`，现场证据不足时触发 **100 分满分安全拒派拦截**。 |
| **第 6 岛 · 八路水晶星港** | [`?island=6`](https://jiangweiken22-cmd.github.io/tokencraft/?island=6&lang=zh-CN) | 八座水晶分工亭、炼金师 · 分流灯塔 | 打出 `均衡分流阀` 修复专家路由坍缩，将 `软标签蒸馏束` 投向徒弟小船停飞坞，联动稀疏 `Top-k` MoE 激活与软标签蒸馏（$T_{\text{KD}}$）。 |
| **终章 A · 夜蚀排障古剧场** | [`?mode=clinic`](https://jiangweiken22-cmd.github.io/tokencraft/?mode=clinic&lang=zh-CN) | 风暴古剧场 · 5 尊多关节巨兽（`3,273` 零件） | 迎战 *旧版扳手蟹、急派铃铛魔、错账齿轮鳗、附和罗盘妖、沉页迷雾鲸* 的 **2-3 回合盲测对决**。若在第 2 回合未见新工单盲测中打出 `0` 费 `死记单题补丁`（`patch_temp`），换新题即失效并触发 **Boss 复活进入第 3 回合重赛（封顶 50 分）**；根因修复获 **100 分满分击破**。 |
| **终章 B · 破晓天工圣殿** | [`?mode=forge`](https://jiangweiken22-cmd.github.io/tokencraft/?mode=forge&lang=zh-CN) | 大理石柱廊、锻造宗师 · 5 槽造物铁砧 | 在天工锻造铁砧混搭 5 大插槽并跑 30 步实时 `trainLoss / valLoss` 曲线，编辑 `E99 / E22 / F11` 3 条私有 RAG 规则，实测古风诗与 `#TC-2026-...` 派单，离线导出竖版 `1200x1600` 命定词灵塔罗收藏卡。 |

顶栏同时提供 **8 站基础原理图鉴**（`?codex=1`）以及 **`P` 键电影壁纸摄影棚**（4 种画幅 `16:9` / `3:4` / `9:16` / `1:1` 与 4 档胶片移轴滤镜）。

## 实机高清画廊（`1600x1000`）

| 第 1 岛：咕嘟分步导学、6 座编号词屋与驻岛老邮差 | 84 秒 11 镜开场电影：胡桃木领航藏书舱与持牌领航员 |
| :---: | :---: |
| ![第1岛炉火精灵咕嘟分步导学、6座Blender大字标词屋、驻岛老邮差与正面炉膛三层火舌咕嘟](docs/media/tc-01-title.jpg) | ![84秒11镜开场电影胡桃木玻璃领航藏书舱、护目镜持牌领航员、星盘与140册藏书架](docs/media/tc-02-onboarding.jpg) |
| **第 3 岛：威尼斯拱廊水上藏书院、驻岛馆长与查书飞艇** | **第 4 岛：哥特八角大钟塔、三环浑天仪与驻岛钟表匠** |
| ![第3岛威尼斯水上藏书院泻湖拱廊、驻岛馆长与查书档案飞艇](docs/media/tc-03-island1-causal.jpg) | ![第4岛哥特八角大钟塔、三环浑天仪慢思考星盘轮与驻岛钟表匠](docs/media/tc-04-six-organs-ship.jpg) |
| **灵枢卡 3D 180 度翻牌：现实模型、DPO 算式与 PyTorch 代码** | **夜海风暴古剧场：多关节旧版扳手蟹多回合盲测对决** |
| ![灵枢卡3D翻牌背面展示现实心智模型、DPO数学公式、张量维度与可运行PyTorch代码](docs/media/tc-05-island3-rag-dl.jpg) | ![夜海风暴古剧场夜蚀排障星坛与旧版扳手蟹Boss多回合卡牌对决](docs/media/tc-06-night-clinic.jpg) |
| **闯关成功奖励宝箱：240 星火币与 Lv.2 寻词学徒晋升** | **破晓天工圣殿：驻岛锻造宗师、锻造铁砧与 `1200x1600` 塔罗卡** |
| ![闯关成功星火奖励宝箱结算240星火币、真本事徽章与晋升Lv2寻词学徒头衔](docs/media/tc-07-forge-poetry.jpg) | ![破晓大理石柱廊造物圣殿、驻岛锻造宗师、天工锻造铁砧与1200x1600命定词灵塔罗收藏卡](docs/media/tc-08-forge-appliance.jpg) |

## 操作方式与 URL 直达参数

| 功能 | 操作方式 |
| :--- | :--- |
| 咕嘟 NPC 分步导学与实时求助 | 阅读左下角咕嘟导学卡点「下一句 / 开始动手」，或随时点击左下角 `问咕嘟` 获取提示 |
| 第 1 岛移动与大字标线索词屋选择 | `W` `A` `S` `D`、方向键、点击草地、虚拟摇杆，或直接点选编号词屋与顶栏词块 |
| 拖拽出牌、撤回与 3D 翻牌透视 | 按住手牌沿弧线拖至船舱或建筑落点（或点手牌）；结算前可点 `撤回`；右键或点 `?` 3D 翻看背面三层解析与代码 |
| 星火币、领航员等级与卡框工坊 | 点击顶栏星火币或头衔胶囊（`Lv.1..5`）打开真本事徽章墙与收藏卡框兑换工坊 |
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

# 4. 运行 46 项断言的无头 WebGL2 E2E 实机验收（11 镜开场电影、默认 16 小节配乐、咕嘟分步导学、星火币宝箱、8 座 Blender 箱庭、Boss 复活、3D 翻牌、P 键壁纸、塔罗导出、移动端零溢出）
node tools/verify-*-e2e.mjs --out-dir /tmp/tokencraft-101-qa
```

`tools/build.mjs` 在写出产物前自动执行合规门禁扫描（零外部脚本与运行时外链、零本机路径、零第三方禁用 IP 词、零 `U+2014` 破折号）。自动化测试接口 `window.__tcTest` 与 `window.__game` 详见 [`RUN.md`](./RUN.md)。

## 模型简化边界、开源社区与许可协议

- 工业级大语言模型在数千维隐藏空间上并行运行数十层注意力网络；本作在浏览器内运行确定性的 8 维离线因果计算核，确保玩家每一次增减词片、拖拽灵枢卡补丁、调节 DPO $\beta$、改写私有 RAG 故障条款或切换稀疏 MoE 路由，都能在无网络环境下算出一致、可复验的数值结果。
- 本项目孵化于 [**ArkheCamp**](https://github.com/jiangweiken22-cmd/arkhe-camp) 开源 AI 学习与实践社区，面向零基础初学者、跨行业实践者与青少年探索者，通过动手实验理解现代 AI 与智能体工程原理。
- 本仓库源码与 Blender 程序化 3D 素材采用 [MIT 协议](./LICENSE)。内置三方库 `Three.js r187` 采用 MIT 协议，详见 [`game/THIRD-PARTY-NOTICES.md`](./game/THIRD-PARTY-NOTICES.md)。

属于 **Arkhe 生态**：[ArkheCamp](https://github.com/jiangweiken22-cmd/arkhe-camp) · [ArkheOS](https://github.com/jiangweiken22-cmd/arkhe-os) · [ArkheCoplay](https://github.com/jiangweiken22-cmd/arkhe-coplay)
