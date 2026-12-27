export const fullscreen = `
  varying vec2 vUv;
  void main() {
    vUv = position.xy * 0.5 + 0.5;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }`;

const geometry = `
  varying vec2 vUv;
  uniform sampler2D tDepth, tNormal;
  uniform mat4 inverseProjection;
  float depthAt(vec2 uv) { return texture2D(tDepth, uv).r; }
  vec3 positionAt(vec2 uv, float d) {
    vec4 p = inverseProjection * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0);
    return p.xyz / p.w;
  }
  float viewDepth(float d) {
    float z = d * 2.0 - 1.0;
    vec4 p = inverseProjection[2] * z + inverseProjection[3];
    return -p.z / p.w;
  }
  vec3 normalAt(vec2 uv) { return normalize(texture2D(tNormal, uv).xyz * 2.0 - 1.0); }
  float grain(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
`;

export const ambientOcclusion = `
  ${geometry}
  uniform mat4 projection;
  uniform int taps;
  void main() {
    float d = depthAt(vUv);
    if (d >= 1.0) { gl_FragColor = vec4(1.0); return; }
    vec3 p = positionAt(vUv, d);
    if (-p.z >= 84.0) { gl_FragColor = vec4(1.0); return; }
    vec3 n = normalAt(vUv);
    vec3 tangent = normalize(cross(n, abs(n.z) < 0.85 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0)));
    vec3 bitangent = cross(n, tangent);
    float rotation = grain(floor(gl_FragCoord.xy)) * 6.2831853;
    vec2 spin = vec2(cos(rotation), sin(rotation));
    float radius = mix(0.44, 0.98, smoothstep(8.0, 38.0, -p.z));
    float occlusion = 0.0;
    for (int i = 0; i < 10; ++i) {
      if (i >= taps) break;
      float k = (float(i) + 0.5) / float(taps);
      vec3 direction = tangent * spin.x + bitangent * spin.y;
      spin = mat2(-0.737369, 0.675490, -0.675490, -0.737369) * spin;
      vec3 probe = p + radius * (direction * sqrt(k) + n * (0.18 + 0.47 * k));
      vec4 clip = projection * vec4(probe, 1.0);
      vec2 uv = clip.xy / clip.w * 0.5 + 0.5;
      if (any(lessThan(uv, vec2(0.0))) || any(greaterThan(uv, vec2(1.0)))) continue;
      float measured = viewDepth(depthAt(uv));
      float separation = abs(measured + p.z);
      occlusion += smoothstep(0.045, 0.16, -probe.z - measured)
                 * (1.0 - smoothstep(radius * 0.35, radius * 1.45, separation));
    }
    float fade = 1.0 - smoothstep(28.0, 84.0, -p.z);
    gl_FragColor = vec4(vec3(1.0 - min(0.54, occlusion * (1.45 / float(taps))) * fade), 1.0);
  }`;

export const bilateralAo = `
  ${geometry}
  uniform sampler2D tInput;
  uniform vec2 stepUv;
  void main() {
    float d = depthAt(vUv);
    if (d >= 1.0) { gl_FragColor = vec4(1.0); return; }
    float center = viewDepth(d);
    if (center >= 84.0) { gl_FragColor = vec4(1.0); return; }
    vec3 n = normalAt(vUv);
    float sum = 0.0, total = 0.0;
    for (int i = -2; i <= 2; ++i) {
      vec2 uv = vUv + float(i) * stepUv;
      float dz = abs(viewDepth(depthAt(uv)) - center);
      float match = max(0.0, dot(n, normalAt(uv)));
      float weight = (3.0 - abs(float(i))) * exp(-dz * 6.0) * match * match * match * match;
      sum += texture2D(tInput, uv).r * weight;
      total += weight;
    }
    gl_FragColor = vec4(vec3(sum / max(total, 0.001)), 1.0);
  }`;

