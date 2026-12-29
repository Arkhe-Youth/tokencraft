import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const cliArgs = process.argv.slice(2);
let buildPages = false;
let copyAssets = false;
let customOutArg = null;
let rootArg = null;
for (let i = 0; i < cliArgs.length; i++) {
  const arg = cliArgs[i];
  if (arg === '--pages') {
    buildPages = true;
  } else if (arg === '--copy-assets') {
    copyAssets = true;
  } else if (arg === '--out' && cliArgs[i + 1]) {
    customOutArg = cliArgs[++i];
  } else if (arg.startsWith('--out=')) {
    customOutArg = arg.slice('--out='.length);
  } else if (!arg.startsWith('-')) {
    rootArg = arg;
  }
}
const root = rootArg ? path.resolve(rootArg) : path.resolve(here, '..');
const isWin = process.platform === 'win32';
const binSuffix = isWin ? '.cmd' : '';

const PAGES_BASE_URL = 'https://jiangweiken22-cmd.github.io/tokencraft/';
const REPO_URL = 'https://github.com/jiangweiken22-cmd/tokencraft';
const OG_IMAGE_URL = PAGES_BASE_URL + 'og-card.png';

const PAGES_JSON_LD = {
  '@context': 'https://schema.org',
  '@type': ['VideoGame', 'EducationalApplication'],
  name: 'TokenCraft: Voyage of the Word-Ship',
  alternateName: '词灵号：玩懂大模型',
  description:
    'TokenCraft 1.01 is an offline WebGL2 game about language models and AI agents. An 84-second opening film introduces Gudu and the steam airship in 11 shots. Across 8 floating 3D cloud dioramas, 23 parameter-patch spirit cards change the inputs and settings of a small model. Test repairs in 5 boss duels, build an agent in the five-slot forge, or press P to save a wallpaper or a 1200x1600 tarot card. Play in English or Chinese at three levels, from 9-11 Discovery through 12-15 Engineering to 16+ Math & Code. Released under the MIT license.',
  url: PAGES_BASE_URL,
  image: OG_IMAGE_URL,
  codeRepository: REPO_URL,
  license: 'https://opensource.org/licenses/MIT',
  isAccessibleForFree: true,
  inLanguage: ['en', 'zh-CN'],
  applicationCategory: 'EducationalApplication',
  genre: ['Educational', '3D Interactive Simulation', 'Deckbuilding Strategy', 'AI Engineering Lab'],
  operatingSystem: 'Any (WebGL2 Browser)',
  softwareVersion: '1.01',
  offers: {
    '@type': 'Offer',
    price: '0',
    priceCurrency: 'USD',
  },
};

const PAGES_META_BLOCK = [
  `<link rel="canonical" href="${PAGES_BASE_URL}">`,
  `<link rel="alternate" type="text/plain" title="LLMs Context" href="./llms.txt">`,
  `<meta name="description" content="TokenCraft 1.01 (词灵号：玩懂大模型) is a free offline WebGL2 game. Explore 8 ports with Gudu and a deck of 23 cards. Test how language models generate text and agents use tools.">`,
  `<meta property="og:type" content="website">`,
  `<meta property="og:title" content="TokenCraft 1.01 | 词灵号：玩懂大模型 · 3D LLM Deckbuilding & Causal Adventure">`,
  `<meta property="og:description" content="Why does a faster model still miss the right page? In TokenCraft 1.01, Gudu guides you through 8 Blender scenes. Try a deck of 23 cards, face 5 bosses and earn Spark Coins.">`,
  `<meta property="og:url" content="${PAGES_BASE_URL}">`,
  `<meta property="og:image" content="${OG_IMAGE_URL}">`,
  `<meta property="og:image:width" content="1280">`,
  `<meta property="og:image:height" content="640">`,
  `<meta property="og:image:alt" content="TokenCraft 1.01 3D WebGL2 interactive LLM deckbuilding and causal engineering adventure">`,
  `<meta name="twitter:card" content="summary_large_image">`,
  `<meta name="twitter:title" content="TokenCraft 1.01 | 词灵号：玩懂大模型 · 3D Interactive LLM Game">`,
  `<meta name="twitter:description" content="Sail with Gudu in TokenCraft 1.01. Take a deck of 23 cards to 8 ports. Check each repair on a new case and save a 1200x1600 tarot card. The game runs offline in a single HTML file.">`,
  `<meta name="twitter:image" content="${OG_IMAGE_URL}">`,
  `<script type="application/ld+json">${JSON.stringify(PAGES_JSON_LD)}</script>`,
].join('\n');

const ALLOWED_XML_NS = new Set([
  'http://www.w3.org/2000/svg',
  'http://www.w3.org/1999/xhtml',
]);

