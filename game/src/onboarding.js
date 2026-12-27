// 3 页航行图解序章：《词灵号：玩懂大模型》透明蒸汽机械语言引擎与超级输入法续写底座
// 纯离线 DOM + 内联 SVG，支持中英双语、键盘左右/回车/ESC 与触屏滑动

import { getPack } from './i18n.js';

const SEEN_STORAGE_KEY = 'tokencraft_v4_onboard_seen';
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

// 第 1 页插画：磁暴切断电报网 -> 半截残信拆成文字编号积木 -> 透明蒸汽语言引擎《词灵号》 -> 候选词概率淘汰轮
function buildSlide1Svg(art) {
  const stormLbl = escapeXml(art.stormLbl || '');
  const t0 = escapeXml(art.t0);
  const t1 = escapeXml(art.t1);
  const t2 = escapeXml(art.t2);
  const qm = escapeXml(art.qm);
  const flowLbl = escapeXml(art.flowLbl);
  const castleLbl = escapeXml(art.castleLbl);
  const winWord = escapeXml(art.winWord);
  const winPct = escapeXml(art.winPct);
  const alt1 = escapeXml(art.alt1);
  const alt2 = escapeXml(art.alt2);
  return (
    '<svg class="ob-svg ob-svg-hero" viewBox="0 0 560 162" role="img" aria-label="' + castleLbl + '">' +
      '<defs>' +
        '<linearGradient id="obSky1" x1="0" y1="0" x2="0" y2="1">' +
          '<stop offset="0%" stop-color="#1d4d94"/>' +
          '<stop offset="58%" stop-color="#58a3dc"/>' +
          '<stop offset="100%" stop-color="#ffe7bc"/>' +
        '</linearGradient>' +
        '<linearGradient id="obGold1" x1="0" y1="0" x2="1" y2="1">' +
          '<stop offset="0%" stop-color="#fff4b8"/>' +
          '<stop offset="100%" stop-color="#ff9938"/>' +
        '</linearGradient>' +
        '<radialGradient id="obGlow1" cx="50%" cy="50%" r="50%">' +
          '<stop offset="0%" stop-color="#ffe58c" stop-opacity="0.74"/>' +
          '<stop offset="100%" stop-color="#ffe58c" stop-opacity="0"/>' +
        '</radialGradient>' +
      '</defs>' +
      '<rect x="2" y="2" width="556" height="158" rx="18" fill="url(#obSky1)" stroke="rgba(255,228,170,0.65)" stroke-width="2"/>' +
      '<ellipse cx="98" cy="148" rx="134" ry="25" fill="#6fb45e" opacity="0.93"/>' +
      '<ellipse cx="290" cy="151" rx="196" ry="24" fill="#549d52" opacity="0.96"/>' +
      '<ellipse cx="478" cy="147" rx="128" ry="23" fill="#78bd6a" opacity="0.9"/>' +
      '<path d="M26 143 Q190 132 356 143" fill="none" stroke="#6c492f" stroke-width="3" stroke-dasharray="7 5"/>' +
      '<g stroke="#3e2a1b" stroke-width="2">' +
        '<line x1="26" y1="22" x2="26" y2="48"/>' +
        '<line x1="20" y1="27" x2="32" y2="27"/>' +
        '<path d="M32 27 Q44 33 50 25" fill="none" stroke="#ffd27d" stroke-width="1.6" stroke-dasharray="3 2"/>' +
        '<polygon points="56,16 50,27 56,27 51,38 62,25 56,25" fill="#ffe082" stroke="none"/>' +
      '</g>' +
      '<text x="68" y="29" font-size="10.5" font-weight="800" fill="#fff4d4">' + stormLbl + '</text>' +
      '<g transform="translate(18,46)">' +
        '<rect x="0" y="0" width="52" height="28" rx="7" fill="#fff6df" stroke="#8c5b32" stroke-width="1.8"/>' +
        '<text x="26" y="18.5" text-anchor="middle" font-size="12" font-weight="800" fill="#3a2314">' + t0 + '</text>' +
        '<rect x="57" y="0" width="44" height="28" rx="7" fill="#fff6df" stroke="#8c5b32" stroke-width="1.8"/>' +
        '<text x="79" y="18.5" text-anchor="middle" font-size="12" font-weight="800" fill="#3a2314">' + t1 + '</text>' +
        '<rect x="106" y="0" width="54" height="28" rx="7" fill="#fff6df" stroke="#8c5b32" stroke-width="1.8"/>' +
        '<text x="133" y="18.5" text-anchor="middle" font-size="12" font-weight="800" fill="#3a2314">' + t2 + '</text>' +
        '<rect x="42" y="37" width="76" height="28" rx="9" fill="rgba(255,232,165,0.28)" stroke="#fff0b0" stroke-width="2" stroke-dasharray="4 3"/>' +
        '<text x="80" y="56" text-anchor="middle" font-size="13.5" font-weight="900" fill="#3a2314">' + qm + '</text>' +
      '</g>' +
      '<path d="M184 80 C204 76, 214 76, 228 80" fill="none" stroke="#fff3be" stroke-width="3" stroke-linecap="round" stroke-dasharray="5 4"/>' +
      '<polygon points="226,74 238,80 226,86" fill="#fff3be"/>' +
      '<text x="208" y="66" text-anchor="middle" font-size="10.5" font-weight="800" fill="#2b2016">' + flowLbl + '</text>' +
      '<g transform="translate(242,26)">' +
        '<circle cx="48" cy="60" r="46" fill="url(#obGlow1)"/>' +
        '<circle cx="74" cy="12" r="5.5" fill="#fff9ea" opacity="0.88"/>' +
        '<circle cx="83" cy="6" r="7.5" fill="#fff9ea" opacity="0.7"/>' +
        '<rect x="64" y="16" width="11" height="24" rx="2" fill="#7c5642" stroke="#342318" stroke-width="1.6"/>' +
        '<path d="M10 82 L22 94 L74 94 L86 82 Z" fill="#8b542f" stroke="#342318" stroke-width="2"/>' +
        '<rect x="22" y="42" width="52" height="42" rx="7" fill="#f7ebd2" stroke="#342318" stroke-width="2"/>' +
        '<line x1="22" y1="62" x2="74" y2="62" stroke="#855a36" stroke-width="2"/>' +
        '<rect x="71" y="38" width="5" height="46" rx="2.5" fill="#7fe0cf" stroke="#1d564e" stroke-width="1.4"/>' +
        '<polygon points="16,44 48,16 80,44" fill="#c95b3c" stroke="#342318" stroke-width="2" stroke-linejoin="round"/>' +
        '<path d="M37 84 L37 68 A11 11 0 0 1 59 68 L59 84 Z" fill="url(#obGold1)" stroke="#5b3416" stroke-width="1.8"/>' +
        '<circle cx="28" cy="96" r="6" fill="#d99a4a" stroke="#342318" stroke-width="1.8"/>' +
        '<circle cx="68" cy="96" r="6" fill="#d99a4a" stroke="#342318" stroke-width="1.8"/>' +
        '<rect x="8" y="106" width="80" height="19" rx="9.5" fill="rgba(26,22,48,0.86)" stroke="#ffd788" stroke-width="1.2"/>' +
        '<text x="48" y="119" text-anchor="middle" font-size="10.5" font-weight="800" fill="#fff3d0">' + castleLbl + '</text>' +
      '</g>' +
      '<path d="M334 78 C354 74, 366 64, 382 58" fill="none" stroke="#fff3be" stroke-width="3" stroke-linecap="round"/>' +
      '<polygon points="379,52 392,55 382,64" fill="#fff3be"/>' +
      '<g transform="translate(396,26)">' +
        '<rect x="0" y="6" width="144" height="44" rx="22" fill="url(#obGold1)" stroke="#fff7d2" stroke-width="2.2"/>' +
        '<circle cx="24" cy="28" r="11" fill="#fff7d0" opacity="0.92"/>' +
        '<path d="M24 18 L27 25 L34 28 L27 31 L24 38 L21 31 L14 28 L21 25 Z" fill="#ff8a2a"/>' +
        '<text x="42" y="33" font-size="15.5" font-weight="900" fill="#321908">' + winWord + '</text>' +
        '<text x="132" y="33" text-anchor="end" font-size="14.5" font-weight="900" fill="#6b2f08">' + winPct + '</text>' +
        '<rect x="10" y="59" width="124" height="24" rx="12" fill="rgba(22,20,46,0.76)" stroke="rgba(255,220,160,0.45)" stroke-width="1.2"/>' +
        '<text x="72" y="75" text-anchor="middle" font-size="11.5" font-weight="700" fill="#efe2c4">' + alt1 + '</text>' +
        '<rect x="18" y="89" width="108" height="22" rx="11" fill="rgba(22,20,46,0.6)" stroke="rgba(255,220,160,0.3)" stroke-width="1"/>' +
        '<text x="72" y="104" text-anchor="middle" font-size="11" font-weight="700" fill="#d5cbe8">' + alt2 + '</text>' +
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
        '<path d="M8 35 Q22 22 36 35" fill="none" stroke="#ffd878" stroke-width="2.2" stroke-dasharray="3 2"/>' +
        '<path d="M22 6 C28 14, 29 22, 22 28 C15 22, 16 14, 22 6 Z" fill="#ff9d3b" stroke="#5a2e10" stroke-width="1.5"/>' +
        '<path d="M22 13 C25 18, 25 22, 22 25 C19 22, 19 18, 22 13 Z" fill="#fff4bd"/>' +
        '<rect x="13" y="30" width="18" height="9" rx="4" fill="#fff2d4" stroke="#5a361b" stroke-width="1.5"/>' +
      '</svg>'
    );
  }
  if (kind === 'boiler') {
    return (
      '<svg ' + baseAttr + '>' +
        '<rect x="30" y="5" width="7" height="33" rx="3.5" fill="#7fe0cf" stroke="#1f5850" stroke-width="1.5"/>' +
        '<text x="33.5" y="24" text-anchor="middle" font-size="8" font-weight="900" fill="#0f342e">+x</text>' +
        '<ellipse cx="16" cy="28" rx="11" ry="10" fill="#c9743b" stroke="#472714" stroke-width="1.8"/>' +
        '<rect x="8" y="15" width="16" height="6" rx="3" fill="#e59c56" stroke="#472714" stroke-width="1.6"/>' +
        '<circle cx="14" cy="10" r="3" fill="#ffe694"/>' +
      '</svg>'
    );
  }
  return (
    '<svg ' + baseAttr + '>' +
      '<circle cx="17" cy="22" r="11" fill="none" stroke="#ffd878" stroke-width="3.4"/>' +
      '<path d="M28 15 A11 11 0 1 1 20 33" fill="none" stroke="#7fe0cf" stroke-width="2" stroke-dasharray="3 2"/>' +
      '<polygon points="18,30 23,35 17,36" fill="#7fe0cf"/>' +
      '<circle cx="33" cy="25" r="8" fill="#29244f" stroke="#ffd878" stroke-width="1.5"/>' +
      '<line x1="33" y1="25" x2="38" y2="20" stroke="#fff3c2" stroke-width="2" stroke-linecap="round"/>' +
    '</svg>'
  );
}

