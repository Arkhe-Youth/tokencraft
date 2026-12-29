// 信风群岛: 8 站立体浮空箱庭、Blender 24 射线 BVH AO 建筑群加载器与 5 尊高模故障巨兽工厂
// 涵盖 island-1 外环断桥信驿, island-2..6 五座主题学科奇观岛, clinic 夜蚀风暴古剧场, forge 破晓天工造物圣殿

import { makeStuccoTex, makeWoodTex, retextSprite } from '../helpers.js';
import * as DefaultTHREE from '../../vendor/three/three.module.js';
import { POSITION_SCALE as SCALE_2TO5, islands2To5 } from '../assets/islands-2to5-glb.js';
import { POSITION_SCALE as SCALE_6TO8, islands6To8, bossGlbMeshes } from '../assets/islands-6to8-glb.js';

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

// 三套时段光影色板 (暖阳受光 / 草木中间调 / 群青冷影 / 大地暖反弹 / 逆光亮边)
export const PALETTES = {
  daylight: {
    highlight: 0xfff4d8,
    midtone: 0x8cc56a,
    shadow: 0x5872ad,
    bounce: 0xebc97c,
    rim: 0xfff9e8,
    stoneTop: 0xf5e9cc,
    stoneMid: 0xcab58e,
    brass: 0xe5af54,
    wood: 0x8f5d3c,
  },
  twilight: {
    highlight: 0xffd49e,
    midtone: 0xd98b6c,
    shadow: 0x675292,
    bounce: 0xf29d6e,
    rim: 0xffe3bd,
    stoneTop: 0xf2c598,
    stoneMid: 0xc47b5d,
    brass: 0xe8a94e,
    wood: 0x784838,
  },
  starlight: {
    highlight: 0xffc870,
    midtone: 0x426184,
    shadow: 0x202852,
    bounce: 0x35747d,
    rim: 0xc4dcff,
    stoneTop: 0x8ca8cc,
    stoneMid: 0x3e587a,
    brass: 0xe0a850,
    wood: 0x4e4056,
  },
};

export const INK_HEX = 0x3a2a3e;

const TAU = Math.PI * 2;
function batchMaterialKey(key) {
  // Numbered continuations share the material of their first Uint16 batch.
  return key.replace(/\d+$/, '');
}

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

function decodeBase64Bytes(b64) {
  if (typeof atob === 'function') {
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  return new Uint8Array(Buffer.from(b64, 'base64'));
}

// 解码 <3h3b3B 12-Byte 打包顶点与 Uint16 索引缓冲
export function decodePackedBatchGeometry(THREE, pair, scale = 1024) {
  if (!Array.isArray(pair) || pair.length < 2) return null;
  const [vB64, iB64, [vertexOffset, indexOffset] = [0, 0]] = pair;
  if (!vB64 || !iB64) return null;

  const vBytes = decodeBase64Bytes(vB64).subarray(vertexOffset);
  const vView = new DataView(vBytes.buffer, vBytes.byteOffset, vBytes.byteLength);
  const vertCount = Math.floor(vBytes.byteLength / 12);
  const positions = new Float32Array(vertCount * 3);
  const normals = new Int8Array(vertCount * 3);
  const colors = new Uint8Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const invScale = 1 / (Number(scale) || 1024);

  for (let v = 0, off = 0; v < vertCount; v++, off += 12) {
    const px = vView.getInt16(off, true) * invScale;
    const py = vView.getInt16(off + 2, true) * invScale;
    const pz = vView.getInt16(off + 4, true) * invScale;
    const i3 = v * 3;
    const i2 = v * 2;
    positions[i3] = px;
    positions[i3 + 1] = py;
    positions[i3 + 2] = pz;
    normals[i3] = vView.getInt8(off + 6);
    normals[i3 + 1] = vView.getInt8(off + 7);
    normals[i3 + 2] = vView.getInt8(off + 8);
    colors[i3] = vView.getUint8(off + 9);
    colors[i3 + 1] = vView.getUint8(off + 10);
    colors[i3 + 2] = vView.getUint8(off + 11);
    uvs[i2] = (px + py * 0.45) * 0.2;
    uvs[i2 + 1] = (pz - py * 0.68) * 0.2;
  }

  const iBytes = decodeBase64Bytes(iB64).subarray(indexOffset);
  const iView = new DataView(iBytes.buffer, iBytes.byteOffset, iBytes.byteLength);
  const idxCount = Math.floor(iBytes.byteLength / 2);
  const indices = new Uint16Array(idxCount);
  for (let i = 0; i < idxCount; i++) {
    indices[i] = iView.getUint16(i * 2, true);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3, true));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3, true));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  geo.computeBoundingSphere();
  return geo;
}

// 轻量暖阳晴空回退环境贴图: 当场景尚未挂载全局 PMREM 时保证黄铜与锻铁依然反射通透高光
const fallbackEnvByRenderer = new WeakMap();
let sharedFallbackEquirect = null;

function getFallbackEquirect(THREE) {
  if (sharedFallbackEquirect) return sharedFallbackEquirect;
  const w = 64;
  const h = 32;
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    const v = 1 - (y + 0.5) / h;
    for (let x = 0; x < w; x++) {
      const u = (x + 0.5) / w;
      const az = u * TAU;
      const sun = Math.max(0, Math.cos(az - 1.05) * Math.sin(v * Math.PI));
      let r;
      let g;
      let b;
      if (v > 0.5) {
        const t = (v - 0.5) / 0.5;
        r = 250 * (1 - t) + 116 * t + sun * 42;
        g = 224 * (1 - t) + 170 * t + sun * 30;
        b = 188 * (1 - t) + 238 * t + sun * 14;
      } else {
        const t = v / 0.5;
        r = 74 * (1 - t) + 182 * t;
        g = 86 * (1 - t) + 174 * t;
        b = 112 * (1 - t) + 148 * t;
      }
      const idx = (y * w + x) * 4;
      data[idx] = clamp(Math.round(r), 0, 255);
      data[idx + 1] = clamp(Math.round(g), 0, 255);
      data[idx + 2] = clamp(Math.round(b), 0, 255);
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  sharedFallbackEquirect = tex;
  return tex;
}

function getPrebakedFallbackEnv(THREE, renderer) {
  if (renderer && fallbackEnvByRenderer.has(renderer)) {
    return fallbackEnvByRenderer.get(renderer);
  }
  return getFallbackEquirect(THREE);
}

function bindMetallicReflection(THREE, mesh, material) {
  mesh.onBeforeRender = (renderer, scn) => {
    if (scn && scn.environment) {
      if (material.envMap !== null) {
        material.envMap = null;
        material.needsUpdate = true;
      }
    } else {
      const envTex = getPrebakedFallbackEnv(THREE, renderer);
      if (envTex && material.envMap !== envTex) {
        material.envMap = envTex;
        material.needsUpdate = true;
      }
    }
  };
  return mesh;
}

function makeStorybookCharacterMaterial(THREE, windTime = null) {
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true, side: THREE.DoubleSide, roughness: 0.74, envMapIntensity: 0.72,
  });
  // The override normal pass uses undeformed positions and would ink a second hem.
  if (windTime) mat.userData.tcSkipGeometry = true;
  mat.customProgramCacheKey = () => windTime ? 'artisan-cape' : 'artisan';
  mat.onBeforeCompile = shader => {
    if (windTime) {
      shader.uniforms.uWindTime = windTime;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uWindTime;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          // The origin is the fastening at the neck. Pin the collar and its trim.
          float u = clamp((length(position) - 0.26) / 0.96, 0.0, 1.0);
          float wave = sin(uWindTime * 5.2 - u * 4.8 + position.x * 1.5);
          float gust = sin(uWindTime * 2.1 - u * 3.2);
          transformed += pow(u, 1.45) * vec3(0.026 * wave, 0.012 * gust,
                                              0.021 * gust + 0.009 * wave);
        `);
    }
    // Change only the diffuse irradiance, keeping Three's shadowed light colors,
    // specular response, environment and the pipeline's screen-space AO hook.
    const physical = THREE.ShaderChunk.lights_physical_pars_fragment.replace(
      'reflectedLight.directDiffuse += irradiance * diffuseBRDF',
      `float ndl = dot(geometryNormal, directLight.direction);
       float wrapDiff = clamp(ndl * 0.58 + 0.42, 0.0, 1.0);
       float terminator = (ndl + 0.05) / 0.28;
       float sssBand = exp(-terminator * terminator) * 0.24;
       vec3 wrapLight = vec3(wrapDiff) + vec3(1.0, 0.42, 0.28) * sssBand;
       reflectedLight.directDiffuse += directLight.color * wrapLight * diffuseBRDF`
    );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <lights_physical_pars_fragment>', physical)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        float rim = pow(1.0 - saturate(dot(normal, geometryViewDir)), 3.0);
        vec3 sky = vec3(0.62, 0.78, 1.12);
        #if NUM_DIR_LIGHTS > 0
          sky = mix(sky, vec3(1.0, 0.97, 0.87), smoothstep(0.8, 2.4, directionalLights[0].color.r));
        #endif
        totalEmissiveRadiance += diffuseColor.rgb * sky * (0.16 * rim);
      `);
  };
  return mat;
}

function createBatchMaterialLibrary(THREE, { stoneMap = null, woodMap = null, fog = true, trackMat = m => m } = {}) {
  return {
    stone: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        vertexColors: true,
        map: stoneMap,
        roughness: 0.84,
        metalness: 0.04,
        envMapIntensity: 0.86,
        fog,
      })
    ),
    timber: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        vertexColors: true,
        map: woodMap,
        roughness: 0.76,
        metalness: 0.03,
        envMapIntensity: 0.78,
        fog,
      })
    ),
    roof: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        vertexColors: true,
        roughness: 0.66,
        metalness: 0.08,
        envMapIntensity: 0.94,
        fog,
      })
    ),
    metal: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        vertexColors: true,
        roughness: 0.34,
        metalness: 0.78,
        envMapIntensity: 1.18,
        emissive: 0x3b240a,
        emissiveIntensity: 0.08,
        fog,
      })
    ),
    foliage: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        vertexColors: true,
        roughness: 0.78,
        metalness: 0.02,
        envMapIntensity: 0.84,
        fog,
      })
    ),
    crystal: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        vertexColors: true,
        roughness: 0.18,
        metalness: 0.12,
        envMapIntensity: 1.28,
        emissive: 0x52b8c8,
        emissiveIntensity: 0.32,
        fog,
      })
    ),
    ember: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        vertexColors: true,
        roughness: 0.44,
        metalness: 0.04,
        emissive: 0xff8c2e,
        emissiveIntensity: 1.15,
        toneMapped: true,
        fog,
      })
    ),
    cloth: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        vertexColors: true,
        roughness: 0.72,
        metalness: 0.02,
        side: THREE.DoubleSide,
        fog,
      })
    ),
  };
}

// ============================================================================
// 顶层导出工厂: 构建 5 尊高精度 Blender 烘焙机械故障巨兽 (供 cinematic.js 与实战调用)
// BOSS_DUELS 语义精确映射:
//   0 (旧版扳手蟹) -> boss4 (12 齿黄铜齿轮大钳紫铜铆接蒸汽巨蟹)
//   1 (急派铃铛魔) -> boss0 (裂纹青铜洪钟失控盖章魔偶)
//   2 (错账齿轮鳗) -> boss3 (黑曜石金珠算盘日晷巨像)
//   3 (附和罗盘妖) -> boss1 (十肋黄铜留声机号角铜鳞海妖)
//   4 (沉页迷雾鲸) -> boss2 (深海铆接铜潜盔提灯触手巨兽)
// ============================================================================
const cachedBossGeos = new Map();
const BOSS_INDEX_TO_GLB = ['boss4', 'boss0', 'boss3', 'boss1', 'boss2'];
const bossEnvByRenderer = new WeakMap();
let sharedBossStudioEquirect = null;

