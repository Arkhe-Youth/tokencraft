import * as THREE from '../../vendor/three/three.module.js';
import { MeshoptDecoder } from '../../vendor/meshopt_decoder.module.js';
import { GLTFLoader } from '../../vendor/three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkeleton } from '../../vendor/three/addons/utils/SkeletonUtils.js';

const clamped = (value, min, max, fallback) => Number.isFinite(value)
  ? THREE.MathUtils.clamp(value, min, max) : fallback;
const sanitized = new WeakSet();
const originalBounds = new WeakMap();
const toonMaterials = new WeakMap();
const materialOrigins = new WeakMap();

function sanitizeGeometry(geometry) {
  if (sanitized.has(geometry)) return;
  const positions = geometry.getAttribute('position');
  if (!positions) return;
  sanitized.add(geometry);
  let normals = geometry.getAttribute('normal');
  const bad = [];
  if (normals) {
    for (let i = 0; i < normals.count; i++) {
      const length = Math.hypot(normals.getX(i), normals.getY(i), normals.getZ(i));
      if (!Number.isFinite(length) || length < 1e-5) bad.push(i);
    }
  }
  if (!normals || bad.length) {
    if (normals) {
      const repair = new THREE.BufferGeometry().setAttribute('position', positions).setIndex(geometry.index);
      repair.computeVertexNormals();
      const computed = repair.getAttribute('normal');
      for (const i of bad) normals.setXYZ(i, computed.getX(i), computed.getY(i), computed.getZ(i));
      repair.dispose();
    } else {
      geometry.computeVertexNormals();
      normals = geometry.getAttribute('normal');
      for (let i = 0; i < normals.count; i++) bad.push(i);
    }
    for (const i of bad) {
      const length = Math.hypot(normals.getX(i), normals.getY(i), normals.getZ(i));
      if (!Number.isFinite(length) || length < 1e-5) normals.setXYZ(i, 0, 1, 0);
    }
    normals.needsUpdate = true;
  }
  const tangents = geometry.getAttribute('tangent');
  if (!tangents) return;
  for (let i = 0; i < tangents.count; i++) {
    const x = tangents.getX(i), y = tangents.getY(i), z = tangents.getZ(i), w = tangents.getW(i);
    const length = Math.hypot(x, y, z);
    const nx = normals.getX(i), ny = normals.getY(i), nz = normals.getZ(i);
    const alignment = Math.abs(x * nx + y * ny + z * nz) / (length * Math.hypot(nx, ny, nz));
    if (!(length > 1e-5 && Number.isFinite(alignment) && alignment < 0.995 && Math.abs(Math.abs(w) - 1) < 0.01)) {
      geometry.deleteAttribute('tangent');
      break;
    }
  }
}

function padBounds(object, pad) {
  if (!pad) return;
  if (!object.boundingSphere) object.computeBoundingSphere();
  const sphere = object.boundingSphere;
  if (!originalBounds.has(object)) originalBounds.set(object, sphere.radius);
  sphere.radius = Math.max(sphere.radius, originalBounds.get(object) + pad);
}

const storyLight = THREE.ShaderChunk.lights_physical_pars_fragment.replace(
  'reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );',
  [
    'float tcLightWidth = clamp(fwidth(dotNL), 0.012, 0.12);',
    'float tcWarmStep = smoothstep(0.25 - tcLightWidth, 0.25 + tcLightWidth, dotNL);',
    'float tcSunStep = smoothstep(0.63 - tcLightWidth, 0.63 + tcLightWidth, dotNL);',
    'float tcPeachBand = smoothstep(0.0, 0.12, dotNL) * (1.0 - smoothstep(0.17, 0.42, dotNL));',
    'vec3 tcLightColor = mix(vec3(0.68, 0.78, 1.0), vec3(1.0, 0.85, 0.73), tcWarmStep);',
    'tcLightColor = mix(tcLightColor, vec3(1.0, 0.96, 0.84), tcSunStep);',
    'vec3 tcPeach = directLight.color * vec3(0.23, 0.085, 0.045) * tcPeachBand * tcStoryScatter;',
    'reflectedLight.directDiffuse += (irradiance * mix(vec3(1.0), tcLightColor, tcStoryWarmth) + tcPeach) * diffuseBRDF * (1.0 - F);',
  ].join('\n')
).replace(
  'reflectedLight.indirectDiffuse += indirectDiffuse;',
  'reflectedLight.indirectDiffuse += indirectDiffuse * mix(vec3(1.0), vec3(0.78, 0.89, 1.0), tcStoryWarmth);'
).replace(
  'reflectedLight.indirectDiffuse += diffuse;',
  'reflectedLight.indirectDiffuse += diffuse * mix(vec3(1.0), vec3(0.78, 0.89, 1.0), tcStoryWarmth);'
);

