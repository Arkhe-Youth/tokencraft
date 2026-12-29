// 随船实验笔记、线索诊断反馈与第 1 岛切词卡片控制。

import { SLOT_IDS } from './data.js';
import { getPack, getChapterPack, tokenChar } from './i18n.js';

// 根据当前点亮的词块返回直观反馈，保留原有诊断码供界面和校验使用。
export function diagnoseBurntBowl(chapter, layer, eatenIds, wrongId, lang = 'zh-CN') {
  const p = getPack(lang);
  const D = p.diagnostics;
  const chIdx = chapter ? chapter.index : 0;
  const ch = tokenChar(lang, wrongId, chIdx);

  if (chapter && Array.isArray(chapter.fruitTrapIds) && chapter.fruitTrapIds.includes(wrongId)) {
    return { code: 'burnt_fruit_trap', text: D.burnt_fruit_trap(ch) };
  }
  if (chapter && Array.isArray(chapter.fillerIds) && chapter.fillerIds.includes(wrongId)) {
    return { code: 'burnt_filler', text: D.burnt_filler(ch) };
  }
  if (chapter && Array.isArray(chapter.recommendedSlots) && chapter.recommendedSlots.includes(wrongId)) {
    return { code: 'burnt_wrong', text: D.burnt_wrong(ch) };
  }
  const list = Array.isArray(eatenIds) ? eatenIds : [...(eatenIds || [])];
  const hadValidBefore = list.some(id => id !== wrongId && (
    (chapter && Array.isArray(chapter.recommendedSlots) && chapter.recommendedSlots.includes(id))
    || (layer && layer.weights && (layer.weights[id] || 0) > 0)
  ));
  if (hadValidBefore) {
    return { code: 'burnt_overfill', text: D.burnt_overfill(ch) };
  }
  return { code: 'burnt_wrong', text: D.burnt_wrong(ch) };
}

