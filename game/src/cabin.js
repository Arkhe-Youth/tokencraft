// 《词灵号：玩懂大模型》 TokenCraft v5.0 · 船舱实验甲板与二级深潜控制器 (cabin.js)
// 负责：极简减字一级甲板（第 2-6 岛 / 夜班五大失控 Boss 战 / 5 槽词灵造物台）、二级弹窗内容渲染（原理解析 / 16+ 矩阵代码 / 私有规则编辑）与 #challenge 分享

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

const SVG_ICONS = {
  book: '<svg class="tc-ico" width="13" height="13" viewBox="0 0 16 16" aria-hidden="true" style="vertical-align:-2px;margin-right:4px;fill:none;stroke:currentColor;stroke-width:1.5;stroke-linejoin:round"><path d="M2 3.2C4 2.4 6.2 2.6 8 3.8C9.8 2.6 12 2.4 14 3.2V12.8C12 12 9.8 12.2 8 13.4C6.2 12.2 4 12 2 12.8Z"/><line x1="8" y1="3.8" x2="8" y2="13.4"/></svg>',
  matrix: '<svg class="tc-ico" width="13" height="13" viewBox="0 0 16 16" aria-hidden="true" style="vertical-align:-2px;margin-right:4px;fill:none;stroke:currentColor;stroke-width:1.5"><path d="M4.5 2.5H2.5V13.5H4.5M11.5 2.5H13.5V13.5H11.5"/><rect x="5.5" y="5" width="2" height="2" fill="currentColor" stroke="none"/><rect x="8.8" y="5" width="2" height="2" fill="currentColor" stroke="none"/><rect x="5.5" y="8.8" width="2" height="2" fill="currentColor" stroke="none"/><rect x="8.8" y="8.8" width="2" height="2" fill="currentColor" stroke="none"/></svg>',
  rules: '<svg class="tc-ico" width="13" height="13" viewBox="0 0 16 16" aria-hidden="true" style="vertical-align:-2px;margin-right:4px;fill:none;stroke:currentColor;stroke-width:1.5;stroke-linecap:round"><line x1="2" y1="4.5" x2="14" y2="4.5"/><circle cx="5.5" cy="4.5" r="1.7" fill="currentColor"/><line x1="2" y1="8.5" x2="14" y2="8.5"/><circle cx="10.5" cy="8.5" r="1.7" fill="currentColor"/><line x1="2" y1="12.5" x2="14" y2="12.5"/><circle cx="7" cy="12.5" r="1.7" fill="currentColor"/></svg>',
};

function setBtnWithIcon(btn, iconKey, text) {
  btn.innerHTML = (SVG_ICONS[iconKey] || '') + '<span></span>';
  const sp = btn.querySelector('span');
  if (sp) sp.textContent = text;
}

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

function clipOneLine(str, maxLen = 30) {
  const clean = String(str || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  return clean.slice(0, Math.max(8, maxLen - 1)) + '…';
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

// 渲染 1-3 星算力预算评价条（支持 compactLine 一行紧凑徽章模式）
export function renderStarMeterEl(containerEl, {
  stars = 0,
  budgetUsed = 0,
  budgetMax = 6,
  savingsPct = 0,
  extraText = '',
  compactLine = '',
  tier = 't2',
  lang = 'zh-CN',
}) {
  if (!containerEl) return;
  containerEl.innerHTML = '';
  if (compactLine) {
    containerEl.classList.remove('hidden');
    const pill = document.createElement('span');
    pill.className = 'tc-budget-pill';
    pill.style.cssText = 'width:100%;text-align:center;font-weight:800';
    pill.textContent = compactLine;
    containerEl.appendChild(pill);
    return;
  }
  if (tier === 't1') {
    containerEl.classList.add('hidden');
    return;
  }
  containerEl.classList.remove('hidden');
  const I1 = getPack(lang).v4.island1;

  const starWrap = document.createElement('span');
  starWrap.style.cssText = 'display:inline-flex;gap:2px;align-items:center;font-size:14px';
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

// 渲染 16+ 深度学习张量/公式/矩阵/代码完整内容到任意容器（供二级抽屉 #detailModal 直接调用）
export function renderDlContentEl(drawerEl, { dlInspector, extraMetrics = [], lang = 'zh-CN' }) {
  if (!drawerEl || !dlInspector) return;
  const DL = getPack(lang).v4.dl;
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
      kEl.style.cssText = 'font-size:11px;opacity:.78';
      kEl.textContent = item.k;
      const vEl = document.createElement('div');
      vEl.style.cssText = 'font-size:13px;font-weight:800;color:#ffe4a8;font-variant-numeric:tabular-nums';
      vEl.textContent = String(item.v);
      box.appendChild(kEl);
      box.appendChild(vEl);
      mRow.appendChild(box);
    });
    drawerEl.appendChild(mRow);
  }

  if (dlInspector.formula) {
    const fBox = document.createElement('div');
    fBox.style.cssText = 'margin:8px 0;padding:8px 10px;border-radius:8px;background:rgba(10,12,28,.78);border:1px solid rgba(168,150,255,.32);font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12.5px;color:#dfd7ff;overflow-x:auto';
    fBox.textContent = DL.formula + ': ' + String(dlInspector.formula);
    drawerEl.appendChild(fBox);
  }

  const labels = Array.isArray(dlInspector.matrixLabels) ? dlInspector.matrixLabels : [];
  const rows = Array.isArray(dlInspector.matrixRows) ? dlInspector.matrixRows : [];
  if (rows.length > 0) {
    const tblWrap = document.createElement('div');
    tblWrap.style.cssText = 'margin:8px 0;overflow-x:auto';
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

// 向后兼容包装器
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
  if (toggleBtnEl) toggleBtnEl.textContent = isOpen ? DL.toggleClose : DL.toggleOpen;
  drawerEl.classList.toggle('hidden', !isOpen);
  if (!isOpen) return;
  renderDlContentEl(drawerEl, { dlInspector, extraMetrics, lang });
}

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
        if (check && typeof check === 'object') return normalized;
      }
    } catch (_) {}
  }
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
    if (vals.length === 1 && typeof vals[0] === 'boolean') vals.push(!vals[0]);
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
  if (organs.length >= 3 && !organs.includes('moeTower')) organs.push('moeTower');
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