function getToonMaterial(input, { role, stripMicroNormalMap, warmth, fog }, hasColor) {
  const source = materialOrigins.get(input) || input;
  let variants = toonMaterials.get(source);
  if (!variants) toonMaterials.set(source, variants = new Map());
  const key = [role, stripMicroNormalMap, warmth, fog, hasColor].join(':');
  if (variants.has(key)) return variants.get(key);

  const material = new THREE.MeshStandardMaterial();
  if (source.isMeshStandardMaterial) {
    material.copy(source);
  } else {
    THREE.Material.prototype.copy.call(material, source);
    if (source.color) material.color.copy(source.color);
    for (const slot of ['map', 'alphaMap', 'aoMap', 'lightMap', 'normalMap']) {
      if (source[slot]) material[slot] = source[slot];
    }
  }
  material.vertexColors = hasColor && source.vertexColors;
  material.roughness = clamped(material.roughness, 0.32, 1, 0.65);
  material.metalness = clamped(material.metalness, 0, 1, 0);
  material.fog = fog ?? source.fog ?? true;
  if (stripMicroNormalMap) {
    material.normalMap = null;
    material.bumpMap = null;
  }

  const previousCompile = source.onBeforeCompile;
  const previousKey = source.customProgramCacheKey();
  material.onBeforeCompile = function (shader, renderer) {
    previousCompile.call(this, shader, renderer);
    shader.uniforms.tcStoryWarmth = { value: warmth };
    shader.uniforms.tcStoryScatter = { value: warmth * (role === 'prop' ? 0.22 : 0.8) };
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <lights_physical_pars_fragment>',
        'uniform float tcStoryWarmth, tcStoryScatter;\n' + storyLight)
      .replace('#include <normal_fragment_maps>', [
        '#include <normal_fragment_maps>',
        'vec3 tcNormalDx = dFdx(normal), tcNormalDy = dFdy(normal);',
        'float tcNormalVariance = min(0.32, 0.65 * (dot(tcNormalDx, tcNormalDx) + dot(tcNormalDy, tcNormalDy)));',
        'roughnessFactor = min(1.0, sqrt(roughnessFactor * roughnessFactor + tcNormalVariance));',
      ].join('\n'));
  };
  material.customProgramCacheKey = () => previousKey + ':tc-storybook-toon';
  variants.set(key, material);
  materialOrigins.set(material, source);
  return material;
}

export function adaptGlbToStorybookToon(root, opts = {}) {
  const role = ['character', 'boss', 'prop'].includes(opts.role) ? opts.role : 'prop';
  const materialOpts = {
    role,
    stripMicroNormalMap: opts.stripMicroNormalMap ?? true,
    warmth: clamped(opts.warmth, 0, 1, 0.72),
    fog: opts.fog,
  };
  const pad = Number.isFinite(opts.boundsPad) ? Math.max(0, opts.boundsPad) : 0;
  root.traverse(mesh => {
    if (!mesh.isMesh || !mesh.geometry || !mesh.material) return;
    sanitizeGeometry(mesh.geometry);
    padBounds(mesh.isSkinnedMesh ? mesh : mesh.geometry, pad);
    const styled = source => getToonMaterial(source, materialOpts, mesh.geometry.hasAttribute('color'));
    mesh.material = Array.isArray(mesh.material) ? mesh.material.map(styled) : styled(mesh.material);
    mesh.castShadow = opts.castShadow ?? (role !== 'prop' || mesh.castShadow);
    if (opts.enableMirrorLayer === true) mesh.layers.enable(1);
    if (opts.enableMirrorLayer === false) mesh.layers.disable(1);
  });
  return root;
}

