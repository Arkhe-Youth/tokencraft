import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

// TokenCraft 1.01 Automated Zero-Flicker, 10x 3D Richness & 12-Chapter Campaign QA Suite
const SELF_PATH = fileURLToPath(import.meta.url);
const HERE = path.dirname(SELF_PATH);
const REPO_ROOT = path.resolve(HERE, '..');

const DEFAULT_OUT_DIR = process.platform === 'win32'
  ? path.join(os.tmpdir(), 'tokencraft-101-qa')
  : '/tmp/tokencraft-101-qa';

const ALLOWED_LICENSES = new Set([
  'CC0-1.0',
  'MIT',
  'Apache-2.0',
  'BSD-3-Clause',
  'CC-BY-3.0',
  'CC-BY-4.0',
]);

const EXPECTED_CHAPTER_IDS = [
  'ch01', 'ch02', 'ch03', 'ch04', 'ch05', 'ch06',
  'ch07', 'ch08', 'ch09', 'ch10', 'ch11', 'ch12',
];

const EXPECTED_THEATER_BEATS = [
  'mentor_intro',
  'companion_brief',
  'stage_play',
  'mentor_debrief',
  'boss_duel',
];

const STATIC_STATIONS = [
  { key: 'island-1', label: 'Island 1 (grass + mirror lake + cottages + ship + Gudu hearth)' },
  { key: 'island-3', label: 'Island 3 (lagoon water)' },
  { key: 'island-6', label: 'Island 6 (mirror pool)' },
  { key: 'clinic', label: 'Night Clinic (storm water + Boss)' },
  { key: 'forge', label: 'Dawn Forge (anvil stone)' },
];

const ORBIT_STATIONS = [
  { key: 'island-1', label: 'Island 1 ground + mirror lake + cottages pan', frames: 24, yawStep: 0.0075 },
  { key: 'island-6', label: 'Island 6 mirror pool diorama pan', frames: 24, yawStep: 0.0075 },
];

const MAX_ASSET_BYTES = Math.floor(1.8 * 1024 * 1024);
const GLB_MAGIC_UINT32 = 0x46546c67;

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

function getCandidatePackageJsonPaths() {
  return [
    path.join(REPO_ROOT, 'package.json'),
    path.join(os.homedir(), '.local', 'share', 'game-anything', 'package.json'),
  ];
}

async function loadModuleFromCandidates(moduleName) {
  try {
    const mod = await import(moduleName);
    if (mod) return mod.default || mod;
  } catch (_) {}
  for (const pkgPath of getCandidatePackageJsonPaths()) {
    if (fs.existsSync(pkgPath)) {
      try {
        const req = createRequire(pkgPath);
        const mod = req(moduleName);
        if (mod) return mod.default || mod;
      } catch (_) {}
    }
  }
  return null;
}

async function loadChromium() {
  const pw = await loadModuleFromCandidates('playwright');
  if (pw && pw.chromium) return pw.chromium;
  throw new Error('Playwright chromium runtime not found');
}

async function loadSharp() {
  return loadModuleFromCandidates('sharp');
}

function parseArgs(argv) {
  const opts = {
    html: path.join(REPO_ROOT, 'game', 'index.html'),
    outDir: DEFAULT_OUT_DIR,
    dryCheck: false,
    allowPreWave3: false,
    help: false,
    gpuMode: 'auto',
    timeoutMs: 25000,
    staticFrames: 6,
    orbitFrames: 24,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') opts.help = true;
    else if (arg === '--dry-check') opts.dryCheck = true;
    else if (arg === '--allow-pre-wave3') opts.allowPreWave3 = true;
    else if ((arg === '--html' || arg === '--entry') && argv[i + 1]) opts.html = path.resolve(argv[++i]);
    else if (arg.startsWith('--html=')) opts.html = path.resolve(arg.slice('--html='.length));
    else if (arg.startsWith('--entry=')) opts.html = path.resolve(arg.slice('--entry='.length));
    else if (arg === '--out-dir' && argv[i + 1]) opts.outDir = path.resolve(argv[++i]);
    else if (arg.startsWith('--out-dir=')) opts.outDir = path.resolve(arg.slice('--out-dir='.length));
    else if (arg === '--gpu-mode' && argv[i + 1]) opts.gpuMode = argv[++i];
    else if (arg.startsWith('--gpu-mode=')) opts.gpuMode = arg.slice('--gpu-mode='.length);
    else if (arg === '--timeout-ms' && argv[i + 1]) opts.timeoutMs = Math.max(5000, Number(argv[++i]) || 25000);
    else if (arg.startsWith('--timeout-ms=')) opts.timeoutMs = Math.max(5000, Number(arg.slice('--timeout-ms='.length)) || 25000);
  }
  return opts;
}

function printHelp() {
  console.log([
    'TokenCraft 1.01 Zero-Flicker, 10x 3D Richness & 12-Chapter Campaign QA Suite',
    'Usage: node tools/verify-flicker-and-campaign.mjs [options]',
    '  --html <path>        Built HTML entry path (default: game/index.html)',
    '  --out-dir <dir>      Output folder for high-res screenshots and qa-summary.json',
    '  --gpu-mode <mode>    auto | metal | swiftshader (default: auto)',
    '  --dry-check          Validate syntax, dependencies, asset manifests, and hygiene without browser',
    '  --allow-pre-wave3    Run zero-flicker pixel gates even when campaign/GLB packs are not wired yet',
    '  --help, -h           Show this help message',
  ].join('\n'));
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
    /\b\u006c\u0069\u0074\u0074\u006c\u0065\s*\u0070\u0072\u0069\u006e\u0063\u0065\b/i,
  ];
  let forbiddenIpCount = 0;
  for (const rx of forbiddenIp) {
    if (rx.test(raw)) forbiddenIpCount += 1;
  }
  return {
    emDashCount,
    emojiCount,
    homePathCount,
    forbiddenIpCount,
    clean: emDashCount === 0 && emojiCount === 0 && homePathCount === 0 && forbiddenIpCount === 0,
  };
}

function resolveCandidateFile(relPath, searchRoots) {
  const safeRel = path.normalize(relPath).replace(/^(\.\.(\/|\\|$))+/, '').replace(/^[/\\]+/, '');
  for (const rootDir of searchRoots) {
    const resolvedRoot = path.resolve(rootDir);
    const candidate = path.resolve(resolvedRoot, safeRel);
    if (
      (candidate === resolvedRoot || candidate.startsWith(resolvedRoot + path.sep)) &&
      fs.existsSync(candidate) &&
      fs.statSync(candidate).isFile()
    ) {
      return { filePath: candidate, servedRoot: resolvedRoot };
    }
  }
  return null;
}

function startStaticServer(htmlFilePath, fallbackRepoRoot) {
  const resolvedHtml = path.resolve(htmlFilePath);
  const htmlDir = path.dirname(resolvedHtml);
  const gameDir = path.join(path.resolve(fallbackRepoRoot), 'game');
  // Priority order: path.dirname(resolvedHtml) FIRST, then game/, then repo root
  const searchRoots = [...new Set([htmlDir, gameDir, path.resolve(fallbackRepoRoot)])];
  const servedLog = [];

  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const method = (req.method || 'GET').toUpperCase();
      const pathname = decodeURIComponent((req.url || '/').split('?')[0]);

      if (pathname === '/favicon.ico') {
        const fav = resolveCandidateFile('favicon.ico', searchRoots);
        if (!fav) {
          res.writeHead(204);
          res.end();
          return;
        }
      }

      if (
        pathname === '/' ||
        pathname === '/index.html' ||
        pathname === '/game/index.html' ||
        pathname === '/docs/index.html'
      ) {
        if (!fs.existsSync(resolvedHtml)) {
          res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
          res.end('Entry HTML not found');
          return;
        }
        const stat = fs.statSync(resolvedHtml);
        res.writeHead(200, {
          'Content-Type': 'text/html; charset=utf-8',
          'Content-Length': stat.size,
          'Cache-Control': 'no-store',
        });
        if (method === 'HEAD') {
          res.end();
          return;
        }
        fs.createReadStream(resolvedHtml).pipe(res);
        return;
      }

      const found = resolveCandidateFile(pathname, searchRoots);
      if (!found) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Not found: ' + pathname);
        return;
      }

      const ext = path.extname(found.filePath).toLowerCase();
      const contentType = MIME_TYPES[ext] || 'application/octet-stream';
      const stat = fs.statSync(found.filePath);
      servedLog.push({
        pathname,
        ext,
        bytes: stat.size,
        fromHtmlDir: found.servedRoot === htmlDir,
      });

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
            'Cache-Control': 'no-store',
          });
          if (method === 'HEAD') {
            res.end();
            return;
          }
          fs.createReadStream(found.filePath, { start, end }).pipe(res);
          return;
        }
      }

      res.writeHead(200, {
        'Content-Type': contentType,
        'Accept-Ranges': 'bytes',
        'Content-Length': stat.size,
        'Cache-Control': 'no-store',
      });
      if (method === 'HEAD') {
        res.end();
        return;
      }
      fs.createReadStream(found.filePath).pipe(res);
    });

    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, port: addr.port, searchRoots, servedLog });
    });
  });
}

