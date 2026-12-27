// 《星火字堡：移动炉心城堡》 v3.0 / Spark Hearth: Moving Word-Castle v3.0
// 主程序：3 页插画故事引导、首步金光导航、原生移动端摇杆与紧凑 HUD、3 幕状态机、实时炉温 Softmax、双语本地化与 8 站图鉴

import * as THREE from '../vendor/three/three.module.js';
import {
  SLOT_IDS, TOKENS, TOKEN_BY_ID, CHAPTERS, getChapter,
  RINGS, RING_Z, FLIGHT_START, softmaxProbs, softmaxPercents, pipsFor, pctText,
} from './data.js';
import {
  detectInitialLang, getPack, getChapterPack, tokenChar, tokenSign, ringChar, layerInfo,
  formatQuote, joinList, buildRingUpdates, buildWorldLabels, buildCastleLabels, buildHelpLiveHint,
} from './i18n.js';
import { createAudio } from './audio.js';
import { createCastle, FLOOR_BASE_Y, FLOOR_H, CASTLE_SCALE } from './castle.js';
import { createWorld } from './world.js';
import { createFx } from './fx.js';
import { createPedagogy, diagnoseBurntBowl } from './pedagogy.js';
import { createCodex } from './codex.js';
import { createOnboarding } from './onboarding.js';

const $ = id => document.getElementById(id);

// ---------- DOM 引用 ----------
const stageEl = $('stage'), hudEl = $('hud'), introEl = $('intro'), finaleEl = $('finale'), fatalEl = $('fatal');
const startBtn = $('start'), replayBtn = $('replay'), restartBtn = $('restartBtn'), muteBtn = $('muteBtn');
const camBtn = $('camBtn'), finaleCardEl = $('finaleCard');
const finaleCamBtn = camBtn?.cloneNode(false);
if (finaleCamBtn) {
  finaleCamBtn.id = 'finaleCamBtn';
  $('replay').after(finaleCamBtn);
}
// The open space around the finale card still belongs to the canvas.
finaleEl.style.pointerEvents = 'none';
finaleCardEl.style.pointerEvents = 'auto';
const langBtn = $('langBtn'), helpBtn = $('helpBtn'), helpModalEl = $('helpModal'), helpCloseBtn = $('helpClose');
const helpTourBtn = $('helpTourBtn');
const chapterBadgeBtn = $('chapterBadgeBtn'), codexBtn = $('codexBtn'), proModeBtn = $('proModeBtn');
const introTourBtn = $('introTourBtn'), introCodexBtn = $('introCodexBtn'), introLangBtn = $('introLangBtn'), chapterPickerEl = $('chapterPicker');
const mobileMenuBtn = $('mobileMenuBtn'), topbtnsEl = $('topbtns'), mobileDrawerBackdropEl = $('mobileDrawerBackdrop');
const wishCardEl = $('wishCard'), wishToggleBtn = $('wishToggleBtn'), wishMiniStatusEl = $('wishMiniStatus');
const mobileJoystickEl = $('mobileJoystick'), joyBaseEl = $('joyBase'), joyKnobEl = $('joyKnob');
const posToggleBtn = $('posToggleBtn');
const tempPanelEl = $('tempPanel'), tempTitleEl = $('tempTitle'), tempValueEl = $('tempValue');
const tempSliderEl = $('tempSlider'), tempHintEl = $('tempHint');
const helpKickerEl = $('helpKicker'), helpTitleEl = $('helpTitle'), helpLiveHintEl = $('helpLiveHint');
const helpStepsEl = $('helpSteps'), helpControlsTitleEl = $('helpControlsTitle'), helpControlsEl = $('helpControls');
const helpMapTitleEl = $('helpMapTitle'), helpRecapEl = $('helpRecap');
const resetBtn = $('resetBtn'), actionBtn = $('actionBtn'), flightHintEl = $('flightHint'), touchFlightEl = $('touchFlight');
const sentenceBarEl = $('sentenceBar'), sparkCountEl = $('sparkCount'), windowCountEl = $('windowCount');
const sparkLabelEl = $('sparkLabel'), windowLabelEl = $('windowLabel');
const floorLabelEl = $('floorLabel'), wishQuestionEl = $('wishQuestion'), wishHintEl = $('wishHint');
const bowlBoxEl = $('bowlBox'), bowlTitleEl = $('bowlTitle'), bowlListEl = $('bowlList'), bowlStatusEl = $('bowlStatus');
const nearInfoEl = $('nearInfo'), coachEl = $('coach'), sparkStatEl = $('sparkStat'), windowStatEl = $('windowStat');
const introKickerEl = $('introKicker'), introT1El = $('introT1'), introT2El = $('introT2');
const introTaglineEl = $('introTagline'), introHowtoEl = $('introHowto'), introStorylineEl = $('introStoryline'), introFootnoteEl = $('introFootnote');
const finaleKickerEl = $('finaleKicker'), finaleTitleEl = $('finaleTitle'), finaleSentenceEl = $('finaleSentence');
const finaleLeadEl = $('finaleLead'), finaleRecapEl = $('finaleRecap'), finaleNoteEl = $('finaleNote');
const relayTitleEl = $('relayTitle'), relayStripEl = $('relayStrip'), relayNoteEl = $('relayNote'), relayStepBtn = $('relayStepBtn');
const nextChapterBtn = $('nextChapterBtn');

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth01 = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const easeInOutCubic = t => { t = clamp(t, 0, 1); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
const wrapAngle = a => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };

function detectUrlOptions() {
  let chapterIdx = 0;
  let openCodexOnBoot = false;
  let skipTour = false;
  let hasChapterParam = false;
  try {
    const sp = new URLSearchParams(window.location.search);
    const chParam = parseInt(sp.get('chapter') || '', 10);
    if (!Number.isNaN(chParam) && chParam >= 1 && chParam <= CHAPTERS.length) {
      chapterIdx = chParam - 1;
      hasChapterParam = chParam >= 2;
    }
    const cxParam = (sp.get('codex') || '').trim().toLowerCase();
    if (cxParam === '1' || cxParam === 'true') openCodexOnBoot = true;
    const stParam = (sp.get('skipTour') || '').trim().toLowerCase();
    if (stParam === '1' || stParam === 'true' || hasChapterParam || openCodexOnBoot) {
      skipTour = true;
    }
  } catch (_) {}
  return { chapterIdx, openCodexOnBoot, skipTour };
}

function isCompactViewport() {
  return window.innerWidth <= 768 || window.innerHeight <= 500;
}

function isTouchOrNarrow() {
  return window.innerWidth <= 960 || !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
}

const initialLang = detectInitialLang();
const urlOpts = detectUrlOptions();

// ---------- 渲染器 ----------
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
} catch (e) {
  fatalEl.textContent = getPack(initialLang).fatalWebgl;
  fatalEl.classList.remove('hidden');
  throw e;
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.outputColorSpace = THREE.SRGBColorSpace;
stageEl.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.8, 1200);
camera.position.set(18.5, 12.2, -1.0);

const world = createWorld(scene, renderer);
const castle = createCastle();
scene.add(castle.group);
const fx = createFx(scene);
const audio = createAudio();

// 点击地面标记
const clickMarker = new THREE.Mesh(
  new THREE.RingGeometry(0.5, 0.82, 28),
  new THREE.MeshBasicMaterial({ color: 0xffd67a, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false })
);
clickMarker.rotation.x = -Math.PI / 2;
clickMarker.position.y = 0.14;
clickMarker.visible = false;
scene.add(clickMarker);

// 开煮飞出的小团子共享几何体
const blobGeo = new THREE.SphereGeometry(0.5, 18, 14);
const blobCubeGeo = new THREE.BoxGeometry(0.66, 0.66, 0.66);

// ---------- 玩家与状态 ----------
const INTRO_SPAWN = CHAPTERS[0].spawn;
const player = { x: INTRO_SPAWN.x, z: INTRO_SPAWN.z, yaw: wrapAngle(INTRO_SPAWN.yaw), speed: 0, stride: 0 };
const keys = new Set();
const flyTouch = { left: false, right: false, up: false, down: false };
const auto = { active: false, x: 0, z: 0, stuck: 0 };
const JOY_MAX_R = 34;
const JOY_DEADZONE = 0.14;
const joystick = { active: false, pointerId: null, x: 0, y: 0 };

const state = {
  lang: initialLang,
  chapterIdx: urlOpts.chapterIdx,
  temperature: getChapter(urlOpts.chapterIdx).defaultTemp,
  proMode: false,
  posScrambled: false,
  codexOpen: false,
  onboardOpen: false,
  drawerOpen: false,
  wishCollapsed: isCompactViewport(),
  guideTarget: null,
  relayStep: 0,
  phase: 'intro', // intro | ground | boiling | flying | finale
  started: false,
  helpOpen: false,
  time: 0,
  builtLayers: 0,
  sparks: 0,
  windows: 0,
  bowl: [],
  burnt: false,
  burntDiag: null, // { wrongId, eatenSnapshot }
  eaten: new Set(),
  sparkPending: false,
  sparkLandedNoted: false,
  sentenceCompleted: false,
  muted: false,
  turnTickCd: 0,
  coachSpec: null, // { key, data }
  timers: [],
};

const flight = {
  stage: 'none', // takeoff | cruise | result | finale
  result: null, // spark | wrong | miss
  resultT: 0, t: 0, x: 0, y: 0, z: 0, yaw: 0, orbitA: 0,
  fromX: 0, fromZ: 0, fromYaw: 0, ringId: null,
};
const boil = { active: false, t: 0, blobs: [] };
let bowlShake = 0;
let finaleFxT = 0;
let camSnap = true;
let camMode = 0, camYawOffset = 0, camPitchOffset = 0, camZoom = 1;
let camClickTimer = null;
let viewYaw = 0, viewPitch = 0, viewDistance = 1;
const CAM_MIN_Y = 1.8;
const CAM_MIN_ZOOM = 0.68, CAM_MAX_ZOOM = 1.55;
const CAM_MIN_PITCH = -0.8, CAM_MAX_PITCH = 1.43;
let lastNearText = null;
let lastActionLabel = null;
let lastWorldGuideTarget = undefined;
let lastCompactMode = isCompactViewport();
let sideFinale = false;

const camPos = new THREE.Vector3(18.5, 12.2, -1.0);
const camLook = new THREE.Vector3(-14.5, 4.5, -6.5);
const camAnchor = new THREE.Vector3();
const attnOrigin = new THREE.Vector3();
const tmpV = new THREE.Vector3();
const tmpP = new THREE.Vector3();
const tmpL = new THREE.Vector3();

// ---------- 章节与文本辅助 ----------
function pack() { return getPack(state.lang); }
function curChapter() { return getChapter(state.chapterIdx); }
function curChapterPack() { return getChapterPack(state.lang, state.chapterIdx); }
function curLayers() { return curChapter().layers; }
function curLayer(idx0 = Math.min(state.builtLayers, 2)) { return curLayers()[Math.max(0, Math.min(2, idx0))]; }
function curProbs() { return softmaxProbs(curChapter().ringLogits, state.temperature); }
function curPercents() { return softmaxPercents(curProbs()); }

function isPaused() {
  return state.helpOpen || state.codexOpen || state.onboardOpen;
}

// ---------- 移动端抽屉、心愿牌折叠与虚拟摇杆 ----------
function toggleMobileDrawer(forceOpen) {
  const next = typeof forceOpen === 'boolean' ? forceOpen : !state.drawerOpen;
  state.drawerOpen = next;
  if (topbtnsEl) topbtnsEl.classList.toggle('drawer-open', next);
  if (mobileDrawerBackdropEl) mobileDrawerBackdropEl.classList.toggle('hidden', !next);
  if (mobileMenuBtn) {
    const H = pack().hud;
    mobileMenuBtn.setAttribute('aria-expanded', String(next));
    mobileMenuBtn.setAttribute('aria-label', next ? H.mobileMenuCloseAria : H.mobileMenuAria);
    mobileMenuBtn.classList.toggle('active', next);
  }
}

function applyWishCollapsedUI() {
  if (!wishCardEl) return;
  wishCardEl.classList.toggle('collapsed', state.wishCollapsed);
  if (wishToggleBtn) {
    const H = pack().hud;
    wishToggleBtn.setAttribute('aria-expanded', String(!state.wishCollapsed));
    wishToggleBtn.setAttribute('aria-label', state.wishCollapsed ? H.wishExpandAria : H.wishCollapseAria);
    wishToggleBtn.textContent = state.wishCollapsed ? '▾' : '▴';
  }
}

function toggleWishCard(expanded) {
  state.wishCollapsed = typeof expanded === 'boolean' ? !expanded : !state.wishCollapsed;
  applyWishCollapsedUI();
}

function updateWishMiniStatus() {
  if (!wishMiniStatusEl) return;
  const H = pack().hud;
  wishMiniStatusEl.className = '';
  if (state.phase === 'flying') {
    wishMiniStatusEl.textContent = 'T=' + state.temperature.toFixed(1);
    if (state.temperature >= 1.35) wishMiniStatusEl.className = 'burnt';
    return;
  }
  if (state.phase === 'boiling') {
    wishMiniStatusEl.textContent = H.miniBoiling;
    wishMiniStatusEl.className = 'warn';
    return;
  }
  if (state.burnt) {
    wishMiniStatusEl.textContent = H.miniBurnt;
    wishMiniStatusEl.className = 'burnt';
    return;
  }
  if (lockedToSpark()) {
    wishMiniStatusEl.textContent = H.miniSpark;
    wishMiniStatusEl.className = 'ok';
    return;
  }
  if (isReadyToFly()) {
    wishMiniStatusEl.textContent = H.miniFly;
    wishMiniStatusEl.className = 'ok';
    return;
  }
  if (state.bowl.length === 0) {
    wishMiniStatusEl.textContent = H.miniEmpty;
    return;
  }
  const layer = curLayer(Math.min(state.builtLayers, 2));
  const missing = layer.recipe.filter(id => !state.eaten.has(id));
  if (missing.length === 0) {
    wishMiniStatusEl.textContent = H.miniReady;
    wishMiniStatusEl.className = 'ok';
  } else {
    wishMiniStatusEl.textContent = state.bowl.length + '/' + layer.recipe.length;
    wishMiniStatusEl.className = 'warn';
  }
}

function updateJoyVisual() {
  if (joyKnobEl) {
    const px = (joystick.x * JOY_MAX_R).toFixed(1);
    const py = (joystick.y * JOY_MAX_R).toFixed(1);
    joyKnobEl.style.transform = 'translate3d(' + px + 'px,' + py + 'px,0)';
  }
  if (mobileJoystickEl) {
    mobileJoystickEl.classList.toggle('active', joystick.active);
  }
}

function resetJoystick() {
  joystick.active = false;
  joystick.pointerId = null;
  joystick.x = 0;
  joystick.y = 0;
  updateJoyVisual();
}

function setJoystick(dx, dy) {
  let x = Number(dx) || 0;
  let y = Number(dy) || 0;
  const len = Math.hypot(x, y);
  if (len > 1) { x /= len; y /= len; }
  joystick.x = x;
  joystick.y = y;
  joystick.active = Math.hypot(x, y) > 0.001;
  joystick.pointerId = null;
  if (joystick.active) auto.active = false;
  updateJoyVisual();
}

function syncMobileJoystickVisibility() {
  if (!mobileJoystickEl) return;
  const show = state.phase === 'ground'
    && !pedagogy.isTokenizeOpen()
    && !state.onboardOpen
    && !state.helpOpen
    && !state.codexOpen
    && isTouchOrNarrow();
  mobileJoystickEl.classList.toggle('hidden', !show);
  if (!show && joystick.active) resetJoystick();
}

