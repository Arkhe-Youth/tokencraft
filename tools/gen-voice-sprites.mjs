#!/usr/bin/env node
// TokenCraft 1.01 · Emotional Multi-Character Audio Sprite & 12Hz Lip-Sync Producer
// Synthesizes chapter voice sprites via mmx speech-2.8-hd + ffmpeg into game/assets/voices/**
// Hygiene compliant: 0 hardcoded home paths, 0 external URLs, 0 emojis, 0 em-dashes.

import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  CHAPTER_DIALOGUES,
  CHAPTER_IDS,
  CHARACTER_PROFILES,
  getCharacterProfile,
  listChapterVoicedLines,
} from '../game/src/campaign/campaign-dialogue.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '..');

const SAMPLE_RATE = 24000;
const CHANNELS = 1;
const BITRATE_BPS = 32000;
const BITRATE_FFMPEG = '32k';
const SILENCE_GAP_MS = 160;
const ENV_HZ = 12;
const SAMPLES_PER_ENV_FRAME = Math.round(SAMPLE_RATE / ENV_HZ);
const SILENCE_GAP_SAMPLES = Math.round((SILENCE_GAP_MS / 1000) * SAMPLE_RATE);

function resolveBinary(name, envKey) {
  if (envKey && process.env[envKey] && existsSync(process.env[envKey])) {
    return process.env[envKey];
  }
  const home = os.homedir();
  const candidates = [
    path.join(home, '.npm-global', 'bin', name),
    path.join(home, '.local', 'bin', name),
    path.join('/opt/homebrew/bin', name),
    path.join('/usr/local/bin', name),
  ];
  for (const c of candidates) {
    if (existsSync(c)) return c;
  }
  const probe = spawnSync('which', [name], { encoding: 'utf8' });
  if (probe.status === 0 && probe.stdout.trim()) {
    return probe.stdout.trim().split('\n')[0];
  }
  throw new Error(`Required binary not found on PATH: ${name}`);
}

function validateDialogueHygiene() {
  const ipPatterns = [
    /\u54c8\u5c14/i,
    /\b\u0068\u006f\u0077\u006c\b/i,
    /\u5409\u535c\u529b/i,
    /\u0067\u0068\u0069\u0062\u006c\u0069/i,
    /\u5361\u897f\u6cd5/i,
    /\u0063\u0061\u006c\u0063\u0069\u0066\u0065\u0072/i,
    /\u5bab\u5d0e\u9a8f/i,
    /\b\u006d\u0069\u0079\u0061\u007a\u0061\u006b\u0069\b/i,
    /\u6c64\u5c4b/i,
    /\u540c\u4eba/i,
    /\u4e0d\u5916\u53d1/i,
    /\b\u006d\u0061\u0072\u0069\u006f\b/i,
    /\b\u006e\u0069\u006e\u0074\u0065\u006e\u0064\u006f\b/i,
    /\u5c0f\u738b\u5b50/i,
    /\b\u0070\u0065\u0074\u0069\u0074\s*\u0070\u0072\u0069\u006e\u0063\u0065\b/i,
    /\b\u006c\u0069\u0074\u0074\u006c\u0065\s*\u0070\u0072\u0069\u006e\u0063\u0065\b/i,
  ];
  const emojiRx = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
  const notXButYRx = /\u4e0d\u662f[^\uff0c\u3002\uff01\uff1f]{1,14}\u800c\u662f/;
  const selfLabelRx = /(\u8bf4\u4eba\u8bdd|\u5927\u767d\u8bdd|\u96f6\u9ed1\u8bdd|plain[- ]language|no jargon)/i;

  const issues = [];
  let bubbleCount = 0;

  for (const chId of CHAPTER_IDS) {
    const ch = CHAPTER_DIALOGUES[chId];
    const allBubbles = [
      ...ch.mentorIntro,
      ...ch.toyReaction,
      ...ch.companionBrief,
      ch.stageCheers.stage1,
      ch.stageCheers.stage2,
      ch.stageCheers.stage3,
      ch.stageCheers.mistakeHint,
      ...ch.mentorDebrief,
      ...ch.bossIntro,
      ch.bossWaveTaunts.wave1,
      ch.bossWaveTaunts.wave2,
      ch.bossWaveTaunts.wave3,
      ...ch.bossDefeat,
    ];

    for (const b of allBubbles) {
      bubbleCount += 1;
      const hanziOnly = (b.zh.match(/[\u4e00-\u9fff]/g) || []).length;
      if (b.zh.length > 28 || hanziOnly > 28) {
        issues.push(`${b.cueKey}: zh length ${b.zh.length} (hanzi ${hanziOnly}) exceeds 28 -> "${b.zh}"`);
      }
      if (b.zh.includes('\u2014') || b.en.includes('\u2014') || b.ttsZh.includes('\u2014')) {
        issues.push(`${b.cueKey}: contains em-dash`);
      }
      if (emojiRx.test(b.zh) || emojiRx.test(b.en)) {
        issues.push(`${b.cueKey}: contains Unicode emoji`);
      }
      if (notXButYRx.test(b.zh)) {
        issues.push(`${b.cueKey}: contains banned contrast template -> "${b.zh}"`);
      }
      if (selfLabelRx.test(b.zh) || selfLabelRx.test(b.en)) {
        issues.push(`${b.cueKey}: contains self-labeling phrase`);
      }
      for (const rx of ipPatterns) {
        if (rx.test(b.zh) || rx.test(b.en) || rx.test(b.ttsZh)) {
          issues.push(`${b.cueKey}: matched banned IP regex ${rx}`);
        }
      }
    }
  }

  if (issues.length > 0) {
    throw new Error(`Dialogue hygiene check failed (${issues.length}):\n  ` + issues.join('\n  '));
  }
  return { profileCount: Object.keys(CHARACTER_PROFILES).length, bubbleCount };
}