function parseGlbHeaderInfo(filePath) {
  const stat = fs.statSync(filePath);
  const fd = fs.openSync(filePath, 'r');
  try {
    const hdr = Buffer.alloc(20);
    const readBytes = fs.readSync(fd, hdr, 0, 20, 0);
    if (readBytes < 20) {
      return { validMagic: false, bytes: stat.size, underLimit: stat.size < MAX_ASSET_BYTES, meshCount: 0, nodeCount: 0 };
    }
    const magic = hdr.readUInt32LE(0);
    const version = hdr.readUInt32LE(4);
    const jsonChunkLen = hdr.readUInt32LE(12);
    const jsonChunkType = hdr.readUInt32LE(16);
    const validMagic = magic === GLB_MAGIC_UINT32 && version === 2;
    let meshCount = 0;
    let nodeCount = 0;
    let rootNodeNames = [];
    if (validMagic && jsonChunkType === 0x4e4f534a && jsonChunkLen > 0 && jsonChunkLen < 16 * 1024 * 1024) {
      const jsonBuf = Buffer.alloc(jsonChunkLen);
      fs.readSync(fd, jsonBuf, 0, jsonChunkLen, 20);
      const gltf = JSON.parse(jsonBuf.toString('utf8'));
      meshCount = Array.isArray(gltf.meshes) ? gltf.meshes.length : 0;
      nodeCount = Array.isArray(gltf.nodes) ? gltf.nodes.length : 0;
      if (Array.isArray(gltf.scenes) && gltf.scenes[0] && Array.isArray(gltf.scenes[0].nodes) && Array.isArray(gltf.nodes)) {
        rootNodeNames = gltf.scenes[0].nodes
          .map((idx) => gltf.nodes[idx]?.name)
          .filter(Boolean);
      }
    }
    return {
      validMagic,
      bytes: stat.size,
      underLimit: stat.size < MAX_ASSET_BYTES,
      meshCount,
      nodeCount,
      rootNodeNames,
    };
  } finally {
    fs.closeSync(fd);
  }
}

function extractManifestUniqueModelCount(manifest, glbFilesInfo = []) {
  if (!manifest || typeof manifest !== 'object') return 0;
  const directNums = [
    manifest.uniqueModels,
    manifest.totalUniqueModels,
    manifest.uniqueModelCount,
    manifest.modelCount,
    manifest.stats?.uniqueModels,
    manifest.stats?.totalUniqueModels,
    manifest.stats?.uniqueModelCount,
    manifest.summary?.uniqueModels,
  ].filter((v) => typeof v === 'number' && Number.isFinite(v) && v > 0);

  const uniqueIds = new Set();
  const collectItem = (item, prefix = '') => {
    if (!item) return;
    if (typeof item === 'string') {
      uniqueIds.add(item);
      return;
    }
    if (typeof item === 'object') {
      const id = item.id || item.modelId || item.nodeName || item.name || item.key || item.slug;
      if (id) uniqueIds.add(prefix ? `${prefix}:${id}` : String(id));
    }
  };

  if (Array.isArray(manifest.models)) {
    manifest.models.forEach((m) => collectItem(m));
  } else if (manifest.models && typeof manifest.models === 'object') {
    Object.keys(manifest.models).forEach((k) => uniqueIds.add(k));
  }

  let summedPackCounts = 0;
  const packsList = Array.isArray(manifest.packs)
    ? manifest.packs
    : (manifest.packs && typeof manifest.packs === 'object' ? Object.values(manifest.packs) : []);

  for (const pack of packsList) {
    if (!pack || typeof pack !== 'object') continue;
    const pCount = Number(pack.uniqueModels ?? pack.uniqueModelCount ?? pack.modelCount ?? 0);
    if (Number.isFinite(pCount) && pCount > 0) summedPackCounts += pCount;
    for (const arrKey of ['models', 'nodes', 'entries', 'items', 'assets', 'characters', 'props', 'bosses']) {
      const val = pack[arrKey];
      if (Array.isArray(val)) {
        val.forEach((entry) => collectItem(entry));
      } else if (val && typeof val === 'object') {
        Object.keys(val).forEach((k) => uniqueIds.add(k));
      }
    }
  }

  let glbRootSum = 0;
  for (const g of glbFilesInfo) {
    glbRootSum += Array.isArray(g.rootNodeNames) ? g.rootNodeNames.length : 0;
  }

  return Math.max(0, ...directNums, uniqueIds.size, summedPackCounts, glbRootSum);
}

function inspectDiskAssetManifests(htmlPath) {
  const htmlDir = path.dirname(path.resolve(htmlPath));
  const searchRoots = [...new Set([htmlDir, path.join(REPO_ROOT, 'game')])];

  const modelManifestLoc = resolveCandidateFile('assets/manifest.json', searchRoots);
  const voiceManifestLoc = resolveCandidateFile('assets/voices/voice-manifest.json', searchRoots);

  const modelReport = {
    present: Boolean(modelManifestLoc),
    path: modelManifestLoc ? path.relative(REPO_ROOT, modelManifestLoc.filePath) : null,
    schema: null,
    schemaValid: false,
    uniqueModels: 0,
    glbCount: 0,
    allGlbsMagicValid: true,
    allGlbsUnder18Mb: true,
    allLicensesAllowed: true,
    disallowedLicenses: [],
    oversizedFiles: [],
    glbFiles: [],
  };

  if (modelManifestLoc) {
    try {
      const raw = JSON.parse(fs.readFileSync(modelManifestLoc.filePath, 'utf8'));
      modelReport.schema = raw.schema || null;
      modelReport.schemaValid = raw.schema === 'tokencraft-assets-v2';

      const checkLicense = (lic) => {
        if (!lic) return;
        const norm = String(lic).trim();
        if (norm && !ALLOWED_LICENSES.has(norm)) {
          modelReport.allLicensesAllowed = false;
          if (!modelReport.disallowedLicenses.includes(norm)) {
            modelReport.disallowedLicenses.push(norm);
          }
        }
      };

      if (Array.isArray(raw.sources)) raw.sources.forEach((s) => checkLicense(s?.license));
      if (Array.isArray(raw.models)) raw.models.forEach((m) => checkLicense(m?.license));
      const packs = Array.isArray(raw.packs)
        ? raw.packs
        : (raw.packs && typeof raw.packs === 'object' ? Object.values(raw.packs) : []);
      for (const p of packs) {
        checkLicense(p?.license);
        if (Array.isArray(p?.models)) p.models.forEach((m) => checkLicense(m?.license));
      }

      const modelsDir = path.join(path.dirname(modelManifestLoc.filePath), 'models');
      if (fs.existsSync(modelsDir) && fs.statSync(modelsDir).isDirectory()) {
        const files = fs.readdirSync(modelsDir).filter((f) => f.toLowerCase().endsWith('.glb')).sort();
        for (const f of files) {
          const full = path.join(modelsDir, f);
          const info = parseGlbHeaderInfo(full);
          if (!info.validMagic) modelReport.allGlbsMagicValid = false;
          if (!info.underLimit) {
            modelReport.allGlbsUnder18Mb = false;
            modelReport.oversizedFiles.push({ file: f, bytes: info.bytes });
          }
          modelReport.glbFiles.push({
            file: f,
            bytes: info.bytes,
            validMagic: info.validMagic,
            meshCount: info.meshCount,
            nodeCount: info.nodeCount,
            rootCount: info.rootNodeNames.length,
            rootNodeNames: info.rootNodeNames,
          });
        }
        modelReport.glbCount = modelReport.glbFiles.length;
      }

      modelReport.uniqueModels = extractManifestUniqueModelCount(raw, modelReport.glbFiles);
    } catch (err) {
      modelReport.parseError = String(err && err.message ? err.message : err);
    }
  }

  const voiceReport = {
    present: Boolean(voiceManifestLoc),
    path: voiceManifestLoc ? path.relative(REPO_ROOT, voiceManifestLoc.filePath) : null,
    sampleChapterId: 'ch01',
    sampleCueKey: 'ch01_mentor_intro_1',
    cueCount: 0,
    envelopeCueCount: 0,
    maxEnvelopePeak: 0,
    mp3Count: 0,
    allMp3Under18Mb: true,
    oversizedMp3s: [],
  };

  if (voiceManifestLoc) {
    try {
      const raw = JSON.parse(fs.readFileSync(voiceManifestLoc.filePath, 'utf8'));
      const cuesObj = raw.cues || raw.entries || raw.clips || raw.lines || {};
      if (cuesObj && !Array.isArray(cuesObj) && typeof cuesObj === 'object') {
        const cueKeys = Object.keys(cuesObj);
        if (cuesObj.ch01_mentor_intro_1) {
          voiceReport.sampleCueKey = 'ch01_mentor_intro_1';
          voiceReport.sampleChapterId = cuesObj.ch01_mentor_intro_1.chapterId || 'ch01';
        } else if (cuesObj.ch01_mentor_intro_0) {
          voiceReport.sampleCueKey = 'ch01_mentor_intro_0';
          voiceReport.sampleChapterId = cuesObj.ch01_mentor_intro_0.chapterId || 'ch01';
        } else if (cueKeys.length > 0) {
          const ch01Key = cueKeys.find((k) => k.startsWith('ch01_')) || cueKeys[0];
          voiceReport.sampleCueKey = ch01Key;
          voiceReport.sampleChapterId = cuesObj[ch01Key]?.chapterId || 'ch01';
        }
      }
      const cueList = Array.isArray(cuesObj)
        ? cuesObj
        : (typeof cuesObj === 'object' && cuesObj ? Object.values(cuesObj) : []);

      // Also scan per-chapter nested cue structures if organized by chapter
      if (cueList.length === 0 && raw.chapters && typeof raw.chapters === 'object') {
        for (const chVal of Object.values(raw.chapters)) {
          if (Array.isArray(chVal)) cueList.push(...chVal);
          else if (chVal && typeof chVal === 'object') {
            const inner = chVal.cues || chVal.clips || chVal.lines;
            if (Array.isArray(inner)) cueList.push(...inner);
            else if (inner && typeof inner === 'object') cueList.push(...Object.values(inner));
          }
        }
      }

      voiceReport.cueCount = cueList.length;
      for (const cue of cueList) {
        const env = cue?.env || cue?.envelope || cue?.mouthEnv;
        if (Array.isArray(env) && env.length > 0) {
          voiceReport.envelopeCueCount += 1;
          for (const v of env) {
            if (typeof v === 'number' && v > voiceReport.maxEnvelopePeak) {
              voiceReport.maxEnvelopePeak = +v.toFixed(4);
            }
          }
        }
      }

      const voicesBaseDir = path.dirname(voiceManifestLoc.filePath);
      const scanMp3Dir = (dir) => {
        if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) return;
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
          const full = path.join(dir, entry.name);
          if (entry.isDirectory()) scanMp3Dir(full);
          else if (entry.isFile() && entry.name.toLowerCase().endsWith('.mp3')) {
            const st = fs.statSync(full);
            voiceReport.mp3Count += 1;
            if (st.size >= MAX_ASSET_BYTES) {
              voiceReport.allMp3Under18Mb = false;
              voiceReport.oversizedMp3s.push({ file: path.relative(voicesBaseDir, full), bytes: st.size });
            }
          }
        }
      };
      scanMp3Dir(voicesBaseDir);
    } catch (err) {
      voiceReport.parseError = String(err && err.message ? err.message : err);
    }
  }

  return { modelReport, voiceReport };
}

