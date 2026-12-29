// 程序化电影交响配乐与拟音引擎（Web Audio）：零外部音频文件，含立体声混响总线、十一镜开场交响配乐、四幕兼容配乐、环境自适应轻配乐与角色卡牌拟音
const PENTATONIC = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];
const GUZHENG_SCALE = [392.0, 440.0, 523.25, 587.33, 659.25, 783.99];
const FORGE_SCALE = [
  261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33,
  659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51, 1567.98,
];
const ORGAN_CHORDS = [
  [523.25, 659.25, 783.99],
  [587.33, 739.99, 880.0],
  [659.25, 783.99, 987.77],
  [698.46, 880.0, 1046.5],
  [783.99, 987.77, 1174.66],
  [1046.5, 1318.51, 1567.98],
];
const VALID_MOODS = new Set(['meadow', 'voyage', 'boss', 'forge', 'silent']);

// Act 1 (D Dorian / Aeolian): 深邃小调竖琴分解和弦 + 低音大提琴铺底
const ACT1_BASS = [73.42, 58.27, 49.0, 55.0];
const ACT1_HARP = [
  [146.83, 220.0, 329.63, 349.23, 440.0, 523.25, 349.23, 329.63],
  [116.54, 174.61, 261.63, 293.66, 329.63, 440.0, 293.66, 261.63],
  [98.0, 146.83, 220.0, 233.08, 293.66, 349.23, 233.08, 220.0],
  [110.0, 164.81, 220.0, 293.66, 329.63, 392.0, 277.18, 329.63],
];
const ACT1_CELESTA = [
  { step: 4, freq: 880.0 },
  { step: 13, freq: 698.46 },
  { step: 20, freq: 783.99 },
  { step: 29, freq: 659.25 },
];

// Act 2 (F Lydian / C Maj9): 明亮开阔的钢片琴 + 温暖木管与弦乐和弦推进
const ACT2_BASS = [87.31, 98.0, 110.0, 130.81];
const ACT2_PADS = [
  [174.61, 261.63, 349.23, 493.88],
  [196.0, 293.66, 392.0, 493.88],
  [220.0, 329.63, 392.0, 523.25],
  [261.63, 329.63, 392.0, 587.33],
];
const ACT2_HARP = [
  [174.61, 261.63, 349.23, 440.0, 493.88, 523.25, 440.0, 349.23],
  [196.0, 293.66, 392.0, 493.88, 587.33, 659.25, 493.88, 392.0],
  [220.0, 329.63, 440.0, 523.25, 659.25, 783.99, 523.25, 440.0],
  [261.63, 392.0, 493.88, 587.33, 659.25, 783.99, 587.33, 493.88],
];
const ACT2_MELODY = {
  0: 523.25, 2: 587.33, 3: 659.25, 5: 987.77, 7: 880.0,
  8: 783.99, 11: 659.25, 12: 587.33, 14: 783.99,
  16: 880.0, 18: 987.77, 20: 1046.5, 22: 783.99,
  24: 659.25, 26: 783.99, 28: 1174.66, 30: 1046.5,
};

// Act 3 (C Phrygian / Minor Suspense): 紧凑八分音符低音脉冲 + 悬疑铜管五度音程
const ACT3_OSTINATO = [
  [65.41, 65.41, 130.81, 65.41, 65.41, 98.0, 65.41, 116.54],
  [69.3, 69.3, 138.59, 69.3, 65.41, 65.41, 98.0, 77.78],
  [65.41, 65.41, 130.81, 65.41, 77.78, 77.78, 155.56, 98.0],
  [51.91, 51.91, 103.83, 51.91, 49.0, 49.0, 98.0, 123.47],
];
const ACT3_BRASS = {
  0: [130.81, 196.0],
  6: [155.56, 233.08],
  8: [138.59, 207.65],
  16: [130.81, 196.0],
  20: [174.61, 261.63],
  24: [103.83, 155.56],
  28: [98.0, 146.83, 185.0],
};

// Act 4 (C Major 3/4 Pastoral Waltz): 三拍子田园竖琴华尔兹 + 清澈钟琴旋律，圆满落回主和弦
const ACT4_BARS = [
  { bass: 130.81, chord: [261.63, 329.63, 493.88], mel: [[0, 659.25], [2, 783.99], [4, 880.0]] },
  { bass: 174.61, chord: [261.63, 349.23, 440.0], mel: [[0, 1046.5], [3, 880.0], [4, 698.46]] },
  { bass: 146.83, chord: [293.66, 349.23, 440.0], mel: [[0, 587.33], [2, 659.25], [4, 698.46]] },
  { bass: 98.0, chord: [246.94, 349.23, 440.0], mel: [[0, 783.99], [4, 659.25]] },
  { bass: 164.81, chord: [246.94, 329.63, 392.0], mel: [[0, 783.99], [2, 987.77], [4, 1046.5]] },
  { bass: 110.0, chord: [261.63, 329.63, 440.0], mel: [[0, 880.0], [2, 783.99], [4, 659.25]] },
  { bass: 146.83, chord: [261.63, 349.23, 440.0], mel: [[0, 587.33], [2, 659.25], [4, 783.99]] },
  { bass: 130.81, chord: [261.63, 329.63, 392.0], mel: [[0, 1046.5], [3, 783.99], [4, 523.25]] },
];

const MEADOW_BARS = [
  { bass: 87.31, arp: [174.61, 261.63, 349.23, 440.0], fl: [523.25, 0, 587.33, 659.25], cel: 1046.5 },
  { bass: 130.81, arp: [261.63, 329.63, 392.0, 523.25], fl: [783.99, 0, 659.25, 0], cel: 0 },
  { bass: 146.83, arp: [293.66, 349.23, 440.0, 587.33], fl: [698.46, 659.25, 587.33, 523.25], cel: 880.0 },
  { bass: 110.0, arp: [220.0, 329.63, 440.0, 523.25], fl: [659.25, 0, 523.25, 0], cel: 1318.51 },
  { bass: 116.54, arp: [233.08, 349.23, 440.0, 587.33], fl: [587.33, 659.25, 698.46, 880.0], cel: 0 },
  { bass: 87.31, arp: [174.61, 261.63, 349.23, 523.25], fl: [783.99, 0, 698.46, 659.25], cel: 1046.5 },
  { bass: 98.0, arp: [196.0, 293.66, 392.0, 493.88], fl: [587.33, 0, 659.25, 783.99], cel: 0 },
  { bass: 130.81, arp: [261.63, 329.63, 392.0, 587.33], fl: [659.25, 0, 0, 587.33], cel: 1174.66 },
  { bass: 87.31, arp: [174.61, 261.63, 349.23, 493.88], fl: [698.46, 0, 783.99, 880.0], cel: 1396.91 },
  { bass: 130.81, arp: [261.63, 329.63, 493.88, 523.25], fl: [1046.5, 0, 880.0, 783.99], cel: 0 },
  { bass: 146.83, arp: [293.66, 349.23, 440.0, 659.25], fl: [698.46, 0, 587.33, 659.25], cel: 1174.66 },
  { bass: 110.0, arp: [220.0, 329.63, 392.0, 523.25], fl: [783.99, 0, 659.25, 0], cel: 0 },
  { bass: 116.54, arp: [233.08, 349.23, 466.16, 587.33], fl: [880.0, 783.99, 698.46, 587.33], cel: 1046.5 },
  { bass: 87.31, arp: [174.61, 261.63, 349.23, 440.0], fl: [659.25, 0, 523.25, 587.33], cel: 0 },
  { bass: 130.81, arp: [196.0, 293.66, 392.0, 523.25], fl: [659.25, 587.33, 523.25, 587.33], cel: 1174.66 },
  { bass: 87.31, arp: [174.61, 261.63, 349.23, 523.25], fl: [698.46, 0, 523.25, 0], cel: 1046.5 },
];
const VOYAGE_BARS = [
  { root: 98.0, chord: [196.0, 293.66, 392.0], mel: [[0, 587.33], [2, 659.25], [4, 783.99]] },
  { root: 146.83, chord: [220.0, 293.66, 369.99], mel: [[0, 880.0], [3, 783.99], [4, 739.99]] },
  { root: 164.81, chord: [246.94, 329.63, 392.0], mel: [[0, 659.25], [2, 587.33], [4, 659.25]] },
  { root: 130.81, chord: [261.63, 329.63, 392.0], mel: [[0, 783.99], [4, 659.25]] },
  { root: 87.31, chord: [261.63, 349.23, 440.0], mel: [[0, 698.46], [2, 783.99], [4, 880.0]] },
  { root: 130.81, chord: [261.63, 329.63, 493.88], mel: [[0, 783.99], [3, 659.25], [4, 587.33]] },
  { root: 110.0, chord: [220.0, 329.63, 440.0], mel: [[0, 523.25], [2, 587.33], [4, 659.25]] },
  { root: 146.83, chord: [246.94, 329.63, 392.0], mel: [[0, 587.33], [4, 493.88]] },
  { root: 98.0, chord: [196.0, 293.66, 493.88], mel: [[0, 783.99], [2, 880.0], [4, 987.77]] },
  { root: 123.47, chord: [246.94, 369.99, 493.88], mel: [[0, 880.0], [3, 783.99], [4, 659.25]] },
  { root: 130.81, chord: [261.63, 329.63, 493.88], mel: [[0, 783.99], [2, 659.25], [4, 523.25]] },
  { root: 110.0, chord: [220.0, 329.63, 440.0], mel: [[0, 659.25], [4, 587.33]] },
  { root: 87.31, chord: [261.63, 349.23, 440.0], mel: [[0, 698.46], [2, 880.0], [4, 1046.5]] },
  { root: 130.81, chord: [261.63, 329.63, 392.0], mel: [[0, 987.77], [3, 880.0], [4, 783.99]] },
  { root: 146.83, chord: [220.0, 329.63, 392.0], mel: [[0, 659.25], [2, 739.99], [4, 880.0]] },
  { root: 98.0, chord: [196.0, 293.66, 392.0], mel: [[0, 783.99], [4, 587.33]] },
];
const BOSS_BARS = [
  { ost: [65.41, 65.41, 98.0, 130.81], brass: [130.81, 196.0], bell: 523.25 },
  { ost: [65.41, 77.78, 98.0, 116.54], brass: null, bell: 0 },
  { ost: [69.3, 69.3, 103.83, 138.59], brass: [138.59, 207.65], bell: 554.37 },
  { ost: [65.41, 65.41, 98.0, 77.78], brass: null, bell: 493.88 },
  { ost: [58.27, 58.27, 87.31, 116.54], brass: [116.54, 174.61], bell: 0 },
  { ost: [65.41, 65.41, 130.81, 98.0], brass: null, bell: 587.33 },
  { ost: [51.91, 51.91, 77.78, 103.83], brass: [155.56, 233.08], bell: 622.25 },
  { ost: [49.0, 49.0, 98.0, 123.47], brass: [146.83, 196.0], bell: 0 },
  { ost: [65.41, 65.41, 98.0, 130.81], brass: [130.81, 196.0, 261.63], bell: 783.99 },
  { ost: [77.78, 77.78, 116.54, 155.56], brass: null, bell: 698.46 },
  { ost: [69.3, 69.3, 103.83, 138.59], brass: [138.59, 207.65], bell: 0 },
  { ost: [65.41, 98.0, 130.81, 98.0], brass: null, bell: 659.25 },
  { ost: [87.31, 87.31, 130.81, 174.61], brass: [174.61, 261.63], bell: 698.46 },
  { ost: [77.78, 77.78, 116.54, 98.0], brass: null, bell: 622.25 },
  { ost: [51.91, 51.91, 103.83, 77.78], brass: [155.56, 207.65], bell: 0 },
  { ost: [49.0, 73.42, 98.0, 123.47], brass: [123.47, 196.0, 293.66], bell: 587.33 },
];
const FORGE_WALTZ_BARS = [
  ...ACT4_BARS,
  { bass: 130.81, chord: [261.63, 329.63, 493.88], mel: [[0, 783.99], [2, 880.0], [4, 987.77]] },
  { bass: 174.61, chord: [261.63, 349.23, 523.25], mel: [[0, 1046.5], [3, 987.77], [4, 880.0]] },
  { bass: 146.83, chord: [293.66, 369.99, 440.0], mel: [[0, 783.99], [2, 880.0], [4, 1174.66]] },
  { bass: 196.0, chord: [246.94, 392.0, 493.88], mel: [[0, 987.77], [4, 783.99]] },
  { bass: 164.81, chord: [246.94, 329.63, 493.88], mel: [[0, 880.0], [2, 987.77], [4, 1046.5]] },
  { bass: 110.0, chord: [261.63, 329.63, 440.0], mel: [[0, 1174.66], [3, 1046.5], [4, 880.0]] },
  { bass: 146.83, chord: [261.63, 349.23, 440.0], mel: [[0, 783.99], [2, 880.0], [4, 987.77]] },
  { bass: 130.81, chord: [261.63, 329.63, 392.0], mel: [[0, 1046.5], [3, 783.99], [4, 659.25]] },
];

// 84 秒 11 镜头叙事交响配乐映射与总谱常数（Shot 0..10 -> 兼容 Act 1..4）
const SHOT_TO_ACT = [1, 1, 2, 2, 2, 2, 2, 2, 2, 3, 4];

// Shot 0 (0-8s 信风群岛晨光纸片乘风): F Lydian 晨光竖琴 + 悠扬木管长笛 + 空灵风铃
const SHOT0_BASS = [87.31, 87.31, 110.0, 130.81];
const SHOT0_HARP = [
  [174.61, 261.63, 349.23, 440.0, 493.88, 523.25, 659.25, 493.88],
  [174.61, 293.66, 392.0, 493.88, 587.33, 659.25, 783.99, 587.33],
  [220.0, 329.63, 392.0, 493.88, 523.25, 659.25, 783.99, 659.25],
  [261.63, 329.63, 392.0, 493.88, 587.33, 659.25, 783.99, 587.33],
];
const SHOT0_FLUTE = {
  2: [440.0, 0.78],
  5: [523.25, 0.54],
  7: [493.88, 0.82],
  10: [659.25, 0.82],
  13: [587.33, 0.78],
  18: [523.25, 0.52],
  20: [659.25, 0.52],
  22: [783.99, 0.98],
  26: [659.25, 0.76],
  29: [587.33, 0.82],
};

// Shot 1 (8-15s 磁暴劈断信风): D 小调与减七不安弦乐颤音 + 滚雷低频
const SHOT1_BASS = [73.42, 58.27, 61.74, 55.0];
const SHOT1_TREMOLO = [
  [293.66, 349.23, 440.0],
  [293.66, 349.23, 466.16],
  [311.13, 369.99, 440.0],
  [277.18, 349.23, 440.0],
];

// Shot 2 (15-22s 词灵号六足踏桥负重苏醒): 3/4 拍拨弦大提琴与大管蹒跚行进动机
const SHOT2_BARS = [
  { root: 98.0, pizz: [196.0, 293.66], bassoon: [[0, 196.0], [2, 246.94], [4, 293.66], [5, 261.63]] },
  { root: 73.42, pizz: [220.0, 293.66], bassoon: [[0, 246.94], [2, 220.0], [3, 196.0], [4, 174.61]] },
  { root: 87.31, pizz: [174.61, 261.63], bassoon: [[0, 174.61], [2, 220.0], [4, 261.63], [5, 293.66]] },
  { root: 98.0, pizz: [196.0, 246.94], bassoon: [[0, 329.63], [2, 293.66], [4, 196.0]] },
];

// Shot 3 (22-30s 炉膛小火灵咕嘟睁眼打哈欠): 温暖钢片琴微光音型
const SHOT3_CHORDS = [
  [261.63, 392.0, 493.88],
  [220.0, 329.63, 440.0],
  [174.61, 261.63, 392.0],
  [196.0, 293.66, 493.88],
];
const SHOT3_CELESTA = {
  0: 659.25, 2: 783.99, 4: 987.77, 6: 1174.66,
  8: 1046.5, 11: 880.0, 13: 783.99,
  16: 659.25, 18: 880.0, 20: 1046.5, 22: 1318.51,
  24: 1174.66, 27: 987.77, 29: 1046.5,
};

// Shot 4 (30-38s 下雨接带伞燃起蒸汽): 开阔大调五度共鸣和弦
const SHOT4_BARS = [
  { bass: 73.42, chord: [146.83, 220.0, 293.66, 369.99], spark: [587.33, 739.99, 880.0, 1174.66] },
  { bass: 82.41, chord: [164.81, 246.94, 329.63, 440.0], spark: [659.25, 880.0, 987.77, 1318.51] },
  { bass: 98.0, chord: [196.0, 293.66, 392.0, 493.88], spark: [783.99, 987.77, 1174.66, 1567.98] },
  { bass: 110.0, chord: [220.0, 329.63, 440.0, 554.37], spark: [880.0, 1108.73, 1318.51, 1760.0] },
];

// Shot 6 & 7 (44-60s 登上暖灯驾驶舱打出灵枢卡牌): 竖琴华彩刮奏与自信领航主题
const SHOT6_GLISS = [196.0, 220.0, 246.94, 293.66, 329.63, 369.99, 392.0, 587.33];
const SHOT7_GLISS = [392.0, 440.0, 493.88, 587.33, 659.25, 739.99, 783.99, 1174.66];
const SHOT6_BASS = [98.0, 123.47, 130.81, 146.83];
const SHOT6_PADS = [
  [196.0, 246.94, 293.66, 369.99],
  [246.94, 293.66, 369.99, 440.0],
  [261.63, 329.63, 392.0, 493.88],
  [293.66, 369.99, 440.0, 493.88],
];
const SHOT6_HARP = [
  [196.0, 293.66, 369.99, 392.0, 493.88, 587.33, 493.88, 392.0],
  [246.94, 369.99, 440.0, 493.88, 587.33, 739.99, 587.33, 440.0],
  [261.63, 392.0, 493.88, 523.25, 659.25, 783.99, 659.25, 493.88],
  [293.66, 440.0, 587.33, 659.25, 739.99, 880.0, 739.99, 587.33],
];
const SHOT6_MELODY = {
  2: 587.33, 4: 783.99, 6: 739.99,
  8: 880.0, 11: 783.99, 13: 659.25, 15: 587.33,
  16: 659.25, 18: 783.99, 20: 987.77, 22: 880.0,
  24: 783.99, 26: 880.0, 28: 1174.66, 30: 987.77,
};

// Shot 8 (60-68s 六座奇幻岛接力长出六大器官): 六阶逐岛爬升辉煌管弦与明亮钟琴
const SHOT8_ISLANDS = [
  { bass: 130.81, chord: [261.63, 329.63, 392.0], bells: [523.25, 659.25, 783.99, 1046.5] },
  { bass: 146.83, chord: [293.66, 369.99, 440.0], bells: [587.33, 739.99, 880.0, 1174.66] },
  { bass: 164.81, chord: [329.63, 415.3, 493.88], bells: [659.25, 830.61, 987.77, 1318.51] },
  { bass: 174.61, chord: [349.23, 440.0, 523.25], bells: [698.46, 880.0, 1046.5, 1396.91] },
  { bass: 196.0, chord: [392.0, 493.88, 587.33], bells: [783.99, 987.77, 1174.66, 1567.98] },
  { bass: 220.0, chord: [440.0, 554.37, 659.25, 783.99], bells: [880.0, 1108.73, 1318.51, 1760.0] },
];

// Shot 9 (68-76s 夜海迎战五头失控巨兽): C Phrygian 低音脉冲与磅礴圆号对峙和弦
const SHOT9_HORNS = {
  0: [130.81, 196.0, 261.63],
  6: [138.59, 207.65, 277.18],
  12: [155.56, 233.08, 311.13],
  16: [130.81, 196.0, 261.63, 311.13],
  22: [174.61, 261.63, 349.23],
  26: [123.47, 196.0, 293.66],
};

// Shot 10 (76-84s 晨曦天空造物港鸣笛远航): 3/4 田园交响华尔兹大高潮 -> 主大九和弦收束
const SHOT10_WALTZ = [
  { bass: 130.81, chord: [261.63, 329.63, 493.88, 587.33], mel: [[0, 783.99], [2, 880.0], [4, 987.77]] },
  { bass: 174.61, chord: [261.63, 349.23, 440.0, 523.25], mel: [[0, 1046.5], [3, 987.77], [4, 880.0]] },
  { bass: 146.83, chord: [293.66, 349.23, 440.0, 523.25], mel: [[0, 783.99], [2, 880.0], [4, 1174.66]] },
  { bass: 164.81, chord: [246.94, 329.63, 392.0, 493.88], mel: [[0, 1318.51], [3, 1174.66], [4, 1046.5]] },
  { bass: 98.0, chord: [261.63, 349.23, 440.0, 587.33], mel: [[0, 880.0], [2, 987.77], [4, 1174.66]] },
];
const SHOT10_FINALE_GLISS = [261.63, 293.66, 329.63, 392.0, 493.88, 523.25, 587.33, 783.99, 987.77, 1174.66];

function safeFreq(f, fallback = 440) {
  const n = Number(f);
  if (!Number.isFinite(n) || n < 20) return fallback;
  return Math.min(18000, n);
}

function safeGain(g, min = 0.00008) {
  const n = Number(g);
  if (!Number.isFinite(n) || n <= min) return min;
  return Math.min(2.0, n);
}

function clamp(v, lo, hi) {
  const n = Number(v);
  if (!Number.isFinite(n)) return lo;
  return Math.max(lo, Math.min(hi, n));
}

function nowMs() {
  if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
    return performance.now();
  }
  return Date.now();
}

function parseShotIndex(shotIdx) {
  if (shotIdx === null || shotIdx === undefined || shotIdx === false || shotIdx === '') {
    return -1;
  }
  const n = Number(shotIdx);
  if (!Number.isFinite(n)) return -1;
  const idx = Math.floor(n);
  return idx >= 0 && idx <= 10 ? idx : -1;
}

