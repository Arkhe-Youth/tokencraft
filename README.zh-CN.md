<div align="center">

[English](./README.md) | 简体中文

# 词灵号：玩懂大模型 (TokenCraft)

一款用 3D 蒸汽巡回船拆解现代大语言模型与智能体工程原理的浏览器互动游戏与真因果实验台。打包为单个离线 HTML 文件，无需 API 密钥，运行时零外部网络请求。

[![在线试玩](https://img.shields.io/badge/%E5%9C%A8%E7%BA%BF%E8%AF%95%E7%8E%A9-%E7%AB%8B%E5%8D%B3%E7%99%BB%E8%88%B9-ffb84d?style=flat-square)](https://jiangweiken22-cmd.github.io/tokencraft/?lang=zh-CN)
[![MIT 协议](https://img.shields.io/badge/License-MIT-4f9d8f?style=flat-square)](./LICENSE)
[![Three.js r187](https://img.shields.io/badge/Three.js-r187_MIT-5c6bc0?style=flat-square)](./game/THIRD-PARTY-NOTICES.md)
[![6 座研究岛 + 急诊台 + 造物台](https://img.shields.io/badge/%E8%88%AA%E7%BA%BF-6_%E5%B2%9B_%2B_%E6%80%A5%E8%AF%8A_%2B_%E9%80%A0%E7%89%A9-7e57c2?style=flat-square)](https://jiangweiken22-cmd.github.io/tokencraft/?island=1&lang=zh-CN)
[![同船三档分级](https://img.shields.io/badge/%E5%88%86%E7%BA%A7-9--11_%7C_12--15_%7C_16%2B_PyTorch-d97724?style=flat-square)](https://jiangweiken22-cmd.github.io/tokencraft/?tier=t3&lang=zh-CN)
[![中英双语](https://img.shields.io/badge/%E8%AF%AD%E8%A8%80-EN_%7C_%E4%B8%AD%E6%96%87-3f88c5?style=flat-square)](https://jiangweiken22-cmd.github.io/tokencraft/?lang=en)

### 在线直达（免安装，打开即玩）

**[启动简体中文版](https://jiangweiken22-cmd.github.io/tokencraft/?lang=zh-CN)** ·
**[Play in English](https://jiangweiken22-cmd.github.io/tokencraft/?lang=en)** ·
**[第 1 岛：概率续写港](https://jiangweiken22-cmd.github.io/tokencraft/?island=1&lang=zh-CN)** ·
**[第 2-6 岛：现代器官改装](https://jiangweiken22-cmd.github.io/tokencraft/?island=2&lang=zh-CN)** ·
**[夜班盲盒急诊台](https://jiangweiken22-cmd.github.io/tokencraft/?mode=clinic&lang=zh-CN)** ·
**[5 槽词灵造物台](https://jiangweiken22-cmd.github.io/tokencraft/?mode=forge&lang=zh-CN)**

[![词灵号：玩懂大模型 预览图](docs/media/social-preview.png)](https://jiangweiken22-cmd.github.io/tokencraft/?lang=zh-CN)

</div>

## 世界观与核心机制

一场强磁暴切断了群岛之间的电报信网，各岛居民手里只剩下写了一半的残信。你驾驶蒸汽轨道巡回船 **《词灵号》**（TokenCraft）沿轨收信。船舱里没有死背整本回信的词典，只能先把半截残信切成带数字编号的词片（Token），在多层工坊里让词片回头检索前文线索、经加工炉独立提纯，并在贯通船体的残差主梁（`+x`）上添一笔新刻痕；随后借蒸汽余热升上云海强风选词轮，按温度缩放后的概率抽出一枚新词片落回信尾，再往前开一步继续续写。

刚出港的裸船只会顺嘴接话，遇到多义词或高温动荡极易翻车。你将停靠 6 座研究岛，亲手为 3D 船身加装五大现代大模型机械器官：船首双指针偏好校准罗盘、侧舷透明刻度 KV 记忆水箱与牵引档案飞艇、船尾螺旋慢思考回环副炉、船底双联百工机械臂与六边形验权护盾，以及塔顶 8 瓣群星分流灯塔与伴飞微缩徒弟艇。

全部 3D 船体与机械器官几何体、手绘水彩草甸与黄铜木纹贴图、赛璐璐光影、粒子系统、8 维确定性因果计算核与 Web Audio 合成音效均由本地 JavaScript 基于内置 Three.js r187 实时生成。手机竖屏（`375x667`、`390x844`）与横屏（`844x390`）自动切换紧凑单行顶栏、左手虚拟摇杆与可一键折叠为 `40px` 底条的船舱实验甲板，保证中央 3D 视野通透，支持随时 360 度旋转观察船体器官运转。

## 同船三档分级透视

可在首页卡片、顶栏档位胶囊或通过 `?tier=t1|t2|t3` 随时切换同一艘船的透视深度：

| 档位 | 适用人群 | 船舱交互与透视内容 |
| :--- | :--- | :--- |
| **`t1` · 9-11 岁 少年领航员** | 小学高年级与初学者 | 隐藏公式与矩阵，围绕「先猜飞船会怎么表现 -> 动手拨开关 -> 抬头看飞船真命中或爆笑真翻车」展开破案引导。 |
| **`t2` · 12-15 岁 机制透视员** | 初高中生与科普玩家（默认） | 显示注意力权重百分比、奖励最少充分线索的 **算力预算 1-3 星评价条**，并支持一键生成 `#challenge=` 谜题链接考朋友。 |
| **`t3` · 16+ 与成人 深度学习** | 大学生、工程师与成人学习者 | 自动展开深度学习透视抽屉，实时渲染 `8D` 数值注意力矩阵、残差范数、交叉熵 Loss / DPO Margin / GRPO 组优势 / KV 字节账单，以及 **PyTorch / vLLM / RLVR / MCP** 最小核心代码切片。 |

## 6 座研究岛与双终章实验台

| 航线站点 | 直达参数 | 3D 船体生长器官 | 真因果交互实验 |
| :--- | :--- | :--- | :--- |
| **第 1 岛 · 概率续写港** | [`?island=1`](https://jiangweiken22-cmd.github.io/tokencraft/?island=1&lang=zh-CN) | 基础蒸汽炉心（Transformer） | 含 3 个递进残信委托并支持 **玩家自输任意短句** 切词上场。彻底取消选错词拦截：在真假苹果委托中若勾选水果词「红苹果 + 很甜」，照常进炉升空后会亲眼看到云海最大星环变成 **`果汁 76%`**，穿过后拼出「咬一口红苹果很甜，拿起苹果新 **果汁**」并给出残差偏移因果回放。 |
| **第 2 岛 · 礼仪与偏好罗盘** | [`?island=2`](https://jiangweiken22-cmd.github.io/tokencraft/?island=2&lang=zh-CN) | 船首双指针偏好校准罗盘 | 切换含错误前提的居民诱导来信，拖动 KL 惩罚系数 $\beta$，勾选或剔除「迎合马屁脏样本」，并排对比 `裸底座 / SFT / DPO` 回复与顺杆讨好率，实时驱动 3D 罗盘双针偏转与琥珀警示灯。 |
| **第 3 岛 · 记忆水箱与档案飞艇** | [`?island=3`](https://jiangweiken22-cmd.github.io/tokencraft/?island=3&lang=zh-CN) | 侧舷透明 KV 水箱 + 档案飞艇 | 开关 `KV Cache` 对比解码计算步数与提速倍数；对比「8 卷档案硬塞满上下文（触发中间遗忘区与水箱过载红光）」与「飞艇 Top-k 精准检索（RAG）」；拔掉检修手册测试无引用瞎编风险。 |
| **第 4 岛 · 慢思考回环副炉** | [`?island=4`](https://jiangweiken22-cmd.github.io/tokencraft/?island=4&lang=zh-CN) | 船尾铜管螺旋回环副炉 | 调节测试时思考步数（`0..6` 步），开关 `RLVR` 可验证奖励，注入「过程胡扯但蒙对末位答案」的作弊样本，开启步骤一致性核验器现场抓获奖励黑客。 |
| **第 5 岛 · 百工机械臂与验权锁** | [`?island=5`](https://jiangweiken22-cmd.github.io/tokencraft/?island=5&lang=zh-CN) | 船底双联机械臂 + 六边形护盾 | 对比 `单 Agent 自写自审` 与 `诊断 + 调度 + 独立验权三分离`；测试断开 MCP 工具总线、撤回上门派单权限，以及在 **现场证据不足时主动拒派单并追问拿 100 分满分**。 |
| **第 6 岛 · 群星分流塔与徒弟艇** | [`?island=6`](https://jiangweiken22-cmd.github.io/tokencraft/?island=6&lang=zh-CN) | 塔顶 8 瓣棱镜灯塔 + 徒弟小艇 | 拨动 `Top-k (1/2/4/8)` 专家激活数，关闭负载均衡观察流量挤爆单瓣的路由坍缩，调节蒸馏温度 $T_{\text{KD}}$ 让伴飞微缩徒弟艇拟合主船软分布并获得推理提速。 |
| **终章 A · 夜班盲盒急诊台** | [`?mode=clinic`](https://jiangweiken22-cmd.github.io/tokencraft/?mode=clinic&lang=zh-CN) | 全船 6 大器官待命排障 | 5 张无提示盲盒故障工单，强制执行 **先押注病根舱室 -> 再选单点修复 -> 自动跑第 2 张未见样本交叉复验**，严格区分真定位根因与表面蒙对修复。 |
| **终章 B · 5 槽词灵造物台** | [`?mode=forge`](https://jiangweiken22-cmd.github.io/tokencraft/?mode=forge&lang=zh-CN) | 按 5 槽配方动态伸缩器官 | 一键套用预设配方（古风作诗机 / 混入菜谱的串味诗机 / 无护栏瞎派单客服 / 工业级家电排障派单 Agent）或自由混搭 5 槽；点击 **跑 30 步微调训练** 绘制实时 `trainLoss / valLoss` 曲线；直接打字修改 `E04` / `E99` 等自定义 RAG 故障手册条款，发送刁难问题查验引用原句、慢思考链、MCP 轨迹与虚拟服务单号，并生成 `#challenge=` 分享链接。 |

顶栏同时保留 **8 站基础原理图鉴**（`?codex=1`），供随时拆解切词、余弦相似度、位置门牌、自注意力、因果遮罩、残差保留率、Top-p 核采样与自回归接龙。

## 实机画面画廊

| 首屏：同船三档分级与 8 大航线入口 | 3 页手绘巡回补信原理绘本 |
| :---: | :---: |
| ![词灵号首屏同船三档分级与8大航线](docs/media/tc-01-title.jpg) | ![3页磁暴断信与词灵号续写原理开场](docs/media/tc-02-onboarding.jpg) |
| **第 1 岛：零糊锅真因果推理与 3 星算力评价** | **全进化 3D 船体：6 大现代大模型机械器官** |
| ![第1岛真假苹果消歧与省算力3星评价](docs/media/tc-03-island1-causal.jpg) | ![装齐双针罗盘、KV水箱、档案飞艇、慢思考螺旋副炉、MCP双机械臂与8瓣分流灯塔的词灵号](docs/media/tc-04-six-organs-ship.jpg) |
| **第 3 岛（`16+` 档）：KV/RAG 与矩阵代码透视** | **终章 A：夜班盲盒急诊台（押病根与交叉复验）** |
| ![第3岛KV水箱档案飞艇与16+深度学习面板](docs/media/tc-05-island3-rag-dl.jpg) | ![夜班盲盒急诊台无提示故障排障](docs/media/tc-06-night-clinic.jpg) |
| **终章 B：30 步微调曲线与古风作诗机跨界实测** | **终章 B：可改写 RAG 故障条款与带锁 MCP 派单** |
| ![词灵造物台30步Loss微调与作诗机跨界测试](docs/media/tc-07-forge-poetry.jpg) | ![词灵造物台自定义RAG规则与验权上门派单Agent](docs/media/tc-08-forge-appliance.jpg) |

## 操作方式与 URL 直达参数

| 功能 | 操作方式 |
| :--- | :--- |
| 第 1 岛移动与词片调配 | `W` `A` `S` `D`、方向键、点击草地、手机左下虚拟摇杆，或直接点左侧面板快捷词片签 |
| 360 度观察 3D《词灵号》（全岛通用） | 按住画面空白处拖动旋转、滚轮或双指缩放、按 `V` 键切换跟随 / 俯瞰 / 近景机位 |
| 收集 / 进炉提炼 / 一键提炼升空 | `空格`、`E`、`F` 或左侧「一键提炼升空」按钮 |
| 清空词片线索 / 云海回起点 | `R` 或「清空线索 (R)」按钮 |
| 折叠底部船舱实验甲板 | 点击 `#cabinDock` 右上角「收起甲板」即可折叠为单行底条欣赏全屏飞船 |
| URL 直达参数 | `?island=1..6`、`?act=1..3`、`?mode=clinic`、`?mode=forge`、`?tier=t1\|t2\|t3`、`?codex=1`、`?lang=zh-CN\|en`、`#challenge=<编码>` |

## 本地构建与离线验证

直接离线运行：

- 双击 [`game/index.html`](./game/index.html) 即可在 Chrome、Edge 或 Safari 中离线运行，或启动本地静态服务：

```bash
python3 -m http.server 8765 --directory game --bind 127.0.0.1
# 浏览器打开 http://127.0.0.1:8765/?lang=zh-CN
```

从源码重新校验与打包（需 Node.js）：

```bash
# 运行离线确定性数学核单元测试
node tools/verify-kernel.mjs

# 打包单文件离线版 game/index.html 并执行合规门禁检查
node tools/build.mjs

# 同步生成带 GitHub Pages 元数据的 docs/index.html
node tools/build.mjs --pages
```

`tools/build.mjs` 在写出文件前自动执行门禁扫描（零外部脚本与运行时外链、零本机路径、零第三方 IP 词、零破折号）。自动化调试接口 `window.__game`（`setTier`、`goToIsland`、`openClinic`、`openForge`、`getSnapshot`）详见 [`RUN.md`](./RUN.md)。

## 模型简化边界与开源协议

- 工业级大模型在数千维向量空间上并行运行数十层与数十个注意力头；本作在浏览器内运行确定性的 8 维离线因果计算核，使玩家每一次增减词片、拉动炉温、调整 DPO $\beta$、改写 RAG 故障条款或切换 MoE 路由都能在无网络环境下算出一致、可复验的数值响应。
- 本仓库源码与程序化素材采用 [MIT 协议](./LICENSE)。内置三方库 `Three.js r187` 采用 MIT 协议，详见 [`game/THIRD-PARTY-NOTICES.md`](./game/THIRD-PARTY-NOTICES.md)。

属于 **Arkhe 生态**：[ArkheCamp](https://github.com/jiangweiken22-cmd/arkhe-camp) · [ArkheOS](https://github.com/jiangweiken22-cmd/arkhe-os) · [ArkheCoplay](https://github.com/jiangweiken22-cmd/arkhe-coplay)