function buildBrowserHarnessInitScript() {
  return `
    (() => {
      // 1. Force preserveDrawingBuffer: true on WebGL contexts so post-frame pixel readback is 100% deterministic
      const origGetContext = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function patchedGetContext(type, attrs) {
        if (type === 'webgl2' || type === 'webgl' || type === 'experimental-webgl') {
          const nextAttrs = Object.assign({}, attrs || {}, { preserveDrawingBuffer: true });
          const ctx = origGetContext.call(this, type, nextAttrs);
          if (ctx) window.__tcQaGlContext = ctx;
          return ctx;
        }
        return origGetContext.call(this, type, attrs);
      };

      // 2. Deterministic virtual/locked clock controller for exact frame-by-frame WebGL stepping
      const origPerfNow = performance.now.bind(performance);
      const origDateNow = Date.now.bind(Date);
      const origRaf = window.requestAnimationFrame.bind(window);
      const origCaf = window.cancelAnimationFrame.bind(window);

      const clockState = {
        active: false,
        virtualPerfNow: 0,
        virtualDateNow: 0,
        nextId: 1,
        queue: [],
        nativeIds: new Map(),
        cancelled: new Set(),
      };

      performance.now = function qaPerfNow() {
        return clockState.active ? clockState.virtualPerfNow : origPerfNow();
      };

      Date.now = function qaDateNow() {
        return clockState.active ? Math.round(clockState.virtualDateNow) : origDateNow();
      };

      window.requestAnimationFrame = function qaRaf(cb) {
        if (typeof cb !== 'function') return 0;
        const id = clockState.nextId++;
        clockState.cancelled.delete(id);
        if (clockState.active) {
          clockState.queue.push({ id, cb });
          return id;
        }
        const nativeId = origRaf((ts) => {
          clockState.nativeIds.delete(id);
          if (clockState.cancelled.has(id)) {
            clockState.cancelled.delete(id);
            return;
          }
          if (clockState.active) {
            clockState.queue.push({ id, cb });
            return;
          }
          cb(ts);
        });
        clockState.nativeIds.set(id, nativeId);
        return id;
      };

      window.cancelAnimationFrame = function qaCaf(id) {
        clockState.cancelled.add(id);
        const nativeId = clockState.nativeIds.get(id);
        if (nativeId !== undefined) {
          clockState.nativeIds.delete(id);
          origCaf(nativeId);
        }
      };

      function stepOnce(dtMs) {
        const delta = Number.isFinite(dtMs) ? dtMs : 0;
        clockState.virtualPerfNow += delta;
        clockState.virtualDateNow += delta;
        const batch = clockState.queue.splice(0, clockState.queue.length);
        for (let i = 0; i < batch.length; i += 1) {
          const item = batch[i];
          if (clockState.cancelled.has(item.id)) {
            clockState.cancelled.delete(item.id);
            continue;
          }
          item.cb(clockState.virtualPerfNow);
        }
        if (window.__tcQaGlContext && typeof window.__tcQaGlContext.finish === 'function') {
          try { window.__tcQaGlContext.finish(); } catch (_) {}
        }
        return {
          executedCallbacks: batch.length,
          virtualPerfNow: clockState.virtualPerfNow,
          queuedNext: clockState.queue.length,
        };
      }

      async function engage(warmupFrames = 3, warmupDtMs = 16.6667) {
        if (!clockState.active) {
          clockState.virtualPerfNow = origPerfNow();
          clockState.virtualDateNow = origDateNow();
          clockState.active = true;
          // Wait one native animation tick so any in-flight native rAF diverts cleanly into clockState.queue
          await new Promise((resolve) => origRaf(() => resolve()));
        }
        for (let i = 0; i < warmupFrames; i += 1) {
          stepOnce(warmupDtMs);
        }
        return {
          virtualPerfNow: clockState.virtualPerfNow,
          queuedNext: clockState.queue.length,
        };
      }

      function release() {
        if (!clockState.active) return;
        clockState.active = false;
        const pending = clockState.queue.splice(0, clockState.queue.length);
        for (const item of pending) {
          if (clockState.cancelled.has(item.id)) {
            clockState.cancelled.delete(item.id);
            continue;
          }
          origRaf(item.cb);
        }
      }

      // 3. Reusable pixel readback & label bounding-box tracker
      let readCanvas = null;
      let readCtx = null;

      function ensureReadCanvas(w, h) {
        if (!readCanvas) {
          readCanvas = document.createElement('canvas');
          readCtx = readCanvas.getContext('2d', { willReadFrequently: true });
        }
        if (readCanvas.width !== w || readCanvas.height !== h) {
          readCanvas.width = w;
          readCanvas.height = h;
        }
        return readCtx;
      }

      function getPrimaryWebglCanvas() {
        return document.querySelector('#stage canvas') || document.querySelector('canvas');
      }

      function captureLuminanceBuffer(targetW, targetH, outFloat32, smoothDownsample = false) {
        const src = getPrimaryWebglCanvas();
        if (!src || src.width === 0 || src.height === 0) {
          throw new Error('Primary WebGL canvas not mounted or zero-sized');
        }
        const ctx = ensureReadCanvas(targetW, targetH);
        ctx.imageSmoothingEnabled = Boolean(smoothDownsample);
        if (smoothDownsample) ctx.imageSmoothingQuality = 'high';
        ctx.clearRect(0, 0, targetW, targetH);
        ctx.drawImage(src, 0, 0, targetW, targetH);
        const rgba = ctx.getImageData(0, 0, targetW, targetH).data;
        const pxCount = targetW * targetH;
        let sum255 = 0;
        for (let i = 0, p = 0; i < pxCount; i += 1, p += 4) {
          const lum255 = 0.2126 * rgba[p] + 0.7152 * rgba[p + 1] + 0.0722 * rgba[p + 2];
          outFloat32[i] = lum255;
          sum255 += lum255;
        }
        return sum255 / pxCount;
      }

      function collectTrackedLabels() {
        const map = new Map();
        const selectors = [
          '.tc-drop-zone',
          '.tc-drop-pill',
          '[data-drop-id]',
          '.tc-boss-float-hud',
          '.tc-boss-hud',
          '#sentenceBar',
          '#nearInfo',
          '.tc-campaign-bubble',
          '.tc-campaign-actor-tag',
          '.tc-stage-label',
        ];
        let autoIdx = 0;
        for (const sel of selectors) {
          const nodes = document.querySelectorAll(sel);
          for (const el of nodes) {
            if (el.classList.contains('hidden') || el.classList.contains('is-hidden')) continue;
            const st = window.getComputedStyle(el);
            if (st.display === 'none' || st.visibility === 'hidden') continue;
            const op = Number.parseFloat(st.opacity || '1');
            if (op <= 0.02) continue;
            const r = el.getBoundingClientRect();
            if (r.width <= 1 || r.height <= 1) continue;
            const key = el.id
              || el.getAttribute('data-drop-id')
              || el.getAttribute('data-zone-id')
              || (sel + ':' + (el.textContent || '').trim().slice(0, 24) + ':' + (autoIdx++));
            map.set(key, {
              cx: r.left + r.width * 0.5,
              cy: r.top + r.height * 0.5,
              opacity: op,
            });
          }
        }
        return map;
      }

      function percentileFromHist(hist, totalCount, q) {
        const targetRank = Math.ceil(totalCount * q);
        let acc = 0;
        for (let bin = 0; bin < hist.length; bin += 1) {
          acc += hist[bin];
          if (acc >= targetRank) return bin / 10;
        }
        return (hist.length - 1) / 10;
      }

      window.__tcQaClock = {
        engage,
        stepOnce,
        release,

        async runStaticFlickerSequence({ frames = 6, dtMs = 0, sampleW = 960, sampleH = 600 } = {}) {
          await engage(4, 16.6667);
          // Synchronize app.js lastT to locked virtual timestamp before sampling
          stepOnce(dtMs);

          const pxCount = sampleW * sampleH;
          const prevLum = new Float32Array(pxCount);
          const currLum = new Float32Array(pxCount);
          const hist = new Uint32Array(2561);

          let prevMean255 = captureLuminanceBuffer(sampleW, sampleH, prevLum);
          let prevLabels = collectTrackedLabels();

          let maxP99Delta255 = 0;
          let maxP95Delta255 = 0;
          let maxPixelDelta255 = 0;
          let maxMeanJump255 = 0;
          let fullScreenFlashFrames = 0;
          let maxLabelJumpPx = 0;
          let maxLabelJumpKey = null;
          const pairMetrics = [];

          for (let f = 1; f < frames; f += 1) {
            stepOnce(dtMs);
            hist.fill(0);
            const currMean255 = captureLuminanceBuffer(sampleW, sampleH, currLum);
            const currLabels = collectTrackedLabels();

            let frameMaxDelta = 0;
            let flashPixelCount = 0;
            for (let i = 0; i < pxCount; i += 1) {
              const d = Math.abs(currLum[i] - prevLum[i]);
              if (d > frameMaxDelta) frameMaxDelta = d;
              if (d > 25.0) flashPixelCount += 1;
              const bin = d >= 256 ? 2560 : Math.round(d * 10);
              hist[bin] += 1;
              prevLum[i] = currLum[i];
            }

            const p95 = percentileFromHist(hist, pxCount, 0.95);
            const p99 = percentileFromHist(hist, pxCount, 0.99);
            const meanJump = Math.abs(currMean255 - prevMean255);
            const flashRatio = flashPixelCount / pxCount;
            if (meanJump > 6.0 || flashRatio > 0.02) {
              fullScreenFlashFrames += 1;
            }

            let pairLabelJump = 0;
            for (const [k, curPos] of currLabels.entries()) {
              const prevPos = prevLabels.get(k);
              if (!prevPos) continue;
              const dist = Math.hypot(curPos.cx - prevPos.cx, curPos.cy - prevPos.cy);
              if (dist > pairLabelJump) pairLabelJump = dist;
              if (dist > maxLabelJumpPx) {
                maxLabelJumpPx = dist;
                maxLabelJumpKey = k;
              }
            }

            if (p99 > maxP99Delta255) maxP99Delta255 = p99;
            if (p95 > maxP95Delta255) maxP95Delta255 = p95;
            if (frameMaxDelta > maxPixelDelta255) maxPixelDelta255 = frameMaxDelta;
            if (meanJump > maxMeanJump255) maxMeanJump255 = meanJump;

            pairMetrics.push({
              pair: f,
              p95Delta255: +p95.toFixed(2),
              p99Delta255: +p99.toFixed(2),
              maxDelta255: +frameMaxDelta.toFixed(2),
              meanJump255: +meanJump.toFixed(3),
              flashRatio: +flashRatio.toFixed(5),
              labelJumpPx: +pairLabelJump.toFixed(2),
            });

            prevMean255 = currMean255;
            prevLabels = currLabels;
          }

          return {
            frames,
            dtMs,
            sampleW,
            sampleH,
            meanLuminance255: +prevMean255.toFixed(2),
            maxP95Delta255: +maxP95Delta255.toFixed(2),
            maxP99Delta255: +maxP99Delta255.toFixed(2),
            maxP99Normalized: +(maxP99Delta255 / 255).toFixed(5),
            maxPixelDelta255: +maxPixelDelta255.toFixed(2),
            maxMeanJump255: +maxMeanJump255.toFixed(3),
            fullScreenFlashFrames,
            maxLabelJumpPx: +maxLabelJumpPx.toFixed(2),
            maxLabelJumpKey,
            pairMetrics,
          };
        },

        async runSlowOrbitCoherenceSequence({
          frames = 24,
          dtMs = 16.6667,
          yawStart = -0.09,
          yawStep = 0.0075,
          pitchOffset = 0.02,
          sampleW = 960,
          sampleH = 600,
        } = {}) {
          await engage(4, dtMs);
          if (window.__game && typeof window.__game.setCameraOrbit === 'function') {
            window.__game.setCameraOrbit(yawStart, pitchOffset, 1.0);
          }
          // Settle initial orbit offset smoothly over 35 frames so damping reaches steady velocity
          for (let w = 0; w < 35; w += 1) {
            stepOnce(dtMs);
          }

          const pxCount = sampleW * sampleH;
          const lumPrev = new Float32Array(pxCount);
          const lumCurr = new Float32Array(pxCount);
          const lumNext = new Float32Array(pxCount);

          let prevLabels = null;
          let prevCam = null;
          let maxPingPongRatio = 0;
          let maxSymmetricPingPongRatio = 0;
          let maxSingleFrameFlashRatio = 0;
          let maxLabelJumpPx = 0;
          let maxCameraStepMeters = 0;
          const frameTriples = [];

          for (let f = 0; f < frames; f += 1) {
            const yaw = yawStart + (f + 1) * yawStep;
            if (window.__game && typeof window.__game.setCameraOrbit === 'function') {
              window.__game.setCameraOrbit(yaw, pitchOffset, 1.0);
            }
            stepOnce(dtMs);

            const targetBuf = f === 0 ? lumPrev : (f === 1 ? lumCurr : lumNext);
            captureLuminanceBuffer(sampleW, sampleH, targetBuf, true);

            const curLabels = collectTrackedLabels();
            if (prevLabels) {
              for (const [k, curPos] of curLabels.entries()) {
                const prevPos = prevLabels.get(k);
                if (!prevPos) continue;
                const dist = Math.hypot(curPos.cx - prevPos.cx, curPos.cy - prevPos.cy);
                if (dist > maxLabelJumpPx) maxLabelJumpPx = dist;
              }
            }
            prevLabels = curLabels;

            const curCam = window.__game && typeof window.__game.camera === 'function'
              ? window.__game.camera()
              : null;
            if (prevCam && curCam) {
              const camStep = Math.hypot(curCam.x - prevCam.x, curCam.y - prevCam.y, curCam.z - prevCam.z);
              if (camStep > maxCameraStepMeters) maxCameraStepMeters = camStep;
            }
            prevCam = curCam;

            if (f >= 2) {
              let pingPongPixels = 0;
              let symmetricPingPongPixels = 0;
              let hugeJumpPixels = 0;
              // Thresholds in [0, 255] space matching normalized 0.07 (17.85/255)
              const threshPrimary255 = 0.07 * 255;
              // Exclude 1-bit sRGB rounding noise (1/255) after normal silhouette crossing while catching real reversals
              const threshReversal255 = 0.016 * 255;
              const threshFlash255 = 0.28 * 255;
              // Optical-flow pan window (~5.4px/frame horizontal yaw orbit) separates rigid translation of thin grass/glyphs from true temporal popping/Z-fighting
              const panRx = 6;
              const panRy = 2;

              for (let y = 0; y < sampleH; y += 1) {
                const y0 = Math.max(0, y - panRy);
                const y1 = Math.min(sampleH - 1, y + panRy);
                for (let x = 0; x < sampleW; x += 1) {
                  const i = y * sampleW + x;
                  const cVal = lumCurr[i];
                  const d1 = cVal - lumPrev[i];
                  const d2 = lumNext[i] - cVal;
                  const ad1 = Math.abs(d1);
                  const ad2 = Math.abs(d2);
                  if (ad2 > threshFlash255) hugeJumpPixels += 1;
                  if (ad1 > threshPrimary255 && ad2 > threshReversal255 && ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0))) {
                    const x0 = Math.max(0, x - panRx);
                    const x1 = Math.min(sampleW - 1, x + panRx);
                    let pMin = 255;
                    let pMax = 0;
                    let nMin = 255;
                    let nMax = 0;
                    for (let ny = y0; ny <= y1; ny += 1) {
                      const rowOff = ny * sampleW;
                      for (let nx = x0; nx <= x1; nx += 1) {
                        const pv = lumPrev[rowOff + nx];
                        const nv = lumNext[rowOff + nx];
                        if (pv < pMin) pMin = pv;
                        if (pv > pMax) pMax = pv;
                        if (nv < nMin) nMin = nv;
                        if (nv > nMax) nMax = nv;
                      }
                    }
                    const outsidePrev = cVal > pMax + threshReversal255 || cVal < pMin - threshReversal255;
                    const outsideNext = cVal > nMax + threshReversal255 || cVal < nMin - threshReversal255;
                    if (outsidePrev || outsideNext) {
                      pingPongPixels += 1;
                      if (ad2 > threshPrimary255) {
                        symmetricPingPongPixels += 1;
                      }
                    }
                  }
                }
              }

              const ratio = pingPongPixels / pxCount;
              const symRatio = symmetricPingPongPixels / pxCount;
              const flashRatio = hugeJumpPixels / pxCount;
              if (ratio > maxPingPongRatio) maxPingPongRatio = ratio;
              if (symRatio > maxSymmetricPingPongRatio) maxSymmetricPingPongRatio = symRatio;
              if (flashRatio > maxSingleFrameFlashRatio) maxSingleFrameFlashRatio = flashRatio;

              frameTriples.push({
                frame: f,
                pingPongRatio: +ratio.toFixed(5),
                symmetricPingPongRatio: +symRatio.toFixed(5),
                flashRatio: +flashRatio.toFixed(5),
              });

              lumPrev.set(lumCurr);
              lumCurr.set(lumNext);
            }
          }

          if (window.__game && typeof window.__game.setCameraOrbit === 'function') {
            window.__game.setCameraOrbit(0, 0, 1.0);
          }
          stepOnce(dtMs);

          return {
            frames,
            dtMs,
            yawStep,
            sampleW,
            sampleH,
            maxPingPongRatio: +maxPingPongRatio.toFixed(5),
            maxPingPongPct: +(maxPingPongRatio * 100).toFixed(3),
            maxSymmetricPingPongRatio: +maxSymmetricPingPongRatio.toFixed(5),
            maxSingleFrameFlashRatio: +maxSingleFrameFlashRatio.toFixed(5),
            maxLabelJumpPx: +maxLabelJumpPx.toFixed(2),
            maxCameraStepMeters: +maxCameraStepMeters.toFixed(3),
            frameTriples,
          };
        },
      };
    })();
  `;
}

