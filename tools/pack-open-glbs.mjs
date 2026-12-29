#!/usr/bin/env node
// Open-source 3D asset compiler for TokenCraft 1.01
// Compiles 142 verified permissive (CC0-1.0 / MIT / CC-BY-3.0) 3D models into 5 compact
// (< 1.5 MB) self-contained Meshopt-compressed .glb packs + game/assets/manifest.json.

import { execFileSync, spawnSync } from 'node:child_process';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const OUT_MODELS_DIR = path.join(ROOT, 'game', 'assets', 'models');
const OUT_MANIFEST = path.join(ROOT, 'game', 'assets', 'manifest.json');
const CACHE_DIR = process.env.TOKENCRAFT_ASSET_CACHE || path.join(os.tmpdir(), 'tokencraft-open-3d-cache-v2');
const BLENDER_OUT_DIR = path.join(CACHE_DIR, '_blender');

mkdirSync(OUT_MODELS_DIR, { recursive: true });
mkdirSync(CACHE_DIR, { recursive: true });
mkdirSync(BLENDER_OUT_DIR, { recursive: true });

const HOME = os.homedir();
const GA_ROOT = path.join(HOME, '.local', 'share', 'game-anything');
const PETUNIA_ROOT = path.join(HOME, 'Documents', 'deepseek-harness', 'default-workspace', 'petunia3d', 'assets');
const BLENDER_BIN = process.env.BLENDER_BIN || '/Applications/Blender.app/Contents/MacOS/Blender';

function discoverLocalStaging() {
  if (process.env.TOKENCRAFT_3D_STAGING && existsSync(process.env.TOKENCRAFT_3D_STAGING)) {
    return process.env.TOKENCRAFT_3D_STAGING;
  }
  const sessionsRoot = path.join(HOME, 'Library', 'Application Support', 'orca', 'agy-sessions');
  if (!existsSync(sessionsRoot)) return null;
  for (const sess of readdirSync(sessionsRoot)) {
    const brainDir = path.join(sessionsRoot, sess, 'brain');
    if (!existsSync(brainDir)) continue;
    for (const conv of readdirSync(brainDir)) {
      const cand = path.join(brainDir, conv, 'scratch', 'os-3d-staging');
      if (existsSync(cand)) return cand;
    }
  }
  return null;
}

const STAGING_DIR = discoverLocalStaging();

const req = createRequire(path.join(GA_ROOT, 'package.json'));
const { NodeIO, Document } = await import(pathToFileURL(req.resolve('@gltf-transform/core')).href);
const { ALL_EXTENSIONS } = await import(pathToFileURL(req.resolve('@gltf-transform/extensions')).href);
const {
  dedup,
  mergeDocuments,
  meshopt,
  prune,
  quantize,
  resample,
  simplify,
  textureCompress,
  unpartition,
  weld,
} = await import(pathToFileURL(req.resolve('@gltf-transform/functions')).href);
const { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } = await import(
  pathToFileURL(req.resolve('meshoptimizer')).href
);
const sharpMod = await import(pathToFileURL(req.resolve('sharp')).href);
const sharp = sharpMod.default || sharpMod;
const draco3d = req('draco3dgltf');

await MeshoptEncoder.ready;
await MeshoptDecoder.ready;
await MeshoptSimplifier.ready;

const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({
    'meshopt.encoder': MeshoptEncoder,
    'meshopt.decoder': MeshoptDecoder,
    'draco3d.decoder': await draco3d.createDecoderModule(),
    'draco3d.encoder': await draco3d.createEncoderModule(),
  });

const ALLOWED_LICENSES = new Set([
  'CC0-1.0',
  'MIT',
  'Apache-2.0',
  'BSD-3-Clause',
  'CC-BY-3.0',
  'CC-BY-4.0',
]);

// ============================================================================
// 1. Source Resolution & Parallel GitHub Raw Fetcher (gh api)
// ============================================================================

function isValidGlbFile(filePath) {
  if (!existsSync(filePath)) return false;
  const st = statSync(filePath);
  if (st.size < 24) return false;
  const buf = readFileSync(filePath);
  return buf.readUInt32LE(0) === 0x46546c67 && buf.readUInt32LE(4) === 2;
}

function ghDownload(repo, repoPath, destPath) {
  mkdirSync(path.dirname(destPath), { recursive: true });
  const encodedPath = repoPath.split('/').map(encodeURIComponent).join('/');
  const endpoint = `repos/${repo}/contents/${encodedPath}`;
  const res = spawnSync('gh', ['api', '-H', 'Accept: application/vnd.github.raw', endpoint], {
    maxBuffer: 32 * 1024 * 1024,
  });
  if (res.status !== 0 || !res.stdout || res.stdout.length < 24) {
    const stderr = res.stderr ? res.stderr.toString('utf8').trim() : 'unknown error';
    throw new Error(`gh api failed for ${repo}/${repoPath}: ${stderr}`);
  }
  writeFileSync(destPath, res.stdout);
}

function mintDownload(slug, destPath) {
  mkdirSync(path.dirname(destPath), { recursive: true });
  const proto = 'https:';
  const url = `${proto}//mint.gg/free-3d-models/download/${slug}.glb`;
  execFileSync('curl', ['-sLf', url, '-o', destPath]);
}

async function resolveSourceAsset(spec) {
  const cachePath = path.join(CACHE_DIR, spec.cacheKey);
  if (spec.isKenneyColormap) {
    const texDir = path.join(path.dirname(cachePath), 'Textures');
    const cmapDest = path.join(texDir, 'colormap.png');
    if (!existsSync(cmapDest)) {
      mkdirSync(texDir, { recursive: true });
      const candidates = [
        STAGING_DIR ? path.join(STAGING_DIR, 'kenney', 'Textures', 'colormap.png') : null,
        path.join(GA_ROOT, 'games', 'traffic', 'game', 'assets', 'style-low-poly-diorama', 'Textures', 'colormap.png'),
      ].filter(Boolean);
      const found = candidates.find(p => existsSync(p));
      if (found) {
        copyFileSync(found, cmapDest);
      } else {
        ghDownload('GeorgeQLe/assets-3d-medieval', 'assets/kenney/castle-kit/Models/GLB format/Textures/colormap.png', cmapDest);
      }
    }
  }
  if (isValidGlbFile(cachePath)) return cachePath;

  const localCandidates = [];
  if (spec.stagingRel && STAGING_DIR) {
    localCandidates.push(path.join(STAGING_DIR, spec.stagingRel));
  }
  if (spec.gaRel) {
    localCandidates.push(path.join(GA_ROOT, spec.gaRel));
  }
  if (spec.petuniaRel) {
    localCandidates.push(path.join(PETUNIA_ROOT, spec.petuniaRel));
  }
  for (const cand of localCandidates) {
    if (isValidGlbFile(cand)) {
      mkdirSync(path.dirname(cachePath), { recursive: true });
      // Copy companion Textures directory if present next to source GLB
      const srcTexDir = path.join(path.dirname(cand), 'Textures');
      if (existsSync(srcTexDir)) {
        const dstTexDir = path.join(path.dirname(cachePath), 'Textures');
        mkdirSync(dstTexDir, { recursive: true });
        for (const f of readdirSync(srcTexDir)) {
          copyFileSync(path.join(srcTexDir, f), path.join(dstTexDir, f));
        }
      }
      copyFileSync(cand, cachePath);
      return cachePath;
    }
  }

  if (spec.ghRepo && spec.ghPath) {
    ghDownload(spec.ghRepo, spec.ghPath, cachePath);
    if (!isValidGlbFile(cachePath)) {
      throw new Error(`Downloaded invalid GLB for ${spec.cacheKey}`);
    }
    return cachePath;
  }
  if (spec.mintSlug) {
    mintDownload(spec.mintSlug, cachePath);
    if (!isValidGlbFile(cachePath)) {
      throw new Error(`Downloaded invalid Mint GLB for ${spec.mintSlug}`);
    }
    return cachePath;
  }
  throw new Error(`Unable to resolve source asset: ${spec.cacheKey}`);
}

// ============================================================================
// 2. Complete 142-Model Verified Open-Source Catalog
// ============================================================================

const KAYKIT_ANIM_SOURCES = [
  {
    cacheKey: 'kaykit-anims/Rig_Medium_General.glb',
    stagingRel: 'kaykit/Rig_Medium_General.glb',
    ghRepo: 'GeorgeQLe/assets-kaykit-3d-characters',
    ghPath: 'assets/kaykit/character-animations-1.1/Animations/gltf/Rig_Medium/Rig_Medium_General.glb',
    pick: ['Idle_A', 'Idle_B', 'Interact', 'Hit_A', 'Use_Item', 'Death_A'],
  },
  {
    cacheKey: 'kaykit-anims/Rig_Medium_MovementBasic.glb',
    stagingRel: 'kaykit/Rig_Medium_MovementBasic.glb',
    ghRepo: 'GeorgeQLe/assets-kaykit-3d-characters',
    ghPath: 'assets/kaykit/character-animations-1.1/Animations/gltf/Rig_Medium/Rig_Medium_MovementBasic.glb',
    pick: ['Walking_A', 'Running_A'],
  },
  {
    cacheKey: 'kaykit-anims/Rig_Medium_Simulation.glb',
    stagingRel: 'kaykit/Rig_Medium_Simulation.glb',
    ghRepo: 'GeorgeQLe/assets-kaykit-3d-characters',
    ghPath: 'assets/kaykit/character-animations-1.1/Animations/gltf/Rig_Medium/Rig_Medium_Simulation.glb',
    pick: ['Waving', 'Cheering', 'Sit_Chair_Idle'],
  },
  {
    cacheKey: 'kaykit-anims/Rig_Medium_Tools.glb',
    stagingRel: 'kaykit/Rig_Medium_Tools.glb',
    ghRepo: 'GeorgeQLe/assets-kaykit-3d-characters',
    ghPath: 'assets/kaykit/character-animations-1.1/Animations/gltf/Rig_Medium/Rig_Medium_Tools.glb',
    pick: ['Hammering', 'Working_A'],
  },
  {
    cacheKey: 'kaykit-anims/Rig_Medium_Special.glb',
    stagingRel: 'kaykit/Rig_Medium_Special.glb',
    ghRepo: 'GeorgeQLe/assets-kaykit-3d-characters',
    ghPath: 'assets/kaykit/character-animations-1.1/Animations/gltf/Rig_Medium/Rig_Medium_Special.glb',
    pick: ['Skeletons_Taunt'],
  },
  {
    cacheKey: 'kaykit-anims/Mage_v1_EmbeddedClips.glb',
    stagingRel: 'kaykit/Mage_v1_EmbeddedClips.glb',
    ghRepo: 'GeorgeQLe/assets-kaykit-3d-characters',
    ghPath: 'assets/kaykit/adventurers-1.0/Characters/gltf/Mage.glb',
    pick: ['Spellcast_Raise'],
  },
];

const HERO_BASE_INPUTS = {
  protagonistA: {
    cacheKey: 'heroes-src/Protagonist_A.glb',
    stagingRel: 'kaykit/Protagonist_A.glb',
    ghRepo: 'GeorgeQLe/assets-kaykit-3d-characters',
    ghPath: 'assets/kaykit/mystery-monthly-series-5/10 - April 2025 - Protagonists/characters/Protagonist_A.glb',
  },
  king: {
    cacheKey: 'royals-src/King.glb',
    stagingRel: 'quaternius/King.glb',
    ghRepo: 'trebeljahr/quaternius-showcase',
    ghPath: 'public/glb/modular_men/King.glb',
  },
  queen: {
    cacheKey: 'royals-src/Queen_Medieval.glb',
    stagingRel: 'quaternius/Queen_Medieval.glb',
    ghRepo: 'trebeljahr/quaternius-showcase',
    ghPath: 'public/glb/modular_women/Medieval.glb',
  },
  crown2: {
    cacheKey: 'royals-src/Crown2.glb',
    ghRepo: 'trebeljahr/quaternius-showcase',
    ghPath: 'public/glb/rpg_items_pack/Crown2.glb',
  },
  chalice: {
    cacheKey: 'royals-src/Chalice.glb',
    ghRepo: 'trebeljahr/quaternius-showcase',
    ghPath: 'public/glb/rpg_items_pack/Chalice.glb',
  },
  trojanHorse: {
    cacheKey: 'heavy-src/wooden-trojan-horse.glb',
    stagingRel: 'mint/wooden-trojan-horse.glb',
    mintSlug: 'wooden-trojan-horse',
  },
  cartoonOtter: {
    cacheKey: 'heavy-src/cartoon-otter.glb',
    stagingRel: 'mint/cartoon-otter.glb',
    mintSlug: 'cartoon-otter',
  },
  firePhoenix: {
    cacheKey: 'heavy-src/fire-phoenix-bird.glb',
    stagingRel: 'mint/fire-phoenix-bird.glb',
    mintSlug: 'fire-phoenix-bird',
  },
};

const MENTORS_ROYALS_SPECS = [
  { id: 'dwarf_smith_anvil', category: 'mentor', race: 'dwarf', scale: [1.16, 0.80, 1.16], license: 'CC0-1.0', author: 'Kay Lousberg (KayKit)', kaykit: true, cacheKey: 'mentors/Engineer.glb', stagingRel: 'kaykit/Engineer.glb', ghRepo: 'GeorgeQLe/assets-kaykit-3d-characters', ghPath: 'assets/kaykit/adventurers-2.0/Characters/gltf/Engineer.glb' },
  { id: 'dwarf_miner_gravel', category: 'mentor', race: 'dwarf', scale: [1.14, 0.82, 1.14], license: 'CC0-1.0', author: 'Kay Lousberg (KayKit)', kaykit: true, cacheKey: 'mentors/Survivalist.glb', ghRepo: 'GeorgeQLe/assets-kaykit-3d-characters', ghPath: 'assets/kaykit/mystery-monthly-series-4/9 - March 2024 - Survivalist/character/Survivalist.glb' },
  { id: 'elf_star_lucia', category: 'mentor', race: 'elf', scale: [0.93, 1.07, 0.93], license: 'CC0-1.0', author: 'Kay Lousberg (KayKit)', kaykit: true, cacheKey: 'mentors/Druid.glb', stagingRel: 'kaykit/Druid.glb', ghRepo: 'GeorgeQLe/assets-kaykit-3d-characters', ghPath: 'assets/kaykit/adventurers-2.0/Characters/gltf/Druid.glb' },
  { id: 'elf_forest_syl', category: 'mentor', race: 'elf', scale: [0.94, 1.06, 0.94], license: 'CC0-1.0', author: 'Kay Lousberg (KayKit)', kaykit: true, cacheKey: 'mentors/Ranger.glb', stagingRel: 'kaykit/Ranger.glb', ghRepo: 'GeorgeQLe/assets-kaykit-3d-characters', ghPath: 'assets/kaykit/adventurers-2.0/Characters/gltf/Ranger.glb' },
  { id: 'king_otto', category: 'royal', race: 'human-royal', scale: [1.0, 1.0, 1.0], license: 'CC0-1.0', author: 'Kay Lousberg (KayKit) + TokenCraft Royal Sculpt', kaykit: true, blenderFile: 'king_otto.glb' },
  { id: 'queen_celine', category: 'royal', race: 'human-royal', scale: [0.97, 0.98, 0.97], license: 'CC0-1.0', author: 'Kay Lousberg (KayKit) + TokenCraft Royal Sculpt', kaykit: true, blenderFile: 'queen_celine.glb' },
  { id: 'paladin_ironface', category: 'mentor', race: 'human-knight', scale: [1.02, 1.02, 1.02], license: 'CC0-1.0', author: 'Kay Lousberg (KayKit)', kaykit: true, cacheKey: 'mentors/Paladin.glb', ghRepo: 'GeorgeQLe/assets-kaykit-3d-characters', ghPath: 'assets/kaykit/mystery-monthly-series-4/10 - April 2024 - Paladin/characters/gltf/Paladin.glb' },
  { id: 'royal_guard_knight', category: 'royal-guard', race: 'human-knight', scale: [1.0, 1.0, 1.0], license: 'CC0-1.0', author: 'Kay Lousberg (KayKit)', kaykit: true, cacheKey: 'mentors/Knight_v2.glb', ghRepo: 'GeorgeQLe/assets-kaykit-3d-characters', ghPath: 'assets/kaykit/adventurers-2.0/Characters/gltf/Knight.glb' },
  { id: 'witch_apothecary_bobo', category: 'mentor', race: 'witch', scale: [0.96, 0.94, 0.96], license: 'CC0-1.0', author: 'Kay Lousberg (KayKit)', kaykit: true, cacheKey: 'mentors/Witch.glb', ghRepo: 'GeorgeQLe/assets-kaykit-3d-characters', ghPath: 'assets/kaykit/mystery-monthly-series-5/5 - November 2024 - Witch/characters/Witch.glb' },
  { id: 'wizard_merlin', category: 'mentor', race: 'wizard', scale: [1.0, 1.02, 1.0], license: 'CC0-1.0', author: 'Kay Lousberg (KayKit)', kaykit: true, cacheKey: 'mentors/Mage.glb', stagingRel: 'kaykit/Mage.glb', ghRepo: 'GeorgeQLe/assets-kaykit-3d-characters', ghPath: 'assets/kaykit/adventurers-2.0/Characters/gltf/Mage.glb' },
  { id: 'scholar_oliver', category: 'mentor', race: 'scholar', scale: [0.98, 1.02, 0.98], license: 'CC0-1.0', author: 'Kay Lousberg (KayKit)', kaykit: true, cacheKey: 'mentors/Lorekeeper.glb', stagingRel: 'kaykit/Lorekeeper.glb', ghRepo: 'GeorgeQLe/assets-kaykit-3d-characters', ghPath: 'assets/kaykit/mystery-monthly-series-6/1 - July 2025 - Lorekeeper/characters/Lorekeeper.glb' },
  { id: 'cleric_viola', category: 'mentor', race: 'elf-scholar', scale: [0.95, 1.03, 0.95], license: 'CC0-1.0', author: 'Kay Lousberg (KayKit)', kaykit: true, cacheKey: 'mentors/Cleric.glb', ghRepo: 'GeorgeQLe/assets-kaykit-3d-characters', ghPath: 'assets/kaykit/mystery-monthly-series-6/3 - September 2025 - Cleric/characters/Cleric.glb' },
  { id: 'grandmaster_cloudsail', category: 'mentor', race: 'master-shipwright', scale: [1.08, 1.06, 1.08], license: 'CC0-1.0', author: 'Kay Lousberg (KayKit)', kaykit: true, cacheKey: 'mentors/Barbarian_Large.glb', ghRepo: 'GeorgeQLe/assets-kaykit-3d-characters', ghPath: 'assets/kaykit/adventurers-2.0/Characters/gltf/Barbarian_Large.glb' },
  { id: 'golem_obsidian_seven', category: 'mentor', race: 'construct', scale: [1.08, 1.08, 1.08], license: 'CC0-1.0', author: 'Kay Lousberg (KayKit)', kaykit: true, cacheKey: 'mentors/4GTN.glb', ghRepo: 'GeorgeQLe/assets-kaykit-3d-characters', ghPath: 'assets/kaykit/mystery-monthly-series-6/7 - January 2026 - 4GTN/characters/4GTN.glb' },
  { id: 'crystal_twin_alpha', category: 'mentor-apprentice', race: 'sprite', scale: [0.78, 0.78, 0.78], license: 'CC0-1.0', author: 'Kay Lousberg (KayKit)', kaykit: true, cacheKey: 'mentors/Helper_A.glb', ghRepo: 'GeorgeQLe/assets-kaykit-3d-characters', ghPath: 'assets/kaykit/mystery-monthly-series-5/6 - December 2024 - Helpers/characters/Helper_A.glb' },
  { id: 'crystal_twin_beta', category: 'mentor-apprentice', race: 'sprite', scale: [0.78, 0.78, 0.78], license: 'CC0-1.0', author: 'Kay Lousberg (KayKit)', kaykit: true, cacheKey: 'mentors/Helper_B.glb', ghRepo: 'GeorgeQLe/assets-kaykit-3d-characters', ghPath: 'assets/kaykit/mystery-monthly-series-5/6 - December 2024 - Helpers/characters/Helper_B.glb' },
  { id: 'villager_farmer_a', category: 'townfolk', race: 'human', scale: [0.98, 0.98, 0.98], license: 'CC0-1.0', author: 'Kay Lousberg (KayKit)', kaykit: true, cacheKey: 'mentors/Farmer_A.glb', ghRepo: 'GeorgeQLe/assets-kaykit-3d-characters', ghPath: 'assets/kaykit/mystery-monthly-series-6/12 - June 2026 - Farmers/characters/Farmer_A.glb' },
  { id: 'villager_farmer_b', category: 'townfolk', race: 'human', scale: [0.96, 0.96, 0.96], license: 'CC0-1.0', author: 'Kay Lousberg (KayKit)', kaykit: true, cacheKey: 'mentors/Farmer_B.glb', ghRepo: 'GeorgeQLe/assets-kaykit-3d-characters', ghPath: 'assets/kaykit/mystery-monthly-series-6/12 - June 2026 - Farmers/characters/Farmer_B.glb' },
];

