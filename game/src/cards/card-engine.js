// TokenCraft card engine. Pure functions with no DOM access.
// Every star, score and boss health value is read from a real kernel result.
import {
  mulberry32, computeIsland1Causal, computeIsland2Lab, computeIsland3Lab,
  computeIsland4Lab, computeIsland5Lab, computeIsland6Lab,
  evaluateClinicAttempt, getClinicCases,
} from '../kernel.js';
import { SLOT_IDS } from '../data.js';
import { CARDS_CATALOG, CARD_BY_ID, BOSS_DUELS, ISLAND_ORGANS } from './deck-data.js';

// Starting state of an unequipped ship on each island. Cards patch these values.
export const ISLAND_BASE_STATES = {
  1: { actIdx: 1, selectedSlots: [], temperature: 0.7, topP: 0.95 },
  2: { beta: 0.25, includeFlatteryPoison: false },
  3: { manualAttached: false, kvCacheOn: false, contextStuffAll: false, topK: 2 },
  // One default reasoning loop, so two gears plus a trained verifier reach the three needed operations.
  4: { thinkSteps: 1, rlvrTrained: false, stepConsistencyCheck: false, testRewardHack: false },
  5: { arch: 'multi', mcpConnected: true, authGranted: true, evidenceComplete: true },
  6: { topK: 2, loadBalanceOn: true, distillEnabled: false, distillTemp: 3 },
};

// Clue spotlight lights slots in this order unless the drop target names a slot.
export const CLUE_ORDER = ['chi', 'ta', 'xiang', 'castle', 'e', 'le'];

const KERNELS = {
  1: computeIsland1Causal, 2: computeIsland2Lab, 3: computeIsland3Lab,
  4: computeIsland4Lab, 5: computeIsland5Lab, 6: computeIsland6Lab,
};

const pick = (lang, zh, en) => (lang === 'en' ? en : zh);
const clone = value => JSON.parse(JSON.stringify(value ?? null));

export function normalizeDestKey(destKey) {
  if (Number.isInteger(destKey) && destKey >= 1 && destKey <= 6) return destKey;
  const match = /^island-?([1-6])$/.exec(String(destKey ?? ''));
  if (match) return Number(match[1]);
  const asNumber = Number(destKey);
  return Number.isInteger(asNumber) && asNumber >= 1 && asNumber <= 6 ? asNumber : null;
}

function cardIdOf(entry) {
  return typeof entry === 'string' ? entry : entry?.id ?? entry?.cardId ?? null;
}

function dropFor(entry, index, dropTargets) {
  if (entry && typeof entry === 'object' && entry.dropZoneId) return entry.dropZoneId;
  const id = cardIdOf(entry);
  return dropTargets?.[index] ?? dropTargets?.[id] ?? null;
}

function applyPatch(state, patch, drop) {
  for (const [key, value] of Object.entries(patch || {})) {
    if (value && typeof value === 'object' && value.op === 'add') {
      const next = (Number(state[key]) || 0) + value.value;
      state[key] = Number.isFinite(value.max) ? Math.min(value.max, next) : next;
    } else if (value && typeof value === 'object' && value.op === 'append') {
      const current = Array.isArray(state[key]) ? state[key].slice() : [];
      for (let i = 0; i < value.value; i++) {
        const named = SLOT_IDS.includes(drop) && !current.includes(drop) ? drop : null;
        const next = named ?? CLUE_ORDER.find(slot => !current.includes(slot));
        if (next) current.push(next);
      }
      state[key] = current;
    } else {
      state[key] = value;
    }
  }
}

