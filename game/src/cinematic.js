import * as THREE from '../vendor/three/three.module.js';
import { createCastle } from './castle.js';
import { createCinemaParticles } from './fx.js';
import * as dioramasMod from './islands/dioramas.js';
import {
  addInkOutline, makeGlowSprite, toonMaterial, makeWoodTex, makeCopperTex, makeStuccoTex, makeShingleTex, glowTexture,
} from './helpers.js';

export const DURATION = 84;
const ACTS = [0, 22, 44, 68];
const SHOTS = [0, 8, 15, 22, 30, 38, 44, 52, 60, 68, 76];
const CUT = 9.3;
const INSTALLS = [61.1, 62.4, 63.7, 65.0, 66.3];
const THEMES = [1, 0, 0, 0, 1, 2, 3, 3, 1, 2, 3];
const TAU = Math.PI * 2;
const GOLD = 0xffdc83;
const MINT = 0x94f5de;
const INK = 0x211731;
const ROMAN = ['I', 'II', 'III', 'IV'];
const vec = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const unit = n => Math.min(1, Math.max(0, n));
const ease = (a, b, n) => THREE.MathUtils.smoothstep(n, a, b);
const mix = THREE.MathUtils.lerp;
const pulse = (t, at, rise, decay) => ease(at - rise, at, t) * (1 - ease(at, at + decay, t));
const timelineAt = (starts, t) => starts.findLastIndex(start => start <= t);

const TEXT = {
  zh: {
    acts: ['信风群岛', '小火灵', '领航', '夜海和晨曦'],
    nav: '选择开场幕次', sound: '开启声音', skip: '跳过',
    lines: [
      [[0, '这里是信风群岛，'], [3.2, '每句话都乘着风旅行。']],
      [[0, '一场磁暴，把话都吹散了。']],
      [[0, '只有它还在走：词灵号。']],
      [[0, '它的心里，住着小火灵咕嘟。']],
      [[0, '词和词接上了意思，'], [3.6, '就会燃起蒸汽。']],
      [[0, '可接错了，它就会打嗝熄火。']],
      [[0, '所以它需要你，领航调律官。']],
      [[0, '出一张牌，'], [2.4, '帮它看清哪个词最要紧。']],
      [[0, '驶过六座岛，它会长出新的本领。']],
      [[0, '夜海里，五头失控的巨兽在等。']],
      [[0, '最后，和它一起造出属于你的伙伴。'], [5.0, '出发吧。']],
    ],
    props: ['残信', '下雨', '带伞', '晒被子', '线索聚光', '诗卷', '工单'],
  },
  en: {
    acts: ['Letter Wind Isles', 'Gudu', 'Navigation', 'Night and Dawn'],
    nav: 'Choose an opening act', sound: 'Enable sound', skip: 'Skip',
    lines: [
      [[0, 'These are the Letter Wind Isles,'], [3.2, 'where every word rides the wind.']],
      [[0, 'Then a storm scattered every word.']],
      [[0, 'Only one thing still walked:'], [2.8, 'the TokenCraft.']],
      [[0, 'In its heart lives'], [2.7, 'a little fire sprite, Gudu.']],
      [[0, 'When words truly connect,'], [3.6, 'they burn into steam.']],
      [[0, 'Get it wrong,'], [2.0, 'and it hiccups and stalls.']],
      [[0, 'So it needs you,'], [2.5, 'Navigator-Tuner.']],
      [[0, 'Play a card.'], [2.4, 'Show it which words matter.']],
      [[0, 'Six islands, six new powers.']],
      [[0, 'In the night sea,'], [3.0, 'five runaway beasts wait.']],
      [[0, 'At last, build a partner of your own.'], [5.0, "Let's go."]],
    ],
    props: ['Torn letter', 'Rain', 'Umbrella', 'Dry quilts', 'Clue Spotlight', 'Poem', 'Work order'],
  },
};

function mesh(parent, geo, mat, x = 0, y = 0, z = 0) {
  const part = new THREE.Mesh(geo, mat);
  part.position.set(x, y, z);
  parent.add(part);
  return part;
}

function group(parent, name = '') {
  const node = new THREE.Group();
  node.name = name;
  parent.add(node);
  return node;
}

function basic(color, options = {}) {
  return new THREE.MeshBasicMaterial({ color, toneMapped: false, ...options });
}

function ribbon(parent, points, material, thickness = 0.12, segments = 24, closed = false) {
  return mesh(parent, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, closed), segments, thickness, 6, closed), material);
}

// Beveled architectural ring built via ExtrudeGeometry (sharp edges, zero crude primitive torus)
function makeBeveledRingGeo(outerR, innerR, depth = 0.12, segments = 32, arc = TAU) {
  if (arc < TAU - 0.01) {
    const pts = [];
    const steps = Math.max(8, Math.round(segments * (arc / TAU)));
    const midR = (outerR + innerR) * 0.5;
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * arc;
      pts.push(vec(Math.cos(a) * midR, Math.sin(a) * midR, 0));
    }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), steps, Math.max(0.02, (outerR - innerR) * 0.5), 6, false);
  }
  const shape = new THREE.Shape();
  shape.absarc(0, 0, outerR, 0, TAU, false);
  const hole = new THREE.Path();
  hole.absarc(0, 0, Math.max(0.02, innerR), 0, TAU, true);
  shape.holes.push(hole);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth, bevelEnabled: true, bevelSize: Math.min(0.035, (outerR - innerR) * 0.2),
    bevelThickness: Math.min(0.035, depth * 0.35), bevelSegments: 1, curveSegments: segments,
  });
  geo.translate(0, 0, -depth * 0.5);
  return geo;
}

// Gently curved 3D sheet geometry for letters & calligraphy slips
function makeCurvedSheetGeo(w, h, arch = 0.14, segX = 8, segY = 3) {
  const geo = new THREE.PlaneGeometry(w, h, segX, segY);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const nx = x / (w * 0.5);
    const ny = y / (h * 0.5);
    const curl = Math.sin(nx * Math.PI * 0.5) * arch * 0.55 - (nx * nx) * arch + ny * nx * arch * 0.25;
    pos.setZ(i, curl);
  }
  geo.computeVertexNormals();
  return geo;
}

// Organic bumpy volumetric cloud/soot puff geometry (used for steam clusters & coal-soot puffs)
function makePuffGeo(seed = 1) {
  const geo = new THREE.IcosahedronGeometry(1, 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const n = 1 + 0.18 * Math.sin(x * 3.4 + seed) * Math.cos(y * 3.1 - seed * 0.7)
      + 0.11 * Math.sin(z * 4.7 + y * 2.3 + seed);
    pos.setXYZ(i, x * n, y * n * 0.92, z * n);
  }
  geo.computeVertexNormals();
  return geo;
}

// ==================== Rich Procedural Textures for Cabin, Maps, Cards & Shields ====================

function makeHerringboneWalnutTex() {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#3a2216';
  ctx.fillRect(0, 0, 512, 512);
  const tones = ['#6a4129', '#5a3520', '#76492f', '#4e2d1b', '#633c25', '#7e5034'];
  let seed = 10923;
  const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const pw = 64, ph = 20;
  ctx.save();
  ctx.translate(256, 256);
  ctx.rotate(Math.PI / 4);
  ctx.translate(-420, -420);
  for (let row = 0; row < 44; row++) {
    for (let col = 0; col < 15; col++) {
      const horiz = (row + col) % 2 === 0;
      const x = col * pw + (row % 2) * (pw * 0.5);
      const y = row * ph;
      ctx.fillStyle = tones[Math.floor(rnd() * tones.length)];
      if (horiz) {
        ctx.fillRect(x + 1, y + 1, pw - 2, ph - 2);
        ctx.fillStyle = 'rgba(255,212,160,0.09)';
        ctx.fillRect(x + 2, y + 2, pw - 4, 2);
      } else {
        ctx.fillRect(x + 1, y + 1, ph - 2, pw - 2);
        ctx.fillStyle = 'rgba(255,212,160,0.08)';
        ctx.fillRect(x + 2, y + 2, 2, pw - 4);
      }
      ctx.strokeStyle = 'rgba(26,12,7,0.42)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 1, y + 1, (horiz ? pw : ph) - 2, (horiz ? ph : pw) - 2);
    }
  }
  ctx.restore();
  // Subtle wood grain & warm polish sheen
  for (let i = 0; i < 420; i++) {
    ctx.fillStyle = i % 3 ? 'rgba(255,204,142,0.04)' : 'rgba(24,10,5,0.09)';
    ctx.fillRect(rnd() * 512, rnd() * 512, 12 + rnd() * 38, 1.5);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2.4, 2.6);
  return tex;
}

function makeNavigatorRugTex() {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 512, 512);
  const cx = 256, cy = 256;
  const rings = [
    [244, '#8b3e33'], [228, '#d9a452'], [216, '#26494a'], [188, '#9b4a3a'],
    [172, '#e8c47a'], [158, '#2b3a55'], [114, '#7d342c'], [94, '#d9a452'], [78, '#26494a'],
  ];
  for (const [r, col] of rings) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, TAU);
    ctx.fillStyle = col;
    ctx.fill();
  }
  // Radial woven geometric diamond pattern
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * TAU;
    ctx.save();
    ctx.translate(cx + Math.cos(a) * 198, cy + Math.sin(a) * 198);
    ctx.rotate(a);
    ctx.fillStyle = i % 2 ? '#f3d48c' : '#6cb9ae';
    ctx.beginPath();
    ctx.moveTo(10, 0); ctx.lineTo(0, 6); ctx.lineTo(-10, 0); ctx.lineTo(0, -6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  // Center 8-point compass medallion
  ctx.fillStyle = '#f6d88e';
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 66, cy + Math.sin(a) * 66);
    ctx.lineTo(cx + Math.cos(a + 0.22) * 18, cy + Math.sin(a + 0.22) * 18);
    ctx.lineTo(cx + Math.cos(a - 0.22) * 18, cy + Math.sin(a - 0.22) * 18);
    ctx.closePath();
    ctx.fill();
  }
  // Woven textile grain
  ctx.fillStyle = 'rgba(255,244,214,0.06)';
  for (let y = 0; y < 512; y += 4) ctx.fillRect(0, y, 512, 1);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeSeaChartTex() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 340;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 512, 340);
  g.addColorStop(0, '#fcf0cd');
  g.addColorStop(0.55, '#efd6a2');
  g.addColorStop(1, '#d5af76');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 340);
  ctx.strokeStyle = '#7c4c26';
  ctx.lineWidth = 4;
  ctx.strokeRect(12, 12, 488, 316);
  ctx.lineWidth = 1.5;
  ctx.strokeRect(20, 20, 472, 300);
  // Subtle nautical rhumb lines
  ctx.strokeStyle = 'rgba(116,74,40,0.22)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    ctx.beginPath();
    ctx.moveTo(392, 245);
    ctx.lineTo(392 + Math.cos(a) * 460, 245 + Math.sin(a) * 460);
    ctx.stroke();
  }
  // 6 hand-drawn islands on chart + dotted route
  const isles = [[95, 220, 26], [172, 138, 22], [254, 194, 28], [326, 118, 21], [234, 86, 19], [398, 124, 24]];
  ctx.setLineDash([7, 6]);
  ctx.strokeStyle = '#a44332';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  isles.forEach(([x, y], i) => { if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
  ctx.stroke();
  ctx.setLineDash([]);
  isles.forEach(([x, y, r], i) => {
    ctx.fillStyle = i % 2 ? '#98b47b' : '#c69e66';
    ctx.strokeStyle = '#5c381d';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.72, i * 0.5, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#5a2d1b';
    ctx.beginPath();
    ctx.arc(x, y, 3.2, 0, TAU);
    ctx.fill();
  });
  // Compass rose bottom right
  ctx.save();
  ctx.translate(392, 245);
  ctx.strokeStyle = '#6c3f1c';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 0, 34, 0, TAU); ctx.stroke();
  for (let i = 0; i < 8; i++) {
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = i % 2 ? '#c48332' : '#5f3418';
    ctx.beginPath();
    ctx.moveTo(0, -32); ctx.lineTo(6, -7); ctx.lineTo(0, 0); ctx.lineTo(-6, -7);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeHexShieldTex() {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 512, 512);
  const r = 24;
  const dx = r * 1.5;
  const dy = r * Math.sqrt(3);
  ctx.strokeStyle = 'rgba(148,245,222,0.88)';
  ctx.lineWidth = 2.4;
  for (let col = -1; col < 18; col++) {
    for (let row = -1; row < 16; row++) {
      const cx = col * dx;
      const cy = row * dy + (col % 2 ? dy * 0.5 : 0);
      const dist = Math.hypot(cx - 256, cy - 256) / 256;
      if (dist > 0.96) continue;
      ctx.globalAlpha = Math.max(0.14, (1 - dist * 0.65) * (0.45 + 0.55 * Math.abs(Math.sin(col * 1.3 + row * 0.9))));
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * TAU;
        const px = cx + Math.cos(a) * (r - 1.5);
        const py = cy + Math.sin(a) * (r - 1.5);
        if (k) ctx.lineTo(px, py); else ctx.moveTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
      if ((col + row) % 5 === 0) {
        ctx.fillStyle = 'rgba(255,220,131,0.22)';
        ctx.fill();
      }
    }
  }
  // Outer golden rune band
  ctx.globalAlpha = 0.9;
  ctx.strokeStyle = '#ffdc83';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(256, 256, 238, 0, TAU); ctx.stroke();
  ctx.setLineDash([12, 10]);
  ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.arc(256, 256, 222, 0, TAU); ctx.stroke();
  ctx.setLineDash([]);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function paperTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 160;
  canvas.height = 100;
  const ctx = canvas.getContext('2d');
  const paper = ctx.createLinearGradient(0, 0, 160, 100);
  paper.addColorStop(0, '#fff9df');
  paper.addColorStop(0.5, '#f6db9f');
  paper.addColorStop(1, '#c69367');
  ctx.beginPath();
  [[3, 15], [17, 6], [39, 10], [66, 4], [102, 8], [146, 3], [157, 22],
    [152, 46], [158, 70], [140, 93], [98, 91], [66, 97], [46, 92], [14, 95], [6, 70]].forEach(([x, y], i) => {
    if (i) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
  });
  ctx.closePath();
  ctx.fillStyle = paper;
  ctx.fill();
  ctx.strokeStyle = '#ffdf8c';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.clip();
  ctx.fillStyle = '#925a41';
  ctx.fillRect(16, 16, 2.5, 62);
  ctx.fillStyle = '#3d243b';
  ctx.font = 'bold 38px serif';
  ctx.fillText('词', 34, 56);
  ctx.fillStyle = '#b45848';
  ctx.fillRect(92, 24, 38, 3.5);
  ctx.fillRect(92, 36, 28, 2.5);
  ctx.fillRect(34, 70, 92, 2.5);
  ctx.fillRect(34, 79, 68, 2);
  // Tiny crimson wax seal accent
  ctx.fillStyle = '#b94439';
  ctx.beginPath(); ctx.arc(134, 68, 7, 0, TAU); ctx.fill();
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function paperPool(parent, count, texture) {
  const scraps = new THREE.InstancedMesh(makeCurvedSheetGeo(1.06, 0.66, 0.14, 5, 2), basic(0xffffff, {
    map: texture, side: THREE.DoubleSide, alphaTest: 0.42,
  }), count);
  scraps.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scraps.frustumCulled = false;
  scraps.count = 0;
  parent.add(scraps);
  return scraps;
}

function gear(parent, count, outer, root, hole, depth, material) {
  const shape = new THREE.Shape();
  for (let i = 0; i < count; i++) {
    for (const [step, r] of [[0, root], [0.14, outer], [0.58, outer], [0.72, root]]) {
      const a = (i + step) * TAU / count;
      if (!i && !step) shape.moveTo(r, 0);
      else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
  }
  shape.closePath();
  const opening = new THREE.Path();
  opening.absarc(0, 0, hole, 0, TAU, true);
  shape.holes.push(opening);
  const rim = mesh(parent, new THREE.ExtrudeGeometry(shape, {
    depth, bevelEnabled: true, bevelSize: 0.10, bevelThickness: 0.08, bevelSegments: 1, steps: 1,
  }), material);
  addInkOutline(rim, 1.022, INK);
  return rim;
}

// ==================== Armored Fissure Night-Sea Five Titans (Unified for Shot 9 & Live Combat) ====================

const BOSS_SCHEMES = [
  // 0: Legacy Wrench Crab (riveted rusted iron + molten amber fissures)
  { shell: 0x3b2c32, armor: 0x6b4744, trim: 0x9c6b4d, glow: 0xffa64d, haze: 0xd86b3a },
  // 1: Overreach Cyclops Judge Golem (obsidian throne + crimson-magenta fissures)
  { shell: 0x1e192d, armor: 0x4b2a4f, trim: 0x9b5a7c, glow: 0xff4f7b, haze: 0xd43b6a },
  // 2: Sycophancy Mirage Empress Jellyfish (iridescent violet canopy + gilded rose aura)
  { shell: 0x4d2d74, armor: 0x8952b8, trim: 0xe6b868, glow: 0xf4a8ff, haze: 0xaa5be0 },
  // 3: Mist Archive-Eater Leviathan (abyssal slate armor + lantern teal fissures)
  { shell: 0x1e3545, armor: 0x355c6e, trim: 0x62969c, glow: 0x7ef6df, haze: 0x3ba89d },
  // 4: Collapse Overload Prism Colossus (charred obsidian obelisk + scarlet overload core)
  { shell: 0x1d1a2e, armor: 0x3f3659, trim: 0x7a6994, glow: 0xff3b5c, haze: 0xe83b5c },
];

// Boss 0: Legacy Wrench Crab (multi-tiered riveted iron carapace + molten fissure seams + asymmetric giant gear-wrench claw)
function buildWrenchCrab(root, mats, orb, shard) {
  const { shell, armor, trim, glow, dark } = mats;
  const carapace = group(root, 'crab-carapace');
  // Layered faceted dorsal armor plates
  const dome = mesh(carapace, new THREE.DodecahedronGeometry(2.55, 1), shell, 0, 0.35, -0.2);
  dome.scale.set(1.38, 0.78, 1.05);
  addInkOutline(dome, 1.028, INK);
  for (let i = 0; i < 4; i++) {
    const tier = mesh(carapace, new THREE.CylinderGeometry(2.8 - i * 0.48, 3.1 - i * 0.45, 0.56, 8), i % 2 ? armor : shell, 0, 0.3 + i * 0.56, -0.25 - i * 0.14);
    tier.scale.set(1.18, 1, 0.86);
    addInkOutline(tier, 1.025, INK);
    mesh(carapace, makeBeveledRingGeo(2.85 - i * 0.46, 2.68 - i * 0.46, 0.08, 16), glow, 0, 0.06 + i * 0.56, -0.22 - i * 0.14).rotation.x = Math.PI / 2;
  }
  // Jagged glowing molten fissure veins etched across front carapace
  for (const side of [-1, 1]) {
    ribbon(carapace, [
      vec(side * 0.35, 1.95, 1.55),
      vec(side * 1.15, 1.45, 2.05),
      vec(side * 1.85, 0.95, 1.92),
      vec(side * 2.55, 0.45, 1.35),
    ], glow, 0.09, 12);
    // Fierce angular armored brow plates (V-angled downward toward center) + piercing twin optic slits
    const brow = mesh(carapace, new THREE.BoxGeometry(1.15, 0.32, 0.55), armor, side * 0.92, 0.96, 2.28);
    brow.rotation.z = side * 0.28;
    addInkOutline(brow, 1.03, INK);
    const optic = mesh(carapace, new THREE.BoxGeometry(0.76, 0.19, 0.22), glow, side * 0.92, 0.72, 2.46);
    optic.rotation.z = side * 0.24;
  }
  // Recessed furnace jaw grille + dorsal exhaust pipes
  mesh(carapace, new THREE.BoxGeometry(2.3, 0.48, 0.58), dark, 0, -0.04, 2.28);
  const visor = mesh(carapace, new THREE.BoxGeometry(1.95, 0.20, 0.20), glow, 0, -0.04, 2.54);
  for (const sx of [-1.45, -0.72, 0.72, 1.45]) {
    mesh(carapace, new THREE.CylinderGeometry(0.18, 0.26, 1.25, 6), trim, sx * 1.15, 2.25, -0.55).rotation.z = -sx * 0.24;
  }
  // Right asymmetric giant toothed gear-wrench claw
  const rightArm = group(root);
  rightArm.position.set(2.8, -0.2, 0.4);
  ribbon(rightArm, [vec(0, 0, 0), vec(1.5, 0.4, 0.7), vec(2.4, 1.5, 1.4)], armor, 0.54, 18);
  const wrenchWheel = gear(rightArm, 12, 2.05, 1.62, 0.92, 0.46, armor);
  wrenchWheel.position.set(2.55, 1.85, 1.55);
  wrenchWheel.rotation.y = -0.35;
  mesh(rightArm, makeBeveledRingGeo(1.18, 0.94, 0.12, 18), glow, 2.55, 1.85, 1.82).rotation.y = -0.35;
  const jawTop = mesh(rightArm, new THREE.BoxGeometry(1.75, 0.58, 0.56), trim, 3.25, 2.95, 1.95);
  jawTop.rotation.z = -0.28;
  const jawBot = mesh(rightArm, new THREE.BoxGeometry(1.65, 0.52, 0.54), shell, 3.35, 0.85, 2.05);
  jawBot.rotation.z = 0.26;
  // Left riveted forked crusher pincer + crab legs
  const leftArm = group(root);
  leftArm.position.set(-2.7, -0.35, 0.5);
  ribbon(leftArm, [vec(0, 0, 0), vec(-1.25, -0.1, 0.85), vec(-1.85, 0.72, 1.65)], shell, 0.44, 16);
  const leftHub = mesh(leftArm, new THREE.CylinderGeometry(0.55, 0.62, 0.55, 8), armor, -1.95, 0.82, 1.75);
  leftHub.rotation.x = Math.PI / 2;
  ribbon(leftArm, [vec(-1.95, 0.95, 1.8), vec(-2.75, 1.55, 2.2), vec(-2.45, 2.15, 2.45)], trim, 0.28, 12);
  ribbon(leftArm, [vec(-1.95, 0.65, 1.8), vec(-2.85, 0.45, 2.25), vec(-2.55, 1.05, 2.5)], shell, 0.24, 12);
  mesh(leftArm, orb, glow, -1.95, 0.82, 2.06).scale.setScalar(0.24);
  const legs = [];
  for (const side of [-1, 1]) {
    for (let k = 0; k < 3; k++) {
      const leg = group(root);
      leg.position.set(side * (2.6 + k * 0.25), -0.85, -0.8 + k * 0.7);
      ribbon(leg, [vec(0, 0, 0), vec(side * 1.4, -0.4, 0.2), vec(side * 2.1, -2.2, 0.4)], shell, 0.24, 12);
      mesh(leg, shard, glow, side * 1.4, -0.4, 0.2).scale.setScalar(0.24);
      legs.push({ leg, side, k });
    }
  }
  return (time, attack) => {
    wrenchWheel.rotation.z = -time * (1.25 + attack * 2.4);
    rightArm.rotation.z = Math.sin(time * 2.1) * 0.12 + attack * 0.32;
    jawTop.rotation.z = -0.28 - 0.22 * attack - 0.08 * Math.sin(time * 4.2);
    jawBot.rotation.z = 0.26 + 0.22 * attack + 0.08 * Math.sin(time * 4.2);
    leftArm.rotation.x = 0.14 * Math.sin(time * 2.6) + attack * 0.45;
    visor.scale.x = 1 + 0.14 * Math.sin(time * 6.5) + attack * 0.18;
    legs.forEach(({ leg, side, k }) => {
      leg.rotation.z = side * (0.14 * Math.sin(time * 3.1 + k * 1.4));
    });
  };
}

// Boss 1: Overreach Cyclops Judge Golem (floating obsidian throne + cracked gavel + single burning eye + 4 mechanical arms)
function buildJudgeGolem(root, mats, orb, shard) {
  const { shell, armor, trim, glow, dark } = mats;
  // Floating jagged obsidian throne backdrop
  const throne = group(root, 'obsidian-throne');
  const seat = mesh(throne, new THREE.CylinderGeometry(2.6, 1.5, 2.2, 6), shell, 0, -1.65, -0.6);
  addInkOutline(seat, 1.028, INK);
  for (let i = -2; i <= 2; i++) {
    const h = 4.8 - Math.abs(i) * 0.72;
    const spire = mesh(throne, new THREE.BoxGeometry(0.88, h, 0.64), i % 2 ? armor : shell, i * 0.96, h * 0.42 - 0.6, -1.55 + Math.abs(i) * 0.18);
    spire.rotation.z = -i * 0.09;
    addInkOutline(spire, 1.025, INK);
    mesh(throne, new THREE.BoxGeometry(0.16, h * 0.75, 0.72), glow, i * 0.96, h * 0.42 - 0.6, -1.52 + Math.abs(i) * 0.18).rotation.z = -i * 0.09;
  }
  // Faceted iron cyclops helm + burning shutter iris
  const helm = mesh(root, new THREE.OctahedronGeometry(1.75, 1), armor, 0, 1.25, 0.45);
  helm.scale.set(1.06, 1.28, 0.96);
  addInkOutline(helm, 1.03, INK);
  const iris = group(root);
  iris.position.set(0, 1.32, 1.98);
  mesh(iris, makeBeveledRingGeo(0.92, 0.68, 0.16, 18), trim);
  mesh(iris, new THREE.CircleGeometry(0.68, 24), glow, 0, 0, 0.05);
  const pupil = mesh(iris, orb, dark, 0, 0, 0.12);
  pupil.scale.set(0.24, 0.62, 0.15);
  // Horned crown plates
  for (const side of [-1, 1]) {
    ribbon(root, [vec(side * 1.1, 2.2, 0.3), vec(side * 2.2, 3.6, 0.1), vec(side * 1.5, 4.6, 0.5)], trim, 0.26, 14);
  }
  // Giant fissure-cracked iron judgment gavel held on right
  const gavelArm = group(root);
  gavelArm.position.set(2.55, 0.45, 0.6);
  ribbon(gavelArm, [vec(0, 0, 0), vec(1.4, 0.9, 0.6), vec(1.85, 2.2, 1.2)], armor, 0.34, 14);
  const gavel = group(gavelArm);
  gavel.position.set(1.85, 2.2, 1.2);
  mesh(gavel, new THREE.CylinderGeometry(0.18, 0.22, 3.8, 8), trim, 0, 0.6, 0);
  const head = mesh(gavel, new THREE.CylinderGeometry(0.95, 0.95, 2.55, 8), shell, 0, 2.2, 0);
  head.rotation.z = Math.PI / 2;
  addInkOutline(head, 1.03, INK);
  mesh(gavel, makeBeveledRingGeo(1.02, 0.88, 0.14, 16), glow, 0, 2.2, 0).rotation.y = Math.PI / 2;
  // 3 additional runaway mechanical arms reaching out
  const extraArms = [[-2.4, 1.2, 0.4, -1], [-2.2, -0.4, 0.8, -1], [2.2, -0.8, 0.9, 1]].map(([ax, ay, az, side], idx) => {
    const arm = group(root);
    arm.position.set(ax, ay, az);
    ribbon(arm, [vec(0, 0, 0), vec(side * 1.5, 0.5 - idx * 0.25, 0.9), vec(side * 2.4, -0.2, 1.85)], shell, 0.26, 14);
    mesh(arm, shard, glow, side * 2.45, -0.2, 1.95).scale.set(0.32, 0.72, 0.32);
    return { arm, side, idx };
  });
  return (time, attack) => {
    iris.position.x = Math.sin(time * 1.8) * (1 - attack) * 0.28;
    pupil.scale.x = 0.24 + attack * 0.26;
    gavelArm.rotation.x = -0.25 + attack * 1.15 + Math.sin(time * 2.1) * 0.12;
    gavelArm.rotation.z = -0.18 - attack * 0.35;
    extraArms.forEach(({ arm, side, idx }) => {
      arm.rotation.y = side * (0.22 * Math.sin(time * 2.7 + idx) + attack * 0.38);
      arm.rotation.z = Math.sin(time * 2.2 - idx) * 0.18;
    });
  };
}

// Boss 2: Sycophancy Mirage Empress Jellyfish (translucent violet-gold canopy + crown tentacles + hypnotic mist)
function buildMirageJelly(root, mats, orb, shard) {
  const { armor, trim, glow } = mats;
  const bellMat = new THREE.MeshPhysicalMaterial({
    color: 0x7b44b5, emissive: 0x58228a, emissiveIntensity: 0.75,
    roughness: 0.18, metalness: 0.12, transparent: true, opacity: 0.76, side: THREE.DoubleSide,
  });
  const canopy = group(root, 'jelly-canopy');
  const dome = mesh(canopy, new THREE.SphereGeometry(3.15, 22, 14, 0, TAU, 0, Math.PI * 0.62), bellMat, 0, 0.35, 0);
  dome.scale.set(1.18, 0.92, 1.05);
  // Gilded filigree meridian ribs over the canopy
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const pts = [vec(0, 3.2, 0), vec(Math.cos(a) * 2.4, 2.2, Math.sin(a) * 2.2), vec(Math.cos(a) * 3.55, 0.2, Math.sin(a) * 3.2)];
    ribbon(canopy, pts, i % 2 ? trim : glow, 0.11, 14);
  }
  // Ornate Empress crown atop bell
  mesh(canopy, makeBeveledRingGeo(1.45, 1.15, 0.18, 20), trim, 0, 3.35, 0).rotation.x = Math.PI / 2;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    const sp = mesh(canopy, shard, i % 2 ? glow : trim, Math.cos(a) * 1.3, 4.15, Math.sin(a) * 1.3);
    sp.scale.set(0.24, 0.85, 0.24);
  }
  // Inner hypnotic core + twin crescent eyes
  const heart = mesh(canopy, shard, glow, 0, 1.35, 0);
  heart.scale.set(0.95, 1.45, 0.95);
  for (const sx of [-1.05, 1.05]) {
    const eye = mesh(canopy, orb, glow, sx, 1.15, 2.85);
    eye.scale.set(0.46, 0.22, 0.18);
    eye.rotation.z = sx * -0.22;
  }
  // 8 undulating luminescent tentacles
  const tentacles = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + 0.2;
    const r = 1.65 + (i % 2) * 0.95;
    const tent = group(root);
    tent.position.set(Math.cos(a) * r, 0.15, Math.sin(a) * r * 0.85);
    const len = 3.4 + (i % 3) * 0.95;
    ribbon(tent, [
      vec(0, 0, 0), vec(Math.cos(a) * 0.55, -len * 0.35, Math.sin(a) * 0.45),
      vec(-Math.cos(a) * 0.35, -len * 0.7, Math.sin(a) * 0.3), vec(Math.cos(a) * 0.4, -len, -0.2),
    ], i % 2 ? armor : glow, i % 2 ? 0.18 : 0.12, 18);
    mesh(tent, orb, glow, Math.cos(a) * 0.4, -len, -0.2).scale.setScalar(0.24);
    tentacles.push({ tent, i });
  }
  // Hypnotic rose-violet mist halos
  for (let i = 0; i < 3; i++) {
    const mist = makeGlowSprite(i % 2 ? 0xe89eff : 0xffcf88, 6.2 + i * 1.8, 0.36);
    mist.position.set((i - 1) * 2.2, -1.6 - i * 0.4, -0.5);
    root.add(mist);
  }
  return (time, attack) => {
    const pulseBell = 1 + 0.08 * Math.sin(time * 2.6) + attack * 0.14;
    canopy.scale.set(pulseBell, 1 / Math.sqrt(pulseBell), pulseBell);
    heart.rotation.y = time * 2.2;
    tentacles.forEach(({ tent, i }) => {
      tent.rotation.x = Math.sin(time * 2.8 + i * 0.8) * (0.24 + attack * 0.22);
      tent.rotation.z = Math.cos(time * 2.3 - i * 0.7) * 0.20;
    });
  };
}

