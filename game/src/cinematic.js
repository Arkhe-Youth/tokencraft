import * as THREE from '../vendor/three/three.module.js';
import { createCastle } from './castle.js';
import { addInkOutline, makeGlowSprite, toonMaterial } from './helpers.js';

const DURATION = 32;
const ACTS = [0, 8, 17, 25];
const INSTALLS = [9.18, 10.50, 11.82, 13.14, 14.46];
const CUT = 1.72;
const ATTACKS = [19.12, 20.74];
const VICTORY = 22.18;
const TAU = Math.PI * 2;
const GOLD = 0xffdc83;
const MINT = 0x94f5de;
const SKY = 0xa0d7ff;
const INK = 0x211731;
const PETALS = [0xffe4b5, 0xff9eb5, 0x9ef0df];
const ROMAN = ['I', 'II', 'III', 'IV'];
const vec = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const unit = n => Math.min(1, Math.max(0, n));
const ease = (a, b, n) => THREE.MathUtils.smoothstep(n, a, b);
const mix = THREE.MathUtils.lerp;
const actAt = t => t < 8 ? 0 : t < 17 ? 1 : t < 25 ? 2 : 3;

const TEXT = {
  zh: {
    acts: ['由来', '六岛进化', 'Boss 决战', '亲手造物'],
    nav: '选择开场幕次', sound: '开启配乐', skip: '跳过',
    lines: [
      [[0, '磁暴震断了群岛信网。'], [3.02, '蒸汽飞船《词灵号》踏轨而出。'], [5.54, '它收拢散落的词片，替人们续写残信。']],
      [[0, '巡航六座奇幻岛，长出六大器官。'], [2.24, '用注意力聚焦，用偏好校准方向。'],
        [4.49, '让记忆检索和验证带动慢思考。'], [6.70, '接通工具，把任务分给不同专家。']],
      [[0, '迎战五大夜班失控 Boss。'], [2.41, '幻觉、马屁与越权冲向船首。'], [5.07, '找出故障，用真机制一击破局。']],
      [[0, '终章登上造物台。'], [1.97, '亲手拼出能吟诗的模型。'], [4.07, '也能造一位会查手册、会派单的助手。']],
    ],
  },
  en: {
    acts: ['Origins', 'Six Islands', 'Boss Showdown', 'Build Your Own'],
    nav: 'Choose an opening act', sound: 'Enable music', skip: 'Skip',
    lines: [
      [[0, 'Magnetic storm hits.'], [1.66, 'Island telegraph breaks.'], [3.48, 'TokenCraft rides rails.'], [5.70, 'It mends broken letters.']],
      [[0, 'Sail six islands.'], [1.42, 'Grow six LLM organs.'], [3.03, 'Attention and Alignment'],
        [5.03, 'RAG memory and RLVR'], [7.01, 'MCP tools and MoE routing']],
      [[0, 'Five Night Shift Bosses.'], [1.69, 'Lies, flattery, hijacks.'], [3.68, 'Diagnose the real fault.'], [5.65, 'Break the storm.']],
      [[0, 'Enter the Agent Forge.'], [1.58, 'Build a working poet.'], [3.29, 'Or make a dispatch agent.'], [5.08, 'It reads manuals, too.']],
    ],
  },
};

function mesh(parent, geo, mat, x = 0, y = 0, z = 0) {
  const part = new THREE.Mesh(geo, mat);
  part.position.set(x, y, z);
  parent.add(part);
  return part;
}

function group(parent, name = '') {
  const node = new THREE.Group();
  node.name = name;
  parent.add(node);
  return node;
}

function basic(color, options = {}) {
  return new THREE.MeshBasicMaterial({ color, toneMapped: false, ...options });
}

function ribbon(parent, points, material, thickness = 0.12, segments = 24) {
  return mesh(parent, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), segments, thickness, 5, false), material);
}

function paperTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 80;
  const ctx = canvas.getContext('2d');
  const paper = ctx.createLinearGradient(0, 0, 128, 80);
  paper.addColorStop(0, '#fff4d1');
  paper.addColorStop(0.48, '#f5d99d');
  paper.addColorStop(1, '#a67565');
  ctx.beginPath();
  [[2, 13], [13, 6], [31, 9], [49, 4], [69, 8], [116, 2], [125, 20],
    [121, 35], [127, 54], [111, 73], [78, 72], [54, 78], [40, 73], [12, 77], [5, 57]].forEach(([x, y], i) => {
    if (i) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
  });
  ctx.closePath();
  ctx.fillStyle = paper;
  ctx.fill();
  ctx.clip();
  ctx.fillStyle = '#855749';
  ctx.fillRect(12, 13, 2, 46);
  ctx.fillStyle = '#48304a';
  ctx.font = 'bold 31px serif';
  ctx.fillText('词', 30, 43);
  ctx.fillStyle = '#a15b53';
  ctx.fillRect(76, 20, 28, 3);
  ctx.fillRect(76, 30, 20, 2);
  ctx.fillRect(29, 54, 71, 2);
  ctx.fillRect(29, 61, 53, 2);
  ctx.fillStyle = 'rgba(114,62,68,0.18)';
  for (let i = 0; i < 90; i++) ctx.fillRect((i * 29) % 128, (i * 23) % 80, 4 + i % 9, 1);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function paperPool(parent, count, texture) {
  const scraps = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 0.62), basic(0xffffff, {
    map: texture, side: THREE.DoubleSide, alphaTest: 0.42,
  }), count);
  scraps.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scraps.frustumCulled = false;
  scraps.count = 0;
  parent.add(scraps);
  return scraps;
}

