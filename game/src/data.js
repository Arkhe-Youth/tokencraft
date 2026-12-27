// 游戏数据：《词灵号：玩懂大模型》 TokenCraft v4.0
// 保持 v1-v3 全部导出 100% 向后兼容，供 world.js / castle.js / codex.js 直接调用，并新增 6 岛 + 急诊 + 造物航线配置

export const SLOT_IDS = ['castle', 'e', 'le', 'ta', 'xiang', 'chi'];

// 6 座地面词片小屋的稳定空间槽位与基础外观（各委托与自定义句子动态更新文字与注意力火苗）
export const TOKENS = [
  { id: 'castle', char: '词灵号', num: 1, pos: [-21, -13], color: 0xe0a568, roof: 0xb4452f, accent: 0xffc35c, sign: '巡回蒸汽船主角' },
  { id: 'e',      char: '饿',     num: 2, pos: [-15.5, -22], color: 0xe8c27a, roof: 0xd98a2b, accent: 0xffb347, sign: '炉膛空空等燃料' },
  { id: 'le',     char: '了',     num: 3, pos: [-5.5, -27], color: 0xa8c3b5, roof: 0x4f8f83, accent: 0x7fd1c0, sign: '状态语气词' },
  { id: 'ta',     char: '它',     num: 4, pos: [5.5, -27],  color: 0xb7a6d9, roof: 0x6b5aa8, accent: 0xa892ff, sign: '指代前面的船' },
  { id: 'xiang',  char: '想',     num: 5, pos: [15.5, -22], color: 0xe6a9b9, roof: 0xc2577c, accent: 0xff86ad, sign: '正盼着补给' },
  { id: 'chi',    char: '吃',     num: 6, pos: [21, -13],   color: 0xd6b38a, roof: 0x8a6a4a, accent: 0xd9aa74, sign: '吞入燃料动作' },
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
    recommendedSlots: ['castle', 'e', 'chi'],
    minStarSlots: ['e', 'chi'],
    layers: [
      {
        index: 1,
        name: '指代头',
        short: '指',
        headColor: 0xffc65c,
        question: '残信里的「它」指向谁，又缺什么燃料？',
        hint: '自由点选或靠近词片屋收集线索，省算力且猜准可拿 3 星',
        weights: { castle: 0.4, e: 0.35, chi: 0.25 },
        recipe: ['castle'],
        focus: ['ta', 'chi'],
        boilLine: '加工炉启动！每个词片独立通过前馈层提纯，并在残差主梁添上新刻痕（FFN +x）。',
      },
      {
        index: 2,
        name: '动作头',
        short: '动',
        headColor: 0x7fd8c8,
        question: '谁正张开炉口等待补给？',
        hint: '可继续补充词片，或直接进炉提炼升空看概率变化',
        weights: { castle: 0.5, ta: 0.25, chi: 0.25 },
        recipe: ['castle', 'ta'],
        focus: ['castle', 'ta'],
        boilLine: '第 2 层工坊精炼完毕！主语与动作向量在残差主梁汇合。',
      },
      {
        index: 3,
        name: '因果头',
        short: '因',
        headColor: 0xff8fae,
        question: '综合线索，信尾最该补上哪枚词片？',
        hint: '集齐能量即可飞上云海选词轮，实测你的线索配比',
        weights: { e: 0.55, xiang: 0.2, chi: 0.25 },
        recipe: ['e', 'xiang'],
        focus: ['e', 'chi'],
        boilLine: '3 层残差刻痕全部就位！余热推船升上云海强风轮！',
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
    recommendedSlots: ['ta', 'xiang', 'chi'],
    minStarSlots: ['ta', 'chi'],
    layers: [
      {
        index: 1,
        name: '消歧头',
        short: '义',
        headColor: 0xffc65c,
        question: '后半句「拿起苹果新__」是水果还是电子设备？',
        hint: '试试故意选「红苹果+很甜」飞上去看真翻车，或选后半句线索拿 3 星',
        weights: { ta: 0.38, xiang: 0.24, chi: 0.38 },
        recipe: ['ta', 'xiang'],
        focus: ['xiang', 'chi'],
        boilLine: '加工炉按你给的上下文提纯词义向量：选水果词会拉向果汁，选动作新机词会拉向手机！',
      },
      {
        index: 2,
        name: '语境头',
        short: '境',
        headColor: 0x7fd8c8,
        question: '哪些词片决定了第二个「苹果」的真实含义？',
        hint: '用最少的关键线索即可把「手机」推上云海最高概率',
        weights: { ta: 0.5, chi: 0.5 },
        recipe: ['chi', 'ta'],
        focus: ['ta', 'chi'],
        boilLine: '第 2 层工坊把上下文线索写进残差主梁（FFN +x）。',
      },
      {
        index: 3,
        name: '定词头',
        short: '定',
        headColor: 0xff8fae,
        question: '准备好飞上云海检验你的注意力配比了吗？',
        hint: '不设糊锅拦截！任何线索组合都能升空看到真实的概率分布',
        weights: { xiang: 0.45, chi: 0.55 },
        recipe: ['xiang', 'chi'],
        focus: ['xiang', 'chi'],
        boilLine: '3 层刻痕完成！升空看看云海选词轮算出的真实概率！',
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
    recommendedSlots: ['le', 'ta', 'chi'],
    minStarSlots: ['le', 'chi'],
    layers: [
      {
        index: 1,
        name: '空间头',
        short: '空',
        headColor: 0xffc65c,
        question: '站在月球抬头看，哪颗蓝色星球悬在夜空？',
        hint: '挑出关键坐标与颜色线索，升空后注意把过热炉温 T=1.8 调稳',
        weights: { le: 0.5, chi: 0.5 },
        recipe: ['le', 'castle'],
        focus: ['le', 'chi'],
        boilLine: '加工炉锁定月球与蓝色星球特征（FFN +x）。',
      },
      {
        index: 2,
        name: '视线头',
        short: '视',
        headColor: 0x7fd8c8,
        question: '仰望太空的动作线索是否齐全？',
        hint: '仅靠「月球 + 蓝色」2 枚核心词片也能省算力冲击 3 星',
        weights: { ta: 0.5, xiang: 0.5 },
        recipe: ['ta', 'xiang'],
        focus: ['ta', 'xiang'],
        boilLine: '第 2 层工坊把仰望视角合入残差主梁。',
      },
      {
        index: 3,
        name: '采样头',
        short: '温',
        headColor: 0xff8fae,
        question: '准备升空：过热炉温 T=1.8 会把披萨和鲸鱼炒到多高？',
        hint: '升空后拖动右侧炉温旋钮，亲眼对比高温幻觉与低温稳态',
        weights: { le: 0.5, chi: 0.5 },
        recipe: ['le', 'chi'],
        focus: ['le', 'chi'],
        boilLine: '3 层刻痕完成！注意云海强风轮正处于 T=1.8 高温动荡态！',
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

// 8 大航线目的地定义（第 1-6 研究岛 + 夜班急诊台 + 5 槽词灵造物台）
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

// 云海星环：几何槽位固定（gear / mud / spark），文字与概率随真因果计算核与炉温实时变化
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