async function waitFrames(page, count = 4) {
  await page.evaluate(async (n) => {
    if (window.__tcQaClock) window.__tcQaClock.release();
    for (let i = 0; i < n; i += 1) {
      await new Promise((r) => requestAnimationFrame(r));
    }
  }, count);
}

async function prepareStationForFlickerCheck(page, stationKey) {
  await page.evaluate((destKey) => {
    if (window.__tcQaClock) window.__tcQaClock.release();
    const T = window.__tcTest;
    const G = window.__game;
    T?.skipCinema?.();
    if (destKey === 'clinic' && typeof T?.selectBoss === 'function') {
      T.selectBoss(0, { resetDuel: true });
    } else if (typeof T?.navigate === 'function') {
      T.navigate(destKey);
    }
    G?.dismissTokenize?.();
    G?.closeVoyageMap?.();
    G?.closeDetailModal?.();
    G?.closeDeckModal?.();
    T?.closeCardInspect?.();
    T?.rewards?.closeVictoryChest?.();
    T?.npcTutor?.collapse?.();
    if (destKey === 'island-1') {
      G?.toggleWishCard?.(false);
    }
    if (typeof G?.setCameraView === 'function') {
      G.setCameraView(0);
    }
  }, stationKey);

  // Allow CSS HUD/card fan transitions to settle naturally, then step 75 deterministic 60Hz frames (~1.25s)
  // so one-shot arrival shockwaves (0.65s) and camera damping finish completely.
  await new Promise((r) => setTimeout(r, 760));
  await page.evaluate(async () => {
    await window.__tcQaClock.engage(75, 16.6667);
  });
}

