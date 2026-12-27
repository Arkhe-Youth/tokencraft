// 蒸汽活字与星象观测工坊巨舰：铆接叠甲锅炉腹 + 三层半木构藏书阁 + 四联风琴排烟管 + 立体火灵咕嘟 + 重工四足 + 教学舱室
import * as THREE from '../vendor/three/three.module.js';
import { TOKEN_BY_ID, LAYERS } from './data.js';
import {
  batchTrim, makeTextSprite, makeGlowSprite, glowTexture, retextSprite, makeContactShadow,
  toonMaterial, makeStuccoTex, makeWoodTex, makeCopperTex, makeBalloonTex,
} from './helpers.js';
import { createFx } from './fx.js';
import { castleMeshes, castleMounts } from './assets/castle-glb.js';

export const CASTLE_SCALE = 0.66;
export const FLOOR_BASE_Y = 8.10;
export const FLOOR_H = 0.24;
const FLOOR_VIS_H = 0.22;
const { clamp, lerp, smoothstep } = THREE.MathUtils;
const CABINS = ['transformer', 'compass', 'ragAirship', 'rlvrCoil', 'mcpArms', 'moeTower'];

let hullParts;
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
    color: 0xffffff, vertexColors: true, metalness: 0.06, roughness: 0.58,
    emissive: 0xff5d1a, emissiveIntensity: 1.18, metallic: false,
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
  // Single InstancedMesh of 60 smooth indexed cumulus cloud spheres streaming from all 4 chimneys!
  const CLOUD_COUNT = 60;
  const geo = new THREE.SphereGeometry(0.56, 24, 18);
  const posAttr = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < posAttr.count; i++) {
    v.fromBufferAttribute(posAttr, i);
    const dir = v.clone().normalize();
    // Smooth multi-lobe cauliflower cumulus silhouette on indexed SphereGeometry -> silky smooth vertex normals!
    const lobe1 = Math.sin(dir.x * 3.1 + 0.5) * Math.cos(dir.y * 2.9 - 0.3) * Math.sin(dir.z * 3.3 + 0.9);
    const lobe2 = Math.cos(dir.x * 5.4 - dir.z * 4.8) * Math.sin(dir.y * 5.1 + 0.4);
    const puff = 1.0 + 0.20 * lobe1 + 0.10 * lobe2 + 0.08 * Math.max(0, dir.y);
    v.multiplyScalar(puff);
    posAttr.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();

  // Per-instance [age, seed, sootMix, opacity]
  const puffData = new Float32Array(CLOUD_COUNT * 4);
  const puffAttr = new THREE.InstancedBufferAttribute(puffData, 4).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('aPuff', puffAttr);

  const uniforms = {
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(0.42, 0.82, 0.39).normalize() },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      attribute vec4 aPuff;
      uniform float uTime;
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;
      varying vec4 vPuff;
      varying vec3 vLocalPos;
      void main() {
        vPuff = aPuff;
        vLocalPos = position;
        float boil = sin(uTime * 1.9 + position.x * 4.1 + aPuff.y * 6.28)
                   * cos(uTime * 1.5 + position.z * 3.8 - aPuff.y * 3.14);
        vec3 displaced = position + normal * (boil * 0.055 * (0.4 + aPuff.x));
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
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;
      varying vec4 vPuff;
      varying vec3 vLocalPos;
      void main() {
        if (vPuff.w <= 0.004) discard;
        // Soft procedural cloud micro-billow normal detail for pillowy cumulus texture
        vec3 detail = vec3(
          sin(vLocalPos.x * 7.5 + uTime * 0.8 + vPuff.y * 9.0),
          cos(vLocalPos.y * 7.2 - uTime * 1.1),
          sin(vLocalPos.z * 7.8 + vPuff.y * 5.0)
        ) * 0.14;
        vec3 N = normalize(vWorldNormal + detail);
        vec3 V = normalize(vViewDir);
        float ndl = dot(N, uSunDir) * 0.5 + 0.5;
        float ndv = clamp(dot(N, V), 0.0, 1.0);
        float skyUp = smoothstep(-0.58, 0.52, N.y + vLocalPos.y * 0.32);

        // Steam palette: sunlit cream-white top, warm golden forward rim, cool slate-blue lower shadow
        vec3 shadowBlue = vec3(0.56, 0.65, 0.78);
        vec3 midCream = vec3(0.95, 0.96, 0.97);
        vec3 litWhite = vec3(1.0, 0.99, 0.96);
        vec3 goldenRim = vec3(1.0, 0.86, 0.60);

        vec3 steamCol = mix(shadowBlue, midCream, skyUp);
        steamCol = mix(steamCol, litWhite, smoothstep(0.36, 0.90, ndl));
        float rim = pow(1.0 - ndv, 2.2) * smoothstep(0.20, 0.86, ndl + 0.20);
        steamCol += goldenRim * (rim * 0.36);

        // Coal-soot hiccup palette: dark violet-charcoal billow + internal ember orange underglow
        vec3 sootDark = vec3(0.15, 0.10, 0.18);
        vec3 sootMid = vec3(0.28, 0.19, 0.31);
        vec3 emberUnder = vec3(0.90, 0.35, 0.12) * (1.0 - skyUp) * (1.0 - vPuff.x * 0.72);
        vec3 sootCol = mix(sootDark, sootMid, smoothstep(0.3, 0.9, ndl)) + emberUnder * 0.45;

        vec3 finalCol = mix(steamCol * vec3(0.82, 0.85, 0.90), sootCol, vPuff.z);
        float softEdge = smoothstep(0.05, 0.68, ndv);
        float alpha = clamp(vPuff.w * softEdge * (0.82 - 0.28 * vPuff.x), 0.0, 0.88);
        gl_FragColor = vec4(finalCol, alpha);
      }
    `,
  });

  const mesh = new THREE.InstancedMesh(geo, mat, CLOUD_COUNT);
  mesh.name = 'volumetric-steam-plume';
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  torso.add(mesh);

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
    const rate = 0.24 + stride * 0.12 + flightK * 0.14;
    const aftWind = 1.35 + stride * 1.45 + flightK * 2.85;

    for (let i = 0; i < CLOUD_COUNT; i++) {
      const flueIdx = i % flues.length;
      const slot = Math.floor(i / flues.length);
      const perFlue = Math.ceil(CLOUD_COUNT / flues.length);
      const [fx, fy, fz, dx, dy, dz, rBase] = flues[flueIdx];
      const seed = ((i * 0.6180339887) % 1);
      const prog = ((time * rate + slot / perFlue + flueIdx * 0.19) % 1 + 1) % 1;

      // Initial jet along angled flue axis, transitioning smoothly into buoyant rising aft-swept steam tail!
      const jet = Math.min(1.0, prog * 2.6) * (0.85 + rBase * 1.4);
      const rise = Math.pow(prog, 0.92) * (4.35 + rBase * 2.4 - flightK * 0.85);
      const trailZ = -Math.pow(prog, 1.28) * aftWind;
      const swirlX = Math.sin(time * 0.9 + seed * 12.5 + prog * 4.2) * (0.14 + prog * 0.52);
      const swirlZ = Math.cos(time * 0.8 + seed * 9.3 + prog * 3.6) * (0.10 + prog * 0.34);

      pose.position.set(
        fx + dx * jet + swirlX - prog * 0.28,
        fy + dy * jet + rise,
        fz + dz * jet + trailZ + swirlZ
      );
      pose.rotation.set(
        prog * 0.85 + seed * 3.1,
        time * 0.28 + seed * 6.2,
        prog * 0.65 - seed * 2.4
      );
      const baseScale = (rBase * 1.32) + Math.pow(prog, 0.76) * (1.28 + rBase * 1.15);
      const squash = 0.86 + 0.14 * Math.sin(seed * 9.0 + prog * 3.1);
      pose.scale.set(baseScale, baseScale * squash, baseScale * (1.0 + flightK * 0.24));
      pose.updateMatrix();
      mesh.setMatrixAt(i, pose.matrix);

      const fadeIn = smoothstep(prog, 0.0, 0.07);
      const fadeOut = Math.pow(1.0 - smoothstep(prog, 0.35, 1.0), 0.85);
      const sootHere = sootTarget * (1.0 - smoothstep(prog, 0.0, 0.65));
      const density = (0.86 + 0.14 * heat - 0.10 * flightK) * fadeIn * fadeOut;

      puffData[i * 4] = prog;
      puffData[i * 4 + 1] = seed;
      puffData[i * 4 + 2] = sootHere;
      puffData[i * 4 + 3] = density;
    }
    mesh.instanceMatrix.needsUpdate = true;
    puffAttr.needsUpdate = true;
  }

  function reset() {
    sootBurstLevel = 0;
    for (let i = 0; i < CLOUD_COUNT; i++) puffData[i * 4 + 3] = 0;
    puffAttr.needsUpdate = true;
  }

  return { mesh, update, reset, triggerSoot };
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
  idle: [0.84, 0.08, 0.76, 0.50, 0.92, 1.00, 0xe83b0e, 0xff8c1a, 0xffe074],
  curious: [1.18, -0.24, 0.58, 0.92, 0.90, 1.15, 0xf24a12, 0xff9f24, 0xffe888],
  happy: [0.28, 0.25, 1.08, 0.86, 1.28, 1.52, 0xf65810, 0xffb328, 0xfff09e],
  hiccup: [0.60, -0.52, 1.22, 1.35, 1.42, 0.68, 0x6b326e, 0xc26992, 0xefc0d8],
  nervous: [0.56, 0.58, 0.48, 0.50, 0.84, 0.68, 0xd84826, 0xf7863c, 0xffd596],
  proud: [0.74, -0.44, 0.94, 0.68, 1.14, 1.34, 0xf04e11, 0xffaa24, 0xffec92],
};
const beatWings = beat => beat?.index === 10 ? smoothstep(beat.seconds, 0.38, 2.75) : 0;

function makeFlameVolumeGeometry(rx, ry, rz) {
  // Sculpted 3D multi-tongued fire spirit volume with 5 organic crown peaks & plump hearth-resting base
  const geo = new THREE.SphereGeometry(1, 40, 28);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const h = clamp((v.y + 1.0) * 0.5, 0, 1);
    const xNorm = v.x;
    // 5 organic fire crown tongues across X & Z (center peak + twin flanking licks + outer ear licks)
    const crownWave = Math.exp(-xNorm * xNorm * 6.5) * 0.32
      + Math.exp(-Math.pow(Math.abs(xNorm) - 0.46, 2) * 18.0) * 0.22
      + Math.exp(-Math.pow(Math.abs(xNorm) - 0.80, 2) * 24.0) * 0.12;
    const belly = 0.88 + 0.30 * Math.sin(Math.PI * Math.min(1, h * 1.25));
    const taper = Math.pow(1.0 - 0.72 * Math.pow(h, 1.75), 0.85) * belly;
    const flattenBottom = v.y < -0.56 ? -0.56 + (v.y + 0.56) * 0.25 : v.y;
    const yCrown = flattenBottom + smoothstep(0.38, 1.0, h) * crownWave;
    pos.setXYZ(
      i,
      v.x * rx * taper,
      yCrown * ry,
      v.z * rz * taper
    );
  }
  geo.computeVertexNormals();
  return geo;
}

function makeFlameLayerMaterial({ baseHex, tipHex, speed, amp, opacity, additive }) {
  const uniforms = {
    uTime: { value: 0 },
    uBaseColor: { value: new THREE.Color(baseHex) },
    uTipColor: { value: new THREE.Color(tipHex) },
    uPower: { value: 1.0 },
    uSpeed: { value: speed },
    uAmp: { value: amp },
    uOpacity: { value: opacity },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    toneMapped: false,
    vertexShader: `
      uniform float uTime;
      uniform float uPower;
      uniform float uSpeed;
      uniform float uAmp;
      varying float vHeight;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      varying float vNoise;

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
        float v = 0.0;
        v += 0.55 * noise3(p);
        v += 0.30 * noise3(p * 2.13 + vec3(1.7, -3.2, 0.9));
        v += 0.15 * noise3(p * 4.27 - vec3(0.8, 2.4, -1.5));
        return v;
      }

      void main() {
        float h = clamp((position.y + 0.55) / 1.58, 0.0, 1.0);
        vHeight = h;
        vec3 flowPos = position * 2.85 - vec3(0.0, uTime * uSpeed, 0.0);
        float n = fbm3(flowPos) * 2.0 - 1.0;
        vNoise = n;
        float swayX = sin(uTime * (uSpeed * 0.68) + h * 4.2 + position.x * 2.0) * 0.075 * h * h;
        float swayZ = cos(uTime * (uSpeed * 0.55) + h * 3.3) * 0.045 * h * h;
        float disp = n * uAmp * (0.16 + 0.84 * h);
        vec3 transformed = position + normal * disp + vec3(swayX, max(0.0, n) * 0.14 * h, swayZ);
        vec4 mv = modelViewMatrix * vec4(transformed, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewDir = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform vec3 uBaseColor;
      uniform vec3 uTipColor;
      uniform float uPower;
      uniform float uOpacity;
      varying float vHeight;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      varying float vNoise;
      void main() {
        float ndv = clamp(dot(normalize(vNormalView), normalize(vViewDir)), 0.0, 1.0);
        float fresnel = pow(1.0 - ndv, 2.2);
        float grad = clamp(vHeight * 0.86 + vNoise * 0.22, 0.0, 1.0);
        vec3 col = mix(uBaseColor, uTipColor, smoothstep(0.06, 0.88, grad));
        col += uBaseColor * (fresnel * 0.28);
        float edgeSoft = smoothstep(0.04, 0.45, ndv + (1.0 - vHeight) * 0.24);
        float tipFade = 1.0 - smoothstep(0.91, 1.04, vHeight - vNoise * 0.10);
        gl_FragColor = vec4(col, clamp(uOpacity * edgeSoft * tipFade, 0.0, 1.0));
      }
    `,
  });
  return { mat, uniforms };
}

function buildGudu(torso, stepFx, steamPlume) {
  // Deeply seated inside the 1.38m firebrick hearth cavity on top of the glowing charcoal bed!
  const root = new THREE.Group();
  root.position.fromArray(castleMounts.face);
  root.name = 'gudu-hearth';
  torso.add(root);

  const bodyAnchor = new THREE.Group();
  // Recessed -0.34m inside the brick arch so the vaulted firebrick chamber wraps around Gudu in 3D!
  bodyAnchor.position.set(0, -0.04, -0.34);
  root.add(bodyAnchor);

  // 1. Three Nested 3D FBM Dynamic Volumetric Flame Layers (Outer Vermilion-Orange + Mid Golden-Amber + Warm Ivory Core)
  const outerSpec = makeFlameLayerMaterial({ baseHex: 0xe6360c, tipHex: 0xff7b1c, speed: 3.3, amp: 0.12, opacity: 0.94, additive: false });
  const midSpec = makeFlameLayerMaterial({ baseHex: 0xff8519, tipHex: 0xffd24d, speed: 4.4, amp: 0.095, opacity: 0.88, additive: false });
  const coreSpec = makeFlameLayerMaterial({ baseHex: 0xffcf58, tipHex: 0xfff6c8, speed: 5.5, amp: 0.07, opacity: 0.72, additive: true });

  const outerFlame = new THREE.Mesh(makeFlameVolumeGeometry(0.80, 0.76, 0.56), outerSpec.mat);
  const midFlame = new THREE.Mesh(makeFlameVolumeGeometry(0.61, 0.60, 0.43), midSpec.mat);
  const coreFlame = new THREE.Mesh(makeFlameVolumeGeometry(0.40, 0.42, 0.29), coreSpec.mat);
  outerFlame.position.set(0, -0.08, 0);
  midFlame.position.set(0, -0.11, 0.04);
  coreFlame.position.set(0, -0.15, 0.07);
  outerFlame.renderOrder = 1;
  midFlame.renderOrder = 2;
  coreFlame.renderOrder = 3;
  bodyAnchor.add(outerFlame, midFlame, coreFlame);

  // 2. 3D Parallax Obsidian & Glowing Amber Facial Features (protruding in 3D front hemisphere of Gudu!)
  const face = new THREE.Group();
  face.name = 'gudu-face';
  face.position.set(0, -0.03, 0.34);
  bodyAnchor.add(face);

  const obsidianMat = std(0x1e0a12, { roughness: 0.22, metalness: 0.20, emissive: 0x260b10, emissiveIntensity: 0.24 });
  const browMat = std(0x4a1618, { roughness: 0.34, metalness: 0.14, emissive: 0x5c1b14, emissiveIntensity: 0.35 });
  const amberCrystalMat = new THREE.MeshStandardMaterial({
    color: 0xff9a18, emissive: 0xd96506, emissiveIntensity: 0.92,
    roughness: 0.18, metalness: 0.22, flatShading: true, toneMapped: false,
  });
  const citrineCoreMat = new THREE.MeshBasicMaterial({ color: 0xffe270, toneMapped: false });
  const pupilSlitMat = new THREE.MeshBasicMaterial({ color: 0x1a070d, toneMapped: false });
  const catchlightMat = new THREE.MeshBasicMaterial({ color: 0xfffef4, toneMapped: false });
  const throatMat = new THREE.MeshBasicMaterial({ color: 0xffbe55, toneMapped: false });

  const sphereUnit = new THREE.SphereGeometry(1, 18, 14);
  const crystalEyeGeo = new THREE.OctahedronGeometry(1, 1);
  const diamondFacetGeo = new THREE.OctahedronGeometry(1, 0);
  function part3D(geo, mat, x, y, z, sx, sy, sz, parent = face) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    m.renderOrder = 4;
    parent.add(m);
    return m;
  }

  const eyes = [-1, 1].map(side => {
    const eye = new THREE.Group();
    eye.position.set(side * 0.248, 0.098, 0.058);
    eye.rotation.y = side * 0.22; // Follows 3D curvature of the flame body for real parallax!
    eye.name = side < 0 ? 'gudu-eye-left' : 'gudu-eye-right';
    face.add(eye);

    // Faceted dark-obsidian crystal socket + 3D multi-layered amber fire-crystal iris + vertical obsidian diamond pupil
    const socket = part3D(crystalEyeGeo, obsidianMat, 0, 0, 0, 0.128, 0.154, 0.076, eye);
    socket.rotation.z = -side * 0.11;
    const iris = new THREE.Group();
    iris.position.set(-side * 0.012, 0.008, 0.036);
    eye.add(iris);
    const outerGem = part3D(crystalEyeGeo, amberCrystalMat, 0, 0, 0, 0.088, 0.116, 0.050, iris);
    outerGem.rotation.z = -side * 0.08;
    part3D(diamondFacetGeo, citrineCoreMat, 0, 0, 0.015, 0.056, 0.082, 0.038, iris);
    part3D(diamondFacetGeo, pupilSlitMat, 0, -0.003, 0.028, 0.025, 0.068, 0.034, iris);
    part3D(diamondFacetGeo, catchlightMat, -side * 0.005 + 0.020, 0.034, 0.044, 0.017, 0.022, 0.018, iris);

    const brow = part3D(diamondFacetGeo, browMat, side * 0.254, 0.316, 0.072, 0.146, 0.030, 0.048);
    brow.rotation.y = side * 0.20;
    return { side, eye, iris, brow };
  });

  // 3D Sculpted Smile Crescent & 3D Open-Mouth Cavity with Glowing Inner Flame Tongue
  const mouth = new THREE.Group();
  mouth.name = 'gudu-mouth';
  mouth.position.set(0, -0.235, 0.082);
  face.add(mouth);

  const smileShape = new THREE.Shape();
  smileShape.moveTo(-0.88, 0.32);
  smileShape.quadraticCurveTo(0, -0.04, 0.88, 0.32);
  smileShape.bezierCurveTo(0.68, -0.82, -0.68, -0.82, -0.88, 0.32);
  const smileGeo = new THREE.ExtrudeGeometry(smileShape, {
    depth: 0.10, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.022, bevelSegments: 1, curveSegments: 14,
  });
  smileGeo.center();
  const smile = part3D(smileGeo, obsidianMat, 0, 0, 0, 1, 1, 1, mouth);
  const open = part3D(sphereUnit, obsidianMat, 0, 0, -0.02, 0.68, 0.76, 0.26, mouth);
  const innerTongue = part3D(sphereUnit, throatMat, 0, -0.22, 0.03, 0.42, 0.34, 0.18, mouth);

  // 3. Rising Hearth Ember Sparks inside the 1.38m brick chamber (24 dynamic incandescent motes!)
  const EMBER_SPARKS = 24;
  const sparkGeo = new THREE.OctahedronGeometry(0.034, 0);
  const sparkMat = new THREE.MeshBasicMaterial({ color: 0xffd269, toneMapped: false });
  const embers = new THREE.InstancedMesh(sparkGeo, sparkMat, EMBER_SPARKS);
  embers.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  embers.name = 'gudu-hearth-embers';
  embers.renderOrder = 4;
  bodyAnchor.add(embers);
  const emberPose = new THREE.Object3D();
  const emberColor = new THREE.Color();

  // 4. Hiccup 3D Coal-Soot Clusters (volumetric noise-displaced spheres)
  const sootSphereGeo = new THREE.IcosahedronGeometry(0.28, 2);
  const spPos = sootSphereGeo.attributes.position;
  for (let i = 0; i < spPos.count; i++) {
    const sx = spPos.getX(i), sy = spPos.getY(i), sz = spPos.getZ(i);
    const k = 1 + 0.22 * Math.sin(sx * 9 + sy * 7) * Math.cos(sz * 8);
    spPos.setXYZ(i, sx * k, sy * k, sz * k);
  }
  sootSphereGeo.computeVertexNormals();
  const hiccupClouds = [0, 1, 2].map(i => {
    const mat = std(0x322035, {
      roughness: 0.88, metalness: 0.04, transparent: true, depthWrite: false,
      emissive: 0x3b1824, emissiveIntensity: 0.36,
    });
    const m = new THREE.Mesh(sootSphereGeo, mat);
    m.name = 'gudu-hiccup-soot-' + i;
    m.visible = false;
    root.add(m);
    return m;
  });

  const glow = makeGlowSprite(0xff9b48, 3.3, 0);
  glow.position.set(0, 0.02, 0.08);
  glow.renderOrder = 1;
  root.add(glow);

  const furnaceLight = new THREE.PointLight(0xff8a3c, 52, 25, 2);
  furnaceLight.name = 'gudu-furnace-light';
  furnaceLight.position.set(0, 0.08, 0.28);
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
  let start = 0;
  let lastTime = 0;
  let temperature = 0.70;
  let hiccupSparkFired = false;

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

  function update(time, heat, beat) {
    lastTime = time;
    const name = expression(beat);
    const [eyeH, tilt, mouthW, mouthH, , power, outerHex, midHex, coreHex] = GUDU_EXPRESSIONS[name];
    const t = beat?.seconds ?? time - start;
    const hic = name === 'hiccup' ? t - (beat ? 0.47 : 0) : -1;
    const gulp = smoothstep(hic, 0, 0.19) * (1 - smoothstep(hic, 0.22, 0.50));
    const asleep = beat?.index === 3 ? 1 - smoothstep(t, 0.35, 1.44) : 0;
    const yawn = beat?.index === 3 ? smoothstep(t, 0.66, 1.22) * (1 - smoothstep(t, 1.57, 2.35)) : 0;
    const catching = beat?.index === 4 ? smoothstep(t, 0.78, 1.78) * (1 - smoothstep(t, 2.09, 2.55)) : 0;
    const anticipation = Math.max(yawn, catching, gulp);

    // Fire hiccup spark splatter & coal-soot cloud burst right as gulp releases!
    if (name === 'hiccup' && hic > 0.22 && hic < 0.65 && !hiccupSparkFired && !beat) {
      hiccupSparkFired = true;
      root.localToWorld(worldBurstOrigin.set(0, -0.05, 0.18));
      stepFx.burst(worldBurstOrigin, [0xffb84d, 0xff621f, 0xffe999], 14, {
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

    // Update 3 nested FBM volumetric flame layers
    for (const spec of [outerSpec, midSpec, coreSpec]) {
      spec.uniforms.uTime.value = time;
      spec.uniforms.uPower.value = power * (1 - 0.38 * asleep);
    }
    outerSpec.uniforms.uBaseColor.value.setHex(outerHex);
    outerSpec.uniforms.uTipColor.value.setHex(midHex);
    midSpec.uniforms.uBaseColor.value.setHex(midHex);
    midSpec.uniforms.uTipColor.value.setHex(coreHex);
    coreSpec.uniforms.uBaseColor.value.setHex(coreHex);

    if (name === 'idle') {
      if (temperature < 0.70) {
        const coolK = (0.70 - temperature) / 0.75;
        outerSpec.uniforms.uBaseColor.value.lerp(tempCool, coolK);
        midSpec.uniforms.uBaseColor.value.lerp(tempCool, coolK * 0.65);
      } else {
        const hotK = (temperature - 0.70) / 1.10;
        outerSpec.uniforms.uBaseColor.value.lerp(tempHot, hotK);
        midSpec.uniforms.uTipColor.value.lerp(innerHot, hotK);
      }
    }

    const breath = 1 + 0.042 * Math.sin(time * 7.8) + 0.024 * Math.sin(time * 15.3);
    const squashX = shy * (1 + 0.12 * gulp);
    const stretchY = shy * breath * (0.94 + 0.09 * power) * (1 - asleep * 0.18) * (1 - 0.08 * gulp);
    outerFlame.scale.set(squashX, stretchY, squashX);
    midFlame.scale.set(squashX * 0.98, stretchY * 1.02, squashX * 0.98);
    coreFlame.scale.set(squashX * 0.95, stretchY * (1 - asleep * 0.25), squashX * 0.95);
    bodyAnchor.rotation.z = (name === 'curious' ? -0.09 : name === 'proud' ? 0.055 : 0)
      + (name === 'nervous' ? 0.042 * Math.sin(time * 21) : 0.022 * Math.sin(time * 2.6));

    face.scale.set(squashX, shy * (1 - asleep * 0.12), 1);
    face.position.y = -0.03 - 0.15 * (1 - shy) - 0.13 * asleep - 0.04 * gulp;

    const eyeOpen = eyeH * Math.max(0.07, blink * (1 - 0.96 * asleep) * (1 - 0.76 * gulp));
    for (const { side, eye, iris, brow } of eyes) {
      eye.scale.set(1 + 0.08 * (1 - eyeOpen), Math.max(0.11, eyeOpen), 1);
      eye.position.y = 0.098 + side * (name === 'curious' ? 0.044 : 0);
      eye.rotation.z = side * (-0.30 * tilt);
      iris.position.x = name === 'curious' ? -0.038 : name === 'nervous' ? 0.032 * Math.sin(time * 9) : -side * 0.012;
      brow.position.y = 0.296 + eyeOpen * 0.036;
      brow.rotation.z = side * tilt;
    }

    open.visible = anticipation > 0.12 || name === 'curious' || name === 'hiccup' || name === 'nervous';
    innerTongue.visible = open.visible;
    smile.visible = !open.visible;
    innerTongue.position.y = -0.22 + 0.04 * Math.sin(time * 12.0);
    mouth.scale.set(0.28 * mouthW + 0.10 * anticipation, 0.17 * mouthH + 0.18 * anticipation, 1);
    mouth.position.y = -0.235 - 0.045 * anticipation;

    // Update 24 rising hearth ember sparks inside the brick chamber
    const sparkRate = 0.65 + 0.45 * power + 0.35 * heat;
    for (let i = 0; i < EMBER_SPARKS; i++) {
      const seed = (i * 0.618034) % 1;
      const age = ((time * sparkRate * (0.7 + seed * 0.6) + seed * 3.7) % 1 + 1) % 1;
      const ang = seed * Math.PI * 2 + age * 2.4 * (i % 2 ? 1 : -1);
      const rad = (0.28 + 0.44 * seed) * (1.0 - age * 0.38);
      emberPose.position.set(
        Math.cos(ang) * rad,
        -0.52 + age * (1.32 + 0.25 * power),
        Math.sin(ang) * rad * 0.68
      );
      emberPose.rotation.set(age * 5.0 + i, age * 3.4, seed * 6.2);
      const sc = (0.65 + 0.75 * seed) * Math.sin(Math.PI * age) * (asleep > 0.6 ? 0.35 : 1.0);
      emberPose.scale.setScalar(Math.max(0.001, sc));
      emberPose.updateMatrix();
      embers.setMatrixAt(i, emberPose.matrix);
      emberColor.setHex(age < 0.45 ? 0xfff3b8 : age < 0.78 ? 0xff9f38 : 0xff4914);
      embers.setColorAt(i, emberColor);
    }
    embers.instanceMatrix.needsUpdate = true;
    if (embers.instanceColor) embers.instanceColor.needsUpdate = true;

    if (!furnaceLight.color.equals(appliedColor)) litColor.copy(furnaceLight.color);
    if (name === 'idle') appliedColor.copy(litColor);
    else appliedColor.copy(litColor).lerp(emotionLight.setHex(name === 'hiccup' ? 0x9861aa : midHex), name === 'hiccup' ? 0.88 : 0.38);
    furnaceLight.color.copy(appliedColor);
    const brightness = power * (1 - 0.50 * asleep) * (1 + 0.048 * Math.sin(time * 14));
    furnaceLight.intensity = (20 + 26 * heat) * brightness;
    glow.material.color.copy(appliedColor);
    glow.material.opacity = 0.15 * brightness;

    hiccupClouds.forEach((mesh, i) => {
      const age = (hic - 0.22 - i * 0.13) / (0.82 + i * 0.08);
      mesh.visible = !beat && age > 0 && age < 1;
      if (!mesh.visible) return;
      const sideDrift = (i - 1) * 0.26 * age + 0.09 * Math.sin(age * 5 + i);
      mesh.position.set(sideDrift, -0.18 + age * 0.92, 0.16 + age * 1.58);
      mesh.scale.setScalar(0.34 + age * 1.15);
      mesh.rotation.set(-age * 0.8, age * 0.6, age * 0.4);
      mesh.material.opacity = Math.pow(1 - age, 0.85) * 0.88;
    });

    return brightness;
  }

  return {
    furnaceLight,
    setTemperatureMood,
    setGuduMood,
    sag,
    update,
    isHiccup(beat) { return expression(beat) === 'hiccup' ? 1 : 0; },
    getGuduAnchor(out = new THREE.Vector3()) { return face.localToWorld(out.set(0, 0.015, 0.08)); },
    reset() {
      mood = 'idle';
      start = lastTime = 0;
      hiccupSparkFired = false;
      setTemperatureMood();
      update(0, 0, null);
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

  // 5. 3D Volumetric FBM Dynamic Flame Spirit Gudu inside the 1.35m deep recessed firebrick hearth
  const gudu = buildGudu(torso, stepFx, steamPlume);
  steamPlume.mesh.layers.enable(1);
  gudu.furnaceLight.layers.enable(1);
  const { furnaceLight, setTemperatureMood, setGuduMood, getGuduAnchor } = gudu;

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
  for (let i = 0; i < 4; i++) {
    const m = new THREE.SpriteMaterial({ map: glowTexture(), color: 0x4a3a33, transparent: true, opacity: 0, depthWrite: false });
    const sp = new THREE.Sprite(m);
    sp.position.set((i - 1.5) * 0.2, 0.6, 0);
    sp.scale.set(0.9, 0.9, 1);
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
    // Offset head anchors outward/forward so active & lit labels project completely clear of all 4 port-side copper chimneys
    label.position.set(i === 0 ? -0.96 : i === 1 ? 3.95 : 1.72, i === 1 ? 1.92 : 0.88, 0.78);
    label.renderOrder = 2;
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
        h.label.material.opacity = 1;
        h.labelScale = 1.16;
        h.label.visible = castleLabelsVisible && (1 - flightK) > 0.02;
      } else if (i < built) {
        h.state = 'done';
        h.headMat.color.set(0xe6d3b3);
        h.headMat.emissive.set(h.layerColor);
        h.headMat.emissiveIntensity = 0.12;
        h.eyeMat.color.set(h.layerColor);
        h.capMat.color.set(h.layerColor).multiplyScalar(0.7);
        h.capMat.emissive.set(h.layerColor);
        h.capMat.emissiveIntensity = 0.18;
        h.label.material.opacity = 0.88;
        h.labelScale = 0.88;
        h.label.visible = castleLabelsVisible && (1 - flightK) > 0.02;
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
      h.label.visible = castleLabelsVisible && h.state !== 'idle' && (h.labelScale || 0) * (1 - flightK) > 0.02;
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
    bowlPuffs.forEach(({ sp }) => { sp.material.opacity = 0; });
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

  function update(dt, p) {
    const time = Number.isFinite(p.time) ? p.time : 0;
    const shot = p.cinema;
    const ev = { step: false, beat: false, stepAlt: false };
    const stride = Math.max(0, Math.min(1, p.stride || 0));

    const beat = cinemaBeat;
    tuck = shot ? Math.max(shot.tuck, beatWings(beat)) : p.grounded ? 0 : lerp(tuck, 1, 1 - Math.exp(-dt * 6));
    const body = gait.update(dt, { grounded: p.grounded, time, stride, tuck, shot, beat, sag: gudu.sag(time, beat) });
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
      dustPoint.set(2.35 * Math.sin(time * 0.75), p.grounded ? 0.9 : 4.1, p.grounded ? 2.8 : 0.9);
      stepFx.burst(group.localToWorld(dustPoint), seedColors, p.grounded ? 3 : 2, seedOptions);
      seedDelay = p.grounded ? 0.88 : 0.62;
    }
    stepFx.update(dt);

    const targetWing = Math.max(p.wingsTarget ? 1 : 0, beatWings(beat));
    if (shot) wingDeploy = Math.max(shot.wings, beatWings(beat));
    else wingDeploy += (targetWing - wingDeploy) * Math.min(1, dt * 4.2);
    const d = wingDeploy * wingDeploy * (3 - 2 * wingDeploy);
    const flap = Math.sin(time * 4.4);
    const flapSign = flap >= 0 ? 1 : -1;
    if (d > 0.65 && flapSign !== prevFlapSign && flapSign > 0) { ev.beat = true; }
    prevFlapSign = flapSign;
    poseWings(d, flap);

    const heat = clamp(p.heat ?? 0, 0, 1);
    const furnacePower = gudu.update(time, heat, beat);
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
    gait.updateSpill(p.grounded, windowPower, furnacePower);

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
      const ls = h.state === 'idle' ? 0 : (h.labelScale || 0) * (1 - flightK);
      const base = h.label.userData.textOpts.scale;
      const aspect = h.label.userData.aspect;
      if (ls > 0.02) {
        h.label.scale.set(base * ls * aspect, base * ls, 1);
      }
      h.label.visible = castleLabelsVisible && h.state !== 'idle' && ls > 0.02;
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
      if (!active) { puff.sp.material.opacity = 0; return; }
      const prog = ((time * (bowlBurnt ? 0.55 : 0.7) + puff.phase) % 1 + 1) % 1;
      puff.sp.position.y = 0.55 + prog * 1.35;
      puff.sp.position.x = (i - 1.5) * 0.18 + Math.sin(time * 1.6 + i * 2) * 0.12 * prog;
      puff.sp.material.opacity = Math.sin(Math.PI * prog) * (bowlBurnt ? 0.62 : 0.38);
      puff.sp.material.color.set(bowlBurnt ? 0x4a3a33 : 0xfff0cf);
      puff.sp.material.blending = bowlBurnt ? THREE.NormalBlending : THREE.AdditiveBlending;
      const sc = 0.65 + prog * 1.05;
      puff.sp.scale.set(sc, sc, 1);
    });

    // Update 56-instance volumetric cloud-sphere steam plume across all 4 exhaust flues!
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
    setFlightVisualMode, applyLabels, setLabelsVisible, setTemperatureMood, setSurfaceSampler, setGuduMood, getGuduAnchor, setCinemaBeat,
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
