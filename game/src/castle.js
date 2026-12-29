// 蒸汽活字与星象观测工坊巨舰：铆接叠甲锅炉腹 + 三层半木构藏书阁 + 四联风琴排烟管 + 立体火灵咕嘟 + 重工六足 + 教学舱室
import * as THREE from '../vendor/three/three.module.js';
import { TOKEN_BY_ID } from './data.js';
import {
  batchTrim, makeTextSprite, makeGlowSprite, glowTexture, retextSprite, makeContactShadow,
  toonMaterial, makeStuccoTex, makeWoodTex, makeCopperTex,
} from './helpers.js';
import { createFx } from './fx.js';
import { castleMeshes, castleMounts } from './assets/castle-glb.js';
import { POSITION_SCALE as GUDU_POS_SCALE, guduMeshes } from './assets/gudu-flame-glb.js';
import { POSITION_SCALE as CHARACTER_POS_SCALE, characterMeshes } from './assets/characters-organs-glb.js';

export const CASTLE_SCALE = 0.66;
export const FLOOR_BASE_Y = 8.10;
export const FLOOR_H = 0.24;
const FLOOR_VIS_H = 0.22;
const { clamp, lerp, smoothstep } = THREE.MathUtils;
const CABINS = ['transformer', 'compass', 'ragAirship', 'rlvrCoil', 'mcpArms', 'moeTower'];

let hullParts;
let guduGeos;
const characterGeos = new Map();
let machineryMat;
let woodMaterials;
const fallbackEnvByRenderer = new WeakMap();
let fallbackEquirect;

function getFallbackEquirect() {
  if (fallbackEquirect) return fallbackEquirect;
  const w = 64, h = 32;
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    const v = 1 - (y + 0.5) / h; // 1 = zenith, 0 = nadir
    for (let x = 0; x < w; x++) {
      const u = (x + 0.5) / w;
      const az = u * Math.PI * 2;
      const sun = Math.max(0, Math.cos(az - 1.1) * Math.sin(v * Math.PI));
      let r, g, b;
      if (v > 0.52) {
        const t = (v - 0.52) / 0.48;
        r = lerp(248, 122, t) + sun * 38;
        g = lerp(218, 168, t) + sun * 28;
        b = lerp(182, 232, t) + sun * 12;
      } else if (v > 0.44) {
        const t = (v - 0.44) / 0.08;
        r = lerp(162, 252, t);
        g = lerp(152, 216, t);
        b = lerp(122, 172, t);
      } else {
        const t = v / 0.44;
        r = lerp(68, 148, t);
        g = lerp(74, 158, t);
        b = lerp(58, 112, t);
      }
      const idx = (y * w + x) * 4;
      data[idx] = clamp(Math.round(r), 0, 255);
      data[idx + 1] = clamp(Math.round(g), 0, 255);
      data[idx + 2] = clamp(Math.round(b), 0, 255);
      data[idx + 3] = 255;
    }
  }
  fallbackEquirect = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  fallbackEquirect.mapping = THREE.EquirectangularReflectionMapping;
  fallbackEquirect.colorSpace = THREE.SRGBColorSpace;
  fallbackEquirect.magFilter = THREE.LinearFilter;
  fallbackEquirect.minFilter = THREE.LinearFilter;
  fallbackEquirect.needsUpdate = true;
  return fallbackEquirect;
}

export function prebakeCastlePMREM(renderer) {
  if (!renderer || typeof THREE.PMREMGenerator !== 'function') return null;
  let envTex = fallbackEnvByRenderer.get(renderer);
  if (!envTex) {
    const prevTarget = renderer.getRenderTarget?.() ?? null;
    const prevTone = renderer.toneMapping;
    try {
      renderer.toneMapping = THREE.NoToneMapping;
      const pmrem = new THREE.PMREMGenerator(renderer);
      pmrem.compileEquirectangularShader();
      envTex = pmrem.fromEquirectangular(getFallbackEquirect()).texture;
      pmrem.dispose();
      fallbackEnvByRenderer.set(renderer, envTex);
    } catch {
      envTex = getFallbackEquirect();
      fallbackEnvByRenderer.set(renderer, envTex);
    } finally {
      renderer.toneMapping = prevTone;
      renderer.setRenderTarget?.(prevTarget);
    }
  }
  return envTex;
}

function getFallbackPMREM(renderer) {
  if (renderer && fallbackEnvByRenderer.has(renderer)) {
    return fallbackEnvByRenderer.get(renderer);
  }
  return getFallbackEquirect();
}

function bindMetallicIBL(mesh, material) {
  mesh.onBeforeRender = (renderer, scene) => {
    if (scene && scene.environment) {
      if (material.envMap !== null) {
        material.envMap = null;
        material.needsUpdate = true;
      }
    } else {
      const fallback = getFallbackPMREM(renderer);
      if (fallback && material.envMap !== fallback) {
        material.envMap = fallback;
        material.needsUpdate = true;
      }
    }
  };
  return mesh;
}

function std(color, opts = {}) {
  return new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.84, metalness: 0.04 }, opts));
}

function baseMaterials() {
  if (woodMaterials) return woodMaterials;
  const wood = makeWoodTex(0x8e593a, 0x543520);
  const copperMap = makeCopperTex(0xe4a852);
  woodMaterials = {
    plasterGrain: makeStuccoTex(0xfff0d0, 0xc79f7b),
    matWood: std(0xffffff, { map: wood, roughness: 0.80, metalness: 0.05 }),
    matWoodDark: std(0xb59578, { map: wood, roughness: 0.82, metalness: 0.05 }),
    matIron: std(0x554f5d, { roughness: 0.45, metalness: 0.70, envMapIntensity: 1.18 }),
    matCopper: std(0xc9764a, { roughness: 0.34, metalness: 0.78, envMapIntensity: 1.28 }),
    matBrass: std(0xebb460, { map: copperMap, roughness: 0.27, metalness: 0.85, envMapIntensity: 1.38 }),
  };
  return woodMaterials;
}

const HULL_MATERIAL_SPECS = {
  brass: { color: 0xffffff, vertexColors: true, metalness: 0.84, roughness: 0.28, envMapIntensity: 1.38, metallic: true },
  copper: { color: 0xffffff, vertexColors: true, metalness: 0.76, roughness: 0.35, envMapIntensity: 1.28, metallic: true },
  iron: { color: 0xffffff, vertexColors: true, metalness: 0.68, roughness: 0.46, envMapIntensity: 1.16, metallic: true },
  timberStucco: { color: 0xffffff, vertexColors: true, metalness: 0.04, roughness: 0.81, metallic: false },
  roofTile: { color: 0xffffff, vertexColors: true, metalness: 0.08, roughness: 0.68, metallic: false },
  glass: {
    color: 0xffffff, vertexColors: true, metalness: 0.14, roughness: 0.15,
    transparent: true, opacity: 0.45, depthWrite: false,
    emissive: 0x4ea889, emissiveIntensity: 0.18, metallic: true,
  },
  ember: {
    color: 0xffffff, vertexColors: true, metalness: 0.06, roughness: 0.64,
    emissive: 0xc83a10, emissiveIntensity: 0.36, metallic: false,
  },
};

function getHullParts() {
  if (hullParts) return hullParts;
  hullParts = Object.fromEntries(Object.entries(castleMeshes).map(([name, packed]) => {
    const geometry = decodePackedMeshPair(packed);
    if (name === 'iron') {
      // The starboard boiler plate overlaps the firebox. Clear the recessed aperture
      // once for all passes, including normals and shadows, without editing the ship asset.
      const [x, y, z] = castleMounts.face;
      const pos = geometry.attributes.position;
      const inFirebox = i => {
        const dx = pos.getX(i) - x, dy = pos.getY(i) - y + 0.11;
        return dx > 0 && dy > -0.035 && dx * dx + dy * dy < 0.88 ** 2 && pos.getZ(i) > z - 0.22;
      };
      const indices = geometry.index.array;
      let end = 0;
      for (let i = 0; i < indices.length; i += 3) {
        if (inFirebox(indices[i]) || inFirebox(indices[i + 1]) || inFirebox(indices[i + 2])) continue;
        indices[end++] = indices[i];
        indices[end++] = indices[i + 1];
        indices[end++] = indices[i + 2];
      }
      geometry.setIndex(new THREE.BufferAttribute(indices.subarray(0, end), 1));
    }
    const spec = HULL_MATERIAL_SPECS[name] || { color: 0xffffff, vertexColors: true, metalness: 0.08, roughness: 0.76 };
    const { metallic, ...matOpts } = spec;
    const material = std(spec.color, matOpts);
    return [name, { geometry, material, metallic: Boolean(metallic) }];
  }));
  return hullParts;
}

function decodePackedMeshPair([packed, triangles], posScale = 2048) {
  const decode = (str) => Uint8Array.from(str.split('.').map(chunk => atob(chunk)).join(''), char => char.charCodeAt(0));
  const bytes = decode(packed);
  const view = new DataView(bytes.buffer);
  const positions = new Float32Array(bytes.length / 4);
  const normals = new Int8Array(positions.length);
  const colors = new Uint8Array(positions.length);
  for (let offset = 0, i = 0; offset < bytes.length; offset += 12, i += 3) {
    for (let axis = 0; axis < 3; axis++) {
      positions[i + axis] = view.getInt16(offset + axis * 2, true) / posScale;
      normals[i + axis] = view.getInt8(offset + 6 + axis);
      colors[i + axis] = view.getUint8(offset + 9 + axis);
    }
  }
  const triangleBytes = decode(triangles);
  const indexView = new DataView(triangleBytes.buffer);
  const indices = new Uint16Array(triangleBytes.length / 2);
  for (let i = 0; i < indices.length; i++) indices[i] = indexView.getUint16(i * 2, true);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3, true));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3, true));
  geometry.setIndex(new THREE.BufferAttribute(indices, 1));
  geometry.computeBoundingSphere();
  return geometry;
}

function getGuduGeometries() {
  if (guduGeos) return guduGeos;
  const scale = GUDU_POS_SCALE || 2048;
  guduGeos = Object.fromEntries(
    Object.entries(guduMeshes).filter(([name]) => !name.endsWith('Compact'))
      .map(([name, pair]) => [name, packedGeometry(name, pair, scale)])
  );
  return guduGeos;
}

function packedGeometry(key, pair, scale) {
  const geometry = decodePackedMeshPair(pair, scale);
  geometry.name = key;
  if (key.startsWith('navigatorScarf')) {
    const pos = geometry.attributes.position;
    const weights = Float32Array.from({ length: pos.count }, (_, i) => clamp(-pos.getZ(i) / 0.61, 0, 1));
    geometry.setAttribute('windWeight', new THREE.BufferAttribute(weights, 1));
    geometry.boundingSphere.radius += 0.15;
  }
  return geometry;
}

function characterGeometry(key) {
  if (!characterGeos.has(key)) characterGeos.set(key, packedGeometry(key, characterMeshes[key], CHARACTER_POS_SCALE));
  return characterGeos.get(key);
}

function configureCastleDetail(control, castle, torso, organs) {
  const entries = [];
  castle.traverse(mesh => {
    const full = mesh.geometry;
    const key = full?.name + 'Compact';
    if (!mesh.isMesh || (!Object.hasOwn(characterMeshes, key) && !Object.hasOwn(guduMeshes, key))) return;
    const compact = Object.hasOwn(characterMeshes, key) ? characterGeometry(key) :
      guduGeos[key] ??= packedGeometry(key, guduMeshes[key], GUDU_POS_SCALE);
    let owner = mesh.parent;
    while (owner !== castle && owner !== torso && !CABINS.includes(owner.name) && owner.name !== 'gudu-hearth' && owner.name !== 'starnavigator') {
      owner = owner.parent;
    }
    if (!full.boundingSphere) full.computeBoundingSphere();
    const baseCenter = full.boundingSphere ? full.boundingSphere.center.clone() : new THREE.Vector3();
    const baseRadius = full.boundingSphere ? full.boundingSphere.radius : 0.85;
    entries.push({ mesh, full, compact, owner, baseCenter, baseRadius, instCenter: null, instRadius: 0 });
  });

  // Three updates each LOD during scene projection, before it queues meshes or renders shadows.
  // Compare projected diameter as a fraction of viewport height, including FOV and camera zoom.
  const center = new THREE.Vector3();
  control.update = camera => {
    const focus = organs.focusedGroup;
    const fov = Math.abs(camera.projectionMatrix.elements[5]);
    for (const entry of entries) {
      const { mesh, full, compact, owner, baseCenter, baseRadius } = entry;
      const navigator = owner.name === 'starnavigator';
      if (navigator && owner.userData?.externalRigMounted) continue;
      const spirit = owner.name === 'gudu-hearth' && !full.name.startsWith('hearth');
      const isFull = mesh.geometry === full;
      if (navigator || spirit) {
        center.set(0, navigator ? 0.79 : 0.28, 0).applyMatrix4(owner.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
        const dist = center.length();
        const depth = camera.isPerspectiveCamera ? Math.max(camera.near, -center.z) : 1;
        const coverage = (navigator ? 0.79 : 0.58) * owner.matrixWorld.getMaxScaleOnAxis() * fov / depth;
        const focused = navigator ? focus?.name === 'compass' : focus === torso;
        const nearFull = navigator
          ? dist <= (isFull ? 44.5 : 41.5)
          : dist <= (isFull ? 23.5 : 21.0);
        mesh.geometry = focused || nearFull || coverage >= (isFull ? 0.10 : 0.13) ? full : compact;
        continue;
      }
      let localCenter = baseCenter;
      let localRadius = baseRadius;
      if (mesh.isInstancedMesh) {
        if (!entry.instCenter && mesh.boundingSphere) {
          entry.instCenter = mesh.boundingSphere.center.clone();
          entry.instRadius = mesh.boundingSphere.radius;
        }
        if (entry.instCenter) {
          localCenter = entry.instCenter;
          localRadius = entry.instRadius;
        }
      }
      center.copy(localCenter).applyMatrix4(mesh.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
      const scale = mesh.matrixWorld.getMaxScaleOnAxis();
      const radius = (mesh.isInstancedMesh ? 0.76 : localRadius) * scale;
      // Instanced feet share one draw per moving joint. Bias toward the nearest side of the rig.
      const nearSide = mesh.isInstancedMesh ? Math.max(0, localRadius * scale - radius) : 0;
      const depth = camera.isPerspectiveCamera ? Math.max(camera.near, -center.z - nearSide) : 1;
      const coverage = center.z - localRadius * scale < 0 ? radius * fov / depth : 0;
      const focused = focus && (focus === torso ? owner.name === 'gudu-hearth' : owner === focus);
      const geometry = focused || coverage >= (isFull ? 0.145 : 0.175) ? full : compact;
      if (mesh.geometry === geometry) continue;
      mesh.geometry = geometry;
      if (mesh.isInstancedMesh) mesh.computeBoundingSphere();
    }
  };
}

function machineryMaterial() {
  return machineryMat ??= std(0xffffff, { vertexColors: true, roughness: 0.52, metalness: 0.47, envMapIntensity: 1.16 });
}

function bakedPart(parent, key, material = machineryMaterial()) {
  const mesh = new THREE.Mesh(characterGeometry(key), material);
  mesh.name = key;
  mesh.castShadow = !material.transparent && material.isMeshStandardMaterial;
  mesh.receiveShadow = !material.transparent && !material.userData?.tcStorybook;
  mesh.layers.enable(1);
  if (material.isMeshStandardMaterial && material.metalness > 0.2) bindMetallicIBL(mesh, material);
  parent.add(mesh);
  return mesh;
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
function cone(r, h, seg, mat, x = 0, y = 0, z = 0, anchorBase = false) {
  const g = new THREE.ConeGeometry(r, h, seg);
  if (anchorBase) g.translate(0, h / 2, 0);
  const m = new THREE.Mesh(g, mat);
  m.position.set(x, y, z);
  return m;
}
function sphere(r, mat, x = 0, y = 0, z = 0, ws = 16, hs = 12) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, ws, hs), mat);
  m.position.set(x, y, z);
  return m;
}
function beveledRingGeo(outerR, innerR, depth = 0.06, segments = 28) {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, outerR, 0, Math.PI * 2, false);
  const hole = new THREE.Path();
  hole.absarc(0, 0, innerR, 0, Math.PI * 2, true);
  shape.holes.push(hole);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth, bevelEnabled: true, bevelThickness: Math.min(0.018, depth * 0.35),
    bevelSize: Math.min(0.018, (outerR - innerR) * 0.25), bevelSegments: 1, curveSegments: segments,
  });
  geo.center();
  return geo;
}
function buildBellows() {
  const group = new THREE.Group();
  group.name = 'breathing-bellows';
  group.position.fromArray(castleMounts.bellows);
  bakedPart(group, 'bellows');
  return group;
}

export function makeStorybookCharacterMaterial(options = {}, wind = 0) {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, ...options });
  mat.userData.tcStorybook = true;
  if (wind) {
    mat.userData.tcSkipGeometry = true;
    mat.userData.tcAtmosphere = true;
    mat.userData.windTime = { value: 0 };
    mat.userData.windAmplitude = { value: wind };
  }
  mat.customProgramCacheKey = () => wind ? 'storybook-wind' : 'storybook';
  mat.onBeforeCompile = shader => {
    if (wind) {
      shader.uniforms.windTime = mat.userData.windTime;
      shader.uniforms.windAmplitude = mat.userData.windAmplitude;
      shader.vertexShader = `attribute float windWeight;
        uniform float windTime, windAmplitude;
      ` + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        float u = clamp(windWeight, 0.0, 1.0);
        float gust = windAmplitude * pow(u, 1.45) * (0.86 + 0.14 * sin(windTime * 1.73));
        float wave = windTime * 5.2 - u * 4.8;
        transformed.xyz += gust * vec3(0.52 * cos(wave), sin(wave) + 0.22 * sin(2.2 * wave + position.x * 8.0), 0.24 * sin(wave + 1.6));
      `);
    }
    shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      #if NUM_DIR_LIGHTS > 0
        float ndl = dot(normal, directionalLights[0].direction);
        float wrapDiff = clamp(0.58 * ndl + 0.42, 0.0, 1.0);
        float band = (ndl + 0.05) / 0.28;
        vec3 sss = vec3(1.0, 0.42, 0.28) * exp(-band * band) * 0.24;
        vec3 sunlight = min(directionalLights[0].color * RECIPROCAL_PI, vec3(1.0));
        reflectedLight.directDiffuse = reflectedLight.directDiffuse * 0.2
          + diffuseColor.rgb * sunlight * (wrapDiff + sss);
      #endif
      float rim = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0);
      totalEmissiveRadiance += diffuseColor.rgb * (0.13 + vec3(0.85, 0.92, 1.05) * rim * 0.16);
      #ifdef USE_COLOR
        if (min(vColor.r, min(vColor.g, vColor.b)) > 0.99) {
          reflectedLight = ReflectedLight(vec3(0.0), vec3(0.0), vec3(0.0), vec3(0.0));
          totalEmissiveRadiance = vec3(0.96);
        }
      #endif
    `);
  };
  return mat;
}

function buildNavigator(terrace) {
  const root = new THREE.Group();
  root.name = 'starnavigator';
  root.position.set(0.56, 0.55, 0.88);
  terrace.add(root);

  const proceduralGroup = new THREE.Group();
  proceduralGroup.name = 'starnavigator-procedural';
  root.add(proceduralGroup);

  const externalSlot = new THREE.Group();
  externalSlot.name = 'starnavigator-external-slot';
  externalSlot.visible = false;
  root.add(externalSlot);

  const cloth = makeStorybookCharacterMaterial();
  bakedPart(proceduralGroup, 'navigatorBody', cloth);
  const head = bakedPart(proceduralGroup, 'navigatorHead', cloth);
  head.position.y = 1.15;
  const arm = bakedPart(proceduralGroup, 'navigatorWave', cloth);
  arm.position.set(-0.178, 1.026, 0.003);
  const fore = bakedPart(arm, 'navigatorWaveFore', cloth);
  fore.position.set(-0.096, -0.202, 0.042);
  const right = bakedPart(proceduralGroup, 'navigatorArm', cloth);
  right.position.set(0.178, 1.026, 0.003);
  const grip = bakedPart(right, 'navigatorGrip', cloth);
  grip.position.set(0.092, -0.207, 0.033);
  bakedPart(grip, 'navigatorScope');
  const scarfMat = makeStorybookCharacterMaterial({ side: THREE.DoubleSide }, 0.07);
  const scarf = bakedPart(proceduralGroup, 'navigatorScarf', scarfMat);
  scarf.position.set(0.065, 1.12, -0.073);

  let waveAge = Infinity;
  let currentPose = 'idle';
  let navVoiceOpen = 0;
  let externalRig = null;

  function setPose(poseName = 'idle') {
    currentPose = typeof poseName === 'string' && poseName ? poseName : 'idle';
    if (currentPose === 'wave' || currentPose === 'cheer' || currentPose === 'greet') {
      waveAge = 0;
    }
    if (externalRig && typeof externalRig.setPose === 'function') {
      externalRig.setPose(currentPose);
    } else if (externalRig && typeof externalRig.playClip === 'function') {
      externalRig.playClip(currentPose);
    }
  }

  function setVoiceOpen(open01 = 0) {
    navVoiceOpen = clamp(Number(open01) || 0, 0, 1);
    if (externalRig && typeof externalRig.setVoiceOpen === 'function') {
      externalRig.setVoiceOpen(navVoiceOpen);
    }
  }

  function mountExternalHeroRig(xingSuoRig) {
    while (externalSlot.children.length > 0) {
      externalSlot.remove(externalSlot.children[0]);
    }
    externalRig = null;
    if (!xingSuoRig) {
      root.userData.externalRigMounted = false;
      externalSlot.visible = false;
      proceduralGroup.visible = true;
      return false;
    }
    const node = xingSuoRig.isObject3D ? xingSuoRig : (xingSuoRig.root || xingSuoRig.scene || xingSuoRig.group || null);
    if (!node || !node.isObject3D) return false;
    externalRig = xingSuoRig.isObject3D ? { root: node, ...(node.userData?.heroController || {}) } : xingSuoRig;
    node.traverse(child => {
      if (child.isMesh) {
        child.layers.enable(1);
      }
    });
    externalSlot.add(node);
    externalSlot.visible = true;
    proceduralGroup.visible = false;
    root.userData.externalRigMounted = true;
    if (currentPose !== 'idle') setPose(currentPose);
    return true;
  }

  function update(dt, time, lift) {
    waveAge += dt;
    const breath = Math.sin(time * 2.45);
    if (root.userData.externalRigMounted && externalRig) {
      externalSlot.rotation.y = -0.14 + Math.sin(time * 1.15) * 0.032;
      if (typeof externalRig.update === 'function') {
        externalRig.update(dt, time, lift, navVoiceOpen);
      }
      return;
    }
    proceduralGroup.scale.y = 1 + breath * 0.014;
    proceduralGroup.rotation.z = breath * 0.021;
    proceduralGroup.rotation.y = -0.24 + Math.sin(time * 1.38) * 0.046;
    const wave = smoothstep(waveAge, 0, 0.32) * (1 - smoothstep(waveAge, 1.75, 2.19));
    const pointBoost = currentPose === 'point' || currentPose === 'interact' ? 1 : 0;
    const talkNod = navVoiceOpen * 0.075 * Math.sin(time * 13.5);
    head.rotation.set(0.025 * breath - 0.08 * wave + talkNod, 0.13 * Math.sin(time * 0.76), 0.085 * wave);
    arm.rotation.z = lerp(-0.21 + 0.02 * breath, -1.52, wave);
    arm.rotation.x = 0.08 + 0.32 * wave;
    fore.rotation.z = wave ? wave * (-0.70 + 0.38 * Math.sin(waveAge * 16)) : 0;
    right.rotation.x = 0.038 * breath - 0.42 * pointBoost;
    grip.rotation.x = 0.045 * Math.cos(time * 1.83) - 0.25 * pointBoost;
    scarfMat.userData.windTime.value = time;
    scarfMat.userData.windAmplitude.value = 0.057 + 0.052 * lift;
  }

  return {
    root,
    update,
    setPose,
    getPose: () => currentPose,
    setVoiceOpen,
    mountExternalHeroRig,
    celebrate() {
      waveAge = 0;
      setPose('cheer');
    },
    reset() {
      waveAge = Infinity;
      navVoiceOpen = 0;
      setPose('idle');
    },
  };
}