function spawnPromise(cmd, args, opts = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, {
      stdio: ['pipe', 'pipe', 'pipe'],
      ...opts,
    });
    const outChunks = [];
    const errChunks = [];
    child.stdout.on('data', d => outChunks.push(d));
    child.stderr.on('data', d => errChunks.push(d));
    child.on('error', reject);
    if (opts.stdinBuffer) {
      child.stdin.end(opts.stdinBuffer);
    } else {
      child.stdin.end();
    }
    child.on('close', code => {
      const stdout = Buffer.concat(outChunks);
      const stderr = Buffer.concat(errChunks).toString('utf8');
      if (code !== 0) {
        reject(new Error(`${path.basename(cmd)} exited with ${code}: ${stderr.slice(0, 420)}`));
      } else {
        resolve({ stdout, stderr });
      }
    });
  });
}

let nextSlotTimeMs = 0;
async function acquireRpmSlot(minIntervalMs = 850) {
  const now = Date.now();
  const scheduled = Math.max(now, nextSlotTimeMs);
  nextSlotTimeMs = scheduled + minIntervalMs;
  const waitMs = scheduled - now;
  if (waitMs > 0) {
    await new Promise(r => setTimeout(r, waitMs));
  }
}

async function synthesizeClipCached(mmxBin, cacheDir, job, retries = 7) {
  const hashPayload = JSON.stringify({
    model: 'speech-2.8-hd',
    voiceId: job.voiceId,
    speed: job.speed,
    pitch: job.pitch,
    text: job.ttsZh,
    sr: SAMPLE_RATE,
    br: BITRATE_BPS,
  });
  const digest = createHash('sha256').update(hashPayload).digest('hex').slice(0, 16);
  const clipPath = path.join(cacheDir, `${job.cueKey}_${digest}.mp3`);

  if (existsSync(clipPath) && statSync(clipPath).size > 512) {
    return { clipPath, cached: true };
  }

  let lastErr = null;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      await acquireRpmSlot(900);
      const args = [
        'speech',
        'synthesize',
        '--model',
        'speech-2.8-hd',
        '--voice',
        job.voiceId,
        '--speed',
        String(job.speed),
        '--pitch',
        String(job.pitch),
        '--sample-rate',
        String(SAMPLE_RATE),
        '--bitrate',
        String(BITRATE_BPS),
        '--channels',
        String(CHANNELS),
        '--format',
        'mp3',
        '--language',
        'Chinese',
        '--text',
        job.ttsZh,
        '--out',
        clipPath,
        '--quiet',
        '--non-interactive',
      ];
      await spawnPromise(mmxBin, args);
      if (!existsSync(clipPath) || statSync(clipPath).size <= 512) {
        throw new Error(`Synthesized file missing or too small: ${clipPath}`);
      }
      return { clipPath, cached: false };
    } catch (err) {
      lastErr = err;
      const msg = String(err?.message || err);
      const isRpm = /rate limit|RPM|429/i.test(msg);
      if (attempt < retries) {
        const delayMs = isRpm ? Math.min(25000, 4500 * (attempt + 1)) : 1200 * (attempt + 1);
        if (isRpm) {
          nextSlotTimeMs = Math.max(nextSlotTimeMs, Date.now() + delayMs);
        }
        await new Promise(r => setTimeout(r, delayMs));
      }
    }
  }
  throw lastErr;
}

