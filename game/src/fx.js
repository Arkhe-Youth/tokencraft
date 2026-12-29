import * as THREE from '../vendor/three/three.module.js';

// 轻量 GPU 粒子系统：所有爆闪/碎屑/星火用一组 Points + 自定义 shader
export function createFx(scene, max = 520, { worldSpace = false, blending = THREE.AdditiveBlending } = {}) {
  const pos = new Float32Array(max * 3);
  const col = new Float32Array(max * 3);
  const size = new Float32Array(max);
  const alpha = new Float32Array(max);
  const style = new Float32Array(max);
  for (let i = 0; i < max; i++) pos[i * 3 + 1] = -999;

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aColor', new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aAlpha', new THREE.BufferAttribute(alpha, 1).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aStyle', new THREE.BufferAttribute(style, 1).setUsage(THREE.DynamicDrawUsage));
  geo.setDrawRange(0, max);

  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending,
    defines: worldSpace ? { WORLD_PARTICLES: 1 } : {},
    vertexShader: `
      attribute vec3 aColor; attribute float aSize; attribute float aAlpha; attribute float aStyle;
      varying vec3 vColor; varying float vAlpha; varying float vStyle;
      void main() {
        vColor = aColor; vAlpha = aAlpha; vStyle = aStyle;
        #ifdef WORLD_PARTICLES
          vec4 mv = viewMatrix * vec4(position, 1.0);
        #else
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
        #endif
        gl_PointSize = min(80.0, aSize * (420.0 / max(-mv.z, 1.0)));
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      varying vec3 vColor; varying float vAlpha; varying float vStyle;
      void main() {
        vec2 p = (gl_PointCoord - 0.5) * 2.0;
        float d = length(p);
        if (d > 1.0) discard;
        if (vStyle > 4.5) {
          float b1 = length(p * vec2(1.05, 1.18) + vec2(-0.18, 0.14));
          float b2 = length(p * vec2(1.18, 1.06) + vec2(0.24, -0.08));
          float b3 = length(p * vec2(1.12, 1.12) + vec2(0.02, -0.22));
          float lobe = min(b1, min(b2, b3));
          float mask = 1.0 - smoothstep(0.32, 0.96, lobe);
          float rim = smoothstep(0.36, 0.88, lobe);
          vec3 sootCol = mix(vColor * 0.72, vColor + vec3(0.22, 0.08, 0.14), rim * 0.65);
          gl_FragColor = vec4(sootCol, mask * vAlpha * 0.84);
          return;
        }
        if (vStyle > 3.5) {
          float b1 = length(p * vec2(1.04, 1.16) + vec2(-0.16, 0.12));
          float b2 = length(p * vec2(1.16, 1.08) + vec2(0.22, 0.04));
          float b3 = length(p * vec2(1.08, 1.14) + vec2(0.0, -0.18));
          float lobe = min(b1, min(b2, b3));
          float mask = 1.0 - smoothstep(0.34, 0.96, lobe);
          vec3 nrm = normalize(vec3(p.x, -p.y, sqrt(max(0.05, 1.0 - min(1.0, d * d)))));
          float sun = dot(nrm, normalize(vec3(0.42, 0.78, 0.46))) * 0.5 + 0.5;
          float rim = pow(1.0 - nrm.z, 2.1);
          vec3 shadowTint = vec3(0.56, 0.65, 0.78);
          vec3 litTint = vec3(1.0, 0.98, 0.94);
          vec3 steamCol = mix(shadowTint, litTint, smoothstep(0.22, 0.88, sun)) * vColor;
          steamCol += vec3(0.22, 0.15, 0.06) * rim;
          gl_FragColor = vec4(steamCol, mask * vAlpha * 0.68);
          return;
        }
        if (vStyle > 2.5) {
          vec2 q = abs(p);
          float rays = exp(-min(q.x, q.y) * 29.0) * pow(1.0 - d, 1.7);
          float core = exp(-d * d * 21.0);
          gl_FragColor = vec4(vColor + core * 0.24, (rays * 0.65 + core * 0.5) * vAlpha);
          return;
        }
        if (vStyle > 1.5) {
          float silk = max(0.0, 1.0 - length(p * vec2(0.95, 1.35) + vec2(0.0, 0.24)));
          float stem = (1.0 - smoothstep(0.02, 0.12, abs(p.x - 0.19 * p.y))) * smoothstep(-0.2, 0.15, p.y);
          float fibers = 0.55 + 0.45 * cos(atan(-p.y - 0.16, p.x + 0.001) * 11.0);
          gl_FragColor = vec4(vColor, (silk * fibers + stem * 0.38) * vAlpha);
          return;
        }
        if (vStyle > 0.5) {
          float puff = min(length(p * vec2(0.92, 1.35) + vec2(-0.12, 0.25)),
                           length((p + vec2(0.40, -0.03)) * vec2(1.21, 1.4)));
          gl_FragColor = vec4(vColor, (1.0 - smoothstep(0.26, 0.92, puff)) * vAlpha * 0.37);
          return;
        }
        // 径向柔光：小而亮的核心 + 柔和外晕，颜色只在核心处略微提亮，外晕保持饱和
        float core = exp(-d * d * 14.0);
        float halo = pow(1.0 - d, 2.2);
        vec3 c = vColor * (0.85 + core * 0.55) + core * 0.18;
        gl_FragColor = vec4(c, (halo * 0.8 + core * 0.5) * vAlpha);
      }`,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = 5;
  points.visible = false;
  scene.add(points);
  const worldFx = createWorldEffects(scene);

  const parts = new Array(max);
  for (let i = 0; i < max; i++) parts[i] = { life: 0 };
  let cursor = 0;
  let suspendedVisible = null;
  const tmp = new THREE.Color();

  function burst(p, colorHex, count = 18, opts = {}) {
    if (max === 0) return;
    const o = Object.assign({
      speed: 4, up: 2.2, spread: 0.35, life: 0.85, size: 0.55, gravity: -4.5, drag: 1.6, jitter: 0.35, colors: null,
    }, opts);
    // 第 2 个参数可以是单个色值，也可以是色板数组（app.js 一直传数组）
    const palette = o.colors || (Array.isArray(colorHex) ? colorHex : [colorHex]);
    const paint = o.style === 'dust' ? 1
      : o.style === 'seed' ? 2
      : o.style === 'spark' ? 3
      : o.style === 'steam' ? 4
      : o.style === 'soot' ? 5
      : 0;
    const ringRotation = o.ring ? Math.random() * Math.PI * 2 : 0;
    for (let n = 0; n < count; n++) {
      const i = cursor; cursor = (cursor + 1) % max;
      const a = o.ring ? ringRotation + n * Math.PI * 2 / count : Math.random() * Math.PI * 2;
      const elev = o.ring ? (Math.random() - 0.5) * 0.16 : (Math.random() - 0.35) * Math.PI * 0.75;
      const sp = o.speed * (o.ring ? 0.86 + Math.random() * 0.28 : 0.35 + Math.random() * 0.85);
      tmp.set(palette[n % palette.length] ?? 0xffffff);
      if (paint) tmp.convertLinearToSRGB();
      const pt = parts[i];
      pt.x = p.x + (o.ring ? Math.cos(a) * o.ring : (Math.random() - 0.5) * o.jitter);
      pt.y = p.y + (Math.random() - 0.5) * o.jitter;
      pt.z = p.z + (o.ring ? Math.sin(a) * o.ring : (Math.random() - 0.5) * o.jitter);
      pt.vx = Math.cos(a) * Math.cos(elev) * sp;
      pt.vy = Math.sin(elev) * sp + o.up;
      pt.vz = Math.sin(a) * Math.cos(elev) * sp;
      pt.life = o.life * (0.6 + Math.random() * 0.7);
      pt.maxLife = pt.life;
      pt.size0 = o.size * (0.6 + Math.random() * 0.8);
      pt.size1 = pt.size0 * (paint === 1 || paint === 4 || paint === 5 ? 2.45 : paint === 2 ? 0.85 : 0.25);
      pt.gravity = o.gravity;
      pt.drag = o.drag;
      const gain = paint ? 1 : 1.2;
      col[i * 3] = Math.min(1.5, tmp.r * gain);
      col[i * 3 + 1] = Math.min(1.5, tmp.g * gain);
      col[i * 3 + 2] = Math.min(1.5, tmp.b * gain);
      style[i] = paint;
    }
    geo.attributes.aColor.needsUpdate = true;
    geo.attributes.aStyle.needsUpdate = true;
  }

  function organBurst(pos, colorHex = 0xffcf6a) {
    burst(pos, colorHex, Math.min(28, max), {
      ring: 0.32, style: 'spark', speed: 4.1, up: 0.75, life: 1.12,
      size: 0.68, gravity: -0.5, drag: 1.3, jitter: 0.22,
    });
  }

  function update(dt) {
    if (suspendedVisible !== null || !Number.isFinite(dt) || dt < 0) return;
    worldFx.update(dt);
    let alive = false;
    for (let i = 0; i < max; i++) {
      const pt = parts[i];
      if (pt.life > 0) {
        pt.life -= dt;
        if (pt.life <= 0) {
          pos[i * 3 + 1] = -999; alpha[i] = 0; size[i] = 0;
          continue;
        }
        alive = true;
        const k = Math.exp(-pt.drag * dt);
        pt.vx *= k; pt.vz *= k;
        pt.vy = pt.vy * k + pt.gravity * dt;
        pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.z += pt.vz * dt;
        const f = pt.life / pt.maxLife;
        pos[i * 3] = pt.x; pos[i * 3 + 1] = pt.y; pos[i * 3 + 2] = pt.z;
        size[i] = pt.size1 + (pt.size0 - pt.size1) * f;
        alpha[i] = style[i] ? Math.min(1, f * 4, (1 - f) * 7) : Math.min(1, f * 2.2);
      } else {
        alpha[i] = 0; size[i] = 0;
      }
    }
    if (!alive && !points.visible) return;
    points.visible = alive;
    geo.attributes.position.needsUpdate = true;
    geo.attributes.aSize.needsUpdate = true;
    geo.attributes.aAlpha.needsUpdate = true;
  }

  function clear() {
    worldFx.clear();
    for (let i = 0; i < max; i++) {
      parts[i].life = 0;
      pos[i * 3 + 1] = -999; alpha[i] = 0; size[i] = 0;
    }
    cursor = 0;
    points.visible = false;
    if (suspendedVisible !== null) suspendedVisible = false;
    geo.attributes.position.needsUpdate = true;
    geo.attributes.aAlpha.needsUpdate = true;
    geo.attributes.aSize.needsUpdate = true;
  }

  function setSuspended(value) {
    if (Boolean(value) === (suspendedVisible !== null)) return;
    worldFx.root.visible = !value;
    if (value) {
      suspendedVisible = points.visible;
      points.visible = false;
    } else {
      points.visible = suspendedVisible;
      suspendedVisible = null;
    }
  }

  const { shockwave, lightningArc, petalBurst, triggerShake } = worldFx;
  function sampleShake(dt, out) {
    return suspendedVisible === null ? worldFx.sampleShake(dt, out) : out.set(0, 0, 0);
  }
  return { burst, organBurst, update, clear, points, shockwave, lightningArc, petalBurst, triggerShake, sampleShake, setSuspended };
}

