// 《词灵号：玩懂大模型》 TokenCraft 1.01
// 主程序：84 秒 11 镜开场叙事短片、多通道手绘水彩渲染管线、8 座微缩浮空箱庭、23 张参数调律灵枢卡牌与计算核、五场夜班 Boss 盲测对决、纯净壁纸拍照模式与 1200x1600 命定词灵塔罗收藏卡

import * as THREE from '../vendor/three/three.module.js';
import {
  SLOT_IDS, TOKENS, TOKEN_BY_ID, CHAPTERS, getChapter,
  DESTINATIONS, CABIN_SHOWCASE_POSE,
  RINGS, RING_Z, FLIGHT_START, softmaxProbs, softmaxPercents, pipsFor, pctText,
} from './data.js';
import {
  detectInitialLang, getPack, getChapterPack, tokenChar, tokenSign, ringChar, layerInfo,
  formatQuote, joinList, buildRingUpdates, buildWorldLabels, buildCastleLabels, buildHelpLiveHint,
} from './i18n.js';
import {
  TIERS, tokenizeText, computeIsland1Causal,
} from './kernel.js';
import {
  createCabin, renderStarMeterEl, renderDlContentEl, renderDlDrawerEl, renderShareBarEl, safeBuildChallengeHash,
  adaptCardForHandUI,
} from './cabin.js';
import { createAudio } from './audio.js';
import { createCastle, prebakeCastlePMREM, FLOOR_BASE_Y, FLOOR_H, CASTLE_SCALE } from './castle.js';
import { createWorld } from './world.js';
import { createFx } from './fx.js';
import { createCinematic } from './cinematic.js';
import { createPedagogy, diagnoseBurntBowl } from './pedagogy.js';
import { createCodex } from './codex.js';
import { createOnboarding } from './onboarding.js';
import { makeTextSprite, toonMaterial } from './helpers.js';
import { createRenderPipeline } from './render/pipeline.js';
import { createDioramaManager, prebakeDioramaReflections } from './islands/dioramas.js';
import {
  CARDS_CATALOG, CARD_BY_ID, getCard, BOSS_DUELS, DROP_ZONES, resolveTarotPersona,
} from './cards/deck-data.js';
import {
  ISLAND_BASE_STATES, resolveIslandHand, createBossDuelSession, createCardCollectionStore, buildForgeConfig,
} from './cards/card-engine.js';
import { createCardHandUI, renderDeckFace } from './cards/card-hand-ui.js';
import { createPhotoAndTarotStudio } from './share/photo-tarot.js';
import { createNpcTutor } from './npc/npc-tutor.js';
import { createRewardSystem } from './npc/rewards.js';
import { createAssetPackManager } from './assets/glb-runtime.js';
import { createWorldPopulation } from './world-population.js';
import { CAMPAIGN_CHAPTERS, getCampaignChapter } from './campaign/campaign-data.js';
import { createCampaignStore } from './campaign/campaign-kernel.js';
import { createMiniGame3DStage } from './campaign/minigames-3d.js';
import { createCampaignUI } from './campaign/campaign-ui.js';
import { CHARACTER_PROFILES, CHAPTER_DIALOGUES, getCharacterProfile, getChapterDialogue } from './campaign/campaign-dialogue.js';
import { createMiniModelStudio } from './campaign/mini-model-studio.js';

const $ = id => document.getElementById(id);
const TIER_STORAGE_KEY = 'tokencraft_v4_tier';
const CINEMA_SESSION_KEY = 'tokencraft_v6_cinema_seen';
const SKY_MOODS = ['auto', 'day', 'sunset', 'starlight', 'storm'];
let cinemaSeenMemory = false;

function hasSeenCinemaSession() {
  if (cinemaSeenMemory) return true;
  try {
    return window.sessionStorage.getItem(CINEMA_SESSION_KEY) === '1';
  } catch (_) {
    return cinemaSeenMemory;
  }
}

function markCinemaSeenSession() {
  cinemaSeenMemory = true;
  try {
    window.sessionStorage.setItem(CINEMA_SESSION_KEY, '1');
  } catch (_) {}
}

const MINI_ICONS = {
  play: '<svg class="tc-ico" width="13" height="13" viewBox="0 0 16 16" aria-hidden="true" style="vertical-align:-1.5px;margin-right:5px;fill:currentColor"><polygon points="3,2 14,8 3,14"/></svg>',
  film: '<svg class="tc-ico" width="14" height="14" viewBox="0 0 16 16" aria-hidden="true" style="vertical-align:-2px;margin-right:5px;fill:none;stroke:currentColor;stroke-width:1.6"><rect x="1.5" y="3" width="13" height="10" rx="2"/><line x1="1.5" y1="6.2" x2="14.5" y2="6.2"/><line x1="5" y1="3" x2="6.8" y2="6.2"/><line x1="9.5" y1="3" x2="11.3" y2="6.2"/></svg>',
  map: '<svg class="tc-ico" width="14" height="14" viewBox="0 0 16 16" aria-hidden="true" style="vertical-align:-2px;margin-right:5px;fill:none;stroke:currentColor;stroke-width:1.5;stroke-linejoin:round"><polygon points="1.5,3.5 5.8,2 10.2,3.8 14.5,2.2 14.5,12.5 10.2,14 5.8,12.2 1.5,13.8"/><line x1="5.8" y1="2" x2="5.8" y2="12.2"/><line x1="10.2" y1="3.8" x2="10.2" y2="14"/></svg>',
  book: '<svg class="tc-ico" width="13" height="13" viewBox="0 0 16 16" aria-hidden="true" style="vertical-align:-2px;margin-right:4px;fill:none;stroke:currentColor;stroke-width:1.5;stroke-linejoin:round"><path d="M2 3.2C4 2.4 6.2 2.6 8 3.8C9.8 2.6 12 2.4 14 3.2V12.8C12 12 9.8 12.2 8 13.4C6.2 12.2 4 12 2 12.8Z"/><line x1="8" y1="3.8" x2="8" y2="13.4"/></svg>',
  matrix: '<svg class="tc-ico" width="13" height="13" viewBox="0 0 16 16" aria-hidden="true" style="vertical-align:-2px;margin-right:4px;fill:none;stroke:currentColor;stroke-width:1.5"><path d="M4.5 2.5H2.5V13.5H4.5M11.5 2.5H13.5V13.5H11.5"/><rect x="5.5" y="5" width="2" height="2" fill="currentColor" stroke="none"/><rect x="8.8" y="5" width="2" height="2" fill="currentColor" stroke="none"/><rect x="5.5" y="8.8" width="2" height="2" fill="currentColor" stroke="none"/><rect x="8.8" y="8.8" width="2" height="2" fill="currentColor" stroke="none"/></svg>',
  bolt: '<svg class="tc-ico" width="13" height="13" viewBox="0 0 16 16" aria-hidden="true" style="vertical-align:-1.5px;margin-right:4px;fill:currentColor"><polygon points="9.5,1.5 3.5,9 8,9 6.5,14.5 12.5,7 8,7"/></svg>',
  camera: '<svg class="tc-ico" width="13" height="13" viewBox="0 0 16 16" aria-hidden="true" style="vertical-align:-2px;margin-right:4px;fill:none;stroke:currentColor;stroke-width:1.5;stroke-linejoin:round"><path d="M1.5 5.2H4.2L5.4 3.4H10.6L11.8 5.2H14.5V12.8H1.5Z"/><circle cx="8" cy="8.8" r="2.4"/></svg>',
  cards: '<svg class="tc-ico" width="13" height="13" viewBox="0 0 16 16" aria-hidden="true" style="vertical-align:-2px;margin-right:4px;fill:none;stroke:currentColor;stroke-width:1.5;stroke-linejoin:round"><rect x="2.2" y="3.2" width="7.8" height="10.6" rx="1.4"/><path d="M6.5 2.2H13.2C13.8 2.2 14.2 2.6 14.2 3.2V12.2"/></svg>',
};

function setBtnIconLabel(btn, iconKey, labelText) {
  if (!btn) return;
  btn.innerHTML = (MINI_ICONS[iconKey] || '') + '<span></span>';
  const sp = btn.querySelector('span');
  if (sp) sp.textContent = labelText;
}

// 自适应检测 kernel.js 中 computeIsland1Causal 的 selectedSlots 参数使用槽位 ID 字符串还是下标
let SLOTS_USE_INDEX = false;
try {
  const probe = computeIsland1Causal({ actIdx: 0, selectedSlots: ['castle'], lang: 'zh-CN' });
  if (probe && Number(probe.budgetUsed) === 0) SLOTS_USE_INDEX = true;
} catch (_) {}

// ---------- DOM 引用 ----------
const stageEl = $('stage'), hudEl = $('hud'), introEl = $('intro'), finaleEl = $('finale'), fatalEl = $('fatal');
const startBtn = $('start'), replayBtn = $('replay'), restartBtn = $('restartBtn'), muteBtn = $('muteBtn');
const camBtn = $('camBtn'), finaleCardEl = $('finaleCard');
const finaleCamBtn = camBtn?.cloneNode(false);
if (finaleCamBtn) {
  finaleCamBtn.id = 'finaleCamBtn';
  $('replay')?.after(finaleCamBtn);
}
finaleEl.style.pointerEvents = 'none';
finaleCardEl.style.pointerEvents = 'auto';

const langBtn = $('langBtn'), helpBtn = $('helpBtn'), helpModalEl = $('helpModal'), helpCloseBtn = $('helpClose');
const helpTourBtn = $('helpTourBtn'), helpCinemaBtn = $('helpCinemaBtn');
const chapterBadgeBtn = $('chapterBadgeBtn'), tierBtn = $('tierBtn'), codexBtn = $('codexBtn'), proModeBtn = $('proModeBtn');
const campaignAtlasBtn = $('campaignAtlasBtn'), miniStudioBtn = $('miniStudioBtn'), introStudioBtn = $('introStudioBtn');
const moodBtn = $('moodBtn'), photoBtn = $('photoBtn');
const quickNavBarEl = $('quickNavBar');
const introTourBtn = $('introTourBtn'), introCodexBtn = $('introCodexBtn'), introLangBtn = $('introLangBtn');
const introCinemaBtn = $('introCinemaBtn'), introMapBtn = $('introMapBtn');
const introPhotoBtn = $('introPhotoBtn'), introTarotBtn = $('introTarotBtn');
const tierPickerEl = $('tierPicker'), chapterPickerEl = $('chapterPicker');
const voyageModalEl = $('voyageModal'), voyageModalKickerEl = $('voyageModalKicker'), voyageModalTitleEl = $('voyageModalTitle');
const voyageControlsTitleEl = $('voyageControlsTitle'), voyageCinemaBtn = $('voyageCinemaBtn'), voyageCodexBtn = $('voyageCodexBtn');
const voyageTourBtn = $('voyageTourBtn'), voyageModalCloseBtn = $('voyageModalClose');
const deckModalEl = $('deckModal'), deckModalKickerEl = $('deckModalKicker'), deckModalTitleEl = $('deckModalTitle');
const deckTrialAllBtn = $('deckTrialAllBtn'), deckFilterTabsEl = $('deckFilterTabs'), deckModalBodyEl = $('deckModalBody'), deckModalCloseBtn = $('deckModalClose');
const detailModalEl = $('detailModal'), detailModalKickerEl = $('detailModalKicker'), detailModalTitleEl = $('detailModalTitle');
const detailSubtabsEl = $('detailSubtabs'), detailModalBodyEl = $('detailModalBody'), detailModalCloseBtn = $('detailModalClose');
const mobileMenuBtn = $('mobileMenuBtn'), topbtnsEl = $('topbtns'), mobileDrawerBackdropEl = $('mobileDrawerBackdrop');
const wishCardEl = $('wishCard'), wishToggleBtn = $('wishToggleBtn'), wishMiniStatusEl = $('wishMiniStatus');
const mobileJoystickEl = $('mobileJoystick'), joyBaseEl = $('joyBase'), joyKnobEl = $('joyKnob');

const i1ActRowEl = $('i1ActRow'), i1CustomRowEl = $('i1CustomRow'), i1CustomInputEl = $('i1CustomInput');
const i1CustomApplyBtn = $('i1CustomApplyBtn'), i1CustomResetBtn = $('i1CustomResetBtn');
const i1DetectiveBoxEl = $('i1DetectiveBox'), i1TokenChipsLabelEl = $('i1TokenChipsLabel'), i1TokenChipsEl = $('i1TokenChips');
const i1StarMeterEl = $('i1StarMeter'), quickFlyBtn = $('quickFlyBtn');
const openIsland1LabBtn = $('openIsland1LabBtn'), openIsland1DeckBtn = $('openIsland1DeckBtn'), openIsland1CodeBtn = $('openIsland1CodeBtn');
const posToggleBtn = $('posToggleBtn'), maskToggleBtn = $('maskToggleBtn'), resToggleBtn = $('resToggleBtn');
const i1ShareBtn = $('i1ShareBtn'), i1ShareBoxEl = $('i1ShareBox');
const i1DlToggleRowEl = $('i1DlToggleRow'), i1DlToggleBtn = $('i1DlToggleBtn'), i1DlDrawerEl = $('i1DlDrawer');

const tempPanelEl = $('tempPanel'), tempTitleEl = $('tempTitle'), tempValueEl = $('tempValue');
const tempSliderEl = $('tempSlider'), tempHintEl = $('tempHint');
const helpKickerEl = $('helpKicker'), helpTitleEl = $('helpTitle'), helpLiveHintEl = $('helpLiveHint');
const helpStepsEl = $('helpSteps'), helpControlsTitleEl = $('helpControlsTitle'), helpControlsEl = $('helpControls');
const helpMapTitleEl = $('helpMapTitle'), helpRecapEl = $('helpRecap');
const resetBtn = $('resetBtn'), actionBtn = $('actionBtn'), flightHintEl = $('flightHint'), touchFlightEl = $('touchFlight');
const sentenceBarEl = $('sentenceBar'), statsEl = $('stats'), sparkCountEl = $('sparkCount'), windowCountEl = $('windowCount');
const sparkLabelEl = $('sparkLabel'), windowLabelEl = $('windowLabel');
const floorLabelEl = $('floorLabel'), wishQuestionEl = $('wishQuestion'), wishHintEl = $('wishHint');
const bowlBoxEl = $('bowlBox'), bowlTitleEl = $('bowlTitle'), bowlListEl = $('bowlList'), bowlStatusEl = $('bowlStatus');
const nearInfoEl = $('nearInfo'), coachEl = $('coach'), sparkStatEl = $('sparkStat'), windowStatEl = $('windowStat');
const introKickerEl = $('introKicker'), introT1El = $('introT1'), introT2El = $('introT2');
const introTaglineEl = $('introTagline'), introHowtoEl = $('introHowto'), introStorylineEl = $('introStoryline'), introFootnoteEl = $('introFootnote');
const finaleKickerEl = $('finaleKicker'), finaleTitleEl = $('finaleTitle'), finaleSentenceEl = $('finaleSentence');
const finaleStarMeterEl = $('finaleStarMeter'), finaleCausalBoxEl = $('finaleCausalBox');
const finaleWhyBtn = $('finaleWhyBtn'), finaleCodeBtn = $('finaleCodeBtn');
const finaleDlToggleRowEl = $('finaleDlToggleRow'), finaleDlToggleBtn = $('finaleDlToggleBtn'), finaleDlDrawerEl = $('finaleDlDrawer');
const finaleLeadEl = $('finaleLead'), finaleRecapEl = $('finaleRecap'), finaleNoteEl = $('finaleNote');
const relayBannerEl = $('relayBanner'), relayTitleEl = $('relayTitle'), relayStripEl = $('relayStrip'), relayNoteEl = $('relayNote'), relayStepBtn = $('relayStepBtn');
const rewireCluesBtn = $('rewireCluesBtn'), threeStarBtn = $('threeStarBtn'), nextChapterBtn = $('nextChapterBtn'), goIsland2FinaleBtn = $('goIsland2FinaleBtn');
const finalePhotoBtn = $('finalePhotoBtn'), finaleTarotBtn = $('finaleTarotBtn');

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth01 = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const easeInOutCubic = t => { t = clamp(t, 0, 1); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
const wrapAngle = a => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };

function loadSavedTier() {
  try {
    const saved = window.localStorage.getItem(TIER_STORAGE_KEY);
    if (saved && TIERS.includes(saved)) return saved;
  } catch (_) {}
  return 't2';
}

function saveTier(t) {
  try {
    window.localStorage.setItem(TIER_STORAGE_KEY, t);
  } catch (_) {}
}

function detectUrlOptions() {
  let chapterIdx = 0;
  let destKey = 'island-1';
  let autoBootDest = false;
  let openCodexOnBoot = false;
  let openStudioOnBoot = false;
  let campaignChapterId = null;
  let forceLegacy = false;
  let skipTour = false;
  let skipCinema = false;
  let forceCinema = false;
  let hasDeepLink = false;
  let tier = null;
  let quality = null;
  try {
    const sp = new URLSearchParams(window.location.search);
    const tierParam = (sp.get('tier') || '').trim().toLowerCase();
    if (TIERS.includes(tierParam)) tier = tierParam;
    const qParam = (sp.get('quality') || '').trim().toLowerCase();
    if (['low', 'medium', 'high'].includes(qParam)) quality = qParam;

    const cinemaParam = (sp.get('cinema') || '').trim().toLowerCase();
    if (cinemaParam === '1' || cinemaParam === 'true') forceCinema = true;
    const scParam = (sp.get('skipCinema') || '').trim().toLowerCase();
    if (scParam === '1' || scParam === 'true') skipCinema = true;

    const legacyParam = (sp.get('legacy') || '').trim().toLowerCase();
    const rawCampaignFlag = (sp.get('campaign') || '').trim().toLowerCase();
    if (
      legacyParam === '1'
      || legacyParam === 'true'
      || rawCampaignFlag === '0'
      || rawCampaignFlag === 'false'
      || rawCampaignFlag === 'off'
    ) {
      forceLegacy = true;
      autoBootDest = true;
      skipCinema = true;
      skipTour = true;
      hasDeepLink = true;
    }

    const studioParam = (sp.get('studio') || '').trim().toLowerCase();
    if (studioParam === '1' || studioParam === 'true') {
      openStudioOnBoot = true;
      skipCinema = true;
      skipTour = true;
      hasDeepLink = true;
    }

    const rawCampaign = (sp.get('chapter') || sp.get('campaign') || '').trim().toLowerCase();
    const chMatch = rawCampaign.match(/^ch0*([1-9]|1[0-2])$/);
    if (chMatch && !forceLegacy) {
      campaignChapterId = 'ch' + String(Number(chMatch[1])).padStart(2, '0');
      skipCinema = true;
      skipTour = true;
      hasDeepLink = true;
    } else if (sp.has('campaign') && !forceLegacy) {
      const cNum = parseInt(rawCampaign, 10);
      campaignChapterId = (!Number.isNaN(cNum) && cNum >= 1 && cNum <= 12)
        ? ('ch' + String(cNum).padStart(2, '0'))
        : 'ch01';
      skipCinema = true;
      skipTour = true;
      hasDeepLink = true;
    }

    const modeParam = (sp.get('mode') || '').trim().toLowerCase();
    const islandParam = parseInt(sp.get('island') || '', 10);
    const actParam = parseInt(sp.get('act') || '', 10);
    const chParam = parseInt(sp.get('chapter') || '', 10);

    if (!campaignChapterId) {
      if (modeParam === 'clinic') {
        destKey = 'clinic';
        autoBootDest = true;
        hasDeepLink = true;
      } else if (modeParam === 'forge') {
        destKey = 'forge';
        autoBootDest = true;
        hasDeepLink = true;
      } else if (!Number.isNaN(islandParam) && islandParam >= 1 && islandParam <= 6) {
        destKey = 'island-' + islandParam;
        autoBootDest = true;
        hasDeepLink = true;
        if (islandParam === 1 && !Number.isNaN(actParam) && actParam >= 1 && actParam <= 3) {
          chapterIdx = actParam - 1;
        }
      } else if (!Number.isNaN(chParam) && chParam >= 1 && chParam <= 12 && !forceLegacy) {
        campaignChapterId = 'ch' + String(chParam).padStart(2, '0');
        skipCinema = true;
        skipTour = true;
        hasDeepLink = true;
      } else if (!Number.isNaN(chParam) && chParam >= 1 && chParam <= CHAPTERS.length) {
        chapterIdx = chParam - 1;
        destKey = 'island-1';
        hasDeepLink = true;
        if (chParam >= 2) skipTour = true;
      } else if (!Number.isNaN(actParam) && actParam >= 1 && actParam <= CHAPTERS.length) {
        chapterIdx = actParam - 1;
        destKey = 'island-1';
        autoBootDest = true;
        hasDeepLink = true;
      }
    }

    const cxParam = (sp.get('codex') || '').trim().toLowerCase();
    if (cxParam === '1' || cxParam === 'true') {
      openCodexOnBoot = true;
      hasDeepLink = true;
    }
    const stParam = (sp.get('skipTour') || '').trim().toLowerCase();
    if (stParam === '1' || stParam === 'true') {
      skipTour = true;
      hasDeepLink = true;
    }
    if (autoBootDest || openCodexOnBoot || campaignChapterId || openStudioOnBoot) {
      skipTour = true;
    }
    if (window.location.hash && window.location.hash.includes('challenge=')) {
      hasDeepLink = true;
    }
  } catch (_) {}
  return {
    chapterIdx,
    destKey,
    autoBootDest,
    openCodexOnBoot,
    openStudioOnBoot,
    campaignChapterId,
    forceLegacy,
    skipTour,
    skipCinema,
    forceCinema,
    hasDeepLink,
    tier,
    quality,
  };
}

function isCompactViewport() {
  return window.innerWidth <= 768 || window.innerHeight <= 500;
}

function isTouchOrNarrow() {
  return window.innerWidth <= 960 || !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
}

const initialLang = detectInitialLang();
const urlOpts = detectUrlOptions();
const initialTier = urlOpts.tier || loadSavedTier();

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
prebakeCastlePMREM(renderer);
prebakeDioramaReflections(THREE, renderer);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.8, 1200);
camera.position.set(18.5, 12.2, -1.0);

const world = createWorld(scene, renderer);
const castle = createCastle();
castle.setSurfaceSampler?.(world.sampleSurfaceHeight);
scene.add(castle.group);
const renderPipeline = createRenderPipeline({ renderer, scene, camera });
renderPipeline.setQualityTier(urlOpts.quality || (isTouchOrNarrow() ? 'medium' : 'high'));
const dioramas = createDioramaManager({ THREE, scene, helpers: { makeTextSprite, toonMaterial } });
const assetManager = createAssetPackManager();
const worldPopulation = createWorldPopulation({ scene, castle, world, dioramas, assetManager });
const fx = createFx(scene);
const cinemaFx = createFx(scene);
const audio = createAudio();
audio.enableDefaultAudio?.();
audio.bindAutoUnlock?.(window);
const cardStore = createCardCollectionStore();
const campaignStore = createCampaignStore();
let activeTelemetry = {};
let cardInspectStandaloneOpen = false;
let photoStudio = null;
let cardHandUI = null;
let onboarding = null;
let codex = null;
let pedagogy = null;
let cabin = null;
let miniGame3D = null;
let miniModelStudio = null;
let campaignUI = null;
let photoSavedCampaignVis = false;
let photoSavedStudioVis = false;
let cinematic = null;
let npcTutor = null;
let rewards = null;
let npcHighlightTimer = 0;

// 点击地面标记
const clickMarker = new THREE.Mesh(
  new THREE.RingGeometry(0.5, 0.82, 28),
  new THREE.MeshBasicMaterial({ color: 0xffd67a, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false })
);
clickMarker.rotation.x = -Math.PI / 2;
clickMarker.position.y = 0.14;
clickMarker.visible = false;
scene.add(clickMarker);

const blobGeo = new THREE.SphereGeometry(0.5, 18, 14);
const blobCubeGeo = new THREE.BoxGeometry(0.66, 0.66, 0.66);

// ---------- 玩家与全局状态 ----------
const INTRO_SPAWN = CHAPTERS[0].spawn;
const player = { x: INTRO_SPAWN.x, y: 0, z: INTRO_SPAWN.z, yaw: wrapAngle(INTRO_SPAWN.yaw), speed: 0, stride: 0 };
const keys = new Set();
const flyTouch = { left: false, right: false, up: false, down: false };
const auto = { active: false, x: 0, z: 0, stuck: 0 };
const JOY_MAX_R = 34;
const JOY_DEADZONE = 0.14;
const joystick = { active: false, pointerId: null, x: 0, y: 0 };

const state = {
  lang: initialLang,
  tier: initialTier,
  destKey: urlOpts.destKey || 'island-1',
  chapterIdx: urlOpts.chapterIdx,
  customSentence: '',
  customInputVisible: false,
  selectedSlots: [],
  causalMaskOn: true,
  residualOn: true,
  temperature: getChapter(urlOpts.chapterIdx).defaultTemp,
  proMode: initialTier === 't3',
  posScrambled: false,
  i1DlManualOpen: null,
  finaleDlManualOpen: null,
  quickNavOpen: false,
  voyageMapOpen: false,
  deckModalOpen: false,
  deckFilter: 'all',
  detailModalOpen: false,
  detailModalTab: 'lab',
  skyMood: 'auto',
  codexOpen: false,
  onboardOpen: false,
  drawerOpen: false,
  wishCollapsed: true,
  guideTarget: null,
  relayStep: 0,
  phase: 'intro', // intro | ground | boiling | flying | finale | cabin
  started: false,
  campaignActive: false,
  helpOpen: false,
  time: 0,
  builtLayers: 0,
  sparks: 0,
  windows: 0,
  bowl: [],
  burnt: false,
  burntDiag: null,
  eaten: new Set(),
  sparkPending: false,
  sparkLandedNoted: false,
  sentenceCompleted: false,
  lastSampled: null, // { ringId, word, pctStr, isHit, isTargetTop }
  causal: null,
  dynamicTokens: null,
  causalRings: null,
  installedOrgans: [],
  focusedOrgan: null,
  muted: false,
  turnTickCd: 0,
  coachSpec: null,
  timers: [],
};

