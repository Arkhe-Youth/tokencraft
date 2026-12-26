// 暮色高地世界：天空/极光、地形、远山、云海、字堡、锅炉房、星火落点、云海星环、粒子母体
import * as THREE from '../vendor/three/three.module.js';
import { TOKENS, RINGS, PICKUP_POINTS, RING_Z, pipsFor } from './data.js';
import { makeTextSprite, makeGlowSprite, makeBadgeSprite, makeFlameSprite, makeStarGeometry, glowTexture, retextSprite, makeContactShadow } from './helpers.js';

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
function smoothstep(a, b, x) {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}
function lcg(seed) {
  let s = seed >>> 0;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
}
function hex(n) { return '#' + n.toString(16).padStart(6, '0'); }
function terrainH(x, z) {
  const r = Math.hypot(x, z);
  const t = smoothstep(42, 68, r);
  const n = Math.sin(x * 0.085 + 1.3) * Math.cos(z * 0.07) * 2.2 + Math.sin(x * 0.19 + z * 0.15) * 0.8;
  const ridge = Math.max(0, r - 66) * 0.24;
  const h = t * (3.0 + n + ridge);
  return h > 13 ? 13 + (h - 13) * 0.22 : h;
}

export function createWorld(scene, renderer) {
  const rand = lcg(20261224);
  const updaters = [];
  let timeRef = 0;
  let auroraCur = 0, auroraTarget = 0;

  // ============ 天空 ============
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false,
    uniforms: {
      uTime: { value: 0 }, uAurora: { value: 0 },
      // 章节主题色（默认值即 v1 暮色琥珀，未调用 applyChapterTheme 时画面不变）
      uHorizon: { value: new THREE.Vector3(0.97, 0.55, 0.36) }, uDusk: { value: new THREE.Vector3(0.44, 0.25, 0.46) },
      uMid: { value: new THREE.Vector3(0.14, 0.11, 0.30) }, uTop: { value: new THREE.Vector3(0.026, 0.038, 0.12) },
      uHaze: { value: new THREE.Vector3(1.0, 0.6, 0.34) }, uBelt: { value: new THREE.Vector3(0.52, 0.2, 0.34) },
      uSun: { value: 1 },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vDir = wp.xyz - cameraPosition;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: `
      uniform float uTime; uniform float uAurora; uniform float uSun;
      uniform vec3 uHorizon; uniform vec3 uDusk; uniform vec3 uMid; uniform vec3 uTop; uniform vec3 uHaze; uniform vec3 uBelt;
      varying vec3 vDir;
      // 极光帘幕：下缘清晰、向上柔和散开
      float curtain(float e, float c, float lo, float hi) {
        return e < c ? exp(-pow((c - e) / lo, 2.0)) : exp(-(e - c) / hi);
      }
      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, -0.2, 1.0);
        vec3 col = mix(uHorizon, uDusk, smoothstep(-0.02, 0.22, h));
        col = mix(col, uMid, smoothstep(0.16, 0.52, h));
        col = mix(col, uTop, smoothstep(0.46, 0.96, h));
        vec3 sunDir = normalize(vec3(-0.38, 0.08, -0.92));
        float sd = max(dot(d, sunDir), 0.0);
        col += vec3(1.0, 0.55, 0.28) * pow(sd, 5.0) * 0.46 * uSun;
        col += vec3(1.0, 0.86, 0.6) * pow(sd, 55.0) * 0.85 * uSun;
        // 暮色暖霞：贴地平线的一条琥珀色光带，太阳一侧更浓
        float haze = exp(-pow((h - 0.035) * 11.0, 2.0));
        col += uHaze * haze * (0.16 + 0.34 * pow(sd, 1.6));
        float belt = exp(-pow((h - 0.13) * 9.0, 2.0));
        col += uBelt * belt * 0.3;
        if (uAurora > 0.001) {
          float el = d.y;
          float w = sin(d.x * 4.5 + d.z * 1.8 + uTime * 0.42) * 0.05 + sin(d.x * 8.5 - d.z * 2.6 - uTime * 0.27) * 0.022;
          // 帘幕形状：下缘清晰、向上柔和散开
          float fold = sin(d.x * 22.0 + d.z * 6.0 + uTime * 0.8 + sin(d.x * 5.0 + uTime * 0.25) * 2.4);
          float silk = 0.72 + 0.28 * sin(d.x * 61.0 - d.z * 13.0 - uTime * 1.3 + fold * 1.5);
          float rays = 0.6 + 0.4 * fold;
          float b1 = curtain(el, 0.21 + w, 0.03, 0.11);
          float b2 = curtain(el, 0.33 + w * 1.25, 0.025, 0.08);
          float b3 = curtain(el, 0.46 + w * 1.45, 0.03, 0.12);
          float gold = 0.6 + 0.4 * sin(d.x * 17.0 + d.z * 4.0 - uTime * 0.6);
          col += vec3(0.16, 0.95, 0.68) * b1 * rays * silk * 0.95 * uAurora;
          col += vec3(1.0, 0.8, 0.38) * b2 * gold * silk * 0.55 * uAurora;
          col += vec3(0.7, 0.56, 1.0) * b3 * (0.55 + 0.45 * sin(d.x * 26.0 - d.z * 7.0 - uTime * 0.7 + 1.7)) * 0.7 * uAurora;
          // 整体青绿底辉：贴地平线也能看到，俯视飞行时同样可读
          float glow = smoothstep(0.02, 0.24, el) * (1.0 - smoothstep(0.42, 0.85, el));
          col += vec3(0.1, 0.46, 0.4) * glow * 0.32 * uAurora * (0.65 + 0.35 * sin(d.x * 12.0 + uTime * 0.45));
        }
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(430, 48, 32), skyMat);
  sky.frustumCulled = false;
  sky.renderOrder = -10;
  scene.add(sky);

  // 星空（像素大小恒定，避免闪烁）
  const starPos = new Float32Array(620 * 3);
  for (let i = 0; i < 620; i++) {
    const az = rand() * Math.PI * 2;
    const el = Math.asin(0.06 + rand() * 0.93);
    const R = 330 + rand() * 40;
    starPos[i * 3] = Math.cos(el) * Math.cos(az) * R;
    starPos[i * 3 + 1] = Math.sin(el) * R;
    starPos[i * 3 + 2] = Math.cos(el) * Math.sin(az) * R;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({
    color: 0xfff0d2, size: 3.4, sizeAttenuation: false, depthWrite: false, depthTest: false, fog: false,
    map: glowTexture(), transparent: false, blending: THREE.AdditiveBlending,
  }));
  stars.frustumCulled = false;
  stars.renderOrder = -9;
  scene.add(stars);

  // 暮色太阳/月亮
  const moon = new THREE.Mesh(new THREE.CircleGeometry(14, 40), new THREE.MeshBasicMaterial({ color: 0xffe6b0, depthWrite: false, depthTest: false, fog: false }));
  moon.position.set(-118, 118, -282);
  moon.lookAt(0, 30, 0);
  moon.renderOrder = -8;
  scene.add(moon);
  const moonGlow = makeGlowSprite(0xffd9a0, 100, 0.45);
  moonGlow.position.copy(moon.position);
  moonGlow.renderOrder = -5;
  scene.add(moonGlow);

  // 极光丝带（终章）
  const ribbonDefs = [
    { x: 0, y: 58, z: -128, w: 230, h: 32, a: [0.16, 1.0, 0.7], b: [0.3, 0.8, 1.0], ph: 0.0, f: 0.6 },
    { x: -30, y: 70, z: -146, w: 250, h: 26, a: [1.0, 0.8, 0.38], b: [0.78, 0.6, 1.0], ph: 2.1, f: 0.42 },
    { x: 34, y: 64, z: -158, w: 210, h: 26, a: [0.66, 0.52, 1.0], b: [0.95, 0.62, 0.95], ph: 4.2, f: 0.46 },
  ];
  const ribbons = ribbonDefs.map(d => {
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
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
          vec3 col = mix(uColorA, uColorB, smoothstep(0.2, 0.8, vUv.y));
          // 丝绸褶皱高光
          float sheen = pow(0.5 + 0.5 * sin(vUv.x * 18.0 + uTime * 0.6 + uPhase + sin(vUv.x * 5.0) * 1.2), 6.0);
          col += vec3(1.0, 0.97, 0.9) * sheen * 0.35;
          gl_FragColor = vec4(col * 1.35, a * (0.85 + sheen * 0.3));
        }`,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(d.w, d.h, 72, 1), mat);
    mesh.position.set(d.x, d.y, d.z);
    mesh.renderOrder = -6;
    scene.add(mesh);
    return { mesh, mat, factor: d.f };
  });

  // ============ 灯光与雾 ============
  scene.fog = new THREE.Fog(0x664f78, 95, 340);
  const hemi = new THREE.HemisphereLight(0xa3adff, 0x402c34, 1.2);
  scene.add(hemi);
  const sunLight = new THREE.DirectionalLight(0xffb27a, 2.75);
  sunLight.position.set(-46, 62, 38);
  scene.add(sunLight);
  const rimLight = new THREE.DirectionalLight(0x7f8cff, 1.1);
  rimLight.position.set(42, 34, -58);
  scene.add(rimLight);

  // ============ 地形 ============
  const T_SIZE = 260, T_SEG = 120;
  const tGeo = new THREE.PlaneGeometry(T_SIZE, T_SIZE, T_SEG, T_SEG);
  tGeo.rotateX(-Math.PI / 2);
  const tp = tGeo.attributes.position;
  const tCol = new Float32Array(tp.count * 3);
  const cGrass1 = new THREE.Color(0x36574c), cGrass2 = new THREE.Color(0x6b7c51), cDry = new THREE.Color(0xa68d5c), cPurple = new THREE.Color(0x463c70);
  const tmpC = new THREE.Color();
  for (let i = 0; i < tp.count; i++) {
    const x = tp.getX(i), z = tp.getZ(i);
    tp.setY(i, terrainH(x, z));
    const r = Math.hypot(x, z);
    const n1 = Math.sin(x * 0.11 + 0.4) * Math.cos(z * 0.09 - 0.8) * 0.5 + 0.5;
    const n2 = Math.sin(x * 0.31 + z * 0.27) * 0.5 + 0.5;
    tmpC.copy(cGrass1).lerp(cGrass2, n1);
    tmpC.lerp(cDry, smoothstep(0.6, 0.88, n2) * 0.4 * smoothstep(12, 30, r));
    tmpC.lerp(cPurple, smoothstep(44, 92, r) * 0.72);
    tCol[i * 3] = tmpC.r; tCol[i * 3 + 1] = tmpC.g; tCol[i * 3 + 2] = tmpC.b;
  }
  tGeo.setAttribute('color', new THREE.BufferAttribute(tCol, 3));
  tGeo.computeVertexNormals();
  const terrain = new THREE.Mesh(tGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 }));
  scene.add(terrain);

  const farGround = new THREE.Mesh(new THREE.CircleGeometry(700, 48), new THREE.MeshBasicMaterial({ color: 0x2b2948 }));
  farGround.rotation.x = -Math.PI / 2;
  farGround.position.y = -2.6;
  scene.add(farGround);

  // ============ 中央石台广场 ============
  // 三层地面分开高度 + 递进 polygonOffset，杜绝共面 z-fighting
  const flatMat = (color, factor = -2, opts = {}) => new THREE.MeshStandardMaterial(Object.assign({
    color, roughness: 0.96, metalness: 0.02, polygonOffset: true, polygonOffsetFactor: factor, polygonOffsetUnits: factor,
  }, opts));
  const plaza = new THREE.Mesh(new THREE.CircleGeometry(9.2, 48), flatMat(0x6c5c56, -1));
  plaza.rotation.x = -Math.PI / 2; plaza.position.y = 0.03; scene.add(plaza);
  const plazaRing = new THREE.Mesh(new THREE.RingGeometry(7.9, 8.7, 48), flatMat(0x8a7666, -2));
  plazaRing.rotation.x = -Math.PI / 2; plazaRing.position.y = 0.06; scene.add(plazaRing);
  const plazaCore = new THREE.Mesh(new THREE.CircleGeometry(4.1, 36), flatMat(0x594b49, -3));
  plazaCore.rotation.x = -Math.PI / 2; plazaCore.position.y = 0.09; scene.add(plazaCore);
  for (let i = 0; i < 12; i++) {
    const ang = (i / 12) * Math.PI * 2 + 0.26;
    // 石板是实体盒子，顶面 y=0.14，高于所有平面层
    const slab = box(1.05, 0.1, 2.3, flatMat(i % 2 ? 0x7b675d : 0x8d7768, 0), Math.cos(ang) * 6.0, 0.09, Math.sin(ang) * 6.0);
    slab.rotation.y = -ang + Math.PI / 2;
    scene.add(slab);
  }
  // 石台路灯
  const lampOrbs = [];
  [[-7.6, 6.2], [7.6, 6.2], [-7.6, -6.2], [7.6, -6.2]].forEach(([x, z], i) => {
    const matLamp = std(0xffd67a, { emissive: 0xffb347, emissiveIntensity: 1.6, roughness: 0.4 });
    scene.add(cyl(0.08, 0.12, 2.3, 8, std(0x3b3030, { metalness: 0.4, roughness: 0.5 }), x, 1.15, z));
    scene.add(sphere(0.25, matLamp, x, 2.45, z, 12, 10));
    const g = makeGlowSprite(0xffc46a, 2.4, 0.4);
    g.position.set(x, 2.45, z); scene.add(g);
    lampOrbs.push({ glow: g, phase: i * 1.3 });
  });

  // ============ 星火落点 ============
  const pads = PICKUP_POINTS.map(([x, z], i) => {
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x497a77, transparent: true, opacity: 0.75, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, depthWrite: false });
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.25, 1.8, 32), ringMat);
    ring.rotation.x = -Math.PI / 2; ring.position.set(x, 0.08, z); scene.add(ring);
    const innerMat = new THREE.MeshBasicMaterial({ color: 0x2f5654, transparent: true, opacity: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const inner = new THREE.Mesh(new THREE.CircleGeometry(1.05, 28), innerMat);
    inner.rotation.x = -Math.PI / 2; inner.position.set(x, 0.05, z); scene.add(inner);
    // 四个小三角纹
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI / 2 + Math.PI / 4;
      const mark = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.5, 3), ringMat);
      mark.rotation.x = Math.PI / 2; mark.rotation.z = a;
      mark.position.set(x + Math.cos(a) * 2.15, 0.08, z + Math.sin(a) * 2.15);
      scene.add(mark);
    }
    const glow = makeGlowSprite(0xffd36a, 4.2, 0);
    glow.position.set(x, 0.5, z);
    glow.material.rotation = 0;
    scene.add(glow);
    const beamMat = new THREE.MeshBasicMaterial({ color: 0xffd36a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    const beam = cyl(0.08, 0.55, 15, 10, beamMat, x, 7.5, z);
    scene.add(beam);
    return { x, z, ringMat, innerMat, glow, beam, beamMat, active: false, phase: i * 2.0 };
  });

  // ============ 玩家城堡之外的远景：山脉、浮空岩、云 ============
  // 远山：三层低饱和大气剪影（越远越淡、越接近雾色），峰顶全部低于云海 y=21，飞行时沉在云下
  const mountainMats = [std(0x38336a, { roughness: 1, flatShading: true }), std(0x453c7a, { roughness: 1, flatShading: true }), std(0x524386, { roughness: 1, flatShading: true })];
  const ridgeLayers = [
    { r: 150, peak: 15, color: 0x5a4a74, seg: 96, seed: 1.3 },
    { r: 185, peak: 17.5, color: 0x6a5683, seg: 96, seed: 2.7 },
    { r: 225, peak: 19.5, color: 0x7a6390, seg: 96, seed: 4.1 },
  ];
  ridgeLayers.forEach((L, li) => {
    // 一圈竖直的山脊带：顶边用多频正弦拼出起伏轮廓，底边埋在地下
    const pos = [], idx = [];
    for (let k = 0; k <= L.seg; k++) {
      const a = (k / L.seg) * Math.PI * 2;
      const n = 0.55 + 0.25 * Math.sin(a * 5 + L.seed) + 0.14 * Math.sin(a * 11 + L.seed * 2.3) + 0.06 * Math.sin(a * 23 + L.seed * 0.7);
      const top = Math.max(4, L.peak * n);
      const cx = Math.cos(a) * L.r, cz = Math.sin(a) * L.r;
      pos.push(cx, -6, cz, cx, top, cz);
      if (k < L.seg) { const b = k * 2; idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: L.color, side: THREE.DoubleSide, fog: true }));
    m.renderOrder = -4 + li;
    scene.add(m);
  });
  // 近处平顶台地
  [[-78, -46, 9, 15, 16], [70, -55, 8, 13, 14], [86, 22, 10, 17, 15], [-86, 26, 9, 15, 13]].forEach(([x, z, rt, h, rb], i) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, 6), mountainMats[i % 2]);
    m.position.set(x, h / 2 - 4, z); m.rotation.y = i * 0.7; scene.add(m);
  });
  // 浮空岩
  [[-46, 13.5, 9], [50, 15.5, -30]].forEach(([x, y, z], i) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.1, 1.0, 7), mountainMats[1]);
    g.add(top);
    const bottom = cone(2.1, 3.6, 7, mountainMats[0], 0, -2.3, 0);
    bottom.rotation.x = Math.PI; g.add(bottom);
    const tree = cone(0.75, 1.7, 6, std(0x2f5a4c, { flatShading: true }), 0.5, 1.25, 0.2);
    g.add(tree);
    scene.add(g);
    updaters.push((dt, t) => { g.position.y = y + Math.sin(t * 0.5 + i * 2) * 0.5; g.rotation.y = Math.sin(t * 0.18 + i) * 0.2; });
  });

  // 云海平面（仅在云层上方可见：飞行/终章）
  const cloudSeaMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.FrontSide,
    uniforms: { uTime: { value: 0 }, uFade: { value: 0 } },
    vertexShader: `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform float uTime; uniform float uFade; varying vec2 vUv;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      void main() {
        vec2 p = vUv * 400.0;
        float n = noise(p * 0.028 + vec2(uTime * 0.022, uTime * 0.006)) * 0.62
                + noise(p * 0.062 - vec2(uTime * 0.03, 0.01)) * 0.38;
        float a = 0.86 + 0.14 * smoothstep(0.30, 0.70, n);
        vec3 col = mix(vec3(0.46, 0.35, 0.62), vec3(1.0, 0.82, 0.72), smoothstep(0.38, 0.80, n));
        // 远处融进暮色雾
        float r = length(vUv - 0.5) * 2.0;
        col = mix(col, vec3(0.55, 0.42, 0.6), smoothstep(0.25, 0.9, r));
        gl_FragColor = vec4(col, a * uFade);
      }`,
  });
  const cloudSea = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), cloudSeaMat);
  cloudSea.rotation.x = -Math.PI / 2;
  cloudSea.position.y = 21.0;
  // 云海最先画（在所有飞行物与星环之后被覆盖），并按相机高度淡入
  cloudSea.renderOrder = -2;
  cloudSea.visible = false;
  scene.add(cloudSea);

  // 低模云团（不透明，避免透明排序闪烁）
  const cloudMats = [
    std(0xffd9c4, { roughness: 1, emissive: 0xa85668, emissiveIntensity: 0.42 }),
    std(0xe8c9f0, { roughness: 1, emissive: 0x6a4a9a, emissiveIntensity: 0.4 }),
  ];
  const puffGeo = new THREE.SphereGeometry(1, 7, 5);
  const cloudClusters = [
    [-32, 23.5, -18, 1.0, 0], [30, 24, -22, 1.1, 1], [-12, 23, -50, 1.2, 0], [24, 22.6, -56, 1.0, 1],
    [-44, 25, -58, 1.3, 0], [50, 25, -64, 1.2, 1], [0, 24, -82, 1.35, 0], [-74, 24.5, -32, 1.3, 1],
    [70, 24.5, -28, 1.2, 0], [12, 23, 31, 1.1, 0], [-34, 24, 28, 1.1, 1], [42, 23.5, 26, 1.0, 0],
    [-64, 26, -74, 1.4, 1], [76, 26, -72, 1.3, 0], [8, 23.2, -100, 1.4, 1], [-90, 25, -8, 1.3, 0],
    [90, 25, -10, 1.2, 1], [0, 27, -122, 1.5, 0], [-58, 23, 55, 1.2, 1], [64, 23, 56, 1.2, 0],
  ];
  const cloudGroups = [];
  cloudClusters.forEach(([cx, cy, cz, sc, mi], idx) => {
    const g = new THREE.Group();
    g.position.set(cx, cy, cz);
    const mat = cloudMats[mi % 2];
    const n = 3 + Math.floor(rand() * 2);
    for (let k = 0; k < n; k++) {
      const s = (3.4 + rand() * 1.8) * sc;
      const m = new THREE.Mesh(puffGeo, mat);
      m.position.set((k - (n - 1) / 2) * 3.1 * sc + (rand() - 0.5) * 1.2, (rand() - 0.5) * 0.8, (rand() - 0.5) * 1.8);
      m.scale.set(s, s * (0.48 + rand() * 0.14), s * 0.78);
      g.add(m);
    }
    scene.add(g);
    cloudGroups.push({ g, baseX: cx, baseY: cy, sp: 0.22 + rand() * 0.28, ph: idx * 1.1 });
  });

  // ============ 字堡 ============
  const matTokenWood = std(0x4a3428, { roughness: 0.9 });
  const matTokenRock = std(0x5f5a68, { roughness: 1, flatShading: true });
  const matSignBrass = std(0xe2b25a, { roughness: 0.3, metalness: 0.55, emissive: 0x6e4510, emissiveIntensity: 0.3 });
  const tokens = new Map();
  TOKENS.forEach((def, idx) => {
    const g = new THREE.Group();
    g.position.set(def.pos[0], 0, def.pos[1]);
    const bodyMat = std(def.color, { roughness: 0.94, emissive: def.color, emissiveIntensity: 0.07 });
    const roofMat = std(def.roof, { roughness: 0.8, emissive: def.roof, emissiveIntensity: 0.06 });
    const accentMat = std(def.accent, { roughness: 0.55, emissive: def.accent, emissiveIntensity: 0.55, metalness: 0.2 });
    // 岩石底座
    const rock = cyl(3.0, 3.45, 0.95, 10, matTokenRock, 0, 0.42, 0);
    rock.rotation.y = 0.25 + idx * 0.2;
    g.add(rock);
    g.add(cyl(2.55, 2.7, 0.24, 10, matTokenWood, 0, 0.98, 0));
    // 主塔
    g.add(box(2.5, 2.95, 2.3, bodyMat, 0, 2.57, 0));
    g.add(box(2.72, 0.2, 2.5, matTokenWood, 0, 1.16, 0));
    g.add(box(2.72, 0.2, 2.5, matTokenWood, 0, 3.96, 0));
    [-1.16, 1.16].forEach(x => g.add(box(0.17, 2.75, 0.17, matTokenWood, x, 2.57, 1.13)));
    const roofMain = cone(2.15, 1.95, 4, roofMat, 0, 4.95, 0);
    roofMain.rotation.y = Math.PI / 4;
    g.add(roofMain);
    // 屋脊黄铜顶珠（原小旗会顶到招牌，改成矮顶珠）
    g.add(sphere(0.16, accentMat, 0, 6.02, 0, 10, 8));
    // 侧塔
    const sideX = idx % 2 === 0 ? 1.42 : -1.42;
    g.add(cyl(0.62, 0.72, 2.1, 10, bodyMat, sideX, 2.22, 0.85));
    g.add(cone(0.9, 1.25, 10, roofMat, sideX, 3.9, 0.85));
    g.add(sphere(0.15, accentMat, sideX, 4.6, 0.85, 8, 6));
    // 门与小窗
    g.add(box(0.72, 1.16, 0.12, matTokenWood, 0, 1.86, 1.19));
    g.add(sphere(0.055, accentMat, 0.2, 1.86, 1.28, 8, 6));
    const tinyWinMat = std(0x1b2740, { roughness: 0.4, emissive: def.accent, emissiveIntensity: 0.65 });
    g.add(box(0.36, 0.46, 0.08, tinyWinMat, -0.62, 3.0, 1.18));
    g.add(box(0.36, 0.46, 0.08, tinyWinMat, 0.62, 3.0, 1.18));
    // 建材罐（发光球）
    g.add(cyl(0.5, 0.6, 0.55, 10, matTokenWood, -1.6, 1.35, 1.72));
    const orbMat = new THREE.MeshStandardMaterial({ color: def.accent, roughness: 0.3, metalness: 0.15, emissive: def.accent, emissiveIntensity: 0.5 });
    g.add(sphere(0.56, orbMat, -1.6, 2.05, 1.72, 16, 12));
    const orbGlow = makeGlowSprite(def.accent, 3.2, 0.25);
    orbGlow.position.set(-1.6, 2.05, 1.8);
    g.add(orbGlow);
    // 挂牌架子
    // 招牌承托：屋脊后方一根细木顶柱 + 黄铜托盘，柱顶止于招牌底边下方，不穿过招牌
    g.add(cyl(0.07, 0.1, 1.9, 8, matTokenWood, 0, 5.75, -0.55));
    g.add(cyl(0.2, 0.14, 0.12, 10, matSignBrass, 0, 6.72, -0.55));
    g.add(cyl(0.12, 0.12, 0.08, 10, matSignBrass, 0, 4.88, -0.55));
    // 招牌
    const sign = makeTextSprite({
      title: def.char, subtitle: '“' + def.sign + '”', width: 560, height: 300,
      bg: '#f7e4c0', border: '#5a3b2a', borderWidth: 11, titleColor: '#38231a', subtitleColor: '#6b4631',
      titleSize: 126, subtitleSize: 40, radius: 38, pad: 20, scale: 2.72, nails: true, doubleBorder: true,
    });
    sign.position.set(0, 7.95, 0.2);
    g.add(sign);
    // 门牌号
    const badge = makeBadgeSprite(String(def.num), { scale: 1.15 });
    // 门牌号骑在招牌上边框：斜视角下精灵横向偏移会被压缩，放在上边框才能保证任何角度都不压字
    badge.position.set(2.1, 9.42, 0.3);
    badge.renderOrder = 1;
    g.add(badge);
    // 香味光晕
    const halo = makeGlowSprite(def.accent, 8.0, 0);
    halo.position.set(0, 7.4, -0.3);
    g.add(halo);
    // 香味火苗 3 枚
    const pips = [];
    for (let k = 0; k < 3; k++) {
      const pip = makeFlameSprite(0xffd27a, 0.62);
      pip.position.set(-0.68 + k * 0.68, 10.4, 0.3);
      pip.visible = false;
      g.add(pip);
      pips.push(pip);
    }
    const shadow = makeContactShadow(4.3, 0.5);
    shadow.position.y = 0.035;
    g.add(shadow);
    scene.add(g);
    tokens.set(def.id, {
      def, group: g, bodyMat, roofMat, accentMat, orbMat, orbGlow, sign, badge, halo, pips,
      eaten: false, deflate: 0, activePips: 0, phase: idx * 1.37, groundFade: 1,
    });
  });

  // ============ 锅炉房 ============
  const boiler = new THREE.Group();
  boiler.position.set(0, 0, 0);
  const matBStone = std(0x7a6a62, { roughness: 0.96 });
  const matBCopper = std(0x7a4b37, { roughness: 0.42, metalness: 0.55, emissive: 0x2a1208, emissiveIntensity: 0.3 });
  const matBIron = std(0x332d3b, { roughness: 0.45, metalness: 0.5 });
  const matBBrass = std(0xe2b25a, { roughness: 0.3, metalness: 0.5, emissive: 0x6e4510, emissiveIntensity: 0.35 });
  boiler.add(cyl(3.2, 3.6, 0.5, 18, matBStone, 0, 0.25, 0));
  boiler.add(cyl(2.45, 2.8, 0.42, 16, std(0x5d4f4c, { roughness: 0.95 }), 0, 0.7, 0));
  // 大锅炉
  const cauldron = sphere(1.68, matBCopper, 0, 2.05, 0, 26, 18);
  cauldron.scale.set(1, 0.94, 1);
  boiler.add(cauldron);
  [2.05, 2.95].forEach((y, k) => {
    const band = new THREE.Mesh(new THREE.TorusGeometry(k === 0 ? 1.71 : 1.35, 0.085, 8, 30), matBBrass);
    band.rotation.x = Math.PI / 2; band.position.y = y; boiler.add(band);
  });
  // 三只炉脚
  for (let k = 0; k < 3; k++) {
    const a = k * Math.PI * 2 / 3 + 0.5;
    boiler.add(cyl(0.2, 0.26, 1.0, 8, matBIron, Math.cos(a) * 1.15, 0.95, Math.sin(a) * 1.15));
  }
  // 锅口与咕嘟汤面
  boiler.add(cyl(0.92, 1.08, 0.46, 18, std(0x1c100c, { roughness: 0.8 }), 0, 3.56, 0));
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.96, 0.1, 8, 28), matBBrass);
  rim.rotation.x = Math.PI / 2; rim.position.y = 3.8; boiler.add(rim);
  const soupMat = new THREE.MeshBasicMaterial({ color: 0xff9a3c });
  const soup = new THREE.Mesh(new THREE.CircleGeometry(0.82, 26), soupMat);
  soup.rotation.x = -Math.PI / 2; soup.position.y = 3.74; boiler.add(soup);
  const bubbles = [];
  for (let k = 0; k < 5; k++) {
    const bm = new THREE.MeshBasicMaterial({ color: 0xffd68a, transparent: true, opacity: 0.85 });
    const b = sphere(0.12 + rand() * 0.1, bm, 0, 3.8, 0, 10, 8);
    const a = rand() * 6.28, rr = rand() * 0.55;
    b.userData = { x: Math.cos(a) * rr, z: Math.sin(a) * rr, ph: rand(), sp: 0.5 + rand() * 0.4 };
    boiler.add(b);
    bubbles.push(b);
  }
  // 炉膛（朝 +Z）
  boiler.add(box(2.0, 1.25, 0.4, new THREE.MeshBasicMaterial({ color: 0x150b07 }), 0, 1.32, 1.76));
  boiler.add(box(2.3, 0.18, 0.5, matBStone, 0, 1.99, 1.78));
  boiler.add(box(0.22, 1.3, 0.46, matBStone, -1.06, 1.32, 1.78));
  boiler.add(box(0.22, 1.3, 0.46, matBStone, 1.06, 1.32, 1.78));
  const bFlameMats = [new THREE.MeshBasicMaterial({ color: 0xff6b25 }), new THREE.MeshBasicMaterial({ color: 0xffb03a }), new THREE.MeshBasicMaterial({ color: 0xffe58f })];
  const boilerFlames = [];
  [[-0.55, 0.85, 1.92, 0.58, 0.36, 0.3], [0.1, 0.85, 1.94, 0.85, 0.44, 1.3], [0.62, 0.85, 1.92, 0.55, 0.32, 2.2]].forEach(([x, y, z, h, w, ph], k) => {
    const geo = new THREE.ConeGeometry(w, h, 6); geo.translate(0, h / 2, 0);
    const m = new THREE.Mesh(geo, bFlameMats[0]); m.position.set(x, y, z); m.rotation.y = ph; boiler.add(m);
    boilerFlames.push({ mesh: m, baseH: h, phase: ph });
    if (k === 1) {
      const g2 = new THREE.ConeGeometry(w * 0.62, h * 0.78, 6); g2.translate(0, h * 0.39, 0);
      const m2 = new THREE.Mesh(g2, bFlameMats[2]); m2.position.set(x, y, z + 0.03); m2.rotation.y = ph + 0.5; boiler.add(m2);
      boilerFlames.push({ mesh: m2, baseH: h * 0.78, phase: ph + 1 });
    }
  });
  [-0.5, 0, 0.5].forEach(x => boiler.add(box(0.07, 1.02, 0.07, matBIron, x, 1.3, 2.0)));
  // 烟管
  boiler.add(cyl(0.3, 0.34, 2.5, 10, matBCopper, 1.05, 4.85, -0.55));
  boiler.add(cyl(0.36, 0.36, 0.26, 10, matBBrass, 1.05, 6.12, -0.55));
  boiler.add(sphere(0.36, matBIron, 1.05, 3.62, -0.55, 10, 8));
  // 蒸汽
  const steamSprites = [];
  for (let i = 0; i < 4; i++) {
    const g = makeGlowSprite(0xffe2c4, 1.6, 0.25);
    g.position.set(1.05, 6.4, -0.55);
    boiler.add(g);
    steamSprites.push({ g, phase: i * 0.25 });
  }
  const boilerGlow = makeGlowSprite(0xff9a3c, 6.4, 0.42);
  boilerGlow.position.set(0, 2.1, 1.2);
  boiler.add(boilerGlow);
  const boilerLight = new THREE.PointLight(0xff8a3c, 80, 32, 2);
  boilerLight.position.set(0, 2.5, 2.4);
  boiler.add(boilerLight);
  // 锅炉房招牌
  const boilerSign = makeTextSprite({
    title: '锅炉房', subtitle: '每个字单独胀大 · 收汁', width: 520, height: 236,
    bg: 'rgba(26,15,11,0.9)', border: '#ffb15c', borderWidth: 8, titleColor: '#ffe2ac', subtitleColor: '#f3c58c',
    titleSize: 92, subtitleSize: 38, radius: 34, pad: 16, scale: 2.15, brass: '#ffcf7a',
  });
  boilerSign.position.set(0, 6.75, 0.2);
  boiler.add(boilerSign);
  const boilerShadow = makeContactShadow(5.2, 0.42);
  boilerShadow.position.y = 0.1;
  boiler.add(boilerShadow);
  scene.add(boiler);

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
  scene.add(sparkGroup);
  const sparkState = { active: false, landed: false, index: -1, x: 0, z: 0, flying: 0, from: new THREE.Vector3(), mid: new THREE.Vector3(), to: new THREE.Vector3() };

  // ============ 云海星环 ============
  const MAX_RING_FLAMES = 16;
  function layoutRingFlames(r, count) {
    if (count === r.flameCount) return;
    r.flameCount = count;
    r.flames.forEach((fl, k) => {
      fl.group.visible = k < count;
      const a = (k / count) * Math.PI * 2 + r.idx * 0.35;
      fl.group.position.set(Math.cos(a) * 5.2, Math.sin(a) * 5.2, 0.12);
    });
  }
  const ringsGroup = new THREE.Group();
  ringsGroup.visible = false;
  scene.add(ringsGroup);
  const ringObjs = RINGS.map((def, idx) => {
    const g = new THREE.Group();
    g.position.set(def.x, 40, RING_Z);
    const torusMat = new THREE.MeshStandardMaterial({
      color: def.color, emissive: def.color, emissiveIntensity: 0.4 + def.prob * 0.9, metalness: 0.45, roughness: 0.3,
    });
    const torus = new THREE.Mesh(new THREE.TorusGeometry(5.2, 0.26, 10, 60), torusMat);
    g.add(torus);
    // 环上刻度
    for (let k = 0; k < 8; k++) {
      const a = k * Math.PI / 4;
      const stud = box(0.36, 0.36, 0.36, matBBrass, Math.cos(a) * 5.2, Math.sin(a) * 5.2, 0);
      stud.rotation.z = a;
      g.add(stud);
    }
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
    const flameScale = 0.78 + def.prob * 0.56;
    const og = new THREE.ConeGeometry(0.36, 1, 6); og.translate(0, 0.5, 0);
    const ig = new THREE.ConeGeometry(0.2, 0.72, 6); ig.translate(0, 0.36, 0);
    for (let k = 0; k < MAX_RING_FLAMES; k++) {
      const cg = new THREE.Group();
      cg.add(new THREE.Mesh(og, outerMat));
      cg.add(new THREE.Mesh(ig, innerMat));
      g.add(cg);
      flames.push({ group: cg, phase: k * 1.31 + idx * 2.0, baseScale: flameScale });
    }
    // 候选字牌
    const label = makeTextSprite({
      title: def.char, subtitle: Math.round(def.prob * 100) + '%', width: 430, height: 236,
      bg: 'rgba(13,11,30,0.9)', border: hex(def.color), borderWidth: 8,
      titleColor: def.id === 'spark' ? '#fff3bf' : '#f4ead8', subtitleColor: hex(def.color),
      titleSize: 112, subtitleSize: 58, radius: 38, pad: 16, scale: 3.9, brass: hex(def.color),
    });
    label.position.set(0, 0, 1.05);
    // 星环字牌：在云海和光晕之后画、不吃雾，在云海里始终清晰
    label.renderOrder = 4;
    label.material.fog = false;
    g.add(label);
    ringsGroup.add(g);
    const r = {
      def, group: g, halo, flames, label, torusMat, wobble: 0, flash: 0, baseX: def.x, idx,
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

  // ============ 鹅卵石小径：锅炉广场到 6 座字堡 ============
  const pebbleGeo = new THREE.CylinderGeometry(0.2, 0.24, 0.08, 7);
  const pebbleMat = std(0xffffff, { roughness: 0.9, emissive: 0xff9a4a, emissiveIntensity: 0.07 });
  const pebbleSpots = [];
  TOKENS.forEach(def => {
    const [tx, tz] = def.pos;
    const len = Math.hypot(tx, tz);
    const ux = tx / len, uz = tz / len, px = -uz, pz = ux;
    for (let d = 9.6; d < len - 3.7; d += 0.5) {
      for (let lane = -1; lane <= 1; lane++) {
        if (rand() < 0.18) continue;
        const off = lane * 0.42 + (rand() - 0.5) * 0.18;
        const along = d + (rand() - 0.5) * 0.24;
        pebbleSpots.push([ux * along + px * off, uz * along + pz * off, rand()]);
      }
    }
  });
  const pebbles = new THREE.InstancedMesh(pebbleGeo, pebbleMat, pebbleSpots.length);
  const pm = new THREE.Matrix4(), pq = new THREE.Quaternion(), pv = new THREE.Vector3(), ps = new THREE.Vector3(), pe = new THREE.Euler();
  const pebbleCols = [0x7a6454, 0x8c7260, 0x6c5a50, 0x96785e];
  pebbleSpots.forEach(([x, z, r], i) => {
    const sc = 0.7 + r * 0.55;
    pe.set(0, r * 6.28, 0); pq.setFromEuler(pe);
    pv.set(x, 0.03, z); ps.set(sc, 1, sc * (0.75 + r * 0.3));
    pm.compose(pv, pq, ps);
    pebbles.setMatrixAt(i, pm);
    pebbles.setColorAt(i, tmpC.set(pebbleCols[i % pebbleCols.length]));
  });
  scene.add(pebbles);
  // 小径两侧的低矮暖光，只在地面贴一层柔光，不立灯杆
  const pathGlowMat = new THREE.MeshBasicMaterial({
    map: glowTexture(), color: 0xffa85a, transparent: true, opacity: 0.22, depthWrite: false,
    blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
  });
  TOKENS.forEach(def => {
    const [tx, tz] = def.pos;
    const len = Math.hypot(tx, tz);
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(2.6, len - 13), pathGlowMat);
    strip.rotation.x = -Math.PI / 2;
    strip.rotation.z = Math.atan2(-tx, -tz); // 平面的长边对准字堡方向
    const mid = (9.6 + len - 3.7) / 2;
    strip.position.set(tx / len * mid, 0.05, tz / len * mid);
    strip.renderOrder = -1;
    scene.add(strip);
  });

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
      vec3 col = mix(uColor, uTint, smoothstep(0.55, 1.0, vUv.y)) * (0.75 + core * 0.9) + core * 0.25;
      float a = (soft * 0.45 + core * 0.55) * (0.45 + 0.55 * flow) * ends * uOpacity;
      gl_FragColor = vec4(col, a);
    }`;
  const beamGeo = new THREE.PlaneGeometry(1, 1, 1, 40);
  beamGeo.translate(0.5, 0.5, 0);
  const beams = TOKENS.map(() => {
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: {
        uA: { value: new THREE.Vector3() }, uB: { value: new THREE.Vector3() }, uC: { value: new THREE.Vector3() },
        uWidth: { value: 0.4 }, uTime: { value: 0 }, uOpacity: { value: 0 },
        uColor: { value: new THREE.Color(0xffc75a) }, uTint: { value: new THREE.Color(0xfff0b8) },
      },
      vertexShader: beamVS, fragmentShader: beamFS,
    });
    const mesh = new THREE.Mesh(beamGeo, mat);
    mesh.frustumCulled = false;
    mesh.visible = false;
    mesh.renderOrder = 3;
    scene.add(mesh);
    return { mesh, mat, cur: 0, target: 0, width: 0.4 };
  });
  const beamEnd = new THREE.Vector3();

  function setAttentionBeams(origin, targets) {
    const list = Array.isArray(targets) ? targets : [];
    beams.forEach((b, i) => {
      const t = list[i];
      if (!t || !origin) { b.target = 0; return; }
      const w = Math.max(0, Math.min(1, +t.weight || 0));
      if (t.pos) beamEnd.copy(t.pos);
      else {
        const tk = tokens.get(t.id);
        if (!tk) { b.target = 0; return; }
        beamEnd.set(tk.def.pos[0], 6.3, tk.def.pos[1]);
        b.mat.uniforms.uTint.value.set(tk.def.accent).lerp(new THREE.Color(0xfff0b8), 0.4);
      }
      const active = t.active !== false;
      const u = b.mat.uniforms;
      u.uA.value.copy(origin);
      u.uC.value.copy(beamEnd);
      const dist = origin.distanceTo(beamEnd);
      u.uB.value.addVectors(origin, beamEnd).multiplyScalar(0.5);
      u.uB.value.y = Math.max(origin.y, beamEnd.y) + 2.2 + dist * 0.1;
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
        retextSprite(tk.sign, { title: v.char ?? tk.sign.userData.textOpts.title, subtitle: v.sign != null ? '“' + v.sign + '”' : tk.sign.userData.textOpts.subtitle });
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

  // ============ 装饰：石块与草丛（避开可玩区域的重要点） ============
  const avoid = [[0, 0, 11], ...TOKENS.map(t => [t.pos[0], t.pos[1], 7.5]), ...PICKUP_POINTS.map(p => [p[0], p[1], 5])];
  const farFrom = (x, z) => avoid.every(([ax, az, d]) => Math.hypot(x - ax, z - az) > d) && Math.hypot(x, z) < 42;
  const rockMat = std(0x5b5466, { flatShading: true, roughness: 1 });
  let placed = 0, guard = 0;
  while (placed < 14 && guard++ < 200) {
    const a = rand() * Math.PI * 2, r = 13 + rand() * 28;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (!farFrom(x, z)) continue;
    const rk = new THREE.Mesh(new THREE.DodecahedronGeometry(0.5 + rand() * 0.8, 0), rockMat);
    rk.position.set(x, 0.35, z); rk.rotation.set(rand() * 3, rand() * 3, rand() * 3);
    rk.scale.y = 0.7 + rand() * 0.4;
    scene.add(rk);
    placed++;
  }
  const tuftMat = std(0x4c6a4e, { flatShading: true, roughness: 1 });
  placed = 0; guard = 0;
  while (placed < 34 && guard++ < 300) {
    const a = rand() * Math.PI * 2, r = 11 + rand() * 30;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (!farFrom(x, z)) continue;
    const tg = new THREE.Group();
    for (let k = 0; k < 3; k++) {
      const c = cone(0.16, 0.6 + rand() * 0.5, 5, tuftMat, (k - 1) * 0.18, 0.34, (rand() - 0.5) * 0.2);
      c.rotation.z = (k - 1) * 0.22;
      tg.add(c);
    }
    tg.position.set(x, 0, z);
    scene.add(tg);
    placed++;
  }

  // ============ v2.0 教学道具 ============
  const clamp01 = v => Math.max(0, Math.min(1, v));
  // 天空着色器不做色彩空间转换，直接写 sRGB 分量
  function srgbVec(v, out) {
    const h = tmpC.set(v).getHex();
    return out.set((h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255);
  }

  // ---- 章节主题：ch1 暖暮琥珀 / ch2 靛青推理黄昏 / ch3 深空极光观星台 ----
  const THEMES = {
    ch1: { horizon: '#f78c5c', dusk: '#704075', mid: '#241c4d', top: '#070a1f', haze: '#ff9957', belt: '#853357', sun: 1, fog: 0x664f78, accent: 0xffc46a, aurora: 0, star: 3.4 },
    ch2: { horizon: '#5c9ea8', dusk: '#384280', mid: '#17194d', top: '#05081c', haze: '#73d9d1', belt: '#57389a', sun: 0.55, fog: 0x3f4f78, accent: 0x7fe0cf, aurora: 0, star: 3.8 },
    ch3: { horizon: '#4d3885', dusk: '#1f1a52', mid: '#0a0d2e', top: '#02030d', haze: '#806bf2', belt: '#33808c', sun: 0.25, fog: 0x2b2a55, accent: 0xa892ff, aurora: 0.38, star: 4.4 },
  };
  const SKY_KEYS = ['horizon', 'dusk', 'mid', 'top', 'haze', 'belt'];
  const SKY_UNI = { horizon: 'uHorizon', dusk: 'uDusk', mid: 'uMid', top: 'uTop', haze: 'uHaze', belt: 'uBelt' };
  const themeT = {
    sky: Object.fromEntries(SKY_KEYS.map(k => [k, skyMat.uniforms[SKY_UNI[k]].value.clone()])),
    sun: 1, fog: scene.fog.color.clone(), accent: new THREE.Color(0xffc46a), aurora: 0, star: 3.4,
  };
  const themeAccent = new THREE.Color(0xffc46a);
  let themeAur = 0, themeId = 'ch1';
  const lampBase = new THREE.Color(0xffc46a), pathBase = new THREE.Color(0xffa85a), moteBase0 = new THREE.Color(0xffd88a);
  const mixTmp = new THREE.Color();
  function applyChapterTheme(theme) {
    const id = theme && THEMES[theme.id] ? theme.id : 'ch1';
    const pre = THEMES[id];
    themeId = id;
    const pick = { horizon: theme?.skyHorizon, mid: theme?.skyMid, top: theme?.skyTop };
    SKY_KEYS.forEach(k => srgbVec(pick[k] ?? pre[k], themeT.sky[k]));
    themeT.sun = pre.sun;
    themeT.fog.set(pre.fog);
    themeT.accent.set(theme?.accentHex ?? pre.accent);
    themeT.aurora = pre.aurora;
    themeT.star = pre.star;
  }
  function updateTheme(dt) {
    const k = Math.min(1, dt * 1.8);
    SKY_KEYS.forEach(key => skyMat.uniforms[SKY_UNI[key]].value.lerp(themeT.sky[key], k));
    skyMat.uniforms.uSun.value += (themeT.sun - skyMat.uniforms.uSun.value) * k;
    scene.fog.color.lerp(themeT.fog, k);
    themeAccent.lerp(themeT.accent, k);
    themeAur += (themeT.aurora - themeAur) * k;
    stars.material.size += (themeT.star - stars.material.size) * k;
    // 庭院点缀色：路灯、小径地光、光尘偏向章节主色（只混一半，保留暖光）
    lampOrbs.forEach(l => l.glow.material.color.copy(lampBase).lerp(themeAccent, 0.55));
    pathGlowMat.color.copy(pathBase).lerp(themeAccent, 0.5);
    pebbleMat.emissive.copy(mixTmp.set(0xff9a4a).lerp(themeAccent, 0.5));
    motes.material.color.copy(moteBase0).lerp(themeAccent, 0.45);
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
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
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
        vec3 frost = mix(vec3(0.62, 0.68, 0.92), uTint, 0.42);
        vec3 col = frost * (0.75 + 0.35 * n) + vec3(0.9, 1.0, 1.0) * (silk * rise * 0.55 + topLine * 0.5);
        float a = (0.26 + 0.24 * n + silk * rise * 0.22) * edgeX * edgeY + topLine * edgeX * 0.35;
        gl_FragColor = vec4(col, a * uOpacity);
      }`,
  });
  const maskGeo = new THREE.PlaneGeometry(68, 18, 1, 1);
  maskGeo.translate(0, 9, 0); // 底边贴地，便于"升起"；可见高度约 14（上 25% 柔和散开）
  const maskWall = new THREE.Mesh(maskGeo, maskMat);
  maskWall.position.set(0, 0, -31);
  maskWall.visible = false;
  maskWall.renderOrder = 1;
  scene.add(maskWall);
  const maskBadge = makeTextSprite({
    title: '?', width: 640, height: 150, bg: 'rgba(12,18,42,0.92)', border: '#7fe0cf', borderWidth: 8,
    titleColor: '#effcff', titleSize: 66, radius: 40, pad: 16, scale: 1.9, brass: '#bff3ea', maxStretch: 3.2,
  });
  maskBadge.material.fog = false;
  maskBadge.renderOrder = 6;
  maskBadge.position.set(0, 14.6, -30.6);
  maskBadge.visible = false;
  scene.add(maskBadge);
  let maskActive = false, maskCur = 0;
  function setCausalMaskActive(active, labelText) {
    maskActive = !!active;
    if (labelText) retextSprite(maskBadge, { title: String(labelText) });
  }

  // ---- 去掉位置编码：门牌号变成乱转的 ? ----
  let posScrambled = false, scrambleCur = 0;
  tokens.forEach(tk => {
    const q = makeBadgeSprite('?', { scale: 1.15, bg: '#ffb347', ring: '#7a3a10' });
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
  scene.add(cometGroup);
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
    updateTheme(dt);
    // 迷雾幕墙：激活且相机低于 24 时升起，否则平滑落下隐藏
    const maskTarget = maskActive ? 1 - smoothstep(22.0, 24.0, cameraY) : 0;
    maskCur += (maskTarget - maskCur) * Math.min(1, dt * 3);
    if (maskCur < 0.004 && maskTarget === 0) maskCur = 0;
    maskWall.visible = maskBadge.visible = maskCur > 0;
    if (maskCur > 0) {
      const e = maskCur * maskCur * (3 - 2 * maskCur);
      maskWall.scale.y = 0.15 + 0.85 * e;
      maskMat.uniforms.uOpacity.value = e;
      maskMat.uniforms.uTime.value = time;
      maskMat.uniforms.uTint.value.copy(themeAccent);
      maskBadge.material.opacity = e;
      maskBadge.position.y = 9 + 5.6 * e + Math.sin(time * 1.6) * 0.12;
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
      if (!on) { tk.group.rotation.y = 0; return; }
      const s = scrambleCur, ph = tk.phase;
      tk.qBadge.material.opacity = tk.badge.material.opacity;
      tk.qBadge.material.rotation = Math.sin(time * 5.2 + ph) * 0.55 * s;
      tk.qBadge.position.set(2.1 + Math.sin(time * 7.3 + ph) * 0.12 * s, 9.42 + Math.sin(time * 9.1 + ph * 2) * 0.1 * s, 0.3);
      tk.warnGlow.material.opacity = (0.22 + 0.14 * Math.sin(time * 4.4 + ph)) * s * tk.badge.material.opacity;
      tk.embers.forEach((e, i) => {
        const a = time * 2.6 + ph + i * Math.PI;
        e.position.set(2.1 + Math.cos(a) * 0.95, 9.42 + Math.sin(a * 1.3) * 0.55, 0.4 + Math.sin(a) * 0.3);
        e.material.opacity = (0.5 + 0.3 * Math.sin(time * 11 + i * 3)) * s * tk.badge.material.opacity;
      });
      tk.group.rotation.z += Math.sin(time * 3.1 + ph) * 0.03 * s;
      tk.group.rotation.y = Math.sin(time * 2.3 + ph * 1.7) * 0.06 * s;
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
  function setLayer(layer) {
    tokens.forEach((tk, id) => {
      const w = layer.weights[id] || 0;
      const p = pipsFor(w);
      tk.activePips = p;
      tk.pips.forEach((pip, i) => {
        pip.visible = !tk.eaten && i < p;
        const sc = p === 3 ? 0.78 : p === 2 ? 0.64 : 0.54;
        pip.scale.set(sc, sc, 1);
      });
      const haloOp = [0, 0.10, 0.24, 0.42][p];
      tk.halo.material.opacity = tk.eaten ? 0 : haloOp;
      tk.halo.userData.baseOpacity = haloOp;
      tk.halo.scale.setScalar(7.4 + p * 1.25);
      tk.orbMat.emissiveIntensity = tk.eaten ? 0.12 : (0.35 + p * 0.32);
      tk.orbGlow.material.opacity = tk.eaten ? 0.05 : [0.08, 0.15, 0.28, 0.46][p];
      tk.orbGlow.scale.setScalar(2.8 + p * 0.65);
      tk.bodyMat.emissiveIntensity = tk.eaten ? 0.02 : (0.05 + p * 0.045);
    });
  }

  function eatToken(id) {
    const tk = tokens.get(id);
    if (!tk) return;
    tk.eaten = true;
    tk.halo.material.opacity = 0;
    tk.pips.forEach(p => { p.visible = false; });
    tk.orbGlow.material.opacity = 0.05;
    tk.orbMat.emissiveIntensity = 0.12;
  }

  function restoreTokens() {
    tokens.forEach(tk => {
      tk.eaten = false;
      tk.halo.material.opacity = tk.halo.userData.baseOpacity ?? 0;
      tk.pips.forEach((pip, i) => { pip.visible = i < tk.activePips; });
      tk.orbMat.emissiveIntensity = 0.35 + tk.activePips * 0.32;
      tk.orbGlow.material.opacity = [0.08, 0.15, 0.28, 0.46][tk.activePips];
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
  }

  function resetSpark() {
    sparkState.active = false; sparkState.landed = false; sparkState.index = -1;
    sparkGroup.visible = false;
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
  function setRingsVisible(v) { ringsGroup.visible = !!v; }
  function setAurora(v) { auroraTarget = v; }

  function reset() {
    restoreTokens();
    tokens.forEach(tk => { tk.eaten = false; tk.deflate = 0; tk.group.scale.set(1, 1, 1); tk.group.position.y = 0; tk.sign.material.opacity = 1; });
    resetSpark();
    setBoilerSurge(0); boilerSurge = 0;
    setRingsVisible(false);
    ringObjs.forEach(r => {
      r.wobble = 0; r.flash = 0; r.group.rotation.z = 0; r.group.position.x = r.baseX; r.group.position.y = 40; r.group.scale.setScalar(1);
      r.def.prob = r.baseProb; r.p = r.baseProb;
      ringText(r, null, Math.round(r.baseProb * 100) + '%');
    });
    ringHot = ringHotTarget = 0;
    maskActive = false; maskCur = 0; maskWall.visible = maskBadge.visible = false;
    setPosNumbersScrambled(false);
    tokens.forEach(tk => { tk.group.rotation.set(0, 0, 0); tk.qBadge.visible = tk.warnGlow.visible = false; tk.embers.forEach(e => { e.visible = false; }); });
    comet.active = false; cometGroup.visible = false;
    auroraTarget = 0;
    auroraCur = 0;
    skyMat.uniforms.uAurora.value = 0;
    ribbons.forEach(r => { r.mat.uniforms.uOpacity.value = 0; });
    setAttentionBeams(null, []);
  }

  function update(dt, time, cameraY = 20) {
    timeRef = time;
    skyMat.uniforms.uTime.value = time;
    auroraCur += (auroraTarget - auroraCur) * Math.min(1, dt * 1.6);
    skyMat.uniforms.uAurora.value = Math.max(auroraCur, themeAur);
    ringHot += (ringHotTarget - ringHot) * Math.min(1, dt * 3);
    cloudSeaMat.uniforms.uTime.value = time;
    // 云海按相机高度平滑淡入；完全淡入后写深度，挡住云下所有透明物（招牌、光晕、光尘）
    const seaFade = smoothstep(19.5, 25.0, cameraY);
    cloudSeaMat.uniforms.uFade.value = seaFade;
    cloudSea.visible = seaFade > 0.001;
    cloudSea.material.depthWrite = seaFade > 0.98;
    // 相机升到 24 以上时地面招牌平滑淡出
    const groundVis = 1 - smoothstep(24.0, 28.0, cameraY);
    boilerSign.visible = groundVis > 0.001;
    boilerSign.material.opacity = groundVis;
    pebbleMat.emissiveIntensity = 0.07 + 0.03 * Math.sin(time * 1.7);
    beams.forEach(b => {
      b.cur += (b.target - b.cur) * Math.min(1, dt * 5);
      b.mesh.visible = b.cur > 0.01;
      const u = b.mat.uniforms;
      u.uOpacity.value = b.cur * (0.85 + 0.15 * Math.sin(time * 3.2));
      u.uWidth.value = b.width;
      u.uTime.value = time;
    });
    ribbons.forEach((r, i) => {
      r.mat.uniforms.uTime.value = time;
      r.mat.uniforms.uOpacity.value = auroraCur * r.factor;
    });

    // 云团漂移
    cloudGroups.forEach(cg => {
      cg.g.position.x = cg.baseX + Math.sin(time * 0.05 * cg.sp * 6 + cg.ph) * 5.0;
      cg.g.position.y = cg.baseY + Math.sin(time * 0.35 + cg.ph) * 0.3;
    });

    // 路灯
    lampOrbs.forEach(l => { l.glow.material.opacity = 0.34 + 0.08 * Math.sin(time * 3.1 + l.phase); });

    // 字堡：吃掉缩水、光晕呼吸、火苗跳动
    tokens.forEach(tk => {
      const target = tk.eaten ? 1 : 0;
      tk.deflate += (target - tk.deflate) * Math.min(1, dt * 4.5);
      const d = tk.deflate;
      tk.group.scale.set(1 - 0.16 * d, 1 - 0.42 * d, 1 - 0.16 * d);
      tk.group.position.y = -0.18 * d;
      tk.group.rotation.z = Math.sin(tk.phase) * 0.025 * d;
      tk.sign.material.opacity = (1 - 0.5 * d) * groundVis;
      tk.sign.visible = tk.badge.visible = groundVis > 0.001;
      tk.badge.material.opacity = groundVis;
      const base = tk.halo.userData.baseOpacity || 0;
      if (!tk.eaten && base > 0) {
        tk.halo.material.opacity = base * (0.86 + 0.14 * Math.sin(time * 2.6 + tk.phase));
      }
      tk.pips.forEach((pip, i) => {
        if (!pip.visible) return;
        pip.position.y = 10.4 + Math.sin(time * 3.2 + tk.phase + i * 0.9) * 0.12;
      });
      tk.orbGlow.material.opacity = (tk.eaten ? 0.05 : [0.08, 0.15, 0.28, 0.46][tk.activePips]) * (0.85 + 0.15 * Math.sin(time * 3.6 + tk.phase));
      tk.orbMat.emissiveIntensity = (tk.eaten ? 0.12 : 0.35 + tk.activePips * 0.32) * (0.85 + 0.15 * Math.sin(time * 3.0 + tk.phase));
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

    // 锅炉房动画
    boilerSurge = Math.max(0, boilerSurge - dt * 0.85);
    const surge = boilerSurge;
    boilerFlames.forEach(f => {
      const s = (0.84 + 0.16 * Math.sin(time * 11 + f.phase) + 0.08 * Math.sin(time * 21 + f.phase * 2)) * (0.9 + surge * 0.85);
      f.mesh.scale.set(1 + surge * 0.25, s * (1 + surge * 0.6), 1 + surge * 0.25);
    });
    soupMat.color.setRGB(1.0, 0.52 + 0.16 * Math.sin(time * 5 + surge * 3), 0.18 + 0.1 * surge);
    bubbles.forEach((b, i) => {
      const prog = ((time * b.userData.sp * (1 + surge * 1.6) + b.userData.ph) % 1 + 1) % 1;
      b.position.set(b.userData.x, 3.76 + prog * (0.3 + surge * 0.7), b.userData.z);
      b.scale.setScalar(Math.sin(Math.PI * prog) * (0.7 + surge * 0.9));
      b.material.opacity = Math.sin(Math.PI * prog) * 0.85;
    });
    boilerGlow.material.opacity = 0.32 + 0.12 * Math.sin(time * 7.5) + surge * 0.28;
    boilerLight.intensity = (62 + 80 * surge) * (0.88 + 0.12 * Math.sin(time * 9.0));
    boilerSign.position.y = 6.75 + Math.sin(time * 1.2) * 0.06;
    steamSprites.forEach((s, i) => {
      const prog = ((time * 0.35 + s.phase) % 1 + 1) % 1;
      s.g.position.y = 6.35 + prog * 2.2;
      s.g.position.x = 1.05 + Math.sin(time * 0.9 + i * 2) * 0.25 * prog;
      const sc = 1.0 + prog * 1.7;
      s.g.scale.set(sc, sc, 1);
      s.g.material.opacity = Math.sin(Math.PI * prog) * (0.24 + surge * 0.16);
    });

    // 星环火苗与晃动
    ringObjs.forEach((r, idx) => {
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
      r.flames.forEach(fl => {
        if (!fl.group.visible) return;
        const jit = 1 + ringHot * 0.32 * Math.sin(time * 29 + fl.phase * 3.1);
        const s = fS * (0.86 + 0.16 * Math.sin(time * 8.6 + fl.phase) + 0.07 * Math.sin(time * 17.3 + fl.phase * 1.7)) * (1 + r.flash * 0.65) * jit;
        fl.group.scale.set(s, s * fH, s);
      });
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

    updateTeaching(dt, time, cameraY);
    updaters.forEach(fn => fn(dt, time));
  }

  return {
    tokens, pads, ringObjs, ringsGroup, boiler, sparkGroup, sparkState, skyMat, cloudSea,
    setLayer, eatToken, restoreTokens, tokenAnchor, dropSpark, collectSpark, resetSpark,
    setBoilerSurge, wobbleRing, flashRing, setRingsVisible, setAurora, reset, update,
    setAttentionBeams, applyLabels,
    applyChapterTheme, setRingProbs, setCausalMaskActive, setPosNumbersScrambled, playAutoregressivePulse,
    getChapterTheme: () => themeId,
    getAurora: () => auroraCur,
  };
}