// ---------- 首步实时金光导航 ----------
function getNextGuideTarget() {
  if (state.phase !== 'ground' || pedagogy.isTokenizeOpen()) return null;
  if (state.burnt) return 'reset';
  if (world.sparkState.active && world.sparkState.landed) return 'spark';
  if (state.sparkPending || world.sparkState.active) return null;
  if (state.builtLayers >= 3 && state.sparks >= 3) return 'fly';
  if (state.builtLayers >= 3) return null;
  const layer = curLayer(state.builtLayers);
  const nextId = layer.recipe.find(id => !state.eaten.has(id));
  return nextId || 'boiler';
}

function syncGuideTarget(force = false) {
  const target = getNextGuideTarget();
  state.guideTarget = target;
  const worldTarget = (target && target !== 'reset' && target !== 'fly') ? target : null;
  if (force || worldTarget !== lastWorldGuideTarget) {
    lastWorldGuideTarget = worldTarget;
    world.setGuideTarget?.(worldTarget);
  }
  if (actionBtn) {
    const near = computeNear();
    const layer = curLayer(Math.min(state.builtLayers, 2));
    const shouldPulse = state.phase === 'ground' && !pedagogy.isTokenizeOpen() && (
      state.burnt
      || near.type === 'fly'
      || (near.type === 'token' && (layer.weights[near.token.id] || 0) > 0)
      || (near.type === 'boiler' && target === 'boiler')
    );
    actionBtn.classList.toggle('guide-pulse', shouldPulse);
  }
}

// ---------- 3 页插画故事新手引导模块 ----------
const onboarding = createOnboarding({
  els: {
    onboardModal: $('onboardModal'),
    onboardCard: $('onboardCard'),
    obKicker: $('obKicker'),
    obDots: $('obDots'),
    obSkipBtn: $('obSkipBtn'),
    obStage: $('obStage'),
    obPrevBtn: $('obPrevBtn'),
    obNextBtn: $('obNextBtn'),
  },
  getLang: () => state.lang,
  isTouchMode: isTouchOrNarrow,
  onOpenChange: (isOpen) => {
    state.onboardOpen = isOpen;
    if (isOpen) {
      keys.clear();
      clearFlyInputs();
      resetJoystick();
      auto.active = false;
      pedagogy.hideLesson();
      if (state.drawerOpen) toggleMobileDrawer(false);
      if (state.helpOpen) setHelpOpen(false);
      if (state.codexOpen) codex.close();
    }
    syncMobileJoystickVisibility();
  },
  onComplete: ({ completed, source }) => {
    if (source === 'intro' && completed && state.phase === 'intro') {
      startGame(false, { skipOnboard: true, skipTokenize: true });
      return;
    }
    if (state.phase === 'ground') {
      const firstId = curLayer(Math.min(state.builtLayers, 2)).recipe.find(id => !state.eaten.has(id));
      if (state.builtLayers === 0 && state.bowl.length === 0 && !state.burnt && firstId) {
        showCoachKey('guideStep1', { tokenId: firstId });
      }
      syncGuideTarget(true);
      updateActionUIForce();
    }
    syncMobileJoystickVisibility();
  },
  audio,
});

// ---------- 教学与 8 站交互图鉴模块 ----------
const codex = createCodex({
  els: {
    codexModal: $('codexModal'),
    codexKicker: $('codexKicker'),
    codexTitle: $('codexTitle'),
    codexProgress: $('codexProgress'),
    codexClose: $('codexClose'),
    codexTabs: $('codexTabs'),
    codexStage: $('codexStage'),
  },
  getLang: () => state.lang,
  getProMode: () => state.proMode,
  onOpenChange: (isOpen) => {
    state.codexOpen = isOpen;
    if (isOpen) {
      keys.clear();
      clearFlyInputs();
      resetJoystick();
      auto.active = false;
      pedagogy.hideLesson();
      if (state.drawerOpen) toggleMobileDrawer(false);
      if (state.helpOpen) setHelpOpen(false);
    }
    syncMobileJoystickVisibility();
  },
  onProgressChange: () => {
    syncCodexBadgesUI();
    renderChapterPicker();
    renderFinaleActions();
  },
  audio,
});

const pedagogy = createPedagogy({
  els: {
    lessonToast: $('lessonToast'),
    lessonTag: $('lessonTag'),
    lessonTitle: $('lessonTitle'),
    lessonBody: $('lessonBody'),
    lessonOpenCodex: $('lessonOpenCodex'),
    lessonDismiss: $('lessonDismiss'),
    tokenizeCard: $('tokenizeCard'),
    tokenizeKicker: $('tokenizeKicker'),
    tokenizeTitle: $('tokenizeTitle'),
    tokenizeRaw: $('tokenizeRaw'),
    tokenizeChips: $('tokenizeChips'),
    tokenizeDesc: $('tokenizeDesc'),
    tokenizeGoBtn: $('tokenizeGoBtn'),
  },
  getLang: () => state.lang,
  getProMode: () => state.proMode,
  onOpenCodex: (stationIdx) => codex.open(stationIdx),
  onTokenizeDone: () => {
    maybeOpenLesson(0);
    syncGuideTarget(true);
    syncMobileJoystickVisibility();
    updateActionUIForce();
  },
  audio,
});

function maybeOpenLesson(stationIdx) {
  if (state.codexOpen || state.helpOpen || state.onboardOpen) return;
  if (state.phase === 'flying' && (window.innerWidth <= 760 || window.innerHeight <= 640)) return;
  pedagogy.openLesson(stationIdx);
}

// ---------- 文本与双语格式化辅助 ----------
function bowlWordList(ids) {
  return joinList(state.lang, ids.map(id => formatQuote(state.lang, tokenChar(state.lang, id, state.chapterIdx))));
}

function bowlWordWeights(ids, layer) {
  return joinList(
    state.lang,
    ids.map(id => formatQuote(state.lang, tokenChar(state.lang, id, state.chapterIdx)) + ' ' + pctText(layer.weights[id]))
  );
}

function bowlSummary(layerIdx = Math.min(state.builtLayers, 2)) {
  const layer = curLayer(layerIdx);
  return layer.recipe.map(id => formatQuote(state.lang, tokenChar(state.lang, id, state.chapterIdx)) + ' ' + pctText(layer.weights[id])).join(' + ');
}

function renderCoachFromSpec(spec) {
  if (!spec) return '';
  const C = pack().coach;
  const fn = C[spec.key];
  if (!fn) return '';
  const d = spec.data || {};
  const args = {};
  if (d.text !== undefined) args.text = d.text;
  if (d.keyStart) args.text = curChapterPack().startCoach;
  if (d.diag) {
    const diag = diagnoseBurntBowl(curChapter(), curLayer(d.diag.layerIdx), d.diag.eatenSnapshot, d.diag.wrongId, state.lang);
    args.text = diag.text;
  }
  if (d.tokenId) args.ch = tokenChar(state.lang, d.tokenId, state.chapterIdx);
  if (d.ringId) {
    args.ch = ringChar(state.lang, d.ringId, state.chapterIdx);
    const pcts = curPercents();
    args.pct = d.pctStr || ((pcts[d.ringId] ?? 0) + '%');
  }
  if (d.weight !== undefined) args.pct = pctText(d.weight);
  if (d.missingIds) {
    const layer = curLayer(d.layerIdx !== undefined ? d.layerIdx : Math.min(state.builtLayers, 2));
    args.names = d.withWeights ? bowlWordWeights(d.missingIds, layer) : bowlWordList(d.missingIds);
  }
  if (d.summaryLayerIdx !== undefined) args.summary = bowlSummary(d.summaryLayerIdx);
  if (d.layerIdx !== undefined) {
    args.layerIdx = d.layerIdx;
    args.boilLine = layerInfo(state.lang, d.layerIdx, state.chapterIdx).boilLine;
  }
  if (d.idx !== undefined) args.idx = d.idx;
  if (d.sparks !== undefined) args.sparks = d.sparks;
  if (d.nextLayer !== undefined) args.nextLayer = d.nextLayer;
  if (d.left !== undefined) args.left = d.left;
  if (d.temp !== undefined) args.temp = d.temp;
  return fn(args);
}

function showCoachKey(key, data = null) {
  state.coachSpec = key ? { key, data } : null;
  const msg = renderCoachFromSpec(state.coachSpec);
  coachEl.textContent = msg;
  coachEl.style.display = msg ? '' : 'none';
  lastNearText = null;
}

function refreshCoach() {
  const msg = renderCoachFromSpec(state.coachSpec);
  coachEl.textContent = msg;
  coachEl.style.display = msg ? '' : 'none';
}

// ---------- 句子条 ----------
const chipRefs = {};
let nextChip = null, periodEl = null;

function renderSentence() {
  const p = pack();
  const ch = curChapter();
  const cp = curChapterPack();
  sentenceBarEl.setAttribute('aria-label', cp.sentenceAria);
  sentenceBarEl.innerHTML = '';
  Object.keys(chipRefs).forEach(k => delete chipRefs[k]);

  SLOT_IDS.forEach((id, idx) => {
    const t = TOKEN_BY_ID[id];
    const chip = document.createElement('span');
    chip.className = 'chip';
    chip.dataset.id = id;
    const tid = ch.tokenIds && ch.tokenIds[id];
    if (tid) chip.title = tid;
    const num = document.createElement('span');
    num.className = 'chip-num';
    num.textContent = state.posScrambled ? '?' : String(t.num);
    const charEl = document.createElement('span');
    charEl.className = 'chip-char';
    charEl.textContent = tokenChar(state.lang, id, state.chapterIdx);
    chip.appendChild(num);
    chip.appendChild(charEl);
    if (state.proMode && tid) {
      const idBadge = document.createElement('span');
      idBadge.className = 'chip-tid';
      idBadge.textContent = tid;
      chip.appendChild(idBadge);
    }
    sentenceBarEl.appendChild(chip);
    chipRefs[id] = chip;

    if (ch.commaAfter === id) {
      const c = document.createElement('span');
      c.className = 'comma';
      c.textContent = p.comma;
      sentenceBarEl.appendChild(c);
    }
  });

  nextChip = document.createElement('span');
  nextChip.className = state.sentenceCompleted ? 'chip next done' : 'chip next';
  nextChip.id = 'nextChip';
  const nn = document.createElement('span');
  nn.className = 'chip-num';
  nn.textContent = state.sentenceCompleted ? '7' : '?';
  const nc = document.createElement('span');
  nc.className = 'chip-char';
  nc.textContent = state.sentenceCompleted ? cp.starToken : p.qMark;
  nextChip.appendChild(nn);
  nextChip.appendChild(nc);
  sentenceBarEl.appendChild(nextChip);

  periodEl = document.createElement('span');
  periodEl.className = state.sentenceCompleted ? 'period' : 'period hidden';
  periodEl.textContent = p.period;
  sentenceBarEl.appendChild(periodEl);
}

function setSentenceFocus(ids) {
  Object.entries(chipRefs).forEach(([id, chip]) => {
    chip.classList.toggle('focus', ids.includes(id));
  });
}

function completeSentence() {
  state.sentenceCompleted = true;
  if (!nextChip) return;
  const p = pack();
  const cp = curChapterPack();
  nextChip.classList.remove('next');
  nextChip.classList.add('done');
  nextChip.querySelector('.chip-num').textContent = '7';
  nextChip.querySelector('.chip-char').textContent = cp.starToken;
  if (periodEl) {
    periodEl.textContent = p.period;
    periodEl.classList.remove('hidden');
  }
}

// ---------- 顶栏章节/图鉴/进阶模式 + 标题页选关 ----------
function syncCodexBadgesUI() {
  const n = codex.getBadges().length;
  const H = pack().hud;
  if (codexBtn) {
    codexBtn.textContent = H.codexBtn(n);
    codexBtn.setAttribute('aria-label', H.codexBtnAria);
  }
  if (introCodexBtn) {
    introCodexBtn.textContent = pack().intro.codexBtn + ' (' + n + '/8)';
  }
}

function syncProModeUI() {
  const H = pack().hud;
  if (!proModeBtn) return;
  proModeBtn.textContent = state.proMode ? H.proModeOn : H.proModeBtn;
  proModeBtn.setAttribute('aria-label', H.proModeAria);
  proModeBtn.classList.toggle('active', state.proMode);
}

function syncChapterBadgeUI() {
  const cp = curChapterPack();
  if (!chapterBadgeBtn) return;
  chapterBadgeBtn.textContent = cp.badge;
  chapterBadgeBtn.setAttribute('aria-label', pack().hud.chapterBtnAria);
}

function renderChapterPicker() {
  if (!chapterPickerEl) return;
  const p = pack();
  const doneList = codex.getCompletedChapters();
  chapterPickerEl.querySelectorAll('.ch-opt').forEach(btn => {
    const idx = Number(btn.dataset.chapter);
    const cp = getChapterPack(state.lang, idx);
    const ch = getChapter(idx);
    const isActive = idx === state.chapterIdx;
    const isDone = doneList.includes(ch.id);
    btn.classList.toggle('active', isActive);
    btn.classList.toggle('done', isDone);
    btn.innerHTML = '';
    const num = document.createElement('span');
    num.className = 'ch-num';
    num.textContent = isDone ? (cp.pickerNum + ' · ' + p.intro.doneBadge) : cp.pickerNum;
    const title = document.createElement('span');
    title.className = 'ch-title';
    title.textContent = cp.shortTitle;
    const sub = document.createElement('span');
    sub.className = 'ch-sub';
    sub.textContent = cp.subtitle;
    btn.appendChild(num);
    btn.appendChild(title);
    btn.appendChild(sub);
  });
}

// ---------- 炉温旋钮与 3D 联动 ----------
function syncRingProbs() {
  const probs = curProbs();
  const updates = buildRingUpdates(state.lang, state.chapterIdx, probs, state.proMode);
  if (typeof world.setRingProbs === 'function') {
    world.setRingProbs(updates, state.temperature);
  } else {
    world.applyLabels?.({
      rings: Object.fromEntries(updates.map(r => [r.id, { char: r.char, pct: r.tag ? (r.pct + ' · ' + r.tag) : r.pct }])),
    });
  }
}

function updateTempUI() {
  if (!tempPanelEl) return;
  const p = pack();
  const TP = p.tempPanel;
  const T = state.temperature;
  tempPanelEl.setAttribute('aria-label', p.tempPanelAria);
  if (tempTitleEl) tempTitleEl.textContent = state.proMode ? TP.proTitle : TP.title;
  if (tempValueEl) tempValueEl.textContent = 'T = ' + T.toFixed(1);
  if (tempSliderEl) tempSliderEl.value = T.toFixed(1);
  tempPanelEl.querySelectorAll('.temp-preset').forEach((btn, idx) => {
    const preset = TP.presets[idx];
    if (preset) {
      btn.dataset.temp = String(preset.temp);
      btn.textContent = preset.label;
      btn.classList.toggle('active', Math.abs(T - preset.temp) < 0.06);
    }
  });
  if (tempHintEl) {
    const isHot = T >= 1.35;
    const isCold = T <= 0.35;
    tempHintEl.textContent = isHot ? TP.hintHot : (isCold ? TP.hintCold : TP.hintBalanced);
    tempHintEl.classList.toggle('hot', isHot);
  }
}

