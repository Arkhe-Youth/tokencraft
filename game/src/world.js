// 高地世界：天空/极光、地形、远山、云海、字堡、锅炉房、星火落点、云海星环、粒子母体
import * as THREE from '../vendor/three/three.module.js';
import { TOKENS, RINGS, PICKUP_POINTS, RING_Z, pipsFor } from './data.js';
import {
  makeTextSprite, makeGlowSprite, makeBadgeSprite, makeFlameSprite, makeStarGeometry, glowTexture, retextSprite, makeContactShadow,
  toonMaterial, makeStuccoTex, makeShingleTex, makeWoodTex, makeCopperTex, makeMeadowTex, makeBalloonTex, addInkOutline, makeGableGeometry, makeHangingLantern,
} from './helpers.js';
import { createPastoralFlight } from './fx.js';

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
const TOKEN_BADGE_SIZE = 1.15;
const LAKE_X = -56, LAKE_Z = -37, LAKE_W = 23, LAKE_D = 15;

function terrainH(x, z) {
  const r = Math.hypot(x, z);
  const hills = 2.3 * Math.sin(x * 0.081 + 1.3) * Math.cos(z * 0.062)
    + 0.7 * Math.sin(x * 0.14 + z * 0.15);
  const height = smoothstep(42, 74, r) * (1.15 + hills) * (1 - smoothstep(92, 133, r) * 0.74);
  const lake = Math.hypot((x - LAKE_X) / LAKE_W, (z - LAKE_Z) / LAKE_D);
  const shore = smoothstep(0.73, 1.26, lake);
  return height * shore - 1.4 * (1 - shore);
}