function morphMouth(root) {
  let mouth = null;
  root.traverse(mesh => {
    if (mouth || !mesh.morphTargetInfluences || !mesh.morphTargetDictionary) return;
    const label = Object.keys(mesh.morphTargetDictionary).find(name => {
      const normalized = name.toLowerCase().replace(/[^a-z]/g, '');
      return normalized === 'mouthopen' || normalized === 'talk';
    });
    if (label) mouth = { influences: mesh.morphTargetInfluences, index: mesh.morphTargetDictionary[label] };
  });
  return mouth;
}

function boneFor(root, value, pattern) {
  if (typeof value === 'string') return root.getObjectByName(value);
  if (value?.isObject3D) return value;
  let found = null;
  root.traverse(node => { if (!found && node.isBone && pattern.test(node.name)) found = node; });
  return found;
}

export function createCrowdAnimationScheduler() {
  const states = new Map();
  const statesByRoot = new WeakMap();
  const eyes = new THREE.Vector3(), anchor = new THREE.Vector3(), point = new THREE.Vector3();
  const clipSpace = new THREE.Matrix4();
  const frustum = new THREE.Frustum();
  const bounds = new THREE.Sphere();
  let clock = 0, tick = 0, sequence = 0;
  const stats = { near: 0, mid: 0, sleeping: 0, culled: 0, shadows: 0, updated: 0 };

  function restoreMouth(state, pose) {
    if (pose.jaw) state.jaw.rotation.x = pose.jawPitch;
    if (pose.morph) state.mouth.influences[state.mouth.index] = pose.mouthValue;
    if (pose.nod) state.head.rotation.x = pose.headPitch;
    pose.jaw = pose.morph = pose.nod = false;
  }

  function restorePose(state) {
    if (!state.pose) return;
    if (state.pose.head) state.head.rotation.y = state.pose.yaw;
    restoreMouth(state, state.pose);
    state.pose = null;
  }

  function register(entry) {
    const { root } = entry;
    if (!root?.isObject3D) throw new TypeError('Crowd entry requires an Object3D root');
    const id = entry.id ?? root.uuid;
    if (states.get(id)?.entry === entry) return id;
    unregister(root);
    unregister(id);
    root.updateWorldMatrix(true, true);
    const box = new THREE.Box3().setFromObject(root);
    const center = box.isEmpty() ? new THREE.Vector3() : root.worldToLocal(box.getCenter(new THREE.Vector3()));
    const scale = root.matrixWorld.getMaxScaleOnAxis() || 1;
    const baseRadius = box.isEmpty() ? 0.5 : Math.max(0.1, box.getBoundingSphere(new THREE.Sphere()).radius / scale);
    const radius = Number.isFinite(entry.boundsRadius) && entry.boundsRadius > 0 ? entry.boundsRadius
      : baseRadius + clamped(entry.boundsPad, 0, Infinity, 0);
    const shadowMeshes = [];
    root.traverse(mesh => { if (mesh.isMesh && mesh.castShadow) shadowMeshes.push(mesh); });
    const state = {
      id, entry, root, center, radius, shadowMeshes,
      speakerId: entry.speakerId ?? id,
      phase: sequence++ % 2,
      mixer: entry.mixer ?? new THREE.AnimationMixer(root),
      clips: new Map((entry.clips ?? entry.animations ?? root.animations).map(clip => [clip.name, clip])),
      jaw: boneFor(root, entry.jawBone, /jaw|lower.*beak|beak.*lower/i),
      head: boneFor(root, entry.headBone, /head|skull/i),
      mouth: morphMouth(root),
      voice: 0, elapsed: 0, pose: null, action: null,
    };
    states.set(id, state);
    statesByRoot.set(root, state);
    if (entry.idleClip) triggerAction(id, entry.idleClip, { fade: 0 });
    return id;
  }

  function unregister(idOrEntry) {
    const root = idOrEntry?.isObject3D ? idOrEntry : idOrEntry?.root;
    const state = root ? statesByRoot.get(root) : states.get(idOrEntry?.id ?? idOrEntry);
    if (!state) return false;
    restorePose(state);
    for (const mesh of state.shadowMeshes) mesh.castShadow = true;
    state.mixer.stopAllAction();
    state.mixer.uncacheRoot(state.root);
    states.delete(state.id);
    statesByRoot.delete(state.root);
    return true;
  }

  function setVoiceEnvelope(speakerId, open01) {
    let matched = false;
    for (const state of states.values()) {
      if (state.speakerId !== speakerId) continue;
      state.voice = clamped(open01, 0, 1, 0);
      if (state.voice === 0 && state.pose) restoreMouth(state, state.pose);
      matched = true;
    }
    return matched;
  }

  function triggerAction(id, clipName, opts = {}) {
    const state = states.get(id);
    const clip = state?.clips.get(clipName);
    if (!clip) return false;
    const action = state.mixer.clipAction(clip);
    const loop = opts.loop === false ? THREE.LoopOnce
      : opts.loop === THREE.LoopOnce || opts.loop === THREE.LoopPingPong ? opts.loop : THREE.LoopRepeat;
    const fade = clamped(opts.fade ?? opts.fadeDuration, 0, 2, 0.14);
    if (state.action && state.action !== action) {
      if (fade) state.action.fadeOut(fade);
      else state.action.stop();
    }
    if (opts.reset !== false) action.reset();
    action.setLoop(loop, opts.repetitions ?? (loop === THREE.LoopOnce ? 1 : Infinity));
    action.clampWhenFinished = opts.clampWhenFinished ?? loop === THREE.LoopOnce;
    action.setEffectiveWeight(clamped(opts.weight, 0, 1, 1));
    action.setEffectiveTimeScale(clamped(opts.timeScale ?? opts.speed, -4, 4, 1));
    if (fade) action.fadeIn(fade);
    state.action = action.play();
    return action;
  }

  function applyPose(state) {
    const { head, jaw, mouth, voice } = state;
    const pose = {};
    if (head?.parent) {
      head.parent.worldToLocal(point.copy(eyes));
      point.sub(head.position);
      pose.head = true;
      pose.yaw = head.rotation.y;
      head.rotation.y += clamped(Math.atan2(point.x, point.z) * 0.25, -0.24, 0.24, 0);
    }
    if (voice > 0) {
      if (jaw) {
        pose.jaw = true;
        pose.jawPitch = jaw.rotation.x;
        jaw.rotation.x += voice * 0.32;
      } else if (mouth) {
        pose.morph = true;
        pose.mouthValue = mouth.influences[mouth.index];
        mouth.influences[mouth.index] = Math.max(pose.mouthValue, voice);
      } else if (head) {
        pose.nod = true;
        pose.headPitch = head.rotation.x;
        head.rotation.x += voice * 0.09;
      }
    }
    state.pose = pose;
  }

  function update(dt, camera, shadowAnchor) {
    for (const key of Object.keys(stats)) stats[key] = 0;
    if (!camera?.isCamera || states.size === 0) return;
    const elapsed = clamped(dt, 0, 0.25, 0);
    clock += elapsed;
    const previous = tick;
    tick = Math.floor(clock * 60 + 1e-7);
    camera.updateWorldMatrix(true, false);
    eyes.setFromMatrixPosition(camera.matrixWorld);
    if (shadowAnchor?.isObject3D) shadowAnchor.getWorldPosition(anchor);
    else if (shadowAnchor?.isVector3) anchor.copy(shadowAnchor);
    else anchor.copy(eyes);
    clipSpace.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(clipSpace, camera.coordinateSystem, camera.reversedDepth);

    for (const state of states.values()) {
      const { root, shadowMeshes } = state;
      root.updateWorldMatrix(true, false);
      point.setFromMatrixPosition(root.matrixWorld);
      const distance = eyes.distanceToSquared(point);
      const inRange = distance <= 45 * 45;
      bounds.center.copy(state.center).applyMatrix4(root.matrixWorld);
      bounds.radius = state.radius * root.matrixWorld.getMaxScaleOnAxis();
      let visible = inRange && frustum.intersectsSphere(bounds);
      for (let parent = root; visible && parent; parent = parent.parent) visible = parent.visible;
      const shadow = visible && distance < 28 * 28 && anchor.distanceToSquared(point) < 28 * 28;
      for (const mesh of shadowMeshes) mesh.castShadow = shadow;
      if (shadow && shadowMeshes.length) stats.shadows++;
      if (!visible) {
        stats.sleeping++;
        if (inRange) stats.culled++;
        state.elapsed = 0;
        restorePose(state);
        continue;
      }
      const near = distance < 18 * 18;
      stats[near ? 'near' : 'mid']++;
      state.elapsed += elapsed;
      const due = tick > previous;
      if (!due) continue;
      restorePose(state);
      state.mixer.update(state.elapsed);
      state.elapsed = 0;
      if (near) applyPose(state);
      stats.updated++;
    }
  }

  function clear() {
    for (const id of states.keys()) unregister(id);
    for (const key of Object.keys(stats)) stats[key] = 0;
    clock = tick = sequence = 0;
  }

  return {
    register, unregister, setVoiceEnvelope, triggerAction, update, clear,
    getStats: () => ({ registered: states.size, ...stats }),
  };
}

