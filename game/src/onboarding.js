// 3 页插画故事新手引导（纯离线 DOM + 手绘风格内联 SVG，支持双语、键盘左右/回车/ESC 与触屏滑动）

import { getPack } from './i18n.js';

const SEEN_STORAGE_KEY = 'spark_hearth_v3_onboard_seen';
let memorySeen = false;

export function hasSeenOnboarding() {
  if (memorySeen) return true;
  try {
    return window.localStorage.getItem(SEEN_STORAGE_KEY) === '1';
  } catch (_) {
    return memorySeen;
  }
}

export function markOnboardingSeen() {
  memorySeen = true;
  try {
    window.localStorage.setItem(SEEN_STORAGE_KEY, '1');
  } catch (_) {}
}

function escapeXml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildSlide1Svg(art) {
  const t0 = escapeXml(art.t0);
  const t1 = escapeXml(art.t1);
  const t2 = escapeXml(art.t2);
  const qm = escapeXml(art.qm);
  const castleLbl = escapeXml(art.castleLbl);
  const winWord = escapeXml(art.winWord);
  const winPct = escapeXml(art.winPct);
  const alt1 = escapeXml(art.alt1);
  const alt2 = escapeXml(art.alt2);
  const flowLbl = escapeXml(art.flowLbl);
  return (
    '<svg class="ob-svg ob-svg-hero" viewBox="0 0 560 156" role="img" aria-label="' + castleLbl + '">' +
      '<defs>' +
        '<linearGradient id="obSky1" x1="0" y1="0" x2="0" y2="1">' +
          '<stop offset="0%" stop-color="#246bc2"/>' +
          '<stop offset="62%" stop-color="#68b6ec"/>' +
          '<stop offset="100%" stop-color="#ffecc4"/>' +
        '</linearGradient>' +
        '<linearGradient id="obGold1" x1="0" y1="0" x2="1" y2="1">' +
          '<stop offset="0%" stop-color="#fff4b8"/>' +
          '<stop offset="100%" stop-color="#ff9d3b"/>' +
        '</linearGradient>' +
        '<radialGradient id="obGlow1" cx="50%" cy="50%" r="50%">' +
          '<stop offset="0%" stop-color="#ffe58c" stop-opacity="0.72"/>' +
          '<stop offset="100%" stop-color="#ffe58c" stop-opacity="0"/>' +
        '</radialGradient>' +
      '</defs>' +
      '<rect x="2" y="2" width="556" height="152" rx="18" fill="url(#obSky1)" stroke="rgba(255,228,170,0.65)" stroke-width="2"/>' +
      '<ellipse cx="96" cy="144" rx="130" ry="26" fill="#77bc65" opacity="0.92"/>' +
      '<ellipse cx="288" cy="148" rx="190" ry="24" fill="#5da657" opacity="0.95"/>' +
      '<ellipse cx="476" cy="144" rx="126" ry="24" fill="#82c472" opacity="0.9"/>' +
      '<g fill="#fff8e8" opacity="0.88">' +
        '<circle cx="72" cy="34" r="14"/><circle cx="88" cy="30" r="18"/><circle cx="106" cy="35" r="13"/>' +
        '<circle cx="432" cy="28" r="12"/><circle cx="448" cy="24" r="16"/><circle cx="464" cy="29" r="11"/>' +
      '</g>' +
      '<g transform="translate(18,46)">' +
        '<rect x="0" y="0" width="46" height="28" rx="8" fill="#fff6df" stroke="#8c5b32" stroke-width="1.8"/>' +
        '<text x="23" y="19" text-anchor="middle" font-size="13" font-weight="800" fill="#3a2314">' + t0 + '</text>' +
        '<rect x="52" y="0" width="44" height="28" rx="8" fill="#fff6df" stroke="#8c5b32" stroke-width="1.8"/>' +
        '<text x="74" y="19" text-anchor="middle" font-size="13" font-weight="800" fill="#3a2314">' + t1 + '</text>' +
        '<rect x="102" y="0" width="54" height="28" rx="8" fill="#fff6df" stroke="#8c5b32" stroke-width="1.8"/>' +
        '<text x="129" y="19" text-anchor="middle" font-size="12.5" font-weight="800" fill="#3a2314">' + t2 + '</text>' +
        '<rect x="44" y="38" width="68" height="28" rx="9" fill="rgba(255,232,165,0.28)" stroke="#fff0b0" stroke-width="2" stroke-dasharray="4 3"/>' +
        '<text x="78" y="57" text-anchor="middle" font-size="14" font-weight="900" fill="#3a2314">' + qm + '</text>' +
      '</g>' +
      '<path d="M180 78 C202 74, 212 74, 226 78" fill="none" stroke="#fff3be" stroke-width="3.2" stroke-linecap="round" stroke-dasharray="5 4"/>' +
      '<polygon points="224,72 236,78 224,84" fill="#fff3be"/>' +
      '<text x="204" y="64" text-anchor="middle" font-size="10.5" font-weight="800" fill="#2b2016">' + flowLbl + '</text>' +
      '<g transform="translate(242,26)">' +
        '<circle cx="48" cy="58" r="46" fill="url(#obGlow1)"/>' +
        '<circle cx="74" cy="14" r="6" fill="#fff9ea" opacity="0.88"/>' +
        '<circle cx="82" cy="7" r="8" fill="#fff9ea" opacity="0.72"/>' +
        '<rect x="64" y="18" width="11" height="24" rx="2" fill="#7c5642" stroke="#342318" stroke-width="1.6"/>' +
        '<rect x="20" y="42" width="56" height="48" rx="8" fill="#f7ebd2" stroke="#342318" stroke-width="2"/>' +
        '<line x1="20" y1="64" x2="76" y2="64" stroke="#855a36" stroke-width="2"/>' +
        '<polygon points="14,44 48,14 82,44" fill="#c95b3c" stroke="#342318" stroke-width="2" stroke-linejoin="round"/>' +
        '<path d="M36 90 L36 72 A12 12 0 0 1 60 72 L60 90 Z" fill="url(#obGold1)" stroke="#5b3416" stroke-width="1.8"/>' +
        '<path d="M48 70 C53 76, 53 84, 48 87 C43 84, 43 76, 48 70 Z" fill="#fff9d6"/>' +
        '<circle cx="17" cy="72" r="9" fill="#d99a4a" stroke="#342318" stroke-width="1.8"/>' +
        '<circle cx="17" cy="72" r="3.2" fill="#4f331c"/>' +
        '<line x1="32" y1="90" x2="26" y2="108" stroke="#4f3b2e" stroke-width="4" stroke-linecap="round"/>' +
        '<line x1="64" y1="90" x2="70" y2="108" stroke="#4f3b2e" stroke-width="4" stroke-linecap="round"/>' +
        '<rect x="10" y="104" width="76" height="19" rx="9.5" fill="rgba(34,26,56,0.82)" stroke="#ffd788" stroke-width="1.2"/>' +
        '<text x="48" y="117" text-anchor="middle" font-size="10.5" font-weight="800" fill="#fff3d0">' + castleLbl + '</text>' +
      '</g>' +
      '<path d="M332 76 C354 72, 366 64, 382 58" fill="none" stroke="#fff3be" stroke-width="3.2" stroke-linecap="round"/>' +
      '<polygon points="379,52 392,55 382,64" fill="#fff3be"/>' +
      '<g transform="translate(396,24)">' +
        '<rect x="0" y="6" width="144" height="44" rx="22" fill="url(#obGold1)" stroke="#fff7d2" stroke-width="2.2"/>' +
        '<circle cx="24" cy="28" r="11" fill="#fff7d0" opacity="0.92"/>' +
        '<path d="M24 18 L27 25 L34 28 L27 31 L24 38 L21 31 L14 28 L21 25 Z" fill="#ff8a2a"/>' +
        '<text x="44" y="33" font-size="16" font-weight="900" fill="#321908">' + winWord + '</text>' +
        '<text x="132" y="33" text-anchor="end" font-size="15" font-weight="900" fill="#6b2f08">' + winPct + '</text>' +
        '<rect x="10" y="60" width="124" height="24" rx="12" fill="rgba(26,24,52,0.74)" stroke="rgba(255,220,160,0.45)" stroke-width="1.2"/>' +
        '<text x="72" y="76" text-anchor="middle" font-size="11.5" font-weight="700" fill="#efe2c4">' + alt1 + '</text>' +
        '<rect x="18" y="90" width="108" height="22" rx="11" fill="rgba(26,24,52,0.58)" stroke="rgba(255,220,160,0.3)" stroke-width="1"/>' +
        '<text x="72" y="105" text-anchor="middle" font-size="11" font-weight="700" fill="#d5cbe8">' + alt2 + '</text>' +
      '</g>' +
    '</svg>'
  );
}