const flight = {
  stage: 'none', // takeoff | cruise | result | finale
  result: null, // spark | derail | miss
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
const shadowAnchorVec = new THREE.Vector3();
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

function curSlotChar(slotId) {
  if (state.dynamicTokens && state.dynamicTokens[slotId] && state.dynamicTokens[slotId].char) {
    return state.dynamicTokens[slotId].char;
  }
  return tokenChar(state.lang, slotId, state.chapterIdx);
}

function curSlotSign(slotId) {
  if (state.dynamicTokens && state.dynamicTokens[slotId] && state.dynamicTokens[slotId].sign !== undefined) {
    return state.dynamicTokens[slotId].sign;
  }
  return tokenSign(state.lang, slotId, state.chapterIdx);
}

function isSlotEmpty(slotId) {
  return !!(state.dynamicTokens && state.dynamicTokens[slotId] && state.dynamicTokens[slotId].empty);
}

function curRingChar(ringId) {
  if (Array.isArray(state.causalRings)) {
    const found = state.causalRings.find(r => r.id === ringId);
    if (found && found.char) return found.char;
  }
  return ringChar(state.lang, ringId, state.chapterIdx);
}

function curProbs() {
  if (Array.isArray(state.causalRings) && state.causalRings.length === 3) {
    const out = {};
    state.causalRings.forEach(r => { out[r.id] = r.prob; });
    return out;
  }
  if (state.causal && state.causal.ringLogits) {
    return softmaxProbs(state.causal.ringLogits, state.temperature);
  }
  return softmaxProbs(curChapter().ringLogits, state.temperature);
}

function curPercents() {
  return softmaxPercents(curProbs());
}

function isPaused() {
  return state.helpOpen || state.codexOpen || state.onboardOpen || state.voyageMapOpen || state.detailModalOpen || state.deckModalOpen;
}

function isObjectEffectivelyVisible(obj) {
  let cur = obj;
  while (cur) {
    if (cur.visible === false) return false;
    cur = cur.parent;
  }
  return Boolean(obj);
}

function syncSceneLabelVisibility(allowLabels = true, destKey = dioramas.getActiveKey() ?? state.destKey) {
  const visible = allowLabels && !state.campaignActive && !photoStudio?.isPhotoMode?.();
  world.setLabelsVisible?.(visible);
  dioramas.setLabelsVisible?.(visible);
  castle.setLabelsVisible?.(visible && destKey === 'island-1' && !cinematic?.isActive?.());
}

function syncDioramaStageForDest(destKey) {
  const isIsland1 = destKey === 'island-1';
  world.setIsland1PropsVisible?.(isIsland1);
  world.setGroundRealmVisible?.(isIsland1);
  castle.setGroundDecalsVisible?.(isIsland1);
  syncSceneLabelVisibility(true, destKey);
  dioramas.setActiveDiorama(destKey);
  const stage = dioramas.getDioramaStage(destKey);
  world.setSurfaceCollider?.(!isIsland1 && stage?.terrainHeight ? stage.terrainHeight : null);
  return stage;
}

function applyNaturalDestinationTheme() {
  if (state.destKey === 'island-1') {
    world.applyChapterTheme?.(curChapter().theme);
    world.setAurora?.(state.phase === 'finale' && (!state.lastSampled || state.lastSampled.isHit) ? 1 : 0);
  } else {
    const target = DESTINATIONS.find(d => d.key === state.destKey) || DESTINATIONS[0];
    world.applyChapterTheme?.(target.themeId);
    world.setAurora?.(target.key === 'island-6' || target.key === 'forge' ? 0.45 : 0);
  }
}

function syncMoodUI() {
  if (!moodBtn) return;
  const H = pack().hud;
  const labels = H.moodLabels || {};
  moodBtn.textContent = labels[state.skyMood] || ('Sky:' + state.skyMood);
  if (H.moodAria) moodBtn.setAttribute('aria-label', H.moodAria);
  moodBtn.classList.toggle('active', state.skyMood !== 'auto');
}

function setSkyMood(nextMood, opts = {}) {
  const valid = SKY_MOODS.includes(nextMood) ? nextMood : 'auto';
  state.skyMood = valid;
  if (typeof world.setAtmosphereMood === 'function') {
    world.setAtmosphereMood(valid);
    if (valid === 'auto') applyNaturalDestinationTheme();
  } else if (valid === 'auto') {
    applyNaturalDestinationTheme();
  } else if (valid === 'day') {
    world.applyChapterTheme?.('ch1');
    world.setAurora?.(0);
  } else if (valid === 'sunset') {
    world.applyChapterTheme?.('ch2');
    world.setAurora?.(0.16);
  } else if (valid === 'starlight') {
    world.applyChapterTheme?.('ch6');
    world.setAurora?.(0.78);
  } else if (valid === 'storm') {
    world.applyChapterTheme?.('clinic');
    world.setAurora?.(0);
  }
  syncMoodUI();
  if (!opts.silent) audio.ui?.();
  return state.skyMood;
}

function cycleSkyMood() {
  const idx = SKY_MOODS.indexOf(state.skyMood);
  const next = SKY_MOODS[(idx + 1) % SKY_MOODS.length];
  return setSkyMood(next);
}

function shouldShowCardHand() {
  return state.phase === 'cabin'
    && !state.campaignActive
    && state.destKey !== 'forge'
    && !Boolean(cinematic?.getState?.().active)
    && !Boolean(photoStudio?.isPhotoMode?.())
    && !isPaused();
}

function resolveAudioMoodForDest(destKey = state.destKey) {
  if (destKey === 'clinic') return 'boss';
  if (destKey === 'forge') return 'forge';
  if (destKey === 'island-1') return 'meadow';
  return 'voyage';
}

function syncAudioMood(destKey = state.destKey) {
  audio.setMood?.(resolveAudioMoodForDest(destKey));
  if (!state.muted) audio.ensurePlaying?.();
}

function clearNpcHighlights() {
  if (npcHighlightTimer) {
    clearTimeout(npcHighlightTimer);
    npcHighlightTimer = 0;
  }
  document.querySelectorAll('.tc-npc-highlight-pulse').forEach((el) => {
    el.classList.remove('tc-npc-highlight-pulse');
  });
}

function applyNpcHighlightTargets(targets = []) {
  clearNpcHighlights();
  if (!Array.isArray(targets) || !targets.length) return;
  const matched = [];
  for (const raw of targets) {
    const spec = String(raw || '').trim();
    if (!spec) continue;
    if (spec.startsWith('token:')) {
      const slotId = spec.slice(6);
      if (state.phase === 'ground' && state.wishCollapsed) {
        toggleWishCard(true);
      }
      document.querySelectorAll(`[data-slot-id="${slotId}"], #sentenceBar .chip[data-id="${slotId}"]`).forEach((el) => matched.push(el));
    } else if (spec.startsWith('btn:')) {
      const btnId = spec.slice(4);
      if (btnId === 'quickFlyBtn' && state.phase === 'ground' && state.wishCollapsed) {
        toggleWishCard(true);
      }
      const el = $(btnId);
      if (el) matched.push(el);
      if (btnId === 'quickFlyBtn' && actionBtn && !actionBtn.classList.contains('hidden')) {
        matched.push(actionBtn);
      }
    } else if (spec.startsWith('panel:') || spec.startsWith('dock:')) {
      const id = spec.slice(spec.indexOf(':') + 1);
      const el = $(id);
      if (el) matched.push(el);
    } else if (spec.startsWith('card:')) {
      const cardId = spec.slice(5);
      document.querySelectorAll(`.tc-card-slot[data-card-id="${cardId}"] .tc-card, [data-card-id="${cardId}"]`).forEach((el) => matched.push(el));
    } else if (spec === 'hud:bossHud') {
      const el = document.querySelector('.tc-boss-float-hud');
      if (el) matched.push(el);
    } else if (spec === 'tray:handTray') {
      const el = document.querySelector('.tc-hand-tray');
      if (el) matched.push(el);
    } else if (spec.startsWith('#') || spec.startsWith('.') || spec.startsWith('[')) {
      try {
        document.querySelectorAll(spec).forEach((el) => matched.push(el));
      } catch (_) {}
    }
  }
  matched.forEach((el) => el.classList.add('tc-npc-highlight-pulse'));
  if (matched.length) {
    npcHighlightTimer = setTimeout(() => {
      clearNpcHighlights();
    }, 6500);
  }
}

function syncCampaignOverlayState() {
  const active = Boolean(state.campaignActive);
  if (typeof document !== 'undefined' && document.body) {
    document.body.classList.toggle('tc-campaign-active', active);
  }
  if (campaignAtlasBtn) {
    campaignAtlasBtn.classList.toggle('active', active);
  }
  syncSceneLabelVisibility();
}

function exitCampaignMode({ stopSpeech = true } = {}) {
  const wasActive = state.campaignActive;
  state.campaignActive = false;
  syncCampaignOverlayState();
  campaignUI?.setVisible?.(false);
  miniGame3D?.setVisible?.(false);
  if (stopSpeech) audio.stopVoice?.();
  if (wasActive) renderSentence();
  syncOverlayVisibility();
  syncCardHandVisibility();
}

function enterCampaignMode(chapterId = null, beat = 'mentor_intro', { openAtlas = false } = {}) {
  if (cinematic?.isActive?.()) cinematic.skip?.();
  if (photoStudio?.isPhotoMode?.()) photoStudio.exitPhotoMode();
  rewards?.closeVictoryChest?.();
  rewards?.closeBadgeWall?.();
  clearNpcHighlights();
  closeVoyageMap({ silent: true });
  closeDetailModal({ silent: true });
  closeDeckModal({ silent: true });
  if (state.drawerOpen) toggleMobileDrawer(false);
  if (state.onboardOpen) onboarding.close({ completed: false, markSeen: true, silent: true });
  if (state.helpOpen) setHelpOpen(false);
  if (state.codexOpen) codex.close();
  pedagogy.dismissTokenize(true);
  pedagogy.hideLesson();

  state.campaignActive = true;
  syncCampaignOverlayState();
  const targetChId = chapterId || campaignUI?.getSnapshot?.()?.chapterId || campaignStore.getState().activeChapterId || 'ch01';
  campaignUI?.setVisible?.(true);
  const snap = campaignUI?.startChapter?.(targetChId, beat);
  if (!snap) renderSentence();
  if (openAtlas) {
    campaignUI?.openAtlas?.();
  }
  syncOverlayVisibility();
  syncCardHandVisibility();
  syncMobileJoystickVisibility();
  return snap;
}

function syncOverlayVisibility() {
  const introOpen = state.phase === 'intro' || (introEl && !introEl.classList.contains('hidden'));
  const cinemaOpen = Boolean(cinematic?.getState?.().active);
  const photoOpen = Boolean(photoStudio?.isPhotoMode?.());
  const hideAll = introOpen || cinemaOpen || photoOpen;
  npcTutor?.setVisible?.(!hideAll && !state.campaignActive);
  rewards?.setVisible?.(!hideAll);
  document.querySelector('.tc-npc-root')?.classList.toggle('tc-photo-hidden', photoOpen || state.campaignActive);
  document.querySelector('.tc-reward-overlays')?.classList.toggle('tc-photo-hidden', hideAll);
}

function handleRewardNextStation(fromStation, nextStation) {
  finaleEl?.classList.add('hidden');
  if (nextStation === 'island-1-1' || (!nextStation && fromStation === 'island-1-0')) {
    selectChapter(1, { autoStart: true });
    return;
  }
  if (nextStation === 'island-1-2' || (!nextStation && fromStation === 'island-1-1')) {
    selectChapter(2, { autoStart: true });
    return;
  }
  if (nextStation && DESTINATIONS.some((d) => d.key === nextStation)) {
    navigateDestination(nextStation, { skipOnboard: true, skipTokenize: true });
  }
}

function triggerStageClearReward({ stationKey, actIdx = state.chapterIdx, stars = 3, organ = null, forceModal = false } = {}) {
  if (!rewards) return null;
  const normKey = stationKey === 'island-1'
    ? ('island-1-' + clamp(Math.floor(Number(actIdx) || 0), 0, 2))
    : String(stationKey || state.destKey);
  const prev = rewards.getState().clearedStations?.[normKey];
  const safeStars = clamp(Math.floor(Number(stars) || 3), 1, 3);
  const shouldShowModal = Boolean(forceModal || !prev || safeStars > (prev.stars || 0));

  const destInfo = DESTINATIONS.find((d) => d.key === normKey);
  const targetOrgan = organ || destInfo?.focusOrgan || null;
  if (targetOrgan) {
    state.focusedOrgan = targetOrgan;
    castle.focusOrgan?.(targetOrgan);
  }
  const anchorPos = castle.group ? castle.group.position : { x: player.x, y: 4.5, z: player.z };
  fx.organBurst?.({ x: anchorPos.x, y: (anchorPos.y || 0) + 4.5, z: anchorPos.z }, 0xffcf6a);
  fx.shockwave?.(anchorPos, 0xffcf6a);

  const res = rewards.awardStageClear({
    stationKey: normKey,
    actIdx,
    stars: safeStars,
    showModal: shouldShowModal,
  });
  if (res?.leveledUp) {
    audio.levelUpFanfare?.();
  }
  updateHUD();
  syncOverlayVisibility();
  return res;
}

function notifyNpcForIsland1SlotPick(slotId) {
  if (!npcTutor) return;
  const label = curSlotChar(slotId);
  const ch = curChapter();
  const minSlots = Array.isArray(ch.minStarSlots) && ch.minStarSlots.length ? ch.minStarSlots : ['castle', 'e', 'chi'];
  const traps = Array.isArray(ch.fruitTrapIds) ? ch.fruitTrapIds : [];
  const fillers = Array.isArray(ch.fillerIds) ? ch.fillerIds : [];
  const recs = Array.isArray(ch.recommendedSlots) && ch.recommendedSlots.length ? ch.recommendedSlots : minSlots;
  const hasTrapOrFiller = state.selectedSlots.some((s) => traps.includes(s) || fillers.includes(s));
  const allMinLit = minSlots.every((s) => state.selectedSlots.includes(s));
  if (traps.includes(slotId)) {
    npcTutor.react('pickTrap', { label });
  } else if (fillers.includes(slotId)) {
    npcTutor.react('pickFiller', { label });
  } else if (allMinLit && !hasTrapOrFiller && state.causal?.isTargetTop) {
    npcTutor.react('readyLaunch', { label, highlightTargets: ['btn:quickFlyBtn'] });
  } else if (recs.includes(slotId)) {
    npcTutor.react('pickGood', { label });
  } else {
    npcTutor.react('pickWrong', { label });
  }
}

function syncCardHandVisibility() {
  if (!cardHandUI) return;
  const rootNode = document.querySelector('.tc-card-ui-root');
  if (photoStudio?.isPhotoMode?.() || cinematic?.getState?.().active) {
    rootNode?.classList.remove('tc-tray-hidden');
    cardHandUI.setVisible(false);
    return;
  }
  if (shouldShowCardHand()) {
    cardInspectStandaloneOpen = false;
    rootNode?.classList.remove('tc-tray-hidden');
    cardHandUI.setVisible(true);
    return;
  }
  if (cardInspectStandaloneOpen) {
    rootNode?.classList.add('tc-tray-hidden');
    cardHandUI.setVisible(true);
    return;
  }
  rootNode?.classList.remove('tc-tray-hidden');
  cardHandUI.setVisible(false);
}

// ---------- 第 1 岛真因果核心计算 ----------
function normalizeClueWeightsMap(rawMap) {
  const out = { castle: 0, e: 0, le: 0, ta: 0, xiang: 0, chi: 0 };
  if (!rawMap || typeof rawMap !== 'object') return out;
  let matchedNamed = false;
  SLOT_IDS.forEach(id => {
    if (id in rawMap) {
      out[id] = clamp(Number(rawMap[id]) || 0, 0, 1);
      matchedNamed = true;
    }
  });
  if (!matchedNamed) {
    SLOT_IDS.forEach((id, idx) => {
      if (idx in rawMap || String(idx) in rawMap) {
        out[id] = clamp(Number(rawMap[idx] ?? rawMap[String(idx)]) || 0, 0, 1);
      }
    });
  }
  return out;
}

function buildDynamicTokensFromCausal(causalRes) {
  const cp = curChapterPack();
  const ch = curChapter();
  const rawList = Array.isArray(causalRes && causalRes.tokens) ? causalRes.tokens : [];
  if (!rawList.length) {
    const fallback = {};
    SLOT_IDS.forEach(id => {
      fallback[id] = {
        char: cp.tokens[id].char,
        sign: cp.tokens[id].sign,
        tokenId: ch.tokenIds && ch.tokenIds[id],
        empty: false,
      };
    });
    return fallback;
  }
  const hasNamedSlots = rawList.some(t => t && SLOT_IDS.includes(t.slotId || t.id));
  const out = {};
  if (hasNamedSlots) {
    SLOT_IDS.forEach((id, idx) => {
      const found = rawList.find(t => t && (t.slotId === id || t.id === id)) || rawList[idx];
      if (found) {
        out[id] = {
          char: String(found.char || found.text || cp.tokens[id].char),
          sign: String(found.sign ?? (state.customSentence ? '' : cp.tokens[id].sign)),
          tokenId: String(found.tokenId || (String(found.id || '').startsWith('#') ? found.id : (ch.tokenIds && ch.tokenIds[id]) || '')),
          empty: false,
        };
      } else {
        out[id] = { char: '·', sign: '', tokenId: '', empty: true };
      }
    });
    return out;
  }

  const sliced = rawList.length > 6 ? rawList.slice(rawList.length - 6) : rawList;
  SLOT_IDS.forEach((id, idx) => {
    const item = sliced[idx];
    if (item) {
      out[id] = {
        char: String(item.char || item.text || ''),
        sign: String(item.sign ?? (state.customSentence ? (item.kind || 'Token') : cp.tokens[id].sign)),
        tokenId: String(item.tokenId || item.id || (ch.tokenIds && ch.tokenIds[id]) || ''),
        empty: false,
      };
    } else {
      out[id] = { char: '·', sign: '', tokenId: '', empty: true };
    }
  });
  return out;
}

function recomputeIsland1(opts = {}) {
  const validSlots = state.selectedSlots.filter(id => SLOT_IDS.includes(id) && !isSlotEmpty(id));
  const passedSlots = SLOTS_USE_INDEX
    ? validSlots.map(id => SLOT_IDS.indexOf(id)).filter(i => i >= 0)
    : [...validSlots];

  const res = computeIsland1Causal({
    actIdx: state.chapterIdx,
    customSentence: state.customSentence,
    selectedSlots: passedSlots,
    slotWeights: null,
    layerIdx: Math.min(2, state.builtLayers),
    posScrambled: state.posScrambled,
    causalMask: state.causalMaskOn,
    residualOn: state.residualOn,
    temperature: state.temperature,
    topP: 0.95,
    lang: state.lang,
  });

  state.causal = res;
  state.dynamicTokens = buildDynamicTokensFromCausal(res);
  const weightsMap = normalizeClueWeightsMap(res && res.clueWeightsMap);
  state.causal.normalizedWeights = weightsMap;

  const localProbs = res && res.ringLogits ? softmaxProbs(res.ringLogits, state.temperature) : null;
  state.causalRings = buildRingUpdates(state.lang, state.chapterIdx, localProbs, state.proMode, res && res.rings);

  // 同步线索篮，零糊锅拦截
  state.burnt = false;
  state.burntDiag = null;
  state.bowl = validSlots.map(id => ({
    id,
    weight: weightsMap[id] > 0 ? weightsMap[id] : (1 / Math.max(1, validSlots.length)),
  }));

  if (state.phase !== 'cabin') {
    world.setTokenClueWeights?.(validSlots.length > 0 ? weightsMap : weightsMap);
    syncRingProbs();
    world.applyLabels?.(buildWorldLabels(state.lang, state.chapterIdx, state.proMode, localProbs, state.dynamicTokens, res && res.rings));
    const targetRing = state.causalRings.find(r => r.id === (res?.targetRingId || 'spark')) || state.causalRings[2];
    castle.applyLabels?.(buildCastleLabels(state.lang, state.chapterIdx, state.proMode, targetRing?.char));
  }

  if (!opts.skipUI) {
    renderIsland1Controls();
    renderSentence();
    updateWishUI();
    updateBowlUI();
    updateBowlVisual();
    syncAttentionBeams();
    if (state.phase === 'ground') updateActionUIForce();
  }
  return res;
}

// ---------- 二级海图弹窗 (#voyageModal)、二级原理抽屉 (#detailModal) 与移动端控件 ----------
function toggleQuickNav(forceOpen) {
  const next = typeof forceOpen === 'boolean' ? forceOpen : !state.voyageMapOpen;
  if (next) openVoyageMap();
  else closeVoyageMap();
}

function renderVoyageModal() {
  const p = pack();
  const M = p.v4.modals;
  if (voyageModalKickerEl) voyageModalKickerEl.textContent = M.voyageKicker;
  if (voyageModalTitleEl) voyageModalTitleEl.textContent = M.voyageTitle;
  if (voyageControlsTitleEl) voyageControlsTitleEl.textContent = M.voyageControlsTitle;
  if (voyageModalCloseBtn) voyageModalCloseBtn.textContent = M.closeBtn;
  if (voyageCinemaBtn) setBtnIconLabel(voyageCinemaBtn, 'film', p.intro.cinemaBtn);
  if (voyageTourBtn) voyageTourBtn.textContent = p.intro.tourBtn;
  const badgeCount = codex ? codex.getBadges().length : 0;
  if (voyageCodexBtn) voyageCodexBtn.textContent = p.intro.codexBtn + ' (' + badgeCount + '/8)';
  renderChapterPicker();
}

function openVoyageMap(opts = {}) {
  if (state.detailModalOpen) closeDetailModal({ silent: true });
  if (state.deckModalOpen) closeDeckModal({ silent: true });
  if (state.drawerOpen) toggleMobileDrawer(false);
  if (state.helpOpen) setHelpOpen(false);
  if (state.codexOpen) codex.close();
  if (state.onboardOpen) onboarding.close({ completed: false, markSeen: true, silent: true });
  keys.clear();
  clearFlyInputs();
  resetJoystick();
  auto.active = false;
  pedagogy.hideLesson();
  state.voyageMapOpen = true;
  state.quickNavOpen = false;
  if (quickNavBarEl) quickNavBarEl.classList.add('hidden');
  renderVoyageModal();
  if (voyageModalEl) voyageModalEl.classList.remove('hidden');
  syncMobileJoystickVisibility();
  syncCardHandVisibility();
  if (!opts.silent) {
    if (typeof audio.drawerSlide === 'function') audio.drawerSlide(true);
    else audio.ui();
  }
}

function closeVoyageMap(opts = {}) {
  if (!state.voyageMapOpen) return;
  state.voyageMapOpen = false;
  if (voyageModalEl) voyageModalEl.classList.add('hidden');
  syncMobileJoystickVisibility();
  syncCardHandVisibility();
  if (!opts.silent) {
    if (typeof audio.drawerSlide === 'function') audio.drawerSlide(false);
    else audio.ui();
  }
}

function getIsland1DetailSpec() {
  const V = pack().v4;
  const M = V.modals;
  return {
    kicker: M.detailKicker,
    title: M.detailTitleI1,
    defaultTab: state.tier === 't3' ? 'code' : 'lab',
    tabs: [
      { key: 'lab', label: M.tabs.lab },
      { key: 'why', label: M.tabs.why },
      { key: 'code', label: M.tabs.code },
    ],
  };
}

function renderIsland1DetailBody(tabKey, container) {
  if (!container) return;
  container.innerHTML = '';
  const lang = state.lang;
  const p = pack();
  const V = p.v4;
  const I1 = V.island1;
  const H = p.hud;
  const causal = state.causal;
  const topId = (causal && causal.topRingId) || 'spark';
  const topRing = (state.causalRings || []).find(r => r.id === topId) || (state.causalRings && state.causalRings[2]) || { char: '?', pct: '0%' };

  if (tabKey === 'code') {
    if (causal && causal.dlInspector) {
      renderDlContentEl(container, {
        dlInspector: causal.dlInspector,
        extraMetrics: [
          { k: V.dl.norm, v: typeof causal.residualNorm === 'number' ? causal.residualNorm.toFixed(3) : causal.residualNorm },
          { k: 'Top-1', v: topRing.char + ' (' + topRing.pct + ')' },
        ],
        lang,
      });
    }
    return;
  }

  if (tabKey === 'why') {
    const tipBox = document.createElement('div');
    tipBox.className = 'tc-panel';
    tipBox.style.cssText = 'margin-bottom:10px;border-color:rgba(255,216,120,.5);background:rgba(255,205,110,.11);font-size:13.5px;line-height:1.55;color:#fff4d8';
    const tip = state.tier === 't1' ? I1.t1Tip : (I1.t2Tip || I1.t1Tip);
    tipBox.textContent = V.tiers[state.tier].detectivePrefix + ' ' + I1.topPredText(topRing.char, topRing.pct, causal?.isTargetTop) + ' · ' + tip;
    container.appendChild(tipBox);
    pedagogy.renderNotes(container);

    const weightsPanel = document.createElement('div');
    weightsPanel.className = 'tc-panel';
    weightsPanel.style.marginBottom = '10px';
    const wTitle = document.createElement('div');
    wTitle.className = 'tc-panel-title';
    wTitle.textContent = H.bowlTitle;
    weightsPanel.appendChild(wTitle);

    const weights = (causal && causal.normalizedWeights) || {};
    const barList = document.createElement('div');
    barList.className = 'tc-bar-list';
    SLOT_IDS.forEach((slotId, idx) => {
      if (isSlotEmpty(slotId)) return;
      const w = weights[slotId] || 0;
      const wPct = Math.round(w * 100);
      const picked = state.selectedSlots.includes(slotId);
      const row = document.createElement('div');
      row.className = 'tc-bar-row';
      const lbl = document.createElement('span');
      lbl.className = 'tc-bar-label';
      lbl.textContent = (picked ? '✓ ' : '· ') + '#' + (idx + 1) + ' ' + curSlotChar(slotId) + ' (' + curSlotSign(slotId) + ')';
      const track = document.createElement('div');
      track.className = 'tc-bar-track';
      const fill = document.createElement('div');
      fill.className = 'tc-bar-fill';
      fill.style.width = Math.max(2, wPct) + '%';
      if (picked) fill.style.background = 'linear-gradient(90deg,#7fe0cf,#4bc29f)';
      track.appendChild(fill);
      const val = document.createElement('span');
      val.className = 'tc-bar-val';
      val.textContent = wPct + '%';
      row.appendChild(lbl);
      row.appendChild(track);
      row.appendChild(val);
      barList.appendChild(row);
    });
    weightsPanel.appendChild(barList);
    container.appendChild(weightsPanel);

    const explainStr = (causal && typeof causal.causalExplain === 'string' && causal.causalExplain)
      ? causal.causalExplain
      : (causal && causal.causalExplain && causal.causalExplain.text) || '';
    if (explainStr) {
      const exBox = document.createElement('div');
      exBox.className = 'tc-panel';
      exBox.style.cssText = 'font-size:13px;line-height:1.6;color:#d8fff5;margin-bottom:10px';
      exBox.textContent = explainStr;
      container.appendChild(exBox);
    }

    const codexJump = document.createElement('button');
    codexJump.type = 'button';
    codexJump.className = 'btn small ghost accent-btn';
    codexJump.textContent = p.intro.codexBtn + ' ->';
    codexJump.addEventListener('click', () => {
      closeDetailModal({ silent: true });
      codex.open(3);
    });
    container.appendChild(codexJump);
    return;
  }

  // tabKey === 'lab'：自由实验开关（自输任意短句、位置门牌号、因果遮罩、残差主梁、炉温、#challenge 分享）
  const liveBadge = document.createElement('div');
  liveBadge.className = 'tc-panel';
  liveBadge.style.cssText = 'margin-bottom:10px;display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;font-weight:800;color:#ffe6b5';
  liveBadge.textContent = I1.compactStatus(causal ? causal.stars : 0, topRing.char, topRing.pct, !!(causal && causal.isTargetTop), 't2');
  container.appendChild(liveBadge);

  const customPanel = document.createElement('div');
  customPanel.className = 'tc-panel';
  customPanel.style.marginBottom = '10px';
  const cHead = document.createElement('div');
  cHead.className = 'tc-panel-title';
  cHead.textContent = I1.customSectionTitle;
  customPanel.appendChild(cHead);

  const cRow = document.createElement('div');
  cRow.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap';
  const cInp = document.createElement('input');
  cInp.type = 'text';
  cInp.maxLength = 48;
  cInp.className = 'tc-input';
  cInp.style.flex = '1 1 180px';
  cInp.placeholder = I1.customPlaceholder;
  cInp.value = state.customSentence;
  const applyBtn = document.createElement('button');
  applyBtn.type = 'button';
  applyBtn.className = 'btn small primary';
  applyBtn.textContent = I1.customApply;
  const doApplyCustom = () => {
    const val = cInp.value;
    closeDetailModal({ silent: true });
    applyCustomSentence(val);
  };
  applyBtn.addEventListener('click', doApplyCustom);
  cInp.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      doApplyCustom();
    }
  });
  const resetCustomBtn = document.createElement('button');
  resetCustomBtn.type = 'button';
  resetCustomBtn.className = 'btn small ghost';
  resetCustomBtn.textContent = I1.customReset;
  resetCustomBtn.addEventListener('click', () => {
    state.customSentence = '';
    state.customInputVisible = false;
    state.selectedSlots = [];
    state.eaten.clear();
    world.restoreTokens();
    recomputeIsland1();
    audio.ui();
    renderDetailModal();
  });
  cRow.appendChild(cInp);
  cRow.appendChild(applyBtn);
  cRow.appendChild(resetCustomBtn);
  customPanel.appendChild(cRow);
  container.appendChild(customPanel);

  const swPanel = document.createElement('div');
  swPanel.className = 'tc-panel';
  swPanel.style.marginBottom = '10px';
  const sHead = document.createElement('div');
  sHead.className = 'tc-panel-title';
  sHead.textContent = I1.switchesSectionTitle;
  swPanel.appendChild(sHead);

  const swRow = document.createElement('div');
  swRow.className = 'tc-chip-row';

  const makeModalSwitch = (label, active, onClick) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'tc-chip' + (active ? ' active' : '');
    b.textContent = label;
    b.addEventListener('click', () => {
      onClick();
      renderDetailModal();
    });
    return b;
  };

  swRow.appendChild(makeModalSwitch(state.posScrambled ? H.posOnBtn : H.posOffBtn, !state.posScrambled, () => togglePosScramble()));
  swRow.appendChild(makeModalSwitch(state.causalMaskOn ? I1.maskOn : I1.maskOff, state.causalMaskOn, () => toggleCausalMask()));
  swRow.appendChild(makeModalSwitch(state.residualOn ? I1.resOn : I1.resOff, state.residualOn, () => toggleResidualBeam()));
  swPanel.appendChild(swRow);

  const tRow = document.createElement('div');
  tRow.className = 'tc-slider-row';
  tRow.style.marginTop = '10px';
  const tLbl = document.createElement('span');
  tLbl.style.cssText = 'font-size:12.5px;font-weight:800;color:#ffe2a8;min-width:120px';
  tLbl.textContent = p.tempPanel.title + ' T = ' + state.temperature.toFixed(1);
  const tSlider = document.createElement('input');
  tSlider.type = 'range';
  tSlider.min = '0.1';
  tSlider.max = '1.8';
  tSlider.step = '0.1';
  tSlider.value = state.temperature.toFixed(1);
  tSlider.addEventListener('input', () => {
    setTemperature(Number(tSlider.value));
    tLbl.textContent = p.tempPanel.title + ' T = ' + state.temperature.toFixed(1);
    const nextTopId = (state.causal && state.causal.topRingId) || 'spark';
    const nextTop = (state.causalRings || []).find(r => r.id === nextTopId) || topRing;
    liveBadge.textContent = I1.compactStatus(state.causal ? state.causal.stars : 0, nextTop.char, nextTop.pct, !!(state.causal && state.causal.isTargetTop), 't2');
  });
  tRow.appendChild(tLbl);
  tRow.appendChild(tSlider);
  swPanel.appendChild(tRow);
  container.appendChild(swPanel);

  const sharePanel = document.createElement('div');
  sharePanel.className = 'tc-panel';
  const shareBtn = document.createElement('button');
  shareBtn.type = 'button';
  shareBtn.className = 'btn small ghost';
  shareBtn.textContent = I1.shareBtn;
  const shareBox = document.createElement('div');
  shareBox.className = 'tc-share-bar hidden';
  shareBox.style.marginTop = '8px';
  shareBtn.addEventListener('click', () => {
    const resShare = exportIsland1Challenge(shareBox);
    return resShare;
  });
  sharePanel.appendChild(shareBtn);
  sharePanel.appendChild(shareBox);
  container.appendChild(sharePanel);
}

