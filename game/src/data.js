// 游戏数据：《词灵号：玩懂大模型》 TokenCraft
// 6 个词块槽位由三幕委托共用，标题与提示和语言包保持一致。

export const SLOT_IDS = ['castle', 'e', 'le', 'ta', 'xiang', 'chi'];

// 6 座地面词片小屋的稳定空间槽位与基础外观（各委托与自定义句子动态更新文字与注意力火苗）
export const TOKENS = [
  { id: 'castle', char: '词灵号', num: 1, pos: [-21, -13], color: 0xe0a568, roof: 0xb4452f, accent: 0xffc35c, sign: '靠炉火驱动的飞船' },
  { id: 'e',      char: '饿',     num: 2, pos: [-15.5, -22], color: 0xe8c27a, roof: 0xd98a2b, accent: 0xffb347, sign: '炉膛缺少燃料' },
  { id: 'le',     char: '了',     num: 3, pos: [-5.5, -27], color: 0xa8c3b5, roof: 0x4f8f83, accent: 0x7fd1c0, sign: '助词，不含燃料线索' },
  { id: 'ta',     char: '它',     num: 4, pos: [5.5, -27],  color: 0xb7a6d9, roof: 0x6b5aa8, accent: 0xa892ff, sign: '代词，回指主语词灵号' },
  { id: 'xiang',  char: '想',     num: 5, pos: [15.5, -22], color: 0xe6a9b9, roof: 0xc2577c, accent: 0xff86ad, sign: '表示意愿' },
  { id: 'chi',    char: '吃',     num: 6, pos: [21, -13],   color: 0xd6b38a, roof: 0x8a6a4a, accent: 0xd9aa74, sign: '在这里指补充燃料' },
];

export const TOKEN_BY_ID = Object.fromEntries(TOKENS.map(t => [t.id, t]));