function buildPartIconSvg(kind) {
  const baseAttr = 'class="ob-mini-svg" viewBox="0 0 44 44" aria-hidden="true"';
  if (kind === 'tokens') {
    return (
      '<svg ' + baseAttr + '>' +
        '<rect x="4" y="18" width="16" height="19" rx="3" fill="#fff2d4" stroke="#472d1b" stroke-width="1.8"/>' +
        '<polygon points="2,19 12,9 22,19" fill="#c95b3c" stroke="#472d1b" stroke-width="1.8" stroke-linejoin="round"/>' +
        '<circle cx="7" cy="11" r="5.5" fill="#6a3e19" stroke="#ffd885" stroke-width="1.3"/>' +
        '<text x="7" y="14" text-anchor="middle" font-size="7.5" font-weight="900" fill="#fff2c8">1</text>' +
        '<rect x="24" y="15" width="16" height="22" rx="3" fill="#f7e3bd" stroke="#472d1b" stroke-width="1.8"/>' +
        '<polygon points="22,16 32,6 42,16" fill="#4e89a6" stroke="#472d1b" stroke-width="1.8" stroke-linejoin="round"/>' +
        '<circle cx="27" cy="9" r="5.5" fill="#6a3e19" stroke="#ffd885" stroke-width="1.3"/>' +
        '<text x="27" y="12" text-anchor="middle" font-size="7.5" font-weight="900" fill="#fff2c8">2</text>' +
      '</svg>'
    );
  }
  if (kind === 'attention') {
    return (
      '<svg ' + baseAttr + '>' +
        '<path d="M10 35 Q22 25 34 35" fill="none" stroke="#ffd878" stroke-width="2.2" stroke-dasharray="3 2"/>' +
        '<path d="M22 6 C28 14, 29 22, 22 28 C15 22, 16 14, 22 6 Z" fill="#ff9d3b" stroke="#5a2e10" stroke-width="1.5"/>' +
        '<path d="M22 13 C25 18, 25 22, 22 25 C19 22, 19 18, 22 13 Z" fill="#fff4bd"/>' +
        '<path d="M11 15 C14 19, 14 24, 11 27 C8 24, 8 19, 11 15 Z" fill="#ffcf6a"/>' +
        '<path d="M33 15 C36 19, 36 24, 33 27 C30 24, 30 19, 33 15 Z" fill="#ffcf6a"/>' +
        '<rect x="13" y="30" width="18" height="9" rx="4" fill="#fff2d4" stroke="#5a361b" stroke-width="1.5"/>' +
      '</svg>'
    );
  }
  if (kind === 'boiler') {
    return (
      '<svg ' + baseAttr + '>' +
        '<rect x="31" y="5" width="6" height="33" rx="3" fill="#7fe0cf" stroke="#1f5850" stroke-width="1.5"/>' +
        '<text x="34" y="24" text-anchor="middle" font-size="8" font-weight="900" fill="#0f342e">+</text>' +
        '<ellipse cx="17" cy="28" rx="12" ry="10" fill="#c9743b" stroke="#472714" stroke-width="1.8"/>' +
        '<rect x="9" y="15" width="16" height="6" rx="3" fill="#e59c56" stroke="#472714" stroke-width="1.6"/>' +
        '<circle cx="14" cy="10" r="3.2" fill="#ffe694"/>' +
        '<circle cx="21" cy="8" r="2.4" fill="#fff4c4"/>' +
      '</svg>'
    );
  }
  return (
    '<svg ' + baseAttr + '>' +
      '<circle cx="17" cy="22" r="11" fill="none" stroke="#ffd878" stroke-width="3.6"/>' +
      '<circle cx="17" cy="22" r="6" fill="none" stroke="#fff4c2" stroke-width="1.4" stroke-dasharray="3 2"/>' +
      '<circle cx="33" cy="25" r="8.5" fill="#29244f" stroke="#ffd878" stroke-width="1.6"/>' +
      '<path d="M27 28 A7 7 0 0 1 39 28" fill="none" stroke="#ff7a42" stroke-width="2.2"/>' +
      '<line x1="33" y1="25" x2="38" y2="20" stroke="#fff3c2" stroke-width="2" stroke-linecap="round"/>' +
      '<circle cx="33" cy="25" r="2" fill="#ffd878"/>' +
    '</svg>'
  );
}