const COMPANIONS_WILDLIFE_SPECS = [
  { id: 'owl_master_gewu', category: 'companion', species: 'owl', scale: [0.85, 0.85, 0.85], license: 'CC0-1.0', author: 'Vuena', stripLod1: true, cacheKey: 'animals/animal_owl.glb', stagingRel: 'vuena/animal_owl.glb', ghRepo: 'Vuena/free-low-poly-animals-cc0', ghPath: 'Models/GLB/animal_owl.glb', keepAnims: ['idle', 'idle_alt', 'walk', 'fly', 'sit', 'call', 'hit'] },
  { id: 'fox_companion_ali', category: 'companion', species: 'fox', scale: [0.90, 0.90, 0.90], license: 'CC0-1.0', author: 'Vuena', stripLod1: true, cacheKey: 'animals/animal_fox.glb', stagingRel: 'vuena/animal_fox.glb', ghRepo: 'Vuena/free-low-poly-animals-cc0', ghPath: 'Models/GLB/animal_fox.glb', keepAnims: ['idle', 'idle_alt', 'walk', 'run', 'sit', 'call', 'jump'] },
  { id: 'cat_ginger_tuanzi', category: 'companion', species: 'cat', scale: [0.82, 0.82, 0.82], license: 'CC0-1.0', author: 'Vuena', stripLod1: true, cacheKey: 'animals/animal_cat.glb', stagingRel: 'vuena/animal_cat.glb', ghRepo: 'Vuena/free-low-poly-animals-cc0', ghPath: 'Models/GLB/animal_cat.glb', keepAnims: ['idle', 'idle_alt', 'walk', 'sleep', 'sit', 'call'] },
  { id: 'otter_curator_inkpaw', category: 'companion', species: 'otter', scale: [0.95, 0.95, 0.95], license: 'CC0-1.0', author: 'Mint CC0', blenderFile: 'otter_curator.glb', addProceduralRig: 'bob' },
  { id: 'hound_sniffer', category: 'companion', species: 'dog', scale: [0.42, 0.42, 0.42], license: 'CC0-1.0', author: 'Quaternius (Tomas Laulhe)', cacheKey: 'animals/ShibaInu.glb', ghRepo: 'trebeljahr/quaternius-showcase', ghPath: 'public/glb/animals_pack/ShibaInu.glb', keepAnimRx: /(?:\||^)(Idle|Walk|Gallop|Eating)$/i },
  { id: 'parrot_repeater', category: 'companion-bird', species: 'parrot', scale: [0.018, 0.018, 0.018], license: 'CC-BY-3.0', author: 'Mirada / ro.me (three.js examples)', cacheKey: 'animals/Parrot.glb', stagingRel: 'threejs/Parrot.glb', ghRepo: 'mrdoob/three.js', ghPath: 'examples/models/gltf/Parrot.glb' },
  { id: 'flamingo_glider', category: 'wildlife-bird', species: 'flamingo', scale: [0.018, 0.018, 0.018], license: 'CC-BY-3.0', author: 'Mirada / ro.me (three.js examples)', cacheKey: 'animals/Flamingo.glb', ghRepo: 'mrdoob/three.js', ghPath: 'examples/models/gltf/Flamingo.glb' },
  { id: 'stork_messenger', category: 'wildlife-bird', species: 'stork', scale: [0.018, 0.018, 0.018], license: 'CC-BY-3.0', author: 'Mirada / ro.me (three.js examples)', cacheKey: 'animals/Stork.glb', ghRepo: 'mrdoob/three.js', ghPath: 'examples/models/gltf/Stork.glb' },
  { id: 'stag_forest_king', category: 'wildlife', species: 'stag', scale: [0.48, 0.48, 0.48], license: 'CC0-1.0', author: 'Quaternius (Tomas Laulhe)', cacheKey: 'animals/Stag.glb', stagingRel: 'quaternius/Stag.glb', ghRepo: 'trebeljahr/quaternius-showcase', ghPath: 'public/glb/animals_pack/Stag.glb', keepAnimRx: /(?:\||^)(Idle|Walk|Gallop|Eating)$/i },
  { id: 'deer_meadow', category: 'wildlife', species: 'deer', scale: [0.46, 0.46, 0.46], license: 'CC0-1.0', author: 'Quaternius (Tomas Laulhe)', cacheKey: 'animals/Deer.glb', ghRepo: 'trebeljahr/quaternius-showcase', ghPath: 'public/glb/animals_pack/Deer.glb', keepAnimRx: /(?:\||^)(Idle|Walk|Gallop|Eating)$/i },
  { id: 'horse_white_steed', category: 'wildlife', species: 'horse', scale: [0.48, 0.48, 0.48], license: 'CC0-1.0', author: 'Quaternius (Tomas Laulhe)', cacheKey: 'animals/Horse_White.glb', stagingRel: 'quaternius/Horse_White.glb', ghRepo: 'trebeljahr/quaternius-showcase', ghPath: 'public/glb/animals_pack/Horse_White.glb', keepAnimRx: /(?:\||^)(Idle|Walk|Gallop|Eating)$/i },
  { id: 'alpaca_cloud', category: 'wildlife', species: 'alpaca', scale: [0.46, 0.46, 0.46], license: 'CC0-1.0', author: 'Quaternius (Tomas Laulhe)', cacheKey: 'animals/Alpaca.glb', ghRepo: 'trebeljahr/quaternius-showcase', ghPath: 'public/glb/animals_pack/Alpaca.glb', keepAnimRx: /(?:\||^)(Idle|Walk|Gallop|Eating)$/i },
  { id: 'fox_meadow_swift', category: 'wildlife', species: 'fox', scale: [0.016, 0.016, 0.016], license: 'CC0-1.0', author: 'PixelMannen / Khronos glTF Sample', cacheKey: 'animals/Khronos_Fox.glb', stagingRel: 'threejs/Khronos_Fox.glb' },
  { id: 'sheep_pastoral', category: 'wildlife', species: 'sheep', scale: [0.65, 0.65, 0.65], license: 'CC0-1.0', author: 'Quaternius (Tomas Laulhe)', cacheKey: 'animals/Sheep.glb', petuniaRel: 'quaternius/farmanimal__Sheep.glb', ghRepo: 'trebeljahr/quaternius-showcase', ghPath: 'public/glb/animals_pack/Cow.glb', addProceduralRig: 'graze' },
  { id: 'llama_highland', category: 'wildlife', species: 'llama', scale: [0.65, 0.65, 0.65], license: 'CC0-1.0', author: 'Quaternius (Tomas Laulhe)', cacheKey: 'animals/Llama.glb', petuniaRel: 'quaternius/farmanimal__Llama.glb', ghRepo: 'trebeljahr/quaternius-showcase', ghPath: 'public/glb/animals_pack/Donkey.glb', addProceduralRig: 'graze' },
  { id: 'pug_dock_pup', category: 'wildlife', species: 'dog', scale: [0.60, 0.60, 0.60], license: 'CC0-1.0', author: 'Quaternius (Tomas Laulhe)', cacheKey: 'animals/Pug.glb', petuniaRel: 'quaternius/farmanimal__Pug.glb', ghRepo: 'trebeljahr/quaternius-showcase', ghPath: 'public/glb/animals_pack/Husky.glb', addProceduralRig: 'bob' },
  { id: 'koi_golden', category: 'wildlife-aquatic', species: 'koi', scale: [0.55, 0.55, 0.55], license: 'CC0-1.0', author: 'Quaternius (Tomas Laulhe)', cacheKey: 'animals/Koi.glb', ghRepo: 'trebeljahr/quaternius-showcase', ghPath: 'public/glb/cute_fish_pack/Koi.glb', addProceduralRig: 'swim' },
  { id: 'phoenix_spirit_bird', category: 'wildlife-bird', species: 'phoenix', scale: [1.15, 1.15, 1.15], license: 'CC0-1.0', author: 'Mint CC0', blenderFile: 'phoenix_bird.glb', addProceduralRig: 'hover' },
];

const BOSSES_12_SPECS = [
  { id: 'boss_ch01_red_imp', chapter: 'ch01', category: 'boss', scale: [1.45, 1.45, 1.45], license: 'CC0-1.0', author: 'Mint CC0', cacheKey: 'bosses/low-poly-red-devil-imp.glb', stagingRel: 'mint/low-poly-red-devil-imp.glb', ghRepo: 'mintdotgg/free-low-poly-models', ghPath: 'glb/low-poly-red-devil-imp.glb', addProceduralRig: 'bossHover' },
  { id: 'boss_ch02_jester_clown', chapter: 'ch02', category: 'boss', scale: [1.35, 1.35, 1.35], license: 'CC0-1.0', author: 'Kay Lousberg (KayKit)', kaykit: true, cacheKey: 'bosses/Clown.glb', ghRepo: 'GeorgeQLe/assets-kaykit-3d-characters', ghPath: 'assets/kaykit/mystery-monthly-series-4/11 - May 2024 - Clown/characters/Clown.glb' },
  { id: 'boss_ch03_clockwork_clanker', chapter: 'ch03', category: 'boss', scale: [1.38, 1.38, 1.38], license: 'CC0-1.0', author: 'Kay Lousberg (KayKit)', kaykit: true, cacheKey: 'bosses/Clanker.glb', stagingRel: 'kaykit/Clanker.glb', ghRepo: 'GeorgeQLe/assets-kaykit-3d-characters', ghPath: 'assets/kaykit/mystery-monthly-series-5/9 - March 2025 - Clanker/characters/Clanker.glb' },
  { id: 'boss_ch04_cyclops_monstrosity', chapter: 'ch04', category: 'boss', scale: [1.42, 1.42, 1.42], license: 'CC0-1.0', author: 'Kay Lousberg (KayKit)', kaykit: true, cacheKey: 'bosses/Monstrosity.glb', stagingRel: 'kaykit/Monstrosity.glb', ghRepo: 'GeorgeQLe/assets-kaykit-3d-characters', ghPath: 'assets/kaykit/mystery-monthly-series-6/4 - October 2025 - Monstrosity/characters/Monstrosity.glb' },
  { id: 'boss_ch05_frost_golem', chapter: 'ch05', category: 'boss', scale: [1.48, 1.48, 1.48], license: 'CC0-1.0', author: 'Kay Lousberg (KayKit)', kaykit: true, cacheKey: 'bosses/FrostGolem.glb', stagingRel: 'kaykit/FrostGolem.glb', ghRepo: 'GeorgeQLe/assets-kaykit-3d-characters', ghPath: 'assets/kaykit/mystery-monthly-series-5/7 - January 2025 - FrostGolem/characters/FrostGolem.glb' },
  { id: 'boss_ch06_dirty_hoarder', chapter: 'ch06', category: 'boss', scale: [1.40, 1.40, 1.40], license: 'CC0-1.0', author: 'Kay Lousberg (KayKit)', kaykit: true, cacheKey: 'bosses/Hoarder.glb', ghRepo: 'GeorgeQLe/assets-kaykit-3d-characters', ghPath: 'assets/kaykit/mystery-monthly-series-6/8 - February 2026 - Hoarder/characters/Hoarder.glb' },
  { id: 'boss_ch07_babble_slime', chapter: 'ch07', category: 'boss', scale: [1.65, 1.65, 1.65], license: 'CC0-1.0', author: 'Mint CC0', cacheKey: 'bosses/low-poly-wizard-slime.glb', stagingRel: 'mint/low-poly-wizard-slime.glb', ghRepo: 'mintdotgg/free-low-poly-models', ghPath: 'glb/low-poly-wizard-slime.glb', addProceduralRig: 'slimeBounce' },
  { id: 'boss_ch07_repeater_mech', chapter: 'ch07', category: 'boss-sub', scale: [0.55, 0.55, 0.55], license: 'CC0-1.0', author: 'Quaternius & Don McCurdy', cacheKey: 'bosses/RobotExpressive.glb', stagingRel: 'threejs/RobotExpressive.glb', ghRepo: 'mrdoob/three.js', ghPath: 'examples/models/gltf/RobotExpressive/RobotExpressive.glb', keepAnims: ['Idle', 'Walking', 'Wave', 'No', 'Yes', 'Punch', 'Dance'] },
  { id: 'boss_ch08_kraken_tentacle', chapter: 'ch08', category: 'boss', scale: [1.85, 1.85, 1.85], license: 'CC0-1.0', author: 'Mint CC0', cacheKey: 'bosses/kraken-tentacle.glb', stagingRel: 'mint/kraken-tentacle.glb', ghRepo: 'mintdotgg/free-low-poly-models', ghPath: 'glb/kraken-tentacle.glb', addProceduralRig: 'tentacleWhip' },
  { id: 'boss_ch09_sycophant_knight', chapter: 'ch09', category: 'boss', scale: [1.36, 1.36, 1.36], license: 'CC0-1.0', author: 'Kay Lousberg (KayKit)', kaykit: true, cacheKey: 'bosses/Vampire.glb', ghRepo: 'GeorgeQLe/assets-kaykit-3d-characters', ghPath: 'assets/kaykit/mystery-monthly-series-5/4 - October 2024 - Vampire/characters/Vampire.glb' },
  { id: 'boss_ch10_guessing_lich', chapter: 'ch10', category: 'boss', scale: [1.38, 1.38, 1.38], license: 'CC0-1.0', author: 'Kay Lousberg (KayKit)', kaykit: true, cacheKey: 'bosses/Necromancer.glb', ghRepo: 'GeorgeQLe/assets-kaykit-3d-characters', ghPath: 'assets/kaykit/skeletons-1.1/characters/gltf/Necromancer.glb' },
  { id: 'boss_ch11_trojan_horse', chapter: 'ch11', category: 'boss', scale: [1.75, 1.75, 1.75], license: 'CC0-1.0', author: 'Mint CC0', blenderFile: 'trojan_horse.glb', addProceduralRig: 'trojanRoll' },
  { id: 'boss_ch12_overfit_dragon', chapter: 'ch12', category: 'boss', scale: [1.95, 1.95, 1.95], license: 'CC0-1.0', author: 'Mint CC0', cacheKey: 'bosses/low-poly-orange-dragon.glb', stagingRel: 'mint/low-poly-orange-dragon.glb', ghRepo: 'mintdotgg/free-low-poly-models', ghPath: 'glb/low-poly-orange-dragon.glb', addProceduralRig: 'bossHover' },
  { id: 'boss_minion_skeleton', chapter: 'ch10', category: 'boss-minion', scale: [1.0, 1.0, 1.0], license: 'CC0-1.0', author: 'Kay Lousberg (KayKit)', kaykit: true, cacheKey: 'bosses/Skeleton_Minion.glb', ghRepo: 'GeorgeQLe/assets-kaykit-3d-characters', ghPath: 'assets/kaykit/skeletons-1.1/characters/gltf/Skeleton_Minion.glb' },
  { id: 'boss_minion_mushroom', chapter: 'ch06', category: 'boss-minion', scale: [1.15, 1.15, 1.15], license: 'CC0-1.0', author: 'Mint CC0', cacheKey: 'bosses/mushroom-king.glb', ghRepo: 'mintdotgg/free-low-poly-models', ghPath: 'glb/mushroom-king.glb', addProceduralRig: 'slimeBounce' },
];

