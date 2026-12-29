// 10x Multi-Race Bustling World Population Manager for TokenCraft 1.01
// Populates all 8 destinations and 12 chapters with rigged skeletal heroes, multi-race mentors,
// royals, talking animal companions, high-soaring birds, normalized wildlife, 12 real 3D GLB Bosses,
// camera-relative theater co-star podiums, and de-collided BatchedMesh medieval fantasy villages.

import * as THREE from '../vendor/three/three.module.js';
import { adaptGlbToStorybookToon } from './assets/glb-runtime.js';

const { clamp, lerp } = THREE.MathUtils;

const CHAPTER_CAST = {
  ch01: {
    dest: 'island-1',
    mentors: ['dwarf_smith_anvil'],
    mentor: 'dwarf_smith_anvil',
    companion: 'fox_companion_ali',
    boss: 'boss_ch01_red_imp',
  },
  ch02: {
    dest: 'island-2',
    mentors: ['elf_star_lucia', 'elf_forest_syl'],
    mentor: 'elf_star_lucia',
    companion: 'xing_suo',
    boss: 'boss_ch02_jester_clown',
  },
  ch03: {
    dest: 'island-1',
    mentors: ['king_otto', 'queen_celine'],
    mentor: 'king_otto',
    companion: 'owl_master_gewu',
    boss: 'boss_ch03_clockwork_clanker',
  },
  ch04: {
    dest: 'island-2',
    mentors: ['elf_forest_syl'],
    mentor: 'elf_forest_syl',
    companion: 'xing_suo',
    boss: 'boss_ch04_cyclops_monstrosity',
  },
  ch05: {
    dest: 'island-4',
    mentors: ['golem_obsidian_seven'],
    mentor: 'golem_obsidian_seven',
    companion: 'fox_companion_ali',
    boss: 'boss_ch05_frost_golem',
  },
  ch06: {
    dest: 'forge',
    mentors: ['dwarf_miner_gravel'],
    mentor: 'dwarf_miner_gravel',
    companion: 'hound_sniffer',
    boss: 'boss_ch06_dirty_hoarder',
  },
  ch07: {
    dest: 'island-3',
    mentors: ['witch_apothecary_bobo'],
    mentor: 'witch_apothecary_bobo',
    companion: 'owl_master_gewu',
    boss: 'boss_ch07_babble_slime',
  },
  ch08: {
    dest: 'island-3',
    mentors: ['otter_curator_inkpaw'],
    mentor: 'otter_curator_inkpaw',
    companion: 'otter_curator_inkpaw',
    companionHeight: 1.26,
    boss: 'boss_ch08_kraken_tentacle',
  },
  ch09: {
    dest: 'island-2',
    mentors: ['queen_celine', 'king_otto'],
    mentor: 'queen_celine',
    companion: 'fox_companion_ali',
    boss: 'boss_ch09_sycophant_knight',
  },
  ch10: {
    dest: 'island-4',
    mentors: ['owl_master_gewu'],
    mentor: 'owl_master_gewu',
    companion: 'xing_suo',
    boss: 'boss_ch10_guessing_lich',
  },
  ch11: {
    dest: 'island-5',
    mentors: ['grandmaster_cloudsail'],
    mentor: 'grandmaster_cloudsail',
    companion: 'otter_curator_inkpaw',
    companionHeight: 1.32,
    boss: 'boss_ch11_trojan_horse',
  },
  ch12: {
    dest: 'forge',
    mentors: ['crystal_twin_alpha', 'crystal_twin_beta'],
    mentor: 'crystal_twin_alpha',
    companion: 'xing_suo',
    boss: 'boss_ch12_overfit_dragon',
  },
};

const BOSS_ALIAS_MAP = {
  ch01: 'boss_ch01_red_imp',
  ch1: 'boss_ch01_red_imp',
  imp: 'boss_ch01_red_imp',
  boss_token_imp: 'boss_ch01_red_imp',
  boss_ch01_red_imp: 'boss_ch01_red_imp',
  ch02: 'boss_ch02_jester_clown',
  ch2: 'boss_ch02_jester_clown',
  clown: 'boss_ch02_jester_clown',
  jester: 'boss_ch02_jester_clown',
  boss_polysemy_jester: 'boss_ch02_jester_clown',
  boss_ch02_jester_clown: 'boss_ch02_jester_clown',
  ch03: 'boss_ch03_clockwork_clanker',
  ch3: 'boss_ch03_clockwork_clanker',
  clanker: 'boss_ch03_clockwork_clanker',
  boss_reverse_automaton: 'boss_ch03_clockwork_clanker',
  boss_ch03_clockwork_clanker: 'boss_ch03_clockwork_clanker',
  ch04: 'boss_ch04_cyclops_monstrosity',
  ch4: 'boss_ch04_cyclops_monstrosity',
  cyclops: 'boss_ch04_cyclops_monstrosity',
  monstrosity: 'boss_ch04_cyclops_monstrosity',
  boss_astigmatic_cyclops: 'boss_ch04_cyclops_monstrosity',
  boss_ch04_cyclops_monstrosity: 'boss_ch04_cyclops_monstrosity',
  ch05: 'boss_ch05_frost_golem',
  ch5: 'boss_ch05_frost_golem',
  frost_golem: 'boss_ch05_frost_golem',
  boss_blackout_colossus: 'boss_ch05_frost_golem',
  boss_ch05_frost_golem: 'boss_ch05_frost_golem',
  ch06: 'boss_ch06_dirty_hoarder',
  ch6: 'boss_ch06_dirty_hoarder',
  hoarder: 'boss_ch06_dirty_hoarder',
  boss_slag_hoarder: 'boss_ch06_dirty_hoarder',
  boss_ch06_dirty_hoarder: 'boss_ch06_dirty_hoarder',
  ch07: 'boss_ch07_babble_slime',
  ch7: 'boss_ch07_babble_slime',
  slime: 'boss_ch07_babble_slime',
  repeater: 'boss_ch07_repeater_mech',
  boss_fever_parrot: 'boss_ch07_babble_slime',
  boss_ch07_babble_slime: 'boss_ch07_babble_slime',
  boss_ch07_repeater_mech: 'boss_ch07_repeater_mech',
  ch08: 'boss_ch08_kraken_tentacle',
  ch8: 'boss_ch08_kraken_tentacle',
  kraken: 'boss_ch08_kraken_tentacle',
  boss_abyss_kraken: 'boss_ch08_kraken_tentacle',
  boss_ch08_kraken_tentacle: 'boss_ch08_kraken_tentacle',
  ch09: 'boss_ch09_sycophant_knight',
  ch9: 'boss_ch09_sycophant_knight',
  sycophant: 'boss_ch09_sycophant_knight',
  vampire: 'boss_ch09_sycophant_knight',
  boss_sycophant_knight: 'boss_ch09_sycophant_knight',
  boss_ch09_sycophant_knight: 'boss_ch09_sycophant_knight',
  ch10: 'boss_ch10_guessing_lich',
  lich: 'boss_ch10_guessing_lich',
  necromancer: 'boss_ch10_guessing_lich',
  boss_guessing_lich: 'boss_ch10_guessing_lich',
  boss_ch10_guessing_lich: 'boss_ch10_guessing_lich',
  ch11: 'boss_ch11_trojan_horse',
  trojan: 'boss_ch11_trojan_horse',
  boss_trojan_galleon: 'boss_ch11_trojan_horse',
  boss_ch11_trojan_horse: 'boss_ch11_trojan_horse',
  ch12: 'boss_ch12_overfit_dragon',
  dragon: 'boss_ch12_overfit_dragon',
  boss_overfit_drake: 'boss_ch12_overfit_dragon',
  boss_ch12_overfit_dragon: 'boss_ch12_overfit_dragon',
};

const SPEAKER_ALIASES = {
  gudu: 'gudu',
  spirit: 'gudu',
  hearth: 'gudu',
  xing_suo: 'xing_suo',
  xingsuo: 'xing_suo',
  navigator: 'xing_suo',
  boy: 'xing_suo',
  star_shuttle: 'xing_suo',
  copper_anvil: 'dwarf_smith_anvil',
  dwarf_smith: 'dwarf_smith_anvil',
  dwarf_smith_anvil: 'dwarf_smith_anvil',
  anvil: 'dwarf_smith_anvil',
  anvil_dwarf: 'dwarf_smith_anvil',
  tongzhen: 'dwarf_smith_anvil',
  tongzhan: 'dwarf_smith_anvil',
  miner_rockbeard: 'dwarf_miner_gravel',
  dwarf_miner: 'dwarf_miner_gravel',
  dwarf_miner_gravel: 'dwarf_miner_gravel',
  gravel: 'dwarf_miner_gravel',
  yanhuzi: 'dwarf_miner_gravel',
  star_elf_lucia: 'elf_star_lucia',
  elf_lucia: 'elf_star_lucia',
  elf_star_lucia: 'elf_star_lucia',
  lucia: 'elf_star_lucia',
  forest_elf_sylv: 'elf_forest_syl',
  elf_syl: 'elf_forest_syl',
  elf_forest_syl: 'elf_forest_syl',
  syl: 'elf_forest_syl',
  sylv: 'elf_forest_syl',
  king: 'king_otto',
  king_otto: 'king_otto',
  otto: 'king_otto',
  queen: 'queen_celine',
  queen_celine: 'queen_celine',
  celine: 'queen_celine',
  paladin: 'paladin_ironface',
  paladin_ironface: 'paladin_ironface',
  ironface: 'paladin_ironface',
  captain_anchor: 'royal_guard_knight',
  royal_guard_knight: 'royal_guard_knight',
  knight: 'royal_guard_knight',
  apothecary_bobo: 'witch_apothecary_bobo',
  bobo: 'witch_apothecary_bobo',
  witch: 'witch_apothecary_bobo',
  witch_apothecary_bobo: 'witch_apothecary_bobo',
  merlin: 'wizard_merlin',
  wizard: 'wizard_merlin',
  wizard_merlin: 'wizard_merlin',
  oliver: 'scholar_oliver',
  scholar: 'scholar_oliver',
  scholar_oliver: 'scholar_oliver',
  viola: 'cleric_viola',
  cleric_viola: 'cleric_viola',
  captain_yunfan: 'grandmaster_cloudsail',
  yunfan: 'grandmaster_cloudsail',
  cloudsail: 'grandmaster_cloudsail',
  grandmaster_cloudsail: 'grandmaster_cloudsail',
  obsidian_golem: 'golem_obsidian_seven',
  golem: 'golem_obsidian_seven',
  golem_obsidian_seven: 'golem_obsidian_seven',
  crystal_twins: 'crystal_twin_alpha',
  twin_a: 'crystal_twin_alpha',
  crystal_twin_alpha: 'crystal_twin_alpha',
  twin_b: 'crystal_twin_beta',
  crystal_twin_beta: 'crystal_twin_beta',
  owl_master: 'owl_master_gewu',
  owl_kada: 'owl_master_gewu',
  owl: 'owl_master_gewu',
  gewu: 'owl_master_gewu',
  kada: 'owl_master_gewu',
  owl_master_gewu: 'owl_master_gewu',
  fox_ali: 'fox_companion_ali',
  fox: 'fox_companion_ali',
  ali: 'fox_companion_ali',
  fox_companion_ali: 'fox_companion_ali',
  otter_curator: 'otter_curator_inkpaw',
  otter_tuantuan: 'otter_curator_inkpaw',
  otter: 'otter_curator_inkpaw',
  inkpaw: 'otter_curator_inkpaw',
  tuantuan: 'otter_curator_inkpaw',
  otter_curator_inkpaw: 'otter_curator_inkpaw',
  cat: 'cat_ginger_tuanzi',
  tuanzi: 'cat_ginger_tuanzi',
  cat_ginger_tuanzi: 'cat_ginger_tuanzi',
  hound_xiuxiu: 'hound_sniffer',
  hound: 'hound_sniffer',
  sniffer: 'hound_sniffer',
  xiuxiu: 'hound_sniffer',
  hound_sniffer: 'hound_sniffer',
  parrot: 'parrot_repeater',
  babu: 'parrot_repeater',
  parrot_repeater: 'parrot_repeater',
};

// Base proportion ratios (X/Y/Z aspect preserved when normalized to target world height)
const MODEL_DEFAULT_SCALE = {
  xing_suo: [0.96, 0.96, 0.96],
  dwarf_smith_anvil: [1.16, 0.80, 1.16],
  dwarf_miner_gravel: [1.14, 0.82, 1.14],
  elf_star_lucia: [0.93, 1.07, 0.93],
  elf_forest_syl: [0.94, 1.06, 0.94],
  king_otto: [1.02, 1.02, 1.02],
  queen_celine: [0.98, 0.99, 0.98],
  paladin_ironface: [1.02, 1.02, 1.02],
  royal_guard_knight: [1.0, 1.0, 1.0],
  witch_apothecary_bobo: [0.96, 0.94, 0.96],
  wizard_merlin: [1.0, 1.02, 1.0],
  scholar_oliver: [0.98, 1.02, 0.98],
  cleric_viola: [0.95, 1.03, 0.95],
  grandmaster_cloudsail: [1.08, 1.06, 1.08],
  golem_obsidian_seven: [1.10, 1.10, 1.10],
  crystal_twin_alpha: [0.84, 0.84, 0.84],
  crystal_twin_beta: [0.84, 0.84, 0.84],
  villager_farmer_a: [0.98, 0.98, 0.98],
  villager_farmer_b: [0.96, 0.96, 0.96],
  owl_master_gewu: [1.0, 1.0, 1.0],
  fox_companion_ali: [1.0, 1.0, 1.0],
  cat_ginger_tuanzi: [1.0, 1.0, 1.0],
  otter_curator_inkpaw: [1.0, 1.0, 1.0],
  hound_sniffer: [1.0, 1.0, 1.0],
  parrot_repeater: [0.014, 0.014, 0.014],
  flamingo_glider: [0.014, 0.014, 0.014],
  stork_messenger: [0.014, 0.014, 0.014],
  stag_forest_king: [1.0, 1.0, 1.0],
  deer_meadow: [1.0, 1.0, 1.0],
  horse_white_steed: [1.0, 1.0, 1.0],
  alpaca_cloud: [1.0, 1.0, 1.0],
  fox_meadow_swift: [1.0, 1.0, 1.0],
  sheep_pastoral: [1.0, 1.0, 1.0],
  llama_highland: [1.0, 1.0, 1.0],
  pug_dock_pup: [1.0, 1.0, 1.0],
  koi_golden: [0.22, 0.22, 0.22],
  phoenix_spirit_bird: [1.15, 1.15, 1.15],
  boss_ch01_red_imp: [1.45, 1.45, 1.45],
  boss_ch02_jester_clown: [1.42, 1.42, 1.42],
  boss_ch03_clockwork_clanker: [1.42, 1.42, 1.42],
  boss_ch04_cyclops_monstrosity: [1.48, 1.48, 1.48],
  boss_ch05_frost_golem: [1.55, 1.55, 1.55],
  boss_ch06_dirty_hoarder: [1.44, 1.44, 1.44],
  boss_ch07_babble_slime: [1.72, 1.72, 1.72],
  boss_ch07_repeater_mech: [0.58, 0.58, 0.58],
  boss_ch08_kraken_tentacle: [1.95, 1.95, 1.95],
  boss_ch09_sycophant_knight: [1.42, 1.42, 1.42],
  boss_ch10_guessing_lich: [1.44, 1.44, 1.44],
  boss_ch11_trojan_horse: [1.80, 1.80, 1.80],
  boss_ch12_overfit_dragon: [2.05, 2.05, 2.05],
  boss_minion_skeleton: [1.0, 1.0, 1.0],
  boss_minion_mushroom: [1.12, 1.12, 1.12],
};

