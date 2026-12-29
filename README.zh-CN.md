<div align="center">

[English](./README.md) | 简体中文

# 词灵号：玩懂大模型 (TokenCraft 1.01)

《词灵号》是一款在浏览器内运行的 3D WebGL2 互动学习游戏，无需配置 API 密钥。你可以跟随少年领航员星梭和炉膛火灵咕嘟走完 12 章有声角色闯关航线（共 48 场交互关卡，约 1 至 2 小时），亲手操作 6 大类 3D 机关掌握从分词、注意力、预训练到对齐、推理、工具安全与蒸馏量化的全部大模型基础模块，并在毕业工坊训练出专属迷你大模型；也可以随时切换到八站灵枢卡自由实验台做对照实验。

[![在线试玩](https://img.shields.io/badge/%E5%9C%A8%E7%BA%BF%E8%AF%95%E7%8E%A9-%E7%AB%8B%E5%8D%B3%E7%99%BB%E8%88%B9_1.01-ffb84d?style=flat-square)](https://jiangweiken22-cmd.github.io/tokencraft/?lang=zh-CN)
[![MIT 协议](https://img.shields.io/badge/License-MIT-4f9d8f?style=flat-square)](./LICENSE)
[![Three.js r187](https://img.shields.io/badge/Three.js-r187_%2B_Meshopt_MIT-5c6bc0?style=flat-square)](./game/THIRD-PARTY-NOTICES.md)
[![12 章 48 关有声航线](https://img.shields.io/badge/%E4%B8%BB%E7%BA%BF%E8%88%AA%E7%BA%BF-12_%E7%AB%A0_48_%E5%85%B3_%2B_%E6%A8%A1%E5%9E%8B%E5%B7%A5%E5%9D%8A-e07a2f?style=flat-square)](https://jiangweiken22-cmd.github.io/tokencraft/?campaign=1&lang=zh-CN)
[![142 套开源 3D 模型](https://img.shields.io/badge/3D_%E4%B8%96%E7%95%8C-142_%E5%A5%97%E5%BC%80%E6%BA%90%E6%A8%A1%E5%9E%8B_%2B_34%2C275%2B_%E9%83%A8%E4%BB%B6-7e57c2?style=flat-square)](https://jiangweiken22-cmd.github.io/tokencraft/?campaign=2&lang=zh-CN)
[![30 位角色与 168 条语音](https://img.shields.io/badge/%E7%BE%A4%E5%83%8F%E4%B8%8E%E9%85%8D%E9%9F%B3-30_%E4%BD%8D%E8%A7%92%E8%89%B2_%2B_168_%E6%9D%A1%E8%AF%AD%E9%9F%B3-2e7d6b?style=flat-square)](https://jiangweiken22-cmd.github.io/tokencraft/?campaign=3&lang=zh-CN)
[![同船三档分级](https://img.shields.io/badge/%E5%88%86%E7%BA%A7-9--11_%7C_12--15_%7C_16%2B_PyTorch-d97724?style=flat-square)](https://jiangweiken22-cmd.github.io/tokencraft/?tier=t3&lang=zh-CN)
[![中英双语](https://img.shields.io/badge/%E8%AF%AD%E8%A8%80-EN_%7C_%E4%B8%AD%E6%96%87-3f88c5?style=flat-square)](https://jiangweiken22-cmd.github.io/tokencraft/?lang=en)

### 在线试玩

[启动简体中文版](https://jiangweiken22-cmd.github.io/tokencraft/?lang=zh-CN) ·
[Play in English](https://jiangweiken22-cmd.github.io/tokencraft/?lang=en) ·
[12 章有声角色闯关航线](https://jiangweiken22-cmd.github.io/tokencraft/?campaign=1&lang=zh-CN) ·
**[毕业专属迷你大模型玩具工坊](https://jiangweiken22-cmd.github.io/tokencraft/?studio=1&lang=zh-CN)** ·
[84 秒 11 镜 3D 开场电影](https://jiangweiken22-cmd.github.io/tokencraft/?cinema=1&lang=zh-CN) ·
[八站灵枢卡自由实验台](https://jiangweiken22-cmd.github.io/tokencraft/?campaign=0&lang=zh-CN) ·
[夜海五兽盲测剧场](https://jiangweiken22-cmd.github.io/tokencraft/?mode=clinic&lang=zh-CN) ·
[天工造物港与命定塔罗](https://jiangweiken22-cmd.github.io/tokencraft/?mode=forge&lang=zh-CN)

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

## 12 章有声角色闯关航线（48 场交互关卡）

首次打开游戏会实时播放 84 秒、11 镜头的四幕 3D 开场电影（`?cinema=1` 可重看）。从封面登船后默认进入 12 章主线航线，全程约 1 至 2 小时，涵盖 36 个递进式 3D 机关子关与 12 场三波次 Boss 实战考核（合计 48 场交互关卡）。

每一章均按五拍剧场推进：

1. **导师讲原理与 3D 教具演示**：驻岛导师登台，配合可点按的 3D 教具（如可切开数 `r` 的 3D 草莓印章、向量星盘、旋转词车等）演示本章机制。
2. **同伴交代操作要领**：星梭、咕嘟或动物伙伴（小猫头鹰咔哒、小海獭团团、小猎犬嗅嗅、红狐狸阿狸）提示本关观察指标与操作键位。
3. **6 大类 3D 交互机关闯关**：每章连续完成 3 个难度递进的 3D 机关子关，涵盖词块冲压与激光切词台、三维向量弹弓与多头探照棱镜、皇家旋转词车与自回归浮岛接力炮、损失山谷四轮铁轨矿车与采样调温台及偏好天平、双钩检索飞艇与推理齿轮桥及木马 X 光海关安检门、八塔水晶弹珠路由台与蒸馏工坊。
4. **导师结合实测指标复盘**：根据刚才三关记录的槽位占用、召回率、算力消耗或安全拦截结果逐项复盘得失。
5. **守关 3D Boss 三波变体考核**：每章末尾由专属 3D Boss 发起三波变体故障问答，检验学习者能否把刚练过的原理迁移到新情境。

| 章节与直达 | 核心大模型教学模块 | 驻岛导师与同伴 | 3D 交互机关与守关 Boss |
| :--- | :--- | :--- | :--- |
| 第 1 章 · 碎词铁匠铺<br>[`?campaign=1`](https://jiangweiken22-cmd.github.io/tokencraft/?campaign=1&lang=zh-CN) | 分词、词表编号与 BPE 子词高频合并（含 `strawberry` 拆词计数） | 铜砧师傅 · 咕嘟 | 3D 草莓切块教具、活字传送带与切词激光台 · **吞字红小鬼** |
| 第 2 章 · 精灵观星林<br>[`?campaign=2`](https://jiangweiken22-cmd.github.io/tokencraft/?campaign=2&lang=zh-CN) | 词向量空间、余弦相似度与语义方向加减 | 露希娅 · 星梭 | 三维星盘语义弹弓与三磁环机关 · **混义小丑** |
| 第 3 章 · 双王礼仪宫<br>[`?campaign=3`](https://jiangweiken22-cmd.github.io/tokencraft/?campaign=3&lang=zh-CN) | RoPE 旋转位置编码与下三角因果掩码 | 奥托国王 · 咔哒 | 三节皇家旋转位置词车与防偷看铁闸 · **颠倒发条机甲** |
| 第 4 章 · 森语三塔湾<br>[`?campaign=4`](https://jiangweiken22-cmd.github.io/tokencraft/?campaign=4&lang=zh-CN) | Q/K/V 多头自注意力分工与根号维度缩放 | 希尔 · 星梭 | 三色多头探照灯联防阵 · **散光独眼怪** |
| 第 5 章 · 深岩叠层炉<br>[`?campaign=5`](https://jiangweiken22-cmd.github.io/tokencraft/?campaign=5&lang=zh-CN) | 残差直通高速路、层归一化（RMSNorm）与前馈网络（FFN） | 磐石七号 · 咕嘟 | 四层残差蒸汽升降塔 · **断流冰巨像** |
| 第 6 章 · 炼丹矿脉谷<br>[`?campaign=6`](https://jiangweiken22-cmd.github.io/tokencraft/?campaign=6&lang=zh-CN) | 自监督预训练损失梯度下降、脏数据清洗与规模定律 | 岩胡子老爹 · 嗅嗅 | 洗矿拍板与损失山谷四轮铁轨矿车 · **脏矿囤积魔** |
| 第 7 章 · 云海调酒馆<br>[`?campaign=7`](https://jiangweiken22-cmd.github.io/tokencraft/?campaign=7&lang=zh-CN) | Logits、Softmax、温度 T、Top-P 核采样与自回归生成 | 玻啵婆婆 · 咕嘟 | 采样调温药锅与五连发自回归浮岛接力炮 · **高烧复读鹦鹉** |
| 第 8 章 · 海獭飞艇港<br>[`?campaign=8`](https://jiangweiken22-cmd.github.io/tokencraft/?campaign=8&lang=zh-CN) | 上下文窗口、KV 缓存复用、中间遗忘与混合检索增强（RAG） | 墨爪馆长 · 团团 | 语义裁刀与双钩迷雾打捞艇 · **深海迷雾海怪** |
| 第 9 章 · 铁面谏议庭<br>[`?campaign=9`](https://jiangweiken22-cmd.github.io/tokencraft/?campaign=9&lang=zh-CN) | 指令微调（SFT）、偏好对齐（DPO）反迎合与 KL 约束 | 瑟琳王后 · 阿狸 | 指令模具与偏好拔河天平 · **溜须暗夜爵士** |
| 第 10 章 · 哥特钟塔巅<br>[`?campaign=10`](https://jiangweiken22-cmd.github.io/tokencraft/?campaign=10&lang=zh-CN) | 思维链（CoT）、回溯剪枝与可验证奖励（RLVR / GRPO）逐行验算 | 格物大师 · 星梭 | 深渊推理齿轮桥与验算铁锤 · **蒙题骷髅巫妖** |
| 第 11 章 · 黑曜海关闸<br>[`?campaign=11`](https://jiangweiken22-cmd.github.io/tokencraft/?campaign=11&lang=zh-CN) | 工具调用（MCP）参数校验、最小权限与提示词注入防御 | 云帆公 · 团团 | 木马紫光 X 光海关安检门与权限锁闸 · **特洛伊木马号** |
| 第 12 章 · 破晓天工港<br>[`?campaign=12`](https://jiangweiken22-cmd.github.io/tokencraft/?campaign=12&lang=zh-CN) | 稀疏专家混合（MoE）、知识蒸馏、INT4 离群值量化与毕业工坊 | 星枢与星衡 · 星梭 | 八塔水晶弹珠路由台与小词灵蒸馏工坊 · **死记硬背过拟合飞龙** |

### 毕业工坊：专属迷你大模型玩具工坊（`?studio=1`）

完成第 12 章或点击顶栏「模型工坊」（也可直接访问 [`?studio=1`](https://jiangweiken22-cmd.github.io/tokencraft/?studio=1&lang=zh-CN)），即可打开专属迷你大模型玩具工坊：

- 自由勾选山水诗集、航海规章、童话故事、铁匠修船语录或填入自定义私房语料，组合模型层数与专家路由（单专家 `Top-1` 或双专家 `Top-2`）、采样温度 `T` 及 MCP 三岗安全验权护栏。
- 点火运行 30 步训练，实时观察实线训练损失（`trainLoss`）与虚线验证损失（`valLoss`）双线收敛，或复现语料失衡时的过拟合分叉。
- 在现场试聊测试台发送问题，同步透视分词切块、自注意力权重连线与本轮唤醒的 MoE 专家比重，并可离线铸造 `1200x1600` 纪念塔罗卡（PNG）。

## 30 位角色群像、142 套开源 3D 模型、情感配音与零频闪渲染

- **30 位多族裔角色群像与 142 套宽松协议 3D 模型**：包含重新精雕的 23 骨骼舰桥少年领航员 `星梭`、炉膛火灵 `咕嘟`、精灵学者、矮人铁匠与矿工、3.8 头身 `奥托国王` 与 `瑟琳王后`、猫头鹰/小狐狸/水獭/橘猫/猎犬同伴、12 尊守关 3D Boss，以及草原白羊、飞鸟与中世纪港口村落。场景与角色由 `34,275+` 个 Blender 4.5.9 烘焙部件（24 射线 BVH 顶点环境光遮蔽）与 5 组 Meshopt 压缩 `.glb` 资产包（共 `142` 套 `CC0-1.0`、`MIT` 与 `CC-BY-3.0` 模型，详见 [`game/THIRD-PARTY-NOTICES.md`](./game/THIRD-PARTY-NOTICES.md)）组成。
- **168 条角色情感语音与 16 小节田园配乐**：12 章主线配齐 `168` 条中文角色语音（总长 `17分32秒`），按 `12Hz` 振幅包络驱动角色实时张嘴口型同步。首次交互后默认循环播放 16 小节多声部 Web Audio 田园管弦配乐，草海、云港与夜海切换不同声部，顶栏可随时开关音乐或语音。
- **稳定零频闪 WebGL2 渲染管线**：采用单次线性 HDR 色调映射、三维纹素对齐方向光阴影、柔和四象限水彩滤波与 60Hz 视距分级骨骼动作调度器，在静态驻留与环绕运镜下保持草海、镜像湖面、阴影与浮动标签稳定无闪烁。

## 实机高清画廊（`1600x1000`）

| 少年星梭、炉膛咕嘟与第 1 岛迎宾村落 | 第 1 章第 1 拍：矮人导师与 3D 草莓分词教具 |
| :---: | :---: |
| ![舰桥少年星梭、炉膛火灵咕嘟、六足蒸汽船与高山草海矮人精灵狐狸白羊村落](docs/media/tc-01-title.jpg) | ![矮人导师铜砧师傅有声剧场与滚出三颗 r 珠子的 3D 草莓切块教具](docs/media/tc-02-onboarding.jpg) |
| 第 2 章：精灵双导师与 3D 词向量弹弓 | 第 3 章：奥托国王、瑟琳王后与皇家旋转词车 |
| ![精灵双导师驻守观星林舞台，操作三维词向量弹弓与三磁环机关](docs/media/tc-03-island1-causal.jpg) | ![3.8 头身奥托国王与瑟琳王后配合三节皇家旋转位置词车演示 RoPE 语序](docs/media/tc-04-six-organs-ship.jpg) |
| 第 6 章：矿工矮人、猎犬与损失山谷铁轨矿车 | 第 11 章：木马 X 光海关安检门与权限锁闸 |
| ![矿工矮人与猎犬嗅嗅在损失山谷操控四轮铁轨矿车沿梯度滑向谷底](docs/media/tc-05-island3-rag-dl.jpg) | ![紫光安检镜扫描货箱拦截隐藏提示词木马并核验 MCP 参数与权限档位](docs/media/tc-06-night-clinic.jpg) |
| 第 12 章：3D 死记硬背过拟合飞龙 Boss 擂台 | 毕业工坊：专属迷你大模型双线损失与试聊透视 |
| ![终章真 3D 死记硬背过拟合飞龙登台发起稀疏 Top-2 门控与负载均衡实战考核](docs/media/tc-07-forge-poetry.jpg) | ![迷你大模型玩具工坊展示语料混搭、30 步双线损失曲线与分词注意力专家路由透视](docs/media/tc-08-forge-appliance.jpg) |

## 八站灵枢卡自由实验台与课堂对照实验（`?campaign=0`）

除 12 章闯关航线外，游戏完整保留八站灵枢卡自由实验台（访问 [`?campaign=0`](https://jiangweiken22-cmd.github.io/tokencraft/?campaign=0&lang=zh-CN)、`?legacy=1` 或直接指定 `?island=1..6`、`?mode=clinic`、`?mode=forge`）。你可以用 23 张灵枢卡（12 张机制卡、6 张故障诅咒卡、4 张语料卡和 1 张零费单题补丁）每次改动离线 8 维计算核（`game/src/kernel.js`）的一项输入或参数，对比候选词概率、算力消耗和模拟派单结果。

右键点牌或点 `?` 可将卡牌翻转 180 度，按受众切换三档讲解深度（`?tier=t1|t2|t3`）：

| 参数 | 档位 | 可以观察什么 |
| :--- | :--- | :--- |
| `t1` | 9-11 因果探索 | 一次改一个条件。例如保留检修手册、关掉缓存，观察回答里是否仍有原文出处。 |
| `t2` | 12-15 工程进阶（默认） | 比较候选词概率、1-3 星算力评价、KV 缓存返还的水晶与新工单盲测得分，权衡准确率、成本与安全。 |
| `t3` | 16+ 算法与代码 | 在牌背和原理面板对照 PyTorch 或 MCP 示例，查看张量形状、8 维注意力权重、残差范数、交叉熵、DPO 损失、GRPO 相对优势和 KV 缓存字节数。 |

课堂教学可与三套公开课程配合使用：

- Code.org [《How AI Works》](https://code.org/en-US/curriculum/how-artificial-intelligence-works) 讲解聊天机器人与大语言模型续写原理，可配合第 1 章与第 1 岛让学生预测更换上下文线索后榜首候选词的变化。
- MIT RAISE 参与发起的 [《Day of AI》](https://dayofai.org/curriculum-resources) 探讨拟人化语气对信任的影响，可配合第 9 章与第 11 章区分礼貌附和与事实依据、口头自称主管与独立工具验权。
- Raspberry Pi Foundation 与 Google DeepMind 合作开发的 [《Experience AI》](https://experience-ai.org/en/units/foundations-of-ai-11-14) 讲解数据偏差与泛化测试，可配合夜海新工单盲测（`?mode=clinic`）与 30 步训练/验证双线曲线检验过拟合。

| 自由实验台站点 | 直达参数 | 实验观察重点 |
| :--- | :--- | :--- |
| 1 · 高山草海信驿 | [`?island=1`](https://jiangweiken22-cmd.github.io/tokencraft/?island=1&lang=zh-CN) | 用「线索聚光镜」观察代词回指与「苹果」多义词消歧，用「稳健核采样阀」对比温度与 Top-p 抽样。 |
| 2 · 诚实星罗盘 | [`?island=2`](https://jiangweiken22-cmd.github.io/tokencraft/?island=2&lang=zh-CN) | 对比基座续写、SFT 与 DPO，用「择优纠偏样本集」与「基准锚定牵引索」调节 KL 系数抑制迎合偏差。 |
| 3 · 档案飞艇港 | [`?island=3`](https://jiangweiken22-cmd.github.io/tokencraft/?island=3&lang=zh-CN) | 用「精准检索飞艇」查回两段原文化解长文中间淹没，用「前文键值缓存舱」复用 K/V 并获得跨岛算力水晶返还。 |
| 4 · 演算副炉坊 | [`?island=4`](https://jiangweiken22-cmd.github.io/tokencraft/?island=4&lang=zh-CN) | 叠加「分步推理齿轮」并在山顶洪钟启用「逐行程序验算器」（RLVR），拦截只看末尾数字的蒙分推导。 |
| 5 · 机械臂安检港 | [`?island=5`](https://jiangweiken22-cmd.github.io/tokencraft/?island=5&lang=zh-CN) | 组合「独立权限审计盾」与「缺证安全追问令」，把诊断、调度与验权拆开，缺证时暂停派车并追问。 |
| 6 · 八路棱镜塔 | [`?island=6`](https://jiangweiken22-cmd.github.io/tokencraft/?island=6&lang=zh-CN) | 用「均衡双专家路由」从 8 组专家中每步激活 2 组节省 75% 专家层算力，用「软标签蒸馏光束」调节蒸馏温度 `T_KD`。 |
| 7 · 夜海风暴古剧场 | [`?mode=clinic`](https://jiangweiken22-cmd.github.io/tokencraft/?mode=clinic&lang=zh-CN) | 迎战五尊多关节巨兽的新工单盲测：零费「单题硬编码补丁」仅得 50 分并触发巨兽第 3 回合复活，根因修复得 100 分。 |
| 8 · 天工造物港 | [`?mode=forge`](https://jiangweiken22-cmd.github.io/tokencraft/?mode=forge&lang=zh-CN) | 在五槽铁砧对比纯净诗集与菜谱污染诗集 30 步损失曲线，编辑 `E99 / E22 / F11` 私有规则免重训复测并导出塔罗卡。 |

## 操作方式与 URL 直达参数

| 功能 | 操作方式 |
| :--- | :--- |
| 12 章航线与模型工坊 | 点顶栏「12章航线」随时打开十二章航图跳选章节；点「模型工坊」打开毕业迷你大模型玩具工坊。 |
| 剧场与 3D 机关操作 | 按画面提示点击 3D 教具，使用 `A` `D`、`W` `S`、数字键 `1-3`、`Space`、`R` 或触屏按钮操作每章 3D 机关。 |
| 自由实验台与翻牌 | 在八站实验台点手牌或拖向 3D 目标，结算前可「撤回」；右键或点 `?` 将卡牌翻转 180 度查看公式与代码。 |
| 星火币、头衔与摄影棚 | 通关宝箱结算星火币、8 枚机制徽章与 `Lv.1` 至 `Lv.5` 领航员头衔；按 `V` 切机位，按 `P` 打开四画幅四滤镜摄影棚。 |
| URL 直达参数 | `?campaign=1..12`（或 `?chapter=ch01..ch12`）、`?studio=1`、`?campaign=0`（或 `?legacy=1`）、`?cinema=1`、`?skipCinema=1`、`?island=1..6`、`?act=1..3`、`?mode=clinic`、`?mode=forge`、`?tier=t1\|t2\|t3`、`?quality=low\|medium\|high`、`?codex=1`、`?lang=zh-CN\|en`、`#challenge=<编码>` |

## 在线、本地 HTTP 与离线单文件运行及自动化检查

- **加载完整外部 3D 模型包与角色语音包（推荐）**：部署 `docs/`（如 GitHub Pages），或在仓库根目录启动本地 HTTP 服务后用浏览器访问，游戏会自动按需加载 `assets/models/*.glb`（142 套模型）与 `assets/voices/zh-CN/*.mp3`（168 条角色语音）：

```bash
python3 -m http.server 8765 --directory game --bind 127.0.0.1
# 浏览器打开 http://127.0.0.1:8765/?lang=zh-CN
```

- **单文件 `file://` 离线降级畅玩**：在支持 WebGL2 的浏览器中直接双击打开 [`game/index.html`](./game/index.html)，无需联网或本地服务器；当浏览器限制 `file://` 读取外部包时，引擎会自动无错降级为内置程序化几何与 Web Audio 合成音效，全部 12 章闯关、模型工坊与八站实验均可完整游玩。

开发构建与自动化门禁检查命令：

```bash
# 1. 离线 8 维计算核与 23 张灵枢卡牌单元测试
node tools/verify-kernel.mjs
node tools/verify-cards.mjs

# 2. 打包单文件 game/index.html 并同步 docs/index.html 与 docs/assets/**（内置静态合规门禁）
node tools/build.mjs --pages

# 3. 17 项零频闪像素稳定性、142 套模型清单、168 条语音包络与 12 章全战役检查（加 --dry-check 跑无浏览器静态门禁）
node tools/verify-flicker-and-campaign.mjs --dry-check
node tools/verify-flicker-and-campaign.mjs --out-dir /tmp/tokencraft-101-qa

# 4. 46 项 WebGL2 回归端到端检查（覆盖开场电影、配乐、八站实验、巨兽复活、翻牌、摄影棚、塔罗导出与移动端布局）
node tools/verify-*-e2e.mjs --out-dir /tmp/tokencraft-101-qa
```

自动化测试接口 `window.__tcTest`、`window.__tcTest.campaign` 与 `window.__game` 的完整说明见 [`RUN.md`](./RUN.md)。

## 模拟范围、社区与许可

- 实际生产环境的大模型通常包含数千维向量和数十层网络。本项目在浏览器内使用确定性计算核、精选语料与简化的运算量估算，使同一组输入与参数能够稳定复现结果，方便课堂演示与对照观察。工具调用与派单均为本地沙盒模拟。
- 本项目孵化于 [ArkheCamp](https://github.com/jiangweiken22-cmd/arkhe-camp)，这是面向初学者、跨行业创业者、青少年和成人实践者的开源 AI 学习社区。
- 本仓库源码与原创 Blender 程序化 3D 资产采用 [MIT 协议](./LICENSE)。内置运行时库（`Three.js r187`、`meshoptimizer`）与外部 `.glb` 开源模型包分别遵循 `MIT`、`CC0-1.0` 与 `CC-BY-3.0` 宽松协议，完整署名清单见 [`game/THIRD-PARTY-NOTICES.md`](./game/THIRD-PARTY-NOTICES.md)。

属于 Arkhe 生态：[ArkheCamp](https://github.com/jiangweiken22-cmd/arkhe-camp) · [ArkheOS](https://github.com/jiangweiken22-cmd/arkhe-os) · [ArkheCoplay](https://github.com/jiangweiken22-cmd/arkhe-coplay)
