// 程序化电影交响配乐与拟音引擎（Web Audio）：零外部音频文件，含立体声混响总线、四幕电影配乐、环境自适应轻配乐与机械拟音
const PENTATONIC = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];
const GUZHENG_SCALE = [392.0, 440.0, 523.25, 587.33, 659.25, 783.99];
const FORGE_SCALE = [
  261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33,
  659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51, 1567.98,
];
const ORGAN_CHORDS = [
  [523.25, 659.25, 783.99],
  [587.33, 739.99, 880.0],
  [659.25, 783.99, 987.77],
  [698.46, 880.0, 1046.5],
  [783.99, 987.77, 1174.66],
  [1046.5, 1318.51, 1567.98],
];
const VALID_MOODS = new Set(['meadow', 'voyage', 'boss', 'forge', 'silent']);

// Act 1 (D Dorian / Aeolian): 深邃小调竖琴分解和弦 + 低音大提琴铺底
const ACT1_BASS = [73.42, 58.27, 49.0, 55.0];
const ACT1_HARP = [
  [146.83, 220.0, 329.63, 349.23, 440.0, 523.25, 349.23, 329.63],
  [116.54, 174.61, 261.63, 293.66, 329.63, 440.0, 293.66, 261.63],
  [98.0, 146.83, 220.0, 233.08, 293.66, 349.23, 233.08, 220.0],
  [110.0, 164.81, 220.0, 293.66, 329.63, 392.0, 277.18, 329.63],
];
const ACT1_CELESTA = [
  { step: 4, freq: 880.0 },
  { step: 13, freq: 698.46 },
  { step: 20, freq: 783.99 },
  { step: 29, freq: 659.25 },
];

// Act 2 (F Lydian / C Maj9): 明亮开阔的钢片琴 + 温暖木管与弦乐和弦推进
const ACT2_BASS = [87.31, 98.0, 110.0, 130.81];
const ACT2_PADS = [
  [174.61, 261.63, 349.23, 493.88],
  [196.0, 293.66, 392.0, 493.88],
  [220.0, 329.63, 392.0, 523.25],
  [261.63, 329.63, 392.0, 587.33],
];
const ACT2_HARP = [
  [174.61, 261.63, 349.23, 440.0, 493.88, 523.25, 440.0, 349.23],
  [196.0, 293.66, 392.0, 493.88, 587.33, 659.25, 493.88, 392.0],
  [220.0, 329.63, 440.0, 523.25, 659.25, 783.99, 523.25, 440.0],
  [261.63, 392.0, 493.88, 587.33, 659.25, 783.99, 587.33, 493.88],
];
const ACT2_MELODY = {
  0: 523.25, 2: 587.33, 3: 659.25, 5: 987.77, 7: 880.0,
  8: 783.99, 11: 659.25, 12: 587.33, 14: 783.99,
  16: 880.0, 18: 987.77, 20: 1046.5, 22: 783.99,
  24: 659.25, 26: 783.99, 28: 1174.66, 30: 1046.5,
};

// Act 3 (C Phrygian / Minor Suspense): 紧凑八分音符低音脉冲 + 悬疑铜管五度音程
const ACT3_OSTINATO = [
  [65.41, 65.41, 130.81, 65.41, 65.41, 98.0, 65.41, 116.54],
  [69.3, 69.3, 138.59, 69.3, 65.41, 65.41, 98.0, 77.78],
  [65.41, 65.41, 130.81, 65.41, 77.78, 77.78, 155.56, 98.0],
  [51.91, 51.91, 103.83, 51.91, 49.0, 49.0, 98.0, 123.47],
];
const ACT3_BRASS = {
  0: [130.81, 196.0],
  6: [155.56, 233.08],
  8: [138.59, 207.65],
  16: [130.81, 196.0],
  20: [174.61, 261.63],
  24: [103.83, 155.56],
  28: [98.0, 146.83, 185.0],
};

// Act 4 (C Major 3/4 Pastoral Waltz): 三拍子田园竖琴华尔兹 + 清澈钟琴旋律，圆满落回主和弦
const ACT4_BARS = [
  { bass: 130.81, chord: [261.63, 329.63, 493.88], mel: [[0, 659.25], [2, 783.99], [4, 880.0]] },
  { bass: 174.61, chord: [261.63, 349.23, 440.0], mel: [[0, 1046.5], [3, 880.0], [4, 698.46]] },
  { bass: 146.83, chord: [293.66, 349.23, 440.0], mel: [[0, 587.33], [2, 659.25], [4, 698.46]] },
  { bass: 98.0, chord: [246.94, 349.23, 440.0], mel: [[0, 783.99], [4, 659.25]] },
  { bass: 164.81, chord: [246.94, 329.63, 392.0], mel: [[0, 783.99], [2, 987.77], [4, 1046.5]] },
  { bass: 110.0, chord: [261.63, 329.63, 440.0], mel: [[0, 880.0], [2, 783.99], [4, 659.25]] },
  { bass: 146.83, chord: [261.63, 349.23, 440.0], mel: [[0, 587.33], [2, 659.25], [4, 783.99]] },
  { bass: 130.81, chord: [261.63, 329.63, 392.0], mel: [[0, 1046.5], [3, 783.99], [4, 523.25]] },
];

const MEADOW_MOTIFS = [
  [523.25, 783.99, 1174.66],
  [349.23, 523.25, 880.0],
  [392.0, 587.33, 987.77],
  [440.0, 659.25, 1046.5],
];
const VOYAGE_MOTIFS = [
  [349.23, 493.88, 659.25, 987.77],
  [261.63, 392.0, 587.33, 783.99],
  [293.66, 440.0, 659.25, 880.0],
  [392.0, 587.33, 783.99, 1174.66],
];
const FORGE_MOTIFS = [
  [349.23, 523.25],
  [440.0, 587.33],
  [392.0, 523.25],
  [293.66, 440.0],
];

function safeFreq(f, fallback = 440) {
  const n = Number(f);
  if (!Number.isFinite(n) || n < 20) return fallback;
  return Math.min(18000, n);
}

function safeGain(g, min = 0.00008) {
  const n = Number(g);
  if (!Number.isFinite(n) || n <= min) return min;
  return Math.min(2.0, n);
}

function clamp(v, lo, hi) {
  const n = Number(v);
  if (!Number.isFinite(n)) return lo;
  return Math.max(lo, Math.min(hi, n));
}

