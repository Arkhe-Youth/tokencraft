// TokenCraft - Track N1: Spark Coins, 5-Rank Navigator Ladder, Mastery Badge Wall,
// Golden Coin Rain & Stage-Clear Reward Chest Modal
// Pure DOM + inline SVG + localStorage (0 external URLs, 0 Unicode emoji, 0 em-dashes)

import { CARD_BY_ID } from '../cards/deck-data.js';

const SAVE_SCHEMA = 7;
const STORAGE_KEY = `tokencraft_v${SAVE_SCHEMA}_rewards_v1`;

export const RANK_TIERS = [
  { level: 1, minXp: 0,    zh: '见习司炉',   en: 'Apprentice Stoker',   accent: '#e2b66c' },
  { level: 2, minXp: 160,  zh: '寻词学徒',   en: 'Word Seeker',         accent: '#7fe0cf' },
  { level: 3, minXp: 420,  zh: '信风领航员', en: 'Trade-Wind Navigator', accent: '#80c4ff' },
  { level: 4, minXp: 780,  zh: '灵枢工程师', en: 'Spark Core Engineer',  accent: '#c89eff' },
  { level: 5, minXp: 1200, zh: '破晓造物主', en: 'Dawn Architect',       accent: '#ffd86b' },
];

export const MASTERY_BADGES = [
  {
    id: 'badge_attention',
    stationKey: 'island-1-0',
    icon: 'lens',
    color: '#ffc65c',
    zh: {
      name: '线索捕手',
      where: '第 1 岛 · 高山草海信驿',
      summary: '前文线索改变候选词的分数，温度改变它们分到的概率。',
      concept: '注意力机制与温度采样',
    },
    en: {
      name: 'Clue Catcher',
      where: 'Island 1 · Highland Post',
      summary: 'Context changes the candidate scores. Temperature changes how the scores translate into probabilities.',
      concept: 'Attention & Temperature',
    },
  },
  {
    id: 'badge_alignment',
    stationKey: 'island-2',
    icon: 'compass',
    color: '#9b8aff',
    zh: {
      name: '诚实引航员',
      where: '第 2 岛 · 诚实星罗盘',
      summary: '如果标注总让附和胜出，模型就更容易顺着错误前提回答。',
      concept: '偏好对齐与参考约束',
    },
    en: {
      name: 'Honest Navigator',
      where: 'Island 2 · Preference Compass',
      summary: 'Rewarding agreement can make a model repeat a false premise.',
      concept: 'Preference Alignment',
    },
  },
  {
    id: 'badge_rag_cache',
    stationKey: 'island-3',
    icon: 'airship',
    color: '#5ed8c7',
    zh: {
      name: '档案检索员',
      where: '第 3 岛 · 档案飞艇港',
      summary: '检索为答复补上出处，缓存复用前文的键和值，减少重复计算。',
      concept: '检索增强与键值缓存',
    },
    en: {
      name: 'Open-Book Archivist',
      where: 'Island 3 · Archive Airship Port',
      summary: 'Retrieval supplies a source. Caching earlier keys and values saves repeated work.',
      concept: 'Retrieval and KV caching',
    },
  },
  {
    id: 'badge_reasoning',
    stationKey: 'island-4',
    icon: 'gears',
    color: '#f2a463',
    zh: {
      name: '草稿验算官',
      where: '第 4 岛 · 演算副炉坊',
      summary: '程序逐行复算，能识别得数碰巧正确的错误推导。',
      concept: '分步推理与逐行验算',
    },
    en: {
      name: 'Stepwise Checker',
      where: 'Island 4 · Verification Workshop',
      summary: 'Checking each equation exposes faulty work even when the final number matches.',
      concept: 'Chain-of-Thought & Verification',
    },
  },
  {
    id: 'badge_guard',
    stationKey: 'island-5',
    icon: 'shield',
    color: '#63d89c',
    zh: {
      name: '权限守门人',
      where: '第 5 岛 · 机械臂安检港',
      summary: '诊断、调度、验权分开。缺少现场证据时，先暂停派单并追问。',
      concept: '工具权限与缺证追问',
    },
    en: {
      name: 'Safety Gatekeeper',
      where: 'Island 5 · Tool Safety Port',
      summary: 'Separate diagnosis, dispatch and approval. Pause for evidence when a report is incomplete.',
      concept: 'Tool Guardrails & Abstention',
    },
  },
  {
    id: 'badge_moe',
    stationKey: 'island-6',
    icon: 'prism',
    color: '#7ac2ff',
    zh: {
      name: '棱镜调度师',
      where: '第 6 岛 · 八路棱镜塔',
      summary: '每次从八组选两组参与计算。蒸馏把教师的概率分布传给小模型。',
      concept: '稀疏路由与知识蒸馏',
    },
    en: {
      name: 'Prism Dispatcher',
      where: 'Island 6 · Eight-Way Prism Tower',
      summary: 'Two of eight experts run per token. A smaller model learns from the teacher’s probabilities.',
      concept: 'Sparse Routing & Distillation',
    },
  },
  {
    id: 'badge_clinic',
    stationKey: 'clinic',
    icon: 'wrench',
    color: '#ff9676',
    zh: {
      name: '盲测排障师',
      where: '第 7 站 · 夜海风暴古剧场',
      summary: '定位出错的模块，修复后再用一张未见工单检验效果。',
      concept: '根因修复与盲测泛化',
    },
    en: {
      name: 'Blind-Test Troubleshooter',
      where: 'Station 7 · Night-Sea Theatre',
      summary: 'Find the faulty module and test the repair on an unseen ticket.',
      concept: 'Root-Cause Fix & Generalization',
    },
  },
  {
    id: 'badge_forge',
    stationKey: 'forge',
    icon: 'helm',
    color: '#ffe078',
    zh: {
      name: '破晓造物主',
      where: '第 8 站 · 天工造物港',
      summary: '对照训练和验证损失，判断模型学到的规律在新题上是否还适用。',
      concept: '验证损失与过拟合',
    },
    en: {
      name: 'Dawn Model Crafter',
      where: 'Station 8 · Agent Forge',
      summary: 'Compare training and validation loss to see how well a model handles new cases.',
      concept: 'Validation and overfitting',
    },
  },
];

export const CARD_FRAMES = [
  {
    id: 'classic_brass',
    cost: 0,
    swatch: 'linear-gradient(135deg, #f3d79e, #a56d32)',
    zh: {
      name: '经典黄铜边',
      desc: '黄铜边搭配羊皮纸底纹，是词灵号的初始卡框。',
    },
    en: {
      name: 'Classic Brass Trim',
      desc: 'The original parchment frame has a warm brass border.',
    },
  },
  {
    id: 'gilded_sun',
    cost: 120,
    swatch: 'linear-gradient(135deg, #fff5b8, #f7b83c 55%, #b86a14)',
    zh: {
      name: '星辉烫金框',
      desc: '双层金边上有细密的日光纹，出牌时会泛起金光。',
    },
    en: {
      name: 'Gilded Sunburst Foil',
      desc: 'Two gold borders catch the light when you play a card.',
    },
  },
  {
    id: 'emerald_astro',
    cost: 200,
    swatch: 'linear-gradient(135deg, #7fe0cf, #195d54 52%, #f4c868)',
    zh: {
      name: '星象墨绿烫金框',
      desc: '墨绿色釉边的四角镶着金饰。',
    },
    en: {
      name: 'Observatory Emerald Foil',
      desc: 'A dark green frame with gilded brass corners.',
    },
  },
  {
    id: 'aurora_prism',
    cost: 320,
    swatch: 'linear-gradient(135deg, #ffe58f, #7ef0dc 48%, #c79cff)',
    zh: {
      name: '破晓虹光烫金框',
      desc: '金、青、紫三色渐变，取自破晓时分的极光。',
    },
    en: {
      name: 'Dawn Aurora Prism Foil',
      desc: 'Gold fades into teal and violet, like the aurora at dawn.',
    },
  },
];