function setTemperature(val, opts = {}) {
  const prevHot = state.temperature >= 1.35;
  const next = Math.round(clamp(Number(val) || 0.7, 0.1, 1.8) * 10) / 10;
  state.temperature = next;
  updateTempUI();
  syncRingProbs();
  castle.setTemperatureMood?.(next);
  if (state.phase === 'flying') {
    updateWishUI();
    if (prevHot && next <= 1.1 && flight.stage === 'cruise') {
      showCoachKey('cruiseCooled', { temp: next.toFixed(1) });
    }
  }
  if (!opts.silent) audio.dialTick?.(next);
}

// ---------- 第 2 幕：因果遮罩 & 位置编码拆门牌号 ----------
function syncCausalMask() {
  const ch = curChapter();
  const cp = curChapterPack();
  const active = !!ch.hasCausalMask && state.phase === 'ground';
  world.setCausalMaskActive?.(active, cp.causalMaskLabel);
}

function syncPosToggleUI() {
  if (!posToggleBtn) return;
  const ch = curChapter();
  const H = pack().hud;
  const show = !!ch.hasPosDemo && state.phase === 'ground';
  posToggleBtn.classList.toggle('hidden', !show);
  posToggleBtn.classList.toggle('active', state.posScrambled);
  posToggleBtn.textContent = state.posScrambled ? H.posOnBtn : H.posOffBtn;
}

function togglePosScramble(forceVal) {
  const next = typeof forceVal === 'boolean' ? forceVal : !state.posScrambled;
  state.posScrambled = next;
  world.setPosNumbersScrambled?.(next);
  syncPosToggleUI();
  renderSentence();
  updateWishUI();
  audio.ui();
  if (next) {
    showCoachKey('posScrambledOn');
    maybeOpenLesson(2);
  } else {
    showCoachKey('posScrambledOff');
  }
}

function syncChapterVisuals() {
  const ch = curChapter();
  world.applyChapterTheme?.(ch.theme);
  world.applyLabels?.(buildWorldLabels(state.lang, state.chapterIdx, state.proMode, curProbs()));
  castle.applyLabels?.(buildCastleLabels(state.lang, state.chapterIdx, state.proMode));
  syncRingProbs();
  castle.setTemperatureMood?.(state.temperature);
  syncCausalMask();
  syncPosToggleUI();
}

function selectChapter(idx, opts = {}) {
  const nextIdx = clamp(Math.floor(Number(idx) || 0), 0, CHAPTERS.length - 1);
  state.chapterIdx = nextIdx;
  state.temperature = curChapter().defaultTemp;
  state.posScrambled = false;
  state.relayStep = 0;
  world.setPosNumbersScrambled?.(false);
  syncChapterBadgeUI();
  renderChapterPicker();
  updateTempUI();
  if (opts.autoStart || (state.phase !== 'intro' && opts.autoStart !== false)) {
    startGame(true, { skipOnboard: true });
    return;
  }
  world.setLayer(curLayer(0));
  syncChapterVisuals();
  renderSentence();
  updateWishUI();
  updateBowlUI();
  renderFinaleStatic();
  audio.ui();
}

function toggleProMode(forceVal) {
  state.proMode = typeof forceVal === 'boolean' ? forceVal : !state.proMode;
  syncProModeUI();
  renderSentence();
  updateWishUI();
  updateTempUI();
  syncChapterVisuals();
  pedagogy.refreshLanguage();
  codex.refreshLanguage();
  audio.ui();
}

// ---------- HUD 与核心 UI 更新 ----------
function updateHUD() {
  sparkCountEl.textContent = state.sparks + '/3';
  windowCountEl.textContent = state.windows + '/4';
  sparkStatEl.classList.toggle('filled', state.sparks >= 3);
  windowStatEl.classList.toggle('filled', state.windows >= 4);
}

function lockedToSpark() {
  return world.sparkState.active || state.sparkPending;
}
function isReadyToFly() {
  return state.phase === 'ground' && state.builtLayers >= 3 && state.sparks >= 3 && !lockedToSpark();
}

function syncHeads() {
  if (state.builtLayers >= 3) castle.setHeads(3, 3);
  else castle.setHeads(state.builtLayers, state.builtLayers);
}

function syncTokensForLayer() {
  if (state.builtLayers >= 3) world.setLayer({ weights: {} });
  else world.setLayer(curLayer(state.builtLayers));
}

function syncAttentionBeams() {
  if (!world.setAttentionBeams) return;
  attnOrigin.set(player.x, (FLOOR_BASE_Y + castle.builtFloors * FLOOR_H + 0.85) * CASTLE_SCALE, player.z);
  if (state.phase === 'ground' && !lockedToSpark() && !isReadyToFly() && state.builtLayers < 3 && !state.burnt) {
    const layer = curLayer(state.builtLayers);
    const targets = [];
    for (const [id, weight] of Object.entries(layer.weights)) {
      if (weight > 0) targets.push({ id, weight, active: !state.eaten.has(id) });
    }
    world.setAttentionBeams(attnOrigin, targets);
  } else {
    world.setAttentionBeams(attnOrigin, []);
  }
}

function updateWishUI() {
  const H = pack().hud;
  if (state.phase === 'flying') {
    floorLabelEl.textContent = H.flightFloor;
    wishQuestionEl.textContent = H.flightQuestion;
    wishHintEl.textContent = state.temperature >= 1.35 ? H.flightWishHintHot : H.flightWishHint;
    setSentenceFocus([]);
    updateWishMiniStatus();
    return;
  }
  if (state.phase === 'finale') return;
  if (state.phase === 'intro') {
    const l0 = layerInfo(state.lang, 0, state.chapterIdx);
    floorLabelEl.textContent = H.floorTag(1, state.proMode ? l0.proName : l0.name);
    wishQuestionEl.textContent = l0.question;
    wishHintEl.textContent = l0.hint;
    updateWishMiniStatus();
    return;
  }
  const idx0 = Math.min(state.builtLayers, 2);
  const layer = curLayer(idx0);
  const info = layerInfo(state.lang, idx0, state.chapterIdx);
  if (state.builtLayers >= 3) {
    floorLabelEl.textContent = H.allFloorsBuilt;
    if (lockedToSpark()) {
      wishQuestionEl.textContent = H.pickSparkTitle;
      wishHintEl.textContent = H.pickSparkHint;
    } else {
      wishQuestionEl.textContent = H.readyFlyTitle;
      wishHintEl.textContent = H.readyFlyHint;
    }
  } else if (lockedToSpark()) {
    floorLabelEl.textContent = H.floorBuilt(state.builtLayers);
    wishQuestionEl.textContent = H.pickSparkTitle;
    wishHintEl.textContent = H.pickSparkHint;
  } else {
    floorLabelEl.textContent = H.floorTag(layer.index, state.proMode ? info.proName : info.name);
    wishQuestionEl.textContent = info.question;
    wishHintEl.textContent = info.hint;
  }
  const focus = (state.phase === 'ground' && !lockedToSpark() && !isReadyToFly() && state.builtLayers < 3) ? layer.focus : [];
  setSentenceFocus(focus);
  updateWishMiniStatus();
}

function updateBowlUI() {
  const H = pack().hud;
  bowlStatusEl.className = '';
  bowlListEl.className = '';
  if (state.phase === 'boiling') {
    bowlListEl.textContent = bowlSummary();
    bowlStatusEl.textContent = H.bowlBoiling;
    bowlStatusEl.className = 'warn';
    updateWishMiniStatus();
    return;
  }
  if (state.burnt) {
    bowlListEl.textContent = H.bowlBurntList;
    bowlListEl.className = 'burnt';
    bowlStatusEl.textContent = H.bowlBurntStatus;
    bowlStatusEl.className = 'burnt';
  } else if (state.bowl.length === 0) {
    bowlListEl.textContent = H.bowlEmptyList;
    if (state.phase === 'ground' && lockedToSpark()) bowlStatusEl.textContent = H.bowlEmptySpark;
    else if (state.phase === 'ground' && state.builtLayers >= 3 && state.sparks >= 3) bowlStatusEl.textContent = H.bowlEmptyFly;
    else bowlStatusEl.textContent = H.bowlEmptyDefault;
  } else {
    const layer = curLayer(Math.min(state.builtLayers, 2));
    bowlListEl.textContent = state.bowl.map(e => formatQuote(state.lang, tokenChar(state.lang, e.id, state.chapterIdx)) + ' ' + pctText(e.weight)).join(' + ');
    const missing = layer.recipe.filter(id => !state.eaten.has(id));
    if (missing.length) {
      bowlStatusEl.textContent = H.bowlMissing(bowlWordList(missing));
      bowlStatusEl.className = 'warn';
    } else {
      bowlStatusEl.textContent = H.bowlReadyBoil;
      bowlStatusEl.className = 'ok';
    }
  }
  updateWishMiniStatus();
}

function updateBowlVisual() {
  if (state.burnt) { castle.setBowlVisual({ state: 'burnt' }); return; }
  if (state.bowl.length === 0 || state.phase === 'boiling') { castle.setBowlVisual({ state: 'empty' }); return; }
  const c = new THREE.Color(0, 0, 0);
  let sum = 0;
  state.bowl.forEach(e => {
    const tc = new THREE.Color(TOKEN_BY_ID[e.id].accent);
    c.r += tc.r * e.weight; c.g += tc.g * e.weight; c.b += tc.b * e.weight;
    sum += e.weight;
  });
  if (sum > 0) c.multiplyScalar(1 / sum);
  const layer = curLayer(Math.min(state.builtLayers, 2));
  const complete = layer.recipe.every(id => state.eaten.has(id));
  castle.setBowlVisual({ state: complete ? 'complete' : 'partial', color: c.getHex() });
}

function clearFlyInputs() {
  flyTouch.left = false; flyTouch.right = false; flyTouch.up = false; flyTouch.down = false;
  if (touchFlightEl) {
    touchFlightEl.querySelectorAll('.tf-btn.active').forEach(btn => btn.classList.remove('active'));
  }
}

function setFlightUI(on) {
  if (on) {
    bowlBoxEl.classList.add('hidden');
    resetBtn.classList.add('hidden');
    if (posToggleBtn) posToggleBtn.classList.add('hidden');
    actionBtn.classList.add('hidden');
    flightHintEl.classList.remove('hidden');
    touchFlightEl.classList.remove('hidden');
    if (tempPanelEl) tempPanelEl.classList.remove('hidden');
    resetJoystick();
    updateTempUI();
  } else {
    bowlBoxEl.classList.remove('hidden');
    resetBtn.classList.remove('hidden');
    actionBtn.classList.remove('hidden');
    actionBtn.disabled = false;
    flightHintEl.classList.add('hidden');
    touchFlightEl.classList.add('hidden');
    if (tempPanelEl) tempPanelEl.classList.add('hidden');
    syncPosToggleUI();
    clearFlyInputs();
  }
  syncMobileJoystickVisibility();
  lastNearText = null;
  lastActionLabel = null;
}

// ---------- 终章自回归接力条 ----------
function renderFinaleRelay() {
  if (!relayStripEl) return;
  const p = pack();
  const cp = curChapterPack();
  const F = p.finale;
  if (relayTitleEl) relayTitleEl.textContent = F.relayTitle;
  relayStripEl.innerHTML = '';

  const allPrefix = [...cp.relayPrefix];
  allPrefix.forEach(w => {
    const sp = document.createElement('span');
    sp.className = 'relay-chip';
    sp.textContent = w;
    relayStripEl.appendChild(sp);
  });

  const win = document.createElement('span');
  win.className = 'relay-chip winner';
  win.textContent = cp.relayWinner;
  relayStripEl.appendChild(win);

  const steps = cp.relayNext || [];
  const count = Math.min(state.relayStep, steps.length);
  for (let i = 0; i < count; i++) {
    const sp = document.createElement('span');
    sp.className = 'relay-chip added' + (i === count - 1 ? ' latest' : '');
    sp.textContent = steps[i];
    relayStripEl.appendChild(sp);
  }

  if (count < steps.length) {
    const q = document.createElement('span');
    q.className = 'relay-chip next';
    q.textContent = p.qMark;
    relayStripEl.appendChild(q);
  }

  if (relayNoteEl) {
    const lastWord = count > 0 ? steps[count - 1] : '';
    relayNoteEl.textContent = F.relayStepText(count, lastWord);
  }
  if (relayStepBtn) {
    relayStepBtn.textContent = count >= steps.length ? F.relayResetBtn : F.relayNextBtn;
  }
}

function renderFinaleActions() {
  const p = pack();
  const F = p.finale;
  if (replayBtn) replayBtn.textContent = F.replayBtn;
  if (!nextChapterBtn) return;
  if (state.chapterIdx < CHAPTERS.length - 1) {
    const nextCp = getChapterPack(state.lang, state.chapterIdx + 1);
    nextChapterBtn.textContent = F.nextChapterBtn(state.chapterIdx + 2, nextCp.shortTitle);
  } else {
    nextChapterBtn.textContent = F.openCodexFinaleBtn(codex.getBadges().length);
  }
}

function renderFinaleStatic() {
  const p = pack();
  const cp = curChapterPack();
  finaleKickerEl.textContent = p.finale.kicker + ' · ' + cp.badge;
  finaleTitleEl.textContent = p.finale.title;
  finaleSentenceEl.innerHTML = cp.finaleSentenceHtml;
  finaleLeadEl.innerHTML = cp.finaleLeadHtml;
  finaleRecapEl.innerHTML = '';
  p.recap.forEach(item => {
    const card = document.createElement('div');
    card.className = 'recap-item';
    const t = document.createElement('span');
    t.className = 'ri';
    t.textContent = item.title;
    const s = document.createElement('span');
    s.textContent = item.desc;
    card.appendChild(t);
    card.appendChild(s);
    finaleRecapEl.appendChild(card);
  });
  finaleNoteEl.textContent = p.finale.note;
  renderFinaleRelay();
  renderFinaleActions();
}

// ---------- 帮助弹窗 ----------
function updateHelpLiveHint() {
  if (!helpLiveHintEl) return;
  const layer = curLayer(Math.min(state.builtLayers, 2));
  const missing = state.builtLayers < 3 ? layer.recipe.filter(id => !state.eaten.has(id)) : [];
  const bowlReady = state.phase === 'ground' && !state.burnt && state.bowl.length > 0 && missing.length === 0;
  const missingNames = state.phase === 'ground' && !state.burnt && state.bowl.length > 0 && missing.length > 0
    ? bowlWordList(missing)
    : '';
  const pcts = curPercents();
  helpLiveHintEl.textContent = buildHelpLiveHint(state.lang, {
    chapterIdx: state.chapterIdx,
    phase: state.phase,
    flightStage: flight.stage,
    tokenizeOpen: pedagogy.isTokenizeOpen(),
    builtLayers: state.builtLayers,
    sparks: state.sparks,
    burnt: state.burnt,
    sparkPending: state.sparkPending,
    sparkActive: world.sparkState.active,
    readyToFly: isReadyToFly(),
    bowlReady,
    missingNames,
    temperature: state.temperature,
    winnerPct: (pcts.spark ?? 62) + '%',
  });
}