function qProp(id, subcat, ghSubPath, scale = 1.0, extra = {}) {
  return {
    id,
    category: 'prop',
    subcategory: subcat,
    scale: Array.isArray(scale) ? scale : [scale, scale, scale],
    license: 'CC0-1.0',
    author: 'Quaternius (Tomas Laulhe)',
    cacheKey: `props/${ghSubPath.replace(/\//g, '__')}`,
    ghRepo: 'trebeljahr/quaternius-showcase',
    ghPath: `public/glb/${ghSubPath}`,
    ...extra,
  };
}

function kProp(id, subcat, kenneyFile, scale = 1.0, extra = {}) {
  return {
    id,
    category: 'prop',
    subcategory: subcat,
    scale: Array.isArray(scale) ? scale : [scale, scale, scale],
    license: 'CC0-1.0',
    author: 'Kenney',
    isKenneyColormap: true,
    cacheKey: `props/kenney/${kenneyFile}`,
    ghRepo: 'GeorgeQLe/assets-3d-medieval',
    ghPath: `assets/kenney/castle-kit/Models/GLB format/${kenneyFile}`,
    ...extra,
  };
}

const WORLD_PROPS_SPECS = [
  // Buildings & Towers (18)
  qProp('prop_blacksmith_shop', 'building', 'medieval_village_pack/Blacksmith.glb', 1.0, { stagingRel: 'quaternius/Blacksmith_Building.glb' }),
  qProp('prop_village_inn', 'building', 'medieval_village_pack/Inn.glb', 1.0),
  qProp('prop_windmill_village', 'building', 'medieval_village_pack/Mill.glb', 1.0),
  qProp('prop_bell_tower', 'building', 'medieval_village_pack/Bell_Tower.glb', 1.0),
  qProp('prop_cottage_1', 'building', 'medieval_village_pack/House_1.glb', 1.0),
  qProp('prop_cottage_2', 'building', 'medieval_village_pack/House_2.glb', 1.0),
  qProp('prop_cottage_3', 'building', 'medieval_village_pack/House_3.glb', 1.0),
  qProp('prop_cottage_4', 'building', 'medieval_village_pack/House_4.glb', 1.0),
  qProp('prop_sawmill', 'building', 'medieval_village_pack/Sawmill.glb', 1.0),
  qProp('prop_sawmill_wheel', 'mechanism', 'medieval_village_pack/Sawmill_saw.glb', 1.0),
  qProp('prop_stable', 'building', 'medieval_village_pack/Stable.glb', 1.0),
  qProp('prop_gazebo', 'building', 'medieval_village_pack/Gazebo.glb', 1.0),
  qProp('prop_stone_well', 'village', 'medieval_village_pack/Well.glb', 1.0),
  { id: 'prop_tower_windmill', category: 'prop', subcategory: 'building', scale: [1, 1, 1], license: 'CC0-1.0', author: 'Quaternius (Tomas Laulhe)', cacheKey: 'props/TowerWindmill.glb', petuniaRel: 'quaternius/farmbuildings__TowerWindmill.glb', ghRepo: 'trebeljahr/quaternius-showcase', ghPath: 'public/glb/real_time_strategy_pack/Windmill_FirstAge.glb' },
  { id: 'prop_water_tower', category: 'prop', subcategory: 'building', scale: [1, 1, 1], license: 'CC0-1.0', author: 'Quaternius (Tomas Laulhe)', cacheKey: 'props/WaterTower.glb', petuniaRel: 'quaternius/farmbuildings__WaterTower.glb', ghRepo: 'trebeljahr/quaternius-showcase', ghPath: 'public/glb/real_time_strategy_pack/WatchTower_FirstAge_Level1.glb' },
  qProp('prop_watchtower_roof', 'building', 'modular_medieval_buildings_pack/WatchTowerWRoof.glb', 1.0),
  kProp('prop_square_tower_arch', 'fortress', 'tower-square-arch.glb', 1.25),
  { id: 'prop_beacon_lighthouse', category: 'prop', subcategory: 'building', scale: [1, 1, 1], license: 'MIT', author: 'GameHub Watchtower', cacheKey: 'props/beacon.glb', stagingRel: 'gamehub/beacon.glb', gaRel: 'harness/reuse/community/watchtower/beacon.glb' },

  // Castle Gates, Bridges, Siege & Fortifications (9)
  kProp('prop_castle_gate', 'fortress', 'gate.glb', 1.3),
  kProp('prop_drawbridge', 'fortress', 'bridge-draw.glb', 1.3),
  kProp('prop_siege_ballista', 'siege', 'siege-ballista.glb', 1.15, { stagingRel: 'kenney/siege-ballista.glb' }),
  kProp('prop_siege_catapult', 'siege', 'siege-catapult.glb', 1.15),
  kProp('prop_flag_banner_long', 'banner', 'flag-banner-long.glb', 1.2),
  kProp('prop_flag_pennant', 'banner', 'flag-pennant.glb', 1.2),
  qProp('prop_dungeon_arch', 'architecture', 'modular_dungeon_1/Arch.glb', 1.0),
  qProp('prop_dungeon_arch_bars', 'architecture', 'modular_dungeon_1/Arch_bars.glb', 1.0),
  qProp('prop_horse_statue', 'monument', 'modular_dungeon_1/Statue_Horse.glb', 1.0),

  // Markets, Carts, Docks, Ships & Mines (12)
  qProp('prop_market_stall_1', 'market', 'medieval_village_pack/MarketStand_1.glb', 1.0),
  qProp('prop_market_stall_2', 'market', 'medieval_village_pack/MarketStand_2.glb', 1.0),
  qProp('prop_village_cart', 'vehicle', 'medieval_village_pack/Cart.glb', 1.0),
  { id: 'prop_diorama_cart', category: 'prop', subcategory: 'vehicle', scale: [1, 1, 1], license: 'CC0-1.0', author: 'Kenney', isKenneyColormap: true, cacheKey: 'props/kenney/diorama-cart.glb', gaRel: 'games/traffic/game/assets/style-low-poly-diorama/cart.glb' },
  qProp('prop_sail_ship', 'ship', 'ships_pack/Sail_ship.glb', 1.0, { stagingRel: 'quaternius/Sail_ship.glb' }),
  qProp('prop_boat_sail', 'ship', 'ships_pack/BoatWSail.glb', 1.0),
  qProp('prop_viking_ship', 'ship', 'ships_pack/Viking_boat.glb', 1.0),
  qProp('prop_row_skiff', 'ship', 'ships_pack/Lifeboat.glb', 1.0),
  qProp('prop_dock_long', 'harbor', 'cute_fish_pack/Dock_Long.glb', 1.0),
  qProp('prop_dock_wide', 'harbor', 'cute_fish_pack/Dock_Wide.glb', 1.0),
  qProp('prop_dock_stairs', 'harbor', 'cute_fish_pack/Dock_Stairs.glb', 1.0),
  qProp('prop_mine_entrance', 'mining', 'real_time_strategy_pack/Mine.glb', 1.0),

  // Smithy, Royal Hall, Archive & Workshop Furniture (18)
  { id: 'prop_blacksmith_anvil', category: 'prop', subcategory: 'smithy', scale: [1, 1, 1], license: 'CC0-1.0', author: 'Mint CC0', cacheKey: 'props/blacksmith-anvil-workbench.glb', ghRepo: 'mintdotgg/free-low-poly-models', ghPath: 'glb/blacksmith-anvil-workbench.glb' },
  qProp('prop_war_hammer_gold', 'smithy', 'rpg_items_pack/Hammer_Double_Golden.glb', 1.0),
  qProp('prop_alchemy_cauldron', 'alchemy', 'medieval_village_pack/Cauldron.glb', 1.0),
  qProp('prop_bonfire_lit', 'hearth', 'medieval_village_pack/Bonfire_Lit.glb', 1.0),
  qProp('prop_brass_bell', 'clockwork', 'medieval_village_pack/Bell.glb', 1.0),
  { id: 'prop_royal_throne', category: 'prop', subcategory: 'royal', scale: [1, 1, 1], license: 'CC0-1.0', author: 'TokenCraft Open Asset (Blender CC0)', blenderFile: 'prop_royal_throne.glb' },
  { id: 'prop_armillary_sphere', category: 'prop', subcategory: 'astronomy', scale: [1, 1, 1], license: 'CC0-1.0', author: 'TokenCraft Open Asset (Blender CC0)', blenderFile: 'prop_armillary_sphere.glb' },
  qProp('prop_royal_crown_gold', 'royal', 'rpg_items_pack/Crown.glb', 1.0),
  qProp('prop_royal_crown_gem', 'royal', 'rpg_items_pack/Crown2.glb', 1.0),
  qProp('prop_royal_chalice', 'royal', 'rpg_items_pack/Chalice.glb', 1.0),
  qProp('prop_grand_bookshelf', 'archive', 'house_interior_pack/Bookshelf.glb', 1.0),
  qProp('prop_archive_shelf_large', 'archive', 'house_interior_pack/Shelf_Large.glb', 1.0),
  qProp('prop_feast_table_big', 'furniture', 'modular_dungeon_1/Table_Big.glb', 1.0),
  qProp('prop_study_table_small', 'furniture', 'modular_dungeon_1/Table_Small.glb', 1.0),
  qProp('prop_wooden_bench_1', 'furniture', 'medieval_village_pack/Bench_1.glb', 1.0),
  qProp('prop_wooden_bench_2', 'furniture', 'medieval_village_pack/Bench_2.glb', 1.0),
  qProp('prop_stone_pedestal', 'monument', 'modular_dungeon_1/Pedestal.glb', 1.0),
  qProp('prop_ornate_column', 'architecture', 'modular_dungeon_1/Column2.glb', 1.0),

  // Books, Scrolls, Chests, Crystals, Potions & Lighting (14)
  qProp('prop_tome_open_1', 'archive', 'rpg_items_pack/Book1_Open.glb', 1.0),
  qProp('prop_tome_open_2', 'archive', 'rpg_items_pack/Book2_Open.glb', 1.0),
  qProp('prop_tome_closed', 'archive', 'rpg_items_pack/Book3_Closed.glb', 1.0),
  qProp('prop_parchment_scroll', 'archive', 'rpg_items_pack/Parchment.glb', 1.0),
  qProp('prop_chest_closed', 'treasure', 'rpg_items_pack/Chest_Closed.glb', 1.0),
  qProp('prop_chest_ingots', 'treasure', 'rpg_items_pack/Chest_Ingots.glb', 1.0),
  qProp('prop_chest_gold', 'treasure', 'modular_dungeon_1/Chest_Gold.glb', 1.0),
  { id: 'prop_fantasy_chest', category: 'prop', subcategory: 'treasure', scale: [1, 1, 1], license: 'CC0-1.0', author: 'Mint CC0', cacheKey: 'props/fantasy-treasure-chest.glb', ghRepo: 'mintdotgg/free-low-poly-models', ghPath: 'glb/fantasy-treasure-chest.glb' },
  qProp('prop_coin_pile', 'treasure', 'modular_dungeon_1/Coin_Pile.glb', 1.0),
  qProp('prop_crystal_cluster_1', 'crystal', 'rpg_items_pack/Crystal1.glb', 1.0),
  qProp('prop_crystal_cluster_2', 'crystal', 'rpg_items_pack/Crystal2.glb', 1.0),
  qProp('prop_crystal_cluster_3', 'crystal', 'rpg_items_pack/Crystal3.glb', 1.0),
  qProp('prop_potion_flask_1', 'alchemy', 'rpg_items_pack/Potion1_Filled.glb', 1.0),
  { id: 'prop_street_lantern', category: 'prop', subcategory: 'lighting', scale: [1, 1, 1], license: 'CC0-1.0', author: 'Kenney', isKenneyColormap: true, cacheKey: 'props/kenney/diorama-lantern.glb', gaRel: 'games/traffic/game/assets/style-low-poly-diorama/lantern.glb' },

  // Village Life, Trees, Flowerbeds, Mushrooms & Rocks (16)
  qProp('prop_wall_banner', 'banner', 'modular_dungeon_1/Banner.glb', 1.0),
  qProp('prop_wall_torch', 'lighting', 'modular_dungeon_1/Torch.glb', 1.0),
  qProp('prop_oak_barrel', 'village', 'medieval_village_pack/Barrel.glb', 1.0),
  qProp('prop_cargo_crate', 'village', 'medieval_village_pack/Crate.glb', 1.0),
  qProp('prop_grain_bags', 'village', 'medieval_village_pack/Bags.glb', 1.0),
  qProp('prop_hay_stack', 'village', 'medieval_village_pack/Hay.glb', 1.0),
  qProp('prop_village_fence', 'village', 'medieval_village_pack/Fence.glb', 1.0),
  { id: 'prop_garden_hedge', category: 'prop', subcategory: 'nature', scale: [1, 1, 1], license: 'CC0-1.0', author: 'Kenney', isKenneyColormap: true, cacheKey: 'props/kenney/diorama-hedge.glb', gaRel: 'games/traffic/game/assets/style-low-poly-diorama/hedge.glb' },
  { id: 'prop_tree_crooked', category: 'prop', subcategory: 'nature', scale: [1, 1, 1], license: 'CC0-1.0', author: 'Kenney', isKenneyColormap: true, cacheKey: 'props/kenney/diorama-tree-crooked.glb', gaRel: 'games/traffic/game/assets/style-low-poly-diorama/tree-crooked.glb' },
  { id: 'prop_tree_high_round', category: 'prop', subcategory: 'nature', scale: [1, 1, 1], license: 'CC0-1.0', author: 'Kenney', isKenneyColormap: true, cacheKey: 'props/kenney/diorama-tree-high-round.glb', gaRel: 'games/traffic/game/assets/style-low-poly-diorama/tree-high-round.glb' },
  qProp('prop_pine_tree_1', 'nature', 'nature_pack/PineTree_1.glb', 1.0),
  qProp('prop_birch_tree_1', 'nature', 'nature_pack/BirchTree_1.glb', 1.0),
  qProp('prop_birch_autumn', 'nature', 'nature_pack/BirchTree_Autumn_1.glb', 1.0),
  qProp('prop_flowerbed', 'nature', 'nature_pack/Flowers.glb', 1.0),
  qProp('prop_mushroom_cluster', 'nature', 'crops_pack/Mushroom_Crop.glb', 1.0),
  qProp('prop_rock_cluster', 'nature', 'medieval_village_pack/Rock_1.glb', 1.0),
];

// ============================================================================
// 3. Parallel Fetch of All Required Source GLBs
// ============================================================================

async function fetchAllSources() {
  const jobs = [
    ...KAYKIT_ANIM_SOURCES,
    ...Object.values(HERO_BASE_INPUTS),
    ...MENTORS_ROYALS_SPECS.filter(s => !s.blenderFile),
    ...COMPANIONS_WILDLIFE_SPECS.filter(s => !s.blenderFile),
    ...BOSSES_12_SPECS.filter(s => !s.blenderFile),
    ...WORLD_PROPS_SPECS.filter(s => !s.blenderFile),
  ];
  let idx = 0;
  const resolved = new Map();
  const concurrency = 10;
  async function worker() {
    while (idx < jobs.length) {
      const job = jobs[idx++];
      const filePath = await resolveSourceAsset(job);
      resolved.set(job.cacheKey, filePath);
    }
  }
  await Promise.all(Array.from({ length: concurrency }, () => worker()));
  return resolved;
}

// ============================================================================
// 4. Blender 4.5.9 Hero Pass (Boy Xing Suo + Organic Gudu + Royals + Decimation)
// ============================================================================

