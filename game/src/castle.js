// 玩家城堡：补丁屋群 + 机械腿 + 炉心 + 蒸汽翅膀 + 三位师傅头 + 建材碗 + 楼层 + 原样钢梁 + 4 扇窗
import * as THREE from '../vendor/three/three.module.js';
import { TOKEN_BY_ID, LAYERS } from './data.js';
import {
  makeTextSprite, makeGlowSprite, glowTexture, retextSprite, makeContactShadow,
  toonMaterial, makeStuccoTex, makeShingleTex, makeWoodTex, makeCopperTex, makeGableGeometry, addInkOutline, makeHangingLantern, makeBalloonTex,
} from './helpers.js';
import { createFx } from './fx.js';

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

function buildOrgans(torso, terrace, brass, iron, wood) {
  const cube = new THREE.BoxGeometry();
  const round = new THREE.CylinderGeometry(1, 1, 1, 18);
  const ball = new THREE.SphereGeometry(1, 16, 10);
  const ring = new THREE.TorusGeometry(1, 0.044, 6, 32);
  const prism = new THREE.OctahedronGeometry(1);
  const gold = new THREE.MeshBasicMaterial({ color: 0xffd379 });
  const silver = toonMaterial({ color: 0xd8e7e5, emissive: 0x7d969c, emissiveIntensity: 0.32 });
  const pose = new THREE.Object3D();
  const light = (color, opacity) => new THREE.MeshBasicMaterial({
    color, opacity, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  });
  function part(parent, geo, mat, x, y, z, sx, sy, sz) {
    const mesh = new THREE.Mesh(geo, mat);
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
    parent.add(mesh);
    return { path, mesh };
  }

  // Brass rail shoes and enamel marker lamps identify the base hull at every level.
  const chassis = pivot(torso, 0, 0, 0);
  for (const x of [-2.7, 2.7]) {
    part(chassis, ball, brass, x, 2.38, 2.63, 0.62, 0.15, 0.54);
    part(chassis, cube, iron, x, 2.49, 2.59, 0.86, 0.11, 0.57);
    part(chassis, ball, gold, x, 2.48, 2.88, 0.16, 0.072, 0.075);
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
  coil.add(new THREE.Mesh(new THREE.TubeGeometry(coilPath, 84, 0.077, 7, false), brass));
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
    const elbow = pivot(shoulder, 0, -0.93, 0);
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
    return { shoulder, elbow, side };
  });
  const shield = pivot(arms, 0, 1.54, 3.45);
  shield.name = 'permission-shield';
  const shieldRim = light(0x80e7d2, 0);
  const shieldPane = light(0xb9d68b, 0);
  shieldRim.side = shieldPane.side = THREE.DoubleSide;
  part(shield, new THREE.RingGeometry(0.92, 1, 6), shieldRim, 0, 0, 0, 1.70, 1.42, 1);
  part(shield, new THREE.CircleGeometry(1, 6), shieldPane, 0, 0, 0, 1.57, 1.31, 1);

  const moe = mount('moeTower', torso, 0, 0, -0.75);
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
  const student = pivot(moe, 5.05, -1.19, 0.68);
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
    ['transformer', [torso, 0, 3.83, 2.62, 5.0]], ['compass', [compass, 0, 0.25, 0.29, 2.55]],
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
  // Telemetry patches can arrive from different mechanics in the same frame.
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
        const age = cinemaAges[organIndex++];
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
      moe.position.y = terrace.position.y + 0.65;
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
    const [parent, x, y, z] = focusPoints.get(['compass', 'ragAirship', 'rlvrCoil', 'mcpArms', 'moeTower'][index]);
    return parent.localToWorld(out.set(x, y, z));
  }

  return { setInstalledOrgans, focusOrgan, setOrganTelemetry, update, reset, lensWorld, organWorld };
}