function buildMachinedGears(torso, matBrass, matCopper, matIron) {
  const gears = [];
  const teeth = 18;
  const rTip = 0.96, rRoot = 0.79, rRimInner = 0.64;
  const gearShape = new THREE.Shape();
  for (let i = 0; i < teeth; i++) {
    const a0 = (i / teeth) * Math.PI * 2;
    const pitch = (Math.PI * 2) / teeth;
    const pts = [
      [rRoot, a0],
      [rRoot, a0 + pitch * 0.14],
      [rTip, a0 + pitch * 0.27],
      [rTip, a0 + pitch * 0.55],
      [rRoot, a0 + pitch * 0.68],
    ];
    for (let k = 0; k < pts.length; k++) {
      const [r, a] = pts[k];
      const px = r * Math.cos(a), py = r * Math.sin(a);
      if (i === 0 && k === 0) gearShape.moveTo(px, py);
      else gearShape.lineTo(px, py);
    }
  }
  gearShape.closePath();
  const innerCut = new THREE.Path();
  innerCut.absarc(0, 0, rRimInner, 0, Math.PI * 2, true);
  gearShape.holes.push(innerCut);
  const rimGeo = new THREE.ExtrudeGeometry(gearShape, {
    depth: 0.14, bevelEnabled: true, bevelThickness: 0.028, bevelSize: 0.022, bevelSegments: 2, curveSegments: 8,
  });
  rimGeo.center();

  // Secondary meshing 10-tooth forged-iron pinion gear
  const pTeeth = 10;
  const pTip = 0.54, pRoot = 0.41, pInner = 0.22;
  const pinionShape = new THREE.Shape();
  for (let i = 0; i < pTeeth; i++) {
    const a0 = (i / pTeeth) * Math.PI * 2;
    const pitch = (Math.PI * 2) / pTeeth;
    const pts = [
      [pRoot, a0],
      [pTip, a0 + pitch * 0.22],
      [pTip, a0 + pitch * 0.52],
      [pRoot, a0 + pitch * 0.74],
    ];
    for (let k = 0; k < pts.length; k++) {
      const [r, a] = pts[k];
      const px = r * Math.cos(a), py = r * Math.sin(a);
      if (i === 0 && k === 0) pinionShape.moveTo(px, py);
      else pinionShape.lineTo(px, py);
    }
  }
  pinionShape.closePath();
  const pCut = new THREE.Path();
  pCut.absarc(0, 0, pInner, 0, Math.PI * 2, true);
  pinionShape.holes.push(pCut);
  const pinionGeo = new THREE.ExtrudeGeometry(pinionShape, {
    depth: 0.13, bevelEnabled: true, bevelThickness: 0.022, bevelSize: 0.018, bevelSegments: 2, curveSegments: 6,
  });
  pinionGeo.center();

  const spokeWebGeo = new THREE.BoxGeometry(0.46, 0.095, 0.075);
  const spokeRibGeo = new THREE.BoxGeometry(0.48, 0.026, 0.135);
  const hexBoltGeo = new THREE.CylinderGeometry(0.036, 0.036, 0.065, 6);
  hexBoltGeo.rotateX(Math.PI / 2);
  const hexNutGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.11, 6);
  hexNutGeo.rotateX(Math.PI / 2);
  const pose = new THREE.Object3D();

  [-1, 1].forEach(side => {
    const mount = new THREE.Group();
    mount.position.set(side * 3.16, side < 0 ? 2.86 : 2.76, 1.52);
    mount.rotation.y = side * 0.54;

    // Cast-iron outrigger axle bracket anchoring the gear assembly to the boiler hull
    const bracket = bindMetallicIBL(box(0.32, 0.34, 0.58, matIron, 0, 0, -0.24), matIron);
    bracket.castShadow = true;
    mount.add(bracket);

    const wheel = new THREE.Group();
    wheel.name = 'brass-gear';
    const scale = side > 0 ? 0.84 : 1.0;
    wheel.scale.setScalar(scale);

    // 1. Chamfered outer brass toothed rim
    const rimMesh = bindMetallicIBL(new THREE.Mesh(rimGeo, matBrass), matBrass);
    rimMesh.castShadow = rimMesh.receiveShadow = true;
    wheel.add(rimMesh);

    // 2. Stepped copper inner rim collar & central bolted copper hub plate
    const hubDisc = bindMetallicIBL(cyl(0.28, 0.30, 0.16, 18, matCopper, 0, 0, 0), matCopper);
    hubDisc.rotation.x = Math.PI / 2;
    const hubCollar = bindMetallicIBL(cyl(0.19, 0.20, 0.21, 16, matBrass, 0, 0, 0.02), matBrass);
    hubCollar.rotation.x = Math.PI / 2;
    const axleNut = bindMetallicIBL(new THREE.Mesh(hexNutGeo, matIron), matIron);
    axleNut.position.z = 0.13;
    const axleTip = bindMetallicIBL(cyl(0.075, 0.075, 0.28, 12, matBrass, 0, 0, 0.08), matBrass);
    axleTip.rotation.x = Math.PI / 2;
    wheel.add(hubDisc, hubCollar, axleNut, axleTip);

    // 3. Hollowed H-section dual-metal spokes (copper recessed web + raised brass top/bottom flanges)
    const nSpokes = 6;
    const webInst = bindMetallicIBL(new THREE.InstancedMesh(spokeWebGeo, matCopper, nSpokes), matCopper);
    const ribInst = bindMetallicIBL(new THREE.InstancedMesh(spokeRibGeo, matBrass, nSpokes * 2), matBrass);
    for (let i = 0; i < nSpokes; i++) {
      const a = (i / nSpokes) * Math.PI * 2;
      const rMid = 0.455;
      pose.position.set(rMid * Math.cos(a), rMid * Math.sin(a), 0);
      pose.rotation.set(0, 0, a);
      pose.updateMatrix();
      webInst.setMatrixAt(i, pose.matrix);

      for (let edge = 0; edge < 2; edge++) {
        const perp = (edge === 0 ? 1 : -1) * 0.056;
        pose.position.set(rMid * Math.cos(a) - perp * Math.sin(a), rMid * Math.sin(a) + perp * Math.cos(a), 0);
        pose.rotation.set(0, 0, a);
        pose.updateMatrix();
        ribInst.setMatrixAt(i * 2 + edge, pose.matrix);
      }
    }
    wheel.add(webInst, ribInst);

    // 4. Perimeter & hub hex-head bolts
    const boltCount = 8 + nSpokes;
    const bolts = bindMetallicIBL(new THREE.InstancedMesh(hexBoltGeo, matBrass, boltCount), matBrass);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      pose.position.set(0.23 * Math.cos(a), 0.23 * Math.sin(a), 0.082);
      pose.rotation.set(0, 0, a);
      pose.updateMatrix();
      bolts.setMatrixAt(i, pose.matrix);
    }
    for (let i = 0; i < nSpokes; i++) {
      const a = (i / nSpokes) * Math.PI * 2;
      pose.position.set(0.675 * Math.cos(a), 0.675 * Math.sin(a), 0.075);
      pose.rotation.set(0, 0, a);
      pose.updateMatrix();
      bolts.setMatrixAt(8 + i, pose.matrix);
    }
    wheel.add(bolts);
    batchTrim(wheel, [matBrass]);
    mount.add(wheel);

    // 5. Meshing counter-rotating forged-iron pinion gear
    const pinion = new THREE.Group();
    const meshDist = (rRoot + pTip + 0.025) * scale;
    const pAngle = -0.68;
    pinion.position.set(Math.cos(pAngle) * meshDist, Math.sin(pAngle) * meshDist, -0.02);
    pinion.scale.setScalar(scale);
    const pMesh = bindMetallicIBL(new THREE.Mesh(pinionGeo, matIron), matIron);
    const pNut = bindMetallicIBL(new THREE.Mesh(hexNutGeo, matBrass), matBrass);
    pNut.scale.setScalar(0.76);
    pNut.position.z = 0.08;
    pinion.add(pMesh, pNut);
    mount.add(pinion);

    torso.add(mount);
    gears.push({ wheel, pinion, side, ratio: teeth / pTeeth });
  });
  return gears;
}