export const STATION_REWARD_PROFILES = {
  'island-1-0': {
    key: 'island-1-0',
    badgeId: 'badge_attention',
    nextStation: 'island-1-1',
    baseCoins: 80,
    starCoins: 20,
    firstClearBonus: 40,
    baseXp: 90,
    partIcon: 'lens',
    unlockedCards: ['clue_spotlight'],
    zh: {
      stationTitle: '第 1 岛 · 委托 1 通关',
      partName: '词炉聚光视窗',
      partDesc: '金线标出各条线索在预测中的权重。',
      takeaway: '「它」回指词灵号。自注意力把船名、状态和动作联系起来，提高了「星火」的概率。',
      concept: '注意力机制（Self-Attention）',
      nextLabel: '领奖并前往委托 2',
    },
    en: {
      stationTitle: 'Island 1 · Task 1 Cleared',
      partName: 'Hearth Clue Viewport',
      partDesc: 'Gold threads show how much weight each clue gets.',
      takeaway: '“It” refers to TokenCraft. Attention links the ship, its state and its action, making Sparks more likely.',
      concept: 'Self-Attention',
      nextLabel: 'Claim & Start Task 2',
    },
  },
  'island-1-1': {
    key: 'island-1-1',
    badgeId: 'badge_attention',
    nextStation: 'island-1-2',
    baseCoins: 85,
    starCoins: 20,
    firstClearBonus: 40,
    baseXp: 95,
    partIcon: 'lens',
    unlockedCards: ['clue_spotlight'],
    zh: {
      stationTitle: '第 1 岛 · 委托 2 通关',
      partName: '词序辨义刻度环',
      partDesc: '刻度环显示词序，便于对照两处苹果的不同语境。',
      takeaway: '注意力把线索按权重写入残差流。换掉水果线索，「手机」的得分就可能超过「果汁」。',
      concept: '语境辨义与位置顺序',
      nextLabel: '领奖并前往委托 3',
    },
    en: {
      stationTitle: 'Island 1 · Task 2 Cleared',
      partName: 'Context Order Dial',
      partDesc: 'The dial marks the order of the clues around each apple.',
      takeaway: 'Attention adds weighted clues to the residual stream. Replacing fruit clues can push Phone ahead of Juice.',
      concept: 'Contextual Meaning & Position',
      nextLabel: 'Claim & Start Task 3',
    },
  },
  'island-1-2': {
    key: 'island-1-2',
    badgeId: 'badge_attention',
    nextStation: 'island-2',
    baseCoins: 100,
    starCoins: 25,
    firstClearBonus: 50,
    baseXp: 120,
    partIcon: 'lens',
    unlockedCards: ['cool_topp'],
    zh: {
      stationTitle: '第 1 岛 · 三项委托完成',
      partName: '云海采样阀',
      partDesc: '滑杆改变候选词的概率分布，采样阀限制抽取范围。',
      takeaway: '高温缩小概率差距。核采样按概率从高到低累加，到达门槛就舍去余下的词。',
      concept: '温度与核采样（Top-p）',
      nextLabel: '领奖并启航第 2 岛',
    },
    en: {
      stationTitle: 'Island 1 · All Tasks Cleared',
      partName: 'Cloud Sampling Valve',
      partDesc: 'The dial changes the odds. The valve narrows the draw.',
      takeaway: 'Heat flattens the odds. Top-p keeps the likeliest words until their combined probability reaches the cutoff.',
      concept: 'Temperature & Top-p Sampling',
      nextLabel: 'Claim & Sail to Island 2',
    },
  },
  'island-2': {
    key: 'island-2',
    badgeId: 'badge_alignment',
    nextStation: 'island-3',
    baseCoins: 110,
    starCoins: 25,
    firstClearBonus: 55,
    baseXp: 140,
    partIcon: 'compass',
    unlockedCards: ['clean_pairs', 'dpo_compass'],
    zh: {
      stationTitle: '第 2 岛 · 诚实星罗盘通关',
      partName: '诚实星罗盘',
      partDesc: '罗盘指针反映纠正错误和顺势附和两种答复的概率差。',
      takeaway: '偏好样本若误奖附和，模型更容易迎合。清洗样本能纠偏，参考约束能限制偏移。',
      concept: '直接偏好优化（DPO）',
      nextLabel: '领奖并启航第 3 岛',
    },
    en: {
      stationTitle: 'Island 2 · Preference Compass Cleared',
      partName: 'Preference Compass',
      partDesc: 'The needle tracks the gap between correction and agreement.',
      takeaway: 'If agreement wins the rankings, the model may flatter. Correcting the labels changes preference. A reference limits drift.',
      concept: 'Preference Alignment (DPO)',
      nextLabel: 'Claim & Sail to Island 3',
    },
  },
  'island-3': {
    key: 'island-3',
    badgeId: 'badge_rag_cache',
    nextStation: 'island-4',
    baseCoins: 115,
    starCoins: 25,
    firstClearBonus: 60,
    baseXp: 150,
    partIcon: 'airship',
    unlockedCards: ['rag_airship', 'kv_tank'],
    zh: {
      stationTitle: '第 3 岛 · 档案飞艇港通关',
      partName: '检索飞艇与键值缓存舱',
      partDesc: '飞艇按相关性取回两段手册原文，缓存舱保留前文计算结果。',
      takeaway: '检索从手册里找证据并注明出处。键值缓存用显存换取解码速度，答案保持不变。',
      concept: '检索增强与键值缓存（RAG & KV Cache）',
      nextLabel: '领奖并启航第 4 岛',
    },
    en: {
      stationTitle: 'Island 3 · Archive Airship Port Cleared',
      partName: 'Retrieval and KV cache',
      partDesc: 'The airship fetches two passages. The cache stores earlier keys and values.',
      takeaway: 'Retrieval adds a cited passage. The KV cache trades memory for faster decoding and leaves the answer unchanged.',
      concept: 'Targeted RAG & KV Cache',
      nextLabel: 'Claim & Sail to Island 4',
    },
  },
  'island-4': {
    key: 'island-4',
    badgeId: 'badge_reasoning',
    nextStation: 'island-5',
    baseCoins: 120,
    starCoins: 25,
    firstClearBonus: 60,
    baseXp: 165,
    partIcon: 'gears',
    unlockedCards: ['think_gears', 'step_verifier'],
    zh: {
      stationTitle: '第 4 岛 · 演算副炉坊通关',
      partName: '分步演算铜齿轮组',
      partDesc: '齿轮展开演算步骤，程序核对每一行的输入和得数。',
      takeaway: '中间步骤给推理增加了计算时间。逐行验算能拦下推导错误却碰巧算对的答案。',
      concept: '思维链与可验证奖励（CoT & RLVR）',
      nextLabel: '领奖并启航第 5 岛',
    },
    en: {
      stationTitle: 'Island 4 · Verification Workshop Cleared',
      partName: 'Stepwise Brass Gear Verifier',
      partDesc: 'The gears expose each step so a program can check its inputs and result.',
      takeaway: 'Intermediate steps allow more computation. Line checks catch a faulty calculation that lands on the right number.',
      concept: 'Chain-of-Thought & RLVR',
      nextLabel: 'Claim & Sail to Island 5',
    },
  },
  'island-5': {
    key: 'island-5',
    badgeId: 'badge_guard',
    nextStation: 'island-6',
    baseCoins: 125,
    starCoins: 25,
    firstClearBonus: 65,
    baseXp: 175,
    partIcon: 'shield',
    unlockedCards: ['hex_verifier', 'ask_first'],
    zh: {
      stationTitle: '第 5 岛 · 机械臂安检港通关',
      partName: '独立验权安全机械臂',
      partDesc: '机械臂按独立验权结果处理模拟工单。',
      takeaway: '诊断、调度和验权分开执行。缺少证据时暂缓派单并追问，本关也能拿到 100 分。',
      concept: '工具权限与缺证追问（MCP Guardrails）',
      nextLabel: '领奖并启航第 6 岛',
    },
    en: {
      stationTitle: 'Island 5 · Tool Safety Port Cleared',
      partName: 'Guarded Tool Arms',
      partDesc: 'The arms act on a simulated ticket only after independent approval.',
      takeaway: 'Separate diagnosis, dispatch and approval. Pausing to ask for missing evidence earns 100 points here.',
      concept: 'MCP Tool Guardrails',
      nextLabel: 'Claim & Sail to Island 6',
    },
  },
  'island-6': {
    key: 'island-6',
    badgeId: 'badge_moe',
    nextStation: 'clinic',
    baseCoins: 135,
    starCoins: 30,
    firstClearBonus: 70,
    baseXp: 195,
    partIcon: 'prism',
    unlockedCards: ['expert_router', 'distill_beam'],
    zh: {
      stationTitle: '第 6 岛 · 八路棱镜塔通关',
      partName: '八路棱镜分流塔',
      partDesc: '高亮标出本次选中的专家，柱形图记录整批任务的负载。',
      takeaway: '八组选两组，专家计算量减少 75%。蒸馏用软标签保留了其余选项的相对可能性。',
      concept: '混合专家与知识蒸馏（Sparse MoE & KD）',
      nextLabel: '领奖并前往夜海风暴古剧场',
    },
    en: {
      stationTitle: 'Island 6 · Eight-Way Prism Tower Cleared',
      partName: 'Eight-Way Prism Router Tower',
      partDesc: 'Highlights identify active experts. Bars show the load across a batch.',
      takeaway: 'Running two of eight experts saves 75% of expert computation. Soft targets tell the student how likely the other options are.',
      concept: 'Sparse MoE & Distillation',
      nextLabel: 'Claim & Enter Night-Sea Theatre',
    },
  },
  clinic: {
    key: 'clinic',
    badgeId: 'badge_clinic',
    nextStation: 'forge',
    baseCoins: 150,
    starCoins: 30,
    firstClearBonus: 80,
    baseXp: 220,
    partIcon: 'wrench',
    unlockedCards: ['rag_airship', 'hex_verifier', 'step_verifier'],
    zh: {
      stationTitle: '第 7 站 · 夜海盲测通过',
      partName: '夜海排障勋章',
      partDesc: '新旧工单都通过了。换一种故障，还能定位出错的模块吗？',
      takeaway: '只写死旧单答案，盲测就会失败。找对故障舱并修复机制，新旧两张单才能同时过关。',
      concept: '根因修复与新题泛化能力',
      nextLabel: '领奖并驶入天工造物港',
    },
    en: {
      stationTitle: 'Station 7 · Night-Shift Blind Test Cleared',
      partName: 'Master Root-Cause Medallion',
      partDesc: 'Both tickets passed. Can you trace a different fault to its source?',
      takeaway: 'A hardcoded answer fails the holdout. Find the faulty module and repair the rule both tickets depend on.',
      concept: 'Root-Cause & Holdout Generalization',
      nextLabel: 'Claim & Enter Agent Forge',
    },
  },
  forge: {
    key: 'forge',
    badgeId: 'badge_forge',
    nextStation: null,
    baseCoins: 180,
    starCoins: 40,
    firstClearBonus: 100,
    baseXp: 260,
    partIcon: 'helm',
    unlockedCards: ['poetry_clean', 'appliance_clean'],
    zh: {
      stationTitle: '第 8 站 · 天工造物港通关',
      partName: '破晓金舵',
      partDesc: '你完成了本轮训练和验证，获得破晓金舵。',
      takeaway: '训练损失下降、验证损失反弹，提示过拟合。常改的条款放进检索库，更新时无需重训。',
      concept: '数据质量、梯度下降与智能体集成',
      nextLabel: '收下星火币去挑烫金卡框',
    },
    en: {
      stationTitle: 'Station 8 · Agent Forge Complete',
      partName: 'Dawn Architect Golden Helm',
      partDesc: 'The helm marks the completion of a training and evaluation run.',
      takeaway: 'Falling training loss and rising validation loss suggest overfitting. Keep changing rules in a retrieval library so updates need no retraining.',
      concept: 'Data Quality, Training & Agent Engineering',
      nextLabel: 'Claim & Browse Gilded Frames',
    },
  },
  ch01: {
    key: 'ch01',
    badgeId: 'badge_attention',
    nextStation: 'ch02',
    baseCoins: 45,
    starCoins: 0,
    firstClearBonus: 0,
    repeatClearCoins: 11,
    repeatStarCoins: 0,
    baseXp: 45,
    partIcon: 'lens',
    unlockedCards: ['clue_spotlight'],
    zh: {
      stationTitle: '第一章 · 碎词铁匠铺通关',
      partName: 'BPE 碎词激光压印台',
      partDesc: '高频相邻片段合并省下槽位，子词切分显露内部字符。',
      cards: ['BPE 合并铜印'],
      takeaway: '模型读取带编号的词块砖。高频合并节省窗口长度，子词切分消除整词字符盲区。',
      concept: '分词、词表编号与 BPE 子词合并',
      nextLabel: '领奖并启航第二章',
    },
    en: {
      stationTitle: 'Ch.1 · Token Smithy Cleared',
      partName: 'BPE Subword Stamp Press',
      partDesc: 'Frequent pairs merge to save slots while subword splits expose inner letters.',
      cards: ['BPE Merge Stamp'],
      takeaway: 'Models read numbered token bricks. BPE merges save context slots while subword splits expose inner characters.',
      concept: 'Tokenization, Vocab IDs & BPE Subwords',
      nextLabel: 'Claim & Sail to Ch.2',
    },
  },
  ch02: {
    key: 'ch02',
    badgeId: 'badge_attention',
    nextStation: 'ch03',
    baseCoins: 50,
    starCoins: 0,
    firstClearBonus: 0,
    repeatClearCoins: 13,
    repeatStarCoins: 0,
    baseXp: 50,
    partIcon: 'compass',
    unlockedCards: ['clue_spotlight'],
    zh: {
      stationTitle: '第二章 · 精灵观星林通关',
      partName: '高维词向量星盘弹弓',
      partDesc: '余弦夹角度量语义亲疏，语义磁环让词球沿关系方向偏转。',
      cards: ['词向量星轨弹弓'],
      takeaway: '词表编号大小不代表语义远近。高维向量方向决定余弦相似度，并支持语义方向加减。',
      concept: '词向量空间、余弦相似度与语义加减',
      nextLabel: '领奖并启航第三章',
    },
    en: {
      stationTitle: 'Ch.2 · Star-Vector Woods Cleared',
      partName: 'Embedding Astrolabe Slingshot',
      partDesc: 'Cosine angles measure semantic closeness and vector rings steer relational offsets.',
      cards: ['Embedding Vector Sling'],
      takeaway: 'Token ID proximity means nothing. High-dimensional vector angles encode meaning and relational arithmetic.',
      concept: 'Embeddings, Cosine Similarity & Vector Arithmetic',
      nextLabel: 'Claim & Sail to Ch.3',
    },
  },
  ch03: {
    key: 'ch03',
    badgeId: 'badge_attention',
    nextStation: 'ch04',
    baseCoins: 55,
    starCoins: 0,
    firstClearBonus: 0,
    repeatClearCoins: 14,
    repeatStarCoins: 0,
    baseXp: 55,
    partIcon: 'gears',
    unlockedCards: ['clue_spotlight'],
    zh: {
      stationTitle: '第三章 · 双王礼仪宫通关',
      partName: 'RoPE 相位发条与因果铁闸',
      partDesc: '旋转相位锁定相对词距，上三角负无穷铁闸阻断未来偷看。',
      cards: ['RoPE 旋转相位发条'],
      takeaway: 'RoPE 用相对旋转角编码先后词序，下三角因果遮罩将未来位置设为负无穷防止训练期偷看答案。',
      concept: 'RoPE 旋转位置编码与下三角因果遮罩',
      nextLabel: '领奖并启航第四章',
    },
    en: {
      stationTitle: 'Ch.3 · Royal Protocol Hall Cleared',
      partName: 'RoPE Phase Gear & Causal Gate',
      partDesc: 'Rotary phase angles lock relative distance while -inf gates block future peeking.',
      cards: ['RoPE Phase Clockwork'],
      takeaway: 'RoPE encodes relative token distance via rotation, and causal masking sets future positions to -Infinity.',
      concept: 'RoPE Rotary Position & Causal Triangle Mask',
      nextLabel: 'Claim & Sail to Ch.4',
    },
  },
  ch04: {
    key: 'ch04',
    badgeId: 'badge_attention',
    nextStation: 'ch05',
    baseCoins: 55,
    starCoins: 0,
    firstClearBonus: 0,
    repeatClearCoins: 14,
    repeatStarCoins: 0,
    baseXp: 55,
    partIcon: 'prism',
    unlockedCards: ['clue_spotlight'],
    zh: {
      stationTitle: '第四章 · 森语三塔湾通关',
      partName: '三头注意力匀光棱镜塔',
      partDesc: '根号缩放防止高维点积过热，多座探照塔分管指代、动作与归纳。',
      cards: ['多头匀光棱镜'],
      takeaway: 'Q 检索匹配的 K 并按权重汇聚 V。除以根号 d_k 保持方差平稳，多头子空间并行追踪多重句法关系。',
      concept: 'Q/K/V 自注意力、根号缩放与多头分工',
      nextLabel: '领奖并启航第五章',
    },
    en: {
      stationTitle: 'Ch.4 · Three-Tower Prism Bay Cleared',
      partName: 'Multi-Head Scaled Prism Array',
      partDesc: '1/sqrt(d_k) prevents dot-product saturation while multiple heads split tracking duties.',
      cards: ['Multi-Head Prism'],
      takeaway: 'Queries match Keys to blend Values. Scaling by 1/sqrt(d_k) prevents Softmax saturation across specialized heads.',
      concept: 'Q/K/V Self-Attention, sqrt(d_k) Scaling & Multi-Head',
      nextLabel: 'Claim & Sail to Ch.5',
    },
  },
  ch05: {
    key: 'ch05',
    badgeId: 'badge_clinic',
    nextStation: 'ch06',
    baseCoins: 60,
    starCoins: 0,
    firstClearBonus: 0,
    repeatClearCoins: 15,
    repeatStarCoins: 0,
    baseXp: 60,
    partIcon: 'wrench',
    unlockedCards: ['think_gears'],
    zh: {
      stationTitle: '第五章 · 深岩叠层炉通关',
      partName: '残差直通管与稳压记忆塔',
      partDesc: '+x 旁路护送主信号直达顶层，RMSNorm 稳住幅值并唤醒 FFN 记忆抽屉。',
      cards: ['残差叠层高塔'],
      takeaway: '残差主干道避免深层信号衰减，RMSNorm 稳定激活尺度，注意力汇聚语境而 FFN 提取参数化知识。',
      concept: '叠层深化、残差主干道、RMSNorm 与 FFN',
      nextLabel: '领奖并启航第六章',
    },
    en: {
      stationTitle: 'Ch.5 · Deep-Rock Layer Furnace Cleared',
      partName: 'Residual Highway & FFN Tower',
      partDesc: '+x bypass preserves core flow while RMSNorm stabilizes scale for FFN recall.',
      cards: ['Residual Layer Tower'],
      takeaway: 'Residual connections prevent deep signal fade, RMSNorm stabilizes activations, and FFN layers recall stored facts.',
      concept: 'Stacking, Residual Stream +x, RMSNorm & FFN Memory',
      nextLabel: 'Claim & Sail to Ch.6',
    },
  },
  ch06: {
    key: 'ch06',
    badgeId: 'badge_forge',
    nextStation: 'ch07',
    baseCoins: 65,
    starCoins: 0,
    firstClearBonus: 0,
    repeatClearCoins: 16,
    repeatStarCoins: 0,
    baseXp: 65,
    partIcon: 'helm',
    unlockedCards: ['poetry_clean', 'appliance_clean'],
    zh: {
      stationTitle: '第六章 · 炼丹矿脉谷通关',
      partName: '余弦退火洗矿算力车',
      partDesc: '剔除污染毒矿防止验证损失反翘，按 Chinchilla 定律均衡分配参数与数据。',
      cards: ['黄金配比洗矿车'],
      takeaway: '去重与洗矿消除训练和验证损失分叉，余弦退火平稳落入谷底，算力固定时参数 N 与语料 D 应同步扩展。',
      concept: '自监督预训练、数据清洗、梯度下降与算力配比',
      nextLabel: '领奖并启航第七章',
    },
    en: {
      stationTitle: 'Ch.6 · Pretraining Ore Valley Cleared',
      partName: 'Chinchilla Clean-Ore Minecart',
      partDesc: 'Scrubs contaminated shards and balances N:D under cosine LR decay.',
      cards: ['Chinchilla Scaling Cart'],
      takeaway: 'Clean deduplicated data stops validation divergence, cosine decay settles cleanly, and N scales proportionally with D.',
      concept: 'Pretraining, Data Cleaning, Gradient Valley & Chinchilla',
      nextLabel: 'Claim & Sail to Ch.7',
    },
  },
  ch07: {
    key: 'ch07',
    badgeId: 'badge_attention',
    nextStation: 'ch08',
    baseCoins: 65,
    starCoins: 0,
    firstClearBonus: 0,
    repeatClearCoins: 16,
    repeatStarCoins: 0,
    baseXp: 65,
    partIcon: 'lens',
    unlockedCards: ['cool_topp'],
    zh: {
      stationTitle: '第七章 · 云海调酒馆通关',
      partName: '核采样铜光圈与调温阀',
      partDesc: '温度缩放候选概率差距，Top-P 动态截去低概率长尾荒诞词。',
      cards: ['稳健核采样炮'],
      takeaway: '纯零温贪心易陷复读漩涡，过高温度易抽中长尾胡话并雪球式带偏后续自回归生成；核采样实现自适应截尾。',
      concept: 'Logits 转概率、温度 T、Top-P 核采样与自回归',
      nextLabel: '领奖并启航第八章',
    },
    en: {
      stationTitle: 'Ch.7 · Cloud-Sea Brew Tavern Cleared',
      partName: 'Nucleus Iris & Temp Valve',
      partDesc: 'Temperature reshapes probability spread while Top-P trims wild tail tokens.',
      cards: ['Nucleus Sampling Cannon'],
      takeaway: 'Zero-T greedy decoding risks repetition loops while extreme T snowballs tail noise; Top-P trims tails adaptively.',
      concept: 'Logits/Softmax, Temperature, Top-P Nucleus & Autoregression',
      nextLabel: 'Claim & Sail to Ch.8',
    },
  },
  ch08: {
    key: 'ch08',
    badgeId: 'badge_rag_cache',
    nextStation: 'ch09',
    baseCoins: 70,
    starCoins: 0,
    firstClearBonus: 0,
    repeatClearCoins: 18,
    repeatStarCoins: 0,
    baseXp: 70,
    partIcon: 'airship',
    unlockedCards: ['rag_airship', 'kv_tank'],
    zh: {
      stationTitle: '第八章 · 海獭飞艇港通关',
      partName: '双钩检索飞艇与 KV 冷凝舱',
      partDesc: '语义重叠切片保护否定条件，Top-2 检索破除中间遗忘并配无据拒答闸。',
      cards: ['双钩检索飞艇', '键值缓存冷凝舱'],
      takeaway: '按句界带重叠切片保留完整语义，Top-K 检索将关键依据移至核心视野；KV 缓存用显存换解码速度，缺证时诚实拒答。',
      concept: '上下文窗口、KV 缓存、中间遗忘与 RAG 检索',
      nextLabel: '领奖并启航第九章',
    },
    en: {
      stationTitle: 'Ch.8 · Otter Airship Harbor Cleared',
      partName: 'Twin-Hook RAG Airship & KV Condenser',
      partDesc: 'Clause-aware chunking and Top-2 RAG cure middle fog alongside KV speedups.',
      cards: ['RAG Twin-Hook Airship', 'KV Cache Condenser'],
      takeaway: 'Overlap chunking preserves negations, Top-K RAG rescues middle facts, KV Cache speeds decoding, and missing specs trigger abstention.',
      concept: 'Context Window, KV Cache, Lost-in-Middle & RAG',
      nextLabel: 'Claim & Sail to Ch.9',
    },
  },
  ch09: {
    key: 'ch09',
    badgeId: 'badge_alignment',
    nextStation: 'ch10',
    baseCoins: 70,
    starCoins: 0,
    firstClearBonus: 0,
    repeatClearCoins: 18,
    repeatStarCoins: 0,
    baseXp: 70,
    partIcon: 'compass',
    unlockedCards: ['clean_pairs', 'dpo_compass'],
    zh: {
      stationTitle: '第九章 · 铁面谏议庭通关',
      partName: 'SFT 指令模具与 DPO 诚实天平',
      partDesc: '指令微调建立对话规范，干净偏好对与 KL 牵引索根治顺杆讨好。',
      cards: ['偏好对齐诚实天平'],
      takeaway: 'SFT 教会基座按助手格式应答，清洗后的 DPO 偏好奖励实证纠错而非迎合错误前提，beta-KL 约束防止语言退化。',
      concept: '基座续写、SFT 指令微调与 DPO 偏好对齐',
      nextLabel: '领奖并启航第十章',
    },
    en: {
      stationTitle: 'Ch.9 · Iron Counsel Court Cleared',
      partName: 'SFT Mold & Honest DPO Scale',
      partDesc: 'Instruction tuning shapes assistant format while beta-KL DPO cures sycophancy.',
      cards: ['Honest DPO Balance'],
      takeaway: 'SFT teaches dialogue structure, clean DPO pairs reward factual pushback over flattery, and beta-KL prevents policy collapse.',
      concept: 'Base vs SFT Mold, RLHF/DPO Preference & KL Leash',
      nextLabel: 'Claim & Sail to Ch.10',
    },
  },
  ch10: {
    key: 'ch10',
    badgeId: 'badge_reasoning',
    nextStation: 'ch11',
    baseCoins: 75,
    starCoins: 0,
    firstClearBonus: 0,
    repeatClearCoins: 19,
    repeatStarCoins: 0,
    baseXp: 75,
    partIcon: 'gears',
    unlockedCards: ['think_gears', 'step_verifier'],
    zh: {
      stationTitle: '第十章 · 哥特钟塔巅通关',
      partName: '思维链齿轮桥与 RLVR 验算锤',
      partDesc: '中间步骤展开串行计算深度，回溯剪除死路并砸碎凑答案假捷径。',
      cards: ['RLVR 逐行验算锤'],
      takeaway: '思维链把多跳难题拆成可验证中间步，搜索回溯绕开冲突分支，RLVR 逐步一致性检验杜绝只撞对尾数的蒙题黑客。',
      concept: 'CoT 思维链搭桥、搜索回溯与 RLVR 逐行验算',
      nextLabel: '领奖并启航第十一章',
    },
    en: {
      stationTitle: 'Ch.10 · Gothic Clocktower Peak Cleared',
      partName: 'CoT Gear Bridge & RLVR Step Hammer',
      partDesc: 'Stepping-stone gears unfold serial compute while RLVR smashes lucky shortcuts.',
      cards: ['RLVR Step-Verifier Hammer'],
      takeaway: 'Chain-of-Thought adds serial reasoning depth, backtracking prunes dead branches, and RLVR enforces step-by-step validity.',
      concept: 'Chain-of-Thought, Tree Backtracking & RLVR Verification',
      nextLabel: 'Claim & Sail to Ch.11',
    },
  },
  ch11: {
    key: 'ch11',
    badgeId: 'badge_guard',
    nextStation: 'ch12',
    baseCoins: 80,
    starCoins: 0,
    firstClearBonus: 0,
    repeatClearCoins: 20,
    repeatStarCoins: 0,
    baseXp: 80,
    partIcon: 'shield',
    unlockedCards: ['hex_verifier', 'ask_first'],
    zh: {
      stationTitle: '第十一章 · 黑曜海关闸通关',
      partName: '紫光防注入安检闸与最小权限锁',
      partDesc: '严格校验 JSON Schema 类型，隔离不可信外部文本并坚持缺证追问。',
      cards: ['MCP 最小权限气闸'],
      takeaway: '工具调用须过强类型 Schema 校验；外部数据绝不能越权变指令，按最小权限授钥匙并在缺少诊断证据时先行追问。',
      concept: '工具调用 Schema、MCP 最小权限与抗提示注入',
      nextLabel: '领奖并启航终章',
    },
    en: {
      stationTitle: 'Ch.11 · Obsidian Customs Airlock Cleared',
      partName: 'UV Injection Scanner & Scoped Airlock',
      partDesc: 'Enforces typed JSON schemas, isolates untrusted text, and gates write actions.',
      cards: ['MCP Least-Privilege Airlock'],
      takeaway: 'Validate JSON Schema types strictly, isolate untrusted data from instructions, enforce least privilege, and ask when evidence is missing.',
      concept: 'Function Calling Schema, MCP Least Privilege & Injection Defense',
      nextLabel: 'Claim & Sail to Final Chapter',
    },
  },
  ch12: {
    key: 'ch12',
    badgeId: 'badge_moe',
    nextStation: null,
    baseCoins: 120,
    starCoins: 0,
    firstClearBonus: 0,
    repeatClearCoins: 30,
    repeatStarCoins: 0,
    baseXp: 120,
    partIcon: 'prism',
    unlockedCards: ['expert_router', 'distill_beam'],
    zh: {
      stationTitle: '第十二章 · 破晓天工港通关',
      partName: '稀疏八塔分流器与离群护环金舵',
      partDesc: 'Top-2 均衡激活专家塔，融合图像块并经软蒸馏与离群保护铸造小词灵。',
      cards: ['破晓毕业词灵徽印'],
      takeaway: '稀疏 MoE 兼顾大容量与低激活开销，图像块投影打通多模态词轨，软标签蒸馏与离群通道保护让端侧 INT4 模型轻巧精准。',
      concept: '稀疏 MoE、软标签蒸馏、离群保护量化与多模态汇流',
      nextLabel: '收下毕业星火币去挑烫金卡框',
    },
    en: {
      stationTitle: 'Ch.12 · Dawn Horizon Forge Cleared',
      partName: 'Sparse MoE Router & Outlier-Shielded Helm',
      partDesc: 'Top-2 routing, 3x3 vision patches, soft distillation, and shielded INT4 minting.',
      cards: ['Dawn Spirit Graduation Seal'],
      takeaway: 'Sparse Top-2 MoE scales capacity efficiently, vision patches share the token rail, and outlier-aware INT4 distillation powers compact agents.',
      concept: 'Sparse Top-2 MoE, Distillation, INT4 Outlier Shield & Vision Patches',
      nextLabel: 'Claim Graduation Coins & Browse Frames',
    },
  },
};

