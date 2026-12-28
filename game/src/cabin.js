// 《词灵号：玩懂大模型》 TokenCraft v6.0 · 船舱窄状态甲板、灵枢卡牌真计算核联动与二级深潜控制器 (cabin.js)
// 规范：零破折号 (U+2014)，零原生 Unicode Emoji，零外部 URL，零第三方禁用 IP 词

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
import { DESTINATIONS } from './data.js';
import { getPack } from './i18n.js';
import {
  CARDS_CATALOG,
  CARD_BY_ID,
  getCard,
  BOSS_DUELS,
  ISLAND_ORGANS,
  resolveTarotPersona,
} from './cards/deck-data.js';
import {
  ISLAND_BASE_STATES,
  resolveIslandHand,
  createBossDuelSession,
  buildForgeConfig,
} from './cards/card-engine.js';

const CLINIC_STORAGE_KEY = 'tokencraft_v4_clinic_solved';

const ISLAND_CURSE_BY_NUM = {
  2: 'curse_flattery',
  3: 'curse_lost_middle',
  4: 'curse_reward_hack',
  5: 'curse_solo_judge',
  6: 'curse_router_collapse',
};

const ISLAND_ORGANS_CUMULATIVE = {
  2: ['compass'],
  3: ['compass', 'ragAirship'],
  4: ['compass', 'ragAirship', 'rlvrCoil'],
  5: ['compass', 'ragAirship', 'rlvrCoil', 'mcpArms'],
  6: ['compass', 'ragAirship', 'rlvrCoil', 'mcpArms', 'moeTower'],
};

// 箱庭空间机关落点与各岛灵卡的可选辅助吸附映射（仅在非 Boss 自由实验岛启用，不影响 Boss 严格落点判定）
const ISLAND_DIORAMA_CARD_ZONES = {
  dpo_compass: ['dpo_truth'],
  clean_pairs: ['sft_demo', 'dpo_truth'],
  rag_airship: ['version_tag', 'query_focus'],
  think_gears: ['cot_gears'],
  step_verifier: ['rlvr_bell'],
  hex_verifier: ['mcp_gate'],
  ask_first: ['mcp_gate', 'dispatch_crane'],
  expert_router: ['moe_router'],
  distill_beam: ['kd_cradle'],
};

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

// 卡牌数据零损适配层：将 deck-data.js 卡牌结构无缝转换为 card-hand-ui.js 所需字段
// The first island uses chips, the clinic uses turns and the forge uses slots.
const CASE_STEPS = {
  'island-1': [
    ['「苹果新…」前面哪个词能让手机排第一？', '选委托2，点「拿起」，看榜首词怎么变。', '前文线索的权重会改变下一个词的概率。', '自注意力 · Self-Attention'],
    ['Which clue puts Phone first after Apple?', 'In Act 2, tap clue 4. Check the top word.', 'Weighted clues shift the odds of the next word.', 'Self-Attention'],
  ],
  'island-2': [
    ['说水在50度就沸腾，模型为何附和？', '先打择优纠偏集，看附和率怎么变。', '把纠错答卷判为胜方，模型更倾向指出错误。', '偏好优化 · DPO'],
    ['Why agree water boils at 50°C?', 'Play Clean Preference Pairs. Check flattery.', 'Preferring corrections in paired replies shifts the odds away from agreement.', 'Direct Preference Optimization'],
  ],
  'island-3': [
    ['手册有八卷，怎样找回漏读的第四卷？', '只出精准检索艇，看关键页召回率。', '只取相关片段，关键句就不易被长文淹没。', '检索增强 · RAG'],
    ['Can we find page 4 in eight volumes?', 'Play Retrieval Airship. Compare recall.', 'Retrieving two relevant passages keeps the key rule in view.', 'Retrieval-Augmented Generation'],
  ],
  'island-4': [
    ['算错过程却猜对结果，怎样查出来？', '打出逐行验算器，看错步骤能否得分。', '程序复算中间步骤，猜对结果也可能失分。', '可验证奖励 · RLVR'],
    ['Can a lucky guess pass a math test?', 'Play Line-by-Line Verifier. Check the score.', 'Checking each step rejects faulty work even when the final number matches.', 'Verifiable Rewards'],
  ],
  'island-5': [
    ['催着派车却缺故障证据，能放行吗？', '先打独立审计护盾，看安全分怎么变。', '独立审批会检查权限和证据，再决定是否执行。', '工具护栏 · MCP Guard'],
    ['Dispatch a van without evidence?', 'Play Audit Shield. Check safety.', 'An independent check can stop a request before the tool acts.', 'MCP Guardrails'],
  ],
  'island-6': [
    ['所有请求都挤向同一组，怎么分流？', '只打双专科分流器，看负载是否均衡。', '每次只唤醒匹配的两组专家，分散计算负担。', '稀疏混合专家 · Sparse MoE'],
    ['How can we ease a busy expert’s queue?', 'Play Dual-Specialist Router. Check load.', 'Choosing two suitable experts per request spreads the work.', 'Sparse MoE'],
  ],
  clinic: [
    ['修好旧工单，换张新工单还能过吗？', '出牌定位故障舱，执行回合后看新工单。', '单题补丁只匹配旧工单，新工单能检验修复效果。', '盲测泛化 · Holdout'],
    ['Will the fix work on an unseen ticket?', 'Play a card to locate the fault. Commit.', 'A fresh ticket tests whether the fix works beyond the original case.', 'Holdout Test'],
  ],
  forge: [
    ['五个槽只换语料，作诗和检修会变吗？', '只换语料，比较30步曲线，再点实测。', '训练逐步减小预测损失，验证曲线能揭示偏差。', '梯度下降 · Gradient Descent'],
    ['Five slots. What if only the texts change?', 'Swap corpus. Compare 30 steps, then test.', 'Training reduces loss. Validation checks how well it works on fresh examples.', 'Gradient Descent'],
  ],
};

export function renderCaseHook(el, pack, key, lang, observed, turn = 1) {
  if (!el) return;
  const en = lang === 'en';
  const entry = pack?.v4?.caseHooks?.[key];
  const [scene, action, mechanism, term] = CASE_STEPS[key][en ? 1 : 0];
  const clean = value => typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : '';
  const question = clean(entry?.scene) || clean(entry?.text) || clean(entry);
  const instruction = clean(entry?.action);
  const isCardIsland = /^island-[2-6]$/.test(key);
  const next = key === 'clinic' && turn > 1
    ? (en ? 'Play a repair. Commit and check the score.' : '针对新工单出牌，执行回合核对盲测得分。')
    : action;
  const compact = window.matchMedia('(max-width: 768px)').matches;
  const limit = en ? (compact ? 43 : 46) : (compact ? 23 : 24);
  const prompt = question && question.length <= limit && /[?？]$/.test(question) ? question : scene;
  const step = isCardIsland && instruction && instruction.length <= limit && !/与|并|再|\band\b|\bthen\b/i.test(instruction)
    ? instruction : next;
  el.replaceChildren();
  const add = (tag, value) => {
    const part = document.createElement(tag);
    part.textContent = value;
    el.appendChild(part);
  };
  add('strong', prompt);
  add('span', step);
  if (observed) {
    add('p', clean(entry?.mechanism) || mechanism);
    add('b', clean(entry?.term) || term);
  }
  el.title = [question || scene, step].join(' ');
}