function renderDetailModal() {
  if (!state.detailModalOpen || !detailModalEl) return;
  const M = pack().v4.modals;
  const isCabin = state.phase === 'cabin';
  const spec = isCabin ? cabin.getDetailModalSpec() : getIsland1DetailSpec();
  const validKeys = spec.tabs.map(t => t.key);
  if (!validKeys.includes(state.detailModalTab)) {
    state.detailModalTab = spec.defaultTab || validKeys[0];
  }
  if (detailModalKickerEl) detailModalKickerEl.textContent = spec.kicker || M.detailKicker;
  if (detailModalTitleEl) detailModalTitleEl.textContent = spec.title;
  if (detailModalCloseBtn) detailModalCloseBtn.textContent = M.closeBtn;

  if (detailSubtabsEl) {
    detailSubtabsEl.innerHTML = '';
    spec.tabs.forEach(tb => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-selected', String(state.detailModalTab === tb.key));
      btn.className = 'tc-subtab tc-chip' + (state.detailModalTab === tb.key ? ' active' : '');
      btn.textContent = tb.label;
      btn.addEventListener('click', () => {
        state.detailModalTab = tb.key;
        audio.ui();
        renderDetailModal();
      });
      detailSubtabsEl.appendChild(btn);
    });
  }

  if (isCabin) {
    cabin.renderDetailModalBody(state.detailModalTab, detailModalBodyEl);
  } else {
    renderIsland1DetailBody(state.detailModalTab, detailModalBodyEl);
  }
}

function openDetailModal(tabKey = '') {
  if (state.voyageMapOpen) closeVoyageMap({ silent: true });
  if (state.deckModalOpen) closeDeckModal({ silent: true });
  if (state.drawerOpen) toggleMobileDrawer(false);
  if (state.helpOpen) setHelpOpen(false);
  if (state.codexOpen) codex.close();
  if (state.onboardOpen) onboarding.close({ completed: false, markSeen: true, silent: true });
  keys.clear();
  clearFlyInputs();
  resetJoystick();
  auto.active = false;
  pedagogy.hideLesson();

  const isCabin = state.phase === 'cabin';
  const spec = isCabin ? cabin.getDetailModalSpec() : getIsland1DetailSpec();
  const validKeys = spec.tabs.map(t => t.key);
  state.detailModalTab = (tabKey && validKeys.includes(tabKey)) ? tabKey : (spec.defaultTab || validKeys[0]);
  state.detailModalOpen = true;
  renderDetailModal();
  if (detailModalEl) detailModalEl.classList.remove('hidden');
  syncMobileJoystickVisibility();
  syncCardHandVisibility();
  if (typeof audio.drawerSlide === 'function') audio.drawerSlide(true);
  else audio.ui();
}

function closeDetailModal(opts = {}) {
  if (!state.detailModalOpen) return;
  state.detailModalOpen = false;
  if (detailModalEl) detailModalEl.classList.add('hidden');
  syncMobileJoystickVisibility();
  syncCardHandVisibility();
  if (!opts.silent) {
    if (typeof audio.drawerSlide === 'function') audio.drawerSlide(false);
    else audio.ui();
  }
}

const BOSS_SPATIAL_DROP_WORLD = {
  version_tag: new THREE.Vector3(-6.4, 4.8, -2.4),
  query_focus: new THREE.Vector3(4.2, 4.8, -2.4),
};

function getActiveSceneDropZoneDefs() {
  const stage = dioramas.getDioramaStage(state.destKey);
  const out = [];
  const seen = new Set();
  if (stage && Array.isArray(stage.dropTargets)) {
    stage.dropTargets.forEach(t => {
      if (!t || !t.id || seen.has(t.id)) return;
      seen.add(t.id);
      out.push({
        id: t.id,
        labelZh: t.labelZh || t.id,
        labelEn: t.labelEn || t.id,
        worldPos: t.worldPos,
      });
    });
  }
  if (state.destKey === 'clinic' && typeof cabin !== 'undefined' && cabin) {
    const duelState = cabin.getBossDuelState?.();
    const boss = BOSS_DUELS.find(b => b.id === duelState?.bossId) || BOSS_DUELS[duelState?.bossIdx || 0];
    const zones = Array.isArray(boss?.dropZones) ? boss.dropZones : [];
    zones.forEach(zId => {
      if (!zId || seen.has(zId)) return;
      const dz = DROP_ZONES[zId];
      const wp = BOSS_SPATIAL_DROP_WORLD[zId];
      if (!dz || !wp) return;
      seen.add(zId);
      out.push({
        id: zId,
        labelZh: dz.labelZh || zId,
        labelEn: dz.labelEn || zId,
        worldPos: wp,
      });
    });
  }
  return out;
}

const projTmpV = new THREE.Vector3();
function getCabinAnchors() {
  const w = window.innerWidth || 1280;
  const h = window.innerHeight || 720;
  camera.updateMatrixWorld();
  const base = (typeof castle.getCabinScreenAnchors === 'function'
    ? castle.getCabinScreenAnchors(camera, w, h)
    : {}) || {};
  const dropZones = [];
  const defs = getActiveSceneDropZoneDefs();
  for (const item of defs) {
    if (!item || !item.worldPos) continue;
    projTmpV.copy(item.worldPos).project(camera);
    const visible = projTmpV.z >= -1 && projTmpV.z <= 1;
    dropZones.push({
      id: item.id,
      labelZh: item.labelZh,
      labelEn: item.labelEn,
      x: (projTmpV.x * 0.5 + 0.5) * w,
      y: (-projTmpV.y * 0.5 + 0.5) * h,
      visible,
    });
  }
  return { ...base, dropZones };
}

function inferCurrentSceneOrgan() {
  if (state.phase !== 'cabin') return 'transformer';
  if (state.destKey === 'island-2') return 'compass';
  if (state.destKey === 'island-3') return 'ragAirship';
  if (state.destKey === 'island-4') return 'rlvrCoil';
  if (state.destKey === 'island-5') return 'mcpArms';
  if (state.destKey === 'island-6') return 'moeTower';
  if (state.destKey === 'clinic' && cabin) {
    const duelState = cabin.getBossDuelState?.();
    const boss = BOSS_DUELS.find(b => b.id === duelState?.bossId) || BOSS_DUELS[duelState?.bossIdx || 0];
    return duelState?.labResult?.organ || boss?.organ || null;
  }
  return state.focusedOrgan || null;
}

function getTaggedCurrentDlInspector() {
  const rawDl = state.phase === 'cabin'
    ? cabin?.getCurrentDlInspector?.()
    : (state.causal?.dlInspector || null);
  if (!rawDl || typeof rawDl !== 'object') return null;
  const organ = rawDl.organ || inferCurrentSceneOrgan();
  return organ ? { ...rawDl, organ } : rawDl;
}

function inspectCardById(cardOrId) {
  if (!cardHandUI) return null;
  const raw = typeof cardOrId === 'string' ? (getCard(cardOrId) || CARD_BY_ID[cardOrId]) : cardOrId;
  if (!raw) return null;
  rewards?.closeVictoryChest?.();
  rewards?.closeBadgeWall?.();
  const dlInspector = getTaggedCurrentDlInspector();
  const adapted = adaptCardForHandUI(raw, {
    dlInspector,
    activeDropZoneIds: getActiveSceneDropZoneDefs().map(d => d.id),
  });
  if (!shouldShowCardHand()) {
    cardInspectStandaloneOpen = true;
    syncCardHandVisibility();
  }
  cardHandUI.flipCardInspect(adapted, dlInspector);
  return adapted;
}

function closeCardInspectModal() {
  cardHandUI?.closeInspect?.();
  if (cardInspectStandaloneOpen) {
    cardInspectStandaloneOpen = false;
    setTimeout(() => syncCardHandVisibility(), 240);
  }
}

function renderDeckModal() {
  if (!state.deckModalOpen || !deckModalEl) return;
  const p = pack();
  const M = p.v4.modals;
  const V6 = p.v4.cabin.v6;
  const unlockedIds = cardStore.list();
  const trialAll = cardStore.isTrialAll();
  const unlockedSet = new Set(unlockedIds);

  if (deckModalKickerEl) deckModalKickerEl.textContent = V6.deckKicker;
  if (deckModalTitleEl) deckModalTitleEl.textContent = V6.deckTitle + ' (' + unlockedIds.length + '/' + CARDS_CATALOG.length + ')';
  if (deckModalCloseBtn) deckModalCloseBtn.textContent = M.closeBtn;
  if (deckTrialAllBtn) {
    deckTrialAllBtn.textContent = trialAll ? V6.trialAllOn : V6.trialAllOff;
    deckTrialAllBtn.classList.toggle('active', trialAll);
  }

  if (deckFilterTabsEl) {
    deckFilterTabsEl.innerHTML = '';
    ['all', 'mech', 'curse', 'corpus'].forEach(fk => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-selected', String(state.deckFilter === fk));
      btn.className = 'tc-subtab tc-chip' + (state.deckFilter === fk ? ' active' : '');
      btn.textContent = V6.deckFilters[fk] || fk;
      btn.addEventListener('click', () => {
        state.deckFilter = fk;
        audio.ui();
        renderDeckModal();
      });
      deckFilterTabsEl.appendChild(btn);
    });
  }

  if (!deckModalBodyEl) return;
  deckModalBodyEl.innerHTML = '';
  const hint = document.createElement('div');
  hint.style.cssText = 'font-size:12.5px;color:#ffe6b5;margin-bottom:6px';
  hint.textContent = V6.deckKicker;
  deckModalBodyEl.appendChild(hint);

  const grid = document.createElement('div');
  grid.className = 'tc-deck-grid';
  const filtered = CARDS_CATALOG.filter(c => {
    if (state.deckFilter === 'curse') return c.kind === 'curse';
    if (state.deckFilter === 'corpus') return c.kind === 'corpus';
    if (state.deckFilter === 'mech') return c.kind !== 'curse' && c.kind !== 'corpus';
    return true;
  });

  filtered.forEach(card => {
    const unlocked = unlockedSet.has(card.id) || card.kind === 'curse';
    const item = document.createElement('button');
    item.type = 'button';
    item.className = 'tc-deck-item'
      + (card.kind === 'curse' ? ' is-curse' : '')
      + (!unlocked ? ' is-locked' : '');
    renderDeckFace(item, card, state.lang, state.tier);
    if (!unlocked) item.title = state.lang === 'en' ? 'Locked' : '待解锁';
    item.addEventListener('click', () => {
      inspectCardById(card);
    });
    grid.appendChild(item);
  });
  deckModalBodyEl.appendChild(grid);
}

function openDeckModal(filterKey = 'all') {
  if (state.voyageMapOpen) closeVoyageMap({ silent: true });
  if (state.detailModalOpen) closeDetailModal({ silent: true });
  if (state.drawerOpen) toggleMobileDrawer(false);
  if (state.helpOpen) setHelpOpen(false);
  if (state.codexOpen) codex.close();
  if (state.onboardOpen) onboarding.close({ completed: false, markSeen: true, silent: true });
  keys.clear();
  clearFlyInputs();
  resetJoystick();
  auto.active = false;
  pedagogy.hideLesson();
  if (['all', 'mech', 'curse', 'corpus'].includes(filterKey)) state.deckFilter = filterKey;
  state.deckModalOpen = true;
  renderDeckModal();
  if (deckModalEl) deckModalEl.classList.remove('hidden');
  syncMobileJoystickVisibility();
  syncCardHandVisibility();
  if (typeof audio.drawerSlide === 'function') audio.drawerSlide(true);
  else audio.ui();
}

function closeDeckModal(opts = {}) {
  if (!state.deckModalOpen) return;
  state.deckModalOpen = false;
  if (deckModalEl) deckModalEl.classList.add('hidden');
  if (cardInspectStandaloneOpen) {
    cardHandUI?.closeInspect?.();
    cardInspectStandaloneOpen = false;
  }
  syncMobileJoystickVisibility();
  syncCardHandVisibility();
  if (!opts.silent) {
    if (typeof audio.drawerSlide === 'function') audio.drawerSlide(false);
    else audio.ui();
  }
}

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
  const used = state.selectedSlots.length;
  if (used === 0) {
    wishMiniStatusEl.textContent = H.miniEmpty;
    return;
  }
  const isTop = !!(state.causal && state.causal.isTargetTop);
  wishMiniStatusEl.textContent = used + '/6 · ' + (state.causal?.stars || 1) + '★';
  wishMiniStatusEl.className = isTop ? 'ok' : 'warn';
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
    && !(pedagogy && pedagogy.isTokenizeOpen())
    && !isPaused()
    && !(cinematic && cinematic.isActive && cinematic.isActive())
    && isTouchOrNarrow();
  mobileJoystickEl.classList.toggle('hidden', !show);
  if (!show && joystick.active) resetJoystick();
}

// ---------- 首步实时金光导航 ----------
function getNextGuideTarget() {
  if (state.phase !== 'ground' || pedagogy.isTokenizeOpen()) return null;
  if (world.sparkState.active && world.sparkState.landed) return 'spark';
  if (state.sparkPending || world.sparkState.active) return null;
  if (state.builtLayers >= 3 && state.sparks >= 3) return 'fly';
  if (!state.customSentence && state.selectedSlots.length === 0) {
    const rec = curChapter().minStarSlots || curLayer(state.builtLayers).recipe;
    return rec[0] || null;
  }
  if (state.selectedSlots.length > 0 && state.builtLayers < 3) return 'boiler';
  return null;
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
    const shouldPulse = state.phase === 'ground' && !pedagogy.isTokenizeOpen() && (
      near.type === 'fly'
      || near.type === 'token'
      || (near.type === 'boiler' && state.selectedSlots.length > 0)
    );
    actionBtn.classList.toggle('guide-pulse', shouldPulse);
  }
}

// ---------- 子模块初始化：新手引导、图鉴、教学、船舱实验甲板 ----------
onboarding = createOnboarding({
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
      toggleQuickNav(false);
      if (state.deckModalOpen) closeDeckModal({ silent: true });
      if (state.drawerOpen) toggleMobileDrawer(false);
      if (state.helpOpen) setHelpOpen(false);
      if (state.codexOpen) codex.close();
    }
    syncMobileJoystickVisibility();
    syncCardHandVisibility();
  },
  onComplete: ({ completed, source }) => {
    if (source === 'intro' && completed && state.phase === 'intro') {
      navigateDestination(state.destKey, { skipOnboard: true, skipTokenize: true });
      return;
    }
    if (state.phase === 'ground') {
      showCoachKey('startLayer1', { keyStart: true });
      syncGuideTarget(true);
      updateActionUIForce();
    }
    syncMobileJoystickVisibility();
  },
  audio,
});

codex = createCodex({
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
      toggleQuickNav(false);
      if (state.deckModalOpen) closeDeckModal({ silent: true });
      if (state.drawerOpen) toggleMobileDrawer(false);
      if (state.helpOpen) setHelpOpen(false);
    }
    syncMobileJoystickVisibility();
    syncCardHandVisibility();
  },
  onProgressChange: () => {
    syncCodexBadgesUI();
    renderChapterPicker();
    renderFinaleActions();
  },
  audio,
});

