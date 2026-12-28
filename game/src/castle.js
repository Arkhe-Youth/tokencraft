// 蒸汽活字与星象观测工坊巨舰：铆接叠甲锅炉腹 + 三层半木构藏书阁 + 四联风琴排烟管 + 立体火灵咕嘟 + 重工四足 + 教学舱室
import * as THREE from '../vendor/three/three.module.js';
import { TOKEN_BY_ID, LAYERS } from './data.js';
import {
  batchTrim, makeTextSprite, makeGlowSprite, glowTexture, retextSprite, makeContactShadow,
  toonMaterial, makeStuccoTex, makeWoodTex, makeCopperTex, makeBalloonTex,
} from './helpers.js';
import { createFx } from './fx.js';
import { castleMeshes, castleMounts } from './assets/castle-glb.js';
import { POSITION_SCALE as GUDU_POS_SCALE, guduMeshes } from './assets/gudu-flame-glb.js';

export const CASTLE_SCALE = 0.66;
export const FLOOR_BASE_Y = 8.10;
export const FLOOR_H = 0.24;
const FLOOR_VIS_H = 0.22;
const { clamp, lerp, smoothstep } = THREE.MathUtils;
const CABINS = ['transformer', 'compass', 'ragAirship', 'rlvrCoil', 'mcpArms', 'moeTower'];

let hullParts;
let guduGeos;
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