function gear(parent, count, outer, root, hole, depth, material) {
  const shape = new THREE.Shape();
  for (let i = 0; i < count; i++) {
    for (const [step, r] of [[0, root], [0.14, outer], [0.58, outer], [0.72, root]]) {
      const a = (i + step) * TAU / count;
      if (!i && !step) shape.moveTo(r, 0);
      else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
  }
  shape.closePath();
  const opening = new THREE.Path();
  opening.absarc(0, 0, hole, 0, TAU, true);
  shape.holes.push(opening);
  const rim = mesh(parent, new THREE.ExtrudeGeometry(shape, {
    depth, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.10, bevelSegments: 1, steps: 1,
  }), material);
  addInkOutline(rim, 1.025, INK);
  return rim;
}

function buildEye(root, colors, orb, shard) {
  const [shell, edge, glow] = colors;
  const body = mesh(root, orb, shell);
  body.scale.set(4.05, 2.45, 2.0);
  addInkOutline(body, 1.035, INK);
  const white = mesh(root, orb, basic(0xd6baeb), 0, 0.18, 1.60);
  white.scale.set(2.93, 1.22, 0.66);
  const iris = group(root);
  iris.position.set(0, 0.19, 2.23);
  mesh(iris, new THREE.TorusGeometry(0.91, 0.16, 8, 32), edge);
  mesh(iris, new THREE.CircleGeometry(0.90, 36), glow, 0, 0, 0.04);
  const pupil = mesh(iris, orb, basic(0x1d142d), 0, 0, 0.13);
  pupil.scale.set(0.27, 0.76, 0.18);
  const catchlight = mesh(iris, orb, basic(0xfff4de), -0.19, 0.42, 0.27);
  catchlight.scale.setScalar(0.12);
  const lids = [-1, 1].map(sign => {
    const lid = group(root);
    lid.position.z = 2.15;
    ribbon(lid, [vec(-3.2, 0, -0.40), vec(-1.54, 1.31 * sign, 0.04), vec(0, 1.55 * sign, 0.22),
      vec(1.68, 1.27 * sign, 0.03), vec(3.2, 0, -0.40)], edge, 0.18);
    return lid;
  });
  const plates = [];
  for (let i = 0; i < 10; i++) {
    const a = TAU * i / 10;
    const plate = mesh(root, shard, i % 3 ? shell : edge, 4.35 * Math.cos(a), 2.96 * Math.sin(a), -0.40);
    plate.scale.set(0.49, 1.33 + 0.3 * Math.sin(a), 0.61);
    plate.rotation.z = a - Math.PI / 2;
    plates.push(plate);
  }
  return (time, attack) => {
    iris.position.x = Math.sin(time * 1.59) * (1 - attack) * 0.68;
    lids[0].position.y = attack * 0.26;
    lids[1].position.y = -attack * 0.26;
    plates.forEach((part, i) => { part.rotation.y = Math.sin(time * 2.5 + i * 0.84) * 0.75; });
  };
}

function buildClaws(root, colors, orb, shard) {
  const [shell, edge, glow] = colors;
  const jointGeo = new THREE.CylinderGeometry(0.29, 0.29, 0.36, 8);
  const core = mesh(root, shard, edge);
  core.scale.set(1.15, 2.12, 0.88);
  mesh(root, orb, glow, 0, 0, 0.82).scale.set(0.23, 0.69, 0.18);
  const claws = [-0.80, 0.96, Math.PI].map((angle, i) => {
    const arm = group(root);
    arm.rotation.z = angle;
    ribbon(arm, [vec(0, 0.75, 0), vec(0.84, 2.30, -0.2), vec(0.86, 3.69, 0.09),
      vec(0.10, 4.68, 0.76)], shell, 0.48, 22);
    const cap = mesh(arm, shard, edge, 0.65, 3.15, 0.24);
    cap.scale.set(0.7, 1.32, 0.50);
    cap.rotation.z = -0.2;
    mesh(arm, jointGeo, glow, 0.71, 3.73, 0.52).rotation.x = Math.PI / 2;
    const hinge = group(arm);
    hinge.position.set(0.10, 4.12, 0.49);
    for (let j = 0; j < 2; j++) {
      const offset = (j - 0.5) * 0.64;
      ribbon(hinge, [vec(offset, 0, 0), vec(offset - 0.43, 0.83, 0.46),
        vec(offset - 0.98, 0.64, 0.92), vec(offset - 1.12, -0.12, 1.12)], j ? edge : shell, j ? 0.22 : 0.31, 16);
      const tip = mesh(hinge, shard, glow, offset - 1.10, 0.10, 1.12);
      tip.scale.set(0.19, 0.49, 0.22);
      tip.rotation.z = -0.36;
    }
    return { arm, hinge, angle, i };
  });
  return (time, attack) => {
    core.rotation.y = time * 1.66;
    claws.forEach(({ arm, hinge, angle, i }) => {
      arm.rotation.z = angle + 0.24 * Math.sin(time * 2.8 + i) - attack * 0.28;
      arm.rotation.x = 0.13 * Math.sin(time * 2.1 - i) + attack * 0.41;
      hinge.rotation.x = -0.23 + 0.62 * attack + 0.13 * Math.sin(time * 4.5 - i);
    });
  };
}

function buildEngine(root, colors, orb, shard) {
  const [shell, edge, glow] = colors;
  const flywheel = group(root);
  gear(flywheel, 15, 3.84, 3.17, 2.31, 0.52, shell);
  gear(flywheel, 15, 3.49, 3.26, 2.98, 0.22, edge).position.z = 0.57;
  const rotor = gear(root, 8, 2.63, 2.17, 1.16, 0.44, edge);
  rotor.position.z = 0.86;
  const ring = mesh(root, new THREE.TorusGeometry(1.37, 0.09, 6, 36), glow, 0, 0, 1.36);
  const crystal = mesh(root, shard, glow, 0, 0, 1.16);
  crystal.scale.set(0.77, 1.45, 0.87);
  const satellite = group(root);
  for (const side of [-1, 1]) {
    const cog = gear(satellite, 7, 1.12, 0.87, 0.45, 0.35, shell);
    cog.position.set(3.48 * side, 1.93 * side, -0.84);
    mesh(satellite, orb, glow, cog.position.x, cog.position.y, -0.62).scale.setScalar(0.26);
  }
  return (time, attack) => {
    flywheel.rotation.z = -time * 0.89;
    rotor.rotation.z = time * 1.63;
    satellite.rotation.z = 0.21 * time;
    crystal.rotation.y = time * 2.41;
    ring.scale.setScalar(1 + 0.13 * attack);
  };
}

function buildMask(root, colors, orb, shard) {
  const [shell, edge, glow] = colors;
  const halves = [-1, 1].map((side, i) => {
    const half = group(root);
    const face = new THREE.Shape([
      new THREE.Vector2(0.10, 2.51), new THREE.Vector2(1.39, 3.24), new THREE.Vector2(3.35, 2.48),
      new THREE.Vector2(2.81, 0.18), new THREE.Vector2(1.68, -1.84), new THREE.Vector2(0.11, -2.57),
      new THREE.Vector2(0.42, -1.25), new THREE.Vector2(0.13, -0.19), new THREE.Vector2(0.43, 0.47),
    ]);
    const opening = new THREE.Path();
    opening.moveTo(0.69, 0.45);
    opening.quadraticCurveTo(1.50, 1.71, 2.53, 0.71);
    opening.quadraticCurveTo(1.50, 0.42, 0.69, 0.45);
    face.holes.push(opening);
    const plate = mesh(half, new THREE.ExtrudeGeometry(face, {
      depth: 0.31, bevelThickness: 0.13, bevelSize: 0.16, bevelSegments: 1, steps: 1,
    }), i ? edge : shell);
    plate.scale.set(side, 1, 1);
    addInkOutline(plate, 1.035, INK);
    ribbon(half, [vec(0.46 * side, -0.81, 0.56), vec(1.26 * side, -0.76, 0.56),
      vec(2.22 * side, -0.11, 0.51)], glow, 0.105);
    const eye = mesh(half, orb, glow, 1.53 * side, 0.77, -0.11);
    eye.scale.set(0.24, 0.39, 0.35);
    for (let j = 0; j < 3; j++) {
      const fin = mesh(half, shard, j === 1 ? glow : edge, side * (2.0 + j * 0.70), 2.41 - j * 0.43, -0.40);
      fin.scale.set(0.30, 1.18, 0.26);
      fin.rotation.z = -side * (0.49 + j * 0.24);
    }
    return { half, side };
  });
  return (time, attack) => halves.forEach(({ half, side }) => {
    half.position.x = side * (0.13 + 0.25 * (1 + Math.sin(time * 2.2 + side)) + attack * 0.35);
    half.position.y = 0.16 * Math.sin(time * 2.9 + side);
    half.rotation.y = side * (0.04 + 0.12 * Math.sin(time * 2.8 + side));
    half.rotation.z = side * (0.08 + 0.13 * attack);
  });
}

function buildVoid(root, colors, orb, shard) {
  const [shell, edge, glow] = colors;
  mesh(root, orb, basic(0x100f28)).scale.set(1.79, 1.76, 1.51);
  const aperture = mesh(root, new THREE.TorusGeometry(1.83, 0.09, 6, 42), glow, 0, 0, 0.17);
  const disk = group(root);
  for (let i = 0; i < 4; i++) {
    const points = Array.from({ length: 37 }, (_, step) => {
      const u = step / 36;
      const r = 1.68 + u * 3.15;
      const a = i * Math.PI / 2 + u * 2.98;
      return vec(Math.cos(a) * r, Math.sin(a) * r, Math.sin(u * Math.PI) * (i % 2 ? -1.5 : 1.3));
    });
    ribbon(disk, points, i % 2 ? edge : shell, i % 2 ? 0.21 : 0.31, 54);
    ribbon(disk, points.map(p => p.clone().multiplyScalar(0.91).add(vec(0, 0, 0.14))), glow, 0.064, 46);
    const tail = points.at(-1);
    const tip = mesh(disk, shard, edge, tail.x, tail.y, tail.z);
    tip.scale.set(0.22, 0.76, 0.37);
    tip.rotation.z = i * Math.PI / 2 + 1.20;
  }
  return (time, attack) => {
    disk.rotation.z = time * 1.37;
    disk.rotation.y = Math.sin(time * 1.32) * 0.39 + attack * 0.24;
    aperture.rotation.y = 0.16 * Math.sin(time * 1.03);
  };
}

function createAnomaly(scene, texture) {
  const body = group(scene, 'runaway-anomaly');
  body.visible = false;
  const inner = group(body, 'anomaly-form');
  const orb = new THREE.SphereGeometry(1, 22, 16);
  const shard = new THREE.OctahedronGeometry(1);
  const schemes = [
    [0x514370, 0x9381bc, 0xffa5dd], [0x7c284c, 0xe45b76, 0xffa487],
    [0x63454e, 0xd69b66, 0xfeec9b], [0x843b76, 0x3f968d, 0xffdbac],
    [0x37385d, 0x74569c, 0xd485ef],
  ];
  const forms = [buildEye, buildClaws, buildEngine, buildMask, buildVoid].map((build, i) => {
    const form = group(inner, ['relay-eye', 'iron-talons', 'clockwork-core', 'split-mask', 'memory-spiral'][i]);
    const [a, b, c] = schemes[i];
    const colors = [toonMaterial({ color: a, emissive: a, emissiveIntensity: 0.46 }),
      toonMaterial({ color: b, emissive: b, emissiveIntensity: 0.64 }), basic(c)];
    return { form, pose: build(form, colors, orb, shard) };
  });
  const haze = makeGlowSprite(0xc34c8a, 17, 0.38);
  haze.position.z = -2.7;
  body.add(haze);
  const scraps = paperPool(body, 48, texture);
  const pose = new THREE.Object3D();
  const tint = new THREE.Color();
  const arcGeo = new THREE.BufferGeometry();
  const arcs = new THREE.BufferAttribute(new Float32Array(3 * 8 * 2 * 3), 3).setUsage(THREE.DynamicDrawUsage);
  arcGeo.setAttribute('position', arcs);
  const arcMat = new THREE.LineBasicMaterial({ color: 0xe480ad, transparent: true, opacity: 0.75, depthWrite: false, toneMapped: false });
  const electric = new THREE.LineSegments(arcGeo, arcMat);
  electric.frustumCulled = false;
  body.add(electric);
  let current = -1;

  function poseAnomaly(index, time, { scale = 1, attack = 0, defeat = -1 } = {}) {
    if (index !== current) {
      current = index;
      forms.forEach(({ form }, i) => { form.visible = i === index; });
    }
    const collapse = ease(0.13, 1.20, defeat);
    const dissolve = ease(0, 1.86, defeat);
    body.visible = scale > 0.002 && dissolve < 1;
    if (!body.visible) return;
    body.scale.setScalar(scale * (1 + attack * 0.075));
    inner.visible = collapse < 1;
    inner.scale.setScalar(1 - collapse * 0.94);
    inner.rotation.z = 0.045 * Math.sin(time * 1.73) + collapse * 1.30;
    inner.rotation.y = 0.11 * Math.sin(time * 1.4) + collapse * 1.18;
    forms[index].pose(time, attack);
    haze.material.color.setHex(defeat >= 0 ? GOLD : schemes[index][1]);
    haze.material.opacity = (0.31 + attack * 0.25) * (1 - dissolve);
    haze.scale.setScalar(16 + 6 * dissolve);
    scraps.count = Math.ceil(48 * (1 - dissolve));
    for (let i = 0; i < scraps.count; i++) {
      const a = i * 2.39996 + time * (0.76 + (i % 3) * 0.24);
      const r = 4.60 + 0.66 * Math.cos(i * 7.3 + time * 2) + dissolve * (2 + i % 6);
      pose.position.set(Math.cos(a) * r, Math.sin(a) * r * 0.80 + dissolve * 2.8, Math.sin(a - time * 1.7) * (1.7 + dissolve));
      pose.rotation.set(time * 3 + i, time * 2.1 - i, -a + Math.sin(i) * 0.66);
      pose.scale.setScalar((0.30 + i % 4 * 0.11) * (1 - dissolve * 0.61));
      pose.updateMatrix();
      scraps.setMatrixAt(i, pose.matrix);
      scraps.setColorAt(i, tint.setHex(defeat >= 0 ? (i % 2 ? GOLD : 0xffa46f) : (i % 4 ? schemes[index][2] : 0xc0a9e8)));
    }
    scraps.instanceMatrix.needsUpdate = true;
    if (scraps.instanceColor) scraps.instanceColor.needsUpdate = true;
    electric.visible = collapse < 0.65;
    arcMat.color.setHex(defeat >= 0 ? GOLD : schemes[index][2]);
    arcMat.opacity = (0.56 + 0.26 * Math.sin(time * 21)) * (1 - collapse);
    for (let l = 0; l < 3; l++) {
      for (let i = 0; i < 16; i++) {
        const step = Math.floor((i + 1) / 2);
        const a = l * TAU / 3 + time * (l % 2 ? -2.1 : 1.41) + step * 0.15;
        const r = 4.06 + 0.48 * Math.sin(step * 12.22 + time * 31 + l * 7) + attack * 0.45;
        arcs.setXYZ(l * 16 + i, Math.cos(a) * r, Math.sin(a) * r * 0.86, 1.41 + Math.sin(step * 0.73 + l) * 0.58);
      }
    }
    arcs.needsUpdate = true;
  }
  return { body, pose: poseAnomaly };
}

function createAtmosphere(scene, texture) {
  const layer = group(scene, 'cinema-atmosphere');
  layer.visible = false;
  const letters = paperPool(layer, 74, texture);
  const pose = new THREE.Object3D();
  const tint = new THREE.Color();
  const puff = Array.from({ length: 14 }, (_, i) => {
    const sprite = makeGlowSprite(i % 3 ? 0x858fba : 0xe6a77f, 1, 0);
    sprite.material.blending = THREE.NormalBlending;
    layer.add(sprite);
    return sprite;
  });
  const rainGeo = new THREE.BufferGeometry();
  const drops = new THREE.BufferAttribute(new Float32Array(120 * 6), 3).setUsage(THREE.DynamicDrawUsage);
  rainGeo.setAttribute('position', drops);
  const rain = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({
    color: 0xaebde5, transparent: true, opacity: 0.24, depthWrite: false, toneMapped: false,
  }));
  rain.frustumCulled = false;
  layer.add(rain);
  const birds = group(layer, 'white-cliff-birds');
  const wings = new THREE.Shape();
  wings.moveTo(0, 0);
  wings.quadraticCurveTo(0.35, 0.26, 0.91, 0.17);
  wings.quadraticCurveTo(0.65, 0.07, 0.41, -0.16);
  wings.quadraticCurveTo(0.19, -0.12, 0, -0.17);
  wings.closePath();
  const wingGeo = new THREE.ShapeGeometry(wings, 8).rotateX(-Math.PI / 2);
  const cream = basic(0xfff4df, { side: THREE.DoubleSide });
  const bird = Array.from({ length: 9 }, (_, i) => {
    const root = group(birds);
    root.scale.setScalar(0.72 + i % 3 * 0.18);
    return { root, right: mesh(root, wingGeo, cream), left: mesh(root, wingGeo, cream) };
  });
  bird.forEach(({ left }) => { left.scale.x = -1; });
  const rays = Array.from({ length: 3 }, (_, i) => {
    const glow = makeGlowSprite(0xffd48c, 1, 0);
    glow.scale.set(13 + i * 6, 68, 1);
    glow.material.rotation = -0.37;
    glow.position.set(-35 + i * 9, 51 + i * 4, -57 + i * 12);
    layer.add(glow);
    return glow;
  });
  const fleet = group(layer, 'forge-couriers');
  const envelope = new THREE.SphereGeometry(1, 18, 12);
  const brass = toonMaterial({ color: 0xbf794b, emissive: 0xaf643f, emissiveIntensity: 0.44 });
  const enamel = toonMaterial({ color: 0x89604c, emissive: 0x573545, emissiveIntensity: 0.52 });
  const light = basic(GOLD);
  const box = new THREE.BoxGeometry(1, 1, 1);
  const rig = new THREE.TorusGeometry(0.66, 0.049, 5, 22);
  const couriers = Array.from({ length: 3 }, (_, i) => {
    const root = group(fleet);
    root.scale.setScalar([1.0, 0.83, 0.70][i]);
    mesh(root, envelope, i === 1 ? enamel : brass, 0, 0.77, 0).scale.set(1.81, 0.70, 0.70);
    for (const x of [-0.51, 0.51]) {
      mesh(root, rig, enamel, x, 0.77, 0).rotation.y = Math.PI / 2;
      mesh(root, box, enamel, x, 0.12, 0).scale.set(0.062, 0.74, 0.074);
    }
    mesh(root, envelope, enamel, 0.08, -0.34, 0).scale.set(0.86, 0.21, 0.36);
    mesh(root, envelope, light, 0.78, -0.31, 0).scale.set(0.16, 0.15, 0.13);
    const spin = mesh(root, box, brass, -0.80, -0.34, 0);
    spin.scale.set(0.073, 0.86, 0.12);
    return { root, spin };
  });

  function poseLayer(act, time, cut, intake, ship, eye, home) {
    const storm = act === 0;
    const forge = act === 3;
    layer.visible = home < 1;
    rain.visible = storm;
    birds.visible = act === 1;
    fleet.visible = forge;
    const day = act === 1 ? ease(8, 9.6, time) : 0;
    rays.forEach((ray, i) => { ray.material.opacity = day * (0.08 + i * 0.027); });
    for (let i = 0; i < puff.length; i++) {
      const cloud = puff[i];
      const u = (time * 0.48 + i / puff.length) % 1;
      const fog = i > 7;
      cloud.visible = storm || (act === 1 && time < 10.6);
      if (!cloud.visible) continue;
      const sc = fog ? 10 + 6 * u : 1.4 + 3.5 * u;
      cloud.scale.set(sc * (fog ? 1.8 : 1.28), sc * (fog ? 0.39 : 0.72), 1);
      if (fog) cloud.position.set(-26 + i % 7 * 3.8 + 4.3 * u, 0.55 + i % 3 * 0.79, -30 + (i - 8) * 5.9);
      else cloud.position.copy(ship).addScaledVector(pose.position.set((i % 2 ? 1 : -1) * (0.83 + u * 2.8),
        2.25 + u * 2.55, -1.3 - u * 4.5), 1);
      cloud.material.opacity = Math.sin(Math.PI * u) * (fog ? 0.47 : 0.42) * (1 - ease(8.5, 10.55, time));
    }
    if (storm) {
      for (let i = 0; i < 120; i++) {
        const u = (i * 0.618034 + time * 0.89) % 1;
        const x = eye.x + ((i * 59) % 101 - 50) * 0.51 + u * 5;
        const y = eye.y + 8.3 - u * 21;
        const z = eye.z - 23 + ((i * 83) % 109) * 0.45;
        drops.setXYZ(i * 2, x, y, z);
        drops.setXYZ(i * 2 + 1, x - 0.25, y + 0.64, z - 0.13);
      }
      drops.needsUpdate = true;
    }
    if (birds.visible) {
      bird.forEach(({ root, right, left }, i) => {
        const t = time - 8;
        const a = t * 0.76 + i * 0.25;
        root.position.copy(ship).add(pose.position.set(-12 + Math.cos(a) * (13 + i * 0.78),
          6.5 + Math.sin(a * 2.6) * 1.2 + i % 3, -7 + Math.sin(a) * 14 + i * 0.32));
        root.rotation.set(0.13 * Math.cos(a * 2.6), a, -0.29);
        right.rotation.z = Math.sin(t * 15 - i * 0.48) * 0.70;
        left.rotation.z = -right.rotation.z;
      });
    }
    if (forge) {
      couriers.forEach(({ root, spin }, i) => {
        const a = (time - 25) * 0.61 + i * 2.2;
        root.position.copy(ship).add(pose.position.set(Math.sin(a) * (7 + i * 2), 3.2 + Math.cos(a * 1.2) * 1.38,
          Math.cos(a) * (6.3 + i * 2.3)));
        root.rotation.set(0.1 * Math.sin(a), a + 0.42, 0.1 * Math.cos(a));
        root.scale.setScalar([1.0, 0.83, 0.70][i] * (1 - home));
        spin.rotation.x = time * 17 + i;
      });
    }
    let drawn = 0;
    if (storm || forge) {
      for (let i = 0; i < 74; i++) {
        const a = i * 2.39996;
        const age = time - CUT - (i % 13) * 0.10;
        let scale;
        if (storm) {
          const caught = ease(4.55 + (i % 11) * 0.17, 5.68 + (i % 12) * 0.17, time);
          if (age < 0 || caught >= 1) continue;
          const flight = 1 - Math.exp(-age * 1.05);
          const chord = Math.sin(caught * Math.PI);
          pose.position.copy(cut);
          pose.position.x += Math.cos(a) * (2.7 + i % 9) * flight + age * 0.39;
          pose.position.y += (Math.sin(a) * 4.9 - i % 6 * 0.31) * flight - age * 0.46;
          pose.position.z += Math.sin(a * 0.7) * (3.0 + i % 8) * flight + age * 1.18;
          pose.position.lerp(intake, caught);
          pose.position.x += chord * Math.cos(a + caught * 6.2) * (2.3 + i % 4);
          pose.position.y += chord * (1.1 + Math.sin(a + caught * 5.1) * 1.55);
          scale = (0.37 + i % 4 * 0.12) * (1 - caught * 0.82) * ease(0, 0.24, age);
        } else {
          const u = (time * 0.24 + i / 74) % 1;
          const spread = 1.3 + u * 10;
          pose.position.set(ship.x + Math.cos(a) * spread, ship.y + 1.9 + Math.sin(a * 0.82) * 4 + u * 4.7,
            ship.z + Math.sin(a) * spread * 1.28 - u * 2);
          scale = (0.20 + i % 4 * 0.10) * Math.sin(u * Math.PI) * (1 - home);
        }
        pose.rotation.set(time * 3.6 + i * 1.3, time * 5.2 + a, a + time);
        pose.scale.setScalar(scale);
        pose.updateMatrix();
        letters.setMatrixAt(drawn, pose.matrix);
        letters.setColorAt(drawn, tint.setHex(forge ? PETALS[i % PETALS.length] : i % 4 ? GOLD : SKY));
        drawn++;
      }
    }
    letters.count = drawn;
    letters.instanceMatrix.needsUpdate = true;
    if (letters.instanceColor) letters.instanceColor.needsUpdate = true;
  }
  return { layer, pose: poseLayer };
}