pedagogy = createPedagogy({
  getTier: () => state.tier,
  onTierChange: () => npcTutor?.refreshLanguage(),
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

cabin = createCabin({
  els: {
    cabinDock: $('cabinDock'),
    cabinHook: $('cabinHook'),
    cabinKicker: $('cabinKicker'),
    cabinTitle: $('cabinTitle'),
    cabinNavPills: $('cabinNavPills'),
    cabinShareBtn: $('cabinShareBtn'),
    cabinToggleBtn: $('cabinToggleBtn'),
    cabinShareBox: $('cabinShareBox'),
    cabinBody: $('cabinBody'),
    challengeBanner: $('challengeBanner'),
    challengeBannerText: $('challengeBannerText'),
    challengeLoadBtn: $('challengeLoadBtn'),
    challengeDismissBtn: $('challengeDismissBtn'),
  },
  getLang: () => state.lang,
  getTier: () => state.tier,
  cardStore,
  getActiveDropZoneIds: () => getActiveSceneDropZoneDefs().map(d => d.id),
  onSyncCardHand: (payload = {}) => {
    if (!cardHandUI) return;
    cardHandUI.setBossHeader(payload.bossHeader || null);
    if (Array.isArray(payload.cards)) {
      cardHandUI.setHand(payload.cards, payload.energy ?? 3, payload.maxEnergy ?? 3, payload.opts || {});
    }
    syncCardHandVisibility();
  },
  onGuduMood: (mood) => {
    castle.setGuduMood?.(mood);
  },
  onNpcEvent: (eventType, payload = {}) => {
    npcTutor?.react?.(eventType, payload);
  },
  onStageClear: (payload = {}) => {
    triggerStageClearReward(payload);
  },
  onMintTarot: (spec) => {
    photoStudio?.openTarotPosterModal?.(spec);
  },
  onNavigate: (destKey, subOpts) => navigateDestination(destKey, subOpts),
  onMarkDone: (chId) => {
    codex.markChapterDone(chId);
    renderChapterPicker();
  },
  onOpenDetailModal: (tabKey) => openDetailModal(tabKey),
  onDetailRefresh: () => {
    if (state.detailModalOpen && state.phase === 'cabin') {
      renderDetailModal();
    }
  },
  onBossPresence: (spec) => {
    cinematic?.setBossPresence?.(spec);
  },
  getShipPos: () => castle.group.position,
  fx,
  onTelemetry: ({ installedOrgans, focusOrgan, telemetry, burstColor }) => {
    state.installedOrgans = [...(installedOrgans || [])];
    state.focusedOrgan = focusOrgan || null;
    activeTelemetry = {
      compassAngle: 0,
      kvFill: 0,
      thinkSteps: 0,
      verifierState: 'idle',
      toolState: 'idle',
      sycophancyWarn: false,
      ragActive: false,
      activeExperts: [],
      studentActive: false,
      distillBeam: false,
      ...(telemetry || {}),
    };
    castle.setInstalledOrgans?.(state.installedOrgans);
    castle.focusOrgan?.(state.focusedOrgan);
    castle.setOrganTelemetry?.(activeTelemetry);
    if (burstColor !== null && burstColor !== undefined) {
      fx.organBurst?.({ x: player.x, y: (player.y || 0) + 4.5, z: player.z }, burstColor);
    }
    updateHUD();
    if (state.phase === 'cabin') renderCabinStatusBar();
  },
  onLoadIsland1Challenge: (decoded) => {
    if (decoded.tier && TIERS.includes(decoded.tier)) setTier(decoded.tier, { silent: true });
    const actIdx = clamp(Number(decoded.actIdx) || 0, 0, CHAPTERS.length - 1);
    state.chapterIdx = actIdx;
    state.customSentence = typeof decoded.customSentence === 'string' ? decoded.customSentence.slice(0, 48) : '';
    state.customInputVisible = !!state.customSentence;
    if (i1CustomInputEl) i1CustomInputEl.value = state.customSentence;
    state.posScrambled = !!decoded.posScrambled;
    state.causalMaskOn = decoded.causalMask !== undefined ? !!decoded.causalMask : true;
    state.residualOn = decoded.residualOn !== undefined ? !!decoded.residualOn : true;
    const nextTemp = Number(decoded.temperature);
    state.temperature = Number.isFinite(nextTemp) ? clamp(nextTemp, 0.1, 1.8) : getChapter(actIdx).defaultTemp;
    const incomingSlots = Array.isArray(decoded.selectedSlots)
      ? decoded.selectedSlots.map(s => (typeof s === 'number' ? SLOT_IDS[s] : String(s))).filter(s => SLOT_IDS.includes(s))
      : [];
    navigateDestination('island-1', { skipOnboard: true, skipTokenize: true, preserveChallengeState: true, initialSlots: incomingSlots });
  },
  audio,
});

cardHandUI = createCardHandUI({
  container: document.body,
  getLang: () => state.lang,
  getTier: () => state.tier,
  getCabinAnchors,
  onCardPlay: (card, targetId) => cabin.playCard(card, targetId),
  onCommitTurn: () => cabin.commitTurn(),
  onUndoCard: () => cabin.undoCard(),
  onOpenDeckCodex: () => openDeckModal(),
  onCardInspect: () => getTaggedCurrentDlInspector(),
  onInspectClose: () => {
    if (!cardInspectStandaloneOpen) return;
    cardInspectStandaloneOpen = false;
    syncCardHandVisibility();
  },
  audio,
});
cardHandUI.setVisible(false);

function computeShadowAnchor() {
  if (state.phase === 'cabin') {
    const stg = dioramas.getDioramaStage(state.destKey);
    const cp = stg?.camPreset || {};
    shadowAnchorVec.set(
      Number.isFinite(cp.lookX) ? cp.lookX : player.x,
      Number.isFinite(cp.lookY) ? cp.lookY : 2,
      Number.isFinite(cp.lookZ) ? cp.lookZ : player.z
    );
  } else {
    shadowAnchorVec.copy(castle.group.position);
  }
  return shadowAnchorVec;
}

photoStudio = createPhotoAndTarotStudio({
  container: document.body,
  renderer,
  renderPipeline,
  getRenderFrame: () => renderPipeline.render(0, { shadowAnchor: computeShadowAnchor() }),
  setPhotoFilter: (filterId, tilt) => {
    renderPipeline.setPhotoFilter(filterId);
    renderPipeline.setTiltShift(!!tilt, 0.54);
  },
  setSceneLabelsVisible: syncSceneLabelVisibility,
  setCameraPreset: (presetIdx) => {
    if (Number.isInteger(presetIdx) && presetIdx >= 0 && presetIdx <= 2) {
      setCameraView(presetIdx);
      camSnap = true;
      updateCamera(0.016);
    }
  },
  getLang: () => state.lang,
  getGameSnapshot: () => (window.__game ? window.__game.getSnapshot() : { destKey: state.destKey, tier: state.tier }),
  onVisibilityChange: (open) => {
    hudEl.classList.toggle('tc-photo-hidden', open);
    introEl.classList.toggle('tc-photo-hidden', open);
    finaleEl.classList.toggle('tc-photo-hidden', open);
    if (open) {
      photoSavedCampaignVis = Boolean(state.campaignActive && campaignUI?.getSnapshot?.()?.visible);
      photoSavedStudioVis = Boolean(miniModelStudio?.isOpen?.());
      if (photoSavedCampaignVis) campaignUI?.setVisible?.(false);
      if (photoSavedStudioVis) document.querySelector('.tc-mms-overlay')?.classList.add('tc-photo-hidden');
    } else {
      if (photoSavedCampaignVis && state.campaignActive) campaignUI?.setVisible?.(true);
      document.querySelector('.tc-mms-overlay')?.classList.remove('tc-photo-hidden');
      photoSavedCampaignVis = false;
      photoSavedStudioVis = false;
    }
    syncOverlayVisibility();
    syncCardHandVisibility();
  },
  audio,
});

npcTutor = createNpcTutor({
  getTier: () => state.tier,
  container: document.body,
  getLang: () => state.lang,
  audio,
  initialVisible: false,
  onMoodChange: (mood) => {
    castle.setGuduTutorPose?.(mood);
  },
  onStepAction: ({ phase }) => {
    if (phase === 'start' && window.innerWidth <= 960 && state.phase === 'cabin') {
      npcTutor?.collapse?.();
    }
  },
  onHighlightTargets: (targets) => {
    applyNpcHighlightTargets(targets);
  },
});

rewards = createRewardSystem({
  container: document.body,
  hudContainer: statsEl || $('topbar'),
  getLang: () => state.lang,
  audio,
  initialVisible: false,
  onEquipCosmetic: () => {
    cardHandUI?.refreshLanguage?.();
    if (state.deckModalOpen) renderDeckModal();
  },
  onStateChange: () => {
    updateHUD();
  },
  onNextStation: ({ fromStation, nextStation }) => {
    handleRewardNextStation(fromStation, nextStation);
  },
});

miniGame3D = createMiniGame3DStage({
  THREE,
  scene,
  camera,
  domElement: renderer.domElement,
  audio,
  onStateChange: () => {
    if (state.campaignActive) {
      campaignUI?.refreshLanguage?.();
    }
  },
  onStageComplete: (receipt) => {
    const s = campaignUI?.getSnapshot?.();
    if (s?.chapterId && receipt) {
      campaignStore.recordStageClear(s.chapterId, s.stageIndex || 1, receipt);
    }
  },
});
miniGame3D.setVisible(false);

miniModelStudio = createMiniModelStudio({
  container: document.body,
  getLang: () => state.lang,
  audio,
  onMintTarot: () => {
    const spec = cabin.buildTarotPosterSpec({ destKey: state.destKey });
    photoStudio?.openTarotPosterModal?.(spec);
  },
  onReward: () => {
    rewards?.awardStageClear?.({
      stationKey: 'forge',
      actIdx: 0,
      stars: 3,
      showModal: false,
    });
    updateHUD();
  },
});

campaignUI = createCampaignUI({
  container: document.body,
  store: campaignStore,
  miniGame3D,
  dialogueBank: {
    CHARACTER_PROFILES,
    CHAPTER_DIALOGUES,
    getCharacterProfile,
    getChapterDialogue,
  },
  audio,
  population: worldPopulation,
  miniModelStudio,
  getLang: () => state.lang,
  getTier: () => state.tier,
  onNavigateDest: (destKey) => {
    navigateDestination(destKey, { skipOnboard: true, skipTokenize: true, fromCampaign: true });
  },
  onCampaignReward: (payload = {}) => {
    if (payload.organId && !state.installedOrgans.includes(payload.organId)) {
      state.installedOrgans.push(payload.organId);
      castle.setInstalledOrgans?.(state.installedOrgans);
      castle.focusOrgan?.(payload.organId);
    }
    const anchorPos = castle.group ? castle.group.position : { x: player.x, y: 4.5, z: player.z };
    fx.organBurst?.({ x: anchorPos.x, y: (anchorPos.y || 0) + 4.5, z: anchorPos.z }, 0xffcf6a);
    fx.shockwave?.(anchorPos, 0xffcf6a);
    rewards?.awardStageClear?.({
      stationKey: payload.chapterId || state.destKey,
      actIdx: 0,
      stars: payload.settlement?.stars || 3,
      showModal: false,
    });
    renderSentence();
    updateHUD();
  },
});
campaignUI.setVisible(false);
miniGame3D.setVisible(false);

// ---------- 84 秒 11 镜实时 3D 电影级开场大片 (cinematic.js) ----------
let cinemaReturnMode = 'intro';
cinematic = createCinematic({
  scene,
  camera,
  world,
  castle,
  fx: cinemaFx,
  audio,
  getLang: () => state.lang,
  onFinish: ({ skipped } = {}) => {
    if (cinemaReturnMode === 'resume' && state.started && state.phase !== 'intro') {
      const isIsland1 = state.destKey === 'island-1';
      syncDioramaStageForDest(state.destKey);
      world.setIsland1PropsVisible?.(isIsland1);
      world.setGroundRealmVisible?.(isIsland1);
      if (state.skyMood !== 'auto') setSkyMood(state.skyMood, { silent: true });
      if (state.phase === 'finale') {
        finaleEl.classList.remove('hidden');
      } else {
        hudEl.classList.remove('hidden');
      }
      syncAudioMood(state.destKey);
      if (state.campaignActive) {
        campaignUI?.setVisible?.(true);
      }
      syncOverlayVisibility();
      syncMobileJoystickVisibility();
      syncCardHandVisibility();
    } else {
      resetToIntro({ smoothFromCinema: !skipped });
    }
  },
});

function startOpeningCinema({ autoplay = true, userGesture = false, returnMode = null } = {}) {
  cinemaReturnMode = returnMode || (state.started && state.phase !== 'intro' ? 'resume' : 'intro');
  if (photoStudio?.isPhotoMode?.()) photoStudio.exitPhotoMode();
  campaignUI?.setVisible?.(false);
  miniGame3D?.setVisible?.(false);
  miniModelStudio?.close?.();
  audio.stopVoice?.();
  rewards?.closeVictoryChest?.();
  rewards?.closeBadgeWall?.();
  clearNpcHighlights();
  closeVoyageMap({ silent: true });
  closeDetailModal({ silent: true });
  closeDeckModal({ silent: true });
  if (state.drawerOpen) toggleMobileDrawer(false);
  if (state.helpOpen) setHelpOpen(false);
  if (state.codexOpen) codex.close();
  if (state.onboardOpen) onboarding.close({ completed: false, markSeen: true, silent: true });
  pedagogy.dismissTokenize(true);
  pedagogy.hideLesson();
  keys.clear();
  clearFlyInputs();
  resetJoystick();
  auto.active = false;

  dioramas.setActiveDiorama(null);
  world.setIsland1PropsVisible?.(true);
  world.setGroundRealmVisible?.(true);
  castle.setLabelsVisible?.(false);
  world.setSurfaceCollider?.(null);

  introEl.classList.add('hidden');
  hudEl.classList.add('hidden');
  finaleEl.classList.add('hidden');
  syncMobileJoystickVisibility();

  markCinemaSeenSession();
  if (cinemaReturnMode !== 'resume') {
    cinematic?.setBossPresence?.(null);
  }
  if (userGesture && !state.muted) {
    audio.init?.();
    audio.setMuted?.(false);
  }
  cinematic?.start?.({ autoplay });
  syncOverlayVisibility();
  syncCardHandVisibility();
}

// 电影播放期间玩家任意点击或按键即刻解锁电影配乐
window.addEventListener('pointerdown', () => {
  if (cinematic?.isActive?.() && !state.muted) {
    audio.init?.();
    audio.setMuted?.(false);
  }
}, { capture: true });

function maybeOpenLesson(stationIdx) {
  if (npcTutor) return;
  if (isPaused() || state.phase === 'cabin' || cinematic?.isActive?.()) return;
  if (state.phase === 'flying' && (window.innerWidth <= 760 || window.innerHeight <= 640)) return;
  pedagogy.openLesson(stationIdx);
}

// ---------- 三档分级切换 (t1 / t2 / t3) ----------
function setTier(nextTier, opts = {}) {
  const valid = TIERS.includes(nextTier) ? nextTier : 't2';
  state.tier = valid;
  state.proMode = valid === 't3';
  state.i1DlManualOpen = null;
  state.finaleDlManualOpen = null;
  saveTier(valid);
  syncTierUI();
  syncProModeUI();
  cardHandUI?.refreshLanguage();
  if (state.deckModalOpen) renderDeckModal();
  if (state.phase !== 'cabin') {
    recomputeIsland1({ skipUI: false });
    if (state.phase === 'finale') renderFinaleStatic();
  } else {
    cabin.refresh();
    renderCabinStatusBar();
  }
  pedagogy.refreshLanguage();
  codex.refreshLanguage();
  if (state.detailModalOpen) renderDetailModal();
  if (!opts.silent) audio.ui();
}

function cycleTier() {
  const idx = TIERS.indexOf(state.tier);
  const next = TIERS[(idx + 1) % TIERS.length];
  setTier(next);
}

function syncTierUI() {
  const V = pack().v4;
  const info = V.tiers[state.tier] || V.tiers.t2;
  if (tierBtn) {
    tierBtn.dataset.tier = state.tier;
    tierBtn.textContent = info.pill;
  }
  if (tierPickerEl) {
    tierPickerEl.innerHTML = '';
    TIERS.forEach(tk => {
      const ti = V.tiers[tk];
      const pill = document.createElement('button');
      pill.type = 'button';
      pill.className = 'tc-tier-pill tc-chip' + (state.tier === tk ? ' active' : '');
      pill.dataset.tier = tk;
      pill.setAttribute('role', 'radio');
      pill.setAttribute('aria-checked', String(state.tier === tk));
      pill.title = ti.age + ' · ' + ti.desc;
      pill.textContent = ti.shortLabel || ti.pill;
      pill.addEventListener('click', (e) => {
        e.currentTarget.blur();
        setTier(tk);
      });
      tierPickerEl.appendChild(pill);
    });
  }
}

function renderIsland1CaseHook() {
  const p = pack();
  const actIdx = clamp(Math.floor(Number(state.chapterIdx) || 0), 0, 2);
  const baseHook = p?.v4?.caseHooks?.['island-1'];
  const entry = baseHook?.chapters?.[actIdx] || p?.v4?.caseHooks?.['island-1-' + actIdx] || baseHook;
  if (!entry) return;
  const observed = state.selectedSlots.length > 0 || state.builtLayers > 0;
  const clean = (v) => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ') : '');
  const scene = clean(entry.scene) || clean(entry.text);
  const action = clean(entry.action);
  const why = clean(entry.why) || clean(entry.mechanism);
  const term = clean(entry.term);
  const targets = [$('wishHook')];
  if (state.destKey === 'island-1' && state.phase !== 'cabin' && $('cabinHook')) {
    targets.push($('cabinHook'));
  }
  for (const el of targets) {
    if (!el) continue;
    el.replaceChildren();
    const add = (tag, txt) => {
      if (!txt) return;
      const node = document.createElement(tag);
      node.textContent = txt;
      el.appendChild(node);
    };
    add('strong', scene);
    add('span', action);
    if (observed) {
      add('p', why);
      add('b', term);
    }
    el.dataset.chapterIdx = String(actIdx);
    el.title = [scene, action].filter(Boolean).join(' ');
  }
}

// ---------- 第 1 岛极简一级面板控件渲染 ----------
function renderIsland1Controls() {
  const lang = state.lang;
  const V = pack().v4;
  const I1 = V.island1;
  const M = V.modals.triggers;
  const causal = state.causal;
  renderIsland1CaseHook();

  if (i1ActRowEl) {
    i1ActRowEl.innerHTML = '';
    const shortActs = I1.actShortNames || I1.actNames;
    shortActs.forEach((lbl, idx) => {
      const active = !state.customSentence && state.chapterIdx === idx;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tc-chip' + (active ? ' active' : '');
      btn.style.padding = '3px 8px';
      btn.textContent = lbl;
      btn.title = I1.actNames[idx] || lbl;
      btn.addEventListener('click', (e) => {
        e.currentTarget.blur();
        state.customSentence = '';
        state.customInputVisible = false;
        selectChapter(idx, { autoStart: state.phase !== 'intro' });
        toggleWishCard(true);
      });
      i1ActRowEl.appendChild(btn);
    });
  }

  const weights = (causal && causal.normalizedWeights) || {};
  if (i1TokenChipsEl) {
    i1TokenChipsEl.innerHTML = '';
    SLOT_IDS.forEach((slotId, idx) => {
      const empty = isSlotEmpty(slotId);
      const selected = state.selectedSlots.includes(slotId);
      const w = weights[slotId] || 0;
      const ch = curSlotChar(slotId);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.disabled = empty;
      btn.dataset.slotId = slotId;
      btn.className = 'tc-chip' + (selected ? ' active' : '');
      const numTag = state.posScrambled ? '?' : String(idx + 1);
      const pctSuffix = (state.tier !== 't1' && selected) ? (' ' + Math.round(w * 100) + '%') : '';
      btn.textContent = '#' + numTag + ' ' + ch + pctSuffix;
      btn.addEventListener('click', (e) => {
        e.currentTarget.blur();
        toggleSlotClue(slotId);
      });
      i1TokenChipsEl.appendChild(btn);
    });
  }

  const topId = (causal && causal.topRingId) || 'spark';
  const topRing = (state.causalRings || []).find(r => r.id === topId) || (state.causalRings && state.causalRings[2]) || { char: '?', pct: '0%' };

  const compactLine = I1.compactStatus(
    causal ? causal.stars : 0,
    topRing.char,
    topRing.pct,
    !!(causal && causal.isTargetTop),
    state.tier
  );
  renderStarMeterEl(i1StarMeterEl, {
    compactLine,
    tier: state.tier,
    lang,
  });

  if (quickFlyBtn) setBtnIconLabel(quickFlyBtn, 'bolt', I1.quickFlyBtn);
  if (openIsland1LabBtn) setBtnIconLabel(openIsland1LabBtn, 'book', M.i1Lab);
  if (openIsland1DeckBtn) setBtnIconLabel(openIsland1DeckBtn, 'cards', V.cabin.v6.deckBtn(cardStore.list().length, CARDS_CATALOG.length));
  if (openIsland1CodeBtn) {
    setBtnIconLabel(openIsland1CodeBtn, 'matrix', M.code);
    openIsland1CodeBtn.classList.toggle('hidden', state.tier !== 't3');
  }
}

function toggleSlotClue(slotId) {
  if (state.phase !== 'ground' || !SLOT_IDS.includes(slotId) || isSlotEmpty(slotId)) return;
  const idx = state.selectedSlots.indexOf(slotId);
  const tk = TOKEN_BY_ID[slotId];
  const anchor = world.tokenAnchor(slotId, tmpV);
  if (idx >= 0) {
    state.selectedSlots.splice(idx, 1);
    state.eaten.delete(slotId);
    world.restoreTokens();
    state.eaten.forEach(id => world.eatToken(id));
    recomputeIsland1();
    if (state.selectedSlots.length === 0) castle.setGuduMood?.('idle');
    else if (state.causal && state.causal.isTargetTop) castle.setGuduMood?.('happy');
    if (typeof audio.clueToggle === 'function') audio.clueToggle(false, 0);
    else audio.ui();
    fx.burst({ x: anchor.x, y: 3.6, z: anchor.z }, [tk.accent, 0xffffff], 10, { speed: 2.8, up: 1.6, life: 0.55, size: 0.42 });
  } else {
    state.selectedSlots.push(slotId);
    state.eaten.add(slotId);
    world.eatToken(slotId);
    recomputeIsland1();
    const w = (state.causal && state.causal.normalizedWeights && state.causal.normalizedWeights[slotId]) || 0.25;
    const ch = curChapter();
    const isTrap = Array.isArray(ch.fruitTrapIds) && ch.fruitTrapIds.includes(slotId);
    if (isTrap || w < 0.08) {
      castle.setGuduMood?.('hiccup');
      audio.guduHiccup?.();
    } else if (state.causal && state.causal.isTargetTop) {
      castle.setGuduMood?.('happy');
      audio.guduHappy?.();
    } else {
      castle.setGuduMood?.('curious');
    }
    if (typeof audio.clueToggle === 'function') audio.clueToggle(true, w);
    else audio.munch(tk.num - 1);
    fx.burst({ x: anchor.x, y: 4.2, z: anchor.z }, [tk.accent, tk.color, 0xffffff], 22, { speed: 4.6, up: 2.5, life: 0.85, size: 0.58 });
    notifyNpcForIsland1SlotPick(slotId);
  }
  updateActionUIForce();
  syncGuideTarget(true);
  if (state.detailModalOpen) renderDetailModal();
}

function applyCustomSentence(rawText) {
  const clean = String(rawText || '').trim().slice(0, 48);
  state.customSentence = clean;
  state.selectedSlots = [];
  state.eaten.clear();
  world.restoreTokens();
  recomputeIsland1();
  if (clean) {
    const pieces = tokenizeText(clean).slice(-6).map((p, i) => ({
      num: i + 1,
      text: p.text,
      id: p.id,
    }));
    pedagogy.openTokenizeCard(curChapter(), { rawText: clean, pieces });
  }
  audio.chime();
}

// ---------- 文本与双语格式化辅助 ----------
function bowlWordList(ids) {
  return joinList(state.lang, ids.map(id => formatQuote(state.lang, curSlotChar(id))));
}

function bowlSummary() {
  const weights = (state.causal && state.causal.normalizedWeights) || {};
  return state.selectedSlots.map(id => formatQuote(state.lang, curSlotChar(id)) + ' ' + pctText(weights[id] || 0)).join(' + ');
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
  if (d.tokenId) args.ch = curSlotChar(d.tokenId);
  if (d.ringId) {
    args.ch = d.ringWord || curRingChar(d.ringId);
    const pcts = curPercents();
    args.pct = d.pctStr || ((pcts[d.ringId] ?? 0) + '%');
  }
  if (d.weight !== undefined) args.pct = pctText(d.weight);
  if (d.missingIds) {
    args.names = bowlWordList(d.missingIds);
  }
  if (d.summaryLayerIdx !== undefined) args.summary = bowlSummary();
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
  coachEl.style.display = (msg && state.phase !== 'cabin') ? '' : 'none';
  lastNearText = null;
}

function refreshCoach() {
  if (state.phase === 'cabin') {
    coachEl.style.display = 'none';
    return;
  }
  const msg = renderCoachFromSpec(state.coachSpec);
  coachEl.textContent = msg;
  coachEl.style.display = msg ? '' : 'none';
}

// ---------- 顶部句子条 / 船体器官状态条 ----------
const chipRefs = {};
let nextChip = null, periodEl = null;

function renderCabinStatusBar() {
  if (!sentenceBarEl) return;
  const V = pack().v4;
  const destMeta = V.destinations.find(d => d.key === state.destKey) || V.destinations[1];
  const organTotal = 1 + (state.installedOrgans ? state.installedOrgans.length : 0);
  const pill = document.createElement('span');
  pill.className = 'chip done tc-ship-status-pill';
  const caption = document.createElement('span');
  caption.className = 'tc-ship-status-text';
  caption.textContent = V.cabin.shipStatusBar(organTotal, destMeta.shortTitle);
  pill.title = caption.textContent;
  pill.appendChild(caption);
  sentenceBarEl.removeAttribute('aria-label');
  sentenceBarEl.replaceChildren(pill);
  Object.keys(chipRefs).forEach(k => delete chipRefs[k]);
  nextChip = periodEl = null;
}

function renderSentence() {
  if (state.campaignActive || state.phase === 'cabin') {
    renderCabinStatusBar();
    return;
  }
  const p = pack();
  const ch = curChapter();
  const cp = curChapterPack();
  sentenceBarEl.setAttribute('aria-label', cp.sentenceAria);
  sentenceBarEl.innerHTML = '';
  Object.keys(chipRefs).forEach(k => delete chipRefs[k]);

  SLOT_IDS.forEach((id) => {
    if (isSlotEmpty(id)) return;
    const t = TOKEN_BY_ID[id];
    const chip = document.createElement('span');
    chip.className = 'chip' + (state.selectedSlots.includes(id) ? ' focus' : '');
    chip.dataset.id = id;
    const tid = (state.dynamicTokens && state.dynamicTokens[id] && state.dynamicTokens[id].tokenId) || (ch.tokenIds && ch.tokenIds[id]);
    if (tid) chip.title = tid;
    const num = document.createElement('span');
    num.className = 'chip-num';
    num.textContent = state.posScrambled ? '?' : String(t.num);
    const charEl = document.createElement('span');
    charEl.className = 'chip-char';
    charEl.textContent = curSlotChar(id);
    chip.appendChild(num);
    chip.appendChild(charEl);
    if (state.proMode && tid) {
      const idBadge = document.createElement('span');
      idBadge.className = 'chip-tid';
      idBadge.textContent = tid;
      chip.appendChild(idBadge);
    }
    chip.style.cursor = state.phase === 'ground' ? 'pointer' : '';
    chip.addEventListener('click', () => {
      if (state.phase === 'ground') toggleSlotClue(id);
    });
    sentenceBarEl.appendChild(chip);
    chipRefs[id] = chip;

    if (!state.customSentence && ch.commaAfter === id) {
      const c = document.createElement('span');
      c.className = 'comma';
      c.textContent = p.comma;
      sentenceBarEl.appendChild(c);
    }
  });

  const finalWord = state.lastSampled ? state.lastSampled.word : cp.starToken;
  nextChip = document.createElement('span');
  nextChip.className = state.sentenceCompleted ? 'chip next done' : 'chip next';
  nextChip.id = 'nextChip';
  const nn = document.createElement('span');
  nn.className = 'chip-num';
  nn.textContent = state.sentenceCompleted ? '7' : '?';
  const nc = document.createElement('span');
  nc.className = 'chip-char';
  nc.textContent = state.sentenceCompleted ? finalWord : p.qMark;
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
    chip.classList.toggle('focus', state.selectedSlots.includes(id) || ids.includes(id));
  });
}