export const paintedEdges = `
  ${geometry}
  uniform sampler2D tColor;
  uniform vec2 texel;
  uniform vec3 ink;
  uniform float brushStrength;
  vec3 colorAt(vec2 uv) { return texture2D(tColor, uv).rgb; }
  float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
  vec4 quadrant(vec3 c, float y, vec3 a, vec3 b, vec3 diagonal) {
    vec3 avg = (c + a + b + diagonal) * 0.25;
    vec3 delta = vec3(luma(a), luma(b), luma(diagonal)) - y;
    return vec4(avg, dot(delta, delta));
  }
  void main() {
    vec4 base = texture2D(tColor, vUv);
    float d = depthAt(vUv);
    if (d < 1.0) {
      float distance = viewDepth(d);
      vec2 pixel = gl_FragCoord.xy;
      float paper = grain(floor(pixel)) * 0.56 + grain(floor(pixel * vec2(0.28, 0.68))) * 0.44;
      if (distance >= 56.0) {
        gl_FragColor = vec4(base.rgb * (1.0 + (paper - 0.5) * 0.032), base.a);
        return;
      }
      vec3 n = normalAt(vUv);
      float taper = 1.0 - smoothstep(16.0, 56.0, distance);
      vec2 size = texel * mix(0.55, 1.08, taper);
      float edge = 0.0;
      for (int i = 0; i < 4; ++i) {
        vec2 direction = i < 2 ? vec2(float(i) * 2.0 - 1.0, 0.0) : vec2(0.0, float(i) * 2.0 - 5.0);
        vec2 p = vUv + direction * size;
        float dz = abs(viewDepth(depthAt(p)) - distance);
        float crease = 1.0 - dot(n, normalAt(p));
        edge = max(edge, max(smoothstep(0.16, 0.50, crease) * 0.68,
                             smoothstep(0.18 + 0.018 * distance, 0.92 + 0.035 * distance, dz)));
      }
      if (brushStrength > 0.0 && edge < 0.24 && taper > 0.0) {
        vec2 p = normalize(vec2(0.82, 0.55) + n.xy * 0.32);
        vec2 a = p * texel * 1.45, b = vec2(-p.y, p.x) * texel * 0.88;
        vec3 ap = colorAt(vUv + a), am = colorAt(vUv - a);
        vec3 bp = colorAt(vUv + b), bm = colorAt(vUv - b);
        float y = luma(base.rgb);
        vec4 q = quadrant(base.rgb, y, ap, bp, colorAt(vUv + a + b));
        vec4 r = quadrant(base.rgb, y, am, bp, colorAt(vUv - a + b));
        vec4 s = quadrant(base.rgb, y, ap, bm, colorAt(vUv + a - b));
        vec4 t = quadrant(base.rgb, y, am, bm, colorAt(vUv - a - b));
        if (r.a < q.a) q = r;
        if (s.a < q.a) q = s;
        if (t.a < q.a) q = t;
        base.rgb = mix(base.rgb, q.rgb, brushStrength * 0.72 * taper * (1.0 - smoothstep(0.018, 0.13, q.a)));
      }
      float fiber = grain(floor(pixel * vec2(0.45, 0.81)));
      float broken = mix(0.28, 0.94, smoothstep(0.22, 0.72, fiber));
      vec3 softInk = mix(ink, base.rgb * 0.44 + ink * 0.56, 0.38);
      base.rgb = mix(base.rgb, softInk, edge * taper * broken * 0.22);
      base.rgb *= 1.0 + (paper - 0.5) * 0.032;
    } else {
      vec2 p = gl_FragCoord.xy;
      float skyGrain = grain(floor(p * 0.75)) - 0.5;
      base.rgb *= 1.0 + skyGrain * 0.010;
    }
    gl_FragColor = base;
  }`;

export const brightPass = `
  varying vec2 vUv;
  uniform sampler2D tColor;
  uniform vec2 texel;
  vec3 bright(vec2 uv) {
    vec3 c = min(texture2D(tColor, uv).rgb, 4.5);
    float peak = max(c.r, max(c.g, c.b));
    float knee = smoothstep(0.94, 1.42, peak);
    return c * max(peak - 0.96, 0.0) * knee / max(peak, 0.96);
  }
  void main() {
    vec2 r = texel * 1.75;
    vec3 sum = bright(vUv) * 0.28;
    sum += (bright(vUv + r) + bright(vUv - r)
         + bright(vUv + vec2(r.x, -r.y)) + bright(vUv + vec2(-r.x, r.y))) * 0.18;
    gl_FragColor = vec4(sum, 1.0);
  }`;

