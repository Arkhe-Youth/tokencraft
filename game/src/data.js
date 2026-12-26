// 游戏数据：3 幕双语架构、6 座字堡几何槽位、Softmax 温度计算、8 站图鉴演示数据
// 保持 v1 导出完全向后兼容，以便 world.js / castle.js 无需重建几何体即可动态切换章节

export const SLOT_IDS = ['castle', 'e', 'le', 'ta', 'xiang', 'chi'];

// 6 座字堡的稳定空间槽位与基础外观（各章节动态更换招牌文字、权重与主题）
export const TOKENS = [
  { id: 'castle', char: '城堡', num: 1, pos: [-21, -13], color: 0xe0a568, roof: 0xb4452f, accent: 0xffc35c, sign: '我又大又饿' },
  { id: 'e',      char: '饿',   num: 2, pos: [-15.5, -22], color: 0xe8c27a, roof: 0xd98a2b, accent: 0xffb347, sign: '我肚子咕咕叫' },
  { id: 'le',     char: '了',   num: 3, pos: [-5.5, -27], color: 0xa8c3b5, roof: 0x4f8f83, accent: 0x7fd1c0, sign: '我是跟班语气词' },
  { id: 'ta',     char: '它',   num: 4, pos: [5.5, -27],  color: 0xb7a6d9, roof: 0x6b5aa8, accent: 0xa892ff, sign: '我说的是城堡' },
  { id: 'xiang',  char: '想',   num: 5, pos: [15.5, -22], color: 0xe6a9b9, roof: 0xc2577c, accent: 0xff86ad, sign: '我在打「想吃」的主意' },
  { id: 'chi',    char: '吃',   num: 6, pos: [21, -13],   color: 0xd6b38a, roof: 0x8a6a4a, accent: 0xd9aa74, sign: '我是今天的客人' },
];

export const TOKEN_BY_ID = Object.fromEntries(TOKENS.map(t => [t.id, t]));