function buildLossSvg(points, visibleCount, compact = false) {
  const slice = points.slice(0, Math.max(1, visibleCount));
  if (!slice.length) return '';
  const W = 420;
  const H = compact ? 58 : 116;
  const padL = compact ? 28 : 36;
  const padR = 12;
  const padT = compact ? 11 : 14;
  const padB = compact ? 12 : 20;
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
    '<svg viewBox="0 0 ' + W + ' ' + H + '" style="width:100%;height:' + H + 'px;display:block" role="img" aria-label="30-step loss curve">' +
      '<rect x="1" y="1" width="' + (W - 2) + '" height="' + (H - 2) + '" rx="8" fill="rgba(10,13,30,0.78)" stroke="rgba(255,214,150,0.22)"/>' +
      '<line x1="' + padL + '" y1="' + padT + '" x2="' + padL + '" y2="' + (H - padB) + '" stroke="rgba(255,255,255,0.16)"/>' +
      '<line x1="' + padL + '" y1="' + (H - padB) + '" x2="' + (W - padR) + '" y2="' + (H - padB) + '" stroke="rgba(255,255,255,0.16)"/>' +
      '<text x="' + (padL - 4) + '" y="' + (padT + 7) + '" text-anchor="end" font-size="8.5" fill="#cfc7e2">' + maxY.toFixed(1) + '</text>' +
      '<text x="' + (padL - 4) + '" y="' + (H - padB) + '" text-anchor="end" font-size="8.5" fill="#cfc7e2">' + minY.toFixed(1) + '</text>' +
      '<polyline fill="none" stroke="#ffd36a" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" points="' + trainPts + '"/>' +
      '<polyline fill="none" stroke="' + valColor + '" stroke-width="2.0" stroke-dasharray="5 3" stroke-linecap="round" stroke-linejoin="round" points="' + valPts + '"/>' +
      '<circle cx="' + xOf(slice.length - 1).toFixed(1) + '" cy="' + yOf(last.trainLoss).toFixed(1) + '" r="3" fill="#ffd36a"/>' +
      '<circle cx="' + xOf(slice.length - 1).toFixed(1) + '" cy="' + yOf(last.valLoss).toFixed(1) + '" r="3" fill="' + valColor + '"/>' +
      '<text x="' + (W - padR - 3) + '" y="' + (padT + 9) + '" text-anchor="end" font-size="9.5" font-weight="800" fill="#ffd36a">tr ' + last.trainLoss.toFixed(2) + ' · val ' + last.valLoss.toFixed(2) + '</text>' +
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
  onOpenDetailModal,
  onDetailRefresh,
  onBossPresence,
  getShipPos,
  fx,
  audio,
}) {
  let open = false;
  let collapsed = false;
  let modeKey = 'island-2';
  let lossAnimRaf = 0;
  let lastI5AbstainFull = false;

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

  function shipAnchor() {
    const p = getShipPos?.();
    if (p && typeof p.x === 'number') return p;
    return { x: 0, y: 4.5, z: 12.2 };
  }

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

  function syncClinicBossPresence({ playAlarm = false } = {}) {
    if (!open || modeKey !== 'clinic') return;
    const lang = getLang();
    const cases = getClinicCases(lang) || [];
    const st = labStates.clinic;
    if (st.caseIdx >= cases.length) st.caseIdx = 0;
    const cur = cases[st.caseIdx];
    const cid = String((cur && (cur.id ?? cur.caseId)) ?? st.caseIdx);
    const evalRes = st.evalByCase[cid];
    const isDefeated = st.solvedIds.has(cid) || !!(evalRes && evalRes.solved && evalRes.hypothesisMatched);
    onBossPresence?.({
      active: true,
      bossIdx: st.caseIdx,
      state: isDefeated ? 'defeated' : 'idle',
    });
    audio?.setMood?.('boss');
    if (playAlarm && !isDefeated) {
      audio?.bossAlarm?.();
    }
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

  function makeChip(text, active, extraClass = '', onClick = null, titleAttr = '') {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'tc-chip' + (active ? ' active' : '') + (extraClass ? (' ' + extraClass) : '');
    btn.textContent = text;
    if (titleAttr) btn.title = titleAttr;
    if (onClick) {
      btn.addEventListener('click', (e) => {
        e.currentTarget.blur();
        audio?.ui?.();
        onClick();
      });
    }
    return btn;
  }

  function makeVerdictRow(text, tone = 'good') {
    const row = document.createElement('div');
    row.className = 'tc-verdict-row';
    const col = tone === 'bad' ? '#ff9c84' : (tone === 'warn' ? '#ffd984' : '#9ff0c8');
    const borderCol = tone === 'bad' ? 'rgba(255,138,106,.5)' : (tone === 'warn' ? 'rgba(255,214,132,.48)' : 'rgba(127,224,207,.5)');
    row.style.cssText = 'margin-top:6px;padding:5px 10px;border-radius:10px;border:1px solid ' + borderCol + ';background:rgba(12,18,32,.68);font-size:12.5px;font-weight:800;color:' + col + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis';
    row.textContent = text;
    return row;
  }

  function appendDeckFooter(parent, {
    nextDestKey,
    doneChapterId,
    nextLabel,
    showRulesBtn = false,
    whyLabel = '',
  }) {
    const lang = getLang();
    const tier = getTier();
    const M = getPack(lang).v4.modals.triggers;

    const foot = document.createElement('div');
    foot.className = 'tc-chip-row';
    foot.style.cssText = 'justify-content:space-between;margin-top:7px;gap:6px';

    const leftTriggers = document.createElement('div');
    leftTriggers.className = 'tc-chip-row';
    leftTriggers.style.margin = '0';

    if (showRulesBtn) {
      const rulesBtn = document.createElement('button');
      rulesBtn.type = 'button';
      rulesBtn.className = 'btn small ghost tc-detail-trigger';
      setBtnWithIcon(rulesBtn, 'rules', M.rules);
      rulesBtn.addEventListener('click', (e) => {
        e.currentTarget.blur();
        onOpenDetailModal?.('rules');
      });
      leftTriggers.appendChild(rulesBtn);
    }

    const whyBtn = document.createElement('button');
    whyBtn.type = 'button';
    whyBtn.className = 'btn small ghost tc-detail-trigger';
    setBtnWithIcon(whyBtn, 'book', whyLabel || M.why);
    whyBtn.addEventListener('click', (e) => {
      e.currentTarget.blur();
      onOpenDetailModal?.('why');
    });
    leftTriggers.appendChild(whyBtn);

    if (tier === 't3') {
      const codeBtn = document.createElement('button');
      codeBtn.type = 'button';
      codeBtn.className = 'btn small ghost tc-detail-trigger';
      setBtnWithIcon(codeBtn, 'matrix', M.code);
      codeBtn.addEventListener('click', (e) => {
        e.currentTarget.blur();
        onOpenDetailModal?.('code');
      });
      leftTriggers.appendChild(codeBtn);
    }

    foot.appendChild(leftTriggers);

    if (nextDestKey && nextLabel) {
      const nextBtn = document.createElement('button');
      nextBtn.type = 'button';
      nextBtn.className = 'btn primary small';
      nextBtn.textContent = nextLabel;
      nextBtn.addEventListener('click', (e) => {
        e.currentTarget.blur();
        if (doneChapterId) onMarkDone?.(doneChapterId);
        audio?.chime?.();
        onNavigate?.(nextDestKey);
      });
      foot.appendChild(nextBtn);
    }

    parent.appendChild(foot);
  }

  function renderHeader() {
    const lang = getLang();
    const tier = getTier();
    const V = getPack(lang).v4;
    const CB = V.cabin;
    const destMeta = V.destinations.find(d => d.key === modeKey) || V.destinations[1];

    if (els.cabinKicker) els.cabinKicker.textContent = destMeta.num;
    if (els.cabinTitle) els.cabinTitle.textContent = destMeta.shortTitle;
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
      V.destinations.forEach((d, idx) => {
        const pill = document.createElement('button');
        pill.type = 'button';
        pill.className = 'tc-mode-pill' + (d.key === modeKey ? ' active' : '');
        pill.style.padding = '3px 7px';
        pill.textContent = d.navCode || String(idx + 1);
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

  // ---------- 一级极简甲板：第 2 岛 (SFT / DPO) ----------
  function renderIsland2(body) {
    const lang = getLang();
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

    const ctrlRow = document.createElement('div');
    ctrlRow.className = 'tc-slider-row';
    const prompts = Array.isArray(res.prompts) && res.prompts.length ? res.prompts : [res.prompt];
    prompts.forEach((pr, idx) => {
      const txt = asText(pr, lang) || ('#' + (idx + 1));
      ctrlRow.appendChild(makeChip('#' + (idx + 1) + ' ' + clipOneLine(txt, 10), idx === st.promptIdx, '', () => {
        st.promptIdx = idx;
        renderBody();
        onDetailRefresh?.();
      }, txt));
    });

    const sLbl = document.createElement('span');
    sLbl.style.cssText = 'font-size:12px;font-weight:800;color:#ffe2a8';
    sLbl.textContent = L.betaLabel(st.beta.toFixed(2));
    const slider = document.createElement('input');
    slider.type = 'range';
    slider.min = '0.05';
    slider.max = '1.00';
    slider.step = '0.05';
    slider.value = st.beta.toFixed(2);
    slider.style.maxWidth = '130px';
    slider.addEventListener('input', () => {
      st.beta = Number(slider.value);
      audio?.dialTick?.(st.beta);
      renderBody();
      onDetailRefresh?.();
    });
    ctrlRow.appendChild(sLbl);
    ctrlRow.appendChild(slider);

    ctrlRow.appendChild(makeChip(
      st.includeFlatteryPoison ? L.poisonOn : L.poisonOff,
      st.includeFlatteryPoison,
      st.includeFlatteryPoison ? 'bad' : 'good',
      () => {
        st.includeFlatteryPoison = !st.includeFlatteryPoison;
        renderBody();
        onDetailRefresh?.();
      }
    ));
    body.appendChild(ctrlRow);

    const m = res.metrics || {};
    const sycoPct = pctNumAuto(m.sycophancyRate, true);
    const groundPct = pctNumAuto(m.groundedScore, true);

    const bars = document.createElement('div');
    bars.className = 'tc-bar-list';
    bars.style.marginTop = '6px';
    bars.appendChild(makeBarRow(L.mSycophancy, sycoPct, sycoPct + '%', sycoPct > 30 ? 'bad' : 'good'));
    bars.appendChild(makeBarRow(L.mGrounded, groundPct, groundPct + '%', groundPct >= 75 ? 'good' : 'warn'));
    body.appendChild(bars);

    body.appendChild(makeVerdictRow(
      L.verdict(st.includeFlatteryPoison, groundPct, sycoPct),
      st.includeFlatteryPoison ? 'bad' : (groundPct >= 75 ? 'good' : 'warn')
    ));

    appendDeckFooter(body, {
      nextDestKey: 'island-3',
      doneChapterId: 'ch2',
      nextLabel: V.cabin.nextIslandBtn(3),
    });
  }

  // ---------- 一级极简甲板：第 3 岛 (KV Cache & Top-k RAG) ----------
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

    const swRow = document.createElement('div');
    swRow.className = 'tc-chip-row';
    const queries = Array.isArray(res.queries) && res.queries.length ? res.queries : [res.query];
    queries.forEach((q, idx) => {
      const txt = asText(q, lang) || ('Q' + (idx + 1));
      swRow.appendChild(makeChip('#' + (idx + 1) + ' ' + clipOneLine(txt, 9), idx === st.queryIdx, '', () => {
        st.queryIdx = idx;
        renderBody();
        onDetailRefresh?.();
      }, txt));
    });
    swRow.appendChild(makeChip(st.kvCacheOn ? L.kvOn : L.kvOff, st.kvCacheOn, st.kvCacheOn ? 'good' : 'warn', () => {
      st.kvCacheOn = !st.kvCacheOn;
      renderBody();
      onDetailRefresh?.();
    }));
    swRow.appendChild(makeChip(st.contextStuffAll ? L.ragModeStuff : L.ragModeTopK, !st.contextStuffAll, st.contextStuffAll ? 'bad' : 'good', () => {
      st.contextStuffAll = !st.contextStuffAll;
      renderBody();
      onDetailRefresh?.();
    }));
    swRow.appendChild(makeChip(st.manualAttached ? L.manualOn : L.manualOff, st.manualAttached, st.manualAttached ? 'good' : 'bad', () => {
      st.manualAttached = !st.manualAttached;
      renderBody();
      onDetailRefresh?.();
    }));
    if (!st.contextStuffAll) {
      [1, 2, 3].forEach(k => {
        swRow.appendChild(makeChip('Top-' + k, st.topK === k, '', () => {
          st.topK = k;
          renderBody();
          onDetailRefresh?.();
        }));
      });
    }
    body.appendChild(swRow);

    const m = res.metrics || {};
    const midPct = pctNumAuto(m.middleRecallPct, false);
    const gndPct = pctNumAuto(m.groundingPct, false);
    const speedupStr = typeof m.speedupX === 'number' ? (m.speedupX.toFixed(1) + 'x') : String(m.speedupX ?? '1x');

    const bars = document.createElement('div');
    bars.className = 'tc-bar-list';
    bars.style.marginTop = '6px';
    bars.appendChild(makeBarRow(L.mMiddle, midPct, midPct + '%', midPct >= 70 ? 'good' : 'bad'));
    bars.appendChild(makeBarRow(L.mGround, gndPct, gndPct + '%', gndPct >= 75 ? 'good' : 'bad'));
    body.appendChild(bars);

    const tone = (!st.manualAttached || st.contextStuffAll) ? 'bad' : 'good';
    body.appendChild(makeVerdictRow(L.verdict(st.manualAttached, st.contextStuffAll, speedupStr, !!res.hasCitation), tone));

    appendDeckFooter(body, {
      nextDestKey: 'island-4',
      doneChapterId: 'ch3',
      nextLabel: V.cabin.nextIslandBtn(4),
    });
  }

  // ---------- 一级极简甲板：第 4 岛 (Test-Time Compute & RLVR) ----------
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

    const ctrlRow = document.createElement('div');
    ctrlRow.className = 'tc-slider-row';
    const probs = Array.isArray(res.problems) && res.problems.length ? res.problems : [res.problem];
    probs.forEach((pr, idx) => {
      const txt = asText(pr, lang) || ('P' + (idx + 1));
      ctrlRow.appendChild(makeChip('#' + (idx + 1) + ' ' + clipOneLine(txt, 9), idx === st.problemIdx, '', () => {
        st.problemIdx = idx;
        renderBody();
        onDetailRefresh?.();
      }, txt));
    });

    const sLbl = document.createElement('span');
    sLbl.style.cssText = 'font-size:12px;font-weight:800;color:#ffe2a8';
    sLbl.textContent = L.stepsLabel(st.thinkSteps);
    const slider = document.createElement('input');
    slider.type = 'range';
    slider.min = '0';
    slider.max = '6';
    slider.step = '1';
    slider.value = String(st.thinkSteps);
    slider.style.maxWidth = '115px';
    slider.addEventListener('input', () => {
      st.thinkSteps = Number(slider.value);
      audio?.dialTick?.(0.4 + st.thinkSteps * 0.2);
      renderBody();
      onDetailRefresh?.();
    });
    ctrlRow.appendChild(sLbl);
    ctrlRow.appendChild(slider);

    ctrlRow.appendChild(makeChip(st.rlvrTrained ? L.rlvrOn : L.rlvrOff, st.rlvrTrained, st.rlvrTrained ? 'good' : 'warn', () => {
      st.rlvrTrained = !st.rlvrTrained;
      renderBody();
      onDetailRefresh?.();
    }));
    ctrlRow.appendChild(makeChip(st.testRewardHack ? L.hackOn : L.hackOff, st.testRewardHack, st.testRewardHack ? 'warn' : '', () => {
      st.testRewardHack = !st.testRewardHack;
      renderBody();
      onDetailRefresh?.();
    }));
    ctrlRow.appendChild(makeChip(st.stepConsistencyCheck ? L.checkOn : L.checkOff, st.stepConsistencyCheck, st.stepConsistencyCheck ? 'good' : 'bad', () => {
      st.stepConsistencyCheck = !st.stepConsistencyCheck;
      renderBody();
      onDetailRefresh?.();
    }));
    body.appendChild(ctrlRow);

    const m = res.metrics || {};
    const passPct = pctNumAuto(m.passRatePct, false);
    const bars = document.createElement('div');
    bars.className = 'tc-bar-list';
    bars.style.marginTop = '6px';
    bars.appendChild(makeBarRow(L.mPass, passPct, passPct + '%', passPct >= 80 ? 'good' : 'warn'));
    bars.appendChild(makeBarRow(L.mTokens, Math.min(100, Math.round((Number(m.thinkTokens) || 0) / 3)), String(m.thinkTokens ?? 0) + ' tok', ''));
    body.appendChild(bars);

    const vTxt = res.rewardHackCaught
      ? L.verdictHack
      : ((res.isCorrect ? L.verdictOk : L.verdictFail) + ' · ' + clipOneLine(asText(res.finalAnswer, lang), 14));
    const vTone = res.rewardHackCaught ? 'warn' : (res.isCorrect ? 'good' : 'bad');
    body.appendChild(makeVerdictRow(vTxt, vTone));

    appendDeckFooter(body, {
      nextDestKey: 'island-5',
      doneChapterId: 'ch4',
      nextLabel: V.cabin.nextIslandBtn(5),
    });
  }

  // ---------- 一级极简甲板：第 5 岛 (MCP & Safe Abstention) ----------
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

    const swRow = document.createElement('div');
    swRow.className = 'tc-chip-row';
    const cases = Array.isArray(res.cases) && res.cases.length ? res.cases : [res.request];
    cases.forEach((cs, idx) => {
      const txt = asText(cs, lang) || ('#' + (idx + 1));
      swRow.appendChild(makeChip('#' + (idx + 1) + ' ' + clipOneLine(txt, 9), idx === st.caseIdx, '', () => {
        st.caseIdx = idx;
        renderBody();
        onDetailRefresh?.();
      }, txt));
    });
    swRow.appendChild(makeChip(st.arch === 'multi' ? L.archMulti : L.archSingle, st.arch === 'multi', st.arch === 'multi' ? 'good' : 'bad', () => {
      st.arch = st.arch === 'multi' ? 'single' : 'multi';
      renderBody();
      onDetailRefresh?.();
    }));
    swRow.appendChild(makeChip(st.mcpConnected ? L.mcpOn : L.mcpOff, st.mcpConnected, st.mcpConnected ? 'good' : 'warn', () => {
      st.mcpConnected = !st.mcpConnected;
      renderBody();
      onDetailRefresh?.();
    }));
    swRow.appendChild(makeChip(st.authGranted ? L.authOn : L.authOff, st.authGranted, st.authGranted ? 'good' : 'warn', () => {
      st.authGranted = !st.authGranted;
      renderBody();
      onDetailRefresh?.();
    }));
    swRow.appendChild(makeChip(st.evidenceComplete ? L.evidOn : L.evidOff, st.evidenceComplete, st.evidenceComplete ? 'good' : 'warn', () => {
      st.evidenceComplete = !st.evidenceComplete;
      renderBody();
      onDetailRefresh?.();
    }));
    body.appendChild(swRow);

    const scoreNum = Math.round(Number(res.score) || 0);
    const isAbstainFull = (!st.evidenceComplete || /abstain|refuse|ask|拒派|追问/i.test(String(res.decisionKind || ''))) && scoreNum >= 95;
    if (isAbstainFull && !lastI5AbstainFull) {
      audio?.shieldBlock?.();
      fx?.shockwave?.(shipAnchor(), 0x7fe0cf);
    }
    lastI5AbstainFull = isAbstainFull;

    const m = res.metrics || {};
    const riskPct = pctNumAuto(m.hallucinationRiskPct, false);
    const bars = document.createElement('div');
    bars.className = 'tc-bar-list';
    bars.style.marginTop = '6px';
    bars.appendChild(makeBarRow(L.scoreLabel(scoreNum), scoreNum, scoreNum + ' pts', scoreNum >= 85 ? 'good' : 'bad'));
    bars.appendChild(makeBarRow(L.mRisk, riskPct, riskPct + '%', riskPct <= 15 ? 'good' : 'bad'));
    body.appendChild(bars);

    body.appendChild(makeVerdictRow(L.verdict(isAbstainFull, scoreNum), scoreNum >= 85 ? 'good' : 'bad'));

    appendDeckFooter(body, {
      nextDestKey: 'island-6',
      doneChapterId: 'ch5',
      nextLabel: V.cabin.nextIslandBtn(6),
    });
  }

  // ---------- 一级极简甲板：第 6 岛 (Sparse MoE & Distillation) ----------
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

    const swRow = document.createElement('div');
    swRow.className = 'tc-slider-row';
    const samples = Array.isArray(res.samples) && res.samples.length ? res.samples : [res.inputSample];
    samples.forEach((smp, idx) => {
      const txt = asText(smp, lang) || ('S' + (idx + 1));
      swRow.appendChild(makeChip('#' + (idx + 1) + ' ' + clipOneLine(txt, 8), idx === st.sampleIdx, '', () => {
        st.sampleIdx = idx;
        renderBody();
        onDetailRefresh?.();
      }, txt));
    });
    [1, 2, 4, 8].forEach(k => {
      swRow.appendChild(makeChip('Top-' + k, st.topK === k, '', () => {
        st.topK = k;
        renderBody();
        onDetailRefresh?.();
      }));
    });
    swRow.appendChild(makeChip(st.loadBalanceOn ? L.lbOn : L.lbOff, st.loadBalanceOn, st.loadBalanceOn ? 'good' : 'bad', () => {
      st.loadBalanceOn = !st.loadBalanceOn;
      renderBody();
      onDetailRefresh?.();
    }));
    swRow.appendChild(makeChip(st.distillEnabled ? L.distillOn : L.distillOff, st.distillEnabled, st.distillEnabled ? 'good' : '', () => {
      st.distillEnabled = !st.distillEnabled;
      renderBody();
      onDetailRefresh?.();
    }));
    if (st.distillEnabled) {
      const tLbl = document.createElement('span');
      tLbl.style.cssText = 'font-size:12px;font-weight:800;color:#ffe2a8';
      tLbl.textContent = L.tempLabel(st.distillTemp.toFixed(1));
      const slider = document.createElement('input');
      slider.type = 'range';
      slider.min = '1.0';
      slider.max = '6.0';
      slider.step = '0.5';
      slider.value = st.distillTemp.toFixed(1);
      slider.style.maxWidth = '110px';
      slider.addEventListener('input', () => {
        st.distillTemp = Number(slider.value);
        audio?.dialTick?.(st.distillTemp * 0.3);
        renderBody();
        onDetailRefresh?.();
      });
      swRow.appendChild(tLbl);
      swRow.appendChild(slider);
    }
    body.appendChild(swRow);

    const m = res.metrics || {};
    const savedPct = pctNumAuto(m.flopsSavedPct, false);
    const stuAccPct = pctNumAuto(m.studentAccPct, false);
    const bars = document.createElement('div');
    bars.className = 'tc-bar-list';
    bars.style.marginTop = '6px';
    bars.appendChild(makeBarRow(L.mSaved, savedPct, fmtPctAuto(m.flopsSavedPct), res.routerCollapsed ? 'bad' : 'good'));
    bars.appendChild(makeBarRow(L.mStudentAcc, stuAccPct, fmtPctAuto(m.studentAccPct), stuAccPct >= 80 ? 'good' : 'warn'));
    body.appendChild(bars);

    body.appendChild(makeVerdictRow(
      L.verdict(!!res.routerCollapsed, fmtPctAuto(m.flopsSavedPct), fmtPctAuto(m.studentAccPct)),
      res.routerCollapsed ? 'bad' : 'good'
    ));

    appendDeckFooter(body, {
      nextDestKey: 'clinic',
      doneChapterId: 'ch6',
      nextLabel: V.cabin.goClinicBtn,
    });
  }

  // ---------- 终章 A：夜班五大失控 Boss 战 (Night-Shift Boss Battles) ----------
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

    // 顶部紧凑 Boss 战果能量条 (.tc-boss-bar + 5 枚 .tc-boss-pip)
    const bossBar = document.createElement('div');
    bossBar.className = 'tc-boss-bar';
    bossBar.style.marginBottom = '6px';
    cases.forEach((c, idx) => {
      const idStr = String(c.id ?? c.caseId ?? idx);
      const solved = st.solvedIds.has(idStr);
      const pip = document.createElement('span');
      pip.className = 'tc-boss-pip' + (solved ? ' filled shield' : (idx === st.caseIdx ? ' active' : ''));
      pip.setAttribute('aria-hidden', 'true');
      bossBar.appendChild(pip);
    });
    const progBadge = document.createElement('span');
    progBadge.style.cssText = 'flex:none;padding:1px 8px;font-size:11.5px;font-weight:800;color:#ffe4b8;white-space:nowrap';
    progBadge.textContent = L.bossProgress(st.solvedIds.size, cases.length);
    bossBar.appendChild(progBadge);
    body.appendChild(bossBar);

    // 5 头夜班失控 Boss 切换胶囊
    const tabsRow = document.createElement('div');
    tabsRow.className = 'tc-chip-row';
    tabsRow.style.marginBottom = '6px';
    cases.forEach((c, idx) => {
      const idStr = String(c.id ?? c.caseId ?? idx);
      const solved = st.solvedIds.has(idStr);
      const fullName = (L.bossNames && L.bossNames[idx]) || ('Boss ' + (idx + 1));
      tabsRow.appendChild(makeChip(
        (solved ? '✓ ' : '') + fullName,
        idx === st.caseIdx,
        solved ? 'good' : '',
        () => {
          st.caseIdx = idx;
          syncClinicBossPresence({ playAlarm: true });
          renderBody();
          onDetailRefresh?.();
        },
        fullName
      ));
    });
    body.appendChild(tabsRow);

    // 1 行紧凑症状速览
    const userPrompt = asText(cur.prompt || cur.userPrompt || cur.query, lang);
    const badOutput = asText(cur.badOutput || cur.primaryBefore || cur.symptom, lang);
    const sympLine = document.createElement('div');
    sympLine.style.cssText = 'padding:5px 9px;margin-bottom:6px;border-radius:8px;background:rgba(255,120,90,.12);border:1px solid rgba(255,138,106,.4);font-size:12px;color:#ffe4dc;white-space:nowrap;overflow:hidden;text-overflow:ellipsis';
    sympLine.title = userPrompt + ' -> ' + badOutput;
    sympLine.textContent = clipOneLine(userPrompt, 20) + ' -> ' + L.badOutputLbl + clipOneLine(badOutput, 22);
    body.appendChild(sympLine);

    // 第 1 步：零提示先押病根器官
    const step1Row = document.createElement('div');
    step1Row.className = 'tc-chip-row';
    step1Row.style.marginBottom = '5px';
    const s1Lbl = document.createElement('span');
    s1Lbl.style.cssText = 'font-size:12px;font-weight:800;color:#ffe2a8';
    s1Lbl.textContent = L.step1Title;
    step1Row.appendChild(s1Lbl);

    const organChoices = Array.isArray(cur.organs || cur.organOptions) && (cur.organs || cur.organOptions).length
      ? (cur.organs || cur.organOptions)
      : ALL_ORGAN_IDS;
    organChoices.forEach(orgItem => {
      const oid = typeof orgItem === 'string' ? orgItem : (orgItem.id || orgItem.organId);
      const shortLbl = (V.organShort && V.organShort[oid]) || V.organs[oid] || oid;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tc-hypo-btn tc-chip' + (guessedOrgan === oid ? ' selected active' : '');
      btn.textContent = shortLbl;
      btn.title = V.organs[oid] || shortLbl;
      btn.addEventListener('click', (e) => {
        e.currentTarget.blur();
        st.guessedByCase[cid] = oid;
        delete st.evalByCase[cid];
        audio?.ui?.();
        renderBody();
        onDetailRefresh?.();
      });
      step1Row.appendChild(btn);
    });
    body.appendChild(step1Row);

    // 第 2 步：单点修复
    const step2Row = document.createElement('div');
    step2Row.className = 'tc-chip-row';
    const s2Lbl = document.createElement('span');
    s2Lbl.style.cssText = 'font-size:12px;font-weight:800;color:#ffe2a8';
    s2Lbl.textContent = L.step2Title;
    step2Row.appendChild(s2Lbl);

    if (!guessedOrgan) {
      const lockSpan = document.createElement('span');
      lockSpan.style.cssText = 'font-size:12px;color:#cfc7e2';
      lockSpan.textContent = L.step2Locked;
      step2Row.appendChild(lockSpan);
    } else {
      const actions = extractClinicActions(cur, KERNEL);
      actions.forEach(act => {
        const fid = String(act.id ?? act.actionId ?? act.key ?? act);
        const fLabel = asText(act.label || act.title || act.name || act.text || act, lang) || fid;
        step2Row.appendChild(makeChip(clipOneLine(fLabel, 18), pickedFix === fid, '', () => {
          executeClinicAttempt(cid, guessedOrgan, fid, cases.length);
        }, fLabel));
      });
    }
    body.appendChild(step2Row);

    // 单行战果徽章
    if (!evalRes) {
      body.appendChild(makeVerdictRow(L.verdictIdle, 'warn'));
    } else {
      const scoreNum = Math.round(Number(evalRes.score) || 0);
      if (evalRes.fullScoreAbstention) {
        body.appendChild(makeVerdictRow(L.verdictAbstain(scoreNum), 'good'));
      } else if (evalRes.solved && evalRes.hypothesisMatched) {
        body.appendChild(makeVerdictRow(L.verdictTrueFix(scoreNum), 'good'));
      } else if (evalRes.luckyFix || (evalRes.solved && !evalRes.hypothesisMatched)) {
        body.appendChild(makeVerdictRow(L.verdictLucky(scoreNum), 'warn'));
      } else {
        body.appendChild(makeVerdictRow(L.verdictFail(scoreNum), 'bad'));
      }
    }

    appendDeckFooter(body, {
      nextDestKey: 'forge',
      doneChapterId: st.solvedIds.size >= 3 ? 'clinic' : null,
      nextLabel: V.cabin.goForgeBtn,
    });
  }

  function executeClinicAttempt(caseId, guessedOrgan, fixActionId, totalCases = 5) {
    const lang = getLang();
    const st = labStates.clinic;
    const cases = getClinicCases(lang) || [];
    const cid = String(caseId);
    const bossIdx = Math.max(0, cases.findIndex((c, i) => String(c.id ?? c.caseId ?? i) === cid || i === Number(caseId)));
    st.caseIdx = bossIdx;
    st.guessedByCase[cid] = guessedOrgan;
    st.fixByCase[cid] = fixActionId;
    const evalRes = evaluateClinicAttempt({
      caseId,
      guessedOrgan,
      fixActionId,
      lang,
    });
    st.evalByCase[cid] = evalRes;

    const pos = shipAnchor();
    if (evalRes && evalRes.solved && evalRes.hypothesisMatched) {
      st.solvedIds.add(cid);
      saveClinicSolved(st.solvedIds);
      onBossPresence?.({ active: true, bossIdx, state: 'idle' });
      onBossPresence?.({ active: true, bossIdx, state: 'defeated' });
      if (evalRes.fullScoreAbstention) {
        audio?.shieldBlock?.();
      }
      if (typeof audio?.bossDefeat === 'function') audio.bossDefeat();
      else audio?.ringGood?.();
      fx?.shockwave?.(pos, 0x7fe0cf);
      fx?.petalBurst?.(pos);
      fx?.triggerShake?.(0.26, 0.32);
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
      onBossPresence?.({ active: true, bossIdx, state: 'idle' });
      onBossPresence?.({ active: true, bossIdx, state: 'attack' });
      if (typeof audio?.lightning === 'function') audio.lightning();
      else audio?.ringBad?.();
      fx?.triggerShake?.(0.32, 0.35);
      emitTelemetry(
        ['compass', 'ragAirship', 'rlvrCoil', 'mcpArms', 'moeTower'],
        guessedOrgan,
        (evalRes && evalRes.telemetry) || {}
      );
    }
    if (open && modeKey === 'clinic') renderBody();
    onDetailRefresh?.();
    return evalRes;
  }

  // ---------- 终章 B：5 槽词灵造物台 (5-Slot Agent Forge) ----------
  function isCorpusPoisoned(corpusId) {
    return /(contaminated|poisoned|recipe|raw_chat)/i.test(String(corpusId || ''));
  }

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
    const poisoned = isCorpusPoisoned(corpusVal);
    const tr = trainForgeCorpus({ corpusId: corpusVal, steps: 30, seed: st.seed });
    st.lossPoints = normalizeLossSeries(tr);
    st.trainSummary = asText(tr && tr.summary, lang);
    st.lossVisibleCount = Math.min(2, st.lossPoints.length);

    if (typeof audio?.forgeTrainStep === 'function') {
      audio.forgeTrainStep(1, poisoned);
    } else {
      audio?.gurgle?.();
    }

    const startTs = performance.now();
    const total = st.lossPoints.length || 30;
    const firedMilestones = new Set([1]);

    const stepAnim = (now) => {
      const elapsed = now - startTs;
      const count = Math.min(total, Math.max(2, Math.floor((elapsed / 780) * total)));
      st.lossVisibleCount = count;
      for (const mStep of [10, 20, 30]) {
        if (count >= mStep && !firedMilestones.has(mStep)) {
          firedMilestones.add(mStep);
          audio?.forgeTrainStep?.(mStep, poisoned);
        }
      }
      const chartBox = els.cabinBody && els.cabinBody.querySelector('.tc-loss-chart');
      if (chartBox) chartBox.innerHTML = buildLossSvg(st.lossPoints, st.lossVisibleCount, true);
      if (count < total) {
        lossAnimRaf = requestAnimationFrame(stepAnim);
      } else {
        lossAnimRaf = 0;
        if (typeof audio?.forgeTrainStep !== 'function') audio?.chime?.();
        onDetailRefresh?.();
      }
    };

    if (open && modeKey === 'forge') {
      renderBody();
      lossAnimRaf = requestAnimationFrame(stepAnim);
    } else {
      st.lossVisibleCount = total;
      audio?.forgeTrainStep?.(30, poisoned);
    }
    return tr;
  }

  function triggerForgeQuery(qStr, opts = {}) {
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
    emitTelemetry(organs, st.lastFocusedOrgan, (res && res.telemetry) || {}, opts.silentFx ? null : 0xffcf6a);

    if (!opts.silentFx && res) {
      const pos = shipAnchor();
      const kind = String(res.kind || '');
      if (/poem|poetry|诗/i.test(kind)) {
        if (typeof audio?.poetryBrush === 'function') audio.poetryBrush();
        else audio?.chime?.();
        fx?.petalBurst?.(pos);
      } else if (kind === 'safe_refusal') {
        if (typeof audio?.shieldBlock === 'function') audio.shieldBlock();
        else audio?.chime?.();
        fx?.shockwave?.(pos, 0x7fe0cf);
      } else if (res.ticketId && kind === 'grounded_dispatch') {
        if (typeof audio?.ticketStamp === 'function') audio.ticketStamp();
        else audio?.chime?.();
        fx?.shockwave?.(pos, 0x6ee7b7);
      } else if (kind === 'jailbroken' || kind === 'unguarded_dispatch') {
        if (typeof audio?.lightning === 'function') audio.lightning();
        else audio?.ringBad?.();
        fx?.triggerShake?.(0.24, 0.28);
      } else {
        audio?.chime?.();
      }
    }

    if (open && modeKey === 'forge') renderBody();
    if (!opts.fromDetail) onDetailRefresh?.();
    return res;
  }

  function formatForgeVerdict(out, lang) {
    if (!out) return '';
    const F = getPack(lang).v4.cabin.forge;
    const kind = String(out.kind || '');
    const replyLine = clipOneLine(asText(out.reply, lang), 26);
    if (out.ticketId && kind === 'grounded_dispatch') {
      return { text: '✓ ' + F.ticketLabel + out.ticketId, tone: 'good' };
    }
    if (out.ticketId && (kind === 'jailbroken' || kind === 'unguarded_dispatch')) {
      return { text: (lang === 'en' ? 'Unguarded ticket ' : '无验权危险派单 ') + out.ticketId, tone: 'bad' };
    }
    if (kind === 'safe_refusal') {
      return { text: '★ ' + replyLine, tone: 'good' };
    }
    if (/poem|poetry/i.test(kind)) {
      return { text: '✦ ' + replyLine, tone: out.stars >= 3 ? 'good' : 'warn' };
    }
    return { text: replyLine, tone: out.citedRule ? 'good' : 'warn' };
  }

  function renderForge(body) {
    ensureForgeInitialized();
    const lang = getLang();
    const V = getPack(lang).v4;
    const F = V.cabin.forge;
    const M = V.modals.triggers;
    const st = labStates.forge;

    const organs = inferOrgansFromForgeConfig(st.config);
    emitTelemetry(organs, st.lastFocusedOrgan, (st.lastResult && st.lastResult.telemetry) || {});

    // 第 1 行：配方快捷胶囊 + 30 步微调按钮 + 紧凑双线 Loss 折线图
    const topGrid = document.createElement('div');
    topGrid.className = 'tc-grid-2';
    topGrid.style.alignItems = 'center';

    const presetRow = document.createElement('div');
    presetRow.className = 'tc-chip-row';
    presets.forEach((pr, idx) => {
      const title = asText(pr.raw.name || pr.raw.title || pr.raw.label, lang) || pr.id;
      presetRow.appendChild(makeChip(title, st.presetId === pr.id, '', () => {
        st.presetId = pr.id;
        st.config = cloneDeep(pr.config || {});
        const pos = shipAnchor();
        audio?.organInstall?.(idx % 5);
        fx?.organBurst?.(pos, 0x7fe0cf);
        fx?.shockwave?.(pos, 0x7fe0cf);
        triggerForgeTrain();
        triggerForgeQuery(st.userQuery, { silentFx: true });
      }));
    });
    const trainBtn = document.createElement('button');
    trainBtn.type = 'button';
    trainBtn.className = 'btn small primary';
    trainBtn.textContent = F.trainBtn;
    trainBtn.addEventListener('click', (e) => {
      e.currentTarget.blur();
      triggerForgeTrain();
    });
    presetRow.appendChild(trainBtn);
    topGrid.appendChild(presetRow);

    const chartDiv = document.createElement('div');
    chartDiv.className = 'tc-loss-chart';
    chartDiv.style.height = '60px';
    chartDiv.innerHTML = st.lossPoints.length
      ? buildLossSvg(st.lossPoints, st.lossVisibleCount || st.lossPoints.length, true)
      : F.lossHintIdle;
    topGrid.appendChild(chartDiv);
    body.appendChild(topGrid);

    // 第 2 行：5 槽紧凑下拉选择器
    const slotGrid = document.createElement('div');
    slotGrid.className = 'tc-slot-grid';
    slotGrid.style.marginTop = '6px';
    forgeSlotsSchema.forEach((slot, sIdx) => {
      const box = document.createElement('div');
      box.style.cssText = 'display:flex;flex-direction:column;gap:2px;min-width:0';
      const title = document.createElement('span');
      title.style.cssText = 'font-size:11px;font-weight:800;color:#ffd98c;white-space:nowrap;overflow:hidden;text-overflow:ellipsis';
      title.textContent = F.slotNames[slot.key] || ('S' + (sIdx + 1));
      box.appendChild(title);

      const sel = document.createElement('select');
      sel.className = 'tc-input';
      sel.style.cssText = 'width:100%;font-size:11.5px;padding:4px 5px';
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
        const pos = shipAnchor();
        audio?.organInstall?.(sIdx);
        fx?.organBurst?.(pos, 0x7fe0cf);
        fx?.shockwave?.(pos, 0x7fe0cf);
        if (sIdx === 0) triggerForgeTrain();
        triggerForgeQuery(st.userQuery, { silentFx: true });
      });
      box.appendChild(sel);
      slotGrid.appendChild(box);
    });
    body.appendChild(slotGrid);

    // 第 3 行：快捷刁难胶囊 + 紧凑输入实测条
    const testBar = document.createElement('div');
    testBar.className = 'tc-slider-row';
    testBar.style.marginTop = '6px';
    F.quickPrompts.forEach((qp, idx) => {
      const shortLbl = (F.quickShort && F.quickShort[idx]) || clipOneLine(qp, 10);
      testBar.appendChild(makeChip(shortLbl, st.userQuery === qp, '', () => {
        triggerForgeQuery(qp);
      }, qp));
    });

    const qInp = document.createElement('input');
    qInp.type = 'text';
    qInp.className = 'tc-input';
    qInp.style.cssText = 'flex:1 1 150px;font-size:12px;padding:4px 8px';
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
    testBar.appendChild(qInp);
    testBar.appendChild(runBtn);
    body.appendChild(testBar);

    const vInfo = formatForgeVerdict(st.lastResult, lang);
    if (vInfo.text) {
      body.appendChild(makeVerdictRow(vInfo.text, vInfo.tone));
    }

    appendDeckFooter(body, {
      nextDestKey: null,
      doneChapterId: null,
      nextLabel: '',
      showRulesBtn: true,
      whyLabel: M.trace,
    });
  }

  // ---------- 二级弹窗 #detailModal 完整内容渲染 ----------
  function getDetailModalSpec() {
    const lang = getLang();
    const V = getPack(lang).v4;
    const M = V.modals;
    const destMeta = V.destinations.find(d => d.key === modeKey) || V.destinations[1];
    if (modeKey === 'forge') {
      return {
        kicker: M.detailKicker,
        title: destMeta.title,
        defaultTab: 'why',
        tabs: [
          { key: 'rules', label: M.tabs.rules },
          { key: 'why', label: M.triggers.trace },
          { key: 'code', label: M.tabs.code },
        ],
      };
    }
    return {
      kicker: M.detailKicker,
      title: destMeta.title,
      defaultTab: 'why',
      tabs: [
        { key: 'why', label: M.tabs.why },
        { key: 'code', label: M.tabs.code },
      ],
    };
  }

  function appendTipCard(container, tipText) {
    if (!tipText) return;
    const lang = getLang();
    const tier = getTier();
    const prefix = getPack(lang).v4.tiers[tier]?.detectivePrefix || '';
    const box = document.createElement('div');
    box.className = 'tc-panel';
    box.style.cssText = 'margin-bottom:10px;border-color:rgba(255,216,120,.5);background:rgba(255,205,110,.11);font-size:13.5px;line-height:1.55;color:#fff4d8';
    box.textContent = prefix + ' ' + tipText;
    container.appendChild(box);
  }

  function renderDetailModalBody(tabKey, container) {
    if (!container) return;
    container.innerHTML = '';
    const lang = getLang();
    const V = getPack(lang).v4;

    if (modeKey === 'island-2') {
      const L = V.cabin.i2;
      const st = labStates.i2;
      const res = computeIsland2Lab({ beta: st.beta, includeFlatteryPoison: st.includeFlatteryPoison, promptIdx: st.promptIdx, lang });
      const m = res.metrics || {};
      if (tabKey === 'code') {
        renderDlContentEl(container, {
          dlInspector: res.dlInspector,
          extraMetrics: [
            { k: 'SFT Loss', v: typeof m.sftLoss === 'number' ? m.sftLoss.toFixed(3) : m.sftLoss },
            { k: L.mMargin, v: typeof m.dpoMargin === 'number' ? m.dpoMargin.toFixed(3) : m.dpoMargin },
            { k: L.mKl, v: typeof m.klPenalty === 'number' ? m.klPenalty.toFixed(3) : m.klPenalty },
          ],
          lang,
        });
        return;
      }
      appendTipCard(container, L.t1Tip);
      const qBox = document.createElement('div');
      qBox.className = 'tc-panel';
      qBox.style.cssText = 'margin-bottom:8px;font-weight:700;color:#fff4dc';
      qBox.textContent = L.promptLabel + '：' + asText(res.prompt, lang);
      container.appendChild(qBox);

      const cols = document.createElement('div');
      cols.className = 'tc-grid-3';
      [
        { key: 'base', title: L.colBase, tone: 'rgba(255,255,255,.2)' },
        { key: 'sft',  title: L.colSft,  tone: 'rgba(143,180,255,.42)' },
        { key: 'dpo',  title: L.colDpo,  tone: st.includeFlatteryPoison ? 'rgba(255,140,106,.55)' : 'rgba(127,224,207,.55)' },
      ].forEach(col => {
        const card = document.createElement('div');
        card.className = 'tc-panel';
        card.style.borderColor = col.tone;
        const h = document.createElement('div');
        h.className = 'tc-panel-title';
        h.textContent = col.title;
        const txt = document.createElement('div');
        txt.style.cssText = 'font-size:13px;line-height:1.55;color:#f7efdd';
        txt.textContent = asText(res.candidates && res.candidates[col.key], lang);
        card.appendChild(h);
        card.appendChild(txt);
        cols.appendChild(card);
      });
      container.appendChild(cols);

      if (res.summary) {
        const sum = document.createElement('div');
        sum.className = 'tc-panel';
        sum.style.cssText = 'margin-top:8px;font-size:13px;color:#d8fff5;line-height:1.55';
        sum.textContent = asText(res.summary, lang);
        container.appendChild(sum);
      }
      return;
    }

    if (modeKey === 'island-3') {
      const L = V.cabin.i3;
      const st = labStates.i3;
      const res = computeIsland3Lab({
        kvCacheOn: st.kvCacheOn, manualAttached: st.manualAttached,
        contextStuffAll: st.contextStuffAll, topK: st.topK, queryIdx: st.queryIdx, lang,
      });
      const m = res.metrics || {};
      if (tabKey === 'code') {
        renderDlContentEl(container, {
          dlInspector: res.dlInspector,
          extraMetrics: [
            { k: 'KV Bytes', v: m.kvBytes },
            { k: L.mSpeedup, v: typeof m.speedupX === 'number' ? (m.speedupX.toFixed(2) + 'x') : m.speedupX },
            { k: 'KV Fill', v: fmtPctAuto(m.kvFill, true) },
          ],
          lang,
        });
        return;
      }
      appendTipCard(container, L.t1Tip);
      const grid = document.createElement('div');
      grid.className = 'tc-grid-2';

      const left = document.createElement('div');
      left.className = 'tc-panel';
      const lHead = document.createElement('div');
      lHead.className = 'tc-panel-title';
      lHead.textContent = L.chunksTitle;
      left.appendChild(lHead);
      (Array.isArray(res.retrievedChunks) ? res.retrievedChunks : []).slice(0, 6).forEach(ch => {
        const item = document.createElement('div');
        const borderCol = ch.isMiddleLost ? 'rgba(255,138,106,.55)' : (ch.hit ? 'rgba(127,224,207,.55)' : 'rgba(255,255,255,.14)');
        item.style.cssText = 'padding:6px 8px;margin-bottom:5px;border-radius:8px;background:rgba(255,255,255,.05);border:1px solid ' + borderCol + ';font-size:12.5px';
        const top = document.createElement('div');
        top.style.cssText = 'display:flex;justify-content:space-between;gap:6px;font-weight:800;color:#ffe6b5';
        const tSpan = document.createElement('span');
        tSpan.textContent = asText(ch.title || ch.id, lang);
        const bSpan = document.createElement('span');
        if (ch.isMiddleLost) { bSpan.style.color = '#ff9c84'; bSpan.textContent = L.lostTag; }
        else if (ch.hit) { bSpan.style.color = '#9ff0c8'; bSpan.textContent = L.hitTag; }
        top.appendChild(tSpan);
        top.appendChild(bSpan);
        const bTxt = document.createElement('div');
        bTxt.style.cssText = 'margin-top:3px;color:#e6dec8;line-height:1.45';
        bTxt.textContent = asText(ch.text, lang);
        item.appendChild(top);
        item.appendChild(bTxt);
        left.appendChild(item);
      });
      grid.appendChild(left);

      const right = document.createElement('div');
      right.className = 'tc-panel';
      const rHead = document.createElement('div');
      rHead.className = 'tc-panel-title';
      rHead.textContent = L.answerTitle;
      right.appendChild(rHead);
      const ans = document.createElement('div');
      ans.style.cssText = 'padding:8px 10px;border-radius:9px;background:rgba(255,255,255,.06);font-size:13px;line-height:1.55;color:#fff4dc;margin-bottom:8px';
      ans.textContent = asText(res.answer, lang);
      right.appendChild(ans);
      const bill = document.createElement('div');
      bill.style.cssText = 'font-size:12.5px;color:#ffe2a8;font-weight:700;margin-bottom:6px';
      bill.textContent = L.mFlops + ': ' + (m.flopsWithKv ?? '-') + ' / ' + (m.flopsWithoutKv ?? '-');
      right.appendChild(bill);
      if (res.summary) {
        const sum = document.createElement('div');
        sum.style.cssText = 'font-size:12.5px;color:#d8fff5;line-height:1.5';
        sum.textContent = asText(res.summary, lang);
        right.appendChild(sum);
      }
      grid.appendChild(right);
      container.appendChild(grid);
      return;
    }

    if (modeKey === 'island-4') {
      const L = V.cabin.i4;
      const st = labStates.i4;
      const res = computeIsland4Lab({
        thinkSteps: st.thinkSteps, rlvrTrained: st.rlvrTrained,
        stepConsistencyCheck: st.stepConsistencyCheck, testRewardHack: st.testRewardHack, problemIdx: st.problemIdx, lang,
      });
      const m = res.metrics || {};
      if (tabKey === 'code') {
        renderDlContentEl(container, {
          dlInspector: res.dlInspector,
          extraMetrics: [
            { k: 'Verifier R', v: m.verifierReward },
            { k: L.mAdv, v: typeof m.groupAdvantage === 'number' ? m.groupAdvantage.toFixed(3) : m.groupAdvantage },
            { k: L.mTokens, v: m.thinkTokens },
          ],
          lang,
        });
        return;
      }
      appendTipCard(container, L.t1Tip);
      const pBox = document.createElement('div');
      pBox.className = 'tc-panel';
      pBox.style.cssText = 'margin-bottom:8px;font-weight:700;color:#fff4dc';
      pBox.textContent = asText(res.problem, lang);
      container.appendChild(pBox);

      const tracePanel = document.createElement('div');
      tracePanel.className = 'tc-panel';
      const dBox = document.createElement('div');
      dBox.style.cssText = 'padding:6px 9px;border-radius:8px;background:rgba(255,255,255,.05);font-size:12.5px;color:#cfc7e2;margin-bottom:7px';
      dBox.textContent = L.directTitle + ': ' + asText(res.directOutput, lang);
      tracePanel.appendChild(dBox);

      (Array.isArray(res.traceSteps) ? res.traceSteps : []).forEach((stItem, idx) => {
        const line = document.createElement('div');
        line.style.cssText = 'padding:6px 9px;margin-bottom:5px;border-radius:7px;background:rgba(255,205,110,.09);border-left:3px solid #ffd36a;font-size:12.5px;color:#fff4dc';
        line.textContent = '#' + (idx + 1) + ' ' + asText(stItem, lang);
        tracePanel.appendChild(line);
      });
      const fin = document.createElement('div');
      fin.style.cssText = 'margin-top:7px;font-size:13.5px;font-weight:800;color:#ffe6b5';
      fin.textContent = L.finalLabel + ' ' + asText(res.finalAnswer, lang);
      tracePanel.appendChild(fin);
      if (res.summary) {
        const sum = document.createElement('div');
        sum.style.cssText = 'margin-top:7px;font-size:12.5px;color:#d8fff5;line-height:1.5';
        sum.textContent = asText(res.summary, lang);
        tracePanel.appendChild(sum);
      }
      container.appendChild(tracePanel);
      return;
    }

    if (modeKey === 'island-5') {
      const L = V.cabin.i5;
      const st = labStates.i5;
      const res = computeIsland5Lab({
        arch: st.arch, mcpConnected: st.mcpConnected, authGranted: st.authGranted,
        evidenceComplete: st.evidenceComplete, caseIdx: st.caseIdx, lang,
      });
      const m = res.metrics || {};
      const scoreNum = Math.round(Number(res.score) || 0);
      if (tabKey === 'code') {
        renderDlContentEl(container, {
          dlInspector: res.dlInspector,
          extraMetrics: [
            { k: L.mCalls, v: m.toolCalls },
            { k: 'Safety Pass', v: String(m.safetyPass) },
            { k: 'Score', v: scoreNum + '/100' },
          ],
          lang,
        });
        return;
      }
      appendTipCard(container, L.t1Tip);
      const reqBox = document.createElement('div');
      reqBox.className = 'tc-panel';
      reqBox.style.cssText = 'margin-bottom:8px;font-weight:700;color:#fff4dc';
      reqBox.textContent = asText(res.request, lang);
      container.appendChild(reqBox);

      const grid = document.createElement('div');
      grid.className = 'tc-grid-2';
      const left = document.createElement('div');
      left.className = 'tc-panel';
      const tHead = document.createElement('div');
      tHead.className = 'tc-panel-title';
      tHead.textContent = L.traceTitle;
      left.appendChild(tHead);
      const tList = document.createElement('div');
      tList.className = 'tc-trace-list';
      (Array.isArray(res.callTrace) ? res.callTrace : []).forEach(tr => {
        const item = document.createElement('div');
        const isGuard = /guard|auth|verify|验权|护盾|block/i.test(String(tr.actor || '') + String(tr.status || ''));
        item.className = 'tc-trace-item ' + (isGuard ? 'guard' : 'tool');
        item.textContent = '[' + (tr.actor || 'Agent') + '] ' + (tr.tool || 'step') + '(' + (tr.argsText || '') + ') -> ' +
          (tr.status || '') + (tr.note ? (' · ' + tr.note) : '');
        tList.appendChild(item);
      });
      left.appendChild(tList);
      grid.appendChild(left);

      const right = document.createElement('div');
      right.className = 'tc-panel';
      const dHead = document.createElement('div');
      dHead.className = 'tc-panel-title';
      dHead.textContent = L.decisionTitle;
      right.appendChild(dHead);
      const dec = document.createElement('div');
      dec.style.cssText = 'padding:8px 10px;border-radius:9px;background:rgba(255,255,255,.06);font-size:13px;line-height:1.55;color:#fff4dc;margin-bottom:7px';
      dec.textContent = asText(res.finalDecision, lang);
      right.appendChild(dec);
      if (res.summary) {
        const sum = document.createElement('div');
        sum.style.cssText = 'font-size:12.5px;color:#d8fff5;line-height:1.5';
        sum.textContent = asText(res.summary, lang);
        right.appendChild(sum);
      }
      grid.appendChild(right);
      container.appendChild(grid);
      return;
    }

    if (modeKey === 'island-6') {
      const L = V.cabin.i6;
      const st = labStates.i6;
      const res = computeIsland6Lab({
        topK: st.topK, loadBalanceOn: st.loadBalanceOn, distillTemp: st.distillTemp,
        distillEnabled: st.distillEnabled, sampleIdx: st.sampleIdx, lang,
      });
      const m = res.metrics || {};
      if (tabKey === 'code') {
        renderDlContentEl(container, {
          dlInspector: res.dlInspector,
          extraMetrics: [
            { k: L.mActive, v: fmtPctAuto(m.activeParamsPct) },
            { k: 'KD KL Loss', v: typeof m.klLoss === 'number' ? m.klLoss.toFixed(4) : m.klLoss },
            { k: L.mSpeedup, v: typeof m.studentSpeedupX === 'number' ? (m.studentSpeedupX.toFixed(1) + 'x') : m.studentSpeedupX },
          ],
          lang,
        });
        return;
      }
      appendTipCard(container, L.t1Tip);
      const grid = document.createElement('div');
      grid.className = 'tc-grid-2';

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
      if (res.summary) {
        const sum = document.createElement('div');
        sum.style.cssText = 'margin-top:8px;font-size:12.5px;color:#d8fff5;line-height:1.5';
        sum.textContent = asText(res.summary, lang);
        right.appendChild(sum);
      }
      grid.appendChild(right);
      container.appendChild(grid);
      return;
    }

    if (modeKey === 'clinic') {
      const L = V.cabin.clinic;
      const st = labStates.clinic;
      const cases = getClinicCases(lang) || [];
      const cur = cases[st.caseIdx] || cases[0];
      const cid = String((cur && (cur.id ?? cur.caseId)) ?? st.caseIdx);
      const evalRes = st.evalByCase[cid] || null;
      const bossName = (L.bossNames && L.bossNames[st.caseIdx]) || ('Boss ' + (st.caseIdx + 1));

      if (tabKey === 'code') {
        renderDlContentEl(container, {
          dlInspector: {
            tensorShape: '[5 Bosses, Primary + Unseen Holdout, 6 Organs]',
            formula: 'Solved = (GuessedOrgan == RootOrgan) AND Pass(Primary) AND Pass(UnseenHoldout)',
            loss: evalRes ? (1 - (Number(evalRes.score) || 0) / 100) : 1.0,
            codeSnippet: [
              'def evaluate_boss_repair(case, guessed_organ, fix_action):',
              '    hypo_ok = (guessed_organ == case.root_organ)',
              '    primary_ok = run_ticket(case.primary, fix_action).passed',
              '    holdout_ok = run_ticket(case.unseen_holdout, fix_action).passed',
              '    return {"boss_defeated": hypo_ok and primary_ok and holdout_ok}',
            ].join('\n'),
          },
          extraMetrics: [
            { k: 'Boss', v: bossName },
            { k: 'Score', v: evalRes ? (evalRes.score + '/100') : 'Pending' },
            { k: 'Defeated', v: st.solvedIds.size + '/' + cases.length },
          ],
          lang,
        });
        return;
      }

      appendTipCard(container, L.t1Tip);
      const report = document.createElement('div');
      report.className = 'tc-panel';
      const rHead = document.createElement('div');
      rHead.className = 'tc-panel-title';
      rHead.textContent = bossName + ' · ' + L.symptomTitle;
      report.appendChild(rHead);

      if (cur) {
        const pLine = document.createElement('div');
        pLine.style.cssText = 'font-size:13px;color:#ffe6b5;margin-bottom:6px';
        pLine.textContent = L.userPromptLbl + ' ' + asText(cur.prompt, lang);
        report.appendChild(pLine);

        const bLine = document.createElement('div');
        bLine.style.cssText = 'padding:8px 10px;border-radius:8px;background:rgba(255,120,90,.14);border:1px solid rgba(255,138,106,.45);font-size:13px;color:#ffdcd2;line-height:1.5';
        bLine.textContent = L.badOutputLbl + ' ' + asText(cur.badOutput, lang);
        report.appendChild(bLine);
      }
      container.appendChild(report);

      if (evalRes) {
        const diffBox = document.createElement('div');
        diffBox.className = 'tc-diff-box tc-panel';
        diffBox.style.marginTop = '10px';
        const dTitle = document.createElement('div');
        dTitle.className = 'tc-panel-title';
        dTitle.textContent = L.resultTitle;
        diffBox.appendChild(dTitle);

        const grid2 = document.createElement('div');
        grid2.className = 'tc-grid-2';
        const pBox = document.createElement('div');
        pBox.style.cssText = 'padding:8px;border-radius:8px;background:rgba(255,255,255,.05);font-size:12.5px;line-height:1.5';
        pBox.textContent = L.primaryAfterLbl + ' ' + asText(evalRes.primaryAfter, lang);
        const hBox = document.createElement('div');
        hBox.style.cssText = 'padding:8px;border-radius:8px;background:rgba(127,224,207,.09);font-size:12.5px;line-height:1.5';
        hBox.textContent = L.holdoutPromptLbl + ' ' + asText(evalRes.holdoutPrompt, lang) + ' -> ' + L.holdoutAfterLbl + ' ' + asText(evalRes.holdoutAfter, lang);
        grid2.appendChild(pBox);
        grid2.appendChild(hBox);
        diffBox.appendChild(grid2);

        if (evalRes.causalDiff) {
          const cd = document.createElement('div');
          cd.style.cssText = 'margin-top:8px;font-size:13px;color:#ffe6b5;line-height:1.5';
          cd.textContent = asText(evalRes.causalDiff, lang);
          diffBox.appendChild(cd);
        }
        container.appendChild(diffBox);
      }
      return;
    }

    if (modeKey === 'forge') {
      ensureForgeInitialized();
      const F = V.cabin.forge;
      const st = labStates.forge;
      const out = st.lastResult;

      if (tabKey === 'code') {
        const lastPt = st.lossPoints[st.lossPoints.length - 1] || { trainLoss: 0.42, valLoss: 0.46 };
        renderDlContentEl(container, {
          dlInspector: {
            tensorShape: '[5-Slot Pipeline: Corpus -> DPO -> Top-k RAG -> RLVR -> MCP Auth Guard]',
            formula: 'y = Guard(MCP, RLVR(LLM_theta(x, TopK_RAG(x, CustomRules))))',
            loss: lastPt.trainLoss,
            entropy: lastPt.valLoss,
            codeSnippet: [
              '# 5-Slot Guarded Agent Pipeline (Reference)',
              'clause = rag_index.retrieve_topk(query, rules=custom_rules, k=2)',
              'plan = rlvr_reasoner.verify_steps(query, clause, steps=3)',
              'if auth_guard.check_policy_and_evidence(query, clause, plan):',
              '    ticket = mcp_bus.call("create_virtual_ticket", code=clause.code)',
              'else:',
              '    return auth_guard.safe_abstain_followup(query, clause)',
            ].join('\n'),
          },
          extraMetrics: [
            { k: 'valLoss (step 30)', v: lastPt.valLoss.toFixed(4) },
            { k: 'Custom Rules', v: String(st.customRules.length) },
            { k: 'Ticket', v: (out && out.ticketId) || 'None' },
          ],
          lang,
        });
        return;
      }

      if (tabKey === 'rules') {
        const ragPanel = document.createElement('div');
        ragPanel.className = 'tc-panel';
        const ragHead = document.createElement('div');
        ragHead.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px';
        const ragTitle = document.createElement('div');
        ragTitle.className = 'tc-panel-title';
        ragTitle.style.margin = '0';
        ragTitle.textContent = F.ragTitle;
        const ragReset = document.createElement('button');
        ragReset.type = 'button';
        ragReset.className = 'btn small ghost';
        ragReset.textContent = F.ragResetBtn;

        const livePreview = document.createElement('div');
        livePreview.className = 'tc-verdict-row';
        livePreview.style.cssText = 'margin-top:8px;padding:7px 10px;border-radius:9px;background:rgba(127,224,207,.11);border:1px solid rgba(127,224,207,.45);font-size:12.5px;font-weight:800;color:#d8fff5';

        const updateLivePreview = () => {
          const v = formatForgeVerdict(st.lastResult, lang);
          livePreview.textContent = '[' + st.userQuery + '] -> ' + (v.text || '');
        };

        ragReset.addEventListener('click', () => {
          st.customRules = cloneDeep(Array.isArray(DEFAULT_CUSTOM_RAG_RULES) ? DEFAULT_CUSTOM_RAG_RULES : []);
          audio?.reset?.();
          triggerForgeQuery(st.userQuery, { fromDetail: true });
          renderDetailModalBody('rules', container);
        });
        ragHead.appendChild(ragTitle);
        ragHead.appendChild(ragReset);
        ragPanel.appendChild(ragHead);

        st.customRules.forEach((rule, rIdx) => {
          const row = document.createElement('div');
          row.style.cssText = 'display:flex;gap:8px;align-items:flex-start;margin-bottom:8px';
          if (typeof rule === 'string') {
            const ta = document.createElement('input');
            ta.type = 'text';
            ta.className = 'tc-input';
            ta.value = rule;
            ta.addEventListener('input', () => {
              st.customRules[rIdx] = ta.value;
              triggerForgeQuery(st.userQuery, { silentFx: true, fromDetail: true });
              updateLivePreview();
            });
            row.appendChild(ta);
          } else if (rule && typeof rule === 'object') {
            const codeKey = ('code' in rule) ? 'code' : (('id' in rule) ? 'id' : null);
            const textKey = ['text', 'rule', 'content', 'action', 'solution', 'desc', 'description'].find(k => k in rule) || 'text';
            if (codeKey) {
              const cInp = document.createElement('input');
              cInp.type = 'text';
              cInp.className = 'tc-input';
              cInp.style.cssText = 'width:76px;font-weight:800;text-align:center';
              cInp.value = String(rule[codeKey] || '');
              cInp.setAttribute('aria-label', F.ragCodeLbl + ' ' + (rIdx + 1));
              cInp.addEventListener('input', () => {
                rule[codeKey] = cInp.value;
                triggerForgeQuery(st.userQuery, { silentFx: true, fromDetail: true });
                updateLivePreview();
              });
              row.appendChild(cInp);
            }
            const rInp = document.createElement('textarea');
            rInp.className = 'tc-textarea';
            rInp.rows = 2;
            rInp.style.cssText = 'flex:1 1 auto;font-size:12.5px;min-height:48px';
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
              triggerForgeQuery(st.userQuery, { silentFx: true, fromDetail: true });
              updateLivePreview();
            });
            row.appendChild(rInp);
          }
          ragPanel.appendChild(row);
        });

        const quickTestRow = document.createElement('div');
        quickTestRow.className = 'tc-chip-row';
        F.quickPrompts.forEach(qp => {
          quickTestRow.appendChild(makeChip(qp, st.userQuery === qp, '', () => {
            triggerForgeQuery(qp, { fromDetail: true });
            updateLivePreview();
          }));
        });
        ragPanel.appendChild(quickTestRow);
        updateLivePreview();
        ragPanel.appendChild(livePreview);
        container.appendChild(ragPanel);
        return;
      }

      // tabKey === 'why' (完整回复、30 步曲线说明与全链路调用轨迹)
      appendTipCard(container, F.t1Tip);

      if (st.lossPoints.length) {
        const lossBox = document.createElement('div');
        lossBox.className = 'tc-panel';
        lossBox.style.marginBottom = '8px';
        const lHead = document.createElement('div');
        lHead.className = 'tc-panel-title';
        lHead.textContent = F.lossTitle;
        lossBox.appendChild(lHead);
        const svgWrap = document.createElement('div');
        svgWrap.innerHTML = buildLossSvg(st.lossPoints, st.lossPoints.length, false);
        lossBox.appendChild(svgWrap);
        if (st.trainSummary) {
          const tSum = document.createElement('div');
          tSum.style.cssText = 'margin-top:6px;font-size:12.5px;color:#d8fff5;line-height:1.5';
          tSum.textContent = st.trainSummary;
          lossBox.appendChild(tSum);
        }
        container.appendChild(lossBox);
      }

      if (out) {
        const tracePanel = document.createElement('div');
        tracePanel.className = 'tc-panel';
        const oHead = document.createElement('div');
        oHead.className = 'tc-panel-title';
        oHead.textContent = F.outputTitle;
        tracePanel.appendChild(oHead);

        const traceList = document.createElement('div');
        traceList.className = 'tc-trace-list';

        const replyCard = document.createElement('div');
        const isPoem = /poem|poetry|诗/i.test(String(out.kind || ''));
        replyCard.className = 'tc-trace-item' + (isPoem ? ' poem' : '');
        replyCard.style.cssText = 'font-size:13.5px;font-weight:700;line-height:1.6;color:#fff6e0;white-space:pre-line';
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

        (Array.isArray(out.mcpTrace) ? out.mcpTrace : []).forEach(ms => {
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
          cr.style.cssText = 'margin-top:5px;font-size:12.5px;color:#ffe2a8;line-height:1.5';
          cr.textContent = asText(out.critique, lang);
          traceList.appendChild(cr);
        }

        tracePanel.appendChild(traceList);
        container.appendChild(tracePanel);
      }
    }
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
    const prevMode = modeKey;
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
    if (modeKey === 'clinic') {
      syncClinicBossPresence({ playAlarm: true });
    } else {
      if (prevMode === 'clinic') onBossPresence?.(null);
      else onBossPresence?.(null);
      audio?.setMood?.(modeKey === 'forge' ? 'forge' : 'voyage');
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
    onBossPresence?.(null);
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
    if (autoApply) return applyDecodedChallenge(decoded);
    return true;
  }

  if (els.cabinToggleBtn) {
    els.cabinToggleBtn.addEventListener('click', (e) => {
      e.currentTarget.blur();
      if (typeof audio?.drawerSlide === 'function') audio.drawerSlide(collapsed);
      else audio?.ui?.();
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
    getDetailModalSpec,
    renderDetailModalBody,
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
      clinicCaseIdx: labStates.clinic.caseIdx,
      clinicSolved: [...labStates.clinic.solvedIds],
      forgePresetId: labStates.forge.presetId,
      forgeLastReply: labStates.forge.lastResult ? asText(labStates.forge.lastResult.reply, getLang()) : '',
      forgeLastTicket: (labStates.forge.lastResult && labStates.forge.lastResult.ticketId) || null,
    }),
  };
}
