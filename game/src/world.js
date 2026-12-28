// 高地世界：天空/极光、地形、远山、云海、字堡、锅炉房、星火落点、云海星环、粒子母体
import * as THREE from '../vendor/three/three.module.js';
import { TOKENS, RINGS, PICKUP_POINTS, RING_Z, pipsFor } from './data.js';
import {
  batchTrim, makeTextSprite, makeGlowSprite, makeBadgeSprite, makeFlameSprite, makeStarGeometry, glowTexture, retextSprite, makeContactShadow,
  toonMaterial, paintMaterial, makeStuccoTex, makeShingleTex, makeWoodTex, makeCopperTex, makeMeadowTex, makeBalloonTex, addInkOutline, makeGableGeometry, makeHangingLantern,
} from './helpers.js';
import { createPastoralFlight } from './fx.js';
import * as island1Glb from './assets/island1-glb.js';

const CIRCLED_NUMS = ['①', '②', '③', '④', '⑤', '⑥'];
function formatTokenBannerTitle(num, rawTitle) {
  const clean = String(rawTitle ?? '').trim();
  const badge = CIRCLED_NUMS[(Number(num) || 1) - 1] || '';
  if (!badge || !clean) return clean;
  if (CIRCLED_NUMS.some(prefix => clean.startsWith(prefix))) return clean;
  return badge + ' ' + clean;
}

const ISLAND1_BATCH_SPECS = {
  stone: { roughness: 0.82, metalness: 0.04 },
  timber: { roughness: 0.74, metalness: 0.03 },
  timberStucco: { roughness: 0.76, metalness: 0.04 },
  roof: { roughness: 0.62, metalness: 0.08 },
  roofTile: { roughness: 0.62, metalness: 0.08 },
  metal: { roughness: 0.30, metalness: 0.80, envMapIntensity: 1.36 },
  brass: { roughness: 0.28, metalness: 0.84, envMapIntensity: 1.38 },
  copper: { roughness: 0.34, metalness: 0.78, envMapIntensity: 1.28 },
  iron: { roughness: 0.45, metalness: 0.70, envMapIntensity: 1.16 },
  foliage: { roughness: 0.75, metalness: 0.02 },
  crystal: { roughness: 0.18, metalness: 0.12, emissive: 0x6ad8d0, emissiveIntensity: 0.30 },
  ember: { roughness: 0.50, metalness: 0.05, emissive: 0xff8c32, emissiveIntensity: 1.22 },
  cloth: { roughness: 0.70, metalness: 0.02, side: THREE.DoubleSide },
};

const island1GeoCache = new Map();
function decodeBase64Bytes(str) {
  if (typeof atob === 'function') {
    const raw = atob(str);
    const out = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
    return out;
  }
  return new Uint8Array(Buffer.from(str, 'base64'));
}

function getDecodedIsland1Geometries(modelKey) {
  if (island1GeoCache.has(modelKey)) return island1GeoCache.get(modelKey);
  const meshesRoot = island1Glb?.island1Meshes || island1Glb?.default?.island1Meshes;
  const rawEntry = meshesRoot?.[modelKey];
  const batchMap = rawEntry?.staticBatches || rawEntry?.batches || rawEntry;
  if (!batchMap || typeof batchMap !== 'object') {
    island1GeoCache.set(modelKey, null);
    return null;
  }
  const posScale = Number(rawEntry?.positionScale || island1Glb?.POSITION_SCALE) || 1024;
  const isSrgbBytes = island1Glb?.COLOR_SPACE === 'srgb' || island1Glb?.VERTEX_COLOR_SRGB === true;
  const decoded = [];
  for (const [batchName, pair] of Object.entries(batchMap)) {
    if (!Array.isArray(pair) || pair.length < 2 || typeof pair[0] !== 'string' || typeof pair[1] !== 'string') continue;
    const vBytes = decodeBase64Bytes(pair[0]);
    const iBytes = decodeBase64Bytes(pair[1]);
    if (vBytes.length < 12 || iBytes.length < 6) continue;
    const iView = new DataView(iBytes.buffer, iBytes.byteOffset, iBytes.byteLength);
    const indices = new Uint16Array(iBytes.byteLength >> 1);
    let maxIdx = 0;
    for (let i = 0; i < indices.length; i++) {
      const idx = iView.getUint16(i * 2, true);
      indices[i] = idx;
      if (idx > maxIdx) maxIdx = idx;
    }
    const minVerts = maxIdx + 1;
    const stride = (vBytes.byteLength === minVerts * 12 || (vBytes.byteLength % 12 === 0 && vBytes.byteLength !== minVerts * 15))
      ? 12
      : (vBytes.byteLength % 15 === 0 ? 15 : 12);
    const vertCount = Math.floor(vBytes.byteLength / stride);
    if (vertCount < minVerts) continue;
    const vView = new DataView(vBytes.buffer, vBytes.byteOffset, vBytes.byteLength);
    const positions = new Float32Array(vertCount * 3);
    const normals = new Int8Array(vertCount * 3);
    const colors = new Uint8Array(vertCount * 3);
    for (let v = 0, off = 0; v < vertCount; v++, off += stride) {
      const b = v * 3;
      positions[b] = vView.getInt16(off, true) / posScale;
      positions[b + 1] = vView.getInt16(off + 2, true) / posScale;
      positions[b + 2] = vView.getInt16(off + 4, true) / posScale;
      normals[b] = vView.getInt8(off + 6);
      normals[b + 1] = vView.getInt8(off + 7);
      normals[b + 2] = vView.getInt8(off + 8);
      for (let c = 0; c < 3; c++) {
        const rawC = vView.getUint8(off + 9 + c);
        if (isSrgbBytes) {
          const t = rawC / 255;
          const lin = t <= 0.04045 ? t / 12.92 : Math.pow((t + 0.055) / 1.055, 2.4);
          colors[b + c] = Math.max(0, Math.min(255, Math.round(lin * 255)));
        } else {
          colors[b + c] = rawC;
        }
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3, true));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3, true));
    geometry.setIndex(new THREE.BufferAttribute(indices, 1));
    geometry.computeBoundingSphere();
    decoded.push({ batchName, geometry });
  }
  const result = decoded.length > 0 ? decoded : null;
  island1GeoCache.set(modelKey, result);
  return result;
}

function buildIsland1AssetGroup(modelKey, { roofColor = null, accentColor = null } = {}) {
  const batches = getDecodedIsland1Geometries(modelKey);
  if (!batches) return null;
  const root = new THREE.Group();
  root.name = 'blender-' + modelKey;
  let primaryBodyMat = null;
  let primaryRoofMat = null;
  for (const { batchName, geometry } of batches) {
    const spec = ISLAND1_BATCH_SPECS[batchName] || ISLAND1_BATCH_SPECS.stone;
    const matOpts = { color: 0xffffff, vertexColors: true, ...spec };
    if ((batchName === 'roof' || batchName === 'roofTile') && roofColor != null) {
      matOpts.color = new THREE.Color(0xffffff).lerp(new THREE.Color(roofColor), 0.78);
    } else if (batchName === 'crystal' && accentColor != null) {
      matOpts.color = new THREE.Color(0xffffff).lerp(new THREE.Color(accentColor), 0.55);
      matOpts.emissive = new THREE.Color(accentColor);
      matOpts.emissiveIntensity = 0.36;
    }
    const mat = new THREE.MeshStandardMaterial(matOpts);
    if (batchName === 'timber' || batchName === 'timberStucco') primaryBodyMat = mat;
    if (batchName === 'roof' || batchName === 'roofTile') primaryRoofMat = mat;
    const mesh = new THREE.Mesh(geometry, mat);
    mesh.name = modelKey + '-' + batchName;
    mesh.castShadow = batchName !== 'ember' && batchName !== 'crystal';
    mesh.receiveShadow = true;
    mesh.layers.enable(1);
    root.add(mesh);
  }
  return { root, bodyMat: primaryBodyMat, roofMat: primaryRoofMat };
}

function std(color, opts = {}) {
  return new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.9, metalness: 0.03 }, opts));
}
function box(w, h, d, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  return m;
}
function cyl(rt, rb, h, seg, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
  m.position.set(x, y, z);
  return m;
}
function cone(r, h, seg, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, seg), mat);
  m.position.set(x, y, z);
  return m;
}
function sphere(r, mat, x = 0, y = 0, z = 0, ws = 16, hs = 12) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, ws, hs), mat);
  m.position.set(x, y, z);
  return m;
}
function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}
function smoothstep(a, b, x) {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}
function lcg(seed) {
  let s = seed >>> 0;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
}
function hex(n) { return '#' + n.toString(16).padStart(6, '0'); }
const TOKEN_BADGE_SIZE = 0.82;
const LAKE_LEVEL = -0.28;

function smin(a, b, k = 5.0) {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}
function smax(a, b, k = 3.2) {
  return -smin(-a, -b, k);
}

function lakeSDF(x, z) {
  const d1 = (Math.hypot((x + 45.5) / 18.0, (z + 3.0) / 24.0) - 1.0) * 18.0;
  const creekX = -28.0 - 2.2 * Math.sin((z + 8.0) * 0.09);
  const d2 = Math.abs(x - creekX) - 2.15 + Math.max(0.0, Math.abs(z - 1.0) - 19.0) * 0.9;
  const d3 = (Math.hypot((x + 23.5) / 16.5, (z - 22.0) / 10.5) - 1.0) * 11.5;
  const d4 = (Math.hypot((x + 54.0) / 22.0, (z + 37.0) / 15.0) - 1.0) * 16.0;
  const d = smin(smin(d1, d2, 4.2), smin(d3, d4, 5.5), 5.0);
  const capeMill = 5.4 - Math.hypot(x + 38.0, z + 22.0);
  const capeTok0 = 5.2 - Math.hypot(x + 21.0, z + 13.0);
  return smax(d, Math.max(capeMill, capeTok0), 3.2);
}

function terrainH(x, z) {
  const r = Math.hypot(x, z);
  const hills = 2.35 * Math.sin(x * 0.076 + 1.3) * Math.cos(z * 0.061)
    + 0.72 * Math.sin(x * 0.135 + z * 0.145);
  const meadowRoll = smoothstep(10.5, 34.0, r) * (0.36 * Math.sin(x * 0.09 - z * 0.07) + 0.22 * Math.cos(z * 0.11));
  const height = meadowRoll + smoothstep(41, 75, r) * (1.25 + hills) * (1 - smoothstep(94, 136, r) * 0.72);
  const sdf = lakeSDF(x, z);
  const shore = smoothstep(-0.35, 1.85, sdf);
  const bed = -1.95 * (1 - smoothstep(-6.5, 0.45, sdf));
  return height * shore + bed * (1 - shore * 0.82);
}

