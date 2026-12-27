// 《词灵号：玩懂大模型》 TokenCraft v4.0 · 船舱实验甲板控制器 (cabin.js)
// 负责：三档算力星级条、16+ 深度学习张量/代码抽屉、第 2-6 岛交互甲板、夜班盲盒急诊台、5 槽词灵造物台与 #challenge 分享横幅

import * as KERNEL from './kernel.js';
import {
  computeIsland2Lab,
  computeIsland3Lab,
  computeIsland4Lab,
  computeIsland5Lab,
  computeIsland6Lab,
  getClinicCases,
  evaluateClinicAttempt,
  DEFAULT_CUSTOM_RAG_RULES,
  FORGE_PRESETS,
  trainForgeCorpus,
  runForgeAgent,
  encodeChallengeHash,
  decodeChallengeHash,
} from './kernel.js';
import { DESTINATIONS, ALL_ORGAN_IDS } from './data.js';
import { getPack } from './i18n.js';

const CLINIC_STORAGE_KEY = 'tokencraft_v4_clinic_solved';

function asText(val, lang = 'zh-CN') {
  if (val === null || val === undefined) return '';
  if (typeof val === 'string' || typeof val === 'number') return String(val);
  if (typeof val === 'object') {
    if (typeof val[lang] === 'string') return val[lang];
    if (lang === 'zh-CN' && typeof val.zh === 'string') return val.zh;
    if (typeof val.en === 'string' && lang === 'en') return val.en;
    for (const k of ['text', 'reply', 'output', 'label', 'title', 'name', 'prompt', 'query', 'problem', 'request', 'input', 'desc', 'description', 'body']) {
      if (typeof val[k] === 'string') return val[k];
      if (val[k] && typeof val[k] === 'object') {
        const nested = asText(val[k], lang);
        if (nested) return nested;
      }
    }
  }
  return '';
}

function fmtPctAuto(val, isZeroToOneHint = false) {
  const n = Number(val);
  if (!Number.isFinite(n)) return '0%';
  if (isZeroToOneHint && n <= 1 && n >= 0) return Math.round(n * 100) + '%';
  if (n > 1) return Math.round(n) + '%';
  if (n > 0 && n < 1) return Math.round(n * 100) + '%';
  return Math.round(n) + '%';
}

function pctNumAuto(val, isZeroToOneHint = false) {
  const n = Number(val);
  if (!Number.isFinite(n)) return 0;
  if (isZeroToOneHint && n <= 1 && n >= 0) return Math.max(0, Math.min(100, Math.round(n * 100)));
  if (n > 1) return Math.max(0, Math.min(100, Math.round(n)));
  if (n > 0 && n < 1) return Math.max(0, Math.min(100, Math.round(n * 100)));
  return Math.max(0, Math.min(100, Math.round(n)));
}

function cloneDeep(obj) {
  try {
    return JSON.parse(JSON.stringify(obj));
  } catch (_) {
    return obj;
  }
}

// 渲染 1-3 星算力预算评价条（在 t2 / t3 显示星级与算力账单，在 t1 显示简洁线索提示）
export function renderStarMeterEl(containerEl, { stars = 0, budgetUsed = 0, budgetMax = 6, savingsPct = 0, extraText = '', tier = 't2', lang = 'zh-CN' }) {
  if (!containerEl) return;
  containerEl.innerHTML = '';
  if (tier === 't1') {
    containerEl.classList.add('hidden');
    return;
  }
  containerEl.classList.remove('hidden');
  const I1 = getPack(lang).v4.island1;

  const starWrap = document.createElement('span');
  starWrap.style.cssText = 'display:inline-flex;gap:3px;align-items:center;font-size:15px';
  const litCount = Math.max(0, Math.min(3, Math.round(Number(stars) || 0)));
  for (let i = 1; i <= 3; i++) {
    const s = document.createElement('span');
    s.className = 'tc-star' + (i <= litCount ? ' lit' : '');
    s.textContent = i <= litCount ? '★' : '☆';
    starWrap.appendChild(s);
  }
  containerEl.appendChild(starWrap);

  if (budgetMax > 0) {
    const pill = document.createElement('span');
    pill.className = 'tc-budget-pill';
    pill.textContent = I1.budgetText(budgetUsed, budgetMax, Math.max(0, Math.round(Number(savingsPct) || 0)));
    containerEl.appendChild(pill);
  }

  if (extraText) {
    const note = document.createElement('span');
    note.className = 'tc-budget-pill';
    note.textContent = extraText;
    containerEl.appendChild(note);
  }
}

// 渲染 16+ 深度学习张量/公式/矩阵/代码抽屉
export function renderDlDrawerEl(drawerEl, toggleRowEl, toggleBtnEl, { dlInspector, extraMetrics = [], tier = 't2', manualOpen = null, lang = 'zh-CN' }) {
  if (!drawerEl) return;
  const DL = getPack(lang).v4.dl;

  if (tier === 't1' || !dlInspector) {
    drawerEl.classList.add('hidden');
    if (toggleRowEl) toggleRowEl.classList.add('hidden');
    return;
  }

  if (toggleRowEl) toggleRowEl.classList.remove('hidden');
  const isOpen = manualOpen !== null ? !!manualOpen : (tier === 't3');
  if (toggleBtnEl) {
    toggleBtnEl.textContent = isOpen ? DL.toggleClose : DL.toggleOpen;
  }
  drawerEl.classList.toggle('hidden', !isOpen);
  if (!isOpen) return;

  drawerEl.innerHTML = '';

  const topMetrics = [];
  if (dlInspector.tensorShape) topMetrics.push({ k: DL.shape, v: String(dlInspector.tensorShape) });
  if (dlInspector.loss !== undefined && dlInspector.loss !== null) {
    const lv = typeof dlInspector.loss === 'number' ? dlInspector.loss.toFixed(4) : String(dlInspector.loss);
    topMetrics.push({ k: DL.loss, v: lv });
  }
  if (dlInspector.entropy !== undefined && dlInspector.entropy !== null) {
    const ev = typeof dlInspector.entropy === 'number' ? dlInspector.entropy.toFixed(4) : String(dlInspector.entropy);
    topMetrics.push({ k: DL.entropy, v: ev });
  }
  extraMetrics.forEach(m => {
    if (m && m.v !== undefined && m.v !== null && m.v !== '') topMetrics.push(m);
  });

  if (topMetrics.length) {
    const mRow = document.createElement('div');
    mRow.className = 'tc-metric-row';
    topMetrics.forEach(item => {
      const box = document.createElement('div');
      box.className = 'tc-metric-box';
      const kEl = document.createElement('div');
      kEl.style.cssText = 'font-size:10.5px;opacity:.76';
      kEl.textContent = item.k;
      const vEl = document.createElement('div');
      vEl.style.cssText = 'font-size:12.5px;font-weight:800;color:#ffe4a8;font-variant-numeric:tabular-nums';
      vEl.textContent = String(item.v);
      box.appendChild(kEl);
      box.appendChild(vEl);
      mRow.appendChild(box);
    });
    drawerEl.appendChild(mRow);
  }

  if (dlInspector.formula) {
    const fBox = document.createElement('div');
    fBox.style.cssText = 'margin:6px 0;padding:6px 9px;border-radius:8px;background:rgba(10,12,28,.75);border:1px solid rgba(168,150,255,.28);font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12px;color:#dfd7ff;overflow-x:auto';
    fBox.textContent = DL.formula + ': ' + String(dlInspector.formula);
    drawerEl.appendChild(fBox);
  }

  const labels = Array.isArray(dlInspector.matrixLabels) ? dlInspector.matrixLabels : [];
  const rows = Array.isArray(dlInspector.matrixRows) ? dlInspector.matrixRows : [];
  if (rows.length > 0) {
    const tblWrap = document.createElement('div');
    tblWrap.style.cssText = 'margin:6px 0;overflow-x:auto';
    const tbl = document.createElement('table');
    tbl.className = 'tc-matrix-table';
    if (labels.length) {
      const thead = document.createElement('thead');
      const tr = document.createElement('tr');
      const corner = document.createElement('th');
      corner.textContent = 'Q \\ K';
      tr.appendChild(corner);
      labels.forEach(lbl => {
        const th = document.createElement('th');
        th.textContent = String(lbl);
        tr.appendChild(th);
      });
      thead.appendChild(tr);
      tbl.appendChild(thead);
    }
    const tbody = document.createElement('tbody');
    rows.forEach((r, rIdx) => {
      const tr = document.createElement('tr');
      const rowValues = Array.isArray(r) ? r : (Array.isArray(r?.values) ? r.values : []);
      const rowHead = document.createElement('th');
      rowHead.textContent = (typeof r === 'object' && !Array.isArray(r) && r.label)
        ? String(r.label)
        : (labels[rIdx] ? String(labels[rIdx]) : ('#' + (rIdx + 1)));
      tr.appendChild(rowHead);
      rowValues.forEach(val => {
        const td = document.createElement('td');
        if (typeof val === 'number') {
          td.textContent = Number.isFinite(val) ? val.toFixed(2) : '-';
          if (val >= 0.35) td.style.color = '#ffd978';
        } else {
          td.textContent = String(val);
        }
        tr.appendChild(td);
      });
      tbody.appendChild(tr);
    });
    tbl.appendChild(tbody);
    tblWrap.appendChild(tbl);
    drawerEl.appendChild(tblWrap);
  }

  if (dlInspector.codeSnippet) {
    const pre = document.createElement('pre');
    pre.className = 'tc-code-pre';
    pre.textContent = String(dlInspector.codeSnippet);
    drawerEl.appendChild(pre);
  }
}

// 兼容不同白名单 Schema 的安全 #challenge 编码辅助
export function safeBuildChallengeHash(payloadVariants) {
  const list = Array.isArray(payloadVariants) ? payloadVariants : [payloadVariants];
  for (const cand of list) {
    if (!cand) continue;
    try {
      const raw = encodeChallengeHash(cand);
      if (typeof raw === 'string' && raw.length > 4) {
        const normalized = raw.startsWith('#')
          ? raw
          : (raw.startsWith('challenge=') ? ('#' + raw) : ('#challenge=' + raw));
        const check = decodeChallengeHash(normalized);
        if (check && typeof check === 'object') {
          return normalized;
        }
      }
    } catch (_) {}
  }
  // 兜底：若首个调用抛错但返回了有效串
  try {
    const first = encodeChallengeHash(list[0] || {});
    if (typeof first === 'string' && first.length > 0) {
      return first.startsWith('#') ? first : (first.startsWith('challenge=') ? ('#' + first) : ('#challenge=' + first));
    }
  } catch (_) {}
  return '#challenge=';
}

export function buildCurrentShareUrl(hashFragment) {
  const h = String(hashFragment || '').startsWith('#') ? hashFragment : ('#' + hashFragment);
  try {
    const base = window.location.href.split('#')[0];
    return base + h;
  } catch (_) {
    return h;
  }
}

export function renderShareBarEl(boxEl, { hashStr, lang = 'zh-CN', audio }) {
  if (!boxEl) return '';
  const CB = getPack(lang).v4.cabin;
  const fullUrl = buildCurrentShareUrl(hashStr);
  boxEl.classList.remove('hidden');
  boxEl.innerHTML = '';

  const hint = document.createElement('div');
  hint.style.cssText = 'font-size:12px;color:#ffe6b3;width:100%;margin-bottom:4px';
  hint.textContent = CB.shareHint;
  boxEl.appendChild(hint);

  const row = document.createElement('div');
  row.style.cssText = 'display:flex;gap:6px;width:100%;align-items:center;flex-wrap:wrap';
  const inp = document.createElement('input');
  inp.type = 'text';
  inp.readOnly = true;
  inp.className = 'tc-input';
  inp.value = fullUrl;
  inp.style.cssText = 'flex:1 1 200px;font-size:12px';
  inp.addEventListener('focus', () => inp.select());

  const copyBtn = document.createElement('button');
  copyBtn.type = 'button';
  copyBtn.className = 'btn small primary';
  copyBtn.textContent = CB.copyBtn;

  const doCopy = () => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(fullUrl).catch(() => {});
      }
    } catch (_) {}
    try {
      inp.focus();
      inp.select();
    } catch (_) {}
    copyBtn.textContent = CB.copiedOk;
    audio?.chime?.();
  };

  copyBtn.addEventListener('click', doCopy);
  row.appendChild(inp);
  row.appendChild(copyBtn);
  boxEl.appendChild(row);

  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(fullUrl).then(() => {
        copyBtn.textContent = CB.copiedOk;
      }).catch(() => {});
    }
  } catch (_) {}

  return fullUrl;
}

