<div align="center">

[English](./README.md) | 简体中文

# 词灵号：玩懂大模型 (TokenCraft)

一款用 3D 蒸汽巡回飞船拆解现代大语言模型与智能体工程原理的浏览器互动游戏与真因果实验台。打包为单个离线 HTML 文件，无需 API 密钥，运行时零外部网络请求。

[![在线试玩](https://img.shields.io/badge/%E5%9C%A8%E7%BA%BF%E8%AF%95%E7%8E%A9-%E7%AB%8B%E5%8D%B3%E7%99%BB%E8%88%B9-ffb84d?style=flat-square)](https://jiangweiken22-cmd.github.io/tokencraft/?lang=zh-CN)
[![MIT 协议](https://img.shields.io/badge/License-MIT-4f9d8f?style=flat-square)](./LICENSE)
[![Three.js r187](https://img.shields.io/badge/Three.js-r187_MIT-5c6bc0?style=flat-square)](./game/THIRD-PARTY-NOTICES.md)
[![6 座研究岛 + 五大 Boss 战 + 造物台](https://img.shields.io/badge/%E8%88%AA%E7%BA%BF-6_%E5%B2%9B_%2B_5_Boss_%2B_%E9%80%A0%E7%89%A9-7e57c2?style=flat-square)](https://jiangweiken22-cmd.github.io/tokencraft/?island=1&lang=zh-CN)
[![同船三档分级](https://img.shields.io/badge/%E5%88%86%E7%BA%A7-9--11_%7C_12--15_%7C_16%2B_PyTorch-d97724?style=flat-square)](https://jiangweiken22-cmd.github.io/tokencraft/?tier=t3&lang=zh-CN)
[![中英双语](https://img.shields.io/badge/%E8%AF%AD%E8%A8%80-EN_%7C_%E4%B8%AD%E6%96%87-3f88c5?style=flat-square)](https://jiangweiken22-cmd.github.io/tokencraft/?lang=en)

### 在线直达（免安装，打开即玩）

**[启动简体中文版](https://jiangweiken22-cmd.github.io/tokencraft/?lang=zh-CN)** ·
**[Play in English](https://jiangweiken22-cmd.github.io/tokencraft/?lang=en)** ·
**[32 秒四幕 3D 开场电影](https://jiangweiken22-cmd.github.io/tokencraft/?cinema=1&lang=zh-CN)** ·
**[第 1 岛：概率续写港](https://jiangweiken22-cmd.github.io/tokencraft/?island=1&lang=zh-CN)** ·
**[第 2-6 岛：现代器官改装](https://jiangweiken22-cmd.github.io/tokencraft/?island=2&lang=zh-CN)** ·
**[夜班五大失控 Boss 战](https://jiangweiken22-cmd.github.io/tokencraft/?mode=clinic&lang=zh-CN)** ·
**[5 槽词灵造物台](https://jiangweiken22-cmd.github.io/tokencraft/?mode=forge&lang=zh-CN)**

[![词灵号：玩懂大模型 预览图](docs/media/social-preview.png)](https://jiangweiken22-cmd.github.io/tokencraft/?lang=zh-CN)

</div>

## 世界观、四幕 3D 开场电影与极简二级分层界面

一场强磁暴切断了群岛之间的电报信网，居民手里只剩下写了一半的残信。你驾驶蒸汽轨道飞船 **《词灵号》**（TokenCraft）沿轨收信。首次打开页面（或随时点击「开场电影」及访问 `?cinema=1`），会实时上演一段 **32 秒 2.35:1 宽银幕四幕 3D 开场动画**：

1. **第一幕 · 由来**：闪电劈断山谷电报木塔，漫天残信碎片飞散；裸蒸汽形态的《词灵号》鸣笛踏轨破雾驶出，将词片吸入温暖炉心逐字续写。
2. **第二幕 · 六岛进化**：云破天开，镜头做 360 度环绕拉升，船身依次生长展开五大现代大模型机械器官（双针偏好罗盘、透明 KV 水箱与档案飞艇、慢思考螺旋副炉、双联百工机械臂、8 瓣彩虹分流灯塔与伴飞徒弟艇）。
3. **第三幕 · Boss 决战**：暗紫风暴中升起巨大的 3D 失控故障 Boss 漩涡，劈出赤红幻觉闪电；船首六边形验权护盾张开格挡，档案飞艇与分流灯塔合力射出金色真理光柱将 Boss 击碎。
4. **第四幕 · 亲手造物**：晨曦极光与飘舞诗笺花瓣环绕全副武装的飞船巡航山谷，丝滑落位至极简首页构图。

为了把 **70% 以上的画面留给 3D 飞船、风车山谷与夜空 Boss 对决**，v5.0 采用了清晰的两级界面分层：

- **极简减字一级 HUD（屏上文字精简 65% 以上）**：首屏海报卡、第 1 岛续写台与底部 `#cabinDock` 只保留核心交互胶囊、滑杆、可视化进度条、双线 Loss 迷你折线图与单行结果徽章。
- **按需展开的二级深潜抽屉**：点击海图按钮弹出 `#voyageModal`（八大航线与操作速查）；点击 `原理与自由实验`、`为什么？看原理解析`、`8D 矩阵与 PyTorch 代码` 或 `编辑 3 条私有故障规则` 弹出 `#detailModal`，完整查看通俗因果解析、自定义短句与消融开关、`8D` 数值矩阵、PyTorch/vLLM/RLVR/MCP 核心代码及实时回写生效的私有 RAG 故障规则表。

全部 3D 船体与 Boss 实体、手绘材质贴图、对象池化 3D 冲击波光环、折线闪电、诗笺花瓣粒子、零漂移镜头微震、8 维确定性因果计算核与多情绪立体声 Web Audio 程序化配乐音效，均基于内置 Three.js r187 在本地浏览器 60 FPS 离线生成，自适应桌面与手机视口（`375x667`、`390x844`、`844x390`）。

## 同船三档分级透视

可在首页单行档位条、顶栏档位胶囊或通过 `?tier=t1|t2|t3` 随时切换同一艘船的学习深度：

| 档位 | 适用人群 | 一级甲板与二级深潜抽屉变化 |
| :--- | :--- | :--- |
| **`t1` · 9-11 启蒙** | 小学高年级与初学者 | 一级画面零公式干扰，聚焦「拨动开关 -> 抬头看 3D 飞船真命中或真翻车」，随时点开二级「原理解析」查看故事化线索拆解。 |
| **`t2` · 12-15 透视** | 初高中生与科普玩家（默认） | 显示注意力权重比例、奖励最少充分线索的 **算力预算 1-3 星评价徽章**，支持一键生成 `#challenge=` 谜题分享链接。 |
| **`t3` · 16+ 深度** | 大学生、工程师与成人学习者 | 一级界面额外并列显示 **`8D 矩阵与 PyTorch 代码`** 专属深潜入口，一键在二级抽屉中展开 `8D` 数值注意力矩阵、残差范数、Loss / DPO Margin / GRPO 优势 / KV 字节账单与 **PyTorch / vLLM / RLVR / MCP** 最小参考代码，彻底告别代码块遮挡 3D 船体。 |

## 6 座研究岛、夜班五大失控 Boss 战与 5 槽造物台

| 航线站点 | 直达参数 | 3D 船体器官 / 对决实体 | 真因果交互实验 |
| :--- | :--- | :--- | :--- |
| **第 1 岛 · 概率续写港** | [`?island=1`](https://jiangweiken22-cmd.github.io/tokencraft/?island=1&lang=zh-CN) | 基础蒸汽炉心（Transformer） | 含 3 个递进残信委托，二级实验舱收纳 **自输任意短句** 与门牌乱序、因果遮罩、残差主梁开关。零糊锅拦截：勾选水果词「红苹果 + 很甜」升空会亲眼看到云海最大星环变为 **`果汁 76%`**，穿过后拼出「咬一口红苹果很甜，拿起苹果新 **果汁**」并给出因果回放。 |
| **第 2 岛 · 礼仪与偏好罗盘** | [`?island=2`](https://jiangweiken22-cmd.github.io/tokencraft/?island=2&lang=zh-CN) | 船首双指针偏好校准罗盘 | 拖动 KL 惩罚系数 $\beta$，混入或剔除迎合脏样本，实时驱动 3D 罗盘双针偏转与警示灯；在二级抽屉并排对比 `裸底座 / SFT / DPO` 完整回复。 |
| **第 3 岛 · 记忆水箱与档案飞艇** | [`?island=3`](https://jiangweiken22-cmd.github.io/tokencraft/?island=3&lang=zh-CN) | 侧舷透明 KV 水箱 + 档案飞艇 | 开关 `KV Cache` 对比解码提速倍数；对比「8 卷档案全塞满上下文（触发中间遗忘区与水箱过载）」与「飞艇 Top-k 精准检索（RAG）」；拔掉手册实测无引用幻觉风险。 |
| **第 4 岛 · 慢思考回环副炉** | [`?island=4`](https://jiangweiken22-cmd.github.io/tokencraft/?island=4&lang=zh-CN) | 船尾铜管螺旋回环副炉 | 调节测试时慢思考步数（`0..6` 步），开关 `RLVR` 可验证奖励，注入「过程瞎编但蒙对答案」的作弊样本，开启步骤一致性核验器现场拦截奖励黑客。 |
| **第 5 岛 · 百工机械臂与验权锁** | [`?island=5`](https://jiangweiken22-cmd.github.io/tokencraft/?island=5&lang=zh-CN) | 船底双联机械臂 + 六边形护盾 | 对比 `单 Agent 自审` 与 `诊断 + 调度 + 独立验权三分离`；在现场故障证据缺失时触发船首护盾与 **主动拒派追问 100 分满分护栏**。 |
| **第 6 岛 · 群星分流塔与徒弟艇** | [`?island=6`](https://jiangweiken22-cmd.github.io/tokencraft/?island=6&lang=zh-CN) | 塔顶 8 瓣棱镜灯塔 + 徒弟小艇 | 拨动 `Top-k (1/2/4/8)` 专家激活数，关闭负载均衡观察流量挤爆单瓣的路由坍缩，调节蒸馏温度 $T_{\text{KD}}$ 训练伴飞微缩徒弟艇。 |
| **终章 A · 夜班五大失控 Boss 战** | [`?mode=clinic`](https://jiangweiken22-cmd.github.io/tokencraft/?mode=clinic&lang=zh-CN) | 5 头夜空 3D 失控 Boss + 6 大器官 | 迎战悬浮在船首夜空的 *旧规幻觉怪、盲目派车怪、直觉算错怪、顺杆马屁怪、长文失忆怪*。严格执行 **先押注病根器官 -> 再选单点修复 -> 自动跑第 2 张未见样本交叉复验**；押错或修复失败会遭到 Boss 故障闪电反击，真根因修复（或满分拒派护盾格挡）则射出真理光束将 3D Boss 轰然击破。 |
| **终章 B · 5 槽词灵造物台** | [`?mode=forge`](https://jiangweiken22-cmd.github.io/tokencraft/?mode=forge&lang=zh-CN) | 按 5 槽配方动态生长器官 | 混搭 5 大核心插槽，点击 **30 步微调** 绘制实时 `trainLoss / valLoss` 曲线并聆听分段渐进音效；点开二级抽屉编辑 `E99` / `E22` / `F11` 3 条私有 RAG 故障规则并实时回写生效；实测古风作诗（绽放诗笺花瓣）或安全签发 `#TC-2026-...` 虚拟上门工单（盖章冲击波），支持导出 `#challenge=` 分享链接。 |

顶栏与海图弹窗内同时保留 **8 站基础原理图鉴**（`?codex=1`），供随时动手拆解切词、余弦相似度、位置门牌、自注意力、因果遮罩、残差保留率、Top-p 核采样与自回归接龙。

## 实机画面画廊

| 首屏：极简电影海报构图与三档胶囊 | 四幕 3D 开场电影与巡回补信序章 |
| :---: | :---: |
| ![词灵号极简首屏三档胶囊与山谷飞船全景](docs/media/tc-01-title.jpg) | ![词灵号开场电影与磁暴断信续写原理](docs/media/tc-02-onboarding.jpg) |
| **第 1 岛：真因果推理与 3 星省算力徽章** | **全进化 3D 船体：6 大现代大模型机械器官** |
| ![第1岛真假苹果消歧与省算力3星评价](docs/media/tc-03-island1-causal.jpg) | ![装齐双针罗盘、KV水箱、档案飞艇、慢思考螺旋副炉、MCP双机械臂与8瓣分流灯塔的词灵号](docs/media/tc-04-six-organs-ship.jpg) |
| **第 3 岛（`16+` 档）：KV/RAG 与二级矩阵代码抽屉** | **终章 A：夜班五大失控 Boss 战（3D 对决与交叉复验）** |
| ![第3岛KV水箱档案飞艇与16+深度学习抽屉](docs/media/tc-05-island3-rag-dl.jpg) | ![夜班五大失控Boss战根因诊断与交叉复验](docs/media/tc-06-night-clinic.jpg) |
| **终章 B：30 步微调曲线与古风作诗花瓣特效** | **终章 B：二级私有 RAG 规则编辑与验权派单** |
| ![词灵造物台30步Loss微调与作诗机测试](docs/media/tc-07-forge-poetry.jpg) | ![词灵造物台私有RAG规则编辑与验权上门派单Agent](docs/media/tc-08-forge-appliance.jpg) |

## 操作方式与 URL 直达参数

| 功能 | 操作方式 |
| :--- | :--- |
| 第 1 岛移动与词片调配 | `W` `A` `S` `D`、方向键、点击草地、手机左下虚拟摇杆，或直接点左侧词片胶囊 |
| 360 度观察 3D《词灵号》（全航线通用） | 按住画面空白处拖动旋转、滚轮或双指缩放、按 `V` 键切换跟随 / 俯瞰 / 近景机位 |
| 收集 / 进炉提炼 / 提炼升空 | `空格`、`E`、`F` 或左侧「提炼升空」按钮 |
| 打开八大航线海图 / 二级深潜抽屉 | 点击顶栏航线胶囊（`第1岛/8 ▾`）或界面上的 `原理与自由实验` / `8D 矩阵与 PyTorch 代码` 按钮（`ESC` 关闭） |
| 折叠底部船舱实验甲板 | 点击 `#cabinDock` 右上角「收起 ▾」即可折叠为单行底条欣赏全屏飞船与夜空 Boss |
| URL 直达参数 | `?cinema=1`、`?skipCinema=1`、`?island=1..6`、`?act=1..3`、`?mode=clinic`、`?mode=forge`、`?tier=t1\|t2\|t3`、`?codex=1`、`?lang=zh-CN\|en`、`#challenge=<编码>` |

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

`tools/build.mjs` 在写出文件前自动执行门禁扫描（零外部脚本与运行时外链、零本机路径、零第三方 IP 词、零破折号）。自动化测试接口 `window.__game`（`startCinema`、`skipCinema`、`jumpCinemaAct`、`getCinemaState`、`openVoyageMap`、`openDetailModal`、`setTier`、`goToIsland`、`openClinic`、`openForge`、`getSnapshot`）详见 [`RUN.md`](./RUN.md)。

## 模型简化边界与开源协议

- 工业级大模型在数千维向量空间上并行运行数十层与数十个注意力头；本作在浏览器内运行确定性的 8 维离线因果计算核，使玩家每一次增减词片、拉动炉温、调整 DPO $\beta$、改写 RAG 故障条款或切换 MoE 路由都能在无网络环境下算出一致、可复验的数值响应。
- 本仓库源码与程序化素材采用 [MIT 协议](./LICENSE)。内置三方库 `Three.js r187` 采用 MIT 协议，详见 [`game/THIRD-PARTY-NOTICES.md`](./game/THIRD-PARTY-NOTICES.md)。

属于 **Arkhe 生态**：[ArkheCamp](https://github.com/jiangweiken22-cmd/arkhe-camp) · [ArkheOS](https://github.com/jiangweiken22-cmd/arkhe-os) · [ArkheCoplay](https://github.com/jiangweiken22-cmd/arkhe-coplay)