// 第 1 岛（概率续写底座）的 3 个递进残信委托（同时兼容旧 CHAPTERS 索引 0..2）
export const CHAPTERS = [
  {
    id: 'ch1',
    index: 0,
    theme: {
      id: 'ch1',
      skyTop: 0x246bc2,
      skyMid: 0x66b4ec,
      skyHorizon: 0xfff0cc,
      accentHex: 0xffc35c,
    },
    defaultTemp: 0.7,
    hasCausalMask: true,
    hasPosDemo: false,
    hasTokenizeBeat: true,
    highlightTemp: false,
    commaAfter: 'le',
    spawn: {
      x: -11.2,
      z: -4.4,
      yaw: -0.08,
    },
    tokenIds: {
      castle: '#4821',
      e: '#1903',
      le: '#0042',
      ta: '#0815',
      xiang: '#2104',
      chi: '#1477',
      winner: '#7731',
    },
    fillerIds: ['le'],
    fruitTrapIds: [],
    recommendedSlots: ['castle', 'e', 'chi'],
    minStarSlots: ['castle', 'e', 'chi'],
    layers: [
      {
        index: 1,
        name: '第1层 · 指代消解',
        short: '找',
        headColor: 0xffc65c,
        question: '「它」回指哪个主语？',
        hint: '点亮主语，再看代词怎样把前后两句连起来。',
        weights: { castle: 0.4, e: 0.35, chi: 0.25 },
        recipe: ['castle'],
        focus: ['castle', 'e'],
        boilLine: '「它」回指「词灵号」，后半句也在说这艘飞船。',
      },
      {
        index: 2,
        name: '第2层 · 状态与动作',
        short: '看',
        headColor: 0x7fd8c8,
        question: '主语处在什么状态，要做什么？',
        hint: '用三条线索试一次，再加上「了」比较星级。',
        weights: { castle: 0.4, e: 0.35, chi: 0.25 },
        recipe: ['castle', 'e'],
        focus: ['e', 'chi'],
        boilLine: '注意力按权重汇总主语、状态和动作的特征。',
      },
      {
        index: 3,
        name: '第3层 · 残差读出',
        short: '猜',
        headColor: 0xff8fae,
        question: '哪个候选词的概率最高？',
        hint: '穿过任意星环选词，比较你的选择和概率排名。',
        weights: { castle: 0.3, e: 0.4, chi: 0.3 },
        recipe: ['e', 'chi'],
        focus: ['castle', 'e', 'chi'],
        boilLine: '读出层从残差流算出得分（Logits），Softmax 再把得分换成概率。',
      },
    ],
    ringLogits: { gear: 0.0, mud: 0.38, spark: 1.04 },
    winnerRingId: 'spark',
  },
  {
    id: 'ch2',
    index: 1,
    theme: {
      id: 'ch1',
      skyTop: 0x2c64b4,
      skyMid: 0x72b6e6,
      skyHorizon: 0xffe9bd,
      accentHex: 0x7fd8c8,
    },
    defaultTemp: 0.7,
    hasCausalMask: true,
    hasPosDemo: true,
    hasTokenizeBeat: false,
    highlightTemp: false,
    commaAfter: 'le',
    spawn: {
      x: -10.8,
      z: -4.8,
      yaw: -0.10,
    },
    tokenIds: {
      castle: '#3104',
      e: '#6289',
      le: '#4419',
      ta: '#5091',
      xiang: '#6288',
      chi: '#7340',
      winner: '#8802',
    },
    fillerIds: ['castle'],
    fruitTrapIds: ['e', 'le'],
    recommendedSlots: ['ta', 'xiang', 'chi'],
    minStarSlots: ['ta', 'chi'],
    layers: [
      {
        index: 1,
        name: '第1层 · 辨认语境',
        short: '辨',
        headColor: 0xffc65c,
        question: '第二个「苹果」指水果还是电子产品？',
        hint: '先点水果词，记录「果汁」的概率。换一组词，哪一个排名变了？',
        weights: { ta: 0.38, xiang: 0.24, chi: 0.38 },
        recipe: ['ta', 'xiang'],
        focus: ['xiang', 'chi'],
        boilLine: '同一词块初始向量相同。这里「红苹果」与「苹果」分属两个编号。',
      },
      {
        index: 2,
        name: '第2层 · 位置与搭配',
        short: '搭',
        headColor: 0x7fd8c8,
        question: '拿掉位置信息，词序还能影响预测吗？',
        hint: '在自由实验里打乱门牌，保持选词不变。',
        weights: { ta: 0.5, chi: 0.5 },
        recipe: ['chi', 'ta'],
        focus: ['ta', 'chi'],
        boilLine: '位置编码改变查询与键的匹配分数，进而改变线索权重。',
      },
      {
        index: 3,
        name: '第3层 · 更新词义',
        short: '猜',
        headColor: 0xff8fae,
        question: '「手机」和「果汁」的得分差了多少？',
        hint: '穿过星环，回放哪些线索权重最高。',
        weights: { xiang: 0.45, chi: 0.55 },
        recipe: ['xiang', 'chi'],
        focus: ['xiang', 'chi'],
        boilLine: '注意力把线索的加权值写入残差流，读出层据此给候选词打分。',
      },
    ],
    ringLogits: { gear: 0.0, mud: 0.16, spark: 0.98 },
    winnerRingId: 'spark',
  },
  {
    id: 'ch3',
    index: 2,
    theme: {
      id: 'ch1',
      skyTop: 0x1b3570,
      skyMid: 0x4569ad,
      skyHorizon: 0xf4b38a,
      accentHex: 0xff8fae,
    },
    defaultTemp: 1.8,
    hasCausalMask: true,
    hasPosDemo: false,
    hasTokenizeBeat: false,
    highlightTemp: true,
    commaAfter: 'le',
    spawn: {
      x: -11.4,
      z: -4.2,
      yaw: -0.06,
    },
    tokenIds: {
      castle: '#9102',
      e: '#3340',
      le: '#7412',
      ta: '#5581',
      xiang: '#2673',
      chi: '#6094',
      winner: '#7415',
    },
    fillerIds: [],
    fruitTrapIds: [],
    recommendedSlots: ['le', 'ta', 'chi'],
    minStarSlots: ['le', 'chi'],
    layers: [
      {
        index: 1,
        name: '第1层 · 定位观察者',
        short: '地',
        headColor: 0xffc65c,
        question: '宇航员站在哪里，眼前的星球是什么颜色？',
        hint: '先选两条线索，预测哪一个词会排第一。',
        weights: { le: 0.5, chi: 0.5 },
        recipe: ['le', 'castle'],
        focus: ['le', 'chi'],
        boilLine: '观察位置和颜色都能改变候选词得分。',
      },
      {
        index: 2,
        name: '第2层 · 概率归一化',
        short: '看',
        headColor: 0x7fd8c8,
        question: '升温会换掉榜首，还是缩小领先幅度？',
        hint: '固定线索，对比 1.8 和 0.7 下的三个百分比。',
        weights: { ta: 0.5, xiang: 0.5 },
        recipe: ['ta', 'xiang'],
        focus: ['ta', 'xiang'],
        boilLine: '原始得分先除以温度，再换成总和为 100% 的概率。',
      },
      {
        index: 3,
        name: '第3层 · 核采样',
        short: '温',
        headColor: 0xff8fae,
        question: '高温下，哪些低分词更容易抽到？',
        hint: '在图鉴第 7 站多抽几次，比较不同 Top-p 的候选池。',
        weights: { le: 0.5, chi: 0.5 },
        recipe: ['le', 'chi'],
        focus: ['le', 'chi'],
        boilLine: 'Top-p 按概率从高到低累加，达到阈值后截去尾部。',
      },
    ],
    ringLogits: { gear: 0.0, mud: 0.25, spark: 1.09 },
    winnerRingId: 'spark',
  },
];