async function decodeMp3ToMonoPcm(ffmpegBin, clipPath) {
  const { stdout } = await spawnPromise(ffmpegBin, [
    '-v',
    'error',
    '-i',
    clipPath,
    '-f',
    's16le',
    '-acodec',
    'pcm_s16le',
    '-ar',
    String(SAMPLE_RATE),
    '-ac',
    '1',
    'pipe:1',
  ]);
  const sampleCount = Math.floor(stdout.byteLength / 2);
  const pcm = new Int16Array(sampleCount);
  for (let i = 0; i < sampleCount; i += 1) {
    pcm[i] = stdout.readInt16LE(i * 2);
  }
  return trimAndFadePcm(pcm);
}

function trimAndFadePcm(pcm) {
  if (pcm.length === 0) return pcm;
  // Threshold ~ -45 dBFS (185 / 32768)
  const threshold = 185;
  let first = 0;
  while (first < pcm.length && Math.abs(pcm[first]) < threshold) first += 1;
  let last = pcm.length - 1;
  while (last > first && Math.abs(pcm[last]) < threshold) last -= 1;

  if (first >= last) {
    return pcm.slice(0, Math.min(pcm.length, Math.round(SAMPLE_RATE * 0.4)));
  }

  const leadPad = Math.round(SAMPLE_RATE * 0.024);
  const tailPad = Math.round(SAMPLE_RATE * 0.048);
  const start = Math.max(0, first - leadPad);
  const end = Math.min(pcm.length, last + tailPad + 1);
  const out = pcm.slice(start, end);

  const fadeSamples = Math.min(Math.round(SAMPLE_RATE * 0.006), Math.floor(out.length / 4));
  for (let i = 0; i < fadeSamples; i += 1) {
    const g = i / fadeSamples;
    out[i] = Math.round(out[i] * g);
    out[out.length - 1 - i] = Math.round(out[out.length - 1 - i] * g);
  }
  return out;
}

function extract12HzLipSyncEnv(pcm) {
  const frameCount = Math.max(1, Math.ceil(pcm.length / SAMPLES_PER_ENV_FRAME));
  const raw = new Float64Array(frameCount);
  for (let f = 0; f < frameCount; f += 1) {
    const s0 = f * SAMPLES_PER_ENV_FRAME;
    const s1 = Math.min(pcm.length, s0 + SAMPLES_PER_ENV_FRAME);
    const len = Math.max(1, s1 - s0);
    let sumSq = 0;
    for (let i = s0; i < s1; i += 1) {
      const n = pcm[i] / 32768;
      sumSq += n * n;
    }
    const rms = Math.sqrt(sumSq / len);
    // Perceptual speech curve lifts consonant articulation while keeping silence near 0
    raw[f] = Math.pow(rms, 0.58);
  }

  const sorted = Array.from(raw).sort((a, b) => a - b);
  const p95Idx = Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95));
  const refPeak = Math.max(0.035, sorted[p95Idx], sorted[sorted.length - 1] * 0.85);
  const noiseFloor = 0.025;

  const env = [];
  for (let f = 0; f < frameCount; f += 1) {
    let norm = (raw[f] - noiseFloor) / Math.max(0.02, refPeak - noiseFloor);
    norm = Math.max(0, Math.min(1, norm));
    env.push(Number(norm.toFixed(2)));
  }
  return env;
}