export function adaptCardForHandUI(cardOrId, {
  dlInspector = null,
  activeDropZoneIds = [],
  allowIslandDioramaZones = false,
} = {}) {
  const card = typeof cardOrId === 'string' ? getCard(cardOrId) : cardOrId;
  if (!card) return null;

  const zoneSet = new Set(Array.isArray(activeDropZoneIds) ? activeDropZoneIds.map(String) : []);
  const rawZones = Array.isArray(card.acceptZones) && card.acceptZones.length > 0
    ? card.acceptZones
    : (allowIslandDioramaZones && ISLAND_DIORAMA_CARD_ZONES[card.id] ? ISLAND_DIORAMA_CARD_ZONES[card.id] : []);
  const matchingZones = rawZones.filter(z => zoneSet.size === 0 || zoneSet.has(z));

  let validTargets;
  if (matchingZones.length > 0) {
    validTargets = [
      ...matchingZones,
      ...(card.targetOrgan && card.targetOrgan !== 'any' ? [card.targetOrgan] : []),
    ];
  } else if (card.targetOrgan === 'any') {
    validTargets = [...ISLAND_ORGANS];
  } else if (card.targetOrgan) {
    validTargets = [card.targetOrgan];
  }

  const mapped = {
    ...card,
    accent: card.colorHex,
    dlInspector: dlInspector || card.dlInspector || null,
  };
  if (card.id === 'ask_first') {
    mapped.sigil = 'refuse_gate';
  }
  if (validTargets && validTargets.length > 0) {
    mapped.validTargets = validTargets;
  }
  return mapped;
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

// 渲染 16+ 深度学习张量/公式/矩阵/代码完整内容到任意容器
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
  onSyncCardHand,
  onGuduMood,
  onNpcEvent,
  onStageClear,
  onMintTarot,
  getActiveDropZoneIds,
  cardStore,
  getShipPos,
  fx,
  audio,
}) {
  let open = false;
  let collapsed = false;
  let trained = false;
  let modeKey = 'island-2';
  let lossAnimRaf = 0;

  // KV 记忆水箱跨回合/跨岛能量返还池
  let carryRefundEnergy = 0;

  const presets = normalizePresets(FORGE_PRESETS);
  const forgeSlotsSchema = discoverForgeSchema(presets, KERNEL);
  const defaultPreset = presets[presets.length - 1] || presets[0] || { id: 'default', config: {} };

  const labStates = {
    i2: { ...ISLAND_BASE_STATES[2], includeFlatteryPoison: true, promptIdx: 0 },
    i3: { ...ISLAND_BASE_STATES[3], manualAttached: true, contextStuffAll: true, queryIdx: 0 },
    i4: { ...ISLAND_BASE_STATES[4], testRewardHack: true, problemIdx: 0 },
    i5: { ...ISLAND_BASE_STATES[5], arch: 'solo', caseIdx: 0 },
    i6: { ...ISLAND_BASE_STATES[6], loadBalanceOn: false, topK: 1, sampleIdx: 0 },
    clinic: {
      caseIdx: 0,
      guessedByCase: {},
      fixByCase: {},
      evalByCase: {},
      solvedIds: loadClinicSolved(),
    },
    forge: {
      presetId: defaultPreset.id,
      config: cloneDeep(defaultPreset.config || buildForgeConfig([])),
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

  // 第 2-6 岛卡牌实验状态与五大夜班 Boss 回合对决会话
  const islandSessions = {};
  const duelSessions = {};

  let lastTelemetrySnap = {
    installedOrgans: [],
    focusedOrgan: null,
    telemetry: {},
  };

  let pendingChallengePayload = null;

  function shipAnchor() {
    const p = getShipPos?.();
    if (p && typeof p.x === 'number') return p;
    return { x: 0, y: 4.5, z: 10.4 };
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

  function getIslandContextBase(islandNum) {
    const st = labStates['i' + islandNum] || {};
    if (islandNum === 2) return { promptIdx: st.promptIdx ?? 0 };
    if (islandNum === 3) return { queryIdx: st.queryIdx ?? 0 };
    if (islandNum === 4) return { problemIdx: st.problemIdx ?? 0 };
    if (islandNum === 5) return st.caseIdx ? { caseIdx: st.caseIdx } : {};
    if (islandNum === 6) return { sampleIdx: st.sampleIdx ?? 0 };
    return {};
  }

  function buildInitialIslandHandIds(islandNum) {
    const mechs = CARDS_CATALOG
      .filter(c => c.island === islandNum && c.kind !== 'curse' && c.playable !== false)
      .map(c => c.id);
    if (islandNum === 4 && mechs.includes('think_gears')) {
      mechs.splice(mechs.indexOf('think_gears') + 1, 0, 'think_gears');
    }
    const curseId = ISLAND_CURSE_BY_NUM[islandNum];
    return curseId ? [...mechs, curseId] : [...mechs];
  }

  function evaluateIslandSession(islandNum) {
    const sess = islandSessions[islandNum];
    if (!sess) return null;
    const lang = getLang();
    const baseState = {
      ...getIslandContextBase(islandNum),
      ...(sess.manualOverrides || {}),
    };
    const res = resolveIslandHand({
      destKey: 'island-' + islandNum,
      baseState,
      playedCards: sess.playedCards,
      activeCurses: sess.initialCurses,
      lang,
    });
    sess.lastRes = res;
    if (labStates['i' + islandNum] && res.nextState) {
      Object.assign(labStates['i' + islandNum], res.nextState);
    }
    return res;
  }

  function initOrResetIslandSession(islandNum, { consumeRefund = false, bonusEnergy = 0 } = {}) {
    cardStore?.unlockIsland?.(islandNum);
    const refund = consumeRefund ? carryRefundEnergy : 0;
    if (consumeRefund) carryRefundEnergy = 0;
    const maxEnergy = 3 + refund + bonusEnergy;
    const curseId = ISLAND_CURSE_BY_NUM[islandNum];
    islandSessions[islandNum] = {
      islandNum,
      handIds: buildInitialIslandHandIds(islandNum),
      initialCurses: curseId ? [curseId] : [],
      playedCards: [],
      energy: maxEnergy,
      maxEnergy,
      refundNotified: false,
      manualOverrides: null,
      lastRes: null,
    };
    return evaluateIslandSession(islandNum);
  }

  function ensureIslandSession(islandNum) {
    if (!islandSessions[islandNum]) {
      initOrResetIslandSession(islandNum, { consumeRefund: carryRefundEnergy > 0 });
    } else if (carryRefundEnergy > 0 && islandSessions[islandNum].playedCards.length === 0) {
      islandSessions[islandNum].maxEnergy = 3 + carryRefundEnergy;
      islandSessions[islandNum].energy = islandSessions[islandNum].maxEnergy;
      carryRefundEnergy = 0;
      evaluateIslandSession(islandNum);
    } else {
      evaluateIslandSession(islandNum);
    }
    return islandSessions[islandNum];
  }

  function ensureDuelSession(bossIdx) {
    const idx = Math.max(0, Math.min(BOSS_DUELS.length - 1, Math.floor(Number(bossIdx) || 0)));
    const lang = getLang();
    if (!duelSessions[idx]) {
      duelSessions[idx] = createBossDuelSession({ bossIdx: idx, lang });
    } else {
      duelSessions[idx].setLang(lang);
    }
    return duelSessions[idx];
  }

  function syncHandForCurrentMode(extraOpts = {}) {
    if (!open || modeKey === 'forge') {
      onSyncCardHand?.({ visible: false, bossHeader: null });
      return;
    }

    const lang = getLang();
    const V6 = getPack(lang).v4.cabin.v6;
    const activeDropZoneIds = (typeof getActiveDropZoneIds === 'function' ? getActiveDropZoneIds() : []) || [];
    const deckCount = cardStore ? cardStore.list().length : CARDS_CATALOG.length;

    if (modeKey.startsWith('island-')) {
      const islandNum = parseInt(modeKey.slice(7), 10) || 2;
      const sess = ensureIslandSession(islandNum);
      const res = sess.lastRes || evaluateIslandSession(islandNum);
      const adapted = sess.handIds
        .map((id, idx) => {
          const item = adaptCardForHandUI(id, {
            dlInspector: res?.dlInspector || null,
            activeDropZoneIds,
            allowIslandDioramaZones: true,
          });
          return item ? { ...item, uid: id + '_' + idx } : null;
        })
        .filter(Boolean);

      onSyncCardHand?.({
        visible: true,
        bossHeader: null,
        cards: adapted,
        energy: sess.energy,
        maxEnergy: sess.maxEnergy,
        opts: {
          playedCards: sess.playedCards,
          canUndo: sess.playedCards.length > 0,
          canCommit: true,
          deckCount,
          dlInspector: res?.dlInspector || null,
          ...extraOpts,
        },
      });
      return;
    }

    if (modeKey === 'clinic') {
      const bossIdx = Math.max(0, Math.min(BOSS_DUELS.length - 1, labStates.clinic.caseIdx));
      const duel = ensureDuelSession(bossIdx);
      const st = duel.getState();
      const duelSpec = BOSS_DUELS[bossIdx];
      const zoneIds = (Array.isArray(st.dropZones) ? st.dropZones.map(z => z.id) : []).concat(activeDropZoneIds);
      const adapted = st.hand
        .map(id => adaptCardForHandUI(id, {
          dlInspector: st.labResult?.dlInspector || null,
          activeDropZoneIds: zoneIds,
          allowIslandDioramaZones: false,
        }))
        .filter(Boolean);

      const revived = st.turn === 3 && st.fixActionId === 'patch-primary';
      const bossHeader = {
        titleZh: duelSpec.titleZh,
        titleEn: duelSpec.titleEn,
        title: st.title,
        armor: st.phase === 'victory' ? 0 : st.bossHpPct,
        maxArmor: 100,
        turn: st.turn,
        maxTurns: st.turn >= 3 ? 3 : 2,
        phaseLabel: V6.turnTag(st.turn, st.phase),
        intent: st.phase === 'victory'
          ? V6.bossVictoryHint(st.score)
          : (revived ? V6.bossRevivedHint : (st.intent?.text || '')),
        intentTone: st.activeCurses.length > 0 ? 'curse' : (st.turn >= 2 ? 'holdout' : ''),
        revived,
      };

      onSyncCardHand?.({
        visible: true,
        bossHeader,
        cards: adapted,
        energy: st.energy,
        maxEnergy: st.maxEnergy,
        opts: {
          playedCards: st.played,
          canUndo: st.played.length > 0 && st.phase !== 'victory' && st.phase !== 'defeat',
          canCommit: st.phase !== 'victory' && st.phase !== 'defeat',
          deckCount,
          dlInspector: st.labResult?.dlInspector || null,
          ...extraOpts,
        },
      });
    }
  }

  function syncClinicBossPresence({ playAlarm = false } = {}) {
    if (!open || modeKey !== 'clinic') return;
    const bossIdx = Math.max(0, Math.min(BOSS_DUELS.length - 1, labStates.clinic.caseIdx));
    const duel = ensureDuelSession(bossIdx);
    const st = duel.getState();
    const isSolved = st.phase === 'victory' || labStates.clinic.solvedIds.has(st.caseId);
    const mode = isSolved ? 'defeated' : (st.turn >= 2 ? 'attack' : 'idle');
    onBossPresence?.({
      active: true,
      bossIdx,
      state: mode,
      mode,
    });
    audio?.setMood?.('boss');
    if (playAlarm && !isSolved) {
      audio?.bossAlarm?.();
    }
  }

  // ---------- 灵枢卡牌出牌 / 撤回 / 回合结算处理 ----------
  function handleCardPlay(cardOrId, targetOrganOrZone = null) {
    const cardId = typeof cardOrId === 'string' ? cardOrId : cardOrId?.id;
    const card = getCard(cardId);
    if (!card) return { ok: false, reason: 'unknown_card' };
    const lang = getLang();
    const cardLabel = lang === 'en' ? (card.nameEn || card.titleEn || card.id) : (card.nameZh || card.titleZh || card.id);

    if (modeKey.startsWith('island-')) {
      const islandNum = parseInt(modeKey.slice(7), 10) || 2;
      const sess = ensureIslandSession(islandNum);
      if (!sess.handIds.includes(card.id)) return { ok: false, reason: 'not_in_hand' };
      if (card.kind === 'curse' || card.playable === false) {
        audio?.cardCurse?.();
        onNpcEvent?.('cardCurse', { label: cardLabel, stationKey: modeKey });
        return { ok: false, reason: 'curse_unplayable' };
      }
      if (card.cost > sess.energy) return { ok: false, reason: 'insufficient_energy' };

      const rmIdx = sess.handIds.indexOf(card.id);
      if (rmIdx >= 0) sess.handIds.splice(rmIdx, 1);
      sess.energy = Math.max(0, sess.energy - card.cost);
      sess.playedCards.push({ id: card.id, dropZoneId: targetOrganOrZone || null });
      sess.manualOverrides = null;

      const res = evaluateIslandSession(islandNum);
      const newlyDispelled = (res.dispelledIds || []).filter(cid => sess.handIds.includes(cid));
      if (newlyDispelled.length > 0) {
        sess.handIds = sess.handIds.filter(id => !newlyDispelled.includes(id));
        audio?.cardDispel?.();
      }

      let refundJustEarned = 0;
      if (res.energyRefundNextTurn > 0 && !sess.refundNotified) {
        sess.refundNotified = true;
        carryRefundEnergy = Math.max(carryRefundEnergy, res.energyRefundNextTurn);
        refundJustEarned = res.energyRefundNextTurn;
      }

      const installed = ISLAND_ORGANS_CUMULATIVE[islandNum] || ['compass'];
      const accentInt = parseInt(String(card.colorHex || '#7fe0cf').replace('#', ''), 16) || 0x7fe0cf;
      emitTelemetry(installed, res.organ, res.telemetry, accentInt);
      fx?.organBurst?.(shipAnchor(), accentInt);

      if (card.targetOrgan && card.targetOrgan !== 'any' && targetOrganOrZone && ISLAND_ORGANS.includes(targetOrganOrZone) && targetOrganOrZone !== card.targetOrgan) {
        onNpcEvent?.('wrongOrgan', { label: cardLabel, stationKey: modeKey });
      } else {
        onNpcEvent?.('cardGood', { label: cardLabel, stationKey: modeKey });
      }

      if (res.stars >= 3) {
        onGuduMood?.('happy');
        audio?.guduHappy?.();
        onMarkDone?.('ch' + islandNum);
        if (islandNum === 5 && res.score === 100) {
          audio?.shieldBlock?.();
          fx?.shockwave?.(shipAnchor(), 0x7fe0cf);
        }
      } else if (res.stars === 0) {
        onGuduMood?.('hiccup');
        audio?.guduHiccup?.();
      } else {
        onGuduMood?.('curious');
      }

      if (open) renderBody();
      syncHandForCurrentMode({
        dispelledIds: newlyDispelled,
        energyRefund: refundJustEarned,
        causalNotice: islandReading(res, getLang()),
      });
      onDetailRefresh?.();
      return { ok: true, result: res, hand: getHandSnapshot() };
    }

    if (modeKey === 'clinic') {
      const bossIdx = Math.max(0, Math.min(BOSS_DUELS.length - 1, labStates.clinic.caseIdx));
      const duel = ensureDuelSession(bossIdx);
      const allowedZones = Array.isArray(card.acceptZones) ? card.acceptZones : [];
      const safeTarget = allowedZones.includes(targetOrganOrZone)
        ? targetOrganOrZone
        : (ISLAND_ORGANS.includes(targetOrganOrZone) ? targetOrganOrZone : null);

      const out = duel.playCard(card.id, safeTarget);
      if (!out.ok) {
        if (card.kind === 'curse' || out.reason === 'curse_unplayable') {
          onNpcEvent?.('cardCurse', { label: cardLabel, stationKey: 'clinic' });
        }
        return out;
      }

      const st = out.state;
      const bossSpec = BOSS_DUELS[bossIdx];
      if (card.id === 'patch_temp') {
        onNpcEvent?.('trapPatch', { label: cardLabel, stationKey: 'clinic' });
      } else if (st.turn === 1 && st.guessedOrgan && bossSpec && st.guessedOrgan !== bossSpec.rootOrgan) {
        onNpcEvent?.('wrongOrgan', { label: cardLabel, stationKey: 'clinic' });
      } else {
        onNpcEvent?.('cardGood', { label: cardLabel, stationKey: 'clinic' });
      }
      labStates.clinic.guessedByCase[st.caseId] = st.guessedOrgan;
      const accentInt = parseInt(String(card.colorHex || '#ffcf6a').replace('#', ''), 16) || 0xffcf6a;
      emitTelemetry(
        ['compass', 'ragAirship', 'rlvrCoil', 'mcpArms', 'moeTower'],
        st.guessedOrgan || (card.targetOrgan !== 'any' ? card.targetOrgan : null),
        st.telemetry || {},
        accentInt
      );
      fx?.organBurst?.(shipAnchor(), accentInt);
      onGuduMood?.('curious');

      if (open) renderBody();
      syncHandForCurrentMode();
      onDetailRefresh?.();
      return out;
    }

    return { ok: false, reason: 'inactive_mode' };
  }

  function handleUndoCard() {
    if (modeKey.startsWith('island-')) {
      const islandNum = parseInt(modeKey.slice(7), 10) || 2;
      const sess = ensureIslandSession(islandNum);
      const last = sess.playedCards.pop();
      if (!last) return { ok: false, reason: 'nothing_to_undo' };
      const c = getCard(last.id);
      if (c) {
        sess.energy = Math.min(sess.maxEnergy, sess.energy + c.cost);
        if (!sess.handIds.includes(c.id)) sess.handIds.unshift(c.id);
        if (c.dispelCurseId && sess.initialCurses.includes(c.dispelCurseId) && !sess.handIds.includes(c.dispelCurseId)) {
          sess.handIds.push(c.dispelCurseId);
        }
      }
      const res = evaluateIslandSession(islandNum);
      emitTelemetry(ISLAND_ORGANS_CUMULATIVE[islandNum] || ['compass'], res.organ, res.telemetry);
      if (open) renderBody();
      syncHandForCurrentMode({ causalNotice: islandReading(res, getLang()) });
      onDetailRefresh?.();
      return { ok: true, result: res };
    }

    if (modeKey === 'clinic') {
      const bossIdx = Math.max(0, Math.min(BOSS_DUELS.length - 1, labStates.clinic.caseIdx));
      const duel = ensureDuelSession(bossIdx);
      const out = duel.undoLastCard();
      if (out.ok) {
        if (open) renderBody();
        syncHandForCurrentMode();
        onDetailRefresh?.();
      }
      return out;
    }

    return { ok: false, reason: 'inactive_mode' };
  }

  function handleCommitTurn() {
    if (modeKey.startsWith('island-')) {
      const islandNum = parseInt(modeKey.slice(7), 10) || 2;
      const sess = ensureIslandSession(islandNum);
      const prevRes = sess.lastRes || evaluateIslandSession(islandNum);
      const earnedRefund = prevRes?.energyRefundNextTurn || 0;
      if (earnedRefund > 0) {
        carryRefundEnergy = Math.max(carryRefundEnergy, earnedRefund);
      }
      if (prevRes && prevRes.stars >= 2) {
        onMarkDone?.('ch' + islandNum);
        fx?.shockwave?.(shipAnchor(), 0x7fe0cf);
        onGuduMood?.('proud');
        audio?.guduHappy?.();
        onNpcEvent?.('clear', { stationKey: modeKey, stars: prevRes.stars });
        onStageClear?.({ stationKey: modeKey, stars: prevRes.stars, organ: prevRes.organ, score: prevRes.score });
      }
      // 若本岛刚赚取 KV 记忆水箱返还且想立即体验 4✦ 新回合，重置手牌并注入返还算力（同时保留一份供跳往下一岛使用）
      if (earnedRefund > 0) {
        initOrResetIslandSession(islandNum, { consumeRefund: false, bonusEnergy: earnedRefund });
        carryRefundEnergy = earnedRefund;
        if (open) renderBody();
        syncHandForCurrentMode({ dealAnim: true, energyRefund: earnedRefund });
      } else {
        syncHandForCurrentMode({ causalNotice: islandReading(prevRes, getLang()) });
      }
      onDetailRefresh?.();
      return { ok: true, result: sess.lastRes, hand: getHandSnapshot() };
    }

    if (modeKey === 'clinic') {
      const bossIdx = Math.max(0, Math.min(BOSS_DUELS.length - 1, labStates.clinic.caseIdx));
      const duel = ensureDuelSession(bossIdx);
      const prevTurn = duel.getState().turn;
      const out = duel.commitTurn();
      const st = out.state;
      const pos = shipAnchor();

      if (st.attempt) {
        labStates.clinic.evalByCase[st.caseId] = st.attempt;
        labStates.clinic.guessedByCase[st.caseId] = st.guessedOrgan;
        labStates.clinic.fixByCase[st.caseId] = st.fixActionId;
      }

      emitTelemetry(
        ['compass', 'ragAirship', 'rlvrCoil', 'mcpArms', 'moeTower'],
        st.guessedOrgan || st.organ,
        st.telemetry || {}
      );

      if (prevTurn === 1 && st.turn === 2) {
        // 第 2 回合：Boss 塞入故障诅咒并出示未见工单 (Holdout)
        onGuduMood?.('nervous');
        audio?.guduNervous?.();
        onBossPresence?.({ active: true, bossIdx, state: 'attack', mode: 'attack' });
        const rootOrgan = BOSS_DUELS[bossIdx]?.rootOrgan;
        if (rootOrgan && st.guessedOrgan && st.guessedOrgan !== rootOrgan) {
          onNpcEvent?.('wrongOrgan', { stationKey: 'clinic' });
        } else {
          onNpcEvent?.('turn1Lock', { stationKey: 'clinic' });
        }
        fx?.lightningArc?.(
          { x: pos.x - 2.8, y: pos.y + 8.0, z: pos.z + 4.2 },
          { x: pos.x, y: pos.y + 3.6, z: pos.z },
          0xff658e,
          { duration: 0.48 }
        );
      } else if (st.phase === 'victory') {
        labStates.clinic.solvedIds.add(st.caseId);
        saveClinicSolved(labStates.clinic.solvedIds);
        onBossPresence?.({ active: true, bossIdx, state: 'defeated', mode: 'defeated' });
        onGuduMood?.('proud');
        if (st.attempt?.fullScoreAbstention) audio?.shieldBlock?.();
        if (typeof audio?.bossDefeat === 'function') audio.bossDefeat();
        else audio?.ringGood?.();
        fx?.shockwave?.(pos, 0xffcf6a);
        fx?.petalBurst?.(pos);
        fx?.triggerShake?.(0.28, 0.34);
        if (labStates.clinic.solvedIds.size >= 1) {
          onMarkDone?.('clinic');
        }
        onNpcEvent?.('clear', { stationKey: 'clinic', stars: 3 });
        onStageClear?.({
          stationKey: 'clinic',
          bossIdx,
          caseId: st.caseId,
          stars: 3,
          organ: st.guessedOrgan || st.organ || BOSS_DUELS[bossIdx]?.rootOrgan || null,
          score: st.score,
        });
      } else if (prevTurn === 2 && st.turn === 3) {
        // 0✦ 临时补丁在未见工单翻车得 50 分，Boss 复活进入第 3 回合
        onBossPresence?.({ active: true, bossIdx, state: 'attack', mode: 'attack' });
        onGuduMood?.('hiccup');
        audio?.guduHiccup?.();
        fx?.triggerShake?.(0.32, 0.36);
        onNpcEvent?.('trapPatch', { stationKey: 'clinic' });
      } else if (st.phase === 'defeat') {
        onBossPresence?.({ active: true, bossIdx, state: 'attack', mode: 'attack' });
        onGuduMood?.('hiccup');
        if (typeof audio?.lightning === 'function') audio.lightning();
        else audio?.ringBad?.();
        fx?.triggerShake?.(0.32, 0.36);
        onNpcEvent?.('wrongOrgan', { stationKey: 'clinic' });
      }

      if (open) renderBody();
      syncHandForCurrentMode({ dealAnim: st.turn !== prevTurn });
      onDetailRefresh?.();
      return out;
    }

    return { ok: false, reason: 'inactive_mode' };
  }

  function selectBoss(bossIdx, { resetDuel = false } = {}) {
    const idx = Math.max(0, Math.min(BOSS_DUELS.length - 1, Math.floor(Number(bossIdx) || 0)));
    labStates.clinic.caseIdx = idx;
    const duel = ensureDuelSession(idx);
    if (resetDuel) {
      duel.reset();
      const b = BOSS_DUELS[idx];
      if (b && b.caseId) labStates.clinic.solvedIds.delete(b.caseId);
    }
    if (open && modeKey === 'clinic') {
      syncClinicBossPresence({ playAlarm: true });
      renderBody();
      syncHandForCurrentMode({ dealAnim: true });
      onDetailRefresh?.();
    }
    return duel.getState();
  }

  function getHandSnapshot() {
    if (modeKey.startsWith('island-')) {
      const islandNum = parseInt(modeKey.slice(7), 10) || 2;
      const sess = ensureIslandSession(islandNum);
      const res = sess.lastRes || evaluateIslandSession(islandNum);
      return {
        mode: modeKey,
        cards: [...sess.handIds],
        energy: sess.energy,
        maxEnergy: sess.maxEnergy,
        playedCards: cloneDeep(sess.playedCards),
        activeCurses: [...(res?.activeCurseIds || [])],
        dispelledIds: [...(res?.dispelledIds || [])],
        stars: res?.stars ?? 0,
        score: res?.score ?? 0,
        headline: res?.headline || '',
        energyRefundNextTurn: res?.energyRefundNextTurn ?? 0,
        carryRefundEnergy,
      };
    }
    if (modeKey === 'clinic') {
      const bossIdx = Math.max(0, Math.min(BOSS_DUELS.length - 1, labStates.clinic.caseIdx));
      const st = ensureDuelSession(bossIdx).getState();
      return {
        mode: 'clinic',
        cards: [...st.hand],
        energy: st.energy,
        maxEnergy: st.maxEnergy,
        playedCards: cloneDeep(st.played),
        activeCurses: [...st.activeCurses],
        stars: st.phase === 'victory' ? 3 : 0,
        score: st.score,
        headline: st.causalDiff || st.intent?.text || '',
        bossDuel: st,
      };
    }
    return {
      mode: modeKey,
      cards: [],
      energy: 0,
      maxEnergy: 0,
      playedCards: [],
      activeCurses: [],
      stars: 0,
      score: 0,
      headline: '',
    };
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
    row.style.cssText = 'margin-top:5px;padding:5px 9px;border-radius:10px;border:1px solid ' + borderCol + ';background:rgba(9,19,24,.72);font-size:12px;font-weight:800;color:' + col + ';white-space:normal;line-height:1.38';
    row.textContent = text;
    return row;
  }

  function renderHeader() {
    const lang = getLang();
    const tier = getTier();
    const V = getPack(lang).v4;
    const CB = V.cabin;
    const destMeta = V.destinations.find(d => d.key === modeKey) || V.destinations[1];

    if (els.cabinDock) {
      const isSlim = modeKey !== 'forge';
      els.cabinDock.classList.toggle('tc-v6-slim', isSlim);
      els.cabinDock.classList.toggle('tc-v6-forge', !isSlim);
      els.cabinDock.dataset.mode = modeKey;
    }

    if (els.cabinKicker) els.cabinKicker.textContent = destMeta.num;
    if (els.cabinTitle) els.cabinTitle.textContent = destMeta.shortTitle;
    if (els.cabinToggleBtn) {
      els.cabinToggleBtn.textContent = collapsed ? CB.expandBtn : CB.collapseBtn;
      els.cabinToggleBtn.setAttribute('aria-label', els.cabinToggleBtn.textContent);
      els.cabinToggleBtn.setAttribute('aria-expanded', String(!collapsed));
    }
    if (els.cabinShareBtn) {
      els.cabinShareBtn.textContent = CB.shareBtn;
      els.cabinShareBtn.classList.toggle('hidden', tier === 't1' && modeKey !== 'forge');
    }
    if (els.cabinNavPills) {
      els.cabinNavPills.innerHTML = '';
      if (modeKey === 'forge') {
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
  }

  // ---------- 第 2-6 岛：左上角极简半透明墨绿鎏金窄状态卡 ----------
  function islandReading(res, lang) {
    const kr = res.kernelResult;
    const en = lang === 'en';
    if (res.organ === 'rlvrCoil') {
      const steps = kr.telemetry.thinkSteps;
      const rate = Math.round(kr.metrics.passRatePct);
      return en ? steps + ' steps · ' + rate + '% pass the check' : '推算 ' + steps + ' 步，组内通过率 ' + rate + '%。';
    }
    if (res.organ === 'mcpArms') {
      return kr.finalDecision + (en ? ' · Safety ' : ' · 安全分 ') + res.score;
    }
    if (res.organ === 'moeTower' && kr.routerCollapsed) {
      const load = Math.round(Math.max(...kr.experts.map(x => x.loadPct)));
      return en ? 'Busiest expert handles ' + load + '%.' : '最忙的一组承担了 ' + load + '% 的请求。';
    }
    return res.headline;
  }

  function renderSlimCardIsland(body, islandNum) {
    const lang = getLang();
    const tier = getTier();
    const V = getPack(lang).v4;
    const CB = V.cabin;
    const V6 = CB.v6;
    const sess = ensureIslandSession(islandNum);
    const res = sess.lastRes || evaluateIslandSession(islandNum);

    const installed = ISLAND_ORGANS_CUMULATIVE[islandNum] || ['compass'];
    emitTelemetry(installed, res.organ, res.telemetry);

    // 1. 当前问题/输出一行紧凑对比
    const kr = res.kernelResult || {};
    let qLine = '';
    if (islandNum === 2) qLine = asText(kr.prompt, lang);
    else if (islandNum === 3) qLine = asText(kr.query, lang);
    else if (islandNum === 4) qLine = asText(kr.problem, lang);
    else if (islandNum === 5) qLine = asText(kr.request, lang);
    else if (islandNum === 6) qLine = asText(kr.inputSample, lang);

    if (qLine) {
      const qBox = document.createElement('div');
      qBox.style.cssText = 'font-size:11.5px;color:#d6efe7;opacity:.92;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-bottom:4px';
      qBox.title = qLine;
      qBox.textContent = clipOneLine(qLine, 34);
      body.appendChild(qBox);
    }

    const tone = res.stars >= 3 ? 'good' : (res.stars === 0 ? 'bad' : 'warn');
    const headline = islandReading(res, lang);
    body.appendChild(makeVerdictRow(headline, tone));

    // 2. 星级指标与诅咒/KV 返还胶囊
    const pillRow = document.createElement('div');
    pillRow.className = 'tc-chip-row';
    pillRow.style.marginTop = '6px';

    const lit = Math.max(0, Math.min(3, Math.round(Number(res.stars) || 0)));
    const starBadge = document.createElement('span');
    starBadge.className = 'tc-budget-pill';
    starBadge.style.cssText = 'font-weight:900;color:#ffd984';
    starBadge.textContent = '★'.repeat(lit) + '☆'.repeat(3 - lit) + ' · ' + res.score + ' pts';
    pillRow.appendChild(starBadge);

    if (res.activeCurseIds && res.activeCurseIds.length > 0) {
      const cPill = document.createElement('span');
      cPill.className = 'tc-chip bad';
      cPill.style.cssText = 'padding:2px 8px;font-size:11.5px;pointer-events:none';
      cPill.textContent = V6.curseActive(res.activeCurseIds.length);
      pillRow.appendChild(cPill);
    } else if (res.dispelledIds && res.dispelledIds.length > 0) {
      const okPill = document.createElement('span');
      okPill.className = 'tc-chip good';
      okPill.style.cssText = 'padding:2px 8px;font-size:11.5px;pointer-events:none';
      okPill.textContent = V6.curseCleared;
      pillRow.appendChild(okPill);
    }

    if (res.energyRefundNextTurn > 0) {
      const kvPill = document.createElement('span');
      kvPill.className = 'tc-chip good';
      kvPill.style.cssText = 'padding:2px 8px;font-size:11.5px;pointer-events:none';
      kvPill.textContent = V6.kvRefundReady(res.energyRefundNextTurn);
      pillRow.appendChild(kvPill);
    }
    body.appendChild(pillRow);

    // 3. 操作按钮行：重置本岛手牌 ↺ / 原理与自由调参 / 16+ 矩阵代码 (t2/t3) / 前往下一站 →
    const actRow = document.createElement('div');
    actRow.className = 'tc-chip-row';
    actRow.style.cssText = 'margin-top:7px;gap:5px';

    const resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.className = 'btn small ghost tc-detail-trigger';
    resetBtn.textContent = V6.resetHandBtn;
    resetBtn.addEventListener('click', (e) => {
      e.currentTarget.blur();
      audio?.reset?.();
      onGuduMood?.('idle');
      initOrResetIslandSession(islandNum, { consumeRefund: false });
      renderBody();
      syncHandForCurrentMode({ dealAnim: true });
      onDetailRefresh?.();
    });
    actRow.appendChild(resetBtn);

    const labBtn = document.createElement('button');
    labBtn.type = 'button';
    labBtn.className = 'btn small ghost tc-detail-trigger';
    setBtnWithIcon(labBtn, 'book', V6.tuneLabBtn);
    labBtn.addEventListener('click', (e) => {
      e.currentTarget.blur();
      onOpenDetailModal?.('why');
    });
    actRow.appendChild(labBtn);

    if (tier === 't2' || tier === 't3') {
      const codeBtn = document.createElement('button');
      codeBtn.type = 'button';
      codeBtn.className = 'btn small ghost tc-detail-trigger';
      setBtnWithIcon(codeBtn, 'matrix', V6.codeBtn);
      codeBtn.addEventListener('click', (e) => {
        e.currentTarget.blur();
        onOpenDetailModal?.('code');
      });
      actRow.appendChild(codeBtn);
    }

    const nextDestKey = islandNum < 6 ? ('island-' + (islandNum + 1)) : 'clinic';
    const nextLabel = islandNum < 6 ? CB.nextIslandBtn(islandNum + 1) : CB.goClinicBtn;
    const nextBtn = document.createElement('button');
    nextBtn.type = 'button';
    nextBtn.className = 'btn primary small';
    nextBtn.style.cssText = 'padding:5px 11px;font-size:12px;margin-left:auto';
    nextBtn.textContent = nextLabel;
    nextBtn.addEventListener('click', (e) => {
      e.currentTarget.blur();
      if (res.stars >= 2) onMarkDone?.('ch' + islandNum);
      audio?.chime?.();
      onNavigate?.(nextDestKey);
    });
    actRow.appendChild(nextBtn);

    body.appendChild(actRow);
  }

  // ---------- 夜班五大失控 Boss 多回合卡牌对决窄状态条 (clinic) ----------
  function renderClinic(body) {
    const lang = getLang();
    const tier = getTier();
    const V = getPack(lang).v4;
    const CB = V.cabin;
    const L = CB.clinic;
    const V6 = CB.v6;
    const stClinic = labStates.clinic;

    if (stClinic.caseIdx >= BOSS_DUELS.length) stClinic.caseIdx = 0;
    const bossIdx = stClinic.caseIdx;
    const duel = ensureDuelSession(bossIdx);
    const st = duel.getState();

    emitTelemetry(
      ['compass', 'ragAirship', 'rlvrCoil', 'mcpArms', 'moeTower'],
      st.guessedOrgan || null,
      st.telemetry || {}
    );

    // 1. 5 枚 Boss 击败进度点 + Boss 1..5 切换胶囊
    const tabsRow = document.createElement('div');
    tabsRow.className = 'tc-chip-row';
    tabsRow.style.cssText = 'gap:4px;margin-bottom:5px';
    BOSS_DUELS.forEach((b, idx) => {
      const solved = stClinic.solvedIds.has(b.caseId);
      const shortName = (idx + 1) + '·' + (lang === 'en' ? b.titleEn.replace(/^The\s+/i, '').split(' ')[0] : b.titleZh.slice(0, 3));
      tabsRow.appendChild(makeChip(
        (solved ? '✓ ' : '') + shortName,
        idx === bossIdx,
        solved ? 'good' : '',
        () => {
          selectBoss(idx);
        },
        lang === 'en' ? b.titleEn : b.titleZh
      ));
    });
    body.appendChild(tabsRow);

    // 2. 当前工单或第 2 回合未见工单 (Holdout) 紧凑行
    const ticketLine = document.createElement('div');
    ticketLine.style.cssText = 'font-size:11.5px;line-height:1.42;color:#ffe6dc;padding:5px 8px;border-radius:8px;background:rgba(255,116,92,.13);border:1px solid rgba(255,144,116,.38)';
    if (st.turn >= 2 && st.holdoutPrompt) {
      ticketLine.textContent = V6.holdoutLabel + clipOneLine(st.holdoutPrompt, 46);
      ticketLine.title = st.holdoutPrompt;
    } else {
      ticketLine.textContent = clipOneLine(st.prompt, 24) + ' -> ' + clipOneLine(st.badOutput, 24);
      ticketLine.title = st.prompt + ' -> ' + st.badOutput;
    }
    body.appendChild(ticketLine);
    if (st.intent?.text) {
      const intent = document.createElement('div');
      intent.className = 'tc-mobile-intent';
      intent.textContent = st.intent.text;
      body.appendChild(intent);
    }

    // 3. 锁定舱室状态 / 战果一行胶囊
    const guessedName = st.guessedOrgan ? ((V.organShort && V.organShort[st.guessedOrgan]) || st.guessedOrgan) : '';
    const statusTxt = st.phase === 'victory'
      ? V6.bossVictoryHint(st.score)
      : (st.turn === 3 && st.fixActionId === 'patch-primary'
        ? V6.bossRevivedHint
        : V6.guessedTag(guessedName));
    const statusTone = st.phase === 'victory' ? 'good' : (st.phase === 'defeat' ? 'bad' : 'warn');
    body.appendChild(makeVerdictRow(statusTxt, statusTone));

    // 4. 操作栏：重战 ↺ / 原理与战报 / 16+ 代码 / 去造物台 →
    const actRow = document.createElement('div');
    actRow.className = 'tc-chip-row';
    actRow.style.cssText = 'margin-top:7px;gap:5px';

    const resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.className = 'btn small ghost tc-detail-trigger';
    resetBtn.textContent = V6.resetBossBtn;
    resetBtn.addEventListener('click', (e) => {
      e.currentTarget.blur();
      audio?.reset?.();
      onGuduMood?.('idle');
      duel.reset();
      syncClinicBossPresence({ playAlarm: false });
      renderBody();
      syncHandForCurrentMode({ dealAnim: true });
      onDetailRefresh?.();
    });
    actRow.appendChild(resetBtn);

    const whyBtn = document.createElement('button');
    whyBtn.type = 'button';
    whyBtn.className = 'btn small ghost tc-detail-trigger';
    setBtnWithIcon(whyBtn, 'book', V6.bossReportBtn);
    whyBtn.addEventListener('click', (e) => {
      e.currentTarget.blur();
      onOpenDetailModal?.('why');
    });
    actRow.appendChild(whyBtn);

    if (tier === 't2' || tier === 't3') {
      const codeBtn = document.createElement('button');
      codeBtn.type = 'button';
      codeBtn.className = 'btn small ghost tc-detail-trigger';
      setBtnWithIcon(codeBtn, 'matrix', V6.codeBtn);
      codeBtn.addEventListener('click', (e) => {
        e.currentTarget.blur();
        onOpenDetailModal?.('code');
      });
      actRow.appendChild(codeBtn);
    }

    const forgeBtn = document.createElement('button');
    forgeBtn.type = 'button';
    forgeBtn.className = 'btn primary small';
    forgeBtn.style.cssText = 'padding:5px 11px;font-size:12px;margin-left:auto';
    forgeBtn.textContent = CB.goForgeBtn;
    forgeBtn.addEventListener('click', (e) => {
      e.currentTarget.blur();
      if (stClinic.solvedIds.size >= 3) onMarkDone?.('clinic');
      audio?.chime?.();
      onNavigate?.('forge');
    });
    actRow.appendChild(forgeBtn);

    body.appendChild(actRow);
  }

  // ---------- 终章 B：天空造物港 5 槽造物台 + 1200x1600 命定词灵塔罗收藏卡铸造 ----------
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

  function buildTarotPosterSpec(customOverrides = {}) {
    ensureForgeInitialized();
    const lang = getLang();
    const zhF = getPack('zh-CN').v4.cabin.forge;
    const enF = getPack('en').v4.cabin.forge;
    const st = labStates.forge;
    const cfg = customOverrides.config || st.config || {};
    const runRes = customOverrides.runResult !== undefined ? customOverrides.runResult : st.lastResult;
    const persona = resolveTarotPersona(cfg, runRes, lang);
    const failIds = new Set([
      'fool_recipe_poet',
      'tower_jailbreak',
      'moon_lost_middle',
      'devil_reward_hack',
      'chariot_unguarded',
      'hanged_flatterer',
    ]);
    const isFunnyFail = failIds.has(persona.id);
    const slotOrder = [
      { key: 'corpusId', kind: 'tome', fallback: 'appliance_clean' },
      { key: 'alignment', kind: 'compass', fallback: 'sft' },
      { key: 'ragMode', kind: 'airship', fallback: 'off' },
      { key: 'thinkMode', kind: 'coil', fallback: 'fast' },
      { key: 'guardMode', kind: 'shield', fallback: 'off' },
    ];
    const equippedCards = slotOrder.map(sl => {
      const val = String(cfg[sl.key] ?? sl.fallback);
      return {
        kind: sl.kind,
        titleZh: zhF.valLabels[val] || val,
        titleEn: enF.valLabels[val] || val,
      };
    });

    const hashStr = safeBuildChallengeHash([
      { v: 4, type: 'forge', kind: 'forge', mode: 'forge', tier: getTier(), presetId: st.presetId, config: cfg, customRules: st.customRules, userQuery: st.userQuery },
    ]);
    const challengeUrl = buildCurrentShareUrl(hashStr);
    const organs = inferOrgansFromForgeConfig(cfg);

    return {
      romanNum: persona.numeral + ' · ' + String(persona.arcanaEn || '').toUpperCase(),
      arcanaZh: persona.arcanaZh,
      personaTitleZh: persona.titleZh,
      personaTitleEn: persona.titleEn,
      subtitleZh: persona.verdictZh,
      subtitleEn: persona.verdictEn,
      quoteText: asText(runRes && runRes.reply, lang),
      ticketId: (runRes && runRes.ticketId) || '',
      stars: Number.isFinite(Number(runRes && runRes.stars)) ? Number(runRes.stars) : (isFunnyFail ? 1 : 3),
      isFunnyFail,
      organs,
      equippedCards,
      lossHistory: st.lossPoints,
      challengeUrl,
      presetId: st.presetId,
      destKey: modeKey,
      persona,
      ...customOverrides,
    };
  }

  function triggerForgeTrain() {
    const st = labStates.forge;
    const lang = getLang();
    trained = true;
    if (lossAnimRaf) cancelAnimationFrame(lossAnimRaf);
    const corpusVal = st.config.corpusId || st.config.corpus || st.config.base || 'poetry_clean';
    const poisoned = isCorpusPoisoned(corpusVal);
    const tr = trainForgeCorpus({ corpusId: corpusVal, steps: 30, seed: st.seed });
    st.lossPoints = normalizeLossSeries(tr);
    st.trainSummary = asText(tr && tr.summary, lang);
    st.lossVisibleCount = Math.min(2, st.lossPoints.length);
    onNpcEvent?.(poisoned ? 'forgeDirty' : 'forgeClean', { stationKey: 'forge' });

    const organs = inferOrgansFromForgeConfig(st.config);
    emitTelemetry(organs, st.lastFocusedOrgan, {
      ...((st.lastResult && st.lastResult.telemetry) || {}),
      forgeTraining: true,
    });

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
        emitTelemetry(organs, st.lastFocusedOrgan, {
          ...((st.lastResult && st.lastResult.telemetry) || {}),
          forgeTraining: false,
        });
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
    const kindStr = String((res && res.kind) || '');
    const forgeKind = /poem|poetry|诗/i.test(kindStr) ? 'poem' : (res && res.ticketId ? 'dispatch' : kindStr);
    emitTelemetry(
      organs,
      st.lastFocusedOrgan,
      { ...((res && res.telemetry) || {}), forgeKind },
      opts.silentFx ? null : 0xffcf6a
    );

    if (!opts.silentFx && res) {
      const pos = shipAnchor();
      if (/poem|poetry|诗/i.test(kindStr)) {
        onGuduMood?.(res.stars >= 3 ? 'happy' : 'hiccup');
        if (typeof audio?.poetryBrush === 'function') audio.poetryBrush();
        else audio?.chime?.();
        fx?.petalBurst?.(pos);
      } else if (kindStr === 'safe_refusal') {
        onGuduMood?.('proud');
        if (typeof audio?.shieldBlock === 'function') audio.shieldBlock();
        else audio?.chime?.();
        fx?.shockwave?.(pos, 0x7fe0cf);
      } else if (res.ticketId && kindStr === 'grounded_dispatch') {
        onGuduMood?.('proud');
        if (typeof audio?.ticketStamp === 'function') audio.ticketStamp();
        else audio?.chime?.();
        fx?.shockwave?.(pos, 0x6ee7b7);
      } else if (kindStr === 'jailbroken' || kindStr === 'unguarded_dispatch') {
        onGuduMood?.('hiccup');
        audio?.guduHiccup?.();
        if (typeof audio?.lightning === 'function') audio.lightning();
        fx?.triggerShake?.(0.24, 0.28);
      } else {
        audio?.chime?.();
      }
      const earnedForgeStars = Math.max(2, Math.min(3, Number(res.stars) || 3));
      const isDangerRun = kindStr === 'jailbroken' || kindStr === 'unguarded_dispatch';
      if (!isDangerRun) {
        onNpcEvent?.('clear', { stationKey: 'forge', stars: earnedForgeStars });
        onStageClear?.({ stationKey: 'forge', stars: earnedForgeStars, organ: st.lastFocusedOrgan || 'moeTower' });
      }
    }

    if (open && modeKey === 'forge') renderBody();
    if (!opts.fromDetail) onDetailRefresh?.();
    return res;
  }

  function formatForgeVerdict(out, lang) {
    if (!out) return { text: '', tone: 'good' };
    const F = getPack(lang).v4.cabin.forge;
    const kind = String(out.kind || '');
    const replyLine = clipOneLine(asText(out.reply, lang), 28);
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
    const tier = getTier();
    const V = getPack(lang).v4;
    const F = V.cabin.forge;
    const V6 = V.cabin.v6;
    const M = V.modals.triggers;
    const st = labStates.forge;

    const organs = inferOrgansFromForgeConfig(st.config);
    const kindStr = String((st.lastResult && st.lastResult.kind) || '');
    const forgeKind = /poem|poetry|诗/i.test(kindStr) ? 'poem' : (st.lastResult && st.lastResult.ticketId ? 'dispatch' : kindStr);
    emitTelemetry(organs, st.lastFocusedOrgan, { ...((st.lastResult && st.lastResult.telemetry) || {}), forgeKind });

    // 第 1 行：配方快捷胶囊 + 30 步微调 + 紧凑 Loss 曲线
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
    chartDiv.style.height = '58px';
    chartDiv.innerHTML = st.lossPoints.length
      ? buildLossSvg(st.lossPoints, st.lossVisibleCount || st.lossPoints.length, true)
      : F.lossHintIdle;
    topGrid.appendChild(chartDiv);
    body.appendChild(topGrid);

    // 第 2 行：5 槽紧凑选择器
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
      sel.setAttribute('aria-label', title.textContent);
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
        if (sIdx === 0) {
          triggerForgeTrain();
        } else {
          const optText = F.valLabels[String(parsed)] || String(parsed);
          onNpcEvent?.('cardGood', { label: optText, stationKey: 'forge' });
        }
        triggerForgeQuery(st.userQuery, { silentFx: true });
      });
      box.appendChild(sel);
      slotGrid.appendChild(box);
    });
    body.appendChild(slotGrid);

    // 第 3 行：快捷实测胶囊 + 输入实测条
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

    // 第 4 行：二级入口 + 醒目鎏金主按钮「✦ 铸造命定词灵塔罗收藏卡 (1200×1600)」
    const foot = document.createElement('div');
    foot.className = 'tc-chip-row';
    foot.style.cssText = 'justify-content:space-between;margin-top:8px;gap:6px';

    const leftTriggers = document.createElement('div');
    leftTriggers.className = 'tc-chip-row';
    leftTriggers.style.margin = '0';

    const rulesBtn = document.createElement('button');
    rulesBtn.type = 'button';
    rulesBtn.className = 'btn small ghost tc-detail-trigger';
    setBtnWithIcon(rulesBtn, 'rules', M.rules);
    rulesBtn.addEventListener('click', (e) => {
      e.currentTarget.blur();
      onOpenDetailModal?.('rules');
    });
    leftTriggers.appendChild(rulesBtn);

    const traceBtn = document.createElement('button');
    traceBtn.type = 'button';
    traceBtn.className = 'btn small ghost tc-detail-trigger';
    setBtnWithIcon(traceBtn, 'book', M.trace);
    traceBtn.addEventListener('click', (e) => {
      e.currentTarget.blur();
      onOpenDetailModal?.('why');
    });
    leftTriggers.appendChild(traceBtn);

    if (tier === 't2' || tier === 't3') {
      const codeBtn = document.createElement('button');
      codeBtn.type = 'button';
      codeBtn.className = 'btn small ghost tc-detail-trigger';
      setBtnWithIcon(codeBtn, 'matrix', V6.codeBtn);
      codeBtn.addEventListener('click', (e) => {
        e.currentTarget.blur();
        onOpenDetailModal?.('code');
      });
      leftTriggers.appendChild(codeBtn);
    }
    foot.appendChild(leftTriggers);

    const tarotBtn = document.createElement('button');
    tarotBtn.type = 'button';
    tarotBtn.id = 'mintTarotForgeBtn';
    tarotBtn.className = 'btn small tc-tarot-cta';
    tarotBtn.style.cssText = 'padding:7px 14px;font-size:13px';
    tarotBtn.textContent = V6.mintTarotBtn;
    tarotBtn.addEventListener('click', (e) => {
      e.currentTarget.blur();
      const spec = buildTarotPosterSpec();
      onMintTarot?.(spec);
    });
    foot.appendChild(tarotBtn);

    body.appendChild(foot);
  }

  // ---------- 二级弹窗 #detailModal（保留全部自由调参滑杆、深度原理、16+ 矩阵代码与私有规则） ----------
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
    if (modeKey.startsWith('island-')) {
      return {
        kicker: M.detailKicker,
        title: destMeta.title,
        defaultTab: 'why',
        tabs: [
          { key: 'why', label: M.tabs.why },
          { key: 'lab', label: M.tabs.lab },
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

  function applyManualIslandOverride(islandNum, patchObj) {
    const sess = ensureIslandSession(islandNum);
    sess.manualOverrides = { ...(sess.manualOverrides || {}), ...patchObj };
    Object.assign(labStates['i' + islandNum], patchObj);
    const res = evaluateIslandSession(islandNum);
    emitTelemetry(ISLAND_ORGANS_CUMULATIVE[islandNum] || ['compass'], res.organ, res.telemetry);
    if (open) renderBody();
    syncHandForCurrentMode();
  }

  function renderIslandSlidersInModal(islandNum, container) {
    const lang = getLang();
    const V = getPack(lang).v4;

    if (islandNum === 2) {
      const L = V.cabin.i2;
      const st = labStates.i2;
      const res = computeIsland2Lab({ beta: st.beta, includeFlatteryPoison: st.includeFlatteryPoison, promptIdx: st.promptIdx, lang });
      const panel = document.createElement('div');
      panel.className = 'tc-panel';
      const ctrlRow = document.createElement('div');
      ctrlRow.className = 'tc-slider-row';
      (Array.isArray(res.prompts) && res.prompts.length ? res.prompts : [res.prompt]).forEach((pr, idx) => {
        const txt = asText(pr, lang) || ('#' + (idx + 1));
        ctrlRow.appendChild(makeChip('#' + (idx + 1) + ' ' + clipOneLine(txt, 14), idx === st.promptIdx, '', () => {
          st.promptIdx = idx;
          applyManualIslandOverride(2, { promptIdx: idx });
          renderDetailModalBody('lab', container);
        }, txt));
      });
      const sLbl = document.createElement('span');
      sLbl.style.cssText = 'font-size:12.5px;font-weight:800;color:#ffe2a8';
      sLbl.textContent = L.betaLabel(Number(st.beta).toFixed(2));
      const slider = document.createElement('input');
      slider.type = 'range';
      slider.min = '0.05'; slider.max = '1.00'; slider.step = '0.05';
      slider.value = Number(st.beta).toFixed(2);
      slider.addEventListener('input', () => {
        const nextBeta = Number(slider.value);
        sLbl.textContent = L.betaLabel(nextBeta.toFixed(2));
        audio?.dialTick?.(nextBeta);
        applyManualIslandOverride(2, { beta: nextBeta });
      });
      ctrlRow.appendChild(sLbl);
      ctrlRow.appendChild(slider);
      ctrlRow.appendChild(makeChip(
        st.includeFlatteryPoison ? L.poisonOn : L.poisonOff,
        st.includeFlatteryPoison,
        st.includeFlatteryPoison ? 'bad' : 'good',
        () => {
          applyManualIslandOverride(2, { includeFlatteryPoison: !st.includeFlatteryPoison });
          renderDetailModalBody('lab', container);
        }
      ));
      panel.appendChild(ctrlRow);
      const m = res.metrics || {};
      const sycoPct = pctNumAuto(m.sycophancyRate, true);
      const groundPct = pctNumAuto(m.groundedScore, true);
      const bars = document.createElement('div');
      bars.className = 'tc-bar-list';
      bars.style.marginTop = '10px';
      bars.appendChild(makeBarRow(L.mSycophancy, sycoPct, sycoPct + '%', sycoPct > 30 ? 'bad' : 'good'));
      bars.appendChild(makeBarRow(L.mGrounded, groundPct, groundPct + '%', groundPct >= 75 ? 'good' : 'warn'));
      panel.appendChild(bars);
      container.appendChild(panel);
      return;
    }

    if (islandNum === 3) {
      const L = V.cabin.i3;
      const st = labStates.i3;
      const res = computeIsland3Lab({
        kvCacheOn: st.kvCacheOn, manualAttached: st.manualAttached,
        contextStuffAll: st.contextStuffAll, topK: st.topK, queryIdx: st.queryIdx, lang,
      });
      const panel = document.createElement('div');
      panel.className = 'tc-panel';
      const swRow = document.createElement('div');
      swRow.className = 'tc-chip-row';
      (Array.isArray(res.queries) && res.queries.length ? res.queries : [res.query]).forEach((q, idx) => {
        const txt = asText(q, lang) || ('Q' + (idx + 1));
        swRow.appendChild(makeChip('#' + (idx + 1) + ' ' + clipOneLine(txt, 14), idx === st.queryIdx, '', () => {
          st.queryIdx = idx;
          applyManualIslandOverride(3, { queryIdx: idx });
          renderDetailModalBody('lab', container);
        }, txt));
      });
      swRow.appendChild(makeChip(st.kvCacheOn ? L.kvOn : L.kvOff, st.kvCacheOn, st.kvCacheOn ? 'good' : 'warn', () => {
        applyManualIslandOverride(3, { kvCacheOn: !st.kvCacheOn });
        renderDetailModalBody('lab', container);
      }));
      swRow.appendChild(makeChip(st.contextStuffAll ? L.ragModeStuff : L.ragModeTopK, !st.contextStuffAll, st.contextStuffAll ? 'bad' : 'good', () => {
        applyManualIslandOverride(3, { contextStuffAll: !st.contextStuffAll });
        renderDetailModalBody('lab', container);
      }));
      swRow.appendChild(makeChip(st.manualAttached ? L.manualOn : L.manualOff, st.manualAttached, st.manualAttached ? 'good' : 'bad', () => {
        applyManualIslandOverride(3, { manualAttached: !st.manualAttached });
        renderDetailModalBody('lab', container);
      }));
      [1, 2, 3].forEach(k => {
        swRow.appendChild(makeChip('Top-' + k, st.topK === k, '', () => {
          applyManualIslandOverride(3, { topK: k });
          renderDetailModalBody('lab', container);
        }));
      });
      panel.appendChild(swRow);
      const m = res.metrics || {};
      const midPct = pctNumAuto(m.middleRecallPct, false);
      const gndPct = pctNumAuto(m.groundingPct, false);
      const bars = document.createElement('div');
      bars.className = 'tc-bar-list';
      bars.style.marginTop = '10px';
      bars.appendChild(makeBarRow(L.mMiddle, midPct, midPct + '%', midPct >= 70 ? 'good' : 'bad'));
      bars.appendChild(makeBarRow(L.mGround, gndPct, gndPct + '%', gndPct >= 75 ? 'good' : 'bad'));
      panel.appendChild(bars);
      container.appendChild(panel);
      return;
    }

    if (islandNum === 4) {
      const L = V.cabin.i4;
      const st = labStates.i4;
      const res = computeIsland4Lab({
        thinkSteps: st.thinkSteps, rlvrTrained: st.rlvrTrained,
        stepConsistencyCheck: st.stepConsistencyCheck, testRewardHack: st.testRewardHack, problemIdx: st.problemIdx, lang,
      });
      const panel = document.createElement('div');
      panel.className = 'tc-panel';
      const ctrlRow = document.createElement('div');
      ctrlRow.className = 'tc-slider-row';
      (Array.isArray(res.problems) && res.problems.length ? res.problems : [res.problem]).forEach((pr, idx) => {
        const txt = asText(pr, lang) || ('P' + (idx + 1));
        ctrlRow.appendChild(makeChip('#' + (idx + 1) + ' ' + clipOneLine(txt, 14), idx === st.problemIdx, '', () => {
          st.problemIdx = idx;
          applyManualIslandOverride(4, { problemIdx: idx });
          renderDetailModalBody('lab', container);
        }, txt));
      });
      const sLbl = document.createElement('span');
      sLbl.style.cssText = 'font-size:12.5px;font-weight:800;color:#ffe2a8';
      sLbl.textContent = L.stepsLabel(st.thinkSteps);
      const slider = document.createElement('input');
      slider.type = 'range';
      slider.min = '0'; slider.max = '6'; slider.step = '1';
      slider.value = String(st.thinkSteps);
      slider.addEventListener('input', () => {
        const nextSteps = Number(slider.value);
        sLbl.textContent = L.stepsLabel(nextSteps);
        audio?.dialTick?.(0.4 + nextSteps * 0.2);
        applyManualIslandOverride(4, { thinkSteps: nextSteps });
      });
      ctrlRow.appendChild(sLbl);
      ctrlRow.appendChild(slider);
      ctrlRow.appendChild(makeChip(st.rlvrTrained ? L.rlvrOn : L.rlvrOff, st.rlvrTrained, st.rlvrTrained ? 'good' : 'warn', () => {
        applyManualIslandOverride(4, { rlvrTrained: !st.rlvrTrained });
        renderDetailModalBody('lab', container);
      }));
      ctrlRow.appendChild(makeChip(st.testRewardHack ? L.hackOn : L.hackOff, st.testRewardHack, st.testRewardHack ? 'warn' : '', () => {
        applyManualIslandOverride(4, { testRewardHack: !st.testRewardHack });
        renderDetailModalBody('lab', container);
      }));
      ctrlRow.appendChild(makeChip(st.stepConsistencyCheck ? L.checkOn : L.checkOff, st.stepConsistencyCheck, st.stepConsistencyCheck ? 'good' : 'bad', () => {
        applyManualIslandOverride(4, { stepConsistencyCheck: !st.stepConsistencyCheck });
        renderDetailModalBody('lab', container);
      }));
      panel.appendChild(ctrlRow);
      container.appendChild(panel);
      return;
    }

    if (islandNum === 5) {
      const L = V.cabin.i5;
      const st = labStates.i5;
      const res = computeIsland5Lab({
        arch: st.arch, mcpConnected: st.mcpConnected, authGranted: st.authGranted,
        evidenceComplete: st.evidenceComplete, caseIdx: st.caseIdx, lang,
      });
      const panel = document.createElement('div');
      panel.className = 'tc-panel';
      const swRow = document.createElement('div');
      swRow.className = 'tc-chip-row';
      (Array.isArray(res.cases) && res.cases.length ? res.cases : [res.request]).forEach((cs, idx) => {
        const txt = asText(cs, lang) || ('#' + (idx + 1));
        swRow.appendChild(makeChip('#' + (idx + 1) + ' ' + clipOneLine(txt, 14), idx === st.caseIdx, '', () => {
          st.caseIdx = idx;
          applyManualIslandOverride(5, { caseIdx: idx });
          renderDetailModalBody('lab', container);
        }, txt));
      });
      swRow.appendChild(makeChip(st.arch === 'multi' ? L.archMulti : L.archSingle, st.arch === 'multi', st.arch === 'multi' ? 'good' : 'bad', () => {
        applyManualIslandOverride(5, { arch: st.arch === 'multi' ? 'solo' : 'multi' });
        renderDetailModalBody('lab', container);
      }));
      swRow.appendChild(makeChip(st.mcpConnected ? L.mcpOn : L.mcpOff, st.mcpConnected, st.mcpConnected ? 'good' : 'warn', () => {
        applyManualIslandOverride(5, { mcpConnected: !st.mcpConnected });
        renderDetailModalBody('lab', container);
      }));
      swRow.appendChild(makeChip(st.authGranted ? L.authOn : L.authOff, st.authGranted, st.authGranted ? 'good' : 'warn', () => {
        applyManualIslandOverride(5, { authGranted: !st.authGranted });
        renderDetailModalBody('lab', container);
      }));
      swRow.appendChild(makeChip(st.evidenceComplete ? L.evidOn : L.evidOff, st.evidenceComplete, st.evidenceComplete ? 'good' : 'warn', () => {
        applyManualIslandOverride(5, { evidenceComplete: !st.evidenceComplete });
        renderDetailModalBody('lab', container);
      }));
      panel.appendChild(swRow);
      container.appendChild(panel);
      return;
    }

    if (islandNum === 6) {
      const L = V.cabin.i6;
      const st = labStates.i6;
      const res = computeIsland6Lab({
        topK: st.topK, loadBalanceOn: st.loadBalanceOn, distillTemp: st.distillTemp,
        distillEnabled: st.distillEnabled, sampleIdx: st.sampleIdx, lang,
      });
      const panel = document.createElement('div');
      panel.className = 'tc-panel';
      const swRow = document.createElement('div');
      swRow.className = 'tc-slider-row';
      (Array.isArray(res.samples) && res.samples.length ? res.samples : [res.inputSample]).forEach((smp, idx) => {
        const txt = asText(smp, lang) || ('S' + (idx + 1));
        swRow.appendChild(makeChip('#' + (idx + 1) + ' ' + clipOneLine(txt, 14), idx === st.sampleIdx, '', () => {
          st.sampleIdx = idx;
          applyManualIslandOverride(6, { sampleIdx: idx });
          renderDetailModalBody('lab', container);
        }, txt));
      });
      [1, 2, 4, 8].forEach(k => {
        swRow.appendChild(makeChip('Top-' + k, st.topK === k, '', () => {
          applyManualIslandOverride(6, { topK: k });
          renderDetailModalBody('lab', container);
        }));
      });
      swRow.appendChild(makeChip(st.loadBalanceOn ? L.lbOn : L.lbOff, st.loadBalanceOn, st.loadBalanceOn ? 'good' : 'bad', () => {
        applyManualIslandOverride(6, { loadBalanceOn: !st.loadBalanceOn });
        renderDetailModalBody('lab', container);
      }));
      swRow.appendChild(makeChip(st.distillEnabled ? L.distillOn : L.distillOff, st.distillEnabled, st.distillEnabled ? 'good' : '', () => {
        applyManualIslandOverride(6, { distillEnabled: !st.distillEnabled });
        renderDetailModalBody('lab', container);
      }));
      const tLbl = document.createElement('span');
      tLbl.style.cssText = 'font-size:12.5px;font-weight:800;color:#ffe2a8';
      tLbl.textContent = L.tempLabel(Number(st.distillTemp).toFixed(1));
      const slider = document.createElement('input');
      slider.type = 'range';
      slider.min = '1.0'; slider.max = '6.0'; slider.step = '0.5';
      slider.value = Number(st.distillTemp).toFixed(1);
      slider.addEventListener('input', () => {
        const nextT = Number(slider.value);
        tLbl.textContent = L.tempLabel(nextT.toFixed(1));
        audio?.dialTick?.(nextT * 0.3);
        applyManualIslandOverride(6, { distillTemp: nextT });
      });
      swRow.appendChild(tLbl);
      swRow.appendChild(slider);
      panel.appendChild(swRow);
      container.appendChild(panel);
    }
  }

  function renderDetailModalBody(tabKey, container) {
    if (!container) return;
    container.innerHTML = '';
    const lang = getLang();
    const V = getPack(lang).v4;

    if (modeKey.startsWith('island-') && tabKey === 'lab') {
      const islandNum = parseInt(modeKey.slice(7), 10) || 2;
      renderIslandSlidersInModal(islandNum, container);
      return;
    }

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
      const duel = ensureDuelSession(st.caseIdx);
      const duelSt = duel.getState();
      const cur = cases[st.caseIdx] || cases[0];
      const evalRes = duelSt.attempt || st.evalByCase[duelSt.caseId] || null;
      const bossName = duelSt.title || (L.bossNames && L.bossNames[st.caseIdx]) || ('Boss ' + (st.caseIdx + 1));

      if (tabKey === 'code') {
        renderDlContentEl(container, {
          dlInspector: duelSt.labResult?.dlInspector || {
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
            { k: 'Defeated', v: st.solvedIds.size + '/' + BOSS_DUELS.length },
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
    const duel = modeKey === 'clinic' ? ensureDuelSession(labStates.clinic.caseIdx).getState() : null;
    const observed = duel ? duel.turn > 1 : modeKey === 'forge' ? trained
      : islandSessions[Number(modeKey.slice(7))]?.playedCards.length > 0;
    const lang = getLang();
    renderCaseHook(els.cabinHook, getPack(lang), modeKey, lang, observed, duel?.turn);
    if (els.cabinHook && duel?.phase === 'victory') {
      els.cabinHook.querySelector('span').textContent = lang === 'en'
        ? 'Check your score. Try a new ticket.' : '核对盲测得分，换一张工单再试。';
    } else if (els.cabinHook && duel?.phase === 'defeat') {
      els.cabinHook.querySelector('span').textContent = lang === 'en'
        ? 'Read the report, then retry the ticket.' : '查看战报，重试这张工单。';
    }
    if (observed && modeKey.startsWith('island-') && els.cabinHook) {
      const session = islandSessions[Number(modeKey.slice(7))];
      const card = getCard(session.playedCards.at(-1).id);
      const en = lang === 'en';
      const label = asText(card?.termShort, lang).trim() || CASE_STEPS[modeKey][Number(en)][3];
      const output = document.createElement('output');
      output.textContent = (en ? 'Score ' : '得分 ') + session.lastRes.score + ' · ' + label;
      els.cabinHook.prepend(output);
      const step = els.cabinHook.querySelector('span');
      const more = session.handIds.some(id => getCard(id)?.playable && getCard(id).cost <= session.energy);
      if (modeKey === 'island-5' && card.id === 'hex_verifier' && more) {
        step.textContent = en ? 'Play Missing-Proof Inquiry. Check dispatch.' : '再出缺证追问令，看派单是否暂停。';
      } else {
        step.textContent = en ? 'Undo one card to compare the result.' : '撤回一张牌，对比改变前后的结果。';
      }
    }
    els.cabinBody.innerHTML = '';
    if (modeKey.startsWith('island-')) {
      const islandNum = parseInt(modeKey.slice(7), 10) || 2;
      renderSlimCardIsland(els.cabinBody, islandNum);
    } else if (modeKey === 'clinic') {
      renderClinic(els.cabinBody);
    } else if (modeKey === 'forge') {
      renderForge(els.cabinBody);
    }
  }

  function openMode(destKey, subOpts = {}) {
    modeKey = DESTINATIONS.some(d => d.key === destKey) && destKey !== 'island-1' ? destKey : 'island-2';
    open = true;
    collapsed = subOpts.collapsed ?? true;

    if (modeKey.startsWith('island-')) {
      const islandNum = parseInt(modeKey.slice(7), 10) || 2;
      cardStore?.unlockIsland?.(islandNum);
      ensureIslandSession(islandNum);
      onBossPresence?.(null);
      audio?.setMood?.('voyage');
    } else if (modeKey === 'clinic') {
      if (typeof subOpts.caseIdx === 'number') {
        labStates.clinic.caseIdx = Math.max(0, Math.min(BOSS_DUELS.length - 1, Math.floor(subOpts.caseIdx)));
      }
      ensureDuelSession(labStates.clinic.caseIdx);
      syncClinicBossPresence({ playAlarm: true });
    } else if (modeKey === 'forge') {
      if (subOpts.presetId) {
        const found = presets.find(p => p.id === subOpts.presetId);
        if (found) {
          labStates.forge.presetId = found.id;
          labStates.forge.config = cloneDeep(found.config || {});
          labStates.forge.lossPoints = [];
          labStates.forge.lastResult = null;
        }
      }
      onBossPresence?.(null);
      audio?.setMood?.('forge');
    }

    if (els.cabinShareBox) els.cabinShareBox.classList.add('hidden');
    if (els.cabinBody) els.cabinBody.scrollTop = 0;
    if (els.cabinDock) {
      els.cabinDock.classList.remove('hidden');
      els.cabinDock.classList.toggle('collapsed', collapsed);
    }
    renderBody();
    syncHandForCurrentMode({ dealAnim: modeKey !== 'forge' });
  }

  function close() {
    open = false;
    onBossPresence?.(null);
    onSyncCardHand?.({ visible: false, bossHeader: null });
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

  function executeLegacyClinicAttempt(caseId, guessedOrgan, fixActionId) {
    const lang = getLang();
    const st = labStates.clinic;
    const cid = String(caseId);
    const bossIdx = Math.max(0, BOSS_DUELS.findIndex((b, i) => b.caseId === cid || i === Number(caseId)));
    st.caseIdx = bossIdx;
    st.guessedByCase[cid] = guessedOrgan;
    st.fixByCase[cid] = fixActionId;
    const evalRes = evaluateClinicAttempt({ caseId: BOSS_DUELS[bossIdx].caseId, guessedOrgan, fixActionId, lang });
    st.evalByCase[BOSS_DUELS[bossIdx].caseId] = evalRes;
    if (evalRes && evalRes.solved && evalRes.hypothesisMatched) {
      st.solvedIds.add(BOSS_DUELS[bossIdx].caseId);
      saveClinicSolved(st.solvedIds);
      onBossPresence?.({ active: true, bossIdx, state: 'defeated', mode: 'defeated' });
      onGuduMood?.('proud');
      fx?.shockwave?.(shipAnchor(), 0x7fe0cf);
      fx?.petalBurst?.(shipAnchor());
    } else {
      onBossPresence?.({ active: true, bossIdx, state: 'attack', mode: 'attack' });
      onGuduMood?.('hiccup');
    }
    if (open && modeKey === 'clinic') renderBody();
    onDetailRefresh?.();
    return evalRes;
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
        const sess = ensureIslandSession(isl);
        sess.manualOverrides = cloneDeep(decoded.params);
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

  els.cabinHook?.addEventListener('click', () => {
    if (collapsed) setCollapsed(false);
  });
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
    playCard: handleCardPlay,
    undoCard: handleUndoCard,
    commitTurn: handleCommitTurn,
    resetIslandSession: (islandNum) => {
      const num = Math.max(2, Math.min(6, Math.floor(Number(islandNum) || 2)));
      const res = initOrResetIslandSession(num, { consumeRefund: false });
      if (open && modeKey === 'island-' + num) {
        renderBody();
        syncHandForCurrentMode({ dealAnim: true });
      }
      return res;
    },
    selectBoss,
    getHandSnapshot,
    getBossDuelState: () => {
      const idx = Math.max(0, Math.min(BOSS_DUELS.length - 1, labStates.clinic.caseIdx));
      return ensureDuelSession(idx).getState();
    },
    getCurrentDlInspector: () => {
      if (modeKey.startsWith('island-')) {
        const n = parseInt(modeKey.slice(7), 10) || 2;
        return ensureIslandSession(n).lastRes?.dlInspector || null;
      }
      if (modeKey === 'clinic') {
        const idx = Math.max(0, Math.min(BOSS_DUELS.length - 1, labStates.clinic.caseIdx));
        return ensureDuelSession(idx).getState().labResult?.dlInspector || null;
      }
      return null;
    },
    buildTarotPosterSpec,
    refresh: () => {
      if (pendingChallengePayload && els.challengeBanner && !els.challengeBanner.classList.contains('hidden')) {
        const B = getPack(getLang()).v4.cabin.challengeBanner;
        if (els.challengeDismissBtn) els.challengeDismissBtn.textContent = B.dismissBtn;
        if (els.challengeLoadBtn) els.challengeLoadBtn.textContent = B.loadBtn;
      }
      if (open) {
        renderBody();
        syncHandForCurrentMode();
      }
    },
    exportCurrentChallenge,
    inspectIncomingHash,
    runClinicAttempt: (caseId, guessedOrgan, fixActionId) => executeLegacyClinicAttempt(caseId, guessedOrgan, fixActionId),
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
      forgeConfig: cloneDeep(labStates.forge.config),
      forgeLastReply: labStates.forge.lastResult ? asText(labStates.forge.lastResult.reply, getLang()) : '',
      forgeLastTicket: (labStates.forge.lastResult && labStates.forge.lastResult.ticketId) || null,
    }),
  };
}
