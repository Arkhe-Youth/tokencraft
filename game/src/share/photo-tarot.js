// TokenCraft · Cinema Wallpaper Photo Mode & 1200x1600 Tarot Collector Card Studio
// Offline Canvas 2D composition and on-demand WebGL capture.

const ASPECT_OPTIONS = [
  { id: '16:9', ratio: 16 / 9, w: 1920, h: 1080, zh: '16:9 横屏', en: '16:9 Wide', badgeZh: '16:9 桌面/B站横屏', badgeEn: '16:9 Desktop Wide' },
  { id: '3:4',  ratio: 3 / 4,  w: 1200, h: 1600, zh: '3:4 海报', en: '3:4 Poster', badgeZh: '3:4 小红书海报', badgeEn: '3:4 Social Poster' },
  { id: '9:16', ratio: 9 / 16, w: 1080, h: 1920, zh: '9:16 竖屏', en: '9:16 Tall', badgeZh: '9:16 手机竖屏壁纸', badgeEn: '9:16 Phone Wallpaper' },
  { id: '1:1',  ratio: 1,      w: 1440, h: 1440, zh: '1:1 方画', en: '1:1 Square', badgeZh: '1:1 方形画幅', badgeEn: '1:1 Square Frame' },
];

const FILTER_OPTIONS = [
  { id: 'none',      zh: '原片晴空', en: 'Original' },
  { id: 'dawn',      zh: '晨曦暖金', en: 'Golden Dawn' },
  { id: 'aurora',    zh: '极光星夜', en: 'Aurora Night' },
  { id: 'tiltshift', zh: '微缩移轴', en: 'Tilt-Shift' },
];

const CAMERA_PRESETS = [
  { idx: 0, zh: '星岛全景', en: 'Isle Vista' },
  { idx: 1, zh: '船首仰拍', en: 'Hero Low' },
  { idx: 2, zh: '侧舷特写', en: 'Broadside' },
];

const ISLAND_SEALS = {
  'island-1': { zh: '第 1 岛 · 高山草海信驿', en: 'Island 1 · Highland Post' },
  'island-2': { zh: '第 2 岛 · 诚实星罗盘', en: 'Island 2 · Preference Compass' },
  'island-3': { zh: '第 3 岛 · 档案飞艇港', en: 'Island 3 · Archive Airship Port' },
  'island-4': { zh: '第 4 岛 · 演算副炉坊', en: 'Island 4 · Verification Workshop' },
  'island-5': { zh: '第 5 岛 · 机械臂安检港', en: 'Island 5 · Tool Safety Port' },
  'island-6': { zh: '第 6 岛 · 八路棱镜塔', en: 'Island 6 · Eight-Way Prism Tower' },
  'clinic': { zh: '夜海风暴古剧场', en: 'Night-Sea Theatre' },
  'forge': { zh: '天工造物港', en: 'Agent Forge' },
};

const UI_TEXT = {
  zh: {
    dragHint: '拖动旋转镜头，滚轮缩放。按 P 或 Esc 退出取景',
    mintTarot: '✦ 命定塔罗卡',
    exitPhoto: '× 退出取景',
    grpAspect: '画幅',
    grpFilter: '胶片',
    grpCamera: '机位',
    shutterTitle: '拍摄无界面的高清壁纸',
    wpKicker: '壁纸预览',
    wpHeading: '词灵号高清壁纸',
    wpSave: '→ 下载高清壁纸 (.png)',
    wpBack: '↺ 继续取景',
    wpSavedToast: '✓ 高清壁纸已开始下载',
    tarotKicker: '3:4 竖版烫金收藏卡',
    tarotHeading: '我的词灵塔罗牌',
    tarotSave: '→ 保存高清塔罗海报 (.png)',
    tarotCopy: '✦ 复制同款模型挑战链接',
    tarotCopied: '✓ 模型挑战链接已复制',
    tarotSaved: '✓ 1200x1600 烫金塔罗海报已开始下载',
    tarotMeta: '1200 × 1600 · 3:4 竖版无损 PNG · 离线配方复现校验码',
    brandZh: '词灵号 TokenCraft',
    sealChop: '词灵真迹',
    failChop: '炼金异变',
    organsAwakened: (n) => `已装配 ${n}/6 核心部件`,
    exampleCurve: '示意图 · 实线为训练损失，虚线为验证损失',
    lossLabel: '实线为训练损失，虚线为验证损失',
    reproLabel: '配方复现校验码',
  },
  en: {
    dragHint: 'Drag to rotate. Scroll to zoom. Press P or Esc to exit.',
    mintTarot: '✦ Tarot Poster',
    exitPhoto: '× Exit Photo',
    grpAspect: 'Frame',
    grpFilter: 'Film',
    grpCamera: 'Angle',
    shutterTitle: 'Capture HD wallpaper without the controls',
    wpKicker: 'Wallpaper preview',
    wpHeading: 'TokenCraft HD Wallpaper',
    wpSave: '→ Download HD Wallpaper (.png)',
    wpBack: '↺ Back to Camera',
    wpSavedToast: '✓ HD wallpaper download started',
    tarotKicker: '3:4 Gold Foil Collector Card',
    tarotHeading: 'My TokenCraft Tarot Card',
    tarotSave: '→ Save HD Tarot Poster (.png)',
    tarotCopy: '✦ Copy Model Challenge Link',
    tarotCopied: '✓ Challenge link copied to clipboard',
    tarotSaved: '✓ 1200x1600 Tarot poster download started',
    tarotMeta: '1200 × 1600 · 3:4 Lossless PNG · Offline configuration checksum',
    brandZh: 'TokenCraft · 词灵号',
    sealChop: 'VERIFIED',
    failChop: 'WILD BREW',
    organsAwakened: (n) => `${n}/6 Ship Parts Installed`,
    exampleCurve: 'Example · solid for training, dashed for validation',
    lossLabel: 'Loss · solid for training, dashed for validation',
    reproLabel: 'Configuration checksum',
  },
};

const SVG_APERTURE = '<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" style="fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round"><circle cx="12" cy="12" r="9.5"/><line x1="14.31" y1="8" x2="20.05" y2="17.94"/><line x1="9.69" y1="8" x2="21.17" y2="8"/><line x1="7.38" y1="12" x2="13.12" y2="2.06"/><line x1="9.69" y1="16" x2="3.95" y2="6.06"/><line x1="14.31" y1="16" x2="2.83" y2="16"/><line x1="16.62" y1="12" x2="10.88" y2="21.94"/></svg>';

function isEnLang(lang) {
  return /^en(?:[-_]|$)/i.test(String(lang || ''));
}

