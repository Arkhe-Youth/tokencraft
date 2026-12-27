// 信风群岛: 七座独立立体微缩浮空箱庭与双态圣殿管理器
// 涵盖 island-1..island-6, clinic 夜蚀决战海, forge 晨曦天空造物港

import { makeStuccoTex } from '../helpers.js';
import * as DefaultTHREE from '../../vendor/three/three.module.js';

export const DIORAMA_KEYS = [
  'island-1',
  'island-2',
  'island-3',
  'island-4',
  'island-5',
  'island-6',
  'clinic',
  'forge',
];

// 三套时段光影色板 (亮部 / 中间调 / 冷阴影 / 地面暖反弹 / 月光边缘)
export const PALETTES = {
  daylight: {
    highlight: 0xfff3d6,
    midtone: 0x8cc56a,
    shadow: 0x5b6fa8,
    bounce: 0xe8c77a,
    rim: 0xfff8e6,
    stoneTop: 0xf4e7c8,
    stoneMid: 0xc9b48d,
    brass: 0xe2ab4f,
    wood: 0x8f5d3c,
  },
  twilight: {
    highlight: 0xffd19a,
    midtone: 0xd98a6a,
    shadow: 0x6a4f8c,
    bounce: 0xf29a6b,
    rim: 0xffe0b8,
    stoneTop: 0xf0c193,
    stoneMid: 0xc4795b,
    brass: 0xe6a64c,
    wood: 0x784838,
  },
  starlight: {
    highlight: 0xffc46b,
    midtone: 0x3e5a7a,
    shadow: 0x1e2348,
    bounce: 0x2f6a72,
    rim: 0xbfd6ff,
    stoneTop: 0x84a0c4,
    stoneMid: 0x3a5273,
    brass: 0xdca44c,
    wood: 0x4b3d52,
  },
};

// 水彩墨边统一非纯黑墨色
export const INK_HEX = 0x3a2a3e;

