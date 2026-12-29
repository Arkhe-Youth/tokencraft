import * as THREE from '../../vendor/three/three.module.js';
import { fullscreen, ambientOcclusion, bilateralAo, paintedEdges, brightPass, filmFinish } from '../shaders/paint.js';

const tiers = {
  high: { scale: 1, dpr: 2, ao: 10, brush: 0.46, bloom: 0.275, shadow: 2048 },
  medium: { scale: 0.88, dpr: 1.5, ao: 6, brush: 0.36, bloom: 0.22, shadow: 1024 },
  low: { scale: 0.72, dpr: 1.25, ao: 0, brush: 0, bloom: 0, shadow: 512 },
};
const filters = ['none', 'dawn', 'aurora', 'tiltshift'];

const aoUniforms = `
  uniform sampler2D tcAoMap, tcAoDepth;
  uniform vec2 tcAoInvResolution;
  uniform float tcAoActive;
`;
const applyAo = `
  if (tcAoActive > 0.5) {
    vec2 tcUv = gl_FragCoord.xy * tcAoInvResolution;
    float tcDepthDelta = abs(texture2D(tcAoDepth, tcUv).r - gl_FragCoord.z);
    float tcSurface = 1.0 - smoothstep(0.000025, 0.00022, tcDepthDelta);
    tcOcclusion = tcSurface * (1.0 - texture2D(tcAoMap, tcUv).r);
    reflectedLight.indirectDiffuse *= 1.0 - tcOcclusion * vec3(1.06, 0.96, 0.78);
    reflectedLight.directDiffuse *= 1.0 - tcOcclusion * vec3(0.45, 0.41, 0.29);
    reflectedLight.indirectSpecular *= 1.0 - 0.56 * tcOcclusion;
  }
`;
const stylizedLighting = `
  {
    float tcDirLum = dot(reflectedLight.directDiffuse, vec3(0.2126, 0.7152, 0.0722));
    float tcIndLum = dot(reflectedLight.indirectDiffuse, vec3(0.2126, 0.7152, 0.0722));
    float tcShadowAmt = 1.0 - smoothstep(0.04, 0.62, tcDirLum / max(tcDirLum + tcIndLum, 0.0004));
    reflectedLight.directDiffuse *= vec3(1.08, 1.02, 0.92);
    vec3 tcCoolSky = vec3(0.56, 0.82, 1.20);
    #if NUM_HEMI_LIGHTS > 0
      tcCoolSky = mix(tcCoolSky, normalize(max(hemisphereLights[0].skyColor, vec3(0.05))) * 1.50, 0.42);
    #endif
    reflectedLight.indirectDiffuse *= mix(vec3(0.99, 1.0, 1.04), tcCoolSky, tcShadowAmt * 0.74);
    reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(0.036, 0.098, 0.220) * tcShadowAmt * (1.0 - 0.55 * tcOcclusion);
    float tcNoV = clamp(dot(geometryNormal, geometryViewDir), 0.0, 1.0);
    float tcFresnel = pow(1.0 - tcNoV, 3.0) * (0.44 + 0.56 * clamp(geometryNormal.y * 0.5 + 0.5, 0.0, 1.0));
    vec3 tcRimCol = vec3(0.48, 0.34, 0.16);
    #if NUM_DIR_LIGHTS > 0
      float tcBacklit = 0.35 + 0.65 * smoothstep(-0.35, 0.85, dot(-geometryViewDir, directionalLights[0].direction));
      float tcEdgeGraze = 0.42 + 0.58 * smoothstep(-0.45, 0.55, dot(geometryNormal, directionalLights[0].direction));
      tcRimCol = directionalLights[0].color * vec3(0.38, 0.27, 0.13) * tcBacklit * tcEdgeGraze;
    #endif
    reflectedLight.directDiffuse += tcRimCol * tcFresnel * (0.36 + 0.64 * sqrt(max(diffuseColor.rgb, vec3(0.04)))) * (1.0 - 0.6 * tcOcclusion);
  }
`;

function depthTexture(w, h) {
  return new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
}