export function getChapter(idx = 0) {
  const n = Math.max(0, Math.min(CHAPTERS.length - 1, Math.floor(Number(idx) || 0)));
  return CHAPTERS[n];
}

// 8 大航线目的地定义（第 1-6 研究岛 + 夜海风暴古剧场 + 5 槽词灵造物台）
export const DESTINATIONS = [
  { key: 'island-1', mode: 'island', island: 1, themeId: 'ch1', focusOrgan: null, installedOrgans: [] },
  { key: 'island-2', mode: 'island', island: 2, themeId: 'ch2', focusOrgan: 'compass', installedOrgans: ['compass'] },
  { key: 'island-3', mode: 'island', island: 3, themeId: 'ch3', focusOrgan: 'ragAirship', installedOrgans: ['compass', 'ragAirship'] },
  { key: 'island-4', mode: 'island', island: 4, themeId: 'ch4', focusOrgan: 'rlvrCoil', installedOrgans: ['compass', 'ragAirship', 'rlvrCoil'] },
  { key: 'island-5', mode: 'island', island: 5, themeId: 'ch5', focusOrgan: 'mcpArms', installedOrgans: ['compass', 'ragAirship', 'rlvrCoil', 'mcpArms'] },
  { key: 'island-6', mode: 'island', island: 6, themeId: 'ch6', focusOrgan: 'moeTower', installedOrgans: ['compass', 'ragAirship', 'rlvrCoil', 'mcpArms', 'moeTower'] },
  { key: 'clinic',   mode: 'clinic', island: 0, themeId: 'clinic', focusOrgan: null, installedOrgans: ['compass', 'ragAirship', 'rlvrCoil', 'mcpArms', 'moeTower'] },
  { key: 'forge',    mode: 'forge',  island: 0, themeId: 'forge',  focusOrgan: null, installedOrgans: ['compass', 'ragAirship', 'rlvrCoil', 'mcpArms', 'moeTower'] },
];

export const ALL_ORGAN_IDS = ['transformer', 'compass', 'ragAirship', 'rlvrCoil', 'mcpArms', 'moeTower'];

// 第 2-6 岛与终章船舱展示停泊点（避开中央锅炉房与北侧 6 座词片屋，留出开阔手绘草甸与导轨背景）
export const CABIN_SHOWCASE_POSE = { x: 0, y: 0, z: 12.2, yaw: 0.28 };

// v1 向后兼容导出
export const LAYERS = CHAPTERS[0].layers;

// 星火落地三处
export const PICKUP_POINTS = [[8.5, 8.5], [-9.0, 9.0], [0, 14.0]];

// 云海星环：几何槽位固定（gear / mud / spark），文字与概率由计算核按线索和温度实时更新
export const RING_Z = -40;
export const RINGS = [
  { id: 'gear',  char: '齿轮', prob: 0.14, x: -16, color: 0x8fb4ff, accent: 0x5f7fd6 },
  { id: 'mud',   char: '泥巴', prob: 0.24, x: 0,   color: 0xe0a273, accent: 0x9a6a45 },
  { id: 'spark', char: '星火', prob: 0.62, x: 16,  color: 0xffd36a, accent: 0xff8a2a },
];
export const FLIGHT_START = { x: 0, y: 40, z: 24 };