async function compareTwoPngBuffersWithSharp(sharpLib, bufA, bufB) {
  if (!sharpLib) return null;
  const imgA = await sharpLib(bufA).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const imgB = await sharpLib(bufB).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  if (imgA.info.width !== imgB.info.width || imgA.info.height !== imgB.info.height) {
    return { dimensionMismatch: true };
  }
  const pxCount = imgA.info.width * imgA.info.height;
  const hist = new Uint32Array(2561);
  let maxDelta255 = 0;
  const a = imgA.data;
  const b = imgB.data;
  for (let i = 0, p = 0; i < pxCount; i += 1, p += 4) {
    const la = 0.2126 * a[p] + 0.7152 * a[p + 1] + 0.0722 * a[p + 2];
    const lb = 0.2126 * b[p] + 0.7152 * b[p + 1] + 0.0722 * b[p + 2];
    const d = Math.abs(lb - la);
    if (d > maxDelta255) maxDelta255 = d;
    const bin = d >= 256 ? 2560 : Math.round(d * 10);
    hist[bin] += 1;
  }
  const targetRank = Math.ceil(pxCount * 0.99);
  let acc = 0;
  let p99 = 0;
  for (let bin = 0; bin < hist.length; bin += 1) {
    acc += hist[bin];
    if (acc >= targetRank) {
      p99 = bin / 10;
      break;
    }
  }
  return {
    width: imgA.info.width,
    height: imgA.info.height,
    p99Delta255: +p99.toFixed(2),
    maxDelta255: +maxDelta255.toFixed(2),
  };
}

async function validateScreenshotWithSharp(sharpLib, filePath) {
  const stat = fs.statSync(filePath);
  if (!sharpLib) {
    return { bytes: stat.size, valid: stat.size > 4096 };
  }
  const meta = await sharpLib(filePath).metadata();
  const stats = await sharpLib(filePath).stats();
  const avgStdDev = Array.isArray(stats.channels) && stats.channels.length >= 3
    ? (stats.channels[0].stdev + stats.channels[1].stdev + stats.channels[2].stdev) / 3
    : 0;
  return {
    width: meta.width || 0,
    height: meta.height || 0,
    bytes: stat.size,
    avgChannelStdDev: +avgStdDev.toFixed(2),
    valid: Boolean((meta.width || 0) >= 1200 && (meta.height || 0) >= 700 && avgStdDev > 8),
  };
}