function buildStepSvg(stepIndex) {
  const stepAttr = 'class="ob-step-svg" viewBox="0 0 112 58" aria-hidden="true"';
  if (stepIndex === 0) {
    return (
      '<svg ' + stepAttr + '>' +
        '<rect x="1" y="1" width="110" height="56" rx="12" fill="rgba(50,122,196,0.34)" stroke="rgba(255,224,158,0.4)"/>' +
        '<path d="M14 44 Q42 46 66 36" fill="none" stroke="#ffe184" stroke-width="3" stroke-dasharray="4 4" stroke-linecap="round"/>' +
        '<circle cx="14" cy="44" r="5" fill="#ffcf6a" stroke="#472a14" stroke-width="1.5"/>' +
        '<rect x="68" y="25" width="24" height="22" rx="4" fill="#fff2d4" stroke="#472d1b" stroke-width="1.8"/>' +
        '<polygon points="64,26 80,14 96,26" fill="#c95b3c" stroke="#472d1b" stroke-width="1.8" stroke-linejoin="round"/>' +
        '<path d="M80 4 C84 9, 84 13, 80 15 C76 13, 76 9, 80 4 Z" fill="#ff9e3b"/>' +
        '<path d="M71 8 C74 11, 74 14, 71 16 C68 14, 68 11, 71 8 Z" fill="#ffd978"/>' +
        '<path d="M89 8 C92 11, 92 14, 89 16 C86 14, 86 11, 89 8 Z" fill="#ffd978"/>' +
      '</svg>'
    );
  }
  if (stepIndex === 1) {
    return (
      '<svg ' + stepAttr + '>' +
        '<rect x="1" y="1" width="110" height="56" rx="12" fill="rgba(70,118,144,0.34)" stroke="rgba(255,224,158,0.4)"/>' +
        '<ellipse cx="34" cy="37" rx="15" ry="11" fill="#c9743b" stroke="#472714" stroke-width="1.8"/>' +
        '<rect x="24" y="23" width="20" height="6" rx="3" fill="#e59c56" stroke="#472714" stroke-width="1.5"/>' +
        '<path d="M48 26 Q62 12 74 22" fill="none" stroke="#ffe184" stroke-width="2.4" stroke-dasharray="3 3"/>' +
        '<rect x="70" y="34" width="24" height="14" rx="3" fill="#f7e5c2" stroke="#472d1b" stroke-width="1.6"/>' +
        '<rect x="72" y="21" width="20" height="13" rx="3" fill="#ffe29c" stroke="#472d1b" stroke-width="1.6"/>' +
        '<path d="M97 12 L99 17 L104 19 L99 21 L97 26 L95 21 L90 19 L95 17 Z" fill="#fff2a6" stroke="#c2741a" stroke-width="1"/>' +
      '</svg>'
    );
  }
  return (
    '<svg ' + stepAttr + '>' +
      '<rect x="1" y="1" width="110" height="56" rx="12" fill="rgba(34,62,130,0.42)" stroke="rgba(255,224,158,0.4)"/>' +
      '<circle cx="24" cy="48" r="10" fill="#fff6e2" opacity="0.72"/>' +
      '<circle cx="40" cy="49" r="12" fill="#fff6e2" opacity="0.65"/>' +
      '<circle cx="88" cy="48" r="11" fill="#fff6e2" opacity="0.68"/>' +
      '<polygon points="14,27 29,21 29,33" fill="#fff2d2" stroke="#472d1b" stroke-width="1.4"/>' +
      '<polygon points="44,27 29,21 29,33" fill="#fff2d2" stroke="#472d1b" stroke-width="1.4"/>' +
      '<rect x="24" y="22" width="10" height="13" rx="2" fill="#ffba5a" stroke="#472d1b" stroke-width="1.5"/>' +
      '<path d="M46 28 L64 25" stroke="#fff0b0" stroke-width="2.2" stroke-dasharray="3 3"/>' +
      '<circle cx="82" cy="24" r="14" fill="none" stroke="#ffd878" stroke-width="4"/>' +
      '<text x="82" y="28" text-anchor="middle" font-size="9.5" font-weight="900" fill="#fff5cc">62%</text>' +
    '</svg>'
  );
}