const ALLOWED_PAGES_META_URLS = new Set([
  ...ALLOWED_XML_NS,
  PAGES_BASE_URL,
  OG_IMAGE_URL,
  REPO_URL,
  'https://schema.org',
  'https://opensource.org/licenses/MIT',
]);

function resolveEsbuildCommand() {
  const envBin = process.env.ESBUILD_BIN;
  if (envBin && existsSync(envBin)) {
    return { cmd: envBin, prefixArgs: [] };
  }
  const localCandidates = [
    path.join(root, 'node_modules', '.bin', 'esbuild' + binSuffix),
    path.join(here, 'node_modules', '.bin', 'esbuild' + binSuffix),
  ];
  for (const candidate of localCandidates) {
    if (existsSync(candidate)) {
      return { cmd: candidate, prefixArgs: [] };
    }
  }
  const globalCmd = 'esbuild' + binSuffix;
  const globalProbe = spawnSync(globalCmd, ['--version'], { stdio: 'ignore' });
  if (globalProbe.status === 0) {
    return { cmd: globalCmd, prefixArgs: [] };
  }
  return { cmd: 'npx' + binSuffix, prefixArgs: ['--yes', 'esbuild'] };
}

function injectPagesMeta(html) {
  const viewportRx = /(<meta\s+name="viewport"[^>]*>)/i;
  if (!viewportRx.test(html)) {
    throw new Error('viewport meta tag missing for GitHub Pages injection');
  }
  return html.replace(viewportRx, '$1\n' + PAGES_META_BLOCK);
}