async function encodeChapterSpriteMp3(ffmpegBin, masterPcm, outMp3Path) {
  const byteBuf = Buffer.allocUnsafe(masterPcm.length * 2);
  for (let i = 0; i < masterPcm.length; i += 1) {
    byteBuf.writeInt16LE(masterPcm[i], i * 2);
  }
  mkdirSync(path.dirname(outMp3Path), { recursive: true });
  await spawnPromise(
    ffmpegBin,
    [
      '-v',
      'error',
      '-f',
      's16le',
      '-ar',
      String(SAMPLE_RATE),
      '-ac',
      '1',
      '-i',
      'pipe:0',
      '-codec:a',
      'libmp3lame',
      '-b:a',
      BITRATE_FFMPEG,
      '-ar',
      String(SAMPLE_RATE),
      '-ac',
      '1',
      '-write_xing',
      '1',
      '-id3v2_version',
      '0',
      '-y',
      outMp3Path,
    ],
    { stdinBuffer: byteBuf }
  );
}

async function runPool(items, concurrency, workerFn) {
  const results = new Array(items.length);
  let cursor = 0;
  async function worker() {
    while (true) {
      const idx = cursor;
      cursor += 1;
      if (idx >= items.length) return;
      results[idx] = await workerFn(items[idx], idx);
    }
  }
  const workers = Array.from({ length: Math.min(concurrency, items.length) }, () => worker());
  await Promise.all(workers);
  return results;
}