export function createCastle({ cinematic = false } = {}) {
  const group = new THREE.Group();
  group.name = 'moving-castle';
  const stepFx = createFx(group, 84, { worldSpace: true, blending: THREE.NormalBlending });
  const torso = new THREE.Group();
  torso.scale.setScalar(CASTLE_SCALE);
  group.add(torso);
  const groundShadow = makeContactShadow(3.6, 0.6);
  groundShadow.position.y = 0.06;
  group.add(groundShadow);

  // ---------- 材质 ----------
  const plasterGrain = makeStuccoTex(0xfff0d0, 0xc79f7b);
  const brassMap = makeCopperTex(0xe7ac54);
  const matWood = toonMaterial({ map: makeWoodTex(0x8e593a, 0x543520) });
  const matWoodDark = toonMaterial({ map: matWood.map, color: 0xb59a7c });
  const matPlaster = toonMaterial({ map: plasterGrain });
  const matPlasterTeal = toonMaterial({ map: plasterGrain, color: 0x9bbdb4 });
  const matPlasterRust = toonMaterial({ map: plasterGrain, color: 0xf1baa0 });
  const matRoof = toonMaterial({ map: makeShingleTex(0xbc644e, 0x723d36) });
  const matRoofTeal = toonMaterial({ map: makeShingleTex(0x6688aa, 0x3c516f) });
  const matStone = toonMaterial({ map: makeStuccoTex(0xc6ad91, 0x94755c) });
  const matIron = toonMaterial({ color: 0x514959 });
  const matBrass = toonMaterial({ map: brassMap, emissive: 0x7a4c10, emissiveIntensity: 0.35 });
  const matBeam = toonMaterial({ map: brassMap, emissive: 0x9a6216, emissiveIntensity: 0.5 });
  const gable = makeGableGeometry();

  function gableRoof(w, h, d, mat, x, y, z, yaw = 0) {
    const roof = new THREE.Mesh(gable, mat);
    roof.position.set(x, y, z);
    roof.scale.set(w, h, d);
    roof.rotation.y = yaw;
    torso.add(roof);
    addInkOutline(roof, 1.020);
  }

  // ---------- 底座车架 ----------
  const stoneChassis = box(6.9, 0.68, 5.1, matStone, 0, 2.05, 0);
  torso.add(stoneChassis);
  addInkOutline(stoneChassis, 1.013);
  const stones = toonMaterial({ map: matStone.map, color: 0xbca28c });
  for (let row = 0; row < 2; row++) {
    const y = 1.88 + row * 0.27;
    for (let i = 0; i < 7; i++) {
      const x = -2.95 + i * 0.91 + row * 0.18;
      torso.add(box(0.82, 0.23, 0.15, i % 3 === row ? stones : matStone, x, y, 2.57));
    }
  }
  torso.add(box(7.12, 0.16, 5.32, matWood, 0, 2.38, 0));
  [-2.15, 0, 2.15].forEach(x => torso.add(box(0.13, 0.7, 5.16, matIron, x, 2.04, 0)));

  // ---------- 补丁屋群 ----------
  // 主屋
  const core = box(4.8, 3.55, 3.9, matPlaster, 0, 4.12, 0);
  torso.add(core);
  addInkOutline(core, 1.014);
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
  gableRoof(5.35, 2.0, 4.35, matRoof, 0, 5.9, 0);
  torso.add(box(5.40, 0.20, 4.42, matWoodDark, 0, 5.88, 0));
  // 屋顶小装饰
  torso.add(cone(0.32, 0.6, 6, matBrass, 0, 8.0, 0));

  // 左侧蓝绿补丁屋
  torso.add(box(2.3, 2.7, 2.6, matPlasterTeal, -3.0, 3.7, 0.45));
  gableRoof(2.63, 1.63, 2.97, matRoofTeal, -3.0, 5.12, 0.45, -0.12);
  torso.add(box(0.18, 2.56, 0.18, matWood, -4.12, 3.7, 1.73));
  torso.add(box(0.18, 2.56, 0.18, matWood, -1.88, 3.7, 1.73));
  // 左屋小窗（装饰）
  const sideWinMat = toonMaterial({ color: 0xf1b560, emissive: 0xc97937, emissiveIntensity: 0.45 });
  torso.add(box(0.62, 0.74, 0.08, matWood, -3.25, 4.0, 1.79));
  torso.add(box(0.44, 0.56, 0.08, sideWinMat, -3.25, 4.0, 1.83));
  // 左屋门
  torso.add(box(0.62, 1.08, 0.08, matWoodDark, -2.55, 3.04, 1.79));

  // 右侧锈红披屋
  torso.add(box(2.2, 2.35, 2.5, matPlasterRust, 3.05, 3.53, 0.4));
  gableRoof(2.55, 1.29, 2.85, matRoof, 3.05, 4.78, 0.4, 0.16);
  torso.add(box(0.18, 2.21, 0.18, matWood, 4.08, 3.53, 1.65));
  torso.add(box(0.18, 2.21, 0.18, matWood, 2.02, 3.53, 1.65));
  torso.add(box(0.56, 0.62, 0.08, sideWinMat, 3.35, 3.85, 1.66));
  // 右侧小门
  torso.add(box(0.6, 1.05, 0.09, matWoodDark, 3.35, 2.92, 1.68));
  torso.add(sphere(0.055, matBrass, 3.55, 2.95, 1.76, 8, 6));

  // 左后小圆塔
  torso.add(cyl(0.65, 0.73, 3.4, 10, matPlaster, -3.30, 6.78, -1.10));
  torso.add(cyl(0.77, 0.79, 0.16, 10, matWoodDark, -3.30, 8.43, -1.10));
  const slateSpire = cone(0.93, 2.12, 9, matRoofTeal, -3.30, 9.49, -1.10);
  slateSpire.rotation.z = -0.13;
  torso.add(slateSpire);
  addInkOutline(slateSpire, 1.025);
  torso.add(sphere(0.13, matBrass, -3.17, 10.60, -1.1, 8, 6));
  torso.add(cyl(0.54, 0.64, 2.29, 9, matPlasterRust, 2.70, 6.01, -1.33));
  const redSpire = cone(0.80, 1.45, 9, matRoof, 2.70, 7.89, -1.33);
  redSpire.rotation.z = 0.15;
  torso.add(redSpire);
  addInkOutline(redSpire, 1.023);
  torso.add(box(0.32, 0.62, 0.10, sideWinMat, -3.30, 7.68, -0.44));
  // A small balcony below the slate bay, clear of the teaching deck above.
  torso.add(box(1.60, 0.19, 0.64, matWoodDark, -3.14, 4.81, 1.88));
  torso.add(box(1.67, 0.07, 0.07, matBrass, -3.14, 5.25, 2.19));
  for (const x of [-3.91, -3.53, -3.14, -2.75, -2.36]) {
    torso.add(box(0.055, 0.47, 0.058, matBrass, x, 5.04, 2.18));
  }

  const eavesLanterns = [[-4.2, 5.05, 1.60], [4.14, 4.73, 1.55], [-2.55, 5.74, -2.1]].map(([x, y, z]) => {
    const lamp = makeHangingLantern();
    lamp.position.set(x, y, z);
    lamp.scale.setScalar(0.83);
    torso.add(lamp);
    return lamp;
  });
  const planterSoil = toonMaterial({ color: 0x7b513b });
  const planterClay = toonMaterial({ color: 0xc97550 });
  const planterLeaf = toonMaterial({ color: 0x527f48 });
  const planterFlower = toonMaterial({});
  const petals = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), planterFlower, 8);
  const petalPose = new THREE.Object3D();
  const pink = new THREE.Color(0xf08f85), gold = new THREE.Color(0xffd779);
  [-3.64, -2.66].forEach((x, i) => {
    torso.add(box(0.52, 0.29, 0.31, planterClay, x, 5.11, 2.23),
      box(0.56, 0.08, 0.34, planterSoil, x, 5.26, 2.23),
      sphere(0.20, planterLeaf, x, 5.31, 2.23, 8, 6));
    for (let k = 0; k < 4; k++) {
      petalPose.position.set(x + (k - 1.5) * 0.12, 5.47 + (k % 2) * 0.10, 2.20 + (k % 2) * 0.13);
      petalPose.scale.set(0.092, 0.066, 0.092);
      petalPose.updateMatrix();
      petals.setMatrixAt(i * 4 + k, petalPose.matrix);
      petals.setColorAt(i * 4 + k, (i + k) % 2 ? pink : gold);
    }
  });
  torso.add(petals);

  const vane = new THREE.Group();
  vane.position.set(-3.17, 10.96, -1.10);
  torso.add(vane, cyl(0.036, 0.036, 0.65, 6, matBrass, -3.17, 10.77, -1.10));
  const arrowhead = cone(0.17, 0.34, 3, matBrass, 0.55, 0, 0);
  arrowhead.rotation.z = -Math.PI / 2;
  vane.add(box(1.15, 0.06, 0.055, matBrass), arrowhead, box(0.33, 0.23, 0.04, matIron, -0.49));

  const bannerGeo = new THREE.PlaneGeometry(1.48, 0.55, 10, 2);
  bannerGeo.translate(0.74, -0.26, 0);
  const bannerPos = bannerGeo.attributes.position;
  const bannerUv = bannerGeo.attributes.uv;
  const banners = [[2.84, 9.56, -1.32, 0xd36955], [2.00, 7.63, -2.01, 0x55a3a2]].map(([x, y, z, color]) => {
    const flag = new THREE.Mesh(bannerGeo, toonMaterial({ color, side: THREE.DoubleSide }));
    flag.position.set(x, y, z);
    torso.add(flag, cyl(0.034, 0.042, 1.00, 7, matBrass, x, y - 0.43, z));
    return flag;
  });

  // 烟囱
  torso.add(cyl(0.34, 0.4, 2.6, 8, matStone, -1.6, 7.3, -1.3));
  torso.add(box(0.82, 0.18, 0.82, matWoodDark, -1.6, 8.62, -1.3));
  torso.add(cyl(0.26, 0.3, 2.0, 8, matStone, 0.85, 7.5, -1.55));
  torso.add(box(0.66, 0.15, 0.66, matWoodDark, 0.85, 8.52, -1.55));
  const chimneyTip = new THREE.Object3D();
  chimneyTip.position.set(-1.6, 8.85, -1.3);
  torso.add(chimneyTip);
  // Wobbling cream rings read as steam against both the lawn and the night sky.
  const smokeGeo = new THREE.TorusGeometry(0.47, 0.15, 7, 26);
  const smokePos = smokeGeo.attributes.position;
  for (let i = 0; i < smokePos.count; i++) {
    const a = Math.atan2(smokePos.getY(i), smokePos.getX(i));
    const w = 1 + 0.09 * Math.sin(5 * a) + 0.055 * Math.cos(3 * a);
    smokePos.setXYZ(i, smokePos.getX(i) * w, smokePos.getY(i) * w, smokePos.getZ(i) * (1 + 0.28 * Math.sin(6 * a)));
  }
  smokeGeo.computeVertexNormals();
  const smokeMat = toonMaterial({ color: 0xffedd4, emissive: 0xc7b6ce, emissiveIntensity: 0.17, transparent: true, depthWrite: false });
  const smokePuffs = [];
  [[-1.6, 8.8, -1.3], [0.85, 8.68, -1.55]].forEach(([x, y, z], c) => {
    const count = c === 0 ? 4 : 3;
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(smokeGeo, smokeMat.clone());
      mesh.position.set(x, y, z);
      mesh.material.opacity = 0;
      torso.add(mesh);
      smokePuffs.push({ mesh, x, y, z, phase: i / count + c * 0.16, drift: c ? -1 : 1 });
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

  // Four arched panes retain their original counter and glow states.
  const windows = [];
  const arch = new THREE.Shape();
  arch.moveTo(-0.5, -0.5);
  arch.lineTo(0.5, -0.5); arch.lineTo(0.5, 0.04);
  arch.quadraticCurveTo(0.5, 0.39, 0, 0.5);
  arch.quadraticCurveTo(-0.5, 0.39, -0.5, 0.04);
  arch.closePath();
  const archGeo = new THREE.ShapeGeometry(arch, 7);
  const uv = archGeo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) + 0.5, uv.getY(i) + 0.5);
  function archPane(mat, w, h, x, y, z) {
    const panel = new THREE.Mesh(archGeo, mat);
    panel.position.set(x, y, z);
    panel.scale.set(w, h, 1);
    torso.add(panel);
  }
  const paneTrim = toonMaterial({ color: 0xd4a56b });
  function addWindow(x, y, idx) {
    archPane(matWoodDark, 1.04, 1.27, x, y, 1.99);
    archPane(paneTrim, 0.86, 1.12, x, y, 2.019);
    torso.add(box(1.16, 0.14, 0.25, matWoodDark, x, y - 0.67, 2.09));
    const paneMat = toonMaterial({ color: 0x594d56, emissive: 0xb27a46, emissiveIntensity: 0.19 });
    archPane(paneMat, 0.73, 0.99, x, y, 2.042);
    torso.add(box(0.055, 0.85, 0.05, matWood, x, y + 0.03, 2.079));
    torso.add(box(0.70, 0.051, 0.05, matWood, x, y + 0.02, 2.092));
    const glass = new THREE.Mesh(new THREE.CircleGeometry(0.14, 4), new THREE.MeshBasicMaterial({ color: 0xe7aa68, transparent: true, opacity: 0.65, depthWrite: false }));
    glass.position.set(x, y + 0.025, 2.13);
    torso.add(glass);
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

  const gears = [];
  const gearShape = new THREE.Shape();
  const teeth = 16;
  for (let i = 0; i < teeth * 4; i++) {
    const a = i / (teeth * 4) * Math.PI * 2;
    const r = i % 4 === 0 || i % 4 === 3 ? 0.88 : 1;
    if (i === 0) gearShape.moveTo(r * Math.cos(a), r * Math.sin(a));
    else gearShape.lineTo(r * Math.cos(a), r * Math.sin(a));
  }
  gearShape.closePath();
  const centerCut = new THREE.Path();
  centerCut.absarc(0, 0, 0.62, 0, Math.PI * 2, true);
  gearShape.holes.push(centerCut);
  const gearGeo = new THREE.ExtrudeGeometry(gearShape, { depth: 0.15, bevelEnabled: false, curveSegments: 18 });
  const gearSpokeGeo = new THREE.BoxGeometry(0.65, 0.15, 0.13);
  const gearRivetGeo = new THREE.SphereGeometry(0.062, 8, 5);
  const gearPose = new THREE.Object3D();
  [-1, 1].forEach(side => {
    const mount = new THREE.Group();
    mount.position.set(side * 3.27, side < 0 ? 2.79 : 2.65, 2.03);
    mount.rotation.y = side * 0.50;
    const wheel = new THREE.Group();
    wheel.name = 'brass-gear';
    if (side > 0) wheel.scale.setScalar(0.78);
    wheel.add(new THREE.Mesh(gearGeo, matBrass));
    wheel.add(cyl(0.22, 0.22, 0.2, 12, matIron, 0, 0, 0.12));
    wheel.children[1].rotation.x = Math.PI / 2;
    wheel.add(sphere(0.115, matBrass, 0, 0, 0.25, 9, 6));
    const spokes = new THREE.InstancedMesh(gearSpokeGeo, matBrass, 5);
    const rivets = new THREE.InstancedMesh(gearRivetGeo, matBrass, teeth);
    for (let i = 0; i < teeth; i++) {
      const a = (i + 0.44) / teeth * Math.PI * 2;
      gearPose.position.set(0.78 * Math.cos(a), 0.78 * Math.sin(a), 0.16);
      gearPose.rotation.z = 0;
      gearPose.updateMatrix();
      rivets.setMatrixAt(i, gearPose.matrix);
    }
    for (let i = 0; i < spokes.count; i++) {
      const a = i / spokes.count * Math.PI * 2;
      gearPose.position.set(0.37 * Math.cos(a), 0.37 * Math.sin(a), 0.09);
      gearPose.rotation.z = a;
      gearPose.updateMatrix();
      spokes.setMatrixAt(i, gearPose.matrix);
    }
    wheel.add(spokes, rivets);
    mount.add(wheel);
    torso.add(mount);
    gears.push({ wheel, side });
  });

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
    const foot = new THREE.Object3D();
    foot.position.set(0, -1.18, 0.13);
    knee.add(foot);
    hip.add(knee);
    torso.add(hip);
    legs.push({ hip, knee, foot, phase: def.phase, side: def.side });
  });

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
    const edgePts = shape.getPoints(12).map(({ x, y }) => new THREE.Vector3(x, camber(x, -y) + 0.016, -y));
    child.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(edgePts), wingEdgeMat));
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
    rib(0.08, -0.65, 1.14, -0.90);
    rib(1.14, -0.90, 2.55, -0.90);
    const hub = sphere(0.21, matBrass, 0, 0.05, 0, 10, 8);
    child.add(hub);
    child.scale.set(1.21 * side, 1, 1.38);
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
  const organs = buildOrgans(torso, terrace, matBrass, matIron, matWood);
  const shield = new THREE.Group();
  shield.name = 'bow-combat-shield';
  const shieldAnchor = new THREE.Object3D();
  shieldAnchor.position.set(0, 4.83, cinematic ? 10.5 : 4.75);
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

  const furnaceIntake = new THREE.Vector3(0, 3, 2.31);
  const towerFallback = new THREE.Vector3(-3.17, 11.05, -1.1);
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
      w.paneMat.color.set(0x594d56);
      w.paneMat.emissive.set(0xb27a46);
      w.paneMat.emissiveIntensity = 0.19;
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
    const wallMat = toonMaterial({ color: mix, map: plasterGrain });
    g.add(box(4.3, FLOOR_VIS_H - 0.08, 3.1, wallMat, 0, 0, 0));
    // 正面砖块（12 块，按权重分配颜色）
    const N = 12;
    const ids = layer.recipe;
    const colorMats = {};
    ids.forEach(id => {
      const c = new THREE.Color(TOKEN_BY_ID[id].color);
      colorMats[id] = toonMaterial({ color: c, map: plasterGrain, emissive: c, emissiveIntensity: 0.14 });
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
    lastStepIndex = 0;
    stepAlt = false;
    prevFlapSign = 0;
    seedDelay = 0.45;
    flightMode = false;
    flightK = 0;
    stepFx.clear();
    groundShadow.visible = true;
    poseWings(0, 0);
    gears.forEach(({ wheel }) => { wheel.rotation.z = 0; });
    smokePuffs.forEach(({ mesh }) => { mesh.material.opacity = 0; });
    bowlPuffs.forEach(({ sp }) => { sp.material.opacity = 0; });
    wingMat.emissiveIntensity = 0.22;
    wingMat.emissive.setRGB(0.23, 0.12, 0.05);
    torso.position.y = 0;
    torso.rotation.z = 0;
    terraceCur = terraceY;
    terrace.position.y = terraceY;
    organs.reset();
    setCombatShield(0);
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
  let seedDelay = 0.45;
  const dustPoint = new THREE.Vector3();
  const dustColors = [0xc1a782, 0xe1c796, 0xf2ddb1];
  const seedColors = [0xffe6a5, 0xfff1cc, 0xfffbe1];
  const dustOptions = { style: 'dust', speed: 1.85, up: 0.59, life: 0.68, gravity: -0.65, size: 0.76 };
  const seedOptions = { style: 'seed', speed: 0.72, up: 0.46, life: 1.9, gravity: 0.11, drag: 0.33, size: 0.32 };

  function poseWings(deploy, flap) {
    wingPivots.forEach(({ pivot, side }) => {
      const foldedZ = side * 1.12;
      const openZ = side * (0.12 + 0.31 * flap * deploy);
      pivot.rotation.z = foldedZ + (openZ - foldedZ) * deploy;
      pivot.rotation.y = side * 0.55 * (1 - deploy);
      pivot.rotation.x = Math.sin(flap) * 0.13 * deploy;
      pivot.scale.setScalar(0.58 + 0.55 * deploy);
    });
  }
  poseWings(0, 0);

  function update(dt, p) {
    const time = p.time;
    const shot = p.cinema;
    const ev = { step: false, beat: false, stepAlt: false };
    const stride = Math.max(0, Math.min(1, p.stride || 0));

    // 机械腿
    if (p.grounded && stride > 0.04) {
      walkPhase += dt * (2.0 + 5.4 * stride);
    }
    if (shot) {
      tuck = shot.tuck;
      walkPhase = time * 7.2;
    } else {
      tuck += ((p.grounded ? 0 : 1) - tuck) * Math.min(1, dt * 4.5);
    }
    const stepIdx = Math.floor((walkPhase + 0.9) / Math.PI);
    if (!shot && p.grounded && stride > 0.15 && stepIdx !== lastStepIndex) {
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

    eavesLanterns.forEach((lamp, i) => {
      lamp.rotation.z = 0.09 * Math.sin(time * 2.8 + i) + 0.31 * stride * Math.sin(walkPhase + i * 1.3);
      lamp.rotation.x = 0.05 * Math.sin(time * 3.2 + i) - 0.18 * stride * Math.cos(walkPhase + i);
    });
    vane.rotation.y = 0.8 + 0.65 * Math.sin(time * 0.63) + 0.18 * Math.sin(time * 1.64);
    banners[0].rotation.y = 0.35 + Math.sin(time * 1.2) * 0.24;
    banners[1].rotation.y = -0.52 + Math.sin(time * 1.2 + 1) * 0.26;
    for (let i = 0; i < bannerPos.count; i++) {
      const u = bannerUv.getX(i), v = bannerUv.getY(i);
      bannerPos.setY(i, (v - 1) * (0.55 - u * 0.31) - u * 0.10);
      bannerPos.setZ(i, u * Math.sin(u * 8 - time * 5) * (0.18 + stride * 0.11));
    }
    bannerPos.needsUpdate = true;

    // 躯干起伏
    const bob = p.grounded
      ? Math.sin(walkPhase * 2) * 0.065 * stride + Math.sin(time * 1.25) * 0.018
      : Math.sin(time * 2.05) * 0.17;
    torso.position.y = bob;
    torso.rotation.z = shot ? shot.bank : p.grounded ? Math.sin(walkPhase) * 0.018 * stride : Math.sin(time * 1.3) * 0.02;
    groundShadow.visible = p.grounded;
    gears.forEach(({ wheel, side }) => { wheel.rotation.z = side * (time * 0.78 + walkPhase * 0.28); });
    if (ev.step) {
      for (const leg of legs) {
        if ((leg.phase === 0) !== ev.stepAlt) continue;
        leg.foot.getWorldPosition(dustPoint);
        dustPoint.y = Math.max(0.08, dustPoint.y);
        stepFx.burst(dustPoint, dustColors, 6, dustOptions);
      }
    }
    seedDelay -= dt;
    if (seedDelay <= 0) {
      dustPoint.set(2.35 * Math.sin(time * 0.75), p.grounded ? 0.9 : 4.1, p.grounded ? 2.8 : 0.9);
      stepFx.burst(group.localToWorld(dustPoint), seedColors, p.grounded ? 3 : 2, seedOptions);
      seedDelay = p.grounded ? 0.88 : 0.62;
    }
    stepFx.update(dt);

    // 翅膀
    const targetWing = p.wingsTarget ? 1 : 0;
    if (shot) wingDeploy = shot.wings;
    else wingDeploy += (targetWing - wingDeploy) * Math.min(1, dt * 4.2);
    const d = wingDeploy * wingDeploy * (3 - 2 * wingDeploy);
    const flap = Math.sin(time * 4.4);
    const flapSign = flap >= 0 ? 1 : -1;
    if (d > 0.65 && flapSign !== prevFlapSign && flapSign > 0) { ev.beat = true; }
    prevFlapSign = flapSign;
    poseWings(d, flap);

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
    organs.update(dt, time, shot?.organAges);
    if (shot) flightK = shot.wings;
    else flightK += ((flightMode ? 1 : 0) - flightK) * Math.min(1, dt * 4);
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
      const prog = ((time * 0.24 + pf.phase) % 1 + 1) % 1;
      const drift = Math.sin(time * 0.5 + pf.phase * 6) * 0.27 + pf.drift * 0.63;
      pf.mesh.position.set(pf.x + drift * prog, pf.y + prog * 3.7, pf.z - prog * (0.7 + 2.0 * flightK));
      const sc = 0.43 + prog * 1.35;
      pf.mesh.scale.set(sc, sc * 0.71, sc);
      pf.mesh.rotation.set(0.79 + 0.30 * prog, 0.21 * pf.drift, time * 0.19 + pf.phase);
      pf.mesh.material.opacity = Math.pow(Math.sin(Math.PI * prog), 0.72) * (0.76 - 0.20 * flightK);
    });

    // 星火新城堡
    if (starToken) {
      starToken.position.y = FLOOR_BASE_Y + builtFloors * FLOOR_H + 0.35 + Math.sin(time * 2.4) * 0.12;
      starToken.rotation.y = Math.sin(time * 0.9) * 0.18;
    }

    return ev;
  }

  function poseCinema({ time, stride, tuck, wings, bank, organAges, heat }) {
    organs.setOrganTelemetry({
      compassAngle: 0.5 * Math.sin(time * 3.8), kvFill: 0.68 + 0.14 * Math.sin(time * 3),
      ragActive: true, thinkSteps: 5, verifierState: 'pass', toolState: 'calling',
      activeExperts: [0, 1, 2, 3, 4, 5, 6, 7], studentActive: true,
    });
    update(0, { time, grounded: tuck < 0.10, stride, heat, cinema: { tuck, wings, bank, organAges } });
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

  // Batch fixed beams and masonry by material. Moving teaching props stay separate.
  const fixedMats = new Set([matWood, matWoodDark, matPlaster, matPlasterTeal, matPlasterRust, matStone, stones, matIron, matBrass, sideWinMat]);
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
    setFlightVisualMode, applyLabels, setTemperatureMood,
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