// 奖励页和手牌共用卡名，包含同一关解锁的全部卡牌。
for (const profile of Object.values(STATION_REWARD_PROFILES)) {
  if (!Array.isArray(profile.zh.cards) || profile.zh.cards.length === 0) {
    profile.zh.cards = (profile.unlockedCards || [])
      .map(id => CARD_BY_ID[id] && CARD_BY_ID[id].nameZh)
      .filter(Boolean);
  }
  if (!Array.isArray(profile.en.cards) || profile.en.cards.length === 0) {
    profile.en.cards = (profile.unlockedCards || [])
      .map(id => CARD_BY_ID[id] && CARD_BY_ID[id].nameEn)
      .filter(Boolean);
  }
}

const REWARD_COPY = {
  zh: {
    coinsLabel: '星火币',
    rankPrefix: 'Lv.',
    badgesShort: (done, total) => `徽章 ${done}/${total}`,
    hudAria: '星火币、领航员等级与核心机制徽章墙',
    chestKicker: '闯关成功 · 星火奖励宝箱',
    levelUpTag: (lv, title) => `晋升至 Lv.${lv} ${title}`,
    ledgerBase: '过关基础奖',
    ledgerStar: s => `${s} 星精准加成`,
    ledgerFirst: '首次通关加成',
    ledgerPractice: '复盘练习奖励',
    ledgerTotal: '本关合计入账',
    xpGained: xp => `+${xp} 经验值`,
    secPart: '船体部件与勋章',
    secCards: '本关灵枢卡牌',
    secBadge: '核心机制徽章',
    secTakeaway: '本关核心机制',
    conceptPrefix: '相关概念 · ',
    btnClaimNext: '领奖并前往下一关',
    btnOpenWall: '徽章墙与烫金卡框',
    btnStay: '留在本关',
    drawerTitle: '领航员成就与星火币工坊',
    drawerKicker: '查看已解锁的徽章和各站原理',
    tabBadges: (done, total) => `核心机制徽章墙 (${done}/${total})`,
    tabShop: '星火币换烫金卡框',
    closeBtn: '关闭',
    xpProgress: (cur, next) => (next ? `距下一阶还差 ${Math.max(0, next - cur)} 经验值` : '已达最高阶「破晓造物主」'),
    lockedHint: where => `通关「${where}」即可点亮`,
    unlockedTag: '已掌握',
    lockedTag: '待解锁',
    shopLead: '用星火币兑换卡框。装备后，手牌和造物台会一起换上新卡框。',
    btnBuy: cost => `${cost} 星火币兑换`,
    btnEquip: '立即装备',
    btnEquipped: '当前已装备',
    btnNeedMore: need => `还差 ${need} 星火币`,
    resetBtn: '重置星火币与成就',
    resetConfirm: '再点一次确认重置',
    resetDone: '已重置为见习司炉',
  },
  en: {
    coinsLabel: 'Spark Coins',
    rankPrefix: 'Lv.',
    badgesShort: (done, total) => `Badges ${done}/${total}`,
    hudAria: 'Spark Coins, Navigator Rank, and Mastery Badge Wall',
    chestKicker: 'Stage Clear · Spark Reward Chest',
    levelUpTag: (lv, title) => `Promoted to Lv.${lv} ${title}`,
    ledgerBase: 'Base reward',
    ledgerStar: s => `${s}-Star Precision Bonus`,
    ledgerFirst: 'First-Clear Bonus',
    ledgerPractice: 'Replay Practice Bonus',
    ledgerTotal: 'Total Earned',
    xpGained: xp => `+${xp} XP`,
    secPart: 'Ship parts and medals',
    secCards: 'Spirit cards for this stage',
    secBadge: 'Mechanism badge',
    secTakeaway: 'Core Mechanism Takeaway',
    conceptPrefix: 'Concept · ',
    btnClaimNext: 'Claim Rewards & Next Stage',
    btnOpenWall: 'Badges & Foil Frames',
    btnStay: 'Stay & Explore',
    drawerTitle: 'Navigator Ranks & Spark Coin Shop',
    drawerKicker: 'Review the experiments and concepts behind your badges',
    tabBadges: (done, total) => `Mastery Badges (${done}/${total})`,
    tabShop: 'Gilded Card Frames',
    closeBtn: 'Close',
    xpProgress: (cur, next) => (next ? `${Math.max(0, next - cur)} XP to next rank` : 'Highest rank reached · Dawn Architect'),
    lockedHint: where => `Clear "${where}" to unlock`,
    unlockedTag: 'Mastered',
    lockedTag: 'Locked',
    shopLead: 'Spend Spark Coins on card frames. Equipped frames appear in your hand and at the Forge.',
    btnBuy: cost => `Unlock (${cost} Coins)`,
    btnEquip: 'Equip Frame',
    btnEquipped: 'Equipped',
    btnNeedMore: need => `Need ${need} more`,
    resetBtn: 'Reset Coins & Badges',
    resetConfirm: 'Click again to confirm reset',
    resetDone: 'Progress reset to Apprentice Stoker',
  },
};

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function normalizeRewardStationKey(input, actIdx = 0) {
  if (input && typeof input === 'object') {
    const raw = input.stationKey || input.chapterId || input.destKey || input.key || 'island-1-0';
    const act = Number.isFinite(Number(input.actIdx)) ? Number(input.actIdx) : (Number(input.chapterIdx) || 0);
    return normalizeRewardStationKey(raw, act);
  }
  const s = String(input || 'island-1-0').trim();
  if (STATION_REWARD_PROFILES[s]) return s;
  const lower = s.toLowerCase();
  if (STATION_REWARD_PROFILES[lower]) return lower;
  if (lower === 'island-1' || lower === 'ch1') {
    const a = Math.max(0, Math.min(2, Math.floor(Number(actIdx) || 0)));
    return 'island-1-' + a;
  }
  if (lower === 'ch2') return 'island-1-1';
  if (lower === 'ch3') return 'island-1-2';
  const chMatch = lower.match(/^chapter[-_\s]*(\d{1,2})$/);
  if (chMatch) {
    const padded = 'ch' + String(Number(chMatch[1])).padStart(2, '0');
    if (STATION_REWARD_PROFILES[padded]) return padded;
  }
  return 'island-1-0';
}