function getBossStudioEquirect(THREE) {
  if (sharedBossStudioEquirect) return sharedBossStudioEquirect;
  const w = 64;
  const h = 32;
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    const v = 1 - (y + 0.5) / h;
    const theta = (1 - v) * Math.PI;
    const sinT = Math.sin(theta);
    const cosT = Math.cos(theta);
    for (let x = 0; x < w; x++) {
      const u = (x + 0.5) / w;
      const phi = u * TAU;
      const dx = sinT * Math.cos(phi);
      const dy = cosT;
      const dz = sinT * Math.sin(phi);
      // Strong warm-gold back-left rim + crisp sky-cyan front-right key + warm furnace bounce
      const rimDot = Math.max(0, dx * -0.62 + dy * 0.56 + dz * -0.55);
      const keyDot = Math.max(0, dx * 0.52 + dy * 0.34 + dz * 0.78);
      const bounceDot = Math.max(0, -dy * 0.75 + dz * 0.45);
      const rim = Math.pow(rimDot, 2.2) * 235;
      const key = Math.pow(keyDot, 1.8) * 195;
      const bounce = Math.pow(bounceDot, 1.6) * 125;
      const baseR = 54 + 42 * Math.max(0, dy);
      const baseG = 72 + 58 * Math.max(0, dy);
      const baseB = 108 + 76 * Math.max(0, dy);
      const r = baseR + rim * 1.05 + key * 0.56 + bounce * 1.02;
      const g = baseG + rim * 0.80 + key * 0.90 + bounce * 0.62;
      const b = baseB + rim * 0.42 + key * 1.08 + bounce * 0.28;
      const idx = (y * w + x) * 4;
      data[idx] = clamp(Math.round(r), 0, 255);
      data[idx + 1] = clamp(Math.round(g), 0, 255);
      data[idx + 2] = clamp(Math.round(b), 0, 255);
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  sharedBossStudioEquirect = tex;
  return tex;
}

export function prebakeDioramaReflections(THREE, renderer) {
  if (!renderer || !THREE || typeof THREE.PMREMGenerator !== 'function') return;
  const needFallback = !fallbackEnvByRenderer.has(renderer);
  const needBoss = !bossEnvByRenderer.has(renderer);
  if (!needFallback && !needBoss) return;
  const prevTarget = renderer.getRenderTarget?.() ?? null;
  const prevTone = renderer.toneMapping;
  try {
    renderer.toneMapping = THREE.NoToneMapping;
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    if (needFallback) {
      fallbackEnvByRenderer.set(renderer, pmrem.fromEquirectangular(getFallbackEquirect(THREE)).texture);
    }
    if (needBoss) {
      bossEnvByRenderer.set(renderer, pmrem.fromEquirectangular(getBossStudioEquirect(THREE)).texture);
    }
    pmrem.dispose();
  } catch {
    if (needFallback) fallbackEnvByRenderer.set(renderer, getFallbackEquirect(THREE));
    if (needBoss) bossEnvByRenderer.set(renderer, getBossStudioEquirect(THREE));
  } finally {
    renderer.toneMapping = prevTone;
    renderer.setRenderTarget?.(prevTarget);
  }
}

function getPrebakedBossEnv(THREE, renderer) {
  if (renderer && bossEnvByRenderer.has(renderer)) {
    return bossEnvByRenderer.get(renderer);
  }
  return getBossStudioEquirect(THREE);
}

function bindBossStudioReflection(THREE, mesh, material, renderer = null) {
  const envTex = getPrebakedBossEnv(THREE, renderer);
  if (envTex && material.envMap !== envTex) {
    material.envMap = envTex;
    material.needsUpdate = true;
  }
  return mesh;
}

function createBossMaterialLibrary(THREE, { fog = true } = {}) {
  return {
    stone: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.60,
      metalness: 0.14,
      envMapIntensity: 1.55,
      emissive: 0x263852,
      emissiveIntensity: 0.22,
      fog,
    }),
    timber: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.56,
      metalness: 0.08,
      envMapIntensity: 1.35,
      emissive: 0x3a2416,
      emissiveIntensity: 0.18,
      fog,
    }),
    roof: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.46,
      metalness: 0.18,
      envMapIntensity: 1.50,
      emissive: 0x233e46,
      emissiveIntensity: 0.18,
      fog,
    }),
    metal: new THREE.MeshStandardMaterial({
      color: 0xfff8eb,
      vertexColors: true,
      roughness: 0.24,
      metalness: 0.80,
      envMapIntensity: 2.30,
      emissive: 0x422d18,
      emissiveIntensity: 0.20,
      fog,
    }),
    foliage: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.68,
      metalness: 0.04,
      envMapIntensity: 1.20,
      fog,
    }),
    crystal: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.14,
      metalness: 0.16,
      envMapIntensity: 1.95,
      emissive: 0x62dce8,
      emissiveIntensity: 0.58,
      fog,
    }),
    ember: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.34,
      metalness: 0.05,
      emissive: 0xff9836,
      emissiveIntensity: 1.45,
      toneMapped: true,
      fog,
    }),
    cloth: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.62,
      metalness: 0.04,
      envMapIntensity: 1.22,
      emissive: 0x30263c,
      emissiveIntensity: 0.15,
      side: THREE.DoubleSide,
      fog,
    }),
  };
}

export function createBlenderBossGroup(bossIdx = 0, opts = {}) {
  const THREE = opts.THREE || DefaultTHREE;
  const fog = opts.fog !== false;
  const normIdx = ((Math.trunc(Number(bossIdx) || 0) % 5) + 5) % 5;
  const key =
    typeof bossIdx === 'string' && Object.hasOwn(bossGlbMeshes, bossIdx)
      ? bossIdx
      : BOSS_INDEX_TO_GLB[normIdx];
  const rawBatches = bossGlbMeshes?.[key]?.staticBatches || bossGlbMeshes?.[key]?.batches || bossGlbMeshes?.[key] || {};

  let geoSet = cachedBossGeos.get(key);
  if (!geoSet) {
    geoSet = {};
    for (const [bName, packed] of Object.entries(rawBatches)) {
      if (!Array.isArray(packed)) continue;
      const g = decodePackedBatchGeometry(THREE, packed, SCALE_6TO8);
      if (g) geoSet[bName] = g;
    }
    cachedBossGeos.set(key, geoSet);
  }

  const mats = createBossMaterialLibrary(THREE, { fog });
  const root = new THREE.Group();
  root.name = 'blender-' + key;

  const rig = new THREE.Group();
  rig.name = key + '-rig';
  root.add(rig);

  const hostRenderer = opts.renderer || null;
  if (hostRenderer) prebakeDioramaReflections(THREE, hostRenderer);

  for (const [bName, geo] of Object.entries(geoSet)) {
    const materialKey = batchMaterialKey(bName);
    const mat = mats[materialKey] || mats.stone;
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = key + '-' + bName;
    mesh.castShadow = materialKey !== 'ember';
    mesh.receiveShadow = materialKey !== 'ember';
    if (materialKey !== 'ember') {
      bindBossStudioReflection(THREE, mesh, mat, hostRenderer);
    }
    rig.add(mesh);
  }

  if (opts.withLightRig) {
    const lightRig = new THREE.Group();
    lightRig.name = key + '-three-point-rig';
    const rimL = new THREE.PointLight(0xffd278, 38, 22, 1.35);
    rimL.position.set(-3.4, 3.2, -2.5);
    const keyL = new THREE.PointLight(0x80e4ff, 30, 22, 1.35);
    keyL.position.set(2.8, 1.8, 4.2);
    const embL = new THREE.PointLight(0xff963c, 18, 14, 1.5);
    embL.position.set(0.0, 0.45, 2.5);
    lightRig.add(rimL, keyL, embL);
    root.add(lightRig);
    root.userData.lightRig = { rimL, keyL, embL };
  }

  function pose(time = 0, attack = 0) {
    const t = Number(time) || 0;
    const atk = clamp(Number(attack) || 0, 0, 1.5);
    rig.position.y = Math.sin(t * 2.3) * 0.14;
    rig.position.z = atk * 0.42;
    rig.rotation.x = atk * 0.18 + Math.sin(t * 1.9) * 0.04;
    rig.rotation.z = Math.sin(t * 2.7) * (0.045 + atk * 0.08);
    rig.rotation.y = Math.cos(t * 1.6) * 0.07;
    if (mats.ember) {
      mats.ember.emissiveIntensity = 1.45 + atk * 0.95 + 0.24 * Math.sin(t * 6.2);
    }
    if (mats.crystal) {
      mats.crystal.emissiveIntensity = 0.58 + atk * 0.55 + 0.14 * Math.cos(t * 4.8);
    }
  }

  root.pose = pose;
  root.update = pose;
  root.userData.bossKey = key;
  root.userData.materials = mats;
  root.userData.pose = pose;
  return root;
}