function completeSentence(sampledWord = '') {
  state.sentenceCompleted = true;
  if (!nextChip) return;
  const p = pack();
  const cp = curChapterPack();
  nextChip.classList.remove('next');
  nextChip.classList.add('done');
  nextChip.querySelector('.chip-num').textContent = '7';
  nextChip.querySelector('.chip-char').textContent = sampledWord || cp.starToken;
  if (periodEl) {
    periodEl.textContent = p.period;
    periodEl.classList.remove('hidden');
  }
}

// ---------- 顶栏航线徽章、图鉴与封面 8 航线网格 ----------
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
  if (voyageCodexBtn) {
    voyageCodexBtn.textContent = pack().intro.codexBtn + ' (' + n + '/8)';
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
  if (!chapterBadgeBtn) return;
  const V = pack().v4;
  const badgeTxt = state.destKey === 'island-1'
    ? curChapterPack().badge
    : ((V.destinations.find(item => item.key === state.destKey) || V.destinations[0]).badge);
  setBtnIconLabel(chapterBadgeBtn, 'map', badgeTxt);
  chapterBadgeBtn.setAttribute('aria-label', pack().hud.chapterBtnAria);
}

function renderChapterPicker() {
  if (!chapterPickerEl) return;
  const p = pack();
  const V = p.v4;
  const doneList = codex.getCompletedChapters();
  chapterPickerEl.innerHTML = '';

  V.destinations.forEach((dest) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    const isActive = state.destKey === dest.key;
    const doneId = dest.key.startsWith('island-') ? ('ch' + dest.key.slice(7)) : dest.key;
    const isDone = doneList.includes(doneId);
    btn.className = 'ch-opt' + (isActive ? ' active' : '') + (isDone ? ' done' : '');
    btn.dataset.dest = dest.key;

    const num = document.createElement('span');
    num.className = 'ch-num';
    num.textContent = isDone ? (dest.num + ' · ' + p.intro.doneBadge) : dest.num;
    const title = document.createElement('span');
    title.className = 'ch-title';
    title.textContent = dest.shortTitle;
    const sub = document.createElement('span');
    sub.className = 'ch-sub';
    sub.textContent = dest.subtitle;

    btn.appendChild(num);
    btn.appendChild(title);
    btn.appendChild(sub);

    btn.addEventListener('click', (e) => {
      e.currentTarget.blur();
      state.destKey = dest.key;
      renderChapterPicker();
      syncChapterBadgeUI();
      closeVoyageMap({ silent: true });
      navigateDestination(dest.key);
    });
    chapterPickerEl.appendChild(btn);
  });
}

// ---------- 炉温旋钮与 3D 联动 ----------
function syncRingProbs() {
  const updates = Array.isArray(state.causalRings) && state.causalRings.length
    ? state.causalRings
    : buildRingUpdates(state.lang, state.chapterIdx, curProbs(), state.proMode);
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
  recomputeIsland1({ skipUI: state.phase === 'cabin' });
  castle.setTemperatureMood?.(next);
  if (state.phase === 'flying') {
    updateWishUI();
    if (prevHot && next <= 1.1 && flight.stage === 'cruise') {
      showCoachKey('cruiseCooled', { temp: next.toFixed(1) });
    }
  }
  if (!opts.silent && (state.phase === 'flying' || state.chapterIdx === 2)) {
    if (next >= 1.35 && !prevHot) {
      npcTutor?.react?.('tempHot', { temp: next.toFixed(1) });
    } else if (prevHot && next <= 0.95) {
      npcTutor?.react?.('tempCool', { temp: next.toFixed(1) });
    }
  }
  if (!opts.silent) audio.dialTick?.(next);
}

// ---------- 因果遮罩、门牌号与残差开关 ----------
function syncCausalMask() {
  const cp = curChapterPack();
  const active = state.causalMaskOn && state.phase === 'ground';
  world.setCausalMaskActive?.(active, cp.causalMaskLabel);
}

function togglePosScramble(forceVal) {
  const next = typeof forceVal === 'boolean' ? forceVal : !state.posScrambled;
  state.posScrambled = next;
  world.setPosNumbersScrambled?.(next);
  recomputeIsland1();
  audio.ui();
  if (next) {
    showCoachKey('posScrambledOn');
    maybeOpenLesson(2);
  } else {
    showCoachKey('posScrambledOff');
  }
}

function toggleCausalMask(forceVal) {
  state.causalMaskOn = typeof forceVal === 'boolean' ? forceVal : !state.causalMaskOn;
  syncCausalMask();
  recomputeIsland1();
  audio.ui();
  if (!state.causalMaskOn) maybeOpenLesson(4);
}

function toggleResidualBeam(forceVal) {
  state.residualOn = typeof forceVal === 'boolean' ? forceVal : !state.residualOn;
  recomputeIsland1();
  audio.ui();
  if (!state.residualOn) maybeOpenLesson(5);
}

function syncChapterVisuals() {
  if (state.phase === 'cabin') return;
  const ch = curChapter();
  if (state.skyMood === 'auto') {
    world.applyChapterTheme?.(ch.theme);
  } else {
    setSkyMood(state.skyMood, { silent: true });
  }
  recomputeIsland1({ skipUI: true });
  castle.setTemperatureMood?.(state.temperature);
  syncCausalMask();
  renderIsland1Controls();
}

function selectChapter(idx, opts = {}) {
  const nextIdx = clamp(Math.floor(Number(idx) || 0), 0, CHAPTERS.length - 1);
  state.destKey = 'island-1';
  state.chapterIdx = nextIdx;
  state.customSentence = '';
  state.temperature = curChapter().defaultTemp;
  state.posScrambled = false;
  state.causalMaskOn = true;
  state.residualOn = true;
  state.relayStep = 0;
  world.setPosNumbersScrambled?.(false);
  syncChapterBadgeUI();
  renderChapterPicker();
  renderIsland1CaseHook();
  updateTempUI();
  if (opts.autoStart || (state.phase !== 'intro' && opts.autoStart !== false)) {
    startGame(true, { skipOnboard: true, skipTokenize: nextIdx > 0 });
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
  if (state.phase !== 'cabin') {
    recomputeIsland1();
  }
  updateTempUI();
  pedagogy.refreshLanguage();
  codex.refreshLanguage();
  audio.ui();
}

// ---------- 8 航线总控路由 (Island 1 vs Islands 2-6 / Clinic / Forge) ----------
function navigateDestination(destKey, subOpts = {}) {
  const target = DESTINATIONS.find(d => d.key === destKey) || DESTINATIONS[0];
  state.destKey = target.key;
  if (!subOpts.fromCampaign) {
    exitCampaignMode();
  }
  if (cinematic?.isActive?.()) cinematic.skip?.();
  if (photoStudio?.isPhotoMode?.()) photoStudio.exitPhotoMode();
  rewards?.closeVictoryChest?.();
  rewards?.closeBadgeWall?.();
  clearNpcHighlights();
  closeVoyageMap({ silent: true });
  closeDetailModal({ silent: true });
  closeDeckModal({ silent: true });
  if (state.drawerOpen) toggleMobileDrawer(false);
  if (state.onboardOpen) onboarding.close({ completed: false, markSeen: true, silent: true });
  if (state.helpOpen) setHelpOpen(false);
  if (state.codexOpen) codex.close();

  if (target.key === 'island-1') {
    cinematic?.setBossPresence?.(null);
    cabin.close();
    state.installedOrgans = [];
    state.focusedOrgan = null;
    activeTelemetry = {};
    castle.setInstalledOrgans?.([]);
    castle.focusOrgan?.(null);
    castle.setOrganTelemetry?.({});
    castle.setGuduMood?.('idle');
    if (statsEl) statsEl.classList.remove('hidden');
    if (sparkStatEl) sparkStatEl.classList.remove('hidden');
    if (windowStatEl) windowStatEl.classList.add('hidden');
    if (wishCardEl && !subOpts.fromCampaign) wishCardEl.classList.remove('hidden');
    startGame(true, {
      skipOnboard: subOpts.skipOnboard !== undefined ? subOpts.skipOnboard : true,
      skipTokenize: subOpts.fromCampaign ? true : (subOpts.skipTokenize !== undefined ? subOpts.skipTokenize : (state.chapterIdx > 0)),
      preserveChallengeState: !!subOpts.preserveChallengeState,
      initialSlots: subOpts.initialSlots || null,
      fromCampaign: !!subOpts.fromCampaign,
    });
    return;
  }

  // 进入第 2-6 岛 / 夜班故障 Boss 战 / 5 槽词灵造物台
  audio.init();
  audio.setMuted(state.muted);
  clearTimers();
  clearBoil();
  pedagogy.dismissTokenize(true);
  pedagogy.hideLesson();
  auto.active = false;
  keys.clear();
  clearFlyInputs();
  resetJoystick();
  fx.clear();

  state.phase = 'cabin';
  state.started = true;
  introEl.classList.add('hidden');
  finaleEl.classList.add('hidden');
  hudEl.classList.remove('hidden');
  if (wishCardEl) wishCardEl.classList.add('hidden');
  if (statsEl) statsEl.classList.remove('hidden');
  if (sparkStatEl) sparkStatEl.classList.add('hidden');
  if (windowStatEl) windowStatEl.classList.add('hidden');
  if (tempPanelEl) tempPanelEl.classList.add('hidden');
  actionBtn.classList.add('hidden');
  flightHintEl.classList.add('hidden');
  touchFlightEl.classList.add('hidden');
  nearInfoEl.style.display = 'none';
  coachEl.style.display = 'none';
  clickMarker.visible = false;
  syncMobileJoystickVisibility();

  world.reset();
  world.setGuideTarget?.(null);
  world.setRingsVisible(false);
  world.setPosNumbersScrambled?.(false);
  world.setCausalMaskActive?.(false, '');
  world.setTokenClueWeights?.(null);
  world.setAttentionBeams?.(attnOrigin, []);
  const stage = syncDioramaStageForDest(target.key);
  if (state.skyMood === 'auto') {
    world.applyChapterTheme?.(target.themeId);
    world.setAurora(target.key === 'island-6' || target.key === 'forge' ? 0.45 : 0);
  } else {
    setSkyMood(state.skyMood, { silent: true });
  }

  castle.reset();
  castle.setFlightVisualMode?.(false);
  castle.setGuduMood?.('idle');
  for (let i = 0; i < 3; i++) {
    castle.addFloor(i, CHAPTERS[0].layers[i]);
    castle.setWindowLit(i, true);
    castle.setWindowLitAt(i, state.time);
  }
  castle.setWindowLit(3, true);
  castle.setWindowLitAt(3, state.time);
  castle.setHeads(3, 3);
  castle.setLabelsVisible?.(false);
  castle.furnaceLight.color.set(0xff9a42);
  state.builtLayers = 3;
  state.sparks = 3;
  state.windows = 4;

  const sp = stage?.shipPose || CABIN_SHOWCASE_POSE;
  const shipRotY = Number.isFinite(sp.yaw) ? sp.yaw : -CABIN_SHOWCASE_POSE.yaw;
  player.x = Number.isFinite(sp.x) ? sp.x : CABIN_SHOWCASE_POSE.x;
  player.y = Number.isFinite(sp.y) ? sp.y : 0;
  player.z = Number.isFinite(sp.z) ? sp.z : CABIN_SHOWCASE_POSE.z;
  player.yaw = wrapAngle(-shipRotY);
  player.speed = 0;
  player.stride = 0;
  castle.group.position.set(player.x, player.y, player.z);
  castle.group.rotation.y = shipRotY;

  camMode = 0;
  setCameraOrbit(0, 0, 1);
  camSnap = true;
  updateCamera(0.016);

  syncChapterBadgeUI();
  renderChapterPicker();
  if (subOpts.fromCampaign) {
    cabin.close();
  } else {
    cabin.openMode(target.key, subOpts);
  }
  syncAudioMood(target.key);
  updateHUD();
  renderCabinStatusBar();
  if (!subOpts.fromCampaign) {
    npcTutor?.openLesson?.(target.key, { auto: true });
    worldPopulation.populateDestination(target.key, campaignUI?.getSnapshot?.()?.chapterId || 'ch01');
  }
  syncOverlayVisibility();
  syncCardHandVisibility();

  if (target.key.startsWith('island-')) {
    const organIdx = Math.max(0, (target.island || 2) - 2);
    if (typeof audio.organInstall === 'function') audio.organInstall(organIdx);
    else audio.chime();
    fx.organBurst?.(castle.group.position, 0x7fe0cf);
    fx.shockwave?.(castle.group.position, 0x7fe0cf);
  } else if (target.key === 'forge') {
    fx.organBurst?.(castle.group.position, 0xffcf6a);
    fx.shockwave?.(castle.group.position, 0xffcf6a);
    audio.chime();
  }
}

// ---------- HUD 与核心 UI 更新 ----------
function computeUnlockedShipPartsCount() {
  const unlocked = new Set(Array.isArray(state.installedOrgans) ? state.installedOrgans : []);
  const rw = rewards?.getState?.();
  const cleared = (rw && rw.clearedStations) || {};
  if (
    state.phase === 'cabin'
    || state.sparks >= 3
    || state.windows >= 4
    || cleared['island-1-0']
    || cleared['island-1-1']
    || cleared['island-1-2']
  ) {
    unlocked.add('transformer');
  }
  if (cleared['island-2']) unlocked.add('compass');
  if (cleared['island-3']) unlocked.add('ragAirship');
  if (cleared['island-4']) unlocked.add('rlvrCoil');
  if (cleared['island-5']) unlocked.add('mcpArms');
  if (cleared['island-6']) unlocked.add('moeTower');
  return Math.min(6, unlocked.size);
}

function updateHUD() {
  sparkCountEl.textContent = state.sparks + '/3';
  const partsCount = computeUnlockedShipPartsCount();
  windowCountEl.textContent = partsCount + '/6';
  sparkStatEl.classList.toggle('filled', state.sparks >= 3);
  windowStatEl.classList.toggle('filled', partsCount >= 6);
  if (windowStatEl) windowStatEl.classList.add('hidden');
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
  if (state.causal && state.causal.normalizedWeights) {
    world.setTokenClueWeights?.(state.causal.normalizedWeights);
  }
}

function syncAttentionBeams() {
  if (!world.setAttentionBeams) return;
  if (state.phase === 'cabin') {
    world.setAttentionBeams(attnOrigin, []);
    return;
  }
  attnOrigin.set(player.x, (FLOOR_BASE_Y + castle.builtFloors * FLOOR_H + 0.85) * CASTLE_SCALE, player.z);
  if (state.phase === 'ground' && !lockedToSpark()) {
    const weights = (state.causal && state.causal.normalizedWeights) || {};
    const targets = [];
    SLOT_IDS.forEach(id => {
      if (isSlotEmpty(id)) return;
      const w = weights[id] || 0;
      const picked = state.selectedSlots.includes(id);
      if (picked || w >= 0.08) {
        targets.push({ id, weight: Math.max(0.15, w), active: picked });
      }
    });
    world.setAttentionBeams(attnOrigin, targets);
  } else {
    world.setAttentionBeams(attnOrigin, []);
  }
}

function updateWishUI() {
  if (state.phase === 'cabin') return;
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
    wishQuestionEl.textContent = state.customSentence
      ? (state.lang === 'en' ? 'Which token comes next?' : '下一枚词片该续写什么？')
      : info.question;
    wishHintEl.textContent = info.hint;
  }
  const focus = (state.phase === 'ground' && !lockedToSpark() && state.builtLayers < 3) ? layer.focus : [];
  setSentenceFocus(focus);
  updateWishMiniStatus();
}

function updateBowlUI() {
  if (state.phase === 'cabin') return;
  const H = pack().hud;
  bowlStatusEl.className = '';
  bowlListEl.className = '';
  if (state.phase === 'boiling') {
    bowlListEl.textContent = bowlSummary() || H.bowlEmptyList;
    bowlStatusEl.textContent = H.bowlBoiling;
    bowlStatusEl.className = 'warn';
    updateWishMiniStatus();
    return;
  }
  if (state.selectedSlots.length === 0) {
    bowlListEl.textContent = H.bowlEmptyList;
    if (state.phase === 'ground' && lockedToSpark()) bowlStatusEl.textContent = H.bowlEmptySpark;
    else if (state.phase === 'ground' && state.builtLayers >= 3 && state.sparks >= 3) bowlStatusEl.textContent = H.bowlEmptyFly;
    else bowlStatusEl.textContent = H.bowlEmptyDefault;
  } else {
    const weights = (state.causal && state.causal.normalizedWeights) || {};
    bowlListEl.textContent = state.selectedSlots
      .map(id => formatQuote(state.lang, curSlotChar(id)) + ' ' + pctText(weights[id] || 0))
      .join(' + ');
    if (state.causal && state.causal.isTargetTop) {
      bowlStatusEl.textContent = H.bowlReadyBoil;
      bowlStatusEl.className = 'ok';
    } else {
      const refSlots = (curChapter().minStarSlots || ['ta', 'chi']).filter(id => !isSlotEmpty(id));
      bowlStatusEl.textContent = H.bowlMissing(bowlWordList(refSlots));
      bowlStatusEl.className = 'warn';
    }
  }
  updateWishMiniStatus();
}

function updateBowlVisual() {
  if (state.selectedSlots.length === 0 || state.phase === 'boiling') {
    castle.setBowlVisual({ state: 'empty' });
    return;
  }
  const c = new THREE.Color(0, 0, 0);
  let sum = 0;
  const weights = (state.causal && state.causal.normalizedWeights) || {};
  state.selectedSlots.forEach(id => {
    const w = Math.max(0.1, weights[id] || 0.25);
    const tc = new THREE.Color(TOKEN_BY_ID[id].accent);
    c.r += tc.r * w; c.g += tc.g * w; c.b += tc.b * w;
    sum += w;
  });
  if (sum > 0) c.multiplyScalar(1 / sum);
  const isTop = !!(state.causal && state.causal.isTargetTop);
  castle.setBowlVisual({ state: isTop ? 'complete' : 'partial', color: c.getHex() });
}

function clearFlyInputs() {
  flyTouch.left = false; flyTouch.right = false; flyTouch.up = false; flyTouch.down = false;
  if (touchFlightEl) {
    touchFlightEl.querySelectorAll('.tf-btn.active').forEach(btn => btn.classList.remove('active'));
  }
}

function setFlightUI(on) {
  const detailTriggersEl = $('i1DetailTriggers');
  if (on) {
    if (bowlBoxEl) bowlBoxEl.classList.add('hidden');
    if ($('i1TokenChipsWrap')) $('i1TokenChipsWrap').classList.add('hidden');
    if (quickFlyBtn) quickFlyBtn.classList.add('hidden');
    if (resetBtn) resetBtn.classList.add('hidden');
    if (detailTriggersEl) detailTriggersEl.classList.add('hidden');
    if (posToggleBtn) posToggleBtn.classList.add('hidden');
    if (maskToggleBtn) maskToggleBtn.classList.add('hidden');
    if (resToggleBtn) resToggleBtn.classList.add('hidden');
    actionBtn.classList.add('hidden');
    flightHintEl.classList.remove('hidden');
    touchFlightEl.classList.remove('hidden');
    if (tempPanelEl) tempPanelEl.classList.remove('hidden');
    resetJoystick();
    updateTempUI();
  } else {
    if (bowlBoxEl) bowlBoxEl.classList.add('hidden');
    if ($('i1TokenChipsWrap')) $('i1TokenChipsWrap').classList.remove('hidden');
    if (quickFlyBtn) quickFlyBtn.classList.remove('hidden');
    if (resetBtn) resetBtn.classList.remove('hidden');
    if (detailTriggersEl) detailTriggersEl.classList.remove('hidden');
    if (state.phase !== 'cabin') actionBtn.classList.remove('hidden');
    actionBtn.disabled = false;
    flightHintEl.classList.add('hidden');
    touchFlightEl.classList.add('hidden');
    if (tempPanelEl) tempPanelEl.classList.add('hidden');
    clearFlyInputs();
  }
  syncMobileJoystickVisibility();
  lastNearText = null;
  lastActionLabel = null;
}

// ---------- 终章结算与真因果翻车回放 ----------
function renderFinaleRelay() {
  if (!relayStripEl) return;
  const p = pack();
  const cp = curChapterPack();
  const F = p.finale;
  if (relayTitleEl) relayTitleEl.textContent = F.relayTitle;
  relayStripEl.innerHTML = '';

  const prefixWords = state.customSentence
    ? SLOT_IDS.filter(id => !isSlotEmpty(id)).map(id => curSlotChar(id))
    : [...cp.relayPrefix];

  prefixWords.forEach(w => {
    const sp = document.createElement('span');
    sp.className = 'relay-chip';
    sp.textContent = w;
    relayStripEl.appendChild(sp);
  });

  const sampledWord = (state.lastSampled && state.lastSampled.word) || cp.relayWinner;
  const win = document.createElement('span');
  win.className = 'relay-chip winner';
  win.textContent = sampledWord;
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
  const I1 = p.v4.island1;
  if (replayBtn) replayBtn.textContent = F.replayBtn;
  if (rewireCluesBtn) rewireCluesBtn.textContent = I1.rewireBtn;
  if (threeStarBtn) {
    const earnedStars = (state.lastSampled && state.lastSampled.isHit && state.causal) ? state.causal.stars : 0;
    threeStarBtn.textContent = I1.threeStarBtn;
    threeStarBtn.classList.toggle('hidden', earnedStars >= 3);
  }
  if (goIsland2FinaleBtn) {
    goIsland2FinaleBtn.textContent = I1.goIsland2Btn;
  }
  if (!nextChapterBtn) return;
  if (state.chapterIdx < CHAPTERS.length - 1) {
    const nextCp = getChapterPack(state.lang, state.chapterIdx + 1);
    nextChapterBtn.textContent = F.nextChapterBtn(state.chapterIdx + 2, nextCp.shortTitle);
  } else {
    nextChapterBtn.textContent = I1.goIsland2Btn;
    if (goIsland2FinaleBtn) goIsland2FinaleBtn.classList.add('hidden');
  }
  if (state.chapterIdx < CHAPTERS.length - 1 && goIsland2FinaleBtn) {
    goIsland2FinaleBtn.classList.remove('hidden');
  }
}

function renderFinaleStatic() {
  const p = pack();
  const cp = curChapterPack();
  const V = p.v4;
  const I1 = V.island1;
  const sampled = state.lastSampled;
  const isHit = sampled ? sampled.isHit : true;
  const chosenWord = sampled ? sampled.word : cp.starToken;

  finaleKickerEl.textContent = (isHit ? I1.finaleHitKicker : I1.finaleDerailKicker) + ' · ' + cp.badge;
  finaleTitleEl.textContent = isHit ? I1.finaleHitTitle : I1.finaleDerailTitle;

  const prefixText = state.customSentence
    ? SLOT_IDS.filter(id => !isSlotEmpty(id)).map(id => curSlotChar(id)).join(' ')
    : cp.relayPrefix.join(' ');
  const emStyle = isHit ? '' : ' style="color:#ff9472;text-decoration:underline wavy rgba(255,148,114,.7)"';
  finaleSentenceEl.innerHTML = prefixText + ' <em' + emStyle + '>' +
    String(chosenWord).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;') +
    '</em> ' + p.period;

  const causal = state.causal;
  const earnedStars = isHit ? (causal && causal.isTargetTop ? (causal.stars || 2) : 1) : 0;
  renderStarMeterEl(finaleStarMeterEl, {
    stars: earnedStars,
    budgetUsed: causal ? causal.budgetUsed : state.selectedSlots.length,
    budgetMax: causal ? causal.budgetMax : 6,
    savingsPct: causal ? causal.savingsPct : 0,
    extraText: sampled ? (chosenWord + ' · ' + sampled.pctStr) : '',
    tier: state.tier === 't1' ? 't2' : state.tier,
    lang: state.lang,
  });

  if (finaleCausalBoxEl) {
    const explainStr = (causal && typeof causal.causalExplain === 'string' && causal.causalExplain)
      ? causal.causalExplain
      : (causal && causal.causalExplain && causal.causalExplain.text) || '';
    const lowProbExtra = (isHit && causal && !causal.isTargetTop) ? (' ' + I1.finaleLowProbHitNote) : '';
    finaleCausalBoxEl.textContent = (explainStr + lowProbExtra).trim();
    finaleCausalBoxEl.style.borderColor = isHit ? 'rgba(127,224,207,.48)' : 'rgba(255,138,106,.58)';
    finaleCausalBoxEl.classList.toggle('hidden', !finaleCausalBoxEl.textContent);
  }

  if (finaleWhyBtn) setBtnIconLabel(finaleWhyBtn, 'book', V.modals.triggers.why);
  if (finaleCodeBtn) {
    setBtnIconLabel(finaleCodeBtn, 'matrix', V.modals.triggers.code);
    finaleCodeBtn.classList.toggle('hidden', state.tier === 't1');
  }

  renderDlDrawerEl(finaleDlDrawerEl, finaleDlToggleRowEl, finaleDlToggleBtn, {
    dlInspector: causal && causal.dlInspector,
    extraMetrics: causal ? [
      { k: V.dl.norm, v: typeof causal.residualNorm === 'number' ? causal.residualNorm.toFixed(3) : causal.residualNorm },
    ] : [],
    tier: state.tier,
    manualOpen: state.finaleDlManualOpen,
    lang: state.lang,
  });

  if (relayBannerEl) relayBannerEl.classList.toggle('hidden', !isHit);
  if (finaleLeadEl) finaleLeadEl.innerHTML = cp.finaleLeadHtml;
  if (finaleNoteEl) finaleNoteEl.textContent = p.finale.note;
  renderFinaleRelay();
  renderFinaleActions();
}