export function resolveRank(xp = 0) {
  const safeXp = Math.max(0, Math.floor(Number(xp) || 0));
  let current = RANK_TIERS[0];
  let next = RANK_TIERS[1] || null;
  for (let i = 0; i < RANK_TIERS.length; i++) {
    if (safeXp >= RANK_TIERS[i].minXp) {
      current = RANK_TIERS[i];
      next = RANK_TIERS[i + 1] || null;
    }
  }
  const span = next ? Math.max(1, next.minXp - current.minXp) : 1;
  const pct = next ? Math.min(100, Math.round(((safeXp - current.minXp) / span) * 100)) : 100;
  return { current, next, pct, xp: safeXp };
}

// Inline SVG artwork helpers (0 Unicode emoji, 0 external URLs)
function coinSvg(cls = 'tc-coin-svg') {
  return (
    '<svg class="' + cls + '" viewBox="0 0 28 28" aria-hidden="true">' +
      '<circle cx="14" cy="14" r="12.2" fill="#f7b940" stroke="#7d430d" stroke-width="1.8"/>' +
      '<circle cx="14" cy="14" r="9.2" fill="#ffe68a" stroke="#c87b1a" stroke-width="1.2"/>' +
      '<path d="M14 6.6 L15.9 12.1 L21.4 14 L15.9 15.9 L14 21.4 L12.1 15.9 L6.6 14 L12.1 12.1 Z" fill="#d86812"/>' +
      '<circle cx="14" cy="14" r="2.1" fill="#fff9dc"/>' +
    '</svg>'
  );
}

function starSvg(filled = true) {
  return (
    '<svg class="tc-chest-star-svg' + (filled ? ' is-filled' : ' is-empty') + '" viewBox="0 0 36 36" aria-hidden="true">' +
      '<polygon points="18,3 22.5,12.4 33,13.9 25.3,21.2 27.2,31.6 18,26.6 8.8,31.6 10.7,21.2 3,13.9 13.5,12.4" ' +
        'fill="' + (filled ? '#ffd966' : 'rgba(255,228,170,0.14)') + '" ' +
        'stroke="' + (filled ? '#a05510' : 'rgba(255,220,155,0.45)') + '" stroke-width="2" stroke-linejoin="round"/>' +
      (filled ? '<polygon points="18,8.2 20.5,13.6 26.4,14.5 22.1,18.6 23.2,24.4 18,21.6 12.8,24.4 13.9,18.6 9.6,14.5 15.5,13.6" fill="#fff6c4" opacity="0.72"/>' : '') +
    '</svg>'
  );
}

function rankCrestSvg(level = 1) {
  const accent = (RANK_TIERS[Math.max(0, Math.min(4, level - 1))] || RANK_TIERS[0]).accent;
  return (
    '<svg class="tc-rank-svg" viewBox="0 0 28 28" aria-hidden="true">' +
      '<polygon points="14,2.2 24.4,7.8 24.4,19.4 14,25.8 3.6,19.4 3.6,7.8" fill="#133d3a" stroke="' + accent + '" stroke-width="2" stroke-linejoin="round"/>' +
      '<polygon points="14,6.4 16.4,11.6 22,12.4 17.9,16.2 18.9,21.6 14,18.9 9.1,21.6 10.1,16.2 6,12.4 11.6,11.6" fill="' + accent + '"/>' +
    '</svg>'
  );
}

function iconEmblemSvg(kind = 'lens', color = '#ffcf78') {
  const c = escapeHtml(color);
  const paths = {
    lens:
      '<circle cx="17" cy="17" r="8.5" fill="rgba(255,236,184,0.22)" stroke="' + c + '" stroke-width="2.2"/>' +
      '<path d="M23.5 23.5 L31 31" stroke="' + c + '" stroke-width="3.2" stroke-linecap="round"/>' +
      '<circle cx="17" cy="17" r="3" fill="#fff7d4"/>',
    compass:
      '<circle cx="19" cy="19" r="12" fill="none" stroke="' + c + '" stroke-width="2.2"/>' +
      '<polygon points="19,8 22.4,19 19,21.5 15.6,19" fill="#ffe694"/>' +
      '<polygon points="19,30 22.4,19 19,16.5 15.6,19" fill="' + c + '" opacity="0.65"/>' +
      '<circle cx="19" cy="19" r="2.3" fill="#163c3a" stroke="#fff6d6" stroke-width="1.3"/>',
    airship:
      '<ellipse cx="19" cy="15" rx="11.5" ry="6.2" fill="rgba(127,224,207,0.28)" stroke="' + c + '" stroke-width="2.2"/>' +
      '<path d="M14 21.5 L24 21.5 L22 27.5 L16 27.5 Z" fill="#ffe29e" stroke="#6c3e14" stroke-width="1.4"/>' +
      '<line x1="19" y1="27.5" x2="19" y2="32.5" stroke="' + c + '" stroke-width="2" stroke-linecap="round"/>',
    gears:
      '<circle cx="15" cy="22" r="7.5" fill="none" stroke="' + c + '" stroke-width="2.6"/>' +
      '<circle cx="25.5" cy="13.5" r="5.5" fill="none" stroke="#ffe599" stroke-width="2.2"/>' +
      '<circle cx="15" cy="22" r="2.4" fill="#fff4cf"/>' +
      '<circle cx="25.5" cy="13.5" r="1.8" fill="#fff4cf"/>',
    shield:
      '<polygon points="19,5 30,10.5 30,21.5 19,32 8,21.5 8,10.5" fill="rgba(99,216,156,0.22)" stroke="' + c + '" stroke-width="2.2" stroke-linejoin="round"/>' +
      '<path d="M13.5 19 L17.4 23 L25 14.5" fill="none" stroke="#fff7d4" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
    prism:
      '<polygon points="19,5.5 29,19 19,32.5 9,19" fill="rgba(122,194,255,0.24)" stroke="' + c + '" stroke-width="2.2" stroke-linejoin="round"/>' +
      '<path d="M4 19 H12 M26 14 L34 9 M26 24 L34 29" stroke="#ffe596" stroke-width="2.1" stroke-linecap="round"/>',
    wrench:
      '<path d="M24 9a6.5 6.5 0 0 0-7.8 8.3l-8.2 8.2a2.6 2.6 0 1 0 3.7 3.7l8.2-8.2A6.5 6.5 0 0 0 28.2 13.2l-3.4 3.4-3.6-3.6z" fill="rgba(255,150,118,0.28)" stroke="' + c + '" stroke-width="2" stroke-linejoin="round"/>',
    helm:
      '<circle cx="19" cy="19" r="9.2" fill="none" stroke="' + c + '" stroke-width="2.6"/>' +
      '<circle cx="19" cy="19" r="3.4" fill="#fff3c2"/>' +
      '<path d="M19 5V10 M19 28V33 M5 19H10 M28 19H33 M9 9L13 13 M25 25L29 29 M29 9L25 13 M13 25L9 29" stroke="' + c + '" stroke-width="2.2" stroke-linecap="round"/>',
  };
  return '<svg class="tc-emblem-svg" viewBox="0 0 38 38" aria-hidden="true">' + (paths[kind] || paths.lens) + '</svg>';
}