export function createWorld(scene, renderer) {
  const rand = lcg(20261224);
  const instancePose = new THREE.Object3D();
  const instanceColor = new THREE.Color();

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

  // ============ 天空 ============
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false,
    uniforms: {
      uTime: { value: 0 }, uAurora: { value: 0 },
      uHorizon: { value: new THREE.Vector3(0.97, 0.55, 0.36) }, uDusk: { value: new THREE.Vector3(0.44, 0.25, 0.46) },
      uMid: { value: new THREE.Vector3(0.14, 0.11, 0.30) }, uTop: { value: new THREE.Vector3(0.026, 0.038, 0.12) },
      uHaze: { value: new THREE.Vector3(1.0, 0.6, 0.34) }, uBelt: { value: new THREE.Vector3(0.52, 0.2, 0.34) },
      uSun: { value: 1 }, uRays: { value: 0 }, uNight: { value: 0 }, uStormFlash: { value: 0 },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vDir = wp.xyz - cameraPosition;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: `
      uniform float uTime; uniform float uAurora; uniform float uSun; uniform float uRays; uniform float uNight; uniform float uStormFlash;
      uniform vec3 uHorizon; uniform vec3 uDusk; uniform vec3 uMid; uniform vec3 uTop; uniform vec3 uHaze; uniform vec3 uBelt;
      varying vec3 vDir;
      // 极光帘幕：下缘清晰、向上柔和散开
      float curtain(float e, float c, float lo, float hi) {
        return e < c ? exp(-pow((c - e) / lo, 2.0)) : exp(-(e - c) / hi);
      }
      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, -0.2, 1.0);
        float band = h + max(0.0, h + 0.07) * 1.65 * uNight;
        vec3 col = mix(uHorizon, uDusk, smoothstep(-0.10, 0.16, band));
        col = mix(col, uMid, smoothstep(0.08, 0.42, band));
        col = mix(col, uTop, smoothstep(0.30, 0.86, band));
        vec3 sunDir = normalize(vec3(-0.38, 0.08, -0.92));
        float sd = max(dot(d, sunDir), 0.0);
        col = mix(col, vec3(1.0, 0.90, 0.69), pow(sd, 14.0) * 0.24 * uSun);
        col = mix(col, vec3(1.0, 0.97, 0.85), pow(sd, 340.0) * 0.86 * uSun);
        float rayAngle = atan(d.y - sunDir.y, d.x - sunDir.x + 0.001);
        float rays = pow(0.5 + 0.5 * sin(rayAngle * 17.0 + sin(rayAngle * 6.0) * 0.8), 9.0);
        col = mix(col, vec3(1.0, 0.88, 0.57), rays * pow(sd, 10.0) * 0.37 * uRays);
        // 暮色暖霞：贴地平线的一条琥珀色光带，太阳一侧更浓
        float haze = exp(-pow((h - 0.035) * 11.0, 2.0));
        col = mix(col, uHaze, haze * (0.08 + 0.17 * pow(sd, 3.0)));
        float belt = exp(-pow((h - 0.13) * 9.0, 2.0));
        col = mix(col, uBelt, belt * 0.08);
        if (uAurora > 0.001) {
          float el = d.y;
          float w = sin(d.x * 4.5 + d.z * 1.8 + uTime * 0.42) * 0.05 + sin(d.x * 8.5 - d.z * 2.6 - uTime * 0.27) * 0.022;
          // 帘幕形状：下缘清晰、向上柔和散开
          float fold = sin(d.x * 22.0 + d.z * 6.0 + uTime * 0.8 + sin(d.x * 5.0 + uTime * 0.25) * 2.4);
          float silk = 0.72 + 0.28 * sin(d.x * 61.0 - d.z * 13.0 - uTime * 1.3 + fold * 1.5);
          float rays = 0.6 + 0.4 * fold;
          float b1 = curtain(el, 0.078 + w * 0.62, 0.011, 0.046);
          float b2 = curtain(el, 0.141 + w * 0.88, 0.012, 0.049);
          float b3 = curtain(el, 0.222 + w * 1.12, 0.017, 0.081);
          float gold = 0.6 + 0.4 * sin(d.x * 17.0 + d.z * 4.0 - uTime * 0.6);
          col = mix(col, vec3(0.15, 0.99, 0.64), b1 * rays * silk * 0.88 * uAurora);
          col = mix(col, vec3(1.0, 0.80, 0.37), b2 * gold * silk * 0.78 * uAurora);
          col = mix(col, vec3(0.74, 0.50, 1.0), b3 * (0.55 + 0.45 * sin(d.x * 26.0 - d.z * 7.0 - uTime * 0.7 + 1.7)) * 0.78 * uAurora);
          // 整体青绿底辉：贴地平线也能看到，俯视飞行时同样可读
          float glow = smoothstep(0.02, 0.24, el) * (1.0 - smoothstep(0.42, 0.85, el));
          col += vec3(0.1, 0.46, 0.4) * glow * 0.32 * uAurora * (0.65 + 0.35 * sin(d.x * 12.0 + uTime * 0.45));
        }
        float flash = pow(max(0.0, dot(d, normalize(vec3(-0.37, 0.48, -0.72)))), 5.0);
        col += vec3(0.52, 0.66, 1.0) * uStormFlash * (0.22 + 0.68 * flash);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(430, 48, 32), skyMat);
  sky.frustumCulled = false;
  sky.renderOrder = -10;
  scene.add(sky);

  // 星空（像素大小恒定，避免闪烁）
  const starPos = new Float32Array(620 * 3);
  const starTwinkle = new Float32Array(620);
  for (let i = 0; i < 620; i++) {
    const az = rand() * Math.PI * 2;
    const el = Math.asin(0.06 + rand() * 0.93);
    const R = 330 + rand() * 40;
    starTwinkle[i] = rand() * 8 + (i % 4 === 0 ? 8 : 0);
    starPos[i * 3] = Math.cos(el) * Math.cos(az) * R;
    starPos[i * 3 + 1] = Math.sin(el) * R;
    starPos[i * 3 + 2] = Math.cos(el) * Math.sin(az) * R;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  starGeo.setAttribute('twinkle', new THREE.BufferAttribute(starTwinkle, 1));
  const stars = new THREE.Points(starGeo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uOpacity: { value: 0 } },
    vertexShader: `
      uniform float uTime; attribute float twinkle; varying float shine;
      void main() {
        shine = (0.57 + 0.43 * sin(uTime * 1.45 + twinkle)) * (twinkle > 8.0 ? 1.0 : 0.65);
        gl_PointSize = 1.8 + shine * 3.4;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform float uOpacity; varying float shine;
      void main() {
        float d = 2.0 * length(gl_PointCoord - 0.5);
        float light = max(0.0, 1.0 - d);
        gl_FragColor = vec4(0.91, 0.94, 1.0, light * light * shine * uOpacity);
      }`,
  }));
  stars.frustumCulled = false;
  stars.renderOrder = -9;
  scene.add(stars);

  // 暮色太阳/月亮
  const moon = new THREE.Mesh(new THREE.CircleGeometry(14, 40), new THREE.MeshBasicMaterial({
    color: 0xffe6b0, transparent: true, opacity: 0, depthWrite: false, fog: false,
  }));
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
  const hemi = new THREE.HemisphereLight(0xc9e5ff, 0xc2c084, 1.65);
  scene.add(hemi);
  const sunLight = new THREE.DirectionalLight(0xffedca, 2.55);
  sunLight.position.set(-46, 62, 38);
  scene.add(sunLight);
  const rimLight = new THREE.DirectionalLight(0xc6bef3, 0.85);
  rimLight.position.set(42, 34, -58);
  scene.add(rimLight);

  // ============ 地形 ============
  const T_SIZE = 260, T_SEG = 82;
  const tGeo = new THREE.PlaneGeometry(T_SIZE, T_SIZE, T_SEG, T_SEG);
  tGeo.rotateX(-Math.PI / 2);
  const tp = tGeo.attributes.position, uv = tGeo.attributes.uv;
  const tmpC = new THREE.Color();
  // Keep the courtyard detailed and stretch only the outer slopes.
  function meadowUV(v) {
    const d = Math.abs(v);
    return 0.5 + Math.sign(v) * (d <= 53 ? d / 120 : 53 / 120 + (d - 53) / 1350);
  }
  for (let i = 0; i < tp.count; i++) {
    const x = tp.getX(i), z = tp.getZ(i);
    tp.setY(i, terrainH(x, z));
    uv.setXY(i, meadowUV(x), meadowUV(-z));
  }
  tGeo.computeVertexNormals();
  const meadowTime = { value: 0 };
  const meadowMat = toonMaterial({ map: makeMeadowTex() });
  meadowMat.onBeforeCompile = shader => {
    shader.uniforms.uMeadowTime = meadowTime;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vMeadow;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMeadow = position.xz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uMeadowTime; varying vec2 vMeadow;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        float drift = sin(vMeadow.x * 0.12 + vMeadow.y * 0.18 + uMeadowTime * 0.19)
                    + 0.55 * sin(vMeadow.x * 0.24 - vMeadow.y * 0.11 + uMeadowTime * 0.13);
        diffuseColor.rgb *= mix(vec3(0.72, 0.80, 0.88), vec3(1.04, 1.01, 0.96), smoothstep(-0.7, 0.7, drift));
      `);
  };
  scene.add(new THREE.Mesh(tGeo, meadowMat));

  const farGround = new THREE.Mesh(new THREE.CircleGeometry(700, 48), new THREE.MeshBasicMaterial({ color: 0x7eaa93 }));
  farGround.rotation.x = -Math.PI / 2;
  farGround.position.y = -2.6;
  scene.add(farGround);

  const lakeGeo = new THREE.CircleGeometry(1, 64);
  lakeGeo.rotateX(-Math.PI / 2);
  const lakeTime = { value: 0 };
  const lakeMat = new THREE.MeshBasicMaterial({ color: 0x83cadd });
  lakeMat.onBeforeCompile = shader => {
    shader.uniforms.uLakeTime = lakeTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vLake;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLake = position.xz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uLakeTime; varying vec2 vLake;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float ripples = sin(79.0 * vLake.y + 1.6 * sin(8.3 * vLake.x) + uLakeTime * 1.7);
        float brush = sin(vLake.x * 18.0 + vLake.y * 19.0) + sin(vLake.x * 32.0 - vLake.y * 13.0);
        float shine = smoothstep(0.74, 0.98, ripples) * smoothstep(-0.5, 1.4, brush);
        float sweep = exp(-13.0 * pow(vLake.x + 0.23 - vLake.y * 0.22, 2.0));
        diffuseColor.rgb *= mix(vec3(0.66, 0.88, 1.13), vec3(1.06, 1.12, 1.10), smoothstep(0.0, 1.0, length(vLake)));
        diffuseColor.rgb += vec3(0.62, 0.77, 0.68) * shine * (0.20 + 0.39 * sweep);
      `);
  };
  const lake = new THREE.Mesh(lakeGeo, lakeMat);
  lake.name = 'distant-blue-lake';
  lake.position.set(LAKE_X, -0.24, LAKE_Z);
  lake.scale.set(LAKE_W, 1, LAKE_D);
  scene.add(lake);

  // A narrow inlay leaves the painted sandstone slabs readable.
  const plazaRing = new THREE.Mesh(new THREE.RingGeometry(8.25, 8.52, 48), toonMaterial({ color: 0xd9c2a4 }));
  plazaRing.rotation.x = -Math.PI / 2; plazaRing.position.y = 0.04; scene.add(plazaRing);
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

  // Painterly foothills and jagged snow lines, in three atmospheric bands.
  const ridgeMats = [];
  const ridgeLayers = [[78, 13, 0x628e87], [128, 24, 0x799bb6], [188, 41, 0x9eb7cf]];
  ridgeLayers.forEach(([radius, height, color], layer) => {
    const pos = [], colors = [], indices = [];
    const face = new THREE.Color(), ice = new THREE.Color(0xf5f3eb);
    const segments = 128;
    for (let i = 0; i <= segments; i++) {
      const a = i / segments * Math.PI * 2;
      const peaks = 0.36 + 0.39 * Math.abs(Math.sin(a * (6 + layer) + layer * 1.3))
        + 0.19 * Math.sin(a * 17 + layer) + 0.08 * Math.sin(a * 27 + 0.8);
      const top = height * peaks + layer * 5;
      const frost = layer ? Math.max(2, top - height * (0.12 + 0.12 * Math.abs(Math.cos(a * 19)))) : top * 0.9;
      const x = Math.cos(a) * radius, z = Math.sin(a) * radius;
      pos.push(x, -6, z, x * 1.004, frost, z * 1.004, x * 1.012, top, z * 1.012);
      for (const level of [0, 1, 2]) {
        face.set(color).multiplyScalar(0.86 + 0.21 * peaks);
        if (layer && level === 2) face.lerp(ice, 0.9);
        if (!layer && level === 2) face.multiplyScalar(1.18);
        colors.push(face.r, face.g, face.b);
      }
      if (i < segments) {
        const v = i * 3;
        indices.push(v, v + 3, v + 1, v + 1, v + 3, v + 4, v + 1, v + 4, v + 2, v + 2, v + 4, v + 5);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.setIndex(indices);
    const mat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, toneMapped: false });
    ridgeMats.push(mat);
    scene.add(new THREE.Mesh(geo, mat));
  });

  const seaUniforms = {
    uTime: { value: 0 }, uFade: { value: 0 },
    uCream: { value: new THREE.Vector3(1.0, 0.96, 0.84) },
    uLilac: { value: new THREE.Vector3(0.66, 0.71, 0.87) },
    uRim: { value: new THREE.Vector3(1.0, 0.90, 0.69) },
  };
  const cloudSeaMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: seaUniforms,
    vertexShader: `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform float uTime; uniform float uFade; varying vec2 vUv;
      uniform vec3 uCream; uniform vec3 uLilac; uniform vec3 uRim;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      void main() {
        vec2 p = vUv * 33.0;
        float n = noise(p + vec2(uTime * 0.015, uTime * 0.006)) * 0.74
                + noise(p * 2.6 - vec2(uTime * 0.029, 0.01)) * 0.26;
        vec3 col = mix(uLilac, uCream, smoothstep(0.18, 0.68, n));
        col = mix(col, uRim, smoothstep(0.70, 0.88, n) * 0.42);
        gl_FragColor = vec4(col, uFade);
      }`,
  });
  const cloudSea = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), cloudSeaMat);
  cloudSea.rotation.x = -Math.PI / 2;
  cloudSea.position.y = 21;
  cloudSea.renderOrder = -2;
  cloudSea.visible = false;
  scene.add(cloudSea);

  // One draw per altitude band. Overlapping lobes share four painted light levels.
  const puffGeo = new THREE.SphereGeometry(1, 16, 10);
  const cloudMat = new THREE.ShaderMaterial({
    uniforms: seaUniforms,
    vertexShader: `
      uniform float uTime; varying vec3 vNormal; varying vec3 vPuff;
      void main() {
        vNormal = normal;
        vPuff = position;
        vec4 world = instanceMatrix * vec4(position, 1.0);
        world.x += sin(uTime * 0.10 + instanceMatrix[3].z * 0.016) * 3.2;
        gl_Position = projectionMatrix * modelViewMatrix * world;
      }`,
    fragmentShader: `
      uniform vec3 uCream; uniform vec3 uLilac; uniform vec3 uRim;
      varying vec3 vNormal; varying vec3 vPuff;
      void main() {
        vec3 n = normalize(vNormal);
        float brush = sin(vPuff.x * 17.0 + vPuff.y * 13.0) * 0.024 + sin(vPuff.y * 24.0) * 0.014;
        float sun = dot(n, normalize(vec3(-0.40, 0.89, 0.22))) + brush;
        float tone = 0.04 + 0.33 * smoothstep(-0.31, -0.23, sun)
                    + 0.33 * smoothstep(0.03, 0.11, sun) + 0.30 * smoothstep(0.43, 0.55, sun);
        vec3 col = mix(uLilac, uCream, tone);
        gl_FragColor = vec4(mix(col, uRim, smoothstep(0.68, 0.96, sun) * 0.39) + brush * 0.24, 1.0);
      }`,
  });
  function cloudBank(clusters) {
    const spots = [];
    clusters.forEach(([cx, cy, cz, scale, tower = 0]) => {
      for (const [x, y, z, r] of [[0,0,0,1.12], [-5,0.3,-0.4,0.92], [5,0.15,0.3,0.89],
        [-8.5,-0.6,0,0.56], [8.7,-0.5,-0.2,0.69], [-3,2.1,-1,0.86], [1.6,3.2,-0.5,1.01], [5,1.2,1,0.67]]) {
        const s = scale * r;
        spots.push([cx + x * scale, cy + y * scale, cz + z * scale, 5.3 * s, 3.05 * s, 3.7 * s]);
      }
      for (let i = 0; i < tower; i++) {
        const step = i / tower;
        const size = scale * (1.08 - step * 0.55);
        const x = -1.9 + step * 4;
        const y = cy + (4 + i * 1.75) * scale;
        spots.push([cx + (x + Math.sin(i * 2.4) * 1.7) * scale, y, cz - step * scale, 5.9 * size, 4.1 * size, 4.0 * size]);
        if (i % 2) spots.push([cx + (x - 3.6) * scale, y - 1.25 * size, cz + 1.65 * size, 3.4 * size, 2.7 * size, 3.1 * size]);
      }
    });
    const clouds = instances(puffGeo, cloudMat, spots);
    clouds.frustumCulled = false;
    scene.add(clouds);
    return clouds;
  }
  cloudBank([[-72, 17, -52, 1.33, 5], [-110, 21, 21, 1.7, 7], [-62, 23, -105, 1.5], [-123, 23, -74, 1.7, 6],
    [-119, 18, -21, 1.63, 7], [-25, 22, -126, 1.45], [30, 25, -132, 1.9, 7], [85, 28, -82, 1.8, 7],
    [112, 27, 5, 1.75, 5], [44, 25, 92, 1.8], [-70, 26, 95, 1.65], [0, 37, -182, 2.4, 7]]).name = 'cream-cumulus';
  const seaPuffs = cloudBank([[-33, 21, -6, 1.2], [34, 20, -10, 1.35], [-36, 21, -40, 1.35], [37, 21, -42, 1.32],
    [-46, 22, -62, 1.7], [44, 20, -70, 1.6], [1, 20, -93, 1.65], [-62, 21, 23, 1.45],
    [56, 20, 36, 1.4], [-11, 20, 42, 1.45], [-7, 20, -63, 1.18]]);
  seaPuffs.visible = false;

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
  const matWindow = toonMaterial({ color: 0xffd48f, emissive: 0xeea143, emissiveIntensity: 0.45 });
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
  const tokens = new Map();
  TOKENS.forEach((def, idx) => {
    const g = new THREE.Group();
    g.name = 'word-castle-' + def.id;
    g.position.set(def.pos[0], 0, def.pos[1]);
    const bodyColor = new THREE.Color(def.color).lerp(new THREE.Color(0xfff1cb), 0.48);
    const bodyMat = toonMaterial({ map: makeStuccoTex(bodyColor, bodyColor.clone().multiplyScalar(0.72)), emissive: def.color, emissiveIntensity: 0.07 });
    const roofMat = toonMaterial({ map: makeShingleTex(def.roof, new THREE.Color(def.roof).multiplyScalar(0.57)) });
    const accentMat = toonMaterial({ color: def.accent, emissive: def.accent, emissiveIntensity: 0.42 });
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
    // Smaller square bay and angled overhanging roof.
    const sideX = idx % 2 === 0 ? 1.43 : -1.43;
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
    // Chimney shares the courtyard stone. Flag waves from a fixed pole edge.
    const chimneyX = sideX * -0.47;
    g.add(box(0.33, 1.06, 0.36, matTokenRock, chimneyX, 5.37, -0.63));
    g.add(box(0.46, 0.16, 0.47, matTokenWood, chimneyX, 5.94, -0.63));
    const chimneySmoke = makeGlowSprite(0xffedd9, 1.1, 0);
    chimneySmoke.material.blending = THREE.NormalBlending;
    g.add(chimneySmoke);
    const flagX = sideX * 0.82;
    g.add(cyl(0.039, 0.05, 0.95, 6, matSignBrass, flagX, 4.78, 0.63));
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
    pennant.position.set(flagX, 5.21, 0.63);
    if (sideX < 0) pennant.rotation.y = Math.PI;
    g.add(pennant);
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
      bg: '#fff9ec', border: '#67422c', borderWidth: 11, titleColor: '#3a2618', subtitleColor: '#633d27', brass: '#b98634',
      titleSize: 126, subtitleSize: 40, radius: 38, pad: 20, scale: 2.72, nails: true, doubleBorder: true,
    });
    sign.position.set(0, 7.95, 0.2);
    g.add(sign);
    // 门牌号
    const badge = makeBadgeSprite(String(def.num), { scale: TOKEN_BADGE_SIZE });
    // 高机位会压缩垂直距离，给门牌和香味留出独立的高度。
    badge.position.set(0.92, 10.58, 0.22);
    badge.renderOrder = 1;
    g.add(badge);
    // 香味光晕
    const halo = makeGlowSprite(def.accent, 8.0, 0);
    halo.position.set(0, 7.4, -0.3);
    g.add(halo);
    const clueGlow = new THREE.Mesh(clueGlowGeo, new THREE.MeshBasicMaterial({
      map: glowTexture(), color: def.accent, transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    clueGlow.position.y = 0.045;
    clueGlow.visible = false;
    g.add(clueGlow);
    // 香味火苗 3 枚
    const pips = [];
    for (let k = 0; k < 3; k++) {
      const pip = makeFlameSprite(0xffd27a, 0.62);
      pip.position.set(-0.68 + k * 0.68, 11.76, 0.3);
      pip.visible = false;
      g.add(pip);
      pips.push(pip);
    }
    const shadow = makeContactShadow(4.3, 0.5);
    shadow.position.y = 0.035;
    g.add(shadow);
    scene.add(g);
    tokens.set(def.id, {
      def, group: g, bodyMat, roofMat, accentMat, orbMat, orbGlow, sign, badge, halo, clueGlow, pips,
      chimneySmoke, chimneyX, eaten: false, deflate: 0, activePips: 0, basePips: 0, clueLevel: 0, clueTarget: 0,
      phase: idx * 1.37, groundFade: 1,
    });
  });

  // ============ 锅炉房 ============
  const boiler = new THREE.Group();
  boiler.position.set(0, 0, 0);
  const matBStone = matTokenRock;
  const matBCopper = toonMaterial({ map: makeCopperTex(0xb67951), emissive: 0x2a1208, emissiveIntensity: 0.28 });
  const matBIron = std(0x332d3b, { roughness: 0.45, metalness: 0.5 });
  const matBBrass = matSignBrass;
  boiler.add(cyl(3.2, 3.6, 0.5, 18, matBStone, 0, 0.25, 0));
  boiler.add(cyl(2.45, 2.8, 0.42, 16, std(0x5d4f4c, { roughness: 0.95 }), 0, 0.7, 0));
  // 大锅炉
  const cauldron = sphere(1.68, matBCopper, 0, 2.05, 0, 26, 18);
  cauldron.scale.set(1, 0.94, 1);
  boiler.add(cauldron);
  addInkOutline(cauldron, 1.018);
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
  scene.add(ringsGroup);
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
  const pebbleCols = [0xa08064, 0xbd9a75, 0x967a59, 0xc8ac83];
  pebbleSpots.forEach(([x, z, r], i) => {
    const sc = 0.7 + r * 0.55;
    pe.set(0, r * 6.28, 0); pq.setFromEuler(pe);
    pv.set(x, 0.03, z); ps.set(sc, 1, sc * (0.75 + r * 0.3));
    pm.compose(pv, pq, ps);
    pebbles.setMatrixAt(i, pm);
    pebbles.setColorAt(i, tmpC.set(pebbleCols[i % pebbleCols.length]));
  });
  scene.add(pebbles);
  const gravelMat = toonMaterial({ map: makeStuccoTex(0xcba56d, 0xa17d52) });
  TOKENS.forEach(def => {
    const [tx, tz] = def.pos;
    const len = Math.hypot(tx, tz);
    const geo = new THREE.PlaneGeometry(2.45, len - 13, 1, 12);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const along = p.getY(i);
      const curve = 0.22 * Math.sin(along * 0.55);
      const edge = 0.87 + 0.13 * Math.sin(along * 1.3 + p.getX(i));
      p.setX(i, p.getX(i) * edge + curve);
    }
    const path = new THREE.Mesh(geo, gravelMat);
    path.rotation.x = -Math.PI / 2;
    path.rotation.z = Math.atan2(-tx, -tz);
    const mid = (9.6 + len - 3.7) / 2;
    path.position.set(tx / len * mid, 0.022, tz / len * mid);
    scene.add(path);
  });

  const guide = new THREE.Group();
  guide.name = 'ground-guide';
  guide.visible = false;
  scene.add(guide);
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
  const beamTint = new THREE.Color(0xfff0b8);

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
        b.mat.uniforms.uTint.value.set(tk.def.accent).lerp(beamTint, 0.4);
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

  // Grass and flowers share a GPU wind clock, with each patch moving out of phase.
  const avoid = [[0, 0, 10.1], ...TOKENS.map(t => [t.pos[0], t.pos[1], 3.8]), ...PICKUP_POINTS.map(p => [p[0], p[1], 2.55])];
  const paths = TOKENS.map(({ pos: [x, z] }) => {
    const len = Math.hypot(x, z);
    return [x / len, z / len, len];
  });
  const farFrom = (x, z) => avoid.every(([ax, az, d]) => Math.hypot(x - ax, z - az) > d)
    && paths.every(([ux, uz, len]) => {
      const along = ux * x + uz * z;
      return along < 9.5 || along > len - 3 || Math.abs(uz * x - ux * z) > 1.65;
    });
  const grassPos = [];
  for (let i = 0; i < 6; i++) {
    const dir = i * 2.4, w = 0.080 + rand() * 0.055, h = 0.48 + rand() * 0.42;
    const x = Math.cos(dir), z = Math.sin(dir);
    const mx = x * 0.24, mz = z * 0.24;
    const a = [mx - z * w, 0, mz + x * w], b = [mx + z * w, 0, mz - x * w];
    const c = [mx + x * 0.21, h * 0.65, mz + z * 0.21], d = [mx + x * 0.43, h, mz + z * 0.43];
    grassPos.push(...a, ...b, ...c, ...b, ...d, ...c, ...a, ...c, ...d);
  }
  const grassGeo = new THREE.BufferGeometry();
  grassGeo.setAttribute('position', new THREE.Float32BufferAttribute(grassPos, 3));
  grassGeo.computeVertexNormals();
  function windMaterial() {
    const mat = toonMaterial({ side: THREE.DoubleSide });
    mat.onBeforeCompile = shader => {
      shader.uniforms.uMeadowTime = meadowTime;
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform float uMeadowTime;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vec2 root = instanceMatrix[3].xz;
          float wind = sin(root.x * 0.19 + root.y * 0.28 + uMeadowTime * 2.4);
          float breeze = sin(root.y * 0.45 - uMeadowTime * 1.3);
          transformed.xz += vec2(wind * 0.21 + breeze * 0.08, wind * 0.13) * position.y * position.y;
        `);
    };
    return mat;
  }
  const grass = [], petals = [], stones = [];
  const leafColors = [0x52954b, 0x73ad4e, 0x397a4d, 0x9bb958, 0x62a362, 0x548c4b];
  const petalColors = [0xfff3d7, 0xffd568, 0xf19b9c, 0xfff9e4];
  while (grass.length < 768) {
    const a = rand() * Math.PI * 2, r = 10 + rand() * 43;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (!farFrom(x, z)) continue;
    const y = terrainH(x, z), size = 0.5 + rand() * 0.8, yaw = rand() * Math.PI * 2;
    const i = grass.length;
    grass.push([x, y, z, size, size, size, yaw, leafColors[i % leafColors.length]]);
    if (i % 4 === 0) petals.push([x, y, z, size, size, size, yaw, petalColors[i / 4 % petalColors.length]]);
    if (i % 47 === 0) stones.push([x, y + 0.16, z, size * 0.68, size * 0.33, size * 0.52, yaw, 0xd3c5af]);
  }
  const tuftCloud = instances(grassGeo, windMaterial(), grass);
  tuftCloud.name = 'alpine-grass';
  scene.add(tuftCloud);
  const bloomGeo = new THREE.SphereGeometry(0.13, 7, 5).scale(1, 0.54, 1).translate(0.12, 0.48, 0.08);
  scene.add(instances(bloomGeo, windMaterial(), petals));
  scene.add(instances(blossomGeo, matTokenRock, stones));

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
  const foliageMat = toonMaterial({ map: makeStuccoTex(0xf2faf0, 0xa7bf9d) });
  scene.add(instances(new THREE.CylinderGeometry(0.57, 1, 1, 6), matTokenWood, trunks),
    instances(new THREE.ConeGeometry(1, 1, 9), foliageMat, cypresses),
    instances(new THREE.DodecahedronGeometry(1, 1), foliageMat, oak));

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
    scene.add(mill);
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
    scene.add(base);
    return { string, flags, lamps, span, sag };
  });

  for (const [x, z, yaw] of [[-29, -34, 0.3], [26, -34, -0.24], [-30, 12, 0.61]]) {
    for (let row = 0; row < 2; row++) {
      for (let i = -3; i <= 3; i++) {
        const offset = i * 0.86 + row * 0.25;
        const px = x + Math.cos(yaw) * offset, pz = z - Math.sin(yaw) * offset;
        const y = terrainH(px, pz) + row * 0.34;
        stoneBatch.push([px, y + 0.19, pz, 0.80, 0.37, 0.53 - row * 0.08, yaw + (i % 2) * 0.1, i % 2 ? 0xc5c6a9 : 0xa8aa8e]);
        if (row && i % 3) mossBatch.push([px + 0.18, y + 0.38, pz, 0.46, 0.11, 0.38, yaw]);
      }
    }
  }

  const bridgeX = -28, bridgeZ = -8;
  const archY = x => 0.28 + Math.cos(x / 3 * Math.PI / 2) * 0.93;
  for (let i = -8; i <= 8; i++) {
    const x = 0.36 * i;
    timberBatch.push([bridgeX + x, archY(x), bridgeZ, 0.34, 0.14, 2.85, 0, i % 2 ? 0xd6b48d : 0xb99a77]);
  }
  const runnel = new THREE.Mesh(lakeGeo, lakeMat);
  runnel.name = 'arched-footbridge-runnel';
  runnel.position.set(bridgeX, 0.025, bridgeZ);
  runnel.scale.set(1.72, 1, 4.76);
  scene.add(runnel);
  for (const side of [-1, 1]) {
    const z = bridgeZ + side * 1.26;
    for (let i = -2; i <= 2; i++) timberBatch.push([bridgeX + i * 1.34, archY(i * 1.34) + 0.44, z, 0.11, 0.92, 0.11, 0]);
    const rail = new THREE.CatmullRomCurve3([-2.95, -1.6, 0, 1.6, 2.95].map(x => new THREE.Vector3(bridgeX + x, archY(x) + 0.89, z)));
    scene.add(new THREE.Mesh(new THREE.TubeGeometry(rail, 14, 0.085, 5, false), matTokenWood));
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
    scene.add(sign);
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
  scene.add(relayRails);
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
    scene.add(post);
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
  const wetSteel = std(0x55546b, { roughness: 0.19, metalness: 0.28, emissive: 0x3b2831, emissiveIntensity: 0.14 });
  cinemaRelay.add(instances(decorBox, telegraphWood, railSpots));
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
  scene.add(instances(decorBox, matTokenRock, stoneBatch), instances(decorBox, matTokenWood, timberBatch),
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
    scene.add(terraces);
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
  scene.add(balloon);

  const flowerPatches = [[-22, -6], [-27, -24], [12, -14], [29, -11], [9, 13]]
    .map(([x, z]) => [x, terrainH(x, z), z]);
  const extraPetals = [];
  for (const [x, y, z] of flowerPatches) {
    for (let i = 0; i < 28; i++) {
      const a = i * 2.399, r = 2.05 * Math.sqrt(i / 28), size = 0.72 + rand() * 0.68;
      extraPetals.push([x + Math.cos(a) * r, y, z + Math.sin(a) * r, size, size, size, a, petalColors[i % petalColors.length]]);
    }
  }
  scene.add(instances(bloomGeo, windMaterial(), extraPetals));
  const updatePastoralFlight = createPastoralFlight(scene, flowerPatches);

  function posePort(time) {
    windmills.forEach((sails, i) => { sails.rotation.z = i * 0.53 + time * (i ? 0.38 : 0.46); });
    const a = time * 0.055;
    balloon.position.set(-1 - 45 * Math.cos(a), 27 + Math.sin(a * 4.0) * 2.8, -43 + 23 * Math.sin(a));
    balloon.rotation.y = a * 1.2;
    balloon.rotation.z = Math.sin(time * 0.92) * 0.066;
  }

  function updatePastoral(time, inAir) {
    lakeTime.value = time;
    posePort(time);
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

  // ============ v2.0 教学道具 ============
  const clamp01 = v => Math.max(0, Math.min(1, v));
  // 天空着色器不做色彩空间转换，直接写 sRGB 分量
  function srgbVec(v, out) {
    const h = tmpC.set(v).getHex();
    return out.set((h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255);
  }

  const THEMES = {
    ch1: {
      sky: [0xfff0cc, 0xc5e8fa, 0x66b4ec, 0x246bc2, 0xffecd1, 0xd6eafb],
      fog: 0xc5dbe2, accent: 0xffc46a, ground: 0x9bb573, hemi: 0xc9e5ff, bounce: 0xc2c084,
      light: 0xffedca, rim: 0xc6bef3, clouds: [0xfff7e7, 0xa8a9cf, 0xffe7aa],
      hills: [0xffffff, 0xffffff, 0xffffff], sun: 1, rays: 0.12, aurora: 0, stars: 0,
    },
    ch2: {
      sky: [0xffe3a8, 0xfabf83, 0xe89a67, 0x335fa8, 0xffd497, 0xf5b38e],
      fog: 0xe4bca3, accent: 0x7fe0cf, ground: 0xb59663, hemi: 0xd3b9e7, bounce: 0xb8978d,
      light: 0xffcc83, rim: 0xc1b7ed, clouds: [0xffefd2, 0xc39ab5, 0xffd58b],
      hills: [0xdcc5bf, 0xf0d2d2, 0xffe2d7], sun: 1, rays: 1, aurora: 0, stars: 0,
    },
    ch3: {
      sky: [0xd9efe4, 0x9fcfc9, 0x598f9f, 0x345f82, 0xe9ebc7, 0xb1dddd],
      fog: 0xa5cccb, accent: 0x7cead9, ground: 0x83a898, hemi: 0xb6e5e3, bounce: 0xa1ad87,
      light: 0xffe6b1, rim: 0x80e0d9, clouds: [0xe8f4e3, 0x95afb9, 0xffe7b6],
      hills: [0xafcdc5, 0xc4ded4, 0xd0e7dc], sun: 0.35, rays: 0.08, aurora: 0, stars: 0,
    },
    ch4: {
      sky: [0x7898c7, 0x4c6ca5, 0x243d83, 0x111f55, 0xc7ab89, 0x5d70b4],
      fog: 0x6178a7, accent: 0xffd184, ground: 0x6a7998, hemi: 0xa1b7ee, bounce: 0x8b91b0,
      light: 0xe6d6c6, rim: 0x93acf8, clouds: [0xd6e0f7, 0x6e80b1, 0xf5cb98],
      hills: [0x8b9ac4, 0xa0acd6, 0xb8c6e8], sun: 0, rays: 0, aurora: 0, stars: 1,
    },
    ch5: {
      sky: [0xffe1ad, 0xe5ac71, 0xb17765, 0x595584, 0xffd78e, 0xe7ae78],
      fog: 0xd3af93, accent: 0xf5ab62, ground: 0xb49b74, hemi: 0xf2c7a6, bounce: 0xb58868,
      light: 0xffc885, rim: 0x88babc, clouds: [0xffecd4, 0xbb91a5, 0xffbf79],
      hills: [0xc1ada5, 0xe4c3ae, 0xf4dac4], sun: 0.72, rays: 0.48, aurora: 0, stars: 0,
    },
    ch6: {
      sky: [0x82b6b9, 0x5d8ca6, 0x425187, 0x17224f, 0xbadebd, 0x84a8c9],
      fog: 0x6b8da5, accent: 0xabefc4, ground: 0x698b90, hemi: 0x9fcee7, bounce: 0x8cb1a3,
      light: 0xe1e6d8, rim: 0xb2a5f4, clouds: [0xe0f3ef, 0x7689af, 0xf6d4a2],
      hills: [0x90b4bd, 0xabc6db, 0xc2ddd9], sun: 0, rays: 0, aurora: 0.84, stars: 0.85,
    },
    clinic: {
      sky: [0x8e7897, 0x5b557e, 0x302d66, 0x171738, 0xe6ad7e, 0x827292],
      fog: 0x686282, accent: 0xffad6b, ground: 0x76758b, hemi: 0xa8a5da, bounce: 0xa38687,
      light: 0xf4c2a0, rim: 0xa99cdc, clouds: [0xe3dae8, 0x6f6e96, 0xf7ba89],
      hills: [0x9191ad, 0xaca1bb, 0xc7b5ca], sun: 0, rays: 0, aurora: 0, stars: 0.58,
    },
    forge: {
      sky: [0xffedc2, 0xfbc499, 0xb28e9e, 0x536e9f, 0xffdfa4, 0xfac7a0],
      fog: 0xe7c6a9, accent: 0xffb76b, ground: 0xadac80, hemi: 0xe7d2c8, bounce: 0xc39a70,
      light: 0xffd092, rim: 0xa5bfdc, clouds: [0xfff0da, 0xc7a3b2, 0xffd39c],
      hills: [0xc7b9b0, 0xe4cec3, 0xf4dfd1], sun: 0.96, rays: 0.65, aurora: 0, stars: 0,
    },
  };
  const SKY_KEYS = ['uHorizon', 'uDusk', 'uMid', 'uTop', 'uHaze', 'uBelt'];
  const cloudKeys = ['uCream', 'uLilac', 'uRim'];
  const themeAccent = new THREE.Color();
  const lampBase = new THREE.Color(0xffc46a), moteBase0 = new THREE.Color(0xffd88a);
  const mixTmp = new THREE.Color();
  let themeAur = 0, themeId = 'ch1', themeT;
  function applyChapterTheme(theme) {
    const id = typeof theme === 'string' ? theme : theme?.id;
    themeId = Object.hasOwn(THEMES, id) ? id : 'ch1';
    const pre = THEMES[themeId];
    const sky = pre.sky.map(v => srgbVec(v, new THREE.Vector3()));
    if (theme?.skyHorizon != null) {
      srgbVec(theme.skyHorizon, sky[0]);
      sky[4].copy(sky[0]);
    }
    if (theme?.skyMid != null) srgbVec(theme.skyMid, sky[2]);
    if (theme?.skyTop != null) srgbVec(theme.skyTop, sky[3]);
    if (theme?.skyHorizon != null || theme?.skyMid != null) {
      sky[1].lerpVectors(sky[0], sky[2], 0.55);
      sky[5].copy(sky[1]);
    }
    themeT = {
      ...pre,
      sky,
      accent: theme?.accentHex ?? pre.accent,
      clouds: pre.clouds.map(v => srgbVec(v, new THREE.Vector3())),
    };
  }
  function updateTheme(dt) {
    const k = Math.min(1, dt * 3);
    SKY_KEYS.forEach((key, i) => skyMat.uniforms[key].value.lerp(themeT.sky[i], k));
    cloudKeys.forEach((key, i) => seaUniforms[key].value.lerp(themeT.clouds[i], k));
    skyMat.uniforms.uSun.value += (themeT.sun - skyMat.uniforms.uSun.value) * k;
    skyMat.uniforms.uRays.value += (themeT.rays - skyMat.uniforms.uRays.value) * k;
    skyMat.uniforms.uNight.value += (themeT.stars - skyMat.uniforms.uNight.value) * k;
    scene.fog.color.lerp(mixTmp.set(themeT.fog), k);
    themeAccent.lerp(mixTmp.set(themeT.accent), k);
    themeAur += (themeT.aurora - themeAur) * k;
    farGround.material.color.lerp(mixTmp.set(themeT.ground), k);
    hemi.color.lerp(mixTmp.set(themeT.hemi), k);
    hemi.groundColor.lerp(mixTmp.set(themeT.bounce), k);
    sunLight.color.lerp(mixTmp.set(themeT.light), k);
    sunLight.intensity += (2.55 - 0.50 * themeT.stars - sunLight.intensity) * k;
    hemi.intensity += (1.65 - 0.31 * themeT.stars - hemi.intensity) * k;
    rimLight.color.lerp(mixTmp.set(themeT.rim), k);
    ridgeMats.forEach((m, i) => m.color.lerp(mixTmp.set(themeT.hills[i]), k));
    const starAlpha = stars.material.uniforms.uOpacity;
    starAlpha.value += (themeT.stars - starAlpha.value) * k;
    stars.visible = starAlpha.value > 0.004;
    const moonTarget = themeId === 'ch4' || themeId === 'ch6' || themeId === 'clinic' ? 1 : 0;
    moon.material.opacity += (moonTarget - moon.material.opacity) * k;
    moon.visible = moonGlow.visible = moon.material.opacity > 0.004;
    moonGlow.material.opacity = moon.material.opacity * 0.45;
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
  }));
  let cinemaHome = null;
  const cinemaSkyKeys = [...SKY_KEYS, 'uSun', 'uRays', 'uNight', 'uAurora', 'uTime', 'uStormFlash'];
  const cinemaHidden = [guide, sparkGroup, ringsGroup, boilerSign, ...Array.from(tokens.values(), token => token.sign)];
  const relayTrackProp = tokens.get('e').group;
  const colorsInCinema = [
    [scene.fog, 'color', 'fog'], [farGround.material, 'color', 'ground'], [hemi, 'color', 'hemi'],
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
      const skyValues = Object.fromEntries(cinemaSkyKeys.map(key => [key, save(sky[key], 'value')]));
      const cloudValues = cloudKeys.map(key => save(seaUniforms[key], 'value'));
      const colors = colorsInCinema.map(([target, key]) => save(target, key));
      const light = [save(hemi, 'intensity'), save(sunLight, 'intensity'), save(rimLight, 'intensity')];
      const fog = [save(scene.fog, 'near'), save(scene.fog, 'far')];
      const seaFade = save(seaUniforms.uFade, 'value');
      const starAlpha = save(star.uOpacity, 'value');
      const moonAlpha = save(moon.material, 'opacity');
      const moonGlowAlpha = save(moonGlow.material, 'opacity');
      const ribbonsAlpha = ribbons.map(({ mat }) => save(mat.uniforms.uOpacity, 'value'));
      const hidden = cinemaHidden.map(object => save(object, 'visible'));
      const trackProp = save(relayTrackProp, 'visible');
      [cloudSea, seaPuffs, stars, moon, moonGlow, ...ribbons.map(r => r.mesh)].forEach(object => save(object, 'visible'));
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
        restore, skyValues, cloudValues, colors, light, fog, seaFade, starAlpha, moonAlpha, moonGlowAlpha,
        ribbonsAlpha, hidden, trackProp, balloonPosition, balloonRotation, sailRotation,
      };
    }
    const { act, time, broken = false, flash = 0, cloud = 0, home = 0 } = shot;
    const theme = cinemaThemes[act];
    const old = cinemaHome;
    const mix = (a, b) => THREE.MathUtils.lerp(a, b, home);
    SKY_KEYS.forEach((key, i) => sky[key].value.copy(theme.sky[i]).lerp(old.skyValues[key], home));
    cloudKeys.forEach((key, i) => seaUniforms[key].value.copy(theme.clouds[i]).lerp(old.cloudValues[i], home));
    sky.uSun.value = mix(theme.sun, old.skyValues.uSun);
    sky.uRays.value = mix(theme.rays, old.skyValues.uRays);
    sky.uNight.value = mix(theme.stars, old.skyValues.uNight);
    sky.uAurora.value = mix(theme.aurora, old.skyValues.uAurora);
    sky.uStormFlash.value = flash;
    sky.uTime.value = star.uTime.value = seaUniforms.uTime.value = meadowTime.value = clothTime.value = lakeTime.value = time;
    colorsInCinema.forEach(([target, key, themeKey], i) => target[key].setHex(theme[themeKey]).lerp(old.colors[i], home));
    hemi.intensity = mix([0.83, 1.85, 1.06, 1.74][act] + flash * 0.84, old.light[0]);
    sunLight.intensity = mix([1.02, 3.15, 1.47, 2.67][act] + flash * 4.1, old.light[1]);
    rimLight.intensity = mix([1.48, 1.10, 2.0, 1.21][act] + flash * 3, old.light[2]);
    scene.fog.near = mix([11, 78, 43, 72][act], old.fog[0]);
    scene.fog.far = mix([82, 305, 210, 285][act], old.fog[1]);
    star.uOpacity.value = mix(theme.stars * 0.66, old.starAlpha);
    stars.visible = star.uOpacity.value > 0.004;
    moon.material.opacity = mix(act === 0 ? 0.22 : 0, old.moonAlpha);
    moonGlow.material.opacity = mix(act === 0 ? 0.10 : 0, old.moonGlowAlpha);
    moon.visible = moonGlow.visible = moon.material.opacity > 0.004;
    seaUniforms.uFade.value = mix(cloud, old.seaFade);
    cloudSea.visible = seaUniforms.uFade.value > 0.001;
    cloudSea.material.depthWrite = seaUniforms.uFade.value > 0.98;
    seaPuffs.visible = seaUniforms.uFade.value > 0.7;
    ribbons.forEach(({ mesh, mat, factor }, i) => {
      const u = mat.uniforms;
      u.uTime.value = time;
      u.uOpacity.value = mix(theme.aurora * factor * 0.62, old.ribbonsAlpha[i]);
      mesh.visible = u.uOpacity.value > 0.004;
    });
    cinemaHidden.forEach((object, i) => { object.visible = home >= 1 && old.hidden[i]; });
    relayTrackProp.visible = act > 1 && old.trackProp;
    posePort(time);
    if (home > 0) {
      balloon.position.lerp(old.balloonPosition, home);
      balloon.rotation.y = mix(balloon.rotation.y, old.balloonRotation.y);
      balloon.rotation.z = mix(balloon.rotation.z, old.balloonRotation.z);
      windmills.forEach((sails, i) => { sails.rotation.z = mix(sails.rotation.z, old.sailRotation[i].z); });
    }
    cinemaRelay.visible = act <= 1;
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
        vec3 frost = mix(vec3(0.21, 0.82, 0.75), uTint, 0.17);
        vec3 col = mix(frost, vec3(1.0, 0.89, 0.54), clamp(silk * rise * 0.76 + topLine * 0.75, 0.0, 1.0));
        col *= 0.81 + 0.22 * n;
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
      const badge = tk.badge.position;
      tk.qBadge.position.set(badge.x + Math.sin(time * 7.3 + ph) * 0.12 * s, badge.y + Math.sin(time * 9.1 + ph * 2) * 0.1 * s, badge.z);
      tk.warnGlow.material.opacity = (0.22 + 0.14 * Math.sin(time * 4.4 + ph)) * s * tk.badge.material.opacity;
      tk.embers.forEach((e, i) => {
        const a = time * 2.6 + ph + i * Math.PI;
        e.position.set(badge.x + Math.cos(a) * 0.95, badge.y + Math.sin(a * 1.3) * 0.55, badge.z + Math.sin(a) * 0.3);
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
  const haloOpacity = [0, 0.10, 0.24, 0.42];
  const orbOpacity = [0.08, 0.15, 0.28, 0.46];
  let clueOverride = false, clueBlend = 0;

  function paintTokenClues(tk, time = null, groundVis = 1) {
    const level = tk.clueLevel;
    const pulse = time === null ? 1 : 0.86 + 0.14 * Math.sin(time * 2.6 + tk.phase);
    const shown = tk.eaten ? 0 : groundVis;
    const sc = 0.54 + clamp01(level - 1) * 0.10 + clamp01(level - 2) * 0.14;
    tk.activePips = Math.max(0, Math.ceil(level - 0.02));
    tk.pips.forEach((pip, i) => {
      pip.material.opacity = clamp01(level - i) * shown;
      pip.visible = pip.material.opacity > 0.02;
      if (!pip.visible) return;
      pip.scale.set(sc, sc, 1);
      if (time !== null) pip.position.y = 11.76 + Math.sin(time * 3.2 + tk.phase + i * 0.9) * 0.12;
    });
    const haloOp = haloOpacity[tk.basePips];
    tk.halo.userData.baseOpacity = haloOp;
    tk.halo.material.opacity = haloOp * shown * (1 - clueBlend) * pulse;
    tk.halo.scale.setScalar(7.4 + tk.basePips * 1.25);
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
      tk.sign.visible = tk.badge.visible = true;
      tk.sign.material.opacity = tk.badge.material.opacity = 1;
      tk.chimneySmoke.material.opacity = 0;
    });
    boilerSign.visible = true;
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
    maskActive = false; maskCur = 0; maskWall.visible = maskBadge.visible = false;
    setPosNumbersScrambled(false);
    tokens.forEach(tk => { tk.group.rotation.set(0, 0, 0); tk.qBadge.visible = tk.warnGlow.visible = false; tk.embers.forEach(e => { e.visible = false; }); });
    comet.active = false; cometGroup.visible = false;
    auroraTarget = 0;
    auroraCur = 0;
    skyMat.uniforms.uAurora.value = 0;
    ribbons.forEach(r => { r.mat.uniforms.uOpacity.value = 0; r.mesh.visible = false; });
    cloudSea.visible = seaPuffs.visible = false;
    cloudSea.material.depthWrite = false;
    seaUniforms.uFade.value = 0;
    beams.forEach(b => { b.cur = b.target = 0; b.mesh.visible = false; b.mat.uniforms.uOpacity.value = 0; });
  }

  const labelPosition = new THREE.Vector3();
  const labelViewport = new THREE.Vector2();

  function limitGroundLabel(sprite, camera, focalPixels, maxWidth, guided = false) {
    if (!sprite.visible) return 0;
    const depth = -sprite.getWorldPosition(labelPosition).applyMatrix4(camera.matrixWorldInverse).z;
    if (depth <= camera.near) {
      sprite.visible = false;
      return 0;
    }

    // Project size using camera-space depth so off-center labels get the same limit.
    const height = sprite.userData.textOpts?.scale ?? TOKEN_BADGE_SIZE;
    const width = height * (sprite.userData.aspect ?? 1);
    const parent = sprite.parent.matrixWorld.elements;
    const worldWidth = width * Math.hypot(parent[0], parent[1], parent[2]);
    const fit = Math.min(1, maxWidth * depth / (worldWidth * focalPixels));
    const fade = guided ? smoothstep(camera.near, camera.near + 1.8, depth) : smoothstep(0.31, 0.78, fit);
    sprite.scale.set(width * fit, height * fit, 1);
    sprite.material.opacity *= fade;
    sprite.visible = sprite.material.opacity > 0.001;
    return fade;
  }

  function updateGroundLabels(camera) {
    camera.updateMatrixWorld();
    const { x: width } = renderer.getSize(labelViewport);
    const focalPixels = 0.5 * width * camera.projectionMatrix.elements[0];
    const signLimit = Math.min(224, width * 0.47);
    const targetLimit = Math.min(270, width * 0.56);
    const badgeLimit = Math.min(52, width * 0.14);
    const boilerGuided = guideTarget === 'boiler';
    limitGroundLabel(boilerSign, camera, focalPixels, boilerGuided ? targetLimit : signLimit, boilerGuided);
    limitGroundLabel(maskBadge, camera, focalPixels, targetLimit);

    tokens.forEach((tk, id) => {
      const guided = guideTarget === id;
      limitGroundLabel(tk.sign, camera, focalPixels, guided ? targetLimit : signLimit, guided);
      const badge = tk.qBadge.visible ? tk.qBadge : tk.badge;
      const fade = limitGroundLabel(badge, camera, focalPixels, badgeLimit, guided);
      if (badge === tk.qBadge) {
        tk.warnGlow.material.opacity *= fade;
        tk.embers.forEach(e => { e.material.opacity *= fade; });
      }
    });
  }

  function update(dt, time, camera, inAir = false) {
    if (cinemaHome) return;
    updateTheme(dt);
    updatePastoral(time, inAir);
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
    const seaFade = smoothstep(19.5, 25.0, groundViewHeight);
    cloudSeaMat.uniforms.uFade.value = seaFade;
    cloudSea.visible = seaFade > 0.001;
    seaPuffs.visible = seaFade > 0.7;
    cloudSea.material.depthWrite = seaFade > 0.98;
    // 相机升到 24 以上时地面招牌平滑淡出
    const groundVis = 1 - smoothstep(24.0, 28.0, groundViewHeight);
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
    ribbons.forEach(r => {
      const glow = Math.max(auroraCur, themeAur * 0.78);
      r.mesh.visible = glow > 0.004;
      r.mat.uniforms.uTime.value = time;
      r.mat.uniforms.uOpacity.value = glow * r.factor * 0.56;
    });

    // 路灯
    lampOrbs.forEach(l => { l.glow.material.opacity = 0.34 + 0.08 * Math.sin(time * 3.1 + l.phase); });

    // 字堡：吃掉缩水、光晕呼吸、火苗跳动
    const clueEase = 1 - Math.exp(-dt * 9);
    const blendTarget = clueOverride ? 1 : 0;
    clueBlend += (blendTarget - clueBlend) * clueEase;
    if (Math.abs(blendTarget - clueBlend) < 0.003) clueBlend = blendTarget;
    tokens.forEach(tk => {
      const target = tk.eaten ? 1 : 0;
      const smoke = (time * 0.39 + tk.phase * 0.41) % 1;
      tk.chimneySmoke.position.set(tk.chimneyX + smoke * 0.56, 6.0 + smoke * 1.61, -0.63 - smoke * 0.18);
      tk.chimneySmoke.scale.setScalar(0.61 + smoke * 0.80);
      tk.chimneySmoke.material.opacity = Math.sin(Math.PI * smoke) * groundVis * 0.48;
      tk.deflate += (target - tk.deflate) * Math.min(1, dt * 4.5);
      const d = tk.deflate;
      tk.group.scale.set(1 - 0.16 * d, 1 - 0.42 * d, 1 - 0.16 * d);
      tk.group.position.y = -0.18 * d;
      tk.group.rotation.z = Math.sin(tk.phase) * 0.025 * d;
      tk.sign.material.opacity = (1 - 0.5 * d) * groundVis;
      tk.sign.visible = tk.badge.visible = groundVis > 0.001;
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

    updateTeaching(dt, time, groundViewHeight);
    updateGroundLabels(camera);
  }

  applyChapterTheme({ id: 'ch1' });
  updateTheme(1);

  return {
    tokens, pads, ringObjs, ringsGroup, boiler, sparkGroup, sparkState, skyMat, cloudSea,
    setLayer, setTokenClueWeights, eatToken, restoreTokens, tokenAnchor, dropSpark, collectSpark, resetSpark,
    setBoilerSurge, wobbleRing, flashRing, setRingsVisible, setAurora, reset, update,
    setAttentionBeams, applyLabels, setGuideTarget,
    applyChapterTheme, setRingProbs, setCausalMaskActive, setPosNumbersScrambled, playAutoregressivePulse,
    terrainHeight: terrainH,
    setCinemaEnvironment, getCinemaRelayAnchor,
    getChapterTheme: () => themeId,
    getAurora: () => auroraCur,
  };
}