function buildVolumetricSteamPlume(torso) {
  // Dual InstancedMesh pool of 3D metaball cumulus clouds (cloudPuffA & cloudPuffB) across all 4 copper chimneys,
  // dynamically lit by current day/dusk/night sky & directional light and drifting along a breezy side-aft arc!
  const guduAssets = getGuduGeometries();
  const PER_POOL = 32;
  const TOTAL_CLOUDS = PER_POOL * 2;

  const uniforms = {
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(0.42, 0.84, 0.35).normalize() },
    uLitColor: { value: new THREE.Color(0xfff1d6) },
    uBridgeColor: { value: new THREE.Color(0xc2daf0) },
    uShadowColor: { value: new THREE.Color(0x74a3d6) },
    uRimColor: { value: new THREE.Color(0xffe09e) },
    uRimStrength: { value: 0.15 },
    uPeakAlpha: { value: 0.46 },
  };

  const dayLit = new THREE.Color(0xfff1d6);
  const dayBridge = new THREE.Color(0xc2daf0);
  const dayShadow = new THREE.Color(0x74a3d6);
  const dayRim = new THREE.Color(0xffe09e);

  const duskLit = new THREE.Color(0xffc285);
  const duskBridge = new THREE.Color(0xb28ca6);
  const duskShadow = new THREE.Color(0x614e80);
  const duskRim = new THREE.Color(0xffa860);

  const nightLit = new THREE.Color(0x566b8a);
  const nightBridge = new THREE.Color(0x374866);
  const nightShadow = new THREE.Color(0x222e46);
  const nightRim = new THREE.Color(0x667fa3);

  const sampledFog = new THREE.Color(0xc4e2f8);
  const tmpLit = new THREE.Color();
  const tmpBridge = new THREE.Color();
  const tmpShadow = new THREE.Color();
  const tmpRim = new THREE.Color();
  const lightWorldPos = new THREE.Vector3();
  const lightTargetPos = new THREE.Vector3();

  function syncPlumeSceneLighting(scene) {
    if (!scene) return;
    if (scene.fog && scene.fog.color) {
      sampledFog.copy(scene.fog.color);
    } else if (scene.background && scene.background.isColor) {
      sampledFog.copy(scene.background);
    } else {
      sampledFog.setHex(0xc4e2f8);
    }
    let dirLight = null;
    let hemiLight = null;
    const kids = scene.children;
    for (let i = 0; i < kids.length; i++) {
      const c = kids[i];
      if (!c || !c.visible) continue;
      if (!dirLight && c.isDirectionalLight) dirLight = c;
      else if (!hemiLight && c.isHemisphereLight) hemiLight = c;
      if (dirLight && hemiLight) break;
    }
    if (dirLight) {
      dirLight.getWorldPosition(lightWorldPos);
      if (dirLight.target) dirLight.target.getWorldPosition(lightTargetPos);
      else lightTargetPos.set(0, 0, 0);
      lightWorldPos.sub(lightTargetPos);
      if (lightWorldPos.lengthSq() > 1e-5) {
        uniforms.uSunDir.value.copy(lightWorldPos).normalize();
      }
    }

    // Linear-sRGB fog & light luminance separates bright day, warm dusk, and dark starlight/storm scenes
    const fogLuma = 0.2126 * sampledFog.r + 0.7152 * sampledFog.g + 0.0722 * sampledFog.b;
    const dirBoost = dirLight ? clamp(dirLight.intensity / 2.8, 0, 1.2) : 0.6;
    const envBright = fogLuma * 0.78 + dirBoost * 0.14;
    const nightMix = 1.0 - smoothstep(envBright, 0.11, 0.32);
    const duskWarmth = smoothstep(sampledFog.r - sampledFog.b, 0.06, 0.30) * (1.0 - nightMix);

    tmpLit.copy(dayLit).lerp(duskLit, duskWarmth);
    tmpBridge.copy(dayBridge).lerp(duskBridge, duskWarmth);
    tmpShadow.copy(dayShadow).lerp(duskShadow, duskWarmth);
    tmpRim.copy(dayRim).lerp(duskRim, duskWarmth);

    if (dirLight && nightMix < 0.85) {
      tmpLit.lerp(dirLight.color, 0.16 * (1.0 - nightMix));
    }
    if (hemiLight && nightMix < 0.85) {
      tmpShadow.lerp(hemiLight.color, 0.20 * (1.0 - nightMix));
    }

    tmpLit.lerp(nightLit, nightMix);
    tmpBridge.lerp(nightBridge, nightMix);
    tmpShadow.lerp(nightShadow, nightMix);
    tmpRim.lerp(nightRim, nightMix);
    // Blend subtly with ambient fog so nocturnal/twilight clouds never pop out chalk-white
    tmpShadow.lerp(sampledFog, 0.16 + 0.16 * nightMix);
    tmpBridge.lerp(sampledFog, 0.12 + 0.14 * nightMix);

    uniforms.uLitColor.value.copy(tmpLit);
    uniforms.uBridgeColor.value.copy(tmpBridge);
    uniforms.uShadowColor.value.copy(tmpShadow);
    uniforms.uRimColor.value.copy(tmpRim);
    uniforms.uRimStrength.value = lerp(0.16, 0.05, nightMix);
    uniforms.uPeakAlpha.value = lerp(0.46, 0.42, nightMix);
  }

  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    toneMapped: true,
    vertexShader: `
      attribute vec4 aPuff;
      attribute vec3 color;
      uniform float uTime;
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;
      varying vec4 vPuff;
      varying vec3 vLocalPos;
      varying float vCreviceAo;
      void main() {
        vPuff = aPuff;
        vLocalPos = position;
        vCreviceAo = clamp(dot(color, vec3(0.3333)), 0.35, 1.0);
        float boil = sin(uTime * 1.9 + position.x * 4.2 + aPuff.y * 6.283)
                   * cos(uTime * 1.5 + position.z * 3.8 - aPuff.y * 3.141);
        vec3 displaced = position + normal * (boil * 0.048 * (0.35 + aPuff.x));
        vec4 worldPos = modelMatrix * instanceMatrix * vec4(displaced, 1.0);
        mat3 instMat3 = mat3(modelMatrix) * mat3(instanceMatrix);
        vWorldNormal = normalize(instMat3 * normal);
        vViewDir = normalize(cameraPosition - worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uSunDir;
      uniform float uTime;
      uniform vec3 uLitColor;
      uniform vec3 uBridgeColor;
      uniform vec3 uShadowColor;
      uniform vec3 uRimColor;
      uniform float uRimStrength;
      uniform float uPeakAlpha;
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;
      varying vec4 vPuff;
      varying vec3 vLocalPos;
      varying float vCreviceAo;
      void main() {
        if (vPuff.w <= 0.004) discard;
        vec3 detail = vec3(
          sin(vLocalPos.x * 7.6 + uTime * 0.80 + vPuff.y * 9.0),
          cos(vLocalPos.y * 7.2 - uTime * 1.05),
          sin(vLocalPos.z * 7.8 + vPuff.y * 5.0)
        ) * 0.13;
        vec3 N = normalize(vWorldNormal + detail);
        vec3 V = normalize(vViewDir);
        float ndl = dot(N, uSunDir);
        float ndv = clamp(dot(N, V), 0.0, 1.0);

        // Soft picture-book cel-shaded cloud volume driven by sky zenith, directional sun/moon & crevice AO
        float lightScore = ndl * 0.54 + N.y * 0.46 + (vCreviceAo - 0.70) * 0.52;
        float celMid = smoothstep(-0.26, 0.08, lightScore);
        float celLit = smoothstep(0.14, 0.52, lightScore);

        vec3 steamCol = mix(uShadowColor, uBridgeColor, celMid);
        steamCol = mix(steamCol, uLitColor, celLit);

        float rim = smoothstep(0.45, 0.84, 1.0 - ndv) * smoothstep(-0.12, 0.65, ndl + N.y * 0.42);
        steamCol += uRimColor * (rim * uRimStrength);

        // Hiccup coal-soot state
        vec3 sootDark = vec3(0.04, 0.025, 0.055);
        vec3 sootLit = vec3(0.10, 0.065, 0.125);
        vec3 emberUnder = vec3(0.55, 0.18, 0.05) * (1.0 - celMid) * (1.0 - vPuff.x * 0.72);
        vec3 sootCol = mix(sootDark, sootLit, celLit) + emberUnder * 0.36;

        vec3 finalCol = mix(steamCol, sootCol, vPuff.z);
        float softSilhouette = pow(smoothstep(0.08, 0.68, ndv), 1.15);
        float alpha = clamp(vPuff.w * softSilhouette * uPeakAlpha, 0.0, uPeakAlpha);
        gl_FragColor = vec4(finalCol, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  mat.userData.tcAtmosphere = true;

  const plumeGroup = new THREE.Group();
  plumeGroup.name = 'volumetric-steam-plume';

  const pools = ['cloudPuffA', 'cloudPuffB'].map((key, poolIdx) => {
    const geo = guduAssets[key].clone();
    const data = new Float32Array(PER_POOL * 4);
    const attr = new THREE.InstancedBufferAttribute(data, 4).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aPuff', attr);
    const inst = new THREE.InstancedMesh(geo, mat, PER_POOL);
    inst.name = 'steam-cloud-pool-' + poolIdx;
    inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    inst.frustumCulled = false;
    inst.renderOrder = 3;
    inst.layers.enable(1);
    if (poolIdx === 0) {
      inst.onBeforeRender = (_renderer, scene) => syncPlumeSceneLighting(scene);
    }
    plumeGroup.add(inst);
    return { inst, data, attr };
  });
  torso.add(plumeGroup);

  const flues = (castleMounts.chimneys && castleMounts.chimneys.length >= 4)
    ? castleMounts.chimneys
    : [[...castleMounts.chimney, -0.16, 0.96, -0.24, 0.43]];

  const pose = new THREE.Object3D();
  let sootBurstLevel = 0;

  function triggerSoot(amount = 1.0) {
    sootBurstLevel = Math.max(sootBurstLevel, amount);
  }

  function update(dt, time, stride, flightK, heat, hiccupSoot = 0) {
    uniforms.uTime.value = time;
    sootBurstLevel = Math.max(0, sootBurstLevel - dt * 0.85);
    const sootTarget = clamp(Math.max(sootBurstLevel, hiccupSoot), 0, 1);
    const rate = 0.28 + stride * 0.14 + flightK * 0.16;
    const aftWind = 3.55 + stride * 1.65 + flightK * 2.75;
    const sideWind = 1.55 + stride * 0.48 + flightK * 0.65;
    const perFlue = Math.ceil(TOTAL_CLOUDS / flues.length);

    for (let i = 0; i < TOTAL_CLOUDS; i++) {
      const pool = pools[i % 2];
      const localIdx = Math.floor(i / 2);
      const flueIdx = i % flues.length;
      const slot = Math.floor(i / flues.length);
      const [fx, fy, fz, dx, dy, dz, rBase] = flues[flueIdx];
      const seed = ((i * 0.6180339887) % 1);
      const prog = ((time * rate + slot / perFlue + flueIdx * 0.19) % 1 + 1) % 1;

      // Low-lying breezy side-aft arc dispersing cleanly within 3.2m of flue mouths without blocking rear landmarks
      const jet = Math.min(1.0, prog * 3.0) * (0.48 + rBase * 0.72);
      const rise = Math.pow(prog, 0.66) * (2.20 + rBase * 0.68 - flightK * 0.48);
      const trailZ = -Math.pow(prog, 1.08) * aftWind;
      const driftX = -Math.pow(prog, 1.12) * sideWind * (0.78 + seed * 0.36);
      const swirlX = Math.sin(time * 0.95 + seed * 12.5 + prog * 4.2) * (0.10 + prog * 0.38);
      const swirlY = Math.cos(time * 1.10 + seed * 8.1 + prog * 3.4) * (0.06 + prog * 0.18);
      const swirlZ = Math.cos(time * 0.85 + seed * 9.3 + prog * 3.8) * (0.08 + prog * 0.32);

      pose.position.set(
        fx + dx * jet + driftX + swirlX,
        fy + dy * jet + rise + swirlY,
        fz + dz * jet + trailZ + swirlZ
      );
      const spinDir = (i % 2 === 0 ? 1 : -1);
      pose.rotation.set(
        prog * 0.95 * spinDir + seed * 3.1,
        time * 0.32 * spinDir + seed * 6.2 + prog * 0.75,
        prog * 0.75 - seed * 2.4
      );
      const baseScale = (rBase * 1.42) + Math.pow(prog, 0.72) * (1.48 + rBase * 1.12);
      const squash = 0.66 + 0.10 * Math.sin(seed * 9.0 + prog * 3.2) - prog * 0.10;
      pose.scale.set(
        baseScale * (1.14 + prog * 0.32),
        baseScale * Math.max(0.46, squash),
        baseScale * (1.24 + prog * 0.52 + flightK * 0.24)
      );
      pose.updateMatrix();
      pool.inst.setMatrixAt(localIdx, pose.matrix);

      const fadeIn = smoothstep(prog, 0.0, 0.10);
      const fadeOut = Math.pow(1.0 - smoothstep(prog, 0.16, 0.90), 1.42);
      const sootHere = sootTarget * (1.0 - smoothstep(prog, 0.0, 0.62));
      const density = (0.86 + 0.14 * heat - 0.06 * flightK) * fadeIn * fadeOut;

      const base = localIdx * 4;
      pool.data[base] = prog;
      pool.data[base + 1] = seed;
      pool.data[base + 2] = sootHere;
      pool.data[base + 3] = density;
    }

    for (const pool of pools) {
      pool.inst.instanceMatrix.needsUpdate = true;
      pool.attr.needsUpdate = true;
    }
  }

  function reset() {
    sootBurstLevel = 0;
    for (const pool of pools) {
      for (let i = 0; i < PER_POOL; i++) pool.data[i * 4 + 3] = 0;
      pool.attr.needsUpdate = true;
    }
  }

  return { mesh: plumeGroup, update, reset, triggerSoot };
}

function buildOrgans(torso, terrace) {
  function pivot(parent, x, y, z) {
    const group = new THREE.Group();
    group.position.set(x, y, z);
    parent.add(group);
    return group;
  }
  const light = (color, opacity) => new THREE.MeshBasicMaterial({
    color, opacity, vertexColors: true, transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending, toneMapped: false,
  });
  const gold = new THREE.MeshBasicMaterial({ color: 0xffd379, vertexColors: true });
  function lightGem(parent, mat, x, y, z, sx, sy, sz) {
    const mesh = bakedPart(parent, 'signalGem', mat);
    mesh.position.set(x, y, z);
    mesh.scale.set(sx, sy, sz);
    return mesh;
  }

  const installed = new Map();
  function mount(id, parent, x, y, z) {
    const group = pivot(parent, x, y, z);
    group.name = id;
    group.visible = false;
    group.scale.setScalar(0);
    installed.set(id, { g: group, progress: 0 });
    return group;
  }

  const compass = mount('compass', terrace, -1.55, 0.40, 1.27);
  bakedPart(compass, 'compassBase');
  const dial = pivot(compass, 0, 0.20, 0.04);
  dial.rotation.x = -1.02;
  bakedPart(dial, 'compassDial');
  const tickMat = light(0xffdf9a, 0.67);
  bakedPart(dial, 'compassTicks', tickMat);
  const reference = bakedPart(dial, 'compassReference');
  reference.position.z = 0.19;
  reference.name = 'compass-reference';
  reference.rotation.z = 0.28;
  const policy = bakedPart(dial, 'compassPolicy');
  policy.position.z = 0.23;
  policy.name = 'compass-policy';

  const rag = mount('ragAirship', torso, -4.45, 5.45, 0.84);
  const waterMat = toonMaterial({ color: 0x5bddf0, emissive: 0x27aab9, emissiveIntensity: 0.35, vertexColors: true });
  const glass = new THREE.MeshBasicMaterial({ color: 0xb9f9ee, vertexColors: true, transparent: true, opacity: 0.21, depthWrite: false });
  bakedPart(rag, 'tank');
  bakedPart(rag, 'tankGlass', glass);
  const water = bakedPart(rag, 'tankLiquid', waterMat);
  water.position.y = -0.22;
  water.scale.y = 0;
  water.name = 'kv-liquid';
  const airship = pivot(rag, -2.07, 2.05, -0.09);
  bakedPart(airship, 'archiveAirship');
  const archiveLens = pivot(airship, 0, 0.14, 0.33);
  lightGem(archiveLens, gold, 0, 0, 0, 0.13, 0.12, 0.10);
  const cableMat = light(0x71e6e5, 0.27);
  bakedPart(rag, 'archiveTether', cableMat);
  const tetherPath = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(-0.15, 0.66, 0.05), new THREE.Vector3(-1.69, 0.81, 0.68), airship.position,
  );
  const packet = lightGem(rag, gold, 0, 0, 0, 0.088, 0.088, 0.088);
  packet.name = 'rag-packet';

  const coil = mount('rlvrCoil', torso, 1.94, 4.08, -2.48);
  bakedPart(coil, 'coil');
  const counterweight = bakedPart(coil, 'coilPendulum');
  counterweight.position.set(0.10, -0.49, -1.10);
  const coilPath = new THREE.CatmullRomCurve3(Array.from({ length: 49 }, (_, i) => {
    const a = i * Math.PI / 8, r = 0.71 + i * 0.004;
    return new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, -0.02 - i * 0.023);
  }));
  const beadMat = new THREE.MeshBasicMaterial({ color: 0xffd379, vertexColors: true });
  const dimBead = new THREE.Color(0xe98e36), brightBead = new THREE.Color(0xffeb9a);
  const beads = Array.from({ length: 4 }, () => {
    const bead = lightGem(coil, beadMat, 0, 0, 0, 0.10, 0.10, 0.10);
    bead.name = 'coil-energy-bead';
    return bead;
  });
  const verifierMat = toonMaterial({ emissiveIntensity: 0.25, vertexColors: true });
  const verifier = lightGem(coil, verifierMat, 0, 0.13, -1.19, 0.23, 0.24, 0.11);
  verifier.name = 'verifier-lamp';
  const verifierColors = { idle: 0x967547, pass: 0x71f2b1, fail: 0xff746d, hack: 0xca83ff };

  const arms = mount('mcpArms', torso, 0, 1.71, 0.42);
  const joints = [-1, 1].map(side => {
    const shoulder = pivot(arms, side * 3.00, 0, 0.48);
    const elbow = pivot(shoulder, 0, -0.93, 0);
    bakedPart(shoulder, 'armUpper');
    bakedPart(elbow, 'armLower');
    return { shoulder, elbow, side };
  });
  const shield = pivot(arms, 0, 1.54, 3.45);
  shield.name = 'permission-shield';
  const shieldRim = light(0x80e7d2, 0);
  const shieldPane = light(0xb9d68b, 0);
  shieldRim.side = shieldPane.side = THREE.DoubleSide;
  bakedPart(shield, 'shield');
  bakedPart(shield, 'shieldRunes', shieldRim);
  bakedPart(shield, 'shieldPane', shieldPane);

  const moe = mount('moeTower', torso, 1.42, 0, -1.05);
  bakedPart(moe, 'tower');
  const petals = [0xff967e, 0xffc867, 0xd9e982, 0x83ead1, 0x79d6fc, 0xa2aefc, 0xd3a1ff, 0xf399d7].map((emissive, i) => {
    const a = i * Math.PI / 4;
    const material = toonMaterial({ color: emissive, emissive, emissiveIntensity: 0.09, vertexColors: true });
    const petal = bakedPart(moe, 'expertPetal', material);
    petal.name = 'expert-' + i;
    petal.position.set(Math.sin(a) * 1.04, 1.91, Math.cos(a) * 1.04);
    petal.scale.set(0.258, 0.56, 0.26);
    petal.rotation.y = a;
    return petal;
  });
  lightGem(moe, gold, 0, 2.27, 0, 0.17, 0.20, 0.17);
  const towerLens = pivot(moe, 0, 2.27, 0);
  const student = pivot(moe, 3.63, -1.19, 0.98);
  bakedPart(student, 'studentBoat');
  const studentGlow = makeGlowSprite(0xffdb9f, 1.58, 0);
  studentGlow.position.set(0, 0.24, 0.35);
  student.add(studentGlow);
  const propeller = bakedPart(student, 'studentPropeller');
  propeller.position.set(0, 0.01, -0.98);
  const distillMat = light(0xffe6ae, 0);
  const distillation = bakedPart(moe, 'distillArc', distillMat);
  distillation.name = 'distill-arc';

  const focusGlow = makeGlowSprite(0xffd58f, 1, 0);
  focusGlow.name = 'organ-focus';
  focusGlow.visible = false;
  const focusPoints = new Map([
    ['transformer', [torso, ...castleMounts.face, 4.0]], ['compass', [compass, 0, 0.25, 0.29, 2.55]],
    ['ragAirship', [rag, -0.21, 0, 0.68, 3.5]], ['rlvrCoil', [coil, 0.58, 0, -0.92, 3.4]],
    ['mcpArms', [arms, 0, 0.0, 2.08, 4.2]], ['moeTower', [moe, 0, 1.91, 0.44, 4.0]],
  ]);
  let focusSize = 1;
  function focusOrgan(organId) {
    const target = focusPoints.get(organId);
    if (!target) {
      focusGlow.removeFromParent();
      focusGlow.visible = false;
      return;
    }
    const [parent, x, y, z, size] = target;
    if (focusGlow.parent !== parent) parent.add(focusGlow);
    focusGlow.position.set(x, y, z);
    focusSize = size;
    focusGlow.visible = parent.visible;
  }

  function setInstalledOrgans(organs) {
    for (const [id, entry] of installed) {
      const { g } = entry;
      const enabled = Array.isArray(organs) ? organs.includes(id) : organs?.[id] === true;
      if (enabled === g.visible) continue;
      g.visible = enabled;
      entry.progress = 0;
      g.scale.setScalar(0);
    }
  }

  const idle = {
    compassAngle: 0, kvFill: 0, thinkSteps: 0, verifierState: 'idle', toolState: 'idle',
    sycophancyWarn: false, ragActive: false, activeExperts: 0, studentActive: false, distillBeam: false,
  };
  const state = { ...idle };
  const switches = ['sycophancyWarn', 'ragActive', 'studentActive', 'distillBeam'];
  const toolStates = ['idle', 'calling', 'blocked', 'dispatched'];

  function setOrganTelemetry(telemetry = {}) {
    const { compassAngle, kvFill, thinkSteps, verifierState, toolState, activeExperts } = telemetry;
    if (Number.isFinite(compassAngle)) state.compassAngle = THREE.MathUtils.clamp(compassAngle, -1, 1);
    if (Number.isFinite(kvFill)) state.kvFill = THREE.MathUtils.clamp(kvFill, 0, 1);
    if (Number.isFinite(thinkSteps)) state.thinkSteps = THREE.MathUtils.clamp(thinkSteps, 0, 6);
    if (Object.hasOwn(verifierColors, verifierState)) state.verifierState = verifierState;
    if (toolStates.includes(toolState)) state.toolState = toolState;
    for (const key of switches) if (typeof telemetry[key] === 'boolean') state[key] = telemetry[key];
    if (Array.isArray(activeExperts)) {
      state.activeExperts = 0;
      for (const index of activeExperts) {
        if (Number.isInteger(index) && index >= 0 && index < 8) state.activeExperts |= 1 << index;
      }
    }
  }

  let needle = 0, liquid = 0, extension = 0, coilPhase = 0;
  function update(dt, time, cinemaAges) {
    let organIndex = 0;
    for (const entry of installed.values()) {
      if (cinemaAges) {
        const age = cinemaAges[organIndex++] ?? -1;
        entry.g.visible = age >= 0;
        entry.progress = age < 0 ? 0 : Math.min(1, 0.055 + age * 1.55);
      } else {
        if (!entry.g.visible || entry.progress >= 1) continue;
        entry.progress = Math.min(1, entry.progress + dt * 1.85);
      }
      const t = entry.progress - 1;
      entry.g.scale.setScalar(1 + t * t * (2.25 * t + 1.25));
    }
    const ease = 1 - Math.exp(-dt * 10);
    if (compass.visible) {
      needle = cinemaAges ? state.compassAngle : needle + (state.compassAngle - needle) * ease;
      policy.rotation.z = -needle * 1.92;
      tickMat.color.setHex(state.sycophancyWarn ? 0xffa240 : 0xffdf9a);
      tickMat.opacity = state.sycophancyWarn ? 0.57 + 0.31 * Math.sin(time * 10) : 0.67;
    }
    if (rag.visible) {
      liquid = cinemaAges ? state.kvFill : liquid + (state.kvFill - liquid) * ease;
      water.visible = liquid > 0.003;
      water.scale.y = liquid * 1.57;
      water.position.y = -1 + water.scale.y / 2;
      const overload = state.kvFill > 0.85;
      waterMat.color.setHex(overload ? 0xff8051 : 0x5bddf0);
      waterMat.emissive.setHex(overload ? 0xff642d : 0x27aab9);
      waterMat.emissiveIntensity = overload ? 0.86 + 0.39 * Math.sin(time * 9) : 0.35;
      airship.rotation.z = 0.12 * Math.sin(time * 1.75);
      cableMat.opacity = state.ragActive ? 0.64 + 0.20 * Math.sin(time * 8) : 0.27;
      packet.visible = state.ragActive;
      if (packet.visible) tetherPath.getPoint((time * 0.78) % 1, packet.position);
    }
    if (coil.visible) {
      coilPhase = (cinemaAges ? time * 0.67 : coilPhase + dt * (0.15 + state.thinkSteps * 0.11)) % 1;
      counterweight.rotation.z = Math.sin(time * (1.7 + 0.12 * state.thinkSteps)) * (0.10 + state.thinkSteps * 0.032);
      beadMat.color.copy(dimBead).lerp(brightBead, state.thinkSteps / 6);
      beads.forEach((bead, i) => {
        bead.visible = state.thinkSteps > 0;
        if (!bead.visible) return;
        coilPath.getPoint((coilPhase + i / beads.length) % 1, bead.position);
        bead.scale.setScalar(0.073 + state.thinkSteps * 0.014);
      });
      const hack = state.verifierState === 'hack';
      const hue = hack && Math.sin(time * 10) > 0.2 ? 0xffd17c : verifierColors[state.verifierState];
      verifierMat.color.setHex(hue);
      verifierMat.emissive.setHex(hue);
      verifierMat.emissiveIntensity = hack ? 0.93 + 0.42 * Math.sin(time * 10) : 0.22 + state.thinkSteps * 0.075 + (state.verifierState === 'idle' ? 0 : 0.45);
    }
    if (arms.visible) {
      const calling = state.toolState === 'calling', blocked = state.toolState === 'blocked';
      const armTarget = calling ? 1 : state.toolState === 'dispatched' ? 0.74 : 0;
      extension = cinemaAges ? armTarget * (0.82 + 0.18 * Math.sin(time * 4.5)) : extension + (armTarget - extension) * ease;
      for (const { shoulder, elbow, side } of joints) {
        const swing = calling ? Math.sin(time * 6.4 + side) * 0.19 : 0;
        shoulder.rotation.x = 1.24 - extension * (2.56 + swing);
        shoulder.rotation.z = side * (0.12 + extension * 0.18);
        elbow.rotation.x = -2.0 + extension * (1.76 - swing);
      }
      shield.visible = blocked;
      if (blocked) {
        shieldRim.opacity = 0.54 + 0.16 * Math.sin(time * 8.5);
        shieldPane.opacity = shieldRim.opacity * 0.26;
      }
    }
    if (moe.visible) {
      moe.position.y = terrace.position.y + 0.10;
      for (let i = 0; i < petals.length; i++) {
        const active = (state.activeExperts & (1 << i)) !== 0;
        const petal = petals[i];
        petal.material.color.copy(petal.material.emissive).multiplyScalar(active ? 0.84 : 0.29);
        petal.material.emissiveIntensity = active ? 1.05 + 0.25 * Math.sin(time * 6 + i) : 0.09;
        petal.scale.y = active ? 0.64 : 0.56;
        if (cinemaAges) petal.rotation.x = 0.32 * Math.sin(time * 3.3 - i * 0.62);
      }
      student.rotation.z = Math.sin(time * 2.2) * (state.studentActive ? 0.14 : 0.05);
      studentGlow.visible = state.studentActive;
      studentGlow.material.opacity = 0.38 + 0.14 * Math.sin(time * 4.9);
      propeller.rotation.z = state.studentActive ? time * 14 : 0;
      distillation.visible = state.distillBeam;
      distillMat.opacity = 0.52 + 0.16 * Math.sin(time * 5.6);
    }
    if (focusGlow.parent) {
      focusGlow.visible = focusGlow.parent.visible;
      focusGlow.material.opacity = 0.37 + 0.12 * Math.sin(time * 3.6);
      const scale = focusSize * (1 + 0.08 * Math.sin(time * 3.6));
      focusGlow.scale.set(scale, scale, 1);
    }
  }

  function reset() {
    Object.assign(state, idle);
    needle = liquid = extension = coilPhase = 0;
    focusOrgan(null);
    update(0, 0);
  }

  function lensWorld(name, out) {
    if (name === 'lighthouse' && moe.visible && moe.scale.x > 0.1) return towerLens.getWorldPosition(out);
    if (name === 'airship' && rag.visible && rag.scale.x > 0.1) return archiveLens.getWorldPosition(out);
    return null;
  }

  function organWorld(index, out) {
    const point = focusPoints.get(CABINS[index + 1]);
    if (!point) return null;
    const [parent, x, y, z] = point;
    return parent.localToWorld(out.set(x, y, z));
  }

  const screenPoints = [
    [torso, ...castleMounts.face, 1],
    [dial, 0, 0, 0.27, 1],
    [rag, 0, 0.16, 0.62, 0],
    [coil, 0, 0.13, -1.32, -1],
    [arms, 3.26, -0.15, 1.12, 0],
    [moe, 0, 2.22, 0.50, 0],
  ];
  return {
    setInstalledOrgans, focusOrgan, setOrganTelemetry, update, reset, lensWorld, organWorld, screenPoints,
    get focusedGroup() { return focusGlow.visible ? focusGlow.parent : null; },
  };
}

const GUDU_EXPRESSIONS = {
  // Lid relaxation, brow tilt, mouth width, mouth height, cheek size, heat, outer hue, mid hue, core hue.
  idle: [0.92, 0.08, 0.78, 0.50, 0.92, 1.00, 0xe84a18, 0xff8a22, 0xffb636],
  curious: [1.18, -0.26, 0.58, 0.90, 0.90, 1.10, 0xee521a, 0xff9828, 0xffc242],
  happy: [0.36, 0.25, 1.06, 0.84, 1.24, 1.24, 0xf2581c, 0xffa42c, 0xffca4c],
  hiccup: [0.62, -0.52, 1.20, 1.32, 1.38, 0.68, 0x6b326e, 0xb8628a, 0xe5b2cc],
  nervous: [0.58, 0.58, 0.48, 0.50, 0.84, 0.72, 0xd8441e, 0xf27e30, 0xffba52],
  proud: [0.82, -0.42, 0.94, 0.68, 1.14, 1.18, 0xec4e18, 0xff9e28, 0xffc648],
};
const GUDU_TUTOR_POSES = new Set(['idle', 'greet', 'explain', 'point', 'cheer', 'think']);
const beatWings = beat => beat?.index === 10 ? smoothstep(beat.seconds, 0.38, 2.75) : 0;

function makeHearthBedMaterial() {
  const uniforms = {
    uTime: { value: 0 },
    uHeat: { value: 0.85 },
  };
  const mat = std(0xffffff, {
    vertexColors: true,
    roughness: 0.76,
    metalness: 0.18,
  });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uHeat = uniforms.uHeat;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vHearthPos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvHearthPos = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;\nuniform float uHeat;\nvarying vec3 vHearthPos;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float coalGlow = clamp((vColor.r - vColor.b * 1.45) * 1.75, 0.0, 1.0);
        float pulse = 0.82 + 0.22 * sin(uTime * 3.4 + vHearthPos.x * 10.2 + vHearthPos.z * 8.2);
        vec3 emberTone = mix(vec3(0.46, 0.09, 0.015), vec3(0.82, 0.32, 0.065), coalGlow);
        totalEmissiveRadiance += emberTone * (coalGlow * coalGlow * pulse * (0.24 + 0.30 * uHeat));
      `);
  };
  mat.customProgramCacheKey = () => 'gudu-hearth-bed-v7-calm';
  return { mat, uniforms };
}

const flameNoise = `
  float hash31(vec3 p) {
    p = fract(p * 0.3183099 + 0.1) * 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }
  float vnoise(vec3 x) {
    vec3 i = floor(x), f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash31(i), hash31(i + vec3(1,0,0)), f.x),
          mix(hash31(i + vec3(0,1,0)), hash31(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash31(i + vec3(0,0,1)), hash31(i + vec3(1,0,1)), f.x),
          mix(hash31(i + vec3(0,1,1)), hash31(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  float fbm3(vec3 p) {
    return 0.55 * vnoise(p) + 0.30 * vnoise(p * 2.07 + vec3(1.3, -2.7, 0.8))
         + 0.15 * vnoise(p * 4.19 - vec3(0.7, 1.9, -1.2));
  }
`;