// Realistic, clearly visible storybook ground heights (animals normalized to 1.1m - 2.2m tall!)
const WORLD_TARGET_HEIGHT = {
  dwarf_smith_anvil: 1.54,
  dwarf_miner_gravel: 1.56,
  elf_star_lucia: 2.12,
  elf_forest_syl: 2.04,
  king_otto: 2.02,
  queen_celine: 1.96,
  paladin_ironface: 2.08,
  royal_guard_knight: 2.02,
  witch_apothecary_bobo: 1.92,
  wizard_merlin: 2.06,
  scholar_oliver: 1.96,
  cleric_viola: 1.96,
  grandmaster_cloudsail: 2.18,
  golem_obsidian_seven: 2.28,
  crystal_twin_alpha: 1.66,
  crystal_twin_beta: 1.66,
  villager_farmer_a: 1.96,
  villager_farmer_b: 1.92,
  stag_forest_king: 2.16,
  horse_white_steed: 2.10,
  llama_highland: 1.92,
  alpaca_cloud: 1.82,
  deer_meadow: 1.76,
  sheep_pastoral: 1.36,
  fox_meadow_swift: 1.30,
  fox_companion_ali: 1.32,
  hound_sniffer: 1.30,
  otter_curator_inkpaw: 1.36,
  owl_master_gewu: 1.24,
  pug_dock_pup: 1.16,
  cat_ginger_tuanzi: 1.12,
};

// Stage Co-Star Podium target heights (~18-24% of viewport height at dist ~ 8.8m)
const STAGE_MENTOR_HEIGHT = {
  dwarf_smith_anvil: 1.58,
  dwarf_miner_gravel: 1.60,
  elf_star_lucia: 1.84,
  elf_forest_syl: 1.82,
  king_otto: 1.72,
  queen_celine: 1.68,
  witch_apothecary_bobo: 1.78,
  otter_curator_inkpaw: 1.64,
  owl_master_gewu: 1.66,
  golem_obsidian_seven: 1.90,
  crystal_twin_alpha: 1.68,
  crystal_twin_beta: 1.68,
  grandmaster_cloudsail: 1.88,
  scholar_oliver: 1.80,
  wizard_merlin: 1.84,
  cleric_viola: 1.80,
  paladin_ironface: 1.84,
  royal_guard_knight: 1.82,
};

const STAGE_COMPANION_HEIGHT = {
  xing_suo: 1.56,
  fox_companion_ali: 1.44,
  owl_master_gewu: 1.38,
  otter_curator_inkpaw: 1.34,
  hound_sniffer: 1.42,
  parrot_repeater: 1.30,
  cat_ginger_tuanzi: 1.26,
};

// Heroic Boss Arena Centerpiece target heights (calibrated for 3D perspective pitch to ~28-36% of screen height at dist ~ 8.2m)
const BOSS_TARGET_HEIGHT = {
  boss_ch01_red_imp: 1.98,
  boss_ch02_jester_clown: 2.06,
  boss_ch03_clockwork_clanker: 2.12,
  boss_ch04_cyclops_monstrosity: 2.10,
  boss_ch05_frost_golem: 2.20,
  boss_ch06_dirty_hoarder: 2.06,
  boss_ch07_babble_slime: 1.96,
  boss_ch07_repeater_mech: 2.06,
  boss_ch08_kraken_tentacle: 2.18,
  boss_ch09_sycophant_knight: 2.06,
  boss_ch10_guessing_lich: 2.10,
  boss_ch11_trojan_horse: 2.04,
  boss_ch12_overfit_dragon: 2.16,
};

const MODEL_TO_PACK = {
  xing_suo: 'tier1-heroes',
  gudu_teardrop: 'tier1-heroes',
  xing_suo_spyglass: 'tier1-heroes',
  gudu_ember_crown: 'tier1-heroes',
  dwarf_smith_anvil: 'pack-mentors-royals',
  dwarf_miner_gravel: 'pack-mentors-royals',
  elf_star_lucia: 'pack-mentors-royals',
  elf_forest_syl: 'pack-mentors-royals',
  king_otto: 'pack-mentors-royals',
  queen_celine: 'pack-mentors-royals',
  paladin_ironface: 'pack-mentors-royals',
  royal_guard_knight: 'pack-mentors-royals',
  witch_apothecary_bobo: 'pack-mentors-royals',
  wizard_merlin: 'pack-mentors-royals',
  scholar_oliver: 'pack-mentors-royals',
  cleric_viola: 'pack-mentors-royals',
  grandmaster_cloudsail: 'pack-mentors-royals',
  golem_obsidian_seven: 'pack-mentors-royals',
  crystal_twin_alpha: 'pack-mentors-royals',
  crystal_twin_beta: 'pack-mentors-royals',
  villager_farmer_a: 'pack-mentors-royals',
  villager_farmer_b: 'pack-mentors-royals',
  owl_master_gewu: 'pack-companions-wildlife',
  fox_companion_ali: 'pack-companions-wildlife',
  cat_ginger_tuanzi: 'pack-companions-wildlife',
  otter_curator_inkpaw: 'pack-companions-wildlife',
  hound_sniffer: 'pack-companions-wildlife',
  parrot_repeater: 'pack-companions-wildlife',
  flamingo_glider: 'pack-companions-wildlife',
  stork_messenger: 'pack-companions-wildlife',
  stag_forest_king: 'pack-companions-wildlife',
  deer_meadow: 'pack-companions-wildlife',
  horse_white_steed: 'pack-companions-wildlife',
  alpaca_cloud: 'pack-companions-wildlife',
  fox_meadow_swift: 'pack-companions-wildlife',
  sheep_pastoral: 'pack-companions-wildlife',
  llama_highland: 'pack-companions-wildlife',
  pug_dock_pup: 'pack-companions-wildlife',
  koi_golden: 'pack-companions-wildlife',
  phoenix_spirit_bird: 'pack-companions-wildlife',
  boss_ch01_red_imp: 'pack-bosses-12',
  boss_ch02_jester_clown: 'pack-bosses-12',
  boss_ch03_clockwork_clanker: 'pack-bosses-12',
  boss_ch04_cyclops_monstrosity: 'pack-bosses-12',
  boss_ch05_frost_golem: 'pack-bosses-12',
  boss_ch06_dirty_hoarder: 'pack-bosses-12',
  boss_ch07_babble_slime: 'pack-bosses-12',
  boss_ch07_repeater_mech: 'pack-bosses-12',
  boss_ch08_kraken_tentacle: 'pack-bosses-12',
  boss_ch09_sycophant_knight: 'pack-bosses-12',
  boss_ch10_guessing_lich: 'pack-bosses-12',
  boss_ch11_trojan_horse: 'pack-bosses-12',
  boss_ch12_overfit_dragon: 'pack-bosses-12',
  boss_minion_skeleton: 'pack-bosses-12',
  boss_minion_mushroom: 'pack-bosses-12',
};

// ============================================================================
// Rich Bustling Scene Layouts for All 8 Destinations
// Island 1 perimeter buildings placed at r = 31-45m with >= 9m clearance from
// all 6 original token cottages, lakeside pier (-22, 10.95), bridge (-28, -8),
// watermill (-32.15, 2.8), hill windmills, and ship dock (-11.2, -4.4).
// All flying birds cruise at y >= 14.2m and orbit radius >= 19.0m.
// ============================================================================

