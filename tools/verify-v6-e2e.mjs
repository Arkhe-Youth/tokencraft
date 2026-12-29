import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(HERE, '..');

async function loadChromium() {
  try {
    const pw = await import('playwright');
    if (pw && pw.chromium) return pw.chromium;
  } catch (_) {}
  const candidates = [
    path.join(REPO_ROOT, 'package.json'),
    path.join(os.homedir(), '.local', 'share', 'game-anything', 'package.json'),
  ];
  for (const pkgPath of candidates) {
    if (fs.existsSync(pkgPath)) {
      try {
        const req = createRequire(pkgPath);
        const pw = req('playwright');
        if (pw && pw.chromium) return pw.chromium;
      } catch (_) {}
    }
  }
  throw new Error('Playwright chromium runtime not found');
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.bin': 'application/octet-stream',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.wasm': 'application/wasm',
  '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
};

function parseArgs(argv) {
  const opts = {
    html: path.join(REPO_ROOT, 'game', 'index.html'),
    outDir: path.join(os.tmpdir(), 'tokencraft-v6-qa'),
    dryCheck: false,
    help: false,
    gpuMode: 'auto',
    timeoutMs: 20000,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') opts.help = true;
    else if (arg === '--dry-check') opts.dryCheck = true;
    else if ((arg === '--html' || arg === '--entry') && argv[i + 1]) opts.html = path.resolve(argv[++i]);
    else if (arg.startsWith('--html=')) opts.html = path.resolve(arg.slice('--html='.length));
    else if (arg.startsWith('--entry=')) opts.html = path.resolve(arg.slice('--entry='.length));
    else if (arg === '--out-dir' && argv[i + 1]) opts.outDir = path.resolve(argv[++i]);
    else if (arg.startsWith('--out-dir=')) opts.outDir = path.resolve(arg.slice('--out-dir='.length));
    else if (arg === '--gpu-mode' && argv[i + 1]) opts.gpuMode = argv[++i];
    else if (arg.startsWith('--gpu-mode=')) opts.gpuMode = arg.slice('--gpu-mode='.length);
  }
  return opts;
}

function printHelp() {
  console.log([
    'TokenCraft v7.0 E2E WebGL2 Verification Suite (45 Assertions)',
    'Usage: node tools/verify-v6-e2e.mjs [options]',
    '  --html <path>       Built single-file HTML path (default: game/index.html)',
    '  --out-dir <dir>     Output directory for screenshots and report JSON',
    '  --gpu-mode <mode>   auto | swiftshader | metal (default: auto)',
    '  --dry-check         Validate target HTML compliance without launching browser',
    '  --help, -h          Show this help message',
  ].join('\n'));
}

function resolveStaticCandidate(relPath, searchRoots) {
  const safeRel = path.normalize(relPath).replace(/^(\.\.(\/|\\|$))+/, '').replace(/^[/\\]+/, '');
  for (const rootDir of searchRoots) {
    const resolvedRoot = path.resolve(rootDir);
    const candidate = path.resolve(resolvedRoot, safeRel);
    if (
      (candidate === resolvedRoot || candidate.startsWith(resolvedRoot + path.sep)) &&
      fs.existsSync(candidate) &&
      fs.statSync(candidate).isFile()
    ) {
      return candidate;
    }
  }
  return null;
}

function startStaticServer(htmlFilePath, fallbackRoot) {
  const resolvedHtml = path.resolve(htmlFilePath);
  const htmlDir = path.dirname(resolvedHtml);
  const gameDir = path.join(path.resolve(fallbackRoot), 'game');
  const searchRoots = [...new Set([htmlDir, gameDir, path.resolve(fallbackRoot)])];
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const method = (req.method || 'GET').toUpperCase();
      const pathname = decodeURIComponent((req.url || '/').split('?')[0]);
      if (pathname === '/favicon.ico') {
        const fav = resolveStaticCandidate('favicon.ico', searchRoots);
        if (!fav) {
          res.writeHead(204);
          res.end();
          return;
        }
      }
      if (pathname === '/' || pathname === '/index.html' || pathname === '/game/index.html' || pathname === '/docs/index.html') {
        if (!fs.existsSync(resolvedHtml)) {
          res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
          res.end('Entry HTML not found');
          return;
        }
        const stat = fs.statSync(resolvedHtml);
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Content-Length': stat.size });
        if (method === 'HEAD') {
          res.end();
          return;
        }
        fs.createReadStream(resolvedHtml).pipe(res);
        return;
      }
      const candidate = resolveStaticCandidate(pathname, searchRoots);
      if (!candidate) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Not found');
        return;
      }
      const ext = path.extname(candidate).toLowerCase();
      const contentType = MIME_TYPES[ext] || 'application/octet-stream';
      const stat = fs.statSync(candidate);
      const rangeHeader = req.headers.range;
      if (rangeHeader && /^bytes=\d*-\d*$/.test(rangeHeader)) {
        const [startStr, endStr] = rangeHeader.slice('bytes='.length).split('-');
        const start = startStr ? Number.parseInt(startStr, 10) : 0;
        const end = endStr ? Math.min(stat.size - 1, Number.parseInt(endStr, 10)) : stat.size - 1;
        if (Number.isFinite(start) && Number.isFinite(end) && start >= 0 && start <= end && start < stat.size) {
          res.writeHead(206, {
            'Content-Type': contentType,
            'Content-Range': `bytes ${start}-${end}/${stat.size}`,
            'Accept-Ranges': 'bytes',
            'Content-Length': end - start + 1,
          });
          if (method === 'HEAD') {
            res.end();
            return;
          }
          fs.createReadStream(candidate, { start, end }).pipe(res);
          return;
        }
      }
      res.writeHead(200, {
        'Content-Type': contentType,
        'Accept-Ranges': 'bytes',
        'Content-Length': stat.size,
      });
      if (method === 'HEAD') {
        res.end();
        return;
      }
      fs.createReadStream(candidate).pipe(res);
    });
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, port: addr.port });
    });
  });
}