// 3 幕完整章节数据：共享 6 个稳定字堡槽位与 3 个云海星环槽位（gear / mud / spark）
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
    hasCausalMask: false,
    hasPosDemo: false,
    hasTokenizeBeat: true,
    highlightTemp: false,
    commaAfter: 'le',
    spawn: {
      x: -10.6,
      z: -10.8,
      yaw: Math.atan2(-21 - (-10.6), -(-13 - (-10.8))),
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
    layers: [
      {
        index: 1,
        name: '指代头',
        short: '指',
        headColor: 0xffc65c,
        question: '『它』说的是谁？',
        hint: '闻闻香味：吃 3 缕香气的字堡',
        weights: { castle: 1.0 },
        recipe: ['castle'],
        focus: ['ta'],
        boilLine: '锅炉咕嘟咕嘟响，每个字单独胀大、收汁，不串门（这就是 FFN）！',
      },
      {
        index: 2,
        name: '动作头',
        short: '动',
        headColor: 0x7fd8c8,
        question: '谁在吃？',
        hint: '两个对味字堡：3 缕 + 2 缕，都要吃',
        weights: { castle: 0.667, ta: 0.333 },
        recipe: ['castle', 'ta'],
        focus: ['castle', 'ta'],
        boilLine: '锅炉咕嘟咕嘟响，每个字单独胀大、收汁，不串门（这就是 FFN）！',
      },
      {
        index: 3,
        name: '心思头',
        short: '心',
        headColor: 0xff8fae,
        question: '为什么想吃？',
        hint: '两个对味字堡：3 缕 + 2 缕，都要吃',
        weights: { e: 0.6, xiang: 0.4 },
        recipe: ['e', 'xiang'],
        focus: ['e', 'xiang'],
        boilLine: '锅炉咕嘟咕嘟响，每个字单独胀大、收汁，不串门（这就是 FFN）！',
      },
    ],
    // Softmax @ T=0.7 -> 14% / 24% / 62%
    ringLogits: { gear: 0.0, mud: 0.38, spark: 1.04 },
    winnerRingId: 'spark',
  },
  {
    id: 'ch2',
    index: 1,
    theme: {
      id: 'ch2',
      skyTop: 0x335fa8,
      skyMid: 0xe89a67,
      skyHorizon: 0xffe3a8,
      accentHex: 0x7fd8c8,
    },
    defaultTemp: 0.7,
    hasCausalMask: true,
    hasPosDemo: true,
    hasTokenizeBeat: false,
    highlightTemp: false,
    commaAfter: 'le',
    spawn: {
      x: 3.6,
      z: -14.2,
      yaw: Math.atan2(5.5 - 3.6, -(-27 - (-14.2))),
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
    layers: [
      {
        index: 1,
        name: '词义头',
        short: '义',
        headColor: 0xffc65c,
        question: '第 2 个『苹果』是水果还是设备？',
        hint: '别被前面水果带偏，找冒着 3 缕 + 2 缕香气的字堡',
        weights: { ta: 0.6, xiang: 0.4 },
        recipe: ['ta', 'xiang'],
        focus: ['xiang'],
        boilLine: '锅炉把上下文线索各自提纯，水果义退后、设备义清晰浮现（FFN）！',
      },
      {
        index: 2,
        name: '线索头',
        short: '线',
        headColor: 0x7fd8c8,
        question: '打开这个苹果想干嘛？',
        hint: '两个对味字堡：3 缕 + 2 缕，都要吃齐',
        weights: { chi: 0.667, ta: 0.333 },
        recipe: ['chi', 'ta'],
        focus: ['ta', 'chi'],
        boilLine: '每个词元独立通过前馈层，『打开』与『拍照』动作信号被放大！',
      },
      {
        index: 3,
        name: '消歧头',
        short: '消',
        headColor: 0xff8fae,
        question: '锁定设备动作，别被前面水果带偏！',
        hint: '盯紧 3 缕 + 2 缕香气字堡，绕开水果陷阱',
        weights: { xiang: 0.55, chi: 0.45 },
        recipe: ['xiang', 'chi'],
        focus: ['xiang', 'chi'],
        boilLine: '三层叠加后，同一个词『苹果』彻底切换成电子设备含义！',
      },
    ],
    // Softmax @ T=0.7 -> 16% / 20% / 64%
    ringLogits: { gear: 0.0, mud: 0.16, spark: 0.98 },
    winnerRingId: 'spark',
  },
  {
    id: 'ch3',
    index: 2,
    theme: {
      id: 'ch3',
      skyTop: 0x132357,
      skyMid: 0x374f94,
      skyHorizon: 0xf29e7d,
      accentHex: 0xff8fae,
    },
    defaultTemp: 1.8,
    hasCausalMask: false,
    hasPosDemo: false,
    hasTokenizeBeat: false,
    highlightTemp: true,
    commaAfter: 'le',
    spawn: {
      x: -3.4,
      z: -14.2,
      yaw: Math.atan2(-5.5 - (-3.4), -(-27 - (-14.2))),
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
    layers: [
      {
        index: 1,
        name: '地点头',
        short: '地',
        headColor: 0xffc65c,
        question: '现在站在哪颗星球上？',
        hint: '锁定人物和落脚点：3 缕 + 2 缕香气字堡',
        weights: { le: 0.65, castle: 0.35 },
        recipe: ['le', 'castle'],
        focus: ['castle', 'le'],
        boilLine: '锅炉把空间坐标压实：视角已锚定在月球表面（FFN）！',
      },
      {
        index: 2,
        name: '视线头',
        short: '视',
        headColor: 0x7fd8c8,
        question: '抬头往天空看会看见什么？',
        hint: '抓紧动作与视线：3 缕 + 2 缕香气字堡',
        weights: { ta: 0.6, xiang: 0.4 },
        recipe: ['ta', 'xiang'],
        focus: ['ta', 'xiang'],
        boilLine: '每个词元在炉里各自提纯，仰望夜空的动作线索已经就位！',
      },
      {
        index: 3,
        name: '线索头',
        short: '天',
        headColor: 0xff8fae,
        question: '从月球仰望，最闪亮的大球是谁？',
        hint: '两座字堡各有 3 缕香气，都要吃齐',
        weights: { le: 0.5, chi: 0.5 },
        recipe: ['le', 'chi'],
        focus: ['le', 'chi'],
        boilLine: '三层融合完毕！准备起飞，但小心云海炉温正过热！',
      },
    ],
    // Softmax @ T=1.8 -> 25% / 29% / 46%; @ T=0.7 -> 14% / 20% / 66%; @ T=0.1 -> 0% / 0% / 100%
    ringLogits: { gear: 0.0, mud: 0.25, spark: 1.09 },
    winnerRingId: 'spark',
  },
];

export function getChapter(idx = 0) {
  const n = Math.max(0, Math.min(CHAPTERS.length - 1, Math.floor(Number(idx) || 0)));
  return CHAPTERS[n];
}

// v1 向后兼容导出（指向第 1 幕）
export const LAYERS = CHAPTERS[0].layers;

// 星火落地三处
export const PICKUP_POINTS = [[8.5, 8.5], [-9.0, 9.0], [0, 14.0]];

// 云海星环：几何槽位固定（gear / mud / spark），概率与显示随章节和炉温动态更新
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
// Station 1: 8 概念的语义平面坐标与归一化方向向量（真实余弦相似度）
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

// Station 3: 第 2 幕 5 词自注意力权重矩阵（每行严格归一为 1.00）
export const CODEX_ATTN_TOKENS = ['bite', 'redApple', 'open', 'apple', 'photo'];
export const CODEX_ATTN_MATRIX = {
  bite:     [0.44, 0.38, 0.08, 0.06, 0.04],
  redApple: [0.46, 0.36, 0.06, 0.08, 0.04],
  open:     [0.04, 0.06, 0.24, 0.36, 0.30],
  apple:    [0.03, 0.05, 0.36, 0.14, 0.42],
  photo:    [0.03, 0.04, 0.31, 0.40, 0.22],
};

// Station 6: 温度与 Top-p 实验室候选 logits
export const CODEX_TEMP_CANDIDATES = [
  { id: 'earth',  logit: 2.15, color: '#ffcf78' },
  { id: 'stars',  logit: 1.35, color: '#7fe0cf' },
  { id: 'rocket', logit: 0.78, color: '#a892ff' },
  { id: 'whale',  logit: 0.18, color: '#8fb4ff' },
  { id: 'pizza',  logit: -0.15, color: '#ff8a6a' },
];