// Absolute age lets a seek reconstruct the same steam and embers as playback.
export function createCinemaParticles(parent) {
  const capacity = 192;
  const geometry = new THREE.BufferGeometry();
  const position = new THREE.BufferAttribute(new Float32Array(capacity * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const color = position.clone();
  const details = position.clone();
  geometry.setAttribute('position', position);
  geometry.setAttribute('aColor', color);
  geometry.setAttribute('aDetails', details);
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uHeight: { value: 720 } },
    vertexShader: `
      attribute vec3 aColor;
      attribute vec3 aDetails;
      uniform float uHeight;
      varying vec3 vPaint;
      varying vec2 vDetails;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(aDetails.x * uHeight * projectionMatrix[1][1] / max(2.0 * -mv.z, 0.1), 1.0, 160.0);
        vPaint = aColor;
        vDetails = aDetails.yz;
      }`,
    fragmentShader: `
      varying vec3 vPaint;
      varying vec2 vDetails;
      void main() {
        vec2 p = (gl_PointCoord - 0.5) * 2.0;
        float r = length(p);
        if (r > 1.0) discard;
        float spark = pow(max(0.0, 1.0 - r), 2.0) + 0.28 * exp(-20.0 * r * r);
        float b1 = length(p * vec2(1.06, 1.15) + vec2(-0.14, 0.12));
        float b2 = length(p * vec2(1.15, 1.06) + vec2(0.18, -0.06));
        float lobe = min(r * 0.95, min(b1, b2));
        float cloud = 1.0 - smoothstep(0.16, 0.98, lobe);
        vec3 nrm = normalize(vec3(p.x, -p.y, sqrt(max(0.04, 1.0 - r * r))));
        float sun = dot(nrm, normalize(vec3(0.42, 0.78, 0.45))) * 0.5 + 0.5;
        vec3 cloudCol = mix(vPaint * vec3(0.66, 0.73, 0.86), vPaint * vec3(1.04, 1.01, 0.96), smoothstep(0.2, 0.88, sun));
        cloudCol += vec3(0.16, 0.11, 0.04) * pow(1.0 - nrm.z, 2.2);
        vec3 finalPaint = mix(vPaint, cloudCol, vDetails.y);
        gl_FragColor = vec4(finalPaint, vDetails.x * mix(spark, cloud, vDetails.y));
        #include <colorspace_fragment>
      }`,
    toneMapped: false,
  });
  const particles = new THREE.Points(geometry, material);
  particles.frustumCulled = false;
  particles.renderOrder = 6;
  particles.visible = false;
  const viewport = new THREE.Vector4();
  particles.onBeforeRender = renderer => {
    material.uniforms.uHeight.value = renderer.getCurrentViewport(viewport).w;
  };
  parent.add(particles);
  const tint = new THREE.Color();
  let used = 0;

  function emit(origin, age, { color: hex, count, duration, distance, size, smoke = false, direction }) {
    tint.setHex(hex);
    for (let i = 0; i < count && used < capacity; i++) {
      const progress = (age - 0.36 * duration * i / count) / duration;
      if (progress < 0 || progress >= 1) continue;
      const angle = i * 2.39996;
      const travel = distance * progress * (0.50 + (i % 7) * 0.082);
      position.setXYZ(used,
        origin.x + travel * (direction.x + 0.37 * Math.cos(angle)),
        origin.y + travel * (direction.y + 0.52 * Math.sin(angle)) + (smoke ? travel * progress * 0.7 : -travel * progress * 0.3),
        origin.z + travel * (direction.z + 0.28 * Math.sin(angle * 2)));
      color.setXYZ(used, tint.r, tint.g, tint.b);
      details.setXYZ(used, size * (smoke ? 0.65 + 1.55 * progress : 1 - 0.74 * progress),
        Math.min(1, progress * 14) * (1 - progress) ** (smoke ? 1.3 : 0.85) * (smoke ? 0.61 : 1), +smoke);
      used++;
    }
  }

  return {
    reset() { used = 0; },
    emit,
    commit() {
      geometry.setDrawRange(0, used);
      particles.visible = used > 0;
      if (!used) return;
      position.needsUpdate = color.needsUpdate = details.needsUpdate = true;
    },
  };
}