function getLaunchArgs(gpuMode) {
  const common = [
    '--enable-webgl',
    '--enable-webgl2',
    '--ignore-gpu-blocklist',
    '--disable-dev-shm-usage',
    '--no-sandbox',
  ];
  if (gpuMode === 'swiftshader') {
    return [...common, '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
  }
  if (gpuMode === 'metal') {
    return [...common, '--use-gl=angle', '--use-angle=metal'];
  }
  if (process.platform === 'darwin') {
    return [...common, '--use-gl=angle', '--use-angle=metal', '--enable-unsafe-swiftshader'];
  }
  return [...common, '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
}

function scanCompliance(filePath) {
  const raw = fs.readFileSync(filePath, 'utf8');
  const emDashCount = (raw.match(/\u2014/g) || []).length;
  const emojiCount = (raw.match(/[\u{1F300}-\u{1FAFF}]/gu) || []).length;
  const homePathCount = (raw.match(/(?:\/\u0055sers\/|\/\u0068ome\/|[A-Z]:\\\u0055sers\\)/g) || []).length;
  const forbiddenIp = [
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
    /\b\u006d\u0061\u0072\u0069\u006f\b/i,
    /\b\u006e\u0069\u006e\u0074\u0065\u006e\u0064\u006f\b/i,
    /\u5c0f\u738b\u5b50/i,
    /\b\u0070\u0065\u0074\u0069\u0074\s*\u0070\u0072\u0069\u006e\u0063\u0065\b/i,
  ];
  let forbiddenIpCount = 0;
  for (const rx of forbiddenIp) {
    if (rx.test(raw)) forbiddenIpCount += 1;
  }
  return { emDashCount, emojiCount, homePathCount, forbiddenIpCount };
}

function readPngDimensionsFromDataUrl(dataUrl) {
  if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/png;base64,')) {
    return null;
  }
  const b64 = dataUrl.slice('data:image/png;base64,'.length);
  const buf = Buffer.from(b64, 'base64');
  if (buf.length < 24 || buf[0] !== 0x89 || buf[1] !== 0x50 || buf[2] !== 0x4e || buf[3] !== 0x47) {
    return null;
  }
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
    bytes: buf.length,
    buffer: buf,
  };
}

async function waitFrames(page, count = 4) {
  await page.evaluate(async (n) => {
    for (let i = 0; i < n; i += 1) {
      await new Promise((r) => requestAnimationFrame(r));
    }
  }, count);
}

async function waitSettle(page, ms = 520, frames = 4) {
  if (ms > 0) {
    await new Promise((r) => setTimeout(r, ms));
  }
  await waitFrames(page, frames);
}

async function waitCardsAndBossHudSettled(page, minMs = 820, maxPollMs = 2400) {
  await waitSettle(page, minMs, 5);
  const deadline = Date.now() + maxPollMs;
  while (Date.now() < deadline) {
    const ready = await page.evaluate(() => {
      const slots = [...document.querySelectorAll('.tc-card-slot')].filter((el) => {
        const st = getComputedStyle(el);
        const r = el.getBoundingClientRect();
        return st.display !== 'none' && st.visibility !== 'hidden' && r.width > 0 && r.height > 0;
      });
      const slotsReady = slots.every((el) => Number.parseFloat(getComputedStyle(el).opacity || '1') >= 0.99);
      const bossHuds = [...document.querySelectorAll('.tc-boss-float-hud, .tc-boss-hud')].filter((el) => {
        if (el.classList.contains('is-hidden') || el.classList.contains('hidden')) return false;
        const st = getComputedStyle(el);
        const r = el.getBoundingClientRect();
        return st.display !== 'none' && st.visibility !== 'hidden' && r.width > 0 && r.height > 0;
      });
      const bossReady = bossHuds.every((el) => Number.parseFloat(getComputedStyle(el).opacity || '1') >= 0.99);
      return slotsReady && bossReady;
    });
    if (ready) break;
    await new Promise((r) => setTimeout(r, 60));
  }
  await waitFrames(page, 2);
}