export function createOnboarding({ els, getLang, isTouchMode, onOpenChange, onComplete, audio }) {
  let open = false;
  let slide = 0;
  let openSource = 'manual'; // firstStart | intro | help | manual
  let touchStartX = 0;
  let touchStartY = 0;
  let touchTracking = false;

  const SLIDE_COUNT = 3;

  function render() {
    if (!els.onboardModal || !els.obStage) return;
    const p = getPack(getLang());
    const OB = p.onboarding;
    const touch = !!isTouchMode?.();

    if (els.obKicker) els.obKicker.textContent = OB.kicker(slide + 1, SLIDE_COUNT);
    if (els.obSkipBtn) els.obSkipBtn.textContent = OB.skipBtn;
    if (els.obPrevBtn) {
      els.obPrevBtn.textContent = OB.prevBtn;
      els.obPrevBtn.disabled = slide <= 0;
      els.obPrevBtn.style.visibility = slide <= 0 ? 'hidden' : 'visible';
    }
    if (els.obNextBtn) {
      els.obNextBtn.textContent = slide >= SLIDE_COUNT - 1 ? OB.startBtn : OB.nextBtn;
    }

    if (els.obDots) {
      els.obDots.innerHTML = '';
      for (let i = 0; i < SLIDE_COUNT; i++) {
        const dot = document.createElement('button');
        dot.type = 'button';
        dot.className = 'ob-dot' + (i === slide ? ' active' : '');
        dot.setAttribute('aria-label', OB.dotAria(i + 1));
        dot.setAttribute('aria-current', i === slide ? 'step' : 'false');
        dot.addEventListener('click', () => {
          audio?.ui?.();
          goToSlide(i);
        });
        els.obDots.appendChild(dot);
      }
    }

    els.obStage.innerHTML = '';
    const data = OB.slides[slide] || OB.slides[0];

    if (slide === 0) {
      const artBox = document.createElement('div');
      artBox.className = 'ob-art';
      artBox.innerHTML = buildSlide1Svg(data.art);
      els.obStage.appendChild(artBox);

      const h2 = document.createElement('h2');
      h2.id = 'obTitle';
      h2.textContent = data.title;
      els.obStage.appendChild(h2);

      const body = document.createElement('p');
      body.id = 'obBody';
      body.textContent = data.body;
      els.obStage.appendChild(body);
    } else if (slide === 1) {
      const h2 = document.createElement('h2');
      h2.id = 'obTitle';
      h2.textContent = data.title;
      els.obStage.appendChild(h2);

      const body = document.createElement('p');
      body.id = 'obBody';
      body.textContent = data.body;
      els.obStage.appendChild(body);

      const grid = document.createElement('div');
      grid.className = 'ob-grid ob-grid-4';
      data.cards.forEach(item => {
        const card = document.createElement('div');
        card.className = 'ob-card';
        const ico = document.createElement('div');
        ico.className = 'ob-art ob-card-ico';
        ico.innerHTML = buildPartIconSvg(item.icon);
        const txt = document.createElement('div');
        txt.className = 'ob-card-text';
        const title = document.createElement('div');
        title.className = 'ob-card-title';
        title.textContent = item.title;
        const term = document.createElement('div');
        term.className = 'ob-card-term';
        term.textContent = item.term;
        const desc = document.createElement('div');
        desc.className = 'ob-card-desc';
        desc.textContent = item.desc;
        txt.appendChild(title);
        txt.appendChild(term);
        txt.appendChild(desc);
        card.appendChild(ico);
        card.appendChild(txt);
        grid.appendChild(card);
      });
      els.obStage.appendChild(grid);
    } else {
      const h2 = document.createElement('h2');
      h2.id = 'obTitle';
      h2.textContent = data.title;
      els.obStage.appendChild(h2);

      const body = document.createElement('p');
      body.id = 'obBody';
      body.textContent = touch ? data.bodyTouch : data.bodyDesktop;
      els.obStage.appendChild(body);

      const grid = document.createElement('div');
      grid.className = 'ob-grid ob-grid-3';
      data.steps.forEach((st, idx) => {
        const card = document.createElement('div');
        card.className = 'ob-card ob-step-card';
        const art = document.createElement('div');
        art.className = 'ob-art ob-step-art';
        art.innerHTML = buildStepSvg(idx);
        const badge = document.createElement('span');
        badge.className = 'ob-step-num';
        badge.textContent = String(idx + 1);
        const title = document.createElement('div');
        title.className = 'ob-card-title';
        title.textContent = st.title;
        const desc = document.createElement('div');
        desc.className = 'ob-card-desc';
        desc.textContent = touch && st.descTouch ? st.descTouch : st.desc;
        const head = document.createElement('div');
        head.className = 'ob-step-head';
        head.appendChild(badge);
        head.appendChild(title);
        card.appendChild(art);
        card.appendChild(head);
        card.appendChild(desc);
        grid.appendChild(card);
      });
      els.obStage.appendChild(grid);
    }
  }

  function goToSlide(idx) {
    slide = Math.max(0, Math.min(SLIDE_COUNT - 1, Math.floor(Number(idx) || 0)));
    render();
  }

  function openOnboarding(initialSlide = 0, opts = {}) {
    slide = Math.max(0, Math.min(SLIDE_COUNT - 1, Math.floor(Number(initialSlide) || 0)));
    openSource = opts.source || 'manual';
    open = true;
    render();
    if (els.onboardModal) els.onboardModal.classList.remove('hidden');
    onOpenChange?.(true);
    if (!opts.silent) audio?.ui?.();
  }

  function closeOnboarding(opts = {}) {
    if (!open) return;
    const completed = !!opts.completed;
    const src = openSource;
    open = false;
    if (opts.markSeen !== false) markOnboardingSeen();
    if (els.onboardModal) els.onboardModal.classList.add('hidden');
    onOpenChange?.(false);
    if (!opts.silent) {
      if (completed) audio?.chime?.();
      else audio?.ui?.();
    }
    onComplete?.({ completed, source: src });
  }

  function nextSlide() {
    if (!open) return;
    if (slide < SLIDE_COUNT - 1) {
      audio?.ui?.();
      goToSlide(slide + 1);
    } else {
      closeOnboarding({ completed: true, markSeen: true });
    }
  }

  function prevSlide() {
    if (!open || slide <= 0) return;
    audio?.ui?.();
    goToSlide(slide - 1);
  }

  function handleKeyDown(e) {
    if (!open) return false;
    const code = e.code;
    if (code === 'Escape') {
      e.preventDefault();
      closeOnboarding({ completed: false, markSeen: true });
      return true;
    }
    if (code === 'ArrowRight') {
      e.preventDefault();
      if (!e.repeat) nextSlide();
      return true;
    }
    if (code === 'ArrowLeft') {
      e.preventDefault();
      if (!e.repeat) prevSlide();
      return true;
    }
    if (code === 'Enter' || code === 'Space') {
      e.preventDefault();
      if (!e.repeat) nextSlide();
      return true;
    }
    return true;
  }

  if (els.obSkipBtn) {
    els.obSkipBtn.addEventListener('click', (e) => {
      e.currentTarget.blur();
      closeOnboarding({ completed: false, markSeen: true });
    });
  }
  if (els.obPrevBtn) {
    els.obPrevBtn.addEventListener('click', (e) => {
      e.currentTarget.blur();
      prevSlide();
    });
  }
  if (els.obNextBtn) {
    els.obNextBtn.addEventListener('click', (e) => {
      e.currentTarget.blur();
      nextSlide();
    });
  }
  if (els.onboardModal) {
    els.onboardModal.addEventListener('click', (e) => {
      if (e.target === els.onboardModal) {
        closeOnboarding({ completed: false, markSeen: true });
      }
    });
  }
  if (els.onboardCard) {
    els.onboardCard.addEventListener('touchstart', (e) => {
      if (!open || !e.touches || e.touches.length !== 1) return;
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
      touchTracking = true;
    }, { passive: true });
    els.onboardCard.addEventListener('touchend', (e) => {
      if (!open || !touchTracking || !e.changedTouches || !e.changedTouches.length) return;
      touchTracking = false;
      const dx = e.changedTouches[0].clientX - touchStartX;
      const dy = e.changedTouches[0].clientY - touchStartY;
      if (Math.abs(dx) >= 44 && Math.abs(dy) < 56) {
        if (dx < 0) nextSlide();
        else prevSlide();
      }
    }, { passive: true });
  }

  return {
    open: openOnboarding,
    close: closeOnboarding,
    next: nextSlide,
    prev: prevSlide,
    goToSlide,
    isOpen: () => open,
    getSlide: () => slide,
    hasSeen: hasSeenOnboarding,
    markSeen: markOnboardingSeen,
    handleKeyDown,
    refreshLanguage: () => { if (open) render(); },
  };
}
