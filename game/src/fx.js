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

  const parts = new Array(max);
  for (let i = 0; i < max; i++) parts[i] = { life: 0 };
  let cursor = 0;
  const tmp = new THREE.Color();

  function burst(p, colorHex, count = 18, opts = {}) {
    if (max === 0) return;
    const o = Object.assign({
      speed: 4, up: 2.2, spread: 0.35, life: 0.85, size: 0.55, gravity: -4.5, drag: 1.6, jitter: 0.35, colors: null,
    }, opts);
    // 第 2 个参数可以是单个色值，也可以是色板数组（app.js 一直传数组）
    const palette = o.colors || (Array.isArray(colorHex) ? colorHex : [colorHex]);
    const paint = o.style === 'dust' ? 1 : o.style === 'seed' ? 2 : o.style === 'spark' ? 3 : 0;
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
      pt.size1 = pt.size0 * (paint === 1 ? 2.5 : paint === 2 ? 0.85 : 0.25);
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
    for (let i = 0; i < max; i++) {
      parts[i].life = 0;
      pos[i * 3 + 1] = -999; alpha[i] = 0; size[i] = 0;
    }
    cursor = 0;
    points.visible = false;
    geo.attributes.position.needsUpdate = true;
    geo.attributes.aAlpha.needsUpdate = true;
    geo.attributes.aSize.needsUpdate = true;
  }

  return { burst, organBurst, update, clear, points };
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