// ============================================================================
// 信风群岛浮空箱庭总管理器
// ============================================================================
export function createDioramaManager({ THREE: ThreeIn, scene, renderer = null, helpers = {} } = {}) {
  const THREE = ThreeIn || DefaultTHREE;
  const initRenderer = renderer || scene?.userData?.tcRenderer || null;
  if (initRenderer) prebakeDioramaReflections(THREE, initRenderer);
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
  let currentLang = 'zh';
  let buildingStationKey = null;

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

  const celGrad = trackTex(
    new THREE.DataTexture(new Uint8Array([58, 122, 186, 244]), 4, 1, THREE.RedFormat)
  );
  celGrad.minFilter = THREE.NearestFilter;
  celGrad.magFilter = THREE.NearestFilter;
  celGrad.needsUpdate = true;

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
      return trackMat(helpers.toonMaterial(opts));
    }
    return trackMat(
      new THREE.MeshToonMaterial({
        gradientMap: celGrad,
        ...opts,
      })
    );
  }

  const hasDom = typeof document !== 'undefined';
  const stoneMap = hasDom ? makeStuccoTex(0xf7f2ec, 0x8a776d) : null;
  if (stoneMap) stoneMap.wrapS = stoneMap.wrapT = THREE.RepeatWrapping;
  const woodMap = hasDom ? makeWoodTex(0x9a6846, 0x5d3b24) : null;
  if (woodMap) woodMap.wrapS = woodMap.wrapT = THREE.RepeatWrapping;

  const sharedBatchMats = createBatchMaterialLibrary(THREE, {
    stoneMap,
    woodMap,
    fog: true,
    trackMat,
  });

  const windTime = { value: 0 };
  const artisanMats = {
    cloth: trackMat(makeStorybookCharacterMaterial(THREE)),
    cape: trackMat(makeStorybookCharacterMaterial(THREE, windTime)),
    glint: trackMat(new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide })),
    glass: trackMat(new THREE.MeshStandardMaterial({
      vertexColors: true, transparent: true, opacity: 0.52, depthWrite: false,
      roughness: 0.15, emissive: 0x64e1de, emissiveIntensity: 0.28,
    })),
    ember: trackMat(new THREE.MeshBasicMaterial({
      color: new THREE.Color().setScalar(1.38), vertexColors: true, side: THREE.DoubleSide,
    })),
  };

  const sharedStoneMat = sharedBatchMats.stone;
  const sharedFoliageMat = makeToon({ vertexColors: true });

  // 灵动波纹水纹贴图 (兼容浏览器与无 DOM 的 Node 自检)
  const ripplePixels = new Uint8Array(64 * 64 * 4);
  for (let y = 0; y < 64; y++) {
    for (let x = 0; x < 64; x++) {
      const u = (x / 64) * TAU;
      const v = (y / 64) * TAU;
      const wave = 0.5 + 0.28 * Math.sin(u * 3 + Math.cos(v * 2)) + 0.22 * Math.cos(v * 4 - u * 2);
      const val = clamp(Math.round(196 + wave * 58), 0, 255);
      const idx = (y * 64 + x) * 4;
      ripplePixels[idx] = val;
      ripplePixels[idx + 1] = clamp(val + 8, 0, 255);
      ripplePixels[idx + 2] = 255;
      ripplePixels[idx + 3] = 255;
    }
  }
  const rippleWaterTex = trackTex(new THREE.DataTexture(ripplePixels, 64, 64, THREE.RGBAFormat));
  rippleWaterTex.wrapS = THREE.RepeatWrapping;
  rippleWaterTex.wrapT = THREE.RepeatWrapping;
  rippleWaterTex.repeat.set(3.5, 3.5);
  rippleWaterTex.magFilter = THREE.LinearFilter;
  rippleWaterTex.minFilter = THREE.LinearFilter;
  rippleWaterTex.needsUpdate = true;

  function createRippleWaterSurface({
    radiusTop = 10.5,
    segments = 32,
    color = 0x46a8bd,
    emissive = 0x1d687d,
    emissiveIntensity = 0.38,
    opacity = 0.74,
  } = {}) {
    const tex = trackTex(rippleWaterTex.clone());
    tex.needsUpdate = true;
    const mat = trackMat(
      new THREE.MeshStandardMaterial({
        color,
        map: tex,
        emissive: new THREE.Color(emissive),
        emissiveIntensity,
        roughness: 0.14,
        metalness: 0.16,
        envMapIntensity: 1.25,
        transparent: true,
        opacity,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -4,
      })
    );
    mat.userData.tcSkipGeometry = true;
    const geo = trackGeo(new THREE.CircleGeometry(radiusTop, segments));
    geo.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    bindMetallicReflection(THREE, mesh, mat);
    return {
      mesh,
      mat,
      animate(time, pulse = 0) {
        tex.offset.x = (time * 0.035) % 1;
        tex.offset.y = (Math.sin(time * 0.42) * 0.08) % 1;
        mat.emissiveIntensity = emissiveIntensity + pulse * 0.36 + 0.06 * Math.sin(time * 2.4);
      },
    };
  }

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

  function enableShadow(mesh, cast = true, receive = true) {
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    return mesh;
  }

  // 通用 Blender 岛屿资产解码器: 解码 staticBatches / batches 与全部带 pivot 的 animParts
  function deconflictCoplanarLandingPier(geo, shipPose) {
    if (!geo || !shipPose || !Number.isFinite(shipPose.x) || !Number.isFinite(shipPose.y) || !Number.isFinite(shipPose.z)) {
      return;
    }
    const pos = geo.getAttribute('position');
    const norm = geo.getAttribute('normal');
    const idx = geo.getIndex();
    if (!pos || !norm || !idx) return;
    const pArr = pos.array;
    const nArr = norm.array;
    const iArr = idx.array;
    const sx = shipPose.x;
    const sy = shipPose.y;
    const sz = shipPose.z;
    const maxPierR2 = 5.95 * 5.95;
    const liftVerts = new Uint8Array(pos.count);
    const triCount = Math.floor(idx.count / 3);
    for (let t = 0; t < triCount; t++) {
      const a = iArr[t * 3];
      const b = iArr[t * 3 + 1];
      const c = iArr[t * 3 + 2];
      if (nArr[a * 3 + 1] < 112 || nArr[b * 3 + 1] < 112 || nArr[c * 3 + 1] < 112) continue;
      const ya = pArr[a * 3 + 1];
      const yb = pArr[b * 3 + 1];
      const yc = pArr[c * 3 + 1];
      if (Math.abs(ya - sy) > 0.008 || Math.abs(yb - sy) > 0.008 || Math.abs(yc - sy) > 0.008) continue;
      const da2 = (pArr[a * 3] - sx) ** 2 + (pArr[a * 3 + 2] - sz) ** 2;
      const db2 = (pArr[b * 3] - sx) ** 2 + (pArr[b * 3 + 2] - sz) ** 2;
      const dc2 = (pArr[c * 3] - sx) ** 2 + (pArr[c * 3 + 2] - sz) ** 2;
      if (da2 <= maxPierR2 && db2 <= maxPierR2 && dc2 <= maxPierR2) {
        liftVerts[a] = 1;
        liftVerts[b] = 1;
        liftVerts[c] = 1;
      }
    }
    let lifted = 0;
    for (let v = 0; v < pos.count; v++) {
      if (liftVerts[v]) {
        pArr[v * 3 + 1] += 0.008;
        lifted++;
      }
    }
    if (lifted > 0) {
      pos.needsUpdate = true;
    }
  }

  function decodeIslandAsset(asset, scale = 1024, { cloneDynamicMats = false } = {}) {
    const container = new THREE.Group();
    container.name = 'blender-island-asset';
    const staticGroup = new THREE.Group();
    staticGroup.name = 'static-batches';
    container.add(staticGroup);

    const staticBatches = asset?.staticBatches || asset?.batches || {};
    const staticMeshes = {};
    const activeShipPose = buildingStationKey ? stageSpecs[buildingStationKey]?.shipPose : null;

    for (const [bName, packed] of Object.entries(staticBatches)) {
      if (!Array.isArray(packed)) continue;
      const geo = trackGeo(decodePackedBatchGeometry(THREE, packed, scale));
      if (!geo) continue;
      const materialKey = batchMaterialKey(bName);
      if (materialKey === 'stone' && activeShipPose) {
        deconflictCoplanarLandingPier(geo, activeShipPose);
      }
      const mat = sharedBatchMats[materialKey] || sharedBatchMats.stone;
      const mesh = new THREE.Mesh(geo, mat);
      mesh.name = 'batch-' + bName;
      mesh.castShadow = materialKey !== 'ember';
      mesh.receiveShadow = materialKey !== 'ember';
      if (materialKey === 'metal' || materialKey === 'crystal') {
        bindMetallicReflection(THREE, mesh, mat);
      }
      staticGroup.add(mesh);
      staticMeshes[bName] = mesh;
    }

    const animGroups = {};
    const rawAnim = asset?.animParts || {};
    const station = buildingStationKey;
    for (const [partName, partSpec] of Object.entries(rawAnim)) {
      if (!partSpec) continue;
      const character = partName.startsWith('artisan');
      const pivot = Array.isArray(partSpec.pivot) ? partSpec.pivot : [0, 0, 0];
      const partBatches = partSpec.batches || partSpec.staticBatches || partSpec;
      const pGroup = new THREE.Group();
      pGroup.name = 'anim-' + partName;
      pGroup.position.set(Number(pivot[0]) || 0, Number(pivot[1]) || 0, Number(pivot[2]) || 0);
      pGroup.userData.basePivot = pGroup.position.clone();
      const partMats = {};

      for (const [bName, packed] of Object.entries(partBatches)) {
        if (!Array.isArray(packed)) continue;
        const geo = trackGeo(decodePackedBatchGeometry(THREE, packed, partSpec.scale ?? scale));
        if (!geo) continue;
        const materialKey = batchMaterialKey(bName);
        const baseMat = sharedBatchMats[materialKey] || sharedBatchMats.stone;
        const mat = character
          ? (partName === 'artisanCape' ? artisanMats.cape : artisanMats[materialKey] || artisanMats.cloth)
          : (cloneDynamicMats ? trackMat(baseMat.clone()) : baseMat);
        const mesh = new THREE.Mesh(geo, mat);
        mesh.name = partName + '-' + bName;
        mesh.castShadow = mesh.receiveShadow = materialKey !== 'ember' && materialKey !== 'glint' && materialKey !== 'glass';
        if (!character && (materialKey === 'metal' || materialKey === 'crystal')) {
          bindMetallicReflection(THREE, mesh, mat);
        }
        pGroup.add(mesh);
        partMats[bName] = mat;
      }
      pGroup.userData.partMats = partMats;
      container.add(pGroup);
      animGroups[partName] = pGroup;
    }

    const {
      artisan, artisanHead: head, artisanArm: armL, artisanArmR: armR,
      artisanForeL: foreL, artisanForeR: foreR, artisanCape: cape,
      artisanOrrery: orrery, artisanPage: page, artisanLoupe: loupe,
    } = animGroups;
    // All exports store island-space pivots. Keep the local socket centers fixed
    // when the torso turns, an elbow flexes or the smith moves to the anvil.
    function joint(parent, child) {
      if (!child) return;
      child.position.sub(parent.userData.basePivot);
      parent.add(child);
    }
    joint(artisan, head);
    joint(artisan, cape);
    joint(artisan, armL);
    joint(artisan, armR);
    joint(armL, foreL);
    joint(armR, foreR);
    joint(foreL, orrery);
    joint(foreL, page);
    joint(head, loupe);

    function poseArtisan(time, strike = false, facing = strike ? 0 : 0.13) {
      if (!head) return;
      windTime.value = time;
      const breath = Math.sin(time * 2.05);
      const glance = Math.sin(time * 0.9);
      artisan.scale.y = 1 + breath * (strike ? 0.002 : 0.006);
      artisan.rotation.y = facing + glance * 0.035;
      head.rotation.set(0.026 * breath, 0.11 * glance, 0.028 * Math.sin(time * 1.35));
      armL.rotation.x = 0.018 * breath;
      armR.rotation.x = -0.018 * breath;
      foreL.rotation.x = -0.036 * breath;
      foreR.rotation.x = 0.036 * breath;
      if (strike) {
        const beat = ((time * 1.15 % 1) + 1) % 1;
        const lift = smoothstep(0.04, 0.59, beat) - smoothstep(0.59, 0.82, beat);
        const flex = smoothstep(0.10, 0.64, beat) - smoothstep(0.64, 0.84, beat);
        // Swing outward on the smith's right side toward the hot billet so the
        // hammer head clears the face, moustache and beard across the full arc.
        armR.rotation.set(0.24 - 0.52 * lift, -0.14 - 0.28 * lift, -0.22 - 0.14 * lift);
        foreR.rotation.set(0.24 - 0.42 * flex, -0.12 - 0.22 * flex, 0.18 + 0.10 * flex);
        armL.rotation.set(-0.58, -0.055, 0.70);
        foreL.rotation.set(0.398, -0.85, -0.65);
        head.rotation.x = 0.16 - 0.12 * lift;
      } else if (page) {
        const turn = smoothstep(0.52, 0.94, Math.sin(time * 0.92));
        // Leave room for the curved sheet above the opposite page.
        page.rotation.y = -2.16 * turn;
        foreL.rotation.x -= 0.034 * turn;
        head.rotation.x += 0.18;
        head.rotation.y += 0.13 - 0.09 * turn;
        foreR.rotation.z = 0.044 * Math.sin(time * 4.6);
      } else if (loupe) {
        const focus = smoothstep(-0.25, 0.45, Math.sin(time * 0.74));
        loupe.rotation.x = 0.88 * focus;
        head.rotation.x += 0.14 * focus;
        foreL.rotation.x -= 0.13 * focus;
      } else if (orrery || station === 'island-6') {
        const wave = smoothstep(0.34, 0.87, Math.sin(time * 0.81));
        armR.rotation.z = -0.14 * wave;
        foreR.rotation.z = wave * (0.12 + 0.20 * Math.sin(time * 6.3));
        armL.rotation.y = 0.23 + 0.023 * glance;
        if (orrery) {
          foreL.rotation.x += 0.19;
          foreL.rotation.z = -0.17;
          orrery.rotation.y = time * 0.78;
          head.rotation.x -= 0.12 * (1 - wave);
          head.rotation.y += 0.14 * (1 - wave);
        } else {
          foreL.rotation.z = -0.15 + 0.026 * breath;
        }
      } else if (station === 'island-5') {
        foreL.rotation.x -= 0.11 * (1 + glance);
        head.rotation.y += 0.13 * glance;
      }
    }

    return {
      container,
      poseArtisan,
      staticGroup,
      staticMeshes,
      animGroups,
      mounts: asset?.mounts || {},
    };
  }

  // 以下保留首岛外环断桥信驿的程序化合并绘制辅助函数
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
      const grain = Math.sin(x * 2.7 + z * 1.9 + y * 4.1);
      out.multiplyScalar(0.84 + h * 0.12 + grain * 0.04);
      return out;
    };
  }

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

  function buildSmoothInkHullMesh(mergedGeo, thickness = 0.12) {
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

  function registerFallbackOutline(parentGroup, mergedGeo, thickness = 0.12) {
    if (!mergedGeo || mergedGeo.index) return;
    const rec = { parentGroup, mergedGeo, thickness, mesh: null };
    outlineTargets.push(rec);
    if (fallbackOutlinesEnabled) {
      rec.mesh = buildSmoothInkHullMesh(mergedGeo, thickness);
      parentGroup.add(rec.mesh);
    }
  }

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

  // 柔和接触阴影贴花
  const contactPixels = new Uint8Array(64 * 64 * 4);
  for (let y = 0; y < 64; y++) {
    for (let x = 0; x < 64; x++) {
      const dx = (x - 31.5) / 31.5;
      const dy = (y - 31.5) / 31.5;
      const d = Math.min(1, Math.hypot(dx, dy));
      const a = Math.pow(1 - smoothstep(0.08, 1.0, d), 1.75);
      const idx = (y * 64 + x) * 4;
      contactPixels[idx] = 24;
      contactPixels[idx + 1] = 22;
      contactPixels[idx + 2] = 44;
      contactPixels[idx + 3] = Math.round(a * 255);
    }
  }
  const contactShadowTex = trackTex(new THREE.DataTexture(contactPixels, 64, 64, THREE.RGBAFormat));
  contactShadowTex.magFilter = THREE.LinearFilter;
  contactShadowTex.minFilter = THREE.LinearFilter;
  contactShadowTex.needsUpdate = true;
  const sharedContactGeo = trackGeo(new THREE.PlaneGeometry(1, 1));
  sharedContactGeo.rotateX(-Math.PI / 2);

  function addContactShadows(parentGroup, spots) {
    for (const [x, y, z, rx = 3.2, rz = rx, opacity = 0.34, tintHex = 0xffffff] of spots) {
      const mat = trackMat(
        new THREE.MeshBasicMaterial({
          map: contactShadowTex,
          color: tintHex,
          transparent: true,
          opacity,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -4,
          polygonOffsetUnits: -8,
        })
      );
      mat.userData.tcSkipGeometry = true;
      const disc = new THREE.Mesh(sharedContactGeo, mat);
      disc.position.set(x, y + 0.042, z);
      disc.scale.set(rx * 2, 1, rz * 2);
      disc.renderOrder = 1;
      parentGroup.add(disc);
    }
  }

  function createFeatheredMistMaterial(colorHex = 0x9ef7e4, maxOpacity = 0.13, useInstanceColor = false) {
    const mat = trackMat(
      new THREE.ShaderMaterial({
        uniforms: {
          uColor: { value: new THREE.Color(colorHex) },
          uOpacity: { value: clamp(maxOpacity, 0.0, 0.15) },
          uTime: { value: 0 },
        },
        vertexShader: `
          varying vec2 vUv;
          varying vec3 vViewNormal;
          varying vec3 vViewDir;
          ${useInstanceColor ? 'varying vec3 vInstColor;' : ''}
          void main() {
            vUv = uv;
            ${useInstanceColor ? 'vInstColor = instanceColor;' : ''}
            mat4 modelMat = modelMatrix;
            #ifdef USE_INSTANCING
              modelMat = modelMatrix * instanceMatrix;
            #endif
            vec4 mvPos = viewMatrix * modelMat * vec4(position, 1.0);
            vViewNormal = normalize(mat3(viewMatrix) * mat3(modelMat) * normal);
            vViewDir = normalize(-mvPos.xyz);
            gl_Position = projectionMatrix * mvPos;
          }
        `,
        fragmentShader: `
          uniform vec3 uColor;
          uniform float uOpacity;
          uniform float uTime;
          varying vec2 vUv;
          varying vec3 vViewNormal;
          varying vec3 vViewDir;
          ${useInstanceColor ? 'varying vec3 vInstColor;' : ''}
          void main() {
            float edge = pow(clamp(abs(dot(normalize(vViewNormal), normalize(vViewDir))), 0.0, 1.0), 2.25);
            float ends = smoothstep(0.0, 0.24, vUv.y) * (1.0 - smoothstep(0.32, 1.0, vUv.y));
            float shimmer = 0.90 + 0.10 * sin(vUv.y * 12.0 - uTime * 2.4);
            float alpha = uOpacity * edge * ends * shimmer;
            if (alpha < 0.0015) discard;
            vec3 col = uColor;
            ${useInstanceColor ? 'col *= vInstColor;' : ''}
            gl_FragColor = vec4(col, alpha);
          }
        `,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        toneMapped: false,
      })
    );
    mat.userData.tcSkipGeometry = true;
    return mat;
  }

  // 超大高反差胡桃木鎏金地标浮牌 (零穿模 depthTest:false + renderOrder:14 + 屏幕安全区自动钳制)
  function createFloatingLabel(spec, worldPos, accentHex = 0xffd19a) {
    const labelSpec =
      typeof spec === 'string'
        ? { titleZh: spec, subZh: '', titleEn: spec, subEn: '' }
        : spec;
    const isEn = currentLang === 'en';
    const title = isEn ? (labelSpec.titleEn || labelSpec.titleZh) : labelSpec.titleZh;
    const subtitle = isEn ? (labelSpec.subEn || labelSpec.subZh) : labelSpec.subZh;

    let sp = null;
    if (typeof helpers.makeTextSprite === 'function' && hasDom) {
      sp = helpers.makeTextSprite({
        title,
        subtitle,
        width: 620,
        height: 244,
        pad: 26,
        bg: 'rgba(22, 14, 28, 0.94)',
        border: '#' + accentHex.toString(16).padStart(6, '0'),
        borderWidth: 8,
        titleColor: '#fff9ec',
        subtitleColor: '#ffe596',
        subtitleBg: 'rgba(10, 7, 18, 0.74)',
        titleSize: 68,
        subtitleSize: 43,
        weight: 800,
        subtitleWeight: 700,
        titleY: 0.36,
        subtitleY: 0.77,
        scale: 2.34,
      });
    } else {
      const mat = trackMat(
        new THREE.SpriteMaterial({
          map: softGlowTex,
          color: accentHex,
          transparent: true,
          opacity: 0.85,
          depthTest: false,
          depthWrite: false,
        })
      );
      sp = new THREE.Sprite(mat);
      sp.scale.set(5.95, 2.34, 1);
    }
    if (sp.material) {
      sp.material.depthTest = false;
      sp.material.depthWrite = false;
    }
    sp.name = 'diorama-label';
    sp.renderOrder = 14;
    sp.position.copy(worldPos);
    sp.visible = labelsVisible;
    sp.userData.bilingualSpec = labelSpec;
    sp.userData.anchorPos = worldPos.clone();
    sp.userData.baseOpacity = sp.material?.opacity ?? 1;
    sp.userData.stationKey = buildingStationKey;
    allLabels.push(sp);
    return sp;
  }

  // 8 大站点舞台构图: 第 2 至 8 站全面采用非对称三分之四对角线绘本机位 (飞船斜泊左前石砌码头, 正面炉膛咕嘟与侧面半木书屋同时朝向镜头, 中景至右景 68% 黄金视野无遮挡留给主体建筑奇观)
  function makeStageSpec(key) {
    if (key === 'island-1') {
      return {
        shipPose: { x: -10.6, y: 0, z: -10.8, yaw: 0.42 },
        camPreset: { yaw: -2.4, pitch: 0.15, distance: 25.5, lookY: 4.3 },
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
        shipPose: { x: -6.2, y: 0.28, z: 9.6, yaw: 0.06 },
        camPreset: { yaw: 0.24, pitch: 0.18, distance: 27.8, lookX: -0.8, lookY: 5.5, lookZ: 0.8 },
        terrainHeight: (x, z) => {
          const dPier = Math.hypot(x - -6.2, z - 9.6);
          if (dPier <= 5.3) return 0.28;
          const r = Math.hypot(x + 1.2, z + 1.2);
          if (r <= 19.8) return 0.28 + (1 - smoothstep(-8, 3, z)) * 1.65;
          return -8.0;
        },
        dropTargets: [
          {
            id: 'sft_demo',
            labelZh: '礼貌示范灯塔',
            labelEn: 'Polite Demo Tower',
            worldPos: new THREE.Vector3(-8.4, 8.0, -5.8),
          },
          {
            id: 'dpo_truth',
            labelZh: '诚实纠偏灯塔',
            labelEn: 'Honest Truth Tower',
            worldPos: new THREE.Vector3(5.6, 8.0, -5.8),
          },
        ],
      };
    }

    if (key === 'island-3') {
      return {
        shipPose: { x: -5.8, y: 0.28, z: 9.4, yaw: 0.05 },
        camPreset: { yaw: 0.24, pitch: 0.19, distance: 27.4, lookX: -0.6, lookY: 5.2, lookZ: 0.8 },
        terrainHeight: (x, z) => {
          const dPier = Math.hypot(x - -5.8, z - 9.4);
          if (dPier <= 5.3) return 0.28;
          const dBasin = Math.hypot(x + 1.2, z + 2.4);
          if (dBasin < 9.2) return 0.15;
          const r = Math.hypot(x + 1.0, z + 1.2);
          if (r <= 20.5) return 0.42;
          return -8.0;
        },
        dropTargets: [
          {
            id: 'version_tag',
            labelZh: '机型铭牌书台',
            labelEn: 'Model Version Desk',
            worldPos: new THREE.Vector3(-8.6, 4.95, -0.8),
          },
          {
            id: 'query_focus',
            labelZh: '问题焦点书碑',
            labelEn: 'Question Focus Stele',
            worldPos: new THREE.Vector3(5.6, 4.95, -1.2),
          },
        ],
      };
    }

    if (key === 'island-4') {
      return {
        shipPose: { x: -6.0, y: 0.28, z: 9.6, yaw: 0.06 },
        camPreset: { yaw: 0.25, pitch: 0.17, distance: 29.2, lookX: -0.6, lookY: 6.2, lookZ: 0.4 },
        terrainHeight: (x, z) => {
          const dPier = Math.hypot(x - -6.0, z - 9.6);
          if (dPier <= 5.3) return 0.28;
          const r = Math.hypot(x + 1.0, z + 1.2);
          if (r <= 20.5) return 0.28 + (1 - smoothstep(-10, 2, z)) * 2.2;
          return -8.5;
        },
        dropTargets: [
          {
            id: 'cot_gears',
            labelZh: '慢思考星盘轮',
            labelEn: 'Stepwise Astrolabe',
            worldPos: new THREE.Vector3(5.2, 7.8, -2.4),
          },
          {
            id: 'rlvr_bell',
            labelZh: '山顶验算洪钟',
            labelEn: 'Summit Check Bell',
            worldPos: new THREE.Vector3(-6.6, 16.4, -6.6),
          },
        ],
      };
    }

    if (key === 'island-5') {
      return {
        shipPose: { x: -6.0, y: 0.28, z: 9.8, yaw: 0.06 },
        camPreset: { yaw: 0.24, pitch: 0.19, distance: 27.6, lookX: -0.5, lookY: 5.3, lookZ: 0.8 },
        terrainHeight: (x, z) => {
          const dPier = Math.hypot(x - -6.0, z - 9.8);
          if (dPier <= 5.4) return 0.28;
          const r = Math.hypot(x + 1.0, z + 1.2);
          return r <= 21.0 ? 0.28 : -9.0;
        },
        dropTargets: [
          {
            id: 'mcp_gate',
            labelZh: '六角安全验权闸',
            labelEn: 'Hex Safety Gate',
            worldPos: new THREE.Vector3(-8.6, 5.4, -3.4),
          },
          {
            id: 'dispatch_crane',
            labelZh: '百工派单吊臂',
            labelEn: 'Dispatch Gantry Crane',
            worldPos: new THREE.Vector3(6.4, 13.5, -4.4),
          },
        ],
      };
    }

    if (key === 'island-6') {
      return {
        shipPose: { x: -5.8, y: 0.28, z: 9.6, yaw: 0.06 },
        camPreset: { yaw: 0.22, pitch: 0.20, distance: 27.4, lookX: -0.4, lookY: 5.0, lookZ: 1.0 },
        terrainHeight: (x, z) => {
          const dPier = Math.hypot(x - -5.8, z - 9.6);
          if (dPier <= 5.3) return 0.28;
          const r = Math.hypot(x + 1.2, z + 1.6);
          return r <= 21.4 ? 0.28 : -8.5;
        },
        dropTargets: [
          {
            id: 'moe_router',
            labelZh: '八路分工星盘',
            labelEn: 'Eight Way Router',
            worldPos: new THREE.Vector3(-1.2, 5.8, -4.4),
          },
          {
            id: 'kd_cradle',
            labelZh: '徒弟小艇伴飞坞',
            labelEn: 'Apprentice Boat Dock',
            worldPos: new THREE.Vector3(6.6, 4.4, 1.8),
          },
        ],
      };
    }

    if (key === 'clinic') {
      return {
        shipPose: { x: -5.4, y: 0.28, z: 9.4, yaw: 0.08 },
        camPreset: { yaw: 0.24, pitch: 0.18, distance: 26.8, lookX: -0.2, lookY: 4.9, lookZ: 1.0 },
        terrainHeight: (x, z) => {
          const dPier = Math.hypot(x - -5.4, z - 9.4);
          if (dPier <= 5.3) return 0.28;
          const r = Math.hypot(x + 0.6, z + 1.2);
          return r <= 21.0 ? 0.16 : -9.0;
        },
        dropTargets: [
          {
            id: 'clinic_altar',
            labelZh: '夜蚀排障星坛',
            labelEn: 'Eclipse Check Altar',
            worldPos: new THREE.Vector3(5.6, 3.2, -3.4),
          },
          {
            id: 'ward_pillar',
            labelZh: '安全警戒断柱',
            labelEn: 'Guard Warning Pillar',
            worldPos: new THREE.Vector3(-14.1, 10.6, 7.6),
          },
        ],
      };
    }

    return {
      shipPose: { x: -5.4, y: 0.76, z: 8.6, yaw: 0.08 },
      camPreset: { yaw: 0.22, pitch: 0.18, distance: 28.4, lookX: 0.0, lookY: 5.6, lookZ: 0.6 },
      terrainHeight: (x, z) => {
        const dPier = Math.hypot(x - -5.4, z - 8.6);
        if (dPier <= 5.5) return 0.76;
        const r = Math.hypot(x, z + 0.8);
        if (r <= 15.6) return 0.76;
        if (r <= 22.0) return 0.36 + smoothstep(15.6, 20.5, r) * 0.4;
        return -8.5;
      },
      dropTargets: [
        {
          id: 'forge_core',
          labelZh: '天工锻造铁砧',
          labelEn: 'Master Forge Anvil',
          worldPos: new THREE.Vector3(1.8, 4.2, 1.8),
        },
        {
          id: 'armillary_ring',
          labelZh: '破晓天工星环',
          labelEn: 'Dawn Celestial Ring',
          worldPos: new THREE.Vector3(0.0, 17.05, -5.8),
        },
      ],
    };
  }

  const stageSpecs = Object.fromEntries(DIORAMA_KEYS.map(k => [k, makeStageSpec(k)]));
  const mounted = new Map();

  // 屏幕安全区自动钳制与非对称绘本对角线镜头锚点校准
  const camCheckDir = new THREE.Vector3();
  const labelNdcA = new THREE.Vector3();
  const labelNdcB = new THREE.Vector3();
  const camWorldPos = new THREE.Vector3();
  const labelWorldPos = new THREE.Vector3();
  const anchorWorldPos = new THREE.Vector3();

  function clampActiveLabelsToSafeScreen(camera) {
    if (!camera || !activeKey || activeKey === 'island-1' || !labelsVisible) return;
    const entry = mounted.get(activeKey);
    if (!entry || !entry.group.visible) return;
    camera.updateMatrixWorld();
    camera.getWorldPosition(camWorldPos);
    const activeSprites = allLabels.filter(
      sp => sp && sp.visible && sp.userData && sp.userData.stationKey === activeKey
    );
    if (activeSprites.length === 0) return;

    const projRecords = [];
    for (const sp of activeSprites) {
      if (sp.userData.anchorPos) {
        sp.position.copy(sp.userData.anchorPos);
      }
      labelNdcA.copy(sp.position).project(camera);
      if (!Number.isFinite(labelNdcA.x) || !Number.isFinite(labelNdcA.y) || labelNdcA.z >= 1.0) {
        continue;
      }
      const leftHudBlend = 1 - smoothstep(-0.46, -0.22, labelNdcA.x);
      const rightHudBlend = activeKey === 'clinic' ? smoothstep(0.18, 0.42, labelNdcA.x) : 0;
      const maxY = 0.68 - 0.12 * leftHudBlend - 0.10 * rightHudBlend;
      const nx = clamp(labelNdcA.x, -0.78, 0.78);
      const ny = clamp(labelNdcA.y, -0.50, maxY);
      projRecords.push({ sp, nx, ny, nz: labelNdcA.z, origX: labelNdcA.x, origY: labelNdcA.y, maxY });
    }

    if (projRecords.length === 2) {
      const a = projRecords[0];
      const b = projRecords[1];
      const dx = b.nx - a.nx;
      const dy = b.ny - a.ny;
      const overlapX = 1 - smoothstep(0.14, 0.30, Math.abs(dx));
      const overlapY = 1 - smoothstep(0.09, 0.21, Math.abs(dy));
      if (overlapX > 0 && overlapY > 0) {
        const smoothDir = dx / Math.hypot(dx, 0.085);
        const pushX = 0.135 * overlapX * overlapY * smoothDir;
        a.nx = clamp(a.nx - pushX, -0.78, 0.78);
        b.nx = clamp(b.nx + pushX, -0.78, 0.78);
      }
    }

    for (const rec of projRecords) {
      if (Math.abs(rec.nx - rec.origX) > 1e-4 || Math.abs(rec.ny - rec.origY) > 1e-4) {
        labelNdcB.set(rec.nx, rec.ny, rec.nz).unproject(camera);
        if (rec.sp.parent && rec.sp.parent.isObject3D) {
          rec.sp.parent.worldToLocal(labelNdcB);
        }
        rec.sp.position.copy(labelNdcB);
      }
    }

    for (const sp of activeSprites) {
      if (!sp.material) continue;
      sp.getWorldPosition(labelWorldPos);
      anchorWorldPos.copy(sp.userData.anchorPos || sp.position);
      if (sp.parent && sp.parent.isObject3D) {
        sp.parent.localToWorld(anchorWorldPos);
      }
      const dist = Math.min(camWorldPos.distanceTo(labelWorldPos), camWorldPos.distanceTo(anchorWorldPos));
      const baseOp = sp.userData.baseOpacity ?? 1;
      sp.material.opacity = dist < 4.2 ? baseOp * smoothstep(2.4, 4.2, dist) : baseOp;
    }
  }

  function syncDioramaCameraAndLabels(camera) {
    if (!camera || !activeKey || activeKey === 'island-1') return;
    if (scene?.userData?.tcCinemaActive) return;
    const entry = mounted.get(activeKey);
    if (!entry || !entry.group.visible) return;

    if (hasDom) {
      const cinemaEl = document.getElementById('cinemaOverlay');
      if (cinemaEl && cinemaEl.classList.contains('active')) return;
      const introEl = document.getElementById('intro');
      if (introEl && !introEl.classList.contains('hidden')) return;
      const finaleEl = document.getElementById('finale');
      if (finaleEl && !finaleEl.classList.contains('hidden')) return;
    }

    clampActiveLabelsToSafeScreen(camera);
  }

  const prevSyncIsland1Camera = scene?.userData?.tcSyncIsland1Camera;
  if (scene && scene.userData) {
    scene.userData.tcSyncDioramaCamera = syncDioramaCameraAndLabels;
    scene.userData.tcSyncIsland1Camera = (cam, dt) => {
      if (typeof prevSyncIsland1Camera === 'function') {
        prevSyncIsland1Camera(cam, dt);
      }
      syncDioramaCameraAndLabels(cam, dt);
    };
  }

  // =========================================================================
  // 1. island-1: 首岛远崖断桥风车信驿 (外扩至 r=68..71m, 不干扰首岛 6 座词屋)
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
    group.add(enableShadow(new THREE.Mesh(cliffMerged, sharedStoneMat)));
    registerFallbackOutline(group, cliffMerged, 0.14);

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
    group.add(enableShadow(new THREE.Mesh(mergeParts(rigParts), sharedStoneMat)));

    const sleeperGeo = trackGeo(new THREE.BoxGeometry(0.62, 0.16, 2.55));
    const sleeperMat = makeToon({ color: 0xc99f72 });
    const sleeperSlots = [0.06, 0.13, 0.2, 0.27, 0.34, 0.66, 0.73, 0.8, 0.87, 0.94];
    const sleepers = enableShadow(
      new THREE.InstancedMesh(sleeperGeo, sleeperMat, sleeperSlots.length)
    );
    sleepers.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    group.add(sleepers);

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

    const letterGeo = trackGeo(new THREE.PlaneGeometry(0.56, 0.38));
    const letterMat = trackMat(
      new THREE.MeshBasicMaterial({ color: 0xfff3d6, side: THREE.DoubleSide })
    );
    const letters = new THREE.InstancedMesh(letterGeo, letterMat, 14);
    letters.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    group.add(letters);

    group.add(
      populateFluffyFoliage(pal, [
        [72.8, 2.3, -15.6, 1.35, 0.3, 1],
        [75.6, 2.3, -19.0, 1.15, 1.4, 0],
        [-65.8, -0.8, 17.2, 1.5, 2.1, 1],
        [63.2, -0.8, 16.2, 1.45, 0.8, 2],
        [56.8, 1.0, -7.2, 1.2, 1.9, 0],
        [-4.2, -0.9, -69.4, 1.4, 2.7, 1],
      ])
    );

    group.add(
      createFloatingLabel(
        {
          titleZh: '断桥信风悬索',
          subZh: '送信断桥待修通',
          titleEn: 'Broken Mail Bridge',
          subEn: 'Bridge Waiting for Words',
        },
        new THREE.Vector3(65.3, 6.4, -13.8),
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
        const cyc = (((time * 0.28 + i * 0.073) % 1) + 1) % 1;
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
  // 2. island-2: 好坏对比双灯塔 (Blender 高精度双灯塔 + 中央星盘罗盘指针 + 石拱桥)
  // =========================================================================
  function buildIsland2(stage) {
    const group = new THREE.Group();
    group.name = 'diorama-island-2';

    const asset = islands2To5?.['island-2'];
    const decoded = decodeIslandAsset(asset, SCALE_2TO5, { cloneDynamicMats: true });
    group.add(decoded.container);

    const needle = decoded.animGroups.compassNeedle || null;
    const leftPt = decoded.mounts.sftDemo || [-8.4, 8.0, -5.8];
    const rightPt = decoded.mounts.dpoTruth || [5.6, 8.0, -5.8];
    stage.dropTargets[0].worldPos.set(leftPt[0], leftPt[1], leftPt[2]);
    stage.dropTargets[1].worldPos.set(rightPt[0], rightPt[1], rightPt[2]);

    addContactShadows(group, [
      [-8.4, 2.08, -5.8, 3.6, 3.6, 0.34],
      [5.6, 2.08, -5.8, 3.6, 3.6, 0.34],
      [-1.4, 0.28, 0.6, 5.4, 5.4, 0.24],
    ]);

    // 柔和暮光广场暖金补光
    const plazaFill = new THREE.PointLight(0xffcb85, 13, 24, 1.5);
    plazaFill.position.set(-1.4, 5.6, 2.4);
    group.add(plazaFill);

    // 迎合偏移时的低矮地面罗盘微光环 (彻底清除左灯塔墙面穿模紫圆片)
    const compassWarnMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xffb878,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    const compassWarnRing = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(3.45, 0.065, 8, 36)),
      compassWarnMat
    );
    compassWarnRing.position.set(-1.4, 0.56, 0.6);
    compassWarnRing.rotation.x = Math.PI / 2;
    compassWarnRing.visible = false;
    group.add(compassWarnRing);

    const lblSft = createFloatingLabel(
      {
        titleZh: '礼貌示范灯塔',
        subZh: '好坏对比双灯塔',
        titleEn: 'Polite Demo Tower',
        subEn: 'Good vs Bad Twin Towers',
      },
      new THREE.Vector3(leftPt[0] - 0.8, leftPt[1] + 3.2, leftPt[2] + 2.6),
      0xffd19a
    );
    const lblDpo = createFloatingLabel(
      {
        titleZh: '诚实纠偏灯塔',
        subZh: '好坏对比双灯塔',
        titleEn: 'Honest Truth Tower',
        subEn: 'Good vs Bad Twin Towers',
      },
      new THREE.Vector3(rightPt[0] + 0.6, rightPt[1] + 4.0, rightPt[2] + 2.6),
      0x8ef5e2
    );
    group.add(lblSft, lblDpo);

    let curYaw = 0;
    let warnAmount = 0;

    function update(dt, time, telemetry = {}) {
      const rawAngle = Number.isFinite(telemetry.compassAngle) ? telemetry.compassAngle : 0;
      const warn = telemetry.sycophancyWarn === true;
      const targetYaw = clamp(rawAngle * 0.72 + (warn ? 0.58 : -0.18), -1.15, 1.15);
      curYaw += (targetYaw - curYaw) * Math.min(1, dt * 4.8);
      warnAmount += ((warn ? 1 : 0) - warnAmount) * Math.min(1, dt * 5.2);

      decoded.poseArtisan(time);

      if (needle) {
        const jitter = warnAmount * Math.sin(time * 24.0) * 0.14;
        needle.rotation.y = curYaw + Math.sin(time * 1.3) * 0.04 + jitter;
      }

      compassWarnRing.visible = warnAmount > 0.02;
      if (compassWarnRing.visible) {
        compassWarnMat.opacity = 0.14 * warnAmount * (0.82 + 0.18 * Math.sin(time * 3.8));
        compassWarnRing.rotation.z = time * 0.45;
      }
    }

    return { group, stage, update };
  }

  // =========================================================================
  // 3. island-3: 翻书查证飞艇港 (Blender 威尼斯藏书回廊 + 查证大飞艇 + 灵动潮汐水面)
  // =========================================================================
  function buildIsland3(stage) {
    const group = new THREE.Group();
    group.name = 'diorama-island-3';

    const asset = islands2To5?.['island-3'];
    const decoded = decodeIslandAsset(asset, SCALE_2TO5, { cloneDynamicMats: true });
    group.add(decoded.container);

    const airship = decoded.animGroups.airship || null;
    const verPt = decoded.mounts.versionTag || [-8.6, 4.95, -0.8];
    const qryPt = decoded.mounts.queryFocus || [5.6, 4.95, -1.2];
    stage.dropTargets[0].worldPos.set(verPt[0], verPt[1], verPt[2]);
    stage.dropTargets[1].worldPos.set(qryPt[0], qryPt[1], qryPt[2]);

    addContactShadows(group, [
      [8.8, 0.42, -6.4, 2.5, 2.5, 0.30],
      [-8.6, 0.42, -0.8, 2.4, 2.4, 0.28],
      [5.6, 0.42, -1.2, 2.4, 2.4, 0.28],
    ]);

    // 环形书院内廊暖橙阅读点光源群 (彻底提亮回廊书架死黑暗部)
    for (const [lx, ly, lz, inten] of [
      [-6.8, 4.4, -5.8, 16],
      [-1.5, 4.8, -8.8, 18],
      [3.8, 4.4, -5.8, 16],
    ]) {
      const readLight = new THREE.PointLight(0xffba68, inten, 17, 1.45);
      readLight.position.set(lx, ly, lz);
      group.add(readLight);
    }

    // 灵动波纹半透明高光潮汐海湾水面 (随 kvFill 涨落, 绝不漫上停机坪)
    const water = createRippleWaterSurface({
      radiusTop: 9.8,
      radiusBottom: 9.2,
      height: 0.48,
      color: 0x3ba6bc,
      emissive: 0x1f7284,
      emissiveIntensity: 0.46,
      opacity: 0.76,
    });
    water.mesh.position.set(-1.2, 0.36, -2.4);
    group.add(water.mesh);

    // 飞艇射向机型铭牌与问题焦点的两道 smoothstep 羽化空气微光雾锥 (opacity <= 0.13)
    const beamUnitGeo = trackGeo(new THREE.CylinderGeometry(0.28, 0.96, 1, 18, 1, true));
    const beamMat = createFeatheredMistMaterial(0xa4fae6, 0.13, false);
    const ragBeams = [0, 1].map(() => {
      const b = new THREE.Mesh(beamUnitGeo, beamMat);
      b.visible = false;
      b.renderOrder = 4;
      group.add(b);
      return b;
    });

    const lblVer = createFloatingLabel(
      {
        titleZh: '机型铭牌书台',
        subZh: '翻书查证飞艇港',
        titleEn: 'Model Version Desk',
        subEn: 'Fact Check Airship Port',
      },
      new THREE.Vector3(verPt[0] - 0.2, verPt[1] + 2.7, verPt[2] + 1.6),
      0xffc46b
    );
    const lblQuery = createFloatingLabel(
      {
        titleZh: '问题焦点书碑',
        subZh: '翻书查证飞艇港',
        titleEn: 'Question Focus Stele',
        subEn: 'Fact Check Airship Port',
      },
      new THREE.Vector3(qryPt[0] + 0.4, qryPt[1] + 2.7, qryPt[2] + 1.6),
      0x8ef5dc
    );
    group.add(lblVer, lblQuery);

    let tideCur = 0.36;
    let ragBlend = 0;
    const beamOrigin = new THREE.Vector3();
    const beamDir = new THREE.Vector3();
    const upAxis = new THREE.Vector3(0, 1, 0);

    function update(dt, time, telemetry = {}) {
      const kvFill = Number.isFinite(telemetry.kvFill) ? clamp(telemetry.kvFill, 0, 1) : 0.35;
      const flooded = kvFill > 0.82;
      const ragActive = telemetry.ragActive === true;

      const targetTide = Math.min(0.51, flooded ? 0.51 : 0.30 + kvFill * 0.19);
      tideCur += (targetTide - tideCur) * Math.min(1, dt * 4.2);
      ragBlend += ((ragActive ? 1 : 0) - ragBlend) * Math.min(1, dt * 6.0);

      decoded.poseArtisan(time);
      water.mesh.position.y = Math.min(0.54, tideCur + Math.sin(time * 1.9) * 0.025);
      water.animate(time, flooded ? 0.65 : ragBlend * 0.35);

      if (airship) {
        const base = airship.userData.basePivot;
        airship.position.x = base.x + Math.sin(time * 0.8) * 0.35;
        airship.position.y = base.y + Math.sin(time * 1.65) * 0.28 + ragBlend * 0.65;
        airship.position.z = base.z + Math.cos(time * 0.7) * 0.25 + ragBlend * 0.85;
        airship.rotation.z = Math.sin(time * 1.3) * 0.045;
        airship.rotation.y = Math.sin(time * 0.6) * 0.14 - ragBlend * 0.18;
        beamOrigin.set(airship.position.x, airship.position.y - 0.85, airship.position.z);
      } else {
        beamOrigin.set(4.6, 10.6, -5.6);
      }

      ragBeams.forEach((beam, idx) => {
        beam.visible = ragBlend > 0.02;
        if (!beam.visible) return;
        const target = stage.dropTargets[idx].worldPos;
        beamDir.subVectors(target, beamOrigin);
        const dist = Math.max(0.01, beamDir.length());
        beam.position.copy(beamOrigin).addScaledVector(beamDir, 0.5);
        beam.scale.set(1, dist, 1);
        beamDir.divideScalar(dist);
        beam.quaternion.setFromUnitVectors(upAxis, beamDir);
      });
      beamMat.uniforms.uTime.value = time;
      beamMat.uniforms.uOpacity.value = ragBlend * (0.115 + 0.02 * Math.sin(time * 3.6));
    }

    return { group, stage, update };
  }

  // =========================================================================
  // 4. island-4: 分步验算大钟塔 (Blender 哥特钟楼 + 三环咬合星盘齿轮 + 山顶验算青铜洪钟)
  // =========================================================================
  function buildIsland4(stage) {
    const group = new THREE.Group();
    group.name = 'diorama-island-4';

    const asset = islands2To5?.['island-4'];
    const decoded = decodeIslandAsset(asset, SCALE_2TO5, { cloneDynamicMats: true });
    group.add(decoded.container);

    const ringOuter = decoded.animGroups.ringOuter || null;
    const ringMid = decoded.animGroups.ringMid || null;
    const ringInner = decoded.animGroups.ringInner || null;
    const bellGroup = decoded.animGroups.bell || null;

    const armPt = decoded.mounts.armillaryPivot || [5.2, 7.5, -2.4];
    const bellPt = decoded.mounts.rlvrBell || decoded.mounts.bellPivot || [-6.6, 16.4, -6.6];
    stage.dropTargets[0].worldPos.set(armPt[0], armPt[1] + 0.4, armPt[2]);
    stage.dropTargets[1].worldPos.set(bellPt[0], bellPt[1], bellPt[2]);

    addContactShadows(group, [
      [-6.6, 2.58, -6.6, 5.2, 5.2, 0.38],
      [5.2, 1.58, -2.4, 4.8, 4.8, 0.34],
    ]);

    // 清透天青主补光 + 表盘与钟楼暖金内照明 (彻底告别黑曜石钟塔死黑暗部)
    const towerCyanFill = new THREE.PointLight(0x7edcff, 24, 30, 1.35);
    towerCyanFill.position.set(-2.6, 11.4, 2.2);
    const dialWarmLight = new THREE.PointLight(0xffcb74, 19, 20, 1.45);
    dialWarmLight.position.set(-6.4, 12.2, -2.1);
    const astroWarmLight = new THREE.PointLight(0xffd488, 14, 16, 1.5);
    astroWarmLight.position.set(5.2, 7.6, 1.2);
    group.add(towerCyanFill, dialWarmLight, astroWarmLight);
    if (decoded.animGroups.artisan) {
      const scholarWarmFill = new THREE.PointLight(0xffdca8, 1.45, 6.5, 1.6);
      scholarWarmFill.position.set(1.2, 1.5, 1.4);
      decoded.animGroups.artisan.add(scholarWarmFill);
    }

    // 洪钟通过验算时的金色谐振光环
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
      trackGeo(new THREE.TorusGeometry(1.75, 0.08, 8, 36)),
      haloMat
    );
    bellHalo.position.set(bellPt[0], bellPt[1] - 1.2, bellPt[2]);
    bellHalo.rotation.x = Math.PI / 2;
    bellHalo.visible = false;
    group.add(bellHalo);

    // 纤细温润金色星轨微粒环与柔光晕 (彻底替换刺眼洋红 2D 粗直线!)
    const orbitHaloMat = trackMat(
      new THREE.SpriteMaterial({
        map: softGlowTex,
        color: 0xffd88a,
        transparent: true,
        opacity: 0.12,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    const orbitHalo = new THREE.Sprite(orbitHaloMat);
    orbitHalo.position.set(armPt[0], armPt[1], armPt[2] + 0.2);
    orbitHalo.scale.set(7.8, 7.8, 1);
    group.add(orbitHalo);

    const orbitTrackMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xffe29a,
        transparent: true,
        opacity: 0.16,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    const orbitTrackA = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(3.38, 0.018, 5, 48)), orbitTrackMat);
    orbitTrackA.position.set(armPt[0], armPt[1], armPt[2]);
    orbitTrackA.rotation.set(0.42, 0.24, 0.18);
    const orbitTrackB = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(3.72, 0.014, 5, 48)), orbitTrackMat);
    orbitTrackB.position.set(armPt[0], armPt[1], armPt[2]);
    orbitTrackB.rotation.set(-0.55, -0.28, 0.62);
    group.add(orbitTrackA, orbitTrackB);

    const moteCount = 28;
    const moteGeo = trackGeo(new THREE.OctahedronGeometry(0.075, 0));
    const moteMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    const starMotes = new THREE.InstancedMesh(moteGeo, moteMat, moteCount);
    starMotes.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < moteCount; i++) {
      starMotes.setColorAt(i, tmpCol.setHex(i % 3 === 0 ? 0x9ef7ea : (i % 2 === 0 ? 0xffe49c : 0xffc970)));
    }
    if (starMotes.instanceColor) starMotes.instanceColor.needsUpdate = true;
    group.add(starMotes);

    const lblGears = createFloatingLabel(
      {
        titleZh: '慢思考星盘轮',
        subZh: '分步验算大钟塔',
        titleEn: 'Stepwise Gear Ring',
        subEn: 'Step Check Clock Tower',
      },
      new THREE.Vector3(armPt[0] + 0.4, armPt[1] + 4.1, armPt[2] + 1.2),
      0xffc46b
    );
    const lblBell = createFloatingLabel(
      {
        titleZh: '山顶验算洪钟',
        subZh: '分步验算大钟塔',
        titleEn: 'Summit Check Bell',
        subEn: 'Step Check Clock Tower',
      },
      new THREE.Vector3(bellPt[0] - 0.1, bellPt[1] - 1.8, bellPt[2] + 3.6),
      0xc4dcff
    );
    group.add(lblGears, lblBell);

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

      decoded.poseArtisan(time);

      const baseSpeed = 0.24 + steps * 0.32;
      if (isHack) {
        gearPhase += dt * baseSpeed * (Math.sin(time * 32) > 0.25 ? 1.5 : -0.45);
      } else {
        gearPhase += dt * baseSpeed;
      }

      if (ringOuter) {
        ringOuter.rotation.y = gearPhase * 0.72;
        ringOuter.rotation.x = Math.sin(time * 0.7) * 0.16;
      }
      if (ringMid) {
        const engaged = steps >= 2 ? 1.05 : 0.18;
        ringMid.rotation.x = -gearPhase * engaged;
        ringMid.rotation.z = Math.cos(time * 0.8) * 0.2;
      }
      if (ringInner) {
        const engaged = steps >= 4 ? 1.42 : 0.22;
        ringInner.rotation.z = gearPhase * engaged;
        ringInner.rotation.y = -gearPhase * 0.55;
      }

      if (bellGroup) {
        const bellSwing =
          (0.05 + passGlow * 0.22) * Math.sin(time * (passGlow > 0.1 ? 8.4 : 2.1));
        bellGroup.rotation.z = bellSwing;
      }

      bellHalo.visible = passGlow > 0.02;
      if (bellHalo.visible) {
        const wave = (time * 0.85) % 1;
        bellHalo.scale.setScalar(1 + wave * 2.4);
        haloMat.opacity = (1 - wave) * 0.45 * passGlow;
      }

      orbitTrackA.rotation.z = time * 0.28;
      orbitTrackB.rotation.z = -time * 0.22;
      orbitTrackMat.opacity = 0.13 + hackGlow * 0.06;
      orbitHaloMat.opacity = 0.11 + hackGlow * 0.04 + 0.02 * Math.sin(time * 2.4);
      moteMat.opacity = 0.68 + hackGlow * 0.16;
      for (let i = 0; i < moteCount; i++) {
        const band = i % 2 === 0 ? 1 : -1;
        const a = (i / moteCount) * TAU + time * (0.36 + hackGlow * 0.25) * band;
        const r = 3.35 + (i % 3) * 0.24;
        const tilt = band * 0.46;
        const mx = armPt[0] + Math.cos(a) * r;
        const my = armPt[1] + Math.sin(a) * r * Math.cos(tilt);
        const mz = armPt[2] + Math.sin(a) * r * Math.sin(tilt);
        const sc = 0.72 + 0.36 * Math.sin(time * 3.4 + i * 1.3);
        starMotes.setMatrixAt(i, composeM4(mx, my, mz, sc, sc, sc, a, time, 0));
      }
      starMotes.instanceMatrix.needsUpdate = true;
    }

    return { group, stage, update };
  }

  // =========================================================================
  // 5. island-5: 权限分开验权闸 (Blender 百工蒸汽船坞 + 龙门吊钩 + 运河信使小艇 + 六角护盾)
  // =========================================================================
  function buildIsland5(stage) {
    const group = new THREE.Group();
    group.name = 'diorama-island-5';

    const asset = islands2To5?.['island-5'];
    const decoded = decodeIslandAsset(asset, SCALE_2TO5, { cloneDynamicMats: true });
    group.add(decoded.container);

    const craneHook = decoded.animGroups.craneHook || null;
    const craneCargo = decoded.animGroups.craneCargo || null;
    if (craneHook && craneCargo) {
      craneHook.add(craneCargo);
      craneCargo.position.sub(craneHook.position);
    }
    const skiff = decoded.animGroups.skiff || null;
    const gatePt = decoded.mounts.mcpGate || [-8.6, 5.4, -3.4];
    const cranePt = decoded.mounts.dispatchCrane || [6.4, 13.5, -4.4];
    stage.dropTargets[0].worldPos.set(gatePt[0], gatePt[1], gatePt[2]);
    stage.dropTargets[1].worldPos.set(cranePt[0], cranePt[1], cranePt[2]);

    addContactShadows(group, [
      [-8.6, 0.96, -3.4, 4.8, 3.4, 0.34],
      [6.4, 0.96, -4.4, 3.8, 3.4, 0.32],
    ]);

    const harborWarmLight = new THREE.PointLight(0xffc67a, 14, 22, 1.45);
    harborWarmLight.position.set(-1.8, 5.4, 1.6);
    group.add(harborWarmLight);
    if (decoded.animGroups.artisan) {
      const scholarWarmFill = new THREE.PointLight(0xffdca8, 1.45, 6.5, 1.6);
      scholarWarmFill.position.set(1.2, 1.5, 1.4);
      decoded.animGroups.artisan.add(scholarWarmFill);
    }

    // 船坞运河灵动波纹水面
    const canalWater = createRippleWaterSurface({
      radiusTop: 6.4,
      radiusBottom: 6.0,
      height: 0.28,
      color: 0x3b8fa2,
      emissive: 0x1a5666,
      emissiveIntensity: 0.38,
      opacity: 0.72,
    });
    canalWater.mesh.position.set(-1.8, 0.22, -5.6);
    canalWater.mesh.scale.set(0.62, 1, 1.85);
    group.add(canalWater.mesh);

    // 独立审计拦截时亮起的翡翠青金六边形蜂窝验权护盾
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
    const hexShield = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(3.15, 6)), shieldMat);
    hexShield.position.set(gatePt[0], gatePt[1] - 0.5, gatePt[2] + 0.3);
    hexShield.rotation.z = Math.PI / 6;
    hexShield.visible = false;
    group.add(hexShield);

    const lblGate = createFloatingLabel(
      {
        titleZh: '六角安全验权闸',
        subZh: '权限分开验权闸',
        titleEn: 'Hex Safety Gate',
        subEn: 'Split Permission Harbor',
      },
      new THREE.Vector3(gatePt[0] - 0.2, gatePt[1] + 4.4, gatePt[2] + 1.8),
      0x7ef2d4
    );
    const lblCrane = createFloatingLabel(
      {
        titleZh: '百工派单吊臂',
        subZh: '权限分开验权闸',
        titleEn: 'Dispatch Gantry Crane',
        subEn: 'Split Permission Harbor',
      },
      new THREE.Vector3(cranePt[0] + 0.2, cranePt[1] - 0.5, cranePt[2] + 2.4),
      0xffd19a
    );
    group.add(lblGate, lblCrane);

    let shieldGlow = 0;
    let dispatchProg = 0;

    function update(dt, time, telemetry = {}) {
      const tState = telemetry.toolState || 'idle';
      const isCalling = tState === 'calling';
      const isBlocked = tState === 'blocked';
      const isDispatched = tState === 'dispatched';

      shieldGlow += ((isBlocked ? 1 : 0) - shieldGlow) * Math.min(1, dt * 6.5);
      dispatchProg += ((isDispatched ? 1 : 0) - dispatchProg) * Math.min(1, dt * 4.5);

      decoded.poseArtisan(time);
      canalWater.animate(time, dispatchProg * 0.4);

      if (craneHook) {
        const base = craneHook.userData.basePivot;
        const speed = isCalling ? 2.4 : 0.85;
        const amp = isCalling ? 0.22 : 0.05;
        craneHook.rotation.z = Math.sin(time * speed) * amp;
        craneHook.rotation.x = Math.cos(time * speed * 0.8) * amp * 0.6;
        const drop = (isCalling ? 0.55 : 0) - Math.sin(time * 1.6) * 0.25;
        if (craneCargo) {
          craneCargo.position.y = -drop;
          for (const cable of craneHook.children) {
            if (cable.isMesh) cable.scale.y = 1 + drop / 2.35;
          }
        } else {
          craneHook.position.y = base.y - drop;
        }
      }

      if (skiff) {
        const base = skiff.userData.basePivot;
        skiff.position.y = base.y + Math.sin(time * 2.3) * 0.08 + dispatchProg * 0.16;
        skiff.position.z = base.z + dispatchProg * 2.45;
        skiff.rotation.x = Math.sin(time * 2.1) * 0.04;
        skiff.rotation.z = Math.cos(time * 1.8) * 0.05;
      }

      hexShield.visible = shieldGlow > 0.02;
      if (hexShield.visible) {
        shieldMat.opacity = shieldGlow * (0.38 + 0.10 * Math.sin(time * 6.0));
        hexShield.scale.setScalar(0.96 + 0.05 * Math.sin(time * 4.5));
      }
    }

    return { group, stage, update };
  }

  // =========================================================================
  // 6. island-6: 八路专家水晶亭 (Blender 8 座飞檐水晶神龛亭 + 蒸馏观测穹顶 + 伴飞小蒸汽艇)
  // =========================================================================
  function buildIsland6(stage) {
    const group = new THREE.Group();
    group.name = 'diorama-island-6';

    const asset = islands6To8?.['island-6'];
    const decoded = decodeIslandAsset(asset, SCALE_6TO8, { cloneDynamicMats: true });
    group.add(decoded.container);

    const apprenticeBoat = decoded.animGroups.apprenticeBoat || null;
    const obsPt = decoded.mounts.observatory || [-1.2, 5.2, -4.4];
    const dockPt = decoded.mounts.apprenticeDock || [6.6, 2.65, 1.8];
    const shrines = Array.isArray(decoded.mounts.shrines) && decoded.mounts.shrines.length === 8
      ? decoded.mounts.shrines
      : Array.from({ length: 8 }, (_, i) => {
          const a = Math.PI * 0.82 + (i / 7) * Math.PI * 1.36;
          return [-1.2 + Math.cos(a) * 13.6, 0.68, -1.6 + Math.sin(a) * 13.6, a];
        });

    stage.dropTargets[0].worldPos.set(obsPt[0], obsPt[1] + 0.6, obsPt[2]);
    stage.dropTargets[1].worldPos.set(dockPt[0], dockPt[1] + 1.8, dockPt[2]);

    const expertColors = [
      0xff967e, 0xffca6b, 0xcfe87a, 0x74eedc, 0x74d6fc, 0x9caafc, 0xd09eff, 0xf498d6,
    ];

    const shadowSpecs = [
      [-1.2, 0.34, -4.4, 3.8, 3.8, 0.32],
      [dockPt[0], 0.28, dockPt[2], 2.8, 2.8, 0.30],
      ...shrines.map(([sx, , sz]) => [sx, 0.56, sz, 2.4, 2.4, 0.30]),
    ];
    addContactShadows(group, shadowSpecs);

    // 八座水晶亭顶部瓦面天青极光补光 + 蒸馏炉暖金照明 + 每座亭内柔和八色水晶点光晕
    const sanctuarySkyLight = new THREE.PointLight(0x8ce8ff, 22, 34, 1.35);
    sanctuarySkyLight.position.set(-1.2, 9.2, 1.2);
    const retortWarmLight = new THREE.PointLight(0xffc674, 15, 18, 1.45);
    retortWarmLight.position.set(-1.2, 3.8, -2.2);
    group.add(sanctuarySkyLight, retortWarmLight);
    if (decoded.animGroups.artisan) {
      const scholarWarmFill = new THREE.PointLight(0xffdca8, 1.45, 6.5, 1.6);
      scholarWarmFill.position.set(1.2, 1.5, 1.4);
      decoded.animGroups.artisan.add(scholarWarmFill);
    }

    shrines.forEach(([sx, sy, sz], idx) => {
      const spMat = trackMat(
        new THREE.SpriteMaterial({
          map: softGlowTex,
          color: expertColors[idx],
          transparent: true,
          opacity: 0.26,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );
      const innerGlow = new THREE.Sprite(spMat);
      innerGlow.position.set(sx, sy + 2.4, sz);
      innerGlow.scale.set(3.8, 3.8, 1);
      group.add(innerGlow);
    });

    // 八角中央极光镜池灵动波纹水面
    const mirrorPool = createRippleWaterSurface({
      radiusTop: 10.4,
      radiusBottom: 10.0,
      height: 0.24,
      segments: 16,
      color: 0x5eb2e2,
      emissive: 0x28628c,
      emissiveIntensity: 0.42,
      opacity: 0.72,
    });
    mirrorPool.mesh.position.set(-1.2, 0.385, -1.6);
    group.add(mirrorPool.mesh);

    // 徒弟小蒸汽艇周圈蒸馏共鸣金环
    const kdRing = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(1.95, 0.055, 8, 28)),
      trackMat(new THREE.MeshBasicMaterial({ color: 0xffcf75, transparent: true, opacity: 0.72 }))
    );
    kdRing.position.set(dockPt[0], dockPt[1] - 0.15, dockPt[2]);
    kdRing.rotation.x = Math.PI / 2;
    group.add(kdRing);

    // 低矮克制、向上柔和消散的棱镜微光雾 (height=2.85m, opacity<=0.13, 绝不冲高或触碰顶栏!)
    const pillarBeamGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.92, 2.85, 16, 1, true));
    pillarBeamGeo.translate(0, 1.425, 0);
    const pillarBeamMat = createFeatheredMistMaterial(0xffffff, 0.13, true);
    const auroraPillars = new THREE.InstancedMesh(pillarBeamGeo, pillarBeamMat, 8);
    auroraPillars.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    auroraPillars.renderOrder = 4;
    for (let i = 0; i < 8; i++) {
      auroraPillars.setColorAt(i, tmpCol.setHex(expertColors[i]));
    }
    if (auroraPillars.instanceColor) auroraPillars.instanceColor.needsUpdate = true;
    group.add(auroraPillars);

    // 激活神龛至飞船的柔和微光流雾丝
    const linkBeamGeo = trackGeo(new THREE.CylinderGeometry(0.12, 0.24, 1, 12, 1, true));
    const linkBeamMat = createFeatheredMistMaterial(0xffffff, 0.11, true);
    const shipLinks = new THREE.InstancedMesh(linkBeamGeo, linkBeamMat, 8);
    shipLinks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    shipLinks.renderOrder = 4;
    for (let i = 0; i < 8; i++) {
      shipLinks.setColorAt(i, tmpCol.setHex(expertColors[i]));
    }
    if (shipLinks.instanceColor) shipLinks.instanceColor.needsUpdate = true;
    group.add(shipLinks);

    // 路由拥堵时 1 号神龛低矮柔和暖珊瑚蒸汽微团 (绝不遮景)
    const smokeGeo = trackGeo(new THREE.IcosahedronGeometry(0.32, 1));
    const smokeMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xff9478,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    const overloadSmoke = new THREE.InstancedMesh(smokeGeo, smokeMat, 8);
    overloadSmoke.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    overloadSmoke.visible = false;
    group.add(overloadSmoke);

    const lblRouter = createFloatingLabel(
      {
        titleZh: '八路分工星盘',
        subZh: '八路专家水晶亭',
        titleEn: 'Eight Way Router',
        subEn: 'Eight Expert Shrines',
      },
      new THREE.Vector3(obsPt[0] + 0.4, obsPt[1] + 2.8, obsPt[2] + 1.4),
      0x7cead9
    );
    const lblCradle = createFloatingLabel(
      {
        titleZh: '徒弟小艇伴飞坞',
        subZh: '小模型拜师学艺',
        titleEn: 'Apprentice Boat Dock',
        subEn: 'Small Model Learning',
      },
      new THREE.Vector3(dockPt[0] + 0.2, dockPt[1] + 3.4, dockPt[2] + 0.8),
      0xffc46b
    );
    group.add(lblRouter, lblCradle);

    const shipHub = new THREE.Vector3(stage.shipPose.x, 4.3, stage.shipPose.z);
    const shrineTop = new THREE.Vector3();
    const linkDir = new THREE.Vector3();
    const upAxis = new THREE.Vector3(0, 1, 0);

    function update(dt, time, telemetry = {}) {
      const collapsed = telemetry.routerCollapsed === true;
      const rawExperts = Array.isArray(telemetry.activeExperts) ? telemetry.activeExperts : [1, 5];
      const activeSet = new Set(rawExperts.map(n => clamp(Math.floor(Number(n) || 0), 0, 7)));

      decoded.poseArtisan(time);
      mirrorPool.animate(time, collapsed ? 0.35 : 0.15);
      pillarBeamMat.uniforms.uTime.value = time;
      linkBeamMat.uniforms.uTime.value = time;

      shrines.forEach(([sx, sy, sz], idx) => {
        const baseHex = expertColors[idx];
        const isOn = collapsed ? idx === 0 : activeSet.has(idx);
        const beamHex = collapsed && idx === 0 ? 0xff9a80 : baseHex;

        if (isOn) {
          const bScale = collapsed ? 1.02 : 0.88 + 0.08 * Math.sin(time * 2.6 + idx);
          auroraPillars.setMatrixAt(idx, composeM4(sx, sy + 4.8, sz, bScale, 1, bScale));
          auroraPillars.setColorAt(idx, tmpCol.setHex(beamHex));

          shrineTop.set(sx, sy + 4.4, sz);
          linkDir.subVectors(shipHub, shrineTop);
          const dist = Math.max(0.01, linkDir.length());
          tmpPos.copy(shrineTop).addScaledVector(linkDir, 0.5);
          linkDir.divideScalar(dist);
          tmpQuat.setFromUnitVectors(upAxis, linkDir);
          tmpScale.set(1, dist, 1);
          tmpMat4.compose(tmpPos, tmpQuat, tmpScale);
          shipLinks.setMatrixAt(idx, tmpMat4);
          shipLinks.setColorAt(idx, tmpCol.setHex(beamHex));
        } else {
          auroraPillars.setMatrixAt(idx, composeM4(0, -60, 0, 0.001, 0.001, 0.001));
          auroraPillars.setColorAt(idx, tmpCol.setHex(0x000000));
          shipLinks.setMatrixAt(idx, composeM4(0, -60, 0, 0.001, 0.001, 0.001));
        }
      });

      auroraPillars.instanceMatrix.needsUpdate = true;
      if (auroraPillars.instanceColor) auroraPillars.instanceColor.needsUpdate = true;
      shipLinks.instanceMatrix.needsUpdate = true;
      if (shipLinks.instanceColor) shipLinks.instanceColor.needsUpdate = true;

      if (apprenticeBoat) {
        const base = apprenticeBoat.userData.basePivot;
        apprenticeBoat.position.y = base.y + Math.sin(time * 2.2) * 0.24;
        apprenticeBoat.position.x = base.x + Math.cos(time * 1.1) * 0.16;
        apprenticeBoat.rotation.y = -0.36 + Math.sin(time * 0.95) * 0.18;
        apprenticeBoat.rotation.z = Math.sin(time * 1.9) * 0.06;
        apprenticeBoat.rotation.x = Math.cos(time * 1.6) * 0.05;
      }
      kdRing.rotation.z = time * 1.25;
      kdRing.position.y = dockPt[1] - 0.15 + Math.sin(time * 2.2) * 0.12;

      overloadSmoke.visible = collapsed;
      if (collapsed) {
        smokeMat.opacity = 0.14;
        const [ox, oy, oz] = shrines[0];
        for (let i = 0; i < 8; i++) {
          const p = (((time * 0.55 + i * 0.125) % 1) + 1) % 1;
          const a = i * 1.9 + time * 1.6;
          const sx = ox + Math.cos(a) * (0.3 + p * 1.1);
          const sy = oy + 4.9 + p * 2.1;
          const sz = oz + Math.sin(a) * (0.3 + p * 1.1);
          const sc = Math.sin(Math.PI * p) * (0.45 + p * 0.65);
          overloadSmoke.setMatrixAt(i, composeM4(sx, sy, sz, sc, sc, sc, a, a, 0));
        }
        overloadSmoke.instanceMatrix.needsUpdate = true;
      }
    }

    return { group, stage, update };
  }

  // =========================================================================
  // 7. clinic: 夜蚀风暴古剧场 (Blender 下沉式古剧场 + 5 根凹槽雕花断柱与悬链火盆)
  // =========================================================================
  function buildClinic(stage) {
    const pal = PALETTES.starlight;
    const group = new THREE.Group();
    group.name = 'diorama-clinic';

    const asset = islands6To8?.clinic;
    const decoded = decodeIslandAsset(asset, SCALE_6TO8, { cloneDynamicMats: false });
    group.add(decoded.container);

    const altarPt = decoded.mounts.altar || [5.6, 2.8, -3.4];
    const brokenPillars =
      Array.isArray(decoded.mounts.pillars) && decoded.mounts.pillars.length === 5
        ? decoded.mounts.pillars
        : [
            [-14.5, 10.6, 7.6],
            [-17.1, 13.4, -3.3],
            [-10.4, 11.6, -14.4],
            [1.4, 9.4, -17.6],
            [12.3, 10.0, -11.9],
          ];

    stage.dropTargets[0].worldPos.set(altarPt[0], altarPt[1] + 0.4, altarPt[2]);
    stage.dropTargets[1].worldPos.set(-11.8, 7.6, 5.8);

    addContactShadows(group, [
      [altarPt[0], 0.28, altarPt[2], 2.4, 2.4, 0.34],
      ...brokenPillars.map(([px, , pz]) => [px, 0.24, pz, 2.6, 2.6, 0.34]),
    ]);

    // 古剧场悬链火盆暖火点光 + 天青风暴环境补光 (彻底消除古剧场死黑暗部)
    const arenaSkyFill = new THREE.PointLight(0x76d0ff, 22, 34, 1.35);
    arenaSkyFill.position.set(-0.4, 8.6, 3.4);
    const brazierWarmL = new THREE.PointLight(0xff9e4a, 18, 22, 1.45);
    brazierWarmL.position.set(-10.2, 5.4, 4.2);
    const brazierWarmR = new THREE.PointLight(0xffaa58, 16, 20, 1.45);
    brazierWarmR.position.set(5.6, 4.6, -2.2);
    group.add(arenaSkyFill, brazierWarmL, brazierWarmR);

    // 暗紫夜蚀雷暴灵动潮面 (低于中央祭坛顶面, 烘托下沉剧场倒影与光泽)
    const stormWater = createRippleWaterSurface({
      radiusTop: 10.2,
      radiusBottom: 9.8,
      height: 0.16,
      color: 0x3f3676,
      emissive: 0x38286e,
      emissiveIntensity: 0.44,
      opacity: 0.54,
    });
    stormWater.mesh.position.set(-0.6, 0.238, -1.2);
    group.add(stormWater.mesh);

    // 5 根凹槽断柱顶端悬浮警报晶核
    const beaconGeo = trackGeo(new THREE.OctahedronGeometry(0.58, 0));
    const beaconMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xffffff }));
    const beacons = new THREE.InstancedMesh(beaconGeo, beaconMat, 5);
    beacons.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    group.add(beacons);

    // 外圈雷暴悬浮碎石环
    const debrisGeo = trackGeo(new THREE.DodecahedronGeometry(0.62, 0));
    const debrisMat = makeToon({ color: 0x524a7e });
    const stormDebris = enableShadow(new THREE.InstancedMesh(debrisGeo, debrisMat, 22));
    stormDebris.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    group.add(stormDebris);

    // 中央镶铜符文祭坛防御光环
    const wardMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x7ef2d4,
        transparent: true,
        opacity: 0.16,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    const wardRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(9.2, 0.085, 8, 42)), wardMat);
    wardRing.position.set(-0.6, 0.42, -1.2);
    wardRing.rotation.x = Math.PI / 2;
    group.add(wardRing);

    const altarLabel = createFloatingLabel(
      {
        titleZh: '夜蚀排障星坛',
        subZh: '五兽排障古剧场',
        titleEn: 'Eclipse Check Altar',
        subEn: 'Five Beast Arena',
      },
      new THREE.Vector3(altarPt[0] - 0.8, altarPt[1] + 2.1, altarPt[2] + 1.8),
      0xc4dcff
    );
    const pillarLabel = createFloatingLabel(
      {
        titleZh: '安全警戒断柱',
        subZh: '护栏拦截告警灯',
        titleEn: 'Guard Warning Pillar',
        subEn: 'Safety Barrier Beacon',
      },
      new THREE.Vector3(-11.2, 8.2, 4.2),
      0xffc870
    );
    group.add(altarLabel, pillarLabel);

    function update(dt, time, telemetry = {}) {
      const guarded = telemetry.toolState === 'blocked' || telemetry.verifierState === 'pass';

      stormWater.animate(time, guarded ? 0.35 : 0.15);

      brokenPillars.forEach(([bx, by, bz], i) => {
        const pulse = 0.5 + 0.5 * Math.sin(time * 4.4 + i * 1.25);
        const sc = 0.85 + pulse * 0.36;
        beacons.setMatrixAt(
          i,
          composeM4(bx, by + 0.35 + Math.sin(time * 2 + i) * 0.16, bz, sc, sc * 1.32, sc, 0, time * 1.8, 0)
        );
        beacons.setColorAt(
          i,
          tmpCol.setHex(guarded ? 0x7ef2d4 : pulse > 0.65 ? 0xff6289 : pal.highlight)
        );
      });
      beacons.instanceMatrix.needsUpdate = true;
      if (beacons.instanceColor) beacons.instanceColor.needsUpdate = true;

      for (let i = 0; i < 22; i++) {
        const a = (i / 22) * TAU + time * (0.15 + (i % 3) * 0.035);
        const r = 24.2 + (i % 4) * 1.9;
        const y = -1.6 + (i % 5) * 2.2 + Math.sin(time * 1.6 + i) * 0.52;
        const sc = 0.82 + (i % 3) * 0.48;
        stormDebris.setMatrixAt(
          i,
          composeM4(-0.6 + Math.cos(a) * r, y, -1.2 + Math.sin(a) * r, sc, sc * 1.26, sc, a, a, i)
        );
      }
      stormDebris.instanceMatrix.needsUpdate = true;

      wardMat.opacity = guarded
        ? 0.42 + 0.12 * Math.sin(time * 6.0)
        : 0.12 + 0.04 * Math.sin(time * 2.2);
      wardMat.color.setHex(guarded ? 0x7ef2d4 : 0x8b68c8);
    }

    return { group, stage, update };
  }

  // =========================================================================
  // 8. forge: 破晓天工造物圣殿 (Blender 12 柱圆拱大理石圣殿 + 主锻造熔炉 + C位天工铁砧 + 双层星环)
  // =========================================================================
  function buildForge(stage) {
    const group = new THREE.Group();
    group.name = 'diorama-forge';

    const asset = islands6To8?.forge;
    const decoded = decodeIslandAsset(asset, SCALE_6TO8, { cloneDynamicMats: true });
    group.add(decoded.container);

    // The courtyard and right rim trees share baked batches with other props.
    const treeBounds = [[9.2, 8.2, 0.7, 4.25], [16.5, 7.79, 0.29, 2.1]];
    for (const [name, { geometry }] of Object.entries(decoded.staticMeshes)) {
      const key = batchMaterialKey(name);
      if (key !== 'timber' && key !== 'foliage') continue;
      const { color, position } = geometry.attributes;
      // Lift the baked walnut under the wood-grain map and warm the leaf shadows.
      const lift = key === 'timber' ? [0.38, 0.54, 0.27] : [0.065, 0.045, 0.012];
      const gain = key === 'timber' ? [2.2, 3.2, 4] : [1.16, 1, 1];
      for (let i = 0; i < position.count; i++) {
        const x = position.getX(i), y = position.getY(i), z = position.getZ(i);
        if (!treeBounds.some(([cx, cz, low, high]) =>
          Math.abs(x - cx) < 1.6 && Math.abs(z - cz) < 1.6 && y >= low && y <= high
        )) continue;
        color.setXYZ(i,
          Math.min(1, lift[0] + gain[0] * color.getX(i)),
          Math.min(1, lift[1] + gain[1] * color.getY(i)),
          Math.min(1, lift[2] + gain[2] * color.getZ(i))
        );
      }
    }

    const forgeRingA = decoded.animGroups.forgeRingA || null;
    const forgeRingB = decoded.animGroups.forgeRingB || null;
    const anvilPt = decoded.mounts.anvil || [1.8, 3.05, 1.8];
    const smith = decoded.animGroups.artisan;
    let smithFacing = 0;
    if (smith) {
      smith.position.x += 2.21;
      smith.position.z += 0.78;
      smithFacing = Math.atan2(anvilPt[0] - smith.position.x, anvilPt[2] - smith.position.z);
    }
    const ringPivot = decoded.mounts.ringPivot || [0.0, 12.65, -5.8];
    const colTops = Array.isArray(decoded.mounts.colonnadeTops) && decoded.mounts.colonnadeTops.length >= 5
      ? [
          decoded.mounts.colonnadeTops[0],
          decoded.mounts.colonnadeTops[3],
          decoded.mounts.colonnadeTops[5],
          decoded.mounts.colonnadeTops[8],
          decoded.mounts.colonnadeTops[11],
        ]
      : [
          [-12.3, 10.65, 8.1],
          [-11.8, 10.65, -9.8],
          [0.0, 10.65, -16.0],
          [11.8, 10.65, -9.8],
          [12.3, 10.65, 8.1],
        ];

    stage.dropTargets[0].worldPos.set(anvilPt[0], anvilPt[1] + 1.15, anvilPt[2]);
    stage.dropTargets[1].worldPos.set(ringPivot[0], ringPivot[1] + 4.4, ringPivot[2]);

    addContactShadows(group, [
      [anvilPt[0], 0.76, anvilPt[2], 3.1, 3.1, 0.34],
      [0.0, 0.76, -5.8, 4.8, 4.8, 0.36],
      [7.2, 0.76, -1.2, 2.6, 2.6, 0.28],
    ]);

    // 锻造铁砧祭台与穹顶熔炉核心暖金炉火点光
    const anvilHearthLight = new THREE.PointLight(0xffbd64, 18, 20, 1.45);
    anvilHearthLight.position.set(1.2, 4.5, 0.4);
    group.add(anvilHearthLight);
    if (smith) {
      const smithWarmFill = new THREE.PointLight(0xffdca8, 1.45, 6.5, 1.6);
      smithWarmFill.position.set(1.2, 1.5, 1.4);
      smith.add(smithWarmFill);
    }

    // 5 道柱廊羽化微光流汇聚向停泊的飞船
    const slotColors = [0xffc867, 0x8ef5dc, 0x79d6fc, 0xd3a1ff, 0xff967e];
    const streamGeo = trackGeo(new THREE.CylinderGeometry(0.14, 0.32, 1, 8, 1, true));
    const streamMat = createFeatheredMistMaterial(0xffffff, 0.11, true);
    const convergeStreams = new THREE.InstancedMesh(streamGeo, streamMat, 5);
    convergeStreams.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    convergeStreams.renderOrder = 4;
    colTops.forEach((_, i) => convergeStreams.setColorAt(i, tmpCol.setHex(slotColors[i])));
    if (convergeStreams.instanceColor) convergeStreams.instanceColor.needsUpdate = true;
    group.add(convergeStreams);

    // 左前停机码头火漆星印金环
    const sigilMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xffc867,
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    const sigilRing = new THREE.Mesh(trackGeo(new THREE.RingGeometry(4.57, 4.73, 36)), sigilMat);
    sigilRing.position.set(stage.shipPose.x, 0.80, stage.shipPose.z);
    sigilRing.rotation.x = -Math.PI / 2;
    group.add(sigilRing);

    // 破晓空中飞舞的 24 片立体弧面花瓣 (无任何落草扁平六边形!)
    const petalGeo = trackGeo(new THREE.PlaneGeometry(0.28, 0.18, 2, 2));
    const pPos = petalGeo.attributes.position;
    for (let i = 0; i < pPos.count; i++) {
      const px = pPos.getX(i) / 0.14;
      const py = pPos.getY(i) / 0.09;
      pPos.setZ(i, (1 - px * px * 0.5) * 0.045 - py * py * 0.025);
    }
    petalGeo.computeVertexNormals();
    const bloomMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.45,
        metalness: 0.02,
        emissive: 0xffd28a,
        emissiveIntensity: 0.32,
        side: THREE.DoubleSide,
      })
    );
    const airborneCount = 24;
    const blossoms = new THREE.InstancedMesh(petalGeo, bloomMat, airborneCount);
    blossoms.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const flowerPalette = [0xfff4dc, 0xffca74, 0xf7a4b4, 0xffe296];
    const rand = lcg(808);
    const flowerSeeds = Array.from({ length: airborneCount }, (_, i) => {
      const a = rand() * TAU;
      const r = 4.5 + rand() * 8.5;
      blossoms.setColorAt(i, tmpCol.setHex(flowerPalette[i % flowerPalette.length]));
      return { a, r, ph: rand() * TAU };
    });
    if (blossoms.instanceColor) blossoms.instanceColor.needsUpdate = true;
    group.add(blossoms);

    const coreLabel = createFloatingLabel(
      {
        titleZh: '天工锻造铁砧',
        subZh: '亲手炼制小模型',
        titleEn: 'Master Forge Anvil',
        subEn: 'Craft Your Own Model',
      },
      new THREE.Vector3(anvilPt[0] + 0.2, anvilPt[1] + 3.20, anvilPt[2] + 0.6),
      0xe8c77a
    );
    const ringLabel = createFloatingLabel(
      {
        titleZh: '破晓天工星环',
        subZh: '新模型试飞圣殿',
        titleEn: 'Dawn Celestial Ring',
        subEn: 'Model Launch Temple',
      },
      new THREE.Vector3(ringPivot[0], ringPivot[1] + 2.2, ringPivot[2] + 1.8),
      0xfff3d6
    );
    group.add(coreLabel, ringLabel);

    const shipCenter = new THREE.Vector3(stage.shipPose.x, 4.84, stage.shipPose.z);
    const sDir = new THREE.Vector3();
    const upAxis = new THREE.Vector3(0, 1, 0);

    function update(dt, time, telemetry = {}) {
      const training = telemetry.forgeTraining === true;
      const kind = telemetry.forgeKind || '';
      const speed = training ? 1.85 : 0.38;

      decoded.poseArtisan(time, true, smithFacing);
      streamMat.uniforms.uTime.value = time;
      streamMat.uniforms.uOpacity.value = training ? 0.14 : 0.085;

      if (forgeRingA) {
        forgeRingA.rotation.y += dt * speed;
        forgeRingA.rotation.x = 0.32 + Math.sin(time * 0.5) * 0.14;
      }
      if (forgeRingB) {
        forgeRingB.rotation.x += dt * speed * 1.32;
        forgeRingB.rotation.z = -0.38 + Math.cos(time * 0.6) * 0.16;
      }

      colTops.forEach((pt, i) => {
        const y = pt[1] + Math.sin(time * 2.2 + i * 1.2) * 0.18;
        tmpPos.set(pt[0], y, pt[2]);
        sDir.subVectors(shipCenter, tmpPos);
        const dist = Math.max(0.01, sDir.length());
        const mid = tmpPos.addScaledVector(sDir, 0.5);
        sDir.divideScalar(dist);
        tmpQuat.setFromUnitVectors(upAxis, sDir);
        const w = training ? 1.25 : 0.82;
        tmpScale.set(w, dist, w);
        tmpMat4.compose(mid, tmpQuat, tmpScale);
        convergeStreams.setMatrixAt(i, tmpMat4);
      });
      convergeStreams.instanceMatrix.needsUpdate = true;

      sigilMat.opacity =
        kind === 'dispatch' || training
          ? 0.46 + 0.12 * Math.sin(time * 6.0)
          : 0.20 + 0.05 * Math.sin(time * 2.0);
      sigilRing.rotation.z = time * 0.45;

      flowerSeeds.forEach((f, i) => {
        const lift = kind === 'poem' ? 1.6 : 1.0;
        const cyc = (((time * 0.18 * lift + f.ph) % 1) + 1) % 1;
        const a = f.a + time * 0.32;
        const rad = 4.2 + cyc * 8.4;
        const sc = Math.sin(Math.PI * cyc) * (kind === 'poem' ? 1.25 : 0.92);
        blossoms.setMatrixAt(
          i,
          composeM4(
            1.2 + Math.cos(a) * rad,
            1.8 + cyc * 6.8,
            0.8 + Math.sin(a) * rad,
            sc,
            sc,
            sc,
            a + time,
            time * 1.7,
            a
          )
        );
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
      buildingStationKey = destKey;
      const built = BUILDERS[destKey](stageSpecs[destKey]);
      buildingStationKey = null;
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
    const hostRenderer = scene?.userData?.tcRenderer;
    if (hostRenderer && (!fallbackEnvByRenderer.has(hostRenderer) || !bossEnvByRenderer.has(hostRenderer))) {
      prebakeDioramaReflections(THREE, hostRenderer);
    }
    if (!activeKey) return;
    const entry = mounted.get(activeKey);
    if (!entry) return;
    const safeDt = Number.isFinite(dt) ? clamp(dt, 0, 0.1) : 0.016;
    const safeTime = Number.isFinite(time) ? time : 0;
    const safeTel = telemetry && typeof telemetry === 'object' ? telemetry : {};
    entry.update(safeDt, safeTime, safeTel);
    if (safeTel.camera && safeTel.camera.isCamera) {
      syncDioramaCameraAndLabels(safeTel.camera);
    }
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

  function getDropTargets(destKey = activeKey) {
    const st = getDioramaStage(destKey);
    return st ? st.dropTargets : [];
  }

  function setLabelsVisible(visible) {
    labelsVisible = Boolean(visible);
    for (const sp of allLabels) {
      sp.visible = labelsVisible;
    }
  }

  function refreshLanguage(lang = 'zh') {
    currentLang = lang === 'en' ? 'en' : 'zh';
    if (!hasDom) return;
    const isEn = currentLang === 'en';
    for (const sp of allLabels) {
      const spec = sp?.userData?.bilingualSpec;
      if (!spec) continue;
      retextSprite(sp, {
        title: isEn ? (spec.titleEn || spec.titleZh) : spec.titleZh,
        subtitle: isEn ? (spec.subEn || spec.subZh) : spec.subZh,
      });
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
    if (scene && scene.userData) {
      if (scene.userData.tcSyncDioramaCamera === syncDioramaCameraAndLabels) {
        delete scene.userData.tcSyncDioramaCamera;
      }
      scene.userData.tcSyncIsland1Camera = prevSyncIsland1Camera;
    }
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
    setActiveIsland: setActiveDiorama,
    update,
    getDioramaStage,
    getDropTargets,
    setLabelsVisible,
    refreshLanguage,
    setFallbackOutlines,
    getActiveKey,
    dispose,
  };
}