export function createPedagogy({ els, getLang, getProMode, getTier, onTierChange, onOpenCodex, onTokenizeDone, audio }) {
  let lastTier = getTier?.();
  const seenLessons = new Set();
  let activeLessonIdx = -1;
  let lessonTimer = 0;
  let tokenizeOpen = false;
  let tokenizeChapter = null;
  let customPieces = null;
  let customRawText = '';

  function lessonTitle(item, pro) {
    const term = pro ? item.proTerm : item.termHint;
    return term && term.toLowerCase() !== item.title.toLowerCase()
      ? item.title + ' · ' + term
      : item.title;
  }

  function renderNotes(container) {
    const lang = getLang();
    const pro = getTier?.() === 't3';
    const notes = document.createElement('details');
    notes.className = 'tc-dl-drawer';
    notes.open = pro;
    notes.style.marginBottom = '10px';
    const summary = document.createElement('summary');
    summary.textContent = lang === 'en' ? 'Shipboard field notes' : '随船实验笔记';
    const list = document.createElement('ol');
    list.style.cssText = 'margin:0;padding-left:1.6em;line-height:1.55;overflow-wrap:anywhere';
    for (const item of getPack(lang).lessons) {
      const entry = document.createElement('li');
      const title = document.createElement('strong');
      title.textContent = lessonTitle(item, pro);
      const body = document.createElement('div');
      body.textContent = pro && item.proBody ? item.proBody : item.body;
      entry.append(title, body);
      list.appendChild(entry);
    }
    notes.append(summary, list);
    container.appendChild(notes);
  }

  function renderLesson() {
    if (activeLessonIdx < 0 || !els.lessonToast) return;
    const lang = getLang();
    const p = getPack(lang);
    const item = p.lessons[activeLessonIdx];
    if (!item) return;
    const pro = Boolean(getProMode?.() || getTier?.() === 't3');
    els.lessonTag.textContent = p.lessonToast.tag(item.station + 1);
    els.lessonTitle.textContent = lessonTitle(item, pro);
    els.lessonBody.textContent = (pro && item.proBody) ? item.proBody : item.body;
    els.lessonOpenCodex.textContent = p.lessonToast.openCodex;
    els.lessonDismiss.textContent = p.lessonToast.dismiss;
  }

  function openLesson(stationIdx, opts = {}) {
    const idx = Math.max(0, Math.min(7, Math.floor(Number(stationIdx) || 0)));
    if (!opts.force && seenLessons.has(idx)) return false;
    seenLessons.add(idx);
    activeLessonIdx = idx;
    const compact = window.innerWidth <= 768 || window.innerHeight <= 500;
    lessonTimer = opts.duration || (compact ? 3.8 : 5.2);
    renderLesson();
    if (els.lessonToast) els.lessonToast.classList.remove('hidden');
    return true;
  }

  function hideLesson() {
    activeLessonIdx = -1;
    lessonTimer = 0;
    if (els.lessonToast) els.lessonToast.classList.add('hidden');
  }

  function renderTokenizeCard() {
    if (!tokenizeOpen || !tokenizeChapter || !els.tokenizeCard) return;
    const lang = getLang();
    const p = getPack(lang);
    const cp = getChapterPack(lang, tokenizeChapter.index);
    const pro = Boolean(getProMode?.() || getTier?.() === 't3');
    const T = p.tokenizeCard;
    if (els.tokenizeKicker) els.tokenizeKicker.textContent = T.kicker;
    if (els.tokenizeTitle) els.tokenizeTitle.textContent = T.title;
    const rawStr = customRawText || cp.rawSentence;
    if (els.tokenizeRaw) els.tokenizeRaw.textContent = (lang === 'en' ? '"' : '「') + rawStr + (lang === 'en' ? '"' : '」');
    if (els.tokenizeDesc) els.tokenizeDesc.textContent = (pro && T.proDesc) ? T.proDesc : T.desc;
    if (els.tokenizeGoBtn) els.tokenizeGoBtn.textContent = T.goBtn;
    if (els.tokenizeChips) {
      els.tokenizeChips.innerHTML = '';
      const list = Array.isArray(customPieces) && customPieces.length
        ? customPieces
        : SLOT_IDS.map((slotId, i) => ({
            num: i + 1,
            text: (cp.tokens[slotId] && cp.tokens[slotId].char) || slotId,
            id: tokenizeChapter.tokenIds && tokenizeChapter.tokenIds[slotId],
          }));
      list.forEach((item, i) => {
        const chip = document.createElement('span');
        chip.className = 'tok-chip';
        chip.style.animationDelay = (i * 75) + 'ms';
        const num = document.createElement('span');
        num.className = 'tok-num';
        num.textContent = '#' + (item.num || (i + 1));
        const txt = document.createElement('span');
        txt.className = 'tok-txt';
        txt.textContent = item.text || item.char || '';
        chip.appendChild(num);
        chip.appendChild(txt);
        if (item.id) {
          const idSpan = document.createElement('span');
          idSpan.className = 'tok-id';
          idSpan.textContent = pro ? ('ID ' + item.id) : item.id;
          chip.appendChild(idSpan);
        }
        els.tokenizeChips.appendChild(chip);
      });
    }
  }

  function openTokenizeCard(chapter, opts = {}) {
    if (!els.tokenizeCard || !chapter) return;
    tokenizeChapter = chapter;
    customPieces = opts.pieces || null;
    customRawText = opts.rawText || '';
    tokenizeOpen = true;
    renderTokenizeCard();
    els.tokenizeCard.classList.remove('hidden');
  }

  function dismissTokenize(silent = false) {
    if (!tokenizeOpen) return false;
    tokenizeOpen = false;
    tokenizeChapter = null;
    customPieces = null;
    customRawText = '';
    if (els.tokenizeCard) els.tokenizeCard.classList.add('hidden');
    if (!silent) {
      if (typeof audio?.steamWhistle === 'function') audio.steamWhistle();
      else audio?.chime?.();
      onTokenizeDone?.();
    }
    return true;
  }

  function update(dt) {
    if (activeLessonIdx >= 0 && lessonTimer > 0) {
      lessonTimer -= dt;
      if (lessonTimer <= 0) hideLesson();
    }
  }

  function refreshLanguage() {
    // 切换语言或学习档位时统一刷新文字，保留已读导学进度。
    const tier = getTier?.();
    if (tier !== lastTier) {
      lastTier = tier;
      onTierChange?.();
    }
    if (activeLessonIdx >= 0) renderLesson();
    if (tokenizeOpen) renderTokenizeCard();
  }

  if (els.lessonDismiss) {
    els.lessonDismiss.addEventListener('click', (e) => {
      e.currentTarget.blur();
      audio?.ui?.();
      hideLesson();
    });
  }
  if (els.lessonOpenCodex) {
    els.lessonOpenCodex.addEventListener('click', (e) => {
      e.currentTarget.blur();
      const targetStation = activeLessonIdx >= 0 ? activeLessonIdx : 0;
      hideLesson();
      onOpenCodex?.(targetStation);
    });
  }
  if (els.tokenizeGoBtn) {
    els.tokenizeGoBtn.addEventListener('click', (e) => {
      e.currentTarget.blur();
      dismissTokenize(false);
    });
  }

  return {
    renderNotes,
    openLesson,
    hideLesson,
    openTokenizeCard,
    dismissTokenize,
    isTokenizeOpen: () => tokenizeOpen,
    isLessonVisible: () => activeLessonIdx >= 0,
    update,
    refreshLanguage,
    diagnoseBurntBowl,
  };
}