function createWorldEffects(scene) {
  const defaultOptions = {};
  const defaultPalette = [0xffe4b5, 0xff9eb5, 0x9ef0df];
  const root = new THREE.Group();
  // Follow the owner's visibility, with an identity world matrix even under a moving ship.
  root.matrixWorldAutoUpdate = false;
  scene.add(root);

  const glow = {
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending, forceSinglePass: true,
  };
  const uvVertex = `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`;
  const ringGeometry = new THREE.RingGeometry(0.52, 1, 48).rotateX(-Math.PI / 2);
  const columnGeometry = new THREE.CylinderGeometry(0.73, 1, 1, 32, 1, true);
  const waves = Array.from({ length: 8 }, () => {
    const uniforms = { tint: { value: new THREE.Color() }, fade: { value: 0 } };
    const ring = new THREE.Mesh(ringGeometry, new THREE.ShaderMaterial({
      ...glow, uniforms, vertexShader: uvVertex,
      fragmentShader: `
        uniform vec3 tint; uniform float fade; varying vec2 vUv;
        void main() {
          float r = length(vUv - 0.5) * 2.0;
          float rim = exp(-pow(abs(r - 0.90) * 34.0, 2.0));
          float haze = exp(-pow(abs(r - 0.85) * 10.0, 2.0)) * 0.45;
          float echo = exp(-pow(abs(r - 0.66) * 28.0, 2.0)) * 0.32;
          float edge = smoothstep(0.52, 0.59, r) * (1.0 - smoothstep(0.95, 1.0, r));
          gl_FragColor = vec4(mix(tint, vec3(1.0), rim * 0.6), (rim + haze + echo) * edge * fade);
        }`,
    }));
    const column = new THREE.Mesh(columnGeometry, new THREE.ShaderMaterial({
      ...glow, uniforms,
      vertexShader: `
        varying vec3 vNormal; varying vec3 vEye; varying float vHeight;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vHeight = uv.y;
          vNormal = normalMatrix * normal;
          vEye = -mv.xyz;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform vec3 tint; uniform float fade;
        varying vec3 vNormal; varying vec3 vEye; varying float vHeight;
        void main() {
          float facing = abs(dot(normalize(vNormal), normalize(vEye)));
          float glow = smoothstep(0.0, 0.19, vHeight) * pow(1.0 - vHeight, 2.0);
          gl_FragColor = vec4(tint, facing * glow * fade * 0.24);
        }`,
    }));
    const mesh = new THREE.Group();
    mesh.visible = false;
    ring.frustumCulled = column.frustumCulled = false;
    mesh.add(ring, column);
    root.add(mesh);
    return { mesh, ring, column, uniforms, age: 0, duration: 0 };
  });

  const trunkSegments = 10;
  const branchSegments = 3;
  const segmentCount = trunkSegments + 2 * branchSegments;
  const across = new Float32Array(segmentCount * 8);
  const arcIndices = new Uint16Array(segmentCount * 12);
  for (let i = 0; i < segmentCount * 2; i++) {
    const v = i * 4;
    across.set([-1, 1, -1, 1], v);
    arcIndices.set([v, v + 1, v + 2, v + 2, v + 1, v + 3], i * 6);
  }
  const arcIndex = new THREE.BufferAttribute(arcIndices, 1);
  const arcAcross = new THREE.BufferAttribute(across, 1);
  const arcs = Array.from({ length: 8 }, () => {
    const buffer = new THREE.BufferAttribute(new Float32Array(segmentCount * 24), 3).setUsage(THREE.DynamicDrawUsage);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', buffer);
    geometry.setAttribute('aAcross', arcAcross);
    geometry.setIndex(arcIndex);
    const uniforms = { tint: { value: new THREE.Color() }, fade: { value: 0 }, beam: { value: 0 } };
    const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
      ...glow, uniforms,
      vertexShader: `
        attribute float aAcross; varying float vAcross;
        void main() {
          vAcross = aAcross;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform vec3 tint; uniform float fade; uniform float beam; varying float vAcross;
        void main() {
          float x = abs(vAcross);
          float core = 1.0 - smoothstep(0.02, mix(0.25, 0.38, beam), x);
          float falloff = pow(max(1.0 - x, 0.0), 2.4);
          gl_FragColor = vec4(mix(tint, vec3(1.0, 0.98, 0.89), core * 0.83),
                              min(1.0, core * 0.75 + falloff * 0.4) * fade);
        }`,
    }));
    mesh.visible = false;
    mesh.frustumCulled = false;
    mesh.renderOrder = 6;
    root.add(mesh);
    return {
      mesh, buffer, uniforms, age: 0, duration: 0, distance: 0, seed: 0, beam: false,
      from: new THREE.Vector3(), to: new THREE.Vector3(), direction: new THREE.Vector3(),
      acrossX: new THREE.Vector3(), acrossY: new THREE.Vector3(),
    };
  });
  const spine = Array.from({ length: trunkSegments + 1 }, () => new THREE.Vector3());
  const branchPoints = Array.from({ length: branchSegments + 1 }, () => new THREE.Vector3());
  let waveCursor = 0;
  let arcCursor = 0;

  // ponytail: fixed-size pools scan for a free slot, then reuse the next slot when full.
  function slotAt(pool, cursor) {
    for (let i = 0; i < pool.length; i++) {
      const index = (cursor + i) % pool.length;
      if (!pool[index].mesh.visible) return index;
    }
    return cursor;
  }

  function drawWave(wave, progress) {
    const fade = 1 - progress;
    const radius = 0.65 + 7.4 * (1 - fade * fade);
    const height = 0.8 + progress * 2.1;
    wave.ring.scale.set(radius, 1, radius);
    wave.column.scale.set(radius * 0.82, height, radius * 0.82);
    wave.column.position.y = height * 0.5;
    wave.uniforms.fade.value = fade * fade;
  }

  function shockwave(pos, colorHex = 0xffcf6a, opts = defaultOptions) {
    const duration = opts.duration ?? 0.68;
    if (!Number.isFinite(duration) || duration <= 0) return;
    const index = slotAt(waves, waveCursor);
    const wave = waves[index];
    waveCursor = (index + 1) % waves.length;
    wave.mesh.position.set(pos.x, pos.y, pos.z);
    wave.uniforms.tint.value.set(colorHex).convertLinearToSRGB();
    wave.duration = duration;
    wave.age = 0;
    drawWave(wave, 0);
    wave.mesh.visible = true;
  }

  function writeRibbon(buffer, index, from, to, axis, startWidth, endWidth) {
    buffer.setXYZ(index, from.x - axis.x * startWidth, from.y - axis.y * startWidth, from.z - axis.z * startWidth);
    buffer.setXYZ(index + 1, from.x + axis.x * startWidth, from.y + axis.y * startWidth, from.z + axis.z * startWidth);
    buffer.setXYZ(index + 2, to.x - axis.x * endWidth, to.y - axis.y * endWidth, to.z - axis.z * endWidth);
    buffer.setXYZ(index + 3, to.x + axis.x * endWidth, to.y + axis.y * endWidth, to.z + axis.z * endWidth);
  }

  function writeArcSegment(arc, i, from, to, startWidth, endWidth) {
    writeRibbon(arc.buffer, i * 8, from, to, arc.acrossX, startWidth, endWidth);
    writeRibbon(arc.buffer, i * 8 + 4, from, to, arc.acrossY, startWidth, endWidth);
  }

  function drawArc(arc, progress) {
    const { age, seed, distance, from, to, acrossX, acrossY } = arc;
    const attack = THREE.MathUtils.smoothstep(age, 0, Math.min(0.05, arc.duration * 0.20));
    const release = 1 - THREE.MathUtils.smoothstep(progress, arc.beam ? 0.20 : 0.12, 1);
    arc.uniforms.fade.value = attack * release;
    if (arc.beam) {
      if (age === 0) {
        const width = Math.min(1.45, 0.24 + distance * 0.031);
        writeArcSegment(arc, 0, from, to, width * 0.72, width);
        arc.buffer.needsUpdate = true;
      }
      return;
    }

    const fork = Math.min(distance * 0.12, 3.2);
    const width = Math.min(0.55, 0.12 + distance * 0.012, distance * 0.45);
    spine[0].copy(from);
    spine[trunkSegments].copy(to);
    for (let i = 1; i < trunkSegments; i++) {
      const t = i / trunkSegments;
      const bend = fork * Math.sin(Math.PI * t);
      spine[i].lerpVectors(from, to, t)
        .addScaledVector(acrossX, bend * Math.sin(seed + i * 4.7 + age * 32))
        .addScaledVector(acrossY, bend * 0.72 * Math.cos(seed + i * 5.3 - age * 38));
    }
    for (let i = 0; i < trunkSegments; i++) writeArcSegment(arc, i, spine[i], spine[i + 1], width, width);
    for (let branch = 0; branch < 2; branch++) {
      const start = spine[3 + branch * 3];
      branchPoints[0].copy(start);
      const side = branch === 0 ? 1 : -1;
      for (let i = 1; i <= branchSegments; i++) {
        const t = i / branchSegments;
        const next = branchPoints[i];
        next.copy(start).addScaledVector(arc.direction, t * distance * 0.24)
          .addScaledVector(acrossX, side * t * fork * (1.30 + 0.36 * Math.sin(seed + i * 4.2 + age * 37)))
          .addScaledVector(acrossY, t * fork * 0.65 * Math.cos(seed + i * 3.1 + age * 33));
        const startWidth = width * 0.52 * (1 - (i - 1) / branchSegments);
        const endWidth = width * 0.52 * (1 - t);
        writeArcSegment(arc, trunkSegments + branch * branchSegments + i - 1, branchPoints[i - 1], next, startWidth, endWidth);
      }
    }
    arc.buffer.needsUpdate = true;
  }

  function lightningArc(fromVec3, toVec3, colorHex = 0x8be9fd, opts = defaultOptions) {
    const duration = opts.duration ?? 0.35;
    const distance = Math.hypot(toVec3.x - fromVec3.x, toVec3.y - fromVec3.y, toVec3.z - fromVec3.z);
    if (!Number.isFinite(duration) || duration <= 0 || !Number.isFinite(distance) || distance === 0) return;
    const index = slotAt(arcs, arcCursor);
    const arc = arcs[index];
    arcCursor = (index + 1) % arcs.length;
    arc.from.set(fromVec3.x, fromVec3.y, fromVec3.z);
    arc.to.set(toVec3.x, toVec3.y, toVec3.z);
    arc.direction.subVectors(arc.to, arc.from).divideScalar(distance);
    if (Math.abs(arc.direction.y) < 0.88) arc.acrossX.set(0, 1, 0);
    else arc.acrossX.set(0, 0, 1);
    arc.acrossX.cross(arc.direction).normalize();
    arc.acrossY.crossVectors(arc.direction, arc.acrossX);
    arc.distance = distance;
    arc.seed = Math.random() * Math.PI * 2;
    arc.duration = duration;
    arc.age = 0;
    arc.beam = opts.beam === true;
    arc.uniforms.beam.value = arc.beam ? 1 : 0;
    arc.uniforms.tint.value.set(colorHex).convertLinearToSRGB();
    arc.mesh.geometry.setDrawRange(0, arc.beam ? 12 : segmentCount * 12);
    drawArc(arc, 0);
    arc.mesh.visible = true;
  }

  const petalCapacity = 128;
  const petalParts = Array.from({ length: petalCapacity }, () => ({
    life: 0, total: 0, size: 0, phase: 0, spin: 0,
    pos: new THREE.Vector3(), velocity: new THREE.Vector3(),
  }));
  const petalPose = new THREE.Object3D();
  const petalColor = new THREE.Color();
  const petalFade = new THREE.InstancedBufferAttribute(new Float32Array(petalCapacity), 1).setUsage(THREE.DynamicDrawUsage);
  const paper = new THREE.PlaneGeometry(1, 0.72, 2, 2);
  paper.setAttribute('aFade', petalFade);
  const petals = new THREE.InstancedMesh(paper, new THREE.ShaderMaterial({
    ...glow, blending: THREE.NormalBlending,
    vertexShader: `
      attribute float aFade; varying float vFade; varying vec2 vUv; varying vec3 vTint;
      void main() {
        vFade = aFade; vUv = uv; vTint = instanceColor;
        vec3 curled = position;
        curled.z += 0.53 * position.x * position.x + 0.38 * position.x * position.y;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(curled, 1.0);
      }`,
    fragmentShader: `
      varying float vFade; varying vec2 vUv; varying vec3 vTint;
      void main() {
        if (vFade <= 0.0) discard;
        vec2 q = vUv * 2.0 - 1.0;
        q.x += q.y * 0.16;
        float edge = max(abs(q.y), abs(q.x) + 0.22 * abs(q.y) + 0.10 * q.y);
        float outline = 1.0 - smoothstep(0.86, 0.99, edge);
        float ruling = 1.0 - smoothstep(0.028, 0.085, min(abs(q.y - 0.18), abs(q.y + 0.20)));
        ruling *= 1.0 - smoothstep(0.30, 0.63, abs(q.x + 0.11));
        float fold = smoothstep(0.15, 0.84, q.x + q.y * 0.43);
        vec3 color = mix(vTint, vec3(1.0, 0.97, 0.84), 0.16 + fold * 0.31);
        gl_FragColor = vec4(color * (1.0 - ruling * 0.46), outline * vFade * 0.96);
      }`,
  }), petalCapacity);
  petals.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  petals.setColorAt(0, petalColor);
  petals.instanceColor.setUsage(THREE.DynamicDrawUsage);
  petals.count = 0;
  petals.visible = false;
  petals.frustumCulled = false;
  petals.renderOrder = 5;
  root.add(petals);
  let petalCursor = 0;

  function drawPetal(part, i) {
    const age = part.total - part.life;
    const phase = part.phase;
    petalPose.position.copy(part.pos);
    petalPose.rotation.set(phase + age * part.spin, phase * 0.73 + age * 2.1, phase + age * 1.3);
    petalPose.scale.setScalar(part.size);
    petalPose.updateMatrix();
    petals.setMatrixAt(i, petalPose.matrix);
    petalFade.array[i] = Math.min(1, 0.4 + age * 6, part.life * 2.25);
  }

  function petalBurst(pos, palette = defaultPalette, count = 28) {
    if (!Number.isFinite(count) || count <= 0) return;
    const colors = palette.length ? palette : defaultPalette;
    const limit = Math.min(petalCapacity, Math.floor(count));
    for (let n = 0; n < limit; n++) {
      const i = petalCursor;
      petalCursor = (petalCursor + 1) % petalCapacity;
      const part = petalParts[i];
      const a = Math.random() * Math.PI * 2;
      const speed = 1.5 + Math.random() * 4.0;
      part.pos.set(pos.x + Math.cos(a) * 0.24, pos.y + Math.random() * 0.24, pos.z + Math.sin(a) * 0.24);
      part.velocity.set(Math.cos(a) * speed, 1.8 + Math.random() * 4.2, Math.sin(a) * speed);
      part.life = part.total = 1.65 + Math.random() * 0.95;
      part.size = 0.32 + Math.random() * 0.41;
      part.phase = a;
      part.spin = (i % 2 ? 1 : -1) * (2.5 + Math.random() * 4.2);
      petals.setColorAt(i, petalColor.set(colors[n % colors.length]).convertLinearToSRGB());
      drawPetal(part, i);
      petals.count = Math.max(petals.count, i + 1);
    }
    if (limit === 0) return;
    petals.visible = true;
    petals.instanceColor.needsUpdate = true;
    petals.instanceMatrix.needsUpdate = true;
    petalFade.needsUpdate = true;
  }

  function updatePetals(dt) {
    if (!petals.visible) return;
    const drag = Math.exp(-1.35 * dt);
    let activeCount = 0;
    for (let i = 0; i < petals.count; i++) {
      const part = petalParts[i];
      if (part.life <= 0) continue;
      part.life -= dt;
      if (part.life <= 0) {
        petalFade.array[i] = 0;
        continue;
      }
      const age = part.total - part.life;
      const wind = part.phase + age * 4.1;
      part.velocity.x = part.velocity.x * drag + Math.cos(wind) * 1.8 * dt;
      part.velocity.y = part.velocity.y * drag - 4.2 * dt;
      part.velocity.z = part.velocity.z * drag + Math.sin(wind) * 1.8 * dt;
      part.pos.addScaledVector(part.velocity, dt);
      drawPetal(part, i);
      activeCount = i + 1;
    }
    petals.count = activeCount;
    petals.visible = activeCount > 0;
    petals.instanceMatrix.needsUpdate = true;
    petalFade.needsUpdate = true;
  }

  let shakeLife = 0;
  let shakeDuration = 0;
  let shakeStrength = 0;
  let shakePhase = 0;

  function triggerShake(intensity = 0.32, duration = 0.38) {
    if (!Number.isFinite(intensity) || !Number.isFinite(duration) || intensity <= 0 || duration <= 0) return;
    const current = shakeLife > 0 ? shakeStrength * (shakeLife / shakeDuration) ** 2 : 0;
    shakeStrength = Math.max(intensity, current);
    shakeLife = shakeDuration = Math.max(duration, shakeLife);
  }

  function sampleShake(dt, outVec3) {
    if (Number.isFinite(dt) && dt > 0) {
      shakeLife -= dt;
      shakePhase += dt;
    }
    if (shakeLife <= 1e-8) {
      shakeLife = shakePhase = 0;
      return outVec3.set(0, 0, 0);
    }
    const strength = shakeStrength * (shakeLife / shakeDuration) ** 2;
    return outVec3.set(
      Math.sin(shakePhase * 59 + 0.45) * strength * 0.78,
      Math.sin(shakePhase * 71 + 1.10) * strength * 0.52,
      Math.sin(shakePhase * 47 + 2.55) * strength * 0.33,
    );
  }

  function update(dt) {
    if (!Number.isFinite(dt) || dt <= 0) return;
    for (let i = 0; i < waves.length; i++) {
      const wave = waves[i];
      if (!wave.mesh.visible) continue;
      wave.age += dt;
      if (wave.age >= wave.duration) wave.mesh.visible = false;
      else drawWave(wave, wave.age / wave.duration);
    }
    for (let i = 0; i < arcs.length; i++) {
      const arc = arcs[i];
      if (!arc.mesh.visible) continue;
      arc.age += dt;
      if (arc.age >= arc.duration) {
        arc.uniforms.fade.value = 0;
        arc.mesh.visible = false;
      } else drawArc(arc, arc.age / arc.duration);
    }
    updatePetals(dt);
  }

  function clear() {
    for (let i = 0; i < waves.length; i++) waves[i].mesh.visible = false;
    for (let i = 0; i < arcs.length; i++) arcs[i].mesh.visible = false;
    for (let i = 0; i < petalParts.length; i++) petalParts[i].life = 0;
    petalFade.array.fill(0);
    petalFade.needsUpdate = true;
    petals.count = 0;
    petals.visible = false;
    waveCursor = arcCursor = petalCursor = 0;
    shakeLife = shakeDuration = shakeStrength = shakePhase = 0;
  }

  return { root, shockwave, lightningArc, petalBurst, triggerShake, sampleShake, update, clear };
}