function createOverlay() {
  const overlay = document.getElementById('cinemaOverlay') || document.createElement('div');
  overlay.id = 'cinemaOverlay';
  overlay.classList.add('tc-cinema', 'hidden');
  overlay.hidden = true;
  if (!overlay.parentNode) document.body.append(overlay);

  function element(tag, classes, parent) {
    const node = document.createElement(tag);
    node.className = classes;
    parent.append(node);
    return node;
  }
  overlay.replaceChildren();
  const top = element('div', 'tc-cinema-bar top', overlay);
  const bottom = element('div', 'tc-cinema-bar bottom', overlay);
  const subtitle = element('div', 'tc-cinema-sub', bottom);
  subtitle.setAttribute('aria-live', 'polite');
  subtitle.setAttribute('aria-atomic', 'true');
  const nav = element('nav', 'tc-cinema-acts', top);
  const dots = ROMAN.map(number => {
    const button = element('button', 'tc-cinema-dot', nav);
    button.type = 'button';
    element('span', 'tc-cinema-act-number', button).textContent = number;
    const label = element('span', 'tc-cinema-act-label', button);
    return { button, label };
  });
  const actions = element('div', 'tc-cinema-actions', top);
  const sound = element('button', 'tc-cinema-sound', actions);
  const skip = element('button', 'tc-cinema-skip', actions);
  sound.type = skip.type = 'button';
  return { overlay, subtitle, nav, dots, sound, skip };
}