function packURL(reference, base) {
  if (typeof reference !== 'string' || !reference.trim() || /^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(reference.trim())) return null;
  const url = new URL(reference, base);
  return url.origin === base.origin && url.pathname.toLowerCase().endsWith('.glb') ? url : null;
}

function looksLikeGlb(bytes) {
  if (bytes.byteLength < 20 || bytes.byteLength >= 1_800_000) return false;
  const header = new DataView(bytes);
  return header.getUint32(0, true) === 0x46546c67
    && header.getUint32(4, true) === 2
    && header.getUint32(8, true) === bytes.byteLength
    && header.getUint32(12, true) > 0
    && 20 + header.getUint32(12, true) <= bytes.byteLength
    && header.getUint32(16, true) === 0x4e4f534a;
}

function findPackNode(gltf, name) {
  if (!name) return gltf.scene;
  for (const scene of gltf.scenes) {
    const node = scene.getObjectByName(name);
    if (node) return node;
  }
  return null;
}

function cloneActor(source, animations) {
  const keep = new Set();
  source.traverse(node => keep.add(node));
  const bones = new Set();
  for (const node of keep) if (node.isSkinnedMesh) node.skeleton.bones.forEach(bone => bones.add(bone));
  let branch = source;
  for (const bone of bones) {
    const ancestors = new Set();
    for (let cursor = bone; cursor; cursor = cursor.parent) ancestors.add(cursor);
    while (branch.parent && !ancestors.has(branch)) branch = branch.parent;
  }
  for (const node of [source, ...bones]) {
    for (let cursor = node; cursor && cursor !== branch; cursor = cursor.parent) keep.add(cursor);
  }
  keep.add(branch);
  const root = cloneSkeleton(branch);
  const remap = new Map();
  const pair = (original, clone) => {
    remap.set(original.uuid, clone);
    original.children.forEach((child, i) => pair(child, clone.children[i]));
    original.children.forEach(child => {
      if (!keep.has(child)) remap.get(child.uuid).removeFromParent();
    });
  };
  pair(branch, root);
  const clips = [];
  for (const clip of animations) {
    const tracks = [];
    for (const track of clip.tracks) {
      const binding = THREE.PropertyBinding.parseTrackName(track.name);
      const mapped = remap.get(binding.nodeName);
      if (mapped && root.getObjectByProperty('uuid', mapped.uuid)) {
        const trackCopy = track.clone();
        trackCopy.name = mapped.uuid + track.name.slice(binding.nodeName.length);
        tracks.push(trackCopy);
      } else if (THREE.PropertyBinding.findNode(root, binding.nodeName)) {
        tracks.push(track);
      }
    }
    if (tracks.length) clips.push(new THREE.AnimationClip(clip.name, clip.duration, tracks, clip.blendMode));
  }
  root.animations = clips;
  return root;
}