function renderHelpStatic() {
  const p = pack();
  const H = p.help;
  helpKickerEl.textContent = H.kicker;
  helpTitleEl.textContent = H.title;
  if (helpTourBtn) helpTourBtn.textContent = H.tourBtn;
  helpCloseBtn.textContent = H.closeBtn;
  helpControlsTitleEl.textContent = H.controlsTitle;
  helpMapTitleEl.textContent = H.mapTitle;

  helpStepsEl.innerHTML = '';
  H.steps.forEach(st => {
    const row = document.createElement('div');
    row.className = 'help-step';
    const badge = document.createElement('span');
    badge.className = 'help-step-num';
    badge.textContent = st.num;
    const body = document.createElement('div');
    body.className = 'help-step-body';
    const title = document.createElement('strong');
    title.textContent = st.title;
    const desc = document.createElement('span');
    desc.textContent = st.desc;
    body.appendChild(title);
    body.appendChild(desc);
    row.appendChild(badge);
    row.appendChild(body);
    helpStepsEl.appendChild(row);
  });

  helpControlsEl.innerHTML = '';
  H.controls.forEach(c => {
    const row = document.createElement('div');
    row.className = 'help-ctrl-row';
    const k = document.createElement('span');
    k.className = 'help-ctrl-key';
    k.textContent = c.keys;
    const d = document.createElement('span');
    d.className = 'help-ctrl-desc';
    d.textContent = c.desc;
    row.appendChild(k);
    row.appendChild(d);
    helpControlsEl.appendChild(row);
  });

  helpRecapEl.innerHTML = '';
  p.recap.forEach(item => {
    const card = document.createElement('div');
    card.className = 'recap-item';
    const t = document.createElement('span');
    t.className = 'ri';
    t.textContent = item.title;
    const s = document.createElement('span');
    s.textContent = item.desc;
    card.appendChild(t);
    card.appendChild(s);
    helpRecapEl.appendChild(card);
  });
  updateHelpLiveHint();
}

function setHelpOpen(open) {
  const next = !!open;
  if (state.helpOpen === next) {
    if (next) updateHelpLiveHint();
    return;
  }
  state.helpOpen = next;
  helpModalEl.classList.toggle('hidden', !next);
  if (next) {
    keys.clear();
    clearFlyInputs();
    resetJoystick();
    auto.active = false;
    pedagogy.hideLesson();
    if (state.drawerOpen) toggleMobileDrawer(false);
    if (state.codexOpen) codex.close();
    updateHelpLiveHint();
  }
  syncMobileJoystickVisibility();
  audio.ui();
}

function toggleHelp() {
  setHelpOpen(!state.helpOpen);
}

// ---------- 双语全量刷新 ----------
function applyLanguage(lang) {
  state.lang = lang === 'en' ? 'en' : 'zh-CN';
  const p = pack();
  document.documentElement.lang = p.htmlLang;
  document.title = p.docTitle;
  stageEl.setAttribute('aria-label', p.stageAria);
  syncCameraUI();
  $('wishCard').setAttribute('aria-label', p.wishAria);
  finaleEl.setAttribute('aria-label', p.finaleAria);
  touchFlightEl.setAttribute('aria-label', p.touchFlightAria);
  const btnL = touchFlightEl.querySelector('[data-fly="left"]');
  const btnR = touchFlightEl.querySelector('[data-fly="right"]');
  const btnU = touchFlightEl.querySelector('[data-fly="up"]');
  const btnD = touchFlightEl.querySelector('[data-fly="down"]');
  if (btnL) btnL.setAttribute('aria-label', p.touchTurnLeft);
  if (btnR) btnR.setAttribute('aria-label', p.touchTurnRight);
  if (btnU) btnU.setAttribute('aria-label', p.touchClimb);
  if (btnD) btnD.setAttribute('aria-label', p.touchDive);

  // HUD 静态文字
  sparkLabelEl.textContent = p.hud.sparkLabel;
  windowLabelEl.textContent = p.hud.windowLabel;
  if (mobileMenuBtn) {
    mobileMenuBtn.setAttribute('aria-label', state.drawerOpen ? p.hud.mobileMenuCloseAria : p.hud.mobileMenuAria);
  }
  if (mobileJoystickEl) {
    mobileJoystickEl.setAttribute('aria-label', p.hud.joystickAria);
  }
  applyWishCollapsedUI();
  langBtn.textContent = p.hud.langBtn;
  langBtn.setAttribute('aria-label', p.hud.langBtnAria);
  helpBtn.textContent = p.hud.helpBtn;
  helpBtn.setAttribute('aria-label', p.hud.helpBtnAria);
  restartBtn.textContent = p.hud.restartBtn;
  bowlTitleEl.textContent = p.hud.bowlTitle;
  resetBtn.textContent = p.hud.resetBtn;
  flightHintEl.textContent = p.hud.flightHint;
  setMuteLabel();
  syncChapterBadgeUI();
  syncCodexBadgesUI();
  syncProModeUI();
  syncPosToggleUI();
  updateTempUI();

  // Intro 卡片
  introKickerEl.textContent = p.intro.kicker;
  introT1El.textContent = p.intro.t1;
  introT2El.textContent = p.intro.t2;
  introTaglineEl.innerHTML = p.intro.taglineHtml;
  renderChapterPicker();
  introHowtoEl.innerHTML = '';
  p.intro.how.forEach(item => {
    const row = document.createElement('div');
    row.className = 'how desktop-only';
    const k = document.createElement('span');
    k.className = 'keys';
    k.innerHTML = item.keysHtml;
    const d = document.createElement('span');
    d.className = 'desc';
    d.innerHTML = item.descHtml;
    row.appendChild(k);
    row.appendChild(d);
    introHowtoEl.appendChild(row);
  });
  (p.intro.howTouch || []).forEach(item => {
    const row = document.createElement('div');
    row.className = 'how touch-only';
    const k = document.createElement('span');
    k.className = 'keys';
    k.innerHTML = item.keysHtml;
    const d = document.createElement('span');
    d.className = 'desc';
    d.innerHTML = item.descHtml;
    row.appendChild(k);
    row.appendChild(d);
    introHowtoEl.appendChild(row);
  });
  introStorylineEl.textContent = p.intro.storyline;
  startBtn.textContent = p.intro.startBtn;
  if (introTourBtn) introTourBtn.textContent = p.intro.tourBtn;
  if (introLangBtn) introLangBtn.textContent = p.intro.langBtn;
  introFootnoteEl.textContent = p.intro.footnote;

  // Finale + 帮助 + 新手引导 + 教学浮条 + 8 站图鉴
  renderFinaleStatic();
  renderHelpStatic();
  onboarding.refreshLanguage();
  pedagogy.refreshLanguage();
  codex.refreshLanguage();

  // 句子条 + 动态面板 + 教练提示 + 3D 标签
  renderSentence();
  updateHUD();
  updateWishUI();
  updateBowlUI();
  if (state.phase === 'boiling') {
    actionBtn.textContent = p.action.boiling;
    lastActionLabel = p.action.boiling;
  } else {
    updateActionUIForce();
  }
  if (state.phase === 'flying' && flight.stage === 'takeoff') {
    nearInfoEl.textContent = p.near.takeoff;
    nearInfoEl.style.display = '';
    lastNearText = nearInfoEl.textContent;
  }
  refreshCoach();
  syncChapterVisuals();
}

function toggleLanguage() {
  applyLanguage(state.lang === 'zh-CN' ? 'en' : 'zh-CN');
  audio.ui();
}

// ---------- 导航信息与操作按钮 ----------
function computeNear() {
  if (state.phase !== 'ground') return { type: null };
  if (lockedToSpark()) return { type: 'spark' };
  if (isReadyToFly()) return { type: 'fly' };
  let best = null, bd = 1e9;
  for (const t of TOKENS) {
    if (state.eaten.has(t.id)) continue;
    const d = Math.hypot(player.x - t.pos[0], player.z - t.pos[1]);
    if (d <= 9.5 && d < bd) { bd = d; best = t; }
  }
  if (best) return { type: 'token', token: best, dist: bd };
  const dB = Math.hypot(player.x, player.z);
  if (dB <= 9.0) return { type: 'boiler', dist: dB };
  return { type: null };
}

function tickNearUI() {
  if (state.phase !== 'ground') return;
  const p = pack();
  const N = p.near;
  const A = p.action;
  const near = computeNear();
  let text = '', label = A.default;

  if (state.burnt) {
    text = near.type === 'boiler' ? N.boilerBurnt : N.burnt;
    label = A.dumpBurntGuide || A.dumpRetry;
  } else if (near.type === 'spark') {
    text = (state.sparkPending && !world.sparkState.active) ? N.sparkPending : N.sparkLanded;
    label = A.pickSpark;
  } else if (near.type === 'fly') {
    text = N.flyReady;
    label = A.takeoff;
  } else if (near.type === 'token') {
    const tk = near.token;
    const layer = curLayer(Math.min(state.builtLayers, 2));
    const w = layer.weights[tk.id] || 0;
    const ch = tokenChar(state.lang, tk.id, state.chapterIdx);
    const sign = tokenSign(state.lang, tk.id, state.chapterIdx);
    if (w > 0) {
      const pips = '✦'.repeat(pipsFor(w)) + '·'.repeat(3 - pipsFor(w));
      text = N.tokenGood(ch, sign, pips, pctText(w));
    } else {
      text = N.tokenBad(ch, sign);
    }
    label = A.eatToken(ch);
  } else if (near.type === 'boiler') {
    const layer = curLayer(Math.min(state.builtLayers, 2));
    if (state.bowl.length === 0) text = N.boilerEmpty;
    else {
      const missing = layer.recipe.filter(id => !state.eaten.has(id));
      text = missing.length ? N.boilerMissing(bowlWordList(missing)) : N.boilerReady;
    }
    label = A.boil;
  } else if (state.bowl.length) {
    const layer = curLayer(Math.min(state.builtLayers, 2));
    const missing = layer.recipe.filter(id => !state.eaten.has(id));
    text = missing.length ? N.openMissing(bowlWordList(missing)) : N.openReady;
  }

  if (text !== lastNearText) {
    lastNearText = text;
    nearInfoEl.textContent = text;
    nearInfoEl.style.display = text ? '' : 'none';
  }
  if (isTouchOrNarrow()) {
    label = String(label).replace(/\s*[（(](?:空格|Space|R|F)[）)]/g, '').trim();
  }
  if (label !== lastActionLabel) {
    lastActionLabel = label;
    actionBtn.textContent = label;
  }
  syncGuideTarget();
}

function updateActionUIForce() {
  lastNearText = null;
  lastActionLabel = null;
  if (state.phase === 'ground') tickNearUI();
}

// ---------- 计时器 ----------
function schedule(delay, fn) {
  state.timers.push({ t: delay, fn });
}
function clearTimers() {
  state.timers.length = 0;
}
function tickTimers(dt) {
  if (!state.timers.length) return;
  const due = [];
  for (let i = state.timers.length - 1; i >= 0; i--) {
    const tm = state.timers[i];
    tm.t -= dt;
    if (tm.t <= 0) { state.timers.splice(i, 1); due.unshift(tm); }
  }
  for (const tm of due) tm.fn();
}

// ---------- 音效与 UI 按钮 ----------
function setMuteLabel() {
  const H = pack().hud;
  muteBtn.textContent = state.muted ? H.muteOff : H.muteOn;
  muteBtn.classList.toggle('off', state.muted);
}
function toggleMute() {
  state.muted = !state.muted;
  audio.setMuted(state.muted);
  setMuteLabel();
  audio.ui();
}

// ---------- 吃 / 倒掉 / 开煮 ----------
function doAction() {
  if (isPaused()) return;
  if (pedagogy.isTokenizeOpen()) {
    pedagogy.dismissTokenize(false);
    return;
  }
  if (state.phase !== 'ground') return;
  if (state.burnt) {
    resetBowl();
    return;
  }
  const near = computeNear();
  if (near.type === 'spark') {
    audio.ui();
    if (state.sparkPending && !world.sparkState.active) showCoachKey('sparkPending');
    else showCoachKey('sparkLanded');
    return;
  }
  if (near.type === 'fly') { startTakeoff(); return; }
  if (near.type === 'token') { tryEat(near.token.id); return; }
  if (near.type === 'boiler') { tryBoil(); return; }
  if (state.sparks < 3) {
    if (state.bowl.length) {
      const layer = curLayer(Math.min(state.builtLayers, 2));
      const missing = layer.recipe.filter(id => !state.eaten.has(id));
      if (missing.length) showCoachKey('missingOpen', { missingIds: missing });
      else showCoachKey('readyBoilOpen');
    } else if (state.builtLayers === 0) {
      audio.ui();
      showCoachKey('nudgeFirst', { keyStart: true });
    } else {
      audio.ui();
      showCoachKey('goFindScent');
    }
  } else {
    showCoachKey('readyFlyPrompt');
  }
}

function tryEat(id) {
  if (state.phase !== 'ground' || lockedToSpark() || isReadyToFly()) return;
  if (state.eaten.has(id)) return;
  if (state.burnt) {
    resetBowl();
    return;
  }
  const layerIdx = Math.min(state.builtLayers, 2);
  const layer = curLayer(layerIdx);
  const tk = TOKEN_BY_ID[id];
  const weight = layer.weights[id] || 0;
  state.eaten.add(id);
  world.eatToken(id);
  const anchor = world.tokenAnchor(id, tmpV);
  if (weight <= 0) {
    const eatenSnapshot = [...state.eaten];
    state.bowl = [{ id, weight: 0 }];
    state.burnt = true;
    state.burntDiag = { wrongId: id, layerIdx, eatenSnapshot };
    audio.wrong();
    fx.burst({ x: anchor.x, y: 3.6, z: anchor.z }, [0x6a4a3a, 0x9a6a3a, 0x40302a], 18, { speed: 3.6, up: 1.6, life: 0.9, size: 0.55 });
    updateBowlVisual();
    updateBowlUI();
    updateActionUIForce();
    syncAttentionBeams();
    syncGuideTarget(true);
    showCoachKey('burntCustom', { diag: state.burntDiag });
    return;
  }
  state.bowl.push({ id, weight });
  audio.munch(tk.num - 1);
  fx.burst({ x: anchor.x, y: 4.2, z: anchor.z }, [tk.accent, tk.color, 0xffffff], 24, { speed: 4.8, up: 2.6, life: 0.9, size: 0.62 });
  updateBowlVisual();
  updateBowlUI();
  updateActionUIForce();
  syncAttentionBeams();
  syncGuideTarget(true);
  const missing = layer.recipe.filter(rid => !state.eaten.has(rid));
  if (missing.length === 0) {
    audio.chime();
    showCoachKey('guideBoiler');
    if (layer.recipe.length >= 2) maybeOpenLesson(3);
    else maybeOpenLesson(1);
  } else {
    showCoachKey('eatPartial', { tokenId: id, weight, missingIds: missing });
    maybeOpenLesson(1);
  }
}

function resetBowl() {
  if (state.phase === 'flying' && flight.stage === 'cruise') {
    resetFlightStart('resetFlight');
    return;
  }
  if (state.phase !== 'ground') return;
  if (state.bowl.length === 0 && !state.burnt) {
    audio.ui();
    showCoachKey('resetEmpty');
    return;
  }
  if (lockedToSpark() || isReadyToFly()) return;
  state.bowl = [];
  state.burnt = false;
  state.burntDiag = null;
  state.eaten.clear();
  bowlShake = 0;
  world.restoreTokens();
  audio.reset();
  castle.setBowlVisual({ state: 'empty' });
  updateBowlUI();
  updateBowlVisual();
  updateActionUIForce();
  syncAttentionBeams();
  syncGuideTarget(true);
  showCoachKey('resetDone');
}

function tryBoil() {
  if (state.phase !== 'ground' || lockedToSpark() || isReadyToFly()) return;
  const layerIdx = Math.min(state.builtLayers, 2);
  const layer = curLayer(layerIdx);
  if (state.burnt) {
    audio.ui();
    showCoachKey('boilBurnt');
    return;
  }
  if (state.bowl.length === 0) {
    audio.ui();
    showCoachKey('boilEmpty');
    return;
  }
  const missing = layer.recipe.filter(id => !state.eaten.has(id));
  if (missing.length) {
    audio.leak();
    bowlShake = 1;
    showCoachKey('boilLeak', { missingIds: missing, withWeights: true, layerIdx });
    fx.burst(castle.bowlAnchorWorld(tmpV), [0x7f8fa8, 0xbfd0e0], 8, { speed: 2.6, up: 1.2, life: 0.6, size: 0.4 });
    return;
  }
  startBoil();
}