function runBlenderHeroPass(resolvedMap) {
  const heavyPropsToDecimate = [];
  for (const spec of WORLD_PROPS_SPECS) {
    if (spec.blenderFile) continue;
    const srcPath = resolvedMap.get(spec.cacheKey);
    if (srcPath && statSync(srcPath).size > 55_000) {
      heavyPropsToDecimate.push({
        id: spec.id,
        src: srcPath,
        outFile: `decprop_${spec.id}.glb`,
      });
    }
  }

  const expectedFiles = [
    'xing_suo_hero.glb',
    'gudu_and_props.glb',
    'king_otto.glb',
    'queen_celine.glb',
    'trojan_horse.glb',
    'otter_curator.glb',
    'phoenix_bird.glb',
    'prop_royal_throne.glb',
    'prop_armillary_sphere.glb',
    ...heavyPropsToDecimate.map(p => p.outFile),
  ];
  if (
    !process.argv.includes('--rebuild-blender') &&
    expectedFiles.every(f => isValidGlbFile(path.join(BLENDER_OUT_DIR, f)))
  ) {
    return new Map(heavyPropsToDecimate.map(p => [p.id, path.join(BLENDER_OUT_DIR, p.outFile)]));
  }
  const pyPath = path.join(BLENDER_OUT_DIR, 'hero_builder.py');
  const cfgPath = path.join(BLENDER_OUT_DIR, 'hero_config.json');

  const cfg = {
    outDir: BLENDER_OUT_DIR,
    protagonistA: resolvedMap.get(HERO_BASE_INPUTS.protagonistA.cacheKey),
    knightV2: resolvedMap.get('mentors/Knight_v2.glb'),
    cleric: resolvedMap.get('mentors/Cleric.glb'),
    king: resolvedMap.get(HERO_BASE_INPUTS.king.cacheKey),
    queen: resolvedMap.get(HERO_BASE_INPUTS.queen.cacheKey),
    crown2: resolvedMap.get(HERO_BASE_INPUTS.crown2.cacheKey),
    chalice: resolvedMap.get(HERO_BASE_INPUTS.chalice.cacheKey),
    trojanHorse: resolvedMap.get(HERO_BASE_INPUTS.trojanHorse.cacheKey),
    cartoonOtter: resolvedMap.get(HERO_BASE_INPUTS.cartoonOtter.cacheKey),
    firePhoenix: resolvedMap.get(HERO_BASE_INPUTS.firePhoenix.cacheKey),
    heavyProps: heavyPropsToDecimate,
  };
  writeFileSync(cfgPath, JSON.stringify(cfg, null, 2));

  const pyCode = `
import bpy, bmesh, json, math, os, sys
from mathutils import Vector, Euler

cfg_path = sys.argv[sys.argv.index('--') + 1]
with open(cfg_path, 'r', encoding='utf-8') as f:
    CFG = json.load(f)

OUT_DIR = CFG['outDir']

def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def make_mat(name, hex_rgb, rough=0.62, metal=0.04, emit_hex=None, emit_str=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get('Principled BSDF')
    r = ((hex_rgb >> 16) & 255) / 255.0
    g = ((hex_rgb >> 8) & 255) / 255.0
    b = (hex_rgb & 255) / 255.0
    # sRGB to linear approx
    bsdf.inputs['Base Color'].default_value = (r ** 2.2, g ** 2.2, b ** 2.2, 1.0)
    bsdf.inputs['Roughness'].default_value = rough
    bsdf.inputs['Metallic'].default_value = metal
    if emit_hex is not None and 'Emission Color' in bsdf.inputs:
        er = ((emit_hex >> 16) & 255) / 255.0
        eg = ((emit_hex >> 8) & 255) / 255.0
        eb = (emit_hex & 255) / 255.0
        bsdf.inputs['Emission Color'].default_value = (er ** 2.2, eg ** 2.2, eb ** 2.2, 1.0)
        bsdf.inputs['Emission Strength'].default_value = emit_str
    return m

def bind_mesh_to_armature(obj, arm, weights_by_bone):
    obj.parent = arm
    mod = obj.modifiers.new(name='Armature', type='ARMATURE')
    mod.object = arm
    n_verts = len(obj.data.vertices)
    all_idx = list(range(n_verts))
    for bname, w in weights_by_bone.items():
        vg = obj.vertex_groups.get(bname) or obj.vertex_groups.new(name=bname)
        if callable(w):
            for vi in all_idx:
                wv = float(w(obj.data.vertices[vi].co))
                if wv > 0.001:
                    vg.add([vi], wv, 'REPLACE')
        else:
            vg.add(all_idx, float(w), 'REPLACE')

def export_glb(filepath):
    bpy.ops.export_scene.gltf(
        filepath=filepath,
        export_format='GLB',
        export_yup=True,
        export_apply=False,
        export_skins=True,
        export_morph=True,
        export_animations=True,
    )

# ==============================================================================
# A. Customized 3.8-Head Rigged Boy Xing Suo (KayKit 23-bone CC0 base)
# ==============================================================================
def build_xing_suo():
    reset_scene()
    bpy.ops.import_scene.gltf(filepath=CFG['protagonistA'])
    arm = None
    to_remove = []
    for o in list(bpy.data.objects):
        if o.type == 'ARMATURE':
            arm = o
        elif o.name == 'Icosphere' or 'Glasses' in o.name:
            to_remove.append(o)
    for o in to_remove:
        bpy.data.objects.remove(o, do_unlink=True)

    # Smooth subdivide & sculpt 3.8-head proportions, rounded cheeks, and cute upturned nose on Head
    head_obj = bpy.data.objects.get('Protagonist_A_Head')
    if head_obj:
        bpy.context.view_layer.objects.active = head_obj
        sub = head_obj.modifiers.new(name='SmoothSubdiv', type='SUBSURF')
        sub.levels = 1
        sub.render_levels = 1
        # Apply subsurf above Armature so vertex weights interpolate smoothly!
        bpy.ops.object.modifier_move_to_index(modifier=sub.name, index=0)
        bpy.ops.object.modifier_apply(modifier=sub.name)
        pivot = Vector((0.0, 0.0, 1.245))
        for v in head_obj.data.vertices:
            rel = v.co - pivot
            # Refine to balanced 3.8-head storybook ratio (total ~2.18m, head ~0.575m)
            rel.x *= 0.88
            rel.y *= 0.88
            rel.z *= 0.84
            # Plump rosy cheeks around front-lower face (-Y is forward in Blender)
            if rel.y < -0.18 and 0.14 < rel.z < 0.36:
                cheek = math.exp(-((abs(rel.x) - 0.22) ** 2) / 0.018) * math.exp(-((rel.z - 0.23) ** 2) / 0.012)
                rel.y -= 0.032 * cheek
                rel.x += math.copysign(0.024 * cheek, rel.x)
            # Cute upturned storybook nose bridge at center front
            if abs(rel.x) < 0.09 and rel.y < -0.26 and 0.19 < rel.z < 0.33:
                nose = math.exp(-(rel.x ** 2) / 0.003) * math.exp(-((rel.z - 0.255) ** 2) / 0.004)
                rel.y -= 0.044 * nose
                rel.z += 0.014 * nose
            v.co = pivot + rel
        for poly in head_obj.data.polygons:
            poly.use_smooth = True
        head_obj.data.update()

    mat_hair = make_mat('XingSuoHair', 0x5c3422, rough=0.58)
    mat_brass = make_mat('XingSuoBrass', 0xe8ad50, rough=0.28, metal=0.82)
    mat_leather = make_mat('XingSuoLeather', 0x5a3620, rough=0.72, metal=0.05)
    mat_lens = make_mat('XingSuoLens', 0x6ce6f4, rough=0.14, metal=0.15, emit_hex=0x3eb8d4, emit_str=0.35)
    mat_scarf = make_mat('XingSuoScarf', 0xc93528, rough=0.68, metal=0.02)
    mat_gold_trim = make_mat('XingSuoGoldTrim', 0xf3be5c, rough=0.36, metal=0.62)

    # 1. Layered Anime Hair Tufts crowning & framing forehead
    hair_bm = bmesh.new()
    tuft_specs = [
        (0.0, -0.40, 1.79, 0.085, 0.22, (0.42, 0.0, 0.08)),
        (-0.13, -0.38, 1.78, 0.078, 0.21, (0.38, 0.12, -0.18)),
        (0.13, -0.38, 1.78, 0.078, 0.21, (0.38, -0.12, 0.18)),
        (-0.26, -0.31, 1.72, 0.072, 0.23, (0.25, 0.24, -0.34)),
        (0.26, -0.31, 1.72, 0.072, 0.23, (0.25, -0.24, 0.34)),
        (0.0, -0.12, 2.02, 0.11, 0.25, (-0.32, 0.0, 0.0)),
        (-0.18, -0.06, 1.98, 0.095, 0.23, (-0.28, -0.22, -0.25)),
        (0.18, -0.06, 1.98, 0.095, 0.23, (-0.28, 0.22, 0.25)),
        (-0.33, 0.04, 1.84, 0.088, 0.22, (-0.12, -0.38, -0.35)),
        (0.33, 0.04, 1.84, 0.088, 0.22, (-0.12, 0.38, 0.35)),
        (0.0, 0.24, 1.92, 0.105, 0.24, (-0.65, 0.0, 0.0)),
        (-0.19, 0.26, 1.86, 0.092, 0.22, (-0.62, -0.18, 0.20)),
        (0.19, 0.26, 1.86, 0.092, 0.22, (-0.62, 0.18, -0.20)),
    ]
    for tx, ty, tz, rad, depth, rot in tuft_specs:
        res = bmesh.ops.create_cone(hair_bm, cap_ends=True, cap_tris=True, segments=8, radius1=rad, radius2=0.008, depth=depth)
        verts = res['verts']
        rmat = Euler(rot, 'XYZ').to_matrix().to_4x4()
        for v in verts:
            v.co.x *= 1.25
            v.co.y *= 0.68
            v.co = rmat @ v.co + Vector((tx, ty, tz))
    hair_mesh = bpy.data.meshes.new('XingSuo_HairTufts')
    hair_bm.to_mesh(hair_mesh)
    hair_bm.free()
    for p in hair_mesh.polygons:
        p.use_smooth = True
    hair_obj = bpy.data.objects.new('XingSuo_HairTufts', hair_mesh)
    hair_obj.data.materials.append(mat_hair)
    bpy.context.collection.objects.link(hair_obj)
    bind_mesh_to_armature(hair_obj, arm, {'head': 1.0})

    # 2. Brass Aviator Goggles perched on forehead
    bpy.ops.mesh.primitive_torus_add(major_radius=0.39, minor_radius=0.026, major_segments=24, minor_segments=8, location=(0.0, -0.02, 1.73), rotation=(0.24, 0.0, 0.0))
    strap = bpy.context.active_object
    strap.scale = (0.95, 1.06, 0.85)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    strap.data.materials.append(mat_leather)

    goggle_parts = [strap]
    for side in (-1.0, 1.0):
        bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.098, depth=0.075, location=(side * 0.148, -0.41, 1.745), rotation=(1.32, 0.0, side * -0.18))
        rim = bpy.context.active_object
        rim.data.materials.append(mat_brass)
        goggle_parts.append(rim)

        bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=8, radius=0.082, location=(side * 0.148, -0.435, 1.750), rotation=(1.32, 0.0, side * -0.18))
        lens = bpy.context.active_object
        lens.scale = (1.0, 0.42, 1.0)
        lens.data.materials.append(mat_lens)
        goggle_parts.append(lens)

    bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=0.022, depth=0.11, location=(0.0, -0.43, 1.75), rotation=(0.0, math.pi * 0.5, 0.0))
    bridge = bpy.context.active_object
    bridge.data.materials.append(mat_brass)
    goggle_parts.append(bridge)

    bpy.ops.object.select_all(action='DESELECT')
    for gp in goggle_parts:
        gp.select_set(True)
    bpy.context.view_layer.objects.active = goggle_parts[0]
    bpy.ops.object.join()
    goggles_obj = bpy.context.active_object
    goggles_obj.name = 'XingSuo_BrassGoggles'
    for p in goggles_obj.data.polygons:
        p.use_smooth = True
    bind_mesh_to_armature(goggles_obj, arm, {'head': 1.0})

    # 3. Crimson Dual-Tail Scarf wrapped at neck & flowing over back (+Y)
    bpy.ops.mesh.primitive_torus_add(major_radius=0.22, minor_radius=0.068, major_segments=20, minor_segments=10, location=(0.0, -0.02, 1.235), rotation=(0.12, 0.0, 0.0))
    collar = bpy.context.active_object
    collar.scale = (1.06, 1.12, 0.86)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    collar.data.materials.append(mat_scarf)

    scarf_parts = [collar]
    for idx_t, (sx, len_t, yaw_t) in enumerate([(-0.105, 0.62, -0.18), (0.115, 0.54, 0.21)]):
        bm = bmesh.new()
        segs = 10
        prev_row = None
        for s in range(segs + 1):
            u = s / segs
            w = 0.072 * (1.0 + 0.35 * u) * (1.0 - 0.18 * (u ** 3))
            y = 0.18 + u * len_t
            z = 1.21 - u * 0.44 + math.sin(u * 4.2 + idx_t) * 0.038
            x_mid = sx + math.sin(u * 2.4) * 0.045 + u * yaw_t * 0.32
            v_l = bm.verts.new((x_mid - w, y, z))
            v_r = bm.verts.new((x_mid + w, y, z + 0.012))
            if prev_row is not None:
                f = bm.faces.new((prev_row[0], prev_row[1], v_r, v_l))
                f.material_index = 1 if s == segs else 0
            prev_row = (v_l, v_r)
        bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=0.024)
        tm = bpy.data.meshes.new(f'ScarfTail_{idx_t}')
        bm.to_mesh(tm)
        bm.free()
        tobj = bpy.data.objects.new(f'ScarfTail_{idx_t}', tm)
        tobj.data.materials.append(mat_scarf)
        tobj.data.materials.append(mat_gold_trim)
        bpy.context.collection.objects.link(tobj)
        scarf_parts.append(tobj)

    bpy.ops.object.select_all(action='DESELECT')
    for sp in scarf_parts:
        sp.select_set(True)
    bpy.context.view_layer.objects.active = scarf_parts[0]
    bpy.ops.object.join()
    scarf_obj = bpy.context.active_object
    scarf_obj.name = 'XingSuo_CrimsonScarf'
    for p in scarf_obj.data.polygons:
        p.use_smooth = True
    bind_mesh_to_armature(
        scarf_obj,
        arm,
        {
            'chest': lambda co: 0.82 if co.y < 0.36 else 0.45,
            'head': lambda co: 0.18 if co.y < 0.25 else 0.0,
            'spine': lambda co: 0.55 if co.y >= 0.36 else 0.0,
        },
    )

    # 4. Handheld Stepped Brass Spyglass at handslot.r (-0.883, 0.0, 1.049), pointing along -Y
    hx, hy, hz = -0.883, -0.02, 1.049
    spy_parts = []
    for seg_i, (r1, r2, dlen, yoff, mat_use) in enumerate([
        (0.030, 0.034, 0.12, 0.05, mat_brass),
        (0.036, 0.040, 0.13, -0.07, mat_leather),
        (0.042, 0.048, 0.13, -0.19, mat_brass),
        (0.044, 0.044, 0.018, -0.26, mat_lens),
    ]):
        bpy.ops.mesh.primitive_cone_add(vertices=14, radius1=r1, radius2=r2, depth=dlen, location=(hx, hy + yoff, hz), rotation=(math.pi * 0.5, 0.0, 0.0))
        sp = bpy.context.active_object
        sp.data.materials.append(mat_use)
        spy_parts.append(sp)
    bpy.ops.object.select_all(action='DESELECT')
    for sp in spy_parts:
        sp.select_set(True)
    bpy.context.view_layer.objects.active = spy_parts[0]
    bpy.ops.object.join()
    spy_obj = bpy.context.active_object
    spy_obj.name = 'XingSuo_BrassSpyglass'
    for p in spy_obj.data.polygons:
        p.use_smooth = True
    bind_mesh_to_armature(spy_obj, arm, {'handslot.r': 1.0})

    # Wrap entire rig + meshes under top-level 'xing_suo' container
    root_empty = bpy.data.objects.new('xing_suo', None)
    bpy.context.collection.objects.link(root_empty)
    arm.parent = root_empty
    export_glb(os.path.join(OUT_DIR, 'xing_suo_hero.glb'))

# ==============================================================================
# B. Smooth Subdivided Organic Teardrop Gudu + Standalone Hero Props
# ==============================================================================
def build_gudu_and_hero_props():
    reset_scene()
    mat_flame_body = make_mat('GuduBodyMat', 0xff7a1e, rough=0.35, metal=0.0, emit_hex=0xff9630, emit_str=0.65)
    mat_flame_core = make_mat('GuduCoreMat', 0xfff3b8, rough=0.25, metal=0.0, emit_hex=0xffe694, emit_str=0.90)
    mat_sclera = make_mat('GuduScleraMat', 0xfffdf4, rough=0.40, metal=0.0, emit_hex=0xfff8e6, emit_str=0.25)
    mat_ink = make_mat('GuduInkMat', 0x240d0a, rough=0.55, metal=0.0)
    mat_amber = make_mat('GuduIrisMat', 0xff9e22, rough=0.30, metal=0.0, emit_hex=0xffa834, emit_str=0.35)
    mat_blush = make_mat('GuduBlushMat', 0xff5442, rough=0.50, metal=0.0, emit_hex=0xff4d38, emit_str=0.30)

    gudu_root = bpy.data.objects.new('gudu_teardrop', None)
    bpy.context.collection.objects.link(gudu_root)
    gudu_anim = bpy.data.objects.new('gudu_teardrop_anim', None)
    bpy.context.collection.objects.link(gudu_anim)
    gudu_anim.parent = gudu_root

    # Manifold Subdivision Level 2 organic teardrop body (H:W = 1.26:1)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=14, radius=0.42, location=(0, 0, 0.48))
    body = bpy.context.active_object
    body.name = 'Gudu_OrganicBody'
    for v in body.data.vertices:
        nx, ny, nz = v.co.x / 0.42, v.co.y / 0.42, (v.co.z - 0.48) / 0.42
        h = max(0.0, min(1.0, (nz + 1.0) * 0.5))
        taper = (1.0 - 0.62 * (h ** 1.55)) if nz > 0 else (1.0 + 0.10 * (1.0 - abs(nz)))
        # Asymmetric central crest + left/right little flamelets at crown
        crest = 0.0
        if h > 0.68:
            th = (h - 0.68) / 0.32
            crest = 0.22 * (th ** 1.4) * math.exp(-(nx * nx * 4.5))
            crest += 0.11 * (th ** 1.6) * math.exp(-((nx + 0.28) ** 2) * 14.0)
            crest += 0.09 * (th ** 1.6) * math.exp(-((nx - 0.26) ** 2) * 14.0)
        v.co.x = nx * 0.42 * taper
        v.co.y = ny * 0.38 * taper
        v.co.z = 0.46 + nz * 0.48 + crest

    sub = body.modifiers.new(name='Subsurf', type='SUBSURF')
    sub.levels = 1
    bpy.ops.object.modifier_apply(modifier=sub.name)
    for p in body.data.polygons:
        p.use_smooth = True
    body.data.materials.append(mat_flame_body)
    body.parent = gudu_anim

    # Add Shape Keys (Morph Targets: mouthOpen, happy, surprised, proud) for crowd scheduler lip-sync!
    sk_basis = body.shape_key_add(name='Basis')
    sk_mouth = body.shape_key_add(name='mouthOpen')
    sk_happy = body.shape_key_add(name='happy')
    sk_surp = body.shape_key_add(name='surprised')
    sk_proud = body.shape_key_add(name='proud')
    for i, v in enumerate(body.data.vertices):
        co = sk_basis.data[i].co
        # mouthOpen stretches chin gently & puffs cheeks
        sk_mouth.data[i].co = Vector((co.x * 1.04, co.y * (1.05 if co.y < 0 else 1.0), co.z - (0.045 if co.z < 0.38 and co.y < -0.12 else 0.0)))
        sk_happy.data[i].co = Vector((co.x * 1.06, co.y, co.z * 0.97 + 0.02))
        sk_surp.data[i].co = Vector((co.x * 0.94, co.y * 0.95, co.z * 1.08))
        sk_proud.data[i].co = Vector((co.x * 1.03, co.y - (0.025 if co.z > 0.45 else 0.0), co.z * 1.04))

    # Cute 3-finger teardrop flame hands + Big white sclera eyes (-Y forward)
    extra_parts = []
    for side in (-1.0, 1.0):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=0.095, location=(side * 0.46, -0.12, 0.42))
        hand = bpy.context.active_object
        hand.scale = (0.85, 0.75, 1.25)
        hand.data.materials.append(mat_flame_core)
        extra_parts.append(hand)

        bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=10, radius=0.105, location=(side * 0.145, -0.345, 0.50))
        scl = bpy.context.active_object
        scl.scale = (0.95, 0.38, 1.05)
        scl.data.materials.append(mat_sclera)
        extra_parts.append(scl)

        bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=0.056, location=(side * 0.140, -0.378, 0.50))
        ir = bpy.context.active_object
        ir.scale = (0.92, 0.32, 0.98)
        ir.data.materials.append(mat_amber)
        extra_parts.append(ir)

        bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=8, radius=0.038, location=(side * 0.138, -0.392, 0.502))
        pu = bpy.context.active_object
        pu.scale = (0.90, 0.30, 0.95)
        pu.data.materials.append(mat_ink)
        extra_parts.append(pu)

        bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=6, radius=0.048, location=(side * 0.235, -0.325, 0.395))
        bl = bpy.context.active_object
        bl.scale = (1.15, 0.35, 0.68)
        bl.data.materials.append(mat_blush)
        extra_parts.append(bl)

    bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=0.068, location=(0.0, -0.358, 0.372))
    mouth = bpy.context.active_object
    mouth.scale = (1.22, 0.32, 0.72)
    mouth.data.materials.append(mat_ink)
    extra_parts.append(mouth)

    bpy.ops.object.select_all(action='DESELECT')
    for ep in extra_parts:
        ep.select_set(True)
    bpy.context.view_layer.objects.active = extra_parts[0]
    bpy.ops.object.join()
    face_obj = bpy.context.active_object
    face_obj.name = 'Gudu_Features'
    for p in face_obj.data.polygons:
        p.use_smooth = True
    face_obj.parent = gudu_anim

    # Standalone Xing Suo Brass Spyglass prop
    mat_brass = make_mat('SpyBrass', 0xe8ad50, rough=0.26, metal=0.84)
    mat_wood = make_mat('OakLog', 0x5c3720, rough=0.78, metal=0.04)
    mat_lens = make_mat('SpyLens', 0x6ce6f4, rough=0.14, metal=0.15, emit_hex=0x44c4e0, emit_str=0.35)

    spy_root = bpy.data.objects.new('xing_suo_spyglass', None)
    bpy.context.collection.objects.link(spy_root)
    spy_meshes = []
    for r1, r2, dl, zoff, mu in [
        (0.06, 0.07, 0.24, 0.12, mat_brass),
        (0.074, 0.082, 0.26, 0.36, mat_wood),
        (0.086, 0.098, 0.26, 0.60, mat_brass),
        (0.092, 0.092, 0.03, 0.74, mat_lens),
    ]:
        bpy.ops.mesh.primitive_cone_add(vertices=16, radius1=r1, radius2=r2, depth=dl, location=(0, 0, zoff))
        o = bpy.context.active_object
        o.data.materials.append(mu)
        spy_meshes.append(o)
    bpy.ops.object.select_all(action='DESELECT')
    for o in spy_meshes:
        o.select_set(True)
    bpy.context.view_layer.objects.active = spy_meshes[0]
    bpy.ops.object.join()
    spy_joined = bpy.context.active_object
    spy_joined.name = 'Spyglass_Mesh'
    spy_joined.parent = spy_root

    # Standalone Gudu Ember Crown & Hearth Logs prop
    crown_root = bpy.data.objects.new('gudu_ember_crown', None)
    bpy.context.collection.objects.link(crown_root)
    cr_meshes = []
    for ang in (-0.48, 0.52):
        bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=0.095, depth=0.86, location=(0, 0, 0.11), rotation=(math.pi * 0.5, 0.0, ang))
        lg = bpy.context.active_object
        lg.data.materials.append(mat_wood)
        cr_meshes.append(lg)
    for i in range(5):
        a = (i / 5.0) * math.pi * 2.0
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.085, location=(math.cos(a) * 0.22, math.sin(a) * 0.22, 0.16))
        em = bpy.context.active_object
        em.data.materials.append(mat_flame_core)
        cr_meshes.append(em)
    bpy.ops.object.select_all(action='DESELECT')
    for o in cr_meshes:
        o.select_set(True)
    bpy.context.view_layer.objects.active = cr_meshes[0]
    bpy.ops.object.join()
    cr_joined = bpy.context.active_object
    cr_joined.name = 'EmberCrown_Mesh'
    cr_joined.parent = crown_root

    export_glb(os.path.join(OUT_DIR, 'gudu_and_props.glb'))

def weld_and_decimate_mesh(obj, max_faces=2400, min_ratio=0.22):
    if obj.type != 'MESH' or len(obj.data.polygons) <= max_faces:
        return
    bpy.context.view_layer.objects.active = obj
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0004)
    bm.to_mesh(obj.data)
    bm.free()
    n_faces = len(obj.data.polygons)
    if n_faces <= max_faces:
        return
    ratio = max(min_ratio, min(0.85, float(max_faces) / float(n_faces)))
    dec = obj.modifiers.new(name='CompactDec', type='DECIMATE')
    dec.ratio = ratio
    # Move above Armature if present
    bpy.ops.object.modifier_move_to_index(modifier=dec.name, index=0)
    bpy.ops.object.modifier_apply(modifier=dec.name)

# ==============================================================================
# C. KayKit 23-Bone 3.8-Head Royal Sculpt: King Otto & Queen Celine
# ==============================================================================
def join_and_bake_parts(parts, obj_name):
    bpy.ops.object.select_all(action='DESELECT')
    for p in parts:
        p.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    if len(parts) > 1:
        bpy.ops.object.join()
    joined = bpy.context.active_object
    joined.name = obj_name
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    for poly in joined.data.polygons:
        poly.use_smooth = True
    joined.data.update()
    return joined

def build_royal_cape_mesh(mesh_name, mat_main, mat_trim, y_top=0.34, z_top=1.22, z_bot=0.22, w_top=0.38, w_bot=0.56):
    bm = bmesh.new()
    rows = 8
    cols = 8
    grid = []
    for r in range(rows + 1):
        v_t = r / rows
        w = w_top + (w_bot - w_top) * (v_t ** 0.92)
        z = z_top - (z_top - z_bot) * v_t
        y_base = y_top + 0.20 * (v_t ** 1.15) + math.sin(v_t * math.pi) * 0.04
        row_verts = []
        for c in range(cols + 1):
            u = (c / cols) * 2.0 - 1.0
            x = u * w
            # Gentle shoulder wrap & subtle royal pleat ripples
            pleat = math.cos(u * math.pi * 3.0) * 0.018 * v_t
            arch_y = -0.075 * (u * u) * (1.0 - 0.55 * v_t)
            vt = bm.verts.new((x, y_base + arch_y + pleat, z))
            row_verts.append(vt)
        grid.append(row_verts)
    for r in range(rows):
        for c in range(cols):
            f = bm.faces.new((grid[r][c], grid[r][c + 1], grid[r + 1][c + 1], grid[r + 1][c]))
            f.material_index = 1 if r >= rows - 1 else 0
    bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=0.028)
    m = bpy.data.meshes.new(mesh_name)
    bm.to_mesh(m)
    bm.free()
    for poly in m.polygons:
        poly.use_smooth = True
    obj = bpy.data.objects.new(mesh_name, m)
    obj.data.materials.append(mat_main)
    obj.data.materials.append(mat_trim)
    bpy.context.collection.objects.link(obj)
    return obj

def build_king_otto():
    reset_scene()
    bpy.ops.import_scene.gltf(filepath=CFG['knightV2'])
    arm = None
    to_remove = []
    for o in list(bpy.data.objects):
        if o.type == 'ARMATURE':
            arm = o
        elif o.name == 'Icosphere' or 'Helmet' in o.name or 'Cape' in o.name:
            to_remove.append(o)
    for o in to_remove:
        bpy.data.objects.remove(o, do_unlink=True)

    mat_gold = make_mat('KingOttoGold', 0xf2b949, rough=0.26, metal=0.84)
    mat_ruby = make_mat('KingOttoRuby', 0xd92438, rough=0.20, metal=0.12, emit_hex=0xa81628, emit_str=0.45)
    mat_crimson = make_mat('KingOttoCrimson', 0x9e1b28, rough=0.64, metal=0.04)
    mat_ermine = make_mat('KingOttoErmine', 0xf7f2e8, rough=0.74, metal=0.02)
    mat_spot = make_mat('KingOttoErmineSpot', 0x262024, rough=0.68, metal=0.02)
    mat_beard = make_mat('KingOttoBeard', 0xd69b3e, rough=0.56, metal=0.04)
    mat_grip = make_mat('KingOttoGrip', 0x54311d, rough=0.70, metal=0.05)

    # 1. Eight-Point Ruby Royal Gold Crown bound to 'head'
    crown_parts = []
    bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=0.432, depth=0.14, location=(0.0, -0.015, 2.15))
    band = bpy.context.active_object
    band.data.materials.append(mat_gold)
    crown_parts.append(band)

    bpy.ops.mesh.primitive_torus_add(major_radius=0.438, minor_radius=0.030, major_segments=24, minor_segments=8, location=(0.0, -0.015, 2.09))
    rim_lo = bpy.context.active_object
    rim_lo.data.materials.append(mat_gold)
    crown_parts.append(rim_lo)

    bpy.ops.mesh.primitive_torus_add(major_radius=0.442, minor_radius=0.026, major_segments=24, minor_segments=8, location=(0.0, -0.015, 2.21))
    rim_hi = bpy.context.active_object
    rim_hi.data.materials.append(mat_gold)
    crown_parts.append(rim_hi)

    bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=8, radius=0.395, location=(0.0, -0.015, 2.19))
    velvet_cap = bpy.context.active_object
    velvet_cap.scale = (1.0, 1.0, 0.42)
    velvet_cap.data.materials.append(mat_crimson)
    crown_parts.append(velvet_cap)

    for i in range(8):
        ang = (i / 8.0) * math.pi * 2.0
        sx = math.sin(ang)
        cy = -math.cos(ang)
        is_front = (i == 0)
        rad_pt = 0.436
        px = sx * rad_pt
        py = -0.015 + cy * rad_pt
        spire_h = 0.25 if is_front else (0.20 if i % 2 == 0 else 0.16)
        bpy.ops.mesh.primitive_cone_add(vertices=6, radius1=0.074 if is_front else 0.062, radius2=0.010, depth=spire_h, location=(px, py, 2.21 + spire_h * 0.5))
        sp = bpy.context.active_object
        sp.data.materials.append(mat_gold)
        crown_parts.append(sp)

        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.032 if is_front else 0.025, location=(px, py, 2.21 + spire_h + 0.015))
        prl = bpy.context.active_object
        prl.data.materials.append(mat_gold)
        crown_parts.append(prl)

        gx = sx * 0.456
        gy = -0.015 + cy * 0.456
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.052 if is_front else 0.036, location=(gx, gy, 2.15))
        gem = bpy.context.active_object
        gem.scale = (0.95, 0.65, 1.25 if is_front else 1.05)
        gem.data.materials.append(mat_ruby)
        crown_parts.append(gem)

    crown_obj = join_and_bake_parts(crown_parts, 'KingOtto_Crown')
    bind_mesh_to_armature(crown_obj, arm, {'head': 1.0})

    # 2. Golden Beard, Mustache & Sideburns bound to 'head'
    beard_parts = []
    bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=0.155, location=(0.0, -0.475, 1.275))
    chin_b = bpy.context.active_object
    chin_b.scale = (1.18, 0.62, 1.05)
    chin_b.data.materials.append(mat_beard)
    beard_parts.append(chin_b)

    for side in (-1.0, 1.0):
        bpy.ops.mesh.primitive_cone_add(vertices=8, radius1=0.068, radius2=0.018, depth=0.22, location=(side * 0.115, -0.515, 1.43), rotation=(0.12, side * 1.32, side * -0.25))
        stache = bpy.context.active_object
        stache.scale = (1.0, 0.62, 1.0)
        stache.data.materials.append(mat_beard)
        beard_parts.append(stache)

        bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=6, radius=0.105, location=(side * 0.185, -0.445, 1.32))
        jaw_b = bpy.context.active_object
        jaw_b.scale = (0.92, 0.58, 0.95)
        jaw_b.data.materials.append(mat_beard)
        beard_parts.append(jaw_b)

        bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=6, radius=0.075, location=(side * 0.485, -0.215, 1.54), rotation=(0.22, 0.0, side * 0.12))
        sburn = bpy.context.active_object
        sburn.scale = (0.48, 0.88, 1.65)
        sburn.data.materials.append(mat_beard)
        beard_parts.append(sburn)

    beard_obj = join_and_bake_parts(beard_parts, 'KingOtto_Beard')
    bind_mesh_to_armature(beard_obj, arm, {'head': 1.0})

    # 3. Crimson & Ermine Royal Mantle bound to 'chest' / 'spine'
    mantle_parts = [build_royal_cape_mesh('KingOtto_CapeCloth', mat_crimson, mat_gold, y_top=0.34, z_top=1.22, z_bot=0.22, w_top=0.39, w_bot=0.58)]
    bpy.ops.mesh.primitive_torus_add(major_radius=0.355, minor_radius=0.088, major_segments=20, minor_segments=10, location=(0.0, 0.045, 1.225), rotation=(0.10, 0.0, 0.0))
    ermine_col = bpy.context.active_object
    ermine_col.scale = (1.16, 1.05, 0.72)
    ermine_col.data.materials.append(mat_ermine)
    mantle_parts.append(ermine_col)

    for side in (-1.0, 1.0):
        bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=0.056, depth=0.032, location=(side * 0.21, -0.295, 1.185), rotation=(1.36, 0.0, side * -0.24))
        clasp = bpy.context.active_object
        clasp.data.materials.append(mat_gold)
        mantle_parts.append(clasp)

        for ang_s in (0.45, 1.15, 2.05):
            ex = side * math.sin(ang_s) * 0.41
            ey = 0.045 - math.cos(ang_s) * 0.37
            bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.022, location=(ex, ey, 1.225))
            sp_dot = bpy.context.active_object
            sp_dot.data.materials.append(mat_spot)
            mantle_parts.append(sp_dot)

    mantle_obj = join_and_bake_parts(mantle_parts, 'KingOtto_Mantle')
    bind_mesh_to_armature(
        mantle_obj,
        arm,
        {
            'chest': lambda co: max(0.20, min(0.92, (co.z - 0.35) / 0.85)),
            'spine': lambda co: max(0.08, min(0.80, 1.0 - (co.z - 0.35) / 0.85)),
        },
    )

    # 4. Golden Royal Scepter / Chalice Finial bound to 'handslot.r' (-0.883, 0.0, 1.049 along -Y)
    hx, hy, hz = -0.883, -0.02, 1.049
    scep_parts = []
    bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=6, radius=0.042, location=(hx, hy + 0.14, hz))
    pom = bpy.context.active_object
    pom.data.materials.append(mat_gold)
    scep_parts.append(pom)

    bpy.ops.mesh.primitive_cylinder_add(vertices=10, radius=0.024, depth=0.18, location=(hx, hy + 0.03, hz), rotation=(math.pi * 0.5, 0.0, 0.0))
    grip = bpy.context.active_object
    grip.data.materials.append(mat_grip)
    scep_parts.append(grip)

    bpy.ops.mesh.primitive_cone_add(vertices=12, radius1=0.032, radius2=0.024, depth=0.34, location=(hx, hy - 0.23, hz), rotation=(math.pi * 0.5, 0.0, 0.0))
    shaft = bpy.context.active_object
    shaft.data.materials.append(mat_gold)
    scep_parts.append(shaft)

    bpy.ops.mesh.primitive_cone_add(vertices=12, radius1=0.086, radius2=0.034, depth=0.11, location=(hx, hy - 0.44, hz), rotation=(math.pi * 0.5, 0.0, 0.0))
    cup = bpy.context.active_object
    cup.data.materials.append(mat_gold)
    scep_parts.append(cup)

    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.064, location=(hx, hy - 0.50, hz))
    orb = bpy.context.active_object
    orb.data.materials.append(mat_ruby)
    scep_parts.append(orb)

    bpy.ops.mesh.primitive_torus_add(major_radius=0.076, minor_radius=0.014, major_segments=16, minor_segments=6, location=(hx, hy - 0.50, hz))
    orb_ring = bpy.context.active_object
    orb_ring.data.materials.append(mat_gold)
    scep_parts.append(orb_ring)

    scep_obj = join_and_bake_parts(scep_parts, 'KingOtto_Scepter')
    bind_mesh_to_armature(scep_obj, arm, {'handslot.r': 1.0})

    root_empty = bpy.data.objects.new('king_otto', None)
    bpy.context.collection.objects.link(root_empty)
    arm.parent = root_empty
    export_glb(os.path.join(OUT_DIR, 'king_otto.glb'))

def build_queen_celine():
    reset_scene()
    bpy.ops.import_scene.gltf(filepath=CFG['cleric'])
    arm = None
    to_remove = []
    for o in list(bpy.data.objects):
        if o.type == 'ARMATURE':
            arm = o
        elif o.name == 'Icosphere' or 'HolyWater' in o.name:
            to_remove.append(o)
    for o in to_remove:
        bpy.data.objects.remove(o, do_unlink=True)

    mat_sgold = make_mat('QueenSilverGold', 0xf3d792, rough=0.24, metal=0.84)
    mat_silver = make_mat('QueenMoonSilver', 0xe6eefc, rough=0.22, metal=0.86)
    mat_sapph = make_mat('QueenSapphire', 0x2870f0, rough=0.18, metal=0.14, emit_hex=0x1c58d8, emit_str=0.52)
    mat_star = make_mat('QueenStarCrystal', 0x78ecff, rough=0.14, metal=0.12, emit_hex=0x3ec6f2, emit_str=0.68)
    mat_velvet = make_mat('QueenIndigoVelvet', 0x1e3c7d, rough=0.62, metal=0.05)
    mat_trim = make_mat('QueenGoldTrim', 0xf0be56, rough=0.30, metal=0.76)

    # 1. Silver-Gold Starlight Sapphire Tiara Crown bound to 'head'
    tiara_parts = []
    bpy.ops.mesh.primitive_torus_add(major_radius=0.414, minor_radius=0.028, major_segments=24, minor_segments=8, location=(0.0, -0.01, 2.055), rotation=(0.06, 0.0, 0.0))
    circlet = bpy.context.active_object
    circlet.data.materials.append(mat_sgold)
    tiara_parts.append(circlet)

    bpy.ops.mesh.primitive_torus_add(major_radius=0.408, minor_radius=0.020, major_segments=24, minor_segments=6, location=(0.0, -0.01, 2.105), rotation=(0.08, 0.0, 0.0))
    arch_band = bpy.context.active_object
    arch_band.data.materials.append(mat_silver)
    tiara_parts.append(arch_band)

    spire_defs = [
        (0.0, 0.30, 0.064, True),
        (-0.44, 0.22, 0.048, True),
        (0.44, 0.22, 0.048, True),
        (-0.88, 0.16, 0.040, False),
        (0.88, 0.16, 0.040, False),
        (-1.42, 0.12, 0.034, False),
        (1.42, 0.12, 0.034, False),
    ]
    for ang, sh, sr, has_gem in spire_defs:
        sx = math.sin(ang)
        cy = -math.cos(ang)
        px = sx * 0.412
        py = -0.01 + cy * 0.412
        bpy.ops.mesh.primitive_cone_add(vertices=6, radius1=sr, radius2=0.008, depth=sh, location=(px, py, 2.09 + sh * 0.5))
        sp = bpy.context.active_object
        sp.data.materials.append(mat_silver if abs(ang) > 0.2 else mat_sgold)
        tiara_parts.append(sp)

        if has_gem:
            bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.046 if ang == 0.0 else 0.034, location=(sx * 0.432, -0.01 + cy * 0.432, 2.10))
            gm = bpy.context.active_object
            gm.scale = (0.88, 0.62, 1.30)
            gm.data.materials.append(mat_sapph)
            tiara_parts.append(gm)

    # 4-point starlight finial atop center tiara spire
    for rot_y in (0.0, math.pi * 0.5):
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.048, location=(0.0, -0.422, 2.415), rotation=(0.0, rot_y, 0.0))
        st_f = bpy.context.active_object
        st_f.scale = (1.45, 0.42, 0.48) if rot_y == 0.0 else (0.48, 0.42, 1.45)
        st_f.data.materials.append(mat_star)
        tiara_parts.append(st_f)

    tiara_obj = join_and_bake_parts(tiara_parts, 'QueenCeline_Tiara')
    bind_mesh_to_armature(tiara_obj, arm, {'head': 1.0})

    # 2. Sapphire & Gold Velvet Mantle bound to 'chest' / 'spine'
    q_mantle_parts = [build_royal_cape_mesh('QueenCeline_CapeCloth', mat_velvet, mat_trim, y_top=0.28, z_top=1.21, z_bot=0.20, w_top=0.34, w_bot=0.54)]
    bpy.ops.mesh.primitive_torus_add(major_radius=0.295, minor_radius=0.064, major_segments=20, minor_segments=8, location=(0.0, 0.02, 1.215), rotation=(0.12, 0.0, 0.0))
    shawl = bpy.context.active_object
    shawl.scale = (1.18, 1.04, 0.68)
    shawl.data.materials.append(mat_velvet)
    q_mantle_parts.append(shawl)

    bpy.ops.mesh.primitive_torus_add(major_radius=0.315, minor_radius=0.020, major_segments=20, minor_segments=6, location=(0.0, 0.02, 1.185), rotation=(0.12, 0.0, 0.0))
    shawl_trim = bpy.context.active_object
    shawl_trim.scale = (1.18, 1.04, 0.75)
    shawl_trim.data.materials.append(mat_trim)
    q_mantle_parts.append(shawl_trim)

    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.046, location=(0.0, -0.275, 1.175))
    brooch = bpy.context.active_object
    brooch.scale = (1.15, 0.55, 1.15)
    brooch.data.materials.append(mat_sapph)
    q_mantle_parts.append(brooch)

    q_mantle_obj = join_and_bake_parts(q_mantle_parts, 'QueenCeline_Mantle')
    bind_mesh_to_armature(
        q_mantle_obj,
        arm,
        {
            'chest': lambda co: max(0.22, min(0.92, (co.z - 0.34) / 0.85)),
            'spine': lambda co: max(0.08, min(0.78, 1.0 - (co.z - 0.34) / 0.85)),
        },
    )

    # 3. Crystal Star Wand bound to 'handslot.r' (-0.883, 0.0, 1.049 along -Y)
    hx, hy, hz = -0.883, -0.02, 1.049
    wand_parts = []
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.036, location=(hx, hy + 0.12, hz))
    wpom = bpy.context.active_object
    wpom.data.materials.append(mat_sapph)
    wand_parts.append(wpom)

    bpy.ops.mesh.primitive_cone_add(vertices=10, radius1=0.024, radius2=0.018, depth=0.48, location=(hx, hy - 0.14, hz), rotation=(math.pi * 0.5, 0.0, 0.0))
    wshaft = bpy.context.active_object
    wshaft.data.materials.append(mat_silver)
    wand_parts.append(wshaft)

    bpy.ops.mesh.primitive_torus_add(major_radius=0.072, minor_radius=0.015, major_segments=16, minor_segments=6, location=(hx, hy - 0.44, hz))
    whalo = bpy.context.active_object
    whalo.data.materials.append(mat_sgold)
    wand_parts.append(whalo)

    for rot_z in (0.0, math.pi * 0.5):
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.068, location=(hx, hy - 0.455, hz), rotation=(0.0, 0.0, rot_z))
        wcrys = bpy.context.active_object
        wcrys.scale = (1.42, 1.15, 0.46) if rot_z == 0.0 else (0.46, 1.15, 1.42)
        wcrys.data.materials.append(mat_star)
        wand_parts.append(wcrys)

    wand_obj = join_and_bake_parts(wand_parts, 'QueenCeline_Wand')
    bind_mesh_to_armature(wand_obj, arm, {'handslot.r': 1.0})

    root_empty = bpy.data.objects.new('queen_celine', None)
    bpy.context.collection.objects.link(root_empty)
    arm.parent = root_empty
    export_glb(os.path.join(OUT_DIR, 'queen_celine.glb'))

# ==============================================================================
# D. Decimate Heavy Sculptures (Trojan Horse, Cartoon Otter, Phoenix) + Royal Throne & Armillary
# ==============================================================================
def decimate_single(src_path, ratio, out_name):
    reset_scene()
    bpy.ops.import_scene.gltf(filepath=src_path)
    for o in [obj for obj in bpy.data.objects if obj.type == 'MESH']:
        bpy.context.view_layer.objects.active = o
        dec = o.modifiers.new(name='Dec', type='DECIMATE')
        dec.ratio = ratio
        bpy.ops.object.modifier_apply(modifier=dec.name)
    export_glb(os.path.join(OUT_DIR, out_name))

def build_throne_and_armillary():
    # 1. Royal Throne
    reset_scene()
    mat_gold = make_mat('ThroneGold', 0xebb448, rough=0.28, metal=0.82)
    mat_velvet = make_mat('ThroneVelvet', 0xa82428, rough=0.72, metal=0.04)
    mat_oak = make_mat('ThroneOak', 0x4e2e1c, rough=0.75, metal=0.05)
    parts = []
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, 0.34))
    seat = bpy.context.active_object
    seat.scale = (0.95, 0.85, 0.16)
    seat.data.materials.append(mat_oak)
    parts.append(seat)

    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, -0.02, 0.45))
    cush = bpy.context.active_object
    cush.scale = (0.82, 0.74, 0.11)
    cush.data.materials.append(mat_velvet)
    parts.append(cush)

    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0.34, 1.15))
    back = bpy.context.active_object
    back.scale = (0.90, 0.14, 1.45)
    back.data.materials.append(mat_gold)
    parts.append(back)

    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0.27, 1.12))
    back_pad = bpy.context.active_object
    back_pad.scale = (0.70, 0.08, 1.18)
    back_pad.data.materials.append(mat_velvet)
    parts.append(back_pad)

    for sx in (-0.44, 0.44):
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(sx, -0.02, 0.64))
        arm_r = bpy.context.active_object
        arm_r.scale = (0.12, 0.78, 0.10)
        arm_r.data.materials.append(mat_gold)
        parts.append(arm_r)
        bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=0.11, location=(sx, 0.34, 1.92))
        fin = bpy.context.active_object
        fin.data.materials.append(mat_gold)
        parts.append(fin)

    bpy.ops.object.select_all(action='DESELECT')
    for p in parts:
        p.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    bpy.context.active_object.name = 'RoyalThroneMesh'
    export_glb(os.path.join(OUT_DIR, 'prop_royal_throne.glb'))

    # 2. Celestial Armillary Sphere
    reset_scene()
    mat_brass = make_mat('ArmBrass', 0xe6ac4c, rough=0.26, metal=0.85)
    mat_stone = make_mat('ArmStone', 0xd8ccb8, rough=0.80, metal=0.04)
    mat_core = make_mat('ArmStar', 0x7ef2e4, rough=0.18, metal=0.12, emit_hex=0x5ce0d8, emit_str=0.55)
    aparts = []
    bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.45, depth=0.24, location=(0, 0, 0.12))
    ped = bpy.context.active_object
    ped.data.materials.append(mat_stone)
    aparts.append(ped)
    bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=0.08, depth=0.72, location=(0, 0, 0.56))
    col = bpy.context.active_object
    col.data.materials.append(mat_brass)
    aparts.append(col)
    for rad, rot in [(0.68, (0.35, 0.0, 0.0)), (0.56, (-0.42, 0.55, 0.2)), (0.44, (0.85, -0.35, 0.4))]:
        bpy.ops.mesh.primitive_torus_add(major_radius=rad, minor_radius=0.032, major_segments=28, minor_segments=8, location=(0, 0, 1.32), rotation=rot)
        rg = bpy.context.active_object
        rg.data.materials.append(mat_brass)
        aparts.append(rg)
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.16, location=(0, 0, 1.32))
    st = bpy.context.active_object
    st.data.materials.append(mat_core)
    aparts.append(st)
    bpy.ops.object.select_all(action='DESELECT')
    for p in aparts:
        p.select_set(True)
    bpy.context.view_layer.objects.active = aparts[0]
    bpy.ops.object.join()
    bpy.context.active_object.name = 'ArmillaryMesh'
    export_glb(os.path.join(OUT_DIR, 'prop_armillary_sphere.glb'))

def decimate_heavy_props():
    for item in CFG.get('heavyProps', []):
        out_p = os.path.join(OUT_DIR, item['outFile'])
        reset_scene()
        bpy.ops.import_scene.gltf(filepath=item['src'])
        for o in [obj for obj in bpy.data.objects if obj.type == 'MESH']:
            weld_and_decimate_mesh(o, max_faces=1350, min_ratio=0.10)
        export_glb(out_p)

build_xing_suo()
build_gudu_and_hero_props()
build_king_otto()
build_queen_celine()
decimate_single(CFG['trojanHorse'], 0.22, 'trojan_horse.glb')
decimate_single(CFG['cartoonOtter'], 0.22, 'otter_curator.glb')
decimate_single(CFG['firePhoenix'], 0.22, 'phoenix_bird.glb')
build_throne_and_armillary()
decimate_heavy_props()
print('BLENDER_HERO_PASS_DONE')
`;

  writeFileSync(pyPath, pyCode);
  const res = spawnSync(BLENDER_BIN, ['-b', '--python', pyPath, '--', cfgPath], {
    encoding: 'utf8',
    maxBuffer: 32 * 1024 * 1024,
  });
  if (res.status !== 0 || !(res.stdout || '').includes('BLENDER_HERO_PASS_DONE')) {
    console.error(res.stdout);
    console.error(res.stderr);
    throw new Error('Blender 4.5.9 hero pass failed');
  }
  return new Map(heavyPropsToDecimate.map(p => [p.id, path.join(BLENDER_OUT_DIR, p.outFile)]));
}