// A single instanced silhouette per flock. The wing tips flex in the shader.
export function createPastoralFlight(scene, flowerPatches) {
  const clock = { value: 0 };
  const pose = new THREE.Object3D();
  const color = new THREE.Color();

  function flock(outline, count, bird) {
    const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
    const geometry = new THREE.ShapeGeometry(shape);
    geometry.rotateX(-Math.PI / 2);
    const material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
    material.onBeforeCompile = shader => {
      shader.uniforms.uFlightTime = clock;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uFlightTime; varying vec3 vFeather;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vFeather = position;
          float wing = max(0.0, abs(position.x) - 0.04);
          float phase = uFlightTime * ${bird ? '4.7' : '15.0'} + float(gl_InstanceID) * 1.37;
          float flap = sin(phase) * ${bird ? '0.62' : '1.08'};
          transformed.y += wing * sin(flap);
          transformed.x *= 1.0 - wing * (1.0 - cos(flap));
        `);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vFeather;')
        .replace('#include <color_fragment>', `#include <color_fragment>
          float wing = abs(vFeather.x);
          float edge = smoothstep(0.63, 0.97, wing);
          float body = 1.0 - smoothstep(0.065, 0.12, wing);
          diffuseColor.rgb *= 1.0 - edge * 0.23 - body * 0.55;
          ${bird ? '' : `
            vec2 spot = vec2(wing - 0.48, vFeather.z + 0.19);
            diffuseColor.rgb += (1.0 - smoothstep(0.075, 0.15, length(spot))) * vec3(0.34, 0.24, 0.11);
          `}
        `);
    };
    material.customProgramCacheKey = () => bird ? 'circling-birds' : 'meadow-butterflies';
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    for (let i = 0; i < count; i++) mesh.setColorAt(i, color.set(bird || i % 2 ? 0xfff4da : 0xffcd55));
    scene.add(mesh);
    return mesh;
  }

  const birds = flock([
    [0, 0.52], [0.14, 0.23], [0.45, 0.18], [0.72, -0.01], [1, -0.36],
    [0.74, -0.27], [0.53, -0.17], [0.19, -0.22], [0.22, -0.54], [0, -0.43],
    [-0.22, -0.54], [-0.19, -0.22], [-0.53, -0.17], [-0.74, -0.27], [-1, -0.36],
    [-0.72, -0.01], [-0.45, 0.18], [-0.14, 0.23],
  ], 11, true);
  birds.name = 'white-bird-flock';

  const butterflies = flock([
    [0, 0.34], [0.12, 0.24], [0.48, 0.66], [0.77, 0.62], [0.91, 0.37],
    [0.82, 0.08], [0.61, -0.08], [0.69, -0.27], [0.50, -0.51], [0.27, -0.46], [0, -0.27],
    [-0.27, -0.46], [-0.50, -0.51], [-0.69, -0.27], [-0.61, -0.08], [-0.82, 0.08],
    [-0.91, 0.37], [-0.77, 0.62], [-0.48, 0.66], [-0.12, 0.24],
  ], flowerPatches.length * 4, false);
  butterflies.name = 'flower-butterflies';

  return (time, inAir) => {
    clock.value = time;
    for (let i = 0; i < birds.count; i++) {
      const a = time * 0.36 - i * 0.102;
      const r = 16 + (i % 4) * 1.75;
      pose.position.set(-7 + Math.cos(a) * r, 15.2 + i % 3 + 2.4 * Math.sin(a * 2 + i * 0.29), -41 + Math.sin(a) * r * 0.66);
      pose.rotation.set(0.16 * Math.cos(a * 2), -a, 0.17);
      pose.scale.setScalar(0.76 + (i % 4) * 0.10);
      pose.updateMatrix();
      birds.setMatrixAt(i, pose.matrix);
    }
    birds.instanceMatrix.needsUpdate = true;

    butterflies.visible = !inAir;
    if (inAir) return;
    for (let i = 0; i < butterflies.count; i++) {
      const [x, y, z] = flowerPatches[Math.floor(i / 4)];
      const a = time * (0.98 + i % 4 * 0.16) + i * 2.31;
      const r = 0.65 + i % 4 * 0.52;
      pose.position.set(x + Math.cos(a) * r, y + 0.72 + 0.37 * Math.sin(a * 2.1 + i), z + Math.sin(a) * r);
      pose.rotation.set(0.49 + 0.16 * Math.sin(a), -a, 0.35 * Math.sin(a * 3));
      pose.scale.setScalar(0.22 + i % 3 * 0.047);
      pose.updateMatrix();
      butterflies.setMatrixAt(i, pose.matrix);
    }
    butterflies.instanceMatrix.needsUpdate = true;
  };
}
