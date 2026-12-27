import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const cliArgs = process.argv.slice(2);
let buildPages = false;
let rootArg = null;
for (const arg of cliArgs) {
  if (arg === '--pages') {
    buildPages = true;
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
    'Interactive 3D WebGL game and causal engineering workbench for learning Large Language Models across 6 research islands, 3 adaptive age/depth tiers (9-11, 12-15, 16+ Deep Learning), a Night-Shift Blind-Box Clinic, and a 5-Slot Agent Forge. Bilingual EN/ZH, MIT licensed, runs offline.',
  url: PAGES_BASE_URL,
  image: OG_IMAGE_URL,
  codeRepository: REPO_URL,
  license: 'https://opensource.org/licenses/MIT',
  isAccessibleForFree: true,
  inLanguage: ['en', 'zh-CN'],
  applicationCategory: 'EducationalApplication',
  genre: ['Educational', '3D Interactive Simulation', 'AI Engineering Lab'],
  operatingSystem: 'Any (WebGL2 Browser)',
  softwareVersion: '5.0.0',
  offers: {
    '@type': 'Offer',
    price: '0',
    priceCurrency: 'USD',
  },
};

const PAGES_META_BLOCK = [
  `<link rel="canonical" href="${PAGES_BASE_URL}">`,
  `<link rel="alternate" type="text/plain" title="LLMs Context" href="./llms.txt">`,
  `<meta name="description" content="TokenCraft (词灵号：玩懂大模型) is a free MIT-licensed 3D WebGL game covering Transformer next-token prediction, SFT/DPO alignment, KV Cache & RAG, RLVR test-time compute, MCP tool guards, Sparse MoE & distillation, blind-box debugging, and a 5-slot Agent Forge across 3 learning tiers.">`,
  `<meta property="og:type" content="website">`,
  `<meta property="og:title" content="TokenCraft | 词灵号：玩懂大模型 · 3D Interactive LLM & Agent Workbench">`,
  `<meta property="og:description" content="Pilot the 3D steam rail-ship TokenCraft across 6 research islands, upgrade 6 mechanical LLM organs, diagnose blind-box failures, and build custom agents offline in EN/ZH.">`,
  `<meta property="og:url" content="${PAGES_BASE_URL}">`,
  `<meta property="og:image" content="${OG_IMAGE_URL}">`,
  `<meta property="og:image:width" content="1280">`,
  `<meta property="og:image:height" content="640">`,
  `<meta property="og:image:alt" content="TokenCraft 3D WebGL interactive LLM and Agent learning game">`,
  `<meta name="twitter:card" content="summary_large_image">`,
  `<meta name="twitter:title" content="TokenCraft | 词灵号：玩懂大模型 · 3D Interactive LLM Game">`,
  `<meta name="twitter:description" content="6 causal LLM islands, 3 adaptive tiers (9-11 / 12-15 / 16+ PyTorch), blind-box clinic, and 5-slot Agent Forge in one offline HTML file.">`,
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

const tmpDir = mkdtempSync(path.join(os.tmpdir(), 'tokencraft-build-'));
try {
  const bundle = path.join(tmpDir, 'bundle.js');
  const { cmd, prefixArgs } = resolveEsbuildCommand();
  const res = spawnSync(cmd, [
    ...prefixArgs,
    path.join(root, 'game/src/app.js'),
    '--bundle', '--format=iife', '--minify', '--target=es2020',
    '--legal-comments=none', '--outfile=' + bundle,
  ], { stdio: 'inherit' });
  if (res.status !== 0) process.exit(res.status ?? 1);

  const js = readFileSync(bundle, 'utf8').replace(/<\/script/gi, '<\\/script');
  const css = readFileSync(path.join(root, 'game/src/styles.css'), 'utf8');
  const tpl = readFileSync(path.join(root, 'game/src/index.template.html'), 'utf8');
  if (!tpl.includes('/*__CSS__*/') || !tpl.includes('/*__JS__*/')) {
    throw new Error('template placeholders missing');
  }
  const html = tpl.split('/*__CSS__*/').join(css).split('/*__JS__*/').join(js);
  const out = path.join(root, 'game/index.html');
  runHygieneCheck(html, out, { allowPagesMeta: false });
  writeFileSync(out, html);
  console.log(
    'built ' + path.relative(root, out) + ': ' +
    (Buffer.byteLength(html) / 1024).toFixed(1) + ' KiB (js ' +
    (Buffer.byteLength(js) / 1024).toFixed(1) + ' KiB) [hygiene PASS]'
  );

  if (buildPages) {
    const docsDir = path.join(root, 'docs');
    mkdirSync(docsDir, { recursive: true });
    const pagesOut = path.join(docsDir, 'index.html');
    const pagesHtml = injectPagesMeta(html);
    runHygieneCheck(pagesHtml, pagesOut, { allowPagesMeta: true });
    writeFileSync(pagesOut, pagesHtml);
    console.log(
      'built ' + path.relative(root, pagesOut) + ': ' +
      (Buffer.byteLength(pagesHtml) / 1024).toFixed(1) + ' KiB [pages SEO/GEO + hygiene PASS]'
    );
  }
} finally {
  rmSync(tmpDir, { recursive: true, force: true });
}