// ============================================================================
// 5. Animation Authoring & Pack Merging Helpers (@gltf-transform)
// ============================================================================

function quatFromEulerXYZ(rx, ry, rz) {
  const cx = Math.cos(rx * 0.5), sx = Math.sin(rx * 0.5);
  const cy = Math.cos(ry * 0.5), sy = Math.sin(ry * 0.5);
  const cz = Math.cos(rz * 0.5), sz = Math.sin(rz * 0.5);
  return [
    sx * cy * cz + cx * sy * sz,
    cx * sy * cz - sx * cy * sz,
    cx * cy * sz + sx * sy * cz,
    cx * cy * cz - sx * sy * sz,
  ];
}

function attachProceduralNodeClips(doc, animNode, style = 'bob') {
  const buf = doc.getRoot().listBuffers()[0] || doc.createBuffer();
  const timesArr = new Float32Array([0, 0.4, 0.8, 1.2, 1.6]);
  const tAcc = doc.createAccessor().setType('SCALAR').setArray(timesArr).setBuffer(buf);

  const presets = {
    bob: {
      Idle_A: {
        pos: [[0, 0, 0], [0, 0.05, 0], [0, 0, 0], [0, 0.04, 0], [0, 0, 0]],
        rot: [[0, 0, 0], [0, 0.08, 0.03], [0, 0, 0], [0, -0.08, -0.03], [0, 0, 0]],
      },
      Waving: {
        pos: [[0, 0, 0], [0, 0.14, 0], [0, 0.03, 0], [0, 0.14, 0], [0, 0, 0]],
        rot: [[0, 0, 0], [-0.08, 0.22, 0.10], [0, -0.18, -0.10], [-0.08, 0.22, 0.10], [0, 0, 0]],
      },
      Interact: {
        pos: [[0, 0, 0], [0, 0.09, 0.08], [0, 0.02, 0.03], [0, 0.08, 0], [0, 0, 0]],
        rot: [[0, 0, 0], [0.16, 0, 0], [-0.06, 0, 0], [0.10, 0, 0], [0, 0, 0]],
      },
    },
    graze: {
      Idle_A: {
        pos: [[0, 0, 0], [0, 0.02, 0], [0, 0, 0], [0, 0.03, 0], [0, 0, 0]],
        rot: [[0, 0, 0], [0.14, 0.04, 0], [0.16, -0.04, 0], [0.02, 0, 0], [0, 0, 0]],
      },
      Walking_A: {
        pos: [[0, 0, 0], [0, 0.07, 0.03], [0, 0, 0], [0, 0.07, -0.03], [0, 0, 0]],
        rot: [[0, 0, 0], [0.04, 0, 0.05], [0, 0, 0], [-0.04, 0, -0.05], [0, 0, 0]],
      },
    },
    swim: {
      Idle_A: {
        pos: [[0, 0, 0], [0.06, 0.03, 0], [0, 0, 0], [-0.06, -0.02, 0], [0, 0, 0]],
        rot: [[0, 0, 0], [0, 0.22, 0.06], [0, 0, 0], [0, -0.22, -0.06], [0, 0, 0]],
      },
    },
    hover: {
      Idle_A: {
        pos: [[0, 0, 0], [0, 0.18, 0], [0, 0.02, 0], [0, 0.16, 0], [0, 0, 0]],
        rot: [[0, 0, 0], [-0.08, 0.06, 0.04], [0.06, 0, -0.04], [-0.06, -0.06, 0.03], [0, 0, 0]],
      },
      Cheering: {
        pos: [[0, 0, 0], [0, 0.28, 0], [0, 0.08, 0], [0, 0.26, 0], [0, 0, 0]],
        rot: [[0, 0, 0], [-0.14, 0.35, 0], [0.10, -0.35, 0], [-0.12, 0.25, 0], [0, 0, 0]],
      },
    },
    bossHover: {
      Idle_A: {
        pos: [[0, 0, 0], [0, 0.14, 0], [0, 0.01, 0], [0, 0.12, 0], [0, 0, 0]],
        rot: [[0, 0, 0], [0.06, 0.10, 0.04], [-0.04, 0, -0.04], [0.05, -0.10, 0.03], [0, 0, 0]],
      },
      Skeletons_Taunt: {
        pos: [[0, 0, 0], [0, 0.22, 0.16], [0, 0.04, -0.06], [0, 0.20, 0.14], [0, 0, 0]],
        rot: [[0, 0, 0], [0.22, 0.18, 0], [-0.14, -0.18, 0], [0.18, 0.10, 0], [0, 0, 0]],
      },
      Hit_A: {
        pos: [[0, 0, 0], [0, 0.10, -0.22], [0, 0.02, -0.10], [0, 0.04, -0.04], [0, 0, 0]],
        rot: [[0, 0, 0], [-0.32, 0.14, 0.12], [-0.14, -0.10, -0.08], [-0.05, 0, 0], [0, 0, 0]],
      },
    },
    slimeBounce: {
      Idle_A: {
        pos: [[0, 0, 0], [0, 0.16, 0], [0, 0, 0], [0, 0.12, 0], [0, 0, 0]],
        scl: [[1.06, 0.90, 1.06], [0.92, 1.14, 0.92], [1.08, 0.88, 1.08], [0.94, 1.10, 0.94], [1.06, 0.90, 1.06]],
      },
      Hit_A: {
        pos: [[0, 0, 0], [0, 0.08, -0.14], [0, 0, -0.04], [0, 0.04, 0], [0, 0, 0]],
        scl: [[1, 1, 1], [1.26, 0.68, 1.26], [0.88, 1.18, 0.88], [1.05, 0.95, 1.05], [1, 1, 1]],
      },
    },
    tentacleWhip: {
      Idle_A: {
        rot: [[0, 0, 0], [0.14, 0.18, 0.16], [-0.10, -0.12, -0.16], [0.12, -0.16, 0.12], [0, 0, 0]],
      },
      Skeletons_Taunt: {
        rot: [[0, 0, 0], [0.34, 0.25, 0.22], [-0.24, -0.25, -0.22], [0.28, 0.15, 0.18], [0, 0, 0]],
      },
      Hit_A: {
        rot: [[0, 0, 0], [-0.36, 0.15, -0.24], [0.18, -0.12, 0.16], [-0.08, 0, 0], [0, 0, 0]],
      },
    },
    trojanRoll: {
      Idle_A: {
        pos: [[0, 0, 0], [0, 0.02, 0.06], [0, 0, 0], [0, 0.02, -0.06], [0, 0, 0]],
        rot: [[0, 0, 0], [0.04, 0.03, 0], [0, 0, 0], [-0.04, -0.03, 0], [0, 0, 0]],
      },
      Hit_A: {
        pos: [[0, 0, 0], [0, 0.12, -0.18], [0, 0, -0.06], [0, 0.03, 0], [0, 0, 0]],
        rot: [[0, 0, 0], [-0.18, 0.08, 0.08], [0.08, -0.06, -0.05], [0, 0, 0], [0, 0, 0]],
      },
    },
  };

  const chosen = presets[style] || presets.bob;
  const clipNames = [];
  for (const [clipName, tracks] of Object.entries(chosen)) {
    const anim = doc.createAnimation(clipName);
    clipNames.push(clipName);
    if (tracks.pos) {
      const flat = new Float32Array(tracks.pos.flat());
      const outAcc = doc.createAccessor().setType('VEC3').setArray(flat).setBuffer(buf);
      const samp = doc.createAnimationSampler().setInput(tAcc).setOutput(outAcc).setInterpolation('LINEAR');
      const ch = doc.createAnimationChannel().setTargetNode(animNode).setTargetPath('translation').setSampler(samp);
      anim.addSampler(samp).addChannel(ch);
    }
    if (tracks.rot) {
      const quats = tracks.rot.flatMap(([rx, ry, rz]) => quatFromEulerXYZ(rx, ry, rz));
      const outAcc = doc.createAccessor().setType('VEC4').setArray(new Float32Array(quats)).setBuffer(buf);
      const samp = doc.createAnimationSampler().setInput(tAcc).setOutput(outAcc).setInterpolation('LINEAR');
      const ch = doc.createAnimationChannel().setTargetNode(animNode).setTargetPath('rotation').setSampler(samp);
      anim.addSampler(samp).addChannel(ch);
    }
    if (tracks.scl) {
      const flat = new Float32Array(tracks.scl.flat());
      const outAcc = doc.createAccessor().setType('VEC3').setArray(flat).setBuffer(buf);
      const samp = doc.createAnimationSampler().setInput(tAcc).setOutput(outAcc).setInterpolation('LINEAR');
      const ch = doc.createAnimationChannel().setTargetNode(animNode).setTargetPath('scale').setSampler(samp);
      anim.addSampler(samp).addChannel(ch);
    }
  }
  return clipNames;
}

