import * as THREE from '../vendor/three/three.module.js';

const FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans SC",sans-serif';
const SERIF = '"Songti SC","STSong","Noto Serif SC","SimSun",serif';

function rr(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function fitFont(ctx, text, maxWidth, size, weight, family) {
  let s = size;
  ctx.font = weight + ' ' + s + 'px ' + family;
  let guard = 0;
  while (ctx.measureText(text).width > maxWidth && s > 12 && guard++ < 40) {
    s -= 2;
    ctx.font = weight + ' ' + s + 'px ' + family;
  }
  return s;
}

let glowTex = null;
export function glowTexture() {
  if (glowTex) return glowTex;
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.28, 'rgba(255,255,255,0.55)');
  g.addColorStop(0.62, 'rgba(255,255,255,0.16)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  glowTex = new THREE.CanvasTexture(c);
  glowTex.colorSpace = THREE.SRGBColorSpace;
  return glowTex;
}

// 柔和接地投影贴图（径向渐变，缓存复用）
let shadowTex = null;
export function shadowTexture() {
  if (shadowTex) return shadowTex;
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(0,0,0,0.62)');
  g.addColorStop(0.45, 'rgba(0,0,0,0.38)');
  g.addColorStop(0.8, 'rgba(0,0,0,0.1)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  shadowTex = new THREE.CanvasTexture(c);
  return shadowTex;
}

// 平铺在地面上的接地投影（transparent + polygonOffset，不写深度）
export function makeContactShadow(radius = 3, opacity = 0.55) {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(radius * 2, radius * 2),
    new THREE.MeshBasicMaterial({
      map: shadowTexture(), color: 0x1a0d1c, transparent: true, opacity, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
    })
  );
  m.rotation.x = -Math.PI / 2;
  m.renderOrder = -1;
  return m;
}

export function makeGlowSprite(color = 0xffffff, scale = 4, opacity = 0.5) {
  const mat = new THREE.SpriteMaterial({
    map: glowTexture(), color, transparent: true, opacity,
    blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const s = new THREE.Sprite(mat);
  s.scale.set(scale, scale, 1);
  s.userData.baseOpacity = opacity;
  return s;
}

// 文字颜色是否偏深（决定文字投影用亮色还是暗色）
function isDark(color) {
  const m = /^#([0-9a-f]{6})$/i.exec(String(color).trim());
  if (!m) return false;
  const n = parseInt(m[1], 16);
  const l = 0.2126 * (n >> 16 & 255) + 0.7152 * (n >> 8 & 255) + 0.0722 * (n & 255);
  return l < 110;
}

const TEXT_DEFAULTS = {
  title: '', subtitle: '', width: 512, height: 256,
  bg: '#f7e3bd', bgAlpha: 1, border: '#5a3b2a', borderWidth: 10,
  titleColor: '#3a2418', subtitleColor: '#6b4631',
  titleSize: 112, subtitleSize: 42, radius: 34,
  family: FONT, serif: false, weight: 800, pad: 26,
  titleY: 0.40, subtitleY: 0.79, scale: 2.6, subtitleWeight: 600,
  doubleBorder: false, nails: false, innerBg: null,
  brass: '#d8a24a', maxStretch: 2.4,
};

// 画一块招牌：暖羊皮纸/深夜蓝底 + 外框 + 黄铜内细边 + 分层字号。返回画布与最终逻辑宽度。
function drawSign(o) {
  const RES = 2;
  const fam = o.serif ? SERIF : o.family;
  const probe = document.createElement('canvas').getContext('2d');
  // 较长英文单词：按文字实测宽度把画布横向拉长（上限 maxStretch 倍），再不够才缩字号
  let W = o.width;
  const need = (txt, size, weight) => {
    if (!txt) return 0;
    probe.font = weight + ' ' + size + 'px ' + fam;
    return probe.measureText(txt).width + o.pad * 4.4;
  };
  const want = Math.max(need(o.title, o.titleSize, o.weight), need(o.subtitle, o.subtitleSize, o.subtitleWeight));
  if (want > W) W = Math.min(Math.ceil(want), Math.round(o.width * o.maxStretch));
  const H = o.height;
  const c = document.createElement('canvas');
  c.width = W * RES; c.height = H * RES;
  const ctx = c.getContext('2d');
  ctx.scale(RES, RES);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const x0 = o.pad * 0.4, y0 = o.pad * 0.4, w0 = W - o.pad * 0.8, h0 = H - o.pad * 0.8;
  if (o.bgAlpha > 0) {
    // 底色 + 柔和竖向光泽
    ctx.save();
    ctx.globalAlpha = o.bgAlpha;
    rr(ctx, x0, y0, w0, h0, o.radius);
    ctx.fillStyle = o.bg; ctx.fill();
    const sheen = ctx.createLinearGradient(0, y0, 0, y0 + h0);
    sheen.addColorStop(0, 'rgba(255,250,235,0.22)');
    sheen.addColorStop(0.45, 'rgba(255,250,235,0.04)');
    sheen.addColorStop(1, 'rgba(40,20,10,0.12)');
    ctx.fillStyle = sheen; ctx.fill();
    ctx.restore();
    if (o.innerBg) {
      rr(ctx, x0 + 22, y0 + 22, w0 - 44, h0 - 44, Math.max(4, o.radius - 12));
      ctx.fillStyle = o.innerBg; ctx.fill();
    }
    if (o.border) {
      rr(ctx, x0, y0, w0, h0, o.radius);
      ctx.lineWidth = Math.max(3, o.borderWidth * 0.72);
      ctx.strokeStyle = o.border; ctx.stroke();
    }
    if (o.brass) {
      // 黄铜双细边：一道黄铜线 + 一道高光线
      const ins = Math.max(7, o.borderWidth * 0.9);
      rr(ctx, x0 + ins, y0 + ins, w0 - ins * 2, h0 - ins * 2, Math.max(4, o.radius - ins * 0.8));
      ctx.lineWidth = 2.4; ctx.strokeStyle = o.brass; ctx.stroke();
      const ins2 = ins + 4.5;
      rr(ctx, x0 + ins2, y0 + ins2, w0 - ins2 * 2, h0 - ins2 * 2, Math.max(3, o.radius - ins2 * 0.8));
      ctx.lineWidth = 1.2; ctx.strokeStyle = 'rgba(255,236,190,0.45)'; ctx.stroke();
    }
    if (o.nails) {
      const n = 15;
      [[x0 + n, y0 + n], [x0 + w0 - n, y0 + n], [x0 + n, y0 + h0 - n], [x0 + w0 - n, y0 + h0 - n]].forEach(([x, y]) => {
        const g = ctx.createRadialGradient(x - 1.5, y - 1.5, 0.5, x, y, 5.5);
        g.addColorStop(0, '#fff0c0'); g.addColorStop(0.5, '#d29a40'); g.addColorStop(1, '#6a4418');
        ctx.beginPath(); ctx.arc(x, y, 5.2, 0, Math.PI * 2); ctx.fillStyle = g; ctx.fill();
      });
    }
  }

  const maxW = W - o.pad * 4.4;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const shadowFor = col => {
    ctx.shadowColor = isDark(col) ? 'rgba(255,246,222,0.55)' : 'rgba(10,6,20,0.55)';
    ctx.shadowOffsetY = isDark(col) ? 1.5 : 2;
    ctx.shadowBlur = isDark(col) ? 0 : 4;
  };
  if (o.title) {
    const ty = o.subtitle ? o.titleY : 0.5;
    const ts = fitFont(ctx, o.title, maxW, o.titleSize, o.weight, fam);
    ctx.font = o.weight + ' ' + ts + 'px ' + fam;
    ctx.fillStyle = o.titleColor;
    shadowFor(o.titleColor);
    ctx.fillText(o.title, W / 2, H * ty + 2);
  }
  if (o.subtitle) {
    const ss = fitFont(ctx, o.subtitle, maxW, o.subtitleSize, o.subtitleWeight, fam);
    ctx.font = o.subtitleWeight + ' ' + ss + 'px ' + fam;
    ctx.fillStyle = o.subtitleColor;
    shadowFor(o.subtitleColor);
    ctx.fillText(o.subtitle, W / 2, H * o.subtitleY);
  }
  return { canvas: c, W, H };
}

function signTexture(canvas) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  return tex;
}

// 木牌/贴纸风格文字精灵。逻辑尺寸 width×height，内部 2x 分辨率绘制。
export function makeTextSprite(opts = {}) {
  const o = Object.assign({}, TEXT_DEFAULTS, opts);
  const { canvas, W, H } = drawSign(o);
  const mat = new THREE.SpriteMaterial({ map: signTexture(canvas), transparent: true, depthWrite: false, depthTest: true });
  const sp = new THREE.Sprite(mat);
  const k = o.scale / H;
  sp.scale.set(W * k, H * k, 1);
  sp.userData.textOpts = o;
  sp.userData.aspect = W / H;
  return sp;
}

// 换字（中英文切换）：沿用原招牌样式重画贴图，保持高度不变，宽度随文字自适应
export function retextSprite(sp, patch = {}) {
  const prev = sp && sp.userData && sp.userData.textOpts;
  if (!prev) return sp;
  const o = Object.assign({}, prev, patch);
  if (o.title === prev.title && o.subtitle === prev.subtitle) return sp;
  const { canvas, W, H } = drawSign(o);
  const old = sp.material.map;
  sp.material.map = signTexture(canvas);
  sp.material.needsUpdate = true;
  if (old) old.dispose();
  // 高度不变，按当前高度与原始高度之比保留外部做过的整体缩放
  const ratio = sp.scale.y / o.scale;
  sp.scale.set(W * (o.scale / H) * ratio, o.scale * ratio, 1);
  sp.userData.textOpts = o;
  sp.userData.aspect = W / H;
  return sp;
}

export function makeBadgeSprite(text, opts = {}) {
  const o = Object.assign({ size: 256, bg: '#f6c45c', ring: '#5a3418', color: '#2a170c', scale: 1.35, font: FONT }, opts);
  const RES = 2;
  const S = o.size;
  const c = document.createElement('canvas');
  c.width = S * RES; c.height = S * RES;
  const ctx = c.getContext('2d');
  ctx.scale(RES, RES);
  const cx = S / 2, cy = S / 2, r = S * 0.42;
  // 柔和投影
  ctx.beginPath(); ctx.arc(cx, cy + S * 0.025, r * 1.04, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(20,10,4,0.35)'; ctx.fill();
  // 黄铜外圈
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
  const rim = ctx.createLinearGradient(0, cy - r, 0, cy + r);
  rim.addColorStop(0, '#fff0c2'); rim.addColorStop(0.5, '#c98c34'); rim.addColorStop(1, '#6b3f14');
  ctx.fillStyle = rim; ctx.fill();
  // 面板
  ctx.beginPath(); ctx.arc(cx, cy, r * 0.84, 0, Math.PI * 2);
  const g = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.35, r * 0.1, cx, cy, r * 0.84);
  g.addColorStop(0, '#fff4cc'); g.addColorStop(0.5, o.bg); g.addColorStop(1, '#c27a30');
  ctx.fillStyle = g; ctx.fill();
  ctx.lineWidth = S * 0.018; ctx.strokeStyle = o.ring; ctx.stroke();
  // 内圈细高光
  ctx.beginPath(); ctx.arc(cx, cy, r * 0.7, 0, Math.PI * 2);
  ctx.lineWidth = S * 0.012; ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.stroke();
  ctx.fillStyle = o.color; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const fs = fitFont(ctx, String(text), r * 1.3, S * 0.48, 800, o.font);
  ctx.font = '800 ' + fs + 'px ' + o.font;
  ctx.shadowColor = 'rgba(255,248,220,0.6)'; ctx.shadowOffsetY = S * 0.008;
  ctx.fillText(text, cx, cy + fs * 0.05);
  const tex = signTexture(c);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  sp.scale.set(o.scale, o.scale, 1);
  return sp;
}

// 小火焰标记（香味条/星火计数用）
export function makeFlameSprite(color = 0xffb347, scale = 0.62) {
  const RES = 2;
  const c = document.createElement('canvas');
  c.width = 128 * RES; c.height = 128 * RES;
  const ctx = c.getContext('2d');
  ctx.scale(RES, RES);
  const g = ctx.createRadialGradient(64, 74, 4, 64, 74, 58);
  g.addColorStop(0, 'rgba(255,255,255,0.9)');
  g.addColorStop(0.32, 'rgba(255,255,255,0.38)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
  const flame = () => {
    ctx.beginPath();
    ctx.moveTo(64, 12);
    ctx.bezierCurveTo(98, 46, 104, 76, 86, 100);
    ctx.bezierCurveTo(74, 118, 42, 116, 33, 90);
    ctx.bezierCurveTo(26, 66, 48, 50, 64, 12);
    ctx.closePath();
  };
  flame();
  const fg = ctx.createLinearGradient(64, 16, 64, 114);
  fg.addColorStop(0, '#fff6c4');
  fg.addColorStop(0.45, '#ffbd52');
  fg.addColorStop(1, '#ff7a2f');
  ctx.fillStyle = fg; ctx.fill();
  // 白热内芯
  ctx.save();
  ctx.translate(64, 96); ctx.scale(0.45, 0.5); ctx.translate(-64, -96);
  flame();
  ctx.fillStyle = 'rgba(255,252,236,0.92)'; ctx.fill();
  ctx.restore();
  const tex = signTexture(c);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  sp.scale.set(scale, scale, 1);
  return sp;
}

export function makeStarGeometry() {
  const shape = new THREE.Shape();
  const spikes = 5, outer = 1, inner = 0.45;
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = (i / (spikes * 2)) * Math.PI * 2 - Math.PI / 2;
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y); else shape.lineTo(x, y);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.28, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 1 });
  geo.center();
  return geo;
}

export { rr };