function removeBoilBlobs() {
  boil.blobs.forEach(b => {
    scene.remove(b.sphere);
    scene.remove(b.cube);
    b.sphere.material.dispose();
    b.cube.material.dispose();
  });
  boil.blobs = [];
}

function startBoil() {
  if (state.phase !== 'ground') return;
  const layerIdx = Math.min(state.builtLayers, 2);
  const layer = curLayer(layerIdx);
  state.phase = 'boiling';
  auto.active = false;
  resetJoystick();
  syncMobileJoystickVisibility();
  player.speed = 0;
  boil.active = true;
  boil.t = 0;
  boil.layer = layer;
  boil.layerIdx = layerIdx;
  removeBoilBlobs();
  syncAttentionBeams();
  syncGuideTarget(true);
  const startPos = castle.bowlAnchorWorld(new THREE.Vector3());
  const topPos = new THREE.Vector3(0, 4.9, 0);
  const endPos = new THREE.Vector3(player.x, (FLOOR_BASE_Y + castle.builtFloors * FLOOR_H + 0.95) * CASTLE_SCALE, player.z);
  boil.endPos = endPos;
  state.bowl.forEach((entry, i) => {
    const accent = TOKEN_BY_ID[entry.id].accent;
    const matS = new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.96 });
    const matC = new THREE.MeshBasicMaterial({ color: 0xffe2a0 });
    const sphere = new THREE.Mesh(blobGeo, matS);
    const cube = new THREE.Mesh(blobCubeGeo, matC);
    sphere.visible = false; cube.visible = false;
    scene.add(sphere); scene.add(cube);
    boil.blobs.push({
      id: entry.id, weight: entry.weight, accent, sphere, cube, start: startPos.clone(), top: topPos.clone(), end: endPos.clone(),
      midIn: new THREE.Vector3((startPos.x + topPos.x) / 2, Math.max(startPos.y, topPos.y) + 2.6, (startPos.z + topPos.z) / 2),
      midOut: new THREE.Vector3((topPos.x + endPos.x) / 2, Math.max(topPos.y, endPos.y) + 3.2, (topPos.z + endPos.z) / 2),
      offset: i * 0.22, gurgled: false,
    });
  });
  audio.gurgle();
  castle.setBowlVisual({ state: 'empty' });
  actionBtn.disabled = true;
  actionBtn.textContent = pack().action.boiling;
  lastActionLabel = actionBtn.textContent;
  updateBowlUI();
  showCoachKey('boilStart', { layerIdx });
}

function updateBoil(dt) {
  boil.t += dt;
  world.setBoilerSurge(1);
  const n = boil.blobs.length;
  boil.blobs.forEach(b => {
    const l = boil.t - b.offset;
    b.sphere.visible = false; b.cube.visible = false;
    if (l < 0) return;
    if (l < 0.55) {
      const k = smooth01(l / 0.55);
      const inv = 1 - k;
      b.sphere.visible = true;
      b.sphere.position.set(
        inv * inv * b.start.x + 2 * inv * k * b.midIn.x + k * k * b.top.x,
        inv * inv * b.start.y + 2 * inv * k * b.midIn.y + k * k * b.top.y,
        inv * inv * b.start.z + 2 * inv * k * b.midIn.z + k * k * b.top.z
      );
      b.sphere.scale.setScalar(0.72);
    } else if (l < 1.05) {
      if (!b.gurgled) { b.gurgled = true; audio.gurgle(); }
      const k = smooth01((l - 0.55) / 0.5);
      b.sphere.visible = true;
      b.sphere.position.set(b.top.x, b.top.y + 0.25 * k + Math.sin(k * 24) * 0.05, b.top.z);
      b.sphere.scale.setScalar(0.72 + 1.6 * k);
      if (Math.random() < dt * 26) fx.burst({ x: 0, y: 4.4, z: 0 }, [b.accent, 0xffe2a0], 2, { speed: 2.6, up: 2.2, life: 0.6, size: 0.45, gravity: -1.5 });
    } else if (l < 1.5) {
      const k = smooth01((l - 1.05) / 0.45);
      b.sphere.visible = true;
      b.sphere.position.set(b.top.x, b.top.y + 0.25 + 0.15 * k, b.top.z);
      b.sphere.scale.setScalar(2.32 - 1.72 * k);
    } else if (l < 2.05) {
      const k = smooth01((l - 1.5) / 0.55);
      const inv = 1 - k;
      b.cube.visible = true;
      b.cube.position.set(
        inv * inv * b.top.x + 2 * inv * k * b.midOut.x + k * k * b.end.x,
        inv * inv * b.top.y + 2 * inv * k * b.midOut.y + k * k * b.end.y,
        inv * inv * b.top.z + 2 * inv * k * b.midOut.z + k * k * b.end.z
      );
      b.cube.rotation.set(k * 4.4, k * 5.2, k * 2.6);
      b.cube.scale.setScalar(0.66 + 0.12 * Math.sin(k * Math.PI));
    }
  });
  const total = 2.05 + (n - 1) * 0.22 + 0.25;
  if (boil.t >= total) finishBoil();
}

function finishBoil() {
  const layer = boil.layer || curLayer(Math.min(state.builtLayers, 2));
  boil.active = false;
  removeBoilBlobs();
  state.phase = 'ground';
  state.builtLayers = layer.index;
  state.bowl = [];
  state.burnt = false;
  state.burntDiag = null;
  state.eaten.clear();
  state.sparkPending = true;
  world.restoreTokens();
  castle.addFloor(layer.index - 1, layer);
  castle.setBowlVisual({ state: 'empty' });
  syncHeads();
  actionBtn.disabled = false;
  lastActionLabel = null;
  const layerIdx = layer.index - 1;
  const deckWorld = { x: player.x, y: (FLOOR_BASE_Y + layerIdx * FLOOR_H + 0.95) * CASTLE_SCALE, z: player.z };
  fx.burst(deckWorld, [0xffd36a, 0xffb347, 0xffffff], 36, { speed: 5.6, up: 3.2, life: 1.0, size: 0.7 });
  fx.burst(castle.bowlAnchorWorld(tmpV), [0xffd36a, 0xffe9b0], 12, { speed: 2.6, up: 1.8, life: 0.7, size: 0.42 });
  audio.build();
  showCoachKey('floorDone', { idx: layer.index });
  if (layer.index === 1) maybeOpenLesson(5);
  updateHUD();
  updateWishUI();
  updateBowlUI();
  updateBowlVisual();
  updateActionUIForce();
  syncAttentionBeams();
  syncGuideTarget(true);
  syncMobileJoystickVisibility();
  const idx = layerIdx;
  schedule(1.25, () => {
    if (state.phase !== 'ground') return;
    state.sparkPending = false;
    state.sparkLandedNoted = false;
    const from = castle.chimneyTip.getWorldPosition(new THREE.Vector3());
    world.dropSpark(idx, from);
    fx.burst(from, [0xffd36a, 0xffb347, 0xfff2b0], 26, { speed: 6.5, up: 4.5, life: 1.0, size: 0.65, gravity: -3 });
    audio.sparkle();
    showCoachKey('sparkDropped');
    updateWishUI();
    updateBowlUI();
    updateActionUIForce();
    syncGuideTarget(true);
  });
}

function collectSparkPickup() {
  const sp = world.sparkState;
  if (!sp.active || !sp.landed) return;
  const px = sp.x, pz = sp.z;
  world.collectSpark();
  state.sparkLandedNoted = false;
  state.sparks = Math.min(3, state.sparks + 1);
  state.windows = Math.max(state.windows, Math.min(3, state.sparks));
  const winIdx = state.sparks - 1;
  castle.setWindowLit(winIdx, true);
  castle.setWindowLitAt(winIdx, state.time);
  fx.burst({ x: px, y: 2.2, z: pz }, [0xffd36a, 0xfff2b0, 0xffb347], 34, { speed: 5.5, up: 3.8, life: 1.1, size: 0.7 });
  fx.burst({ x: player.x, y: (FLOOR_BASE_Y + state.builtLayers * FLOOR_H + 1.2) * CASTLE_SCALE, z: player.z }, [0xffd36a, 0xffb347], 14, { speed: 4.2, up: 2.6, life: 0.9, size: 0.55 });
  audio.sparkle();
  if (state.sparks >= 3) {
    syncHeads();
    fx.burst({ x: player.x, y: 4.6, z: player.z }, [0xffd36a, 0xff8a2e, 0xfff2b0], 40, { speed: 6.2, up: 3.6, life: 1.2, size: 0.68 });
    showCoachKey('sparkAllReady');
  } else {
    const nextTokId = curLayer(Math.min(state.builtLayers, 2)).recipe[0];
    showCoachKey('sparkCollected', { sparks: state.sparks, nextLayer: state.builtLayers + 1, tokenId: nextTokId });
    if (state.builtLayers === 1 && state.chapterIdx === 0) maybeOpenLesson(2);
  }
  syncTokensForLayer();
  updateHUD();
  updateWishUI();
  updateBowlUI();
  updateBowlVisual();
  updateActionUIForce();
  syncAttentionBeams();
  syncGuideTarget(true);
}

// ---------- 起飞与飞行 ----------
function tryTakeoff() {
  if (isPaused()) return;
  if (state.phase !== 'ground') return;
  if (!isReadyToFly()) {
    const left = Math.max(0, 3 - state.sparks);
    audio.wingFail();
    showCoachKey('wingFail', { left });
    return;
  }
  startTakeoff();
}

function startTakeoff() {
  if (state.phase !== 'ground') return;
  clearTimers();
  pedagogy.dismissTokenize(true);
  if (state.posScrambled) {
    state.posScrambled = false;
    world.setPosNumbersScrambled?.(false);
    renderSentence();
  }
  state.phase = 'flying';
  flight.stage = 'takeoff';
  flight.result = null;
  flight.resultT = 0;
  flight.t = 0;
  const startYaw = wrapAngle(player.yaw);
  player.yaw = startYaw;
  flight.fromX = player.x; flight.fromZ = player.z; flight.fromYaw = startYaw;
  flight.x = player.x; flight.y = 0; flight.z = player.z; flight.yaw = startYaw;
  flight.orbitA = 0;
  player.speed = 0; player.stride = 0;
  auto.active = false;
  keys.clear();
  clearFlyInputs();
  castle.setFlightVisualMode?.(true);
  syncCausalMask();
  syncAttentionBeams();
  syncGuideTarget(true);
  syncRingProbs();
  castle.setTemperatureMood?.(state.temperature);
  setFlightUI(true);
  updateWishUI();
  nearInfoEl.textContent = pack().near.takeoff;
  nearInfoEl.style.display = '';
  lastNearText = nearInfoEl.textContent;
  showCoachKey('takeoffStart');
  audio.takeoff();
  fx.burst({ x: player.x, y: 2.4, z: player.z }, [0xffd36a, 0xff8a2e, 0xfff2b0], 44, { speed: 7, up: 4.2, life: 1.25, size: 0.78, gravity: -2.2 });
}

function resolveRing(ring) {
  const ch = curChapter();
  const pcts = curPercents();
  const pctStr = (pcts[ring.id] ?? 0) + '%';
  flight.stage = 'result';
  flight.resultT = 0;
  flight.ringId = ring.id;
  flight.orbitA = 0;
  clearFlyInputs();

  if (ring.id === ch.winnerRingId) {
    flight.result = 'spark';
    world.flashRing(ring.id);
    world.setAurora(0.85);
    world.playAutoregressivePulse?.(ringChar(state.lang, ring.id, state.chapterIdx));
    fx.burst({ x: ring.x, y: 40, z: RING_Z }, [0xffd36a, 0xfff2b0, 0xff9a3a, 0xffffff], 76, { speed: 9, up: 2.6, life: 1.5, size: 0.82, gravity: -1.4, jitter: 1.8 });
    fx.burst({ x: flight.x, y: flight.y + 4.2, z: flight.z }, [0xffd36a, 0xfff2b0, 0xff9a3a], 44, { speed: 6, up: 3.2, life: 1.15, size: 0.68 });
    audio.ringGood();
    state.windows = 4;
    castle.setWindowLit(3, true);
    castle.setWindowLitAt(3, state.time);
    castle.attachStarToken();
    castle.applyLabels?.(buildCastleLabels(state.lang, state.chapterIdx, state.proMode));
    codex.markChapterDone(ch.id);
    renderChapterPicker();
    updateHUD();
    completeSentence();
    showCoachKey('ringSpark1', { ringId: ring.id, pctStr });
    schedule(2.0, () => {
      if (state.phase === 'flying' && flight.result === 'spark') {
        showCoachKey('ringSpark2', { ringId: ring.id, pctStr });
      }
    });
    schedule(3.5, () => {
      if (state.phase === 'flying' && flight.result === 'spark') enterFinale();
    });
  } else {
    flight.result = 'wrong';
    world.wobbleRing(ring.id);
    castle.furnaceLight.color.set(0x9be07a);
    fx.burst({ x: flight.x, y: flight.y + 2.5, z: flight.z }, [ring.color, 0x6a5a4a, 0x4a3a2a], 28, { speed: 4.4, up: 1.6, life: 0.95, size: 0.58, gravity: -2 });
    audio.ringBad();
    if (state.temperature >= 1.35) {
      showCoachKey('ringHallucinationHot', { ringId: ring.id, pctStr, temp: state.temperature.toFixed(1) });
    } else {
      showCoachKey('ringWrong', { ringId: ring.id, pctStr });
    }
    schedule(2.4, () => {
      if (state.phase === 'flying' && flight.stage === 'result' && flight.result === 'wrong') {
        resetFlightStart('ringRetry');
      }
    });
  }
}

function resolveMiss() {
  flight.stage = 'result';
  flight.result = 'miss';
  flight.resultT = 0;
  flight.ringId = null;
  clearFlyInputs();
  castle.furnaceLight.color.set(0x9be07a);
  audio.ringBad();
  showCoachKey('ringMiss');
  schedule(1.9, () => {
    if (state.phase === 'flying' && flight.stage === 'result' && flight.result === 'miss') {
      resetFlightStart('ringRetry');
    }
  });
}

function resetFlightStart(coachKey) {
  flight.stage = 'cruise';
  flight.result = null;
  flight.resultT = 0;
  flight.ringId = null;
  flight.x = FLIGHT_START.x; flight.y = FLIGHT_START.y; flight.z = FLIGHT_START.z;
  flight.yaw = 0;
  clearFlyInputs();
  castle.furnaceLight.color.set(0xff8a3c);
  castle.setTemperatureMood?.(state.temperature);
  camSnap = true;
  nearInfoEl.textContent = '';
  nearInfoEl.style.display = 'none';
  lastNearText = null;
  showCoachKey(coachKey);
  audio.ui();
}