function attachRoyalSkeletalClips(doc, containerNode) {
  const boneMap = new Map();
  function walk(n) {
    if (n.getName()) boneMap.set(n.getName(), n);
    for (const c of n.listChildren()) walk(c);
  }
  walk(containerNode);
  const head = boneMap.get('Head');
  const torso = boneMap.get('Chest') || boneMap.get('Torso');
  const armR = boneMap.get('UpperArm.R');
  const foreR = boneMap.get('LowerArm.R');
  const armL = boneMap.get('UpperArm.L');
  const legL = boneMap.get('UpperLeg.L');
  const legR = boneMap.get('UpperLeg.R');
  if (!torso) return [];

  const buf = doc.getRoot().listBuffers()[0] || doc.createBuffer();
  const times = doc.createAccessor().setType('SCALAR').setArray(new Float32Array([0, 0.45, 0.9, 1.35, 1.8])).setBuffer(buf);

  function addRotTrack(anim, node, eulers) {
    if (!node) return;
    const baseQ = node.getRotation();
    const mulQ = (a, b) => [
      a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
      a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
      a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
      a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
    ];
    const flat = eulers.flatMap(([rx, ry, rz]) => mulQ(baseQ, quatFromEulerXYZ(rx, ry, rz)));
    const out = doc.createAccessor().setType('VEC4').setArray(new Float32Array(flat)).setBuffer(buf);
    const samp = doc.createAnimationSampler().setInput(times).setOutput(out).setInterpolation('LINEAR');
    const ch = doc.createAnimationChannel().setTargetNode(node).setTargetPath('rotation').setSampler(samp);
    anim.addSampler(samp).addChannel(ch);
  }

  const idle = doc.createAnimation('Idle_A');
  addRotTrack(idle, torso, [[0, 0, 0], [0.03, 0.02, 0], [0, 0, 0], [-0.02, -0.02, 0], [0, 0, 0]]);
  addRotTrack(idle, head, [[0, 0, 0], [-0.03, 0.06, 0], [0, 0, 0], [0.02, -0.06, 0], [0, 0, 0]]);

  const wave = doc.createAnimation('Waving');
  addRotTrack(wave, armR, [[0, 0, 0], [0.2, 0, -1.15], [0.2, 0, -1.05], [0.2, 0, -1.15], [0, 0, 0]]);
  addRotTrack(wave, foreR, [[0, 0, 0], [0, 0, -0.45], [0, 0, 0.35], [0, 0, -0.45], [0, 0, 0]]);
  addRotTrack(wave, head, [[0, 0, 0], [-0.06, -0.10, 0.05], [-0.04, 0.08, -0.04], [-0.06, -0.10, 0.05], [0, 0, 0]]);

  const cheer = doc.createAnimation('Cheering');
  addRotTrack(cheer, armR, [[0, 0, 0], [0.15, 0, -1.35], [0.15, 0, -1.10], [0.15, 0, -1.35], [0, 0, 0]]);
  addRotTrack(cheer, armL, [[0, 0, 0], [0.15, 0, 1.35], [0.15, 0, 1.10], [0.15, 0, 1.35], [0, 0, 0]]);
  addRotTrack(cheer, torso, [[0, 0, 0], [-0.08, 0, 0], [0.04, 0, 0], [-0.08, 0, 0], [0, 0, 0]]);

  const interact = doc.createAnimation('Interact');
  addRotTrack(interact, armR, [[0, 0, 0], [0.65, 0.15, -0.35], [0.45, -0.10, -0.25], [0.60, 0.10, -0.30], [0, 0, 0]]);
  addRotTrack(interact, head, [[0, 0, 0], [0.12, 0.05, 0], [-0.04, -0.05, 0], [0.08, 0, 0], [0, 0, 0]]);

  const walkClip = doc.createAnimation('Walking_A');
  addRotTrack(walkClip, legL, [[0, 0, 0], [0.38, 0, 0], [0, 0, 0], [-0.38, 0, 0], [0, 0, 0]]);
  addRotTrack(walkClip, legR, [[0, 0, 0], [-0.38, 0, 0], [0, 0, 0], [0.38, 0, 0], [0, 0, 0]]);
  addRotTrack(walkClip, armL, [[0, 0, 0], [-0.26, 0, 0], [0, 0, 0], [0.26, 0, 0], [0, 0, 0]]);
  addRotTrack(walkClip, armR, [[0, 0, 0], [0.26, 0, 0], [0, 0, 0], [-0.26, 0, 0], [0, 0, 0]]);

  const hitClip = doc.createAnimation('Hit_A');
  addRotTrack(hitClip, torso, [[0, 0, 0], [-0.28, 0.12, 0.08], [0.10, -0.06, -0.04], [0, 0, 0], [0, 0, 0]]);
  addRotTrack(hitClip, head, [[0, 0, 0], [-0.22, -0.14, 0], [0.08, 0.05, 0], [0, 0, 0], [0, 0, 0]]);

  return ['Idle_A', 'Walking_A', 'Waving', 'Cheering', 'Interact', 'Hit_A'];
}