// ---------- 帮助弹窗 ----------
function updateHelpLiveHint() {
  if (!helpLiveHintEl) return;
  const topId = (state.causal && state.causal.topRingId) || 'spark';
  const topRing = (state.causalRings || []).find(r => r.id === topId) || { char: curRingChar('spark'), pct: '62%' };
  helpLiveHintEl.textContent = buildHelpLiveHint(state.lang, {
    chapterIdx: state.chapterIdx,
    phase: state.phase,
    flightStage: flight.stage,
    tokenizeOpen: pedagogy.isTokenizeOpen(),
    builtLayers: state.builtLayers,
    sparks: state.sparks,
    burnt: false,
    sparkPending: state.sparkPending,
    sparkActive: world.sparkState.active,
    readyToFly: isReadyToFly(),
    bowlReady: state.selectedSlots.length > 0 && !!(state.causal && state.causal.isTargetTop),
    missingNames: '',
    temperature: state.temperature,
    topRingChar: topRing.char,
    winnerPct: topRing.pct,
  });
}

function renderHelpStatic() {
  const p = pack();
  const H = p.help;
  helpKickerEl.textContent = H.kicker;
  helpTitleEl.textContent = H.title;
  if (helpCinemaBtn) setBtnIconLabel(helpCinemaBtn, 'film', H.cinemaBtn || p.intro.cinemaBtn);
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
    toggleQuickNav(false);
    if (state.deckModalOpen) closeDeckModal({ silent: true });
    if (state.drawerOpen) toggleMobileDrawer(false);
    if (state.codexOpen) codex.close();
    updateHelpLiveHint();
  }
  syncMobileJoystickVisibility();
  syncCardHandVisibility();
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
  if (bowlTitleEl) bowlTitleEl.textContent = p.hud.bowlTitle;
  if (resetBtn) {
    resetBtn.textContent = '↺';
    resetBtn.title = p.hud.resetBtn;
    resetBtn.setAttribute('aria-label', p.hud.resetBtn);
  }
  flightHintEl.textContent = p.hud.flightHint;
  setMuteLabel();
  syncMoodUI();
  if (photoBtn) {
    setBtnIconLabel(photoBtn, 'camera', p.hud.photoBtn || 'Photo (P)');
    if (p.hud.photoAria) photoBtn.setAttribute('aria-label', p.hud.photoAria);
  }
  syncTierUI();
  syncChapterBadgeUI();
  syncCodexBadgesUI();
  syncProModeUI();
  updateTempUI();
  if (campaignAtlasBtn) {
    campaignAtlasBtn.textContent = state.lang === 'en' ? '12 Chapters' : '12章航线';
    campaignAtlasBtn.setAttribute('aria-label', state.lang === 'en' ? 'Open 12-Chapter LLM Campaign' : '打开12章大模型全航线');
  }
  if (miniStudioBtn) {
    miniStudioBtn.textContent = state.lang === 'en' ? 'Model Toy' : '模型工坊';
    miniStudioBtn.setAttribute('aria-label', state.lang === 'en' ? 'Open Personal Mini-Model Studio' : '打开专属迷你大模型工坊');
  }
  if (introStudioBtn) {
    introStudioBtn.textContent = state.lang === 'en' ? 'Model Toy' : '模型工坊';
  }

  introKickerEl.textContent = p.intro.kicker;
  introT1El.textContent = p.intro.t1;
  introT2El.textContent = p.intro.t2;
  introTaglineEl.innerHTML = p.intro.taglineHtml;
  renderChapterPicker();
  if (introHowtoEl) {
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
  }
  if (introStorylineEl) introStorylineEl.textContent = p.intro.storyline;
  setBtnIconLabel(startBtn, 'play', p.intro.startBtn);
  if (introCinemaBtn) setBtnIconLabel(introCinemaBtn, 'film', p.intro.cinemaBtn);
  if (introMapBtn) {
    const mapTxt = typeof p.intro.mapBtn === 'function' ? p.intro.mapBtn(DESTINATIONS.length) : p.intro.mapBtn;
    setBtnIconLabel(introMapBtn, 'map', mapTxt);
  }
  if (introTourBtn) introTourBtn.textContent = p.intro.tourBtn;
  if (introPhotoBtn && p.intro.photoBtn) setBtnIconLabel(introPhotoBtn, 'camera', p.intro.photoBtn);
  if (introTarotBtn && p.intro.tarotBtn) introTarotBtn.textContent = p.intro.tarotBtn;
  if (finalePhotoBtn && p.finale.photoBtn) setBtnIconLabel(finalePhotoBtn, 'camera', p.finale.photoBtn);
  if (finaleTarotBtn && p.finale.tarotBtn) finaleTarotBtn.textContent = p.finale.tarotBtn;
  if (introLangBtn) introLangBtn.textContent = p.intro.langBtn;
  if (introFootnoteEl) introFootnoteEl.textContent = p.intro.footnote;

  recomputeIsland1({ skipUI: state.phase === 'cabin' });
  renderFinaleStatic();
  renderHelpStatic();
  onboarding.refreshLanguage();
  pedagogy.refreshLanguage();
  codex.refreshLanguage();
  cabin.refresh();
  cardHandUI?.refreshLanguage?.();
  photoStudio?.refreshLanguage?.();
  cinematic?.refreshLanguage?.();
  npcTutor?.refreshLanguage?.();
  rewards?.refreshLanguage?.();
  campaignUI?.refreshLanguage?.();
  miniModelStudio?.refreshLanguage?.();
  if (state.voyageMapOpen) renderVoyageModal();
  if (state.detailModalOpen) renderDetailModal();
  if (state.deckModalOpen) renderDeckModal();

  renderSentence();
  updateHUD();
  updateWishUI();
  updateBowlUI();
  if (state.phase === 'boiling') {
    actionBtn.textContent = p.action.boiling;
    lastActionLabel = p.action.boiling;
  } else if (state.phase === 'ground') {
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

// ---------- 第 1 岛导航信息与零拦截操作按钮 ----------
function computeNear() {
  if (state.phase !== 'ground') return { type: null };
  if (lockedToSpark()) return { type: 'spark' };
  if (isReadyToFly()) return { type: 'fly' };
  let best = null, bd = 1e9;
  for (const t of TOKENS) {
    if (state.eaten.has(t.id) || isSlotEmpty(t.id)) continue;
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
  const igniteLabel = A.boil || (state.lang === 'en' ? 'Ignite & Guess (Space)' : '点火猜词（空格）');
  const near = computeNear();
  let text = '', label = igniteLabel;
  const weights = (state.causal && state.causal.normalizedWeights) || {};
  const readyToIgnite = state.selectedSlots.length > 0 && Boolean(state.causal && state.causal.isTargetTop);

  if (near.type === 'spark') {
    text = (state.sparkPending && !world.sparkState.active) ? N.sparkPending : N.sparkLanded;
    label = igniteLabel;
  } else if (near.type === 'fly') {
    text = N.flyReady;
    label = igniteLabel;
  } else if (near.type === 'token') {
    const tk = near.token;
    const w = weights[tk.id] || 0;
    const ch = curSlotChar(tk.id);
    const sign = curSlotSign(tk.id);
    if (w >= 0.08) {
      const pips = '✦'.repeat(pipsFor(w)) + '·'.repeat(3 - pipsFor(w));
      text = N.tokenGood(ch, sign, pips, pctText(w));
    } else {
      text = N.tokenBad(ch, sign);
    }
    label = readyToIgnite ? igniteLabel : A.eatToken(ch);
  } else if (near.type === 'boiler') {
    if (state.selectedSlots.length === 0) text = N.boilerEmpty;
    else if (state.causal && state.causal.isTargetTop) text = N.boilerReady;
    else {
      const ref = (curChapter().minStarSlots || ['ta', 'chi']).filter(id => !isSlotEmpty(id));
      text = N.boilerMissing(bowlWordList(ref));
    }
    label = igniteLabel;
  } else if (state.selectedSlots.length) {
    text = (state.causal && state.causal.isTargetTop)
      ? N.openReady
      : N.openMissing(bowlWordList((curChapter().minStarSlots || ['ta', 'chi']).filter(id => !isSlotEmpty(id))));
    label = igniteLabel;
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

function setMuteLabel() {
  const en = state.lang === 'en';
  muteBtn.textContent = en
    ? (state.muted ? 'Music: OFF' : 'Music: ON')
    : (state.muted ? '音乐:关' : '音乐:开');
  muteBtn.classList.toggle('off', state.muted);
  muteBtn.setAttribute('aria-pressed', String(!state.muted));
}
function toggleMute() {
  state.muted = !state.muted;
  audio.setMuted(state.muted);
  setMuteLabel();
  audio.ui();
}

// ---------- 收集词片 / 清空线索 / 零拦截进炉提炼 / 一键升空 ----------
function doAction() {
  if (isPaused()) return;
  if (pedagogy.isTokenizeOpen()) {
    pedagogy.dismissTokenize(false);
    return;
  }
  if (state.phase !== 'ground') return;
  const near = computeNear();
  const readyToIgnite = state.selectedSlots.length > 0 && Boolean(state.causal && state.causal.isTargetTop);
  if (near.type === 'fly') { startTakeoff(); return; }
  if (near.type === 'token' && !readyToIgnite) { tryEat(near.token.id); return; }
  if (near.type === 'boiler') { tryBoil(); return; }
  if (near.type === 'spark') {
    if (state.selectedSlots.length > 0) {
      quickRefineAndFly();
      return;
    }
    audio.ui();
    if (state.sparkPending && !world.sparkState.active) showCoachKey('sparkPending');
    else showCoachKey('sparkLanded');
    return;
  }
  if (state.selectedSlots.length > 0) {
    quickRefineAndFly();
    return;
  }
  if (state.sparks < 3) {
    showCoachKey('nudgeFirst', { keyStart: true });
    audio.ui();
  } else {
    startTakeoff();
  }
}

function tryEat(id) {
  if (state.phase !== 'ground' || lockedToSpark() || isReadyToFly()) return;
  if (state.eaten.has(id) || isSlotEmpty(id)) return;
  const tk = TOKEN_BY_ID[id];
  state.eaten.add(id);
  if (!state.selectedSlots.includes(id)) {
    state.selectedSlots.push(id);
  }
  world.eatToken(id);
  const anchor = world.tokenAnchor(id, tmpV);
  fx.burst({ x: anchor.x, y: 4.2, z: anchor.z }, [tk.accent, tk.color, 0xffffff], 24, { speed: 4.8, up: 2.6, life: 0.9, size: 0.62 });

  recomputeIsland1();
  syncGuideTarget(true);

  const weights = (state.causal && state.causal.normalizedWeights) || {};
  if (typeof audio.clueToggle === 'function') audio.clueToggle(true, weights[id] || 0.25);
  else audio.munch(tk.num - 1);
  notifyNpcForIsland1SlotPick(id);
  const ch = curChapter();
  if (Array.isArray(ch.fruitTrapIds) && ch.fruitTrapIds.includes(id)) {
    castle.setGuduMood?.('hiccup');
    audio.guduHiccup?.();
    showCoachKey('burntCustom', { diag: { wrongId: id, layerIdx: Math.min(state.builtLayers, 2), eatenSnapshot: [...state.selectedSlots] } });
  } else if (state.causal && state.causal.isTargetTop) {
    castle.setGuduMood?.('happy');
    audio.guduHappy?.();
    audio.chime();
    showCoachKey('eatComplete', { summaryLayerIdx: Math.min(state.builtLayers, 2) });
    if (state.selectedSlots.length >= 2) maybeOpenLesson(3);
  } else {
    castle.setGuduMood?.((weights[id] || 0) < 0.08 ? 'hiccup' : 'curious');
    if ((weights[id] || 0) < 0.08) audio.guduHiccup?.();
    showCoachKey('eatPartial', { tokenId: id, weight: weights[id] || 0 });
    maybeOpenLesson(1);
  }
}

function resetBowl() {
  if (state.phase === 'flying' && flight.stage === 'cruise') {
    resetFlightStart('resetFlight');
    return;
  }
  if (state.phase !== 'ground') return;
  if (state.selectedSlots.length === 0 && state.bowl.length === 0) {
    renderIsland1CaseHook();
    audio.ui();
    showCoachKey('resetEmpty');
    return;
  }
  if (lockedToSpark()) return;
  state.selectedSlots = [];
  state.bowl = [];
  state.burnt = false;
  state.burntDiag = null;
  state.eaten.clear();
  bowlShake = 0;
  world.restoreTokens();
  audio.reset();
  recomputeIsland1();
  syncGuideTarget(true);
  showCoachKey('resetDone');
}

function tryBoil() {
  if (state.phase !== 'ground' || lockedToSpark() || isReadyToFly()) return;
  if (state.selectedSlots.length === 0) {
    audio.ui();
    showCoachKey('boilEmpty');
    return;
  }
  startBoil();
}

function quickRefineAndFly() {
  if (isPaused()) return;
  if (pedagogy.isTokenizeOpen()) pedagogy.dismissTokenize(true);
  if (state.phase !== 'ground') return;
  clearTimers();
  if (world.sparkState.active) world.collectSpark();
  state.sparkPending = false;
  recomputeIsland1();

  for (let i = state.builtLayers; i < 3; i++) {
    castle.addFloor(i, curLayer(i));
  }
  for (let w = 0; w < 3; w++) {
    castle.setWindowLit(w, true);
    castle.setWindowLitAt(w, state.time);
  }
  state.builtLayers = 3;
  state.sparks = 3;
  state.windows = Math.max(state.windows, 3);
  syncHeads();
  updateHUD();
  startTakeoff();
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
  const entries = state.bowl.length ? state.bowl : state.selectedSlots.map(id => ({ id, weight: 0.5 }));
  entries.forEach((entry, i) => {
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
      offset: i * 0.2, gurgled: false,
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
  const n = Math.max(1, boil.blobs.length);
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
  const total = 2.05 + (n - 1) * 0.2 + 0.22;
  if (boil.t >= total) finishBoil();
}

function finishBoil() {
  const layer = boil.layer || curLayer(Math.min(state.builtLayers, 2));
  boil.active = false;
  removeBoilBlobs();
  state.phase = 'ground';
  state.builtLayers = layer.index;
  // 保留 state.selectedSlots 作为全船残差线索集合，仅恢复草甸词片屋以便继续补充新词片
  state.eaten.clear();
  state.sparkPending = true;
  world.restoreTokens();
  castle.addFloor(layer.index - 1, layer);
  syncHeads();
  actionBtn.disabled = false;
  lastActionLabel = null;
  const layerIdx = layer.index - 1;
  const deckWorld = { x: player.x, y: (FLOOR_BASE_Y + layerIdx * FLOOR_H + 0.95) * CASTLE_SCALE, z: player.z };
  fx.burst(deckWorld, [0xffd36a, 0xffb347, 0xffffff], 36, { speed: 5.6, up: 3.2, life: 1.0, size: 0.7 });
  audio.build();
  showCoachKey('floorDone', { idx: layer.index });
  if (layer.index === 1) maybeOpenLesson(5);
  recomputeIsland1();
  updateHUD();
  syncGuideTarget(true);
  syncMobileJoystickVisibility();

  const idx = layerIdx;
  schedule(1.1, () => {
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
  audio.sparkle();
  if (state.sparks >= 3) {
    syncHeads();
    fx.burst({ x: player.x, y: 4.6, z: player.z }, [0xffd36a, 0xff8a2e, 0xfff2b0], 40, { speed: 6.2, up: 3.6, life: 1.2, size: 0.68 });
    showCoachKey('sparkAllReady');
  } else {
    showCoachKey('sparkCollected', { sparks: state.sparks, nextLayer: state.builtLayers + 1 });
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

// ---------- 起飞与云海真因果采样 ----------
function tryTakeoff() {
  if (isPaused()) return;
  if (state.phase !== 'ground') return;
  if (isReadyToFly()) {
    startTakeoff();
    return;
  }
  if (state.selectedSlots.length > 0 || state.builtLayers >= 1) {
    quickRefineAndFly();
    return;
  }
  const left = Math.max(1, 3 - state.sparks);
  audio.wingFail();
  showCoachKey('wingFail', { left });
}

function startTakeoff() {
  if (state.phase !== 'ground') return;
  clearTimers();
  pedagogy.dismissTokenize(true);
  recomputeIsland1({ skipUI: true });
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
  audio.steamWhistle?.();
  audio.takeoff();
  fx.shockwave?.(castle.group.position, 0xffcf6a);
  fx.triggerShake?.(0.22, 0.3);
  fx.burst({ x: player.x, y: 2.4, z: player.z }, [0xffd36a, 0xff8a2e, 0xfff2b0], 44, { speed: 7, up: 4.2, life: 1.25, size: 0.78, gravity: -2.2 });
}

function resolveRing(ring) {
  const ch = curChapter();
  const causal = state.causal;
  const ringUpdate = (state.causalRings || []).find(r => r.id === ring.id);
  const rawRing = (causal && Array.isArray(causal.rings)) ? causal.rings.find(r => r.id === ring.id) : null;
  const chosenWord = (ringUpdate && ringUpdate.char) || (rawRing && rawRing.char) || curRingChar(ring.id);
  const pctStr = (ringUpdate && ringUpdate.pct) || '33%';
  const targetId = (causal && causal.targetRingId) || ch.winnerRingId || 'spark';
  const isHit = (ring.id === targetId) || !!(rawRing && rawRing.isTarget);

  flight.stage = 'result';
  flight.resultT = 0;
  flight.ringId = ring.id;
  flight.orbitA = 0;
  clearFlyInputs();

  state.lastSampled = {
    ringId: ring.id,
    word: chosenWord,
    pctStr,
    isHit,
    isTargetTop: !!(causal && causal.isTargetTop),
  };

  completeSentence(chosenWord);

  if (isHit) {
    flight.result = 'spark';
    castle.setGuduMood?.('proud');
    audio.guduHappy?.();
    world.flashRing(ring.id);
    world.setAurora(0.85);
    world.playAutoregressivePulse?.(chosenWord);
    fx.shockwave?.({ x: ring.x, y: 40, z: RING_Z }, 0xffcf6a);
    fx.petalBurst?.({ x: flight.x, y: flight.y + 3.6, z: flight.z });
    fx.burst({ x: ring.x, y: 40, z: RING_Z }, [0xffd36a, 0xfff2b0, 0xff9a3a, 0xffffff], 76, { speed: 9, up: 2.6, life: 1.5, size: 0.82, gravity: -1.4, jitter: 1.8 });
    fx.burst({ x: flight.x, y: flight.y + 4.2, z: flight.z }, [0xffd36a, 0xfff2b0, 0xff9a3a], 44, { speed: 6, up: 3.2, life: 1.15, size: 0.68 });
    audio.ringGood();
    state.windows = 4;
    castle.setWindowLit(3, true);
    castle.setWindowLitAt(3, state.time);
    castle.attachStarToken();
    castle.applyLabels?.(buildCastleLabels(state.lang, state.chapterIdx, state.proMode, chosenWord));
    if (!state.customSentence && state.chapterIdx === 0) codex.markChapterDone('ch1');
    renderChapterPicker();
    updateHUD();
    npcTutor?.react?.('clear');
    showCoachKey('ringSpark1', { ringId: ring.id, ringWord: chosenWord, pctStr });
    schedule(2.5, () => {
      if (state.phase === 'flying' && flight.result === 'spark') enterFinale();
    });
  } else {
    // 真因果采样到偏航/陷阱词：把偏航词真实落回残信末尾，打开爆笑翻车因果回放结算卡！
    flight.result = 'derail';
    castle.setGuduMood?.('hiccup');
    audio.guduHiccup?.();
    world.wobbleRing(ring.id);
    world.playAutoregressivePulse?.(chosenWord);
    castle.furnaceLight.color.set(0xff8a5c);
    castle.attachStarToken();
    castle.applyLabels?.(buildCastleLabels(state.lang, state.chapterIdx, state.proMode, chosenWord));
    fx.triggerShake?.(0.24, 0.28);
    fx.burst({ x: flight.x, y: flight.y + 2.5, z: flight.z }, [ring.color, 0xff9a6a, 0x6a4a3a], 36, { speed: 5.2, up: 2.0, life: 1.05, size: 0.64, gravity: -1.8 });
    audio.ringBad();
    if (state.temperature >= 1.35) {
      showCoachKey('ringHallucinationHot', { ringId: ring.id, ringWord: chosenWord, pctStr, temp: state.temperature.toFixed(1) });
    } else {
      showCoachKey('ringWrong', { ringId: ring.id, ringWord: chosenWord, pctStr });
    }
    schedule(2.1, () => {
      if (state.phase === 'flying' && flight.result === 'derail') enterFinale();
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
  schedule(1.8, () => {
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
  const isHit = !state.lastSampled || state.lastSampled.isHit;
  state.phase = 'finale';
  state.relayStep = 0;
  flight.stage = 'finale';
  flight.orbitA = -0.35;
  world.setAurora(isHit ? 1 : 0.25);
  world.setRingsVisible(false);
  castle.setFlightVisualMode?.(true);
  clearFlyInputs();
  resetJoystick();
  toggleQuickNav(false);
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
  if (isHit) {
    audio.aurora();
    fx.burst({ x: flight.x, y: flight.y + 4, z: flight.z - 2 }, [0x8ff2c8, 0xffe38a, 0xa9b8ff, 0xff9ad1], 60, { speed: 8, up: 3.4, life: 1.8, size: 0.8, gravity: -1.0, jitter: 2 });
    const earnedStars = (state.causal && state.causal.isTargetTop) ? (state.causal.stars || 2) : 1;
    if (earnedStars >= 2) {
      triggerStageClearReward({
        stationKey: 'island-1',
        actIdx: state.chapterIdx,
        stars: earnedStars,
        organ: 'transformer',
      });
    }
  } else {
    audio.ui();
  }
  syncOverlayVisibility();
}

function returnToMeadowRewire(clearForThreeStar = false) {
  clearTimers();
  world.setRingsVisible(false);
  world.setAurora(0);
  castle.setFlightVisualMode?.(false);
  state.sentenceCompleted = false;
  state.lastSampled = null;
  if (clearForThreeStar) {
    state.selectedSlots = [];
    state.eaten.clear();
    world.restoreTokens();
  }
  state.phase = 'ground';
  resetPlayer(false);
  castle.group.position.set(player.x, 0, player.z);
  castle.group.rotation.y = -player.yaw;
  finaleEl.classList.add('hidden');
  hudEl.classList.remove('hidden');
  setFlightUI(false);
  syncCausalMask();
  recomputeIsland1();
  syncGuideTarget(true);
  camSnap = true;
  showCoachKey('startLayer1', { keyStart: true });
  audio.ui();
}

function updateFlight(dt) {
  if (state.phase === 'flying') {
    if (flight.stage === 'takeoff') {
      flight.t = Math.min(1, flight.t + dt / 2.2);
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
        if (bestD <= 5.4) resolveRing(hit);
        else resolveMiss();
      }
    } else if (flight.stage === 'result') {
      flight.resultT += dt;
      const slow = (flight.result === 'spark' || flight.result === 'derail')
        ? Math.max(0, 1 - flight.resultT / 1.5)
        : Math.max(0.12, 1 - flight.resultT * 1.15);
      flight.x += Math.sin(flight.yaw) * 11.5 * dt * slow;
      flight.z -= Math.cos(flight.yaw) * 11.5 * dt * slow;
      if (flight.result === 'spark' || flight.result === 'derail') {
        flight.orbitA += dt * 0.24;
        flight.y = lerp(flight.y, 40, Math.min(1, dt * 1.6));
      }
    }
  } else if (state.phase === 'finale') {
    flight.resultT += dt;
    flight.orbitA += dt * 0.16;
    if (!state.lastSampled || state.lastSampled.isHit) {
      finaleFxT -= dt;
      if (finaleFxT <= 0) {
        finaleFxT = 0.65;
        fx.burst({
          x: flight.x + (Math.random() - 0.5) * 22,
          y: 41 + Math.random() * 10,
          z: flight.z - 6 - Math.random() * 26,
        }, [0xffd36a, 0x8ff2c8, 0xff9ad1, 0xa9b8ff, 0xfff2b0], 14, { speed: 3.4, up: 1.4, life: 1.7, size: 0.62, gravity: -0.8, jitter: 1.2 });
      }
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
  const fwd = fwdKey - backKey;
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
    castle.bowlGroup.rotation.z = Math.sin(state.time * 38) * 0.065 * bowlShake;
  }
  tickNearUI();
}

function groundHeat() {
  return clamp(0.15 + state.builtLayers * 0.22 + state.selectedSlots.length * 0.05, 0, 1);
}

// ---------- 镜头控制（含第 2-6 岛船舱实验甲板上屏舒适机位） ----------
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
  } else if (state.phase === 'cabin') {
    // 第 2-6 岛、夜班故障 Boss 战、造物港：基准镜头精准对齐当前微缩浮空箱庭 stage.camPreset，同时叠加鼠标旋转、滚轮缩放与 V 键三档视角
    const stage = dioramas.getDioramaStage(state.destKey);
    const preset = stage?.camPreset || {};
    const narrow = Math.min(1, camera.aspect);
    const isBossMode = state.destKey === 'clinic';
    const overview = camMode === 1;
    const close = camMode === 2;
    const presetYaw = Number.isFinite(preset.yaw) ? preset.yaw : (isBossMode ? 0.42 : 0.48);
    const presetPitch = Number.isFinite(preset.pitch) ? preset.pitch : (isBossMode ? 0.16 : 0.22);
    const presetDist = Number.isFinite(preset.distance) ? preset.distance : (isBossMode ? 22.8 : 20.6);
    const presetLookY = Number.isFinite(preset.lookY) ? preset.lookY : ((player.y || 0) + (isBossMode ? 5.2 : 4.2));

    const baseYaw = presetYaw + Math.sin(state.time * 0.14) * 0.04;
    const pitch = overview ? Math.min(0.85, presetPitch + 0.34) : (close ? Math.max(-0.18, presetPitch - 0.24) : presetPitch);
    const baseDist = overview ? presetDist * 1.42 : (close ? presetDist * 0.68 : presetDist);
    const distance = baseDist / Math.max(0.74, narrow);
    targetFov = close ? 46 : (overview ? 54 : (isBossMode ? 51 : 49));

    const presetLookX = Number.isFinite(preset.lookX) ? preset.lookX : player.x;
    const presetLookZ = Number.isFinite(preset.lookZ) ? preset.lookZ : player.z;
    tmpP.set(presetLookX, presetLookY, presetLookZ);
    const blend = camSnap ? 1 : 1 - Math.exp(-5.0 * dt);
    const targetYaw = baseYaw + camYawOffset;
    const targetPitch = clamp(pitch + camPitchOffset, CAM_MIN_PITCH, CAM_MAX_PITCH);
    viewYaw = camSnap ? targetYaw : viewYaw + wrapAngle(targetYaw - viewYaw) * blend;
    viewPitch = lerp(viewPitch, targetPitch, blend);
    viewDistance = lerp(viewDistance, distance * camZoom, blend);
    camAnchor.lerp(tmpP, blend);
    const x = Math.sin(viewYaw), z = Math.cos(viewYaw);
    const radius = Math.cos(viewPitch) * viewDistance;
    camPos.set(camAnchor.x + x * radius, camAnchor.y + Math.sin(viewPitch) * viewDistance, camAnchor.z + z * radius);
    const floorY = world.sampleSurfaceHeight ? world.sampleSurfaceHeight(camPos.x, camPos.z) : world.terrainHeight(camPos.x, camPos.z);
    camPos.y = Math.max(camPos.y, floorY + CAM_MIN_Y, CAM_MIN_Y);
    const verticalShift = close ? 0.55 : (overview ? -0.35 : -0.15);
    tmpL.set(camAnchor.x, camAnchor.y + verticalShift, camAnchor.z);
    camLook.lerp(tmpL, blend);
  } else {
    const inFinale = state.phase === 'finale';
    const inAir = inFinale || state.phase === 'flying';
    const orbitResult = inFinale || (flight.stage === 'result' && (flight.result === 'spark' || flight.result === 'derail') && flight.resultT > 0.9);
    const takeoff = flight.stage === 'takeoff' ? smooth01(flight.t) : 1;
    const overview = camMode === 1;
    const close = camMode === 2;
    const towerHeight = Math.min(1.2, state.builtLayers * 0.4);
    const narrow = Math.min(1, camera.aspect);
    let yaw = inAir ? (orbitResult ? flight.orbitA : -flight.yaw) : -player.yaw;
    let pitch, distance, lead;

    tmpP.set(inAir ? flight.x : player.x, (inAir ? flight.y : 0) + 3.9 + towerHeight, inAir ? flight.z : player.z);
    if (overview && !inAir) {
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

// ---------- 重置 / 启动第 1 岛 ----------
function resetPlayer(forIntro = false) {
  const sp = forIntro ? INTRO_SPAWN : curChapter().spawn;
  player.x = sp.x; player.y = 0; player.z = sp.z; player.yaw = wrapAngle(sp.yaw);
  player.speed = 0; player.stride = 0;
}

function resetStateVars(preserveChallengeState = false) {
  state.sparks = 0; state.windows = 0; state.builtLayers = 0;
  state.bowl = []; state.burnt = false; state.burntDiag = null; state.eaten.clear();
  state.sparkPending = false; state.sparkLandedNoted = false;
  state.sentenceCompleted = false;
  state.lastSampled = null;
  state.relayStep = 0;
  if (!preserveChallengeState) {
    state.selectedSlots = [];
    state.posScrambled = false;
    state.causalMaskOn = true;
    state.residualOn = true;
    state.temperature = curChapter().defaultTemp;
  }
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

function resetToIntro(opts = {}) {
  clearTimers();
  clearBoil();
  exitCampaignMode();
  miniModelStudio?.close?.();
  if (photoStudio?.isPhotoMode?.()) photoStudio.exitPhotoMode();
  rewards?.closeVictoryChest?.();
  rewards?.closeBadgeWall?.();
  clearNpcHighlights();
  cinematic?.setBossPresence?.(null);
  cabin.close();
  closeVoyageMap({ silent: true });
  closeDetailModal({ silent: true });
  closeDeckModal({ silent: true });
  pedagogy.dismissTokenize(true);
  pedagogy.hideLesson();
  auto.active = false; keys.clear(); clearFlyInputs(); resetJoystick();
  if (state.drawerOpen) toggleMobileDrawer(false);
  if (state.onboardOpen) onboarding.close({ completed: false, markSeen: false, silent: true });
  state.helpOpen = false;
  helpModalEl.classList.add('hidden');
  fx.clear();
  world.reset();
  syncDioramaStageForDest('island-1');
  world.setGuideTarget?.(null);
  world.setLayer(curLayer(0));
  world.setRingsVisible(false);
  world.setAurora(0);
  world.setPosNumbersScrambled?.(false);
  world.setCausalMaskActive?.(false, '');
  world.setTokenClueWeights?.(null);
  activeTelemetry = {};
  castle.reset();
  castle.setInstalledOrgans?.([]);
  castle.focusOrgan?.(null);
  castle.setOrganTelemetry?.({});
  castle.setGuduMood?.('idle');
  castle.setFlightVisualMode?.(false);
  castle.setHeads(-1, 0);
  syncSceneLabelVisibility(true, 'island-1');
  castle.furnaceLight.color.set(0xff8a3c);
  resetPlayer(true);
  resetStateVars(false);
  if (statsEl) statsEl.classList.remove('hidden');
  if (sparkStatEl) sparkStatEl.classList.remove('hidden');
  if (windowStatEl) windowStatEl.classList.add('hidden');
  if (wishCardEl) wishCardEl.classList.remove('hidden');
  if (i1ShareBoxEl) i1ShareBoxEl.classList.add('hidden');
  state.wishCollapsed = true;
  applyWishCollapsedUI();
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
  syncMoodUI();
  syncTierUI();
  syncChapterBadgeUI();
  renderChapterPicker();
  updateTempUI();
  recomputeIsland1();
  updateHUD();
  syncGuideTarget(true);
  syncChapterVisuals();
  syncMobileJoystickVisibility();
  syncCardHandVisibility();
  syncAudioMood('island-1');
  syncOverlayVisibility();
  if (opts.smoothFromCinema) {
    camPos.copy(camera.position);
    camSnap = false;
  } else {
    camSnap = true;
  }
}

function startGame(snap = false, opts = {}) {
  if (!opts.fromCampaign) {
    exitCampaignMode();
  }
  audio.init();
  audio.setMuted(state.muted);
  syncAudioMood('island-1');
  if (photoStudio?.isPhotoMode?.()) photoStudio.exitPhotoMode();
  rewards?.closeVictoryChest?.();
  rewards?.closeBadgeWall?.();
  clearNpcHighlights();
  cinematic?.setBossPresence?.(null);
  clearTimers();
  clearBoil();
  cabin.close();
  closeVoyageMap({ silent: true });
  closeDetailModal({ silent: true });
  closeDeckModal({ silent: true });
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
  syncDioramaStageForDest('island-1');
  world.setGuideTarget?.(null);
  world.setLayer(curLayer(0));
  world.setRingsVisible(false);
  world.setAurora(0);
  activeTelemetry = {};
  castle.reset();
  castle.setInstalledOrgans?.([]);
  castle.focusOrgan?.(null);
  castle.setOrganTelemetry?.({});
  castle.setGuduMood?.('idle');
  castle.setFlightVisualMode?.(false);
  castle.setHeads(0, 0);
  syncSceneLabelVisibility(true, 'island-1');
  castle.furnaceLight.color.set(0xff8a3c);
  resetPlayer(false);
  resetStateVars(!!opts.preserveChallengeState);
  if (Array.isArray(opts.initialSlots)) {
    state.selectedSlots = opts.initialSlots.filter(id => SLOT_IDS.includes(id));
    state.selectedSlots.forEach(id => {
      state.eaten.add(id);
      world.eatToken(id);
    });
  }
  world.setPosNumbersScrambled?.(state.posScrambled);
  if (statsEl) statsEl.classList.remove('hidden');
  if (sparkStatEl) sparkStatEl.classList.remove('hidden');
  if (windowStatEl) windowStatEl.classList.add('hidden');
  if (wishCardEl) wishCardEl.classList.remove('hidden');
  if (i1ShareBoxEl) i1ShareBoxEl.classList.add('hidden');
  state.wishCollapsed = true;
  applyWishCollapsedUI();
  state.destKey = 'island-1';
  state.phase = 'ground';
  state.started = true;
  introEl.classList.add('hidden');
  finaleEl.classList.add('hidden');
  hudEl.classList.remove('hidden');
  setFlightUI(false);
  syncChapterBadgeUI();
  updateTempUI();
  recomputeIsland1();
  updateHUD();
  updateActionUIForce();
  syncChapterVisuals();
  showCoachKey('startLayer1', { keyStart: true });

  castle.group.position.set(player.x, 0, player.z);
  castle.group.rotation.y = -player.yaw;

  if (!opts.fromCampaign && curChapter().hasTokenizeBeat && !opts.skipTokenize && !state.customSentence) {
    pedagogy.openTokenizeCard(curChapter());
  }
  syncGuideTarget(true);
  syncMobileJoystickVisibility();
  syncCardHandVisibility();
  if (!opts.fromCampaign) {
    npcTutor?.openLesson?.('island-1', { actIdx: state.chapterIdx, auto: true });
    worldPopulation.populateDestination('island-1', campaignUI?.getSnapshot?.()?.chapterId || 'ch01');
  }
  syncOverlayVisibility();
  if (snap) {
    camSnap = true;
    updateCamera(0.016);
  }
  if (typeof audio.steamWhistle === 'function') audio.steamWhistle();
  else audio.ui();
  fx.shockwave?.(castle.group.position, 0xffcf6a);
  fx.triggerShake?.(0.22, 0.3);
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
  if (state.phase === 'cabin') {
    castle.group.position.set(player.x, player.y || 0, player.z);
    castle.group.rotation.y = -player.yaw;
    castle.update(dt, { grounded: true, stride: 0, wingsTarget: 0.18, time: state.time, heat: 0.72 });
    audio.update(dt, { flying: false, finale: false, fire: 0.038, hum: 0.022 });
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

// ---------- 地面点击与 360 度相机拖拽 ----------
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
const canUseCamera = () => state.phase !== 'intro' && !isPaused() && !state.drawerOpen && !cinematic?.isActive?.();

canvas.addEventListener('pointerdown', (e) => {
  if (!canUseCamera() || ![0, 1, 2].includes(e.button)) return;
  if (state.quickNavOpen) toggleQuickNav(false);
  if (pedagogy.isTokenizeOpen()) {
    if (e.button === 0) pedagogy.dismissTokenize(false);
    return;
  }
  const touch = e.pointerType === 'touch';
  const first = cameraPointers.values().next().value;
  if (first && (!touch || !first.touch || cameraPointers.size >= 2)) return;
  const point = { x: e.clientX, y: e.clientY, touch, drag: e.button !== 0, tap: state.phase === 'ground' && !state.campaignActive && e.button === 0 && !joystick.active };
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

// 移动端 360 度虚拟摇杆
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
  const tag = e.target && e.target.tagName;
  const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
  const code = e.code;

  if (e.defaultPrevented || document.querySelector('.tc-card-back-modal.is-open')) return;
  if (cinematic?.isActive?.()) {
    if (!state.muted) {
      audio.init?.();
      audio.setMuted?.(false);
    }
    if (code === 'Escape') {
      e.preventDefault();
      cinematic.skip?.();
    }
    return;
  }

  if (onboarding.isOpen()) {
    onboarding.handleKeyDown(e);
    return;
  }

  if (code === 'Escape') {
    const openWall = document.querySelector('.tc-badges-backdrop:not(.hidden)');
    if (openWall) { e.preventDefault(); rewards?.closeBadgeWall?.(); return; }
    const openChest = document.querySelector('.tc-chest-backdrop:not(.hidden)');
    if (openChest) { e.preventDefault(); rewards?.closeVictoryChest?.(); return; }
    if (cardInspectStandaloneOpen) { e.preventDefault(); closeCardInspectModal(); return; }
    if (state.deckModalOpen) { e.preventDefault(); closeDeckModal(); return; }
    if (state.detailModalOpen) { e.preventDefault(); closeDetailModal(); return; }
    if (state.voyageMapOpen) { e.preventDefault(); closeVoyageMap(); return; }
    if (state.quickNavOpen) { e.preventDefault(); toggleQuickNav(false); return; }
    if (state.drawerOpen) { e.preventDefault(); toggleMobileDrawer(false); return; }
    if (state.codexOpen) { e.preventDefault(); codex.close(); return; }
    if (state.helpOpen) { e.preventDefault(); setHelpOpen(false); return; }
    if (pedagogy.isTokenizeOpen()) { e.preventDefault(); pedagogy.dismissTokenize(false); return; }
    return;
  }
  if (typing || photoStudio?.isPhotoMode?.()) return;
  if (tag === 'BUTTON' && (code === 'Enter' || code === 'Space')) return;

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
  if (state.campaignActive || miniModelStudio?.isOpen?.()) return;
  if (state.phase === 'cabin') return;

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
      enterCampaignMode('ch01', 'mentor_intro');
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
const closeDrawerIfOpen = () => {
  if (state.drawerOpen) toggleMobileDrawer(false);
  if (state.voyageMapOpen) closeVoyageMap({ silent: true });
  if (state.detailModalOpen) closeDetailModal({ silent: true });
  if (state.deckModalOpen) closeDeckModal({ silent: true });
};

const openTarotFromCurrentContext = () => {
  const spec = cabin.buildTarotPosterSpec({ destKey: state.destKey });
  photoStudio?.openTarotPosterModal?.(spec);
};

if (moodBtn) {
  moodBtn.addEventListener('click', (e) => {
    e.currentTarget.blur();
    closeDrawerIfOpen();
    cycleSkyMood();
  });
}
if (photoBtn) {
  photoBtn.addEventListener('click', (e) => {
    e.currentTarget.blur();
    closeDrawerIfOpen();
    photoStudio?.togglePhotoMode?.();
  });
}
if (introPhotoBtn) {
  introPhotoBtn.addEventListener('click', (e) => {
    e.currentTarget.blur();
    photoStudio?.togglePhotoMode?.();
  });
}
if (introTarotBtn) {
  introTarotBtn.addEventListener('click', (e) => {
    e.currentTarget.blur();
    openTarotFromCurrentContext();
  });
}
if (finalePhotoBtn) {
  finalePhotoBtn.addEventListener('click', (e) => {
    e.currentTarget.blur();
    photoStudio?.togglePhotoMode?.();
  });
}
if (finaleTarotBtn) {
  finaleTarotBtn.addEventListener('click', (e) => {
    e.currentTarget.blur();
    openTarotFromCurrentContext();
  });
}
if (openIsland1DeckBtn) {
  openIsland1DeckBtn.addEventListener('click', (e) => {
    e.currentTarget.blur();
    openDeckModal('all');
  });
}
if (deckModalCloseBtn) {
  deckModalCloseBtn.addEventListener('click', (e) => {
    e.currentTarget.blur();
    closeDeckModal();
  });
}
if (deckModalEl) {
  deckModalEl.addEventListener('click', (e) => {
    if (e.target === deckModalEl) closeDeckModal();
  });
}
if (deckTrialAllBtn) {
  deckTrialAllBtn.addEventListener('click', (e) => {
    e.currentTarget.blur();
    const cur = cardStore.isTrialAll();
    cardStore.setTrialAll(!cur);
    audio.chime();
    renderDeckModal();
    if (state.phase === 'ground') renderIsland1Controls();
  });
}

for (const button of [camBtn, finaleCamBtn]) {
  if (!button) continue;
  button.addEventListener('click', (e) => {
    if (camClickTimer !== null) {
      setCameraView(camMode);
    } else if (e.detail === 0) {
      setCameraView();
    } else {
      camClickTimer = setTimeout(() => setCameraView(), 450);
    }
  });
  button.addEventListener('dblclick', () => setCameraView(camMode));
}

startBtn.addEventListener('click', (e) => {
  e.currentTarget.blur();
  enterCampaignMode('ch01', 'mentor_intro');
});
if (campaignAtlasBtn) {
  campaignAtlasBtn.addEventListener('click', (e) => {
    e.currentTarget.blur();
    closeDrawerIfOpen();
    if (!state.campaignActive) {
      enterCampaignMode(campaignStore.getState().activeChapterId || 'ch01', 'mentor_intro', { openAtlas: true });
    } else {
      campaignUI?.openAtlas?.();
    }
  });
}
if (miniStudioBtn) {
  miniStudioBtn.addEventListener('click', (e) => {
    e.currentTarget.blur();
    closeDrawerIfOpen();
    miniModelStudio?.open?.();
  });
}
if (introStudioBtn) {
  introStudioBtn.addEventListener('click', (e) => {
    e.currentTarget.blur();
    miniModelStudio?.open?.();
  });
}
replayBtn.addEventListener('click', (e) => { e.currentTarget.blur(); startGame(true, { skipOnboard: true }); });
restartBtn.addEventListener('click', (e) => { e.currentTarget.blur(); closeDrawerIfOpen(); if (state.phase !== 'intro') resetToIntro(); });
muteBtn.addEventListener('click', (e) => { e.currentTarget.blur(); closeDrawerIfOpen(); toggleMute(); });
langBtn.addEventListener('click', (e) => { e.currentTarget.blur(); closeDrawerIfOpen(); toggleLanguage(); });
if (tierBtn) {
  tierBtn.addEventListener('click', (e) => {
    e.currentTarget.blur();
    closeDrawerIfOpen();
    cycleTier();
  });
}
if (introLangBtn) introLangBtn.addEventListener('click', (e) => { e.currentTarget.blur(); toggleLanguage(); });
if (introCinemaBtn) {
  introCinemaBtn.addEventListener('click', (e) => {
    e.currentTarget.blur();
    startOpeningCinema({ autoplay: true, userGesture: true, returnMode: 'intro' });
  });
}
if (introMapBtn) {
  introMapBtn.addEventListener('click', (e) => {
    e.currentTarget.blur();
    openVoyageMap();
  });
}
if (voyageModalCloseBtn) {
  voyageModalCloseBtn.addEventListener('click', (e) => {
    e.currentTarget.blur();
    closeVoyageMap();
  });
}
if (voyageModalEl) {
  voyageModalEl.addEventListener('click', (e) => {
    if (e.target === voyageModalEl) closeVoyageMap();
  });
}
if (voyageCinemaBtn) {
  voyageCinemaBtn.addEventListener('click', (e) => {
    e.currentTarget.blur();
    const resumeMode = state.started && state.phase !== 'intro' ? 'resume' : 'intro';
    startOpeningCinema({ autoplay: true, userGesture: true, returnMode: resumeMode });
  });
}
if (voyageCodexBtn) {
  voyageCodexBtn.addEventListener('click', (e) => {
    e.currentTarget.blur();
    closeVoyageMap({ silent: true });
    codex.open();
  });
}
if (voyageTourBtn) {
  voyageTourBtn.addEventListener('click', (e) => {
    e.currentTarget.blur();
    closeVoyageMap({ silent: true });
    onboarding.open(0, { source: state.phase === 'intro' ? 'intro' : 'help' });
  });
}
if (detailModalCloseBtn) {
  detailModalCloseBtn.addEventListener('click', (e) => {
    e.currentTarget.blur();
    closeDetailModal();
  });
}
if (detailModalEl) {
  detailModalEl.addEventListener('click', (e) => {
    if (e.target === detailModalEl) closeDetailModal();
  });
}
if (openIsland1LabBtn) {
  openIsland1LabBtn.addEventListener('click', (e) => {
    e.currentTarget.blur();
    openDetailModal('lab');
  });
}
if (openIsland1CodeBtn) {
  openIsland1CodeBtn.addEventListener('click', (e) => {
    e.currentTarget.blur();
    openDetailModal('code');
  });
}
if (finaleWhyBtn) {
  finaleWhyBtn.addEventListener('click', (e) => {
    e.currentTarget.blur();
    openDetailModal('why');
  });
}
if (finaleCodeBtn) {
  finaleCodeBtn.addEventListener('click', (e) => {
    e.currentTarget.blur();
    openDetailModal('code');
  });
}
if (helpCinemaBtn) {
  helpCinemaBtn.addEventListener('click', (e) => {
    e.currentTarget.blur();
    const resumeMode = state.started && state.phase !== 'intro' ? 'resume' : 'intro';
    setHelpOpen(false);
    startOpeningCinema({ autoplay: true, userGesture: true, returnMode: resumeMode });
  });
}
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

if (quickFlyBtn) {
  quickFlyBtn.addEventListener('click', (e) => {
    e.currentTarget.blur();
    quickRefineAndFly();
  });
}
if (i1CustomApplyBtn && i1CustomInputEl) {
  i1CustomApplyBtn.addEventListener('click', (e) => {
    e.currentTarget.blur();
    applyCustomSentence(i1CustomInputEl.value);
  });
  i1CustomInputEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      applyCustomSentence(i1CustomInputEl.value);
    }
  });
}
if (i1CustomResetBtn) {
  i1CustomResetBtn.addEventListener('click', (e) => {
    e.currentTarget.blur();
    state.customSentence = '';
    state.customInputVisible = false;
    if (i1CustomInputEl) i1CustomInputEl.value = '';
    state.selectedSlots = [];
    state.eaten.clear();
    world.restoreTokens();
    recomputeIsland1();
    audio.ui();
  });
}
if (maskToggleBtn) {
  maskToggleBtn.addEventListener('click', (e) => {
    e.currentTarget.blur();
    toggleCausalMask();
  });
}
if (resToggleBtn) {
  resToggleBtn.addEventListener('click', (e) => {
    e.currentTarget.blur();
    toggleResidualBeam();
  });
}
if (i1ShareBtn) {
  i1ShareBtn.addEventListener('click', (e) => {
    e.currentTarget.blur();
    exportIsland1Challenge();
  });
}
if (i1DlToggleBtn) {
  i1DlToggleBtn.addEventListener('click', (e) => {
    e.currentTarget.blur();
    const currentlyOpen = i1DlDrawerEl && !i1DlDrawerEl.classList.contains('hidden');
    state.i1DlManualOpen = !currentlyOpen;
    audio.ui();
    renderIsland1Controls();
  });
}
if (finaleDlToggleBtn) {
  finaleDlToggleBtn.addEventListener('click', (e) => {
    e.currentTarget.blur();
    const currentlyOpen = finaleDlDrawerEl && !finaleDlDrawerEl.classList.contains('hidden');
    state.finaleDlManualOpen = !currentlyOpen;
    audio.ui();
    renderFinaleStatic();
  });
}
if (rewireCluesBtn) {
  rewireCluesBtn.addEventListener('click', (e) => {
    e.currentTarget.blur();
    returnToMeadowRewire(false);
  });
}
if (threeStarBtn) {
  threeStarBtn.addEventListener('click', (e) => {
    e.currentTarget.blur();
    returnToMeadowRewire(true);
  });
}
if (goIsland2FinaleBtn) {
  goIsland2FinaleBtn.addEventListener('click', (e) => {
    e.currentTarget.blur();
    navigateDestination('island-2');
  });
}

if (mobileMenuBtn) {
  mobileMenuBtn.addEventListener('click', (e) => {
    e.currentTarget.blur();
    e.stopPropagation();
    toggleQuickNav(false);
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
    if (!state.wishCollapsed) return;
    if (e.target && e.target.closest('button')) return;
    toggleWishCard(true);
    audio.ui();
  });
}

if (chapterBadgeBtn) {
  chapterBadgeBtn.addEventListener('click', (e) => {
    e.currentTarget.blur();
    if (state.drawerOpen) toggleMobileDrawer(false);
    toggleQuickNav();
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
      navigateDestination('island-2');
    }
  });
}

function exportIsland1Challenge(targetBoxEl = null) {
  const variants = [
    {
      v: 4,
      type: 'island1',
      kind: 'island1',
      mode: 'island1',
      island: 1,
      tier: state.tier,
      actIdx: state.chapterIdx,
      customSentence: state.customSentence,
      selectedSlots: [...state.selectedSlots],
      temperature: state.temperature,
      posScrambled: state.posScrambled,
      causalMask: state.causalMaskOn,
      residualOn: state.residualOn,
    },
    {
      type: 'puzzle',
      mode: 'island1',
      actIdx: state.chapterIdx,
      customSentence: state.customSentence,
      selectedSlots: [...state.selectedSlots],
      temperature: state.temperature,
    },
  ];
  const hashStr = safeBuildChallengeHash(variants);
  const box = targetBoxEl || i1ShareBoxEl;
  const url = box ? renderShareBarEl(box, { hashStr, lang: state.lang, audio }) : (window.location.href.split('#')[0] + hashStr);
  return { hash: hashStr, url };
}

window.addEventListener('hashchange', () => {
  cabin.inspectIncomingHash(window.location.hash, false);
});

function onResize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(w, h);
  renderPipeline.resize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  const compact = isCompactViewport();
  sideFinale = w >= 1180 && h > 700;
  finaleEl.style.alignItems = sideFinale ? '' : 'flex-end';
  finaleCardEl.style.maxHeight = sideFinale ? '' : '68%';
  if (compact !== lastCompactMode) {
    lastCompactMode = compact;
    state.wishCollapsed = true;
    applyWishCollapsedUI();
    if (cabin.isOpen()) cabin.setCollapsed(true);
    else renderIsland1Controls();
    if (!compact && state.drawerOpen) toggleMobileDrawer(false);
  }
  syncMobileJoystickVisibility();
  syncCampaignOverlayState();
  onboarding.refreshLanguage();
}
window.addEventListener('resize', onResize);

// ---------- 初始化、开场电影自动上映与 URL 直达路由 ----------
resetToIntro();
applyLanguage(state.lang);
onResize();
// 预置首帧船体与首页机位，确保 cinematic captureHome() 采样到精确封面构图
updateGame(0);
updateCamera(0);

// 异步非阻塞加载 10x 开源 3D 模型库与精修骨骼版星梭/咕嘟及热闹村落居民
Promise.resolve()
  .then(() => assetManager.probeManifest())
  .then(async (avail) => {
    if (!avail) return;
    await worldPopulation.initBootHeroes();
    const activeChId = campaignUI?.getSnapshot?.()?.chapterId || 'ch01';
    await worldPopulation.populateDestination(state.destKey, activeChId);
    if (state.campaignActive) {
      const chSpec = getCampaignChapter(activeChId);
      if (chSpec) await worldPopulation.spawnStageActors(chSpec);
    }
  })
  .catch(() => {});

const loadedFromHash = cabin.inspectIncomingHash(window.location.hash, true);
if (!loadedFromHash && urlOpts.campaignChapterId) {
  enterCampaignMode(urlOpts.campaignChapterId, 'mentor_intro');
} else if (!loadedFromHash && urlOpts.autoBootDest) {
  navigateDestination(urlOpts.destKey, { skipOnboard: true, skipTokenize: true });
}
if (urlOpts.openCodexOnBoot) codex.open(0);
if (urlOpts.openStudioOnBoot) {
  if (!state.started || state.phase === 'intro') {
    enterCampaignMode('ch12', 'mentor_intro');
  }
  miniModelStudio?.open?.();
}

const shouldAutoPlayOpeningCinema = urlOpts.forceCinema || (
  !loadedFromHash
  && !urlOpts.campaignChapterId
  && !urlOpts.openStudioOnBoot
  && !urlOpts.autoBootDest
  && !urlOpts.openCodexOnBoot
  && !urlOpts.skipTour
  && !urlOpts.skipCinema
  && !urlOpts.hasDeepLink
  && !hasSeenCinemaSession()
);
if (shouldAutoPlayOpeningCinema) {
  startOpeningCinema({ autoplay: true, returnMode: 'intro' });
}

function countVisibleCharsInNode(node) {
  if (!node) return 0;
  if (node.nodeType === 3) {
    return String(node.nodeValue || '').replace(/\s+/g, '').length;
  }
  if (node.nodeType !== 1) return 0;
  const tag = node.tagName ? node.tagName.toUpperCase() : '';
  if (tag === 'SVG' || tag === 'STYLE' || tag === 'SCRIPT') return 0;
  if (node.classList && node.classList.contains('hidden')) return 0;
  if (node.hasAttribute && node.hasAttribute('hidden')) return 0;
  if (node.getAttribute && node.getAttribute('aria-hidden') === 'true') return 0;
  if (node.id === 'wishDetails' && wishCardEl && wishCardEl.classList.contains('collapsed')) return 0;
  if ((node.classList && (node.classList.contains('tc-dock-body') || node.classList.contains('tc-dock-kicker')))
    && cabin.isCollapsed()) return 0;
  const st = window.getComputedStyle ? window.getComputedStyle(node) : null;
  if (st && (st.display === 'none' || st.visibility === 'hidden')) return 0;
  let total = 0;
  const kids = node.childNodes;
  for (let i = 0; i < kids.length; i++) {
    total += countVisibleCharsInNode(kids[i]);
  }
  return total;
}

function computePrimaryWordCount() {
  if (cinematic?.isActive?.()) {
    const cEl = $('cinemaOverlay');
    return cEl ? countVisibleCharsInNode(cEl) : 0;
  }
  if (state.phase === 'intro' && !introEl.classList.contains('hidden')) {
    return countVisibleCharsInNode($('introCard'));
  }
  if (!hudEl.classList.contains('hidden')) {
    return countVisibleCharsInNode(hudEl);
  }
  if (!finaleEl.classList.contains('hidden')) {
    return countVisibleCharsInNode(finaleCardEl);
  }
  return 0;
}

const shakeOffset = new THREE.Vector3();
const preShakeCamPos = new THREE.Vector3();
let lastT = performance.now();
let wasVoicePlaying = false;
let activeVoiceSpeaker = '';

function frame(now) {
  requestAnimationFrame(frame);
  const tNow = typeof now === 'number' ? now : performance.now();
  const rawDt = (tNow - lastT) / 1000;
  const dt = rawDt <= 0 ? 0 : Math.min(0.05, rawDt);
  lastT = tNow;

  // 严格遵守 6.3 Astra 电影/实战单时钟协议
  const cinemaActive = Boolean(cinematic.getState().active);
  if (cinemaActive) {
    const stillActive = cinematic.update(dt);
    cinemaFx.update(dt);
    if (stillActive) {
      audio.update(dt, {
        flying: camera.position.y > 16,
        finale: false,
        fire: 0.045,
        hum: 0.026,
      });
    }
    renderPipeline.render(dt, { shadowAnchor: castle.group.position });
    return;
  }

  camera.userData.tcDof = null;
  shakeOffset.set(0, 0, 0);
  if (!isPaused()) {
    state.time += dt;
    tickTimers(dt);
    pedagogy.update(dt);
    updateGame(dt);
    syncAttentionBeams();
    updateCamera(dt);
    world.update(dt, state.time, camera, state.phase === 'flying' || state.phase === 'finale');
    dioramas.update(dt, state.time, activeTelemetry);
    if (state.campaignActive) {
      miniGame3D?.update?.(dt);
    }
    cinematic.update(dt);
    fx.update(dt);
    cinemaFx.update(dt);
    fx.sampleShake?.(dt, shakeOffset);
  } else {
    updateCamera(dt);
  }

  // Real-time emotional voice lip-sync forwarding (3D Xing Suo, Gudu & multi-race crowd actors)
  const vs = audio.getVoiceState?.();
  if (vs?.playing) {
    wasVoicePlaying = true;
    activeVoiceSpeaker = vs.speakerId || activeVoiceSpeaker || 'gudu';
    const mouthVal = Number(vs.mouthOpen) || 0;
    worldPopulation.setVoiceMouth(activeVoiceSpeaker, mouthVal);
  } else if (wasVoicePlaying) {
    wasVoicePlaying = false;
    worldPopulation.setVoiceMouth(null, 0);
    if (activeVoiceSpeaker) worldPopulation.setVoiceMouth(activeVoiceSpeaker, 0);
    activeVoiceSpeaker = '';
  }

  const stableShadowAnchor = computeShadowAnchor();
  const campaign = state.campaignActive ? campaignUI?.getSnapshot?.() : null;
  const chapterId = campaign?.chapterId ?? null;
  worldPopulation.update(dt, camera, stableShadowAnchor, {
    active: state.campaignActive,
    chapterId,
    beat: campaign?.beat ?? null,
    bossId: campaign?.bossId ?? (chapterId ? getCampaignChapter(chapterId).bossId : null),
  });

  const hasShake = shakeOffset.x !== 0 || shakeOffset.y !== 0 || shakeOffset.z !== 0;
  if (hasShake) {
    preShakeCamPos.copy(camera.position);
    camera.position.add(shakeOffset);
  }
  renderPipeline.render(dt, { shadowAnchor: stableShadowAnchor });
  if (hasShake) {
    camera.position.copy(preShakeCamPos);
  }
}
requestAnimationFrame(frame);

// ---------- 自动化测试与 QA 调试观测接口 (v1-v5 100% 兼容 + v6 全系统实机验收钩子) ----------
window.__game = {
  version: '1.01',
  setCameraView,
  setCameraOrbit,
  startCinema: () => startOpeningCinema({ autoplay: true, userGesture: true, returnMode: state.started && state.phase !== 'intro' ? 'resume' : 'intro' }),
  skipCinema: () => cinematic?.skip?.(),
  jumpCinemaAct: (actIdx) => cinematic?.jumpToAct?.(actIdx),
  jumpCinemaShot: (shotIdx) => {
    if (!cinematic.isActive()) startOpeningCinema({ autoplay: true, returnMode: state.started && state.phase !== 'intro' ? 'resume' : 'intro' });
    cinematic.jumpToShot?.(shotIdx);
    renderPipeline.render(0, { shadowAnchor: castle.group.position });
    return cinematic.getState();
  },
  getCinemaState: () => cinematic?.getState?.() || { active: false, actIdx: 0, shotIdx: 0, time: 0, duration: 84 },
  openVoyageMap: () => openVoyageMap(),
  closeVoyageMap: () => closeVoyageMap(),
  openDetailModal: (tabKey) => openDetailModal(tabKey),
  closeDetailModal: () => closeDetailModal(),
  openDeckModal: (filterKey) => openDeckModal(filterKey),
  closeDeckModal: () => closeDeckModal(),
  getSnapshot() {
    const cabinSnap = cabin.getCabinSnapshot();
    const islandNum = state.destKey.startsWith('island-') ? parseInt(state.destKey.slice(7), 10) : 0;
    const cinemaState = cinematic?.getState?.() || { active: false, actIdx: 0, shotIdx: 0, time: 0, duration: 84 };
    return {
      version: '1.01',
      lang: state.lang,
      tier: state.tier,
      skyMood: state.skyMood,
      destKey: state.destKey,
      activeDiorama: dioramas.getActiveKey(),
      island1PropsVisible: isObjectEffectivelyVisible(world.boiler),
      photoMode: Boolean(photoStudio?.isPhotoMode?.()),
      hudHiddenForPhoto: hudEl.classList.contains('tc-photo-hidden'),
      mode: state.destKey === 'clinic' ? 'clinic' : (state.destKey === 'forge' ? 'forge' : 'island'),
      island: islandNum,
      cinema: cinemaState,
      voyageMapOpen: state.voyageMapOpen,
      detailModalOpen: state.detailModalOpen,
      detailModalTab: state.detailModalTab,
      deckModalOpen: state.deckModalOpen,
      primaryWordCount: computePrimaryWordCount(),
      helpOpen: state.helpOpen,
      onboardOpen: state.onboardOpen,
      drawerOpen: state.drawerOpen,
      wishCollapsed: state.wishCollapsed,
      guideTarget: state.guideTarget,
      chapter: state.chapterIdx,
      actIdx: state.chapterIdx,
      chapterId: curChapter().id,
      customSentence: state.customSentence,
      selectedSlots: [...state.selectedSlots],
      budgetUsed: state.causal ? state.causal.budgetUsed : state.selectedSlots.length,
      stars: state.causal ? state.causal.stars : 0,
      isTargetTop: !!(state.causal && state.causal.isTargetTop),
      topRingId: state.causal ? state.causal.topRingId : null,
      targetRingId: state.causal ? state.causal.targetRingId : 'spark',
      lastSampled: state.lastSampled ? { ...state.lastSampled } : null,
      temperature: state.temperature,
      proMode: state.proMode,
      posScrambled: state.posScrambled,
      causalMaskOn: state.causalMaskOn,
      residualOn: state.residualOn,
      codexOpen: state.codexOpen,
      tokenizeOpen: pedagogy.isTokenizeOpen(),
      badges: codex.getBadges(),
      completedChapters: codex.getCompletedChapters(),
      ringProbs: curProbs(),
      rings: state.causalRings ? state.causalRings.map(r => ({ ...r })) : [],
      phase: state.phase,
      started: state.started,
      time: +state.time.toFixed(2),
      camMode, camYawOffset, camPitchOffset, camZoom,
      builtLayers: state.builtLayers,
      sparks: state.sparks,
      windows: state.windows,
      bowl: state.bowl.map(b => ({ id: b.id, weight: b.weight })),
      burnt: false,
      eaten: [...state.eaten],
      sparkPending: state.sparkPending,
      installedOrgans: [...state.installedOrgans],
      focusedOrgan: state.focusedOrgan,
      cabin: cabinSnap,
      hand: cabin.getHandSnapshot(),
      shipPose: {
        x: +castle.group.position.x.toFixed(2),
        y: +castle.group.position.y.toFixed(2),
        z: +castle.group.position.z.toFixed(2),
        rotY: +castle.group.rotation.y.toFixed(3),
      },
      muted: state.muted,
      guduTutorPose: castle.getGuduTutorPose?.() || 'idle',
      npc: npcTutor?.getState?.() || null,
      rewards: rewards?.getState?.() || null,
      richness: worldPopulation.getRichnessStats(),
      campaignActive: Boolean(state.campaignActive),
      campaign: campaignUI?.getSnapshot?.() || null,
      miniStudio: miniModelStudio?.getSnapshot?.() || null,
      audio: audio.state(),
      timers: state.timers.length,
      player: { x: +player.x.toFixed(2), y: +(player.y || 0).toFixed(2), z: +player.z.toFixed(2), yaw: +player.yaw.toFixed(3), speed: +player.speed.toFixed(2) },
      flight: { stage: flight.stage, result: flight.result, t: +flight.t.toFixed(2), x: +flight.x.toFixed(2), y: +flight.y.toFixed(2), z: +flight.z.toFixed(2), yaw: +flight.yaw.toFixed(3), resultT: +flight.resultT.toFixed(2), orbitA: +flight.orbitA.toFixed(2) },
      sparkWorld: { active: world.sparkState.active, landed: world.sparkState.landed, index: world.sparkState.index, x: world.sparkState.x, z: world.sparkState.z },
      castle: { floors: castle.floors.length, built: castle.builtFloors, windows: castle.windows.map(w => w.lit), wingDeploy: +castle.wingDeploy.toFixed(2), topY: +castle.getTopY().toFixed(2) },
      ringsVisible: world.ringsGroup.visible,
      aurora: +world.getAurora().toFixed(2),
      coach: coachEl.textContent,
      floorLabel: floorLabelEl.textContent,
      nearInfo: nearInfoEl.textContent,
      actionLabel: actionBtn.textContent,
      sentenceNext: nextChip ? nextChip.querySelector('.chip-char').textContent : '',
      hudHidden: hudEl.classList.contains('hidden'),
      introHidden: introEl.classList.contains('hidden'),
      finaleHidden: finaleEl.classList.contains('hidden'),
      cabinHidden: !cabinSnap.open,
      touchFlightHidden: touchFlightEl.classList.contains('hidden'),
      joystickHidden: mobileJoystickEl ? mobileJoystickEl.classList.contains('hidden') : true,
    };
  },
  setTier: (t) => setTier(t),
  getTier: () => state.tier,
  goToIsland: (n, opts = {}) => {
    const num = clamp(Math.floor(Number(n) || 1), 1, 6);
    navigateDestination('island-' + num, { skipOnboard: true, skipTokenize: true, ...opts });
  },
  selectIsland1Act: (actIdx) => selectChapter(actIdx, { autoStart: true }),
  setCustomSentence: (txt) => {
    if (state.destKey !== 'island-1' || state.phase === 'intro' || state.phase === 'cabin') {
      navigateDestination('island-1', { skipOnboard: true, skipTokenize: true });
    }
    applyCustomSentence(txt);
    pedagogy.dismissTokenize(true);
  },
  setSelectedSlots: (slots) => {
    if (state.phase !== 'ground') navigateDestination('island-1', { skipOnboard: true, skipTokenize: true });
    state.selectedSlots = (Array.isArray(slots) ? slots : []).filter(id => SLOT_IDS.includes(id) && !isSlotEmpty(id));
    state.eaten.clear();
    world.restoreTokens();
    state.selectedSlots.forEach(id => {
      state.eaten.add(id);
      world.eatToken(id);
    });
    const res = recomputeIsland1();
    if (state.selectedSlots.length > 0) {
      notifyNpcForIsland1SlotPick(state.selectedSlots[state.selectedSlots.length - 1]);
    }
    return res;
  },
  toggleSlotClue: (slotId) => toggleSlotClue(slotId),
  quickRefineAndFly: () => quickRefineAndFly(),
  openClinic: (caseIdx = 0) => navigateDestination('clinic', { caseIdx }),
  runClinicAttempt: (caseId, guessedOrgan, fixActionId) => cabin.runClinicAttempt(caseId, guessedOrgan, fixActionId),
  openForge: (presetId) => navigateDestination('forge', { presetId }),
  trainForge: () => cabin.trainForgeNow(),
  testForgeQuery: (q) => cabin.runForgeQuery(q),
  setDockCollapsed: (collapsed) => cabin.setCollapsed(collapsed),
  exportChallengeUrl: () => (state.phase === 'cabin' ? cabin.exportCurrentChallenge() : exportIsland1Challenge()),
  loadChallengeHash: (hashStr) => cabin.inspectIncomingHash(hashStr, true),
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
  start: () => navigateDestination(state.destKey, { skipOnboard: true, skipTokenize: false }),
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
  toggleCausalMask: (on) => toggleCausalMask(on),
  toggleResidualBeam: (on) => toggleResidualBeam(on),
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

window.__tcTest = {
  npcTutor,
  rewards,
  getAudioState: () => audio.state(),
  openVictoryChestPreview: (payload = {}) => {
    rewards?.showVictoryChest?.({
      stationKey: state.destKey,
      actIdx: state.chapterIdx,
      stars: 3,
      ...(payload || {}),
    });
    syncOverlayVisibility();
    return rewards?.getState?.() || null;
  },
  resetIslandHand: (islandNum = 2) => cabin.resetIslandSession(islandNum),
  getState: () => window.__game.getSnapshot(),
  jumpCinemaShot: (shotIdx) => window.__game.jumpCinemaShot(shotIdx),
  skipCinema: () => {
    cinematic?.skip?.();
    syncOverlayVisibility();
    return window.__game.getSnapshot();
  },
  navigate: (destKey, subOpts = {}) => {
    navigateDestination(destKey, { skipOnboard: true, skipTokenize: true, ...subOpts });
    return window.__game.getSnapshot();
  },
  setTier: (t) => {
    setTier(t, { silent: true });
    return state.tier;
  },
  setLang: (lang) => {
    applyLanguage(lang);
    return state.lang;
  },
  setMood: (mood) => setSkyMood(mood, { silent: true }),
  selectIsland1Act: (actIdx) => {
    selectChapter(actIdx, { autoStart: true });
    return window.__game.getSnapshot();
  },
  getHand: () => cabin.getHandSnapshot(),
  playCard: (cardId, targetId) => cabin.playCard(cardId, targetId),
  undoCard: () => cabin.undoCard(),
  commitTurn: () => cabin.commitTurn(),
  inspectCard: (cardId) => inspectCardById(cardId),
  closeCardInspect: () => {
    closeCardInspectModal();
    return true;
  },
  selectBoss: (bossIdx, opts = {}) => {
    if (state.destKey !== 'clinic' || state.phase !== 'cabin') {
      navigateDestination('clinic', { caseIdx: bossIdx, skipOnboard: true, skipTokenize: true });
      if (opts && opts.resetDuel) return cabin.selectBoss(bossIdx, opts);
      return cabin.getBossDuelState();
    }
    return cabin.selectBoss(bossIdx, opts);
  },
  enterPhotoMode: () => {
    photoStudio?.enterPhotoMode?.();
    return window.__game.getSnapshot();
  },
  exitPhotoMode: () => {
    photoStudio?.exitPhotoMode?.();
    return window.__game.getSnapshot();
  },
  captureWallpaper: (opts = {}) => photoStudio?.captureWallpaperDataUrl?.(opts) || '',
  renderTarotPoster: (spec = {}) => {
    const mergedSpec = cabin.buildTarotPosterSpec({ destKey: state.destKey, ...(spec || {}) });
    return photoStudio?.renderTarotPosterDataUrl?.(mergedSpec) || '';
  },
  getDioramaStage: (destKey) => {
    const st = dioramas.getDioramaStage(destKey || state.destKey);
    if (!st) return null;
    return {
      shipPose: st.shipPose,
      camPreset: st.camPreset,
      dropTargets: (st.dropTargets || []).map(t => ({
        id: t.id,
        labelZh: t.labelZh,
        labelEn: t.labelEn,
        worldPos: t.worldPos ? { x: +t.worldPos.x.toFixed(2), y: +t.worldPos.y.toFixed(2), z: +t.worldPos.z.toFixed(2) } : null,
      })),
    };
  },
  audio,
  population: worldPopulation,
  getRichnessStats: () => worldPopulation.getRichnessStats(),
};
window.__TC_QA__ = window.__tcTest;

window.__tcCampaignTest = {
  startChapter: (chapterId = 'ch01', beat = 'mentor_intro') => enterCampaignMode(chapterId, beat),
  advanceBeat: () => {
    if (!state.campaignActive) enterCampaignMode('ch01', 'mentor_intro');
    return campaignUI?.advanceBeat?.();
  },
  skipDialogue: () => campaignUI?.skipDialogue?.(),
  playAction: (action) => {
    if (!state.campaignActive) enterCampaignMode('ch01', 'mentor_intro');
    return campaignUI?.playAction?.(action);
  },
  interactToy: () => campaignUI?.playAction?.('poke_toy'),
  completeStage: () => {
    let snap = campaignUI?.getSnapshot?.();
    if (!snap || snap.beat !== 'stage_play') return snap;
    if (snap.stageStatus === 'won' && snap.stageIndex < 3) {
      snap = campaignUI?.advanceBeat?.();
    }
    for (let step = 0; step < 18 && snap && snap.beat === 'stage_play' && snap.stageStatus !== 'won'; step += 1) {
      snap = campaignUI?.playAction?.('hint_step');
    }
    return snap;
  },
  jumpToBoss: () => {
    if (!state.campaignActive) enterCampaignMode('ch01', 'mentor_intro');
    return campaignUI?.jumpToBoss?.();
  },
  setBeat: (beat) => {
    const chId = campaignUI?.getSnapshot?.()?.chapterId || 'ch01';
    return enterCampaignMode(chId, beat);
  },
  jumpToBeat: (beat) => {
    const chId = campaignUI?.getSnapshot?.()?.chapterId || 'ch01';
    return enterCampaignMode(chId, beat);
  },
  openAtlas: () => {
    if (!state.campaignActive) {
      return enterCampaignMode(campaignStore.getState().activeChapterId || 'ch01', 'mentor_intro', { openAtlas: true });
    }
    campaignUI?.openAtlas?.();
    return campaignUI?.getSnapshot?.();
  },
  closeAtlas: () => {
    campaignUI?.closeAtlas?.();
    return campaignUI?.getSnapshot?.();
  },
  openStudio: () => {
    miniModelStudio?.open?.();
    return miniModelStudio?.getSnapshot?.();
  },
  closeStudio: () => {
    miniModelStudio?.close?.();
    return miniModelStudio?.getSnapshot?.();
  },
  getStudioSnapshot: () => miniModelStudio?.getSnapshot?.() || null,
  getMiniGameDebug: () => miniGame3D?.getDebugState?.() || null,
  getSnapshot: () => campaignUI?.getSnapshot?.() || null,
  getRichnessStats: () => worldPopulation.getRichnessStats(),
  exitCampaign: () => {
    exitCampaignMode();
    return window.__game.getSnapshot();
  },
  audio,
  miniModelStudio,
  miniGame3D,
  campaignUI,
};
window.__tcTest.campaign = window.__tcCampaignTest;
window.__game.campaign = window.__tcCampaignTest;