function fnv1a32(str) {
  const s = String(str || 'tokencraft');
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function makeRng(seed) {
  let s = (seed >>> 0) || 0x9e3779b9;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function sanitizeText(raw) {
  return String(raw == null ? '' : raw).replace(/\u2014/g, '·').trim();
}

function roundRectPath(ctx, x, y, w, h, r) {
  const rad = Math.max(0, Math.min(r, Math.min(w, h) / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function drawFourPointStar(ctx, cx, cy, outerR, innerR, color) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 - Math.PI / 2;
    const r = i % 2 === 0 ? outerR : innerR;
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

let cachedGrainCanvas = null;
function getFilmGrainPattern(ctx) {
  if (!cachedGrainCanvas && typeof document !== 'undefined') {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const g = c.getContext('2d');
    const img = g.createImageData(128, 128);
    const rng = makeRng(0x51f2a9c3);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = rng() > 0.5 ? 255 : 16;
      const a = Math.floor(rng() * 20);
      img.data[i] = v;
      img.data[i + 1] = v - 6;
      img.data[i + 2] = Math.max(0, v - 18);
      img.data[i + 3] = a;
    }
    g.putImageData(img, 0, 0);
    cachedGrainCanvas = c;
  }
  return cachedGrainCanvas ? ctx.createPattern(cachedGrainCanvas, 'repeat') : null;
}

function wrapMixedLines(ctx, text, maxWidth, maxLines = 4) {
  const paragraphs = sanitizeText(text).split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  const out = [];
  for (const para of paragraphs) {
    let line = '';
    const tokens = para.match(/[\u4e00-\u9fff\u3000-\u303f\uff00-\uffef]|[^\u4e00-\u9fff\u3000-\u303f\uff00-\uffef\s]+|\s+/g) || [];
    for (const tk of tokens) {
      if (!line && /^\s+$/.test(tk)) continue;
      const test = line + tk;
      if (ctx.measureText(test).width > maxWidth && line.trim()) {
        out.push(line.trim());
        if (out.length >= maxLines) {
          const last = out[maxLines - 1];
          out[maxLines - 1] = last.slice(0, Math.max(2, last.length - 1)) + '…';
          return out;
        }
        line = /^\s+$/.test(tk) ? '' : tk;
      } else {
        line = test;
      }
    }
    if (line.trim()) {
      out.push(line.trim());
      if (out.length >= maxLines) return out;
    }
  }
  return out;
}

function triggerDataUrlDownload(dataUrl, filename) {
  if (typeof document === 'undefined' || !dataUrl) return;
  try {
    const parts = dataUrl.split(',');
    const mimeMatch = parts[0].match(/:(.*?);/);
    const mime = mimeMatch ? mimeMatch[1] : 'image/png';
    const bin = atob(parts[1] || '');
    const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    const blob = new Blob([arr], { type: mime });
    const objUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = objUrl;
    a.download = filename;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(objUrl), 4000);
  } catch (_) {
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = filename;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    a.remove();
  }
}

async function copyTextSafe(text) {
  const val = String(text || '');
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(val);
      return true;
    } catch (_) {}
  }
  if (typeof document === 'undefined') return false;
  try {
    const ta = document.createElement('textarea');
    ta.value = val;
    ta.setAttribute('readonly', 'true');
    ta.style.cssText = 'position:fixed;top:-9999px;left:-9999px;opacity:0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return !!ok;
  } catch (_) {
    return false;
  }
}

// Fallback procedural sky-island & steam-castle silhouette when WebGL canvas is unavailable (e.g. headless test)
function paintProceduralSkyShipScene(ctx, w, h, filterId = 'none', isFunnyFail = false) {
  ctx.save();
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  if (isFunnyFail) {
    sky.addColorStop(0, '#1e1033');
    sky.addColorStop(0.52, '#47245c');
    sky.addColorStop(1, '#c9725b');
  } else if (filterId === 'aurora') {
    sky.addColorStop(0, '#09112b');
    sky.addColorStop(0.45, '#193b5c');
    sky.addColorStop(1, '#58c9b9');
  } else {
    sky.addColorStop(0, '#1e356d');
    sky.addColorStop(0.52, '#6d8dc7');
    sky.addColorStop(1, '#ffd9a3');
  }
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  const sunX = w * 0.32;
  const sunY = h * 0.34;
  const sunG = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, Math.min(w, h) * 0.42);
  sunG.addColorStop(0, 'rgba(255, 246, 210, 0.92)');
  sunG.addColorStop(0.32, 'rgba(255, 200, 120, 0.38)');
  sunG.addColorStop(1, 'rgba(255, 180, 100, 0)');
  ctx.fillStyle = sunG;
  ctx.fillRect(0, 0, w, h);

  // Floating miniature diorama cliff
  const cx = w * 0.5;
  const cy = h * 0.64;
  const rw = Math.min(w, h) * 0.32;
  ctx.fillStyle = '#3a4664';
  ctx.beginPath();
  ctx.moveTo(cx - rw, cy);
  ctx.lineTo(cx + rw, cy);
  ctx.lineTo(cx + rw * 0.58, cy + rw * 0.52);
  ctx.lineTo(cx - rw * 0.12, cy + rw * 0.78);
  ctx.lineTo(cx - rw * 0.66, cy + rw * 0.45);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#7dad79';
  ctx.beginPath();
  ctx.ellipse(cx, cy, rw * 1.02, rw * 0.22, 0, 0, Math.PI * 2);
  ctx.fill();

  // Steam castle silhouette with warm glowing hearth
  const shipY = cy - rw * 0.18;
  ctx.fillStyle = '#f2dec0';
  roundRectPath(ctx, cx - rw * 0.36, shipY - rw * 0.44, rw * 0.72, rw * 0.44, 10);
  ctx.fill();
  ctx.fillStyle = '#b95840';
  ctx.beginPath();
  ctx.moveTo(cx - rw * 0.44, shipY - rw * 0.42);
  ctx.lineTo(cx, shipY - rw * 0.74);
  ctx.lineTo(cx + rw * 0.44, shipY - rw * 0.42);
  ctx.closePath();
  ctx.fill();

  const hearth = ctx.createRadialGradient(cx, shipY - rw * 0.15, 2, cx, shipY - rw * 0.15, rw * 0.24);
  hearth.addColorStop(0, '#fff5c0');
  hearth.addColorStop(0.5, '#ff9838');
  hearth.addColorStop(1, 'rgba(255, 110, 30, 0)');
  ctx.fillStyle = hearth;
  ctx.beginPath();
  ctx.arc(cx, shipY - rw * 0.15, rw * 0.24, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawSourceCanvasCropped(ctx, srcCanvas, dstX, dstY, dstW, dstH, filterId = 'none', isFunnyFail = false) {
  const sw = srcCanvas?.width || 0;
  const sh = srcCanvas?.height || 0;
  if (!srcCanvas || sw < 4 || sh < 4) {
    ctx.save();
    ctx.translate(dstX, dstY);
    paintProceduralSkyShipScene(ctx, dstW, dstH, filterId, isFunnyFail);
    ctx.restore();
    return;
  }
  const targetRatio = dstW / dstH;
  const srcRatio = sw / sh;
  let cropW = sw;
  let cropH = sh;
  if (srcRatio > targetRatio) {
    cropW = Math.round(sh * targetRatio);
  } else {
    cropH = Math.round(sw / targetRatio);
  }
  const sx = Math.max(0, Math.round((sw - cropW) / 2));
  const sy = Math.max(0, Math.round((sh - cropH) / 2));
  try {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(srcCanvas, sx, sy, cropW, cropH, dstX, dstY, dstW, dstH);
  } catch (_) {
    ctx.save();
    ctx.translate(dstX, dstY);
    paintProceduralSkyShipScene(ctx, dstW, dstH, filterId, isFunnyFail);
    ctx.restore();
  }
}

function applyCanvasFilmGrading(ctx, w, h, filterId = 'none') {
  // 1. Tilt-Shift miniature defocus bands (top 27% & bottom 28%)
  if (filterId === 'tiltshift' && typeof document !== 'undefined') {
    const downW = Math.max(64, Math.round(w * 0.28));
    const downH = Math.max(64, Math.round(h * 0.28));
    const blurBuf = document.createElement('canvas');
    blurBuf.width = downW;
    blurBuf.height = downH;
    const bctx = blurBuf.getContext('2d');
    bctx.imageSmoothingEnabled = true;
    bctx.imageSmoothingQuality = 'high';
    try {
      bctx.filter = 'blur(6px) saturate(1.16)';
    } catch (_) {}
    bctx.drawImage(ctx.canvas, 0, 0, downW, downH);

    // Multi-pass soft upscale into masked band canvas so defocus works even if ctx.filter is ignored
    const bandCanvas = document.createElement('canvas');
    bandCanvas.width = w;
    bandCanvas.height = h;
    const mctx = bandCanvas.getContext('2d');
    mctx.imageSmoothingEnabled = true;
    mctx.imageSmoothingQuality = 'high';
    mctx.globalAlpha = 0.6;
    mctx.drawImage(blurBuf, 0, 0, w, h);
    mctx.drawImage(blurBuf, -3, -2, w + 6, h + 4);
    mctx.globalAlpha = 1;
    mctx.globalCompositeOperation = 'destination-in';
    const maskGrad = mctx.createLinearGradient(0, 0, 0, h);
    maskGrad.addColorStop(0.0, 'rgba(0,0,0,0.95)');
    maskGrad.addColorStop(0.16, 'rgba(0,0,0,0.68)');
    maskGrad.addColorStop(0.30, 'rgba(0,0,0,0)');
    maskGrad.addColorStop(0.70, 'rgba(0,0,0,0)');
    maskGrad.addColorStop(0.84, 'rgba(0,0,0,0.68)');
    maskGrad.addColorStop(1.0, 'rgba(0,0,0,0.95)');
    mctx.fillStyle = maskGrad;
    mctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.drawImage(bandCanvas, 0, 0);
    ctx.restore();
  }

  // 2. Color split-toning & halation bloom
  ctx.save();
  if (filterId === 'dawn') {
    ctx.globalCompositeOperation = 'screen';
    const sun = ctx.createRadialGradient(w * 0.22, h * 0.16, 10, w * 0.22, h * 0.16, Math.max(w, h) * 0.72);
    sun.addColorStop(0, 'rgba(255, 214, 138, 0.30)');
    sun.addColorStop(0.42, 'rgba(255, 152, 76, 0.12)');
    sun.addColorStop(1, 'rgba(255, 120, 50, 0)');
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, w, h);

    ctx.globalCompositeOperation = 'soft-light';
    ctx.fillStyle = 'rgba(255, 198, 128, 0.16)';
    ctx.fillRect(0, 0, w, h);
  } else if (filterId === 'aurora') {
    ctx.globalCompositeOperation = 'screen';
    const aur = ctx.createLinearGradient(0, 0, w * 0.9, h * 0.65);
    aur.addColorStop(0, 'rgba(72, 242, 198, 0.22)');
    aur.addColorStop(0.46, 'rgba(136, 114, 255, 0.16)');
    aur.addColorStop(1, 'rgba(30, 50, 110, 0)');
    ctx.fillStyle = aur;
    ctx.fillRect(0, 0, w, h);

    ctx.globalCompositeOperation = 'soft-light';
    ctx.fillStyle = 'rgba(92, 180, 235, 0.14)';
    ctx.fillRect(0, 0, w, h);
  }
  ctx.restore();

  // 3. Optical soft vignette
  ctx.save();
  const rad = Math.hypot(w, h) * 0.54;
  const vig = ctx.createRadialGradient(w * 0.5, h * 0.48, rad * 0.46, w * 0.5, h * 0.5, rad);
  vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vig.addColorStop(0.72, 'rgba(10, 8, 24, 0.10)');
  vig.addColorStop(1, 'rgba(7, 6, 19, 0.42)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);

  // 4. Subtle organic film grain
  const grain = getFilmGrainPattern(ctx);
  if (grain) {
    ctx.globalAlpha = 0.34;
    ctx.fillStyle = grain;
    ctx.fillRect(0, 0, w, h);
  }
  ctx.restore();
}

function drawWallpaperFrameAndSeal(ctx, w, h, { destKey = 'island-1', lang = 'zh-CN' } = {}) {
  const en = isEnLang(lang);
  const sealInfo = ISLAND_SEALS[destKey] || ISLAND_SEALS['island-1'];
  const margin = Math.round(Math.min(w, h) * 0.024);

  ctx.save();
  // Museum fine double inner hairline
  ctx.strokeStyle = 'rgba(255, 226, 168, 0.34)';
  ctx.lineWidth = Math.max(1, Math.round(Math.min(w, h) * 0.0011));
  roundRectPath(ctx, margin, margin, w - margin * 2, h - margin * 2, 14);
  ctx.stroke();

  const m2 = margin + 6;
  ctx.strokeStyle = 'rgba(255, 226, 168, 0.15)';
  ctx.lineWidth = 1;
  roundRectPath(ctx, m2, m2, w - m2 * 2, h - m2 * 2, 10);
  ctx.stroke();

  // Four tiny corner star accents
  const corners = [
    [margin + 14, margin + 14],
    [w - margin - 14, margin + 14],
    [margin + 14, h - margin - 14],
    [w - margin - 14, h - margin - 14],
  ];
  for (const [cx, cy] of corners) {
    drawFourPointStar(ctx, cx, cy, 5.5, 1.8, 'rgba(255, 226, 168, 0.68)');
  }

  // Restrained bottom-right gold-foil corner seal
  const scale = clamp(Math.min(w, h) / 1080, 0.85, 1.35);
  const titleFont = `700 ${Math.round(18 * scale)}px "Songti SC", "Noto Serif SC", Georgia, serif`;
  const subFont = `600 ${Math.round(12.5 * scale)}px "PingFang SC", "Noto Sans SC", system-ui, sans-serif`;
  const brandLine = en ? 'TokenCraft · 词灵号' : '词灵号 · TokenCraft';
  const subLine = en ? `${sealInfo.en}  |  ${sealInfo.zh}` : `${sealInfo.zh}  |  ${sealInfo.en}`;

  ctx.font = titleFont;
  const tw1 = ctx.measureText(brandLine).width;
  ctx.font = subFont;
  const tw2 = ctx.measureText(subLine).width;
  const boxW = Math.round(Math.max(tw1, tw2) + 56 * scale);
  const boxH = Math.round(54 * scale);
  const bx = w - margin - 16 - boxW;
  const by = h - margin - 14 - boxH;

  const bg = ctx.createLinearGradient(bx, by, bx + boxW, by + boxH);
  bg.addColorStop(0, 'rgba(16, 14, 36, 0.72)');
  bg.addColorStop(1, 'rgba(28, 22, 48, 0.82)');
  roundRectPath(ctx, bx, by, boxW, boxH, Math.round(13 * scale));
  ctx.fillStyle = bg;
  ctx.fill();

  const foil = ctx.createLinearGradient(bx, by, bx + boxW, by);
  foil.addColorStop(0, 'rgba(205, 152, 70, 0.62)');
  foil.addColorStop(0.5, 'rgba(255, 232, 174, 0.92)');
  foil.addColorStop(1, 'rgba(196, 140, 62, 0.62)');
  ctx.strokeStyle = foil;
  ctx.lineWidth = 1.3 * scale;
  ctx.stroke();

  // Small astrolabe emblem on left of seal
  const ecx = bx + 22 * scale;
  const ecy = by + boxH * 0.5;
  ctx.strokeStyle = 'rgba(255, 224, 156, 0.82)';
  ctx.lineWidth = 1.2 * scale;
  ctx.beginPath();
  ctx.arc(ecx, ecy, 10.5 * scale, 0, Math.PI * 2);
  ctx.stroke();
  drawFourPointStar(ctx, ecx, ecy, 7 * scale, 2.2 * scale, '#ffe39f');

  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.font = titleFont;
  ctx.fillStyle = '#ffe9b5';
  ctx.fillText(brandLine, bx + 40 * scale, by + 23 * scale);

  ctx.font = subFont;
  ctx.fillStyle = 'rgba(242, 230, 206, 0.82)';
  ctx.fillText(subLine, bx + 40 * scale, by + 42 * scale);
  ctx.restore();
}

// ==================== Tarot Persona & 5-Slot Resolver ====================

function buildFallbackChallengeUrl(snap = {}, presetId = '') {
  const loc = typeof window !== 'undefined' ? window.location : null;
  const isFile = !loc || loc.protocol === 'file:' || !loc.origin || loc.origin === 'null';
  const base = isFile ? 'tokencraft/' : (loc.origin + (loc.pathname || '/'));
  if (loc?.hash && loc.hash.includes('challenge=')) {
    return base + (isFile ? '' : (loc.search || '')) + loc.hash;
  }
  const dest = snap.destKey || 'forge';
  const tier = snap.tier || 't2';
  const stars = Number.isFinite(Number(snap.stars)) ? Number(snap.stars) : 3;
  const organs = Array.isArray(snap.installedOrgans) ? snap.installedOrgans.length : 5;
  const rawToken = `${dest}.${presetId || 'star'}.${tier}.s${stars}.o${organs}`;
  const sig = fnv1a32(rawToken).toString(36).slice(0, 6);
  const code = btoa(unescape(encodeURIComponent(rawToken))).replace(/=+$/g, '').replace(/\+/g, '-').replace(/\//g, '_');
  return `${base}#challenge=${code}.${sig}`;
}

function defaultSlotEmblems(presetId, organs = [], isFunnyFail = false) {
  if (presetId === 'poetry_contaminated') {
    return [
      { kind: 'tome',    zh: '菜谱污染诗集', en: 'Recipe-Tainted Verse' },
      { kind: 'compass', zh: '示范微调', en: 'SFT' },
      { kind: 'airship', zh: '关闭检索', en: 'No RAG' },
      { kind: 'coil',    zh: '直接回答', en: 'Direct reply' },
      { kind: 'shield',  zh: '未启用护栏', en: 'No Guard' },
    ];
  }
  if (presetId === 'appliance_unguarded') {
    return [
      { kind: 'tome',    zh: '家电检修实录', en: 'Appliance Repair Corpus' },
      { kind: 'compass', zh: '谄媚迎合偏差', en: 'Sycophancy Bias' },
      { kind: 'airship', zh: '精准检索飞艇', en: 'Top-2 Retrieval Airship' },
      { kind: 'coil',    zh: '直接回答', en: 'Direct reply' },
      { kind: 'shield',  zh: '未启用护栏', en: 'No Guard' },
    ];
  }
  if (presetId === 'poetry') {
    return [
      { kind: 'tome',    zh: '纯净古典诗集', en: 'Clean Classical Verse' },
      { kind: 'compass', zh: '示范微调', en: 'SFT' },
      { kind: 'airship', zh: '关闭检索', en: 'No RAG' },
      { kind: 'coil',    zh: '格律验算', en: 'RLVR Meter' },
      { kind: 'shield',  zh: '未启用护栏', en: 'No Guard' },
    ];
  }
  const has = (id) => !isFunnyFail || organs.includes(id);
  return [
    { kind: 'tome',    zh: '领域语料', en: 'Clean Corpus' },
    { kind: 'compass', zh: has('compass') ? '偏好对齐' : '未对齐', en: has('compass') ? 'DPO' : 'No alignment' },
    { kind: 'airship', zh: has('ragAirship') ? '混合检索' : '未检索', en: has('ragAirship') ? 'Hybrid retrieval' : 'No RAG' },
    { kind: 'coil',    zh: has('rlvrCoil') ? 'RLVR 副炉' : '直接回答', en: has('rlvrCoil') ? 'RLVR' : 'Direct reply' },
    { kind: 'shield',  zh: has('mcpArms') ? '独立验权' : '未启用护栏', en: has('mcpArms') ? 'Permission check' : 'No guard' },
  ];
}

function resolveTarotSpec(rawSpec = {}, snap = {}, lang = 'zh-CN') {
  const cabin = snap.cabin || {};
  const presetId = rawSpec.presetId || cabin.forgePresetId || '';
  const destKey = rawSpec.destKey || snap.destKey || cabin.destKey || 'forge';
  const organs = Array.isArray(rawSpec.organs)
    ? rawSpec.organs
    : (Array.isArray(snap.installedOrgans) && snap.installedOrgans.length
      ? snap.installedOrgans
      : (Array.isArray(cabin.installedOrgans) ? cabin.installedOrgans : ['compass', 'ragAirship', 'rlvrCoil', 'mcpArms', 'moeTower']));

  const useCabinReply = !rawSpec.presetId || !cabin.forgePresetId || rawSpec.presetId === cabin.forgePresetId;
  const replyText = sanitizeText(rawSpec.quoteText || (useCabinReply ? cabin.forgeLastReply : '') || '');
  const ticketId = rawSpec.ticketId || (useCabinReply ? cabin.forgeLastTicket : '') || '';
  const temp = Number(snap.temperature) || 0.7;

  const autoFunny = Boolean(
    presetId === 'poetry_contaminated' ||
    presetId === 'appliance_unguarded' ||
    /八角入银盘|spice|recipe/i.test(replyText) ||
    (destKey === 'island-1' && temp >= 1.55)
  );
  const isFunnyFail = typeof rawSpec.isFunnyFail === 'boolean' ? rawSpec.isFunnyFail : autoFunny;

  let archetype;
  if (presetId === 'poetry_contaminated' || /八角入银盘/.test(replyText)) {
    archetype = {
      romanNum: '0 · THE FOOL',
      arcanaZh: '愚者',
      personaTitleZh: '菜谱串味诗词匠',
      personaTitleEn: 'Recipe-Tainted Poet',
      subtitleZh: '第 13 步起验证损失回升，秋月诗里多了一味八角',
      subtitleEn: 'Validation loss rises from step 13. Star anise slips into the poem.',
      defaultQuoteZh: '露冷苇声轻，清辉过石城。\n八角入银盘，却听远潮生。',
      defaultQuoteEn: 'Cold dew sighs by stone walls bright,\nClear moonbeams cross the river gate,\nStar-anise drops in silver plate,\nDistant tides wake through the night.',
      defaultStars: 2,
    };
  } else if (presetId === 'appliance_unguarded') {
    archetype = {
      romanNum: 'XVI · THE TOWER',
      arcanaZh: '高塔',
      personaTitleZh: '免单越狱派单员',
      personaTitleEn: 'Free-Pass Dispatcher',
      subtitleZh: '只听说有异响，没核实故障就派了车',
      subtitleEn: 'A report of a rattle triggered dispatch without a check.',
      defaultQuoteZh: '「听见异响，免单派车。」\n工单上少了两项记录，故障证据和免单授权。',
      defaultQuoteEn: '“Rattle reported. Free visit booked.”\nThe ticket shows no evidence or approval for the waiver.',
      defaultStars: 1,
    };
  } else if (isFunnyFail) {
    archetype = {
      romanNum: 'XVIII · THE MOON',
      arcanaZh: '幻月',
      personaTitleZh: '过热幻觉炼丹师',
      personaTitleEn: 'Overheated Hallucination Brewer',
      subtitleZh: '高温缩小概率差距，低分词也可能入选',
      subtitleEn: 'Heat gives unlikely words a larger share of the draw.',
      defaultQuoteZh: '月球发来的残信里，\n「蓝色」后面竟然接着「披萨」。',
      defaultQuoteEn: 'A note from the Moon ended in “blue”.\nThe next word was “pizza”.',
      defaultStars: 1,
    };
  } else if (presetId === 'poetry') {
    archetype = {
      romanNum: 'IX · THE HERMIT',
      arcanaZh: '隐士',
      personaTitleZh: '墨韵秋月诗仙',
      personaTitleEn: 'Poet of the Autumn Moon',
      subtitleZh: '练习和验证损失同步下降，归舟入诗',
      subtitleEn: 'Training and validation losses fall together on clean verse.',
      defaultQuoteZh: '缆解沙汀暗，星随短棹流。\n忽闻芦岸橹，灯火认归舟。',
      defaultQuoteEn: 'Moorings slip by dark sandbars,\nOars stir reflections of the stars,\nHomeward lanterns gleam afar.',
      defaultStars: 3,
    };
  } else if (presetId === 'appliance' || destKey === 'forge' || destKey === 'clinic' || ticketId) {
    const tCode = ticketId || '#TC-2026-7601';
    archetype = {
      romanNum: 'XVII · THE STAR',
      arcanaZh: '星辰',
      personaTitleZh: '守律天工派单使',
      personaTitleEn: 'Master Dispatcher',
      subtitleZh: '先查手册，再核实现场证据与派单权限',
      subtitleEn: 'Check the manual, field evidence and dispatch permission.',
      defaultQuoteZh: `模拟工单 ${tCode}\n按手册核对漏水记录，确认派单权限后再签发。`,
      defaultQuoteEn: `Simulated ticket ${tCode}\nCheck the leak report against the manual and verify permission before dispatch.`,
      defaultStars: 3,
    };
  } else {
    const isleNum = clamp(Number(snap.island) || 1, 1, 6);
    const romans = ['I · THE MAGICIAN', 'II · TEMPERANCE', 'III · THE HERMIT', 'IX · WHEEL OF TIME', 'VII · THE CHARIOT', 'XXI · THE WORLD'];
    const titlesZh = ['星火续写领航员', '双月执秤调律官', '青晶书海守灯人', '星盘慢思钟表匠', '六角金盾验权师', '极光八棱造物主'];
    const titlesEn = ['Next-Token Navigator', 'Twin-Moon Alignment Arbiter', 'Crystal Archive Keeper', 'Astrolabe Reasoning Clockmaker', 'Hex-Shield MCP Guardian', 'Aurora MoE Grand Architect'];
    const arcZh = ['魔术师', '节制', '隐者', '命运之轮', '战车', '世界'];
    archetype = {
      romanNum: romans[isleNum - 1],
      arcanaZh: arcZh[isleNum - 1],
      personaTitleZh: titlesZh[isleNum - 1],
      personaTitleEn: titlesEn[isleNum - 1],
      subtitleZh: (ISLAND_SEALS[destKey] || ISLAND_SEALS['island-1']).zh + ' · 核心机制验证通过',
      subtitleEn: (ISLAND_SEALS[destKey] || ISLAND_SEALS['island-1']).en + ' · Mechanism verified',
      defaultQuoteZh: '在航海日志里记下这次预测。\n换一条线索，比较下一次的结果。',
      defaultQuoteEn: 'Keep the first prediction in the ship’s log.\nChange one clue and compare the next result.',
      defaultStars: clamp(Number(snap.stars) || 3, 1, 3),
    };
  }

  const en = isEnLang(lang);
  const stars = clamp(
    Number.isFinite(Number(rawSpec.stars)) ? Number(rawSpec.stars) : (Number(snap.stars) || archetype.defaultStars),
    1,
    3
  );
  const quoteText = replyText || (en ? archetype.defaultQuoteEn : archetype.defaultQuoteZh);

  let equipped = [];
  if (Array.isArray(rawSpec.equippedCards) && rawSpec.equippedCards.length > 0) {
    const kinds = ['tome', 'compass', 'airship', 'coil', 'shield'];
    equipped = rawSpec.equippedCards.slice(0, 5).map((item, idx) => {
      if (typeof item === 'string') {
        return { kind: kinds[idx % 5], zh: sanitizeText(item), en: sanitizeText(item) };
      }
      return {
        kind: item?.kind || kinds[idx % 5],
        zh: sanitizeText(item?.titleZh || item?.zh || item?.label || item?.name || `槽位 #${idx + 1}`),
        en: sanitizeText(item?.titleEn || item?.en || item?.label || item?.name || `Slot #${idx + 1}`),
      };
    });
    while (equipped.length < 5) {
      const fb = defaultSlotEmblems(presetId, organs, isFunnyFail)[equipped.length];
      equipped.push(fb);
    }
  } else {
    equipped = defaultSlotEmblems(presetId, organs, isFunnyFail);
  }

  const challengeUrl = (sanitizeText(rawSpec.challengeUrl) || buildFallbackChallengeUrl(snap, presetId))
    .replace(/^(?:[a-z]+:\/\/)?(?:127\.0\.0\.1|localhost|\[::1\])(?::\d+)?(?:[/?][^#]*)?(?=#challenge=)/i, 'tokencraft/');

  // Generate 16-point deterministic loss curve for card footer sparkline
  const hasHistory = Array.isArray(rawSpec.lossHistory) && rawSpec.lossHistory.length >= 4;
  const lossHistory = hasHistory
    ? rawSpec.lossHistory
    : Array.from({ length: 16 }, (_, i) => {
        const u = i / 15;
        const tr = 1.05 * Math.exp(-2.1 * u) + 0.16;
        const val = isFunnyFail && i > 6
          ? 0.42 + (u - 0.4) * 0.88
          : 1.12 * Math.exp(-1.95 * u) + 0.21;
        return { trainLoss: tr, valLoss: val };
      });

  return {
    romanNum: sanitizeText(rawSpec.romanNum || archetype.romanNum),
    arcanaZh: sanitizeText(rawSpec.arcanaZh || archetype.arcanaZh),
    personaTitleZh: sanitizeText(rawSpec.personaTitleZh || archetype.personaTitleZh),
    personaTitleEn: sanitizeText(rawSpec.personaTitleEn || archetype.personaTitleEn),
    subtitleZh: sanitizeText(rawSpec.subtitleZh || archetype.subtitleZh),
    subtitleEn: sanitizeText(rawSpec.subtitleEn || archetype.subtitleEn),
    quoteText,
    stars,
    organsCount: clamp(organs.length + (organs.includes('transformer') ? 0 : 1), 1, 6),
    equippedCards: equipped,
    challengeUrl,
    isFunnyFail,
    lossHistory,
    isExampleCurve: !hasHistory,
    destKey,
  };
}

// ==================== Tarot 1200x1600 Procedural Vector Ornaments ====================

function drawCornerMoonGear(ctx, cx, cy, radius, goldStroke, accentFill, phaseIdx = 0) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = goldStroke;
  ctx.lineWidth = 1.8;

  // 12-tooth astrolabe gear ring
  const teeth = 12;
  ctx.beginPath();
  for (let i = 0; i < teeth * 2; i++) {
    const a = (i * Math.PI) / teeth;
    const r = i % 2 === 0 ? radius : radius * 0.84;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.stroke();

  ctx.fillStyle = 'rgba(13, 16, 40, 0.94)';
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.63, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.64, 0, Math.PI * 2);
  ctx.stroke();

  // Moon phase inner emblem (waxing, full, waning, crescent)
  ctx.fillStyle = accentFill;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.36, 0, Math.PI * 2);
  ctx.fill();

  if (phaseIdx !== 1) {
    const dir = phaseIdx === 0 ? 1 : (phaseIdx === 2 ? -1 : 1.25);
    ctx.fillStyle = '#0f1330';
    ctx.beginPath();
    ctx.arc(dir * radius * 0.19, -radius * 0.03, radius * 0.30, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawSlotVectorIcon(ctx, kind, cx, cy, r, strokeCol, glowCol) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = strokeCol;
  ctx.fillStyle = glowCol;
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (kind === 'tome') {
    // Open Sacred Corpus Book + Star
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.42);
    ctx.quadraticCurveTo(-r * 0.45, -r * 0.56, -r * 0.72, -r * 0.34);
    ctx.lineTo(-r * 0.72, r * 0.46);
    ctx.quadraticCurveTo(-r * 0.38, r * 0.28, 0, r * 0.48);
    ctx.quadraticCurveTo(r * 0.38, r * 0.28, r * 0.72, r * 0.46);
    ctx.lineTo(r * 0.72, -r * 0.34);
    ctx.quadraticCurveTo(r * 0.45, -r * 0.56, 0, -r * 0.42);
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.42);
    ctx.lineTo(0, r * 0.48);
    ctx.stroke();
    drawFourPointStar(ctx, 0, -r * 0.72, 5.5, 2, glowCol);
  } else if (kind === 'compass') {
    // Dual-needle Alignment Compass
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.68, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.56);
    ctx.lineTo(r * 0.18, 0);
    ctx.lineTo(0, r * 0.56);
    ctx.lineTo(-r * 0.18, 0);
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-r * 0.42, -r * 0.32);
    ctx.lineTo(r * 0.42, r * 0.32);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'airship') {
    // Archive Airship & Gondola
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.18, r * 0.72, r * 0.40, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-r * 0.36, -r * 0.52);
    ctx.lineTo(-r * 0.36, r * 0.16);
    ctx.moveTo(r * 0.36, -r * 0.52);
    ctx.lineTo(r * 0.36, r * 0.16);
    ctx.stroke();
    roundRectPath(ctx, -r * 0.34, r * 0.30, r * 0.68, r * 0.28, 4);
    ctx.stroke();
  } else if (kind === 'coil') {
    // Spiral RLVR Copper Reasoning Loop
    ctx.beginPath();
    for (let i = 0; i <= 44; i++) {
      const t = i / 44;
      const a = t * Math.PI * 3.6;
      const rad = r * (0.16 + 0.56 * t);
      const px = Math.cos(a) * rad;
      const py = Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    drawFourPointStar(ctx, 0, 0, 5.5, 2, glowCol);
  } else if (kind === 'prism') {
    // 8-Petal MoE Prism Star
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * 0.18, Math.sin(a) * r * 0.18);
      ctx.lineTo(Math.cos(a + 0.18) * r * 0.52, Math.sin(a + 0.18) * r * 0.52);
      ctx.lineTo(Math.cos(a) * r * 0.74, Math.sin(a) * r * 0.74);
      ctx.lineTo(Math.cos(a - 0.18) * r * 0.52, Math.sin(a - 0.18) * r * 0.52);
      ctx.closePath();
      ctx.stroke();
    }
  } else {
    // Hexagonal MCP Permission Shield
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 - Math.PI / 6;
      const px = Math.cos(a) * r * 0.72;
      const py = Math.sin(a) * r * 0.72;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-r * 0.24, r * 0.02);
    ctx.lineTo(-r * 0.05, r * 0.22);
    ctx.lineTo(r * 0.28, -r * 0.18);
    ctx.stroke();
  }
  ctx.restore();
}

