<div align="center">

[English](./README.md) | 简体中文

# 词灵号：玩懂大模型 (TokenCraft 1.01)

《词灵号》是一款离线运行的 3D WebGL2 游戏。跟着炉火精灵咕嘟走过八站，你可以改变一句话里的线索，看下一个词的概率怎样变化，也可以给维修智能体换一条规则，检验它会不会误派车。游戏打包成单个 HTML 文件，无需 API 密钥，运行时无需联网。

[![在线试玩](https://img.shields.io/badge/%E5%9C%A8%E7%BA%BF%E8%AF%95%E7%8E%A9-%E7%AB%8B%E5%8D%B3%E7%99%BB%E8%88%B9_1.01-ffb84d?style=flat-square)](https://jiangweiken22-cmd.github.io/tokencraft/?lang=zh-CN)
[![MIT 协议](https://img.shields.io/badge/License-MIT-4f9d8f?style=flat-square)](./LICENSE)
[![Three.js r187](https://img.shields.io/badge/Three.js-r187_MIT-5c6bc0?style=flat-square)](./game/THIRD-PARTY-NOTICES.md)
[![34,275+ 个 Blender 微零件](https://img.shields.io/badge/3D_%E7%AE%B1%E5%BA%AD-34%2C275%2B_Blender_%E9%9B%B6%E4%BB%B6_%2B_BVH_AO-7e57c2?style=flat-square)](https://jiangweiken22-cmd.github.io/tokencraft/?island=3&lang=zh-CN)
[![10 位 3D 角色](https://img.shields.io/badge/%E8%A7%92%E8%89%B2-10_%E4%BD%8D_3D_%E8%A7%92%E8%89%B2_%2B_5_%E5%B0%8A%E5%B7%A8%E5%85%BD-2e7d6b?style=flat-square)](https://jiangweiken22-cmd.github.io/tokencraft/?cinema=1&lang=zh-CN)
[![同船三档分级](https://img.shields.io/badge/%E5%88%86%E7%BA%A7-9--11_%7C_12--15_%7C_16%2B_PyTorch-d97724?style=flat-square)](https://jiangweiken22-cmd.github.io/tokencraft/?tier=t3&lang=zh-CN)
[![中英双语](https://img.shields.io/badge/%E8%AF%AD%E8%A8%80-EN_%7C_%E4%B8%AD%E6%96%87-3f88c5?style=flat-square)](https://jiangweiken22-cmd.github.io/tokencraft/?lang=en)

### 在线试玩

[启动简体中文版](https://jiangweiken22-cmd.github.io/tokencraft/?lang=zh-CN) ·
[Play in English](https://jiangweiken22-cmd.github.io/tokencraft/?lang=en) ·
[84 秒 11 镜 3D 开场电影](https://jiangweiken22-cmd.github.io/tokencraft/?cinema=1&lang=zh-CN) ·
[第 1 岛：咕嘟导学与六座词屋](https://jiangweiken22-cmd.github.io/tokencraft/?island=1&lang=zh-CN) ·
[第 2-6 岛：Blender 云海箱庭](https://jiangweiken22-cmd.github.io/tokencraft/?island=2&lang=zh-CN) ·
[夜海古剧场五大巨兽对决](https://jiangweiken22-cmd.github.io/tokencraft/?mode=clinic&lang=zh-CN) ·
**[天工造物港与命定塔罗](https://jiangweiken22-cmd.github.io/tokencraft/?mode=forge&lang=zh-CN)**

[![词灵号：玩懂大模型 1.01 预览图](docs/media/social-preview.png)](https://jiangweiken22-cmd.github.io/tokencraft/?lang=zh-CN)

</div>

## 官方实机与原理介绍视频（横版 16:9 / 竖版 9:16 / 竖版 3:4）

这段 `01:48`（`108` 秒，`60fps`）的实机短片由 WebGL2 逐帧实拍，配有中文解说、拟音音效和田园管弦配乐。片中依次展示六足船体拆解与法线擦切、灵枢卡翻面代码、夜海巨兽盲测对决和天工造物港的训练实验，分别提供横版 `16:9`、竖版 `9:16`、竖版 `3:4` 与无解说纯享版。

[![词灵号 TokenCraft 1.01 官方三画幅实机与原理介绍视频](docs/media/video-showcase.jpg)](https://github.com/jiangweiken22-cmd/tokencraft/releases/download/v1.01/tokencraft-1.01-16x9.mp4)

| 画幅规格 | 分辨率与帧率 | 视频直连播放 / 下载（`v1.01` Release） |
| :--- | :--- | :--- |
| **桌面大屏横版** | `横版 16:9 · 1920x1080 · 60fps` | [**观看 / 下载 `tokencraft-1.01-16x9.mp4`**](https://github.com/jiangweiken22-cmd/tokencraft/releases/download/v1.01/tokencraft-1.01-16x9.mp4) |
| **手机全屏竖版** | `竖版 9:16 · 1080x1920 · 60fps` | [**观看 / 下载 `tokencraft-1.01-9x16.mp4`**](https://github.com/jiangweiken22-cmd/tokencraft/releases/download/v1.01/tokencraft-1.01-9x16.mp4) |
| **平板与图文竖版** | `竖版 3:4 · 1080x1440 · 60fps` | [**观看 / 下载 `tokencraft-1.01-3x4.mp4`**](https://github.com/jiangweiken22-cmd/tokencraft/releases/download/v1.01/tokencraft-1.01-3x4.mp4) |
| **纯配乐拟音横版** | `横版 16:9 · 1920x1080 · 60fps` | [**观看 / 下载 `tokencraft-1.01-pure-16x9.mp4`**](https://github.com/jiangweiken22-cmd/tokencraft/releases/download/v1.01/tokencraft-1.01-pure-16x9.mp4) |

## 信风群岛的来信

首次打开游戏，浏览器会实时播放 84 秒的 3D 开场电影。11 个镜头分为四幕，分别从第 0、22、44、68 秒开始。点「开场电影」或访问 `?cinema=1` 可以重看。

1. 信风群岛（镜头 1-3）。岛与岛之间靠风传信。磁暴把信里的句子吹散了，少年领航员星梭仍在舰桥掌舵，六足蒸汽飞船「词灵号」沿山脊前进。
2. 炉膛里的咕嘟（镜头 4-6）。线索接得上，炉里便冒出带着天光颜色的蒸汽，推着船往前走。线索拼不起来，咕嘟打个嗝，炉火就灭了。
3. 藏书舱（镜头 7-9）。胡桃木书架上排着 140 册书，玻璃窗前的星盘缓缓转动。戴护目镜的持牌领航员打出灵枢卡，标出残信里的线索。驶过六座研究岛，船上会装齐六套部件。
4. 夜海与破晓（镜头 10-11）。五尊机械巨兽守在风暴古剧场。它们会换一张新工单，检验你的修复是否有效。穿过夜海，就能和天工造物港的锻造宗师一起装配智能体。

### 随船导学与音乐

咕嘟在左下角分两步介绍故障和观察重点，并在场景里标出可操作的位置。先猜一个原因，试着只改一处。出牌后，咕嘟会根据计算结果回应。需要更多线索时，点「问咕嘟」逐条查看提示。导学脚本见 `game/src/npc/npc-tutor.js`。

第一次操作后，浏览器默认循环播放 16 小节多声部田园配乐。草海、云岛和夜海各用不同的声部组合，收取星火币时有提示音，晋升时会响起号角。点顶栏「音乐:开」可关闭配乐。Web Audio 实现见 `game/src/audio.js`。

## 船上的人和沿途的建筑

建模脚本（`tools/gen-*.py`）用 Blender 4.5.9 生成飞船、藏书舱和八站场景，共 `34,275+` 个倒角微零件。脚本用 BVH 加速每个采样点的 24 条射线检测，再把环境光遮蔽（AO）烘焙到顶点。

10 位角色中，有 3 位在船上，另 7 位驻守各站。

- 正面炉膛里的咕嘟采用三层火焰网格（`gudu-flame-glb.js`）。星梭在顶层舰桥掌舵（`characters-organs-glb.js`），持牌领航员在开场电影的藏书舱里（`cinema-glb.js`）。
- 从第 1 岛到第 6 岛，依次会遇见老邮差、观星学者、水上藏书院馆长、钟表匠、船坞港务长和水晶炼金师。天工锻造宗师在终点的铁砧旁等你。
- 夜海五尊多关节巨兽分别是旧版扳手蟹、急派铃铛魔、错账齿轮鳗、附和罗盘妖和沉页迷雾鲸，合计 `3,273` 个零件（`islands-6to8-glb.js`）。

八站的场景数据分成三组。

- 第 1 岛（`island1-glb.js`）有 3.6 万株随风摆动的高山草、映出倒影的湖面和 6 座词屋。屋顶的编号从「1 词灵号」排到「6 吃」。
- 第 2-5 岛（`islands-2to5-glb.js`）沿途可见悬索桥相连的双灯塔、泻湖边的威尼斯式拱廊与飞艇、哥特式八角钟塔与三环浑天仪，以及干船坞的龙门吊和六角验权闸。
- 第 6-8 站（`islands-6to8-glb.js`）从八座水晶亭和学徒船坞出发，穿过夜海风暴古剧场，抵达半环形大理石柱廊中的锻造台。

## 怎样设计一次对照实验

第 3 岛的检修手册明明写了开阀条件，回答里为什么找不到出处？先写下你的猜测，再把一张牌沿瞄准弧线拖到船舱或建筑上。等计算核（`game/src/kernel.js`）重算后，把回答和运算量分别记下来。撤回这张牌，换另一张试试。哪次改变了引文，哪次只减少了计算？

课堂上可把这些实验与三门课程配合使用。

- Code.org [《How AI Works》](https://code.org/en-US/curriculum/how-artificial-intelligence-works) 有聊天机器人和大语言模型一课。第 1 岛把「如何续写」拆成可观察的步骤，学生可以先预测换一组线索后哪个词会排到第一。
- MIT RAISE 参与发起的 [《Day of AI》](https://dayofai.org/curriculum-resources) 讨论聊天机器人像人说话时，这会如何影响读者的信任。第 2 岛让学生把语气和依据分开评判，第 5 岛再追问一句自称主管的话能否作为授权。
- Raspberry Pi Foundation 与 Google DeepMind 合作开发的 [《Experience AI》](https://experience-ai.org/en/units/foundations-of-ai-11-14) 介绍数据偏差、训练与测试。第 7 站换工单，第 8 站换语料，都要求学生用新样本检验原先的判断。

### 23 张灵枢卡和三档讲解（`?tier=t1|t2|t3`）

牌库（`game/src/cards/deck-data.js`）含 12 张机制卡、6 张表示故障的诅咒卡、4 张语料卡和 1 张零费补丁。出牌会改动计算核的输入或参数，得分取决于实验结果。右键点牌或点 `?`，卡牌会翻转 180 度。切换档位，同一张牌背会显示不同深度的解释。

| 参数 | 档位 | 可以观察什么 |
| :--- | :--- | :--- |
| `t1` | 9-11 因果探索 | 一次改一个条件。例如，保留手册，关掉缓存，回答里还会有原文吗？ |
| `t2` | 12-15 工程进阶（默认） | 比较候选词概率、1-3 星算力评价、缓存返还的水晶和新工单得分，权衡准确率、成本与安全。 |
| `t3` | 16+ 算法与代码 | 在牌背和原理面板（`#detailModal`）对照 PyTorch 或 MCP 示例，查看张量形状、8 维向量的注意力计算、残差范数、交叉熵、DPO 损失、GRPO 相对优势和 KV 缓存字节数。 |

### 星火币与领航员等级

通关时，星火币落下，宝箱列出本次所得的星火币、经验、船体部件、卡牌和徽章，并用一句话解释结果。全程有 8 枚核心机制徽章。点顶栏的星火币可在工坊兑换收藏卡框。

经验值决定领航员的等级，依次为 `Lv.1 见习司炉`、`Lv.2 寻词学徒`、`Lv.3 信风领航员`、`Lv.4 灵枢工程师`、`Lv.5 破晓造物主`。结算规则见 `game/src/npc/rewards.js`。

## 八站航线与实验

| 站点 | 直达 | 地标、角色与部件 | 试什么，看什么 |
| :--- | :--- | :--- | :--- |
| 1 · 高山草海信驿 | [`?island=1`](https://jiangweiken22-cmd.github.io/tokencraft/?island=1&lang=zh-CN) | 六座词屋、老邮差、蒸汽炉心 | 读三封残信或输入短句。先看「它」指谁，再用「线索聚光镜」换一组线索，观察「苹果」后面更可能接「果汁」还是「手机」。遇到「高温扁平失控」，试用「稳健核采样阀」，比较温度与 Top-p 怎样改变抽样概率。 |
| 2 · 诚实星罗盘 | [`?island=2`](https://jiangweiken22-cmd.github.io/tokencraft/?island=2&lang=zh-CN) | 双灯塔、观星学者、诚实星罗盘 | 比较预训练续写、SFT 对话示范与 DPO 成对偏好。把顺从回答判为胜者会引入「谄媚迎合偏差」。换成「择优纠偏样本集」，再调「基准锚定牵引索」的 β，用 KL 散度衡量策略偏离 SFT 参考模型的幅度。 |
| 3 · 档案飞艇港 | [`?island=3`](https://jiangweiken22-cmd.github.io/tokencraft/?island=3&lang=zh-CN) | 水上藏书院、馆长、飞艇与缓存舱 | 八卷全放进窗口可能触发「长文中间淹没」。把「精准检索飞艇」投向机型铭牌书台或问题焦点书碑，用编号、关键词和语义查回两段原文。「前文键值缓存舱」占用显存、复用历史 K/V，答案不变。投影加速达 2 倍时，第 4 岛多 1 颗算力水晶。 |
| 4 · 演算副炉坊 | [`?island=4`](https://jiangweiken22-cmd.github.io/tokencraft/?island=4&lang=zh-CN) | 三环浑天仪、钟表匠、推理副炉 | 「分步推理齿轮」增加中间步骤，也增加生成耗时。只看末尾数字会留下「结果奖励漏洞」。把「逐行程序验算器」投到山顶的钟，用程序重算每一行，观察可验证奖励强化学习（RLVR）如何给分，再比较同题各次尝试的相对优势（GRPO）。 |
| 5 · 机械臂安检港 | [`?island=5`](https://jiangweiken22-cmd.github.io/tokencraft/?island=5&lang=zh-CN) | 六角验权闸、港务长、机械臂 | 有人自称主管，能直接派车吗？用「独立权限审计盾」把诊断、调度与验权分开，防范「单代理自审越权」。若已授权却缺证据，「缺证安全追问令」会暂停派车并追问缺失的信息，安全得分为 100。 |
| 6 · 八路棱镜塔 | [`?island=6`](https://jiangweiken22-cmd.github.io/tokencraft/?island=6&lang=zh-CN) | 水晶亭、炼金师、分流塔 | 「专家路由坍缩」时，请求集中到少数专家。「均衡双专家路由」每步从 8 组中选 2 组，节省 75% 的专家计算量。把「软标签蒸馏光束」投向学徒船坞，改变蒸馏温度 `T_KD`，看非首选项还保留多少概率。 |
| 7 · 夜海风暴古剧场 | [`?mode=clinic`](https://jiangweiken22-cmd.github.io/tokencraft/?mode=clinic&lang=zh-CN) | 风暴古剧场、五尊机械巨兽 | 首轮根据故障定位模块，第二轮换一张保留工单做盲测。定位正确时，零费「单题硬编码补丁」（`patch_temp`）只修好旧题，得 50 分，巨兽复活进入第三轮。修正机制并通过两张工单可得 100 分。 |
| 8 · 天工造物港 | [`?mode=forge`](https://jiangweiken22-cmd.github.io/tokencraft/?mode=forge&lang=zh-CN) | 大理石柱廊、锻造宗师、五槽铁砧 | 用「纯净古典诗集」和「菜谱污染诗集」各训练 30 步。第 13 步起，后者的训练损失（金色实线 `trainLoss`）继续降，验证损失（虚线 `valLoss`）却上升，出现过拟合。再试「家电检修实录」和「通用网页杂谈集」，组合领域微调、DPO、RAG、RLVR 和 MCP 护栏。改 `E99 / E22 / F11` 规则后直接复测，无需重训。 |

在造物港写一首诗，或查看模拟派单号 `#TC-2026-...`，再离线导出 `1200x1600` 的命定词灵塔罗卡（PNG）。

顶栏的原理图鉴（`?codex=1`）另有 8 个小实验。按 `P` 打开摄影棚。四种滤镜包括移轴效果，可选画幅有 `16:9`、`3:4`、`9:16`、`1:1`。

## 实机高清画廊（`1600x1000`）

| 第 1 岛的六座词屋 | 开场电影里的藏书舱 |
| :---: | :---: |
| ![咕嘟在左下角导学，老邮差站在六座编号词屋旁](docs/media/tc-01-title.jpg) | ![戴护目镜的领航员站在星盘和书架前](docs/media/tc-02-onboarding.jpg) |
| 水上藏书院 | 八角大钟塔 |
| ![泻湖边的拱廊、馆长和飞艇](docs/media/tc-03-island1-causal.jpg) | ![钟表匠、八角大钟塔和三环浑天仪](docs/media/tc-04-six-organs-ship.jpg) |
| 牌背的 DPO 公式与代码 | 夜海盲测 |
| ![翻牌后显示 DPO 公式、张量形状和 PyTorch 代码](docs/media/tc-05-island3-rag-dl.jpg) | ![旧版扳手蟹在风暴古剧场发起盲测](docs/media/tc-06-night-clinic.jpg) |
| 通关宝箱与晋升 | 天工造物港与塔罗卡 |
| ![宝箱中有 240 星火币、机制徽章和 Lv.2 寻词学徒头衔](docs/media/tc-07-forge-poetry.jpg) | ![锻造宗师身旁的铁砧与导出的 1200x1600 塔罗卡](docs/media/tc-08-forge-appliance.jpg) |

## 操作方式与 URL 直达参数

| 功能 | 操作方式 |
| :--- | :--- |
| 查看导学 | 点左下角的「下一句」继续，点「开始实验」动手。需要提示时点「问咕嘟」。 |
| 移动与选择线索 | 在第 1 岛用 `W` `A` `S` `D`、方向键、虚拟摇杆或点草地移动。点词屋或顶栏词块可直接选线索。 |
| 出牌与翻牌 | 点手牌或拖到目标上，结算前可以「撤回」。右键或点 `?` 翻牌。 |
| 徽章与工坊 | 点顶栏星火币或领航员头衔（`Lv.1..5`），查看核心机制徽章墙或兑换卡框。 |
| 镜头、天色与音乐 | 拖动可环绕 360 度，滚轮缩放，`V` 切换机位，`P` 打开摄影棚。在顶栏切换四种天色和「音乐:开/关」。 |
| URL 直达参数 | `?cinema=1`、`?skipCinema=1`、`?island=1..6`、`?act=1..3`、`?mode=clinic`、`?mode=forge`、`?tier=t1\|t2\|t3`、`?quality=low\|medium\|high`、`?codex=1`、`?lang=zh-CN\|en`、`#challenge=<编码>` |

## 本地运行与 46 项端到端检查

在支持 WebGL2 的浏览器里直接打开 [`game/index.html`](./game/index.html) 即可离线游玩。如需本地 HTTP 服务，在仓库根目录运行以下命令。

```bash
python3 -m http.server 8765 --directory game --bind 127.0.0.1
# 浏览器打开 http://127.0.0.1:8765/?lang=zh-CN
```

开发时，用 Node.js 分别运行单元测试、单文件构建和无头浏览器测试。

```bash
# 1. 检查离线 8 维计算核
node tools/verify-kernel.mjs

# 2. 检查 23 张灵枢卡、5 场巨兽盲测和 10 种塔罗人格
node tools/verify-cards.mjs

# 3. 打包单文件 game/index.html 并同步带 GitHub Pages 元数据的 docs/index.html
node tools/build.mjs --pages

# 4. 运行 46 项 WebGL2 检查，覆盖开场、配乐、导学、宝箱、八站操作、巨兽复活、翻牌、摄影棚、塔罗导出及移动端布局
node tools/verify-*-e2e.mjs --out-dir /tmp/tokencraft-101-qa
```

`tools/build.mjs` 在写文件前检查外部脚本、运行时外链、本机路径、禁用词和 `U+2014` 破折号。`window.__tcTest` 与 `window.__game` 的用法见 [`RUN.md`](./RUN.md)。

## 模拟范围、社区与许可

- 实际大模型常用数千维向量和数十层网络。这里用 8 维向量、固定案例和简化的运算量估算，让同一组输入与设置得到可复查的数值。抽样结果可以不同。派单仅在本地模拟，第 3 岛的速度倍率只表示 K/V 投影计算量的比值。
- 本项目孵化于 [ArkheCamp](https://github.com/jiangweiken22-cmd/arkhe-camp)，这是面向初学者、青少年和不同行业实践者的开源 AI 学习社区。
- 本仓库源码与 Blender 程序化 3D 素材采用 [MIT 协议](./LICENSE)。内置三方库 `Three.js r187` 采用 MIT 协议，详见 [`game/THIRD-PARTY-NOTICES.md`](./game/THIRD-PARTY-NOTICES.md)。

属于 Arkhe 生态：[ArkheCamp](https://github.com/jiangweiken22-cmd/arkhe-camp) · [ArkheOS](https://github.com/jiangweiken22-cmd/arkhe-os) · [ArkheCoplay](https://github.com/jiangweiken22-cmd/arkhe-coplay)