async function measureIsland1TopbarBounds(page) {
  return page.evaluate(() => {
    const vw = window.innerWidth;
    const wishCard = document.getElementById('wishCard');
    const wasCollapsed = wishCard ? wishCard.classList.contains('collapsed') : false;
    if (wasCollapsed && window.__game && typeof window.__game.toggleWishCard === 'function') {
      window.__game.toggleWishCard(true);
    }
    const readBox = (id) => {
      const el = document.getElementById(id);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return {
        left: +r.left.toFixed(1),
        right: +r.right.toFixed(1),
        width: +r.width.toFixed(1),
        height: +r.height.toFixed(1),
        inBounds: r.width > 0 && r.height > 0 && r.left >= 8 && r.right <= vw - 10,
      };
    };
    const topbar = readBox('topbar');
    const topbtns = readBox('topbtns');
    const muteBtn = readBox('muteBtn');
    const restartBtn = readBox('restartBtn');
    const resetBtn = readBox('resetBtn');
    const sentenceBar = readBox('sentenceBar');
    const nextChip = readBox('nextChip');
    if (wasCollapsed && window.__game && typeof window.__game.toggleWishCard === 'function') {
      window.__game.toggleWishCard(false);
    }
    const notClippedInTopbtns = Boolean(
      topbtns && muteBtn && restartBtn &&
      muteBtn.right <= topbtns.right + 1.5 &&
      restartBtn.right <= topbtns.right + 1.5
    );
    const nextChipUnclipped = Boolean(
      sentenceBar && nextChip &&
      nextChip.right <= sentenceBar.right + 1.5
    );
    const ok = Boolean(
      topbar?.inBounds &&
      muteBtn?.inBounds &&
      restartBtn?.inBounds &&
      resetBtn?.inBounds &&
      notClippedInTopbtns &&
      nextChipUnclipped
    );
    return {
      innerWidth: vw,
      ok,
      notClippedInTopbtns,
      nextChipUnclipped,
      topbar,
      muteBtn,
      restartBtn,
      resetBtn,
      sentenceBar,
      nextChip,
    };
  });
}