function drawDeterministicStarSigil(ctx, cx, cy, size, seedStr, goldCol, mintCol) {
  const rng = makeRng(fnv1a32(seedStr));
  const half = size * 0.5;
  ctx.save();
  ctx.translate(cx, cy);

  // Outer astrolabe degree ring
  ctx.strokeStyle = goldCol;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, half, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, half * 0.84, 0, Math.PI * 2);
  ctx.stroke();

  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8;
    const r0 = i % 2 === 0 ? half * 0.80 : half * 0.86;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
    ctx.lineTo(Math.cos(a) * half, Math.sin(a) * half);
    ctx.stroke();
  }

  // Symmetric 5x5 starlight matrix inside circle
  const step = (half * 1.18) / 4;
  const activePts = [];
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 3; col++) {
      const on = (row === 2 && col === 2) || rng() > 0.38;
      if (!on) continue;
      const isMint = rng() > 0.54;
      const cols = col === 2 ? [2] : [col, 4 - col];
      for (const c of cols) {
        const px = (c - 2) * step;
        const py = (row - 2) * step;
        if (Math.hypot(px, py) > half * 0.76) continue;
        activePts.push({ px, py, isMint });
      }
    }
  }

  // Constellation threads
  ctx.lineWidth = 1.2;
  for (let i = 1; i < activePts.length; i++) {
    const a = activePts[i - 1];
    const b = activePts[i];
    if (Math.hypot(a.px - b.px, a.py - b.py) <= step * 1.55) {
      ctx.strokeStyle = a.isMint ? 'rgba(132, 240, 212, 0.45)' : 'rgba(255, 220, 148, 0.45)';
      ctx.beginPath();
      ctx.moveTo(a.px, a.py);
      ctx.lineTo(b.px, b.py);
      ctx.stroke();
    }
  }

  for (const pt of activePts) {
    if (pt.isMint) {
      ctx.fillStyle = mintCol;
      ctx.beginPath();
      ctx.arc(pt.px, pt.py, 3.3, 0, Math.PI * 2);
      ctx.fill();
    } else {
      drawFourPointStar(ctx, pt.px, pt.py, 5.2, 2.0, goldCol);
    }
  }
  ctx.restore();
}

