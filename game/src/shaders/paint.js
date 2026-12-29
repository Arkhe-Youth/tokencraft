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
    if (-p.z >= 96.0) { gl_FragColor = vec4(1.0); return; }
    vec3 n = normalAt(vUv);
    vec3 tangent = normalize(cross(n, abs(n.z) < 0.85 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0)));
    vec3 bitangent = cross(n, tangent);
    float rotation = grain(floor(gl_FragCoord.xy)) * 6.2831853;
    vec2 spin = vec2(cos(rotation), sin(rotation));
    float microRadius = mix(0.16, 0.44, smoothstep(6.0, 38.0, -p.z));
    float macroRadius = mix(0.50, 1.08, smoothstep(8.0, 44.0, -p.z));
    float occlusion = 0.0;
    for (int i = 0; i < 10; ++i) {
      if (i >= taps) break;
      float k = (float(i) + 0.5) / float(taps);
      vec3 direction = tangent * spin.x + bitangent * spin.y;
      spin = mat2(-0.737369, 0.675490, -0.675490, -0.737369) * spin;
      bool detailTap = (i == 0 || i == 2 || i == 4 || i == 6 || i == 8);
      float radius = detailTap ? microRadius : macroRadius;
      vec3 probe = p + radius * (direction * sqrt(k) + n * (0.14 + 0.45 * k));
      vec4 clip = projection * vec4(probe, 1.0);
      vec2 uv = clip.xy / clip.w * 0.5 + 0.5;
      if (any(lessThan(uv, vec2(0.0))) || any(greaterThan(uv, vec2(1.0)))) continue;
      float measured = viewDepth(depthAt(uv));
      float separation = abs(measured + p.z);
      float minBias = detailTap ? 0.018 : 0.042;
      float maxBias = detailTap ? 0.095 : 0.175;
      float tapWeight = detailTap ? 1.18 : 0.96;
      occlusion += tapWeight * smoothstep(minBias, maxBias, -probe.z - measured)
                 * (1.0 - smoothstep(radius * 0.36, radius * 1.48, separation));
    }
    float fade = 1.0 - smoothstep(34.0, 96.0, -p.z);
    gl_FragColor = vec4(vec3(1.0 - min(0.72, occlusion * (1.76 / float(taps))) * fade), 1.0);
  }`;

export const bilateralAo = `
  ${geometry}
  uniform sampler2D tInput;
  uniform vec2 stepUv;
  void main() {
    float d = depthAt(vUv);
    if (d >= 1.0) { gl_FragColor = vec4(1.0); return; }
    float center = viewDepth(d);
    if (center >= 96.0) { gl_FragColor = vec4(1.0); return; }
    vec3 n = normalAt(vUv);
    float sum = 0.0, total = 0.0;
    for (int i = -2; i <= 2; ++i) {
      vec2 uv = vUv + float(i) * stepUv;
      float dz = abs(viewDepth(depthAt(uv)) - center);
      float match = max(0.0, dot(n, normalAt(uv)));
      float weight = (3.0 - abs(float(i))) * exp(-dz * 7.2) * match * match * match * match;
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
    float mean = dot(delta, vec3(0.25));
    return vec4(avg, max(0.0, dot(delta, delta) * 0.25 - mean * mean));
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
      float edgeBlend = smoothstep(0.18, 0.30, edge);
      if (brushStrength > 0.0 && edgeBlend < 1.0 && taper > 0.0) {
        vec2 p = normalize(vec2(0.82, 0.55) + n.xy * 0.32);
        vec2 a = p * texel * 1.45, b = vec2(-p.y, p.x) * texel * 0.88;
        vec3 ap = colorAt(vUv + a), am = colorAt(vUv - a);
        vec3 bp = colorAt(vUv + b), bm = colorAt(vUv - b);
        float y = luma(base.rgb);
        vec4 q = quadrant(base.rgb, y, ap, bp, colorAt(vUv + a + b));
        vec4 r = quadrant(base.rgb, y, am, bp, colorAt(vUv - a + b));
        vec4 s = quadrant(base.rgb, y, ap, bm, colorAt(vUv + a - b));
        vec4 t = quadrant(base.rgb, y, am, bm, colorAt(vUv - a - b));
        vec4 variance = vec4(q.a, r.a, s.a, t.a);
        vec4 weight = 1.0 / (variance * variance + 0.0004);
        weight /= dot(weight, vec4(1.0));
        vec3 wash = q.rgb * weight.x + r.rgb * weight.y + s.rgb * weight.z + t.rgb * weight.w;
        float brush = brushStrength * 0.72 * taper * (1.0 - edgeBlend);
        base.rgb = mix(base.rgb, wash, brush * (1.0 - smoothstep(0.018, 0.13, dot(variance, weight))));
      }
      float fiber = grain(floor(pixel * vec2(0.45, 0.81)));
      float broken = mix(0.78, 0.96, smoothstep(0.22, 0.72, fiber));
      vec3 softInk = mix(ink, base.rgb * 0.44 + ink * 0.56, 0.38);
      base.rgb = mix(base.rgb, softInk, edge * edgeBlend * taper * broken * 0.22);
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
    vec3 c = min(texture2D(tColor, uv).rgb, 3.6);
    float peak = max(c.r, max(c.g, c.b));
    float knee = smoothstep(0.98, 1.56, peak);
    float excess = max(peak - 1.00, 0.0);
    float compressed = excess / (1.0 + excess * 0.48);
    return c * (compressed * knee / max(peak, 1.00));
  }
  void main() {
    vec2 r = texel * 1.85;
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
    // Inset matrix preserves saturated cobalt sky, emerald grass & warm apricot sunlight without chalky clipping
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
    return mix(NeutralToneMapping(max(x, 0.0)), res, 0.56);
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

  vec3 fxaa(vec3 center) {
    vec2 x = vec2(texel.x, 0.0), y = vec2(0.0, texel.y);
    vec3 lum = vec3(0.2126, 0.7152, 0.0722);
    float c = dot(center, lum);
    float w = dot(texture2D(tColor, vUv - x).rgb, lum);
    float e = dot(texture2D(tColor, vUv + x).rgb, lum);
    float s = dot(texture2D(tColor, vUv - y).rgb, lum);
    float n = dot(texture2D(tColor, vUv + y).rgb, lum);
    float lumaMin = min(c, min(min(w, e), min(s, n)));
    float lumaMax = max(c, max(max(w, e), max(s, n)));
    float lumaRange = lumaMax - lumaMin;
    float threshold = max(0.025, lumaMax * 0.10);
    if (lumaRange <= threshold) return center;

    vec2 gradient = vec2(e - w, n - s);
    vec2 tangent;
    if (dot(gradient, gradient) > lumaRange * lumaRange * 0.01) {
      tangent = normalize(vec2(-gradient.y, gradient.x));
    } else {
      // Opposite neighbors can match on a one-pixel line. Use its curvature.
      tangent = abs(n + s - 2.0 * c) >= abs(w + e - 2.0 * c) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
    }
    float subpixel = smoothstep(0.0, 1.0, abs((w + e + s + n) * 0.25 - c) / lumaRange);
    vec2 stepAlong = tangent * texel;
    vec2 stepAcross = vec2(-tangent.y, tangent.x) * texel * (0.65 * subpixel);
    // Stagger four bilinear taps around the tangent so a centered thin line
    // can blend with its background even when its tangent samples have equal luma.
    vec2 nearTap = 0.5 * stepAlong + stepAcross;
    vec2 farTap = 1.5 * stepAlong - stepAcross;
    vec3 filtered = (texture2D(tColor, vUv - nearTap).rgb + texture2D(tColor, vUv + nearTap).rgb) * 0.34
                  + (texture2D(tColor, vUv - farTap).rgb + texture2D(tColor, vUv + farTap).rgb) * 0.16;
    float filteredLuma = dot(filtered, lum);
    float overshoot = max(lumaMin - filteredLuma, filteredLuma - lumaMax);
    float inRange = 1.0 - smoothstep(0.0, lumaRange, overshoot);
    float strength = smoothstep(threshold, threshold * 2.0, lumaRange) * (0.38 + 0.35 * subpixel);
    return mix(center, filtered, strength * inRange);
  }

  void main() {
    vec4 base = texture2D(tColor, vUv);
    float rawDepth = depthAt(vUv);
    bool hasSurface = rawDepth < 0.9998;
    float dist = hasSurface ? viewDepth(rawDepth) : 420.0;
    float blur = tilt * smoothstep(0.09, 0.43, abs(vUv.y - focusY)) * 8.5;
    if (dof.y > 0.0) {
      float defocusAmount = abs(dist - dof.x) / max(min(dist, dof.x), 0.15);
      blur = max(blur, dof.y * smoothstep(0.09, 1.2, defocusAmount) * 8.5);
    } else if (tilt <= 0.001 && hasSurface) {
      // Subtle miniature picture-book depth softness beyond 76m, keeping all foreground/midground cottages razor sharp
      blur = max(blur, smoothstep(76.0, 215.0, dist) * 1.55);
    }
    if (blur > 0.4) {
      base.rgb = defocus(base.rgb, blur, dist);
    } else {
      base.rgb = fxaa(base.rgb);
    }
    if (hasSurface && dist > 68.0) {
      // Luminous cerulean-sky aerial perspective veil separating far alpine ridges from midground architecture
      float aerial = smoothstep(68.0, 240.0, dist) * 0.14;
      float baseLum = dot(base.rgb, vec3(0.2126, 0.7152, 0.0722));
      vec3 skyVeil = mix(vec3(0.18, 0.38, 0.76), vec3(0.76, 0.88, 1.04), clamp(baseLum * 1.15, 0.0, 1.0));
      base.rgb = mix(base.rgb, skyVeil, aerial);
    }
    if (bloomStrength > 0.0) {
      vec3 glow = texture2D(tBloom, vUv).rgb * 0.28;
      for (int i = 0; i < 4; ++i) {
        vec2 p = i < 2 ? vec2(float(i) * 2.0 - 1.0, 0.0) : vec2(0.0, float(i) * 2.0 - 5.0);
        glow += texture2D(tBloom, vUv + p * bloomStep * 1.85).rgb * 0.18;
      }
      float highlight = max(base.r, max(base.g, base.b));
      float shoulder = 1.0 - 0.58 * smoothstep(0.95, 2.2, highlight);
      base.rgb += glow * halationTint * bloomStrength * 1.24 * shoulder;
      if (rays > 0.0) {
        vec2 span = (lightUv - vUv) * 0.74;
        float radialFade = 1.0 - smoothstep(0.0, 1.30, length(lightUv - vUv));
        float jitter = (grain(floor(gl_FragCoord.xy)) - 0.5) * 0.055;
        float shafts = 0.0;
        for (int i = 1; i <= 12; ++i) {
          float stepK = clamp((float(i) + jitter) / 12.0, 0.01, 1.0);
          vec2 p = clamp(vUv + span * stepK, vec2(0.002), vec2(0.998));
          float occ = mix(0.22, 1.0, smoothstep(0.9988, 0.9996, depthAt(p)));
          float lumSample = dot(texture2D(tBloom, p).rgb, vec3(0.36, 0.52, 0.12)) + occ * 0.31;
          shafts += lumSample * (1.16 - 0.48 * stepK);
        }
        vec3 tyndallTint = mix(halationTint, vec3(1.0, 0.84, 0.52), 0.45);
        base.rgb += min(0.42, shafts * 0.064 * radialFade) * rays * tyndallTint;
      }
    }
    if (photoFilter == 1) base.rgb = base.rgb * vec3(1.13, 1.02, 0.87) + vec3(0.022, 0.009, 0.003);
    if (photoFilter == 2) {
      float shadow = 1.0 - smoothstep(0.035, 0.54, dot(base.rgb, vec3(0.21, 0.72, 0.07)));
      base.rgb = base.rgb * vec3(0.93, 1.04, 1.15) + shadow * vec3(0.022, 0.014, 0.044);
    }
    if (photoFilter == 3) base.rgb = base.rgb * vec3(1.07, 1.04, 0.99) + vec3(0.008, 0.006, 0.004);
    vec3 exposed = max(base.rgb, 0.0) * max(toneMappingExposure, 0.5);
    // Split picture-book lighting: clear ultramarine-cerulean shadows & luminous warm apricot-gold sunlight
    float luminance = dot(exposed, vec3(0.2126, 0.7152, 0.0722));
    float shade = 1.0 - smoothstep(0.028, 0.42, luminance);
    float sunlit = smoothstep(0.24, 1.35, luminance);
    exposed = exposed * mix(vec3(1.0), vec3(0.83, 0.95, 1.17), shade * 0.76) + shade * vec3(0.003, 0.011, 0.028);
    exposed *= mix(vec3(1.0), vec3(1.06, 1.015, 0.93), sunlit * 0.72);
    float midLuma = dot(exposed, vec3(0.2126, 0.7152, 0.0722));
    float peakCh = max(exposed.r, max(exposed.g, exposed.b));
    float minCh = min(exposed.r, min(exposed.g, exposed.b));
    float sat = (peakCh - minCh) / max(peakCh, 0.001);
    float vibrance = 0.14 * (1.0 - sat * 0.65) * smoothstep(0.02, 0.22, midLuma) * (1.0 - smoothstep(1.3, 2.6, midLuma));
    exposed = max(vec3(0.0), mix(vec3(midLuma), exposed, 1.0 + vibrance));
    gl_FragColor = vec4(agxChromaToneMap(exposed), base.a);
    #include <colorspace_fragment>
  }`;
