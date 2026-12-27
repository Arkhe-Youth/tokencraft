// 8 站交互式大语言模型原理图鉴（纯离线 DOM + 内联 SVG，零外链、本地持久化徽章与航线通关记录）

import {
  CODEX_EMBEDDING_NODES,
  CODEX_ATTN_TOKENS,
  CODEX_ATTN_MATRIX,
  CODEX_TEMP_CANDIDATES,
  softmaxProbs,
  softmaxPercents,
} from './data.js';
import { getPack } from './i18n.js';

const STORAGE_KEY = 'tokencraft_v4_progress';
const LEGACY_STORAGE_KEY = 'spark_hearth_v2_progress';

// 确定性子词与汉字切词器（离线展示中英文切词差异与稳定 Token ID）
const ZH_WORDS = [
  '词灵号', '城堡', '星火', '苹果', '红苹果', '果汁', '拿起', '手机',
  '宇航员', '月球', '地球', '加工炉', '门牌号', '位置', '炉温', '自回归',
  '拍照', '输入法', '线索', '主干道', '挡板', '淘汰线', '接力', '编号', '积木', '智能体', '算力',
];
const EN_PREFIXES = ['un', 're', 'pre', 'auto', 'sub', 'inter'];
const EN_SUFFIXES = ['ing', 'tion', 'ment', 'craft', 'light', 'ness', 'able', 'ed', 'er', 'es', 's'];

function hashTokenId(piece) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < piece.length; i++) {
    h ^= piece.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return '#' + String((h % 8999) + 1000);
}

function splitEnglishWord(word) {
  if (word.length <= 5) return [word];
  const lower = word.toLowerCase();
  for (const suf of EN_SUFFIXES) {
    if (lower.endsWith(suf) && word.length - suf.length >= 3) {
      return [word.slice(0, word.length - suf.length), word.slice(word.length - suf.length)];
    }
  }
  for (const pre of EN_PREFIXES) {
    if (lower.startsWith(pre) && word.length - pre.length >= 3) {
      return [word.slice(0, pre.length), word.slice(pre.length)];
    }
  }
  if (word.length >= 8) {
    const mid = Math.ceil(word.length * 0.55);
    return [word.slice(0, mid), word.slice(mid)];
  }
  return [word];
}

export function tokenizeSample(rawText) {
  const s = String(rawText || '').trim();
  if (!s) return [];
  const pieces = [];
  let i = 0;
  while (i < s.length) {
    const ch = s[i];
    if (/\s/.test(ch)) { i++; continue; }
    if (/[A-Za-z]/.test(ch)) {
      let j = i;
      while (j < s.length && /[A-Za-z']/.test(s[j])) j++;
      const word = s.slice(i, j);
      splitEnglishWord(word).forEach(part => {
        pieces.push({ text: part, id: hashTokenId(part), kind: 'en' });
      });
      i = j;
      continue;
    }
    if (/[0-9]/.test(ch)) {
      let j = i;
      while (j < s.length && /[0-9.]/.test(s[j])) j++;
      const num = s.slice(i, j);
      pieces.push({ text: num, id: hashTokenId(num), kind: 'en' });
      i = j;
      continue;
    }
    if (/[\u4e00-\u9fff]/.test(ch)) {
      let matched = '';
      for (const w of ZH_WORDS) {
        if (s.startsWith(w, i) && w.length > matched.length) matched = w;
      }
      const part = matched || ch;
      pieces.push({ text: part, id: hashTokenId(part), kind: 'zh' });
      i += part.length;
      continue;
    }
    pieces.push({ text: ch, id: hashTokenId(ch), kind: 'sym' });
    i++;
  }
  return pieces;
}

function cosineSim(a, b) {
  const dot = a[0] * b[0] + a[1] * b[1];
  const na = Math.hypot(a[0], a[1]) || 1;
  const nb = Math.hypot(b[0], b[1]) || 1;
  return dot / (na * nb);
}

function loadProgress() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY) || window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return { badges: [], completedChapters: [] };
    const parsed = JSON.parse(raw);
    const badges = Array.isArray(parsed.badges)
      ? [...new Set(parsed.badges.map(Number).filter(n => Number.isInteger(n) && n >= 0 && n <= 7))].sort((a, b) => a - b)
      : [];
    const completedChapters = Array.isArray(parsed.completedChapters)
      ? [...new Set(parsed.completedChapters.filter(c => typeof c === 'string'))]
      : [];
    return { badges, completedChapters };
  } catch (_) {
    return { badges: [], completedChapters: [] };
  }
}

function saveProgress(data) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch (_) {}
}