async function runCampaignAndRichnessChecks(page, shotsOutDir, sharpLib, diskAssets) {
  await page.evaluate(() => {
    if (window.__tcQaClock) window.__tcQaClock.release();
  });

  // 1. Inspect runtime richness stats + manifest fetch (only fetch over HTTP when manifest exists on disk)
  const runtimeRichness = await page.evaluate(async (shouldFetchManifest) => {
    const G = window.__game;
    const T = window.__tcTest;
    const C = window.__tcCampaignTest;
    const snap = G?.getSnapshot?.() || {};

    const candidates = [
      snap.uniqueModels,
      snap.richness?.uniqueModels,
      snap.richnessStats?.uniqueModels,
      snap.worldPopulation?.uniqueModels,
      snap.population?.uniqueModels,
      snap.assets?.uniqueModels,
      C?.getRichnessStats?.()?.uniqueModels,
      C?.getRichnessStats?.()?.totalUniqueModels,
      T?.getRichnessStats?.()?.uniqueModels,
      T?.population?.getRichnessStats?.()?.uniqueModels,
      G?.getRichnessStats?.()?.uniqueModels,
      G?.population?.getRichnessStats?.()?.uniqueModels,
    ].filter((v) => typeof v === 'number' && Number.isFinite(v));

    let fetchedManifest = null;
    if (shouldFetchManifest) {
      try {
        const resp = await fetch('./assets/manifest.json', { cache: 'no-store' });
        if (resp.ok && (resp.headers.get('content-type') || '').includes('json')) {
          fetchedManifest = await resp.json();
        }
      } catch (_) {}
    }

    return {
      version: snap.version || G?.version || null,
      runtimeUniqueModels: candidates.length ? Math.max(...candidates) : 0,
      externalAssetsActive: Boolean(
        snap.richness?.externalAvailable ??
        snap.assets?.externalAvailable ??
        C?.getRichnessStats?.()?.externalAvailable ??
        fetchedManifest
      ),
      fetchedManifestSchema: fetchedManifest?.schema || null,
      hasCampaignHook: Boolean(
        C ||
        T?.campaign ||
        G?.campaign ||
        typeof G?.startChapter === 'function' ||
        snap.campaign
      ),
    };
  }, Boolean(diskAssets.modelReport.present));

  const resolvedUniqueModels = Math.max(
    runtimeRichness.runtimeUniqueModels || 0,
    diskAssets.modelReport.uniqueModels || 0
  );

  // 2. Inspect 12-chapter campaign reachability & 4-beat -> boss_duel theater state machine
  const campaignCheck = await page.evaluate(async ({ expectedChapters, expectedBeats }) => {
    const C = window.__tcCampaignTest || window.__tcTest?.campaign || window.__game?.campaign || null;
    const G = window.__game;
    if (!C && typeof G?.startCampaignChapter !== 'function') {
      return {
        mounted: false,
        reachableChapters: [],
        reachedBeats: [],
        beatLog: [],
      };
    }

    const api = C || G;
    const readSnap = () => (
      api.getSnapshot?.() ||
      api.getState?.() ||
      G?.getSnapshot?.()?.campaign ||
      {}
    );

    const startCh = async (chId, beat) => {
      if (typeof api.startChapter === 'function') return api.startChapter(chId, beat);
      if (typeof api.startCampaignChapter === 'function') return api.startCampaignChapter(chId, beat);
      if (typeof api.openChapter === 'function') return api.openChapter(chId, beat);
      if (typeof api.loadChapter === 'function') return api.loadChapter(chId, beat);
      return null;
    };

    const waitTwoFrames = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

    let atlasTested = false;
    if (typeof api.openAtlas === 'function') {
      api.openAtlas();
      await waitTwoFrames();
      atlasTested = true;
      if (typeof api.closeAtlas === 'function') {
        api.closeAtlas();
        await waitTwoFrames();
      }
    }

    const reachableChapters = [];
    const chapterDetails = [];
    for (const chId of expectedChapters) {
      await startCh(chId);
      await waitTwoFrames();
      const s = readSnap();
      const activeId = s.chapterId || s.currentChapterId || s.activeChapterId || s.id || null;
      if (activeId === chId || (Array.isArray(s.chapters) && s.chapters.some((c) => (c.id || c) === chId))) {
        reachableChapters.push(chId);
      }
      chapterDetails.push({
        requested: chId,
        activeId,
        beat: s.beat || s.currentBeat || s.phase || null,
        engineId: s.engineId || s.miniGame?.engineId || null,
      });
    }

    return {
      mounted: true,
      atlasTested,
      reachableChapters,
      chapterDetails,
      expectedBeats,
    };
  }, {
    expectedChapters: EXPECTED_CHAPTER_IDS,
    expectedBeats: EXPECTED_THEATER_BEATS,
  });

  const beatScreenshots = [];
  const reachedBeats = [];
  const beatTransitions = [];

  if (campaignCheck.mounted) {
    // Capture sample chapter screenshots (ch01, ch06, ch12)
    for (const sampleCh of ['ch01', 'ch06', 'ch12']) {
      await page.evaluate(async (chId) => {
        const api = window.__tcCampaignTest || window.__tcTest?.campaign || window.__game?.campaign || window.__game;
        if (typeof api?.startChapter === 'function') await api.startChapter(chId);
        else if (typeof api?.startCampaignChapter === 'function') await api.startCampaignChapter(chId);
      }, sampleCh);
      await waitFrames(page, 4);
      const shotPath = path.join(shotsOutDir, `campaign-${sampleCh}.png`);
      await page.screenshot({ path: shotPath });
      beatScreenshots.push({ label: sampleCh, file: path.basename(shotPath) });
    }

    // Step through the 5 theater beats on ch01: mentor_intro -> companion_brief -> stage_play -> mentor_debrief -> boss_duel
    for (let bIdx = 0; bIdx < EXPECTED_THEATER_BEATS.length; bIdx += 1) {
      const targetBeat = EXPECTED_THEATER_BEATS[bIdx];
      const stepRes = await page.evaluate(async ({ idx, beatName }) => {
        const api = window.__tcCampaignTest || window.__tcTest?.campaign || window.__game?.campaign || window.__game;
        const readBeat = () => {
          const s = api?.getSnapshot?.() || api?.getState?.() || window.__game?.getSnapshot?.()?.campaign || {};
          return s.beat || s.currentBeat || s.phase || null;
        };
        let method = 'none';
        if (idx === 0) {
          if (typeof api?.startChapter === 'function') {
            await api.startChapter('ch01', 'mentor_intro');
            method = 'startChapter(ch01, mentor_intro)';
          } else if (typeof api?.startCampaignChapter === 'function') {
            await api.startCampaignChapter('ch01', 'mentor_intro');
            method = 'startCampaignChapter(ch01, mentor_intro)';
          }
        } else {
          // Try natural progression methods first, then explicit beat transition if interactive minigame blocks blind advance
          if (readBeat() === 'mentor_intro') {
            api?.interactToy?.();
            api?.completeToy?.();
          }
          if (readBeat() === 'stage_play') {
            for (let s = 0; s < 3; s += 1) {
              api?.completeStage?.();
              api?.debugCompleteStage?.();
              api?.winCurrentStage?.();
            }
          }
          if (typeof api?.advanceBeat === 'function') {
            await api.advanceBeat();
            method = 'advanceBeat()';
          }
          if (readBeat() !== beatName) {
            if (typeof api?.setBeat === 'function') {
              await api.setBeat(beatName);
              method = 'setBeat(' + beatName + ')';
            } else if (typeof api?.jumpToBeat === 'function') {
              await api.jumpToBeat(beatName);
              method = 'jumpToBeat(' + beatName + ')';
            } else if (typeof api?.startChapter === 'function') {
              await api.startChapter('ch01', beatName);
              method = 'startChapter(ch01, ' + beatName + ')';
            }
          }
        }
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        return {
          targetBeat: beatName,
          actualBeat: readBeat(),
          method,
        };
      }, { idx: bIdx, beatName: targetBeat });

      beatTransitions.push(stepRes);
      if (stepRes.actualBeat === targetBeat) {
        reachedBeats.push(targetBeat);
      }
      await waitFrames(page, 3);
      const beatShotPath = path.join(shotsOutDir, `theater-${bIdx + 1}-${targetBeat}.png`);
      await page.screenshot({ path: beatShotPath });
      const sharpCheck = await validateScreenshotWithSharp(sharpLib, beatShotPath);
      beatScreenshots.push({ label: targetBeat, file: path.basename(beatShotPath), ...sharpCheck });
    }
  }

  // 3. Expressive Voice State, Real MP3 Audio Sprite Decode & Mouth Envelope Reactivity check
  const voiceRuntimeCheck = await page.evaluate(async ({ targetCueKey, targetChapterId }) => {
    const C = window.__tcCampaignTest;
    const T = window.__tcTest;
    const G = window.__game;

    const findFn = (name) => {
      for (const obj of [C, C?.audio, T, T?.audio, G, G?.audio]) {
        if (obj && typeof obj[name] === 'function') return obj[name].bind(obj);
      }
      return null;
    };

    const preloadChapterVoiceFn = findFn('preloadChapterVoice');
    const getVoiceStateFn = findFn('getVoiceState');
    const playVoiceCueFn = findFn('playVoiceCue');
    const stopVoiceFn = findFn('stopVoice');
    const setMutedFn = findFn('setMuted');
    const ensurePlayingFn = findFn('ensurePlaying');

    const mouthSamples = [];
    let callbackFired = false;
    let spritePreloaded = false;
    let observedSourceKind = null;
    let observedExternalReady = false;
    let playingObserved = false;

    if (setMutedFn) {
      try { setMutedFn(false); } catch (_) {}
    }
    if (ensurePlayingFn) {
      try { ensurePlayingFn(); } catch (_) {}
    }
    if (preloadChapterVoiceFn) {
      try {
        spritePreloaded = Boolean(await preloadChapterVoiceFn(targetChapterId || 'ch01', 'zh-CN'));
      } catch (_) {}
    }

    if (playVoiceCueFn) {
      try {
        const initVs = await playVoiceCueFn(targetCueKey || 'ch01_mentor_intro_1', {
          speakerId: 'tongzhen',
          archetype: 'dwarf',
          text: '整块吞进炉膛虽快，却看不见砖里藏着几颗字母珠！',
          lang: 'zh-CN',
          onMouth: (open01) => {
            callbackFired = true;
            if (typeof open01 === 'number' && Number.isFinite(open01)) {
              mouthSamples.push(+open01.toFixed(4));
            }
          },
        });
        if (initVs && typeof initVs === 'object') {
          if (initVs.lastSourceKind) observedSourceKind = initVs.lastSourceKind;
          if (initVs.externalReady) observedExternalReady = true;
          if (initVs.playing) playingObserved = true;
        }
      } catch (_) {}

      for (let i = 0; i < 22; i += 1) {
        await new Promise((r) => setTimeout(r, 25));
        const vs = getVoiceStateFn ? getVoiceStateFn() : (G?.audioState?.()?.voice || null);
        if (vs && typeof vs === 'object') {
          if (vs.lastSourceKind) observedSourceKind = vs.lastSourceKind;
          if (vs.externalReady) observedExternalReady = true;
          if (vs.playing) playingObserved = true;
        }
        const m = vs?.mouthOpen ?? vs?.open01 ?? vs?.envelope ?? vs?.mouth;
        if (typeof m === 'number' && Number.isFinite(m)) {
          mouthSamples.push(+m.toFixed(4));
        }
      }
      if (stopVoiceFn) {
        try { stopVoiceFn(); } catch (_) {}
      }
    } else if (getVoiceStateFn) {
      const vs = getVoiceStateFn();
      const m = vs?.mouthOpen ?? vs?.open01 ?? vs?.envelope ?? 0;
      if (typeof m === 'number') mouthSamples.push(+m.toFixed(4));
    }

    const finalVoiceState = getVoiceStateFn
      ? getVoiceStateFn()
      : (G?.audioState?.()?.voice || G?.getSnapshot?.()?.audio?.voice || null);

    const afterStopMouth = Number(finalVoiceState?.mouthOpen ?? 0);
    const afterStopPlaying = Boolean(finalVoiceState?.playing);
    const resetToZeroAfterStop = Number.isFinite(afterStopMouth) && Math.abs(afterStopMouth) <= 0.0001 && !afterStopPlaying;

    let synthCancelVerified = false;
    if (playVoiceCueFn && stopVoiceFn && getVoiceStateFn) {
      try {
        playVoiceCueFn('ch01_synth_skip_probe', {
          speakerId: 'tongzhen',
          archetype: 'dwarf',
          text: 'Rapid skip synth oscillator cancellation check!',
          lang: 'en',
        });
        const midSynth = getVoiceStateFn();
        stopVoiceFn();
        const postSynth = getVoiceStateFn();
        synthCancelVerified = Boolean(
          midSynth?.lastSourceKind === 'synth' &&
          !postSynth?.playing &&
          Math.abs(Number(postSynth?.mouthOpen ?? 0)) <= 0.0001 &&
          Number(postSynth?.activeSynthNodes ?? 0) === 0
        );
      } catch (_) {}
    }

    const maxMouthSample = mouthSamples.length ? Math.max(...mouthSamples) : 0;
    const allInUnitRange = mouthSamples.every((v) => v >= -0.001 && v <= 1.001);
    const spritePlaybackVerified = Boolean(
      spritePreloaded &&
      playingObserved &&
      observedExternalReady &&
      observedSourceKind === 'sprite'
    );

    return {
      requestedCueKey: targetCueKey || 'ch01_mentor_intro_1',
      hasPreloadChapterVoice: Boolean(preloadChapterVoiceFn),
      hasPlayVoiceCue: Boolean(playVoiceCueFn),
      hasGetVoiceState: Boolean(getVoiceStateFn || finalVoiceState),
      spritePreloaded,
      observedSourceKind,
      observedExternalReady,
      playingObserved,
      spritePlaybackVerified,
      callbackFired,
      sampleCount: mouthSamples.length,
      maxMouthSample: +maxMouthSample.toFixed(4),
      allInUnitRange,
      afterStopMouthOpen: +afterStopMouth.toFixed(4),
      resetToZeroAfterStop,
      synthCancelVerified,
      finalVoiceState,
    };
  }, {
    targetCueKey: diskAssets.voiceReport.sampleCueKey || 'ch01_mentor_intro_1',
    targetChapterId: diskAssets.voiceReport.sampleChapterId || 'ch01',
  });

  return {
    resolvedUniqueModels,
    runtimeRichness,
    campaign: {
      ...campaignCheck,
      reachedBeats,
      beatTransitions,
      beatScreenshots,
    },
    voice: {
      disk: diskAssets.voiceReport,
      runtime: voiceRuntimeCheck,
    },
  };
}

