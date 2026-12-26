// 程序化音效（WebAudio）：零外部音频素材，全部实时合成；支持 M 键静音与窗口缩放保持稳定
const PENTATONIC = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5]; // C5 D5 E5 G5 A5 C6

export function createAudio() {
  let ctx = null, master = null, analyser = null, data = null, noiseBuf = null;
  let wind = null, fire = null, hum = null;
  let muted = false, loopTimer = 0;

  function makeNoise() {
    const len = Math.floor(ctx.sampleRate * 2);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  function loopNoise(type, freq, q, gainVal) {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf; src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain(); g.gain.value = gainVal;
    src.connect(f); f.connect(g); g.connect(master); src.start();
    return { g, f };
  }

  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume().catch(() => {}); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try { ctx = new AC(); } catch (e) { ctx = null; return; }
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.55;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.knee.value = 18; comp.ratio.value = 5;
    comp.attack.value = 0.004; comp.release.value = 0.2;
    analyser = ctx.createAnalyser();
    analyser.fftSize = 1024;
    data = new Float32Array(analyser.fftSize);
    master.connect(comp); comp.connect(analyser); analyser.connect(ctx.destination);
    noiseBuf = makeNoise();
    wind = loopNoise('bandpass', 420, 0.5, 0.026);
    fire = loopNoise('lowpass', 260, 0.7, 0.035);
    const osc = ctx.createOscillator();
    osc.type = 'sine'; osc.frequency.value = 58;
    hum = ctx.createGain(); hum.gain.value = 0.02;
    osc.connect(hum); hum.connect(master); osc.start();
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    loopTimer = 0;
  }

  function tone({ freq = 440, end = freq, dur = 0.2, type = 'sine', gain = 0.1, when = 0, attack = 0.01, detune = 0 }) {
    if (!ctx) return;
    const t0 = ctx.currentTime + Math.max(0, when);
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(Math.max(20, freq), t0);
    if (end !== freq) o.frequency.exponentialRampToValueAtTime(Math.max(20, end), t0 + dur);
    if (detune) o.detune.value = detune;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(master);
    o.start(t0); o.stop(t0 + dur + 0.06);
  }

  function noise({ dur = 0.15, type = 'bandpass', freq = 800, endFreq = freq, q = 1, gain = 0.12, when = 0, attack = 0.008 }) {
    if (!ctx || !noiseBuf) return;
    const t0 = ctx.currentTime + Math.max(0, when);
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf; src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(Math.max(30, freq), t0);
    if (endFreq !== freq) f.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), t0 + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t0, Math.random() * 1.4); src.stop(t0 + dur + 0.06);
  }

  function setLoop(flying, finale, fireLevel, humLevel) {
    if (!ctx) return;
    const now = ctx.currentTime;
    if (wind) wind.g.gain.setTargetAtTime(flying ? 0.085 : (finale ? 0.04 : 0.026), now, 0.28);
    if (fire) fire.g.gain.setTargetAtTime(fireLevel, now, 0.35);
    if (hum) hum.gain.setTargetAtTime(humLevel, now, 0.35);
  }

  function update(dt, opts) {
    if (!ctx) return;
    loopTimer -= dt;
    if (loopTimer > 0) return;
    loopTimer = 0.18;
    setLoop(!!opts.flying, !!opts.finale, opts.fire ?? 0.035, opts.hum ?? 0.02);
  }

  function setMuted(m) {
    muted = !!m;
    if (ctx && master) {
      master.gain.setTargetAtTime(muted ? 0 : 0.55, ctx.currentTime, 0.025);
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    }
  }

  function rms() {
    if (!analyser || !data) return 0;
    analyser.getFloatTimeDomainData(data);
    let s = 0;
    for (let i = 0; i < data.length; i++) s += data[i] * data[i];
    return Math.sqrt(s / data.length);
  }

  const api = {
    init, update, setMuted, rms,
    state() { return { state: ctx ? ctx.state : 'none', muted, sampleRate: ctx ? ctx.sampleRate : 0 }; },
    isReady() { return !!ctx; },
    ui() { tone({ freq: 720, end: 940, dur: 0.09, type: 'triangle', gain: 0.07 }); },
    // 炉温旋钮滴答声：T=0.1 清冷晶脆 -> T=0.7 暖黄铜 -> T=1.8 炽热嗡鸣
    dialTick(temp = 0.7) {
      const k = Math.max(0, Math.min(1, ((Number(temp) || 0.7) - 0.1) / 1.7));
      const baseFreq = 1280 - k * 820;
      const endFreq = baseFreq * (k > 0.72 ? 0.86 : 1.08);
      tone({
        freq: baseFreq,
        end: endFreq,
        dur: 0.065 + k * 0.04,
        type: k > 0.72 ? 'sawtooth' : (k < 0.25 ? 'sine' : 'triangle'),
        gain: k > 0.72 ? 0.042 : 0.055,
        attack: 0.004,
      });
      if (k < 0.25) {
        tone({ freq: baseFreq * 1.5, end: baseFreq * 1.52, dur: 0.07, type: 'sine', gain: 0.026, when: 0.012, attack: 0.004 });
      } else if (k > 0.72) {
        noise({ dur: 0.055, type: 'bandpass', freq: 680 + k * 420, q: 2.2, gain: 0.048, attack: 0.004 });
      }
    },
    // 转向时的木质/黄铜齿轮轻咔哒声
    gearTick(dir = 1) {
      const hi = dir >= 0;
      noise({ dur: 0.026, type: 'bandpass', freq: hi ? 1580 : 1320, endFreq: hi ? 980 : 820, q: 3.4, gain: 0.032, attack: 0.003 });
      tone({ freq: hi ? 640 : 540, end: hi ? 440 : 370, dur: 0.034, type: 'triangle', gain: 0.022, attack: 0.003 });
    },
    // 吃字堡：脆响 + 按词元序位递增的五声音阶清脆音
    munch(tokenIndex = 0) {
      const idx = Math.max(0, Math.floor(Number(tokenIndex) || 0)) % PENTATONIC.length;
      const note = PENTATONIC[idx];
      noise({ dur: 0.16, type: 'bandpass', freq: 1150, endFreq: 420, q: 1.2, gain: 0.19 });
      tone({ freq: 240, end: 120, dur: 0.15, type: 'triangle', gain: 0.11 });
      tone({ freq: note, dur: 0.22, type: 'sine', gain: 0.095, when: 0.06, attack: 0.008 });
      tone({ freq: note * 1.5, dur: 0.16, type: 'triangle', gain: 0.038, when: 0.085, attack: 0.008 });
    },
    wrong() {
      tone({ freq: 190, end: 72, dur: 0.46, type: 'triangle', gain: 0.2 });
      tone({ freq: 140, end: 58, dur: 0.52, type: 'sawtooth', gain: 0.07, when: 0.04 });
      noise({ dur: 0.3, type: 'lowpass', freq: 420, endFreq: 180, gain: 0.16 });
    },
    reset() {
      noise({ dur: 0.36, type: 'bandpass', freq: 980, endFreq: 280, q: 1.1, gain: 0.15 });
      tone({ freq: 440, end: 250, dur: 0.26, type: 'sine', gain: 0.05 });
    },
    chime() {
      tone({ freq: 660, dur: 0.26, type: 'sine', gain: 0.09 });
      tone({ freq: 990, dur: 0.36, type: 'sine', gain: 0.075, when: 0.09 });
      tone({ freq: 1320, dur: 0.3, type: 'triangle', gain: 0.035, when: 0.18 });
    },
    leak() {
      tone({ freq: 520, end: 260, dur: 0.16, type: 'triangle', gain: 0.12 });
      tone({ freq: 420, end: 200, dur: 0.18, type: 'triangle', gain: 0.1, when: 0.13 });
      noise({ dur: 0.07, type: 'highpass', freq: 1600, gain: 0.06, when: 0.3 });
      noise({ dur: 0.07, type: 'highpass', freq: 1900, gain: 0.05, when: 0.42 });
    },
    gurgle() {
      tone({ freq: 165, end: 92, dur: 0.22, type: 'sine', gain: 0.14 });
      tone({ freq: 215, end: 125, dur: 0.16, type: 'sine', gain: 0.08, when: 0.08 });
      noise({ dur: 0.26, type: 'bandpass', freq: 380, endFreq: 200, q: 1.5, gain: 0.09 });
      tone({ freq: 132, end: 88, dur: 0.2, type: 'sine', gain: 0.1, when: 0.24 });
    },
    build() {
      noise({ dur: 0.28, type: 'lowpass', freq: 180, endFreq: 90, gain: 0.3 });
      tone({ freq: 110, end: 62, dur: 0.3, type: 'sine', gain: 0.22 });
      [523.25, 659.25, 783.99].forEach((f, i) => tone({ freq: f, dur: 0.42, type: 'triangle', gain: 0.055, when: 0.07 + i * 0.07 }));
      noise({ dur: 0.12, type: 'bandpass', freq: 1400, q: 2, gain: 0.06, when: 0.02 });
    },
    sparkle() {
      [880, 1174.7, 1568, 2093].forEach((f, i) => {
        tone({ freq: f, dur: 0.24, type: 'triangle', gain: 0.085, when: i * 0.065 });
        tone({ freq: f * 2, dur: 0.18, type: 'sine', gain: 0.03, when: i * 0.065 + 0.02 });
      });
      noise({ dur: 0.35, type: 'highpass', freq: 3200, gain: 0.035 });
    },
    footstep(alt) {
      tone({ freq: alt ? 82 : 72, end: alt ? 48 : 42, dur: 0.11, type: 'sine', gain: 0.16 });
      noise({ dur: 0.07, type: 'lowpass', freq: 320, gain: 0.08 });
      tone({ freq: alt ? 1150 : 920, end: alt ? 760 : 640, dur: 0.035, type: 'triangle', gain: 0.024 });
    },
    flap() {
      noise({ dur: 0.3, type: 'bandpass', freq: 320, endFreq: 170, q: 0.6, gain: 0.1 });
    },
    takeoff() {
      noise({ dur: 1.5, type: 'lowpass', freq: 220, endFreq: 1800, q: 0.7, gain: 0.26, attack: 0.15 });
      tone({ freq: 72, end: 250, dur: 1.45, type: 'sawtooth', gain: 0.07, attack: 0.1 });
      tone({ freq: 144, end: 500, dur: 1.3, type: 'triangle', gain: 0.06, when: 0.05, attack: 0.1 });
      [523, 659, 784, 1047].forEach((f, i) => tone({ freq: f, dur: 0.3, type: 'triangle', gain: 0.06, when: 1.1 + i * 0.08 }));
    },
    ringGood() {
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
        tone({ freq: f, dur: 0.55, type: 'sine', gain: 0.11, when: i * 0.095 });
        tone({ freq: f, dur: 0.4, type: 'triangle', gain: 0.055, when: i * 0.095 + 0.015 });
      });
      [1568, 2093, 2637].forEach((f, i) => tone({ freq: f, dur: 0.32, type: 'sine', gain: 0.045, when: 0.6 + i * 0.08 }));
      noise({ dur: 0.8, type: 'highpass', freq: 2600, gain: 0.04, when: 0.1, attack: 0.2 });
    },
    ringBad() {
      [330, 294, 247].forEach((f, i) => {
        tone({ freq: f, end: f * 0.82, dur: 0.3, type: 'triangle', gain: 0.12, when: i * 0.13 });
        tone({ freq: f * 1.01, end: f * 0.8, dur: 0.3, type: 'sawtooth', gain: 0.04, when: i * 0.13 });
      });
      noise({ dur: 0.45, type: 'lowpass', freq: 420, endFreq: 160, gain: 0.14, when: 0.1 });
    },
    wingFail() {
      noise({ dur: 0.22, type: 'bandpass', freq: 380, endFreq: 140, q: 0.8, gain: 0.1 });
      tone({ freq: 160, end: 90, dur: 0.24, type: 'sawtooth', gain: 0.05 });
    },
    aurora() {
      const notes = [392, 493.9, 587.3, 784, 987.8, 1174.7, 1568, 1975.5];
      notes.forEach((f, i) => {
        tone({ freq: f, dur: 1.4, type: 'sine', gain: 0.065, when: i * 0.24, attack: 0.08 });
        tone({ freq: f * 0.5, dur: 1.6, type: 'triangle', gain: 0.03, when: i * 0.24 + 0.05, attack: 0.08 });
        tone({ freq: f, dur: 1.2, type: 'sine', gain: 0.025, when: i * 0.24 + 0.33, attack: 0.08 });
      });
    },
    crackle() {
      noise({ dur: 0.03 + Math.random() * 0.03, type: 'highpass', freq: 1100 + Math.random() * 1200, gain: 0.035 + Math.random() * 0.025 });
    },
  };
  return api;
}
