import * as THREE from '../vendor/three/three.module.js';

// The railings, ribs and house trim have fixed local transforms. Bake only
// their opaque position/normal/UV primitives, leaving moving roots independent.
export function batchTrim(root, materials) {
  const groups = new Map();
  // Uninstalled modules start at scale zero. Never invert their world matrix.
  const local = new THREE.Matrix4();
  root.traverse(mesh => {
    if (!mesh.isMesh || mesh.isInstancedMesh || mesh.children.length || !materials.includes(mesh.material)) return;
    const key = [mesh.material.id, mesh.castShadow, mesh.receiveShadow].join('/');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(mesh);
  });
  for (const meshes of groups.values()) {
    if (meshes.length < 2) continue;
    const first = meshes[0], merged = new THREE.BufferGeometry();
    const parts = meshes.map(mesh => {
      local.identity();
      for (let node = mesh; node !== root; node = node.parent) {
        node.updateMatrix();
        local.premultiply(node.matrix);
      }
      const part = mesh.geometry.clone().applyMatrix4(local);
      mesh.removeFromParent();
      return part;
    });
    const indices = [];
    let offset = 0;
    for (const { index, attributes } of parts) {
      const count = attributes.position.count;
      for (let i = 0; i < (index ? index.count : count); i++) indices.push(offset + (index ? index.getX(i) : i));
      offset += count;
    }
    merged.setIndex(indices);
    for (const name of ['position', 'normal', 'uv']) {
      const size = parts[0].attributes[name].itemSize;
      const data = new Float32Array(offset * size);
      let start = 0;
      for (const part of parts) {
        const { array } = part.attributes[name];
        data.set(array, start);
        start += array.length;
      }
      merged.setAttribute(name, new THREE.BufferAttribute(data, size));
    }
    const mesh = new THREE.Mesh(merged, first.material);
    mesh.castShadow = first.castShadow;
    mesh.receiveShadow = first.receiveShadow;
    mesh.onBeforeRender = first.onBeforeRender;
    root.add(mesh);
  }
}

const FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans SC",sans-serif';
const SERIF = '"Songti SC","STSong","Noto Serif SC","SimSun",serif';

export const celGradient = new THREE.DataTexture(new Uint8Array([56, 115, 178, 238]), 4, 1, THREE.RedFormat);
celGradient.minFilter = celGradient.magFilter = THREE.NearestFilter;
celGradient.needsUpdate = true;