function makeGuduVolumetricFlameMaterial({ alpha, speed, amp, outer, mid, hot, phase = 0 }) {
  const uniforms = {
    uTime: { value: 0 }, uPower: { value: 1 }, uSpeed: { value: speed }, uAmp: { value: amp },
    uLayerAlpha: { value: alpha }, uPhase: { value: phase },
    uColorOuterCoral: { value: new THREE.Color(outer) }, uColorMidAmber: { value: new THREE.Color(mid) },
    uColorHotCore: { value: new THREE.Color(hot) }, uColorRimGlow: { value: new THREE.Color(0xff6a1a) },
  };
  const varyings = `
    uniform float uTime, uSpeed, uPower, uPhase;
    varying vec3 vSculpt, vNormalView, vViewDir, vLocalPos;
    varying float vFade;
    ${flameNoise}
  `;
  const mat = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, toneMapped: true,
    vertexShader: `
      attribute vec3 color; // Height, helical ridge, thickness.
      uniform float uAmp;
      ${varyings}
      void main() {
        float h = color.r;
        vSculpt = color;
        vLocalPos = position;
        vec3 flow = position * 2.85 - vec3(uPhase, uTime * uSpeed, 0.0);
        float n1 = fbm3(flow) * 2.0 - 1.0;
        float n2 = fbm3(flow * 1.6 + vec3(4.2, -uTime * uSpeed * 0.45, 2.1)) * 2.0 - 1.0;
        float rise = pow(smoothstep(0.04, 0.88, h), 1.45);
        vec3 sway = vec3(sin(uTime * uSpeed * 0.68 + h * 4.6 + position.x * 2.4) * 1.7 + 0.65 * n2,
                         2.6 * max(0.0, n1),
                         cos(uTime * uSpeed * 0.54 + h * 3.8));
        vec3 p = position + uAmp * (sway * rise + normal * n1 * (0.18 + 0.82 * rise)) * clamp(uPower, 0.65, 1.35);
        vec3 n = normal;
        vFade = 1.0;
        #ifdef USE_INSTANCING
          p = (instanceMatrix * vec4(p, 1.0)).xyz;
          n = mat3(instanceMatrix) * n;
          vFade = smoothstep(0.01, 0.50, length(instanceMatrix[0].xyz));
        #endif
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vNormalView = normalize(normalMatrix * n);
        vViewDir = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform float uLayerAlpha;
      uniform vec3 uColorHotCore, uColorMidAmber, uColorOuterCoral, uColorRimGlow;
      ${varyings}
      void main() {
        float h = vSculpt.r;
        float ndv = clamp(dot(normalize(vNormalView), normalize(vViewDir)), 0.0, 1.0);
        float fresnel = pow(1.0 - ndv, 2.2);
        vec3 flow = vLocalPos * vec3(6.4, 3.8, 6.4) - vec3(uPhase, uTime * uSpeed * 1.25, 0.0);
        float tendril = fbm3(flow);
        float heat = (1.0 - h * 0.76) * 0.62 + ndv * 0.44 +
                     (tendril - 0.5) * 0.44 + (vSculpt.g - 0.5) * 0.13 + vSculpt.b * 0.045 - 0.065;
        vec3 col = mix(uColorOuterCoral, uColorMidAmber, smoothstep(0.30, 0.48, heat));
        col = mix(col, uColorHotCore, smoothstep(0.66, 0.84, heat));
        col += uColorRimGlow * fresnel * 0.38 * (1.0 - h * 0.45);
        col *= 0.90 + 0.14 * clamp(uPower, 0.65, 1.30);
        float edge = smoothstep(0.025, 0.36, ndv + (tendril - 0.42) * 0.28 + (1.0 - h) * 0.16);
        float tip = 1.0 - smoothstep(0.76, 1.03, h + (0.48 - tendril) * 0.26);
        gl_FragColor = vec4(min(col, vec3(1.18)), clamp(uLayerAlpha * edge * tip * vFade, 0.0, 1.0));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  mat.userData.tcAtmosphere = true;
  return { mat, uniforms };
}

function guduInk(center, edge = center, opacity = 1) {
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: opacity === 1, toneMapped: true,
    uniforms: {
      center: { value: new THREE.Color(center) }, edge: { value: new THREE.Color(edge) }, strength: { value: opacity },
    },
    vertexShader: `
      varying float front;
      void main() {
        front = max(0.0, normal.z);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying float front;
      uniform vec3 center, edge;
      uniform float strength;
      void main() {
        float t = smoothstep(0.0, 0.95, front);
        vec3 rgb = clamp(mix(edge, center, t), vec3(0.02), vec3(0.96));
        gl_FragColor = vec4(rgb, strength < 1.0 ? strength * t * t : 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  mat.userData.tcAtmosphere = true;
  mat.userData.tcSkipGeometry = true;
  return mat;
}

function buildGudu(torso, stepFx, steamPlume) {
  const guduAssets = getGuduGeometries();
  const root = new THREE.Group();
  root.position.fromArray(castleMounts.face);
  root.name = 'gudu-hearth';
  torso.add(root);

  const hearthArch = bindMetallicIBL(new THREE.Mesh(guduAssets.hearthArch, machineryMaterial()), machineryMaterial());
  hearthArch.name = 'gudu-hearth-arch';
  hearthArch.layers.enable(1);
  hearthArch.castShadow = hearthArch.receiveShadow = true;
  root.add(hearthArch);

  // 1. Cast-Iron Hearth Grate + Cracked Charred Oak Logs + Warm Subdued Coals
  const hearthBedSpec = makeHearthBedMaterial();
  const hearthBedMesh = new THREE.Mesh(guduAssets.hearthBed, hearthBedSpec.mat);
  hearthBedMesh.name = 'gudu-hearth-bed';
  hearthBedMesh.position.set(0, -0.55, -0.22);
  hearthBedMesh.scale.set(1.06, 1.08, 1.05);
  hearthBedMesh.receiveShadow = true;
  hearthBedMesh.layers.enable(1);
  root.add(hearthBedMesh);

  // The lower pole rests cozily above the crossed oak logs. The three surfaces are composited inside out.
  const bodyAnchor = new THREE.Group();
  bodyAnchor.position.set(0, 0.10, -0.09);
  root.add(bodyAnchor);
  const mantleSpec = makeGuduVolumetricFlameMaterial({
    alpha: 0.76, speed: 2.5, amp: 0.035, outer: 0xe8340e, mid: 0xff7418, hot: 0xffbd43,
  });
  const coreSpec = makeGuduVolumetricFlameMaterial({
    alpha: 0.85, speed: 3.1, amp: 0.021, phase: 2.6, outer: 0xff7418, mid: 0xffaa29, hot: 0xffe68a,
  });
  const heartSpec = makeGuduVolumetricFlameMaterial({
    alpha: 0.95, speed: 3.4, amp: 0.014, phase: 4.1, outer: 0xffb544, mid: 0xffce60, hot: 0xfff5be,
  });
  const handSpec = makeGuduVolumetricFlameMaterial({
    alpha: 0.88, speed: 2.1, amp: 0.008, outer: 0xf05216, mid: 0xff962b, hot: 0xffd876,
  });
  const wispSpec = makeGuduVolumetricFlameMaterial({
    alpha: 0.68, speed: 3.4, amp: 0.013, outer: 0xf13f11, mid: 0xff941e, hot: 0xffcf54,
  });
  wispSpec.mat.blending = THREE.AdditiveBlending;
  wispSpec.mat.depthWrite = false;
  const flame = (key, spec, order, parent = bodyAnchor) => {
    const mesh = new THREE.Mesh(guduAssets[key], spec.mat);
    mesh.name = key;
    mesh.renderOrder = order;
    mesh.layers.enable(1);
    parent.add(mesh);
    return mesh;
  };
  const innerHeart = flame('flameHeart', heartSpec, 1);
  const coreFlame = flame('flameCore', coreSpec, 2);
  const mantleFlame = flame('flameMantle', mantleSpec, 3);
  mantleFlame.position.z = -0.014;
  innerHeart.position.z = 0.072;
  coreFlame.position.z = 0.038;
  const wisps = new THREE.InstancedMesh(guduAssets.flameWisp, wispSpec.mat, 20);
  wisps.name = 'flameWisp';
  wisps.renderOrder = 1;
  wisps.frustumCulled = false;
  wisps.layers.enable(1);
  wisps.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  bodyAnchor.add(wisps);

  const externalGuduSlot = new THREE.Group();
  externalGuduSlot.name = 'gudu-external-teardrop-slot';
  externalGuduSlot.position.set(0, -0.24, -0.15);
  externalGuduSlot.visible = false;
  bodyAnchor.add(externalGuduSlot);
  let externalGuduCtrl = null;

  // A curved ribbon of flame between each shoulder and palm, in unit-length wrist space.
  const path = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(), new THREE.Vector3(0.13, 0.47, 0), new THREE.Vector3(0, 1, 0),
  );
  const wristGeometry = new THREE.TubeGeometry(path, 12, 0.035, 10, false);
  const wristPos = wristGeometry.attributes.position;
  const wristColors = [];
  for (let i = 0; i < wristPos.count; i++) {
    const u = wristGeometry.attributes.uv.getX(i);
    const center = path.getPointAt(u);
    const p = new THREE.Vector3().fromBufferAttribute(wristPos, i);
    p.lerp(center, 0.26 * Math.sin(u * Math.PI) - 0.56 * (1 - u) ** 4);
    wristPos.setXYZ(i, p.x, p.y, p.z);
    wristColors.push(0.30 + u * 0.12, 0.35, 0.65);
  }
  wristGeometry.setAttribute('color', new THREE.Float32BufferAttribute(wristColors, 3));
  const hands = [-1, 1].map(side => {
    const pivot = new THREE.Group();
    pivot.name = side < 0 ? 'gudu-hand-left' : 'gudu-hand-right';
    bodyAnchor.add(pivot);
    flame(side < 0 ? 'leftHand' : 'rightHand', handSpec, 4, pivot);
    const stem = new THREE.Mesh(wristGeometry, handSpec.mat);
    stem.renderOrder = 3;
    stem.layers.enable(1);
    bodyAnchor.add(stem);
    return { side, pivot, stem, origin: new THREE.Vector3(side * 0.354, -0.099, 0.146) };
  });
  const wristEnd = new THREE.Vector3(), wristAxis = new THREE.Vector3();
  const outward = new THREE.Vector3(), binormal = new THREE.Vector3(), bend = new THREE.Matrix4();

  const face = new THREE.Group();
  face.name = 'gudu-face';
  face.position.set(0, 0, 0.068);
  bodyAnchor.add(face);

  const cream = guduInk(0xfffdf4, 0xffd9a0);
  const ink = guduInk(0x240d0a);
  const irisMat = guduInk(0xff9e22, 0xa44912);
  const highlight = guduInk(0xffffff);
  const lidMat = guduInk(0xf88d2f, 0xdf461a);
  const browMat = guduInk(0xff9827, 0xd93810);
  const mouthRed = guduInk(0x581012, 0x391014);
  const tongueMat = guduInk(0xff9264, 0xff5351);
  const blushMat = guduInk(0xff5647, 0xff4d38, 0.44);
  const bead = new THREE.SphereGeometry(1, 18, 10);
  const dome = new THREE.SphereGeometry(1, 16, 10, 0, Math.PI); // Positive Z hemisphere.
  const part = (name, geo, mat, parent, x, y, z, sx = 1, sy = 1, sz = 1, order = 8) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = name;
    mesh.position.set(x, y, z);
    mesh.scale.set(sx, sy, sz);
    mesh.renderOrder = order;
    mesh.layers.enable(1);
    parent.add(mesh);
    return mesh;
  };

  const eyes = [-1, 1].map(side => {
    const socket = new THREE.Group();
    socket.name = side < 0 ? 'gudu-eye-left' : 'gudu-eye-right';
    socket.position.set(side * 0.19, 0.080, 0.35);
    socket.rotation.y = side * 0.24435;
    face.add(socket);
    const eye = new THREE.Group();
    eye.name = 'gudu-eye-open';
    socket.add(eye);
    part('eyeLiner', guduAssets.eyeLiner, ink, eye, 0, 0, 0.008);
    part('eyeSclera', guduAssets.eyeSclera, cream, eye, 0, 0, 0);
    const iris = new THREE.Group();
    eye.add(iris);
    part('amberIris', bead, irisMat, iris, 0, 0, 0.040, 0.051, 0.052, 0.016);
    part('obsidianPupil', bead, ink, iris, 0, 0, 0.052, 0.043, 0.044, 0.010);
    part('catchlight-main', bead, highlight, iris, -0.017, 0.017, 0.061, 0.014, 0.014, 0.005);
    part('catchlight-small', bead, highlight, iris, 0.017, -0.017, 0.061, 0.006, 0.006, 0.004);

    const hinge = new THREE.Group();
    hinge.scale.set(0.136, 0.151, 0.079);
    socket.add(hinge);
    const lid = part('upperEyelid', guduAssets.upperEyelid, lidMat, hinge, 0, 0, 0);
    const happy = part('happyEyeArc', guduAssets.happyEyeArc, ink, socket, 0, 0, 0.018);
    happy.visible = false;
    const lash = part('sleepingLash', guduAssets.happyEyeArc, ink, socket, 0, -0.047, 0.083, 0.93, 0.61, 0.44);
    lash.rotation.z = Math.PI;
    lash.visible = false;

    const brow = part('flameBrows', guduAssets.happyEyeArc, browMat, socket, 0.016 * side, 0.181, -0.026, 0.80, 0.74, 0.65);
    const cheek = part('cheekBlushes', dome, blushMat, socket, 0.072 * side, -0.204, -0.008, 0.092, 0.048, 0.032, 7);
    return { side, socket, eye, iris, brow, lid, happy, lash, cheek };
  });

  const mouth = new THREE.Group();
  mouth.name = 'gudu-mouth';
  mouth.position.set(0, -0.143, 0.353);
  face.add(mouth);
  const smileShape = new THREE.Shape();
  smileShape.moveTo(-0.92, 0.48);
  smileShape.quadraticCurveTo(0.0, -0.23, 0.92, 0.48);
  smileShape.bezierCurveTo(0.65, -0.86, -0.65, -0.86, -0.92, 0.48);
  const smile = part('smile', new THREE.ShapeGeometry(smileShape, 24), ink, mouth, 0, 0, 0.018);
  const open = part('mouthCavity', bead, mouthRed, mouth, 0, 0, 0, 0.88, 0.85, 0.035);
  const tongueShape = new THREE.Shape();
  tongueShape.moveTo(0, -0.42);
  tongueShape.bezierCurveTo(-0.92, -0.07, -0.53, 0.72, 0, 0.36);
  tongueShape.bezierCurveTo(0.49, 0.74, 0.88, -0.05, 0, -0.42);
  const tongueGeo = new THREE.ExtrudeGeometry(tongueShape, {
    depth: 0.04, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.03, bevelSegments: 3, curveSegments: 18,
  });
  const innerTongue = part('flameTongue', tongueGeo, tongueMat, mouth, 0, -0.32, 0.032, 0.78, 0.67, 0.19);

  // 4. 18 Spiraling Rising Hearth Ember Sparks inside the brick chamber
  const EMBER_SPARKS = 18;
  const sparkGeo = new THREE.IcosahedronGeometry(0.009, 1);
  const sparkMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: true, transparent: true, opacity: 0.73, depthWrite: false });
  const embers = new THREE.InstancedMesh(sparkGeo, sparkMat, EMBER_SPARKS);
  embers.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  embers.name = 'gudu-hearth-embers';
  embers.renderOrder = 4;
  embers.layers.enable(1);
  bodyAnchor.add(embers);
  const emberPose = new THREE.Object3D();
  const emberColor = new THREE.Color();

  // 5. Hiccup 3D Cloud Clusters using cloudPuffB mesh
  const hiccupClouds = [0, 1, 2].map(i => {
    const mat = std(0x322035, {
      roughness: 0.88, metalness: 0.04, transparent: true, depthWrite: false,
      emissive: 0x3b1824, emissiveIntensity: 0.32,
    });
    const m = new THREE.Mesh(guduAssets.cloudPuffB, mat);
    m.name = 'gudu-hiccup-soot-' + i;
    m.visible = false;
    root.add(m);
    return m;
  });

  // Gentle warm hearth back-glow tucked behind Gudu so it never washes out Gudu's obsidian eyes
  const glow = makeGlowSprite(0xff8a36, 2.5, 0);
  glow.position.set(0, 0.02, -0.22);
  glow.renderOrder = 0;
  root.add(glow);

  // Controlled warm-amber PointLight positioned outside the hearth arch to illuminate brass lip & foredeck without overexposing interior
  const furnaceLight = new THREE.PointLight(0xff8a3c, 18, 22, 2);
  furnaceLight.name = 'gudu-furnace-light';
  furnaceLight.position.set(0, 0.08, 0.78);
  root.add(furnaceLight);

  const warmColor = new THREE.Color(0xff8a3c);
  const litColor = new THREE.Color(0xff8a3c);
  const appliedColor = new THREE.Color(0xff8a3c);
  const tempCool = new THREE.Color(0x88adff);
  const tempHot = new THREE.Color(0xff3e14);
  const innerHot = new THREE.Color(0xffc966);
  const emotionLight = new THREE.Color();
  const worldBurstOrigin = new THREE.Vector3();

  let mood = 'idle';
  let tutorPose = 'idle';
  let start = 0;
  let lastTime = 0;
  let temperature = 0.70;
  let hiccupSparkFired = false;
  let voiceOpenTarget = 0;
  let voiceOpenCur = 0;

  function setGuduVoiceOpen(open01 = 0) {
    voiceOpenTarget = clamp(Number(open01) || 0, 0, 1);
  }

  function mountExternalGuduMesh(guduInput) {
    while (externalGuduSlot.children.length > 0) {
      externalGuduSlot.remove(externalGuduSlot.children[0]);
    }
    externalGuduCtrl = null;
    const meshNode = guduInput?.isObject3D
      ? guduInput
      : (guduInput?.root || guduInput?.scene || null);
    if (!meshNode || !meshNode.isObject3D) {
      externalGuduSlot.visible = false;
      return false;
    }
    externalGuduCtrl = guduInput && !guduInput.isObject3D
      ? guduInput
      : (meshNode.userData?.guduController || null);
    meshNode.traverse(c => {
      if (c.isMesh) {
        c.renderOrder = 1;
        c.castShadow = false;
        c.receiveShadow = false;
        c.layers.enable(1);
        if (c.material) {
          const cloned = c.material.clone();
          cloned.transparent = true;
          cloned.depthWrite = false;
          cloned.opacity = Math.min(cloned.opacity ?? 0.34, 0.34);
          if (cloned.emissive) {
            cloned.emissive.setHex(0xff8a24);
            cloned.emissiveIntensity = Math.max(cloned.emissiveIntensity ?? 0, 0.42);
          }
          cloned.userData = { ...(c.material.userData || {}), tcSkipGeometry: true };
          c.material = cloned;
        }
      }
    });
    externalGuduSlot.add(meshNode);
    externalGuduSlot.visible = true;
    return true;
  }

  // Smoothed tutor hand & body pose channels
  const handCur = {
    lx: -0.46, ly: -0.14, lz: 0.28, lrx: 0.18, lry: 0.15, lrz: 0.35,
    rx: 0.46, ry: -0.14, rz: 0.28, rrx: 0.18, rry: -0.15, rrz: -0.35,
    leanX: 0, leanZ: 0, hopY: 0,
  };

  function setGuduTutorPose(pose = 'idle') {
    const next = GUDU_TUTOR_POSES.has(pose) ? pose : 'idle';
    tutorPose = next;
  }

  function getGuduTutorPose() {
    return tutorPose;
  }

  function setGuduMood(name) {
    if (!Object.hasOwn(GUDU_EXPRESSIONS, name)) return;
    if (mood === name && (name !== 'hiccup' || lastTime - start < 1.35)) return;
    start = lastTime;
    mood = name;
    if (name === 'hiccup') {
      hiccupSparkFired = false;
      steamPlume?.triggerSoot(1.0);
    }
  }

  function setTemperatureMood(value = 0.7) {
    temperature = clamp(Number.isFinite(value) ? value : 0.7, 0.1, 1.8);
    litColor.copy(warmColor);
    if (temperature < 0.7) litColor.lerp(tempCool, (0.7 - temperature) / 0.6);
    else litColor.lerp(tempHot, (temperature - 0.7) / 1.1);
    appliedColor.copy(litColor);
    furnaceLight.color.copy(litColor);
  }

  function expression(beat) {
    const t = beat?.seconds ?? lastTime - start;
    if (!beat) return mood;
    switch (beat.index) {
      case 3: return t < 1.35 ? 'idle' : 'curious';
      case 4: return t < 2.35 ? 'curious' : 'happy';
      case 5: return 'hiccup';
      case 7: return t < 1.05 ? 'curious' : 'happy';
      case 8: return 'proud';
      case 9: return 'nervous';
      case 10: return 'proud';
      default: return 'idle';
    }
  }

  function sag(time, beat) {
    if (expression(beat) !== 'hiccup') return 0;
    const t = beat ? beat.seconds - 0.47 : time - start;
    return smoothstep(t, 0.04, 0.23) * (1 - smoothstep(t, 0.49, 1.14));
  }

  function computeTutorTargets(time, breath) {
    const floatL = 0.012 * Math.sin(time * 3.8 + 0.6);
    const floatR = 0.012 * Math.sin(time * 3.8 + 2.4);
    switch (tutorPose) {
      case 'greet': {
        const wave = Math.sin(time * 9.4);
        return {
          lx: -0.45, ly: -0.14 + floatL, lz: 0.24, lrx: 0.20, lry: 0.22, lrz: 0.44,
          rx: 0.52 + 0.05 * wave, ry: 0.28 + 0.03 * Math.abs(wave), rz: 0.46,
          rrx: 0.16, rry: -0.22, rrz: -0.46 + 0.42 * wave,
          leanX: 0.03, leanZ: -0.07, hopY: 0.02 * Math.abs(wave),
        };
      }
      case 'explain': {
        const beatL = Math.sin(time * 5.4);
        const beatR = Math.sin(time * 5.4 + 1.4);
        return {
          lx: -0.55, ly: 0.02 + 0.045 * beatL, lz: 0.48, lrx: 0.42, lry: 0.35, lrz: 0.66 + 0.12 * beatL,
          rx: 0.55, ry: 0.02 + 0.045 * beatR, rz: 0.48, rrx: 0.42, rry: -0.35, rrz: -0.66 - 0.12 * beatR,
          leanX: 0.05, leanZ: 0.03 * beatL, hopY: 0.015 * Math.sin(time * 5.4),
        };
      }
      case 'point': {
        const jab = Math.sin(time * 6.2);
        return {
          lx: -0.58, ly: -0.18 + floatL, lz: 0.26, lrx: 0.22, lry: 0.30, lrz: 0.52,
          rx: 0.46, ry: 0.15 + 0.02 * jab, rz: 0.74 + 0.065 * jab,
          rrx: 1.18, rry: -0.12, rrz: -0.12,
          leanX: 0.08, leanZ: -0.05, hopY: 0.01,
        };
      }
      case 'cheer': {
        const bounce = Math.abs(Math.sin(time * 7.8));
        const pump = Math.sin(time * 10.6);
        return {
          lx: -0.48, ly: 0.34 + 0.06 * bounce, lz: 0.38, lrx: 0.14, lry: 0.18, lrz: 0.36 + 0.20 * pump,
          rx: 0.48, ry: 0.34 + 0.06 * bounce, rz: 0.38, rrx: 0.14, rry: -0.18, rrz: -0.36 - 0.20 * pump,
          leanX: -0.04, leanZ: 0.05 * pump, hopY: 0.12 * bounce,
        };
      }
      case 'think': {
        const nod = Math.sin(time * 2.6);
        return {
          lx: -0.30, ly: -0.32, lz: 0.46, lrx: 0.32, lry: 0.45, lrz: -1.08,
          rx: 0.22, ry: -0.20 + 0.015 * nod, rz: 0.54, rrx: -0.24, rry: -0.30, rrz: 0.46,
          leanX: 0.04, leanZ: 0.08 + 0.02 * nod, hopY: 0,
        };
      }
      default:
        return {
          lx: -0.46, ly: -0.14 + floatL, lz: 0.28, lrx: -0.36, lry: 0.26, lrz: -2.82 + 0.07 * breath,
          rx: 0.46, ry: -0.14 + floatR, rz: 0.28, rrx: -0.36, rry: -0.26, rrz: 2.82 - 0.07 * breath,
          leanX: 0, leanZ: 0, hopY: 0,
        };
    }
  }

  function update(dt, time, heat, beat) {
    lastTime = time;
    let name = expression(beat);
    if (!beat && name === 'idle') {
      if (tutorPose === 'cheer') name = 'happy';
      else if (tutorPose === 'think' || tutorPose === 'point') name = 'curious';
      else if (tutorPose === 'greet') name = 'proud';
    }
    const [eyeH, tilt, mouthW, mouthH, cheekSize, power, outerHex, midHex, coreHex] = GUDU_EXPRESSIONS[name];
    const t = beat?.seconds ?? time - start;
    const hic = name === 'hiccup' ? t - (beat ? 0.47 : 0) : -1;
    const gulp = smoothstep(hic, 0, 0.19) * (1 - smoothstep(hic, 0.22, 0.50));
    const asleep = beat?.index === 3 ? 1 - smoothstep(t, 0.35, 1.44) : 0;
    const yawn = beat?.index === 3 ? smoothstep(t, 0.66, 1.22) * (1 - smoothstep(t, 1.57, 2.35)) : 0;
    const catching = beat?.index === 4 ? smoothstep(t, 0.78, 1.78) * (1 - smoothstep(t, 2.09, 2.55)) : 0;
    const anticipation = Math.max(yawn, catching, gulp);

    if (name === 'hiccup' && hic > 0.22 && hic < 0.65 && !hiccupSparkFired && !beat) {
      hiccupSparkFired = true;
      root.localToWorld(worldBurstOrigin.set(0, -0.05, 0.18));
      stepFx.burst(worldBurstOrigin, [0xffb84d, 0xff621f, 0xffe999], 16, {
        style: 'spark', speed: 3.6, up: 1.4, life: 0.78, gravity: -3.2, size: 0.46,
      });
      stepFx.burst(worldBurstOrigin, [0x3d2842, 0x563859, 0x281b2e], 8, {
        style: 'soot', speed: 2.1, up: 1.2, life: 0.95, gravity: 0.45, size: 0.75,
      });
    }

    const clock = time * 0.247 + 0.113 * Math.sin(time * 0.39) + 0.14;
    const phase = clock - Math.floor(clock);
    const blink = smoothstep(Math.min(phase, 1 - phase), 0.004, 0.026);
    const shy = name === 'nervous' ? 0.80 : 1.0;

    // Keep the coals and three translucent layers in phase.
    hearthBedSpec.uniforms.uTime.value = time;
    hearthBedSpec.uniforms.uHeat.value = clamp(0.45 + 0.55 * heat, 0.25, 1.35) * (1 - 0.35 * asleep);

    const activePower = power * (1 - 0.38 * asleep) * (tutorPose === 'cheer' ? 1.12 : 1.0);
    for (const spec of [mantleSpec, coreSpec, heartSpec, handSpec, wispSpec]) {
      spec.uniforms.uTime.value = time;
      spec.uniforms.uPower.value = activePower;
    }
    const mantle = mantleSpec.uniforms, core = coreSpec.uniforms, heart = heartSpec.uniforms;
    mantle.uColorOuterCoral.value.setHex(name === 'hiccup' ? outerHex : 0xe8340e);
    mantle.uColorMidAmber.value.setHex(outerHex).lerp(emotionLight.setHex(midHex), 0.32);
    mantle.uColorHotCore.value.setHex(coreHex);
    core.uColorOuterCoral.value.setHex(outerHex);
    core.uColorMidAmber.value.setHex(midHex);
    core.uColorHotCore.value.setHex(coreHex).lerp(innerHot, 0.4);
    heart.uColorOuterCoral.value.setHex(coreHex);
    heart.uColorHotCore.value.setHex(name === 'hiccup' ? 0xf5dce8 : 0xfff5be);
    handSpec.uniforms.uColorOuterCoral.value.setHex(outerHex);
    handSpec.uniforms.uColorMidAmber.value.setHex(midHex);
    if (name === 'idle') {
      const cool = clamp((0.7 - temperature) / 0.6, 0, 1);
      const hot = clamp((temperature - 0.7) / 1.1, 0, 1);
      mantle.uColorOuterCoral.value.lerp(tempCool, 0.75 * cool).lerp(tempHot, 0.65 * hot);
      mantle.uColorMidAmber.value.lerp(tempCool, 0.55 * cool);
      core.uColorMidAmber.value.lerp(tempCool, 0.45 * cool);
      core.uColorHotCore.value.lerp(innerHot, 0.45 * hot);
      handSpec.uniforms.uColorOuterCoral.value.lerp(tempCool, 0.65 * cool);
    }

    const breath = 1 + 0.025 * Math.sin(time * 5.2) + 0.012 * Math.sin(time * 11.1);
    const tutorTarget = computeTutorTargets(time, breath);
    const blend = (dt > 0 && dt < 0.25) ? (1 - Math.exp(-dt * 14)) : 1.0;
    for (const k of Object.keys(handCur)) {
      const diff = tutorTarget[k] - handCur[k];
      const delta = k.endsWith('rz') ? Math.atan2(Math.sin(diff), Math.cos(diff)) : diff;
      handCur[k] += delta * blend;
    }

    const stretchY = shy * breath * (0.95 + 0.06 * power) * (1 - asleep * 0.16) * (1 - 0.08 * gulp);
    const squashX = shy * (1 + 0.10 * gulp) / Math.sqrt(Math.max(0.75, stretchY / Math.max(0.5, shy)));
    mantleFlame.scale.set(squashX, stretchY, squashX * 0.96);
    coreFlame.scale.set(squashX, stretchY * (1 - asleep * 0.15), squashX * 0.96);
    innerHeart.scale.set(squashX, stretchY * (1 - asleep * 0.20), squashX * 0.96);
    if (externalGuduSlot.visible) {
      externalGuduSlot.scale.set(squashX * 0.64, stretchY * 0.64, squashX * 0.60);
      if (externalGuduCtrl && typeof externalGuduCtrl.update === 'function') {
        externalGuduCtrl.update(dt, time, heat, voiceOpenCur);
      }
    }
    bodyAnchor.position.y = 0.10 + handCur.hopY + 0.34 * (stretchY - 1);
    bodyAnchor.rotation.x = handCur.leanX;
    bodyAnchor.rotation.z = handCur.leanZ
      + (name === 'curious' ? -0.08 : name === 'proud' ? 0.05 : 0)
      + (name === 'nervous' ? 0.042 * Math.sin(time * 21) : 0.020 * Math.sin(time * 2.6));

    for (const { side, pivot, stem, origin } of hands) {
      if (side < 0) {
        pivot.position.set(handCur.lx, handCur.ly, handCur.lz);
        pivot.rotation.set(handCur.lrx, handCur.lry, handCur.lrz);
      } else {
        pivot.position.set(handCur.rx, handCur.ry, handCur.rz);
        pivot.rotation.set(handCur.rrx, handCur.rry, handCur.rrz);
      }
      pivot.position.multiplyScalar(shy);
      pivot.scale.setScalar(shy * (1 - 0.15 * asleep));
      // Fit a tapered flame stem from inside the shoulder to the moving palm.
      wristEnd.set(0, -0.043 * pivot.scale.x, 0).applyQuaternion(pivot.quaternion).add(pivot.position);
      wristAxis.copy(wristEnd).addScaledVector(origin, -shy);
      stem.position.copy(origin).multiplyScalar(shy);
      stem.scale.set(shy, wristAxis.length(), shy);
      wristAxis.normalize();
      outward.set(side, 0.34, 0);
      binormal.crossVectors(outward, wristAxis).normalize();
      outward.crossVectors(wristAxis, binormal);
      stem.quaternion.setFromRotationMatrix(bend.makeBasis(outward, wristAxis, binormal));
    }

    face.scale.setScalar(shy);
    face.position.set(0, -0.035 * asleep - 0.028 * gulp, 0.068);
    const voiceBlend = (dt > 0 && dt < 0.25) ? (1 - Math.exp(-dt * 22)) : 1.0;
    voiceOpenCur += (voiceOpenTarget - voiceOpenCur) * voiceBlend;
    const activeVoice = voiceOpenCur > 0.025;
    const delight = name === 'happy' || tutorPose === 'cheer';
    const closeAmount = clamp(Math.max(1 - blink, asleep, gulp, (0.92 - eyeH) * 0.64), 0, 1);
    for (const { side, socket, eye, iris, brow, lid, happy, lash, cheek } of eyes) {
      socket.position.y = 0.08 + side * (name === 'curious' ? 0.015 : 0);
      socket.rotation.z = -side * 0.16 * tilt;
      eye.visible = !delight;
      happy.visible = delight;
      lid.visible = !delight && closeAmount > 0.001;
      lash.visible = !delight && closeAmount > 0.84;
      cheek.scale.x = 0.092 * cheekSize * (1 + 0.14 * voiceOpenCur);
      // The entire hemisphere turns over the fixed sclera and both lenses.
      lid.rotation.x = Math.PI * (closeAmount - 1);
      iris.position.x = tutorPose === 'point' ? 0.025 : tutorPose === 'think' ? 0.028
        : name === 'curious' ? -0.021 : name === 'nervous' ? 0.019 * Math.sin(time * 9) : -side * 0.012;
      iris.position.y = (tutorPose === 'think' ? 0.027 : name === 'curious' ? -0.005 : -0.019)
        + 0.005 * Math.sin(time * 3.5);
      brow.position.y = 0.177 + 0.011 * eyeH + 0.014 * voiceOpenCur + 0.007 * Math.sin(time * 5.2 + side);
      brow.rotation.z = side * (-0.54 * tilt + 0.05 * Math.sin(time * 4.1));
    }

    const speaking = activeVoice || tutorPose === 'explain' || tutorPose === 'greet' || tutorPose === 'cheer';
    const talkPulse = activeVoice
      ? voiceOpenCur
      : (speaking ? (0.5 + 0.5 * Math.sin(time * 11.2)) * 0.65 : 0);
    open.visible = activeVoice || anticipation > 0.12 || speaking || delight || name === 'curious' || name === 'hiccup' || name === 'nervous';
    innerTongue.visible = open.visible;
    smile.visible = !open.visible;
    innerTongue.position.y = -0.32 + 0.08 * (activeVoice ? voiceOpenCur : (0.5 + 0.5 * Math.sin(time * 12.0)));
    mouth.scale.set(0.135 * mouthW + 0.026 * anticipation + 0.032 * talkPulse,
      0.097 * mouthH + 0.041 * anticipation + 0.068 * talkPulse, 1);
    mouth.position.y = -0.147 - 0.035 * anticipation - 0.016 * talkPulse;

    for (let i = 0; i < wisps.count; i++) {
      const seed = i * 0.6180339887 % 1;
      const age = (time * (0.49 + 0.37 * seed) + i * 0.271) % 1;
      const angle = 6.283 * seed + age * 1.55;
      const r = 0.38 + seed * 0.19 - age * 0.24;
      emberPose.position.set(Math.cos(angle) * r, 0.07 + age * 0.83 + seed * 0.11, Math.sin(angle) * r * 0.42 - 0.08);
      emberPose.rotation.set(0, angle, -0.36 * Math.sin(angle + age * 4.7));
      const size = (0.35 + 0.75 * smoothstep(age, 0, 0.34)) * (1 - smoothstep(age, 0.34, 1));
      emberPose.scale.setScalar(Math.max(0.001, size * (0.45 + 0.55 * seed) * (1 - 0.70 * asleep)));
      emberPose.updateMatrix();
      wisps.setMatrixAt(i, emberPose.matrix);
    }
    wisps.instanceMatrix.needsUpdate = true;

    // Update 18 spiraling rising hearth ember sparks inside the brick chamber
    const sparkRate = 0.62 + 0.44 * activePower + 0.34 * heat;
    for (let i = 0; i < EMBER_SPARKS; i++) {
      const seed = (i * 0.6180339887) % 1;
      const age = ((time * sparkRate * (0.68 + seed * 0.62) + seed * 4.1) % 1 + 1) % 1;
      const spin = (i % 2 === 0 ? 1 : -1) * (2.8 + seed * 1.4);
      const ang = seed * Math.PI * 2 + age * spin;
      const rad = (0.24 + 0.48 * seed) * (1.0 - age * 0.42);
      emberPose.position.set(
        Math.cos(ang) * rad,
        -0.50 + age * (1.42 + 0.28 * activePower),
        Math.sin(ang) * rad * 0.68 - 0.04
      );
      emberPose.rotation.set(age * 5.4 + i, age * 3.8, seed * 6.28);
      const sc = (0.62 + 0.78 * seed) * Math.sin(Math.PI * age) * (asleep > 0.6 ? 0.35 : 1.0);
      emberPose.scale.setScalar(Math.max(0.001, sc));
      emberPose.updateMatrix();
      embers.setMatrixAt(i, emberPose.matrix);
      emberColor.setHex(age < 0.42 ? 0xfff5c0 : age < 0.76 ? 0xffa438 : 0xff4c14);
      embers.setColorAt(i, emberColor);
    }
    embers.instanceMatrix.needsUpdate = true;
    if (embers.instanceColor) embers.instanceColor.needsUpdate = true;

    // Steady warm-orange furnace PointLight with gentle +/-5% intensity breath (zero high-frequency position jitter!)
    if (!furnaceLight.color.equals(appliedColor)) litColor.copy(furnaceLight.color);
    if (name === 'idle') appliedColor.copy(litColor);
    else appliedColor.copy(litColor).lerp(emotionLight.setHex(name === 'hiccup' ? 0x9861aa : midHex), name === 'hiccup' ? 0.88 : 0.38);
    furnaceLight.color.copy(appliedColor);

    const gentleBreath = 1.0 + 0.046 * Math.sin(time * 2.35);
    const brightness = clamp(activePower, 0.45, 1.24) * (1 - 0.50 * asleep) * gentleBreath;
    furnaceLight.intensity = (8.2 + 10.2 * heat) * brightness;
    furnaceLight.position.set(0, 0.08, 0.78);
    glow.material.color.copy(appliedColor);
    glow.material.opacity = 0.048 * brightness;

    hiccupClouds.forEach((mesh, i) => {
      const age = (hic - 0.22 - i * 0.13) / (0.82 + i * 0.08);
      mesh.visible = !beat && age > 0 && age < 1;
      if (!mesh.visible) return;
      const sideDrift = (i - 1) * 0.26 * age + 0.09 * Math.sin(age * 5 + i);
      mesh.position.set(sideDrift, -0.18 + age * 0.92, 0.16 + age * 1.58);
      mesh.scale.setScalar(0.45 + age * 1.25);
      mesh.rotation.set(-age * 0.8, age * 0.6, age * 0.4);
      mesh.material.opacity = Math.pow(1 - age, 0.85) * 0.88;
    });

    return brightness;
  }

  return {
    furnaceLight,
    setTemperatureMood,
    setGuduMood,
    setGuduTutorPose,
    getGuduTutorPose,
    setGuduVoiceOpen,
    mountExternalGuduMesh,
    sag,
    update,
    isHiccup(beat) { return expression(beat) === 'hiccup' ? 1 : 0; },
    getGuduAnchor(out = new THREE.Vector3()) { return face.localToWorld(out.set(0, 0.06, 0.35)); },
    reset() {
      mood = 'idle';
      tutorPose = 'idle';
      start = lastTime = 0;
      hiccupSparkFired = false;
      voiceOpenTarget = voiceOpenCur = 0;
      setTemperatureMood();
      update(0, 0, 0, null);
    },
  };
}