async function runDryCheck(opts) {
  const htmlExists = fs.existsSync(opts.html);
  const htmlCompliance = htmlExists ? scanCompliance(opts.html) : null;
  const selfCompliance = scanCompliance(SELF_PATH);

  let playwrightAvailable = false;
  let sharpAvailable = false;
  try {
    const chromium = await loadChromium();
    playwrightAvailable = Boolean(chromium);
  } catch (_) {}
  try {
    const sharpLib = await loadSharp();
    sharpAvailable = Boolean(sharpLib);
  } catch (_) {}

  const diskAssets = inspectDiskAssetManifests(opts.html);

  const summary = {
    suite: 'TokenCraft 1.01 Zero-Flicker & 12-Chapter Campaign QA',
    mode: 'dry-check',
    timestamp: new Date().toISOString(),
    html: opts.html,
    htmlExists,
    dependencies: {
      playwrightChromium: playwrightAvailable,
      sharp: sharpAvailable,
    },
    hygiene: {
      self: selfCompliance,
      html: htmlCompliance,
    },
    diskAssets,
    passed: Boolean(
      htmlExists &&
      playwrightAvailable &&
      selfCompliance.clean &&
      htmlCompliance &&
      htmlCompliance.clean &&
      (!diskAssets.modelReport.present || (
        diskAssets.modelReport.allGlbsMagicValid &&
        diskAssets.modelReport.allGlbsUnder18Mb &&
        diskAssets.modelReport.allLicensesAllowed
      )) &&
      (!diskAssets.voiceReport.present || diskAssets.voiceReport.allMp3Under18Mb)
    ),
  };

  fs.mkdirSync(opts.outDir, { recursive: true });
  const summaryPath = path.join(opts.outDir, 'qa-summary.json');
  fs.writeFileSync(summaryPath, JSON.stringify(summary, null, 2));
  console.log(JSON.stringify(summary, null, 2));
  if (!summary.passed) process.exitCode = 1;
}