export function createCodex({ els, getLang, getProMode, onOpenChange, onProgressChange, audio }) {
  const progress = loadProgress();
  let open = false;
  let activeStation = 0;

  const labState = {
    tokText: null,
    embedNode: 'apple',
    posOn: true,
    attnQuery: 'apple',
    maskStep: 4,
    ffnDepth: 6,
    ffnResOn: true,
    tempVal: 0.7,
    topPVal: 0.9,
    samples: [],
    relayCount: 0,
  };

  function earnBadge(idx) {
    const n = Math.floor(Number(idx));
    if (!Number.isInteger(n) || n < 0 || n > 7) return false;
    if (progress.badges.includes(n)) return false;
    progress.badges.push(n);
    progress.badges.sort((a, b) => a - b);
    saveProgress(progress);
    audio?.sparkle?.();
    renderHeaderAndTabs();
    onProgressChange?.(getProgressSnapshot());
    return true;
  }

  function markChapterDone(chId) {
    if (!chId || progress.completedChapters.includes(chId)) return false;
    progress.completedChapters.push(chId);
    saveProgress(progress);
    onProgressChange?.(getProgressSnapshot());
    return true;
  }

  function getProgressSnapshot() {
    return {
      badges: [...progress.badges],
      completedChapters: [...progress.completedChapters],
    };
  }

  function renderHeaderAndTabs() {
    const p = getPack(getLang());
    const C = p.codex;
    if (els.codexKicker) els.codexKicker.textContent = C.kicker;
    if (els.codexTitle) els.codexTitle.textContent = C.title;
    if (els.codexProgress) els.codexProgress.textContent = C.progress(progress.badges.length);
    if (els.codexClose) els.codexClose.textContent = C.closeBtn;
    if (!els.codexTabs) return;
    els.codexTabs.innerHTML = '';
    C.stations.forEach((st, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cx-tab' + (idx === activeStation ? ' active' : '') + (progress.badges.includes(idx) ? ' mastered' : '');
      btn.dataset.station = String(idx);
      const name = document.createElement('span');
      name.className = 'cx-tab-name';
      name.textContent = st.shortName;
      const badge = document.createElement('span');
      badge.className = 'cx-badge';
      badge.textContent = progress.badges.includes(idx) ? '✓' : '·';
      btn.appendChild(name);
      btn.appendChild(badge);
      btn.addEventListener('click', () => {
        audio?.ui?.();
        selectStation(idx);
      });
      els.codexTabs.appendChild(btn);
    });
  }

  function buildStation0(labBox, st) {
    const L = st.lab;
    if (labState.tokText === null) labState.tokText = L.defaultText;

    const topRow = document.createElement('div');
    topRow.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:10px';
    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'cx-input';
    input.value = labState.tokText;
    input.placeholder = L.placeholder;
    input.maxLength = 72;
    input.style.cssText = 'flex:1 1 220px;min-width:160px;padding:8px 12px;border-radius:10px;border:1px solid rgba(255,214,150,.45);background:rgba(12,10,28,.75);color:#fff4dc;font-size:15px;font-family:inherit';
    topRow.appendChild(input);

    L.presets.forEach((sample, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn small';
      b.textContent = '#' + (i + 1);
      b.title = sample;
      b.addEventListener('click', () => {
        labState.tokText = sample;
        input.value = sample;
        renderTokens();
        earnBadge(0);
        audio?.ui?.();
      });
      topRow.appendChild(b);
    });
    labBox.appendChild(topRow);

    const chipsWrap = document.createElement('div');
    chipsWrap.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;min-height:42px;margin-bottom:10px';
    labBox.appendChild(chipsWrap);

    const statsRow = document.createElement('div');
    statsRow.style.cssText = 'display:flex;gap:12px;flex-wrap:wrap;font-size:13px;color:#d6d0ec';
    labBox.appendChild(statsRow);

    const palette = ['#ffcf78', '#7fe0cf', '#ff8fae', '#a892ff', '#8fb4ff', '#f5b461'];

    function renderTokens() {
      const tokens = tokenizeSample(labState.tokText);
      chipsWrap.innerHTML = '';
      let zhCnt = 0, enCnt = 0;
      tokens.forEach((tk, idx) => {
        if (tk.kind === 'zh') zhCnt++; else enCnt++;
        const c = palette[idx % palette.length];
        const chip = document.createElement('span');
        chip.className = 'cx-tok';
        chip.style.cssText = 'display:inline-flex;align-items:center;gap:5px;padding:5px 9px;border-radius:9px;background:rgba(255,255,255,.08);border:1px solid ' + c + ';font-size:14px;font-weight:700;color:#fff4dc';
        const txt = document.createElement('span');
        txt.textContent = tk.text;
        const idEl = document.createElement('span');
        idEl.style.cssText = 'font-size:11px;color:' + c + ';opacity:.92;font-variant-numeric:tabular-nums';
        idEl.textContent = tk.id;
        chip.appendChild(txt);
        chip.appendChild(idEl);
        chipsWrap.appendChild(chip);
      });
      statsRow.innerHTML = '';
      [L.statTotal(tokens.length), L.statZh(zhCnt), L.statEn(enCnt)].forEach(txt => {
        const sp = document.createElement('span');
        sp.style.cssText = 'padding:3px 9px;border-radius:999px;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.12)';
        sp.textContent = txt;
        statsRow.appendChild(sp);
      });
    }

    input.addEventListener('input', () => {
      labState.tokText = input.value;
      renderTokens();
      earnBadge(0);
    });
    renderTokens();
  }

  function buildStation1(labBox, st) {
    const L = st.lab;
    const hint = document.createElement('div');
    hint.style.cssText = 'font-size:13.5px;color:#d6d0ec;margin-bottom:8px';
    hint.textContent = L.prompt;
    labBox.appendChild(hint);

    const map = document.createElement('div');
    map.className = 'cx-map';
    map.style.cssText = 'position:relative;height:210px;border-radius:14px;background:radial-gradient(circle at 50% 50%,rgba(62,54,114,.52),rgba(14,12,32,.86));border:1px solid rgba(255,214,150,.28);overflow:hidden;margin-bottom:10px';
    labBox.appendChild(map);

    const resultRow = document.createElement('div');
    resultRow.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap;align-items:center;font-size:13.5px;color:#ffe6ba';
    labBox.appendChild(resultRow);

    function renderMap() {
      map.innerHTML = '';
      const active = CODEX_EMBEDDING_NODES.find(n => n.id === labState.embedNode) || CODEX_EMBEDDING_NODES[0];
      const ranked = CODEX_EMBEDDING_NODES
        .filter(n => n.id !== active.id)
        .map(n => ({ node: n, sim: cosineSim(active.vec, n.vec) }))
        .sort((a, b) => b.sim - a.sim);
      const top2 = ranked.slice(0, 2);
      const topIds = new Set(top2.map(t => t.node.id));

      const lineParts = [
        '<line x1="5" y1="50" x2="95" y2="50" stroke="rgba(255,255,255,0.12)" stroke-width="0.5"/>',
        '<line x1="50" y1="5" x2="50" y2="95" stroke="rgba(255,255,255,0.12)" stroke-width="0.5"/>',
      ];
      top2.forEach(({ node }) => {
        lineParts.push(
          '<line x1="' + Number(active.x) + '" y1="' + Number(active.y) + '" x2="' + Number(node.x) + '" y2="' + Number(node.y) + '" stroke="#ffd36a" stroke-width="1.2" stroke-dasharray="2.5 1.8"/>'
        );
      });
      const svgWrap = document.createElement('div');
      svgWrap.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
      svgWrap.innerHTML = '<svg viewBox="0 0 100 100" preserveAspectRatio="none" style="width:100%;height:100%;display:block">' + lineParts.join('') + '</svg>';
      map.appendChild(svgWrap);

      CODEX_EMBEDDING_NODES.forEach(node => {
        const isAct = node.id === active.id;
        const isNear = topIds.has(node.id);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'cx-node' + (isAct ? ' active' : '') + (isNear ? ' near' : '');
        btn.textContent = L.nodes[node.id] || node.id;
        btn.style.cssText =
          'position:absolute;left:' + node.x + '%;top:' + node.y + '%;transform:translate(-50%,-50%);' +
          'padding:5px 10px;border-radius:999px;font-size:13px;font-weight:800;white-space:nowrap;' +
          'border:1.5px solid ' + (isAct ? '#fff2b0' : (isNear ? '#ffd36a' : node.color)) + ';' +
          'background:' + (isAct ? 'linear-gradient(180deg,#ffe08a,#ff9a3c)' : (isNear ? 'rgba(255,205,110,.26)' : 'rgba(22,18,48,.86)')) + ';' +
          'color:' + (isAct ? '#2b1608' : '#fff4dc') + ';' +
          'box-shadow:' + (isAct ? '0 0 18px rgba(255,200,90,.75)' : (isNear ? '0 0 12px rgba(255,210,110,.4)' : 'none'));
        btn.addEventListener('click', () => {
          labState.embedNode = node.id;
          renderMap();
          earnBadge(1);
          audio?.ui?.();
        });
        map.appendChild(btn);
      });

      resultRow.innerHTML = '';
      const head = document.createElement('strong');
      head.textContent = L.neighborsTitle + ':';
      resultRow.appendChild(head);
      top2.forEach(({ node, sim }) => {
        const pct = Math.max(0, Math.round(((sim + 1) / 2) * 100));
        const pill = document.createElement('span');
        pill.style.cssText = 'padding:4px 10px;border-radius:999px;background:rgba(255,205,110,.16);border:1px solid rgba(255,214,150,.45);font-weight:700';
        pill.textContent = (L.nodes[active.id] || active.id) + ' <-> ' + (L.nodes[node.id] || node.id) + ' · cos ' + Math.round(sim * 100) + '% (' + pct + '%)';
        resultRow.appendChild(pill);
      });
    }

    renderMap();
  }

  function buildStation2(labBox, st) {
    const L = st.lab;
    const toggleBtn = document.createElement('button');
    toggleBtn.type = 'button';
    toggleBtn.className = 'btn small';
    toggleBtn.style.cssText = 'margin-bottom:10px';
    labBox.appendChild(toggleBtn);

    const grid = document.createElement('div');
    grid.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px;margin-bottom:10px';
    labBox.appendChild(grid);

    const verdict = document.createElement('div');
    verdict.style.cssText = 'padding:9px 12px;border-radius:12px;font-size:14px;font-weight:700;line-height:1.45';
    labBox.appendChild(verdict);

    function renderPos() {
      const on = labState.posOn;
      toggleBtn.textContent = on ? L.btnOn : L.btnOff;
      toggleBtn.classList.toggle('active', !on);
      grid.innerHTML = '';

      const rows = [
        { label: L.labelA, words: on ? L.sentA : [...L.sentA].sort() },
        { label: L.labelB, words: on ? L.sentB : [...L.sentB].sort() },
      ];
      rows.forEach(r => {
        const box = document.createElement('div');
        box.style.cssText = 'padding:10px;border-radius:12px;background:rgba(255,255,255,.06);border:1px solid ' + (on ? 'rgba(127,224,207,.35)' : 'rgba(255,138,106,.55)');
        const lbl = document.createElement('div');
        lbl.style.cssText = 'font-size:12px;color:#cfc7e2;font-weight:700;margin-bottom:6px';
        lbl.textContent = r.label;
        box.appendChild(lbl);
        const strip = document.createElement('div');
        strip.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap';
        r.words.forEach((w, idx) => {
          const card = document.createElement('span');
          card.style.cssText = 'display:inline-flex;align-items:center;gap:4px;padding:5px 9px;border-radius:9px;background:rgba(255,240,210,.12);border:1px solid rgba(255,214,150,.4);font-size:14px;font-weight:800;color:#fff4dc';
          const badge = document.createElement('span');
          badge.style.cssText = 'padding:1px 5px;border-radius:6px;font-size:11px;background:' + (on ? '#6b431c' : '#7a2a24') + ';color:#ffe6b0';
          badge.textContent = on ? ('#' + (idx + 1)) : '?';
          const txt = document.createElement('span');
          txt.textContent = w;
          card.appendChild(badge);
          card.appendChild(txt);
          strip.appendChild(card);
        });
        box.appendChild(strip);
        grid.appendChild(box);
      });

      verdict.textContent = on ? L.verdictOn : L.verdictOff;
      verdict.style.background = on ? 'rgba(127,224,207,.12)' : 'rgba(255,138,106,.16)';
      verdict.style.border = on ? '1px solid rgba(127,224,207,.45)' : '1px solid rgba(255,138,106,.6)';
      verdict.style.color = on ? '#d8fff5' : '#ffd2c4';
    }

    toggleBtn.addEventListener('click', () => {
      labState.posOn = !labState.posOn;
      renderPos();
      earnBadge(2);
      audio?.ui?.();
    });
    renderPos();
  }

  function buildStation3(labBox, st) {
    const L = st.lab;
    const hint = document.createElement('div');
    hint.style.cssText = 'font-size:13.5px;color:#d6d0ec;margin-bottom:8px';
    hint.textContent = L.prompt;
    labBox.appendChild(hint);

    const chips = document.createElement('div');
    chips.style.cssText = 'display:flex;gap:7px;flex-wrap:wrap;margin-bottom:12px';
    labBox.appendChild(chips);

    const bars = document.createElement('div');
    bars.style.cssText = 'display:flex;flex-direction:column;gap:7px';
    labBox.appendChild(bars);

    const foot = document.createElement('div');
    foot.style.cssText = 'margin-top:8px;font-size:12.5px;color:#9ff0c8;font-weight:700';
    foot.textContent = L.sumLabel;
    labBox.appendChild(foot);

    function renderAttn() {
      chips.innerHTML = '';
      CODEX_ATTN_TOKENS.forEach((key, idx) => {
        const act = key === labState.attnQuery;
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'btn small' + (act ? ' active' : '');
        b.textContent = L.tokens[idx];
        if (act) b.style.cssText = 'background:linear-gradient(180deg,#ffe08a,#ff9a3c);color:#2b1608;border-color:#fff2c0';
        b.addEventListener('click', () => {
          labState.attnQuery = key;
          renderAttn();
          earnBadge(3);
          audio?.ui?.();
        });
        chips.appendChild(b);
      });

      const weights = CODEX_ATTN_MATRIX[labState.attnQuery] || CODEX_ATTN_MATRIX.apple;
      bars.innerHTML = '';
      weights.forEach((w, idx) => {
        const pct = Math.round(w * 100);
        const row = document.createElement('div');
        row.style.cssText = 'display:grid;grid-template-columns:86px 1fr 44px;gap:8px;align-items:center;font-size:13.5px';
        const lbl = document.createElement('span');
        lbl.style.cssText = 'font-weight:700;color:#fff4dc;white-space:nowrap;overflow:hidden;text-overflow:ellipsis';
        lbl.textContent = L.tokens[idx];
        const track = document.createElement('div');
        track.style.cssText = 'height:12px;border-radius:999px;background:rgba(255,255,255,.08);overflow:hidden';
        const fill = document.createElement('div');
        fill.style.cssText = 'height:100%;border-radius:999px;width:' + pct + '%;background:' + (pct >= 30 ? 'linear-gradient(90deg,#ffd36a,#ff8a3c)' : 'linear-gradient(90deg,#7fe0cf,#5ea8d8)') + ';transition:width .25s ease';
        track.appendChild(fill);
        const num = document.createElement('span');
        num.style.cssText = 'text-align:right;font-weight:800;color:#ffe2a8;font-variant-numeric:tabular-nums';
        num.textContent = pct + '%';
        row.appendChild(lbl);
        row.appendChild(track);
        row.appendChild(num);
        bars.appendChild(row);
      });
    }

    renderAttn();
  }

  function buildStation4(labBox, st) {
    const L = st.lab;
    const ctrl = document.createElement('div');
    ctrl.style.cssText = 'display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:10px';
    const lbl = document.createElement('strong');
    lbl.style.cssText = 'font-size:14px;color:#ffe2a8;min-width:170px';
    const slider = document.createElement('input');
    slider.type = 'range';
    slider.min = '1';
    slider.max = '6';
    slider.step = '1';
    slider.value = String(labState.maskStep);
    slider.style.cssText = 'flex:1 1 160px;accent-color:#ffd36a';
    ctrl.appendChild(lbl);
    ctrl.appendChild(slider);
    labBox.appendChild(ctrl);

    const strip = document.createElement('div');
    strip.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fit,minmax(78px,1fr));gap:6px';
    labBox.appendChild(strip);

    function renderMask() {
      const step = labState.maskStep;
      lbl.textContent = L.sliderLabel(step);
      strip.innerHTML = '';
      L.tokens.forEach((tok, idx) => {
        const pos = idx + 1;
        const isPast = pos < step;
        const isCur = pos === step;
        const cell = document.createElement('div');
        cell.style.cssText =
          'padding:9px 5px;border-radius:11px;text-align:center;display:flex;flex-direction:column;gap:4px;' +
          'border:1px solid ' + (isCur ? '#ffd36a' : (isPast ? 'rgba(127,224,207,.5)' : 'rgba(168,146,255,.35)')) + ';' +
          'background:' + (isCur ? 'rgba(255,205,110,.22)' : (isPast ? 'rgba(127,224,207,.12)' : 'rgba(24,18,52,.82)')) + ';' +
          'opacity:' + (pos > step ? '0.68' : '1');
        const word = document.createElement('span');
        word.style.cssText = 'font-size:14px;font-weight:800;color:' + (pos > step ? '#9a90ba' : '#fff4dc');
        word.textContent = tok;
        const status = document.createElement('span');
        status.style.cssText = 'font-size:11px;font-weight:700;color:' + (isCur ? '#ffe2a8' : (isPast ? '#9ff0c8' : '#b7a6d9'));
        status.textContent = isCur ? L.curLabel : (isPast ? L.visLabel : L.maskLabel);
        cell.appendChild(word);
        cell.appendChild(status);
        strip.appendChild(cell);
      });
    }

    slider.addEventListener('input', () => {
      labState.maskStep = Number(slider.value);
      renderMask();
      earnBadge(4);
      audio?.ui?.();
    });
    renderMask();
  }

  function buildStation5(labBox, st) {
    const L = st.lab;
    const ctrl = document.createElement('div');
    ctrl.style.cssText = 'display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:10px';
    const dLbl = document.createElement('strong');
    dLbl.style.cssText = 'font-size:14px;color:#ffe2a8;min-width:130px';
    const slider = document.createElement('input');
    slider.type = 'range';
    slider.min = '1';
    slider.max = '12';
    slider.step = '1';
    slider.value = String(labState.ffnDepth);
    slider.style.cssText = 'flex:1 1 140px;accent-color:#ffd36a';
    const resBtn = document.createElement('button');
    resBtn.type = 'button';
    resBtn.className = 'btn small';
    ctrl.appendChild(dLbl);
    ctrl.appendChild(slider);
    ctrl.appendChild(resBtn);
    labBox.appendChild(ctrl);

    const meterWrap = document.createElement('div');
    meterWrap.style.cssText = 'padding:10px 12px;border-radius:12px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.1)';
    labBox.appendChild(meterWrap);

    function renderFfn() {
      const depth = labState.ffnDepth;
      const resOn = labState.ffnResOn;
      dLbl.textContent = L.depthLabel(depth);
      resBtn.textContent = resOn ? L.btnOn : L.btnOff;
      resBtn.classList.toggle('active', resOn);
      const vitality = resOn
        ? Math.max(88, Math.round(98 - depth * 0.7))
        : Math.max(4, Math.round(100 * Math.pow(0.76, depth)));

      meterWrap.innerHTML = '';
      const head = document.createElement('div');
      head.style.cssText = 'display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;font-size:13.5px;font-weight:700';
      const title = document.createElement('span');
      title.textContent = L.meterLabel;
      const val = document.createElement('span');
      val.style.color = vitality >= 60 ? '#9ff0c8' : '#ff9c84';
      val.textContent = vitality + '%';
      head.appendChild(title);
      head.appendChild(val);
      meterWrap.appendChild(head);

      const track = document.createElement('div');
      track.style.cssText = 'height:14px;border-radius:999px;background:rgba(255,255,255,.1);overflow:hidden;margin-bottom:8px';
      const fill = document.createElement('div');
      fill.style.cssText = 'height:100%;border-radius:999px;width:' + vitality + '%;background:' + (vitality >= 60 ? 'linear-gradient(90deg,#7fe0cf,#ffd36a)' : 'linear-gradient(90deg,#ff8a6a,#9a4a3a)') + ';transition:width .25s ease';
      track.appendChild(fill);
      meterWrap.appendChild(track);

      const preview = document.createElement('div');
      preview.style.cssText = 'font-size:15px;font-weight:800;color:#fff4dc;opacity:' + Math.max(0.28, vitality / 100).toFixed(2);
      preview.textContent = vitality >= 40 ? L.sharpWord : L.fadeWord;
      meterWrap.appendChild(preview);
    }

    slider.addEventListener('input', () => {
      labState.ffnDepth = Number(slider.value);
      renderFfn();
      earnBadge(5);
    });
    resBtn.addEventListener('click', () => {
      labState.ffnResOn = !labState.ffnResOn;
      renderFfn();
      earnBadge(5);
      audio?.ui?.();
    });
    renderFfn();
  }

  function buildStation6(labBox, st) {
    const L = st.lab;
    const sliders = document.createElement('div');
    sliders.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px;margin-bottom:10px';

    function makeRange(min, max, step, val) {
      const box = document.createElement('div');
      box.style.cssText = 'display:flex;flex-direction:column;gap:4px';
      const lbl = document.createElement('span');
      lbl.style.cssText = 'font-size:13px;font-weight:800;color:#ffe2a8';
      const inp = document.createElement('input');
      inp.type = 'range';
      inp.min = String(min);
      inp.max = String(max);
      inp.step = String(step);
      inp.value = String(val);
      inp.style.cssText = 'width:100%;accent-color:#ffd36a';
      box.appendChild(lbl);
      box.appendChild(inp);
      return { box, lbl, inp };
    }

    const tCtrl = makeRange(0.1, 2.0, 0.1, labState.tempVal);
    const pCtrl = makeRange(0.5, 1.0, 0.05, labState.topPVal);
    sliders.appendChild(tCtrl.box);
    sliders.appendChild(pCtrl.box);
    labBox.appendChild(sliders);

    const bars = document.createElement('div');
    bars.style.cssText = 'display:flex;flex-direction:column;gap:6px;margin-bottom:10px';
    labBox.appendChild(bars);

    const actionRow = document.createElement('div');
    actionRow.style.cssText = 'display:flex;align-items:center;gap:8px;flex-wrap:wrap';
    const sampleBtn = document.createElement('button');
    sampleBtn.type = 'button';
    sampleBtn.className = 'btn primary';
    sampleBtn.style.cssText = 'padding:6px 14px;font-size:13.5px';
    sampleBtn.textContent = L.sampleBtn;
    const histWrap = document.createElement('div');
    histWrap.style.cssText = 'display:flex;align-items:center;gap:5px;flex-wrap:wrap;font-size:12.5px;color:#d6d0ec';
    actionRow.appendChild(sampleBtn);
    actionRow.appendChild(histWrap);
    labBox.appendChild(actionRow);

    let lastNucleus = [];

    function renderTempLab() {
      const T = labState.tempVal;
      const topP = labState.topPVal;
      tCtrl.lbl.textContent = L.tempLabel(T.toFixed(1));
      pCtrl.lbl.textContent = L.topPLabel(topP.toFixed(2));

      const logitsObj = Object.fromEntries(CODEX_TEMP_CANDIDATES.map(c => [c.id, c.logit]));
      const probs = softmaxProbs(logitsObj, T);
      const pcts = softmaxPercents(probs);

      const sorted = CODEX_TEMP_CANDIDATES.map(c => ({ ...c, prob: probs[c.id], pct: pcts[c.id] }))
        .sort((a, b) => b.prob - a.prob);
      let cum = 0;
      const keptIds = new Set();
      lastNucleus = [];
      for (const item of sorted) {
        if (keptIds.size === 0 || cum < topP) {
          keptIds.add(item.id);
          lastNucleus.push(item);
        }
        cum += item.prob;
      }

      bars.innerHTML = '';
      sorted.forEach(item => {
        const kept = keptIds.has(item.id);
        const row = document.createElement('div');
        row.style.cssText = 'display:grid;grid-template-columns:72px 1fr 78px;gap:8px;align-items:center;font-size:13px;opacity:' + (kept ? '1' : '0.42');
        const name = document.createElement('span');
        name.style.cssText = 'font-weight:800;color:#fff4dc';
        name.textContent = L.candidates[item.id] || item.id;
        const track = document.createElement('div');
        track.style.cssText = 'height:12px;border-radius:999px;background:rgba(255,255,255,.08);overflow:hidden';
        const fill = document.createElement('div');
        fill.style.cssText = 'height:100%;border-radius:999px;width:' + item.pct + '%;background:' + item.color + ';transition:width .2s ease';
        track.appendChild(fill);
        const num = document.createElement('span');
        num.style.cssText = 'text-align:right;font-weight:700;color:' + (kept ? '#ffe2a8' : '#a8a0c0') + ';font-variant-numeric:tabular-nums';
        num.textContent = item.pct + '%' + (kept ? '' : (' · ' + L.cutOffTag));
        row.appendChild(name);
        row.appendChild(track);
        row.appendChild(num);
        bars.appendChild(row);
      });

      histWrap.innerHTML = '';
      const hl = document.createElement('span');
      hl.textContent = L.historyLabel;
      histWrap.appendChild(hl);
      if (!labState.samples.length) {
        const emp = document.createElement('span');
        emp.style.opacity = '0.78';
        emp.textContent = L.historyEmpty;
        histWrap.appendChild(emp);
      } else {
        labState.samples.forEach(id => {
          const pill = document.createElement('span');
          pill.style.cssText = 'padding:2px 8px;border-radius:999px;background:rgba(255,205,110,.18);border:1px solid rgba(255,214,150,.45);color:#fff2d0;font-weight:700';
          pill.textContent = L.candidates[id] || id;
          histWrap.appendChild(pill);
        });
      }
    }

    tCtrl.inp.addEventListener('input', () => {
      labState.tempVal = Number(tCtrl.inp.value);
      renderTempLab();
      earnBadge(6);
      audio?.dialTick?.(labState.tempVal);
    });
    pCtrl.inp.addEventListener('input', () => {
      labState.topPVal = Number(pCtrl.inp.value);
      renderTempLab();
      earnBadge(6);
      audio?.ui?.();
    });
    sampleBtn.addEventListener('click', () => {
      const total = lastNucleus.reduce((a, b) => a + b.prob, 0) || 1;
      let r = Math.random() * total;
      let picked = lastNucleus[0]?.id || 'earth';
      for (const item of lastNucleus) {
        r -= item.prob;
        if (r <= 0) { picked = item.id; break; }
      }
      labState.samples.push(picked);
      if (labState.samples.length > 8) labState.samples.shift();
      renderTempLab();
      earnBadge(6);
      audio?.chime?.();
    });
    renderTempLab();
  }

  function buildStation7(labBox, st) {
    const L = st.lab;
    const seqWrap = document.createElement('div');
    seqWrap.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;padding:10px;border-radius:12px;background:rgba(255,255,255,.06);border:1px solid rgba(255,214,150,.28);margin-bottom:10px;min-height:48px;align-items:center';
    labBox.appendChild(seqWrap);

    const previewLine = document.createElement('div');
    previewLine.style.cssText = 'font-size:13.5px;color:#9ff0c8;font-weight:700;margin-bottom:10px';
    labBox.appendChild(previewLine);

    const ctrl = document.createElement('div');
    ctrl.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap;align-items:center';
    const nextBtn = document.createElement('button');
    nextBtn.type = 'button';
    nextBtn.className = 'btn primary';
    nextBtn.style.cssText = 'padding:7px 15px;font-size:13.5px';
    const resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.className = 'btn small';
    resetBtn.textContent = L.resetBtn;
    const countSpan = document.createElement('span');
    countSpan.style.cssText = 'font-size:12.5px;color:#cfc7e2;margin-left:auto';
    ctrl.appendChild(nextBtn);
    ctrl.appendChild(resetBtn);
    ctrl.appendChild(countSpan);
    labBox.appendChild(ctrl);

    function renderRelay() {
      const steps = L.genSteps;
      const done = labState.relayCount >= steps.length;
      seqWrap.innerHTML = '';
      L.baseTokens.forEach(w => {
        const sp = document.createElement('span');
        sp.style.cssText = 'padding:5px 9px;border-radius:8px;background:rgba(255,243,214,.14);border:1px solid rgba(255,214,150,.32);font-size:14.5px;font-weight:700;color:#fff4dc';
        sp.textContent = w;
        seqWrap.appendChild(sp);
      });
      for (let i = 0; i < labState.relayCount && i < steps.length; i++) {
        const isLatest = i === labState.relayCount - 1;
        const sp = document.createElement('span');
        sp.style.cssText = 'padding:5px 9px;border-radius:8px;font-size:14.5px;font-weight:800;' +
          (isLatest
            ? 'background:linear-gradient(180deg,#ffe08a,#ff9a3c);color:#2b1608;box-shadow:0 0 14px rgba(255,190,80,.6)'
            : 'background:rgba(127,224,207,.16);border:1px solid rgba(127,224,207,.45);color:#d8fff5');
        sp.textContent = steps[i].word;
        seqWrap.appendChild(sp);
      }
      if (!done) {
        const q = document.createElement('span');
        q.style.cssText = 'padding:5px 10px;border-radius:8px;border:1px dashed rgba(255,214,150,.65);color:#ffe2a8;font-size:14px;font-weight:700';
        q.textContent = '?';
        seqWrap.appendChild(q);
        const upcoming = steps[labState.relayCount];
        previewLine.textContent = L.nextPreview(upcoming.word, upcoming.prob);
      } else {
        previewLine.textContent = L.doneBtn;
      }
      nextBtn.textContent = done ? L.doneBtn : L.stepBtn;
      nextBtn.disabled = done;
      countSpan.textContent = L.stepCount(labState.relayCount, steps.length);
    }

    nextBtn.addEventListener('click', () => {
      if (labState.relayCount < L.genSteps.length) {
        labState.relayCount += 1;
        renderRelay();
        earnBadge(7);
        audio?.munch?.(labState.relayCount);
      }
    });
    resetBtn.addEventListener('click', () => {
      labState.relayCount = 0;
      renderRelay();
      audio?.ui?.();
    });
    renderRelay();
  }

  function renderStage() {
    if (!els.codexStage) return;
    const p = getPack(getLang());
    const C = p.codex;
    const st = C.stations[activeStation] || C.stations[0];
    const pro = getProMode();
    const mastered = progress.badges.includes(activeStation);

    els.codexStage.innerHTML = '';

    const head = document.createElement('div');
    head.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:8px';
    const h3 = document.createElement('h3');
    h3.style.cssText = 'margin:0;font-size:20px;font-weight:900;color:#fff5dd';
    h3.textContent = st.title;
    const tag = document.createElement('span');
    tag.style.cssText = 'padding:3px 10px;border-radius:999px;font-size:12px;font-weight:800;' +
      (mastered
        ? 'background:rgba(127,224,207,.18);border:1px solid rgba(127,224,207,.55);color:#9ff0c8'
        : 'background:rgba(255,205,110,.14);border:1px solid rgba(255,214,150,.4);color:#ffe2a8');
    tag.textContent = mastered ? ('✓ ' + C.masteredTag) : st.proTerm;
    head.appendChild(h3);
    head.appendChild(tag);
    els.codexStage.appendChild(head);

    const meta = document.createElement('div');
    meta.className = 'cx-metaphor';
    meta.style.cssText = 'padding:9px 12px;border-radius:12px;background:rgba(255,205,110,.09);border:1px solid rgba(255,205,110,.26);font-size:14px;line-height:1.55;color:#f7efdd;margin-bottom:8px';
    meta.innerHTML = '<strong style="color:#ffd98c">' + C.metaphorLabel + ': </strong>';
    meta.appendChild(document.createTextNode(st.kidMetaphor));
    els.codexStage.appendChild(meta);

    if (st.mechanism) {
      const mech = document.createElement('div');
      mech.className = 'cx-mechanism';
      mech.style.cssText = 'padding:8px 12px;border-radius:11px;background:rgba(143,180,255,.09);border:1px solid rgba(143,180,255,.28);font-size:13.5px;line-height:1.5;color:#e9eefc;margin-bottom:10px';
      const mechLabel = C.mechanismLabel || (getLang() === 'en' ? 'Mechanism over Magic' : '底层机制');
      mech.innerHTML = '<strong style="color:#a9c6ff">' + mechLabel + ': </strong>';
      mech.appendChild(document.createTextNode(st.mechanism));
      els.codexStage.appendChild(mech);
    }

    const labHeading = document.createElement('div');
    labHeading.style.cssText = 'font-size:12.5px;font-weight:800;letter-spacing:.08em;color:#ffcf8a;margin-bottom:6px';
    labHeading.textContent = C.labLabel;
    els.codexStage.appendChild(labHeading);

    const labBox = document.createElement('div');
    labBox.className = 'cx-lab';
    labBox.style.cssText = 'padding:12px;border-radius:14px;background:rgba(255,255,255,.045);border:1px solid rgba(255,214,150,.22);margin-bottom:10px';
    els.codexStage.appendChild(labBox);

    const builders = [
      buildStation0, buildStation1, buildStation2, buildStation3,
      buildStation4, buildStation5, buildStation6, buildStation7,
    ];
    builders[activeStation](labBox, st);

    const take = document.createElement('div');
    take.className = 'cx-takeaway';
    take.style.cssText = 'padding:8px 12px;border-radius:12px;background:rgba(127,224,207,.1);border:1px solid rgba(127,224,207,.34);font-size:13.5px;line-height:1.5;color:#d8fff5;margin-bottom:8px';
    take.innerHTML = '<strong style="color:#9ff0c8">' + C.takeawayLabel + ': </strong>';
    take.appendChild(document.createTextNode(st.takeaway));
    els.codexStage.appendChild(take);

    if (pro) {
      const form = document.createElement('div');
      form.className = 'cx-formula';
      form.style.cssText = 'padding:7px 11px;border-radius:10px;background:rgba(12,10,30,.72);border:1px solid rgba(168,146,255,.3);font-size:12.5px;color:#d6cdf4;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;overflow-x:auto';
      form.textContent = '[' + st.proTerm + '] ' + st.proFormula;
      els.codexStage.appendChild(form);
    } else {
      const fold = document.createElement('details');
      fold.className = 'cx-formula-fold';
      fold.style.cssText = 'border-radius:10px;background:rgba(12,10,30,.58);border:1px solid rgba(168,146,255,.24);padding:6px 11px';
      const sum = document.createElement('summary');
      sum.style.cssText = 'cursor:pointer;font-size:12px;font-weight:700;color:#cfc4f4;user-select:none';
      const foldTitle = C.formulaToggleLabel
        ? C.formulaToggleLabel(st.proTerm)
        : (C.formulaLabel + ' · ' + st.proTerm);
      sum.textContent = foldTitle;
      const form = document.createElement('div');
      form.className = 'cx-formula';
      form.style.cssText = 'margin-top:6px;padding-top:6px;border-top:1px solid rgba(168,146,255,.18);font-size:12.5px;color:#d6cdf4;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;overflow-x:auto';
      form.textContent = st.proFormula;
      fold.appendChild(sum);
      fold.appendChild(form);
      els.codexStage.appendChild(fold);
    }
  }

  function selectStation(idx) {
    activeStation = Math.max(0, Math.min(7, Math.floor(Number(idx) || 0)));
    renderHeaderAndTabs();
    renderStage();
  }

  function openCodex(stationIdx = null) {
    if (stationIdx !== null && stationIdx !== undefined) {
      activeStation = Math.max(0, Math.min(7, Math.floor(Number(stationIdx) || 0)));
    }
    open = true;
    renderHeaderAndTabs();
    renderStage();
    if (els.codexModal) els.codexModal.classList.remove('hidden');
    onOpenChange?.(true);
    audio?.ui?.();
  }

  function closeCodex() {
    if (!open) return;
    open = false;
    if (els.codexModal) els.codexModal.classList.add('hidden');
    onOpenChange?.(false);
    audio?.ui?.();
  }

  function refreshLanguage() {
    labState.tokText = null;
    if (open) {
      renderHeaderAndTabs();
      renderStage();
    }
  }

  if (els.codexClose) {
    els.codexClose.addEventListener('click', (e) => {
      e.currentTarget.blur();
      closeCodex();
    });
  }
  if (els.codexModal) {
    els.codexModal.addEventListener('click', (e) => {
      if (e.target === els.codexModal) closeCodex();
    });
  }

  return {
    open: openCodex,
    close: closeCodex,
    isOpen: () => open,
    selectStation,
    refreshLanguage,
    earnBadge,
    markChapterDone,
    getBadges: () => [...progress.badges],
    getCompletedChapters: () => [...progress.completedChapters],
    isChapterDone: (id) => progress.completedChapters.includes(id),
    getProgress: getProgressSnapshot,
  };
}