function disposeAnimationCompletely(anim) {
  for (const ch of anim.listChannels()) ch.dispose();
  for (const s of anim.listSamplers()) s.dispose();
  anim.dispose();
}

function stripAuxPbrMaps(doc) {
  for (const mat of doc.getRoot().listMaterials()) {
    mat.setNormalTexture(null);
    mat.setOcclusionTexture(null);
    mat.setMetallicRoughnessTexture(null);
  }
  for (const mesh of doc.getRoot().listMeshes()) {
    for (const prim of mesh.listPrimitives()) {
      if (prim.getAttribute('TANGENT')) {
        prim.setAttribute('TANGENT', null);
      }
      if (prim.getAttribute('TEXCOORD_1')) {
        prim.setAttribute('TEXCOORD_1', null);
      }
    }
  }
}

async function mountSharedKayKitRig(master, rigContainer, resolvedMap, desiredClipNames) {
  const wanted = new Set(desiredClipNames);
  const loadedClips = [];

  // Base canonical 23-bone hierarchy from Rig_Medium_General.glb
  const baseRigPath = resolvedMap.get('kaykit-anims/Rig_Medium_General.glb');
  const rigDoc = await io.read(baseRigPath);
  for (const n of rigDoc.getRoot().listNodes()) {
    if (n.getMesh()) {
      n.setMesh(null);
      n.setSkin(null);
    }
  }
  for (const a of rigDoc.getRoot().listAnimations()) {
    if (!wanted.has(a.getName())) disposeAnimationCompletely(a);
    else loadedClips.push(a.getName());
  }
  await rigDoc.transform(prune());
  const map0 = mergeDocuments(master, rigDoc);
  const sharedBones = new Map();
  for (const [, dst] of map0.entries()) {
    if (dst.propertyType === 'Node' && dst.getName()) {
      sharedBones.set(dst.getName(), dst);
    }
  }
  const rootBone = sharedBones.get('root');
  let topRig = rootBone;
  while (topRig.getParentNode()) topRig = topRig.getParentNode();
  rigContainer.addChild(topRig);

  // Pull remaining clips from supplementary KayKit animation files onto sharedBones
  for (const srcSpec of KAYKIT_ANIM_SOURCES.slice(1)) {
    const neededHere = srcSpec.pick.filter(c => wanted.has(c) && !loadedClips.includes(c));
    if (neededHere.length === 0) continue;
    const clipDoc = await io.read(resolvedMap.get(srcSpec.cacheKey));
    for (const n of clipDoc.getRoot().listNodes()) {
      if (n.getMesh()) {
        n.setMesh(null);
        n.setSkin(null);
      }
    }
    for (const a of clipDoc.getRoot().listAnimations()) {
      if (!neededHere.includes(a.getName())) disposeAnimationCompletely(a);
    }
    await clipDoc.transform(prune());
    const cmap = mergeDocuments(master, clipDoc);
    const tempNodes = [];
    for (const [, dst] of cmap.entries()) {
      if (dst.propertyType === 'Node') tempNodes.push(dst);
      if (dst.propertyType === 'Animation') {
        loadedClips.push(dst.getName());
        for (const ch of dst.listChannels()) {
          const tn = ch.getTargetNode();
          const bone = tn ? sharedBones.get(tn.getName()) : null;
          if (bone) {
            ch.setTargetNode(bone);
          } else {
            const orphanSampler = ch.getSampler();
            ch.dispose();
            if (orphanSampler && orphanSampler.listParents().filter(p => p.propertyType === 'AnimationChannel').length === 0) {
              orphanSampler.dispose();
            }
          }
        }
      }
    }
    for (const tn of tempNodes) tn.dispose();
  }

  return { sharedBones, rootBone, clips: [...new Set(loadedClips)] };
}

function stripStrayNodes(doc, { stripLod1 = false } = {}) {
  for (const n of doc.getRoot().listNodes()) {
    const nm = n.getName() || '';
    if (nm === 'Icosphere' && !n.getSkin()) {
      n.dispose();
      continue;
    }
    if (stripLod1 && /_LOD[123]$/i.test(nm)) {
      n.dispose();
    }
  }
}

async function addKayKitCharacterToSharedRig(master, rigContainer, sharedRig, charDoc, modelId) {
  stripStrayNodes(charDoc);
  const cmap = mergeDocuments(master, charDoc);
  const group = master.createNode(modelId);
  rigContainer.addChild(group);
  const oldJointNodes = new Set();

  for (const [, dst] of cmap.entries()) {
    if (dst.propertyType === 'Skin') {
      for (const j of dst.listJoints()) {
        oldJointNodes.add(j);
        const shared = sharedRig.sharedBones.get(j.getName());
        if (shared) dst.swap(j, shared);
      }
      if (dst.getSkeleton()) {
        dst.setSkeleton(sharedRig.sharedBones.get(dst.getSkeleton().getName()) || sharedRig.rootBone);
      }
    }
  }
  for (const [, dst] of cmap.entries()) {
    if (dst.propertyType === 'Node' && dst.getMesh()) {
      group.addChild(dst);
    }
  }
  for (const j of oldJointNodes) j.dispose();
  return group;
}

async function addStandaloneModelToScene(master, masterScene, modelDoc, modelId, opts = {}) {
  stripStrayNodes(modelDoc, { stripLod1: Boolean(opts.stripLod1) });
  stripAuxPbrMaps(modelDoc);

  if (opts.keepAnims) {
    const keepSet = new Set(opts.keepAnims);
    for (const a of modelDoc.getRoot().listAnimations()) {
      if (!keepSet.has(a.getName())) disposeAnimationCompletely(a);
    }
  } else if (opts.keepAnimRx) {
    for (const a of modelDoc.getRoot().listAnimations()) {
      if (!opts.keepAnimRx.test(a.getName() || '')) disposeAnimationCompletely(a);
    }
  }
  await modelDoc.transform(prune());

  const srcScenes = modelDoc.getRoot().listScenes();
  const srcRootChildren = srcScenes.length ? srcScenes[0].listChildren() : [];
  const cmap = mergeDocuments(master, modelDoc);

  // If the imported Blender scene already has a single top-level node named modelId, mount it directly
  if (srcRootChildren.length === 1 && srcRootChildren[0].getName() === modelId) {
    const mappedRoot = cmap.get(srcRootChildren[0]);
    masterScene.addChild(mappedRoot);
    let clips = [...cmap.values()].filter(v => v.propertyType === 'Animation').map(a => a.getName());
    if (opts.royalRig) {
      clips = attachRoyalSkeletalClips(master, mappedRoot);
    }
    return { node: mappedRoot, clips };
  }

  const wrapper = master.createNode(modelId);
  masterScene.addChild(wrapper);

  let targetParent = wrapper;
  let extraClips = [];
  if (opts.addProceduralRig) {
    const animChild = master.createNode(`${modelId}_anim`);
    wrapper.addChild(animChild);
    targetParent = animChild;
    extraClips = attachProceduralNodeClips(master, animChild, opts.addProceduralRig);
  }

  for (const srcChild of srcRootChildren) {
    const dstChild = cmap.get(srcChild);
    if (dstChild && !dstChild.isDisposed()) {
      targetParent.addChild(dstChild);
    }
  }

  const importedClips = [...cmap.values()]
    .filter(v => v.propertyType === 'Animation' && !v.isDisposed())
    .map(a => a.getName());

  return { node: wrapper, clips: [...new Set([...importedClips, ...extraClips])] };
}