function enterFinale() {
  if (state.phase === 'finale') return;
  state.phase = 'finale';
  state.relayStep = 0;
  flight.stage = 'finale';
  flight.orbitA = -0.35;
  world.setAurora(1);
  world.setRingsVisible(false);
  castle.setFlightVisualMode?.(true);
  clearFlyInputs();
  resetJoystick();
  if (state.drawerOpen) toggleMobileDrawer(false);
  setHelpOpen(false);
  pedagogy.hideLesson();
  syncGuideTarget(true);
  syncMobileJoystickVisibility();
  finaleFxT = 0;
  renderFinaleStatic();
  hudEl.classList.add('hidden');
  touchFlightEl.classList.add('hidden');
  if (tempPanelEl) tempPanelEl.classList.add('hidden');
  introEl.classList.add('hidden');
  finaleEl.classList.remove('hidden');
  audio.aurora();
  fx.burst({ x: flight.x, y: flight.y + 4, z: flight.z - 2 }, [0x8ff2c8, 0xffe38a, 0xa9b8ff, 0xff9ad1], 60, { speed: 8, up: 3.4, life: 1.8, size: 0.8, gravity: -1.0, jitter: 2 });
}

function updateFlight(dt) {
  if (state.phase === 'flying') {
    if (flight.stage === 'takeoff') {
      flight.t = Math.min(1, flight.t + dt / 2.3);
      const k = smooth01(flight.t);
      flight.x = lerp(flight.fromX, FLIGHT_START.x, k);
      flight.z = lerp(flight.fromZ, FLIGHT_START.z, k);
      flight.y = 40 * easeInOutCubic(flight.t);
      flight.yaw = lerp(flight.fromYaw, 0, k);
      if (flight.t >= 1) {
        flight.stage = 'cruise';
        flight.x = FLIGHT_START.x; flight.y = FLIGHT_START.y; flight.z = FLIGHT_START.z; flight.yaw = 0;
        world.setRingsVisible(true);
        syncRingProbs();
        audio.chime();
        nearInfoEl.textContent = '';
        nearInfoEl.style.display = 'none';
        lastNearText = null;
        if (state.temperature >= 1.35) showCoachKey('cruiseStartHot');
        else showCoachKey('cruiseStart');
        maybeOpenLesson(6);
      }
    } else if (flight.stage === 'cruise') {
      const right = (keys.has('ArrowRight') || keys.has('KeyD') || flyTouch.right) ? 1 : 0;
      const left = (keys.has('ArrowLeft') || keys.has('KeyA') || flyTouch.left) ? 1 : 0;
      const up = (keys.has('ArrowUp') || keys.has('KeyW') || flyTouch.up) ? 1 : 0;
      const down = (keys.has('ArrowDown') || keys.has('KeyS') || flyTouch.down) ? 1 : 0;
      const steerX = right - left;
      const steerY = up - down;

      flight.yaw = clamp(flight.yaw + steerX * 1.15 * dt, -1.0, 1.0);
      flight.y = clamp(flight.y + steerY * 7.2 * dt, 34.5, 45.5);
      const speed = 11.5;
      flight.x = clamp(flight.x + Math.sin(flight.yaw) * speed * dt, -32, 32);
      flight.z -= Math.cos(flight.yaw) * speed * dt;
      if (flight.z <= RING_Z) {
        let hit = null, bestD = 1e9;
        for (const r of RINGS) {
          const d = Math.hypot(flight.x - r.x, flight.y - 40);
          if (d < bestD) { bestD = d; hit = r; }
        }
        if (bestD <= 5.2) resolveRing(hit);
        else resolveMiss();
      }
    } else if (flight.stage === 'result') {
      flight.resultT += dt;
      const sparkSlow = flight.result === 'spark' ? Math.max(0, 1 - flight.resultT / 1.5) : Math.max(0.12, 1 - flight.resultT * 1.15);
      flight.x += Math.sin(flight.yaw) * 11.5 * dt * sparkSlow;
      flight.z -= Math.cos(flight.yaw) * 11.5 * dt * sparkSlow;
      if (flight.result === 'spark') {
        flight.orbitA += dt * 0.24;
        flight.y = lerp(flight.y, 40, Math.min(1, dt * 1.6));
      }
    }
  } else if (state.phase === 'finale') {
    flight.resultT += dt;
    flight.orbitA += dt * 0.16;
    finaleFxT -= dt;
    if (finaleFxT <= 0) {
      finaleFxT = 0.6;
      fx.burst({
        x: flight.x + (Math.random() - 0.5) * 22,
        y: 41 + Math.random() * 10,
        z: flight.z - 6 - Math.random() * 26,
      }, [0xffd36a, 0x8ff2c8, 0xff9ad1, 0xa9b8ff, 0xfff2b0], 16, { speed: 3.4, up: 1.4, life: 1.7, size: 0.62, gravity: -0.8, jitter: 1.2 });
    }
  }
  castle.group.position.set(flight.x, flight.y, flight.z);
  castle.group.rotation.y = -flight.yaw;
}

// ---------- 地面移动 ----------
function resolveObstacles(nx, nz) {
  let x = nx, z = nz;
  const dB = Math.hypot(x, z), minB = 6.1;
  if (dB < minB) {
    if (dB < 0.001) { x = minB; z = 0; } else { x *= minB / dB; z *= minB / dB; }
  }
  for (const t of TOKENS) {
    const dx = x - t.pos[0], dz = z - t.pos[1];
    const d = Math.hypot(dx, dz), minD = 5.7;
    if (d < minD) {
      if (d < 0.001) { x = t.pos[0] + minD; z = t.pos[1]; }
      else { x = t.pos[0] + dx / d * minD; z = t.pos[1] + dz / d * minD; }
    }
  }
  const r = Math.hypot(x, z), maxR = 39;
  if (r > maxR) { x *= maxR / r; z *= maxR / r; }
  return { x, z };
}

function updateGround(dt) {
  const right = (keys.has('ArrowRight') || keys.has('KeyD')) ? 1 : 0;
  const left = (keys.has('ArrowLeft') || keys.has('KeyA')) ? 1 : 0;
  const fwdKey = (keys.has('ArrowUp') || keys.has('KeyW')) ? 1 : 0;
  const backKey = (keys.has('ArrowDown') || keys.has('KeyS')) ? 1 : 0;
  const turn = right - left;
  let fwd = fwdKey - backKey;
  const joyMag = Math.hypot(joystick.x, joystick.y);
  const usingJoy = turn === 0 && fwd === 0 && joyMag > JOY_DEADZONE;
  if (turn !== 0 || fwd !== 0 || usingJoy) auto.active = false;

  let targetSpeed = 0;
  let autoTurn = 0;
  let joyTurn = 0;

  if (usingJoy) {
    const mag = clamp((joyMag - JOY_DEADZONE) / (1 - JOY_DEADZONE), 0, 1);
    let camFx = camLook.x - camera.position.x;
    let camFz = camLook.z - camera.position.z;
    const camLen = Math.hypot(camFx, camFz);
    if (camLen > 0.001) {
      camFx /= camLen;
      camFz /= camLen;
    } else {
      camFx = Math.sin(player.yaw);
      camFz = -Math.cos(player.yaw);
    }
    const camRx = -camFz;
    const camRz = camFx;
    const wx = camFx * (-joystick.y) + camRx * joystick.x;
    const wz = camFz * (-joystick.y) + camRz * joystick.x;
    const desired = Math.atan2(wx, -wz);
    const diff = wrapAngle(desired - player.yaw);
    if (Math.abs(diff) > 0.04) {
      joyTurn = Math.sign(diff) * Math.min(Math.abs(diff), 6.2 * dt);
    }
    const align = clamp(Math.cos(diff) * 0.45 + 0.55, 0.25, 1);
    targetSpeed = 8.4 * mag * align;
  } else if (auto.active) {
    const dx = auto.x - player.x, dz = auto.z - player.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 1.15) {
      auto.active = false;
    } else {
      const desired = Math.atan2(dx, -dz);
      const diff = wrapAngle(desired - player.yaw);
      if (Math.abs(diff) > 0.06) autoTurn = Math.sign(diff) * Math.min(Math.abs(diff), 2.7 * dt);
      targetSpeed = Math.abs(diff) < 0.7 ? 8.2 : 2.0;
    }
  }

  player.yaw = wrapAngle(player.yaw + turn * 2.15 * dt + autoTurn + joyTurn);

  const turning = turn !== 0 || Math.abs(autoTurn) > 0.005 || Math.abs(joyTurn) > 0.01;
  state.turnTickCd = Math.max(0, state.turnTickCd - dt);
  if (turning && state.turnTickCd <= 0) {
    const dir = turn !== 0 ? turn : (Math.abs(joyTurn) > 0.01 ? Math.sign(joyTurn) : Math.sign(autoTurn));
    audio.gearTick(dir);
    state.turnTickCd = 0.16;
  }

  if (fwd !== 0) targetSpeed = fwd > 0 ? 8.4 : -5.2;
  if (auto.active && Math.abs(autoTurn) < 0.02 && Math.abs(targetSpeed) > 2) targetSpeed = 8.2;

  player.speed += (targetSpeed - player.speed) * Math.min(1, dt * 8);
  const nx = player.x + Math.sin(player.yaw) * player.speed * dt;
  const nz = player.z - Math.cos(player.yaw) * player.speed * dt;
  const res = resolveObstacles(nx, nz);
  const moved = Math.hypot(res.x - player.x, res.z - player.z);
  if (auto.active) {
    if (moved < 8.4 * dt * 0.25) auto.stuck += dt; else auto.stuck = 0;
    if (auto.stuck > 0.9) auto.active = false;
  }
  player.x = res.x; player.z = res.z;
  const strideTarget = Math.min(1, Math.abs(player.speed) / 8.4 + Math.abs(turn) * 0.28 + (usingJoy ? 0.35 : 0) + (auto.active ? 0.35 : 0));
  player.stride += (strideTarget - player.stride) * Math.min(1, dt * 8);

  castle.group.position.set(player.x, 0, player.z);
  castle.group.rotation.y = -player.yaw;

  const sp = world.sparkState;
  if (sp.active) {
    if (sp.landed && !state.sparkLandedNoted) {
      state.sparkLandedNoted = true;
      fx.burst({ x: sp.x, y: 2.0, z: sp.z }, [0xffd36a, 0xfff2b0], 22, { speed: 4.6, up: 2.8, life: 0.95, size: 0.6 });
      audio.chime();
      showCoachKey('guideSparkLanded');
      syncGuideTarget(true);
      updateWishUI();
      updateBowlUI();
    }
    if (sp.landed && Math.hypot(player.x - sp.x, player.z - sp.z) <= 3.8) collectSparkPickup();
  }

  if (clickMarker.visible) {
    clickMarker.material.opacity -= dt * 1.5;
    if (clickMarker.material.opacity <= 0) clickMarker.visible = false;
  }
  if (bowlShake > 0) {
    bowlShake = Math.max(0, bowlShake - dt * 3.2);
    castle.bowlGroup.rotation.z = (state.burnt ? 0.16 : 0) + Math.sin(state.time * 38) * 0.065 * bowlShake;
  }
  tickNearUI();
}

function groundHeat() {
  return clamp(0.12 + state.builtLayers * 0.24 + state.sparks * 0.08, 0, 1);
}

// ---------- 镜头 ----------
function syncCameraUI() {
  const hud = pack().hud;
  const english = state.lang === 'en';
  const modes = hud.camModes || (english ? ['Follow', 'Overview', 'Cinema'] : ['跟随', '俯瞰', '近景']);
  const label = hud.camBtn ? hud.camBtn(camMode) : (english ? 'View: ' : '视角：') + modes[camMode];
  const aria = hud.camAria || (english ? 'Switch camera view (V)' : '切换相机视角（V 键）');
  const hint = hud.camOrbitHint || (english ? 'Drag sky or ground to orbit · Scroll or pinch to zoom' : '拖动空白处可转视角 · 滚轮/双指可缩放');
  const centerHint = english ? 'Double-click or double-tap the view button to recenter' : '双击或轻点两次视角按钮可回正';
  for (const button of [camBtn, finaleCamBtn]) {
    if (!button) continue;
    button.textContent = label;
    button.setAttribute('aria-label', aria + ' · ' + label);
    button.setAttribute('aria-keyshortcuts', 'V');
    button.style.touchAction = 'manipulation';
    button.setAttribute('aria-description', hint + ' · ' + centerHint);
    button.title = hint + ' · ' + centerHint;
  }
}

function setCameraOrbit(yawOffset, pitchOffset, zoomScale) {
  if (Number.isFinite(yawOffset)) camYawOffset = THREE.MathUtils.euclideanModulo(yawOffset + Math.PI, 2 * Math.PI) - Math.PI;
  if (Number.isFinite(pitchOffset)) camPitchOffset = clamp(pitchOffset, -Math.PI / 2, Math.PI / 2);
  if (Number.isFinite(zoomScale)) camZoom = clamp(zoomScale, CAM_MIN_ZOOM, CAM_MAX_ZOOM);
}

function setCameraView(modeIdx) {
  if (modeIdx !== undefined && (!Number.isInteger(modeIdx) || modeIdx < 0 || modeIdx > 2)) return;
  clearTimeout(camClickTimer);
  camClickTimer = null;
  camMode = modeIdx ?? (camMode + 1) % 3;
  setCameraOrbit(0, 0, 1);
  syncCameraUI();
}

function updateCamera(dt) {
  let targetFov = 48;
  if (state.phase === 'intro') {
    const t = state.time;
    tmpP.set(18.5 + Math.sin(t * 0.09) * 2.0, 12.2 + Math.sin(t * 0.06) * 0.45, -1.0 + Math.cos(t * 0.07) * 1.6);
    tmpL.set(-14.5, 4.5, -6.5);
    const blend = camSnap ? 1 : 1 - Math.exp(-2 * dt);
    camPos.lerp(tmpP, blend);
    camLook.lerp(tmpL, blend);
  } else {
    const inFinale = state.phase === 'finale';
    const inAir = inFinale || state.phase === 'flying';
    const orbitResult = inFinale || (flight.stage === 'result' && flight.result === 'spark' && flight.resultT > 0.9);
    const takeoff = flight.stage === 'takeoff' ? smooth01(flight.t) : 1;
    const overview = camMode === 1;
    const close = camMode === 2;
    const towerHeight = Math.min(1.2, state.builtLayers * 0.4);
    const narrow = Math.min(1, camera.aspect);
    let yaw = inAir ? (orbitResult ? flight.orbitA : -flight.yaw) : -player.yaw;
    let pitch, distance, lead;

    tmpP.set(inAir ? flight.x : player.x, (inAir ? flight.y : 0) + 3.9 + towerHeight, inAir ? flight.z : player.z);
    if (overview && !inAir) {
      // Leave room for the meadow on both portrait and landscape viewports.
      tmpP.set(0, 0, 0);
      yaw = 0;
      pitch = 1.16;
      distance = Math.max(88, 83 / narrow);
      targetFov = 57;
      lead = 0;
    } else if (overview) {
      pitch = 0.95;
      distance = Math.max(42, 29 / narrow);
      targetFov = 61;
      lead = orbitResult ? 0 : 9 * takeoff;
    } else if (close) {
      pitch = -0.24;
      distance = Math.max(13.8, 9.2 / narrow);
      targetFov = inAir ? 59 : 54;
      lead = -1.4;
      yaw += 0.33;
    } else {
      pitch = inAir ? (orbitResult ? -0.23 : lerp(0.33, 0.49, takeoff)) : 0.28;
      distance = inAir ? (orbitResult ? 23 : lerp(23, 30, takeoff)) : Math.max(23, 15 / narrow);
      targetFov = inAir ? 58 : 52;
      lead = inAir ? (orbitResult ? 0 : lerp(4, 10, takeoff)) : 3.4;
      yaw += inAir ? 0 : 0.37;
    }

    if (inFinale && !sideFinale) distance *= 1.35;
    const blend = camSnap ? 1 : 1 - Math.exp(-(orbitResult ? 3.5 : 5.5) * dt);
    const targetYaw = yaw + camYawOffset;
    const targetPitch = clamp(pitch + camPitchOffset, CAM_MIN_PITCH, CAM_MAX_PITCH);
    viewYaw = camSnap ? targetYaw : viewYaw + wrapAngle(targetYaw - viewYaw) * blend;
    viewPitch = lerp(viewPitch, targetPitch, blend);
    viewDistance = lerp(viewDistance, distance * camZoom, blend);
    camAnchor.lerp(tmpP, blend);
    const x = Math.sin(viewYaw), z = Math.cos(viewYaw);
    const radius = Math.cos(viewPitch) * viewDistance;
    camPos.set(camAnchor.x + x * radius, camAnchor.y + Math.sin(viewPitch) * viewDistance, camAnchor.z + z * radius);
    camPos.y = Math.max(camPos.y, world.terrainHeight(camPos.x, camPos.z) + CAM_MIN_Y, CAM_MIN_Y);
    tmpL.set(camAnchor.x - x * lead, camAnchor.y + (close ? 1.35 : overview ? -0.4 : 0.32), camAnchor.z - z * lead);
    if (inFinale) {
      if (!sideFinale) tmpL.y -= viewDistance * 0.30;
      else {
        tmpL.x += z * 4.2;
        tmpL.z -= x * 4.2;
      }
    }
    camLook.lerp(tmpL, blend);
  }
  camSnap = false;
  camera.position.copy(camPos);
  camera.lookAt(camLook);
  if (Math.abs(camera.fov - targetFov) > 0.02) {
    camera.fov += (targetFov - camera.fov) * (1 - Math.exp(-5.5 * dt));
    camera.updateProjectionMatrix();
  }
}

