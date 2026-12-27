<div align="center">

[English](./README.md) | 简体中文

# 星火字堡：移动炉心城堡

一款用于学习大语言模型与 Transformer 推理原理的 3D 浏览器互动游戏与 8 站实验室。打包为单个离线 HTML 文件，无需 API 密钥，运行时零外部网络请求。

[![在线试玩](https://img.shields.io/badge/%E5%9C%A8%E7%BA%BF%E8%AF%95%E7%8E%A9-%E7%AB%8B%E5%8D%B3%E4%BD%93%E9%AA%8C-ffb84d?style=flat-square)](https://jiangweiken22-cmd.github.io/spark-hearth/?lang=zh-CN)
[![MIT 协议](https://img.shields.io/badge/License-MIT-4f9d8f?style=flat-square)](./LICENSE)
[![Three.js r187](https://img.shields.io/badge/Three.js-r187_MIT-5c6bc0?style=flat-square)](./game/THIRD-PARTY-NOTICES.md)
[![3 幕关卡 + 8 站实验](https://img.shields.io/badge/%E5%86%85%E5%AE%B9-3_%E5%B9%95_%2B_8_%E7%AB%99%E5%AE%9E%E9%AA%8C-7e57c2?style=flat-square)](https://jiangweiken22-cmd.github.io/spark-hearth/?codex=1&lang=zh-CN)
[![中英双语](https://img.shields.io/badge/%E8%AF%AD%E8%A8%80-EN_%7C_%E4%B8%AD%E6%96%87-3f88c5?style=flat-square)](https://jiangweiken22-cmd.github.io/spark-hearth/?lang=en)
[![离线单文件 HTML](https://img.shields.io/badge/%E8%BF%90%E8%A1%8C-%E9%9B%B6%E8%81%94%E7%BD%91%E7%A6%BB%E7%BA%BF_HTML-2e7d6b?style=flat-square)](./game/index.html)

### 在线试玩（免安装，打开浏览器即玩）

**[启动简体中文版](https://jiangweiken22-cmd.github.io/spark-hearth/?lang=zh-CN)** ·
**[Launch in English](https://jiangweiken22-cmd.github.io/spark-hearth/?lang=en)** ·
**[第 1 幕](https://jiangweiken22-cmd.github.io/spark-hearth/?chapter=1&lang=zh-CN)** ·
**[第 2 幕](https://jiangweiken22-cmd.github.io/spark-hearth/?chapter=2&lang=zh-CN)** ·
**[第 3 幕](https://jiangweiken22-cmd.github.io/spark-hearth/?chapter=3&lang=zh-CN)** ·
**[8 站原理图鉴](https://jiangweiken22-cmd.github.io/spark-hearth/?codex=1&lang=zh-CN)**

[![星火字堡：移动炉心城堡 预览图](docs/media/social-preview.png)](https://jiangweiken22-cmd.github.io/spark-hearth/?lang=zh-CN)

</div>

## 玩法说明

玩家在阳光明媚的手绘高山草地上驾驶一座会行走的 3D 炉心城堡，草地周围排列着 6 座带门牌号的童话字堡。首次打开游戏会自动呈现 **3 页插画式故事导览**，用直观图示先讲清「大模型猜下一字」与城堡 4 个零件的对应关系，随后在地面点亮流动金色箭头一步步引导上手：顺着香味火苗吃进对味字堡，回中央锅炉房加工盖楼并捡起星火；集满 3 层后展翼飞上云海，拨动炉温旋钮穿过最亮星环。

全部 3D 模型、手绘灰泥/瓦片/木纹/铆钉黄铜与水彩草地贴图、四阶赛璐璐光影、粒子效果与 Web Audio 音效均由本地 JavaScript 与内置 Three.js r187 实时生成。手机竖屏（`375×667`、`390×844`）与横屏（`844×390`）自动切换为单行顶栏、可折叠单行任务条、`☰` 抽屉菜单、左手 360° 虚拟摇杆与紧凑单行炉温条，保证 65% 以上画面视野通透无遮挡。游玩中可随时切换中英文（`EN` / `中文`）或开启 **进阶标签**（`Pro Terms`），在 3D 场景与面板同步展示 `Q·K^T`、`W2·GELU(W1·x)`、`Softmax(z / T)` 等公式。

## 3 幕闯关与对应原理

| 章节 | 直达链接 | 句子与目标词 | 对应原理 |
| :--- | :--- | :--- | :--- |
| **第 1 幕：饥饿的城堡**（The Hungry Castle） | [`?chapter=1`](https://jiangweiken22-cmd.github.io/spark-hearth/?chapter=1&lang=zh-CN) | 「城堡饿了，它想吃 -> **星火**」 | 开场切词卡片与词元 ID、词向量、位置编码门牌号（1 到 6）、自注意力香味光带、锅炉房 FFN 单煮、残差钢梁、3 层楼堆叠与云海 Softmax 星环。 |
| **第 2 幕：真假苹果大迷案**（The Two-Apples Mystery） | [`?chapter=2`](https://jiangweiken22-cmd.github.io/spark-hearth/?chapter=2&lang=zh-CN) | 「咬一口红苹果很甜，再打开苹果去拍照 -> **手机**」 | 一词多义消歧（区分水果「红苹果」与电子设备「苹果手机」）、误食水果陷阱的糊锅诊断、字堡后方发光的 3D 因果遮罩未来迷雾墙，以及一键拆除门牌号的位置编码实验开关。 |
| **第 3 幕：失控的炉温与接力长句**（Runaway Furnace & Word Relay） | [`?chapter=3`](https://jiangweiken22-cmd.github.io/spark-hearth/?chapter=3&lang=zh-CN) | 「宇航员登上月球，抬头看见闪亮 -> **地球**」 | 云海起飞默认处于 `T=1.8` 过热态；操作右侧实时炉温旋钮（`T=0.1` 到 `1.8`，真实计算 `Softmax(z/T)`），亲手触发并排除「披萨 / 鲸鱼」AI 幻觉，终章体验自回归逐词接力。 |

## 8 站交互原理图鉴

可在顶部工具栏随时打开图鉴，或通过 [`?codex=1`](https://jiangweiken22-cmd.github.io/spark-hearth/?codex=1&lang=zh-CN) 直达。每一站都包含城堡类比、技术公式与可在浏览器内直接操作的交互实验；完成任意操作即点亮对应小炉匠徽章，8 枚徽章与通关记录均保存在本地 `localStorage`。

| 站点 | 概念 | 浏览器内交互实验 |
| :--- | :--- | :--- |
| **1** | **切词（Tokenization）** | 输入任意中英文文本，实时观察子词切分结果、词元编号与中英文块数统计。 |
| **2** | **词向量（Embeddings）** | 点击二维语义地图上的 8 个概念节点，按真实余弦相似度高亮最近的 2 个语义邻居。 |
| **3** | **位置编码（Positional Encoding）** | 一键开关门牌号，直观对比「小狗追城堡」与「城堡追小狗」在无序词袋下发生语义撞车。 |
| **4** | **自注意力（Self-Attention）** | 点击 5 词苹果例句中的任意词作为查询 `Q`，观察总和严格等于 100% 的注意力权重条。 |
| **5** | **因果遮罩（Causal Mask）** | 拖动 1 到 6 的步进滑杆，查看当前位置之后的未来词元如何被 `-∞` 遮罩锁定。 |
| **6** | **FFN 与残差 `+x`** | 调节 1 到 12 层堆叠深度并开关残差钢梁 `+x`，对比 12 层时原味信号保留率（88%+ 对比 4%）。 |
| **7** | **温度与 Top-p 采样** | 调节炉温 `T`（`0.1` 到 `1.8`）与 Top-p 截断阈值，实时查看 `Softmax(z/T)` 分布并多次抽词记录结果。 |
| **8** | **自回归接力（Autoregressive Loop）** | 点击步进按钮，观察每个新预测出的词如何贴回队尾，再循环推理出下一词。 |

顶部按钮支持在 **故事模式**（默认）与 **进阶专业术语**（`进阶标签` / `Pro Terms`）之间随时切换。

## 实机截图

| 启动页与手绘阳光草地 | 3 页插画式开场原理故事 |
| :---: | :---: |
| ![手绘阳光高山草地与三幕启动页](docs/media/game-sh-01-title.jpg) | ![首次进入呈现 3 页插画式大模型原理故事导览](docs/media/game-sh-06-onboard-story.jpg) |
| **电影近景：旋转风车、热气球、飞鸟与彩旗** | **第 2 幕：因果遮罩迷雾墙与一词多义** |
| ![电影近景仰望风车、热气球、盘旋飞鸟、彩旗与手绘移动城堡](docs/media/game-sh-07-ch1-meadow.jpg) | ![第 2 幕发光未来迷雾墙与真假苹果消歧场景](docs/media/game-sh-02-ch2-causal-mask.jpg) |
| **第 3 幕：过热炉温（`T=1.8` 幻觉风险）** | **第 3 幕：降温平衡（`T=0.7` 锁定地球）** |
| ![第 3 幕过热炉温拉平概率与幻觉提示](docs/media/game-sh-03-ch3-hot-temp.jpg) | ![第 3 幕降温后地球星环概率清晰领跑](docs/media/game-sh-04-ch3-balanced-temp.jpg) |
| **极光终章与自回归接力条** | **8 站交互原理图鉴** |
| ![极光终章与自回归逐词接力条](docs/media/game-sh-05-finale-relay.jpg) | ![8 站交互式大语言模型原理图鉴](docs/media/game-sh-06-codex-labs.jpg) |

## 操作方式

| 操作 | 键鼠与触屏 |
| :--- | :--- |
| 移动与转向城堡 | `W` `A` `S` `D`、方向键、点击地面自动走，或手机端左下 360° 虚拟摇杆 |
| 视角切换、旋转与缩放 | 拖动空白画布 360° 自由转视角、滚轮/双指缩放；按 `V` 键或点「视角」在跟随 / 俯瞰 / 电影近景间切换（双击回正） |
| 吃字堡 / 进锅炉开煮 / 糊锅倒掉 / 起飞 | `空格`、`E` 或右下主操作按钮 |
| 倒掉建材碗 / 飞行回起点 | `R` 或心愿牌「倒掉 (R)」按钮 |
| 集满 3 点星火起飞 | `F` 或 `空格` |
| 云海飞行控制 | `←` `→`（`A` `D`）转向，`↑` `↓`（`W` `S`）升降；手机和平板支持屏幕触控键与拖动转向 |
| 帮助 / 静音 / 语言 / 进阶术语 | `?`、`M`、顶栏 `EN`/`中文`、`进阶标签`、`图鉴` |

## 本地构建与离线使用

直接离线运行：

- 双击打开 [`game/index.html`](./game/index.html) 即可在 Chrome、Edge 或 Safari 中离线运行，也可以启动本地静态服务：

```bash
python3 -m http.server 8765 --directory game --bind 127.0.0.1
# 浏览器访问 http://127.0.0.1:8765/?lang=zh-CN
```

从源码重新打包（需 Node.js，脚本自动查找 `ESBUILD_BIN`、本地 `esbuild`、全局 `esbuild` 或 `npx --yes esbuild`）：

```bash
# 生成单文件离线 HTML（约 980 KiB，内置 MIT 协议 Three.js r187，零外部网络请求）
node tools/build.mjs

# 同步生成带 GitHub Pages SEO/GEO 元数据的 docs/index.html
node tools/build.mjs --pages
```

打包脚本在写入前会自动校验产物合规性（零外部脚本与运行时外链、零本机路径、零破折号）。开发结构与调试接口（`window.__game`）见 [`RUN.md`](./RUN.md)。

## 教学简化说明与开源协议

- 真实大语言模型每层并行运行几十个注意力头、覆盖全部序列位置并堆叠数十到上百层；本作固定为 3 层、每层聚焦 1 个代表头与 6 个字堡槽位，便于单人操作观察每一步计算。
- 图鉴内的切词器与二维词向量坐标采用本地确定性近似演示，不代表真实模型的全量词表与高维权重。
- 云海星环与第 7 站采样实验采用真实温度缩放公式 `Softmax(z / T)` 并严格归一化为 100%。

本项目源码与程序化素材采用 [MIT 协议](./LICENSE)。内置三方库 `Three.js r187` 采用 MIT 协议，详见 [`game/THIRD-PARTY-NOTICES.md`](./game/THIRD-PARTY-NOTICES.md)。

属于 **Arkhe 生态**：[ArkheCamp](https://github.com/jiangweiken22-cmd/arkhe-camp) · [ArkheOS](https://github.com/jiangweiken22-cmd/arkhe-os) · [ArkheCoplay](https://github.com/jiangweiken22-cmd/arkhe-coplay)
