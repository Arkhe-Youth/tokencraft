import { ALL_ORGAN_IDS, CHAPTERS, DESTINATIONS, SLOT_IDS } from './data.js';
import { getChapterPack } from './i18n.js';

export const TIERS = ['t1', 't2', 't3'];
export const ISLANDS = DESTINATIONS.slice(0, 6).map(({ themeId }, index) => ({
  id: themeId, index, organId: ALL_ORGAN_IDS[index], themeId,
}));

export function mulberry32(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = Math.imul(state ^ (state >>> 15), state | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

export function createHistoryStore() {
  const entries = [];
  return {
    push(entry) {
      return entries.push(entry);
    },
    list() {
      return entries.slice();
    },
    rewind(index) {
      if (!Number.isInteger(index) || index < 0 || index >= entries.length) return undefined;
      entries.length = index + 1;
      return entries[index];
    },
    clear() {
      entries.length = 0;
    },
  };
}

export function dot(a, b) {
  return a.reduce((sum, value, i) => sum + value * b[i], 0);
}

export function softmax(logits, temperature = 1) {
  const max = Math.max(...logits);
  const weights = logits.map(value => Math.exp((value - max) / temperature));
  const total = weights.reduce((sum, value) => sum + value, 0);
  return weights.map(value => value / total);
}

export function entropy(probs) {
  return -probs.reduce((sum, value) => sum + (value > 0 ? value * Math.log(value) : 0), 0);
}

// Semantic axes: hearth, orchard, device, sky, ocean, mechanics, food, action.
const semanticGroups = [
  [[1.14, 0, 0, 0, 0, 0.6, 0, 0], '城堡 词灵号 castle tokencraft hearth 炉膛'],
  [[1.25, 0, 0, 0, 0, 0, 0.15, 0.4], '饿 hungry is_hungry 缺燃料'],
  [[0.10, 0, 0, 0, 0, 0, 0, 0.1], '了 now'],
  [[0.43, 0, 0, 0, 0, 0.1, 0, 0], '它 it'],
  [[0.48, 0, 0, 0, 0, 0, 0, 0.5], '想 wants'],
  [[1.06, 0, 0, 0, 0, 0, 0.16, 0.4], '吃 to_eat eat'],
  [[1.68, 0, 0, 0, 0, 0.1, 0, 0], '星火 sparks 火 燃料 fuel'],
  [[0, 0.48, 0, 0, 0, 0, 0.2, 0.3], '咬一口 bite'],
  [[0, 1.45, 0.04, 0, 0, 0, 0.1, 0], '红苹果 red_apple'],
  [[0, 1.4, 0, 0, 0, 0, 0.05, 0], '很甜 so_sweet sweet 甜'],
  [[0, 0, 1.05, 0, 0, 0, 0, 0.25], '拿起 pick_up'],
  [[0, 0.28, 0.85, 0, 0, 0, 0, 0.16], '苹果 apple'],
  [[0, 0, 1.6, 0, 0, 0, 0, 0.12], '新 new'],
  [[0, 0, 1.68, 0, 0, 0, 0, 0], '手机 phone laptop 电脑 电子设备'],
  [[0, 1.68, 0, 0, 0, 0, 0.15, 0], '果汁 juice 水果 fruit fruit_juice'],
  [[0, 0, 0, 0.8, 0, 0.2, 0, 0], '宇航员 astronaut'],
  [[0, 0, 0, 0.4, 0, 0.2, 0, 0.48], '登上 lands_on'],
  [[0, 0, 0, 1.25, 0, 0, 0, 0], '月球 the_moon moon 月亮 太空 space'],
  [[0, 0, 0, 0.85, 0, 0, 0, 0.5], '抬头 looks_up'],
  [[0, 0, 0, 0.31, 0, 0, 0, 0.38], '看见 望见 at_the'],
  [[0, 0, 0, 0.92, 0.52, 0, 0, 0], '蓝色 blue'],
  [[0, 0, 0, 1.48, 0.46, 0, 0, 0], '地球 earth'],
  [[0, 0, 0, 0, 1.24, 0, 0, 0], '海洋 ocean 鲸鱼 whale 水 water 泄漏 leak 漏水'],
  [[0, 0, 0.14, 0, 0, 1.1, 0, 0], '齿轮 gear 故障 fault 洗衣机 washer'],
  [[0, 0, 0, 0, 0, 0, 1.1, 0], '披萨 pizza'],
];
const vocabulary = new Map(semanticGroups.flatMap(([vec, words]) =>
  words.split(' ').map(word => [word.replaceAll('_', ' '), vec])));
const hanWords = Array.from(vocabulary.keys())
  .filter(word => /^\p{Script=Han}+$/u.test(word) && word.length > 1)
  .sort((a, b) => b.length - a.length);
const tokenPattern = new RegExp([
  ...hanWords, '\\p{Script=Han}', '[\\p{Script=Latin}]+(?:[\'’][\\p{Script=Latin}]+)*',
  '\\p{N}+(?:\\.\\p{N}+)?', '\\S',
].join('|'), 'gu');

function tokenHash(text) {
  let hash = 2166136261;
  for (const char of text) hash = Math.imul(hash ^ char.codePointAt(0), 16777619);
  return hash >>> 0;
}

function embedToken(text) {
  const key = text.normalize('NFKC').toLowerCase();
  const hash = tokenHash(key);
  const kind = /^\p{Script=Han}/u.test(text) ? 'zh'
    : /^\p{Script=Latin}/u.test(text) ? 'en'
    : /^\p{N}/u.test(text) ? 'num' : 'sym';
  const random = mulberry32(hash);
  const known = vocabulary.get(key);
  const spread = kind === 'sym' ? 0.03 : 0.16;
  return {
    text, id: '#' + hash.toString(16).padStart(8, '0'), kind,
    vec: known ? known.slice() : Array.from({ length: 8 }, () => (random() - 0.5) * spread),
  };
}

export function tokenizeText(rawText) {
  return (String(rawText ?? '').match(tokenPattern) || []).map(embedToken);
}

const ringIds = ['gear', 'mud', 'spark'];
const outputWeights = [
  [[0.12, 0, 0.35, 0, 0, 1.18, 0, 0], [0, 0.55, 0, 0, 0.75, 0, 0.48, 0], [1.73, 0, 0, 0, 0, 0, 0, 0]],
  [[0, 0.34, 0, 0, 0, 0.34, 0.46, 0], [0, 1.68, 0, 0, 0, 0, 0.26, 0], [0, 0, 1.25, 0, 0, 0, 0, 0]],
  [[0, 0.25, 0, 0, 0, 0.08, 1.16, 0], [0, 0, 0, 0.09, 1.3, 0, 0, 0], [0, 0, 0, 1.7, 0.37, 0, 0, 0]],
];
const ropeRates = [0.39, 0.21, 0.09, 0.035];

function rotatePairs(vector, position) {
  const out = [];
  for (let pair = 0; pair < ropeRates.length; pair++) {
    const angle = position * ropeRates[pair];
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const left = vector[pair * 2];
    const right = vector[pair * 2 + 1];
    out.push(left * cos - right * sin, left * sin + right * cos);
  }
  return out;
}

function predictNucleus(probs, topP) {
  const ordered = probs.map((prob, i) => ({ prob, i })).sort((a, b) => b.prob - a.prob);
  let mass = 0;
  const kept = new Set();
  for (const { prob, i } of ordered) {
    kept.add(i);
    mass += prob;
    if (mass >= topP) break;
  }
  return probs.map((prob, i) => kept.has(i) ? prob / mass : 0);
}

function bounded(value, min, max, fallback) {
  return Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
}

const island1Snippet = `import torch
torch.manual_seed(42)  # Toy head: 6 positions, 8 features
x = torch.randn(6, 8)
q, k, v = (x @ torch.randn(8, 24) / 8**0.5).chunk(3, -1)
angles = torch.arange(6)[:, None] * torch.tensor([.39, .21, .09, .035])
def rope(t):
    pairs = torch.view_as_complex(t.reshape(6, 4, 2))
    return torch.view_as_real(pairs * torch.exp(1j * angles)).flatten(1)
scores = rope(q) @ rope(k).T / 8**0.5
a = scores.masked_fill(torch.ones(6, 6).triu(1).bool(), -torch.inf).softmax(-1)
h = x + a @ v
z = h[-1] @ torch.randn(8, 3)
p, ids = (z / 0.7).softmax(-1).sort(descending=True)
kept = p * (p.cumsum(0) - p < 0.9)
print(ids[torch.multinomial(kept / kept.sum(), 1)])`;

export function computeIsland1Causal({
  actIdx = 0, customSentence = '', selectedSlots = [], slotWeights = null, layerIdx = 0,
  posScrambled = false, causalMask = true, residualOn = true, temperature = 0.7,
  topP = 0.95, lang = 'zh-CN',
} = {}) {
  actIdx = Math.floor(bounded(actIdx, 0, 2, 0));
  const custom = tokenizeText(String(customSentence ?? '').trim().slice(0, 48));
  const chapter = getChapterPack(lang, actIdx);
  const tokens = custom.length ? custom : SLOT_IDS.map(slotId => {
    const { char, sign } = chapter.tokens[slotId];
    return { ...embedToken(char), slotId, char, sign, tokenId: CHAPTERS[actIdx].tokenIds[slotId] };
  });
  const slotStart = Math.max(0, tokens.length - SLOT_IDS.length);
  const chosen = new Set((Array.isArray(selectedSlots) ? selectedSlots : [])
    .map(slot => Number.isInteger(slot) ? SLOT_IDS[slot] : slot)
    .filter(slot => SLOT_IDS.indexOf(slot) >= 0 && SLOT_IDS.indexOf(slot) < tokens.length - slotStart));
  const useVisibleClues = custom.length > 0 && chosen.size === 0;
  const active = tokens.map((_, i) => i >= slotStart && (useVisibleClues || chosen.has(SLOT_IDS[i - slotStart])));
  const sceneStrengths = custom.filter((_, i) => active[i]).reduce((totals, { vec }) => [
    totals[0] + Math.max(0, vec[0]),
    totals[1] + Math.max(0, vec[1], vec[2]),
    totals[2] + Math.max(0, vec[3]),
  ], [0, 0, 0]);
  const strongest = Math.max(...sceneStrengths);
  const scene = strongest >= 0.25 ? sceneStrengths.indexOf(strongest) : actIdx;
  const ringsPack = getChapterPack(lang, scene).rings;
  const predictionIndex = tokens.length;
  const futureIndex = predictionIndex + 1;
  const x = [
    ...tokens.map(token => token.vec),
    [0.03, 0.02, 0, 0.03, 0.04, 0.14, 0.02, 0.14],
    outputWeights[scene][2].map(value => value * 2.2),
  ];
  const depth = Math.floor(bounded(layerIdx, 0, 2, 0));
  const n = x.length;
  const positions = x.map((_, i) => posScrambled ? 0 : i);
  const q = x.map((v, i) => rotatePairs([
    2.28 + 0.22 * v[0], 0.27 * v[1], 0.95 + 0.25 * v[2], 0.18 * v[3],
    v[4], v[5], v[6], v[7],
  ], positions[i]));
  const k = x.map((v, i) => {
    // The readout token queries the text with a weak key of its own.
    const keyScale = i === predictionIndex ? 0.24 : 1;
    const key = [
      2.27 + 0.48 * Math.hypot(...v), 0.22 * v[1], 1.12 + 0.32 * v[2], 0.18 * v[3],
      v[4], v[5], v[6], v[7],
    ];
    return rotatePairs(key.map(value => value * keyScale), positions[i]);
  });
  const attentionMatrix = q.map((query, i) => softmax(k.map((key, j) => {
    if ((causalMask && j > i) || (j !== i && j < predictionIndex && !active[j])) return -Infinity;
    const slot = SLOT_IDS[j - slotStart];
    const weight = j < predictionIndex && slot ? slotWeights?.[slot] ?? slotWeights?.[j - slotStart] : null;
    const prior = bounded(weight, 0.0001, 100, 1);
    return dot(query, key) / Math.sqrt(8) + Math.log(prior);
  })));
  const hidden = x.map((input, i) => {
    let row = input.map((value, dimension) => {
      const mix = attentionMatrix[i].reduce((sum, weight, j) => sum + weight * x[j][dimension], 0);
      return residualOn ? value + mix : 0.55 * mix;
    });
    for (let layer = 0; layer <= depth; layer++) {
      row = row.map((value, dim) => {
        const update = (0.32 + dim * 0.008) * Math.tanh(0.9 * value);
        return residualOn ? value + update : update;
      });
    }
    return row;
  });
  const residualVec = hidden[predictionIndex];
  const logits = outputWeights[scene].map(weight => dot(residualVec, weight));
  const rawProbs = softmax(logits, bounded(temperature, 0.1, 1.8, 0.7));
  const probs = predictNucleus(rawProbs, bounded(topP, 0.01, 1, 0.95));
  const rings = ringIds.map((id, i) => ({
    id, char: ringsPack[id].char, logit: logits[i], prob: probs[i], pct: Math.round(probs[i] * 100),
    softmaxProb: rawProbs[i], isTarget: id === 'spark',
  }));
  const targetRingId = 'spark';
  const top = rings.reduce((best, ring) => ring.prob > best.prob ? ring : best);
  const topRingId = top.id;
  const isTargetTop = topRingId === targetRingId;
  const clueRow = attentionMatrix[predictionIndex];
  const clueMass = clueRow.slice(0, predictionIndex).reduce((sum, w) => sum + w, 0);
  const clueWeightsMap = Object.fromEntries(SLOT_IDS.map((slot, i) => {
    const position = slotStart + i;
    return [slot, position < predictionIndex && clueMass > 0 ? clueRow[position] / clueMass : 0];
  }));
  const budgetUsed = useVisibleClues ? tokens.length - slotStart : chosen.size;
  const budgetMax = SLOT_IDS.length;
  const chapterMeta = CHAPTERS[actIdx] || CHAPTERS[0];
  const hasFillerSelected = !custom.length && (chapterMeta.fillerIds || []).some(fid => chosen.has(fid));
  const threeStarBudget = !custom.length
    ? Math.max(2, (chapterMeta.minStarSlots || []).length)
    : 2;
  const stars = isTargetTop && budgetUsed > 0
    ? (budgetUsed <= threeStarBudget && !hasFillerSelected ? 3 : budgetUsed <= 4 ? 2 : 1)
    : 0;
  const english = lang === 'en';
  let causalExplain = english
    ? `Attention weights determine how much each value contributes to the residual stream. The readout ranks ${top.char} first.`
    : `自注意力按权重汇总各词的 V，写入残差流。读出层给「${top.char}」的分数最高。`;
  if (!residualOn) {
    causalExplain = english
      ? `With the skip path off, each layer replaces its input. Compare the signal norm and the lead for ${top.char}.`
      : `关掉残差连接，每层的输出都会替换原信号。对比开关前后的向量长度和「${top.char}」的领先幅度。`;
  } else if (scene === 1 && topRingId === 'mud') {
    causalExplain = english
      ? 'Attention adds fruit features to the residual stream. The readout now scores Juice above Phone.'
      : '自注意力把水果特征写入残差流，读出层给「果汁」的分数超过了「手机」。';
  } else if (scene === 1 && isTargetTop && causalMask) {
    causalExplain = english
      ? 'Device features in the residual stream give Phone a higher score than Juice. Compare the weights on New and Red Apple.'
      : '残差流中的设备特征让「手机」得分超过「果汁」。对照「新」与「红苹果」各占多少权重。';
  }
  if (!causalMask) causalExplain += english
    ? ' With the mask off, the prediction can use the answer to its right.'
    : ' 关掉因果遮罩，右侧的答案也参与了预测。';
  if (useVisibleClues) causalExplain += english
    ? ' The custom sentence starts with its visible clues enabled.' : ' 自定义句子默认启用当前可见的线索。';
  const matrixLabels = [
    ...tokens.map(token => token.text), '?', english ? `Future: ${rings[2].char}` : `未来：${rings[2].char}`,
  ];
  return {
    tokens, attentionMatrix, clueWeightsMap, residualVec, residualNorm: Math.hypot(...residualVec),
    ringLogits: Object.fromEntries(rings.map(({ id, logit }) => [id, logit])),
    rings, topRingId, targetRingId, isTargetTop, budgetUsed, budgetMax, stars,
    savingsPct: Math.round(100 * (budgetMax - budgetUsed) / budgetMax), causalExplain,
    dlInspector: {
      tensorShape: `Q, K, V: [${n}, 8] · A: [${n}, ${n}] · z: [3]`,
      formula: `A = softmax(${posScrambled ? 'Q K^T' : 'RoPE(Q) RoPE(K)^T'} / sqrt(8) + mask + log(w)); h = ${residualOn ? 'x + A V' : '0.55 A V'}; p = Top-p(softmax(z / T))`,
      loss: -Math.log(rawProbs[2]), entropy: entropy(rawProbs), matrixLabels,
      matrixCorner: 'Q \\ K', matrixRows: attentionMatrix, codeSnippet: island1Snippet,
    },
  };
}
