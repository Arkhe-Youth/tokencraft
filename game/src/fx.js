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
    const o = Object.assign({
      speed: 4, up: 2.2, spread: 0.35, life: 0.85, size: 0.55, gravity: -4.5, drag: 1.6, jitter: 0.35, colors: null,
    }, opts);
    // 第 2 个参数可以是单个色值，也可以是色板数组（app.js 一直传数组）
    const palette = o.colors || (Array.isArray(colorHex) ? colorHex : [colorHex]);
    const paint = o.style === 'dust' ? 1 : o.style === 'seed' ? 2 : 0;
    for (let n = 0; n < count; n++) {
      const i = cursor; cursor = (cursor + 1) % max;
      const a = Math.random() * Math.PI * 2;
      const elev = (Math.random() - 0.35) * Math.PI * 0.75;
      const sp = o.speed * (0.35 + Math.random() * 0.85);
      tmp.set(palette[n % palette.length] ?? 0xffffff);
      if (paint) tmp.convertLinearToSRGB();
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

  return { burst, update, clear, points };
}