function buildPendulums(torso) {
  // Second-order spring-damper pendulums for the aft triangular crane cargo hook and hanging storm lanterns!
  const pendulums = [];

  function makePendulum(anchorArr, omega, zeta, length) {
    const pivot = new THREE.Group();
    pivot.position.fromArray(anchorArr);
    torso.add(pivot);
    const entry = { pivot, ax: 0, vx: 0, az: 0, vz: 0, omega, zeta, length };
    pendulums.push(entry);
    return pivot;
  }

  if (castleMounts.craneTip) {
    const cranePivot = makePendulum(castleMounts.craneTip, 4.4, 0.22, 1.35);
    cranePivot.name = 'crane-pendulum';
    bakedPart(cranePivot, 'craneHook');
  }

  const lanternGlassMat = new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true, toneMapped: false });
  const hooks = castleMounts.lanternHooks || [[-2.78, 5.72, 2.66], [3.48, 5.02, 2.52]];
  hooks.forEach((pos, idx) => {
    const pivot = makePendulum(pos, 5.6 + idx * 0.5, 0.20, 0.68);
    pivot.name = 'storm-lantern-' + idx;
    bakedPart(pivot, 'lantern');
    bakedPart(pivot, 'lanternCore', lanternGlassMat);
    const halo = makeGlowSprite(0xffbe58, 1.28, 0.62);
    halo.position.y = -0.45;
    pivot.add(halo);
    pendulums[pendulums.length - 1].halo = halo;
  });

  let prevX = 0, prevZ = 0, prevYaw = 0, prevVx = 0, prevVz = 0;
  let ready = false;

  function update(dt, time, group, gaitPhase, stride) {
    const safeDt = clamp(dt, 0, 0.05);
    const gx = group.position.x, gz = group.position.z, yaw = group.rotation.y;
    let driveX = 0, driveZ = 0;
    if (ready && safeDt > 0.0005) {
      const vx = (gx - prevX) / safeDt;
      const vz = (gz - prevZ) / safeDt;
      const axWorld = clamp((vx - prevVx) / safeDt, -18, 18);
      const azWorld = clamp((vz - prevVz) / safeDt, -18, 18);
      const cosY = Math.cos(-yaw), sinY = Math.sin(-yaw);
      const localAx = axWorld * cosY - azWorld * sinY;
      const localAz = axWorld * sinY + azWorld * cosY;
      const yawVel = clamp(Math.atan2(Math.sin(yaw - prevYaw), Math.cos(yaw - prevYaw)) / safeDt, -4, 4);
      driveX = -localAx * 0.42 + yawVel * 1.15;
      driveZ = localAz * 0.42;
      prevVx = vx;
      prevVz = vz;
    } else if (safeDt > 0) {
      ready = true;
    }
    prevX = gx;
    prevZ = gz;
    prevYaw = yaw;

    // Gentle breeze + heavy step cadence excitation
    const stepSway = Math.sin(gaitPhase) * stride * 2.4;
    const windX = Math.sin(time * 1.35) * 0.45 + stepSway;
    const windZ = Math.cos(time * 1.12 + 0.8) * 0.38 + Math.cos(gaitPhase * 2) * stride * 1.5;

    for (let i = 0; i < pendulums.length; i++) {
      const p = pendulums[i];
      if (safeDt > 0) {
        const w2 = p.omega * p.omega;
        const damp = 2 * p.zeta * p.omega;
        const accX = -w2 * p.ax - damp * p.vx + (driveX + windX) / p.length;
        const accZ = -w2 * p.az - damp * p.vz + (driveZ + windZ) / p.length;
        p.vx += accX * safeDt;
        p.vz += accZ * safeDt;
        p.ax = clamp(p.ax + p.vx * safeDt, -0.52, 0.52);
        p.az = clamp(p.az + p.vz * safeDt, -0.52, 0.52);
      } else {
        // Deterministic seekable sway in cinematic mode (dt === 0)
        p.ax = 0.08 * Math.sin(time * 2.1 + i) + 0.11 * stride * Math.sin(gaitPhase + i);
        p.az = 0.07 * Math.cos(time * 1.7 + i) + 0.09 * stride * Math.cos(gaitPhase * 2);
      }
      p.pivot.rotation.z = p.ax;
      p.pivot.rotation.x = p.az;
      if (p.halo) {
        p.halo.material.opacity = 0.56 + 0.11 * Math.sin(time * 4.3 + i * 1.9);
      }
    }
  }

  function reset() {
    ready = false;
    prevVx = prevVz = 0;
    for (const p of pendulums) {
      p.ax = p.vx = p.az = p.vz = 0;
      p.pivot.rotation.set(0, 0, 0);
    }
  }

  return { update, reset };
}

const HIP_Y = 2.18;
const UPPER = 1.38;
const LOWER = 1.48;
const SOLE = 0.18;
const DOWN = new THREE.Vector3(0, -1, 0);
const UP = new THREE.Vector3(0, 1, 0);
const LEG_MOUNTS = [
  [-2.56, -1.66, 0], [2.50, -1.62, 0.5], [-2.53, 1.62, 0.5], [2.51, 1.58, 0],
  [-2.64, 0, 0.5], [2.64, 0, 0],
];
let spillGeometry;
let spillTexture;

function getSpillTexture() {
  if (spillTexture) return spillTexture;
  const size = 64;
  const rgba = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x + 0.5) / size * 2 - 1, v = (y + 0.5) / size * 2 - 1;
      const glow = Math.exp(-3.2 * (u * u + v * v)) * (1 - smoothstep(Math.max(Math.abs(u), Math.abs(v)), 0.73, 1));
      const grid = Math.min(smoothstep(Math.abs(u), 0.008, 0.104), smoothstep(Math.abs(v + 0.18), 0.01, 0.12));
      const at = 4 * (y * size + x);
      rgba.set([255, 255, 255, Math.round(255 * glow * (0.52 + 0.48 * grid))], at);
    }
  }
  spillTexture = new THREE.DataTexture(rgba, size, size);
  spillTexture.magFilter = spillTexture.minFilter = THREE.LinearFilter;
  spillTexture.needsUpdate = true;
  return spillTexture;
}

