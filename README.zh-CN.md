<div align="center">

[English](./README.md) | 简体中文

# 词灵号：玩懂大模型 (TokenCraft v6.0)

一款用 3D 蒸汽飞船、微缩云海箱庭与真因果灵枢卡牌拆解现代大语言模型与智能体工程机制的 WebGL2 互动游戏。打包为单个离线 HTML 文件，无需 API 密钥，运行时零外部网络请求。

[![在线试玩](https://img.shields.io/badge/%E5%9C%A8%E7%BA%BF%E8%AF%95%E7%8E%A9-%E7%AB%8B%E5%8D%B3%E7%99%BB%E8%88%B9_v6.0-ffb84d?style=flat-square)](https://jiangweiken22-cmd.github.io/tokencraft/?lang=zh-CN)
[![MIT 协议](https://img.shields.io/badge/License-MIT-4f9d8f?style=flat-square)](./LICENSE)
[![Three.js r187](https://img.shields.io/badge/Three.js-r187_MIT-5c6bc0?style=flat-square)](./game/THIRD-PARTY-NOTICES.md)
[![23 张真因果灵枢卡 + 7 座箱庭](https://img.shields.io/badge/%E7%8E%A9%E6%B3%95-23_%E5%BC%A0%E7%81%B5%E6%9E%A2%E5%8D%A1_%2B_5_%E5%A4%A7%E5%B7%A8%E5%85%BD-7e57c2?style=flat-square)](https://jiangweiken22-cmd.github.io/tokencraft/?island=2&lang=zh-CN)
[![同船三档分级](https://img.shields.io/badge/%E5%88%86%E7%BA%A7-9--11_%7C_12--15_%7C_16%2B_PyTorch-d97724?style=flat-square)](https://jiangweiken22-cmd.github.io/tokencraft/?tier=t3&lang=zh-CN)
[![中英双语](https://img.shields.io/badge/%E8%AF%AD%E8%A8%80-EN_%7C_%E4%B8%AD%E6%96%87-3f88c5?style=flat-square)](https://jiangweiken22-cmd.github.io/tokencraft/?lang=en)

### 在线直达（免安装，打开即玩）

**[启动简体中文版](https://jiangweiken22-cmd.github.io/tokencraft/?lang=zh-CN)** ·
**[Play in English](https://jiangweiken22-cmd.github.io/tokencraft/?lang=en)** ·
**[84 秒 11 镜 3D 开场电影](https://jiangweiken22-cmd.github.io/tokencraft/?cinema=1&lang=zh-CN)** ·
**[第 1 岛：高山草海信驿](https://jiangweiken22-cmd.github.io/tokencraft/?island=1&lang=zh-CN)** ·
**[第 2-6 岛：云海箱庭与灵枢卡](https://jiangweiken22-cmd.github.io/tokencraft/?island=2&lang=zh-CN)** ·
**[夜班五大巨兽盲测对决](https://jiangweiken22-cmd.github.io/tokencraft/?mode=clinic&lang=zh-CN)** ·
**[天空造物港与命定塔罗卡](https://jiangweiken22-cmd.github.io/tokencraft/?mode=forge&lang=zh-CN)**

[![词灵号：玩懂大模型 v6.0 预览图](docs/media/social-preview.png)](https://jiangweiken22-cmd.github.io/tokencraft/?lang=zh-CN)

</div>

## 世界观与 84 秒 11 镜头实时 3D 开场电影

首次打开页面（或随时点击「开场电影」及访问 `?cinema=1`），浏览器会实时渲染一段 **84 秒、11 个分镜的四幕 3D 开场电影**（幕次节点 `0s / 22s / 44s / 68s`），完整交代整段航程的来龙去脉：

1. **第一幕 · 信风群岛（镜头 1-3）**：悬浮在云海上的信风群岛靠风传递书信，一场强磁暴把往来的话语全部吹散成残片，只有蒸汽步行飞船 **《词灵号》** 仍在山脊轨道上前行。
2. **第二幕 · 炉心小火灵咕嘟（镜头 4-6）**：飞船黄铜炉心里住着小火灵 **咕嘟**。词与词接通真实语义时，炉心才会燃起纯净蒸汽推动飞船；一旦把无关线索硬凑在一起，咕嘟就会打嗝冒黑烟并原地熄火。
3. **第三幕 · 领航调律官与六岛进化（镜头 7-9）**：走进人字拼胡桃木与铸铁玻璃围合的领航藏书舱，你作为 **领航调律官** 打出灵枢卡牌，帮飞船看清关键上下文线索。驶过六座岛屿，船体依次长出六套现代大模型机械器官。
4. **第四幕 · 夜海巨兽与天空造物港（镜头 10-11）**：夜海深处有五头失控装甲裂隙巨兽等待盲测检验；闯过夜海后抵达破晓时分的天空造物港，亲手组装专属于你的词灵伙伴。

## v6.0 3D 渲染管线、1,939 微零件船体与 7 座悬浮微缩箱庭

全部 3D 几何体、着色器、程序化贴图、8 维确定性因果计算核与立体声 Web Audio 配乐音效，均基于内置 Three.js r187 在本地 60 FPS 离线运行：

- **Blender 程序化 1,939 个独立微零件船体**：由 `tools/gen-castle-glb.py` 建模生成并内联至 `game/src/assets/castle-glb.js`，包含机械步行足、开合炉门与六大可动态生长的机械器官（基础蒸汽炉心、双针偏好罗盘、透明 KV 水箱与档案飞艇、慢思考螺旋副炉、双联百工机械臂与六边形护盾、8 瓣分流棱镜塔与伴飞徒弟艇）。
- **单次线性 HDR 光影管线与四时段实时天色**：`game/src/render/pipeline.js` 提供单次线性 HDR 光照色调映射与程序化 **PMREM 金属环境反射**，支持 **晴昼 (`day`)、玫瑰暮霞 (`sunset`)、星夜流星 (`starlight`)、磁暴雷雨 (`storm`)** 四档实时天色切换。
- **3.6 万株风吹高山草海与平面镜像反射高山湖**：第 1 岛在 GPU 实例化渲染的 3.6 万株风浪草海中央嵌入实时平面镜像反射高山湖，配合微缩屋檐木挂牌呈现词片采集现场。
- **7 座独立悬浮云海微缩箱庭**：第 2 至第 6 岛、夜蚀风暴祭坛与破晓天空造物港均搭载独立的云海微缩立体箱庭（`game/src/islands/dioramas.js`），内置空间落点交互且与第 1 岛地面物件严格隔离。

## 四步微循环、23 张零假伤害灵枢卡牌与去低幼三档认知分层

对标 Code.org《How AI Works》、MIT《Day of AI》与 DeepMind《Experience AI》的工程教学框架，全航线采用统一的一线情境条与 **四步微循环**：

1. **观察失控现场**：看清当前箱庭或故障工单的具体翻车现象。
2. **单变量出牌调律**：拖拽底部 3D 烫金灵枢手牌，拉出金色贝塞尔符文弧线投向飞船舱室或箱庭空间落点。
3. **8D 真因果核实时重算**：参数补丁直接写入离线 8 维因果计算核（`game/src/kernel.js`），实时驱动 3D 器官、概率分布与指标变化。
4. **未见样本盲测与翻牌复盘**：用全新盲测题检验泛化能力，翻开牌背拆解底层机制。

### 23 张参数补丁灵枢卡牌与 3D 三层渐进牌背

牌库（`game/src/cards/deck-data.js`）共收录 **23 张灵枢卡牌**，不含任何虚拟攻击力或血量字段：涵盖 6 座研究岛的 **12 张机制调律卡** 与 **6 张失控诅咒卡**（每张诅咒卡均对应唯一机制解牌）、造物港 **4 张领域语料卡**，以及 **1 张 `0` 费单题特判陷阱补丁卡**（`patch_temp`）。对任意卡牌单击右键或点击 `?` 即可触发 **3D 翻牌**，在背面查看三层渐进透视：

1. **现实模型**：用贴近日常工程协作的具象参照说明这张卡解决什么问题。
2. **底层机制与标准术语徽章**：交代参数作用路径与标准术语（`Top-k RAG`、`DPO Beta Leash`、`RLVR Step Verifier`、`MCP Auth Guard`、`Sparse MoE Router`）。
3. **核心数学算式与 `16+` 可运行代码**：展示目标函数、KV 显存字节账单、实时张量输出与最小可运行 **PyTorch / vLLM / RLVR / MCP** 代码。

### 同船去低幼三档认知分层（`?tier=t1|t2|t3`）

| 档位 | 标签与受众定位 | 甲板与牌背透视深度变化 |
| :--- | :--- | :--- |
| **`t1`** | **`9-11 探索`**（少年调查员） | 收起复杂符号与英文缩写，聚焦「观察问题现场 -> 单变量对照出牌 -> 看懂统计因果机制」。 |
| **`t2`** | **`12-15 透视`**（少年工程师，默认） | 显示候选概率占比、**算力与能量预算 1-3 星评价**、跨岛 KV Cache 能量返还及未见样本盲测对比。 |
| **`t3`** | **`16+ 深度学习代码`**（开发者与成人） | 在 3D 翻牌背面与 `#detailModal` 完整展开张量形状、`8D` 注意力矩阵、残差范数、Loss / DPO / GRPO / KV 字节账单及可运行 PyTorch/MCP 代码。 |

## 八大航线：6 座研究岛、夜班五大巨兽盲测对决与天空造物港

| 航线站点 | 直达参数 | 3D 箱庭与船体器官 | 真因果灵枢卡与计算核机制 |
| :--- | :--- | :--- | :--- |
| **第 1 岛 · 断桥风车信驿** | [`?island=1`](https://jiangweiken22-cmd.github.io/tokencraft/?island=1&lang=zh-CN) | 高山草海镜像湖 · 蒸汽炉心 | 3 个递进残信委托与自输任意短句实验；打出 `线索聚光` 与 `核采样降温` 驱散高熵发烧诅咒；误选水果线索不硬拦截，升空亲历 `果汁 76%` 真实偏航。 |
| **第 2 岛 · 双月天平礼仪港** | [`?island=2`](https://jiangweiken22-cmd.github.io/tokencraft/?island=2&lang=zh-CN) | 双月天平箱庭 · 双针偏好罗盘 | 将 `择优纠偏集`（驱散盲目附和偏差）与 `基准锚定索` 投向示范台与真话天平，调节 KL 惩罚系数 $\beta$，对比 `裸底座 / SFT / DPO` 回复。 |
| **第 3 岛 · 云海水晶书库** | [`?island=3`](https://jiangweiken22-cmd.github.io/tokencraft/?island=3&lang=zh-CN) | 水晶书库箱庭 · KV 水箱与飞艇 | 将 `精准检索艇` 精准投向箱庭空间落点（`机型铭牌` 或 `问题焦点`）驱散长文淹没迷雾，打出 `键值记忆水箱` 激活解码提速并为下一岛返还 `+1` 能量。 |
| **第 4 岛 · 星盘钟表悬崖** | [`?island=4`](https://jiangweiken22-cmd.github.io/tokencraft/?island=4&lang=zh-CN) | 星盘钟表箱庭 · 慢思考回环副炉 | 叠加 `分步推算齿轮` 扩展测试时思考步数，配合 `逐行验算器` 投向验算铜钟，现场拦截「跳步凑数混奖赏」的奖励黑客漏洞。 |
| **第 5 岛 · 百工蒸汽船坞** | [`?island=5`](https://jiangweiken22-cmd.github.io/tokencraft/?island=5&lang=zh-CN) | 百工船坞箱庭 · 机械臂与验权盾 | 在权限闸口组合打出 `独立审计护盾`（驱散自审越权隐患）与 `缺证追问令`，在现场证据缺失时触发 **100 分满分安全拒派拦截**。 |
| **第 6 岛 · 极光棱镜群星港** | [`?island=6`](https://jiangweiken22-cmd.github.io/tokencraft/?island=6&lang=zh-CN) | 极光棱镜箱庭 · 分流塔与徒弟艇 | 打出 `均衡分流阀` 修复专家路由坍缩，将 `软标签蒸馏束` 投向徒弟艇船台，联动体验稀疏 `Top-k` MoE 激活与软标签知识蒸馏（$T_{\text{KD}}$）。 |
| **终章 A · 夜蚀风暴巨兽对决** | [`?mode=clinic`](https://jiangweiken22-cmd.github.io/tokencraft/?mode=clinic&lang=zh-CN) | 夜蚀风暴祭坛 · 五大失控巨兽 | 迎战 *旧版扳手蟹、急派铃铛魔、错账齿轮鳗、附和罗盘妖、沉页迷雾鲸* 的 **2-3 回合盲测卡牌对决**。第 1 回合出牌锁定病根舱室，第 2 回合换上全新未见工单盲测：若贪图省力打出 `0` 费单题特判补丁（`patch_temp`），将在盲测中失效并触发 **Boss 复活进入第 3 回合重赛（得分封顶 50 分）**；唯有真根因组合（或证据不足主动追问安全拦截）可获 **100 分满分击破**。 |
| **终章 B · 破晓圣殿造物港** | [`?mode=forge`](https://jiangweiken22-cmd.github.io/tokencraft/?mode=forge&lang=zh-CN) | 破晓造物圣殿 · 5 槽造物与塔罗 | 混搭 5 大插槽并运行 30 步实时 `trainLoss / valLoss` 微调曲线，编辑 `E99 / E22 / F11` 3 条私有 RAG 故障条款，实测古风作诗与 `#TC-2026-...` 验权派单，离线导出竖版 `1200x1600` 命定词灵塔罗收藏卡。 |

顶栏同时提供 **8 站基础原理图鉴**（`?codex=1`），供随时专项验证切词、余弦相似度、RoPE 位置编码、自注意力、因果遮罩、残差主梁、Top-p 核采样与自回归解码。

## 内置纯净电影壁纸摄影棚（快捷键 `P`）与 `1200x1600` 命定塔罗导出器

- **纯净电影壁纸拍照模式（快捷键 `P`）**：在任意岛屿或对决现场按 `P` 键一键隐藏全部 HUD 面板，自由拖拽旋转 360 度机位或切换 3 档预设机位（`星岛全景 / 船首仰拍 / 侧舷特写`），提供 **4 种画幅**（`16:9` `1920x1080`、`3:4` `1200x1600`、`9:16` `1080x1920`、`1:1` `1440x1440`）与 **4 档胶片移轴滤镜**（`原片晴空 / 晨曦暖金 / 极光星夜 / 微缩移轴`），零网络离线直出高清 PNG 剧照。
- **竖版 `3:4`（`1200x1600`）《我的命定词灵塔罗收藏卡》**：根据玩家在造物港的 5 槽模块配方与实测表现，自动匹配 10 种大阿卡纳工程人格（如 `0 愚者 · 菜谱串味诗词匠`、`XVI 高塔 · 免单越狱派单员`、`XVII 星辰 · 守律天工派单使`、`XXI 世界 · 远航见习词灵`），离线合成带烫金边框、实机微缩场景与 `#challenge=` 配方签名的 `1200x1600` 收藏级 PNG 卡牌。

## v6.0 实机高清画廊

| 晴昼高山草海、镜像反射湖与 1,939 微零件首屏全景 | 84 秒 11 镜开场大片：胡桃木领航藏书舱与灵枢手牌 |
| :---: | :---: |
| ![v6.0晴昼高山草海平面镜像湖与1939微零件词灵号首屏](docs/media/tc-01-title.jpg) | ![84秒11镜实时3D开场电影胡桃木铸铁玻璃领航藏书舱](docs/media/tc-02-onboarding.jpg) |
| **第 1 岛：草海镜像湖畔、委托情境条与真因果续写** | **第 4 岛：八角黑曜石黄铜尖拱钟塔与 3D 扇形灵枢手牌** |
| ![第1岛草海镜像湖畔委托1匹配情境条深墨绿鎏金按钮与屋檐木挂牌](docs/media/tc-03-island1-causal.jpg) | ![第4岛八角黑曜石黄铜尖拱钟塔微缩箱庭与完整露底边3D烫金扇形灵枢手牌](docs/media/tc-04-six-organs-ship.jpg) |
| **3D 翻牌背面：现实模型、术语徽章与 `16+` PyTorch 代码** | **夜蚀风暴祭坛：五大失控巨兽多回合盲测卡牌对决** |
| ![完全展平的3D翻牌背面三层渐进透视卡含数学算式与16+可运行PyTorch代码](docs/media/tc-05-island3-rag-dl.jpg) | ![夜蚀风暴祭坛旧版扳手蟹与五大失控巨兽多回合灵枢卡牌盲测对决](docs/media/tc-06-night-clinic.jpg) |
| **`P` 键纯净电影壁纸模式：`1920x1080` 晨曦暖金剧照** | **天空造物港与竖版 `1200x1600` 命定词灵塔罗收藏卡** |
| ![P键纯净电影壁纸模式直出的1920x1080暖金无HUD剧照](docs/media/tc-07-forge-poetry.jpg) | ![破晓圣殿造物港与1200x1600我的命定词灵塔罗收藏卡同框展示](docs/media/tc-08-forge-appliance.jpg) |

## 操作方式与 URL 直达参数

| 功能 | 操作方式 |
| :--- | :--- |
| 第 1 岛航行与线索词片选择 | `W` `A` `S` `D`、方向键、点击草地、左下虚拟摇杆，或点选词片胶囊 |
| 拖拽打出灵枢卡牌与 3D 翻牌透视 | 按住手牌沿金色贝塞尔弧线拖至飞船舱室或箱庭空间落点（或点击手牌）；对卡牌单击右键或点 `?` 3D 翻看背面三层解析 |
| 360 度镜头环绕与四时段天色切换 | 拖动画面旋转、滚轮或双指缩放、按 `V` 切换机位预设；点击顶栏天色胶囊切换 `晴昼 / 暮霞 / 星夜 / 雷雨` |
| 纯净电影壁纸摄影棚与命定塔罗卡 | 按快捷键 `P` 进入或退出无 HUD 壁纸取景模式；在造物港或取景栏点击 `命定塔罗收藏卡` 导出 `1200x1600` PNG |
| 八大航线海图与二级深潜抽屉 | 点击顶栏航线胶囊（`第1岛/8`）打开 `#voyageModal`；点击 `原理与自由实验` / `8D 矩阵与 PyTorch 代码` 打开 `#detailModal`（`ESC` 关闭） |
| URL 直达参数 | `?cinema=1`、`?skipCinema=1`、`?island=1..6`、`?act=1..3`、`?mode=clinic`、`?mode=forge`、`?tier=t1\|t2\|t3`、`?quality=low\|medium\|high`、`?codex=1`、`?lang=zh-CN\|en`、`#challenge=<编码>` |

## 本地构建与自动化验证套件

双击 [`game/index.html`](./game/index.html) 即可在任意支持 WebGL2 的浏览器中离线运行，或启动本地静态服务：

```bash
python3 -m http.server 8765 --directory game --bind 127.0.0.1
# 浏览器打开 http://127.0.0.1:8765/?lang=zh-CN
```

使用 Node.js 运行离线数学核单测、23 张灵枢卡牌单测、单文件打包门禁与 38 项断言的 WebGL2 端到端实机验收：

```bash
# 1. 运行离线 8D 确定性因果数学核单元测试
node tools/verify-kernel.mjs

# 2. 运行 23 张零假伤害灵枢卡、5 大巨兽盲测与 10 种塔罗人格单元测试
node tools/verify-cards.mjs

# 3. 打包单文件 game/index.html 并同步带 GitHub Pages 元数据的 docs/index.html
node tools/build.mjs --pages

# 4. 运行 38 项断言的无头 WebGL2 E2E 验收套件（11 镜大片、8 航线隔离、出牌重算、Boss 复活、3D 翻牌、P 键壁纸、塔罗导出、移动端零溢出）
node tools/verify-v6-e2e.mjs --out-dir /tmp/tokencraft-v6-qa
```

`tools/build.mjs` 在写出产物前自动执行合规门禁扫描（零外部脚本与运行时外链、零本机路径、零第三方禁用 IP 词、零 `U+2014` 破折号）。自动化测试接口 `window.__tcTest`（同 `window.__TC_QA__`）与 `window.__game` 详见 [`RUN.md`](./RUN.md)。

## 模型简化边界与开源协议

- 工业级大语言模型在数千维隐藏空间上并行运行数十层注意力网络；本作在浏览器内运行确定性的 8 维离线因果计算核，确保玩家每一次增减词片、拖拽灵枢卡补丁、调节 DPO $\beta$、改写私有 RAG 故障条款或切换稀疏 MoE 路由，都能在无网络环境下算出一致、可复验的数值结果。
- 本仓库源码与程序化 3D 素材采用 [MIT 协议](./LICENSE)。内置三方库 `Three.js r187` 采用 MIT 协议，详见 [`game/THIRD-PARTY-NOTICES.md`](./game/THIRD-PARTY-NOTICES.md)。

属于 **Arkhe 生态**：[ArkheCamp](https://github.com/jiangweiken22-cmd/arkhe-camp) · [ArkheOS](https://github.com/jiangweiken22-cmd/arkhe-os) · [ArkheCoplay](https://github.com/jiangweiken22-cmd/arkhe-coplay)