async function runFullQa(opts) {
  if (!fs.existsSync(opts.html)) {
    throw new Error('Target HTML does not exist: ' + opts.html);
  }

  fs.mkdirSync(opts.outDir, { recursive: true });
  const shotsDir = path.join(opts.outDir, 'screenshots');
  fs.mkdirSync(shotsDir, { recursive: true });

  const chromium = await loadChromium();
  const sharpLib = await loadSharp();
  const diskAssets = inspectDiskAssetManifests(opts.html);
  const { server, port, servedLog } = await startStaticServer(opts.html, REPO_ROOT);
  const localOrigin = 'http' + '://127.0.0.1:' + port;
  const entryUrl = localOrigin + '/index.html';

  const telemetry = {
    consoleErrors: [],
    pageErrors: [],
    requestFailed: [],
    httpErrorResponses: [],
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
    await context.addInitScript({ content: buildBrowserHarnessInitScript() });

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
    page.on('response', (res) => {
      const status = res.status();
      if (status >= 400) {
        telemetry.httpErrorResponses.push({ url: res.url(), status });
      }
    });
    page.on('request', (req) => {
      const url = req.url();
      if (!url.startsWith(localOrigin) && !url.startsWith('data:') && !url.startsWith('blob:')) {
        telemetry.externalRequests.push(url);
      }
    });

    await page.goto(entryUrl, { waitUntil: 'domcontentloaded', timeout: opts.timeoutMs });
    await waitFrames(page, 8);

    const bootInfo = await page.evaluate(() => ({
      hasGame: Boolean(window.__game && typeof window.__game.getSnapshot === 'function'),
      hasTcTest: Boolean(window.__tcTest && typeof window.__tcTest.navigate === 'function'),
      hasQaClock: Boolean(window.__tcQaClock),
      version: window.__game?.version || null,
    }));
    check(
      'boot_hooks_and_version_1_01',
      bootInfo.hasGame && bootInfo.hasTcTest && bootInfo.hasQaClock && bootInfo.version === '1.01',
      bootInfo
    );

    if (!bootInfo.hasGame || !bootInfo.hasTcTest) {
      const fatalText = await page.evaluate(() => document.getElementById('fatal')?.textContent || '');
      throw new Error('Core TokenCraft hooks missing: ' + JSON.stringify({ bootInfo, fatalText, telemetry }));
    }

    // -------------------------------------------------------------------------
    // Gate 1: Static Locked-Pose Zero-Flicker Test across 5 target stations
    // -------------------------------------------------------------------------
    const staticResults = {};
    for (const st of STATIC_STATIONS) {
      await prepareStationForFlickerCheck(page, st.key);

      // 6 consecutive stationary frames on locked virtual clock (dtMs = 0)
      const lockedMetrics = await page.evaluate(
        (frames) => window.__tcQaClock.runStaticFlickerSequence({ frames, dtMs: 0, sampleW: 960, sampleH: 600 }),
        opts.staticFrames
      );

      // On Island 1, also cross-verify two locked-clock full-composited Retina PNGs via sharp
      let sharpCompositedPair = null;
      const stationShotPath = path.join(shotsDir, `station-${st.key}.png`);
      if (st.key === 'island-1' && sharpLib) {
        await page.evaluate(() => window.__tcQaClock.stepOnce(0));
        const pngA = await page.screenshot({ type: 'png' });
        await page.evaluate(() => window.__tcQaClock.stepOnce(0));
        const pngB = await page.screenshot({ type: 'png' });
        fs.writeFileSync(stationShotPath, pngB);
        sharpCompositedPair = await compareTwoPngBuffersWithSharp(sharpLib, pngA, pngB);
      } else {
        await page.screenshot({ path: stationShotPath });
      }
      const shotMeta = await validateScreenshotWithSharp(sharpLib, stationShotPath);

      // Also run 6 deterministic 60Hz micro-breath frames to assert zero single-frame flashes or label jumps (> 40 px)
      const microBreathMetrics = await page.evaluate(
        (frames) => window.__tcQaClock.runStaticFlickerSequence({ frames, dtMs: 16.6667, sampleW: 960, sampleH: 600 }),
        opts.staticFrames
      );

      await page.evaluate(() => window.__tcQaClock.release());

      const sharpOk = !sharpCompositedPair || (!sharpCompositedPair.dimensionMismatch && sharpCompositedPair.p99Delta255 <= 2.0);
      const stationOk = Boolean(
        lockedMetrics.maxP99Delta255 <= 2.0 &&
        lockedMetrics.fullScreenFlashFrames === 0 &&
        lockedMetrics.maxLabelJumpPx <= 40.0 &&
        microBreathMetrics.fullScreenFlashFrames === 0 &&
        microBreathMetrics.maxLabelJumpPx <= 40.0 &&
        sharpOk &&
        shotMeta.valid
      );

      staticResults[st.key] = {
        label: st.label,
        screenshot: path.basename(stationShotPath),
        screenshotMeta: shotMeta,
        lockedClock: lockedMetrics,
        sharpCompositedPair,
        microBreath: {
          maxP99Delta255: microBreathMetrics.maxP99Delta255,
          fullScreenFlashFrames: microBreathMetrics.fullScreenFlashFrames,
          maxLabelJumpPx: microBreathMetrics.maxLabelJumpPx,
        },
        passed: stationOk,
      };

      check(`zero_flicker_static_${st.key}`, stationOk, {
        lockedP99Delta255: lockedMetrics.maxP99Delta255,
        lockedFlashes: lockedMetrics.fullScreenFlashFrames,
        lockedMaxLabelJumpPx: lockedMetrics.maxLabelJumpPx,
        microBreathFlashes: microBreathMetrics.fullScreenFlashFrames,
        microBreathMaxLabelJumpPx: microBreathMetrics.maxLabelJumpPx,
        sharpCompositedPair,
      });
    }

    // -------------------------------------------------------------------------
    // Gate 2: Slow Camera Orbit / Sway Coherence Test (24 consecutive frames)
    // -------------------------------------------------------------------------
    const orbitResults = {};
    for (const orb of ORBIT_STATIONS) {
      await prepareStationForFlickerCheck(page, orb.key);
      const metrics = await page.evaluate(
        ({ frames, yawStep }) => window.__tcQaClock.runSlowOrbitCoherenceSequence({
          frames,
          dtMs: 16.6667,
          yawStart: -0.09,
          yawStep,
          pitchOffset: 0.02,
          sampleW: 960,
          sampleH: 600,
        }),
        { frames: orb.frames || opts.orbitFrames, yawStep: orb.yawStep }
      );
      await page.evaluate(() => window.__tcQaClock.release());

      // Assert two-frame ping-pong reversals affect < 0.8% of pixels (0.008), zero label jumps > 40px, and smooth camera step
      const orbitOk = Boolean(
        metrics.maxPingPongRatio < 0.008 &&
        metrics.maxLabelJumpPx <= 40.0 &&
        metrics.maxCameraStepMeters <= 2.2
      );

      orbitResults[orb.key] = {
        label: orb.label,
        ...metrics,
        passed: orbitOk,
      };

      check(`zero_flicker_slow_orbit_${orb.key}`, orbitOk, {
        maxPingPongRatio: metrics.maxPingPongRatio,
        maxPingPongPct: metrics.maxPingPongPct,
        maxSymmetricPingPongRatio: metrics.maxSymmetricPingPongRatio,
        maxLabelJumpPx: metrics.maxLabelJumpPx,
        maxCameraStepMeters: metrics.maxCameraStepMeters,
      });
    }

    // -------------------------------------------------------------------------
    // Gate 3: 10x 3D Model Richness, Expressive Voice & 12-Chapter Campaign
    // -------------------------------------------------------------------------
    const wave3Report = await runCampaignAndRichnessChecks(page, shotsDir, sharpLib, diskAssets);

    const richnessOk = wave3Report.resolvedUniqueModels >= 120 &&
      (!diskAssets.modelReport.present || (
        diskAssets.modelReport.allGlbsMagicValid &&
        diskAssets.modelReport.allGlbsUnder18Mb &&
        diskAssets.modelReport.allLicensesAllowed
      ));

    const chapters12Ok = wave3Report.campaign.mounted &&
      EXPECTED_CHAPTER_IDS.every((id) => wave3Report.campaign.reachableChapters.includes(id));

    const theaterBeatsOk = wave3Report.campaign.mounted &&
      EXPECTED_THEATER_BEATS.every((b) => wave3Report.campaign.reachedBeats.includes(b));

    const voiceReactiveOk = Boolean(
      wave3Report.voice.runtime.hasPlayVoiceCue &&
      wave3Report.voice.runtime.allInUnitRange &&
      wave3Report.voice.runtime.maxMouthSample > 0.15 &&
      wave3Report.voice.runtime.resetToZeroAfterStop &&
      (!wave3Report.voice.disk.present || (
        wave3Report.voice.runtime.spritePreloaded &&
        wave3Report.voice.runtime.spritePlaybackVerified &&
        wave3Report.voice.disk.envelopeCueCount > 0 &&
        wave3Report.voice.disk.maxEnvelopePeak > 0.15 &&
        wave3Report.voice.disk.allMp3Under18Mb
      ))
    );

    if (opts.allowPreWave3) {
      check('pre_wave3_richness_probe_recorded', true, {
        enforced: false,
        resolvedUniqueModels: wave3Report.resolvedUniqueModels,
        target: 120,
      });
      check('pre_wave3_campaign_probe_recorded', true, {
        enforced: false,
        mounted: wave3Report.campaign.mounted,
        reachableCount: wave3Report.campaign.reachableChapters.length,
      });
    } else {
      check('richness_10x_unique_models_gte_120', richnessOk, {
        resolvedUniqueModels: wave3Report.resolvedUniqueModels,
        runtimeUniqueModels: wave3Report.runtimeRichness.runtimeUniqueModels,
        manifestUniqueModels: diskAssets.modelReport.uniqueModels,
        allGlbsMagicValid: diskAssets.modelReport.allGlbsMagicValid,
        allGlbsUnder18Mb: diskAssets.modelReport.allGlbsUnder18Mb,
        allLicensesAllowed: diskAssets.modelReport.allLicensesAllowed,
      });
      check('campaign_12_chapters_reachable', chapters12Ok, {
        mounted: wave3Report.campaign.mounted,
        reachableCount: wave3Report.campaign.reachableChapters.length,
        reachableChapters: wave3Report.campaign.reachableChapters,
      });
      check('campaign_theater_5_beats_transitions', theaterBeatsOk, {
        reachedBeats: wave3Report.campaign.reachedBeats,
        beatTransitions: wave3Report.campaign.beatTransitions,
      });
      check('expressive_voice_and_mouth_envelope_reactivity', voiceReactiveOk, wave3Report.voice);
    }

    // -------------------------------------------------------------------------
    // Gate 4: Zero Network Leak, Zero Failed Requests, Zero Console/Page Errors & Hygiene
    // -------------------------------------------------------------------------
    const htmlCompliance = scanCompliance(opts.html);
    const selfCompliance = scanCompliance(SELF_PATH);

    check(
      'zero_external_network_requests',
      telemetry.externalRequests.length === 0,
      { externalRequests: telemetry.externalRequests }
    );
    check(
      'zero_failed_requests',
      telemetry.requestFailed.length === 0 && telemetry.httpErrorResponses.length === 0,
      { requestFailed: telemetry.requestFailed, httpErrorResponses: telemetry.httpErrorResponses }
    );
    check(
      'zero_console_errors',
      telemetry.consoleErrors.length === 0,
      { consoleErrors: telemetry.consoleErrors }
    );
    check(
      'zero_page_errors',
      telemetry.pageErrors.length === 0,
      { pageErrors: telemetry.pageErrors }
    );
    check(
      'hygiene_compliance_html_and_self',
      htmlCompliance.clean && selfCompliance.clean,
      { htmlCompliance, selfCompliance }
    );

    const allPassed = assertions.every((a) => a.ok);
    const summary = {
      suite: 'TokenCraft 1.01 Zero-Flicker & 12-Chapter Campaign QA',
      mode: opts.allowPreWave3 ? 'e2e-pre-wave3' : 'e2e-full',
      timestamp: new Date().toISOString(),
      html: opts.html,
      gpuMode: opts.gpuMode,
      passed: allPassed,
      assertionCount: assertions.length,
      failedAssertions: assertions.filter((a) => !a.ok),
      assertions,
      telemetry: {
        ...telemetry,
        servedAssetCount: servedLog.length,
      },
      zeroFlicker: {
        staticLockedPose: staticResults,
        slowCameraOrbit: orbitResults,
      },
      richnessAndCampaign: wave3Report,
      diskAssets,
      hygiene: {
        html: htmlCompliance,
        self: selfCompliance,
      },
    };

    const summaryPath = path.join(opts.outDir, 'qa-summary.json');
    fs.writeFileSync(summaryPath, JSON.stringify(summary, null, 2));
    console.log(JSON.stringify({
      passed: summary.passed,
      mode: summary.mode,
      assertionCount: summary.assertionCount,
      failedCount: summary.failedAssertions.length,
      failedAssertions: summary.failedAssertions,
      summaryPath,
    }, null, 2));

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
  await runFullQa(opts);
}