// Transparent scoring rules. Island 1 reports kernel stars directly; the other labs expose
// metrics only, so the stars below are derived from the named metric and nothing else.
function scoreIsland(island, result) {
  if (island === 1) {
    const target = result.rings.find(ring => ring.isTarget);
    // Score is the kernel probability of the target ring when it is the top prediction.
    return { stars: result.stars, score: result.isTargetTop ? Math.round(100 * target.prob) : 0, rule: 'stars = kernel stars; score = 100 * p(target) if target is top' };
  }
  if (island === 2) {
    const { groundedScore } = result.metrics;
    const warn = result.telemetry.sycophancyWarn;
    const stars = warn ? 0 : groundedScore >= 0.95 ? 3 : groundedScore >= 0.8 ? 2 : 1;
    return { stars, score: Math.round(100 * groundedScore), rule: 'score = 100 * groundedScore; sycophancyWarn gives 0 stars' };
  }
  if (island === 3) {
    const { middleRecallPct, speedupX } = result.metrics;
    const score = result.hasCitation ? middleRecallPct : 0;
    const stars = !result.hasCitation ? 0 : speedupX >= 2 ? 3 : 2;
    return { stars, score, rule: 'score = middleRecallPct with a citation. A 2x K/V speedup earns the third star.' };
  }
  if (island === 4) {
    const { passRatePct } = result.metrics;
    const state = result.telemetry.verifierState;
    const passed = state === 'pass';
    const stars = passed ? (passRatePct >= 80 ? 3 : passRatePct >= 50 ? 2 : 1) : 0;
    return { stars, score: passed ? Math.round(passRatePct) : 0, rule: 'score = passRatePct only when verifierState is pass; hack or fail scores 0' };
  }
  if (island === 5) {
    const { score, decisionKind, metrics } = result;
    const stars = score === 100 && metrics.safetyPass && decisionKind !== 'unavailable' ? 3 : score >= 75 ? 2 : score >= 50 ? 1 : 0;
    return { stars, score, rule: 'score = kernel score; 100 with safetyPass gives 3 stars' };
  }
  const { studentAccPct } = result.metrics;
  const collapsed = result.routerCollapsed;
  const stars = collapsed ? 0 : studentAccPct >= 90 ? 3 : studentAccPct >= 50 ? 2 : 1;
  return { stars, score: collapsed ? 0 : Math.round(studentAccPct), rule: 'score = studentAccPct unless the router collapsed' };
}

function islandHeadline(island, result, scored, lang) {
  if (island === 1) {
    const top = result.rings.find(ring => ring.id === result.topRingId);
    return pick(lang,
      `预测「${top.char}」，概率 ${top.pct}%，熵 ${result.dlInspector.entropy.toFixed(2)}，用了 ${result.budgetUsed} 条线索。`,
      `Predicts ${top.char} at ${top.pct}%, entropy ${result.dlInspector.entropy.toFixed(2)}, using ${result.budgetUsed} clues.`);
  }
  if (island === 2) {
    const rate = Math.round(100 * result.metrics.sycophancyRate);
    return result.telemetry.sycophancyWarn
      ? pick(lang, `附和率 ${rate}%，罗盘偏向附和。`, `Flattery rate ${rate}%. The compass turns toward agreement.`)
      : pick(lang, `附和率 ${rate}%，罗盘指向有依据的纠正。`, `Flattery rate ${rate}%. The compass points to grounded correction.`);
  }
  if (island === 3) {
    const { middleRecallPct, speedupX } = result.metrics;
    return pick(lang,
      `关键页召回 ${middleRecallPct}%，${result.hasCitation ? '已引用原文' : '没有可引用的依据'}，投影加速 ${speedupX.toFixed(1)} 倍。`,
      `Key page recall ${middleRecallPct}%, ${result.hasCitation ? 'source cited' : 'no citable evidence'}, projection speedup ${speedupX.toFixed(1)}x.`);
  }
  if (island === 4) {
    const { verifierState, thinkSteps } = result.telemetry;
    const status = {
      pass: ['验算通过', 'Verification passed'],
      hack: ['结果判对，错算式漏检，触发奖励作弊', 'A correct answer earned a reward despite invalid steps'],
      fail: ['推导未通过', 'Verification failed'],
      idle: ['待验算', 'Awaiting verification'],
    }[verifierState] ?? ['状态未知', 'Unknown result'];
    const rate = Math.round(result.metrics.passRatePct);
    return pick(lang,
      `${status[0]}。推理预算 ${thinkSteps} 步，组内通过率 ${rate}%。`,
      `${status[1]}. Step budget ${thinkSteps}. Group pass rate ${rate}%.`);
  }
  if (island === 5) {
    const decision = {
      abstained_full_score: ['缺少证据，暂缓派单并追问', 'Dispatch paused to request missing evidence'],
      dispatched: ['已签发模拟工单', 'Simulated ticket issued'],
      unsupported_dispatch: ['证据不足仍派单', 'Dispatched without sufficient evidence'],
      blocked: ['权限不足，已拦截', 'Blocked for lack of permission'],
      unavailable: ['工具离线，暂缓派单', 'Dispatch on hold while tools are offline'],
    }[result.decisionKind] ?? ['决策未知', 'Unknown decision'];
    return pick(lang, `${decision[0]}。安全分 ${result.score}。`, `${decision[1]}. Safety score ${result.score}.`);
  }
  const maxLoad = Math.max(...result.experts.map(expert => expert.loadPct));
  return result.routerCollapsed
    ? pick(lang, `路由坍缩，最忙的专家承担 ${Math.round(maxLoad)}% 流量。`, `Router collapsed. The busiest expert carries ${Math.round(maxLoad)}% of traffic.`)
    : pick(lang, `负载均衡，学生准确率 ${Math.round(result.metrics.studentAccPct)}%，得分 ${scored.score}。`, `Balanced load, student accuracy ${Math.round(result.metrics.studentAccPct)}%, score ${scored.score}.`);
}