// ---------- 重置 / 开始 ----------
function resetPlayer(forIntro = false) {
  const sp = forIntro ? INTRO_SPAWN : curChapter().spawn;
  player.x = sp.x; player.z = sp.z; player.yaw = wrapAngle(sp.yaw);
  player.speed = 0; player.stride = 0;
}

function resetStateVars() {
  state.sparks = 0; state.windows = 0; state.builtLayers = 0;
  state.bowl = []; state.burnt = false; state.burntDiag = null; state.eaten.clear();
  state.sparkPending = false; state.sparkLandedNoted = false;
  state.sentenceCompleted = false;
  state.posScrambled = false;
  state.relayStep = 0;
  state.temperature = curChapter().defaultTemp;
  state.turnTickCd = 0;
  state.coachSpec = null;
  flight.stage = 'none'; flight.result = null; flight.resultT = 0; flight.t = 0;
  flight.x = FLIGHT_START.x; flight.y = 40; flight.z = FLIGHT_START.z; flight.yaw = 0; flight.orbitA = 0; flight.ringId = null;
  boil.active = false; boil.t = 0; boil.blobs = [];
  bowlShake = 0; finaleFxT = 0;
  clickMarker.visible = false;
  keys.clear(); clearFlyInputs(); resetJoystick(); auto.active = false; auto.stuck = 0;
  state.guideTarget = null;
  lastWorldGuideTarget = undefined;
  castle.furnaceLight.color.set(0xff8a3c);
}

function clearBoil() {
  removeBoilBlobs();
  boil.active = false;
}

function resetToIntro() {
  clearTimers();
  clearBoil();
  pedagogy.dismissTokenize(true);
  pedagogy.hideLesson();
  auto.active = false; keys.clear(); clearFlyInputs(); resetJoystick();
  if (state.drawerOpen) toggleMobileDrawer(false);
  if (state.onboardOpen) onboarding.close({ completed: false, markSeen: false, silent: true });
  state.helpOpen = false;
  helpModalEl.classList.add('hidden');
  fx.clear();
  world.reset();
  world.setGuideTarget?.(null);
  world.setLayer(curLayer(0));
  world.setRingsVisible(false);
  world.setAurora(0);
  world.setPosNumbersScrambled?.(false);
  world.setCausalMaskActive?.(false, '');
  castle.reset();
  castle.setFlightVisualMode?.(false);
  castle.setHeads(-1, 0);
  castle.furnaceLight.color.set(0xff8a3c);
  resetPlayer(true);
  resetStateVars();
  state.wishCollapsed = isCompactViewport();
  applyWishCollapsedUI();
  renderSentence();
  state.phase = 'intro';
  state.started = false;
  hudEl.classList.add('hidden');
  finaleEl.classList.add('hidden');
  introEl.classList.remove('hidden');
  setFlightUI(false);
  nearInfoEl.textContent = '';
  nearInfoEl.style.display = 'none';
  coachEl.textContent = '';
  coachEl.style.display = 'none';
  lastNearText = null; lastActionLabel = null;
  setMuteLabel();
  syncChapterBadgeUI();
  renderChapterPicker();
  updateTempUI();
  updateHUD();
  updateWishUI();
  updateBowlUI();
  updateBowlVisual();
  syncAttentionBeams();
  syncGuideTarget(true);
  syncChapterVisuals();
  syncMobileJoystickVisibility();
  camSnap = true;
}

function startGame(snap = false, opts = {}) {
  audio.init();
  audio.setMuted(state.muted);
  clearTimers();
  clearBoil();
  pedagogy.dismissTokenize(true);
  pedagogy.hideLesson();
  auto.active = false; keys.clear(); clearFlyInputs(); resetJoystick();
  if (state.drawerOpen) toggleMobileDrawer(false);
  if (state.onboardOpen) onboarding.close({ completed: false, markSeen: false, silent: true });
  state.helpOpen = false;
  helpModalEl.classList.add('hidden');
  if (state.codexOpen) codex.close();
  fx.clear();
  world.reset();
  world.setGuideTarget?.(null);
  world.setLayer(curLayer(0));
  world.setRingsVisible(false);
  world.setAurora(0);
  world.setPosNumbersScrambled?.(false);
  castle.reset();
  castle.setFlightVisualMode?.(false);
  castle.setHeads(0, 0);
  castle.furnaceLight.color.set(0xff8a3c);
  resetPlayer(false);
  resetStateVars();
  state.wishCollapsed = isCompactViewport();
  applyWishCollapsedUI();
  renderSentence();
  state.phase = 'ground';
  state.started = true;
  introEl.classList.add('hidden');
  finaleEl.classList.add('hidden');
  hudEl.classList.remove('hidden');
  setFlightUI(false);
  syncChapterBadgeUI();
  updateTempUI();
  updateHUD();
  updateWishUI();
  updateBowlUI();
  updateBowlVisual();
  updateActionUIForce();
  syncAttentionBeams();
  syncChapterVisuals();
  const firstId = curLayer(0).recipe[0];
  if (firstId) showCoachKey('guideStep1', { tokenId: firstId });
  else showCoachKey('startLayer1', { keyStart: true });

  const shouldAutoOnboard = !opts.skipOnboard
    && state.chapterIdx === 0
    && !urlOpts.skipTour
    && !onboarding.hasSeen();

  if (shouldAutoOnboard) {
    onboarding.open(0, { source: 'firstStart', silent: true });
  } else if (curChapter().hasTokenizeBeat && !opts.skipTokenize) {
    pedagogy.openTokenizeCard(curChapter());
  } else if (curChapter().hasCausalMask) {
    maybeOpenLesson(4);
  }
  syncGuideTarget(true);
  syncMobileJoystickVisibility();
  if (snap) camSnap = true;
  audio.ui();
}

// ---------- 每帧更新 ----------
let crackleT = 1.5;
function updateGame(dt) {
  if (state.phase === 'intro') {
    castle.group.position.set(INTRO_SPAWN.x, 0, INTRO_SPAWN.z);
    castle.group.rotation.y = -wrapAngle(INTRO_SPAWN.yaw);
    castle.update(dt, { grounded: true, stride: 0, wingsTarget: 0, time: state.time, heat: 0.05 });
    audio.update(dt, { flying: false, finale: false, fire: 0.028, hum: 0.015 });
    return;
  }
  if (state.phase === 'ground') {
    if (!pedagogy.isTokenizeOpen()) {
      updateGround(dt);
    } else {
      castle.group.position.set(player.x, 0, player.z);
      castle.group.rotation.y = -player.yaw;
    }
    const ev = castle.update(dt, { grounded: true, stride: pedagogy.isTokenizeOpen() ? 0 : player.stride, wingsTarget: 0, time: state.time, heat: groundHeat() });
    if (ev.step) audio.footstep(ev.stepAlt);
  } else if (state.phase === 'boiling') {
    updateBoil(dt);
    castle.group.position.set(player.x, 0, player.z);
    castle.group.rotation.y = -player.yaw;
    castle.update(dt, { grounded: true, stride: 0, wingsTarget: 0, time: state.time, heat: Math.min(1, groundHeat() + 0.3) });
  } else {
    updateFlight(dt);
    const ev = castle.update(dt, { grounded: false, stride: 0, wingsTarget: 1, time: state.time, heat: 1 });
    if (ev.beat) {
      if (state.phase === 'flying') audio.flap();
      fx.burst({ x: flight.x + Math.sin(state.time * 1.7) * 2.2, y: flight.y + 4.2, z: flight.z + 0.4 }, [0xfff0d0, 0xffd9a0], 4, { speed: 2.4, up: 0.4, life: 0.65, size: 0.45, gravity: -1.0 });
    }
  }
  const heat = state.phase === 'ground' ? groundHeat() : (state.phase === 'boiling' ? 0.85 : 1);
  audio.update(dt, {
    flying: state.phase === 'flying' || state.phase === 'finale',
    finale: state.phase === 'finale' || world.getAurora() > 0.5,
    fire: 0.032 + heat * 0.035,
    hum: 0.018 + heat * 0.02,
  });
  crackleT -= dt;
  if (crackleT <= 0) {
    crackleT = 1.1 + Math.random() * 2.4;
    if (state.started) audio.crackle();
  }
}

// ---------- 地面点击与飞行拖动输入 ----------
function screenToGround(clientX, clientY) {
  const rect = renderer.domElement.getBoundingClientRect();
  const nx = ((clientX - rect.left) / rect.width) * 2 - 1;
  const ny = -((clientY - rect.top) / rect.height) * 2 + 1;
  const ray = new THREE.Raycaster();
  ray.setFromCamera(new THREE.Vector2(nx, ny), camera);
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.05);
  const pt = new THREE.Vector3();
  if (!ray.ray.intersectPlane(plane, pt)) return null;
  return pt;
}

const canvas = renderer.domElement;
const cameraPointers = new Map();
let pinchStartDistance = 0, pinchStartZoom = 1;
const canUseCamera = () => state.phase !== 'intro' && !isPaused() && !state.drawerOpen;

canvas.addEventListener('pointerdown', (e) => {
  if (!canUseCamera() || ![0, 1, 2].includes(e.button)) return;
  if (pedagogy.isTokenizeOpen()) {
    if (e.button === 0) pedagogy.dismissTokenize(false);
    return;
  }
  const touch = e.pointerType === 'touch';
  const first = cameraPointers.values().next().value;
  if (first && (!touch || !first.touch || cameraPointers.size >= 2)) return;
  const point = { x: e.clientX, y: e.clientY, touch, drag: e.button !== 0, tap: state.phase === 'ground' && e.button === 0 && !joystick.active };
  if (first) {
    first.tap = point.tap = false;
    first.drag = point.drag = true;
    pinchStartDistance = Math.max(8, Math.hypot(point.x - first.x, point.y - first.y));
    pinchStartZoom = camZoom;
  }
  cameraPointers.set(e.pointerId, point);
  e.preventDefault();
  try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
});

canvas.addEventListener('pointermove', (e) => {
  const point = cameraPointers.get(e.pointerId);
  if (!point || !canUseCamera()) return;
  const x = e.clientX, y = e.clientY;
  const dx = x - point.x, dy = y - point.y;
  if (cameraPointers.size === 2) {
    const [first, second] = cameraPointers.values();
    const other = first === point ? second : first;
    const distance = Math.max(8, Math.hypot(x - other.x, y - other.y));
    setCameraOrbit(undefined, undefined, pinchStartZoom * pinchStartDistance / distance);
  } else {
    if (!point.drag && Math.hypot(dx, dy) <= (point.touch ? 10 : 8)) return;
    point.drag = true;
    setCameraOrbit(camYawOffset - dx * 0.009, camPitchOffset + dy * 0.007);
  }
  point.x = x;
  point.y = y;
});

function endCameraPointer(e) {
  const point = cameraPointers.get(e.pointerId);
  if (!point) return;
  cameraPointers.delete(e.pointerId);
  const moved = Math.hypot(e.clientX - point.x, e.clientY - point.y);
  if (e.type !== 'pointerup' || point.drag || !point.tap || moved > (point.touch ? 10 : 8)
    || state.phase !== 'ground' || !canUseCamera() || joystick.active || pedagogy.isTokenizeOpen()) return;
  const pt = screenToGround(e.clientX, e.clientY);
  if (!pt) return;
  let tx = pt.x, tz = pt.z;
  const r = Math.hypot(tx, tz);
  if (r > 38) { tx *= 38 / r; tz *= 38 / r; }
  auto.active = true; auto.x = tx; auto.z = tz; auto.stuck = 0;
  clickMarker.position.set(tx, 0.14, tz);
  clickMarker.material.opacity = 0.85;
  clickMarker.visible = true;
  audio.ui();
}

canvas.addEventListener('pointerup', endCameraPointer);
canvas.addEventListener('pointercancel', endCameraPointer);
canvas.addEventListener('lostpointercapture', endCameraPointer);
canvas.addEventListener('contextmenu', (e) => { if (canUseCamera()) e.preventDefault(); });
canvas.addEventListener('wheel', (e) => {
  if (!canUseCamera() || pedagogy.isTokenizeOpen()) return;
  e.preventDefault();
  const delta = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? window.innerHeight : 1);
  setCameraOrbit(undefined, undefined, camZoom * Math.exp(clamp(delta * 0.0015, -2, 2)));
}, { passive: false });

// 触控飞行按键
touchFlightEl.querySelectorAll('[data-fly]').forEach(btn => {
  const dir = btn.dataset.fly;
  const setDir = (down) => {
    flyTouch[dir] = down;
    btn.classList.toggle('active', down);
  };
  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDir(true);
    try { btn.setPointerCapture(e.pointerId); } catch (_) {}
  });
  btn.addEventListener('pointerup', () => setDir(false));
  btn.addEventListener('pointercancel', () => setDir(false));
  btn.addEventListener('lostpointercapture', () => setDir(false));
});

// 移动端 360° 虚拟摇杆
if (joyBaseEl) {
  const updateJoyFromPointer = (clientX, clientY) => {
    const rect = joyBaseEl.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > JOY_MAX_R) {
      dx = (dx / dist) * JOY_MAX_R;
      dy = (dy / dist) * JOY_MAX_R;
    }
    joystick.x = dx / JOY_MAX_R;
    joystick.y = dy / JOY_MAX_R;
    auto.active = false;
    updateJoyVisual();
  };
  joyBaseEl.addEventListener('pointerdown', (e) => {
    if (isPaused() || state.phase !== 'ground' || pedagogy.isTokenizeOpen()) return;
    e.preventDefault();
    e.stopPropagation();
    joystick.active = true;
    joystick.pointerId = e.pointerId;
    try { joyBaseEl.setPointerCapture(e.pointerId); } catch (_) {}
    updateJoyFromPointer(e.clientX, e.clientY);
  });
  joyBaseEl.addEventListener('pointermove', (e) => {
    if (!joystick.active || e.pointerId !== joystick.pointerId) return;
    e.preventDefault();
    updateJoyFromPointer(e.clientX, e.clientY);
  });
  const endJoy = (e) => {
    if (!joystick.active) return;
    if (e && e.pointerId !== undefined && e.pointerId !== joystick.pointerId) return;
    resetJoystick();
  };
  joyBaseEl.addEventListener('pointerup', endJoy);
  joyBaseEl.addEventListener('pointercancel', endJoy);
  joyBaseEl.addEventListener('lostpointercapture', endJoy);
}