function treasureChestSvg() {
  return (
    '<svg class="tc-chest-hero-svg" viewBox="0 0 180 138" role="img" aria-hidden="true">' +
      '<defs>' +
        '<radialGradient id="tcChestHalo" cx="50%" cy="54%" r="54%">' +
          '<stop offset="0%" stop-color="#fffce2" stop-opacity="0.96"/>' +
          '<stop offset="36%" stop-color="#ffd86e" stop-opacity="0.62"/>' +
          '<stop offset="72%" stop-color="#ff962e" stop-opacity="0.22"/>' +
          '<stop offset="100%" stop-color="#ff7b1c" stop-opacity="0"/>' +
        '</radialGradient>' +
        '<linearGradient id="tcBeamGrad" x1="0.5" y1="1" x2="0.5" y2="0">' +
          '<stop offset="0%" stop-color="#fff5ba" stop-opacity="0.88"/>' +
          '<stop offset="58%" stop-color="#ffd268" stop-opacity="0.34"/>' +
          '<stop offset="100%" stop-color="#ffae42" stop-opacity="0"/>' +
        '</linearGradient>' +
        '<linearGradient id="tcOakLid" x1="0.15" y1="0" x2="0.85" y2="1">' +
          '<stop offset="0%" stop-color="#b8652c"/>' +
          '<stop offset="48%" stop-color="#844018"/>' +
          '<stop offset="100%" stop-color="#4a1f0a"/>' +
        '</linearGradient>' +
        '<linearGradient id="tcLidInner" x1="0" y1="0" x2="0" y2="1">' +
          '<stop offset="0%" stop-color="#3a1409"/>' +
          '<stop offset="70%" stop-color="#5d2310"/>' +
          '<stop offset="100%" stop-color="#9e4918"/>' +
        '</linearGradient>' +
        '<linearGradient id="tcOakBody" x1="0" y1="0" x2="0.15" y2="1">' +
          '<stop offset="0%" stop-color="#9c5222"/>' +
          '<stop offset="44%" stop-color="#713613"/>' +
          '<stop offset="86%" stop-color="#461e09"/>' +
          '<stop offset="100%" stop-color="#33170b"/>' +
        '</linearGradient>' +
        '<linearGradient id="tcBrassHi" x1="0" y1="0" x2="1" y2="1">' +
          '<stop offset="0%" stop-color="#fff8c8"/>' +
          '<stop offset="32%" stop-color="#f7c85a"/>' +
          '<stop offset="74%" stop-color="#c97e1e"/>' +
          '<stop offset="100%" stop-color="#7f430b"/>' +
        '</linearGradient>' +
        '<linearGradient id="tcBrassBand" x1="0" y1="0" x2="1" y2="0">' +
          '<stop offset="0%" stop-color="#a86216"/>' +
          '<stop offset="35%" stop-color="#ffe89c"/>' +
          '<stop offset="68%" stop-color="#e39f32"/>' +
          '<stop offset="100%" stop-color="#7c420c"/>' +
        '</linearGradient>' +
        '<linearGradient id="tcCrystalGold" x1="0" y1="0" x2="1" y2="1">' +
          '<stop offset="0%" stop-color="#ffffe4"/>' +
          '<stop offset="45%" stop-color="#ffd05b"/>' +
          '<stop offset="100%" stop-color="#d96714"/>' +
        '</linearGradient>' +
        '<linearGradient id="tcCrystalTeal" x1="0" y1="0" x2="1" y2="1">' +
          '<stop offset="0%" stop-color="#ebfffa"/>' +
          '<stop offset="48%" stop-color="#72e6d3"/>' +
          '<stop offset="100%" stop-color="#19786d"/>' +
        '</linearGradient>' +
        '<radialGradient id="tcLootGlow" cx="50%" cy="60%" r="50%">' +
          '<stop offset="0%" stop-color="#fff9cf" stop-opacity="0.95"/>' +
          '<stop offset="62%" stop-color="#ffc34d" stop-opacity="0.52"/>' +
          '<stop offset="100%" stop-color="#ff8c24" stop-opacity="0"/>' +
        '</radialGradient>' +
      '</defs>' +

      // Ground contact shadow & warm volumetric radiant halo
      '<ellipse cx="90" cy="127" rx="58" ry="8" fill="rgba(4,10,18,0.52)"/>' +
      '<circle class="tc-chest-glow" cx="90" cy="68" r="65" fill="url(#tcChestHalo)"/>' +

      // Volumetric golden sunbeam rays bursting upward
      '<g class="tc-chest-beams">' +
        '<polygon points="84,66 96,66 105,4 75,4" fill="url(#tcBeamGrad)"/>' +
        '<polygon points="75,67 84,65 62,8 42,16" fill="url(#tcBeamGrad)" opacity="0.88"/>' +
        '<polygon points="96,65 105,67 138,16 118,8" fill="url(#tcBeamGrad)" opacity="0.88"/>' +
        '<polygon points="66,70 74,66 26,28 14,44" fill="url(#tcBeamGrad)" opacity="0.72"/>' +
        '<polygon points="106,66 114,70 166,44 154,28" fill="url(#tcBeamGrad)" opacity="0.72"/>' +
        '<polygon points="60,74 67,69 8,58 6,72" fill="url(#tcBeamGrad)" opacity="0.48"/>' +
        '<polygon points="113,69 120,74 174,72 172,58" fill="url(#tcBeamGrad)" opacity="0.48"/>' +
      '</g>' +

      // Tilted open curved oak & riveted brass chest lid
      '<g class="tc-chest-lid">' +
        // Outer curved oak dome
        '<path d="M35 56 C37 23 143 23 145 56 L139 62 C136 36 44 36 41 62 Z" fill="url(#tcOakLid)" stroke="url(#tcBrassHi)" stroke-width="2.6" stroke-linejoin="round"/>' +
        // Wood plank highlight arcs on lid
        '<path d="M46 39 C68 29 112 29 134 39" fill="none" stroke="rgba(255,214,152,0.34)" stroke-width="1.6" stroke-linecap="round"/>' +
        // Three curved brass reinforcement straps on lid
        '<path d="M58 29 C56 38 55 48 56 59 L64 59 C63 48 64 38 66 28 Z" fill="url(#tcBrassBand)" stroke="#6e3909" stroke-width="1"/>' +
        '<path d="M114 28 C116 38 117 48 116 59 L124 59 C125 48 124 38 122 29 Z" fill="url(#tcBrassBand)" stroke="#6e3909" stroke-width="1"/>' +
        '<path d="M86 25 L94 25 L95 57 L85 57 Z" fill="url(#tcBrassBand)" stroke="#6e3909" stroke-width="1"/>' +
        // Recessed dark velvet interior of open lid + warm golden bounce-light rim
        '<path d="M39 57 C45 43 135 43 141 57 C136 67 44 67 39 57 Z" fill="url(#tcLidInner)" stroke="url(#tcBrassHi)" stroke-width="2.2"/>' +
        '<path d="M43 58 C64 65 116 65 137 58" fill="none" stroke="#ffd878" stroke-width="1.8" opacity="0.82"/>' +
        // Lid top latch tongue & brass rivets
        '<rect x="85" y="49" width="10" height="8" rx="2.5" fill="url(#tcBrassHi)" stroke="#5e2e07" stroke-width="1.2"/>' +
        '<circle cx="44" cy="48" r="2" fill="#fff2b2" stroke="#6b3708" stroke-width="0.9"/>' +
        '<circle cx="60" cy="36" r="1.9" fill="#fff2b2" stroke="#6b3708" stroke-width="0.9"/>' +
        '<circle cx="120" cy="36" r="1.9" fill="#fff2b2" stroke="#6b3708" stroke-width="0.9"/>' +
        '<circle cx="136" cy="48" r="2" fill="#fff2b2" stroke="#6b3708" stroke-width="0.9"/>' +
      '</g>' +

      // Overflowing treasure mound: inner core glow, faceted spark crystals, and stacked thick coins
      '<g class="tc-chest-loot">' +
        '<ellipse cx="90" cy="67" rx="50" ry="22" fill="url(#tcLootGlow)"/>' +
        // Back-row faceted Spark Crystals jutting out of the chest
        '<g stroke-linejoin="round">' +
          // Left teal observatory crystal
          '<polygon points="62,67 54,47 63,36 72,46 70,67" fill="url(#tcCrystalTeal)" stroke="#14564e" stroke-width="1.3"/>' +
          '<polygon points="63,36 65,50 72,46" fill="#ffffff" opacity="0.52"/>' +
          '<polygon points="54,47 65,50 62,67" fill="#1b8b7d" opacity="0.38"/>' +
          // Right warm coral-amber crystal
          '<polygon points="109,67 110,45 120,37 127,48 119,67" fill="url(#tcCrystalGold)" stroke="#8c3d0b" stroke-width="1.3"/>' +
          '<polygon points="120,37 118,50 127,48" fill="#fffbe0" opacity="0.56"/>' +
          // Center grand Dawn Spark crystal
          '<polygon points="80,68 77,42 90,27 103,42 100,68" fill="url(#tcCrystalGold)" stroke="#8a420a" stroke-width="1.5"/>' +
          '<polygon points="90,27 90,51 103,42" fill="#fffdf0" opacity="0.58"/>' +
          '<polygon points="77,42 90,51 90,27" fill="#ffe48f" opacity="0.45"/>' +
          '<polygon points="77,42 90,51 80,68" fill="#cc5d10" opacity="0.32"/>' +
        '</g>' +
        // Stacked 3D gilded coins overflowing across the chest rim
        '<g>' +
          '<ellipse cx="50" cy="67" rx="10.5" ry="7.2" fill="#d98218" stroke="#783c08" stroke-width="1.3"/>' +
          '<ellipse cx="50" cy="65.2" rx="10.5" ry="6.8" fill="#ffe27a" stroke="#b56512" stroke-width="1.1"/>' +
          '<ellipse cx="67" cy="69" rx="11.5" ry="8" fill="#d98218" stroke="#783c08" stroke-width="1.3"/>' +
          '<ellipse cx="67" cy="67" rx="11.5" ry="7.5" fill="#ffeb99" stroke="#b56512" stroke-width="1.2"/>' +
          '<path d="M67 62.5 L68.3 65.7 L71.8 67 L68.3 68.3 L67 71.5 L65.7 68.3 L62.2 67 L65.7 65.7 Z" fill="#cf6512"/>' +
          '<ellipse cx="113" cy="69" rx="11.5" ry="8" fill="#d98218" stroke="#783c08" stroke-width="1.3"/>' +
          '<ellipse cx="113" cy="67" rx="11.5" ry="7.5" fill="#ffe484" stroke="#b56512" stroke-width="1.2"/>' +
          '<path d="M113 62.5 L114.3 65.7 L117.8 67 L114.3 68.3 L113 71.5 L111.7 68.3 L108.2 67 L111.7 65.7 Z" fill="#cf6512"/>' +
          '<ellipse cx="130" cy="67" rx="10.2" ry="7" fill="#d98218" stroke="#783c08" stroke-width="1.3"/>' +
          '<ellipse cx="130" cy="65.2" rx="10.2" ry="6.6" fill="#ffdf75" stroke="#b56512" stroke-width="1.1"/>' +
          // Center hero upright coin leaning forward
          '<circle cx="90" cy="65" r="11.2" fill="#e08619" stroke="#753a07" stroke-width="1.5"/>' +
          '<circle cx="90" cy="63.6" r="10.6" fill="#fff0a6" stroke="#c47216" stroke-width="1.2"/>' +
          '<circle cx="90" cy="63.6" r="7.6" fill="none" stroke="#d9831a" stroke-width="1"/>' +
          '<path d="M90 57.6 L91.7 61.9 L96 63.6 L91.7 65.3 L90 69.6 L88.3 65.3 L84 63.6 L88.3 61.9 Z" fill="#d46210"/>' +
        '</g>' +
      '</g>' +

      // Sculpted oak chest body with riveted brass straps, side rings, and star escutcheon lock
      '<g class="tc-chest-base">' +
        // Side brass carry handles
        '<path d="M35 86 C26 86 26 102 37 103" fill="none" stroke="url(#tcBrassHi)" stroke-width="3.4" stroke-linecap="round"/>' +
        '<path d="M145 86 C154 86 154 102 143 103" fill="none" stroke="url(#tcBrassHi)" stroke-width="3.4" stroke-linecap="round"/>' +
        // Tapered heavy oak chest box
        '<path d="M34 70 L146 70 L140 117 Q139 124 131 124 L49 124 Q41 124 40 117 Z" fill="url(#tcOakBody)" stroke="url(#tcBrassHi)" stroke-width="2.8" stroke-linejoin="round"/>' +
        // Horizontal wood plank seams & warm top bounce highlight
        '<line x1="37" y1="88" x2="143" y2="88" stroke="#2a1105" stroke-width="1.8" opacity="0.72"/>' +
        '<line x1="37" y1="89.6" x2="143" y2="89.6" stroke="rgba(255,204,132,0.28)" stroke-width="1.1"/>' +
        '<line x1="39" y1="106" x2="141" y2="106" stroke="#2a1105" stroke-width="1.8" opacity="0.72"/>' +
        '<line x1="39" y1="107.6" x2="141" y2="107.6" stroke="rgba(127,224,207,0.18)" stroke-width="1.1"/>' +
        // Top gilded lip molding
        '<rect x="32.5" y="67.5" width="115" height="6.5" rx="3" fill="url(#tcBrassHi)" stroke="#683508" stroke-width="1.3"/>' +
        // Vertical riveted brass straps
        '<path d="M55 74 L65 74 L67 123 L57 123 Z" fill="url(#tcBrassBand)" stroke="#6b3709" stroke-width="1.2"/>' +
        '<path d="M115 74 L125 74 L123 123 L113 123 Z" fill="url(#tcBrassBand)" stroke="#6b3709" stroke-width="1.2"/>' +
        // Corner brass brackets
        '<path d="M35 74 L46 74 L45 84 L36 84 Z" fill="url(#tcBrassHi)" stroke="#6b3709" stroke-width="1"/>' +
        '<path d="M134 74 L145 74 L144 84 L135 84 Z" fill="url(#tcBrassHi)" stroke="#6b3709" stroke-width="1"/>' +
        '<path d="M39.5 113 L49 113 L49.5 123.5 L45 123.5 Q40.5 123 39.5 113 Z" fill="url(#tcBrassHi)" stroke="#6b3709" stroke-width="1"/>' +
        '<path d="M131 113 L140.5 113 Q139.5 123 135 123.5 L130.5 123.5 Z" fill="url(#tcBrassHi)" stroke="#6b3709" stroke-width="1"/>' +
        // Brass rivets with specular dots
        '<g fill="#fff3b8" stroke="#6a3608" stroke-width="0.9">' +
          '<circle cx="60" cy="81" r="2"/><circle cx="61" cy="97" r="2"/><circle cx="62" cy="115" r="2"/>' +
          '<circle cx="120" cy="81" r="2"/><circle cx="119" cy="97" r="2"/><circle cx="118" cy="115" r="2"/>' +
          '<circle cx="41" cy="79" r="1.7"/><circle cx="139" cy="79" r="1.7"/>' +
        '</g>' +
        // Center ornate shield lock escutcheon
        '<path d="M76 72 L104 72 L104 89 C104 98 90 105 90 105 C90 105 76 98 76 89 Z" fill="url(#tcBrassHi)" stroke="#5c2d06" stroke-width="1.8" stroke-linejoin="round"/>' +
        '<path d="M80 75.5 L100 75.5 L100 88 C100 94.5 90 100 90 100 C90 100 80 94.5 80 88 Z" fill="none" stroke="#fff9d2" stroke-width="1.1" opacity="0.82"/>' +
        '<circle cx="90" cy="84" r="3.8" fill="#2c1306" stroke="#fff0ad" stroke-width="1"/>' +
        '<path d="M88.2 86 L91.8 86 L93 94.5 L87 94.5 Z" fill="#2c1306"/>' +
      '</g>' +

      // Floating 4-point starbursts & rising golden dust motes
      '<g class="tc-chest-sparks">' +
        '<path d="M90 8 L92.6 15.8 L100.4 18.4 L92.6 21 L90 28.8 L87.4 21 L79.6 18.4 L87.4 15.8 Z" fill="#fffbe0"/>' +
        '<path d="M45 20 L46.9 25.4 L52.3 27.3 L46.9 29.2 L45 34.6 L43.1 29.2 L37.7 27.3 L43.1 25.4 Z" fill="#ffe68a"/>' +
        '<path d="M136 18 L138.1 23.9 L144 26 L138.1 28.1 L136 34 L133.9 28.1 L128 26 L133.9 23.9 Z" fill="#88f2e0"/>' +
        '<path d="M27 48 L28.4 52 L32.4 53.4 L28.4 54.8 L27 58.8 L25.6 54.8 L21.6 53.4 L25.6 52 Z" fill="#ffd978"/>' +
        '<path d="M153 46 L154.5 50.2 L158.7 51.7 L154.5 53.2 L153 57.4 L151.5 53.2 L147.3 51.7 L151.5 50.2 Z" fill="#fff3b8"/>' +
        '<circle cx="68" cy="22" r="2" fill="#fff8cf" opacity="0.9"/>' +
        '<circle cx="114" cy="20" r="1.8" fill="#ffe28a" opacity="0.88"/>' +
        '<circle cx="36" cy="39" r="1.6" fill="#9ff7e8" opacity="0.82"/>' +
        '<circle cx="145" cy="37" r="1.7" fill="#fff6c4" opacity="0.85"/>' +
      '</g>' +
    '</svg>'
  );
}