function cleanExtraScenes(master, masterScene) {
  for (const s of master.getRoot().listScenes()) {
    if (s !== masterScene) s.dispose();
  }
}

function sanitizeSkinWeights(doc) {
  for (const mesh of doc.getRoot().listMeshes()) {
    for (const prim of mesh.listPrimitives()) {
      const wAcc = prim.getAttribute('WEIGHTS_0');
      if (!wAcc) continue;
      const arr = wAcc.getArray();
      if (!arr) continue;
      let dirty = false;
      const next = new Float32Array(arr.length);
      for (let i = 0; i < arr.length; i += 4) {
        let w0 = Math.max(0, Math.min(1, arr[i] || 0));
        let w1 = Math.max(0, Math.min(1, arr[i + 1] || 0));
        let w2 = Math.max(0, Math.min(1, arr[i + 2] || 0));
        let w3 = Math.max(0, Math.min(1, arr[i + 3] || 0));
        const sum = w0 + w1 + w2 + w3;
        if (sum > 1e-6) {
          w0 /= sum; w1 /= sum; w2 /= sum; w3 /= sum;
        } else {
          w0 = 1; w1 = 0; w2 = 0; w3 = 0;
        }
        if (arr[i] < 0 || arr[i] > 1 || Math.abs(sum - 1) > 1e-3) dirty = true;
        next[i] = w0; next[i + 1] = w1; next[i + 2] = w2; next[i + 3] = w3;
      }
      if (dirty) wAcc.setArray(next);
    }
  }
}

async function finalizeAndWritePack(master, masterScene, outPath, {
  texSize = 256,
  texQuality = 78,
  simplifyRatio = 0.55,
  simplifyError = 0.018,
  resampleTolerance = 0.004,
  quantizePosBits = 14,
} = {}) {
  cleanExtraScenes(master, masterScene);
  stripAuxPbrMaps(master);
  sanitizeSkinWeights(master);
  const transforms = [
    unpartition(),
    prune(),
    dedup(),
    weld(),
  ];
  if (simplifyRatio < 0.999) {
    transforms.push(
      simplify({
        simplifier: MeshoptSimplifier,
        ratio: simplifyRatio,
        error: simplifyError,
      })
    );
  }
  transforms.push(
    resample({ tolerance: resampleTolerance }),
    textureCompress({
      encoder: sharp,
      targetFormat: 'webp',
      resize: [texSize, texSize],
      quality: texQuality,
    }),
    quantize({
      quantizePosition: quantizePosBits,
      quantizeNormal: 8,
      quantizeTexcoord: 12,
      quantizeColor: 8,
      quantizeWeight: 8,
    }),
    prune(),
    dedup(),
    meshopt({ encoder: MeshoptEncoder, level: 'high' })
  );
  await master.transform(...transforms);

  const bin = await io.writeBinary(master);
  if (bin.byteLength >= 1_500_000) {
    throw new Error(`Pack ${path.basename(outPath)} exceeded 1.5 MB limit (${(bin.byteLength / 1024).toFixed(1)} KB)`);
  }
  writeFileSync(outPath, bin);
  const gzBytes = gzipSync(Buffer.from(bin), { level: 9 }).length;

  let tris = 0;
  for (const m of master.getRoot().listMeshes()) {
    for (const p of m.listPrimitives()) {
      const idx = p.getIndices();
      const pos = p.getAttribute('POSITION');
      if (idx) tris += Math.floor(idx.getCount() / 3);
      else if (pos) tris += Math.floor(pos.getCount() / 3);
    }
  }
  return {
    bytes: bin.byteLength,
    gzipBytes: gzBytes,
    tris,
    meshes: master.getRoot().listMeshes().length,
    textures: master.getRoot().listTextures().length,
    animations: master.getRoot().listAnimations().map(a => a.getName()),
  };
}

// ============================================================================
// 6. Build All 5 Self-Contained Packs + game/assets/manifest.json
// ============================================================================

console.log('[1/4] Resolving & caching 142 permissive open-source 3D models...');
const resolvedMap = await fetchAllSources();

console.log('[2/4] Running Blender 4.5.9 Hero Pass (Boy Xing Suo + Organic Gudu + Royals + Sculpted Props)...');
const decimatedPropsMap = runBlenderHeroPass(resolvedMap) || new Map();

const manifestModels = {};
const manifestPacks = {};

function recordModel(id, entry) {
  if (!ALLOWED_LICENSES.has(entry.license)) {
    throw new Error(`Disallowed license on ${id}: ${entry.license}`);
  }
  if (manifestModels[id]) {
    throw new Error(`Duplicate model ID: ${id}`);
  }
  manifestModels[id] = entry;
}

// ---- Pack 1: tier1-heroes.glb ----
console.log('[3/4] Compiling Pack 1/5: tier1-heroes.glb...');
{
  const packId = 'tier1-heroes';
  const master = new Document();
  const scene = master.createScene('Scene');
  const rigContainer = master.createNode('HeroKayKitRoot');
  scene.addChild(rigContainer);

  const heroClips = [
    'Idle_A', 'Walking_A', 'Running_A', 'Waving', 'Cheering',
    'Interact', 'Hammering', 'Spellcast_Raise', 'Hit_A',
  ];
  const sharedRig = await mountSharedKayKitRig(master, rigContainer, resolvedMap, heroClips);

  const xingDoc = await io.read(path.join(BLENDER_OUT_DIR, 'xing_suo_hero.glb'));
  await addKayKitCharacterToSharedRig(master, rigContainer, sharedRig, xingDoc, 'xing_suo');
  recordModel('xing_suo', {
    pack: packId,
    node: 'xing_suo',
    category: 'hero',
    scale: [1, 1, 1],
    animations: sharedRig.clips,
    license: 'CC0-1.0',
    author: 'Kay Lousberg (KayKit CC0) + TokenCraft Blender 4.5.9 Hero Pass',
  });

  const guduPropsDoc = await io.read(path.join(BLENDER_OUT_DIR, 'gudu_and_props.glb'));
  const guduScene = guduPropsDoc.getRoot().listScenes()[0];
  const gMap = mergeDocuments(master, guduPropsDoc);
  for (const srcChild of guduScene.listChildren()) {
    const nm = srcChild.getName();
    const dstChild = gMap.get(srcChild);
    if (!dstChild) continue;
    scene.addChild(dstChild);
    if (nm === 'gudu_teardrop') {
      const animNode = dstChild.listChildren().find(c => c.getName() === 'gudu_teardrop_anim') || dstChild;
      const gClips = attachProceduralNodeClips(master, animNode, 'hover');
      recordModel('gudu_teardrop', {
        pack: packId,
        node: 'gudu_teardrop',
        category: 'hero-spirit',
        scale: [1, 1, 1],
        animations: gClips,
        morphTargets: ['mouthOpen', 'happy', 'surprised', 'proud'],
        license: 'CC0-1.0',
        author: 'TokenCraft Blender 4.5.9 Organic Subdivision Mesh (CC0-1.0)',
      });
    } else if (nm === 'xing_suo_spyglass' || nm === 'gudu_ember_crown') {
      recordModel(nm, {
        pack: packId,
        node: nm,
        category: 'hero-prop',
        scale: [1, 1, 1],
        animations: [],
        license: 'CC0-1.0',
        author: 'TokenCraft Blender 4.5.9 Open Prop (CC0-1.0)',
      });
    }
  }

  const stats = await finalizeAndWritePack(master, scene, path.join(OUT_MODELS_DIR, 'tier1-heroes.glb'), {
    texSize: 256,
    texQuality: 82,
    simplifyRatio: 0.72,
    simplifyError: 0.015,
  });
  manifestPacks[packId] = {
    url: './models/tier1-heroes.glb',
    bytes: stats.bytes,
    gzipBytes: stats.gzipBytes,
    tris: stats.tris,
    modelCount: 4,
  };
}

// ---- Pack 2: pack-mentors-royals.glb ----
console.log('[3/4] Compiling Pack 2/5: pack-mentors-royals.glb...');
{
  const packId = 'pack-mentors-royals';
  const master = new Document();
  const scene = master.createScene('Scene');
  const rigContainer = master.createNode('MentorsKayKitRoot');
  scene.addChild(rigContainer);

  const mentorClips = [
    'Idle_A', 'Idle_B', 'Walking_A', 'Running_A', 'Waving', 'Cheering',
    'Interact', 'Hammering', 'Working_A', 'Sit_Chair_Idle', 'Spellcast_Raise', 'Hit_A',
  ];
  const sharedRig = await mountSharedKayKitRig(master, rigContainer, resolvedMap, mentorClips);

  for (const spec of MENTORS_ROYALS_SPECS) {
    if (spec.kaykit) {
      const srcFile = spec.blenderFile
        ? path.join(BLENDER_OUT_DIR, spec.blenderFile)
        : resolvedMap.get(spec.cacheKey);
      const cDoc = await io.read(srcFile);
      await addKayKitCharacterToSharedRig(master, rigContainer, sharedRig, cDoc, spec.id);
      recordModel(spec.id, {
        pack: packId,
        node: spec.id,
        category: spec.category,
        race: spec.race,
        scale: spec.scale,
        animations: sharedRig.clips,
        license: spec.license,
        author: spec.author,
      });
    } else if (spec.blenderFile) {
      const rDoc = await io.read(path.join(BLENDER_OUT_DIR, spec.blenderFile));
      const { clips } = await addStandaloneModelToScene(master, scene, rDoc, spec.id, { royalRig: true });
      recordModel(spec.id, {
        pack: packId,
        node: spec.id,
        category: spec.category,
        race: spec.race,
        scale: spec.scale,
        animations: clips,
        license: spec.license,
        author: spec.author,
      });
    }
  }

  const stats = await finalizeAndWritePack(master, scene, path.join(OUT_MODELS_DIR, 'pack-mentors-royals.glb'), {
    texSize: 192,
    texQuality: 75,
    simplifyRatio: 0.34,
    simplifyError: 0.065,
  });
  manifestPacks[packId] = {
    url: './models/pack-mentors-royals.glb',
    bytes: stats.bytes,
    gzipBytes: stats.gzipBytes,
    tris: stats.tris,
    modelCount: MENTORS_ROYALS_SPECS.length,
  };
}

// ---- Pack 3: pack-companions-wildlife.glb ----
console.log('[3/4] Compiling Pack 3/5: pack-companions-wildlife.glb...');
{
  const packId = 'pack-companions-wildlife';
  const master = new Document();
  const scene = master.createScene('Scene');

  for (const spec of COMPANIONS_WILDLIFE_SPECS) {
    const srcFile = spec.blenderFile
      ? path.join(BLENDER_OUT_DIR, spec.blenderFile)
      : resolvedMap.get(spec.cacheKey);
    const aDoc = await io.read(srcFile);
    const { clips } = await addStandaloneModelToScene(master, scene, aDoc, spec.id, {
      stripLod1: spec.stripLod1,
      keepAnims: spec.keepAnims,
      keepAnimRx: spec.keepAnimRx,
      addProceduralRig: spec.addProceduralRig,
    });
    recordModel(spec.id, {
      pack: packId,
      node: spec.id,
      category: spec.category,
      species: spec.species,
      scale: spec.scale,
      animations: clips,
      license: spec.license,
      author: spec.author,
    });
  }

  const stats = await finalizeAndWritePack(master, scene, path.join(OUT_MODELS_DIR, 'pack-companions-wildlife.glb'), {
    texSize: 256,
    texQuality: 74,
    simplifyRatio: 0.38,
    simplifyError: 0.055,
    resampleTolerance: 0.008,
  });
  manifestPacks[packId] = {
    url: './models/pack-companions-wildlife.glb',
    bytes: stats.bytes,
    gzipBytes: stats.gzipBytes,
    tris: stats.tris,
    modelCount: COMPANIONS_WILDLIFE_SPECS.length,
  };
}

// ---- Pack 4: pack-bosses-12.glb ----
console.log('[3/4] Compiling Pack 4/5: pack-bosses-12.glb...');
{
  const packId = 'pack-bosses-12';
  const master = new Document();
  const scene = master.createScene('Scene');
  const rigContainer = master.createNode('BossKayKitRoot');
  scene.addChild(rigContainer);

  const bossKayKitClips = [
    'Idle_A', 'Walking_A', 'Interact', 'Hit_A', 'Cheering',
    'Spellcast_Raise', 'Skeletons_Taunt', 'Death_A',
  ];
  const sharedRig = await mountSharedKayKitRig(master, rigContainer, resolvedMap, bossKayKitClips);

  for (const spec of BOSSES_12_SPECS) {
    if (spec.kaykit) {
      const bDoc = await io.read(resolvedMap.get(spec.cacheKey));
      await addKayKitCharacterToSharedRig(master, rigContainer, sharedRig, bDoc, spec.id);
      recordModel(spec.id, {
        pack: packId,
        node: spec.id,
        chapter: spec.chapter,
        category: spec.category,
        scale: spec.scale,
        animations: sharedRig.clips,
        license: spec.license,
        author: spec.author,
      });
    } else {
      const srcFile = spec.blenderFile
        ? path.join(BLENDER_OUT_DIR, spec.blenderFile)
        : resolvedMap.get(spec.cacheKey);
      const bDoc = await io.read(srcFile);
      const { clips } = await addStandaloneModelToScene(master, scene, bDoc, spec.id, {
        keepAnims: spec.keepAnims,
        addProceduralRig: spec.addProceduralRig,
      });
      recordModel(spec.id, {
        pack: packId,
        node: spec.id,
        chapter: spec.chapter,
        category: spec.category,
        scale: spec.scale,
        animations: clips,
        license: spec.license,
        author: spec.author,
      });
    }
  }

  const stats = await finalizeAndWritePack(master, scene, path.join(OUT_MODELS_DIR, 'pack-bosses-12.glb'), {
    texSize: 256,
    texQuality: 74,
    simplifyRatio: 0.36,
    simplifyError: 0.065,
  });
  manifestPacks[packId] = {
    url: './models/pack-bosses-12.glb',
    bytes: stats.bytes,
    gzipBytes: stats.gzipBytes,
    tris: stats.tris,
    modelCount: BOSSES_12_SPECS.length,
  };
}

// ---- Pack 5: pack-world-props.glb ----
console.log('[3/4] Compiling Pack 5/5: pack-world-props.glb...');
{
  const packId = 'pack-world-props';
  const master = new Document();
  const scene = master.createScene('Scene');

  for (const spec of WORLD_PROPS_SPECS) {
    const srcFile = spec.blenderFile
      ? path.join(BLENDER_OUT_DIR, spec.blenderFile)
      : (decimatedPropsMap.get(spec.id) || resolvedMap.get(spec.cacheKey));
    const pDoc = await io.read(srcFile);
    // Strip any embedded animations on static props so BatchedMesh batches 100% cleanly
    for (const a of pDoc.getRoot().listAnimations()) disposeAnimationCompletely(a);
    await addStandaloneModelToScene(master, scene, pDoc, spec.id);
    recordModel(spec.id, {
      pack: packId,
      node: spec.id,
      category: spec.category,
      subcategory: spec.subcategory,
      scale: spec.scale,
      animations: [],
      license: spec.license,
      author: spec.author,
    });
  }

  const stats = await finalizeAndWritePack(master, scene, path.join(OUT_MODELS_DIR, 'pack-world-props.glb'), {
    texSize: 256,
    texQuality: 74,
    simplifyRatio: 0.38,
    simplifyError: 0.065,
    quantizePosBits: 13,
  });
  manifestPacks[packId] = {
    url: './models/pack-world-props.glb',
    bytes: stats.bytes,
    gzipBytes: stats.gzipBytes,
    tris: stats.tris,
    modelCount: WORLD_PROPS_SPECS.length,
  };
}

// ============================================================================
// 7. Write Manifest & Print Summary
// ============================================================================

const uniqueCount = Object.keys(manifestModels).length;
if (uniqueCount < 125) {
  throw new Error(`Expected >= 125 unique 3D models, got ${uniqueCount}`);
}

const manifest = {
  schema: 'tokencraft-assets-v2',
  version: '1.01',
  totalUniqueModels: uniqueCount,
  allowedLicenses: [...ALLOWED_LICENSES],
  packs: manifestPacks,
  models: manifestModels,
};

writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + '\n');

console.log(`[4/4] Packed ${uniqueCount} unique open-source 3D models into 5 Meshopt GLB packs:`);
for (const [pid, pinfo] of Object.entries(manifestPacks)) {
  console.log(
    `  - ${pid}: ${(pinfo.bytes / 1024).toFixed(1)} KB (${(pinfo.gzipBytes / 1024).toFixed(1)} KB gzip) | ${pinfo.modelCount} unique models | ${pinfo.tris} tris`
  );
}