// 数值稳定的 Softmax：返回与 logitsObj 同键、和为 1.0 的概率对象
export function softmaxProbs(logitsObj, temperature = 0.7) {
  const keys = Object.keys(logitsObj || {});
  if (!keys.length) return {};
  const t = Math.max(0.05, Math.min(5.0, Number(temperature) || 0.7));
  let maxVal = -Infinity;
  for (const k of keys) {
    const v = Number(logitsObj[k]) || 0;
    if (v > maxVal) maxVal = v;
  }
  const exps = {};
  let sum = 0;
  for (const k of keys) {
    const e = Math.exp(((Number(logitsObj[k]) || 0) - maxVal) / t);
    exps[k] = e;
    sum += e;
  }
  const out = {};
  if (sum <= 0 || !Number.isFinite(sum)) {
    const eq = 1 / keys.length;
    for (const k of keys) out[k] = eq;
    return out;
  }
  let acc = 0;
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    if (i === keys.length - 1) {
      out[k] = Math.max(0, 1 - acc);
    } else {
      const p = exps[k] / sum;
      out[k] = p;
      acc += p;
    }
  }
  return out;
}

// 最大余数法：把概率对象转为整数百分比，保证严格加和等于 100
export function softmaxPercents(probsObj) {
  const keys = Object.keys(probsObj || {});
  if (!keys.length) return {};
  const floors = {};
  const rems = [];
  let total = 0;
  for (const k of keys) {
    const exact = Math.max(0, (Number(probsObj[k]) || 0) * 100);
    const fl = Math.floor(exact);
    floors[k] = fl;
    total += fl;
    rems.push({ k, rem: exact - fl });
  }
  rems.sort((a, b) => b.rem - a.rem);
  let left = Math.max(0, 100 - total);
  for (let i = 0; i < rems.length && left > 0; i++) {
    floors[rems[i].k] += 1;
    left -= 1;
  }
  return floors;
}

export function pipsFor(weight) {
  if (weight >= 0.5) return 3;
  if (weight >= 0.25) return 2;
  if (weight >= 0.08) return 1;
  return 0;
}

export function pctText(weight) {
  return Math.round((Number(weight) || 0) * 100) + '%';
}

// ---------- 8 站交互图鉴共用数据 ----------
export const CODEX_EMBEDDING_NODES = [
  { id: 'castle', x: 18, y: 24, vec: [0.92, 0.39], color: '#ffcf78' },
  { id: 'king',   x: 31, y: 31, vec: [0.85, 0.53], color: '#f5b461' },
  { id: 'apple',  x: 22, y: 76, vec: [0.26, 0.97], color: '#ff8a7a' },
  { id: 'juice',  x: 38, y: 82, vec: [0.41, 0.91], color: '#ffb36b' },
  { id: 'phone',  x: 74, y: 74, vec: [-0.88, 0.47], color: '#7fe0cf' },
  { id: 'laptop', x: 84, y: 60, vec: [-0.96, 0.28], color: '#6ec8f5' },
  { id: 'moon',   x: 72, y: 22, vec: [-0.74, -0.67], color: '#c4b5ff' },
  { id: 'earth',  x: 85, y: 30, vec: [-0.86, -0.51], color: '#8fb4ff' },
];

export const CODEX_ATTN_TOKENS = ['bite', 'redApple', 'open', 'apple', 'photo'];
export const CODEX_ATTN_MATRIX = {
  bite:     [0.44, 0.38, 0.08, 0.06, 0.04],
  redApple: [0.46, 0.36, 0.06, 0.08, 0.04],
  open:     [0.04, 0.06, 0.24, 0.36, 0.30],
  apple:    [0.03, 0.05, 0.36, 0.14, 0.42],
  photo:    [0.03, 0.04, 0.31, 0.40, 0.22],
};

export const CODEX_TEMP_CANDIDATES = [
  { id: 'earth',  logit: 2.15, color: '#ffcf78' },
  { id: 'stars',  logit: 1.35, color: '#7fe0cf' },
  { id: 'rocket', logit: 0.78, color: '#a892ff' },
  { id: 'whale',  logit: 0.18, color: '#8fb4ff' },
  { id: 'pizza',  logit: -0.15, color: '#ff8a6a' },
];