export function createAudio() {
  let ctx = null;
  let master = null;
  let dryBus = null;
  let wetSend = null;
  let wetReturn = null;
  let musicBus = null;
  let musicWetBus = null;
  let musicEpochBus = null;
  let ambienceBus = null;
  let analyser = null;
  let data = null;
  let noiseBuf = null;
  let wind = null;
  let fire = null;
  let hum = null;

  let muted = false;
  let loopTimer = 0;
  let cinemaAct = 0;
  let currentMood = 'meadow';
  let scoreStep = 0;
  let nextNoteTime = 0;

  function resumeCtx() {
    if (!ctx || ctx.state !== 'suspended') return;
    try {
      const p = ctx.resume && ctx.resume();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    } catch (e) {}
  }

  function makePanner(pan = 0) {
    const p = clamp(pan, -1, 1);
    if (ctx && typeof ctx.createStereoPanner === 'function') {
      const node = ctx.createStereoPanner();
      if (node.pan) node.pan.value = p;
      return node;
    }
    const fallback = ctx.createGain();
    fallback.gain.value = 1;
    return fallback;
  }

  function routeOutput(inputNode, { wet = 0.25, pan = 0, target = null } = {}) {
    const destDry = target || dryBus || master;
    const destWet = (target && target._wetTarget) ? target._wetTarget : wetSend;
    if (!ctx || !destDry) return inputNode;
    const p = clamp(pan, -1, 1);
    const out = p !== 0 ? makePanner(p) : ctx.createGain();
    if (!out.pan && out.gain) out.gain.value = 1;
    inputNode.connect(out);
    out.connect(destDry);
    const w = clamp(wet, 0, 1);
    if (w > 0.005 && destWet) {
      const sendGain = ctx.createGain();
      sendGain.gain.value = w;
      out.connect(sendGain);
      sendGain.connect(destWet);
      return { tail: out, sendGain };
    }
    return { tail: out, sendGain: null };
  }

  function attachAutoDisconnect(sourceNode, routed) {
    if (!sourceNode || !routed) return;
    sourceNode.onended = () => {
      try { if (routed.tail) routed.tail.disconnect(); } catch (e) {}
      try { if (routed.sendGain) routed.sendGain.disconnect(); } catch (e) {}
    };
  }

  function makeNoise() {
    const sr = Math.max(8000, Number(ctx.sampleRate) || 44100);
    const len = Math.floor(sr * 2);
    const buf = ctx.createBuffer(1, len, sr);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  function loopNoise(type, freq, q, gainVal) {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = safeFreq(freq, 400);
    f.Q.value = Math.max(0.1, q);
    const g = ctx.createGain();
    g.gain.value = Math.max(0, gainVal);
    src.connect(f);
    f.connect(g);
    g.connect(ambienceBus || dryBus || master);
    src.start();
    return { g, f };
  }

  function buildReverbNetwork() {
    dryBus = ctx.createGain();
    dryBus.gain.value = 1.0;
    dryBus.connect(master);

    wetSend = ctx.createGain();
    wetSend.gain.value = 1.0;
    wetReturn = ctx.createGain();
    wetReturn.gain.value = 0.44;
    wetReturn.connect(master);

    if (typeof ctx.createDelay !== 'function') {
      const softLp = ctx.createBiquadFilter();
      softLp.type = 'lowpass';
      softLp.frequency.value = 1750;
      wetSend.connect(softLp);
      softLp.connect(wetReturn);
      return;
    }

    // 输入高通滤除浑浊低频，进入早期反射 + 0.19s / 0.31s 双路交叉反馈低通混响网络
    const preHp = ctx.createBiquadFilter();
    preHp.type = 'highpass';
    preHp.frequency.value = 145;
    preHp.Q.value = 0.65;
    wetSend.connect(preHp);

    const earlyDelay = ctx.createDelay(1.0);
    earlyDelay.delayTime.value = 0.055;
    const earlyLp = ctx.createBiquadFilter();
    earlyLp.type = 'lowpass';
    earlyLp.frequency.value = 2400;
    const earlyGain = ctx.createGain();
    earlyGain.gain.value = 0.32;
    preHp.connect(earlyDelay);
    earlyDelay.connect(earlyLp);
    earlyLp.connect(earlyGain);
    earlyGain.connect(wetReturn);

    const delayL = ctx.createDelay(1.0);
    delayL.delayTime.value = 0.19;
    const lpL = ctx.createBiquadFilter();
    lpL.type = 'lowpass';
    lpL.frequency.value = 1750;
    lpL.Q.value = 0.6;
    const fbL = ctx.createGain();
    fbL.gain.value = 0.4;
    const panL = makePanner(-0.68);

    const delayR = ctx.createDelay(1.0);
    delayR.delayTime.value = 0.31;
    const lpR = ctx.createBiquadFilter();
    lpR.type = 'lowpass';
    lpR.frequency.value = 1750;
    lpR.Q.value = 0.6;
    const fbR = ctx.createGain();
    fbR.gain.value = 0.38;
    const panR = makePanner(0.68);

    preHp.connect(delayL);
    preHp.connect(delayR);

    delayL.connect(lpL);
    lpL.connect(panL);
    panL.connect(wetReturn);
    lpL.connect(fbL);
    fbL.connect(delayR);

    delayR.connect(lpR);
    lpR.connect(panR);
    panR.connect(wetReturn);
    lpR.connect(fbR);
    fbR.connect(delayL);
  }

  function rotateEpochBus(fadeDur = 0.42) {
    if (!ctx || !musicBus) return null;
    const now = Math.max(0, Number(ctx.currentTime) || 0);
    if (musicEpochBus) {
      const oldDry = musicEpochBus;
      const oldWet = musicEpochBus._wetTarget;
      const tc = Math.max(0.04, fadeDur * 0.28);
      try { oldDry.gain.setTargetAtTime(0.0001, now, tc); } catch (e) {}
      try { if (oldWet) oldWet.gain.setTargetAtTime(0.0001, now, tc); } catch (e) {}
      if (typeof setTimeout === 'function') {
        const timer = setTimeout(() => {
          try { oldDry.disconnect(); } catch (e) {}
          try { if (oldWet) oldWet.disconnect(); } catch (e) {}
        }, Math.ceil((fadeDur + 0.6) * 1000));
        if (timer && typeof timer.unref === 'function') timer.unref();
      }
    }
    const freshDry = ctx.createGain();
    freshDry.gain.setValueAtTime(0.0001, now);
    freshDry.gain.setTargetAtTime(1.0, now, 0.06);
    freshDry.connect(musicBus);

    if (musicWetBus) {
      const freshWet = ctx.createGain();
      freshWet.gain.setValueAtTime(0.0001, now);
      freshWet.gain.setTargetAtTime(1.0, now, 0.06);
      freshWet.connect(musicWetBus);
      freshDry._wetTarget = freshWet;
    }
    musicEpochBus = freshDry;
    return freshDry;
  }

  function init() {
    if (ctx) {
      resumeCtx();
      return;
    }
    const win = typeof window !== 'undefined' ? window : globalThis;
    const AC = win && (win.AudioContext || win.webkitAudioContext);
    if (!AC) return;
    try {
      ctx = new AC();
    } catch (e) {
      ctx = null;
      return;
    }

    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.58;

    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 16;
    comp.ratio.value = 4.5;
    comp.attack.value = 0.004;
    comp.release.value = 0.22;

    analyser = ctx.createAnalyser();
    analyser.fftSize = 1024;
    data = new Float32Array(analyser.fftSize);

    master.connect(comp);
    comp.connect(analyser);
    analyser.connect(ctx.destination);

    buildReverbNetwork();

    ambienceBus = ctx.createGain();
    ambienceBus.gain.value = 1.0;
    ambienceBus.connect(dryBus);

    musicBus = ctx.createGain();
    musicBus.gain.value = 0.82;
    musicBus.connect(dryBus);

    musicWetBus = ctx.createGain();
    musicWetBus.gain.value = 0.82;
    musicWetBus.connect(wetSend);
    rotateEpochBus(0.1);

    noiseBuf = makeNoise();
    wind = loopNoise('bandpass', 420, 0.5, 0.026);
    fire = loopNoise('lowpass', 260, 0.7, 0.035);

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = 58;
    hum = ctx.createGain();
    hum.gain.value = 0.02;
    osc.connect(hum);
    hum.connect(ambienceBus);
    osc.start();

    resumeCtx();
    loopTimer = 0;
    scoreStep = 0;
    nextNoteTime = (Number(ctx.currentTime) || 0) + 0.04;
  }

  function resolveStartTime(when = 0, absTime = null) {
    const now = Math.max(0, Number(ctx.currentTime) || 0);
    if (absTime !== null && Number.isFinite(Number(absTime))) {
      return Math.max(now, Number(absTime) + Math.max(0, Number(when) || 0));
    }
    return now + Math.max(0, Number(when) || 0);
  }

  function tone({
    freq = 440,
    end = freq,
    dur = 0.2,
    type = 'sine',
    gain = 0.1,
    when = 0,
    absTime = null,
    attack = 0.01,
    detune = 0,
    wet = 0.22,
    pan = 0,
    filterFreq = 0,
    filterEnd = 0,
    filterQ = 0.8,
    target = null,
  } = {}) {
    if (!ctx) return;
    const t0 = resolveStartTime(when, absTime);
    const d = Math.max(0.018, Number(dur) || 0.2);
    const atk = clamp(attack, 0.002, d * 0.75);
    const f0 = safeFreq(freq, 440);
    const f1 = safeFreq(end, f0);
    const pk = safeGain(gain, 0.00015);

    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, t0);
    if (Math.abs(f1 - f0) > 0.05) {
      o.frequency.exponentialRampToValueAtTime(f1, t0 + d);
    }
    if (detune && Number.isFinite(Number(detune)) && o.detune) {
      o.detune.value = Number(detune);
    }

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.00008, t0);
    g.gain.exponentialRampToValueAtTime(pk, t0 + atk);
    g.gain.exponentialRampToValueAtTime(0.00008, t0 + d);

    if (filterFreq > 20) {
      const flt = ctx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.Q.value = clamp(filterQ, 0.2, 12);
      const ff0 = safeFreq(filterFreq, 1800);
      flt.frequency.setValueAtTime(ff0, t0);
      if (filterEnd > 20 && Math.abs(filterEnd - ff0) > 1) {
        flt.frequency.exponentialRampToValueAtTime(safeFreq(filterEnd, ff0), t0 + d);
      }
      o.connect(flt);
      flt.connect(g);
    } else {
      o.connect(g);
    }

    const routed = routeOutput(g, { wet, pan, target });
    attachAutoDisconnect(o, routed);
    o.start(t0);
    o.stop(t0 + d + 0.05);
  }

  function noise({
    dur = 0.15,
    type = 'bandpass',
    freq = 800,
    endFreq = freq,
    q = 1,
    gain = 0.12,
    when = 0,
    absTime = null,
    attack = 0.008,
    wet = 0.16,
    pan = 0,
    target = null,
  } = {}) {
    if (!ctx || !noiseBuf) return;
    const t0 = resolveStartTime(when, absTime);
    const d = Math.max(0.015, Number(dur) || 0.15);
    const atk = clamp(attack, 0.002, d * 0.75);
    const f0 = safeFreq(freq, 800);
    const f1 = safeFreq(endFreq, f0);
    const pk = safeGain(gain, 0.00015);

    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;

    const f = ctx.createBiquadFilter();
    f.type = type;
    f.Q.value = clamp(q, 0.1, 18);
    f.frequency.setValueAtTime(f0, t0);
    if (Math.abs(f1 - f0) > 0.5) {
      f.frequency.exponentialRampToValueAtTime(f1, t0 + d);
    }

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.00008, t0);
    g.gain.exponentialRampToValueAtTime(pk, t0 + atk);
    g.gain.exponentialRampToValueAtTime(0.00008, t0 + d);

    src.connect(f);
    f.connect(g);
    const routed = routeOutput(g, { wet, pan, target });
    attachAutoDisconnect(src, routed);
    src.start(t0, Math.random() * 1.4);
    src.stop(t0 + d + 0.05);
  }

  // 器乐合成基元 1：竖琴拨弦（带琴弦高频自然阻尼包络与立体声声像）
  function harpPluck(freq, {
    dur = 0.85,
    gain = 0.055,
    when = 0,
    absTime = null,
    wet = 0.58,
    pan = null,
    target = null,
  } = {}) {
    if (!ctx) return;
    const f = safeFreq(freq, 330);
    const autoPan = pan !== null ? pan : clamp(((f - 260) / 520) * 0.45, -0.42, 0.42);
    tone({
      freq: f,
      dur,
      type: 'triangle',
      gain,
      when,
      absTime,
      attack: 0.006,
      filterFreq: Math.min(7200, f * 4.4),
      filterEnd: Math.max(180, f * 1.35),
      filterQ: 0.85,
      wet,
      pan: autoPan,
      target,
    });
    tone({
      freq: f * 2,
      dur: dur * 0.48,
      type: 'sine',
      gain: gain * 0.34,
      when: when + 0.003,
      absTime,
      attack: 0.005,
      wet: wet * 1.05,
      pan: autoPan,
      target,
    });
    tone({
      freq: f * 3,
      dur: Math.min(0.14, dur * 0.2),
      type: 'sine',
      gain: gain * 0.14,
      when: when + 0.002,
      absTime,
      attack: 0.003,
      wet: wet * 0.8,
      pan: autoPan,
      target,
    });
  }

  // 器乐合成基元 2：钢片琴 / 钟琴（Celesta）清澈泛音列
  function celestaNote(freq, {
    dur = 0.72,
    gain = 0.058,
    when = 0,
    absTime = null,
    wet = 0.66,
    pan = 0.12,
    target = null,
  } = {}) {
    if (!ctx) return;
    const f = safeFreq(freq, 523.25);
    tone({
      freq: f,
      dur,
      type: 'sine',
      gain,
      when,
      absTime,
      attack: 0.005,
      wet,
      pan,
      target,
    });
    tone({
      freq: f * 2,
      dur: dur * 0.52,
      type: 'sine',
      gain: gain * 0.32,
      when: when + 0.004,
      absTime,
      attack: 0.004,
      wet: Math.min(0.9, wet + 0.08),
      pan: -pan * 0.6,
      target,
    });
    tone({
      freq: f * 3.01,
      dur: Math.min(0.11, dur * 0.18),
      type: 'triangle',
      gain: gain * 0.16,
      when,
      absTime,
      attack: 0.003,
      wet: wet * 0.8,
      pan,
      target,
    });
  }

  // 器乐合成基元 3：温暖弦乐 / 木管铺底（双振荡器微失谐 + 柔顺低通呼吸）
  function warmPad(freqs, {
    dur = 1.9,
    gain = 0.026,
    when = 0,
    absTime = null,
    wet = 0.72,
    cutoff = 1080,
    target = null,
  } = {}) {
    if (!ctx || !Array.isArray(freqs)) return;
    const count = Math.max(1, freqs.length);
    const perVoice = gain / Math.sqrt(count);
    freqs.forEach((rawF, idx) => {
      const f = safeFreq(rawF, 261.63);
      const pan = count > 1 ? ((idx / (count - 1)) * 2 - 1) * 0.48 : 0;
      tone({
        freq: f,
        dur,
        type: 'sawtooth',
        detune: -6,
        gain: perVoice * 0.72,
        when,
        absTime,
        attack: Math.min(0.42, dur * 0.28),
        filterFreq: cutoff,
        filterEnd: Math.max(260, cutoff * 0.52),
        filterQ: 0.75,
        wet,
        pan,
        target,
      });
      tone({
        freq: f,
        dur,
        type: 'triangle',
        detune: 6,
        gain: perVoice * 0.85,
        when: when + 0.012,
        absTime,
        attack: Math.min(0.45, dur * 0.3),
        filterFreq: cutoff * 1.15,
        filterEnd: Math.max(280, cutoff * 0.6),
        filterQ: 0.65,
        wet,
        pan: -pan * 0.5,
        target,
      });
    });
  }

  // 器乐合成基元 4：大提琴长音 / 紧凑低音脉冲
  function bassVoice(freq, {
    dur = 0.45,
    gain = 0.055,
    when = 0,
    absTime = null,
    staccato = false,
    wet = 0.24,
    target = null,
  } = {}) {
    if (!ctx) return;
    const f = safeFreq(freq, 65.41);
    tone({
      freq: f,
      dur,
      type: 'sawtooth',
      gain: gain * 0.78,
      when,
      absTime,
      attack: staccato ? 0.008 : 0.14,
      filterFreq: staccato ? 640 : 340,
      filterEnd: staccato ? 190 : 220,
      filterQ: staccato ? 1.35 : 0.8,
      wet,
      pan: -0.08,
      target,
    });
    tone({
      freq: f,
      dur: dur * 0.95,
      type: 'sine',
      gain: gain * 0.75,
      when,
      absTime,
      attack: staccato ? 0.007 : 0.12,
      wet: wet * 0.5,
      pan: 0,
      target,
    });
  }

  // 器乐合成基元 5：圆号 / 黄铜管五度音程
  function brassVoice(freqs, {
    dur = 0.75,
    gain = 0.038,
    when = 0,
    absTime = null,
    wet = 0.52,
    target = null,
  } = {}) {
    if (!ctx || !Array.isArray(freqs)) return;
    freqs.forEach((rawF, idx) => {
      const f = safeFreq(rawF, 130.81);
      const pan = (idx % 2 === 0 ? -1 : 1) * 0.26;
      tone({
        freq: f * 0.988,
        end: f,
        dur,
        type: 'sawtooth',
        detune: -4,
        gain,
        when,
        absTime,
        attack: Math.min(0.085, dur * 0.25),
        filterFreq: 1320,
        filterEnd: 540,
        filterQ: 1.25,
        wet,
        pan,
        target,
      });
      tone({
        freq: f,
        dur,
        type: 'triangle',
        detune: 5,
        gain: gain * 0.75,
        when: when + 0.008,
        absTime,
        attack: Math.min(0.09, dur * 0.26),
        wet,
        pan: -pan * 0.6,
        target,
      });
    });
  }

  // 器乐合成基元 6：工坊红木马林巴木琴
  function marimbaNote(freq, {
    dur = 0.34,
    gain = 0.045,
    when = 0,
    absTime = null,
    wet = 0.44,
    pan = 0,
    detune = 0,
    target = null,
  } = {}) {
    if (!ctx) return;
    const f = safeFreq(freq, 440);
    tone({
      freq: f,
      dur,
      type: 'sine',
      detune,
      gain,
      when,
      absTime,
      attack: 0.005,
      wet,
      pan,
      target,
    });
    tone({
      freq: f * 3.98,
      dur: Math.min(0.075, dur * 0.24),
      type: 'sine',
      detune,
      gain: gain * 0.26,
      when,
      absTime,
      attack: 0.003,
      wet: wet * 0.8,
      pan,
      target,
    });
  }

  function getCinemaStepDur(act) {
    if (act === 1) return 0.28;
    if (act === 2) return 0.24;
    if (act === 3) return 0.19;
    if (act === 4) return 0.27;
    return 0.5;
  }

  function getMoodStepDur(mood) {
    if (mood === 'meadow') return 0.85;
    if (mood === 'voyage') return 0.74;
    if (mood === 'boss') return 0.52;
    if (mood === 'forge') return 0.68;
    return 1.0;
  }

  function scheduleCinemaStep(act, step, t) {
    const bus = musicEpochBus || musicBus || dryBus;
    if (!bus) return;

    if (act === 1) {
      const cycle = step % 32;
      const bar = Math.floor(cycle / 8);
      const sub = cycle % 8;
      if (sub === 0) {
        bassVoice(ACT1_BASS[bar], { dur: 2.35, gain: 0.048, absTime: t, staccato: false, wet: 0.34, target: bus });
        warmPad([ACT1_BASS[bar] * 2, ACT1_HARP[bar][2]], { dur: 2.2, gain: 0.02, absTime: t, cutoff: 680, wet: 0.68, target: bus });
        noise({
          dur: 2.1,
          type: 'bandpass',
          freq: bar % 2 === 0 ? 310 : 480,
          endFreq: bar % 2 === 0 ? 520 : 280,
          q: 0.85,
          gain: 0.018,
          absTime: t,
          attack: 0.65,
          wet: 0.6,
          pan: bar % 2 === 0 ? -0.45 : 0.45,
          target: bus,
        });
      }
      harpPluck(ACT1_HARP[bar][sub], {
        dur: 0.92,
        gain: sub === 0 || sub === 4 ? 0.044 : 0.032,
        absTime: t,
        wet: 0.64,
        target: bus,
      });
      for (let i = 0; i < ACT1_CELESTA.length; i++) {
        if (ACT1_CELESTA[i].step === cycle) {
          celestaNote(ACT1_CELESTA[i].freq, { dur: 1.15, gain: 0.038, absTime: t, wet: 0.75, pan: 0.25, target: bus });
        }
      }
      return;
    }

    if (act === 2) {
      const cycle = step % 32;
      const bar = Math.floor(cycle / 8);
      const sub = cycle % 8;
      if (sub === 0) {
        bassVoice(ACT2_BASS[bar], { dur: 1.95, gain: 0.042, absTime: t, staccato: false, wet: 0.3, target: bus });
        warmPad(ACT2_PADS[bar], { dur: 1.98, gain: 0.032, absTime: t, cutoff: 1350, wet: 0.74, target: bus });
      }
      harpPluck(ACT2_HARP[bar][sub], {
        dur: 0.76,
        gain: sub % 2 === 0 ? 0.036 : 0.026,
        absTime: t,
        wet: 0.62,
        target: bus,
      });
      const melFreq = ACT2_MELODY[cycle];
      if (melFreq) {
        celestaNote(melFreq, { dur: 0.88, gain: 0.052, absTime: t, wet: 0.72, pan: 0.18, target: bus });
      }
      return;
    }

    if (act === 3) {
      const cycle = step % 32;
      const bar = Math.floor(cycle / 8);
      const sub = cycle % 8;
      const accent = sub === 0 || sub === 3 || sub === 6;
      bassVoice(ACT3_OSTINATO[bar][sub], {
        dur: 0.17,
        gain: accent ? 0.058 : 0.038,
        absTime: t,
        staccato: true,
        wet: 0.2,
        target: bus,
      });
      if (accent) {
        noise({
          dur: 0.028,
          type: 'bandpass',
          freq: sub === 0 ? 1950 : 1480,
          q: 3.6,
          gain: 0.015,
          absTime: t,
          attack: 0.003,
          wet: 0.22,
          pan: sub === 3 ? -0.35 : 0.35,
          target: bus,
        });
      }
      const brassChord = ACT3_BRASS[cycle];
      if (brassChord) {
        brassVoice(brassChord, {
          dur: cycle % 8 === 0 ? 0.92 : 0.42,
          gain: 0.036,
          absTime: t,
          wet: 0.54,
          target: bus,
        });
      }
      return;
    }

    if (act === 4) {
      // 3/4 拍田园华尔兹：每小节 6 个八分音符细分（0, 2, 4 对应第 1, 2, 3 拍）
      const cycle = step % 48;
      const barIdx = Math.floor(cycle / 6);
      const sub = cycle % 6;
      const barData = ACT4_BARS[barIdx];
      if (sub === 0) {
        harpPluck(barData.bass, { dur: 1.5, gain: 0.046, absTime: t, wet: 0.62, pan: -0.25, target: bus });
        warmPad([barData.bass * 2, barData.chord[1]], {
          dur: 1.58,
          gain: barIdx === 7 ? 0.03 : 0.022,
          absTime: t,
          cutoff: 1120,
          wet: 0.72,
          target: bus,
        });
      } else if (sub === 2 || sub === 4) {
        barData.chord.forEach((cf, idx) => {
          harpPluck(cf, {
            dur: 0.68,
            gain: sub === 2 ? 0.026 : 0.022,
            when: idx * 0.018,
            absTime: t,
            wet: 0.62,
            target: bus,
          });
        });
      }
      for (let i = 0; i < barData.mel.length; i++) {
        if (barData.mel[i][0] === sub) {
          celestaNote(barData.mel[i][1], {
            dur: barIdx === 7 && sub === 4 ? 1.45 : 0.86,
            gain: 0.048,
            absTime: t,
            wet: 0.72,
            pan: 0.16,
            target: bus,
          });
        }
      }
    }
  }

  function scheduleMoodStep(mood, step, t) {
    const bus = musicEpochBus || musicBus || dryBus;
    if (!bus || mood === 'silent') return;

    if (mood === 'meadow') {
      const sub = step % 8;
      const phrase = Math.floor(step / 8) % MEADOW_MOTIFS.length;
      const motif = MEADOW_MOTIFS[phrase];
      if (sub === 0) {
        harpPluck(motif[0], { dur: 1.5, gain: 0.022, absTime: t, wet: 0.74, target: bus });
      } else if (sub === 1) {
        harpPluck(motif[1], { dur: 1.4, gain: 0.02, absTime: t, wet: 0.74, target: bus });
      } else if (sub === 2) {
        celestaNote(motif[2], { dur: 1.6, gain: 0.018, absTime: t, wet: 0.78, pan: 0.25, target: bus });
      }
      return;
    }

    if (mood === 'voyage') {
      const sub = step % 8;
      const phrase = Math.floor(step / 8) % VOYAGE_MOTIFS.length;
      const motif = VOYAGE_MOTIFS[phrase];
      if (sub === 0) {
        warmPad([motif[0], motif[1]], { dur: 2.6, gain: 0.015, absTime: t, cutoff: 960, wet: 0.78, target: bus });
      } else if (sub === 2) {
        harpPluck(motif[2], { dur: 1.35, gain: 0.02, absTime: t, wet: 0.75, pan: -0.25, target: bus });
      } else if (sub === 3) {
        celestaNote(motif[3], { dur: 1.5, gain: 0.017, absTime: t, wet: 0.8, pan: 0.28, target: bus });
      }
      return;
    }

    if (mood === 'boss') {
      const sub = step % 4;
      if (sub === 0) {
        // 低沉双跳心跳脉冲
        tone({ freq: 58, end: 41, dur: 0.16, type: 'sine', gain: 0.046, absTime: t, attack: 0.012, wet: 0.18, target: bus });
        tone({ freq: 65, end: 45, dur: 0.15, type: 'triangle', gain: 0.032, when: 0.2, absTime: t, attack: 0.012, filterFreq: 180, wet: 0.2, target: bus });
      } else if (sub === 2 && Math.floor(step / 4) % 2 === 1) {
        warmPad([130.81, 196.0, 277.18], { dur: 1.15, gain: 0.014, absTime: t, cutoff: 620, wet: 0.65, target: bus });
      }
      return;
    }

    if (mood === 'forge') {
      const sub = step % 8;
      const phrase = Math.floor(step / 8) % FORGE_MOTIFS.length;
      const motif = FORGE_MOTIFS[phrase];
      if (sub === 0) {
        marimbaNote(motif[0], { dur: 0.52, gain: 0.024, absTime: t, wet: 0.55, pan: -0.2, target: bus });
      } else if (sub === 2) {
        marimbaNote(motif[1], { dur: 0.56, gain: 0.022, absTime: t, wet: 0.58, pan: 0.2, target: bus });
      } else if (sub === 4 && phrase % 2 === 0) {
        marimbaNote(motif[1] * 1.5, { dur: 0.48, gain: 0.015, absTime: t, wet: 0.64, pan: 0.1, target: bus });
      }
    }
  }

  function pumpScore() {
    if (!ctx || muted || ctx.state === 'closed') return;
    if (cinemaAct === 0 && currentMood === 'silent') return;

    const now = Math.max(0, Number(ctx.currentTime) || 0);
    if (!Number.isFinite(nextNoteTime) || nextNoteTime < now - 0.14) {
      nextNoteTime = now + 0.025;
    }

    const lookahead = 0.22;
    let guard = 0;
    while (nextNoteTime < now + lookahead && guard < 8) {
      if (cinemaAct >= 1 && cinemaAct <= 4) {
        scheduleCinemaStep(cinemaAct, scoreStep, nextNoteTime);
        nextNoteTime += getCinemaStepDur(cinemaAct);
      } else {
        scheduleMoodStep(currentMood, scoreStep, nextNoteTime);
        nextNoteTime += getMoodStepDur(currentMood);
      }
      scoreStep += 1;
      guard += 1;
    }
  }

  function setCinemaAct(actNum = 0) {
    const raw = Math.floor(Number(actNum) || 0);
    const next = raw >= 1 && raw <= 4 ? raw : 0;
    if (next === cinemaAct) {
      if (ctx && next > 0) pumpScore();
      return;
    }
    cinemaAct = next;
    scoreStep = 0;
    if (ctx) {
      resumeCtx();
      rotateEpochBus(0.45);
      nextNoteTime = (Number(ctx.currentTime) || 0) + 0.025;
      pumpScore();
    }
  }

  function setMood(mood = 'meadow') {
    const nextMood = typeof mood === 'string' && VALID_MOODS.has(mood)
      ? mood
      : (mood === null || mood === false ? 'silent' : 'meadow');
    if (nextMood === currentMood) {
      if (ctx && cinemaAct === 0) pumpScore();
      return;
    }
    currentMood = nextMood;
    if (cinemaAct === 0) {
      scoreStep = 0;
      if (ctx) {
        rotateEpochBus(0.5);
        nextNoteTime = (Number(ctx.currentTime) || 0) + 0.04;
        pumpScore();
      }
    }
  }

  function setLoop(flying, finale, fireLevel, humLevel) {
    if (!ctx) return;
    const now = Math.max(0, Number(ctx.currentTime) || 0);
    const stormBoost = cinemaAct === 1 ? 0.022 : 0;
    const windTarget = (flying ? 0.082 : (finale ? 0.038 : 0.024)) + stormBoost;
    if (wind) {
      wind.g.gain.setTargetAtTime(Math.max(0, windTarget), now, 0.28);
      const wf = cinemaAct === 1 ? 490 : (flying ? 520 : 420);
      wind.f.frequency.setTargetAtTime(safeFreq(wf, 420), now, 0.35);
    }
    const safeFire = clamp(fireLevel, 0, 0.4);
    const safeHum = clamp(cinemaAct >= 2 ? humLevel * 0.7 : humLevel, 0, 0.3);
    if (fire) fire.g.gain.setTargetAtTime(safeFire, now, 0.35);
    if (hum) hum.gain.setTargetAtTime(safeHum, now, 0.35);
  }

  function update(dt, opts = {}) {
    if (!ctx) return;
    const o = opts || {};
    if (o.cinemaAct !== undefined && o.cinemaAct !== cinemaAct) {
      setCinemaAct(o.cinemaAct);
    }
    if (typeof o.mood === 'string' && o.mood !== currentMood) {
      setMood(o.mood);
    }
    pumpScore();

    const safeDt = Number.isFinite(Number(dt)) ? clamp(dt, 0, 0.5) : 0.016;
    loopTimer -= safeDt;
    if (loopTimer > 0) return;
    loopTimer = 0.18;
    setLoop(!!o.flying, !!o.finale, o.fire ?? 0.035, o.hum ?? 0.02);
  }

  function setMuted(m) {
    muted = !!m;
    if (ctx && master) {
      const now = Math.max(0, Number(ctx.currentTime) || 0);
      master.gain.setTargetAtTime(muted ? 0 : 0.58, now, 0.022);
      if (muted && musicEpochBus) {
        rotateEpochBus(0.08);
      } else if (!muted) {
        resumeCtx();
        nextNoteTime = now + 0.04;
        pumpScore();
      }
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
    init,
    update,
    setMuted,
    setCinemaAct,
    setMood,
    rms,
    state() {
      return {
        state: ctx ? ctx.state : 'none',
        muted,
        sampleRate: ctx ? ctx.sampleRate : 0,
        cinemaAct,
        mood: currentMood,
      };
    },
    isReady() {
      return !!ctx;
    },

    // 精修 UI 微触感：温润木铜轻触 + 泛音空气感
    ui() {
      tone({ freq: 720, end: 960, dur: 0.085, type: 'triangle', gain: 0.068, attack: 0.004, wet: 0.24 });
      tone({ freq: 1440, end: 1680, dur: 0.055, type: 'sine', gain: 0.022, when: 0.006, attack: 0.003, wet: 0.3 });
      noise({ dur: 0.018, type: 'bandpass', freq: 2200, q: 3.2, gain: 0.018, attack: 0.002, wet: 0.1 });
    },

    // 炉温旋钮滴答声：T=0.1 清冷晶脆 -> T=0.7 暖黄铜 -> T=1.8 炽热嗡鸣
    dialTick(temp = 0.7) {
      const k = clamp(((Number(temp) || 0.7) - 0.1) / 1.7, 0, 1);
      const baseFreq = 1280 - k * 820;
      const endFreq = baseFreq * (k > 0.72 ? 0.86 : 1.08);
      tone({
        freq: baseFreq,
        end: endFreq,
        dur: 0.065 + k * 0.04,
        type: k > 0.72 ? 'sawtooth' : (k < 0.25 ? 'sine' : 'triangle'),
        gain: k > 0.72 ? 0.042 : 0.055,
        attack: 0.004,
        filterFreq: k > 0.72 ? 1400 : 0,
        wet: k < 0.25 ? 0.36 : 0.18,
      });
      if (k < 0.25) {
        tone({ freq: baseFreq * 1.5, end: baseFreq * 1.52, dur: 0.07, type: 'sine', gain: 0.026, when: 0.012, attack: 0.004, wet: 0.42 });
      } else if (k > 0.72) {
        noise({ dur: 0.055, type: 'bandpass', freq: 680 + k * 420, q: 2.2, gain: 0.048, attack: 0.004, wet: 0.15 });
      }
    },

    // 转向时的木质与黄铜齿轮轻咔哒声
    gearTick(dir = 1) {
      const hi = (Number(dir) || 0) >= 0;
      noise({ dur: 0.026, type: 'bandpass', freq: hi ? 1580 : 1320, endFreq: hi ? 980 : 820, q: 3.4, gain: 0.032, attack: 0.003, wet: 0.12 });
      tone({ freq: hi ? 640 : 540, end: hi ? 440 : 370, dur: 0.034, type: 'triangle', gain: 0.024, attack: 0.003, wet: 0.14 });
    },

    // 吃字词元吞咽：酥脆咬合声 + 逐词递增的五声钢片琴泛音
    munch(tokenIndex = 0) {
      const idx = Math.max(0, Math.floor(Number(tokenIndex) || 0)) % PENTATONIC.length;
      const note = PENTATONIC[idx];
      noise({ dur: 0.14, type: 'bandpass', freq: 1220, endFreq: 420, q: 1.35, gain: 0.17, wet: 0.14 });
      tone({ freq: 245, end: 118, dur: 0.14, type: 'triangle', gain: 0.105, wet: 0.12 });
      celestaNote(note, { dur: 0.3, gain: 0.082, when: 0.055, wet: 0.52, pan: ((idx % 4) - 1.5) * 0.16 });
      tone({ freq: note * 1.5, dur: 0.18, type: 'triangle', gain: 0.032, when: 0.08, attack: 0.006, wet: 0.56 });
    },

    wrong() {
      tone({ freq: 190, end: 72, dur: 0.46, type: 'triangle', gain: 0.19, wet: 0.2 });
      tone({ freq: 140, end: 58, dur: 0.52, type: 'sawtooth', gain: 0.068, when: 0.04, filterFreq: 520, filterEnd: 180, wet: 0.22 });
      noise({ dur: 0.3, type: 'lowpass', freq: 420, endFreq: 180, gain: 0.15, wet: 0.16 });
    },

    reset() {
      noise({ dur: 0.34, type: 'bandpass', freq: 1040, endFreq: 280, q: 1.15, gain: 0.14, wet: 0.24 });
      tone({ freq: 460, end: 245, dur: 0.26, type: 'sine', gain: 0.052, wet: 0.28 });
    },

    chime() {
      celestaNote(659.25, { dur: 0.34, gain: 0.082, when: 0, wet: 0.62, pan: -0.15 });
      celestaNote(987.77, { dur: 0.44, gain: 0.072, when: 0.09, wet: 0.66, pan: 0.15 });
      celestaNote(1318.51, { dur: 0.48, gain: 0.048, when: 0.18, wet: 0.7, pan: 0.25 });
    },

    leak() {
      tone({ freq: 520, end: 260, dur: 0.16, type: 'triangle', gain: 0.115, wet: 0.2 });
      tone({ freq: 420, end: 200, dur: 0.18, type: 'triangle', gain: 0.095, when: 0.13, wet: 0.22 });
      noise({ dur: 0.07, type: 'highpass', freq: 1650, gain: 0.058, when: 0.29, wet: 0.24 });
      noise({ dur: 0.07, type: 'highpass', freq: 1950, gain: 0.048, when: 0.41, wet: 0.26 });
    },

    gurgle() {
      tone({ freq: 165, end: 92, dur: 0.22, type: 'sine', gain: 0.135, wet: 0.18 });
      tone({ freq: 215, end: 125, dur: 0.16, type: 'sine', gain: 0.078, when: 0.08, wet: 0.2 });
      noise({ dur: 0.26, type: 'bandpass', freq: 380, endFreq: 200, q: 1.5, gain: 0.088, wet: 0.16 });
      tone({ freq: 132, end: 88, dur: 0.2, type: 'sine', gain: 0.095, when: 0.24, wet: 0.18 });
    },

    // 精修建造落成：厚重机械落锁 + 温暖大九和弦音乐厅混响绽放
    build() {
      noise({ dur: 0.26, type: 'lowpass', freq: 195, endFreq: 88, gain: 0.27, wet: 0.18 });
      tone({ freq: 116, end: 60, dur: 0.28, type: 'sine', gain: 0.21, wet: 0.14 });
      noise({ dur: 0.08, type: 'bandpass', freq: 1560, endFreq: 980, q: 2.4, gain: 0.065, when: 0.02, wet: 0.2 });
      [523.25, 659.25, 783.99, 987.77].forEach((f, i) => {
        harpPluck(f, { dur: 0.62, gain: 0.048, when: 0.065 + i * 0.06, wet: 0.62, pan: (i - 1.5) * 0.22 });
      });
    },

    sparkle() {
      [880, 1174.66, 1567.98, 2093].forEach((f, i) => {
        celestaNote(f, { dur: 0.34, gain: 0.072, when: i * 0.062, wet: 0.68, pan: (i - 1.5) * 0.24 });
      });
      noise({ dur: 0.34, type: 'highpass', freq: 3200, gain: 0.03, wet: 0.45 });
    },

    footstep(alt) {
      tone({ freq: alt ? 82 : 72, end: alt ? 48 : 42, dur: 0.11, type: 'sine', gain: 0.155, wet: 0.08 });
      noise({ dur: 0.07, type: 'lowpass', freq: 320, gain: 0.078, wet: 0.08 });
      tone({ freq: alt ? 1150 : 920, end: alt ? 760 : 640, dur: 0.035, type: 'triangle', gain: 0.024, wet: 0.1 });
    },

    flap() {
      noise({ dur: 0.3, type: 'bandpass', freq: 320, endFreq: 170, q: 0.6, gain: 0.1, wet: 0.22 });
    },

    // 精修起飞升空：涡轮气流包络推进 + 铜管和声铺垫 + 高空钟琴礼赞
    takeoff() {
      noise({ dur: 1.48, type: 'lowpass', freq: 210, endFreq: 1850, q: 0.75, gain: 0.23, attack: 0.16, wet: 0.38 });
      tone({ freq: 72, end: 261.63, dur: 1.42, type: 'sawtooth', gain: 0.065, attack: 0.12, filterFreq: 420, filterEnd: 1450, wet: 0.42 });
      tone({ freq: 108, end: 392.0, dur: 1.32, type: 'triangle', gain: 0.058, when: 0.05, attack: 0.12, wet: 0.46 });
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        celestaNote(f, { dur: 0.54, gain: 0.058, when: 1.04 + i * 0.075, wet: 0.7, pan: (i - 1.5) * 0.25 });
      });
    },

    // 精修正确通关：温暖弦乐和弦托底 + 竖琴与钢片琴上行凯旋泛音
    ringGood() {
      warmPad([261.63, 329.63, 392.0], { dur: 1.1, gain: 0.032, when: 0.04, cutoff: 1280, wet: 0.68 });
      [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((f, i) => {
        harpPluck(f, { dur: 0.65, gain: 0.055, when: i * 0.088, wet: 0.64, pan: (i - 2) * 0.2 });
        celestaNote(f, { dur: 0.58, gain: 0.068, when: i * 0.088 + 0.014, wet: 0.7, pan: (2 - i) * 0.16 });
      });
      [1567.98, 2093.0, 2637.02].forEach((f, i) => {
        tone({ freq: f, dur: 0.34, type: 'sine', gain: 0.038, when: 0.56 + i * 0.075, attack: 0.006, wet: 0.74, pan: (i - 1) * 0.3 });
      });
      noise({ dur: 0.72, type: 'highpass', freq: 2700, gain: 0.032, when: 0.1, attack: 0.18, wet: 0.55 });
    },

    // 精修失误反馈：低沉木管铜管下行叹息（带低通滤波收拢，不刺耳）
    ringBad() {
      [329.63, 293.66, 246.94].forEach((f, i) => {
        tone({
          freq: f,
          end: f * 0.84,
          dur: 0.32,
          type: 'triangle',
          gain: 0.11,
          when: i * 0.125,
          filterFreq: 980,
          filterEnd: 260,
          wet: 0.28,
        });
        tone({
          freq: f * 1.008,
          end: f * 0.82,
          dur: 0.32,
          type: 'sawtooth',
          gain: 0.038,
          when: i * 0.125,
          filterFreq: 760,
          filterEnd: 210,
          wet: 0.28,
        });
      });
      noise({ dur: 0.42, type: 'lowpass', freq: 420, endFreq: 155, gain: 0.13, when: 0.08, wet: 0.2 });
    },

    wingFail() {
      noise({ dur: 0.22, type: 'bandpass', freq: 380, endFreq: 140, q: 0.8, gain: 0.1, wet: 0.16 });
      tone({ freq: 160, end: 90, dur: 0.24, type: 'sawtooth', gain: 0.048, filterFreq: 520, filterEnd: 180, wet: 0.18 });
    },

    aurora() {
      const notes = [392, 493.88, 587.33, 783.99, 987.77, 1174.66, 1567.98, 1975.53];
      notes.forEach((f, i) => {
        tone({ freq: f, dur: 1.4, type: 'sine', gain: 0.06, when: i * 0.24, attack: 0.08, wet: 0.74, pan: ((i % 4) - 1.5) * 0.28 });
        tone({ freq: f * 0.5, dur: 1.6, type: 'triangle', gain: 0.028, when: i * 0.24 + 0.05, attack: 0.08, wet: 0.72 });
        tone({ freq: f, dur: 1.2, type: 'sine', gain: 0.024, when: i * 0.24 + 0.33, attack: 0.08, wet: 0.78 });
      });
    },

    crackle() {
      noise({
        dur: 0.03 + Math.random() * 0.03,
        type: 'highpass',
        freq: 1100 + Math.random() * 1200,
        gain: 0.034 + Math.random() * 0.024,
        wet: 0.12,
      });
    },

    // 新增拟音 1：清脆高压电弧噼啪声 + 滚滚低频远雷混响包络
    lightning() {
      [0, 0.028, 0.065].forEach((tOff, i) => {
        noise({
          dur: 0.045 + i * 0.015,
          type: 'highpass',
          freq: 2300 + i * 450,
          q: 2.4,
          gain: 0.14 - i * 0.025,
          when: tOff,
          attack: 0.002,
          wet: 0.32,
          pan: (i - 1) * 0.45,
        });
      });
      tone({
        freq: 2400,
        end: 175,
        dur: 0.085,
        type: 'sawtooth',
        gain: 0.09,
        attack: 0.002,
        filterFreq: 3600,
        filterEnd: 340,
        wet: 0.35,
      });
      tone({ freq: 104, end: 36, dur: 0.55, type: 'sine', gain: 0.22, when: 0.035, attack: 0.012, wet: 0.28 });
      noise({
        dur: 0.52,
        type: 'bandpass',
        freq: 340,
        endFreq: 88,
        q: 0.9,
        gain: 0.2,
        when: 0.04,
        attack: 0.018,
        wet: 0.55,
      });
      noise({
        dur: 1.45,
        type: 'lowpass',
        freq: 195,
        endFreq: 68,
        q: 0.75,
        gain: 0.18,
        when: 0.15,
        attack: 0.18,
        wet: 0.74,
        pan: -0.45,
      });
      noise({
        dur: 1.35,
        type: 'lowpass',
        freq: 165,
        endFreq: 62,
        q: 0.7,
        gain: 0.14,
        when: 0.34,
        attack: 0.22,
        wet: 0.76,
        pan: 0.48,
      });
    },

    // 新增拟音 2：饱满温暖的双音程黄铜蒸汽汽笛声 + 柔和蒸汽喷吐尾音
    steamWhistle() {
      noise({ dur: 0.2, type: 'bandpass', freq: 1650, endFreq: 1200, q: 1.5, gain: 0.065, attack: 0.015, wet: 0.35 });
      const chord = [349.23, 440.0, 523.25];
      chord.forEach((f, idx) => {
        const g = idx === 2 ? 0.048 : 0.068;
        const pan = (idx - 1) * 0.24;
        tone({
          freq: f * 0.965,
          end: f,
          dur: 0.98,
          type: 'triangle',
          gain: g,
          when: 0.035,
          attack: 0.085,
          wet: 0.64,
          pan,
        });
        tone({
          freq: f,
          end: f * 0.988,
          dur: 0.94,
          type: 'sawtooth',
          detune: idx === 1 ? 5 : -4,
          gain: g * 0.46,
          when: 0.045,
          attack: 0.095,
          filterFreq: 1380,
          filterEnd: 780,
          filterQ: 1.1,
          wet: 0.62,
          pan: -pan * 0.7,
        });
      });
      noise({
        dur: 0.88,
        type: 'bandpass',
        freq: 940,
        endFreq: 310,
        q: 0.85,
        gain: 0.078,
        when: 0.72,
        attack: 0.14,
        wet: 0.56,
      });
    },

    // 新增拟音 3：精密黄铜齿轮棘轮咬合咔哒 + 气压泄放 + 按 organIdx (0..5) 逐级升高的水晶泛音三和弦
    organInstall(organIdx = 0) {
      const idx = clamp(Math.floor(Number(organIdx) || 0), 0, ORGAN_CHORDS.length - 1);
      [0, 0.042, 0.082, 0.118].forEach((tOff, step) => {
        const cf = 1520 + step * 210 + idx * 55;
        noise({ dur: 0.024, type: 'bandpass', freq: cf, endFreq: cf * 0.72, q: 4.2, gain: 0.046, when: tOff, attack: 0.002, wet: 0.16 });
        tone({ freq: 520 + step * 80, end: 380 + step * 50, dur: 0.03, type: 'triangle', gain: 0.034, when: tOff, attack: 0.002, wet: 0.16 });
      });
      tone({ freq: 142, end: 64, dur: 0.16, type: 'sine', gain: 0.14, when: 0.135, attack: 0.006, wet: 0.18 });
      noise({
        dur: 0.19,
        type: 'bandpass',
        freq: 2450,
        endFreq: 1050,
        q: 1.4,
        gain: 0.062,
        when: 0.14,
        attack: 0.012,
        wet: 0.34,
      });
      const triad = ORGAN_CHORDS[idx];
      triad.forEach((f, cIdx) => {
        const w = 0.175 + cIdx * 0.055;
        celestaNote(f, { dur: 0.74, gain: 0.072, when: w, wet: 0.74, pan: (cIdx - 1) * 0.3 });
        tone({
          freq: f * 2,
          dur: 0.52,
          type: 'sine',
          gain: 0.026,
          when: w + 0.02,
          attack: 0.008,
          wet: 0.78,
          pan: (1 - cIdx) * 0.25,
        });
      });
    },

    // 新增拟音 4：拨动词片线索的古筝与竖琴拨弦音（on=true 随 weight 升调上行泛音；on=false 轻柔木质收音）
    clueToggle(on = true, weight = 0.5) {
      const isOn = !!on;
      const w = clamp(Number.isFinite(Number(weight)) ? Number(weight) : 0.5, 0, 1);
      if (isOn) {
        const deg = Math.min(GUZHENG_SCALE.length - 1, Math.floor(w * GUZHENG_SCALE.length));
        const fine = 1 + (w - 0.5) * 0.04;
        const base = GUZHENG_SCALE[deg] * fine;
        harpPluck(base, { dur: 0.58, gain: 0.068, when: 0, wet: 0.6, pan: (w - 0.5) * 0.5 });
        tone({
          freq: base * 1.5,
          dur: 0.38,
          type: 'sine',
          gain: 0.036,
          when: 0.048,
          attack: 0.005,
          wet: 0.68,
          pan: 0.18,
        });
        tone({
          freq: base * 2,
          dur: 0.34,
          type: 'sine',
          gain: 0.028,
          when: 0.092,
          attack: 0.005,
          wet: 0.72,
          pan: -0.18,
        });
      } else {
        tone({
          freq: 330,
          end: 215,
          dur: 0.13,
          type: 'triangle',
          gain: 0.048,
          attack: 0.005,
          filterFreq: 860,
          filterEnd: 340,
          wet: 0.18,
        });
        noise({
          dur: 0.055,
          type: 'bandpass',
          freq: 720,
          endFreq: 410,
          q: 2.5,
          gain: 0.038,
          attack: 0.004,
          wet: 0.14,
        });
      }
    },

    // 新增拟音 5：夜班 Boss 现身时的低沉黄铜号角滑音 + 故障电流颤音
    bossAlarm() {
      tone({
        freq: 110.0,
        end: 65.41,
        dur: 1.08,
        type: 'sawtooth',
        detune: -6,
        gain: 0.105,
        attack: 0.09,
        filterFreq: 1180,
        filterEnd: 320,
        filterQ: 2.1,
        wet: 0.54,
        pan: -0.2,
      });
      tone({
        freq: 155.56,
        end: 98.0,
        dur: 1.05,
        type: 'sawtooth',
        detune: 7,
        gain: 0.075,
        when: 0.02,
        attack: 0.1,
        filterFreq: 1240,
        filterEnd: 360,
        filterQ: 1.9,
        wet: 0.56,
        pan: 0.2,
      });
      const glitchFreqs = [940, 1380, 680, 1520, 820, 1180];
      glitchFreqs.forEach((gf, idx) => {
        const w = 0.09 + idx * 0.11;
        const p = (idx % 2 === 0 ? -1 : 1) * 0.45;
        tone({
          freq: gf,
          end: gf * 0.78,
          dur: 0.052,
          type: 'square',
          gain: 0.028,
          when: w,
          attack: 0.003,
          filterFreq: 2200,
          wet: 0.3,
          pan: p,
        });
        noise({
          dur: 0.038,
          type: 'bandpass',
          freq: 2500,
          q: 3.4,
          gain: 0.032,
          when: w + 0.01,
          attack: 0.002,
          wet: 0.24,
          pan: -p,
        });
      });
    },

    // 新增拟音 6：六边形验权护盾格挡攻击时的厚重金属钟鸣泛音 + 能量偏转扫频
    shieldBlock() {
      tone({ freq: 158, end: 56, dur: 0.2, type: 'sine', gain: 0.19, attack: 0.004, wet: 0.18 });
      noise({ dur: 0.048, type: 'bandpass', freq: 2250, endFreq: 1300, q: 3.0, gain: 0.095, attack: 0.002, wet: 0.28 });
      const bellModes = [
        { f: 440.0, g: 0.082, d: 0.72 },
        { f: 659.25, g: 0.064, d: 0.64 },
        { f: 1108.73, g: 0.042, d: 0.52 },
        { f: 1760.0, g: 0.028, d: 0.38 },
      ];
      bellModes.forEach((m, i) => {
        tone({
          freq: m.f,
          dur: m.d,
          type: i < 2 ? 'triangle' : 'sine',
          gain: m.g,
          when: 0.006 * i,
          attack: 0.004,
          wet: 0.64,
          pan: (i - 1.5) * 0.22,
        });
      });
      tone({
        freq: 340,
        end: 1620,
        dur: 0.24,
        type: 'sine',
        gain: 0.056,
        when: 0.02,
        attack: 0.015,
        wet: 0.52,
        pan: -0.35,
      });
      tone({
        freq: 1580,
        end: 780,
        dur: 0.22,
        type: 'triangle',
        gain: 0.036,
        when: 0.16,
        attack: 0.015,
        wet: 0.56,
        pan: 0.38,
      });
    },

    // 新增拟音 7：击破夜班故障 Boss 时的激光竖琴上行琶音 + 辉煌大三和弦凯旋礼乐
    bossDefeat() {
      tone({ freq: 230, end: 52, dur: 0.3, type: 'sawtooth', gain: 0.11, filterFreq: 680, filterEnd: 140, wet: 0.25 });
      noise({ dur: 0.28, type: 'highpass', freq: 2600, gain: 0.055, attack: 0.01, wet: 0.48 });

      const laserArp = [261.63, 329.63, 392.0, 493.88, 523.25, 587.33, 659.25, 783.99, 987.77, 1046.5];
      laserArp.forEach((f, i) => {
        const w = 0.06 + i * 0.056;
        const p = -0.6 + (i / (laserArp.length - 1)) * 1.2;
        harpPluck(f, { dur: 0.48, gain: 0.052, when: w, wet: 0.64, pan: p });
        tone({
          freq: f * 1.015,
          end: f,
          dur: 0.18,
          type: 'sawtooth',
          gain: 0.026,
          when: w,
          attack: 0.004,
          filterFreq: f * 5,
          filterEnd: f * 1.4,
          filterQ: 2.2,
          wet: 0.58,
          pan: p,
        });
      });

      brassVoice([130.81, 196.0, 261.63, 329.63, 392.0], {
        dur: 1.28,
        gain: 0.044,
        when: 0.66,
        wet: 0.68,
      });
      warmPad([261.63, 329.63, 392.0, 523.25], {
        dur: 1.45,
        gain: 0.036,
        when: 0.68,
        cutoff: 1550,
        wet: 0.76,
      });
      [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((f, idx) => {
        celestaNote(f, { dur: 0.95, gain: 0.06, when: 0.7 + idx * 0.045, wet: 0.76, pan: (idx - 2) * 0.22 });
      });
    },

    // 新增拟音 8：造物台 30 步微调收敛水滴与木琴音阶（poisoned=true 后半段出现跑调警示）
    forgeTrainStep(step = 0, poisoned = false) {
      const s = clamp(Math.floor(Number(step) || 0), 0, 59);
      const progress = clamp(s / 29, 0, 1);
      const scaleIdx = Math.min(
        FORGE_SCALE.length - 1,
        Math.floor(progress * (FORGE_SCALE.length - 3)) + (s % 3),
      );
      const baseFreq = FORGE_SCALE[scaleIdx];
      const isPoisonAlert = !!poisoned && progress >= 0.48;

      if (!isPoisonAlert) {
        const clarityWet = 0.26 + progress * 0.42;
        marimbaNote(baseFreq, {
          dur: 0.16 + progress * 0.1,
          gain: 0.048,
          wet: clarityWet,
          pan: ((s % 5) - 2) * 0.16,
        });
        // 水滴微上滑质感
        tone({
          freq: baseFreq * 0.93,
          end: baseFreq,
          dur: 0.09,
          type: 'sine',
          gain: 0.026,
          attack: 0.004,
          wet: clarityWet,
        });
        if (progress > 0.55) {
          tone({
            freq: baseFreq * 2,
            dur: 0.18 + progress * 0.12,
            type: 'sine',
            gain: 0.016 + (progress - 0.55) * 0.03,
            when: 0.012,
            attack: 0.004,
            wet: 0.68,
          });
        }
      } else {
        // 投毒样本污染：后半段出现微妙跑调下滑与增四度警示泛音
        const severity = clamp((progress - 0.48) / 0.52, 0.15, 1);
        const detuneCents = -(38 + severity * 52);
        marimbaNote(baseFreq, {
          dur: 0.2,
          gain: 0.05,
          detune: detuneCents,
          wet: 0.32,
          pan: (s % 2 === 0 ? -1 : 1) * 0.28,
        });
        tone({
          freq: baseFreq * 1.06,
          end: baseFreq * (0.94 - severity * 0.04),
          dur: 0.19,
          type: 'triangle',
          gain: 0.024 + severity * 0.018,
          when: 0.015,
          attack: 0.005,
          wet: 0.34,
        });
        tone({
          freq: baseFreq * 1.414,
          dur: 0.14,
          type: 'sawtooth',
          gain: 0.012 + severity * 0.014,
          when: 0.02,
          attack: 0.005,
          filterFreq: 1150,
          wet: 0.28,
        });
      }
    },

    // 新增拟音 9：古风作诗机成诗瞬间的宣纸拂动声 + 悠远五声古琴泛音
    poetryBrush() {
      noise({
        dur: 0.32,
        type: 'bandpass',
        freq: 1380,
        endFreq: 2200,
        q: 1.15,
        gain: 0.048,
        attack: 0.045,
        wet: 0.38,
        pan: -0.25,
      });
      noise({
        dur: 0.24,
        type: 'bandpass',
        freq: 1950,
        endFreq: 920,
        q: 1.25,
        gain: 0.036,
        when: 0.11,
        attack: 0.03,
        wet: 0.42,
        pan: 0.28,
      });
      const guqinNotes = [293.66, 440.0, 587.33, 659.25, 880.0];
      guqinNotes.forEach((f, idx) => {
        const w = 0.06 + idx * 0.135;
        const p = (idx - 2) * 0.18;
        tone({
          freq: f,
          dur: idx === 4 ? 1.35 : 0.95,
          type: 'sine',
          gain: idx === 0 ? 0.052 : 0.045,
          when: w,
          attack: 0.012,
          wet: 0.76,
          pan: p,
        });
        tone({
          freq: f * 2,
          dur: 0.58,
          type: 'sine',
          gain: 0.018,
          when: w + 0.008,
          attack: 0.008,
          wet: 0.8,
          pan: -p,
        });
      });
    },

    // 新增拟音 10：家电排障工单核验签发的厚重机械盖章声 + 清脆双音服务铃
    ticketStamp() {
      noise({ dur: 0.025, type: 'bandpass', freq: 1850, q: 3.2, gain: 0.045, attack: 0.002, wet: 0.12 });
      tone({ freq: 152, end: 52, dur: 0.14, type: 'sine', gain: 0.195, when: 0.03, attack: 0.004, wet: 0.14 });
      noise({ dur: 0.075, type: 'lowpass', freq: 680, endFreq: 240, gain: 0.13, when: 0.032, attack: 0.004, wet: 0.16 });
      tone({ freq: 620, end: 860, dur: 0.035, type: 'triangle', gain: 0.03, when: 0.145, attack: 0.003, wet: 0.16 });

      const bellNotes = [
        { f: 880.0, w: 0.21, pan: -0.16 },
        { f: 1318.51, w: 0.345, pan: 0.2 },
      ];
      bellNotes.forEach((b) => {
        tone({ freq: b.f, dur: 0.62, type: 'sine', gain: 0.078, when: b.w, attack: 0.004, wet: 0.6, pan: b.pan });
        tone({ freq: b.f * 2, dur: 0.36, type: 'sine', gain: 0.028, when: b.w + 0.003, attack: 0.003, wet: 0.64, pan: b.pan });
        tone({ freq: b.f * 2.76, dur: 0.11, type: 'triangle', gain: 0.016, when: b.w, attack: 0.002, wet: 0.5, pan: -b.pan });
      });
    },

    // 新增拟音 11：打开或收起二级原理抽屉时的羊皮纸卷舒展与轻柔铜扣声
    drawerSlide(open = true) {
      const isOpen = !!open;
      if (isOpen) {
        tone({ freq: 1180, end: 1540, dur: 0.055, type: 'sine', gain: 0.034, attack: 0.003, wet: 0.28, pan: -0.2 });
        noise({
          dur: 0.22,
          type: 'bandpass',
          freq: 780,
          endFreq: 1920,
          q: 1.2,
          gain: 0.052,
          when: 0.015,
          attack: 0.035,
          wet: 0.3,
        });
        tone({ freq: 220, end: 330, dur: 0.19, type: 'triangle', gain: 0.022, when: 0.02, attack: 0.025, wet: 0.22 });
        tone({ freq: 920, dur: 0.06, type: 'sine', gain: 0.02, when: 0.185, attack: 0.003, wet: 0.3, pan: 0.2 });
      } else {
        noise({
          dur: 0.2,
          type: 'bandpass',
          freq: 1840,
          endFreq: 680,
          q: 1.2,
          gain: 0.048,
          attack: 0.025,
          wet: 0.26,
        });
        tone({ freq: 310, end: 195, dur: 0.18, type: 'triangle', gain: 0.022, attack: 0.02, wet: 0.2 });
        tone({ freq: 1360, end: 960, dur: 0.065, type: 'triangle', gain: 0.04, when: 0.155, attack: 0.003, wet: 0.26, pan: 0.15 });
      }
    },
  };

  return api;
}
