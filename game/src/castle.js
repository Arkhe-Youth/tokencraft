// 玩家城堡：补丁屋群 + 机械腿 + 炉心 + 蒸汽翅膀 + 三位师傅头 + 建材碗 + 楼层 + 原样钢梁 + 4 扇窗
import * as THREE from '../vendor/three/three.module.js';
import { TOKEN_BY_ID, LAYERS } from './data.js';
import { makeTextSprite, makeGlowSprite, glowTexture, retextSprite, makeContactShadow } from './helpers.js';

export const CASTLE_SCALE = 0.66;
export const FLOOR_BASE_Y = 8.10;
export const FLOOR_H = 1.62;
const FLOOR_VIS_H = 1.50;

function std(color, opts = {}) {
  return new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.86, metalness: 0.04 }, opts));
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
function hex(n) { return '#' + n.toString(16).padStart(6, '0'); }

export function createCastle() {
  const group = new THREE.Group();
  const torso = new THREE.Group();
  torso.scale.setScalar(CASTLE_SCALE);
  group.add(torso);
  const groundShadow = makeContactShadow(3.6, 0.6);
  groundShadow.position.y = 0.06;
  group.add(groundShadow);

  // ---------- 材质 ----------
  const matWood = std(0x5a3d2b, { roughness: 0.9 });
  const matWoodDark = std(0x3a281f, { roughness: 0.92 });
  const matPlaster = std(0xe7c189, { roughness: 0.96 });
  const matPlasterTeal = std(0x7da6a0, { roughness: 0.96 });
  const matPlasterRust = std(0xc87d58, { roughness: 0.96 });
  const matRoof = std(0xa84632, { roughness: 0.82 });
  const matRoofTeal = std(0x2f6f70, { roughness: 0.82 });
  const matStone = std(0x7d6a60, { roughness: 0.95 });
  const matIron = std(0x352f3f, { metalness: 0.5, roughness: 0.42 });
  const matBrass = std(0xe2b25a, { metalness: 0.5, roughness: 0.3, emissive: 0x7a4c10, emissiveIntensity: 0.35 });
  const matBeam = std(0xf0bf5c, { metalness: 0.5, roughness: 0.28, emissive: 0x9a6216, emissiveIntensity: 0.5 });

  // ---------- 底座车架 ----------
  torso.add(box(6.9, 0.62, 5.1, matWoodDark, 0, 2.04, 0));
  torso.add(box(7.12, 0.16, 5.32, matWood, 0, 2.38, 0));
  [-2.15, 0, 2.15].forEach(x => torso.add(box(0.13, 0.7, 5.16, matIron, x, 2.04, 0)));

  // ---------- 补丁屋群 ----------
  // 主屋
  torso.add(box(4.8, 3.55, 3.9, matPlaster, 0, 4.12, 0));
  [-2.34, 2.34].forEach(x => {
    [-1.88, 1.88].forEach(z => torso.add(box(0.2, 3.41, 0.2, matWood, x * 1.008, 4.12, z * 1.012)));
  });
  [2.52, 5.72].forEach(y => torso.add(box(4.9, 0.17, 0.16, matWood, 0, y, 1.98)));
  // 斜撑
  const braceL = box(0.14, 1.5, 0.14, matWood, 0, 0, 0);
  braceL.position.set(-1.82, 3.25, 1.99); braceL.rotation.z = -0.62; torso.add(braceL);
  const braceR = box(0.14, 1.5, 0.14, matWood, 0, 0, 0);
  braceR.position.set(1.82, 3.25, 1.99); braceR.rotation.z = 0.62; torso.add(braceR);
  // 主屋顶
  const mainRoof = cone(3.72, 2.15, 4, matRoof, 0, 6.98, 0);
  mainRoof.rotation.y = Math.PI / 4; torso.add(mainRoof);
  torso.add(box(5.25, 0.16, 4.25, matWoodDark, 0, 5.9, 0));
  // 屋顶小装饰
  torso.add(cone(0.32, 0.6, 6, matBrass, 0, 8.0, 0));

  // 左侧蓝绿补丁屋
  torso.add(box(2.3, 2.7, 2.6, matPlasterTeal, -3.0, 3.7, 0.45));
  const roofL = cone(1.95, 1.35, 4, matRoofTeal, -3.0, 5.72, 0.45); roofL.rotation.y = Math.PI / 4; torso.add(roofL);
  torso.add(box(0.18, 2.56, 0.18, matWood, -4.12, 3.7, 1.73));
  torso.add(box(0.18, 2.56, 0.18, matWood, -1.88, 3.7, 1.73));
  // 左屋小窗（装饰）
  const sideWinMat = std(0x1b2740, { roughness: 0.4, emissive: 0x5a3c1c, emissiveIntensity: 0.45 });
  torso.add(box(0.62, 0.74, 0.08, matWood, -3.25, 4.0, 1.79));
  torso.add(box(0.44, 0.56, 0.08, sideWinMat, -3.25, 4.0, 1.83));
  // 左屋门
  torso.add(box(0.62, 1.08, 0.08, matWoodDark, -2.55, 3.04, 1.79));

  // 右侧锈红披屋
  torso.add(box(2.2, 2.35, 2.5, matPlasterRust, 3.05, 3.53, 0.4));
  const roofR = cone(1.9, 1.25, 4, matRoofTeal, 3.05, 5.32, 0.4); roofR.rotation.y = Math.PI / 4; torso.add(roofR);
  torso.add(box(0.18, 2.21, 0.18, matWood, 4.08, 3.53, 1.65));
  torso.add(box(0.18, 2.21, 0.18, matWood, 2.02, 3.53, 1.65));
  torso.add(box(0.56, 0.62, 0.08, sideWinMat.clone(), 3.35, 3.85, 1.66));
  // 右侧小门
  torso.add(box(0.6, 1.05, 0.09, matWoodDark, 3.35, 2.92, 1.68));
  torso.add(sphere(0.055, matBrass, 3.55, 2.95, 1.76, 8, 6));

  // 左后小圆塔
  torso.add(cyl(0.62, 0.68, 2.9, 12, matStone, -2.95, 6.7, -1.1));
  torso.add(cone(0.95, 1.5, 10, matRoof, -2.95, 8.95, -1.1));
  torso.add(sphere(0.13, matBrass, -2.95, 10.2, -1.1, 8, 6));

  // 烟囱
  torso.add(cyl(0.34, 0.4, 2.6, 8, matStone, -1.6, 7.3, -1.3));
  torso.add(box(0.82, 0.18, 0.82, matWoodDark, -1.6, 8.62, -1.3));
  torso.add(cyl(0.26, 0.3, 2.0, 8, matStone, 0.85, 7.5, -1.55));
  torso.add(box(0.66, 0.15, 0.66, matWoodDark, 0.85, 8.52, -1.55));
  const chimneyTip = new THREE.Object3D();
  chimneyTip.position.set(-1.6, 8.85, -1.3);
  torso.add(chimneyTip);
  // 双石烟囱缓慢上升的烟雾
  const smokeMat = () => new THREE.SpriteMaterial({ map: glowTexture(), color: 0xd8c8d8, transparent: true, opacity: 0, depthWrite: false });
  const smokePuffs = [];
  [[-1.6, 8.8, -1.3], [0.85, 8.68, -1.55]].forEach(([x, y, z], c) => {
    for (let i = 0; i < 5; i++) {
      const sp = new THREE.Sprite(smokeMat());
      sp.position.set(x, y, z);
      torso.add(sp);
      smokePuffs.push({ sp, x, y, z, phase: i / 5 + c * 0.1, drift: c ? -1 : 1 });
    }
  });

  // ---------- 炉心（朝镜头的一面：+Z） ----------
  const archDarkMat = new THREE.MeshBasicMaterial({ color: 0x150b07 });
  const archDisc = new THREE.Mesh(new THREE.CircleGeometry(0.92, 28), archDarkMat);
  archDisc.position.set(0, 3.42, 1.975);
  torso.add(archDisc);
  // 深色内框：盒子前表面 z=1.955，在拱盘(1.975)之后、墙面(1.95)之前
  torso.add(box(1.84, 1.2, 0.05, archDarkMat, 0, 2.89, 1.93));
  // 石拱框
  const archRing = new THREE.Mesh(new THREE.TorusGeometry(0.97, 0.15, 8, 28, Math.PI), matStone);
  archRing.position.set(0, 3.42, 2.04);
  torso.add(archRing);
  torso.add(box(0.28, 1.5, 0.34, matStone, -0.99, 2.95, 2.02));
  torso.add(box(0.28, 1.5, 0.34, matStone, 0.99, 2.95, 2.02));
  torso.add(box(2.3, 0.18, 0.4, matStone, 0, 2.33, 2.03));
  // 炉火
  const flameOuterMat = new THREE.MeshBasicMaterial({ color: 0xff6b25 });
  const flameMidMat = new THREE.MeshBasicMaterial({ color: 0xffa63a });
  const flameInnerMat = new THREE.MeshBasicMaterial({ color: 0xffe58f });
  const furnaceFlames = [];
  function addFurnaceFlame(x, baseY, z, h, w, mat, phase) {
    const m = cone(w, h, 6, mat, x, baseY, z, true);
    m.rotation.y = phase;
    torso.add(m);
    furnaceFlames.push({ mesh: m, baseH: h, phase, baseY, x, z });
  }
  addFurnaceFlame(-0.42, 2.42, 2.08, 1.15, 0.34, flameOuterMat, 0.3);
  addFurnaceFlame(0.0, 2.42, 2.12, 1.55, 0.42, flameOuterMat, 1.4);
  addFurnaceFlame(0.42, 2.42, 2.08, 1.1, 0.32, flameOuterMat, 2.5);
  addFurnaceFlame(-0.22, 2.42, 2.16, 1.15, 0.27, flameMidMat, 0.9);
  addFurnaceFlame(0.24, 2.42, 2.16, 1.25, 0.28, flameMidMat, 2.0);
  addFurnaceFlame(0.02, 2.42, 2.2, 0.92, 0.2, flameInnerMat, 1.1);
  const furnaceGlow = makeGlowSprite(0xff9a3c, 4.6, 0.5);
  furnaceGlow.position.set(0, 3.35, 2.38);
  torso.add(furnaceGlow);
  // 铁栅栏
  [-0.5, 0, 0.5].forEach(x => torso.add(box(0.07, 1.32, 0.07, matIron, x, 2.94, 2.2)));
  // 炉心点光
  const furnaceLight = new THREE.PointLight(0xff8a3c, 48, 26, 2);
  furnaceLight.position.set(0, 3.4, 3.0);
  torso.add(furnaceLight);

  // ---------- 炉温情绪：0.1 清冷蓝白 / 0.7 温暖金焰 / 1.8 炽烈橙红，三段连续插值 ----------
  const MOOD_STOPS = [
    { t: 0.1, outer: 0x6f9cff, mid: 0xa9cbff, inner: 0xf2f8ff, glow: 0x9cc4ff, light: 0x8fb0ff, power: 0.62 },
    { t: 0.7, outer: 0xff6b25, mid: 0xffa63a, inner: 0xffe58f, glow: 0xff9a3c, light: 0xff8a3c, power: 1.0 },
    { t: 1.8, outer: 0xe8281a, mid: 0xff5a1f, inner: 0xffb347, glow: 0xff4a24, light: 0xff4d1f, power: 1.55 },
  ];
  const moodCol = new THREE.Color(), moodCol2 = new THREE.Color();
  let moodPower = 1, moodTemp = 0.7;
  function lerpHex(a, b, k) { return moodCol.set(a).lerp(moodCol2.set(b), k); }
  function setTemperatureMood(temperature = 0.7) {
    const T = THREE.MathUtils.clamp(+temperature || 0.7, 0.1, 1.8);
    moodTemp = T;
    const [a, b] = T <= 0.7 ? [MOOD_STOPS[0], MOOD_STOPS[1]] : [MOOD_STOPS[1], MOOD_STOPS[2]];
    const k = (T - a.t) / (b.t - a.t);
    flameOuterMat.color.copy(lerpHex(a.outer, b.outer, k));
    flameMidMat.color.copy(lerpHex(a.mid, b.mid, k));
    flameInnerMat.color.copy(lerpHex(a.inner, b.inner, k));
    furnaceGlow.material.color.copy(lerpHex(a.glow, b.glow, k));
    furnaceLight.color.copy(lerpHex(a.light, b.light, k));
    moodPower = a.power + (b.power - a.power) * k;
  }

  // ---------- 四扇计数窗 ----------
  const windows = [];
  function addWindow(x, y, idx) {
    // 外框背面 z=1.97，离开墙面 1.95；窗台、玻璃、两根窗棂依次错开深度
    torso.add(box(1.02, 1.22, 0.1, matWood, x, y, 2.02));
    torso.add(box(1.16, 0.14, 0.2, matWoodDark, x, y - 0.69, 2.07));
    const paneMat = new THREE.MeshStandardMaterial({ color: 0x1b2740, roughness: 0.35, metalness: 0.15, emissive: 0x000000, emissiveIntensity: 0 });
    torso.add(box(0.72, 0.92, 0.06, paneMat, x, y, 2.09));
    torso.add(box(0.07, 0.9, 0.05, matWood, x, y, 2.135));
    torso.add(box(0.7, 0.07, 0.05, matWood, x, y + 0.04, 2.155));
    const glow = makeGlowSprite(0xffb347, 2.9, 0.0);
    glow.position.set(x, y, 2.3);
    glow.visible = false;
    torso.add(glow);
    windows.push({ paneMat, glow, lit: false, litAt: -10, phase: idx * 1.6 });
  }
  addWindow(-1.62, 3.2, 0);
  addWindow(1.62, 3.2, 1);
  addWindow(-1.62, 4.92, 2);
  addWindow(1.62, 4.92, 3);

  // ---------- 机械腿 ----------
  const legDefs = [
    { x: -2.05, z: -1.55, phase: 0, side: -1 },
    { x: 2.05, z: -1.55, phase: Math.PI, side: 1 },
    { x: -2.05, z: 1.65, phase: Math.PI, side: -1 },
    { x: 2.05, z: 1.65, phase: 0, side: 1 },
  ];
  const legs = [];
  const HIP_Y = 2.06;
  legDefs.forEach(def => {
    const hip = new THREE.Group();
    hip.position.set(def.x, HIP_Y, def.z);
    hip.add(sphere(0.3, matIron, 0, 0, 0, 12, 8));
    // 髋部黄铜齿轮
    const gear = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.1, 10), matBrass);
    gear.rotation.z = Math.PI / 2;
    gear.position.x = def.side * 0.28;
    hip.add(gear);
    // 大腿
    const upper = box(0.32, 0.92, 0.34, matWood, 0, -0.42, 0);
    hip.add(upper);
    hip.add(box(0.36, 0.14, 0.38, matBrass, 0, -0.12, 0));
    hip.add(box(0.14, 0.68, 0.4, matIron, def.side * 0.18, -0.44, 0));
    // 膝
    const knee = new THREE.Group();
    knee.position.set(0, -0.88, 0);
    knee.add(sphere(0.24, matIron, 0, 0, 0, 12, 8));
    knee.add(box(0.24, 1.08, 0.26, matWoodDark, 0, -0.52, 0));
    knee.add(box(0.3, 0.16, 0.32, matBrass, 0, -0.24, 0));
    knee.add(box(0.6, 0.17, 0.82, matIron, 0, -1.1, 0.08));
    knee.add(box(0.66, 0.09, 0.2, matBrass, 0, -1.19, 0.32));
    hip.add(knee);
    torso.add(hip);
    legs.push({ hip, knee, phase: def.phase, side: def.side });
  });

  // ---------- 蒸汽翅膀 ----------
  const wingMat = std(0xf2dfc0, { roughness: 0.92, side: THREE.DoubleSide, emissive: 0x3a1e0c, emissiveIntensity: 0.22 });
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
    const memGeo = new THREE.ShapeGeometry(shape, 14);
    memGeo.rotateX(-Math.PI / 2);
    const mem = new THREE.Mesh(memGeo, wingMat);
    child.add(mem);
    // 骨架
    function rib(x1, z1, x2, z2, thick = 0.11) {
      const dx = x2 - x1, dz = z2 - z1;
      const len = Math.hypot(dx, dz);
      const m = box(len, 0.1, thick, matBrass, (x1 + x2) / 2, 0.055, (z1 + z2) / 2);
      m.rotation.y = -Math.atan2(dz, dx);
      child.add(m);
    }
    rib(0.05, 0.0, 3.65, 0.15, 0.14);
    rib(0.15, 0.2, 2.9, 0.95);
    rib(0.15, 0.15, 2.3, 0.98);
    rib(0.1, 0.05, 1.5, 1.0);
    rib(1.45, -0.1, 3.2, -0.4, 0.08);
    child.scale.x = side;
    return child;
  }
  const wingPivots = [];
  [{ x: -2.45, side: -1 }, { x: 2.45, side: 1 }].forEach(def => {
    const pivot = new THREE.Group();
    pivot.position.set(def.x, 5.25, -0.45);
    const child = buildWingChild(def.side);
    pivot.add(child);
    torso.add(pivot);
    wingPivots.push({ pivot, child, side: def.side });
  });

  // ---------- 顶层甲板、原样钢梁 ----------
  torso.add(box(5.0, 0.3, 3.55, matWood, 0, 7.98, -0.15));
  torso.add(box(4.9, 0.14, 3.45, matWoodDark, 0, 8.15, -0.15));
  // 甲板支撑
  [-2.2, 2.2].forEach(x => {
    const sup = box(0.16, 1.25, 0.16, matWoodDark, 0, 0, 0);
    sup.position.set(x, 7.35, 1.35); sup.rotation.x = 0.55; torso.add(sup);
  });
  // 师傅头观景露台：随 builtFloors 升到最顶层之上（见 updateBeams）
  const terrace = new THREE.Group();
  torso.add(terrace);
  // 宽度控制在 ±2.64 内，不碰右侧建材碗
  terrace.add(box(5.2, 0.2, 1.3, matWoodDark, 0, 0, 0.3));
  terrace.add(box(5.28, 0.07, 1.38, matBrass, 0, 0.135, 0.3));
  // 黄铜栏杆
  terrace.add(box(5.1, 0.06, 0.06, matBrass, 0, 0.62, 0.92));
  [-2.5, -1.03, 1.03, 2.5].forEach(x => terrace.add(box(0.07, 0.5, 0.07, matBrass, x, 0.38, 0.92)));
  // 两根斜撑把露台挂在主屋前沿
  [-2.6, 2.6].forEach(x => {
    const st = box(0.12, 1.1, 0.12, matWoodDark, x, -0.5, -0.25);
    st.rotation.x = -0.5; terrace.add(st);
  });
  // 原样钢梁（每盖一层长高一截）
  const beamParts = [];
  [-2.18, 2.18].forEach(x => {
    const beam = box(0.15, 1, 0.15, matBeam, x, 2.0, 2.06);
    const beamCap = cone(0.17, 0.3, 4, matBeam, x, 0, 2.06);
    const brace = box(0.12, 0.9, 0.12, matBeam, x * 0.92, 0, 2.08);
    torso.add(beam); torso.add(beamCap); torso.add(brace);
    beamParts.push({ beam, beamCap, brace, x });
  });

  // ---------- 建材碗 ----------
  torso.add(box(1.2, 0.16, 1.15, matWoodDark, 3.38, 8.26, 1.55));
  torso.add(box(0.16, 0.7, 0.16, matWoodDark, 3.85, 7.9, 1.85));
  const bowlGroup = new THREE.Group();
  bowlGroup.position.set(3.38, 8.34, 1.55);
  const bowlBody = new THREE.Mesh(
    new THREE.SphereGeometry(0.72, 20, 12, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5),
    std(0xd9c3a0, { roughness: 0.72, metalness: 0.08, side: THREE.DoubleSide })
  );
  bowlBody.position.y = 0.45;
  bowlGroup.add(bowlBody);
  const bowlRim = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.065, 8, 26), matBrass);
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
  // 碗里冒出的烟/蒸汽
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
  let bowlState = 'empty';


  // ---------- 三位师傅头 ----------
  const heads = [];
  const headX = [-2.05, 0, 2.05];
  LAYERS.forEach((layer, i) => {
    const g = new THREE.Group();
    g.position.set(headX[i], 0.95, 0.6); // 在原样钢梁(z=2.06)前方，不相交
    g.add(cyl(0.075, 0.11, 0.5, 8, matIron, 0, -0.55, 0));
    g.add(cyl(0.2, 0.22, 0.1, 12, matIron, 0, -0.78, 0));
    const headMat = new THREE.MeshStandardMaterial({ color: 0x8a7d72, roughness: 0.55, metalness: 0.25, emissive: 0x000000, emissiveIntensity: 0 });
    const skull = sphere(0.42, headMat, 0, 0, 0, 18, 14);
    skull.scale.set(1, 0.95, 0.96);
    g.add(skull);
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x2a2320 });
    g.add(sphere(0.068, eyeMat, -0.14, 0.04, 0.349, 8, 6));
    g.add(sphere(0.068, eyeMat, 0.14, 0.04, 0.349, 8, 6));
    const capMat = new THREE.MeshStandardMaterial({ color: 0x494150, roughness: 0.55, metalness: 0.3, emissive: 0x000000, emissiveIntensity: 0 });
    if (i === 0) {
      // 指代头：尖帽
      const brim = cyl(0.52, 0.54, 0.07, 14, capMat, 0, 0.33, 0);
      g.add(brim);
      g.add(cone(0.42, 0.72, 14, capMat, 0, 0.36, 0));
    } else if (i === 1) {
      // 动作头：护目镜 + 飞行帽
      g.add(cyl(0.43, 0.45, 0.25, 14, capMat, 0, 0.4, 0));
      g.add(sphere(0.42, capMat, 0, 0.46, -0.02, 14, 8));
      const gog = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.038, 6, 16), matBrass);
      gog.position.set(-0.14, 0.04, 0.38); g.add(gog);
      const gog2 = gog.clone(); gog2.position.x = 0.14; g.add(gog2);
    } else {
      // 心思头：小礼帽 + 心形触角
      g.add(cyl(0.38, 0.4, 0.3, 14, capMat, 0, 0.4, 0));
      g.add(cyl(0.28, 0.3, 0.12, 14, capMat, 0, 0.58, 0));
      g.add(sphere(0.12, capMat, -0.11, 0.72, 0, 10, 8));
      g.add(sphere(0.12, capMat, 0.11, 0.72, 0, 10, 8));
      g.add(cone(0.13, 0.24, 8, capMat, 0, 0.52, 0));
    }
    const label = makeTextSprite({
      title: layer.name, width: 230, height: 84, bg: 'rgba(14,13,34,0.88)',
      border: hex(layer.headColor), borderWidth: 5, titleColor: '#fff3da', titleSize: 50,
      radius: 24, pad: 10, scale: 0.78, weight: 700, brass: hex(layer.headColor),
    });
    // 标签错落高度，三块不会横向挤在一起
    label.position.set(0, 1.05 + (i === 1 ? 0.85 : 0), 0);
    label.renderOrder = 2;
    g.add(label);
    const glow = makeGlowSprite(layer.headColor, 3.0, 0);
    glow.position.set(0, 0.05, -0.08);
    g.add(glow);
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

  let terraceY = FLOOR_BASE_Y + 0.12;
  let terraceCur = terraceY;
  terrace.position.set(0, terraceY, 2.05);
  function updateBeams() {
    const top = FLOOR_BASE_Y + builtFloors * FLOOR_H + 0.25;
    const height = Math.max(6.0, top - 2.0);
    terraceY = FLOOR_BASE_Y + builtFloors * FLOOR_H + 0.12;
    beamParts.forEach(b => {
      b.beam.scale.y = height;
      b.beam.position.y = 2.0 + height / 2;
      b.beamCap.position.y = top + 0.08;
      b.brace.position.y = 5.4 + builtFloors * 0.4;
    });
  }
  updateBeams();

  function setWindowLit(i, lit) {
    const w = windows[i];
    if (!w) return;
    w.lit = !!lit;
    if (lit) {
      w.litAt = -10; // update() 里根据外部 time 补
      w.paneMat.color.set(0xffe2a0);
      w.paneMat.emissive.set(0xffb347);
      w.paneMat.emissiveIntensity = 2.2;
      w.glow.visible = true;
      w.glow.material.opacity = 0.55;
    } else {
      w.paneMat.color.set(0x1b2740);
      w.paneMat.emissive.set(0x000000);
      w.paneMat.emissiveIntensity = 0;
      w.glow.visible = false;
      w.glow.material.opacity = 0;
    }
  }

  function setBowlVisual(info) {
    bowlState = info.state;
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
        h.labelScale = 1.18;
      } else if (i < built) {
        h.state = 'done';
        h.headMat.color.set(0xe6d3b3);
        h.headMat.emissive.set(h.layerColor);
        h.headMat.emissiveIntensity = 0.12;
        h.eyeMat.color.set(h.layerColor);
        h.capMat.color.set(h.layerColor).multiplyScalar(0.7);
        h.capMat.emissive.set(h.layerColor);
        h.capMat.emissiveIntensity = 0.18;
        h.label.material.opacity = 0.82;
        h.labelScale = 0.86;
      } else {
        h.state = 'idle';
        h.headMat.color.set(0x776c66);
        h.headMat.emissive.set(0x000000);
        h.headMat.emissiveIntensity = 0;
        h.eyeMat.color.set(0x2a2320);
        h.capMat.color.set(0x443d4e);
        h.capMat.emissive.set(0x000000);
        h.capMat.emissiveIntensity = 0;
        h.label.material.opacity = 0.5;
        h.labelScale = 0.76;
      }
    });
  }
  setHeads(0, 0);

  function addFloor(index, layer) {
    const g = new THREE.Group();
    const baseY = FLOOR_BASE_Y + FLOOR_VIS_H / 2 + index * FLOOR_H;
    g.position.set(0, baseY, -0.15);
    // 主墙体（按权重混色）
    const mix = new THREE.Color(0x000000);
    layer.recipe.forEach(id => {
      const c = new THREE.Color(TOKEN_BY_ID[id].color);
      const w = layer.weights[id] ?? 0;
      mix.r += c.r * w; mix.g += c.g * w; mix.b += c.b * w;
    });
    mix.multiplyScalar(0.72);
    const wallMat = new THREE.MeshStandardMaterial({ color: mix, roughness: 0.9, metalness: 0.03 });
    g.add(box(4.3, FLOOR_VIS_H - 0.08, 3.1, wallMat, 0, 0, 0));
    // 正面砖块（12 块，按权重分配颜色）
    const N = 12;
    const ids = layer.recipe;
    const colorMats = {};
    ids.forEach(id => {
      const c = new THREE.Color(TOKEN_BY_ID[id].color);
      colorMats[id] = new THREE.MeshStandardMaterial({ color: c, roughness: 0.82, metalness: 0.02, emissive: c, emissiveIntensity: 0.14 });
    });
    let acc = 0;
    const assign = [];
    ids.forEach((id, k) => {
      let cnt = k === ids.length - 1 ? N - acc : Math.max(1, Math.round(layer.weights[id] * N));
      for (let j = 0; j < cnt; j++) assign.push(id);
      acc += cnt;
    });
    while (assign.length < N) assign.push(ids[ids.length - 1]);
    assign.length = N;
    for (let n = 0; n < N; n++) {
      const row = n < 6 ? 0 : 1;
      const col = n % 6;
      const id = assign[n];
      const b = box(0.63, 0.58, 0.16, colorMats[id], -1.72 + col * 0.69, row === 0 ? -0.36 : 0.31, 1.6);
      g.add(b);
    }
    // 顶部木檐 + 层灯
    g.add(box(4.52, 0.16, 3.3, matWoodDark, 0, 0.74, 0));
    const lampMat = new THREE.MeshBasicMaterial({ color: layer.headColor });
    g.add(box(0.26, 0.26, 0.14, lampMat, 0, 0.74, 1.67));
    // 落成动画初值
    g.scale.y = 0.04;
    g.position.y = baseY + 1.6;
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
    roof.rotation.y = Math.PI / 4; g.add(roof);
    g.add(cone(0.2, 0.5, 6, matBrass, 0, 2.0, 0));
    const label = makeTextSprite({
      title: starTokenTitle, width: 260, height: 150, bg: 'rgba(42,22,8,0.9)', border: '#ffd36a',
      borderWidth: 7, titleColor: '#fff2b0', titleSize: 86, radius: 30, pad: 12, scale: 1.15, brass: '#ffe39a',
    });
    g.userData.label = label;
    label.position.set(0, 2.75, 0);
    g.add(label);
    const glow = makeGlowSprite(0xffc14a, 4.6, 0.55);
    glow.position.set(0, 1.1, 0);
    g.add(glow);
    torso.add(g);
    starToken = g;
  }

  // 释放一棵子树里每个网格自己的几何与材质（共享的 matWoodDark 等基础材质跳过）
  const shared = new Set([matWood, matWoodDark, matPlaster, matPlasterTeal, matPlasterRust, matRoof, matRoofTeal, matStone, matIron, matBrass, matBeam]);
  function disposeTree(root) {
    root.traverse(o => {
      if (o.geometry) o.geometry.dispose();
      const mats = Array.isArray(o.material) ? o.material : (o.material ? [o.material] : []);
      mats.forEach(m => {
        if (shared.has(m)) return;
        if (m.map && m.map !== glowTexture()) m.map.dispose();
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
    torso.position.y = 0;
    torso.rotation.z = 0;
    terraceCur = terraceY;
    terrace.position.y = terraceY;
    legs.forEach(l => { l.hip.rotation.set(0, 0, 0); l.knee.rotation.set(0, 0, 0); });
    setTemperatureMood(0.7);
  }

  // ---------- 每帧更新 ----------
  let walkPhase = 0;
  let tuck = 0;
  let wingDeploy = 0;
  let lastStepIndex = 0;
  let stepAlt = false;
  let prevFlapSign = 0;
  let timeRef = 0;

  function update(dt, p) {
    const time = p.time;
    timeRef = time;
    const ev = { step: false, beat: false, stepAlt: false };
    const stride = Math.max(0, Math.min(1, p.stride || 0));

    // 机械腿
    if (p.grounded && stride > 0.04) {
      walkPhase += dt * (2.0 + 5.4 * stride);
    }
    tuck += ((p.grounded ? 0 : 1) - tuck) * Math.min(1, dt * 4.5);
    const stepIdx = Math.floor((walkPhase + 0.9) / Math.PI);
    if (p.grounded && stride > 0.15 && stepIdx !== lastStepIndex) {
      lastStepIndex = stepIdx;
      stepAlt = !stepAlt;
      ev.step = true; ev.stepAlt = stepAlt;
    }
    legs.forEach(l => {
      const ph = walkPhase + l.phase;
      const hipWalk = Math.sin(ph) * 0.44 * stride + Math.sin(time * 1.5 + l.phase) * 0.025;
      const kneeWalk = Math.max(0, -Math.cos(ph)) * 0.58 * stride;
      l.hip.rotation.x = hipWalk + (-0.95 - hipWalk) * tuck;
      l.knee.rotation.x = kneeWalk + (1.28 - kneeWalk) * tuck;
      l.hip.rotation.z = l.side * (0.055 + 0.22 * tuck);
    });

    // 躯干起伏
    const bob = p.grounded
      ? Math.sin(walkPhase * 2) * 0.065 * stride + Math.sin(time * 1.25) * 0.018
      : Math.sin(time * 2.05) * 0.17;
    torso.position.y = bob;
    torso.rotation.z = p.grounded ? Math.sin(walkPhase) * 0.018 * stride : Math.sin(time * 1.3) * 0.02;

    // 翅膀
    const targetWing = p.wingsTarget ? 1 : 0;
    wingDeploy += (targetWing - wingDeploy) * Math.min(1, dt * 4.2);
    const d = wingDeploy * wingDeploy * (3 - 2 * wingDeploy);
    const flap = Math.sin(time * 4.4);
    const flapSign = flap >= 0 ? 1 : -1;
    if (d > 0.65 && flapSign !== prevFlapSign && flapSign > 0) { ev.beat = true; }
    prevFlapSign = flapSign;
    wingPivots.forEach(w => {
      const foldedZ = w.side * 1.12;
      const openZ = w.side * (0.12 + 0.26 * flap * d);
      w.pivot.rotation.z = foldedZ + (openZ - foldedZ) * d;
      w.pivot.rotation.y = w.side * 0.55 * (1 - d);
      const sc = 0.58 + 0.42 * d;
      w.pivot.scale.setScalar(sc);
    });

    // 炉火
    const heat = THREE.MathUtils.clamp(p.heat ?? 0, 0, 1);
    furnaceFlames.forEach(f => {
      // 高温时火舌跳得更快更乱
      const wild = Math.max(0, moodTemp - 0.7) * 0.12;
      const s = (0.86 + 0.14 * Math.sin(time * 11 + f.phase) + (0.07 + wild) * Math.sin(time * 23 + f.phase * 2)) * (0.82 + 0.55 * heat) * (0.7 + 0.3 * moodPower);
      f.mesh.scale.set(s, s * (0.9 + 0.3 * heat) * (0.75 + 0.25 * moodPower), s);
    });
    furnaceGlow.material.opacity = Math.min(1, (0.34 + 0.25 * heat + 0.06 * Math.sin(time * 9.3)) * (0.75 + 0.25 * moodPower));
    const flick = 0.86 + 0.14 * Math.sin(time * 9.3) + 0.05 * Math.sin(time * 21.1);
    furnaceLight.intensity = (26 + 44 * heat) * flick * moodPower;

    // 窗户
    windows.forEach(w => {
      if (!w.lit) return;
      const k = Math.min(1, Math.max(0, (time - w.litAt) * 2.4));
      const pulse = 0.9 + 0.1 * Math.sin(time * 2.2 + w.phase);
      w.paneMat.emissiveIntensity = (2.1 + 0.35 * Math.sin(time * 2.8 + w.phase)) * k;
      w.glow.material.opacity = (0.5 * pulse) * k;
      const gs = 2.7 + 0.22 * Math.sin(time * 2.2 + w.phase);
      w.glow.scale.set(gs, gs, 1);
    });

    // 观景露台跟着楼层平滑上升
    terraceCur += (terraceY - terraceCur) * Math.min(1, dt * 3.2);
    terrace.position.y = terraceCur;
    flightK += ((flightMode ? 1 : 0) - flightK) * Math.min(1, dt * 4);
    wingMat.emissiveIntensity = 0.22 + flightK * (0.55 + 0.15 * Math.sin(time * 4.4));
    wingMat.emissive.setRGB(0.23 + 0.5 * flightK, 0.12 + 0.3 * flightK, 0.05 + 0.08 * flightK);

    // 师傅头
    heads.forEach((h, i) => {
      const bobH = h.state === 'active' ? Math.sin(time * 3.1 + h.phase) * 0.07 : Math.sin(time * 1.5 + h.phase) * 0.02;
      h.group.position.y = h.baseY + bobH;
      // 飞行时收起头标
      const ls = (h.labelScale || 1) * (1 - flightK);
      const base = h.label.userData.textOpts.scale;
      const aspect = h.label.userData.aspect;
      h.label.scale.set(base * ls * aspect, base * ls, 1);
      h.label.visible = ls > 0.02;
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

    // 楼层落成动画
    floors.forEach(f => {
      if (f.userData.appear < 1) {
        f.userData.appear = Math.min(1, f.userData.appear + dt * 3.0);
        const t = f.userData.appear;
        const c1 = 1.70158, c3 = c1 + 1;
        const e = 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
        f.scale.y = 0.04 + 0.96 * Math.min(1.03, e);
        f.position.y = f.userData.baseY + (1 - e) * 1.5;
        if (t >= 1) { f.scale.y = 1; f.position.y = f.userData.baseY; }
      }
    });

    // 钢梁脉冲
    beamPulse = Math.max(0, beamPulse - dt * 0.55);
    matBeam.emissiveIntensity = 0.45 + beamPulse * (1.8 + 0.7 * Math.sin(time * 8));

    // 碗里烟雾/蒸汽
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

    // 烟囱烟雾：缓慢上升、逐渐放大变淡
    smokePuffs.forEach(pf => {
      const prog = ((time * 0.16 + pf.phase) % 1 + 1) % 1;
      pf.sp.position.set(pf.x + Math.sin(time * 0.5 + pf.phase * 6) * 0.25 * prog + pf.drift * prog * 0.5, pf.y + prog * 3.4, pf.z - prog * 0.6);
      const sc = 0.7 + prog * 2.0;
      pf.sp.scale.set(sc, sc, 1);
      pf.sp.material.opacity = Math.sin(Math.PI * prog) * 0.3 * (1 - 0.5 * flightK);
    });

    // 星火新城堡
    if (starToken) {
      starToken.position.y = FLOOR_BASE_Y + builtFloors * FLOOR_H + 0.35 + Math.sin(time * 2.4) * 0.12;
      starToken.rotation.y = Math.sin(time * 0.9) * 0.18;
    }

    return ev;
  }

  function setFlightVisualMode(isFlying) { flightMode = !!isFlying; }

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

  return {
    group, torso, chimneyTip, bowlAnchor, bowlGroup, furnaceLight, windows, floors,
    update, reset, addFloor, attachStarToken, setWindowLit, setBowlVisual, setHeads, updateBeams,
    setFlightVisualMode, applyLabels, setTemperatureMood,
    get builtFloors() { return builtFloors; },
    get walkPhase() { return walkPhase; },
    get wingDeploy() { return wingDeploy; },
    setWindowLitAt(i, time) { if (windows[i]) windows[i].litAt = time; },
    getTopY() { return FLOOR_BASE_Y + builtFloors * FLOOR_H; },
    bowlAnchorWorld(target) { return bowlAnchor.getWorldPosition(target); },
  };
}