export function toonMaterial(options) {
  const material = new THREE.MeshToonMaterial({ gradientMap: celGradient, ...options });
  paintMaterial(material, 'sky-edge', shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      #if NUM_HEMI_LIGHTS > 0
        float skyEdge = pow(1.0 - clamp(dot(geometryNormal, geometryViewDir), 0.0, 1.0), 3.2);
        outgoingLight += hemisphereLights[0].skyColor * sqrt(max(diffuseColor.rgb, 0.0)) * skyEdge * 0.22;
      #endif
      #include <opaque_fragment>
    `);
  });
  return material;
}

export function paintMaterial(material, variant, edit) {
  const base = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  const compile = function (shader, renderer) {
    base.call(this, shader, renderer);
    edit(shader);
  };
  material.onBeforeCompile = compile;
  material.customProgramCacheKey = function () {
    return this.onBeforeCompile === compile ? key + ':' + variant : this.onBeforeCompile.toString();
  };
  return material;
}

const outlineMats = new Map();
export function addInkOutline(mesh, scale = 1.014, colorHex = 0x3a2a3e) {
  if (!outlineMats.has(colorHex)) {
    outlineMats.set(colorHex, new THREE.MeshBasicMaterial({ color: colorHex, side: THREE.BackSide }));
  }
  const ink = new THREE.Mesh(mesh.geometry, outlineMats.get(colorHex));
  ink.scale.setScalar(1 + Math.max(0.004, (scale - 1) * 0.72));
  mesh.add(ink);
  return ink;
}

const paintTextures = new Map();
function paintTexture(key, size, painter) {
  if (paintTextures.has(key)) return paintTextures.get(key);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  let seed = 832741;
  const rand = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  painter(canvas.getContext('2d'), size, rand);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  paintTextures.set(key, tex);
  return tex;
}

function cssColor(hex) { return new THREE.Color(hex).getStyle(); }

function brush(ctx, x, y, w, h, tilt, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, w, h, tilt, 0, Math.PI * 2);
  ctx.fill();
}

export function makeStuccoTex(baseHex, grainHex) {
  return paintTexture(`plaster:${cssColor(baseHex)}:${cssColor(grainHex)}`, 128, (ctx, s, rand) => {
    ctx.fillStyle = cssColor(baseHex); ctx.fillRect(0, 0, s, s);
    const grain = cssColor(grainHex);
    for (let i = 0; i < 620; i++) {
      ctx.globalAlpha = 0.035 + rand() * 0.24;
      brush(ctx, rand() * s, rand() * s, 0.5 + rand() * 10, 0.4 + rand() * 2, -0.19,
        i % 3 ? grain : '#fffaf0');
    }
  });
}

export function makeShingleTex(baseHex, shadeHex) {
  return paintTexture(`shingle:${cssColor(baseHex)}:${cssColor(shadeHex)}`, 128, (ctx, s, rand) => {
    ctx.fillStyle = cssColor(shadeHex); ctx.fillRect(0, 0, s, s);
    const color = new THREE.Color(baseHex);
    for (let row = 0; row < 8; row++) {
      for (let col = -1; col < 6; col++) {
        const x = col * 23 + row % 2 * 11.5, y = row * 16 - 1;
        rr(ctx, x + 0.65, y, 21.7, 15.1, 3.4);
        ctx.fillStyle = color.set(baseHex).multiplyScalar(0.83 + rand() * 0.31).getStyle();
        ctx.fill();
        brush(ctx, x + 11, y + 10, 8, 2, 0.03, 'rgba(255,235,205,0.17)');
        brush(ctx, x + 10, y + 13, 6, 0.7, 0, 'rgba(255,245,213,0.29)');
      }
    }
  });
}

export function makeWoodTex(baseHex, grainHex) {
  return paintTexture(`wood:${cssColor(baseHex)}:${cssColor(grainHex)}`, 128, (ctx, s, rand) => {
    ctx.fillStyle = cssColor(baseHex); ctx.fillRect(0, 0, s, s);
    const grain = cssColor(grainHex);
    for (let i = 0; i < 145; i++) {
      const x = rand() * s, y = rand() * s;
      ctx.globalAlpha = 0.14 + rand() * 0.42;
      ctx.strokeStyle = i % 4 ? grain : '#eabb81';
      ctx.lineWidth = 0.4 + rand() * 1.15;
      ctx.beginPath(); ctx.moveTo(x, y);
      ctx.bezierCurveTo(x + 18, y - 2, x + 28, y + 2, x + 46 + rand() * 23, y - 1);
      ctx.stroke();
    }
    ctx.globalAlpha = 0.75;
    for (let i = 0; i < 3; i++) {
      const x = 20 + rand() * 85, y = 12 + rand() * 100;
      brush(ctx, x, y, 9, 2.7, -0.06, grain);
      brush(ctx, x - 1, y - 0.6, 4, 0.8, -0.06, cssColor(baseHex));
    }
  });
}

export function makeCopperTex(baseHex) {
  return paintTexture(`metal:${cssColor(baseHex)}`, 128, (ctx, s, rand) => {
    const color = new THREE.Color(baseHex);
    const streak = ctx.createLinearGradient(0, 0, s, s);
    streak.addColorStop(0, color.clone().multiplyScalar(0.48).getStyle());
    streak.addColorStop(0.37, color.clone().lerp(new THREE.Color(0xffe1a0), 0.34).getStyle());
    streak.addColorStop(0.66, color.getStyle());
    streak.addColorStop(1, color.clone().multiplyScalar(0.5).getStyle());
    ctx.fillStyle = streak; ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 210; i++) {
      brush(ctx, rand() * s, rand() * s, 1 + rand() * 5.5, 0.4 + rand() * 1.2, -0.3,
        i % 3 ? 'rgba(84,48,25,0.13)' : 'rgba(255,240,174,0.24)');
    }
    for (const y of [8, s - 8]) {
      ctx.fillStyle = 'rgba(84,48,25,0.38)'; ctx.fillRect(0, y + 5, s, 1);
      for (let x = 8; x < s; x += 16) {
        brush(ctx, x, y, 2.8, 2.8, 0, '#774b2d');
        brush(ctx, x - 0.7, y - 0.8, 1.5, 1.5, 0, '#ffe6ad');
      }
    }
  });
}

export function makeBalloonTex() {
  return paintTexture('balloon-cloth', 512, (ctx, s, rand) => {
    const palette = ['#d67959', '#ecc98e', '#6aadb3', '#f3e1b2'];
    const gore = s / 8;
    for (let i = 0; i < 8; i++) {
      const x = i * gore;
      const gradient = ctx.createLinearGradient(x, 0, x + gore, 0);
      const pigment = palette[i % palette.length];
      gradient.addColorStop(0, '#9b6d56');
      gradient.addColorStop(0.12, pigment);
      gradient.addColorStop(0.68, pigment);
      gradient.addColorStop(1, '#a5775d');
      ctx.fillStyle = gradient;
      ctx.fillRect(x, 0, gore, s);
      ctx.fillStyle = '#fff1c5';
      ctx.globalAlpha = 0.55;
      ctx.fillRect(x + 3, 0, 1.4, s);
      ctx.globalAlpha = 1;
      for (const [y, size] of [[191, 14], [248, 22], [305, 14]]) {
        ctx.fillStyle = i % 2 ? '#9d6258' : '#fff0bf';
        ctx.beginPath();
        ctx.moveTo(x + gore / 2, y - size);
        ctx.lineTo(x + gore / 2 + size * 0.61, y);
        ctx.lineTo(x + gore / 2, y + size);
        ctx.lineTo(x + gore / 2 - size * 0.61, y);
        ctx.closePath();
        ctx.fill();
        brush(ctx, x + gore / 2, y, 2.8, 3.4, 0, '#f5d69e');
      }
    }
    ctx.fillStyle = '#984c47';
    for (const y of [148, 350]) {
      ctx.fillRect(0, y, s, 10);
      for (let x = 0; x < s; x += 8) brush(ctx, x + 2, y + 5, 2.1, 0.9, -0.34, '#f4ce90');
    }
    for (let i = 0; i < 1050; i++) {
      ctx.globalAlpha = 0.06 + rand() * 0.1;
      brush(ctx, rand() * s, rand() * s, 0.7 + rand() * 5, 0.28 + rand() * 0.8, 0.03, i % 2 ? '#fff2cf' : '#61453e');
    }
  });
}

export function makeMeadowTex() {
  return paintTexture('alpine courtyard', 1024, (ctx, s, rand) => {
    const greens = ['#4e8f4b', '#63a352', '#7ab359', '#458252', '#8dc164', '#397b53'];
    ctx.fillStyle = '#5a994f'; ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 640; i++) {
      ctx.globalAlpha = 0.08 + rand() * 0.24;
      brush(ctx, rand() * s, rand() * s, 20 + rand() * 124, 8 + rand() * 54, -0.31, greens[i % greens.length]);
    }
    for (let i = 0; i < 7200; i++) {
      ctx.globalAlpha = 0.13 + rand() * 0.30;
      const x = rand() * s, y = rand() * s;
      brush(ctx, x, y, 1 + rand() * 5.4, 0.55 + rand() * 1.5, -0.37, greens[i % greens.length]);
      if (i % 12 === 0) {
        brush(ctx, x - 1.3, y + 1.3, 1.3, 2.0, 0.6, '#337d4e');
        brush(ctx, x + 1.5, y + 1.3, 1.3, 2.0, -0.6, '#337d4e');
        brush(ctx, x, y, 1.35, 1.1, 0, ['#fff6dc', '#ffd25a', '#c493f2', '#f28eb2'][i % 4]);
      }
    }
    ctx.globalAlpha = 1;
    ctx.save();
    ctx.beginPath(); ctx.arc(s / 2, s / 2, 76.5, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = '#a99775'; ctx.fillRect(425, 425, 174, 174);
    const stones = ['#dfC39c', '#d2b690', '#c7ab86', '#e6caa4', '#baa284'];
    for (let j = 0; j < 10; j++) {
      for (let i = -1; i < 10; i++) {
        const x = 430 + i * 18 + j % 2 * 9, y = 428 + j * 17 + rand() * 1.5;
        rr(ctx, x, y, 16.8, 15.6, 2.5);
        ctx.fillStyle = stones[Math.floor(rand() * stones.length)]; ctx.fill();
        brush(ctx, x + 8, y + 3, 6, 0.7, 0, 'rgba(255,248,208,0.48)');
        brush(ctx, x + 8, y + 11, 4, 1.5, 0.14, 'rgba(122,86,60,0.20)');
      }
    }
    ctx.restore();
  });
}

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

// Small amber lanterns share their glass, timber and glow between scene props.
const lanternGlass = new THREE.CylinderGeometry(0.22, 0.16, 0.38, 6);
const lanternCap = new THREE.CylinderGeometry(0.16, 0.26, 0.12, 6);
const lanternLine = new THREE.CylinderGeometry(0.022, 0.022, 0.19, 5);
const lanternWood = toonMaterial({ color: 0x705342 });
const lanternHoney = new THREE.MeshBasicMaterial({ color: 0xffcf76 });
export function makeHangingLantern() {
  const group = new THREE.Group();
  const line = new THREE.Mesh(lanternLine, lanternWood);
  const roof = new THREE.Mesh(lanternCap, lanternWood);
  const glass = new THREE.Mesh(lanternGlass, lanternHoney);
  const base = new THREE.Mesh(lanternCap, lanternWood);
  const glow = makeGlowSprite(0xffba52, 1.18, 0.76);
  line.position.y = -0.095;
  roof.position.y = -0.24;
  glass.position.y = glow.position.y = -0.48;
  base.position.y = -0.70;
  base.rotation.x = Math.PI;
  group.add(line, roof, glass, base, glow);
  return group;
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
  brass: '#d8a24a', maxStretch: 2.4, subtitleBg: null,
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
    if (o.woodPlaque) {
      ctx.save();
      rr(ctx, x0, y0, w0, h0, o.radius);
      ctx.clip();
      for (let g = 0; g < 22; g++) {
        const gy = y0 + (g + 0.5) * (h0 / 22);
        ctx.strokeStyle = g % 3 === 0 ? 'rgba(235, 188, 118, 0.08)' : 'rgba(14, 7, 4, 0.22)';
        ctx.lineWidth = 1.6 + (g % 2) * 1.1;
        ctx.beginPath();
        ctx.moveTo(x0, gy);
        ctx.bezierCurveTo(x0 + w0 * 0.33, gy + (g % 2 ? 3 : -3), x0 + w0 * 0.67, gy + (g % 2 ? -2 : 2), x0 + w0, gy);
        ctx.stroke();
      }
      ctx.restore();
    }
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
    if (o.subtitleBg) {
      ctx.shadowColor = 'transparent';
      const w = Math.min(W - o.pad * 2, ctx.measureText(o.subtitle).width + 28);
      rr(ctx, (W - w) / 2, H * o.subtitleY - ss * 0.55, w, ss * 1.12, ss * 0.5);
      ctx.fillStyle = o.subtitleBg; ctx.fill();
    }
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
  const mat = new THREE.SpriteMaterial({ map: signTexture(canvas), transparent: true, depthWrite: false, depthTest: true, toneMapped: false });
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

let flameTex;
function flameTexture() {
  if (flameTex) return flameTex;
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
  flameTex = signTexture(c);
  return flameTex;
}

// 小火焰标记（香味条/星火计数用），共用画纹，各自控制淡入淡出。
export function makeFlameSprite(color = 0xffb347, scale = 0.62) {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: flameTexture(), color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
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

// Normalized roof with UVs running from the ridge down to the timber eaves.
export function makeGableGeometry() {
  const l = [-0.5, 0, -0.5], r = [0.5, 0, -0.5], peak = [0, 1, -0.5];
  const L = [-0.5, 0, 0.5], R = [0.5, 0, 0.5], Peak = [0, 1, 0.5];
  const faces = [[l, L, Peak, peak], [r, peak, Peak, R], [L, R, Peak], [r, l, peak], [l, r, R, L]];
  const pos = [], uv = [], index = [];
  for (const face of faces) {
    const i = pos.length / 3;
    pos.push(...face.flat());
    if (face.length === 4) {
      uv.push(...(face[0] === r ? [0, 0, 0, 1, 1, 1, 1, 0] : [0, 0, 1, 0, 1, 1, 0, 1]));
      index.push(i, i + 1, i + 2, i, i + 2, i + 3);
    } else {
      uv.push(0, 0, 1, 0, 0.5, 1);
      index.push(i, i + 1, i + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}

export { rr };