async function main() {
  const args = process.argv.slice(2);
  const dryCheck = args.includes('--dry-check');
  const concurrencyArg = args.find(a => a.startsWith('--concurrency='));
  const concurrency = Math.max(1, Math.min(6, Number(concurrencyArg ? concurrencyArg.split('=')[1] : 5) || 5));

  const hygieneStats = validateDialogueHygiene();
  console.log(
    `[gen-voice-sprites] Dialogue hygiene PASS (${hygieneStats.profileCount} character profiles, ${hygieneStats.bubbleCount} total bubbles)`
  );

  const mmxBin = resolveBinary('mmx', 'MMX_BIN');
  const ffmpegBin = resolveBinary('ffmpeg', 'FFMPEG_BIN');
  const ffprobeBin = resolveBinary('ffprobe', 'FFPROBE_BIN');

  if (dryCheck) {
    console.log('[gen-voice-sprites] --dry-check complete: binaries resolved and dialogue clean.');
    return;
  }

  const cacheDir = path.join('/tmp', 'tc-voice-cache', 'clips');
  mkdirSync(cacheDir, { recursive: true });

  const jobs = [];
  for (const chapterId of CHAPTER_IDS) {
    const lines = listChapterVoicedLines(chapterId);
    for (const line of lines) {
      const profile = getCharacterProfile(line.speakerId);
      const override = line.voiceOverride || null;
      jobs.push({
        chapterId,
        cueKey: line.cueKey,
        speakerId: profile.id,
        archetype: profile.archetype,
        zh: line.zh,
        ttsZh: line.ttsZh || line.zh,
        voiceId: override?.voiceId || profile.voiceId,
        speed: override?.speed ?? profile.speed,
        pitch: override?.pitch ?? profile.pitch,
      });
    }
  }

  console.log(`[gen-voice-sprites] Synthesizing ${jobs.length} lines across ${CHAPTER_IDS.length} chapters (concurrency=${concurrency})...`);
  let doneCount = 0;
  let synthNewCount = 0;
  let cachedCount = 0;

  const clipResults = await runPool(jobs, concurrency, async job => {
    const res = await synthesizeClipCached(mmxBin, cacheDir, job);
    doneCount += 1;
    if (res.cached) cachedCount += 1;
    else synthNewCount += 1;
    if (doneCount % 18 === 0 || doneCount === jobs.length) {
      console.log(`  [${doneCount}/${jobs.length}] ${job.cueKey} (${job.speakerId} -> ${job.voiceId}) ${res.cached ? '[cache]' : '[new]'}`);
    }
    return { ...job, clipPath: res.clipPath };
  });

  const byChapter = new Map();
  for (const chapterId of CHAPTER_IDS) byChapter.set(chapterId, []);
  for (const item of clipResults) {
    byChapter.get(item.chapterId).push(item);
  }

  const voicesRoot = path.join(repoRoot, 'game', 'assets', 'voices');
  const zhOutDir = path.join(voicesRoot, 'zh-CN');
  mkdirSync(zhOutDir, { recursive: true });

  const manifestChapters = {};
  const manifestCues = {};
  const speakerCoverage = new Set();

  for (const chapterId of CHAPTER_IDS) {
    const chapterClips = byChapter.get(chapterId);
    const decodedList = [];
    let totalSamples = 0;

    for (let i = 0; i < chapterClips.length; i += 1) {
      const item = chapterClips[i];
      const pcm = await decodeMp3ToMonoPcm(ffmpegBin, item.clipPath);
      const env = extract12HzLipSyncEnv(pcm);
      decodedList.push({ item, pcm, env });
      totalSamples += pcm.length;
      if (i < chapterClips.length - 1) {
        totalSamples += SILENCE_GAP_SAMPLES;
      }
    }

    const masterPcm = new Int16Array(totalSamples);
    let cursorSamples = 0;
    const relSpriteFile = `assets/voices/zh-CN/${chapterId}.mp3`;
    const outMp3Path = path.join(zhOutDir, `${chapterId}.mp3`);

    for (let i = 0; i < decodedList.length; i += 1) {
      const { item, pcm, env } = decodedList[i];
      masterPcm.set(pcm, cursorSamples);
      const startMs = Math.round((cursorSamples / SAMPLE_RATE) * 1000);
      const durationMs = Math.max(80, Math.round((pcm.length / SAMPLE_RATE) * 1000));

      manifestCues[item.cueKey] = {
        chapterId,
        file: relSpriteFile,
        startMs,
        durationMs,
        speakerId: item.speakerId,
        archetype: item.archetype,
        env,
      };
      speakerCoverage.add(item.speakerId);

      cursorSamples += pcm.length;
      if (i < decodedList.length - 1) {
        cursorSamples += SILENCE_GAP_SAMPLES;
      }
    }

    await encodeChapterSpriteMp3(ffmpegBin, masterPcm, outMp3Path);
    const bytes = statSync(outMp3Path).size;
    if (bytes > 1200 * 1024) {
      throw new Error(`${chapterId}.mp3 exceeds 1.2 MB budget: ${bytes} bytes`);
    }

    const probe = spawnSync(
      ffprobeBin,
      ['-v', 'error', '-show_entries', 'format=duration,size', '-of', 'json', outMp3Path],
      { encoding: 'utf8' }
    );
    if (probe.status !== 0) {
      throw new Error(`ffprobe failed on ${outMp3Path}: ${probe.stderr}`);
    }
    const probeJson = JSON.parse(probe.stdout);
    const totalDurationMs = Math.round(Number(probeJson.format?.duration || masterPcm.length / SAMPLE_RATE) * 1000);

    manifestChapters[chapterId] = {
      chapterId,
      lang: 'zh-CN',
      file: relSpriteFile,
      durationMs: totalDurationMs,
      bytes,
      cueCount: chapterClips.length,
    };

    console.log(
      `  [sprite] ${relSpriteFile}: ${(bytes / 1024).toFixed(1)} KiB, ${(totalDurationMs / 1000).toFixed(1)}s, ${chapterClips.length} cues`
    );
  }

  const manifest = {
    schema: 'tokencraft-voices-v2',
    version: '1.01',
    lang: 'zh-CN',
    sampleRate: SAMPLE_RATE,
    channels: CHANNELS,
    bitrate: BITRATE_BPS,
    envHz: ENV_HZ,
    silenceGapMs: SILENCE_GAP_MS,
    totalCues: Object.keys(manifestCues).length,
    voicedSpeakers: speakerCoverage.size,
    chapters: manifestChapters,
    cues: manifestCues,
  };

  const manifestPath = path.join(voicesRoot, 'voice-manifest.json');
  writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n', 'utf8');

  // Verify manifest & lip-sync peaks
  const parsed = JSON.parse(readFileSync(manifestPath, 'utf8'));
  for (const [cueKey, cue] of Object.entries(parsed.cues)) {
    const peak = Math.max(0, ...(cue.env || []));
    if (!Array.isArray(cue.env) || cue.env.length === 0 || peak <= 0.3) {
      throw new Error(`Lip-sync env verification failed for ${cueKey}: len=${cue.env?.length}, peak=${peak}`);
    }
  }

  console.log(
    `[gen-voice-sprites] DONE: ${parsed.totalCues} cues (${synthNewCount} new, ${cachedCount} cached) across ${speakerCoverage.size} characters -> game/assets/voices/voice-manifest.json`
  );
}

main().catch(err => {
  console.error('[gen-voice-sprites] FAIL:', err.message || err);
  process.exit(1);
});