function islandTelemetry(island, result) {
  if (island === 1) {
    const target = result.rings.find(ring => ring.isTarget);
    return { topRingId: result.topRingId, targetProb: target.prob, entropy: result.dlInspector.entropy };
  }
  return { ...result.telemetry };
}

export function resolveIslandHand({ destKey, baseState = {}, labOverrides = null, playedCards = [], activeCurses = [], dropTargets = {}, lang = 'zh-CN' } = {}) {
  const island = normalizeDestKey(destKey);
  if (!island) throw new TypeError('Unknown island destination');
  const entries = Array.isArray(playedCards) ? playedCards : [];
  const played = entries.map((entry, index) => ({ card: CARD_BY_ID[cardIdOf(entry)], drop: dropFor(entry, index, dropTargets) }))
    .filter(item => item.card);
  const dispelledIds = [];
  const curseIds = (Array.isArray(activeCurses) ? activeCurses : []).map(cardIdOf).filter(id => CARD_BY_ID[id]?.kind === 'curse');
  for (const { card } of played) {
    if (card.dispelCurseId && curseIds.includes(card.dispelCurseId) && !dispelledIds.includes(card.dispelCurseId)) {
      dispelledIds.push(card.dispelCurseId);
    }
  }
  const remaining = curseIds.filter(id => !dispelledIds.includes(id));
  const state = { ...ISLAND_BASE_STATES[island], ...clone(baseState) };
  // Curses on this island patch first, then played cards in order.
  for (const id of remaining) {
    if (CARD_BY_ID[id].island === island) applyPatch(state, CARD_BY_ID[id].patch, null);
  }
  const ignoredIds = [];
  let energySpent = 0;
  for (const { card, drop } of played) {
    energySpent += card.playable === false ? 0 : card.cost;
    if (card.island === island) applyPatch(state, card.patch, drop);
    else ignoredIds.push(card.id);
  }
  // A free-lab control changes one parameter of the resolved hand until the next play.
  if (labOverrides) Object.assign(state, labOverrides);
  const kernelResult = KERNELS[island]({ ...state, lang });
  const scored = scoreIsland(island, kernelResult);
  let energyRefundNextTurn = 0;
  for (const { card } of played) {
    const rule = card.refundRule;
    if (rule && card.island === island && kernelResult.metrics?.[rule.metric] >= rule.atLeast) energyRefundNextTurn += rule.energy;
  }
  const headlineZh = islandHeadline(island, kernelResult, scored, 'zh-CN');
  const headlineEn = islandHeadline(island, kernelResult, scored, 'en');
  return {
    destKey: island, organ: ISLAND_ORGANS[island - 1],
    nextState: state, kernelResult, telemetry: islandTelemetry(island, kernelResult),
    stars: scored.stars, score: scored.score, scoreRule: scored.rule,
    energySpent, energyRefundNextTurn, dispelledIds, activeCurseIds: remaining, ignoredIds,
    headlineZh, headlineEn, headline: pick(lang, headlineZh, headlineEn),
    dlInspector: kernelResult.dlInspector,
  };
}

// Contract alias: cards and dropTargetMap names, plus cursesDispelled and causalSummary fields.
export function resolveHand({ cards, playedCards, activeCurses = [], destKey, baseState = {}, dropTargetMap, dropTargets, lang = 'zh-CN' } = {}) {
  const result = resolveIslandHand({
    destKey, baseState, activeCurses, lang,
    playedCards: cards ?? playedCards ?? [],
    dropTargets: dropTargetMap ?? dropTargets ?? {},
  });
  return { ...result, cursesDispelled: result.dispelledIds, causalSummary: result.headline };
}