function buildGait(group, torso, shadow, stepFx) {
  spillGeometry ??= new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const rig = new THREE.Group();
  rig.name = 'ik-leg-rig';
  torso.add(rig);
  const batches = new Map();
  function part(parent, key, x = 0, y = 0, z = 0) {
    if (!batches.has(key)) batches.set(key, { geometry: characterGeometry(key), parts: [] });
    const joint = new THREE.Object3D();
    joint.position.set(x, y, z);
    parent.add(joint);
    batches.get(key).parts.push(joint);
    return joint;
  }

  const legs = LEG_MOUNTS.map(([x, z, phase], index) => {
    const side = Math.sign(x);
    const hip = new THREE.Group(), shin = new THREE.Group(), shoe = new THREE.Group();
    const sole = new THREE.Object3D();
    shoe.name = 'ik-foot-' + index;
    sole.name = 'ik-sole-' + index;
    rig.add(hip, shin, shoe);
    shoe.add(sole);
    sole.position.y = -SOLE;

    part(hip, 'legUpper');
    const sector = part(hip, 'legSector', side * 0.30, -0.06, 0.05);
    part(shin, 'legShin');
    part(shoe, 'legShoe');

    const toes = [[-0.44, 0.19], [0.44, 0.19], [Math.PI, -0.18]].map(([yaw, zOff]) => {
      const toeYaw = new THREE.Group();
      toeYaw.position.set(Math.sin(yaw) * 0.18, -0.01, zOff);
      toeYaw.rotation.y = yaw;
      shoe.add(toeYaw);
      const toeFlex = new THREE.Group();
      toeYaw.add(toeFlex);
      part(toeFlex, 'legToe');
      return toeFlex;
    });

    const hydraulics = [-0.13, 0.13].map(zOffset => ({
      zOffset, barrel: part(rig, 'legBarrel'), gland: part(rig, 'legGland'), rod: part(rig, 'legRod'),
    }));

    return {
      x, z, phase, side, hip, shin, shoe, sole, sector, toes, hydraulics,
      nominal: new THREE.Vector3(), previous: new THREE.Vector3(), from: new THREE.Vector3(),
      to: new THREE.Vector3(), contact: new THREE.Vector3(), kneeWorld: new THREE.Vector3(),
      ground: 0, swing: 1, duration: 0.19, impact: 2, wasSwing: false, steamVentPending: false,
    };
  });

  // One draw per sculpted joint prototype, with independent transforms for the six feet.
  const localPose = new THREE.Matrix4();
  const mat = machineryMaterial();
  for (const [key, batch] of batches) {
    const { geometry, parts } = batch;
    const mesh = bindMetallicIBL(new THREE.InstancedMesh(geometry, mat, parts.length), mat);
    mesh.name = key;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.layers.enable(1);
    rig.add(mesh);
    batch.mesh = mesh;
  }

  const spills = [0, 1].map(() => {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffc46b, map: getSpillTexture(), transparent: true, depthWrite: false,
      blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, toneMapped: false,
    });
    const mesh = new THREE.Mesh(spillGeometry, mat);
    mesh.name = 'window-ground-spill';
    mesh.visible = false;
    group.add(mesh);
    return mesh;
  });

  const root = new THREE.Vector3(), lastRoot = new THREE.Vector3();
  const velocity = new THREE.Vector3(), hipPoint = new THREE.Vector3(), ankle = new THREE.Vector3(), knee = new THREE.Vector3();
  const direction = new THREE.Vector3(), bend = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
  const lug = new THREE.Vector3(), pin = new THREE.Vector3();
  const planeNormal = new THREE.Vector3(), worldPoint = new THREE.Vector3();
  const inverse = new THREE.Matrix4();
  const inverseRotation = new THREE.Quaternion();
  const patchRotation = new THREE.Quaternion();
  const yawQuaternion = new THREE.Quaternion();

  let phase = 0, stanceY = 0, pitch = 0, roll = 0, lastGround = 0, lastYaw = 0, initialized = false;
  let sampler = null;
  let decalsAllowed = true;

  function setGroundDecalsVisible(visible) {
    decalsAllowed = Boolean(visible);
    if (!decalsAllowed) {
      shadow.visible = false;
      spills.forEach((p) => { p.visible = false; });
    }
  }

  function reset() {
    initialized = false;
    phase = stanceY = pitch = roll = lastGround = 0;
    for (const leg of legs) {
      leg.swing = 1;
      leg.impact = 2;
      leg.wasSwing = false;
      leg.steamVentPending = false;
    }
  }

  function setSurfaceSampler(fnOrNull) {
    const next = typeof fnOrNull === 'function' ? fnOrNull : null;
    if (sampler === next) return;
    sampler = next;
    initialized = false;
    stepFx.clear();
  }

  function height(x, z, fallback = root.y) {
    const y = sampler?.(x, z);
    return Number.isFinite(y) ? y : fallback;
  }

  function normalAt(x, z, y, epsilon) {
    const riseX = height(x + epsilon, z, y) - height(x - epsilon, z, y);
    const riseZ = height(x, z + epsilon, y) - height(x, z - epsilon, y);
    return planeNormal.set(-clamp(riseX, -epsilon, epsilon), 2 * epsilon, -clamp(riseZ, -epsilon, epsilon)).normalize();
  }

  function alignPatch(patch, x, z, scaleX, scaleZ) {
    group.localToWorld(worldPoint.set(x, 0, z));
    const y = height(worldPoint.x, worldPoint.z);
    normalAt(worldPoint.x, worldPoint.z, y, 0.22);
    worldPoint.y = y + 0.048;
    group.worldToLocal(patch.position.copy(worldPoint));
    group.getWorldQuaternion(inverseRotation).invert();
    patchRotation.setFromUnitVectors(UP, planeNormal);
    patch.quaternion.copy(inverseRotation).multiply(patchRotation).multiply(yawQuaternion);
    patch.scale.set(scaleX, 1, scaleZ);
  }

  function updateSpill(grounded, windows, heat) {
    if (!decalsAllowed) {
      spills.forEach((patch) => { patch.visible = false; });
      return;
    }
    const offsets = [[-1.35, 2.15, 2.31, 3.04], [1.62, 2.14, 2.66, 3.41]];
    spills.forEach((patch, i) => {
      patch.visible = grounded && (i === 0 || windows > 0.01);
      if (!patch.visible) return;
      alignPatch(patch, ...offsets[i]);
      patch.material.opacity = clamp((i ? windows * 0.13 : 0.16 + windows * 0.051) * heat, 0, 0.70);
    });
  }

  function aim(partMesh, from, to, nominal) {
    direction.subVectors(to, from);
    const length = direction.length();
    partMesh.position.copy(from);
    if (length > 0.00001) partMesh.quaternion.setFromUnitVectors(DOWN, direction.multiplyScalar(1 / length));
    partMesh.scale.y = length / nominal;
  }

  function pistonLink(partMesh, from, to, radius, t0, t1) {
    a.copy(from).lerp(to, t0);
    b.copy(from).lerp(to, t1);
    aim(partMesh, a, b, 1);
    partMesh.position.lerp(b, 0.5);
    partMesh.scale.x = partMesh.scale.z = radius;
  }

  const result = { phase: 0, landed: false };
  function update(dt, { grounded, time, stride, tuck, shot, beat, sag }) {
    group.updateWorldMatrix(true, false);
    root.setFromMatrixPosition(group.matrixWorld);
    yawQuaternion.setFromAxisAngle(UP, group.rotation.y);
    velocity.subVectors(root, lastRoot);
    const travel = Math.hypot(velocity.x, velocity.z);
    const yawChange = Math.abs(Math.atan2(Math.sin(group.rotation.y - lastYaw), Math.cos(group.rotation.y - lastYaw)));
    lastYaw = group.rotation.y;
    const center = grounded ? height(root.x, root.z) : root.y;
    const replant = !initialized || travel > 2.1 || yawChange > 0.82
      || Math.abs(center - lastGround) > 1.65 || Math.abs(velocity.y) > 1.8;
    if (replant && initialized && !shot) stepFx.clear();
    const moving = grounded && !replant && (travel > 0.0015 || yawChange > 0.004 || stride > 0.085);
    const gaitRate = clamp(Math.max((travel / 2.24 + yawChange * 0.61) / Math.max(dt, 0.016), stride * 1.15), 0.58, 4.15);
    const filmStep = 2.04;
    if (shot) phase = (root.x * Math.sin(group.rotation.y) + root.z * Math.cos(group.rotation.y)) / filmStep;
    else if (moving) phase += dt * gaitRate;
    result.phase = phase * Math.PI * 2;
    result.landed = false;
    lastRoot.copy(root);
    lastGround = center;

    let support = 0, left = 0, right = 0, front = 0, back = 0;
    for (const leg of legs) {
      group.localToWorld(leg.nominal.set(leg.x * CASTLE_SCALE * 1.12, 0, leg.z * CASTLE_SCALE));
      leg.nominal.y = grounded ? height(leg.nominal.x, leg.nominal.z, center) : root.y;
      const cycle = THREE.MathUtils.euclideanModulo(phase + leg.phase, 1);
      const inSwing = cycle >= 0.55;
      if (shot) {
        const gait = stride * (1 - tuck);
        const u = clamp((cycle - 0.55) / 0.45, 0, 1);
        const along = (0.275 - cycle + smoothstep(u, 0, 1)) * filmStep;
        group.localToWorld(leg.contact.set(leg.x * CASTLE_SCALE * 1.12, 0, leg.z * CASTLE_SCALE + along));
        leg.ground = grounded ? height(leg.contact.x, leg.contact.z, center) : root.y;
        leg.contact.y = leg.ground + Math.sin(Math.PI * u) * 0.48 * gait;
        leg.swing = inSwing ? u : 1;
        leg.impact = inSwing || stride <= 0.02 ? 1 : cycle / (1.32 + 0.55 * stride);
      } else if (replant || !grounded) {
        leg.contact.copy(leg.nominal);
        leg.ground = leg.contact.y;
        leg.swing = 1;
        leg.impact = 2;
      } else {
        if (moving && !leg.wasSwing && inSwing && leg.swing >= 1) {
          leg.from.copy(leg.contact);
          leg.to.copy(leg.nominal);
          const lead = 0.78 * stride;
          a.subVectors(leg.nominal, leg.previous).setY(0);
          if (a.lengthSq() > 0.0000001) leg.to.addScaledVector(a.normalize(), lead);
          leg.to.y = height(leg.to.x, leg.to.z, center);
          leg.duration = 0.45 / gaitRate;
          leg.swing = 0;
        }
        if (leg.swing < 1) {
          leg.swing = Math.min(1, leg.swing + dt / leg.duration);
          leg.contact.copy(leg.from).lerp(leg.to, smoothstep(leg.swing, 0, 1));
          leg.ground = lerp(leg.from.y, leg.to.y, smoothstep(leg.swing, 0, 1));
          const lift = Math.sin(Math.PI * leg.swing) * (0.32 + 0.26 * stride);
          if (leg.swing === 1) {
            leg.contact.y = height(leg.contact.x, leg.contact.z, center);
            leg.ground = leg.contact.y;
            leg.impact = 0;
            leg.steamVentPending = true;
            result.landed = true;
            worldPoint.copy(leg.contact);
            worldPoint.y += 0.045;
            stepFx.burst(worldPoint, [0xc1a782, 0xe1c796, 0xf2ddb1], 7,
              { style: 'dust', speed: 1.85, up: 0.61, life: 0.51, gravity: -0.65, size: 0.68 });
          } else {
            leg.contact.y = Math.max(leg.ground, height(leg.contact.x, leg.contact.z, leg.ground)) + lift;
          }
        }
        leg.impact += dt;
      }
      leg.previous.copy(leg.nominal);
      leg.wasSwing = inSwing;
      support += leg.ground;
      if (leg.side < 0) left += leg.ground; else right += leg.ground;
      if (leg.z < 0) back += leg.ground;
      else if (leg.z > 0) front += leg.ground;
    }

    initialized = grounded && !shot;
    const level = replant || shot || !grounded ? 1 : 1 - Math.exp(-dt * 13);
    const base = grounded ? support / legs.length : root.y;
    stanceY = lerp(stanceY, base, level);
    pitch = lerp(pitch, grounded ? clamp(-(front - back) * 0.12, -0.20, 0.20) : 0, level);
    roll = lerp(roll, grounded ? clamp((right - left) * 0.06, -0.20, 0.20) : 0, level);
    const stand = beat?.index === 2 ? (1 - smoothstep(beat.seconds, 0.23, 3.1)) * 0.50 : 0;
    const shrink = beat?.index === 9 ? 0.14 * smoothstep(beat.seconds, 0.1, 1.2) : 0;
    const compression = legs.reduce((max, leg) => Math.max(max, Math.sin(Math.PI * clamp(leg.impact / 0.14, 0, 1))), 0);
    const bob = grounded ? Math.sin(result.phase * 2) * 0.085 * stride - compression * 0.132
      : Math.sin(time * 2.05) * 0.17 * tuck;
    torso.position.y = stanceY - root.y + bob - stand - sag * 0.40 - shrink;
    torso.rotation.x = pitch;
    torso.rotation.z = roll + (shot ? shot.bank : grounded ? Math.sin(result.phase) * 0.032 * stride : Math.sin(time * 1.3) * 0.02);
    torso.updateWorldMatrix(false, false);
    inverse.copy(torso.matrixWorld).invert();
    torso.getWorldQuaternion(inverseRotation).invert();

    for (const leg of legs) {
      hipPoint.set(leg.x, HIP_Y, leg.z);
      normalAt(leg.contact.x, leg.contact.z, leg.ground, 0.22);
      patchRotation.setFromUnitVectors(UP, planeNormal);
      leg.shoe.quaternion.copy(inverseRotation).multiply(patchRotation).multiply(yawQuaternion);
      ankle.copy(leg.contact).applyMatrix4(inverse);

      // Landing cushion + three-toed talon micro-splay & mid-swing curl!
      const impactPulse = Math.sin(Math.PI * clamp(leg.impact / 0.16, 0, 1));
      const swingCurl = leg.swing < 1 ? Math.sin(Math.PI * leg.swing) : 0;
      const footSquash = 1 - 0.20 * impactPulse;
      leg.shoe.scale.y = footSquash;

      // Splay claws flat/outward (-X pitch in toeFlex local space) under heavy impact, curl inward (+X) during swing!
      const toeAngle = -0.26 * impactPulse + 0.34 * swingCurl + 0.42 * tuck;
      for (let ti = 0; ti < leg.toes.length; ti++) {
        leg.toes[ti].rotation.x = toeAngle;
      }

      a.set(0, SOLE * footSquash, 0).applyQuaternion(leg.shoe.quaternion);
      ankle.add(a);
      a.set(leg.x * 0.84, 1.49, leg.z - (leg.z < 0 ? 0.38 : 0.78));
      ankle.lerp(a, tuck);
      if (tuck > 0) {
        patchRotation.setFromAxisAngle(a.set(1, 0, 0), -0.49);
        leg.shoe.quaternion.slerp(patchRotation, tuck);
      }
      leg.shoe.position.copy(ankle);
      direction.subVectors(ankle, hipPoint);
      const actual = Math.max(0.001, direction.length());
      direction.multiplyScalar(1 / actual);
      const span = Math.min(actual, UPPER + LOWER - 0.004);
      const along = (span * span + UPPER * UPPER - LOWER * LOWER) / (2 * span);
      const cross = Math.sqrt(Math.max(0, UPPER * UPPER - along * along));
      bend.set(leg.side * (0.74 + tuck * 1.15), 0.07, leg.z < 0 ? -0.68 : 0.69);
      bend.addScaledVector(direction, -bend.dot(direction)).normalize();
      knee.copy(hipPoint).addScaledVector(direction, along).addScaledVector(bend, cross);
      aim(leg.hip, hipPoint, knee, UPPER);
      aim(leg.shin, knee, ankle, LOWER);

      // Rotate exposed hip sector-gear proportionally with thigh flexion!
      leg.sector.rotation.x = (actual - 2.3) * 0.85;

      // Pressurized short white steam burst from the knee bleed-valve right on heavy foot touchdown!
      if (leg.steamVentPending && !shot) {
        leg.steamVentPending = false;
        leg.kneeWorld.copy(knee).add(a.set(leg.side * 0.34, -0.08, 0.08));
        torso.localToWorld(leg.kneeWorld);
        stepFx.burst(leg.kneeWorld, [0xfffdf6, 0xe8eff8, 0xfff5e0], 5, {
          style: 'steam', speed: 2.15, up: 0.75, life: 0.42, gravity: 0.85, drag: 2.4, size: 0.56, jitter: 0.12,
        });
      }

      // Twin-linked parallel hydraulic cylinders telescoping between dual hip lugs and shin clevis pins!
      for (const hyd of leg.hydraulics) {
        lug.copy(hipPoint).add(a.set(leg.side * 0.32, -0.18, hyd.zOffset));
        pin.copy(knee).lerp(ankle, 0.58).add(a.set(leg.side * 0.20, 0, hyd.zOffset * 0.88));
        pistonLink(hyd.barrel, lug, pin, 0.084, 0, 0.56);
        pistonLink(hyd.gland, lug, pin, 0.104, 0.50, 0.58);
        pistonLink(hyd.rod, lug, pin, 0.050, 0.48, 1);
      }
    }
    rig.updateMatrixWorld(true);
    for (const { parts, mesh } of batches.values()) {
      for (let i = 0; i < parts.length; i++) {
        mesh.setMatrixAt(i, localPose.multiplyMatrices(inverse, parts[i].matrixWorld));
      }
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
    shadow.visible = grounded && decalsAllowed;
    if (grounded && decalsAllowed) {
      alignPatch(shadow, 0, 0, 1, 1);
      shadow.position.y += 0.011;
      shadow.quaternion.multiply(patchRotation.setFromAxisAngle(a.set(1, 0, 0), -Math.PI / 2));
    }
    return result;
  }

  return { update, updateSpill, reset, setSurfaceSampler, setGroundDecalsVisible };
}

function buildScreenProjection(torso, points) {
  const world = new THREE.Vector3();
  const screen = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const offset = new THREE.Vector3();
  const direction = new THREE.Vector3();
  const target = new THREE.Vector3();
  const caster = new THREE.Raycaster();
  const inverse = new THREE.Matrix4();
  const occluders = [
    [new THREE.Vector3(-0.95, 4.45, -0.08), new THREE.Vector3(2.85, 2.40, 2.55)],
    [new THREE.Vector3(1.96, 4.12, 1.48), new THREE.Vector3(1.15, 1.05, 1.05)],
    [new THREE.Vector3(0.74, 6.26, 0.88), new THREE.Vector3(1.20, 1.00, 1.15)],
  ];

  function occluded(local) {
    caster.ray.applyMatrix4(inverse);
    const distance = caster.ray.origin.distanceTo(local) - 0.11;
    for (const [center, radii] of occluders) {
      offset.copy(caster.ray.origin).sub(center).divide(radii);
      direction.copy(caster.ray.direction).divide(radii);
      const a = direction.lengthSq(), b = offset.dot(direction), c = offset.lengthSq() - 1;
      const discriminant = b * b - a * c;
      if (discriminant <= 0) continue;
      const first = (-b - Math.sqrt(discriminant)) / a;
      if (first >= 0 && first < distance) return true;
    }
    return false;
  }

  return function getCabinScreenAnchors(camera, width, height) {
    torso.updateWorldMatrix(true, false);
    camera.updateWorldMatrix(true, false);
    inverse.copy(torso.matrixWorld).invert();
    const validSize = width > 0 && height > 0 && Number.isFinite(width) && Number.isFinite(height);
    const result = {};
    for (let i = 0; i < points.length; i++) {
      const [mount, x, y, z, facing] = points[i];
      mount.updateWorldMatrix(true, false);
      world.set(x, y, z).applyMatrix4(mount.matrixWorld);
      screen.copy(world).project(camera);
      let visible = validSize && screen.z >= -1 && screen.z <= 1 && Math.abs(screen.x) <= 1 && Math.abs(screen.y) <= 1;
      for (let node = mount; visible && node; node = node.parent) visible = node.visible && node.scale.x > 0.045;
      if (visible) {
        caster.setFromCamera(screen, camera);
        if (facing) {
          normal.set(0, 0, facing).transformDirection(mount.matrixWorld);
          visible = normal.dot(caster.ray.direction) < -0.09;
        }
        if (visible) visible = !occluded(target.copy(world).applyMatrix4(inverse));
      }
      result[CABINS[i]] = {
        x: validSize && Number.isFinite(screen.x) ? (screen.x * 0.5 + 0.5) * width : 0,
        y: validSize && Number.isFinite(screen.y) ? (0.5 - screen.y * 0.5) * height : 0,
        visible,
      };
    }
    return result;
  };
}

