// TokenCraft 1.01 - 12-Chapter Complete LLM Campaign Kernel
// State persistence, 6-beat chapter state machine, 12 real-math tactile mini-game engines (36 stages) & 12x3 Boss Duels.

import { softmax, dot, entropy } from '../kernel-core.js';
import {
  CAMPAIGN_VERSION,
  CAMPAIGN_BEATS,
  CAMPAIGN_CHAPTERS,
  ENGINE_META,
  DEFAULT_CHARACTER_ROSTER,
  DESTINATION_LABELS,
  getCampaignChapter,
  resolveEngineId,
  localizeText,
} from './campaign-data.js';

export {
  CAMPAIGN_VERSION,
  CAMPAIGN_BEATS,
  CAMPAIGN_CHAPTERS,
  ENGINE_META,
  DEFAULT_CHARACTER_ROSTER,
  DESTINATION_LABELS,
  getCampaignChapter,
  resolveEngineId,
  localizeText,
};

const bi = (zh, en) => ({ 'zh-CN': zh, en });

function clamp(v, lo, hi, fallback = lo) {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(lo, Math.min(hi, n));
}

function round2(v) {
  const n = Number(v);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
}

function cosineSim(a, b) {
  const na = Math.hypot(...a);
  const nb = Math.hypot(...b);
  if (na < 1e-8 || nb < 1e-8) return 0;
  return clamp(dot(a, b) / (na * nb), -1, 1, 0);
}

