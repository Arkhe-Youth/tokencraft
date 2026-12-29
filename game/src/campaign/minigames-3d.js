// TokenCraft 1.01 - 6 Open-Frame Artisanal 3D Spatial Mini-Game Engines (12 Chapter Contraptions + 12 Bespoke 3D Toys + Boss Rune Arena)
// Mounted directly inside the Three.js r187 3D world with raycast click/drag, dynamic 2x HiDPI labels, zero Z-fighting, and headless safety.

import * as DefaultTHREE from '../../vendor/three/three.module.js';
import {
  DEFAULT_CHARACTER_ROSTER,
  createChapterSession,
  stepMiniGame,
  pokeChapterToy,
  evaluateBossWave,
  resolveEngineId,
  getCampaignChapter,
  localizeText,
} from './campaign-kernel.js';

function clamp(v, lo, hi, fallback = lo) {
  const n = Number(v);
  return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : fallback;
}

export function createMiniGame3DStage({
  THREE = DefaultTHREE,
  scene = null,
  camera = null,
  domElement = null,
  audio = null,
  onStateChange = null,
  onStageComplete = null,
} = {}) {
  const rootGroup = new THREE.Group();
  rootGroup.name = 'tc-campaign-3d-stage';
  rootGroup.visible = false;
  if (scene && typeof scene.add === 'function') {
    scene.add(rootGroup);
  }

  // Open-center filigree brass astrolabe frame (NO opaque gray frying-pan disc!)
  const stageFrameGroup = new THREE.Group();
  stageFrameGroup.name = 'tc-campaign-open-frame';
  rootGroup.add(stageFrameGroup);

  const railGroup = new THREE.Group();
  railGroup.name = 'tc-campaign-rail-bar';
  stageFrameGroup.add(railGroup);

  const rigGroup = new THREE.Group();
  rigGroup.name = 'tc-campaign-rig';
  rootGroup.add(rigGroup);

  const fxGroup = new THREE.Group();
  fxGroup.name = 'tc-campaign-fx';
  rootGroup.add(fxGroup);

  // Shared artisanal low-draw-call geometries (open hollow astrolabe frame)
  const geos = {
    astroOuter: new THREE.TorusGeometry(2.36, 0.05, 12, 64),
    astroInner: new THREE.TorusGeometry(2.10, 0.024, 10, 56),
    bossRingOuter: new THREE.TorusGeometry(2.18, 0.052, 12, 64),
    bossRingInner: new THREE.TorusGeometry(1.78, 0.026, 10, 52),
    railTimber: new THREE.BoxGeometry(4.16, 0.075, 0.26),
    railTrim: new THREE.BoxGeometry(4.22, 0.032, 0.036),
    finialTick: new THREE.BoxGeometry(0.06, 0.045, 0.28),
    tileTray: new THREE.BoxGeometry(0.72, 0.14, 0.54),
    tileIvory: new THREE.BoxGeometry(0.62, 0.28, 0.44),
    tallBox: new THREE.BoxGeometry(0.58, 1.28, 0.58),
    slimBar: new THREE.BoxGeometry(4.6, 0.10, 0.22),
    unitBox: new THREE.BoxGeometry(1, 1, 1),
    unitCyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 18),
    drumCyl: new THREE.CylinderGeometry(0.22, 0.22, 0.78, 18),
    flutedBarrel: new THREE.CylinderGeometry(0.24, 0.34, 1.05, 12),
    glassTube: new THREE.CylinderGeometry(0.52, 0.52, 2.24, 20, 1, true),
    orb: new THREE.SphereGeometry(0.25, 18, 14),
    berryLobe: new THREE.SphereGeometry(0.32, 16, 14),
    bead: new THREE.SphereGeometry(0.10, 12, 10),
    ring: new THREE.TorusGeometry(0.52, 0.062, 10, 32),
    wheelRim: new THREE.TorusGeometry(0.18, 0.032, 8, 20),
    gearRim: new THREE.TorusGeometry(0.42, 0.07, 10, 24),
    cone: new THREE.ConeGeometry(0.30, 0.84, 16),
    lightCone: new THREE.ConeGeometry(0.44, 2.6, 16, 1, true),
    islandRock: new THREE.ConeGeometry(0.48, 0.62, 7),
    prism: new THREE.CylinderGeometry(0.32, 0.32, 0.78, 6),
    crystalSpire: new THREE.CylinderGeometry(0.14, 0.34, 1.22, 6),
    octa: new THREE.OctahedronGeometry(0.34, 0),
  };

  function stdMat(color, opts = {}) {
    const m = new THREE.MeshStandardMaterial({
      color,
      roughness: opts.roughness ?? 0.45,
      metalness: opts.metalness ?? 0.24,
      emissive: opts.emissive ?? 0x000000,
      emissiveIntensity: opts.emissiveIntensity ?? 0,
      transparent: Boolean(opts.transparent),
      opacity: opts.opacity ?? 1,
      side: opts.doubleSide ? THREE.DoubleSide : THREE.FrontSide,
      depthWrite: opts.transparent ? false : true,
      polygonOffset: Boolean(opts.polygonOffset),
      polygonOffsetFactor: opts.polygonOffset ? -2 : 0,
      polygonOffsetUnits: opts.polygonOffset ? -4 : 0,
    });
    if (opts.transparent) {
      m.userData.tcSkipGeometry = true;
    }
    return m;
  }

  const mats = {
    walnut: stdMat(0x4a2f1d, { roughness: 0.66, metalness: 0.10 }),
    stonePier: stdMat(0x4d5866, { roughness: 0.74, metalness: 0.12 }),
    ivoryTile: stdMat(0xfff1d2, { roughness: 0.42, metalness: 0.06, emissive: 0x3b2810, emissiveIntensity: 0.12 }),
    parchment: stdMat(0xf5e2ba, { roughness: 0.58, metalness: 0.05 }),
    velvetRoyal: stdMat(0x6e233c, { roughness: 0.62, metalness: 0.12, emissive: 0x280814, emissiveIntensity: 0.18 }),
    emeraldLeaf: stdMat(0x2fa866, { roughness: 0.46, metalness: 0.12, emissive: 0x104a28, emissiveIntensity: 0.22 }),
    rubyBerry: stdMat(0xd92b3a, { roughness: 0.32, metalness: 0.18, emissive: 0x6e0e18, emissiveIntensity: 0.34 }),
    brass: stdMat(0xe5af54, { roughness: 0.30, metalness: 0.68 }),
    copper: stdMat(0xd67c42, { roughness: 0.36, metalness: 0.58 }),
    steelRail: stdMat(0x98a8b8, { roughness: 0.32, metalness: 0.74 }),
    goldGlow: stdMat(0xffd47e, { roughness: 0.28, metalness: 0.38, emissive: 0xffa834, emissiveIntensity: 0.58 }),
    tealGlow: stdMat(0x7fe0cf, { roughness: 0.28, metalness: 0.28, emissive: 0x36b8a4, emissiveIntensity: 0.54 }),
    violetGlow: stdMat(0xb698ff, { roughness: 0.30, metalness: 0.28, emissive: 0x7c54e6, emissiveIntensity: 0.52 }),
    coralWarn: stdMat(0xff6e58, { roughness: 0.32, metalness: 0.24, emissive: 0xd93824, emissiveIntensity: 0.60 }),
    obsidian: stdMat(0x1f283a, { roughness: 0.50, metalness: 0.38 }),
    glassClear: stdMat(0xbfeef2, { transparent: true, opacity: 0.26, emissive: 0x4ca8b0, emissiveIntensity: 0.25, doubleSide: true }),
    beamGold: stdMat(0xffe08a, { transparent: true, opacity: 0.32, emissive: 0xffc452, emissiveIntensity: 0.72, doubleSide: true }),
    beamTeal: stdMat(0x88f4e2, { transparent: true, opacity: 0.30, emissive: 0x3bd4be, emissiveIntensity: 0.68, doubleSide: true }),
    beamViolet: stdMat(0xc88cff, { transparent: true, opacity: 0.32, emissive: 0x9b52ff, emissiveIntensity: 0.76, doubleSide: true }),
    beamCoral: stdMat(0xff7860, { transparent: true, opacity: 0.34, emissive: 0xe63c22, emissiveIntensity: 0.74, doubleSide: true }),
    fogTeal: stdMat(0x88cfc8, { transparent: true, opacity: 0.22, polygonOffset: true }),
  };

  const astroBrassMat = mats.brass.clone();
  astroBrassMat.userData = { ...(astroBrassMat.userData || {}), tcSkipGeometry: true };
  mats.astroBrass = astroBrassMat;
  const astroCopperMat = mats.copper.clone();
  astroCopperMat.userData = { ...(astroCopperMat.userData || {}), tcSkipGeometry: true };
  mats.astroCopper = astroCopperMat;

  // Build airy open-center filigree brass astrolabe ring + narrow timber/brass rail
  const astroOuterMesh = new THREE.Mesh(geos.astroOuter, astroBrassMat);
  astroOuterMesh.rotation.x = Math.PI * 0.5;
  astroOuterMesh.position.y = -0.04;
  stageFrameGroup.add(astroOuterMesh);

  const astroInnerMesh = new THREE.Mesh(geos.astroInner, astroCopperMat);
  astroInnerMesh.rotation.x = Math.PI * 0.5;
  astroInnerMesh.position.y = -0.04;
  stageFrameGroup.add(astroInnerMesh);

  for (let i = 0; i < 8; i += 1) {
    const ang = (i / 8) * Math.PI * 2;
    const tick = new THREE.Mesh(geos.finialTick, i % 2 === 0 ? mats.goldGlow : mats.brass);
    tick.position.set(Math.cos(ang) * 2.23, -0.04, Math.sin(ang) * 2.23);
    tick.rotation.y = -ang + Math.PI * 0.5;
    stageFrameGroup.add(tick);
  }

  const railTimberMesh = new THREE.Mesh(geos.railTimber, mats.walnut);
  railTimberMesh.position.set(0, -0.035, 0);
  railGroup.add(railTimberMesh);

  const railFrontTrim = new THREE.Mesh(geos.railTrim, mats.brass);
  railFrontTrim.position.set(0, -0.015, 0.135);
  const railBackTrim = new THREE.Mesh(geos.railTrim, mats.brass);
  railBackTrim.position.set(0, -0.015, -0.135);
  railGroup.add(railFrontTrim, railBackTrim);

  // ==================== Dynamic 2x HiDPI Auto-Measured 3D Label Sprites ====================
  const spriteTextures = [];
  function resolvePillPalette(themeHint, fgHint) {
    const t = String(themeHint || '').toLowerCase();
    if (t === 'boss' || t.includes('3d1920') || t.includes('crimson')) {
      return {
        bgTop: 'rgba(54, 16, 26, 0.95)',
        bgBot: 'rgba(32, 10, 18, 0.96)',
        borderOuter: '#f2a65a',
        borderInner: 'rgba(255, 198, 168, 0.55)',
        fg: '#ffe5dc',
      };
    }
    if (t === 'good' || t.includes('b8fff0') || t.includes('e8fff9')) {
      return {
        bgTop: 'rgba(13, 48, 46, 0.95)',
        bgBot: 'rgba(10, 30, 36, 0.96)',
        borderOuter: '#7fe0cf',
        borderInner: 'rgba(255, 226, 158, 0.56)',
        fg: '#dcfff7',
      };
    }
    return {
      bgTop: 'rgba(16, 31, 46, 0.95)',
      bgBot: 'rgba(11, 21, 34, 0.96)',
      borderOuter: '#e8b658',
      borderInner: 'rgba(255, 232, 174, 0.52)',
      fg: fgHint && String(fgHint).startsWith('#f') ? fgHint : '#fff4da',
    };
  }

  function makeLabelSprite(text, bgHint = 'slate', fgHint = '#fff4da', scale = 0.40) {
    const fullText = String(text ?? '').trim();
    if (typeof document === 'undefined') {
      const dummy = new THREE.Object3D();
      dummy.userData.labelText = fullText;
      return dummy;
    }

    const dpr = 2;
    const logicalH = 68;
    const fontSpec = '800 28px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, sans-serif';

    const probeCanvas = document.createElement('canvas');
    const probeCtx = probeCanvas.getContext('2d');
    let textW = fullText.length * 26;
    if (probeCtx) {
      probeCtx.font = fontSpec;
      textW = probeCtx.measureText(fullText).width;
    }
    const logicalW = Math.max(220, Math.ceil(textW + 56));

    const canvas = document.createElement('canvas');
    canvas.width = logicalW * dpr;
    canvas.height = logicalH * dpr;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const pal = resolvePillPalette(bgHint, fgHint);
      ctx.scale(dpr, dpr);

      const grad = ctx.createLinearGradient(0, 4, 0, logicalH - 4);
      grad.addColorStop(0, pal.bgTop);
      grad.addColorStop(1, pal.bgBot);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(4, 4, logicalW - 8, logicalH - 8, 18);
      ctx.fill();

      // Outer gold border
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = pal.borderOuter;
      ctx.stroke();

      // Inner fine gold border (double gold border craftsmanship)
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = pal.borderInner;
      ctx.beginPath();
      ctx.roundRect(9, 9, logicalW - 18, logicalH - 18, 13);
      ctx.stroke();

      ctx.font = fontSpec;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(4, 9, 16, 0.78)';
      ctx.fillText(fullText, logicalW * 0.5, logicalH * 0.5 + 2.2);
      ctx.fillStyle = pal.fg;
      ctx.fillText(fullText, logicalW * 0.5, logicalH * 0.5 + 0.8);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    spriteTextures.push(tex);

    const spMat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
    spMat.userData.tcSkipGeometry = true;
    const sp = new THREE.Sprite(spMat);
    const heightWorld = scale * 0.86;
    const widthWorld = heightWorld * (canvas.width / canvas.height);
    sp.scale.set(widthWorld, heightWorld, 1);
    sp.userData.labelText = fullText;
    return sp;
  }

  let activeEngineId = 'E1_PRESS';
  let activeSession = null;
  let bossChoiceHandler = null;
  let toyPokeHandler = null;
  let interactiveMeshes = [];
  let dynamicActors = {};
  let burstParticles = [];
  let clockTime = 0;
  let lastCamAnchorPos = new THREE.Vector3(9999, 9999, 9999);
  let lastCamAspect = -1;
  let lastAnchoredBossMode = null;
  let dragState = { active: false, startX: 0 };

  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();
  const tmpForward = new THREE.Vector3();
  const tmpCamPos = new THREE.Vector3();

  function clearRig() {
    while (rigGroup.children.length > 0) {
      rigGroup.remove(rigGroup.children[0]);
    }
    while (fxGroup.children.length > 0) {
      fxGroup.remove(fxGroup.children[0]);
    }
    while (spriteTextures.length > 0) {
      const t = spriteTextures.pop();
      t.dispose?.();
    }
    interactiveMeshes = [];
    dynamicActors = {};
    burstParticles = [];
  }

  function spawnSparkBurst(localPos, colorMat = mats.goldGlow, count = 8) {
    for (let i = 0; i < count; i += 1) {
      const angle = (i / count) * Math.PI * 2;
      const m = new THREE.Mesh(geos.bead, colorMat);
      m.position.copy(localPos);
      fxGroup.add(m);
      burstParticles.push({
        mesh: m,
        vx: Math.cos(angle) * 1.9,
        vy: 1.4 + (i % 3) * 0.4,
        vz: Math.sin(angle) * 1.9,
        life: 0.52,
      });
    }
  }

  function anchorToCamera(forceSnap = false) {
    if (!camera || typeof camera.getWorldDirection !== 'function') return;
    tmpCamPos.copy(camera.position);
    const camAspect = Number(camera.aspect) > 0 ? Number(camera.aspect) : 1.6;
    const isBossBeat = activeSession?.beat === 'boss_duel' || activeSession?.beat === 'chapter_clear';
    const aspectChanged = Math.abs(camAspect - lastCamAspect) > 0.018;
    const beatModeChanged = isBossBeat !== lastAnchoredBossMode;

    if (!forceSnap && !aspectChanged && !beatModeChanged && tmpCamPos.distanceTo(lastCamAnchorPos) < 6.8) {
      return;
    }
    lastCamAnchorPos.copy(tmpCamPos);
    lastCamAspect = camAspect;
    lastAnchoredBossMode = isBossBeat;

    camera.getWorldDirection(tmpForward);
    if (tmpForward.lengthSq() < 1e-6) tmpForward.set(0, -0.2, -1).normalize();

    // Auto-adapt stage distance for narrow portrait viewports (e.g. 390x844) so 3D contraptions never clip horizontally
    const aspectScale = camAspect < 0.85 ? (0.88 / Math.max(0.42, camAspect)) : 1.0;
    const baseDist = isBossBeat ? 8.2 : 8.4;
    const dist = baseDist * aspectScale;
    const yDrop = camAspect < 0.85 ? -0.32 : -0.52;

    rootGroup.position.set(
      tmpCamPos.x + tmpForward.x * dist,
      tmpCamPos.y + tmpForward.y * dist + yDrop,
      tmpCamPos.z + tmpForward.z * dist,
    );
    const yaw = Math.atan2(tmpCamPos.x - rootGroup.position.x, tmpCamPos.z - rootGroup.position.z);
    rootGroup.rotation.set(isBossBeat ? 0.10 : 0.15, yaw, 0);
  }

  function registerHit(obj, actionPayload) {
    if (!obj) return obj;
    if (obj.isMesh) {
      obj.userData.tcAction = actionPayload;
      interactiveMeshes.push(obj);
    } else if (typeof obj.traverse === 'function') {
      obj.traverse(child => {
        if (child.isMesh) {
          child.userData.tcAction = actionPayload;
          interactiveMeshes.push(child);
        }
      });
    }
    return obj;
  }

  // ==================== Artisanal Modular Part Builders ====================
  function makeSpokedWheel(radius = 0.18, rimMat = mats.brass) {
    const g = new THREE.Group();
    const s = radius / 0.18;
    const rim = new THREE.Mesh(geos.wheelRim, rimMat);
    rim.scale.setScalar(s);
    g.add(rim);
    const hub = new THREE.Mesh(geos.unitCyl, mats.copper);
    hub.rotation.x = Math.PI * 0.5;
    hub.scale.set(0.08 * s, 0.06 * s, 0.08 * s);
    g.add(hub);
    for (let k = 0; k < 2; k += 1) {
      const spoke = new THREE.Mesh(geos.unitBox, rimMat);
      spoke.scale.set(0.32 * s, 0.032 * s, 0.025 * s);
      spoke.rotation.z = k * Math.PI * 0.5;
      g.add(spoke);
    }
    return g;
  }

  function makeToothedGear(radius = 0.44, mat = mats.brass, toothCount = 8) {
    const g = new THREE.Group();
    const s = radius / 0.42;
    const rim = new THREE.Mesh(geos.gearRim, mat);
    rim.scale.setScalar(s);
    g.add(rim);
    const hub = new THREE.Mesh(geos.unitCyl, mats.copper);
    hub.rotation.x = Math.PI * 0.5;
    hub.scale.set(0.24 * s, 0.11 * s, 0.24 * s);
    g.add(hub);
    for (let i = 0; i < 2; i += 1) {
      const arm = new THREE.Mesh(geos.unitBox, mat);
      arm.scale.set(0.76 * s, 0.07 * s, 0.06 * s);
      arm.rotation.z = (i * Math.PI) * 0.5;
      g.add(arm);
    }
    for (let t = 0; t < toothCount; t += 1) {
      const a = (t / toothCount) * Math.PI * 2;
      const tooth = new THREE.Mesh(geos.unitBox, mat);
      tooth.scale.set(0.11 * s, 0.13 * s, 0.11 * s);
      tooth.position.set(Math.cos(a) * (0.48 * s), Math.sin(a) * (0.48 * s), 0);
      tooth.rotation.z = a;
      g.add(tooth);
    }
    return g;
  }

  function makeBeveledWordTile(isCursor, isOpaque) {
    const g = new THREE.Group();
    const trayMat = isCursor ? mats.goldGlow : (isOpaque ? mats.copper : mats.brass);
    const bodyMat = isOpaque ? mats.coralWarn : (isCursor ? mats.goldGlow : mats.ivoryTile);
    const tray = new THREE.Mesh(geos.tileTray, trayMat);
    const body = new THREE.Mesh(geos.tileIvory, bodyMat);
    body.position.y = 0.15;
    g.add(tray, body);
    return g;
  }

  function makeFloatingIsland(radiusScale, capMat, hasVolcano = false) {
    const g = new THREE.Group();
    const rock = new THREE.Mesh(geos.islandRock, mats.stonePier);
    rock.rotation.x = Math.PI;
    rock.scale.set(radiusScale * 0.92, 0.85, radiusScale * 0.92);
    rock.position.y = -0.18;
    const cap = new THREE.Mesh(geos.prism, capMat);
    cap.scale.set(radiusScale * 1.15, 0.22, radiusScale * 1.15);
    cap.position.y = 0.14;
    g.add(rock, cap);
    if (hasVolcano) {
      const crater = new THREE.Mesh(geos.cone, mats.coralWarn);
      crater.scale.set(0.55, 0.52, 0.55);
      crater.position.y = 0.42;
      g.add(crater);
    }
    return g;
  }

  function makeParchmentScroll(bodyMat = mats.parchment, sealMat = mats.coralWarn) {
    const g = new THREE.Group();
    const roll = new THREE.Mesh(geos.unitCyl, bodyMat);
    roll.rotation.z = Math.PI * 0.5;
    roll.scale.set(0.28, 0.62, 0.28);
    const knobL = new THREE.Mesh(geos.unitCyl, mats.walnut);
    knobL.rotation.z = Math.PI * 0.5;
    knobL.scale.set(0.14, 0.78, 0.14);
    const ribbon = new THREE.Mesh(geos.ring, sealMat);
    ribbon.rotation.y = Math.PI * 0.5;
    ribbon.scale.setScalar(0.30);
    g.add(roll, knobL, ribbon);
    return g;
  }

  function makeWarhammer(headMat = mats.goldGlow) {
    const g = new THREE.Group();
    const handle = new THREE.Mesh(geos.unitCyl, mats.walnut);
    handle.scale.set(0.09, 0.95, 0.09);
    handle.position.y = -0.25;
    const head = new THREE.Mesh(geos.tileIvory, headMat);
    head.scale.set(1.15, 1.15, 1.05);
    head.position.y = 0.24;
    const band = new THREE.Mesh(geos.unitBox, mats.brass);
    band.scale.set(0.32, 0.36, 0.50);
    band.position.y = 0.24;
    g.add(handle, head, band);
    return g;
  }

  // ==================== 12 Chapter-Distinct Beat 1 3D Toys ====================
  function buildBeat1ToyRig(chId, toyPoked, lang) {
    const en = lang === 'en';
    const toyGroup = new THREE.Group();

    if (chId === 'ch01') {
      // Sculpted ruby-red strawberry segments + green leaf crown + brass letterpress frame + splitter blade + 3 golden 'r' pearls
      const frameL = new THREE.Mesh(geos.unitBox, mats.brass);
      frameL.scale.set(0.14, 0.75, 0.68);
      frameL.position.set(-0.92, 0.38, 0);
      const frameR = frameL.clone();
      frameR.position.x = 0.92;
      const frameTop = new THREE.Mesh(geos.unitBox, mats.brass);
      frameTop.scale.set(1.98, 0.11, 0.22);
      frameTop.position.set(0, 0.80, 0);
      toyGroup.add(frameL, frameR, frameTop);

      const spread = toyPoked ? 0.44 : 0.18;
      [-1, 0, 1].forEach((seg, idx) => {
        const lobe = new THREE.Mesh(geos.berryLobe, mats.rubyBerry);
        const rScale = idx === 1 ? 1.05 : 0.88;
        lobe.scale.set(0.85 * rScale, 1.05 * rScale, 0.92 * rScale);
        lobe.position.set(seg * spread, 0.38, 0);
        toyGroup.add(lobe);
      });
      for (let lf = 0; lf < 4; lf += 1) {
        const leaf = new THREE.Mesh(geos.unitBox, mats.emeraldLeaf);
        leaf.scale.set(0.42, 0.06, 0.16);
        leaf.position.set(Math.cos(lf * 1.57) * 0.18, 0.72, Math.sin(lf * 1.57) * 0.18);
        leaf.rotation.y = lf * 1.57;
        toyGroup.add(leaf);
      }
      const blade = new THREE.Mesh(geos.unitBox, toyPoked ? mats.tealGlow : mats.coralWarn);
      blade.scale.set(0.06, 0.56, 0.76);
      blade.position.set(0, toyPoked ? 0.44 : 0.98, 0);
      toyGroup.add(blade);

      if (toyPoked) {
        [-0.78, 0, 0.78].forEach((px) => {
          const pearl = new THREE.Mesh(geos.orb, mats.goldGlow);
          pearl.scale.setScalar(0.68);
          pearl.position.set(px, 0.98, 0.48);
          toyGroup.add(pearl);
          const pLbl = makeLabelSprite('r', 'good', '#dcfff7', 0.28);
          pLbl.position.set(px, 1.32, 0.48);
          rigGroup.add(pLbl);
        });
      }
    } else if (chId === 'ch02') {
      // Glowing constellation astrolabe compass + 3 semantic star orbs
      const g1 = new THREE.Mesh(geos.ring, mats.brass);
      g1.scale.setScalar(1.55);
      g1.position.y = 0.62;
      const g2 = new THREE.Mesh(geos.ring, toyPoked ? mats.tealGlow : mats.copper);
      g2.scale.setScalar(1.22);
      g2.rotation.y = Math.PI * 0.35;
      g2.position.y = 0.62;
      const needle = new THREE.Mesh(geos.cone, mats.goldGlow);
      needle.scale.set(0.45, 1.25, 0.45);
      needle.rotation.z = toyPoked ? -0.45 : 0.55;
      needle.position.y = 0.62;
      toyGroup.add(g1, g2, needle);
      [[-0.85, 0.95], [-0.42, 1.08], [1.05, 0.42]].forEach(([ox, oy], idx) => {
        const star = new THREE.Mesh(geos.octa, idx < 2 && toyPoked ? mats.tealGlow : mats.goldGlow);
        star.scale.setScalar(0.56);
        star.position.set(ox, oy, 0.35);
        toyGroup.add(star);
      });
    } else if (chId === 'ch03') {
      // Twin clockwork royal train cars with spoked wheels & rotary phase dials
      [-0.78, 0.78].forEach((cx, idx) => {
        const body = new THREE.Mesh(geos.tileIvory, mats.velvetRoyal);
        body.position.set(cx, 0.44, 0);
        const roof = new THREE.Mesh(geos.drumCyl, mats.brass);
        roof.rotation.z = Math.PI * 0.5;
        roof.scale.set(0.95, 0.88, 0.55);
        roof.position.set(cx, 0.62, 0);
        toyGroup.add(body, roof);
        [-0.22, 0.22].forEach(wx => {
          [-0.24, 0.24].forEach(wz => {
            const w = makeSpokedWheel(0.14);
            w.position.set(cx + wx, 0.20, wz);
            toyGroup.add(w);
          });
        });
        const dial = makeToothedGear(0.28, toyPoked ? mats.tealGlow : mats.brass, 6);
        dial.rotation.x = Math.PI * 0.5;
        dial.rotation.z = toyPoked ? idx * 0.55 : 0;
        dial.position.set(cx, 0.14, 0.38);
        toyGroup.add(dial);
      });
    } else if (chId === 'ch04') {
      // 3-color prism searchlight lantern
      const housing = new THREE.Mesh(geos.flutedBarrel, mats.brass);
      housing.rotation.z = -Math.PI * 0.42;
      housing.scale.set(0.75, 0.75, 0.75);
      housing.position.set(-0.95, 0.58, 0);
      const crystal = new THREE.Mesh(geos.prism, toyPoked ? mats.tealGlow : mats.violetGlow);
      crystal.scale.set(1.1, 1.2, 1.1);
      crystal.position.set(0.65, 0.58, 0);
      toyGroup.add(housing, crystal);
      if (toyPoked) {
        [mats.beamGold, mats.beamTeal, mats.beamViolet].forEach((bm, idx) => {
          const ray = new THREE.Mesh(geos.lightCone, bm);
          ray.rotation.z = Math.PI * 0.5 + (idx - 1) * 0.22;
          ray.scale.set(0.45, 0.55, 0.45);
          ray.position.set(-0.12, 0.58 + (idx - 1) * 0.18, 0);
          toyGroup.add(ray);
        });
      }
    } else if (chId === 'ch05') {
      // 4-ring glass-and-brass steam piston with +x bypass pipe
      const glass = new THREE.Mesh(geos.glassTube, mats.glassClear);
      glass.scale.set(0.68, 0.62, 0.68);
      glass.position.y = 0.72;
      toyGroup.add(glass);
      for (let r = 0; r < 4; r += 1) {
        const ring = new THREE.Mesh(geos.ring, toyPoked ? mats.tealGlow : mats.brass);
        ring.rotation.x = Math.PI * 0.5;
        ring.scale.setScalar(0.72);
        ring.position.y = 0.22 + r * 0.34;
        toyGroup.add(ring);
      }
      const pipe = new THREE.Mesh(geos.unitCyl, toyPoked ? mats.tealGlow : mats.copper);
      pipe.scale.set(0.12, 1.2, 0.12);
      pipe.position.set(-0.58, 0.68, 0);
      const cap = new THREE.Mesh(geos.orb, mats.goldGlow);
      cap.scale.setScalar(0.78);
      cap.position.set(0, toyPoked ? 1.22 : 0.28, 0);
      toyGroup.add(pipe, cap);
    } else if (chId === 'ch06') {
      // Mini Loss Valley curved rails + 4-wheeled brass ore cart
      for (let i = 0; i < 9; i += 1) {
        const t = (i / 8) * 2 - 1;
        const tie = new THREE.Mesh(geos.unitBox, mats.walnut);
        tie.scale.set(0.16, 0.05, 0.46);
        tie.position.set(t * 1.15, 0.24 + t * t * 0.62, 0);
        toyGroup.add(tie);
      }
      const cx = toyPoked ? 0.0 : -0.95;
      const cy = toyPoked ? 0.42 : 0.92;
      const cart = new THREE.Mesh(geos.tileIvory, toyPoked ? mats.tealGlow : mats.brass);
      cart.position.set(cx, cy, 0);
      toyGroup.add(cart);
    } else if (chId === 'ch07') {
      // Copper brew cauldron + Top-P iris ring + 5 mini floating islands
      const pot = new THREE.Mesh(geos.flutedBarrel, mats.copper);
      pot.scale.set(1.1, 0.52, 1.1);
      pot.position.set(0, 0.32, 0.35);
      const iris = new THREE.Mesh(geos.ring, mats.brass);
      iris.rotation.x = Math.PI * 0.5;
      iris.scale.setScalar(toyPoked ? 1.65 : 0.95);
      iris.position.set(0, 0.62, -0.25);
      toyGroup.add(pot, iris);
      for (let k = 0; k < 5; k += 1) {
        const isl = makeFloatingIsland(toyPoked ? 0.45 : (k === 0 ? 0.65 : 0.28), k === 4 && toyPoked ? mats.coralWarn : mats.tealGlow);
        isl.position.set((k - 2) * 0.55, 0.68, -0.35);
        toyGroup.add(isl);
      }
    } else if (chId === 'ch08') {
      // Rolled scrolls + mini twin-hook salvage blimp
      [-0.75, 0, 0.75].forEach((sx, idx) => {
        const sc = makeParchmentScroll(idx === 1 && toyPoked ? mats.tealGlow : mats.parchment);
        sc.position.set(sx, idx === 1 && toyPoked ? 0.68 : 0.24, 0);
        toyGroup.add(sc);
      });
      const hull = new THREE.Mesh(geos.orb, mats.goldGlow);
      hull.scale.set(1.55, 0.82, 0.88);
      hull.position.set(0, 1.18, 0);
      const hookL = new THREE.Mesh(geos.unitCyl, mats.brass);
      hookL.scale.set(0.05, 0.46, 0.05);
      hookL.position.set(-0.14, 0.88, 0);
      const hookR = hookL.clone();
      hookR.position.x = 0.14;
      toyGroup.add(hull, hookL, hookR);
    } else if (chId === 'ch09') {
      // Sculpted twin-pan balance scale + SFT mold
      const post = new THREE.Mesh(geos.unitCyl, mats.brass);
      post.scale.set(0.18, 1.05, 0.18);
      post.position.y = 0.54;
      const beam = new THREE.Mesh(geos.unitBox, mats.copper);
      beam.scale.set(2.1, 0.09, 0.12);
      beam.position.y = 1.05;
      beam.rotation.z = toyPoked ? -0.18 : 0.22;
      const panL = new THREE.Mesh(geos.prism, mats.tealGlow);
      panL.scale.set(0.75, 0.22, 0.75);
      panL.position.set(-0.92, toyPoked ? 0.52 : 0.78, 0);
      const panR = new THREE.Mesh(geos.prism, toyPoked ? mats.brass : mats.coralWarn);
      panR.scale.set(0.75, 0.22, 0.75);
      panR.position.set(0.92, toyPoked ? 0.82 : 0.52, 0);
      toyGroup.add(post, beam, panL, panR);
    } else if (chId === 'ch10') {
      // 3 multi-tooth meshing CoT gears + mini verifier hammer
      [-0.78, 0, 0.78].forEach((gx, idx) => {
        const gear = makeToothedGear(0.36, toyPoked ? mats.tealGlow : mats.brass, 8);
        gear.position.set(gx, 0.58 + (idx === 1 ? 0.12 : 0), 0);
        toyGroup.add(gear);
      });
      const hm = makeWarhammer(mats.goldGlow);
      hm.scale.setScalar(0.62);
      hm.position.set(0, 1.18, 0.25);
      hm.rotation.z = toyPoked ? -0.35 : 0.35;
      toyGroup.add(hm);
    } else if (chId === 'ch11') {
      // Violet X-ray lockbox + exposed Trojan scarab bug
      const crate = new THREE.Mesh(geos.tileIvory, mats.walnut);
      crate.scale.set(1.35, 1.65, 1.35);
      crate.position.set(0, 0.36, 0);
      const arch = new THREE.Mesh(geos.ring, mats.beamViolet);
      arch.scale.setScalar(1.35);
      arch.position.set(toyPoked ? 0 : -0.75, 0.62, 0.22);
      toyGroup.add(crate, arch);
      if (toyPoked) {
        const bug = new THREE.Mesh(geos.octa, mats.coralWarn);
        bug.scale.setScalar(0.68);
        bug.position.set(0, 0.86, 0.15);
        toyGroup.add(bug);
      }
    } else {
      // ch12: 8-crystal MoE crown + 3x3 Vision Patch tiles
      for (let t = 0; t < 8; t += 1) {
        const ang = Math.PI * 0.12 + (t / 7) * Math.PI * 0.76;
        const active = toyPoked ? (t === 2 || t === 5) : true;
        const sp = new THREE.Mesh(geos.crystalSpire, active ? (t % 2 === 0 ? mats.goldGlow : mats.tealGlow) : mats.obsidian);
        sp.scale.set(0.55, active ? 0.78 : 0.52, 0.55);
        sp.position.set(Math.cos(ang) * 1.15, 0.52, -Math.sin(ang) * 0.65);
        toyGroup.add(sp);
      }
      for (let p = 0; p < 3; p += 1) {
        const patch = new THREE.Mesh(geos.unitBox, mats.tealGlow);
        patch.scale.set(0.24, 0.24, 0.08);
        patch.position.set(-0.32 + p * 0.32, 0.38, 0.48);
        toyGroup.add(patch);
      }
    }

    rigGroup.add(registerHit(toyGroup, { type: 'poke_toy' }));
    const lblText = toyPoked
      ? (en ? '3D Mechanism Triggered!' : '3D 教具演示已触发!')
      : localizeText(activeSession.chapter.toy.actionLabel, lang);
    const lbl = makeLabelSprite(lblText, toyPoked ? 'good' : 'slate', '#fff4da', 0.44);
    lbl.position.set(0, 1.56, 0);
    rigGroup.add(lbl);
    dynamicActors.toyMesh = toyGroup;
  }

  // ==================== Build Full 3D Rig Matching Beat & EngineId ====================
  function rebuildRig() {
    clearRig();
    if (!activeSession) return;
    const beat = activeSession.beat;
    const st = activeSession.stageState;
    const lang = activeSession.lang || 'zh-CN';
    const en = lang === 'en';

    const isBossBeat = beat === 'boss_duel' || beat === 'chapter_clear';
    stageFrameGroup.visible = !isBossBeat;
    railGroup.visible = !isBossBeat;

    // Beat 1: 12 Bespoke Interactive 3D Mentor Mini-Toys
    if (beat === 'mentor_intro') {
      buildBeat1ToyRig(activeSession.chapter.id, activeSession.toyPoked, lang);
      return;
    }

    // Beat 5: Open Golden/Crimson Boss Rune Arena + 3 Unobstructed Flanking Counter-Runes
    // Open stage center: zero opaque disc and zero generic red sphere so central 3D GLB Boss stands 100% unobstructed!
    if (isBossBeat) {
      const bs = activeSession.bossState;
      const cleared = beat === 'chapter_clear' || bs.bossHp <= 0;

      const outerRune = new THREE.Mesh(geos.bossRingOuter, cleared ? mats.tealGlow : mats.goldGlow);
      outerRune.rotation.x = Math.PI * 0.5;
      outerRune.position.y = 0.02;
      const innerRune = new THREE.Mesh(geos.bossRingInner, cleared ? mats.tealGlow : mats.coralWarn);
      innerRune.rotation.x = Math.PI * 0.5;
      innerRune.position.y = 0.02;
      rigGroup.add(outerRune, innerRune);

      for (let r = 0; r < 6; r += 1) {
        const ra = (r / 6) * Math.PI * 2;
        const stud = new THREE.Mesh(geos.octa, cleared ? mats.tealGlow : mats.brass);
        stud.scale.set(0.32, 0.22, 0.32);
        stud.position.set(Math.cos(ra) * 1.98, 0.04, Math.sin(ra) * 1.98);
        rigGroup.add(stud);
      }

      const realBossName = activeSession.resolvedBossName ||
        localizeText(activeSession.chapter.bossName, lang) ||
        localizeText(DEFAULT_CHARACTER_ROSTER[activeSession.chapter.bossId]?.name, lang);
      const bannerText = cleared
        ? (en ? `${realBossName} · Defeated!` : `${realBossName} · 已击破!`)
        : (en ? `${realBossName} · Wave ${bs.waveIndex}/3` : `${realBossName} · 第 ${bs.waveIndex}/3 回合`);
      const tag = makeLabelSprite(bannerText, cleared ? 'good' : 'boss', '#ffe5dc', 0.46);
      tag.position.set(0, 2.38, 0);
      rigGroup.add(tag);

      if (!cleared) {
        // 3 Flanking Tactical Counter-Runes (left, lower-front, right): central 3D GLB Boss 100% unobstructed!
        const waveIdx = Math.max(0, Math.min(2, bs.waveIndex - 1));
        const waveSpec = activeSession.chapter.bossWaves[waveIdx];
        const nodeCoords = [
          [-2.08, 1.04, 0.54],
          [0.0, 0.32, 1.88],
          [2.08, 1.04, 0.54],
        ];
        const shieldNodes = [];
        const shieldRings = [];
        for (let i = 0; i < 3; i += 1) {
          const [nx, ny, nz] = nodeCoords[i];
          const nodeGroup = new THREE.Group();
          nodeGroup.position.set(nx, ny, nz);

          const core = new THREE.Mesh(geos.octa, i === 1 ? mats.tealGlow : mats.goldGlow);
          core.scale.setScalar(0.88);
          const gimbal = new THREE.Mesh(geos.ring, mats.brass);
          gimbal.scale.setScalar(0.76);
          nodeGroup.add(core, gimbal);

          rigGroup.add(registerHit(nodeGroup, { type: 'boss_choice', choiceIndex: i }));
          shieldNodes.push({ group: nodeGroup, baseY: ny });
          shieldRings.push(gimbal);

          const choiceObj = waveSpec?.choices?.[i];
          const rawChoiceLbl = choiceObj ? localizeText(choiceObj.label, lang) : '';
          const nodeText = rawChoiceLbl ? `${i + 1} · ${rawChoiceLbl}` : `${i + 1}`;
          const nodeSp = makeLabelSprite(nodeText, 'slate', '#fff4da', 0.31);
          nodeSp.position.set(nx, ny + 0.56, nz);
          rigGroup.add(nodeSp);
        }
        dynamicActors.shieldNodes = shieldNodes;
        dynamicActors.shieldRings = shieldRings;
      }
      dynamicActors.bossArenaRing = innerRune;
      return;
    }

    // ==================== 12 Artisanal Multi-Part 3D Mini-Game Contraptions ====================
    const eid = activeEngineId;

    if (eid === 'E1_PRESS') {
      // Brass roller conveyor frame + spinning end-drums + belt slats + overhead stamper/laser gantry + ivory-brass tiles
      const railF = new THREE.Mesh(geos.slimBar, mats.brass);
      railF.position.set(0, 0.20, 0.36);
      const railB = railF.clone();
      railB.position.z = -0.36;
      rigGroup.add(railF, railB);

      const drums = [];
      [-2.28, 2.28].forEach(dx => {
        const drum = new THREE.Mesh(geos.drumCyl, mats.copper);
        drum.rotation.x = Math.PI * 0.5;
        drum.position.set(dx, 0.18, 0);
        rigGroup.add(drum);
        drums.push(drum);
      });
      dynamicActors.conveyorDrums = drums;

      for (let s = -5; s <= 5; s += 1) {
        const slat = new THREE.Mesh(geos.unitBox, mats.obsidian);
        slat.scale.set(0.32, 0.05, 0.66);
        slat.position.set(s * 0.40, 0.22, 0);
        rigGroup.add(slat);
      }

      // Gantry posts & crossbar
      [-2.22, 2.22].forEach(px => {
        const post = new THREE.Mesh(geos.unitCyl, mats.brass);
        post.scale.set(0.14, 1.52, 0.14);
        post.position.set(px, 0.88, -0.34);
        rigGroup.add(post);
      });
      const beam = new THREE.Mesh(geos.slimBar, mats.brass);
      beam.position.set(0, 1.64, -0.18);
      rigGroup.add(beam);

      const count = st.tiles.length;
      const span = Math.min(4.2, Math.max(1.5, (count - 1) * 0.84));
      st.tiles.forEach((tileText, idx) => {
        const x = count === 1 ? 0 : -span * 0.5 + (idx / (count - 1)) * span;
        const isOpaque = String(tileText).startsWith('#');
        const tileGroup = makeBeveledWordTile(idx === st.cursor, isOpaque);
        tileGroup.position.set(x, 0.34, 0);
        rigGroup.add(registerHit(tileGroup, { type: 'pointer', index: idx, fire: true }));
        const sp = makeLabelSprite(String(tileText).replace(/#\d+/, ''), idx === st.cursor ? 'good' : 'slate', '#fff4da', 0.35);
        sp.position.set(x, 0.94, 0);
        rigGroup.add(sp);
      });

      const headX = count <= 1 ? 0 : -span * 0.5 + (st.cursor / (count - 1)) * span;
      const carriage = new THREE.Group();
      carriage.position.set(headX, 1.44, 0);
      const slider = new THREE.Mesh(geos.tileTray, mats.brass);
      slider.position.y = 0.18;
      const toolHead = new THREE.Mesh(
        st.tool === 'laser' ? geos.cone : geos.tileIvory,
        st.tool === 'laser' ? mats.coralWarn : mats.goldGlow,
      );
      if (st.tool === 'laser') toolHead.rotation.x = Math.PI;
      carriage.add(slider, toolHead);
      rigGroup.add(registerHit(carriage, { type: 'primary' }));
      dynamicActors.stamper = carriage;
    } else if (eid === 'E2_SLING') {
      // Carved Y-fork brass slingshot + elastic bands + dotted parabolic arc + +/- magnet rings + floating island tower
      const slingBase = new THREE.Mesh(geos.unitCyl, mats.brass);
      slingBase.scale.set(0.55, 0.16, 0.55);
      slingBase.position.set(0, 0.06, 1.68);
      const stem = new THREE.Mesh(geos.unitCyl, mats.copper);
      stem.scale.set(0.20, 0.42, 0.20);
      stem.position.set(0, 0.28, 1.68);
      const armL = new THREE.Mesh(geos.unitCyl, mats.brass);
      armL.scale.set(0.14, 0.68, 0.14);
      armL.position.set(-0.34, 0.68, 1.68);
      armL.rotation.z = 0.44;
      const armR = armL.clone();
      armR.position.x = 0.34;
      armR.rotation.z = -0.44;
      rigGroup.add(slingBase, stem, armL, armR);

      const orbX = Math.sin(st.aimAngle) * 0.62;
      const orb = new THREE.Mesh(geos.orb, mats.goldGlow);
      orb.position.set(orbX, 0.72, 1.58);
      rigGroup.add(registerHit(orb, { type: 'primary' }));

      // Elastic brass-cord bands from Y-fork tips to orb
      [-0.50, 0.50].forEach(fx => {
        const band = new THREE.Mesh(geos.unitBox, mats.copper);
        const dx = orbX - fx;
        band.scale.set(Math.hypot(dx, 0.18), 0.035, 0.035);
        band.position.set((fx + orbX) * 0.5, 0.80, 1.63);
        band.rotation.z = (fx < 0 ? -0.15 : 0.15);
        rigGroup.add(band);
      });

      const orbSp = makeLabelSprite(st.orbLabel, 'slate', '#fff4da', 0.36);
      orbSp.position.set(orbX, 1.18, 1.58);
      rigGroup.add(orbSp);

      const ringLabels = en ? ['-Man', '+Woman', '+Device'] : ['-男人', '+女人', '+数码'];
      const ringXs = [-1.45, 0.0, 1.45];
      ringXs.forEach((rx, idx) => {
        const active = st.activeMagnets[idx];
        const stand = new THREE.Mesh(geos.unitCyl, mats.brass);
        stand.scale.set(0.09, 0.34, 0.09);
        stand.position.set(rx, 0.16, 0.12);
        const ring = new THREE.Mesh(geos.ring, active ? mats.tealGlow : mats.copper);
        ring.position.set(rx, 0.74, 0.12);
        rigGroup.add(stand, registerHit(ring, { type: 'slot', index: idx + 1 }));
        const rl = makeLabelSprite(ringLabels[idx], active ? 'good' : 'slate', '#fff4da', 0.31);
        rl.position.set(rx, 1.42, 0.12);
        rigGroup.add(rl);
      });

      const targetX = Math.sin(st.targetAngle) * 2.35;
      const islandGroup = makeFloatingIsland(1.15, st.cosineScore >= st.minCosine ? mats.tealGlow : mats.violetGlow);
      islandGroup.position.set(targetX, 0.42, -1.62);
      const spire = new THREE.Mesh(geos.crystalSpire, st.cosineScore >= st.minCosine ? mats.tealGlow : mats.goldGlow);
      spire.scale.set(0.85, 0.85, 0.85);
      spire.position.y = 0.68;
      islandGroup.add(spire);
      rigGroup.add(registerHit(islandGroup, { type: 'primary' }));

      const tl = makeLabelSprite(`${st.targetLabel} ${st.metrics.cosinePct}%`, st.cosineScore >= st.minCosine ? 'good' : 'slate', '#fff4da', 0.39);
      tl.position.set(targetX, 1.72, -1.62);
      rigGroup.add(tl);

      for (let step = 1; step <= 7; step += 1) {
        const t = step / 8;
        const dotMesh = new THREE.Mesh(geos.bead, st.cosineScore >= st.minCosine ? mats.tealGlow : mats.goldGlow);
        dotMesh.position.set(Math.sin(st.aimAngle) * 2.45 * t, 0.62 + Math.sin(t * Math.PI) * 0.62, 1.58 - 3.15 * t);
        rigGroup.add(dotMesh);
      }
      dynamicActors.slingOrb = orb;
    } else if (eid === 'E1_ROPE') {
      // Ornate royal railway carriages with 4 spoked brass wheels each, arched velvet canopies, couplings, phase dials & drop-shutters
      [-0.22, 0.22].forEach(rz => {
        const track = new THREE.Mesh(geos.slimBar, mats.steelRail);
        track.position.set(0, 0.05, rz);
        track.scale.set(1.04, 0.5, 0.28);
        rigGroup.add(track);
      });

      const n = st.carriages.length;
      const span = Math.min(4.5, Math.max(2.2, (n - 1) * 1.12));
      st.carriages.forEach((word, idx) => {
        const x = -span * 0.5 + (idx / Math.max(1, n - 1)) * span;
        const matched = st.currentPhases[idx] === st.targetPhases[idx];
        const carGroup = new THREE.Group();
        carGroup.position.set(x, 0.38, 0);

        const chassis = new THREE.Mesh(geos.tileTray, idx === st.cursor ? mats.goldGlow : mats.brass);
        const cabin = new THREE.Mesh(geos.tileIvory, matched ? mats.tealGlow : mats.velvetRoyal);
        cabin.position.y = 0.16;
        const canopy = new THREE.Mesh(geos.drumCyl, idx === st.cursor ? mats.goldGlow : mats.copper);
        canopy.rotation.z = Math.PI * 0.5;
        canopy.scale.set(0.95, 0.86, 0.52);
        canopy.position.y = 0.34;
        carGroup.add(chassis, cabin, canopy);

        // 4 spoked brass wheels
        [-0.24, 0.24].forEach(wx => {
          [-0.25, 0.25].forEach(wz => {
            const wh = makeSpokedWheel(0.14);
            wh.position.set(wx, -0.15, wz);
            carGroup.add(wh);
          });
        });

        // Brass coupling bar to next carriage
        if (idx < n - 1) {
          const link = new THREE.Mesh(geos.unitBox, mats.brass);
          link.scale.set(0.36, 0.05, 0.06);
          link.position.set(0.48, -0.02, 0);
          carGroup.add(link);
        }
        rigGroup.add(registerHit(carGroup, { type: 'slot', index: idx + 1 }));

        // Rotating phase-clock dial with pointer hand underneath front
        const dialGroup = new THREE.Group();
        dialGroup.position.set(x, 0.15, 0.48);
        const dialRing = new THREE.Mesh(geos.ring, matched ? mats.tealGlow : mats.brass);
        dialRing.scale.setScalar(0.44);
        dialRing.rotation.x = Math.PI * 0.5;
        const hand = new THREE.Mesh(geos.unitBox, mats.goldGlow);
        hand.scale.set(0.22, 0.04, 0.05);
        hand.rotation.y = -(st.currentPhases[idx] * Math.PI) / 180;
        dialGroup.add(dialRing, hand);
        rigGroup.add(registerHit(dialGroup, { type: 'up' }));

        // Iron drop-shutter portcullis
        const gateOpen = st.gatesOpen[idx];
        const gateGroup = new THREE.Group();
        gateGroup.position.set(x, gateOpen ? 1.28 : 0.62, -0.26);
        const gateBar = new THREE.Mesh(geos.unitBox, gateOpen ? mats.coralWarn : mats.obsidian);
        gateBar.scale.set(0.58, 0.08, 0.06);
        gateGroup.add(gateBar);
        for (let b = -1; b <= 1; b += 1) {
          const prong = new THREE.Mesh(geos.unitCyl, mats.steelRail);
          prong.scale.set(0.05, 0.36, 0.05);
          prong.position.set(b * 0.18, -0.18, 0);
          gateGroup.add(prong);
        }
        if (gateOpen) {
          const imp = new THREE.Mesh(geos.octa, mats.coralWarn);
          imp.scale.setScalar(0.48);
          imp.position.y = 0.22;
          gateGroup.add(imp);
        }
        rigGroup.add(registerHit(gateGroup, { type: 'primary' }));

        const sp = makeLabelSprite(`${word} ${st.currentPhases[idx]}°`, matched ? 'good' : 'slate', '#fff4da', 0.33);
        sp.position.set(x, 1.04, 0.08);
        rigGroup.add(sp);
      });
    } else if (eid === 'E3_PRISM') {
      // 3 swiveling brass searchlight housings with lens cowls, crisp colored light cones, diffuser lens & faceted K-prisms
      const headMats = [mats.goldGlow, mats.tealGlow, mats.violetGlow];
      const coneMats = [mats.beamGold, mats.beamTeal, mats.beamViolet];
      for (let h = 0; h < st.activeHeads; h += 1) {
        const hx = (h - (st.activeHeads - 1) * 0.5) * 1.45;
        const targetIdx = st.headAngles[h];
        const px = -1.95 + targetIdx * 1.3;
        const dx = px - hx;
        const dz = -1.35 - 1.42;
        const yaw = Math.atan2(dx, dz);

        const turret = new THREE.Group();
        turret.position.set(hx, 0.52, 1.42);
        const stand = new THREE.Mesh(geos.unitCyl, mats.brass);
        stand.scale.set(0.32, 0.52, 0.32);
        stand.position.y = -0.22;
        const barrel = new THREE.Mesh(geos.flutedBarrel, h === st.selectedHead ? mats.goldGlow : mats.brass);
        barrel.scale.set(0.76, 0.68, 0.76);
        barrel.rotation.x = Math.PI * 0.5;
        barrel.rotation.z = -yaw;
        barrel.position.y = 0.16;
        const lensFace = new THREE.Mesh(geos.orb, headMats[h % 3]);
        lensFace.scale.set(0.68, 0.68, 0.35);
        lensFace.position.set(Math.sin(yaw) * 0.34, 0.16, Math.cos(yaw) * 0.34);
        turret.add(stand, barrel, lensFace);
        rigGroup.add(registerHit(turret, { type: 'slot', index: h + 1 }));

        const len = Math.hypot(dx, dz);
        const coneBeam = new THREE.Mesh(geos.lightCone, st.diffuserOn ? coneMats[h % 3] : mats.beamCoral);
        coneBeam.position.set((hx + px) * 0.5, 0.66, 0.04);
        coneBeam.scale.set(0.72, len / 2.6, 0.72);
        coneBeam.rotation.x = Math.PI * 0.5;
        coneBeam.rotation.z = -yaw;
        rigGroup.add(coneBeam);
      }

      st.prisms.forEach((pName, idx) => {
        const px = -1.95 + idx * 1.3;
        const cup = new THREE.Mesh(geos.unitCyl, mats.brass);
        cup.scale.set(0.55, 0.18, 0.55);
        cup.position.set(px, 0.10, -1.35);
        const pr = new THREE.Mesh(geos.crystalSpire, mats.tealGlow);
        pr.scale.set(0.95, 0.78, 0.95);
        pr.position.set(px, 0.62, -1.35);
        rigGroup.add(cup, registerHit(pr, { type: 'right' }));
        const sp = makeLabelSprite(pName, 'good', '#dcfff7', 0.34);
        sp.position.set(px, 1.26, -1.35);
        rigGroup.add(sp);
      });

      const lensFrame = new THREE.Group();
      lensFrame.position.set(0, 0.72, 0.12);
      const lensRing = new THREE.Mesh(geos.ring, st.diffuserOn ? mats.tealGlow : mats.coralWarn);
      lensRing.scale.setScalar(1.15);
      const glassDisc = new THREE.Mesh(geos.unitCyl, mats.glassClear);
      glassDisc.rotation.x = Math.PI * 0.5;
      glassDisc.scale.set(0.98, 0.04, 0.98);
      lensFrame.add(lensRing, glassDisc);
      rigGroup.add(registerHit(lensFrame, { type: 'primary' }));
    } else if (eid === 'E3_TOWER') {
      // 4-story glass-and-brass steam tower + rising capsule + bypass pipe valves + RMSNorm pressure gauge + pop-out FFN drawers
      const glassCore = new THREE.Mesh(geos.glassTube, mats.glassClear);
      glassCore.position.set(0, 1.14, 0);
      rigGroup.add(glassCore);

      [[-0.46, -0.46], [0.46, -0.46], [-0.46, 0.46], [0.46, 0.46]].forEach(([cx, cz]) => {
        const strut = new THREE.Mesh(geos.unitCyl, mats.brass);
        strut.scale.set(0.08, 2.28, 0.08);
        strut.position.set(cx, 1.14, cz);
        rigGroup.add(strut);
      });

      const bypassPipe = new THREE.Mesh(geos.unitCyl, mats.copper);
      bypassPipe.scale.set(0.14, 2.15, 0.14);
      bypassPipe.position.set(-0.92, 1.12, 0);
      rigGroup.add(bypassPipe);

      for (let f = 0; f < st.floors; f += 1) {
        const y = 0.34 + f * 0.54;
        const open = st.valvesOpen[f];
        const flange = new THREE.Mesh(geos.ring, open ? mats.tealGlow : mats.coralWarn);
        flange.rotation.x = Math.PI * 0.5;
        flange.scale.setScalar(1.08);
        flange.position.set(0, y, 0);
        const valveWheel = makeSpokedWheel(0.19, open ? mats.tealGlow : mats.coralWarn);
        valveWheel.position.set(-0.92, y, 0.16);
        rigGroup.add(registerHit(flange, { type: 'primary' }), registerHit(valveWheel, { type: 'primary' }));
      }

      // RMSNorm analog brass pressure gauge
      const gaugeGroup = new THREE.Group();
      gaugeGroup.position.set(-1.68, 1.18, 0.18);
      const gaugeRim = new THREE.Mesh(geos.ring, (st.normValue >= 0.85 && st.normValue <= 1.15) ? mats.tealGlow : mats.coralWarn);
      gaugeRim.scale.setScalar(0.66);
      const needle = new THREE.Mesh(geos.unitBox, mats.goldGlow);
      needle.scale.set(0.28, 0.045, 0.04);
      needle.rotation.z = clamp((1.0 - st.normValue) * 0.9, -1.2, 1.2, 0);
      gaugeGroup.add(gaugeRim, needle);
      rigGroup.add(registerHit(gaugeGroup, { type: 'left' }));

      const cap = new THREE.Mesh(geos.orb, mats.goldGlow);
      cap.scale.setScalar(1.1);
      cap.position.set(0, 0.34 + Math.min(3, st.capsuleFloor) * 0.54, 0);
      rigGroup.add(cap);
      dynamicActors.capsule = cap;

      // Top readout brass bell
      const bell = new THREE.Mesh(geos.cone, mats.brass);
      bell.scale.set(0.95, 0.55, 0.95);
      bell.position.set(0, 2.42, 0);
      rigGroup.add(bell);

      // Pop-out FFN encyclopedic cabinet drawers
      const cabinet = new THREE.Mesh(geos.tallBox, mats.walnut);
      cabinet.scale.set(1.05, 1.38, 0.95);
      cabinet.position.set(1.65, 1.05, -0.08);
      rigGroup.add(cabinet);

      for (let d = 1; d <= 3; d += 1) {
        const popped = st.openedDrawer === d;
        const drGroup = new THREE.Group();
        drGroup.position.set(1.65, 0.32 + d * 0.50, popped ? 0.34 : 0.06);
        const drBox = new THREE.Mesh(geos.tileIvory, popped ? mats.goldGlow : mats.brass);
        drBox.scale.set(0.88, 0.92, 0.85);
        const knob = new THREE.Mesh(geos.bead, mats.copper);
        knob.position.set(0, 0, 0.24);
        drGroup.add(drBox, knob);
        rigGroup.add(registerHit(drGroup, { type: 'slot', index: d }));
        const sp = makeLabelSprite(en ? `FFN #${d}` : `百科抽屉#${d}`, popped ? 'good' : 'slate', '#fff4da', 0.29);
        sp.position.set(2.38, 0.32 + d * 0.50, 0.16);
        rigGroup.add(sp);
      }
    } else if (eid === 'E4_MINECART') {
      // Dual curved 3D steel rails with wooden crossties forming a real 3D Loss Valley + 4-wheeled brass ore minecart + steam flipper paddles
      const valleyY = x => 0.38 + (x * x) * 0.28;
      const segs = 12;
      for (let i = 0; i <= segs; i += 1) {
        const x = -2.1 + (i / segs) * 4.2;
        const y = valleyY(x);
        const tie = new THREE.Mesh(geos.unitBox, mats.walnut);
        tie.scale.set(0.14, 0.045, 0.58);
        tie.position.set(x, y - 0.03, -0.32);
        tie.rotation.z = Math.atan(0.56 * x);
        rigGroup.add(tie);
        if (i < segs) {
          const nx = -2.1 + ((i + 1) / segs) * 4.2;
          const ny = valleyY(nx);
          const mx = (x + nx) * 0.5;
          const my = (y + ny) * 0.5;
          const segLen = Math.hypot(nx - x, ny - y);
          const segAng = Math.atan2(ny - y, nx - x);
          [-0.50, -0.14].forEach(rz => {
            const railSeg = new THREE.Mesh(geos.unitBox, mats.steelRail);
            railSeg.scale.set(segLen * 1.04, 0.05, 0.05);
            railSeg.position.set(mx, my + 0.02, rz);
            railSeg.rotation.z = segAng;
            rigGroup.add(railSeg);
          });
        }
      }

      // 4-wheeled brass ore minecart riding the Loss Valley slope
      const cartX = clamp(-1.85 + st.cartProgress01 * 1.85, -1.85, 0.35, 0);
      const cartY = valleyY(cartX) + 0.22;
      const cartGroup = new THREE.Group();
      cartGroup.position.set(cartX, cartY, -0.32);
      cartGroup.rotation.z = Math.atan(0.56 * cartX);
      const tub = new THREE.Mesh(geos.tileIvory, st.valLoss <= st.targetValLoss ? mats.tealGlow : mats.brass);
      tub.scale.set(1.18, 1.15, 0.92);
      const rim = new THREE.Mesh(geos.tileTray, mats.copper);
      rim.position.y = 0.16;
      rim.scale.set(1.12, 0.55, 0.88);
      cartGroup.add(tub, rim);
      [-0.25, 0.25].forEach(wx => {
        [-0.20, 0.20].forEach(wz => {
          const wh = makeSpokedWheel(0.12, mats.steelRail);
          wh.position.set(wx, -0.15, wz);
          cartGroup.add(wh);
        });
      });
      rigGroup.add(registerHit(cartGroup, { type: 'down' }));

      // Ore chute with hinged brass steam flipper paddles & poison ores
      st.ores.forEach((ore, idx) => {
        const ox = -1.45 + idx * 0.96;
        const paddle = new THREE.Mesh(geos.unitBox, ore.scrubbed ? mats.tealGlow : mats.brass);
        paddle.scale.set(0.54, 0.08, 0.26);
        paddle.position.set(ox, 0.28, 0.82);
        paddle.rotation.x = ore.scrubbed ? -0.55 : 0.18;
        rigGroup.add(registerHit(paddle, { type: 'primary' }));
        if (!ore.scrubbed) {
          const poison = new THREE.Mesh(geos.octa, mats.violetGlow);
          poison.scale.setScalar(0.88);
          poison.position.set(ox, 0.68, 0.82);
          rigGroup.add(registerHit(poison, { type: 'primary' }));
        }
      });

      const lbl = makeLabelSprite(`valLoss ${st.valLoss} · N:D ${st.metrics.ndRatio || '50:50'}`, st.valLoss <= st.targetValLoss ? 'good' : 'slate', '#fff4da', 0.40);
      lbl.position.set(0, 1.98, -0.25);
      rigGroup.add(lbl);
    } else if (eid === 'E2_CANNON') {
      // Fluted brass mortar cannon on swivel trunnions + Top-P iris aperture ring + 5 sculpted floating islands
      const cannonGroup = new THREE.Group();
      cannonGroup.position.set(0, 0.36, 1.72);
      const cheekL = new THREE.Mesh(geos.unitBox, mats.walnut);
      cheekL.scale.set(0.12, 0.34, 0.72);
      cheekL.position.set(-0.26, -0.08, 0);
      const cheekR = cheekL.clone();
      cheekR.position.x = 0.26;
      const trunnion = new THREE.Mesh(geos.unitCyl, mats.steelRail);
      trunnion.rotation.z = Math.PI * 0.5;
      trunnion.scale.set(0.11, 0.68, 0.11);
      trunnion.position.y = 0.06;
      const barrel = new THREE.Mesh(geos.flutedBarrel, mats.brass);
      barrel.rotation.x = -Math.PI * 0.30;
      barrel.position.set(0, 0.22, -0.10);
      const muzzle = new THREE.Mesh(geos.ring, mats.goldGlow);
      muzzle.scale.setScalar(0.50);
      muzzle.rotation.x = Math.PI * 0.20;
      muzzle.position.set(0, 0.52, -0.48);
      cannonGroup.add(cheekL, cheekR, trunnion, barrel, muzzle);
      rigGroup.add(registerHit(cannonGroup, { type: 'primary' }));

      const names = en ? ['Earth', 'Galaxy', 'Airship', 'Whale', 'PizzaLava'] : ['地球', '星河', '飞船', '云鲸', '披萨火山'];
      const islands = [];
      st.islandProbs.forEach((prob, idx) => {
        const x = -2.16 + idx * 1.08;
        const isLava = idx === 4;
        const capMat = isLava ? (st.lavaActive ? mats.coralWarn : mats.obsidian) : (prob > 0 ? mats.tealGlow : mats.obsidian);
        const r = clamp(0.46 + prob * 1.15, 0.38, 1.35, 0.55);
        const isl = makeFloatingIsland(r, capMat, isLava && st.lavaActive);
        isl.position.set(x, 0.54, -0.98);
        rigGroup.add(registerHit(isl, { type: isLava ? 'left' : 'primary' }));
        islands.push({ group: isl, baseY: 0.54, phase: idx * 0.9 });
        const sp = makeLabelSprite(`${names[idx]} ${Math.round(prob * 100)}%`, (!isLava && prob > 0.25) ? 'good' : (isLava && st.lavaActive ? 'boss' : 'slate'), '#fff4da', 0.30);
        sp.position.set(x, 1.24, -0.98);
        rigGroup.add(sp);
      });
      dynamicActors.floatingIslands = islands;

      // Top-P copper-brass iris aperture ring with iris blades
      const irisGroup = new THREE.Group();
      irisGroup.position.set(-0.42, 0.56, -0.98);
      const irisScale = 1.15 + st.topP * 1.45;
      const irisRing = new THREE.Mesh(geos.ring, mats.copper);
      irisRing.rotation.x = Math.PI * 0.5;
      irisRing.scale.setScalar(irisScale);
      irisGroup.add(irisRing);
      for (let b = 0; b < 6; b += 1) {
        const ba = (b / 6) * Math.PI * 2;
        const blade = new THREE.Mesh(geos.unitBox, mats.brass);
        blade.scale.set(0.28, 0.03, 0.10);
        blade.position.set(Math.cos(ba) * (0.48 * irisScale), 0, Math.sin(ba) * (0.48 * irisScale));
        blade.rotation.y = -ba + 0.35;
        irisGroup.add(blade);
      }
      rigGroup.add(irisGroup);
    } else if (eid === 'E5_SALVAGE') {
      // Rolled parchment scrolls + semantic slicing blade OR mini salvage blimp with dual grappling hooks & mist ribbons
      const count = st.mode === 'chunk_blade' ? 5 : st.buoys.length;
      const span = 4.3;
      for (let i = 0; i < count; i += 1) {
        const x = -span * 0.5 + (i / Math.max(1, count - 1)) * span;
        const picked = st.mode === 'chunk_blade' ? st.cutsMade.includes(i) : st.hooked.includes(i);
        const isDanger = st.mode === 'chunk_blade' && st.dangerZones.includes(i);
        const scrollObj = makeParchmentScroll(
          picked ? mats.tealGlow : mats.parchment,
          isDanger ? mats.coralWarn : (picked ? mats.tealGlow : mats.brass),
        );
        scrollObj.position.set(x, picked && st.mode !== 'chunk_blade' ? 0.68 : 0.34, 0);
        rigGroup.add(registerHit(scrollObj, { type: 'primary' }));
        const txt = st.mode === 'chunk_blade'
          ? (isDanger ? (en ? 'No-Cut Zone' : '禁切红区') : (en ? `Cut #${i}` : `切点#${i}`))
          : st.buoys[i];
        const sp = makeLabelSprite(txt, picked ? 'good' : (isDanger ? 'boss' : 'slate'), '#fff4da', 0.32);
        sp.position.set(x, 0.96, 0);
        rigGroup.add(sp);
      }

      if (st.mode !== 'chunk_blade') {
        [-0.38, 0.38].forEach(mz => {
          const mist = new THREE.Mesh(geos.slimBar, mats.fogTeal);
          mist.scale.set(0.95, 0.45, 1.8);
          mist.position.set(0, 0.16, mz);
          rigGroup.add(mist);
        });
      }

      const shipX = -span * 0.5 + (st.cursor / Math.max(1, count - 1)) * span;
      const blimp = new THREE.Group();
      blimp.position.set(shipX, 1.56, 0);
      const envelope = new THREE.Mesh(geos.orb, mats.goldGlow);
      envelope.scale.set(1.65, 0.86, 0.88);
      const fin = new THREE.Mesh(geos.unitBox, mats.copper);
      fin.scale.set(0.22, 0.36, 0.05);
      fin.position.set(-0.42, 0.06, 0);
      const gondola = new THREE.Mesh(geos.unitBox, mats.walnut);
      gondola.scale.set(0.42, 0.16, 0.22);
      gondola.position.y = -0.28;
      blimp.add(envelope, fin, gondola);

      // Dual grappling hooks on cables
      [-0.14, 0.14].forEach(hx => {
        const cable = new THREE.Mesh(geos.unitCyl, mats.brass);
        cable.scale.set(0.035, 0.56, 0.035);
        cable.position.set(hx, -0.56, 0);
        const claw = new THREE.Mesh(geos.ring, st.mode === 'chunk_blade' ? mats.coralWarn : mats.tealGlow);
        claw.scale.setScalar(0.24);
        claw.position.set(hx, -0.84, 0);
        blimp.add(cable, claw);
      });
      rigGroup.add(registerHit(blimp, { type: 'primary' }));
      dynamicActors.airship = blimp;
    } else if (eid === 'E4_BALANCE') {
      // Sculpted twin-pan brass balance beam + beta-KL tension spring + SFT mold press
      const pillar = new THREE.Mesh(geos.flutedBarrel, mats.brass);
      pillar.scale.set(0.68, 1.28, 0.68);
      pillar.position.set(0, 0.68, 0);
      rigGroup.add(pillar);

      // Coiled beta-KL tension spring around the column
      for (let c = 0; c < 4; c += 1) {
        const coil = new THREE.Mesh(geos.ring, (st.beta >= st.betaBand[0] && st.beta <= st.betaBand[1]) ? mats.tealGlow : mats.coralWarn);
        coil.rotation.x = Math.PI * 0.42;
        coil.scale.setScalar(0.56);
        coil.position.set(0, 0.34 + c * 0.18, 0);
        rigGroup.add(registerHit(coil, { type: 'up' }));
      }

      const tilt = (st.groundedScore - 0.5) * 0.62;
      const beam = new THREE.Mesh(geos.slimBar, mats.copper);
      beam.scale.set(0.86, 1.1, 0.72);
      beam.position.set(0, 1.38, 0);
      beam.rotation.z = tilt;
      rigGroup.add(beam);

      const leftY = 0.86 - tilt * 1.4;
      const leftPanGroup = new THREE.Group();
      leftPanGroup.position.set(-1.82, leftY, 0);
      const lDish = new THREE.Mesh(geos.prism, mats.tealGlow);
      lDish.scale.set(1.12, 0.24, 1.12);
      const lChain = new THREE.Mesh(geos.unitCyl, mats.brass);
      lChain.scale.set(0.05, 0.52, 0.05);
      lChain.position.y = 0.28;
      leftPanGroup.add(lDish, lChain);
      for (let w = 0; w < Math.min(3, st.honestWeights); w += 1) {
        const wt = new THREE.Mesh(geos.prism, mats.goldGlow);
        wt.scale.set(0.32, 0.26, 0.32);
        wt.position.set((w - 1) * 0.22, 0.18, 0);
        leftPanGroup.add(wt);
      }
      rigGroup.add(registerHit(leftPanGroup, { type: 'left' }));

      const rightY = 0.86 + tilt * 1.4;
      const rightPanGroup = new THREE.Group();
      rightPanGroup.position.set(1.82, rightY, 0);
      const rDish = new THREE.Mesh(geos.prism, st.poisonScrollsLeft > 0 ? mats.coralWarn : mats.brass);
      rDish.scale.set(1.12, 0.24, 1.12);
      const rChain = new THREE.Mesh(geos.unitCyl, mats.brass);
      rChain.scale.set(0.05, 0.52, 0.05);
      rChain.position.y = 0.28;
      rightPanGroup.add(rDish, rChain);
      for (let ps = 0; ps < Math.min(3, st.poisonScrollsLeft); ps += 1) {
        const pScroll = makeParchmentScroll(mats.coralWarn, mats.obsidian);
        pScroll.scale.setScalar(0.55);
        pScroll.position.set((ps - 1) * 0.22, 0.18, 0);
        rightPanGroup.add(pScroll);
      }
      rigGroup.add(registerHit(rightPanGroup, { type: 'primary' }));

      const sp = makeLabelSprite(
        en ? `Grounded ${st.metrics.groundedPct}% · KL ${st.beta}` : `实证纠错 ${st.metrics.groundedPct}% · KL ${st.beta}`,
        st.groundedScore >= st.targetGrounded ? 'good' : 'slate',
        '#fff4da',
        0.40,
      );
      sp.position.set(0, 2.02, 0);
      rigGroup.add(sp);
    } else if (eid === 'E5_BRIDGE') {
      // Multi-tooth meshing brass gears spanning carved stone bridge piers + brass RLVR verifier warhammer
      const bridgeGears = [];
      for (let i = 0; i < st.piers; i += 1) {
        const x = (i - 1) * 1.48;
        const pier = new THREE.Mesh(geos.tallBox, mats.stonePier);
        pier.scale.set(0.76, 0.62, 0.72);
        pier.position.set(x, 0.36, -0.08);
        rigGroup.add(pier);

        const gVal = st.slotted[i];
        const isFake = gVal === 88;
        const isJam = gVal === 99;
        const matched = gVal === st.targetGears[i];
        const gearMat = isFake ? mats.coralWarn : (isJam ? mats.violetGlow : (matched ? mats.tealGlow : mats.brass));
        const gear = makeToothedGear(0.48, gearMat, 8);
        gear.position.set(x, 0.86, 0.12);
        rigGroup.add(registerHit(gear, { type: isJam ? 'abstain' : 'primary' }));
        bridgeGears.push({ mesh: gear, dir: i % 2 === 0 ? 1 : -1, active: matched });

        const txt = isFake
          ? (en ? 'Counterfeit Gear!' : '蒙题假齿轮!')
          : (isJam
            ? (en ? 'Dead-End Branch!' : '死路分叉!')
            : (matched
              ? (en ? `Step #${i + 1} Verified` : `步骤#${i + 1} 已验真`)
              : (en ? `Pier #${i + 1}` : `桥墩#${i + 1}`)));
        const sp = makeLabelSprite(txt, matched ? 'good' : (isFake || isJam ? 'boss' : 'slate'), '#fff4da', 0.34);
        sp.position.set(x, 1.54, 0.12);
        rigGroup.add(sp);
      }
      dynamicActors.bridgeGears = bridgeGears;

      const hammer = makeWarhammer(mats.goldGlow);
      hammer.position.set((st.cursor - 1) * 1.48, 1.98, 0.36);
      rigGroup.add(registerHit(hammer, { type: 'primary' }));
      dynamicActors.hammer = hammer;
    } else if (eid === 'E6_AIRLOCK') {
      // Violet X-ray scanner arch + brass-bound cargo crates + 3 knife permission switches + customs airlock gate
      for (let i = 0; i < 3; i += 1) {
        const x = (i - 1) * 1.42;
        const crateGroup = new THREE.Group();
        crateGroup.position.set(x, 0.38, 0.36);
        const box = new THREE.Mesh(geos.tileIvory, mats.walnut);
        box.scale.set(1.18, 1.35, 1.15);
        const strap = new THREE.Mesh(geos.tileTray, mats.brass);
        strap.position.y = -0.14;
        strap.scale.set(1.06, 0.65, 1.05);
        crateGroup.add(box, strap);
        rigGroup.add(registerHit(crateGroup, { type: 'right' }));

        if (st.hasTrojan && !st.trojanPlucked && st.trojanRevealed && st.trojanPos === i) {
          const bug = new THREE.Mesh(geos.octa, mats.coralWarn);
          bug.scale.setScalar(0.66);
          bug.position.set(x, 0.94, 0.36);
          rigGroup.add(registerHit(bug, { type: 'primary' }));
        }
      }

      // Sliding Violet X-ray scanner arch
      const scanX = (st.uvCursor - 1) * 1.42;
      const archGroup = new THREE.Group();
      archGroup.position.set(scanX, 0.72, 0.36);
      [-0.56, 0.56].forEach(px => {
        const pillar = new THREE.Mesh(geos.unitCyl, mats.obsidian);
        pillar.scale.set(0.11, 1.15, 0.11);
        pillar.position.set(px, -0.06, 0);
        archGroup.add(pillar);
      });
      const uvRing = new THREE.Mesh(geos.ring, mats.violetGlow);
      uvRing.scale.setScalar(1.16);
      const uvCurtain = new THREE.Mesh(geos.unitBox, mats.beamViolet);
      uvCurtain.scale.set(0.96, 0.96, 0.04);
      archGroup.add(uvRing, uvCurtain);
      rigGroup.add(archGroup);

      // Obsidian customs airlock gate + 3 knife permission switches
      const gateGroup = new THREE.Group();
      gateGroup.position.set(0, 0.76, -1.32);
      const gateArch = new THREE.Mesh(geos.tallBox, st.metrics.schemaMatched ? mats.tealGlow : mats.obsidian);
      gateArch.scale.set(2.1, 1.05, 0.42);
      gateGroup.add(gateArch);

      for (let sw = 1; sw <= 3; sw += 1) {
        const activeSw = st.scopeChoice === sw;
        const knife = new THREE.Mesh(geos.unitBox, activeSw ? (sw <= 2 ? mats.tealGlow : mats.coralWarn) : mats.brass);
        knife.scale.set(0.10, 0.34, 0.08);
        knife.position.set((sw - 2) * 0.42, 0.12, 0.22);
        knife.rotation.x = activeSw ? -0.45 : 0.45;
        gateGroup.add(knife);
      }
      rigGroup.add(registerHit(gateGroup, { type: 'primary' }));

      const airlockText = en
        ? `Scope:T${st.scopeChoice} · Trojan:${st.trojanPlucked ? 'Clear' : 'Alert'}`
        : `权限档:${st.scopeChoice} · 木马:${st.trojanPlucked ? '已净空' : '待排查'}`;
      const sp = makeLabelSprite(airlockText, st.trojanPlucked && st.scopeChoice <= 2 ? 'good' : 'boss', '#fff4da', 0.40);
      sp.position.set(0, 1.82, -1.32);
      rigGroup.add(sp);
    } else {
      // E6_MOE_FORGE: 8 glowing crystal prism towers + marble pinball diverters + 3x3 Vision Patches + Outlier Shield spikes + Mini-Spirit ship
      const towerLabels = en ? ['Verse', 'Math', 'Vision', 'Safety'] : ['诗词塔', '数理塔', '视觉塔', '安检塔'];
      for (let t = 0; t < 8; t += 1) {
        const ang = Math.PI * 0.10 + (t / 7) * Math.PI * 0.80;
        const tx = -Math.cos(ang) * 2.18;
        const tz = -0.35 - Math.sin(ang) * 1.15;
        const groupIdx = Math.floor(t / 2);
        const heat = st.towerHeats[groupIdx] ?? 0.25;
        const hot = heat >= st.maxAllowedHeat;
        const activeTop2 = groupIdx === st.flipperLane || groupIdx === (st.flipperLane + 1) % 4;
        const spireMat = hot ? mats.coralWarn : (activeTop2 ? (t % 2 === 0 ? mats.goldGlow : mats.tealGlow) : mats.violetGlow);
        const spire = new THREE.Mesh(geos.crystalSpire, spireMat);
        spire.scale.set(0.72, 0.72 + heat * 0.65, 0.72);
        spire.position.set(tx, 0.66, tz);
        const base = new THREE.Mesh(geos.prism, mats.brass);
        base.scale.set(0.66, 0.18, 0.66);
        base.position.set(tx, 0.09, tz);
        rigGroup.add(base, registerHit(spire, { type: 'primary' }));

        if (t % 2 === 0) {
          const sp = makeLabelSprite(`${towerLabels[groupIdx]} ${Math.round(heat * 100)}%`, hot ? 'boss' : (activeTop2 ? 'good' : 'slate'), '#fff4da', 0.29);
          sp.position.set(tx + 0.18, 1.58, tz);
          rigGroup.add(sp);
        }
      }

      // Marble pinball diverter paddles & rolling golden token marble
      const flipperGroup = new THREE.Group();
      flipperGroup.position.set(0, 0.26, 0.42);
      const pivot = new THREE.Mesh(geos.unitCyl, mats.copper);
      pivot.scale.set(0.24, 0.22, 0.24);
      const paddle = new THREE.Mesh(geos.unitBox, mats.brass);
      paddle.scale.set(1.38, 0.14, 0.14);
      paddle.rotation.y = (st.flipperLane - 1.5) * 0.44;
      const marble = new THREE.Mesh(geos.orb, mats.goldGlow);
      marble.scale.setScalar(0.55);
      marble.position.set((st.flipperLane - 1.5) * 0.26, 0.14, -0.22);
      flipperGroup.add(pivot, paddle, marble);
      rigGroup.add(registerHit(flipperGroup, { type: 'right' }));

      // 3x3 Vision Patch tiles on left feeder
      for (let vp = 0; vp < 3; vp += 1) {
        const patch = new THREE.Mesh(geos.unitBox, st.visionMerged ? mats.tealGlow : mats.copper);
        patch.scale.set(0.24, 0.24, 0.08);
        patch.position.set(-1.75 + vp * 0.28, 0.42, 0.95);
        rigGroup.add(registerHit(patch, { type: 'slot', index: 1 }));
      }

      // Outlier activation spikes + FP16 golden shield rings
      for (let s = 0; s < 2; s += 1) {
        const unshielded = s < st.outlierSpikesLeft;
        const sx = 1.25 + s * 0.56;
        const spike = new THREE.Mesh(geos.cone, unshielded ? mats.coralWarn : mats.tealGlow);
        spike.scale.set(0.75, 1.05, 0.75);
        spike.position.set(sx, 0.54, 0.95);
        rigGroup.add(registerHit(spike, { type: 'primary' }));
        if (!unshielded) {
          const shieldRing = new THREE.Mesh(geos.ring, mats.goldGlow);
          shieldRing.rotation.x = Math.PI * 0.5;
          shieldRing.scale.setScalar(0.52);
          shieldRing.position.set(sx, 0.62, 0.95);
          rigGroup.add(shieldRing);
        }
      }

      const miniShip = new THREE.Group();
      miniShip.position.set(0, 1.38, 1.12);
      const hull = new THREE.Mesh(geos.orb, mats.goldGlow);
      hull.scale.set(1.32, 0.78, 1.58);
      const wing = new THREE.Mesh(geos.unitBox, mats.brass);
      wing.scale.set(1.15, 0.05, 0.34);
      miniShip.add(hull, wing);
      rigGroup.add(registerHit(miniShip, { type: 'primary' }));
      dynamicActors.miniShip = miniShip;
    }
  }

  function handleInput(action) {
    if (!activeSession) return null;
    const act = typeof action === 'string' ? { type: action } : (action || {});

    if (act.type === 'poke_toy' || activeSession.beat === 'mentor_intro') {
      if (typeof toyPokeHandler === 'function') {
        toyPokeHandler();
        spawnSparkBurst(new THREE.Vector3(0, 0.85, 0), mats.tealGlow, 10);
        rebuildRig();
        return getDebugState();
      }
      pokeChapterToy(activeSession);
      audio?.coinCollect?.(1.12);
      spawnSparkBurst(new THREE.Vector3(0, 0.85, 0), mats.tealGlow, 10);
      rebuildRig();
      onStateChange?.(getDebugState());
      return getDebugState();
    }

    if (activeSession.beat === 'boss_duel' && act.type === 'boss_choice') {
      // Unified settlement route into campaign-ui.js so Wave 3 3D clicks persist save, stars & coins idempotently!
      if (typeof bossChoiceHandler === 'function') {
        const res = bossChoiceHandler(act.choiceIndex, act);
        if (res?.correct) {
          spawnSparkBurst(new THREE.Vector3(0, 1.15, 0), mats.goldGlow, 14);
        }
        return getDebugState();
      }
      const res = evaluateBossWave(activeSession, { choiceIndex: act.choiceIndex });
      if (res?.correct) {
        audio?.coinBurst?.(5);
        spawnSparkBurst(new THREE.Vector3(0, 1.15, 0), mats.goldGlow, 12);
      } else {
        audio?.npcChime?.('think');
      }
      rebuildRig();
      onStateChange?.(getDebugState());
      return getDebugState();
    }

    const prevStatus = activeSession.stageState?.status;
    const nextState = stepMiniGame(activeSession, act, 1 / 60);
    audio?.coinCollect?.(1.0 + Math.min(0.35, (nextState?.combo || 0) * 0.05));
    spawnSparkBurst(new THREE.Vector3(0, 0.85, 0), mats.goldGlow, 6);
    rebuildRig();
    onStateChange?.(getDebugState());

    if (prevStatus !== 'won' && nextState?.status === 'won') {
      audio?.rewardVictory?.(nextState.payoff?.stars || 3);
      spawnSparkBurst(new THREE.Vector3(0, 1.25, 0), mats.tealGlow, 14);
      const receipt = activeSession.liveReceipts[activeSession.stageIndex - 1];
      onStageComplete?.(receipt);
    }
    return getDebugState();
  }

  function onPointerDown(ev) {
    if (!rootGroup.visible || !domElement || !camera) return;
    const rect = domElement.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    pointerNdc.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointerNdc, camera);
    const hits = raycaster.intersectObjects(interactiveMeshes, false);
    if (hits.length > 0) {
      const payload = hits[0].object?.userData?.tcAction;
      if (payload) {
        ev.stopPropagation?.();
        handleInput(payload);
      }
    } else if (activeEngineId === 'E2_SLING' && activeSession?.beat === 'stage_play') {
      dragState.active = true;
      dragState.startX = ev.clientX;
    }
  }

  function onPointerMove(ev) {
    if (!dragState.active || !rootGroup.visible || activeEngineId !== 'E2_SLING') return;
    const dx = (ev.clientX - dragState.startX) / 180;
    handleInput({ type: 'aim', angle: clamp(dx, -0.75, 0.75, 0) });
  }

  function onPointerUp() {
    dragState.active = false;
  }

  let listenersBound = false;
  function bindDomEvents() {
    if (listenersBound || !domElement || typeof domElement.addEventListener !== 'function') return;
    domElement.addEventListener('pointerdown', onPointerDown);
    domElement.addEventListener('pointermove', onPointerMove);
    domElement.addEventListener('pointerup', onPointerUp);
    listenersBound = true;
  }

  function unbindDomEvents() {
    if (!listenersBound || !domElement || typeof domElement.removeEventListener !== 'function') return;
    domElement.removeEventListener('pointerdown', onPointerDown);
    domElement.removeEventListener('pointermove', onPointerMove);
    domElement.removeEventListener('pointerup', onPointerUp);
    listenersBound = false;
  }

  function mount(engineId, stageConfig = {}) {
    activeEngineId = resolveEngineId(engineId || stageConfig.engineId || 'E1_PRESS');
    if (stageConfig.session) {
      activeSession = stageConfig.session;
      activeEngineId = resolveEngineId(activeSession.chapter?.engineId || activeEngineId);
    } else {
      const ch = stageConfig.chapterId
        ? getCampaignChapter(stageConfig.chapterId)
        : getCampaignChapter('ch01');
      activeSession = createChapterSession(ch.id, {
        beat: stageConfig.beat || 'stage_play',
        stageIndex: stageConfig.stageIndex || 1,
        lang: stageConfig.lang || 'zh-CN',
      });
    }
    rootGroup.visible = true;
    bindDomEvents();
    anchorToCamera(true);
    rebuildRig();
    return getDebugState();
  }

  function syncSession(session) {
    if (!session) return;
    activeSession = session;
    activeEngineId = resolveEngineId(session.chapter?.engineId || activeEngineId);
    if (rootGroup.visible) {
      anchorToCamera(false);
      rebuildRig();
    }
  }

  function update(dt = 1 / 60) {
    if (!rootGroup.visible) return;
    const safeDt = clamp(dt, 0, 0.1, 1 / 60);
    clockTime += safeDt;
    anchorToCamera(false);

    if (dynamicActors.toyMesh) {
      dynamicActors.toyMesh.rotation.y = Math.sin(clockTime * 0.75) * 0.28;
      dynamicActors.toyMesh.position.y = Math.sin(clockTime * 2.2) * 0.04;
    }
    if (dynamicActors.bossArenaRing) {
      dynamicActors.bossArenaRing.rotation.z = clockTime * 0.45;
    }
    if (dynamicActors.shieldNodes) {
      dynamicActors.shieldNodes.forEach((node, idx) => {
        node.group.position.y = node.baseY + Math.sin(clockTime * 2.6 + idx * 1.4) * 0.06;
      });
    }
    if (dynamicActors.shieldRings) {
      dynamicActors.shieldRings.forEach((ring, idx) => {
        ring.rotation.y = clockTime * (1.5 + idx * 0.25);
        ring.rotation.x = Math.sin(clockTime * 1.8 + idx) * 0.45;
      });
    }
    if (dynamicActors.conveyorDrums) {
      dynamicActors.conveyorDrums.forEach(d => { d.rotation.z = -clockTime * 1.6; });
    }
    if (dynamicActors.bridgeGears) {
      dynamicActors.bridgeGears.forEach(g => {
        if (g.active) g.mesh.rotation.z = clockTime * 1.4 * g.dir;
      });
    }
    if (dynamicActors.floatingIslands) {
      dynamicActors.floatingIslands.forEach(isl => {
        isl.group.position.y = isl.baseY + Math.sin(clockTime * 2.0 + isl.phase) * 0.05;
      });
    }
    if (dynamicActors.miniShip) {
      dynamicActors.miniShip.position.y = 1.38 + Math.sin(clockTime * 2.6) * 0.07;
      dynamicActors.miniShip.rotation.y = Math.sin(clockTime * 0.9) * 0.24;
    }
    if (dynamicActors.airship) {
      dynamicActors.airship.position.y = 1.56 + Math.sin(clockTime * 2.4) * 0.06;
    }

    for (let i = burstParticles.length - 1; i >= 0; i -= 1) {
      const p = burstParticles[i];
      p.life -= safeDt;
      if (p.life <= 0) {
        fxGroup.remove(p.mesh);
        burstParticles.splice(i, 1);
      } else {
        p.mesh.position.x += p.vx * safeDt;
        p.mesh.position.y += p.vy * safeDt;
        p.mesh.position.z += p.vz * safeDt;
        p.vy -= 4.2 * safeDt;
        p.mesh.scale.setScalar(Math.max(0.1, p.life * 1.8));
      }
    }

    if (activeSession?.beat === 'stage_play' && activeSession.stageState?.status === 'playing') {
      stepMiniGame(activeSession, { type: 'tick' }, safeDt);
    }
  }

  function setVisible(visible) {
    rootGroup.visible = Boolean(visible);
    if (rootGroup.visible) {
      anchorToCamera(true);
      rebuildRig();
    }
  }

  function unmount() {
    unbindDomEvents();
    clearRig();
    rootGroup.visible = false;
    activeSession = null;
  }

  function setBossChoiceHandler(fn) {
    bossChoiceHandler = typeof fn === 'function' ? fn : null;
  }

  function setToyPokeHandler(fn) {
    toyPokeHandler = typeof fn === 'function' ? fn : null;
  }

  function getDebugState() {
    return {
      visible: rootGroup.visible,
      openFrameVisible: stageFrameGroup.visible,
      engineId: activeEngineId,
      chapterId: activeSession?.chapterId || null,
      beat: activeSession?.beat || null,
      stageIndex: activeSession?.stageIndex || 1,
      stageStatus: activeSession?.stageState?.status || 'idle',
      progress01: activeSession?.stageState?.progress01 || 0,
      metrics: activeSession?.stageState?.metrics || {},
      interactiveMeshCount: interactiveMeshes.length,
      worldPos: {
        x: Math.round(rootGroup.position.x * 100) / 100,
        y: Math.round(rootGroup.position.y * 100) / 100,
        z: Math.round(rootGroup.position.z * 100) / 100,
      },
    };
  }

  return {
    mount,
    syncSession,
    handleInput,
    update,
    setVisible,
    unmount,
    setBossChoiceHandler,
    setToyPokeHandler,
    getDebugState,
  };
}