const DESTINATION_LAYOUTS = {
  'island-1': {
    actors: [
      // Mid-ground sunlit alpine meadow cast framing CiLingHao front-3/4 with full feet on grass & clean watermark corner
      { id: 'i1_smith', model: 'dwarf_smith_anvil', speakerId: 'dwarf_smith_anvil', pos: [-6.6, -2.4], yaw: -0.36, behavior: 'work', preferClip: 'Hammering' },
      { id: 'i1_lucia_vis', model: 'elf_star_lucia', speakerId: 'elf_star_lucia', pos: [-4.8, -3.4], yaw: -0.45, behavior: 'wave' },
      { id: 'i1_fox_ali', model: 'fox_companion_ali', speakerId: 'fox_companion_ali', pos: [-7.5, -1.6], yaw: -0.28, behavior: 'idle' },
      { id: 'i1_sheep_fg', model: 'sheep_pastoral', pos: [-15.4, -3.0], yaw: 0.36, behavior: 'graze' },
      { id: 'i1_stag_fg', model: 'stag_forest_king', pos: [-3.2, -5.8], yaw: -0.46, behavior: 'graze' },
      { id: 'i1_swift_fox', model: 'fox_meadow_swift', pos: [-9.2, -8.8], yaw: 0.28, behavior: 'patrol', patrolTo: [-5.8, -7.4], speed: 1.85 },

      // Plaza & meadow multi-race mentors, villagers, companions & normalized storybook wildlife
      { id: 'i1_oliver', model: 'scholar_oliver', speakerId: 'scholar_oliver', pos: [7.8, -2.6], yaw: -0.68, behavior: 'idle' },
      { id: 'i1_guard_l', model: 'royal_guard_knight', speakerId: 'royal_guard_knight', pos: [11.6, 15.6], yaw: -0.45, behavior: 'idle' },
      { id: 'i1_farmer_a', model: 'villager_farmer_a', pos: [-14.2, 13.8], yaw: 0.85, behavior: 'patrol', patrolTo: [-7.6, 18.2], speed: 1.25 },
      { id: 'i1_farmer_b', model: 'villager_farmer_b', pos: [16.8, 7.6], yaw: -1.2, behavior: 'patrol', patrolTo: [12.4, 14.6], speed: 1.15 },
      { id: 'i1_twin_a', model: 'crystal_twin_alpha', pos: [5.8, 5.4], yaw: -0.4, behavior: 'wave' },
      { id: 'i1_twin_b', model: 'crystal_twin_beta', pos: [-3.8, 6.2], yaw: 0.35, behavior: 'wave' },
      { id: 'i1_owl', model: 'owl_master_gewu', speakerId: 'owl_master_gewu', pos: [6.4, 1.8], yOffset: 0.85, yaw: -0.35, behavior: 'idle' },
      { id: 'i1_cat', model: 'cat_ginger_tuanzi', speakerId: 'cat_ginger_tuanzi', pos: [4.6, -2.4], yaw: 0.4, behavior: 'sleep' },
      { id: 'i1_hound', model: 'hound_sniffer', speakerId: 'hound_sniffer', pos: [-3.4, 9.4], yaw: 0.55, behavior: 'patrol', patrolTo: [2.8, 12.2], speed: 1.55 },
      { id: 'i1_deer_1', model: 'deer_meadow', pos: [14.6, -5.8], yaw: -0.95, behavior: 'graze' },
      { id: 'i1_horse_1', model: 'horse_white_steed', pos: [12.8, 10.4], yaw: -0.62, behavior: 'patrol', patrolTo: [18.4, 15.8], speed: 1.65 },
      { id: 'i1_alpaca_1', model: 'alpaca_cloud', pos: [18.2, -7.4], yaw: -1.2, behavior: 'graze' },
      { id: 'i1_sheep_2', model: 'sheep_pastoral', pos: [-12.6, 16.4], yaw: 0.5, behavior: 'graze' },
      { id: 'i1_llama_1', model: 'llama_highland', pos: [21.6, 4.8], yaw: -1.1, behavior: 'graze' },
      { id: 'i1_miner', model: 'dwarf_miner_gravel', pos: [27.4, 3.6], yaw: -0.95, behavior: 'work', preferClip: 'Working_A' },
      { id: 'i1_syl_vis', model: 'elf_forest_syl', pos: [19.8, 15.6], yaw: -0.78, behavior: 'idle' },
      { id: 'i1_otter', model: 'otter_curator_inkpaw', pos: [-18.4, 13.4], yaw: 0.92, behavior: 'wave' },
      { id: 'i1_pug', model: 'pug_dock_pup', pos: [-9.2, 8.6], yaw: 0.45, behavior: 'idle' },
      { id: 'i1_horse_2', model: 'horse_white_steed', pos: [25.6, -4.8], yaw: -1.05, behavior: 'graze' },

      // High-soaring upper-sky birds (y >= 14.5m, radius >= 19.5m so they never cross NPC faces or Boss stages)
      { id: 'i1_bird_1', model: 'stork_messenger', behavior: 'orbitSky', center: [-6.0, 16.8, -8.0], radius: 24.0, speed: 0.28, phase: 0.2 },
      { id: 'i1_bird_2', model: 'flamingo_glider', behavior: 'orbitSky', center: [-14.0, 15.6, 4.0], radius: 22.0, speed: 0.32, phase: 2.1 },
      { id: 'i1_bird_3', model: 'parrot_repeater', speakerId: 'parrot_repeater', behavior: 'orbitSky', center: [8.0, 14.8, 6.0], radius: 19.5, speed: 0.38, phase: 4.0 },
      { id: 'i1_bird_4', model: 'stork_messenger', behavior: 'orbitSky', center: [14.0, 17.6, -4.0], radius: 25.0, speed: 0.26, phase: 3.1 },
      { id: 'i1_bird_5', model: 'flamingo_glider', behavior: 'orbitSky', center: [2.0, 16.2, 12.0], radius: 21.5, speed: 0.30, phase: 4.8 },

      // Golden koi swimming inside the West mirror lake
      { id: 'i1_koi_1', model: 'koi_golden', behavior: 'swimLoop', center: [-36.0, -0.52, -3.5], radius: 4.2, speed: 0.48, phase: 0.0 },
      { id: 'i1_koi_2', model: 'koi_golden', behavior: 'swimLoop', center: [-40.5, -0.52, -6.2], radius: 3.6, speed: 0.54, phase: 2.4 },
    ],
    props: [
      // De-collided perimeter medieval buildings (r = 31-45m, >= 9m clear of all 6 token cottages & lakeside pier!)
      { name: 'prop_blacksmith_shop', pos: [31.5, 4.5], yaw: -1.42, scale: 0.88 },
      { name: 'prop_cottage_1', pos: [34.0, 14.2], yaw: -1.75, scale: 0.88 },
      { name: 'prop_water_tower', pos: [38.5, 22.0], yaw: -1.92, scale: 0.84 },
      { name: 'prop_sawmill', pos: [28.2, 25.0], yaw: -2.25, scale: 0.88 },
      { name: 'prop_sawmill_wheel', pos: [27.0, 24.4], yaw: -2.25, scale: 0.88, yOffset: 0.85 },
      { name: 'prop_cottage_2', pos: [19.2, 32.0], yaw: -2.55, scale: 0.88 },
      { name: 'prop_village_inn', pos: [8.2, 36.2], yaw: -2.92, scale: 0.90 },
      { name: 'prop_bell_tower', pos: [-3.8, 37.8], yaw: 2.95, scale: 0.86 },
      { name: 'prop_stable', pos: [-14.8, 36.8], yaw: 2.62, scale: 0.86 },
      { name: 'prop_cottage_3', pos: [37.6, -5.8], yaw: -1.35, scale: 0.88 },
      { name: 'prop_windmill_village', pos: [42.2, -15.6], yaw: -1.08, scale: 0.92 },
      { name: 'prop_tower_windmill', pos: [26.6, -36.2], yaw: -0.58, scale: 0.74 },
      { name: 'prop_cottage_4', pos: [12.6, -38.6], yaw: -0.28, scale: 0.88 },
      { name: 'prop_watchtower_roof', pos: [-12.6, -38.6], yaw: 0.28, scale: 0.86 },

      // Far-west mirror lake harbor props (placed cleanly on actual lake water x <= -39m, zero meadow/ship collision!)
      { name: 'prop_dock_long', pos: [-46.5, -8.5], yaw: 0.42, scale: 0.42, fixedY: -0.30 },
      { name: 'prop_dock_stairs', pos: [-44.2, -11.4], yaw: 0.42, scale: 0.44, fixedY: -0.26 },
      { name: 'prop_boat_sail', pos: [-43.5, -1.8], yaw: 0.68, scale: 0.80, fixedY: -0.35 },
      { name: 'prop_row_skiff', pos: [-39.4, 8.8], yaw: 1.12, scale: 0.84, fixedY: -0.36 },

      // Foreground & plaza low-profile artisan props (never blocking camera or ship bridge)
      { name: 'prop_blacksmith_anvil', pos: [-6.1, -2.8], yaw: -0.35, scale: 0.90 },
      { name: 'prop_war_hammer_gold', pos: [-5.8, -2.6], yaw: 0.4, scale: 0.82 },
      { name: 'prop_chest_ingots', pos: [29.4, 3.8], yaw: -0.7, scale: 0.88 },
      { name: 'prop_stone_pedestal', pos: [6.4, 1.8], yaw: 0, scale: 0.82 },
      { name: 'prop_market_stall_1', pos: [16.4, 18.2], yaw: -0.75, scale: 0.92 },
      { name: 'prop_market_stall_2', pos: [-8.6, 23.4], yaw: 0.58, scale: 0.92 },
      { name: 'prop_gazebo', pos: [24.2, 18.6], yaw: 0.25, scale: 0.88 },
      { name: 'prop_stone_well', pos: [11.8, 21.5], yaw: 0.1, scale: 0.92 },
      { name: 'prop_village_cart', pos: [28.8, 8.4], yaw: -0.52, scale: 0.88 },
      { name: 'prop_diorama_cart', pos: [-11.4, 26.8], yaw: 0.92, scale: 0.92 },
      { name: 'prop_street_lantern', pos: [7.2, 5.2], yaw: 0, scale: 1.02 },
      { name: 'prop_street_lantern', pos: [-6.2, 7.4], yaw: 0, scale: 1.02 },
      { name: 'prop_street_lantern', pos: [13.2, 14.4], yaw: 0.3, scale: 1.02 },
      { name: 'prop_street_lantern', pos: [-11.6, 17.6], yaw: -0.3, scale: 1.02 },
      { name: 'prop_oak_barrel', pos: [29.8, 5.6], yaw: 0.2, scale: 0.92 },
      { name: 'prop_oak_barrel', pos: [30.3, 6.1], yaw: 1.1, scale: 0.88 },
      { name: 'prop_cargo_crate', pos: [15.6, 19.1], yaw: 0.4, scale: 0.90 },
      { name: 'prop_grain_bags', pos: [-7.8, 24.2], yaw: -0.5, scale: 0.92 },
      { name: 'prop_hay_stack', pos: [-17.6, 33.4], yaw: 0.3, scale: 0.95 },
      { name: 'prop_wooden_bench_1', pos: [6.4, 7.6], yaw: -0.55, scale: 0.94 },
      { name: 'prop_wooden_bench_2', pos: [-5.4, 8.4], yaw: 0.55, scale: 0.94 },
      { name: 'prop_village_fence', pos: [31.2, 18.4], yaw: 0.45, scale: 1.0 },
      { name: 'prop_village_fence', pos: [13.8, 34.2], yaw: -0.45, scale: 1.0 },
      { name: 'prop_pine_tree_1', pos: [41.5, 6.2], yaw: 0.4, scale: 0.95 },
      { name: 'prop_birch_tree_1', pos: [-9.5, 41.5], yaw: 1.2, scale: 0.92 },
      { name: 'prop_birch_autumn', pos: [24.4, 36.0], yaw: 2.1, scale: 0.92 },
      { name: 'prop_tree_high_round', pos: [43.2, -6.5], yaw: 0.8, scale: 1.08 },
      { name: 'prop_tree_crooked', pos: [-22.5, 36.5], yaw: 1.6, scale: 1.06 },
      { name: 'prop_flowerbed', pos: [8.4, 7.6], yaw: 0.3, scale: 1.08 },
      { name: 'prop_flowerbed', pos: [-7.8, 5.2], yaw: 1.5, scale: 1.08 },
      { name: 'prop_flowerbed', pos: [3.4, 10.2], yaw: 2.4, scale: 1.08 },
      { name: 'prop_mushroom_cluster', pos: [22.4, 21.8], yaw: 0.6, scale: 1.0 },
      { name: 'prop_rock_cluster', pos: [34.8, -22.5], yaw: 0.4, scale: 1.0 },
      { name: 'prop_rock_cluster', pos: [2.4, 40.2], yaw: 1.7, scale: 0.95 },
    ],
  },

  'island-2': {
    actors: [
      { id: 'i2_king', model: 'king_otto', speakerId: 'king_otto', pos: [-3.2, -2.4], yaw: 0.25, behavior: 'idle' },
      { id: 'i2_queen', model: 'queen_celine', speakerId: 'queen_celine', pos: [1.6, -2.5], yaw: -0.22, behavior: 'idle' },
      { id: 'i2_paladin', model: 'paladin_ironface', speakerId: 'paladin_ironface', pos: [4.2, -1.2], yaw: -0.48, behavior: 'idle' },
      { id: 'i2_lucia', model: 'elf_star_lucia', speakerId: 'elf_star_lucia', pos: [-6.4, -1.4], yaw: 0.48, behavior: 'idle' },
      { id: 'i2_syl', model: 'elf_forest_syl', speakerId: 'elf_forest_syl', pos: [6.8, 1.8], yaw: -0.75, behavior: 'idle' },
      { id: 'i2_guard_a', model: 'royal_guard_knight', pos: [-5.4, 3.4], yaw: 0.35, behavior: 'idle' },
      { id: 'i2_guard_b', model: 'royal_guard_knight', pos: [3.8, 3.6], yaw: -0.35, behavior: 'idle' },
      { id: 'i2_twin_a', model: 'crystal_twin_alpha', pos: [-7.8, 1.2], yaw: 0.6, behavior: 'wave' },
      { id: 'i2_twin_b', model: 'crystal_twin_beta', pos: [7.6, -0.8], yaw: -0.6, behavior: 'wave' },
      { id: 'i2_fox', model: 'fox_companion_ali', speakerId: 'fox_companion_ali', pos: [-4.8, 0.8], yaw: 0.35, behavior: 'idle' },
      { id: 'i2_owl', model: 'owl_master_gewu', speakerId: 'owl_master_gewu', pos: [5.4, 0.6], yOffset: 0.85, yaw: -0.45, behavior: 'idle' },
      { id: 'i2_horse', model: 'horse_white_steed', pos: [9.8, 5.2], yaw: -1.1, behavior: 'graze' },
      { id: 'i2_stag', model: 'stag_forest_king', pos: [-11.4, -2.6], yaw: 0.9, behavior: 'graze' },
      { id: 'i2_bird_1', model: 'flamingo_glider', behavior: 'orbitSky', center: [-1.0, 15.2, -2.0], radius: 19.5, speed: 0.30, phase: 0.7 },
      { id: 'i2_bird_2', model: 'stork_messenger', behavior: 'orbitSky', center: [-1.0, 16.8, -2.0], radius: 21.5, speed: 0.27, phase: 3.4 },
    ],
    props: [
      { name: 'prop_royal_throne', pos: [-3.2, -3.4], yaw: 0.18, scale: 0.96 },
      { name: 'prop_royal_throne', pos: [1.6, -3.5], yaw: -0.18, scale: 0.94 },
      { name: 'prop_armillary_sphere', pos: [-7.2, -2.6], yaw: 0.4, scale: 0.92 },
      { name: 'prop_horse_statue', pos: [-10.6, 2.4], yaw: 0.65, scale: 0.82 },
      { name: 'prop_horse_statue', pos: [8.8, 2.4], yaw: -0.65, scale: 0.82 },
      { name: 'prop_ornate_column', pos: [-6.0, -6.8], yaw: 0, scale: 0.90 },
      { name: 'prop_ornate_column', pos: [4.2, -6.8], yaw: 0, scale: 0.90 },
      { name: 'prop_flag_banner_long', pos: [-5.6, -6.2], yaw: 0.2, scale: 1.05 },
      { name: 'prop_flag_banner_long', pos: [3.8, -6.2], yaw: -0.2, scale: 1.05 },
      { name: 'prop_stone_pedestal', pos: [5.4, 0.6], yaw: 0, scale: 0.85 },
      { name: 'prop_royal_chalice', pos: [-2.2, -2.2], yaw: 0, scale: 0.85 },
      { name: 'prop_garden_hedge', pos: [-9.2, 5.4], yaw: 0.3, scale: 1.1 },
      { name: 'prop_garden_hedge', pos: [7.4, 5.8], yaw: -0.3, scale: 1.1 },
      { name: 'prop_birch_tree_1', pos: [-12.8, -5.2], yaw: 0.5, scale: 0.82 },
      { name: 'prop_birch_autumn', pos: [11.2, -5.0], yaw: 1.8, scale: 0.82 },
      { name: 'prop_flowerbed', pos: [-4.6, 4.6], yaw: 0.5, scale: 1.0 },
      { name: 'prop_flowerbed', pos: [2.8, 4.8], yaw: 1.9, scale: 1.0 },
      { name: 'prop_street_lantern', pos: [-4.8, 2.2], yaw: 0, scale: 0.95 },
      { name: 'prop_street_lantern', pos: [3.2, 2.2], yaw: 0, scale: 0.95 },
      { name: 'prop_crystal_cluster_1', pos: [-8.2, -0.4], yaw: 0.4, scale: 0.78 },
      { name: 'prop_crystal_cluster_2', pos: [8.4, -0.4], yaw: -0.4, scale: 0.78 },
      { name: 'prop_royal_crown_gold', pos: [-3.2, -2.0], yaw: 0.2, scale: 0.75, yOffset: 0.92 },
      { name: 'prop_royal_crown_gem', pos: [1.6, -2.1], yaw: -0.2, scale: 0.75, yOffset: 0.92 },
      { name: 'prop_wall_banner', pos: [-6.0, -6.4], yaw: 0, scale: 0.95, yOffset: 1.8 },
      { name: 'prop_square_tower_arch', pos: [-11.8, -6.8], yaw: 0.35, scale: 0.82 },
    ],
  },

  'island-3': {
    actors: [
      { id: 'i3_viola', model: 'cleric_viola', speakerId: 'cleric_viola', pos: [-6.4, 1.4], yaw: 0.45, behavior: 'idle' },
      { id: 'i3_merlin', model: 'wizard_merlin', speakerId: 'wizard_merlin', pos: [4.8, 1.6], yaw: -0.52, behavior: 'idle' },
      { id: 'i3_bobo', model: 'witch_apothecary_bobo', speakerId: 'witch_apothecary_bobo', pos: [7.4, -3.2], yaw: -0.85, behavior: 'work' },
      { id: 'i3_otter', model: 'otter_curator_inkpaw', speakerId: 'otter_curator_inkpaw', pos: [-3.8, 2.6], yaw: 0.3, behavior: 'wave' },
      { id: 'i3_parrot', model: 'parrot_repeater', speakerId: 'parrot_repeater', behavior: 'orbitSky', center: [0.0, 14.6, -1.0], radius: 19.0, speed: 0.36, phase: 0.5 },
      { id: 'i3_scholar', model: 'scholar_oliver', pos: [-9.2, -3.4], yaw: 0.85, behavior: 'idle' },
      { id: 'i3_cat', model: 'cat_ginger_tuanzi', pos: [-7.4, 2.8], yaw: 0.5, behavior: 'sleep' },
      { id: 'i3_pug', model: 'pug_dock_pup', pos: [-2.2, 6.8], yaw: 0.2, behavior: 'wave' },
      { id: 'i3_koi_1', model: 'koi_golden', behavior: 'swimLoop', center: [-1.2, 0.28, -2.4], radius: 3.4, speed: 0.55, phase: 0.0 },
      { id: 'i3_koi_2', model: 'koi_golden', behavior: 'swimLoop', center: [-1.2, 0.28, -2.4], radius: 4.6, speed: 0.44, phase: 3.1 },
      { id: 'i3_stork', model: 'stork_messenger', behavior: 'orbitSky', center: [-1.0, 16.0, -1.5], radius: 20.5, speed: 0.28, phase: 1.7 },
    ],
    props: [
      { name: 'prop_grand_bookshelf', pos: [-9.8, -4.6], yaw: 0.65, scale: 0.96 },
      { name: 'prop_grand_bookshelf', pos: [7.8, -5.2], yaw: -0.68, scale: 0.96 },
      { name: 'prop_archive_shelf_large', pos: [-10.8, -1.6], yaw: 1.1, scale: 0.92 },
      { name: 'prop_study_table_small', pos: [-6.6, 2.4], yaw: 0.3, scale: 0.92 },
      { name: 'prop_feast_table_big', pos: [6.4, -2.2], yaw: -0.5, scale: 0.86 },
      { name: 'prop_tome_open_1', pos: [-6.6, 3.2], yaw: 0.3, scale: 0.95 },
      { name: 'prop_tome_open_2', pos: [4.4, 2.5], yaw: -0.4, scale: 0.95 },
      { name: 'prop_parchment_scroll', pos: [-5.8, 2.5], yaw: 0.8, scale: 0.95 },
      { name: 'prop_alchemy_cauldron', pos: [8.2, -2.4], yaw: 0, scale: 0.92 },
      { name: 'prop_potion_flask_1', pos: [6.6, -1.5], yaw: 0.2, scale: 0.90 },
      { name: 'prop_dock_wide', pos: [-12.4, 12.4], yaw: 0.08, scale: 0.48 },
      { name: 'prop_sail_ship', pos: [12.6, 6.6], yaw: -0.75, scale: 0.72 },
      { name: 'prop_row_skiff', pos: [8.8, 7.8], yaw: -0.45, scale: 0.82 },
      { name: 'prop_chest_closed', pos: [-8.4, 1.8], yaw: 0.5, scale: 0.88 },
      { name: 'prop_oak_barrel', pos: [8.8, -1.2], yaw: 0.3, scale: 0.90 },
      { name: 'prop_street_lantern', pos: [-5.2, 4.8], yaw: 0, scale: 0.95 },
      { name: 'prop_street_lantern', pos: [3.6, 4.8], yaw: 0, scale: 0.95 },
      { name: 'prop_crystal_cluster_3', pos: [5.4, 0.4], yaw: 0.2, scale: 0.82 },
      { name: 'prop_tome_closed', pos: [-6.1, 2.8], yaw: 0.5, scale: 0.95 },
    ],
  },

  'island-4': {
    actors: [
      { id: 'i4_oliver', model: 'scholar_oliver', speakerId: 'scholar_oliver', pos: [2.8, 1.6], yaw: -0.42, behavior: 'idle' },
      { id: 'i4_bobo', model: 'witch_apothecary_bobo', speakerId: 'witch_apothecary_bobo', pos: [-3.6, 1.8], yaw: 0.44, behavior: 'work' },
      { id: 'i4_golem', model: 'golem_obsidian_seven', speakerId: 'golem_obsidian_seven', pos: [-8.6, -1.4], yaw: 0.68, behavior: 'idle' },
      { id: 'i4_owl', model: 'owl_master_gewu', speakerId: 'owl_master_gewu', pos: [4.6, 0.4], yOffset: 0.85, yaw: -0.52, behavior: 'idle' },
      { id: 'i4_smith', model: 'dwarf_smith_anvil', pos: [7.6, -0.8], yaw: -0.85, behavior: 'work', preferClip: 'Working_A' },
      { id: 'i4_twin_a', model: 'crystal_twin_alpha', pos: [1.2, 3.6], yaw: -0.2, behavior: 'wave' },
      { id: 'i4_alpaca', model: 'alpaca_cloud', pos: [9.8, 4.4], yaw: -1.1, behavior: 'graze' },
      { id: 'i4_stork', model: 'stork_messenger', behavior: 'orbitSky', center: [-1.5, 16.4, -3.5], radius: 20.0, speed: 0.28, phase: 0.9 },
    ],
    props: [
      { name: 'prop_armillary_sphere', pos: [3.2, -0.6], yaw: -0.35, scale: 0.95 },
      { name: 'prop_brass_bell', pos: [-3.8, -1.8], yaw: 0.2, scale: 0.95 },
      { name: 'prop_alchemy_cauldron', pos: [-4.6, 1.2], yaw: 0.3, scale: 0.95 },
      { name: 'prop_bonfire_lit', pos: [-4.6, 1.15], yaw: 0, scale: 0.80 },
      { name: 'prop_stone_pedestal', pos: [4.6, 0.4], yaw: 0, scale: 0.86 },
      { name: 'prop_grand_bookshelf', pos: [8.8, -3.8], yaw: -0.75, scale: 0.90 },
      { name: 'prop_dungeon_arch', pos: [-9.8, -3.2], yaw: 0.55, scale: 0.88 },
      { name: 'prop_siege_ballista', pos: [9.6, 2.2], yaw: -0.9, scale: 0.85 },
      { name: 'prop_chest_gold', pos: [6.6, -2.4], yaw: -0.5, scale: 0.85 },
      { name: 'prop_crystal_cluster_1', pos: [-7.4, 2.2], yaw: 0.4, scale: 0.85 },
      { name: 'prop_crystal_cluster_2', pos: [7.2, 3.4], yaw: -0.6, scale: 0.85 },
      { name: 'prop_pine_tree_1', pos: [-12.2, 3.6], yaw: 0.4, scale: 0.85 },
      { name: 'prop_pine_tree_1', pos: [11.6, -4.4], yaw: 1.7, scale: 0.85 },
      { name: 'prop_street_lantern', pos: [-2.4, 4.2], yaw: 0, scale: 0.95 },
      { name: 'prop_street_lantern', pos: [3.8, 4.0], yaw: 0, scale: 0.95 },
    ],
  },

  'island-5': {
    actors: [
      { id: 'i5_captain', model: 'royal_guard_knight', speakerId: 'royal_guard_knight', pos: [-5.8, 0.8], yaw: 0.42, behavior: 'idle' },
      { id: 'i5_cloudsail', model: 'grandmaster_cloudsail', speakerId: 'grandmaster_cloudsail', pos: [-2.6, 1.4], yaw: 0.28, behavior: 'idle' },
      { id: 'i5_golem', model: 'golem_obsidian_seven', speakerId: 'golem_obsidian_seven', pos: [-9.6, -1.2], yaw: 0.58, behavior: 'idle' },
      { id: 'i5_paladin', model: 'paladin_ironface', speakerId: 'paladin_ironface', pos: [3.8, 1.2], yaw: -0.45, behavior: 'idle' },
      { id: 'i5_fox', model: 'fox_companion_ali', speakerId: 'fox_companion_ali', pos: [-4.2, 2.6], yaw: 0.35, behavior: 'idle' },
      { id: 'i5_hound', model: 'hound_sniffer', speakerId: 'hound_sniffer', pos: [-6.6, 3.2], yaw: 0.5, behavior: 'patrol', patrolTo: [2.4, 3.8], speed: 1.45 },
      { id: 'i5_worker_a', model: 'villager_farmer_a', pos: [7.6, 1.8], yaw: -0.9, behavior: 'work', preferClip: 'Working_A' },
      { id: 'i5_worker_b', model: 'dwarf_smith_anvil', pos: [5.4, -1.6], yaw: -0.6, behavior: 'work', preferClip: 'Hammering' },
      { id: 'i5_stork', model: 'stork_messenger', behavior: 'orbitSky', center: [-1.0, 15.8, -2.0], radius: 20.5, speed: 0.29, phase: 2.2 },
    ],
    props: [
      { name: 'prop_castle_gate', pos: [-8.6, -3.2], yaw: 0.18, scale: 0.82 },
      { name: 'prop_dungeon_arch_bars', pos: [-10.8, -0.8], yaw: 0.55, scale: 0.86 },
      { name: 'prop_beacon_lighthouse', pos: [10.4, -5.6], yaw: -0.6, scale: 0.78 },
      { name: 'prop_viking_ship', pos: [12.4, 5.2], yaw: -0.85, scale: 0.72 },
      { name: 'prop_dock_long', pos: [13.2, 10.6], yaw: -0.4, scale: 0.44 },
      { name: 'prop_cargo_crate', pos: [5.8, 2.4], yaw: 0.3, scale: 0.95 },
      { name: 'prop_cargo_crate', pos: [6.6, 2.0], yaw: 0.9, scale: 0.88 },
      { name: 'prop_oak_barrel', pos: [4.8, 2.8], yaw: 0.1, scale: 0.92 },
      { name: 'prop_fantasy_chest', pos: [-6.8, -0.4], yaw: 0.4, scale: 0.86 },
      { name: 'prop_siege_ballista', pos: [-11.2, 3.2], yaw: 0.65, scale: 0.88 },
      { name: 'prop_flag_pennant', pos: [-6.4, -2.6], yaw: 0.2, scale: 1.1 },
      { name: 'prop_flag_pennant', pos: [4.8, -2.8], yaw: -0.2, scale: 1.1 },
      { name: 'prop_street_lantern', pos: [-4.6, 4.2], yaw: 0, scale: 0.95 },
      { name: 'prop_street_lantern', pos: [3.6, 4.4], yaw: 0, scale: 0.95 },
      { name: 'prop_drawbridge', pos: [-8.6, -5.2], yaw: 0.18, scale: 0.82 },
      { name: 'prop_siege_catapult', pos: [9.6, -2.4], yaw: -0.65, scale: 0.82 },
    ],
  },

  'island-6': {
    actors: [
      { id: 'i6_cloudsail', model: 'grandmaster_cloudsail', speakerId: 'grandmaster_cloudsail', pos: [-1.2, 2.2], yaw: 0.08, behavior: 'idle' },
      { id: 'i6_owl', model: 'owl_master_gewu', speakerId: 'owl_master_gewu', pos: [1.6, 2.4], yOffset: 0.85, yaw: -0.28, behavior: 'idle' },
      { id: 'i6_exp_1', model: 'elf_star_lucia', pos: [-8.2, -2.2], yaw: 0.65, behavior: 'idle' },
      { id: 'i6_exp_2', model: 'dwarf_smith_anvil', pos: [-5.6, -6.8], yaw: 0.35, behavior: 'work', preferClip: 'Hammering' },
      { id: 'i6_exp_3', model: 'wizard_merlin', pos: [0.4, -8.2], yaw: 0.0, behavior: 'idle' },
      { id: 'i6_exp_4', model: 'scholar_oliver', pos: [5.8, -6.2], yaw: -0.45, behavior: 'idle' },
      { id: 'i6_exp_5', model: 'cleric_viola', pos: [8.2, -1.4], yaw: -0.78, behavior: 'idle' },
      { id: 'i6_exp_6', model: 'paladin_ironface', pos: [5.2, 3.8], yaw: -1.1, behavior: 'idle' },
      { id: 'i6_twin_a', model: 'crystal_twin_alpha', pos: [-3.4, 3.6], yaw: 0.3, behavior: 'wave' },
      { id: 'i6_twin_b', model: 'crystal_twin_beta', pos: [3.4, 4.2], yaw: -0.3, behavior: 'wave' },
      { id: 'i6_phoenix', model: 'phoenix_spirit_bird', behavior: 'orbitSky', center: [-1.2, 15.6, -3.6], radius: 19.5, speed: 0.22, phase: 0.4 },
      { id: 'i6_koi_1', model: 'koi_golden', behavior: 'swimLoop', center: [-1.2, 0.32, -1.6], radius: 4.5, speed: 0.46, phase: 1.2 },
    ],
    props: [
      { name: 'prop_crystal_cluster_1', pos: [-7.4, -1.2], yaw: 0.4, scale: 0.92 },
      { name: 'prop_crystal_cluster_2', pos: [6.8, -1.0], yaw: -0.4, scale: 0.92 },
      { name: 'prop_crystal_cluster_3', pos: [-1.2, -7.2], yaw: 0.1, scale: 0.95 },
      { name: 'prop_armillary_sphere', pos: [-4.2, 1.4], yaw: 0.3, scale: 0.88 },
      { name: 'prop_stone_pedestal', pos: [1.6, 2.4], yaw: 0, scale: 0.85 },
      { name: 'prop_tome_open_1', pos: [4.8, -5.2], yaw: -0.4, scale: 0.90 },
      { name: 'prop_boat_sail', pos: [9.8, 3.6], yaw: -0.65, scale: 0.72 },
      { name: 'prop_street_lantern', pos: [-4.4, 4.8], yaw: 0, scale: 0.95 },
      { name: 'prop_street_lantern', pos: [3.2, 5.0], yaw: 0, scale: 0.95 },
      { name: 'prop_flowerbed', pos: [-6.4, 3.8], yaw: 0.7, scale: 0.95 },
      { name: 'prop_flowerbed', pos: [5.8, 5.2], yaw: 1.8, scale: 0.95 },
    ],
  },

  clinic: {
    actors: [
      { id: 'cl_paladin', model: 'paladin_ironface', speakerId: 'paladin_ironface', pos: [-3.4, 2.2], yaw: 0.42, behavior: 'idle' },
      { id: 'cl_oliver', model: 'scholar_oliver', speakerId: 'scholar_oliver', pos: [3.2, 1.8], yaw: -0.45, behavior: 'idle' },
      { id: 'cl_golem', model: 'golem_obsidian_seven', speakerId: 'golem_obsidian_seven', pos: [-8.2, -2.4], yaw: 0.62, behavior: 'idle' },
      { id: 'cl_owl', model: 'owl_master_gewu', speakerId: 'owl_master_gewu', pos: [1.4, 2.8], yOffset: 0.85, yaw: -0.25, behavior: 'idle' },
      { id: 'cl_fox', model: 'fox_companion_ali', speakerId: 'fox_companion_ali', pos: [-1.8, 3.2], yaw: 0.25, behavior: 'idle' },
    ],
    props: [
      { name: 'prop_dungeon_arch', pos: [-8.6, -5.8], yaw: 0.48, scale: 0.92 },
      { name: 'prop_ornate_column', pos: [8.4, -5.4], yaw: -0.45, scale: 0.92 },
      { name: 'prop_wall_torch', pos: [-4.8, 3.4], yaw: 0.2, scale: 1.0 },
      { name: 'prop_wall_torch', pos: [4.6, 3.2], yaw: -0.2, scale: 1.0 },
      { name: 'prop_stone_pedestal', pos: [1.4, 2.8], yaw: 0, scale: 0.85 },
      { name: 'prop_crystal_cluster_2', pos: [-6.6, 1.6], yaw: 0.5, scale: 0.88 },
      { name: 'prop_crystal_cluster_3', pos: [7.2, 1.2], yaw: -0.5, scale: 0.88 },
      { name: 'prop_siege_ballista', pos: [-9.4, 2.4], yaw: 0.65, scale: 0.85 },
    ],
  },

  forge: {
    actors: [
      { id: 'fg_cloudsail', model: 'grandmaster_cloudsail', speakerId: 'grandmaster_cloudsail', pos: [-1.6, 2.4], yaw: 0.32, behavior: 'work', preferClip: 'Hammering' },
      { id: 'fg_miner', model: 'dwarf_miner_gravel', speakerId: 'dwarf_miner_gravel', pos: [5.4, 1.8], yaw: -0.62, behavior: 'work', preferClip: 'Working_A' },
      { id: 'fg_smith', model: 'dwarf_smith_anvil', speakerId: 'dwarf_smith_anvil', pos: [4.2, -2.2], yaw: -0.45, behavior: 'work', preferClip: 'Hammering' },
      { id: 'fg_lucia', model: 'elf_star_lucia', speakerId: 'elf_star_lucia', pos: [-6.2, -1.2], yaw: 0.55, behavior: 'idle' },
      { id: 'fg_merlin', model: 'wizard_merlin', speakerId: 'wizard_merlin', pos: [-4.4, -4.6], yaw: 0.35, behavior: 'idle' },
      { id: 'fg_king', model: 'king_otto', speakerId: 'king_otto', pos: [7.6, -2.8], yaw: -0.75, behavior: 'wave' },
      { id: 'fg_queen', model: 'queen_celine', speakerId: 'queen_celine', pos: [8.4, -1.2], yaw: -0.85, behavior: 'wave' },
      { id: 'fg_owl', model: 'owl_master_gewu', speakerId: 'owl_master_gewu', pos: [-3.2, 3.2], yOffset: 0.85, yaw: 0.28, behavior: 'idle' },
      { id: 'fg_fox', model: 'fox_companion_ali', speakerId: 'fox_companion_ali', pos: [2.8, 3.8], yaw: -0.35, behavior: 'idle' },
      { id: 'fg_hound', model: 'hound_sniffer', speakerId: 'hound_sniffer', pos: [6.4, 3.6], yaw: -0.65, behavior: 'idle' },
      { id: 'fg_phoenix', model: 'phoenix_spirit_bird', behavior: 'orbitSky', center: [0.0, 15.4, -2.5], radius: 19.2, speed: 0.30, phase: 1.1 },
    ],
    props: [
      { name: 'prop_mine_entrance', pos: [9.8, -4.8], yaw: -0.78, scale: 0.78 },
      { name: 'prop_blacksmith_anvil', pos: [3.6, -1.4], yaw: -0.4, scale: 0.95 },
      { name: 'prop_war_hammer_gold', pos: [3.9, -1.0], yaw: 0.5, scale: 0.90 },
      { name: 'prop_village_cart', pos: [7.4, 1.8], yaw: -0.65, scale: 0.88 },
      { name: 'prop_chest_ingots', pos: [5.8, -0.4], yaw: -0.5, scale: 0.92 },
      { name: 'prop_chest_gold', pos: [-5.8, -2.8], yaw: 0.45, scale: 0.88 },
      { name: 'prop_coin_pile', pos: [-5.0, -2.4], yaw: 0.2, scale: 0.88 },
      { name: 'prop_armillary_sphere', pos: [-6.8, 1.6], yaw: 0.4, scale: 0.92 },
      { name: 'prop_stone_pedestal', pos: [-3.2, 3.2], yaw: 0, scale: 0.85 },
      { name: 'prop_crystal_cluster_1', pos: [8.4, 0.4], yaw: -0.5, scale: 0.92 },
      { name: 'prop_crystal_cluster_2', pos: [-8.2, -0.6], yaw: 0.5, scale: 0.92 },
      { name: 'prop_bonfire_lit', pos: [1.8, -3.4], yaw: 0, scale: 0.88 },
      { name: 'prop_street_lantern', pos: [-3.6, 5.2], yaw: 0, scale: 0.95 },
      { name: 'prop_street_lantern', pos: [4.2, 5.2], yaw: 0, scale: 0.95 },
    ],
  },
};