export function createCastle({ cinematic = false, renderer = null } = {}) {
  if (renderer) prebakeCastlePMREM(renderer);
  const group = new THREE.Group();
  group.name = 'moving-castle';
  const detail = new THREE.LOD();
  detail.name = 'castle-detail';
  detail.layers.set(0);
  group.add(detail);
  const stepFx = createFx(group, 112, { worldSpace: true, blending: THREE.NormalBlending });
  const torso = new THREE.Group();
  torso.scale.setScalar(CASTLE_SCALE);
  group.add(torso);
  const groundShadow = makeContactShadow(3.8, 0.62);
  groundShadow.position.y = 0.06;
  group.add(groundShadow);

  const { plasterGrain, matWood, matWoodDark, matIron, matCopper, matBrass } = baseMaterials();
  const matBeam = matBrass.clone();
  matBeam.emissive = new THREE.Color(0x9a6216);
  matBeam.emissiveIntensity = 0.45;

  // 1. Mount the 7 static physical material batches from castle-glb.js (7 Draw Calls!)
  const hull = getHullParts();
  for (const id of ['iron', 'copper', 'brass', 'timberStucco', 'roofTile', 'ember', 'glass']) {
    const entry = hull[id];
    if (!entry) continue;
    const mesh = new THREE.Mesh(entry.geometry, entry.material);
    mesh.name = 'cast-hull-' + id;
    mesh.layers.enable(1);
    mesh.castShadow = id !== 'glass';
    mesh.receiveShadow = true;
    if (entry.metallic) bindMetallicIBL(mesh, entry.material);
    torso.add(mesh);
  }

  // 2. Animated breathing bellows
  const bellows = buildBellows();
  torso.add(bellows);

  // 3. Astrolabe wind-vane & signal banners
  const vane = new THREE.Group();
  vane.position.set(-0.25, 8.54, -1.12);
  torso.add(vane, bindMetallicIBL(cyl(0.045, 0.047, 0.88, 7, matBrass, -0.25, 8.12, -1.12), matBrass));
  const arrowhead = bindMetallicIBL(cone(0.17, 0.34, 4, matBrass, 0.55, 0, 0), matBrass);
  arrowhead.rotation.z = -Math.PI / 2;
  vane.add(
    bindMetallicIBL(box(1.15, 0.06, 0.055, matBrass), matBrass),
    arrowhead,
    bindMetallicIBL(box(0.33, 0.23, 0.04, matIron, -0.49), matIron)
  );

  const bannerGeo = new THREE.PlaneGeometry(1.48, 0.55, 10, 2);
  bannerGeo.translate(0.74, -0.26, 0);
  const bannerPos = bannerGeo.attributes.position;
  const bannerUv = bannerGeo.attributes.uv;
  const banners = [[3.46, 6.72, -1.68, 0xd36955], [-3.58, 6.18, -1.52, 0x55a3a2]].map(([x, y, z, color]) => {
    const flag = new THREE.Mesh(bannerGeo, toonMaterial({ color, side: THREE.DoubleSide }));
    flag.position.set(x, y, z);
    torso.add(flag, bindMetallicIBL(cyl(0.034, 0.042, 1.00, 7, matBrass, x, y - 0.43, z), matBrass));
    return flag;
  });

  // 4. Primary chimney anchor + 56-instance volumetric cloud-sphere steam plume across all 4 flues
  const chimneyTip = new THREE.Object3D();
  chimneyTip.position.fromArray(castleMounts.chimney);
  torso.add(chimneyTip);
  const steamPlume = buildVolumetricSteamPlume(torso);

  // Recessed firebrick hearth and Gudu.
  const gudu = buildGudu(torso, stepFx, steamPlume);
  steamPlume.mesh.layers.enable(1);
  gudu.furnaceLight.layers.enable(1);
  const {
    furnaceLight, setTemperatureMood, setGuduMood, setGuduTutorPose, getGuduTutorPose,
    setGuduVoiceOpen, mountExternalGuduMesh, getGuduAnchor,
  } = gudu;

  // 6. Fit the glass behind the baked oak casings and their four-light mullions.
  const windows = castleMounts.panes.map(([x, y, z, width, height, roll, yaw], i) => {
    const bay = new THREE.Group();
    bay.position.set(x, y, z);
    // Blender applies the exported yaw before the roll.
    bay.rotation.set(0, yaw, roll, 'ZXY');
    torso.add(bay);

    const paneMat = std(0x4b424c, {
      roughness: 0.43, metalness: 0.02, transparent: true, opacity: 0.34, depthWrite: false,
      emissive: 0xffae59, emissiveIntensity: 0.08,
    });
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(width + 0.012, height + 0.012), paneMat);
    pane.name = 'bay-pane-' + i;
    pane.position.z = -0.018;
    bay.add(pane);

    const glow = makeGlowSprite(0xffb05e, Math.max(width, height) * 0.88, 0);
    glow.position.z = 0.035;
    glow.visible = false;
    bay.add(glow);
    return { paneMat, glow, lit: false, litAt: -10, phase: i * 1.6 };
  });

  // 7. Machined Dual-Metal Beveled Exterior Gear Trains + Quadruped Mechanical Legs + Spring-Damper Pendulums
  const gears = buildMachinedGears(torso, matBrass, matCopper, matIron);
  const pendulums = buildPendulums(torso);
  const gait = buildGait(group, torso, groundShadow, stepFx);
  const setSurfaceSampler = gait.setSurfaceSampler;

  // ---------- 蒸汽翅膀 ----------
  const wingMat = toonMaterial({
    map: makeStuccoTex(0xffefd3, 0xd0a780),
    side: THREE.DoubleSide,
    emissive: 0x3a1e0c,
    emissiveIntensity: 0.22,
    polygonOffset: true,
    polygonOffsetFactor: 2,
    polygonOffsetUnits: 4,
  });
  wingMat.userData.tcSkipGeometry = true;
  const wingEdgeMat = new THREE.LineBasicMaterial({ color: 0x765138 });
  function buildWingChild(side) {
    const child = new THREE.Group();
    const shape = new THREE.Shape();
    shape.moveTo(0, 0.72);
    shape.lineTo(1.5, 0.95);
    shape.quadraticCurveTo(2.95, 0.9, 3.8, 0.36);
    shape.quadraticCurveTo(3.5, 0.0, 3.25, -0.28);
    shape.quadraticCurveTo(2.8, -0.55, 2.45, -1.0);
    shape.quadraticCurveTo(1.95, -0.78, 1.62, -1.14);
    shape.quadraticCurveTo(1.15, -0.95, 0.82, -1.18);
    shape.quadraticCurveTo(0.42, -0.98, 0, -0.72);
    shape.closePath();
    const memGeo = new THREE.ShapeGeometry(shape, 12);
    const uv = memGeo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 3.8, (uv.getY(i) + 1.18) / 2.13);
    memGeo.rotateX(-Math.PI / 2);
    const membrane = memGeo.attributes.position;
    const camber = (x, z) => Math.sin(x / 3.8 * Math.PI) * 0.20 * (1 - Math.abs(z) * 0.68);
    for (let i = 0; i < membrane.count; i++) {
      membrane.setY(i, camber(membrane.getX(i), membrane.getZ(i)));
    }
    memGeo.computeVertexNormals();
    const mem = new THREE.Mesh(memGeo, wingMat);
    child.add(mem);
    mem.layers.enable(1);
    const edgePts = shape.getPoints(12).map(({ x, y }) => new THREE.Vector3(x, camber(x, -y) + 0.022, -y));
    child.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(edgePts), wingEdgeMat));
    function rib(x1, z1, x2, z2, thick = 0.11) {
      const dx = x2 - x1, dz = z2 - z1;
      const len = Math.hypot(dx, dz);
      const mx = (x1 + x2) / 2, mz = (z1 + z2) / 2;
      const my = camber(mx, mz) + 0.062;
      const m = bindMetallicIBL(box(len, 0.1, thick, matBrass, mx, my, mz), matBrass);
      m.rotation.y = -Math.atan2(dz, dx);
      child.add(m);
    }
    rib(0.05, 0.0, 3.65, 0.15, 0.14);
    rib(0.15, 0.2, 2.9, 0.95);
    rib(0.15, 0.15, 2.3, 0.98);
    rib(0.1, 0.05, 1.5, 1.0);
    rib(1.45, -0.1, 3.2, -0.4, 0.08);
    rib(0.08, -0.65, 1.14, -0.90);
    rib(1.14, -0.90, 2.55, -0.90);
    const hub = bindMetallicIBL(sphere(0.21, matBrass, 0, 0.05, 0, 10, 8), matBrass);
    child.add(hub);
    batchTrim(child, [matBrass]);
    child.scale.set(1.21 * side, 1, 1.38);
    return child;
  }
  const wingPivots = [];
  [{ x: -2.42, side: -1 }, { x: 2.42, side: 1 }].forEach(def => {
    const pivot = new THREE.Group();
    pivot.position.set(def.x, 5.05, -1.28);
    const child = buildWingChild(def.side);
    pivot.add(child);
    torso.add(pivot);
    wingPivots.push({ pivot, child, side: def.side });
  });

  // ---------- 维多利亚雕花瞭望台与顶层甲板（车制黄铜小立柱 + 铸铁雕花环 + 四角球顶柱头 + 弧形锻铁托架） ----------
  const balusterProfile = [
    [0.026, 0.0], [0.052, 0.03], [0.046, 0.07], [0.024, 0.11],
    [0.050, 0.19], [0.054, 0.25], [0.030, 0.33], [0.044, 0.38],
    [0.024, 0.43], [0.046, 0.49], [0.048, 0.52],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const balusterGeo = new THREE.LatheGeometry(balusterProfile, 10);
  const filigreeScrollGeo = beveledRingGeo(0.115, 0.078, 0.032, 14);
  const rivetStudGeo = new THREE.SphereGeometry(0.028, 7, 5);

  // Curved Victorian S-scroll wrought-iron corbel bracket geometry with open spandrel eyelet
  const corbelShape = new THREE.Shape();
  corbelShape.moveTo(0, 0);
  corbelShape.lineTo(0, -0.64);
  corbelShape.lineTo(0.11, -0.64);
  corbelShape.bezierCurveTo(0.14, -0.34, 0.34, -0.15, 0.62, -0.11);
  corbelShape.lineTo(0.62, 0);
  corbelShape.closePath();
  const corbelEye = new THREE.Path();
  corbelEye.absarc(0.20, -0.20, 0.078, 0, Math.PI * 2, true);
  corbelShape.holes.push(corbelEye);
  const corbelGeo = new THREE.ExtrudeGeometry(corbelShape, {
    depth: 0.075, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.013, bevelSegments: 1, curveSegments: 12,
  });
  corbelGeo.center();
  corbelGeo.rotateY(-Math.PI / 2); // Local +Z projects outward from wall, +Y is top under-deck face

  function addCorbel(parent, x, y, z, yaw = 0, scale = 1) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = yaw;
    g.scale.setScalar(scale);
    const ironArch = bindMetallicIBL(new THREE.Mesh(corbelGeo, matIron), matIron);
    ironArch.castShadow = true;
    const rosette = bindMetallicIBL(cyl(0.046, 0.046, 0.115, 8, matBrass, 0, 0.08, 0.04), matBrass);
    rosette.rotation.z = Math.PI / 2;
    g.add(ironArch, rosette);
    parent.add(g);
    return g;
  }

  function addNewelPost(parent, x, yBase, z, height = 0.62) {
    const post = new THREE.Group();
    post.position.set(x, yBase, z);
    const plinth = bindMetallicIBL(box(0.135, height * 0.88, 0.135, matIron, 0, height * 0.44, 0), matIron);
    const collar = bindMetallicIBL(box(0.165, 0.055, 0.165, matBrass, 0, height * 0.90, 0), matBrass);
    const neck = bindMetallicIBL(cyl(0.045, 0.068, 0.07, 10, matBrass, 0, height + 0.01, 0), matBrass);
    const ballFinial = bindMetallicIBL(sphere(0.092, matBrass, 0, height + 0.105, 0, 12, 9), matBrass);
    post.add(plinth, collar, neck, ballFinial);
    parent.add(post);
    return post;
  }

  function addBalustradeRun(parent, x1, z1, x2, z2, yBase, spacing = 0.27) {
    const dx = x2 - x1, dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    if (len < 0.18) return;
    const yaw = Math.atan2(dx, dz);
    const cx = (x1 + x2) * 0.5, cz = (z1 + z2) * 0.5;

    // Molded forged-iron lower toe-rail + gleaming brass upper handrail
    const botRail = bindMetallicIBL(box(0.048, 0.036, len, matIron, cx, yBase + 0.06, cz), matIron);
    const topRail = bindMetallicIBL(box(0.072, 0.048, len + 0.04, matBrass, cx, yBase + 0.54, cz), matBrass);
    botRail.rotation.y = topRail.rotation.y = yaw;
    parent.add(botRail, topRail);

    const nSpindles = Math.max(2, Math.floor((len - 0.14) / spacing));
    const spInst = bindMetallicIBL(new THREE.InstancedMesh(balusterGeo, matBrass, nSpindles), matBrass);
    const nScrolls = Math.max(1, nSpindles - 1);
    const scInst = bindMetallicIBL(new THREE.InstancedMesh(filigreeScrollGeo, matIron, nScrolls), matIron);
    const pObj = new THREE.Object3D();

    for (let i = 0; i < nSpindles; i++) {
      const t = nSpindles === 1 ? 0.5 : (i + 0.5) / nSpindles;
      pObj.position.set(lerp(x1, x2, t), yBase + 0.04, lerp(z1, z2, t));
      pObj.rotation.set(0, yaw, 0);
      pObj.scale.setScalar(0.94);
      pObj.updateMatrix();
      spInst.setMatrixAt(i, pObj.matrix);

      if (i < nScrolls) {
        const tm = (i + 1) / nSpindles;
        pObj.position.set(lerp(x1, x2, tm), yBase + 0.29, lerp(z1, z2, tm));
        // Align scroll ring flat along the rail plane!
        pObj.rotation.set(0, yaw + Math.PI * 0.5, 0);
        pObj.scale.setScalar(0.92);
        pObj.updateMatrix();
        scInst.setMatrixAt(i, pObj.matrix);
      }
    }
    parent.add(spInst, scInst);
  }

  // 1. Main Quarterdeck (y = 7.98..8.18): stepped oak planks + riveted forged-iron fascia + brass cornice molding!
  torso.add(box(4.84, 0.18, 3.38, matWoodDark, 0, 7.96, -0.15));
  torso.add(box(4.96, 0.09, 3.50, matWood, 0, 8.10, -0.15));
  // Riveted forged-iron fascia band & stepped brass molding strips (replaces flat brown plank edge!)
  torso.add(bindMetallicIBL(box(5.04, 0.15, 3.58, matIron, 0, 7.98, -0.15), matIron));
  torso.add(bindMetallicIBL(box(5.12, 0.052, 3.66, matBrass, 0, 8.08, -0.15), matBrass));
  torso.add(bindMetallicIBL(box(5.08, 0.042, 3.62, matBrass, 0, 7.90, -0.15), matBrass));

  // Perimeter rivet studs along the iron fascia of the main quarterdeck
  const deckRivets = bindMetallicIBL(new THREE.InstancedMesh(rivetStudGeo, matBrass, 36), matBrass);
  const rPose = new THREE.Object3D();
  let rIdx = 0;
  for (let i = 0; i < 11; i++) {
    const rx = -2.35 + i * 0.47;
    for (const rz of [-1.95, 1.65]) {
      rPose.position.set(rx, 7.98, rz);
      rPose.updateMatrix();
      deckRivets.setMatrixAt(rIdx++, rPose.matrix);
    }
  }
  for (let i = 0; i < 7; i++) {
    const rz = -1.65 + i * 0.48;
    for (const rx of [-2.53, 2.53]) {
      rPose.position.set(rx, 7.98, rz);
      rPose.updateMatrix();
      deckRivets.setMatrixAt(rIdx++, rPose.matrix);
    }
  }
  torso.add(deckRivets);

  // Curved forged-iron corbel brackets supporting the main quarterdeck around bow, port, starboard & stern
  const deckTrim = new THREE.Group();
  torso.add(deckTrim);
  [-2.22, -0.95, 0.95, 2.22].forEach(x => addCorbel(deckTrim, x, 7.56, 1.34, 0, 0.95));
  [-1.35, 0.15, 1.15].forEach(z => {
    addCorbel(deckTrim, -2.20, 7.56, z, -Math.PI * 0.5, 0.90);
    addCorbel(deckTrim, 2.20, 7.56, z, Math.PI * 0.5, 0.90);
  });
  [0.25, 1.75].forEach(x => addCorbel(deckTrim, x, 7.56, -1.62, Math.PI, 0.90));

  // Quarterdeck side & stern turned-brass balustrades + ball-finial corner newel posts (framing outside addFloor!)
  addNewelPost(deckTrim, -2.48, 8.12, 1.56, 0.58);
  addNewelPost(deckTrim, -2.48, 8.12, -0.68, 0.58);
  addBalustradeRun(deckTrim, -2.48, 1.48, -2.48, -0.60, 8.12, 0.27);
  addNewelPost(deckTrim, 2.48, 8.12, 0.85, 0.58);
  addNewelPost(deckTrim, 2.48, 8.12, -1.88, 0.58);
  addBalustradeRun(deckTrim, 2.48, 0.78, 2.48, -1.80, 8.12, 0.27);
  addNewelPost(deckTrim, -0.18, 8.12, -1.88, 0.58);
  addBalustradeRun(deckTrim, 2.40, -1.88, -0.10, -1.88, 8.12, 0.27);

  // 2. Observation Terrace (terrace: navigator and compass, rises smoothly with builtFloors!)
  const terrace = new THREE.Group();
  torso.add(terrace);
  terrace.add(box(5.08, 0.12, 1.24, matWood, 0, 0.04, 0.30));
  terrace.add(bindMetallicIBL(box(5.22, 0.13, 1.34, matIron, 0, -0.02, 0.30), matIron));
  terrace.add(bindMetallicIBL(box(5.30, 0.052, 1.42, matBrass, 0, 0.085, 0.30), matBrass));
  terrace.add(bindMetallicIBL(box(5.24, 0.040, 1.36, matBrass, 0, -0.085, 0.30), matBrass));

  // Four corner cast-iron & brass ball-finial newel posts + prow lookout gap framing posts on the Observation Terrace!
  for (const [nx, nz] of [[-2.56, 0.94], [-0.86, 0.94], [0.02, 0.94], [1.10, 0.94], [2.56, 0.94], [-2.56, -0.32], [2.56, -0.32]]) {
    addNewelPost(terrace, nx, 0.10, nz, 0.56);
  }
  // Turned-brass balusters & wrought-iron filigree scroll rings with open prow lookout gap (x = 0.02..1.10) for Xing Suo!
  addBalustradeRun(terrace, -2.48, 0.94, -0.94, 0.94, 0.10, 0.25);
  addBalustradeRun(terrace, -0.78, 0.94, -0.06, 0.94, 0.10, 0.25);
  addBalustradeRun(terrace, 1.18, 0.94, 2.48, 0.94, 0.10, 0.25);
  addBalustradeRun(terrace, -2.56, -0.24, -2.56, 0.86, 0.10, 0.25);
  addBalustradeRun(terrace, 2.56, -0.24, 2.56, 0.86, 0.10, 0.25);
  // Elevated Oak & Brass Navigator Helm Lookout Platform projecting cleanly at the prow gap so Xing Suo is 95%+ unobstructed!
  terrace.add(box(0.94, 0.40, 0.82, matWoodDark, 0.56, 0.30, 0.84));
  terrace.add(box(1.00, 0.08, 0.88, matWood, 0.56, 0.51, 0.84));
  terrace.add(bindMetallicIBL(box(1.04, 0.09, 0.92, matIron, 0.56, 0.44, 0.84), matIron));
  terrace.add(bindMetallicIBL(box(1.08, 0.042, 0.96, matBrass, 0.56, 0.53, 0.84), matBrass));
  addCorbel(terrace, 0.56, 0.04, 1.00, 0, 0.72);
  // Four curved forged-iron corbel brackets beneath the Observation Terrace!
  [-2.36, -0.86, 0.86, 2.36].forEach(x => addCorbel(terrace, x, -0.38, 0.12, 0, 0.88));

  // 上层导轨铜钢梁：底座锚定于顶层甲板前缘铸铁承座 (y=7.86, x=+/-2.26, z=1.46)，随盖楼逐层向上延展，彻底杜绝穿窗！
  const BEAM_BASE_Y = 7.86;
  const beamParts = [];
  [-2.26, 2.26].forEach(x => {
    torso.add(bindMetallicIBL(box(0.26, 0.22, 0.26, matIron, x, BEAM_BASE_Y, 1.46), matIron));
    const beam = bindMetallicIBL(box(0.14, 1, 0.14, matBeam, x, BEAM_BASE_Y + 0.3, 1.46), matBeam);
    const beamCap = bindMetallicIBL(cone(0.16, 0.28, 4, matBeam, x, 0, 1.46), matBeam);
    const brace = bindMetallicIBL(box(0.11, 0.52, 0.11, matBeam, x * 0.95, 0, 1.46), matBeam);
    torso.add(beam, beamCap, brace);
    beamParts.push({ beam, beamCap, brace, x });
  });

  // ---------- 建材碗悬挑锻铁托台（斜切倒角黄铜圈 + 弧形锻铁托架 + 球顶角柱） ----------
  torso.add(box(1.22, 0.10, 1.16, matWood, 3.38, 8.28, 1.55));
  torso.add(bindMetallicIBL(box(1.30, 0.12, 1.24, matIron, 3.38, 8.21, 1.55), matIron));
  torso.add(bindMetallicIBL(box(1.36, 0.045, 1.30, matBrass, 3.38, 8.29, 1.55), matBrass));
  addCorbel(deckTrim, 3.12, 7.84, 1.55, Math.PI * 0.5, 0.92);
  addCorbel(deckTrim, 3.62, 7.84, 1.25, Math.PI * 0.5, 0.85);
  addCorbel(deckTrim, 3.62, 7.84, 1.85, Math.PI * 0.5, 0.85);
  addNewelPost(deckTrim, 3.98, 8.31, 2.10, 0.44);
  addNewelPost(deckTrim, 3.98, 8.31, 1.00, 0.44);
  addBalustradeRun(deckTrim, 3.98, 1.06, 3.98, 2.04, 8.31, 0.24);
  batchTrim(deckTrim, [matIron, matBrass]);
  batchTrim(terrace, [matIron, matBrass]);
  const bowlGroup = new THREE.Group();
  bowlGroup.position.set(3.38, 8.34, 1.55);
  const bowlBody = new THREE.Mesh(
    new THREE.SphereGeometry(0.72, 20, 12, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5),
    std(0xd9c3a0, { roughness: 0.72, metalness: 0.08, side: THREE.DoubleSide })
  );
  bowlBody.position.y = 0.45;
  bowlGroup.add(bowlBody);
  const bowlRim = bindMetallicIBL(new THREE.Mesh(beveledRingGeo(0.73, 0.62, 0.085, 24), matBrass), matBrass);
  bowlRim.rotation.x = Math.PI / 2;
  bowlRim.position.y = 0.46;
  bowlGroup.add(bowlRim);
  const bowlSurfaceMat = new THREE.MeshStandardMaterial({ color: 0x4a362d, roughness: 0.75, metalness: 0.05, emissive: 0x000000, emissiveIntensity: 0 });
  const bowlSurface = new THREE.Mesh(new THREE.CircleGeometry(0.63, 26), bowlSurfaceMat);
  bowlSurface.rotation.x = -Math.PI / 2;
  bowlSurface.position.y = 0.34;
  bowlGroup.add(bowlSurface);
  const bowlAnchor = new THREE.Object3D();
  bowlAnchor.position.set(0, 0.55, 0);
  bowlGroup.add(bowlAnchor);
  const bowlPuffs = [];
  const bowlCloudGeo = getGuduGeometries().cloudPuffA;
  for (let i = 0; i < 4; i++) {
    const m = std(0xfff5e0, {
      roughness: 0.86, metalness: 0.02, transparent: true, opacity: 0, depthWrite: false,
      emissive: 0x9bb4da, emissiveIntensity: 0.18,
    });
    const sp = new THREE.Mesh(bowlCloudGeo, m);
    sp.position.set((i - 1.5) * 0.2, 0.6, 0);
    sp.scale.setScalar(0.45);
    sp.visible = false;
    bowlGroup.add(sp);
    bowlPuffs.push({ sp, phase: i * 0.27 });
  }
  torso.add(bowlGroup);

  // ---------- 楼层 / 钢梁 / 窗户 动态状态 ----------
  const floors = [];
  let builtFloors = 0;
  let beamPulse = 0;
  let bowlBurnt = false;
  let bowlComplete = false;
  let starToken = null;
  let starTokenTitle = '星火';
  let flightMode = false;
  let flightK = 0;
  let castleLabelsVisible = true;

  let terraceY = FLOOR_BASE_Y + 0.12;
  let terraceCur = terraceY;
  terrace.position.set(0, terraceY, 2.05);
  const organs = buildOrgans(torso, terrace);
  const navigator = buildNavigator(terrace);
  const shield = new THREE.Group();
  shield.name = 'bow-combat-shield';
  const shieldAnchor = new THREE.Object3D();
  shieldAnchor.position.set(0, 4.83, cinematic ? 6.1 : 4.75);
  const shieldGlass = new THREE.MeshBasicMaterial({
    color: 0x68f5d8, side: THREE.DoubleSide, transparent: true, opacity: 0,
    depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  });
  const shieldEdge = shieldGlass.clone();
  shieldEdge.color.setHex(0x9dffe7);
  const shieldCell = shieldGlass.clone();
  shieldCell.color.setHex(0xffe2a2);
  const hexPane = new THREE.Mesh(new THREE.CircleGeometry(2.75, 6, Math.PI / 6), shieldGlass);
  const hexRim = new THREE.Mesh(new THREE.RingGeometry(2.64, 2.75, 6, 1, Math.PI / 6), shieldEdge);
  const honeycomb = new THREE.Group();
  const cellGeo = new THREE.RingGeometry(0.52, 0.545, 6, 1, Math.PI / 6);
  for (let i = 0; i < 7; i++) {
    const cell = new THREE.Mesh(cellGeo, shieldCell);
    if (i) cell.position.set(0.93 * Math.cos(i * Math.PI / 3), 0.93 * Math.sin(i * Math.PI / 3), 0);
    honeycomb.add(cell);
  }
  hexRim.position.z = 0.022;
  honeycomb.position.z = 0.033;
  shield.add(hexPane, hexRim, honeycomb);
  shield.visible = false;
  shieldAnchor.add(shield);
  torso.add(shieldAnchor);

  const furnaceIntake = new THREE.Vector3(...castleMounts.face);
  furnaceIntake.y -= 0.26;
  furnaceIntake.z += 0.21;
  const towerFallback = new THREE.Vector3(...castleMounts.chimney);
  const archiveFallback = new THREE.Vector3(-4.45, 5.45, 0.84);
  const organPulse = cinematic ? makeGlowSprite(0xffe4a0, 1, 0) : null;
  const posePoint = new THREE.Vector3();
  if (organPulse) {
    organPulse.name = 'organ-install-highlight';
    organPulse.visible = false;
    group.add(organPulse);
    bowlGroup.visible = false;
  }

  function getCinemaAnchor(name, out = new THREE.Vector3()) {
    if (name === 'shield') return shieldAnchor.getWorldPosition(out);
    const lens = organs.lensWorld(name, out);
    if (lens) return lens;
    const local = name === 'lighthouse' ? towerFallback : name === 'airship' ? archiveFallback : furnaceIntake;
    return torso.localToWorld(out.copy(local));
  }

  function setCombatShield(level = 0, toward) {
    shield.visible = level > 0;
    if (!shield.visible) return;
    if (toward) shield.lookAt(toward);
    else shield.rotation.set(0, 0, 0);
    shield.scale.setScalar(0.68 + 0.62 * level);
    shieldGlass.opacity = 0.28 * level;
    shieldEdge.opacity = 0.97 * level;
    shieldCell.opacity = 0.74 * level;
    honeycomb.rotation.z = (1 - level) * 0.23;
    honeycomb.scale.setScalar(0.75 + level * 0.50);
  }

  function updateBeams() {
    const top = FLOOR_BASE_Y + builtFloors * FLOOR_H + 0.28;
    const height = Math.max(0.55, top - BEAM_BASE_Y);
    terraceY = FLOOR_BASE_Y + builtFloors * FLOOR_H + 0.12;
    beamParts.forEach(b => {
      b.beam.scale.y = height;
      b.beam.position.y = BEAM_BASE_Y + height / 2;
      b.beamCap.position.y = top + 0.10;
      b.brace.position.y = BEAM_BASE_Y + Math.min(height * 0.62, 0.35 + builtFloors * 0.48);
    });
  }
  updateBeams();

  function setWindowLit(i, lit) {
    const w = windows[i];
    if (!w) return;
    w.lit = !!lit;
    if (lit) {
      w.litAt = -10;
      w.paneMat.color.set(0xd89450);
      w.paneMat.emissiveIntensity = 0.72;
      w.paneMat.opacity = 0.48;
      w.glow.visible = true;
      w.glow.material.opacity = 0.10;
    } else {
      w.paneMat.color.set(0x4b424c);
      w.paneMat.emissiveIntensity = 0.08;
      w.paneMat.opacity = 0.34;
      w.glow.visible = false;
      w.glow.material.opacity = 0;
    }
  }

  function setBowlVisual(info) {
    bowlBurnt = info.state === 'burnt';
    bowlComplete = info.state === 'complete';
    if (bowlBurnt) {
      bowlSurfaceMat.color.set(0x221713);
      bowlSurfaceMat.emissive.set(0x000000);
      bowlSurfaceMat.emissiveIntensity = 0;
      bowlGroup.rotation.z = 0.16;
    } else {
      bowlGroup.rotation.z = 0;
      if (info.state === 'empty') {
        bowlSurfaceMat.color.set(0x4a362d);
        bowlSurfaceMat.emissive.set(0x000000);
        bowlSurfaceMat.emissiveIntensity = 0;
      } else {
        bowlSurfaceMat.color.set(info.color ?? 0xb5763a);
        bowlSurfaceMat.emissive.set(info.color ?? 0xb5763a);
        bowlSurfaceMat.emissiveIntensity = info.state === 'complete' ? 0.65 : 0.25;
      }
    }
  }

  // Lesson progression still calls this public hook after the terrace props were retired.
  function setHeads() {}

  function setLabelsVisible(visible) {
    castleLabelsVisible = Boolean(visible);
    if (starToken?.userData?.label) {
      starToken.userData.label.visible = castleLabelsVisible;
    }
  }

  function addFloor(index, layer) {
    const g = new THREE.Group();
    const baseY = FLOOR_BASE_Y + 0.045 + FLOOR_VIS_H / 2 + index * FLOOR_H;
    // Unit octagon with flat faces at +/-1. Scale after rotating the facets.
    g.scale.set((2.5 - index * 0.26) / 2, 1, 1.75 / 2);
    g.position.z = 0.08;
    const radius = 1 / Math.cos(Math.PI / 8);
    for (const [material, size, height, y] of [
      [matIron, 0.93, 0.16, 0],
      [matBrass, 1, 0.04, -0.09],
      [matBrass, 0.98, 0.04, 0.09],
    ]) {
      const ring = cyl(radius * size, radius * size, height, 8, material, 0, y);
      ring.geometry.rotateY(Math.PI / 8);
      g.add(bindMetallicIBL(ring, material));
    }

    // Two panes per facet. Keep the recipe weights legible in the glass.
    const glass = std(0xffffff, { roughness: 0.19, metalness: 0.18, emissive: layer.headColor, emissiveIntensity: 0.28 });
    const panes = new THREE.InstancedMesh(new THREE.BoxGeometry(0.36, 0.136, 0.055), glass, 16);
    const pose = new THREE.Matrix4();
    const ids = layer.recipe;
    let k = 0, edge = layer.weights[ids[0]];
    for (let n = 0; n < panes.count; n++) {
      const a = Math.floor(n / 2) * Math.PI / 4;
      const x = n % 2 ? 0.194 : -0.194;
      pose.makeRotationY(a);
      pose.setPosition(x * Math.cos(a) + 0.946 * Math.sin(a), 0, 0.946 * Math.cos(a) - x * Math.sin(a));
      panes.setMatrixAt(n, pose);
      while (k < ids.length - 1 && (n + 0.5) / panes.count > edge) edge += layer.weights[ids[++k]];
      panes.setColorAt(n, new THREE.Color(TOKEN_BY_ID[ids[k]].color));
    }
    g.add(panes);

    g.scale.y = 0.08;
    g.position.y = baseY + 0.42;
    g.userData.appear = 0;
    g.userData.baseY = baseY;
    torso.add(g);
    floors.push(g);
    builtFloors = Math.max(builtFloors, index + 1);
    updateBeams();
    beamPulse = 1;
    return g;
  }

  function attachStarToken() {
    if (starToken) return;
    if (windows[3].lit && !gudu.isHiccup()) navigator.celebrate();
    const topY = FLOOR_BASE_Y + builtFloors * FLOOR_H + 0.35;
    const g = new THREE.Group();
    g.position.set(1.52, topY, 0.24);
    const goldMat = std(0xffd36a, { metalness: 0.4, roughness: 0.3, emissive: 0xff9a2e, emissiveIntensity: 0.7 });
    const roofMat = std(0xff8a2a, { metalness: 0.3, roughness: 0.4, emissive: 0xff6a1e, emissiveIntensity: 0.45 });
    g.add(box(0.86, 1.0, 0.86, goldMat, 0, 0.55, 0));
    const roof = cone(0.78, 0.85, 4, roofMat, 0, 1.48, 0);
    roof.rotation.y = Math.PI / 4;
    g.add(roof);
    g.add(bindMetallicIBL(cone(0.2, 0.5, 6, matBrass, 0, 2.0, 0), matBrass));
    const label = makeTextSprite({
      title: starTokenTitle, width: 260, height: 150, bg: 'rgba(42,22,8,0.9)', border: '#ffd36a',
      borderWidth: 7, titleColor: '#fff2b0', titleSize: 86, radius: 30, pad: 12, scale: 1.15, brass: '#ffe39a',
    });
    g.userData.label = label;
    label.position.set(0, 2.75, 0);
    label.visible = castleLabelsVisible;
    g.add(label);
    const glow = makeGlowSprite(0xffc14a, 4.6, 0.55);
    glow.position.set(0, 1.1, 0);
    g.add(glow);
    torso.add(g);
    starToken = g;
  }

  const shared = new Set([matWood, matWoodDark, matIron, matCopper, matBrass, matBeam]);
  function disposeTree(root) {
    root.traverse(o => {
      if (o.isInstancedMesh) o.dispose();
      if (o.geometry) o.geometry.dispose();
      const mats = Array.isArray(o.material) ? o.material : (o.material ? [o.material] : []);
      mats.forEach(m => {
        if (shared.has(m)) return;
        if (m.map && m.map !== glowTexture() && m.map !== plasterGrain) m.map.dispose();
        m.dispose();
      });
    });
  }

  function reset() {
    floors.forEach(f => { torso.remove(f); disposeTree(f); });
    floors.length = 0;
    builtFloors = 0;
    beamPulse = 0;
    updateBeams();
    for (let i = 0; i < windows.length; i++) setWindowLit(i, false);
    if (starToken) { torso.remove(starToken); disposeTree(starToken); starToken = null; }
    setBowlVisual({ state: 'empty' });
    walkPhase = 0;
    tuck = 0;
    wingDeploy = 0;
    stepAlt = false;
    prevFlapSign = 0;
    seedDelay = 0.45;
    flightMode = false;
    flightK = 0;
    stepFx.clear();
    groundShadow.visible = true;
    poseWings(0, 0);
    gears.forEach(({ wheel, pinion }) => {
      wheel.rotation.z = 0;
      pinion.rotation.z = 0;
    });
    steamPlume.reset();
    pendulums.reset();
    bowlPuffs.forEach(({ sp }) => { sp.material.opacity = 0; sp.visible = false; });
    wingMat.emissiveIntensity = 0.22;
    wingMat.emissive.setRGB(0.23, 0.12, 0.05);
    torso.position.y = 0;
    torso.rotation.set(0, 0, 0);
    terraceCur = terraceY;
    terrace.position.y = terraceY;
    organs.reset();
    navigator.reset();
    setCombatShield(0);
    gait.reset();
    setCinemaBeat(null);
    gudu.reset();
    update(0, { time: 0, grounded: true, stride: 0, heat: 0 });
  }

  // ---------- 每帧更新 ----------
  let walkPhase = 0;
  let tuck = 0;
  let wingDeploy = 0;
  let stepAlt = false;
  let prevFlapSign = 0;
  let seedDelay = 0.45;
  const dustPoint = new THREE.Vector3();
  const seedColors = [0xffe6a5, 0xfff1cc, 0xfffbe1];
  const seedOptions = { style: 'seed', speed: 0.72, up: 0.46, life: 1.9, gravity: 0.11, drag: 0.33, size: 0.32 };

  function poseWings(deploy, flap) {
    wingPivots.forEach(({ pivot, side }) => {
      const foldedZ = side * 0.96;
      const openZ = side * (0.12 + 0.31 * flap * deploy);
      pivot.rotation.z = foldedZ + (openZ - foldedZ) * deploy;
      pivot.rotation.y = side * 0.76 * (1 - deploy);
      pivot.rotation.x = Math.sin(flap) * 0.13 * deploy;
      pivot.scale.setScalar(0.58 + 0.55 * deploy);
    });
  }
  poseWings(0, 0);

  function update(dt, p = {}) {
    const hostRenderer = group.parent?.userData?.tcRenderer;
    if (hostRenderer && !fallbackEnvByRenderer.has(hostRenderer)) {
      prebakeCastlePMREM(hostRenderer);
    }
    const opts = typeof p === 'number'
      ? { time: p, grounded: true, stride: 0, heat: 0.72 }
      : (p || {});
    const time = Number.isFinite(opts.time) ? opts.time : 0;
    const grounded = opts.grounded ?? true;
    const shot = opts.cinema;
    const ev = { step: false, beat: false, stepAlt: false };
    const stride = Math.max(0, Math.min(1, opts.stride || 0));

    const beat = cinemaBeat;
    tuck = shot ? Math.max(shot.tuck, beatWings(beat)) : grounded ? 0 : lerp(tuck, 1, 1 - Math.exp(-dt * 6));
    const body = gait.update(dt, { grounded, time, stride, tuck, shot, beat, sag: gudu.sag(time, beat) });
    walkPhase = body.phase;
    if (body.landed) {
      stepAlt = !stepAlt;
      ev.step = true;
      ev.stepAlt = stepAlt;
    }

    pendulums.update(dt, time, group, walkPhase, stride);

    vane.rotation.y = 0.8 + 0.65 * Math.sin(time * 0.63) + 0.18 * Math.sin(time * 1.64);
    banners[0].rotation.y = 0.35 + Math.sin(time * 1.2) * 0.24;
    banners[1].rotation.y = -0.52 + Math.sin(time * 1.2 + 1) * 0.26;
    for (let i = 0; i < bannerPos.count; i++) {
      const u = bannerUv.getX(i), v = bannerUv.getY(i);
      bannerPos.setY(i, (v - 1) * (0.55 - u * 0.31) - u * 0.10);
      bannerPos.setZ(i, u * Math.sin(u * 8 - time * 5) * (0.18 + stride * 0.11));
    }
    bannerPos.needsUpdate = true;

    gears.forEach(({ wheel, pinion, side, ratio }) => {
      const rot = side * (time * 0.78 + walkPhase * 0.32);
      wheel.rotation.z = rot;
      pinion.rotation.z = -rot * ratio;
    });
    bellows.scale.set(1 + 0.048 * Math.sin(time * Math.PI * 0.5), 1 + 0.079 * Math.sin(time * Math.PI * 0.5), 1);

    seedDelay -= dt;
    if (!shot && seedDelay <= 0) {
      dustPoint.set(2.35 * Math.sin(time * 0.75), grounded ? 0.9 : 4.1, grounded ? 2.8 : 0.9);
      stepFx.burst(group.localToWorld(dustPoint), seedColors, grounded ? 3 : 2, seedOptions);
      seedDelay = grounded ? 0.88 : 0.62;
    }
    stepFx.update(dt);

    const targetWing = Math.max(opts.wingsTarget ? 1 : 0, beatWings(beat));
    if (shot) wingDeploy = Math.max(shot.wings, beatWings(beat));
    else wingDeploy += (targetWing - wingDeploy) * Math.min(1, dt * 4.2);
    const d = wingDeploy * wingDeploy * (3 - 2 * wingDeploy);
    const flap = Math.sin(time * 4.4);
    const flapSign = flap >= 0 ? 1 : -1;
    if (d > 0.65 && flapSign !== prevFlapSign && flapSign > 0) { ev.beat = true; }
    prevFlapSign = flapSign;
    poseWings(d, flap);

    const heat = clamp(opts.heat ?? 0.72, 0, 1);
    const furnacePower = gudu.update(dt, time, heat, beat);
    let windowPower = 0;
    windows.forEach((w, i) => {
      const lit = beat?.index === 2 ? smoothstep(beat.seconds, 0.9 + i * 0.85, 1.6 + i * 0.85)
        : beat ? beat.index >= 3 ? 1 : 0
        : w.lit ? clamp((time - w.litAt) * 2.4, 0, 1) : 0;
      w.paneMat.color.copy(darkPane).lerp(litPane, lit * 0.88);
      w.paneMat.emissiveIntensity = 0.08 + (0.68 + 0.12 * Math.sin(time * 2.8 + w.phase)) * lit * furnacePower;
      w.paneMat.opacity = 0.34 + 0.16 * lit;
      w.glow.visible = lit > 0.002;
      w.glow.material.opacity = (0.10 + 0.02 * Math.sin(time * 2.2 + w.phase)) * lit * furnacePower;
      windowPower += lit;
    });
    gait.updateSpill(grounded, windowPower, furnacePower);

    terraceCur += (terraceY - terraceCur) * Math.min(1, dt * 3.2);
    terrace.position.y = terraceCur;
    organs.update(dt, time, shot?.organAges);
    navigator.update(dt, time, grounded ? stride * 0.25 : 1);
    if (shot) flightK = wingDeploy;
    else flightK += ((flightMode ? 1 : 0) - flightK) * Math.min(1, dt * 4);
    wingMat.emissiveIntensity = 0.22 + flightK * (0.55 + 0.15 * Math.sin(time * 4.4));
    wingMat.emissive.setRGB(0.23 + 0.5 * flightK, 0.12 + 0.3 * flightK, 0.05 + 0.08 * flightK);

    floors.forEach(f => {
      if (f.userData.appear < 1) {
        f.userData.appear = Math.min(1, f.userData.appear + dt * 3.0);
        const t = f.userData.appear;
        const c1 = 1.70158, c3 = c1 + 1;
        const e = 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
        f.scale.y = 0.08 + 0.92 * Math.min(1.03, e);
        f.position.y = f.userData.baseY + (1 - e) * 0.42;
        if (t >= 1) { f.scale.y = 1; f.position.y = f.userData.baseY; }
      }
    });

    beamPulse = Math.max(0, beamPulse - dt * 0.55);
    matBeam.emissiveIntensity = 0.45 + beamPulse * (1.8 + 0.7 * Math.sin(time * 8));

    bowlPuffs.forEach((puff, i) => {
      const active = bowlBurnt || bowlComplete;
      puff.sp.visible = active;
      if (!active) { puff.sp.material.opacity = 0; return; }
      const prog = ((time * (bowlBurnt ? 0.55 : 0.7) + puff.phase) % 1 + 1) % 1;
      puff.sp.position.y = 0.55 + prog * 1.35;
      puff.sp.position.x = (i - 1.5) * 0.18 + Math.sin(time * 1.6 + i * 2) * 0.12 * prog;
      puff.sp.rotation.set(prog * 1.2, time * 0.5 + i, prog * 0.8);
      puff.sp.material.opacity = Math.sin(Math.PI * prog) * (bowlBurnt ? 0.72 : 0.56);
      puff.sp.material.color.set(bowlBurnt ? 0x3b2c38 : 0xfff5e0);
      puff.sp.material.emissive.set(bowlBurnt ? 0x261726 : 0x9bb4da);
      const sc = 0.36 + prog * 0.68;
      puff.sp.scale.setScalar(sc);
    });

    // Update 64-instance 3D metaball cumulus steam plume across all 4 exhaust flues!
    const hiccupSoot = gudu.isHiccup(beat) || bowlBurnt ? 0.92 : 0;
    steamPlume.update(dt, time, stride, flightK, heat, hiccupSoot);

    if (starToken) {
      starToken.position.y = FLOOR_BASE_Y + builtFloors * FLOOR_H + 0.35 + Math.sin(time * 2.4) * 0.12;
      starToken.rotation.y = Math.sin(time * 0.9) * 0.18;
    }

    return ev;
  }

  function poseCinema({ time = 0, stride = 0, tuck = 0, wings = 0, bank = 0, organAges = [], heat = 0.7 }) {
    organs.setOrganTelemetry({
      compassAngle: 0.5 * Math.sin(time * 3.8), kvFill: 0.68 + 0.14 * Math.sin(time * 3),
      ragActive: true, thinkSteps: 5, verifierState: 'pass', toolState: 'calling',
      activeExperts: [0, 1, 2, 3, 4, 5, 6, 7], studentActive: true,
    });
    cinemaPose = { time, grounded: tuck < 0.10, stride, heat, cinema: { tuck, wings, bank, organAges } };
    update(0, cinemaPose);
    if (!organPulse) return;
    const index = organAges.findIndex(age => age >= 0 && age < 0.78);
    organPulse.visible = index >= 0;
    if (index < 0) return;
    const age = organAges[index];
    organs.organWorld(index, posePoint);
    organPulse.position.copy(group.worldToLocal(posePoint));
    organPulse.material.opacity = 0.66 * Math.sin(Math.PI * (age + 0.08) / 0.88);
    organPulse.scale.set(1.5 + age * 2.8, 1.5 + age * 2.8, 1);
  }

  const darkPane = new THREE.Color(0x4b424c);
  const litPane = new THREE.Color(0xd89450);
  let cinemaBeat = null;
  let cinemaPose = null;
  const shotStarts = [0, 8, 15, 22, 30, 38, 44, 52, 60, 68, 76];

  function setCinemaBeat(shotIdx, localSeconds = 0) {
    if (!Number.isInteger(shotIdx) || shotIdx < 0 || shotIdx > 10) {
      cinemaBeat = null;
      cinemaPose = null;
      return;
    }
    cinemaBeat = { index: shotIdx, seconds: Math.max(0, Number.isFinite(localSeconds) ? localSeconds : 0) };
    const time = shotStarts[shotIdx] + cinemaBeat.seconds;
    if (cinemaPose && Math.abs(cinemaPose.time - time) < 0.0001) {
      update(0, cinemaPose);
    } else if (!cinemaPose) {
      update(0, { time, grounded: true, stride: 0, heat: 0.65, cinema: { tuck: 0, wings: 0, bank: 0 } });
    }
  }

  function setFlightVisualMode(isFlying) {
    if (isFlying && !flightMode) stepFx.clear();
    flightMode = !!isFlying;
  }

  function applyLabels(labels) {
    if (!labels) return;
    if (labels.starToken) {
      starTokenTitle = labels.starToken;
      if (starToken) retextSprite(starToken.userData.label, { title: starTokenTitle });
    }
  }

  // Batch fixed deck boxes by material.
  const fixedMats = new Set([matWood, matWoodDark, matIron, matBrass]);
  const fixed = new Map();
  for (const mesh of torso.children) {
    if (mesh.geometry?.type !== 'BoxGeometry' || mesh.children.length || !fixedMats.has(mesh.material)) continue;
    if (!fixed.has(mesh.material)) fixed.set(mesh.material, []);
    fixed.get(mesh.material).push(mesh);
  }
  const unitBox = new THREE.BoxGeometry();
  const pose = new THREE.Object3D();
  fixed.forEach((meshes, mat) => {
    if (meshes.length < 2) return;
    const batch = new THREE.InstancedMesh(unitBox, mat, meshes.length);
    if (mat === matIron || mat === matBrass) bindMetallicIBL(batch, mat);
    meshes.forEach((mesh, i) => {
      const { width, height, depth } = mesh.geometry.parameters;
      pose.position.copy(mesh.position);
      pose.quaternion.copy(mesh.quaternion);
      pose.scale.set(width * mesh.scale.x, height * mesh.scale.y, depth * mesh.scale.z);
      pose.updateMatrix();
      batch.setMatrixAt(i, pose.matrix);
      torso.remove(mesh);
      mesh.geometry.dispose();
    });
    torso.add(batch);
  });

  configureCastleDetail(detail, group, torso, organs);
  return {
    group, torso, chimneyTip, bowlAnchor, bowlGroup, furnaceLight, windows, floors,
    update, reset, addFloor, attachStarToken, setWindowLit, setBowlVisual, setHeads, updateBeams,
    setFlightVisualMode, applyLabels, setLabelsVisible, setTemperatureMood, setSurfaceSampler,
    setGroundDecalsVisible: gait.setGroundDecalsVisible,
    setGuduMood, setExpression: setGuduMood, setGuduTutorPose, getGuduTutorPose, setGuduVoiceOpen,
    mountExternalGuduMesh, getGuduAnchor, setCinemaBeat,
    setNavigatorPose: navigator.setPose, getNavigatorPose: navigator.getPose,
    setNavigatorVoiceOpen: navigator.setVoiceOpen, mountExternalHeroRig: navigator.mountExternalHeroRig,
    getCabinScreenAnchors: buildScreenProjection(torso, organs.screenPoints),
    setInstalledOrgans: organs.setInstalledOrgans, focusOrgan: organs.focusOrgan, setOrganTelemetry: organs.setOrganTelemetry,
    poseCinema, getCinemaAnchor, setCombatShield, getOrganAnchor: organs.organWorld,
    get builtFloors() { return builtFloors; },
    get walkPhase() { return walkPhase; },
    get wingDeploy() { return wingDeploy; },
    setWindowLitAt(i, time) { if (windows[i]) windows[i].litAt = time; },
    getTopY() { return FLOOR_BASE_Y + builtFloors * FLOOR_H; },
    bowlAnchorWorld(target) { return bowlAnchor.getWorldPosition(target); },
  };
}
