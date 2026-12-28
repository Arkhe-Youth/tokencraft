// 游戏数据：《词灵号：玩懂大模型》 TokenCraft v7.0
// 保持 v1-v6 全部导出 100% 向后兼容，供 world.js / castle.js / codex.js 直接调用，并涵盖 6 岛 + 急诊 + 造物航线配置

export const SLOT_IDS = ['castle', 'e', 'le', 'ta', 'xiang', 'chi'];

// 6 座地面词片小屋的稳定空间槽位与基础外观（各委托与自定义句子动态更新文字与注意力火苗）
export const TOKENS = [
  { id: 'castle', char: '词灵号', num: 1, pos: [-21, -13], color: 0xe0a568, roof: 0xb4452f, accent: 0xffc35c, sign: '烧煤的蒸汽飞船' },
  { id: 'e',      char: '饿',     num: 2, pos: [-15.5, -22], color: 0xe8c27a, roof: 0xd98a2b, accent: 0xffb347, sign: '炉肚子空空缺燃料' },
  { id: 'le',     char: '了',     num: 3, pos: [-5.5, -27], color: 0xa8c3b5, roof: 0x4f8f83, accent: 0x7fd1c0, sign: '顺口语气词没线索' },
  { id: 'ta',     char: '它',     num: 4, pos: [5.5, -27],  color: 0xb7a6d9, roof: 0x6b5aa8, accent: 0xa892ff, sign: '说的就是词灵号' },
  { id: 'xiang',  char: '想',     num: 5, pos: [15.5, -22], color: 0xe6a9b9, roof: 0xc2577c, accent: 0xff86ad, sign: '盼着补充能量' },
  { id: 'chi',    char: '吃',     num: 6, pos: [21, -13],   color: 0xd6b38a, roof: 0x8a6a4a, accent: 0xd9aa74, sign: '张开炉口吞燃料' },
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
        name: '第1步：找主角',
        short: '找',
        headColor: 0xffc65c,
        question: '是谁肚子饿了，正等着加燃料？',
        hint: '点亮「①词灵号」「②饿」「⑥吃」三座关键小屋（跳过语气词「③了」），再点「点火猜词」！',
        weights: { castle: 0.4, e: 0.35, chi: 0.25 },
        recipe: ['castle'],
        focus: ['castle', 'e'],
        boilLine: '蒸汽炉点火！把「词灵号」烧煤飞船的特征送进信息主管道汇总。',
      },
      {
        index: 2,
        name: '第2步：看状态',
        short: '看',
        headColor: 0x7fd8c8,
        question: '飞船现在是什么状态，正要做哪件事？',
        hint: '连上「①词灵号」「②饿」「⑥吃」，就能看清谁缺燃料要补充',
        weights: { castle: 0.4, e: 0.35, chi: 0.25 },
        recipe: ['castle', 'e'],
        focus: ['e', 'chi'],
        boilLine: '第 2 道炉膛汇总完毕！「谁在吃」与「肚子饿」两条线索合到了一起。',
      },
      {
        index: 3,
        name: '第3步：猜燃料',
        short: '猜',
        headColor: 0xff8fae,
        question: '把三条关键线索合起来，信尾最该填哪个词？',
        hint: '蒸汽攒满即可飞上云海选词轮，看看「星火」排第几！',
        weights: { castle: 0.3, e: 0.4, chi: 0.3 },
        recipe: ['e', 'chi'],
        focus: ['castle', 'e', 'chi'],
        boilLine: '3 道蒸汽炉全部汇总就位！热气推着飞船升上云海猜词轮！',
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
        name: '第1步：辨词义',
        short: '辨',
        headColor: 0xffc65c,
        question: '后半句「拿起苹果新？」说的是水果还是电子产品？',
        hint: '试试先选「红苹果+很甜」飞上去看歪向「果汁」，再换选「拿起+新」拿 3 星',
        weights: { ta: 0.38, xiang: 0.24, chi: 0.38 },
        recipe: ['ta', 'xiang'],
        focus: ['xiang', 'chi'],
        boilLine: '蒸汽炉按你点亮的线索汇总词义：选水果词会偏向果汁，选「拿起+新」会偏向手机！',
      },
      {
        index: 2,
        name: '第2步：看搭配',
        short: '搭',
        headColor: 0x7fd8c8,
        question: '哪几个前后词决定了第二个「苹果」的真正意思？',
        hint: '只点亮最关键的「拿起」与「新」，省算力就能把「手机」推上第一名',
        weights: { ta: 0.5, chi: 0.5 },
        recipe: ['chi', 'ta'],
        focus: ['ta', 'chi'],
        boilLine: '第 2 道炉膛把前后搭配线索送进信息主管道汇总，留住原句关键信息。',
      },
      {
        index: 3,
        name: '第3步：猜下一词',
        short: '猜',
        headColor: 0xff8fae,
        question: '准备好飞上云海看看哪一个词排第一了吗？',
        hint: '不设拦截！任何线索组合都能点火升空，亲眼看真实的概率分布',
        weights: { xiang: 0.45, chi: 0.55 },
        recipe: ['xiang', 'chi'],
        focus: ['xiang', 'chi'],
        boilLine: '3 道蒸汽炉汇总完成！升空看看云海猜词轮算出的真实概率！',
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
        name: '第1步：找地点',
        short: '地',
        headColor: 0xffc65c,
        question: '站在月球抬头看，哪颗蓝色星球挂在夜空？',
        hint: '挑出「月球」与「蓝色」关键线索，升空后记得把偏高的温度 1.8 调稳',
        weights: { le: 0.5, chi: 0.5 },
        recipe: ['le', 'castle'],
        focus: ['le', 'chi'],
        boilLine: '蒸汽炉锁定「月球」与「蓝色」两条关键特征并送进信息主管道汇总。',
      },
      {
        index: 2,
        name: '第2步：看动作',
        short: '看',
        headColor: 0x7fd8c8,
        question: '抬头望向夜空的线索齐了吗？',
        hint: '只靠「月球+蓝色」两座核心小屋也能省算力拿满 3 星',
        weights: { ta: 0.5, xiang: 0.5 },
        recipe: ['ta', 'xiang'],
        focus: ['ta', 'xiang'],
        boilLine: '第 2 道炉膛把抬头观察的线索合入信息主管道。',
      },
      {
        index: 3,
        name: '第3步：调温度',
        short: '温',
        headColor: 0xff8fae,
        question: '准备升空：高温 1.8 会把「披萨」与「鲸鱼」搅进抽签池吗？',
        hint: '升空后拖动右侧温度滑杆，对比低温稳选第一名与高温冷门词乱入',
        weights: { le: 0.5, chi: 0.5 },
        recipe: ['le', 'chi'],
        focus: ['le', 'chi'],
        boilLine: '3 道蒸汽炉汇总完成！注意云海温度正停在 1.8 高温乱抽档！',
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