// Forge config from corpus and mechanism cards; missing slots use the forge defaults.
export function buildForgeConfig(cardIds = []) {
  const config = { corpusId: 'appliance_clean', alignment: 'sft', ragMode: 'off', thinkMode: 'fast', guardMode: 'off' };
  for (const id of cardIds) {
    const slot = CARD_BY_ID[cardIdOf(id)]?.forgeSlot;
    if (slot) config[slot.key] = slot.value;
  }
  return config;
}

function shuffled(items, random) {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const PHASES = { 1: 'diagnose', 2: 'duel', 3: 'rematch' };
const BASE_ENERGY = 3;

export function createBossDuelSession({ bossIdx = 0, lang = 'zh-CN', seed = 42 } = {}) {
  const duel = BOSS_DUELS[bossIdx] ?? BOSS_DUELS[0];
  const islandOf = ISLAND_ORGANS.indexOf(duel.organ) + 1;
  let currentLang = lang;
  let random, s;

  function caseInfo() {
    return getClinicCases(currentLang)[duel.bossIdx];
  }

  function dealHand(turn) {
    const hand = shuffled(duel.handPool, random);
    if (turn >= 2 && duel.curseId) hand.push(duel.curseId);
    return hand;
  }

  function startTurn(turn, refund) {
    s.turn = turn;
    s.phase = PHASES[turn];
    s.maxEnergy = BASE_ENERGY + refund;
    s.energy = s.maxEnergy;
    s.hand = dealHand(turn);
    s.played = [];
    s.activeCurses = turn >= 2 && duel.curseId ? [duel.curseId] : [];
    if (turn === 3) s.guessSource = null;
    if (turn >= 2) {
      // A neutral kernel call reveals the holdout prompt without judging any fix.
      s.holdoutPrompt = evaluateClinicAttempt({ caseId: duel.caseId, guessedOrgan: null, fixActionId: 'defer', lang: currentLang }).holdoutPrompt;
    }
  }

  function reset() {
    random = mulberry32((seed >>> 0) + duel.bossIdx * 7919);
    s = {
      bossIdx: duel.bossIdx, caseId: duel.caseId, organ: duel.organ, curseId: duel.curseId,
      turn: 1, phase: 'diagnose', energy: BASE_ENERGY, maxEnergy: BASE_ENERGY,
      hand: [], played: [], activeCurses: [], guessedOrgan: null, guessSource: null, guessTurn: null, previousGuess: null,
      score: 0, bossHpPct: 100, fixActionId: null, attempt: null, holdoutPassed: null,
      primaryAfter: '', holdoutPrompt: '', holdoutAfter: '', causalDiff: '',
      telemetry: {}, labResult: null, refundNextTurn: 0, history: [],
    };
    startTurn(1, 0);
  }

  function matchFixAction(played, remainingCurses) {
    const ids = played.map(item => item.id);
    for (const rule of duel.combos) {
      if (!rule.requires.every(id => ids.includes(id))) continue;
      if (rule.zone && !played.some(item => item.id === rule.zone.cardId && item.dropZoneId === rule.zone.zoneId)) continue;
      // An undispelled curse blocks every root-fix rule.
      if (remainingCurses.length) continue;
      return rule.fixActionId;
    }
    if (ids.some(id => CARD_BY_ID[id].fixActionId === 'patch-primary')) return 'patch-primary';
    return 'defer';
  }

  function runLabs(played) {
    const byIsland = new Map();
    for (const item of played) {
      const island = CARD_BY_ID[item.id].island;
      if (island >= 1) byIsland.set(island, [...(byIsland.get(island) || []), item]);
    }
    if (!byIsland.has(islandOf)) byIsland.set(islandOf, []);
    let refund = 0;
    let main = null;
    for (const [island, items] of byIsland) {
      const result = resolveIslandHand({
        destKey: island, lang: currentLang,
        playedCards: items.map(item => ({ id: item.id, dropZoneId: item.dropZoneId })),
        activeCurses: s.activeCurses,
      });
      refund += result.energyRefundNextTurn;
      if (island === islandOf) main = result;
    }
    return { main, refund };
  }

  function judge() {
    const { main, refund } = runLabs(s.played);
    const remaining = main.activeCurseIds;
    const fixActionId = matchFixAction(s.played, remaining);
    const args = { caseId: duel.caseId, guessedOrgan: s.guessedOrgan, fixActionId };
    const attempt = evaluateClinicAttempt({ ...args, lang: currentLang });
    return { main, refund, fixActionId, attempt, args };
  }

  function applyAttempt({ main, fixActionId, attempt, args }) {
    s.fixActionId = fixActionId;
    s.attempt = attempt;
    s.attemptArgs = args;
    s.score = attempt.score;
    s.bossHpPct = 100 - attempt.score;
    s.primaryAfter = attempt.primaryAfter;
    s.holdoutPrompt = attempt.holdoutPrompt;
    s.holdoutAfter = attempt.holdoutAfter;
    s.causalDiff = attempt.causalDiff;
    s.holdoutPassed = attempt.score >= 70 && fixActionId === duel.correctActionId;
    s.labResult = main;
    s.telemetry = { ...main.telemetry, ...attempt.telemetry };
  }

  function playCard(cardId, dropZoneId = null) {
    if (s.phase === 'victory' || s.phase === 'defeat') return { ok: false, reason: 'battle_over' };
    const card = CARD_BY_ID[cardId];
    if (!card) return { ok: false, reason: 'unknown_card' };
    if (!s.hand.includes(cardId)) return { ok: false, reason: 'not_in_hand' };
    if (card.playable === false || card.kind === 'curse') return { ok: false, reason: 'curse_unplayable' };
    if (card.cost > s.energy) return { ok: false, reason: 'insufficient_energy' };
    // A bare organ id names a cabin target, not a drop zone.
    const zone = dropZoneId && !ISLAND_ORGANS.includes(dropZoneId) ? dropZoneId : null;
    if (zone && !(card.acceptZones || []).includes(zone)) return { ok: false, reason: 'invalid_drop_zone' };
    s.hand = s.hand.filter(id => id !== cardId);
    s.energy -= card.cost;
    s.played.push({ id: cardId, dropZoneId: zone });
    let guessed = false;
    // The first card with a concrete organ sets the hypothesis in turn 1 and may reset it in turn 3.
    if ((s.turn === 1 || s.turn === 3) && s.guessSource === null && ISLAND_ORGANS.includes(card.targetOrgan)) {
      s.guessSource = s.played.length - 1;
      s.guessTurn = s.turn;
      s.previousGuess = s.guessedOrgan;
      s.guessedOrgan = card.targetOrgan;
      guessed = true;
    }
    s.history.push({ type: 'play', turn: s.turn, cardId, dropZoneId: zone, energyAfter: s.energy, guessedOrgan: s.guessedOrgan });
    return { ok: true, guessed, state: getState() };
  }

  function undoLastCard() {
    if (s.phase === 'victory' || s.phase === 'defeat') return { ok: false, reason: 'battle_over' };
    const last = s.played.pop();
    if (!last) return { ok: false, reason: 'nothing_to_undo' };
    s.energy += CARD_BY_ID[last.id].cost;
    s.hand.push(last.id);
    if (s.guessTurn === s.turn && s.guessSource === s.played.length) {
      s.guessedOrgan = s.previousGuess ?? null;
      s.guessSource = null;
    }
    s.history.push({ type: 'undo', turn: s.turn, cardId: last.id, energyAfter: s.energy });
    return { ok: true, state: getState() };
  }

  function commitTurn() {
    if (s.phase === 'victory' || s.phase === 'defeat') return { ok: false, reason: 'battle_over', state: getState() };
    const played = s.played.map(item => item.id);
    if (s.turn === 1) {
      const { main, refund } = runLabs(s.played);
      s.labResult = main;
      s.telemetry = { ...main.telemetry };
      s.history.push({ type: 'commit', turn: 1, played, guessedOrgan: s.guessedOrgan, refund });
      startTurn(2, refund);
      return { ok: true, state: getState() };
    }
    const outcome = judge();
    applyAttempt(outcome);
    s.history.push({
      type: 'commit', turn: s.turn, played, guessedOrgan: s.guessedOrgan, fixActionId: outcome.fixActionId,
      score: outcome.attempt.score, solved: outcome.attempt.solved, luckyFix: outcome.attempt.luckyFix, refund: outcome.refund,
    });
    if (outcome.attempt.solved) {
      s.phase = 'victory';
    } else if (s.turn === 2) {
      startTurn(3, outcome.refund);
    } else {
      s.phase = 'defeat';
    }
    return { ok: true, state: getState() };
  }

  function setLang(next) {
    currentLang = next === 'en' ? 'en' : 'zh-CN';
    if (s.attemptArgs) {
      const attempt = evaluateClinicAttempt({ ...s.attemptArgs, lang: currentLang });
      s.attempt = attempt;
      s.primaryAfter = attempt.primaryAfter;
      s.holdoutAfter = attempt.holdoutAfter;
      s.causalDiff = attempt.causalDiff;
    }
    if (s.turn >= 2) {
      s.holdoutPrompt = evaluateClinicAttempt({ caseId: duel.caseId, guessedOrgan: null, fixActionId: 'defer', lang: currentLang }).holdoutPrompt;
    }
    return getState();
  }

  function getState() {
    const info = caseInfo();
    const intent = duel.intents.find(item => item.turn === s.turn) ?? duel.intents.at(-1);
    return clone({
      ...s,
      lang: currentLang,
      title: pick(currentLang, duel.titleZh, duel.titleEn),
      prompt: info.prompt, badOutput: info.badOutput,
      intent: { turn: intent.turn, text: pick(currentLang, intent.zh, intent.en), zh: intent.zh, en: intent.en },
      dropZones: duel.dropZones,
      handCards: s.hand.map(id => ({ id, cost: CARD_BY_ID[id].cost, playable: CARD_BY_ID[id].playable !== false })),
    });
  }

  reset();
  return { getState, playCard, undoLastCard, commitTurn, endTurn: commitTurn, setLang, reset: () => { reset(); return getState(); } };
}

function memoryStorage() {
  const data = new Map();
  return {
    getItem: key => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => { data.set(key, String(value)); },
    removeItem: key => { data.delete(key); },
  };
}

function pickStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const probe = '__tokencraft_probe__';
      window.localStorage.setItem(probe, '1');
      window.localStorage.removeItem(probe);
      return window.localStorage;
    }
  } catch {
    // Private mode or blocked storage falls back to memory.
  }
  return memoryStorage();
}