export function createWorld(scene, renderer) {
  const rand = lcg(20261224);
  const instancePose = new THREE.Object3D();
  const instanceColor = new THREE.Color();
  const island1Props = new THREE.Group();
  island1Props.name = 'island-1-word-props';
  const groundRealmGroup = new THREE.Group();
  groundRealmGroup.name = 'island-1-ground';
  groundRealmGroup.add(island1Props);
  scene.add(groundRealmGroup);
  let surfaceCollider = null;
  let labelsVisible = true;
  let atmosphereMood = 'auto';

  function setIsland1PropsVisible(visible) { island1Props.visible = !!visible; }
  function setSurfaceCollider(fn) { surfaceCollider = typeof fn === 'function' ? fn : null; }

  function instances(geo, mat, spots) {
    const mesh = new THREE.InstancedMesh(geo, mat, spots.length);
    spots.forEach(([x, y, z, sx, sy, sz, yaw = 0, color], i) => {
      instancePose.position.set(x, y, z);
      instancePose.scale.set(sx, sy, sz);
      instancePose.rotation.set(0, yaw, 0);
      instancePose.updateMatrix();
      mesh.setMatrixAt(i, instancePose.matrix);
      if (color != null) mesh.setColorAt(i, instanceColor.set(color));
    });
    return mesh;
  }
  let auroraCur = 0, auroraTarget = 0;

  // ============ 天空（纯线性辐射度输出，根治双重 Gamma 发白） ============
  const skySunDir = new THREE.Vector3(-0.38, 0.34, -0.86).normalize();
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: true, toneMapped: true,
    uniforms: {
      uTime: { value: 0 }, uAurora: { value: 0 },
      uHorizon: { value: new THREE.Vector3(0.74, 0.87, 0.96) }, uDusk: { value: new THREE.Vector3(0.45, 0.72, 0.92) },
      uMid: { value: new THREE.Vector3(0.24, 0.54, 0.84) }, uTop: { value: new THREE.Vector3(0.14, 0.38, 0.71) },
      uHaze: { value: new THREE.Vector3(0.84, 0.92, 0.98) }, uBelt: { value: new THREE.Vector3(0.56, 0.76, 0.93) },
      uSunDir: { value: skySunDir },
      uSun: { value: 1 }, uSunDisc: { value: 0.35 }, uRays: { value: 0.14 }, uNight: { value: 0 }, uStormFlash: { value: 0 },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vDir = wp.xyz - cameraPosition;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: `
      uniform float uTime, uAurora, uSun, uSunDisc, uRays, uNight, uStormFlash;
      uniform vec3 uHorizon, uDusk, uMid, uTop, uHaze, uBelt, uSunDir;
      varying vec3 vDir;
      vec3 toLin(vec3 c) { return pow(max(c, vec3(0.0)), vec3(2.2)); }
      float curtain(float e, float c, float lo, float hi) {
        return e < c ? exp(-pow((c - e) / lo, 2.0)) : exp(-(e - c) / hi);
      }
      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, -0.18, 1.0);
        // 压缩地平线浅雾带宽度，让常规平视镜头上半屏直接呈现清澈深邃的钴蓝/晚霞/星夜天穹
        float arch = sign(h) * pow(abs(h), 0.72) + max(0.0, h + 0.04) * 0.65 * uNight;
        vec3 cHor = toLin(uHorizon);
        vec3 cDusk = toLin(uDusk);
        vec3 cMid = toLin(uMid);
        vec3 cTop = toLin(uTop);
        vec3 col = mix(cHor, cDusk, smoothstep(-0.06, 0.075, arch));
        col = mix(col, cMid, smoothstep(0.045, 0.21, arch));
        col = mix(col, cTop, smoothstep(0.16, 0.52, arch));

        vec3 sunDir = normalize(uSunDir);
        float sd = max(dot(d, sunDir), 0.0);
        col += toLin(vec3(1.0, 0.85, 0.56)) * pow(sd, 14.0) * 0.28 * uSun;
        float disc = smoothstep(0.9980, 0.99945, sd);
        col += toLin(vec3(1.0, 0.95, 0.84)) * (pow(sd, 240.0) * 0.92 + disc * 1.75 * uSunDisc) * uSun;

        float rayAngle = atan(d.y - sunDir.y, d.x - sunDir.x + 0.001);
        float raysA = pow(0.5 + 0.5 * sin(rayAngle * 7.0 + sin(rayAngle * 3.0 + uTime * 0.05) * 0.9), 4.0);
        float raysB = pow(0.5 + 0.5 * sin(rayAngle * 13.0 - 0.8), 6.0);
        float softRays = raysA * 0.68 + raysB * 0.32;
        col += toLin(vec3(1.0, 0.86, 0.54)) * softRays * pow(sd, 6.5) * 0.28 * uRays;

        float haze = exp(-pow((h - 0.018) * 16.0, 2.0));
        col = mix(col, toLin(uHaze), haze * (0.06 + 0.14 * pow(sd, 3.0)));
        float belt = exp(-pow((h - 0.09) * 11.0, 2.0));
        col = mix(col, toLin(uBelt), belt * 0.06);

        // 星夜银河微光带
        if (uNight > 0.05) {
          float mwCoord = d.x * 0.62 + d.y * 0.58 - d.z * 0.52;
          float mwBand = exp(-pow(mwCoord * 3.8, 2.0)) * smoothstep(0.05, 0.35, h);
          float mwDust = 0.6 + 0.4 * sin(d.x * 19.0 + d.z * 13.0) * cos(d.y * 23.0 - d.x * 11.0);
          col += vec3(0.024, 0.046, 0.095) * mwBand * mwDust * uNight;
        }

        if (uAurora > 0.001) {
          float el = d.y;
          float w = sin(d.x * 4.5 + d.z * 1.8 + uTime * 0.42) * 0.05 + sin(d.x * 8.5 - d.z * 2.6 - uTime * 0.27) * 0.022;
          float fold = sin(d.x * 22.0 + d.z * 6.0 + uTime * 0.8 + sin(d.x * 5.0 + uTime * 0.25) * 2.4);
          float silk = 0.72 + 0.28 * sin(d.x * 61.0 - d.z * 13.0 - uTime * 1.3 + fold * 1.5);
          float aRays = 0.6 + 0.4 * fold;
          float b1 = curtain(el, 0.078 + w * 0.62, 0.011, 0.046);
          float b2 = curtain(el, 0.141 + w * 0.88, 0.012, 0.049);
          float b3 = curtain(el, 0.222 + w * 1.12, 0.017, 0.081);
          float gold = 0.6 + 0.4 * sin(d.x * 17.0 + d.z * 4.0 - uTime * 0.6);
          col = mix(col, toLin(vec3(0.15, 0.96, 0.66)), b1 * aRays * silk * 0.78 * uAurora);
          col = mix(col, toLin(vec3(1.0, 0.78, 0.36)), b2 * gold * silk * 0.66 * uAurora);
          col = mix(col, toLin(vec3(0.70, 0.46, 0.98)), b3 * (0.55 + 0.45 * sin(d.x * 26.0 - d.z * 7.0 - uTime * 0.7 + 1.7)) * 0.68 * uAurora);
          float glow = smoothstep(0.02, 0.24, el) * (1.0 - smoothstep(0.42, 0.85, el));
          col += vec3(0.018, 0.11, 0.09) * glow * uAurora * (0.65 + 0.35 * sin(d.x * 12.0 + uTime * 0.45));
        }
        if (uStormFlash > 0.01) {
          vec3 boltCenter = normalize(vec3(-0.34, 0.30, -0.89));
          float flash = pow(max(0.0, dot(d, boltCenter)), 5.0);
          float sheet = exp(-pow((h - 0.19) * 5.2, 2.0)) * (0.55 + 0.45 * sin(d.x * 11.0 + 1.4));
          // 云层间蜿蜒闪电亮脉
          float bx = (d.x / max(abs(d.z), 0.25)) + 0.38;
          float jag = 0.032 * sin(h * 46.0) + 0.016 * sin(h * 112.0 + 1.7) + 0.008 * cos(h * 210.0);
          float trunk = exp(-pow((bx - jag) * 58.0, 2.0)) * smoothstep(0.05, 0.14, h) * (1.0 - smoothstep(0.34, 0.44, h));
          float branch = exp(-pow((bx - jag - (0.26 - h) * 0.65) * 75.0, 2.0)) * smoothstep(0.11, 0.17, h) * (1.0 - smoothstep(0.24, 0.28, h));
          col += vec3(0.38, 0.52, 1.15) * uStormFlash * (0.18 + 0.85 * flash + 0.42 * sheet);
          col += vec3(1.85, 2.05, 2.65) * uStormFlash * (trunk + branch * 0.75);
        }

        gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  skyMat.userData.tcSkipGeometry = true;
  const sky = new THREE.Mesh(new THREE.SphereGeometry(430, 48, 32), skyMat);
  sky.frustumCulled = false;
  // Draw the sky after solid terrain so depth rejects covered sky fragments.
  sky.renderOrder = 10;
  scene.add(sky);

  // 繁星天穹（1380 颗冷暖双色闪烁星点，线性 HDR 输出）
  const STAR_COUNT = 1380;
  const starPos = new Float32Array(STAR_COUNT * 3);
  const starTwinkle = new Float32Array(STAR_COUNT);
  const starTint = new Float32Array(STAR_COUNT * 3);
  const starPalette = [[0.72, 0.84, 1.0], [1.0, 0.93, 0.78], [0.88, 0.94, 1.0], [0.64, 0.92, 0.96]];
  for (let i = 0; i < STAR_COUNT; i++) {
    const az = rand() * Math.PI * 2;
    const el = Math.asin(0.03 + rand() * 0.96);
    const R = 330 + rand() * 44;
    starTwinkle[i] = rand() * 8 + (i % 6 === 0 ? 9.5 : 0);
    starPos[i * 3] = Math.cos(el) * Math.cos(az) * R;
    starPos[i * 3 + 1] = Math.sin(el) * R;
    starPos[i * 3 + 2] = Math.cos(el) * Math.sin(az) * R;
    const c = starPalette[i % starPalette.length];
    starTint[i * 3] = c[0]; starTint[i * 3 + 1] = c[1]; starTint[i * 3 + 2] = c[2];
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  starGeo.setAttribute('twinkle', new THREE.BufferAttribute(starTwinkle, 1));
  starGeo.setAttribute('tint', new THREE.BufferAttribute(starTint, 3));
  const stars = new THREE.Points(starGeo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: true,
    uniforms: { uTime: { value: 0 }, uOpacity: { value: 0 } },
    vertexShader: `
      uniform float uTime; attribute float twinkle; attribute vec3 tint;
      varying float shine; varying vec3 vTint;
      void main() {
        vTint = tint;
        bool hero = twinkle > 8.5;
        shine = (0.52 + 0.48 * sin(uTime * (hero ? 2.1 : 1.35) + twinkle)) * (hero ? 1.35 : 0.68);
        gl_PointSize = (hero ? 2.4 : 1.45) + shine * (hero ? 3.2 : 2.1);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform float uOpacity; varying float shine; varying vec3 vTint;
      void main() {
        float d = 2.0 * length(gl_PointCoord - 0.5);
        float core = max(0.0, 1.0 - d);
        vec3 lin = pow(vTint, vec3(2.2)) * (1.35 * core * core);
        gl_FragColor = vec4(lin, core * core * shine * uOpacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  stars.material.userData.tcAtmosphere = true;
  stars.frustumCulled = false;
  stars.renderOrder = -9;
  scene.add(stars);

  // 精致弯月（解析月相遮罩 + 柔和银蓝月晕，不再是实心圆饼）
  const moonMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: true, fog: false,
    uniforms: { uOpacity: { value: 0 }, uPhaseOffset: { value: new THREE.Vector2(0.36, 0.20) } },
    vertexShader: `
      varying vec2 vUv;
      void main() { vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform float uOpacity; uniform vec2 uPhaseOffset; varying vec2 vUv;
      void main() {
        float r = length(vUv);
        if (r > 1.0) discard;
        float outer = 1.0 - smoothstep(0.92, 1.0, r);
        float shadowDist = length(vUv - uPhaseOffset);
        float crescent = smoothstep(0.76, 0.86, shadowDist);
        float earthshine = 0.035 * (1.0 - crescent);
        vec3 litCol = vec3(1.45, 1.34, 1.06) * (crescent + earthshine);
        float alpha = outer * clamp(crescent * 0.96 + 0.07, 0.0, 1.0) * uOpacity;
        gl_FragColor = vec4(litCol, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  moonMat.userData.tcAtmosphere = true;
  const moon = new THREE.Mesh(new THREE.PlaneGeometry(25, 25), moonMat);
  moon.position.set(-76, 92, -268);
  moon.lookAt(0, 24, 0);
  moon.renderOrder = -8;
  scene.add(moon);
  const moonGlow = makeGlowSprite(0xcfe4ff, 88, 0.42);
  moonGlow.position.copy(moon.position);
  moonGlow.renderOrder = -7;
  scene.add(moonGlow);

  // 星夜划过天际的发光拖尾流星（每隔数秒自动触发，带流光渐变长尾）
  const meteorGeo = new THREE.PlaneGeometry(1, 1, 20, 1);
  const meteorMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: true,
    uniforms: { uOpacity: { value: 0 } },
    vertexShader: `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform float uOpacity; varying vec2 vUv;
      void main() {
        // vUv.x: 0 = 尾端, 1 = 流星头部
        float across = 1.0 - abs(vUv.y - 0.5) * 2.0;
        float taper = mix(0.08, 1.0, pow(vUv.x, 1.8));
        float core = pow(clamp(across / max(taper, 0.06), 0.0, 1.0), 2.4);
        float along = pow(vUv.x, 2.3) * smoothstep(0.0, 0.12, vUv.x);
        float headSpark = exp(-pow((1.0 - vUv.x) * 22.0, 2.0)) * pow(max(across, 0.0), 1.5);
        vec3 col = mix(vec3(0.28, 0.62, 1.25), vec3(1.9, 1.82, 1.55), pow(vUv.x, 1.6)) + vec3(2.2, 2.1, 1.9) * headSpark;
        float a = clamp((core * along + headSpark * 0.9) * uOpacity, 0.0, 1.0);
        if (a < 0.004) discard;
        gl_FragColor = vec4(col, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  meteorMat.userData.tcAtmosphere = true;
  const shootingStar = new THREE.Mesh(meteorGeo, meteorMat);
  shootingStar.scale.set(78, 2.6, 1);
  shootingStar.renderOrder = -7;
  shootingStar.visible = false;
  shootingStar.frustumCulled = false;
  scene.add(shootingStar);
  const meteorHeadGlow = makeGlowSprite(0xe8f4ff, 12, 0);
  meteorHeadGlow.renderOrder = -6;
  meteorHeadGlow.visible = false;
  scene.add(meteorHeadGlow);
  const meteorState = {
    timer: 0.85,
    duration: 1.55,
    cooldown: 3.4,
    active: false,
    progress: 0,
    start: new THREE.Vector3(-148, 126, -245),
    end: new THREE.Vector3(24, 82, -255),
  };

  function spawnShootingStar(deterministicSlot = -1) {
    const slot = deterministicSlot >= 0 ? deterministicSlot : rand();
    const sx = -155 + slot * 120;
    const sy = 116 + (rand() * 26);
    const sz = -245 - rand() * 35;
    meteorState.start.set(sx, sy, sz);
    meteorState.end.set(sx + 115 + rand() * 45, sy - 34 - rand() * 16, sz - 8);
    meteorState.progress = 0;
    meteorState.duration = 1.35 + rand() * 0.45;
    meteorState.active = true;
  }

  // 极光丝带（终章，纯线性输出）
  const ribbonDefs = [
    { x: 0, y: 58, z: -128, w: 230, h: 32, a: [0.16, 1.0, 0.7], b: [0.3, 0.8, 1.0], ph: 0.0, f: 0.6 },
    { x: -30, y: 70, z: -146, w: 250, h: 26, a: [1.0, 0.8, 0.38], b: [0.78, 0.6, 1.0], ph: 2.1, f: 0.42 },
    { x: 34, y: 64, z: -158, w: 210, h: 26, a: [0.66, 0.52, 1.0], b: [0.95, 0.62, 0.95], ph: 4.2, f: 0.46 },
  ];
  const ribbons = ribbonDefs.map(d => {
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: true,
      uniforms: {
        uTime: { value: 0 }, uOpacity: { value: 0 }, uPhase: { value: d.ph },
        uColorA: { value: new THREE.Color(...d.a) }, uColorB: { value: new THREE.Color(...d.b) },
      },
      vertexShader: `
        uniform float uTime; uniform float uPhase; varying vec2 vUv;
        void main() {
          vUv = uv;
          vec3 p = position;
          p.y += sin(p.x * 0.055 + uTime * 0.55 + uPhase) * 5.0 + sin(p.x * 0.12 - uTime * 0.4 + uPhase * 2.0) * 2.2;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: `
        uniform float uOpacity; uniform float uTime; uniform float uPhase;
        uniform vec3 uColorA; uniform vec3 uColorB; varying vec2 vUv;
        void main() {
          float edge = smoothstep(0.0, 0.14, vUv.y) * (1.0 - smoothstep(0.4, 1.0, vUv.y));
          float rays = 0.55 + 0.45 * sin(vUv.x * 74.0 + uTime * 1.05 + uPhase * 3.0 + sin(vUv.x * 11.0 + uPhase) * 2.0);
          float rays2 = 0.6 + 0.4 * sin(vUv.x * 31.0 - uTime * 0.7 + uPhase);
          float fadeX = smoothstep(0.0, 0.16, vUv.x) * (1.0 - smoothstep(0.84, 1.0, vUv.x));
          float a = edge * rays * rays2 * fadeX * uOpacity;
          vec3 col = pow(mix(uColorA, uColorB, smoothstep(0.2, 0.8, vUv.y)), vec3(2.2));
          float sheen = pow(0.5 + 0.5 * sin(vUv.x * 18.0 + uTime * 0.6 + uPhase + sin(vUv.x * 5.0) * 1.2), 6.0);
          col += vec3(0.95, 0.90, 0.78) * sheen * 0.32;
          gl_FragColor = vec4(col * 1.2, a * (0.85 + sheen * 0.3));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    mat.userData.tcAtmosphere = true;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(d.w, d.h, 72, 1), mat);
    mesh.position.set(d.x, d.y, d.z);
    mesh.renderOrder = -6;
    scene.add(mesh);
    return { mesh, mat, factor: d.f };
  });

  // ============ 灯光、清透远景雾与程序化四时段 PMREM 环境反射 IBL ============
  scene.fog = new THREE.FogExp2(0xc4e2f8, 0.00135);
  const hemi = new THREE.HemisphereLight(0x529af5, 0xdba96e, 1.56);
  scene.add(hemi);
  const sunLight = new THREE.DirectionalLight(0xffe4ab, 3.06);
  sunLight.name = 'meadow-key-light';
  sunLight.position.set(-48, 50, 42);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.setScalar(2048);
  Object.assign(sunLight.shadow.camera, { left: -34, right: 34, bottom: -34, top: 34, near: 3, far: 176 });
  sunLight.shadow.camera.updateProjectionMatrix();
  sunLight.shadow.bias = -0.00015;
  sunLight.shadow.normalBias = 0.036;
  sunLight.shadow.radius = 2.4;
  sunLight.shadow.intensity = 0.92;
  scene.add(sunLight, sunLight.target);
  const rimLight = new THREE.DirectionalLight(0xffcf7e, 1.22);
  rimLight.position.set(-38, 36, -62);
  scene.add(rimLight);
  const sunlight = sunLight.position.clone().normalize();
  const dappleStrength = { value: 0.52 };
  scene.userData.tcLighting = {
    sun: sunLight, rays: skyMat.uniforms.uRays, rayDirection: skySunDir,
  };

  // 程序化 PMREM 环境贴图烘焙器（为船身黄铜齿轮/紫铜锅炉/铸铁提供真实冷天光+暖阳光金属反射）
  let pmremGen = null;
  let activeEnvRT = null;
  let lastEnvKey = '';
  const iblScene = new THREE.Scene();
  const iblMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, toneMapped: false,
    uniforms: {
      uTop: { value: new THREE.Color(0x2d6fb8) },
      uHorizon: { value: new THREE.Color(0xc4e3f7) },
      uGround: { value: new THREE.Color(0x528249) },
      uSunCol: { value: new THREE.Color(0xfff0cc) },
      uSunDir: { value: new THREE.Vector3(-0.38, 0.42, -0.82).normalize() },
      uSunStrength: { value: 1.4 },
    },
    vertexShader: `
      varying vec3 vWorld;
      void main() {
        vWorld = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 uTop, uHorizon, uGround, uSunCol, uSunDir;
      uniform float uSunStrength;
      varying vec3 vWorld;
      void main() {
        vec3 d = normalize(vWorld);
        vec3 sky = mix(uHorizon, uTop, smoothstep(0.0, 0.68, max(d.y, 0.0)));
        float ridge = 0.08 + 0.06 * sin(d.x * 7.0) * cos(d.z * 5.0);
        vec3 mountain = mix(uHorizon * 0.72, vec3(0.75, 0.84, 0.94), smoothstep(0.02, ridge, d.y));
        vec3 col = d.y >= 0.0 ? mix(mountain, sky, smoothstep(0.0, ridge + 0.08, d.y))
                              : mix(uHorizon * 0.52, uGround, smoothstep(0.0, 0.42, -d.y));
        float sd = max(dot(d, normalize(uSunDir)), 0.0);
        col += uSunCol * (pow(sd, 12.0) * 0.45 + pow(sd, 96.0) * 2.2) * uSunStrength;
        gl_FragColor = vec4(max(col, vec3(0.004)), 1.0);
      }`,
  });
  iblScene.add(new THREE.Mesh(new THREE.SphereGeometry(12, 32, 16), iblMat));

  function updateEnvironmentIBL(key, { topHex, horizonHex, groundHex, sunHex, sunStrength = 1.35 }) {
    if (!renderer || key === lastEnvKey) return;
    const prevTone = renderer.toneMapping;
    try {
      pmremGen ??= new THREE.PMREMGenerator(renderer);
      iblMat.uniforms.uTop.value.setHex(topHex);
      iblMat.uniforms.uHorizon.value.setHex(horizonHex);
      iblMat.uniforms.uGround.value.setHex(groundHex);
      iblMat.uniforms.uSunCol.value.setHex(sunHex);
      iblMat.uniforms.uSunDir.value.copy(skySunDir);
      iblMat.uniforms.uSunStrength.value = sunStrength;
      renderer.toneMapping = THREE.NoToneMapping;
      const nextRT = pmremGen.fromScene(iblScene, 0.03);
      lastEnvKey = key;
      const prevRT = activeEnvRT;
      activeEnvRT = nextRT;
      scene.environment = nextRT.texture;
      scene.environmentIntensity = 0.95;
      prevRT?.dispose();
    } catch (error) {
      console.warn('Sky reflection unavailable', error);
    } finally {
      renderer.toneMapping = prevTone;
    }
  }

  // ============ 地形 ============
  const T_SIZE = 260, T_SEG = 136;
  const tGeo = new THREE.PlaneGeometry(T_SIZE, T_SIZE, T_SEG, T_SEG);
  tGeo.rotateX(-Math.PI / 2);
  const tp = tGeo.attributes.position, uv = tGeo.attributes.uv;
  const tmpC = new THREE.Color();
  function meadowUV(v) {
    const d = Math.abs(v);
    return 0.5 + Math.sign(v) * (d <= 56 ? d / 120 : 56 / 120 + (d - 56) / 1350);
  }
  for (let i = 0; i < tp.count; i++) {
    const x = tp.getX(i), z = tp.getZ(i);
    tp.setY(i, terrainH(x, z));
    uv.setXY(i, meadowUV(x), meadowUV(-z));
  }
  tGeo.computeVertexNormals();
  const meadowTime = { value: 0 };
  const windGust = { value: 1.0 };
  const shipGroundPos = { value: new THREE.Vector3(0, -50, 0) };
  const meadowTint = { value: new THREE.Color(0x58a84a) };
  const meadowMat = paintMaterial(toonMaterial({ map: makeMeadowTex() }), 'cloud-dapple-v7', shader => {
    shader.uniforms.uMeadowTime = meadowTime;
    shader.uniforms.uSunDirection = { value: sunlight };
    shader.uniforms.uDapple = dappleStrength;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMeadow;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMeadow = (modelMatrix * vec4(position, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float uMeadowTime, uDapple;
        uniform vec3 uSunDirection;
        varying vec3 vMeadow;
        float cloudGrain(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          vec4 h = fract(sin(dot(i, vec2(31.7, 93.3)) + vec4(0.0, 31.7, 93.3, 125.0)) * 2351.947);
          return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y);
        }
      `)
      .replace('#include <color_fragment>', `#include <color_fragment>
        // 湖岸湿润鹅卵石浅滩自然过渡
        float distC = length(vMeadow.xz);
        if (distC > 11.5) {
          float shoreMix = (1.0 - smoothstep(-0.32, 0.42, vMeadow.y)) * smoothstep(11.5, 16.0, distC);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.46, 0.41, 0.32), shoreMix * 0.66);
        }
      `)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        vec2 sun = uSunDirection.xz;
        vec2 ground = vMeadow.xz - vMeadow.y * sun / max(uSunDirection.y, 0.14);
        vec2 q = (ground - normalize(sun + vec2(0.001)) * uMeadowTime * 0.55) * 0.082;
        float cloud = cloudGrain(q) * 0.72 + cloudGrain(q * 2.17 + 9.0) * 0.28;
        float shade = smoothstep(0.35, 0.69, cloud) * uDapple;
        reflectedLight.directDiffuse *= mix(vec3(1.12, 1.05, 0.90), vec3(0.24, 0.54, 0.94), shade);
        reflectedLight.indirectDiffuse *= mix(vec3(1.02, 1.0, 0.96), vec3(0.68, 0.86, 1.18), shade * 0.85);
      `);
  });
  const meadow = new THREE.Mesh(tGeo, meadowMat);
  meadow.receiveShadow = true;
  groundRealmGroup.add(meadow);

  const farGround = new THREE.Mesh(new THREE.CircleGeometry(720, 64), new THREE.MeshBasicMaterial({ color: 0x568b58 }));
  farGround.rotation.x = -Math.PI / 2;
  farGround.position.y = -2.6;
  groundRealmGroup.add(farGround);

  // ============ 前景黄金分割镜像高山湖（半分辨率平面反射 + 双层微风法线涟漪 + 低档优雅回退） ============
  const lakeTime = { value: 0 };
  const mirrorMatrix = new THREE.Matrix4();
  let mirrorRT = null;
  const mirrorCam = new THREE.PerspectiveCamera();
  const mirrorActive = { value: 0 };
  const mirrorTexUniform = { value: null };
  const lakeDeepTint = { value: new THREE.Color(0x0f475c) };
  const lakeShallowTint = { value: new THREE.Color(0x2a888c) };

  const lakeSheetGeo = new THREE.PlaneGeometry(128, 122, 64, 64);
  lakeSheetGeo.rotateX(-Math.PI / 2);
  const lakeDepthAttr = new Float32Array(lakeSheetGeo.attributes.position.count);
  for (let i = 0; i < lakeSheetGeo.attributes.position.count; i++) {
    const lx = lakeSheetGeo.attributes.position.getX(i) - 34.0;
    const lz = lakeSheetGeo.attributes.position.getZ(i) - 5.0;
    lakeDepthAttr[i] = Math.max(0, -lakeSDF(lx, lz));
  }
  lakeSheetGeo.setAttribute('aDepth', new THREE.BufferAttribute(lakeDepthAttr, 1));

  const lakeMat = new THREE.ShaderMaterial({
    transparent: false, depthWrite: true, depthTest: true, toneMapped: true, fog: true,
    uniforms: Object.assign(THREE.UniformsUtils.clone(THREE.UniformsLib.fog), {
      uLakeTime: lakeTime,
      uMirrorTex: mirrorTexUniform,
      uMirrorMat: { value: mirrorMatrix },
      uMirrorOn: mirrorActive,
      uSunDir: { value: skySunDir },
      uSkyTop: skyMat.uniforms.uTop,
      uSkyHor: skyMat.uniforms.uHorizon,
      uDeepCol: lakeDeepTint,
      uShallowCol: lakeShallowTint,
      uWind: windGust,
      uNight: skyMat.uniforms.uNight,
    }),
    vertexShader: `
      #include <fog_pars_vertex>
      uniform mat4 uMirrorMat;
      attribute float aDepth;
      varying vec3 vWorldPos;
      varying vec4 vMirrorClip;
      varying float vWaterDepth;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWaterDepth = aDepth;
        vMirrorClip = uMirrorMat * wp;
        vec4 mvPosition = viewMatrix * wp;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      #include <fog_pars_fragment>
      uniform float uLakeTime, uMirrorOn, uWind, uNight;
      uniform sampler2D uMirrorTex;
      uniform vec3 uSunDir, uSkyTop, uSkyHor, uDeepCol, uShallowCol;
      varying vec3 vWorldPos;
      varying vec4 vMirrorClip;
      varying float vWaterDepth;

      vec3 srgb2lin(vec3 c) { return pow(max(c, vec3(0.0)), vec3(2.2)); }

      float waveHeight(vec2 p, float t) {
        // 横向舒展微风涟漪，保留清晰竖直雪峰与松林镜像倒影
        float w1 = sin(p.x * 0.85 + p.y * 2.45 + t * 1.45) * 0.48;
        float w2 = sin(p.x * 1.90 - p.y * 3.20 - t * 1.15) * 0.28;
        float w3 = cos(p.x * 3.60 + p.y * 5.10 + t * 1.85) * 0.14;
        return (w1 + w2 + w3) * (0.38 + 0.45 * clamp(uWind, 0.4, 2.2));
      }

      void main() {
        vec2 p = vWorldPos.xz;
        float t = uLakeTime;
        float e = 0.10;
        float h0 = waveHeight(p, t);
        float hx = waveHeight(p + vec2(e, 0.0), t) - h0;
        float hz = waveHeight(p + vec2(0.0, e), t) - h0;
        vec3 N = normalize(vec3(-hx * 0.16, 1.0, -hz * 0.22));
        vec3 V = normalize(cameraPosition - vWorldPos);
        float NoV = clamp(dot(N, V), 0.0, 1.0);
        float fresnel = 0.48 + 0.48 * pow(1.0 - NoV, 2.3);

        float depthFactor = clamp(vWaterDepth / 4.2, 0.0, 1.0);
        vec3 waterBody = mix(uShallowCol, uDeepCol, smoothstep(0.0, 0.82, depthFactor));
        waterBody *= mix(1.0, 0.36, uNight);

        vec3 reflCol;
        if (uMirrorOn > 0.5 && vMirrorClip.w > 0.001) {
          vec2 mUv = vMirrorClip.xy / vMirrorClip.w * 0.5 + 0.5;
          vec2 rippleOff = vec2(N.x * 0.006, N.z * 0.011) * (0.45 + 0.55 * depthFactor);
          vec2 sampleUv = clamp(mUv + rippleOff, vec2(0.003), vec2(0.997));
          reflCol = texture2D(uMirrorTex, sampleUv).rgb;
        } else {
          vec3 R = reflect(-V, N);
          reflCol = mix(srgb2lin(uSkyHor), srgb2lin(uSkyTop), smoothstep(0.0, 0.48, max(R.y, 0.0)));
        }

        vec3 col = mix(waterBody, reflCol, clamp(fresnel * (0.66 + 0.34 * depthFactor), 0.32, 0.94));

        vec3 L = normalize(uSunDir);
        vec3 H = normalize(L + V);
        float spec = pow(max(dot(N, H), 0.0), 140.0) * (1.55 - 0.85 * uNight);
        float sparkle = smoothstep(0.76, 0.98, sin(p.x * 8.5 + t * 2.7) * cos(p.y * 9.2 - t * 2.3));
        col += vec3(1.35, 1.18, 0.88) * (spec + sparkle * pow(max(dot(N, H), 0.0), 34.0) * 0.28) * (1.0 - 0.45 * uNight);

        float shoreFoam = (1.0 - smoothstep(0.02, 0.85, vWaterDepth)) * (0.55 + 0.45 * sin(vWaterDepth * 14.0 - t * 2.4));
        col = mix(col, srgb2lin(uSkyHor) * 0.88 + vec3(0.08), clamp(shoreFoam * 0.42, 0.0, 0.45));

        gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  lakeMat.userData.tcSkipGeometry = true;
  const lake = new THREE.Mesh(lakeSheetGeo, lakeMat);
  lake.name = 'distant-blue-lake';
  lake.position.set(-34.0, LAKE_LEVEL, -5.0);
  lake.receiveShadow = true;
  groundRealmGroup.add(lake);

  // 掠水白燕（12 只轻盈海燕在镜湖水面上方低空滑翔盘旋，同时映入湖面反射）
  const swallowWingShape = new THREE.Shape();
  swallowWingShape.moveTo(0, 0.14);
  swallowWingShape.quadraticCurveTo(0.32, 0.22, 0.78, -0.06);
  swallowWingShape.quadraticCurveTo(0.42, -0.04, 0.12, -0.11);
  swallowWingShape.lineTo(0, -0.22);
  swallowWingShape.lineTo(-0.12, -0.11);
  swallowWingShape.quadraticCurveTo(-0.42, -0.04, -0.78, -0.06);
  swallowWingShape.quadraticCurveTo(-0.32, 0.22, 0, 0.14);
  const swallowGeo = new THREE.ShapeGeometry(swallowWingShape, 6);
  swallowGeo.rotateX(-Math.PI / 2);
  const swallowTime = { value: 0 };
  const swallowMat = paintMaterial(toonMaterial({ color: 0xf9f7f0, emissive: 0xbfd8ef, emissiveIntensity: 0.22, side: THREE.DoubleSide }), 'lake-swallow', shader => {
    shader.uniforms.uSwallowTime = swallowTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uSwallowTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float wingSpan = abs(position.x);
        float flap = sin(uSwallowTime * 9.5 + instanceMatrix[3].x * 0.7 + instanceMatrix[3].z * 0.5);
        transformed.y += wingSpan * wingSpan * flap * 0.44;
      `);
  });
  swallowMat.userData.tcSkipGeometry = true;
  const SWALLOW_COUNT = 12;
  const lakeSwallows = new THREE.InstancedMesh(swallowGeo, swallowMat, SWALLOW_COUNT);
  lakeSwallows.name = 'lake-skimming-swallows';
  lakeSwallows.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  lakeSwallows.frustumCulled = false;
  groundRealmGroup.add(lakeSwallows);

  // A narrow inlay leaves the painted sandstone slabs readable.
  const plazaRing = new THREE.Mesh(new THREE.RingGeometry(8.25, 8.52, 48), toonMaterial({ color: 0xd9c2a4 }));
  plazaRing.rotation.x = -Math.PI / 2; plazaRing.position.y = 0.04;
  plazaRing.receiveShadow = true;
  island1Props.add(plazaRing);
  // 石台路灯
  const lampOrbs = [];
  [[-7.6, 6.2], [7.6, 6.2], [-7.6, -6.2], [7.6, -6.2]].forEach(([x, z], i) => {
    const matLamp = std(0xffd67a, { emissive: 0xffb347, emissiveIntensity: 1.6, roughness: 0.4 });
    island1Props.add(cyl(0.08, 0.12, 2.3, 8, std(0x3b3030, { metalness: 0.4, roughness: 0.5 }), x, 1.15, z));
    island1Props.add(sphere(0.25, matLamp, x, 2.45, z, 12, 10));
    const g = makeGlowSprite(0xffc46a, 2.4, 0.4);
    g.position.set(x, 2.45, z); island1Props.add(g);
    lampOrbs.push({ glow: g, phase: i * 1.3 });
  });

  // ============ 星火落点 ============
  const pads = PICKUP_POINTS.map(([x, z], i) => {
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x497a77, transparent: true, opacity: 0.75, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, depthWrite: false });
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.25, 1.8, 32), ringMat);
    ring.rotation.x = -Math.PI / 2; ring.position.set(x, 0.08, z); island1Props.add(ring);
    const innerMat = new THREE.MeshBasicMaterial({ color: 0x2f5654, transparent: true, opacity: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const inner = new THREE.Mesh(new THREE.CircleGeometry(1.05, 28), innerMat);
    inner.rotation.x = -Math.PI / 2; inner.position.set(x, 0.05, z); island1Props.add(inner);
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI / 2 + Math.PI / 4;
      const mark = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.5, 3), ringMat);
      mark.rotation.x = Math.PI / 2; mark.rotation.z = a;
      mark.position.set(x + Math.cos(a) * 2.15, 0.08, z + Math.sin(a) * 2.15);
      island1Props.add(mark);
    }
    const glow = makeGlowSprite(0xffd36a, 4.2, 0);
    glow.position.set(x, 0.5, z);
    glow.material.rotation = 0;
    island1Props.add(glow);
    const beamMat = new THREE.MeshBasicMaterial({ color: 0xffd36a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    const beam = cyl(0.08, 0.55, 15, 10, beamMat, x, 7.5, z);
    island1Props.add(beam);
    return { x, z, ringMat, innerMat, glow, beam, beamMat, active: false, phase: i * 2.0 };
  });

  // ============ 三维 Ridged-FBM 折面大雪山 + 远景松林裙边 + 3 层流动山谷云雾带 ============
  const ridgeMats = [];
  function mountainHash(x, z) {
    const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
    return s - Math.floor(s);
  }
  function mountainNoise(x, z) {
    const ix = Math.floor(x), iz = Math.floor(z);
    const fx = x - ix, fz = z - iz;
    const ux = fx * fx * (3 - 2 * fx), uz = fz * fz * (3 - 2 * fz);
    const a = mountainHash(ix, iz), b = mountainHash(ix + 1, iz);
    const c = mountainHash(ix, iz + 1), d = mountainHash(ix + 1, iz + 1);
    return (a + (b - a) * ux) + ((c + (d - c) * ux) - (a + (b - a) * ux)) * uz;
  }
  function ridgedMountainFbm(x, z) {
    let sum = 0, amp = 0.56, freq = 1.0;
    for (let oct = 0; oct < 4; oct++) {
      const n = 1.0 - Math.abs(mountainNoise(x * freq, z * freq) * 2.0 - 1.0);
      sum += n * n * amp;
      freq *= 2.12;
      amp *= 0.48;
    }
    return sum;
  }

  {
    const RINGS = 15, SEGS = 196;
    const mPos = [], mCol = [], mIdx = [];
    const cFoothill = new THREE.Color(0x46885c);
    const cRock = new THREE.Color(0x4d73a8);
    const cSnow = new THREE.Color(0xfffaf2);
    const vCol = new THREE.Color();

    for (let ir = 0; ir <= RINGS; ir++) {
      const u = ir / RINGS;
      const baseR = 92 + u * 146;
      const env1 = Math.exp(-Math.pow((u - 0.28) / 0.16, 2));
      const env2 = Math.exp(-Math.pow((u - 0.72) / 0.23, 2));
      for (let is = 0; is <= SEGS; is++) {
        const a = (is / SEGS) * Math.PI * 2;
        const jitterR = baseR + (mountainNoise(Math.cos(a) * 4.2 + u * 6, Math.sin(a) * 4.2) - 0.5) * 9.5;
        const wx = Math.cos(a) * jitterR;
        const wz = Math.sin(a) * jitterR;
        const ridge1 = ridgedMountainFbm(wx * 0.024 + 3.1, wz * 0.024 - 1.7);
        const ridge2 = ridgedMountainFbm(wx * 0.0175 - 7.4, wz * 0.0175 + 5.2);
        const crag = ridgedMountainFbm(wx * 0.042 + 11.3, wz * 0.042 - 6.8);
        const macro = 0.68 + 0.42 * Math.abs(Math.sin(a * 3.5 + 0.7)) + 0.22 * Math.cos(a * 7.0 - 1.1);
        let y = -4.0 + env1 * (10.5 + 17.5 * ridge1) * macro
              + env2 * (23.0 + 52.0 * Math.pow(ridge2, 0.92) + 11.5 * crag) * macro;
        if (ir === 0 || ir === RINGS) y = -5.5;
        mPos.push(wx, y, wz);

        const snowLine = 12.6 + 2.8 * Math.sin(a * 9.0) + 1.5 * Math.cos(a * 17.0);
        if (y < 9.2) {
          vCol.copy(cFoothill).multiplyScalar(0.88 + 0.24 * clamp01((y + 4) / 14));
        } else if (y < snowLine) {
          const t = (y - 9.2) / Math.max(1.0, snowLine - 9.2);
          vCol.copy(cFoothill).lerp(cRock, smoothstep(0.0, 0.85, t));
        } else {
          const t = clamp01((y - snowLine) / 6.2);
          vCol.copy(cRock).lerp(cSnow, smoothstep(0.02, 0.56, t));
        }
        mCol.push(vCol.r, vCol.g, vCol.b);
      }
    }
    const stride = SEGS + 1;
    for (let ir = 0; ir < RINGS; ir++) {
      for (let is = 0; is < SEGS; is++) {
        const a = ir * stride + is;
        const b = a + 1;
        const c = a + stride;
        const d = c + 1;
        if ((ir + is) % 2 === 0) {
          mIdx.push(a, c, b, b, c, d);
        } else {
          mIdx.push(a, c, d, a, d, b);
        }
      }
    }
    const alpineGeo = new THREE.BufferGeometry();
    alpineGeo.setAttribute('position', new THREE.Float32BufferAttribute(mPos, 3));
    alpineGeo.setAttribute('color', new THREE.Float32BufferAttribute(mCol, 3));
    alpineGeo.setIndex(mIdx);
    alpineGeo.computeVertexNormals();

    const alpineMat = paintMaterial(std(0xffffff, {
      vertexColors: true, roughness: 0.84, metalness: 0.02, flatShading: true, side: THREE.FrontSide,
    }), 'alpine-faceted-peaks-v7', shader => {
      shader.uniforms.uSunDirection = { value: sunlight };
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vPeakWorld;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPeakWorld = (modelMatrix * vec4(position, 1.0)).xyz;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform vec3 uSunDirection;\nvarying vec3 vPeakWorld;')
        .replace('#include <color_fragment>', `#include <color_fragment>
          vec3 faceN = normalize(cross(dFdx(vPeakWorld), dFdy(vPeakWorld)));
          float steep = 1.0 - abs(faceN.y);
          float sunFacing = dot(faceN, normalize(uSunDirection));
          if (vPeakWorld.y > 12.2) {
            float exposedRock = smoothstep(0.60, 0.86, steep) * smoothstep(12.2, 26.0, vPeakWorld.y);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.22, 0.40, 0.68), exposedRock * 0.62);
            float coldShade = 1.0 - smoothstep(-0.32, 0.24, sunFacing);
            float warmLit = smoothstep(0.12, 0.68, sunFacing);
            diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.50, 0.74, 1.16), coldShade * 0.66);
            diffuseColor.rgb *= mix(vec3(1.0), vec3(1.10, 1.03, 0.92), warmLit * 0.55);
          }
        `);
    });
    alpineMat.userData.tcSkipGeometry = true;
    ridgeMats.push(alpineMat);
    const alpineMesh = new THREE.Mesh(alpineGeo, alpineMat);
    alpineMesh.name = 'faceted-alpine-snow-peaks';
    scene.add(alpineMesh);
  }

  // 远景山脚松林裙边（520 株错落冷杉林环绕山麓，仅 1 个 InstancedMesh）
  {
    const pineSpots = [];
    for (let i = 0; i < 520; i++) {
      const a = (i / 520) * Math.PI * 2 + (rand() - 0.5) * 0.04;
      const r = 64 + rand() * 36;
      const px = Math.cos(a) * r, pz = Math.sin(a) * r;
      if (lakeSDF(px, pz) < 2.2) continue;
      const py = terrainH(px, pz);
      const h = 4.2 + rand() * 5.6;
      const shade = [0x35694c, 0x417a56, 0x2d5b44, 0x4f895e][i % 4];
      pineSpots.push([px, py + h * 0.46, pz, h * 0.24, h, h * 0.24, rand() * 6.28, shade]);
    }
    const pineGeo = new THREE.LatheGeometry([
      [0.09, -0.5], [0.09, -0.33], [1, -0.41], [0.56, -0.15],
      [0.84, -0.19], [0.4, 0.07], [0.61, 0.03], [0.0, 0.5],
    ].map(([r, y]) => new THREE.Vector2(r, y)), 7);
    const pineMat = toonMaterial({ color: 0xe7efff });
    pineMat.userData.tcSkipGeometry = true;
    const pineSkirt = instances(pineGeo, pineMat, pineSpots);
    pineSkirt.name = 'alpine-pine-skirt';
    groundRealmGroup.add(pineSkirt);
  }

  // 3 层清透山脚天青云雾带（低伏环绕松林山麓，不遮挡雪山主峰通透感）
  const valleyMistUniforms = {
    uTime: { value: 0 },
    uMistColor: { value: new THREE.Color(0xdff0ff) },
    uOpacity: { value: 0.22 },
  };
  const valleyMistMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: true,
    uniforms: valleyMistUniforms,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform float uTime, uOpacity;
      uniform vec3 uMistColor;
      varying vec2 vUv;
      float mHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float mNoise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mHash(i), mHash(i + vec2(1.0, 0.0)), f.x),
                   mix(mHash(i + vec2(0.0, 1.0)), mHash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      void main() {
        vec2 q = vec2(vUv.x * 18.0 + uTime * 0.025, vUv.y * 2.6);
        float n = mNoise(q) * 0.65 + mNoise(q * 2.3 - vec2(uTime * 0.04, 0.0)) * 0.35;
        float vFade = smoothstep(0.0, 0.34, vUv.y) * (1.0 - smoothstep(0.46, 1.0, vUv.y));
        float wisps = smoothstep(0.32, 0.80, n);
        float a = vFade * wisps * uOpacity;
        if (a < 0.006) discard;
        gl_FragColor = vec4(uMistColor, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  valleyMistMat.userData.tcAtmosphere = true;
  [[98, 6.4, 9.5], [126, 10.6, 11.5], [156, 15.2, 13.5]].forEach(([rad, y, h], idx) => {
    const cylGeo = new THREE.CylinderGeometry(rad, rad * 1.04, h, 72, 1, true);
    const mistRing = new THREE.Mesh(cylGeo, valleyMistMat);
    mistRing.position.y = y;
    mistRing.rotation.y = idx * 1.1;
    mistRing.renderOrder = -3;
    scene.add(mistRing);
  });

  // 柔和暖金丁达尔体积光幕（斜穿高山湖谷与词屋林间，随晴日/晚霞阳光自适应浮现）
  const tyndallUniforms = {
    uTime: { value: 0 },
    uSun: skyMat.uniforms.uSun,
    uNight: skyMat.uniforms.uNight,
    uTint: { value: new THREE.Color(0xffd78a) },
  };
  const tyndallMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: true,
    uniforms: tyndallUniforms,
    vertexShader: `
      varying vec2 vUv;
      varying float vCamFade;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vec3 toCam = normalize(cameraPosition - wp.xyz);
        vec3 worldN = normalize(mat3(modelMatrix) * normal);
        vCamFade = pow(abs(dot(worldN, toCam)), 0.75) * smoothstep(8.0, 26.0, distance(cameraPosition, wp.xyz));
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: `
      uniform float uTime, uSun, uNight;
      uniform vec3 uTint;
      varying vec2 vUv;
      varying float vCamFade;
      void main() {
        float across = pow(max(0.0, sin(vUv.x * 3.14159265)), 2.2);
        float along = smoothstep(0.0, 0.24, vUv.y) * (1.0 - smoothstep(0.52, 1.0, vUv.y));
        float silk = 0.68 + 0.32 * sin(vUv.x * 11.0 + uTime * 0.24 + sin(vUv.y * 4.0) * 0.8);
        float dayAmt = clamp(uSun, 0.0, 1.25) * (1.0 - clamp(uNight, 0.0, 1.0));
        float alpha = across * along * silk * vCamFade * dayAmt * 0.095;
        if (alpha < 0.002) discard;
        vec3 lin = pow(uTint, vec3(2.2)) * 1.35;
        gl_FragColor = vec4(lin, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  tyndallMat.userData.tcAtmosphere = true;
  const tyndallGeo = new THREE.PlaneGeometry(24, 68, 1, 1);
  [
    [-34, 24, -36, 0.42, 0.24],
    [-16, 26, -44, 0.44, -0.18],
    [6, 25, -42, 0.40, 0.32],
    [26, 24, -32, 0.43, -0.26],
    [-44, 23, -12, 0.45, 0.52],
  ].forEach(([tx, ty, tz, tiltZ, yawY]) => {
    const shaft = new THREE.Mesh(tyndallGeo, tyndallMat);
    shaft.position.set(tx, ty, tz);
    shaft.rotation.set(-0.16, yawY, tiltZ);
    shaft.renderOrder = 2;
    groundRealmGroup.add(shaft);
  });

  const seaUniforms = {
    uTime: { value: 0 }, uFade: { value: 0 },
    uCloudLight: { value: 1 }, uCloudHorizon: skyMat.uniforms.uHorizon,
    uSunDir: { value: skySunDir },
    uNight: skyMat.uniforms.uNight,
    uCream: { value: new THREE.Vector3(0.99, 0.98, 0.95) },
    uLilac: { value: new THREE.Vector3(0.57, 0.69, 0.84) },
    uRim: { value: new THREE.Vector3(1.0, 0.96, 0.86) },
  };
  const cloudSeaMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: true, uniforms: seaUniforms,
    vertexShader: `
      varying vec2 vSea;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        vSea = world.xz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: `
      uniform float uTime; uniform float uFade; uniform float uCloudLight; varying vec2 vSea;
      uniform vec3 uCream; uniform vec3 uLilac; uniform vec3 uRim;
      uniform vec3 uCloudHorizon;
      vec3 toLin(vec3 c) { return pow(max(c, vec3(0.0)), vec3(2.2)); }
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      void main() {
        float horizon = smoothstep(155.0, 590.0, distance(vSea, cameraPosition.xz));
        float alpha = uFade * (1.0 - horizon);
        if (alpha < 0.018) discard;
        vec2 p = vSea * (33.0 / 900.0);
        float n = noise(p + vec2(uTime * 0.015, uTime * 0.006)) * 0.74
                + noise(p * 2.6 - vec2(uTime * 0.029, 0.01)) * 0.26;
        float curl = noise(p * 5.2 + vec2(uTime * 0.04, n * 1.8));
        n += 0.12 * (curl - 0.5);
        vec3 col = mix(toLin(uLilac), toLin(uCream), smoothstep(0.20, 0.79, n));
        col *= 0.78 + 0.17 * curl;
        col = mix(col, toLin(uRim), smoothstep(0.70, 0.88, n) * 0.42);
        col = mix(col * uCloudLight, toLin(uCloudHorizon), horizon * 0.82);
        gl_FragColor = vec4(max(col, vec3(0.0)), alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  cloudSeaMat.userData.tcAtmosphere = true;
  const cloudSea = new THREE.Mesh(new THREE.PlaneGeometry(1800, 1800), cloudSeaMat);
  cloudSea.rotation.x = -Math.PI / 2;
  cloudSea.position.y = 21;
  cloudSea.renderOrder = -2;
  cloudSea.visible = false;
  scene.add(cloudSea);

  // ============ 平底砧状积云墙（宽阔水平凝结云底 + 横向簇拥云冠 + 银边透光 + 星夜月光银蓝云边） ============
  const puffGeo = new THREE.SphereGeometry(1, 16, 11);
  const cloudMat = new THREE.ShaderMaterial({
    toneMapped: true,
    uniforms: seaUniforms,
    vertexShader: `
      uniform float uTime;
      attribute float aBaseY;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      varying vec3 vLocalPos;
      varying float vBaseY;
      varying float vCloudDepth;
      void main() {
        vLocalPos = position;
        vBaseY = aBaseY + modelMatrix[3].y;
        vec4 world = instanceMatrix * vec4(position, 1.0);
        vec3 rawNormal = normalize(mat3(instanceMatrix) * normal);
        if (world.y < aBaseY) {
          world.y = mix(aBaseY, world.y, 0.05);
        }
        world.x += sin(uTime * 0.08 + instanceMatrix[3].z * 0.014) * 2.6;
        world = modelMatrix * world;
        vWorldPos = world.xyz;
        // 云底平切处统一柔和过渡为一致的平底凝结面法线，彻底消除球体叠饼圈纹
        float baseBlend = smoothstep(0.0, 6.2, world.y - vBaseY);
        vWorldNormal = normalize(mix(vec3(0.0, -0.45, 0.12), rawNormal, baseBlend));
        vec4 view = viewMatrix * world;
        vCloudDepth = -view.z;
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `
      uniform vec3 uCream, uLilac, uRim, uCloudHorizon, uSunDir;
      uniform float uCloudLight, uNight;
      varying vec3 vWorldNormal, vWorldPos, vLocalPos;
      varying float vBaseY, vCloudDepth;
      vec3 toLin(vec3 c) { return pow(max(c, vec3(0.0)), vec3(2.2)); }
      void main() {
        vec3 n = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir.y > 0.02 ? uSunDir : vec3(-0.32, 0.48, -0.82));
        float brush = sin(vLocalPos.x * 9.0 + vLocalPos.y * 8.0) * 0.025 + sin(vLocalPos.z * 11.0) * 0.018;
        float heightGrad = smoothstep(0.0, 26.0, vWorldPos.y - vBaseY);
        float sunTerm = dot(n, normalize(vec3(L.x, max(L.y, 0.38), L.z))) * 0.64 + heightGrad * 0.46 + brush;

        float tone = 0.08
          + 0.28 * smoothstep(-0.20, 0.02, sunTerm)
          + 0.34 * smoothstep(0.10, 0.32, sunTerm)
          + 0.30 * smoothstep(0.40, 0.66, sunTerm);

        vec3 baseCol = toLin(uLilac);
        vec3 topCol = toLin(uCream);
        vec3 rimCol = toLin(uRim);

        if (uNight > 0.05) {
          baseCol = mix(baseCol, vec3(0.024, 0.045, 0.095), uNight * 0.85);
          topCol = mix(topCol, vec3(0.11, 0.18, 0.32), uNight * 0.82);
          rimCol = mix(rimCol, vec3(0.28, 0.42, 0.68), uNight * 0.85);
        }

        vec3 col = mix(baseCol, topCol, tone);
        float rim = pow(1.0 - clamp(dot(n, V), 0.0, 1.0), 2.6) * (0.45 + 0.55 * max(dot(-V, L), 0.0));
        col += rimCol * rim * (0.38 + 0.22 * uNight);
        float effectiveLight = max(uCloudLight, mix(1.0, 0.72, uNight));
        col = mix(col * effectiveLight, toLin(uCloudHorizon), smoothstep(155.0, 380.0, vCloudDepth) * 0.28);

        gl_FragColor = vec4(max(col, vec3(0.008)), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  cloudMat.userData.tcAtmosphere = true;

  function cloudBank(clusters) {
    const spots = [];
    const baseYs = [];
    // 横向舒展的花椰菜积云团：宽阔平底 + 自然错落的不对称饱满圆顶，杜绝窄柱叠罗汉感
    const anvilLobes = [
      [-15.5, 1.6, 0.8, 1.28, 0.92, 1.02], [-9.4, 2.4, -0.5, 1.52, 1.16, 1.18],
      [-2.8, 2.8, 0.4, 1.68, 1.25, 1.26],  [4.4, 2.5, -0.4, 1.58, 1.18, 1.20],
      [11.2, 2.0, 0.6, 1.42, 1.04, 1.10],  [17.0, 1.4, -0.3, 1.16, 0.82, 0.96],
      [-5.8, 5.4, -0.6, 1.44, 1.30, 1.18], [1.6, 6.2, -0.4, 1.56, 1.38, 1.24],
      [8.2, 4.8, -0.2, 1.32, 1.18, 1.10],  [-11.8, 3.8, 0.3, 1.15, 1.02, 0.98],
    ];
    const crownLobes = [
      [-2.4, 9.2, -0.7, 1.34, 1.26, 1.16], [3.6, 9.8, -0.5, 1.42, 1.32, 1.20],
      [0.8, 11.6, -0.8, 1.14, 1.08, 1.04], [-7.4, 7.6, -0.4, 1.12, 1.04, 1.00],
    ];
    clusters.forEach(([cx, cy, cz, scale, grand = 0]) => {
      const dist = Math.max(1, Math.hypot(cx, cz));
      const ux = cx / dist, uz = cz / dist;
      const tx = -uz, tz = ux;
      const yaw = Math.atan2(-cx, -cz);
      const floorY = cy + 0.35 * scale;
      const list = grand ? [...anvilLobes, ...crownLobes] : anvilLobes;
      for (const [lx, ly, lz, sx, sy, sz] of list) {
        const rx = (lx * tx + lz * ux) * scale;
        const rz = (lx * tz + lz * uz) * scale;
        spots.push([cx + rx, cy + ly * scale, cz + rz, 5.5 * sx * scale, 4.9 * sy * scale, 5.0 * sz * scale, yaw]);
        baseYs.push(floorY);
      }
    });
    const geo = puffGeo.clone();
    geo.setAttribute('aBaseY', new THREE.InstancedBufferAttribute(new Float32Array(baseYs), 1));
    const clouds = instances(geo, cloudMat, spots);
    clouds.frustumCulled = false;
    scene.add(clouds);
    return clouds;
  }

  const cumulus = cloudBank([
    [-122, 24, -124, 2.25, 1], [-46, 26, -172, 2.15, 0], [44, 25, -162, 2.55, 1],
    [132, 24, -104, 2.25, 1], [-152, 23, -24, 1.95, 0], [150, 23, 14, 1.95, 0],
    [76, 24, 118, 2.00, 1], [-84, 23, 114, 1.85, 0], [0, 26, 154, 2.15, 1],
  ]);
  cumulus.name = 'cream-cumulus';
  const seaPuffs = cloudBank([
    [-34, 19.5, -10, 1.15, 0], [36, 19.2, -12, 1.22, 0], [-42, 19.8, -48, 1.32, 0],
    [40, 19.6, -50, 1.28, 0], [0, 19.5, -88, 1.48, 1], [-58, 19.5, 26, 1.25, 0],
    [54, 19.4, 34, 1.25, 0], [-8, 19.4, 44, 1.22, 0],
  ]);
  seaPuffs.visible = false;

  function setCloudSea(fade, floating = false) {
    cloudSea.position.y = floating ? -14.5 : 21;
    seaUniforms.uFade.value = floating ? 0.92 : fade;
    cloudSea.visible = floating || fade > 0.001;
    cloudSea.material.depthWrite = !floating && fade > 0.98;
    seaPuffs.position.y = floating ? -42 : 0;
    seaPuffs.visible = floating || fade > 0.7;
  }

  function setGroundRealmVisible(isGround) {
    groundRealmGroup.visible = Boolean(isGround);
    setCloudSea(0, !groundRealmGroup.visible);
  }

  // ============ 字堡 ============
  const timber = makeWoodTex(0x935e3d, 0x543921);
  const limestone = makeStuccoTex(0xd8c2a5, 0xaf8d73);
  const brass = makeCopperTex(0xe9ae50);
  const matTokenWood = toonMaterial({ map: timber });
  const matTokenRock = toonMaterial({ map: limestone });
  const matSignBrass = toonMaterial({ map: brass, emissive: 0x6e4510, emissiveIntensity: 0.28 });
  const matFlowerbox = toonMaterial({ map: timber, color: 0xd6b591 });
  const matPetals = toonMaterial({});
  const matLeaf = toonMaterial({ color: 0x659850 });
  const matWindow = toonMaterial({ color: 0xffd48f, emissive: 0xffc46b, emissiveIntensity: 0.61 });
  const gableGeo = makeGableGeometry();
  const blossomGeo = new THREE.IcosahedronGeometry(1, 0);
  const tokenBoxGeo = new THREE.BoxGeometry();
  const clueGlowGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const pennantGeo = new THREE.PlaneGeometry(0.9, 0.46, 8, 3);
  pennantGeo.translate(0.45, -0.23, 0);
  const pennantPos = pennantGeo.attributes.position;
  for (let i = 0; i < pennantPos.count; i++) {
    const u = pennantGeo.attributes.uv.getX(i), y = pennantPos.getY(i);
    pennantPos.setY(i, y * (1 - 0.83 * u) - 0.04 * u);
  }
  pennantGeo.computeVertexNormals();
  const clothTime = { value: 0 };
  const cottageModelKeys = ['cottageA', 'cottageB', 'cottageC'];
  const cottageChimneyTops = [[-0.94, 5.58, -0.78], [-1.08, 5.48, -0.86], [0.96, 5.62, -0.92]];
  const mountSignY = Math.max(7.55, Number(island1Glb?.island1Mounts?.signHeight) || 7.55);
  const mountOrbPos = Array.isArray(island1Glb?.island1Mounts?.orbPos) && island1Glb.island1Mounts.orbPos.length >= 3
    ? island1Glb.island1Mounts.orbPos
    : [-1.75, 1.95, 1.85];
  const tokens = new Map();
  TOKENS.forEach((def, idx) => {
    const g = new THREE.Group();
    g.name = 'word-castle-' + def.id;
    const baseYaw = Math.atan2(-def.pos[0], 10 - def.pos[1]) * 0.46;
    g.position.set(def.pos[0], 0, def.pos[1]);
    g.rotation.y = baseYaw;
    const bodyColor = new THREE.Color(def.color).lerp(new THREE.Color(0xfff1cb), 0.48);
    let bodyMat = toonMaterial({ map: makeStuccoTex(bodyColor, bodyColor.clone().multiplyScalar(0.72)), emissive: def.color, emissiveIntensity: 0.05 });
    let roofMat = toonMaterial({ map: makeShingleTex(def.roof, new THREE.Color(def.roof).multiplyScalar(0.57)) });
    const accentMat = toonMaterial({ color: def.accent, emissive: def.accent, emissiveIntensity: 0.42 });
    const sideX = idx % 2 === 0 ? 1.43 : -1.43;

    const blenderCottage = buildIsland1AssetGroup(cottageModelKeys[idx % 3], {
      roofColor: def.roof,
      accentColor: def.accent,
    });
    let chimneyX = sideX * -0.47, chimneyY = 6.0, chimneyZ = -0.63;
    if (blenderCottage) {
      g.add(blenderCottage.root);
      if (blenderCottage.bodyMat) {
        blenderCottage.bodyMat.emissive = new THREE.Color(def.color);
        blenderCottage.bodyMat.emissiveIntensity = 0.03;
        bodyMat = blenderCottage.bodyMat;
      }
      if (blenderCottage.roofMat) roofMat = blenderCottage.roofMat;
      [chimneyX, chimneyY, chimneyZ] = cottageChimneyTops[idx % 3];
    } else {
      const rock = cyl(3.0, 3.45, 0.78, 10, matTokenRock, 0, 0.39, 0);
      rock.rotation.y = 0.25 + idx * 0.2;
      g.add(rock);
      g.add(cyl(2.55, 2.7, 0.22, 10, matTokenWood, 0, 0.88, 0));
      g.add(box(2.5, 2.95, 2.3, bodyMat, 0, 2.5, 0));
      g.add(box(2.75, 0.16, 2.54, matTokenWood, 0, 1.10, 0));
      g.add(box(3.16, 0.22, 2.91, matTokenWood, 0, 3.93, 0));
      const roofMain = new THREE.Mesh(gableGeo, roofMat);
      roofMain.position.y = 4.0;
      roofMain.scale.set(3.30, 1.88, 3.04);
      g.add(roofMain);
      g.add(box(1.16, 2.12, 1.35, bodyMat, sideX, 2.11, 0.61));
      const sideRoof = new THREE.Mesh(gableGeo, roofMat);
      sideRoof.position.set(sideX, 3.2, 0.61);
      sideRoof.rotation.y = idx % 2 ? 0.18 : -0.18;
      sideRoof.scale.set(1.52, 1.12, 1.67);
      g.add(sideRoof);
      const woodBits = [[0, 1.75, 1.19, 0.67, 1.24, 0.14], [0, 2.51, 1.18, 2.53, 0.11, 0.12],
        ...[-1.16, 1.16].map(x => [x, 2.54, 1.16, 0.15, 2.74, 0.15])];
      [-0.65, 0.65].forEach(x => {
        woodBits.push([x, 3.03, 1.215, 0.6, 0.68, 0.14], [x, 3.02, 1.32, 0.05, 0.49, 0.04],
          [x, 3.04, 1.32, 0.39, 0.045, 0.05]);
      });
      g.add(instances(tokenBoxGeo, matTokenWood, woodBits));
      g.add(instances(tokenBoxGeo, matWindow,
        [-0.65, 0.65].map(x => [x, 3.03, 1.3, 0.43, 0.49, 0.05])));
      g.add(instances(tokenBoxGeo, matFlowerbox,
        [-0.65, 0.65].map(x => [x, 2.71, 1.38, 0.68, 0.22, 0.28])));
      const blossoms = [], leaves = [];
      for (const center of [-0.65, 0.65]) {
        for (let f = 0; f < 5; f++) {
          const x = center + (f - 2) * 0.105, y = 2.87 + rand() * 0.12;
          blossoms.push([x, y, 1.48, 0.079, 0.065, 0.068, f, [0xffeed0, 0xffd262, 0xe98291][(f + idx) % 3]]);
          leaves.push([x, y - 0.11, 1.46, 0.09, 0.11, 0.07, f]);
        }
      }
      g.add(instances(blossomGeo, matPetals, blossoms), instances(blossomGeo, matLeaf, leaves));
      g.add(sphere(0.055, accentMat, 0.2, 1.73, 1.28, 8, 6));
      g.add(box(0.33, 1.06, 0.36, matTokenRock, chimneyX, 5.37, -0.63));
      g.add(box(0.46, 0.16, 0.47, matTokenWood, chimneyX, 5.94, -0.63));
      g.add(cyl(0.5, 0.6, 0.55, 10, matTokenWood, mountOrbPos[0], 1.25, mountOrbPos[2]));
      g.traverse(child => {
        if (!child.isMesh || child.material.transparent) return;
        child.receiveShadow = true;
        child.castShadow = child.material === bodyMat || child.material === roofMat || child === rock;
      });
      batchTrim(g, [matTokenWood, matSignBrass, bodyMat, roofMat]);
    }

    const chimneySmoke = makeGlowSprite(0xffedd9, 1.1, 0);
    chimneySmoke.material.blending = THREE.NormalBlending;
    g.add(chimneySmoke);
    const flagX = blenderCottage ? 1.22 : sideX * 0.82;
    const flagY = blenderCottage ? 4.35 : 4.78;
    const flagZ = blenderCottage ? 0.82 : 0.63;
    g.add(cyl(0.036, 0.048, 0.86, 6, matSignBrass, flagX, flagY, flagZ));
    const pennantMat = toonMaterial({ color: def.roof, emissive: def.accent, emissiveIntensity: 0.24, side: THREE.DoubleSide });
    pennantMat.onBeforeCompile = shader => {
      shader.uniforms.uClothTime = clothTime;
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform float uClothTime;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          transformed.z += uv.x * (sin(uv.x * 6.0 - uClothTime * 4.2) * 0.14 + 0.1);
          transformed.y += uv.x * sin(uClothTime * 2.1 + uv.x * 5.0) * 0.07;
        `);
    };
    const pennant = new THREE.Mesh(pennantGeo, pennantMat);
    pennant.position.set(flagX, flagY + 0.40, flagZ);
    if (!blenderCottage && sideX < 0) pennant.rotation.y = Math.PI;
    g.add(pennant);

    // 庭院左前石座发光球（严格低位布置在 y=1.95m，彻底避开屋脊 y=6.1m 大字牌）
    const orbMat = new THREE.MeshStandardMaterial({ color: def.accent, roughness: 0.26, metalness: 0.16, emissive: def.accent, emissiveIntensity: 0.52 });
    const orbMesh = sphere(0.48, orbMat, mountOrbPos[0], mountOrbPos[1], mountOrbPos[2], 16, 12);
    orbMesh.castShadow = true;
    g.add(orbMesh);
    const orbGlow = makeGlowSprite(def.accent, 2.9, 0.24);
    orbGlow.position.set(mountOrbPos[0], mountOrbPos[1], mountOrbPos[2] + 0.08);
    g.add(orbGlow);

    // 屋脊正上方居中超大高反差深胡桃木鎏金字牌（y = 7.55m，高于所有词屋尖顶 >= 1.15m，零屋尖戳穿）
    const sign = makeTextSprite({
      title: formatTokenBannerTitle(def.num, def.char),
      subtitle: def.sign,
      width: 560, height: 252,
      bg: '#22130b', bgAlpha: 0.96, woodPlaque: true,
      border: '#110804', borderWidth: 10,
      titleColor: '#fff7e0', subtitleColor: '#ffe1a6', subtitleBg: 'rgba(14,7,3,0.62)',
      brass: '#f3c268',
      titleSize: 122, subtitleSize: 48, weight: 800, subtitleWeight: 700,
      titleY: 0.39, subtitleY: 0.80,
      radius: 30, pad: 20, scale: 2.52, nails: true, doubleBorder: true,
    });
    sign.position.set(0, mountSignY, 0.34);
    sign.material.fog = false;
    sign.material.depthTest = false;
    sign.renderOrder = 18;
    g.add(sign);

    // Mountain badge moved onto door transom at y=2.52m so upper facade and y=6.1m rooftop banner stay 100% clear
    const badge = makeBadgeSprite(String(def.num), { scale: 0.56 });
    badge.position.set(0, 2.52, 1.48);
    badge.renderOrder = 2;
    g.add(badge);
    // 香味光晕
    const halo = makeGlowSprite(def.accent, 5.4, 0);
    halo.position.set(0, 3.8, -0.2);
    g.add(halo);
    const clueGlow = new THREE.Mesh(clueGlowGeo, new THREE.MeshBasicMaterial({
      map: glowTexture(), color: def.accent, transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    clueGlow.position.y = 0.045;
    clueGlow.visible = false;
    g.add(clueGlow);
    // 香味火苗 3 枚（贴合前檐上方 y=4.96m，位于屋顶大字牌正下方不遮字）
    const pips = [];
    for (let k = 0; k < 3; k++) {
      const pip = makeFlameSprite(0xffd27a, 0.48);
      pip.position.set(-0.58 + k * 0.58, 4.96, 1.44);
      pip.visible = false;
      g.add(pip);
      pips.push(pip);
    }
    const shadow = makeContactShadow(4.4, 0.54);
    shadow.position.y = 0.035;
    g.add(shadow);
    island1Props.add(g);
    tokens.set(def.id, {
      def, group: g, baseYaw, bodyMat, roofMat, accentMat, orbMat, orbGlow, sign, badge, halo, clueGlow, pips,
      chimneySmoke, chimneyX, chimneyY, chimneyZ, eaten: false, deflate: 0, activePips: 0, basePips: 0, clueLevel: 0, clueTarget: 0,
      beamBoost: 0, focusScale: 1.0, phase: idx * 1.37, groundFade: 1,
    });
  });

  // ============ 锅炉房（低矮八角雕花石砌镶铆接黄铜星盘聚能台，总高 <= 1.48m 绝不挡庭院视线） ============
  const boiler = new THREE.Group();
  boiler.position.set(0, 0, 0);
  const matBStone = matTokenRock;
  const matBStoneTrim = std(0x695d56, { roughness: 0.86, metalness: 0.06 });
  const matBCopper = toonMaterial({ map: makeCopperTex(0xb8784e), emissive: 0x241006, emissiveIntensity: 0.18 });
  const matBIron = std(0x363140, { roughness: 0.44, metalness: 0.62 });
  const matBBrass = matSignBrass;

  // 1. 三阶八角雕花石砌底座（高 0.00..0.66m，八边平面对齐庭院主轴）
  const octBase1 = cyl(3.18, 3.46, 0.20, 8, matBStone, 0, 0.10, 0);
  octBase1.rotation.y = Math.PI / 8;
  const octWaist = cyl(2.56, 2.74, 0.32, 8, matBStoneTrim, 0, 0.36, 0);
  octWaist.rotation.y = Math.PI / 8;
  const octCoping = cyl(2.74, 2.64, 0.14, 8, matBStone, 0, 0.59, 0);
  octCoping.rotation.y = Math.PI / 8;
  const octIronBand = cyl(2.77, 2.77, 0.06, 8, matBIron, 0, 0.51, 0);
  octIronBand.rotation.y = Math.PI / 8;
  boiler.add(octBase1, octWaist, octCoping, octIronBand);

  // 八角锻铁包边护角柱 + 铆钉圆珠 + 四方石雕导流踏阶
  for (let k = 0; k < 8; k++) {
    const a = k * (Math.PI / 4) + Math.PI / 8;
    const ca = Math.cos(a), sa = Math.sin(a);
    const buttress = box(0.24, 0.48, 0.28, matBIron, ca * 2.68, 0.36, sa * 2.68);
    buttress.rotation.y = -a;
    const capStud = sphere(0.065, matBBrass, ca * 2.58, 0.68, sa * 2.58, 10, 8);
    boiler.add(buttress, capStud);
  }
  for (let k = 0; k < 4; k++) {
    const a = k * (Math.PI / 2);
    const ca = Math.cos(a), sa = Math.sin(a);
    const stepLow = box(1.18, 0.14, 0.48, matBStone, ca * 3.38, 0.07, sa * 3.38);
    const stepHigh = box(0.96, 0.26, 0.40, matBStoneTrim, ca * 3.02, 0.13, sa * 3.02);
    const brassChute = box(0.32, 0.08, 0.62, matBBrass, ca * 2.38, 0.67, sa * 2.38);
    stepLow.rotation.y = stepHigh.rotation.y = brassChute.rotation.y = -a;
    boiler.add(stepLow, stepHigh, brassChute);
  }

  // 2. 台面双层反向旋转铆接黄铜刻度环（高 0.68..0.80m）
  const boilerOuterDial = new THREE.Group();
  boilerOuterDial.position.y = 0.69;
  const outerBrassRing = new THREE.Mesh(new THREE.TorusGeometry(2.10, 0.072, 10, 48), matBBrass);
  outerBrassRing.rotation.x = Math.PI / 2;
  const outerSubRing = new THREE.Mesh(new THREE.TorusGeometry(1.86, 0.034, 8, 48), matBIron);
  outerSubRing.rotation.x = Math.PI / 2;
  boilerOuterDial.add(outerBrassRing, outerSubRing);
  const outerTickUnit = new THREE.BoxGeometry(1, 1, 1);
  const outerTicks = new THREE.InstancedMesh(outerTickUnit, matBBrass, 24);
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const major = i % 3 === 0;
    instancePose.position.set(Math.cos(a) * 1.98, 0.02, Math.sin(a) * 1.98);
    instancePose.rotation.set(0, -a, 0);
    instancePose.scale.set(major ? 0.26 : 0.15, major ? 0.055 : 0.036, major ? 0.075 : 0.042);
    instancePose.updateMatrix();
    outerTicks.setMatrixAt(i, instancePose.matrix);
  }
  boilerOuterDial.add(outerTicks);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    boilerOuterDial.add(sphere(0.052, matBBrass, Math.cos(a) * 2.10, 0.062, Math.sin(a) * 2.10, 8, 6));
  }
  boiler.add(boilerOuterDial);

  const boilerInnerDial = new THREE.Group();
  boilerInnerDial.position.y = 0.74;
  const innerCopperRing = new THREE.Mesh(new THREE.TorusGeometry(1.42, 0.060, 10, 40), matBCopper);
  innerCopperRing.rotation.x = Math.PI / 2;
  const innerBrassRing = new THREE.Mesh(new THREE.TorusGeometry(1.16, 0.040, 8, 36), matBBrass);
  innerBrassRing.rotation.x = Math.PI / 2;
  boilerInnerDial.add(innerCopperRing, innerBrassRing);
  const innerTicks = new THREE.InstancedMesh(outerTickUnit, matBBrass, 12);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    instancePose.position.set(Math.cos(a) * 1.29, 0.015, Math.sin(a) * 1.29);
    instancePose.rotation.set(0, -a, 0);
    instancePose.scale.set(0.22, 0.045, 0.055);
    instancePose.updateMatrix();
    innerTicks.setMatrixAt(i, instancePose.matrix);
  }
  boilerInnerDial.add(innerTicks);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const pointer = cone(0.065, 0.24, 4, matBBrass, Math.cos(a) * 1.54, 0.03, Math.sin(a) * 1.54);
    pointer.rotation.z = -Math.PI / 2;
    pointer.rotation.y = -a;
    boilerInnerDial.add(pointer);
  }
  boiler.add(boilerInnerDial);

  // 3. 中央铸铁斜切聚能凹盘 + 温润琥珀星火晶石簇（高 0.68..1.14m，无任何白框或锯齿三角片）
  boiler.add(cyl(1.14, 0.96, 0.14, 16, matBIron, 0, 0.69, 0));
  const hearthBasin = new THREE.Mesh(
    new THREE.CircleGeometry(0.96, 24),
    std(0x23110b, { roughness: 0.78, metalness: 0.22, emissive: 0x5c1c08, emissiveIntensity: 0.28 })
  );
  hearthBasin.rotation.x = -Math.PI / 2;
  hearthBasin.position.y = 0.765;
  boiler.add(hearthBasin);

  const boilerCrystalMat = new THREE.MeshStandardMaterial({
    color: 0xffa42e,
    emissive: 0xc9520c,
    emissiveIntensity: 0.52,
    roughness: 0.18,
    metalness: 0.16,
    flatShading: true,
    toneMapped: true,
  });
  const boilerCrystalGroup = new THREE.Group();
  boilerCrystalGroup.position.set(0, 0.78, 0);
  const crystalFacetGeo = new THREE.OctahedronGeometry(0.28, 0);
  const mainCrystal = new THREE.Mesh(crystalFacetGeo, boilerCrystalMat);
  mainCrystal.position.set(0, 0.12, 0);
  mainCrystal.scale.set(0.88, 1.18, 0.88);
  boilerCrystalGroup.add(mainCrystal);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.32;
    const r = 0.28 + (i % 2) * 0.07;
    const shard = new THREE.Mesh(crystalFacetGeo, boilerCrystalMat);
    const sh = 0.52 + (i % 3) * 0.11;
    shard.position.set(Math.cos(a) * r, 0.06, Math.sin(a) * r);
    shard.scale.set(0.42, sh, 0.42);
    shard.rotation.set(Math.sin(a) * 0.34, a, -Math.cos(a) * 0.34);
    boilerCrystalGroup.add(shard);
  }
  boiler.add(boilerCrystalGroup);

  // 4. 真 3D 柔和多层动态着色器火苗与盘旋星芒（总顶高 <= 1.48m，360 度圆润丝滑立体流火）
  const teardropGeo = new THREE.SphereGeometry(1, 28, 20);
  const tdPos = teardropGeo.attributes.position;
  for (let i = 0; i < tdPos.count; i++) {
    const x = tdPos.getX(i), y = tdPos.getY(i), z = tdPos.getZ(i);
    const h = clamp01((y + 1) * 0.5);
    const taper = y > 0 ? Math.pow(Math.max(0.02, 1 - y * 0.84), 0.72) : (1.0 - 0.16 * (-y));
    const lift = h * h * 0.38;
    tdPos.setXYZ(i, x * taper, (y + 1) * 0.5 + lift * 0.24, z * taper);
  }
  teardropGeo.computeVertexNormals();

  function makeAstrolabeFlameMat({ baseHex, midHex, coreHex, opacity = 0.88, speed = 3.2, amp = 0.085 }) {
    const m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
      toneMapped: true,
      uniforms: {
        uTime: { value: 0 },
        uSurge: { value: 0 },
        uBase: { value: new THREE.Color(baseHex) },
        uMid: { value: new THREE.Color(midHex) },
        uCore: { value: new THREE.Color(coreHex) },
        uOpacity: { value: opacity },
        uSpeed: { value: speed },
        uAmp: { value: amp },
      },
      vertexShader: `
        uniform float uTime, uSurge, uSpeed, uAmp;
        varying float vH;
        varying vec3 vNView;
        varying vec3 vVDir;
        varying float vWave;
        void main() {
          vH = clamp(position.y / 1.24, 0.0, 1.0);
          float ph = uTime * (uSpeed + uSurge * 1.8);
          float w1 = sin(position.y * 5.2 - ph + position.x * 3.4);
          float w2 = cos(position.y * 4.4 - ph * 0.82 + position.z * 3.6);
          vWave = (w1 + w2) * 0.5;
          float swayMask = vH * vH;
          vec3 p = position;
          p.x += (w1 * 0.11 + sin(ph * 0.7) * 0.05) * swayMask * (1.0 + uSurge * 0.35);
          p.z += (w2 * 0.11 + cos(ph * 0.65) * 0.05) * swayMask * (1.0 + uSurge * 0.35);
          p += normal * (vWave * uAmp * smoothstep(0.05, 0.65, vH));
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          vNView = normalize(normalMatrix * normal);
          vVDir = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform vec3 uBase, uMid, uCore;
        uniform float uOpacity, uSurge;
        varying float vH;
        varying vec3 vNView;
        varying vec3 vVDir;
        varying float vWave;
        void main() {
          float ndv = clamp(dot(normalize(vNView), normalize(vVDir)), 0.0, 1.0);
          float heat = (1.0 - vH * 0.78) + ndv * 0.34 + vWave * 0.14 + uSurge * 0.12;
          vec3 col = mix(uBase, uMid, smoothstep(0.30, 0.56, heat));
          col = mix(col, uCore, smoothstep(0.68, 0.92, heat));
          col = min(col * (0.94 + uSurge * 0.18), vec3(1.22));
          float softEdge = pow(smoothstep(0.06, 0.68, ndv), 1.22);
          float tipFade = 1.0 - smoothstep(0.84, 1.02, vH - vWave * 0.06);
          gl_FragColor = vec4(col, clamp(uOpacity * softEdge * tipFade, 0.0, 0.94));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
    m.userData.tcAtmosphere = true;
    return m;
  }

  const boilerOuterFlameMat = makeAstrolabeFlameMat({
    baseHex: 0xd94114, midHex: 0xf47920, coreHex: 0xffb838, opacity: 0.86, speed: 3.1, amp: 0.075,
  });
  const boilerInnerFlameMat = makeAstrolabeFlameMat({
    baseHex: 0xf2781e, midHex: 0xffbe3d, coreHex: 0xfff0b5, opacity: 0.88, speed: 4.2, amp: 0.052,
  });

  const boilerFlames = [];
  [
    [0, 0.80, 0, 0.44, 0.52, 0.0, true],
    [-0.36, 0.78, 0.22, 0.24, 0.34, 1.2, false],
    [0.34, 0.78, 0.20, 0.23, 0.32, 2.5, false],
    [0.02, 0.78, -0.35, 0.25, 0.35, 3.8, false],
  ].forEach(([x, y, z, rx, hy, ph, hasCore]) => {
    const outer = new THREE.Mesh(teardropGeo, boilerOuterFlameMat);
    outer.position.set(x, y, z);
    outer.scale.set(rx, hy, rx);
    outer.renderOrder = 4;
    boiler.add(outer);
    boilerFlames.push({ mesh: outer, rx, hy, phase: ph });
    if (hasCore) {
      const inner = new THREE.Mesh(teardropGeo, boilerInnerFlameMat);
      inner.position.set(x, y + 0.02, z);
      inner.scale.set(rx * 0.58, hy * 0.64, rx * 0.58);
      inner.renderOrder = 5;
      boiler.add(inner);
      boilerFlames.push({ mesh: inner, rx: rx * 0.58, hy: hy * 0.64, phase: ph + 0.9 });
    }
  });

  // 12 枚盘旋上升的微缩 3D 八面体星芒（总高度控制在 y <= 1.48m）
  const BOILER_SPARK_COUNT = 12;
  const boilerSparkGeo = new THREE.OctahedronGeometry(0.036, 0);
  const boilerSparkMat = new THREE.MeshBasicMaterial({ color: 0xffdf88, toneMapped: true });
  const boilerSparks = new THREE.InstancedMesh(boilerSparkGeo, boilerSparkMat, BOILER_SPARK_COUNT);
  boilerSparks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  boilerSparks.renderOrder = 5;
  boiler.add(boilerSparks);

  const boilerGlow = makeGlowSprite(0xff9a3c, 3.2, 0.16);
  boilerGlow.position.set(0, 1.02, 0);
  boiler.add(boilerGlow);
  const boilerLight = new THREE.PointLight(0xffbe66, 26, 22, 2);
  boilerLight.position.set(0, 1.38, 0.35);
  boiler.add(boilerLight);

  // 低位斜置精致锻铁木雕牌（总高 <= 1.25m，移出中轴且绝不遮挡后方庭院与词屋）
  boiler.add(cyl(0.042, 0.056, 0.92, 7, matBIron, 2.46, 0.46, 1.34));
  boiler.add(box(0.56, 0.052, 0.052, matBBrass, 2.66, 0.92, 1.34));
  const boilerSign = makeTextSprite({
    title: '锅炉房', subtitle: '每个字单独胀大 · 收汁', width: 460, height: 214,
    bg: '#281810', bgAlpha: 0.94, woodPlaque: true,
    border: '#180d08', borderWidth: 7, titleColor: '#ffe5b2', subtitleColor: '#dfb882',
    titleSize: 84, subtitleSize: 34, radius: 24, pad: 15, scale: 0.78, brass: '#daa450', nails: true,
  });
  boilerSign.position.set(2.68, 1.08, 1.38);
  boilerSign.material.fog = false;
  boilerSign.material.depthTest = false;
  boilerSign.renderOrder = 16;
  boiler.add(boilerSign);
  const boilerShadow = makeContactShadow(4.2, 0.38);
  boilerShadow.position.y = 0.06;
  boiler.add(boilerShadow);
  boiler.traverse(child => {
    if (!child.isMesh || child.material.transparent) return;
    child.receiveShadow = true;
    child.castShadow = child.material === matBStone || child.material === matBStoneTrim || child.material === matBIron;
  });
  island1Props.add(boiler);

  // ============ 星火 ============
  const starMesh = new THREE.Mesh(makeStarGeometry(), new THREE.MeshStandardMaterial({ color: 0xffe38a, roughness: 0.25, metalness: 0.25, emissive: 0xffb02e, emissiveIntensity: 1.4 }));
  starMesh.scale.setScalar(1.15);
  const sparkGroup = new THREE.Group();
  sparkGroup.add(starMesh);
  const sparkGlow = makeGlowSprite(0xffd36a, 6.0, 0.7);
  sparkGroup.add(sparkGlow);
  const sparkBeamMat = new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.34, blending: THREE.AdditiveBlending, depthWrite: false });
  const sparkBeam = cyl(0.12, 0.75, 22, 10, sparkBeamMat, 0, -1.8, 0);
  sparkGroup.add(sparkBeam);
  sparkGroup.visible = false;
  island1Props.add(sparkGroup);
  const sparkState = { active: false, landed: false, index: -1, x: 0, z: 0, flying: 0, from: new THREE.Vector3(), mid: new THREE.Vector3(), to: new THREE.Vector3() };

  // ============ 云海星环 ============
  const MAX_RING_FLAMES = 16;
  function layoutRingFlames(r, count) {
    if (count === r.flameCount) return;
    r.flameCount = count;
    r.flameMeshes.forEach(mesh => { mesh.count = count; });
    r.flames.forEach((fl, k) => {
      fl.group.visible = k < count;
      if (k >= count) return;
      const a = (k / count) * Math.PI * 2 + r.idx * 0.35;
      fl.group.position.set(Math.cos(a) * 5.2, Math.sin(a) * 5.2, 0.12);
      placeRingFlame(r, fl, k);
    });
  }
  function placeRingFlame(r, fl, index) {
    fl.group.updateMatrix();
    r.flameMeshes.forEach(m => m.setMatrixAt(index, fl.group.matrix));
  }
  const ringsGroup = new THREE.Group();
  ringsGroup.visible = false;
  groundRealmGroup.add(ringsGroup);
  const ringGeo = new THREE.TorusGeometry(5.2, 0.22, 8, 56);
  const dialGeo = new THREE.TorusGeometry(5.95, 0.105, 6, 56);
  const equatorGeo = new THREE.TorusGeometry(5.55, 0.072, 6, 56);
  const tickGeo = new THREE.BoxGeometry();
  const og = new THREE.ConeGeometry(0.36, 1, 6); og.translate(0, 0.5, 0);
  const ig = new THREE.ConeGeometry(0.2, 0.72, 6); ig.translate(0, 0.36, 0);
  const ringObjs = RINGS.map((source, idx) => {
    const def = { ...source };
    const g = new THREE.Group();
    g.position.set(def.x, 40, RING_Z);
    const torusMat = toonMaterial({ map: brass, emissive: def.color, emissiveIntensity: 0.4 + def.prob * 0.9 });
    g.add(new THREE.Mesh(ringGeo, torusMat));
    const dial = new THREE.Group();
    dial.add(new THREE.Mesh(dialGeo, matBBrass));
    const equator = new THREE.Mesh(equatorGeo, matBBrass);
    equator.rotation.x = 0.42;
    equator.rotation.y = 0.36;
    dial.add(equator);
    const ticks = new THREE.InstancedMesh(tickGeo, matBBrass, 24);
    for (let k = 0; k < ticks.count; k++) {
      const a = k * Math.PI / 12, major = k % 3 === 0;
      instancePose.position.set(Math.cos(a) * 5.94, Math.sin(a) * 5.94, 0.03);
      instancePose.rotation.set(0, 0, a);
      instancePose.scale.set(major ? 0.54 : 0.27, major ? 0.25 : 0.13, 0.16);
      instancePose.updateMatrix();
      ticks.setMatrixAt(k, instancePose.matrix);
    }
    dial.add(ticks);
    g.add(dial);
    const halo = makeGlowSprite(def.color, 13 + def.prob * 9, 0.14 + def.prob * 0.42);
    halo.position.z = -0.8;
    halo.renderOrder = 2;
    g.add(halo);
    // 火苗
    // 预建最多 16 枚，setRingProbs 实时改显示数量与高度；默认概率下与 v1 摆放一致
    const flameCount = 6 + Math.round(def.prob * 10);
    const flameH = 0.7 + def.prob * 2.7;
    const outerMat = new THREE.MeshBasicMaterial({ color: def.id === 'gear' ? 0x5f7fd6 : def.id === 'mud' ? 0xa9764d : 0xff9a3a });
    const innerMat = new THREE.MeshBasicMaterial({ color: def.id === 'gear' ? 0xbfd6ff : def.id === 'mud' ? 0xe6b98e : 0xffe690 });
    const flames = [];
    const flameMeshes = [new THREE.InstancedMesh(og, outerMat, MAX_RING_FLAMES), new THREE.InstancedMesh(ig, innerMat, MAX_RING_FLAMES)];
    flameMeshes.forEach(m => { m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; g.add(m); });
    const flameScale = 0.78 + def.prob * 0.56;
    for (let k = 0; k < MAX_RING_FLAMES; k++) {
      const cg = new THREE.Group();
      g.add(cg);
      flames.push({ group: cg, phase: k * 1.31 + idx * 2.0, baseScale: flameScale });
    }
    // 候选字牌
    const label = makeTextSprite({
      title: def.char, subtitle: Math.round(def.prob * 100) + '%', width: 430, height: 236,
      bg: 'rgba(13,11,30,0.9)', border: hex(def.color), borderWidth: 8,
      titleColor: '#fff3d8', subtitleColor: '#3a2618', subtitleBg: '#ffe6a3',
      titleSize: 112, subtitleSize: 58, radius: 38, pad: 16, scale: 3.9, brass: hex(def.color),
    });
    label.position.set(0, 0, 1.05);
    // 星环字牌：在云海和光晕之后画、不吃雾，在云海里始终清晰
    label.renderOrder = 4;
    label.material.fog = false;
    g.add(label);
    ringsGroup.add(g);
    const r = {
      def, group: g, halo, flames, flameMeshes, label, dial, torusMat, wobble: 0, flash: 0, baseX: def.x, idx,
      outerMat, innerMat, outerBase: outerMat.color.clone(), innerBase: innerMat.color.clone(), haloBase: new THREE.Color(def.color),
      baseProb: def.prob, p: def.prob, flameCount: 0, flameH,
    };
    layoutRingFlames(r, flameCount);
    return r;
  });

  // ============ 空气中的光尘 ============
  const moteCount = 90;
  const motePos = new Float32Array(moteCount * 3);
  const moteBase = [];
  for (let i = 0; i < moteCount; i++) {
    const a = rand() * Math.PI * 2, r = 4 + rand() * 40;
    const x = Math.cos(a) * r, z = Math.sin(a) * r, y = 0.8 + rand() * 7.5;
    moteBase.push({ x, y, z, sp: 0.3 + rand() * 0.6, ph: rand() * 6.28 });
    motePos[i * 3] = x; motePos[i * 3 + 1] = y; motePos[i * 3 + 2] = z;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const motes = new THREE.Points(moteGeo, new THREE.PointsMaterial({ color: 0xffd88a, size: 0.55, map: glowTexture(), transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending }));
  motes.frustumCulled = false;
  scene.add(motes);

  // ============ 自然微曲黄土鹅卵石小径：锅炉广场到 6 座字堡 + 前景漫步花径 ============
  function pathSway(along, idx) {
    return Math.sin(along * 0.23 + idx * 1.15) * 1.18 * smoothstep(9.6, 13.5, along);
  }
  const pebbleGeo = new THREE.CylinderGeometry(0.18, 0.23, 0.07, 7);
  const pebbleMat = std(0xffffff, { roughness: 0.88, emissive: 0xff9a4a, emissiveIntensity: 0.05 });
  pebbleMat.userData.tcSkipGeometry = true;
  const pebbleSpots = [];
  const pathDefs = [
    ...TOKENS.map((def, idx) => ({ tx: def.pos[0], tz: def.pos[1], idx, start: 9.2, endPad: 3.5, main: false })),
    { tx: 14.5, tz: 36.0, idx: 6, start: 8.8, endPad: 1.5, main: true },
  ];
  pathDefs.forEach(({ tx, tz, idx, start, endPad, main }) => {
    const len = Math.hypot(tx, tz);
    const ux = tx / len, uz = tz / len, px = -uz, pz = ux;
    const halfW = main ? 1.15 : 0.92;
    for (let d = start; d < len - endPad; d += 0.48) {
      const sway = pathSway(d, idx);
      for (let lane = -1; lane <= 1; lane++) {
        if (rand() < 0.24) continue;
        const off = sway + lane * (halfW * 0.52) + (rand() - 0.5) * 0.26;
        const along = d + (rand() - 0.5) * 0.24;
        const wx = ux * along + px * off, wz = uz * along + pz * off;
        pebbleSpots.push([wx, terrainH(wx, wz) + 0.028, wz, rand()]);
      }
    }
  });
  const pebbles = new THREE.InstancedMesh(pebbleGeo, pebbleMat, pebbleSpots.length);
  const pm = new THREE.Matrix4(), pq = new THREE.Quaternion(), pv = new THREE.Vector3(), ps = new THREE.Vector3(), pe = new THREE.Euler();
  const pebbleCols = [0xa88664, 0xc39f78, 0x997b59, 0xd0b38a];
  pebbleSpots.forEach(([x, y, z, r], i) => {
    const sc = 0.68 + r * 0.56;
    pe.set(0, r * 6.28, 0); pq.setFromEuler(pe);
    pv.set(x, y, z); ps.set(sc, 1, sc * (0.74 + r * 0.3));
    pm.compose(pv, pq, ps);
    pebbles.setMatrixAt(i, pm);
    pebbles.setColorAt(i, tmpC.set(pebbleCols[i % pebbleCols.length]));
  });
  groundRealmGroup.add(pebbles);

  const gravelMat = toonMaterial({ map: makeStuccoTex(0xc69d67, 0x967149) });
  pathDefs.forEach(({ tx, tz, idx, start, endPad, main }) => {
    const len = Math.hypot(tx, tz);
    const ux = tx / len, uz = tz / len, px = -uz, pz = ux;
    const span = Math.max(2, len - endPad - start);
    const segs = 22;
    const width = main ? 2.65 : 2.15;
    const geo = new THREE.PlaneGeometry(width, span, 3, segs);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const localX = pos.getX(i);
      const localZ = pos.getZ(i);
      const along = start + (localZ + span / 2);
      const sway = pathSway(along, idx);
      const taper = 0.86 + 0.16 * Math.sin(along * 1.1 + idx);
      const wx = ux * along + px * (localX * taper + sway);
      const wz = uz * along + pz * (localX * taper + sway);
      pos.setXYZ(i, wx, terrainH(wx, wz) + 0.026, wz);
    }
    geo.computeVertexNormals();
    const pathMesh = new THREE.Mesh(geo, gravelMat);
    pathMesh.receiveShadow = true;
    if (main) groundRealmGroup.add(pathMesh);
    else island1Props.add(pathMesh);
  });

  const guide = new THREE.Group();
  guide.name = 'ground-guide';
  guide.visible = false;
  island1Props.add(guide);
  const glyph = new THREE.Shape();
  glyph.moveTo(-0.52, -0.27);
  glyph.lineTo(0, 0.08); glyph.lineTo(0.52, -0.27);
  glyph.lineTo(0.52, -0.01); glyph.lineTo(0, 0.39); glyph.lineTo(-0.52, -0.01); glyph.closePath();
  const chevronGeo = new THREE.ShapeGeometry(glyph).rotateX(-Math.PI / 2);
  const guideGlow = new THREE.MeshBasicMaterial({ color: 0xffdf76, transparent: true, opacity: 0.89, depthWrite: false, toneMapped: false });
  const chevrons = new THREE.InstancedMesh(chevronGeo, guideGlow, 16);
  chevrons.frustumCulled = false;
  chevrons.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  chevrons.renderOrder = 3;
  const chevronRims = new THREE.InstancedMesh(chevronGeo.clone().scale(1.18, 1, 1.17).translate(0, -0.012, 0),
    new THREE.MeshBasicMaterial({ color: 0xa56c25, transparent: true, opacity: 0.82, depthWrite: false, toneMapped: false }), 16);
  chevronRims.instanceMatrix = chevrons.instanceMatrix;
  chevronRims.frustumCulled = false;
  chevronRims.renderOrder = 2;
  const guideRing = new THREE.Mesh(new THREE.RingGeometry(0.91, 1, 56).rotateX(-Math.PI / 2), guideGlow.clone());
  guideRing.renderOrder = 3;
  const guidePulse = new THREE.Mesh(new THREE.RingGeometry(0.975, 1, 56).rotateX(-Math.PI / 2), guideGlow.clone());
  guidePulse.renderOrder = 3;
  const guideLight = makeGlowSprite(0xffc955, 1, 0.35);
  guideLight.renderOrder = 3;
  guide.add(chevrons, guideRing, guidePulse, guideLight, chevronRims);
  let guideTarget = null, movingCastle;
  function setGuideTarget(targetId) {
    const next = targetId === 'boiler' || targetId === 'spark' || tokens.has(targetId) ? targetId : null;
    if (next !== guideTarget || next === null) guide.visible = false;
    guideTarget = next;
  }

  function updateGuide(time, cameraY) {
    if (!guideTarget || ringsGroup.visible || cameraY > 22.5) { guide.visible = false; return; }
    movingCastle ??= scene.getObjectByName('moving-castle');
    const origin = movingCastle?.position;
    if ((origin && origin.y > 0.75) || (guideTarget === 'spark' && !sparkState.active)) {
      guide.visible = false; return;
    }
    const fixed = tokens.get(guideTarget)?.group.position ?? boiler.position;
    const x = guideTarget === 'spark' ? sparkState.x : fixed.x;
    const z = guideTarget === 'spark' ? sparkState.z : fixed.z;
    const ox = origin?.x ?? 0, oz = origin?.z ?? 8;
    const dx = x - ox, dz = z - oz;
    const dist = Math.hypot(dx, dz);
    const radius = guideTarget === 'spark' ? 2.15 : 3.55;
    const pulse = (time * 0.67) % 1;
    guide.visible = true;
    const y = terrainH(x, z);
    guideRing.position.set(x, y + 0.16, z);
    guideRing.scale.setScalar(radius);
    guideRing.material.opacity = 0.73 + 0.18 * Math.sin(time * 3.8);
    guidePulse.position.set(x, y + 0.17, z);
    guidePulse.scale.setScalar(radius * (1.018 + pulse * 0.24));
    guidePulse.material.opacity = (1 - pulse) * 0.74;
    // The glow sits on the near rim, where the building can't hide it.
    const near = dist > 0.01 ? radius / dist : 0;
    guideLight.position.set(x - dx * near, y + 0.65, z - dz * near);
    guideLight.scale.setScalar(2.4 + Math.sin(time * 3.8) * 0.32);
    const route = dist > radius + 1 ? dist - radius : 0;
    chevrons.count = chevronRims.count = Math.min(16, Math.ceil(route / 1.43));
    const ux = dx / Math.max(dist, 0.01), uz = dz / Math.max(dist, 0.01);
    const bend = Math.min(4.65, dist * 0.45);
    const ax = ox + ux * 1.35 - uz * bend * 0.71, az = oz + uz * 1.35 + ux * bend * 0.71;
    const bx = ox + dx * 0.51 - uz * bend, bz = oz + dz * 0.51 + ux * bend;
    const cx = x - radius * (ux * 0.65 + uz * 0.76), cz = z - radius * (uz * 0.65 - ux * 0.76);
    for (let i = 0; i < chevrons.count; i++) {
      const u = (i + pulse) / chevrons.count;
      const v = 1 - u;
      const px = v * v * ax + 2 * v * u * bx + u * u * cx;
      const pz = v * v * az + 2 * v * u * bz + u * u * cz;
      const vx = v * (bx - ax) + u * (cx - bx), vz = v * (bz - az) + u * (cz - bz);
      const wobble = 0.65 + 0.36 * Math.sin(Math.PI * u);
      instancePose.position.set(px, terrainH(px, pz) + 0.24 + 0.09 * Math.sin(time * 5 - i * 0.8), pz);
      instancePose.scale.setScalar(wobble);
      instancePose.rotation.set(0, Math.atan2(-vx, -vz), 0);
      instancePose.updateMatrix();
      chevrons.setMatrixAt(i, instancePose.matrix);
    }
    chevrons.instanceMatrix.needsUpdate = true;
  }

  // ============ 注意力丝带：城堡到对味字堡的流动金带 ============
  // 每条丝带是一条固定分段的平面，顶点在着色器里沿二次贝塞尔曲线摆放并朝向相机；每帧只改 uniform
  const beamVS = `
    uniform vec3 uA; uniform vec3 uB; uniform vec3 uC; uniform float uWidth;
    varying vec2 vUv;
    void main() {
      vUv = uv;
      float t = uv.y; float it = 1.0 - t;
      vec3 p = it * it * uA + 2.0 * it * t * uB + t * t * uC;
      vec3 tan = normalize(2.0 * it * (uB - uA) + 2.0 * t * (uC - uB));
      vec3 side = normalize(cross(tan, cameraPosition - p));
      float taper = 0.55 + 0.45 * sin(3.14159 * t);
      p += side * (uv.x - 0.5) * uWidth * taper;
      gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
    }`;
  const beamFS = `
    uniform float uTime; uniform float uOpacity; uniform vec3 uColor; uniform vec3 uTint;
    varying vec2 vUv;
    void main() {
      float across = 1.0 - abs(vUv.x - 0.5) * 2.0;
      float core = pow(across, 3.0);
      float soft = pow(across, 1.2);
      float flow = 0.5 + 0.5 * sin(vUv.y * 26.0 - uTime * 5.5);
      float ends = smoothstep(0.0, 0.08, vUv.y) * (1.0 - smoothstep(0.9, 1.0, vUv.y));
      vec3 col = mix(uColor, uTint, smoothstep(0.55, 1.0, vUv.y)) * (0.95 + core * 1.15) + core * 0.32;
      float a = (soft * 0.45 + core * 0.55) * (0.45 + 0.55 * flow) * ends * uOpacity;
      gl_FragColor = vec4(col, a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`;
  const beamGeo = new THREE.PlaneGeometry(1, 1, 1, 40);
  beamGeo.translate(0.5, 0.5, 0);
  const beams = TOKENS.map(() => {
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: true,
      uniforms: {
        uA: { value: new THREE.Vector3() }, uB: { value: new THREE.Vector3() }, uC: { value: new THREE.Vector3() },
        uWidth: { value: 0.4 }, uTime: { value: 0 }, uOpacity: { value: 0 },
        uColor: { value: new THREE.Color(0xffc75a) }, uTint: { value: new THREE.Color(0xfff0b8) },
      },
      vertexShader: beamVS, fragmentShader: beamFS,
    });
    mat.userData.tcAtmosphere = true;
    const mesh = new THREE.Mesh(beamGeo, mat);
    mesh.frustumCulled = false;
    mesh.visible = false;
    mesh.renderOrder = 3;
    island1Props.add(mesh);
    return { mesh, mat, cur: 0, target: 0, width: 0.4, tokenId: null };
  });
  const beamEnd = new THREE.Vector3();
  const beamTint = new THREE.Color(0xfff0b8);

  function setAttentionBeams(origin, targets) {
    const list = Array.isArray(targets) ? targets : [];
    tokens.forEach(tk => { tk.beamBoost = 0; });
    beams.forEach((b, i) => {
      const t = list[i];
      if (!t || !origin) { b.target = 0; b.tokenId = null; return; }
      const w = Math.max(0, Math.min(1, +t.weight || 0));
      const active = t.active !== false;
      if (t.pos) {
        beamEnd.copy(t.pos);
        b.tokenId = null;
      } else {
        const tk = tokens.get(t.id);
        if (!tk) { b.target = 0; b.tokenId = null; return; }
        b.tokenId = t.id;
        if (active) tk.beamBoost = Math.max(tk.beamBoost, w);
        beamEnd.set(tk.def.pos[0], 4.45, tk.def.pos[1]);
        b.mat.uniforms.uTint.value.set(tk.def.accent).lerp(beamTint, 0.4);
      }
      const u = b.mat.uniforms;
      u.uA.value.copy(origin);
      u.uC.value.copy(beamEnd);
      const dist = origin.distanceTo(beamEnd);
      u.uB.value.addVectors(origin, beamEnd).multiplyScalar(0.5);
      u.uB.value.y = Math.max(origin.y, beamEnd.y) + 2.1 + dist * 0.095;
      b.width = (0.16 + 0.52 * w) * (active ? 1 : 0.6);
      b.target = (0.3 + 0.7 * w) * (active ? 1 : 0.22);
    });
  }

  // ============ 中英文招牌刷新 ============
  function applyLabels(labels) {
    if (!labels) return;
    if (labels.tokens) {
      Object.entries(labels.tokens).forEach(([id, v]) => {
        const tk = tokens.get(id);
        if (!tk || !v) return;
        const nextTitle = v.char != null ? formatTokenBannerTitle(tk.def.num, v.char) : tk.sign.userData.textOpts.title;
        const nextSub = v.sign != null ? String(v.sign).replace(/^[“"]+|[”"]+$/g, '') : tk.sign.userData.textOpts.subtitle;
        retextSprite(tk.sign, { title: nextTitle, subtitle: nextSub });
      });
    }
    if (labels.boiler) retextSprite(boilerSign, { title: labels.boiler.title ?? boilerSign.userData.textOpts.title, subtitle: labels.boiler.subtitle ?? boilerSign.userData.textOpts.subtitle });
    if (labels.rings) {
      Object.entries(labels.rings).forEach(([id, v]) => {
        const r = ringObjs.find(o => o.def.id === id);
        if (!r || !v) return;
        retextSprite(r.label, { title: v.char ?? r.label.userData.textOpts.title, subtitle: v.pct ?? r.label.userData.textOpts.subtitle });
      });
    }
  }

  // ============ 36,000 株风吹高山草海与野花甸（32,000 株 5 顶点弯曲草叶 + 4,000 株鲁冰花/雏菊/蒲公英，仅 2 个 Draw Calls） ============
  const avoid = [[0, 0, 8.9], [-32.15, 2.8, 3.35], ...TOKENS.map(t => [t.pos[0], t.pos[1], 3.7]), ...PICKUP_POINTS.map(p => [p[0], p[1], 2.35])];
  const curvedPaths = pathDefs.map(({ tx, tz, idx, start, endPad, main }) => {
    const len = Math.hypot(tx, tz);
    return { ux: tx / len, uz: tz / len, len, idx, start, end: len - endPad, clear: main ? 1.55 : 1.32 };
  });
  const farFrom = (x, z) => {
    if (terrainH(x, z) < LAKE_LEVEL + 0.03) return false;
    if (Math.abs(x + 28) < 3.4 && Math.abs(z + 8) < 2.2) return false;
    if (!avoid.every(([ax, az, d]) => Math.hypot(x - ax, z - az) > d)) return false;
    for (let i = 0; i < curvedPaths.length; i++) {
      const p = curvedPaths[i];
      const along = p.ux * x + p.uz * z;
      if (along >= p.start - 0.5 && along <= p.end + 0.5) {
        const perp = -p.uz * x + p.ux * z;
        if (Math.abs(perp - pathSway(along, p.idx)) < p.clear) return false;
      }
    }
    return true;
  };

  // 5 顶点弯曲高山草叶（v0,v1 草根 -> v2,v3 中腰 -> v4 弯曲草尖，仅 3 个三角形）
  const bladeGeo = new THREE.BufferGeometry();
  bladeGeo.setAttribute('position', new THREE.Float32BufferAttribute([
    -0.075, 0.00, 0.00,
     0.075, 0.00, 0.00,
    -0.048, 0.48, 0.07,
     0.048, 0.48, 0.07,
     0.000, 1.00, 0.23,
  ], 3));
  bladeGeo.setAttribute('normal', new THREE.Float32BufferAttribute([
    0, 0.35, 0.94,  0, 0.35, 0.94,
    0, 0.48, 0.88,  0, 0.48, 0.88,
    0, 0.65, 0.76,
  ], 3));
  bladeGeo.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4]);

  function makeMeadowFoliageMat({ isFlower = false } = {}) {
    const mat = paintMaterial(toonMaterial({ side: THREE.DoubleSide }), isFlower ? 'wildflower-sea-v7' : 'alpine-grass-sea-v7', shader => {
      shader.uniforms.uMeadowTime = meadowTime;
      shader.uniforms.uSunDirection = { value: sunlight };
      shader.uniforms.uDapple = dappleStrength;
      shader.uniforms.uWindGust = windGust;
      shader.uniforms.uShipPos = shipGroundPos;
      shader.uniforms.uRootTint = meadowTint;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>
          uniform float uMeadowTime, uWindGust;
          uniform vec3 uShipPos;
          varying float vBladeH;
          varying float vGustWave;
          varying vec3 vFieldWorld;
        `)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vec3 instRoot = instanceMatrix[3].xyz;
          float camDist = distance(instRoot.xz, cameraPosition.xz);
          float distFade = 1.0 - smoothstep(46.5, 56.5, camDist);
          transformed *= distFade;
          vBladeH = clamp(position.y, 0.0, 1.2);

          // 大尺度行进阵风草浪 + 微风乱流
          float travel = sin(instRoot.x * 0.13 + instRoot.z * 0.17 - uMeadowTime * (2.15 * uWindGust)
                             + 0.7 * sin(instRoot.z * 0.09 + uMeadowTime * 0.8));
          float flutter = sin(instRoot.x * 0.63 - instRoot.z * 0.51 + uMeadowTime * 3.8);
          float bend = (travel * 0.28 + flutter * 0.075 + 0.08) * uWindGust * vBladeH * vBladeH;
          vGustWave = smoothstep(0.1, 0.95, travel * 0.5 + 0.5);
          transformed.x += bend;
          transformed.z += bend * 0.62;
          transformed.y -= bend * bend * 0.34;

          // 飞船周围 4.2m 环形柔顺压草分流
          vec2 toGrass = instRoot.xz - uShipPos.xz;
          float shipDist = length(toGrass);
          float shipNear = (1.0 - smoothstep(1.6, 4.4, shipDist)) * (1.0 - smoothstep(0.5, 3.2, abs(instRoot.y - uShipPos.y)));
          if (shipNear > 0.001 && shipDist > 0.05) {
            vec2 pushDir = toGrass / shipDist;
            transformed.xz += pushDir * (shipNear * 0.55 * vBladeH);
            transformed.y *= (1.0 - 0.52 * shipNear * vBladeH);
          }
          vFieldWorld = instRoot + transformed;
        `);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>
          uniform float uMeadowTime, uDapple;
          uniform vec3 uSunDirection, uRootTint;
          varying float vBladeH;
          varying float vGustWave;
          varying vec3 vFieldWorld;
          float gCloudNoise(vec2 p) {
            vec2 i = floor(p), f = fract(p);
            f = f * f * (3.0 - 2.0 * f);
            vec4 h = fract(sin(dot(i, vec2(31.7, 93.3)) + vec4(0.0, 31.7, 93.3, 125.0)) * 2351.947);
            return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y);
          }
        `)
        .replace('#include <color_fragment>', isFlower ? `#include <color_fragment>
          // 花茎底部自然融入草甸绿，花冠绽放鲜明色彩
          float petalMix = smoothstep(0.26, 0.58, vBladeH);
          diffuseColor.rgb = mix(uRootTint * 0.86, diffuseColor.rgb, petalMix);
        ` : `#include <color_fragment>
          // 草根采样草甸底色零接缝融地，草尖暖杏金黄绿通透受光
          float tipFactor = pow(clamp(vBladeH, 0.0, 1.0), 1.08);
          vec3 tipCol = diffuseColor.rgb * vec3(1.12, 1.09, 0.88) * (1.04 + 0.22 * vGustWave);
          diffuseColor.rgb = mix(uRootTint * 0.88, tipCol, tipFactor);
        `)
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
          vec2 sun = uSunDirection.xz;
          vec2 ground = vFieldWorld.xz - vFieldWorld.y * sun / max(uSunDirection.y, 0.14);
          vec2 q = (ground - normalize(sun + vec2(0.001)) * uMeadowTime * 0.55) * 0.082;
          float cloud = gCloudNoise(q) * 0.72 + gCloudNoise(q * 2.17 + 9.0) * 0.28;
          float shade = smoothstep(0.35, 0.69, cloud) * uDapple;
          reflectedLight.directDiffuse *= mix(vec3(1.14, 1.06, 0.90), vec3(0.24, 0.54, 0.95), shade);
          reflectedLight.indirectDiffuse *= mix(vec3(1.02, 1.0, 0.95), vec3(0.66, 0.85, 1.18), shade * 0.82);
          // 阳光背透草尖暖金菲涅尔逆光轮廓 + 次表面散射
          vec3 viewSun = normalize(mat3(viewMatrix) * uSunDirection);
          float tipMask = clamp(vBladeH, 0.0, 1.0);
          float sss = pow(clamp(dot(-viewSun, geometryViewDir), 0.0, 1.0), 2.0) * tipMask;
          float bladeRim = pow(1.0 - abs(dot(geometryNormal, geometryViewDir)), 2.2) * tipMask * tipMask;
          vec3 warmRim = vec3(0.42, 0.44, 0.10) * sss + vec3(0.36, 0.28, 0.09) * bladeRim * (0.45 + 0.55 * vGustWave);
          reflectedLight.directDiffuse += warmRim * (1.0 - shade * 0.72) * (0.36 + uDapple);
        `);
    });
    mat.userData.tcSkipGeometry = true;
    return mat;
  }

  const GRASS_TARGET = 32000;
  const FLOWER_TARGET = 4000;
  const grass = [], flowers = [], stones = [];
  const leafColors = [0x60b246, 0x7bc64f, 0x4b9d4b, 0x9bd457, 0x67b850, 0x89cc52];
  const flowerPalette = [
    0x9b72e8, // 紫罗兰鲁冰花穗
    0xf08ab2, // 粉霞鲁冰花穗
    0xfff8e6, // 高山白雏菊
    0xffd24c, // 金黄蒲公英
    0x82b4f8, // 勿忘我小蓝花
  ];
  // 黄金角分层采样：近中景高密丰茂，平滑延展至 55m
  let attempt = 0;
  const maxAttempts = 125000;
  while (grass.length < GRASS_TARGET && attempt < maxAttempts) {
    const u = (attempt + 0.5) / maxAttempts;
    attempt++;
    const a = attempt * 2.3999632 + (rand() - 0.5) * 0.14;
    const r = 2.5 + 53.0 * Math.pow(u, 0.60) + (rand() - 0.5) * 1.1;
    if (r > 55.5) continue;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (!farFrom(x, z)) continue;
    const y = terrainH(x, z);
    const patch = Math.sin(x * 0.16 + z * 0.12) + Math.cos(x * 0.09 - z * 0.19);
    const hScale = (0.52 + rand() * 0.62) * (0.88 + 0.18 * patch);
    const wScale = 0.82 + rand() * 0.55;
    const yaw = rand() * Math.PI * 2;
    const idx = grass.length;
    grass.push([x, y - 0.02, z, wScale, hScale, wScale, yaw, leafColors[idx % leafColors.length]]);

    // 按群落斑块生成 4,000 株鲁冰花穗/雏菊/蒲公英野花簇
    if (flowers.length < FLOWER_TARGET && (patch > -0.35 || rand() < 0.35) && idx % 8 === 0) {
      const fx = x + (rand() - 0.5) * 0.45;
      const fz = z + (rand() - 0.5) * 0.45;
      const fy = terrainH(fx, fz);
      const driftCluster = Math.floor((Math.sin(fx * 0.11) + Math.cos(fz * 0.13) + 2.0) * 1.7 + rand() * 0.7) % flowerPalette.length;
      const fSize = 0.62 + rand() * 0.58;
      flowers.push([fx, fy - 0.02, fz, fSize, fSize * (0.85 + rand() * 0.42), fSize, rand() * 6.28, flowerPalette[driftCluster]]);
    }
    if (idx % 950 === 0 && stones.length < 36) {
      stones.push([x, y + 0.14, z, 0.55 + rand() * 0.4, 0.24 + rand() * 0.16, 0.44 + rand() * 0.3, yaw, 0xcfc2ac]);
    }
  }
  while (flowers.length < FLOWER_TARGET) {
    const src = grass[(flowers.length * 7) % Math.max(1, grass.length)];
    if (!src) break;
    const fx = src[0] + (rand() - 0.5) * 0.5, fz = src[2] + (rand() - 0.5) * 0.5;
    const fSize = 0.60 + rand() * 0.52;
    flowers.push([fx, terrainH(fx, fz) - 0.02, fz, fSize, fSize * 1.05, fSize, rand() * 6.28, flowerPalette[flowers.length % flowerPalette.length]]);
  }

  const tuftCloud = instances(bladeGeo, makeMeadowFoliageMat({ isFlower: false }), grass);
  tuftCloud.name = 'alpine-grass';
  tuftCloud.frustumCulled = false;
  groundRealmGroup.add(tuftCloud);

  // 纤巧灵动的高山野花穗（细茎 + 错落小花蕾，近景细腻不显大三角纸片感）
  const wildflowerGeo = new THREE.BufferGeometry();
  wildflowerGeo.setAttribute('position', new THREE.Float32BufferAttribute([
    // 细花茎
    -0.016, 0.00, 0.00,   0.016, 0.00, 0.00,   0.000, 0.56, 0.02,
    // 下层小花瓣 A
    -0.072, 0.52, -0.02,  0.072, 0.52, 0.02,   0.000, 0.66, 0.03,
    // 交叉小花瓣 B
    -0.024, 0.54, 0.072,  0.024, 0.54, -0.072, 0.000, 0.68, 0.02,
    // 鲁冰花上层小穗尖
    -0.044, 0.68, 0.01,   0.044, 0.68, 0.01,   0.000, 0.84, 0.04,
  ], 3));
  wildflowerGeo.computeVertexNormals();
  const wildflowerMesh = instances(wildflowerGeo, makeMeadowFoliageMat({ isFlower: true }), flowers);
  wildflowerMesh.name = 'alpine-wildflowers';
  wildflowerMesh.frustumCulled = false;
  groundRealmGroup.add(wildflowerMesh);
  groundRealmGroup.add(instances(blossomGeo, matTokenRock, stones));

  const trunks = [], cypresses = [], oak = [];
  for (let grove = 0; grove < 18; grove++) {
    const a = grove / 18 * Math.PI * 2 + 0.13;
    const r = 43 + rand() * 25;
    for (let j = 0; j < 4; j++) {
      const x = Math.cos(a) * r + (rand() - 0.5) * 12, z = Math.sin(a) * r + (rand() - 0.5) * 12;
      const y = terrainH(x, z), h = 2.9 + rand() * 3.2;
      trunks.push([x, y + h * 0.3, z, 0.24, h * 0.6, 0.24, j, 0x8b6746]);
      if (grove % 3) {
        cypresses.push([x, y + h * 0.53, z, h * 0.24, h * 0.58, h * 0.24, j, 0x468263],
          [x, y + h * 0.8, z, h * 0.18, h * 0.65, h * 0.18, j, 0x68996b]);
      } else {
        oak.push([x, y + h * 0.78, z, 0.50 * h, 0.36 * h, 0.43 * h, j, 0x679c59],
          [x - h * 0.33, y + h * 0.61, z + 0.2, 0.33 * h, 0.26 * h, 0.3 * h, 1, 0x578b56],
          [x + h * 0.30, y + h * 0.65, z - 0.25, 0.34 * h, 0.32 * h, 0.31 * h, 2, 0x87ad63]);
      }
    }
  }
  const foliageMat = paintMaterial(toonMaterial({ map: makeStuccoTex(0xf2faf0, 0xa7bf9d) }), 'canopy-transmission', shader => {
    shader.uniforms.uCanopySun = { value: sunlight };
    shader.uniforms.uCanopyDay = dappleStrength;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uCanopySun; uniform float uCanopyDay;')
      .replace('#include <opaque_fragment>', `
        vec3 lightDirection = normalize(mat3(viewMatrix) * uCanopySun);
        float throughLeaf = pow(clamp(dot(-lightDirection, geometryViewDir), 0.0, 1.0), 2.1)
                         * smoothstep(-0.1, 0.8, dot(-geometryNormal, lightDirection));
        outgoingLight += vec3(0.37, 0.43, 0.060) * throughLeaf * (0.12 + uCanopyDay);
        #include <opaque_fragment>
      `);
  });
  const canopyNormal = new THREE.Vector3();
  const leafy = [new THREE.IcosahedronGeometry(1, 1), new THREE.DodecahedronGeometry(1, 1)];
  leafy.forEach(geometry => {
    const p = geometry.attributes.position, n = geometry.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      canopyNormal.fromBufferAttribute(p, i).normalize();
      n.setXYZ(i, canopyNormal.x, canopyNormal.y, canopyNormal.z);
    }
  });
  const treeTrunks = instances(new THREE.CylinderGeometry(0.57, 1, 1, 6), matTokenWood, trunks);
  const narrowTrees = instances(leafy[0], foliageMat, cypresses);
  const wideTrees = instances(leafy[1], foliageMat, oak);
  for (const mesh of [treeTrunks, narrowTrees, wideTrees]) {
    mesh.castShadow = mesh.receiveShadow = true;
    groundRealmGroup.add(mesh);
  }

  // Timber, masonry and foliage reuse unit geometry across the meadow props.
  const decorBox = new THREE.BoxGeometry();
  const decorRound = new THREE.CylinderGeometry(1, 1, 1, 8);
  const stoneBatch = [], timberBatch = [], mossBatch = [], roofBatch = [];
  const mossMat = toonMaterial({ map: makeStuccoTex(0xa6be78, 0x72885a) });
  const slateMat = toonMaterial({ map: makeShingleTex(0x71928e, 0x485d62) });
  const softLantern = new THREE.MeshBasicMaterial({ color: 0xffcb7c });
  const lanternBatch = [];

  const sailShape = new THREE.Shape([
    new THREE.Vector2(-0.09, 1.08), new THREE.Vector2(-0.05, 3.95),
    new THREE.Vector2(0.92, 3.92), new THREE.Vector2(0.79, 2.42),
    new THREE.Vector2(0.60, 1.25),
  ]);
  const sailGeo = new THREE.ShapeGeometry(sailShape);
  const sailMat = toonMaterial({ map: makeStuccoTex(0xf2dfbd, 0xceac87), side: THREE.DoubleSide });
  const sailUv = sailGeo.attributes.uv;
  for (let i = 0; i < sailUv.count; i++) sailUv.setXY(i, sailUv.getX(i), sailUv.getY(i) / 4);
  const windmills = [[-38, -22, 0.72], [34, -29, -0.54]].map(([x, z, yaw], i) => {
    const mill = new THREE.Group();
    mill.name = 'cloth-windmill-' + (i + 1);
    mill.position.set(x, terrainH(x, z), z);
    mill.rotation.y = yaw;
    const tower = cyl(1.54, 2.05, 5.9, 9, matTokenRock, 0, 2.95);
    const roof = cone(1.98, 2.5, 10, slateMat, 0, 6.89);
    const sails = new THREE.Group();
    sails.position.set(0, 5.5, 1.85);
    sails.add(instances(decorRound, matTokenWood, [[0, 0, 0.14, 0.36, 0.55, 0.36]]));
    sails.children[0].rotation.x = Math.PI / 2;
    const spokes = new THREE.InstancedMesh(decorBox, matTokenWood, 12);
    const cloth = new THREE.InstancedMesh(sailGeo, sailMat, 4);
    for (let n = 0; n < 4; n++) {
      const a = n * Math.PI / 2;
      instancePose.position.set(0, 0, 0);
      instancePose.rotation.set(0, 0, a);
      instancePose.scale.setScalar(1);
      instancePose.updateMatrix();
      cloth.setMatrixAt(n, instancePose.matrix);
      [[0, 2.1, 0.075, 0.15, 4.0], [0.42, 2.40, 0.07, 0.88, 0.065], [0.45, 3.92, 0.075, 0.97, 0.067]]
        .forEach(([sx, sy, sz, w, h], k) => {
          instancePose.position.set(sx * Math.cos(a) - sy * Math.sin(a), sx * Math.sin(a) + sy * Math.cos(a), sz);
          instancePose.scale.set(w, h, 0.092);
          instancePose.updateMatrix();
          spokes.setMatrixAt(n * 3 + k, instancePose.matrix);
        });
    }
    sails.add(cloth, spokes);
    mill.add(tower, roof, sails, cyl(1.95, 1.99, 0.20, 9, matTokenWood, 0, 5.88),
      box(0.86, 1.5, 0.21, matTokenWood, 0, 0.79, 1.93),
      box(0.47, 0.63, 0.12, matWindow, -0.69, 3.32, 1.51));
    groundRealmGroup.add(mill);
    return sails;
  });

  // The sagging line pivots on its posts. The cloth and lamps sway independently.
  const bunting = [[-33, -29, 0.27], [31, -18, -0.56]].map(([x, z, yaw]) => {
    const span = 12.4;
    const base = new THREE.Group();
    base.name = 'pennants-and-lanterns';
    base.rotation.y = yaw;
    base.position.set(x, terrainH(x, z), z);
    const y = 3.7;
    [-span / 2, span / 2].forEach(px => {
      base.add(box(0.21, y + 0.26, 0.21, matTokenWood, px, y / 2, 0),
        sphere(0.17, matSignBrass, px, y + 0.19, 0, 8, 6));
    });
    const string = new THREE.Group();
    string.position.y = y;
    const sag = u => -0.92 * (1 - u * u);
    const curve = new THREE.CatmullRomCurve3([-1, -0.5, 0, 0.5, 1].map(u => new THREE.Vector3(u * span / 2, sag(u), 0)));
    string.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 18, 0.037, 5, false), matTokenWood));
    const flagGeo = new THREE.BufferGeometry();
    flagGeo.setAttribute('position', new THREE.Float32BufferAttribute([-0.34, 0, 0, 0.34, 0, 0, 0.035, -0.77, 0], 3));
    flagGeo.computeVertexNormals();
    const flags = new THREE.InstancedMesh(flagGeo, toonMaterial({ side: THREE.DoubleSide }), 9);
    const hues = [0xdc7160, 0xe4b857, 0x679eb6, 0x7aaf78, 0xdc91a3];
    for (let i = 0; i < flags.count; i++) flags.setColorAt(i, instanceColor.set(hues[i % hues.length]));
    flags.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    flags.frustumCulled = false;
    string.add(flags);
    const lamps = [-0.70, -0.28, 0.28, 0.70].map(u => {
      const lamp = makeHangingLantern();
      lamp.position.set(u * span / 2, sag(u), 0);
      string.add(lamp);
      return lamp;
    });
    base.add(string);
    groundRealmGroup.add(base);
    return { string, flags, lamps, span, sag };
  });

  // 干垒青苔矮石墙（沿镜湖岸坡与牧场小径自然蜿蜒）
  for (const [x, z, yaw, count] of [[-29, -34, 0.3, 4], [26, -34, -0.24, 4], [-21.5, 4.5, 1.18, 7], [-14.5, 15.8, 0.52, 5], [22.5, 6.0, -0.85, 5]]) {
    for (let row = 0; row < 2; row++) {
      for (let i = -count; i <= count; i++) {
        const offset = i * 0.84 + row * 0.24;
        const bend = Math.sin(i * 0.45) * 0.38;
        const px = x + Math.cos(yaw) * offset + Math.sin(yaw) * bend;
        const pz = z - Math.sin(yaw) * offset + Math.cos(yaw) * bend;
        if (lakeSDF(px, pz) < 0.8) continue;
        const y = terrainH(px, pz) + row * 0.33;
        stoneBatch.push([px, y + 0.18, pz, 0.80, 0.36, 0.52 - row * 0.08, yaw + (i % 2) * 0.11, i % 2 ? 0xc2c3a7 : 0xa3a68c]);
        if (row && i % 2 === 0) mossBatch.push([px + 0.15, y + 0.37, pz, 0.46, 0.11, 0.38, yaw]);
      }
    }
  }

  const bridgeX = -28, bridgeZ = -8;
  const blenderBridge = buildIsland1AssetGroup('archBridge');
  const archY = x => blenderBridge
    ? 0.22 + Math.cos(Math.max(-1, Math.min(1, x / 3.15)) * Math.PI * 0.5) * 0.98
    : 0.28 + Math.cos(x / 3 * Math.PI / 2) * 0.93;
  const plankStep = 0.36, plankWidth = 0.34, plankDepth = 2.85, plankThickness = 0.14;
  if (blenderBridge) {
    blenderBridge.root.position.set(bridgeX, 0, bridgeZ);
    groundRealmGroup.add(blenderBridge.root);
  } else {
    for (let i = -8; i <= 8; i++) {
      const x = plankStep * i;
      timberBatch.push([bridgeX + x, archY(x), bridgeZ, plankWidth, plankThickness, plankDepth, 0,
        i % 2 ? 0xd6b48d : 0xb99a77]);
    }
    // 桥头两岸青苔石墩（溪水已由前景镜湖水道自然贯通桥底）
    for (const bx of [bridgeX - 3.15, bridgeX + 3.15]) {
      stoneBatch.push([bx, terrainH(bx, bridgeZ) + 0.22, bridgeZ, 0.85, 0.52, 3.05, 0, 0xb8b59c]);
    }
    for (const side of [-1, 1]) {
      const z = bridgeZ + side * 1.26;
      for (let i = -2; i <= 2; i++) timberBatch.push([bridgeX + i * 1.34, archY(i * 1.34) + 0.44, z, 0.11, 0.92, 0.11, 0]);
      const rail = new THREE.CatmullRomCurve3([-2.95, -1.6, 0, 1.6, 2.95].map(x => new THREE.Vector3(bridgeX + x, archY(x) + 0.89, z)));
      groundRealmGroup.add(new THREE.Mesh(new THREE.TubeGeometry(rail, 14, 0.085, 5, false), matTokenWood));
    }
  }

  // 镜湖溪畔 Blender 精细半木石砌水车磨坊（带溪水泡沫微光与烟囱炊烟，缺失时优雅略过）
  const blenderWatermill = buildIsland1AssetGroup('watermill');
  let watermillSmoke = null, watermillSplash = null;
  if (blenderWatermill) {
    const millMount = island1Glb?.island1Mounts?.watermill;
    const mx = Array.isArray(millMount?.pos) ? millMount.pos[0] : -32.15;
    const mz = Array.isArray(millMount?.pos) ? millMount.pos[2] : 2.8;
    const my = Array.isArray(millMount?.pos) ? millMount.pos[1] : Math.max(LAKE_LEVEL + 0.26, terrainH(mx, mz) - 0.04);
    blenderWatermill.root.position.set(mx, my, mz);
    blenderWatermill.root.rotation.y = Number.isFinite(millMount?.yaw) ? millMount.yaw : 0.18;
    watermillSmoke = makeGlowSprite(0xffedd9, 1.25, 0);
    watermillSmoke.material.blending = THREE.NormalBlending;
    blenderWatermill.root.add(watermillSmoke);
    watermillSplash = makeGlowSprite(0xdcf6ff, 2.2, 0.34);
    watermillSplash.position.set(1.82, 0.16, 0.15);
    blenderWatermill.root.add(watermillSplash);
    groundRealmGroup.add(blenderWatermill.root);
  }

  const board = new THREE.Shape([
    new THREE.Vector2(-0.95, -0.25), new THREE.Vector2(0.65, -0.25), new THREE.Vector2(1.02, 0),
    new THREE.Vector2(0.66, 0.24), new THREE.Vector2(-0.95, 0.24),
  ]);
  const boardGeo = new THREE.ExtrudeGeometry(board, { depth: 0.09, bevelEnabled: false });
  for (const [x, z, yaw] of [[-28, -13, 0.2], [20, 13, -0.62], [12, -31, 0.37]]) {
    const sign = new THREE.Group();
    sign.name = 'wooden-wayfinding-sign';
    sign.position.set(x, terrainH(x, z), z);
    sign.rotation.y = yaw;
    const arrow = new THREE.Mesh(boardGeo, matTokenWood);
    const second = new THREE.Mesh(boardGeo, matTokenWood);
    arrow.position.set(0, 1.92, 0.13);
    second.position.set(0, 1.35, 0.15);
    second.scale.x = -0.86;
    second.rotation.z = -0.14;
    sign.add(box(0.19, 2.3, 0.19, matTokenWood, 0, 1.15), arrow, second,
      box(0.075, 0.08, 0.035, matSignBrass, -0.24, 1.92, 0.24),
      box(0.075, 0.08, 0.035, matSignBrass, 0.18, 1.35, 0.25));
    groundRealmGroup.add(sign);
  }

  // The missing stretch leaves an open approach between the two relay posts.
  function relayRailPoint(a, gauge = 0, lift = 0.06) {
    const x = (40 + gauge) * Math.cos(a), z = (34 + gauge) * Math.sin(a) - 2;
    return new THREE.Vector3(x, terrainH(x, z) + lift, z);
  }
  const railStart = Math.PI * 0.60, railSpan = Math.PI * 1.80;
  const railAngles = Array.from({ length: 111 }, (_, i) => railStart + railSpan * i / 110);
  for (const a of railAngles) {
    const { x, y, z } = relayRailPoint(a, 0, 0.04);
    const yaw = Math.atan2(-40 * Math.sin(a), 34 * Math.cos(a));
    timberBatch.push([x, y, z, 2.22, 0.15, 0.39, yaw, 0xcaa783]);
  }
  const relayRails = new THREE.Group();
  relayRails.name = 'steam-relay-rail';
  const railMat = toonMaterial({ color: 0x74605b, emissive: 0x9b7750, emissiveIntensity: 0.13 });
  for (const offset of [-0.73, 0.73]) {
    const path = new THREE.CatmullRomCurve3(railAngles.filter((_, i) => i % 2 === 0)
      .map(a => relayRailPoint(a, offset, 0.16)));
    relayRails.add(new THREE.Mesh(new THREE.TubeGeometry(path, 132, 0.09, 5, false), railMat));
  }
  groundRealmGroup.add(relayRails);
  const relayLampMat = toonMaterial({ color: 0xffd17a, emissive: 0xf1a64a, emissiveIntensity: 0.95 });
  for (const a of [railStart + 0.24, railStart + railSpan - 0.24]) {
    const post = new THREE.Group();
    post.name = 'relay-mail-signal';
    post.position.copy(relayRailPoint(a, 2.05, 0));
    post.rotation.y = Math.sin(a) * -0.40;
    post.add(instances(decorRound, railMat, [[0, 1.6, 0, 0.095, 3.2, 0.095], [0, 0.21, 0, 0.26, 0.42, 0.26]]),
      instances(decorBox, matTokenWood, [[0, 2.99, 0, 0.64, 0.73, 0.48], [-0.33, 2.26, 0.05, 1.13, 0.16, 0.18]]),
      instances(decorBox, relayLampMat, [[0, 3.03, 0.25, 0.37, 0.31, 0.04]]),
      instances(decorBox, matSignBrass, [[0, 3.42, 0, 0.80, 0.13, 0.63], [-0.53, 2.26, 0.15, 0.36, 0.09, 0.04]]));
    groundRealmGroup.add(post);
  }

  // ponytail: one reusable relay set serves both sides of the cut. It stays out of normal play.
  const cinemaRelay = new THREE.Group();
  cinemaRelay.name = 'cinema-telegraph-cut';
  cinemaRelay.visible = false;
  scene.add(cinemaRelay);
  const relayCut = new THREE.Vector3(-17, 7.85, -23.5);
  const relayTops = [-25, -9].map((x, i) => new THREE.Vector3(x, i === 0 ? 10.5 : 9.6, -23.5));
  const wireOff = new THREE.Vector3(0, 0.77, 0.75);
  const telegraphGlass = toonMaterial({ color: 0x86d8fb, emissive: 0x3dacdf, emissiveIntensity: 1.1 });
  const telegraphWood = toonMaterial({ map: makeWoodTex(0x71515d, 0x332836) });
  const wireBright = new THREE.MeshBasicMaterial({ color: 0x87ccf0, toneMapped: false });
  const wireDull = toonMaterial({ color: 0x493247, emissive: 0xaa444f, emissiveIntensity: 0.22 });
  const towerBeams = [];
  const wireSpan = new THREE.Group();
  const wireEnds = relayTops.map(() => new THREE.Group());
  cinemaRelay.add(wireSpan, ...wireEnds);
  function wire(parent, material, points, radius) {
    const curve = new THREE.CatmullRomCurve3(points);
    parent.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 24, radius, 5, false), material));
  }
  function relayTimber(from, to, width) {
    const length = from.distanceTo(to);
    const beam = box(width, length, width, telegraphWood);
    beam.position.copy(from).lerp(to, 0.5);
    beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
    cinemaRelay.add(beam);
  }
  relayTops.forEach((top, i) => {
    const side = i ? -1 : 1;
    const ground = terrainH(top.x, top.z);
    for (const z of [-0.86, 0.86]) {
      const foot = new THREE.Vector3(top.x + side * 0.50, ground, top.z + z);
      const crown = new THREE.Vector3(top.x, top.y + 0.65, top.z + z * 0.42);
      relayTimber(foot, crown, 0.35);
      cinemaRelay.add(box(0.72, 0.42, 0.70, matTokenRock, foot.x, ground + 0.07, foot.z));
    }
    for (let j = 1; j < 4; j++) {
      const y = ground + top.y * j / 4;
      cinemaRelay.add(box(0.30, 0.16, 1.50, telegraphWood, top.x + side * 0.24, y, top.z));
      relayTimber(new THREE.Vector3(top.x + side * 0.24, y, top.z + 0.63),
        new THREE.Vector3(top.x + side * 0.22, y + 1.95, top.z - 0.59), 0.13);
    }
    const beacon = makeGlowSprite(0x85cffa, 5.5, 0.37);
    beacon.position.copy(top).add(wireOff);
    towerBeams.push(beacon);
    cinemaRelay.add(beacon, box(0.33, 0.24, 2.46, telegraphWood, top.x, top.y, top.z),
      box(0.88, 0.20, 2.04, matSignBrass, top.x, top.y + 1.00, top.z));
    for (const z of [-0.75, 0.75]) {
      cinemaRelay.add(cyl(0.20, 0.26, wireOff.y, 7, telegraphGlass, top.x, top.y + 0.35, top.z + z));
    }
    wireEnds[i].position.copy(top);
  });
  for (const z of [-0.75, 0.75]) {
    const offset = new THREE.Vector3(0, wireOff.y, z);
    wire(wireSpan, wireBright, [relayTops[0].clone().add(offset), relayCut.clone().add(offset), relayTops[1].clone().add(offset)], 0.065);
    wireEnds.forEach((end, i) => {
      const sign = i ? -1 : 1;
      const points = [offset.clone(), new THREE.Vector3(sign * 2.65, -0.46, z),
        new THREE.Vector3(sign * 4.15, -2.64, z * 1.12), new THREE.Vector3(sign * 3.80, -4.19, z * 1.58)];
      wire(end, wireDull, points, 0.086);
      end.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.17), wireBright));
      end.children.at(-1).position.copy(points.at(-1));
    });
  }
  const relayRailX = -17;
  const railSpots = Array.from({ length: 57 }, (_, i) => {
    const z = -57 + i * 1.04;
    return [relayRailX, terrainH(relayRailX, z) + 0.035, z, 4.22, 0.17, 0.36, Math.sin(i * 2) * 0.035];
  });
  function sampleSurfaceHeight(x, z) {
    const external = surfaceCollider?.(x, z);
    if (Number.isFinite(external)) return external;
    const dx = x - bridgeX;
    if (blenderBridge && Math.abs(dx) <= 3.15 && Math.abs(z - bridgeZ) <= 1.38) {
      return archY(dx) + 0.055;
    }
    const plank = Math.round(dx / plankStep);
    if (Math.abs(plank) <= 8 && Math.abs(dx - plank * plankStep) <= plankWidth / 2 + 1e-6
      && Math.abs(z - bridgeZ) <= plankDepth / 2 + 1e-6) return archY(plank * plankStep) + plankThickness / 2;
    if (cinemaRelay.visible && Math.abs(x - relayRailX) < 2.2) {
      const index = Math.round((z + 57) / 1.04);
      const board = railSpots[index];
      if (board) {
        const [bx, by, bz, width, height, depth, yaw] = board;
        const c = Math.cos(yaw), s = Math.sin(yaw);
        const localX = (x - bx) * c - (z - bz) * s;
        const localZ = (x - bx) * s + (z - bz) * c;
        if (Math.abs(localX) <= width / 2 && Math.abs(localZ) <= depth / 2) return by + height / 2;
      }
    }
    return terrainH(x, z);
  }

  const wetSteel = std(0x55546b, { roughness: 0.19, metalness: 0.28, emissive: 0x3b2831, emissiveIntensity: 0.14 });
  const relaySleepers = instances(decorBox, telegraphWood, railSpots);
  relaySleepers.receiveShadow = true;
  cinemaRelay.add(relaySleepers);
  for (const x of [relayRailX - 1.43, relayRailX + 1.43]) {
    const points = railSpots.filter((_, i) => i % 2 === 0).map(([, y, z]) => new THREE.Vector3(x, y + 0.15, z));
    wire(cinemaRelay, wetSteel, points, 0.105);
  }

  for (const [x, z] of [[-19, -4], [15, -7], [-5, 11], [23, -4], [10, 13], [-12, -29]]) {
    const y = terrainH(x, z);
    stoneBatch.push([x, y + 0.11, z, 0.63, 0.22, 0.63], [x, y + 0.43, z, 0.22, 0.54, 0.22],
      [x, y + 0.72, z, 0.48, 0.13, 0.48]);
    for (const dx of [-0.18, 0.18]) {
      for (const dz of [-0.18, 0.18]) stoneBatch.push([x + dx, y + 0.92, z + dz, 0.095, 0.35, 0.095]);
    }
    roofBatch.push([x, y + 1.13, z, 0.44, 0.33, 0.44, Math.PI / 4]);
    lanternBatch.push([x, y + 0.93, z, 0.30, 0.28, 0.30, Math.PI / 4]);
  }
  const woodwork = instances(decorBox, matTokenWood, timberBatch);
  woodwork.castShadow = woodwork.receiveShadow = true;
  groundRealmGroup.add(instances(decorBox, matTokenRock, stoneBatch), woodwork,
    instances(blossomGeo, mossMat, mossBatch), instances(new THREE.ConeGeometry(1, 1, 4), matTokenRock, roofBatch),
    instances(decorBox, softLantern, lanternBatch));

  for (const [x, z, w, d] of [[43, -40, 14, 9], [39, -56, 17, 11], [-42, -49, 14, 8]]) {
    const steps = [];
    const base = terrainH(x, z) - 0.65;
    for (let i = 0; i < 5; i++) {
      const scale = 1 - i * 0.135;
      steps.push([x + i * 0.75, base + i * 0.98, z - i * 0.32, w * scale, 1.13, d * scale,
        -0.19, [0x91a66a, 0xb2ba73, 0x8aab62, 0x9bb765, 0xb7bd77][i]]);
    }
    const terraces = instances(new THREE.CylinderGeometry(0.98, 1, 1, 25), mossMat, steps);
    terraces.name = 'terraced-hillside';
    groundRealmGroup.add(terraces);
  }

  const balloon = new THREE.Group();
  balloon.name = 'embroidered-hot-air-balloon';
  const envelope = new THREE.SphereGeometry(1, 40, 21);
  const envelopePos = envelope.attributes.position;
  for (let i = 0; i < envelopePos.count; i++) {
    const x = envelopePos.getX(i), y = envelopePos.getY(i), z = envelopePos.getZ(i);
    const panel = Math.cos(Math.atan2(z, x) * 8);
    const radius = (1 + y * 0.32) * (1 + panel * 0.047);
    envelopePos.setXYZ(i, x * radius, y, z * radius);
  }
  envelope.computeVertexNormals();
  const canopy = new THREE.Mesh(envelope, toonMaterial({ map: makeBalloonTex() }));
  canopy.scale.set(3.65, 4.95, 3.65);
  balloon.add(canopy, cyl(0.73, 0.95, 0.81, 10, matTokenWood, 0, -6.08),
    cyl(0.83, 0.85, 0.13, 10, matSignBrass, 0, -5.70));
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + Math.PI / 4;
    const rope = cyl(0.035, 0.035, 1, 5, matTokenWood);
    const start = new THREE.Vector3(Math.cos(a) * 0.88, -4.12, Math.sin(a) * 0.88);
    const end = new THREE.Vector3(Math.cos(a) * 0.61, -5.75, Math.sin(a) * 0.61);
    rope.position.copy(start).lerp(end, 0.5);
    rope.scale.y = start.distanceTo(end);
    rope.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), start.sub(end).normalize());
    balloon.add(rope);
  }
  const burner = makeGlowSprite(0xffad51, 1.75, 0.56);
  burner.position.y = -5.22;
  balloon.add(burner);
  groundRealmGroup.add(balloon);

  const flowerPatches = [[-22, -6], [-27, -24], [12, -14], [29, -11], [9, 13]]
    .map(([x, z]) => [x, terrainH(x, z), z]);
  const extraPetals = [];
  for (const [x, y, z] of flowerPatches) {
    for (let i = 0; i < 28; i++) {
      const a = i * 2.399, r = 2.05 * Math.sqrt(i / 28), size = 0.72 + rand() * 0.58;
      const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
      extraPetals.push([px, terrainH(px, pz) - 0.02, pz, size, size * 1.05, size, a, flowerPalette[i % flowerPalette.length]]);
    }
  }
  const extraFlowerMesh = instances(wildflowerGeo, makeMeadowFoliageMat({ isFlower: true }), extraPetals);
  extraFlowerMesh.frustumCulled = false;
  groundRealmGroup.add(extraFlowerMesh);
  const updatePastoralFlight = createPastoralFlight(groundRealmGroup, flowerPatches);

  function updateLakeSwallows(time) {
    swallowTime.value = time;
    for (let i = 0; i < SWALLOW_COUNT; i++) {
      const cove = i < 6;
      const idx = i % 6;
      const speed = (cove ? 0.52 : 0.44) + idx * 0.045;
      const ph = time * speed + i * 1.047;
      const cx = cove ? -23.5 : -43.5;
      const cz = cove ? 21.5 : -3.5;
      const rx = cove ? 8.8 + idx * 0.85 : 10.5 + idx * 1.1;
      const rz = cove ? 5.2 + idx * 0.55 : 13.0 + idx * 0.9;
      const x = cx + Math.cos(ph) * rx;
      const z = cz + Math.sin(ph * (cove ? 2 : 1)) * rz * (cove ? 0.58 : 1);
      const vx = -Math.sin(ph) * rx * speed;
      const vz = Math.cos(ph * (cove ? 2 : 1)) * (cove ? 2 : 1) * rz * (cove ? 0.58 : 1) * speed;
      const y = LAKE_LEVEL + 0.78 + (idx % 3) * 0.42 + Math.sin(time * 2.3 + i * 1.7) * 0.26;
      const yaw = Math.atan2(vx, vz);
      const bank = THREE.MathUtils.clamp(-Math.sin(ph) * 0.42, -0.48, 0.48);
      instancePose.position.set(x, y, z);
      instancePose.rotation.set(0.06 * Math.sin(time * 3.1 + i), yaw, bank);
      instancePose.scale.setScalar(cove ? 0.78 : 0.88);
      instancePose.updateMatrix();
      lakeSwallows.setMatrixAt(i, instancePose.matrix);
    }
    lakeSwallows.instanceMatrix.needsUpdate = true;
  }

  // 半分辨率平面反射通道（供 pipeline.js 在主通道前调用，低档自动零开销回退）
  const mirrorSize = new THREE.Vector2();
  const mirrorClipPlane = new THREE.Plane();
  const mirrorClipVec = new THREE.Vector4();
  const mirrorQVec = new THREE.Vector4();
  const canMirrorHDR = !!renderer?.capabilities?.isWebGL2 && !!renderer.getContext?.()?.getExtension('EXT_color_buffer_float');
  let inReflectionPass = false;

  function ensureMirrorTarget() {
    renderer.getSize(mirrorSize);
    const dpr = Math.min(renderer.getPixelRatio(), 1.5);
    const w = Math.max(64, Math.min(1024, Math.round(mirrorSize.x * dpr * 0.5)));
    const h = Math.max(64, Math.min(1024, Math.round(mirrorSize.y * dpr * 0.5)));
    if (mirrorRT && mirrorRT.width === w && mirrorRT.height === h) return mirrorRT;
    const prev = mirrorRT;
    mirrorRT = new THREE.WebGLRenderTarget(w, h, {
      type: canMirrorHDR ? THREE.HalfFloatType : THREE.UnsignedByteType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: true,
      generateMipmaps: false,
      colorSpace: THREE.NoColorSpace,
    });
    prev?.dispose();
    return mirrorRT;
  }

  // The rippled lake resolves large silhouettes, not individual signboards,
  // railings or petals. Keep its lighting and moving subjects on layer 1.
  mirrorCam.layers.set(1);
  for (const object of scene.children) {
    if (object !== groundRealmGroup) object.traverse(o => o.layers.enable(1));
  }
  for (const object of groundRealmGroup.children) {
    if (object === island1Props || object === lake || object === tuftCloud ||
        object === wildflowerMesh || object === extraFlowerMesh || object === guide || object === ringsGroup) continue;
    object.traverse(o => o.layers.enable(1));
  }
  island1Props.traverse(o => {
    if (o.isLight || o.castShadow) o.layers.enable(1);
  });
  boiler.traverse(o => { if (o.isMesh && !o.material.transparent) o.layers.enable(1); });

  let mirrorAge = 0;
  const mirrorEye = new THREE.Vector3(), mirrorLook = new THREE.Quaternion();
  const mirrorLens = new THREE.Matrix4();
  function updatePlanarReflection(camera, qualityTier = 'high', dt = 0) {
    if (!renderer || inReflectionPass || qualityTier === 'low' || !groundRealmGroup.visible || !lake.visible) {
      mirrorActive.value = 0;
      return;
    }
    camera.updateMatrixWorld();
    const me = camera.matrixWorld.elements;
    if (me[13] <= LAKE_LEVEL + 0.08) {
      mirrorActive.value = 0;
      return;
    }

    // Ripples animate every frame. Reuse the last world-space projection for
    // at most 1/30 s on a steady camera. Cuts and still captures always redraw.
    mirrorAge += dt;
    if (mirrorActive.value && dt > 0 && mirrorAge < 1 / 30 - 0.0002
        && mirrorEye.distanceToSquared(camera.position) < 0.01
        && Math.abs(mirrorLook.dot(camera.quaternion)) > 0.99999
        && mirrorLens.equals(camera.projectionMatrix)) return;
    mirrorAge = 0;
    mirrorEye.copy(camera.position);
    mirrorLook.copy(camera.quaternion);
    mirrorLens.copy(camera.projectionMatrix);
    const rt = ensureMirrorTarget();
    mirrorCam.matrixAutoUpdate = false;
    const cme = mirrorCam.matrixWorld.elements;
    // 右手系平面镜像基底：X' = S*X, Y' = -S*Y, Z' = S*Z (det = +1，保持正面绕序不翻转)
    cme[0] = me[0];   cme[1] = -me[1];  cme[2] = me[2];   cme[3] = 0;
    cme[4] = -me[4];  cme[5] = me[5];   cme[6] = -me[6];  cme[7] = 0;
    cme[8] = me[8];   cme[9] = -me[9];  cme[10] = me[10]; cme[11] = 0;
    cme[12] = me[12];
    cme[13] = 2 * LAKE_LEVEL - me[13];
    cme[14] = me[14];
    cme[15] = 1;
    mirrorCam.matrixWorldInverse.copy(mirrorCam.matrixWorld).invert();
    mirrorCam.projectionMatrix.copy(camera.projectionMatrix);

    // Lengyel 斜裁近平面：严格裁掉水面以下地形湖底，避免水底穿入倒影
    mirrorClipPlane.normal.set(0, 1, 0);
    mirrorClipPlane.constant = -(LAKE_LEVEL - 0.06);
    mirrorClipPlane.applyMatrix4(mirrorCam.matrixWorldInverse);
    mirrorClipVec.set(
      mirrorClipPlane.normal.x,
      mirrorClipPlane.normal.y,
      mirrorClipPlane.normal.z,
      mirrorClipPlane.constant,
    );
    const proj = mirrorCam.projectionMatrix.elements;
    mirrorQVec.x = (Math.sign(mirrorClipVec.x) + proj[8]) / proj[0];
    mirrorQVec.y = (Math.sign(mirrorClipVec.y) + proj[9]) / proj[5];
    mirrorQVec.z = -1.0;
    mirrorQVec.w = (1.0 + proj[10]) / proj[14];
    const dot = mirrorClipVec.dot(mirrorQVec);
    if (Math.abs(dot) > 1e-5) {
      mirrorClipVec.multiplyScalar(2.0 / dot);
      proj[2] = mirrorClipVec.x;
      proj[6] = mirrorClipVec.y;
      proj[10] = mirrorClipVec.z + 1.0 - 0.00005;
      proj[14] = mirrorClipVec.w;
    }
    mirrorCam.projectionMatrixInverse.copy(mirrorCam.projectionMatrix).invert();
    mirrorMatrix.multiplyMatrices(mirrorCam.projectionMatrix, mirrorCam.matrixWorldInverse);

    const prevTarget = renderer.getRenderTarget();
    const prevFace = renderer.getActiveCubeFace();
    const prevMip = renderer.getActiveMipmapLevel();
    const prevTone = renderer.toneMapping;
    const prevAutoClear = renderer.autoClear;
    const prevShadowAuto = renderer.shadowMap.autoUpdate;
    const prevShadowUpdate = renderer.shadowMap.needsUpdate;

    inReflectionPass = true;
    try {
      renderer.toneMapping = THREE.NoToneMapping;
      renderer.autoClear = true;
      renderer.shadowMap.autoUpdate = false;
      if (sunLight.shadow.map) renderer.shadowMap.needsUpdate = false;
      renderer.setRenderTarget(rt);
      renderer.clear(true, true, false);
      renderer.render(scene, mirrorCam);
      mirrorTexUniform.value = rt.texture;
      mirrorActive.value = 1;
    } catch (_) {
      mirrorActive.value = 0;
    } finally {
      inReflectionPass = false;
      renderer.shadowMap.autoUpdate = prevShadowAuto;
      renderer.shadowMap.needsUpdate = prevShadowUpdate;
      renderer.autoClear = prevAutoClear;
      renderer.toneMapping = prevTone;
      renderer.setRenderTarget(prevTarget, prevFace, prevMip);
    }
  }
  scene.userData.tcUpdatePlanarReflection = updatePlanarReflection;

  function posePort(time) {
    windmills.forEach((sails, i) => { sails.rotation.z = i * 0.53 + time * (i ? 0.38 : 0.46); });
    const a = time * 0.055;
    balloon.position.set(-1 - 45 * Math.cos(a), 27 + Math.sin(a * 4.0) * 2.8, -43 + 23 * Math.sin(a));
    balloon.rotation.y = a * 1.2;
    balloon.rotation.z = Math.sin(time * 0.92) * 0.066;
  }

  function updatePastoral(time, inAir) {
    valleyMistUniforms.uTime.value = time;
    tyndallUniforms.uTime.value = time;
    if (!groundRealmGroup.visible) return;
    lakeTime.value = time;
    updateLakeSwallows(time);
    posePort(time);
    if (watermillSmoke) {
      const mProg = (time * 0.36 + 0.25) % 1;
      watermillSmoke.position.set(-1.35 + mProg * 0.55, 5.72 + mProg * 1.65, -0.88 - mProg * 0.2);
      watermillSmoke.scale.setScalar(0.68 + mProg * 0.88);
      watermillSmoke.material.opacity = Math.sin(Math.PI * mProg) * 0.42;
    }
    if (watermillSplash) {
      watermillSplash.material.opacity = 0.26 + 0.10 * Math.sin(time * 5.4);
      watermillSplash.scale.setScalar(2.05 + 0.25 * Math.sin(time * 4.1));
    }
    bunting.forEach(({ string, flags, lamps, span, sag }, j) => {
      string.rotation.x = Math.sin(time * 1.3 + j) * 0.17;
      for (let i = 0; i < flags.count; i++) {
        const u = (i - 4) * 0.19;
        instancePose.position.set(u * span / 2, sag(u), 0);
        instancePose.rotation.set(0.30 * Math.sin(time * 3.0 - i * 0.57 + j), 0.11 * Math.sin(time * 2.4 + i), 0.12 * u);
        instancePose.scale.setScalar(1);
        instancePose.updateMatrix();
        flags.setMatrixAt(i, instancePose.matrix);
      }
      flags.instanceMatrix.needsUpdate = true;
      lamps.forEach((lamp, i) => { lamp.rotation.x = Math.sin(time * 2.1 + i + j * 2) * 0.21; });
    });
    updatePastoralFlight(time, inAir);
  }

  // ============ 四大时段光影剧场（晴空 / 晚霞 / 星夜 / 雷雨）与章节主题 ============
  function srgbVec(v, out) {
    const h = tmpC.set(v).getHex();
    return out.set((h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255);
  }

  const MOOD_PRESETS = {
    day: {
      sky: [0xffeac4, 0x7ec2f5, 0x3482dc, 0x1652ad, 0xfff0d4, 0x8dc7f4],
      fog: 0xc4e2f8, density: 0.00135, accent: 0xffc668, ground: 0x529252, meadow: 0x58a84a,
      hemi: 0x529af5, bounce: 0xdba96e, light: 0xffe4ab, rim: 0xffcf7e,
      sunIntensity: 3.06, hemiIntensity: 1.56, rimIntensity: 1.22,
      clouds: [0xfffcf4, 0x7ea2d4, 0xffeab8], hills: [0xffffff, 0xffffff, 0xffffff],
      sun: 1.08, sunDisc: 0.44, rays: 0.34, sunDir: [-0.42, 0.38, -0.824], sunPos: [-48, 50, 42],
      aurora: 0, stars: 0, moon: 0, mistColor: 0xdff0ff, mistOpacity: 0.22,
      lakeDeep: 0x0c4a68, lakeShallow: 0x26929a, windowGlow: 0.56, wind: 1.0, storm: false,
      ibl: { topHex: 0x2268c4, horizonHex: 0xdaf0fc, groundHex: 0x5c8c4c, sunHex: 0xffe4aa, sunStrength: 1.62 },
    },
    sunset: {
      sky: [0xffca7a, 0xf2854e, 0xb6567d, 0x262b69, 0xffbc70, 0xe87962],
      fog: 0xe6ad8a, density: 0.0023, accent: 0xffa85c, ground: 0x8a7d52, meadow: 0x728f47,
      hemi: 0xd99bc2, bounce: 0xc9885c, light: 0xffb868, rim: 0xff9f7a,
      sunIntensity: 2.66, hemiIntensity: 1.36, rimIntensity: 0.96,
      clouds: [0xffe0bc, 0x8a567e, 0xffad5c], hills: [0xffd4be, 0xffd4be, 0xffd4be],
      sun: 1.18, sunDisc: 1.36, rays: 0.92, sunDir: [-0.46, 0.145, -0.876], sunPos: [-58, 24, -74],
      aurora: 0, stars: 0.06, moon: 0, mistColor: 0xffcfa8, mistOpacity: 0.48,
      lakeDeep: 0x293257, lakeShallow: 0x94685e, windowGlow: 1.05, wind: 0.95, storm: false,
      ibl: { topHex: 0x4b3b78, horizonHex: 0xffbd78, groundHex: 0x6e6542, sunHex: 0xffab5e, sunStrength: 1.75 },
    },
    starlight: {
      sky: [0x274c7e, 0x183463, 0x0c1d44, 0x050b21, 0x2f588c, 0x1d3d70],
      fog: 0x1d365e, density: 0.0024, accent: 0xffd184, ground: 0x2c4a58, meadow: 0x325f4e,
      hemi: 0x4d73b8, bounce: 0x2b425c, light: 0xc2daff, rim: 0x8bb8ff,
      sunIntensity: 0.94, hemiIntensity: 1.12, rimIntensity: 1.16,
      clouds: [0xcbe2fc, 0x3e5885, 0x9ec8fc], hills: [0x9eb7e2, 0x9eb7e2, 0x9eb7e2],
      sun: 0, sunDisc: 0, rays: 0, sunDir: [-0.27, 0.32, -0.91], sunPos: [-52, 64, -68],
      aurora: 0.12, stars: 1.0, moon: 1.0, mistColor: 0x8cb8e0, mistOpacity: 0.54,
      lakeDeep: 0x071a30, lakeShallow: 0x164466, windowGlow: 1.56, wind: 0.80, storm: false,
      ibl: { topHex: 0x0b1a3d, horizonHex: 0x2c5386, groundHex: 0x1e3844, sunHex: 0xbcd8ff, sunStrength: 0.68 },
    },
    storm: {
      sky: [0x435375, 0x2b3657, 0x171f3a, 0x090d1e, 0x526285, 0x333f63],
      fog: 0x313d5e, density: 0.0039, accent: 0x8eb5ff, ground: 0x3a5454, meadow: 0x3d6b4c,
      hemi: 0x6f84b8, bounce: 0x3d4d5e, light: 0x9cb4eb, rim: 0x7ea6ff,
      sunIntensity: 1.06, hemiIntensity: 1.18, rimIntensity: 1.24,
      clouds: [0x8494ba, 0x232a47, 0xa8bef0], hills: [0x7d8fb3, 0x7d8fb3, 0x7d8fb3],
      sun: 0.08, sunDisc: 0, rays: 0.05, sunDir: [-0.37, 0.42, -0.82], sunPos: [-42, 54, -48],
      aurora: 0, stars: 0.12, moon: 0, mistColor: 0x6c7fa3, mistOpacity: 0.62,
      lakeDeep: 0x0d2238, lakeShallow: 0x24495e, windowGlow: 1.42, wind: 1.92, storm: true,
      ibl: { topHex: 0x161e38, horizonHex: 0x48587a, groundHex: 0x2b403c, sunHex: 0x9db6f0, sunStrength: 0.55 },
    },
  };

  const THEMES = {
    ch1: { ...MOOD_PRESETS.day },
    ch2: {
      ...MOOD_PRESETS.sunset,
      sky: [0xffd896, 0xf6a168, 0xc87478, 0x2e4e94, 0xffca88, 0xee9878],
      accent: 0x7fe0cf, rays: 0.85, sunDisc: 1.1,
    },
    ch3: {
      ...MOOD_PRESETS.day,
      sky: [0xceece4, 0x89c7c4, 0x4b879c, 0x275378, 0xdcf0e0, 0x9fd4d4],
      fog: 0xa3cccb, density: 0.0024, accent: 0x7cead9, ground: 0x5c8c7e, meadow: 0x4e8c6d,
      clouds: [0xeaf6ea, 0x86a3b0, 0xffe8b8], hills: [0xd2eae2, 0xd2eae2, 0xd2eae2],
      sun: 0.55, rays: 0.12, mistColor: 0xdff2ee, mistOpacity: 0.52,
      ibl: { topHex: 0x2d5e84, horizonHex: 0xc2e6e0, groundHex: 0x487862, sunHex: 0xffe6b6, sunStrength: 0.95 },
    },
    ch4: { ...MOOD_PRESETS.starlight },
    ch5: { ...MOOD_PRESETS.sunset, accent: 0xf5ab62 },
    ch6: {
      ...MOOD_PRESETS.starlight,
      sky: [0x356b7a, 0x214a68, 0x162b58, 0x08112e, 0x498486, 0x2c5c7a],
      fog: 0x274c66, accent: 0xabefc4, aurora: 0.86, stars: 0.92, moon: 0.92,
      clouds: [0xd8f4ee, 0x466388, 0xb8f0d8], hills: [0xaad4d8, 0xaad4d8, 0xaad4d8],
      mistColor: 0x9ad4d2,
      ibl: { topHex: 0x12264f, horizonHex: 0x458086, groundHex: 0x254d4c, sunHex: 0xaef2ce, sunStrength: 0.78 },
    },
    clinic: {
      ...MOOD_PRESETS.storm,
      sky: [0x584d73, 0x3b365c, 0x201e45, 0x0d0d26, 0x7c6885, 0x4b4269],
      fog: 0x3e3a5c, accent: 0xffad6b, stars: 0.55, moon: 0.45, storm: false, wind: 1.15,
    },
    forge: {
      ...MOOD_PRESETS.sunset,
      sky: [0xffe4b2, 0xf8b07e, 0xa87690, 0x425e94, 0xffd698, 0xf2b08a],
      fog: 0xe2bea2, accent: 0xffb76b, sun: 0.98, rays: 0.68, sunDisc: 0.95,
    },
  };
  const SKY_KEYS = ['uHorizon', 'uDusk', 'uMid', 'uTop', 'uHaze', 'uBelt'];
  const cloudKeys = ['uCream', 'uLilac', 'uRim'];
  const sunPalette = theme => theme.hemi ?? (theme.stars > 0.45 ? 0x1e2348
    : (theme.sun > 0.9 && theme.rays < 0.4 ? 0x5b6fa8 : 0x6a4f8c));
  const bouncePalette = theme => theme.bounce ?? (theme.sun > 0.9 && theme.rays < 0.4 ? 0xe8c77a : 0xf29a6b);
  const themeAccent = new THREE.Color();
  const lampBase = new THREE.Color(0xffc46a), moteBase0 = new THREE.Color(0xffd88a);
  const mixTmp = new THREE.Color();
  const targetSunDir = new THREE.Vector3(-0.38, 0.36, -0.85).normalize();
  const targetSunPos = new THREE.Vector3(-46, 62, 38);
  let themeAur = 0, themeId = 'ch1', lastChapterArg = { id: 'ch1' }, themeT;
  let stormFlashTimer = 1.1, stormFlashValue = 0;

  function buildTargetFromPreset(pre, customTheme = null, keyTag = 'ch1') {
    const sky = pre.sky.map(v => srgbVec(v, new THREE.Vector3()));
    if (customTheme?.skyHorizon != null) {
      srgbVec(customTheme.skyHorizon, sky[0]);
      sky[4].copy(sky[0]);
    }
    if (customTheme?.skyMid != null) srgbVec(customTheme.skyMid, sky[2]);
    if (customTheme?.skyTop != null) srgbVec(customTheme.skyTop, sky[3]);
    if (customTheme?.skyHorizon != null || customTheme?.skyMid != null) {
      sky[1].lerpVectors(sky[0], sky[2], 0.55);
      sky[5].copy(sky[1]);
    }
    const sunDirArr = pre.sunDir ?? [-0.38, 0.36, -0.85];
    const sunPosArr = pre.sunPos ?? [-46, 62, 38];
    targetSunDir.set(sunDirArr[0], sunDirArr[1], sunDirArr[2]).normalize();
    targetSunPos.set(sunPosArr[0], sunPosArr[1], sunPosArr[2]);
    themeT = {
      ...pre,
      sky,
      hemi: sunPalette(pre),
      bounce: bouncePalette(pre),
      density: pre.density ?? (0.0020 + (pre.stars ?? 0) * 0.0008),
      accent: customTheme?.accentHex ?? pre.accent,
      clouds: pre.clouds.map(v => srgbVec(v, new THREE.Vector3())),
      sunDisc: pre.sunDisc ?? 0.35,
      sunIntensity: pre.sunIntensity ?? (2.42 - 1.48 * (pre.stars ?? 0)),
      hemiIntensity: pre.hemiIntensity ?? (1.48 - 0.36 * (pre.stars ?? 0)),
      rimIntensity: pre.rimIntensity ?? (0.78 + (pre.stars ?? 0) * 0.34),
      moon: pre.moon ?? ((pre.stars ?? 0) > 0.5 ? 1 : 0),
      mistColor: pre.mistColor ?? 0xf2f7fc,
      mistOpacity: pre.mistOpacity ?? 0.44,
      meadow: pre.meadow ?? 0x5a994f,
      lakeDeep: pre.lakeDeep ?? 0x0e465c,
      lakeShallow: pre.lakeShallow ?? 0x2a888c,
      windowGlow: pre.windowGlow ?? (0.50 + (pre.stars ?? 0) * 1.0),
      wind: pre.wind ?? 1.0,
      storm: !!pre.storm,
    };
    const ibl = pre.ibl ?? {
      topHex: pre.sky[3], horizonHex: pre.sky[0], groundHex: pre.ground, sunHex: pre.light,
      sunStrength: 0.45 + (pre.sun ?? 0) * 1.05,
    };
    skySunDir.copy(targetSunDir);
    updateEnvironmentIBL(keyTag, ibl);
  }

  function applyChapterTheme(theme) {
    lastChapterArg = typeof theme === 'string' ? { id: theme } : (theme ?? { id: 'ch1' });
    const id = lastChapterArg.id;
    themeId = Object.hasOwn(THEMES, id) ? id : 'ch1';
    if (atmosphereMood !== 'auto' && Object.hasOwn(MOOD_PRESETS, atmosphereMood)) {
      buildTargetFromPreset(MOOD_PRESETS[atmosphereMood], null, 'mood:' + atmosphereMood);
      return;
    }
    buildTargetFromPreset(THEMES[themeId], lastChapterArg, 'theme:' + themeId);
  }

  function setAtmosphereMood(mood = 'auto', { immediate = true } = {}) {
    const normalized = mood === 'auto' || Object.hasOwn(MOOD_PRESETS, mood) ? mood : 'auto';
    atmosphereMood = normalized;
    if (normalized === 'auto') {
      applyChapterTheme(lastChapterArg);
    } else {
      buildTargetFromPreset(MOOD_PRESETS[normalized], null, 'mood:' + normalized);
      if (normalized === 'starlight') {
        spawnShootingStar(0.32);
        meteorState.progress = 0.46;
      } else if (normalized === 'storm') {
        stormFlashValue = 0.72;
        stormFlashTimer = 1.8;
      } else {
        stormFlashValue = 0;
        skyMat.uniforms.uStormFlash.value = 0;
      }
    }
    if (immediate) updateTheme(100);
    return atmosphereMood;
  }

  function getAtmosphereMood() {
    return atmosphereMood;
  }

  function updateTheme(dt) {
    const k = Math.min(1, dt * 3.2);
    SKY_KEYS.forEach((key, i) => skyMat.uniforms[key].value.lerp(themeT.sky[i], k));
    cloudKeys.forEach((key, i) => seaUniforms[key].value.lerp(themeT.clouds[i], k));
    seaUniforms.uCloudLight.value += (1 - 0.54 * themeT.stars - seaUniforms.uCloudLight.value) * k;
    skyMat.uniforms.uSun.value += (themeT.sun - skyMat.uniforms.uSun.value) * k;
    skyMat.uniforms.uSunDisc.value += (themeT.sunDisc - skyMat.uniforms.uSunDisc.value) * k;
    skyMat.uniforms.uRays.value += (themeT.rays - skyMat.uniforms.uRays.value) * k;
    skyMat.uniforms.uNight.value += (themeT.stars - skyMat.uniforms.uNight.value) * k;
    skySunDir.lerp(targetSunDir, k).normalize();
    // The shadow camera follows the view. Interpolate the sun relative to its target.
    sunLight.position.sub(sunLight.target.position).lerp(targetSunPos, k);
    sunlight.copy(sunLight.position).normalize();
    sunLight.position.add(sunLight.target.position);
    scene.fog?.color.lerp(mixTmp.set(themeT.fog), k);
    const fogDensity = themeT.density * (groundRealmGroup.visible ? 1 : 1.45);
    if (scene.fog?.isFogExp2) scene.fog.density += (fogDensity - scene.fog.density) * k;
    dappleStrength.value += (0.08 + 0.42 * clamp01(themeT.sun) - dappleStrength.value) * k;
    themeAccent.lerp(mixTmp.set(themeT.accent), k);
    themeAur += (themeT.aurora - themeAur) * k;
    farGround.material.color.lerp(mixTmp.set(themeT.ground), k);
    meadowTint.value.lerp(mixTmp.set(themeT.meadow), k);
    lakeDeepTint.value.lerp(mixTmp.set(themeT.lakeDeep), k);
    lakeShallowTint.value.lerp(mixTmp.set(themeT.lakeShallow), k);
    valleyMistUniforms.uMistColor.value.lerp(mixTmp.set(themeT.mistColor), k);
    valleyMistUniforms.uOpacity.value += (themeT.mistOpacity - valleyMistUniforms.uOpacity.value) * k;
    matWindow.emissiveIntensity += (themeT.windowGlow - matWindow.emissiveIntensity) * k;
    hemi.color.lerp(mixTmp.set(themeT.hemi), k);
    hemi.groundColor.lerp(mixTmp.set(themeT.bounce), k);
    sunLight.color.lerp(mixTmp.set(themeT.light), k);
    sunLight.intensity += (themeT.sunIntensity + stormFlashValue * 2.1 - sunLight.intensity) * k;
    hemi.intensity += (themeT.hemiIntensity + stormFlashValue * 0.55 - hemi.intensity) * k;
    rimLight.color.lerp(mixTmp.set(themeT.rim), k);
    rimLight.intensity += (themeT.rimIntensity + stormFlashValue * 1.4 - rimLight.intensity) * k;
    ridgeMats.forEach((m, i) => m.color.lerp(mixTmp.set(themeT.hills[i] ?? 0xffffff), k));
    const starAlpha = stars.material.uniforms.uOpacity;
    starAlpha.value += (themeT.stars - starAlpha.value) * k;
    stars.visible = starAlpha.value > 0.004;
    const moonAlpha = moonMat.uniforms.uOpacity;
    moonAlpha.value += (themeT.moon - moonAlpha.value) * k;
    moon.material.opacity = moonAlpha.value;
    moon.visible = moonGlow.visible = moonAlpha.value > 0.004;
    moonGlow.material.opacity = moonAlpha.value * 0.42;
    lampOrbs.forEach(l => l.glow.material.color.copy(lampBase).lerp(themeAccent, 0.46));
    pebbleMat.emissive.copy(mixTmp.set(0xffd2a4).lerp(themeAccent, 0.3));
    motes.material.color.copy(moteBase0).lerp(themeAccent, 0.35);
  }

  const storm = {
    ...THEMES.clinic, sky: [0x383b66, 0x252c58, 0x131735, 0x080d27, 0x656a9c, 0x50446e],
    clouds: [0x858fba, 0x222340, 0x907b9c], fog: 0x293457, hemi: 0x97a8e4, light: 0x93a9e7, rim: 0x7299ff,
  };
  const daylight = {
    ...THEMES.ch1, sky: [0xffe2aa, 0xbedbf8, 0x718dd9, 0x3169b4, 0xffce8f, 0xd6bde2],
    fog: 0xbacbe5, light: 0xffd28c, rays: 1,
  };
  const rupture = {
    ...THEMES.clinic, sky: [0x753f66, 0x41294f, 0x21132e, 0x0d0b24, 0xba686d, 0x6d355b],
    clouds: [0x9c6080, 0x3b284b, 0xdc847b], fog: 0x4f2c4d, hemi: 0xbe9dcf, light: 0xeb8a88, rim: 0xa493ff,
  };
  const dawn = {
    ...THEMES.forge, sky: [0xffd7b7, 0xe6adad, 0x8a83ad, 0x354d7d, 0xffcf94, 0xf1aeaf],
    fog: 0xdfb6b3, stars: 0.30, aurora: 0.97,
  };
  const cinemaThemes = [storm, daylight, rupture, dawn].map(theme => ({
    ...theme, sky: theme.sky.map(hex => srgbVec(hex, new THREE.Vector3())),
    clouds: theme.clouds.map(hex => srgbVec(hex, new THREE.Vector3())),
    hemi: sunPalette(theme), bounce: bouncePalette(theme),
  }));
  let cinemaHome = null;
  const cinemaSkyKeys = [...SKY_KEYS, 'uSun', 'uRays', 'uNight', 'uAurora', 'uTime', 'uStormFlash'];
  const cinemaHidden = [guide, sparkGroup, ringsGroup, boilerSign, ...Array.from(tokens.values(), token => token.sign)];
  const relayTrackProp = tokens.get('e').group;
  const cinematicLights = [
    [farGround.material, 'color', 'ground'], [hemi, 'color', 'hemi'],
    [hemi, 'groundColor', 'bounce'], [sunLight, 'color', 'light'], [rimLight, 'color', 'rim'],
  ];

  function setCinemaEnvironment(shot = null) {
    const sky = skyMat.uniforms;
    const star = stars.material.uniforms;
    if (!shot) {
      if (!cinemaHome) return;
      for (const [target, key, value] of cinemaHome.restore) {
        if (value?.isColor || value?.isVector3 || value?.isEuler) target[key].copy(value);
        else target[key] = value;
      }
      scene.fog = cinemaHome.previousFog;
      cinemaHome = null;
      cinemaRelay.visible = false;
      return;
    }
    if (!cinemaHome) {
      const restore = [];
      const save = (target, key) => {
        const value = target[key]?.clone?.() ?? target[key];
        restore.push([target, key, value]);
        return value;
      };
      const previousFog = scene.fog;
      if (!previousFog?.isFogExp2) scene.fog = new THREE.FogExp2(previousFog?.color ?? 0xc5dbe2, 0.006);
      const colorsInCinema = [[scene.fog, 'color', 'fog'], ...cinematicLights];
      const skyValues = Object.fromEntries(cinemaSkyKeys.map(key => [key, save(sky[key], 'value')]));
      const cloudValues = cloudKeys.map(key => save(seaUniforms[key], 'value'));
      const colors = colorsInCinema.map(([target, key]) => save(target, key));
      const light = [save(hemi, 'intensity'), save(sunLight, 'intensity'), save(rimLight, 'intensity')];
      const density = save(scene.fog, 'density');
      const dapple = save(dappleStrength, 'value');
      const seaFade = save(seaUniforms.uFade, 'value');
      const cloudLight = save(seaUniforms.uCloudLight, 'value');
      const starAlpha = save(star.uOpacity, 'value');
      const moonAlpha = save(moonMat.uniforms.uOpacity, 'value');
      const moonGlowAlpha = save(moonGlow.material, 'opacity');
      const ribbonsAlpha = ribbons.map(({ mat }) => save(mat.uniforms.uOpacity, 'value'));
      const hidden = cinemaHidden.map(object => save(object, 'visible'));
      const trackProp = save(relayTrackProp, 'visible');
      const cumulusVisible = save(cumulus, 'visible');
      save(cloudSea.position, 'y');
      save(seaPuffs.position, 'y');
      save(scene, 'environmentIntensity');
      save(valleyMistUniforms.uMistColor, 'value');
      save(valleyMistUniforms.uOpacity, 'value');
      save(valleyMistUniforms.uTime, 'value');
      [groundRealmGroup, cloudSea, seaPuffs, stars, moon, moonGlow, ...ribbons.map(r => r.mesh)].forEach(object => save(object, 'visible'));
      for (const token of tokens.values()) {
        for (const badge of [token.badge, token.qBadge, token.warnGlow]) {
          save(badge, 'visible');
          badge.visible = false;
        }
      }
      save(cloudSea.material, 'depthWrite');
      for (const uniform of [star.uTime, seaUniforms.uTime, meadowTime, clothTime, lakeTime, ...ribbons.map(r => r.mat.uniforms.uTime)]) {
        save(uniform, 'value');
      }
      const balloonPosition = save(balloon, 'position');
      const balloonRotation = save(balloon, 'rotation');
      const sailRotation = windmills.map(sails => save(sails, 'rotation'));
      cinemaHome = {
        restore, previousFog, skyValues, cloudValues, colorsInCinema, colors, light, density, dapple,
        cumulusVisible, seaFade, cloudLight, starAlpha, moonAlpha, moonGlowAlpha,
        ribbonsAlpha, hidden, trackProp, balloonPosition, balloonRotation, sailRotation,
      };
    }
    const { act = 0, time = 0, broken = false, flash = 0, cloud = 0, home = 0 } = shot;
    const palette = cinemaThemes[shot.theme] ? shot.theme : (cinemaThemes[act] ? act : 0);
    const theme = cinemaThemes[palette];
    const old = cinemaHome;
    const mix = (a, b) => THREE.MathUtils.lerp(a, b, home);
    SKY_KEYS.forEach((key, i) => sky[key].value.copy(theme.sky[i]).lerp(old.skyValues[key], home));
    cloudKeys.forEach((key, i) => seaUniforms[key].value.copy(theme.clouds[i]).lerp(old.cloudValues[i], home));
    seaUniforms.uCloudLight.value = mix(1 - 0.37 * theme.stars + 0.26 * flash, old.cloudLight);
    sky.uSun.value = mix(theme.sun, old.skyValues.uSun);
    sky.uRays.value = mix(theme.rays, old.skyValues.uRays);
    sky.uNight.value = mix(theme.stars, old.skyValues.uNight);
    sky.uAurora.value = mix(theme.aurora, old.skyValues.uAurora);
    sky.uStormFlash.value = flash;
    sky.uTime.value = star.uTime.value = seaUniforms.uTime.value = meadowTime.value = clothTime.value = lakeTime.value = time;
    old.colorsInCinema.forEach(([target, key, themeKey], i) => target[key].setHex(theme[themeKey]).lerp(old.colors[i], home));
    valleyMistUniforms.uMistColor.value.setHex(theme.fog);
    valleyMistUniforms.uTime.value = time;
    valleyMistUniforms.uOpacity.value = 0.24 + 0.1 * theme.sun;
    scene.environmentIntensity = [0.45, 0.78, 0.56, 0.72][palette];
    hemi.intensity = mix([1.17, 1.92, 1.34, 1.85][palette] + flash * 0.84, old.light[0]);
    sunLight.intensity = mix([0.92, 2.76, 1.27, 2.51][palette] + flash * 4.1, old.light[1]);
    rimLight.intensity = mix([1.27, 0.91, 1.52, 1.12][palette] + flash * 3, old.light[2]);
    scene.fog.density = mix([0.016, 0.0044, 0.009, 0.0058][palette], old.density);
    dappleStrength.value = mix(0.10 + 0.48 * theme.sun, old.dapple);
    star.uOpacity.value = mix(theme.stars * 0.66, old.starAlpha);
    stars.visible = star.uOpacity.value > 0.004;
    moonMat.uniforms.uOpacity.value = moon.material.opacity = mix(palette === 0 ? 0.22 : 0, old.moonAlpha);
    moonGlow.material.opacity = mix(palette === 0 ? 0.10 : 0, old.moonGlowAlpha);
    moon.visible = moonGlow.visible = moonMat.uniforms.uOpacity.value > 0.004;
    setCloudSea(mix(cloud, old.seaFade));
    cumulus.visible = old.cumulusVisible && shot.shotIdx !== 9;
    // Keep the valley for the bridge shots only. Sky and cabin sets have their own floor.
    groundRealmGroup.visible = !Number.isInteger(shot.shotIdx) || Boolean(shot.bridge);
    ribbons.forEach(({ mesh, mat, factor }, i) => {
      const u = mat.uniforms;
      u.uTime.value = time;
      u.uOpacity.value = mix(theme.aurora * factor * 0.62, old.ribbonsAlpha[i]);
      mesh.visible = u.uOpacity.value > 0.004;
    });
    cinemaHidden.forEach((object, i) => { object.visible = home >= 1 && old.hidden[i]; });
    const legacyRelay = !Number.isInteger(shot.shotIdx);
    relayTrackProp.visible = (!legacyRelay || act > 1) && old.trackProp;
    posePort(time);
    if (home > 0) {
      balloon.position.lerp(old.balloonPosition, home);
      balloon.rotation.y = mix(balloon.rotation.y, old.balloonRotation.y);
      balloon.rotation.z = mix(balloon.rotation.z, old.balloonRotation.z);
      windmills.forEach((sails, i) => { sails.rotation.z = mix(sails.rotation.z, old.sailRotation[i].z); });
    }
    cinemaRelay.visible = legacyRelay && act <= 1;
    if (cinemaRelay.visible) {
      wireSpan.visible = !broken;
      wireEnds.forEach((end, i) => {
        end.visible = broken;
        end.rotation.z = (i ? 1 : -1) * Math.sin((time - 1.72) * 7) * 0.16 * Math.exp(-Math.max(0, time - 1.72));
      });
      towerBeams.forEach(beacon => { beacon.material.opacity = broken ? 0.09 + flash * 0.30 : 0.62; });
      const entry = smoothstep(3.1, 7.3, time);
      wetSteel.emissive.setHex(0x9e4b31);
      wetSteel.emissiveIntensity = 0.10 + entry * 0.37 + flash * 0.60;
    }
  }

  function getCinemaRelayAnchor(out = new THREE.Vector3()) {
    return out.copy(relayCut).add(wireOff);
  }

  // ---- 星环概率与温度 ----
  const HOT_A = new THREE.Color(0xff4a1c), HOT_B = new THREE.Color(0xff3d12), HOT_C = new THREE.Color(0xffb05a);
  let ringHot = 0, ringHotTarget = 0;
  function ringText(r, char, pct, tag) {
    const o = r.label.userData.textOpts;
    retextSprite(r.label, { title: char ?? o.title, subtitle: pct != null ? (tag ? pct + ' · ' + tag : pct) : o.subtitle });
  }
  function setRingProbs(ringUpdates, temperature = 0.7) {
    (Array.isArray(ringUpdates) ? ringUpdates : []).forEach(u => {
      const r = u && ringObjs.find(o => o.def.id === u.id);
      if (!r) return;
      if (Number.isFinite(+u.prob)) r.def.prob = clamp01(+u.prob);
      ringText(r, u.char, u.pct ?? Math.round(r.def.prob * 100) + '%', u.tag);
    });
    const T = +temperature;
    ringHotTarget = T >= 1.35 ? 0.55 + 0.45 * smoothstep(1.35, 1.8, T) : 0;
  }

  // ---- 因果遮罩：字堡后方的未来迷雾幕墙 ----
  const maskMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: true,
    uniforms: { uTime: { value: 0 }, uOpacity: { value: 0 }, uTint: { value: new THREE.Color(0x7fe0cf) } },
    vertexShader: `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform float uTime; uniform float uOpacity; uniform vec3 uTint; varying vec2 vUv;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      void main() {
        // 磨砂底雾：两层噪声缓慢上涌
        vec2 q = vec2(vUv.x * 9.0, vUv.y * 3.0);
        float n = noise(q + vec2(uTime * 0.12, -uTime * 0.32)) * 0.6 + noise(q * 2.3 - vec2(uTime * 0.2, uTime * 0.5)) * 0.4;
        // 竖向流光丝
        float silk = pow(0.5 + 0.5 * sin(vUv.x * 120.0 + sin(vUv.y * 5.0 + uTime * 0.8) * 2.0 + n * 3.0), 8.0);
        float rise = 0.5 + 0.5 * sin(vUv.y * 18.0 - uTime * 2.2 + vUv.x * 7.0);
        float edgeX = smoothstep(0.0, 0.07, vUv.x) * (1.0 - smoothstep(0.93, 1.0, vUv.x));
        float edgeY = smoothstep(0.0, 0.05, vUv.y) * (1.0 - smoothstep(0.72, 1.0, vUv.y));
        float topLine = exp(-pow((vUv.y - 0.74) * 40.0, 2.0)) * (0.6 + 0.4 * sin(vUv.x * 40.0 - uTime * 3.0));
        vec3 frost = mix(vec3(0.11, 0.64, 0.56), uTint, 0.22);
        vec3 col = mix(frost, vec3(1.0, 0.82, 0.38), clamp(silk * rise * 0.76 + topLine * 0.75, 0.0, 1.0));
        col *= 0.81 + 0.22 * n;
        float a = (0.26 + 0.24 * n + silk * rise * 0.22) * edgeX * edgeY + topLine * edgeX * 0.35;
        gl_FragColor = vec4(max(col, vec3(0.0)), a * uOpacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  maskMat.userData.tcAtmosphere = true;
  const maskGeo = new THREE.PlaneGeometry(14, 7.2, 1, 1);
  maskGeo.translate(0, 3.6, 0);
  const maskWall = new THREE.Mesh(maskGeo, maskMat);
  maskWall.position.set(24.6, 0, -11.2);
  maskWall.rotation.y = -0.38;
  maskWall.visible = false;
  maskWall.renderOrder = 2;
  island1Props.add(maskWall);

  // 因果挡板立体胡桃木黄铜支架实体（仅在实验切换显式激活幕布实体时与标签同步显现，默认隐藏杜绝半空孤立浮标）
  const maskFrameGroup = new THREE.Group();
  maskFrameGroup.position.copy(maskWall.position);
  maskFrameGroup.rotation.y = maskWall.rotation.y;
  maskFrameGroup.add(
    box(0.28, 6.4, 0.28, matTokenWood, -6.9, 3.2, 0),
    box(0.28, 6.4, 0.28, matTokenWood, 6.9, 3.2, 0),
    box(14.2, 0.26, 0.30, matTokenWood, 0, 6.35, 0),
    sphere(0.18, matSignBrass, -6.9, 6.56, 0, 8, 6),
    sphere(0.18, matSignBrass, 6.9, 6.56, 0, 8, 6)
  );
  maskFrameGroup.visible = false;
  island1Props.add(maskFrameGroup);

  const maskBadge = makeTextSprite({
    title: '?', width: 640, height: 150, bg: 'rgba(12,18,42,0.92)', border: '#7fe0cf', borderWidth: 8,
    titleColor: '#effcff', titleSize: 66, radius: 40, pad: 16, scale: 1.72, brass: '#bff3ea', maxStretch: 3.2,
  });
  maskBadge.material.fog = false;
  maskBadge.material.depthTest = false;
  maskBadge.renderOrder = 16;
  maskBadge.position.set(24.6, 7.35, -11.0);
  maskBadge.visible = false;
  island1Props.add(maskBadge);
  let causalMaskActive = false, maskRevealedByToggle = false, maskCur = 0;
  function setCausalMaskActive(active, labelText) {
    const next = !!active;
    if (!next) {
      maskRevealedByToggle = true;
    }
    causalMaskActive = next;
    if (labelText) retextSprite(maskBadge, { title: String(labelText) });
    if (!causalMaskActive || !maskRevealedByToggle) {
      maskWall.visible = false;
      maskFrameGroup.visible = false;
      maskBadge.visible = false;
    }
  }

  // ---- 去掉位置编码：门牌号变成乱转的 ? ----
  let posScrambled = false, scrambleCur = 0;
  tokens.forEach(tk => {
    const q = makeBadgeSprite('?', { scale: TOKEN_BADGE_SIZE, bg: '#ffb347', ring: '#7a3a10' });
    q.position.copy(tk.badge.position);
    q.renderOrder = 1;
    q.visible = false;
    tk.group.add(q);
    const warn = makeGlowSprite(0xffa23a, 2.6, 0);
    warn.position.copy(tk.badge.position);
    tk.group.add(warn);
    const embers = [0, 1].map(() => { const e = makeGlowSprite(0xffc25a, 0.42, 0); tk.group.add(e); return e; });
    Object.assign(tk, { qBadge: q, warnGlow: warn, embers });
  });
  function setPosNumbersScrambled(scrambled) {
    posScrambled = !!scrambled;
    if (!posScrambled) scrambleCur = 0; // 关掉立刻恢复 1..6 与端正姿态
  }

  // ---- 自回归接力：金色流星从胜出星环落回广场 ----
  const COMET_TRAIL = 18;
  const cometGroup = new THREE.Group();
  cometGroup.visible = false;
  island1Props.add(cometGroup);
  const cometSprite = (color, sc) => {
    const g = makeGlowSprite(color, sc, 0);
    g.material.fog = false; g.renderOrder = 7;
    cometGroup.add(g);
    return g;
  };
  const cometHead = cometSprite(0xffd36a, 6.5);
  const cometCore = cometSprite(0xfff6d8, 2.4);
  const cometTrail = Array.from({ length: COMET_TRAIL }, (_, k) => cometSprite(k % 3 ? 0xffb347 : 0xffe08a, 3.6 * (1 - k / COMET_TRAIL) + 0.6));
  const cometLabel = makeTextSprite({
    title: '?', width: 300, height: 190, bg: 'rgba(42,24,8,0.9)', border: '#ffd36a', borderWidth: 8,
    titleColor: '#fff3bf', titleSize: 104, radius: 34, pad: 14, scale: 2.4, brass: '#ffe9a8',
  });
  cometLabel.material.fog = false;
  cometLabel.renderOrder = 8;
  cometGroup.add(cometLabel);
  const comet = { active: false, t: 0, a: new THREE.Vector3(), b: new THREE.Vector3(), c: new THREE.Vector3() };
  const bez = (t, out) => {
    const it = 1 - t;
    return out.set(0, 0, 0).addScaledVector(comet.a, it * it).addScaledVector(comet.b, 2 * it * t).addScaledVector(comet.c, t * t);
  };
  function playAutoregressivePulse(winnerLabel) {
    const key = winnerLabel == null ? '' : String(winnerLabel);
    const r = ringObjs.find(o => o.def.id === key || o.def.char === key || o.label.userData.textOpts.title === key)
      || ringObjs.reduce((m, o) => (o.def.prob > m.def.prob ? o : m), ringObjs[0]);
    r.flash = 1;
    comet.active = true; comet.t = 0;
    comet.a.set(r.baseX, 40, RING_Z + 1.2);
    comet.c.set(0, 5.5, 4);
    comet.b.set(r.baseX * 0.5, 54, (RING_Z + 4) * 0.5);
    retextSprite(cometLabel, { title: key && key !== r.def.id ? key : r.label.userData.textOpts.title });
    cometGroup.visible = true;
  }

  function updateTeaching(dt, time, cameraY) {
    // 因果挡板 3D 幕布与木框：仅当实验开关触发且实体激活可见时同步显示标签，未激活或实体隐藏时标签严格隐藏
    const showMaskEntity = causalMaskActive && maskRevealedByToggle && groundRealmGroup.visible && island1Props.visible;
    const maskTarget = showMaskEntity ? 1 - smoothstep(22.0, 24.0, cameraY) : 0;
    maskCur += (maskTarget - maskCur) * Math.min(1, dt * 3.5);
    if (maskCur < 0.01 && maskTarget === 0) maskCur = 0;
    const entityVisible = showMaskEntity && maskCur > 0.04;
    maskWall.visible = entityVisible;
    maskFrameGroup.visible = entityVisible;
    maskBadge.visible = Boolean(labelsVisible && entityVisible);
    if (entityVisible) {
      const e = maskCur * maskCur * (3 - 2 * maskCur);
      maskWall.scale.y = 0.15 + 0.85 * e;
      maskFrameGroup.scale.y = 0.15 + 0.85 * e;
      maskMat.uniforms.uOpacity.value = Math.min(0.95, e * 1.15);
      maskMat.uniforms.uTime.value = time;
      maskMat.uniforms.uTint.value.copy(themeAccent);
      maskBadge.material.opacity = e;
      maskBadge.position.y = 4.6 + 2.75 * e + Math.sin(time * 1.6) * 0.08;
    } else {
      maskBadge.material.opacity = 0;
    }
    // 位置乱码：? 门牌旋转抖动 + 琥珀警戒光 + 两点小火星绕飞
    if (posScrambled) scrambleCur = Math.min(1, scrambleCur + dt * 2.5);
    tokens.forEach(tk => {
      const on = posScrambled;
      const show = tk.badge.visible;
      tk.badge.visible = show && !on;
      tk.qBadge.visible = show && on;
      tk.warnGlow.visible = show && on;
      tk.embers.forEach(e => { e.visible = show && on; });
      if (!on) { tk.group.rotation.y = tk.baseYaw ?? 0; return; }
      const s = scrambleCur, ph = tk.phase;
      tk.qBadge.material.opacity = tk.badge.material.opacity;
      tk.qBadge.material.rotation = Math.sin(time * 5.2 + ph) * 0.55 * s;
      const badge = tk.badge.position;
      tk.qBadge.position.set(badge.x + Math.sin(time * 7.3 + ph) * 0.12 * s, badge.y + Math.sin(time * 9.1 + ph * 2) * 0.1 * s, badge.z);
      tk.warnGlow.material.opacity = (0.22 + 0.14 * Math.sin(time * 4.4 + ph)) * s * tk.badge.material.opacity;
      tk.embers.forEach((e, i) => {
        const a = time * 2.6 + ph + i * Math.PI;
        e.position.set(badge.x + Math.cos(a) * 0.95, badge.y + Math.sin(a * 1.3) * 0.55, badge.z + Math.sin(a) * 0.3);
        e.material.opacity = (0.5 + 0.3 * Math.sin(time * 11 + i * 3)) * s * tk.badge.material.opacity;
      });
      tk.group.rotation.z += Math.sin(time * 3.1 + ph) * 0.03 * s;
      tk.group.rotation.y = (tk.baseYaw ?? 0) + Math.sin(time * 2.3 + ph * 1.7) * 0.06 * s;
    });
    // 流星
    if (comet.active) {
      comet.t += dt / 1.8;
      const t = Math.min(1, comet.t);
      const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      const fade = t < 0.82 ? 1 : Math.max(0, (1 - t) / 0.18);
      bez(e, cometHead.position);
      cometCore.position.copy(cometHead.position);
      cometLabel.position.copy(cometHead.position).y += 2.6;
      cometHead.material.opacity = 0.9 * fade;
      cometCore.material.opacity = fade;
      cometLabel.material.opacity = fade;
      cometHead.material.rotation = time * 2;
      cometTrail.forEach((g, k) => {
        bez(Math.max(0, e - (k + 1) * 0.018), g.position);
        g.material.opacity = (1 - k / COMET_TRAIL) * 0.75 * fade * (0.8 + 0.2 * Math.sin(time * 24 + k));
      });
      if (t >= 1) { comet.active = false; cometGroup.visible = false; }
    }
  }

  // ============ 对外 API ============
  const haloOpacity = [0, 0.10, 0.24, 0.42];
  const orbOpacity = [0.08, 0.15, 0.28, 0.46];
  let clueOverride = false, clueBlend = 0;

  function paintTokenClues(tk, time = null, groundVis = 1) {
    const level = tk.clueLevel;
    const pulse = time === null ? 1 : 0.86 + 0.14 * Math.sin(time * 2.6 + tk.phase);
    const shown = tk.eaten ? 0 : groundVis;
    const sc = 0.46 + clamp01(level - 1) * 0.09 + clamp01(level - 2) * 0.12;
    tk.activePips = Math.max(0, Math.ceil(level - 0.02));
    tk.pips.forEach((pip, i) => {
      pip.material.opacity = clamp01(level - i) * shown;
      pip.visible = pip.material.opacity > 0.02;
      if (!pip.visible) return;
      pip.scale.set(sc, sc, 1);
      if (time !== null) pip.position.y = 4.96 + Math.sin(time * 3.2 + tk.phase + i * 0.9) * 0.07;
    });
    const haloOp = haloOpacity[tk.basePips];
    tk.halo.userData.baseOpacity = haloOp;
    tk.halo.material.opacity = haloOp * shown * (1 - clueBlend) * pulse;
    tk.halo.scale.setScalar(4.8 + tk.basePips * 0.95);
    tk.clueGlow.material.opacity = shown * pulse * clueBlend * level * 0.31;
    tk.clueGlow.visible = tk.clueGlow.material.opacity > 0.004;
    tk.clueGlow.scale.setScalar(8.1 + level * 1.3);
    const lower = Math.floor(level), upper = Math.min(3, lower + 1);
    const orb = THREE.MathUtils.lerp(orbOpacity[lower], orbOpacity[upper], level - lower);
    const orbPulse = time === null ? 1 : 0.85 + 0.15 * Math.sin(time * 3.6 + tk.phase);
    const orbShine = time === null ? 1 : 0.85 + 0.15 * Math.sin(time * 3.0 + tk.phase);
    tk.orbGlow.material.opacity = (tk.eaten ? 0.05 : orb) * orbPulse;
    tk.orbMat.emissiveIntensity = (tk.eaten ? 0.12 : 0.35 + level * 0.32) * orbShine;
    tk.orbGlow.scale.setScalar(2.8 + level * 0.65);
    tk.bodyMat.emissiveIntensity = tk.eaten ? 0.02 : 0.05 + level * 0.045;
  }

  function setLayer(layer) {
    tokens.forEach((tk, id) => {
      tk.basePips = pipsFor(layer.weights[id] ?? 0);
      if (clueOverride || clueBlend > 0) return;
      tk.clueLevel = tk.basePips;
      paintTokenClues(tk);
    });
  }

  function setTokenClueWeights(weightsMap) {
    clueOverride = weightsMap != null;
    if (!clueOverride) return;
    tokens.forEach((tk, id) => {
      const weight = weightsMap[id];
      tk.clueTarget = Number.isFinite(weight) ? 3 * clamp01(weight) : 0;
    });
  }

  function eatToken(id) {
    const tk = tokens.get(id);
    if (!tk) return;
    tk.eaten = true;
    paintTokenClues(tk);
  }

  function restoreTokens() {
    tokens.forEach(tk => {
      tk.eaten = false;
      paintTokenClues(tk);
    });
  }

  function tokenAnchor(id, target = new THREE.Vector3()) {
    const tk = tokens.get(id);
    if (!tk) return target.set(0, 3, 0);
    return target.set(tk.def.pos[0], 3.2, tk.def.pos[1]);
  }

  function setPadActive(index, active) {
    pads.forEach((p, i) => {
      const on = active && i === index;
      p.active = on;
      p.ringMat.opacity = 0.75;
      p.innerMat.opacity = 0.6;
      p.ringMat.color.set(on ? 0xffcf6a : 0x497a77);
      p.innerMat.color.set(on ? 0xa8782e : 0x2f5654);
      p.beamMat.opacity = on ? 0.34 : 0;
      p.glow.material.opacity = on ? 0.5 : 0;
    });
  }

  function dropSpark(index, fromWorld) {
    const [x, z] = PICKUP_POINTS[index];
    sparkState.active = true; sparkState.landed = false; sparkState.index = index;
    sparkState.x = x; sparkState.z = z; sparkState.flying = 0;
    sparkState.from.copy(fromWorld);
    sparkState.to.set(x, 2.1, z);
    sparkState.mid.set((fromWorld.x + x) / 2, Math.max(fromWorld.y, 12) + 7, (fromWorld.z + z) / 2);
    sparkGroup.visible = true;
    sparkGroup.position.copy(fromWorld);
    setPadActive(index, true);
    pads[index].glow.material.opacity = 0.25;
  }

  function collectSpark() {
    sparkState.active = false; sparkState.landed = false;
    sparkGroup.visible = false;
    setPadActive(-1, false);
    if (guideTarget === 'spark') setGuideTarget(null);
  }

  function resetSpark() {
    sparkState.active = false; sparkState.landed = false; sparkState.index = -1;
    sparkState.x = sparkState.z = sparkState.flying = 0;
    sparkState.from.set(0, 0, 0); sparkState.mid.set(0, 0, 0); sparkState.to.set(0, 0, 0);
    starMesh.rotation.set(0, 0, 0);
    starMesh.scale.setScalar(1.15);
    sparkGroup.visible = false;
    if (guideTarget === 'spark') setGuideTarget(null);
    setPadActive(-1, false);
    pads.forEach(p => { p.beamMat.opacity = 0; p.glow.material.opacity = 0; });
  }

  function setBoilerSurge(v) { boilerSurge = Math.max(boilerSurge, v); }
  let boilerSurge = 0;

  function wobbleRing(id) {
    const r = ringObjs.find(o => o.def.id === id);
    if (r) r.wobble = 1;
  }
  function flashRing(id) {
    const r = ringObjs.find(o => o.def.id === id);
    if (r) r.flash = 1;
  }
  function setRingsVisible(v) {
    ringsGroup.visible = !!v;
    if (v) setGuideTarget(null);
  }
  function setAurora(v) { auroraTarget = v; }

  function reset() {
    setTokenClueWeights(null);
    clueBlend = 0;
    tokens.forEach(tk => { tk.clueLevel = tk.basePips; });
    restoreTokens();
    setGuideTarget(null);
    tokens.forEach(tk => {
      tk.deflate = 0;
      tk.group.scale.set(1, 1, 1);
      tk.group.position.y = 0;
      tk.sign.visible = tk.badge.visible = labelsVisible;
      tk.sign.material.opacity = tk.badge.material.opacity = 1;
      tk.chimneySmoke.material.opacity = 0;
    });
    boilerSign.visible = labelsVisible;
    boilerSign.material.opacity = 1;
    resetSpark();
    setBoilerSurge(0); boilerSurge = 0;
    setRingsVisible(false);
    ringObjs.forEach(r => {
      r.wobble = 0; r.flash = 0; r.group.rotation.z = 0; r.group.position.x = r.baseX; r.group.position.y = 40; r.group.scale.setScalar(1);
      r.def.prob = r.baseProb; r.p = r.baseProb;
      r.dial.rotation.set(0, 0, 0);
      layoutRingFlames(r, 6 + Math.round(r.baseProb * 10));
      ringText(r, null, Math.round(r.baseProb * 100) + '%');
    });
    ringHot = ringHotTarget = 0;
    causalMaskActive = false; maskRevealedByToggle = false; maskCur = 0;
    maskWall.visible = maskFrameGroup.visible = maskBadge.visible = false;
    setPosNumbersScrambled(false);
    tokens.forEach(tk => { tk.group.rotation.set(0, tk.baseYaw ?? 0, 0); tk.qBadge.visible = tk.warnGlow.visible = false; tk.embers.forEach(e => { e.visible = false; }); });
    comet.active = false; cometGroup.visible = false;
    auroraTarget = 0;
    auroraCur = 0;
    skyMat.uniforms.uAurora.value = 0;
    ribbons.forEach(r => { r.mat.uniforms.uOpacity.value = 0; r.mesh.visible = false; });
    setCloudSea(0, !groundRealmGroup.visible);
    beams.forEach(b => { b.cur = b.target = 0; b.mesh.visible = false; b.mat.uniforms.uOpacity.value = 0; });
  }

  const labelPosition = new THREE.Vector3();
  const labelViewport = new THREE.Vector2();
  let boilerFocusScale = 0.78;

  // Photo and tarot can render synchronously while gameplay is paused.
  const sceneLabels = [
    boilerSign, maskBadge, cometLabel, ...ringObjs.map(r => r.label),
    ...Array.from(tokens.values()).flatMap(tk => [tk.sign, tk.badge, tk.qBadge, tk.warnGlow, ...tk.embers]),
  ];
  let hiddenLabels = [];
  function setLabelsVisible(visible) {
    if (labelsVisible === Boolean(visible)) return;
    labelsVisible = Boolean(visible);
    if (!labelsVisible) hiddenLabels = sceneLabels.filter(label => label.visible);
    for (const label of hiddenLabels) label.visible = labelsVisible;
    if (labelsVisible) hiddenLabels = [];
  }

  function limitGroundLabel(sprite, camera, focalPixels, maxWidth, guided = false, zoom = 1, minPixelHeight = 0) {
    if (!sprite.visible) return 0;
    const depth = -sprite.getWorldPosition(labelPosition).applyMatrix4(camera.matrixWorldInverse).z;
    if (depth <= camera.near) {
      sprite.visible = false;
      return 0;
    }

    // Project size using camera-space depth; keep distant word-cottage banners crystal clear without distance shrink fade-out.
    const height = (sprite.userData.textOpts?.scale ?? TOKEN_BADGE_SIZE) * zoom;
    const aspect = sprite.userData.aspect ?? 1;
    const width = height * aspect;
    const parent = sprite.parent.matrixWorld.elements;
    const parentScale = Math.max(0.001, Math.hypot(parent[0], parent[1], parent[2]));
    const worldWidth = width * parentScale;
    const worldHeight = height * parentScale;
    const maxFit = maxWidth * depth / Math.max(0.001, worldWidth * focalPixels);
    let fit = Math.min(1, maxFit);
    if (minPixelHeight > 0) {
      const minFit = (minPixelHeight * depth) / Math.max(0.001, worldHeight * focalPixels);
      fit = Math.min(maxFit, Math.max(fit, minFit));
    }
    const fade = guided
      ? smoothstep(camera.near, camera.near + 1.5, depth)
      : (minPixelHeight > 0 ? smoothstep(camera.near, camera.near + 1.4, depth) : smoothstep(0.20, 0.65, fit));
    sprite.scale.set(width * fit, height * fit, 1);
    sprite.material.opacity *= fade;
    sprite.visible = sprite.material.opacity > 0.001;
    return fade;
  }

  function updateGroundLabels(camera, dt = 0.016) {
    if (!labelsVisible) return;
    camera.updateMatrixWorld();
    const { x: width } = renderer.getSize(labelViewport);
    const focalPixels = 0.5 * width * camera.projectionMatrix.elements[0];
    const tokenSignLimit = Math.min(296, width * 0.225);
    const tokenTargetLimit = Math.min(342, width * 0.265);
    const tokenMinPixelH = width >= 900 ? Math.min(94, Math.max(72, width * 0.046)) : Math.max(36, width * 0.090);
    const boilerLimit = Math.min(184, width * 0.34);
    const boilerTargetLimit = Math.min(244, width * 0.44);
    const badgeLimit = Math.min(44, width * 0.11);

    movingCastle ??= scene.getObjectByName('moving-castle');
    const refPos = movingCastle ? movingCastle.position : camera.position;
    const ease = Math.min(1, dt * 8.5);

    const boilerGuided = guideTarget === 'boiler';
    const boilerDist = Math.hypot(refPos.x, refPos.z);
    const boilerNear = Math.max(1 - smoothstep(4.8, 9.0, boilerDist), boilerGuided ? 1 : 0);
    boilerFocusScale += ((0.80 + 0.46 * boilerNear) - boilerFocusScale) * ease;
    boilerSign.material.opacity *= (0.84 + 0.16 * boilerNear);
    limitGroundLabel(boilerSign, camera, focalPixels, boilerGuided || boilerNear > 0.35 ? boilerTargetLimit : boilerLimit, boilerGuided || boilerNear > 0.2, boilerFocusScale);
    limitGroundLabel(maskBadge, camera, focalPixels, tokenTargetLimit, true);

    tokens.forEach((tk, id) => {
      const guided = guideTarget === id;
      const dist = Math.hypot(refPos.x - tk.def.pos[0], refPos.z - tk.def.pos[1]);
      const near = 1 - smoothstep(5.0, 10.5, dist);
      const beamFocus = tk.beamBoost > 0.06 ? Math.min(1, 0.34 + tk.beamBoost * 0.70) : 0;
      const focus = Math.max(near, guided ? 1 : 0, beamFocus);
      tk.focusScale += ((1.0 + 0.18 * focus) - tk.focusScale) * ease;
      tk.sign.material.opacity *= (0.94 + 0.06 * focus);
      limitGroundLabel(
        tk.sign,
        camera,
        focalPixels,
        focus > 0.35 ? tokenTargetLimit : tokenSignLimit,
        true,
        tk.focusScale,
        tokenMinPixelH
      );
      const badge = tk.qBadge.visible ? tk.qBadge : tk.badge;
      const fade = limitGroundLabel(badge, camera, focalPixels, badgeLimit, true);
      if (badge === tk.qBadge) {
        tk.warnGlow.material.opacity *= fade;
        tk.embers.forEach(e => { e.material.opacity *= fade; });
      }
    });
  }

  // ============ 首岛 20 度绘本全景对称跟随相机（6 座词屋均衡留白 + 飞船正面炉膛入画 + 保留自由旋转缩放） ============
  const ISLAND1_CAM_PRESET = {
    yaw: 0.0,
    pitch: 0.365,
    opticalPitch: 0.349,
    distance: 40.2,
    lookY: 2.95,
    fov: 52,
  };
  let externalCamPresetUsed = false;
  let island1CamAppliedThisFrame = false;
  const camRecoverDir = new THREE.Vector3();

  function wrapAngleRad(a) {
    let r = a;
    while (r > Math.PI) r -= Math.PI * 2;
    while (r < -Math.PI) r += Math.PI * 2;
    return r;
  }

  function getCameraPreset(mode = 0) {
    externalCamPresetUsed = true;
    if (mode === 1) return { yaw: 0, pitch: 1.12, distance: 86, lookY: 0, fov: 57 };
    if (mode === 2) return { yaw: 0.32, pitch: -0.18, distance: 13.8, lookY: 3.6, fov: 54 };
    return { ...ISLAND1_CAM_PRESET };
  }

  function syncIsland1Camera(camera, dt = 0.016, fromWorldUpdate = false) {
    if (!camera || externalCamPresetUsed || cinemaHome) return;
    if (!fromWorldUpdate && island1CamAppliedThisFrame) {
      island1CamAppliedThisFrame = false;
      return;
    }
    if (!groundRealmGroup.visible || !island1Props.visible || ringsGroup.visible) return;
    movingCastle ??= scene.getObjectByName('moving-castle');
    if (!movingCastle || !movingCastle.visible || movingCastle.position.y > 0.75) return;

    let hasCamBtn = false;
    if (typeof document !== 'undefined') {
      const hudNode = document.getElementById('hud');
      if (hudNode && hudNode.classList.contains('hidden')) return;
      const introNode = document.getElementById('intro');
      if (introNode && !introNode.classList.contains('hidden')) return;
      const camNode = document.getElementById('camBtn');
      if (camNode) {
        hasCamBtn = true;
        const camTxt = camNode.textContent || '';
        if (camTxt.includes('俯瞰') || camTxt.includes('Overview') || camTxt.includes('近景') || camTxt.includes('Cinema')) {
          return;
        }
      }
    }
    if (!hasCamBtn && camera.fov > 53.3) return;

    const sx = movingCastle.position.x;
    const sz = movingCastle.position.z;
    const shipRotY = movingCastle.rotation.y;
    const narrow = Math.min(1, camera.aspect || 1.6);

    camera.getWorldDirection(camRecoverDir);
    const appBaseYaw = shipRotY + 0.37;
    const appBasePitch = 0.28;
    const appBaseDist = Math.max(23, 15 / narrow);
    const dx = camera.position.x - sx;
    const dz = camera.position.z - sz;
    const horizR = Math.hypot(dx, dz);
    const dirHoriz = Math.max(1e-4, Math.hypot(camRecoverDir.x, camRecoverDir.z));
    const appViewYaw = Math.atan2(-camRecoverDir.x, -camRecoverDir.z);
    const sinPD = (-camRecoverDir.y / dirHoriz) * (horizR + 3.4) + 0.32;
    const appViewPitch = Math.atan2(sinPD, Math.max(0.1, horizR));
    const appViewDist = Math.hypot(horizR, sinPD);

    const userYawOffset = wrapAngleRad(appViewYaw - appBaseYaw);
    const userPitchOffset = THREE.MathUtils.clamp(appViewPitch - appBasePitch, -1.1, 1.1);
    const userZoom = THREE.MathUtils.clamp(appViewDist / appBaseDist, 0.65, 1.65);

    const homeDx = sx - (-11.2);
    const homeDz = sz - (-4.4);
    const roam = smoothstep(1.8, 11.5, Math.hypot(homeDx, homeDz));
    const ax = THREE.MathUtils.clamp(homeDx * 0.24 * roam, -7.2, 7.2);
    const az = -12.4 + THREE.MathUtils.clamp(homeDz * 0.36 * roam, -6.5, 8.5);
    const ay = terrainH(sx, sz) + ISLAND1_CAM_PRESET.lookY;
    const storyYaw = (ISLAND1_CAM_PRESET.yaw - ax * 0.004) + userYawOffset;
    const storyPitch = THREE.MathUtils.clamp(ISLAND1_CAM_PRESET.opticalPitch + userPitchOffset, -0.42, 1.36);
    const storyDist = (ISLAND1_CAM_PRESET.distance / Math.max(0.72, narrow)) * userZoom;

    const radius = Math.cos(storyPitch) * storyDist;
    const cx = ax + Math.sin(storyYaw) * radius;
    const cz = az + Math.cos(storyYaw) * radius;
    const cy = Math.max(terrainH(cx, cz) + 1.85, ay + Math.sin(storyPitch) * storyDist);

    camera.position.set(cx, cy, cz);
    camera.lookAt(ax, ay - 0.12, az);
    camera.updateMatrixWorld();

    if (fromWorldUpdate) {
      island1CamAppliedThisFrame = true;
    } else {
      updateGroundLabels(camera, dt || 0.016);
    }
  }
  scene.userData.tcSyncIsland1Camera = (cam, dt) => syncIsland1Camera(cam, dt, false);

  const meteorHeadPos = new THREE.Vector3();
  const meteorMidPos = new THREE.Vector3();
  const meteorDir = new THREE.Vector3();
  const meteorToCam = new THREE.Vector3();
  const meteorSide = new THREE.Vector3();
  const meteorNormal = new THREE.Vector3();
  const meteorBasis = new THREE.Matrix4();

  function updateShootingStar(dt, camera) {
    const nightAmt = skyMat.uniforms.uNight.value;
    if (nightAmt < 0.42) {
      shootingStar.visible = false;
      meteorHeadGlow.visible = false;
      meteorState.active = false;
      return;
    }
    if (!meteorState.active) {
      meteorState.timer -= dt;
      if (meteorState.timer <= 0) {
        spawnShootingStar();
        meteorState.timer = 2.8 + rand() * 2.1;
      } else {
        shootingStar.visible = false;
        meteorHeadGlow.visible = false;
        return;
      }
    }
    meteorState.progress += dt / Math.max(0.5, meteorState.duration);
    const p = Math.min(1, meteorState.progress);
    const env = Math.sin(Math.PI * p) * smoothstep(0.0, 0.14, p);
    const tailLen = 58 + 26 * p;
    meteorDir.subVectors(meteorState.end, meteorState.start).normalize();
    meteorHeadPos.lerpVectors(meteorState.start, meteorState.end, p);
    meteorMidPos.copy(meteorHeadPos).addScaledVector(meteorDir, -tailLen * 0.5);
    meteorToCam.subVectors(camera.position, meteorMidPos).normalize();
    meteorSide.crossVectors(meteorToCam, meteorDir);
    if (meteorSide.lengthSq() < 1e-5) meteorSide.set(0, 1, 0);
    else meteorSide.normalize();
    meteorNormal.crossVectors(meteorDir, meteorSide).normalize();
    meteorBasis.makeBasis(meteorDir, meteorSide, meteorNormal);

    shootingStar.position.copy(meteorMidPos);
    shootingStar.quaternion.setFromRotationMatrix(meteorBasis);
    shootingStar.scale.set(tailLen, 2.4, 1);
    meteorMat.uniforms.uOpacity.value = env * nightAmt * 0.96;
    shootingStar.visible = meteorMat.uniforms.uOpacity.value > 0.01;

    meteorHeadGlow.position.copy(meteorHeadPos);
    meteorHeadGlow.material.opacity = env * nightAmt * 0.72;
    meteorHeadGlow.visible = shootingStar.visible;

    if (meteorState.progress >= 1) {
      meteorState.active = false;
      shootingStar.visible = false;
      meteorHeadGlow.visible = false;
    }
  }

  function updateStormAndWind(dt, time) {
    const gustTarget = themeT.wind * (themeT.storm ? 0.92 + 0.24 * Math.sin(time * 1.85) + 0.12 * Math.cos(time * 3.1) : 1.0);
    windGust.value += (gustTarget - windGust.value) * Math.min(1, dt * 2.8);
    if (themeT.storm) {
      stormFlashTimer -= dt;
      if (stormFlashTimer <= 0) {
        stormFlashValue = 0.88 + rand() * 0.32;
        stormFlashTimer = 3.2 + rand() * 2.6;
      } else if (stormFlashValue > 0.35 && stormFlashValue < 0.48 && rand() < 0.28) {
        // 双脉冲片状闪电回闪
        stormFlashValue = 0.74;
      }
      stormFlashValue = Math.max(0, stormFlashValue - dt * 2.4);
      skyMat.uniforms.uStormFlash.value = stormFlashValue;
    } else {
      stormFlashValue = Math.max(0, stormFlashValue - dt * 3.5);
      skyMat.uniforms.uStormFlash.value = stormFlashValue;
    }
  }

  function update(dt, time, camera, inAir = false) {
    if (cinemaHome) return;
    movingCastle ??= scene.getObjectByName('moving-castle');
    if (movingCastle) shipGroundPos.value.copy(movingCastle.position);
    else shipGroundPos.value.set(0, -50, 0);

    updateStormAndWind(dt, time);
    updateTheme(dt);
    updatePastoral(time, inAir);
    updateShootingStar(dt, camera);
    const groundViewHeight = inAir ? camera.position.y : 0;
    updateGuide(time, groundViewHeight);
    skyMat.uniforms.uTime.value = time;
    stars.material.uniforms.uTime.value = time;
    meadowTime.value = clothTime.value = time;
    auroraCur += (auroraTarget - auroraCur) * Math.min(1, dt * 1.6);
    skyMat.uniforms.uAurora.value = Math.max(auroraCur, themeAur);
    ringHot += (ringHotTarget - ringHot) * Math.min(1, dt * 3);
    cloudSeaMat.uniforms.uTime.value = time;
    // 云海按相机高度平滑淡入；完全淡入后写深度，挡住云下所有透明物（招牌、光晕、光尘）
    setCloudSea(smoothstep(19.5, 25.0, groundViewHeight), !groundRealmGroup.visible);
    // 相机升到 24 以上时地面招牌平滑淡出
    const groundVis = 1 - smoothstep(24.0, 28.0, groundViewHeight);
    boilerSign.visible = labelsVisible && groundVis > 0.001;
    boilerSign.material.opacity = groundVis;
    pebbleMat.emissiveIntensity = 0.05 + 0.025 * Math.sin(time * 1.7);
    beams.forEach(b => {
      b.cur += (b.target - b.cur) * Math.min(1, dt * 5);
      b.mesh.visible = b.cur > 0.01;
      const u = b.mat.uniforms;
      u.uOpacity.value = b.cur * (0.85 + 0.15 * Math.sin(time * 3.2));
      u.uWidth.value = b.width;
      u.uTime.value = time;
    });
    ribbons.forEach(r => {
      const glow = Math.max(auroraCur, themeAur * 0.78);
      r.mesh.visible = glow > 0.004;
      r.mat.uniforms.uTime.value = time;
      r.mat.uniforms.uOpacity.value = glow * r.factor * 0.56;
    });

    // 路灯（星夜与雷雨更温暖明亮）
    const nightBoost = 0.30 + 0.22 * skyMat.uniforms.uNight.value + (themeT.storm ? 0.14 : 0);
    lampOrbs.forEach(l => { l.glow.material.opacity = nightBoost + 0.08 * Math.sin(time * 3.1 + l.phase); });

    // 字堡：吃掉缩水、光晕呼吸、火苗跳动
    const clueEase = 1 - Math.exp(-dt * 9);
    const blendTarget = clueOverride ? 1 : 0;
    clueBlend += (blendTarget - clueBlend) * clueEase;
    if (Math.abs(blendTarget - clueBlend) < 0.003) clueBlend = blendTarget;
    tokens.forEach(tk => {
      const target = tk.eaten ? 1 : 0;
      const smoke = (time * 0.39 + tk.phase * 0.41) % 1;
      tk.chimneySmoke.position.set(tk.chimneyX + smoke * 0.56, (tk.chimneyY ?? 6.0) + smoke * 1.61, (tk.chimneyZ ?? -0.63) - smoke * 0.18);
      tk.chimneySmoke.scale.setScalar(0.61 + smoke * 0.80);
      tk.chimneySmoke.material.opacity = Math.sin(Math.PI * smoke) * groundVis * 0.48;
      tk.deflate += (target - tk.deflate) * Math.min(1, dt * 4.5);
      const d = tk.deflate;
      tk.group.scale.set(1 - 0.16 * d, 1 - 0.42 * d, 1 - 0.16 * d);
      tk.group.position.y = -0.18 * d;
      tk.group.rotation.z = Math.sin(tk.phase) * 0.025 * d;
      tk.sign.material.opacity = (1 - 0.5 * d) * groundVis;
      tk.sign.visible = tk.badge.visible = labelsVisible && groundVis > 0.001;
      tk.badge.material.opacity = groundVis;
      const clueTarget = clueOverride ? tk.clueTarget : tk.basePips;
      tk.clueLevel += (clueTarget - tk.clueLevel) * clueEase;
      if (Math.abs(clueTarget - tk.clueLevel) < 0.003) tk.clueLevel = clueTarget;
      paintTokenClues(tk, time, groundVis);
    });

    // 星火落点
    pads.forEach(p => {
      if (!p.active) return;
      const pulse = 0.82 + 0.18 * Math.sin(time * 3.4 + p.phase);
      p.ringMat.opacity = 0.75 * pulse;
      p.innerMat.opacity = 0.6 * pulse;
      p.beamMat.opacity = 0.24 + 0.1 * Math.sin(time * 4.0 + p.phase);
      const show = sparkState.active && sparkState.landed ? 0.42 + 0.12 * Math.sin(time * 5) : 0.18 * pulse;
      p.glow.material.opacity = show;
    });

    // 星火飞行/悬浮
    if (sparkState.active) {
      if (!sparkState.landed) {
        sparkState.flying += dt / 1.15;
        const t = Math.min(1, sparkState.flying);
        const e = t * t * (3 - 2 * t);
        const inv = 1 - e;
        sparkGroup.position.x = inv * inv * sparkState.from.x + 2 * inv * e * sparkState.mid.x + e * e * sparkState.to.x;
        sparkGroup.position.y = inv * inv * sparkState.from.y + 2 * inv * e * sparkState.mid.y + e * e * sparkState.to.y;
        sparkGroup.position.z = inv * inv * sparkState.from.z + 2 * inv * e * sparkState.mid.z + e * e * sparkState.to.z;
        starMesh.rotation.y += dt * 8;
        starMesh.rotation.z += dt * 3;
        sparkBeamMat.opacity = 0.2;
        if (t >= 1) { sparkState.landed = true; sparkState.flying = 1; }
      } else {
        sparkGroup.position.x = sparkState.x;
        sparkGroup.position.z = sparkState.z;
        sparkGroup.position.y = 2.1 + Math.sin(time * 2.6) * 0.28;
        starMesh.rotation.y += dt * 2.6;
        starMesh.rotation.z = Math.sin(time * 1.8) * 0.3;
        starMesh.scale.setScalar(1.15 + 0.08 * Math.sin(time * 4.2));
        sparkGlow.material.opacity = 0.58 + 0.16 * Math.sin(time * 5.0);
        sparkBeamMat.opacity = 0.26 + 0.1 * Math.sin(time * 4.0);
      }
    }

    // 八角黄铜星盘聚能台动画（双层刻度环反向精密旋转 + 温润琥珀晶石呼吸 + 真 3D 动态着色器火苗与星芒）
    boilerSurge = Math.max(0, boilerSurge - dt * 0.85);
    const surge = boilerSurge;
    const dialSpeed = 1 + surge * 2.4;
    boilerOuterDial.rotation.y += dt * 0.22 * dialSpeed;
    boilerInnerDial.rotation.y -= dt * 0.36 * dialSpeed;
    boilerCrystalGroup.rotation.y += dt * 0.28 * dialSpeed;
    boilerCrystalMat.emissiveIntensity = (0.48 + 0.12 * Math.sin(time * 3.8)) + surge * 0.42;
    boilerOuterFlameMat.uniforms.uTime.value = time;
    boilerOuterFlameMat.uniforms.uSurge.value = surge;
    boilerInnerFlameMat.uniforms.uTime.value = time;
    boilerInnerFlameMat.uniforms.uSurge.value = surge;
    boilerFlames.forEach(f => {
      const pulse = (0.92 + 0.08 * Math.sin(time * 7.2 + f.phase) + 0.04 * Math.cos(time * 13.5 + f.phase * 1.7));
      const sy = Math.min(0.68, f.hy * pulse * (1 + surge * 0.28));
      const sx = f.rx * (0.96 + 0.06 * Math.cos(time * 6.4 + f.phase)) * (1 + surge * 0.16);
      f.mesh.scale.set(sx, sy, sx);
    });
    for (let i = 0; i < BOILER_SPARK_COUNT; i++) {
      const seed = (i * 0.6180339887) % 1;
      const age = ((time * (0.46 + seed * 0.28 + surge * 0.45) + seed * 3.7) % 1 + 1) % 1;
      const ang = seed * Math.PI * 2 + age * (2.4 + seed);
      const rad = (0.26 + 0.56 * seed) * (1 - age * 0.36);
      instancePose.position.set(
        Math.cos(ang) * rad,
        0.80 + age * (0.64 + surge * 0.10),
        Math.sin(ang) * rad
      );
      instancePose.rotation.set(age * 4.2 + i, age * 3.1, seed * 6.28);
      const sc = Math.max(0.001, (0.65 + 0.55 * seed) * Math.sin(Math.PI * age) * (1 + surge * 0.25));
      instancePose.scale.setScalar(sc);
      instancePose.updateMatrix();
      boilerSparks.setMatrixAt(i, instancePose.matrix);
    }
    boilerSparks.instanceMatrix.needsUpdate = true;
    boilerGlow.material.opacity = 0.14 + 0.04 * Math.sin(time * 5.2) + surge * 0.14;
    boilerLight.intensity = (24 + 28 * surge) * (0.92 + 0.08 * Math.sin(time * 7.0));
    boilerSign.position.y = 1.08 + Math.sin(time * 1.6) * 0.018;

    // 星环火苗与晃动
    ringObjs.forEach((r, idx) => {
      r.dial.rotation.z = time * (idx % 2 ? -0.46 : 0.42) + idx;
      r.wobble = Math.max(0, r.wobble - dt * 1.2);
      r.flash = Math.max(0, r.flash - dt * 0.6);
      r.group.position.x = r.baseX + (r.wobble > 0 ? Math.sin(time * 42) * 0.35 * r.wobble : 0);
      r.group.rotation.z = r.wobble > 0 ? Math.sin(time * 36) * 0.07 * r.wobble : 0;
      // 概率平滑追随：火苗数量、高度、粗细、光晕、环体发光同步变化
      r.p += (r.def.prob - r.p) * Math.min(1, dt * 6);
      const pp = r.p;
      layoutRingFlames(r, 6 + Math.round(pp * 10));
      const fH = 0.7 + pp * 2.7, fS = 0.78 + pp * 0.56;
      // 过热：每枚星环各自不规则地闪烁，红橙色乱跳
      const hk = ringHot * (0.55 + 0.45 * Math.sin(time * 23 + idx * 2.1) * Math.sin(time * 7.7 + idx));
      r.flames.forEach((fl, i) => {
        if (!fl.group.visible) return;
        const jit = 1 + ringHot * 0.32 * Math.sin(time * 29 + fl.phase * 3.1);
        const s = fS * (0.86 + 0.16 * Math.sin(time * 8.6 + fl.phase) + 0.07 * Math.sin(time * 17.3 + fl.phase * 1.7)) * (1 + r.flash * 0.65) * jit;
        fl.group.scale.set(s, s * fH, s);
        placeRingFlame(r, fl, i);
      });
      r.flameMeshes.forEach(m => { m.instanceMatrix.needsUpdate = true; });
      r.halo.scale.setScalar(13 + pp * 9 + hk * 3);
      r.halo.material.opacity = (0.14 + pp * 0.42) * (0.88 + 0.12 * Math.sin(time * 3.1 + idx)) + r.flash * 0.35 + hk * 0.2;
      r.torusMat.emissiveIntensity = 0.4 + pp * 0.9 + r.flash * 1.4 + hk * 1.1;
      if (ringHot > 0.001) {
        const k = Math.max(0, Math.min(1, ringHot * 0.5 + hk * 0.5));
        r.torusMat.emissive.setHex(r.def.color).lerp(HOT_A, k);
        r.halo.material.color.copy(r.haloBase).lerp(HOT_A, k * 0.8);
        r.outerMat.color.copy(r.outerBase).lerp(HOT_B, k);
        r.innerMat.color.copy(r.innerBase).lerp(HOT_C, k * 0.7);
        r.group.position.y = 40 + Math.sin(time * 31 + idx * 1.7) * 0.16 * ringHot;
      } else if (r.hotDirty) {
        r.torusMat.emissive.setHex(r.def.color); r.halo.material.color.copy(r.haloBase);
        r.outerMat.color.copy(r.outerBase); r.innerMat.color.copy(r.innerBase); r.group.position.y = 40;
      }
      r.hotDirty = ringHot > 0.001;
    });

    // 光尘缓慢漂浮
    const mp = moteGeo.attributes.position;
    for (let i = 0; i < moteCount; i++) {
      const b = moteBase[i];
      mp.setX(i, b.x + Math.sin(time * 0.3 * b.sp + b.ph) * 0.9);
      mp.setY(i, b.y + Math.sin(time * 0.5 * b.sp + b.ph * 2) * 0.7);
      mp.setZ(i, b.z + Math.cos(time * 0.26 * b.sp + b.ph) * 0.9);
    }
    mp.needsUpdate = true;

    if (!inAir) syncIsland1Camera(camera, dt, true);
    updateTeaching(dt, time, groundViewHeight);
    updateGroundLabels(camera, dt);
  }

  applyChapterTheme({ id: 'ch1' });
  updateTheme(100);

  return {
    tokens, pads, ringObjs, ringsGroup, boiler, sparkGroup, sparkState, skyMat, cloudSea,
    camPreset: ISLAND1_CAM_PRESET, getCameraPreset,
    setLayer, setTokenClueWeights, eatToken, restoreTokens, tokenAnchor, dropSpark, collectSpark, resetSpark,
    setBoilerSurge, wobbleRing, flashRing, setRingsVisible, setAurora, reset, update,
    setAttentionBeams, applyLabels, setLabelsVisible, setGuideTarget,
    applyChapterTheme, setAtmosphereMood, getAtmosphereMood,
    setRingProbs, setCausalMaskActive, setPosNumbersScrambled, playAutoregressivePulse,
    terrainHeight: terrainH, sampleSurfaceHeight, setSurfaceCollider, setIsland1PropsVisible, setGroundRealmVisible,
    isIsland1PropsVisible: () => island1Props.visible,
    setCinemaEnvironment, getCinemaRelayAnchor,
    getChapterTheme: () => themeId,
    getAurora: () => auroraCur,
  };
}