const TAU = Math.PI * 2;

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function smoothstep(a, b, x) {
  const t = clamp((x - a) / Math.max(1e-6, b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

function lcg(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function createDioramaManager({ THREE: ThreeIn, scene, helpers = {} } = {}) {
  const THREE = ThreeIn || DefaultTHREE;
  const rootGroup = new THREE.Group();
  rootGroup.name = 'letter-wind-dioramas';
  if (scene && typeof scene.add === 'function') {
    scene.add(rootGroup);
  }

  const ownedGeos = new Set();
  const ownedMats = new Set();
  const ownedTexs = new Set();
  const allLabels = [];
  const outlineTargets = [];
  let labelsVisible = true;
  let fallbackOutlinesEnabled = false;
  let activeKey = null;

  function trackGeo(g) {
    if (g) ownedGeos.add(g);
    return g;
  }
  function trackMat(m) {
    if (m) ownedMats.add(m);
    return m;
  }
  function trackTex(t) {
    if (t) ownedTexs.add(t);
    return t;
  }

  // 程序化 4 阶水彩渐变贴图 (兼容浏览器与无 DOM 的 Node 自检)
  const celGrad = trackTex(
    new THREE.DataTexture(new Uint8Array([56, 118, 182, 242]), 4, 1, THREE.RedFormat)
  );
  celGrad.minFilter = THREE.NearestFilter;
  celGrad.magFilter = THREE.NearestFilter;
  celGrad.needsUpdate = true;

  // 柔和径向辉光 DataTexture (无 DOM 依赖)
  const radialData = new Uint8Array(64 * 64 * 4);
  for (let y = 0; y < 64; y++) {
    for (let x = 0; x < 64; x++) {
      const dx = (x - 31.5) / 31.5;
      const dy = (y - 31.5) / 31.5;
      const d = Math.min(1, Math.hypot(dx, dy));
      const a = Math.pow(1 - d, 2.1);
      const idx = (y * 64 + x) * 4;
      radialData[idx] = 255;
      radialData[idx + 1] = 250;
      radialData[idx + 2] = 240;
      radialData[idx + 3] = Math.round(a * 255);
    }
  }
  const softGlowTex = trackTex(new THREE.DataTexture(radialData, 64, 64, THREE.RGBAFormat));
  softGlowTex.magFilter = THREE.LinearFilter;
  softGlowTex.minFilter = THREE.LinearFilter;
  softGlowTex.needsUpdate = true;

  const inkMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: INK_HEX,
      side: THREE.BackSide,
    })
  );

  function makeToon(opts = {}) {
    if (typeof helpers.toonMaterial === 'function') {
      const m = helpers.toonMaterial(opts);
      return trackMat(m);
    }
    return trackMat(
      new THREE.MeshToonMaterial({
        gradientMap: celGrad,
        ...opts,
      })
    );
  }

  // Use the world PMREM for broad stone highlights, polished metal and cut glass.
  function glazed(opts) {
    return trackMat(new THREE.MeshStandardMaterial({ roughness: 0.21, metalness: 0.14, ...opts }));
  }
  const stoneMap = typeof document === 'undefined' ? null : makeStuccoTex(0xf6f1ed, 0x826f68);
  if (stoneMap) stoneMap.wrapS = stoneMap.wrapT = THREE.RepeatWrapping;
  const sharedStoneMat = trackMat(new THREE.MeshStandardMaterial({
    vertexColors: true, map: stoneMap, roughness: 0.86, metalness: 0.04,
  }));
  const sharedFoliageMat = makeToon({ vertexColors: true });
  const sharedBrassMat = trackMat(new THREE.MeshStandardMaterial({
    vertexColors: true, metalness: 0.76, roughness: 0.33,
    emissive: 0x6e4510,
    emissiveIntensity: 0.10,
  }));

  const tmpMat4 = new THREE.Matrix4();
  const tmpQuat = new THREE.Quaternion();
  const tmpEuler = new THREE.Euler();
  const tmpPos = new THREE.Vector3();
  const tmpScale = new THREE.Vector3();
  const tmpCol = new THREE.Color();
  const colHi = new THREE.Color();
  const colMid = new THREE.Color();
  const colSh = new THREE.Color();
  const colBo = new THREE.Color();
  const colRim = new THREE.Color();

  function composeM4(x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) {
    tmpPos.set(x, y, z);
    tmpEuler.set(rx, ry, rz);
    tmpQuat.setFromEuler(tmpEuler);
    tmpScale.set(sx, sy, sz);
    return tmpMat4.compose(tmpPos, tmpQuat, tmpScale).clone();
  }

  // 按三套时段色板对静态顶点着色: 对齐主光源 (-46, 62, 38), 仅地表 opts.ground 混入中间调
  function makePalettePainter(pal, baseHex, opts = {}) {
    const base = new THREE.Color(baseHex);
    const yMin = opts.yMin ?? -6;
    const yMax = opts.yMax ?? 8;
    const rimStrength = opts.rim ?? 0.13;
    const bounceStrength = opts.bounce ?? 0.19;
    const isGround = opts.ground === true;
    return (x, y, z, nx, ny, nz, out) => {
      colHi.setHex(pal.highlight);
      colMid.setHex(pal.midtone);
      colSh.setHex(pal.shadow);
      colBo.setHex(pal.bounce);
      colRim.setHex(pal.rim);

      const h = smoothstep(yMin, yMax, y);
      const sunDot = clamp(nx * -0.53 + ny * 0.71 + nz * 0.44, -1, 1);
      out.copy(base);
      if (sunDot >= 0) {
        out.lerp(colHi, sunDot * 0.23 + h * 0.075);
      } else {
        out.lerp(colSh, -sunDot * 0.54 + (1 - h) * 0.16);
      }
      if (isGround) {
        out.lerp(colMid, 0.16);
      }
      if (ny < -0.05) {
        out.lerp(colBo, clamp(-ny, 0, 1) * bounceStrength);
      }
      const rim = clamp(1 - Math.abs(ny), 0, 1) * smoothstep(0.3, 1.0, h);
      out.lerp(colRim, rim * rimStrength);
      // Subtle variations across strata, baked into the existing vertex colours.
      const grain = Math.sin(x * 2.7 + z * 1.9 + y * 4.1);
      out.multiplyScalar(0.82 + h * 0.13 + grain * 0.045);
      return out;
    };
  }

  // 将多个带变换与色板函数的几何体合并为单一顶点着色 BufferGeometry, 严控 Draw Calls 与 0 NaN
  function mergeParts(parts) {
    const posArr = [];
    const normArr = [];
    const colArr = [];
    const uvArr = [];
    const c = new THREE.Color();

    for (const item of parts) {
      if (!item || !item.geo) continue;
      const g = item.geo.index ? item.geo.toNonIndexed() : item.geo.clone();
      if (item.matrix) g.applyMatrix4(item.matrix);
      if (!item.keepNormals || !g.attributes.normal) {
        g.computeVertexNormals();
      }
      const p = g.attributes.position;
      const n = g.attributes.normal;
      const paint = item.paint;
      const flatCol = typeof paint === 'number' ? c.setHex(paint) : null;

      for (let i = 0; i < p.count; i++) {
        const vx = p.getX(i) || 0;
        const vy = p.getY(i) || 0;
        const vz = p.getZ(i) || 0;
        let nx = n ? n.getX(i) : 0;
        let ny = n ? n.getY(i) : 1;
        let nz = n ? n.getZ(i) : 0;
        const nl = Math.hypot(nx, ny, nz);
        if (!Number.isFinite(nl) || nl < 1e-6) {
          nx = 0;
          ny = 1;
          nz = 0;
        } else {
          nx /= nl;
          ny /= nl;
          nz /= nl;
        }
        posArr.push(vx, vy, vz);
        uvArr.push((vx + vy * 0.47) * 0.18, (vz - vy * 0.74) * 0.18);
        normArr.push(nx, ny, nz);
        if (typeof paint === 'function') {
          paint(vx, vy, vz, nx, ny, nz, c);
        } else if (!flatCol) {
          c.setHex(0xffffff);
        }
        colArr.push(c.r, c.g, c.b);
      }
      g.dispose();
    }

    const out = trackGeo(new THREE.BufferGeometry());
    out.setAttribute('position', new THREE.Float32BufferAttribute(posArr, 3));
    out.setAttribute('normal', new THREE.Float32BufferAttribute(normArr, 3));
    out.setAttribute('color', new THREE.Float32BufferAttribute(colArr, 3));
    out.setAttribute('uv', new THREE.Float32BufferAttribute(uvArr, 2));
    out.computeBoundingSphere();
    return out;
  }

  // 可选回退水彩墨边外壳: 先按焊接顶点平滑法线再外推 0.14m 消除非索引裂边; 默认不挂载以省去一倍三角面
  function buildSmoothInkHullMesh(mergedGeo, thickness = 0.14) {
    const srcP = mergedGeo.attributes.position;
    const srcN = mergedGeo.attributes.normal;
    const smoothMap = new Map();
    const keys = new Array(srcP.count);

    for (let i = 0; i < srcP.count; i++) {
      const k = i * 3;
      const key =
        Math.round(srcP.array[k] * 200) +
        ',' +
        Math.round(srcP.array[k + 1] * 200) +
        ',' +
        Math.round(srcP.array[k + 2] * 200);
      keys[i] = key;
      let acc = smoothMap.get(key);
      if (!acc) {
        acc = [0, 0, 0];
        smoothMap.set(key, acc);
      }
      acc[0] += srcN.array[k];
      acc[1] += srcN.array[k + 1];
      acc[2] += srcN.array[k + 2];
    }

    smoothMap.forEach(acc => {
      const len = Math.hypot(acc[0], acc[1], acc[2]);
      if (len > 1e-6) {
        acc[0] /= len;
        acc[1] /= len;
        acc[2] /= len;
      } else {
        acc[0] = 0;
        acc[1] = 1;
        acc[2] = 0;
      }
    });

    const outP = new Float32Array(srcP.array.length);
    for (let i = 0; i < srcP.count; i++) {
      const k = i * 3;
      const acc = smoothMap.get(keys[i]);
      outP[k] = srcP.array[k] + acc[0] * thickness;
      outP[k + 1] = srcP.array[k + 1] + acc[1] * thickness;
      outP[k + 2] = srcP.array[k + 2] + acc[2] * thickness;
    }
    const hullGeo = trackGeo(new THREE.BufferGeometry());
    hullGeo.setAttribute('position', new THREE.BufferAttribute(outP, 3));
    hullGeo.computeBoundingSphere();
    const m = new THREE.Mesh(hullGeo, inkMat);
    m.name = 'watercolor-ink-hull';
    m.castShadow = false;
    m.receiveShadow = false;
    return m;
  }

  function registerFallbackOutline(parentGroup, mergedGeo, thickness = 0.14) {
    const rec = { parentGroup, mergedGeo, thickness, mesh: null };
    outlineTargets.push(rec);
    if (fallbackOutlinesEnabled) {
      rec.mesh = buildSmoothInkHullMesh(mergedGeo, thickness);
      parentGroup.add(rec.mesh);
    }
  }

  function enableShadow(mesh, cast = true, receive = true) {
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    return mesh;
  }

  // 雕琢多层浮空微缩星岛底座 (带顶面曲率阶地, 中层断崖岩层与底部倒锥悬空石笋)
  function buildFloatingIslandParts(pal, opts = {}) {
    const radius = opts.radius ?? 19.5;
    const deckY = opts.deckY ?? 0.28;
    const depth = opts.depth ?? 11.4;
    const seed = opts.seed ?? 101;
    const topColor = opts.topColor ?? pal.midtone;
    const cliffColor = opts.cliffColor ?? pal.stoneMid;
    const underColor = opts.underColor ?? pal.shadow;
    const pierPos = opts.pierPos ?? [3.4, 10.5];
    const rand = lcg(seed);
    const parts = [];

    // 1. 主浮岛三层阶梯岩盘与倒悬石根
    const segs = 28;
    const upperCyl = new THREE.CylinderGeometry(radius, radius * 0.93, 1.35, segs, 2);
    const upAttr = upperCyl.attributes.position;
    for (let i = 0; i < upAttr.count; i++) {
      const x = upAttr.getX(i);
      const y = upAttr.getY(i);
      const z = upAttr.getZ(i);
      const r = Math.hypot(x, z);
      if (r > 0.5) {
        const a = Math.atan2(z, x);
        const wave = 1 + 0.085 * Math.sin(a * 5 + seed) + 0.05 * Math.cos(a * 9 - seed * 0.7);
        const topLift = y > 0 ? 0.14 * Math.sin(x * 0.22) * Math.cos(z * 0.22) * smoothstep(8, radius, r) : 0;
        upAttr.setXYZ(i, x * wave, y + topLift, z * wave);
      }
    }
    parts.push({
      geo: upperCyl,
      matrix: composeM4(0, deckY - 0.675, -1.2),
      paint: makePalettePainter(pal, topColor, {
        yMin: -2,
        yMax: 2.2,
        bounce: 0.25,
        ground: opts.groundTop === true,
      }),
    });
    upperCyl.dispose();

    const midStrata = new THREE.CylinderGeometry(radius * 0.91, radius * 0.64, depth * 0.42, 22, 3);
    const midAttr = midStrata.attributes.position;
    for (let i = 0; i < midAttr.count; i++) {
      const x = midAttr.getX(i);
      const y = midAttr.getY(i);
      const z = midAttr.getZ(i);
      const a = Math.atan2(z, x);
      const jag = 1 + 0.13 * Math.sin(a * 7 + y * 0.6) + 0.07 * Math.cos(a * 11 - seed);
      midAttr.setXYZ(i, x * jag, y, z * jag);
    }
    parts.push({
      geo: midStrata,
      matrix: composeM4(0, deckY - 1.35 - depth * 0.21, -1.2),
      paint: makePalettePainter(pal, cliffColor, { yMin: -7, yMax: 1, bounce: 0.42 }),
    });
    midStrata.dispose();

    const keelCone = new THREE.ConeGeometry(radius * 0.62, depth * 0.58, 16, 2);
    const keelAttr = keelCone.attributes.position;
    for (let i = 0; i < keelAttr.count; i++) {
      const x = keelAttr.getX(i);
      const y = keelAttr.getY(i);
      const z = keelAttr.getZ(i);
      const a = Math.atan2(z, x);
      const jag = 1 + 0.16 * Math.cos(a * 6 + y * 0.5);
      keelAttr.setXYZ(i, x * jag, y, z * jag);
    }
    parts.push({
      geo: keelCone,
      matrix: composeM4(0, deckY - 1.35 - depth * 0.42 - depth * 0.29, -1.2, 1, 1, 1, Math.PI, 0, 0),
      paint: makePalettePainter(pal, underColor, { yMin: -13, yMax: -3, bounce: 0.52 }),
    });
    keelCone.dispose();

    // 2. 底部副石笋与外围悬浮碎礁
    const shardGeo = new THREE.DodecahedronGeometry(1, 0);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + rand() * 0.45;
      const dist = radius + 2.2 + rand() * 3.4;
      const sx = 1.1 + rand() * 1.3;
      const sy = 1.4 + rand() * 2.1;
      const y = deckY - 1.8 + (rand() - 0.35) * 3.6;
      parts.push({
        geo: shardGeo,
        matrix: composeM4(
          Math.cos(a) * dist,
          y,
          -1.2 + Math.sin(a) * dist,
          sx,
          sy,
          sx * 0.88,
          rand() * 0.4,
          a,
          rand() * 0.3
        ),
        paint: makePalettePainter(pal, i % 2 ? cliffColor : underColor, { yMin: -8, yMax: 4 }),
      });
    }
    shardGeo.dispose();

    // Fit the painted stone coping to the same radial profile as the island rim.
    const coping = new THREE.BoxGeometry(1, 1, 1);
    for (let i = 0; i < segs; i++) {
      const a = (i + 0.5) * TAU / segs;
      const r = radius * (1 + 0.085 * Math.sin(a * 5 + seed) + 0.05 * Math.cos(a * 9 - seed * 0.7)) - 0.62;
      const x = r * Math.cos(a), z = r * Math.sin(a);
      const y = deckY + 0.14 * Math.sin(x * 0.22) * Math.cos(z * 0.22);
      parts.push({
        geo: coping,
        matrix: composeM4(x, y - 0.1, z - 1.2, 0.86, 0.38, r * TAU / segs * 0.86, 0, -a),
        paint: makePalettePainter(pal, i % 4 ? cliffColor : pal.stoneTop),
      });
    }
    coping.dispose();

    // 3. 飞船专属停泊栈桥平台与黄铜系缆桩
    if (pierPos) {
      const [px, pz] = pierPos;
      const pierR = opts.pierRadius ?? 4.6;
      const pierY = opts.pierDeckY ?? deckY;
      const pierSlab = new THREE.CylinderGeometry(pierR, pierR + 0.45, 0.72, 12);
      const bollard = new THREE.CylinderGeometry(0.22, 0.28, 0.82, 8);
      parts.push({
        geo: pierSlab,
        matrix: composeM4(px, pierY - 0.34, pz),
        paint: makePalettePainter(pal, pal.stoneTop, { yMin: -1, yMax: 2 }),
      });
      for (const side of [-1, 1]) {
        parts.push({
          geo: bollard,
          matrix: composeM4(px + side * (pierR - 0.85), pierY + 0.4, pz + 1.8),
          paint: makePalettePainter(pal, pal.brass, { yMin: 0, yMax: 2 }),
        });
      }
      // Radial brass inlays share the pier draw call.
      const band = new THREE.TorusGeometry(pierR - 0.22, 0.055, 5, 48);
      parts.push({ geo: band, matrix: composeM4(px, pierY + 0.035, pz, 1, 1, 1, Math.PI / 2), paint: pal.brass });
      const tick = new THREE.BoxGeometry(0.085, 0.046, 0.34);
      for (let i = 0; i < 24; i++) {
        const a = i * TAU / 24;
        const r = pierR - 0.64;
        parts.push({ geo: tick, matrix: composeM4(px + Math.sin(a) * r, pierY + 0.044, pz + Math.cos(a) * r, 1, 1, i % 3 ? 1 : 1.7, 0, a), paint: pal.brass });
      }
      band.dispose();
      tick.dispose();
      pierSlab.dispose();
      bollard.dispose();
    }

    return parts;
  }

  // 蓬松多层叶簇几何: 法线按球心径向发散, 呈现手绘水彩团块体积感
  function createFluffyBushGeometry() {
    const lobes = [
      [0, 0.48, 0, 0.78],
      [-0.46, 0.28, 0.22, 0.56],
      [0.48, 0.31, 0.18, 0.54],
      [0.06, 0.32, -0.44, 0.55],
      [-0.22, 0.74, -0.14, 0.48],
    ];
    const center = new THREE.Vector3(0, 0.32, 0);
    const parts = [];
    const baseSphere = new THREE.IcosahedronGeometry(1, 1);
    for (const [lx, ly, lz, r] of lobes) {
      const g = baseSphere.index ? baseSphere.toNonIndexed() : baseSphere.clone();
      g.applyMatrix4(composeM4(lx, ly, lz, r, r * 0.86, r));
      const p = g.attributes.position;
      const norms = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) {
        const dx = p.getX(i) - center.x;
        const dy = p.getY(i) - center.y + 0.22;
        const dz = p.getZ(i) - center.z;
        const len = Math.max(1e-5, Math.hypot(dx, dy, dz));
        norms[i * 3] = dx / len;
        norms[i * 3 + 1] = dy / len;
        norms[i * 3 + 2] = dz / len;
      }
      g.setAttribute('normal', new THREE.BufferAttribute(norms, 3));
      parts.push({ geo: g, keepNormals: true, paint: 0xffffff });
    }
    baseSphere.dispose();
    const merged = mergeParts(parts);
    parts.forEach(pt => pt.geo.dispose());
    return merged;
  }

  const sharedFluffyBushGeo = createFluffyBushGeometry();

  function populateFluffyFoliage(pal, spots) {
    const mesh = new THREE.InstancedMesh(sharedFluffyBushGeo, sharedFoliageMat, Math.max(1, spots.length));
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    const tones = [pal.midtone, pal.highlight, pal.bounce, pal.shadow];
    spots.forEach(([x, y, z, s = 1, yaw = 0, toneMix = 0], idx) => {
      mesh.setMatrixAt(idx, composeM4(x, y, z, s, s * 0.94, s, 0, yaw, 0));
      tmpCol.setHex(pal.midtone);
      if (toneMix === 1) tmpCol.lerp(colHi.setHex(pal.highlight), 0.38);
      else if (toneMix === 2) tmpCol.lerp(colBo.setHex(pal.bounce), 0.42);
      else if (toneMix === 3) tmpCol.lerp(colSh.setHex(pal.shadow), 0.35);
      else tmpCol.lerp(colHi.setHex(tones[idx % tones.length]), 0.2);
      mesh.setColorAt(idx, tmpCol);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    return mesh;
  }

  // 创建齿圈几何体 (用于第 4 岛天文星盘齿轮)
  function buildGearWheelGeo(teeth, outerR, innerR, holeR, depth) {
    const shape = new THREE.Shape();
    for (let i = 0; i < teeth; i++) {
      const steps = [
        [0.0, innerR],
        [0.15, outerR],
        [0.52, outerR],
        [0.68, innerR],
      ];
      for (let s = 0; s < steps.length; s++) {
        const a = ((i + steps[s][0]) / teeth) * TAU;
        const r = steps[s][1];
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r;
        if (i === 0 && s === 0) shape.moveTo(x, y);
        else shape.lineTo(x, y);
      }
    }
    shape.closePath();
    const hole = new THREE.Path();
    hole.absarc(0, 0, holeR, 0, TAU, true);
    shape.holes.push(hole);
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: true,
      bevelThickness: 0.06,
      bevelSize: 0.06,
      bevelSegments: 1,
      steps: 1,
    });
    geo.translate(0, 0, -depth * 0.5);
    return geo;
  }

  // 创建箱庭浮动标牌 (支持浏览器 helpers.makeTextSprite 与无 DOM Node 回退)
  function createFloatingLabel(title, subtitle, worldPos, accentHex = 0xffd19a) {
    let sp = null;
    if (typeof helpers.makeTextSprite === 'function' && typeof document !== 'undefined') {
      sp = helpers.makeTextSprite({
        title,
        subtitle,
        width: 468,
        height: 196,
        bg: 'rgba(16, 12, 30, 0.94)',
        border: '#' + accentHex.toString(16).padStart(6, '0'),
        borderWidth: 6,
        titleColor: '#fff8e8',
        subtitleColor: '#ffe7a4',
        subtitleBg: 'rgba(8, 6, 18, 0.64)',
        titleSize: 56,
        subtitleSize: 38,
        weight: 800,
        subtitleWeight: 700,
        titleY: 0.37,
        subtitleY: 0.77,
        scale: 1.72,
      });
    } else {
      const mat = trackMat(
        new THREE.SpriteMaterial({
          map: softGlowTex,
          color: accentHex,
          transparent: true,
          opacity: 0.78,
          depthWrite: false,
        })
      );
      sp = new THREE.Sprite(mat);
      sp.scale.set(4.1, 1.72, 1);
    }
    sp.name = 'diorama-label';
    sp.renderOrder = 5;
    sp.position.copy(worldPos);
    sp.visible = labelsVisible;
    allLabels.push(sp);
    return sp;
  }

  // 预定义 8 大站点舞台构图, 停泊位, 高度探测函数与卡牌落点
  function makeStageSpec(key) {
    if (key === 'island-1') {
      return {
        shipPose: { x: -10.6, y: 0, z: -10.8, yaw: 0.42 },
        camPreset: { yaw: -2.4, pitch: 0.14, distance: 26.0, lookY: 4.3 },
        terrainHeight: (x, z) => {
          const r = Math.hypot(x, z);
          if (r < 56.5) return 0;
          if (x > 56 && x < 76 && z > -22 && z < -8) {
            return -0.8 + smoothstep(56, 72, x) * 1.45;
          }
          return smoothstep(60, 74, r) * 0.85;
        },
        dropTargets: [
          {
            id: 'boiler_core',
            labelZh: '蒸汽续写炉心',
            labelEn: 'Boiler Core',
            worldPos: new THREE.Vector3(0, 3.6, 0),
          },
          {
            id: 'mail_bridge',
            labelZh: '断桥信风悬索',
            labelEn: 'Broken Mail Bridge',
            worldPos: new THREE.Vector3(64.8, 4.4, -13.6),
          },
        ],
      };
    }

    if (key === 'island-2') {
      return {
        shipPose: { x: 3.4, y: 0.28, z: 10.4, yaw: 0.34 },
        camPreset: { yaw: 0.14, pitch: 0.22, distance: 29.0, lookY: 5.2 },
        terrainHeight: (x, z) => {
          const dPier = Math.hypot(x - 3.4, z - 10.4);
          if (dPier <= 5.2) return 0.28;
          const r = Math.hypot(x, z + 1.2);
          if (r <= 19.8) return 0.28 + (1 - smoothstep(-8, 5, z)) * 0.62;
          return -8.0;
        },
        dropTargets: [
          {
            id: 'sft_demo',
            labelZh: '示范礼仪盘',
            labelEn: 'SFT Demo Pan',
            worldPos: new THREE.Vector3(-8.4, 8.0, -5.8),
          },
          {
            id: 'dpo_truth',
            labelZh: '偏好校准枢',
            labelEn: 'DPO Truth Pivot',
            worldPos: new THREE.Vector3(5.6, 8.0, -5.8),
          },
        ],
      };
    }

    if (key === 'island-3') {
      return {
        shipPose: { x: 3.5, y: 0.28, z: 10.6, yaw: 0.34 },
        camPreset: { yaw: 0.24, pitch: 0.27, distance: 28.5, lookY: 5.0 },
        terrainHeight: (x, z) => {
          const dPier = Math.hypot(x - 3.5, z - 10.6);
          if (dPier <= 4.4) return 0.28;
          const dBasin = Math.hypot(x + 1.2, z + 2.4);
          if (dBasin < 10.5) return 0.15;
          const r = Math.hypot(x, z + 1.2);
          if (r <= 20.5) return 0.42;
          return -8.0;
        },
        dropTargets: [
          {
            id: 'version_tag',
            labelZh: '机型铭牌区',
            labelEn: 'Model Version Plaque',
            worldPos: new THREE.Vector3(-8.6, 4.95, -0.8),
          },
          {
            id: 'query_focus',
            labelZh: '问题焦点区',
            labelEn: 'Query Focus Stele',
            worldPos: new THREE.Vector3(5.6, 4.95, -1.2),
          },
        ],
      };
    }

    if (key === 'island-4') {
      return {
        shipPose: { x: 3.5, y: 0.28, z: 10.5, yaw: 0.35 },
        camPreset: { yaw: 0.11, pitch: 0.19, distance: 30.0, lookY: 5.6 },
        terrainHeight: (x, z) => {
          const dPier = Math.hypot(x - 3.5, z - 10.5);
          if (dPier <= 5.2) return 0.28;
          const r = Math.hypot(x, z + 1.2);
          if (r <= 20.5) return 0.28 + (1 - smoothstep(-10, 2, z)) * 2.4;
          return -8.5;
        },
        dropTargets: [
          {
            id: 'cot_gears',
            labelZh: '慢思考星盘轮',
            labelEn: 'CoT Astrolabe Gears',
            worldPos: new THREE.Vector3(-8.6, 8.2, -6.2),
          },
          {
            id: 'rlvr_bell',
            labelZh: '山顶验算洪钟',
            labelEn: 'RLVR Verifier Bell',
            worldPos: new THREE.Vector3(-7.6, 16.4, -4.2),
          },
        ],
      };
    }

    if (key === 'island-5') {
      return {
        shipPose: { x: 3.6, y: 0.28, z: 10.6, yaw: 0.33 },
        camPreset: { yaw: 0.12, pitch: 0.21, distance: 28.5, lookY: 5.0 },
        terrainHeight: (x, z) => {
          const dPier = Math.hypot(x - 3.6, z - 10.6);
          if (dPier <= 5.4) return 0.28;
          const r = Math.hypot(x, z + 1.2);
          return r <= 21.0 ? 0.28 : -9.0;
        },
        dropTargets: [
          {
            id: 'mcp_gate',
            labelZh: '六角符文验权闸',
            labelEn: 'Hex Permission Gate',
            worldPos: new THREE.Vector3(-8.6, 5.4, -3.4),
          },
          {
            id: 'dispatch_crane',
            labelZh: '百工调度吊臂',
            labelEn: 'Dispatch Gantry Crane',
            worldPos: new THREE.Vector3(6.4, 13.5, -4.4),
          },
        ],
      };
    }

    if (key === 'island-6') {
      return {
        shipPose: { x: 3.2, y: 0.28, z: 10.6, yaw: 0.32 },
        camPreset: { yaw: 0.32, pitch: 0.26, distance: 29.0, lookY: 5.1 },
        terrainHeight: (x, z) => {
          const dPier = Math.hypot(x - 3.2, z - 10.6);
          if (dPier <= 5.2) return 0.28;
          const r = Math.hypot(x, z + 1.2);
          return r <= 21.5 ? 0.28 : -8.5;
        },
        dropTargets: [
          {
            id: 'moe_router',
            labelZh: '八棱专家分流环',
            labelEn: 'MoE Prism Router',
            worldPos: new THREE.Vector3(5.6, 6.4, -5.6),
          },
          {
            id: 'kd_cradle',
            labelZh: '子母蒸馏伴飞坞',
            labelEn: 'Distillation Cradle',
            worldPos: new THREE.Vector3(-10.5, 4.45, 6.4),
          },
        ],
      };
    }

    if (key === 'clinic') {
      return {
        shipPose: { x: 1.8, y: 0.28, z: 9.8, yaw: 0.28 },
        camPreset: { yaw: 0.36, pitch: 0.21, distance: 29.0, lookY: 4.1 },
        terrainHeight: (x, z) => {
          const dPier = Math.hypot(x - 1.8, z - 9.8);
          if (dPier <= 5.2) return 0.28;
          const r = Math.hypot(x, z + 1.0);
          return r <= 21.0 ? 0.12 : -9.0;
        },
        dropTargets: [
          {
            id: 'clinic_altar',
            labelZh: '夜蚀诊断星坛',
            labelEn: 'Eclipse Diagnostic Altar',
            worldPos: new THREE.Vector3(5.6, 3.0, -3.4),
          },
          {
            id: 'ward_pillar',
            labelZh: '护栏警戒残柱',
            labelEn: 'Guard Warning Pillar',
            worldPos: new THREE.Vector3(-8.1, 9.8, 7.8),
          },
        ],
      };
    }

    // forge: 晨曦天空造物港 (白石星轨圆坛顶面 0.74, 船脚与圆坛高度对齐 0.76)
    return {
      shipPose: { x: 0.0, y: 0.76, z: 7.4, yaw: 0.26 },
      camPreset: { yaw: 0.32, pitch: 0.21, distance: 29.5, lookY: 5.2 },
      terrainHeight: (x, z) => {
        const r = Math.hypot(x, z + 0.8);
        if (r <= 12.8) return 0.76;
        if (r <= 21.8) return 0.32 + smoothstep(12.8, 20.0, r) * 0.45;
        return -8.5;
      },
      dropTargets: [
        {
          id: 'forge_core',
          labelZh: '五芒造物星枢',
          labelEn: 'Pentagram Forge Core',
          worldPos: new THREE.Vector3(-6.2, 5.2, -3.0),
        },
        {
          id: 'armillary_ring',
          labelZh: '破晓浑天星环',
          labelEn: 'Dawn Armillary Ring',
          worldPos: new THREE.Vector3(0.0, 15.4, -5.4),
        },
      ],
    };
  }

  const stageSpecs = Object.fromEntries(DIORAMA_KEYS.map(k => [k, makeStageSpec(k)]));
  const mounted = new Map();

  // =========================================================================
  // 1. island-1: 断桥风车信驿 (外环三层浮崖, 跨渊断裂枕木悬索信桥, 信风旗阵)
  // =========================================================================
  function buildIsland1(stage) {
    const pal = PALETTES.daylight;
    const group = new THREE.Group();
    group.name = 'diorama-island-1';

    const cliffParts = [];
    const boxGeo = new THREE.BoxGeometry(1, 1, 1);
    const cylGeo = new THREE.CylinderGeometry(1, 1, 1, 10);
    const coneGeo = new THREE.ConeGeometry(1, 1, 9);
    const rockGeo = new THREE.DodecahedronGeometry(1, 0);

    // 外环三段新月浮空岩阶 (外扩至 r=68..71m 且下移 -2.4m, 彻底远离第 1 岛全部字堡与庭院)
    const arcs = [
      [0.12, 1.15, 68.0],
      [1.75, 2.72, 71.0],
      [3.42, 4.55, 69.5],
    ];
    for (const [a0, a1, baseR] of arcs) {
      const steps = 9;
      for (let i = 0; i < steps; i++) {
        const a = a0 + ((a1 - a0) * i) / (steps - 1);
        const cx = Math.cos(a) * baseR;
        const cz = Math.sin(a) * baseR - 2.0;
        cliffParts.push(
          {
            geo: cylGeo,
            matrix: composeM4(cx, -1.55, cz, 3.8, 1.5, 3.2, 0, -a, 0),
            paint: makePalettePainter(pal, pal.midtone, { yMin: -4, yMax: 1, ground: true }),
          },
          {
            geo: cylGeo,
            matrix: composeM4(cx * 1.04, -4.05, cz * 1.04, 3.4, 3.6, 2.9, 0, -a + 0.2, 0),
            paint: makePalettePainter(pal, pal.stoneMid, { yMin: -7, yMax: -1 }),
          },
          {
            geo: coneGeo,
            matrix: composeM4(cx * 1.05, -8.6, cz * 1.05, 2.9, 5.8, 2.6, Math.PI, a, 0),
            paint: makePalettePainter(pal, pal.shadow, { yMin: -12, yMax: -4, bounce: 0.48 }),
          }
        );
      }
    }

    // 东侧断桥桥头石台与云渊彼岸悬浮信驿孤岛 (x=58.0 -> x=74.0)
    cliffParts.push(
      {
        geo: boxGeo,
        matrix: composeM4(58.0, 0.3, -11.0, 4.2, 2.6, 4.6, 0, -0.34, 0),
        paint: makePalettePainter(pal, pal.stoneTop, { yMin: -2, yMax: 2 }),
      },
      {
        geo: cylGeo,
        matrix: composeM4(74.0, 1.4, -17.4, 4.6, 1.8, 4.4),
        paint: makePalettePainter(pal, pal.midtone, { yMin: -1, yMax: 3, ground: true }),
      },
      {
        geo: coneGeo,
        matrix: composeM4(74.0, -3.7, -17.4, 4.1, 8.6, 3.9, Math.PI, 0.4, 0),
        paint: makePalettePainter(pal, pal.shadow, { yMin: -9, yMax: 1 }),
      },
      // 彼岸信驿石塔与尖顶
      {
        geo: cylGeo,
        matrix: composeM4(74.4, 4.4, -17.8, 1.45, 4.6, 1.45),
        paint: makePalettePainter(pal, pal.stoneTop, { yMin: 1, yMax: 7 }),
      },
      {
        geo: coneGeo,
        matrix: composeM4(74.4, 7.6, -17.8, 2.05, 2.3, 2.05),
        paint: makePalettePainter(pal, 0xc85c42, { yMin: 5, yMax: 9 }),
      }
    );

    // 云渊外围悬浮小碎石岛
    for (const [fx, fy, fz, fs] of [
      [65.5, -3.6, -6.2, 1.5],
      [68.8, -2.0, -22.5, 1.8],
      [-68.0, -2.6, 14.5, 1.7],
      [52.5, -3.4, 46.5, 1.6],
    ]) {
      cliffParts.push({
        geo: rockGeo,
        matrix: composeM4(fx, fy, fz, fs, fs * 1.45, fs),
        paint: makePalettePainter(pal, pal.stoneMid, { yMin: -7, yMax: 2 }),
      });
    }

    const cliffMerged = mergeParts(cliffParts);
    const cliffMesh = enableShadow(new THREE.Mesh(cliffMerged, sharedStoneMat));
    group.add(cliffMesh);
    registerFallbackOutline(group, cliffMerged, 0.14);

    // 悬索桥龙门木架, 断裂主缆与信风旗杆合批
    const rigParts = [];
    const bridgeDir = new THREE.Vector3(72.0 - 58.6, 2.0 - 1.0, -16.6 - -11.2);
    const bridgeYaw = Math.atan2(bridgeDir.z, bridgeDir.x);
    for (const [bx, by, bz] of [
      [58.6, 1.0, -11.2],
      [72.0, 2.0, -16.6],
    ]) {
      for (const side of [-1.35, 1.35]) {
        const ox = -Math.sin(bridgeYaw) * side;
        const oz = Math.cos(bridgeYaw) * side;
        rigParts.push({
          geo: boxGeo,
          matrix: composeM4(bx + ox, by + 1.9, bz + oz, 0.32, 3.8, 0.32, 0, -bridgeYaw, 0),
          paint: makePalettePainter(pal, pal.wood, { yMin: 0, yMax: 6 }),
        });
      }
      rigParts.push({
        geo: boxGeo,
        matrix: composeM4(bx, by + 3.65, bz, 0.34, 0.34, 3.2, 0, -bridgeYaw, 0),
        paint: makePalettePainter(pal, pal.brass, { yMin: 2, yMax: 7 }),
      });
    }

    // 断裂悬索弧线 (两端垂落深渊)
    for (const side of [-1.25, 1.25]) {
      const ox = -Math.sin(bridgeYaw) * side;
      const oz = Math.cos(bridgeYaw) * side;
      const leftCable = new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3([
          new THREE.Vector3(58.6 + ox, 4.4, -11.2 + oz),
          new THREE.Vector3(61.8 + ox, 2.3, -12.5 + oz),
          new THREE.Vector3(64.0 + ox, -0.2, -13.3 + oz),
        ]),
        12,
        0.065,
        5,
        false
      );
      const rightCable = new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3([
          new THREE.Vector3(72.0 + ox, 5.4, -16.6 + oz),
          new THREE.Vector3(68.8 + ox, 3.0, -15.3 + oz),
          new THREE.Vector3(66.8 + ox, 0.1, -14.6 + oz),
        ]),
        12,
        0.065,
        5,
        false
      );
      rigParts.push(
        { geo: leftCable, paint: makePalettePainter(pal, pal.wood) },
        { geo: rightCable, paint: makePalettePainter(pal, pal.wood) }
      );
      leftCable.dispose();
      rightCable.dispose();
    }

    // 信风旗阵 8 根高耸旗杆 (分布在远崖边远眺点)
    const flagPoles = [
      [-64.5, -0.8, 18.5],
      [-61.8, -0.9, 24.2],
      [61.5, -0.9, 18.8],
      [64.2, -0.8, 12.6],
      [57.4, 1.4, -8.4],
      [59.8, 1.4, -14.2],
      [-6.5, -0.9, -68.5],
      [7.2, -0.9, -68.2],
    ];
    for (const [fx, fy, fz] of flagPoles) {
      rigParts.push(
        {
          geo: cylGeo,
          matrix: composeM4(fx, fy + 2.4, fz, 0.09, 4.8, 0.09),
          paint: makePalettePainter(pal, pal.wood, { yMin: 0, yMax: 7 }),
        },
        {
          geo: rockGeo,
          matrix: composeM4(fx, fy + 4.9, fz, 0.16, 0.16, 0.16),
          paint: makePalettePainter(pal, pal.brass, { yMin: 3, yMax: 7 }),
        }
      );
    }
    const rigMesh = enableShadow(new THREE.Mesh(mergeParts(rigParts), sharedStoneMat));
    group.add(rigMesh);

    // 悬索桥断裂枕木 InstancedMesh (中间缺口留空, 断口两侧枕木随风摇摆)
    const sleeperGeo = trackGeo(new THREE.BoxGeometry(0.62, 0.16, 2.55));
    const sleeperMat = makeToon({ color: 0xc99f72 });
    const sleeperSlots = [0.06, 0.13, 0.2, 0.27, 0.34, 0.66, 0.73, 0.8, 0.87, 0.94];
    const sleepers = enableShadow(
      new THREE.InstancedMesh(sleeperGeo, sleeperMat, sleeperSlots.length)
    );
    sleepers.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    group.add(sleepers);

    // 迎风信风旗阵 InstancedMesh
    const bannerGeo = trackGeo(new THREE.ConeGeometry(0.36, 1.65, 4));
    bannerGeo.rotateZ(-Math.PI / 2);
    bannerGeo.translate(0.82, 0, 0);
    const bannerMat = makeToon({ color: 0xffffff });
    const banners = enableShadow(new THREE.InstancedMesh(bannerGeo, bannerMat, flagPoles.length));
    banners.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const bannerPalette = [0xfff3d6, 0xe8c77a, 0xd98a6a, 0x8cc56a];
    flagPoles.forEach((_, i) => {
      banners.setColorAt(i, tmpCol.setHex(bannerPalette[i % bannerPalette.length]));
    });
    if (banners.instanceColor) banners.instanceColor.needsUpdate = true;
    group.add(banners);

    // 断桥深渊飞舞信笺 InstancedMesh
    const letterGeo = trackGeo(new THREE.PlaneGeometry(0.56, 0.38));
    const letterMat = trackMat(
      new THREE.MeshBasicMaterial({ color: 0xfff3d6, side: THREE.DoubleSide })
    );
    const letters = new THREE.InstancedMesh(letterGeo, letterMat, 14);
    letters.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    group.add(letters);

    // 蓬松球面法线叶簇
    const foliage = populateFluffyFoliage(pal, [
      [72.8, 2.3, -15.6, 1.35, 0.3, 1],
      [75.6, 2.3, -19.0, 1.15, 1.4, 0],
      [-65.8, -0.8, 17.2, 1.5, 2.1, 1],
      [63.2, -0.8, 16.2, 1.45, 0.8, 2],
      [56.8, 1.0, -7.2, 1.2, 1.9, 0],
      [-4.2, -0.9, -69.4, 1.4, 2.7, 1],
    ]);
    group.add(foliage);

    group.add(
      createFloatingLabel(
        '断桥信风悬索',
        'Broken Mail Bridge',
        new THREE.Vector3(65.3, 6.0, -13.8),
        0xe8c77a
      )
    );

    boxGeo.dispose();
    cylGeo.dispose();
    coneGeo.dispose();
    rockGeo.dispose();

    function update(dt, time) {
      sleeperSlots.forEach((u, i) => {
        const x = 58.6 + (72.0 - 58.6) * u;
        const z = -11.2 + (-16.6 - -11.2) * u;
        const sag = -1.35 * Math.sin(Math.PI * u);
        const edgeFactor = u > 0.25 && u < 0.75 ? 1 : 0.22;
        const sway = Math.sin(time * 2.4 + i * 0.9) * 0.14 * edgeFactor;
        const y = 1.15 + u * 1.0 + sag + sway * 0.35;
        sleepers.setMatrixAt(i, composeM4(x, y, z, 1, 1, 1, sway, -bridgeYaw, sway * 0.5));
      });
      sleepers.instanceMatrix.needsUpdate = true;

      flagPoles.forEach(([fx, fy, fz], i) => {
        const flutter = Math.sin(time * 3.8 + i * 1.1) * 0.22;
        banners.setMatrixAt(
          i,
          composeM4(fx, fy + 4.45, fz, 1, 1, 1, flutter * 0.4, 0.35 + flutter, flutter * 0.3)
        );
      });
      banners.instanceMatrix.needsUpdate = true;

      for (let i = 0; i < 14; i++) {
        const cyc = ((time * 0.28 + i * 0.073) % 1 + 1) % 1;
        const a = cyc * TAU + i;
        const lx = 65.3 + Math.cos(a) * (1.8 + cyc * 2.6);
        const ly = -1.6 + cyc * 7.4;
        const lz = -13.9 + Math.sin(a * 1.3) * 2.1;
        const sc = Math.sin(Math.PI * cyc) * 1.05;
        letters.setMatrixAt(i, composeM4(lx, ly, lz, sc, sc, sc, a, a * 0.7, cyc * 3));
      }
      letters.instanceMatrix.needsUpdate = true;
    }

    return { group, stage, update };
  }

  // =========================================================================
  // 2. island-2: 双月天平礼仪港 (赭石潮汐礁盘, 黄铜星象双盘巨型天平拱门, 暖灯回廊)
  // =========================================================================
  function buildIsland2(stage) {
    const pal = PALETTES.twilight;
    const group = new THREE.Group();
    group.name = 'diorama-island-2';

    const baseParts = buildFloatingIslandParts(pal, {
      radius: 20.2,
      deckY: 0.28,
      depth: 11.6,
      seed: 202,
      topColor: pal.stoneTop,
      cliffColor: pal.midtone,
      underColor: pal.shadow,
      pierPos: [3.4, 10.4],
    });

    const boxGeo = new THREE.BoxGeometry(1, 1, 1);
    const cylGeo = new THREE.CylinderGeometry(1, 1, 1, 14);
    const torusGeo = new THREE.TorusGeometry(1, 0.09, 8, 28);
    const sphereGeo = new THREE.SphereGeometry(1, 14, 10);

    // 阶梯高台与西侧暖灯拱门回廊 (7 座赭石新月拱门)
    baseParts.push({
      geo: cylGeo,
      matrix: composeM4(-2.8, 0.75, -5.8, 8.8, 0.95, 6.2),
      paint: makePalettePainter(pal, pal.stoneTop, { yMin: 0, yMax: 4 }),
    });

    const lanternSpots = [];
    for (let i = 0; i < 6; i++) {
      const a = Math.PI * 0.74 + i * 0.28;
      const rx = -2.0 + Math.cos(a) * 14.2;
      const rz = -1.8 + Math.sin(a) * 13.0;
      baseParts.push(
        {
          geo: cylGeo,
          matrix: composeM4(rx, 2.35, rz, 0.42, 4.1, 0.42),
          paint: makePalettePainter(pal, pal.stoneTop, { yMin: 0, yMax: 6 }),
        },
        {
          geo: boxGeo,
          matrix: composeM4(rx, 4.48, rz, 1.85, 0.36, 0.72, 0, -a + Math.PI / 2, 0),
          paint: makePalettePainter(pal, pal.midtone, { yMin: 3, yMax: 6 }),
        }
      );
      lanternSpots.push([rx, 3.85, rz]);
    }

    // 巨型天平拱门双主柱与顶部双月星象环 (-2.8, y, -5.8)
    for (const side of [-1, 1]) {
      const px = -2.8 + side * 4.4;
      baseParts.push(
        {
          geo: cylGeo,
          matrix: composeM4(px, 6.4, -5.8, 0.92, 10.6, 0.92),
          paint: makePalettePainter(pal, pal.stoneTop, { yMin: 0, yMax: 14 }),
        },
        {
          geo: boxGeo,
          matrix: composeM4(px, 1.65, -5.8, 2.3, 1.2, 2.3),
          paint: makePalettePainter(pal, pal.midtone, { yMin: 0, yMax: 4 }),
        },
        {
          geo: torusGeo,
          matrix: composeM4(px, 12.1, -5.8, 0.95, 0.95, 0.95, 0, 0, side * 0.4),
          paint: makePalettePainter(pal, pal.brass, { yMin: 10, yMax: 15 }),
        }
      );
    }
    // 拱门顶梁与双月星环
    baseParts.push(
      {
        geo: boxGeo,
        matrix: composeM4(-2.8, 11.75, -5.8, 10.6, 0.72, 1.15),
        paint: makePalettePainter(pal, pal.brass, { yMin: 10, yMax: 15 }),
      },
      {
        geo: torusGeo,
        matrix: composeM4(-2.8, 13.6, -5.8, 2.15, 2.15, 1.4),
        paint: makePalettePainter(pal, pal.brass, { yMin: 11, yMax: 16 }),
      },
      {
        geo: torusGeo,
        matrix: composeM4(-2.35, 13.6, -5.75, 1.45, 1.45, 1.1),
        paint: makePalettePainter(pal, pal.highlight, { yMin: 11, yMax: 16 }),
      }
    );

    const islandGeo = mergeParts(baseParts);
    const islandMesh = enableShadow(new THREE.Mesh(islandGeo, sharedStoneMat));
    group.add(islandMesh);
    registerFallbackOutline(group, islandGeo, 0.14);

    // 回廊暖灯发光球合批
    const glowParts = lanternSpots.map(([lx, ly, lz]) => ({
      geo: sphereGeo,
      matrix: composeM4(lx, ly, lz, 0.28, 0.34, 0.28),
      paint: 0xffd19a,
    }));
    glowParts.push({
      geo: sphereGeo,
      matrix: composeM4(-2.8, 11.75, -5.1, 0.44, 0.44, 0.3),
      paint: 0xffe4ad,
    });
    const lanternMesh = new THREE.Mesh(
      mergeParts(glowParts),
      trackMat(new THREE.MeshBasicMaterial({ vertexColors: true }))
    );
    group.add(lanternMesh);

    // 可动巨型天平横梁枢轴 (-2.8, 11.4, -5.8): 动态旋转件采用均匀基底顶点色, 受光完全交由实时 Toon 光源
    const beamPivot = new THREE.Group();
    beamPivot.position.set(-2.8, 11.4, -5.8);
    group.add(beamPivot);

    const beamParts = [
      {
        geo: boxGeo,
        matrix: composeM4(0, 0, 0, 12.2, 0.38, 0.46),
        paint: pal.brass,
      },
      {
        geo: torusGeo,
        matrix: composeM4(0, 0, 0, 0.88, 0.88, 0.88),
        paint: pal.highlight,
      },
      {
        geo: sphereGeo,
        matrix: composeM4(-5.7, 0, 0, 0.34, 0.34, 0.34),
        paint: pal.brass,
      },
      {
        geo: sphereGeo,
        matrix: composeM4(5.7, 0, 0, 0.34, 0.34, 0.34),
        paint: pal.brass,
      },
    ];
    const beamMesh = enableShadow(new THREE.Mesh(mergeParts(beamParts), sharedBrassMat));
    beamPivot.add(beamMesh);

    // 左盘: 迎合蜜糖金钟 (sft_demo)
    const honeyPivot = new THREE.Group();
    honeyPivot.position.set(-5.6, 0, 0);
    beamPivot.add(honeyPivot);

    const bellParts = [
      ...[-0.95, 0.95].map(ox => ({
        geo: cylGeo,
        matrix: composeM4(ox, -1.75, 0, 0.045, 3.5, 0.045, 0, 0, ox * -0.26),
        paint: pal.brass,
      })),
      {
        geo: cylGeo,
        matrix: composeM4(0, -1.75, 0.95, 0.045, 3.5, 0.045, 0.26, 0, 0),
        paint: pal.brass,
      },
      {
        geo: cylGeo,
        matrix: composeM4(0, -3.55, 0, 2.05, 0.24, 2.05),
        paint: pal.brass,
      },
      // 蜜糖金钟主体
      {
        geo: cylGeo,
        matrix: composeM4(0, -2.55, 0, 0.72, 1.55, 1.24),
        paint: 0xffc65c,
      },
      {
        geo: sphereGeo,
        matrix: composeM4(0, -1.75, 0, 0.72, 0.56, 0.72),
        paint: 0xffe49c,
      },
    ];
    const honeyMat = trackMat(sharedBrassMat.clone());
    const honeyBellMesh = enableShadow(new THREE.Mesh(mergeParts(bellParts), honeyMat));
    honeyPivot.add(honeyBellMesh);

    // 右盘: 求真青石铁砧 (dpo_truth)
    const truthPivot = new THREE.Group();
    truthPivot.position.set(5.6, 0, 0);
    beamPivot.add(truthPivot);

    const anvilParts = [
      ...[-0.95, 0.95].map(ox => ({
        geo: cylGeo,
        matrix: composeM4(ox, -1.75, 0, 0.045, 3.5, 0.045, 0, 0, ox * -0.26),
        paint: pal.brass,
      })),
      {
        geo: cylGeo,
        matrix: composeM4(0, -1.75, 0.95, 0.045, 3.5, 0.045, 0.26, 0, 0),
        paint: pal.brass,
      },
      {
        geo: cylGeo,
        matrix: composeM4(0, -3.55, 0, 2.05, 0.24, 2.05),
        paint: pal.brass,
      },
      // 求真青石铁砧
      {
        geo: boxGeo,
        matrix: composeM4(0, -3.1, 0, 1.55, 0.58, 0.95),
        paint: 0x4e7e86,
      },
      {
        geo: boxGeo,
        matrix: composeM4(0.14, -2.52, 0, 2.15, 0.62, 1.05),
        paint: 0x72b0b5,
      },
    ];
    const truthAnvilMesh = enableShadow(new THREE.Mesh(mergeParts(anvilParts), sharedStoneMat));
    const truthGemMat = trackMat(
      new THREE.MeshBasicMaterial({ color: 0x8ef5e2 })
    );
    const truthGem = new THREE.Mesh(
      trackGeo(new THREE.OctahedronGeometry(0.42, 0)),
      truthGemMat
    );
    truthGem.position.set(0, -1.85, 0);
    truthPivot.add(truthAnvilMesh, truthGem);

    // 迎合警报紫色迷雾粒子 InstancedMesh
    const mistGeo = trackGeo(new THREE.IcosahedronGeometry(0.48, 1));
    const mistMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xb968ff,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      })
    );
    const mistMesh = new THREE.InstancedMesh(mistGeo, mistMat, 14);
    mistMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mistMesh.visible = false;
    honeyPivot.add(mistMesh);

    const foliage = populateFluffyFoliage(pal, [
      [-11.8, 0.55, 3.8, 1.35, 0.4, 2],
      [-13.4, 0.55, -2.6, 1.15, 1.6, 0],
      [9.4, 0.45, -4.4, 1.3, 2.2, 1],
      [11.2, 0.45, 1.8, 1.1, 0.9, 2],
    ]);
    group.add(foliage);

    const lblSft = createFloatingLabel(
      '示范礼仪盘',
      'SFT Demo Pan',
      stage.dropTargets[0].worldPos,
      0xffd19a
    );
    const lblDpo = createFloatingLabel(
      '偏好校准枢',
      'DPO Truth Pivot',
      stage.dropTargets[1].worldPos,
      0x8ef5e2
    );
    group.add(lblSft, lblDpo);

    boxGeo.dispose();
    cylGeo.dispose();
    torusGeo.dispose();
    sphereGeo.dispose();

    let curTilt = 0;
    let warnAmount = 0;

    function syncBalanceTargets() {
      beamPivot.updateWorldMatrix(true, true);
      stage.dropTargets[0].worldPos.set(-5.6, -3.4, 0).applyMatrix4(beamPivot.matrixWorld);
      stage.dropTargets[1].worldPos.set(5.6, -3.4, 0).applyMatrix4(beamPivot.matrixWorld);
      lblSft.position.copy(stage.dropTargets[0].worldPos).y += 2.3;
      lblSft.position.x = Math.min(-11.4, lblSft.position.x - 3.6);
      lblDpo.position.copy(stage.dropTargets[1].worldPos);
      lblDpo.position.x = Math.max(8.2, lblDpo.position.x + 2.8);
      lblDpo.position.y += 2.3;
    }
    syncBalanceTargets();

    function update(dt, time, telemetry = {}) {
      const rawAngle = Number.isFinite(telemetry.compassAngle) ? telemetry.compassAngle : 0;
      const warn = telemetry.sycophancyWarn === true;
      const targetTilt = clamp(rawAngle * 0.42 + (warn ? 0.26 : 0), -0.44, 0.44);
      curTilt += (targetTilt - curTilt) * Math.min(1, dt * 4.8);
      warnAmount += ((warn ? 1 : 0) - warnAmount) * Math.min(1, dt * 5.2);

      const idleBreath = Math.sin(time * 1.15) * 0.022;
      beamPivot.rotation.z = curTilt + idleBreath;

      const bellShake = warnAmount * Math.sin(time * 24.0) * 0.24;
      honeyPivot.rotation.z = -beamPivot.rotation.z + bellShake;
      truthPivot.rotation.z = -beamPivot.rotation.z;
      truthGem.rotation.y = time * 1.4;

      honeyMat.emissive.setHex(warnAmount > 0.25 ? 0x7c22a8 : 0x6e4510);
      honeyMat.emissiveIntensity = 0.22 + warnAmount * (0.48 + 0.3 * Math.sin(time * 12));

      // 同步父链世界矩阵后再计算落点世界坐标与紫色迷雾
      syncBalanceTargets();

      mistMesh.visible = warnAmount > 0.02;
      if (mistMesh.visible) {
        mistMat.opacity = 0.58 * warnAmount;
        for (let i = 0; i < 14; i++) {
          const p = ((time * 0.62 + i * 0.071) % 1 + 1) % 1;
          const a = i * 2.1 + time * 1.5;
          const r = 0.45 + p * 1.9;
          const mx = Math.cos(a) * r;
          const my = -2.8 + p * 4.2;
          const mz = Math.sin(a) * r;
          const sc = Math.sin(Math.PI * p) * (0.55 + p * 0.85) * warnAmount;
          mistMesh.setMatrixAt(i, composeM4(mx, my, mz, sc, sc, sc, a, a, 0));
        }
        mistMesh.instanceMatrix.needsUpdate = true;
      }
    }

    return { group, stage, update };
  }

  // =========================================================================
  // 3. island-3: 云海水晶潮汐书库 (翡翠琉璃环礁, 螺旋折光水晶灯塔, 8 座浮空石碑书卷)
  // =========================================================================
  function buildIsland3(stage) {
    const pal = PALETTES.starlight;
    const group = new THREE.Group();
    group.name = 'diorama-island-3';

    const baseParts = buildFloatingIslandParts(pal, {
      radius: 20.8,
      deckY: 0.28,
      depth: 11.8,
      seed: 303,
      topColor: pal.stoneTop,
      cliffColor: pal.midtone,
      underColor: pal.shadow,
      pierPos: [3.5, 10.6],
      pierRadius: 3.7,
    });

    const cylGeo = new THREE.CylinderGeometry(1, 1, 1, 14);
    const boxGeo = new THREE.BoxGeometry(1, 1, 1);
    const octGeo = new THREE.OctahedronGeometry(1, 0);
    const torusGeo = new THREE.TorusGeometry(1, 0.08, 8, 28);

    // 翡翠环礁外堤石阶与中央螺旋水晶灯塔基座 (-2.4, y, -6.2)
    for (let i = 0; i < 10; i++) {
      const a = Math.PI * 0.58 + (i / 9) * Math.PI * 1.48;
      const rx = -1.2 + Math.cos(a) * 15.6;
      const rz = -1.6 + Math.sin(a) * 14.2;
      baseParts.push({
        geo: boxGeo,
        matrix: composeM4(rx, 0.85 + (i % 3) * 0.25, rz, 3.2, 1.15, 2.2, 0, -a, 0),
        paint: makePalettePainter(pal, pal.bounce, { yMin: -1, yMax: 3, rim: 0.35 }),
      });
    }

    const lx = -2.4;
    const lz = -6.4;
    baseParts.push(
      {
        geo: cylGeo,
        matrix: composeM4(lx, 1.6, lz, 2.6, 2.6, 2.6),
        paint: makePalettePainter(pal, pal.stoneTop, { yMin: 0, yMax: 5 }),
      },
      {
        geo: cylGeo,
        matrix: composeM4(lx, 5.8, lz, 1.45, 6.2, 1.75),
        paint: makePalettePainter(pal, pal.midtone, { yMin: 2, yMax: 12, rim: 0.4 }),
      },
      {
        geo: torusGeo,
        matrix: composeM4(lx, 9.2, lz, 1.68, 1.68, 1.68, Math.PI / 2, 0, 0),
        paint: makePalettePainter(pal, pal.brass, { yMin: 8, yMax: 12 }),
      }
    );
    // 螺旋黄铜外肋
    const helixPts = Array.from({ length: 28 }, (_, i) => {
      const u = i / 27;
      const a = u * TAU * 2.2;
      const r = 1.82 - u * 0.34;
      return new THREE.Vector3(lx + Math.cos(a) * r, 2.6 + u * 6.6, lz + Math.sin(a) * r);
    });
    const helixGeo = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(helixPts),
      36,
      0.09,
      6,
      false
    );
    baseParts.push({
      geo: helixGeo,
      paint: makePalettePainter(pal, pal.brass, { yMin: 2, yMax: 11 }),
    });
    helixGeo.dispose();

    const baseGeo = mergeParts(baseParts);
    group.add(enableShadow(new THREE.Mesh(baseGeo, sharedStoneMat)));
    registerFallbackOutline(group, baseGeo, 0.14);

    // 灯塔顶部折光水晶核
    const lensMat = glazed({
      color: 0x8ef5e6,
      emissive: 0x3ec8c0,
      emissiveIntensity: 0.72,
    });
    const lighthouseLens = enableShadow(new THREE.Mesh(trackGeo(octGeo.clone()), lensMat));
    lighthouseLens.position.set(lx, 11.4, lz);
    lighthouseLens.scale.set(1.28, 2.15, 1.28);
    group.add(lighthouseLens);

    // 环礁内盆发光潮水盘 (严格对齐内盆半径 10.2/9.6, 涨潮仅淹没内盆中段第 3-5 座书碑, 绝不漫上栈桥与飞船)
    const tideGeo = trackGeo(new THREE.CylinderGeometry(10.2, 9.6, 0.55, 32));
    const tideMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x2f8e98,
        emissive: new THREE.Color(0x1f6e7a),
        emissiveIntensity: 0.52,
        transparent: true,
        opacity: 0.74,
        roughness: 0.24,
        metalness: 0.06,
      })
    );
    const tidalSea = new THREE.Mesh(tideGeo, tideMat);
    tidalSea.position.set(-1.2, 0.42, -2.4);
    tidalSea.receiveShadow = true;
    group.add(tidalSea);

    // 8 座浮空发光石碑书卷 (索引 2, 3, 4 即第 3-5 座处于潮道中段较低水位)
    const steleProtoParts = [
      {
        geo: boxGeo,
        matrix: composeM4(0, 0, 0, 1.26, 2.35, 0.34),
        paint: makePalettePainter(pal, pal.stoneTop, { yMin: -1.5, yMax: 1.5, rim: 0.4 }),
      },
      {
        geo: boxGeo,
        matrix: composeM4(0, 0.08, 0.19, 0.86, 1.66, 0.08),
        paint: 0xffe4a8,
      },
      {
        geo: octGeo,
        matrix: composeM4(0, 1.46, 0, 0.24, 0.36, 0.24),
        paint: 0x92f4e8,
      },
    ];
    const steleGeo = mergeParts(steleProtoParts);

    const steleCoords = [
      [-11.2, 3.35, 2.4, 0.48],
      [-8.6, 3.45, -0.8, 0.32], // idx 1: 机型铭牌区 (version_tag)
      [-6.6, 1.75, -5.4, 0.15], // idx 2: 第 3 座 (内盆中间遗忘区)
      [-2.0, 1.68, -9.6, 0.0], // idx 3: 第 4 座 (内盆中间遗忘区)
      [2.6, 1.75, -8.6, -0.22], // idx 4: 第 5 座 (内盆中间遗忘区)
      [6.4, 3.25, -5.2, -0.42],
      [4.8, 3.45, -1.2, -0.35], // idx 6: 问题焦点区 (query_focus)
      [8.6, 3.3, 2.2, -0.56],
    ];

    const steles = steleCoords.map(([sx, sy, sz, yaw], idx) => {
      const isMiddle = idx >= 2 && idx <= 4;
      const isFrontTarget = idx === 1 || idx === 6;
      const mat = trackMat(
        new THREE.MeshToonMaterial({
          vertexColors: true,
          gradientMap: celGrad,
          emissive: new THREE.Color(isFrontTarget ? 0x3b8c88 : 0x1d4058),
          emissiveIntensity: isFrontTarget ? 0.35 : 0.18,
        })
      );
      const m = enableShadow(new THREE.Mesh(steleGeo, mat));
      m.position.set(sx, sy, sz);
      m.rotation.y = yaw;
      group.add(m);
      return { mesh: m, mat, baseX: sx, baseY: sy, baseZ: sz, isMiddle, isFrontTarget, idx };
    });

    // 两道柔和青金溯源光束 (ragActive 时从水晶灯塔顶核射向 idx 1 与 idx 6)
    const beamUnitGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.34, 1, 10, 1, true));
    const beamMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x8ef5dc,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      })
    );
    const ragBeams = [1, 6].map(() => {
      const b = new THREE.Mesh(beamUnitGeo, beamMat);
      b.visible = false;
      group.add(b);
      return b;
    });

    const foliage = populateFluffyFoliage(pal, [
      [-13.8, 1.15, -3.5, 1.25, 0.5, 2],
      [9.8, 1.1, -6.5, 1.2, 1.8, 1],
      [-7.2, 1.1, -13.2, 1.35, 2.4, 2],
    ]);
    group.add(foliage);

    const lblVer = createFloatingLabel(
      '机型铭牌区',
      'Model Version Plaque',
      stage.dropTargets[0].worldPos,
      0xffc46b
    );
    const lblQuery = createFloatingLabel(
      '问题焦点区',
      'Query Focus Stele',
      stage.dropTargets[1].worldPos,
      0x8ef5dc
    );
    group.add(lblVer, lblQuery);

    cylGeo.dispose();
    boxGeo.dispose();
    octGeo.dispose();
    torusGeo.dispose();

    let tideCur = 0.42;
    let ragBlend = 0;
    const beamOrigin = new THREE.Vector3(lx, 11.4, lz);
    const beamTarget = new THREE.Vector3();
    const beamDir = new THREE.Vector3();
    const upAxis = new THREE.Vector3(0, 1, 0);

    function update(dt, time, telemetry = {}) {
      const kvFill = Number.isFinite(telemetry.kvFill) ? clamp(telemetry.kvFill, 0, 1) : 0.35;
      const flooded = kvFill > 0.82;
      const ragActive = telemetry.ragActive === true;

      const targetTide = flooded ? 2.98 : 0.38 + kvFill * 0.65;
      tideCur += (targetTide - tideCur) * Math.min(1, dt * 4.2);
      ragBlend += ((ragActive ? 1 : 0) - ragBlend) * Math.min(1, dt * 6.0);

      tidalSea.position.y = tideCur + Math.sin(time * 1.9) * 0.05;
      tideMat.emissiveIntensity = flooded ? 0.86 + 0.16 * Math.sin(time * 4.5) : 0.46;
      tideMat.opacity = flooded ? 0.86 : 0.7;

      lighthouseLens.rotation.y = time * (0.9 + ragBlend * 1.8);
      lensMat.emissiveIntensity = 0.65 + ragBlend * 0.85;

      steles.forEach(s => {
        const bob = Math.sin(time * 1.7 + s.idx * 0.85) * 0.14;
        const sink = s.isMiddle && flooded ? -0.58 : 0;
        const lift = s.isFrontTarget ? ragBlend * 0.38 : 0;
        s.mesh.position.y = s.baseY + bob + sink + lift;
        if (s.isMiddle) {
          const drown = smoothstep(1.5, 2.75, tideCur);
          s.mat.emissive.setHex(drown > 0.45 ? 0x102238 : 0x265470);
          s.mat.emissiveIntensity = (1 - drown * 0.78) * 0.25;
        } else if (s.isFrontTarget) {
          s.mat.emissive.setHex(ragBlend > 0.2 ? 0x62e8d4 : 0x3b8c88);
          s.mat.emissiveIntensity = 0.3 + ragBlend * 0.75;
        }
      });

      stage.dropTargets[0].worldPos.set(steles[1].baseX, steles[1].mesh.position.y + 1.5, steles[1].baseZ);
      stage.dropTargets[1].worldPos.set(steles[6].baseX, steles[6].mesh.position.y + 1.5, steles[6].baseZ);
      lblVer.position.copy(stage.dropTargets[0].worldPos).y += 0.75;
      lblQuery.position.copy(stage.dropTargets[1].worldPos);
      lblQuery.position.x = Math.max(7.4, lblQuery.position.x);
      lblQuery.position.y += 0.75;

      const targetIndices = [1, 6];
      ragBeams.forEach((beam, bIdx) => {
        beam.visible = ragBlend > 0.02;
        if (!beam.visible) return;
        const st = steles[targetIndices[bIdx]];
        beamTarget.set(st.mesh.position.x, st.mesh.position.y + 0.4, st.mesh.position.z);
        beamDir.subVectors(beamTarget, beamOrigin);
        const dist = Math.max(0.01, beamDir.length());
        beam.position.copy(beamOrigin).addScaledVector(beamDir, 0.5);
        beam.scale.set(1, dist, 1);
        beamDir.divideScalar(dist);
        beam.quaternion.setFromUnitVectors(upAxis, beamDir);
      });
      beamMat.opacity = ragBlend * (0.38 + 0.1 * Math.sin(time * 5.2));
    }

    return { group, stage, update };
  }

  // =========================================================================
  // 4. island-4: 星盘发条悬崖 (黑曜石断崖, 三环天文黄铜齿轮星盘, 长摆锤, 流光沙漏瀑布, 山顶洪钟)
  // =========================================================================
  function buildIsland4(stage) {
    const pal = PALETTES.starlight;
    const group = new THREE.Group();
    group.name = 'diorama-island-4';

    const baseParts = buildFloatingIslandParts(pal, {
      radius: 20.6,
      deckY: 0.28,
      depth: 12.2,
      seed: 404,
      topColor: pal.midtone,
      cliffColor: 0x2a385c,
      underColor: pal.shadow,
      pierPos: [3.5, 10.5],
    });

    const octGeo = new THREE.CylinderGeometry(1, 1, 1, 8);
    const octTaperGeo = new THREE.CylinderGeometry(0.76, 1, 1, 8);
    const octSpireGeo = new THREE.ConeGeometry(1, 1, 8);
    const cylGeo = new THREE.CylinderGeometry(1, 1, 1, 14);
    const coneGeo = new THREE.ConeGeometry(1, 1, 10);
    const archRingGeo = new THREE.TorusGeometry(4.85, 0.22, 8, 8);

    // 八角收分黑曜石与黄铜尖拱钟塔 (-3.0, y=0..21.0, -8.0) + 两侧尖顶飞扶壁 + 八角沙漏台 (零正方盒堆叠)
    baseParts.push(
      // 第一阶: 八角斜面黑曜石勒脚基座与黄铜压边
      {
        geo: octTaperGeo,
        matrix: composeM4(-3.0, 1.85, -8.0, 5.5, 3.5, 4.35, 0, Math.PI / 8, 0),
        paint: makePalettePainter(pal, 0x222e4e, { yMin: 0, yMax: 15, rim: 0.36 }),
      },
      {
        geo: octGeo,
        matrix: composeM4(-3.0, 3.66, -8.0, 4.36, 0.26, 3.45, 0, Math.PI / 8, 0),
        paint: makePalettePainter(pal, pal.brass, { yMin: 2, yMax: 12 }),
      },
      // 第二阶: 八角收分星盘钟身主塔与正面八角黄铜星盘外圈框
      {
        geo: octTaperGeo,
        matrix: composeM4(-3.0, 6.72, -8.0, 4.25, 5.9, 3.38, 0, Math.PI / 8, 0),
        paint: makePalettePainter(pal, 0x28365a, { yMin: 2, yMax: 16, rim: 0.38 }),
      },
      {
        geo: archRingGeo,
        matrix: composeM4(-3.0, 8.2, -6.28, 1, 1, 1, 0, 0, Math.PI / 8),
        paint: makePalettePainter(pal, pal.brass, { yMin: 4, yMax: 13 }),
      },
      {
        geo: octGeo,
        matrix: composeM4(-3.0, 9.76, -8.0, 3.42, 0.26, 2.78, 0, Math.PI / 8, 0),
        paint: makePalettePainter(pal, pal.brass, { yMin: 8, yMax: 16 }),
      },
      // 第三阶: 上层收分黑曜石塔颈与八角挑檐钟亭石座
      {
        geo: octTaperGeo,
        matrix: composeM4(-3.0, 11.65, -8.0, 3.28, 3.6, 2.72, 0, Math.PI / 8, 0),
        paint: makePalettePainter(pal, 0x2e3f66, { yMin: 8, yMax: 17, rim: 0.4 }),
      },
      {
        geo: octGeo,
        matrix: composeM4(-3.0, 13.56, -8.0, 3.18, 0.42, 2.95, 0, Math.PI / 8, 0),
        paint: makePalettePainter(pal, pal.stoneTop, { yMin: 12, yMax: 17 }),
      },
      {
        geo: octGeo,
        matrix: composeM4(-3.0, 13.84, -8.0, 3.34, 0.18, 3.1, 0, Math.PI / 8, 0),
        paint: makePalettePainter(pal, pal.brass, { yMin: 13, yMax: 17 }),
      },
      // 西翼八角收分哥特副塔尖针与斜撑飞扶壁 (-7.5, y=0..12.4, -7.8)
      {
        geo: octTaperGeo,
        matrix: composeM4(-7.5, 2.75, -7.8, 2.25, 5.3, 2.15, 0, Math.PI / 8, 0),
        paint: makePalettePainter(pal, pal.shadow, { yMin: 0, yMax: 12, rim: 0.34 }),
      },
      {
        geo: octTaperGeo,
        matrix: composeM4(-7.5, 7.35, -7.8, 1.58, 4.1, 1.52, 0, Math.PI / 8, 0),
        paint: makePalettePainter(pal, 0x273558, { yMin: 3, yMax: 12, rim: 0.38 }),
      },
      {
        geo: octGeo,
        matrix: composeM4(-7.5, 9.48, -7.8, 1.32, 0.22, 1.28, 0, Math.PI / 8, 0),
        paint: makePalettePainter(pal, pal.brass, { yMin: 8, yMax: 12 }),
      },
      {
        geo: octSpireGeo,
        matrix: composeM4(-7.5, 10.9, -7.8, 1.38, 2.65, 1.32, 0, Math.PI / 8, 0),
        paint: makePalettePainter(pal, pal.brass, { yMin: 9, yMax: 13 }),
      },
      {
        geo: octGeo,
        matrix: composeM4(-5.45, 9.15, -7.9, 0.24, 3.1, 0.32, 0, 0, -0.92),
        paint: makePalettePainter(pal, pal.brass, { yMin: 7, yMax: 12 }),
      },
      // 东翼八角收分沙漏承托石塔 (3.4, y=0..7.8, -5.8) 与飞扶壁连拱
      {
        geo: octTaperGeo,
        matrix: composeM4(3.4, 2.15, -5.8, 2.42, 4.1, 2.32, 0, Math.PI / 8, 0),
        paint: makePalettePainter(pal, 0x263558, { yMin: 0, yMax: 10, rim: 0.35 }),
      },
      {
        geo: octTaperGeo,
        matrix: composeM4(3.4, 5.85, -5.8, 1.76, 3.4, 1.72, 0, Math.PI / 8, 0),
        paint: makePalettePainter(pal, 0x2f4369, { yMin: 3, yMax: 10, rim: 0.38 }),
      },
      {
        geo: octGeo,
        matrix: composeM4(3.4, 7.66, -5.8, 1.92, 0.32, 1.88, 0, Math.PI / 8, 0),
        paint: makePalettePainter(pal, pal.brass, { yMin: 6, yMax: 10 }),
      },
      {
        geo: octGeo,
        matrix: composeM4(0.45, 6.85, -6.9, 0.22, 3.8, 0.3, 0, 0.36, 0.96),
        paint: makePalettePainter(pal, pal.brass, { yMin: 5, yMax: 10 }),
      }
    );

    // 八根镂空黄铜拱柱支撑的尖拱钟亭 (y=13.9..17.0)
    const belfryRx = 2.52;
    const belfryRz = 2.32;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + Math.PI / 8;
      const cx = -3.0 + Math.cos(a) * belfryRx;
      const cz = -8.0 + Math.sin(a) * belfryRz;
      baseParts.push(
        {
          geo: cylGeo,
          matrix: composeM4(cx, 15.38, cz, 0.17, 2.92, 0.17),
          paint: makePalettePainter(pal, pal.brass, { yMin: 13, yMax: 18 }),
        },
        {
          geo: octGeo,
          matrix: composeM4(cx, 14.02, cz, 0.27, 0.22, 0.27, 0, a, 0),
          paint: makePalettePainter(pal, pal.stoneTop, { yMin: 13, yMax: 16 }),
        },
        {
          geo: octGeo,
          matrix: composeM4(cx, 16.78, cz, 0.26, 0.2, 0.26, 0, a, 0),
          paint: makePalettePainter(pal, pal.highlight, { yMin: 15, yMax: 18 }),
        }
      );
      // 相邻双柱之间的哥特尖拱斜肋
      const nextA = ((i + 1) / 8) * TAU + Math.PI / 8;
      const nx = -3.0 + Math.cos(nextA) * belfryRx;
      const nz = -8.0 + Math.sin(nextA) * belfryRz;
      const mx = (cx + nx) * 0.5;
      const mz = (cz + nz) * 0.5;
      const chordYaw = Math.atan2(nx - cx, nz - cz);
      const halfSpan = Math.hypot(nx - cx, nz - cz) * 0.5;
      for (const s of [-1, 1]) {
        const ax = mx + s * (nx - cx) * 0.24;
        const az = mz + s * (nz - cz) * 0.24;
        baseParts.push({
          geo: octGeo,
          matrix: composeM4(ax, 16.72, az, 0.095, halfSpan * 1.16, 0.095, s * 0.68, chordYaw, 0),
          paint: makePalettePainter(pal, pal.brass, { yMin: 15, yMax: 18 }),
        });
      }
    }

    // 攒尖铜瓦飞檐八角钟塔顶 (双层八角飞檐 + 宝顶星针, y=16.95..21.1)
    baseParts.push(
      {
        geo: octGeo,
        matrix: composeM4(-3.0, 16.96, -8.0, 2.86, 0.24, 2.66, 0, Math.PI / 8, 0),
        paint: makePalettePainter(pal, pal.brass, { yMin: 16, yMax: 19 }),
      },
      {
        geo: octSpireGeo,
        matrix: composeM4(-3.0, 17.56, -8.0, 3.68, 1.15, 3.42, 0, Math.PI / 8, 0),
        paint: makePalettePainter(pal, 0x3b6e75, { yMin: 16, yMax: 20, rim: 0.45 }),
      },
      {
        geo: octGeo,
        matrix: composeM4(-3.0, 17.06, -8.0, 3.74, 0.11, 3.48, 0, Math.PI / 8, 0),
        paint: makePalettePainter(pal, pal.brass, { yMin: 16, yMax: 19 }),
      },
      {
        geo: octSpireGeo,
        matrix: composeM4(-3.0, 19.08, -8.0, 2.38, 2.42, 2.22, 0, Math.PI / 8, 0),
        paint: makePalettePainter(pal, pal.brass, { yMin: 17, yMax: 21, rim: 0.48 }),
      },
      {
        geo: octSpireGeo,
        matrix: composeM4(-3.0, 20.68, -8.0, 0.26, 1.25, 0.26, 0, Math.PI / 8, 0),
        paint: makePalettePainter(pal, pal.highlight, { yMin: 19, yMax: 22 }),
      }
    );

    // 流光沙漏黄铜与琉璃外框 (3.4, 9.6, -5.8)
    baseParts.push(
      {
        geo: coneGeo,
        matrix: composeM4(3.4, 10.6, -5.8, 1.15, 1.8, 1.15, Math.PI, 0, 0),
        paint: makePalettePainter(pal, 0x7cb8d8, { yMin: 8, yMax: 12, rim: 0.5 }),
      },
      {
        geo: coneGeo,
        matrix: composeM4(3.4, 8.8, -5.8, 1.15, 1.8, 1.15),
        paint: makePalettePainter(pal, 0x7cb8d8, { yMin: 7, yMax: 11, rim: 0.5 }),
      },
      {
        geo: cylGeo,
        matrix: composeM4(3.4, 11.55, -5.8, 1.35, 0.22, 1.35),
        paint: makePalettePainter(pal, pal.brass),
      },
      {
        geo: cylGeo,
        matrix: composeM4(3.4, 7.85, -5.8, 1.35, 0.22, 1.35),
        paint: makePalettePainter(pal, pal.brass),
      },
      // 沙漏底部承接星池与八角叠级步阶台
      {
        geo: cylGeo,
        matrix: composeM4(3.4, 0.55, -5.45, 2.15, 0.52, 2.15),
        paint: makePalettePainter(pal, pal.bounce, { yMin: 0, yMax: 2, rim: 0.45 }),
      },
      {
        geo: octGeo,
        matrix: composeM4(-0.5, 0.62, 2.1, 2.45, 0.36, 2.45, 0, Math.PI / 8, 0),
        paint: makePalettePainter(pal, pal.stoneTop, { yMin: 0, yMax: 2 }),
      },
      {
        geo: octGeo,
        matrix: composeM4(-1.2, 0.96, 0.2, 2.05, 0.38, 2.05, 0, Math.PI / 8, 0),
        paint: makePalettePainter(pal, pal.stoneTop, { yMin: 0, yMax: 3 }),
      }
    );

    const cliffGeo = mergeParts(baseParts);
    group.add(enableShadow(new THREE.Mesh(cliffGeo, sharedStoneMat)));
    registerFallbackOutline(group, cliffGeo, 0.14);

    // 三环同心巨型天文黄铜齿轮星盘 (-3.0, 8.2, -6.05): 动态旋转件采用均匀基底色与温暖黄铜 Toon 材质
    const gearSpecs = [
      { teeth: 10, outer: 2.05, inner: 1.65, hole: 0.85, depth: 0.34, z: -5.75, color: 0xffe09c },
      { teeth: 16, outer: 3.55, inner: 3.05, hole: 2.22, depth: 0.3, z: -5.95, color: 0xe6ad52 },
      { teeth: 22, outer: 5.15, inner: 4.58, hole: 3.72, depth: 0.28, z: -6.15, color: 0xc98b3b },
    ];
    const gearRings = gearSpecs.map(spec => {
      const g = buildGearWheelGeo(spec.teeth, spec.outer, spec.inner, spec.hole, spec.depth);
      const merged = mergeParts([{ geo: g, paint: spec.color }]);
      g.dispose();
      const mat = trackMat(sharedBrassMat.clone());
      const m = enableShadow(new THREE.Mesh(merged, mat));
      m.position.set(-3.0, 8.2, spec.z);
      group.add(m);
      return { mesh: m, mat };
    });

    // 外环 6 颗慢思考步数星辰宝石 (随 thinkSteps 0..6 逐颗点亮)
    const jewelGeo = trackGeo(new THREE.OctahedronGeometry(0.42, 0));
    const jewelMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xffffff }));
    const stepJewels = new THREE.InstancedMesh(jewelGeo, jewelMat, 6);
    stepJewels.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    group.add(stepJewels);

    // 巨型长摆锤 (-3.0, 8.2, -5.5): 动态摆动件采用均匀基底顶点色
    const pendulumPivot = new THREE.Group();
    pendulumPivot.position.set(-3.0, 8.2, -5.45);
    const pendParts = [
      {
        geo: cylGeo,
        matrix: composeM4(0, -3.1, 0, 0.09, 6.2, 0.09),
        paint: pal.brass,
      },
      {
        geo: cylGeo,
        matrix: composeM4(0, -6.2, 0, 0.95, 0.36, 0.95, Math.PI / 2, 0, 0),
        paint: pal.highlight,
      },
    ];
    const pendMesh = enableShadow(new THREE.Mesh(mergeParts(pendParts), sharedBrassMat));
    pendulumPivot.add(pendMesh);
    group.add(pendulumPivot);

    // 沙漏流光瀑布柱
    const waterfallMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xffd584,
        transparent: true,
        opacity: 0.82,
      })
    );
    const waterfall = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.18, 0.46, 7.6, 10)),
      waterfallMat
    );
    waterfall.position.set(3.4, 4.1, -5.45);
    group.add(waterfall);

    // 悬吊雕纹验算铜钟与钟摆锤 (以钟亭拱顶为悬点摆动) + 金环谐振光波
    const bellMat = glazed({
      roughness: 0.32, metalness: 0.78,
      color: 0xf2c15e,
      emissive: 0x7a4e16,
      emissiveIntensity: 0.26,
    });
    const bellRuneMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xffe49c }));
    const summitBell = new THREE.Group();
    summitBell.position.set(-3.0, 16.65, -8.0);
    const bellYoke = enableShadow(
      new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.24, 0.06, 8, 16)), bellMat)
    );
    bellYoke.position.y = -0.18;
    const bellCrown = enableShadow(
      new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.42, 0.78, 0.62, 16)), bellMat)
    );
    bellCrown.position.y = -0.62;
    const bellSkirt = enableShadow(
      new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.78, 1.24, 0.86, 16)), bellMat)
    );
    bellSkirt.position.y = -1.32;
    const bellLip = enableShadow(
      new THREE.Mesh(trackGeo(new THREE.TorusGeometry(1.18, 0.085, 8, 24)), bellMat)
    );
    bellLip.position.y = -1.72;
    bellLip.rotation.x = Math.PI / 2;
    const runeBandUpper = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.84, 0.042, 6, 20)),
      bellRuneMat
    );
    runeBandUpper.position.y = -0.96;
    runeBandUpper.rotation.x = Math.PI / 2;
    const runeBandLower = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(1.04, 0.045, 6, 22)),
      bellRuneMat
    );
    runeBandLower.position.y = -1.42;
    runeBandLower.rotation.x = Math.PI / 2;

    const bellClapper = new THREE.Group();
    bellClapper.position.y = -0.45;
    const clapperRod = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.055, 0.055, 1.5, 8)),
      sharedBrassMat
    );
    clapperRod.position.y = -0.75;
    const clapperBall = enableShadow(
      new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.25, 12, 10)), bellMat)
    );
    clapperBall.position.y = -1.56;
    bellClapper.add(clapperRod, clapperBall);
    summitBell.add(bellYoke, bellCrown, bellSkirt, bellLip, runeBandUpper, runeBandLower, bellClapper);
    group.add(summitBell);

    const haloMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xffd27a,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    const bellHalo = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(1.65, 0.11, 8, 36)),
      haloMat
    );
    bellHalo.position.set(-3.0, 14.95, -8.0);
    bellHalo.rotation.x = Math.PI / 2;
    bellHalo.visible = false;
    group.add(bellHalo);

    // 奖励黑客作弊紫红电弧 InstancedMesh
    const arcGeo = trackGeo(new THREE.BoxGeometry(0.14, 1.85, 0.14));
    const arcMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xff4499,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
      })
    );
    const hackArcs = new THREE.InstancedMesh(arcGeo, arcMat, 10);
    hackArcs.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    hackArcs.visible = false;
    group.add(hackArcs);

    const foliage = populateFluffyFoliage(pal, [
      [-11.6, 0.8, 1.2, 1.35, 0.4, 3],
      [10.2, 0.7, -1.8, 1.25, 1.9, 2],
      [-9.5, 10.4, -7.2, 1.1, 1.1, 1],
    ]);
    group.add(foliage);

    const gearsLabel = createFloatingLabel('慢思考星盘轮', 'CoT Astrolabe', stage.dropTargets[0].worldPos, 0xffc46b);
    gearsLabel.position.z = -3.4;
    group.add(
      gearsLabel,
      createFloatingLabel('山顶验算洪钟', 'RLVR Summit Bell', stage.dropTargets[1].worldPos, 0xbfd6ff)
    );

    octGeo.dispose();
    octTaperGeo.dispose();
    octSpireGeo.dispose();
    cylGeo.dispose();
    coneGeo.dispose();
    archRingGeo.dispose();

    let gearPhase = 0;
    let passGlow = 0;
    let hackGlow = 0;

    function update(dt, time, telemetry = {}) {
      const steps = clamp(Math.round(Number(telemetry.thinkSteps) || 0), 0, 6);
      const vState = telemetry.verifierState || 'idle';
      const isHack = vState === 'hack';
      const isPass = vState === 'pass';

      passGlow += ((isPass ? 1 : 0) - passGlow) * Math.min(1, dt * 5.0);
      hackGlow += ((isHack ? 1 : 0) - hackGlow) * Math.min(1, dt * 7.0);

      const baseSpeed = 0.16 + steps * 0.28;
      if (isHack) {
        // 齿轮卡顿抽搐
        gearPhase += dt * baseSpeed * (Math.sin(time * 32) > 0.25 ? 1.8 : -0.55);
      } else {
        gearPhase += dt * baseSpeed;
      }

      gearRings.forEach((g, idx) => {
        const engaged = idx === 0 || (idx === 1 && steps >= 2) || (idx === 2 && steps >= 4);
        const dir = idx % 2 === 0 ? 1 : -1;
        const mult = engaged ? 1.0 - idx * 0.22 : 0.08;
        g.mesh.rotation.z = gearPhase * dir * mult;
        if (isHack) {
          g.mat.emissive.setHex(0xb8287a);
          g.mat.emissiveIntensity = 0.45 + 0.35 * Math.sin(time * 24 + idx);
        } else if (isPass) {
          g.mat.emissive.setHex(0xffb84d);
          g.mat.emissiveIntensity = 0.35 + passGlow * 0.45;
        } else {
          g.mat.emissive.setHex(engaged ? 0x7a4e18 : 0x1e2348);
          g.mat.emissiveIntensity = engaged ? 0.28 : 0.08;
        }
      });

      // 6 颗外环步数宝石
      for (let i = 0; i < 6; i++) {
        const lit = i < steps;
        const a = (i / 6) * TAU + gearRings[2].mesh.rotation.z * 0.35;
        const jx = -3.0 + Math.cos(a) * 5.65;
        const jy = 8.2 + Math.sin(a) * 5.65;
        const sc = lit ? 1.15 + 0.14 * Math.sin(time * 4 + i) : 0.62;
        stepJewels.setMatrixAt(i, composeM4(jx, jy, -5.55, sc, sc, sc, 0, time * 2, a));
        stepJewels.setColorAt(
          i,
          tmpCol.setHex(isHack && lit ? 0xff4da6 : lit ? 0xffd878 : 0x2f4368)
        );
      }
      stepJewels.instanceMatrix.needsUpdate = true;
      if (stepJewels.instanceColor) stepJewels.instanceColor.needsUpdate = true;

      const swingAmp = 0.16 + steps * 0.035;
      pendulumPivot.rotation.z = Math.sin(time * (1.8 + steps * 0.18)) * swingAmp * (1 - hackGlow * 0.7);
      waterfall.scale.x = 0.88 + 0.16 * Math.sin(time * 7.0);
      waterfall.scale.z = waterfall.scale.x;

      // 山顶洪钟与钟摆锤谐振
      const bellSwing = (0.045 + passGlow * 0.19) * Math.sin(time * (passGlow > 0.1 ? 8.6 : 2.2));
      summitBell.rotation.z = bellSwing;
      bellClapper.rotation.z = bellSwing * 0.68 + Math.sin(time * (passGlow > 0.1 ? 8.6 : 2.2) - 0.55) * (0.06 + passGlow * 0.16);
      bellMat.emissiveIntensity = 0.18 + passGlow * 0.95;
      bellHalo.visible = passGlow > 0.02;
      if (bellHalo.visible) {
        const wave = (time * 0.85) % 1;
        bellHalo.scale.setScalar(1 + wave * 2.6);
        haloMat.opacity = (1 - wave) * 0.78 * passGlow;
      }

      // 作弊紫红电弧
      hackArcs.visible = hackGlow > 0.03;
      if (hackArcs.visible) {
        arcMat.opacity = hackGlow * (0.65 + 0.35 * Math.sin(time * 35));
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * TAU + Math.sin(time * 19 + i) * 0.4;
          const r = 2.0 + (i % 3) * 1.45;
          const ax = -3.0 + Math.cos(a) * r;
          const ay = 8.2 + Math.sin(a) * r;
          const sc = 0.6 + 0.6 * Math.abs(Math.sin(time * 27 + i * 1.7));
          hackArcs.setMatrixAt(i, composeM4(ax, ay, -5.3, 1, sc, 1, 0, 0, a + time * 8));
        }
        hackArcs.instanceMatrix.needsUpdate = true;
      }
    }

    return { group, stage, update };
  }

  // =========================================================================
  // 5. island-5: 百工蒸汽船坞与符文铁闸 (红铜钢桁架船坞, 龙门吊臂, 三道六边形符文闸门, 信使小飞艇)
  // =========================================================================
  function buildIsland5(stage) {
    const pal = PALETTES.twilight;
    const group = new THREE.Group();
    group.name = 'diorama-island-5';

    const baseParts = buildFloatingIslandParts(pal, {
      radius: 21.2,
      deckY: 0.28,
      depth: 11.4,
      seed: 505,
      topColor: 0xc98c6b,
      cliffColor: 0x8e574c,
      underColor: pal.shadow,
      pierPos: [3.6, 10.6],
    });

    const boxGeo = new THREE.BoxGeometry(1, 1, 1);
    const cylGeo = new THREE.CylinderGeometry(1, 1, 1, 10);
    const hexRingGeo = new THREE.TorusGeometry(3.4, 0.32, 6, 6);

    // 悬空红铜钢桁架滑道, 船底红铜储汽罐与龙门吊臂双塔 (-2.6, y, -2..-13)
    baseParts.push(
      {
        geo: boxGeo,
        matrix: composeM4(-2.6, 0.65, -6.5, 8.2, 0.65, 16.4),
        paint: makePalettePainter(pal, 0x564866, { yMin: -1, yMax: 3 }),
      },
      {
        geo: cylGeo,
        matrix: composeM4(-8.2, 2.4, -5.2, 1.45, 4.2, 1.45),
        paint: makePalettePainter(pal, pal.midtone, { yMin: 0, yMax: 6 }),
      },
      {
        geo: cylGeo,
        matrix: composeM4(-8.2, 5.6, -5.2, 0.36, 2.8, 0.36),
        paint: makePalettePainter(pal, pal.brass, { yMin: 3, yMax: 8 }),
      }
    );

    // 龙门吊桥主框架 (z = -7.2)
    for (const side of [-1, 1]) {
      const gx = -2.2 + side * 6.4;
      baseParts.push(
        {
          geo: boxGeo,
          matrix: composeM4(gx, 6.2, -7.2, 0.95, 11.6, 1.15),
          paint: makePalettePainter(pal, pal.midtone, { yMin: 0, yMax: 13 }),
        },
        {
          geo: boxGeo,
          matrix: composeM4(gx, 6.2, -5.8, 0.45, 11.2, 0.45, 0.12, 0, 0),
          paint: makePalettePainter(pal, pal.shadow, { yMin: 0, yMax: 13 }),
        }
      );
    }
    baseParts.push({
      geo: boxGeo,
      matrix: composeM4(-2.2, 12.1, -7.2, 14.4, 0.92, 1.35),
      paint: makePalettePainter(pal, pal.brass, { yMin: 10, yMax: 14 }),
    });

    // 三道六边形符文闸门外框 (z = -3.4, -6.8, -10.2)
    const gateZs = [-3.4, -6.8, -10.2];
    for (const gz of gateZs) {
      baseParts.push({
        geo: hexRingGeo,
        matrix: composeM4(-2.6, 4.4, gz, 1, 1, 1, 0, 0, Math.PI / 6),
        paint: makePalettePainter(pal, pal.brass, { yMin: 1, yMax: 9 }),
      });
    }

    const dockGeo = mergeParts(baseParts);
    group.add(enableShadow(new THREE.Mesh(dockGeo, sharedStoneMat)));
    registerFallbackOutline(group, dockGeo, 0.14);

    // 可旋转龙门吊臂与悬吊货舱 (-2.2, 11.8, -7.2): 动态旋转件采用均匀基底色
    const cranePivot = new THREE.Group();
    cranePivot.position.set(-2.2, 11.8, -7.2);
    const craneParts = [
      {
        geo: boxGeo,
        matrix: composeM4(0, 0.45, 2.2, 0.62, 0.56, 6.8),
        paint: pal.brass,
      },
      {
        geo: cylGeo,
        matrix: composeM4(0, -1.5, 4.8, 0.07, 3.4, 0.07),
        paint: pal.shadow,
      },
      {
        geo: cylGeo,
        matrix: composeM4(0, -3.4, 4.8, 0.68, 1.15, 0.68),
        paint: pal.highlight,
      },
    ];
    const craneMesh = enableShadow(new THREE.Mesh(mergeParts(craneParts), sharedBrassMat));
    cranePivot.add(craneMesh);
    group.add(cranePivot);

    // 三道六边形左右开合铁闸扇叶 (6 扇合为 1 个 InstancedMesh)
    const doorGeo = trackGeo(new THREE.BoxGeometry(1.55, 4.6, 0.24));
    const doorMat = glazed({
      color: 0x5c7290,
      emissive: 0x276a6e,
      emissiveIntensity: 0.28,
    });
    const gateDoors = enableShadow(new THREE.InstancedMesh(doorGeo, doorMat, 6));
    gateDoors.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    group.add(gateDoors);

    // 前闸翡翠青金六边形蜂窝验权护盾 (blocked 时亮起合拢)
    const shieldMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x7ef2d4,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      })
    );
    const hexShield = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(3.25, 6)), shieldMat);
    hexShield.position.set(-2.6, 4.4, -3.15);
    hexShield.rotation.z = Math.PI / 6;
    hexShield.visible = false;
    group.add(hexShield);

    // 信使小飞艇 (dispatched 时亮灯螺旋桨飞转待发)
    const courierGroup = new THREE.Group();
    courierGroup.position.set(-2.6, 3.6, -12.8);
    const shipSphere = new THREE.SphereGeometry(1, 14, 10);
    const courierParts = [
      {
        geo: shipSphere,
        matrix: composeM4(0, 1.15, 0, 1.25, 0.78, 2.05),
        paint: pal.highlight,
      },
      {
        geo: boxGeo,
        matrix: composeM4(0, 0.05, 0, 0.88, 0.56, 1.35),
        paint: pal.wood,
      },
    ];
    shipSphere.dispose();
    const courierMat = trackMat(
      new THREE.MeshToonMaterial({
        vertexColors: true,
        gradientMap: celGrad,
        emissive: new THREE.Color(0xffb85c),
        emissiveIntensity: 0.12,
      })
    );
    const courierBody = enableShadow(new THREE.Mesh(mergeParts(courierParts), courierMat));
    const propMesh = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.65, 0.14, 0.18)),
      sharedBrassMat
    );
    propMesh.position.set(0, 0.1, -1.05);
    courierGroup.add(courierBody, propMesh);
    group.add(courierGroup);

    // 滑道两侧 6 盏状态航标灯 InstancedMesh
    const lampGeo = trackGeo(new THREE.SphereGeometry(0.28, 10, 8));
    const lampMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xffffff }));
    const runwayLamps = new THREE.InstancedMesh(lampGeo, lampMat, 6);
    gateZs.forEach((gz, idx) => {
      for (let s = 0; s < 2; s++) {
        const lx = -2.6 + (s === 0 ? -3.6 : 3.6);
        runwayLamps.setMatrixAt(idx * 2 + s, composeM4(lx, 1.35, gz));
      }
    });
    runwayLamps.instanceMatrix.needsUpdate = true;
    group.add(runwayLamps);

    const foliage = populateFluffyFoliage(pal, [
      [10.8, 0.55, -2.5, 1.3, 0.5, 2],
      [-12.6, 0.55, 3.6, 1.25, 1.7, 1],
    ]);
    group.add(foliage);

    group.add(
      createFloatingLabel('六角符文验权闸', 'Hex Permission Gate', stage.dropTargets[0].worldPos, 0x7ef2d4),
      createFloatingLabel('百工调度吊臂', 'Dispatch Gantry Crane', stage.dropTargets[1].worldPos, 0xffd19a)
    );

    boxGeo.dispose();
    cylGeo.dispose();
    hexRingGeo.dispose();

    let gateOpen = 0.55;
    let shieldGlow = 0;
    let dispatchProg = 0;

    function update(dt, time, telemetry = {}) {
      const tState = telemetry.toolState || 'idle';
      const isCalling = tState === 'calling';
      const isBlocked = tState === 'blocked';
      const isDispatched = tState === 'dispatched';

      const targetOpen = isBlocked ? 0.0 : isDispatched ? 1.0 : 0.52;
      gateOpen += (targetOpen - gateOpen) * Math.min(1, dt * 6.0);
      shieldGlow += ((isBlocked ? 1 : 0) - shieldGlow) * Math.min(1, dt * 6.5);
      dispatchProg += ((isDispatched ? 1 : 0) - dispatchProg) * Math.min(1, dt * 4.5);

      // 吊臂运转
      const craneSpeed = isCalling ? 2.1 : 0.35;
      const craneAmp = isCalling ? 0.52 : 0.08;
      cranePivot.rotation.y = Math.sin(time * craneSpeed) * craneAmp;

      // 三道六角闸门左右合拢或开启
      gateZs.forEach((gz, idx) => {
        const slide = 0.8 + gateOpen * 1.85;
        gateDoors.setMatrixAt(idx * 2, composeM4(-2.6 - slide, 4.4, gz));
        gateDoors.setMatrixAt(idx * 2 + 1, composeM4(-2.6 + slide, 4.4, gz));
      });
      gateDoors.instanceMatrix.needsUpdate = true;
      doorMat.emissive.setHex(isBlocked ? 0x3ad6b8 : isDispatched ? 0x62e884 : 0x3a4660);
      doorMat.emissiveIntensity = isBlocked ? 0.65 : 0.25;

      // 翡翠青金蜂窝护盾
      hexShield.visible = shieldGlow > 0.02;
      if (hexShield.visible) {
        shieldMat.opacity = shieldGlow * (0.48 + 0.14 * Math.sin(time * 6.0));
        hexShield.scale.setScalar(0.96 + 0.05 * Math.sin(time * 4.5));
      }

      // 信使小飞艇待发
      courierGroup.position.y = 3.6 + Math.sin(time * 2.2) * 0.18 + dispatchProg * 0.55;
      courierGroup.position.z = -12.8 + dispatchProg * 1.65;
      propMesh.rotation.z = time * (isDispatched ? 22.0 : 2.5);
      courierMat.emissiveIntensity = 0.12 + dispatchProg * 0.72;

      // 航标灯颜色
      const lampHex = isBlocked ? 0x7ef2d4 : isDispatched ? 0x8ef58a : isCalling ? 0xffc864 : 0xd98a6a;
      for (let i = 0; i < 6; i++) {
        runwayLamps.setColorAt(i, tmpCol.setHex(lampHex));
      }
      if (runwayLamps.instanceColor) runwayLamps.instanceColor.needsUpdate = true;
    }

    return { group, stage, update };
  }

  // =========================================================================
  // 6. island-6: 极光棱镜群星港 (极夜冰晶镜海, 8 座彩晶棱镜方尖碑, 子母伴飞浮坞)
  // =========================================================================
  function buildIsland6(stage) {
    const pal = PALETTES.starlight;
    const group = new THREE.Group();
    group.name = 'diorama-island-6';

    const baseParts = buildFloatingIslandParts(pal, {
      radius: 21.5,
      deckY: 0.28,
      depth: 12.0,
      seed: 606,
      topColor: 0x8fb4dc,
      cliffColor: pal.midtone,
      underColor: pal.shadow,
      pierPos: [3.2, 10.6],
    });

    const cylGeo = new THREE.CylinderGeometry(1, 1, 1, 6);
    const coneGeo = new THREE.ConeGeometry(1, 1, 6);
    const torusGeo = new THREE.TorusGeometry(1, 0.08, 8, 28);

    // 8 座棱镜黄铜基座与西侧子母伴飞浮坞 (-7.8, y, 4.2)
    const expertColors = [
      0xff967e, 0xffc867, 0xd9e982, 0x7cead9, 0x79d6fc, 0xa2aefc, 0xd3a1ff, 0xf399d7,
    ];
    const obeliskCoords = Array.from({ length: 8 }, (_, i) => {
      const a = Math.PI * 0.82 + (i / 7) * Math.PI * 1.36;
      const r = 13.6;
      return [-1.2 + Math.cos(a) * r, -1.6 + Math.sin(a) * r, a];
    });

    for (const [ox, oz] of obeliskCoords) {
      baseParts.push({
        geo: cylGeo,
        matrix: composeM4(ox, 0.82, oz, 1.85, 1.1, 1.85),
        paint: makePalettePainter(pal, pal.brass, { yMin: 0, yMax: 3 }),
      });
    }

    // 子母伴飞浮坞栈台与外环冰晶簇尖碑
    baseParts.push(
      {
        geo: cylGeo,
        matrix: composeM4(-7.8, 0.72, 4.2, 3.2, 0.9, 3.2),
        paint: makePalettePainter(pal, pal.rim, { yMin: 0, yMax: 3, rim: 0.45 }),
      },
      {
        geo: torusGeo,
        matrix: composeM4(-7.8, 1.3, 4.2, 2.4, 2.4, 2.4, Math.PI / 2, 0, 0),
        paint: makePalettePainter(pal, pal.brass),
      },
      {
        geo: coneGeo,
        matrix: composeM4(-13.8, 2.4, 6.2, 1.35, 4.4, 1.35, 0.14, 0.4, -0.18),
        paint: makePalettePainter(pal, pal.rim, { yMin: 0, yMax: 6, rim: 0.55 }),
      },
      {
        geo: coneGeo,
        matrix: composeM4(11.4, 2.2, 5.6, 1.25, 3.9, 1.25, -0.12, -0.3, 0.16),
        paint: makePalettePainter(pal, pal.rim, { yMin: 0, yMax: 6, rim: 0.55 }),
      }
    );

    const atollGeo = mergeParts(baseParts);
    group.add(enableShadow(new THREE.Mesh(atollGeo, sharedStoneMat)));
    registerFallbackOutline(group, atollGeo, 0.14);

    // 极夜冰晶镜海盘
    const mirrorIce = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(13.2, 12.6, 0.22, 32)),
      glazed({
        color: 0x6c9cc8,
        emissive: 0x244e70,
        emissiveIntensity: 0.36,
      })
    );
    mirrorIce.position.set(-1.2, 0.34, -1.6);
    mirrorIce.receiveShadow = true;
    group.add(mirrorIce);

    // 8 座彩晶棱镜方尖碑 (独立材质以精确呈现 activeExperts 点亮与 routerCollapsed 1号碑赤红过载)
    const obeliskProto = mergeParts([
      {
        geo: cylGeo,
        matrix: composeM4(0, 3.4, 0, 0.95, 6.8, 0.95),
        paint: 0xffffff,
      },
      {
        geo: coneGeo,
        matrix: composeM4(0, 7.75, 0, 0.95, 1.9, 0.95),
        paint: 0xffffff,
      },
    ]);

    const obelisks = obeliskCoords.map(([ox, oz, a], idx) => {
      const baseHex = expertColors[idx];
      const mat = glazed({
        color: baseHex,
        emissive: baseHex,
        emissiveIntensity: 0.22,
      });
      const m = enableShadow(new THREE.Mesh(obeliskProto, mat));
      m.position.set(ox, 1.35, oz);
      m.rotation.y = -a;
      group.add(m);
      return { mesh: m, mat, baseHex, x: ox, z: oz, idx };
    });

    // 冲天极光光柱 InstancedMesh (最多 8 道)
    const pillarBeamGeo = trackGeo(new THREE.CylinderGeometry(0.42, 0.88, 12.5, 10, 1, true));
    pillarBeamGeo.translate(0, 6.25, 0);
    const pillarBeamMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      })
    );
    const auroraPillars = new THREE.InstancedMesh(pillarBeamGeo, pillarBeamMat, 8);
    auroraPillars.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    group.add(auroraPillars);

    // 棱镜碑至主船连线光束 InstancedMesh
    const linkBeamGeo = trackGeo(new THREE.CylinderGeometry(0.09, 0.14, 1, 8, 1, true));
    const linkBeamMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.56,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    const shipLinks = new THREE.InstancedMesh(linkBeamGeo, linkBeamMat, 8);
    shipLinks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    group.add(shipLinks);

    // 子母伴飞徒弟小艇与蒸馏共鸣金环 (-7.8, 2.4, 4.2)
    const skiffMat = makeToon({ color: 0xffd584, emissive: 0x8c5c1e, emissiveIntensity: 0.3 });
    const apprenticeSkiff = enableShadow(
      new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.95, 0)), skiffMat)
    );
    apprenticeSkiff.position.set(-7.8, 2.55, 4.2);
    apprenticeSkiff.scale.set(0.95, 0.65, 1.55);
    const kdRing = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(1.75, 0.07, 8, 28)),
      trackMat(new THREE.MeshBasicMaterial({ color: 0xffc46b }))
    );
    kdRing.position.set(-7.8, 2.45, 4.2);
    kdRing.rotation.x = Math.PI / 2;
    group.add(apprenticeSkiff, kdRing);

    // 路由坍缩 1 号碑过载冒烟粒子 InstancedMesh
    const smokeGeo = trackGeo(new THREE.IcosahedronGeometry(0.55, 1));
    const smokeMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xff4a3d,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      })
    );
    const overloadSmoke = new THREE.InstancedMesh(smokeGeo, smokeMat, 12);
    overloadSmoke.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    overloadSmoke.visible = false;
    group.add(overloadSmoke);

    group.add(
      createFloatingLabel('八棱专家分流环', 'MoE Prism Router', stage.dropTargets[0].worldPos, 0x7cead9),
      createFloatingLabel('子母蒸馏伴飞坞', 'Distillation Cradle', stage.dropTargets[1].worldPos, 0xffc46b)
    );

    cylGeo.dispose();
    coneGeo.dispose();
    torusGeo.dispose();

    const shipHub = new THREE.Vector3(3.2, 4.6, 10.6);
    const obTop = new THREE.Vector3();
    const linkDir = new THREE.Vector3();
    const upAxis = new THREE.Vector3(0, 1, 0);

    function update(dt, time, telemetry = {}) {
      const collapsed = telemetry.routerCollapsed === true;
      const rawExperts = Array.isArray(telemetry.activeExperts)
        ? telemetry.activeExperts
        : [1, 5];
      const activeSet = new Set(
        rawExperts.map(n => clamp(Math.floor(Number(n) || 0), 0, 7))
      );

      obelisks.forEach((ob, idx) => {
        if (collapsed) {
          if (idx === 0) {
            // 1 号碑赤红过载颤抖
            ob.mat.color.setHex(0xff382e);
            ob.mat.emissive.setHex(0xff2214);
            ob.mat.emissiveIntensity = 1.25 + 0.45 * Math.sin(time * 26);
            ob.mesh.position.x = ob.x + Math.sin(time * 38) * 0.16;
            ob.mesh.position.y = 1.55;
            auroraPillars.setMatrixAt(idx, composeM4(ob.x, 9.6, ob.z, 1.35, 1.2, 1.35));
            auroraPillars.setColorAt(idx, tmpCol.setHex(0xff382e));
          } else {
            // 其余 7 碑彻底熄灭
            ob.mat.color.setHex(0x28324a);
            ob.mat.emissive.setHex(0x0a0d1a);
            ob.mat.emissiveIntensity = 0.02;
            ob.mesh.position.x = ob.x;
            ob.mesh.position.y = 1.25;
            auroraPillars.setMatrixAt(idx, composeM4(ob.x, 9.6, ob.z, 0.001, 0.001, 0.001));
            auroraPillars.setColorAt(idx, tmpCol.setHex(0x000000));
          }
        } else {
          const isOn = activeSet.has(idx);
          ob.mat.color.setHex(ob.baseHex);
          ob.mat.emissive.setHex(ob.baseHex);
          ob.mat.emissiveIntensity = isOn ? 0.92 + 0.22 * Math.sin(time * 3.8 + idx) : 0.12;
          ob.mesh.position.x = ob.x;
          ob.mesh.position.y = isOn ? 1.65 + Math.sin(time * 2.4 + idx) * 0.18 : 1.32;
          const bScale = isOn ? 0.95 + 0.12 * Math.sin(time * 3.2 + idx) : 0.001;
          auroraPillars.setMatrixAt(idx, composeM4(ob.x, 9.8, ob.z, bScale, isOn ? 1 : 0.001, bScale));
          auroraPillars.setColorAt(idx, tmpCol.setHex(ob.baseHex));
        }

        const linkOn = collapsed ? idx === 0 : activeSet.has(idx);
        if (linkOn) {
          obTop.set(ob.mesh.position.x, ob.mesh.position.y + 7.6, ob.z);
          linkDir.subVectors(shipHub, obTop);
          const dist = Math.max(0.01, linkDir.length());
          tmpPos.copy(obTop).addScaledVector(linkDir, 0.5);
          linkDir.divideScalar(dist);
          tmpQuat.setFromUnitVectors(upAxis, linkDir);
          tmpScale.set(1, dist, 1);
          tmpMat4.compose(tmpPos, tmpQuat, tmpScale);
          shipLinks.setMatrixAt(idx, tmpMat4);
          shipLinks.setColorAt(idx, tmpCol.setHex(collapsed ? 0xff382e : ob.baseHex));
        } else {
          shipLinks.setMatrixAt(idx, composeM4(0, -50, 0, 0.001, 0.001, 0.001));
        }
      });

      auroraPillars.instanceMatrix.needsUpdate = true;
      if (auroraPillars.instanceColor) auroraPillars.instanceColor.needsUpdate = true;
      shipLinks.instanceMatrix.needsUpdate = true;
      if (shipLinks.instanceColor) shipLinks.instanceColor.needsUpdate = true;

      apprenticeSkiff.position.y = 2.55 + Math.sin(time * 2.3) * 0.2;
      apprenticeSkiff.rotation.y = Math.sin(time * 1.1) * 0.24;
      kdRing.rotation.z = time * 1.2;

      overloadSmoke.visible = collapsed;
      if (collapsed) {
        smokeMat.opacity = 0.64;
        const ox = obelisks[0].x;
        const oz = obelisks[0].z;
        for (let i = 0; i < 12; i++) {
          const p = ((time * 0.75 + i * 0.083) % 1 + 1) % 1;
          const a = i * 1.9 + time * 2.1;
          const sx = ox + Math.cos(a) * (0.4 + p * 1.7);
          const sy = 9.5 + p * 5.2;
          const sz = oz + Math.sin(a) * (0.4 + p * 1.7);
          const sc = Math.sin(Math.PI * p) * (0.65 + p * 1.1);
          overloadSmoke.setMatrixAt(i, composeM4(sx, sy, sz, sc, sc, sc, a, a, 0));
        }
        overloadSmoke.instanceMatrix.needsUpdate = true;
      }
    }

    return { group, stage, update };
  }

  // =========================================================================
  // 7. clinic: 夜蚀风暴决战海 (沉没星轨古祭坛, 五根残柱警报微光, 暗紫雷暴环绕碎石)
  // =========================================================================
  function buildClinic(stage) {
    const pal = PALETTES.starlight;
    const group = new THREE.Group();
    group.name = 'diorama-clinic';

    const baseParts = buildFloatingIslandParts(pal, {
      radius: 21.2,
      deckY: 0.14,
      depth: 12.2,
      seed: 707,
      topColor: 0x2a3154,
      cliffColor: 0x1d2242,
      underColor: 0x12152e,
      pierPos: [1.8, 9.8],
    });

    const cylGeo = new THREE.CylinderGeometry(1, 1, 1, 10);
    const torusGeo = new THREE.TorusGeometry(1, 0.05, 8, 36);

    // 沉没倾斜的残破黄铜星轨环与收拢环抱飞船两侧的五根高耸断柱 (壁纸级戏剧框景)
    baseParts.push({
      geo: torusGeo,
      matrix: composeM4(-0.6, 0.45, -1.2, 10.6, 10.6, 10.6, Math.PI / 2 + 0.14, 0.18, 0),
      paint: makePalettePainter(pal, 0x7e688c, { yMin: -2, yMax: 4 }),
    });

    // 外扩断柱环半径并避开右前实战 Boss 悬浮扇区 (确保 5 头 Boss 待机与攻击姿态 100% 零相交)
    const brokenPillars = [];
    const pillarSpecs = [
      { a: Math.PI * 0.74, rx: 15.6, rz: 15.2, h: 9.6, tilt: 0.09 },
      { a: Math.PI * 1.04, rx: 16.5, rz: 16.2, h: 12.6, tilt: -0.09 },
      { a: Math.PI * 1.30, rx: 16.6, rz: 16.2, h: 10.8, tilt: 0.10 },
      { a: Math.PI * 1.54, rx: 16.6, rz: 16.2, h: 8.6, tilt: -0.08 },
      { a: Math.PI * 1.78, rx: 17.2, rz: 16.6, h: 9.2, tilt: 0.08 },
    ];
    for (let i = 0; i < pillarSpecs.length; i++) {
      const { a, rx, rz, h, tilt } = pillarSpecs[i];
      const px = -0.6 + Math.cos(a) * rx;
      const pz = -1.0 + Math.sin(a) * rz;
      baseParts.push({
        geo: cylGeo,
        matrix: composeM4(px, h * 0.5, pz, 1.04, h, 1.04, tilt, -a, tilt * 0.6),
        paint: makePalettePainter(pal, 0x353b63, { yMin: 0, yMax: 15, rim: 0.45 }),
      });
      brokenPillars.push([px, h + 0.42, pz]);
    }
    stage.dropTargets[1].worldPos.set(brokenPillars[0][0], brokenPillars[0][1], brokenPillars[0][2]);

    const altarGeo = mergeParts(baseParts);
    group.add(enableShadow(new THREE.Mesh(altarGeo, sharedStoneMat)));
    registerFallbackOutline(group, altarGeo, 0.14);

    // 暗紫夜蚀雷暴潮面
    const stormSea = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(15.6, 14.8, 0.25, 32)),
      glazed({
        color: 0x2c2250,
        emissive: 0x3b2266,
        emissiveIntensity: 0.45,
      })
    );
    stormSea.position.set(-1.0, 0.22, -1.6);
    stormSea.receiveShadow = true;
    group.add(stormSea);

    // 五根残柱警报微光晶核 InstancedMesh
    const beaconGeo = trackGeo(new THREE.OctahedronGeometry(0.56, 0));
    const beaconMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xffffff }));
    const beacons = new THREE.InstancedMesh(beaconGeo, beaconMat, 5);
    beacons.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    group.add(beacons);

    // 环绕浮岛的 22 块雷暴悬浮碎石 InstancedMesh
    const debrisGeo = trackGeo(new THREE.DodecahedronGeometry(0.65, 0));
    const debrisMat = makeToon({ color: 0x453d6e });
    const stormDebris = enableShadow(new THREE.InstancedMesh(debrisGeo, debrisMat, 22));
    stormDebris.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    group.add(stormDebris);

    // 祭坛护栏防御光环
    const wardMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x7ef2d4,
        transparent: true,
        opacity: 0.14,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    const wardRing = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(9.6, 0.12, 8, 42)),
      wardMat
    );
    wardRing.position.set(-0.8, 0.52, -1.2);
    wardRing.rotation.x = Math.PI / 2;
    group.add(wardRing);

    const altarLabel = createFloatingLabel('夜蚀诊断星坛', 'Eclipse Diagnostic Altar', stage.dropTargets[0].worldPos, 0xbfd6ff);
    const pillarLabel = createFloatingLabel('护栏警戒残柱', 'Guard Warning Pillar', stage.dropTargets[1].worldPos, 0xffc46b);
    altarLabel.position.set(8.4, 3.6, 8.7);
    pillarLabel.position.set(-6.1, 4.2, 8.2);
    // Floating debris orbits in front of both interaction targets.
    altarLabel.material.depthTest = pillarLabel.material.depthTest = false;
    group.add(altarLabel, pillarLabel);

    cylGeo.dispose();
    torusGeo.dispose();

    function update(dt, time, telemetry = {}) {
      const guarded =
        telemetry.toolState === 'blocked' || telemetry.verifierState === 'pass';

      brokenPillars.forEach(([bx, by, bz], i) => {
        const pulse = 0.5 + 0.5 * Math.sin(time * 4.4 + i * 1.25);
        const sc = 0.82 + pulse * 0.38;
        beacons.setMatrixAt(
          i,
          composeM4(bx, by + Math.sin(time * 2 + i) * 0.15, bz, sc, sc * 1.3, sc, 0, time * 1.8, 0)
        );
        beacons.setColorAt(
          i,
          tmpCol.setHex(guarded ? 0x7ef2d4 : pulse > 0.65 ? 0xff6289 : 0xffc46b)
        );
      });
      beacons.instanceMatrix.needsUpdate = true;
      if (beacons.instanceColor) beacons.instanceColor.needsUpdate = true;

      for (let i = 0; i < 22; i++) {
        const a = (i / 22) * TAU + time * (0.16 + (i % 3) * 0.035);
        const r = 24.0 + (i % 4) * 2.0;
        const y = -1.8 + (i % 5) * 2.3 + Math.sin(time * 1.6 + i) * 0.55;
        const sc = 0.85 + (i % 3) * 0.52;
        stormDebris.setMatrixAt(
          i,
          composeM4(-0.4 + Math.cos(a) * r, y, -0.8 + Math.sin(a) * r, sc, sc * 1.28, sc, a, a, i)
        );
      }
      stormDebris.instanceMatrix.needsUpdate = true;

      wardMat.opacity = guarded
        ? 0.58 + 0.18 * Math.sin(time * 6.0)
        : 0.12 + 0.05 * Math.sin(time * 2.2);
      wardMat.color.setHex(guarded ? 0x7ef2d4 : 0x8b68c8);
    }

    return { group, stage, update };
  }

  // =========================================================================
  // 8. forge: 晨曦天空造物港 (白石星轨圆坛苏醒, 五芒铭文能量柱, 双环浑天仪, 破晓繁花草坡)
  // =========================================================================
  function buildForge(stage) {
    const pal = PALETTES.daylight;
    const group = new THREE.Group();
    group.name = 'diorama-forge';

    const baseParts = buildFloatingIslandParts(pal, {
      radius: 21.8,
      deckY: 0.32,
      depth: 11.8,
      seed: 707, // 与 clinic 同源星坛地形在破晓中完整苏醒
      topColor: pal.midtone,
      cliffColor: pal.stoneMid,
      underColor: pal.shadow,
      groundTop: true,
      pierPos: [0.0, 7.4],
      pierDeckY: 0.76,
    });

    const cylGeo = new THREE.CylinderGeometry(1, 1, 1, 16);
    const torusGeo = new THREE.TorusGeometry(1, 0.045, 8, 42);
    const boxGeo = new THREE.BoxGeometry(1, 1, 1);

    // 纯白大理石同心星轨圆坛与黄金星轨刻环
    baseParts.push(
      {
        geo: cylGeo,
        matrix: composeM4(0, 0.52, -0.8, 12.8, 0.44, 12.8),
        paint: makePalettePainter(pal, pal.highlight, { yMin: 0, yMax: 3 }),
      },
      {
        geo: torusGeo,
        matrix: composeM4(0, 0.76, -0.8, 11.2, 11.2, 11.2, Math.PI / 2, 0, 0),
        paint: makePalettePainter(pal, pal.brass),
      },
      {
        geo: torusGeo,
        matrix: composeM4(0, 0.78, -0.8, 7.6, 7.6, 7.6, Math.PI / 2, 0, 0),
        paint: makePalettePainter(pal, pal.brass),
      }
    );

    // 五芒铭文白石能量柱 (与 clinic 五根残柱同坐标完整升起!)
    const pillarTops = [];
    for (let i = 0; i < 5; i++) {
      const a = Math.PI * 0.72 + (i / 4) * Math.PI * 1.56;
      const px = Math.cos(a) * 14.6;
      const pz = -1.2 + Math.sin(a) * 13.8;
      const h = 9.2;
      baseParts.push(
        {
          geo: boxGeo,
          matrix: composeM4(px, 0.9, pz, 2.2, 1.1, 2.2, 0, -a, 0),
          paint: makePalettePainter(pal, pal.stoneTop, { yMin: 0, yMax: 3 }),
        },
        {
          geo: cylGeo,
          matrix: composeM4(px, 0.9 + h * 0.5, pz, 0.84, h, 0.96),
          paint: makePalettePainter(pal, pal.highlight, { yMin: 0, yMax: 11 }),
        },
        {
          geo: torusGeo,
          matrix: composeM4(px, 0.9 + h, pz, 1.05, 1.05, 1.05, Math.PI / 2, 0, 0),
          paint: makePalettePainter(pal, pal.brass),
        }
      );
      pillarTops.push(new THREE.Vector3(px, 0.9 + h + 0.95, pz));
    }

    const sanctuaryGeo = mergeParts(baseParts);
    group.add(enableShadow(new THREE.Mesh(sanctuaryGeo, sharedStoneMat)));
    registerFallbackOutline(group, sanctuaryGeo, 0.14);

    // 后方高空缓缓旋转的双环黄铜浑天仪 (0, 8.8, -5.4): 动态旋转件采用均匀基底色, 使用环境反射
    const armOuterParts = [
      {
        geo: torusGeo,
        matrix: composeM4(0, 0, 0, 6.2, 6.2, 6.2),
        paint: pal.brass,
      },
    ];
    const armInnerParts = [
      {
        geo: torusGeo,
        matrix: composeM4(0, 0, 0, 4.75, 4.75, 4.75),
        paint: pal.highlight,
      },
    ];
    const armillaryOuter = enableShadow(
      new THREE.Mesh(mergeParts(armOuterParts), sharedBrassMat)
    );
    armillaryOuter.position.set(0, 8.8, -5.4);
    const armillaryInner = enableShadow(
      new THREE.Mesh(mergeParts(armInnerParts), sharedBrassMat)
    );
    armillaryInner.position.set(0, 8.8, -5.4);

    const armillaryCore = new THREE.Mesh(
      trackGeo(new THREE.OctahedronGeometry(0.82, 1)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xffdfa1, roughness: 0.18, metalness: 0.26, emissive: 0xffa853, emissiveIntensity: 0.46 }))
    );
    armillaryCore.position.set(0, 8.8, -5.4);
    group.add(armillaryOuter, armillaryInner, armillaryCore);

    // 五芒柱顶悬浮秘仪晶核 InstancedMesh
    const slotColors = [0xffc867, 0x8ef5dc, 0x79d6fc, 0xd3a1ff, 0xff967e];
    const coreGeo = trackGeo(new THREE.OctahedronGeometry(0.66, 0));
    const coreMat = glazed({ color: 0xffffff, emissive: 0x805227, emissiveIntensity: 0.24 });
    const pillarCores = new THREE.InstancedMesh(coreGeo, coreMat, 5);
    pillarCores.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    pillarTops.forEach((_, i) => pillarCores.setColorAt(i, tmpCol.setHex(slotColors[i])));
    if (pillarCores.instanceColor) pillarCores.instanceColor.needsUpdate = true;
    group.add(pillarCores);

    // 5 道能量光流汇向中心停泊的《词灵号》 InstancedMesh
    const streamGeo = trackGeo(new THREE.CylinderGeometry(0.1, 0.22, 1, 8, 1, true));
    const streamMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.48,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    const convergeStreams = new THREE.InstancedMesh(streamGeo, streamMat, 5);
    convergeStreams.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    pillarTops.forEach((_, i) => convergeStreams.setColorAt(i, tmpCol.setHex(slotColors[i])));
    if (convergeStreams.instanceColor) convergeStreams.instanceColor.needsUpdate = true;
    group.add(convergeStreams);

    // 圆坛火漆星印金环
    const sigilMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xffc867,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    const sigilRing = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(4.8, 0.14, 8, 36)),
      sigilMat
    );
    sigilRing.position.set(0, 0.82, 7.2);
    sigilRing.rotation.x = Math.PI / 2;
    group.add(sigilRing);

    // 蓬松草坡绿树与破晓暖色繁花海
    const foliage = populateFluffyFoliage(pal, [
      [-15.8, 0.75, 4.2, 1.45, 0.4, 1],
      [15.8, 0.75, 4.2, 1.45, 1.9, 1],
      [-12.4, 0.85, -12.6, 1.35, 1.1, 2],
      [12.4, 0.85, -12.6, 1.35, 2.5, 2],
    ]);
    group.add(foliage);

    const bloomGeo = trackGeo(new THREE.IcosahedronGeometry(0.24, 0));
    const bloomMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xffffff }));
    const blossoms = new THREE.InstancedMesh(bloomGeo, bloomMat, 48);
    blossoms.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const flowerPalette = [0xfff3d6, 0xffc46b, 0xf598a8, 0xe8c77a];
    const rand = lcg(808);
    const flowerSeeds = Array.from({ length: 48 }, (_, i) => {
      const a = rand() * TAU;
      const r = 13.0 + rand() * 6.8;
      blossoms.setColorAt(i, tmpCol.setHex(flowerPalette[i % flowerPalette.length]));
      return { a, r, ph: rand() * TAU, airborne: i >= 34 };
    });
    if (blossoms.instanceColor) blossoms.instanceColor.needsUpdate = true;
    group.add(blossoms);

    const coreLabel = createFloatingLabel('五芒造物星枢', 'Pentagram Forge Core', stage.dropTargets[0].worldPos, 0xe8c77a);
    coreLabel.position.set(-11.2, 6.8, 0.7);
    const ringLabel = createFloatingLabel('破晓浑天星环', 'Dawn Armillary Ring', stage.dropTargets[1].worldPos, 0xfff3d6);
    ringLabel.center.y = 0.12;
    group.add(coreLabel, ringLabel);

    cylGeo.dispose();
    torusGeo.dispose();
    boxGeo.dispose();

    const shipCenter = new THREE.Vector3(0.0, 4.84, 7.4);
    const sDir = new THREE.Vector3();
    const upAxis = new THREE.Vector3(0, 1, 0);

    function update(dt, time, telemetry = {}) {
      const training = telemetry.forgeTraining === true;
      const kind = telemetry.forgeKind || '';
      const speed = training ? 1.85 : 0.36;
      coreLabel.material.opacity = training ? 1 : 0.74;

      armillaryOuter.rotation.y += dt * speed;
      armillaryOuter.rotation.x = 0.38 + Math.sin(time * 0.5) * 0.12;
      armillaryInner.rotation.x += dt * speed * 1.35;
      armillaryInner.rotation.z = -0.45 + Math.cos(time * 0.6) * 0.15;
      armillaryCore.rotation.y = time * 1.4;
      armillaryCore.scale.setScalar(1 + 0.12 * Math.sin(time * (training ? 8 : 2.5)));

      pillarTops.forEach((pt, i) => {
        const y = pt.y + Math.sin(time * 2.2 + i * 1.2) * 0.22;
        const sc = training ? 1.28 + 0.18 * Math.sin(time * 9 + i) : 1.0;
        pillarCores.setMatrixAt(i, composeM4(pt.x, y, pt.z, sc, sc * 1.3, sc, 0, time * 2 + i, 0));

        tmpPos.set(pt.x, y, pt.z);
        sDir.subVectors(shipCenter, tmpPos);
        const dist = Math.max(0.01, sDir.length());
        const mid = tmpPos.addScaledVector(sDir, 0.5);
        sDir.divideScalar(dist);
        tmpQuat.setFromUnitVectors(upAxis, sDir);
        const w = training ? 1.45 : 0.82;
        tmpScale.set(w, dist, w);
        tmpMat4.compose(mid, tmpQuat, tmpScale);
        convergeStreams.setMatrixAt(i, tmpMat4);
      });
      pillarCores.instanceMatrix.needsUpdate = true;
      convergeStreams.instanceMatrix.needsUpdate = true;
      streamMat.opacity = training
        ? 0.76 + 0.18 * Math.sin(time * 10.0)
        : 0.14 + 0.035 * Math.sin(time * 2.6);

      sigilMat.opacity =
        kind === 'dispatch' || training
          ? 0.68 + 0.2 * Math.sin(time * 6.0)
          : 0.26 + 0.06 * Math.sin(time * 2.0);
      sigilRing.rotation.z = time * 0.45;

      flowerSeeds.forEach((f, i) => {
        if (f.airborne) {
          const lift = kind === 'poem' ? 1.7 : 1.0;
          const cyc = ((time * 0.22 * lift + f.ph) % 1 + 1) % 1;
          const a = f.a + time * 0.35;
          const rad = 5.5 + cyc * 9.5;
          const sc = Math.sin(Math.PI * cyc) * (kind === 'poem' ? 1.35 : 0.85);
          blossoms.setMatrixAt(
            i,
            composeM4(Math.cos(a) * rad, 1.2 + cyc * 7.2, 2.0 + Math.sin(a) * rad, sc, sc * 0.5, sc, a, time * 2, a)
          );
        } else {
          const fx = Math.cos(f.a) * f.r;
          const fz = -0.8 + Math.sin(f.a) * f.r;
          const sway = Math.sin(time * 2.4 + f.ph) * 0.08;
          blossoms.setMatrixAt(i, composeM4(fx + sway, 0.76, fz, 1.15, 0.7, 1.15, 0, f.a, 0));
        }
      });
      blossoms.instanceMatrix.needsUpdate = true;
    }

    return { group, stage, update };
  }

  const BUILDERS = {
    'island-1': buildIsland1,
    'island-2': buildIsland2,
    'island-3': buildIsland3,
    'island-4': buildIsland4,
    'island-5': buildIsland5,
    'island-6': buildIsland6,
    clinic: buildClinic,
    forge: buildForge,
  };

  function ensureMounted(destKey) {
    if (!Object.hasOwn(BUILDERS, destKey)) return null;
    if (!mounted.has(destKey)) {
      const built = BUILDERS[destKey](stageSpecs[destKey]);
      built.group.visible = false;
      rootGroup.add(built.group);
      mounted.set(destKey, built);
    }
    return mounted.get(destKey);
  }

  function setActiveDiorama(destKey) {
    if (destKey == null || !Object.hasOwn(BUILDERS, destKey)) {
      mounted.forEach(entry => {
        entry.group.visible = false;
      });
      activeKey = null;
      return null;
    }
    const target = ensureMounted(destKey);
    mounted.forEach((entry, k) => {
      entry.group.visible = k === destKey;
    });
    activeKey = destKey;
    return target ? target.stage : null;
  }

  function update(dt, time, telemetry = {}) {
    if (!activeKey) return;
    const entry = mounted.get(activeKey);
    if (!entry) return;
    const safeDt = Number.isFinite(dt) ? clamp(dt, 0, 0.1) : 0.016;
    const safeTime = Number.isFinite(time) ? time : 0;
    const safeTel = telemetry && typeof telemetry === 'object' ? telemetry : {};
    entry.update(safeDt, safeTime, safeTel);
  }

  function getDioramaStage(destKey = activeKey) {
    const k = destKey && Object.hasOwn(stageSpecs, destKey) ? destKey : 'island-1';
    const s = stageSpecs[k];
    return {
      shipPose: { ...s.shipPose },
      camPreset: { ...s.camPreset },
      terrainHeight: s.terrainHeight,
      dropTargets: s.dropTargets.map(t => ({
        id: t.id,
        labelZh: t.labelZh,
        labelEn: t.labelEn,
        worldPos: t.worldPos.clone(),
      })),
    };
  }

  function setLabelsVisible(visible) {
    labelsVisible = Boolean(visible);
    for (const sp of allLabels) {
      sp.visible = labelsVisible;
    }
  }

  function setFallbackOutlines(enabled) {
    fallbackOutlinesEnabled = Boolean(enabled);
    for (const rec of outlineTargets) {
      if (fallbackOutlinesEnabled && !rec.mesh) {
        rec.mesh = buildSmoothInkHullMesh(rec.mergedGeo, rec.thickness);
        rec.parentGroup.add(rec.mesh);
      }
      if (rec.mesh) {
        rec.mesh.visible = fallbackOutlinesEnabled;
      }
    }
  }

  function getActiveKey() {
    return activeKey;
  }

  function dispose() {
    mounted.clear();
    allLabels.length = 0;
    outlineTargets.length = 0;
    activeKey = null;
    if (rootGroup.parent) {
      rootGroup.parent.remove(rootGroup);
    }
    ownedGeos.forEach(g => {
      if (g && typeof g.dispose === 'function') g.dispose();
    });
    ownedMats.forEach(m => {
      if (m && typeof m.dispose === 'function') m.dispose();
    });
    ownedTexs.forEach(t => {
      if (t && typeof t.dispose === 'function') t.dispose();
    });
    ownedGeos.clear();
    ownedMats.clear();
    ownedTexs.clear();
  }

  return {
    setActiveDiorama,
    update,
    getDioramaStage,
    setLabelsVisible,
    setFallbackOutlines,
    getActiveKey,
    dispose,
  };
}