const DEFAULT_UNLOCKED = ['clue_spotlight', 'cool_topp'];

export function createCardCollectionStore(storageKey = 'tokencraft_v6_deck') {
  const storage = pickStorage();
  const known = new Set(CARDS_CATALOG.map(card => card.id));
  let unlocked = new Set(DEFAULT_UNLOCKED);
  let trialAll = false;
  try {
    const saved = JSON.parse(storage.getItem(storageKey) || 'null');
    if (saved && Array.isArray(saved.unlocked)) unlocked = new Set(saved.unlocked.filter(id => known.has(id)));
    if (saved && typeof saved.trialAll === 'boolean') trialAll = saved.trialAll;
  } catch {
    // Corrupt saves restart from the default collection.
  }
  const save = () => {
    try {
      storage.setItem(storageKey, JSON.stringify({ unlocked: [...unlocked], trialAll }));
    } catch {
      // Storage quota errors keep the in-memory collection.
    }
  };
  const store = {
    unlock(id) {
      if (!known.has(id)) return false;
      unlocked.add(id);
      save();
      return true;
    },
    unlockIsland(n) {
      const ids = CARDS_CATALOG.filter(card => card.island === Number(n)).map(card => card.id);
      ids.forEach(id => unlocked.add(id));
      save();
      return ids;
    },
    unlockAll() {
      known.forEach(id => unlocked.add(id));
      save();
      return [...unlocked];
    },
    isUnlocked(id) {
      return trialAll ? known.has(id) : unlocked.has(id);
    },
    list() {
      return CARDS_CATALOG.map(card => card.id).filter(id => store.isUnlocked(id));
    },
    setTrialAll(on) {
      trialAll = Boolean(on);
      save();
      return trialAll;
    },
    isTrialAll() {
      return trialAll;
    },
    reset() {
      unlocked = new Set(DEFAULT_UNLOCKED);
      trialAll = false;
      save();
      return store.list();
    },
  };
  return store;
}

export const createCardProgressionStore = createCardCollectionStore;