// Boss 3: Mist Archive-Eater Leviathan (armored abyssal jaws + glowing angler lantern + spiraling book-page vortex)
function buildArchiveLeviathan(root, mats, orb, shard) {
  const { shell, armor, trim, glow, dark } = mats;
  const upperJaw = group(root, 'leviathan-upper-jaw');
  const skull = mesh(upperJaw, new THREE.DodecahedronGeometry(2.35, 1), shell, 0, 0.95, -0.15);
  skull.scale.set(1.22, 0.78, 1.38);
  addInkOutline(skull, 1.03, INK);
  // Sculpted armored snout crest + glowing teal fissure ridges
  const snout = mesh(upperJaw, new THREE.ConeGeometry(2.05, 2.45, 6), armor, 0, 0.58, 1.78);
  snout.rotation.x = Math.PI / 2;
  snout.scale.set(1.18, 1.0, 0.52);
  addInkOutline(snout, 1.03, INK);
  for (const side of [-1, 1]) {
    ribbon(upperJaw, [vec(side * 0.45, 1.75, 0.8), vec(side * 1.35, 1.25, 1.6), vec(side * 1.9, 0.55, 1.9)], glow, 0.09, 12);
    const finWing = mesh(upperJaw, shard, armor, side * 2.55, 0.65, -0.2);
    finWing.scale.set(1.25, 0.35, 1.55);
    finWing.rotation.z = side * -0.45;
  }
  // Armored dorsal fin spines
  for (let i = 0; i < 5; i++) {
    const fin = mesh(upperJaw, shard, i % 2 ? armor : shell, 0, 2.45 - i * 0.22, -0.5 - i * 0.65);
    fin.scale.set(0.30, 1.38 - i * 0.12, 0.95);
    fin.rotation.x = -0.35 - i * 0.12;
  }
  // Sharp upper fangs
  for (const fx of [-1.45, -0.78, 0, 0.78, 1.45]) {
    const tooth = mesh(upperJaw, new THREE.ConeGeometry(0.22, 1.02, 5), trim, fx, -0.05, 2.45 - Math.abs(fx) * 0.42);
    tooth.rotation.x = Math.PI;
  }
  // Piercing bioluminescent abyssal eyes
  for (const sx of [-1.35, 1.35]) {
    mesh(upperJaw, orb, glow, sx, 1.12, 2.15).scale.set(0.52, 0.24, 0.22);
  }
  // Dangling bioluminescent deep-sea angler lantern lure
  const lure = group(upperJaw);
  ribbon(lure, [vec(0, 2.0, 0.5), vec(0.1, 3.55, 2.0), vec(0, 2.68, 3.45)], armor, 0.12, 14);
  mesh(lure, orb, glow, 0, 2.48, 3.45).scale.setScalar(0.52);
  const lureHalo = makeGlowSprite(0x7ef6df, 4.8, 0.68);
  lureHalo.position.set(0, 2.48, 3.45);
  lure.add(lureHalo);
  // Sculpted curved tapered lower mandible (no flat rectangular box!)
  const lowerJaw = group(root, 'leviathan-lower-jaw');
  lowerJaw.position.set(0, -0.58, 0.15);
  const chin = mesh(lowerJaw, new THREE.ConeGeometry(1.85, 2.85, 6), armor, 0, -0.28, 1.32);
  chin.rotation.x = Math.PI / 2;
  chin.scale.set(1.12, 1.0, 0.44);
  addInkOutline(chin, 1.03, INK);
  for (const side of [-1, 1]) {
    ribbon(lowerJaw, [vec(side * 1.85, -0.05, 0.2), vec(side * 1.48, -0.24, 1.55), vec(side * 0.45, -0.18, 2.55)], shell, 0.28, 12);
    ribbon(lowerJaw, [vec(side * 1.55, -0.28, 0.8), vec(side * 0.95, -0.32, 2.0)], glow, 0.08, 10);
  }
  for (const fx of [-1.25, -0.52, 0.52, 1.25]) {
    mesh(lowerJaw, new THREE.ConeGeometry(0.19, 0.92, 5), trim, fx, 0.26, 2.25 - Math.abs(fx) * 0.42);
  }
  mesh(root, orb, dark, 0, -0.08, 0.45).scale.set(1.55, 1.05, 1.25);
  mesh(root, orb, glow, 0, -0.08, 1.15).scale.set(0.92, 0.52, 0.42);
  // Swirling vortex of torn pages & mist ribbons around the maw
  const vortex = group(root);
  for (let i = 0; i < 3; i++) {
    const pts = Array.from({ length: 24 }, (_, step) => {
      const u = step / 23;
      const r = 1.65 + u * 3.1;
      const a = i * (TAU / 3) + u * 3.2;
      return vec(Math.cos(a) * r, Math.sin(a) * r * 0.78, 1.8 - u * 3.2);
    });
    ribbon(vortex, pts, i === 0 ? glow : trim, 0.11, 24);
  }
  return (time, attack) => {
    lowerJaw.rotation.x = 0.22 + 0.16 * Math.sin(time * 2.5) + attack * 0.48;
    upperJaw.rotation.x = -0.06 - attack * 0.18;
    lure.rotation.z = Math.sin(time * 3.1) * 0.16;
    vortex.rotation.z = time * (1.45 + attack * 1.4);
  };
}

// Boss 4: Collapse Overload Prism Colossus (7 dim shattered pylons + blazing central scarlet overload obelisk)
function buildOverloadPrism(root, mats, orb, shard) {
  const { shell, armor, trim, glow, dark } = mats;
  // Blazing central unbalanced obelisk titan
  const core = group(root, 'overload-obelisk');
  const mainSpire = mesh(core, new THREE.OctahedronGeometry(2.35, 0), dark, 0, 0.65, 0);
  mainSpire.scale.set(0.92, 2.35, 0.92);
  addInkOutline(mainSpire, 1.03, INK);
  // Glowing scarlet fissure bands wrapping the central obelisk
  for (const y of [-1.2, 0.15, 1.5, 2.7]) {
    const band = mesh(core, makeBeveledRingGeo(1.78 - Math.abs(y - 0.6) * 0.28, 1.48 - Math.abs(y - 0.6) * 0.26, 0.15, 8), glow, 0, y, 0);
    band.rotation.set(Math.PI / 2 + 0.12 * y, 0, y * 0.4);
  }
  const heart = mesh(core, shard, glow, 0, 0.85, 1.35);
  heart.scale.set(0.62, 1.45, 0.45);
  const coreFlare = makeGlowSprite(0xff4668, 8.2, 0.75);
  coreFlare.position.set(0, 0.85, 1.2);
  core.add(coreFlare);
  // 7 dim, shattered, tilted dormant satellite prism pylons (visualizing MoE 1/8 collapse)
  const satellites = [];
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU + 0.35;
    const rad = 3.9 + (i % 2) * 0.75;
    const pylon = group(root);
    pylon.position.set(Math.cos(a) * rad, -0.6 + (i % 3) * 0.85, Math.sin(a) * rad * 0.55 - 0.8);
    pylon.rotation.set(0.25 * Math.sin(i * 2), a, 0.32 * Math.cos(i * 1.7));
    const lower = mesh(pylon, new THREE.CylinderGeometry(0.32, 0.56, 2.1, 6), shell, 0, -0.65, 0);
    addInkOutline(lower, 1.03, INK);
    const crackedTop = mesh(pylon, new THREE.ConeGeometry(0.34, 1.25, 6), armor, 0.18, 1.05, 0.1);
    crackedTop.rotation.z = -0.34;
    mesh(pylon, orb, trim, 0, 0.4, 0).scale.setScalar(0.16);
    satellites.push({ pylon, i });
  }
  // Jagged overload lightning crown ribbons
  const crownArcs = group(core);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU;
    ribbon(crownArcs, [
      vec(Math.cos(a) * 1.1, 3.4, Math.sin(a) * 1.1),
      vec(Math.cos(a + 0.5) * 2.2, 2.1, Math.sin(a + 0.5) * 2.2),
      vec(Math.cos(a + 1.1) * 1.5, 0.4, Math.sin(a + 1.1) * 1.5),
    ], glow, 0.10, 14);
  }
  return (time, attack) => {
    core.rotation.y = time * (0.68 + attack * 1.2);
    crownArcs.rotation.y = -time * 1.8;
    heart.scale.y = 1.45 + 0.25 * Math.sin(time * 9.5) + attack * 0.4;
    coreFlare.scale.setScalar(8.2 + 2.4 * Math.sin(time * 8.2) + attack * 3.5);
    satellites.forEach(({ pylon, i }) => {
      pylon.position.y = -0.6 + (i % 3) * 0.85 + Math.sin(time * 1.3 + i) * 0.22;
    });
  };
}

const BOSS_BUILDERS = [
  ['wrench-crab', buildWrenchCrab],
  ['judge-golem', buildJudgeGolem],
  ['mirage-jelly', buildMirageJelly],
  ['archive-leviathan', buildArchiveLeviathan],
  ['overload-prism', buildOverloadPrism],
];

function makeBossMaterials(scheme, { fog = true } = {}) {
  return {
    shell: toonMaterial({ color: scheme.shell, emissive: scheme.shell, emissiveIntensity: 0.42, fog }),
    armor: toonMaterial({ color: scheme.armor, emissive: scheme.armor, emissiveIntensity: 0.52, fog }),
    trim: toonMaterial({ color: scheme.trim, emissive: scheme.trim, emissiveIntensity: 0.48, fog }),
    glow: basic(scheme.glow, { fog }),
    dark: basic(0x120d22, { fog }),
  };
}

function mountBlenderBoss(parentForm, bossIdx, { fog = true } = {}) {
  const factory = dioramasMod?.createBlenderBossGroup;
  if (typeof factory !== 'function') return null;
  try {
    const built = factory(bossIdx);
    if (!built) return null;
    const node = built.isObject3D ? built : (built.group?.isObject3D ? built.group : null);
    if (!node) return null;
    let meshCount = 0;
    node.traverse(child => {
      if (!child.isMesh) return;
      meshCount += 1;
      child.castShadow = true;
      child.receiveShadow = true;
      if (!fog && child.material) {
        if (Array.isArray(child.material)) {
          child.material = child.material.map(m => {
            if (!m || m.fog === false) return m;
            const c = m.clone();
            c.fog = false;
            return c;
          });
        } else if (child.material.fog !== false) {
          child.material = child.material.clone();
          child.material.fog = false;
        }
      }
    });
    if (meshCount === 0) return null;
    const bounds = new THREE.Box3().setFromObject(node);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    bounds.getSize(size);
    bounds.getCenter(center);
    const maxSpan = Math.max(size.x, size.y, size.z);
    const normScale = maxSpan > 0.05 && (maxSpan < 4.4 || maxSpan > 9.6)
      ? THREE.MathUtils.clamp(6.8 / maxSpan, 0.38, 2.8)
      : 1;
    const pivot = group(parentForm, 'blender-boss-pivot-' + bossIdx);
    node.scale.multiplyScalar(normScale);
    node.position.set(
      -center.x * normScale,
      -center.y * normScale + 0.55,
      -center.z * normScale,
    );
    pivot.add(node);
    const extPose = typeof built.pose === 'function'
      ? built.pose
      : (typeof built.update === 'function'
        ? built.update
        : (typeof node.userData?.pose === 'function'
          ? node.userData.pose
          : (typeof node.userData?.update === 'function' ? node.userData.update : null)));
    return (time, attack = 0) => {
      if (extPose) extPose(time, attack);
      const bob = Math.sin(time * 2.1 + bossIdx * 1.1) * 0.16;
      pivot.position.y = bob + attack * 0.18;
      pivot.position.z = attack * 0.52;
      pivot.rotation.x = attack * 0.14 + Math.sin(time * 1.6 + bossIdx) * 0.035;
      pivot.rotation.y = Math.sin(time * 1.25 + bossIdx * 0.8) * 0.08;
      pivot.scale.setScalar(1 + attack * 0.06);
    };
  } catch (_) {
    return null;
  }
}