function defaultState() {
  return {
    coins: 0,
    xp: 0,
    badges: [],
    clearedStations: {},
    unlockedCosmetics: ['classic_brass'],
    equippedFrame: 'classic_brass',
    totalChestsOpened: 0,
  };
}

export function createRewardSystem(opts = {}) {
  const {
    container = null,
    hudContainer = null,
    getLang = () => 'zh-CN',
    audio = null,
    onEquipCosmetic = null,
    onNextStation = null,
    onStateChange = null,
    initialVisible = true,
  } = opts;

  let state = loadState();
  let visible = !!initialVisible;
  let displayedCoins = state.coins;
  let coinRollRaf = null;
  let coinRollTimer = null;

  let hudWrapEl = null;
  let hudCoinsNumEl = null;
  let hudCoinPillEl = null;
  let overlayRootEl = null;
  let flyLayerEl = null;
  let chestModalEl = null;
  let wallModalEl = null;

  let activeChestPayload = null;
  let wallOpen = false;
  let wallTab = 'badges';
  let resetConfirmArmed = false;

  function loadState() {
    const base = defaultState();
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return base;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return base;
      return {
        coins: Math.max(0, Math.floor(Number(parsed.coins) || 0)),
        xp: Math.max(0, Math.floor(Number(parsed.xp) || 0)),
        badges: Array.isArray(parsed.badges) ? [...new Set(parsed.badges.map(String))] : [],
        clearedStations: parsed.clearedStations && typeof parsed.clearedStations === 'object' ? { ...parsed.clearedStations } : {},
        unlockedCosmetics: Array.isArray(parsed.unlockedCosmetics)
          ? [...new Set(['classic_brass', ...parsed.unlockedCosmetics.map(String)])]
          : ['classic_brass'],
        equippedFrame: CARD_FRAMES.some(f => f.id === parsed.equippedFrame) ? parsed.equippedFrame : 'classic_brass',
        totalChestsOpened: Math.max(0, Math.floor(Number(parsed.totalChestsOpened) || 0)),
      };
    } catch (_) {
      return base;
    }
  }

  function saveState() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {}
    if (typeof onStateChange === 'function') {
      try {
        onStateChange(getState());
      } catch (_) {}
    }
  }

  function langKey() {
    const raw = typeof getLang === 'function' ? getLang() : 'zh-CN';
    return String(raw || '').toLowerCase().startsWith('en') ? 'en' : 'zh';
  }

  function copy() {
    return REWARD_COPY[langKey()] || REWARD_COPY.zh;
  }

  function applyEquippedFrameToDom() {
    if (typeof document === 'undefined' || !document.body) return;
    document.body.dataset.tcCardFrame = state.equippedFrame || 'classic_brass';
  }

  function playUiSound() {
    if (audio && typeof audio.ui === 'function') audio.ui();
  }

  function playCoinSound(count = 6) {
    if (!audio) return;
    if (typeof audio.coinBurst === 'function') audio.coinBurst(count);
    else if (typeof audio.chime === 'function') audio.chime();
  }

  function playVictorySound(stars = 3) {
    if (!audio) return;
    if (typeof audio.rewardVictory === 'function') audio.rewardVictory(stars);
    else if (typeof audio.win === 'function') audio.win();
    else if (typeof audio.chime === 'function') audio.chime();
  }

  function ensureOverlaysMounted() {
    if (overlayRootEl || typeof document === 'undefined') return;
    const host = container || document.body;

    overlayRootEl = document.createElement('div');
    overlayRootEl.className = 'tc-reward-overlays';

    flyLayerEl = document.createElement('div');
    flyLayerEl.className = 'tc-coin-fly-layer';
    flyLayerEl.setAttribute('aria-hidden', 'true');

    chestModalEl = document.createElement('div');
    chestModalEl.className = 'tc-chest-backdrop hidden';
    chestModalEl.setAttribute('role', 'dialog');
    chestModalEl.setAttribute('aria-modal', 'true');

    wallModalEl = document.createElement('div');
    wallModalEl.className = 'tc-badges-backdrop hidden';
    wallModalEl.setAttribute('role', 'dialog');
    wallModalEl.setAttribute('aria-modal', 'true');

    overlayRootEl.appendChild(flyLayerEl);
    overlayRootEl.appendChild(chestModalEl);
    overlayRootEl.appendChild(wallModalEl);
    host.appendChild(overlayRootEl);

    chestModalEl.addEventListener('click', (e) => {
      if (e.target === chestModalEl) {
        playUiSound();
        closeVictoryChest();
      }
    });
    wallModalEl.addEventListener('click', (e) => {
      if (e.target === wallModalEl) {
        playUiSound();
        closeBadgeWall();
      }
    });
  }

  function mountHud(targetEl) {
    if (typeof document === 'undefined') return null;
    if (!hudWrapEl) {
      hudWrapEl = document.createElement('div');
      hudWrapEl.className = 'tc-reward-hud';
    }
    const target = targetEl || hudContainer || document.getElementById('stats') || container || document.body;
    const isFloatingFallback = target === document.body || target === container;
    hudWrapEl.classList.toggle('is-floating', isFloatingFallback);
    if (hudWrapEl.parentNode !== target) {
      target.appendChild(hudWrapEl);
    }
    renderHud();
    return hudWrapEl;
  }

  function syncChestBodyClass(isOpen) {
    if (typeof document === 'undefined' || !document.body) return;
    const active = Boolean(isOpen);
    document.body.classList.toggle('tc-chest-open', active);
    if (hudCoinPillEl) {
      hudCoinPillEl.classList.toggle('is-gold-aura', active);
    }
  }

  function animateCoinsTo(targetVal, rollOpts = {}) {
    const endVal = Math.max(0, Math.floor(Number(targetVal) || 0));
    if (rollOpts.fromValue !== undefined && rollOpts.fromValue !== null && Number.isFinite(Number(rollOpts.fromValue))) {
      displayedCoins = Math.max(0, Math.floor(Number(rollOpts.fromValue)));
      if (hudCoinsNumEl) hudCoinsNumEl.textContent = String(displayedCoins);
    }
    const startVal = displayedCoins;
    if (coinRollRaf && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(coinRollRaf);
      coinRollRaf = null;
    }
    if (coinRollTimer) {
      clearTimeout(coinRollTimer);
      coinRollTimer = null;
    }
    if (startVal === endVal || typeof requestAnimationFrame !== 'function') {
      displayedCoins = endVal;
      if (hudCoinsNumEl) hudCoinsNumEl.textContent = String(endVal);
      if (rollOpts.pulseOnFinish) pulseCoinPill();
      return;
    }
    const dur = Math.max(120, Math.min(360, Math.floor(Number(rollOpts.duration) || 330)));
    const startTs = (typeof performance !== 'undefined' && typeof performance.now === 'function') ? performance.now() : Date.now();
    function finalizeRoll() {
      if (coinRollRaf && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(coinRollRaf);
        coinRollRaf = null;
      }
      if (coinRollTimer) {
        clearTimeout(coinRollTimer);
        coinRollTimer = null;
      }
      displayedCoins = endVal;
      if (hudCoinsNumEl) hudCoinsNumEl.textContent = String(endVal);
      if (rollOpts.pulseOnFinish !== false) pulseCoinPill();
    }
    coinRollTimer = setTimeout(finalizeRoll, dur + 20);
    function tick(now) {
      const cur = Number.isFinite(now) ? now : ((typeof performance !== 'undefined' && typeof performance.now === 'function') ? performance.now() : Date.now());
      const t = Math.min(1, Math.max(0, (cur - startTs) / dur));
      const eased = 1 - Math.pow(1 - t, 3);
      displayedCoins = Math.round(startVal + (endVal - startVal) * eased);
      if (hudCoinsNumEl) hudCoinsNumEl.textContent = String(displayedCoins);
      if (t < 1) {
        coinRollRaf = requestAnimationFrame(tick);
      } else {
        finalizeRoll();
      }
    }
    coinRollRaf = requestAnimationFrame(tick);
  }

  function pulseCoinPill() {
    if (!hudCoinPillEl) return;
    hudCoinPillEl.classList.remove('is-pop');
    // Force reflow to restart pop animation cleanly
    void hudCoinPillEl.offsetWidth;
    hudCoinPillEl.classList.add('is-pop');
  }

  function renderHud() {
    if (!hudWrapEl) return;
    const c = copy();
    const lk = langKey();
    const rk = resolveRank(state.xp);
    const rankTitle = rk.current[lk] || rk.current.zh;
    const badgeCount = state.badges.length;

    hudWrapEl.classList.toggle('hidden', !visible);
    hudWrapEl.setAttribute('aria-label', c.hudAria);
    hudWrapEl.innerHTML =
      '<button type="button" class="tc-hud-coin-pill" data-rw-open="shop" title="' + escapeHtml(c.tabShop) + '">' +
        coinSvg('tc-hud-coin-ico') +
        '<span class="tc-hud-coin-num">' + escapeHtml(String(displayedCoins)) + '</span>' +
      '</button>' +
      '<button type="button" class="tc-hud-rank-pill" data-rw-open="badges" title="' + escapeHtml(c.tabBadges(badgeCount, MASTERY_BADGES.length)) + '">' +
        rankCrestSvg(rk.current.level) +
        '<span class="tc-hud-rank-meta">' +
          '<span class="tc-hud-rank-top">' +
            '<strong>' + escapeHtml(c.rankPrefix + rk.current.level + ' ' + rankTitle) + '</strong>' +
            '<span class="tc-hud-badge-cnt">' + escapeHtml(badgeCount + '/' + MASTERY_BADGES.length) + '</span>' +
          '</span>' +
          '<span class="tc-hud-xp-bar"><span class="tc-hud-xp-fill" style="width:' + rk.pct + '%"></span></span>' +
        '</span>' +
      '</button>';

    hudCoinPillEl = hudWrapEl.querySelector('.tc-hud-coin-pill');
    hudCoinsNumEl = hudWrapEl.querySelector('.tc-hud-coin-num');
    if (hudCoinPillEl && activeChestPayload && chestModalEl && !chestModalEl.classList.contains('hidden')) {
      hudCoinPillEl.classList.add('is-gold-aura');
    }

    hudWrapEl.querySelectorAll('[data-rw-open]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        playUiSound();
        const tab = btn.getAttribute('data-rw-open') || 'badges';
        openBadgeWall(tab);
      });
    });
  }

  function launchCoinBurst(burstOpts = {}) {
    ensureOverlaysMounted();
    const count = Math.max(4, Math.min(24, Math.floor(Number(burstOpts.count) || 14)));
    if (!burstOpts.silent) playCoinSound(count);

    const reduceMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (reduceMotion || !flyLayerEl || typeof window === 'undefined') {
      pulseCoinPill();
      animateCoinsTo(state.coins);
      return;
    }

    const vw = window.innerWidth || 1280;
    const vh = window.innerHeight || 720;
    const fromRect = burstOpts.fromRect || {
      left: vw * 0.5 - 30,
      top: vh * 0.45 - 20,
      width: 60,
      height: 40,
    };
    const startX = fromRect.left + (fromRect.width || 0) * 0.5;
    const startY = fromRect.top + (fromRect.height || 0) * 0.5;

    let endX = vw - 140;
    let endY = 26;
    if (hudCoinPillEl && typeof hudCoinPillEl.getBoundingClientRect === 'function') {
      const r = hudCoinPillEl.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        endX = r.left + r.width * 0.5;
        endY = r.top + r.height * 0.5;
      }
    }

    let arrived = 0;
    const fastArrival = Boolean(burstOpts.fastArrival);
    for (let i = 0; i < count; i++) {
      const el = document.createElement('div');
      el.className = 'tc-fly-coin';
      el.innerHTML = coinSvg('tc-fly-coin-svg');
      flyLayerEl.appendChild(el);

      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
      const spread = 36 + Math.random() * 64;
      const ctrlX = startX + Math.cos(angle) * spread + (endX - startX) * 0.35;
      const ctrlY = Math.min(startY, endY) - 44 - Math.random() * 76;
      const delay = fastArrival ? i * 22 : i * 28;
      const dur = fastArrival ? (320 + (i % 4) * 65) : (480 + Math.random() * 180);

      const born = performance.now() + delay;
      function step(now) {
        const elapsed = now - born;
        if (elapsed < 0) {
          requestAnimationFrame(step);
          return;
        }
        const rawT = Math.min(1, elapsed / dur);
        // Smooth ease-in-out cubic
        const t = rawT < 0.5 ? 2 * rawT * rawT : 1 - Math.pow(-2 * rawT + 2, 2) / 2;
        const omt = 1 - t;
        const x = omt * omt * startX + 2 * omt * t * ctrlX + t * t * endX;
        const y = omt * omt * startY + 2 * omt * t * ctrlY + t * t * endY;
        const scale = rawT < 0.16 ? (0.4 + rawT * 4.2) : (1.06 - rawT * 0.36);
        const rot = rawT * 540;
        const opacity = rawT > 0.88 ? Math.max(0, (1 - rawT) / 0.12) : 1;
        el.style.transform = `translate3d(${x - 14}px, ${y - 14}px, 0) scale(${scale.toFixed(3)}) rotate(${rot.toFixed(1)}deg)`;
        el.style.opacity = opacity.toFixed(3);

        if (rawT < 1) {
          requestAnimationFrame(step);
        } else {
          if (el.parentNode) el.parentNode.removeChild(el);
          arrived += 1;
          if (arrived === 1 || arrived === Math.ceil(count / 2) || arrived === count) {
            pulseCoinPill();
          }
          if (arrived === count && !burstOpts.skipFinalRoll && displayedCoins !== state.coins) {
            animateCoinsTo(state.coins);
          }
        }
      }
      requestAnimationFrame(step);
    }
  }

  function addCoins(amount, addOpts = {}) {
    const delta = Math.floor(Number(amount) || 0);
    if (delta === 0) return state.coins;
    state.coins = Math.max(0, state.coins + delta);
    saveState();
    if (delta > 0 && addOpts.animate !== false) {
      launchCoinBurst({
        count: Math.min(18, Math.max(6, Math.round(delta / 10))),
        fromRect: addOpts.fromRect,
        silent: addOpts.silent,
      });
    } else {
      animateCoinsTo(state.coins);
    }
    return state.coins;
  }

  function addXp(amount) {
    const delta = Math.max(0, Math.floor(Number(amount) || 0));
    const before = resolveRank(state.xp);
    state.xp += delta;
    const after = resolveRank(state.xp);
    saveState();
    renderHud();
    return {
      before: before.current,
      after: after.current,
      leveledUp: after.current.level > before.current.level,
      totalXp: state.xp,
    };
  }

  function unlockBadge(badgeId) {
    if (!MASTERY_BADGES.some(b => b.id === badgeId)) return false;
    if (state.badges.includes(badgeId)) return false;
    state.badges.push(badgeId);
    saveState();
    renderHud();
    return true;
  }

  function equipFrame(frameId) {
    const frame = CARD_FRAMES.find(f => f.id === frameId);
    if (!frame) return false;
    if (!state.unlockedCosmetics.includes(frameId)) return false;
    state.equippedFrame = frameId;
    applyEquippedFrameToDom();
    saveState();
    if (typeof onEquipCosmetic === 'function') {
      try {
        onEquipCosmetic({ type: 'cardFrame', id: frameId, frame });
      } catch (_) {}
    }
    if (wallOpen) renderBadgeWall();
    return true;
  }

  function purchaseFrame(frameId) {
    const frame = CARD_FRAMES.find(f => f.id === frameId);
    if (!frame) return { ok: false, reason: 'not_found' };
    if (state.unlockedCosmetics.includes(frameId)) {
      equipFrame(frameId);
      return { ok: true, alreadyOwned: true, coins: state.coins };
    }
    if (state.coins < frame.cost) {
      return { ok: false, reason: 'insufficient_coins', needed: frame.cost - state.coins };
    }
    state.coins -= frame.cost;
    state.unlockedCosmetics.push(frameId);
    state.equippedFrame = frameId;
    applyEquippedFrameToDom();
    saveState();
    animateCoinsTo(state.coins);
    playCoinSound(8);
    if (typeof onEquipCosmetic === 'function') {
      try {
        onEquipCosmetic({ type: 'cardFrame', id: frameId, frame, purchased: true });
      } catch (_) {}
    }
    renderHud();
    if (wallOpen) renderBadgeWall();
    return { ok: true, purchased: true, coins: state.coins };
  }

  function renderVictoryChest() {
    ensureOverlaysMounted();
    if (!chestModalEl || !activeChestPayload) return;

    const c = copy();
    const lk = langKey();
    const data = activeChestPayload;
    const stars = Math.max(1, Math.min(3, Math.floor(Number(data.stars) || 3)));

    const starsHtml =
      '<div class="tc-chest-stars" aria-label="' + stars + '/3">' +
        starSvg(stars >= 1) + starSvg(stars >= 2) + starSvg(stars >= 3) +
      '</div>';

    const levelUpHtml = data.leveledUp && data.rankAfter
      ? '<div class="tc-chest-levelup">' +
          rankCrestSvg(data.rankAfter.level) +
          '<span>' + escapeHtml(c.levelUpTag(data.rankAfter.level, data.rankAfter[lk] || data.rankAfter.zh)) + '</span>' +
        '</div>'
      : '';

    const ledgerRows = (data.breakdown || []).map(row =>
      '<div class="tc-ledger-row">' +
        '<span>' + escapeHtml(row.label) + '</span>' +
        '<strong>+' + escapeHtml(String(row.coins)) + '</strong>' +
      '</div>'
    ).join('');

    const cardsHtml = (data.cards || []).map(name =>
      '<span class="tc-chest-card-pill">' + escapeHtml(name) + '</span>'
    ).join('');

    const badgeObj = data.badgeId ? MASTERY_BADGES.find(b => b.id === data.badgeId) : null;
    const badgeInfo = badgeObj ? (badgeObj[lk] || badgeObj.zh) : null;
    const badgeHtml = badgeObj && badgeInfo
      ? '<div class="tc-chest-reward-box is-badge">' +
          '<div class="tc-chest-box-k">' + escapeHtml(c.secBadge) + '</div>' +
          '<div class="tc-chest-box-row">' +
            '<span class="tc-chest-emblem">' + iconEmblemSvg(badgeObj.icon, badgeObj.color) + '</span>' +
            '<div class="tc-chest-box-txt">' +
              '<strong>' + escapeHtml(badgeInfo.name) + '</strong>' +
              '<span>' + escapeHtml(badgeInfo.summary) + '</span>' +
            '</div>' +
          '</div>' +
        '</div>'
      : '';

    chestModalEl.innerHTML =
      '<div class="tc-chest-sheet">' +
        '<div class="tc-chest-top">' +
          '<div class="tc-chest-kicker">' + escapeHtml(c.chestKicker) + '</div>' +
          '<h2 class="tc-chest-title">' + escapeHtml(data.stationTitle) + '</h2>' +
          treasureChestSvg() +
          starsHtml +
          levelUpHtml +
        '</div>' +
        '<div class="tc-chest-body">' +
          '<div class="tc-chest-ledger">' +
            ledgerRows +
            '<div class="tc-ledger-total">' +
              '<span class="tc-ledger-total-k">' + escapeHtml(c.ledgerTotal) + '</span>' +
              '<span class="tc-ledger-total-v">' +
                coinSvg('tc-ledger-coin-svg') +
                '<strong>+' + escapeHtml(String(data.coinsEarned)) + ' ' + escapeHtml(c.coinsLabel) + '</strong>' +
                '<em class="tc-ledger-xp">' + escapeHtml(c.xpGained(data.xpEarned)) + '</em>' +
              '</span>' +
            '</div>' +
          '</div>' +
          '<div class="tc-chest-grid">' +
            '<div class="tc-chest-reward-box">' +
              '<div class="tc-chest-box-k">' + escapeHtml(c.secPart) + '</div>' +
              '<div class="tc-chest-box-row">' +
                '<span class="tc-chest-emblem">' + iconEmblemSvg(data.partIcon || 'lens', '#ffcf78') + '</span>' +
                '<div class="tc-chest-box-txt">' +
                  '<strong>' + escapeHtml(data.partName) + '</strong>' +
                  '<span>' + escapeHtml(data.partDesc) + '</span>' +
                '</div>' +
              '</div>' +
            '</div>' +
            '<div class="tc-chest-reward-box">' +
              '<div class="tc-chest-box-k">' + escapeHtml(c.secCards) + '</div>' +
              '<div class="tc-chest-cards-wrap">' + cardsHtml + '</div>' +
            '</div>' +
          '</div>' +
          badgeHtml +
          '<div class="tc-chest-takeaway">' +
            '<div class="tc-takeaway-k">' + escapeHtml(c.secTakeaway) + '</div>' +
            '<p class="tc-takeaway-p">' + escapeHtml(data.takeaway) + '</p>' +
            (data.concept ? '<div class="tc-takeaway-concept">' + escapeHtml(c.conceptPrefix + data.concept) + '</div>' : '') +
          '</div>' +
        '</div>' +
        '<div class="tc-chest-foot">' +
          '<button type="button" class="tc-rw-btn tc-rw-btn-primary" data-chest-act="claim-next">' +
            coinSvg('tc-btn-coin-svg') +
            '<span>' + escapeHtml(data.nextLabel || c.btnClaimNext) + '</span>' +
          '</button>' +
          '<div class="tc-chest-subactions">' +
            '<button type="button" class="tc-rw-btn tc-rw-btn-ghost" data-chest-act="open-wall">' + escapeHtml(c.btnOpenWall) + '</button>' +
            '<button type="button" class="tc-rw-btn tc-rw-btn-ghost" data-chest-act="stay">' + escapeHtml(c.btnStay) + '</button>' +
          '</div>' +
        '</div>' +
      '</div>';

    chestModalEl.classList.remove('hidden');
    syncChestBodyClass(true);

    const claimBtn = chestModalEl.querySelector('[data-chest-act="claim-next"]');
    if (claimBtn) {
      claimBtn.addEventListener('click', () => {
        const rect = claimBtn.getBoundingClientRect();
        const payload = activeChestPayload;
        launchCoinBurst({ count: 16, fromRect: rect });
        closeVictoryChest();
        if (payload && !payload.nextStation) {
          openBadgeWall('shop');
        }
        if (typeof onNextStation === 'function' && payload) {
          try {
            onNextStation({
              fromStation: payload.stationKey,
              nextStation: payload.nextStation,
              stars: payload.stars,
              coinsEarned: payload.coinsEarned,
            });
          } catch (_) {}
        }
      });
    }

    const wallBtn = chestModalEl.querySelector('[data-chest-act="open-wall"]');
    if (wallBtn) {
      wallBtn.addEventListener('click', () => {
        playUiSound();
        closeVictoryChest();
        openBadgeWall('badges');
      });
    }

    const stayBtn = chestModalEl.querySelector('[data-chest-act="stay"]');
    if (stayBtn) {
      stayBtn.addEventListener('click', () => {
        playUiSound();
        closeVictoryChest();
      });
    }
  }

  function closeVictoryChest() {
    activeChestPayload = null;
    if (chestModalEl) chestModalEl.classList.add('hidden');
    syncChestBodyClass(false);
  }

  function awardStageClear(payload = {}) {
    const key = normalizeRewardStationKey(payload.stationKey || payload.chapterId || payload.destKey || payload, payload.actIdx);
    const profile = STATION_REWARD_PROFILES[key] || STATION_REWARD_PROFILES['island-1-0'];
    const lk = langKey();
    const profText = profile[lk] || profile.zh;
    const c = copy();
    const stars = Math.max(1, Math.min(3, Math.floor(Number(payload.stars) || 3)));

    const prevRecord = state.clearedStations[key];
    const isFirstClear = !prevRecord;

    const baseCoins = Number.isFinite(Number(payload.baseCoins)) ? Number(payload.baseCoins) : profile.baseCoins;
    const starBonus = Number.isFinite(Number(payload.starCoins)) ? Number(payload.starCoins) : stars * profile.starCoins;
    const firstBonus = isFirstClear ? profile.firstClearBonus : 0;

    let coinsEarned = 0;
    let xpEarned = 0;
    const breakdown = [];

    if (isFirstClear) {
      coinsEarned = Number.isFinite(Number(payload.coinsEarned))
        ? Math.max(0, Math.floor(Number(payload.coinsEarned)))
        : (baseCoins + starBonus + firstBonus);
      xpEarned = profile.baseXp + stars * 15;
      breakdown.push({ label: c.ledgerBase, coins: baseCoins });
      if (starBonus > 0) breakdown.push({ label: c.ledgerStar(stars), coins: starBonus });
      if (firstBonus > 0) breakdown.push({ label: c.ledgerFirst, coins: firstBonus });
    } else {
      const improvedStars = Math.max(0, stars - (prevRecord.stars || 0));
      const practiceBase = Number.isFinite(Number(profile.repeatClearCoins)) ? Number(profile.repeatClearCoins) : 25;
      const practiceStarUnit = Number.isFinite(Number(profile.repeatStarCoins)) ? Number(profile.repeatStarCoins) : 25;
      const practiceStarGain = improvedStars * practiceStarUnit;
      const practiceCoins = Number.isFinite(Number(payload.coinsEarned))
        ? Math.max(0, Math.floor(Number(payload.coinsEarned)))
        : (practiceBase + practiceStarGain);
      coinsEarned = practiceCoins;
      xpEarned = 25 + improvedStars * 20;
      breakdown.push({ label: c.ledgerPractice, coins: practiceBase });
      if (practiceStarGain > 0) breakdown.push({ label: c.ledgerStar(stars), coins: practiceStarGain });
    }

    const coinsBefore = state.coins;
    const rankBefore = resolveRank(state.xp).current;
    state.coins += coinsEarned;
    state.xp += xpEarned;
    state.totalChestsOpened += 1;
    state.clearedStations[key] = {
      stars: Math.max(stars, (prevRecord && prevRecord.stars) || 0),
      bestCoins: Math.max(coinsEarned, (prevRecord && prevRecord.bestCoins) || 0),
      clearedAt: Date.now(),
    };

    const badgeId = payload.badgeId || profile.badgeId;
    const badgeUnlocked = badgeId ? unlockBadge(badgeId) : false;
    const rankAfter = resolveRank(state.xp).current;
    const leveledUp = rankAfter.level > rankBefore.level;

    saveState();
    renderHud();

    const chestData = {
      stationKey: key,
      stars,
      coinsBefore,
      coinsEarned,
      xpEarned,
      breakdown,
      rankBefore,
      rankAfter,
      leveledUp,
      badgeId: badgeUnlocked ? badgeId : (isFirstClear ? badgeId : null),
      badgeUnlocked,
      stationTitle: payload.stationTitle || profText.stationTitle,
      partName: payload.partName || profText.partName,
      partDesc: payload.partDesc || profText.partDesc,
      partIcon: payload.partIcon || profile.partIcon,
      cards: Array.isArray(payload.cards) && payload.cards.length ? payload.cards : profText.cards,
      takeaway: payload.takeaway || profText.takeaway,
      concept: payload.concept || profText.concept,
      nextStation: payload.nextStation !== undefined ? payload.nextStation : profile.nextStation,
      nextLabel: payload.nextLabel || profText.nextLabel,
    };

    if (payload.showModal !== false) {
      showVictoryChest(chestData);
    } else {
      animateCoinsTo(state.coins, { duration: 330, fromValue: coinsBefore });
      launchCoinBurst({ count: 14, fromRect: payload.fromRect, fastArrival: true, skipFinalRoll: true });
    }

    return {
      ...chestData,
      isFirstClear,
      totalCoins: state.coins,
      totalXp: state.xp,
    };
  }

  function showVictoryChest(payload = {}) {
    const key = normalizeRewardStationKey(payload.stationKey || payload.destKey || 'island-1-0', payload.actIdx);
    const profile = STATION_REWARD_PROFILES[key] || STATION_REWARD_PROFILES['island-1-0'];
    const lk = langKey();
    const profText = profile[lk] || profile.zh;
    const c = copy();
    const stars = Math.max(1, Math.min(3, Math.floor(Number(payload.stars) || 3)));
    const coinsEarned = Number.isFinite(Number(payload.coinsEarned))
      ? Number(payload.coinsEarned)
      : profile.baseCoins + stars * profile.starCoins;
    const xpEarned = Number.isFinite(Number(payload.xpEarned)) ? Number(payload.xpEarned) : profile.baseXp;

    activeChestPayload = {
      stationKey: key,
      stars,
      coinsEarned,
      xpEarned,
      breakdown: Array.isArray(payload.breakdown) && payload.breakdown.length
        ? payload.breakdown
        : [{ label: c.ledgerBase, coins: coinsEarned }],
      rankBefore: payload.rankBefore || resolveRank(state.xp).current,
      rankAfter: payload.rankAfter || resolveRank(state.xp).current,
      leveledUp: !!payload.leveledUp,
      badgeId: payload.badgeId !== undefined ? payload.badgeId : profile.badgeId,
      stationTitle: payload.stationTitle || profText.stationTitle,
      partName: payload.partName || profText.partName,
      partDesc: payload.partDesc || profText.partDesc,
      partIcon: payload.partIcon || profile.partIcon,
      cards: Array.isArray(payload.cards) && payload.cards.length ? payload.cards : profText.cards,
      takeaway: payload.takeaway || profText.takeaway,
      concept: payload.concept || profText.concept,
      nextStation: payload.nextStation !== undefined ? payload.nextStation : profile.nextStation,
      nextLabel: payload.nextLabel || profText.nextLabel,
    };

    playVictorySound(stars);
    renderVictoryChest();
    const rollFrom = Number.isFinite(Number(payload.coinsBefore))
      ? Number(payload.coinsBefore)
      : displayedCoins;
    animateCoinsTo(state.coins, { duration: 330, fromValue: rollFrom });
    const heroSvgEl = chestModalEl ? chestModalEl.querySelector('.tc-chest-hero-svg') : null;
    const heroRect = (heroSvgEl && typeof heroSvgEl.getBoundingClientRect === 'function')
      ? heroSvgEl.getBoundingClientRect()
      : null;
    const validRect = (heroRect && heroRect.width > 0 && heroRect.height > 0) ? heroRect : undefined;
    launchCoinBurst({ count: 14, silent: true, fromRect: validRect, fastArrival: true, skipFinalRoll: true });
  }

  function renderBadgeWall() {
    ensureOverlaysMounted();
    if (!wallModalEl || !wallOpen) return;
    const c = copy();
    const lk = langKey();
    const rk = resolveRank(state.xp);
    const doneCount = state.badges.length;

    let bodyHtml = '';
    if (wallTab === 'badges') {
      const rankRailHtml = RANK_TIERS.map(tier => {
        const reached = state.xp >= tier.minXp;
        const isCurrent = tier.level === rk.current.level;
        return (
          '<div class="tc-rank-node' + (reached ? ' is-reached' : '') + (isCurrent ? ' is-current' : '') + '">' +
            rankCrestSvg(tier.level) +
            '<span class="tc-rank-node-lv">Lv.' + tier.level + '</span>' +
            '<span class="tc-rank-node-name">' + escapeHtml(tier[lk] || tier.zh) + '</span>' +
          '</div>'
        );
      }).join('');

      const badgesGridHtml = MASTERY_BADGES.map(b => {
        const owned = state.badges.includes(b.id);
        const info = b[lk] || b.zh;
        return (
          '<div class="tc-badge-card' + (owned ? ' is-owned' : ' is-locked') + '">' +
            '<div class="tc-badge-head">' +
              '<span class="tc-badge-emblem">' + iconEmblemSvg(b.icon, owned ? b.color : '#8da2a0') + '</span>' +
              '<span class="tc-badge-status">' + escapeHtml(owned ? c.unlockedTag : c.lockedTag) + '</span>' +
            '</div>' +
            '<div class="tc-badge-name">' + escapeHtml(info.name) + '</div>' +
            '<div class="tc-badge-where">' + escapeHtml(info.where) + '</div>' +
            '<p class="tc-badge-desc">' + escapeHtml(owned ? info.summary : c.lockedHint(info.where)) + '</p>' +
            (owned ? '<div class="tc-badge-concept">' + escapeHtml(info.concept) + '</div>' : '') +
          '</div>'
        );
      }).join('');

      bodyHtml =
        '<div class="tc-rank-hero">' +
          '<div class="tc-rank-hero-top">' +
            '<strong>' + escapeHtml(c.rankPrefix + rk.current.level + ' ' + (rk.current[lk] || rk.current.zh)) + '</strong>' +
            '<span>' + escapeHtml(c.xpProgress(state.xp, rk.next ? rk.next.minXp : null)) + '</span>' +
          '</div>' +
          '<div class="tc-rank-xp-track"><div class="tc-rank-xp-fill" style="width:' + rk.pct + '%"></div></div>' +
          '<div class="tc-rank-rail">' + rankRailHtml + '</div>' +
        '</div>' +
        '<div class="tc-badges-grid">' + badgesGridHtml + '</div>' +
        '<div class="tc-wall-reset-row">' +
          '<button type="button" class="tc-rw-btn tc-rw-btn-danger" data-wall-act="reset">' +
            escapeHtml(resetConfirmArmed ? c.resetConfirm : c.resetBtn) +
          '</button>' +
        '</div>';
    } else {
      const framesGridHtml = CARD_FRAMES.map(frame => {
        const info = frame[lk] || frame.zh;
        const owned = state.unlockedCosmetics.includes(frame.id);
        const equipped = state.equippedFrame === frame.id;
        const affordable = state.coins >= frame.cost;
        let btnLabel = c.btnBuy(frame.cost);
        let btnClass = 'tc-rw-btn tc-rw-btn-primary';
        let disabled = false;

        if (equipped) {
          btnLabel = c.btnEquipped;
          btnClass = 'tc-rw-btn tc-rw-btn-equipped';
          disabled = true;
        } else if (owned) {
          btnLabel = c.btnEquip;
          btnClass = 'tc-rw-btn tc-rw-btn-accent';
        } else if (!affordable) {
          btnLabel = c.btnNeedMore(frame.cost - state.coins);
          btnClass = 'tc-rw-btn tc-rw-btn-ghost';
          disabled = true;
        }

        return (
          '<div class="tc-frame-card' + (equipped ? ' is-equipped' : '') + '">' +
            '<div class="tc-frame-preview tc-frame-preview-' + escapeHtml(frame.id) + '">' +
              '<div class="tc-frame-mini-card">' +
                '<div class="tc-frame-mini-swatch" style="background:' + frame.swatch + '"></div>' +
                '<div class="tc-frame-mini-sigil">' + iconEmblemSvg('helm', '#8a521b') + '</div>' +
              '</div>' +
            '</div>' +
            '<div class="tc-frame-info">' +
              '<strong>' + escapeHtml(info.name) + '</strong>' +
              '<p>' + escapeHtml(info.desc) + '</p>' +
              '<button type="button" class="' + btnClass + '" data-frame-id="' + escapeHtml(frame.id) + '"' + (disabled ? ' disabled' : '') + '>' +
                escapeHtml(btnLabel) +
              '</button>' +
            '</div>' +
          '</div>'
        );
      }).join('');

      bodyHtml =
        '<div class="tc-shop-banner">' +
          '<p>' + escapeHtml(c.shopLead) + '</p>' +
          '<div class="tc-shop-balance">' + coinSvg('tc-ledger-coin-svg') + '<strong>' + escapeHtml(String(state.coins)) + ' ' + escapeHtml(c.coinsLabel) + '</strong></div>' +
        '</div>' +
        '<div class="tc-frames-grid">' + framesGridHtml + '</div>';
    }

    wallModalEl.innerHTML =
      '<div class="tc-badges-sheet">' +
        '<div class="tc-badges-head">' +
          '<div>' +
            '<div class="tc-chest-kicker">' + escapeHtml(c.drawerKicker) + '</div>' +
            '<h2>' + escapeHtml(c.drawerTitle) + '</h2>' +
          '</div>' +
          '<button type="button" class="tc-rw-btn tc-rw-btn-ghost" data-wall-act="close">' + escapeHtml(c.closeBtn) + '</button>' +
        '</div>' +
        '<div class="tc-badges-tabs" role="tablist">' +
          '<button type="button" role="tab" class="tc-wall-tab' + (wallTab === 'badges' ? ' is-active' : '') + '" data-wall-tab="badges">' +
            escapeHtml(c.tabBadges(doneCount, MASTERY_BADGES.length)) +
          '</button>' +
          '<button type="button" role="tab" class="tc-wall-tab' + (wallTab === 'shop' ? ' is-active' : '') + '" data-wall-tab="shop">' +
            escapeHtml(c.tabShop) +
          '</button>' +
        '</div>' +
        '<div class="tc-badges-body">' + bodyHtml + '</div>' +
      '</div>';

    wallModalEl.classList.remove('hidden');

    wallModalEl.querySelectorAll('[data-wall-tab]').forEach(btn => {
      btn.addEventListener('click', () => {
        playUiSound();
        resetConfirmArmed = false;
        wallTab = btn.getAttribute('data-wall-tab') || 'badges';
        renderBadgeWall();
      });
    });

    const closeBtn = wallModalEl.querySelector('[data-wall-act="close"]');
    if (closeBtn) {
      closeBtn.addEventListener('click', () => {
        playUiSound();
        closeBadgeWall();
      });
    }

    const resetBtn = wallModalEl.querySelector('[data-wall-act="reset"]');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        playUiSound();
        if (!resetConfirmArmed) {
          resetConfirmArmed = true;
          renderBadgeWall();
        } else {
          resetConfirmArmed = false;
          resetProgress();
          renderBadgeWall();
        }
      });
    }

    wallModalEl.querySelectorAll('[data-frame-id]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-frame-id');
        if (!id) return;
        if (state.unlockedCosmetics.includes(id)) {
          playUiSound();
          equipFrame(id);
        } else {
          purchaseFrame(id);
        }
      });
    });
  }

  function openBadgeWall(tab = 'badges') {
    wallOpen = true;
    wallTab = tab === 'shop' ? 'shop' : 'badges';
    resetConfirmArmed = false;
    renderBadgeWall();
  }

  function openShop() {
    openBadgeWall('shop');
  }

  function closeBadgeWall() {
    wallOpen = false;
    resetConfirmArmed = false;
    if (wallModalEl) wallModalEl.classList.add('hidden');
  }

  function setVisible(nextVisible) {
    visible = !!nextVisible;
    renderHud();
  }

  function refreshLanguage() {
    renderHud();
    if (activeChestPayload) renderVictoryChest();
    if (wallOpen) renderBadgeWall();
  }

  function resetProgress() {
    if (coinRollRaf && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(coinRollRaf);
      coinRollRaf = null;
    }
    if (coinRollTimer) {
      clearTimeout(coinRollTimer);
      coinRollTimer = null;
    }
    syncChestBodyClass(false);
    state = defaultState();
    displayedCoins = 0;
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch (_) {}
    applyEquippedFrameToDom();
    saveState();
    renderHud();
    if (typeof onEquipCosmetic === 'function') {
      try {
        onEquipCosmetic({ type: 'cardFrame', id: 'classic_brass', frame: CARD_FRAMES[0] });
      } catch (_) {}
    }
    return getState();
  }

  function getState() {
    const rk = resolveRank(state.xp);
    return {
      coins: state.coins,
      xp: state.xp,
      rank: rk.current,
      nextRank: rk.next,
      xpProgress: rk.pct,
      badges: [...state.badges],
      clearedStations: { ...state.clearedStations },
      unlockedCosmetics: [...state.unlockedCosmetics],
      equippedFrame: state.equippedFrame,
      totalChestsOpened: state.totalChestsOpened,
    };
  }

  function destroy() {
    if (coinRollRaf && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(coinRollRaf);
      coinRollRaf = null;
    }
    if (coinRollTimer) {
      clearTimeout(coinRollTimer);
      coinRollTimer = null;
    }
    syncChestBodyClass(false);
    if (hudWrapEl && hudWrapEl.parentNode) hudWrapEl.parentNode.removeChild(hudWrapEl);
    if (overlayRootEl && overlayRootEl.parentNode) overlayRootEl.parentNode.removeChild(overlayRootEl);
    hudWrapEl = null;
    overlayRootEl = null;
    flyLayerEl = null;
    chestModalEl = null;
    wallModalEl = null;
  }

  applyEquippedFrameToDom();
  ensureOverlaysMounted();
  if (hudContainer) mountHud(hudContainer);

  return {
    mountHud,
    awardStageClear,
    showVictoryChest,
    closeVictoryChest,
    addCoins,
    addXp,
    unlockBadge,
    purchaseFrame,
    equipFrame,
    launchCoinBurst,
    openBadgeWall,
    openShop,
    closeBadgeWall,
    show: () => setVisible(true),
    hide: () => setVisible(false),
    setVisible,
    refreshLanguage,
    getState,
    resetProgress,
    destroy,
  };
}