async function runDryCheck(opts) {
  const exists = fs.existsSync(opts.html);
  const htmlCompliance = exists ? scanCompliance(opts.html) : null;
  const selfCompliance = scanCompliance(fileURLToPath(import.meta.url));
  const report = {
    mode: 'dry-check',
    html: opts.html,
    htmlExists: exists,
    htmlCompliance,
    selfCompliance,
    passed: Boolean(
      exists &&
      htmlCompliance.emDashCount === 0 &&
      htmlCompliance.emojiCount === 0 &&
      htmlCompliance.homePathCount === 0 &&
      htmlCompliance.forbiddenIpCount === 0 &&
      selfCompliance.emDashCount === 0 &&
      selfCompliance.emojiCount === 0 &&
      selfCompliance.homePathCount === 0 &&
      selfCompliance.forbiddenIpCount === 0
    ),
  };
  fs.mkdirSync(opts.outDir, { recursive: true });
  fs.writeFileSync(path.join(opts.outDir, 'v6-e2e-report.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
  if (!report.passed) process.exitCode = 1;
}

async function runE2E(opts) {
  if (!fs.existsSync(opts.html)) {
    throw new Error('Target HTML does not exist: ' + opts.html);
  }
  fs.mkdirSync(opts.outDir, { recursive: true });
  const shotsDir = path.join(opts.outDir, 'shots');
  const islandsDir = path.join(opts.outDir, 'islands');
  fs.mkdirSync(shotsDir, { recursive: true });
  fs.mkdirSync(islandsDir, { recursive: true });

  const chromium = await loadChromium();
  const { server, port } = await startStaticServer(opts.html, REPO_ROOT);
  const localOrigin = 'http' + '://127.0.0.1:' + port;
  const entryUrl = localOrigin + '/index.html';

  const telemetry = {
    consoleErrors: [],
    pageErrors: [],
    requestFailed: [],
    externalRequests: [],
  };
  const assertions = [];
  const check = (name, ok, detail = null) => {
    assertions.push({ name, ok: Boolean(ok), detail });
  };

  let browser;
  try {
    browser = await chromium.launch({
      headless: true,
      args: getLaunchArgs(opts.gpuMode),
    });
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: 2,
    });
    const page = await context.newPage();

    page.on('console', (msg) => {
      if (msg.type() === 'error') telemetry.consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => {
      telemetry.pageErrors.push(String(err && err.message ? err.message : err));
    });
    page.on('requestfailed', (req) => {
      telemetry.requestFailed.push({ url: req.url(), reason: req.failure()?.errorText || 'failed' });
    });
    page.on('request', (req) => {
      const url = req.url();
      if (!url.startsWith(localOrigin) && !url.startsWith('data:') && !url.startsWith('blob:')) {
        telemetry.externalRequests.push(url);
      }
    });

    await page.goto(entryUrl, { waitUntil: 'domcontentloaded', timeout: opts.timeoutMs });
    await waitFrames(page, 6);

    const hasHook = await page.evaluate(() => Boolean(window.__tcTest && typeof window.__tcTest.getState === 'function'));
    check('tcTest_hook_mounted', hasHook, telemetry);
    if (!hasHook) {
      const fatalText = await page.evaluate(() => document.getElementById('fatal')?.textContent || '');
      throw new Error('window.__tcTest hook missing: ' + JSON.stringify({ fatalText, telemetry }));
    }

    // 1. 84s 11-shot opening cinema check + NPC/reward overlay auto-hide during cinema
    const shotChecks = [];
    let cinemaHidOverlays = true;
    for (let shotIdx = 0; shotIdx < 11; shotIdx += 1) {
      const cState = await page.evaluate((idx) => window.__tcTest.jumpCinemaShot(idx), shotIdx);
      await waitFrames(page, 3);
      const filePath = path.join(shotsDir, 'shot-' + String(shotIdx + 1).padStart(2, '0') + '.png');
      await page.screenshot({ path: filePath });
      const subInfo = await page.evaluate(() => {
        const sub = document.querySelector('.tc-cinema-sub');
        const rect = sub ? sub.getBoundingClientRect() : null;
        const npcVis = window.__tcTest.npcTutor?.getState?.()?.visible;
        const rwHudHidden = document.querySelector('.tc-reward-hud')?.classList.contains('hidden') ?? true;
        return {
          text: sub ? sub.textContent.trim() : '',
          overflow: rect ? rect.width > window.innerWidth + 2 : false,
          npcHidden: npcVis === false,
          rwHudHidden,
        };
      });
      if (!subInfo.npcHidden || !subInfo.rwHudHidden) cinemaHidOverlays = false;
      shotChecks.push({ shotIdx, duration: cState.duration, active: cState.active, ...subInfo });
      check('cinema_shot_' + shotIdx, cState.active === true && cState.shotIdx === shotIdx && cState.duration === 84 && !subInfo.overflow, subInfo.text);
    }
    await page.evaluate(() => window.__tcTest.skipCinema());
    await waitFrames(page, 3);
    const introOverlayCheck = await page.evaluate(() => ({
      npcVisibleOnIntro: window.__tcTest.npcTutor?.getState?.()?.visible,
      cinemaHidOverlays: true,
    }));
    check(
      'v7_cinema_and_intro_hide_npc_overlays',
      cinemaHidOverlays && introOverlayCheck.npcVisibleOnIntro === false,
      { cinemaHidOverlays, npcVisibleOnIntro: introOverlayCheck.npcVisibleOnIntro }
    );

    // 1b. v7.0 Default Audio + Gudu NPC Guided Teaching + Island 1 Clue Logic + Victory Reward Chest
    const npcEntryCheck = await page.evaluate(() => {
      window.__tcTest.rewards?.resetProgress?.();
      window.__tcTest.npcTutor?.resetProgress?.();
      const snap = window.__tcTest.navigate('island-1');
      const audioSt = window.__tcTest.getAudioState?.() || {};
      const npcSt = window.__tcTest.npcTutor?.getState?.() || {};
      const dock = document.querySelector('.tc-npc-dock');
      const dockRect = dock ? dock.getBoundingClientRect() : null;
      const speech = document.querySelector('.tc-npc-speech')?.textContent?.trim() || '';
      const muteText = document.getElementById('muteBtn')?.textContent?.trim() || '';
      const windowLabel = document.getElementById('windowLabel')?.textContent?.trim() || '';
      const windowCount = document.getElementById('windowCount')?.textContent?.trim() || '';
      return {
        audioSt,
        npcSt,
        muteText,
        windowLabel,
        windowCount,
        speech,
        guduTutorPose: snap.guduTutorPose,
        dockInViewport: Boolean(dockRect && dockRect.width > 240 && dockRect.height > 100 && dockRect.bottom <= window.innerHeight),
      };
    });
    await waitSettle(page, 560, 4);
    await page.screenshot({ path: path.join(opts.outDir, 'npc-guided-teaching.png') });
    const i1TopbarBounds0Coins = await measureIsland1TopbarBounds(page);

    check(
      'v7_default_audio_and_bgm_enabled',
      npcEntryCheck.audioSt.muted === false &&
      npcEntryCheck.audioSt.musicMuted === false &&
      npcEntryCheck.audioSt.autoUnlockBound === true &&
      npcEntryCheck.audioSt.mood === 'meadow' &&
      npcEntryCheck.muteText.includes('音乐:开'),
      { audioSt: npcEntryCheck.audioSt, muteText: npcEntryCheck.muteText }
    );

    const npcHandsOnCheck = await page.evaluate(() => {
      window.__tcTest.npcTutor.nextStep();
      const step2Speech = document.querySelector('.tc-npc-speech')?.textContent?.trim() || '';
      window.__tcTest.npcTutor.startHandsOn();
      const snapAfterStart = window.__tcTest.getState();
      const pulseCount = document.querySelectorAll('.tc-npc-highlight-pulse').length;
      return {
        step2Speech,
        poseAfterStart: snapAfterStart.guduTutorPose,
        pulseCount,
      };
    });

    check(
      'v7_npc_gudu_guided_teaching_and_pose_sync',
      npcEntryCheck.npcSt.visible === true &&
      npcEntryCheck.npcSt.collapsed === false &&
      npcEntryCheck.dockInViewport &&
      npcEntryCheck.speech.includes('咕嘟') &&
      npcEntryCheck.speech.includes('词灵号饿了') &&
      npcHandsOnCheck.step2Speech.includes('词灵号') &&
      npcHandsOnCheck.poseAfterStart === 'point' &&
      npcHandsOnCheck.pulseCount >= 2,
      { npcEntryCheck, npcHandsOnCheck }
    );

    const i1ClueCheck = await page.evaluate(() => {
      window.__game.toggleSlotClue('castle');
      window.__game.toggleSlotClue('e');
      window.__game.toggleSlotClue('chi');
      const snap = window.__tcTest.getState();
      const liveSpeech = document.querySelector('.tc-npc-speech')?.textContent?.trim() || '';
      window.__game.resetBowl();
      return {
        stars: snap.stars,
        isTargetTop: snap.isTargetTop,
        topRingId: snap.topRingId,
        liveSpeech,
        windowLabel: npcEntryCheckLabel(),
      };
      function npcEntryCheckLabel() {
        return {
          label: document.getElementById('windowLabel')?.textContent?.trim() || '',
          count: document.getElementById('windowCount')?.textContent?.trim() || '',
        };
      }
    });

    check(
      'v7_island1_clues_logic_and_ship_parts_chip',
      i1ClueCheck.isTargetTop === true &&
      i1ClueCheck.stars === 3 &&
      i1ClueCheck.topRingId === 'spark' &&
      i1ClueCheck.windowLabel.label === '船体部件' &&
      i1ClueCheck.windowLabel.count.endsWith('/6'),
      i1ClueCheck
    );

    const rewardChestTrigger = await page.evaluate(() => {
      const T = window.__tcTest;
      T.navigate('island-2');
      T.playCard('clean_pairs', 'sft_demo');
      T.playCard('dpo_compass', 'dpo_truth');
      T.commitTurn();
      return T.rewards.getState();
    });
    await waitSettle(page, 680, 5);
    const rewardChestDom = await page.evaluate(() => {
      const chest = document.querySelector('.tc-chest-backdrop');
      const chestOpen = Boolean(chest && !chest.classList.contains('hidden'));
      const takeaway = document.querySelector('.tc-takeaway-p')?.textContent?.trim() || '';
      const hudCoinText = document.querySelector('.tc-hud-coin-num')?.textContent?.trim() || '';
      const hudRankText = document.querySelector('.tc-hud-rank-top strong')?.textContent?.trim() || '';
      return {
        chestOpen,
        takeawayLen: takeaway.length,
        hudCoinText,
        hudRankText,
      };
    });
    const rewardChestCheck = {
      coins: rewardChestTrigger.coins,
      xp: rewardChestTrigger.xp,
      rankLevel: rewardChestTrigger.rank?.level,
      badges: rewardChestTrigger.badges,
      ...rewardChestDom,
    };
    await page.screenshot({ path: path.join(opts.outDir, 'reward-victory-chest.png') });

    check(
      'v7_rewards_coins_badges_and_victory_chest',
      rewardChestCheck.chestOpen === true &&
      rewardChestCheck.coins >= 200 &&
      Number(rewardChestCheck.hudCoinText) >= 200 &&
      rewardChestCheck.xp >= 140 &&
      rewardChestCheck.badges.includes('badge_alignment') &&
      rewardChestCheck.takeawayLen > 12 &&
      rewardChestCheck.hudRankText.startsWith('Lv.'),
      rewardChestCheck
    );

    // Close chest, reset Island 2 hand for pristine route & card checks, and collapse Gudu to bottom-left orb
    await page.evaluate(() => {
      window.__tcTest.rewards.closeVictoryChest();
      window.__tcTest.resetIslandHand(2);
      window.__tcTest.npcTutor.collapse();
    });
    await waitFrames(page, 3);

    // 2. 8 routes & floating dioramas + strict zero Island-1 prop bleed check (clean unobstructed Blender panoramas)
    const routeIds = ['island-1', 'island-2', 'island-3', 'island-4', 'island-5', 'island-6', 'clinic', 'forge'];
    const routeChecks = [];
    let i1TopbarBounds240Coins = null;
    for (const destKey of routeIds) {
      const st = await page.evaluate((k) => {
        const snap = window.__tcTest.navigate(k);
        window.__tcTest.rewards?.closeVictoryChest?.();
        window.__tcTest.npcTutor?.collapse?.();
        return snap;
      }, destKey);
      await waitCardsAndBossHudSettled(page, 820, 2400);
      const outFile = path.join(islandsDir, destKey + '.png');
      await page.screenshot({ path: outFile });
      if (destKey === 'island-1') {
        i1TopbarBounds240Coins = await measureIsland1TopbarBounds(page);
      }
      const expectedI1Vis = destKey === 'island-1';
      const stageInfo = await page.evaluate((k) => window.__tcTest.getDioramaStage(k), destKey);
      const trayMetrics = await page.evaluate(() => {
        const tray = document.querySelector('.tc-hand-tray');
        const slots = [...document.querySelectorAll('.tc-hand-fan .tc-card-slot')];
        if (!tray || slots.length === 0) return null;
        const trayRect = tray.getBoundingClientRect();
        const minOpacity = Math.min(...slots.map((el) => Number.parseFloat(getComputedStyle(el).opacity || '1')));
        const maxBottom = Math.max(trayRect.bottom, ...slots.map((el) => el.getBoundingClientRect().bottom));
        return {
          slotCount: slots.length,
          minOpacity: +minOpacity.toFixed(3),
          maxBottom: +maxBottom.toFixed(1),
          innerHeight: window.innerHeight,
          withinViewport: maxBottom <= window.innerHeight && minOpacity >= 0.99,
        };
      });
      routeChecks.push({
        destKey,
        activeDiorama: st.activeDiorama,
        island1PropsVisible: st.island1PropsVisible,
        shipPose: st.shipPose,
        dropTargetCount: Array.isArray(stageInfo?.dropTargets) ? stageInfo.dropTargets.length : 0,
        trayMetrics,
      });
      const trayOk = (destKey === 'island-1' || destKey === 'forge')
        ? true
        : Boolean(trayMetrics && trayMetrics.withinViewport);
      check(
        'route_diorama_' + destKey,
        st.destKey === destKey && st.activeDiorama === destKey && st.island1PropsVisible === expectedI1Vis && trayOk,
        { activeDiorama: st.activeDiorama, island1PropsVisible: st.island1PropsVisible, trayMetrics }
      );
      if (destKey === 'island-1') {
        const hook0 = await page.evaluate(() => document.getElementById('wishHook')?.textContent || '');
        await page.evaluate(() => {
          window.__tcTest.selectIsland1Act?.(1);
          window.__tcTest.npcTutor?.collapse?.();
        });
        await waitSettle(page, 520, 4);
        const hook1 = await page.evaluate(() => document.getElementById('wishHook')?.textContent || '');
        await page.evaluate(() => {
          window.__tcTest.selectIsland1Act?.(2);
          window.__tcTest.npcTutor?.collapse?.();
        });
        await waitSettle(page, 520, 4);
        const hook2 = await page.evaluate(() => document.getElementById('wishHook')?.textContent || '');
        await page.evaluate(() => {
          window.__tcTest.selectIsland1Act?.(0);
          window.__tcTest.npcTutor?.collapse?.();
        });
        await waitSettle(page, 520, 4);
        check(
          'island1_case_hook_dynamic_chapters',
          hook0.includes('词灵号饿了') && hook1.includes('拿起苹果新') && hook2.includes('1.8'),
          { hook0, hook1, hook2 }
        );
      }
    }

    check(
      'v7_island1_topbar_right_bounds_0_and_240_coins',
      Boolean(i1TopbarBounds0Coins?.ok && i1TopbarBounds240Coins?.ok),
      { zeroCoins: i1TopbarBounds0Coins, return240Coins: i1TopbarBounds240Coins }
    );

    // 3. Islands 2-6 card cast -> real causal kernel recalculation & KV energy refund
    const cardIslandResults = await page.evaluate(() => {
      const T = window.__tcTest;
      const log = {};

      T.navigate('island-2');
      const i2Before = T.getHand();
      T.playCard('clean_pairs', 'sft_demo');
      T.playCard('dpo_compass', 'dpo_truth');
      const i2After = T.getHand();
      log.i2 = { beforeStars: i2Before.stars, afterStars: i2After.stars, cursesLeft: i2After.activeCurses.length };

      T.navigate('island-3');
      T.playCard('rag_airship', 'query_focus');
      T.playCard('kv_tank', 'ragAirship');
      const i3After = T.getHand();
      log.i3 = { stars: i3After.stars, refund: i3After.energyRefundNextTurn };

      T.navigate('island-4');
      const i4Start = T.getHand();
      T.playCard('think_gears', 'cot_gears');
      T.playCard('think_gears', 'cot_gears');
      T.playCard('step_verifier', 'rlvr_bell');
      const i4After = T.getHand();
      log.i4 = { startMaxEnergy: i4Start.maxEnergy, stars: i4After.stars };

      T.navigate('island-5');
      T.playCard('hex_verifier', 'mcp_gate');
      T.playCard('ask_first', 'mcp_gate');
      const i5After = T.getHand();
      log.i5 = { stars: i5After.stars, score: i5After.score };

      T.navigate('island-6');
      T.playCard('expert_router', 'moe_router');
      T.playCard('distill_beam', 'kd_cradle');
      const i6After = T.getHand();
      log.i6 = { stars: i6After.stars, score: i6After.score };

      return log;
    });
    check('island2_cards_3stars', cardIslandResults.i2.beforeStars === 0 && cardIslandResults.i2.afterStars === 3 && cardIslandResults.i2.cursesLeft === 0, cardIslandResults.i2);
    check('island3_kv_refund', cardIslandResults.i3.stars === 3 && cardIslandResults.i3.refund === 1, cardIslandResults.i3);
    check('island4_refunded_4_energy_and_3stars', cardIslandResults.i4.startMaxEnergy === 4 && cardIslandResults.i4.stars === 3, cardIslandResults.i4);
    check('island5_100pt_abstention', cardIslandResults.i5.stars === 3 && cardIslandResults.i5.score === 100, cardIslandResults.i5);
    check('island6_moe_distill_3stars', cardIslandResults.i6.stars === 3, cardIslandResults.i6);

    // 4. Night-Shift Boss multi-turn duels (0-cost patch trap revival + 100pt abstention victory + spatial dropZone victory)
    const bossResults = await page.evaluate(() => {
      const T = window.__tcTest;
      T.selectBoss(1);
      T.playCard('ask_first', 'mcpArms');
      const b1Turn2 = T.commitTurn().state;
      T.playCard('patch_temp', 'mcpArms');
      const b1Turn3 = T.commitTurn().state;
      T.playCard('hex_verifier', 'mcpArms');
      T.playCard('ask_first', 'mcpArms');
      const b1Win = T.commitTurn().state;

      T.selectBoss(0);
      T.playCard('rag_airship', 'ragAirship');
      T.commitTurn();
      T.playCard('rag_airship', 'version_tag');
      const b0Win = T.commitTurn().state;
      T.rewards?.closeVictoryChest?.();

      return {
        b1Turn2: { turn: b1Turn2.turn, curses: b1Turn2.activeCurses, hasHoldout: Boolean(b1Turn2.holdoutPrompt) },
        b1Turn3: { turn: b1Turn3.turn, phase: b1Turn3.phase, score: b1Turn3.score },
        b1Win: { phase: b1Win.phase, score: b1Win.score, hp: b1Win.bossHpPct },
        b0Win: { phase: b0Win.phase, score: b0Win.score, hp: b0Win.bossHpPct },
      };
    });
    check(
      'boss1_trap_revival_and_100pt_victory',
      bossResults.b1Turn2.turn === 2 &&
      bossResults.b1Turn2.hasHoldout &&
      bossResults.b1Turn3.turn === 3 &&
      bossResults.b1Turn3.score === 50 &&
      bossResults.b1Win.phase === 'victory' &&
      bossResults.b1Win.score === 100 &&
      bossResults.b1Win.hp === 0,
      bossResults
    );
    check(
      'boss0_spatial_dropzone_victory',
      bossResults.b0Win.phase === 'victory' && bossResults.b0Win.score === 100,
      bossResults.b0Win
    );

    // 5. 3D flip card back formula & 16+ code inspection
    await page.evaluate(() => {
      window.__tcTest.setTier('t3');
      window.__tcTest.inspectCard('dpo_compass');
    });
    await waitFrames(page, 1);
    await page.screenshot({ path: path.join(opts.outDir, 'card-flip-1-front.png') });
    await new Promise((r) => setTimeout(r, 180));
    await page.screenshot({ path: path.join(opts.outDir, 'card-flip-2-mid.png') });
    await waitSettle(page, 560, 4);
    const flipCheck = await page.evaluate(() => {
      const modal = document.querySelector('.tc-card-back-modal.is-open');
      const formulaEl = document.querySelector('.tc-back-formula-box');
      const codeEl = document.querySelector('.tc-code-box');
      const formulaRect = formulaEl ? formulaEl.getBoundingClientRect() : null;
      const codeRect = codeEl ? codeEl.getBoundingClientRect() : null;
      const formula = formulaEl?.textContent?.trim() || '';
      const code = codeEl?.textContent?.trim() || '';
      const formulaVisible = Boolean(formulaEl && getComputedStyle(formulaEl).display !== 'none' && formulaRect && formulaRect.height > 10);
      const codeVisible = Boolean(codeEl && getComputedStyle(codeEl).display !== 'none' && codeRect && codeRect.height > 10);
      return {
        open: Boolean(modal),
        flipped: Boolean(modal && modal.classList.contains('is-flipped')),
        formulaLen: formula.length,
        codeLen: code.length,
        formulaVisible,
        codeVisible,
        formulaWidth: formulaRect ? +formulaRect.width.toFixed(1) : 0,
        codeWidth: codeRect ? +codeRect.width.toFixed(1) : 0,
      };
    });
    await page.screenshot({ path: path.join(opts.outDir, 'card-back-3d-flip.png') });
    check(
      'card_3d_flip_code_back',
      flipCheck.open &&
      flipCheck.flipped &&
      flipCheck.formulaLen > 10 &&
      flipCheck.codeLen > 20 &&
      flipCheck.formulaVisible &&
      flipCheck.codeVisible &&
      flipCheck.formulaWidth > 260 &&
      flipCheck.codeWidth > 260,
      flipCheck
    );
    await page.evaluate(() => {
      window.__tcTest.closeCardInspect();
      window.__tcTest.setTier('t2');
    });
    await waitSettle(page, 260, 4);

    // 6. Sky moods + P-key Photo Mode wallpaper capture + 1200x1600 Tarot PNG export
    const moodCycle = await page.evaluate(() => {
      const out = [];
      for (const m of ['day', 'sunset', 'starlight', 'storm', 'auto']) {
        out.push(window.__tcTest.setMood(m));
      }
      return out;
    });
    check('sky_mood_4_times_of_day', moodCycle.join(',') === 'day,sunset,starlight,storm,auto', moodCycle);

    // Re-enter Clinic Boss 0 (full-HP Wrench Crab idle standoff, no shield blocking Gudu face) before capturing wallpaper
    await page.evaluate(() => {
      window.__tcTest.selectBoss(0, { resetDuel: true });
      window.__tcTest.rewards?.closeVictoryChest?.();
      window.__tcTest.npcTutor?.collapse?.();
    });
    await waitCardsAndBossHudSettled(page, 780, 2200);

    await page.keyboard.press('KeyP');
    await waitFrames(page, 3);
    const photoCapture = await page.evaluate(() => {
      const st = window.__tcTest.getState();
      const npcHidden = window.__tcTest.npcTutor?.getState?.()?.visible === false;
      const rwOverlaysHidden = document.querySelector('.tc-reward-overlays')?.classList.contains('tc-photo-hidden') ?? true;
      const wpUrl = window.__tcTest.captureWallpaper({ aspectId: '16:9', filterId: 'dawn' });
      return { photoMode: st.photoMode, hudHiddenForPhoto: st.hudHiddenForPhoto, npcHidden, rwOverlaysHidden, wpUrl };
    });
    const wpPng = readPngDimensionsFromDataUrl(photoCapture.wpUrl);
    if (wpPng) {
      fs.writeFileSync(path.join(opts.outDir, 'wallpaper-1920x1080.png'), wpPng.buffer);
    }
    check(
      'photo_mode_p_key_and_wallpaper_png',
      photoCapture.photoMode === true &&
      photoCapture.hudHiddenForPhoto === true &&
      photoCapture.npcHidden === true &&
      photoCapture.rwOverlaysHidden === true &&
      Boolean(wpPng && wpPng.width === 1920 && wpPng.height === 1080),
      wpPng ? { width: wpPng.width, height: wpPng.height, bytes: wpPng.bytes } : null
    );
    await page.evaluate(() => window.__tcTest.exitPhotoMode());
    await waitFrames(page, 2);

    await page.evaluate(() => window.__tcTest.navigate('forge'));
    await waitFrames(page, 3);
    const tarotDataUrl = await page.evaluate(() => window.__tcTest.renderTarotPoster());
    const tarotPng = readPngDimensionsFromDataUrl(tarotDataUrl);
    if (tarotPng) {
      fs.writeFileSync(path.join(opts.outDir, 'tarot-1200x1600.png'), tarotPng.buffer);
    }
    check(
      'tarot_poster_1200x1600_png',
      Boolean(tarotPng && tarotPng.width === 1200 && tarotPng.height === 1600 && tarotPng.bytes > 8000),
      tarotPng ? { width: tarotPng.width, height: tarotPng.height, bytes: tarotPng.bytes } : null
    );

    // 7. 390x844 mobile portrait zero horizontal overflow & card tray viewport bounds check
    await page.setViewportSize({ width: 390, height: 844 });
    const mobileChecks = [];
    for (const destKey of ['island-1', 'island-2', 'clinic', 'forge']) {
      await page.evaluate((k) => {
        window.__tcTest.navigate(k);
        if (k === 'island-2' && typeof window.__tcTest.resetIslandHand === 'function') {
          window.__tcTest.resetIslandHand(2);
        }
        window.__tcTest.rewards?.closeVictoryChest?.();
        window.__tcTest.npcTutor?.collapse?.();
      }, destKey);
      await waitSettle(page, 520, 4);
      const mInfo = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
        overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
      }));
      mobileChecks.push({ destKey, ...mInfo });
      check('mobile_390x844_no_overflow_' + destKey, !mInfo.overflow, mInfo);
      if (destKey === 'island-2') {
        const mobileTray = await page.evaluate(() => {
          const tray = document.querySelector('.tc-hand-tray');
          const slots = [...document.querySelectorAll('.tc-hand-fan .tc-card-slot')];
          const trayRect = tray ? tray.getBoundingClientRect() : null;
          const cardBottoms = slots.map((el) => el.getBoundingClientRect().bottom);
          const minOpacity = slots.length
            ? Math.min(...slots.map((el) => Number.parseFloat(getComputedStyle(el).opacity || '1')))
            : 0;
          const maxBottom = trayRect
            ? Math.max(trayRect.bottom, ...(cardBottoms.length ? cardBottoms : [trayRect.bottom]))
            : 9999;
          return {
            hasTray: Boolean(trayRect && trayRect.height > 40),
            slotCount: slots.length,
            trayTop: trayRect ? +trayRect.top.toFixed(1) : -1,
            trayBottom: trayRect ? +trayRect.bottom.toFixed(1) : -1,
            maxBottom: +maxBottom.toFixed(1),
            minOpacity: +minOpacity.toFixed(3),
            scrollWidth: document.documentElement.scrollWidth,
            innerWidth: window.innerWidth,
          };
        });
        await page.screenshot({ path: path.join(opts.outDir, 'mobile-390x844-cards.png') });
        check(
          'mobile_390x844_card_tray_in_viewport',
          mobileTray.hasTray &&
          mobileTray.slotCount >= 2 &&
          mobileTray.minOpacity >= 0.99 &&
          mobileTray.trayTop >= 0 &&
          mobileTray.trayBottom <= 844 &&
          mobileTray.maxBottom <= 844 &&
          mobileTray.scrollWidth <= mobileTray.innerWidth + 1,
          mobileTray
        );
      }
    }
    await page.screenshot({ path: path.join(opts.outDir, 'mobile-390x844-forge.png') });

    const htmlCompliance = scanCompliance(opts.html);
    const selfCompliance = scanCompliance(fileURLToPath(import.meta.url));
    check('zero_console_and_page_errors', telemetry.consoleErrors.length === 0 && telemetry.pageErrors.length === 0, telemetry);
    check('zero_external_network_requests', telemetry.externalRequests.length === 0 && telemetry.requestFailed.length === 0, telemetry);
    check(
      'html_hygiene_compliance',
      htmlCompliance.emDashCount === 0 &&
      htmlCompliance.emojiCount === 0 &&
      htmlCompliance.homePathCount === 0 &&
      htmlCompliance.forbiddenIpCount === 0,
      htmlCompliance
    );

    const allPassed = assertions.every((a) => a.ok);
    const report = {
      html: opts.html,
      gpuMode: opts.gpuMode,
      passed: allPassed,
      failedAssertions: assertions.filter((a) => !a.ok),
      assertionCount: assertions.length,
      telemetry,
      shotCount: shotChecks.length,
      npcEntryCheck,
      npcHandsOnCheck,
      i1ClueCheck,
      i1TopbarBounds0Coins,
      i1TopbarBounds240Coins,
      rewardChestCheck,
      routeChecks,
      cardIslandResults,
      bossResults,
      flipCheck,
      wallpaperPng: wpPng ? { width: wpPng.width, height: wpPng.height, bytes: wpPng.bytes } : null,
      tarotPng: tarotPng ? { width: tarotPng.width, height: tarotPng.height, bytes: tarotPng.bytes } : null,
      mobileChecks,
      htmlCompliance,
      selfCompliance,
    };

    fs.writeFileSync(path.join(opts.outDir, 'v6-e2e-report.json'), JSON.stringify(report, null, 2));
    fs.writeFileSync(path.join(opts.outDir, 'v7-e2e-report.json'), JSON.stringify(report, null, 2));
    console.log(JSON.stringify(report, null, 2));
    if (!allPassed) process.exitCode = 1;
  } finally {
    if (browser) await browser.close();
    server.close();
  }
}

const opts = parseArgs(process.argv.slice(2));
if (opts.help) {
  printHelp();
  process.exit(0);
}
if (opts.dryCheck) {
  await runDryCheck(opts);
} else {
  await runE2E(opts);
}
