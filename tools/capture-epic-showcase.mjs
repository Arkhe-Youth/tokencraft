import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

// TokenCraft 1.01 Epic Showcase Screenshot & Runtime FPS Harness
const SELF_PATH = fileURLToPath(import.meta.url);
const HERE = path.dirname(SELF_PATH);
const REPO_ROOT = path.resolve(HERE, '..');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.bin': 'application/octet-stream',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.wasm': 'application/wasm',
  '.woff2': 'font/woff2',
};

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

function parseArgs(argv) {
  const opts = {
    html: path.join(REPO_ROOT, 'game', 'index.html'),
    outDir: '/tmp/tc-101-epic-qa/showcase',
    gpuMode: 'auto',
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if ((arg === '--html' || arg === '--entry') && argv[i + 1]) opts.html = path.resolve(argv[++i]);
    else if (arg.startsWith('--html=')) opts.html = path.resolve(arg.slice('--html='.length));
    else if (arg === '--out-dir' && argv[i + 1]) opts.outDir = path.resolve(argv[++i]);
    else if (arg.startsWith('--out-dir=')) opts.outDir = path.resolve(arg.slice('--out-dir='.length));
    else if (arg === '--gpu-mode' && argv[i + 1]) opts.gpuMode = argv[++i];
    else if (arg.startsWith('--gpu-mode=')) opts.gpuMode = arg.slice('--gpu-mode='.length);
  }
  return opts;
}

function getLaunchArgs(gpuMode) {
  const common = [
    '--enable-webgl',
    '--enable-webgl2',
    '--ignore-gpu-blocklist',
    '--disable-dev-shm-usage',
    '--autoplay-policy=no-user-gesture-required',
    '--no-sandbox',
  ];
  if (gpuMode === 'swiftshader') {
    return [...common, '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
  }
  if (gpuMode === 'metal' || process.platform === 'darwin') {
    return [...common, '--use-gl=angle', '--use-angle=metal', '--enable-unsafe-swiftshader'];
  }
  return [...common, '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
}

function resolveCandidate(relPath, searchRoots) {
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
        res.writeHead(204);
        res.end();
        return;
      }
      if (pathname === '/' || pathname === '/index.html' || pathname === '/game/index.html') {
        const stat = fs.statSync(resolvedHtml);
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Content-Length': stat.size });
        if (method === 'HEAD') {
          res.end();
          return;
        }
        fs.createReadStream(resolvedHtml).pipe(res);
        return;
      }
      const found = resolveCandidate(pathname, searchRoots);
      if (!found) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Not found');
        return;
      }
      const ext = path.extname(found).toLowerCase();
      const stat = fs.statSync(found);
      res.writeHead(200, {
        'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
        'Accept-Ranges': 'bytes',
        'Content-Length': stat.size,
      });
      if (method === 'HEAD') {
        res.end();
        return;
      }
      fs.createReadStream(found).pipe(res);
    });
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      resolve({ server, port: server.address().port });
    });
  });
}

async function waitForPopulationReady(page, { minActors = 6, requireBoss = false, timeoutMs = 4500 } = {}) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const ok = await page.evaluate(({ minA, needBoss }) => {
      const stats = window.__tcCampaignTest?.getRichnessStats?.() || window.__tcTest?.getRichnessStats?.() || null;
      if (!stats) return false;
      if (needBoss && !stats.activeBossModel) return false;
      return (stats.activeAnimatedActors || 0) >= minA && Boolean(stats.bootHeroesMounted);
    }, { minA: minActors, needBoss: requireBoss });
    if (ok) break;
    await new Promise((r) => setTimeout(r, 90));
  }
}

async function settle(page, ms = 680, frames = 6) {
  if (ms > 0) await new Promise((r) => setTimeout(r, ms));
  await page.evaluate(async (n) => {
    for (let i = 0; i < n; i += 1) {
      await new Promise((r) => requestAnimationFrame(r));
    }
  }, frames);
}