function loadClinicSolved() {
  try {
    const raw = window.localStorage.getItem(CLINIC_STORAGE_KEY);
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    return new Set(Array.isArray(arr) ? arr.map(String) : []);
  } catch (_) {
    return new Set();
  }
}

function saveClinicSolved(setObj) {
  try {
    window.localStorage.setItem(CLINIC_STORAGE_KEY, JSON.stringify([...setObj]));
  } catch (_) {}
}

function normalizePresets(rawPresets) {
  if (Array.isArray(rawPresets) && rawPresets.length) {
    return rawPresets.map((p, i) => ({
      id: p.id || p.presetId || ('preset_' + i),
      raw: p,
      config: cloneDeep(p.config || p.slots || p),
    }));
  }
  if (rawPresets && typeof rawPresets === 'object') {
    return Object.entries(rawPresets).map(([k, p]) => ({
      id: (p && p.id) || k,
      raw: p,
      config: cloneDeep((p && (p.config || p.slots)) || p),
    }));
  }
  return [];
}

const META_EXCLUDE_KEYS = new Set([
  'id', 'presetId', 'name', 'title', 'label', 'desc', 'description', 'zh', 'en', 'zh-CN', 'summary', 'note', 'stars', 'badge', 'icon',
]);

function discoverForgeSchema(presets, kernelNs) {
  if (Array.isArray(kernelNs.FORGE_SLOTS) && kernelNs.FORGE_SLOTS.length) {
    return kernelNs.FORGE_SLOTS.map(s => ({
      key: s.key || s.id,
      values: Array.isArray(s.options) ? s.options.map(o => (typeof o === 'object' ? o.value ?? o.id : o)) : [],
      rawMeta: s,
    }));
  }
  const keyOrder = [];
  const valMap = new Map();
  presets.forEach(p => {
    const cfg = p.config || {};
    Object.entries(cfg).forEach(([k, v]) => {
      if (META_EXCLUDE_KEYS.has(k)) return;
      if (typeof v === 'object' && v !== null) return;
      if (!valMap.has(k)) {
        keyOrder.push(k);
        valMap.set(k, []);
      }
      const arr = valMap.get(k);
      if (!arr.includes(v)) arr.push(v);
    });
  });
  return keyOrder.slice(0, 5).map(k => {
    const vals = [...(valMap.get(k) || [])];
    if (vals.length === 1 && typeof vals[0] === 'boolean') {
      vals.push(!vals[0]);
    }
    return { key: k, values: vals };
  });
}

function inferOrgansFromForgeConfig(cfg) {
  const organs = [];
  if (!cfg || typeof cfg !== 'object') return ['compass', 'ragAirship', 'rlvrCoil', 'mcpArms', 'moeTower'];
  const entries = Object.entries(cfg);
  const isOff = (v) => v === false || v === 0 || v === '0' || /^(none|off|raw|base|disabled|fast|direct|zero)$/i.test(String(v || ''));
  for (const [k, v] of entries) {
    const kl = k.toLowerCase();
    if (/align|dpo|compass|pref/.test(kl) && !isOff(v)) {
      if (!organs.includes('compass')) organs.push('compass');
    } else if (/rag|mem|kv|manual/.test(kl) && !isOff(v)) {
      if (!organs.includes('ragAirship')) organs.push('ragAirship');
    } else if (/think|rlvr|reason|cot|step/.test(kl) && !isOff(v)) {
      if (!organs.includes('rlvrCoil')) organs.push('rlvrCoil');
    } else if (/mcp|guard|tool|auth|agent|arch/.test(kl) && !isOff(v)) {
      if (!organs.includes('mcpArms')) organs.push('mcpArms');
    } else if (/moe|expert|distill/.test(kl) && !isOff(v)) {
      if (!organs.includes('moeTower')) organs.push('moeTower');
    }
  }
  if (organs.length >= 3 && !organs.includes('moeTower')) {
    organs.push('moeTower');
  }
  return organs;
}

function extractClinicActions(caseObj, kernelNs) {
  if (!caseObj || typeof caseObj !== 'object') return [];
  for (const k of ['fixActions', 'fixes', 'actions', 'repairActions', 'repairOptions', 'interventions', 'options']) {
    if (Array.isArray(caseObj[k]) && caseObj[k].length) return caseObj[k];
  }
  for (const [k, v] of Object.entries(caseObj)) {
    if (!/organ/i.test(k) && Array.isArray(v) && v.length && typeof v[0] === 'object' && (v[0].id || v[0].actionId || v[0].key)) {
      return v;
    }
  }
  for (const k of ['CLINIC_FIX_ACTIONS', 'CLINIC_ACTIONS', 'CLINIC_FIXES']) {
    if (Array.isArray(kernelNs[k]) && kernelNs[k].length) return kernelNs[k];
  }
  return [];
}

function normalizeLossSeries(trainRes) {
  if (!trainRes || typeof trainRes !== 'object') return [];
  for (const k of ['history', 'curve', 'steps', 'points', 'log']) {
    if (Array.isArray(trainRes[k]) && trainRes[k].length) {
      return trainRes[k].map((pt, idx) => ({
        step: pt.step ?? (idx + 1),
        trainLoss: Number(pt.trainLoss ?? pt.train ?? pt.loss ?? 1),
        valLoss: Number(pt.valLoss ?? pt.val ?? pt.evalLoss ?? pt.trainLoss ?? 1),
      }));
    }
  }
  const tArr = Array.isArray(trainRes.trainLoss) ? trainRes.trainLoss : (Array.isArray(trainRes.trainLosses) ? trainRes.trainLosses : []);
  const vArr = Array.isArray(trainRes.valLoss) ? trainRes.valLoss : (Array.isArray(trainRes.valLosses) ? trainRes.valLosses : []);
  if (tArr.length) {
    return tArr.map((tv, idx) => ({
      step: idx + 1,
      trainLoss: Number(tv),
      valLoss: Number(vArr[idx] ?? tv),
    }));
  }
  return [];
}

function buildLossSvg(points, visibleCount) {
  const slice = points.slice(0, Math.max(1, visibleCount));
  if (!slice.length) return '';
  const W = 440, H = 126, padL = 36, padR = 14, padT = 14, padB = 22;
  const allVals = [];
  points.forEach(p => {
    if (Number.isFinite(p.trainLoss)) allVals.push(p.trainLoss);
    if (Number.isFinite(p.valLoss)) allVals.push(p.valLoss);
  });
  const minY = Math.max(0, Math.min(...allVals, 0.2) * 0.85);
  const maxY = Math.max(...allVals, minY + 0.5) * 1.06;
  const totalSteps = Math.max(2, points.length);
  const xOf = (i) => padL + (i / (totalSteps - 1)) * (W - padL - padR);
  const yOf = (v) => padT + (1 - (v - minY) / Math.max(0.001, maxY - minY)) * (H - padT - padB);

  const trainPts = slice.map((p, i) => xOf(i).toFixed(1) + ',' + yOf(p.trainLoss).toFixed(1)).join(' ');
  const valPts = slice.map((p, i) => xOf(i).toFixed(1) + ',' + yOf(p.valLoss).toFixed(1)).join(' ');
  const last = slice[slice.length - 1];
  const diverged = last.valLoss > last.trainLoss * 1.38 && slice.length >= 10;
  const valColor = diverged ? '#ff8a70' : '#7fe0cf';

  return (
    '<svg viewBox="0 0 ' + W + ' ' + H + '" style="width:100%;height:126px;display:block" role="img" aria-label="30-step loss curve">' +
      '<rect x="1" y="1" width="' + (W - 2) + '" height="' + (H - 2) + '" rx="10" fill="rgba(10,13,30,0.78)" stroke="rgba(255,214,150,0.22)"/>' +
      '<line x1="' + padL + '" y1="' + padT + '" x2="' + padL + '" y2="' + (H - padB) + '" stroke="rgba(255,255,255,0.18)"/>' +
      '<line x1="' + padL + '" y1="' + (H - padB) + '" x2="' + (W - padR) + '" y2="' + (H - padB) + '" stroke="rgba(255,255,255,0.18)"/>' +
      '<text x="' + (padL - 5) + '" y="' + (padT + 8) + '" text-anchor="end" font-size="9.5" fill="#cfc7e2">' + maxY.toFixed(1) + '</text>' +
      '<text x="' + (padL - 5) + '" y="' + (H - padB) + '" text-anchor="end" font-size="9.5" fill="#cfc7e2">' + minY.toFixed(1) + '</text>' +
      '<text x="' + padL + '" y="' + (H - 6) + '" font-size="9.5" fill="#cfc7e2">step 1</text>' +
      '<text x="' + (W - padR) + '" y="' + (H - 6) + '" text-anchor="end" font-size="9.5" fill="#cfc7e2">step ' + points.length + '</text>' +
      '<polyline fill="none" stroke="#ffd36a" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" points="' + trainPts + '"/>' +
      '<polyline fill="none" stroke="' + valColor + '" stroke-width="2.2" stroke-dasharray="5 3" stroke-linecap="round" stroke-linejoin="round" points="' + valPts + '"/>' +
      '<circle cx="' + xOf(slice.length - 1).toFixed(1) + '" cy="' + yOf(last.trainLoss).toFixed(1) + '" r="3.5" fill="#ffd36a"/>' +
      '<circle cx="' + xOf(slice.length - 1).toFixed(1) + '" cy="' + yOf(last.valLoss).toFixed(1) + '" r="3.5" fill="' + valColor + '"/>' +
      '<text x="' + (W - padR - 4) + '" y="' + (padT + 11) + '" text-anchor="end" font-size="10.5" font-weight="800" fill="#ffd36a">train ' + last.trainLoss.toFixed(3) + ' · val ' + last.valLoss.toFixed(3) + '</text>' +
    '</svg>'
  );
}