// Multi-layer Honeycomb Hexagonal Rune Shield (reusable for Shot 9 & combat ward)
function createHexRuneShield(parent, hexTex) {
  const root = group(parent, 'honeycomb-rune-shield');
  root.visible = false;
  const domeMat = basic(MINT, {
    map: hexTex, transparent: true, opacity: 0, depthWrite: false,
    blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
  const dome = mesh(root, new THREE.SphereGeometry(5.6, 26, 18, 0, TAU, 0, Math.PI * 0.56), domeMat);
  dome.rotation.x = Math.PI / 2;
  const ringMat = basic(GOLD, { transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const outerRing = mesh(root, makeBeveledRingGeo(5.65, 5.38, 0.08, 6), ringMat, 0, 0, 0.35);
  const innerRing = mesh(root, makeBeveledRingGeo(4.15, 3.96, 0.06, 6), domeMat, 0, 0, 1.35);
  const coreGlow = makeGlowSprite(MINT, 12, 0);
  coreGlow.position.z = 1.6;
  root.add(coreGlow);

  function update(strength, time) {
    root.visible = strength > 0.01;
    if (!root.visible) return;
    domeMat.opacity = 0.68 * strength;
    ringMat.opacity = 0.85 * strength;
    coreGlow.material.opacity = 0.32 * strength;
    outerRing.rotation.z = time * 0.55;
    innerRing.rotation.z = -time * 0.88;
    const s = 0.72 + 0.32 * strength;
    root.scale.setScalar(s);
  }
  return { root, update };
}

function makeScrollWispGeo() {
  const w = 0.96, h = 0.44, segX = 10, segY = 3;
  const geo = new THREE.PlaneGeometry(w, h, segX, segY);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const u = x / (w * 0.5);
    const v = y / (h * 0.5);
    const wave = Math.sin(u * Math.PI * 0.85) * 0.14 + Math.cos(u * Math.PI * 1.6) * 0.045;
    const lipCurl = u > 0.55 ? Math.pow((u - 0.55) / 0.45, 2) * 0.16 : 0;
    const taper = 1 - 0.18 * Math.abs(u);
    pos.setY(i, y * taper + Math.sin(u * 1.8) * 0.03);
    pos.setZ(i, wave - lipCurl + u * v * 0.055);
  }
  geo.computeVertexNormals();
  return geo;
}

function makeScrollWispTex() {
  const canvas = document.createElement('canvas');
  canvas.width = 192;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 192, 96);
  const paper = ctx.createLinearGradient(10, 8, 182, 88);
  paper.addColorStop(0, 'rgba(255, 250, 232, 0.95)');
  paper.addColorStop(0.55, 'rgba(248, 232, 192, 0.92)');
  paper.addColorStop(1, 'rgba(222, 196, 152, 0.86)');
  ctx.beginPath();
  [[10, 20], [34, 10], [76, 13], [124, 8], [168, 14], [183, 28],
    [179, 54], [184, 74], [162, 86], [116, 83], [68, 88], [24, 84], [8, 66], [13, 42]].forEach(([x, y], i) => {
    if (i) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
  });
  ctx.closePath();
  ctx.fillStyle = paper;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 236, 178, 0.82)';
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = 'rgba(116, 78, 52, 0.42)';
  ctx.lineWidth = 2;
  for (const xLine of [34, 58, 82, 108, 134]) {
    ctx.beginPath();
    ctx.moveTo(xLine, 22);
    ctx.lineTo(xLine, 72);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(72, 46, 58, 0.72)';
  ctx.fillRect(42, 26, 9, 34);
  ctx.fillRect(66, 30, 8, 26);
  ctx.fillRect(92, 24, 8, 38);
  ctx.fillRect(116, 32, 8, 22);
  ctx.fillStyle = 'rgba(214, 106, 82, 0.78)';
  ctx.beginPath();
  ctx.arc(156, 62, 6.5, 0, TAU);
  ctx.fill();
  ctx.restore();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createAnomaly(scene, texture, hexTex) {
  const body = group(scene, 'runaway-anomaly');
  body.visible = false;
  const inner = group(body, 'anomaly-form');
  const orb = new THREE.SphereGeometry(1, 20, 14);
  const shard = new THREE.OctahedronGeometry(1);
  const forms = BOSS_BUILDERS.map(([name, build], i) => {
    const form = group(inner, name);
    const blenderPose = mountBlenderBoss(form, i, { fog: true });
    if (blenderPose) return { form, pose: blenderPose, isBlender: true };
    const mats = makeBossMaterials(BOSS_SCHEMES[i], { fog: true });
    return { form, pose: build(form, mats, orb, shard), isBlender: false };
  });

  // Dedicated 3-point dramatic follow lighting rig for Night-Shift Boss clarity (warm-gold rim + sky-cyan key + amber core)
  const bossLightRig = group(body, 'boss-three-point-lights');
  const bossRimLight = new THREE.PointLight(0xffd278, 46, 24, 1.3);
  bossRimLight.position.set(-3.6, 3.4, -2.6);
  const bossKeyLight = new THREE.PointLight(0x82e6ff, 36, 24, 1.3);
  bossKeyLight.position.set(2.9, 1.9, 4.4);
  const bossEmberLight = new THREE.PointLight(0xff963c, 22, 15, 1.45);
  bossEmberLight.position.set(0.0, 0.45, 2.6);
  bossLightRig.add(bossRimLight, bossKeyLight, bossEmberLight);

  const haze = makeGlowSprite(0xc34c8a, 16, 0.24);
  haze.position.z = -3.1;
  body.add(haze);
  const wardRing = mesh(body, makeBeveledRingGeo(4.95, 4.74, 0.06, 6), basic(GOLD, {
    map: hexTex, transparent: true, opacity: 0.24, depthWrite: false, blending: THREE.AdditiveBlending,
  }), 0, 0.25, -1.15);

  const scrollTex = makeScrollWispTex();
  const scrollCount = 22;
  const scraps = new THREE.InstancedMesh(makeScrollWispGeo(), basic(0xffffff, {
    map: scrollTex, side: THREE.DoubleSide, transparent: true, opacity: 0.88, depthWrite: false,
  }), scrollCount);
  scraps.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scraps.frustumCulled = false;
  scraps.count = 0;
  body.add(scraps);

  const pose = new THREE.Object3D();
  const tint = new THREE.Color();
  const arcGeo = new THREE.BufferGeometry();
  const arcs = new THREE.BufferAttribute(new Float32Array(3 * 8 * 2 * 3), 3).setUsage(THREE.DynamicDrawUsage);
  arcGeo.setAttribute('position', arcs);
  const arcMat = new THREE.LineBasicMaterial({ color: 0xe480ad, transparent: true, opacity: 0.42, depthWrite: false, toneMapped: false });
  const electric = new THREE.LineSegments(arcGeo, arcMat);
  electric.frustumCulled = false;
  body.add(electric);
  let current = -1;
  const scrollPalette = [0xfff6e2, 0xc8fbf0, 0xffe4aa, 0xe2d8ff];

  function poseAnomaly(index, time, { scale = 1, attack = 0, defeat = -1 } = {}) {
    if (index !== current) {
      current = index;
      forms.forEach(({ form }, i) => { form.visible = i === index; });
    }
    const collapse = ease(0.13, 1.20, defeat);
    const dissolve = ease(0, 1.86, defeat);
    body.visible = scale > 0.002 && dissolve < 1;
    if (!body.visible) return;
    body.scale.setScalar(scale * (1 + attack * 0.08));
    inner.visible = collapse < 1;
    inner.scale.setScalar(1 - collapse * 0.94);
    inner.rotation.z = 0.045 * Math.sin(time * 1.73) + collapse * 1.30;
    inner.rotation.y = 0.11 * Math.sin(time * 1.4) + collapse * 1.18;
    forms[index].pose(time, attack);
    const sc = BOSS_SCHEMES[index];
    bossEmberLight.color.setHex(defeat >= 0 ? GOLD : sc.glow);
    bossEmberLight.intensity = (20 + attack * 18 + 3.5 * Math.sin(time * 5.6)) * (1 - dissolve * 0.7);
    bossRimLight.intensity = (46 + attack * 14) * (1 - dissolve * 0.5);
    bossKeyLight.intensity = (36 + attack * 10) * (1 - dissolve * 0.5);
    haze.material.color.setHex(defeat >= 0 ? GOLD : sc.haze);
    haze.material.opacity = (0.22 + attack * 0.20) * (1 - dissolve);
    haze.scale.setScalar(15.5 + 5 * dissolve);
    wardRing.visible = collapse < 0.75;
    wardRing.material.color.setHex(defeat >= 0 ? GOLD : sc.glow);
    wardRing.material.opacity = (0.20 + attack * 0.34) * (1 - collapse);
    wardRing.rotation.z = time * 0.55;
    scraps.count = Math.ceil(scrollCount * (1 - dissolve));
    for (let i = 0; i < scraps.count; i++) {
      const a = i * 2.39996 + time * (0.48 + (i % 3) * 0.14);
      const r = 5.15 + 0.68 * Math.cos(i * 5.1 + time * 1.4) + dissolve * (2.2 + i % 5);
      const flutter = Math.sin(time * 2.6 + i * 1.3) * 0.24;
      pose.position.set(
        Math.cos(a) * r,
        Math.sin(a) * r * 0.74 + flutter + dissolve * 2.6,
        -0.45 + Math.sin(a - time * 1.1) * (1.35 + dissolve)
      );
      pose.rotation.set(
        0.38 * Math.sin(time * 1.9 + i),
        0.55 * Math.cos(time * 1.5 - i),
        -a + Math.PI * 0.5 + Math.sin(time * 2.2 + i) * 0.28
      );
      pose.scale.setScalar((0.34 + (i % 3) * 0.09) * (1 - dissolve * 0.6));
      pose.updateMatrix();
      scraps.setMatrixAt(i, pose.matrix);
      scraps.setColorAt(i, tint.setHex(defeat >= 0 ? (i % 2 ? GOLD : 0xfff2cc) : scrollPalette[i % scrollPalette.length]));
    }
    scraps.instanceMatrix.needsUpdate = true;
    if (scraps.instanceColor) scraps.instanceColor.needsUpdate = true;
    electric.visible = collapse < 0.65;
    arcMat.color.setHex(defeat >= 0 ? GOLD : sc.glow);
    arcMat.opacity = (0.34 + 0.18 * Math.sin(time * 19)) * (1 - collapse);
    for (let l = 0; l < 3; l++) {
      for (let i = 0; i < 16; i++) {
        const step = Math.floor((i + 1) / 2);
        const a = l * TAU / 3 + time * (l % 2 ? -2.1 : 1.41) + step * 0.15;
        const r = 4.55 + 0.42 * Math.sin(step * 12.22 + time * 28 + l * 7) + attack * 0.42;
        arcs.setXYZ(l * 16 + i, Math.cos(a) * r, Math.sin(a) * r * 0.84, -0.35 + Math.sin(step * 0.73 + l) * 0.52);
      }
    }
    arcs.needsUpdate = true;
  }
  return { body, pose: poseAnomaly };
}

function createOverlay() {
  const overlay = document.getElementById('cinemaOverlay') || document.createElement('div');
  overlay.id = 'cinemaOverlay';
  overlay.classList.add('tc-cinema', 'hidden');
  overlay.hidden = true;
  if (!overlay.parentNode) document.body.append(overlay);

  function element(tag, classes, parent) {
    const node = document.createElement(tag);
    node.className = classes;
    parent.append(node);
    return node;
  }
  overlay.replaceChildren();
  const top = element('div', 'tc-cinema-bar top', overlay);
  const bottom = element('div', 'tc-cinema-bar bottom', overlay);
  const subtitle = element('div', 'tc-cinema-sub', bottom);
  subtitle.setAttribute('aria-live', 'polite');
  subtitle.setAttribute('aria-atomic', 'true');
  const nav = element('nav', 'tc-cinema-acts', top);
  const dots = ROMAN.map(number => {
    const button = element('button', 'tc-cinema-dot', nav);
    button.type = 'button';
    element('span', 'tc-cinema-act-number', button).textContent = number;
    const label = element('span', 'tc-cinema-act-label', button);
    return { button, label };
  });
  const actions = element('div', 'tc-cinema-actions', top);
  const sound = element('button', 'tc-cinema-sound', actions);
  const skip = element('button', 'tc-cinema-skip', actions);
  sound.type = skip.type = 'button';
  return { overlay, subtitle, nav, dots, sound, skip };
}

const ISLAND_COLORS = [0x72a788, 0xd8875f, 0x55a9bb, 0xb18cd5, 0xdda75e, 0x81b3dc];
const ISLES = [
  [-25, 48, 7, 11.5], [4, 51, -5, 13.2], [32, 54, -32, 11.5],
  [-36, 61, -31, 9.6], [-11, 67, -57, 12.2], [20, 72, -70, 10.6],
];
const SEAWAY = vec(22, 43, 36);
const CABIN = vec(-106, 69, -21);
const BRIDGE_X = -56;
const BRIDGE_START = -51;
const BRIDGE_END = -26;

function cluePosition(out, local, played) {
  const rise = played ? 1 : ease(1.2, 5.4, local);
  const move = played ? ease(0.95, 2.1, local) : 0;
  return out.set(
    -0.55 - move * 0.34,
    2.25 + 0.52 * rise - move * 0.08 + Math.sin(local * 2.2) * 0.045,
    -0.25 + move * 0.28,
  ).add(CABIN);
}

function box(parent, mat, x, y, z, width, height, depth) {
  return mesh(parent, new THREE.BoxGeometry(width, height, depth), mat, x, y, z);
}

// High-resolution hand-painted calligraphy slips & gold-foil tarot cards
function propTexture(kind) {
  const canvas = document.createElement('canvas');
  const card = kind === 'card';
  canvas.width = card ? 512 : 512;
  canvas.height = card ? 768 : 256;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const ctx = canvas.getContext('2d');
  const { width, height } = canvas;
  function draw(label, symbol) {
    ctx.clearRect(0, 0, width, height);
    if (card) {
      // Rich indigo & vellum gold-foil tarot face
      const bg = ctx.createRadialGradient(width * 0.5, height * 0.34, 24, width * 0.5, height * 0.5, height * 0.65);
      bg.addColorStop(0, '#443269');
      bg.addColorStop(0.55, '#21183c');
      bg.addColorStop(1, '#140f28');
      ctx.beginPath();
      ctx.roundRect(6, 6, width - 12, height - 12, 34);
      ctx.fillStyle = bg;
      ctx.fill();
      ctx.save();
      ctx.clip();
      // Subtle engraved filigree rays
      ctx.strokeStyle = 'rgba(255,214,132,0.16)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * TAU;
        ctx.beginPath();
        ctx.moveTo(width / 2, 290);
        ctx.lineTo(width / 2 + Math.cos(a) * 320, 290 + Math.sin(a) * 320);
        ctx.stroke();
      }
      // Double gold-foil ornate frame + corner medallions
      ctx.strokeStyle = '#f5cb79';
      ctx.lineWidth = 7;
      ctx.beginPath(); ctx.roundRect(22, 22, width - 44, height - 44, 24); ctx.stroke();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = 'rgba(255,232,174,0.85)';
      ctx.beginPath(); ctx.roundRect(38, 38, width - 76, height - 76, 16); ctx.stroke();
      for (const [cx, cy] of [[52, 52], [width - 52, 52], [52, height - 52], [width - 52, height - 52]]) {
        ctx.fillStyle = '#ffdc83';
        ctx.beginPath(); ctx.arc(cx, cy, 8, 0, TAU); ctx.fill();
      }
      // Top-left crystal cost badge
      ctx.fillStyle = '#f5b84b';
      ctx.beginPath(); ctx.arc(82, 86, 30, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#fff1c4'; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = '#2d1607';
      ctx.font = 'bold 30px serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('1✦', 82, 88);
      // Central illuminated brass lens & celestial star sigil
      const cy = 305;
      const halo = ctx.createRadialGradient(width / 2, cy, 18, width / 2, cy, 152);
      halo.addColorStop(0, 'rgba(255,236,168,0.45)');
      halo.addColorStop(0.6, 'rgba(255,194,96,0.14)');
      halo.addColorStop(1, 'rgba(255,194,96,0)');
      ctx.fillStyle = halo;
      ctx.beginPath(); ctx.arc(width / 2, cy, 152, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#ffd985';
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(width / 2, cy, 126, 0, TAU); ctx.stroke();
      ctx.lineWidth = 2.5;
      ctx.setLineDash([10, 8]);
      ctx.beginPath(); ctx.arc(width / 2, cy, 102, 0, TAU); ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = '#94f5de';
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * TAU - Math.PI / 2;
        const px = width / 2 + Math.cos(a) * 84;
        const py = cy + Math.sin(a) * 84;
        if (k) ctx.lineTo(px, py); else ctx.moveTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.font = 'bold 124px serif';
      ctx.fillStyle = '#fff5cf';
      ctx.fillText(symbol || '✦', width / 2, cy + 8);
      // Warm parchment title banner near bottom
      ctx.fillStyle = 'rgba(255,239,198,0.14)';
      ctx.beginPath(); ctx.roundRect(62, 515, width - 124, 154, 18); ctx.fill();
      ctx.strokeStyle = 'rgba(255,214,132,0.58)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#fff3ca';
      ctx.font = '700 54px serif';
      ctx.fillText(label, width / 2, 578, width - 150);
      ctx.fillStyle = '#94f5de';
      ctx.font = '600 28px sans-serif';
      ctx.fillText(label ? 'ATTENTION · Q·K' : 'ARCANA', width / 2, 634, width - 150);
      ctx.restore();
    } else {
      // Deckled warm calligraphy parchment slip
      const fill = ctx.createLinearGradient(0, 0, width, height);
      fill.addColorStop(0, '#fff7dc');
      fill.addColorStop(0.54, '#f5d89e');
      fill.addColorStop(1, '#c58b5f');
      ctx.beginPath();
      [[8, 18], [56, 5], [122, 11], [202, 5], [298, 10], [420, 4], [504, 22], [499, 88],
        [508, 145], [486, 178], [494, 206], [472, 238], [248, 246], [232, 236], [142, 250],
        [28, 242], [5, 208], [10, 82]].forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.strokeStyle = '#9e623d';
      ctx.lineWidth = 3.5;
      ctx.strokeRect(18, 18, width - 36, height - 36);
      ctx.strokeStyle = 'rgba(160,100,62,0.45)';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(28, 28, width - 56, height - 56);
      // Warm handmade paper fiber texture
      ctx.fillStyle = 'rgba(122,68,42,0.14)';
      for (let i = 0; i < 180; i++) ctx.fillRect((i * 59) % width, (i * 43) % height, 7 + i % 24, 1.5);
      // Fine sepia guide lines
      ctx.strokeStyle = 'rgba(162,102,64,0.34)';
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(52, 52 + i * 48);
        ctx.lineTo(width - 52, 52 + i * 48);
        ctx.stroke();
      }
      // Corner vermilion calligraphy stamp
      ctx.fillStyle = '#b43d32';
      ctx.fillRect(width - 78, height - 74, 34, 34);
      ctx.fillStyle = '#fff2d0';
      ctx.font = 'bold 20px serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('词', width - 61, height - 56);
      // Expressive ink calligraphy label
      ctx.fillStyle = '#381e2c';
      ctx.font = '700 84px serif';
      ctx.fillText(label, width / 2 - 12, height / 2 + 4, width - 110);
      ctx.restore();
    }
    tex.needsUpdate = true;
  }
  return { tex, draw };
}

// ==================== Multi-Layered Fantasy Floating Islands Builder ====================
function buildFantasyIslands(layer, tint, materials) {
  const { walnut, gold, domeRim, linen, amber, copper } = materials;
  const islands = group(layer, 'letter-wind-islands');
  const ore = new THREE.IcosahedronGeometry(1, 0);
  const puff = makePuffGeo(7);
  const waterMat = basic(0x9cefff, { transparent: true, opacity: 0.72, depthWrite: false });
  const islandWash = makeStuccoTex(0xece9df, 0x726865);
  const blades = [];
  const beacons = [];
  const astrolabes = [];

  const islandsBuilt = ISLES.map(([x, y, z, radius], i) => {
    const base = group(islands, 'island-' + (i + 1));
    base.position.set(x, y, z);
    const grass = tint(ISLAND_COLORS[i]);
    grass.map = islandWash;
    const cliff = tint([0x535e69, 0x69506a, 0x456b77, 0x524c78, 0x7c595d, 0x456284][i]);
    const deepRock = tint([0x363d47, 0x47344a, 0x2d4854, 0x353152, 0x543a40, 0x2c425c][i]);

    // 1. Multi-tier inverted tapered rock root + faceted cliff strata + grassy hilltop terraces
    const topDeck = mesh(base, new THREE.CylinderGeometry(radius * 0.99, radius * 0.92, 1.8, 12), grass, 0, -0.4, 0);
    topDeck.rotation.y = i * 0.85;
    // Layered gentle hilltop terraces & warm lantern accents so island surface has rich relief
    const hillA = mesh(base, new THREE.CylinderGeometry(radius * 0.56, radius * 0.70, 0.92, 10), grass, -radius * 0.18, 0.72, -radius * 0.15);
    hillA.rotation.y = i;
    mesh(base, new THREE.CylinderGeometry(radius * 0.34, radius * 0.45, 0.65, 8), tint(ISLAND_COLORS[(i + 2) % 6]), radius * 0.26, 0.55, radius * 0.16);
    for (let ln = 0; ln < 3; ln++) {
      const la = ln * 2.1 + i;
      const lx = Math.sin(la) * radius * 0.66, lz = Math.cos(la) * radius * 0.66;
      mesh(base, new THREE.CylinderGeometry(0.08, 0.11, 1.1, 5), walnut, lx, 0.95, lz);
      const bulbGlow = makeGlowSprite(0xffd27a, 2.4, 0.58);
      bulbGlow.position.set(lx, 1.6, lz);
      base.add(bulbGlow);
    }
    const midStrata = mesh(base, new THREE.CylinderGeometry(radius * 0.90, radius * 0.56, 5.4, 10), cliff, 0, -3.9, 0);
    midStrata.rotation.y = i * 0.85 + 0.25;
    cliff.map = islandWash;
    topDeck.receiveShadow = hillA.receiveShadow = true;
    const rootTip = mesh(base, new THREE.ConeGeometry(radius * 0.54, 8.8, 8), deepRock, 0, -10.8, 0);
    rootTip.rotation.set(Math.PI, i * 1.1, 0);

    // Jagged overhanging crags & orbiting satellite rocklets below
    for (let j = 0; j < 10; j++) {
      const a = (j / 10) * TAU + i * 0.5;
      const crag = mesh(base, ore, j % 3 ? cliff : deepRock,
        Math.sin(a) * radius * (0.68 + (j % 3) * 0.08),
        -2.4 - (j % 4) * 1.35,
        Math.cos(a) * radius * (0.68 + (j % 2) * 0.08));
      crag.scale.set(2.2 + (j % 3) * 0.6, 3.6 + (j % 3) * 1.1, 2.1);
      crag.rotation.set(0.2 * j, a, 0.35 * Math.cos(a));
    }
    for (let s = 0; s < 3; s++) {
      const sa = s * 2.1 + i;
      const sat = mesh(base, ore, deepRock, Math.sin(sa) * (radius + 3.2), -7.5 - s * 2.1, Math.cos(sa) * (radius + 2.8));
      sat.scale.set(1.2, 1.9, 1.1);
    }

    // 2. Cascading waterfall ribbon + white mist plumes on select islands
    if (i === 0 || i === 2 || i === 5) {
      const wa = i === 0 ? 0.55 : i === 2 ? -0.9 : 0.2;
      const wx = Math.sin(wa) * radius * 0.86, wz = Math.cos(wa) * radius * 0.86;
      ribbon(base, [
        vec(wx * 0.72, 0.55, wz * 0.72),
        vec(wx, 0.1, wz),
        vec(wx * 1.08, -6.5, wz * 1.08),
        vec(wx * 1.14, -14.5, wz * 1.14),
      ], waterMat, 0.58, 16);
      const mist = makeGlowSprite(0xe4f9ff, 7.5, 0.48);
      mist.position.set(wx * 1.1, -13.2, wz * 1.1);
      base.add(mist);
    }

    // 3. Fluffy multi-lobe painterly trees around island perimeter
    const treeTone = tint([0x4f9468, 0xc97b5d, 0x458e91, 0x896cb8, 0xc79248, 0x5c8dc0][i]);
    for (let t = 0; t < 5; t++) {
      const ta = (t / 5) * TAU + i * 0.7 + 0.4;
      const tr = radius * (0.58 + (t % 2) * 0.14);
      const tx = Math.sin(ta) * tr, tz = Math.cos(ta) * tr;
      mesh(base, new THREE.CylinderGeometry(0.18, 0.34, 2.2, 6), walnut, tx, 1.35, tz);
      for (const [ox, oy, oz, sc] of [[0, 2.8, 0, 1.7], [0.8, 2.4, 0.5, 1.2], [-0.7, 2.5, -0.4, 1.25]]) {
        const crown = mesh(base, puff, t % 2 ? treeTone : grass, tx + ox, oy, tz + oz);
        crown.scale.setScalar(sc);
      }
    }

    // 4. Unique Iconic Landmark Silhouette per Island
    if (i === 0) {
      // Island 1: Windmill Mail Station + arched stone bridge + red-roof cottages
      mesh(base, new THREE.CylinderGeometry(1.4, 2.2, 6.2, 8), linen, -1.2, 3.5, -0.5);
      mesh(base, new THREE.ConeGeometry(1.9, 2.4, 8), tint(0xb8513c), -1.2, 7.6, -0.5);
      box(base, amber, -1.2, 4.1, 1.15, 0.65, 1.0, 0.2);
      const rotor = group(base);
      rotor.position.set(-1.2, 6.1, 1.55);
      for (let b = 0; b < 4; b++) {
        const arm = group(rotor);
        arm.rotation.z = (b / 4) * TAU;
        box(arm, walnut, 0, 2.3, 0, 0.18, 4.6, 0.14);
        box(arm, linen, 0.48, 2.7, 0.05, 0.92, 3.2, 0.06);
      }
      blades.push(rotor);
      box(base, linen, 3.6, 1.6, 1.8, 2.6, 2.2, 2.2);
      mesh(base, new THREE.ConeGeometry(2.3, 1.8, 4), tint(0xc95f44), 3.6, 3.5, 1.8).rotation.y = Math.PI / 4;
    } else if (i === 1) {
      // Island 2: Twin-Moon Balance Scales Harbor
      mesh(base, new THREE.CylinderGeometry(0.65, 1.1, 7.8, 8), gold, 0, 4.3, -1.2);
      const beam = box(base, gold, 0, 7.8, -1.2, 9.6, 0.36, 0.42);
      beam.rotation.z = 0.08;
      for (const side of [-1, 1]) {
        mesh(base, new THREE.CylinderGeometry(0.08, 0.08, 3.1, 5), gold, side * 4.2, 6.1, -1.2);
        mesh(base, new THREE.CylinderGeometry(1.75, 1.05, 0.55, 10), side < 0 ? domeRim : amber, side * 4.2, 4.4, -1.2);
        const l = makeGlowSprite(side < 0 ? 0x9cefff : 0xffcf78, 5.2, 0.58);
        l.position.set(side * 4.2, 5.1, -1.2);
        base.add(l);
      }
    } else if (i === 2) {
      // Island 3: Cloud-Sea Crystal Archive Lighthouse
      mesh(base, new THREE.CylinderGeometry(1.3, 2.4, 9.5, 10), linen, 0, 5.1, 0);
      mesh(base, new THREE.CylinderGeometry(1.5, 1.5, 1.6, 8), basic(0x9cf7ff), 0, 10.2, 0);
      mesh(base, new THREE.ConeGeometry(2.0, 2.8, 8), domeRim, 0, 12.2, 0);
      const beam = group(base);
      beam.position.set(0, 10.2, 0);
      const rayGeo = new THREE.ConeGeometry(2.2, 13, 10, 1, true);
      const rayMat = basic(0x94f5de, { transparent: true, opacity: 0.24, depthWrite: false, side: THREE.DoubleSide });
      const r1 = mesh(beam, rayGeo, rayMat, 6.5, 0, 0); r1.rotation.z = Math.PI / 2;
      const r2 = mesh(beam, rayGeo, rayMat, -6.5, 0, 0); r2.rotation.z = -Math.PI / 2;
      beacons.push(beam);
      // Floating orbital archive books around lighthouse
      for (let b = 0; b < 5; b++) {
        const ba = (b / 5) * TAU;
        box(base, gold, Math.cos(ba) * 4.2, 5.5 + (b % 2) * 1.4, Math.sin(ba) * 4.2, 0.9, 1.3, 0.28).rotation.y = -ba;
      }
    } else if (i === 3) {
      // Island 4: Astrolabe Clockwork Cliff
      mesh(base, new THREE.CylinderGeometry(1.8, 2.5, 4.8, 10), tint(0x463d66), 0, 2.8, 0);
      const astro = group(base);
      astro.position.set(0, 7.6, 0);
      mesh(astro, makeBeveledRingGeo(3.9, 3.45, 0.22, 24), gold);
      mesh(astro, makeBeveledRingGeo(2.8, 2.45, 0.18, 20), domeRim).rotation.y = Math.PI / 3;
      mesh(astro, new THREE.OctahedronGeometry(0.95), amber);
      astrolabes.push(astro);
    } else if (i === 4) {
      // Island 5: Steam Gantry Shipyard & Twin Cranes
      box(base, copper, 0, 2.2, -1.5, 7.5, 3.2, 3.8);
      for (const sx of [-3.4, 3.4]) {
        box(base, walnut, sx, 5.2, 0.5, 0.65, 6.4, 0.65);
        const boom = box(base, gold, sx * 0.65, 8.2, 1.8, 0.45, 0.55, 5.6);
        boom.rotation.x = -0.35;
      }
      mesh(base, new THREE.CylinderGeometry(0.45, 0.62, 4.2, 8), copper, 2.1, 5.6, -2.2);
    } else {
      // Island 6: Aurora Prism Star Spire (2 bright aurora beams + 6 prism pylons)
      const spire = mesh(base, new THREE.OctahedronGeometry(2.1, 0), basic(0x98e6ff), 0, 6.2, 0);
      spire.scale.set(0.85, 2.6, 0.85);
      for (let p = 0; p < 6; p++) {
        const pa = (p / 6) * TAU;
        const lit = p === 0 || p === 3;
        mesh(base, new THREE.CylinderGeometry(0.32, 0.58, 3.8, 6), lit ? basic(MINT) : tint(0x435170),
          Math.cos(pa) * 4.4, 2.2, Math.sin(pa) * 4.4);
        if (lit) {
          ribbon(base, [vec(Math.cos(pa) * 4.4, 4.1, Math.sin(pa) * 4.4), vec(Math.cos(pa) * 2.2, 11.5, Math.sin(pa) * 2.2), vec(0, 18.5, 0)],
            basic(p === 0 ? MINT : GOLD, { transparent: true, opacity: 0.55, depthWrite: false }), 0.28, 16);
        }
      }
    }
    base.traverse(node => {
      if (node.isMesh && node.position.y > 1 && !node.material.transparent) node.castShadow = true;
    });
    return base;
  });

  function update(t) {
    blades.forEach(r => { r.rotation.z = -t * 0.92; });
    beacons.forEach(b => { b.rotation.y = t * 0.68; });
    astrolabes.forEach(a => { a.rotation.y = t * 0.55; a.rotation.x = 0.25 * Math.sin(t * 0.4); });
  }
  return { islands, islandsBuilt, update };
}

// ==================== Victorian Walnut & Cast-Iron Glass Navigator's Library Cabin (Shots 6 & 7) ====================
function buildNavigatorCabin(layer, woodTex, copperTex, clueGeo) {
  const cabin = group(layer, 'navigator-glass-cabin');
  cabin.position.copy(CABIN);

  const walnutMat = new THREE.MeshStandardMaterial({
    color: 0x74472f, map: woodTex, roughness: 0.52, metalness: 0.08, emissive: 0x26120a, emissiveIntensity: 0.24,
  });
  const darkWalnut = new THREE.MeshStandardMaterial({
    color: 0x4c2d1f, map: woodTex, roughness: 0.58, metalness: 0.08, emissive: 0x1b0d08, emissiveIntensity: 0.22,
  });
  const floorMat = new THREE.MeshStandardMaterial({
    color: 0xffffff, map: makeHerringboneWalnutTex(), roughness: 0.34, metalness: 0.10, emissive: 0x2b170c, emissiveIntensity: 0.22,
  });
  const castIron = new THREE.MeshStandardMaterial({
    color: 0x355c50, roughness: 0.42, metalness: 0.45, emissive: 0x122620, emissiveIntensity: 0.28,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xe6b45c, map: copperTex, roughness: 0.28, metalness: 0.72, emissive: 0x5c3810, emissiveIntensity: 0.22,
  });
  const glassPane = new THREE.MeshPhysicalMaterial({
    color: 0xdff5ee, roughness: 0.10, metalness: 0.05, transparent: true, opacity: 0.14, depthWrite: false, side: THREE.DoubleSide,
  });
  const emeraldGlass = new THREE.MeshStandardMaterial({
    color: 0x1f8e5b, emissive: 0x249e62, emissiveIntensity: 0.85, roughness: 0.18, metalness: 0.12,
  });
  const porcelain = new THREE.MeshStandardMaterial({
    color: 0xfff8ec, roughness: 0.18, metalness: 0.06, emissive: 0x423528, emissiveIntensity: 0.18,
  });
  const bulbGlow = basic(0xffd27e);

  // 1. Herringbone walnut parquet floor + ornate woven circular navigator rug
  const floor = box(cabin, floorMat, 0, -0.22, 0.8, 12.2, 0.44, 13.6);
  floor.receiveShadow = true;
  const rug = mesh(cabin, new THREE.CircleGeometry(3.75, 42), new THREE.MeshStandardMaterial({
    map: makeNavigatorRugTex(), transparent: true, roughness: 0.86, metalness: 0.02, emissive: 0x2a1410, emissiveIntensity: 0.18,
  }), 0, 0.015, -0.35);
  rug.rotation.x = -Math.PI / 2;

  // 2. Half-enclosed architectural shell: wainscot base + vaulted cast-iron botanical ribs + arched mullioned conservatory glass
  // Back wall wainscot + arched bay window framing
  box(cabin, darkWalnut, 0, 0.72, -5.25, 11.4, 1.44, 0.34);
  box(cabin, brassMat, 0, 1.46, -5.06, 11.4, 0.08, 0.12);
  // Left paneled walnut study wall behind bookcases + ribbed deep-walnut coffered vault arch (no flat pale board above shelves)
  box(cabin, darkWalnut, -5.62, 2.18, 0.75, 0.32, 4.36, 11.7);
  box(cabin, walnutMat, -5.42, 4.38, 0.75, 0.28, 0.22, 11.7);
  box(cabin, brassMat, -5.26, 4.42, 0.75, 0.08, 0.08, 11.7);
  for (const [vx, vy, vw, rotZ] of [
    [-4.93, 4.78, 1.32, 0.76],
    [-3.91, 5.54, 1.36, 0.53],
    [-2.62, 6.05, 1.50, 0.25],
  ]) {
    const plank = box(cabin, darkWalnut, vx, vy, 0.75, vw, 0.12, 11.68);
    plank.rotation.z = rotZ;
  }
  for (const [px, py, rotZ] of [
    [-4.46, 5.21, 0.64],
    [-3.34, 5.86, 0.39],
    [-1.92, 6.22, 0.18],
  ]) {
    const purlin = box(cabin, walnutMat, px, py, 0.75, 0.20, 0.20, 11.72);
    purlin.rotation.z = rotZ;
    const bead = box(cabin, brassMat, px + 0.05, py - 0.09, 0.75, 0.06, 0.06, 11.72);
    bead.rotation.z = rotZ;
  }
  for (const rz of [-5.06, -3.92, -2.78, -1.60, -0.40, 0.80, 2.00, 3.20, 4.40]) {
    const ribA = box(cabin, walnutMat, -4.90, 4.74, rz, 1.28, 0.20, 0.18);
    ribA.rotation.z = 0.76;
    const ribB = box(cabin, walnutMat, -3.88, 5.50, rz, 1.32, 0.20, 0.18);
    ribB.rotation.z = 0.53;
    const ribC = box(cabin, walnutMat, -2.60, 6.01, rz, 1.44, 0.18, 0.18);
    ribC.rotation.z = 0.25;
  }
  // Right sunlit conservatory sill & cast-iron mullioned bay wall
  box(cabin, walnutMat, 5.55, 0.68, 0.4, 0.56, 1.36, 12.0);
  box(cabin, brassMat, 5.32, 1.38, 0.4, 0.68, 0.08, 12.0);
  for (const z of [-5.1, -2.8, -0.4, 2.0, 4.4, 6.6]) {
    // Vaulted cast-iron conservatory arch ribs
    const arch = [
      vec(-5.5, 0, z), vec(-5.5, 3.6, z), vec(-3.8, 5.75, z), vec(0, 6.45, z),
      vec(3.8, 5.75, z), vec(5.5, 3.6, z), vec(5.5, 0, z),
    ];
    ribbon(cabin, arch, castIron, 0.14, 26);
    // Decorative brass filigree brace near arch crown
    mesh(cabin, makeBeveledRingGeo(0.38, 0.27, 0.08, 14), brassMat, 4.75, 4.25, z).rotation.y = Math.PI / 2;
    mesh(cabin, makeBeveledRingGeo(0.38, 0.27, 0.08, 14), brassMat, -4.75, 4.25, z).rotation.y = Math.PI / 2;
  }
  // Horizontal cast-iron transoms & vertical window mullions on right & back bay
  for (const y of [2.55, 3.85]) {
    ribbon(cabin, [vec(5.5, y, -5.1), vec(5.5, y, 6.6)], castIron, 0.08, 12);
    ribbon(cabin, [vec(-5.5, y, -5.1), vec(5.5, y, -5.1)], castIron, 0.08, 12);
  }
  for (const x of [-2.4, 0, 2.4]) {
    box(cabin, castIron, x, 3.4, -5.12, 0.14, 4.2, 0.14);
  }
  const rightGlass = mesh(cabin, new THREE.PlaneGeometry(11.8, 3.6), glassPane, 5.45, 3.1, 0.7);
  rightGlass.rotation.y = -Math.PI / 2;
  mesh(cabin, new THREE.PlaneGeometry(11.0, 4.2), glassPane, 0, 3.4, -5.08);
  const vaultGlass = mesh(cabin, new THREE.CylinderGeometry(5.45, 5.45, 11.8, 22, 1, true, 0, Math.PI), glassPane, 0, 3.45, 0.7);
  vaultGlass.rotation.set(Math.PI / 2, 0, Math.PI / 2);

  // 3. Left & Rear Arched Walnut Bookcases packed with 140+ Instanced Colorful Books, Scrolls & Glowing Starlight Vials
  const bookGeos = new THREE.BoxGeometry(1, 1, 1);
  const bookMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.62, metalness: 0.06, emissive: 0x1c120d, emissiveIntensity: 0.18 });
  const bookSpecs = [];
  const bookPalette = [0x9e3b34, 0x2f6356, 0x2c4268, 0xc48b3b, 0x6f3e6e, 0x875436, 0xd8bd8a, 0x4b6e4c, 0xa8553a];
  const vialSpecs = [];
  const scrollSpecs = [];

  function addBookcase(cx, cz, rotY, width, shelves) {
    const unitG = group(cabin);
    unitG.position.set(cx, 0, cz);
    unitG.rotation.y = rotY;
    const h = 4.35, d = 0.78;
    box(unitG, darkWalnut, 0, h * 0.5, -d * 0.44, width, h, 0.12);
    for (const sx of [-width * 0.5 + 0.09, width * 0.5 - 0.09]) {
      box(unitG, walnutMat, sx, h * 0.5, 0, 0.18, h, d);
    }
    // Crown cornice
    box(unitG, walnutMat, 0, h + 0.12, 0.06, width + 0.28, 0.24, d + 0.16);
    box(unitG, brassMat, 0, h - 0.04, d * 0.48, width, 0.06, 0.06);
    const stepY = (h - 0.5) / shelves;
    const mat4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const eu = new THREE.Euler();
    const sc = new THREE.Vector3();
    const pos = new THREE.Vector3();
    unitG.updateMatrix();
    for (let s = 0; s < shelves; s++) {
      const sy = 0.42 + s * stepY;
      box(unitG, walnutMat, 0, sy, 0, width - 0.18, 0.08, d - 0.06);
      let cursor = -width * 0.5 + 0.24;
      let idx = 0;
      while (cursor < width * 0.5 - 0.26) {
        const key = (s * 31 + idx * 17 + Math.round(Math.abs(cx * 7 + cz * 3))) % 11;
        if (s === shelves - 1 && key % 3 === 0) {
          // Starlight apothecary glass vial on upper shelf
          pos.set(cursor + 0.12, sy + 0.24, 0.05).applyMatrix4(unitG.matrix);
          vialSpecs.push({ pos: pos.clone(), col: [0x78f0dc, 0xffcc6e, 0xd48eff, 0xff8a72][idx % 4] });
          cursor += 0.34;
        } else if (key === 2) {
          // Rolled parchment scroll
          pos.set(cursor + 0.14, sy + 0.11, 0.06).applyMatrix4(unitG.matrix);
          scrollSpecs.push({ pos: pos.clone(), rotY });
          cursor += 0.34;
        } else {
          const bw = 0.095 + (key % 3) * 0.032;
          const bh = 0.44 + (key % 4) * 0.085;
          const bd = 0.44 + (key % 2) * 0.08;
          const tilt = (key === 9 && cursor < width * 0.5 - 0.42) ? -0.22 : 0;
          pos.set(cursor + bw * 0.5, sy + 0.04 + bh * 0.5, 0.02).applyMatrix4(unitG.matrix);
          eu.set(0, rotY, tilt);
          q.setFromEuler(eu);
          sc.set(bw, bh, bd);
          mat4.compose(pos, q, sc);
          bookSpecs.push({ m: mat4.clone(), col: bookPalette[(idx + s * 3) % bookPalette.length] });
          cursor += bw + 0.02 + (tilt ? 0.09 : 0);
        }
        idx++;
      }
    }
  }

  addBookcase(-4.95, -2.55, Math.PI / 2, 3.1, 5);
  addBookcase(-4.95, 0.85, Math.PI / 2, 3.1, 5);
  addBookcase(-3.25, -4.65, 0, 2.75, 5);
  addBookcase(3.45, -4.65, 0, 2.55, 4);

  const booksInst = new THREE.InstancedMesh(bookGeos, bookMat, Math.max(1, bookSpecs.length));
  const tmpCol = new THREE.Color();
  bookSpecs.forEach(({ m, col }, idx) => {
    booksInst.setMatrixAt(idx, m);
    booksInst.setColorAt(idx, tmpCol.setHex(col));
  });
  booksInst.instanceMatrix.needsUpdate = true;
  if (booksInst.instanceColor) booksInst.instanceColor.needsUpdate = true;
  cabin.add(booksInst);

  // Glowing starlight glass vials & rolled scrolls
  const vialGeo = new THREE.CylinderGeometry(0.08, 0.11, 0.34, 8);
  const scrollGeo = new THREE.CylinderGeometry(0.065, 0.065, 0.46, 8);
  const scrollMat = toonMaterial({ color: 0xf4dca4, emissive: 0x5c4324, emissiveIntensity: 0.2 });
  vialSpecs.forEach(({ pos, col }) => {
    mesh(cabin, vialGeo, basic(col, { transparent: true, opacity: 0.84 }), pos.x, pos.y, pos.z);
    mesh(cabin, new THREE.CylinderGeometry(0.05, 0.05, 0.08, 6), walnutMat, pos.x, pos.y + 0.2, pos.z);
  });
  scrollSpecs.forEach(({ pos, rotY }) => {
    const scM = mesh(cabin, scrollGeo, scrollMat, pos.x, pos.y, pos.z);
    scM.rotation.set(Math.PI / 2, rotY, 0);
  });

  // Wall-mounted brass astrolabe medallion on rear-left pilaster
  const wallAstro = group(cabin);
  wallAstro.position.set(-1.35, 3.25, -4.92);
  mesh(wallAstro, makeBeveledRingGeo(0.76, 0.64, 0.08, 22), brassMat);
  mesh(wallAstro, makeBeveledRingGeo(0.54, 0.46, 0.06, 18), castIron);
  mesh(wallAstro, new THREE.CircleGeometry(0.45, 20), toonMaterial({ color: 0x22384c, emissive: 0x162638, emissiveIntensity: 0.4 }), 0, 0, -0.02);
  box(wallAstro, brassMat, 0, 0, 0.04, 0.05, 1.15, 0.05).rotation.z = 0.55;

  // 4. Grand Brass-Bound Navigator's Long Desk (z = -1.65)
  const desk = group(cabin, 'navigator-desk');
  desk.position.set(0, 0, -1.65);
  // Desktop slab + brass corner edge trim + dark green inlaid writing blotter
  box(desk, walnutMat, 0, 1.72, 0, 6.4, 0.16, 2.24);
  box(desk, brassMat, 0, 1.74, 0, 6.52, 0.09, 2.34);
  box(desk, castIron, -0.35, 1.805, 0.05, 2.8, 0.02, 1.38);
  // Pedestal drawers with brass pull handles
  for (const sx of [-2.45, 2.45]) {
    box(desk, darkWalnut, sx, 0.84, 0, 1.25, 1.66, 1.92);
    for (const dy of [0.42, 0.92, 1.38]) {
      box(desk, walnutMat, sx, dy, 0.97, 1.02, 0.36, 0.06);
      mesh(desk, makeBeveledRingGeo(0.11, 0.075, 0.03, 12), brassMat, sx, dy, 1.02);
    }
  }
  box(desk, darkWalnut, 0, 1.35, -0.52, 3.65, 0.55, 0.65);

  // Brass & Walnut Ship's Helm Wheel mounted smoothly behind desk
  const wheel = group(cabin, 'navigator-wheel');
  wheel.position.set(0.32, 2.28, -2.52);
  mesh(wheel, makeBeveledRingGeo(0.84, 0.68, 0.14, 28), brassMat);
  mesh(wheel, new THREE.SphereGeometry(0.24, 14, 10), brassMat);
  for (let i = 0; i < 8; i++) {
    const spoke = group(wheel);
    spoke.rotation.z = (i / 8) * TAU;
    box(spoke, walnutMat, 0, 0.52, 0, 0.085, 1.04, 0.085);
    mesh(spoke, new THREE.SphereGeometry(0.09, 10, 8), brassMat, 0, 1.05, 0);
  }

  // Hero Desk Prop A: Unrolled Archipelago Sea Chart + brass weights
  const chartMesh = mesh(desk, new THREE.PlaneGeometry(2.15, 1.38), new THREE.MeshStandardMaterial({
    map: makeSeaChartTex(), roughness: 0.72, metalness: 0.02, emissive: 0x3b2a14, emissiveIntensity: 0.16,
  }), -0.45, 1.825, 0.08);
  chartMesh.rotation.set(-Math.PI / 2, 0, 0.06);
  for (const [wx, wz] of [[-1.42, 0.68], [0.56, -0.52]]) {
    mesh(desk, new THREE.CylinderGeometry(0.11, 0.14, 0.14, 10), brassMat, wx, 1.89, wz);
  }

  // Hero Desk Prop B: Dual-Ring Rotating Brass Armillary Sphere
  const armillary = group(desk, 'brass-armillary');
  armillary.position.set(2.05, 1.82, -0.15);
  mesh(armillary, new THREE.CylinderGeometry(0.34, 0.48, 0.16, 14), darkWalnut, 0, 0.08, 0);
  mesh(armillary, new THREE.CylinderGeometry(0.07, 0.11, 0.46, 10), brassMat, 0, 0.36, 0);
  const armOuter = mesh(armillary, makeBeveledRingGeo(0.64, 0.56, 0.06, 24), brassMat, 0, 0.96, 0);
  const armInner = mesh(armillary, makeBeveledRingGeo(0.49, 0.42, 0.05, 20), brassMat, 0, 0.96, 0);
  armInner.rotation.y = Math.PI / 2;
  mesh(armillary, new THREE.SphereGeometry(0.15, 14, 10), bulbGlow, 0, 0.96, 0);
  const armHalo = makeGlowSprite(0xffd27e, 1.8, 0.36);
  armHalo.position.set(0, 0.96, 0);
  armillary.add(armHalo);

  // Hero Desk Prop C: White Porcelain Tea Cup & Saucer + Animated Steam Wisps
  const teaSet = group(desk, 'porcelain-tea-set');
  teaSet.position.set(1.02, 1.82, 0.42);
  mesh(teaSet, new THREE.CylinderGeometry(0.28, 0.19, 0.04, 16), porcelain, 0, 0.02, 0);
  mesh(teaSet, new THREE.CylinderGeometry(0.18, 0.12, 0.22, 14), porcelain, 0, 0.14, 0);
  mesh(teaSet, new THREE.CircleGeometry(0.15, 14), toonMaterial({ color: 0xb04e1e, emissive: 0x62240c, emissiveIntensity: 0.35 }), 0, 0.23, 0).rotation.x = -Math.PI / 2;
  mesh(teaSet, makeBeveledRingGeo(0.09, 0.06, 0.03, 12), porcelain, 0.18, 0.14, 0);
  const teaWisps = Array.from({ length: 4 }, (_, i) => {
    const sp = makeGlowSprite(0xfff5e4, 0.52, 0.32);
    sp.position.set((i - 1.5) * 0.04, 0.34 + i * 0.16, 0);
    teaSet.add(sp);
    return sp;
  });

  // Hero Desk Prop D: Green-Glass Brass Banker's Lamp prominently staged on front-left corner
  const lamp = group(desk, 'bankers-lamp');
  lamp.position.set(-2.48, 1.82, 0.34);
  lamp.rotation.y = 0.42;
  mesh(lamp, new THREE.CylinderGeometry(0.28, 0.42, 0.14, 16), brassMat, 0, 0.07, 0);
  ribbon(lamp, [vec(0, 0.12, 0), vec(-0.08, 0.62, -0.06), vec(0.14, 1.08, 0.08), vec(0.26, 1.12, 0.22)], brassMat, 0.058, 16);
  const shade = mesh(lamp, new THREE.CylinderGeometry(0.32, 0.32, 0.78, 16, 1, false, 0, Math.PI), emeraldGlass, 0.30, 1.06, 0.24);
  shade.rotation.set(0.22, 0.32, Math.PI / 2);
  mesh(lamp, new THREE.SphereGeometry(0.16, 12, 10), bulbGlow, 0.30, 0.92, 0.26);
  const lampHalo = makeGlowSprite(0xffc46b, 4.9, 0.66);
  lampHalo.position.set(0.30, 0.88, 0.26);
  lamp.add(lampHalo);
  const tableLamp = new THREE.PointLight(0xffc46b, 34, 16, 1.5);
  tableLamp.position.set(0.30, 0.82, 0.28);
  lamp.add(tableLamp);
  // Secondary soft amber study bounce light
  const studyFill = new THREE.PointLight(0xffdca0, 14, 18, 1.6);
  studyFill.position.set(2.2, 4.2, 1.6);
  cabin.add(studyFill);

  // Stacked desktop books tucked right of lamp
  box(desk, toonMaterial({ color: 0x8e3a32 }), -2.62, 1.87, -0.42, 0.68, 0.11, 0.48).rotation.y = 0.18;
  box(desk, toonMaterial({ color: 0x355c52 }), -2.58, 1.98, -0.45, 0.62, 0.10, 0.44).rotation.y = -0.12;

  // 5. Climbing Botanical Ivy Vines, Refined Hanging Flower Baskets & Sunlit Window Planters
  const leafGeo = new THREE.CircleGeometry(0.105, 7);
  const leafMat = toonMaterial({ color: 0xffffff, emissive: 0x1d4224, emissiveIntensity: 0.26, side: THREE.DoubleSide });
  const leafData = [];
  const vinePaths = [
    [vec(5.35, 1.45, -2.8), vec(5.28, 2.75, -2.5), vec(4.95, 4.15, -2.75), vec(3.25, 5.55, -2.75), vec(1.1, 6.18, -2.75)],
    [vec(5.35, 1.45, -0.4), vec(5.22, 2.95, -0.2), vec(4.65, 4.65, -0.4), vec(2.4, 5.95, -0.45)],
    [vec(-5.25, 1.8, -0.4), vec(-5.1, 3.6, -0.5), vec(-3.8, 5.45, -0.45), vec(-1.8, 6.15, -0.45)],
  ];
  const stemMat = toonMaterial({ color: 0x34613b });
  vinePaths.forEach((pts, vi) => {
    const curve = new THREE.CatmullRomCurve3(pts);
    mesh(cabin, new THREE.TubeGeometry(curve, 22, 0.04, 5, false), stemMat);
    for (let k = 0; k < 56; k++) {
      const u = k / 55;
      const p = curve.getPoint(u);
      leafData.push({
        x: p.x + Math.sin(k * 2.7 + vi) * 0.22,
        y: p.y + Math.cos(k * 3.1 + vi) * 0.18,
        z: p.z + Math.sin(k * 1.9 - vi) * 0.22,
        rx: Math.sin(k * 1.7) * 0.8, ry: k * 0.9 + vi, rz: Math.cos(k * 2.1) * 0.6,
        sc: 0.72 + (k % 4) * 0.18,
        col: [0x4c944c, 0x6db358, 0x387844, 0x8cc962][k % 4],
      });
    }
  });
  // Delicate hanging brass-chain flower baskets framing upper corners cleanly
  const terraMat = toonMaterial({ color: 0xb86244, emissive: 0x3b1c12, emissiveIntensity: 0.2 });
  const petalCols = [0xff8c8e, 0xffb8b0, 0xffe6ba, 0xf26e78];
  const petalList = [];
  for (const [bx, by, bz] of [[-3.35, 4.86, 0.25], [3.35, 4.78, -0.55]]) {
    ribbon(cabin, [vec(bx, by + 1.35, bz), vec(bx, by + 0.08, bz)], brassMat, 0.02, 6);
    mesh(cabin, new THREE.CylinderGeometry(0.36, 0.20, 0.30, 12), terraMat, bx, by, bz);
    for (let k = 0; k < 20; k++) {
      const a = (k / 20) * TAU;
      leafData.push({ x: bx + Math.cos(a) * 0.34, y: by + 0.10 - (k % 4) * 0.12, z: bz + Math.sin(a) * 0.34, rx: 0.6, ry: a, rz: 0.3, sc: 0.88, col: k % 2 ? 0x5ea850 : 0x7ec25c });
      if (k % 2 === 0) petalList.push({ x: bx + Math.cos(a) * 0.26, y: by + 0.22 + (k % 3) * 0.05, z: bz + Math.sin(a) * 0.26, col: petalCols[k % petalCols.length] });
    }
  }
  // Right windowsill planters (sunlit botanical sill)
  for (const wz of [-1.7, 0.7]) {
    box(cabin, terraMat, 5.12, 1.56, wz, 0.46, 0.34, 1.65);
    for (let k = 0; k < 14; k++) {
      const off = (k / 13 - 0.5) * 1.45;
      leafData.push({ x: 5.08 + Math.sin(k) * 0.16, y: 1.82 + (k % 3) * 0.14, z: wz + off, rx: 0.4, ry: k, rz: 0.4, sc: 1.05, col: k % 2 ? 0x5fa84e : 0x89c45e });
      if (k % 2 === 0) petalList.push({ x: 5.02 + Math.cos(k) * 0.14, y: 2.1 + (k % 3) * 0.11, z: wz + off, col: petalCols[k % petalCols.length] });
    }
  }
  const leavesInst = new THREE.InstancedMesh(leafGeo, leafMat, leafData.length);
  const m4 = new THREE.Matrix4();
  const q4 = new THREE.Quaternion();
  const e4 = new THREE.Euler();
  const s4 = new THREE.Vector3();
  const p4 = new THREE.Vector3();
  leafData.forEach((lf, idx) => {
    e4.set(lf.rx, lf.ry, lf.rz);
    q4.setFromEuler(e4);
    p4.set(lf.x, lf.y, lf.z);
    s4.setScalar(lf.sc);
    m4.compose(p4, q4, s4);
    leavesInst.setMatrixAt(idx, m4);
    leavesInst.setColorAt(idx, tmpCol.setHex(lf.col));
  });
  leavesInst.instanceMatrix.needsUpdate = true;
  if (leavesInst.instanceColor) leavesInst.instanceColor.needsUpdate = true;
  cabin.add(leavesInst);

  const blossomGeo = new THREE.IcosahedronGeometry(0.14, 0);
  const blossomMat = toonMaterial({ color: 0xffffff, emissive: 0x522626, emissiveIntensity: 0.25 });
  const blossomsInst = new THREE.InstancedMesh(blossomGeo, blossomMat, Math.max(1, petalList.length));
  petalList.forEach((pt, idx) => {
    m4.makeTranslation(pt.x, pt.y, pt.z);
    blossomsInst.setMatrixAt(idx, m4);
    blossomsInst.setColorAt(idx, tmpCol.setHex(pt.col));
  });
  blossomsInst.instanceMatrix.needsUpdate = true;
  if (blossomsInst.instanceColor) blossomsInst.instanceColor.needsUpdate = true;
  cabin.add(blossomsInst);

  // 6. Diagonal Tyndall Warm-Gold Volumetric Sunbeam Shafts + Floating Golden Dust Motes
  const beamMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color(0xffd78c) } },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uColor;
      varying vec2 vUv;
      void main() {
        float across = sin(vUv.x * 3.14159);
        across = pow(max(0.0, across), 1.85);
        float along = smoothstep(0.0, 0.22, vUv.y) * (1.0 - smoothstep(0.55, 1.0, vUv.y));
        float streak = 0.72 + 0.28 * sin(vUv.x * 16.0 + uTime * 0.45);
        float alpha = across * along * streak * 0.16;
        gl_FragColor = vec4(uColor, alpha);
      }`,
    toneMapped: false,
  });
  const shaftGeo = new THREE.PlaneGeometry(2.4, 8.8);
  for (const [sx, sy, sz, rz] of [[2.6, 3.3, -2.5, 0.56], [2.4, 3.1, -0.7, 0.58], [2.1, 3.0, 1.1, 0.55], [0.6, 3.7, -3.1, 0.44]]) {
    const shaft = mesh(cabin, shaftGeo, beamMat, sx, sy, sz);
    shaft.rotation.set(-0.18, -0.22, rz);
    shaft.renderOrder = 4;
  }

  // Slowly drifting golden air dust motes inside the sunbeams
  const moteCount = 136;
  const motePos = new Float32Array(moteCount * 3);
  const motePhase = new Float32Array(moteCount);
  for (let i = 0; i < moteCount; i++) {
    motePos[i * 3] = -3.8 + ((i * 73) % 100) / 100 * 8.4;
    motePos[i * 3 + 1] = 0.65 + ((i * 41) % 100) / 100 * 4.7;
    motePos[i * 3 + 2] = -4.2 + ((i * 29) % 100) / 100 * 7.8;
    motePhase[i] = (i * 0.618034) * TAU;
  }
  const moteGeo = new THREE.BufferGeometry();
  const moteAttr = new THREE.BufferAttribute(motePos, 3).setUsage(THREE.DynamicDrawUsage);
  moteGeo.setAttribute('position', moteAttr);
  const motes = new THREE.Points(moteGeo, new THREE.PointsMaterial({
    map: glowTexture(), color: 0xffe4a0, size: 0.16, transparent: true, opacity: 0.72,
    blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
  }));
  cabin.add(motes);

  // 7. Neighboring Tarot Hand Cards floating gently in the lamp's warm aura
  const cards = [-2, -1, 1, 2].map((i, j) => {
    const { tex, draw } = propTexture('card');
    draw('', ['◇', '✧', '△', '○'][j]);
    const card = mesh(cabin, clueGeo, [
      brassMat, brassMat, brassMat, brassMat,
      basic(0xffffff, { map: tex }), basic(0x2d1e42),
    ]);
    return { card, i };
  });

  function update(t) {
    beamMat.uniforms.uTime.value = t;
    armOuter.rotation.y = t * 0.42;
    armInner.rotation.x = t * 0.58;
    teaWisps.forEach((sp, i) => {
      const cycle = ((t * 0.42 + i * 0.25) % 1);
      sp.position.set(Math.sin(t * 2.1 + i * 1.8) * 0.08, 0.28 + cycle * 0.85, Math.cos(t * 1.6 + i) * 0.05);
      sp.scale.setScalar(0.32 + cycle * 0.48);
      sp.material.opacity = Math.sin(cycle * Math.PI) * 0.34;
    });
    for (let i = 0; i < moteCount; i++) {
      const p = motePhase[i];
      moteAttr.setY(i, 0.65 + ((motePos[i * 3 + 1] + t * 0.12 + Math.sin(t * 0.7 + p) * 0.12) % 4.7));
      moteAttr.setX(i, motePos[i * 3] + Math.sin(t * 0.5 + p) * 0.14);
    }
    moteAttr.needsUpdate = true;
  }

  return { cabin, wheel, cards, update };
}

function makeProps(scene, texture, hexTex, deckHeight) {
  const layer = group(scene, 'cinema-sets');
  layer.visible = false;
  const bulb = new THREE.SphereGeometry(1, 16, 11);
  const ore = new THREE.IcosahedronGeometry(1, 0);
  const puffGeo = makePuffGeo(3);
  const woodTex = makeWoodTex(0x6e4835, 0x3b2219);
  const copperTex = makeCopperTex(0xc68b4a);
  const tint = color => new THREE.MeshStandardMaterial({ color, roughness: 0.79, emissive: color, emissiveIntensity: 0.08 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xe9b562, roughness: 0.33, metalness: 0.72 });
  const walnut = tint(0x5c3a45), domeRim = tint(0x6da296);
  const navy = tint(0x263652), amber = basic(0xffc46b), linen = tint(0xeccba1);
  const copper = new THREE.MeshStandardMaterial({ color: 0xd09252, map: copperTex, roughness: 0.36, metalness: 0.55 });
  const path = (parent, mat, points, width) => ribbon(parent, points.map(point => vec(...point)), mat, width);
  const light = (parent, color, size, opacity, x, y, z) => {
    const lamp = makeGlowSprite(color, size, opacity);
    lamp.position.set(x, y, z);
    parent.add(lamp);
    return lamp;
  };
  const sphere = (parent, mat, x, y, z, sx, sy, sz) => {
    const bead = mesh(parent, bulb, mat, x, y, z);
    bead.scale.set(sx, sy, sz);
    return bead;
  };
  const tube = (parent, mat, x, y, z, top, base, height, facets = 10) =>
    mesh(parent, new THREE.CylinderGeometry(top, base, height, facets), mat, x, y, z);

  // 1. Multi-layered fantasy floating islands
  const islesObj = buildFantasyIslands(layer, tint, { walnut, gold, domeRim, linen, amber, copper });
  const { islands, islandsBuilt } = islesObj;

  // 2. Trade-wind streams, curved gleaming letters & lightning storm
  const wind = group(layer, 'word-bearing-wind');
  const streamMaterial = new THREE.MeshBasicMaterial({ color: 0xc1f6fb, transparent: true, opacity: 0.46, depthWrite: false });
  const intact = [], snapped = [];
  for (let i = 0; i < 4; i++) {
    const y = i * 1.3, z = i * 0.91;
    const left = [[-44, 56 + y, -16 + z], [-32, 56 + y, 3 + z], [-11, 55 + y, 10 + z]];
    const right = [[11, 55 + y, 10 + z], [26, 60 + y, 0 + z], [41, 66 + y, -28 + z]];
    intact.push(path(wind, streamMaterial, [...left, ...right], 0.075 + (i % 2) * 0.045));
    snapped.push(path(wind, streamMaterial, [...left, [-4, 53 + y, 14 + z]], 0.11));
    snapped.push(path(wind, streamMaterial, [[4, 52 + y, 14 + z], ...right], 0.11));
  }
  const letters = paperPool(wind, 112, texture);
  const strikeMat = basic(0xdcb2ff, { transparent: true, depthWrite: false });
  const bolts = group(wind);
  path(bolts, strikeMat, [[-7, 86, 0], [1, 76, 5], [-2, 71, 8], [4, 67, 10], [-1, 61, 11], [1, 56, 12]], 0.27);
  path(bolts, strikeMat, [[-2, 71, 8], [10, 70, 9], [14, 65, 7], [17, 64, 3]], 0.11);
  path(bolts, strikeMat, [[4, 67, 10], [-7, 65, 12], [-9, 60, 12]], 0.13);
  light(bolts, 0xa184ff, 23, 0.53, 1, 59, 12);

  // Residents on mail pier (Shot 1)
  const marble = tint(0xac9bbb);
  const pier = group(layer, 'residents-on-mail-pier');
  pier.position.set(3.1, 51.35, 4.4);
  box(pier, walnut, 0, 0.04, 0.3, 8.6, 0.36, 3.9);
  for (const x of [-4, -2, 0, 2, 4]) box(pier, marble, x, 0.8, -1.6, 0.18, 1.36, 0.2);
  box(pier, walnut, 0, 1.42, -1.6, 8.9, 0.18, 0.23);
  const residents = [-2.4, 0, 2.3].map((x, i) => {
    const person = group(pier);
    person.position.set(x, 0.22, i % 2 * 0.5);
    const cloak = [tint(0xabcddd), tint(0xeaa36e), tint(0x9c92c3)][i];
    tube(person, cloak, 0, 0.94, 0, 0.34, 0.60, 1.64);
    sphere(person, linen, 0, 1.91, 0.05, 0.38, 0.44, 0.34);
    tube(person, navy, 0, 2.14, 0.02, 0.33, 0.51, 0.12);
    tube(person, cloak, 0, 2.35, 0.02, 0.12, 0.36, 0.40, 8);
    const hands = group(person);
    hands.position.set(0, 1.15, 0.38);
    for (const side of [-1, 1]) {
      const sleeve = sphere(hands, cloak, side * 0.36, 0, 0.10, 0.15, 0.16, 0.43);
      sleeve.rotation.y = -side * 0.4;
      sphere(hands, linen, side * 0.33, 0, 0.47, 0.12, 0.14, 0.12);
    }
    return { person, hands };
  });

  // 3. Rain-slicked viaduct bridge (Shots 2-5, 7b)
  const bridgeMats = [
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.27, metalness: 0.12, emissive: 0x452a47, emissiveIntensity: 0.26 }),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.38, metalness: 0.09, emissive: 0x452a47, emissiveIntensity: 0.21 }),
  ];
  const bridge = group(layer, 'wet-mail-viaduct');
  const bridgeBoards = [];
  for (const [k, finish] of bridgeMats.entries()) {
    const planks = new THREE.InstancedMesh(new THREE.BoxGeometry(8.7, 0.24, 0.49), finish, 24);
    const matrix = new THREE.Matrix4();
    for (let i = 0; i < planks.count; i++) {
      const z = BRIDGE_START + 0.26 + (i * 2 + k) * 0.52;
      planks.setMatrixAt(i, matrix.makeTranslation(BRIDGE_X, deckHeight(BRIDGE_X, z) - 0.12, z));
    }
    planks.receiveShadow = true;
    bridge.add(planks);
    bridgeBoards.push({ planks, k });
  }
  for (const x of [BRIDGE_X - 4.2, BRIDGE_X + 4.2]) {
    const points = [];
    for (let z = BRIDGE_START; z <= BRIDGE_END; z += 5) {
      const y = deckHeight(BRIDGE_X, z);
      box(bridge, walnut, x, y - 0.67, z, 0.23, 2.5, 0.28);
      points.push([x, y + 0.46, z]);
    }
    path(bridge, walnut, points, 0.12);
  }

  // 4. Beveled 3D Tarot Card + Curved Calligraphy Word Slips
  const cardGeo = new THREE.BoxGeometry(0.86, 1.28, 0.032);
  const curvedSlipGeo = makeCurvedSheetGeo(1.62, 0.80, 0.15, 10, 3);
  const brassEdgeMat = new THREE.MeshStandardMaterial({ color: 0xf2c268, roughness: 0.28, metalness: 0.72 });
  const cabinObj = buildNavigatorCabin(layer, woodTex, copperTex, cardGeo);
  const { cabin, wheel, cards } = cabinObj;

  const strings = ['letter', 'rain', 'umbrella', 'quilts', 'clue', 'poem', 'order'];
  const glyphs = ['', '', '', '', '✦', '', ''];
  const sheets = strings.map((name, i) => {
    const isCard = i === 4;
    const { tex, draw } = propTexture(isCard ? 'card' : 'paper');
    const faceMat = basic(0xffffff, { map: tex, alphaTest: isCard ? 0 : 0.45, side: THREE.DoubleSide });
    const mat = isCard
      ? [brassEdgeMat, brassEdgeMat, brassEdgeMat, brassEdgeMat, faceMat, basic(0x281b3d)]
      : faceMat;
    const paper = mesh(layer, isCard ? cardGeo : curvedSlipGeo, mat);
    paper.visible = false;
    paper.name = 'cinema-' + name;
    return { paper, faceMat, draw, symbol: glyphs[i], label: i };
  });
  const [letter, rain, umbrella, quilts, clue, poem, order] = sheets.map(({ paper }) => paper);

  // Dual-layer rotating brass celestial rune wheel for word connection & card focus
  const link = group(layer, 'connected-word-ring');
  const linkMats = [GOLD, 0x80e5ff].map(color => basic(color, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  const linkOuter = group(link);
  const linkInner = group(link);
  mesh(linkOuter, makeBeveledRingGeo(0.96, 0.84, 0.05, 28, Math.PI * 1.35), linkMats[0]);
  mesh(linkOuter, makeBeveledRingGeo(0.96, 0.84, 0.05, 28, Math.PI * 1.35), linkMats[0]).rotation.z = Math.PI;
  mesh(linkInner, makeBeveledRingGeo(0.68, 0.59, 0.04, 24, Math.PI * 1.25), linkMats[1]);
  mesh(linkInner, makeBeveledRingGeo(0.68, 0.59, 0.04, 24, Math.PI * 1.25), linkMats[1]).rotation.z = Math.PI;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    const rune = mesh(linkOuter, ore, linkMats[i % 2], Math.cos(a) * 1.12, Math.sin(a) * 1.12, 0);
    rune.scale.set(0.055, 0.105, 0.035);
    rune.rotation.z = a + 0.4;
  }
  const linkGlow = light(link, GOLD, 3.6, 0.65, 0, 0, -0.05);

  // Volumetric puffy steam clusters (Shot 4 copper pistons) + Coal-soot puff cluster & dying embers (Shot 5 hiccup)
  const pistonSteam = group(layer, 'piston-volumetric-steam');
  pistonSteam.visible = false;
  const whitePuffMat = toonMaterial({ color: 0xfff8ec, emissive: 0x8c8276, emissiveIntensity: 0.22, transparent: true, opacity: 0.88 });
  const pistonPuffs = Array.from({ length: 14 }, (_, i) => {
    const m = mesh(pistonSteam, puffGeo, whitePuffMat.clone());
    m.userData = { side: i < 7 ? -1 : 1, idx: i % 7 };
    return m;
  });

  const sootCluster = group(layer, 'volumetric-soot-cluster');
  sootCluster.visible = false;
  const sootPuffs = Array.from({ length: 18 }, (_, i) => {
    const darkHex = i % 3 === 0 ? 0x3b2447 : (i % 3 === 1 ? 0x261a32 : 0x4c3056);
    const mat = toonMaterial({ color: darkHex, emissive: 0x261030, emissiveIntensity: 0.32, transparent: true, opacity: 0.92 });
    const m = mesh(sootCluster, puffGeo, mat);
    m.userData = {
      delay: i * 0.095,
      angle: i * 2.39996,
      spread: 0.25 + (i % 5) * 0.24,
      rise: 0.45 + (i % 4) * 0.32,
      push: 0.85 + (i % 6) * 0.34,
      spin: (i % 2 ? 1 : -1) * (1.2 + (i % 4) * 0.4),
    };
    return m;
  });
  const sootEmbers = Array.from({ length: 24 }, (_, i) => {
    const mat = basic(i % 2 ? 0xff5a2c : 0xd4381e, { transparent: true, opacity: 0.95 });
    const m = mesh(sootCluster, ore, mat);
    m.userData = {
      delay: (i % 8) * 0.06,
      vx: Math.cos(i * 1.9) * (0.45 + (i % 4) * 0.28),
      vy: 0.65 + (i % 5) * 0.24,
      vz: 0.9 + (i % 4) * 0.42,
    };
    return m;
  });
  const charScraps = paperPool(sootCluster, 18, texture);

  // 5. Night Sea + 5 Towering Armored Fissure Titans + Multi-Layer Honeycomb Hex Shield (Shot 9)
  const ocean = group(layer, 'night-sea-and-five-titans');
  ocean.position.set(0, 34, 0);
  const sea = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: `
      varying vec3 vSurface;
      void main() {
        vSurface = (modelMatrix * vec4(position, 1.0)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(vSurface, 1.0);
      }`,
    fragmentShader: `
      uniform float uTime;
      varying vec3 vSurface;
      void main() {
        vec2 p = vSurface.xz;
        float t = uTime;
        p += vec2(sin(p.y * 0.49 + t), cos(p.x * 0.71 - t)) * 0.65;
        float swell = sin(dot(p, vec2(0.17, 0.39)) - 1.1 * t) + sin(p.x * 0.33 + t * 1.4);
        float ripples = sin(dot(p, vec2(1.31, 2.7)) + t * 2.3 + swell)
                      + sin(dot(p, vec2(-0.74, 4.9)) - t * 2.1 + swell);
        float crest = smoothstep(0.82, 2.1, ripples + 0.46 * sin(p.x * 3.5 + swell)) * (0.53 + 0.23 * swell);
        vec3 sea = mix(vec3(0.008, 0.015, 0.062), vec3(0.045, 0.089, 0.18), 0.5 + 0.24 * swell);
        float glint = exp(-0.055 * abs(p.x + 0.42 * p.y - 8.0));
        sea += vec3(0.25, 0.51, 0.72) * crest * (0.05 + glint * 0.7);
        float horizon = smoothstep(36.0, 116.0, distance(cameraPosition.xz, p));
        gl_FragColor = vec4(mix(sea, vec3(0.115, 0.054, 0.17), horizon), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  mesh(ocean, new THREE.PlaneGeometry(340, 280), sea, 6, 0, 10).rotation.x = -Math.PI / 2;

  const bossOrb = new THREE.SphereGeometry(1, 18, 12);
  const bossShard = new THREE.OctahedronGeometry(1);
  const beasts = [-26, -13.5, 0, 13.5, 26].map((x, index) => {
    const beast = group(ocean, 'night-beast-' + (index + 1));
    const sc = BOSS_SCHEMES[index];
    const glow = light(beast, sc.haze, 19, 0.46, 0, 1.8, 3.6);
    glow.material.fog = false;
    const form = group(beast, BOSS_BUILDERS[index][0]);
    // Face back toward the ship/camera (negative Z in ocean space)
    form.rotation.y = Math.PI;
    let poseFn = mountBlenderBoss(form, index, { fog: false });
    if (!poseFn) {
      const mats = makeBossMaterials(sc, { fog: false });
      poseFn = BOSS_BUILDERS[index][1](form, mats, bossOrb, bossShard);
    }
    // Subtle rim halo ring behind titan for crisp silhouette separation
    const rim = mesh(beast, makeBeveledRingGeo(5.2, 4.95, 0.08, 6), basic(sc.glow, {
      transparent: true, opacity: 0.26, depthWrite: false, fog: false,
    }), 0, 1.2, 2.4);
    beast.position.x = x;
    return { beast, poseFn, rim };
  });
  const cinemaHexShield = createHexRuneShield(layer, hexTex);

  // 6. Morning Maker Port (Shot 10) with layered rocky underside & floating rune altar
  const port = group(layer, 'morning-maker-port');
  port.position.set(14.5, 60.5, 20);
  const portStone = tint(0x966875), blush = tint(0xbd8976);
  portStone.map = blush.map = makeStuccoTex(0xf1e6da, 0x635463);
  tube(port, portStone, 0, -4.1, 0, 19, 9.5, 9.8, 15);
  mesh(port, new THREE.ConeGeometry(9.2, 11.5, 11), tint(0x6b5263), 0, -14.2, 0).rotation.x = Math.PI;
  tube(port, blush, 0, 0.48, 0, 19.8, 19.4, 1.24, 15).receiveShadow = true;
  tube(port, linen, 0, 1.38, 0, 11.6, 12.3, 0.56, 15).receiveShadow = true;
  tube(port, gold, 0, 1.21, 0, 12.23, 12.42, 0.13, 15);
  const dockRing = mesh(port, makeBeveledRingGeo(10.8, 10.6, 0.09, 48), gold, 0, 1.67, 0);
  dockRing.rotation.x = Math.PI / 2;
  for (let i = 0; i < 6; i++) {
    const a = i * TAU / 6;
    const x = Math.sin(a) * 11.8, z = Math.cos(a) * 11.8;
    tube(port, gold, x, 5.0, z, 0.6, 0.94, 6.4).castShadow = true;
    tube(port, domeRim, x, 1.64, z, 1.15, 1.38, 0.98, 12);
    tube(port, copper, x, 2.22, z, 1.11, 1.24, 0.18, 12);
    tube(port, copper, x, 7.48, z, 0.88, 0.72, 0.33, 12);
    tube(port, linen, x, 8.0, z, 1.4, 1.6, 0.7);
    light(port, 0xffd5a3, 5.8, 0.58, x, 8.2, z);
    path(port, gold, [[x, 7.8, z], [x * 0.79, 10.0, z * 0.79], [x * 0.41, 12.0, z * 0.41]], 0.22);
  }
  const crown = mesh(port, makeBeveledRingGeo(4.95, 4.45, 0.26, 32), gold, 0, 11.9, 0);
  crown.rotation.x = Math.PI / 2;
  const forgeRoof = tint(0xe0f3ff);
  forgeRoof.map = makeShingleTex(0x51858d, 0x25364a);
  for (const [x, z, turn] of [[-13.8, -3.5, 0.42], [8, -4.5, -0.24], [0, -9.1, 0.12]]) {
    const shop = group(port);
    shop.position.set(x, 1.5, z);
    shop.rotation.y = turn;
    box(shop, portStone, 0, 1.33, 0, 4.8, 2.66, 3.9);
    box(shop, walnut, 0, 2.60, 0, 5.1, 0.23, 4.15);
    box(shop, walnut, 0, 0.88, 1.97, 0.98, 1.76, 0.18);
    for (const x of [-2.28, 2.28]) box(shop, walnut, x, 1.3, 1.94, 0.18, 2.6, 0.19);
    const roof = tube(shop, forgeRoof, 0, 3.15, 0, 0, 2.60, 2.16, 4);
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(1.49, 1, 1.24);
    roof.castShadow = true;
    for (const offset of [-1.22, 1.22]) {
      box(shop, gold, offset, 1.6, 1.99, 0.89, 1.22, 0.13);
      box(shop, amber, offset, 1.65, 2.06, 0.64, 0.91, 0.18);
    }
    tube(shop, gold, 1.48, 3.78, -0.71, 0.31, 0.38, 1.80);
  }
  const bench = group(port);
  bench.position.set(1.4, 1.65, 3.2);
  tube(bench, gold, 0, 0.87, 0, 1.6, 2.2, 1.75, 12);
  tube(bench, navy, 0, 2.1, 0, 2.5, 2.26, 0.71, 12);
  const core = mesh(bench, ore, amber, 0, 3.06, 0);
  core.scale.set(0.82, 1.08, 0.82);
  light(bench, 0xffc46b, 6.5, 0.59, 0, 3.0, 0);
  for (const side of [-1, 1]) {
    box(port, linen, side * 19, 0.93, 1, 13.2, 0.50, 4.25);
    box(port, gold, side * 19, 0.74, 3.2, 13.8, 0.27, 0.55);
    for (const offset of [16.5, 21.3, 25.1]) {
      tube(port, navy, side * offset, 1.64, 2.9, 0.19, 0.26, 1.4, 6);
      sphere(port, amber, side * offset, 2.36, 2.9, 0.22, 0.28, 0.22);
    }
  }

  const overcast = group(layer, 'cloud-banks');
  const clouds = Array.from({ length: 15 }, () => light(overcast, 0xd9e8ff, 20, 0.5, 0, 0, 0));
  const particles = createCinemaParticles(layer);
  return {
    layer, islands, islandsBuilt, updateIslands: islesObj.update, wind, intact, snapped, bolts, strikeMat,
    letters, pier, residents, streamMaterial, bridge, bridgeBoards, cabin, wheel, cards,
    updateCabin: cabinObj.update, sheets, letter, rain, umbrella, quilts, clue, poem, order,
    link, linkOuter, linkInner, linkMats, linkGlow, pistonSteam, pistonPuffs,
    sootCluster, sootPuffs, sootEmbers, charScraps,
    ocean, sea, beasts, cinemaHexShield, port, overcast, clouds, particles,
  };
}

const SOUND = [
  [CUT, 'lightning'], [18.1, 'steamWhistle'], [23.25, 'guduYawn'], [32.45, 'guduHappy'],
  [38.72, 'guduHiccup'], [47.1, 'cardDraw'], [54.15, 'cardPlay', 1], [57.35, 'guduHappy'],
  ...INSTALLS.map((t, i) => [t, 'organInstall', i]),
  [70.85, 'guduNervous'], [73.1, 'shieldBlock'], [80.8, 'steamWhistle'],
];

export function createCinematic({ scene, camera, world, castle, fx, audio, getLang, onFinish }) {
  const ui = createOverlay();
  const eye = vec(), look = vec(), face = vec(), focus = vec(), forward = vec(), right = vec();
  const scratch = vec(), screen = vec(), origin = vec(), target = vec(), shield = vec();
  const up = vec(0, 1, 0), winds = vec(1, 0.21, 0.16);
  const pose = new THREE.Object3D();
  const color = new THREE.Color();
  const shadowTint = new THREE.Color(0x514b72);
  const ages = INSTALLS.map(() => -1);
  const dof = { distance: 1, strength: 0 };
  let texture, hexTex, anomaly, movieCastle, props, key, skyUniforms, seaUniforms;
  let active = false, time = 0, actIdx = 0, shotIdx = 0, home, openingFocus;
  let posedAt = -1;
  let announcedShot = -1, announcedAct = -1, language, caption, soundPending = false;
  let liveWanted = null, liveShown = null, liveAge = 0, liveTime = 0;

  function getAnomaly() {
    texture ||= paperTexture();
    hexTex ||= makeHexShieldTex();
    anomaly ||= createAnomaly(scene, texture, hexTex);
    return anomaly;
  }

  function surface(x, z) {
    const height = world?.sampleSurfaceHeight?.(x, z);
    if (Number.isFinite(height)) return height;
    const ground = world?.terrainHeight?.(x, z);
    return Number.isFinite(ground) ? ground : 0;
  }

  function deckHeight(x, z) {
    if (Math.abs(x - BRIDGE_X) > 4.35 || z < BRIDGE_START || z > BRIDGE_END) return surface(x, z);
    return Math.max(0.95, surface(x, z) + 0.26) + 0.16 * Math.cos((z + 38.5) * 0.115);
  }

  function prepareMovie() {
    if (movieCastle) return;
    texture ||= paperTexture();
    hexTex ||= makeHexShieldTex();
    props = makeProps(scene, texture, hexTex, deckHeight);
    movieCastle = createCastle({ cinematic: true });
    movieCastle.group.name = 'cinema-token-craft';
    movieCastle.setSurfaceSampler?.(deckHeight);
    props.layer.add(movieCastle.group);
    key = new THREE.DirectionalLight();
    props.layer.add(key, key.target);
    key.layers.enable(1);
    props.bridge.traverse(o => o.layers.enable(1));
  }

  function soundLocked() {
    return !audio?.isReady?.() || audio?.suspended === true || audio?.state === 'suspended';
  }

  function syncSound() {
    ui.sound.hidden = typeof audio?.init !== 'function' || !soundLocked();
    ui.sound.disabled = soundPending;
  }

  async function enableSound() {
    if (soundPending || !soundLocked() || typeof audio?.init !== 'function') return;
    soundPending = true;
    syncSound();
    try {
      await audio.init();
    } catch {
      // Another user gesture can retry the unlock.
    } finally {
      soundPending = false;
      syncSound();
    }
  }

  function refreshLanguage() {
    language = /^en(?:[-_]|$)/i.test(getLang?.() || '') ? TEXT.en : TEXT.zh;
    ui.nav.setAttribute('aria-label', language.nav);
    ui.dots.forEach(({ button, label }, i) => {
      label.textContent = language.acts[i];
      button.setAttribute('aria-label', ROMAN[i] + ' ' + language.acts[i]);
    });
    ui.sound.textContent = language.sound;
    ui.sound.setAttribute('aria-label', language.sound);
    ui.skip.textContent = language.skip;
    props?.sheets.forEach(({ draw, label, symbol }) => draw(language.props[label], symbol));
    syncOverlay();
  }

  function syncOverlay() {
    const line = language.lines[shotIdx].findLast(([start]) => time - SHOTS[shotIdx] >= start);
    const current = active && time < 83.83 ? line[1] : '';
    if (caption !== current) {
      caption = current;
      ui.subtitle.textContent = current;
    }
    ui.overlay.classList.toggle('leaving', active && time >= 83.35);
    syncSound();
  }

  function selectAct(index) {
    actIdx = index;
    ui.dots.forEach(({ button }, i) => {
      button.classList.toggle('active', i === index);
      button.setAttribute('aria-pressed', String(i === index));
      if (i === index) button.setAttribute('aria-current', 'step');
      else button.removeAttribute('aria-current');
    });
  }

  function announce(index) {
    if (announcedShot === index) return;
    announcedShot = index;
    if (typeof audio?.setCinemaShot === 'function') {
      audio.setCinemaShot(index);
    } else {
      const current = timelineAt(ACTS, SHOTS[index]);
      if (current !== announcedAct) audio?.setCinemaAct?.(current + 1);
      announcedAct = current;
    }
  }

  function resetScore() {
    if (typeof audio?.setCinemaShot === 'function') audio.setCinemaShot(-1);
    else audio?.setCinemaAct?.(0);
    announcedAct = announcedShot = -1;
  }

  function restoreDof() {
    if (home.hasDof) camera.userData.tcDof = home.dof;
    else delete camera.userData.tcDof;
  }

  function captureHome() {
    return {
      eye: camera.position.clone(), rotation: camera.quaternion.clone(), fov: camera.fov, zoom: camera.zoom,
      near: camera.near, offset: camera.filmOffset, view: camera.view && { ...camera.view },
      dof: camera.userData.tcDof, hasDof: Object.hasOwn(camera.userData, 'tcDof'),
      shipVisible: castle.group.visible, bossVisible: anomaly?.body.visible,
      island1PropsVisible: world?.isIsland1PropsVisible?.() ?? true,
    };
  }

  function restoreCamera() {
    camera.position.copy(home.eye);
    camera.quaternion.copy(home.rotation);
    camera.fov = home.fov;
    camera.zoom = home.zoom;
    camera.near = home.near;
    camera.filmOffset = home.offset;
    camera.view = home.view;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    restoreDof();
  }

  function placeShip(shot, t) {
    if (posedAt === t) return;
    posedAt = t;
    const ship = movieCastle.group;
    const local = t - SHOTS[shot];
    let wings = 0, tuck = 0, bank = 0, stride = 0, heat = 0.66;
    ship.rotation.set(0, 0, 0);
    ship.visible = shot >= 2 && shot !== 6 && (shot !== 7 || local >= 4.82);
    if (!ship.visible) return;

    if (shot <= 7) {
      let z = -41;
      if (shot === 2) {
        z = mix(-46, -41, ease(0.65, 7, local));
        stride = 0.88 * ease(0.35, 2.2, local) * (1 - 0.74 * ease(5.3, 7, local));
        heat = mix(0.14, 0.42, ease(1.7, 6.2, local));
      }
      if (shot === 4) {
        z += 1.65 * ease(2.8, 7.6, local);
        stride = 0.88 * ease(2.6, 3.86, local);
        heat = mix(0.58, 1, ease(2.35, 3.45, local));
      }
      if (shot === 5) {
        z += 2.1 + 0.52 * ease(0, 0.9, local);
        stride = 0.42 * (1 - ease(0.55, 1.15, local));
        heat = mix(0.81, 0.17, ease(0.51, 1.26, local));
      }
      if (shot === 7) {
        z += 2.62 + 3.9 * ease(5.1, 8, local);
        stride = ease(5.0, 6.6, local);
        heat = mix(0.34, 1, ease(4.82, 6.9, local));
      }
      ship.position.set(BRIDGE_X, deckHeight(BRIDGE_X, z), z);
    } else if (shot === 8) {
      ship.position.set(1 + 2.8 * local, 77.8 + 0.56 * local, 4 + 0.62 * local);
      ship.rotation.y = Math.PI * 0.41;
      tuck = 1;
      wings = 0.91;
      bank = Math.sin(local * 1.42) * 0.12;
    } else if (shot === 9) {
      ship.position.copy(SEAWAY).addScaledVector(winds, local * 0.32);
      if (camera.aspect < 0.75) ship.position.x -= local * 0.25;
      ship.position.y += Math.sin(local * 1.59) * 0.28;
      ship.rotation.y = mix(-1.04, -1.77, ease(1.1, 5.5, local));
      tuck = 1;
      wings = 0.75;
      heat = 0.37;
    } else {
      const departure = ease(4.3, 8, local);
      ship.position.set(9 + departure * 8.5, 65.2 + departure * 29, 34 + departure * 28);
      ship.rotation.set(-0.2 * departure, departure * 0.32, 0);
      tuck = 1;
      wings = ease(2.4, 5.7, local);
      bank = Math.sin(local * 1.6) * 0.08 * wings;
    }
    for (let i = 0; i < ages.length; i++) ages[i] = t - INSTALLS[i];
    movieCastle.setCinemaBeat?.(shot, local);
    movieCastle.poseCinema?.({ time: t, stride, tuck, wings, bank, organAges: ages, heat });
    if (movieCastle.getGuduAnchor) movieCastle.getGuduAnchor(face);
    else movieCastle.getCinemaAnchor('furnace', face);
    movieCastle.torso.getWorldQuaternion(pose.quaternion);
    forward.set(0, 0, 1).applyQuaternion(pose.quaternion);
    right.set(1, 0, 0).applyQuaternion(pose.quaternion);
  }

  function actorPoint(out, base, x, y, z) {
    return out.copy(base).addScaledVector(right, x).addScaledVector(up, y).addScaledVector(forward, z);
  }

  function poseCamera(shot, t, hit) {
    const local = t - SHOTS[shot];
    const ship = movieCastle.group.position;
    const narrow = Math.max(0, 1 - camera.aspect);
    const portrait = narrow > 0.25;
    const travel = ease(0, (SHOTS[shot + 1] ?? DURATION) - SHOTS[shot], local);
    let fov = 47, blur = 0;
    if (shot === 0) {
      eye.set(mix(37, 21, travel), mix(103, 78, travel), mix(83, 67, travel));
      look.set(-4, 53 + travel * 2.0, mix(-19, -12, travel));
      fov = 46;
    } else if (shot === 1) {
      const reaction = ease(1.55, 5.8, local);
      eye.set(mix(19, 7.1, reaction), mix(69, 54.23, reaction), mix(31, 13.4, reaction));
      look.set(mix(-1, 3.15, reaction), mix(57, 52.76, reaction), mix(11, 4.8, reaction));
      eye.x += Math.sin(local * 65) * hit * 0.45;
      eye.y += Math.sin(local * 73) * hit * 0.22;
      fov = mix(56, 38, reaction);
    } else if (shot === 2) {
      const approach = ease(0, 6.0, local);
      eye.copy(ship).add(scratch.set(mix(8.7, 11.6, approach), mix(1.15, 5.4, approach), mix(14, 14.8, approach)));
      look.copy(ship).add(scratch.set(0, mix(2.9, 4.05, approach), 0.65));
      fov = 47;
    } else if (shot === 3) {
      actorPoint(eye, face, mix(-1.3, -0.02, travel), mix(0.19, 0.12, travel), mix(5.9, 3.4, travel));
      actorPoint(look, face, mix(0.3, 0, ease(0.55, 3.05, local)), 0.055, 0.12);
      actorPoint(focus, face, 0.48, 0.20, mix(2.0, 0.05, ease(0.58, 2.13, local)));
      blur = 0.78;
      fov = 35;
    } else if (shot === 4) {
      actorPoint(eye, face, mix(-1.27, -2.95, travel), mix(0.75, 1.5, travel), mix(5.7, 9.6, travel));
      actorPoint(look, face, mix(0.22, 0.85, travel), mix(0.22, -0.22, travel), 0.6);
      actorPoint(focus, face, 0.07, 0.26, 1.15);
      blur = 0.34;
      fov = mix(43, 48, travel);
    } else if (shot === 5) {
      // Macro shallow-DOF close-up on Gudu & tumbling soot puffs
      actorPoint(eye, face, mix(0.65, 3.45, travel), mix(0.26, -0.95, travel), mix(4.6, 7.2, travel));
      actorPoint(look, face, 0.28, mix(0.14, -0.68, ease(1.2, 4.85, local)), 0.85);
      actorPoint(focus, face, 0.05, -0.05, 0.35);
      blur = 0.64;
      fov = mix(40, 49, travel);
    } else if (shot === 6) {
      // Sweeping smoothly inside the warm Victorian walnut & cast-iron conservatory library
      eye.copy(CABIN).add(scratch.set(mix(3.25, 0.85, travel), mix(3.48, 2.86, travel), mix(5.35, 3.65, travel)));
      look.copy(CABIN).add(scratch.set(mix(-0.65, -0.32, travel), mix(2.38, 2.52, travel), -1.55));
      focus.copy(CABIN).add(scratch.set(-0.45, 2.35, -1.2));
      blur = 0.22;
      fov = mix(54, 48, travel);
    } else if (shot === 7 && local < 4.82) {
      const aim = ease(0, 4.2, local);
      eye.copy(CABIN).add(scratch.set(mix(1.05, 0.12, aim), mix(2.85, 2.56, aim), mix(3.75, 2.65, aim)));
      look.copy(CABIN).add(scratch.set(mix(-0.35, 0.18, aim), 2.50, mix(-0.85, -1.05, aim)));
      cluePosition(focus, local, true);
      blur = 0.36 * (1 - ease(2.15, 3.75, local));
      fov = 46;
    } else if (shot === 7) {
      const recover = ease(4.82, 8, local);
      actorPoint(eye, face, mix(-0.11, 5, recover), mix(0.22, 2.76, recover), mix(3.9, 14, recover));
      actorPoint(look, face, 0, mix(0.08, 0.94, recover), 0);
      fov = mix(35, 53, recover);
    } else if (shot === 8) {
      const sector = Math.min(5, Math.floor(local / (8 / 6)));
      const a = sector * TAU / 6 + 0.36 * (local / (8 / 6) - sector) + 0.15;
      eye.copy(ship).add(scratch.set(Math.sin(a) * 28.4, 7.6, Math.cos(a) * 28.4));
      look.copy(ship).add(scratch.set(-Math.sin(a) * 6.0, -2.2, -Math.cos(a) * 6.0));
      fov = 54;
    } else if (shot === 9) {
      const reveal = ease(0, 5.75, local);
      // Keep the ship on the near left and frame both its steam plume and rightmost titan claw inside 2.35:1.
      eye.set(mix(12.8, 14.8, reveal), mix(43.4, 47.8, reveal) + 0.12 * Math.sin(local * 49) * hit, mix(4.2, 5.4, reveal));
      look.set(-1.35, 49.7 + reveal * 0.9, 54);
      if (portrait) {
        // Leave the near-left opening to the ship. Look straight into the
        // rising formation so the back row clears the nearer silhouettes.
        eye.set(17.0, 61.5 + reveal + 0.12 * Math.sin(local * 49) * hit, -9.5 + reveal);
        look.set(17.0, 61.2 + reveal, 54);
      }
      fov = portrait ? 58 : 62;
    } else {
      const lift = ease(2.0, 7.9, local);
      actorPoint(eye, face, mix(-2.85, 34.0, lift), mix(3.55, 24.5, lift), mix(19.6, 42.0, lift));
      actorPoint(scratch, face, -0.35, 3.72, -0.55);
      look.copy(scratch).lerp(origin.set(16.2, 71.2, 27), lift * 0.68);
      fov = mix(50, 58, lift);
    }
    const pullBack = shot === 9
      ? (portrait ? 1 : Math.max(1.08, 1.86 / camera.aspect))
      : Math.max(1, (0.90 / Math.max(0.25, camera.aspect)) ** (shot === 7 ? 0.92 : 0.66));
    eye.lerpVectors(look, eye, pullBack);
    if (shot === 9) eye.y = Math.max(35.2, eye.y);
    camera.position.copy(eye);
    camera.lookAt(look);
    camera.fov = fov + narrow * 11;
    camera.zoom = 1;
    camera.near = 0.12;
    camera.filmOffset = 0;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    if (blur > 0) {
      dof.distance = Math.max(camera.near, -scratch.copy(focus).applyMatrix4(camera.matrixWorldInverse).z);
      dof.strength = blur;
      camera.userData.tcDof = dof;
    } else {
      delete camera.userData.tcDof;
    }
  }

  function paper(part, point, size, roll = 0, pitch = 0) {
    part.visible = true;
    part.position.copy(point);
    part.quaternion.copy(camera.quaternion);
    part.rotateZ(roll);
    if (pitch) part.rotateX(pitch);
    part.scale.setScalar(size);
  }

  function steam(point, age, direction, smoky = false, distance = 4.2, size = 0.39) {
    props.particles.emit(point, age, {
      color: smoky ? 0x3b2848 : 0xf6f2e7, count: 44, duration: 1.68, distance, size, smoke: true, direction,
    });
  }

  function sparks(point, age, direction, colorHex) {
    props.particles.emit(point, age, { color: colorHex, count: 36, duration: 1.12, distance: 2.6, size: 0.13, direction });
  }

  function poseScenery(shot, t, flash) {
    const local = t - SHOTS[shot];
    const p = props;
    const ship = movieCastle.group.position;
    const orbit = shot === 8;
    p.islands.visible = shot < 2 || orbit;
    p.wind.visible = shot < 2;
    p.pier.visible = shot === 1;
    p.cabin.visible = shot === 6 || (shot === 7 && local < 4.82);
    p.ocean.visible = shot === 9;
    p.port.visible = shot === 10;
    p.overcast.visible = shot < 2 || orbit || shot === 10;
    p.link.visible = false;
    p.pistonSteam.visible = false;
    p.sootCluster.visible = false;
    p.cinemaHexShield.root.visible = false;
    p.sheets.forEach(({ paper: prop, faceMat }) => {
      prop.visible = false;
      faceMat.color.setHex(0xffffff);
    });
    p.particles.reset();

    if (p.islands.visible) {
      p.updateIslands(t);
      p.islandsBuilt.forEach((base, i) => {
        const [x, y, z] = ISLES[i];
        const a = i * TAU / 6 + 0.15;
        if (orbit) base.position.set(13 - Math.sin(a) * 40.5, 45.8 + i % 3 * 2.8, 7 - Math.cos(a) * 40.5);
        else base.position.set(x, y + Math.sin(t * 0.55 + i) * 0.45, z);
      });
    }
    if (p.overcast.visible) {
      const base = orbit || shot === 10 ? ship : p.pier.position;
      p.clouds.forEach((cloud, i) => {
        const a = i * 2.39996, spread = 26 + (i % 5) * 12;
        const far = Math.cos(a) * spread;
        cloud.position.set(base.x + Math.sin(a) * spread + t * 0.38,
          (shot === 10 ? 56 : base.y - 7) + i % 4 * 3.1, base.z - 23 + far);
        cloud.scale.set(23 + i % 5 * 8, 4.0 + i % 4 * 2, 1);
        cloud.material.color.setHex(shot === 1 ? 0x7d74b9 : shot === 10 ? 0xffd5b9 : shot === 0 ? 0xa4bce8 : 0xe7eeff);
        cloud.material.opacity = shot === 0 ? 0.24 : 0.66;
      });
    }
    if (shot < 2) {
      const rupture = Math.max(0, t - CUT);
      p.bolts.visible = shot === 1 && flash > 0.055;
      p.strikeMat.opacity = unit(flash * 1.65);
      p.streamMaterial.opacity = shot === 0 ? 0.39 : 0.39 * (1 - ease(1.34, 3.55, local));
      p.intact.forEach(object => { object.visible = t < CUT; });
      p.snapped.forEach(object => { object.visible = t >= CUT; });
      p.letters.count = t >= CUT ? 112 : 84;
      for (let i = 0; i < p.letters.count; i++) {
        const u = (i * 0.618034 + t * 0.065) % 1;
        const speed = 0.8 + (i % 7) * 0.26;
        const flight = Math.sin(i * 12.31) * (1 + rupture * speed);
        pose.position.set(-45 + u * 93 + flight, 56 + Math.sin(u * TAU) * 3.2 + (i % 5) * 0.95 - rupture ** 1.2 * speed,
          11 - (u - 0.48) ** 2 * 130 + Math.cos(i * 1.14) * (2.7 + rupture * 0.9));
        pose.rotation.set(Math.sin(t * 2.8 + i) * 0.85, 0.38 * Math.sin(t * 1.6 + i), Math.sin(i * 1.86 - t * 3.0) * (0.62 + rupture * 0.15));
        pose.scale.setScalar((0.58 + i % 7 * 0.24) * (i >= 84 ? 0.32 : 1 - ease(0, 4, rupture) * 0.35));
        pose.updateMatrix();
        p.letters.setMatrixAt(i, pose.matrix);
        // Sun-glint gold shimmer along morning letters
        const glint = Math.max(0, Math.sin(t * 5.2 + i * 1.7));
        const baseHex = i % 5 ? (i % 2 ? 0xffe8bf : 0xbceaf6) : 0xeda1b9;
        p.letters.setColorAt(i, color.setHex(baseHex).lerp(new THREE.Color(0xfff6d2), glint * 0.42));
      }
      p.letters.instanceMatrix.needsUpdate = p.letters.instanceColor.needsUpdate = true;
    }
    if (p.bridge.visible) {
      p.bridgeBoards.forEach(({ planks, k }) => {
        for (let i = 0; i < planks.count; i++) {
          const z = BRIDGE_START + (i * 2 + k) * 0.52;
          const cloud = Math.sin((z - t * 0.6) * 0.78) * Math.sin((z - t * 0.6) * 0.39 + 0.55);
          planks.setColorAt(i, color.setHex(k ? 0x936b67 : 0x795b66).lerp(shadowTint, 0.57 * ease(-0.2, 0.65, cloud)));
        }
        planks.instanceColor.needsUpdate = true;
      });
    }
    if (shot === 1) {
      p.residents.forEach(({ person, hands }, i) => {
        person.rotation.z = flash * Math.sin(local * 22 + i) * 0.13;
        person.rotation.y = (i - 1) * -0.30 + ease(1.1, 5.0, local) * (i - 1) * 0.35;
        hands.position.y = 1.03 + ease(2.1, 4.7, local) * 0.38;
      });
      p.residents[1].hands.getWorldPosition(origin).add(scratch.set(0, 0.07, 0.51));
      paper(p.letter, origin, 0.58, -0.18);
      sparks(origin.set(1, 56.0, 12), t - CUT, winds, 0xcfb4ff);
    } else if (shot === 2) {
      const step = Math.floor(local / 1.47) * 1.47;
      origin.copy(ship).add(scratch.set(local % 2.94 > 1.47 ? 2.0 : -2.0, 0.16, 2.0));
      steam(origin, local - step - 0.28, winds, false, 1.9, 0.54);
    } else if (shot === 3) {
      const drift = ease(1.25, 4.15, local);
      actorPoint(origin, face, 0.53 + drift * 1.55, 0.21 + drift * 0.56, 2.04 - drift * 1.20);
      if (drift < 0.997) paper(p.letter, origin, 0.73, -0.28 + drift * -0.35);
      actorPoint(origin, face, 0, -0.22, 0.29);
      sparks(origin, local - 1.43, forward, GOLD);
      sparks(origin, local - 1.59, up, 0xff9d64);
    } else if (shot === 4 || shot === 5) {
      const correct = shot === 4;
      const meet = correct ? 2.45 : 0.72;
      const approach = ease(0.3, meet, local);
      const age = local - meet;
      const hover = 0.16 * Math.sin(local * 2.4);
      if (correct) {
        // Curved 3D calligraphy slips interlock cleanly into rotating dual-layer brass rune wheel
        const lock = ease(meet, meet + 0.95, local);
        const fade = 1 - 0.42 * ease(meet + 0.2, meet + 1.4, local);
        if (local < meet + 1.95) {
          actorPoint(origin, face, mix(-2.25, -0.46, approach), mix(0.82, 0.26, approach) + hover, mix(2.75, 1.18, approach));
          paper(p.rain, origin, 0.72 * fade, mix(-0.32, -0.04, approach) + lock * 0.22, lock * 0.28);
          actorPoint(origin, face, mix(2.55, 0.56, approach), mix(0.65, 0.25, approach) - hover, mix(2.35, 1.15, approach));
          paper(p.umbrella, origin, 0.72 * fade, mix(0.28, 0.05, approach) - lock * 0.22, -lock * 0.28);
        }
        poseLink(actorPoint(origin, face, 0.05, 0.26, 1.22), age, 1.72);
        actorPoint(origin, face, 0, -0.18, 0.35);
        sparks(origin, age, forward, GOLD);
        // Volumetric puffy white steam bursting from both side copper pistons
        const sAge = local - 3.15;
        if (sAge >= 0 && sAge < 2.8) {
          p.pistonSteam.visible = true;
          p.pistonPuffs.forEach(m => {
            const { side, idx } = m.userData;
            const pa = sAge - idx * 0.11;
            const ok = pa > 0 && pa < 1.55;
            m.visible = ok;
            if (!ok) return;
            const u = pa / 1.55;
            actorPoint(m.position, ship, side * (2.55 + u * 2.4 + Math.sin(idx * 1.9) * 0.32), 1.8 + u * 1.85 + Math.cos(idx * 2.3) * 0.28, 2.45 + u * 2.5);
            m.rotation.set(pa * 1.4 + idx, pa * 1.1, idx);
            m.scale.setScalar(0.18 + Math.sin(u * Math.PI * 0.85) * 0.52);
            m.material.opacity = (1 - u) * 0.72;
          });
        }
        actorPoint(origin, ship, -2.55, 1.7, 2.6);
        steam(origin, local - 3.25, forward, false, 4.2, 0.75);
        actorPoint(origin, ship, 2.25, 1.7, 2.8);
        steam(origin, local - 3.82, forward, false, 4.0, 0.61);
      } else {
        // Shot 5: Wrong match chars & shatters slips + ejects volumetric tumbling soot puff cluster & falling embers
        const scorch = ease(meet - 0.05, meet + 0.55, local);
        if (local < meet + 0.62) {
          const shrink = 1 - ease(meet + 0.18, meet + 0.62, local);
          actorPoint(origin, face, mix(-2.15, -0.58, approach), mix(0.78, 0.22, approach) + hover, mix(2.7, 1.14, approach));
          paper(p.rain, origin, 0.71 * shrink, mix(-0.28, -0.45, scorch), scorch * 0.9);
          p.sheets[1].faceMat.color.setHex(0xffffff).lerp(new THREE.Color(0x3a2420), scorch * 0.85);
          actorPoint(origin, face, mix(2.45, 0.68, approach), mix(0.64, 0.21, approach) - hover, mix(2.35, 1.12, approach));
          paper(p.quilts, origin, 0.71 * shrink, mix(0.24, 0.55, scorch), -scorch * 0.95);
          p.sheets[3].faceMat.color.setHex(0xffffff).lerp(new THREE.Color(0x351f1c), scorch * 0.88);
        }
        if (age >= 0 && age < 3.6) {
          p.sootCluster.visible = true;
          // 18 organic billowing & tumbling dark-plum soot puffs arching out so Gudu's face stays clear
          p.sootPuffs.forEach(m => {
            const { delay, angle, spread, rise, push, spin } = m.userData;
            const pa = age - delay;
            const ok = pa > 0 && pa < 2.25;
            m.visible = ok;
            if (!ok) return;
            const u = pa / 2.25;
            actorPoint(
              m.position, face,
              (Math.cos(angle) * spread + 0.35 * Math.sign(Math.cos(angle) || 1)) * (0.45 + u * 2.25),
              0.12 + rise * pa * (1.28 - u * 0.32) + Math.sin(angle) * 0.28 * u,
              0.72 + push * Math.pow(u, 0.78) * 2.45,
            );
            m.rotation.set(pa * spin, pa * spin * 0.7, angle);
            const sc = (0.16 + Math.sin(Math.min(1, u * 1.15) * Math.PI * 0.75) * 0.44) * (1 + u * 0.35);
            m.scale.setScalar(sc);
            m.material.opacity = 0.74 * Math.min(1, u * 6) * (1 - ease(0.38, 1.0, u));
          });
          // 24 crisp arcing & gravity-falling dark-red embers
          p.sootEmbers.forEach(m => {
            const { delay, vx, vy, vz } = m.userData;
            const pa = age - delay;
            const ok = pa > 0 && pa < 1.85;
            m.visible = ok;
            if (!ok) return;
            const u = pa / 1.85;
            actorPoint(m.position, face, vx * pa * 2.1, -0.05 + vy * pa - 1.55 * pa * pa, 0.58 + vz * pa * 1.85);
            m.rotation.set(pa * 7, pa * 5, 0);
            m.scale.setScalar(0.048 * (1 - u * 0.65));
            m.material.opacity = 1 - u;
          });
          // Charred paper shards scattering from the mismatched slips
          p.charScraps.count = age < 1.65 ? 18 : 0;
          for (let i = 0; i < p.charScraps.count; i++) {
            const u = age / 1.65;
            const a = i * 2.39996;
            actorPoint(pose.position, face, Math.cos(a) * (0.55 + u * 2.9), 0.25 + Math.sin(a) * 0.85 - u * u * 1.8, 1.15 + u * 1.6);
            pose.rotation.set(age * 5 + i, age * 3.8 - i, a);
            pose.scale.setScalar(0.28 * (1 - u * 0.75));
            pose.updateMatrix();
            p.charScraps.setMatrixAt(i, pose.matrix);
            p.charScraps.setColorAt(i, color.setHex(i % 3 ? 0x3b2628 : 0xb85838));
          }
          p.charScraps.instanceMatrix.needsUpdate = true;
          if (p.charScraps.instanceColor) p.charScraps.instanceColor.needsUpdate = true;
        }
        actorPoint(origin, face, 0, -0.26, 0.39);
        steam(origin, age, forward, true, 3.2, 0.92);
      }
    } else if (p.cabin.visible) {
      const played = shot === 7;
      const rise = played ? 1 : ease(1.2, 5.4, local);
      const move = played ? ease(0.95, 2.1, local) : 0;
      p.updateCabin(t);
      p.wheel.rotation.z = Math.sin(t * 0.8) * 0.16 - 0.58 * move;
      p.cards.forEach(({ card, i }) => {
        card.visible = rise > 0.01;
        card.position.set(
          -0.35 + i * 0.72 * rise,
          2.22 + rise * (0.50 - Math.abs(i) * 0.08) + Math.sin(local * 2.2 + i) * 0.04,
          -0.46 - Math.abs(i) * 0.10,
        );
        card.rotation.set(-0.04, i * -0.17, -0.115 * i);
        card.scale.setScalar(0.55 + rise * 0.44 - move * 0.34);
      });
      if (rise > 0.01) {
        cluePosition(origin, local, played);
        paper(p.clue, origin, 0.96 + move * 0.08, move * -0.14);
        if (played && local >= 2.1) {
          target.copy(CABIN).add(scratch.set(0.84, 2.68, -0.45));
          paper(p.rain, target, 0.76, 0.08);
          poseLink(target, local - 2.1, 1.02);
          sparks(target, local - 2.1, up, GOLD);
        }
      }
    } else if (shot === 7) {
      actorPoint(origin, face, 0, -0.22, 0.41);
      sparks(origin, local - 5.35, forward, GOLD);
      steam(origin, local - 5.53, up, false, 3.4, 0.59);
    } else if (orbit) {
      ages.forEach((age, i) => {
        if (age >= 0 && age < 1.50 && movieCastle.getOrganAnchor) {
          movieCastle.getOrganAnchor(i, origin);
          sparks(origin, age, up, ISLAND_COLORS[i + 1]);
        }
      });
    } else if (shot === 9) {
      p.sea.uniforms.uTime.value = t;
      const portrait = camera.aspect < 0.75;
      const spacing = mix(0.76, 1.0, ease(0.52, 1.25, camera.aspect));
      const strikeBeat = pulse(local, 5.1, 0.18, 1.25);
      p.beasts.forEach(({ beast, poseFn, rim }, i) => {
        const emerge = 0.84 + 0.16 * ease(0.0, 1.3 + i * 0.25, local);
        beast.visible = true;
        beast.position.x = (i - 2) * 11.4 * spacing - 12.0;
        const height = 10.8 + (i === 2 ? 3.8 : (i === 4 ? 2.6 : i % 2 * 1.9)) + (1 - spacing) * [2.4, 8.2, 13.0, 5.6, 1.4][i];
        beast.position.y = 2.2 + emerge * height + Math.sin(t * 2.0 + i) * 0.30;
        beast.position.z = 55 - Math.abs(i - 2) * 3.0;
        if (portrait) {
          const row = [0, 1, 2, 2, 1][i];
          beast.position.z = 46 + row * 5 + (i > 2 ? 2 : 0);
          const halfHeight = (beast.position.z - camera.position.z) * Math.tan(camera.fov * Math.PI / 360);
          beast.position.x = 17 + halfHeight * camera.aspect * (i > 2 ? 0.42 : -0.39);
          beast.position.y = 27.8 + (row - 1) * halfHeight * 0.41
            + (i > 2 ? 0.6 : -0.6) + (emerge - 1) * 8 + Math.sin(t * 2 + i) * 0.3;
        }
        beast.rotation.y = Math.atan2(beast.position.x - camera.position.x, beast.position.z - camera.position.z)
          + Math.sin(t * 0.75 + i) * 0.09;
        beast.scale.setScalar(0.76 + emerge * (i === 2 ? 0.66 : 0.50));
        if (portrait) beast.scale.multiplyScalar(Math.min(0.93, camera.aspect * (i < 2 ? 1.50 : 1.86)));
        rim.scale.setScalar(portrait ? 0.85 : 1);
        rim.rotation.z = t * (i % 2 ? 0.45 : -0.45);
        poseFn(t, strikeBeat);
      });
      const ward = 0.45 + 0.55 * ease(1.0, 3.4, local) * (0.82 + 0.18 * strikeBeat);
      if (portrait) shield.set(11.5, 47.2, 46);
      else shield.set(-12, 50.8, 55);
      movieCastle.setCombatShield?.(ward, shield);
      // Align outer golden-mint honeycomb hex dome directly onto TokenCraft's shield anchor
      if (movieCastle.getCinemaAnchor) movieCastle.getCinemaAnchor('shield', origin);
      else origin.copy(ship).lerp(shield, 0.18);
      p.cinemaHexShield.root.position.copy(origin);
      p.cinemaHexShield.root.lookAt(shield);
      p.cinemaHexShield.update(ward, t);
      p.cinemaHexShield.root.scale.multiplyScalar(portrait ? 0.55 : 0.70);
    } else if (shot === 10) {
      const offer = ease(0.3, 2.07, local);
      if (local < 4.7) {
        actorPoint(origin, face, -0.88 - offer * 0.24, -0.37 + offer * 0.54, 0.45 + offer * 1.08);
        paper(p.poem, origin, 0.55 + offer * 0.17, -0.23);
        actorPoint(origin, face, 0.82 + offer * 0.32, -0.45 + offer * 0.56, 0.48 + offer * 1.4);
        paper(p.order, origin, 0.55 + offer * 0.16, 0.29);
      }
      steam(movieCastle.chimneyTip.getWorldPosition(origin), local - 4.80, up, false, 6.0, 1.23);
    }
    if (shot !== 9) movieCastle.setCombatShield?.(0);
    p.particles.commit();
  }

  function poseLink(point, age, size) {
    if (age < 0 || age > 2.45) return;
    const appear = ease(0, 0.31, age);
    const alpha = appear * (1 - ease(1.75, 2.45, age));
    props.link.visible = alpha > 0.005;
    props.link.position.copy(point);
    props.link.quaternion.copy(camera.quaternion);
    props.linkOuter.rotation.z = age * 1.25;
    props.linkInner.rotation.z = -age * 1.85;
    props.link.scale.setScalar(size * (0.64 + 0.36 * appear + age * 0.06));
    props.linkMats.forEach(mat => { mat.opacity = alpha; });
    props.linkGlow.material.opacity = alpha * 0.68;
  }

  let preparing = 0;
  function prepareCut(t) {
    if (!scene.userData.tcPrepareSet) return;
    // Start after first paint, leave cuts clear and cancel outdated work on seek.
    const next = t < 1 ? 0 : t < SHOTS[2] ? 3 : t < SHOTS[4] ? 0 : t < SHOTS[6] ? 7
      : t < SHOTS[8] + 0.5 ? 0 : t < SHOTS[9] ? 10 : t < SHOTS[9] + 1 ? 0 : 12;
    if (preparing === next) return;
    preparing = next;
    if (!next) return scene.userData.tcPrepareSet(null);
    const ground = scene.getObjectByName('island-1-ground');
    if (!ground) return;
    const roots = scene.children.filter(o => o.isLight || o.isMesh);
    if (next !== 12) roots.push(key);
    if (next === 3) {
      roots.push(movieCastle.group, props.bridge, props.letter, props.link, props.pistonSteam, props.sootCluster,
        ...ground.children.filter(o => o.name !== 'island-1-word-props'));
    } else if (next === 7) roots.push(props.cabin, props.clue, props.link);
    else if (next === 10) roots.push(props.ocean, props.cinemaHexShield.root, movieCastle.group);
    else {
      roots.push(castle.group, ...scene.children.filter(o => o.name === 'letter-wind-dioramas'));
      if (home.island1PropsVisible) roots.push(ground);
    }
    scene.userData.tcPrepareSet(roots);
  }

  function renderMovie() {
    const t = time, shot = shotIdx, local = time - SHOTS[shot];
    const flash = shot === 1 ? pulse(t, CUT, 0.09, 0.47) + 0.48 * pulse(t, CUT + 0.48, 0.03, 0.20) : 0;
    const hit = shot === 9 ? pulse(local, 5.1, 0.12, 0.68) : flash;
    const cloud = shot === 0 || shot === 8 || shot === 10 ? 1 : 0;
    const bridge = (shot >= 2 && shot <= 5) || (shot === 7 && local >= 4.82);
    props.bridge.visible = bridge;
    world?.setCinemaEnvironment?.({ act: THEMES[shot], shotIdx: shot, time, broken: t >= CUT, flash, cloud, bridge, home: 0 });
    if (shot === 0) {
      skyUniforms ||= scene.children.find(o => o.material?.userData?.tcSkipGeometry)?.material?.uniforms ?? null;
      seaUniforms ||= scene.children.find(o => o.material?.userData?.tcAtmosphere)?.material?.uniforms ?? null;
      if (skyUniforms) {
        skyUniforms.uTop?.value?.set(0.082, 0.268, 0.615);
        skyUniforms.uMid?.value?.set(0.255, 0.432, 0.775);
        skyUniforms.uDusk?.value?.set(0.565, 0.735, 0.905);
        skyUniforms.uHorizon?.value?.set(0.955, 0.795, 0.565);
      }
      if (seaUniforms) {
        seaUniforms.uCream?.value?.set(0.885, 0.865, 0.835);
        seaUniforms.uLilac?.value?.set(0.275, 0.372, 0.575);
        seaUniforms.uRim?.value?.set(0.985, 0.845, 0.620);
        if (seaUniforms.uCloudLight) seaUniforms.uCloudLight.value = 0.82;
      }
      if (scene.fog) {
        scene.fog.color.setHex(0x89a6d2);
        if (scene.fog.isFogExp2) scene.fog.density = 0.0034;
      }
    }
    key.color.setHex([0xffdf9e, 0xb8a5ff, 0xb8ceff, 0xffbd83, 0xffdc9e, 0xc695ff,
      0xffcc78, 0xffdd9d, 0xbadfff, 0xbfd6ff, 0xffd3aa][shot]);
    key.intensity = [0.78, 0.34, 1.05, 0.92, 1.08, 0.72, 1.38, 1.42, 0.95, 0.48, 1.0][shot] + flash * 1.3;
    if (shot === 6 || (shot === 7 && local < 4.82)) {
      // Sunbeam key light angling warmly from conservatory windows on right
      key.position.set(CABIN.x + 12, CABIN.y + 11, CABIN.z + 2);
      key.target.position.set(CABIN.x - 1, CABIN.y + 1.8, CABIN.z - 1.6);
    } else {
      key.position.set(shot === 9 ? 11 : -14, 20, shot === 9 ? 27 : 17);
      key.target.position.set(0, 0, 0);
    }
    placeShip(shot, t);
    poseCamera(shot, t, hit);
    poseScenery(shot, t, flash);
    prepareCut(t);
  }

  function seek(index, { autoplay = true, replay = false } = {}) {
    // A resize may have changed the framing even at this exact timestamp.
    if (active && !replay && time === SHOTS[index]) return renderMovie();
    if (active && (announcedShot === index || (replay && announcedAct === 0))) resetScore();
    prepareMovie();
    if (!active) {
      openingFocus = document.activeElement;
      home = captureHome();
      active = true;
      if (scene?.userData) scene.userData.tcCinemaActive = true;
      posedAt = -1;
      castle.group.visible = false;
      if (anomaly) anomaly.body.visible = false;
      fx?.setSuspended?.(true);
      if (camera.view?.enabled) camera.clearViewOffset();
      props.layer.visible = true;
      ui.overlay.hidden = false;
      ui.overlay.classList.remove('hidden', 'leaving');
      ui.overlay.classList.add('active');
      refreshLanguage();
      if (!autoplay) ui.skip.focus?.({ preventScroll: true });
    }
    world?.setIsland1PropsVisible?.(false);
    if (replay) announcedAct = announcedShot = -1;
    time = SHOTS[index];
    shotIdx = index;
    selectAct(timelineAt(ACTS, time));
    announce(index);
    renderMovie();
    syncOverlay();
  }

  function start({ autoplay = false } = {}) {
    seek(0, { autoplay, replay: true });
  }

  function jumpToShot(index) {
    if (Number.isInteger(index) && index >= 0 && index < SHOTS.length) seek(index);
  }

  function jumpToAct(index) {
    if (Number.isInteger(index) && index >= 0 && index < ACTS.length) jumpToShot(SHOTS.indexOf(ACTS[index]));
  }

  function finish(skipped) {
    if (!active) return;
    active = false;
    if (scene?.userData) scene.userData.tcCinemaActive = false;
    preparing = 0;
    scene.userData.tcPrepareSet?.(null);
    props.layer.visible = false;
    world?.setCinemaEnvironment?.(null);
    if (home.island1PropsVisible !== undefined) world?.setIsland1PropsVisible?.(home.island1PropsVisible);
    castle.group.visible = home.shipVisible;
    if (anomaly) anomaly.body.visible = Boolean(home.bossVisible) && Boolean(liveWanted);
    fx?.setSuspended?.(false);
    restoreCamera();
    home = null;
    ui.overlay.classList.remove('active', 'leaving');
    ui.overlay.classList.add('hidden');
    ui.overlay.hidden = true;
    syncOverlay();
    if (ui.overlay.contains(document.activeElement)) openingFocus?.focus?.({ preventScroll: true });
    openingFocus = null;
    resetScore();
    onFinish?.({ skipped });
  }

  function update(dt) {
    const elapsed = Number.isFinite(dt) && dt > 0 ? dt : 0;
    if (!active) {
      scene?.userData?.tcSyncDioramaCamera?.(camera, elapsed);
      updateLiveBoss(elapsed);
      return false;
    }
    const next = Math.min(DURATION, time + elapsed);
    let nextShot = shotIdx + 1;
    for (const [at, cue, arg] of SOUND) {
      if (at <= time || at > next) continue;
      while (SHOTS[nextShot] <= at) announce(nextShot++);
      if (arg === undefined) audio?.[cue]?.();
      else audio?.[cue]?.(arg);
    }
    while (SHOTS[nextShot] <= next) announce(nextShot++);
    time = next;
    shotIdx = timelineAt(SHOTS, next);
    const act = timelineAt(ACTS, next);
    if (act !== actIdx) selectAct(act);
    if (time >= DURATION) finish(false);
    else {
      renderMovie();
      syncOverlay();
    }
    return true;
  }

  function advanceLiveBoss(dt) {
    liveAge += dt;
    liveTime += dt;
    const { body } = anomaly;
    const { bossIdx, state } = liveShown;
    const attack = state === 'attack' ? 1 - ease(0.11, 0.63, liveAge) : 0;
    const compact = ease(0.47, 1.10, camera.aspect);
    castle.group.localToWorld(body.position.set(mix(-2.0, -3.65, compact), 8.25 + 0.22 * Math.sin(liveTime * 2.65),
      mix(4.85, 6.65, compact) - attack * 0.48));
    camera.updateWorldMatrix(true, false);
    const depth = -scratch.copy(body.position).applyMatrix4(camera.matrixWorldInverse).z;
    let scale = mix(0.54, 0.78, compact);
    if (depth > camera.near) {
      const p = camera.projectionMatrix.elements;
      // The battle log occupies the left side. Keep the enemy clear of clinic pillars and top HUD/frame.
      screen.copy(body.position).project(camera);
      screen.x = mix(0.25, 0.34, compact);
      screen.y = THREE.MathUtils.clamp(screen.y, 0.33, 0.41);
      body.position.copy(screen).unproject(camera);
      scale = Math.min(
        scale,
        (screen.x - 0.045) * depth / p[0] / 6.0,
        (0.92 - screen.x) * depth / p[0] / 5.6,
        (0.84 - screen.y) * depth / p[5] / 4.5
      );
    }
    castle.getCinemaAnchor('shield', target);
    scratch.copy(target).lerp(camera.position, 0.78);
    scratch.y = Math.min(body.position.y - 0.28, scratch.y);
    body.lookAt(scratch);
    anomaly.pose(bossIdx, liveTime, {
      scale, attack, defeat: state === 'defeated' ? liveAge : -1,
    });
    castle.setCombatShield?.(attack, body.position);
  }

  function updateLiveBoss(dt) {
    if (!liveWanted || dt <= 0) return;
    getAnomaly();
    const changed = liveWanted !== liveShown;
    liveShown = liveWanted;
    if (!changed && liveShown.state === 'defeated' && liveAge >= 1.86) return;
    if (changed) liveAge = 0;
    advanceLiveBoss(changed ? 0 : dt);
    if (!changed) return;
    const { state } = liveShown;
    if (state === 'attack') {
      anomaly.body.localToWorld(origin.set(0, 0.12, 1.85));
      castle.getCinemaAnchor('shield', target);
      fx?.lightningArc?.(origin, target, 0xff658e, { duration: 0.46 });
      fx?.shockwave?.(target, MINT, { duration: 0.61 });
      fx?.triggerShake?.(0.38, 0.4);
      audio?.shieldBlock?.();
    }
    if (state === 'defeated') {
      anomaly.body.localToWorld(target.set(0, 0.14, 0.92));
      castle.getCinemaAnchor('lighthouse', origin);
      fx?.lightningArc?.(origin, target, GOLD, { beam: true, duration: 0.78 });
      castle.getCinemaAnchor('airship', origin);
      fx?.lightningArc?.(origin, target, MINT, { beam: true, duration: 0.65 });
      fx?.shockwave?.(target, GOLD, { duration: 0.86 });
      fx?.petalBurst?.(target, [GOLD, 0xffefbe, 0xffa986], 64);
      audio?.bossDefeat?.();
    }
  }

  function setBossPresence(spec) {
    if (!spec?.active) {
      if (!liveWanted) return;
      liveWanted = liveShown = null;
      if (anomaly) anomaly.body.visible = false;
      castle.setCombatShield?.(0);
      return;
    }
    const bossIdx = Number.isInteger(spec.bossIdx) && spec.bossIdx >= 0 && spec.bossIdx < 5 ? spec.bossIdx : 0;
    const state = spec.state === 'attack' || spec.state === 'defeated' ? spec.state : 'idle';
    if (liveWanted?.bossIdx === bossIdx && liveWanted.state === state) return;
    liveWanted = { bossIdx, state };
  }

  const skip = () => finish(true);
  ui.dots.forEach(({ button }, i) => button.addEventListener('click', () => jumpToAct(i)));
  ui.skip.addEventListener('click', skip);
  ui.sound.addEventListener('click', enableSound);
  selectAct(0);
  refreshLanguage();

  return {
    start, skip, replay: start, jumpToAct, jumpToShot, update, refreshLanguage, setBossPresence,
    isActive: () => active,
    getState: () => ({ active, actIdx, shotIdx, time, duration: DURATION }),
  };
}