const MOVE_KEYS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD'];

window.addEventListener('keydown', (e) => {
  // 在图鉴输入框打字时不抢快捷键（除 ESC 外）
  const tag = e.target && e.target.tagName;
  const typing = tag === 'INPUT' || tag === 'TEXTAREA';
  const code = e.code;

  if (onboarding.isOpen()) {
    onboarding.handleKeyDown(e);
    return;
  }

  if (code === 'Escape') {
    if (state.drawerOpen) { e.preventDefault(); toggleMobileDrawer(false); return; }
    if (state.codexOpen) { e.preventDefault(); codex.close(); return; }
    if (state.helpOpen) { e.preventDefault(); setHelpOpen(false); return; }
    if (pedagogy.isTokenizeOpen()) { e.preventDefault(); pedagogy.dismissTokenize(false); return; }
    return;
  }
  if (typing) return;
  if ((e.target === camBtn || e.target === finaleCamBtn) && (code === 'Enter' || code === 'Space')) return;

  if (code === 'F1' || e.key === '?' || (code === 'Slash' && e.shiftKey)) {
    e.preventDefault();
    if (!e.repeat) toggleHelp();
    return;
  }
  if (code === 'KeyM') {
    if (!e.repeat) toggleMute();
    return;
  }
  if (isPaused()) return;
  if (code === 'KeyV' && state.phase !== 'intro' && !e.ctrlKey && !e.metaKey && !e.altKey) {
    if (!e.repeat) setCameraView();
    return;
  }

  if (pedagogy.isTokenizeOpen()) {
    if ((code === 'Space' || code === 'Enter') && !e.repeat) {
      e.preventDefault();
      pedagogy.dismissTokenize(false);
      return;
    }
    if (MOVE_KEYS.includes(code)) {
      pedagogy.dismissTokenize(false);
    }
  }

  if (code === 'Space' || MOVE_KEYS.includes(code)) e.preventDefault();
  if (state.phase === 'intro') {
    if ((code === 'Space' || code === 'Enter') && !e.repeat) {
      startGame(false);
    }
    return;
  }
  if (state.phase === 'finale') {
    if (code === 'Enter' && !e.repeat) startGame(true, { skipOnboard: true });
    return;
  }
  if (code === 'KeyR') {
    if (!e.repeat) resetBowl();
    return;
  }
  if (code === 'Space' || code === 'KeyE') {
    if (!e.repeat && state.phase === 'ground') doAction();
    return;
  }
  if (code === 'KeyF') {
    if (!e.repeat && state.phase === 'ground') tryTakeoff();
    return;
  }
  if (MOVE_KEYS.includes(code)) {
    keys.add(code);
    auto.active = false;
    e.preventDefault();
  }
});
window.addEventListener('keyup', (e) => { keys.delete(e.code); });
window.addEventListener('blur', () => { keys.clear(); clearFlyInputs(); resetJoystick(); cameraPointers.clear(); });

// ---------- 按钮与控件绑定 ----------
const closeDrawerIfOpen = () => { if (state.drawerOpen) toggleMobileDrawer(false); };
for (const button of [camBtn, finaleCamBtn]) {
  if (!button) continue;
  button.addEventListener('click', (e) => {
    if (camClickTimer !== null) {
      setCameraView(camMode);
    } else if (e.detail === 0) {
      setCameraView();
    } else {
      // A second click keeps the current view and recenters it.
      camClickTimer = setTimeout(() => setCameraView(), 450);
    }
  });
  button.addEventListener('dblclick', () => setCameraView(camMode));
}
startBtn.addEventListener('click', (e) => { e.currentTarget.blur(); startGame(false); });
replayBtn.addEventListener('click', (e) => { e.currentTarget.blur(); startGame(true, { skipOnboard: true }); });
restartBtn.addEventListener('click', (e) => { e.currentTarget.blur(); closeDrawerIfOpen(); if (state.phase !== 'intro') resetToIntro(); });
muteBtn.addEventListener('click', (e) => { e.currentTarget.blur(); closeDrawerIfOpen(); toggleMute(); });
langBtn.addEventListener('click', (e) => { e.currentTarget.blur(); closeDrawerIfOpen(); toggleLanguage(); });
if (introLangBtn) introLangBtn.addEventListener('click', (e) => { e.currentTarget.blur(); toggleLanguage(); });
if (introTourBtn) {
  introTourBtn.addEventListener('click', (e) => {
    e.currentTarget.blur();
    audio.init();
    onboarding.open(0, { source: 'intro' });
  });
}
if (helpTourBtn) {
  helpTourBtn.addEventListener('click', (e) => {
    e.currentTarget.blur();
    setHelpOpen(false);
    onboarding.open(0, { source: 'help' });
  });
}
helpBtn.addEventListener('click', (e) => { e.currentTarget.blur(); closeDrawerIfOpen(); toggleHelp(); });
helpCloseBtn.addEventListener('click', (e) => { e.currentTarget.blur(); setHelpOpen(false); });
helpModalEl.addEventListener('click', (e) => { if (e.target === helpModalEl) setHelpOpen(false); });
resetBtn.addEventListener('click', (e) => { e.currentTarget.blur(); resetBowl(); });
actionBtn.addEventListener('click', (e) => { e.currentTarget.blur(); doAction(); });

if (mobileMenuBtn) {
  mobileMenuBtn.addEventListener('click', (e) => {
    e.currentTarget.blur();
    e.stopPropagation();
    toggleMobileDrawer();
    audio.ui();
  });
}
if (mobileDrawerBackdropEl) {
  mobileDrawerBackdropEl.addEventListener('click', () => {
    toggleMobileDrawer(false);
    audio.ui();
  });
}
if (wishToggleBtn) {
  wishToggleBtn.addEventListener('click', (e) => {
    e.currentTarget.blur();
    e.stopPropagation();
    toggleWishCard();
    audio.ui();
  });
}
if (wishCardEl) {
  wishCardEl.addEventListener('click', (e) => {
    if (!state.wishCollapsed || !isCompactViewport()) return;
    if (e.target && e.target.closest('button')) return;
    toggleWishCard(true);
    audio.ui();
  });
}

if (chapterBadgeBtn) {
  chapterBadgeBtn.addEventListener('click', (e) => {
    e.currentTarget.blur();
    closeDrawerIfOpen();
    resetToIntro();
  });
}
if (codexBtn) {
  codexBtn.addEventListener('click', (e) => {
    e.currentTarget.blur();
    closeDrawerIfOpen();
    codex.open();
  });
}
if (introCodexBtn) {
  introCodexBtn.addEventListener('click', (e) => {
    e.currentTarget.blur();
    codex.open();
  });
}
if (proModeBtn) {
  proModeBtn.addEventListener('click', (e) => {
    e.currentTarget.blur();
    closeDrawerIfOpen();
    toggleProMode();
  });
}
if (posToggleBtn) {
  posToggleBtn.addEventListener('click', (e) => {
    e.currentTarget.blur();
    togglePosScramble();
  });
}
if (chapterPickerEl) {
  chapterPickerEl.querySelectorAll('.ch-opt').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.currentTarget.blur();
      selectChapter(Number(btn.dataset.chapter), { autoStart: false });
    });
  });
}
if (tempSliderEl) {
  tempSliderEl.addEventListener('input', () => {
    setTemperature(Number(tempSliderEl.value));
  });
}
if (tempPanelEl) {
  tempPanelEl.querySelectorAll('.temp-preset').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.currentTarget.blur();
      setTemperature(Number(btn.dataset.temp));
    });
  });
}
if (relayStepBtn) {
  relayStepBtn.addEventListener('click', (e) => {
    e.currentTarget.blur();
    const total = (curChapterPack().relayNext || []).length;
    state.relayStep = state.relayStep >= total ? 0 : state.relayStep + 1;
    renderFinaleRelay();
    if (state.relayStep > 0) {
      codex.earnBadge(7);
      audio.munch(state.relayStep);
    } else {
      audio.ui();
    }
  });
}
if (nextChapterBtn) {
  nextChapterBtn.addEventListener('click', (e) => {
    e.currentTarget.blur();
    if (state.chapterIdx < CHAPTERS.length - 1) {
      selectChapter(state.chapterIdx + 1, { autoStart: true });
    } else {
      codex.open(0);
    }
  });
}

function onResize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  const compact = isCompactViewport();
  sideFinale = w >= 1180 && h > 700;
  finaleEl.style.alignItems = sideFinale ? '' : 'flex-end';
  finaleCardEl.style.maxHeight = sideFinale ? '' : '60%';
  if (compact !== lastCompactMode) {
    lastCompactMode = compact;
    state.wishCollapsed = compact;
    applyWishCollapsedUI();
    if (!compact && state.drawerOpen) toggleMobileDrawer(false);
  }
  syncMobileJoystickVisibility();
  onboarding.refreshLanguage();
}
window.addEventListener('resize', onResize);

// ---------- 初始化与主循环 ----------
resetToIntro();
applyLanguage(state.lang);
onResize();
if (urlOpts.openCodexOnBoot) codex.open(0);

let lastT = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const tNow = typeof now === 'number' ? now : performance.now();
  const dt = Math.min(0.05, Math.max(0.0001, (tNow - lastT) / 1000));
  lastT = tNow;
  if (!isPaused()) {
    state.time += dt;
    tickTimers(dt);
    pedagogy.update(dt);
    updateGame(dt);
    syncAttentionBeams();
    fx.update(dt);
    updateCamera(dt);
    world.update(dt, state.time, camera, state.phase === 'flying' || state.phase === 'finale');
  }
  renderer.render(scene, camera);
}
requestAnimationFrame(frame);

// ---------- 供验收与调试观测（保持 v1 / v2 全部方法与字段向后兼容 + v3 扩展） ----------
window.__game = {
  setCameraView,
  setCameraOrbit,
  getSnapshot() {
    return {
      lang: state.lang, helpOpen: state.helpOpen,
      onboardOpen: state.onboardOpen, drawerOpen: state.drawerOpen,
      wishCollapsed: state.wishCollapsed, guideTarget: state.guideTarget,
      chapter: state.chapterIdx, chapterId: curChapter().id,
      temperature: state.temperature, proMode: state.proMode,
      posScrambled: state.posScrambled, codexOpen: state.codexOpen,
      tokenizeOpen: pedagogy.isTokenizeOpen(),
      badges: codex.getBadges(), completedChapters: codex.getCompletedChapters(),
      ringProbs: curProbs(),
      phase: state.phase, started: state.started, time: +state.time.toFixed(2),
      camMode, camYawOffset, camPitchOffset, camZoom,
      builtLayers: state.builtLayers, sparks: state.sparks, windows: state.windows,
      bowl: state.bowl.map(b => ({ id: b.id, weight: b.weight })), burnt: state.burnt,
      eaten: [...state.eaten], sparkPending: state.sparkPending,
      muted: state.muted, timers: state.timers.length,
      player: { x: +player.x.toFixed(2), z: +player.z.toFixed(2), yaw: +player.yaw.toFixed(3), speed: +player.speed.toFixed(2) },
      flight: { stage: flight.stage, result: flight.result, t: +flight.t.toFixed(2), x: +flight.x.toFixed(2), y: +flight.y.toFixed(2), z: +flight.z.toFixed(2), yaw: +flight.yaw.toFixed(3), resultT: +flight.resultT.toFixed(2), orbitA: +flight.orbitA.toFixed(2) },
      sparkWorld: { active: world.sparkState.active, landed: world.sparkState.landed, index: world.sparkState.index, x: world.sparkState.x, z: world.sparkState.z },
      castle: { floors: castle.floors.length, built: castle.builtFloors, windows: castle.windows.map(w => w.lit), wingDeploy: +castle.wingDeploy.toFixed(2), topY: +castle.getTopY().toFixed(2) },
      ringsVisible: world.ringsGroup.visible, aurora: +world.getAurora().toFixed(2),
      coach: coachEl.textContent, floorLabel: floorLabelEl.textContent,
      nearInfo: nearInfoEl.textContent, actionLabel: actionBtn.textContent,
      sentenceNext: nextChip ? nextChip.querySelector('.chip-char').textContent : '',
      hudHidden: hudEl.classList.contains('hidden'), introHidden: introEl.classList.contains('hidden'),
      finaleHidden: finaleEl.classList.contains('hidden'),
      touchFlightHidden: touchFlightEl.classList.contains('hidden'),
      joystickHidden: mobileJoystickEl ? mobileJoystickEl.classList.contains('hidden') : true,
    };
  },
  teleport(x, z, yaw) {
    if (typeof x === 'number') player.x = x;
    if (typeof z === 'number') player.z = z;
    if (typeof yaw === 'number') player.yaw = wrapAngle(yaw);
    player.speed = 0; auto.active = false;
  },
  setFlight(x, y, z, yaw) {
    if (state.phase === 'flying' && flight.stage === 'cruise') {
      if (typeof x === 'number') flight.x = x;
      if (typeof y === 'number') flight.y = y;
      if (typeof z === 'number') flight.z = z;
      if (typeof yaw === 'number') flight.yaw = yaw;
    }
  },
  start: () => startGame(true, { skipOnboard: true }),
  action: () => doAction(),
  resetBowl: () => resetBowl(),
  tryTakeoff: () => tryTakeoff(),
  toggleMute: () => toggleMute(),
  setLang: (lang) => applyLanguage(lang),
  toggleHelp: (open) => (typeof open === 'boolean' ? setHelpOpen(open) : toggleHelp()),
  selectChapter: (idx, autoStart) => selectChapter(idx, { autoStart, skipOnboard: true }),
  setTemperature: (t) => setTemperature(t),
  toggleProMode: (on) => toggleProMode(on),
  togglePosScramble: (on) => togglePosScramble(on),
  openCodex: (stationIdx) => codex.open(stationIdx),
  closeCodex: () => codex.close(),
  openOnboarding: (slide) => onboarding.open(slide ?? 0, { source: 'manual' }),
  closeOnboarding: () => onboarding.close({ completed: false, markSeen: true }),
  toggleMobileDrawer: (open) => toggleMobileDrawer(open),
  toggleWishCard: (expanded) => toggleWishCard(expanded),
  setJoystick: (dx, dy) => setJoystick(dx, dy),
  dismissTokenize: () => pedagogy.dismissTokenize(false),
  resize: onResize,
  audioState: () => audio.state(),
  audioRms: () => audio.rms(),
  camera: () => ({ x: +camera.position.x.toFixed(2), y: +camera.position.y.toFixed(2), z: +camera.position.z.toFixed(2), fov: +camera.fov.toFixed(2), near: +camera.near.toFixed(2), aspect: +camera.aspect.toFixed(3), fovEnabled: camera.fov > 0 }),
  rendererSize: () => ({ bufferW: renderer.domElement.width, bufferH: renderer.domElement.height, cssW: renderer.domElement.clientWidth, cssH: renderer.domElement.clientHeight, dpr: renderer.getPixelRatio(), innerW: window.innerWidth, innerH: window.innerHeight }),
  forceFlight(x, y, z, yaw) {
    if (state.phase === 'flying' && flight.stage === 'cruise') {
      flight.x = x; flight.y = y; flight.z = z; flight.yaw = yaw;
    }
  },
};