function getFallbackPMREM(renderer) {
  if (!renderer) return null;
  let envTex = fallbackEnvByRenderer.get(renderer);
  if (!envTex) {
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    envTex = pmrem.fromEquirectangular(getFallbackEquirect()).texture;
    pmrem.dispose();
    fallbackEnvByRenderer.set(renderer, envTex);
  }
  return envTex;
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
    matLeather: std(0x7c4331, { roughness: 0.74, metalness: 0.08 }),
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
  const decode = (str) => Uint8Array.from(atob(str), char => char.charCodeAt(0));
  hullParts = Object.fromEntries(Object.entries(castleMeshes).map(([name, [packed, triangles]]) => {
    const bytes = decode(packed);
    const view = new DataView(bytes.buffer);
    const positions = new Float32Array(bytes.length / 4);
    const normals = new Int8Array(positions.length);
    const colors = new Uint8Array(positions.length);
    for (let offset = 0, i = 0; offset < bytes.length; offset += 12, i += 3) {
      for (let axis = 0; axis < 3; axis++) {
        positions[i + axis] = view.getInt16(offset + axis * 2, true) / 2048;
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

    const spec = HULL_MATERIAL_SPECS[name] || { color: 0xffffff, vertexColors: true, metalness: 0.08, roughness: 0.76 };
    const { metallic, ...matOpts } = spec;
    const material = std(spec.color, matOpts);
    return [name, { geometry, material, metallic: Boolean(metallic) }];
  }));
  return hullParts;
}

function decodePackedMeshPair([packed, triangles], posScale = 2048) {
  const decode = (str) => Uint8Array.from(atob(str), char => char.charCodeAt(0));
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

function mirrorGeometryX(srcGeo) {
  const geo = srcGeo.clone();
  const pos = geo.attributes.position;
  const nrm = geo.attributes.normal;
  for (let i = 0; i < pos.count; i++) {
    pos.setX(i, -pos.getX(i));
    nrm.setX(i, -nrm.getX(i));
  }
  if (geo.index) {
    const arr = geo.index.array;
    for (let i = 0; i < arr.length; i += 3) {
      const tmp = arr[i + 1];
      arr[i + 1] = arr[i + 2];
      arr[i + 2] = tmp;
    }
    geo.index.needsUpdate = true;
  }
  pos.needsUpdate = true;
  nrm.needsUpdate = true;
  geo.computeBoundingSphere();
  return geo;
}

function getGuduGeometries() {
  if (guduGeos) return guduGeos;
  const scale = GUDU_POS_SCALE || 2048;
  guduGeos = Object.fromEntries(
    Object.entries(guduMeshes).map(([name, pair]) => [name, decodePackedMeshPair(pair, scale)])
  );
  guduGeos.eyeFrameLeft = mirrorGeometryX(guduGeos.eyeFrame);
  return guduGeos;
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
function hex(n) { return '#' + n.toString(16).padStart(6, '0'); }

function buildBellows(matLeather, matBrass) {
  const group = new THREE.Group();
  group.name = 'breathing-bellows';
  group.position.fromArray(castleMounts.bellows);
  const pts = [];
  for (let i = 0; i <= 32; i++) {
    const t = i / 32;
    const fold = 0.80 + 0.19 * Math.cos(Math.PI * 2 * 8 * t);
    pts.push(new THREE.Vector2(fold * 0.68, (t - 0.5) * 1.44));
  }
  const body = new THREE.Mesh(new THREE.LatheGeometry(pts, 20), matLeather);
  body.castShadow = body.receiveShadow = true;
  group.add(body);
  for (const yOff of [-0.74, 0.74]) {
    const cap = bindMetallicIBL(cyl(0.74, 0.74, 0.11, 20, matBrass, 0, yOff, 0), matBrass);
    cap.castShadow = cap.receiveShadow = true;
    group.add(cap);
  }
  return group;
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

function buildOrgans(torso, terrace, brass, iron, wood) {
  const cube = new THREE.BoxGeometry();
  const round = new THREE.CylinderGeometry(1, 1, 1, 18);
  const ball = new THREE.SphereGeometry(1, 16, 10);
  const ring = beveledRingGeo(1.0, 0.92, 0.055, 32);
  const prism = new THREE.OctahedronGeometry(1);
  const gold = new THREE.MeshBasicMaterial({ color: 0xffd379 });
  const silver = toonMaterial({ color: 0xd8e7e5, emissive: 0x7d969c, emissiveIntensity: 0.32 });
  const pose = new THREE.Object3D();
  const light = (color, opacity) => new THREE.MeshBasicMaterial({
    color, opacity, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  });
  function part(parent, geo, mat, x, y, z, sx, sy, sz) {
    const mesh = new THREE.Mesh(geo, mat);
    if (mat === brass || mat === iron) bindMetallicIBL(mesh, mat);
    mesh.position.set(x, y, z);
    mesh.scale.set(sx, sy, sz);
    parent.add(mesh);
    return mesh;
  }
  function pivot(parent, x, y, z) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    parent.add(g);
    return g;
  }
  function link(parent, from, above, to, mat, radius) {
    const path = new THREE.QuadraticBezierCurve3(from, above, to);
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(path, 24, radius, 6, false), mat);
    if (mat === brass || mat === iron) bindMetallicIBL(mesh, mat);
    parent.add(mesh);
    return { path, mesh };
  }

  const installed = new Map();
  function mount(id, parent, x, y, z) {
    const g = pivot(parent, x, y, z);
    g.name = id;
    g.visible = false;
    g.scale.setScalar(0);
    installed.set(id, { g, progress: 0 });
    return g;
  }

  const compass = mount('compass', terrace, -1.55, 0.40, 1.27);
  part(compass, round, brass, 0, -0.12, -0.12, 0.27, 0.52, 0.29);
  const dial = pivot(compass, 0, 0.20, 0.04);
  dial.rotation.x = -1.02;
  part(dial, round, brass, 0, 0, 0, 0.79, 0.24, 0.79).rotation.x = Math.PI / 2;
  part(dial, round, iron, 0, 0, 0.13, 0.68, 0.036, 0.68).rotation.x = Math.PI / 2;
  const tickMat = light(0xffdf9a, 0.67);
  part(dial, ring, tickMat, 0, 0, 0.16, 0.70, 0.70, 0.70);
  const ticks = new THREE.InstancedMesh(cube, tickMat, 16);
  for (let i = 0; i < ticks.count; i++) {
    const a = i * Math.PI / 8;
    pose.position.set(-Math.sin(a) * 0.6, Math.cos(a) * 0.6, 0.166);
    pose.rotation.z = a;
    pose.scale.set(0.026, i % 4 === 0 ? 0.14 : 0.081, 0.018);
    pose.updateMatrix();
    ticks.setMatrixAt(i, pose.matrix);
  }
  dial.add(ticks);
  const reference = pivot(dial, 0, 0, 0.19);
  reference.name = 'compass-reference';
  reference.rotation.z = 0.28;
  part(reference, prism, silver, 0, 0.11, 0, 0.068, 0.39, 0.028);
  const policy = pivot(dial, 0, 0, 0.23);
  policy.name = 'compass-policy';
  part(policy, prism, gold, 0, 0.15, 0, 0.086, 0.43, 0.035);
  part(dial, ball, brass, 0, 0, 0.24, 0.085, 0.085, 0.055);

  const rag = mount('ragAirship', torso, -4.45, 5.45, 0.84);
  const waterMat = toonMaterial({ color: 0x5bddf0, emissive: 0x27aab9, emissiveIntensity: 0.35 });
  const glass = new THREE.MeshBasicMaterial({ color: 0xb9f9ee, transparent: true, opacity: 0.21, depthWrite: false });
  const water = part(rag, round, waterMat, 0, -0.22, 0, 0.50, 0, 0.50);
  water.name = 'kv-liquid';
  part(rag, round, glass, 0, -0.22, 0, 0.58, 1.72, 0.58);
  for (const y of [-1.10, 0.65]) part(rag, round, brass, 0, y, 0, 0.63, 0.16, 0.63);
  for (const x of [-0.40, 0.40]) part(rag, cube, brass, x, -0.22, 0.43, 0.075, 1.72, 0.055);
  for (let i = 0; i < 6; i++) part(rag, cube, silver, 0.24, -0.92 + i * 0.28, 0.54, i % 2 ? 0.12 : 0.23, 0.022, 0.022);
  batchTrim(rag, [brass, silver]);
  const airship = pivot(rag, -2.07, 2.05, -0.09);
  const archiveLens = pivot(airship, 0, 0.14, 0.33);
  part(airship, ball, toonMaterial({ map: makeBalloonTex() }), 0, 1.15, 0, 1.30, 0.71, 0.71);
  part(airship, cube, wood, 0, 0.14, 0, 0.77, 0.33, 0.57);
  part(airship, cube, brass, 0, 0.27, 0, 0.80, 0.07, 0.58);
  part(archiveLens, ball, gold, 0, 0, 0, 0.13, 0.12, 0.10);
  for (const x of [-0.32, 0.32]) {
    part(airship, cube, brass, x, 0.43, 0.20, 0.027, 0.40, 0.027);
    part(airship, round, silver, x * 0.61, 0.32, 0.08, 0.065, 0.39, 0.065).rotation.x = 1.16;
  }
  batchTrim(airship, [brass, silver]);
  const cableMat = light(0x71e6e5, 0.27);
  const tether = link(rag, new THREE.Vector3(-0.15, 0.66, 0.05), new THREE.Vector3(-1.69, 0.81, 0.68), airship.position, cableMat, 0.039);
  const packet = part(rag, ball, gold, 0, 0, 0, 0.088, 0.088, 0.088);
  packet.name = 'rag-packet';

  const coil = mount('rlvrCoil', torso, 1.94, 4.08, -2.48);
  part(coil, round, iron, 0, 0, -0.35, 0.66, 1.10, 0.66).rotation.x = Math.PI / 2;
  part(coil, round, brass, 0, 0, -0.91, 0.71, 0.14, 0.71).rotation.x = Math.PI / 2;
  const coilPath = new THREE.CatmullRomCurve3(Array.from({ length: 49 }, (_, i) => {
    const a = i * Math.PI / 8, r = 0.71 + i * 0.004;
    return new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, -0.02 - i * 0.023);
  }));
  coil.add(bindMetallicIBL(new THREE.Mesh(new THREE.TubeGeometry(coilPath, 84, 0.077, 7, false), brass), brass));
  const beadMat = new THREE.MeshBasicMaterial({ color: 0xffd379 });
  const dimBead = new THREE.Color(0xe98e36), brightBead = new THREE.Color(0xffeb9a);
  const beads = Array.from({ length: 4 }, () => {
    const bead = part(coil, ball, beadMat, 0, 0, 0, 0.10, 0.10, 0.10);
    bead.name = 'coil-energy-bead';
    return bead;
  });
  const verifierMat = toonMaterial({ emissiveIntensity: 0.25 });
  const verifier = part(coil, ball, verifierMat, 0, 0.13, -1.19, 0.23, 0.24, 0.11);
  verifier.name = 'verifier-lamp';
  const verifierColors = { idle: 0x967547, pass: 0x71f2b1, fail: 0xff746d, hack: 0xca83ff };

  const arms = mount('mcpArms', torso, 0, 1.71, 0.42);
  const joints = [-1, 1].map(side => {
    const shoulder = pivot(arms, side * 3.00, 0, 0.48);
    const elbow = new THREE.Group();
    elbow.position.y = -0.93;
    for (const joint of [shoulder, elbow]) {
      part(joint, round, iron, 0, 0, 0, 0.24, 0.41, 0.24).rotation.z = Math.PI / 2;
      part(joint, round, brass, side * 0.22, 0, 0, 0.16, 0.11, 0.16).rotation.z = Math.PI / 2;
      part(joint, cube, brass, 0, -0.49, 0, 0.23, 0.84, 0.24);
      part(joint, cube, iron, 0, -0.51, 0.11, 0.09, 0.58, 0.09);
    }
    part(elbow, cube, brass, 0, -0.92, 0, 0.43, 0.10, 0.22);
    for (const finger of [-1, 1]) {
      part(elbow, cube, brass, finger * 0.18, -1.04, 0, 0.090, 0.28, 0.15).rotation.z = -finger * 0.24;
    }
    batchTrim(shoulder, [brass, iron]);
    batchTrim(elbow, [brass, iron]);
    shoulder.add(elbow);
    return { shoulder, elbow, side };
  });
  const shield = pivot(arms, 0, 1.54, 3.45);
  shield.name = 'permission-shield';
  const shieldRim = light(0x80e7d2, 0);
  const shieldPane = light(0xb9d68b, 0);
  shieldRim.side = shieldPane.side = THREE.DoubleSide;
  part(shield, new THREE.RingGeometry(0.92, 1, 6), shieldRim, 0, 0, 0, 1.70, 1.42, 1);
  part(shield, new THREE.CircleGeometry(1, 6), shieldPane, 0, 0, 0, 1.57, 1.31, 1);

  // Keep the expert dial to starboard, beside the four flues.
  const moe = mount('moeTower', torso, 1.42, 0, -1.05);
  part(moe, round, brass, 0, 0.03, 0, 0.43, 0.23, 0.43);
  part(moe, round, wood, 0, 0.67, 0, 0.27, 1.51, 0.27);
  part(moe, round, brass, 0, 1.40, 0, 0.94, 0.13, 0.94);
  part(moe, ring, brass, 0, 1.78, 0, 1.05, 1.05, 1.05).rotation.x = Math.PI / 2;
  const petals = [0xff967e, 0xffc867, 0xd9e982, 0x83ead1, 0x79d6fc, 0xa2aefc, 0xd3a1ff, 0xf399d7].map((emissive, i) => {
    const a = i * Math.PI / 4;
    const material = toonMaterial({ color: emissive, emissive, emissiveIntensity: 0.09 });
    const petal = part(moe, prism, material, Math.sin(a) * 1.04, 1.91, Math.cos(a) * 1.04, 0.258, 0.56, 0.26);
    petal.name = 'expert-' + i;
    petal.rotation.y = a;
    return petal;
  });
  part(moe, ball, gold, 0, 2.27, 0, 0.17, 0.20, 0.17);
  const towerLens = pivot(moe, 0, 2.27, 0);
  const student = pivot(moe, 3.63, -1.19, 0.98);
  part(student, ball, wood, 0, -0.08, 0, 0.48, 0.30, 0.96);
  part(student, cube, brass, 0, 0.05, -0.02, 0.75, 0.075, 1.12);
  part(student, cube, wood, 0, 0.23, -0.12, 0.58, 0.30, 0.57);
  part(student, round, brass, 0, 0.52, -0.26, 0.035, 0.67, 0.035);
  part(student, prism, silver, 0.23, 0.65, -0.25, 0.29, 0.27, 0.056);
  const studentGlow = makeGlowSprite(0xffdb9f, 1.58, 0);
  studentGlow.position.set(0, 0.24, 0.35);
  student.add(studentGlow);
  const propeller = part(student, cube, brass, 0, 0.01, -0.98, 0.64, 0.08, 0.045);
  const distillMat = light(0xffe6ae, 0);
  const distillation = link(moe, new THREE.Vector3(0.45, 1.84, 0.13), new THREE.Vector3(2.62, 2.26, 0.91), student.position, distillMat, 0.086);
  distillation.mesh.name = 'distill-arc';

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
      if (packet.visible) tether.path.getPoint((time * 0.78) % 1, packet.position);
    }
    if (coil.visible) {
      coilPhase = (cinemaAges ? time * 0.67 : coilPhase + dt * (0.15 + state.thinkSteps * 0.11)) % 1;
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
      distillation.mesh.visible = state.distillBeam;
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
  return { setInstalledOrgans, focusOrgan, setOrganTelemetry, update, reset, lensWorld, organWorld, screenPoints };
}

const GUDU_EXPRESSIONS = {
  // Eye height, brow tilt, mouth width, mouth height, cheek size, heat, outer hue, mid hue, core hue.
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

function makeCelCurlFlameMaterial({
  baseHex, midHex, coreHex, rimHex = 0xffa63a, contourHex = 0x9e2008,
  contourStrength = 0.36, speed = 3.5, amp = 0.088, opacity = 0.95, ySpan = 1.35, yOffset = 0.50,
}) {
  const uniforms = {
    uTime: { value: 0 },
    uBaseColor: { value: new THREE.Color(baseHex) },
    uMidColor: { value: new THREE.Color(midHex) },
    uCoreColor: { value: new THREE.Color(coreHex) },
    uRimColor: { value: new THREE.Color(rimHex) },
    uContourColor: { value: new THREE.Color(contourHex) },
    uContourStrength: { value: contourStrength },
    uPower: { value: 1.0 },
    uSpeed: { value: speed },
    uAmp: { value: amp },
    uOpacity: { value: opacity },
    uYSpan: { value: ySpan },
    uYOffset: { value: yOffset },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    toneMapped: true,
    vertexShader: `
      attribute vec3 color;
      uniform float uTime;
      uniform float uPower;
      uniform float uSpeed;
      uniform float uAmp;
      uniform float uYSpan;
      uniform float uYOffset;
      varying float vHeight;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      varying float vCurl;
      varying float vFluteLum;

      float hash3(vec3 p) {
        p = fract(p * 0.3183099 + 0.1);
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }
      float noise3(vec3 x) {
        vec3 i = floor(x);
        vec3 f = fract(x);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mix(hash3(i + vec3(0,0,0)), hash3(i + vec3(1,0,0)), f.x),
              mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
          mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x),
              mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y),
          f.z
        );
      }
      float fbm3(vec3 p) {
        return 0.56 * noise3(p)
             + 0.30 * noise3(p * 2.11 + vec3(1.7, -3.1, 0.9))
             + 0.14 * noise3(p * 4.23 - vec3(0.9, 2.3, -1.4));
      }
      vec3 curlFlow3(vec3 p) {
        float e = 0.22;
        float nx = fbm3(p + vec3(0.0, e, 0.0)) - fbm3(p - vec3(0.0, e, 0.0));
        float ny = fbm3(p + vec3(0.0, 0.0, e)) - fbm3(p - vec3(0.0, 0.0, e));
        float nz = fbm3(p + vec3(e, 0.0, 0.0)) - fbm3(p - vec3(e, 0.0, 0.0));
        return vec3(nx - ny, abs(nz) * 1.15, ny - nz);
      }

      void main() {
        float h = clamp((position.y + uYOffset) / uYSpan, 0.0, 1.0);
        vHeight = h;
        vFluteLum = clamp(dot(color, vec3(0.45, 0.40, 0.15)), 0.0, 1.2);

        vec3 flowPos = position * 2.70 - vec3(0.0, uTime * uSpeed, 0.0);
        float n = fbm3(flowPos) * 2.0 - 1.0;
        vec3 curl = curlFlow3(flowPos * 0.90 + vec3(3.1, -uTime * uSpeed * 0.38, 1.7));
        vCurl = n + curl.y * 0.62;

        float anchorMask = smoothstep(0.02, 0.54, h);
        float swayX = sin(uTime * (uSpeed * 0.62) + h * 4.3 + position.x * 2.1) * 0.062 * h * h;
        float swayZ = cos(uTime * (uSpeed * 0.50) + h * 3.4) * 0.038 * h * h;
        vec3 lickOffset = curl * (uAmp * 1.38 * anchorMask) + vec3(swayX, max(0.0, n) * 0.12 * h, swayZ);
        vec3 transformed = position + normal * (n * uAmp * (0.14 + 0.86 * anchorMask)) + lickOffset * clamp(uPower, 0.60, 1.30);

        vec4 mv = modelViewMatrix * vec4(transformed, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewDir = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform vec3 uBaseColor;
      uniform vec3 uMidColor;
      uniform vec3 uCoreColor;
      uniform vec3 uRimColor;
      uniform vec3 uContourColor;
      uniform float uContourStrength;
      uniform float uPower;
      uniform float uOpacity;
      varying float vHeight;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      varying float vCurl;
      varying float vFluteLum;

      void main() {
        float ndv = clamp(dot(normalize(vNormalView), normalize(vViewDir)), 0.0, 1.0);
        // Distinct 3-band cel-shaded flame tongues without whiteout clipping (peak radiance 0.85..1.25)
        float heatField = (1.0 - vHeight * 0.84) + vCurl * 0.22 + (vFluteLum - 0.5) * 0.24 + ndv * 0.20;
        float bandMid = smoothstep(0.28, 0.42, heatField);
        float bandHot = smoothstep(0.68, 0.82, heatField);

        vec3 col = mix(uBaseColor, uMidColor, bandMid);
        col = mix(col, uCoreColor, bandHot);

        // Warm cel contour shading along grazing silhouette so flame tongues read crisply inside the hearth
        float edgeShade = 1.0 - smoothstep(0.08, 0.38, ndv);
        col = mix(col, uContourColor, edgeShade * uContourStrength);
        float warmRim = smoothstep(0.42, 0.68, 1.0 - ndv) * (1.0 - edgeShade * 0.75) * (1.0 - smoothstep(0.84, 1.0, vHeight));
        col = mix(col, uRimColor, warmRim * 0.32);

        col *= (0.88 + 0.14 * clamp(uPower, 0.60, 1.28));
        col = min(col, vec3(1.26));

        float silhouette = smoothstep(0.03, 0.30, ndv + (1.0 - vHeight) * 0.20);
        float tipLickFade = 1.0 - smoothstep(0.91, 1.04, vHeight - vCurl * 0.11);
        gl_FragColor = vec4(col, clamp(uOpacity * silhouette * tipLickFade, 0.0, 1.0));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  mat.userData.tcAtmosphere = true;
  return { mat, uniforms };
}

function buildGudu(torso, stepFx, steamPlume) {
  // High-detail sculpted organic fire spirit Gudu positioned forward (+0.18m) at the optimal hearth arch viewing plane!
  const guduAssets = getGuduGeometries();
  const root = new THREE.Group();
  root.position.fromArray(castleMounts.face);
  root.name = 'gudu-hearth';
  torso.add(root);

  // 1. Cast-Iron Hearth Grate + Cracked Charred Oak Logs + Warm Subdued Coals
  const hearthBedSpec = makeHearthBedMaterial();
  const hearthBedMesh = new THREE.Mesh(guduAssets.hearthBed, hearthBedSpec.mat);
  hearthBedMesh.name = 'gudu-hearth-bed';
  hearthBedMesh.position.set(0, -0.52, -0.22);
  hearthBedMesh.scale.set(1.06, 1.08, 1.05);
  hearthBedMesh.receiveShadow = true;
  hearthBedMesh.layers.enable(1);
  root.add(hearthBedMesh);

  // Shifted +0.18m forward (from -0.32 to -0.14) so Gudu sits right at the arched copper hearth opening!
  const bodyAnchor = new THREE.Group();
  bodyAnchor.position.set(0, -0.04, -0.14);
  root.add(bodyAnchor);

  // 2. Three-Layer Cel-Shaded Volumetric Flame Tongues:
  // Outer coral-amber silhouette (#e84a18 -> #ff7b22) -> Middle golden stream (#ffb636) -> Compact ivory-gold heart (#fff1b8, <30% center below eyes)
  const mantleSpec = makeCelCurlFlameMaterial({
    baseHex: 0xd93812, midHex: 0xe84a18, coreHex: 0xff7b22, rimHex: 0xff9d2e, contourHex: 0x941e08,
    contourStrength: 0.44, speed: 3.3, amp: 0.088, opacity: 0.97, ySpan: 1.25, yOffset: 0.48,
  });
  const coreSpec = makeCelCurlFlameMaterial({
    baseHex: 0xf2681a, midHex: 0xff9e2a, coreHex: 0xffb636, rimHex: 0xffcf58, contourHex: 0xc83e0e,
    contourStrength: 0.18, speed: 4.4, amp: 0.064, opacity: 0.94, ySpan: 0.94, yOffset: 0.35,
  });
  const innerHeartSpec = makeCelCurlFlameMaterial({
    baseHex: 0xffb636, midHex: 0xffe184, coreHex: 0xfff1b8, rimHex: 0xfff4c2, contourHex: 0xe89220,
    contourStrength: 0.04, speed: 5.1, amp: 0.042, opacity: 0.91, ySpan: 0.72, yOffset: 0.28,
  });
  const crownSpec = makeCelCurlFlameMaterial({
    baseHex: 0xdc3b12, midHex: 0xf2681c, coreHex: 0xffa82e, rimHex: 0xffc652, contourHex: 0x961f08,
    contourStrength: 0.36, speed: 4.0, amp: 0.058, opacity: 0.96, ySpan: 0.62, yOffset: 0.14,
  });
  const handSpec = makeCelCurlFlameMaterial({
    baseHex: 0xe24214, midHex: 0xff8a22, coreHex: 0xffbe3e, rimHex: 0xffd264, contourHex: 0x9a2208,
    contourStrength: 0.32, speed: 3.9, amp: 0.034, opacity: 0.97, ySpan: 0.42, yOffset: 0.05,
  });

  const mantleFlame = new THREE.Mesh(guduAssets.flameMantle, mantleSpec.mat);
  const coreFlame = new THREE.Mesh(guduAssets.flameCore, coreSpec.mat);
  const innerHeartFlame = new THREE.Mesh(guduAssets.flameCore, innerHeartSpec.mat);
  mantleFlame.position.set(0, -0.06, 0);
  coreFlame.position.set(0, -0.10, 0.055);
  // Compact ivory-gold flame heart (<25% area) tucked low in the belly so eyes have a rich amber-orange backdrop!
  innerHeartFlame.position.set(0, -0.21, 0.092);
  innerHeartFlame.scale.set(0.46, 0.42, 0.46);
  mantleFlame.renderOrder = 1;
  coreFlame.renderOrder = 2;
  innerHeartFlame.renderOrder = 3;

  const crownAnchor = new THREE.Group();
  crownAnchor.name = 'gudu-flame-crown';
  crownAnchor.position.set(0, 0.44, -0.01);
  const crownFlame = new THREE.Mesh(guduAssets.flameCrown, crownSpec.mat);
  crownFlame.renderOrder = 2;
  crownAnchor.add(crownFlame);

  // Expressive Orange-Gold Teardrop Flame Hands for NPC Tutor Gestures
  const leftHandPivot = new THREE.Group();
  leftHandPivot.name = 'gudu-hand-left';
  leftHandPivot.position.set(-0.66, -0.15, 0.25);
  const leftHandMesh = new THREE.Mesh(guduAssets.leftHand, handSpec.mat);
  leftHandMesh.renderOrder = 4;
  leftHandPivot.add(leftHandMesh);

  const rightHandPivot = new THREE.Group();
  rightHandPivot.name = 'gudu-hand-right';
  rightHandPivot.position.set(0.66, -0.15, 0.25);
  const rightHandMesh = new THREE.Mesh(guduAssets.rightHand, handSpec.mat);
  rightHandMesh.renderOrder = 4;
  rightHandPivot.add(rightHandMesh);

  for (const m of [mantleFlame, coreFlame, innerHeartFlame, crownFlame, leftHandMesh, rightHandMesh]) {
    m.layers.enable(1);
  }
  bodyAnchor.add(mantleFlame, coreFlame, innerHeartFlame, crownAnchor, leftHandPivot, rightHandPivot);

  // 3. High-Contrast Deep Obsidian Eyes (#14080e) + Amber-Gold Iris Ring + Crisp Pure-White Catchlights + Flame Brow Ridges
  const face = new THREE.Group();
  face.name = 'gudu-face';
  face.position.set(0, -0.01, 0.39);
  bodyAnchor.add(face);

  const obsidianSocketMat = std(0x14080e, {
    roughness: 0.14, metalness: 0.12, emissive: 0x090306, emissiveIntensity: 0.08,
  });
  const amberIrisRingMat = new THREE.MeshStandardMaterial({
    color: 0xffa624, emissive: 0xc85c06, emissiveIntensity: 0.42,
    roughness: 0.16, metalness: 0.18, flatShading: true, toneMapped: true,
  });
  const pupilObsidianMat = new THREE.MeshBasicMaterial({ color: 0x14080e, toneMapped: true });
  const catchlightMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: true });
  const browBaseMat = std(0x9e240a, { roughness: 0.45, metalness: 0.08, emissive: 0xc83a10, emissiveIntensity: 0.28 });
  const browCrestMat = std(0xff9c2a, { roughness: 0.36, metalness: 0.06, emissive: 0xf27416, emissiveIntensity: 0.48 });
  const mouthObsidianMat = std(0x14080e, { roughness: 0.18, metalness: 0.12, emissive: 0x0c0408, emissiveIntensity: 0.10 });
  const throatMat = new THREE.MeshBasicMaterial({ color: 0xff9e3d, toneMapped: true });

  const sphereUnit = new THREE.SphereGeometry(1, 18, 14);
  function part3D(geo, mat, x, y, z, sx, sy, sz, parent = face, order = 5) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    m.renderOrder = order;
    m.layers.enable(1);
    parent.add(m);
    return m;
  }

  const browShape = new THREE.Shape();
  browShape.moveTo(-0.15, -0.015);
  browShape.quadraticCurveTo(-0.02, 0.062, 0.145, 0.024);
  browShape.quadraticCurveTo(0.165, 0.052, 0.12, 0.072);
  browShape.quadraticCurveTo(-0.03, 0.105, -0.155, 0.018);
  browShape.closePath();
  const browGeo = new THREE.ExtrudeGeometry(browShape, {
    depth: 0.032, bevelEnabled: true, bevelThickness: 0.010, bevelSize: 0.009, bevelSegments: 1, curveSegments: 12,
  });
  browGeo.center();

  const eyes = [-1, 1].map(side => {
    const eye = new THREE.Group();
    eye.position.set(side * 0.258, 0.102, 0.066);
    eye.rotation.y = side * 0.18;
    eye.name = side < 0 ? 'gudu-eye-left' : 'gudu-eye-right';
    face.add(eye);

    const frameGeo = side < 0 ? guduAssets.eyeFrameLeft : guduAssets.eyeFrame;
    part3D(frameGeo, obsidianSocketMat, 0, 0, 0, 1.12, 1.14, 1.08, eye, 5);
    // Deep glossy obsidian eyeball dome (#14080e) guaranteeing crisp readability from medium/wide shots
    part3D(sphereUnit, obsidianSocketMat, 0, 0, 0.008, 0.136, 0.154, 0.054, eye, 5);

    const iris = new THREE.Group();
    iris.position.set(-side * 0.012, 0.005, 0.022);
    eye.add(iris);
    // Warm amber-gold iris ring framing a large deep-obsidian pupil core
    part3D(guduAssets.crystalIris, amberIrisRingMat, 0, -0.004, 0, 0.96, 0.96, 0.88, iris, 6);
    part3D(sphereUnit, pupilObsidianMat, 0, 0.004, 0.034, 0.080, 0.096, 0.034, iris, 7);
    // Primary & secondary crisp pure-white catchlight sparkles
    part3D(sphereUnit, catchlightMat, -side * 0.006 + 0.035, 0.046, 0.062, 0.033, 0.037, 0.020, iris, 8);
    part3D(sphereUnit, catchlightMat, -side * 0.004 - 0.030, -0.036, 0.058, 0.015, 0.017, 0.018, iris, 8);

    // Expressive sculpted flame brow ridge perched above each eye
    const brow = new THREE.Group();
    brow.position.set(side * 0.258, 0.268, 0.086);
    brow.rotation.y = side * 0.16;
    face.add(brow);
    part3D(browGeo, browBaseMat, 0, -0.006, -0.006, side < 0 ? -1.06 : 1.06, 1.06, 1.0, brow, 6);
    part3D(browGeo, browCrestMat, 0, 0.004, 0.004, side < 0 ? -0.92 : 0.92, 0.86, 0.95, brow, 7);

    return { side, eye, iris, brow };
  });

  // 3D Sculpted Smile Crescent & Open-Mouth Cavity
  const mouth = new THREE.Group();
  mouth.name = 'gudu-mouth';
  mouth.position.set(0, -0.232, 0.090);
  face.add(mouth);

  const smileShape = new THREE.Shape();
  smileShape.moveTo(-0.88, 0.32);
  smileShape.quadraticCurveTo(0, -0.04, 0.88, 0.32);
  smileShape.bezierCurveTo(0.68, -0.82, -0.68, -0.82, -0.88, 0.32);
  const smileGeo = new THREE.ExtrudeGeometry(smileShape, {
    depth: 0.10, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.022, bevelSegments: 1, curveSegments: 14,
  });
  smileGeo.center();
  const smile = part3D(smileGeo, mouthObsidianMat, 0, 0, 0, 1, 1, 1, mouth, 6);
  const open = part3D(sphereUnit, mouthObsidianMat, 0, 0, -0.02, 0.68, 0.76, 0.26, mouth, 6);
  const innerTongue = part3D(sphereUnit, throatMat, 0, -0.22, 0.03, 0.42, 0.34, 0.18, mouth, 7);

  // 4. 36 Spiraling Rising Hearth Ember Sparks inside the brick chamber
  const EMBER_SPARKS = 36;
  const sparkGeo = new THREE.OctahedronGeometry(0.028, 0);
  const sparkMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: true });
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

  // Smoothed tutor hand & body pose channels
  const handCur = {
    lx: -0.66, ly: -0.16, lz: 0.22, lrx: 0.18, lry: 0.15, lrz: 0.35,
    rx: 0.66, ry: -0.16, rz: 0.22, rrx: 0.18, rry: -0.15, rrz: -0.35,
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
    const floatL = 0.035 * Math.sin(time * 3.8 + 0.6);
    const floatR = 0.035 * Math.sin(time * 3.8 + 2.4);
    switch (tutorPose) {
      case 'greet': {
        const wave = Math.sin(time * 9.4);
        return {
          lx: -0.64, ly: -0.20 + floatL, lz: 0.24, lrx: 0.20, lry: 0.22, lrz: 0.44,
          rx: 0.76 + 0.05 * wave, ry: 0.28 + 0.03 * Math.abs(wave), rz: 0.46,
          rrx: 0.16, rry: -0.22, rrz: -0.46 + 0.42 * wave,
          leanX: 0.03, leanZ: -0.07, hopY: 0.02 * Math.abs(wave),
        };
      }
      case 'explain': {
        const beatL = Math.sin(time * 5.4);
        const beatR = Math.sin(time * 5.4 + 1.4);
        return {
          lx: -0.78, ly: 0.02 + 0.045 * beatL, lz: 0.48, lrx: 0.42, lry: 0.35, lrz: 0.66 + 0.12 * beatL,
          rx: 0.78, ry: 0.02 + 0.045 * beatR, rz: 0.48, rrx: 0.42, rry: -0.35, rrz: -0.66 - 0.12 * beatR,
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
          lx: -0.72, ly: 0.44 + 0.06 * bounce, lz: 0.38, lrx: 0.14, lry: 0.18, lrz: 0.36 + 0.20 * pump,
          rx: 0.72, ry: 0.44 + 0.06 * bounce, rz: 0.38, rrx: 0.14, rry: -0.18, rrz: -0.36 - 0.20 * pump,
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
          lx: -0.66, ly: -0.16 + floatL, lz: 0.22, lrx: 0.18, lry: 0.16, lrz: 0.34 * breath,
          rx: 0.66, ry: -0.16 + floatR, rz: 0.22, rrx: 0.18, rry: -0.16, rrz: -0.34 * breath,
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
    const [eyeH, tilt, mouthW, mouthH, , power, outerHex, midHex, coreHex] = GUDU_EXPRESSIONS[name];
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

    // Update hearth ember bed & 3-layer GLSL curl-noise cel flame uniforms
    hearthBedSpec.uniforms.uTime.value = time;
    hearthBedSpec.uniforms.uHeat.value = clamp(0.45 + 0.55 * heat, 0.25, 1.35) * (1 - 0.35 * asleep);

    const activePower = power * (1 - 0.38 * asleep) * (tutorPose === 'cheer' ? 1.12 : 1.0);
    for (const spec of [mantleSpec, coreSpec, innerHeartSpec, crownSpec, handSpec]) {
      spec.uniforms.uTime.value = time;
      spec.uniforms.uPower.value = activePower;
    }
    mantleSpec.uniforms.uBaseColor.value.setHex(0xd63610);
    mantleSpec.uniforms.uMidColor.value.setHex(outerHex);
    mantleSpec.uniforms.uCoreColor.value.setHex(0xff7b22);
    crownSpec.uniforms.uBaseColor.value.setHex(0xd93812);
    crownSpec.uniforms.uMidColor.value.setHex(outerHex);
    crownSpec.uniforms.uCoreColor.value.setHex(midHex);
    handSpec.uniforms.uBaseColor.value.setHex(outerHex);
    handSpec.uniforms.uMidColor.value.setHex(midHex);
    handSpec.uniforms.uCoreColor.value.setHex(coreHex);
    coreSpec.uniforms.uBaseColor.value.setHex(outerHex);
    coreSpec.uniforms.uMidColor.value.setHex(midHex);
    coreSpec.uniforms.uCoreColor.value.setHex(coreHex);
    innerHeartSpec.uniforms.uBaseColor.value.setHex(coreHex);
    innerHeartSpec.uniforms.uMidColor.value.setHex(name === 'hiccup' ? 0xe8c4d8 : 0xffe184);
    innerHeartSpec.uniforms.uCoreColor.value.setHex(name === 'hiccup' ? 0xf5dce8 : 0xfff1b8);

    if (name === 'idle') {
      if (temperature < 0.70) {
        const coolK = (0.70 - temperature) / 0.75;
        mantleSpec.uniforms.uBaseColor.value.lerp(tempCool, coolK * 0.75);
        mantleSpec.uniforms.uMidColor.value.lerp(tempCool, coolK * 0.55);
        coreSpec.uniforms.uMidColor.value.lerp(tempCool, coolK * 0.45);
        crownSpec.uniforms.uBaseColor.value.lerp(tempCool, coolK * 0.75);
        handSpec.uniforms.uBaseColor.value.lerp(tempCool, coolK * 0.65);
      } else {
        const hotK = (temperature - 0.70) / 1.10;
        mantleSpec.uniforms.uBaseColor.value.lerp(tempHot, hotK * 0.65);
        coreSpec.uniforms.uCoreColor.value.lerp(innerHot, hotK * 0.45);
        crownSpec.uniforms.uBaseColor.value.lerp(tempHot, hotK * 0.65);
      }
    }

    const breath = 1 + 0.042 * Math.sin(time * 7.6) + 0.022 * Math.sin(time * 15.1);
    const tutorTarget = computeTutorTargets(time, breath);
    const blend = (dt > 0 && dt < 0.25) ? (1 - Math.exp(-dt * 14)) : 1.0;
    for (const k of Object.keys(handCur)) {
      handCur[k] = lerp(handCur[k], tutorTarget[k], blend);
    }

    leftHandPivot.position.set(handCur.lx, handCur.ly, handCur.lz);
    leftHandPivot.rotation.set(handCur.lrx, handCur.lry, handCur.lrz);
    rightHandPivot.position.set(handCur.rx, handCur.ry, handCur.rz);
    rightHandPivot.rotation.set(handCur.rrx, handCur.rry, handCur.rrz);
    const handScale = shy * (0.92 + 0.08 * breath) * (1 - 0.25 * asleep);
    leftHandPivot.scale.setScalar(handScale);
    rightHandPivot.scale.setScalar(handScale);

    const squashX = shy * (1 + 0.12 * gulp);
    const stretchY = shy * breath * (0.94 + 0.08 * power) * (1 - asleep * 0.18) * (1 - 0.08 * gulp);
    mantleFlame.scale.set(squashX, stretchY, squashX);
    coreFlame.scale.set(squashX * 0.79, stretchY * 0.81 * (1 - asleep * 0.20), squashX * 0.79);
    innerHeartFlame.scale.set(squashX * 0.46, stretchY * 0.42 * (1 - asleep * 0.28), squashX * 0.46);

    crownAnchor.position.y = 0.43 * stretchY;
    crownAnchor.rotation.z = -handCur.leanZ * 0.65 + 0.06 * Math.sin(time * 6.2);
    crownAnchor.rotation.x = -0.05 + 0.05 * Math.cos(time * 5.1);
    crownAnchor.scale.set(squashX, stretchY * (tutorPose === 'cheer' ? 1.14 : 1.0), squashX);

    bodyAnchor.position.y = -0.04 + handCur.hopY;
    bodyAnchor.rotation.x = handCur.leanX;
    bodyAnchor.rotation.z = handCur.leanZ
      + (name === 'curious' ? -0.08 : name === 'proud' ? 0.05 : 0)
      + (name === 'nervous' ? 0.042 * Math.sin(time * 21) : 0.020 * Math.sin(time * 2.6));

    face.scale.set(squashX, shy * (1 - asleep * 0.12), 1);
    face.position.y = -0.01 - 0.14 * (1 - shy) - 0.12 * asleep - 0.04 * gulp;

    const eyeOpen = eyeH * Math.max(0.08, blink * (1 - 0.96 * asleep) * (1 - 0.76 * gulp));
    for (const { side, eye, iris, brow } of eyes) {
      eye.scale.set(1 + 0.07 * (1 - eyeOpen), Math.max(0.12, eyeOpen), 1);
      const eyeY = 0.102 + side * (name === 'curious' ? 0.036 : 0);
      eye.position.y = eyeY;
      eye.rotation.z = side * (-0.24 * tilt);
      const lookX = tutorPose === 'point' ? 0.020 : tutorPose === 'think' ? 0.028 : (name === 'curious' ? -0.032 : name === 'nervous' ? 0.028 * Math.sin(time * 9) : -side * 0.012);
      iris.position.x = lookX;
      brow.position.y = eyeY + 0.132 + 0.036 * Math.min(1.15, eyeOpen) + 0.010 * Math.sin(time * 5.2 + side);
      brow.rotation.z = side * (-0.34 * tilt + 0.05 * Math.sin(time * 4.1));
    }

    const speaking = tutorPose === 'explain' || tutorPose === 'greet' || tutorPose === 'cheer';
    const talkPulse = speaking ? (0.5 + 0.5 * Math.sin(time * 11.2)) : 0;
    open.visible = anticipation > 0.12 || speaking || name === 'curious' || name === 'hiccup' || name === 'nervous';
    innerTongue.visible = open.visible;
    smile.visible = !open.visible;
    innerTongue.position.y = -0.22 + 0.04 * Math.sin(time * 12.0);
    mouth.scale.set(
      0.28 * mouthW + 0.10 * anticipation + 0.04 * talkPulse,
      0.17 * mouthH + 0.18 * anticipation + 0.09 * talkPulse,
      1
    );
    mouth.position.y = -0.232 - 0.045 * anticipation;

    // Update 36 spiraling rising hearth ember sparks inside the brick chamber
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

    // Multi-frequency real-time flickering warm-orange furnace PointLight
    if (!furnaceLight.color.equals(appliedColor)) litColor.copy(furnaceLight.color);
    if (name === 'idle') appliedColor.copy(litColor);
    else appliedColor.copy(litColor).lerp(emotionLight.setHex(name === 'hiccup' ? 0x9861aa : midHex), name === 'hiccup' ? 0.88 : 0.38);
    furnaceLight.color.copy(appliedColor);

    const flicker = 1.0
      + 0.075 * Math.sin(time * 13.7)
      + 0.048 * Math.sin(time * 23.3 + 1.1)
      + 0.028 * Math.cos(time * 37.1);
    const brightness = clamp(activePower, 0.45, 1.24) * (1 - 0.50 * asleep) * flicker;
    furnaceLight.intensity = (8.2 + 10.2 * heat) * brightness;
    furnaceLight.position.set(
      0.038 * Math.sin(time * 11.3) + handCur.leanZ * 0.12,
      0.08 + 0.028 * Math.cos(time * 15.7) + handCur.hopY * 0.35,
      0.78 + 0.024 * Math.sin(time * 19.1)
    );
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
    sag,
    update,
    isHiccup(beat) { return expression(beat) === 'hiccup' ? 1 : 0; },
    getGuduAnchor(out = new THREE.Vector3()) { return face.localToWorld(out.set(0, 0.015, 0.08)); },
    reset() {
      mood = 'idle';
      tutorPose = 'idle';
      start = lastTime = 0;
      hiccupSparkFired = false;
      setTemperatureMood();
      update(0, 0, 0, null);
    },
  };
}

function buildPendulums(torso, matIron, matBrass) {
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

  // 1. Aft triangular truss crane cargo hook + pulley block
  if (castleMounts.craneTip) {
    const cranePivot = makePendulum(castleMounts.craneTip, 4.4, 0.22, 1.35);
    const cable = bindMetallicIBL(cyl(0.018, 0.018, 1.08, 6, matIron, 0, -0.54, 0), matIron);
    const blockHousing = bindMetallicIBL(box(0.20, 0.26, 0.14, matIron, 0, -1.12, 0), matIron);
    const shackle = bindMetallicIBL(cyl(0.075, 0.075, 0.16, 10, matBrass, 0, -1.12, 0), matBrass);
    shackle.rotation.x = Math.PI / 2;
    const hookCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -1.24, 0),
      new THREE.Vector3(0, -1.36, 0.02),
      new THREE.Vector3(0.11, -1.48, 0),
      new THREE.Vector3(0.02, -1.62, 0),
      new THREE.Vector3(-0.12, -1.56, 0),
      new THREE.Vector3(-0.10, -1.45, 0),
    ]);
    const hookMesh = bindMetallicIBL(new THREE.Mesh(new THREE.TubeGeometry(hookCurve, 16, 0.038, 7, false), matIron), matIron);
    hookMesh.castShadow = true;
    cranePivot.add(cable, blockHousing, shackle, hookMesh);
  }

  // 2. Hanging wrought-iron & amber glass storm lanterns on bow-port & starboard study davits
  const lanternGlassMat = new THREE.MeshBasicMaterial({ color: 0xffd57e, toneMapped: false });
  const hooks = castleMounts.lanternHooks || [[-2.78, 5.72, 2.66], [3.48, 5.02, 2.52]];
  hooks.forEach((pos, idx) => {
    const lPivot = makePendulum(pos, 5.6 + idx * 0.5, 0.20, 0.68);
    const chain = bindMetallicIBL(cyl(0.016, 0.016, 0.28, 5, matIron, 0, -0.14, 0), matIron);
    const cap = bindMetallicIBL(cone(0.20, 0.14, 6, matIron, 0, -0.30, 0), matIron);
    const glassCore = cyl(0.13, 0.10, 0.26, 6, lanternGlassMat, 0, -0.45, 0);
    const baseCup = bindMetallicIBL(cyl(0.12, 0.08, 0.08, 6, matBrass, 0, -0.60, 0), matBrass);
    const halo = makeGlowSprite(0xffbe58, 1.28, 0.62);
    halo.position.y = -0.45;
    lPivot.add(chain, cap, glassCore, baseCup, halo);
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
];
let legGeometry;
let spillTexture;

function makeSectorGearGeometry() {
  const shape = new THREE.Shape();
  const teeth = 8;
  const aStart = -Math.PI * 0.62, aEnd = Math.PI * 0.36;
  const rIn = 0.16, rRoot = 0.36, rTip = 0.45;
  shape.moveTo(rIn * Math.cos(aStart), rIn * Math.sin(aStart));
  for (let i = 0; i < teeth; i++) {
    const t0 = aStart + (i / teeth) * (aEnd - aStart);
    const step = (aEnd - aStart) / teeth;
    shape.lineTo(rRoot * Math.cos(t0), rRoot * Math.sin(t0));
    shape.lineTo(rTip * Math.cos(t0 + step * 0.24), rTip * Math.sin(t0 + step * 0.24));
    shape.lineTo(rTip * Math.cos(t0 + step * 0.58), rTip * Math.sin(t0 + step * 0.58));
    shape.lineTo(rRoot * Math.cos(t0 + step * 0.80), rRoot * Math.sin(t0 + step * 0.80));
  }
  for (let k = 8; k >= 0; k--) {
    const a = aStart + (k / 8) * (aEnd - aStart);
    shape.lineTo(rIn * Math.cos(a), rIn * Math.sin(a));
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.085, bevelEnabled: true, bevelThickness: 0.016, bevelSize: 0.014, bevelSegments: 1,
  });
  geo.center();
  geo.rotateY(Math.PI / 2);
  return geo;
}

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

function buildGait(group, torso, brass, iron, _wood, shadow, stepFx) {
  if (!legGeometry) {
    legGeometry = {
      bearing: new THREE.SphereGeometry(1, 14, 10),
      collar: new THREE.CylinderGeometry(1, 1, 1, 12),
      hex: new THREE.CylinderGeometry(1, 1, 1, 6),
      girder: new THREE.BoxGeometry(1, 1, 1),
      clawTip: new THREE.ConeGeometry(1, 1, 6),
      sectorGear: makeSectorGearGeometry(),
      patch: new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    };
  }
  const g = legGeometry;
  const rig = new THREE.Group();
  rig.name = 'ik-leg-rig';
  torso.add(rig);
  const batches = new Map();
  function part(parent, geometry, mat, x, y, z, sx, sy, sz) {
    const key = geometry.id + ':' + mat.id;
    if (!batches.has(key)) batches.set(key, { geometry, mat, parts: [] });
    const joint = new THREE.Object3D();
    joint.position.set(x, y, z);
    joint.scale.set(sx, sy, sz);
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

    // 1. Cast-Iron Hip Pauldron Armor + Exposed Beveled Brass Sector-Gear Rack
    part(hip, g.bearing, iron, side * 0.08, 0.04, 0, 0.44, 0.42, 0.46);
    part(hip, g.girder, iron, side * 0.20, -0.10, 0, 0.26, 0.36, 0.48);
    part(hip, g.hex, brass, side * 0.36, 0.0, 0, 0.20, 0.14, 0.20).rotation.z = Math.PI / 2;
    const sector = part(hip, g.sectorGear, brass, side * 0.30, -0.06, 0.05, 1, 1, 1);

    // 2. A-Frame Hollow Steel Truss Thigh (twin splayed girders + cross struts + brass X-ties)
    for (const fz of [-1, 1]) {
      const strut = part(hip, g.girder, iron, side * 0.04, -0.66, fz * 0.14, 0.13, 1.12, 0.11);
      strut.rotation.x = -fz * 0.11;
    }
    part(hip, g.girder, brass, side * 0.05, -0.36, 0, 0.16, 0.085, 0.38);
    part(hip, g.girder, iron, side * 0.04, -0.88, 0, 0.16, 0.085, 0.26);
    const diagA = part(hip, g.girder, brass, side * 0.05, -0.62, 0, 0.055, 0.56, 0.055);
    diagA.rotation.x = 0.52;
    const diagB = part(hip, g.girder, brass, side * 0.05, -0.62, 0, 0.055, 0.56, 0.055);
    diagB.rotation.x = -0.52;

    // 3. Forged Knee Drum + Brass Bleed-Valve Nozzle + Box-Section Industrial Shin
    part(shin, g.bearing, iron, 0, 0, 0, 0.31, 0.30, 0.33);
    part(shin, g.hex, brass, side * 0.26, 0, 0, 0.19, 0.14, 0.19).rotation.z = Math.PI / 2;
    // Knee steam bleed-valve nozzle pointing outward
    const bleedNozzle = part(shin, g.collar, brass, side * 0.31, -0.10, 0.08, 0.05, 0.14, 0.05);
    bleedNozzle.rotation.z = -side * 1.15;
    for (const fz of [-0.09, 0.09]) {
      part(shin, g.girder, iron, 0, -0.64, fz, 0.17, 1.08, 0.095);
    }
    part(shin, g.collar, brass, 0, -0.44, 0, 0.21, 0.11, 0.22);
    part(shin, g.collar, brass, 0, -1.02, 0, 0.24, 0.14, 0.25);

    // 4. Articulated Three-Toed Mechanical Talon Foot (2 forward splayed claws + 1 rear anchor spur)
    part(shoe, g.girder, iron, 0, 0.05, 0.0, 0.48, 0.20, 0.48);
    part(shoe, g.hex, brass, 0, 0.14, 0.0, 0.26, 0.11, 0.26);
    const toeSpecs = [
      [-0.44, 0.19, 1],   // Front-left talon (yaw, zOff, dirSign)
      [0.44, 0.19, 1],    // Front-right talon
      [Math.PI, -0.18, 1], // Rear anchor spur talon
    ];
    const toes = toeSpecs.map(([tYaw, zOff]) => {
      const toeYawGroup = new THREE.Group();
      toeYawGroup.position.set(Math.sin(tYaw) * 0.18, -0.01, zOff);
      toeYawGroup.rotation.y = tYaw;
      shoe.add(toeYawGroup);

      const toeFlex = new THREE.Group();
      toeYawGroup.add(toeFlex);

      // Proximal cast-iron phalanx + brass knuckle pin + curved tapered brass/iron talon claw
      const phalanx = part(toeFlex, g.girder, iron, 0, -0.04, 0.20, 0.17, 0.13, 0.36);
      phalanx.rotation.x = 0.16;
      part(toeFlex, g.collar, brass, 0, -0.05, 0.36, 0.085, 0.19, 0.085).rotation.z = Math.PI / 2;
      const tip = part(toeFlex, g.clawTip, brass, 0, -0.09, 0.52, 0.095, 0.32, 0.11);
      tip.rotation.x = Math.PI * 0.60;
      return toeFlex;
    });

    // 5. Twin-Linked Parallel Telescoping Brass Hydraulic Cylinders (paired front & aft barrels + rods!)
    const hydraulics = [-0.13, 0.13].map(zOffset => ({
      zOffset,
      barrel: part(rig, g.collar, iron, 0, 0, 0, 0.088, 1, 0.088),
      gland: part(rig, g.hex, brass, 0, 0, 0, 0.106, 0.11, 0.106),
      rod: part(rig, g.collar, brass, 0, 0, 0, 0.054, 1, 0.054),
    }));

    return {
      x, z, phase, side, hip, shin, shoe, sole, sector, toes, hydraulics,
      nominal: new THREE.Vector3(), previous: new THREE.Vector3(), from: new THREE.Vector3(),
      to: new THREE.Vector3(), contact: new THREE.Vector3(), kneeWorld: new THREE.Vector3(),
      ground: 0, swing: 1, duration: 0.19, impact: 2, wasSwing: false, steamVentPending: false,
    };
  });

  // Keep the full articulated rig, but draw each geometry and alloy only once.
  const localPose = new THREE.Matrix4();
  for (const batch of batches.values()) {
    const { geometry, mat, parts } = batch;
    const mesh = bindMetallicIBL(new THREE.InstancedMesh(geometry, mat, parts.length), mat);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.layers.enable(1);
    rig.add(mesh);
    batch.mesh = mesh;
  }

  const spills = [0, 1].map(() => {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffc46b, map: getSpillTexture(), transparent: true, depthWrite: false,
      blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3, toneMapped: false,
    });
    const mesh = new THREE.Mesh(g.patch, mat);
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
    worldPoint.y = y + 0.031;
    group.worldToLocal(patch.position.copy(worldPoint));
    group.getWorldQuaternion(inverseRotation).invert();
    patchRotation.setFromUnitVectors(UP, planeNormal);
    patch.quaternion.copy(inverseRotation).multiply(patchRotation).multiply(yawQuaternion);
    patch.scale.set(scaleX, 1, scaleZ);
  }

  function updateSpill(grounded, windows, heat) {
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
      if (leg.z < 0) back += leg.ground; else front += leg.ground;
    }

    initialized = grounded && !shot;
    const level = replant || shot || !grounded ? 1 : 1 - Math.exp(-dt * 13);
    const base = grounded ? support / legs.length : root.y;
    stanceY = lerp(stanceY, base, level);
    pitch = lerp(pitch, grounded ? clamp(-(front - back) * 0.12, -0.20, 0.20) : 0, level);
    roll = lerp(roll, grounded ? clamp((right - left) * 0.09, -0.20, 0.20) : 0, level);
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
    shadow.visible = grounded;
    if (grounded) {
      alignPatch(shadow, 0, 0, 1, 1);
      shadow.position.y += 0.011;
      shadow.quaternion.multiply(patchRotation.setFromAxisAngle(a.set(1, 0, 0), -Math.PI / 2));
    }
    return result;
  }

  return { update, updateSpill, reset, setSurfaceSampler };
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

export function createCastle({ cinematic = false } = {}) {
  const group = new THREE.Group();
  group.name = 'moving-castle';
  const stepFx = createFx(group, 112, { worldSpace: true, blending: THREE.NormalBlending });
  const torso = new THREE.Group();
  torso.scale.setScalar(CASTLE_SCALE);
  group.add(torso);
  const groundShadow = makeContactShadow(3.8, 0.62);
  groundShadow.position.y = 0.06;
  group.add(groundShadow);

  const { plasterGrain, matWood, matWoodDark, matIron, matCopper, matBrass, matLeather } = baseMaterials();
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

  // The return of the copper cap overlaps the seam above the cast brass bezel.
  const [fx, fy, fz] = castleMounts.face;
  const browGeo = new THREE.TorusGeometry(1.34, 0.102, 10, 36, Math.PI * 0.76);
  browGeo.rotateZ(Math.PI * 0.12);
  const brow = bindMetallicIBL(new THREE.Mesh(browGeo, matCopper), matCopper);
  brow.position.set(fx, fy - 0.06, fz + 0.025);
  brow.scale.set(1, 1.016, 1.45);
  const studs = bindMetallicIBL(new THREE.InstancedMesh(new THREE.SphereGeometry(0.044, 8, 6), matBrass, 9), matBrass);
  const studPose = new THREE.Matrix4();
  for (let i = 0; i < studs.count; i++) {
    const angle = Math.PI * (0.14 + 0.09 * i);
    studs.setMatrixAt(i, studPose.makeTranslation(1.34 * Math.cos(angle), 1.34 * Math.sin(angle), 0.096));
  }
  brow.add(studs);
  torso.add(brow);

  // 2. Animated breathing bellows
  const bellows = buildBellows(matLeather, matBrass);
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

  // 5. 3D Volumetric Curl-Noise Flame Spirit Gudu inside the 1.35m deep recessed firebrick hearth
  const gudu = buildGudu(torso, stepFx, steamPlume);
  steamPlume.mesh.layers.enable(1);
  gudu.furnaceLight.layers.enable(1);
  const { furnaceLight, setTemperatureMood, setGuduMood, setGuduTutorPose, getGuduTutorPose, getGuduAnchor } = gudu;

  // 6. Four translucent warm study window panes revealing the 3D recessed miniature bookshelves & lamps behind them!
  const paneOrient = new THREE.Euler();
  const windows = castleMounts.panes.map(([x, y, z, width, height, roll, yaw], i) => {
    const paneMat = std(0x524955, {
      roughness: 0.16, metalness: 0.14, transparent: true, opacity: 0.36,
      emissive: 0xb27a46, emissiveIntensity: 0.22, side: THREE.DoubleSide,
    });
    const pane = bindMetallicIBL(new THREE.Mesh(new THREE.PlaneGeometry(width, height), paneMat), paneMat);
    pane.name = 'bay-pane-' + i;
    pane.position.set(x, y, z);
    paneOrient.set(0, yaw, roll, 'YXZ');
    pane.quaternion.setFromEuler(paneOrient);
    torso.add(pane);

    const glow = makeGlowSprite(0xffc46b, Math.max(1.6, width * 1.65), 0);
    const fwd = new THREE.Vector3(0, 0, 0.12).applyQuaternion(pane.quaternion);
    glow.position.set(x + fwd.x, y + fwd.y, z + fwd.z);
    glow.visible = false;
    torso.add(glow);
    return { paneMat, glow, lit: false, litAt: -10, phase: i * 1.6 };
  });

  // 7. Machined Dual-Metal Beveled Exterior Gear Trains + Quadruped Mechanical Legs + Spring-Damper Pendulums
  const gears = buildMachinedGears(torso, matBrass, matCopper, matIron);
  const pendulums = buildPendulums(torso, matIron, matBrass);
  const gait = buildGait(group, torso, matBrass, matIron, matWoodDark, groundShadow, stepFx);
  const setSurfaceSampler = gait.setSurfaceSampler;

  // ---------- 蒸汽翅膀 ----------
  const wingMat = toonMaterial({
    map: makeStuccoTex(0xffefd3, 0xd0a780), side: THREE.DoubleSide, emissive: 0x3a1e0c, emissiveIntensity: 0.22,
  });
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
    const edgePts = shape.getPoints(12).map(({ x, y }) => new THREE.Vector3(x, camber(x, -y) + 0.016, -y));
    child.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(edgePts), wingEdgeMat));
    function rib(x1, z1, x2, z2, thick = 0.11) {
      const dx = x2 - x1, dz = z2 - z1;
      const len = Math.hypot(dx, dz);
      const m = bindMetallicIBL(box(len, 0.1, thick, matBrass, (x1 + x2) / 2, 0.055, (z1 + z2) / 2), matBrass);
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

  // 2. Observation Terrace (terrace: carries the 3 Master Heads & Compass, rises smoothly with builtFloors!)
  const terrace = new THREE.Group();
  torso.add(terrace);
  terrace.add(box(5.08, 0.12, 1.24, matWood, 0, 0.04, 0.30));
  terrace.add(bindMetallicIBL(box(5.22, 0.13, 1.34, matIron, 0, -0.02, 0.30), matIron));
  terrace.add(bindMetallicIBL(box(5.30, 0.052, 1.42, matBrass, 0, 0.085, 0.30), matBrass));
  terrace.add(bindMetallicIBL(box(5.24, 0.040, 1.36, matBrass, 0, -0.085, 0.30), matBrass));

  // Four corner cast-iron & brass ball-finial newel posts + 2 central bay newel posts on the Observation Terrace!
  for (const [nx, nz] of [[-2.56, 0.94], [-0.86, 0.94], [0.86, 0.94], [2.56, 0.94], [-2.56, -0.32], [2.56, -0.32]]) {
    addNewelPost(terrace, nx, 0.10, nz, 0.56);
  }
  // Turned-brass balusters & wrought-iron filigree scroll rings across the front & side wings of the Terrace!
  addBalustradeRun(terrace, -2.48, 0.94, -0.94, 0.94, 0.10, 0.25);
  addBalustradeRun(terrace, -0.78, 0.94, 0.78, 0.94, 0.10, 0.25);
  addBalustradeRun(terrace, 0.94, 0.94, 2.48, 0.94, 0.10, 0.25);
  addBalustradeRun(terrace, -2.56, -0.24, -2.56, 0.86, 0.10, 0.25);
  addBalustradeRun(terrace, 2.56, -0.24, 2.56, 0.86, 0.10, 0.25);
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

  // ---------- 三位师傅头 ----------
  const goggleRingGeo = beveledRingGeo(0.16, 0.10, 0.05, 16);
  const heads = [];
  const headX = [-2.05, 0, 2.05];
  LAYERS.forEach((layer, i) => {
    const g = new THREE.Group();
    g.position.set(headX[i], 0.95, 0.6);
    g.add(bindMetallicIBL(cyl(0.075, 0.11, 0.5, 8, matIron, 0, -0.55, 0), matIron));
    g.add(bindMetallicIBL(cyl(0.2, 0.22, 0.1, 12, matIron, 0, -0.78, 0), matIron));
    const headMat = new THREE.MeshStandardMaterial({ color: 0x8a7d72, roughness: 0.55, metalness: 0.25, emissive: 0x000000, emissiveIntensity: 0 });
    const skull = sphere(0.42, headMat, 0, 0, 0, 18, 14);
    skull.scale.set(1, 0.95, 0.96);
    g.add(skull);
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x2a2320 });
    g.add(sphere(0.068, eyeMat, -0.14, 0.04, 0.349, 8, 6));
    g.add(sphere(0.068, eyeMat, 0.14, 0.04, 0.349, 8, 6));
    const capMat = new THREE.MeshStandardMaterial({ color: 0x494150, roughness: 0.55, metalness: 0.3, emissive: 0x000000, emissiveIntensity: 0 });
    if (i === 0) {
      const brim = cyl(0.52, 0.54, 0.07, 14, capMat, 0, 0.33, 0);
      g.add(brim);
      g.add(cone(0.42, 0.72, 14, capMat, 0, 0.36, 0));
    } else if (i === 1) {
      g.add(cyl(0.43, 0.45, 0.25, 14, capMat, 0, 0.4, 0));
      g.add(sphere(0.42, capMat, 0, 0.46, -0.02, 14, 8));
      const gog = bindMetallicIBL(new THREE.Mesh(goggleRingGeo, matBrass), matBrass);
      gog.position.set(-0.14, 0.04, 0.38);
      g.add(gog);
      const gog2 = bindMetallicIBL(gog.clone(), matBrass);
      gog2.position.x = 0.14;
      g.add(gog2);
    } else {
      g.add(cyl(0.38, 0.4, 0.3, 14, capMat, 0, 0.4, 0));
      g.add(cyl(0.28, 0.3, 0.12, 14, capMat, 0, 0.58, 0));
      g.add(sphere(0.12, capMat, -0.11, 0.72, 0, 10, 8));
      g.add(sphere(0.12, capMat, 0.11, 0.72, 0, 10, 8));
      g.add(cone(0.13, 0.24, 8, capMat, 0, 0.52, 0));
    }
    const label = makeTextSprite({
      title: layer.name, width: 230, height: 84, bg: 'rgba(14,13,34,0.92)',
      border: hex(layer.headColor), borderWidth: 5, titleColor: '#fff3da', titleSize: 50,
      radius: 24, pad: 10, scale: 0.78, weight: 700, brass: hex(layer.headColor),
    });
    // Permanently hide rooftop floating layer plaques so the upper ship silhouette stays clean and uncluttered
    label.position.set(i === 0 ? -0.96 : i === 1 ? 3.95 : 1.72, i === 1 ? 1.92 : 0.88, 0.78);
    label.renderOrder = 2;
    label.visible = false;
    g.add(label);
    const glow = makeGlowSprite(layer.headColor, 3.0, 0);
    glow.position.set(0, 0.05, -0.08);
    g.add(glow);
    batchTrim(g, [capMat, eyeMat, matBrass, matIron]);
    terrace.add(g);
    heads.push({ group: g, headMat, eyeMat, capMat, glow, label, layerColor: layer.headColor, phase: i * 1.7, state: 'idle', baseY: 0.95, labelY: label.position.y });
  });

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
  const organs = buildOrgans(torso, terrace, matBrass, matIron, matWood);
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
    heads.forEach(({ group: head }) => { head.visible = false; });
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
      w.paneMat.color.set(0xffe5a8);
      w.paneMat.emissive.set(0xffb347);
      w.paneMat.emissiveIntensity = 1.75;
      w.paneMat.opacity = 0.48;
      w.glow.visible = true;
      w.glow.material.opacity = 0.50;
    } else {
      w.paneMat.color.set(0x524955);
      w.paneMat.emissive.set(0xb27a46);
      w.paneMat.emissiveIntensity = 0.22;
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

  function setHeads(activeIndex, built) {
    heads.forEach((h, i) => {
      if (activeIndex < 3 && i === activeIndex) {
        h.state = 'active';
        h.headMat.color.set(0xfff0d2);
        h.headMat.emissive.set(h.layerColor);
        h.headMat.emissiveIntensity = 0.45;
        h.eyeMat.color.set(0xfff6c8);
        h.capMat.color.set(h.layerColor);
        h.capMat.emissive.set(h.layerColor);
        h.capMat.emissiveIntensity = 0.55;
        h.label.material.opacity = 0;
        h.labelScale = 0;
        h.label.visible = false;
      } else if (i < built) {
        h.state = 'done';
        h.headMat.color.set(0xe6d3b3);
        h.headMat.emissive.set(h.layerColor);
        h.headMat.emissiveIntensity = 0.12;
        h.eyeMat.color.set(h.layerColor);
        h.capMat.color.set(h.layerColor).multiplyScalar(0.7);
        h.capMat.emissive.set(h.layerColor);
        h.capMat.emissiveIntensity = 0.18;
        h.label.material.opacity = 0;
        h.labelScale = 0;
        h.label.visible = false;
      } else {
        h.state = 'idle';
        h.headMat.color.set(0x776c66);
        h.headMat.emissive.set(0x000000);
        h.headMat.emissiveIntensity = 0;
        h.eyeMat.color.set(0x2a2320);
        h.capMat.color.set(0x443d4e);
        h.capMat.emissive.set(0x000000);
        h.capMat.emissiveIntensity = 0;
        h.label.material.opacity = 0;
        h.labelScale = 0;
        h.label.visible = false;
      }
    });
  }
  setHeads(0, 0);

  function setLabelsVisible(visible) {
    castleLabelsVisible = Boolean(visible);
    heads.forEach(h => {
      h.label.visible = false;
    });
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
    const topY = FLOOR_BASE_Y + builtFloors * FLOOR_H + 0.35;
    const g = new THREE.Group();
    g.position.set(0.95, topY, 0.3);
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

  const shared = new Set([matWood, matWoodDark, matIron, matCopper, matBrass, matLeather, matBeam]);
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
    setHeads(-1, 0);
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
      w.paneMat.emissive.setHex(0xffc46b);
      w.paneMat.emissiveIntensity = 0.22 + (1.58 + 0.24 * Math.sin(time * 2.8 + w.phase)) * lit * furnacePower;
      w.paneMat.opacity = 0.34 + 0.16 * lit;
      w.glow.visible = lit > 0.002;
      w.glow.material.opacity = (0.18 + 0.035 * Math.sin(time * 2.2 + w.phase)) * lit * furnacePower;
      windowPower += lit;
    });
    gait.updateSpill(grounded, windowPower, furnacePower);

    terraceCur += (terraceY - terraceCur) * Math.min(1, dt * 3.2);
    terrace.position.y = terraceCur;
    organs.update(dt, time, shot?.organAges);
    if (shot) flightK = wingDeploy;
    else flightK += ((flightMode ? 1 : 0) - flightK) * Math.min(1, dt * 4);
    wingMat.emissiveIntensity = 0.22 + flightK * (0.55 + 0.15 * Math.sin(time * 4.4));
    wingMat.emissive.setRGB(0.23 + 0.5 * flightK, 0.12 + 0.3 * flightK, 0.05 + 0.08 * flightK);

    heads.forEach((h) => {
      const bobH = h.state === 'active' ? Math.sin(time * 3.1 + h.phase) * 0.07 : Math.sin(time * 1.5 + h.phase) * 0.02;
      h.group.position.y = h.baseY + bobH;
      h.label.visible = false;
      if (h.state === 'active') {
        h.glow.material.opacity = 0.48 + 0.12 * Math.sin(time * 3.4);
        h.group.rotation.y = Math.sin(time * 1.1 + h.phase) * 0.16;
        const gs = 2.9 + 0.2 * Math.sin(time * 3.0);
        h.glow.scale.set(gs, gs, 1);
      } else if (h.state === 'done') {
        h.glow.material.opacity = 0.14;
        h.group.rotation.y = 0;
      } else {
        h.glow.material.opacity = 0;
        h.group.rotation.y = 0;
      }
    });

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
  const litPane = new THREE.Color(0xffdc9e);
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
    if (Array.isArray(labels.heads)) {
      labels.heads.forEach((name, i) => { if (heads[i] && name) retextSprite(heads[i].label, { title: name }); });
    }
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

  return {
    group, torso, chimneyTip, bowlAnchor, bowlGroup, furnaceLight, windows, floors,
    update, reset, addFloor, attachStarToken, setWindowLit, setBowlVisual, setHeads, updateBeams,
    setFlightVisualMode, applyLabels, setLabelsVisible, setTemperatureMood, setSurfaceSampler,
    setGuduMood, setExpression: setGuduMood, setGuduTutorPose, getGuduTutorPose, getGuduAnchor, setCinemaBeat,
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