function runHygieneCheck(html, outFile, { allowPagesMeta = false } = {}) {
  const failures = [];

  // 1a. Zero external executable script, stylesheet, image, or CSS import URLs
  const activeExternalRx = [
    /<script\b[^>]*\bsrc\s*=\s*["']https?:/i,
    /<link\b[^>]*rel\s*=\s*["'](?:stylesheet|preload|modulepreload|icon)["'][^>]*href\s*=\s*["']https?:/i,
    /<img\b[^>]*\bsrc\s*=\s*["']https?:/i,
    /@import\s+url\(\s*["']?https?:/i,
  ];
  for (const rx of activeExternalRx) {
    const m = html.match(rx);
    if (m) {
      failures.push('external runtime asset reference found: ' + m[0]);
    }
  }

  // 1b. URL allowlist check (zero external URLs in game/index.html; metadata-only allowlist in docs/index.html)
  const allowedUrls = allowPagesMeta ? ALLOWED_PAGES_META_URLS : ALLOWED_XML_NS;
  const urlMatches = html.match(/https?:\/\/[^\s"'<>`)]+/gi) || [];
  const externalUrls = urlMatches.filter(u => !allowedUrls.has(u));
  if (externalUrls.length > 0) {
    failures.push('disallowed external URLs found (' + externalUrls.length + '): ' + [...new Set(externalUrls)].slice(0, 5).join(', '));
  }

  // Ensure body/runtime code in docs/index.html still has zero external URLs
  if (allowPagesMeta) {
    const bodyIdx = html.indexOf('<body>');
    if (bodyIdx >= 0) {
      const bodyUrls = (html.slice(bodyIdx).match(/https?:\/\/[^\s"'<>`)]+/gi) || []).filter(u => !ALLOWED_XML_NS.has(u));
      if (bodyUrls.length > 0) {
        failures.push('external runtime URLs found inside <body>: ' + [...new Set(bodyUrls)].slice(0, 5).join(', '));
      }
    }
  }

  // 2. Zero local home directory paths
  const homePathMatches = html.match(/(?:\/\u0055sers\/|\/\u0068ome\/|[A-Z]:\\\u0055sers\\)[^\s"'<>`)]*/g) || [];
  if (homePathMatches.length > 0) {
    failures.push('local home paths found (' + homePathMatches.length + '): ' + homePathMatches.slice(0, 5).join(', '));
  }

  // 3. Zero third-party IP or fanwork terms (Unicode-escaped so build script holds zero plaintext hits)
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
    /\u4e2a\u4eba\u540c\u4eba\u4f5c\u54c1/i,
    /\u540c\u4eba/i,
    /\u4e0d\u5916\u53d1/i,
    /\b\u006d\u0061\u0072\u0069\u006f\b/i,
    /\b\u006e\u0069\u006e\u0074\u0065\u006e\u0064\u006f\b/i,
    /\u5c0f\u738b\u5b50/i,
    /\b\u0070\u0065\u0074\u0069\u0074\s*\u0070\u0072\u0069\u006e\u0063\u0065\b/i,
  ];
  const ipHits = [];
  for (const rx of ipPatterns) {
    const m = html.match(rx);
    if (m) ipHits.push(m[0]);
  }
  if (ipHits.length > 0) {
    failures.push('third-party IP or fanwork terms found: ' + ipHits.join(', '));
  }

  // 4. Zero em-dashes (U+2014)
  const emDashCount = (html.match(/\u2014/g) || []).length;
  if (emDashCount > 0) {
    failures.push('em-dash characters (U+2014) found: ' + emDashCount);
  }

  if (failures.length > 0) {
    console.error('[build hygiene FAIL] ' + path.relative(root, outFile));
    for (const f of failures) console.error('  - ' + f);
    process.exit(1);
  }
}

function syncAssetsDirectory(srcDir, destDir) {
  const resolvedSrc = path.resolve(srcDir);
  const resolvedDest = path.resolve(destDir);
  if (!existsSync(resolvedSrc) || resolvedSrc === resolvedDest) return false;
  mkdirSync(resolvedDest, { recursive: true });
  cpSync(resolvedSrc, resolvedDest, { recursive: true, force: true });
  return true;
}

const tmpDir = mkdtempSync(path.join(os.tmpdir(), 'tokencraft-build-'));
try {
  const bundle = path.join(tmpDir, 'bundle.js');
  const { cmd, prefixArgs } = resolveEsbuildCommand();
  const res = spawnSync(cmd, [
    ...prefixArgs,
    path.join(root, 'game/src/app.js'),
    '--bundle', '--format=iife', '--minify', '--target=es2020',
    '--alias:three=' + path.join(root, 'game/vendor/three/three.module.js'),
    '--legal-comments=none', '--outfile=' + bundle,
  ], { stdio: 'inherit' });
  if (res.status !== 0) process.exit(res.status ?? 1);

  const js = readFileSync(bundle, 'utf8').replace(/<\/script/gi, '<\\/script');
  const cssParts = [readFileSync(path.join(root, 'game/src/styles.css'), 'utf8')];
  for (const optCssRel of [
    'game/src/cards/card-styles.css',
    'game/src/share/share-styles.css',
    'game/src/npc/npc-styles.css',
    'game/src/campaign/campaign-styles.css',
  ]) {
    const optCssPath = path.join(root, optCssRel);
    if (existsSync(optCssPath)) {
      cssParts.push(readFileSync(optCssPath, 'utf8'));
    }
  }
  const css = cssParts.join('\n');
  const tpl = readFileSync(path.join(root, 'game/src/index.template.html'), 'utf8');
  if (!tpl.includes('/*__CSS__*/') || !tpl.includes('/*__JS__*/')) {
    throw new Error('template placeholders missing');
  }
  const html = tpl.split('/*__CSS__*/').join(css).split('/*__JS__*/').join(js);
  const out = customOutArg ? path.resolve(customOutArg) : path.join(root, 'game/index.html');
  mkdirSync(path.dirname(out), { recursive: true });
  runHygieneCheck(html, out, { allowPagesMeta: false });
  writeFileSync(out, html);
  const displayOut = out.startsWith(root + path.sep) ? path.relative(root, out) : out;
  console.log(
    'built ' + displayOut + ': ' +
    (Buffer.byteLength(html) / 1024).toFixed(1) + ' KiB (js ' +
    (Buffer.byteLength(js) / 1024).toFixed(1) + ' KiB) [hygiene PASS]'
  );

  const srcAssetsDir = path.join(root, 'game/assets');
  if (copyAssets) {
    const customAssetsOut = path.join(path.dirname(out), 'assets');
    if (syncAssetsDirectory(srcAssetsDir, customAssetsOut)) {
      const displayAssets = customAssetsOut.startsWith(root + path.sep)
        ? path.relative(root, customAssetsOut)
        : customAssetsOut;
      console.log('synced assets -> ' + displayAssets);
    }
  }

  if (buildPages) {
    const docsDir = path.join(root, 'docs');
    mkdirSync(docsDir, { recursive: true });
    const pagesOut = path.join(docsDir, 'index.html');
    const pagesHtml = injectPagesMeta(html);
    runHygieneCheck(pagesHtml, pagesOut, { allowPagesMeta: true });
    writeFileSync(pagesOut, pagesHtml);
    const docsAssetsDir = path.join(docsDir, 'assets');
    const syncedPagesAssets = syncAssetsDirectory(srcAssetsDir, docsAssetsDir);
    console.log(
      'built ' + path.relative(root, pagesOut) + ': ' +
      (Buffer.byteLength(pagesHtml) / 1024).toFixed(1) + ' KiB [pages SEO/GEO + hygiene PASS' +
      (syncedPagesAssets ? ' + docs/assets synced' : '') + ']'
    );
  }
} finally {
  rmSync(tmpDir, { recursive: true, force: true });
}