function pickBestClip(clips = [], candidates = []) {
  if (!Array.isArray(clips) || clips.length === 0) return null;
  const names = clips.map(c => (typeof c === 'string' ? c : c?.name)).filter(Boolean);
  for (const cand of candidates) {
    const exact = names.find(n => n === cand || n.toLowerCase() === cand.toLowerCase());
    if (exact) return exact;
  }
  for (const cand of candidates) {
    const sub = names.find(n => n.toLowerCase().includes(cand.toLowerCase()));
    if (sub) return sub;
  }
  return names[0] || null;
}

const GESTURE_CLIP_CANDIDATES = {
  idle: ['Idle_A', 'Idle', 'idle', 'AnimalArmature|Idle', 'Standing', 'Survey'],
  talk: ['Interact', 'Waving', 'Wave', 'call', 'Idle_B', 'Idle_A', 'idle'],
  greet: ['Waving', 'Wave', 'call', 'Idle_B', 'idle_alt'],
  wave: ['Waving', 'Wave', 'call', 'Cheering'],
  cheer: ['Cheering', 'Cheer', 'Dance', 'jump', 'Gallop_Jump', 'Waving'],
  explain: ['Interact', 'Use_Item', 'Working_A', 'Wave', 'call', 'Idle_B'],
  point: ['Interact', 'Spellcast_Raise', 'Wave', 'call'],
  interact: ['Interact', 'Use_Item', 'Working_A', 'call'],
  hammer: ['Hammering', 'Working_A', 'Punch', 'Interact'],
  work: ['Working_A', 'Hammering', 'Eating', 'eat', 'Interact'],
  cast: ['Spellcast_Raise', 'Interact', 'Cheering'],
  think: ['Idle_B', 'Sit_Chair_Idle', 'sit', 'Survey', 'Idle_A'],
  sleep: ['sleep', 'Sit_Chair_Idle', 'sit', 'Idle_A'],
  graze: ['Eating', 'eat', 'AnimalArmature|Eating', 'Idle_Headlow', 'Survey', 'Idle_A', 'idle'],
  walk: ['Walking_A', 'Walking', 'walk', 'AnimalArmature|Walk', 'Walk'],
  run: ['Running_A', 'Running', 'run', 'AnimalArmature|Gallop', 'Gallop', 'Run'],
  fly: ['fly', 'parrot_A_', 'flamingo_flyA_', 'flamingo_A_', 'storkFly_B_', 'stork_A_', 'Idle_A'],
  swim: ['Swimming_Normal', 'Swimming_Fast', 'Idle_A'],
  taunt: ['Skeletons_Taunt', 'Punch', 'Attack', 'attack', 'Wave', 'Interact', 'Idle_A'],
  attack: ['Skeletons_Taunt', 'Punch', 'Attack', 'attack', 'Spellcast_Raise', 'Interact'],
  hit: ['Hit_A', 'hit', 'HitReact_L', 'No', 'Idle_A'],
  defeat: ['Death_A', 'Death', 'death', 'Sitting', 'Hit_A'],
};