function target(w, h, { hdr = false, nearest = false, depth = null } = {}) {
  const filter = nearest ? THREE.NearestFilter : THREE.LinearFilter;
  return new THREE.WebGLRenderTarget(w, h, {
    type: hdr ? THREE.HalfFloatType : THREE.UnsignedByteType,
    minFilter: filter, magFilter: filter, depthBuffer: depth !== null, depthTexture: depth,
    generateMipmaps: false, colorSpace: THREE.NoColorSpace,
  });
}

export function createRenderPipeline({ renderer, scene, camera }) {
  const gl = renderer.getContext();
  const mobile = globalThis.matchMedia?.('(pointer: coarse)').matches ?? false;
  let quality = mobile ? 'medium' : 'high';
  let filter = 0, tilt = false, focusY = 0.54;
  let disposed = false, failed = false, buffers = null, layout = null;
  const canPost = renderer.capabilities.isWebGL2 && !renderer.capabilities.reversedDepthBuffer
    && !renderer.capabilities.logarithmicDepthBuffer && !!gl.getExtension('EXT_color_buffer_float');
  const size = new THREE.Vector2();
  const shadow = renderer.shadowMap;
  const originalShadow = { enabled: shadow.enabled, type: shadow.type };
  shadow.enabled = true;
  shadow.type = THREE.PCFShadowMap;
  scene.userData.tcQualityTier = quality;

  const quadScene = new THREE.Scene();
  const quadCamera = new THREE.Camera();
  const quadGeometry = new THREE.BufferGeometry();
  quadGeometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const quad = new THREE.Mesh(quadGeometry);
  quad.material.dispose();
  quad.frustumCulled = false;
  quadScene.add(quad);

  const makePass = (fragmentShader, values) => new THREE.ShaderMaterial({
    vertexShader: fullscreen, fragmentShader, uniforms: Object.fromEntries(Object.entries(values)
      .map(([key, value]) => [key, { value }])),
    depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false,
  });

  const normal = new THREE.MeshNormalMaterial({ side: THREE.FrontSide, toneMapped: false });
  const inverseProjection = camera.projectionMatrixInverse;
  const geom = { tNormal: null, tDepth: null, inverseProjection };
  const ao = makePass(ambientOcclusion, { ...geom, projection: camera.projectionMatrix, taps: 10 });
  const bilateral = makePass(bilateralAo, { ...geom, tInput: null, stepUv: new THREE.Vector2() });
  const paint = makePass(paintedEdges, {
    ...geom, tColor: null, texel: new THREE.Vector2(), ink: new THREE.Color(0x2d2a4a), brushStrength: 0,
  });
  const bright = makePass(brightPass, { tColor: null, texel: new THREE.Vector2() });
  const finish = makePass(filmFinish, {
    ...geom, tColor: null, tBloom: null, texel: new THREE.Vector2(), bloomStep: new THREE.Vector2(),
    lightUv: new THREE.Vector2(), rays: 0, halationTint: new THREE.Color(0xffc67d),
    bloomStrength: 0, photoFilter: 0, tilt: 0, focusY, dof: new THREE.Vector2(), toneMappingExposure: 1,
  });

  const aoBindings = {
    tcAoActive: { value: 0 }, tcAoMap: { value: null }, tcAoDepth: { value: null },
    tcAoInvResolution: { value: new THREE.Vector2() },
  };
  const patchedMaterials = new Map();
  const opaque = [], late = [], skipNormals = [];
  const hidden = [];
  const oldClear = new THREE.Color();
  const shadowCenter = new THREE.Vector3(), lightOffset = new THREE.Vector3();
  const cameraWorld = new THREE.Vector3(), viewDirection = new THREE.Vector3();
  const lightPoint = new THREE.Vector3(), axis = new THREE.Vector3();
  const basis = new THREE.Matrix4();
  const zero = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  let originalLight = null;

  function patchLighting(material) {
    if (patchedMaterials.has(material) || !(material.isMeshStandardMaterial || material.isMeshToonMaterial
      || material.isMeshPhongMaterial || material.isMeshLambertMaterial)) return;
    const priorCompile = material.onBeforeCompile, priorKey = material.customProgramCacheKey;
    const key = priorKey.call(material);
    const useAo = material.userData.tcSkipGeometry !== true;
    const compile = function (shader, owner) {
      priorCompile.call(this, shader, owner);
      if (useAo) {
        Object.assign(shader.uniforms, aoBindings);
        shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\n' + aoUniforms);
      }
      shader.fragmentShader = shader.fragmentShader.replace('#include <aomap_fragment>',
        '#include <aomap_fragment>\nfloat tcOcclusion = 0.0;\n' + (useAo ? applyAo : '') + stylizedLighting);
    };
    material.onBeforeCompile = compile;
    material.customProgramCacheKey = () => key + (useAo ? ':tc-light-ao' : ':tc-light');
    material.needsUpdate = true;
    patchedMaterials.set(material, { priorCompile, priorKey, compile });
  }

  // Prepare one material at a time against the next set's lights. Clones
  // keep the live scene and its shadow map untouched during the current shot.
  const depthPass = new THREE.MeshDepthMaterial({ side: THREE.BackSide });
  let pending = null;
  if (canPost && gl.getExtension('KHR_parallel_shader_compile')) {
    scene.userData.tcPrepareSet = roots => {
      pending = null;
      if (!roots || failed || !tiers[quality].ao) return;
      const lighting = new THREE.Scene();
      lighting.environment = scene.environment;
      const queue = new Map();
      for (const root of roots) root.traverse(object => {
        if (object.isLight) lighting.add(object.clone(false));
        const mat = object.material;
        if (!mat) return;
        const variant = [object.type, !!object.isInstancedMesh, !!object.instanceColor,
          Boolean(object.isBatchedMesh), object.morphTargetInfluences?.length || 0].join('/');
        const id = object.isSprite ? 'sprite:' + !!mat.map + ':' + mat.fog
          : (Array.isArray(mat) ? mat[0] : mat).id + ':' + variant;
        if (!queue.has(id)) queue.set(id, { object, mat });
        if (!object.isMesh || mat.transparent || mat.userData?.tcAtmosphere) return;
        if (!queue.has(variant)) queue.set(variant, { object, mat: normal });
        if (object.castShadow) queue.set('depth:' + variant + !!mat.map, { object, mat: depthPass });
      });
      pending = { lighting, objects: queue.values() };
    };
  }

  function prepareNextMaterial() {
    const { value } = pending.objects.next();
    if (!value) { pending = null; return; }
    const { object, mat } = value;
    // Shadow draws have no scene fog, while normal draws disable shadow maps.
    pending.lighting.fog = mat === depthPass ? null : scene.fog;
    if (mat === depthPass) depthPass.map = object.material.map || null;
    if (mat.map?.isTexture) renderer.initTexture(mat.map);
    if (!Array.isArray(mat) && !mat.transparent && !mat.transmission && !mat.userData.tcAtmosphere) patchLighting(mat);
    // Use a shallow copy when a pass overrides the object's material. The live
    // object stays parented and retains its exact visibility and shadow flags.
    const sample = object.children.length || mat !== object.material ? object.clone(false) : object;
    sample.material = mat;
    const enabled = shadow.enabled;
    try {
      if (mat === normal) shadow.enabled = false;
      renderer.compileAsync(sample, camera, pending.lighting);
    } finally {
      shadow.enabled = enabled;
    }
  }

  function collectPasses() {
    opaque.length = late.length = skipNormals.length = 0;
    scene.traverseVisible(object => {
      if (!object.material) return;
      const list = Array.isArray(object.material) ? object.material : [object.material];
      for (const mat of list) {
        if (!mat?.visible) continue;
        const entry = [object, mat];
        if (mat.transparent || mat.transmission > 0 || mat.userData.tcAtmosphere) {
          late.push(entry);
        } else {
          opaque.push(entry);
          if (!object.isMesh || !mat.depthWrite || !mat.depthTest || mat.alphaTest > 0
            || mat.alphaHash || mat.side === THREE.BackSide || mat.allowOverride === false
            || mat.userData.tcSkipGeometry === true) skipNormals.push(entry);
          patchLighting(mat);
        }
      }
    });
  }

  function releaseMaterials() {
    for (const [material, { priorCompile, priorKey, compile }] of patchedMaterials) {
      if (material.onBeforeCompile !== compile) continue;
      material.onBeforeCompile = priorCompile;
      material.customProgramCacheKey = priorKey;
      material.needsUpdate = true;
    }
    patchedMaterials.clear();
  }

  function hide(entries) {
    for (const [object, material] of entries) {
      const original = object.material;
      // Filter before Three builds its render list. Child layers and shared
      // materials remain usable by other objects and material groups.
      if (Array.isArray(original)) {
        if (!original.includes(material)) continue;
        hidden.push([object, original]);
        object.material = original.map(group => group === material ? undefined : group);
      } else if (object.layers.mask) {
        hidden.push([object, object.layers.mask]);
        object.layers.mask = 0;
      }
    }
  }

  function reveal(keep = 0) {
    while (hidden.length > keep) {
      const [object, original] = hidden.pop();
      if (typeof original === 'number') object.layers.mask = original;
      else object.material = original;
    }
  }

  function releaseBuffers() {
    if (!buffers) return;
    for (const buffer of Object.values(buffers)) buffer.dispose();
    buffers = null;
    aoBindings.tcAoMap.value = aoBindings.tcAoDepth.value = null;
  }

  function ensureBuffers(tier) {
    if (!layout) renderer.getSize(size);
    const dpr = Math.min(renderer.getPixelRatio(), tier.dpr);
    const scale = dpr * tier.scale;
    const w = Math.min(renderer.capabilities.maxTextureSize, Math.max(1, Math.round((layout?.w ?? size.x) * scale)));
    const h = Math.min(renderer.capabilities.maxTextureSize, Math.max(1, Math.round((layout?.h ?? size.y) * scale)));
    if (buffers?.color.width === w && buffers.color.height === h && !!buffers.normals === !!tier.ao) return;
    releaseBuffers();
    const depth = depthTexture(w, h);
    buffers = { color: target(w, h, { hdr: true, depth }) };
    if (tier.ao) {
      const halfW = Math.max(1, Math.ceil(w / 2)), halfH = Math.max(1, Math.ceil(h / 2));
      buffers.normals = target(w, h, { nearest: true, depth: depthTexture(w, h) });
      buffers.ao = target(halfW, halfH);
      buffers.blur = target(halfW, halfH);
      // Both color targets use the same opaque depth. Fullscreen passes leave it intact.
      buffers.paint = target(w, h, { hdr: true, depth });
      buffers.bright = target(Math.max(1, Math.ceil(w / 4)), Math.max(1, Math.ceil(h / 4)), { hdr: true });
    }
    for (const buffer of Object.values(buffers)) {
      renderer.setRenderTarget(buffer);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
        throw new Error('Incomplete cinematic render target');
      }
    }
  }

  function updateShadow(tier, anchor) {
    const light = scene.userData.tcLighting?.sun;
    if (!light?.castShadow) return;
    const map = light.shadow;
    originalLight ??= { light, position: light.position.clone(), target: light.target.position.clone(),
      size: map.mapSize.clone(), map: map.map, normalBias: map.normalBias };
    const mapSize = mobile ? Math.min(tier.shadow, 1024) : tier.shadow;
    map.normalBias = 0.036 * (2048 / mapSize);
    if (map.mapSize.x !== mapSize) {
      map.mapSize.setScalar(mapSize);
      map.map?.dispose();
      map.map = null;
      shadow.needsUpdate = true;
    }
    camera.getWorldPosition(cameraWorld);
    if (anchor?.isObject3D) {
      anchor.getWorldPosition(shadowCenter);
    } else if (Number.isFinite(anchor?.x) && Number.isFinite(anchor?.y) && Number.isFinite(anchor?.z)) {
      shadowCenter.copy(anchor);
    } else {
      camera.getWorldDirection(viewDirection);
      const down = -viewDirection.y;
      const groundReach = THREE.MathUtils.clamp((cameraWorld.y - 3) / Math.max(down, 0.1), 7, 31);
      const reach = THREE.MathUtils.lerp(18, groundReach, THREE.MathUtils.smoothstep(down, 0, 0.2));
      shadowCenter.copy(cameraWorld).addScaledVector(viewDirection, reach);
    }

    lightOffset.subVectors(light.position, light.target.position);
    basis.lookAt(lightOffset, zero, up);
    const texel = (map.camera.right - map.camera.left) / mapSize;
    for (let i = 0; i < 3; i++) {
      axis.setFromMatrixColumn(basis, i);
      const distance = shadowCenter.dot(axis);
      const step = i === 2 ? texel * 4 : texel;
      shadowCenter.addScaledVector(axis, Math.round(distance / step) * step - distance);
    }
    if (light.target.position.distanceToSquared(shadowCenter) > 1e-8) {
      light.target.position.copy(shadowCenter);
      light.position.copy(shadowCenter).add(lightOffset);
      shadow.needsUpdate = true;
    }
  }

  function pass(material, destination, cubeFace = 0, mipLevel = 0) {
    renderer.setRenderTarget(destination, cubeFace, mipLevel);
    quad.material = material;
    renderer.render(quadScene, quadCamera);
  }

  function prepareAo(tier) {
    const source = buffers.normals;
    for (const shader of [ao, bilateral, paint]) {
      shader.uniforms.tNormal.value = source.texture;
      shader.uniforms.tDepth.value = source.depthTexture;
    }
    ao.uniforms.taps.value = tier.ao;
    pass(ao, buffers.ao);

    const uniforms = bilateral.uniforms;
    uniforms.tInput.value = buffers.ao.texture;
    uniforms.stepUv.value.set(1 / buffers.ao.width, 0);
    pass(bilateral, buffers.blur);
    uniforms.tInput.value = buffers.blur.texture;
    uniforms.stepUv.value.set(0, 1 / buffers.ao.height);
    pass(bilateral, buffers.ao);
    aoBindings.tcAoMap.value = buffers.ao.texture;
    aoBindings.tcAoDepth.value = source.depthTexture;
    aoBindings.tcAoInvResolution.value.set(1 / buffers.color.width, 1 / buffers.color.height);
  }

  function finishFrame(tier, source, destination, face, level, exposure) {
    if (tier.bloom) {
      bright.uniforms.tColor.value = source.texture;
      bright.uniforms.texel.value.set(1 / source.width, 1 / source.height);
      pass(bright, buffers.bright);
    }
    const u = finish.uniforms;
    u.tColor.value = source.texture;
    u.tDepth.value = source.depthTexture;
    u.texel.value.set(1 / source.width, 1 / source.height);
    if (buffers.bright) {
      u.bloomStep.value.set(1 / buffers.bright.width, 1 / buffers.bright.height);
    } else {
      u.bloomStep.value.set(1 / source.width, 1 / source.height);
    }
    u.bloomStrength.value = tier.bloom;
    u.tBloom.value = buffers.bright?.texture ?? null;
    u.rays.value = 0;
    const lighting = scene.userData.tcLighting;
    if (tier.bloom && lighting?.rayDirection && lighting.rays?.value > 0) {
      lightPoint.copy(lighting.rayDirection).transformDirection(camera.matrixWorldInverse);
      if (lightPoint.z < -0.1) {
        lightPoint.applyMatrix4(camera.projectionMatrix);
        const outside = Math.max(Math.abs(lightPoint.x), Math.abs(lightPoint.y));
        u.lightUv.value.set(lightPoint.x * 0.5 + 0.5, lightPoint.y * 0.5 + 0.5);
        u.rays.value = lighting.rays.value * (1 - THREE.MathUtils.smoothstep(outside, 0.85, 1.56));
      }
    }
    const dof = camera.userData.tcDof;
    const validFocus = Number.isFinite(dof?.distance) && dof.distance > 0 && Number.isFinite(dof?.strength);
    u.dof.value.set(validFocus ? dof.distance : 1, validFocus ? THREE.MathUtils.clamp(dof.strength, 0, 1) : 0);
    u.photoFilter.value = filter;
    u.tilt.value = Number(tilt || filter === 3);
    u.focusY.value = focusY;
    u.toneMappingExposure.value = exposure;
    pass(finish, destination, face, level);
  }

  function render(dt, options) {
    renderFrame(dt, options);
  }

  function renderFrame(dt, { shadowAnchor, bypassPost = false } = {}, capture = false) {
    if (disposed || gl.isContextLost()) return false;
    const tier = tiers[quality];
    scene.userData.tcQualityTier = quality;
    if (!capture) {
      scene.userData.tcSyncIsland1Camera?.(camera, dt);
      updateShadow(tier, shadowAnchor);
    }
    // All passes sample the same pose, including the lake and the shadow map.
    const auto = scene.matrixWorldAutoUpdate;
    if (auto) scene.updateMatrixWorld();
    scene.matrixWorldAutoUpdate = false;
    try {
      return renderPasses(tier, dt, bypassPost, capture);
    } finally {
      scene.matrixWorldAutoUpdate = auto;
    }
  }

  function renderPasses(tier, dt, bypassPost, capture) {
    const post = canPost && !failed && !bypassPost && !renderer.xr.isPresenting && !scene.overrideMaterial;
    if (!post && capture) return false;
    // Patch before the mirror so the same material can reuse its lit program.
    if (post && tier.ao) collectPasses();
    scene.userData.tcUpdatePlanarReflection?.(camera, quality, dt);
    const toneMapping = renderer.toneMapping;
    if (!post) {
      renderer.toneMapping = THREE.NeutralToneMapping;
      try {
        renderer.render(scene, camera);
      } finally {
        renderer.toneMapping = toneMapping;
      }
      return false;
    }

    const destination = renderer.getRenderTarget(), face = renderer.getActiveCubeFace(), level = renderer.getActiveMipmapLevel();
    const background = scene.background, overrideMaterial = scene.overrideMaterial, autoClear = renderer.autoClear;
    const clearColor = renderer.getClearColor(oldClear), clearAlpha = renderer.getClearAlpha();
    const shadowEnabled = shadow.enabled, shadowAuto = shadow.autoUpdate;
    const previousError = renderer.debug.onShaderError;
    let shaderError = '', error;
    renderer.debug.onShaderError = (context, program, vertex, fragment) => {
      shaderError = context.getShaderInfoLog(vertex) || context.getShaderInfoLog(fragment)
        || context.getProgramInfoLog(program) || 'shader compilation failed';
    };
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.autoClear = false;

    try {
      ensureBuffers(tier);
      let source = buffers.color;
      if (tier.ao) {
        hide(late);
        const lateCount = hidden.length;
        hide(skipNormals);
        scene.background = null;
        scene.overrideMaterial = normal;
        shadow.enabled = false;
        renderer.setClearColor(0x8080ff, 0);
        renderer.setRenderTarget(buffers.normals);
        renderer.clear(true, true, false);
        renderer.render(scene, camera);
        renderer.setClearColor(clearColor, clearAlpha);
        scene.background = background;
        scene.overrideMaterial = overrideMaterial;
        shadow.enabled = shadowEnabled;
        reveal(lateCount);
        prepareAo(tier);
        aoBindings.tcAoActive.value = 1;
      }

      renderer.setRenderTarget(buffers.color);
      renderer.clear(true, true, false);
      renderer.render(scene, camera);
      aoBindings.tcAoActive.value = 0;
      if (pending && tier.ao && dt > 0) prepareNextMaterial();

      if (tier.ao) {
        paint.uniforms.tColor.value = buffers.color.texture;
        paint.uniforms.texel.value.set(1 / source.width, 1 / source.height);
        paint.uniforms.brushStrength.value = tier.brush;
        source = buffers.paint;
        pass(paint, source);
        if (late.length) {
          reveal();
          hide(opaque);
          scene.background = null;
          shadow.autoUpdate = false;
          const needsUpdate = shadow.needsUpdate;
          shadow.needsUpdate = false;
          try {
            renderer.render(scene, camera);
          } finally {
            shadow.needsUpdate = needsUpdate;
          }
        }
      }

      finishFrame(tier, source, destination, face, level, renderer.toneMappingExposure);
      if (shaderError) throw new Error(shaderError);
    } catch (failure) {
      error = failure;
      failed = true;
    } finally {
      reveal();
      aoBindings.tcAoActive.value = 0;
      scene.background = background;
      scene.overrideMaterial = overrideMaterial;
      renderer.setClearColor(clearColor, clearAlpha);
      renderer.autoClear = autoClear;
      renderer.toneMapping = toneMapping;
      renderer.debug.onShaderError = previousError;
      shadow.enabled = shadowEnabled;
      shadow.autoUpdate = shadowAuto;
      renderer.setRenderTarget(destination, face, level);
    }
    if (error) {
      releaseBuffers();
      releaseMaterials();
      console.warn('Cinematic rendering fell back to the scene pass.', shaderError || error.message);
      if (!capture && !gl.isContextLost()) {
        renderer.toneMapping = THREE.NeutralToneMapping;
        try {
          renderer.render(scene, camera);
        } finally {
          renderer.toneMapping = toneMapping;
        }
      }
    }
    return !error;
  }

  function captureFrame(canvas) {
    if (!canPost || failed || disposed || gl.isContextLost() || renderer.xr.isPresenting || scene.overrideMaterial) return false;
    const { x: width, y: height } = renderer.getDrawingBufferSize(size);
    if (Math.min(width, height) < 4 || Math.max(width, height) > renderer.capabilities.maxTextureSize) return false;
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return false;

    // The finish shader writes linear color into offscreen targets. The sRGB
    // attachment encodes it on write for the 2D canvas readback.
    const output = new THREE.WebGLRenderTarget(width, height, { depthBuffer: false, colorSpace: THREE.SRGBColorSpace });
    const previous = renderer.getRenderTarget(), face = renderer.getActiveCubeFace(), level = renderer.getActiveMipmapLevel();
    try {
      renderer.setRenderTarget(output);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE || !renderFrame(0, {}, true)) return false;
      const image = ctx.createImageData(width, height);
      const pixels = new Uint8Array(image.data.buffer, image.data.byteOffset, image.data.byteLength);
      renderer.readRenderTargetPixels(output, 0, 0, width, height, pixels);
      if (gl.isContextLost()) return false;
      const stride = width * 4;
      const row = new Uint8Array(stride);
      for (let y = 0; y < Math.floor(height / 2); y++) {
        const top = y * stride, bottom = (height - 1 - y) * stride;
        row.set(pixels.subarray(top, top + stride));
        pixels.copyWithin(top, bottom, bottom + stride);
        pixels.set(row, bottom);
      }
      ctx.putImageData(image, 0, 0);
      return true;
    } catch (_) {
      return false;
    } finally {
      try {
        renderer.setRenderTarget(previous, face, level);
      } finally {
        output.dispose();
      }
    }
  }

  return {
    render,
    captureFrame,
    setQualityTier(tier) {
      if (Object.hasOwn(tiers, tier)) {
        quality = tier;
        scene.userData.tcQualityTier = quality;
      }
    },
    setPhotoFilter(name) { if (filters.includes(name)) filter = filters.indexOf(name); },
    setTiltShift(enabled, y = 0.54) {
      tilt = !!enabled;
      focusY = Number.isFinite(y) ? THREE.MathUtils.clamp(y, 0, 1) : 0.54;
    },
    resize(w, h) {
      if (Number.isFinite(w) && Number.isFinite(h) && w > 0 && h > 0) layout = { w, h };
      else layout = null;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      pending = null;
      delete scene.userData.tcPrepareSet;
      releaseBuffers();
      releaseMaterials();
      for (const material of [depthPass, normal, ao, bilateral, paint, bright, finish]) material.dispose();
      quadGeometry.dispose();
      if (originalLight) {
        const { light, position, target, size, map, normalBias } = originalLight;
        light.position.copy(position);
        light.target.position.copy(target);
        light.shadow.mapSize.copy(size);
        light.shadow.normalBias = normalBias;
        if (light.shadow.map !== map) {
          light.shadow.map?.dispose();
          light.shadow.map = null;
        }
        shadow.needsUpdate = true;
      }
      shadow.enabled = originalShadow.enabled;
      shadow.type = originalShadow.type;
    },
  };
}