// ==================== 1. Persistent Campaign Store ====================
export function createCampaignStore(opts = {}) {
  const storageKey = opts.storageKey || 'tokencraft_campaign_v101';
  const listeners = new Set();
  const memoryFallback = new Map();

  function readStorage() {
    try {
      if (typeof localStorage !== 'undefined' && localStorage) {
        const raw = localStorage.getItem(storageKey);
        if (raw) return JSON.parse(raw);
      }
    } catch (_) {
      // Ignore private browsing / Node absence
    }
    return memoryFallback.get(storageKey) || null;
  }

  function writeStorage(data) {
    memoryFallback.set(storageKey, data);
    try {
      if (typeof localStorage !== 'undefined' && localStorage) {
        localStorage.setItem(storageKey, JSON.stringify(data));
      }
    } catch (_) {
      // Ignore quota errors
    }
  }

  function makeFreshState() {
    const chapters = {};
    CAMPAIGN_CHAPTERS.forEach((ch, index) => {
      chapters[ch.id] = {
        id: ch.id,
        unlocked: index === 0 || Boolean(opts.unlockAllByDefault),
        completed: false,
        bestStars: 0,
        stagesCleared: [false, false, false],
        bossCleared: false,
        attempts: 0,
        bestEfficiency: 0,
        lastReceipt: null,
      };
    });
    return {
      version: CAMPAIGN_VERSION,
      activeChapterId: 'ch01',
      totalCoinsEarned: 0,
      miniStudioUnlocked: false,
      chapters,
    };
  }

  let state = makeFreshState();
  const saved = readStorage();
  if (saved && typeof saved === 'object' && saved.chapters) {
    state.activeChapterId = getCampaignChapter(saved.activeChapterId).id;
    state.totalCoinsEarned = clamp(saved.totalCoinsEarned, 0, 999999, 0);
    state.miniStudioUnlocked = Boolean(saved.miniStudioUnlocked);
    for (const ch of CAMPAIGN_CHAPTERS) {
      const prev = saved.chapters[ch.id];
      if (prev && typeof prev === 'object') {
        state.chapters[ch.id] = {
          id: ch.id,
          unlocked: Boolean(prev.unlocked || ch.id === 'ch01'),
          completed: Boolean(prev.completed),
          bestStars: clamp(Math.floor(prev.bestStars), 0, 3, 0),
          stagesCleared: Array.isArray(prev.stagesCleared)
            ? [0, 1, 2].map(i => Boolean(prev.stagesCleared[i]))
            : [false, false, false],
          bossCleared: Boolean(prev.bossCleared),
          attempts: clamp(Math.floor(prev.attempts), 0, 99999, 0),
          bestEfficiency: round2(prev.bestEfficiency),
          lastReceipt: prev.lastReceipt || null,
        };
      }
    }
  }

  function emit() {
    writeStorage(state);
    for (const fn of listeners) {
      try { fn(getState()); } catch (_) { /* listener safety */ }
    }
  }

  function getState() {
    return JSON.parse(JSON.stringify(state));
  }

  function getChapterProgress(chapterId) {
    const ch = getCampaignChapter(chapterId);
    return JSON.parse(JSON.stringify(state.chapters[ch.id]));
  }

  function recordStageClear(chapterId, stageIndex, receipt = {}) {
    const ch = getCampaignChapter(chapterId);
    const entry = state.chapters[ch.id];
    entry.unlocked = true;
    const idx = clamp(Math.floor(stageIndex) - 1, 0, 2, 0);
    entry.stagesCleared[idx] = true;
    entry.lastReceipt = { ...(entry.lastReceipt || {}), [`stage${idx + 1}`]: receipt };
    const eff = clamp(receipt.efficiency, 0, 100, 80);
    if (eff > entry.bestEfficiency) entry.bestEfficiency = round2(eff);
    emit();
    return getChapterProgress(ch.id);
  }

  function recordBossClear(chapterId, settlement = {}) {
    const ch = getCampaignChapter(chapterId);
    const entry = state.chapters[ch.id];
    const firstClear = !entry.completed;
    entry.unlocked = true;
    entry.bossCleared = true;
    entry.completed = true;
    entry.attempts += 1;
    const stars = clamp(Math.floor(settlement.stars ?? 3), 1, 3, 3);
    if (stars > entry.bestStars) entry.bestStars = stars;
    const coins = firstClear
      ? clamp(Math.floor(settlement.coinsEarned ?? ch.rewards.coins), 10, 500, ch.rewards.coins)
      : Math.round(ch.rewards.coins * 0.25);
    state.totalCoinsEarned += coins;
    if (ch.rewards?.unlocksMiniStudio || ch.id === 'ch12') {
      state.miniStudioUnlocked = true;
    }
    const nextIdx = ch.number;
    if (nextIdx < CAMPAIGN_CHAPTERS.length) {
      const nextCh = CAMPAIGN_CHAPTERS[nextIdx];
      state.chapters[nextCh.id].unlocked = true;
    }
    emit();
    return { firstClear, coinsAwarded: coins, stars, miniStudioUnlocked: state.miniStudioUnlocked };
  }

  function setActiveChapter(chapterId) {
    const ch = getCampaignChapter(chapterId);
    state.activeChapterId = ch.id;
    state.chapters[ch.id].unlocked = true;
    emit();
    return ch.id;
  }

  function unlockChapter(chapterId) {
    const ch = getCampaignChapter(chapterId);
    state.chapters[ch.id].unlocked = true;
    emit();
  }

  function unlockAll() {
    for (const ch of CAMPAIGN_CHAPTERS) {
      state.chapters[ch.id].unlocked = true;
    }
    emit();
  }

  function reset() {
    state = makeFreshState();
    emit();
    return getState();
  }

  function getCompletionSummary() {
    let chaptersCleared = 0;
    let stagesCleared = 0;
    let totalStars = 0;
    for (const ch of CAMPAIGN_CHAPTERS) {
      const p = state.chapters[ch.id];
      if (p.completed) chaptersCleared += 1;
      stagesCleared += p.stagesCleared.filter(Boolean).length;
      totalStars += p.bestStars;
    }
    return {
      chaptersCleared,
      totalChapters: CAMPAIGN_CHAPTERS.length,
      stagesCleared,
      totalStages: CAMPAIGN_CHAPTERS.length * 3,
      encountersCleared: stagesCleared + chaptersCleared,
      totalEncounters: CAMPAIGN_CHAPTERS.length * 4,
      totalStars,
      maxStars: CAMPAIGN_CHAPTERS.length * 3,
      totalCoinsEarned: state.totalCoinsEarned,
      miniStudioUnlocked: state.miniStudioUnlocked,
    };
  }

  return {
    getState,
    getChapterProgress,
    recordStageClear,
    recordBossClear,
    setActiveChapter,
    unlockChapter,
    unlockAll,
    reset,
    getCompletionSummary,
    subscribe(fn) {
      if (typeof fn === 'function') listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}

// ==================== 2. Engine Stage State Initializers ====================
const MERGE_RULES = {
  '词+灵': '词灵',
  '词灵+号': '词灵号',
  '星+火': '星火',
  '缺+星火': '缺星火',
};

const SLICE_RULES = {
  '#4092[strawberry]': { parts: ['st', 'r', 'aw', 'be', 'r', 'r', 'y'], beads: 3, targetChar: 'r' },
  '#2108[pepper]': { parts: ['p', 'e', 'p', 'p', 'er'], beads: 3, targetChar: 'p' },
};

const SLING_VECTORS = {
  '星火': [0.95, 0.25, 0.08, 0.12],
  '国王': [0.78, 0.62, -0.05, 0.10],
  '苹果': [0.52, 0.52, 0.52, 0.10],
};

const SLING_TARGETS = {
  '燃料星塔': [0.94, 0.28, 0.10, 0.10],
  '王后星塔': [0.76, -0.58, 0.12, 0.14],
  '数码星塔': [0.18, 0.22, 0.94, 0.12],
};

const SLING_MAGNETS = [
  { id: 'minus_man', label: bi('-[男人] 磁环', '-[Man] Ring'), delta: [-0.02, -0.62, 0.04, 0.02] },
  { id: 'plus_woman', label: bi('+[女人] 磁环', '+[Woman] Ring'), delta: [0.00, -0.58, 0.13, 0.02] },
  { id: 'plus_device', label: bi('+[数码屏幕] 磁环', '+[Device] Ring'), delta: [-0.34, -0.30, 0.56, 0.02] },
];

const CANNON_CANDIDATES = [
  { id: 'earth', label: bi('地球', 'Earth'), logit: 2.35, isLava: false },
  { id: 'stars', label: bi('星河', 'Galaxy'), logit: 1.65, isLava: false },
  { id: 'ship', label: bi('飞船', 'Airship'), logit: 1.10, isLava: false },
  { id: 'whale', label: bi('云鲸', 'CloudWhale'), logit: 0.35, isLava: false },
  { id: 'pizza', label: bi('披萨火山', 'PizzaLava'), logit: -0.25, isLava: true },
];

function computeNucleusDistribution(temp, topP) {
  const raw = softmax(CANNON_CANDIDATES.map(c => c.logit), clamp(temp, 0.1, 2.2, 0.7));
  const ranked = raw.map((p, idx) => ({ p, idx })).sort((a, b) => b.p - a.p);
  let acc = 0;
  const kept = new Set();
  for (const item of ranked) {
    kept.add(item.idx);
    acc += item.p;
    if (acc >= clamp(topP, 0.15, 1.0, 0.9)) break;
  }
  const norm = acc > 0 ? acc : 1;
  const probs = raw.map((p, idx) => (kept.has(idx) ? round2(p / norm) : 0));
  return { raw, probs, keptCount: kept.size, lavaActive: kept.has(4) && raw[4] > 0.045 };
}

export function createInitialStageState(chapter, stageSpec) {
  const engineId = resolveEngineId(chapter.engineId);
  const p = stageSpec.params || {};
  const base = {
    engineId,
    stageIndex: stageSpec.stageIndex,
    kind: stageSpec.kind,
    status: 'playing',
    timeElapsed: 0,
    stepsTaken: 0,
    combo: 0,
    progress01: 0,
    feedback: localizeText(stageSpec.goalText, 'zh-CN'),
    feedbackEn: localizeText(stageSpec.goalText, 'en'),
    payoff: { efficiency: 0, resourceSaved: 0, accuracyPct: 0, stars: 0 },
    metrics: {},
  };

  if (engineId === 'E1_PRESS') {
    const tiles = (p.tiles || ['词', '灵', '号']).slice();
    return {
      ...base,
      tiles,
      cursor: 0,
      tool: p.mode === 'slice_audit' ? 'laser' : 'stamp',
      slotLimit: p.slotLimit || 5,
      laserCharges: p.laserCharges ?? 2,
      maxLaserCharges: p.laserCharges ?? 2,
      mergesDone: 0,
      targetMerges: p.targetMerges || 0,
      beadsCounted: 0,
      targetBeads: p.targetBeads || 0,
      beltProgress: 0,
      metrics: { slotsUsed: tiles.length, slotLimit: p.slotLimit || 5, beadsCounted: 0, laserLeft: p.laserCharges ?? 2 },
    };
  }

  if (engineId === 'E2_SLING') {
    const startVec = (SLING_VECTORS[p.orbLabel] || [0.8, 0.2, 0.1, 0.1]).slice();
    const targetVec = (SLING_TARGETS[p.targetLabel] || [0.94, 0.28, 0.1, 0.1]).slice();
    return {
      ...base,
      orbLabel: p.orbLabel || '星火',
      targetLabel: p.targetLabel || '燃料星塔',
      clue: p.clue || '',
      aimAngle: 0,
      targetAngle: p.targetAngle ?? 0.24,
      power: 0.85,
      activeMagnets: [false, false, false],
      magnetMode: p.magnetMode || 'none',
      magnetBudget: p.magnetBudget ?? 2,
      minCosine: p.minCosine ?? 0.88,
      baseVec: startVec,
      currentVec: startVec.slice(),
      targetVec,
      orbFlying: false,
      orbFlightT: 0,
      shotsFired: 0,
      cosineScore: round2(cosineSim(startVec, targetVec)),
      metrics: { cosinePct: Math.round(cosineSim(startVec, targetVec) * 100), magnetsUsed: 0, aimErrorDeg: 14 },
    };
  }

  if (engineId === 'E1_ROPE') {
    const currentPhases = (p.currentPhases || [0, 0, 0]).slice();
    const targetPhases = (p.targetPhases || [0, 30, 60]).slice();
    const leakCount = p.futureLeaks || 0;
    const gatesOpen = currentPhases.map((_, idx) => idx >= currentPhases.length - leakCount && leakCount > 0);
    return {
      ...base,
      carriages: (p.carriages || ['小船', '追赶', '鲸鱼']).slice(),
      cursor: 0,
      currentPhases,
      targetPhases,
      gatesOpen,
      leaksRemaining: gatesOpen.filter(Boolean).length,
      energyLeft: p.energyBudget || 6,
      maxEnergy: p.energyBudget || 6,
      scanWave01: 0,
      metrics: { phasesMatched: 0, totalCarriages: currentPhases.length, leaksRemaining: gatesOpen.filter(Boolean).length },
    };
  }

  if (engineId === 'E3_PRISM') {
    const activeHeads = p.activeHeads || 1;
    const headAngles = (p.startAngles || [2, 1, 0]).slice(0, activeHeads);
    const targetAngles = (p.targetAngles || [0, 3, 2]).slice(0, activeHeads);
    const needsDiffuser = Boolean(p.needsDiffuser);
    return {
      ...base,
      prisms: (p.prisms || ['词灵号', '饿', '了', '想吃']).slice(),
      activeHeads,
      selectedHead: 0,
      headAngles,
      targetAngles,
      needsDiffuser,
      diffuserOn: !needsDiffuser,
      beamHeat: needsDiffuser ? 0.96 : 0.42,
      basinFill01: 0.2,
      metrics: { headsAligned: 0, activeHeads, diffuserOn: !needsDiffuser, beamHeatPct: needsDiffuser ? 96 : 42 },
    };
  }

  if (engineId === 'E3_TOWER') {
    const floors = p.floors || 4;
    const frostCount = p.frostValves ?? 2;
    const valvesOpen = Array.from({ length: floors }, (_, i) => i >= frostCount);
    const normValue = p.normDrift ? p.normDrift : 1.0;
    return {
      ...base,
      floors,
      capsuleFloor: 0,
      valvesOpen,
      normValue,
      targetDrawer: p.targetDrawer || 0,
      openedDrawer: 0,
      factCue: p.factCue || '',
      steamLeft: p.steamBudget || 5,
      maxSteam: p.steamBudget || 5,
      signalNorm: valvesOpen.every(Boolean) ? 0.94 : 0.22,
      metrics: { openValves: valvesOpen.filter(Boolean).length, normValue: round2(normValue), signalNorm: 0.22, drawerHit: p.targetDrawer === 0 },
    };
  }

  if (engineId === 'E4_MINECART') {
    const poisonCount = p.poisonCount || 0;
    const ores = Array.from({ length: poisonCount }, (_, i) => ({ id: i, poisoned: true, scrubbed: false }));
    const splitChoice = p.startSplitChoice || p.computeSplitChoice || 2;
    return {
      ...base,
      ores,
      poisonRemaining: poisonCount,
      lr: 0.72,
      targetLrBand: p.targetLrBand || [0.15, 0.42],
      splitChoice,
      optimalSplit: p.computeSplitChoice || 2,
      cartProgress01: 0.15,
      trainLoss: 2.65,
      valLoss: 2.78,
      targetValLoss: p.targetValLoss || 1.08,
      metrics: { valLoss: 2.78, trainLoss: 2.65, lr: 0.72, poisonRemaining: poisonCount, splitChoice },
    };
  }

  if (engineId === 'E2_CANNON') {
    const temp = stageSpec.stageIndex === 1 ? 1.15 : (stageSpec.stageIndex === 2 ? 1.12 : 0.25);
    const topP = stageSpec.stageIndex === 2 ? 0.98 : (stageSpec.stageIndex === 3 ? 0.97 : 0.90);
    const dist = computeNucleusDistribution(temp, topP);
    return {
      ...base,
      temperature: temp,
      topP,
      targetTempRange: p.targetTempRange || [0.2, 0.5],
      targetTopPRange: p.targetTopPRange || [0.75, 0.92],
      vortexBelowT: p.vortexBelowT ?? 0.1,
      lavaAboveP: p.lavaAboveP ?? 0.95,
      relaySteps: p.relaySteps || 3,
      currentStep: 0,
      landedWords: [],
      islandProbs: dist.probs,
      lavaActive: dist.lavaActive,
      inVortex: temp < (p.vortexBelowT ?? 0.1),
      metrics: { temperature: round2(temp), topP: round2(topP), relayHits: 0, relayTarget: p.relaySteps || 3, entropy: round2(entropy(dist.raw)) },
    };
  }

  if (engineId === 'E5_SALVAGE') {
    return {
      ...base,
      mode: p.mode || 'airship_rag',
      cursor: 0,
      safeZones: (p.safeZones || [1, 3]).slice(),
      dangerZones: (p.dangerZones || [2]).slice(),
      cutsMade: [],
      targetCuts: p.targetCuts || 2,
      buoys: (p.buoys || ['B02', 'S15', 'V04', 'A12', 'R07', 'H08']).slice(),
      targets: (p.targets || [2, 4]).slice(),
      hooked: [],
      kvOn: Boolean(p.kvOn),
      needEnableKv: Boolean(p.needEnableKv),
      requiresAbstain: Boolean(p.requiresAbstain),
      abstained: false,
      vramPct: p.kvOn ? 38 : 14,
      speedupX: p.kvOn ? 2.6 : 1.0,
      recallPct: p.mode === 'chunk_blade' ? 50 : 25,
      metrics: { recallPct: 25, speedupX: p.kvOn ? 2.6 : 1.0, vramPct: p.kvOn ? 38 : 14, hookedCount: 0 },
    };
  }

  if (engineId === 'E4_BALANCE') {
    const startBeta = p.startBeta ?? 0.30;
    return {
      ...base,
      rawBlocksLeft: p.rawBlocks ?? 1,
      poisonScrollsLeft: p.poisonScrolls ?? 0,
      honestWeights: 1,
      beta: startBeta,
      betaBand: p.betaBand || [0.20, 0.48],
      targetGrounded: p.targetGrounded || 0.85,
      groundedScore: p.rawBlocks >= 3 ? 0.36 : 0.42,
      klPenalty: round2(0.18 / Math.max(0.04, startBeta)),
      metrics: { groundedPct: 42, beta: round2(startBeta), poisonLeft: p.poisonScrolls ?? 0, rawLeft: p.rawBlocks ?? 1 },
    };
  }

  if (engineId === 'E5_BRIDGE') {
    const piers = p.piers || 3;
    const slotted = Array(piers).fill(0);
    if (p.hasDeadBranch && Number.isInteger(p.startJammedPier)) {
      slotted[p.startJammedPier] = 99; // dead branch gear needing backtrack
    }
    if (p.hasFakeShortcut && Number.isInteger(p.fakeGearOnPier)) {
      slotted[p.fakeGearOnPier] = 88; // fake lucky-guess gear needing RLVR hammer
    }
    return {
      ...base,
      piers,
      cursor: 0,
      slotted,
      targetGears: (p.targetGears || [1, 2, 3]).slice(),
      jammedBranch: Boolean(p.hasDeadBranch),
      fakeGearPresent: Boolean(p.hasFakeShortcut),
      hammerVerified: !p.hasFakeShortcut,
      backtracksDone: 0,
      stepsLeft: p.stepBudget || 6,
      metrics: { gearsMatched: 0, piers, jammedBranch: Boolean(p.hasDeadBranch), fakeGearPresent: Boolean(p.hasFakeShortcut) },
    };
  }

  if (engineId === 'E6_AIRLOCK') {
    return {
      ...base,
      uvCursor: 0,
      hasTrojan: Boolean(p.hasTrojan),
      trojanPos: p.trojanPos ?? 1,
      trojanRevealed: !p.hasTrojan,
      trojanPlucked: !p.hasTrojan,
      schemaChoice: 0,
      targetSchemaChoice: p.targetSchemaChoice ?? 2,
      scopeChoice: p.hasTrojan ? 3 : 2, // 3 = over-privileged Admin by default during twist!
      targetScopeChoice: p.targetScopeChoice ?? 2,
      needsClarify: Boolean(p.needsClarify),
      clarified: false,
      metrics: { trojanClean: !p.hasTrojan, schemaMatched: false, scopeTier: p.hasTrojan ? 3 : 2, clarified: false },
    };
  }

  // E6_MOE_FORGE
  return {
    ...base,
    flipperLane: 1, // 0, 1, 2
    orbsRouted: 0,
    orbsTarget: p.orbsToRoute || 3,
    towerHeats: [0.58, 0.24, 0.22, 0.20],
    maxAllowedHeat: p.maxAllowedHeat || 0.80,
    visionPatchesNeeded: Boolean(p.visionPatchesNeeded),
    visionMerged: !p.visionPatchesNeeded,
    distillNeeded: Boolean(p.distillNeeded),
    distillActive: !p.distillNeeded,
    outlierSpikesLeft: p.outlierSpikes || 0,
    shieldsPlaced: 0,
    vramSavedPct: p.outlierSpikes ? 0 : 45,
    metrics: { orbsRouted: 0, maxHeatPct: 58, visionMerged: !p.visionPatchesNeeded, outliersLeft: p.outlierSpikes || 0, vramSavedPct: 0 },
  };
}

// ==================== 3. Chapter Session Factory ====================
export function createChapterSession(chapterId, opts = {}) {
  const chapter = getCampaignChapter(chapterId);
  const initialBeat = CAMPAIGN_BEATS.includes(opts.beat) ? opts.beat : 'mentor_intro';
  const startStageIdx = clamp(Math.floor(opts.stageIndex || 1), 1, 3, 1);

  const session = {
    chapterId: chapter.id,
    chapter,
    lang: opts.lang || 'zh-CN',
    tier: opts.tier || 't1',
    beat: initialBeat,
    dialogueCursor: 0,
    toyPoked: false,
    toyState: {
      poked: false,
      label: chapter.toy.label,
      statusText: chapter.toy.beforeState,
    },
    stageIndex: startStageIdx,
    stageState: createInitialStageState(chapter, chapter.stages[startStageIdx - 1]),
    liveReceipts: [null, null, null],
    bossState: {
      waveIndex: 1,
      bossHp: 3,
      maxBossHp: 3,
      playerShield: 3,
      waveCleared: [false, false, false],
      waveMistakes: [0, 0, 0],
      lastOutcome: null,
      status: 'fighting',
    },
    settlement: null,
    _bossRewardSettled: false,
  };

  return session;
}

export function pokeChapterToy(session) {
  if (!session || !session.chapter) return session;
  session.toyPoked = true;
  session.toyState = {
    poked: true,
    label: session.chapter.toy.label,
    statusText: session.chapter.toy.afterState,
  };
  return session;
}

export function startChapterStage(session, stageIndex = 1) {
  const idx = clamp(Math.floor(stageIndex), 1, 3, 1);
  session.beat = 'stage_play';
  session.stageIndex = idx;
  session.stageState = createInitialStageState(session.chapter, session.chapter.stages[idx - 1]);
  return session;
}

export function retryCurrentStage(session) {
  if (!session || !session.chapter) return session;
  const idx = clamp(Math.floor(session.stageIndex || 1), 1, 3, 1);
  session.beat = 'stage_play';
  session.stageIndex = idx;
  session.stageState = createInitialStageState(session.chapter, session.chapter.stages[idx - 1]);
  if (Array.isArray(session.liveReceipts)) {
    session.liveReceipts[idx - 1] = null;
  }
  return session;
}

export function jumpChapterToBoss(session) {
  session.beat = 'boss_duel';
  session._bossRewardSettled = false;
  session.bossState = {
    waveIndex: 1,
    bossHp: 3,
    maxBossHp: 3,
    playerShield: 3,
    waveCleared: [false, false, false],
    waveMistakes: [0, 0, 0],
    lastOutcome: null,
    status: 'fighting',
  };
  return session;
}

export function advanceChapterBeat(session) {
  if (!session) return session;
  if (session.beat === 'mentor_intro') {
    if (!session.toyPoked) pokeChapterToy(session);
    session.beat = 'companion_brief';
    session.dialogueCursor = 0;
  } else if (session.beat === 'companion_brief') {
    startChapterStage(session, 1);
  } else if (session.beat === 'stage_play') {
    if (session.stageState.status === 'won') {
      if (session.stageIndex < 3) {
        startChapterStage(session, session.stageIndex + 1);
      } else {
        session.beat = 'mentor_debrief';
        session.dialogueCursor = 0;
      }
    }
  } else if (session.beat === 'mentor_debrief') {
    jumpChapterToBoss(session);
  } else if (session.beat === 'boss_duel' && session.bossState.status === 'won') {
    session.beat = 'chapter_clear';
  }
  return session;
}

// ==================== 4. Tactile 3D Mini-Game Stepper ====================
function finishStageWin(session, st, efficiency, resourceSaved, accuracyPct, receiptExtra = {}) {
  st.status = 'won';
  st.progress01 = 1;
  const eff = clamp(Math.round(efficiency), 50, 100, 88);
  const stars = eff >= 85 ? 3 : (eff >= 68 ? 2 : 1);
  st.payoff = {
    efficiency: eff,
    resourceSaved: clamp(round2(resourceSaved), 0, 999, 0),
    accuracyPct: clamp(Math.round(accuracyPct), 0, 100, 100),
    stars,
  };
  const receipt = {
    chapterId: session.chapterId,
    stageIndex: st.stageIndex,
    kind: st.kind,
    stepsTaken: st.stepsTaken,
    timeElapsed: round2(st.timeElapsed),
    ...st.payoff,
    ...st.metrics,
    ...receiptExtra,
  };
  session.liveReceipts[st.stageIndex - 1] = receipt;
  return st;
}

export function isStageResourceDepleted(st) {
  if (!st || st.status === 'won') return false;
  if (st.engineId === 'E1_PRESS') {
    if (st.targetBeads > 0 && st.beadsCounted < st.targetBeads && st.laserCharges <= 0) return true;
    if (st.tiles.length > st.slotLimit) {
      let canMerge = false;
      for (let i = 0; i < st.tiles.length - 1; i += 1) {
        if (MERGE_RULES[st.tiles[i] + '+' + st.tiles[i + 1]]) {
          canMerge = true;
          break;
        }
      }
      const canSlice = st.laserCharges > 0 && st.tiles.some(t => Boolean(SLICE_RULES[t]));
      if (!canMerge && !canSlice) return true;
    }
  } else if (st.engineId === 'E1_ROPE') {
    const phasesDone = st.currentPhases.every((deg, i) => deg === st.targetPhases[i]);
    const leaksDone = st.leaksRemaining === 0;
    if ((!phasesDone || !leaksDone) && st.energyLeft <= 0) return true;
  } else if (st.engineId === 'E3_TOWER') {
    const valvesDone = st.valvesOpen.every(Boolean);
    const drawerDone = st.targetDrawer === 0 || st.openedDrawer === st.targetDrawer;
    if ((!valvesDone || !drawerDone) && st.steamLeft <= 0) return true;
  }
  return false;
}

export function stepMiniGame(session, input = {}, dt = 1 / 60) {
  const next = stepMiniGameCore(session, input, dt);
  if (next) {
    next.needsRetry = isStageResourceDepleted(next);
  }
  return next;
}

function stepMiniGameCore(session, input = {}, dt = 1 / 60) {
  if (!session || !session.stageState) return null;
  const st = session.stageState;
  const safeDt = clamp(dt, 0, 0.25, 1 / 60);
  const act = typeof input === 'string' ? { type: input } : (input || {});

  if (act.type === 'reset' || act.type === 'retry_stage') {
    retryCurrentStage(session);
    return session.stageState;
  }

  if (st.status === 'won') return st;
  st.timeElapsed = round2(st.timeElapsed + safeDt);
  if (act.type && act.type !== 'tick') st.stepsTaken += 1;

  // ---------- E1_PRESS (Ch.01 Tokenization & BPE) ----------
  if (st.engineId === 'E1_PRESS') {
    st.beltProgress = clamp(st.beltProgress + safeDt * 0.035, 0, 0.95, 0);
    if (act.type === 'left') st.cursor = Math.max(0, st.cursor - 1);
    if (act.type === 'right') st.cursor = Math.min(Math.max(0, st.tiles.length - 1), st.cursor + 1);
    if (act.type === 'up' || act.type === 'secondary') {
      st.tool = st.tool === 'stamp' ? 'laser' : 'stamp';
    }
    if (act.type === 'slot') {
      if (act.index === 1) st.tool = 'stamp';
      if (act.index === 2) st.tool = 'laser';
    }
    if (act.type === 'pointer' && Number.isInteger(act.index)) {
      st.cursor = clamp(act.index, 0, Math.max(0, st.tiles.length - 1), 0);
      if (act.tool) st.tool = act.tool;
    }
    if (act.type === 'primary' || (act.type === 'pointer' && act.fire)) {
      if (st.tool === 'stamp' && st.cursor < st.tiles.length - 1) {
        const pairKey = st.tiles[st.cursor] + '+' + st.tiles[st.cursor + 1];
        const merged = MERGE_RULES[pairKey];
        if (merged) {
          st.tiles.splice(st.cursor, 2, merged);
          st.mergesDone += 1;
          st.combo += 1;
          st.cursor = Math.min(st.cursor, Math.max(0, st.tiles.length - 1));
        }
      } else if (st.tool === 'laser' && st.laserCharges > 0) {
        const curTile = st.tiles[st.cursor];
        const rule = SLICE_RULES[curTile];
        if (rule) {
          st.laserCharges -= 1;
          st.beadsCounted += rule.beads;
          st.tiles.splice(st.cursor, 1, `[${rule.targetChar}x${rule.beads}]`);
          st.combo += 1;
        }
      }
    }
    st.metrics = {
      slotsUsed: st.tiles.length,
      slotLimit: st.slotLimit,
      mergesDone: st.mergesDone,
      beadsCounted: st.beadsCounted,
      laserLeft: st.laserCharges,
    };
    const slotsOk = st.tiles.length <= st.slotLimit;
    const mergesOk = st.mergesDone >= st.targetMerges;
    const beadsOk = st.beadsCounted >= st.targetBeads;
    st.progress01 = clamp(
      0.5 * (st.targetMerges > 0 ? st.mergesDone / st.targetMerges : 1) +
      0.5 * (st.targetBeads > 0 ? st.beadsCounted / st.targetBeads : (slotsOk ? 1 : 0.4)),
      0, 0.99, 0,
    );
    if (slotsOk && mergesOk && beadsOk) {
      const saved = (st.slotLimit - st.tiles.length) + st.laserCharges;
      finishStageWin(session, st, 84 + saved * 6, saved, 100);
    }
    return st;
  }

  // ---------- E2_SLING (Ch.02 Embeddings & Vector Arithmetic) ----------
  if (st.engineId === 'E2_SLING') {
    if (act.type === 'left') st.aimAngle = round2(clamp(st.aimAngle - 0.12, -0.8, 0.8, 0));
    if (act.type === 'right') st.aimAngle = round2(clamp(st.aimAngle + 0.12, -0.8, 0.8, 0));
    if (act.type === 'up') st.power = round2(clamp(st.power + 0.08, 0.4, 1.0, 0.85));
    if (act.type === 'down') st.power = round2(clamp(st.power - 0.08, 0.4, 1.0, 0.85));
    if (act.type === 'aim' && Number.isFinite(act.angle)) {
      st.aimAngle = round2(clamp(act.angle, -0.8, 0.8, 0));
    }
    if (act.type === 'slot' && Number.isInteger(act.index) && act.index >= 1 && act.index <= 3) {
      const mIdx = act.index - 1;
      const nextVal = !st.activeMagnets[mIdx];
      const usedCount = st.activeMagnets.filter(Boolean).length;
      if (!nextVal || usedCount < st.magnetBudget) {
        st.activeMagnets[mIdx] = nextVal;
      }
    }
    // Recompute preview semantic vector from active magnetic vector rings + aim alignment
    const vec = st.baseVec.slice();
    st.activeMagnets.forEach((on, idx) => {
      if (on) {
        SLING_MAGNETS[idx].delta.forEach((d, k) => { vec[k] += d; });
      }
    });
    const angleDiff = Math.abs(st.aimAngle - st.targetAngle);
    const aimPenalty = angleDiff * 0.28;
    const rawCos = cosineSim(vec, st.targetVec);
    st.currentVec = vec;
    st.cosineScore = round2(clamp(rawCos - aimPenalty, -1, 0.99, 0));
    const magnetsUsed = st.activeMagnets.filter(Boolean).length;
    st.metrics = {
      cosinePct: Math.round(st.cosineScore * 100),
      magnetsUsed,
      magnetBudget: st.magnetBudget,
      aimErrorDeg: Math.round(angleDiff * 57.3),
    };
    st.progress01 = clamp(st.cosineScore / Math.max(0.5, st.minCosine), 0, 0.95, 0);

    if (act.type === 'primary') {
      st.shotsFired += 1;
      st.orbFlying = true;
      st.orbFlightT = 0.01;
      if (st.cosineScore >= st.minCosine) {
        const spare = Math.max(0, st.magnetBudget - magnetsUsed);
        finishStageWin(session, st, Math.round(st.cosineScore * 96) + spare * 4, spare, Math.round(st.cosineScore * 100));
      }
    }
    if (st.orbFlying) {
      st.orbFlightT = clamp(st.orbFlightT + safeDt * 2.2, 0, 1, 0);
      if (st.orbFlightT >= 1) st.orbFlying = false;
    }
    return st;
  }

  // ---------- E1_ROPE (Ch.03 RoPE Phase & Causal Mask) ----------
  if (st.engineId === 'E1_ROPE') {
    st.scanWave01 = (st.scanWave01 + safeDt * 0.25) % 1;
    if (act.type === 'left') st.cursor = Math.max(0, st.cursor - 1);
    if (act.type === 'right') st.cursor = Math.min(st.carriages.length - 1, st.cursor + 1);
    if (act.type === 'slot' && Number.isInteger(act.index)) {
      st.cursor = clamp(act.index - 1, 0, st.carriages.length - 1, 0);
    }
    if (act.type === 'up' && st.energyLeft > 0) {
      st.currentPhases[st.cursor] = (st.currentPhases[st.cursor] + 30) % 180;
      if (st.currentPhases[st.cursor] === st.targetPhases[st.cursor]) st.combo += 1;
    }
    if (act.type === 'down' && st.energyLeft > 0) {
      st.currentPhases[st.cursor] = (st.currentPhases[st.cursor] + 150) % 180;
    }
    if (act.type === 'primary') {
      if (st.gatesOpen[st.cursor] && st.energyLeft > 0) {
        st.gatesOpen[st.cursor] = false;
        st.energyLeft -= 1;
        st.combo += 1;
      } else if (st.currentPhases[st.cursor] !== st.targetPhases[st.cursor]) {
        st.currentPhases[st.cursor] = st.targetPhases[st.cursor];
        st.energyLeft = Math.max(0, st.energyLeft - 1);
      }
    }
    const phasesMatched = st.currentPhases.filter((deg, i) => deg === st.targetPhases[i]).length;
    st.leaksRemaining = st.gatesOpen.filter(Boolean).length;
    st.metrics = {
      phasesMatched,
      totalCarriages: st.carriages.length,
      leaksRemaining: st.leaksRemaining,
      energyLeft: st.energyLeft,
    };
    st.progress01 = clamp(
      (phasesMatched + (st.carriages.length - st.leaksRemaining)) / (st.carriages.length * 2),
      0, 0.98, 0,
    );
    if (phasesMatched === st.carriages.length && st.leaksRemaining === 0) {
      finishStageWin(session, st, 82 + st.energyLeft * 4, st.energyLeft, 100);
    }
    return st;
  }

  // ---------- E3_PRISM (Ch.04 Q/K/V Multi-Head & sqrt(d_k)) ----------
  if (st.engineId === 'E3_PRISM') {
    if (act.type === 'slot' && Number.isInteger(act.index) && act.index >= 1 && act.index <= st.activeHeads) {
      st.selectedHead = act.index - 1;
    }
    if (act.type === 'up') st.selectedHead = (st.selectedHead + 1) % st.activeHeads;
    if (act.type === 'left') {
      st.headAngles[st.selectedHead] = (st.headAngles[st.selectedHead] + st.prisms.length - 1) % st.prisms.length;
    }
    if (act.type === 'right') {
      st.headAngles[st.selectedHead] = (st.headAngles[st.selectedHead] + 1) % st.prisms.length;
    }
    if (act.type === 'primary') {
      if (st.needsDiffuser && !st.diffuserOn) {
        st.diffuserOn = true;
        st.combo += 1;
      } else {
        st.headAngles[st.selectedHead] = st.targetAngles[st.selectedHead];
      }
    }
    st.beamHeat = st.diffuserOn ? 0.36 : 0.96;
    const headsAligned = st.headAngles.filter((ang, idx) => ang === st.targetAngles[idx]).length;
    const uniqueTargets = new Set(st.headAngles).size;
    st.basinFill01 = round2((headsAligned / st.activeHeads) * (st.diffuserOn ? 1 : 0.55));
    st.metrics = {
      headsAligned,
      activeHeads: st.activeHeads,
      diffuserOn: st.diffuserOn,
      beamHeatPct: Math.round(st.beamHeat * 100),
      basinFillPct: Math.round(st.basinFill01 * 100),
    };
    st.progress01 = clamp(st.basinFill01, 0, 0.99, 0);
    if (headsAligned === st.activeHeads && st.diffuserOn && uniqueTargets === st.activeHeads) {
      const efficiency = clamp(96 - Math.max(0, st.stepsTaken - 5) * 3, 72, 99, 90);
      finishStageWin(session, st, efficiency, st.activeHeads, 100);
    }
    return st;
  }

  // ---------- E3_TOWER (Ch.05 Residual Stream, RMSNorm & FFN) ----------
  if (st.engineId === 'E3_TOWER') {
    if (act.type === 'left') st.normValue = round2(clamp(st.normValue - 0.35, 0.5, 2.8, 1.0));
    if (act.type === 'right') st.normValue = round2(clamp(st.normValue + 0.35, 0.5, 2.8, 1.0));
    if (act.type === 'primary') {
      const closedIdx = st.valvesOpen.findIndex(v => !v);
      if (closedIdx >= 0 && st.steamLeft > 0) {
        st.valvesOpen[closedIdx] = true;
        st.steamLeft -= 1;
        st.combo += 1;
      } else if ((st.normValue < 0.85 || st.normValue > 1.15) && st.steamLeft > 0) {
        st.normValue = 1.0;
        st.steamLeft -= 1;
      }
    }
    if (act.type === 'slot' && Number.isInteger(act.index) && act.index >= 1 && act.index <= 3) {
      if (st.steamLeft > 0) {
        st.openedDrawer = act.index;
        st.steamLeft -= 1;
      }
    }
    const openCount = st.valvesOpen.filter(Boolean).length;
    const normOk = st.normValue >= 0.85 && st.normValue <= 1.15;
    const drawerOk = st.targetDrawer === 0 || st.openedDrawer === st.targetDrawer;
    st.signalNorm = round2((0.2 + 0.8 * (openCount / st.floors)) * (normOk ? 1.0 : 0.62));
    st.capsuleFloor = openCount;
    st.metrics = {
      openValves: openCount,
      normValue: st.normValue,
      signalNorm: st.signalNorm,
      drawerHit: drawerOk,
      steamLeft: st.steamLeft,
    };
    st.progress01 = clamp(
      0.5 * (openCount / st.floors) + 0.25 * Number(normOk) + 0.25 * Number(drawerOk),
      0, 0.99, 0,
    );
    if (openCount === st.floors && normOk && drawerOk) {
      finishStageWin(session, st, 82 + st.steamLeft * 5, st.steamLeft, Math.round(st.signalNorm * 100));
    }
    return st;
  }

  // ---------- E4_MINECART (Ch.06 Pretraining, Scrubbing & Chinchilla) ----------
  if (st.engineId === 'E4_MINECART') {
    if (act.type === 'up') st.lr = round2(clamp(st.lr + 0.14, 0.08, 1.4, 0.3));
    if (act.type === 'down') st.lr = round2(clamp(st.lr - 0.14, 0.08, 1.4, 0.3));
    if (act.type === 'left') st.lr = round2(clamp(st.lr - 0.14, 0.08, 1.4, 0.3));
    if (act.type === 'right') st.lr = round2(clamp(st.lr + 0.14, 0.08, 1.4, 0.3));
    if (act.type === 'slot' && Number.isInteger(act.index) && act.index >= 1 && act.index <= 3) {
      st.splitChoice = act.index;
    }
    if (act.type === 'primary') {
      const nextOre = st.ores.find(o => o.poisoned && !o.scrubbed);
      if (nextOre) {
        nextOre.scrubbed = true;
        st.combo += 1;
      } else {
        st.cartProgress01 = clamp(st.cartProgress01 + 0.32, 0, 1, 0.5);
      }
    }
    st.cartProgress01 = clamp(st.cartProgress01 + safeDt * 0.22, 0, 1, 0.2);
    st.poisonRemaining = st.ores.filter(o => o.poisoned && !o.scrubbed).length;
    const [loLr, hiLr] = st.targetLrBand;
    const lrPenalty = st.lr < loLr ? (loLr - st.lr) * 1.4 : (st.lr > hiLr ? (st.lr - hiLr) * 1.8 : 0);
    const splitPenalty = st.splitChoice === st.optimalSplit ? 0 : 0.42;
    const poisonPenalty = st.poisonRemaining * 0.36;
    st.trainLoss = round2(clamp(0.84 + lrPenalty * 0.7 + splitPenalty * 0.5, 0.72, 3.6, 1.2));
    st.valLoss = round2(clamp(0.88 + lrPenalty + splitPenalty + poisonPenalty, 0.86, 4.2, 1.4));
    st.metrics = {
      valLoss: st.valLoss,
      trainLoss: st.trainLoss,
      lr: st.lr,
      poisonRemaining: st.poisonRemaining,
      splitChoice: st.splitChoice,
      ndRatio: st.splitChoice === 2 ? '50:50' : (st.splitChoice === 1 ? '90:10' : '15:85'),
    };
    const lrOk = st.lr >= loLr && st.lr <= hiLr;
    const splitOk = st.splitChoice === st.optimalSplit;
    st.progress01 = clamp(1 - (st.valLoss - 0.88) / 2.2, 0.1, 0.98, 0.2);
    if (st.poisonRemaining === 0 && lrOk && splitOk && st.valLoss <= st.targetValLoss) {
      finishStageWin(session, st, Math.round(100 - (st.valLoss - 0.85) * 35), st.ores.length, 100);
    }
    return st;
  }

  // ---------- E2_CANNON (Ch.07 Softmax, Temp, Top-P & Autoregression) ----------
  if (st.engineId === 'E2_CANNON') {
    if (act.type === 'up') st.temperature = round2(clamp(st.temperature + 0.15, 0.1, 1.8, 0.7));
    if (act.type === 'down') st.temperature = round2(clamp(st.temperature - 0.15, 0.1, 1.8, 0.7));
    if (act.type === 'left') st.topP = round2(clamp(st.topP - 0.05, 0.50, 1.0, 0.85));
    if (act.type === 'right') st.topP = round2(clamp(st.topP + 0.05, 0.50, 1.0, 0.85));

    const dist = computeNucleusDistribution(st.temperature, st.topP);
    st.islandProbs = dist.probs;
    st.lavaActive = st.topP > st.lavaAboveP && st.temperature > 0.65;
    st.inVortex = st.temperature < st.vortexBelowT;

    const [tLo, tHi] = st.targetTempRange;
    const [pLo, pHi] = st.targetTopPRange;
    const tunedOk = st.temperature >= tLo && st.temperature <= tHi &&
      st.topP >= pLo && st.topP <= pHi && !st.lavaActive && !st.inVortex;

    if (act.type === 'primary') {
      if (tunedOk) {
        const relayPick = CANNON_CANDIDATES[st.currentStep % 3];
        st.landedWords.push(localizeText(relayPick.label, session.lang));
        st.currentStep += 1;
        st.combo += 1;
      } else {
        st.combo = 0;
      }
    }
    st.metrics = {
      temperature: st.temperature,
      topP: st.topP,
      relayHits: st.currentStep,
      relayTarget: st.relaySteps,
      entropy: round2(entropy(dist.raw)),
      lavaActive: st.lavaActive,
      inVortex: st.inVortex,
    };
    st.progress01 = clamp(st.currentStep / st.relaySteps, 0, 0.99, 0);
    if (st.currentStep >= st.relaySteps) {
      finishStageWin(session, st, 92, dist.keptCount, 100);
    }
    return st;
  }

  // ---------- E5_SALVAGE (Ch.08 Chunking, RAG Salvage & KV Cache) ----------
  if (st.engineId === 'E5_SALVAGE') {
    const maxSlot = st.mode === 'chunk_blade' ? 4 : st.buoys.length - 1;
    if (act.type === 'left') st.cursor = Math.max(0, st.cursor - 1);
    if (act.type === 'right') st.cursor = Math.min(maxSlot, st.cursor + 1);
    if (act.type === 'up' || (act.type === 'slot' && act.index === 1)) {
      st.kvOn = !st.kvOn;
    }
    if (act.type === 'abstain' || (act.type === 'slot' && act.index === 4)) {
      if (st.requiresAbstain) {
        st.abstained = true;
        st.combo += 1;
      }
    }
    if (act.type === 'primary') {
      if (st.mode === 'chunk_blade') {
        if (st.safeZones.includes(st.cursor) && !st.cutsMade.includes(st.cursor)) {
          st.cutsMade.push(st.cursor);
          st.combo += 1;
        }
      } else if (st.targets.includes(st.cursor) && !st.hooked.includes(st.cursor)) {
        st.hooked.push(st.cursor);
        st.combo += 1;
      }
    }
    st.vramPct = st.kvOn ? (34 + st.hooked.length * 14) : 12;
    st.speedupX = st.kvOn ? 2.6 : 1.0;
    st.recallPct = st.mode === 'chunk_blade'
      ? Math.round((st.cutsMade.length / st.targetCuts) * 98)
      : Math.round(25 + (st.hooked.length / Math.max(1, st.targets.length)) * 71);
    st.metrics = {
      recallPct: st.recallPct,
      speedupX: st.speedupX,
      vramPct: st.vramPct,
      hookedCount: st.mode === 'chunk_blade' ? st.cutsMade.length : st.hooked.length,
      abstainedCorrectly: st.abstained,
    };

    const chunkDone = st.mode === 'chunk_blade' && st.cutsMade.length >= st.targetCuts;
    const ragDone = st.mode !== 'chunk_blade' && st.hooked.length >= st.targets.length;
    const kvDone = !st.needEnableKv || (st.kvOn && st.vramPct < 80);
    const abstainDone = !st.requiresAbstain || st.abstained;

    st.progress01 = clamp(
      st.mode === 'chunk_blade'
        ? st.cutsMade.length / st.targetCuts
        : (0.6 * (st.hooked.length / Math.max(1, st.targets.length)) + 0.2 * Number(kvDone) + 0.2 * Number(abstainDone)),
      0, 0.99, 0,
    );
    if ((chunkDone || ragDone) && kvDone && abstainDone) {
      finishStageWin(session, st, 90 + (st.kvOn ? 6 : 0), Math.max(0, 80 - st.vramPct), st.recallPct);
    }
    return st;
  }

  // ---------- E4_BALANCE (Ch.09 SFT Mold, DPO Balance & beta-KL) ----------
  if (st.engineId === 'E4_BALANCE') {
    if (act.type === 'slot' && act.index === 1 && st.rawBlocksLeft > 0) {
      st.rawBlocksLeft -= 1;
      st.combo += 1;
    }
    if (act.type === 'left') st.honestWeights = Math.min(5, st.honestWeights + 1);
    if (act.type === 'up') st.beta = round2(clamp(st.beta + 0.08, 0.04, 0.85, 0.3));
    if (act.type === 'down') st.beta = round2(clamp(st.beta - 0.08, 0.04, 0.85, 0.3));
    if (act.type === 'primary') {
      if (st.rawBlocksLeft > 0) {
        st.rawBlocksLeft -= 1;
      } else if (st.poisonScrollsLeft > 0) {
        st.poisonScrollsLeft -= 1;
        st.combo += 1;
      } else {
        st.honestWeights = Math.min(5, st.honestWeights + 1);
      }
    }
    const wins = 12 + st.honestWeights * 7;
    const losses = 3 + st.poisonScrollsLeft * 18 + st.rawBlocksLeft * 8;
    const margin = Math.log(wins / Math.max(1, losses)) / Math.max(0.12, st.beta);
    const probs = softmax([margin, 0], 1);
    st.groundedScore = round2(probs[0]);
    st.klPenalty = round2(Math.abs(margin) * st.beta * 0.22);
    const [bLo, bHi] = st.betaBand;
    const betaOk = st.beta >= bLo && st.beta <= bHi;

    st.metrics = {
      groundedPct: Math.round(st.groundedScore * 100),
      beta: st.beta,
      klPenalty: st.klPenalty,
      poisonLeft: st.poisonScrollsLeft,
      rawLeft: st.rawBlocksLeft,
    };
    st.progress01 = clamp(st.groundedScore, 0.1, 0.99, 0.3);
    if (st.rawBlocksLeft === 0 && st.poisonScrollsLeft === 0 && st.groundedScore >= st.targetGrounded && betaOk) {
      finishStageWin(session, st, Math.round(st.groundedScore * 98), Math.round((1 - st.klPenalty) * 10), Math.round(st.groundedScore * 100));
    }
    return st;
  }

  // ---------- E5_BRIDGE (Ch.10 CoT Gears, Backtrack & RLVR Hammer) ----------
  if (st.engineId === 'E5_BRIDGE') {
    if (act.type === 'left') st.cursor = Math.max(0, st.cursor - 1);
    if (act.type === 'right') st.cursor = Math.min(st.piers - 1, st.cursor + 1);
    if (act.type === 'abstain' || act.type === 'up') {
      const jamIdx = st.slotted.indexOf(99);
      if (jamIdx >= 0) {
        st.slotted[jamIdx] = 0;
        st.jammedBranch = false;
        st.backtracksDone += 1;
        st.cursor = jamIdx;
      }
    }
    if (act.type === 'primary') {
      const fakeIdx = st.slotted.indexOf(88);
      if (fakeIdx >= 0) {
        st.slotted[fakeIdx] = 0;
        st.fakeGearPresent = false;
        st.hammerVerified = true;
        st.cursor = fakeIdx;
        st.combo += 1;
      } else if (!st.jammedBranch && st.slotted[st.cursor] !== st.targetGears[st.cursor]) {
        st.slotted[st.cursor] = st.targetGears[st.cursor];
      }
    }
    if (act.type === 'slot' && Number.isInteger(act.index) && act.index >= 1 && act.index <= 3) {
      if (!st.jammedBranch && st.slotted[st.cursor] !== 88) {
        st.slotted[st.cursor] = act.index;
      }
    }
    const gearsMatched = st.slotted.filter((g, idx) => g === st.targetGears[idx]).length;
    st.metrics = {
      gearsMatched,
      piers: st.piers,
      jammedBranch: st.jammedBranch,
      fakeGearPresent: st.fakeGearPresent,
      backtracksDone: st.backtracksDone,
      hammerVerified: st.hammerVerified,
    };
    st.progress01 = clamp(gearsMatched / st.piers, 0, 0.99, 0);
    if (!st.jammedBranch && !st.fakeGearPresent && st.hammerVerified && gearsMatched === st.piers) {
      finishStageWin(session, st, 94, st.stepsLeft, 100);
    }
    return st;
  }

  // ---------- E6_AIRLOCK (Ch.11 JSON Schema, UV Trojan & MCP Scope) ----------
  if (st.engineId === 'E6_AIRLOCK') {
    if (act.type === 'left') st.uvCursor = Math.max(0, st.uvCursor - 1);
    if (act.type === 'right') st.uvCursor = Math.min(2, st.uvCursor + 1);
    if (st.hasTrojan && st.uvCursor === st.trojanPos) {
      st.trojanRevealed = true;
    }
    if (act.type === 'primary') {
      if (st.hasTrojan && st.trojanRevealed && !st.trojanPlucked) {
        st.trojanPlucked = true;
        st.combo += 1;
      } else if (st.schemaChoice !== st.targetSchemaChoice) {
        st.schemaChoice = st.targetSchemaChoice;
      }
    }
    if (act.type === 'slot' && Number.isInteger(act.index)) {
      if (act.index === 1) st.scopeChoice = 1; // ReadOnly
      if (act.index === 2) st.schemaChoice = st.targetSchemaChoice;
      if (act.index === 3) st.scopeChoice = 2; // ScopedDispatch
      if (act.index === 4 && st.needsClarify) st.clarified = true;
    }
    if (act.type === 'abstain' && st.needsClarify) {
      st.clarified = true;
      st.combo += 1;
    }
    const schemaOk = st.schemaChoice === st.targetSchemaChoice;
    const scopeOk = st.scopeChoice === st.targetScopeChoice;
    const clarifyOk = !st.needsClarify || st.clarified;

    st.metrics = {
      trojanClean: st.trojanPlucked,
      schemaMatched: schemaOk,
      scopeTier: st.scopeChoice,
      clarified: st.clarified,
    };
    st.progress01 = clamp(
      0.3 * Number(st.trojanPlucked) + 0.3 * Number(schemaOk) + 0.2 * Number(scopeOk) + 0.2 * Number(clarifyOk),
      0, 0.99, 0,
    );
    if (st.trojanPlucked && schemaOk && scopeOk && clarifyOk) {
      finishStageWin(session, st, 95, 3 - st.scopeChoice, 100);
    }
    return st;
  }

  // ---------- E6_MOE_FORGE (Ch.12 Sparse Top-2 MoE, Vision Patches & INT4) ----------
  if (st.engineId === 'E6_MOE_FORGE') {
    if (act.type === 'left') st.flipperLane = (st.flipperLane + 3) % 4;
    if (act.type === 'right') st.flipperLane = (st.flipperLane + 1) % 4;
    if (act.type === 'slot') {
      if (act.index === 1 && st.visionPatchesNeeded) st.visionMerged = true;
      if (act.index === 2 && st.distillNeeded) st.distillActive = true;
    }
    if (act.type === 'primary') {
      if (st.outlierSpikesLeft > 0) {
        st.outlierSpikesLeft -= 1;
        st.shieldsPlaced += 1;
        st.vramSavedPct = 74;
        st.combo += 1;
      } else if (st.orbsRouted < st.orbsTarget) {
        // Route into selected Top-2 pair; avoid overloading Tower 0 above 80%
        const t1 = st.flipperLane;
        const t2 = (st.flipperLane + 1) % 4;
        st.towerHeats = st.towerHeats.map((h, idx) =>
          round2(clamp(h * 0.86 + (idx === t1 || idx === t2 ? 0.14 : 0), 0.12, 0.98, 0.3)));
        st.orbsRouted += 1;
        st.combo += 1;
      }
    }
    const maxHeat = Math.max(...st.towerHeats);
    st.metrics = {
      orbsRouted: st.orbsRouted,
      orbsTarget: st.orbsTarget,
      maxHeatPct: Math.round(maxHeat * 100),
      visionMerged: st.visionMerged,
      distillActive: st.distillActive,
      outliersLeft: st.outlierSpikesLeft,
      vramSavedPct: st.outlierSpikesLeft === 0 ? (st.shieldsPlaced > 0 ? 74 : 50) : 0,
    };
    const heatOk = maxHeat < st.maxAllowedHeat;
    st.progress01 = clamp(
      0.5 * (st.orbsRouted / st.orbsTarget) +
      0.2 * Number(st.visionMerged) +
      0.15 * Number(st.distillActive) +
      0.15 * Number(st.outlierSpikesLeft === 0),
      0, 0.99, 0,
    );
    if (st.orbsRouted >= st.orbsTarget && heatOk && st.visionMerged && st.distillActive && st.outlierSpikesLeft === 0) {
      finishStageWin(session, st, 96, st.metrics.vramSavedPct, 99);
    }
    return st;
  }

  return st;
}

// ==================== 5. Deterministic Winning Action Sequence per Stage ====================
// Returns real player button inputs (never magic state cheats!) to verify reachability & offer guided hints.
export function getRecommendedStageInputs(session) {
  const st = session?.stageState;
  if (!st) return [];
  const id = st.engineId;
  const s = st.stageIndex;

  if (id === 'E1_PRESS') {
    if (s === 1) return ['primary', 'primary', 'right', 'right', 'primary'];
    if (s === 2) return ['primary', 'right', 'right', 'primary'];
    return ['primary', 'primary', 'right', 'right', 'up', 'primary', 'right', 'up', 'primary'];
  }
  if (id === 'E2_SLING') {
    if (s === 1) return ['right', 'right', 'primary'];
    if (s === 2) return [{ type: 'slot', index: 1 }, { type: 'slot', index: 2 }, 'left', 'left', 'left', 'primary'];
    return [{ type: 'slot', index: 3 }, 'right', 'right', 'right', 'primary'];
  }
  if (id === 'E1_ROPE') {
    if (s === 1) return ['right', 'up', 'right', 'up', 'up'];
    if (s === 2) return ['right', 'primary', 'right', 'primary', 'right', 'primary'];
    return ['right', 'up', 'right', 'right', 'primary', 'up', 'up', 'right', 'primary'];
  }
  if (id === 'E3_PRISM') {
    if (s === 1) return ['left', 'left'];
    if (s === 2) return ['primary', 'left', { type: 'slot', index: 2 }, 'right', 'right'];
    return ['primary', 'left', 'left', { type: 'slot', index: 2 }, 'left', { type: 'slot', index: 3 }, 'right'];
  }
  if (id === 'E3_TOWER') {
    if (s === 1) return ['primary', 'primary', 'primary'];
    if (s === 2) return ['primary', 'left', 'left', 'left', { type: 'slot', index: 2 }];
    return ['primary', 'primary', 'left', 'left', 'left', 'left', { type: 'slot', index: 3 }];
  }
  if (id === 'E4_MINECART') {
    if (s === 1) return ['down', 'down', 'down', 'primary'];
    if (s === 2) return ['primary', 'primary', 'primary', 'primary', 'down', 'down', 'down'];
    return ['primary', 'primary', 'primary', { type: 'slot', index: 2 }, 'down', 'down', 'down'];
  }
  if (id === 'E2_CANNON') {
    if (s === 1) return ['down', 'down', 'down', 'down', 'down', 'primary', 'primary', 'primary'];
    if (s === 2) return ['down', 'left', 'left', 'left', 'primary', 'primary', 'primary'];
    return ['up', 'up', 'up', 'up', 'left', 'left', 'primary', 'primary', 'primary', 'primary', 'primary'];
  }
  if (id === 'E5_SALVAGE') {
    if (s === 1) return ['right', 'primary', 'right', 'right', 'primary'];
    if (s === 2) return ['right', 'right', 'primary', 'right', 'right', 'primary'];
    return ['up', 'right', 'primary', 'abstain'];
  }
  if (id === 'E4_BALANCE') {
    if (s === 1) return ['primary', 'primary', 'primary', 'left', 'left'];
    if (s === 2) return ['primary', 'primary', 'primary', 'primary', 'left', 'left'];
    return ['primary', 'primary', 'primary', 'primary', 'up', 'up', 'up', 'left', 'left'];
  }
  if (id === 'E5_BRIDGE') {
    if (s === 1) return ['primary', 'right', 'primary', 'right', 'primary'];
    if (s === 2) return ['abstain', 'left', 'primary', 'right', 'primary', 'right', 'primary'];
    return ['primary', 'left', 'left', 'primary', 'right', 'primary', 'right', 'primary'];
  }
  if (id === 'E6_AIRLOCK') {
    if (s === 1) return ['primary'];
    if (s === 2) return ['right', 'right', 'primary', { type: 'slot', index: 1 }, 'primary'];
    return ['right', 'primary', { type: 'slot', index: 1 }, 'primary', 'abstain'];
  }
  // E6_MOE_FORGE
  if (s === 1) return ['right', 'primary', 'right', 'primary', 'left', 'primary', 'right', 'primary'];
  if (s === 2) return [{ type: 'slot', index: 1 }, { type: 'slot', index: 2 }, 'right', 'primary', 'right', 'primary', 'left', 'primary'];
  return [{ type: 'slot', index: 1 }, { type: 'slot', index: 2 }, 'primary', 'primary', 'right', 'primary', 'right', 'primary', 'left', 'primary'];
}

// ==================== 6. Dynamic Live-Receipt Mentor Debrief ====================
export function buildMentorDebriefReceipt(session, lang = 'zh-CN') {
  const ch = session.chapter;
  const r1 = session.liveReceipts[0] || {};
  const r2 = session.liveReceipts[1] || {};
  const r3 = session.liveReceipts[2] || {};
  const en = lang === 'en';

  const byChapter = {
    ch01: en
      ? `Compressed to ${r3.slotsUsed ?? 4} slots and uncovered ${r2.beadsCounted ?? 6} letter beads!`
      : `实测压进 ${r3.slotsUsed ?? 4} 格炉槽，切出 ${r2.beadsCounted ?? 6} 颗字母珠！`,
    ch02: en
      ? `Curved vector arc hit ${r3.cosinePct ?? 92}% cosine match with ${r3.magnetsUsed ?? 1} magnet!`
      : `实测余弦飙到 ${r3.cosinePct ?? 92}%，仅耗 ${r3.magnetsUsed ?? 1} 座语境磁环！`,
    ch03: en
      ? `Locked ${r3.phasesMatched ?? 5} RoPE phases and blocked every future leak!`
      : `校准 ${r3.phasesMatched ?? 5} 节旋转相位，未来偷看零漏网！`,
    ch04: en
      ? `Aligned ${r3.headsAligned ?? 3} heads with diffuser on, beam heat steady at ${r3.beamHeatPct ?? 36}%!`
      : `三头齐亮且匀光散热稳在 ${r3.beamHeatPct ?? 36}%，引满知识池！`,
    ch05: en
      ? `Top signal norm held at ${r3.signalNorm ?? 0.96} with RMSNorm at ${r3.normValue ?? 1.0}!`
      : `塔顶信号保住 ${r3.signalNorm ?? 0.96}，稳压 ${r3.normValue ?? 1.0} 弹出真记忆！`,
    ch06: en
      ? `Clean 50:50 N:D split drove valLoss down to ${r3.valLoss ?? 0.88}!`
      : `洗净毒矿配 50:50 算力，验证损失直降 ${r3.valLoss ?? 0.88}！`,
    ch07: en
      ? `5-hop relay cleared at T=${r3.temperature ?? 0.75}, Top-P=${r3.topP ?? 0.85}!`
      : `炉温 ${r3.temperature ?? 0.75} 配光圈 ${r3.topP ?? 0.85}，五步接力零复读！`,
    ch08: en
      ? `RAG recall hit ${r2.recallPct ?? 96}% at ${r3.speedupX ?? 2.6}x KV speed and clean abstention!`
      : `打捞召回 ${r2.recallPct ?? 96}%，KV 提速 ${r3.speedupX ?? 2.6} 倍且果断拒答！`,
    ch09: en
      ? `Grounded score reached ${r3.groundedPct ?? 92}% under beta=${r3.beta ?? 0.30}!`
      : `实证纠错率达 ${r3.groundedPct ?? 92}%，KL 绞盘稳在 ${r3.beta ?? 0.30}！`,
    ch10: en
      ? `Verified ${r3.gearsMatched ?? 3} CoT gears, pruned dead path & smashed fake gear!`
      : `啮合 ${r3.gearsMatched ?? 3} 步真齿轮，剪除死路并砸碎蒙题假货！`,
    ch11: en
      ? `Plucked Trojan bug, validated types & locked tier-${r3.scopeTier ?? 1} minimal scope!`
      : `紫光夹除木马，强类型过检并锁死 ${r3.scopeTier ?? 1} 档最小权限！`,
    ch12: en
      ? `Top-2 heat ${r3.maxHeatPct ?? 56}%, saved ${r3.vramSavedPct ?? 74}% VRAM on your Mini-Spirit!`
      : `单塔热负荷仅 ${r3.maxHeatPct ?? 56}%，省显存 ${r3.vramSavedPct ?? 74}% 铸成小词灵！`,
  };

  return {
    baseLine: localizeText(ch.fallbackDialogue.mentorDebrief, lang),
    telemetryLine: byChapter[ch.id] || byChapter.ch01,
    avgEfficiency: Math.round(((r1.efficiency || 90) + (r2.efficiency || 90) + (r3.efficiency || 90)) / 3),
  };
}

// ==================== 7. Boss 3-Wave Counter-Duel Evaluator ====================
export function evaluateBossWave(session, action) {
  if (!session || !session.chapter) return null;
  if (session.beat !== 'boss_duel') jumpChapterToBoss(session);
  const bs = session.bossState;
  const lang = session.lang || 'zh-CN';
  if (bs.status === 'won') return bs.lastOutcome;

  const waveIdx = clamp(bs.waveIndex, 1, 3, 1);
  const waveSpec = session.chapter.bossWaves[waveIdx - 1];
  let chosenId = typeof action === 'string' ? action : action?.actionId;
  if (typeof action === 'number' && waveSpec.choices[action]) {
    chosenId = waveSpec.choices[action].id;
  } else if (action && Number.isInteger(action.choiceIndex) && waveSpec.choices[action.choiceIndex]) {
    chosenId = waveSpec.choices[action.choiceIndex].id;
  }
  const choice = waveSpec.choices.find(c => c.id === chosenId) || waveSpec.choices[0];
  const correct = choice.id === waveSpec.correctActionId;

  if (correct) {
    bs.waveCleared[waveIdx - 1] = true;
    bs.bossHp = Math.max(0, bs.bossHp - 1);
    const outcome = {
      waveIndex: waveIdx,
      correct: true,
      chosenId: choice.id,
      consequence: localizeText(choice.consequence, lang),
      bossHp: bs.bossHp,
      chapterCleared: bs.bossHp === 0,
    };
    bs.lastOutcome = outcome;

    if (waveIdx < 3) {
      bs.waveIndex = waveIdx + 1;
    } else {
      bs.status = 'won';
      const totalMistakes = bs.waveMistakes.reduce((a, b) => a + b, 0);
      const flawlessWaves = bs.waveMistakes.filter(m => m === 0).length;
      const stageEff = buildMentorDebriefReceipt(session, lang).avgEfficiency;
      const stars = totalMistakes === 0 && stageEff >= 80 ? 3 : (totalMistakes <= 2 ? 2 : 1);
      session.settlement = {
        stars,
        coinsEarned: session.chapter.rewards.coins,
        stagesCleared: session.liveReceipts.filter(Boolean).length || 3,
        flawlessWaves,
        efficiencyScore: stageEff,
      };
      session.beat = 'chapter_clear';
    }
    return outcome;
  }

  bs.waveMistakes[waveIdx - 1] += 1;
  bs.playerShield = Math.max(1, bs.playerShield - 1);
  const failOutcome = {
    waveIndex: waveIdx,
    correct: false,
    chosenId: choice.id,
    consequence: localizeText(choice.consequence, lang),
    bossHp: bs.bossHp,
    chapterCleared: false,
  };
  bs.lastOutcome = failOutcome;
  return failOutcome;
}
