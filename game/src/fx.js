import * as THREE from '../vendor/three/three.module.js';

// 轻量 GPU 粒子系统：所有爆闪/碎屑/星火用一组 Points + 自定义 shader
export function createFx(scene, max = 520) {
  const pos = new Float32Array(max * 3);
  const col = new Float32Array(max * 3);
  const size = new Float32Array(max);
  const alpha = new Float32Array(max);
  for (let i = 0; i < max; i++) pos[i * 3 + 1] = -999;

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  geo.setAttribute('aAlpha', new THREE.BufferAttribute(alpha, 1));
  geo.setDrawRange(0, max);

  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `
      attribute vec3 aColor; attribute float aSize; attribute float aAlpha;
      varying vec3 vColor; varying float vAlpha;
      void main() {
        vColor = aColor; vAlpha = aAlpha;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aSize * (420.0 / max(-mv.z, 1.0));
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      varying vec3 vColor; varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - vec2(0.5)) * 2.0;
        if (d > 1.0) discard;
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
  scene.add(points);

  const parts = new Array(max);
  for (let i = 0; i < max; i++) parts[i] = { life: 0 };
  let cursor = 0;
  const tmp = new THREE.Color();

  function colorOf(hex) {
    tmp.set(hex);
    // 饱和度保持：只做亮度增益，不向白色偏移
    return [Math.min(1.5, tmp.r * 1.2), Math.min(1.5, tmp.g * 1.2), Math.min(1.5, tmp.b * 1.2)];
  }

  function burst(p, colorHex, count = 18, opts = {}) {
    const o = Object.assign({
      speed: 4, up: 2.2, spread: 0.35, life: 0.85, size: 0.55, gravity: -4.5, drag: 1.6, jitter: 0.35, colors: null,
    }, opts);
    // 第 2 个参数可以是单个色值，也可以是色板数组（app.js 一直传数组）
    const palette = o.colors || (Array.isArray(colorHex) ? colorHex : [colorHex]);
    for (let n = 0; n < count; n++) {
      const i = cursor; cursor = (cursor + 1) % max;
      const a = Math.random() * Math.PI * 2;
      const elev = (Math.random() - 0.35) * Math.PI * 0.75;
      const sp = o.speed * (0.35 + Math.random() * 0.85);
      const c = colorOf(palette[n % palette.length] ?? 0xffffff);
      const pt = parts[i];
      pt.x = p.x + (Math.random() - 0.5) * o.jitter;
      pt.y = p.y + (Math.random() - 0.5) * o.jitter;
      pt.z = p.z + (Math.random() - 0.5) * o.jitter;
      pt.vx = Math.cos(a) * Math.cos(elev) * sp;
      pt.vy = Math.sin(elev) * sp + o.up;
      pt.vz = Math.sin(a) * Math.cos(elev) * sp;
      pt.life = o.life * (0.6 + Math.random() * 0.7);
      pt.maxLife = pt.life;
      pt.size0 = o.size * (0.6 + Math.random() * 0.8);
      pt.size1 = pt.size0 * 0.25;
      pt.gravity = o.gravity;
      pt.drag = o.drag;
      pt.r = c[0]; pt.g = c[1]; pt.b = c[2];
    }
  }

  function update(dt) {
    for (let i = 0; i < max; i++) {
      const pt = parts[i];
      if (pt.life > 0) {
        pt.life -= dt;
        if (pt.life <= 0) {
          pos[i * 3 + 1] = -999; alpha[i] = 0; size[i] = 0;
          continue;
        }
        const k = Math.exp(-pt.drag * dt);
        pt.vx *= k; pt.vz *= k;
        pt.vy = pt.vy * k + pt.gravity * dt;
        pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.z += pt.vz * dt;
        const f = pt.life / pt.maxLife;
        pos[i * 3] = pt.x; pos[i * 3 + 1] = pt.y; pos[i * 3 + 2] = pt.z;
        col[i * 3] = pt.r; col[i * 3 + 1] = pt.g; col[i * 3 + 2] = pt.b;
        size[i] = pt.size1 + (pt.size0 - pt.size1) * f;
        alpha[i] = Math.min(1, f * 2.2);
      } else {
        alpha[i] = 0; size[i] = 0;
      }
    }
    geo.attributes.position.needsUpdate = true;
    geo.attributes.aColor.needsUpdate = true;
    geo.attributes.aSize.needsUpdate = true;
    geo.attributes.aAlpha.needsUpdate = true;
  }

  function clear() {
    for (let i = 0; i < max; i++) {
      parts[i].life = 0;
      pos[i * 3 + 1] = -999; alpha[i] = 0; size[i] = 0;
    }
    geo.attributes.position.needsUpdate = true;
    geo.attributes.aAlpha.needsUpdate = true;
    geo.attributes.aSize.needsUpdate = true;
  }

  return { burst, update, clear, points };
}