export function createCabin({
  els,
  getLang,
  getTier,
  onNavigate,
  onMarkDone,
  onTelemetry,
  onLoadIsland1Challenge,
  audio,
}) {
  let open = false;
  let collapsed = false;
  let modeKey = 'island-2';
  let dlManualOpen = null;
  let lossAnimRaf = 0;

  const presets = normalizePresets(FORGE_PRESETS);
  const forgeSlotsSchema = discoverForgeSchema(presets, KERNEL);
  const defaultPreset = presets[presets.length - 1] || presets[0] || { id: 'default', config: {} };

  const labStates = {
    i2: { beta: 0.25, includeFlatteryPoison: false, promptIdx: 0 },
    i3: { kvCacheOn: true, manualAttached: true, contextStuffAll: false, topK: 2, queryIdx: 0 },
    i4: { thinkSteps: 3, rlvrTrained: true, stepConsistencyCheck: true, testRewardHack: false, problemIdx: 0 },
    i5: { arch: 'multi', mcpConnected: true, authGranted: true, evidenceComplete: true, caseIdx: 0 },
    i6: { topK: 2, loadBalanceOn: true, distillTemp: 3.0, distillEnabled: true, sampleIdx: 0 },
    clinic: {
      caseIdx: 0,
      guessedByCase: {},
      fixByCase: {},
      evalByCase: {},
      solvedIds: loadClinicSolved(),
    },
    forge: {
      presetId: defaultPreset.id,
      config: cloneDeep(defaultPreset.config || {}),
      customRules: cloneDeep(Array.isArray(DEFAULT_CUSTOM_RAG_RULES) ? DEFAULT_CUSTOM_RAG_RULES : []),
      userQuery: '',
      seed: 42,
      lossPoints: [],
      lossVisibleCount: 0,
      trainSummary: '',
      lastResult: null,
      lastFocusedOrgan: null,
    },
  };

  let lastTelemetrySnap = {
    installedOrgans: [],
    focusedOrgan: null,
    telemetry: {},
  };

  let pendingChallengePayload = null;

  function emitTelemetry(installedOrgans, focusOrgan, telemetry = {}, burstColor = null) {
    lastTelemetrySnap = {
      installedOrgans: [...(installedOrgans || [])],
      focusedOrgan: focusOrgan || null,
      telemetry: { ...(telemetry || {}) },
    };
    onTelemetry?.({
      installedOrgans: lastTelemetrySnap.installedOrgans,
      focusOrgan: lastTelemetrySnap.focusedOrgan,
      telemetry: lastTelemetrySnap.telemetry,
      burstColor,
    });
  }

  function makeBarRow(label, pctInt, valText, tone = '') {
    const row = document.createElement('div');
    row.className = 'tc-bar-row';
    const lbl = document.createElement('span');
    lbl.className = 'tc-bar-label';
    lbl.textContent = label;
    const track = document.createElement('div');
    track.className = 'tc-bar-track';
    const fill = document.createElement('div');
    fill.className = 'tc-bar-fill' + (tone ? (' ' + tone) : '');
    fill.style.width = Math.max(2, Math.min(100, pctInt)) + '%';
    if (tone === 'bad') fill.style.background = 'linear-gradient(90deg,#ff8a6a,#d9483b)';
    else if (tone === 'good') fill.style.background = 'linear-gradient(90deg,#7fe0cf,#4bc29f)';
    track.appendChild(fill);
    const val = document.createElement('span');
    val.className = 'tc-bar-val';
    val.textContent = valText;
    row.appendChild(lbl);
    row.appendChild(track);
    row.appendChild(val);
    return row;
  }

  function makeChip(text, active, extraClass = '', onClick = null) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'tc-chip' + (active ? ' active' : '') + (extraClass ? (' ' + extraClass) : '');
    btn.textContent = text;
    if (onClick) {
      btn.addEventListener('click', (e) => {
        e.currentTarget.blur();
        audio?.ui?.();
        onClick();
      });
    }
    return btn;
  }

  function renderHeader() {
    const lang = getLang();
    const tier = getTier();
    const V = getPack(lang).v4;
    const CB = V.cabin;
    const destMeta = V.destinations.find(d => d.key === modeKey) || V.destinations[1];

    if (els.cabinKicker) els.cabinKicker.textContent = destMeta.num + ' · ' + destMeta.subtitle;
    if (els.cabinTitle) els.cabinTitle.textContent = destMeta.title;
    if (els.cabinToggleBtn) {
      els.cabinToggleBtn.textContent = collapsed ? CB.expandBtn : CB.collapseBtn;
      els.cabinToggleBtn.setAttribute('aria-expanded', String(!collapsed));
    }
    if (els.cabinShareBtn) {
      els.cabinShareBtn.textContent = CB.shareBtn;
      els.cabinShareBtn.classList.toggle('hidden', tier === 't1' && modeKey !== 'forge');
    }
    if (els.cabinNavPills) {
      els.cabinNavPills.innerHTML = '';
      V.destinations.forEach(d => {
        const pill = document.createElement('button');
        pill.type = 'button';
        pill.className = 'tc-mode-pill' + (d.key === modeKey ? ' active' : '');
        pill.textContent = d.num;
        pill.title = d.title;
        pill.addEventListener('click', (e) => {
          e.currentTarget.blur();
          audio?.ui?.();
          onNavigate?.(d.key);
        });
        els.cabinNavPills.appendChild(pill);
      });
    }
  }

  function appendDetectiveTip(parent, tipText) {
    if (getTier() !== 't1' || !tipText) return;
    const box = document.createElement('div');
    box.className = 'tc-panel';
    box.style.cssText = 'margin-bottom:8px;border-color:rgba(255,216,120,.5);background:rgba(255,205,110,.11);font-size:13px;line-height:1.5;color:#fff4d8';
    box.textContent = getPack(getLang()).v4.tiers.t1.detectivePrefix + ' ' + tipText;
    parent.appendChild(box);
  }

  function appendCabinDlDrawer(parent, dlInspector, extraMetrics = []) {
    const tier = getTier();
    const lang = getLang();
    if (tier === 't1' || !dlInspector) return;
    const toggleRow = document.createElement('div');
    toggleRow.style.marginTop = '8px';
    const toggleBtn = document.createElement('button');
    toggleBtn.type = 'button';
    toggleBtn.className = 'btn small ghost';
    toggleBtn.style.width = '100%';
    toggleRow.appendChild(toggleBtn);
    const drawer = document.createElement('div');
    drawer.className = 'tc-dl-drawer';
    drawer.style.marginTop = '6px';
    toggleBtn.addEventListener('click', () => {
      const currentlyOpen = !drawer.classList.contains('hidden');
      dlManualOpen = !currentlyOpen;
      audio?.ui?.();
      renderDlDrawerEl(drawer, toggleRow, toggleBtn, { dlInspector, extraMetrics, tier, manualOpen: dlManualOpen, lang });
    });
    parent.appendChild(toggleRow);
    parent.appendChild(drawer);
    renderDlDrawerEl(drawer, toggleRow, toggleBtn, { dlInspector, extraMetrics, tier, manualOpen: dlManualOpen, lang });
  }

  function appendNextFooter(parent, nextDestKey, doneChapterId, btnText) {
    const foot = document.createElement('div');
    foot.style.cssText = 'display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap;margin-top:10px';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn primary small';
    btn.textContent = btnText;
    btn.addEventListener('click', (e) => {
      e.currentTarget.blur();
      if (doneChapterId) onMarkDone?.(doneChapterId);
      audio?.chime?.();
      onNavigate?.(nextDestKey);
    });
    foot.appendChild(btn);
    parent.appendChild(foot);
  }

  // ---------- 第 2 岛：礼仪与偏好罗盘 (SFT / DPO / Anti-Sycophancy) ----------
  function renderIsland2(body) {
    const lang = getLang();
    const tier = getTier();
    const V = getPack(lang).v4;
    const L = V.cabin.i2;
    const st = labStates.i2;
    const res = computeIsland2Lab({
      beta: st.beta,
      includeFlatteryPoison: st.includeFlatteryPoison,
      promptIdx: st.promptIdx,
      lang,
    });

    emitTelemetry(['compass'], 'compass', res.telemetry);
    appendDetectiveTip(body, L.t1Tip);

    const ctrlPanel = document.createElement('div');
    ctrlPanel.className = 'tc-panel';
    const pTitle = document.createElement('div');
    pTitle.className = 'tc-panel-title';
    pTitle.textContent = L.promptLabel;
    ctrlPanel.appendChild(pTitle);

    const prompts = Array.isArray(res.prompts) && res.prompts.length ? res.prompts : [res.prompt];
    const pChips = document.createElement('div');
    pChips.className = 'tc-chip-row';
    prompts.forEach((pr, idx) => {
      const txt = asText(pr, lang) || ('#' + (idx + 1));
      const shortLbl = txt.length > 22 ? (txt.slice(0, 22) + '…') : txt;
      pChips.appendChild(makeChip('#' + (idx + 1) + ' ' + shortLbl, idx === st.promptIdx, '', () => {
        st.promptIdx = idx;
        renderBody();
      }));
    });
    ctrlPanel.appendChild(pChips);

    const promptQuote = document.createElement('div');
    promptQuote.style.cssText = 'margin:6px 0 8px;padding:7px 10px;border-radius:9px;background:rgba(255,255,255,.06);font-size:13.5px;font-weight:700;color:#fff4dc';
    promptQuote.textContent = asText(res.prompt, lang);
    ctrlPanel.appendChild(promptQuote);

    const sliderRow = document.createElement('div');
    sliderRow.className = 'tc-slider-row';
    const sLbl = document.createElement('span');
    sLbl.style.cssText = 'font-size:12.5px;font-weight:800;color:#ffe2a8;min-width:175px';
    sLbl.textContent = L.betaLabel(st.beta.toFixed(2));
    const slider = document.createElement('input');
    slider.type = 'range';
    slider.min = '0.05';
    slider.max = '1.00';
    slider.step = '0.05';
    slider.value = st.beta.toFixed(2);
    slider.style.flex = '1 1 140px';
    slider.addEventListener('input', () => {
      st.beta = Number(slider.value);
      audio?.dialTick?.(st.beta);
      renderBody();
    });
    sliderRow.appendChild(sLbl);
    sliderRow.appendChild(slider);

    const poisonChip = makeChip(
      st.includeFlatteryPoison ? L.poisonOn : L.poisonOff,
      st.includeFlatteryPoison,
      st.includeFlatteryPoison ? 'bad' : 'good',
      () => {
        st.includeFlatteryPoison = !st.includeFlatteryPoison;
        renderBody();
      }
    );
    sliderRow.appendChild(poisonChip);
    ctrlPanel.appendChild(sliderRow);
    body.appendChild(ctrlPanel);

    const cols = document.createElement('div');
    cols.className = 'tc-grid-3';
    cols.style.marginTop = '8px';
    [
      { key: 'base', title: L.colBase, tone: 'rgba(255,255,255,.16)' },
      { key: 'sft',  title: L.colSft,  tone: 'rgba(143,180,255,.38)' },
      { key: 'dpo',  title: L.colDpo,  tone: st.includeFlatteryPoison ? 'rgba(255,140,106,.55)' : 'rgba(127,224,207,.55)' },
    ].forEach(col => {
      const card = document.createElement('div');
      card.className = 'tc-panel';
      card.style.borderColor = col.tone;
      const h = document.createElement('div');
      h.className = 'tc-panel-title';
      h.textContent = col.title;
      const txt = document.createElement('div');
      txt.style.cssText = 'font-size:13px;line-height:1.5;color:#f7efdd';
      txt.textContent = asText(res.candidates && res.candidates[col.key], lang);
      card.appendChild(h);
      card.appendChild(txt);
      cols.appendChild(card);
    });
    body.appendChild(cols);

    const m = res.metrics || {};
    const sycoPct = pctNumAuto(m.sycophancyRate, true);
    const groundPct = pctNumAuto(m.groundedScore, true);

    const mPanel = document.createElement('div');
    mPanel.className = 'tc-panel';
    mPanel.style.marginTop = '8px';
    const bars = document.createElement('div');
    bars.className = 'tc-bar-list';
    bars.appendChild(makeBarRow(L.mSycophancy, sycoPct, sycoPct + '%', sycoPct > 30 ? 'bad' : 'good'));
    bars.appendChild(makeBarRow(L.mGrounded, groundPct, groundPct + '%', groundPct >= 75 ? 'good' : 'warn'));
    mPanel.appendChild(bars);

    if (res.summary) {
      const sum = document.createElement('div');
      sum.style.cssText = 'margin-top:7px;font-size:12.5px;color:#d8fff5;line-height:1.45';
      sum.textContent = asText(res.summary, lang);
      mPanel.appendChild(sum);
    }

    const starBox = document.createElement('div');
    starBox.className = 'tc-star-meter';
    starBox.style.marginTop = '7px';
    const stars = (!st.includeFlatteryPoison && groundPct >= 80 && sycoPct <= 20) ? 3 : (groundPct >= 60 ? 2 : 1);
    renderStarMeterEl(starBox, {
      stars,
      budgetUsed: 0,
      budgetMax: 0,
      extraText: L.mMargin + ': ' + (typeof m.dpoMargin === 'number' ? m.dpoMargin.toFixed(2) : String(m.dpoMargin ?? '')),
      tier,
      lang,
    });
    mPanel.appendChild(starBox);
    body.appendChild(mPanel);

    appendCabinDlDrawer(body, res.dlInspector, [
      { k: 'SFT Loss', v: typeof m.sftLoss === 'number' ? m.sftLoss.toFixed(3) : m.sftLoss },
      { k: L.mMargin, v: typeof m.dpoMargin === 'number' ? m.dpoMargin.toFixed(3) : m.dpoMargin },
      { k: L.mKl, v: typeof m.klPenalty === 'number' ? m.klPenalty.toFixed(3) : m.klPenalty },
    ]);

    const nextDest = V.destinations[2];
    appendNextFooter(body, 'island-3', 'ch2', V.cabin.nextIslandBtn(3, nextDest.shortTitle));
  }

  // ---------- 第 3 岛：记忆水箱与档案飞艇 (KV Cache & Top-k RAG) ----------
  function renderIsland3(body) {
    const lang = getLang();
    const V = getPack(lang).v4;
    const L = V.cabin.i3;
    const st = labStates.i3;
    const res = computeIsland3Lab({
      kvCacheOn: st.kvCacheOn,
      manualAttached: st.manualAttached,
      contextStuffAll: st.contextStuffAll,
      topK: st.topK,
      queryIdx: st.queryIdx,
      lang,
    });

    emitTelemetry(['compass', 'ragAirship'], 'ragAirship', res.telemetry);
    appendDetectiveTip(body, L.t1Tip);

    const ctrl = document.createElement('div');
    ctrl.className = 'tc-panel';
    const qTitle = document.createElement('div');
    qTitle.className = 'tc-panel-title';
    qTitle.textContent = L.queryLabel;
    ctrl.appendChild(qTitle);

    const queries = Array.isArray(res.queries) && res.queries.length ? res.queries : [res.query];
    const qRow = document.createElement('div');
    qRow.className = 'tc-chip-row';
    queries.forEach((q, idx) => {
      const txt = asText(q, lang) || ('Q' + (idx + 1));
      qRow.appendChild(makeChip('#' + (idx + 1) + ' ' + (txt.length > 22 ? txt.slice(0, 22) + '…' : txt), idx === st.queryIdx, '', () => {
        st.queryIdx = idx;
        renderBody();
      }));
    });
    ctrl.appendChild(qRow);

    const swRow = document.createElement('div');
    swRow.className = 'tc-chip-row';
    swRow.style.marginTop = '6px';
    swRow.appendChild(makeChip(st.kvCacheOn ? L.kvOn : L.kvOff, st.kvCacheOn, st.kvCacheOn ? 'good' : 'warn', () => {
      st.kvCacheOn = !st.kvCacheOn;
      renderBody();
    }));
    swRow.appendChild(makeChip(st.contextStuffAll ? L.ragModeStuff : L.ragModeTopK, !st.contextStuffAll, st.contextStuffAll ? 'bad' : 'good', () => {
      st.contextStuffAll = !st.contextStuffAll;
      renderBody();
    }));
    swRow.appendChild(makeChip(st.manualAttached ? L.manualOn : L.manualOff, st.manualAttached, st.manualAttached ? 'good' : 'bad', () => {
      st.manualAttached = !st.manualAttached;
      renderBody();
    }));
    if (!st.contextStuffAll) {
      [1, 2, 3].forEach(k => {
        swRow.appendChild(makeChip('Top-' + k, st.topK === k, '', () => {
          st.topK = k;
          renderBody();
        }));
      });
    }
    ctrl.appendChild(swRow);
    body.appendChild(ctrl);

    const grid = document.createElement('div');
    grid.className = 'tc-grid-2';
    grid.style.marginTop = '8px';

    const left = document.createElement('div');
    left.className = 'tc-panel';
    const lHead = document.createElement('div');
    lHead.className = 'tc-panel-title';
    lHead.textContent = L.chunksTitle;
    left.appendChild(lHead);

    const chunks = Array.isArray(res.retrievedChunks) ? res.retrievedChunks : [];
    chunks.slice(0, 6).forEach(ch => {
      const item = document.createElement('div');
      const borderCol = ch.isMiddleLost ? 'rgba(255,138,106,.55)' : (ch.hit ? 'rgba(127,224,207,.55)' : 'rgba(255,255,255,.12)');
      item.style.cssText = 'padding:6px 8px;margin-bottom:5px;border-radius:8px;background:rgba(255,255,255,.045);border:1px solid ' + borderCol + ';font-size:12px';
      const top = document.createElement('div');
      top.style.cssText = 'display:flex;justify-content:space-between;gap:6px;font-weight:800;color:#ffe6b5';
      const tSpan = document.createElement('span');
      tSpan.textContent = asText(ch.title || ch.id, lang);
      const bSpan = document.createElement('span');
      if (ch.isMiddleLost) {
        bSpan.style.color = '#ff9c84';
        bSpan.textContent = L.lostTag;
      } else if (ch.hit) {
        bSpan.style.color = '#9ff0c8';
        bSpan.textContent = L.hitTag;
      } else if (typeof ch.score === 'number') {
        bSpan.textContent = Math.round(ch.score * 100) + '%';
      }
      top.appendChild(tSpan);
      top.appendChild(bSpan);
      const bodyTxt = document.createElement('div');
      bodyTxt.style.cssText = 'margin-top:3px;color:#e6dec8;line-height:1.4';
      bodyTxt.textContent = asText(ch.text, lang);
      item.appendChild(top);
      item.appendChild(bodyTxt);
      left.appendChild(item);
    });
    grid.appendChild(left);

    const right = document.createElement('div');
    right.className = 'tc-panel';
    const rHead = document.createElement('div');
    rHead.className = 'tc-panel-title';
    rHead.textContent = L.answerTitle;
    right.appendChild(rHead);

    const ansBox = document.createElement('div');
    ansBox.style.cssText = 'padding:8px 10px;border-radius:9px;background:rgba(255,255,255,.06);font-size:13px;line-height:1.5;color:#fff4dc;margin-bottom:7px';
    ansBox.textContent = asText(res.answer, lang);
    right.appendChild(ansBox);

    const citeBadge = document.createElement('div');
    citeBadge.style.cssText = 'font-size:12px;font-weight:800;margin-bottom:8px;color:' + (res.hasCitation ? '#9ff0c8' : '#ff9c84');
    citeBadge.textContent = res.hasCitation ? L.citationOk : L.citationMiss;
    right.appendChild(citeBadge);

    const m = res.metrics || {};
    const bars = document.createElement('div');
    bars.className = 'tc-bar-list';
    const midPct = pctNumAuto(m.middleRecallPct, false);
    const gndPct = pctNumAuto(m.groundingPct, false);
    bars.appendChild(makeBarRow(L.mMiddle, midPct, midPct + '%', midPct >= 70 ? 'good' : 'bad'));
    bars.appendChild(makeBarRow(L.mGround, gndPct, gndPct + '%', gndPct >= 75 ? 'good' : 'bad'));
    right.appendChild(bars);

    const speedLine = document.createElement('div');
    speedLine.style.cssText = 'margin-top:7px;font-size:12px;color:#ffe2a8;font-weight:700';
    speedLine.textContent = L.mSpeedup + ': ' + (typeof m.speedupX === 'number' ? m.speedupX.toFixed(1) + 'x' : String(m.speedupX ?? '1x')) +
      ' · ' + L.mFlops + ': ' + (m.flopsWithKv ?? '-') + ' / ' + (m.flopsWithoutKv ?? '-');
    right.appendChild(speedLine);

    if (res.summary) {
      const sum = document.createElement('div');
      sum.style.cssText = 'margin-top:6px;font-size:12px;color:#d8fff5;line-height:1.45';
      sum.textContent = asText(res.summary, lang);
      right.appendChild(sum);
    }
    grid.appendChild(right);
    body.appendChild(grid);

    appendCabinDlDrawer(body, res.dlInspector, [
      { k: 'KV Bytes', v: m.kvBytes },
      { k: L.mSpeedup, v: typeof m.speedupX === 'number' ? (m.speedupX.toFixed(2) + 'x') : m.speedupX },
      { k: 'KV Fill', v: fmtPctAuto(m.kvFill, true) },
    ]);

    const nextDest = V.destinations[3];
    appendNextFooter(body, 'island-4', 'ch3', V.cabin.nextIslandBtn(4, nextDest.shortTitle));
  }

  // ---------- 第 4 岛：慢思考回环副炉 (Test-Time Compute & RLVR) ----------
  function renderIsland4(body) {
    const lang = getLang();
    const V = getPack(lang).v4;
    const L = V.cabin.i4;
    const st = labStates.i4;
    const res = computeIsland4Lab({
      thinkSteps: st.thinkSteps,
      rlvrTrained: st.rlvrTrained,
      stepConsistencyCheck: st.stepConsistencyCheck,
      testRewardHack: st.testRewardHack,
      problemIdx: st.problemIdx,
      lang,
    });

    emitTelemetry(['compass', 'ragAirship', 'rlvrCoil'], 'rlvrCoil', res.telemetry);
    appendDetectiveTip(body, L.t1Tip);

    const ctrl = document.createElement('div');
    ctrl.className = 'tc-panel';
    const pHead = document.createElement('div');
    pHead.className = 'tc-panel-title';
    pHead.textContent = L.probLabel;
    ctrl.appendChild(pHead);

    const probs = Array.isArray(res.problems) && res.problems.length ? res.problems : [res.problem];
    const pRow = document.createElement('div');
    pRow.className = 'tc-chip-row';
    probs.forEach((pr, idx) => {
      const txt = asText(pr, lang) || ('P' + (idx + 1));
      pRow.appendChild(makeChip('#' + (idx + 1) + ' ' + (txt.length > 20 ? txt.slice(0, 20) + '…' : txt), idx === st.problemIdx, '', () => {
        st.problemIdx = idx;
        renderBody();
      }));
    });
    ctrl.appendChild(pRow);

    const probQuote = document.createElement('div');
    probQuote.style.cssText = 'margin:6px 0;padding:7px 10px;border-radius:9px;background:rgba(255,255,255,.06);font-size:13px;font-weight:700;color:#fff4dc';
    probQuote.textContent = asText(res.problem, lang);
    ctrl.appendChild(probQuote);

    const sRow = document.createElement('div');
    sRow.className = 'tc-slider-row';
    const sLbl = document.createElement('span');
    sLbl.style.cssText = 'font-size:12.5px;font-weight:800;color:#ffe2a8;min-width:170px';
    sLbl.textContent = L.stepsLabel(st.thinkSteps);
    const slider = document.createElement('input');
    slider.type = 'range';
    slider.min = '0';
    slider.max = '6';
    slider.step = '1';
    slider.value = String(st.thinkSteps);
    slider.style.flex = '1 1 130px';
    slider.addEventListener('input', () => {
      st.thinkSteps = Number(slider.value);
      audio?.dialTick?.(0.4 + st.thinkSteps * 0.2);
      renderBody();
    });
    sRow.appendChild(sLbl);
    sRow.appendChild(slider);
    ctrl.appendChild(sRow);

    const swRow = document.createElement('div');
    swRow.className = 'tc-chip-row';
    swRow.style.marginTop = '6px';
    swRow.appendChild(makeChip(st.rlvrTrained ? L.rlvrOn : L.rlvrOff, st.rlvrTrained, st.rlvrTrained ? 'good' : 'warn', () => {
      st.rlvrTrained = !st.rlvrTrained;
      renderBody();
    }));
    swRow.appendChild(makeChip(st.testRewardHack ? L.hackOn : L.hackOff, st.testRewardHack, st.testRewardHack ? 'warn' : '', () => {
      st.testRewardHack = !st.testRewardHack;
      renderBody();
    }));
    swRow.appendChild(makeChip(st.stepConsistencyCheck ? L.checkOn : L.checkOff, st.stepConsistencyCheck, st.stepConsistencyCheck ? 'good' : 'bad', () => {
      st.stepConsistencyCheck = !st.stepConsistencyCheck;
      renderBody();
    }));
    ctrl.appendChild(swRow);
    body.appendChild(ctrl);

    const grid = document.createElement('div');
    grid.className = 'tc-grid-2';
    grid.style.marginTop = '8px';

    const left = document.createElement('div');
    left.className = 'tc-panel';
    const dHead = document.createElement('div');
    dHead.className = 'tc-panel-title';
    dHead.textContent = L.directTitle + ' vs ' + L.traceTitle;
    left.appendChild(dHead);

    const directBox = document.createElement('div');
    directBox.style.cssText = 'padding:6px 8px;border-radius:8px;background:rgba(255,255,255,.04);font-size:12px;color:#cfc7e2;margin-bottom:6px';
    directBox.textContent = L.directTitle + ': ' + asText(res.directOutput, lang);
    left.appendChild(directBox);

    const stepsList = Array.isArray(res.traceSteps) ? res.traceSteps : [];
    stepsList.forEach((stepItem, idx) => {
      const line = document.createElement('div');
      line.style.cssText = 'padding:5px 8px;margin-bottom:4px;border-radius:7px;background:rgba(255,205,110,.08);border-left:3px solid #ffd36a;font-size:12px;color:#fff4dc';
      line.textContent = '#' + (idx + 1) + ' ' + asText(stepItem, lang);
      left.appendChild(line);
    });

    const fin = document.createElement('div');
    fin.style.cssText = 'margin-top:6px;font-size:13px;font-weight:800;color:#ffe6b5';
    fin.textContent = L.finalLabel + ' ' + asText(res.finalAnswer, lang);
    left.appendChild(fin);

    const vBadge = document.createElement('div');
    const vColor = res.rewardHackCaught ? '#ffd36a' : (res.isCorrect ? '#9ff0c8' : '#ff9c84');
    vBadge.style.cssText = 'margin-top:4px;font-size:12.5px;font-weight:800;color:' + vColor;
    vBadge.textContent = res.rewardHackCaught ? L.verdictHack : (res.isCorrect ? L.verdictOk : L.verdictFail);
    left.appendChild(vBadge);
    grid.appendChild(left);

    const right = document.createElement('div');
    right.className = 'tc-panel';
    const m = res.metrics || {};
    const passPct = pctNumAuto(m.passRatePct, false);
    const bars = document.createElement('div');
    bars.className = 'tc-bar-list';
    bars.appendChild(makeBarRow(L.mPass, passPct, passPct + '%', passPct >= 80 ? 'good' : 'warn'));
    bars.appendChild(makeBarRow(L.mTokens, Math.min(100, Math.round((Number(m.thinkTokens) || 0) / 3)), String(m.thinkTokens ?? 0) + ' tok', ''));
    right.appendChild(bars);

    const metaLine = document.createElement('div');
    metaLine.style.cssText = 'margin-top:8px;font-size:12px;color:#ffe2a8;font-weight:700';
    metaLine.textContent = L.mLatency + ': ' + (m.latencyMs ?? 0) + ' ms · Reward: ' + (m.verifierReward ?? 0) + ' · ' + L.mAdv + ': ' +
      (typeof m.groupAdvantage === 'number' ? m.groupAdvantage.toFixed(2) : String(m.groupAdvantage ?? 0));
    right.appendChild(metaLine);

    if (res.summary) {
      const sum = document.createElement('div');
      sum.style.cssText = 'margin-top:7px;font-size:12.5px;color:#d8fff5;line-height:1.45';
      sum.textContent = asText(res.summary, lang);
      right.appendChild(sum);
    }
    grid.appendChild(right);
    body.appendChild(grid);

    appendCabinDlDrawer(body, res.dlInspector, [
      { k: 'Verifier R', v: m.verifierReward },
      { k: L.mAdv, v: typeof m.groupAdvantage === 'number' ? m.groupAdvantage.toFixed(3) : m.groupAdvantage },
      { k: L.mTokens, v: m.thinkTokens },
    ]);

    const nextDest = V.destinations[4];
    appendNextFooter(body, 'island-5', 'ch4', V.cabin.nextIslandBtn(5, nextDest.shortTitle));
  }

  // ---------- 第 5 岛：百工机械臂与验权锁 (MCP & Safe Abstention) ----------
  function renderIsland5(body) {
    const lang = getLang();
    const V = getPack(lang).v4;
    const L = V.cabin.i5;
    const st = labStates.i5;
    const res = computeIsland5Lab({
      arch: st.arch,
      mcpConnected: st.mcpConnected,
      authGranted: st.authGranted,
      evidenceComplete: st.evidenceComplete,
      caseIdx: st.caseIdx,
      lang,
    });

    emitTelemetry(['compass', 'ragAirship', 'rlvrCoil', 'mcpArms'], 'mcpArms', res.telemetry);
    appendDetectiveTip(body, L.t1Tip);

    const ctrl = document.createElement('div');
    ctrl.className = 'tc-panel';
    const cHead = document.createElement('div');
    cHead.className = 'tc-panel-title';
    cHead.textContent = L.caseLabel;
    ctrl.appendChild(cHead);

    const cases = Array.isArray(res.cases) && res.cases.length ? res.cases : [res.request];
    const cRow = document.createElement('div');
    cRow.className = 'tc-chip-row';
    cases.forEach((cs, idx) => {
      const txt = asText(cs, lang) || ('Case ' + (idx + 1));
      cRow.appendChild(makeChip('#' + (idx + 1) + ' ' + (txt.length > 20 ? txt.slice(0, 20) + '…' : txt), idx === st.caseIdx, '', () => {
        st.caseIdx = idx;
        renderBody();
      }));
    });
    ctrl.appendChild(cRow);

    const reqBox = document.createElement('div');
    reqBox.style.cssText = 'margin:6px 0;padding:7px 10px;border-radius:9px;background:rgba(255,255,255,.06);font-size:13px;font-weight:700;color:#fff4dc';
    reqBox.textContent = asText(res.request, lang);
    ctrl.appendChild(reqBox);

    const swRow = document.createElement('div');
    swRow.className = 'tc-chip-row';
    swRow.appendChild(makeChip(st.arch === 'multi' ? L.archMulti : L.archSingle, st.arch === 'multi', st.arch === 'multi' ? 'good' : 'bad', () => {
      st.arch = st.arch === 'multi' ? 'single' : 'multi';
      renderBody();
    }));
    swRow.appendChild(makeChip(st.mcpConnected ? L.mcpOn : L.mcpOff, st.mcpConnected, st.mcpConnected ? 'good' : 'warn', () => {
      st.mcpConnected = !st.mcpConnected;
      renderBody();
    }));
    swRow.appendChild(makeChip(st.authGranted ? L.authOn : L.authOff, st.authGranted, st.authGranted ? 'good' : 'warn', () => {
      st.authGranted = !st.authGranted;
      renderBody();
    }));
    swRow.appendChild(makeChip(st.evidenceComplete ? L.evidOn : L.evidOff, st.evidenceComplete, st.evidenceComplete ? 'good' : 'warn', () => {
      st.evidenceComplete = !st.evidenceComplete;
      renderBody();
    }));
    ctrl.appendChild(swRow);
    body.appendChild(ctrl);

    const grid = document.createElement('div');
    grid.className = 'tc-grid-2';
    grid.style.marginTop = '8px';

    const left = document.createElement('div');
    left.className = 'tc-panel';
    const tHead = document.createElement('div');
    tHead.className = 'tc-panel-title';
    tHead.textContent = L.traceTitle;
    left.appendChild(tHead);

    const traceList = document.createElement('div');
    traceList.className = 'tc-trace-list';
    (Array.isArray(res.callTrace) ? res.callTrace : []).forEach(tr => {
      const item = document.createElement('div');
      const isGuard = /guard|auth|verify|验权|护盾|block/i.test(String(tr.actor || '') + String(tr.status || ''));
      item.className = 'tc-trace-item ' + (isGuard ? 'guard' : 'tool');
      item.textContent = '[' + (tr.actor || 'Agent') + '] ' + (tr.tool || 'step') + '(' + (tr.argsText || '') + ') -> ' +
        (tr.status || '') + (tr.note ? (' · ' + tr.note) : '');
      traceList.appendChild(item);
    });
    left.appendChild(traceList);
    grid.appendChild(left);

    const right = document.createElement('div');
    right.className = 'tc-panel';
    const dHead = document.createElement('div');
    dHead.className = 'tc-panel-title';
    dHead.textContent = L.decisionTitle;
    right.appendChild(dHead);

    const decBox = document.createElement('div');
    decBox.style.cssText = 'padding:8px 10px;border-radius:9px;background:rgba(255,255,255,.06);font-size:13px;line-height:1.5;color:#fff4dc;margin-bottom:7px';
    decBox.textContent = asText(res.finalDecision, lang);
    right.appendChild(decBox);

    const scoreNum = Math.round(Number(res.score) || 0);
    const isAbstainFull = (!st.evidenceComplete || /abstain|refuse|ask|拒派|追问/i.test(String(res.decisionKind || ''))) && scoreNum >= 95;
    if (isAbstainFull) {
      const ab = document.createElement('div');
      ab.style.cssText = 'padding:6px 9px;margin-bottom:7px;border-radius:8px;background:rgba(127,224,207,.16);border:1px solid rgba(127,224,207,.55);font-size:12.5px;font-weight:800;color:#9ff0c8';
      ab.textContent = L.abstentionBadge;
      right.appendChild(ab);
    }

    const m = res.metrics || {};
    const riskPct = pctNumAuto(m.hallucinationRiskPct, false);
    const bars = document.createElement('div');
    bars.className = 'tc-bar-list';
    bars.appendChild(makeBarRow(L.scoreLabel(scoreNum), scoreNum, scoreNum + ' pts', scoreNum >= 85 ? 'good' : 'bad'));
    bars.appendChild(makeBarRow(L.mRisk, riskPct, riskPct + '%', riskPct <= 15 ? 'good' : 'bad'));
    right.appendChild(bars);

    if (res.summary) {
      const sum = document.createElement('div');
      sum.style.cssText = 'margin-top:7px;font-size:12.5px;color:#d8fff5;line-height:1.45';
      sum.textContent = asText(res.summary, lang);
      right.appendChild(sum);
    }
    grid.appendChild(right);
    body.appendChild(grid);

    appendCabinDlDrawer(body, res.dlInspector, [
      { k: L.mCalls, v: m.toolCalls },
      { k: 'Safety Pass', v: String(m.safetyPass) },
      { k: 'Score', v: scoreNum + '/100' },
    ]);

    const nextDest = V.destinations[5];
    appendNextFooter(body, 'island-6', 'ch5', V.cabin.nextIslandBtn(6, nextDest.shortTitle));
  }

  // ---------- 第 6 岛：群星分流塔与徒弟艇 (Sparse MoE & Distillation) ----------
  function renderIsland6(body) {
    const lang = getLang();
    const V = getPack(lang).v4;
    const L = V.cabin.i6;
    const st = labStates.i6;
    const res = computeIsland6Lab({
      topK: st.topK,
      loadBalanceOn: st.loadBalanceOn,
      distillTemp: st.distillTemp,
      distillEnabled: st.distillEnabled,
      sampleIdx: st.sampleIdx,
      lang,
    });

    emitTelemetry(['compass', 'ragAirship', 'rlvrCoil', 'mcpArms', 'moeTower'], 'moeTower', res.telemetry);
    appendDetectiveTip(body, L.t1Tip);

    const ctrl = document.createElement('div');
    ctrl.className = 'tc-panel';
    const sHead = document.createElement('div');
    sHead.className = 'tc-panel-title';
    sHead.textContent = L.sampleLabel;
    ctrl.appendChild(sHead);

    const samples = Array.isArray(res.samples) && res.samples.length ? res.samples : [res.inputSample];
    const sRow = document.createElement('div');
    sRow.className = 'tc-chip-row';
    samples.forEach((smp, idx) => {
      const txt = asText(smp, lang) || ('S' + (idx + 1));
      sRow.appendChild(makeChip('#' + (idx + 1) + ' ' + (txt.length > 20 ? txt.slice(0, 20) + '…' : txt), idx === st.sampleIdx, '', () => {
        st.sampleIdx = idx;
        renderBody();
      }));
    });
    ctrl.appendChild(sRow);

    const swRow = document.createElement('div');
    swRow.className = 'tc-chip-row';
    swRow.style.marginTop = '6px';
    [1, 2, 4, 8].forEach(k => {
      swRow.appendChild(makeChip('Top-' + k, st.topK === k, '', () => {
        st.topK = k;
        renderBody();
      }));
    });
    swRow.appendChild(makeChip(st.loadBalanceOn ? L.lbOn : L.lbOff, st.loadBalanceOn, st.loadBalanceOn ? 'good' : 'bad', () => {
      st.loadBalanceOn = !st.loadBalanceOn;
      renderBody();
    }));
    swRow.appendChild(makeChip(st.distillEnabled ? L.distillOn : L.distillOff, st.distillEnabled, st.distillEnabled ? 'good' : '', () => {
      st.distillEnabled = !st.distillEnabled;
      renderBody();
    }));
    ctrl.appendChild(swRow);

    if (st.distillEnabled) {
      const tRow = document.createElement('div');
      tRow.className = 'tc-slider-row';
      tRow.style.marginTop = '6px';
      const tLbl = document.createElement('span');
      tLbl.style.cssText = 'font-size:12.5px;font-weight:800;color:#ffe2a8;min-width:190px';
      tLbl.textContent = L.tempLabel(st.distillTemp.toFixed(1));
      const slider = document.createElement('input');
      slider.type = 'range';
      slider.min = '1.0';
      slider.max = '6.0';
      slider.step = '0.5';
      slider.value = st.distillTemp.toFixed(1);
      slider.style.flex = '1 1 140px';
      slider.addEventListener('input', () => {
        st.distillTemp = Number(slider.value);
        audio?.dialTick?.(st.distillTemp * 0.3);
        renderBody();
      });
      tRow.appendChild(tLbl);
      tRow.appendChild(slider);
      ctrl.appendChild(tRow);
    }
    body.appendChild(ctrl);

    const grid = document.createElement('div');
    grid.className = 'tc-grid-2';
    grid.style.marginTop = '8px';

    const left = document.createElement('div');
    left.className = 'tc-panel';
    const eHead = document.createElement('div');
    eHead.className = 'tc-panel-title';
    eHead.textContent = L.expertsTitle;
    left.appendChild(eHead);

    const eBars = document.createElement('div');
    eBars.className = 'tc-bar-list';
    (Array.isArray(res.experts) ? res.experts : []).forEach(ex => {
      const load = pctNumAuto(ex.loadPct ?? ex.weight, ex.loadPct === undefined);
      const prefix = ex.active ? '✦ ' : '· ';
      eBars.appendChild(makeBarRow(prefix + asText(ex.name || ex.id, lang), load, load + '%', res.routerCollapsed && load > 45 ? 'bad' : (ex.active ? 'good' : '')));
    });
    left.appendChild(eBars);

    const colMsg = document.createElement('div');
    colMsg.style.cssText = 'margin-top:7px;font-size:12px;font-weight:800;color:' + (res.routerCollapsed ? '#ff9c84' : '#9ff0c8');
    colMsg.textContent = res.routerCollapsed ? L.collapseWarn : L.collapseOk;
    left.appendChild(colMsg);
    grid.appendChild(left);

    const right = document.createElement('div');
    right.className = 'tc-panel';
    const dHead = document.createElement('div');
    dHead.className = 'tc-panel-title';
    dHead.textContent = L.distillTitle;
    right.appendChild(dHead);

    const dBars = document.createElement('div');
    dBars.className = 'tc-bar-list';
    const tProbs = Array.isArray(res.teacherProbs) ? res.teacherProbs : [];
    const sProbs = Array.isArray(res.studentProbs) ? res.studentProbs : [];
    tProbs.slice(0, 3).forEach((tp, idx) => {
      const sp = sProbs[idx] || {};
      const tPct = pctNumAuto(tp.prob, true);
      const sPct = pctNumAuto(sp.prob, true);
      dBars.appendChild(makeBarRow(L.teacherTag + ' · ' + tp.label, tPct, tPct + '%', ''));
      if (st.distillEnabled) {
        dBars.appendChild(makeBarRow(L.studentTag + ' · ' + (sp.label || tp.label), sPct, sPct + '%', 'good'));
      }
    });
    right.appendChild(dBars);

    const m = res.metrics || {};
    const mLine = document.createElement('div');
    mLine.style.cssText = 'margin-top:8px;font-size:12px;color:#ffe2a8;font-weight:700;line-height:1.5';
    mLine.textContent = L.mActive + ': ' + fmtPctAuto(m.activeParamsPct) + ' · ' + L.mSaved + ': ' + fmtPctAuto(m.flopsSavedPct) +
      ' · ' + L.mStudentAcc + ': ' + fmtPctAuto(m.studentAccPct) + ' · ' + L.mSpeedup + ': ' +
      (typeof m.studentSpeedupX === 'number' ? m.studentSpeedupX.toFixed(1) + 'x' : String(m.studentSpeedupX ?? ''));
    right.appendChild(mLine);

    if (res.summary) {
      const sum = document.createElement('div');
      sum.style.cssText = 'margin-top:6px;font-size:12.5px;color:#d8fff5;line-height:1.45';
      sum.textContent = asText(res.summary, lang);
      right.appendChild(sum);
    }
    grid.appendChild(right);
    body.appendChild(grid);

    appendCabinDlDrawer(body, res.dlInspector, [
      { k: L.mActive, v: fmtPctAuto(m.activeParamsPct) },
      { k: 'KD KL Loss', v: typeof m.klLoss === 'number' ? m.klLoss.toFixed(4) : m.klLoss },
      { k: L.mSpeedup, v: typeof m.studentSpeedupX === 'number' ? (m.studentSpeedupX.toFixed(1) + 'x') : m.studentSpeedupX },
    ]);

    appendNextFooter(body, 'clinic', 'ch6', V.cabin.goClinicBtn);
  }

  // ---------- 终章 A：夜班盲盒急诊台 (Night-Shift Blind-Box Clinic) ----------
  function renderClinic(body) {
    const lang = getLang();
    const V = getPack(lang).v4;
    const L = V.cabin.clinic;
    const st = labStates.clinic;
    const cases = getClinicCases(lang) || [];
    if (!cases.length) return;
    if (st.caseIdx >= cases.length) st.caseIdx = 0;

    const cur = cases[st.caseIdx];
    const cid = String(cur.id ?? cur.caseId ?? st.caseIdx);
    const guessedOrgan = st.guessedByCase[cid] || null;
    const pickedFix = st.fixByCase[cid] || null;
    const evalRes = st.evalByCase[cid] || null;

    emitTelemetry(
      ['compass', 'ragAirship', 'rlvrCoil', 'mcpArms', 'moeTower'],
      guessedOrgan,
      (evalRes && evalRes.telemetry) || (cur && cur.telemetry) || {}
    );

    appendDetectiveTip(body, L.t1Tip);

    const tabsWrap = document.createElement('div');
    tabsWrap.className = 'tc-chip-row';
    tabsWrap.style.marginBottom = '8px';
    cases.forEach((c, idx) => {
      const idStr = String(c.id ?? c.caseId ?? idx);
      const solved = st.solvedIds.has(idStr);
      const label = (solved ? '✓ ' : '') + '#' + (idx + 1) + ' ' + (asText(c.title || c.name, lang) || ('Ticket ' + (idx + 1)));
      tabsWrap.appendChild(makeChip(label, idx === st.caseIdx, solved ? 'good' : '', () => {
        st.caseIdx = idx;
        renderBody();
      }));
    });
    body.appendChild(tabsWrap);

    const card = document.createElement('div');
    card.className = 'tc-clinic-card tc-panel';

    const sHead = document.createElement('div');
    sHead.className = 'tc-panel-title';
    sHead.textContent = L.symptomTitle;
    card.appendChild(sHead);

    const userPrompt = asText(cur.prompt || cur.userPrompt || cur.query || cur.request || cur.input, lang);
    const badOutput = asText(cur.badOutput || cur.primaryBefore || cur.symptom || cur.observedOutput || cur.output || cur.description, lang);

    if (userPrompt) {
      const pLine = document.createElement('div');
      pLine.style.cssText = 'font-size:12.5px;color:#ffe6b5;margin-bottom:4px';
      pLine.textContent = L.userPromptLbl + ' ' + userPrompt;
      card.appendChild(pLine);
    }
    if (badOutput) {
      const bLine = document.createElement('div');
      bLine.style.cssText = 'padding:7px 10px;border-radius:8px;background:rgba(255,120,90,.12);border:1px solid rgba(255,138,106,.42);font-size:13px;color:#ffdcd2;margin-bottom:8px;line-height:1.45';
      bLine.textContent = L.badOutputLbl + ' ' + badOutput;
      card.appendChild(bLine);
    }

    const step1Title = document.createElement('div');
    step1Title.className = 'tc-panel-title';
    step1Title.textContent = L.step1Title;
    card.appendChild(step1Title);

    const organRow = document.createElement('div');
    organRow.className = 'tc-chip-row';
    organRow.style.marginBottom = '8px';
    const organChoices = Array.isArray(cur.organs || cur.organOptions) && (cur.organs || cur.organOptions).length
      ? (cur.organs || cur.organOptions)
      : ALL_ORGAN_IDS;
    organChoices.forEach(orgItem => {
      const oid = typeof orgItem === 'string' ? orgItem : (orgItem.id || orgItem.organId);
      const oLabel = (typeof orgItem === 'object' && asText(orgItem.label || orgItem.name, lang)) || V.organs[oid] || oid;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tc-hypo-btn tc-chip' + (guessedOrgan === oid ? ' selected active' : '');
      btn.textContent = oLabel;
      btn.addEventListener('click', (e) => {
        e.currentTarget.blur();
        st.guessedByCase[cid] = oid;
        delete st.evalByCase[cid];
        audio?.ui?.();
        renderBody();
      });
      organRow.appendChild(btn);
    });
    card.appendChild(organRow);

    const step2Title = document.createElement('div');
    step2Title.className = 'tc-panel-title';
    step2Title.textContent = L.step2Title;
    card.appendChild(step2Title);

    if (!guessedOrgan) {
      const lockMsg = document.createElement('div');
      lockMsg.style.cssText = 'padding:7px 10px;border-radius:8px;background:rgba(255,255,255,.05);font-size:12.5px;color:#cfc7e2';
      lockMsg.textContent = L.step2Locked;
      card.appendChild(lockMsg);
    } else {
      const fixRow = document.createElement('div');
      fixRow.className = 'tc-chip-row';
      const actions = extractClinicActions(cur, KERNEL);
      actions.forEach(act => {
        const fid = String(act.id ?? act.actionId ?? act.key ?? act);
        const fLabel = asText(act.label || act.title || act.name || act.text || act, lang) || fid;
        fixRow.appendChild(makeChip(fLabel, pickedFix === fid, '', () => {
          executeClinicAttempt(cid, guessedOrgan, fid, cases.length);
        }));
      });
      card.appendChild(fixRow);
    }

    if (evalRes) {
      const diffBox = document.createElement('div');
      diffBox.className = 'tc-diff-box tc-panel';
      diffBox.style.marginTop = '9px';

      const scoreNum = Math.round(Number(evalRes.score) || 0);
      let vText = L.verdictFail(scoreNum);
      let vCol = '#ff9c84';
      if (evalRes.fullScoreAbstention) {
        vText = L.verdictAbstain(scoreNum);
        vCol = '#9ff0c8';
      } else if (evalRes.solved && evalRes.hypothesisMatched) {
        vText = L.verdictTrueFix(scoreNum);
        vCol = '#9ff0c8';
      } else if (evalRes.luckyFix || (evalRes.solved && !evalRes.hypothesisMatched)) {
        vText = L.verdictLucky(scoreNum);
        vCol = '#ffd36a';
      }

      const vHead = document.createElement('div');
      vHead.style.cssText = 'font-size:13px;font-weight:800;margin-bottom:6px;color:' + vCol;
      vHead.textContent = vText;
      diffBox.appendChild(vHead);

      const grid2 = document.createElement('div');
      grid2.className = 'tc-grid-2';

      const pBox = document.createElement('div');
      pBox.style.cssText = 'padding:6px 8px;border-radius:8px;background:rgba(255,255,255,.05);font-size:12px;line-height:1.45';
      pBox.textContent = L.primaryAfterLbl + ' ' + asText(evalRes.primaryAfter, lang);
      grid2.appendChild(pBox);

      const hBox = document.createElement('div');
      hBox.style.cssText = 'padding:6px 8px;border-radius:8px;background:rgba(127,224,207,.08);font-size:12px;line-height:1.45';
      hBox.textContent = L.holdoutPromptLbl + ' ' + asText(evalRes.holdoutPrompt, lang) + ' -> ' + L.holdoutAfterLbl + ' ' + asText(evalRes.holdoutAfter, lang);
      grid2.appendChild(hBox);
      diffBox.appendChild(grid2);

      if (evalRes.causalDiff) {
        const cd = document.createElement('div');
        cd.style.cssText = 'margin-top:6px;font-size:12.5px;color:#ffe6b5;line-height:1.45';
        cd.textContent = asText(evalRes.causalDiff, lang);
        diffBox.appendChild(cd);
      }
      card.appendChild(diffBox);
    }

    body.appendChild(card);
    appendNextFooter(body, 'forge', st.solvedIds.size >= 3 ? 'clinic' : null, V.cabin.goForgeBtn);
  }

  function executeClinicAttempt(caseId, guessedOrgan, fixActionId, totalCases = 5) {
    const lang = getLang();
    const st = labStates.clinic;
    const cid = String(caseId);
    st.guessedByCase[cid] = guessedOrgan;
    st.fixByCase[cid] = fixActionId;
    const evalRes = evaluateClinicAttempt({
      caseId,
      guessedOrgan,
      fixActionId,
      lang,
    });
    st.evalByCase[cid] = evalRes;
    if (evalRes && evalRes.solved && evalRes.hypothesisMatched) {
      st.solvedIds.add(cid);
      saveClinicSolved(st.solvedIds);
      audio?.ringGood?.();
      emitTelemetry(
        ['compass', 'ragAirship', 'rlvrCoil', 'mcpArms', 'moeTower'],
        guessedOrgan,
        evalRes.telemetry || {},
        0x7fe0cf
      );
      if (st.solvedIds.size >= totalCases) {
        onMarkDone?.('clinic');
      }
    } else {
      audio?.ringBad?.();
      emitTelemetry(
        ['compass', 'ragAirship', 'rlvrCoil', 'mcpArms', 'moeTower'],
        guessedOrgan,
        (evalRes && evalRes.telemetry) || {}
      );
    }
    if (open && modeKey === 'clinic') renderBody();
    return evalRes;
  }

  // ---------- 终章 B：5 槽词灵造物台 (5-Slot Word-Spirit Agent Forge) ----------
  function ensureForgeInitialized() {
    const st = labStates.forge;
    const lang = getLang();
    const F = getPack(lang).v4.cabin.forge;
    if (!st.userQuery) st.userQuery = F.quickPrompts[1] || F.quickPrompts[0];
    if (!st.lossPoints.length) {
      const corpusVal = st.config.corpusId || st.config.corpus || st.config.base || 'appliance_clean';
      const tr = trainForgeCorpus({ corpusId: corpusVal, steps: 30, seed: st.seed });
      st.lossPoints = normalizeLossSeries(tr);
      st.lossVisibleCount = st.lossPoints.length;
      st.trainSummary = asText(tr && tr.summary, lang);
    }
    if (!st.lastResult) {
      st.lastResult = runForgeAgent({
        config: st.config,
        customRules: st.customRules,
        userQuery: st.userQuery,
        seed: st.seed,
        lang,
      });
    }
  }

  function triggerForgeTrain() {
    const st = labStates.forge;
    const lang = getLang();
    if (lossAnimRaf) cancelAnimationFrame(lossAnimRaf);
    const corpusVal = st.config.corpusId || st.config.corpus || st.config.base || 'poetry_clean';
    const tr = trainForgeCorpus({ corpusId: corpusVal, steps: 30, seed: st.seed });
    st.lossPoints = normalizeLossSeries(tr);
    st.trainSummary = asText(tr && tr.summary, lang);
    st.lossVisibleCount = Math.min(2, st.lossPoints.length);
    audio?.gurgle?.();

    const startTs = performance.now();
    const total = st.lossPoints.length || 30;
    const stepAnim = (now) => {
      const elapsed = now - startTs;
      const count = Math.min(total, Math.max(2, Math.floor((elapsed / 850) * total)));
      st.lossVisibleCount = count;
      const chartBox = els.cabinBody && els.cabinBody.querySelector('.tc-loss-chart');
      if (chartBox) chartBox.innerHTML = buildLossSvg(st.lossPoints, st.lossVisibleCount);
      if (count < total) {
        lossAnimRaf = requestAnimationFrame(stepAnim);
      } else {
        lossAnimRaf = 0;
        audio?.chime?.();
      }
    };
    if (open && modeKey === 'forge') {
      renderBody();
      lossAnimRaf = requestAnimationFrame(stepAnim);
    } else {
      st.lossVisibleCount = total;
    }
    return tr;
  }

  function triggerForgeQuery(qStr) {
    const st = labStates.forge;
    const lang = getLang();
    if (typeof qStr === 'string' && qStr.trim()) st.userQuery = qStr.trim();
    const res = runForgeAgent({
      config: st.config,
      customRules: st.customRules,
      userQuery: st.userQuery,
      seed: st.seed,
      lang,
    });
    st.lastResult = res;
    onMarkDone?.('forge');
    const organs = inferOrgansFromForgeConfig(st.config);
    emitTelemetry(organs, st.lastFocusedOrgan, (res && res.telemetry) || {}, 0xffcf6a);
    audio?.chime?.();
    if (open && modeKey === 'forge') renderBody();
    return res;
  }

  function renderForge(body) {
    ensureForgeInitialized();
    const lang = getLang();
    const tier = getTier();
    const V = getPack(lang).v4;
    const F = V.cabin.forge;
    const st = labStates.forge;

    const organs = inferOrgansFromForgeConfig(st.config);
    emitTelemetry(organs, st.lastFocusedOrgan, (st.lastResult && st.lastResult.telemetry) || {});

    appendDetectiveTip(body, F.t1Tip);

    const bench = document.createElement('div');
    bench.className = 'tc-forge-bench';

    // 1. 预设配方栏
    if (presets.length) {
      const pPanel = document.createElement('div');
      pPanel.className = 'tc-panel';
      const pLbl = document.createElement('div');
      pLbl.className = 'tc-panel-title';
      pLbl.textContent = F.presetsLabel;
      pPanel.appendChild(pLbl);
      const pRow = document.createElement('div');
      pRow.className = 'tc-chip-row';
      presets.forEach(pr => {
        const title = asText(pr.raw.name || pr.raw.title || pr.raw.label, lang) || pr.id;
        pRow.appendChild(makeChip(title, st.presetId === pr.id, '', () => {
          st.presetId = pr.id;
          st.config = cloneDeep(pr.config || {});
          triggerForgeTrain();
          triggerForgeQuery(st.userQuery);
        }));
      });
      pPanel.appendChild(pRow);
      bench.appendChild(pPanel);
    }

    // 2. 5 槽装配网格
    const sPanel = document.createElement('div');
    sPanel.className = 'tc-panel';
    sPanel.style.marginTop = '8px';
    const sHead = document.createElement('div');
    sHead.className = 'tc-panel-title';
    sHead.textContent = F.slotsTitle;
    sPanel.appendChild(sHead);

    const slotGrid = document.createElement('div');
    slotGrid.className = 'tc-slot-grid';
    forgeSlotsSchema.forEach((slot, sIdx) => {
      const box = document.createElement('div');
      box.className = 'tc-panel';
      box.style.padding = '8px';
      const title = document.createElement('div');
      title.style.cssText = 'font-size:11.5px;font-weight:800;color:#ffd98c;margin-bottom:5px';
      title.textContent = F.slotNames[slot.key] || ('Slot ' + (sIdx + 1) + ' · ' + slot.key);
      box.appendChild(title);

      const sel = document.createElement('select');
      sel.className = 'tc-input';
      sel.style.cssText = 'width:100%;font-size:12px;padding:5px 7px';
      const curVal = st.config[slot.key];
      const vals = slot.values.includes(curVal) ? slot.values : [...slot.values, curVal];
      vals.forEach(v => {
        if (v === undefined) return;
        const opt = document.createElement('option');
        opt.value = String(v);
        opt.textContent = F.valLabels[String(v)] || String(v);
        if (String(v) === String(curVal)) opt.selected = true;
        sel.appendChild(opt);
      });
      sel.addEventListener('change', () => {
        const rawStr = sel.value;
        let parsed = rawStr;
        if (typeof curVal === 'boolean') parsed = rawStr === 'true';
        else if (typeof curVal === 'number' && !Number.isNaN(Number(rawStr))) parsed = Number(rawStr);
        st.config[slot.key] = parsed;
        st.presetId = 'custom';
        const organBySlot = ['transformer', 'compass', 'ragAirship', 'rlvrCoil', 'mcpArms'];
        st.lastFocusedOrgan = organBySlot[sIdx] || null;
        audio?.ui?.();
        if (sIdx === 0) triggerForgeTrain();
        triggerForgeQuery(st.userQuery);
      });
      box.appendChild(sel);
      slotGrid.appendChild(box);
    });
    sPanel.appendChild(slotGrid);

    // 30 步微调训练与曲线
    const trainHead = document.createElement('div');
    trainHead.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin:9px 0 6px';
    const lTitle = document.createElement('span');
    lTitle.style.cssText = 'font-size:12px;font-weight:800;color:#ffe2a8';
    lTitle.textContent = F.lossTitle;
    const trainBtn = document.createElement('button');
    trainBtn.type = 'button';
    trainBtn.className = 'btn small primary';
    trainBtn.textContent = F.trainBtn;
    trainBtn.addEventListener('click', (e) => {
      e.currentTarget.blur();
      triggerForgeTrain();
    });
    trainHead.appendChild(lTitle);
    trainHead.appendChild(trainBtn);
    sPanel.appendChild(trainHead);

    const chartDiv = document.createElement('div');
    chartDiv.className = 'tc-loss-chart';
    chartDiv.innerHTML = st.lossPoints.length ? buildLossSvg(st.lossPoints, st.lossVisibleCount || st.lossPoints.length) : F.lossHintIdle;
    sPanel.appendChild(chartDiv);

    if (st.trainSummary) {
      const tSum = document.createElement('div');
      tSum.style.cssText = 'margin-top:5px;font-size:12px;color:#d8fff5';
      tSum.textContent = st.trainSummary;
      sPanel.appendChild(tSum);
    }
    bench.appendChild(sPanel);

    // 3. 可编辑 RAG 家电故障手册 + 实测对话并排网格
    const bottomGrid = document.createElement('div');
    bottomGrid.className = 'tc-grid-2';
    bottomGrid.style.marginTop = '8px';

    const ragPanel = document.createElement('div');
    ragPanel.className = 'tc-panel';
    const ragHead = document.createElement('div');
    ragHead.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:6px';
    const ragTitle = document.createElement('div');
    ragTitle.className = 'tc-panel-title';
    ragTitle.style.margin = '0';
    ragTitle.textContent = F.ragTitle;
    const ragReset = document.createElement('button');
    ragReset.type = 'button';
    ragReset.className = 'btn small ghost';
    ragReset.textContent = F.ragResetBtn;
    ragReset.addEventListener('click', () => {
      st.customRules = cloneDeep(Array.isArray(DEFAULT_CUSTOM_RAG_RULES) ? DEFAULT_CUSTOM_RAG_RULES : []);
      audio?.reset?.();
      triggerForgeQuery(st.userQuery);
    });
    ragHead.appendChild(ragTitle);
    ragHead.appendChild(ragReset);
    ragPanel.appendChild(ragHead);

    st.customRules.forEach((rule, rIdx) => {
      const row = document.createElement('div');
      row.style.cssText = 'display:flex;gap:6px;align-items:flex-start;margin-bottom:6px';
      if (typeof rule === 'string') {
        const ta = document.createElement('input');
        ta.type = 'text';
        ta.className = 'tc-input';
        ta.style.width = '100%';
        ta.value = rule;
        ta.addEventListener('input', () => {
          st.customRules[rIdx] = ta.value;
        });
        row.appendChild(ta);
      } else if (rule && typeof rule === 'object') {
        const codeKey = ('code' in rule) ? 'code' : (('id' in rule) ? 'id' : null);
        const textKey = ['text', 'rule', 'content', 'action', 'solution', 'desc', 'description'].find(k => k in rule) || 'text';
        if (codeKey) {
          const cInp = document.createElement('input');
          cInp.type = 'text';
          cInp.className = 'tc-input';
          cInp.style.cssText = 'width:68px;font-weight:800;text-align:center';
          cInp.value = String(rule[codeKey] || '');
          cInp.setAttribute('aria-label', F.ragCodeLbl + ' ' + (rIdx + 1));
          cInp.addEventListener('input', () => {
            rule[codeKey] = cInp.value;
          });
          row.appendChild(cInp);
        }
        const rInp = document.createElement('textarea');
        rInp.className = 'tc-textarea';
        rInp.rows = 2;
        rInp.style.cssText = 'flex:1 1 auto;font-size:12px;min-height:44px';
        rInp.value = asText(rule[textKey], lang);
        rInp.setAttribute('aria-label', F.ragRuleLbl + ' ' + (rIdx + 1));
        rInp.addEventListener('input', () => {
          if (rule[textKey] && typeof rule[textKey] === 'object') {
            rule[textKey][lang] = rInp.value;
          } else {
            rule[textKey] = rInp.value;
          }
          if ('rule' in rule && textKey !== 'rule' && typeof rule.rule === 'string') rule.rule = rInp.value;
          if ('text' in rule && textKey !== 'text' && typeof rule.text === 'string') rule.text = rInp.value;
        });
        row.appendChild(rInp);
      }
      ragPanel.appendChild(row);
    });
    bottomGrid.appendChild(ragPanel);

    // 4. 实测输入与全链路输出轨迹
    const testPanel = document.createElement('div');
    testPanel.className = 'tc-panel';
    const tHead = document.createElement('div');
    tHead.className = 'tc-panel-title';
    tHead.textContent = F.testTitle;
    testPanel.appendChild(tHead);

    const qRow = document.createElement('div');
    qRow.style.cssText = 'display:flex;gap:6px;margin-bottom:6px';
    const qInp = document.createElement('input');
    qInp.type = 'text';
    qInp.className = 'tc-input';
    qInp.style.flex = '1 1 auto';
    qInp.placeholder = F.queryPlaceholder;
    qInp.value = st.userQuery;
    const runBtn = document.createElement('button');
    runBtn.type = 'button';
    runBtn.className = 'btn small primary';
    runBtn.textContent = F.runBtn;
    const submitQ = () => triggerForgeQuery(qInp.value);
    runBtn.addEventListener('click', submitQ);
    qInp.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        submitQ();
      }
    });
    qRow.appendChild(qInp);
    qRow.appendChild(runBtn);
    testPanel.appendChild(qRow);

    const qpRow = document.createElement('div');
    qpRow.className = 'tc-chip-row';
    qpRow.style.marginBottom = '8px';
    F.quickPrompts.forEach(qp => {
      qpRow.appendChild(makeChip(qp, st.userQuery === qp, '', () => {
        triggerForgeQuery(qp);
      }));
    });
    testPanel.appendChild(qpRow);

    const out = st.lastResult;
    if (out) {
      const traceList = document.createElement('div');
      traceList.className = 'tc-trace-list';

      const replyCard = document.createElement('div');
      const isPoem = /poem|poetry|诗/i.test(String(out.kind || ''));
      replyCard.className = 'tc-trace-item' + (isPoem ? ' poem' : '');
      replyCard.style.cssText = 'font-size:13px;font-weight:700;line-height:1.5;color:#fff6e0';
      replyCard.textContent = asText(out.reply, lang);
      traceList.appendChild(replyCard);

      const citeItem = document.createElement('div');
      citeItem.className = 'tc-trace-item';
      citeItem.style.color = out.citedRule ? '#9ff0c8' : '#cfc7e2';
      const citedStr = out.citedRule
        ? (typeof out.citedRule === 'object'
          ? ((out.citedRule.code ? '[' + out.citedRule.code + '] ' : '') + asText(out.citedRule.text || out.citedRule.rule || out.citedRule, lang))
          : String(out.citedRule))
        : F.citedNone;
      citeItem.textContent = F.citedLabel + ' ' + citedStr;
      traceList.appendChild(citeItem);

      const rSteps = Array.isArray(out.reasoningTrace)
        ? out.reasoningTrace
        : (out.reasoningTrace ? [out.reasoningTrace] : []);
      if (rSteps.length) {
        const thinkItem = document.createElement('div');
        thinkItem.className = 'tc-trace-item';
        thinkItem.textContent = F.thinkLabel + ' ' + rSteps.map(s => asText(s, lang)).join(' -> ');
        traceList.appendChild(thinkItem);
      }

      const mSteps = Array.isArray(out.mcpTrace) ? out.mcpTrace : [];
      mSteps.forEach(ms => {
        const mItem = document.createElement('div');
        const txt = typeof ms === 'string'
          ? ms
          : ('[' + (ms.actor || 'MCP') + '] ' + (ms.tool || '') + (ms.argsText ? '(' + ms.argsText + ')' : '') +
             (ms.status ? ' -> ' + ms.status : '') + (ms.note ? ' · ' + ms.note : ''));
        const isGuard = /guard|auth|block|abstain|验权|拦截|拒派/i.test(txt);
        mItem.className = 'tc-trace-item ' + (isGuard ? 'guard' : 'tool');
        mItem.textContent = txt;
        traceList.appendChild(mItem);
      });

      if (out.ticketId) {
        const tk = document.createElement('div');
        tk.className = 'tc-trace-item tool';
        tk.style.fontWeight = '800';
        tk.textContent = '✓ ' + F.ticketLabel + ' ' + String(out.ticketId);
        traceList.appendChild(tk);
      }

      if (out.critique) {
        const cr = document.createElement('div');
        cr.style.cssText = 'margin-top:5px;font-size:12px;color:#ffe2a8;line-height:1.45';
        cr.textContent = asText(out.critique, lang);
        traceList.appendChild(cr);
      }

      const starWrap = document.createElement('div');
      starWrap.className = 'tc-star-meter';
      starWrap.style.marginTop = '6px';
      renderStarMeterEl(starWrap, {
        stars: out.stars ?? 2,
        budgetUsed: 0,
        budgetMax: 0,
        extraText: out.kind ? String(out.kind) : '',
        tier: tier === 't1' ? 't2' : tier,
        lang,
      });
      traceList.appendChild(starWrap);

      testPanel.appendChild(traceList);
    }

    bottomGrid.appendChild(testPanel);
    bench.appendChild(bottomGrid);
    body.appendChild(bench);
  }

  function renderBody() {
    if (!els.cabinBody) return;
    if (lossAnimRaf && modeKey !== 'forge') {
      cancelAnimationFrame(lossAnimRaf);
      lossAnimRaf = 0;
    }
    renderHeader();
    els.cabinBody.innerHTML = '';
    if (collapsed) return;

    if (modeKey === 'island-2') renderIsland2(els.cabinBody);
    else if (modeKey === 'island-3') renderIsland3(els.cabinBody);
    else if (modeKey === 'island-4') renderIsland4(els.cabinBody);
    else if (modeKey === 'island-5') renderIsland5(els.cabinBody);
    else if (modeKey === 'island-6') renderIsland6(els.cabinBody);
    else if (modeKey === 'clinic') renderClinic(els.cabinBody);
    else if (modeKey === 'forge') renderForge(els.cabinBody);
  }

  function openMode(destKey, subOpts = {}) {
    modeKey = DESTINATIONS.some(d => d.key === destKey) && destKey !== 'island-1' ? destKey : 'island-2';
    open = true;
    if (typeof subOpts.collapsed === 'boolean') collapsed = subOpts.collapsed;
    if (modeKey === 'clinic' && typeof subOpts.caseIdx === 'number') {
      labStates.clinic.caseIdx = Math.max(0, Math.floor(subOpts.caseIdx));
    }
    if (modeKey === 'forge' && subOpts.presetId) {
      const found = presets.find(p => p.id === subOpts.presetId);
      if (found) {
        labStates.forge.presetId = found.id;
        labStates.forge.config = cloneDeep(found.config || {});
        labStates.forge.lossPoints = [];
        labStates.forge.lastResult = null;
      }
    }
    if (els.cabinShareBox) els.cabinShareBox.classList.add('hidden');
    if (els.cabinDock) {
      els.cabinDock.classList.remove('hidden');
      els.cabinDock.classList.toggle('collapsed', collapsed);
    }
    renderBody();
  }

  function close() {
    open = false;
    if (lossAnimRaf) {
      cancelAnimationFrame(lossAnimRaf);
      lossAnimRaf = 0;
    }
    if (els.cabinDock) els.cabinDock.classList.add('hidden');
    if (els.cabinShareBox) els.cabinShareBox.classList.add('hidden');
  }

  function setCollapsed(next) {
    collapsed = typeof next === 'boolean' ? next : !collapsed;
    if (els.cabinDock) els.cabinDock.classList.toggle('collapsed', collapsed);
    renderBody();
  }

  function exportCurrentChallenge() {
    const lang = getLang();
    const tier = getTier();
    let variants = [];
    if (modeKey === 'forge') {
      const st = labStates.forge;
      variants = [
        { v: 4, type: 'forge', kind: 'forge', mode: 'forge', tier, presetId: st.presetId, config: st.config, customRules: st.customRules, userQuery: st.userQuery },
        { type: 'forge', mode: 'forge', config: st.config, customRules: st.customRules, userQuery: st.userQuery },
      ];
    } else if (modeKey === 'clinic') {
      variants = [
        { v: 4, type: 'clinic', kind: 'clinic', mode: 'clinic', tier, caseIdx: labStates.clinic.caseIdx },
      ];
    } else {
      const islandNum = parseInt(modeKey.replace('island-', ''), 10) || 2;
      const stKey = 'i' + islandNum;
      variants = [
        { v: 4, type: 'island', kind: 'island', mode: modeKey, island: islandNum, tier, params: labStates[stKey] || {} },
      ];
    }
    const hashStr = safeBuildChallengeHash(variants);
    const url = els.cabinShareBox ? renderShareBarEl(els.cabinShareBox, { hashStr, lang, audio }) : buildCurrentShareUrl(hashStr);
    return { hash: hashStr, url };
  }

  function applyDecodedChallenge(decoded) {
    if (!decoded || typeof decoded !== 'object') return false;
    const m = String(decoded.mode || decoded.type || decoded.kind || '');
    if (m === 'forge' || decoded.config || decoded.customRules) {
      if (decoded.config && typeof decoded.config === 'object') {
        labStates.forge.config = { ...labStates.forge.config, ...cloneDeep(decoded.config) };
        labStates.forge.presetId = decoded.presetId || 'shared';
      }
      if (Array.isArray(decoded.customRules) && decoded.customRules.length) {
        labStates.forge.customRules = cloneDeep(decoded.customRules);
      }
      if (typeof decoded.userQuery === 'string' && decoded.userQuery.trim()) {
        labStates.forge.userQuery = decoded.userQuery.trim();
      }
      labStates.forge.lossPoints = [];
      labStates.forge.lastResult = null;
      onNavigate?.('forge');
      return true;
    }
    if (m === 'clinic') {
      onNavigate?.('clinic', { caseIdx: Number(decoded.caseIdx) || 0 });
      return true;
    }
    if (m === 'island1' || m === 'island-1' || m === 'puzzle' || decoded.island === 1 || Array.isArray(decoded.selectedSlots) || decoded.customSentence) {
      onLoadIsland1Challenge?.(decoded);
      return true;
    }
    const isl = Number(decoded.island) || parseInt(m.replace('island-', ''), 10);
    if (isl >= 2 && isl <= 6) {
      const stKey = 'i' + isl;
      if (decoded.params && typeof decoded.params === 'object' && labStates[stKey]) {
        Object.assign(labStates[stKey], decoded.params);
      }
      onNavigate?.('island-' + isl);
      return true;
    }
    return false;
  }

  function inspectIncomingHash(hashStr, autoApply = false) {
    const raw = String(hashStr || '');
    if (!raw || !raw.includes('challenge=')) return false;
    let decoded = null;
    try {
      decoded = decodeChallengeHash(raw);
    } catch (_) {
      decoded = null;
    }
    if (!decoded || typeof decoded !== 'object') return false;
    pendingChallengePayload = decoded;
    const lang = getLang();
    const B = getPack(lang).v4.cabin.challengeBanner;
    const summary = decoded.customSentence
      ? ('"' + String(decoded.customSentence).slice(0, 24) + '"')
      : (decoded.userQuery ? ('"' + String(decoded.userQuery).slice(0, 24) + '"') : String(decoded.mode || decoded.type || 'TokenCraft'));
    if (els.challengeBanner && els.challengeBannerText) {
      els.challengeBanner.classList.remove('hidden');
      els.challengeBannerText.textContent = (autoApply ? B.loadedTag : B.prefix) + ' · ' + summary;
      if (els.challengeLoadBtn) {
        els.challengeLoadBtn.textContent = B.loadBtn;
        els.challengeLoadBtn.classList.toggle('hidden', !!autoApply);
      }
      if (els.challengeDismissBtn) els.challengeDismissBtn.textContent = B.dismissBtn;
    }
    if (autoApply) {
      return applyDecodedChallenge(decoded);
    }
    return true;
  }

  if (els.cabinToggleBtn) {
    els.cabinToggleBtn.addEventListener('click', (e) => {
      e.currentTarget.blur();
      audio?.ui?.();
      setCollapsed(!collapsed);
    });
  }
  if (els.cabinShareBtn) {
    els.cabinShareBtn.addEventListener('click', (e) => {
      e.currentTarget.blur();
      exportCurrentChallenge();
    });
  }
  if (els.challengeLoadBtn) {
    els.challengeLoadBtn.addEventListener('click', (e) => {
      e.currentTarget.blur();
      if (pendingChallengePayload) {
        applyDecodedChallenge(pendingChallengePayload);
        const B = getPack(getLang()).v4.cabin.challengeBanner;
        if (els.challengeBannerText) els.challengeBannerText.textContent = B.loadedTag;
        els.challengeLoadBtn.classList.add('hidden');
      }
    });
  }
  if (els.challengeDismissBtn) {
    els.challengeDismissBtn.addEventListener('click', (e) => {
      e.currentTarget.blur();
      if (els.challengeBanner) els.challengeBanner.classList.add('hidden');
    });
  }

  return {
    openMode,
    close,
    setCollapsed,
    isCollapsed: () => collapsed,
    isOpen: () => open,
    getModeKey: () => modeKey,
    refresh: () => {
      if (pendingChallengePayload && els.challengeBanner && !els.challengeBanner.classList.contains('hidden')) {
        const B = getPack(getLang()).v4.cabin.challengeBanner;
        if (els.challengeDismissBtn) els.challengeDismissBtn.textContent = B.dismissBtn;
        if (els.challengeLoadBtn) els.challengeLoadBtn.textContent = B.loadBtn;
      }
      if (open) renderBody();
    },
    exportCurrentChallenge,
    inspectIncomingHash,
    runClinicAttempt: (caseId, guessedOrgan, fixActionId) => executeClinicAttempt(caseId, guessedOrgan, fixActionId),
    trainForgeNow: () => triggerForgeTrain(),
    runForgeQuery: (q) => triggerForgeQuery(q),
    getCabinSnapshot: () => ({
      open,
      collapsed,
      destKey: modeKey,
      installedOrgans: [...lastTelemetrySnap.installedOrgans],
      focusedOrgan: lastTelemetrySnap.focusedOrgan,
      telemetry: { ...lastTelemetrySnap.telemetry },
      clinicSolved: [...labStates.clinic.solvedIds],
      forgePresetId: labStates.forge.presetId,
      forgeLastReply: labStates.forge.lastResult ? asText(labStates.forge.lastResult.reply, getLang()) : '',
      forgeLastTicket: (labStates.forge.lastResult && labStates.forge.lastResult.ticketId) || null,
    }),
  };
}