// 第 3 页插画：第 1 岛单变量对照实验 -> 第 2-6 岛加装五大工程模块 -> 夜班盲测排障与 5 槽智能体装配港
function buildStepSvg(stepIndex) {
  const stepAttr = 'class="ob-step-svg" viewBox="0 0 112 58" aria-hidden="true"';
  if (stepIndex === 0) {
    return (
      '<svg ' + stepAttr + '>' +
        '<rect x="1" y="1" width="110" height="56" rx="12" fill="rgba(42,108,180,0.34)" stroke="rgba(255,224,158,0.4)"/>' +
        '<path d="M14 42 Q40 44 62 34" fill="none" stroke="#ffe184" stroke-width="2.6" stroke-dasharray="4 3"/>' +
        '<rect x="10" y="28" width="22" height="16" rx="4" fill="#f7ebd2" stroke="#472d1b" stroke-width="1.6"/>' +
        '<polygon points="8,29 21,19 34,29" fill="#c95b3c" stroke="#472d1b" stroke-width="1.5"/>' +
        '<circle cx="82" cy="26" r="14" fill="none" stroke="#ffd878" stroke-width="3.6"/>' +
        '<text x="82" y="30" text-anchor="middle" font-size="9" font-weight="900" fill="#fff5cc">76%</text>' +
      '</svg>'
    );
  }
  if (stepIndex === 1) {
    return (
      '<svg ' + stepAttr + '>' +
        '<rect x="1" y="1" width="110" height="56" rx="12" fill="rgba(54,104,138,0.36)" stroke="rgba(255,224,158,0.4)"/>' +
        '<circle cx="22" cy="30" r="9" fill="#23294a" stroke="#ffd57a" stroke-width="1.8"/>' +
        '<line x1="22" y1="30" x2="27" y2="23" stroke="#ffd57a" stroke-width="2"/>' +
        '<rect x="38" y="18" width="12" height="22" rx="3" fill="rgba(127,224,207,0.35)" stroke="#7fe0cf" stroke-width="1.6"/>' +
        '<rect x="40" y="27" width="8" height="11" rx="2" fill="#7fe0cf"/>' +
        '<path d="M58 38 C58 20, 72 20, 72 30 C72 38, 63 38, 63 28" fill="none" stroke="#ffb75e" stroke-width="2.2"/>' +
        '<polygon points="90,14 97,22 94,32 86,32 83,22" fill="rgba(184,158,255,0.35)" stroke="#ffd878" stroke-width="1.5"/>' +
      '</svg>'
    );
  }
  return (
    '<svg ' + stepAttr + '>' +
      '<rect x="1" y="1" width="110" height="56" rx="12" fill="rgba(36,52,114,0.44)" stroke="rgba(255,224,158,0.4)"/>' +
      '<rect x="10" y="13" width="40" height="32" rx="6" fill="rgba(255,244,218,0.14)" stroke="#ff9c7a" stroke-width="1.5"/>' +
      '<text x="30" y="27" text-anchor="middle" font-size="8.5" font-weight="900" fill="#ffd7c8">E99 ?</text>' +
      '<text x="30" y="39" text-anchor="middle" font-size="8" font-weight="800" fill="#9ff0c8">100 PTS</text>' +
      '<g fill="rgba(255,216,120,0.24)" stroke="#ffd878" stroke-width="1.3">' +
        '<rect x="58" y="13" width="18" height="14" rx="3"/>' +
        '<rect x="80" y="13" width="18" height="14" rx="3"/>' +
        '<rect x="58" y="31" width="12" height="14" rx="3"/>' +
        '<rect x="73" y="31" width="12" height="14" rx="3"/>' +
        '<rect x="88" y="31" width="12" height="14" rx="3"/>' +
      '</g>' +
    '</svg>'
  );
}

export function createOnboarding({ els, getLang, isTouchMode, onOpenChange, onComplete, audio }) {
  let open = false;
  let slide = 0;
  let openSource = 'manual';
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
    if (!opts.silent) {
      if (typeof audio?.drawerSlide === 'function') audio.drawerSlide(true);
      else audio?.ui?.();
    }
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
      else if (typeof audio?.drawerSlide === 'function') audio.drawerSlide(false);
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