function place(node, opts) {
  if (opts.matrix?.isMatrix4) {
    opts.matrix.decompose(node.position, node.quaternion, node.scale);
    return;
  }
  if (opts.position?.isVector3) node.position.copy(opts.position);
  else if (Array.isArray(opts.position)) node.position.fromArray(opts.position);
  else if ([opts.x, opts.y, opts.z].some(Number.isFinite)) node.position.set(opts.x ?? 0, opts.y ?? 0, opts.z ?? 0);
  if (opts.rotation?.isEuler) node.rotation.copy(opts.rotation);
  else if (Array.isArray(opts.rotation)) node.rotation.fromArray(opts.rotation);
  else if (Number.isFinite(opts.yaw ?? opts.rotation)) node.rotation.y = opts.yaw ?? opts.rotation;
  if (opts.scale?.isVector3) node.scale.copy(opts.scale);
  else if (Array.isArray(opts.scale)) node.scale.fromArray(opts.scale);
  else if (Number.isFinite(opts.scale)) node.scale.setScalar(opts.scale);
}

function geometryLayout(geometry) {
  return JSON.stringify([Boolean(geometry.index), Object.keys(geometry.attributes).sort().map(name => {
    const a = geometry.attributes[name];
    return [name, a.itemSize, a.normalized, a.array.constructor.name, a.gpuType];
  })]);
}

