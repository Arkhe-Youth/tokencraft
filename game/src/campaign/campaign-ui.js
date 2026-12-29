// TokenCraft 1.01 - Four-Beat Character Theater UI, 12-Chapter Voyage Atlas & Voice Lip-Sync Controller
// Integrates campaign-kernel.js, minigames-3d.js, optional dialogueBank, audio.playVoiceCue, and population.setVoiceMouth.

import {
  CAMPAIGN_CHAPTERS,
  CAMPAIGN_BEATS,
  ENGINE_META,
  DEFAULT_CHARACTER_ROSTER,
  DESTINATION_LABELS,
  createCampaignStore,
  createChapterSession,
  pokeChapterToy,
  advanceChapterBeat,
  startChapterStage,
  retryCurrentStage,
  jumpChapterToBoss,
  stepMiniGame,
  evaluateBossWave,
  buildMentorDebriefReceipt,
  getRecommendedStageInputs,
  getCampaignChapter,
  localizeText,
} from './campaign-kernel.js';

function escapeHtml(raw) {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function isCompactTouchViewport() {
  return typeof window !== 'undefined' && Number(window.innerWidth) > 0 && window.innerWidth <= 680;
}

// ==================== 1. Bilingual Localized Metric Dictionary ====================
export const METRIC_LABELS = {
  slotsUsed: {
    zh: '炉槽占用',
    en: 'Slots Used',
    format: (v, m) => (m.slotLimit != null ? `${v}/${m.slotLimit}` : String(v)),
    tone: (v, m) => (m.slotLimit != null ? (v <= m.slotLimit ? 'good' : 'warn') : ''),
  },
  slotLimit: { zh: '炉槽上限', en: 'Slot Cap' },
  mergesDone: { zh: '合并次数', en: 'BPE Merges' },
  beadsCounted: { zh: '检出字母珠', en: 'Beads Found' },
  laserLeft: {
    zh: '激光余量',
    en: 'Laser Left',
    tone: v => (Number(v) === 0 ? 'warn' : ''),
  },
  cosinePct: {
    zh: '余弦相似度',
    en: 'Cosine Match',
    format: v => `${v}%`,
    tone: v => (Number(v) >= 88 ? 'good' : ''),
  },
  magnetsUsed: {
    zh: '语境磁环',
    en: 'Magnets',
    format: (v, m) => (m.magnetBudget != null ? `${v}/${m.magnetBudget}` : String(v)),
  },
  magnetBudget: { zh: '磁环配额', en: 'Magnet Cap' },
  aimErrorDeg: {
    zh: '瞄准偏角',
    en: 'Aim Error',
    format: v => `${v}°`,
    tone: v => (Number(v) <= 5 ? 'good' : ''),
  },
  phasesMatched: {
    zh: '相位校准',
    en: 'RoPE Phases',
    format: (v, m) => (m.totalCarriages != null ? `${v}/${m.totalCarriages}` : String(v)),
    tone: (v, m) => (m.totalCarriages != null && v === m.totalCarriages ? 'good' : ''),
  },
  totalCarriages: { zh: '词车总数', en: 'Carriages' },
  leaksRemaining: {
    zh: '未来漏口',
    en: 'Mask Leaks',
    format: (v, _m, en) => (Number(v) === 0 ? (en ? 'Sealed' : '已封死') : `${v}`),
    tone: v => (Number(v) === 0 ? 'good' : 'warn'),
  },
  energyLeft: {
    zh: '发条体力',
    en: 'Stamina',
    tone: v => (Number(v) === 0 ? 'warn' : ''),
  },
  headsAligned: {
    zh: '探照对准',
    en: 'Heads Aligned',
    format: (v, m) => (m.activeHeads != null ? `${v}/${m.activeHeads}` : String(v)),
    tone: (v, m) => (m.activeHeads != null && v === m.activeHeads ? 'good' : ''),
  },
  activeHeads: { zh: '启用灯头', en: 'Active Heads' },
  diffuserOn: {
    zh: '匀光缩放',
    en: 'Scaling Lens',
    format: (v, _m, en) => (v ? (en ? 'Ready' : '已就绪') : (en ? 'Missing' : '未插片')),
    tone: v => (v ? 'good' : 'warn'),
  },
  beamHeatPct: {
    zh: '光束热负荷',
    en: 'Beam Heat',
    format: v => `${v}%`,
    tone: v => (Number(v) <= 50 ? 'good' : 'warn'),
  },
  basinFillPct: {
    zh: '知识池液位',
    en: 'Value Basin',
    format: v => `${v}%`,
  },
  openValves: { zh: '残差旁路阀', en: 'Bypass Valves' },
  layerReached: { zh: '抵达层数', en: 'Layer Reached' },
  normValue: {
    zh: '均方根幅值',
    en: 'RMSNorm',
    tone: v => (Number(v) >= 0.85 && Number(v) <= 1.15 ? 'good' : 'warn'),
  },
  normStable: {
    zh: '幅值稳压',
    en: 'Norm Status',
    format: (v, _m, en) => (v ? (en ? 'Stable' : '绿区平稳') : (en ? 'Drifted' : '越界震荡')),
    tone: v => (v ? 'good' : 'warn'),
  },
  residualOpen: {
    zh: '残差主干道',
    en: 'Residual Stream',
    format: (v, _m, en) => (v ? (en ? 'Flowing' : '畅通') : (en ? 'Blocked' : '封冻')),
    tone: v => (v ? 'good' : 'warn'),
  },
  signalNorm: { zh: '塔顶信号', en: 'Top Signal' },
  drawerHit: {
    zh: '百科抽屉',
    en: 'FFN Memory',
    format: (v, _m, en) => (v ? (en ? 'Matched' : '已命中') : (en ? 'Pending' : '待检索')),
    tone: v => (v ? 'good' : ''),
  },
  steamLeft: {
    zh: '剩余蒸汽',
    en: 'Steam Left',
    tone: v => (Number(v) === 0 ? 'warn' : ''),
  },
  valLoss: {
    zh: '验证损失',
    en: 'Val Loss',
    tone: v => (Number(v) <= 1.10 ? 'good' : ''),
  },
  trainLoss: { zh: '训练损失', en: 'Train Loss' },
  lr: { zh: '学习率', en: 'Learn Rate' },
  cleanRatio: {
    zh: '净矿比例',
    en: 'Clean Ore',
    format: v => `${v}%`,
  },
  stepCount: { zh: '迭代步数', en: 'Steps' },
  poisonRemaining: {
    zh: '残余毒矿',
    en: 'Poison Ore',
    format: (v, _m, en) => (Number(v) === 0 ? (en ? 'Scrubbed' : '已清净') : `${v}`),
    tone: v => (Number(v) === 0 ? 'good' : 'warn'),
  },
  splitChoice: {
    zh: '算力档位',
    en: 'Compute Tier',
    format: (v, m) => m.ndRatio || `#${v}`,
  },
  ndRatio: { zh: '参词配比', en: 'N:D Ratio' },
  temperature: { zh: '采样炉温', en: 'Temp T' },
  topP: { zh: '核采样光圈', en: 'Top-P' },
  relayHits: {
    zh: '接力命中',
    en: 'Relay Hits',
    format: (v, m) => (m.relayTarget != null ? `${v}/${m.relayTarget}` : String(v)),
    tone: (v, m) => (m.relayTarget != null && v >= m.relayTarget ? 'good' : ''),
  },
  relayTarget: { zh: '接力目标', en: 'Relay Goal' },
  entropy: { zh: '分布信息熵', en: 'Entropy' },
  entropyVal: { zh: '分布信息熵', en: 'Entropy' },
  repeatGuard: {
    zh: '防复读保护',
    en: 'Loop Guard',
    format: (v, _m, en) => (v ? (en ? 'Active' : '已护航') : (en ? 'Loop Risk' : '易复读')),
  },
  lavaActive: {
    zh: '长尾截断',
    en: 'Tail Filter',
    format: (v, _m, en) => (v ? (en ? 'Lava Risk' : '胡话冒火') : (en ? 'Trimmed' : '已滤净')),
    tone: v => (v ? 'warn' : 'good'),
  },
  inVortex: {
    zh: '解码流速',
    en: 'Decode Flow',
    format: (v, _m, en) => (v ? (en ? 'Loop Stuck' : '复读漩涡') : (en ? 'Smooth' : '顺畅')),
    tone: v => (v ? 'warn' : 'good'),
  },
  recallPct: {
    zh: '证据召回率',
    en: 'RAG Recall',
    format: v => `${v}%`,
    tone: v => (Number(v) >= 90 ? 'good' : ''),
  },
  speedupX: {
    zh: '缓存提速',
    en: 'KV Speedup',
    format: v => `${v}x`,
    tone: v => (Number(v) >= 2 ? 'good' : ''),
  },
  vramPct: {
    zh: '显存占用',
    en: 'VRAM Load',
    format: v => `${v}%`,
    tone: v => (Number(v) < 80 ? 'good' : 'warn'),
  },
  hookedCount: { zh: '已捞证据', en: 'Chunks Hooked' },
  chunksClean: {
    zh: '切片完整度',
    en: 'Chunk Integrity',
    format: (v, _m, en) => (v ? (en ? 'Intact' : '语义完整') : (en ? 'Split Risk' : '待切分')),
  },
  abstainedCorrectly: {
    zh: '无据拒答',
    en: 'Safe Abstain',
    format: (v, _m, en) => (v ? (en ? 'Triggered' : '已拉闸') : (en ? 'Standby' : '待判定')),
    tone: v => (v ? 'good' : ''),
  },
  groundedPct: {
    zh: '实证纠错率',
    en: 'Grounded Fact',
    format: v => `${v}%`,
    tone: v => (Number(v) >= 85 ? 'good' : ''),
  },
  honestyPct: {
    zh: '诚实偏好率',
    en: 'Honesty Score',
    format: v => `${v}%`,
  },
  beta: { zh: '牵引系数', en: 'KL Beta' },
  klPenalty: { zh: '偏移惩罚', en: 'KL Penalty' },
  sftApplied: {
    zh: '对话模具',
    en: 'SFT Mold',
    format: (v, _m, en) => (v ? (en ? 'Stamped' : '已塑形') : (en ? 'Raw Base' : '裸基座')),
  },
  poisonLeft: {
    zh: '谄媚脏签',
    en: 'Flattery Scrolls',
    format: (v, _m, en) => (Number(v) === 0 ? (en ? 'Purged' : '已清零') : `${v}`),
    tone: v => (Number(v) === 0 ? 'good' : 'warn'),
  },
  rawLeft: {
    zh: '待塑原胚',
    en: 'Raw Blocks',
    format: (v, _m, en) => (Number(v) === 0 ? (en ? 'Molded' : '已压模') : `${v}`),
    tone: v => (Number(v) === 0 ? 'good' : ''),
  },
  gearsMatched: {
    zh: '推理啮合',
    en: 'CoT Gears',
    format: (v, m) => (m.piers != null ? `${v}/${m.piers}` : String(v)),
    tone: (v, m) => (m.piers != null && v === m.piers ? 'good' : ''),
  },
  piers: { zh: '桥墩总数', en: 'Bridge Piers' },
  bridgeSteps: { zh: '推理步数', en: 'Bridge Steps' },
  hacksSmashed: { zh: '砸除假货', en: 'Fakes Smashed' },
  budgetLeft: { zh: '算力余量', en: 'Budget Left' },
  jammedBranch: {
    zh: '分叉路径',
    en: 'Search Branch',
    format: (v, _m, en) => (v ? (en ? 'Dead-End' : '死路待回溯') : (en ? 'Clear' : '畅通')),
    tone: v => (v ? 'warn' : 'good'),
  },
  fakeGearPresent: {
    zh: '步骤验真',
    en: 'Step Audit',
    format: (v, _m, en) => (v ? (en ? 'Fake Gear' : '藏蒙题假货') : (en ? 'Verified' : '真链无伪')),
    tone: v => (v ? 'warn' : 'good'),
  },
  backtracksDone: { zh: '回溯剪枝', en: 'Backtracks' },
  hammerVerified: {
    zh: '铁锤验算',
    en: 'RLVR Check',
    format: (v, _m, en) => (v ? (en ? 'Passed' : '通过') : (en ? 'Pending' : '待敲击')),
    tone: v => (v ? 'good' : 'warn'),
  },
  trojanClean: {
    zh: '木马安检',
    en: 'Trojan Scan',
    format: (v, _m, en) => (v ? (en ? 'Clear' : '已净空') : (en ? 'Detected' : '藏隐患')),
    tone: v => (v ? 'good' : 'warn'),
  },
  schemaMatched: {
    zh: '格式校验',
    en: 'Schema Check',
    format: (v, _m, en) => (v ? (en ? 'Valid' : '通过') : (en ? 'Pending' : '待插槽')),
    tone: v => (v ? 'good' : ''),
  },
  scopeTier: {
    zh: '权限闸刀',
    en: 'MCP Scope',
    format: (v, _m, en) => {
      const n = Number(v);
      if (n === 1) return en ? 'ReadOnly (T1)' : '最小只读(1档)';
      if (n === 2) return en ? 'Scoped (T2)' : '受限派单(2档)';
      return en ? 'Over-Priv (T3)' : '越权全开(3档)';
    },
    tone: v => (Number(v) <= 2 ? 'good' : 'warn'),
  },
  scopeLevel: {
    zh: '权限档位',
    en: 'MCP Scope',
    format: (v, _m, en) => (Number(v) === 1 ? (en ? 'ReadOnly' : '最小只读') : (Number(v) === 2 ? (en ? 'Scoped' : '受限派单') : (en ? 'Admin' : '越权全开'))),
  },
  clarified: {
    zh: '补证追问',
    en: 'Clarify Bell',
    format: (v, _m, en) => (v ? (en ? 'Triggered' : '已触发') : (en ? 'Standby' : '待触发')),
    tone: v => (v ? 'good' : ''),
  },
  orbsRouted: {
    zh: '词球分流',
    en: 'Orbs Routed',
    format: (v, m) => (m.orbsTarget != null ? `${v}/${m.orbsTarget}` : String(v)),
    tone: (v, m) => (m.orbsTarget != null && v >= m.orbsTarget ? 'good' : ''),
  },
  orbsTarget: { zh: '分流目标', en: 'Route Goal' },
  maxHeatPct: {
    zh: '单塔峰值热',
    en: 'Peak Load',
    format: v => `${v}%`,
    tone: v => (Number(v) < 80 ? 'good' : 'warn'),
  },
  maxLoadPct: {
    zh: '单塔峰值热',
    en: 'Peak Load',
    format: v => `${v}%`,
  },
  activeTopK: {
    zh: '激活专家数',
    en: 'Active Top-K',
    format: v => `Top-${v}`,
  },
  visionMerged: {
    zh: '图像切块',
    en: 'Vision Patches',
    format: (v, _m, en) => (v ? (en ? 'Merged' : '已汇流') : (en ? 'Pending' : '待切分')),
    tone: v => (v ? 'good' : ''),
  },
  distillActive: {
    zh: '软标蒸馏',
    en: 'Soft Distill',
    format: (v, _m, en) => (v ? (en ? 'Active' : '已开启') : (en ? 'Pending' : '待开启')),
    tone: v => (v ? 'good' : ''),
  },
  distillScore: { zh: '蒸馏保真度', en: 'Distill Score' },
  outliersLeft: {
    zh: '离群尖峰',
    en: 'Outlier Spikes',
    format: (v, _m, en) => (Number(v) === 0 ? (en ? 'Shielded' : '已护环') : `${v}`),
    tone: v => (Number(v) === 0 ? 'good' : 'warn'),
  },
  outlierProtected: {
    zh: '离群保护',
    en: 'Outlier Shield',
    format: (v, _m, en) => (v ? (en ? 'Protected' : '已套护环') : (en ? 'Exposed' : '裸露')),
    tone: v => (v ? 'good' : 'warn'),
  },
  vramSavedPct: {
    zh: '显存节省',
    en: 'VRAM Saved',
    format: v => `${v}%`,
    tone: v => (Number(v) >= 50 ? 'good' : ''),
  },
};

const COMPOSITE_SKIP_KEYS = new Set([
  'slotLimit',
  'magnetBudget',
  'totalCarriages',
  'activeHeads',
  'relayTarget',
  'piers',
  'orbsTarget',
  'splitChoice',
]);

// ==================== 2. Expressive Distinct Character & Boss SVG Portraits ====================
const SPEAKER_CANONICAL_MAP = {
  xingsuo: 'xingsuo',
  star_shuttle: 'xingsuo',
  gudu: 'gudu',
  owl_kada: 'kada',
  kada: 'kada',
  otter_tuantuan: 'tuantuan',
  tuantuan: 'tuantuan',
  hound_xiuxiu: 'xiuxiu',
  xiuxiu: 'xiuxiu',
  fox_ali: 'fox_ali',
  copper_anvil: 'tongzhen',
  tongzhen: 'tongzhen',
  anvil_dwarf: 'tongzhen',
  miner_rockbeard: 'rockbeard',
  rockbeard: 'rockbeard',
  apothecary_bobo: 'bobo',
  bobo: 'bobo',
  star_elf_lucia: 'luxia',
  luxia: 'luxia',
  forest_elf_sylv: 'syl',
  syl: 'syl',
  crystal_twins: 'iris_shard',
  iris_shard: 'iris_shard',
  king_otto: 'otto',
  otto: 'otto',
  queen_celine: 'celine',
  celine: 'celine',
  captain_yunfan: 'cloudsail',
  cloudsail: 'cloudsail',
  obsidian_golem: 'bastion7',
  bastion7: 'bastion7',
  otter_curator: 'inkclaw',
  inkclaw: 'inkclaw',
  censor_horn: 'censor_horn',
  owl_master: 'chronowl',
  chronowl: 'chronowl',
  boss_token_imp: 'ch01_boss',
  ch01_boss: 'ch01_boss',
  boss_polysemy_jester: 'ch02_boss',
  ch02_boss: 'ch02_boss',
  boss_reverse_automaton: 'ch03_boss',
  ch03_boss: 'ch03_boss',
  boss_astigmatic_cyclops: 'ch04_boss',
  ch04_boss: 'ch04_boss',
  boss_blackout_colossus: 'ch05_boss',
  ch05_boss: 'ch05_boss',
  boss_slag_hoarder: 'ch06_boss',
  ch06_boss: 'ch06_boss',
  boss_fever_parrot: 'ch07_boss',
  ch07_boss: 'ch07_boss',
  boss_abyss_kraken: 'ch08_boss',
  ch08_boss: 'ch08_boss',
  boss_sycophant_knight: 'ch09_boss',
  ch09_boss: 'ch09_boss',
  boss_guessing_lich: 'ch10_boss',
  ch10_boss: 'ch10_boss',
  boss_trojan_galleon: 'ch11_boss',
  ch11_boss: 'ch11_boss',
  boss_overfit_drake: 'ch12_boss',
  ch12_boss: 'ch12_boss',
};

export function buildPortraitSvg(profile, open01 = 0) {
  const bg = profile?.bg || '#233b48';
  const accent = profile?.accent || '#ffcf78';
  const arch = profile?.archetype || 'boy';
  const rawId = String(profile?.id || '').trim();
  const key = SPEAKER_CANONICAL_MAP[rawId] || rawId || arch;
  const mouthVal = Math.max(0, Math.min(1, Number(open01) || 0));
  const isOpen = mouthVal > 0.05;
  const openRy = (1.6 + mouthVal * 4.8).toFixed(2);
  const tongueRy = (0.9 + mouthVal * 2.1).toFixed(2);
  const tongueCy = (44.0 + mouthVal * 1.4).toFixed(2);

  let faceFill = '#ffe5c6';
  let backLayer = '';
  let frontHeadgear = '';
  let earsOrSide = '';
  let eyesSvg = '';
  let noseOrBeard = '';
  let closedSmilePath = `<path d="M26.5 42.5 Q32 46.8 37.5 42.5" fill="none" stroke="#6a2a1e" stroke-width="2.2" stroke-linecap="round"/>`;

  // Default lively eyes with specular catchlight
  const buildStandardEyes = (iris = '#261814', brow = '#5a3826') => (
    `<path d="M22.5 30.2 Q26.2 28.4 29.5 30.0" fill="none" stroke="${brow}" stroke-width="1.6" stroke-linecap="round"/>` +
    `<path d="M34.5 30.0 Q37.8 28.4 41.5 30.2" fill="none" stroke="${brow}" stroke-width="1.6" stroke-linecap="round"/>` +
    `<circle cx="26.2" cy="34.2" r="2.6" fill="${iris}"/><circle cx="27.0" cy="33.3" r="0.9" fill="#ffffff"/>` +
    `<circle cx="37.8" cy="34.2" r="2.6" fill="${iris}"/><circle cx="38.6" cy="33.3" r="0.9" fill="#ffffff"/>` +
    `<ellipse cx="22.0" cy="38.5" rx="2.6" ry="1.4" fill="#ff9682" opacity="0.38"/>` +
    `<ellipse cx="42.0" cy="38.5" rx="2.6" ry="1.4" fill="#ff9682" opacity="0.38"/>`
  );

  if (key === 'xingsuo' || (arch === 'boy' && !key.endsWith('_boss'))) {
    // Boy Xingsuo: layered chestnut hair, brass aviator goggles & red navigator scarf
    backLayer = `<path d="M15 32 C14 17 24 11 33 11 C43 11 50 18 49 32 Z" fill="#6b3e24"/>`;
    frontHeadgear =
      `<path d="M16 28 Q23 19 32 23 Q41 18 48 28 L46 21 Q32 13 18 21 Z" fill="#824c2c"/>` +
      `<rect x="17" y="18.5" width="30" height="5" rx="2.5" fill="#4a2b18"/>` +
      `<circle cx="25.5" cy="20.5" r="5.2" fill="#e5af54" stroke="#8a561c" stroke-width="1.4"/>` +
      `<circle cx="25.5" cy="20.5" r="3.4" fill="#82e8e0"/>` +
      `<circle cx="38.5" cy="20.5" r="5.2" fill="#e5af54" stroke="#8a561c" stroke-width="1.4"/>` +
      `<circle cx="38.5" cy="20.5" r="3.4" fill="#82e8e0"/>` +
      `<path d="M19 48 Q32 54 45 48 L48 58 Q32 62 16 58 Z" fill="#d93b2b"/>` +
      `<polygon points="35,51 42,61 36,62" fill="#f2553f"/>`;
    eyesSvg = buildStandardEyes('#281912', '#5c3520');
    closedSmilePath = `<path d="M26.5 42.2 Q32 47.2 38 42.0" fill="none" stroke="#6b281c" stroke-width="2.3" stroke-linecap="round"/>`;
  } else if (key === 'gudu' || arch === 'spirit') {
    // Gudu: flickering flame crown & big starry eyes
    faceFill = '#ffd468';
    backLayer =
      `<path d="M32 4 C39 13 45 11 47 20 C53 25 53 38 47 47 C42 55 22 55 17 47 C11 38 11 25 17 20 C19 11 25 13 32 4 Z" fill="#ff6a24"/>` +
      `<path d="M32 9 C37 16 42 16 44 24 C48 29 47 40 43 46 C38 52 26 52 21 46 C17 40 16 29 20 24 C22 16 27 16 32 9 Z" fill="#ffa133"/>`;
    eyesSvg =
      `<circle cx="25.5" cy="34.5" r="3.7" fill="#361408"/>` +
      `<polygon points="25.5,31.5 26.3,33.7 28.5,34.5 26.3,35.3 25.5,37.5 24.7,35.3 22.5,34.5 24.7,33.7" fill="#fff8d6"/>` +
      `<circle cx="38.5" cy="34.5" r="3.7" fill="#361408"/>` +
      `<polygon points="38.5,31.5 39.3,33.7 41.5,34.5 39.3,35.3 38.5,37.5 37.7,35.3 35.5,34.5 37.7,33.7" fill="#fff8d6"/>` +
      `<ellipse cx="20.5" cy="39" rx="3" ry="1.6" fill="#ff5424" opacity="0.55"/>` +
      `<ellipse cx="43.5" cy="39" rx="3" ry="1.6" fill="#ff5424" opacity="0.55"/>`;
    closedSmilePath = `<path d="M26 42.5 Q32 48 38 42.5" fill="none" stroke="#611c08" stroke-width="2.4" stroke-linecap="round"/>`;
  } else if (key === 'bastion7') {
    // Obsidian Rune Golem Bastion-7: faceted obsidian armor & glowing rune visor
    faceFill = '#2e384d';
    backLayer = `<polygon points="14,48 16,18 24,10 40,10 48,18 50,48" fill="#1b2233" stroke="#6e88c8" stroke-width="1.4"/>`;
    frontHeadgear =
      `<polygon points="26,13 32,8 38,13 35,23 29,23" fill="#7fe0cf" opacity="0.88"/>` +
      `<rect x="18" y="29" width="28" height="7" rx="3.5" fill="#121826" stroke="#8ad8ff" stroke-width="1.4"/>` +
      `<rect x="21" y="31.2" width="22" height="2.6" rx="1.3" fill="#7fe0cf"/>`;
    eyesSvg = '';
    closedSmilePath = `<path d="M25 43.5 L29 45 L35 45 L39 43.5" fill="none" stroke="#8ad8ff" stroke-width="2" stroke-linecap="round"/>`;
  } else if (key === 'bobo') {
    // Granny Bobo: plum brewmaster hat, silver hair buns & round spectacles
    faceFill = '#ffe3c8';
    earsOrSide = `<circle cx="15.5" cy="35" r="5" fill="#e6e9f0"/><circle cx="48.5" cy="35" r="5" fill="#e6e9f0"/>`;
    frontHeadgear =
      `<path d="M12 26 Q32 20 52 26 L44 20 L34 7 L22 20 Z" fill="#6b2d5c" stroke="#f3a8c8" stroke-width="1.2"/>` +
      `<rect x="27" y="18" width="10" height="4.5" rx="1" fill="#ffcf78"/>`;
    eyesSvg =
      buildStandardEyes('#2e1c24', '#b8bec8') +
      `<circle cx="26.2" cy="34.2" r="4.6" fill="none" stroke="#e5af54" stroke-width="1.4"/>` +
      `<circle cx="37.8" cy="34.2" r="4.6" fill="none" stroke="#e5af54" stroke-width="1.4"/>` +
      `<line x1="30.8" y1="34.2" x2="33.2" y2="34.2" stroke="#e5af54" stroke-width="1.4"/>`;
    closedSmilePath = `<path d="M27 42.5 Q32 46.5 37 42.5" fill="none" stroke="#7a342e" stroke-width="2.1" stroke-linecap="round"/>`;
  } else if (key === 'tongzhen' || key === 'rockbeard' || arch === 'dwarf') {
    // Dwarves Tongzhen / Rockbeard: riveted forge helmet & thick braided beard
    const beardCol = key === 'rockbeard' ? '#9e683c' : '#c85a28';
    faceFill = '#f8cfa8';
    eyesSvg =
      `<path d="M21 30.2 L30 31.2" stroke="${beardCol}" stroke-width="2.6" stroke-linecap="round"/>` +
      `<path d="M43 30.2 L34 31.2" stroke="${beardCol}" stroke-width="2.6" stroke-linecap="round"/>` +
      `<circle cx="26.2" cy="34.2" r="2.3" fill="#24160e"/><circle cx="37.8" cy="34.2" r="2.3" fill="#24160e"/>`;
    noseOrBeard =
      `<path d="M17 40 Q32 45 47 40 L44 56 Q32 62 20 56 Z" fill="${beardCol}"/>` +
      `<rect x="25" y="52" width="4.5" height="3" rx="1" fill="#e5af54"/>` +
      `<rect x="34.5" y="52" width="4.5" height="3" rx="1" fill="#e5af54"/>` +
      `<circle cx="32" cy="37.5" r="2.8" fill="#ea9e74"/>`;
    frontHeadgear =
      `<path d="M15 27 C15 13 49 13 49 27 Z" fill="#5b6675" stroke="#e5af54" stroke-width="1.8"/>` +
      `<rect x="14" y="24.5" width="36" height="4" rx="2" fill="#c98e3c"/>` +
      (key === 'rockbeard'
        ? `<circle cx="32" cy="19" r="3.6" fill="#ffdf7a" stroke="#7a4c18" stroke-width="1.3"/>`
        : `<polygon points="28,17 36,17 34,22 30,22" fill="#ffcf78"/>`);
    closedSmilePath = `<path d="M27 42.5 Q32 45.8 37 42.5" fill="none" stroke="#fff0d8" stroke-width="2.1" stroke-linecap="round"/>`;
  } else if (key === 'luxia' || key === 'syl' || key === 'iris_shard' || arch === 'elf') {
    // Elves Luxia / Syl / Crystal Twins: long pointed ears, flowing locks & starlight tiara
    const hairCol = key === 'syl' ? '#2c785c' : (key === 'iris_shard' ? '#46b8b0' : '#4a62a8');
    faceFill = '#ffebd6';
    backLayer = `<path d="M16 52 L17 22 C19 12 45 12 47 22 L48 52 Z" fill="${hairCol}"/>`;
    earsOrSide =
      `<polygon points="7,31 18,28 17,38" fill="${faceFill}" stroke="#e2b996" stroke-width="1"/>` +
      `<polygon points="57,31 46,28 47,38" fill="${faceFill}" stroke="#e2b996" stroke-width="1"/>`;
    frontHeadgear =
      `<path d="M18 28 Q25 19 32 24 Q39 19 46 28 L45 19 Q32 12 19 19 Z" fill="${hairCol}"/>` +
      `<path d="M20 23 Q32 16 44 23" fill="none" stroke="#ffe08a" stroke-width="1.8"/>` +
      `<polygon points="32,14 34.2,19 32,23.2 29.8,19" fill="#9ff7ec"/>`;
    eyesSvg = buildStandardEyes('#1d4b58', hairCol);
    closedSmilePath = `<path d="M27.5 42.5 Q32 45.8 36.5 42.5" fill="none" stroke="#8a3c34" stroke-width="2" stroke-linecap="round"/>`;
  } else if (key === 'otto') {
    // King Otto: 3-pointed golden crown with ruby gems & royal beard
    faceFill = '#fbd7b5';
    frontHeadgear =
      `<polygon points="16,26 18,11 26,20 32,8 38,20 46,11 48,26" fill="#ffca52" stroke="#9e6414" stroke-width="1.4"/>` +
      `<circle cx="32" cy="18" r="2.2" fill="#e63b4a"/><circle cx="22" cy="20" r="1.6" fill="#4aa8ff"/><circle cx="42" cy="20" r="1.6" fill="#4aa8ff"/>`;
    noseOrBeard =
      `<path d="M20 43 Q32 48 44 43 L41 55 Q32 59 23 55 Z" fill="#8c5a32"/>` +
      `<path d="M24 41 Q28 39 32 41.2 Q36 39 40 41" fill="none" stroke="#6a4020" stroke-width="2.2" stroke-linecap="round"/>`;
    eyesSvg = buildStandardEyes('#261a14', '#6a4020');
    closedSmilePath = `<path d="M27.5 43.2 Q32 46.2 36.5 43.2" fill="none" stroke="#ffe5b8" stroke-width="2" stroke-linecap="round"/>`;
  } else if (key === 'celine') {
    // Queen Celine: regal updo, jeweled diadem & pearl drops
    faceFill = '#ffead6';
    backLayer = `<circle cx="32" cy="17" r="11" fill="#4a2e4b"/><path d="M17 34 C17 19 47 19 47 34 Z" fill="#4a2e4b"/>`;
    earsOrSide = `<circle cx="16.5" cy="39" r="2.1" fill="#fff5e4"/><circle cx="47.5" cy="39" r="2.1" fill="#fff5e4"/>`;
    frontHeadgear =
      `<path d="M19 24 L25 16 L32 11 L39 16 L45 24 Z" fill="#ffe094" stroke="#b88428" stroke-width="1.2"/>` +
      `<polygon points="32,13 34.4,18 32,22 29.6,18" fill="#c98cff"/>`;
    eyesSvg = buildStandardEyes('#332042', '#4a2e4b');
    closedSmilePath = `<path d="M27.5 42.4 Q32 45.6 36.5 42.4" fill="none" stroke="#9e3648" stroke-width="2.1" stroke-linecap="round"/>`;
  } else if (key === 'cloudsail' || arch === 'royal') {
    // Commodore Yunfan / Cloudsail: admiral naval cap with compass crest & silver beard
    faceFill = '#f8d6b4';
    frontHeadgear =
      `<path d="M12 25 Q32 10 52 25 L47 28 L17 28 Z" fill="#1d3856" stroke="#ffcf78" stroke-width="1.5"/>` +
      `<circle cx="32" cy="20" r="3.2" fill="#ffcf78"/>`;
    noseOrBeard = `<path d="M21 44 Q32 48 43 44 L39 54 Q32 57 25 54 Z" fill="#d9e0ea"/>`;
    eyesSvg = buildStandardEyes('#1e2836', '#b8c4d4');
    closedSmilePath = `<path d="M27 42.6 Q32 45.6 37 42.6" fill="none" stroke="#6b3428" stroke-width="2.1" stroke-linecap="round"/>`;
  } else if (key === 'chronowl' || key === 'kada') {
    // Owls Master Gewu / Kada: ear-tufts, spectacles & golden diamond beak
    const feather = key === 'kada' ? '#9e7440' : '#6c5882';
    faceFill = key === 'kada' ? '#ebd2a6' : '#d8cee8';
    earsOrSide =
      `<polygon points="14,13 24,22 17,28" fill="${feather}"/>` +
      `<polygon points="50,13 40,22 47,28" fill="${feather}"/>`;
    eyesSvg =
      `<circle cx="25.5" cy="33.5" r="5.6" fill="#fff6d8" stroke="#c89236" stroke-width="1.8"/>` +
      `<circle cx="25.5" cy="33.5" r="2.6" fill="#281a10"/>` +
      `<circle cx="38.5" cy="33.5" r="5.6" fill="#fff6d8" stroke="#c89236" stroke-width="1.8"/>` +
      `<circle cx="38.5" cy="33.5" r="2.6" fill="#281a10"/>` +
      `<line x1="31.1" y1="33.5" x2="32.9" y2="33.5" stroke="#c89236" stroke-width="1.8"/>`;
    noseOrBeard = `<polygon points="32,35.5 35.5,39.5 32,42.5 28.5,39.5" fill="#f5a623" stroke="#8a5210" stroke-width="1"/>`;
    closedSmilePath = `<path d="M27.5 44.2 Q32 46.8 36.5 44.2" fill="none" stroke="#5a3618" stroke-width="1.9" stroke-linecap="round"/>`;
  } else if (key === 'inkclaw' || key === 'tuantuan') {
    // Otters Inkclaw / Tuantuan: round otter ears, cream muzzle & whiskers
    faceFill = key === 'inkclaw' ? '#8c6b52' : '#a87e5e';
    earsOrSide =
      `<circle cx="17" cy="24" r="5.2" fill="${faceFill}" stroke="#5a3e2b" stroke-width="1.3"/>` +
      `<circle cx="47" cy="24" r="5.2" fill="${faceFill}" stroke="#5a3e2b" stroke-width="1.3"/>`;
    noseOrBeard =
      `<ellipse cx="28.5" cy="39.5" rx="4.6" ry="3.4" fill="#fff0d8"/>` +
      `<ellipse cx="35.5" cy="39.5" rx="4.6" ry="3.4" fill="#fff0d8"/>` +
      `<polygon points="32,35.8 34.6,37.8 32,39.8 29.4,37.8" fill="#2b1a14"/>` +
      `<line x1="15" y1="38" x2="23" y2="39" stroke="#fff4e2" stroke-width="1.4" stroke-linecap="round"/>` +
      `<line x1="15" y1="41.5" x2="23" y2="41" stroke="#fff4e2" stroke-width="1.4" stroke-linecap="round"/>` +
      `<line x1="49" y1="38" x2="41" y2="39" stroke="#fff4e2" stroke-width="1.4" stroke-linecap="round"/>` +
      `<line x1="49" y1="41.5" x2="41" y2="41" stroke="#fff4e2" stroke-width="1.4" stroke-linecap="round"/>`;
    frontHeadgear = key === 'inkclaw'
      ? `<rect x="23" y="16" width="18" height="6" rx="2" fill="#1e4854" stroke="#7fe0cf" stroke-width="1.2"/>`
      : `<polygon points="41,20 46,17 45,23" fill="#7fe0cf"/>`;
    eyesSvg = buildStandardEyes('#1e1410', '#4d3424');
    closedSmilePath = `<path d="M28 43.2 Q32 46.2 36 43.2" fill="none" stroke="#4d261b" stroke-width="2" stroke-linecap="round"/>`;
  } else if (key === 'censor_horn') {
    // Goat Sage Ironhorn: curved alpine horns & goatee
    faceFill = '#efe6d5';
    frontHeadgear =
      `<path d="M23 22 C16 11 9 16 12 25" fill="none" stroke="#c89e5c" stroke-width="3.4" stroke-linecap="round"/>` +
      `<path d="M41 22 C48 11 55 16 52 25" fill="none" stroke="#c89e5c" stroke-width="3.4" stroke-linecap="round"/>`;
    noseOrBeard = `<polygon points="28,48 36,48 32,59" fill="#cfc4b0"/>`;
    eyesSvg = buildStandardEyes('#261d14', '#8c7d65');
  } else if (key === 'xiuxiu' || key === 'fox_ali' || arch === 'animal') {
    // Hound Xiuxiu / Fox Ali
    const isFox = key === 'fox_ali';
    faceFill = isFox ? '#ee7b48' : '#d69862';
    earsOrSide = isFox
      ? `<polygon points="15,12 25,23 15,28" fill="#e05a2b"/><polygon points="49,12 39,23 49,28" fill="#e05a2b"/>`
      : `<ellipse cx="15.5" cy="36" rx="4.8" ry="10" fill="#7a4824"/><ellipse cx="48.5" cy="36" rx="4.8" ry="10" fill="#7a4824"/>`;
    noseOrBeard =
      `<ellipse cx="32" cy="40" rx="7" ry="4.5" fill="#fff2de"/>` +
      `<circle cx="32" cy="37.5" r="2.6" fill="${isFox ? '#261410' : '#d89b3c'}"/>`;
    eyesSvg = buildStandardEyes('#24150e', '#68381c');
  } else {
    // ==================== 12 Distinct Chapter Bosses ====================
    faceFill = '#4b2533';
    eyesSvg =
      `<polygon points="21,31 29.5,33.5 23,36" fill="#ffcf78"/>` +
      `<polygon points="43,31 34.5,33.5 41,36" fill="#ffcf78"/>`;
    closedSmilePath =
      `<path d="M24.5 43.2 Q32 47.2 39.5 41.8" fill="none" stroke="#ffcf78" stroke-width="2.2" stroke-linecap="round"/>` +
      `<polygon points="35.5,43.2 37.8,43.0 36.6,46.2" fill="#fff6e0"/>`;

    if (key === 'ch01_boss') {
      // Curved red devil horns & scrap-iron jaw
      faceFill = '#6e2226';
      frontHeadgear =
        `<path d="M22 23 C14 14 12 7 19 8 C19 13 22 17 26 21 Z" fill="#ff5442" stroke="#ffb39e" stroke-width="1"/>` +
        `<path d="M42 23 C50 14 52 7 45 8 C45 13 42 17 38 21 Z" fill="#ff5442" stroke="#ffb39e" stroke-width="1"/>`;
      noseOrBeard = `<rect x="23" y="47.5" width="18" height="3.5" rx="1.5" fill="#363c48" stroke="#9ea8b8" stroke-width="0.9"/>`;
    } else if (key === 'ch02_boss') {
      // Two-pronged jester cap with golden bells
      faceFill = '#562458';
      frontHeadgear =
        `<path d="M17 25 C12 13 9 13 11 19 L25 22 L32 14 L39 22 L53 19 C55 13 52 13 47 25 Z" fill="#d94ef2" stroke="#ffd878" stroke-width="1.2"/>` +
        `<circle cx="11" cy="19" r="2.5" fill="#ffcf58"/><circle cx="53" cy="19" r="2.5" fill="#ffcf58"/>`;
    } else if (key === 'ch03_boss') {
      // Inverted brass wind-up key & bronze clockwork faceplate
      faceFill = '#5c3824';
      frontHeadgear =
        `<rect x="30.5" y="10" width="3" height="12" fill="#ffbe55"/>` +
        `<circle cx="27.5" cy="11" r="3.2" fill="none" stroke="#ffbe55" stroke-width="2"/>` +
        `<circle cx="36.5" cy="11" r="3.2" fill="none" stroke="#ffbe55" stroke-width="2"/>`;
      eyesSvg =
        `<circle cx="26" cy="34" r="3.6" fill="none" stroke="#ffd078" stroke-width="1.8"/><circle cx="26" cy="34" r="1.3" fill="#ff6e48"/>` +
        `<circle cx="38" cy="34" r="3.6" fill="none" stroke="#ffd078" stroke-width="1.8"/><circle cx="38" cy="34" r="1.3" fill="#ff6e48"/>`;
    } else if (key === 'ch04_boss') {
      // Astigmatic Cyclops: one huge glaring central eye
      faceFill = '#353e52';
      frontHeadgear = `<path d="M15 30 Q32 8 49 30 L45 21 Q32 12 19 21 Z" fill="#1e2534"/>`;
      eyesSvg =
        `<circle cx="32" cy="33" r="6.8" fill="#fff4d6" stroke="#ff7e6b" stroke-width="2"/>` +
        `<circle cx="32" cy="33" r="2.8" fill="#ff4838"/>`;
    } else if (key === 'ch05_boss') {
      // Ice Colossus: jagged frost crystal crown
      faceFill = '#28466e';
      frontHeadgear =
        `<polygon points="17,25 20,11 26,21 32,7 38,21 44,11 47,25" fill="#8ad4ff" stroke="#dff4ff" stroke-width="1.1"/>`;
    } else if (key === 'ch06_boss') {
      // Slag Hoarder: minecart helmet overflowing with purple poison crystals
      faceFill = '#483b28';
      earsOrSide = `<polygon points="9,33 17,29 17,37" fill="#6a7d34"/><polygon points="55,33 47,29 47,37" fill="#6a7d34"/>`;
      frontHeadgear =
        `<polygon points="24,18 28,10 33,17 37,11 41,19" fill="#c98aff"/>` +
        `<path d="M15 26 L18 17 L46 17 L49 26 Z" fill="#525a66" stroke="#c89b4c" stroke-width="1.3"/>`;
    } else if (key === 'ch07_boss') {
      // Fever Repeat Parrot: flame/ice crest & curved hooked beak
      faceFill = '#782838';
      frontHeadgear =
        `<polygon points="26,21 24,8 31,18" fill="#7fe0cf"/>` +
        `<polygon points="31,20 33,6 37,18" fill="#ff884d"/>` +
        `<polygon points="36,21 42,10 40,21" fill="#ff5468"/>`;
      noseOrBeard = `<path d="M29 36 Q36 35 35 42 Q31 43 29 39 Z" fill="#ffca48" stroke="#8a4c10" stroke-width="1"/>`;
    } else if (key === 'ch08_boss') {
      // Abyssal Fog Kraken: cephalopod dome & curling side tentacles
      faceFill = '#1f4f5c';
      frontHeadgear = `<path d="M17 28 C16 11 48 11 47 28 Z" fill="#2a6f7e" stroke="#7fe0cf" stroke-width="1.2"/>`;
      earsOrSide =
        `<path d="M16 42 C10 44 10 52 16 53" fill="none" stroke="#5ed6c8" stroke-width="3" stroke-linecap="round"/>` +
        `<path d="M48 42 C54 44 54 52 48 53" fill="none" stroke="#5ed6c8" stroke-width="3" stroke-linecap="round"/>`;
    } else if (key === 'ch09_boss') {
      // Sycophant Dark Baron: plumed top-hat & monocle
      faceFill = '#4b2d5c';
      frontHeadgear =
        `<rect x="21" y="9" width="22" height="14" rx="2" fill="#231430" stroke="#c98cff" stroke-width="1.2"/>` +
        `<rect x="15" y="22" width="34" height="3.5" rx="1.7" fill="#231430" stroke="#e8b85c" stroke-width="1"/>` +
        `<path d="M42 18 Q51 11 49 22" fill="#e88cff"/>`;
      eyesSvg += `<circle cx="38.2" cy="33.8" r="4.8" fill="none" stroke="#ffd878" stroke-width="1.3"/>`;
    } else if (key === 'ch10_boss') {
      // Guessing Bone Lich: skull brow, bone cheekbones & emerald eye sockets
      faceFill = '#d8dfd0';
      frontHeadgear = `<polygon points="18,24 22,12 28,20 32,10 36,20 42,12 46,24" fill="#3b5e3e" stroke="#9cf08a" stroke-width="1.2"/>`;
      eyesSvg =
        `<circle cx="26" cy="34" r="3.8" fill="#18261a"/><circle cx="26" cy="34" r="1.8" fill="#7aff8a"/>` +
        `<circle cx="38" cy="34" r="3.8" fill="#18261a"/><circle cx="38" cy="34" r="1.8" fill="#7aff8a"/>`;
      closedSmilePath = `<path d="M25 43.5 L39 43.5 M28 41.8 L28 45.2 M32 41.8 L32 45.2 M36 41.8 L36 45.2" stroke="#2c3e2e" stroke-width="1.6" stroke-linecap="round"/>`;
    } else if (key === 'ch11_boss') {
      // Trojan Wooden Horse Crate: segmented horse mane crest & riveted timber-brass armored snout
      faceFill = '#704428';
      frontHeadgear =
        `<path d="M29 7 L35 7 L37 22 L27 22 Z" fill="#d94436" stroke="#ffcf78" stroke-width="1.2"/>` +
        `<polygon points="18,23 22,14 26,23" fill="#8c5430"/><polygon points="46,23 42,14 38,23" fill="#8c5430"/>`;
      noseOrBeard =
        `<rect x="22" y="36.5" width="20" height="8" rx="2.5" fill="#54321c" stroke="#e5af54" stroke-width="1.3"/>` +
        `<circle cx="27.5" cy="40.5" r="1.3" fill="#ffcf78"/><circle cx="36.5" cy="40.5" r="1.3" fill="#ffcf78"/>`;
      closedSmilePath = `<path d="M25 46.8 L39 46.8" stroke="#ffcf78" stroke-width="2" stroke-linecap="round"/>`;
    } else {
      // ch12_boss Overfit Wyvern / Dragon: swept bronze dragon horns, forehead scales & fiery nostrils
      faceFill = '#7a3418';
      frontHeadgear =
        `<path d="M23 23 C14 15 10 8 15 6 C18 12 22 15 27 20 Z" fill="#e5af54" stroke="#fff0c2" stroke-width="1"/>` +
        `<path d="M41 23 C50 15 54 8 49 6 C46 12 42 15 37 20 Z" fill="#e5af54" stroke="#fff0c2" stroke-width="1"/>` +
        `<polygon points="32,17 35,22 32,26 29,22" fill="#ffad42"/>`;
      noseOrBeard =
        `<circle cx="28.5" cy="39.5" r="1.5" fill="#ffcf68"/>` +
        `<circle cx="35.5" cy="39.5" r="1.5" fill="#ffcf68"/>`;
    }
  }

  return (
    `<svg viewBox="0 0 64 64" aria-hidden="true">` +
    `<rect width="64" height="64" rx="32" fill="${bg}"/>` +
    `<circle cx="32" cy="32" r="29.5" fill="none" stroke="${accent}" stroke-opacity="0.32" stroke-width="1.4"/>` +
    backLayer +
    earsOrSide +
    `<circle cx="32" cy="36.5" r="15" fill="${faceFill}"/>` +
    eyesSvg +
    noseOrBeard +
    `<g data-mouth-closed="1" style="opacity:${isOpen ? 0 : 1}">${closedSmilePath}</g>` +
    `<g data-mouth-open="1" style="opacity:${isOpen ? 1 : 0}">` +
      `<ellipse data-mouth="1" cx="32" cy="43.4" rx="4.5" ry="${openRy}" fill="#451316"/>` +
      `<ellipse data-mouth-tongue="1" cx="32" cy="${tongueCy}" rx="2.8" ry="${tongueRy}" fill="#ec746c"/>` +
    `</g>` +
    frontHeadgear +
    `</svg>`
  );
}

function buildStarSvg(filled) {
  const fill = filled ? '#ffcf78' : 'rgba(255,235,190,0.20)';
  return `<svg class="tc-camp-star-svg" viewBox="0 0 24 24" aria-hidden="true"><polygon points="12,2 15.1,8.3 22,9.3 17,14.1 18.2,21 12,17.7 5.8,21 7,14.1 2,9.3 8.9,8.3" fill="${fill}"/></svg>`;
}

function buildChapterEmblemSvg(chNum) {
  const icons = [
    `<rect x="5" y="6" width="14" height="12" rx="2" fill="none" stroke="#ffcf78" stroke-width="2"/><line x1="12" y1="6" x2="12" y2="18" stroke="#7fe0cf" stroke-width="2"/>`,
    `<circle cx="12" cy="12" r="7" fill="none" stroke="#7fe0cf" stroke-width="2"/><polygon points="12,6 14.5,12 12,18 9.5,12" fill="#ffcf78"/>`,
    `<circle cx="12" cy="12" r="6.5" fill="none" stroke="#ffcf78" stroke-width="2"/><polyline points="12,8 12,12 15.5,13.5" fill="none" stroke="#7fe0cf" stroke-width="2" stroke-linecap="round"/>`,
    `<polygon points="12,4 20,18 4,18" fill="none" stroke="#7fe0cf" stroke-width="2"/><line x1="12" y1="10" x2="19" y2="14" stroke="#ffcf78" stroke-width="1.8"/>`,
    `<rect x="7" y="4" width="10" height="16" rx="2" fill="none" stroke="#ffcf78" stroke-width="2"/><line x1="7" y1="9" x2="17" y2="9" stroke="#7fe0cf" stroke-width="1.8"/><line x1="7" y1="14" x2="17" y2="14" stroke="#7fe0cf" stroke-width="1.8"/>`,
    `<path d="M4 7 Q12 19 20 7" fill="none" stroke="#7fe0cf" stroke-width="2"/><circle cx="12" cy="13" r="3" fill="#ffcf78"/>`,
    `<circle cx="12" cy="12" r="7" fill="none" stroke="#ffcf78" stroke-width="2"/><circle cx="12" cy="12" r="3" fill="#7fe0cf"/>`,
    `<ellipse cx="12" cy="9" rx="7" ry="4" fill="none" stroke="#ffcf78" stroke-width="2"/><path d="M12 13 L12 19 M9 17 L12 20 L15 17" fill="none" stroke="#7fe0cf" stroke-width="1.8" stroke-linecap="round"/>`,
    `<line x1="5" y1="9" x2="19" y2="9" stroke="#ffcf78" stroke-width="2"/><polygon points="12,9 16,18 8,18" fill="none" stroke="#7fe0cf" stroke-width="1.8"/>`,
    `<circle cx="9" cy="12" r="4" fill="none" stroke="#ffcf78" stroke-width="2"/><circle cx="16" cy="12" r="3.5" fill="none" stroke="#7fe0cf" stroke-width="2"/>`,
    `<path d="M12 4 L19 7 V13 C19 17 15.5 19.5 12 21 C8.5 19.5 5 17 5 13 V7 Z" fill="none" stroke="#7fe0cf" stroke-width="2"/><circle cx="12" cy="12" r="2.3" fill="#ffcf78"/>`,
    `<polygon points="12,3 14.8,9.2 21,12 14.8,14.8 12,21 9.2,14.8 3,12 9.2,9.2" fill="none" stroke="#ffcf78" stroke-width="2"/>`,
  ];
  const inner = icons[(Math.max(1, Number(chNum) || 1) - 1) % icons.length];
  return `<svg class="tc-camp-emblem-svg" viewBox="0 0 24 24" aria-hidden="true">${inner}</svg>`;
}

export function createCampaignUI({
  container = null,
  store = null,
  miniGame3D = null,
  dialogueBank = null,
  audio = null,
  population = null,
  miniModelStudio = null,
  onOpenMiniStudio = null,
  getLang = () => 'zh-CN',
  getTier = () => 't1',
  onNavigateDest = null,
  onCampaignReward = null,
} = {}) {
  const campaignStore = store || createCampaignStore();
  let session = createChapterSession(campaignStore.getState().activeChapterId || 'ch01', {
    lang: getLang(),
    tier: getTier(),
  });
  let visible = true;
  let atlasOpen = false;
  let currentSpeakerId = session.chapter.mentorId;
  let currentBubbleText = '';
  let fallbackMouthTimer = null;
  let lastCompactMode = isCompactTouchViewport();

  const hostEl = container || (typeof document !== 'undefined' ? document.body : null);
  const rootEl = typeof document !== 'undefined' ? document.createElement('div') : null;
  if (rootEl && hostEl) {
    rootEl.className = 'tc-camp-root';
    hostEl.appendChild(rootEl);
  }

  function resolveCharacter(speakerId) {
    const base = DEFAULT_CHARACTER_ROSTER[speakerId] || DEFAULT_CHARACTER_ROSTER.gudu;
    const ext = typeof dialogueBank?.getCharacterProfile === 'function'
      ? dialogueBank.getCharacterProfile(speakerId)
      : (dialogueBank?.CHARACTER_PROFILES || dialogueBank?.characters)?.[speakerId];
    if (!ext) return base;
    return {
      ...base,
      ...ext,
      id: ext.id || base.id || speakerId,
      role: ext.role || ext.group || base.role,
      name: ext.name || base.name,
      title: ext.title || base.title,
      archetype: ext.archetype || base.archetype,
      accent: ext.accent || ext.avatar?.accent || base.accent,
      bg: ext.bg || ext.avatar?.bg || base.bg,
    };
  }

  function resolveBossDisplayName(chapter, lang) {
    const prof = resolveCharacter(chapter.bossId);
    const fromProf = localizeText(prof?.name, lang);
    if (fromProf) return fromProf;
    return localizeText(chapter.bossName, lang) || localizeText(DEFAULT_CHARACTER_ROSTER[chapter.bossId]?.name, lang);
  }

  function extractBubble(entry, fallbackSpeakerId, fallbackCueKey, lang) {
    if (entry && typeof entry === 'object' && (entry.cueKey || entry.speakerId || entry.zh || entry.text)) {
      return {
        speakerId: entry.speakerId || fallbackSpeakerId,
        cueKey: entry.cueKey || fallbackCueKey,
        gesture: entry.gesture || null,
        text: localizeText(entry, lang),
      };
    }
    return {
      speakerId: fallbackSpeakerId,
      cueKey: fallbackCueKey,
      gesture: null,
      text: localizeText(entry, lang),
    };
  }

  function resolveChapterLines(chapterId, key) {
    const ch = getCampaignChapter(chapterId);
    const extChapters = dialogueBank?.CHAPTER_DIALOGUES || dialogueBank?.chapters || null;
    const extVal = extChapters?.[ch.id]?.[key];
    return extVal !== undefined ? extVal : ch.fallbackDialogue[key];
  }

  function setPortraitMouth(open01) {
    const clamped = Math.max(0, Math.min(1, Number(open01) || 0));
    if (rootEl) {
      const closedEl = rootEl.querySelector('[data-mouth-closed="1"]');
      const openGroupEl = rootEl.querySelector('[data-mouth-open="1"]');
      const mouthEl = rootEl.querySelector('[data-mouth="1"]');
      const tongueEl = rootEl.querySelector('[data-mouth-tongue="1"]');
      const speaking = clamped > 0.05;
      if (closedEl) closedEl.style.opacity = speaking ? '0' : '1';
      if (openGroupEl) openGroupEl.style.opacity = speaking ? '1' : '0';
      if (mouthEl) {
        mouthEl.setAttribute('ry', (1.6 + clamped * 4.8).toFixed(2));
      }
      if (tongueEl) {
        tongueEl.setAttribute('ry', (0.9 + clamped * 2.1).toFixed(2));
        tongueEl.setAttribute('cy', (44.0 + clamped * 1.4).toFixed(2));
      }
    }
    population?.setVoiceMouth?.(currentSpeakerId, clamped);
  }

  function stopFallbackMouth() {
    if (fallbackMouthTimer) {
      clearInterval(fallbackMouthTimer);
      fallbackMouthTimer = null;
    }
    setPortraitMouth(0);
  }

  function speakLine(cueKey, speakerId, text, gesture = null) {
    stopFallbackMouth();
    currentSpeakerId = speakerId;
    currentBubbleText = String(text || '');
    const profile = resolveCharacter(speakerId);
    const lang = getLang();

    population?.triggerSpeakerGesture?.(speakerId, gesture || (session.beat === 'boss_duel' ? 'taunt' : 'talk'));

    if (audio && typeof audio.playVoiceCue === 'function') {
      audio.playVoiceCue(cueKey, {
        speakerId,
        archetype: profile.archetype,
        text: currentBubbleText,
        lang,
        onMouth: open01 => setPortraitMouth(open01),
        onEnd: () => setPortraitMouth(0),
      });
    } else {
      audio?.npcChime?.(profile.role === 'boss' ? 'point' : 'explain');
      if (typeof setInterval === 'function' && rootEl) {
        let tick = 0;
        fallbackMouthTimer = setInterval(() => {
          tick += 1;
          if (tick > 14) {
            stopFallbackMouth();
          } else {
            const env = 0.25 + 0.65 * Math.abs(Math.sin(tick * 1.15));
            setPortraitMouth(env);
          }
        }, 85);
      }
    }
  }

  function getActiveDialogueSpec() {
    const lang = getLang();
    const ch = session.chapter;
    const beat = session.beat;

    if (beat === 'mentor_intro') {
      if (session.toyPoked) {
        const reactRaw = resolveChapterLines(ch.id, 'toyReaction');
        const reactItem = Array.isArray(reactRaw) ? reactRaw[0] : (reactRaw || resolveChapterLines(ch.id, 'toyAfter'));
        return extractBubble(reactItem, ch.mentorId, `${ch.id}_toyReaction_0`, lang);
      }
      const raw = resolveChapterLines(ch.id, 'mentorIntro');
      const arr = Array.isArray(raw) ? raw : [raw];
      const item = arr[Math.min(session.dialogueCursor, arr.length - 1)] || resolveChapterLines(ch.id, 'toyPrompt');
      return extractBubble(item, ch.mentorId, `${ch.id}_mentorIntro_${session.dialogueCursor}`, lang);
    }

    if (beat === 'companion_brief') {
      const raw = resolveChapterLines(ch.id, 'companionBrief');
      const arr = Array.isArray(raw) ? raw : [raw];
      const item = arr[Math.min(session.dialogueCursor, arr.length - 1)];
      return extractBubble(item, ch.companionId, `${ch.id}_companionBrief_${session.dialogueCursor}`, lang);
    }

    if (beat === 'stage_play') {
      const raw = resolveChapterLines(ch.id, 'stageTips');
      const item = Array.isArray(raw)
        ? raw[session.stageIndex - 1]
        : (raw?.[`stage${session.stageIndex}`] || ch.stages[session.stageIndex - 1].goalText);
      return extractBubble(item, ch.companionId, `${ch.id}_stageCheers_stage${session.stageIndex}`, lang);
    }

    if (beat === 'mentor_debrief') {
      const debrief = buildMentorDebriefReceipt(session, lang);
      if (session.dialogueCursor === 0) {
        return {
          speakerId: ch.mentorId,
          cueKey: `${ch.id}_mentorDebrief_0`,
          gesture: 'Interact',
          text: debrief.telemetryLine,
        };
      }
      const raw = resolveChapterLines(ch.id, 'mentorDebrief');
      const item = Array.isArray(raw) ? raw[0] : raw;
      return extractBubble(item, ch.mentorId, `${ch.id}_mentorDebrief_1`, lang);
    }

    if (beat === 'boss_duel') {
      const bs = session.bossState;
      const wIdx = Math.max(0, Math.min(2, bs.waveIndex - 1));
      const wave = ch.bossWaves[wIdx];
      if (bs.lastOutcome && !bs.lastOutcome.correct) {
        return {
          speakerId: ch.bossId,
          cueKey: `${ch.id}_bossWaveTaunts_wave${bs.waveIndex}`,
          gesture: 'Hit',
          text: bs.lastOutcome.consequence,
        };
      }
      const extWaves = resolveChapterLines(ch.id, 'bossWaves');
      const extItem = Array.isArray(extWaves) ? extWaves[wIdx] : null;
      return extractBubble(extItem || wave.bossTaunt, ch.bossId, `${ch.id}_bossWaveTaunts_wave${bs.waveIndex}`, lang);
    }

    // chapter_clear
    const rawDefeat = resolveChapterLines(ch.id, 'bossDefeat');
    const defeatItem = Array.isArray(rawDefeat) ? rawDefeat[0] : rawDefeat;
    return extractBubble(defeatItem, ch.mentorId, `${ch.id}_bossDefeat_0`, lang);
  }

  function sync3DAndPopulation() {
    session.resolvedBossName = resolveBossDisplayName(session.chapter, getLang());
    miniGame3D?.mount?.(session.chapter.engineId, { session, lang: getLang() });
    if (session.beat === 'boss_duel') {
      population?.setActiveBossActor?.(session.chapter.bossId, {
        active: true,
        hp: session.bossState.bossHp,
        waveIndex: session.bossState.waveIndex,
      });
    } else if (session.beat === 'chapter_clear') {
      population?.setActiveBossActor?.(session.chapter.bossId, { active: false, defeated: true });
    } else {
      population?.setActiveBossActor?.(null, { active: false });
    }
  }

  function humanizeFallbackKey(rawKey, en) {
    const words = String(rawKey || '')
      .replace(/([a-z])([A-Z])/g, '$1 $2')
      .replace(/_/g, ' ')
      .trim();
    return en ? (words.charAt(0).toUpperCase() + words.slice(1)) : '运行指标';
  }

  function formatMetricChips() {
    const m = session.stageState?.metrics || {};
    const en = getLang() === 'en';
    const chips = [];
    for (const [k, v] of Object.entries(m)) {
      if (COMPOSITE_SKIP_KEYS.has(k) && Object.keys(m).length > 3) continue;
      const spec = METRIC_LABELS[k];
      const label = spec ? (en ? spec.en : spec.zh) : humanizeFallbackKey(k, en);
      let valStr;
      if (spec && typeof spec.format === 'function') {
        valStr = spec.format(v, m, en);
      } else if (typeof v === 'boolean') {
        valStr = v ? (en ? 'Ready' : '已就绪') : (en ? 'Pending' : '待触发');
      } else {
        valStr = String(v);
      }
      const tone = spec && typeof spec.tone === 'function' ? spec.tone(v, m) : '';
      const toneCls = tone === 'good' ? ' is-good' : (tone === 'warn' ? ' is-warn' : '');
      chips.push(`<span class="tc-camp-metric-chip${toneCls}">${escapeHtml(label)} ${escapeHtml(valStr)}</span>`);
      if (chips.length >= 4) break;
    }
    return chips.join('');
  }

  function renderDeckHtml() {
    const lang = getLang();
    const en = lang === 'en';
    const touch = isCompactTouchViewport();
    const ch = session.chapter;
    const beat = session.beat;

    if (beat === 'mentor_intro') {
      return (
        `<div class="tc-camp-deck-head">` +
        `<span class="tc-camp-stage-tag">${en ? 'Beat 1 · 3D Mini-Toy' : '第一拍 · 动手试教具'}</span>` +
        `</div>` +
        `<div class="tc-camp-goal">${escapeHtml(localizeText(session.toyState.statusText, lang))}</div>` +
        `<div class="tc-camp-pad-grid">` +
        `<button class="tc-camp-btn is-primary is-span2" data-act="poke_toy">${escapeHtml(localizeText(ch.toy.actionLabel, lang))}</button>` +
        `<button class="tc-camp-btn is-span2" data-act="advance_beat">${en ? 'Companion Brief ->' : '听同伴讲玩法 ->'}</button>` +
        `</div>`
      );
    }

    if (beat === 'companion_brief') {
      const meta = ENGINE_META[ch.engineId] || ENGINE_META.E1_PRESS;
      return (
        `<div class="tc-camp-deck-head">` +
        `<span class="tc-camp-stage-tag">${en ? 'Beat 2 · Controls' : '第二拍 · 同伴带玩'}</span>` +
        `</div>` +
        `<div class="tc-camp-goal">${escapeHtml(localizeText(meta.controls, lang))}</div>` +
        `<div class="tc-camp-pad-grid">` +
        `<button class="tc-camp-btn is-primary is-span4" data-act="advance_beat">${en ? 'Start 3D Stage 1 ->' : '进入第 1 子关实战 ->'}</button>` +
        `</div>`
      );
    }

    if (beat === 'stage_play') {
      const st = session.stageState;
      const pct = Math.round((st.progress01 || 0) * 100);
      const stageSpec = ch.stages[session.stageIndex - 1];
      const won = st.status === 'won';
      const needsRetry = Boolean(st.needsRetry) && !won;
      const retryPromptHtml = needsRetry
        ? `<div class="tc-camp-retry-banner">${escapeHtml(
          en
            ? 'Out of charges or steam before goal! Tap Retry (or press R) to reset this sub-stage in place.'
            : '当前子关体力或蒸汽已耗尽，点击「重试本关」或按 R 即可原地重置（已完成子关不会丢失）。'
        )}</div>`
        : '';

      const lblLeft = touch ? (en ? 'Left' : '左移') : 'A / &lt;';
      const lblUp = touch ? (en ? 'Tune +' : '调节+') : 'W / +';
      const lblDown = touch ? (en ? 'Tune -' : '调节-') : 'S / -';
      const lblRight = touch ? (en ? 'Right' : '右移') : 'D / &gt;';
      const lblAct = touch ? (en ? 'Act' : '执行操作') : (en ? 'Space · Act' : '空格 · 执行');
      const lblS1 = touch ? (en ? 'Slot 1' : '1号位') : '1';
      const lblS2 = touch ? (en ? 'Slot 2' : '2号位') : '2';
      const lblS3 = touch ? (en ? 'Slot 3' : '3号位') : '3';
      const lblSpecial = touch ? (en ? 'Special' : '特殊闸') : (en ? 'R · Special' : 'R · 特殊闸');
      const lblGuide = touch ? (en ? 'Guide' : '示范一步') : (en ? 'Guided Step' : '示范一步');
      const lblRetry = touch ? (en ? 'Retry' : '重试本关') : (en ? 'Retry (R)' : '重试本关');

      return (
        `<div class="tc-camp-deck-head">` +
        `<span class="tc-camp-stage-tag">${en ? `Stage ${session.stageIndex}/3` : `子关 ${session.stageIndex}/3`}</span>` +
        `<div class="tc-camp-progress-bar"><div class="tc-camp-progress-fill" style="width:${pct}%"></div></div>` +
        `</div>` +
        `<div class="tc-camp-goal">${escapeHtml(localizeText(stageSpec.goalText, lang))}</div>` +
        retryPromptHtml +
        `<div class="tc-camp-telemetry">${formatMetricChips()}</div>` +
        (won
          ? `<div class="tc-camp-pad-grid"><button class="tc-camp-btn is-primary is-span4" data-act="advance_beat">${
            session.stageIndex < 3
              ? (en ? `Next Stage (${session.stageIndex + 1}/3) ->` : `下一子关 (${session.stageIndex + 1}/3) ->`)
              : (en ? 'Mentor Debrief ->' : '找导师看实测复盘 ->')
          }</button></div>`
          : `<div class="tc-camp-pad-grid">` +
            `<button class="tc-camp-btn" data-act="left">${lblLeft}</button>` +
            `<button class="tc-camp-btn" data-act="up">${lblUp}</button>` +
            `<button class="tc-camp-btn" data-act="down">${lblDown}</button>` +
            `<button class="tc-camp-btn" data-act="right">${lblRight}</button>` +
            `<button class="tc-camp-btn is-primary is-span2" data-act="primary">${escapeHtml(lblAct)}</button>` +
            `<button class="tc-camp-btn" data-act="slot1">${escapeHtml(lblS1)}</button>` +
            `<button class="tc-camp-btn" data-act="slot2">${escapeHtml(lblS2)}</button>` +
            `<button class="tc-camp-btn" data-act="slot3">${escapeHtml(lblS3)}</button>` +
            `<button class="tc-camp-btn" data-act="abstain">${escapeHtml(lblSpecial)}</button>` +
            `<button class="tc-camp-btn" data-act="hint_step">${escapeHtml(lblGuide)}</button>` +
            `<button class="tc-camp-btn${needsRetry ? ' is-warn' : ''}" data-act="retry_stage">${escapeHtml(lblRetry)}</button>` +
            `</div>`)
      );
    }

    if (beat === 'mentor_debrief') {
      const debrief = buildMentorDebriefReceipt(session, lang);
      return (
        `<div class="tc-camp-deck-head">` +
        `<span class="tc-camp-stage-tag">${en ? 'Beat 4 · Live Receipt' : '第四拍 · 实测数据复盘'}</span>` +
        `<span class="tc-camp-metric-chip is-good">${en ? 'Score' : '效率'} ${debrief.avgEfficiency}%</span>` +
        `</div>` +
        `<div class="tc-camp-goal">${escapeHtml(debrief.baseLine)}</div>` +
        `<div class="tc-camp-pad-grid">` +
        `<button class="tc-camp-btn is-primary is-span4" data-act="advance_beat">${en ? 'Challenge Chapter Boss ->' : '迎战守关 Boss (三回合) ->'}</button>` +
        `</div>`
      );
    }

    if (beat === 'boss_duel') {
      const bs = session.bossState;
      const bossDisplayName = resolveBossDisplayName(ch, lang);
      const wave = ch.bossWaves[Math.max(0, Math.min(2, bs.waveIndex - 1))];
      const hpHtml = [0, 1, 2].map(i =>
        `<span class="tc-camp-hp-pip ${i >= bs.bossHp ? 'is-broken' : ''}"></span>`).join('');
      const choicesHtml = wave.choices.map((c, idx) =>
        `<button class="tc-camp-boss-choice" data-boss-choice="${escapeHtml(c.id)}">${idx + 1}. ${escapeHtml(localizeText(c.label, lang))}</button>`).join('');
      return (
        `<div class="tc-camp-deck-head">` +
        `<span class="tc-camp-stage-tag is-boss">${escapeHtml(bossDisplayName)} · ${en ? `Wave ${bs.waveIndex}/3` : `第 ${bs.waveIndex}/3 回合`}</span>` +
        `<div class="tc-camp-boss-hp">${hpHtml}</div>` +
        `</div>` +
        `<div class="tc-camp-goal">${escapeHtml(localizeText(wave.situation, lang))}</div>` +
        `<div class="tc-camp-boss-choices">${choicesHtml}</div>`
      );
    }

    // chapter_clear
    const stlm = session.settlement || { stars: 3, coinsEarned: ch.rewards.coins };
    const nextNum = ch.number + 1;
    const hasNext = nextNum <= CAMPAIGN_CHAPTERS.length;
    const isFinal = ch.id === 'ch12' || Boolean(ch.rewards.unlocksMiniStudio);
    return (
      `<div class="tc-camp-deck-head">` +
      `<span class="tc-camp-stage-tag">${en ? 'Chapter Cleared!' : '本章通关!'}</span>` +
      `<span class="tc-camp-stars">${[1, 2, 3].map(s => buildStarSvg(s <= stlm.stars)).join('')}</span>` +
      `</div>` +
      `<div class="tc-camp-goal">${en ? `Earned +${stlm.coinsEarned} Spark Coins!` : `收获 +${stlm.coinsEarned} 星火币与核心部件！`}</div>` +
      `<div class="tc-camp-pad-grid">` +
      (hasNext
        ? `<button class="tc-camp-btn is-primary is-span4" data-act="next_chapter">${en ? `Sail to Chapter ${nextNum} ->` : `启航前往第 ${nextNum} 章 ->`}</button>`
        : '') +
      (isFinal
        ? `<button class="tc-camp-btn is-primary is-span4" data-act="open_studio">${en ? 'Open Personal Mini-Model Studio' : '开启专属迷你大模型工坊'}</button>`
        : '') +
      `<button class="tc-camp-btn is-span4" data-act="open_atlas">${en ? '12-Chapter Voyage Map' : '打开十二章航海图鉴'}</button>` +
      `</div>`
    );
  }

  function renderAtlasHtml() {
    if (!atlasOpen) return `<div class="tc-camp-atlas-backdrop hidden"></div>`;
    const lang = getLang();
    const en = lang === 'en';
    const sum = campaignStore.getCompletionSummary();
    const st = campaignStore.getState();

    const cards = CAMPAIGN_CHAPTERS.map(ch => {
      const prog = st.chapters[ch.id] || { bestStars: 0, completed: false };
      const starsHtml = [1, 2, 3].map(i => buildStarSvg(i <= prog.bestStars)).join('');
      const activeCls = ch.id === session.chapterId ? 'is-active' : '';
      const destText = localizeText(ch.destLabel || DESTINATION_LABELS[ch.destKey], lang);
      const bossText = resolveBossDisplayName(ch, lang);
      return (
        `<button class="tc-camp-atlas-item ${activeCls}" data-pick-chapter="${escapeHtml(ch.id)}">` +
        `<div class="tc-camp-atlas-item-top">` +
        `<span class="tc-camp-atlas-emblem">${buildChapterEmblemSvg(ch.number)}<span class="tc-camp-emblem-code">${escapeHtml(ch.id.toUpperCase())}</span></span>` +
        `<span class="tc-camp-stars">${starsHtml}</span>` +
        `</div>` +
        `<div class="tc-camp-atlas-item-name">${escapeHtml(localizeText(ch.title, lang))}</div>` +
        `<div class="tc-camp-atlas-item-sub">${escapeHtml(localizeText(ch.subtitle, lang))}</div>` +
        `<div class="tc-camp-atlas-meta-row">` +
        `<span class="tc-camp-atlas-tag">${escapeHtml(destText)}</span>` +
        `<span class="tc-camp-atlas-tag is-boss">${escapeHtml(en ? `Boss: ${bossText}` : `守关: ${bossText}`)}</span>` +
        `</div>` +
        `</button>`
      );
    }).join('');

    return (
      `<div class="tc-camp-atlas-backdrop">` +
      `<div class="tc-camp-atlas-card">` +
      `<div class="tc-camp-atlas-head">` +
      `<h3 class="tc-camp-atlas-title">${en ? `12-Chapter LLM Voyage (${sum.chaptersCleared}/12)` : `十二章大模型全航线 (${sum.chaptersCleared}/12 已通关)`}</h3>` +
      `<button class="tc-camp-pill-btn" data-act="close_atlas">${en ? 'Close' : '返回场景'}</button>` +
      `</div>` +
      `<div class="tc-camp-atlas-scroll-wrap">` +
      `<div class="tc-camp-atlas-grid">${cards}</div>` +
      `<div class="tc-camp-atlas-fade" aria-hidden="true"></div>` +
      `</div>` +
      `</div>` +
      `</div>`
    );
  }

  function render(triggerVoice = true) {
    const lang = getLang();
    const en = lang === 'en';
    const tier = getTier();
    session.lang = lang;
    session.tier = tier;
    session.resolvedBossName = resolveBossDisplayName(session.chapter, lang);

    const dlg = getActiveDialogueSpec();
    const profile = resolveCharacter(dlg.speakerId);
    const ch = session.chapter;
    const beatIdx = CAMPAIGN_BEATS.indexOf(session.beat);

    if (triggerVoice) {
      speakLine(dlg.cueKey, dlg.speakerId, dlg.text, dlg.gesture);
    } else {
      currentSpeakerId = dlg.speakerId;
      currentBubbleText = dlg.text;
    }

    if (!rootEl) return;
    rootEl.classList.toggle('hidden', !visible);

    const dotsHtml = [0, 1, 2, 3, 4].map(idx => {
      const cls = idx < beatIdx ? 'is-done' : (idx === beatIdx ? 'is-active' : '');
      return `<span class="tc-camp-beat-dot ${cls}"></span>`;
    }).join('');

    const formulaText = localizeText(ch.tierFormulas[tier] || ch.tierFormulas.t1, lang);
    const roleLabel = profile.role === 'boss'
      ? (en ? 'BOSS' : '守关反派')
      : (profile.role === 'mentor' ? (en ? 'MENTOR' : '本章导师') : (en ? 'PARTNER' : '领航同伴'));

    rootEl.innerHTML =
      `<div class="tc-camp-toppill">` +
      `<span class="tc-camp-ch-badge">${ch.number}/12</span>` +
      `<span class="tc-camp-ch-title">${escapeHtml(localizeText(ch.title, lang))}</span>` +
      `<div class="tc-camp-beat-steps">${dotsHtml}</div>` +
      `<button class="tc-camp-pill-btn" data-act="open_atlas">${en ? 'Voyage Map' : '十二章航图'}</button>` +
      `</div>` +
      `<div class="tc-camp-theater ${profile.role === 'boss' ? 'is-boss' : ''}">` +
      `<div class="tc-camp-portrait-wrap">` +
      `<div class="tc-camp-portrait">${buildPortraitSvg(profile, 0)}</div>` +
      `<span class="tc-camp-role-tag">${escapeHtml(roleLabel)}</span>` +
      `</div>` +
      `<div class="tc-camp-dialog-col">` +
      `<div class="tc-camp-speaker-row">` +
      `<span class="tc-camp-speaker-name">${escapeHtml(localizeText(profile.name, lang))}</span>` +
      `<span class="tc-camp-speaker-title">${escapeHtml(localizeText(profile.title, lang))}</span>` +
      `</div>` +
      `<div class="tc-camp-bubble">${escapeHtml(dlg.text)}</div>` +
      `<div class="tc-camp-formula-strip">${escapeHtml(formulaText)}</div>` +
      `<div class="tc-camp-dialog-actions">` +
      `<button class="tc-camp-pill-btn" data-act="next_line">${en ? 'Next' : '继续'}</button>` +
      (session.beat !== 'boss_duel' && session.beat !== 'chapter_clear'
        ? `<button class="tc-camp-pill-btn" data-act="jump_boss">${en ? 'Boss Quiz' : '直通Boss考'}</button>`
        : '') +
      `</div>` +
      `</div>` +
      `</div>` +
      `<div class="tc-camp-deck">${renderDeckHtml()}</div>` +
      renderAtlasHtml();
  }

  function openMiniModelStudio() {
    miniModelStudio?.open?.();
    onOpenMiniStudio?.();
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
      window.dispatchEvent(new CustomEvent('tc:open-mini-model-studio', { detail: { chapterId: session.chapterId } }));
    }
  }

  // Single idempotent Boss Wave evaluation & Chapter Clear settlement path
  // Shared across UI choice buttons, keyboard 1/2/3, AND 3D Counter-Rune clicks!
  function settleBossClearOnce() {
    if (session.beat !== 'chapter_clear' || session._bossRewardSettled) return null;
    session._bossRewardSettled = true;
    const rewardRes = campaignStore.recordBossClear(session.chapterId, session.settlement);
    audio?.rewardVictory?.(session.settlement?.stars || 3);
    onCampaignReward?.({
      chapterId: session.chapterId,
      ...session.chapter.rewards,
      ...rewardRes,
      settlement: session.settlement,
    });
    return rewardRes;
  }

  function evaluateAndSettleBossChoice(choicePayload) {
    if (session.beat === 'chapter_clear') {
      settleBossClearOnce();
      return session.bossState.lastOutcome;
    }
    if (session.beat !== 'boss_duel') return null;

    const inputArg = (choicePayload && (choicePayload.actionId || choicePayload.choiceIndex !== undefined))
      ? choicePayload
      : (choicePayload?.type ?? choicePayload);
    const outcome = evaluateBossWave(session, inputArg);
    if (outcome?.correct) {
      audio?.coinBurst?.(5);
    } else {
      audio?.npcChime?.('think');
    }
    if (session.beat === 'chapter_clear') {
      settleBossClearOnce();
    }
    sync3DAndPopulation();
    render(true);
    return outcome;
  }

  function retryStage() {
    if (session.beat !== 'stage_play') return getSnapshot();
    retryCurrentStage(session);
    miniGame3D?.syncSession?.(session);
    audio?.npcChime?.('think');
    render(false);
    return getSnapshot();
  }

  function startChapter(chapterId, beat = 'mentor_intro') {
    const ch = getCampaignChapter(chapterId);
    campaignStore.setActiveChapter(ch.id);
    session = createChapterSession(ch.id, {
      beat,
      lang: getLang(),
      tier: getTier(),
    });
    session.resolvedBossName = resolveBossDisplayName(ch, getLang());
    atlasOpen = false;
    audio?.preloadChapterVoice?.(ch.id, getLang());
    onNavigateDest?.(ch.destKey, ch);
    population?.populateDestination?.(ch.destKey, ch.id);
    population?.spawnStageActors?.(ch);
    sync3DAndPopulation();
    render(true);
    return getSnapshot();
  }

  function advanceBeat() {
    advanceChapterBeat(session);
    sync3DAndPopulation();
    render(true);
    return getSnapshot();
  }

  function skipDialogue() {
    if (session.beat === 'mentor_intro' || session.beat === 'companion_brief') {
      startChapterStage(session, 1);
    } else if (session.beat === 'mentor_debrief') {
      jumpChapterToBoss(session);
    }
    sync3DAndPopulation();
    render(true);
    return getSnapshot();
  }

  function jumpToBoss() {
    jumpChapterToBoss(session);
    sync3DAndPopulation();
    render(true);
    return getSnapshot();
  }

  function playAction(action) {
    const act = typeof action === 'string' ? { type: action } : (action || {});

    if (act.type === 'poke_toy') {
      pokeChapterToy(session);
      miniGame3D?.syncSession?.(session);
      audio?.coinCollect?.(1.1);
      render(true);
      return getSnapshot();
    }

    if (act.type === 'retry_stage' || act.type === 'reset') {
      return retryStage();
    }

    if (act.type === 'advance_beat') {
      return advanceBeat();
    }

    if (act.type === 'jump_boss') {
      return jumpToBoss();
    }

    if (act.type === 'next_chapter') {
      const nextIdx = Math.min(CAMPAIGN_CHAPTERS.length, session.chapter.number + 1);
      return startChapter('ch' + String(nextIdx).padStart(2, '0'), 'mentor_intro');
    }

    if (act.type === 'open_studio') {
      openMiniModelStudio();
      return getSnapshot();
    }

    if (session.beat === 'boss_duel' || act.type === 'boss_choice') {
      evaluateAndSettleBossChoice(act);
      return getSnapshot();
    }

    if (session.beat === 'stage_play') {
      if (act.type === 'hint_step') {
        const seq = getRecommendedStageInputs(session);
        const stepIn = seq[Math.min(session.stageState.stepsTaken, seq.length - 1)] || 'primary';
        return playAction(stepIn);
      }
      const prevStatus = session.stageState.status;
      stepMiniGame(session, act, 1 / 60);
      miniGame3D?.syncSession?.(session);
      audio?.coinCollect?.(1.04);
      if (prevStatus !== 'won' && session.stageState.status === 'won') {
        const receipt = session.liveReceipts[session.stageIndex - 1];
        campaignStore.recordStageClear(session.chapterId, session.stageIndex, receipt);
        audio?.rewardVictory?.(receipt?.stars || 3);
      }
      render(false);
      return getSnapshot();
    }

    return getSnapshot();
  }

  // Register unified 3D click bridges onto miniGame3D so 3D Boss Counter-Runes & 3D Toys settle identically to UI buttons
  miniGame3D?.setBossChoiceHandler?.((choiceIndex) => evaluateAndSettleBossChoice({ choiceIndex }));
  miniGame3D?.setToyPokeHandler?.(() => {
    playAction('poke_toy');
    return session.toyState;
  });

  function stageUsesSpecialRKey(st) {
    if (!st) return false;
    if (st.engineId === 'E5_SALVAGE' && st.requiresAbstain && !st.abstained) return true;
    if (st.engineId === 'E5_BRIDGE' && st.jammedBranch) return true;
    if (st.engineId === 'E6_AIRLOCK' && st.needsClarify && !st.clarified) return true;
    return false;
  }

  function onRootClick(ev) {
    const target = ev.target?.closest?.('[data-act],[data-boss-choice],[data-pick-chapter]');
    if (!target) return;
    if (target.dataset.pickChapter) {
      startChapter(target.dataset.pickChapter, 'mentor_intro');
      return;
    }
    if (target.dataset.bossChoice) {
      playAction({ actionId: target.dataset.bossChoice });
      return;
    }
    const act = target.dataset.act;
    if (act === 'open_atlas') {
      atlasOpen = true;
      render(false);
    } else if (act === 'close_atlas') {
      atlasOpen = false;
      render(false);
    } else if (act === 'next_line') {
      if (session.beat === 'mentor_intro' && session.dialogueCursor < 1 && !session.toyPoked) {
        session.dialogueCursor += 1;
        render(true);
      } else if (session.beat === 'companion_brief' && session.dialogueCursor < 1) {
        session.dialogueCursor += 1;
        render(true);
      } else if (session.beat === 'mentor_debrief' && session.dialogueCursor < 1) {
        session.dialogueCursor += 1;
        render(true);
      } else {
        advanceBeat();
      }
    } else if (act === 'slot1' || act === 'slot2' || act === 'slot3') {
      playAction({ type: 'slot', index: Number(act.slice(4)) });
    } else {
      playAction({ type: act });
    }
  }

  function onKeyDown(ev) {
    if (!visible || atlasOpen) return;
    const tag = ev.target?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    const key = ev.key;

    if (session.beat === 'stage_play') {
      if (session.stageState.status === 'won' && (key === ' ' || key === 'Enter')) {
        ev.preventDefault?.();
        advanceBeat();
        return;
      }
      if (key === 'a' || key === 'A' || key === 'ArrowLeft') playAction('left');
      else if (key === 'd' || key === 'D' || key === 'ArrowRight') playAction('right');
      else if (key === 'w' || key === 'W' || key === 'ArrowUp') playAction('up');
      else if (key === 's' || key === 'S' || key === 'ArrowDown') playAction('down');
      else if (key === ' ') { ev.preventDefault?.(); playAction('primary'); }
      else if (key === 'r' || key === 'R') {
        if (ev.shiftKey || session.stageState?.needsRetry || !stageUsesSpecialRKey(session.stageState)) {
          playAction('retry_stage');
        } else {
          playAction('abstain');
        }
      } else if (key >= '1' && key <= '4') {
        playAction({ type: 'slot', index: Number(key) });
      }
    } else if (session.beat === 'boss_duel') {
      if (key >= '1' && key <= '3') {
        playAction({ choiceIndex: Number(key) - 1 });
      }
    } else if (key === 'Enter' || key === ' ') {
      if (session.beat === 'mentor_intro' && !session.toyPoked) {
        ev.preventDefault?.();
        playAction('poke_toy');
      } else {
        ev.preventDefault?.();
        advanceBeat();
      }
    }
  }

  function onWindowResize() {
    const nextCompact = isCompactTouchViewport();
    miniGame3D?.syncSession?.(session);
    if (nextCompact !== lastCompactMode) {
      lastCompactMode = nextCompact;
      render(false);
    }
  }

  if (rootEl) {
    rootEl.addEventListener('click', onRootClick);
  }
  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', onWindowResize);
  }

  function openAtlas() {
    atlasOpen = true;
    render(false);
  }

  function closeAtlas() {
    atlasOpen = false;
    render(false);
  }

  function setVisible(nextVisible) {
    visible = Boolean(nextVisible);
    miniGame3D?.setVisible?.(visible);
    if (rootEl) rootEl.classList.toggle('hidden', !visible);
  }

  function refreshLanguage() {
    session.resolvedBossName = resolveBossDisplayName(session.chapter, getLang());
    if (session.beat === 'chapter_clear' && !session._bossRewardSettled) {
      settleBossClearOnce();
    }
    miniGame3D?.syncSession?.(session);
    render(false);
  }

  function getSnapshot() {
    return {
      visible,
      atlasOpen,
      chapterId: session.chapterId,
      chapterNumber: session.chapter.number,
      destKey: session.chapter.destKey,
      engineId: session.chapter.engineId,
      beat: session.beat,
      toyPoked: session.toyPoked,
      stageIndex: session.stageIndex,
      stageStatus: session.stageState?.status || 'idle',
      needsRetry: Boolean(session.stageState?.needsRetry),
      progress01: session.stageState?.progress01 || 0,
      metrics: { ...(session.stageState?.metrics || {}) },
      payoff: { ...(session.stageState?.payoff || {}) },
      liveReceipts: session.liveReceipts.slice(),
      bossState: JSON.parse(JSON.stringify(session.bossState)),
      bossName: resolveBossDisplayName(session.chapter, getLang()),
      settlement: session.settlement ? { ...session.settlement } : null,
      speakerId: currentSpeakerId,
      bubbleText: currentBubbleText,
      completion: campaignStore.getCompletionSummary(),
    };
  }

  function destroy() {
    stopFallbackMouth();
    miniGame3D?.setBossChoiceHandler?.(null);
    miniGame3D?.setToyPokeHandler?.(null);
    if (rootEl) {
      rootEl.removeEventListener('click', onRootClick);
      rootEl.remove();
    }
    if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', onWindowResize);
    }
    miniGame3D?.unmount?.();
  }

  // Initial mount
  sync3DAndPopulation();
  render(false);

  return {
    startChapter,
    openAtlas,
    closeAtlas,
    advanceBeat,
    skipDialogue,
    retryStage,
    playAction,
    jumpToBoss,
    openMiniModelStudio,
    setVisible,
    refreshLanguage,
    getSnapshot,
    destroy,
  };
}