export function createAudio() {
  let ctx = null;
  let master = null;
  let dryBus = null;
  let wetSend = null;
  let wetReturn = null;
  let musicBus = null;
  let musicWetBus = null;
  let musicEpochBus = null;
  let ambienceBus = null;
  let voiceBus = null;
  let voiceWetSend = null;
  let voiceAnalyser = null;
  let voiceData = null;
  let analyser = null;
  let data = null;
  let noiseBuf = null;
  let wind = null;
  let fire = null;
  let hum = null;

  let muted = false;
  let musicMuted = false;
  let voiceDuckActive = false;
  let voiceUnduckTimer = null;
  let voiceManifest = null;
  let voiceManifestUrl = '';
  let voiceManifestPromise = null;
  let voiceExternalAvailable = null;
  const voiceSpriteBuffers = new Map();
  const voiceSpritePromises = new Map();
  let voiceEpoch = 0;
  let voiceMouthOpen = 0;
  let lastVoiceSourceKind = 'none';
  let activeVoiceSource = null;
  let activeVoiceGain = null;
  let activeVoiceSynthNodes = [];
  let activeVoiceSynthBus = null;
  let activeVoiceTimers = [];
  let activeMouthTimer = null;
  let activeOnMouth = null;
  let activeVoice = {
    playing: false,
    cueKey: '',
    speakerId: '',
    archetype: 'boy',
  };
  let autoUnlockBound = false;
  let loopTimer = 0;
  let cinemaAct = 0;
  let cinemaShot = -1;
  let currentMood = 'meadow';
  let scoreStep = 0;
  let nextNoteTime = 0;
  let lastCardHoverMs = -Infinity;

  function resumeCtx() {
    if (!ctx || ctx.state !== 'suspended') return;
    try {
      const p = ctx.resume && ctx.resume();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    } catch (e) {}
  }

  function makePanner(pan = 0) {
    const p = clamp(pan, -1, 1);
    if (ctx && typeof ctx.createStereoPanner === 'function') {
      const node = ctx.createStereoPanner();
      if (node.pan) node.pan.value = p;
      return node;
    }
    const fallback = ctx.createGain();
    fallback.gain.value = 1;
    return fallback;
  }

  function routeOutput(inputNode, { wet = 0.25, pan = 0, target = null } = {}) {
    const destDry = target || dryBus || master;
    const destWet = (target && target._wetTarget) ? target._wetTarget : wetSend;
    if (!ctx || !destDry) return inputNode;
    const p = clamp(pan, -1, 1);
    const out = p !== 0 ? makePanner(p) : ctx.createGain();
    if (!out.pan && out.gain) out.gain.value = 1;
    inputNode.connect(out);
    out.connect(destDry);
    const w = clamp(wet, 0, 1);
    if (w > 0.005 && destWet) {
      const sendGain = ctx.createGain();
      sendGain.gain.value = w;
      out.connect(sendGain);
      sendGain.connect(destWet);
      return { tail: out, sendGain };
    }
    return { tail: out, sendGain: null };
  }

  function attachAutoDisconnect(sourceNode, routed) {
    if (!sourceNode || !routed) return;
    sourceNode.onended = () => {
      try { if (routed.tail) routed.tail.disconnect(); } catch (e) {}
      try { if (routed.sendGain) routed.sendGain.disconnect(); } catch (e) {}
    };
  }

  function makeNoise() {
    const sr = Math.max(8000, Number(ctx.sampleRate) || 44100);
    const len = Math.floor(sr * 2);
    const buf = ctx.createBuffer(1, len, sr);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  function loopNoise(type, freq, q, gainVal) {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = safeFreq(freq, 400);
    f.Q.value = Math.max(0.1, q);
    const g = ctx.createGain();
    g.gain.value = Math.max(0, gainVal);
    src.connect(f);
    f.connect(g);
    g.connect(ambienceBus || dryBus || master);
    src.start();
    return { g, f };
  }

  function buildReverbNetwork() {
    dryBus = ctx.createGain();
    dryBus.gain.value = 1.0;
    dryBus.connect(master);

    wetSend = ctx.createGain();
    wetSend.gain.value = 1.0;
    wetReturn = ctx.createGain();
    wetReturn.gain.value = 0.44;
    wetReturn.connect(master);

    if (typeof ctx.createDelay !== 'function') {
      const softLp = ctx.createBiquadFilter();
      softLp.type = 'lowpass';
      softLp.frequency.value = 1750;
      wetSend.connect(softLp);
      softLp.connect(wetReturn);
      return;
    }

    // 输入高通滤除浑浊低频，进入早期反射 + 0.19s / 0.31s 双路交叉反馈低通混响网络
    const preHp = ctx.createBiquadFilter();
    preHp.type = 'highpass';
    preHp.frequency.value = 145;
    preHp.Q.value = 0.65;
    wetSend.connect(preHp);

    const earlyDelay = ctx.createDelay(1.0);
    earlyDelay.delayTime.value = 0.055;
    const earlyLp = ctx.createBiquadFilter();
    earlyLp.type = 'lowpass';
    earlyLp.frequency.value = 2400;
    const earlyGain = ctx.createGain();
    earlyGain.gain.value = 0.32;
    preHp.connect(earlyDelay);
    earlyDelay.connect(earlyLp);
    earlyLp.connect(earlyGain);
    earlyGain.connect(wetReturn);

    const delayL = ctx.createDelay(1.0);
    delayL.delayTime.value = 0.19;
    const lpL = ctx.createBiquadFilter();
    lpL.type = 'lowpass';
    lpL.frequency.value = 1750;
    lpL.Q.value = 0.6;
    const fbL = ctx.createGain();
    fbL.gain.value = 0.4;
    const panL = makePanner(-0.68);

    const delayR = ctx.createDelay(1.0);
    delayR.delayTime.value = 0.31;
    const lpR = ctx.createBiquadFilter();
    lpR.type = 'lowpass';
    lpR.frequency.value = 1750;
    lpR.Q.value = 0.6;
    const fbR = ctx.createGain();
    fbR.gain.value = 0.38;
    const panR = makePanner(0.68);

    preHp.connect(delayL);
    preHp.connect(delayR);

    delayL.connect(lpL);
    lpL.connect(panL);
    panL.connect(wetReturn);
    lpL.connect(fbL);
    fbL.connect(delayR);

    delayR.connect(lpR);
    lpR.connect(panR);
    panR.connect(wetReturn);
    lpR.connect(fbR);
    fbR.connect(delayL);
  }

  function rotateEpochBus(fadeDur = 0.42) {
    if (!ctx || !musicBus) return null;
    const now = Math.max(0, Number(ctx.currentTime) || 0);
    if (musicEpochBus) {
      const oldDry = musicEpochBus;
      const oldWet = musicEpochBus._wetTarget;
      const tc = Math.max(0.04, fadeDur * 0.28);
      try { oldDry.gain.setTargetAtTime(0.0001, now, tc); } catch (e) {}
      try { if (oldWet) oldWet.gain.setTargetAtTime(0.0001, now, tc); } catch (e) {}
      if (typeof setTimeout === 'function') {
        const timer = setTimeout(() => {
          try { oldDry.disconnect(); } catch (e) {}
          try { if (oldWet) oldWet.disconnect(); } catch (e) {}
        }, Math.ceil((fadeDur + 0.6) * 1000));
        if (timer && typeof timer.unref === 'function') timer.unref();
      }
    }
    const freshDry = ctx.createGain();
    freshDry.gain.setValueAtTime(0.0001, now);
    freshDry.gain.setTargetAtTime(1.0, now, 0.06);
    freshDry.connect(musicBus);

    if (musicWetBus) {
      const freshWet = ctx.createGain();
      freshWet.gain.setValueAtTime(0.0001, now);
      freshWet.gain.setTargetAtTime(1.0, now, 0.06);
      freshWet.connect(musicWetBus);
      freshDry._wetTarget = freshWet;
    }
    musicEpochBus = freshDry;
    return freshDry;
  }

  function init() {
    if (ctx) {
      resumeCtx();
      return;
    }
    const win = typeof window !== 'undefined' ? window : globalThis;
    const AC = win && (win.AudioContext || win.webkitAudioContext);
    if (!AC) return;
    try {
      ctx = new AC();
    } catch (e) {
      ctx = null;
      return;
    }

    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.58;

    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 16;
    comp.ratio.value = 4.5;
    comp.attack.value = 0.004;
    comp.release.value = 0.22;

    analyser = ctx.createAnalyser();
    analyser.fftSize = 1024;
    data = new Float32Array(analyser.fftSize);

    master.connect(comp);
    comp.connect(analyser);
    analyser.connect(ctx.destination);

    buildReverbNetwork();

    ambienceBus = ctx.createGain();
    ambienceBus.gain.value = 1.0;
    ambienceBus.connect(dryBus);

    voiceBus = ctx.createGain();
    voiceBus.gain.value = 1.0;
    voiceBus.connect(dryBus);
    if (wetSend) {
      voiceWetSend = ctx.createGain();
      voiceWetSend.gain.value = 0.08;
      voiceBus.connect(voiceWetSend);
      voiceWetSend.connect(wetSend);
    }
    voiceAnalyser = ctx.createAnalyser();
    voiceAnalyser.fftSize = 256;
    voiceData = new Float32Array(voiceAnalyser.fftSize);
    voiceBus.connect(voiceAnalyser);

    const initialMusicGain = musicMuted ? 0 : (voiceDuckActive ? 0.82 * 0.38 : 0.82);
    musicBus = ctx.createGain();
    musicBus.gain.value = initialMusicGain;
    musicBus.connect(dryBus);

    musicWetBus = ctx.createGain();
    musicWetBus.gain.value = initialMusicGain;
    musicWetBus.connect(wetSend);
    rotateEpochBus(0.1);

    noiseBuf = makeNoise();
    wind = loopNoise('bandpass', 420, 0.5, 0.026);
    fire = loopNoise('lowpass', 260, 0.7, 0.035);

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = 58;
    hum = ctx.createGain();
    hum.gain.value = 0.02;
    osc.connect(hum);
    hum.connect(ambienceBus);
    osc.start();

    resumeCtx();
    loopTimer = 0;
    scoreStep = 0;
    nextNoteTime = (Number(ctx.currentTime) || 0) + 0.04;
  }

  function resolveStartTime(when = 0, absTime = null) {
    const now = Math.max(0, Number(ctx.currentTime) || 0);
    if (absTime !== null && Number.isFinite(Number(absTime))) {
      return Math.max(now, Number(absTime) + Math.max(0, Number(when) || 0));
    }
    return now + Math.max(0, Number(when) || 0);
  }

  function tone({
    freq = 440,
    end = freq,
    dur = 0.2,
    type = 'sine',
    gain = 0.1,
    when = 0,
    absTime = null,
    attack = 0.01,
    detune = 0,
    wet = 0.22,
    pan = 0,
    filterFreq = 0,
    filterEnd = 0,
    filterQ = 0.8,
    target = null,
  } = {}) {
    if (!ctx) return;
    const t0 = resolveStartTime(when, absTime);
    const d = Math.max(0.018, Number(dur) || 0.2);
    const atk = clamp(attack, 0.002, d * 0.75);
    const f0 = safeFreq(freq, 440);
    const f1 = safeFreq(end, f0);
    const pk = safeGain(gain, 0.00015);

    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, t0);
    if (Math.abs(f1 - f0) > 0.05) {
      o.frequency.exponentialRampToValueAtTime(f1, t0 + d);
    }
    if (detune && Number.isFinite(Number(detune)) && o.detune) {
      o.detune.value = Number(detune);
    }

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.00008, t0);
    g.gain.exponentialRampToValueAtTime(pk, t0 + atk);
    g.gain.exponentialRampToValueAtTime(0.00008, t0 + d);

    let flt = null;
    if (filterFreq > 20) {
      flt = ctx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.Q.value = clamp(filterQ, 0.2, 12);
      const ff0 = safeFreq(filterFreq, 1800);
      flt.frequency.setValueAtTime(ff0, t0);
      if (filterEnd > 20 && Math.abs(filterEnd - ff0) > 1) {
        flt.frequency.exponentialRampToValueAtTime(safeFreq(filterEnd, ff0), t0 + d);
      }
      o.connect(flt);
      flt.connect(g);
    } else {
      o.connect(g);
    }

    const routed = routeOutput(g, { wet, pan, target });
    attachAutoDisconnect(o, routed);
    o.start(t0);
    o.stop(t0 + d + 0.05);
    return { source: o, gain: g, filter: flt, routed };
  }

  function noise({
    dur = 0.15,
    type = 'bandpass',
    freq = 800,
    endFreq = freq,
    q = 1,
    gain = 0.12,
    when = 0,
    absTime = null,
    attack = 0.008,
    wet = 0.16,
    pan = 0,
    target = null,
  } = {}) {
    if (!ctx || !noiseBuf) return;
    const t0 = resolveStartTime(when, absTime);
    const d = Math.max(0.015, Number(dur) || 0.15);
    const atk = clamp(attack, 0.002, d * 0.75);
    const f0 = safeFreq(freq, 800);
    const f1 = safeFreq(endFreq, f0);
    const pk = safeGain(gain, 0.00015);

    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;

    const f = ctx.createBiquadFilter();
    f.type = type;
    f.Q.value = clamp(q, 0.1, 18);
    f.frequency.setValueAtTime(f0, t0);
    if (Math.abs(f1 - f0) > 0.5) {
      f.frequency.exponentialRampToValueAtTime(f1, t0 + d);
    }

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.00008, t0);
    g.gain.exponentialRampToValueAtTime(pk, t0 + atk);
    g.gain.exponentialRampToValueAtTime(0.00008, t0 + d);

    src.connect(f);
    f.connect(g);
    const routed = routeOutput(g, { wet, pan, target });
    attachAutoDisconnect(src, routed);
    src.start(t0, Math.random() * 1.4);
    src.stop(t0 + d + 0.05);
    return { source: src, gain: g, filter: f, routed };
  }

  // 器乐合成基元 1：竖琴拨弦（带琴弦高频自然阻尼包络与立体声声像）
  function harpPluck(freq, {
    dur = 0.85,
    gain = 0.055,
    when = 0,
    absTime = null,
    wet = 0.58,
    pan = null,
    target = null,
  } = {}) {
    if (!ctx) return;
    const f = safeFreq(freq, 330);
    const autoPan = pan !== null ? pan : clamp(((f - 260) / 520) * 0.45, -0.42, 0.42);
    tone({
      freq: f,
      dur,
      type: 'triangle',
      gain,
      when,
      absTime,
      attack: 0.006,
      filterFreq: Math.min(7200, f * 4.4),
      filterEnd: Math.max(180, f * 1.35),
      filterQ: 0.85,
      wet,
      pan: autoPan,
      target,
    });
    tone({
      freq: f * 2,
      dur: dur * 0.48,
      type: 'sine',
      gain: gain * 0.34,
      when: when + 0.003,
      absTime,
      attack: 0.005,
      wet: wet * 1.05,
      pan: autoPan,
      target,
    });
    tone({
      freq: f * 3,
      dur: Math.min(0.14, dur * 0.2),
      type: 'sine',
      gain: gain * 0.14,
      when: when + 0.002,
      absTime,
      attack: 0.003,
      wet: wet * 0.8,
      pan: autoPan,
      target,
    });
  }

  // 器乐合成基元 2：钢片琴 / 钟琴（Celesta）清澈泛音列
  function celestaNote(freq, {
    dur = 0.72,
    gain = 0.058,
    when = 0,
    absTime = null,
    wet = 0.66,
    pan = 0.12,
    target = null,
  } = {}) {
    if (!ctx) return;
    const f = safeFreq(freq, 523.25);
    tone({
      freq: f,
      dur,
      type: 'sine',
      gain,
      when,
      absTime,
      attack: 0.005,
      wet,
      pan,
      target,
    });
    tone({
      freq: f * 2,
      dur: dur * 0.52,
      type: 'sine',
      gain: gain * 0.32,
      when: when + 0.004,
      absTime,
      attack: 0.004,
      wet: Math.min(0.9, wet + 0.08),
      pan: -pan * 0.6,
      target,
    });
    tone({
      freq: f * 3.01,
      dur: Math.min(0.11, dur * 0.18),
      type: 'triangle',
      gain: gain * 0.16,
      when,
      absTime,
      attack: 0.003,
      wet: wet * 0.8,
      pan,
      target,
    });
  }

  // 器乐合成基元 3：温暖弦乐 / 木管铺底（双振荡器微失谐 + 柔顺低通呼吸）
  function warmPad(freqs, {
    dur = 1.9,
    gain = 0.026,
    when = 0,
    absTime = null,
    wet = 0.72,
    cutoff = 1080,
    target = null,
  } = {}) {
    if (!ctx || !Array.isArray(freqs)) return;
    const count = Math.max(1, freqs.length);
    const perVoice = gain / Math.sqrt(count);
    freqs.forEach((rawF, idx) => {
      const f = safeFreq(rawF, 261.63);
      const pan = count > 1 ? ((idx / (count - 1)) * 2 - 1) * 0.48 : 0;
      tone({
        freq: f,
        dur,
        type: 'sawtooth',
        detune: -6,
        gain: perVoice * 0.72,
        when,
        absTime,
        attack: Math.min(0.42, dur * 0.28),
        filterFreq: cutoff,
        filterEnd: Math.max(260, cutoff * 0.52),
        filterQ: 0.75,
        wet,
        pan,
        target,
      });
      tone({
        freq: f,
        dur,
        type: 'triangle',
        detune: 6,
        gain: perVoice * 0.85,
        when: when + 0.012,
        absTime,
        attack: Math.min(0.45, dur * 0.3),
        filterFreq: cutoff * 1.15,
        filterEnd: Math.max(280, cutoff * 0.6),
        filterQ: 0.65,
        wet,
        pan: -pan * 0.5,
        target,
      });
    });
  }

  // 器乐合成基元 4：大提琴长音 / 紧凑低音脉冲
  function bassVoice(freq, {
    dur = 0.45,
    gain = 0.055,
    when = 0,
    absTime = null,
    staccato = false,
    wet = 0.24,
    target = null,
  } = {}) {
    if (!ctx) return;
    const f = safeFreq(freq, 65.41);
    tone({
      freq: f,
      dur,
      type: 'sawtooth',
      gain: gain * 0.78,
      when,
      absTime,
      attack: staccato ? 0.008 : 0.14,
      filterFreq: staccato ? 640 : 340,
      filterEnd: staccato ? 190 : 220,
      filterQ: staccato ? 1.35 : 0.8,
      wet,
      pan: -0.08,
      target,
    });
    tone({
      freq: f,
      dur: dur * 0.95,
      type: 'sine',
      gain: gain * 0.75,
      when,
      absTime,
      attack: staccato ? 0.007 : 0.12,
      wet: wet * 0.5,
      pan: 0,
      target,
    });
  }

  // 器乐合成基元 5：圆号 / 黄铜管五度音程
  function brassVoice(freqs, {
    dur = 0.75,
    gain = 0.038,
    when = 0,
    absTime = null,
    wet = 0.52,
    target = null,
  } = {}) {
    if (!ctx || !Array.isArray(freqs)) return;
    freqs.forEach((rawF, idx) => {
      const f = safeFreq(rawF, 130.81);
      const pan = (idx % 2 === 0 ? -1 : 1) * 0.26;
      tone({
        freq: f * 0.988,
        end: f,
        dur,
        type: 'sawtooth',
        detune: -4,
        gain,
        when,
        absTime,
        attack: Math.min(0.085, dur * 0.25),
        filterFreq: 1320,
        filterEnd: 540,
        filterQ: 1.25,
        wet,
        pan,
        target,
      });
      tone({
        freq: f,
        dur,
        type: 'triangle',
        detune: 5,
        gain: gain * 0.75,
        when: when + 0.008,
        absTime,
        attack: Math.min(0.09, dur * 0.26),
        wet,
        pan: -pan * 0.6,
        target,
      });
    });
  }

  // 器乐合成基元 6：工坊红木马林巴木琴
  function marimbaNote(freq, {
    dur = 0.34,
    gain = 0.045,
    when = 0,
    absTime = null,
    wet = 0.44,
    pan = 0,
    detune = 0,
    target = null,
  } = {}) {
    if (!ctx) return;
    const f = safeFreq(freq, 440);
    tone({
      freq: f,
      dur,
      type: 'sine',
      detune,
      gain,
      when,
      absTime,
      attack: 0.005,
      wet,
      pan,
      target,
    });
    tone({
      freq: f * 3.98,
      dur: Math.min(0.075, dur * 0.24),
      type: 'sine',
      detune,
      gain: gain * 0.26,
      when,
      absTime,
      attack: 0.003,
      wet: wet * 0.8,
      pan,
      target,
    });
  }

  // 器乐合成基元 7：悠扬木管长笛（Flute，含气声起音与柔润偶次泛音）
  function fluteVoice(freq, {
    dur = 0.72,
    gain = 0.048,
    when = 0,
    absTime = null,
    wet = 0.72,
    pan = 0.14,
    target = null,
  } = {}) {
    if (!ctx) return;
    const f = safeFreq(freq, 523.25);
    const atk = Math.min(0.08, dur * 0.28);
    tone({
      freq: f * 0.995,
      end: f,
      dur,
      type: 'sine',
      gain,
      when,
      absTime,
      attack: atk,
      wet,
      pan,
      target,
    });
    tone({
      freq: f * 2,
      dur: dur * 0.82,
      type: 'triangle',
      gain: gain * 0.2,
      when: when + 0.008,
      absTime,
      attack: atk * 1.1,
      filterFreq: Math.min(4800, f * 3.6),
      wet: Math.min(0.9, wet + 0.06),
      pan: pan * 0.7,
      target,
    });
    noise({
      dur: Math.min(0.085, dur * 0.35),
      type: 'bandpass',
      freq: Math.min(4200, f * 2.3),
      q: 3.1,
      gain: gain * 0.16,
      when,
      absTime,
      attack: 0.012,
      wet: wet * 0.75,
      pan,
      target,
    });
  }

  // 器乐合成基元 8：空灵晨光风铃簇（Wind Chimes）
  function windChimeCluster(baseFreq = 1046.5, {
    gain = 0.022,
    when = 0,
    absTime = null,
    wet = 0.82,
    target = null,
  } = {}) {
    if (!ctx) return;
    const base = safeFreq(baseFreq, 1046.5);
    const ratios = [1, 1.25, 1.5, 2.02];
    ratios.forEach((r, idx) => {
      const f = safeFreq(base * r, 1046.5);
      const p = (idx % 2 === 0 ? -1 : 1) * (0.24 + idx * 0.09);
      tone({
        freq: f,
        dur: 0.92 - idx * 0.1,
        type: 'sine',
        gain: gain * (1 - idx * 0.14),
        when: when + idx * 0.042,
        absTime,
        attack: 0.004,
        wet,
        pan: p,
        target,
      });
    });
  }

  // 器乐合成基元 9：不安小调弦乐颤音（Tremolo Strings）
  function tremoloStrings(freqs, {
    stepDur = 0.22,
    gain = 0.026,
    when = 0,
    absTime = null,
    wet = 0.56,
    target = null,
  } = {}) {
    if (!ctx || !Array.isArray(freqs)) return;
    const pulses = 4;
    const subDur = Math.max(0.04, stepDur / pulses);
    const perVoice = gain / Math.sqrt(Math.max(1, freqs.length));
    freqs.forEach((rawF, vIdx) => {
      const f = safeFreq(rawF, 293.66);
      const pan = ((vIdx % 3) - 1) * 0.34;
      for (let p = 0; p < pulses; p++) {
        tone({
          freq: f,
          dur: subDur * 1.15,
          type: 'sawtooth',
          detune: p % 2 === 0 ? -7 : 7,
          gain: perVoice * (p === 0 ? 1.0 : 0.78),
          when: when + p * subDur,
          absTime,
          attack: 0.008,
          filterFreq: 1720,
          filterEnd: 980,
          filterQ: 1.15,
          wet,
          pan,
          target,
        });
      }
    });
  }

  // 器乐合成基元 10：憨厚木管大管（Bassoon 双簧鼻音共振峰）与拨弦大提琴（Pizzicato Cello）
  function bassoonVoice(freq, {
    dur = 0.34,
    gain = 0.052,
    when = 0,
    absTime = null,
    wet = 0.38,
    pan = 0.08,
    target = null,
  } = {}) {
    if (!ctx) return;
    const f = safeFreq(freq, 196.0);
    tone({
      freq: f * 0.992,
      end: f,
      dur,
      type: 'sawtooth',
      gain: gain * 0.86,
      when,
      absTime,
      attack: 0.02,
      filterFreq: Math.max(460, Math.min(1180, f * 3.1)),
      filterEnd: Math.max(320, f * 1.8),
      filterQ: 2.5,
      wet,
      pan,
      target,
    });
    tone({
      freq: f,
      dur: dur * 0.92,
      type: 'triangle',
      gain: gain * 0.62,
      when: when + 0.005,
      absTime,
      attack: 0.018,
      wet: wet * 0.8,
      pan: -pan * 0.5,
      target,
    });
  }

  function pizzCello(freq, {
    dur = 0.32,
    gain = 0.056,
    when = 0,
    absTime = null,
    wet = 0.3,
    pan = -0.18,
    target = null,
  } = {}) {
    if (!ctx) return;
    const f = safeFreq(freq, 98.0);
    tone({
      freq: f * 1.02,
      end: f,
      dur,
      type: 'triangle',
      gain,
      when,
      absTime,
      attack: 0.005,
      filterFreq: Math.min(2200, f * 6.2),
      filterEnd: Math.max(120, f * 1.25),
      filterQ: 1.1,
      wet,
      pan,
      target,
    });
    tone({
      freq: f,
      dur: dur * 0.72,
      type: 'sine',
      gain: gain * 0.68,
      when,
      absTime,
      attack: 0.004,
      wet: wet * 0.6,
      pan,
      target,
    });
  }

  // 器乐合成基元 11：滑稽低音铜管大号滑音（Comic Tuba / Trombone Chromatic Slide）
  function comicTubaSlide(startFreq, endFreq, {
    dur = 0.36,
    gain = 0.064,
    when = 0,
    absTime = null,
    wet = 0.34,
    pan = -0.06,
    target = null,
  } = {}) {
    if (!ctx) return;
    const f0 = safeFreq(startFreq, 116.54);
    const f1 = safeFreq(endFreq, f0 * 0.94);
    tone({
      freq: f0,
      end: f1,
      dur,
      type: 'sawtooth',
      gain,
      when,
      absTime,
      attack: 0.024,
      filterFreq: 940,
      filterEnd: 250,
      filterQ: 2.35,
      wet,
      pan,
      target,
    });
    tone({
      freq: f0,
      end: f1,
      dur: dur * 0.95,
      type: 'triangle',
      gain: gain * 0.76,
      when: when + 0.006,
      absTime,
      attack: 0.022,
      wet: wet * 0.65,
      pan: -pan,
      target,
    });
  }

  // 器乐合成基元 12：竖琴华彩刮奏（Harp Glissando）
  function harpGlissando(notes, {
    spacing = 0.032,
    gain = 0.04,
    when = 0,
    absTime = null,
    wet = 0.72,
    target = null,
  } = {}) {
    if (!ctx || !Array.isArray(notes) || notes.length === 0) return;
    const last = Math.max(1, notes.length - 1);
    notes.forEach((f, idx) => {
      const p = -0.48 + (idx / last) * 0.96;
      harpPluck(f, {
        dur: 0.78,
        gain,
        when: when + idx * spacing,
        absTime,
        wet,
        pan: p,
        target,
      });
    });
  }

  function getShotStepDur(shot) {
    if (shot === 0) return 0.26;
    if (shot === 1) return 0.22;
    if (shot === 2) return 0.29;
    if (shot === 3) return 0.25;
    if (shot === 4) return 0.24;
    if (shot === 5) return 0.25;
    if (shot === 6) return 0.24;
    if (shot === 7) return 0.23;
    if (shot === 8) return 0.215;
    if (shot === 9) return 0.185;
    if (shot === 10) return 0.22;
    return 0.25;
  }

  function scheduleShotStep(shot, step, t) {
    const bus = musicEpochBus || musicBus || dryBus;
    if (!bus) return;

    // Shot 0 (0-8s 信风群岛晨光纸片乘风): 空灵风铃泛音 + 长笛与竖琴 F Lydian 晨光主题
    if (shot === 0) {
      const cycle = step % 32;
      const bar = Math.floor(cycle / 8);
      const sub = cycle % 8;
      if (cycle === 0 || cycle === 16) {
        windChimeCluster(cycle === 0 ? 1046.5 : 1174.66, { gain: 0.022, absTime: t, wet: 0.84, target: bus });
      }
      if (sub === 0) {
        bassVoice(SHOT0_BASS[bar], { dur: 2.0, gain: 0.032, absTime: t, staccato: false, wet: 0.4, target: bus });
        warmPad([SHOT0_HARP[bar][0], SHOT0_HARP[bar][2], SHOT0_HARP[bar][4]], {
          dur: 2.05,
          gain: 0.022,
          absTime: t,
          cutoff: 1220,
          wet: 0.76,
          target: bus,
        });
      }
      harpPluck(SHOT0_HARP[bar][sub], {
        dur: 0.86,
        gain: sub % 4 === 0 ? 0.038 : 0.027,
        absTime: t,
        wet: 0.68,
        target: bus,
      });
      const fl = SHOT0_FLUTE[cycle];
      if (fl) {
        fluteVoice(fl[0], { dur: fl[1], gain: 0.048, absTime: t, wet: 0.76, pan: 0.16, target: bus });
      }
      return;
    }

    // Shot 1 (8-15s 磁暴劈断信风): 不安小调弦乐颤音 + 低沉滚雷铺底
    if (shot === 1) {
      const cycle = step % 32;
      const bar = Math.floor(cycle / 8);
      const sub = cycle % 8;
      if (sub % 2 === 0) {
        tremoloStrings(SHOT1_TREMOLO[bar], { stepDur: 0.44, gain: 0.028, absTime: t, wet: 0.58, target: bus });
      }
      if (sub === 0 || sub === 4) {
        bassVoice(SHOT1_BASS[bar], { dur: 0.92, gain: 0.056, absTime: t, staccato: false, wet: 0.3, target: bus });
        noise({
          dur: 1.05,
          type: 'lowpass',
          freq: sub === 0 ? 185 : 145,
          endFreq: 64,
          q: 0.85,
          gain: sub === 0 ? 0.078 : 0.056,
          absTime: t,
          attack: 0.16,
          wet: 0.68,
          pan: bar % 2 === 0 ? -0.4 : 0.4,
          target: bus,
        });
      }
      if (cycle % 7 === 1) {
        noise({
          dur: 0.038,
          type: 'highpass',
          freq: 2350,
          q: 2.6,
          gain: 0.024,
          absTime: t,
          attack: 0.002,
          wet: 0.32,
          pan: cycle % 2 === 0 ? -0.42 : 0.42,
          target: bus,
        });
      }
      return;
    }

    // Shot 2 (15-22s 词灵号六足踏桥负重苏醒): 大管与拨弦大提琴三拍子蹒跚行进动机
    if (shot === 2) {
      const cycle = step % 24;
      const barIdx = Math.floor(cycle / 6);
      const sub = cycle % 6;
      const barData = SHOT2_BARS[barIdx];
      if (sub === 0) {
        pizzCello(barData.root, { dur: 0.42, gain: 0.064, absTime: t, wet: 0.28, pan: -0.22, target: bus });
        tone({ freq: 76, end: 42, dur: 0.12, type: 'sine', gain: 0.055, absTime: t, attack: 0.006, wet: 0.12, target: bus });
        noise({ dur: 0.065, type: 'lowpass', freq: 310, gain: 0.03, absTime: t, attack: 0.004, wet: 0.12, target: bus });
      } else if (sub === 2 || sub === 4) {
        barData.pizz.forEach((pf, idx) => {
          pizzCello(pf, { dur: 0.26, gain: 0.038, when: idx * 0.012, absTime: t, wet: 0.28, pan: 0.18, target: bus });
        });
      }
      for (let i = 0; i < barData.bassoon.length; i++) {
        if (barData.bassoon[i][0] === sub) {
          bassoonVoice(barData.bassoon[i][1], {
            dur: sub === 5 || sub === 3 ? 0.22 : 0.42,
            gain: 0.054,
            absTime: t,
            wet: 0.42,
            pan: 0.1,
            target: bus,
          });
        }
      }
      return;
    }

    // Shot 3 (22-30s 炉膛小火灵咕嘟睁眼打哈欠): 温暖灵动钢片琴微光音型 + 炉火温暖噼啪声
    if (shot === 3) {
      const cycle = step % 32;
      const bar = Math.floor(cycle / 8);
      const sub = cycle % 8;
      const chord = SHOT3_CHORDS[bar];
      if (sub === 0) {
        warmPad(chord, { dur: 1.95, gain: 0.02, absTime: t, cutoff: 980, wet: 0.72, target: bus });
        noise({ dur: 1.6, type: 'lowpass', freq: 250, q: 0.75, gain: 0.024, absTime: t, attack: 0.35, wet: 0.22, target: bus });
      }
      if (sub === 0 || sub === 3 || sub === 6) {
        const cNote = chord[sub === 0 ? 0 : (sub === 3 ? 1 : 2)];
        harpPluck(cNote, { dur: 0.85, gain: 0.03, absTime: t, wet: 0.66, target: bus });
      }
      const celFreq = SHOT3_CELESTA[cycle];
      if (celFreq) {
        celestaNote(celFreq, { dur: 0.78, gain: 0.05, absTime: t, wet: 0.74, pan: ((cycle % 5) - 2) * 0.14, target: bus });
      }
      if (sub === 2 || sub === 5 || sub === 7) {
        noise({
          dur: 0.026,
          type: 'bandpass',
          freq: 1550 + (cycle % 4) * 320,
          q: 2.8,
          gain: 0.018,
          absTime: t,
          attack: 0.002,
          wet: 0.18,
          pan: sub === 5 ? -0.24 : 0.24,
          target: bus,
        });
      }
      return;
    }

    // Shot 4 (30-38s 下雨接带伞燃起蒸汽): 大调五度共鸣和弦 + 节奏蒸汽活塞呼吸律动
    if (shot === 4) {
      const cycle = step % 32;
      const bar = Math.floor(cycle / 8);
      const sub = cycle % 8;
      const barData = SHOT4_BARS[bar];
      if (sub === 0) {
        bassVoice(barData.bass, { dur: 1.85, gain: 0.048, absTime: t, staccato: false, wet: 0.32, target: bus });
        warmPad(barData.chord, { dur: 1.9, gain: 0.03, absTime: t, cutoff: 1480, wet: 0.74, target: bus });
        brassVoice([barData.chord[0], barData.chord[1]], { dur: 1.35, gain: 0.034, absTime: t, wet: 0.58, target: bus });
      }
      const accent = sub === 2 || sub === 6;
      noise({
        dur: accent ? 0.16 : 0.09,
        type: 'bandpass',
        freq: accent ? 1180 : 720,
        endFreq: accent ? 560 : 880,
        q: 1.7,
        gain: accent ? 0.034 : 0.018,
        absTime: t,
        attack: 0.01,
        wet: 0.28,
        pan: sub % 2 === 0 ? -0.26 : 0.26,
        target: bus,
      });
      if (sub % 2 === 0) {
        const spIdx = Math.floor(sub / 2);
        harpPluck(barData.chord[spIdx], { dur: 0.68, gain: 0.034, absTime: t, wet: 0.62, target: bus });
        celestaNote(barData.spark[spIdx], { dur: 0.62, gain: 0.042, absTime: t, wet: 0.7, pan: (spIdx - 1.5) * 0.2, target: bus });
      }
      return;
    }

    // Shot 5 (38-44s 误接晒被子打嗝熄火): 幽默滑稽的低音铜管下行半音滑音
    if (shot === 5) {
      const cycle = step % 24;
      const slides = {
        0: [146.83, 138.59, 0.42],
        3: [130.81, 123.47, 0.42],
        6: [116.54, 110.0, 0.44],
        9: [103.83, 98.0, 0.46],
        15: [98.0, 58.27, 0.92],
      };
      const sl = slides[cycle];
      if (sl) {
        comicTubaSlide(sl[0], sl[1], { dur: sl[2], gain: cycle === 15 ? 0.072 : 0.06, absTime: t, wet: 0.34, target: bus });
      }
      if (cycle === 2 || cycle === 5 || cycle === 8 || cycle === 20 || cycle === 22) {
        pizzCello(cycle >= 20 ? 185.0 : 233.08 - cycle * 6, {
          dur: 0.18,
          gain: 0.04,
          absTime: t,
          wet: 0.24,
          pan: 0.22,
          target: bus,
        });
      }
      if (cycle === 12) {
        tone({ freq: 196.0, end: 587.33, dur: 0.095, type: 'sine', gain: 0.056, absTime: t, attack: 0.005, wet: 0.3, target: bus });
        noise({
          dur: 0.18,
          type: 'bandpass',
          freq: 920,
          endFreq: 310,
          q: 1.5,
          gain: 0.042,
          when: 0.08,
          absTime: t,
          attack: 0.008,
          wet: 0.26,
          target: bus,
        });
      }
      return;
    }

    // Shot 6 & 7 (44-60s 登上暖灯驾驶舱打出灵枢卡牌): 竖琴华彩刮奏转入自信昂扬领航主题
    if (shot === 6 || shot === 7) {
      const cycle = step % 32;
      const bar = Math.floor(cycle / 8);
      const sub = cycle % 8;
      if (cycle === 0) {
        harpGlissando(shot === 6 ? SHOT6_GLISS : SHOT7_GLISS, {
          spacing: 0.028,
          gain: 0.04,
          absTime: t,
          wet: 0.74,
          target: bus,
        });
      }
      if (sub === 0 || (shot === 7 && sub === 4)) {
        bassVoice(SHOT6_BASS[bar], {
          dur: shot === 7 ? 0.9 : 1.85,
          gain: shot === 7 ? 0.05 : 0.042,
          absTime: t,
          staccato: shot === 7 && sub === 4,
          wet: 0.32,
          target: bus,
        });
      }
      if (sub === 0) {
        warmPad(SHOT6_PADS[bar], {
          dur: 1.92,
          gain: shot === 7 ? 0.034 : 0.028,
          absTime: t,
          cutoff: shot === 7 ? 1560 : 1280,
          wet: 0.74,
          target: bus,
        });
        if (shot === 7) {
          brassVoice([SHOT6_BASS[bar] * 2, SHOT6_PADS[bar][2]], {
            dur: 1.1,
            gain: 0.034,
            absTime: t,
            wet: 0.58,
            target: bus,
          });
        }
      }
      harpPluck(SHOT6_HARP[bar][sub], {
        dur: 0.72,
        gain: sub % 2 === 0 ? 0.036 : 0.026,
        absTime: t,
        wet: 0.64,
        target: bus,
      });
      const mel = SHOT6_MELODY[cycle];
      if (mel) {
        fluteVoice(mel, { dur: 0.68, gain: 0.046, absTime: t, wet: 0.74, pan: -0.14, target: bus });
        celestaNote(shot === 7 ? mel * 2 : mel, {
          dur: 0.74,
          gain: shot === 7 ? 0.038 : 0.044,
          absTime: t,
          wet: 0.74,
          pan: 0.2,
          target: bus,
        });
      }
      return;
    }

    // Shot 8 (60-68s 六座奇幻岛接力长出六大器官): 层层推进的辉煌管弦织体与明亮钟琴爬升
    if (shot === 8) {
      const cycle = step % 36;
      const islandIdx = Math.floor(cycle / 6);
      const sub = cycle % 6;
      const isl = SHOT8_ISLANDS[islandIdx];
      const swell = 0.78 + islandIdx * 0.085;
      if (sub === 0) {
        bassVoice(isl.bass, { dur: 1.25, gain: 0.046 * swell, absTime: t, staccato: false, wet: 0.34, target: bus });
        warmPad(isl.chord, {
          dur: 1.32,
          gain: 0.028 * swell,
          absTime: t,
          cutoff: 1050 + islandIdx * 190,
          wet: 0.76,
          target: bus,
        });
        if (islandIdx >= 2) {
          brassVoice([isl.bass, isl.chord[0], isl.chord[2]], {
            dur: 1.15,
            gain: 0.028 * swell,
            absTime: t,
            wet: 0.62,
            target: bus,
          });
        }
      }
      if (sub < 4) {
        harpPluck(isl.chord[sub % isl.chord.length], {
          dur: 0.62,
          gain: 0.034 * swell,
          absTime: t,
          wet: 0.64,
          target: bus,
        });
        celestaNote(isl.bells[sub], {
          dur: 0.72,
          gain: 0.048 * swell,
          absTime: t,
          wet: 0.76,
          pan: (sub - 1.5) * 0.24,
          target: bus,
        });
      } else if (sub === 4) {
        celestaNote(isl.bells[3], {
          dur: 0.65,
          gain: 0.036 * swell,
          absTime: t,
          wet: 0.78,
          pan: 0.3,
          target: bus,
        });
      }
      return;
    }

    // Shot 9 (68-76s 夜海迎战五头失控巨兽): C Phrygian 低音脉冲与磅礴圆号对峙和弦
    if (shot === 9) {
      const cycle = step % 32;
      const bar = Math.floor(cycle / 8);
      const sub = cycle % 8;
      const accent = sub === 0 || sub === 3 || sub === 6;
      bassVoice(ACT3_OSTINATO[bar][sub], {
        dur: 0.17,
        gain: accent ? 0.064 : 0.042,
        absTime: t,
        staccato: true,
        wet: 0.22,
        target: bus,
      });
      if (accent) {
        tone({
          freq: sub === 0 ? 96 : 82,
          end: 42,
          dur: 0.12,
          type: 'sine',
          gain: sub === 0 ? 0.058 : 0.038,
          absTime: t,
          attack: 0.004,
          wet: 0.2,
          target: bus,
        });
      }
      if (sub === 0) {
        tremoloStrings([523.25, 554.37], { stepDur: 0.37, gain: 0.016, absTime: t, wet: 0.62, target: bus });
      }
      const horns = SHOT9_HORNS[cycle];
      if (horns) {
        brassVoice(horns, {
          dur: cycle % 6 === 0 ? 0.96 : 0.62,
          gain: 0.044,
          absTime: t,
          wet: 0.58,
          target: bus,
        });
      }
      return;
    }

    // Shot 10 (76-84s 晨曦天空造物港鸣笛远航): 田园三拍子交响华尔兹高潮，收束于主大九和弦
    if (shot === 10) {
      const cycle = step % 36;
      const barIdx = Math.floor(cycle / 6);
      const sub = cycle % 6;
      if (barIdx < 5) {
        const barData = SHOT10_WALTZ[barIdx];
        if (sub === 0) {
          bassVoice(barData.bass, { dur: 1.28, gain: 0.05, absTime: t, staccato: false, wet: 0.36, target: bus });
          harpPluck(barData.bass * 2, { dur: 1.35, gain: 0.044, absTime: t, wet: 0.64, pan: -0.26, target: bus });
          warmPad(barData.chord, { dur: 1.36, gain: 0.032, absTime: t, cutoff: 1580, wet: 0.76, target: bus });
          brassVoice([barData.bass * 2, barData.chord[1]], { dur: 1.08, gain: 0.032, absTime: t, wet: 0.6, target: bus });
        } else if (sub === 2 || sub === 4) {
          barData.chord.forEach((cf, idx) => {
            harpPluck(cf, {
              dur: 0.66,
              gain: sub === 2 ? 0.028 : 0.024,
              when: idx * 0.015,
              absTime: t,
              wet: 0.64,
              target: bus,
            });
          });
        }
        for (let i = 0; i < barData.mel.length; i++) {
          if (barData.mel[i][0] === sub) {
            const mf = barData.mel[i][1];
            fluteVoice(mf, { dur: 0.64, gain: 0.046, absTime: t, wet: 0.76, pan: -0.15, target: bus });
            celestaNote(mf, { dur: 0.78, gain: 0.05, absTime: t, wet: 0.76, pan: 0.18, target: bus });
          }
        }
      } else if (sub === 0) {
        // 第 6 小节：圆满辉煌的 C 大九和弦（C - E - G - B - D）交响收束
        harpGlissando(SHOT10_FINALE_GLISS, { spacing: 0.03, gain: 0.042, absTime: t, wet: 0.78, target: bus });
        bassVoice(65.41, { dur: 2.2, gain: 0.054, absTime: t, staccato: false, wet: 0.36, target: bus });
        bassVoice(130.81, { dur: 2.1, gain: 0.044, absTime: t, staccato: false, wet: 0.4, target: bus });
        brassVoice([130.81, 196.0, 261.63, 329.63, 392.0], { dur: 2.05, gain: 0.038, absTime: t, wet: 0.68, target: bus });
        warmPad([261.63, 329.63, 392.0, 493.88, 587.33], {
          dur: 2.35,
          gain: 0.038,
          absTime: t,
          cutoff: 1760,
          wet: 0.82,
          target: bus,
        });
        fluteVoice(1174.66, { dur: 1.9, gain: 0.045, when: 0.12, absTime: t, wet: 0.82, pan: -0.12, target: bus });
        celestaNote(1046.5, { dur: 1.85, gain: 0.05, when: 0.1, absTime: t, wet: 0.82, pan: 0.18, target: bus });
        celestaNote(1174.66, { dur: 1.95, gain: 0.054, when: 0.18, absTime: t, wet: 0.84, pan: -0.2, target: bus });
      } else if (sub === 3) {
        windChimeCluster(1174.66, { gain: 0.02, absTime: t, wet: 0.86, target: bus });
      }
    }
  }

  function getCinemaStepDur(act) {
    if (act === 1) return 0.28;
    if (act === 2) return 0.24;
    if (act === 3) return 0.19;
    if (act === 4) return 0.27;
    return 0.5;
  }

  function getMoodStepDur(mood) {
    if (mood === 'meadow') return 0.34;
    if (mood === 'voyage') return 0.28;
    if (mood === 'boss') return 0.24;
    if (mood === 'forge') return 0.27;
    return 1.0;
  }

  function scheduleCinemaStep(act, step, t) {
    const bus = musicEpochBus || musicBus || dryBus;
    if (!bus) return;

    if (act === 1) {
      const cycle = step % 32;
      const bar = Math.floor(cycle / 8);
      const sub = cycle % 8;
      if (sub === 0) {
        bassVoice(ACT1_BASS[bar], { dur: 2.35, gain: 0.048, absTime: t, staccato: false, wet: 0.34, target: bus });
        warmPad([ACT1_BASS[bar] * 2, ACT1_HARP[bar][2]], { dur: 2.2, gain: 0.02, absTime: t, cutoff: 680, wet: 0.68, target: bus });
        noise({
          dur: 2.1,
          type: 'bandpass',
          freq: bar % 2 === 0 ? 310 : 480,
          endFreq: bar % 2 === 0 ? 520 : 280,
          q: 0.85,
          gain: 0.018,
          absTime: t,
          attack: 0.65,
          wet: 0.6,
          pan: bar % 2 === 0 ? -0.45 : 0.45,
          target: bus,
        });
      }
      harpPluck(ACT1_HARP[bar][sub], {
        dur: 0.92,
        gain: sub === 0 || sub === 4 ? 0.044 : 0.032,
        absTime: t,
        wet: 0.64,
        target: bus,
      });
      for (let i = 0; i < ACT1_CELESTA.length; i++) {
        if (ACT1_CELESTA[i].step === cycle) {
          celestaNote(ACT1_CELESTA[i].freq, { dur: 1.15, gain: 0.038, absTime: t, wet: 0.75, pan: 0.25, target: bus });
        }
      }
      return;
    }

    if (act === 2) {
      const cycle = step % 32;
      const bar = Math.floor(cycle / 8);
      const sub = cycle % 8;
      if (sub === 0) {
        bassVoice(ACT2_BASS[bar], { dur: 1.95, gain: 0.042, absTime: t, staccato: false, wet: 0.3, target: bus });
        warmPad(ACT2_PADS[bar], { dur: 1.98, gain: 0.032, absTime: t, cutoff: 1350, wet: 0.74, target: bus });
      }
      harpPluck(ACT2_HARP[bar][sub], {
        dur: 0.76,
        gain: sub % 2 === 0 ? 0.036 : 0.026,
        absTime: t,
        wet: 0.62,
        target: bus,
      });
      const melFreq = ACT2_MELODY[cycle];
      if (melFreq) {
        celestaNote(melFreq, { dur: 0.88, gain: 0.052, absTime: t, wet: 0.72, pan: 0.18, target: bus });
      }
      return;
    }

    if (act === 3) {
      const cycle = step % 32;
      const bar = Math.floor(cycle / 8);
      const sub = cycle % 8;
      const accent = sub === 0 || sub === 3 || sub === 6;
      bassVoice(ACT3_OSTINATO[bar][sub], {
        dur: 0.17,
        gain: accent ? 0.058 : 0.038,
        absTime: t,
        staccato: true,
        wet: 0.2,
        target: bus,
      });
      if (accent) {
        noise({
          dur: 0.028,
          type: 'bandpass',
          freq: sub === 0 ? 1950 : 1480,
          q: 3.6,
          gain: 0.015,
          absTime: t,
          attack: 0.003,
          wet: 0.22,
          pan: sub === 3 ? -0.35 : 0.35,
          target: bus,
        });
      }
      const brassChord = ACT3_BRASS[cycle];
      if (brassChord) {
        brassVoice(brassChord, {
          dur: cycle % 8 === 0 ? 0.92 : 0.42,
          gain: 0.036,
          absTime: t,
          wet: 0.54,
          target: bus,
        });
      }
      return;
    }

    if (act === 4) {
      // 3/4 拍田园华尔兹：每小节 6 个八分音符细分（0, 2, 4 对应第 1, 2, 3 拍）
      const cycle = step % 48;
      const barIdx = Math.floor(cycle / 6);
      const sub = cycle % 6;
      const barData = ACT4_BARS[barIdx];
      if (sub === 0) {
        harpPluck(barData.bass, { dur: 1.5, gain: 0.046, absTime: t, wet: 0.62, pan: -0.25, target: bus });
        warmPad([barData.bass * 2, barData.chord[1]], {
          dur: 1.58,
          gain: barIdx === 7 ? 0.03 : 0.022,
          absTime: t,
          cutoff: 1120,
          wet: 0.72,
          target: bus,
        });
      } else if (sub === 2 || sub === 4) {
        barData.chord.forEach((cf, idx) => {
          harpPluck(cf, {
            dur: 0.68,
            gain: sub === 2 ? 0.026 : 0.022,
            when: idx * 0.018,
            absTime: t,
            wet: 0.62,
            target: bus,
          });
        });
      }
      for (let i = 0; i < barData.mel.length; i++) {
        if (barData.mel[i][0] === sub) {
          celestaNote(barData.mel[i][1], {
            dur: barIdx === 7 && sub === 4 ? 1.45 : 0.86,
            gain: 0.048,
            absTime: t,
            wet: 0.72,
            pan: 0.16,
            target: bus,
          });
        }
      }
    }
  }

  function scheduleMoodStep(mood, step, t) {
    const bus = musicEpochBus || musicBus || dryBus;
    if (!bus || mood === 'silent' || musicMuted) return;

    if (mood === 'meadow') {
      // 16-bar continuous pastoral score: acoustic guitar/harp arpeggio + lyrical flute + celesta shimmer
      const cycle = step % 64;
      const barIdx = Math.floor(cycle / 4);
      const sub = cycle % 4;
      const bar = MEADOW_BARS[barIdx];
      if (sub === 0) {
        bassVoice(bar.bass, { dur: 1.35, gain: 0.032, absTime: t, staccato: false, wet: 0.36, target: bus });
        if (barIdx % 2 === 0) {
          warmPad([bar.arp[0], bar.arp[1], bar.arp[2]], {
            dur: 2.65,
            gain: 0.018,
            absTime: t,
            cutoff: 1180,
            wet: 0.76,
            target: bus,
          });
        }
      }
      harpPluck(bar.arp[sub], {
        dur: 0.78,
        gain: sub === 0 ? 0.036 : 0.027,
        absTime: t,
        wet: 0.68,
        pan: (sub - 1.5) * 0.22,
        target: bus,
      });
      const flNote = bar.fl[sub];
      if (flNote > 0) {
        fluteVoice(flNote, { dur: 0.64, gain: 0.04, absTime: t, wet: 0.76, pan: 0.14, target: bus });
      }
      if (sub === 2 && bar.cel > 0) {
        celestaNote(bar.cel, { dur: 0.85, gain: 0.028, absTime: t, wet: 0.8, pan: -0.22, target: bus });
      }
      return;
    }

    if (mood === 'voyage') {
      // 16-bar 3/4 trade-wind sailing waltz: pizzicato strings + harp arpeggios + woodwind lead
      const cycle = step % 96;
      const barIdx = Math.floor(cycle / 6);
      const sub = cycle % 6;
      const bar = VOYAGE_BARS[barIdx];
      if (sub === 0) {
        pizzCello(bar.root, { dur: 0.42, gain: 0.046, absTime: t, wet: 0.3, pan: -0.2, target: bus });
        if (barIdx % 2 === 0) {
          warmPad(bar.chord, { dur: 3.1, gain: 0.018, absTime: t, cutoff: 1260, wet: 0.76, target: bus });
        }
      } else if (sub === 2 || sub === 4) {
        bar.chord.forEach((cf, idx) => {
          harpPluck(cf, {
            dur: 0.56,
            gain: sub === 2 ? 0.025 : 0.021,
            when: idx * 0.014,
            absTime: t,
            wet: 0.66,
            pan: 0.18,
            target: bus,
          });
        });
      }
      for (let i = 0; i < bar.mel.length; i++) {
        if (bar.mel[i][0] === sub) {
          const mf = bar.mel[i][1];
          fluteVoice(mf, { dur: 0.54, gain: 0.038, absTime: t, wet: 0.74, pan: -0.14, target: bus });
          if (barIdx >= 8 && sub === 0) {
            celestaNote(mf, { dur: 0.66, gain: 0.026, absTime: t, wet: 0.78, pan: 0.24, target: bus });
          }
        }
      }
      return;
    }

    if (mood === 'boss') {
      // 16-bar night-shift monster groove: driving cello ostinato + brass tension chords
      const cycle = step % 64;
      const barIdx = Math.floor(cycle / 4);
      const sub = cycle % 4;
      const bar = BOSS_BARS[barIdx];
      const accent = sub === 0 || sub === 2;
      bassVoice(bar.ost[sub], {
        dur: 0.2,
        gain: accent ? 0.048 : 0.034,
        absTime: t,
        staccato: true,
        wet: 0.24,
        target: bus,
      });
      if (sub === 0 && bar.brass) {
        brassVoice(bar.brass, { dur: 0.68, gain: 0.03, absTime: t, wet: 0.56, target: bus });
      }
      if (sub === 2 && bar.bell > 0) {
        celestaNote(bar.bell, { dur: 0.52, gain: 0.028, absTime: t, wet: 0.72, pan: 0.24, target: bus });
      }
      return;
    }

    if (mood === 'forge') {
      // 16-bar Dawn Forge pastoral triumph waltz: marimba + harp + warm brass/flute
      const cycle = step % 96;
      const barIdx = Math.floor(cycle / 6);
      const sub = cycle % 6;
      const bar = FORGE_WALTZ_BARS[barIdx];
      if (sub === 0) {
        bassVoice(bar.bass, { dur: 1.25, gain: 0.034, absTime: t, staccato: false, wet: 0.36, target: bus });
        harpPluck(bar.bass * 2, { dur: 1.2, gain: 0.034, absTime: t, wet: 0.64, pan: -0.24, target: bus });
        if (barIdx % 2 === 0) {
          warmPad(bar.chord, { dur: 3.0, gain: 0.02, absTime: t, cutoff: 1420, wet: 0.76, target: bus });
        }
      } else if (sub === 2 || sub === 4) {
        marimbaNote(bar.chord[sub === 2 ? 1 : 2], {
          dur: 0.42,
          gain: 0.028,
          absTime: t,
          wet: 0.54,
          pan: sub === 2 ? -0.18 : 0.18,
          target: bus,
        });
        harpPluck(bar.chord[0], { dur: 0.55, gain: 0.022, absTime: t, wet: 0.64, target: bus });
      }
      for (let i = 0; i < bar.mel.length; i++) {
        if (bar.mel[i][0] === sub) {
          const mf = bar.mel[i][1];
          celestaNote(mf, { dur: 0.68, gain: 0.036, absTime: t, wet: 0.76, pan: 0.16, target: bus });
          if (barIdx >= 8) {
            fluteVoice(mf, { dur: 0.58, gain: 0.03, absTime: t, wet: 0.76, pan: -0.16, target: bus });
          }
        }
      }
    }
  }

  function pumpScore() {
    if (!ctx || muted || ctx.state === 'closed') return;
    if (cinemaShot < 0 && cinemaAct === 0 && currentMood === 'silent') return;

    const now = Math.max(0, Number(ctx.currentTime) || 0);
    if (!Number.isFinite(nextNoteTime) || nextNoteTime < now - 0.14) {
      nextNoteTime = now + 0.025;
    }

    const lookahead = 0.22;
    let guard = 0;
    while (nextNoteTime < now + lookahead && guard < 8) {
      if (cinemaShot >= 0 && cinemaShot <= 10) {
        scheduleShotStep(cinemaShot, scoreStep, nextNoteTime);
        nextNoteTime += getShotStepDur(cinemaShot);
      } else if (cinemaAct >= 1 && cinemaAct <= 4) {
        scheduleCinemaStep(cinemaAct, scoreStep, nextNoteTime);
        nextNoteTime += getCinemaStepDur(cinemaAct);
      } else {
        scheduleMoodStep(currentMood, scoreStep, nextNoteTime);
        nextNoteTime += getMoodStepDur(currentMood);
      }
      scoreStep += 1;
      guard += 1;
    }
  }

  function setCinemaShot(shotIdx = -1) {
    const next = parseShotIndex(shotIdx);
    if (next === cinemaShot) {
      if (ctx && next >= 0) pumpScore();
      return;
    }
    cinemaShot = next;
    cinemaAct = next >= 0 ? SHOT_TO_ACT[next] : 0;
    scoreStep = 0;
    if (ctx) {
      resumeCtx();
      const fadeDur = (next === 1 || next === 5) ? 0.18 : 0.38;
      rotateEpochBus(fadeDur);
      nextNoteTime = (Number(ctx.currentTime) || 0) + 0.022;
      pumpScore();
    }
  }

  function setCinemaAct(actNum = 0) {
    const raw = Math.floor(Number(actNum) || 0);
    const next = raw >= 1 && raw <= 4 ? raw : 0;
    if (next === 0) {
      if (cinemaAct === 0 && cinemaShot < 0) return;
      cinemaShot = -1;
      cinemaAct = 0;
      scoreStep = 0;
      if (ctx) {
        resumeCtx();
        rotateEpochBus(0.45);
        nextNoteTime = (Number(ctx.currentTime) || 0) + 0.025;
        pumpScore();
      }
      return;
    }
    if (cinemaShot < 0 && next === cinemaAct) {
      if (ctx) pumpScore();
      return;
    }
    cinemaShot = -1;
    cinemaAct = next;
    scoreStep = 0;
    if (ctx) {
      resumeCtx();
      rotateEpochBus(0.45);
      nextNoteTime = (Number(ctx.currentTime) || 0) + 0.025;
      pumpScore();
    }
  }

  function setMood(mood = 'meadow') {
    const nextMood = typeof mood === 'string' && VALID_MOODS.has(mood)
      ? mood
      : (mood === null || mood === false ? 'silent' : 'meadow');
    if (nextMood === currentMood) {
      if (ctx && cinemaAct === 0 && cinemaShot < 0) pumpScore();
      return;
    }
    currentMood = nextMood;
    if (cinemaAct === 0 && cinemaShot < 0) {
      scoreStep = 0;
      if (ctx) {
        rotateEpochBus(0.5);
        nextNoteTime = (Number(ctx.currentTime) || 0) + 0.04;
        pumpScore();
      }
    }
  }

  function setLoop(flying, finale, fireLevel, humLevel) {
    if (!ctx) return;
    const now = Math.max(0, Number(ctx.currentTime) || 0);
    const isStorm = cinemaShot >= 0 ? (cinemaShot === 1 || cinemaShot === 9) : (cinemaAct === 1);
    const stormBoost = isStorm ? 0.028 : 0;
    const windTarget = (flying ? 0.082 : (finale ? 0.038 : 0.024)) + stormBoost;
    if (wind) {
      wind.g.gain.setTargetAtTime(Math.max(0, windTarget), now, 0.28);
      const wf = isStorm ? 505 : (flying ? 520 : 420);
      wind.f.frequency.setTargetAtTime(safeFreq(wf, 420), now, 0.35);
    }
    const hearthScale = cinemaShot === 5 ? 0.45 : ((cinemaShot === 3 || cinemaShot === 4) ? 1.25 : 1.0);
    const safeFire = clamp((Number(fireLevel) || 0) * hearthScale, 0, 0.4);
    const baseHum = Number(humLevel) || 0;
    const safeHum = clamp((cinemaShot === 5 ? baseHum * 0.45 : (cinemaAct >= 2 ? baseHum * 0.7 : baseHum)), 0, 0.3);
    if (fire) fire.g.gain.setTargetAtTime(safeFire, now, 0.35);
    if (hum) hum.gain.setTargetAtTime(safeHum, now, 0.35);
  }

  function update(dt, opts = {}) {
    if (!ctx) return;
    const o = opts || {};
    if (o.cinemaShot !== undefined) {
      setCinemaShot(o.cinemaShot);
    } else if (o.cinemaAct !== undefined && o.cinemaAct !== cinemaAct) {
      setCinemaAct(o.cinemaAct);
    }
    if (typeof o.mood === 'string' && o.mood !== currentMood) {
      setMood(o.mood);
    }
    pumpScore();

    const safeDt = Number.isFinite(Number(dt)) ? clamp(dt, 0, 0.5) : 0.016;
    loopTimer -= safeDt;
    if (loopTimer > 0) return;
    loopTimer = 0.18;
    setLoop(!!o.flying, !!o.finale, o.fire ?? 0.035, o.hum ?? 0.02);
  }

  function setMuted(m) {
    muted = !!m;
    if (ctx && master) {
      const now = Math.max(0, Number(ctx.currentTime) || 0);
      master.gain.setTargetAtTime(muted ? 0 : 0.58, now, 0.022);
      if (muted && musicEpochBus) {
        rotateEpochBus(0.08);
      } else if (!muted) {
        resumeCtx();
        nextNoteTime = now + 0.04;
        pumpScore();
      }
    }
  }

  function rms() {
    if (!analyser || !data) return 0;
    analyser.getFloatTimeDomainData(data);
    let s = 0;
    for (let i = 0; i < data.length; i++) s += data[i] * data[i];
    return Math.sqrt(s / data.length);
  }

  const BASE_MUSIC_GAIN = 0.82;
  const VOICE_DUCK_RATIO = 0.38;

  function currentMusicTargetGain() {
    if (musicMuted) return 0;
    return voiceDuckActive ? BASE_MUSIC_GAIN * VOICE_DUCK_RATIO : BASE_MUSIC_GAIN;
  }

  function applyMusicBusGain(rampSec = 0.08) {
    if (!ctx || !musicBus) return;
    const now = Math.max(0, Number(ctx.currentTime) || 0);
    const target = currentMusicTargetGain();
    const tc = Math.max(0.018, rampSec / 3);
    try {
      if (typeof musicBus.gain.cancelScheduledValues === 'function') {
        musicBus.gain.cancelScheduledValues(now);
      }
      musicBus.gain.setTargetAtTime(target, now, tc);
    } catch (_) {
      musicBus.gain.value = target;
    }
    if (musicWetBus) {
      try {
        if (typeof musicWetBus.gain.cancelScheduledValues === 'function') {
          musicWetBus.gain.cancelScheduledValues(now);
        }
        musicWetBus.gain.setTargetAtTime(target, now, tc);
      } catch (_) {
        musicWetBus.gain.value = target;
      }
    }
  }

  function setVoiceDuck(active, immediate = false) {
    if (voiceUnduckTimer) {
      clearTimeout(voiceUnduckTimer);
      voiceUnduckTimer = null;
    }
    if (active) {
      voiceDuckActive = true;
      applyMusicBusGain(0.08);
      return;
    }
    if (immediate) {
      voiceDuckActive = false;
      applyMusicBusGain(0.14);
      return;
    }
    // 240ms smooth BGM recovery after voice cue completes
    voiceDuckActive = false;
    applyMusicBusGain(0.24);
  }

  function setMusicMuted(m) {
    musicMuted = !!m;
    if (ctx && musicBus) {
      const now = Math.max(0, Number(ctx.currentTime) || 0);
      applyMusicBusGain(0.09);
      if (!musicMuted && !muted) {
        resumeCtx();
        nextNoteTime = now + 0.04;
        pumpScore();
      }
    }
    return !musicMuted;
  }

  function ensurePlaying() {
    init();
    resumeCtx();
    if (!muted && ctx && master) {
      const now = Math.max(0, Number(ctx.currentTime) || 0);
      master.gain.setTargetAtTime(0.58, now, 0.02);
      if (!musicMuted) pumpScore();
    }
    return api.state();
  }

  function enableDefaultAudio() {
    muted = false;
    musicMuted = false;
    init();
    if (ctx && master) {
      const now = Math.max(0, Number(ctx.currentTime) || 0);
      master.gain.setTargetAtTime(0.58, now, 0.02);
      applyMusicBusGain(0.06);
      resumeCtx();
      pumpScore();
    }
    return api.state();
  }

  const VOICE_ARCHETYPES = new Set(['boy', 'spirit', 'dwarf', 'elf', 'royal', 'animal', 'boss']);

  function normalizeVoiceLang(lang = 'zh-CN') {
    const raw = String(lang || 'zh-CN').trim().toLowerCase();
    return raw.startsWith('en') ? 'en' : 'zh-CN';
  }

  function normalizeChapterKey(chapterId) {
    if (chapterId === null || chapterId === undefined || chapterId === '') return '';
    const s = String(chapterId).trim().toLowerCase();
    const m = s.match(/^(?:ch|chapter|island[-_]?)?0*(\d{1,2})$/);
    if (m) {
      const n = Number(m[1]);
      if (n >= 1 && n <= 99) return 'ch' + String(n).padStart(2, '0');
    }
    return s;
  }

  function inferChapterFromCueKey(cueKey) {
    const s = String(cueKey || '').trim().toLowerCase();
    const m = s.match(/^(ch\d{2})\b/) || s.match(/^(ch\d{1,2})[_-]/);
    return m ? normalizeChapterKey(m[1]) : '';
  }

  function normalizeArchetype(archetype = 'boy', speakerId = '') {
    const a = String(archetype || '').trim().toLowerCase();
    if (VOICE_ARCHETYPES.has(a)) return a;
    const sp = (a + ' ' + String(speakerId || '').trim().toLowerCase());
    if (/gudu|spirit|flame|fire|ember/.test(sp)) return 'spirit';
    if (/tongzhen|rockbeard|dwarf|golem|bastion|smith|miner/.test(sp)) return 'dwarf';
    if (/luxia|syl|elf|iris|shard|crystal|bobo/.test(sp)) return 'elf';
    if (/otto|celine|king|queen|royal|horn|censor|cloudsail|elder/.test(sp)) return 'royal';
    if (/tuantuan|kada|xiuxiu|inkclaw|chronowl|owl|otter|fox|dog|cat|animal|bird/.test(sp)) return 'animal';
    if (/boss|gobbler|scrambler|jester|phantom|troll|parrot|siren|chancellor|gremlin|mimic|hydra|dragon|villain/.test(sp)) return 'boss';
    return 'boy';
  }

  function canUseNetworkVoice() {
    if (voiceExternalAvailable === false) return false;
    if (typeof window === 'undefined' || typeof document === 'undefined') return false;
    if (typeof fetch !== 'function' || !document.baseURI) return false;
    const proto = String(window.location && window.location.protocol || '').toLowerCase();
    if (proto === 'file:') {
      voiceExternalAvailable = false;
      return false;
    }
    return proto === 'http:' || proto === 'https:';
  }

  function resolveVoiceSpriteUrl(fileRel, manifestHref) {
    const clean = String(fileRel || '').trim();
    if (!clean) return '';
    try {
      if (clean.startsWith('./assets/') || clean.startsWith('assets/')) {
        const rel = clean.startsWith('./') ? clean : ('./' + clean);
        return new URL(rel, document.baseURI).href;
      }
      return new URL(clean, manifestHref || document.baseURI).href;
    } catch (_) {
      return '';
    }
  }

  function ensureVoiceManifest() {
    if (!canUseNetworkVoice()) return Promise.resolve(null);
    if (voiceManifest) return Promise.resolve(voiceManifest);
    if (voiceManifestPromise) return voiceManifestPromise;

    let href = '';
    try {
      href = new URL('./assets/voices/voice-manifest.json', document.baseURI).href;
    } catch (_) {
      voiceExternalAvailable = false;
      return Promise.resolve(null);
    }
    voiceManifestUrl = href;

    voiceManifestPromise = fetch(href, { credentials: 'same-origin' })
      .then(async (res) => {
        if (!res || !res.ok) {
          voiceExternalAvailable = false;
          return null;
        }
        const ct = String((res.headers && res.headers.get && res.headers.get('content-type')) || '').toLowerCase();
        if (ct.includes('text/html') || (ct && !ct.includes('json') && !ct.includes('text/plain') && !ct.includes('octet-stream'))) {
          voiceExternalAvailable = false;
          return null;
        }
        const rawText = await res.text();
        const trimmed = String(rawText || '').trim();
        if (!trimmed || trimmed.charCodeAt(0) === 0x3c) {
          voiceExternalAvailable = false;
          return null;
        }
        const parsed = JSON.parse(trimmed);
        if (!parsed || typeof parsed !== 'object') {
          voiceExternalAvailable = false;
          return null;
        }
        if (parsed.schema && parsed.schema !== 'tokencraft-voices-v2') {
          voiceExternalAvailable = false;
          return null;
        }
        voiceManifest = parsed;
        voiceExternalAvailable = true;
        return voiceManifest;
      })
      .catch(() => {
        voiceExternalAvailable = false;
        return null;
      });

    return voiceManifestPromise;
  }

  function decodeBufferCompat(audioCtx, arrayBuf) {
    return new Promise((resolve, reject) => {
      try {
        const p = audioCtx.decodeAudioData(
          arrayBuf,
          (decoded) => resolve(decoded),
          (err) => reject(err || new Error('decode failed'))
        );
        if (p && typeof p.then === 'function') {
          p.then(resolve, reject);
        }
      } catch (err) {
        reject(err);
      }
    });
  }

  function findChapterSpriteFile(manifest, chKey, normLang) {
    if (!manifest || !chKey) return '';
    if (manifest.chapters && typeof manifest.chapters === 'object') {
      const byLang = manifest.chapters[normLang] && manifest.chapters[normLang][chKey];
      if (typeof byLang === 'string') return byLang;
      if (byLang && typeof byLang.file === 'string') return byLang.file;
      const direct = manifest.chapters[chKey];
      if (typeof direct === 'string') return direct;
      if (direct && typeof direct.file === 'string') return direct.file;
    }
    if (manifest.sprites && typeof manifest.sprites === 'object') {
      const sp = (manifest.sprites[normLang] && manifest.sprites[normLang][chKey]) || manifest.sprites[chKey];
      if (typeof sp === 'string') return sp;
      if (sp && typeof sp.file === 'string') return sp.file;
    }
    const cues = manifest.cues || manifest.lines;
    if (cues && typeof cues === 'object') {
      for (const [k, v] of Object.entries(cues)) {
        if (!v || typeof v !== 'object' || typeof v.file !== 'string') continue;
        const cueLang = v.lang ? normalizeVoiceLang(v.lang) : 'zh-CN';
        if (cueLang !== normLang) continue;
        const cueCh = normalizeChapterKey(v.chapterId || v.chapter || inferChapterFromCueKey(k));
        if (cueCh === chKey) return v.file;
      }
    }
    if (normLang === 'zh-CN') {
      return './assets/voices/zh-CN/' + chKey + '.mp3';
    }
    return '';
  }

  function fetchAndDecodeVoiceSprite(spriteUrl) {
    if (!spriteUrl || !canUseNetworkVoice()) return Promise.resolve(null);
    if (voiceSpriteBuffers.has(spriteUrl)) return Promise.resolve(voiceSpriteBuffers.get(spriteUrl));
    if (voiceSpritePromises.has(spriteUrl)) return voiceSpritePromises.get(spriteUrl);

    const job = fetch(spriteUrl, { credentials: 'same-origin' })
      .then(async (res) => {
        if (!res || !res.ok) return null;
        const ct = String((res.headers && res.headers.get && res.headers.get('content-type')) || '').toLowerCase();
        if (ct.includes('text/html')) return null;
        const buf = await res.arrayBuffer();
        if (!buf || buf.byteLength < 64) return null;
        const head = new Uint8Array(buf, 0, 4);
        // Reject SPA fallback HTML responses starting with '<' (0x3c) or whitespace before '<'
        if (head[0] === 0x3c || (head[0] === 0xef && head[1] === 0xbb && head[2] === 0xbf && head[3] === 0x3c)) {
          return null;
        }
        init();
        if (!ctx || typeof ctx.decodeAudioData !== 'function') return null;
        const audioBuf = await decodeBufferCompat(ctx, buf.slice(0));
        if (audioBuf) {
          voiceSpriteBuffers.set(spriteUrl, audioBuf);
        }
        return audioBuf || null;
      })
      .catch(() => null)
      .finally(() => {
        voiceSpritePromises.delete(spriteUrl);
      });

    voiceSpritePromises.set(spriteUrl, job);
    return job;
  }

  async function preloadChapterVoice(chapterId, lang = 'zh-CN') {
    const normLang = normalizeVoiceLang(lang);
    const chKey = normalizeChapterKey(chapterId);
    if (!chKey || !canUseNetworkVoice()) return false;
    const manifest = await ensureVoiceManifest();
    if (!manifest) return false;
    const relFile = findChapterSpriteFile(manifest, chKey, normLang);
    if (!relFile) return false;
    const spriteUrl = resolveVoiceSpriteUrl(relFile, voiceManifestUrl);
    if (!spriteUrl) return false;
    const decoded = await fetchAndDecodeVoiceSprite(spriteUrl);
    return Boolean(decoded);
  }

  function hashSeed(str) {
    let h = 2166136261 >>> 0;
    const s = String(str || 'tokencraft');
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h || 1;
  }

  function buildSpeechUnits(text, cueKey, archetype) {
    const clean = String(text || '').replace(/\([a-zA-Z_-]+\)/g, ' ').trim();
    const units = [];
    if (clean) {
      const tokens = clean.match(/[\u4e00-\u9fff]|[A-Za-z0-9]+|[，。！？；：,.!?;:]/g) || [];
      for (const tok of tokens) {
        if (/^[，。！？；：,.!?;:]$/.test(tok)) {
          if (units.length > 0) {
            units[units.length - 1].pauseAfter = /[。！？.!?]/.test(tok) ? 0.085 : 0.05;
            if (/[？?]/.test(tok)) units[units.length - 1].questionEnd = true;
            if (/[！!]/.test(tok)) units[units.length - 1].accent = 1.2;
          }
        } else if (/^[A-Za-z0-9]+$/.test(tok)) {
          const sylCount = Math.max(1, Math.min(3, Math.ceil(tok.length / 3)));
          for (let i = 0; i < sylCount; i++) {
            units.push({
              code: tok.charCodeAt(Math.min(tok.length - 1, i * 2)) + i * 17,
              accent: i === 0 ? 1.12 : 0.92,
              pauseAfter: i === sylCount - 1 ? 0.018 : 0.006,
              questionEnd: false,
            });
          }
        } else {
          units.push({
            code: tok.charCodeAt(0),
            accent: 1.0,
            pauseAfter: 0.012,
            questionEnd: false,
          });
        }
        if (units.length >= 22) break;
      }
    }
    if (units.length === 0) {
      let seed = hashSeed(cueKey + ':' + archetype);
      const fallbackLen = 6;
      for (let i = 0; i < fallbackLen; i++) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        units.push({
          code: 19968 + (seed % 2048),
          accent: i === 0 || i === fallbackLen - 1 ? 1.1 : 0.95,
          pauseAfter: i === 2 ? 0.045 : 0.014,
          questionEnd: false,
        });
      }
    }
    const stepBase = {
      boy: 0.072,
      spirit: 0.068,
      dwarf: 0.094,
      elf: 0.078,
      royal: 0.088,
      animal: 0.066,
      boss: 0.092,
    }[archetype] || 0.076;

    let cursor = 0.015;
    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      const dur = stepBase * (0.88 + ((u.code % 7) / 28));
      u.start = cursor;
      u.dur = dur;
      u.peak = clamp(0.54 + ((u.code % 9) / 20) * u.accent, 0.35, 1.0);
      cursor += dur + (u.pauseAfter || 0.012);
    }
    return { units, totalDur: Math.max(0.36, cursor + 0.06) };
  }

  function trackVoiceSynthNode(handle) {
    if (!handle || !handle.source) return handle;
    activeVoiceSynthNodes.push(handle);
    const prevEnded = handle.source.onended;
    handle.source.onended = (ev) => {
      if (typeof prevEnded === 'function') {
        try { prevEnded(ev); } catch (_) {}
      }
      const idx = activeVoiceSynthNodes.indexOf(handle);
      if (idx !== -1) activeVoiceSynthNodes.splice(idx, 1);
    };
    return handle;
  }

  function scheduleArchetypeSyllable(archetype, unit, index, totalCount, seedBase, targetBus = null) {
    const outBus = targetBus || voiceBus;
    if (!ctx || !outBus || muted) return;
    const voiceTone = (opts) => trackVoiceSynthNode(tone({ ...opts, target: outBus }));
    const voiceNoise = (opts) => trackVoiceSynthNode(noise({ ...opts, target: outBus }));
    const h = (seedBase + Math.imul(unit.code + index * 31, 2654435761)) >>> 0;
    const norm = (h % 1000) / 1000;
    const w = unit.start;
    const d = unit.dur;
    const pan = ((index % 5) - 2) * 0.05;
    const rise = unit.questionEnd ? 1.18 : (index === totalCount - 1 ? 0.93 : 1.0);

    if (archetype === 'boy') {
      // 清脆少年音：明亮五声木琴三角波 + 轻巧气息起音
      const scale = [293.66, 329.63, 392.0, 440.0, 523.25, 587.33];
      const f0 = scale[h % scale.length] * (0.97 + norm * 0.06);
      const f1 = f0 * rise * (unit.accent > 1.05 ? 1.08 : 0.99);
      voiceTone({
        freq: f0, end: f1, dur: d * 1.08, type: 'triangle',
        gain: 0.072 * unit.peak, when: w, attack: 0.006,
        filterFreq: 2400, filterEnd: 1350, wet: 0.14, pan,
      });
      voiceTone({
        freq: f0 * 2, end: f1 * 2, dur: d * 0.62, type: 'sine',
        gain: 0.024 * unit.peak, when: w + 0.003, attack: 0.004,
        wet: 0.18, pan,
      });
    } else if (archetype === 'spirit') {
      // 咕嘟火苗啵啵音：灵动气泡上扬滑音 + 炉火微晶泛音
      const scale = [392.0, 440.0, 523.25, 587.33, 659.25, 783.99];
      const f0 = scale[h % scale.length];
      const hop = (index % 2 === 0 ? 1.24 : 0.84) * rise;
      voiceTone({
        freq: f0 * 0.86, end: f0 * hop, dur: d * 1.05, type: 'sine',
        gain: 0.076 * unit.peak, when: w, attack: 0.005,
        wet: 0.2, pan,
      });
      voiceTone({
        freq: f0 * 1.5, end: f0 * 1.5 * hop, dur: d * 0.55, type: 'triangle',
        gain: 0.028 * unit.peak, when: w + 0.005, attack: 0.004,
        filterFreq: 2800, wet: 0.24, pan: -pan,
      });
      if (index % 3 === 0) {
        voiceNoise({
          dur: 0.024, type: 'bandpass', freq: 1850 + (h % 600), q: 2.8,
          gain: 0.018 * unit.peak, when: w, attack: 0.002, wet: 0.12,
        });
      }
    } else if (archetype === 'dwarf') {
      // 矮人浑厚低音：胸腔低频铜管共鸣 + 偶发铁砧金属泛音点缀
      const scale = [110.0, 123.47, 130.81, 146.83, 164.81];
      const f0 = scale[h % scale.length] * (0.96 + norm * 0.05);
      const f1 = f0 * (unit.questionEnd ? 1.12 : 0.92);
      voiceTone({
        freq: f0, end: f1, dur: d * 1.15, type: 'sawtooth',
        gain: 0.068 * unit.peak, when: w, attack: 0.009,
        filterFreq: 580, filterEnd: 340, filterQ: 1.4,
        wet: 0.16, pan,
      });
      voiceTone({
        freq: f0 * 2, end: f1 * 1.98, dur: d * 0.9, type: 'triangle',
        gain: 0.044 * unit.peak, when: w, attack: 0.007,
        filterFreq: 860, wet: 0.12, pan,
      });
      if (index === 0 || unit.accent > 1.1) {
        voiceTone({
          freq: 1380 + (h % 220), dur: 0.045, type: 'sine',
          gain: 0.015, when: w + 0.004, attack: 0.002, wet: 0.22,
        });
      }
    } else if (archetype === 'elf') {
      // 精灵清亮泛音：空灵高八度竖琴与钢片琴双泛音轻语
      const scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
      const f0 = scale[h % scale.length];
      const f1 = f0 * rise * (1.0 + (norm - 0.5) * 0.05);
      voiceTone({
        freq: f0, end: f1, dur: d * 1.25, type: 'sine',
        gain: 0.062 * unit.peak, when: w, attack: 0.008,
        wet: 0.42, pan,
      });
      voiceTone({
        freq: f0 * 2, end: f1 * 2, dur: d * 0.78, type: 'sine',
        gain: 0.025 * unit.peak, when: w + 0.006, attack: 0.005,
        wet: 0.48, pan: -pan,
      });
    } else if (archetype === 'royal') {
      // 王室庄重弦音：温润双簧管/室内弦乐五度共鸣 + 古钢琴起音
      const scale = [196.0, 220.0, 246.94, 261.63, 293.66, 329.63];
      const f0 = scale[h % scale.length];
      const f1 = f0 * rise;
      voiceTone({
        freq: f0, end: f1, dur: d * 1.16, type: 'triangle',
        gain: 0.066 * unit.peak, when: w, attack: 0.008,
        filterFreq: 1420, filterEnd: 960, wet: 0.24, pan,
      });
      voiceTone({
        freq: f0 * 1.498, end: f1 * 1.498, dur: d * 0.85, type: 'sine',
        gain: 0.03 * unit.peak, when: w + 0.004, attack: 0.006,
        wet: 0.26, pan: -pan,
      });
    } else if (archetype === 'animal') {
      // 小动物灵动啾鸣：跳跃木管滑音 + 轻脆齿轮/气泡微响
      const scale = [440.0, 523.25, 587.33, 659.25, 783.99, 880.0];
      const f0 = scale[h % scale.length];
      const bend = (index % 2 === 0 ? 1.28 : 0.82) * rise;
      voiceTone({
        freq: f0, end: f0 * bend, dur: d * 0.96, type: 'sine',
        gain: 0.068 * unit.peak, when: w, attack: 0.004,
        wet: 0.16, pan,
      });
      voiceNoise({
        dur: 0.02, type: 'bandpass', freq: 2150 + (h % 450), q: 4.5,
        gain: 0.02 * unit.peak, when: w, attack: 0.002,
        wet: 0.1, pan: -pan,
      });
    } else {
      // 反派滑稽低吼（boss）：戏剧化双锯齿共振峰滤波扫频 + 半音跳动
      const scale = [87.31, 98.0, 103.83, 116.54, 123.47, 138.59];
      const f0 = scale[h % scale.length];
      const f1 = f0 * (index % 2 === 0 ? 1.14 : 0.86) * rise;
      voiceTone({
        freq: f0, end: f1, dur: d * 1.18, type: 'sawtooth', detune: -9,
        gain: 0.066 * unit.peak, when: w, attack: 0.008,
        filterFreq: 820, filterEnd: 290, filterQ: 2.3,
        wet: 0.28, pan,
      });
      voiceTone({
        freq: f0 * 1.414, end: f1 * 1.38, dur: d * 0.76, type: 'triangle', detune: 8,
        gain: 0.032 * unit.peak, when: w + 0.006, attack: 0.006,
        filterFreq: 960, wet: 0.24, pan: -pan,
      });
    }
  }

  function sampleUnitsEnvelope(units, elapsedSec) {
    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      if (elapsedSec >= u.start && elapsedSec <= u.start + u.dur) {
        const phase = (elapsedSec - u.start) / Math.max(0.01, u.dur);
        const shape = Math.sin(clamp(phase, 0, 1) * Math.PI);
        return clamp(shape * u.peak, 0, 1);
      }
    }
    return 0;
  }

  function sampleVoiceAnalyserMouth() {
    if (!voiceAnalyser || !voiceData) return 0;
    voiceAnalyser.getFloatTimeDomainData(voiceData);
    let sumSq = 0;
    for (let i = 0; i < voiceData.length; i++) {
      sumSq += voiceData[i] * voiceData[i];
    }
    const r = Math.sqrt(sumSq / voiceData.length);
    return clamp((r - 0.006) * 8.5, 0, 1);
  }

  function sampleManifestEnvelope(envArr, elapsedSec, fps = 12) {
    if (!Array.isArray(envArr) || envArr.length === 0) return -1;
    const pos = Math.max(0, elapsedSec * fps);
    const i0 = Math.floor(pos);
    if (i0 >= envArr.length) return 0;
    const i1 = Math.min(envArr.length - 1, i0 + 1);
    const frac = pos - i0;
    const v0 = Number(envArr[i0]) || 0;
    const v1 = Number(envArr[i1]) || 0;
    return clamp(v0 + (v1 - v0) * frac, 0, 1);
  }

  function clearVoiceTracking() {
    if (activeMouthTimer) {
      clearInterval(activeMouthTimer);
      activeMouthTimer = null;
    }
    if (activeVoiceTimers.length > 0) {
      for (const t of activeVoiceTimers) clearTimeout(t);
      activeVoiceTimers = [];
    }
    if (activeVoiceSynthNodes.length > 0) {
      const nodes = activeVoiceSynthNodes;
      activeVoiceSynthNodes = [];
      const now = ctx ? Math.max(0, Number(ctx.currentTime) || 0) : 0;
      for (let i = 0; i < nodes.length; i++) {
        const item = nodes[i];
        if (!item) continue;
        const { source, gain, filter, routed } = item;
        if (source) {
          try { source.onended = null; } catch (_) {}
        }
        if (ctx && gain && gain.gain) {
          try {
            gain.gain.cancelScheduledValues(now);
            gain.gain.setValueAtTime(0.00001, now);
          } catch (_) {}
        }
        if (source) {
          try { source.stop(now); } catch (_) {
            try { source.stop(); } catch (__) {}
          }
          try { source.disconnect(); } catch (_) {}
        }
        if (filter) {
          try { filter.disconnect(); } catch (_) {}
        }
        if (gain) {
          try { gain.disconnect(); } catch (_) {}
        }
        if (routed && typeof routed === 'object') {
          try { if (routed.tail) routed.tail.disconnect(); } catch (_) {}
          try { if (routed.sendGain) routed.sendGain.disconnect(); } catch (_) {}
        }
      }
    }
    if (activeVoiceSynthBus) {
      const sBus = activeVoiceSynthBus;
      activeVoiceSynthBus = null;
      if (ctx && sBus.gain) {
        const now = Math.max(0, Number(ctx.currentTime) || 0);
        try {
          sBus.gain.cancelScheduledValues(now);
          sBus.gain.setValueAtTime(0, now);
        } catch (_) {}
      }
      try { sBus.disconnect(); } catch (_) {}
      try { if (sBus._wetTarget) sBus._wetTarget.disconnect(); } catch (_) {}
    }
    if (activeVoiceSource) {
      const src = activeVoiceSource;
      const g = activeVoiceGain;
      activeVoiceSource = null;
      activeVoiceGain = null;
      try {
        src.onended = null;
        if (ctx && g && g.gain) {
          const now = Math.max(0, Number(ctx.currentTime) || 0);
          g.gain.cancelScheduledValues(now);
          g.gain.setTargetAtTime(0.0001, now, 0.008);
          src.stop(now + 0.02);
        } else {
          src.stop();
        }
      } catch (_) {
        try { src.disconnect(); } catch (__) {}
        try { if (g) g.disconnect(); } catch (__) {}
      }
    }
  }

  function stopVoice() {
    voiceEpoch += 1;
    clearVoiceTracking();
    voiceMouthOpen = 0;
    if (typeof activeOnMouth === 'function') {
      const cb = activeOnMouth;
      activeOnMouth = null;
      try { cb(0); } catch (_) {}
    } else {
      activeOnMouth = null;
    }
    activeVoice.playing = false;
    setVoiceDuck(false, true);
  }

  function getVoiceMouthOpen() {
    return clamp(voiceMouthOpen, 0, 1);
  }

  function getVoiceState() {
    return {
      playing: Boolean(activeVoice.playing),
      cueKey: activeVoice.cueKey || '',
      speakerId: activeVoice.speakerId || '',
      mouthOpen: clamp(voiceMouthOpen, 0, 1),
      externalReady: Boolean(voiceExternalAvailable && voiceManifest),
      lastSourceKind: lastVoiceSourceKind,
      activeSynthNodes: activeVoiceSynthNodes.length,
    };
  }

  function finishVoiceSession(token, onEnd, immediateUnduck = false) {
    if (token !== voiceEpoch) return;
    clearVoiceTracking();
    voiceMouthOpen = 0;
    const mouthCb = activeOnMouth;
    activeOnMouth = null;
    activeVoice.playing = false;
    if (typeof mouthCb === 'function') {
      try { mouthCb(0); } catch (_) {}
    }
    setVoiceDuck(!immediateUnduck ? false : false, immediateUnduck);
    if (typeof onEnd === 'function') {
      try { onEnd(); } catch (_) {}
    }
  }

  function playVoiceCue(cueKey, {
    speakerId = '',
    archetype = 'boy',
    text = '',
    lang = 'zh-CN',
    onMouth,
    onEnd,
  } = {}) {
    stopVoice();
    const token = ++voiceEpoch;
    const normLang = normalizeVoiceLang(lang);
    const normArch = normalizeArchetype(archetype, speakerId);
    const keyStr = String(cueKey || '').trim();

    activeVoice = {
      playing: true,
      cueKey: keyStr,
      speakerId: String(speakerId || ''),
      archetype: normArch,
    };
    activeOnMouth = typeof onMouth === 'function' ? onMouth : null;

    const { units, totalDur } = buildSpeechUnits(text, keyStr, normArch);

    // 1. Muted mode: silent 12Hz+ lip-sync envelope driven by text length, then onEnd
    if (muted) {
      lastVoiceSourceKind = 'muted';
      const startWallMs = nowMs();
      if (typeof setInterval === 'function') {
        activeMouthTimer = setInterval(() => {
          if (token !== voiceEpoch) return;
          const elapsed = (nowMs() - startWallMs) / 1000;
          if (elapsed >= totalDur) {
            finishVoiceSession(token, onEnd, true);
            return;
          }
          const open01 = sampleUnitsEnvelope(units, elapsed);
          voiceMouthOpen = open01;
          if (activeOnMouth) {
            try { activeOnMouth(open01); } catch (_) {}
          }
        }, 42);
        if (typeof onEnd !== 'function' && activeMouthTimer && typeof activeMouthTimer.unref === 'function') activeMouthTimer.unref();
      }
      const endTimer = setTimeout(() => finishVoiceSession(token, onEnd, true), Math.ceil(totalDur * 1000) + 30);
      if (typeof onEnd !== 'function' && endTimer && typeof endTimer.unref === 'function') endTimer.unref();
      activeVoiceTimers.push(endTimer);
      return getVoiceState();
    }

    init();
    resumeCtx();

    // Opportunistically warm manifest + chapter sprite for upcoming cues when online & non-English
    const inferredCh = inferChapterFromCueKey(keyStr);
    if (normLang !== 'en' && canUseNetworkVoice()) {
      if (!voiceManifest) {
        ensureVoiceManifest().then((m) => {
          if (m && inferredCh) preloadChapterVoice(inferredCh, normLang);
        });
      } else if (inferredCh) {
        preloadChapterVoice(inferredCh, normLang);
      }
    }

    // 2. Check if real Audio Sprite cue & decoded AudioBuffer are ready
    let cueRecord = null;
    let spriteBuffer = null;
    if (normLang !== 'en' && voiceManifest && keyStr && ctx && voiceBus) {
      const table = voiceManifest.cues || voiceManifest.lines;
      const cand = table && table[keyStr];
      if (cand && typeof cand === 'object') {
        const chForCue = normalizeChapterKey(cand.chapterId || cand.chapter || inferredCh);
        const relFile = cand.file || findChapterSpriteFile(voiceManifest, chForCue, normLang);
        const spriteUrl = resolveVoiceSpriteUrl(relFile, voiceManifestUrl);
        if (spriteUrl && voiceSpriteBuffers.has(spriteUrl)) {
          cueRecord = cand;
          spriteBuffer = voiceSpriteBuffers.get(spriteUrl);
        } else if (spriteUrl) {
          fetchAndDecodeVoiceSprite(spriteUrl);
        }
      }
    }

    if (cueRecord && spriteBuffer && ctx && voiceBus) {
      lastVoiceSourceKind = 'sprite';
      const rawStart = cueRecord.startMs !== undefined
        ? Number(cueRecord.startMs) / 1000
        : Number(cueRecord.start || 0);
      const rawDur = cueRecord.durationMs !== undefined
        ? Number(cueRecord.durationMs) / 1000
        : Number(cueRecord.dur || cueRecord.duration || 0);
      const startSec = clamp(rawStart, 0, Math.max(0, spriteBuffer.duration - 0.03));
      const maxAvail = Math.max(0.05, spriteBuffer.duration - startSec);
      const durSec = clamp(rawDur > 0 ? rawDur : maxAvail, 0.05, maxAvail);

      const now = Math.max(0, Number(ctx.currentTime) || 0);
      const src = ctx.createBufferSource();
      src.buffer = spriteBuffer;

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(1.0, now + Math.min(0.014, durSec * 0.25));
      if (durSec > 0.08) {
        g.gain.setValueAtTime(1.0, now + durSec - 0.036);
        g.gain.linearRampToValueAtTime(0.0001, now + durSec);
      }

      src.connect(g);
      g.connect(voiceBus);

      // Fog phantom eerie echo boost when applicable
      if (voiceWetSend) {
        const isEcho = /phantom|siren/.test(String(speakerId || ''));
        voiceWetSend.gain.setTargetAtTime(isEcho ? 0.46 : 0.08, now, 0.02);
      }

      activeVoiceSource = src;
      activeVoiceGain = g;
      setVoiceDuck(true);

      const startedCtxTime = now;
      const startedWallMs = nowMs();
      const envArr = Array.isArray(cueRecord.env) ? cueRecord.env : null;
      const rawEnvRate = Number(cueRecord.envFps || cueRecord.envHz || (voiceManifest && (voiceManifest.envFps || voiceManifest.envHz)));
      const envFps = rawEnvRate > 0 ? rawEnvRate : 12;

      src.onended = () => {
        try { g.disconnect(); } catch (_) {}
        finishVoiceSession(token, onEnd, false);
      };

      src.start(now, startSec, durSec);

      const initialOpen = sampleManifestEnvelope(envArr, 0, envFps);
      if (initialOpen >= 0) {
        voiceMouthOpen = initialOpen;
        if (activeOnMouth) {
          try { activeOnMouth(initialOpen); } catch (_) {}
        }
      }

      if (typeof setInterval === 'function') {
        activeMouthTimer = setInterval(() => {
          if (token !== voiceEpoch || !ctx) return;
          const ctxDelta = Math.max(0, (Number(ctx.currentTime) || 0) - startedCtxTime);
          const wallDelta = Math.max(0, (nowMs() - startedWallMs) / 1000);
          const elapsed = (ctx.state === 'running' && ctxDelta > 0.01) ? ctxDelta : wallDelta;
          if (elapsed >= durSec + 0.04) {
            finishVoiceSession(token, onEnd, false);
            return;
          }
          let open01 = sampleManifestEnvelope(envArr, elapsed, envFps);
          if (open01 < 0) {
            open01 = sampleVoiceAnalyserMouth();
          }
          voiceMouthOpen = open01;
          if (activeOnMouth) {
            try { activeOnMouth(open01); } catch (_) {}
          }
        }, 42);
        if (typeof onEnd !== 'function' && activeMouthTimer && typeof activeMouthTimer.unref === 'function') activeMouthTimer.unref();
      }

      const guardTimer = setTimeout(() => finishVoiceSession(token, onEnd, false), Math.ceil(durSec * 1000) + 180);
      if (typeof onEnd !== 'function' && guardTimer && typeof guardTimer.unref === 'function') guardTimer.unref();
      activeVoiceTimers.push(guardTimer);
      return getVoiceState();
    }

    // 3. Fallback: 7 expressive Web Audio voice-print synth archetypes (offline / English / uncached)
    lastVoiceSourceKind = 'synth';
    const seedBase = hashSeed(keyStr + ':' + speakerId + ':' + text);
    if (ctx && voiceBus) {
      if (voiceWetSend) {
        const now = Math.max(0, Number(ctx.currentTime) || 0);
        voiceWetSend.gain.setTargetAtTime(normArch === 'elf' ? 0.24 : 0.08, now, 0.02);
      }
      const synthBus = ctx.createGain();
      synthBus.gain.value = 1.0;
      synthBus.connect(voiceBus);
      if (wetSend) {
        const synthWet = ctx.createGain();
        synthWet.gain.value = 1.0;
        synthWet.connect(wetSend);
        synthBus._wetTarget = synthWet;
      }
      activeVoiceSynthBus = synthBus;
      setVoiceDuck(true);
      for (let i = 0; i < units.length; i++) {
        scheduleArchetypeSyllable(normArch, units[i], i, units.length, seedBase, synthBus);
      }
    }

    const startWallMs = nowMs();
    const startCtxSec = ctx ? (Number(ctx.currentTime) || 0) : null;
    if (typeof setInterval === 'function') {
      activeMouthTimer = setInterval(() => {
        if (token !== voiceEpoch) return;
        const ctxDelta = (ctx && startCtxSec !== null)
          ? Math.max(0, (Number(ctx.currentTime) || 0) - startCtxSec)
          : 0;
        const wallDelta = Math.max(0, (nowMs() - startWallMs) / 1000);
        const elapsed = (ctx && ctx.state === 'running' && ctxDelta > 0.01)
          ? ctxDelta
          : wallDelta;
        if (elapsed >= totalDur) {
          finishVoiceSession(token, onEnd, false);
          return;
        }
        const unitOpen = sampleUnitsEnvelope(units, elapsed);
        const liveOpen = (ctx && ctx.state === 'running') ? sampleVoiceAnalyserMouth() : 0;
        const open01 = clamp(Math.max(unitOpen, liveOpen * 0.85), 0, 1);
        voiceMouthOpen = open01;
        if (activeOnMouth) {
          try { activeOnMouth(open01); } catch (_) {}
        }
      }, 42);
      if (typeof onEnd !== 'function' && activeMouthTimer && typeof activeMouthTimer.unref === 'function') activeMouthTimer.unref();
    }

    const doneTimer = setTimeout(() => finishVoiceSession(token, onEnd, false), Math.ceil(totalDur * 1000) + 60);
    if (typeof onEnd !== 'function' && doneTimer && typeof doneTimer.unref === 'function') doneTimer.unref();
    activeVoiceTimers.push(doneTimer);
    return getVoiceState();
  }

  function bindAutoUnlock(targetWindow = typeof window !== 'undefined' ? window : null) {
    if (autoUnlockBound || !targetWindow || typeof targetWindow.addEventListener !== 'function') {
      return autoUnlockBound;
    }
    autoUnlockBound = true;
    const events = ['pointerdown', 'keydown', 'touchstart', 'click'];
    const onFirstGesture = () => {
      init();
      resumeCtx();
      if (!muted && ctx && master) {
        const now = Math.max(0, Number(ctx.currentTime) || 0);
        master.gain.setTargetAtTime(0.58, now, 0.02);
        if (!musicMuted) pumpScore();
      }
      if (ctx && ctx.state === 'running') {
        events.forEach((ev) => {
          try { targetWindow.removeEventListener(ev, onFirstGesture, true); } catch (_) {}
        });
      }
    };
    events.forEach((ev) => {
      try {
        targetWindow.addEventListener(ev, onFirstGesture, { capture: true, passive: true });
      } catch (_) {
        targetWindow.addEventListener(ev, onFirstGesture, true);
      }
    });
    return true;
  }

  const api = {
    init,
    update,
    setMuted,
    setMusicMuted,
    enableDefaultAudio,
    bindAutoUnlock,
    ensurePlaying,
    setCinemaAct,
    setCinemaShot,
    setMood,
    rms,
    preloadChapterVoice,
    playVoiceCue,
    stopVoice,
    getVoiceMouthOpen,
    getVoiceState,
    state() {
      return {
        state: ctx ? ctx.state : 'none',
        muted,
        musicMuted,
        autoUnlockBound,
        sampleRate: ctx ? ctx.sampleRate : 0,
        cinemaAct,
        cinemaShot,
        mood: currentMood,
      };
    },
    isReady() {
      return !!ctx;
    },

    // 精修 UI 微触感：温润木铜轻触 + 泛音空气感
    ui() {
      tone({ freq: 720, end: 960, dur: 0.085, type: 'triangle', gain: 0.068, attack: 0.004, wet: 0.24 });
      tone({ freq: 1440, end: 1680, dur: 0.055, type: 'sine', gain: 0.022, when: 0.006, attack: 0.003, wet: 0.3 });
      noise({ dur: 0.018, type: 'bandpass', freq: 2200, q: 3.2, gain: 0.018, attack: 0.002, wet: 0.1 });
    },

    // 炉温旋钮滴答声：T=0.1 清冷晶脆 -> T=0.7 暖黄铜 -> T=1.8 炽热嗡鸣
    dialTick(temp = 0.7) {
      const k = clamp(((Number(temp) || 0.7) - 0.1) / 1.7, 0, 1);
      const baseFreq = 1280 - k * 820;
      const endFreq = baseFreq * (k > 0.72 ? 0.86 : 1.08);
      tone({
        freq: baseFreq,
        end: endFreq,
        dur: 0.065 + k * 0.04,
        type: k > 0.72 ? 'sawtooth' : (k < 0.25 ? 'sine' : 'triangle'),
        gain: k > 0.72 ? 0.042 : 0.055,
        attack: 0.004,
        filterFreq: k > 0.72 ? 1400 : 0,
        wet: k < 0.25 ? 0.36 : 0.18,
      });
      if (k < 0.25) {
        tone({ freq: baseFreq * 1.5, end: baseFreq * 1.52, dur: 0.07, type: 'sine', gain: 0.026, when: 0.012, attack: 0.004, wet: 0.42 });
      } else if (k > 0.72) {
        noise({ dur: 0.055, type: 'bandpass', freq: 680 + k * 420, q: 2.2, gain: 0.048, attack: 0.004, wet: 0.15 });
      }
    },

    // 转向时的木质与黄铜齿轮轻咔哒声
    gearTick(dir = 1) {
      const hi = (Number(dir) || 0) >= 0;
      noise({ dur: 0.026, type: 'bandpass', freq: hi ? 1580 : 1320, endFreq: hi ? 980 : 820, q: 3.4, gain: 0.032, attack: 0.003, wet: 0.12 });
      tone({ freq: hi ? 640 : 540, end: hi ? 440 : 370, dur: 0.034, type: 'triangle', gain: 0.024, attack: 0.003, wet: 0.14 });
    },

    // 吃字词元吞咽：酥脆咬合声 + 逐词递增的五声钢片琴泛音
    munch(tokenIndex = 0) {
      const idx = Math.max(0, Math.floor(Number(tokenIndex) || 0)) % PENTATONIC.length;
      const note = PENTATONIC[idx];
      noise({ dur: 0.14, type: 'bandpass', freq: 1220, endFreq: 420, q: 1.35, gain: 0.17, wet: 0.14 });
      tone({ freq: 245, end: 118, dur: 0.14, type: 'triangle', gain: 0.105, wet: 0.12 });
      celestaNote(note, { dur: 0.3, gain: 0.082, when: 0.055, wet: 0.52, pan: ((idx % 4) - 1.5) * 0.16 });
      tone({ freq: note * 1.5, dur: 0.18, type: 'triangle', gain: 0.032, when: 0.08, attack: 0.006, wet: 0.56 });
    },

    wrong() {
      tone({ freq: 190, end: 72, dur: 0.46, type: 'triangle', gain: 0.19, wet: 0.2 });
      tone({ freq: 140, end: 58, dur: 0.52, type: 'sawtooth', gain: 0.068, when: 0.04, filterFreq: 520, filterEnd: 180, wet: 0.22 });
      noise({ dur: 0.3, type: 'lowpass', freq: 420, endFreq: 180, gain: 0.15, wet: 0.16 });
    },

    reset() {
      noise({ dur: 0.34, type: 'bandpass', freq: 1040, endFreq: 280, q: 1.15, gain: 0.14, wet: 0.24 });
      tone({ freq: 460, end: 245, dur: 0.26, type: 'sine', gain: 0.052, wet: 0.28 });
    },

    chime() {
      celestaNote(659.25, { dur: 0.34, gain: 0.082, when: 0, wet: 0.62, pan: -0.15 });
      celestaNote(987.77, { dur: 0.44, gain: 0.072, when: 0.09, wet: 0.66, pan: 0.15 });
      celestaNote(1318.51, { dur: 0.48, gain: 0.048, when: 0.18, wet: 0.7, pan: 0.25 });
    },

    leak() {
      tone({ freq: 520, end: 260, dur: 0.16, type: 'triangle', gain: 0.115, wet: 0.2 });
      tone({ freq: 420, end: 200, dur: 0.18, type: 'triangle', gain: 0.095, when: 0.13, wet: 0.22 });
      noise({ dur: 0.07, type: 'highpass', freq: 1650, gain: 0.058, when: 0.29, wet: 0.24 });
      noise({ dur: 0.07, type: 'highpass', freq: 1950, gain: 0.048, when: 0.41, wet: 0.26 });
    },

    gurgle() {
      tone({ freq: 165, end: 92, dur: 0.22, type: 'sine', gain: 0.135, wet: 0.18 });
      tone({ freq: 215, end: 125, dur: 0.16, type: 'sine', gain: 0.078, when: 0.08, wet: 0.2 });
      noise({ dur: 0.26, type: 'bandpass', freq: 380, endFreq: 200, q: 1.5, gain: 0.088, wet: 0.16 });
      tone({ freq: 132, end: 88, dur: 0.2, type: 'sine', gain: 0.095, when: 0.24, wet: 0.18 });
    },

    // 精修建造落成：厚重机械落锁 + 温暖大九和弦音乐厅混响绽放
    build() {
      noise({ dur: 0.26, type: 'lowpass', freq: 195, endFreq: 88, gain: 0.27, wet: 0.18 });
      tone({ freq: 116, end: 60, dur: 0.28, type: 'sine', gain: 0.21, wet: 0.14 });
      noise({ dur: 0.08, type: 'bandpass', freq: 1560, endFreq: 980, q: 2.4, gain: 0.065, when: 0.02, wet: 0.2 });
      [523.25, 659.25, 783.99, 987.77].forEach((f, i) => {
        harpPluck(f, { dur: 0.62, gain: 0.048, when: 0.065 + i * 0.06, wet: 0.62, pan: (i - 1.5) * 0.22 });
      });
    },

    sparkle() {
      [880, 1174.66, 1567.98, 2093].forEach((f, i) => {
        celestaNote(f, { dur: 0.34, gain: 0.072, when: i * 0.062, wet: 0.68, pan: (i - 1.5) * 0.24 });
      });
      noise({ dur: 0.34, type: 'highpass', freq: 3200, gain: 0.03, wet: 0.45 });
    },

    footstep(alt) {
      tone({ freq: alt ? 82 : 72, end: alt ? 48 : 42, dur: 0.11, type: 'sine', gain: 0.155, wet: 0.08 });
      noise({ dur: 0.07, type: 'lowpass', freq: 320, gain: 0.078, wet: 0.08 });
      tone({ freq: alt ? 1150 : 920, end: alt ? 760 : 640, dur: 0.035, type: 'triangle', gain: 0.024, wet: 0.1 });
    },

    flap() {
      noise({ dur: 0.3, type: 'bandpass', freq: 320, endFreq: 170, q: 0.6, gain: 0.1, wet: 0.22 });
    },

    // 精修起飞升空：涡轮气流包络推进 + 铜管和声铺垫 + 高空钟琴礼赞
    takeoff() {
      noise({ dur: 1.48, type: 'lowpass', freq: 210, endFreq: 1850, q: 0.75, gain: 0.23, attack: 0.16, wet: 0.38 });
      tone({ freq: 72, end: 261.63, dur: 1.42, type: 'sawtooth', gain: 0.065, attack: 0.12, filterFreq: 420, filterEnd: 1450, wet: 0.42 });
      tone({ freq: 108, end: 392.0, dur: 1.32, type: 'triangle', gain: 0.058, when: 0.05, attack: 0.12, wet: 0.46 });
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        celestaNote(f, { dur: 0.54, gain: 0.058, when: 1.04 + i * 0.075, wet: 0.7, pan: (i - 1.5) * 0.25 });
      });
    },

    // 精修正确通关：温暖弦乐和弦托底 + 竖琴与钢片琴上行凯旋泛音
    ringGood() {
      warmPad([261.63, 329.63, 392.0], { dur: 1.1, gain: 0.032, when: 0.04, cutoff: 1280, wet: 0.68 });
      [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((f, i) => {
        harpPluck(f, { dur: 0.65, gain: 0.055, when: i * 0.088, wet: 0.64, pan: (i - 2) * 0.2 });
        celestaNote(f, { dur: 0.58, gain: 0.068, when: i * 0.088 + 0.014, wet: 0.7, pan: (2 - i) * 0.16 });
      });
      [1567.98, 2093.0, 2637.02].forEach((f, i) => {
        tone({ freq: f, dur: 0.34, type: 'sine', gain: 0.038, when: 0.56 + i * 0.075, attack: 0.006, wet: 0.74, pan: (i - 1) * 0.3 });
      });
      noise({ dur: 0.72, type: 'highpass', freq: 2700, gain: 0.032, when: 0.1, attack: 0.18, wet: 0.55 });
    },

    // 精修失误反馈：低沉木管铜管下行叹息（带低通滤波收拢，不刺耳）
    ringBad() {
      [329.63, 293.66, 246.94].forEach((f, i) => {
        tone({
          freq: f,
          end: f * 0.84,
          dur: 0.32,
          type: 'triangle',
          gain: 0.11,
          when: i * 0.125,
          filterFreq: 980,
          filterEnd: 260,
          wet: 0.28,
        });
        tone({
          freq: f * 1.008,
          end: f * 0.82,
          dur: 0.32,
          type: 'sawtooth',
          gain: 0.038,
          when: i * 0.125,
          filterFreq: 760,
          filterEnd: 210,
          wet: 0.28,
        });
      });
      noise({ dur: 0.42, type: 'lowpass', freq: 420, endFreq: 155, gain: 0.13, when: 0.08, wet: 0.2 });
    },

    wingFail() {
      noise({ dur: 0.22, type: 'bandpass', freq: 380, endFreq: 140, q: 0.8, gain: 0.1, wet: 0.16 });
      tone({ freq: 160, end: 90, dur: 0.24, type: 'sawtooth', gain: 0.048, filterFreq: 520, filterEnd: 180, wet: 0.18 });
    },

    aurora() {
      const notes = [392, 493.88, 587.33, 783.99, 987.77, 1174.66, 1567.98, 1975.53];
      notes.forEach((f, i) => {
        tone({ freq: f, dur: 1.4, type: 'sine', gain: 0.06, when: i * 0.24, attack: 0.08, wet: 0.74, pan: ((i % 4) - 1.5) * 0.28 });
        tone({ freq: f * 0.5, dur: 1.6, type: 'triangle', gain: 0.028, when: i * 0.24 + 0.05, attack: 0.08, wet: 0.72 });
        tone({ freq: f, dur: 1.2, type: 'sine', gain: 0.024, when: i * 0.24 + 0.33, attack: 0.08, wet: 0.78 });
      });
    },

    crackle() {
      noise({
        dur: 0.03 + Math.random() * 0.03,
        type: 'highpass',
        freq: 1100 + Math.random() * 1200,
        gain: 0.034 + Math.random() * 0.024,
        wet: 0.12,
      });
    },

    // 新增拟音 1：清脆高压电弧噼啪声 + 滚滚低频远雷混响包络
    lightning() {
      [0, 0.028, 0.065].forEach((tOff, i) => {
        noise({
          dur: 0.045 + i * 0.015,
          type: 'highpass',
          freq: 2300 + i * 450,
          q: 2.4,
          gain: 0.14 - i * 0.025,
          when: tOff,
          attack: 0.002,
          wet: 0.32,
          pan: (i - 1) * 0.45,
        });
      });
      tone({
        freq: 2400,
        end: 175,
        dur: 0.085,
        type: 'sawtooth',
        gain: 0.09,
        attack: 0.002,
        filterFreq: 3600,
        filterEnd: 340,
        wet: 0.35,
      });
      tone({ freq: 104, end: 36, dur: 0.55, type: 'sine', gain: 0.22, when: 0.035, attack: 0.012, wet: 0.28 });
      noise({
        dur: 0.52,
        type: 'bandpass',
        freq: 340,
        endFreq: 88,
        q: 0.9,
        gain: 0.2,
        when: 0.04,
        attack: 0.018,
        wet: 0.55,
      });
      noise({
        dur: 1.45,
        type: 'lowpass',
        freq: 195,
        endFreq: 68,
        q: 0.75,
        gain: 0.18,
        when: 0.15,
        attack: 0.18,
        wet: 0.74,
        pan: -0.45,
      });
      noise({
        dur: 1.35,
        type: 'lowpass',
        freq: 165,
        endFreq: 62,
        q: 0.7,
        gain: 0.14,
        when: 0.34,
        attack: 0.22,
        wet: 0.76,
        pan: 0.48,
      });
    },

    // 新增拟音 2：饱满温暖的双音程黄铜蒸汽汽笛声 + 柔和蒸汽喷吐尾音
    steamWhistle() {
      noise({ dur: 0.2, type: 'bandpass', freq: 1650, endFreq: 1200, q: 1.5, gain: 0.065, attack: 0.015, wet: 0.35 });
      const chord = [349.23, 440.0, 523.25];
      chord.forEach((f, idx) => {
        const g = idx === 2 ? 0.048 : 0.068;
        const pan = (idx - 1) * 0.24;
        tone({
          freq: f * 0.965,
          end: f,
          dur: 0.98,
          type: 'triangle',
          gain: g,
          when: 0.035,
          attack: 0.085,
          wet: 0.64,
          pan,
        });
        tone({
          freq: f,
          end: f * 0.988,
          dur: 0.94,
          type: 'sawtooth',
          detune: idx === 1 ? 5 : -4,
          gain: g * 0.46,
          when: 0.045,
          attack: 0.095,
          filterFreq: 1380,
          filterEnd: 780,
          filterQ: 1.1,
          wet: 0.62,
          pan: -pan * 0.7,
        });
      });
      noise({
        dur: 0.88,
        type: 'bandpass',
        freq: 940,
        endFreq: 310,
        q: 0.85,
        gain: 0.078,
        when: 0.72,
        attack: 0.14,
        wet: 0.56,
      });
    },

    // 新增拟音 3：精密黄铜齿轮棘轮咬合咔哒 + 气压泄放 + 按 organIdx (0..5) 逐级升高的水晶泛音三和弦
    organInstall(organIdx = 0) {
      const idx = clamp(Math.floor(Number(organIdx) || 0), 0, ORGAN_CHORDS.length - 1);
      [0, 0.042, 0.082, 0.118].forEach((tOff, step) => {
        const cf = 1520 + step * 210 + idx * 55;
        noise({ dur: 0.024, type: 'bandpass', freq: cf, endFreq: cf * 0.72, q: 4.2, gain: 0.046, when: tOff, attack: 0.002, wet: 0.16 });
        tone({ freq: 520 + step * 80, end: 380 + step * 50, dur: 0.03, type: 'triangle', gain: 0.034, when: tOff, attack: 0.002, wet: 0.16 });
      });
      tone({ freq: 142, end: 64, dur: 0.16, type: 'sine', gain: 0.14, when: 0.135, attack: 0.006, wet: 0.18 });
      noise({
        dur: 0.19,
        type: 'bandpass',
        freq: 2450,
        endFreq: 1050,
        q: 1.4,
        gain: 0.062,
        when: 0.14,
        attack: 0.012,
        wet: 0.34,
      });
      const triad = ORGAN_CHORDS[idx];
      triad.forEach((f, cIdx) => {
        const w = 0.175 + cIdx * 0.055;
        celestaNote(f, { dur: 0.74, gain: 0.072, when: w, wet: 0.74, pan: (cIdx - 1) * 0.3 });
        tone({
          freq: f * 2,
          dur: 0.52,
          type: 'sine',
          gain: 0.026,
          when: w + 0.02,
          attack: 0.008,
          wet: 0.78,
          pan: (1 - cIdx) * 0.25,
        });
      });
    },

    // 新增拟音 4：拨动词片线索的古筝与竖琴拨弦音（on=true 随 weight 升调上行泛音；on=false 轻柔木质收音）
    clueToggle(on = true, weight = 0.5) {
      const isOn = !!on;
      const w = clamp(Number.isFinite(Number(weight)) ? Number(weight) : 0.5, 0, 1);
      if (isOn) {
        const deg = Math.min(GUZHENG_SCALE.length - 1, Math.floor(w * GUZHENG_SCALE.length));
        const fine = 1 + (w - 0.5) * 0.04;
        const base = GUZHENG_SCALE[deg] * fine;
        harpPluck(base, { dur: 0.58, gain: 0.068, when: 0, wet: 0.6, pan: (w - 0.5) * 0.5 });
        tone({
          freq: base * 1.5,
          dur: 0.38,
          type: 'sine',
          gain: 0.036,
          when: 0.048,
          attack: 0.005,
          wet: 0.68,
          pan: 0.18,
        });
        tone({
          freq: base * 2,
          dur: 0.34,
          type: 'sine',
          gain: 0.028,
          when: 0.092,
          attack: 0.005,
          wet: 0.72,
          pan: -0.18,
        });
      } else {
        tone({
          freq: 330,
          end: 215,
          dur: 0.13,
          type: 'triangle',
          gain: 0.048,
          attack: 0.005,
          filterFreq: 860,
          filterEnd: 340,
          wet: 0.18,
        });
        noise({
          dur: 0.055,
          type: 'bandpass',
          freq: 720,
          endFreq: 410,
          q: 2.5,
          gain: 0.038,
          attack: 0.004,
          wet: 0.14,
        });
      }
    },

    // 新增拟音 5：夜班 Boss 现身时的低沉黄铜号角滑音 + 故障电流颤音
    bossAlarm() {
      tone({
        freq: 110.0,
        end: 65.41,
        dur: 1.08,
        type: 'sawtooth',
        detune: -6,
        gain: 0.105,
        attack: 0.09,
        filterFreq: 1180,
        filterEnd: 320,
        filterQ: 2.1,
        wet: 0.54,
        pan: -0.2,
      });
      tone({
        freq: 155.56,
        end: 98.0,
        dur: 1.05,
        type: 'sawtooth',
        detune: 7,
        gain: 0.075,
        when: 0.02,
        attack: 0.1,
        filterFreq: 1240,
        filterEnd: 360,
        filterQ: 1.9,
        wet: 0.56,
        pan: 0.2,
      });
      const glitchFreqs = [940, 1380, 680, 1520, 820, 1180];
      glitchFreqs.forEach((gf, idx) => {
        const w = 0.09 + idx * 0.11;
        const p = (idx % 2 === 0 ? -1 : 1) * 0.45;
        tone({
          freq: gf,
          end: gf * 0.78,
          dur: 0.052,
          type: 'square',
          gain: 0.028,
          when: w,
          attack: 0.003,
          filterFreq: 2200,
          wet: 0.3,
          pan: p,
        });
        noise({
          dur: 0.038,
          type: 'bandpass',
          freq: 2500,
          q: 3.4,
          gain: 0.032,
          when: w + 0.01,
          attack: 0.002,
          wet: 0.24,
          pan: -p,
        });
      });
    },

    // 新增拟音 6：六边形验权护盾格挡攻击时的厚重金属钟鸣泛音 + 能量偏转扫频
    shieldBlock() {
      tone({ freq: 158, end: 56, dur: 0.2, type: 'sine', gain: 0.19, attack: 0.004, wet: 0.18 });
      noise({ dur: 0.048, type: 'bandpass', freq: 2250, endFreq: 1300, q: 3.0, gain: 0.095, attack: 0.002, wet: 0.28 });
      const bellModes = [
        { f: 440.0, g: 0.082, d: 0.72 },
        { f: 659.25, g: 0.064, d: 0.64 },
        { f: 1108.73, g: 0.042, d: 0.52 },
        { f: 1760.0, g: 0.028, d: 0.38 },
      ];
      bellModes.forEach((m, i) => {
        tone({
          freq: m.f,
          dur: m.d,
          type: i < 2 ? 'triangle' : 'sine',
          gain: m.g,
          when: 0.006 * i,
          attack: 0.004,
          wet: 0.64,
          pan: (i - 1.5) * 0.22,
        });
      });
      tone({
        freq: 340,
        end: 1620,
        dur: 0.24,
        type: 'sine',
        gain: 0.056,
        when: 0.02,
        attack: 0.015,
        wet: 0.52,
        pan: -0.35,
      });
      tone({
        freq: 1580,
        end: 780,
        dur: 0.22,
        type: 'triangle',
        gain: 0.036,
        when: 0.16,
        attack: 0.015,
        wet: 0.56,
        pan: 0.38,
      });
    },

    // 新增拟音 7：击破夜班故障 Boss 时的激光竖琴上行琶音 + 辉煌大三和弦凯旋礼乐
    bossDefeat() {
      tone({ freq: 230, end: 52, dur: 0.3, type: 'sawtooth', gain: 0.11, filterFreq: 680, filterEnd: 140, wet: 0.25 });
      noise({ dur: 0.28, type: 'highpass', freq: 2600, gain: 0.055, attack: 0.01, wet: 0.48 });

      const laserArp = [261.63, 329.63, 392.0, 493.88, 523.25, 587.33, 659.25, 783.99, 987.77, 1046.5];
      laserArp.forEach((f, i) => {
        const w = 0.06 + i * 0.056;
        const p = -0.6 + (i / (laserArp.length - 1)) * 1.2;
        harpPluck(f, { dur: 0.48, gain: 0.052, when: w, wet: 0.64, pan: p });
        tone({
          freq: f * 1.015,
          end: f,
          dur: 0.18,
          type: 'sawtooth',
          gain: 0.026,
          when: w,
          attack: 0.004,
          filterFreq: f * 5,
          filterEnd: f * 1.4,
          filterQ: 2.2,
          wet: 0.58,
          pan: p,
        });
      });

      brassVoice([130.81, 196.0, 261.63, 329.63, 392.0], {
        dur: 1.28,
        gain: 0.044,
        when: 0.66,
        wet: 0.68,
      });
      warmPad([261.63, 329.63, 392.0, 523.25], {
        dur: 1.45,
        gain: 0.036,
        when: 0.68,
        cutoff: 1550,
        wet: 0.76,
      });
      [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((f, idx) => {
        celestaNote(f, { dur: 0.95, gain: 0.06, when: 0.7 + idx * 0.045, wet: 0.76, pan: (idx - 2) * 0.22 });
      });
    },

    // 新增拟音 8：造物台 30 步微调收敛水滴与木琴音阶（poisoned=true 后半段出现跑调警示）
    forgeTrainStep(step = 0, poisoned = false) {
      const s = clamp(Math.floor(Number(step) || 0), 0, 59);
      const progress = clamp(s / 29, 0, 1);
      const scaleIdx = Math.min(
        FORGE_SCALE.length - 1,
        Math.floor(progress * (FORGE_SCALE.length - 3)) + (s % 3),
      );
      const baseFreq = FORGE_SCALE[scaleIdx];
      const isPoisonAlert = !!poisoned && progress >= 0.48;

      if (!isPoisonAlert) {
        const clarityWet = 0.26 + progress * 0.42;
        marimbaNote(baseFreq, {
          dur: 0.16 + progress * 0.1,
          gain: 0.048,
          wet: clarityWet,
          pan: ((s % 5) - 2) * 0.16,
        });
        // 水滴微上滑质感
        tone({
          freq: baseFreq * 0.93,
          end: baseFreq,
          dur: 0.09,
          type: 'sine',
          gain: 0.026,
          attack: 0.004,
          wet: clarityWet,
        });
        if (progress > 0.55) {
          tone({
            freq: baseFreq * 2,
            dur: 0.18 + progress * 0.12,
            type: 'sine',
            gain: 0.016 + (progress - 0.55) * 0.03,
            when: 0.012,
            attack: 0.004,
            wet: 0.68,
          });
        }
      } else {
        // 投毒样本污染：后半段出现微妙跑调下滑与增四度警示泛音
        const severity = clamp((progress - 0.48) / 0.52, 0.15, 1);
        const detuneCents = -(38 + severity * 52);
        marimbaNote(baseFreq, {
          dur: 0.2,
          gain: 0.05,
          detune: detuneCents,
          wet: 0.32,
          pan: (s % 2 === 0 ? -1 : 1) * 0.28,
        });
        tone({
          freq: baseFreq * 1.06,
          end: baseFreq * (0.94 - severity * 0.04),
          dur: 0.19,
          type: 'triangle',
          gain: 0.024 + severity * 0.018,
          when: 0.015,
          attack: 0.005,
          wet: 0.34,
        });
        tone({
          freq: baseFreq * 1.414,
          dur: 0.14,
          type: 'sawtooth',
          gain: 0.012 + severity * 0.014,
          when: 0.02,
          attack: 0.005,
          filterFreq: 1150,
          wet: 0.28,
        });
      }
    },

    // 新增拟音 9：古风作诗机成诗瞬间的宣纸拂动声 + 悠远五声古琴泛音
    poetryBrush() {
      noise({
        dur: 0.32,
        type: 'bandpass',
        freq: 1380,
        endFreq: 2200,
        q: 1.15,
        gain: 0.048,
        attack: 0.045,
        wet: 0.38,
        pan: -0.25,
      });
      noise({
        dur: 0.24,
        type: 'bandpass',
        freq: 1950,
        endFreq: 920,
        q: 1.25,
        gain: 0.036,
        when: 0.11,
        attack: 0.03,
        wet: 0.42,
        pan: 0.28,
      });
      const guqinNotes = [293.66, 440.0, 587.33, 659.25, 880.0];
      guqinNotes.forEach((f, idx) => {
        const w = 0.06 + idx * 0.135;
        const p = (idx - 2) * 0.18;
        tone({
          freq: f,
          dur: idx === 4 ? 1.35 : 0.95,
          type: 'sine',
          gain: idx === 0 ? 0.052 : 0.045,
          when: w,
          attack: 0.012,
          wet: 0.76,
          pan: p,
        });
        tone({
          freq: f * 2,
          dur: 0.58,
          type: 'sine',
          gain: 0.018,
          when: w + 0.008,
          attack: 0.008,
          wet: 0.8,
          pan: -p,
        });
      });
    },

    // 新增拟音 10：家电排障工单核验签发的厚重机械盖章声 + 清脆双音服务铃
    ticketStamp() {
      noise({ dur: 0.025, type: 'bandpass', freq: 1850, q: 3.2, gain: 0.045, attack: 0.002, wet: 0.12 });
      tone({ freq: 152, end: 52, dur: 0.14, type: 'sine', gain: 0.195, when: 0.03, attack: 0.004, wet: 0.14 });
      noise({ dur: 0.075, type: 'lowpass', freq: 680, endFreq: 240, gain: 0.13, when: 0.032, attack: 0.004, wet: 0.16 });
      tone({ freq: 620, end: 860, dur: 0.035, type: 'triangle', gain: 0.03, when: 0.145, attack: 0.003, wet: 0.16 });

      const bellNotes = [
        { f: 880.0, w: 0.21, pan: -0.16 },
        { f: 1318.51, w: 0.345, pan: 0.2 },
      ];
      bellNotes.forEach((b) => {
        tone({ freq: b.f, dur: 0.62, type: 'sine', gain: 0.078, when: b.w, attack: 0.004, wet: 0.6, pan: b.pan });
        tone({ freq: b.f * 2, dur: 0.36, type: 'sine', gain: 0.028, when: b.w + 0.003, attack: 0.003, wet: 0.64, pan: b.pan });
        tone({ freq: b.f * 2.76, dur: 0.11, type: 'triangle', gain: 0.016, when: b.w, attack: 0.002, wet: 0.5, pan: -b.pan });
      });
    },

    // 新增拟音 11：打开或收起二级原理抽屉时的羊皮纸卷舒展与轻柔铜扣声
    drawerSlide(open = true) {
      const isOpen = !!open;
      if (isOpen) {
        tone({ freq: 1180, end: 1540, dur: 0.055, type: 'sine', gain: 0.034, attack: 0.003, wet: 0.28, pan: -0.2 });
        noise({
          dur: 0.22,
          type: 'bandpass',
          freq: 780,
          endFreq: 1920,
          q: 1.2,
          gain: 0.052,
          when: 0.015,
          attack: 0.035,
          wet: 0.3,
        });
        tone({ freq: 220, end: 330, dur: 0.19, type: 'triangle', gain: 0.022, when: 0.02, attack: 0.025, wet: 0.22 });
        tone({ freq: 920, dur: 0.06, type: 'sine', gain: 0.02, when: 0.185, attack: 0.003, wet: 0.3, pan: 0.2 });
      } else {
        noise({
          dur: 0.2,
          type: 'bandpass',
          freq: 1840,
          endFreq: 680,
          q: 1.2,
          gain: 0.048,
          attack: 0.025,
          wet: 0.26,
        });
        tone({ freq: 310, end: 195, dur: 0.18, type: 'triangle', gain: 0.022, attack: 0.02, wet: 0.2 });
        tone({ freq: 1360, end: 960, dur: 0.065, type: 'triangle', gain: 0.04, when: 0.155, attack: 0.003, wet: 0.26, pan: 0.15 });
      }
    },

    // 小火灵咕嘟拟音 1：软萌温暖的双音上扬转下行哈欠声 + 细碎火星跳动音
    guduYawn() {
      tone({
        freq: 340,
        end: 545,
        dur: 0.19,
        type: 'triangle',
        gain: 0.056,
        attack: 0.055,
        filterFreq: 1240,
        filterEnd: 1520,
        wet: 0.42,
        pan: -0.08,
      });
      noise({
        dur: 0.18,
        type: 'bandpass',
        freq: 740,
        endFreq: 1120,
        q: 1.8,
        gain: 0.024,
        attack: 0.05,
        wet: 0.34,
      });
      tone({
        freq: 560,
        end: 242,
        dur: 0.39,
        type: 'triangle',
        gain: 0.064,
        when: 0.17,
        attack: 0.065,
        filterFreq: 1320,
        filterEnd: 460,
        wet: 0.46,
        pan: 0.06,
      });
      tone({
        freq: 556,
        end: 240,
        dur: 0.37,
        type: 'sine',
        gain: 0.048,
        when: 0.175,
        attack: 0.06,
        wet: 0.44,
      });
      [0.12, 0.25, 0.37, 0.47].forEach((w, idx) => {
        noise({
          dur: 0.024,
          type: 'highpass',
          freq: 1850 + idx * 340,
          q: 2.2,
          gain: 0.02,
          when: w,
          attack: 0.002,
          wet: 0.22,
          pan: (idx % 2 === 0 ? -1 : 1) * 0.26,
        });
      });
      celestaNote(1318.51, { dur: 0.32, gain: 0.02, when: 0.24, wet: 0.68, pan: -0.2 });
      celestaNote(1567.98, { dur: 0.34, gain: 0.018, when: 0.38, wet: 0.72, pan: 0.22 });
    },

    // 小火灵咕嘟拟音 2：欢快跳跃的三连水晶铃音 + 温暖炉火呼噜共鸣
    guduHappy() {
      [1046.5, 1318.51, 1567.98].forEach((f, idx) => {
        const w = idx * 0.078;
        celestaNote(f, { dur: 0.42, gain: 0.056, when: w, wet: 0.68, pan: (idx - 1) * 0.24 });
        tone({
          freq: f * 0.94,
          end: f,
          dur: 0.085,
          type: 'sine',
          gain: 0.032,
          when: w,
          attack: 0.004,
          wet: 0.56,
          pan: (idx - 1) * 0.24,
        });
      });
      tone({
        freq: 146.83,
        end: 168.0,
        dur: 0.18,
        type: 'triangle',
        gain: 0.052,
        when: 0.015,
        attack: 0.035,
        filterFreq: 520,
        wet: 0.26,
      });
      tone({
        freq: 174.61,
        end: 196.0,
        dur: 0.22,
        type: 'triangle',
        gain: 0.054,
        when: 0.145,
        attack: 0.04,
        filterFreq: 560,
        wet: 0.28,
      });
      noise({
        dur: 0.38,
        type: 'lowpass',
        freq: 360,
        endFreq: 240,
        q: 0.9,
        gain: 0.052,
        when: 0.02,
        attack: 0.05,
        wet: 0.24,
      });
    },

    // 小火灵咕嘟拟音 3：滑稽可爱的气泡打嗝跳音 + 短促泄气烟圈声
    guduHiccup() {
      tone({
        freq: 205,
        end: 695,
        dur: 0.088,
        type: 'sine',
        gain: 0.086,
        attack: 0.005,
        wet: 0.26,
        pan: -0.06,
      });
      tone({
        freq: 215,
        end: 710,
        dur: 0.082,
        type: 'triangle',
        gain: 0.048,
        attack: 0.005,
        filterFreq: 1650,
        filterQ: 3.1,
        wet: 0.24,
      });
      tone({
        freq: 520,
        end: 790,
        dur: 0.045,
        type: 'sine',
        gain: 0.036,
        when: 0.056,
        attack: 0.004,
        wet: 0.28,
        pan: 0.1,
      });
      noise({
        dur: 0.18,
        type: 'bandpass',
        freq: 980,
        endFreq: 330,
        q: 1.45,
        gain: 0.078,
        when: 0.105,
        attack: 0.006,
        wet: 0.24,
      });
      tone({
        freq: 184,
        end: 94,
        dur: 0.16,
        type: 'triangle',
        gain: 0.062,
        when: 0.11,
        attack: 0.008,
        filterFreq: 480,
        filterEnd: 210,
        wet: 0.2,
      });
    },

    // 小火灵咕嘟拟音 4：遇到夜海巨兽时细碎发抖的火苗轻颤音
    guduNervous() {
      const quivers = [466.16, 440.0, 466.16, 415.3, 440.0];
      quivers.forEach((qf, idx) => {
        const w = idx * 0.056;
        const p = (idx % 2 === 0 ? -1 : 1) * 0.22;
        tone({
          freq: qf,
          end: qf * 0.96,
          dur: 0.064,
          type: 'triangle',
          gain: 0.038,
          when: w,
          attack: 0.006,
          filterFreq: 1020,
          wet: 0.32,
          pan: p,
        });
        noise({
          dur: 0.046,
          type: 'bandpass',
          freq: 1420 + (idx % 3) * 260,
          q: 2.7,
          gain: 0.026,
          when: w + 0.005,
          attack: 0.004,
          wet: 0.24,
          pan: -p,
        });
      });
    },

    // 灵枢卡牌拟音 1：厚实羊皮纸塔罗牌快速扇形滑出声
    cardDraw() {
      for (let i = 0; i < 5; i++) {
        const w = i * 0.038;
        const p = -0.36 + i * 0.18;
        noise({
          dur: 0.092,
          type: 'bandpass',
          freq: 1220 + i * 175,
          endFreq: 2380 + i * 150,
          q: 1.85,
          gain: 0.044,
          when: w,
          attack: 0.012,
          wet: 0.24,
          pan: p,
        });
        tone({
          freq: 255 + i * 24,
          end: 175 + i * 12,
          dur: 0.046,
          type: 'triangle',
          gain: 0.022,
          when: w + 0.006,
          attack: 0.004,
          filterFreq: 780,
          wet: 0.16,
          pan: p,
        });
      }
      tone({ freq: 1567.98, dur: 0.22, type: 'sine', gain: 0.016, when: 0.15, attack: 0.008, wet: 0.62, pan: 0.22 });
      tone({ freq: 2093.0, dur: 0.18, type: 'sine', gain: 0.012, when: 0.18, attack: 0.008, wet: 0.66, pan: -0.22 });
    },

    // 灵枢卡牌拟音 2：指尖划过烫金卡面的轻盈泛音微响（内置 45ms 节流防吵闹）
    cardHover() {
      const tMs = nowMs();
      if (tMs - lastCardHoverMs < 45) return;
      lastCardHoverMs = tMs;
      noise({
        dur: 0.026,
        type: 'bandpass',
        freq: 2850,
        endFreq: 3580,
        q: 3.6,
        gain: 0.015,
        attack: 0.003,
        wet: 0.18,
      });
      tone({
        freq: 1760.0,
        end: 1975.53,
        dur: 0.064,
        type: 'sine',
        gain: 0.017,
        attack: 0.004,
        wet: 0.42,
      });
    },

    // 灵枢卡牌拟音 3：甩出灵卡破空符文呼啸 + 厚重黄铜卡槽锁死 + 按 cost (0..2) 递增的能量共鸣和弦
    cardPlay(cost = 1) {
      const raw = Number(cost);
      const c = clamp(Number.isFinite(raw) ? Math.round(raw) : 1, 0, 2);
      noise({
        dur: 0.17 + c * 0.025,
        type: 'bandpass',
        freq: 540,
        endFreq: 2350 + c * 420,
        q: 1.55,
        gain: 0.068 + c * 0.014,
        attack: 0.022,
        wet: 0.34,
        pan: -0.22,
      });
      tone({
        freq: 310,
        end: 940 + c * 220,
        dur: 0.15,
        type: 'sine',
        gain: 0.036 + c * 0.008,
        attack: 0.018,
        wet: 0.42,
        pan: -0.14,
      });

      // 黄铜卡槽机械落锁
      tone({
        freq: 148 + c * 12,
        end: 54,
        dur: 0.15,
        type: 'sine',
        gain: 0.155 + c * 0.03,
        when: 0.125,
        attack: 0.004,
        wet: 0.18,
      });
      noise({
        dur: 0.038,
        type: 'bandpass',
        freq: 2150,
        endFreq: 1160,
        q: 3.8,
        gain: 0.058 + c * 0.01,
        when: 0.128,
        attack: 0.002,
        wet: 0.2,
      });
      tone({
        freq: 690,
        end: 420,
        dur: 0.042,
        type: 'triangle',
        gain: 0.034,
        when: 0.128,
        attack: 0.002,
        wet: 0.18,
      });

      // 按费用 0 / 1 / 2 阶梯递增的能量共鸣和弦
      const chordMap = [
        [523.25, 783.99],
        [523.25, 659.25, 783.99, 1174.66],
        [392.0, 523.25, 659.25, 783.99, 987.77, 1567.98],
      ];
      const chord = chordMap[c];
      if (c >= 1) {
        brassVoice(c === 2 ? [196.0, 261.63, 392.0] : [261.63, 392.0], {
          dur: 0.56 + c * 0.18,
          gain: 0.028 + c * 0.008,
          when: 0.155,
          wet: 0.58,
        });
      }
      chord.forEach((f, idx) => {
        const w = 0.15 + idx * 0.034;
        const p = chord.length > 1 ? ((idx / (chord.length - 1)) * 2 - 1) * 0.36 : 0;
        harpPluck(f, { dur: 0.55 + c * 0.12, gain: 0.04 + c * 0.006, when: w, wet: 0.64, pan: p });
        celestaNote(f, { dur: 0.52 + c * 0.14, gain: 0.044 + c * 0.008, when: w + 0.012, wet: 0.72, pan: -p * 0.7 });
      });
    },

    // 灵枢卡牌拟音 4：Boss 塞入诅咒牌时的低沉暗紫裂纹嗡鸣
    cardCurse() {
      tone({
        freq: 65.41,
        end: 58.27,
        dur: 0.66,
        type: 'sawtooth',
        detune: -8,
        gain: 0.082,
        attack: 0.04,
        filterFreq: 680,
        filterEnd: 185,
        filterQ: 2.7,
        wet: 0.44,
        pan: -0.18,
      });
      tone({
        freq: 92.5,
        end: 82.41,
        dur: 0.64,
        type: 'sawtooth',
        detune: 9,
        gain: 0.064,
        when: 0.015,
        attack: 0.045,
        filterFreq: 740,
        filterEnd: 210,
        filterQ: 2.5,
        wet: 0.46,
        pan: 0.18,
      });
      [0.04, 0.135, 0.24].forEach((w, idx) => {
        noise({
          dur: 0.046,
          type: 'bandpass',
          freq: 1880 - idx * 240,
          endFreq: 620,
          q: 4.1,
          gain: 0.044,
          when: w,
          attack: 0.002,
          wet: 0.28,
          pan: (idx - 1) * 0.34,
        });
      });
      tone({
        freq: 466.16,
        end: 311.13,
        dur: 0.34,
        type: 'triangle',
        gain: 0.036,
        when: 0.06,
        attack: 0.012,
        filterFreq: 960,
        filterEnd: 340,
        wet: 0.42,
      });
    },

    // 灵枢卡牌拟音 5：驱散诅咒时的圣洁火焰净化风铃声
    cardDispel() {
      noise({
        dur: 0.34,
        type: 'bandpass',
        freq: 480,
        endFreq: 2780,
        q: 1.25,
        gain: 0.072,
        attack: 0.04,
        wet: 0.52,
      });
      noise({
        dur: 0.28,
        type: 'highpass',
        freq: 3300,
        q: 1.1,
        gain: 0.026,
        when: 0.08,
        attack: 0.03,
        wet: 0.62,
      });
      const chimes = [587.33, 880.0, 1174.66, 1318.51, 1760.0, 2349.32];
      chimes.forEach((f, idx) => {
        const w = 0.045 + idx * 0.048;
        const p = -0.42 + idx * 0.168;
        celestaNote(f, { dur: 0.64, gain: 0.046, when: w, wet: 0.78, pan: p });
      });
    },

    // 灵枢卡牌拟音 6：翻转卡牌查看背面矩阵代码时的清脆羊皮纸折页声
    cardFlip() {
      noise({
        dur: 0.074,
        type: 'bandpass',
        freq: 1680,
        endFreq: 2760,
        q: 2.15,
        gain: 0.054,
        attack: 0.004,
        wet: 0.2,
        pan: -0.18,
      });
      tone({
        freq: 340,
        end: 490,
        dur: 0.054,
        type: 'triangle',
        gain: 0.024,
        attack: 0.004,
        filterFreq: 1100,
        wet: 0.18,
        pan: -0.14,
      });
      noise({
        dur: 0.082,
        type: 'bandpass',
        freq: 2120,
        endFreq: 960,
        q: 1.9,
        gain: 0.042,
        when: 0.082,
        attack: 0.006,
        wet: 0.22,
        pan: 0.18,
      });
      tone({
        freq: 1318.51,
        dur: 0.16,
        type: 'sine',
        gain: 0.02,
        when: 0.095,
        attack: 0.005,
        wet: 0.48,
        pan: 0.16,
      });
    },

    // 拍照与分享拟音 1：复古机械单反快门咔嚓声
    cameraShutter() {
      noise({
        dur: 0.024,
        type: 'bandpass',
        freq: 2420,
        endFreq: 1360,
        q: 3.4,
        gain: 0.092,
        attack: 0.002,
        wet: 0.12,
        pan: -0.08,
      });
      tone({ freq: 186, end: 76, dur: 0.036, type: 'sine', gain: 0.105, attack: 0.002, wet: 0.1 });
      noise({
        dur: 0.018,
        type: 'highpass',
        freq: 3150,
        q: 2.2,
        gain: 0.074,
        when: 0.026,
        attack: 0.002,
        wet: 0.14,
      });
      tone({ freq: 1140, end: 760, dur: 0.024, type: 'triangle', gain: 0.036, when: 0.026, attack: 0.002, wet: 0.12 });
      noise({
        dur: 0.032,
        type: 'bandpass',
        freq: 1960,
        endFreq: 910,
        q: 3.0,
        gain: 0.1,
        when: 0.072,
        attack: 0.002,
        wet: 0.14,
        pan: 0.08,
      });
      tone({ freq: 146, end: 64, dur: 0.045, type: 'sine', gain: 0.092, when: 0.074, attack: 0.003, wet: 0.12 });
      tone({ freq: 2680, dur: 0.048, type: 'sine', gain: 0.013, when: 0.082, attack: 0.003, wet: 0.24 });
    },

    // 拍照与分享拟音 2：铸造导出《命定词灵塔罗收藏卡》时的庄重烫金火漆盖印与星辰风铃余韵
    tarotMint() {
      noise({
        dur: 0.16,
        type: 'bandpass',
        freq: 920,
        endFreq: 1860,
        q: 1.3,
        gain: 0.046,
        attack: 0.025,
        wet: 0.28,
      });
      // 火漆熔蜡厚重盖印
      tone({ freq: 128, end: 46, dur: 0.22, type: 'sine', gain: 0.205, when: 0.085, attack: 0.004, wet: 0.22 });
      noise({
        dur: 0.14,
        type: 'bandpass',
        freq: 1440,
        endFreq: 560,
        q: 2.1,
        gain: 0.082,
        when: 0.088,
        attack: 0.005,
        wet: 0.26,
      });
      tone({ freq: 523.25, end: 520, dur: 0.24, type: 'triangle', gain: 0.04, when: 0.09, attack: 0.004, wet: 0.42 });

      // 庄重和声铺底与星辰风铃余韵
      warmPad([261.63, 392.0, 493.88, 587.33], {
        dur: 1.38,
        gain: 0.03,
        when: 0.2,
        cutoff: 1520,
        wet: 0.78,
      });
      const stars = [783.99, 987.77, 1174.66, 1567.98, 1975.53, 2349.32];
      stars.forEach((f, idx) => {
        const w = 0.22 + idx * 0.072;
        const p = -0.46 + idx * 0.184;
        harpPluck(f * 0.5, { dur: 0.72, gain: 0.032, when: w, wet: 0.72, pan: -p * 0.7 });
        celestaNote(f, { dur: 0.84, gain: 0.048, when: w + 0.012, wet: 0.82, pan: p });
      });
    },

    // 咕嘟开口说话时的清脆暖火风铃拟音
    npcChime(moodName = 'greet') {
      const m = String(moodName || 'greet');
      const motifs = {
        greet: [659.25, 880.0, 1046.5],
        explain: [587.33, 783.99],
        point: [783.99, 1174.66],
        cheer: [659.25, 783.99, 1046.5, 1318.51],
        think: [659.25, 587.33],
        idle: [523.25, 659.25],
      };
      const seq = motifs[m] || motifs.greet;
      seq.forEach((f, idx) => {
        const w = idx * 0.062;
        celestaNote(f, { dur: 0.42, gain: 0.044, when: w, wet: 0.68, pan: (idx - 1) * 0.18 });
      });
      noise({
        dur: 0.036,
        type: 'bandpass',
        freq: 1720,
        q: 2.6,
        gain: 0.014,
        attack: 0.003,
        wet: 0.2,
      });
    },

    // 单枚星火币入袋清脆叮当声
    coinCollect(pitchShift = 1) {
      const mul = clamp(Number(pitchShift) || 1, 0.75, 1.5);
      celestaNote(1318.51 * mul, { dur: 0.24, gain: 0.052, when: 0, wet: 0.56, pan: -0.1 });
      celestaNote(1760.0 * mul, { dur: 0.36, gain: 0.058, when: 0.048, wet: 0.64, pan: 0.14 });
      tone({ freq: 2637.02 * mul, dur: 0.16, type: 'sine', gain: 0.022, when: 0.052, attack: 0.003, wet: 0.6 });
    },

    // 一串金色星火币飞入顶栏钱袋
    coinBurst(count = 5) {
      const n = clamp(Math.floor(Number(count) || 5), 1, 14);
      const steps = Math.min(8, n);
      for (let i = 0; i < steps; i++) {
        const w = i * 0.046;
        const ratio = 1 + i * 0.035;
        const p = -0.28 + (i / Math.max(1, steps - 1)) * 0.56;
        celestaNote(1318.51 * ratio, { dur: 0.22, gain: 0.042, when: w, wet: 0.56, pan: p });
        tone({ freq: 1975.53 * ratio, dur: 0.18, type: 'sine', gain: 0.024, when: w + 0.028, attack: 0.003, wet: 0.62, pan: -p * 0.6 });
      }
    },

    // 闯关成功开宝箱凯旋庆典和弦
    rewardVictory(stars = 3) {
      const s = clamp(Math.floor(Number(stars) || 3), 1, 3);
      tone({ freq: 146.83, end: 65.41, dur: 0.2, type: 'sine', gain: 0.14, attack: 0.005, wet: 0.2 });
      const arp = s >= 3
        ? [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.51, 1567.98]
        : [523.25, 659.25, 783.99, 1046.5, 1318.51];
      harpGlissando(arp, { spacing: 0.042, gain: 0.046, when: 0.04, wet: 0.72 });
      warmPad([261.63, 329.63, 392.0, 493.88], { dur: 1.45, gain: 0.032, when: 0.18, cutoff: 1580, wet: 0.78 });
      brassVoice([261.63, 392.0, 523.25], { dur: 1.15, gain: 0.032, when: 0.22, wet: 0.64 });
      [1046.5, 1318.51, 1567.98].slice(0, s).forEach((f, idx) => {
        celestaNote(f, { dur: 0.88, gain: 0.056, when: 0.34 + idx * 0.08, wet: 0.8, pan: (idx - 1) * 0.24 });
      });
    },

    rewardFanfare(stars = 3) {
      api.rewardVictory(stars);
    },

    // 领航员晋升新头衔庆典号角
    levelUpFanfare() {
      const notes = [523.25, 659.25, 783.99, 1046.5, 1174.66, 1567.98];
      notes.forEach((f, idx) => {
        const w = idx * 0.068;
        harpPluck(f * 0.5, { dur: 0.68, gain: 0.042, when: w, wet: 0.7, pan: (idx - 2.5) * 0.16 });
        celestaNote(f, { dur: 0.78, gain: 0.054, when: w + 0.015, wet: 0.8, pan: (2.5 - idx) * 0.14 });
      });
      brassVoice([261.63, 329.63, 392.0, 587.33], { dur: 1.35, gain: 0.036, when: 0.28, wet: 0.68 });
    },
  };

  return api;
}