function buildStagePodiumResources() {
  const plinthGeo = new THREE.CylinderGeometry(0.92, 0.72, 0.24, 24);
  const rimGeo = new THREE.TorusGeometry(0.95, 0.052, 10, 36);
  const lowerRingGeo = new THREE.TorusGeometry(0.62, 0.036, 8, 28);
  const spireGeo = new THREE.ConeGeometry(0.32, 0.42, 12);
  const bossOuterRingGeo = new THREE.TorusGeometry(1.38, 0.064, 12, 48);
  const bossInnerRingGeo = new THREE.TorusGeometry(1.02, 0.038, 10, 36);

  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0x385056,
    roughness: 0.62,
    metalness: 0.14,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xf0bc62,
    roughness: 0.28,
    metalness: 0.72,
    emissive: 0x5c390c,
    emissiveIntensity: 0.24,
  });
  brassMat.userData.tcSkipGeometry = true;
  const crystalTealMat = new THREE.MeshStandardMaterial({
    color: 0x7fe6d4,
    roughness: 0.25,
    metalness: 0.15,
    emissive: 0x34b8a4,
    emissiveIntensity: 0.65,
  });
  const bossRuneMat = new THREE.MeshStandardMaterial({
    color: 0xffa654,
    roughness: 0.30,
    metalness: 0.64,
    emissive: 0xd9481e,
    emissiveIntensity: 0.52,
  });
  bossRuneMat.userData.tcSkipGeometry = true;

  function makeSidePodium(name) {
    const group = new THREE.Group();
    group.name = name;
    group.visible = false;

    const pedestal = new THREE.Group();
    pedestal.name = `${name}-pedestal`;

    const plinth = new THREE.Mesh(plinthGeo, stoneMat);
    plinth.position.y = -0.12;
    plinth.receiveShadow = true;
    pedestal.add(plinth);

    const rim = new THREE.Mesh(rimGeo, brassMat);
    rim.rotation.x = Math.PI * 0.5;
    rim.position.y = -0.015;
    pedestal.add(rim);

    const lowerRing = new THREE.Mesh(lowerRingGeo, brassMat);
    lowerRing.rotation.x = Math.PI * 0.5;
    lowerRing.position.y = -0.24;
    pedestal.add(lowerRing);

    const spire = new THREE.Mesh(spireGeo, crystalTealMat);
    spire.rotation.x = Math.PI;
    spire.position.y = -0.45;
    pedestal.add(spire);

    group.add(pedestal);

    const actorMount = new THREE.Group();
    actorMount.name = `${name}-actors`;
    group.add(actorMount);

    return { group, pedestal, actorMount };
  }

  function makeBossArena() {
    const group = new THREE.Group();
    group.name = 'population-boss-arena-centerpiece';
    group.visible = false;

    const ringWrap = new THREE.Group();
    ringWrap.name = 'boss-arena-open-rings';
    const outerRing = new THREE.Mesh(bossOuterRingGeo, brassMat);
    outerRing.rotation.x = Math.PI * 0.5;
    outerRing.position.y = -0.02;
    const innerRing = new THREE.Mesh(bossInnerRingGeo, bossRuneMat);
    innerRing.rotation.x = Math.PI * 0.5;
    innerRing.position.y = 0.01;
    ringWrap.add(outerRing, innerRing);
    group.add(ringWrap);

    const actorMount = new THREE.Group();
    actorMount.name = 'boss-arena-actor-mount';
    group.add(actorMount);

    return { group, ringWrap, actorMount };
  }

  return {
    leftPodium: makeSidePodium('stage-left-mentor-podium'),
    rightPodium: makeSidePodium('stage-right-companion-podium'),
    bossArena: makeBossArena(),
    dispose() {
      plinthGeo.dispose();
      rimGeo.dispose();
      lowerRingGeo.dispose();
      spireGeo.dispose();
      bossOuterRingGeo.dispose();
      bossInnerRingGeo.dispose();
      stoneMat.dispose();
      brassMat.dispose();
      crystalTealMat.dispose();
      bossRuneMat.dispose();
    },
  };
}

// Prunes stray unbaked sub-meshes > 6m away from local origin (e.g. Royal stray props)
// and computes exact rendered meter Box3 after initializing SkinnedMesh bindMatrixInverse.
function measureAndNormalizeActor(root, model, {
  baseRatio = [1, 1, 1],
  targetHeight = null,
  maxWidth = null,
  alignFeet = true,
} = {}) {
  const savedPos = root.position.clone();
  const savedRot = root.rotation.clone();
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  const ratio = Array.isArray(baseRatio) ? baseRatio : [baseRatio, baseRatio, baseRatio];
  root.scale.set(ratio[0] || 1, ratio[1] || 1, ratio[2] || 1);
  root.updateMatrixWorld(true);

  if (model === 'king_otto' || model === 'queen_celine') {
    const toRemove = [];
    const subBox = new THREE.Box3();
    const subCenter = new THREE.Vector3();
    root.traverse(m => {
      if (!m.isMesh) return;
      try {
        subBox.makeEmpty().expandByObject(m, true);
        if (!subBox.isEmpty()) {
          subBox.getCenter(subCenter);
          if (Math.hypot(subCenter.x, subCenter.z) > 6.0 || subCenter.y > 6.0) {
            toRemove.push(m);
          }
        }
      } catch (_) {}
    });
    for (const stray of toRemove) {
      stray.visible = false;
      stray.removeFromParent();
    }
    root.updateMatrixWorld(true);
  }

  const box = new THREE.Box3();
  try {
    box.setFromObject(root, true);
  } catch (_) {
    box.setFromObject(root, false);
  }

  let footOffsetY = 0;
  if (!box.isEmpty()) {
    const sz = box.getSize(new THREE.Vector3());
    let mul = 1;
    if (Number.isFinite(targetHeight) && targetHeight > 0 && sz.y > 1e-4) {
      mul = targetHeight / sz.y;
    }
    if (Number.isFinite(maxWidth) && maxWidth > 0) {
      const horizSpan = Math.max(sz.x, sz.z * 0.85) * mul;
      if (horizSpan > maxWidth && horizSpan > 1e-4) {
        mul *= maxWidth / horizSpan;
      }
    }
    mul = clamp(mul, 0.002, 40.0);
    root.scale.multiplyScalar(mul);
    if (alignFeet) {
      footOffsetY = -box.min.y * mul;
    }
  }

  root.position.copy(savedPos);
  root.rotation.copy(savedRot);
  root.updateMatrixWorld(true);
  return {
    scaleVec: root.scale.clone(),
    footOffsetY: Number.isFinite(footOffsetY) ? footOffsetY : 0,
  };
}

// ============================================================================
// Main World Population Factory
// ============================================================================