function disposeResources(roots) {
  const geos = new Set(), mats = new Set(), textures = new Set(), bitmaps = new Set(), skeletons = new Set();
  for (const root of roots) {
    root.traverse(node => {
      if (node.skeleton) skeletons.add(node.skeleton);
      if (node.isBatchedMesh) node.dispose();
      else {
        if (node.isInstancedMesh) node.dispose();
        if (node.geometry) geos.add(node.geometry);
      }
      if (Array.isArray(node.material)) node.material.forEach(material => mats.add(material));
      else if (node.material) mats.add(node.material);
    });
  }
  for (const skeleton of skeletons) skeleton.dispose();
  for (const geometry of geos) geometry.dispose();
  for (const material of mats) {
    const source = materialOrigins.get(material) || material;
    const variants = toonMaterials.get(source);
    if (variants) {
      mats.add(source);
      for (const variant of variants.values()) mats.add(variant);
      toonMaterials.delete(source);
    }
    for (const value of Object.values(material)) if (value?.isTexture) textures.add(value);
    material.dispose();
  }
  for (const texture of textures) {
    texture.dispose();
    const image = texture.source?.data;
    if (typeof image?.close === 'function') bitmaps.add(image);
  }
  for (const image of bitmaps) image.close();
}

export function createAssetPackManager(opts = {}) {
  const scheduler = createCrowdAnimationScheduler();
  const controller = new AbortController();
  const fetcher = opts.fetch ?? globalThis.fetch?.bind(globalThis);
  const request = { signal: controller.signal, mode: 'same-origin' };
  const packs = new Map(), pending = new Map(), urlByPack = new Map(), outputs = new Map();
  let manifestURL;
  let probe;
  let available = false, disposed = false;
  let manifestModelCount = 0;
  try {
    if (globalThis.location?.protocol !== 'file:') {
      const base = opts.baseUrl ?? globalThis.document?.baseURI ?? globalThis.location?.href;
      const url = new URL(opts.manifestUrl ?? './assets/manifest.json', base);
      if ((url.protocol === 'http:' || url.protocol === 'https:') && (!base || url.origin === new URL(base).origin)) {
        manifestURL = url;
      }
    }
  } catch {
    // Offline and invalid locations use the built-in scene.
  }

  const loadingManager = new THREE.LoadingManager().setURLModifier(reference => {
    if (/^(?:blob:|data:)/i.test(reference)) return reference;
    const url = new URL(reference, manifestURL);
    if (url.origin !== manifestURL.origin) throw new Error('Asset dependency must be same-origin');
    return url.href;
  });
  const loader = new GLTFLoader(loadingManager).setMeshoptDecoder(MeshoptDecoder);

  const responseType = response => (response.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase();
  const responseOK = response => response.ok && (!response.url || new URL(response.url).origin === manifestURL.origin);

  function probeManifest() {
    if (disposed || !manifestURL || !fetcher) return Promise.resolve(false);
    if (available) return Promise.resolve(true);
    if (probe) return probe;
    probe = Promise.resolve().then(async () => {
      if (disposed) return false;
      const response = await fetcher(manifestURL.href, request);
      if (!responseOK(response) || !/^application\/(?:json|[\w.+-]+\+json)$/.test(responseType(response))) return false;
      const manifest = await response.json();
      if (disposed || manifest?.schema !== 'tokencraft-assets-v2' || !manifest.packs || typeof manifest.packs !== 'object') return false;
      const base = new URL(response.url || manifestURL.href);
      const rows = Array.isArray(manifest.packs) ? manifest.packs.map(entry => [entry?.id, entry]) : Object.entries(manifest.packs);
      const urls = new Map();
      for (const [id, entry] of rows) {
        const url = packURL(typeof entry === 'string' ? entry : entry?.url ?? entry?.path, base);
        if (typeof id !== 'string' || !id.trim() || !url || urls.has(id)) return false;
        urls.set(id, url);
      }
      if (!urls.size) return false;
      for (const [id, url] of urls) urlByPack.set(id, url);
      const modelKeysCount = manifest.models && typeof manifest.models === 'object'
        ? (Array.isArray(manifest.models) ? manifest.models.length : Object.keys(manifest.models).length)
        : 0;
      manifestModelCount = Math.max(Number(manifest.totalUniqueModels) || 0, Number(manifest.uniqueModels) || 0, modelKeysCount);
      available = true;
      return true;
    }).catch(() => false).finally(() => { probe = null; });
    return probe;
  }

  function loadPack(packId) {
    if (disposed || !manifestURL) return Promise.resolve(false);
    if (packs.has(packId)) return Promise.resolve(packs.get(packId));
    if (pending.has(packId)) return pending.get(packId);
    const load = (async () => {
      if (!await probeManifest() || disposed || !urlByPack.has(packId)) return false;
      const url = urlByPack.get(packId);
      const response = await fetcher(url.href, request);
      if (!responseOK(response) || /^(?:text\/html|application\/xhtml\+xml)$/.test(responseType(response))) return false;
      const bytes = await response.arrayBuffer();
      if (disposed || !looksLikeGlb(bytes)) return false;
      const path = new URL('.', response.url || url.href).href;
      const gltf = await loader.parseAsync(bytes, path);
      if (disposed) {
        disposeResources(gltf.scenes);
        return false;
      }
      packs.set(packId, gltf);
      return gltf;
    })().catch(() => false).finally(() => pending.delete(packId));
    pending.set(packId, load);
    return load;
  }

  function instantiateCharacter(packId, nodeName, options = {}) {
    const gltf = packs.get(packId);
    const source = gltf && findPackNode(gltf, nodeName);
    if (!source || disposed) return false;
    const root = cloneActor(source, gltf.animations);
    const selected = nodeName && root.getObjectByName(nodeName) || root;
    adaptGlbToStorybookToon(selected, { role: 'character', ...options });
    place(root, options);
    const entry = {
      ...options, root, id: options.id ?? root.uuid,
      mixer: new THREE.AnimationMixer(root), clips: root.animations,
    };
    if (entry.idleClip === undefined) entry.idleClip = root.animations.find(clip => /^idle$/i.test(clip.name))?.name;
    const owned = new Set();
    root.traverse(node => {
      if (node.isSkinnedMesh && node.skeleton) owned.add(node.skeleton);
      if (node.isInstancedMesh || node.isBatchedMesh) owned.add(node);
    });
    if (options.register !== false) scheduler.register(entry);
    outputs.set(root, { mixer: entry.mixer, owned });
    return entry;
  }

  function createBatchedDecor(packId, placements = []) {
    const gltf = packs.get(packId);
    if (!gltf || disposed || !Array.isArray(placements)) return false;
    const root = new THREE.Group();
    const groupsByMaterial = new Map();
    const transform = new THREE.Object3D();
    const inverse = new THREE.Matrix4(), authored = new THREE.Matrix4();
    const origin = new THREE.Vector3();

    for (const placement of placements) {
      if (!placement) continue;
      const source = findPackNode(gltf, placement.nodeName ?? placement.name);
      if (!source) continue;
      source.updateWorldMatrix(true, true);
      inverse.copy(source.matrixWorld).invert();
      authored.compose(origin, source.quaternion, source.scale);
      transform.position.set(0, 0, 0);
      transform.rotation.set(0, 0, 0);
      transform.scale.setScalar(1);
      place(transform, placement);
      transform.updateMatrix();
      source.traverseVisible(mesh => {
        if (!mesh.isMesh || mesh.isSkinnedMesh || mesh.isInstancedMesh || mesh.isBatchedMesh
          || mesh.morphTargetInfluences?.length || Array.isArray(mesh.material) || !mesh.geometry.hasAttribute('position')) return;
        const geometry = mesh.geometry;
        sanitizeGeometry(geometry);
        const toonOpts = { role: 'prop', stripMicroNormalMap: placement.stripMicroNormalMap ?? true,
          warmth: clamped(placement.warmth, 0, 1, 0.72), fog: placement.fog };
        const material = getToonMaterial(mesh.material, toonOpts, geometry.hasAttribute('color'));
        let groups = groupsByMaterial.get(material);
        if (!groups) groupsByMaterial.set(material, groups = new Map());
        const castShadow = placement.castShadow ?? mesh.castShadow;
        const mirror = placement.enableMirrorLayer ?? mesh.layers.isEnabled(1);
        const key = JSON.stringify([geometryLayout(geometry), castShadow, mesh.receiveShadow, mirror]);
        let batch = groups.get(key);
        if (!batch) groups.set(key, batch = { instances: [], geometries: new Set(), castShadow, receiveShadow: mesh.receiveShadow, mirror });
        const matrix = transform.matrix.clone().multiply(authored).multiply(inverse).multiply(mesh.matrixWorld);
        batch.geometries.add(geometry);
        batch.instances.push({ geometry, matrix });
      });
    }
    for (const [material, groups] of groupsByMaterial) {
      for (const { instances, geometries, castShadow, receiveShadow, mirror } of groups.values()) {
        let vertices = 0, indices = 0;
        for (const geometry of geometries) {
          vertices += geometry.getAttribute('position').count;
          indices += geometry.index?.count ?? 0;
        }
        const mesh = new THREE.BatchedMesh(instances.length, vertices, indices, material);
        const ids = new Map();
        for (const geometry of geometries) ids.set(geometry, mesh.addGeometry(geometry));
        for (const { geometry, matrix } of instances) mesh.setMatrixAt(mesh.addInstance(ids.get(geometry)), matrix);
        mesh.castShadow = castShadow;
        mesh.receiveShadow = receiveShadow;
        if (mirror) mesh.layers.enable(1);
        root.add(mesh);
      }
    }
    if (!root.children.length) return false;
    outputs.set(root, { owned: new Set(root.children) });
    return root;
  }

  function releaseInstance(target) {
    const root = target?.isObject3D ? target : target?.root;
    const output = outputs.get(root);
    if (!output) return false;
    outputs.delete(root);
    scheduler.unregister(root);
    // A manually driven actor can still have cached actions after unregistering.
    if (output.mixer?.stats.actions.total) {
      output.mixer.stopAllAction();
      output.mixer.uncacheRoot(root);
    }
    root.removeFromParent();
    for (const resource of output.owned) resource.dispose();
    return true;
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    available = false;
    controller.abort();
    loadingManager.abort();
    for (const root of outputs.keys()) releaseInstance(root);
    scheduler.clear();
    disposeResources([...packs.values()].flatMap(gltf => gltf.scenes));
    packs.clear();
    pending.clear();
    urlByPack.clear();
  }

  return {
    probeManifest,
    isExternalAvailable: () => available,
    loadPack, loadModelPack: loadPack, prefetchPack: loadPack,
    instantiateCharacter, instantiateActor: instantiateCharacter,
    createBatchedDecor, buildBatchedProps: createBatchedDecor,
    releaseInstance, releaseOutput: releaseInstance, disposeActor: releaseInstance,
    scheduler,
    getLoadedStats: () => ({
      available,
      manifestUniqueModels: manifestModelCount,
      loadedPacks: packs.size,
      pendingPacks: pending.size,
      outputs: outputs.size,
    }),
    dispose,
  };
}