async function measureFps(page, sampleFrames = 60) {
  return page.evaluate(async (n) => {
    const start = performance.now();
    for (let i = 0; i < n; i += 1) {
      await new Promise((r) => requestAnimationFrame(r));
    }
    const elapsedMs = Math.max(1, performance.now() - start);
    return {
      frames: n,
      elapsedMs: +elapsedMs.toFixed(1),
      fps: +((n * 1000) / elapsedMs).toFixed(1),
    };
  }, sampleFrames);
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  fs.mkdirSync(opts.outDir, { recursive: true });

  const chromium = await loadChromium();
  const { server, port } = await startStaticServer(opts.html, REPO_ROOT);
  const baseUrl = `http://127.0.0.1:${port}/index.html?skipCinema=1`;

  const captured = [];
  const takeShot = async (page, filename, label) => {
    const outPath = path.join(opts.outDir, filename);
    await page.screenshot({ path: outPath });
    const bytes = fs.statSync(outPath).size;
    const snap = await page.evaluate(() => ({
      richness: window.__tcCampaignTest?.getRichnessStats?.() || null,
      campaign: window.__tcCampaignTest?.getSnapshot?.() || null,
      studioOpen: window.__tcCampaignTest?.getStudioSnapshot?.()?.open || false,
    }));
    captured.push({ filename, path: outPath, bytes, label, ...snap });
    return outPath;
  };

  let browser;
  try {
    browser = await chromium.launch({
      headless: true,
      args: getLaunchArgs(opts.gpuMode),
    });
    const context = await browser.newContext({
      viewport: { width: 1920, height: 1080 },
      deviceScaleFactor: 1,
    });
    const page = await context.newPage();
    await page.goto(baseUrl, { waitUntil: 'domcontentloaded', timeout: 25000 });
    await settle(page, 1100, 10);

    // 1) Close-up of newly rigged 3.8-head Boy Xing Suo & organic teardrop Gudu + bustling Island 1 village/wildlife
    await page.evaluate(() => {
      window.__tcTest.skipCinema();
      window.__tcTest.navigate('island-1');
      window.__tcTest.npcTutor?.collapse?.();
      window.__game.toggleWishCard(false);
      // Open sunlit South-Southwest alpine meadow front-3/4 angle:
      // balanced sky ratio, full 6 mechanical legs + Hearth Gudu + Bridge Boy Xing Suo,
      // full-body grounded Dwarf/Elf/Fox/Stag/Sheep & medieval cottages with clean grass under watermark.
      window.__game.setCameraView(2);
      window.__game.setCameraOrbit(-0.68, 0.44, 1.22);
      window.__tcTest.enterPhotoMode();
      return null;
    });
    await waitForPopulationReady(page, { minActors: 20, requireBoss: false, timeoutMs: 5000 });
    await settle(page, 950, 12);
    const cleanHeroDataUrl = await page.evaluate(() => window.__tcTest.captureWallpaper({ aspectId: '16:9', filterId: 'none' }));
    if (typeof cleanHeroDataUrl === 'string' && cleanHeroDataUrl.startsWith('data:image/png;base64,')) {
      const heroPath = path.join(opts.outDir, '01-hero-xingsuo-gudu-island1-village-1920x1080.png');
      fs.writeFileSync(heroPath, Buffer.from(cleanHeroDataUrl.slice('data:image/png;base64,'.length), 'base64'));
      const snap = await page.evaluate(() => ({
        richness: window.__tcCampaignTest?.getRichnessStats?.() || null,
        campaign: window.__tcCampaignTest?.getSnapshot?.() || null,
        studioOpen: false,
      }));
      captured.push({
        filename: '01-hero-xingsuo-gudu-island1-village-1920x1080.png',
        path: heroPath,
        bytes: fs.statSync(heroPath).size,
        label: 'Close-up of rigged Boy Xing Suo, organic Gudu & bustling Island 1 village/wildlife',
        ...snap,
      });
    } else {
      await takeShot(page, '01-hero-xingsuo-gudu-island1-village-1920x1080.png', 'Close-up of rigged Boy Xing Suo, organic Gudu & bustling Island 1 village/wildlife');
    }
    const fpsIsland1 = await measureFps(page, 60);
    await page.evaluate(() => {
      window.__tcTest.exitPhotoMode();
      window.__game.setCameraView(0);
    });

    // 2a) Beat 1 Dwarf Mentor Tongzhan + strawberry 3D toy
    await page.evaluate(() => {
      window.__tcCampaignTest.startChapter('ch01', 'mentor_intro');
      window.__tcCampaignTest.interactToy();
    });
    await waitForPopulationReady(page, { minActors: 8, requireBoss: false });
    await settle(page, 850, 8);
    await takeShot(page, '02-beat1-dwarf-mentor-strawberry-toy-1920x1080.png', 'Four-Beat Theater Beat 1: Dwarf Mentor Tongzhan + strawberry 3D toy');

    // 2b) Beat 2 Companion briefing
    await page.evaluate(() => {
      window.__tcCampaignTest.startChapter('ch01', 'companion_brief');
    });
    await waitForPopulationReady(page, { minActors: 8, requireBoss: false });
    await settle(page, 650, 6);
    await takeShot(page, '03-beat2-companion-briefing-1920x1080.png', 'Four-Beat Theater Beat 2: Companion briefing');

    // 2c) Beat 3 3D Interactive Mini-Games across 6 tactile engines
    const miniGameShots = [
      { ch: 'ch01', file: '04-minigame-ch01-conveyor-press-1920x1080.png', label: 'Beat 3 Mini-Game ch01: BPE Conveyor Press' },
      { ch: 'ch02', file: '05-minigame-ch02-vector-slingshot-elves-1920x1080.png', label: 'Beat 3 Mini-Game ch02: 3D Vector Slingshot with Elves' },
      { ch: 'ch03', file: '06-minigame-ch03-royal-rope-carriages-1920x1080.png', label: 'Beat 3 Mini-Game ch03: Royal King & Queen RoPE Carriages' },
      { ch: 'ch04', file: '07-minigame-ch04-multihead-spotlights-1920x1080.png', label: 'Beat 3 Mini-Game ch04: Multi-Head Attention Spotlights' },
      { ch: 'ch06', file: '08-minigame-ch06-loss-valley-minecart-1920x1080.png', label: 'Beat 3 Mini-Game ch06: Loss Valley Minecart' },
      { ch: 'ch11', file: '09-minigame-ch11-trojan-xray-airlock-1920x1080.png', label: 'Beat 3 Mini-Game ch11: Trojan Horse X-Ray Airlock' },
    ];
    for (const item of miniGameShots) {
      await page.evaluate((chId) => {
        window.__tcCampaignTest.startChapter(chId, 'stage_play');
        window.__tcCampaignTest.playAction('hint_step');
      }, item.ch);
      await waitForPopulationReady(page, { minActors: 6, requireBoss: false });
      await settle(page, 850, 8);
      await takeShot(page, item.file, item.label);
    }
    const fpsCampaign = await measureFps(page, 60);

    // 2d) Beat 4B Boss Battles (Red Imp ch01, Trojan Horse ch11, Overfit Dragon ch12)
    const bossShots = [
      { ch: 'ch01', file: '10-boss-ch01-red-imp-1920x1080.png', label: 'Beat 4B Boss Duel ch01: Token-Swallowing Red Imp' },
      { ch: 'ch11', file: '11-boss-ch11-trojan-horse-1920x1080.png', label: 'Beat 4B Boss Duel ch11: Trojan Horse Construct' },
      { ch: 'ch12', file: '12-boss-ch12-overfit-dragon-1920x1080.png', label: 'Beat 4B Boss Duel ch12: Overfit Flame Dragon' },
    ];
    for (const item of bossShots) {
      await page.evaluate((chId) => {
        window.__tcCampaignTest.startChapter(chId, 'boss_duel');
      }, item.ch);
      await waitForPopulationReady(page, { minActors: 6, requireBoss: true });
      await settle(page, 900, 8);
      await takeShot(page, item.file, item.label);
    }

    // Also visit remaining chapters briefly so uniqueModelsLoaded reflects full cross-world asset variety
    for (const chId of ['ch05', 'ch07', 'ch08', 'ch09', 'ch10']) {
      await page.evaluate((c) => window.__tcCampaignTest.startChapter(c, 'boss_duel'), chId);
      await settle(page, 320, 3);
    }

    // 3) Custom Mini-Model Toy Studio live loss curves & chat trace
    await page.evaluate(() => {
      window.__tcCampaignTest.startChapter('ch12', 'mentor_intro');
      window.__tcCampaignTest.openStudio();
    });
    await settle(page, 300, 4);
    await page.click('[data-mms-act="forge"]');
    await settle(page, 1450, 8);
    const quickBtn = page.locator('[data-mms-quick]').first();
    if (await quickBtn.count()) {
      await quickBtn.click();
      await settle(page, 900, 6);
    }
    await takeShot(page, '13-mini-model-studio-curves-chat-1920x1080.png', 'Custom Mini-Model Toy Studio: live train/val loss curves & token/attention/MoE chat trace');
    await page.evaluate(() => window.__tcCampaignTest.closeStudio());

    // 4a) 12-Chapter Voyage Atlas (1920x1080)
    await page.evaluate(() => {
      window.__tcCampaignTest.openAtlas();
    });
    await settle(page, 420, 4);
    await takeShot(page, '14-voyage-atlas-12-chapters-1920x1080.png', '12-Chapter LLM Voyage Atlas (1920x1080)');
    await page.evaluate(() => window.__tcCampaignTest.closeAtlas());

    // 4b) Mobile portrait 390x844 layout (Theater + 3D Mini-Game + Voyage Atlas)
    await page.setViewportSize({ width: 390, height: 844 });
    await page.evaluate(() => {
      window.__tcCampaignTest.startChapter('ch02', 'stage_play');
    });
    await settle(page, 680, 6);
    await takeShot(page, '15-mobile-campaign-390x844.png', 'Mobile Portrait 390x844: Four-Beat Theater & 3D Slingshot Stage');

    await page.evaluate(() => {
      window.__tcCampaignTest.openAtlas();
    });
    await settle(page, 420, 4);
    await takeShot(page, '16-mobile-voyage-atlas-390x844.png', 'Mobile Portrait 390x844: 12-Chapter Voyage Atlas');

    const finalRichness = await page.evaluate(() => window.__tcCampaignTest.getRichnessStats());
    const manifestReport = {
      timestamp: new Date().toISOString(),
      fpsIsland1,
      fpsCampaign,
      finalRichness,
      screenshotCount: captured.length,
      screenshots: captured,
    };
    const reportPath = path.join(opts.outDir, 'showcase-manifest.json');
    fs.writeFileSync(reportPath, JSON.stringify(manifestReport, null, 2));
    console.log(JSON.stringify({
      ok: true,
      screenshotCount: captured.length,
      fpsIsland1,
      fpsCampaign,
      finalRichness,
      reportPath,
    }, null, 2));
  } finally {
    if (browser) await browser.close();
    server.close();
  }
}

await main();