export const filmFinish = `
  #include <common>
  #include <tonemapping_pars_fragment>
  ${geometry}
  uniform sampler2D tColor, tBloom;
  uniform vec2 texel, bloomStep, lightUv;
  uniform vec3 halationTint;
  uniform float bloomStrength, rays, tilt, focusY;
  uniform vec2 dof;
  uniform int photoFilter;

  vec3 agxChromaToneMap(vec3 x) {
    // Inset matrix preserves saturated cobalt sky, emerald grass & sunset rose without chalky clipping
    mat3 inset = mat3(
      0.8566, 0.0951, 0.0483,
      0.1373, 0.7612, 0.1015,
      0.1119, 0.0768, 0.8113
    );
    mat3 outset = mat3(
      1.1969, -0.1404, -0.0565,
     -0.2088,  1.3565, -0.1477,
     -0.1449, -0.1136,  1.2585
    );
    vec3 v = max(inset * max(x, vec3(0.0)), vec3(1e-6));
    vec3 mapped = NeutralToneMapping(v);
    vec3 res = clamp(outset * mapped, 0.0, 1.0);
    return mix(NeutralToneMapping(max(x, 0.0)), res, 0.68);
  }

  vec3 defocus(vec3 color, float blur, float center) {
    vec3 sum = color * 4.0;
    float weight = 4.0;
    for (int i = 0; i < 10; ++i) {
      float a = i < 4 ? float(i) * 1.57079633 : float(i - 4) * 1.04719755 + 0.43;
      float radius = i < 4 ? 0.46 : 1.0;
      vec2 uv = vUv + vec2(cos(a), sin(a)) * texel * blur * radius;
      float z = viewDepth(depthAt(uv));
      float w = dof.y > 0.0 ? smoothstep(-0.65, -0.075, (z - center) / max(center, 0.1)) : 1.0;
      w *= i < 4 ? 1.0 : 0.52;
      sum += texture2D(tColor, uv).rgb * w;
      weight += w;
    }
    return sum / weight;
  }

  void main() {
    vec4 base = texture2D(tColor, vUv);
    float blur = tilt * smoothstep(0.09, 0.43, abs(vUv.y - focusY)) * 8.5;
    float dist = 0.0;
    if (dof.y > 0.0) {
      dist = viewDepth(depthAt(vUv));
      float defocusAmount = abs(dist - dof.x) / max(min(dist, dof.x), 0.15);
      blur = max(blur, dof.y * smoothstep(0.09, 1.2, defocusAmount) * 8.5);
    }
    if (blur > 0.4) {
      base.rgb = defocus(base.rgb, blur, dist);
    } else {
      vec2 x = vec2(texel.x, 0.0), y = vec2(0.0, texel.y);
      vec3 left = texture2D(tColor, vUv - x).rgb, right = texture2D(tColor, vUv + x).rgb;
      vec3 down = texture2D(tColor, vUv - y).rgb, up = texture2D(tColor, vUv + y).rgb;
      vec3 lum = vec3(0.21, 0.72, 0.07);
      float dx = abs(dot(lum, left - right)), dy = abs(dot(lum, down - up));
      float contrast = max(dx, dy);
      vec3 crossEdge = dx > dy ? (left + right) * 0.5 : (down + up) * 0.5;
      base.rgb = mix(base.rgb, crossEdge, 0.20 * smoothstep(0.05, 0.32, contrast));
    }
    if (bloomStrength > 0.0) {
      vec3 glow = texture2D(tBloom, vUv).rgb * 0.28;
      for (int i = 0; i < 4; ++i) {
        vec2 p = i < 2 ? vec2(float(i) * 2.0 - 1.0, 0.0) : vec2(0.0, float(i) * 2.0 - 5.0);
        glow += texture2D(tBloom, vUv + p * bloomStep * 1.85).rgb * 0.18;
      }
      float highlight = max(base.r, max(base.g, base.b));
      float shoulder = 1.0 - 0.62 * smoothstep(0.95, 2.2, highlight);
      base.rgb += glow * halationTint * bloomStrength * 1.18 * shoulder;
      if (rays > 0.0) {
        vec2 span = (lightUv - vUv) * 0.64;
        float radialFade = 1.0 - smoothstep(0.0, 1.15, length(lightUv - vUv));
        float shafts = 0.0;
        for (int i = 1; i <= 7; ++i) {
          float stepK = float(i) / 7.0;
          vec2 p = clamp(vUv + span * stepK, vec2(0.002), vec2(0.998));
          float occ = depthAt(p) >= 0.9995 ? 1.0 : 0.18;
          float lumSample = dot(texture2D(tBloom, p).rgb, vec3(0.32, 0.56, 0.12)) + occ * 0.26;
          shafts += lumSample * (1.12 - 0.45 * stepK);
        }
        base.rgb += min(0.32, shafts * 0.085 * radialFade) * rays * halationTint;
      }
    }
    if (photoFilter == 1) base.rgb = base.rgb * vec3(1.13, 1.02, 0.87) + vec3(0.022, 0.009, 0.003);
    if (photoFilter == 2) {
      float shadow = 1.0 - smoothstep(0.035, 0.54, dot(base.rgb, vec3(0.21, 0.72, 0.07)));
      base.rgb = base.rgb * vec3(0.93, 1.04, 1.15) + shadow * vec3(0.022, 0.014, 0.044);
    }
    if (photoFilter == 3) base.rgb = base.rgb * vec3(1.07, 1.04, 0.99) + vec3(0.008, 0.006, 0.004);
    vec3 exposed = max(base.rgb, 0.0) * max(toneMappingExposure, 0.5);
    // A restrained cool toe and warm shoulder, before the single display transform.
    float luminance = dot(exposed, vec3(0.2126, 0.7152, 0.0722));
    float shade = 1.0 - smoothstep(0.025, 0.37, luminance);
    exposed *= mix(vec3(1.0), vec3(0.86, 0.91, 0.99), shade);
    exposed *= mix(vec3(1.0), vec3(1.02, 0.99, 0.95), smoothstep(0.42, 1.8, luminance));
    gl_FragColor = vec4(agxChromaToneMap(exposed), base.a);
    #include <colorspace_fragment>
  }`;