function drawArchPath(ctx, x, y, w, h) {
  const r = w * 0.5;
  const archCenterY = y + r;
  ctx.beginPath();
  ctx.arc(x + r, archCenterY, r, Math.PI, 0, false);
  ctx.lineTo(x + w, y + h - 18);
  ctx.quadraticCurveTo(x + w, y + h, x + w - 18, y + h);
  ctx.lineTo(x + 18, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - 18);
  ctx.closePath();
}

function paintTarotCard1200x1600(canvas, resolved, glCanvas, lang = 'zh-CN') {
  const W = 1200;
  const H = 1600;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  const en = isEnLang(lang);
  const T = en ? UI_TEXT.en : UI_TEXT.zh;
  const fail = resolved.isFunnyFail;

  // 1. Deep Starry Indigo or Mischievous Alchemy Plum Backdrop
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  if (fail) {
    bg.addColorStop(0, '#170b24');
    bg.addColorStop(0.45, '#29143d');
    bg.addColorStop(1, '#12081c');
  } else {
    bg.addColorStop(0, '#0a0e24');
    bg.addColorStop(0.48, '#161e46');
    bg.addColorStop(1, '#0b1026');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle ambient nebula behind main arch
  const neb = ctx.createRadialGradient(600, 520, 40, 600, 520, 580);
  neb.addColorStop(0, fail ? 'rgba(218, 108, 255, 0.18)' : 'rgba(255, 206, 126, 0.18)');
  neb.addColorStop(0.6, fail ? 'rgba(120, 52, 168, 0.08)' : 'rgba(88, 216, 198, 0.07)');
  neb.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = neb;
  ctx.fillRect(0, 0, W, H);

  // Deterministic stardust motes
  const starRng = makeRng(fnv1a32(resolved.challengeUrl + resolved.personaTitleZh));
  for (let i = 0; i < 150; i++) {
    const sx = 46 + starRng() * (W - 92);
    const sy = 46 + starRng() * (H - 92);
    const sr = 0.7 + starRng() * 1.9;
    ctx.fillStyle = i % 5 === 0
      ? (fail ? 'rgba(228, 146, 255, 0.55)' : 'rgba(134, 244, 216, 0.55)')
      : `rgba(255, 232, 178, ${(0.18 + starRng() * 0.45).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Metallic gold-foil & accent gradients
  const foilGrad = ctx.createLinearGradient(0, 0, W, H);
  if (fail) {
    foilGrad.addColorStop(0, '#b57edc');
    foilGrad.addColorStop(0.28, '#ffd596');
    foilGrad.addColorStop(0.55, '#d78ef0');
    foilGrad.addColorStop(0.82, '#ffe8b8');
    foilGrad.addColorStop(1, '#945cb8');
  } else {
    foilGrad.addColorStop(0, '#9e6f2b');
    foilGrad.addColorStop(0.25, '#ffe5a3');
    foilGrad.addColorStop(0.5, '#c99240');
    foilGrad.addColorStop(0.76, '#fff1c4');
    foilGrad.addColorStop(1, '#8d5f22');
  }
  const accentMint = fail ? '#e09eff' : '#84f0d4';

  // 2. Outer Double Brass Frame & Corner Moon-Phase Gear Filigree
  ctx.save();
  ctx.strokeStyle = foilGrad;
  ctx.lineWidth = 4.5;
  roundRectPath(ctx, 32, 32, W - 64, H - 64, 28);
  ctx.stroke();

  ctx.lineWidth = 1.8;
  roundRectPath(ctx, 50, 50, W - 100, H - 100, 20);
  ctx.stroke();

  // Funny-fail playful alchemical crack zig-zags on inner frame
  if (fail) {
    ctx.strokeStyle = 'rgba(228, 138, 255, 0.52)';
    ctx.lineWidth = 2;
    const cracks = [
      [[50, 240], [74, 256], [62, 276], [88, 294]],
      [[W - 50, 410], [W - 78, 428], [W - 64, 446], [W - 92, 462]],
      [[50, 1140], [76, 1126], [68, 1152]],
    ];
    for (const pts of cracks) {
      ctx.beginPath();
      pts.forEach(([px, py], idx) => (idx ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
      ctx.stroke();
    }
  }
  ctx.restore();

  drawCornerMoonGear(ctx, 74, 74, 28, foilGrad, '#ffe4a0', 0);
  drawCornerMoonGear(ctx, W - 74, 74, 28, foilGrad, '#ffe4a0', 1);
  drawCornerMoonGear(ctx, 74, H - 74, 28, foilGrad, '#ffe4a0', 2);
  drawCornerMoonGear(ctx, W - 74, H - 74, 28, foilGrad, '#ffe4a0', 3);

  // 3. Top Roman Numeral Nameplate Cartouche (y = 54..114)
  const plaqueW = 470;
  const plaqueH = 54;
  const plaqueX = (W - plaqueW) / 2;
  const plaqueY = 58;
  roundRectPath(ctx, plaqueX, plaqueY, plaqueW, plaqueH, 27);
  ctx.fillStyle = fail ? 'rgba(38, 18, 56, 0.94)' : 'rgba(16, 20, 48, 0.94)';
  ctx.fill();
  ctx.strokeStyle = foilGrad;
  ctx.lineWidth = 2.4;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 22px "Songti SC", "Noto Serif SC", Georgia, serif';
  ctx.fillStyle = '#ffe9b6';
  const romanBanner = en
    ? `✦  ${resolved.romanNum}  ✦`
    : `✦  ${resolved.romanNum} · ${resolved.arcanaZh}  ✦`;
  ctx.fillText(romanBanner, W / 2, plaqueY + plaqueH / 2 + 1, plaqueW - 32);

  // 4. Upper 52% Grand Astrolabe Arch Window (x = 116..1084, y = 134..922)
  const archX = 116;
  const archY = 136;
  const archW = 968;
  const archH = 784;
  const archR = archW / 2;
  const domeCY = archY + archR;

  // Outer engraved degree ticks around dome arch
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 222, 158, 0.34)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(W / 2, domeCY, archR + 16, Math.PI, 0, false);
  ctx.stroke();
  ctx.strokeStyle = foilGrad;
  ctx.globalAlpha = .84;
  for (const side of [-1, 1]) {
    const edge = W / 2 + side * (archR + 29);
    ctx.beginPath();
    ctx.arc(W / 2, domeCY, archR + 29, side < 0 ? Math.PI : 1.63 * Math.PI, side < 0 ? 1.37 * Math.PI : 2 * Math.PI);
    ctx.stroke();
    for (let i = 0; i <= 4; i++) {
      const a = i * .29;
      drawFourPointStar(ctx, W / 2 + side * (archR + 29) * Math.cos(a),
        domeCY - (archR + 29) * Math.sin(a), i % 2 ? 4 : 8, 1.9, i % 2 ? accentMint : '#ffdf91');
    }
    ctx.fillStyle = foilGrad;
    ctx.fillRect(edge - .8, domeCY + 18, 1.6, archH - archR - 36);
    drawFourPointStar(ctx, edge, archY + archH, 9, 3, '#ffdf91');
  }
  for (let i = 0; i <= 36; i++) {
    const a = Math.PI + (i * Math.PI) / 36;
    const r0 = archR + 6;
    const r1 = archR + (i % 3 === 0 ? 16 : 11);
    ctx.beginPath();
    ctx.moveTo(W / 2 + Math.cos(a) * r0, domeCY + Math.sin(a) * r0);
    ctx.lineTo(W / 2 + Math.cos(a) * r1, domeCY + Math.sin(a) * r1);
    ctx.stroke();
  }
  ctx.restore();

  // Clip 3D WebGL Ship + Diorama inside Grand Arch
  ctx.save();
  drawArchPath(ctx, archX, archY, archW, archH);
  ctx.clip();

  drawSourceCanvasCropped(ctx, glCanvas, archX, archY, archW, archH, fail ? 'aurora' : 'dawn', fail);

  // Soft gold-foil inner edge feathering inside the arch
  const innerFeather = ctx.createRadialGradient(W / 2, archY + archH * 0.48, archW * 0.28, W / 2, archY + archH * 0.5, archH * 0.72);
  innerFeather.addColorStop(0, 'rgba(0, 0, 0, 0)');
  innerFeather.addColorStop(0.76, 'rgba(14, 12, 34, 0.16)');
  innerFeather.addColorStop(1, fail ? 'rgba(34, 14, 48, 0.74)' : 'rgba(12, 14, 36, 0.72)');
  ctx.fillStyle = innerFeather;
  ctx.fillRect(archX, archY, archW, archH);

  const bottomFade = ctx.createLinearGradient(0, archY + archH - 135, 0, archY + archH);
  bottomFade.addColorStop(0, 'rgba(12, 14, 36, 0)');
  bottomFade.addColorStop(1, fail ? 'rgba(26, 12, 40, 0.88)' : 'rgba(12, 15, 36, 0.88)');
  ctx.fillStyle = bottomFade;
  ctx.fillRect(archX, archY + archH - 135, archW, 135);
  ctx.restore();

  // Double gold-foil arch stroke
  ctx.save();
  drawArchPath(ctx, archX, archY, archW, archH);
  ctx.strokeStyle = foilGrad;
  ctx.lineWidth = 4;
  ctx.stroke();

  drawArchPath(ctx, archX + 9, archY + 9, archW - 18, archH - 18);
  ctx.strokeStyle = 'rgba(255, 236, 190, 0.36)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.restore();

  // Star rating & awakened organs badge resting at the base of the arch
  const starStr = '★'.repeat(resolved.stars) + '☆'.repeat(Math.max(0, 3 - resolved.stars));
  const organBadgeText = `${starStr}   ·   ${T.organsAwakened(resolved.organsCount)}`;
  const obW = 390;
  const obH = 44;
  roundRectPath(ctx, (W - obW) / 2, archY + archH - 58, obW, obH, 22);
  ctx.fillStyle = 'rgba(15, 16, 40, 0.86)';
  ctx.fill();
  ctx.strokeStyle = foilGrad;
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.font = '800 20px "PingFang SC", "Noto Sans SC", system-ui, sans-serif';
  ctx.fillStyle = '#ffe39b';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(organBadgeText, W / 2, archY + archH - 36);

  // 5. Middle Persona Title & Representative Masterpiece Scroll (y = 936..1262)
  const mainTitle = en ? resolved.personaTitleEn : `「 ${resolved.personaTitleZh} 」`;
  const subTitle = en
    ? `${resolved.personaTitleZh}  ·  ${resolved.subtitleEn}`
    : `${resolved.personaTitleEn}  ·  ${resolved.subtitleZh}`;

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.font = en
    ? '900 42px Georgia, "Noto Serif SC", serif'
    : '900 50px "Songti SC", "STSong", "Noto Serif SC", serif';
  ctx.fillStyle = '#fff3d1';
  ctx.shadowColor = fail ? 'rgba(208, 102, 255, 0.42)' : 'rgba(255, 184, 77, 0.42)';
  ctx.shadowBlur = 18;
  ctx.fillText(mainTitle, W / 2, 978, 964);
  ctx.shadowBlur = 0;

  ctx.font = '600 19px "PingFang SC", "Noto Sans SC", system-ui, sans-serif';
  ctx.fillStyle = accentMint;
  ctx.fillText(subTitle, W / 2, 1017, 960);

  // Parchment / Velvet Masterpiece Quote Scroll (x = 116..1084, y = 1042..1256)
  const scX = 116;
  const scY = 1042;
  const scW = 968;
  const scH = 214;

  const scGrad = ctx.createLinearGradient(scX, scY, scX, scY + scH);
  if (fail) {
    scGrad.addColorStop(0, 'rgba(48, 24, 68, 0.92)');
    scGrad.addColorStop(1, 'rgba(31, 15, 46, 0.95)');
  } else {
    scGrad.addColorStop(0, '#fdf3dc');
    scGrad.addColorStop(0.5, '#f5e3bc');
    scGrad.addColorStop(1, '#ead09e');
  }
  roundRectPath(ctx, scX, scY, scW, scH, 18);
  ctx.fillStyle = scGrad;
  ctx.fill();
  ctx.strokeStyle = foilGrad;
  ctx.lineWidth = 2.6;
  ctx.stroke();

  // Quote scroll inner filigree corners
  ctx.save();
  ctx.strokeStyle = fail ? 'rgba(228, 166, 255, 0.34)' : 'rgba(168, 114, 42, 0.36)';
  ctx.lineWidth = 1.4;
  roundRectPath(ctx, scX + 12, scY + 10, scW - 24, scH - 20, 12);
  ctx.stroke();
  for (const [fx, fy] of [[scX + 24, scY + 22], [scX + scW - 24, scY + 22], [scX + 24, scY + scH - 22], [scX + scW - 24, scY + scH - 22]]) {
    drawFourPointStar(ctx, fx, fy, 5, 1.8, fail ? 'rgba(230, 170, 255, 0.65)' : 'rgba(176, 118, 38, 0.62)');
  }
  ctx.restore();

  // Left & right brass scroll spindles
  for (const rx of [scX - 8, scX + scW - 8]) {
    roundRectPath(ctx, rx, scY + 14, 16, scH - 28, 7);
    ctx.fillStyle = foilGrad;
    ctx.fill();
  }

  // Quote typography inside scroll (with automatic 2nd-line 5-slot craft highlight when single-line ticket/quote is concise)
  const rawLines = resolved.quoteText.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  const looksLikePoem = rawLines.length >= 2 && rawLines.length <= 4 && rawLines.every(l => l.length <= 22);
  ctx.fillStyle = fail ? '#fbeaff' : '#332012';
  if (looksLikePoem) {
    ctx.font = '800 31px "Songti SC", "STSong", "Noto Serif SC", Georgia, serif';
    const lineGap = rawLines.length > 3 ? 42 : 48;
    const startY = scY + scH / 2 - ((rawLines.length - 1) * lineGap) / 2 + 10;
    rawLines.forEach((ln, idx) => {
      ctx.fillText(ln, W / 2 - 28, startY + idx * lineGap, scW - 196);
    });
  } else {
    ctx.font = '700 24.5px "Songti SC", "PingFang SC", "Noto Serif SC", serif';
    const textWidth = scW - 196;
    const wrapped = wrapMixedLines(ctx, resolved.quoteText, textWidth, 4);
    if (rawLines.length === 1 && wrapped.length === 1) {
      const primaryLine = rawLines[0];
      const highlightSub = resolved.equippedCards.map(card => en ? card.en : card.zh).join(' · ');

      ctx.font = '800 26px "Songti SC", "PingFang SC", "Noto Serif SC", Georgia, serif';
      ctx.fillStyle = fail ? '#fbeaff' : '#2d1b0e';
      ctx.fillText(primaryLine, W / 2 - 28, scY + 84, textWidth);
      const divY = scY + 112;
      ctx.save();
      ctx.strokeStyle = fail ? 'rgba(232, 170, 255, 0.36)' : 'rgba(168, 114, 42, 0.38)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(W / 2 - 176, divY);
      ctx.lineTo(W / 2 - 30, divY);
      ctx.moveTo(W / 2 - 2, divY);
      ctx.lineTo(W / 2 + 144, divY);
      ctx.stroke();
      drawFourPointStar(ctx, W / 2 - 16, divY, 4.5, 1.6, fail ? 'rgba(236, 178, 255, 0.8)' : 'rgba(176, 118, 38, 0.78)');
      ctx.restore();

      ctx.font = en
        ? '700 18.5px Georgia, "PingFang SC", serif'
        : '700 20px "Songti SC", "PingFang SC", "Noto Serif SC", serif';
      ctx.fillStyle = fail ? 'rgba(242, 206, 255, 0.92)' : '#684422';
      ctx.fillText(highlightSub, W / 2 - 28, divY + 42, textWidth);
    } else {
      const lineGap = 40;
      const startY = scY + scH / 2 - ((wrapped.length - 1) * lineGap) / 2 + 8;
      wrapped.forEach((ln, idx) => {
        ctx.fillText(ln, W / 2 - 28, startY + idx * lineGap, textWidth);
      });
    }
  }

  // Vermilion / Alchemical Square Artist Chop Stamp on right side of scroll
  const chopX = scX + scW - 102;
  const chopY = scY + scH - 96;
  ctx.save();
  ctx.translate(chopX + 34, chopY + 34);
  ctx.rotate(fail ? -0.11 : 0.05);
  roundRectPath(ctx, -34, -34, 68, 68, 8);
  ctx.strokeStyle = fail ? '#e88cff' : '#b9372c';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = fail ? 'rgba(220, 110, 255, 0.14)' : 'rgba(185, 55, 44, 0.10)';
  ctx.fill();
  roundRectPath(ctx, -29, -29, 58, 58, 5);
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.save();
  ctx.clip();
  ctx.globalAlpha = .18;
  ctx.fillStyle = ctx.strokeStyle;
  for (let i = 0; i < 110; i++) {
    ctx.fillRect(starRng() * 58 - 29, starRng() * 58 - 29, 1.5, .9);
  }
  ctx.restore();
  ctx.font = '900 19px "Songti SC", "Noto Serif SC", serif';
  ctx.fillStyle = fail ? '#efb2ff' : '#b9372c';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const chopTxt = fail ? T.failChop : T.sealChop;
  if (chopTxt.length === 4 && !en) {
    ctx.fillText(chopTxt.slice(0, 2), 0, -11);
    ctx.fillText(chopTxt.slice(2, 4), 0, 13);
  } else {
    ctx.font = '900 13px Georgia, serif';
    ctx.fillText(chopTxt, 0, 1, 54);
  }
  ctx.restore();

  // 6. Lower 5-Slot Arcana Emblems (y = 1276..1404)
  const slotStartX = 116;
  const slotAreaW = 968;
  const slotGap = slotAreaW / 5;
  resolved.equippedCards.slice(0, 5).forEach((card, i) => {
    const cx = slotStartX + slotGap * (i + 0.5);
    const cy = 1326;
    const rad = 38;

    // Medallion circle
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.fillStyle = fail ? '#301739' : '#0c3537';
    ctx.fill();
    ctx.strokeStyle = foilGrad;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, rad - 5, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,225,152,.45)';
    ctx.lineWidth = 1;
    ctx.stroke();
    drawSlotVectorIcon(ctx, card.kind, cx, cy, rad - 3, '#fff1c5', accentMint);

    // Slot label pill
    ctx.font = '700 17px "PingFang SC", "Noto Sans SC", system-ui, sans-serif';
    ctx.fillStyle = '#f6e9cc';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    const lbl = en ? card.en : card.zh;
    ctx.fillText(lbl, cx, cy + rad + 28, slotGap - 14);
  });

  // 7. Footer Provenance, 30-Step Loss Sparkline & Deterministic Star-Sigil Matrix (y = 1416..1538)
  const ftX = 116;
  const ftY = 1418;
  const ftW = 968;
  const ftH = 118;
  roundRectPath(ctx, ftX, ftY, ftW, ftH, 18);
  ctx.fillStyle = 'rgba(10, 12, 30, 0.82)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 218, 152, 0.32)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Left: Brand & Loss Sparkline
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.font = '900 24px "Songti SC", "Noto Serif SC", Georgia, serif';
  ctx.fillStyle = '#ffe7b0';
  ctx.fillText(T.brandZh, ftX + 24, ftY + 38);

  const shortUrl = resolved.challengeUrl.replace(/^[a-z]+:\/\/+/i, '');
  let clippedUrl = shortUrl;
  if (clippedUrl.length > 44) {
    const hashPos = clippedUrl.indexOf('#challenge=');
    if (hashPos > 0) {
      const hostPart = hashPos > 18 ? (clippedUrl.slice(0, 18) + '…') : clippedUrl.slice(0, hashPos);
      const remain = Math.max(18, 43 - hostPart.length);
      const hashPart = clippedUrl.slice(hashPos);
      clippedUrl = `${hostPart}${hashPart.slice(0, remain)}${hashPart.length > remain ? '…' : ''}`;
    } else {
      clippedUrl = clippedUrl.slice(0, 43) + '…';
    }
  }
  ctx.font = '600 15px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillStyle = 'rgba(218, 212, 238, 0.84)';
  ctx.fillText(clippedUrl, ftX + 24, ftY + 66);

  // Mini 30-step train/val Loss sparkline
  const spX = ftX + 24;
  const spY = ftY + 78;
  const spW = 240;
  const spH = 26;
  ctx.strokeStyle = 'rgba(255, 224, 166, 0.16)';
  ctx.lineWidth = 1;
  roundRectPath(ctx, spX, spY, spW, spH, 6);
  ctx.stroke();

  const hist = resolved.lossHistory;
  const plotCurve = (key, color, dashed = false) => {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    if (dashed) ctx.setLineDash([4, 3]);
    ctx.beginPath();
    hist.forEach((pt, idx) => {
      const u = idx / Math.max(1, hist.length - 1);
      const v = clamp((Number(pt[key]) || 0.2) / 1.35, 0.06, 0.96);
      const px = spX + 6 + u * (spW - 12);
      const pyLoss = spY + spH - 4 - v * (spH - 8);
      if (idx === 0) ctx.moveTo(px, pyLoss);
      else ctx.lineTo(px, pyLoss);
    });
    ctx.stroke();
    ctx.restore();
  };
  plotCurve('trainLoss', '#ffd67c', false);
  plotCurve('valLoss', fail ? '#ff7c98' : '#7ef0cf', true);

  ctx.font = '700 13.5px "PingFang SC", "Noto Sans SC", sans-serif';
  ctx.fillStyle = 'rgba(255, 226, 172, 0.78)';
  ctx.fillText(resolved.isExampleCurve ? T.exampleCurve : T.lossLabel, spX + spW + 12, spY + 18);

  // Right: Deterministic Star-Matrix Sigil + Label
  const sigilR = 92;
  const sigilCX = ftX + ftW - 70;
  const sigilCY = ftY + ftH / 2;
  ctx.textAlign = 'right';
  ctx.font = '700 15px "PingFang SC", "Noto Sans SC", sans-serif';
  ctx.fillStyle = accentMint;
  ctx.fillText(T.reproLabel, sigilCX - 62, ftY + 52);

  const hashHex = fnv1a32(resolved.challengeUrl).toString(16).toUpperCase().padStart(8, '0');
  ctx.font = '700 14px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillStyle = 'rgba(255, 232, 182, 0.85)';
  ctx.fillText(`SIG · #${hashHex}`, sigilCX - 62, ftY + 76);

  drawDeterministicStarSigil(ctx, sigilCX, sigilCY, sigilR, resolved.challengeUrl, '#ffe29c', accentMint);
}

// ==================== Main Studio Factory ====================

export function createPhotoAndTarotStudio(options = {}) {
  const {
    container = typeof document !== 'undefined' ? document.body : null,
    renderer = null,
    renderPipeline = null,
    dioramaManager = null,
    getRenderFrame = null,
    setPhotoFilter = null,
    setSceneLabelsVisible = null,
    setCameraPreset = null,
    getLang = () => 'zh-CN',
    getSnapshot = null,
    getGameSnapshot = null,
    onVisibilityChange = null,
    onEnterPhoto = null,
    onExitPhoto = null,
    audio = null,
    bindShortcut = true,
  } = options;

  let photoOpen = false;
  let previewOpen = false;
  let tarotOpen = false;
  let activeAspectId = '16:9';
  let activeFilterId = 'none';
  let activePresetIdx = 0;
  let lastWallpaperDataUrl = '';
  let lastTarotDataUrl = '';
  let lastTarotSpec = null;
  let lastToggleTs = 0;
  let toastTimer = null;
  let wpToastTimer = null;

  const readSnapshot = () => {
    const fn = getSnapshot || getGameSnapshot;
    try {
      return (typeof fn === 'function' ? fn() : {}) || {};
    } catch (_) {
      return {};
    }
  };

  const readSourceCanvas = () => {
    if (renderer?.domElement) return renderer.domElement;
    if (typeof document !== 'undefined') {
      return document.querySelector('#stage canvas') || document.querySelector('canvas');
    }
    return null;
  };

  const renderLiveFrame = () => {
    if (typeof getRenderFrame === 'function') getRenderFrame();
    else renderPipeline?.render?.(0);
  };

  const syncFilterToEngine = (filterId) => {
    const isTilt = filterId === 'tiltshift';
    try {
      setPhotoFilter?.(filterId, isTilt);
    } catch (_) {}
    try {
      renderPipeline?.setPhotoFilter?.(filterId);
      renderPipeline?.setTiltShift?.(isTilt, 0.5);
    } catch (_) {}
  };

  const syncLabelsVisible = (visible) => {
    try {
      setSceneLabelsVisible?.(visible);
    } catch (_) {}
    try {
      dioramaManager?.setLabelsVisible?.(visible);
    } catch (_) {}
  };

  function captureSceneFrame() {
    const capture = document.createElement('canvas');
    const hideLabels = !photoOpen;
    let redrawLive = false;
    try {
      if (hideLabels) syncLabelsVisible(false);
      if (renderPipeline?.captureFrame?.(capture)) return capture;

      const live = readSourceCanvas();
      if (!live || live.width < 4 || live.height < 4) return null;
      capture.width = live.width;
      capture.height = live.height;
      const ctx = capture.getContext('2d');
      if (!ctx) return null;
      // The direct renderer can copy and restore within the same browser task.
      redrawLive = hideLabels;
      renderLiveFrame();
      ctx.drawImage(live, 0, 0);
      return capture;
    } catch (_) {
      return null;
    } finally {
      if (hideLabels) syncLabelsVisible(true);
      if (redrawLive) {
        try {
          renderLiveFrame();
        } catch (_) {}
      }
    }
  }

  const notifyVisibility = (isOpen) => {
    try {
      onVisibilityChange?.(isOpen);
    } catch (_) {}
    try {
      if (isOpen) onEnterPhoto?.();
      else onExitPhoto?.();
    } catch (_) {}
  };

  // ---------- Build DOM Elements ----------
  const hasDOM = typeof document !== 'undefined' && Boolean(container);
  let rootEl = null;
  let frameEl = null;
  let vfBadgeEl = null;
  let hintEl = null;
  let mintTarotTopBtn = null;
  let exitTopBtn = null;
  let grpAspectLbl = null;
  let grpFilterLbl = null;
  let grpCameraLbl = null;
  let shutterBtn = null;
  let flashEl = null;

  let wpModalEl = null;
  let wpKickerEl = null;
  let wpHeadingEl = null;
  let wpImgEl = null;
  let wpMetaEl = null;
  let wpSaveBtn = null;
  let wpBackBtn = null;
  let wpToastEl = null;

  let tarotModalEl = null;
  let tarotKickerEl = null;
  let tarotHeadingEl = null;
  let tarotTiltEl = null;
  let tarotImgEl = null;
  let tarotMetaEl = null;
  let tarotSaveBtn = null;
  let tarotCopyBtn = null;
  let tarotToastEl = null;

  const aspectBtns = new Map();
  const filterBtns = new Map();
  const presetBtns = new Map();

  function el(tag, className, parent) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (parent) parent.appendChild(node);
    return node;
  }

  function updateViewfinderBox() {
    if (!frameEl || typeof window === 'undefined') return;
    const vw = window.innerWidth || 1280;
    const vh = window.innerHeight || 720;
    const aspect = ASPECT_OPTIONS.find(a => a.id === activeAspectId) || ASPECT_OPTIONS[0];
    const padX = Math.min(44, vw * 0.035);
    const padTop = Math.min(62, vh * 0.075);
    const padBot = Math.min(98, vh * 0.13);
    const availW = Math.max(160, vw - padX * 2);
    const availH = Math.max(160, vh - padTop - padBot);

    let boxW = availW;
    let boxH = boxW / aspect.ratio;
    if (boxH > availH) {
      boxH = availH;
      boxW = boxH * aspect.ratio;
    }
    const left = Math.round((vw - boxW) / 2);
    const top = Math.round(padTop + (availH - boxH) / 2);
    frameEl.style.left = `${left}px`;
    frameEl.style.top = `${top}px`;
    frameEl.style.width = `${Math.round(boxW)}px`;
    frameEl.style.height = `${Math.round(boxH)}px`;

    if (vfBadgeEl) {
      const en = isEnLang(getLang());
      vfBadgeEl.textContent = `${en ? aspect.badgeEn : aspect.badgeZh} · ${aspect.w}×${aspect.h}`;
    }
  }

  function selectAspect(aspectId) {
    if (!ASPECT_OPTIONS.some(a => a.id === aspectId)) return;
    activeAspectId = aspectId;
    aspectBtns.forEach((btn, id) => {
      const active = id === aspectId;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
    updateViewfinderBox();
  }

  function selectFilter(filterId) {
    if (!FILTER_OPTIONS.some(f => f.id === filterId)) return;
    activeFilterId = filterId;
    if (rootEl) rootEl.dataset.filter = filterId;
    filterBtns.forEach((btn, id) => {
      const active = id === filterId;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
    if (photoOpen) syncFilterToEngine(filterId);
  }

  function selectCameraPreset(presetIdx) {
    activePresetIdx = presetIdx;
    presetBtns.forEach((btn, idx) => {
      btn.classList.toggle('is-active', idx === presetIdx);
    });
    try {
      setCameraPreset?.(presetIdx);
    } catch (_) {}
  }

  function captureWallpaperDataUrl(customOpts = {}) {
    if (typeof document === 'undefined') return '';
    const aspectId = customOpts.aspectId || activeAspectId;
    const filterId = customOpts.filterId || activeFilterId;
    const aspect = ASPECT_OPTIONS.find(a => a.id === aspectId) || ASPECT_OPTIONS[0];
    const snap = readSnapshot();
    const lang = customOpts.lang || getLang();

    const outCanvas = document.createElement('canvas');
    outCanvas.width = aspect.w;
    outCanvas.height = aspect.h;
    const ctx = outCanvas.getContext('2d');

    drawSourceCanvasCropped(ctx, captureSceneFrame(), 0, 0, aspect.w, aspect.h, filterId, false);
    applyCanvasFilmGrading(ctx, aspect.w, aspect.h, filterId);
    drawWallpaperFrameAndSeal(ctx, aspect.w, aspect.h, {
      destKey: customOpts.destKey || snap.destKey || 'island-1',
      lang,
    });

    lastWallpaperDataUrl = outCanvas.toDataURL('image/png');
    return lastWallpaperDataUrl;
  }

  function triggerFlashEffect() {
    if (!flashEl || globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    flashEl.classList.add('is-flashing');
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        if (flashEl) flashEl.classList.remove('is-flashing');
      });
    });
  }

  function handleShutterClick() {
    try {
      audio?.cameraShutter?.();
    } catch (_) {}
    triggerFlashEffect();
    const dataUrl = captureWallpaperDataUrl();
    const aspect = ASPECT_OPTIONS.find(a => a.id === activeAspectId) || ASPECT_OPTIONS[0];
    const filter = FILTER_OPTIONS.find(f => f.id === activeFilterId) || FILTER_OPTIONS[0];
    const en = isEnLang(getLang());
    if (wpImgEl) wpImgEl.src = dataUrl;
    if (wpMetaEl) {
      wpMetaEl.textContent = `${en ? aspect.badgeEn : aspect.badgeZh} · ${aspect.w} × ${aspect.h} PNG · ${en ? filter.en : filter.zh}`;
    }
    if (wpToastEl) wpToastEl.classList.remove('is-visible');
    if (wpModalEl) {
      previewOpen = true;
      wpModalEl.classList.add('is-open');
      wpModalEl.setAttribute('aria-hidden', 'false');
      wpSaveBtn?.focus?.({ preventScroll: true });
    }
  }

  function closeWallpaperPreview() {
    previewOpen = false;
    if (wpModalEl) {
      wpModalEl.classList.remove('is-open');
      wpModalEl.setAttribute('aria-hidden', 'true');
    }
  }

  function renderTarotPosterDataUrl(spec = {}) {
    if (typeof document === 'undefined') return '';
    const lang = spec?.lang || getLang();
    const snap = readSnapshot();
    const resolved = resolveTarotSpec(spec || {}, snap, lang);
    lastTarotSpec = resolved;

    const canvas = document.createElement('canvas');
    paintTarotCard1200x1600(canvas, resolved, captureSceneFrame(), lang);
    lastTarotDataUrl = canvas.toDataURL('image/png');
    return lastTarotDataUrl;
  }

  function openTarotPosterModal(spec = {}) {
    try {
      audio?.tarotMint?.();
    } catch (_) {}
    const dataUrl = renderTarotPosterDataUrl(spec);
    if (!tarotModalEl) return dataUrl;
    if (tarotImgEl) tarotImgEl.src = dataUrl;
    if (tarotToastEl) tarotToastEl.classList.remove('is-visible');
    tarotOpen = true;
    tarotModalEl.classList.add('is-open');
    tarotModalEl.setAttribute('aria-hidden', 'false');
    tarotSaveBtn?.focus?.({ preventScroll: true });
    return dataUrl;
  }

  function closeTarotPosterModal() {
    tarotOpen = false;
    if (tarotModalEl) {
      tarotModalEl.classList.remove('is-open');
      tarotModalEl.setAttribute('aria-hidden', 'true');
    }
    if (tarotTiltEl) {
      tarotTiltEl.style.transform = 'none';
    }
  }

  function enterPhotoMode() {
    if (photoOpen) return;
    photoOpen = true;
    lastToggleTs = performance.now();
    syncLabelsVisible(false);
    syncFilterToEngine(activeFilterId);
    notifyVisibility(true);
    if (rootEl) {
      rootEl.dataset.filter = activeFilterId;
      rootEl.classList.add('is-open');
      rootEl.setAttribute('aria-hidden', 'false');
    }
    updateViewfinderBox();
  }

  function exitPhotoMode() {
    if (!photoOpen) return;
    photoOpen = false;
    lastToggleTs = performance.now();
    closeWallpaperPreview();
    syncFilterToEngine('none');
    syncLabelsVisible(true);
    notifyVisibility(false);
    if (rootEl) {
      rootEl.classList.remove('is-open');
      rootEl.setAttribute('aria-hidden', 'true');
    }
  }

  function togglePhotoMode() {
    const now = performance.now();
    if (now - lastToggleTs < 45) return photoOpen;
    if (photoOpen) exitPhotoMode();
    else enterPhotoMode();
    return photoOpen;
  }

  function refreshLanguage() {
    if (!hasDOM) return;
    const en = isEnLang(getLang());
    const T = en ? UI_TEXT.en : UI_TEXT.zh;

    if (hintEl) hintEl.textContent = T.dragHint;
    if (mintTarotTopBtn) mintTarotTopBtn.textContent = T.mintTarot;
    if (exitTopBtn) exitTopBtn.textContent = T.exitPhoto;
    if (grpAspectLbl) grpAspectLbl.textContent = T.grpAspect;
    if (grpFilterLbl) grpFilterLbl.textContent = T.grpFilter;
    if (grpCameraLbl) grpCameraLbl.textContent = T.grpCamera;
    if (shutterBtn) {
      shutterBtn.title = T.shutterTitle;
      shutterBtn.setAttribute('aria-label', T.shutterTitle);
    }

    ASPECT_OPTIONS.forEach(a => {
      const btn = aspectBtns.get(a.id);
      if (btn) btn.textContent = en ? a.en : a.zh;
    });
    FILTER_OPTIONS.forEach(f => {
      const btn = filterBtns.get(f.id);
      if (btn) btn.textContent = en ? f.en : f.zh;
    });
    CAMERA_PRESETS.forEach(p => {
      const btn = presetBtns.get(p.idx);
      if (btn) btn.textContent = en ? p.en : p.zh;
    });

    if (wpKickerEl) wpKickerEl.textContent = T.wpKicker;
    if (wpHeadingEl) wpHeadingEl.textContent = T.wpHeading;
    if (wpImgEl) wpImgEl.alt = T.wpHeading;
    if (wpSaveBtn) wpSaveBtn.textContent = T.wpSave;
    if (wpBackBtn) wpBackBtn.textContent = T.wpBack;

    if (tarotKickerEl) tarotKickerEl.textContent = T.tarotKicker;
    if (tarotHeadingEl) tarotHeadingEl.textContent = T.tarotHeading;
    if (tarotImgEl) tarotImgEl.alt = T.tarotHeading;
    if (tarotMetaEl) tarotMetaEl.textContent = T.tarotMeta;
    if (tarotSaveBtn) tarotSaveBtn.textContent = T.tarotSave;
    if (tarotCopyBtn) tarotCopyBtn.textContent = T.tarotCopy;

    updateViewfinderBox();
  }

  // ---------- Mount UI if DOM exists ----------
  const onWindowResize = () => {
    if (photoOpen) updateViewfinderBox();
  };

  const onWindowKeyDown = (e) => {
    if (!e || e.defaultPrevented) return;
    const tag = (e.target?.tagName || '').toLowerCase();
    const editing = tag === 'input' || tag === 'textarea' || tag === 'select' || e.target?.isContentEditable;
    if (e.key === 'Escape') {
      if (tarotOpen) {
        e.preventDefault();
        closeTarotPosterModal();
        return;
      }
      if (previewOpen) {
        e.preventDefault();
        closeWallpaperPreview();
        return;
      }
      if (photoOpen) {
        e.preventDefault();
        exitPhotoMode();
      }
      return;
    }
    if (!bindShortcut || editing || e.metaKey || e.ctrlKey || e.altKey || e.repeat ||
        document.querySelector('.tc-card-back-modal.is-open:not([inert])')) return;
    if ((e.key === 'p' || e.key === 'P') && !tarotOpen && !previewOpen) {
      e.preventDefault();
      togglePhotoMode();
    }
  };

  if (hasDOM) {
    rootEl = el('div', 'tc-photo-root', container);
    rootEl.dataset.filter = activeFilterId;
    rootEl.setAttribute('aria-hidden', 'true');

    el('div', 'tc-photo-fx-layer', rootEl);
    el('div', 'tc-photo-tilt-top', rootEl);
    el('div', 'tc-photo-tilt-bottom', rootEl);

    frameEl = el('div', 'tc-photo-frame', rootEl);
    el('div', 'tc-vf-grid-h1', frameEl);
    el('div', 'tc-vf-grid-h2', frameEl);
    el('div', 'tc-vf-grid-v1', frameEl);
    el('div', 'tc-vf-grid-v2', frameEl);
    el('div', 'tc-vf-center', frameEl);
    el('div', 'tc-vf-corner tl', frameEl);
    el('div', 'tc-vf-corner tr', frameEl);
    el('div', 'tc-vf-corner bl', frameEl);
    el('div', 'tc-vf-corner br', frameEl);
    vfBadgeEl = el('div', 'tc-vf-badge', frameEl);

    const topBar = el('div', 'tc-photo-top', rootEl);
    hintEl = el('div', 'tc-photo-hint', topBar);
    const topActions = el('div', 'tc-photo-top-actions', topBar);
    mintTarotTopBtn = el('button', 'tc-photo-pill-btn gold', topActions);
    mintTarotTopBtn.type = 'button';
    mintTarotTopBtn.addEventListener('click', () => openTarotPosterModal());

    exitTopBtn = el('button', 'tc-photo-pill-btn', topActions);
    exitTopBtn.type = 'button';
    exitTopBtn.addEventListener('click', () => exitPhotoMode());

    const barEl = el('div', 'tc-photo-bar', rootEl);

    // Aspect group
    const grpA = el('div', 'tc-photo-group', barEl);
    grpAspectLbl = el('span', 'tc-photo-group-label', grpA);
    ASPECT_OPTIONS.forEach(a => {
      const btn = el('button', 'tc-photo-chip' + (a.id === activeAspectId ? ' is-active' : ''), grpA);
      btn.type = 'button';
      btn.setAttribute('aria-pressed', String(a.id === activeAspectId));
      btn.addEventListener('click', () => selectAspect(a.id));
      aspectBtns.set(a.id, btn);
    });

    el('div', 'tc-photo-divider', barEl);

    // Filter group
    const grpF = el('div', 'tc-photo-group', barEl);
    grpFilterLbl = el('span', 'tc-photo-group-label', grpF);
    FILTER_OPTIONS.forEach(f => {
      const btn = el('button', 'tc-photo-chip' + (f.id === activeFilterId ? ' is-active' : ''), grpF);
      btn.type = 'button';
      btn.setAttribute('aria-pressed', String(f.id === activeFilterId));
      btn.addEventListener('click', () => selectFilter(f.id));
      filterBtns.set(f.id, btn);
    });

    el('div', 'tc-photo-divider', barEl);

    // Camera preset group
    const grpC = el('div', 'tc-photo-group', barEl);
    grpCameraLbl = el('span', 'tc-photo-group-label', grpC);
    CAMERA_PRESETS.forEach(p => {
      const btn = el('button', 'tc-photo-chip' + (p.idx === activePresetIdx ? ' is-active' : ''), grpC);
      btn.type = 'button';
      btn.addEventListener('click', () => selectCameraPreset(p.idx));
      presetBtns.set(p.idx, btn);
    });

    el('div', 'tc-photo-divider', barEl);

    // Shutter wrap
    const shutterWrap = el('div', 'tc-shutter-wrap', barEl);
    shutterBtn = el('button', 'tc-shutter-btn', shutterWrap);
    shutterBtn.type = 'button';
    shutterBtn.innerHTML = SVG_APERTURE;
    shutterBtn.addEventListener('click', handleShutterClick);

    // Flash overlay
    flashEl = el('div', 'tc-photo-flash', container);

    // Wallpaper Preview Modal
    wpModalEl = el('div', 'tc-photo-preview-modal', container);
    wpModalEl.setAttribute('aria-hidden', 'true');
    wpModalEl.addEventListener('click', (e) => {
      if (e.target === wpModalEl) closeWallpaperPreview();
    });

    const wpDialog = el('div', 'tc-share-dialog', wpModalEl);
    const wpHead = el('div', 'tc-share-dialog-head', wpDialog);
    const wpTitleBlk = el('div', 'tc-share-title-block', wpHead);
    wpKickerEl = el('div', 'tc-share-kicker', wpTitleBlk);
    wpHeadingEl = el('h3', 'tc-share-heading', wpTitleBlk);
    const wpClose = el('button', 'tc-share-close-btn', wpHead);
    wpClose.type = 'button';
    wpClose.textContent = '×';
    wpClose.addEventListener('click', closeWallpaperPreview);

    const wpStage = el('div', 'tc-share-stage', wpDialog);
    wpImgEl = el('img', 'tc-share-img', wpStage);
    wpMetaEl = el('div', 'tc-share-meta', wpDialog);

    const wpActions = el('div', 'tc-share-actions', wpDialog);
    wpSaveBtn = el('button', 'tc-share-action-btn primary', wpActions);
    wpSaveBtn.type = 'button';
    wpSaveBtn.addEventListener('click', () => {
      if (!lastWallpaperDataUrl) return;
      const snap = readSnapshot();
      const slug = `${snap.destKey || 'voyage'}-${activeAspectId.replace(':', 'x')}`;
      triggerDataUrlDownload(lastWallpaperDataUrl, `tokencraft-wallpaper-${slug}.png`);
      const T = isEnLang(getLang()) ? UI_TEXT.en : UI_TEXT.zh;
      if (wpToastEl) {
        wpToastEl.textContent = T.wpSavedToast;
        wpToastEl.classList.add('is-visible');
        clearTimeout(wpToastTimer);
        wpToastTimer = setTimeout(() => wpToastEl?.classList.remove('is-visible'), 2600);
      }
    });

    wpBackBtn = el('button', 'tc-share-action-btn', wpActions);
    wpBackBtn.type = 'button';
    wpBackBtn.addEventListener('click', closeWallpaperPreview);
    wpToastEl = el('div', 'tc-share-toast', wpDialog);

    // Tarot Collector Card Modal
    tarotModalEl = el('div', 'tc-tarot-modal', container);
    tarotModalEl.setAttribute('aria-hidden', 'true');
    tarotModalEl.addEventListener('click', (e) => {
      if (e.target === tarotModalEl) closeTarotPosterModal();
    });

    const trDialog = el('div', 'tc-share-dialog', tarotModalEl);
    const trHead = el('div', 'tc-share-dialog-head', trDialog);
    const trTitleBlk = el('div', 'tc-share-title-block', trHead);
    tarotKickerEl = el('div', 'tc-share-kicker', trTitleBlk);
    tarotHeadingEl = el('h3', 'tc-share-heading', trTitleBlk);
    const trClose = el('button', 'tc-share-close-btn', trHead);
    trClose.type = 'button';
    trClose.textContent = '×';
    trClose.addEventListener('click', closeTarotPosterModal);

    const trStage = el('div', 'tc-share-stage', trDialog);
    tarotTiltEl = el('div', 'tc-tarot-card-tilt', trStage);
    tarotImgEl = el('img', 'tc-share-img', tarotTiltEl);
    el('div', 'tc-tarot-sheen', tarotTiltEl);

    trStage.addEventListener('pointermove', (e) => {
      if (!tarotTiltEl) return;
      const rect = trStage.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
      tarotTiltEl.style.transform = `rotateY(${(nx * 7).toFixed(2)}deg) rotateX(${(-ny * 6).toFixed(2)}deg)`;
    });
    trStage.addEventListener('pointerleave', () => {
      if (tarotTiltEl) tarotTiltEl.style.transform = 'none';
    });

    tarotMetaEl = el('div', 'tc-share-meta', trDialog);
    const trActions = el('div', 'tc-share-actions', trDialog);
    tarotSaveBtn = el('button', 'tc-share-action-btn primary', trActions);
    tarotSaveBtn.type = 'button';
    tarotSaveBtn.addEventListener('click', () => {
      if (!lastTarotDataUrl) return;
      try {
        audio?.tarotMint?.();
      } catch (_) {}
      const tag = (lastTarotSpec?.romanNum || 'arcana').split(' ')[0].toLowerCase().replace(/[^a-z0-9]+/g, '') || 'card';
      triggerDataUrlDownload(lastTarotDataUrl, `tokencraft-tarot-${tag}-1200x1600.png`);
      const T = isEnLang(getLang()) ? UI_TEXT.en : UI_TEXT.zh;
      if (tarotToastEl) {
        tarotToastEl.textContent = T.tarotSaved;
        tarotToastEl.classList.add('is-visible');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => tarotToastEl?.classList.remove('is-visible'), 2800);
      }
    });

    tarotCopyBtn = el('button', 'tc-share-action-btn', trActions);
    tarotCopyBtn.type = 'button';
    tarotCopyBtn.addEventListener('click', async () => {
      try {
        audio?.tarotMint?.();
      } catch (_) {}
      const url = lastTarotSpec?.challengeUrl || buildFallbackChallengeUrl(readSnapshot(), '');
      await copyTextSafe(url);
      const T = isEnLang(getLang()) ? UI_TEXT.en : UI_TEXT.zh;
      if (tarotToastEl) {
        tarotToastEl.textContent = T.tarotCopied;
        tarotToastEl.classList.add('is-visible');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => tarotToastEl?.classList.remove('is-visible'), 2800);
      }
    });

    tarotToastEl = el('div', 'tc-share-toast', trDialog);

    refreshLanguage();
    window.addEventListener('resize', onWindowResize);
    window.addEventListener('keydown', onWindowKeyDown);
  }

  function destroy() {
    clearTimeout(toastTimer);
    clearTimeout(wpToastTimer);
    if (photoOpen) exitPhotoMode();
    closeTarotPosterModal();
    closeWallpaperPreview();
    if (typeof window !== 'undefined') {
      window.removeEventListener('resize', onWindowResize);
      window.removeEventListener('keydown', onWindowKeyDown);
    }
    rootEl?.remove();
    flashEl?.remove();
    wpModalEl?.remove();
    tarotModalEl?.remove();
    rootEl = flashEl = wpModalEl = tarotModalEl = null;
  }

  return {
    enterPhotoMode,
    exitPhotoMode,
    togglePhotoMode,
    isPhotoMode: () => photoOpen,
    captureWallpaperDataUrl,
    openTarotPosterModal,
    closeTarotPosterModal,
    renderTarotPosterDataUrl,
    refreshLanguage,
    destroy,
  };
}