export function createWorldPopulation({
  scene,
  castle = null,
  world = null,
  dioramas = null,
  assetManager = null,
} = {}) {
  const rootGroup = new THREE.Group();
  rootGroup.name = 'tokencraft-world-population';
  if (scene && typeof scene.add === 'function') {
    scene.add(rootGroup);
  }

  const destLayer = new THREE.Group();
  destLayer.name = 'population-destination-layer';
  const stageLayer = new THREE.Group();
  stageLayer.name = 'population-stage-actors';
  const bossLayer = new THREE.Group();
  bossLayer.name = 'population-boss-stage';
  rootGroup.add(destLayer, stageLayer, bossLayer);

  const stageRig = buildStagePodiumResources();
  stageLayer.add(stageRig.leftPodium.group, stageRig.rightPodium.group);
  bossLayer.add(stageRig.bossArena.group);

  const uniqueModelsSeen = new Set();
  const activeActors = new Map();
  const revertTimers = new Map();
  let batchedDecorRoot = null;
  let batchedInstanceCount = 0;
  let activeDestKey = 'island-1';
  let activeChapterId = 'ch01';
  let bootHeroesMounted = false;
  let bootHeroPromise = null;
  let bootHeroRoot = null;
  let bootGuduRoot = null;

  // Monotonically increasing epoch counters to prevent async navigation races (Astra Bug 3)
  let populationEpoch = 0;
  let stageEpoch = 0;
  let bossEpoch = 0;
  let currentPopulatePromise = null;
  let currentPopulateEpoch = 0;
  let currentPopulateDest = '';

  let activeBossState = null;
  let stageMentorCount = 1;
  let disposed = false;

  // Guard optional method aliases on assetManager per v2-master-contract.md
  const probeFn = () => assetManager?.probeManifest?.() ?? Promise.resolve(false);
  const isAvailFn = () => Boolean(assetManager?.isExternalAvailable?.());
  const loadPackFn = packId => (assetManager?.loadPack ?? assetManager?.loadModelPack)?.call(assetManager, packId) ?? Promise.resolve(false);
  const prefetchFn = packId => (assetManager?.prefetchPack ?? assetManager?.loadPack ?? assetManager?.loadModelPack)?.call(assetManager, packId) ?? Promise.resolve(false);
  const instantiateFn = (packId, nodeName, opts) => (assetManager?.instantiateCharacter ?? assetManager?.instantiateActor)?.call(assetManager, packId, nodeName, opts) ?? false;
  const batchDecorFn = (packId, placements) => (assetManager?.createBatchedDecor ?? assetManager?.buildBatchedProps)?.call(assetManager, packId, placements) ?? false;
  const releaseFn = obj => assetManager?.releaseInstance?.(obj);
  const scheduler = assetManager?.scheduler ?? null;

  function releaseCreatedEntry(entryOrObj) {
    if (!entryOrObj) return;
    const root = entryOrObj.isObject3D ? entryOrObj : (entryOrObj.root || null);
    if (entryOrObj.id !== undefined) {
      scheduler?.unregister?.(entryOrObj.id);
    } else if (root) {
      scheduler?.unregister?.(root);
    }
    root?.removeFromParent?.();
    releaseFn(root || entryOrObj);
  }

  function releaseActorById(id) {
    const rec = activeActors.get(id);
    if (!rec) return;
    activeActors.delete(id);
    revertTimers.delete(id);
    scheduler?.unregister?.(rec.entry?.id ?? id);
    rec.entry?.root?.removeFromParent?.();
    releaseFn(rec.entry?.root || rec.entry);
  }

  function sampleGroundY(destKey, x, z) {
    if (destKey === 'island-1') {
      if (typeof world?.terrainHeight === 'function') {
        const y = world.terrainHeight(x, z);
        if (Number.isFinite(y)) return y;
      }
      return 0;
    }
    if (typeof dioramas?.getDioramaStage === 'function') {
      const st = dioramas.getDioramaStage(destKey);
      if (typeof st?.terrainHeight === 'function') {
        const y = st.terrainHeight(x, z);
        if (Number.isFinite(y) && y > -4.5) return y;
      }
      if (Number.isFinite(st?.shipPose?.y)) return st.shipPose.y;
    }
    return 0.28;
  }

  function clearActorLayer(layerTag) {
    for (const [id, rec] of [...activeActors.entries()]) {
      if (layerTag && rec.layerTag !== layerTag) continue;
      releaseActorById(id);
    }
  }

  function clearDestinationPopulation() {
    clearActorLayer('dest');
    clearActorLayer('stage');
    stageRig.leftPodium.group.visible = false;
    stageRig.rightPodium.group.visible = false;
    if (batchedDecorRoot) {
      const prevBatch = batchedDecorRoot;
      batchedDecorRoot = null;
      batchedInstanceCount = 0;
      prevBatch.removeFromParent?.();
      releaseFn(prevBatch);
    } else {
      batchedInstanceCount = 0;
    }
  }

  function clearBossActor() {
    clearActorLayer('boss');
    activeBossState = null;
    stageRig.bossArena.group.visible = false;
  }

  function clearDestination() {
    populationEpoch += 1;
    stageEpoch += 1;
    bossEpoch += 1;
    currentPopulatePromise = null;
    clearDestinationPopulation();
    clearBossActor();
  }

  function resolveIdleClipForBehavior(clips, behavior, preferClip) {
    if (preferClip) {
      const exact = pickBestClip(clips, [preferClip]);
      if (exact) return exact;
    }
    if (behavior === 'patrol') return pickBestClip(clips, GESTURE_CLIP_CANDIDATES.walk);
    if (behavior === 'orbitSky') return pickBestClip(clips, GESTURE_CLIP_CANDIDATES.fly);
    if (behavior === 'swimLoop') return pickBestClip(clips, GESTURE_CLIP_CANDIDATES.swim);
    if (behavior === 'work') return pickBestClip(clips, GESTURE_CLIP_CANDIDATES.work);
    if (behavior === 'graze') return pickBestClip(clips, GESTURE_CLIP_CANDIDATES.graze);
    if (behavior === 'sleep') return pickBestClip(clips, GESTURE_CLIP_CANDIDATES.sleep);
    return pickBestClip(clips, GESTURE_CLIP_CANDIDATES.idle);
  }

  function spawnManagedActor({
    id,
    model,
    speakerId,
    parentGroup,
    layerTag = 'dest',
    position = [0, 0, 0],
    yaw = 0,
    scale,
    targetHeight = null,
    maxWidth = null,
    alignFeet = true,
    role = 'character',
    behavior = 'idle',
    preferClip = null,
    patrolFrom = null,
    patrolTo = null,
    speed = 1.2,
    center = null,
    radius = 10,
    phase = 0,
    expectedEpoch = populationEpoch,
  }) {
    if (disposed || expectedEpoch !== populationEpoch) return null;
    const packId = MODEL_TO_PACK[model];
    if (!packId) return null;

    // Deduplicate actors by ID before adding (release any previous instance cleanly)
    if (activeActors.has(id)) {
      releaseActorById(id);
    }

    const isStageOrBoss = layerTag === 'stage' || layerTag === 'boss';
    const actorWarmth = isStageOrBoss ? 0.90 : 0.72;
    const baseRatio = scale ?? MODEL_DEFAULT_SCALE[model] ?? [1, 1, 1];
    const entry = instantiateFn(packId, model, {
      id,
      speakerId: speakerId || model,
      role,
      warmth: actorWarmth,
      position: [0, 0, 0],
      yaw: 0,
      scale: baseRatio,
      enableMirrorLayer: activeDestKey === 'island-1' && layerTag === 'dest',
      boundsPad: 0.55,
      register: false,
    });
    if (!entry || !entry.root) return null;

    if (disposed || expectedEpoch !== populationEpoch) {
      releaseCreatedEntry(entry);
      return null;
    }

    if (!entry.root.userData?.tcToonAdapted) {
      adaptGlbToStorybookToon(entry.root, {
        role,
        warmth: actorWarmth,
        enableMirrorLayer: activeDestKey === 'island-1' && layerTag === 'dest',
        boundsPad: 0.55,
      });
      entry.root.userData.tcToonAdapted = true;
    }

    if (isStageOrBoss) {
      entry.root.traverse(mesh => {
        if (!mesh.isMesh || !mesh.material) return;
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const mat of mats) {
          if (!mat) continue;
          if (!mat.emissive || !(mat.emissiveIntensity >= 0.08)) {
            if (mat.emissive) mat.emissive.setHex(0x261a10);
            else mat.emissive = new THREE.Color(0x261a10);
            mat.emissiveIntensity = 0.16;
          }
        }
      });
    }

    const shouldAlignFeet = alignFeet && behavior !== 'orbitSky' && behavior !== 'swimLoop';
    const { scaleVec, footOffsetY } = measureAndNormalizeActor(entry.root, model, {
      baseRatio,
      targetHeight,
      maxWidth,
      alignFeet: shouldAlignFeet,
    });

    const groundedPos = [
      position[0],
      position[1] + footOffsetY,
      position[2],
    ];
    entry.root.position.fromArray(groundedPos);
    entry.root.rotation.set(0, yaw, 0);
    entry.root.updateMatrixWorld(true);

    const idleClip = resolveIdleClipForBehavior(entry.clips, behavior, preferClip);
    entry.idleClip = idleClip;
    entry.speakerId = speakerId || model;
    parentGroup.add(entry.root);
    entry.root.updateMatrixWorld(true);
    scheduler?.register?.(entry);
    uniqueModelsSeen.add(model);

    const record = {
      id,
      model,
      speakerId: entry.speakerId,
      parentGroup,
      layerTag,
      entry,
      idleClip,
      behavior,
      footOffsetY,
      basePos: new THREE.Vector3().fromArray(groundedPos),
      baseScale: scaleVec,
      baseYaw: yaw,
      patrolFrom: patrolFrom ? new THREE.Vector3(patrolFrom[0], patrolFrom[1] + footOffsetY, patrolFrom[2]) : null,
      patrolTo: patrolTo ? new THREE.Vector3(patrolTo[0], patrolTo[1] + footOffsetY, patrolTo[2]) : null,
      patrolT: (phase % 1 + 1) % 1,
      patrolDir: 1,
      speed,
      center: center ? new THREE.Vector3().fromArray(center) : null,
      radius,
      phase,
    };
    activeActors.set(id, record);
    return record;
  }

  // --------------------------------------------------------------------------
  // 1. Boot Heroes (Rigged 23-Bone Boy Xing Suo Unobstructed on Bridge + Real Gudu Teardrop)
  // --------------------------------------------------------------------------
  async function initBootHeroes() {
    if (disposed) return false;
    if (bootHeroesMounted) return true;
    if (bootHeroPromise) return bootHeroPromise;

    bootHeroPromise = (async () => {
      const hasExternal = await probeFn();
      if (!hasExternal || disposed) return false;
      const gltf = await loadPackFn('tier1-heroes');
      if (!gltf || disposed) return false;

      // A. Instantiate refined 23-bone Boy Xing Suo at [0.96, 0.96, 0.96] on elevated prow platform
      const heroEntry = instantiateFn('tier1-heroes', 'xing_suo', {
        id: 'bridge_xing_suo',
        speakerId: 'xing_suo',
        role: 'character',
        scale: [0.96, 0.96, 0.96],
        enableMirrorLayer: true,
        boundsPad: 0.55,
        register: false,
      });

      if (disposed) {
        releaseCreatedEntry(heroEntry);
        return false;
      }

      if (heroEntry && heroEntry.root && typeof castle?.mountExternalHeroRig === 'function') {
        adaptGlbToStorybookToon(heroEntry.root, {
          role: 'character',
          enableMirrorLayer: true,
          boundsPad: 0.55,
        });
        heroEntry.root.userData.tcToonAdapted = true;
        heroEntry.root.updateMatrixWorld(true);

        const mixer = heroEntry.mixer || new THREE.AnimationMixer(heroEntry.root);
        const clipMap = new Map((heroEntry.clips || []).map(c => [c.name, c]));
        let currentAction = null;
        let revertPoseClock = 0;
        const headBone = heroEntry.root.getObjectByName('head');

        function playHeroClip(clipName, { once = false, fade = 0.18 } = {}) {
          const clip = clipMap.get(clipName) || [...clipMap.values()][0];
          if (!clip) return;
          const nextAction = mixer.clipAction(clip);
          if (currentAction && currentAction !== nextAction) {
            currentAction.fadeOut(fade);
          }
          nextAction.reset();
          nextAction.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, once ? 1 : Infinity);
          nextAction.clampWhenFinished = once;
          nextAction.fadeIn(fade).play();
          currentAction = nextAction;
          revertPoseClock = once ? Math.max(1.2, clip.duration || 1.6) : 0;
        }

        const defaultIdle = pickBestClip(heroEntry.clips, ['Idle_A', 'Idle']) || 'Idle_A';
        playHeroClip(defaultIdle, { once: false, fade: 0 });

        const poseToClip = {
          idle: [defaultIdle, false],
          wave: ['Waving', true],
          greet: ['Waving', true],
          cheer: ['Cheering', true],
          point: ['Interact', true],
          interact: ['Interact', true],
          explain: ['Interact', true],
          talk: ['Interact', true],
          hammer: ['Hammering', true],
          cast: ['Spellcast_Raise', true],
          walk: ['Walking_A', false],
          run: ['Running_A', false],
          hit: ['Hit_A', true],
        };

        const mounted = castle.mountExternalHeroRig({
          root: heroEntry.root,
          setPose(poseName = 'idle') {
            const [targetName, isOnce] = poseToClip[poseName] || poseToClip.idle;
            const resolved = pickBestClip(heroEntry.clips, [targetName, defaultIdle]);
            if (resolved) playHeroClip(resolved, { once: isOnce });
          },
          playClip(clipName) {
            const resolved = pickBestClip(heroEntry.clips, [clipName, defaultIdle]);
            if (resolved) playHeroClip(resolved, { once: resolved !== defaultIdle });
          },
          setVoiceOpen() {},
          update(dt, time, _lift, voiceOpen = 0) {
            const numDt = Number(dt);
            const safeDt = clamp(Number.isFinite(numDt) ? numDt : 0.016, 0, 0.1);
            if (safeDt > 0) {
              mixer.update(safeDt);
              if (revertPoseClock > 0) {
                revertPoseClock -= safeDt;
                if (revertPoseClock <= 0) {
                  playHeroClip(defaultIdle, { once: false, fade: 0.24 });
                }
              }
            }
            if (headBone && voiceOpen > 0.02) {
              headBone.rotation.x += voiceOpen * 0.08 * Math.sin(time * 14.0);
            }
          },
        });
        if (mounted) {
          bootHeroesMounted = true;
          bootHeroRoot = heroEntry.root;
          uniqueModelsSeen.add('xing_suo');
          scene?.userData?.tcPrepareSet?.([heroEntry.root]);
        } else {
          releaseCreatedEntry(heroEntry);
        }
      } else if (heroEntry) {
        releaseCreatedEntry(heroEntry);
      }

      // B. Physically instantiate & mount gudu_teardrop inside Gudu's hearth inner ember slot
      if (typeof castle?.mountExternalGuduMesh === 'function') {
        const guduEntry = instantiateFn('tier1-heroes', 'gudu_teardrop', {
          id: 'hearth_gudu_teardrop',
          speakerId: 'gudu',
          role: 'character',
          scale: [1, 1, 1],
          enableMirrorLayer: true,
          boundsPad: 0.35,
          register: false,
        });
        if (disposed) {
          releaseCreatedEntry(guduEntry);
          return false;
        }
        if (guduEntry && guduEntry.root) {
          const guduMixer = guduEntry.mixer || new THREE.AnimationMixer(guduEntry.root);
          const guduIdleName = pickBestClip(guduEntry.clips, ['Idle_A', 'Idle']);
          const guduIdleClip = (guduEntry.clips || []).find(c => c.name === guduIdleName) || guduEntry.clips?.[0];
          if (guduIdleClip) {
            guduMixer.clipAction(guduIdleClip).play();
          }
          const mountedGudu = castle.mountExternalGuduMesh({
            root: guduEntry.root,
            update(dt) {
              const safeDt = clamp(Number.isFinite(Number(dt)) ? Number(dt) : 0.016, 0, 0.1);
              if (safeDt > 0) guduMixer.update(safeDt);
            },
          });
          if (mountedGudu) {
            bootGuduRoot = guduEntry.root;
            uniqueModelsSeen.add('gudu_teardrop');
            scene?.userData?.tcPrepareSet?.([guduEntry.root]);
          } else {
            releaseCreatedEntry(guduEntry);
          }
        }
      }

      // Warm-prefetch world packs in background without blocking boot
      Promise.allSettled([
        prefetchFn('pack-mentors-royals'),
        prefetchFn('pack-companions-wildlife'),
        prefetchFn('pack-world-props'),
      ]);

      return bootHeroesMounted;
    })().finally(() => {
      bootHeroPromise = null;
    });

    return bootHeroPromise;
  }

  // --------------------------------------------------------------------------
  // 2. Populate Destination (8 Islands / 12 Chapters Bustling 10x World)
  // --------------------------------------------------------------------------
  async function populateDestination(destKey = 'island-1', chapterId = activeChapterId) {
    if (disposed) return false;
    const targetDest = Object.hasOwn(DESTINATION_LAYOUTS, destKey) ? destKey : 'island-1';
    activeDestKey = targetDest;
    if (chapterId && Object.hasOwn(CHAPTER_CAST, chapterId)) {
      activeChapterId = chapterId;
    }

    const myEpoch = ++populationEpoch;
    clearDestinationPopulation();

    const runPromise = (async () => {
      const probed = await probeFn();
      if (!probed || disposed || myEpoch !== populationEpoch) return false;

      if (!bootHeroesMounted) {
        initBootHeroes();
      }

      const [mentorsOk, animalsOk, propsOk] = await Promise.all([
        loadPackFn('pack-mentors-royals'),
        loadPackFn('pack-companions-wildlife'),
        loadPackFn('pack-world-props'),
      ]);
      if (disposed || myEpoch !== populationEpoch) return false;

      const layout = DESTINATION_LAYOUTS[targetDest];

      // A. Build BatchedMesh medieval fantasy village, harbor, royal hall & nature props
      if (propsOk && Array.isArray(layout.props) && layout.props.length > 0) {
        const placements = layout.props.map(p => {
          const gy = Number.isFinite(p.fixedY) ? p.fixedY : sampleGroundY(targetDest, p.pos[0], p.pos[1]);
          return {
            nodeName: p.name,
            position: [p.pos[0], gy + (p.yOffset || 0), p.pos[1]],
            yaw: p.yaw || 0,
            scale: p.scale || 1.0,
            enableMirrorLayer: targetDest === 'island-1',
          };
        });
        const batched = batchDecorFn('pack-world-props', placements);
        if (disposed || myEpoch !== populationEpoch) {
          if (batched) releaseCreatedEntry(batched);
          return false;
        }
        if (batched && batched.isObject3D) {
          for (const p of layout.props) uniqueModelsSeen.add(p.name);
          batched.name = `batched-props-${targetDest}`;
          destLayer.add(batched);
          batchedDecorRoot = batched;
          batchedInstanceCount = placements.length;
        }
      }

      // B. Spawn animated multi-race mentors, royals, villagers, talking companions, soaring birds & normalized wildlife
      if ((mentorsOk || animalsOk) && Array.isArray(layout.actors)) {
        for (const spec of layout.actors) {
          if (disposed || myEpoch !== populationEpoch) return false;
          const pack = MODEL_TO_PACK[spec.model];
          if (pack === 'pack-mentors-royals' && !mentorsOk) continue;
          if (pack === 'pack-companions-wildlife' && !animalsOk) continue;

          if (spec.behavior === 'orbitSky' || spec.behavior === 'swimLoop') {
            const rawC = spec.center || [0, 15.5, 0];
            const safeCenter = spec.behavior === 'orbitSky'
              ? [rawC[0], Math.max(13.8, rawC[1]), rawC[2]]
              : rawC;
            const safeRadius = spec.behavior === 'orbitSky'
              ? Math.max(18.5, spec.radius || 19.5)
              : (spec.radius || 4.0);
            spawnManagedActor({
              id: spec.id,
              model: spec.model,
              speakerId: spec.speakerId,
              parentGroup: destLayer,
              layerTag: 'dest',
              position: [safeCenter[0] + safeRadius, safeCenter[1], safeCenter[2]],
              yaw: 0,
              alignFeet: false,
              behavior: spec.behavior,
              center: safeCenter,
              radius: safeRadius,
              speed: spec.speed || 0.32,
              phase: spec.phase || 0,
              expectedEpoch: myEpoch,
            });
          } else {
            const gx = spec.pos[0];
            const gz = spec.pos[1];
            const gy = sampleGroundY(targetDest, gx, gz) + (spec.yOffset || 0);
            const patrolToVec = spec.patrolTo
              ? [spec.patrolTo[0], sampleGroundY(targetDest, spec.patrolTo[0], spec.patrolTo[1]) + (spec.yOffset || 0), spec.patrolTo[1]]
              : null;
            spawnManagedActor({
              id: spec.id,
              model: spec.model,
              speakerId: spec.speakerId,
              parentGroup: destLayer,
              layerTag: 'dest',
              position: [gx, gy, gz],
              yaw: spec.yaw || 0,
              targetHeight: spec.targetHeight ?? WORLD_TARGET_HEIGHT[spec.model] ?? null,
              behavior: spec.behavior || 'idle',
              preferClip: spec.preferClip || null,
              patrolFrom: patrolToVec ? [gx, gy, gz] : null,
              patrolTo: patrolToVec,
              speed: spec.speed || 1.25,
              phase: Math.abs(gx * 0.37 + gz * 0.23) % 1,
              expectedEpoch: myEpoch,
            });
          }
        }
      }

      scene?.userData?.tcPrepareSet?.([destLayer]);
      prefetchFn('pack-bosses-12');
      return true;
    })();

    currentPopulateEpoch = myEpoch;
    currentPopulateDest = targetDest;
    currentPopulatePromise = runPromise;
    return runPromise;
  }

  // --------------------------------------------------------------------------
  // 3. Spawn Stage Co-Star Actors for Chapter (ch01..ch12 Flanking Podiums)
  // --------------------------------------------------------------------------
  async function spawnStageActors(chapterSpec = {}) {
    if (disposed) return false;
    const chId = typeof chapterSpec === 'string'
      ? chapterSpec
      : (chapterSpec?.chapterId || chapterSpec?.id || activeChapterId || 'ch01');
    const cast = CHAPTER_CAST[chId] || CHAPTER_CAST.ch01;
    activeChapterId = chId;

    const targetDest = chapterSpec?.destKey || cast.dest || activeDestKey;
    let myEpoch = populationEpoch;

    if (targetDest !== activeDestKey) {
      await populateDestination(targetDest, chId);
      myEpoch = populationEpoch;
    } else if (currentPopulatePromise && currentPopulateDest === targetDest && currentPopulateEpoch === myEpoch) {
      await currentPopulatePromise;
    } else if (batchedInstanceCount === 0 && activeActors.size === 0) {
      await populateDestination(targetDest, chId);
      myEpoch = populationEpoch;
    }

    if (disposed || myEpoch !== populationEpoch) return false;
    const myStageEpoch = ++stageEpoch;

    const probed = await probeFn();
    if (!probed || disposed || myEpoch !== populationEpoch || myStageEpoch !== stageEpoch || !isAvailFn()) {
      return false;
    }

    const mentorList = Array.isArray(chapterSpec?.mentorModels)
      ? chapterSpec.mentorModels
      : (chapterSpec?.mentorModel ? [chapterSpec.mentorModel] : (cast.mentors || [cast.mentor]));
    const companionModel = chapterSpec?.companionModel || cast.companion;

    const requiredPacks = new Set(['pack-mentors-royals', 'pack-companions-wildlife']);
    for (const m of [...mentorList, companionModel]) {
      const pk = MODEL_TO_PACK[m];
      if (pk) requiredPacks.add(pk);
    }

    const packResults = await Promise.all([...requiredPacks].map(pk => loadPackFn(pk)));
    if (disposed || myEpoch !== populationEpoch || myStageEpoch !== stageEpoch) return false;
    if (packResults.every(r => !r)) return false;

    clearActorLayer('stage');
    stageMentorCount = mentorList.length;
    stageRig.leftPodium.pedestal.scale.set(mentorList.length > 1 ? 1.46 : 1.0, 1.0, mentorList.length > 1 ? 1.18 : 1.0);
    stageRig.rightPodium.pedestal.scale.set(0.92, 1.0, 0.92);

    let primaryMentorRec = null;
    mentorList.forEach((mModel, idx) => {
      const duoOffset = mentorList.length > 1 ? (idx === 0 ? -0.58 : 0.58) : 0;
      const duoZ = mentorList.length > 1 ? (idx === 0 ? 0.06 : -0.05) : 0;
      const duoHeight = mentorList.length > 1
        ? Math.min(1.74, STAGE_MENTOR_HEIGHT[mModel] ?? 1.72)
        : (STAGE_MENTOR_HEIGHT[mModel] ?? 1.80);
      const rec = spawnManagedActor({
        id: `stage_mentor_${chId}_${idx}`,
        model: mModel,
        speakerId: mModel,
        parentGroup: stageRig.leftPodium.actorMount,
        layerTag: 'stage',
        position: [duoOffset, 0, duoZ],
        yaw: mentorList.length > 1 ? (idx === 0 ? 0.52 : 0.34) : 0.48,
        targetHeight: duoHeight,
        maxWidth: mentorList.length > 1 ? 1.35 : 1.95,
        behavior: 'idle',
        expectedEpoch: myEpoch,
      });
      if (idx === 0) primaryMentorRec = rec;
    });

    const compHeight = cast.companionHeight ?? STAGE_COMPANION_HEIGHT[companionModel] ?? 1.42;
    spawnManagedActor({
      id: `stage_companion_${chId}`,
      model: companionModel,
      speakerId: companionModel,
      parentGroup: stageRig.rightPodium.actorMount,
      layerTag: 'stage',
      position: [0, 0, 0],
      yaw: -0.48,
      targetHeight: compHeight,
      maxWidth: 1.65,
      behavior: 'idle',
      expectedEpoch: myEpoch,
    });

    if (primaryMentorRec) {
      triggerSpeakerGesture(primaryMentorRec.model, 'greet');
    }
    scene?.userData?.tcPrepareSet?.([stageLayer]);
    return true;
  }

  // --------------------------------------------------------------------------
  // 4. 12 Real 3D GLB Chapter Bosses Dynamic Spawning & Wave State Machine
  // --------------------------------------------------------------------------
  async function setActiveBossActor(bossId, state = 'idle') {
    if (disposed) return false;
    const myEpoch = populationEpoch;
    const myBossEpoch = ++bossEpoch;

    if (!bossId || state === null || state === 'hidden' || state === 'clear') {
      clearBossActor();
      return true;
    }
    if (typeof state === 'object' && state && state.active === false && !state.defeated) {
      clearBossActor();
      return true;
    }

    const stateName = typeof state === 'string'
      ? state
      : (state?.defeated ? 'defeat' : (state?.phase || state?.state || (state?.waveIndex > 1 ? 'hit' : 'intro')));
    const resolvedModel = BOSS_ALIAS_MAP[bossId] || BOSS_ALIAS_MAP[activeChapterId] || 'boss_ch01_red_imp';

    const probed = await probeFn();
    if (!probed || disposed || myEpoch !== populationEpoch || myBossEpoch !== bossEpoch) return false;

    const ok = await loadPackFn('pack-bosses-12');
    if (!ok || disposed || myEpoch !== populationEpoch || myBossEpoch !== bossEpoch) return false;

    let bossRec = activeActors.get('active_chapter_boss');
    if (!bossRec || bossRec.model !== resolvedModel) {
      clearActorLayer('boss');
      const targetH = BOSS_TARGET_HEIGHT[resolvedModel] ?? 2.08;
      bossRec = spawnManagedActor({
        id: 'active_chapter_boss',
        model: resolvedModel,
        speakerId: resolvedModel,
        parentGroup: stageRig.bossArena.actorMount,
        layerTag: 'boss',
        position: [0, 0.08, 0],
        yaw: 0,
        targetHeight: targetH,
        maxWidth: 3.15,
        role: 'boss',
        behavior: 'boss',
        expectedEpoch: myEpoch,
      });
      if (disposed || myEpoch !== populationEpoch || myBossEpoch !== bossEpoch) {
        if (bossRec) releaseActorById(bossRec.id);
        return false;
      }
      if (bossRec) {
        activeBossState = {
          model: resolvedModel,
          mode: stateName,
          appearT: 0,
          recoilT: 0,
          defeatT: 0,
        };
        stageRig.bossArena.group.visible = true;
        scene?.userData?.tcPrepareSet?.([bossLayer]);
      }
    }

    if (!bossRec || !activeBossState) return false;
    stageRig.bossArena.group.visible = true;
    activeBossState.mode = stateName;

    if (stateName === 'intro' || stateName === 'taunt' || stateName === 'attack') {
      const clip = pickBestClip(bossRec.entry.clips, GESTURE_CLIP_CANDIDATES.taunt);
      if (clip) {
        scheduler?.triggerAction?.(bossRec.id, clip, { loop: false, fade: 0.16 });
        revertTimers.set(bossRec.id, 1.85);
      }
    } else if (stateName === 'hit') {
      activeBossState.recoilT = 1.0;
      const clip = pickBestClip(bossRec.entry.clips, GESTURE_CLIP_CANDIDATES.hit);
      if (clip) {
        scheduler?.triggerAction?.(bossRec.id, clip, { loop: false, fade: 0.10 });
        revertTimers.set(bossRec.id, 1.25);
      }
    } else if (stateName === 'defeat') {
      activeBossState.defeatT = 0.001;
      const clip = pickBestClip(bossRec.entry.clips, GESTURE_CLIP_CANDIDATES.defeat);
      if (clip) {
        scheduler?.triggerAction?.(bossRec.id, clip, { loop: false, clampWhenFinished: true, fade: 0.18 });
      }
    } else if (bossRec.idleClip) {
      scheduler?.triggerAction?.(bossRec.id, bossRec.idleClip, { loop: true, fade: 0.22 });
    }
    return true;
  }

  // --------------------------------------------------------------------------
  // 5. Expressive Speaker Gestures & Real-Time Voice Lip-Sync Forwarding
  // --------------------------------------------------------------------------
  function resolveSpeakerKey(speakerId) {
    if (!speakerId) return '';
    const norm = String(speakerId).trim().toLowerCase();
    if (norm === 'boss' && activeBossState?.model) return activeBossState.model;
    return SPEAKER_ALIASES[norm] || BOSS_ALIAS_MAP[norm] || norm;
  }

  function triggerSpeakerGesture(speakerId, gesture = 'explain') {
    if (disposed || !speakerId) return false;
    const key = resolveSpeakerKey(speakerId);
    const gNorm = String(gesture || 'explain').trim().toLowerCase();
    let handled = false;

    if (key === 'gudu') {
      const guduPoseMap = {
        greet: 'greet', wave: 'greet', cheer: 'cheer', happy: 'cheer',
        explain: 'explain', talk: 'explain', point: 'point', interact: 'point', think: 'think', idle: 'idle',
      };
      castle?.setGuduTutorPose?.(guduPoseMap[gNorm] || 'explain');
      if (gNorm === 'cheer') castle?.setGuduMood?.('happy');
      else if (gNorm === 'hit') castle?.setGuduMood?.('hiccup');
      handled = true;
    }

    if (key === 'xing_suo') {
      castle?.setNavigatorPose?.(gNorm);
      handled = true;
    }

    const keysToMatch = new Set([key]);
    if (key === 'crystal_twin_alpha') keysToMatch.add('crystal_twin_beta');
    if (key === 'king_otto' && (activeChapterId === 'ch03' || activeChapterId === 'ch09')) keysToMatch.add('queen_celine');
    if (key === 'queen_celine' && (activeChapterId === 'ch03' || activeChapterId === 'ch09')) keysToMatch.add('king_otto');

    const candidates = GESTURE_CLIP_CANDIDATES[gNorm] || GESTURE_CLIP_CANDIDATES.explain;
    for (const rec of activeActors.values()) {
      if (!keysToMatch.has(rec.speakerId) && !keysToMatch.has(rec.model) && !keysToMatch.has(rec.id)) continue;
      const clip = pickBestClip(rec.entry.clips, candidates);
      if (clip) {
        const isIdle = clip === rec.idleClip || gNorm === 'idle';
        scheduler?.triggerAction?.(rec.id, clip, { loop: isIdle ? undefined : false, fade: 0.16 });
        if (!isIdle) {
          revertTimers.set(rec.id, 1.9);
        }
        handled = true;
      }
    }
    return handled;
  }

  function setVoiceMouth(speakerId, open01 = 0) {
    if (disposed) return false;
    const val = clamp(Number(open01) || 0, 0, 1);
    if (!speakerId) {
      castle?.setGuduVoiceOpen?.(0);
      castle?.setNavigatorVoiceOpen?.(0);
      return false;
    }
    const key = resolveSpeakerKey(speakerId);
    let matched = false;
    if (key === 'gudu') {
      castle?.setGuduVoiceOpen?.(val);
      matched = true;
    } else if (key === 'xing_suo') {
      castle?.setNavigatorVoiceOpen?.(val);
      matched = true;
    }
    if (scheduler?.setVoiceEnvelope?.(key, val)) {
      matched = true;
    }
    return matched;
  }

  // --------------------------------------------------------------------------
  // 6. Camera-Relative Co-Star & Boss Arena Staging + Per-Frame Crowd Update
  // --------------------------------------------------------------------------
  let simClock = 0;
  let autoRequestedChapter = '';
  let autoRequestedBossKey = '';
  const camWorldPos = new THREE.Vector3();
  const camFwd3D = new THREE.Vector3();
  const camFwdXZ = new THREE.Vector3();
  const camRightXZ = new THREE.Vector3();
  const stageFocal = new THREE.Vector3();
  const bossFocal = new THREE.Vector3();

  function resolveCampaignState(campaignSnap) {
    const snap = campaignSnap || (typeof globalThis !== 'undefined' ? globalThis.__tcCampaignTest?.getSnapshot?.() : null);
    if (!snap || typeof snap !== 'object') return { active: false, snap: null };
    if (typeof snap.active === 'boolean') {
      return { active: snap.active, snap };
    }
    const bodyActive = typeof document !== 'undefined'
      ? Boolean(document.body?.classList?.contains('tc-campaign-active'))
      : true;
    return {
      active: Boolean(snap.visible === true && (campaignSnap ? true : bodyActive)),
      snap,
    };
  }

  function updateCameraStageTransforms(camera, campaignInfo) {
    const { active, snap } = campaignInfo;
    if (!camera || typeof camera.getWorldDirection !== 'function') {
      stageRig.leftPodium.group.visible = false;
      stageRig.rightPodium.group.visible = false;
      if (!active) stageRig.bossArena.group.visible = Boolean(activeBossState);
      return;
    }

    camera.updateMatrixWorld(true);
    camWorldPos.setFromMatrixPosition(camera.matrixWorld);
    camera.getWorldDirection(camFwd3D);
    if (camFwd3D.lengthSq() < 1e-6) camFwd3D.set(0, -0.2, -1);
    camFwd3D.normalize();

    camFwdXZ.set(camFwd3D.x, 0, camFwd3D.z);
    if (camFwdXZ.lengthSq() < 1e-6) camFwdXZ.set(0, 0, -1);
    camFwdXZ.normalize();
    // Horizontal camera-right basis: fwdXZ x worldUp(0,1,0) = (-fz, 0, fx)
    camRightXZ.set(-camFwdXZ.z, 0, camFwdXZ.x).normalize();

    if (active && snap) {
      const chId = snap.chapterId || activeChapterId;
      const beat = snap.beat || 'mentor_intro';
      const cast = CHAPTER_CAST[chId] || CHAPTER_CAST.ch01;

      // Ensure co-star actors match active campaign chapter if jumped directly
      const hasStageMentor = activeActors.has(`stage_mentor_${chId}_0`);
      if (!hasStageMentor && autoRequestedChapter !== chId) {
        autoRequestedChapter = chId;
        spawnStageActors({ chapterId: chId, destKey: snap.destKey || cast.dest });
      }
      if (beat === 'boss_duel') {
        const expectedBoss = BOSS_ALIAS_MAP[chId] || cast.boss;
        const bossKey = `${chId}:${expectedBoss}`;
        if (!activeBossState && autoRequestedBossKey !== bossKey) {
          autoRequestedBossKey = bossKey;
          setActiveBossActor(expectedBoss, { active: true, waveIndex: snap.bossState?.waveIndex || 1 });
        }
      } else {
        autoRequestedBossKey = '';
      }

      const aspect = Number.isFinite(camera.aspect) && camera.aspect > 0.1 ? camera.aspect : 1.778;
      const fovRad = THREE.MathUtils.degToRad(Number.isFinite(camera.fov) ? camera.fov : 50);
      const isNarrowPortrait = aspect < 0.95;

      // Co-Star Flanking Side-Podiums (dist ~ 8.8m, ~ -3.0m left & +3.0m right on desktop; aspect-responsive on portrait)
      const coStarDist = isNarrowPortrait ? 9.3 : 8.8;
      const halfWidthAtDist = coStarDist * Math.tan(fovRad * 0.5) * aspect;
      const baseSideOffset = stageMentorCount > 1 ? 3.10 : 3.00;
      const sideOffset = isNarrowPortrait
        ? clamp(halfWidthAtDist * 0.62, 1.18, 2.45)
        : clamp(baseSideOffset, 2.35, Math.max(2.45, halfWidthAtDist * 0.72));
      const podiumBaseY = isNarrowPortrait ? 0.36 : -0.92;
      const floatL = Math.sin(simClock * 1.85) * 0.055;
      const floatR = Math.sin(simClock * 1.85 + 1.6) * 0.055;

      stageFocal.copy(camWorldPos).addScaledVector(camFwd3D, coStarDist);

      const showCoStars = !isNarrowPortrait
        && ['mentor_intro', 'companion_brief', 'stage_play', 'mentor_debrief', 'chapter_clear'].includes(beat);
      stageRig.leftPodium.group.visible = showCoStars;
      stageRig.rightPodium.group.visible = showCoStars;

      if (showCoStars) {
        const lx = stageFocal.x - camRightXZ.x * sideOffset;
        const ly = stageFocal.y + podiumBaseY + floatL;
        const lz = stageFocal.z - camRightXZ.z * sideOffset;
        stageRig.leftPodium.group.position.set(lx, ly, lz);
        stageRig.leftPodium.group.rotation.set(0, Math.atan2(camWorldPos.x - lx, camWorldPos.z - lz), 0);
        stageRig.leftPodium.group.updateMatrixWorld(true);

        const rx = stageFocal.x + camRightXZ.x * sideOffset;
        const ry = stageFocal.y + podiumBaseY + floatR;
        const rz = stageFocal.z + camRightXZ.z * sideOffset;
        stageRig.rightPodium.group.position.set(rx, ry, rz);
        stageRig.rightPodium.group.rotation.set(0, Math.atan2(camWorldPos.x - rx, camWorldPos.z - rz), 0);
        stageRig.rightPodium.group.updateMatrixWorld(true);
      }

      // Real 3D GLB Boss Arena Centerpiece (dead-center at dist ~ 8.2m slightly above open brass ring)
      const showBoss = (beat === 'boss_duel' || (beat === 'chapter_clear' && activeBossState?.defeatT > 0 && activeBossState.defeatT < 1))
        && Boolean(activeBossState);
      stageRig.bossArena.group.visible = showBoss;
      if (showBoss) {
        const bossDist = isNarrowPortrait ? 8.6 : 8.2;
        bossFocal.copy(camWorldPos).addScaledVector(camFwd3D, bossDist);
        const bossRingY = bossFocal.y + (isNarrowPortrait ? -0.68 : -0.98);
        stageRig.bossArena.group.position.set(bossFocal.x, bossRingY, bossFocal.z);
        stageRig.bossArena.group.rotation.set(
          0,
          Math.atan2(camWorldPos.x - bossFocal.x, camWorldPos.z - bossFocal.z),
          0
        );
        stageRig.bossArena.ringWrap.rotation.y = simClock * 0.45;
        stageRig.bossArena.group.updateMatrixWorld(true);
      }
    } else {
      autoRequestedChapter = '';
      autoRequestedBossKey = '';
      stageRig.leftPodium.group.visible = false;
      stageRig.rightPodium.group.visible = false;
      if (activeBossState) {
        bossFocal.copy(camWorldPos).addScaledVector(camFwd3D, 8.2);
        stageRig.bossArena.group.visible = true;
        stageRig.bossArena.group.position.set(bossFocal.x, bossFocal.y - 0.96, bossFocal.z);
        stageRig.bossArena.group.rotation.set(
          0,
          Math.atan2(camWorldPos.x - bossFocal.x, camWorldPos.z - bossFocal.z),
          0
        );
        stageRig.bossArena.group.updateMatrixWorld(true);
      } else {
        stageRig.bossArena.group.visible = false;
      }
    }
  }

  function update(dt, camera, shadowAnchor, campaignSnap = null) {
    if (disposed) return;
    const numDt = Number(dt);
    const safeDt = clamp(Number.isFinite(numDt) ? numDt : 0.016, 0, 0.1);
    const campaignInfo = resolveCampaignState(campaignSnap);

    if (safeDt <= 0) {
      updateCameraStageTransforms(camera, campaignInfo);
      scheduler?.update?.(0, camera, shadowAnchor);
      return;
    }
    simClock += safeDt;

    // Revert one-shot speaker gestures cleanly to each actor's natural idle/work loop
    for (const [id, rem] of [...revertTimers.entries()]) {
      const next = rem - safeDt;
      if (next <= 0) {
        revertTimers.delete(id);
        const rec = activeActors.get(id);
        if (rec && rec.idleClip) {
          scheduler?.triggerAction?.(rec.id, rec.idleClip, { fade: 0.24 });
        }
      } else {
        revertTimers.set(id, next);
      }
    }

    // Update patrol paths, high-altitude sky bird orbits (y >= 12.6m, r >= 18m), koi swimming, and Boss motion
    for (const rec of activeActors.values()) {
      const node = rec.entry.root;
      if (!node) continue;

      if (rec.behavior === 'patrol' && rec.patrolFrom && rec.patrolTo) {
        const dist = Math.max(0.5, rec.patrolFrom.distanceTo(rec.patrolTo));
        rec.patrolT += (safeDt * rec.speed / dist) * rec.patrolDir;
        if (rec.patrolT >= 1) {
          rec.patrolT = 1;
          rec.patrolDir = -1;
        } else if (rec.patrolT <= 0) {
          rec.patrolT = 0;
          rec.patrolDir = 1;
        }
        node.position.lerpVectors(rec.patrolFrom, rec.patrolTo, rec.patrolT);
        node.position.y = sampleGroundY(activeDestKey, node.position.x, node.position.z) + rec.footOffsetY;
        const dx = (rec.patrolTo.x - rec.patrolFrom.x) * rec.patrolDir;
        const dz = (rec.patrolTo.z - rec.patrolFrom.z) * rec.patrolDir;
        node.rotation.y = Math.atan2(dx, dz);
      } else if (rec.behavior === 'orbitSky' && rec.center) {
        const ang = simClock * rec.speed + rec.phase;
        const rx = Math.max(18.0, rec.radius);
        const rz = rx * 0.78;
        const x = rec.center.x + Math.cos(ang) * rx;
        const z = rec.center.z + Math.sin(ang) * rz;
        const y = Math.max(12.6, rec.center.y + Math.sin(ang * 2.0 + rec.phase) * 0.72);
        node.position.set(x, y, z);
        const vx = -Math.sin(ang) * rx;
        const vz = Math.cos(ang) * rz;
        node.rotation.y = Math.atan2(vx, vz);
        node.rotation.z = -0.16 * Math.cos(ang);
      } else if (rec.behavior === 'swimLoop' && rec.center) {
        const ang = simClock * rec.speed + rec.phase;
        const x = rec.center.x + Math.cos(ang) * rec.radius;
        const z = rec.center.z + Math.sin(ang * 1.25) * (rec.radius * 0.72);
        node.position.set(x, rec.center.y + Math.sin(simClock * 2.4 + rec.phase) * 0.04, z);
        const vx = -Math.sin(ang) * rec.radius;
        const vz = Math.cos(ang * 1.25) * 1.25 * (rec.radius * 0.72);
        node.rotation.y = Math.atan2(vx, vz);
      } else if (rec.behavior === 'boss' && activeBossState) {
        activeBossState.appearT = Math.min(1, activeBossState.appearT + safeDt * 5.5);
        const pop = activeBossState.appearT < 1
          ? 0.88 + 0.12 * (1 - Math.pow(1 - activeBossState.appearT, 3))
          : 1.0;
        let recoilZ = 0;
        let defeatScale = 1;
        if (activeBossState.recoilT > 0) {
          activeBossState.recoilT = Math.max(0, activeBossState.recoilT - safeDt * 3.6);
          recoilZ = -Math.sin(activeBossState.recoilT * Math.PI) * 0.55;
        }
        if (activeBossState.defeatT > 0) {
          activeBossState.defeatT = Math.min(1, activeBossState.defeatT + safeDt * 1.4);
          defeatScale = lerp(1, 0.68, activeBossState.defeatT);
        }
        const s = pop * defeatScale;
        node.scale.copy(rec.baseScale).multiplyScalar(Math.max(0.05, s));
        node.position.set(
          rec.basePos.x,
          rec.basePos.y + Math.sin(simClock * 2.2) * 0.07,
          rec.basePos.z + recoilZ
        );
        node.rotation.y = Math.sin(simClock * 1.35) * 0.09;
      }
    }

    // Position camera-relative co-star podiums & Boss centerpiece BEFORE crowd frustum check
    updateCameraStageTransforms(camera, campaignInfo);
    scheduler?.update?.(safeDt, camera, shadowAnchor);
  }

  function getRichnessStats() {
    const loaded = assetManager?.getLoadedStats?.() || {};
    const sched = scheduler?.getStats?.() || {};
    const totalCatalog = Math.max(uniqueModelsSeen.size, loaded.manifestUniqueModels || 0);
    const bootCount = (bootHeroesMounted ? 1 : 0) + (bootGuduRoot ? 1 : 0);
    return {
      uniqueModels: totalCatalog,
      totalUniqueModels: totalCatalog,
      uniqueModelsLoaded: uniqueModelsSeen.size,
      externalAvailable: Boolean(loaded.available),
      activeAnimatedActors: activeActors.size + bootCount,
      batchedPropInstances: batchedInstanceCount,
      destination: activeDestKey,
      chapterId: activeChapterId,
      bootHeroesMounted,
      guduTeardropMounted: Boolean(bootGuduRoot),
      activeBossModel: activeBossState?.model || null,
      populationEpoch,
      packsLoaded: loaded.loadedPacks ?? 0,
      scheduler: sched,
    };
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    populationEpoch += 1;
    stageEpoch += 1;
    bossEpoch += 1;
    currentPopulatePromise = null;
    clearDestinationPopulation();
    clearBossActor();
    if (bootHeroesMounted || bootHeroRoot) {
      castle?.mountExternalHeroRig?.(null);
      if (bootHeroRoot) releaseFn(bootHeroRoot);
      bootHeroRoot = null;
      bootHeroesMounted = false;
    }
    if (bootGuduRoot) {
      castle?.mountExternalGuduMesh?.(null);
      releaseFn(bootGuduRoot);
      bootGuduRoot = null;
    }
    stageRig.dispose();
    rootGroup.removeFromParent();
  }

  return {
    initBootHeroes,
    populateDestination,
    clearDestination,
    spawnStageActors,
    setActiveBossActor,
    triggerSpeakerGesture,
    setVoiceMouth,
    update,
    getRichnessStats,
    dispose,
  };
}