export function createCinematic({ scene, camera, world, castle, fx, audio, getLang, onFinish }) {
  const ui = createOverlay();
  const scratch = vec();
  const screen = vec();
  const origin = vec();
  const target = vec();
  const intake = vec();
  const relay = vec(-17, 8.62, -22.75);
  const skyStrike = vec(-8, 35, -41);
  const eye = vec();
  const look = vec();
  const shake = vec();
  const portOffset = vec();
  const ages = INSTALLS.map(() => -1);
  let texture, anomaly, movieCastle, atmosphere;
  let active = false, time = 0, actIdx = 0, home, signaled = -1;
  let installedLanguage, caption, openingFocus;
  let liveWanted = null, liveShown = null, liveAge = 0, liveTime = 0, bossFrame = null, bossLast = null;
  let soundPending = false;

  function getAnomaly() {
    texture ||= paperTexture();
    anomaly ||= createAnomaly(scene, texture);
    return anomaly;
  }

  function prepareMovie() {
    if (movieCastle) return;
    getAnomaly();
    movieCastle = createCastle({ cinematic: true });
    movieCastle.group.name = 'cinema-token-craft';
    movieCastle.group.visible = false;
    scene.add(movieCastle.group);
    atmosphere = createAtmosphere(scene, texture);
  }

  function soundLocked() {
    return !audio?.isReady?.() || audio?.suspended === true || audio?.state === 'suspended';
  }

  function syncSound() {
    const hidden = typeof audio?.init !== 'function' || !soundLocked();
    if (ui.sound.hidden !== hidden) ui.sound.hidden = hidden;
    ui.sound.disabled = soundPending;
  }

  async function enableSound() {
    if (soundPending || !soundLocked() || typeof audio?.init !== 'function') return;
    soundPending = true;
    syncSound();
    try {
      await audio?.init?.();
    } catch {
      // A rejected unlock leaves the button available for another gesture.
    } finally {
      soundPending = false;
      syncSound();
    }
  }

  function refreshLanguage() {
    installedLanguage = /^en(?:[-_]|$)/i.test(getLang?.() || '') ? TEXT.en : TEXT.zh;
    ui.nav.setAttribute('aria-label', installedLanguage.nav);
    ui.dots.forEach(({ button, label }, i) => {
      label.textContent = ' ' + installedLanguage.acts[i];
      button.setAttribute('aria-label', ROMAN[i] + ' ' + installedLanguage.acts[i]);
    });
    ui.sound.textContent = installedLanguage.sound;
    ui.skip.textContent = installedLanguage.skip;
    syncOverlay();
  }

  function syncOverlay() {
    const local = time - ACTS[actIdx];
    const current = active && time < 31.78
      ? installedLanguage.lines[actIdx].findLast(([start]) => local >= start)[1]
      : '';
    if (current !== caption) {
      caption = current;
      ui.subtitle.textContent = current;
    }
    const leaving = active && time >= 30.75;
    if (ui.overlay.classList.contains('leaving') !== leaving) ui.overlay.classList.toggle('leaving', leaving);
    syncSound();
  }

  function cueAct(index) {
    if (signaled === index) return;
    signaled = index;
    audio?.setCinemaAct?.(index + 1);
  }

  function captureHome() {
    return {
      eye: camera.position.clone(), rotation: camera.quaternion.clone(), fov: camera.fov, zoom: camera.zoom,
      offset: camera.filmOffset, view: camera.view && { ...camera.view },
      ship: castle.group.position.clone(), shipRotation: castle.group.rotation.clone(), shipVisible: castle.group.visible,
    };
  }

  function restoreCamera() {
    camera.position.copy(home.eye);
    camera.quaternion.copy(home.rotation);
    camera.fov = home.fov;
    camera.zoom = home.zoom;
    camera.filmOffset = home.offset;
    camera.view = home.view;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }

  function placeShip(t) {
    const ship = movieCastle.group;
    const endRail = -38 + 22 * ease(2.4, 8.6, 8);
    let wings = 0, tuck = 0, bank = 0;
    if (t < 8) {
      const railZ = -38 + 22 * ease(2.4, 8.6, t);
      ship.position.set(-17, world?.terrainHeight?.(-17, railZ) ?? 0, railZ);
      ship.rotation.set(0, 0, 0);
      ship.visible = t >= 2.10;
    } else if (t < 17) {
      const soar = ease(8.13, 11.60, t);
      wings = ease(8.02, 9.53, t);
      tuck = ease(8.20, 9.44, t);
      ship.position.set(mix(-17, -13, ease(8, 17, t)), 29 * soar, mix(endRail, 7, ease(8, 17, t)));
      ship.rotation.set(-0.19 * Math.sin(Math.PI * soar), 0.21 * ease(8, 16, t), 0);
      bank = 0.11 * Math.sin((t - 8) * 1.23) * wings;
      ship.visible = true;
    } else if (t < 25) {
      const sail = ease(17, 25, t);
      ship.position.set(mix(-13, -11, sail), 29 + sail * 1.1, mix(7, 15, sail));
      ship.rotation.set(0, mix(0.21, 0.03, sail), 0);
      wings = tuck = 1;
      bank = 0.056 * Math.sin(t * 2.5);
      ship.visible = true;
    } else {
      const approach = ease(25, 32, t);
      const touchdown = ease(29.6, 32, t);
      portOffset.set(-24, 11.1, -17.1);
      ship.position.copy(portOffset).lerp(home.ship, approach);
      ship.position.y += 2.1 * Math.sin(approach * Math.PI);
      ship.rotation.set(mix(0, home.shipRotation.x, touchdown), mix(0.76, home.shipRotation.y,
        ease(27.6, 32, t)), mix(0, home.shipRotation.z, touchdown));
      wings = tuck = 1 - touchdown;
      bank = (1 - touchdown) * 0.115 * Math.sin((t - 25) * 1.1);
      ship.visible = true;
    }
    for (let i = 0; i < INSTALLS.length; i++) ages[i] = t - INSTALLS[i];
    const stride = (1 - ease(7.64, 8.78, t)) * ease(2.22, 3.22, t);
    movieCastle.poseCinema({ time: t, stride, tuck, wings, bank, organAges: ages, heat: 0.78 + 0.17 * Math.sin(t * 4.2) });
  }

  function shieldPulse(t, hit) {
    const d = t - hit;
    return ease(-0.16, 0, d) * (1 - ease(0.08, 0.66, d));
  }

  function poseMovieBoss(t) {
    const fighting = actAt(t) === 2;
    const { body } = anomaly;
    if (!fighting) {
      body.visible = false;
      movieCastle.setCombatShield(0);
      return;
    }
    const ship = movieCastle.group.position;
    const local = t - 17;
    const hit = Math.max(...ATTACKS.map(at => shieldPulse(t, at)));
    const rise = ease(17, 18.55, t);
    body.position.set(ship.x + 3.0 + Math.sin(local * 1.18) * 0.97, ship.y + 6.8 + rise * 4.45 + 0.31 * Math.sin(t * 2.7),
      ship.z + 22.6 - hit * 1.1);
    movieCastle.getCinemaAnchor('shield', target);
    body.lookAt(target);
    anomaly.pose(0, t, { scale: 0.56 + rise * 0.74, attack: hit, defeat: t < VICTORY ? -1 : t - VICTORY });
    movieCastle.setCombatShield(hit, body.position);
  }

  function poseCamera(t) {
    const ship = movieCastle.group.position;
    let fov;
    if (t < 8) {
      const tilt = ease(0, 2.25, t);
      const track = ease(2.18, 3.45, t);
      eye.set(mix(1.1, -11, tilt), mix(23.7, 9.7, tilt), mix(-3, -8.4, tilt));
      eye.lerp(scratch.set(ship.x + 5.03, 2.42 + 0.13 * Math.sin(t * 2.4), ship.z + 13.42), track);
      look.set(-17.1, mix(6.0, 8.3, tilt), -23.9);
      look.lerp(scratch.set(ship.x, 3.37, ship.z + 0.18), track);
      fov = mix(47, 50, track);
    } else if (t < 17) {
      const orbit = ease(8, 17, t);
      const a = Math.atan2(5.03, 13.42) + TAU * orbit;
      const r = mix(14.33, 19.4, orbit) + Math.sin(Math.PI * orbit) * 1.3;
      eye.set(ship.x + Math.sin(a) * r, ship.y + mix(2.47, 10.2, ease(8, 16.6, t)), ship.z + Math.cos(a) * r);
      look.set(ship.x, ship.y + mix(3.37, 4.26, orbit), ship.z + 0.18);
      fov = mix(50, 56, orbit);
    } else if (t < 25) {
      const charge = ease(17, 19.30, t);
      const recoil = ease(23.0, 25, t);
      eye.set(ship.x + mix(14.1, -10.2, charge) - recoil * 2.1, ship.y + mix(8.3, 6.35, charge) + recoil * 2.8,
        ship.z + mix(-10.9, -14.8, charge) - recoil * 3);
      look.set(ship.x + mix(0.89, 0.10, charge), ship.y + mix(6.1, 6.7, charge) + recoil * 0.6, ship.z + mix(9.9, 10.9, charge));
      fov = mix(52, 49, charge) + recoil * 6;
    } else {
      const drift = ease(25, 29.4, t);
      eye.set(ship.x + mix(16.3, 20.3, drift), ship.y + mix(10.5, 12.0, drift), ship.z + mix(23.7, 15.6, drift));
      look.set(ship.x - 2.6, ship.y + 3.7, ship.z - 1.7);
      fov = 50;
    }
    const narrow = Math.max(0, 1 - camera.aspect);
    eye.lerpVectors(look, eye, Math.max(1, (0.90 / Math.max(0.25, camera.aspect)) ** 0.66));
    fov += narrow * 13;
    const landing = ease(28.55, 32, t);
    eye.lerp(home.eye, landing);
    camera.position.copy(eye).addScaledVector(shake, 1 - landing);
    camera.lookAt(look);
    camera.quaternion.slerp(home.rotation, landing);
    camera.fov = mix(fov, home.fov, landing);
    camera.zoom = mix(1, home.zoom, landing);
    camera.filmOffset = mix(0, home.offset, landing);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }

  function renderMovie(t) {
    const act = actAt(t);
    placeShip(t);
    poseMovieBoss(t);
    poseCamera(t);
    const ship = movieCastle.group.position;
    const flash = act === 0
      ? shieldPulse(t, CUT) * 0.78 + shieldPulse(t, CUT + 0.19) * 0.38
      : act === 2 ? Math.max(shieldPulse(t, VICTORY) * 0.72, ...ATTACKS.map(at => shieldPulse(t, at) * 0.43)) : 0;
    const homeMix = ease(30.17, 32, t);
    const cloud = ease(9.75, 11.7, t) * (1 - ease(24.1, 25, t));
    world?.setCinemaEnvironment?.({ act, time: t, broken: t >= CUT, flash, cloud, home: homeMix });
    movieCastle.getCinemaAnchor('furnace', intake);
    atmosphere.pose(act, t, relay, intake, ship, eye, homeMix);
  }

  function strikeShip(ship) {
    const { body } = anomaly;
    body.localToWorld(origin.set(0, 0.12, 1.85));
    ship.getCinemaAnchor('shield', target);
    fx?.lightningArc?.(origin, target, 0xff658e, { duration: 0.46 });
    fx?.shockwave?.(target, MINT, { duration: 0.61 });
    fx?.triggerShake?.(0.38, 0.4);
    audio?.shieldBlock?.();
  }

  function breakBoss(ship) {
    const { body } = anomaly;
    body.localToWorld(target.set(0, 0.14, 0.92));
    ship.getCinemaAnchor('lighthouse', origin);
    fx?.lightningArc?.(origin, target, GOLD, { beam: true, duration: 0.78 });
    ship.getCinemaAnchor('airship', origin);
    fx?.lightningArc?.(origin, target, MINT, { beam: true, duration: 0.65 });
    fx?.shockwave?.(target, GOLD, { duration: 0.86 });
    fx?.petalBurst?.(target, [GOLD, 0xffefbe, 0xffa986], 64);
    audio?.bossDefeat?.();
  }

  const events = [
    [CUT, () => {
      fx?.lightningArc?.(skyStrike, relay, SKY, { duration: 0.52 });
      fx?.shockwave?.(relay, SKY, { duration: 0.76 });
      fx?.petalBurst?.(relay, [SKY, GOLD, 0xf1bacb], 39);
      fx?.triggerShake?.(0.49, 0.42);
      audio?.lightning?.();
    }],
    [3.65, () => audio?.steamWhistle?.()],
    [8, () => cueAct(1)],
    [9.04, () => fx?.shockwave?.(movieCastle.group.position, 0xc4e8fa, { duration: 1.09 })],
    ...INSTALLS.map((at, i) => [at, () => {
      movieCastle.getOrganAnchor(i, origin);
      fx?.shockwave?.(origin, i % 2 ? MINT : GOLD, { duration: 0.76 });
      audio?.organInstall?.(i);
    }]),
    [17, () => cueAct(2)],
    [17.38, () => audio?.bossAlarm?.()],
    ...ATTACKS.map(at => [at, () => strikeShip(movieCastle)]),
    [VICTORY, () => breakBoss(movieCastle)],
    [25, () => cueAct(3)],
    [25.34, () => {
      movieCastle.getCinemaAnchor('lighthouse', origin);
      fx?.petalBurst?.(origin, PETALS, 65);
    }],
    [27.18, () => {
      movieCastle.getCinemaAnchor('furnace', origin);
      fx?.shockwave?.(origin, GOLD, { duration: 0.94 });
      fx?.petalBurst?.(origin, PETALS, 45);
    }],
  ];

  function selectAct(index) {
    actIdx = index;
    ui.dots.forEach(({ button }, i) => {
      button.classList.toggle('active', i === index);
      button.setAttribute('aria-pressed', String(i === index));
      if (i === index) button.setAttribute('aria-current', 'step');
      else button.removeAttribute('aria-current');
    });
  }

  function runFrom(index, autoplay) {
    prepareMovie();
    if (!active) {
      openingFocus = document.activeElement;
      home = captureHome();
      stopBossFrame();
      castle.setCombatShield?.(0);
      if (camera.view?.enabled) camera.clearViewOffset();
      castle.group.visible = false;
    }
    fx?.clear?.();
    active = true;
    time = ACTS[index];
    signaled = -1;
    ui.overlay.hidden = false;
    ui.overlay.classList.remove('hidden', 'leaving');
    ui.overlay.classList.add('active');
    selectAct(index);
    cueAct(index);
    world?.getCinemaRelayAnchor?.(relay);
    shake.set(0, 0, 0);
    renderMovie(time);
    refreshLanguage();
    if (!autoplay) ui.skip.focus?.({ preventScroll: true });
  }

  function start({ autoplay = false } = {}) {
    runFrom(0, autoplay);
  }

  function replay() {
    start();
  }

  function jumpToAct(index) {
    if (!Number.isInteger(index) || index < 0 || index >= ACTS.length) return;
    if (!active) {
      runFrom(index, true);
      return;
    }
    if (time === ACTS[index]) return;
    fx?.clear?.();
    shake.set(0, 0, 0);
    time = ACTS[index];
    selectAct(index);
    cueAct(index);
    renderMovie(time);
    syncOverlay();
  }

  function finish(skipped) {
    if (!active) return;
    active = false;
    fx?.clear?.();
    movieCastle.group.visible = false;
    movieCastle.setCombatShield(0);
    atmosphere.layer.visible = false;
    anomaly.body.visible = false;
    world?.setCinemaEnvironment?.(null);
    castle.group.visible = home.shipVisible;
    restoreCamera();
    home = null;
    ui.overlay.classList.remove('active', 'leaving');
    ui.overlay.classList.add('hidden');
    ui.overlay.hidden = true;
    syncOverlay();
    if (ui.overlay.contains(document.activeElement)) openingFocus?.focus?.({ preventScroll: true });
    openingFocus = null;
    audio?.setCinemaAct?.(0);
    syncLiveBoss();
    onFinish?.({ skipped });
  }

  function skip() {
    finish(true);
  }

  function update(dt) {
    const elapsed = Number.isFinite(dt) && dt > 0 ? dt : 0;
    if (!active) {
      if (typeof requestAnimationFrame !== 'function' && liveShown) advanceLiveBoss(elapsed);
      return false;
    }
    const next = Math.min(DURATION, time + elapsed);
    for (const [at, perform] of events) {
      if (time < at && next >= at) {
        placeShip(at);
        poseMovieBoss(at);
        perform();
      }
    }
    time = next;
    if (actIdx !== actAt(time)) selectAct(actAt(time));
    if (time >= DURATION) {
      finish(false);
      return true;
    }
    shake.set(0, 0, 0);
    fx?.sampleShake?.(elapsed, shake);
    renderMovie(time);
    syncOverlay();
    return true;
  }

  function stopBossFrame() {
    if (bossFrame !== null) cancelAnimationFrame(bossFrame);
    bossFrame = bossLast = null;
  }

  function frameBoss(now) {
    bossFrame = null;
    if (!liveShown || active) return;
    advanceLiveBoss(bossLast === null ? 0 : Math.min(0.10, (now - bossLast) * 0.001));
    bossLast = now;
    if (anomaly.body.visible) scheduleBossFrame();
  }

  function scheduleBossFrame() {
    if (bossFrame === null && typeof requestAnimationFrame === 'function') bossFrame = requestAnimationFrame(frameBoss);
  }

  function advanceLiveBoss(dt) {
    liveAge += dt;
    liveTime += dt;
    const { body } = anomaly;
    const { bossIdx, state } = liveShown;
    const attack = state === 'attack' ? 1 - ease(0.11, 0.63, liveAge) : 0;
    const compact = ease(0.47, 1.10, camera.aspect);
    const beside = mix(-1.65, -3.3, compact);
    const forward = mix(3.55, 5.35, compact);
    castle.group.localToWorld(body.position.set(beside, 8.35 + 0.25 * Math.sin(liveTime * 2.65), forward - attack * 0.48));
    camera.updateWorldMatrix(true, false);
    const depth = -scratch.copy(body.position).applyMatrix4(camera.matrixWorldInverse).z;
    let scale = mix(0.58, 0.84, compact);
    if (depth > camera.near) {
      const p = camera.projectionMatrix.elements;
      const sideLimit = mix(0.24, 0.50, compact);
      screen.copy(body.position).project(camera);
      screen.x = THREE.MathUtils.clamp(screen.x, -sideLimit, sideLimit);
      screen.y = THREE.MathUtils.clamp(screen.y, 0.36, 0.55);
      body.position.copy(screen).unproject(camera);
      const roomX = (0.94 - Math.abs(screen.x)) * depth / p[0];
      const roomY = (0.95 - screen.y) * depth / p[5];
      scale = Math.min(scale, roomX / 5.4, roomY / 4.5);
    }
    castle.getCinemaAnchor('shield', target);
    scratch.copy(target).lerp(camera.position, 0.78);
    scratch.y = Math.min(body.position.y - 0.28, scratch.y);
    body.lookAt(scratch);
    anomaly.pose(bossIdx, liveTime, {
      scale, attack, defeat: state === 'defeated' ? liveAge : -1,
    });
    castle.setCombatShield?.(attack, body.position);
  }

  function syncLiveBoss() {
    if (active) return;
    if (!liveWanted) {
      stopBossFrame();
      liveShown = null;
      if (anomaly) anomaly.body.visible = false;
      castle.setCombatShield?.(0);
      return;
    }
    getAnomaly();
    const changed = !liveShown || liveWanted.bossIdx !== liveShown.bossIdx || liveWanted.state !== liveShown.state;
    liveShown = liveWanted;
    if (changed) liveAge = 0;
    advanceLiveBoss(0);
    if (changed && liveShown.state === 'attack') strikeShip(castle);
    if (changed && liveShown.state === 'defeated') breakBoss(castle);
    if (anomaly.body.visible) scheduleBossFrame();
  }

  function setBossPresence(spec) {
    if (!spec?.active) {
      if (!liveWanted) return;
      liveWanted = null;
    } else {
      const bossIdx = Number.isInteger(spec.bossIdx) && spec.bossIdx >= 0 && spec.bossIdx < 5 ? spec.bossIdx : 0;
      const state = spec.state === 'attack' || spec.state === 'defeated' ? spec.state : 'idle';
      if (liveWanted?.bossIdx === bossIdx && liveWanted.state === state) return;
      liveWanted = { bossIdx, state };
    }
    syncLiveBoss();
  }

  ui.dots.forEach(({ button }, i) => button.addEventListener('click', () => jumpToAct(i)));
  ui.skip.addEventListener('click', skip);
  ui.sound.addEventListener('click', enableSound);
  selectAct(0);
  refreshLanguage();

  return {
    start, skip, replay, jumpToAct, update, refreshLanguage, setBossPresence,
    isActive: () => active,
    getState: () => ({ active, actIdx, time, duration: DURATION }),
  };
}
