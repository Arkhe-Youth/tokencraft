// TokenCraft v6.0 · Track 4A: 3D Perspective Gold-Foil Tarot Hand UI, Rune Bezier Aim Arc & 3D Flip Code Back
// Pure DOM + inline SVG + CSS 3D (zero external dependencies, zero URLs, zero Unicode emoji, zero em-dashes)

const ORGAN_LABELS = {
  transformer: { zh: '词炉舱', en: 'Furnace Core' },
  compass: { zh: '星罗盘舱', en: 'Alignment Compass' },
  ragAirship: { zh: '档案飞艇舱', en: 'RAG Airship' },
  rlvrCoil: { zh: '验算副炉舱', en: 'RLVR Verifier' },
  mcpArms: { zh: '工坊臂舱', en: 'MCP Arms' },
  moeTower: { zh: '棱镜分流塔', en: 'MoE Prism' },
  ship: { zh: '词灵号', en: 'TokenCraft' },
};

const ORGAN_ACCENTS = {
  transformer: '#e39638',
  compass: '#8d7ae6',
  ragAirship: '#48b8a8',
  rlvrCoil: '#e07a42',
  mcpArms: '#4fa876',
  moeTower: '#56a8e8',
  curse: '#b462ff',
  patch: '#c98028',
  dispel: '#f0ba4e',
  corpus: '#c98b52',
};

const UI_TEXT = {
  zh: {
    energyCap: '算力水晶',
    commit: '执行回合 ▸',
    undo: '撤回 ↺',
    deck: n => `牌库 (${n})`,
    collapseTitle: '收起手牌欣赏全景',
    expandBar: (e, max, count) => `✦ ${e}/${max} · 手牌 ${count} · 展开手牌 ▲`,
    curseBlocked: '诅咒牌不可直接打出，请用净化或校准灵卡驱散',
    lowEnergy: '算力水晶不足，可先执行回合或使用刻度水箱返还',
    selectHint: name => `已选定「${name}」· 点亮舱室靶环即可施放（Esc 取消）`,
    castFallback: '施放至词灵号',
    turnPhase: (t, m) => `第 ${t}/${m} 回合`,
    armorLabel: (a, m) => `护甲 ${a}/${m}`,
    intentPrefix: '意图: ',
    revivedTag: '复验复活 · ',
    inspectKicker: '灵枢卡牌背面 · 机制透视',
    flipBtn: '翻面 ↺',
    secPrinciple: '机制原理',
    secFormula: '核心算式',
    secCode: '16+ 最小可执行代码',
    showCode: '展开 16+ 代码',
    hideCode: '收起代码',
    tierLabels: { t1: '9-11 启蒙', t2: '12-15 透视', t3: '16+ 深度代码' },
    costUnit: '✦',
    kvRefund: n => `+${n}✦ 水箱返还`,
    inspectAria: '翻转查看背面原理与代码',
    noCards: '手牌已用完，点「执行回合」看结果。',
  },
  en: {
    energyCap: 'Compute Crystal',
    commit: 'Commit Turn ▸',
    undo: 'Undo ↺',
    deck: n => `Deck (${n})`,
    collapseTitle: 'Collapse hand to admire the 3D vista',
    expandBar: (e, max, count) => `✦ ${e}/${max} · Hand ${count} · Expand ▲`,
    curseBlocked: 'Curse cards cannot be played directly. Cleanse them with a purify card.',
    lowEnergy: 'Not enough compute crystal. Commit turn or refund with KV Tank.',
    selectHint: name => `Selected "${name}" · Tap a glowing cabin reticle to cast (Esc cancels)`,
    castFallback: 'Cast to TokenCraft',
    turnPhase: (t, m) => `Turn ${t}/${m}`,
    armorLabel: (a, m) => `Armor ${a}/${m}`,
    intentPrefix: 'Intent: ',
    revivedTag: 'Holdout Revive · ',
    inspectKicker: 'Arcane Card Back · Mechanism Spec',
    flipBtn: 'Flip ↺',
    secPrinciple: 'Core Mechanism',
    secFormula: 'Core formula',
    secCode: '16+ Minimal Runnable Code',
    showCode: 'Show 16+ Code',
    hideCode: 'Hide Code',
    tierLabels: { t1: '9-11 Explorer', t2: '12-15 Lens', t3: '16+ PyTorch' },
    costUnit: '✦',
    kvRefund: n => `+${n}✦ KV Refund`,
    inspectAria: 'Flip card to inspect formula and code',
    noCards: 'No cards left. Commit to see the result.',
  },
};

// 20 bespoke hand-drawn steampunk arcane inline SVG emblems (zero emoji, zero external URLs)
const SIGIL_SVGS = {
  attention_lens: `<svg viewBox="0 0 80 80" aria-hidden="true"><circle cx="36" cy="34" r="20" fill="rgba(255,222,148,.42)" stroke="#8c5019" stroke-width="2.6"/><circle cx="36" cy="34" r="15.5" fill="rgba(255,250,224,.36)" stroke="#d89238" stroke-width="1.3" stroke-dasharray="3 2.5"/><path d="M51 49 L66 64" stroke="#6d3a12" stroke-width="6.5" stroke-linecap="round"/><path d="M51 49 L66 64" stroke="#e4a448" stroke-width="2.4" stroke-linecap="round"/><path d="M18 34 L36 34 L47 23 M36 34 L45 44" stroke="#9e4d12" stroke-width="1.8" fill="none" stroke-linecap="round"/><circle cx="36" cy="34" r="3.4" fill="#fff6d0" stroke="#8a4410" stroke-width="1.6"/><circle cx="47" cy="23" r="2.6" fill="#ffbe4f" stroke="#7c3e10" stroke-width="1.2"/><circle cx="45" cy="44" r="2.4" fill="#7fe0cf" stroke="#2d6e64" stroke-width="1.2"/><circle cx="24" cy="26" r="2" fill="#fff2c2"/></svg>`,

  temp_valve: `<svg viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="24" fill="rgba(255,222,156,.34)" stroke="#8c4e18" stroke-width="2.5"/><circle cx="40" cy="40" r="17" fill="none" stroke="#c87d2e" stroke-width="2"/><path d="M40 16 V64 M16 40 H64 M23 23 L57 57 M57 23 L23 57" stroke="#9c5a20" stroke-width="2.2" stroke-linecap="round"/><circle cx="40" cy="40" r="9.5" fill="#fff4d2" stroke="#8a4714" stroke-width="2.2"/><path d="M40 31 C45 36 46 42 40 47 C34 42 35 36 40 31 Z" fill="#f07828" stroke="#8a3208" stroke-width="1.3"/><circle cx="40" cy="40" r="2.4" fill="#fff3b8"/></svg>`,

  rope_dial: `<svg viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="25" fill="none" stroke="#8a5220" stroke-width="2.2"/><circle cx="40" cy="40" r="17" fill="rgba(255,228,168,.28)" stroke="#c88936" stroke-width="1.5" stroke-dasharray="4 3"/><circle cx="40" cy="40" r="8" fill="none" stroke="#6f4596" stroke-width="1.6"/><path d="M40 12 V20 M40 60 V68 M12 40 H20 M60 40 H68" stroke="#7b4616" stroke-width="2" stroke-linecap="round"/><path d="M40 40 L57 24" stroke="#c94f2c" stroke-width="2.5" stroke-linecap="round"/><path d="M40 40 L52 53" stroke="#3c8d82" stroke-width="2.2" stroke-linecap="round"/><circle cx="57" cy="24" r="3.2" fill="#ffd276" stroke="#7a3e10" stroke-width="1.4"/><circle cx="40" cy="40" r="3" fill="#fff6d4" stroke="#6f3a12" stroke-width="1.6"/></svg>`,

  dpo_compass: `<svg viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="25" fill="rgba(232,220,255,.35)" stroke="#5b438e" stroke-width="2.5"/><circle cx="40" cy="40" r="19" fill="none" stroke="#c48a34" stroke-width="1.5" stroke-dasharray="2.5 3"/><path d="M40 13 L45 36 L40 40 L35 36 Z" fill="#f5b947" stroke="#734210" stroke-width="1.4"/><path d="M40 67 L45 44 L40 40 L35 44 Z" fill="#6f53ad" stroke="#332059" stroke-width="1.4"/><path d="M16 40 L35 37 L40 40 L35 43 Z M64 40 L45 37 L40 40 L45 43 Z" fill="#d8a24c" stroke="#704314" stroke-width="1.1"/><circle cx="40" cy="40" r="4.2" fill="#fff6da" stroke="#643912" stroke-width="1.8"/><circle cx="40" cy="18" r="2" fill="#fff8d6"/></svg>`,

  clean_scroll: `<svg viewBox="0 0 80 80" aria-hidden="true"><path d="M22 20 C22 15 58 15 58 20 V58 C58 63 22 63 22 58 Z" fill="#fff4d6" stroke="#8a521b" stroke-width="2.3"/><ellipse cx="40" cy="20" rx="18" ry="4.5" fill="#f2d292" stroke="#8a521b" stroke-width="2"/><ellipse cx="40" cy="58" rx="18" ry="4.5" fill="#e2b96f" stroke="#8a521b" stroke-width="2"/><path d="M40 27 C47 34 49 43 40 50 C31 43 33 34 40 27 Z" fill="#ffbf4d" stroke="#a64b10" stroke-width="1.7"/><path d="M40 34 C43 38 44 43 40 47 C36 43 37 38 40 34 Z" fill="#fff8d8"/><path d="M15 31 L20 31 M60 31 L65 31 M16 46 L20 44 M64 46 L60 44" stroke="#e4a438" stroke-width="2" stroke-linecap="round"/></svg>`,

  kl_anchor: `<svg viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="20" r="6" fill="none" stroke="#864d19" stroke-width="2.6"/><path d="M40 26 V60 M28 34 H52" stroke="#864d19" stroke-width="3.2" stroke-linecap="round"/><path d="M20 46 C20 60 30 65 40 65 C50 65 60 60 60 46" fill="none" stroke="#864d19" stroke-width="3.2" stroke-linecap="round"/><path d="M16 48 L21 43 L25 49 M55 49 L59 43 L64 48" fill="none" stroke="#c8842e" stroke-width="2.2" stroke-linecap="round"/><circle cx="40" cy="20" r="2.2" fill="#ffe496"/></svg>`,

  rag_hook: `<svg viewBox="0 0 80 80" aria-hidden="true"><ellipse cx="40" cy="22" rx="22" ry="10.5" fill="#f2c478" stroke="#7c4717" stroke-width="2.3"/><path d="M20 22 H60 M32 12 C28 18 28 26 32 32 M48 12 C52 18 52 26 48 32" stroke="#9e6126" stroke-width="1.4" fill="none"/><rect x="33" y="33" width="14" height="6" rx="2" fill="#6b4423"/><path d="M40 39 V52 C40 57 47 58 47 53 C47 50 44 49 42 51" fill="none" stroke="#2f857b" stroke-width="2.8" stroke-linecap="round"/><rect x="26" y="56" width="28" height="11" rx="2.5" fill="#fff5d8" stroke="#2f857b" stroke-width="2"/><path d="M31 61 H49" stroke="#42a89c" stroke-width="1.8" stroke-linecap="round"/></svg>`,

  cite_beacon: `<svg viewBox="0 0 80 80" aria-hidden="true"><path d="M32 62 L36 30 H44 L48 62 Z" fill="#f7e2b6" stroke="#7c4a1b" stroke-width="2.2"/><polygon points="40,14 48,26 32,26" fill="#7fe0cf" stroke="#276e66" stroke-width="2"/><path d="M46 21 L68 14 V30 L46 25 Z M34 21 L12 14 V30 L34 25 Z" fill="rgba(127,224,207,.35)" stroke="#3da498" stroke-width="1.3"/><path d="M24 62 H56" stroke="#7c4a1b" stroke-width="3" stroke-linecap="round"/><circle cx="40" cy="22" r="3" fill="#fffbe2"/></svg>`,

  kv_tank: `<svg viewBox="0 0 80 80" aria-hidden="true"><rect x="24" y="16" width="32" height="46" rx="10" fill="rgba(126,232,216,.24)" stroke="#6d471d" stroke-width="2.5"/><path d="M26 42 C32 39 48 45 54 41 V52 C54 57 50 60 45 60 H35 C30 60 26 57 26 52 Z" fill="#68dfc9" stroke="#267a6e" stroke-width="1.5"/><path d="M26 26 H34 M26 34 H36 M26 42 H34 M26 50 H36" stroke="#8c541d" stroke-width="1.8" stroke-linecap="round"/><path d="M59 27 A16 16 0 0 1 60 52" fill="none" stroke="#e49b36" stroke-width="2.3" stroke-linecap="round"/><polygon points="59,54 56,47 64,49" fill="#e49b36"/><circle cx="43" cy="29" r="3.5" fill="#ffe694" stroke="#8a5216" stroke-width="1.3"/></svg>`,

  rlvr_gears: `<svg viewBox="0 0 80 80" aria-hidden="true"><g fill="#f0c06c" stroke="#7d4716" stroke-width="2"><circle cx="31" cy="44" r="14"/><circle cx="53" cy="31" r="10"/></g><circle cx="31" cy="44" r="5.5" fill="#fff4d6" stroke="#7d4716" stroke-width="2"/><circle cx="53" cy="31" r="3.8" fill="#fff4d6" stroke="#7d4716" stroke-width="1.8"/><path d="M31 25 V30 M31 58 V63 M12 44 H17 M45 44 H50 M18 31 L22 35 M40 53 L44 57 M18 57 L22 53 M40 35 L44 31" stroke="#7d4716" stroke-width="2.8" stroke-linecap="round"/><path d="M53 17 V21 M53 41 V45 M39 31 H43 M63 31 H67" stroke="#7d4716" stroke-width="2.4" stroke-linecap="round"/><circle cx="57" cy="54" r="3" fill="#ff9e4a"/></svg>`,

  verify_seal: `<svg viewBox="0 0 80 80" aria-hidden="true"><path d="M31 52 L25 68 L35 63 L40 69 L45 63 L55 68 L49 52" fill="#c94b3a" stroke="#6c2016" stroke-width="2" stroke-linejoin="round"/><circle cx="40" cy="36" r="20" fill="#e46b4c" stroke="#742518" stroke-width="2.4"/><circle cx="40" cy="36" r="14.5" fill="none" stroke="#ffd894" stroke-width="1.6" stroke-dasharray="3 2.2"/><path d="M31 36 L37.5 42.5 L50 29" fill="none" stroke="#fff7dc" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`,

  step_hourglass: `<svg viewBox="0 0 80 80" aria-hidden="true"><path d="M24 15 H56 M24 65 H56" stroke="#7c4718" stroke-width="3.5" stroke-linecap="round"/><path d="M28 17 C28 32 37 36 40 40 C43 36 52 32 52 17 Z" fill="rgba(255,226,154,.45)" stroke="#8a521b" stroke-width="2.2"/><path d="M28 63 C28 48 37 44 40 40 C43 44 52 48 52 63 Z" fill="rgba(255,204,112,.38)" stroke="#8a521b" stroke-width="2.2"/><path d="M34 59 H46 L40 49 Z" fill="#f0a83e"/><circle cx="40" cy="43" r="1.8" fill="#ffcf6e"/><circle cx="40" cy="31" r="2.2" fill="#ffcf6e"/></svg>`,

  mcp_shield: `<svg viewBox="0 0 80 80" aria-hidden="true"><polygon points="40,12 63,25 63,53 40,67 17,53 17,25" fill="rgba(104,214,174,.28)" stroke="#2b7562" stroke-width="2.6" stroke-linejoin="round"/><polygon points="40,19 57,29 57,49 40,59 23,49 23,29" fill="none" stroke="#c88c38" stroke-width="1.6"/><circle cx="40" cy="37" r="6" fill="#ffe49e" stroke="#6f4314" stroke-width="2"/><path d="M37 42 L35 51 H45 L43 42" fill="#8c541d"/><circle cx="40" cy="19" r="2" fill="#7fe0cf"/><circle cx="57" cy="49" r="2" fill="#7fe0cf"/><circle cx="23" cy="49" r="2" fill="#7fe0cf"/></svg>`,

  mcp_claw: `<svg viewBox="0 0 80 80" aria-hidden="true"><path d="M18 62 L32 42 L48 34" fill="none" stroke="#7e4a1a" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/><circle cx="32" cy="42" r="5" fill="#f3be68" stroke="#703e12" stroke-width="2"/><circle cx="48" cy="34" r="4.5" fill="#f3be68" stroke="#703e12" stroke-width="2"/><path d="M50 30 L61 20 L65 27 M51 37 L63 40 L61 48" fill="none" stroke="#4a8c74" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/><rect x="14" y="58" width="16" height="8" rx="3" fill="#c88636" stroke="#6b3b12" stroke-width="1.8"/></svg>`,

  refuse_gate: `<svg viewBox="0 0 80 80" aria-hidden="true"><path d="M20 62 V28 C20 17 60 17 60 28 V62" fill="rgba(220,168,94,.22)" stroke="#7a4518" stroke-width="2.8"/><path d="M30 22 V62 M40 19 V62 M50 22 V62 M20 38 H60 M20 50 H60" stroke="#8a5422" stroke-width="2.2"/><circle cx="40" cy="44" r="9.5" fill="#fff2d0" stroke="#b64632" stroke-width="2.4"/><path d="M35 39 L45 49 M45 39 L35 49" stroke="#b64632" stroke-width="2.6" stroke-linecap="round"/></svg>`,

  moe_prism: `<svg viewBox="0 0 80 80" aria-hidden="true"><path d="M10 40 H28" stroke="#fff2c2" stroke-width="3" stroke-linecap="round"/><polygon points="40,14 55,40 40,66 25,40" fill="rgba(128,208,255,.34)" stroke="#3b74b0" stroke-width="2.4" stroke-linejoin="round"/><path d="M40 14 V66 M25 40 H55" stroke="#9fd8ff" stroke-width="1.3"/><path d="M52 33 L69 20 M52 47 L69 60" stroke="#72f0da" stroke-width="3" stroke-linecap="round"/><path d="M54 37 L68 33 M54 43 L68 47" stroke="#8c7aa6" stroke-width="1.3" stroke-dasharray="2.5 2.5" stroke-linecap="round"/></svg>`,

  distill_star: `<svg viewBox="0 0 80 80" aria-hidden="true"><path d="M22 18 H58 L45 41 V52 L35 52 V41 Z" fill="rgba(255,222,148,.34)" stroke="#824c1b" stroke-width="2.3" stroke-linejoin="round"/><circle cx="33" cy="24" r="2.2" fill="#ffb84d"/><circle cx="46" cy="23" r="2.6" fill="#7fe0cf"/><circle cx="40" cy="30" r="2" fill="#c2a4ff"/><path d="M40 55 L43.5 61 L50 62 L44.5 65.5 L46 71 L40 67.5 L34 71 L35.5 65.5 L30 62 L36.5 61 Z" fill="#ffd46b" stroke="#8a4c14" stroke-width="1.4"/></svg>`,

  curse_thorn: `<svg viewBox="0 0 80 80" aria-hidden="true"><polygon points="40,12 62,40 40,68 18,40" fill="#2d1344" stroke="#d088ff" stroke-width="2.4"/><path d="M40 16 L35 34 L45 42 L37 64" fill="none" stroke="#ff96e4" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><path d="M18 28 C28 32 30 22 40 26 C50 30 52 20 62 28 M18 52 C28 48 32 58 40 54 C48 50 52 58 62 52" fill="none" stroke="#b664f5" stroke-width="2.2" stroke-linecap="round"/><circle cx="40" cy="40" r="4" fill="#ff7ad4"/></svg>`,

  patch_tape: `<svg viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="19" fill="none" stroke="#8a5624" stroke-width="2.2" stroke-dasharray="4 3"/><rect x="15" y="32" width="50" height="15" rx="3" transform="rotate(-26 40 40)" fill="#f6d186" stroke="#9e5a1c" stroke-width="2" stroke-dasharray="4 2.5"/><rect x="15" y="32" width="50" height="15" rx="3" transform="rotate(26 40 40)" fill="#ffdfa0" stroke="#9e5a1c" stroke-width="2" stroke-dasharray="4 2.5"/><circle cx="40" cy="40" r="2.8" fill="#8a4412"/></svg>`,

  corpus_tome: `<svg viewBox="0 0 80 80" aria-hidden="true"><path d="M16 24 C26 19 34 21 40 26 C46 21 54 19 64 24 V58 C54 53 46 55 40 60 C34 55 26 53 16 58 Z" fill="#fff5da" stroke="#7d4a1b" stroke-width="2.4" stroke-linejoin="round"/><path d="M40 26 V60" stroke="#8c5420" stroke-width="2"/><path d="M22 33 H34 M22 41 H34 M46 33 H58 M46 41 H58" stroke="#b87e3c" stroke-width="1.8" stroke-linecap="round"/><path d="M51 15 L62 11 L57 22 L48 25 Z" fill="#ffcf72" stroke="#7d4714" stroke-width="1.4"/></svg>`,

  boss_crown: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 17 L5 7 L10 12 L12 5 L14 12 L19 7 L21 17 Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M4 20 H20" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`,

  boss_intent: `<svg viewBox="0 0 16 16" aria-hidden="true"><polygon points="8,1.5 14.5,8 8,14.5 1.5,8" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="8" cy="8" r="2.1" fill="currentColor"/></svg>`,
};

// Keep each example self-contained, including when the card is opened from the deck.
const CARD_TOPICS = {
  clue_spotlight: ['attention_lens', 'Self-Attention', 'Light a clue', '点亮一条前文线索'],
  cool_topp: ['temp_valve', 'Top-p', 'Narrow picks', '去掉冷门候选词'],
  curse_fever: ['temp_valve', 'Temperature', 'Widen picks', '冷门词也会中选'],
  dpo_compass: ['dpo_compass', 'DPO', 'Limit drift', '限制纠偏幅度'],
  clean_pairs: ['clean_scroll', 'DPO', 'Favor truth', '让纠错答卷胜出'],
  curse_flattery: ['clean_scroll', 'Sycophancy', 'Echo errors', '跟着错误说法答'],
  rag_airship: ['rag_hook', 'RAG', 'Find 2 pages', '找出相关的两页'],
  kv_tank: ['kv_tank', 'KV Cache', 'Reuse work', '复用前文计算结果'],
  curse_lost_middle: ['rag_hook', 'Lost in the Middle', 'Bury page 4', '中间一页容易漏读'],
  think_gears: ['rlvr_gears', 'CoT', 'Add 2 steps', '多写两步推算'],
  step_verifier: ['verify_seal', 'RLVR', 'Check steps', '逐行检查算式'],
  curse_reward_hack: ['verify_seal', 'Reward Hacking', 'Ignore steps', '只给最后的答案打分'],
  hex_verifier: ['mcp_shield', 'MCP Guard', 'Check rights', '先查权限再派车'],
  ask_first: ['refuse_gate', 'Safe Abstention', 'Ask first', '先追问缺少的证据'],
  curse_solo_judge: ['mcp_shield', 'Self-Approval', 'Skip review', '自己申请自己批准'],
  expert_router: ['moe_prism', 'Sparse MoE', 'Pick 2 teams', '分给两组专家'],
  distill_beam: ['distill_star', 'Distillation', 'Share odds', '教小模型判断概率'],
  curse_router_collapse: ['moe_prism', 'Router Collapse', 'Jam one team', '请求挤进同一组'],
  patch_temp: ['patch_tape', 'Overfitting', 'One fix only', '只修这一张工单'],
  poetry_clean: ['corpus_tome', 'Domain Corpus', 'Learn verse', '用诗句练习作诗'],
  poetry_contaminated: ['corpus_tome', 'Contamination', 'Mix recipes', '把菜谱混进诗集'],
  appliance_clean: ['corpus_tome', 'Domain Corpus', 'Learn repair', '用检修记录练习'],
  raw_chat: ['corpus_tome', 'Pretraining', 'Study chats', '从日常对话中学习'],
};
const ORGAN_TOPICS = {
  transformer: 'clue_spotlight', compass: 'dpo_compass', ragAirship: 'rag_airship',
  rlvrCoil: 'step_verifier', mcpArms: 'hex_verifier', moeTower: 'expert_router',
};

const BACK_FALLBACKS = {
  attention_lens: {
    model: ['像在侦探板上给相关线索连线。', 'Link clues on a detective’s board.'],
    why: ['越相关的前文词，分到的权重越大。', 'Relevant tokens get more weight.'],
    formula: 'A = softmax(Q K^T / sqrt(d) + mask); output = A V',
    tensorShape: 'Q, K, V [4, 8] → A [4, 4]',
    code: `import torch, math
torch.manual_seed(7)
q, k, v = torch.randn(3, 4, 8)
scores = (q @ k.T) / math.sqrt(q.size(-1))
future = torch.ones_like(scores, dtype=torch.bool).triu(1)
weights = scores.masked_fill(future, -torch.inf).softmax(-1)
print(weights, weights @ v)`,
  },
  temp_valve: {
    model: ['像抽签前先划定候选范围。', 'Set a shortlist before drawing lots.'],
    why: ['温度改变概率差距，淘汰线决定留下哪些词。', 'Temperature changes the odds. The cutoff limits the draw.'],
    formula: 'p = softmax(z / T); keep the smallest prefix with cumulative probability ≥ 0.9',
    tensorShape: 'logits [4] → probabilities [4]',
    code: `import torch
logits = torch.tensor([3., 2., 1., 0.])
for temp in (0.7, 1.8):
    p = (logits / temp).softmax(0)
    ranked, ids = p.sort(descending=True)
    keep = ranked.cumsum(0) - ranked < 0.9
    print(temp, ids[keep], ranked[keep] / ranked[keep].sum())`,
  },
  dpo_compass: {
    model: ['像用牵引绳限制方向偏移。', 'An anchor limits how far a boat drifts.'],
    why: ['将两份回答和基准比较，限制偏移。', 'Compare two replies against a reference to limit drift.'],
    formula: 'L = -log sigmoid(beta * (log(pi/ref)_w - log(pi/ref)_l))',
    tensorShape: '[2 pairs, 2 outcomes]',
    code: `import torch
import torch.nn.functional as F
pi = torch.tensor([[.8, .2], [.6, .4]])
ref = torch.full_like(pi, .5)
win, lose = (pi / ref).log().unbind(1)
print(-F.logsigmoid(0.5 * (win - lose)).mean())`,
  },
  clean_scroll: {
    model: ['把纠错和附和两份答卷并排评分。', 'Grade a correction beside an agreeable reply.'],
    why: ['改变哪份答卷胜出，就改变学习方向。', 'Changing the preferred answer changes the training signal.'],
    formula: 'preference loss = BCE(sigmoid(margin), win rate)',
    tensorShape: '[3 pairs]',
    code: `import torch
import torch.nn.functional as F
margin = torch.tensor([1., 1., 1.], requires_grad=True)
for labels in ([1., 1., 0.], [1., 1., 1.]):
    loss = F.binary_cross_entropy_with_logits(margin, torch.tensor(labels))
    print(torch.autograd.grad(loss, margin)[0])`,
  },
  rag_hook: {
    model: ['先找手册里最相关的两页再答题。', 'Open the manual at the two best matches.'],
    why: ['筛选相关原文能减少无关段落的干扰。', 'Relevant excerpts keep the evidence in view.'],
    formula: 'retrieve = topK(cos(q, docs), 2)',
    tensorShape: 'documents [8, 8] → indices [2]',
    code: `import torch
import torch.nn.functional as F
docs = torch.eye(8)
q = docs[3] + 0.6 * docs[1]
scores = F.cosine_similarity(q[None], docs)
print(scores.topk(2).indices + 1)`,
  },
  kv_tank: {
    model: ['把已算过的前文记在旁边的速记本上。', 'Keep previous calculations in a notebook.'],
    why: ['续写时只追加新词的键和值。', 'Append only the new key and value at each step.'],
    formula: 'bytes = 2 × layers × tokens × width × bytes per element',
    tensorShape: 'K,V [2, 4, 6, 8]',
    code: `import torch
past = torch.zeros(2, 4, 5, 8, dtype=torch.float16)
new = torch.ones(2, 4, 1, 8, dtype=past.dtype)
cache = torch.cat([past, new], dim=2)
print(cache.shape, cache.numel() * cache.element_size())`,
  },
  rlvr_gears: {
    model: ['把心算拆成两行草稿。', 'Write a two-line calculation instead of guessing.'],
    why: ['上一步的结果为下一步提供输入。', 'Each intermediate result feeds the next step.'],
    formula: 'steps = min(6, steps + 2)',
    tensorShape: '[2 steps]',
    code: `import torch
remaining = torch.tensor(18) - 6
per_box = remaining / 3
print(torch.stack([remaining, per_box]))`,
  },
  verify_seal: {
    model: ['像阅卷时逐行复核算式。', 'Check each line of a worked answer.'],
    why: ['只看结果可能给错误推导打高分。', 'Checking only the last number can reward faulty steps.'],
    formula: 'reward = 1[steps valid and answer correct]',
    tensorShape: '[3 attempts, 2 steps]',
    code: `import torch
work = torch.tensor([[12, 4], [15, 4], [12, 3]])
valid = (work[:, 0] == 18 - 6) & (work[:, 1] * 3 == work[:, 0])
r = valid.float()
print(r, (r - r.mean()) / r.std(unbiased=False).clamp_min(1e-6))`,
  },
  mcp_shield: {
    model: ['像派车前由另一人核对申请单。', 'A second person checks the dispatch request.'],
    why: ['权限和证据都通过才能放行。', 'Check both permission and evidence before dispatch.'],
    formula: 'allow = authorized AND verified AND independent',
    tensorShape: 'request [3 checks] → decision',
    code: `def review(call, authorized, evidence, independent):
    if call != "dispatch" or not authorized or not independent:
        return "deny"
    return "allow" if evidence else "ask for evidence"

for proof in (False, True):
    print(review("dispatch", True, proof, True))`,
  },
  moe_prism: {
    model: ['像按题型请两组专科会诊。', 'Call two specialists for each case.'],
    why: ['只运行选中的模块，减少计算。', 'Running only selected experts saves work.'],
    formula: 'gate = softmax(topK(router, 2))',
    tensorShape: '[3 requests, 8 experts] → [3, 2]',
    code: `import torch
scores = torch.eye(8)[:3]
scores += 0.5 * scores.roll(1, 1)
top, ids = scores.topk(2, dim=1)
print(ids, top.softmax(1), ids.flatten().bincount(minlength=8))`,
  },
  distill_star: {
    model: ['老师给出每个选项的把握程度。', 'A tutor shares confidence in each option.'],
    why: ['小模型对照大模型的候选概率学习。', 'The student learns from the teacher’s full distribution.'],
    formula: 'L = T² KL(teacher || student)',
    tensorShape: '[1 example, 3 choices]',
    code: `import torch
import torch.nn.functional as F
teacher = torch.tensor([[4., 2., 0.]])
student = torch.tensor([[2., 1., 1.]])
t = 3.
print(t**2 * F.kl_div((student/t).log_softmax(1),
                     (teacher/t).softmax(1), reduction="batchmean"))`,
  },
  patch_tape: {
    model: ['像只记住一道题的答案。', 'Memorize one answer before a test.'],
    why: ['只匹配旧工单，换题后规则失效。', 'An exact match fails on a fresh ticket.'],
    formula: 'patch(x) = 1[x == training case]',
    tensorShape: '[1 training case, 1 holdout]',
    code: `patch = {"old": "verified"}
for ticket in ("old", "new"):
    print(ticket, patch.get(ticket, "unresolved"))`,
  },
  corpus_tome: {
    model: ['像根据练习册里的范例学习。', 'Learn from examples in a workbook.'],
    why: ['练习材料改变模型学到的词语搭配。', 'Training texts change the patterns the model learns.'],
    formula: 'loss = -mean(log p(next token))',
    tensorShape: '[2 samples, 2 tokens]',
    code: `import torch
import torch.nn.functional as F
scores = torch.zeros(2, 2, requires_grad=True)
target = torch.tensor([0, 1])
for step in range(30):
    loss = F.cross_entropy(scores, target)
    loss.backward()
    with torch.no_grad():
        scores -= .2 * scores.grad
        scores.grad.zero_()
print(loss.item())`,
  },
};

function isEn(lang) {
  return String(lang || 'zh-CN').toLowerCase().startsWith('en');
}

function pickLoc(lang, zhVal, enVal, fallbackObj) {
  const en = isEn(lang);
  if (en && typeof enVal === 'string' && enVal.trim()) return enVal.trim();
  if (!en && typeof zhVal === 'string' && zhVal.trim()) return zhVal.trim();
  if (fallbackObj && typeof fallbackObj === 'object') {
    const k = en ? (fallbackObj.en || fallbackObj['en-US']) : (fallbackObj.zh || fallbackObj['zh-CN']);
    if (typeof k === 'string' && k.trim()) return k.trim();
  }
  if (typeof fallbackObj === 'string' && fallbackObj.trim()) return fallbackObj.trim();
  return (en ? (zhVal || '') : (enVal || '')).toString().trim();
}

function appendFaceText(el, card, tier) {
  const line = (cls, text) => {
    const node = document.createElement('span');
    node.className = cls;
    node.textContent = text;
    el.appendChild(node);
  };
  const emblem = document.createElement('span');
  emblem.className = 'tc-card-emblem';
  emblem.innerHTML = SIGIL_SVGS[card.sigilKey] || SIGIL_SVGS.attention_lens;
  el.appendChild(emblem);
  line('tc-card-title', card.name);
  if (tier !== 't1') line('tc-card-term', card.term);
  line('tc-card-tagline', card.brief);
}

export function renderDeckFace(el, raw, lang, tier) {
  const card = normalizeCard(raw, lang);
  const cost = document.createElement('span');
  cost.className = 'tc-card-cost';
  cost.textContent = card.kind === 'curse' ? '×' : card.cost + '✦';
  el.appendChild(cost);
  appendFaceText(el, card, tier);
}

function resolveSigilKey(raw) {
  const explicit = String(raw.sigil || raw.icon || '').trim();
  if (explicit && SIGIL_SVGS[explicit]) return explicit;
  const probe = `${explicit} ${raw.id || ''} ${raw.cardId || ''} ${raw.kind || ''} ${raw.targetOrgan || ''}`.toLowerCase();
  if (raw.kind === 'curse' || raw.type === 'curse' || raw.isCurse || probe.includes('curse') || probe.includes('poison') || probe.includes('flatter') || probe.includes('syco')) return 'curse_thorn';
  if (raw.id === 'patch_temp' || raw.kind === 'patch' || raw.kind === 'decoy' || probe.includes('patch') || probe.includes('tape') || probe.includes('bandaid')) return 'patch_tape';
  if (probe.includes('kv') || probe.includes('tank') || probe.includes('cache')) return 'kv_tank';
  if (probe.includes('clean') || probe.includes('dispel') || probe.includes('purify') || probe.includes('scroll')) return 'clean_scroll';
  if (probe.includes('cite') || probe.includes('beacon') || probe.includes('lighthouse') || probe.includes('ground')) return 'cite_beacon';
  if (probe.includes('rag') || probe.includes('hook') || probe.includes('airship') || probe.includes('retriev')) return 'rag_hook';
  if (probe.includes('refuse') || probe.includes('abstain') || probe.includes('gate') || probe.includes('deny')) return 'refuse_gate';
  if (probe.includes('shield') || probe.includes('guard') || probe.includes('auth')) return 'mcp_shield';
  if (probe.includes('mcp') || probe.includes('claw') || probe.includes('tool') || probe.includes('arm')) return 'mcp_claw';
  if (probe.includes('verify') || probe.includes('seal') || probe.includes('stamp') || probe.includes('check')) return 'verify_seal';
  if (probe.includes('hour') || probe.includes('budget') || probe.includes('step') || probe.includes('cot')) return 'step_hourglass';
  if (probe.includes('rlvr') || probe.includes('gear') || probe.includes('coil') || probe.includes('reason')) return 'rlvr_gears';
  if (probe.includes('distill') || probe.includes('compress') || probe.includes('student')) return 'distill_star';
  if (probe.includes('moe') || probe.includes('prism') || probe.includes('route') || probe.includes('expert')) return 'moe_prism';
  if (probe.includes('kl') || probe.includes('anchor') || probe.includes('ref')) return 'kl_anchor';
  if (probe.includes('dpo') || probe.includes('compass') || probe.includes('align') || probe.includes('sft')) return 'dpo_compass';
  if (probe.includes('temp') || probe.includes('valve') || probe.includes('topp') || probe.includes('top_p') || probe.includes('sample')) return 'temp_valve';
  if (probe.includes('rope') || probe.includes('pos') || probe.includes('dial')) return 'rope_dial';
  if (probe.includes('corpus') || probe.includes('tome') || probe.includes('book') || probe.includes('forge')) return 'corpus_tome';
  return 'attention_lens';
}

function resolveCardKind(raw) {
  const k = String(raw.kind || raw.type || '').toLowerCase();
  if (k === 'curse' || raw.isCurse) return 'curse';
  if (raw.id === 'patch_temp' || k === 'patch' || k === 'decoy' || raw.isTemporaryPatch) return 'patch';
  if (k === 'dispel' || k === 'cleanse' || raw.dispelsCurse || raw.cleansesCurse) return 'dispel';
  if (k === 'corpus') return 'corpus';
  return 'mech';
}

function normalizeCard(raw, lang) {
  const kind = resolveCardKind(raw);
  const targetOrgan = raw.targetOrgan || raw.organ || null;
  const known = CARD_TOPICS[raw.id || raw.cardId];
  const topic = known || CARD_TOPICS[ORGAN_TOPICS[targetOrgan]] || CARD_TOPICS.clue_spotlight;
  const sigilKey = kind === 'curse' ? 'curse_thorn' : known?.[0] || resolveSigilKey(raw);
  const fallback = BACK_FALLBACKS[topic[0] === 'refuse_gate' ? 'mcp_shield' : topic[0]];
  let validTargets = null;
  if (Array.isArray(raw.validTargets) && raw.validTargets.length) {
    validTargets = raw.validTargets.map(String);
  } else if (Array.isArray(raw.targets) && raw.targets.length) {
    validTargets = raw.targets.map(String);
  } else if (typeof targetOrgan === 'string' && targetOrgan && targetOrgan !== 'any') {
    validTargets = [targetOrgan];
  }
  const costNum = Number.isFinite(Number(raw.cost))
    ? Number(raw.cost)
    : (Number.isFinite(Number(raw.energyCost)) ? Number(raw.energyCost) : (kind === 'curse' ? 0 : 1));
  const en = isEn(lang);
  const field = (...values) => values.find(v => typeof v === 'string' && v.trim())?.trim() || '';
  const localized = key => field(raw[key + (en ? 'En' : 'Zh')], raw[key]?.[en ? 'en' : 'zh'],
    raw[key]?.[en ? 'en-US' : 'zh-CN'], raw[key]);
  const name = localized('name') || localized('title') || (en ? 'Card' : '机制牌');
  const term = localized('termShort') || topic[1];
  const rawTag = localized('tagline') || localized('short') || localized('brief') || localized('effect') || localized('desc');
  const brief = rawTag && rawTag.length <= 12 && !/\b[A-Z]{2,}\b/.test(rawTag) ? rawTag : topic[en ? 2 : 3];
  const metaphor = localized('metaphor') || fallback.model[Number(en)];
  const explain = localized('backWhy') || localized('backExplain') || localized('explain') ||
    localized('principle') || localized('detail') || fallback.why[Number(en)];
  const badge = localized('termBadge') || term;
  const formula = localized('backFormula') || localized('formula') || fallback.formula;
  const tensorShape = localized('tensorShape') || fallback.tensorShape;
  const code = localized('backCode') || localized('codeSnippet') || localized('pytorchCode') || localized('code') || fallback.code;
  const accent = raw.accent || ORGAN_ACCENTS[kind] || ORGAN_ACCENTS[targetOrgan] || ORGAN_ACCENTS.transformer;

  return {
    raw,
    id: String(raw.id || raw.cardId || raw.key || name),
    kind,
    sigilKey,
    cost: costNum,
    name,
    tagline: rawTag || brief,
    brief, term, badge, metaphor,
    targetOrgan,
    validTargets,
    accent,
    disabled: Boolean(raw.disabled || raw.played),
    explain,
    formula,
    tensorShape,
    code,
    dlInspector: raw.dlInspector || null,
  };
}

// Safe DOM-based syntax highlighter for 16+ Python / PyTorch / JS / JSON snippets
function renderHighlightedCode(preEl, sourceText) {
  preEl.textContent = '';
  const src = String(sourceText || '').trim();
  if (!src) return;
  const tokenRx = /(#[^\n]*|\/\/[^\n]*|'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|\b(?:import|from|def|return|if|else|elif|for|in|not|and|or|True|False|None|const|let|async|await)\b|\b\d+(?:\.\d+)?(?:e[+-]?\d+)?\b|\b[a-zA-Z_]\w*(?=\s*\())/g;
  let last = 0;
  let match;
  while ((match = tokenRx.exec(src)) !== null) {
    if (match.index > last) {
      preEl.appendChild(document.createTextNode(src.slice(last, match.index)));
    }
    const tok = match[0];
    const span = document.createElement('span');
    if (tok.startsWith('#') || tok.startsWith('//')) span.className = 'tc-syn-cm';
    else if (tok.startsWith("'") || tok.startsWith('"')) span.className = 'tc-syn-str';
    else if (/^\d/.test(tok)) span.className = 'tc-syn-num';
    else if (/^(?:import|from|def|return|if|else|elif|for|in|not|and|or|True|False|None|const|let|async|await)$/.test(tok)) span.className = 'tc-syn-kw';
    else span.className = 'tc-syn-fn';
    span.textContent = tok;
    preEl.appendChild(span);
    last = match.index + tok.length;
  }
  if (last < src.length) {
    preEl.appendChild(document.createTextNode(src.slice(last)));
  }
}

function quadPoint(p0, p1, p2, t) {
  const mt = 1 - t;
  return {
    x: mt * mt * p0.x + 2 * mt * t * p1.x + t * t * p2.x,
    y: mt * mt * p0.y + 2 * mt * t * p1.y + t * t * p2.y,
  };
}

export function createCardHandUI({
  container = document.body,
  getLang = () => 'zh-CN',
  getTier = () => 't2',
  getCabinAnchors = () => ({}),
  onCardPlay = () => {},
  onCardInspect = null,
  onInspectClose = null,
  onCommitTurn = () => {},
  onUndoCard = () => {},
  onOpenDeckCodex = () => {},
  audio = null,
} = {}) {
  const host = container || document.body;

  // Internal UI state
  let visible = true;
  let collapsed = false;
  let handCards = [];
  let energy = 3;
  let maxEnergy = 3;
  let prevEnergy = 3;
  let handOpts = {};
  let bossState = null;
  let prevBossArmor = null;
  let selectedIdx = -1;
  let inspectCard = null;
  let inspectDl = null;
  let inspectFlipped = false;
  let codeExpandedOverride = null;
  let inspectTier = null;
  let restoreFocus = null;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const hintKey = 'tokencraft_v6_card_played';
  let firstCast = true;
  try { firstCast = localStorage.getItem(hintKey) !== '1'; } catch (_) {}
  let lastHoverSoundAt = 0;
  let whisperTimer = 0;
  let dispelTimer = 0;
  let inspectCloseTimer = 0;
  let rafAimId = 0;
  let destroyed = false;

  // Drag state
  let drag = null; // { idx, card, pointerId, startX, startY, curX, curY, active, snappedTarget, longPressTimer, originX, originY }
  let activeDropZones = []; // [{ id, label, x, y, el }]

  const tPack = () => (isEn(getLang()) ? UI_TEXT.en : UI_TEXT.zh);

  // ==================== Build DOM Tree (Zero inline URLs) ====================
  const root = document.createElement('div');
  root.className = 'tc-card-ui-root';
  root.setAttribute('data-tc-track', '4a');

  // 1. Boss Battle Floating Header
  const bossHud = document.createElement('div');
  bossHud.className = 'tc-boss-float-hud is-hidden';
  bossHud.setAttribute('role', 'status');
  bossHud.innerHTML = [
    '<div class="tc-boss-top-row">',
    '  <span class="tc-boss-sigil">' + SIGIL_SVGS.boss_crown + '</span>',
    '  <span class="tc-boss-name"></span>',
    '  <span class="tc-boss-phase-pill"></span>',
    '  <span class="tc-boss-armor-num"></span>',
    '</div>',
    '<div class="tc-boss-bar-track">',
    '  <div class="tc-boss-bar-trail"></div>',
    '  <div class="tc-boss-bar-fill"></div>',
    '</div>',
    '<div class="tc-boss-intent-row is-empty">',
    '  <span class="tc-boss-intent-ico">' + SIGIL_SVGS.boss_intent + '</span>',
    '  <span class="tc-boss-intent-text"></span>',
    '</div>',
  ].join('');
  const bossNameEl = bossHud.querySelector('.tc-boss-name');
  const bossPhaseEl = bossHud.querySelector('.tc-boss-phase-pill');
  const bossArmorEl = bossHud.querySelector('.tc-boss-armor-num');
  const bossTrailEl = bossHud.querySelector('.tc-boss-bar-trail');
  const bossFillEl = bossHud.querySelector('.tc-boss-bar-fill');
  const bossIntentRowEl = bossHud.querySelector('.tc-boss-intent-row');
  const bossIntentTextEl = bossHud.querySelector('.tc-boss-intent-text');

  // 2. Whisper bar (single line above hand, transparent/auto-hides)
  const whisperEl = document.createElement('div');
  whisperEl.className = 'tc-hand-whisper is-hidden';
  whisperEl.setAttribute('aria-live', 'polite');

  // 3. Dropzone reticles layer
  const dropLayer = document.createElement('div');
  dropLayer.className = 'tc-dropzone-layer';

  // 4. Fullscreen Rune Bezier Aim SVG (constructed via HTML5 inline SVG parser, zero xmlns URL)
  const aimHolder = document.createElement('div');
  aimHolder.innerHTML = [
    '<svg class="tc-aim-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">',
    '  <path class="tc-aim-glow" d=""></path>',
    '  <path class="tc-aim-core" d=""></path>',
    '  <circle class="tc-aim-pearl" r="3.6" cx="-20" cy="-20"></circle>',
    '  <circle class="tc-aim-pearl" r="3.2" cx="-20" cy="-20"></circle>',
    '  <circle class="tc-aim-pearl" r="2.8" cx="-20" cy="-20"></circle>',
    '  <circle class="tc-aim-pearl" r="2.4" cx="-20" cy="-20"></circle>',
    '  <circle class="tc-aim-pearl" r="2.0" cx="-20" cy="-20"></circle>',
    '  <polygon class="tc-aim-head" points="0,-10 18,0 0,10 4,0" transform="translate(-40,-40)"></polygon>',
    '</svg>',
  ].join('');
  const aimSvg = aimHolder.firstElementChild;
  const aimGlowPath = aimSvg.querySelector('.tc-aim-glow');
  const aimCorePath = aimSvg.querySelector('.tc-aim-core');
  const aimPearls = Array.from(aimSvg.querySelectorAll('.tc-aim-pearl'));
  const aimHead = aimSvg.querySelector('.tc-aim-head');

  const dragGhostEl = document.createElement('div');
  dragGhostEl.className = 'tc-drag-ghost';

  // 5. Bottom Fanned Hand Tray (no dark backing slab)
  const trayEl = document.createElement('div');
  trayEl.className = 'tc-hand-tray';

  // 5a. Left Energy Crystal Orb
  const energyWrap = document.createElement('div');
  energyWrap.className = 'tc-energy-wrap';
  const energyOrb = document.createElement('div');
  energyOrb.className = 'tc-energy-orb';
  energyOrb.setAttribute('role', 'status');
  const energyValEl = document.createElement('span');
  energyValEl.className = 'tc-energy-val';
  energyValEl.textContent = '3/3';
  const energyGlyphEl = document.createElement('span');
  energyGlyphEl.className = 'tc-energy-glyph';
  energyGlyphEl.textContent = '✦';
  energyOrb.append(energyValEl, energyGlyphEl);
  const energyCapEl = document.createElement('span');
  energyCapEl.className = 'tc-energy-caption';
  energyWrap.append(energyOrb, energyCapEl);

  // 5b. Center Fan Container
  const fanEl = document.createElement('div');
  fanEl.className = 'tc-hand-fan';
  fanEl.setAttribute('role', 'list');

  // 5c. Right Compact Action Pills
  const actionsWrap = document.createElement('div');
  actionsWrap.className = 'tc-hand-actions';

  const commitBtn = document.createElement('button');
  commitBtn.type = 'button';
  commitBtn.className = 'tc-pill-btn is-commit';

  const subRow = document.createElement('div');
  subRow.className = 'tc-act-row';

  const undoBtn = document.createElement('button');
  undoBtn.type = 'button';
  undoBtn.className = 'tc-pill-btn is-undo';

  const deckBtn = document.createElement('button');
  deckBtn.type = 'button';
  deckBtn.className = 'tc-pill-btn is-deck';

  const collapseBtn = document.createElement('button');
  collapseBtn.type = 'button';
  collapseBtn.className = 'tc-pill-btn is-collapse';
  collapseBtn.textContent = '▾';

  subRow.append(undoBtn, deckBtn, collapseBtn);
  const tip = document.createElement('span');
  tip.className = 'tc-first-cast';
  actionsWrap.append(tip, commitBtn, subRow);
  trayEl.append(energyWrap, fanEl, actionsWrap);

  // 6. Collapsed 34px Scenic Bar
  const collapsedBar = document.createElement('button');
  collapsedBar.type = 'button';
  collapsedBar.className = 'tc-hand-collapsed-bar';

  // 7. 3D Flip Inspection Modal
  const inspectModal = document.createElement('div');
  inspectModal.className = 'tc-card-back-modal';
  inspectModal.setAttribute('role', 'dialog');
  inspectModal.setAttribute('aria-modal', 'true');
  inspectModal.innerHTML = [
    '<div class="tc-flip-stage">',
    '  <div class="tc-flip-card">',
    '    <div class="tc-flip-face tc-flip-face-front">',
    '      <div class="tc-card-head">',
    '        <span class="tc-card-cost tc-modal-front-cost"></span>',
    '        <button type="button" class="tc-back-btn tc-modal-flip-a"></button>',
    '      </div>',
    '      <div class="tc-front-big-emblem"></div>',
    '      <div class="tc-front-big-title"></div>',
    '      <div class="tc-front-big-tag"></div>',
    '    </div>',
    '    <div class="tc-flip-face tc-flip-face-back">',
    '      <div class="tc-back-header">',
    '        <div class="tc-back-mini-sigil"></div>',
    '        <div class="tc-back-title-col">',
    '          <div class="tc-back-kicker"></div>',
    '          <div class="tc-back-title"></div>',
    '        </div>',
    '        <div class="tc-back-head-btns">',
    '          <button type="button" class="tc-back-btn tc-modal-flip-b"></button>',
    '          <button type="button" class="tc-back-btn is-close" aria-label="Close">×</button>',
    '        </div>',
    '      </div>',
    '      <div class="tc-back-body" tabindex="0">',
    '        <div><div class="tc-back-sec-label tc-model-label"></div><p class="tc-back-metaphor"></p></div>',
    '        <div>',
    '          <div class="tc-back-sec-label tc-sec-principle-label"></div>',
    '          <p class="tc-back-explain"></p>',
    '          <span class="tc-term-badge"></span>',
    '        </div>',
    '        <button type="button" class="tc-math-toggle"></button>',
    '        <div class="tc-math-layer">',
    '        <div>',
    '          <div class="tc-back-sec-label tc-sec-formula-label"></div>',
    '          <div class="tc-back-formula-box"></div>',
    '        </div>',
    '        <div class="tc-back-meta-row"></div>',
    '        <div class="tc-back-matrix" style="display:none"></div>',
    '        <div class="tc-code-section">',
    '          <div class="tc-back-sec-label">',
    '            <span class="tc-sec-code-label"></span>',
    '            <button type="button" class="tc-code-toggle"></button>',
    '          </div>',
    '          <pre class="tc-code-box" tabindex="0"></pre>',
    '        </div>',
    '        </div>',
    '      </div>',
    '    </div>',
    '  </div>',
    '</div>',
  ].join('');

  const mathLayer = inspectModal.querySelector('.tc-math-layer');
  const mathToggle = inspectModal.querySelector('.tc-math-toggle');
  const modalBackFace = inspectModal.querySelector('.tc-flip-face-back');
  const modalFrontFace = inspectModal.querySelector('.tc-flip-face-front');
  inspectModal.inert = true;
  const modalFrontCost = inspectModal.querySelector('.tc-modal-front-cost');
  const modalFrontEmblem = inspectModal.querySelector('.tc-front-big-emblem');
  const modalFrontTitle = inspectModal.querySelector('.tc-front-big-title');
  const modalFrontTag = inspectModal.querySelector('.tc-front-big-tag');
  const modalFlipA = inspectModal.querySelector('.tc-modal-flip-a');
  const modalFlipB = inspectModal.querySelector('.tc-modal-flip-b');
  const modalCloseBtn = inspectModal.querySelector('.is-close');
  const modalBackSigil = inspectModal.querySelector('.tc-back-mini-sigil');
  const modalBackKicker = inspectModal.querySelector('.tc-back-kicker');
  const modalBackTitle = inspectModal.querySelector('.tc-back-title');
  const modalSecPrinciple = inspectModal.querySelector('.tc-sec-principle-label');
  const modalExplain = inspectModal.querySelector('.tc-back-explain');
  const modalSecFormula = inspectModal.querySelector('.tc-sec-formula-label');
  const modalFormulaBox = inspectModal.querySelector('.tc-back-formula-box');
  const modalMetaRow = inspectModal.querySelector('.tc-back-meta-row');
  const modalMatrixEl = inspectModal.querySelector('.tc-back-matrix');
  const modalCodeSec = inspectModal.querySelector('.tc-code-section');
  const modalSecCode = inspectModal.querySelector('.tc-sec-code-label');
  const modalCodeToggle = inspectModal.querySelector('.tc-code-toggle');
  const modalCodeBox = inspectModal.querySelector('.tc-code-box');

  root.append(bossHud, whisperEl, dropLayer, aimSvg, dragGhostEl, trayEl, collapsedBar, inspectModal);
  host.appendChild(root);

  // ==================== Whisper Helper ====================
  function showWhisper(text, durationMs = 2400) {
    if (whisperTimer) {
      clearTimeout(whisperTimer);
      whisperTimer = 0;
    }
    if (!text) {
      whisperEl.textContent = '';
      whisperEl.classList.add('is-hidden');
      return;
    }
    whisperEl.textContent = text;
    whisperEl.classList.remove('is-hidden');
    if (durationMs > 0) {
      whisperTimer = setTimeout(() => {
        whisperEl.classList.add('is-hidden');
        whisperTimer = 0;
      }, durationMs);
    }
  }

  // ==================== Starburst Particle Feedback ====================
  function spawnPlayBurst(x, y) {
    const burst = document.createElement('div');
    burst.className = 'tc-play-burst';
    burst.style.left = x + 'px';
    burst.style.top = y + 'px';
    const ring = document.createElement('div');
    ring.className = 'tc-play-burst-ring';
    burst.appendChild(ring);
    for (let i = 0; i < 8; i++) {
      const ray = document.createElement('div');
      ray.className = 'tc-play-burst-ray';
      ray.style.setProperty('--ang', i * 45 + 'deg');
      burst.appendChild(ray);
    }
    root.appendChild(burst);
    setTimeout(() => {
      if (burst.parentNode) burst.parentNode.removeChild(burst);
    }, 620);
  }

  // ==================== Cabin Anchors & Dropzones ====================
  function resolveTargetsForCard(card) {
    const lang = getLang();
    const en = isEn(lang);
    const rawAnchors = (typeof getCabinAnchors === 'function' ? getCabinAnchors() : {}) || {};
    const candidates = [];
    const seen = new Set();

    const pushCandidate = (id, label, x, y, isVisible = true, priority = 1) => {
      if (!id || seen.has(id) || isVisible === false) return;
      const nx = Number(x);
      const ny = Number(y);
      if (!Number.isFinite(nx) || !Number.isFinite(ny)) return;
      if (nx < -60 || ny < -60 || nx > (window.innerWidth || 1280) + 60 || ny > (window.innerHeight || 720) + 60) return;
      seen.add(id);
      const cx = Math.max(48, Math.min(window.innerWidth - 48, nx));
      candidates.push({ id: String(id), label: label || String(id), x: cx, y: ny, priority });
    };

    const extraDropZones = []
      .concat(Array.isArray(rawAnchors.dropZones) ? rawAnchors.dropZones : [])
      .concat(Array.isArray(handOpts.dropZones) ? handOpts.dropZones : []);

    for (const dz of extraDropZones) {
      if (!dz) continue;
      const lbl = pickLoc(lang, dz.labelZh || dz.nameZh, dz.labelEn || dz.nameEn, dz.label || dz.name || dz.id);
      pushCandidate(dz.id, lbl, dz.x, dz.y, dz.visible !== false, 2);
    }

    for (const [key, val] of Object.entries(rawAnchors)) {
      if (key === 'dropZones' || !val || typeof val !== 'object') continue;
      const defLbl = ORGAN_LABELS[key] ? (en ? ORGAN_LABELS[key].en : ORGAN_LABELS[key].zh) : key;
      const lbl = pickLoc(lang, val.labelZh, val.labelEn, val.label || defLbl);
      pushCandidate(key, lbl, val.x, val.y, val.visible !== false, 1);
    }

    let filtered = candidates;
    if (card && Array.isArray(card.validTargets) && card.validTargets.length) {
      const allow = new Set(card.validTargets);
      const exact = candidates.filter(c => allow.has(c.id));
      if (exact.length > 0) filtered = exact;
    }

    if (filtered.length === 0) {
      const vw = window.innerWidth || 1280;
      const vh = window.innerHeight || 720;
      const fallbackId = (card && card.targetOrgan && card.targetOrgan !== 'any') ? card.targetOrgan : 'ship';
      const defLbl = ORGAN_LABELS[fallbackId]
        ? (en ? ORGAN_LABELS[fallbackId].en : ORGAN_LABELS[fallbackId].zh)
        : tPack().castFallback;
      filtered = [{ id: fallbackId, label: defLbl, x: vw * 0.5, y: vh * 0.44, priority: 0 }];
    }
    return filtered;
  }

  function clearDropZones() {
    dropLayer.innerHTML = '';
    activeDropZones = [];
  }

  function syncDropZonesForCard(card, hoveredId = null) {
    const targets = resolveTargetsForCard(card);
    const prevById = new Map(activeDropZones.map(z => [z.id, z]));
    const nextList = [];

    for (const t of targets) {
      let item = prevById.get(t.id);
      if (!item) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'tc-organ-dropzone';
        btn.setAttribute('data-target-id', t.id);
        const star = document.createElement('span');
        star.className = 'tc-dropzone-core-star';
        star.textContent = '✦';
        const lbl = document.createElement('span');
        lbl.className = 'tc-dropzone-label';
        lbl.textContent = t.label;
        btn.append(star, lbl);
        btn.addEventListener('click', ev => {
          ev.stopPropagation();
          if (selectedIdx >= 0 && handCards[selectedIdx]) {
            commitCardCast(handCards[selectedIdx], t.id, t.x, t.y);
          }
        });
        dropLayer.appendChild(btn);
        item = { id: t.id, label: t.label, x: t.x, y: t.y, el: btn, labelEl: lbl };
      } else {
        item.x = t.x;
        item.y = t.y;
        item.label = t.label;
        if (item.labelEl.textContent !== t.label) item.labelEl.textContent = t.label;
        prevById.delete(t.id);
      }
      item.el.style.setProperty('--anchor-x', item.x.toFixed(1) + 'px');
      item.el.style.top = item.y.toFixed(1) + 'px';
      item.el.classList.toggle('is-hovered', hoveredId === item.id);
      nextList.push(item);
    }

    for (const stale of prevById.values()) {
      if (stale.el.parentNode) stale.el.parentNode.removeChild(stale.el);
    }
    activeDropZones = nextList;
  }

  // ==================== Bezier Aiming Arc Renderer ====================
  function updateAimArc(sx, sy, ex, ey, isLocked, timeMs) {
    const vw = window.innerWidth || 1280;
    const vh = window.innerHeight || 720;
    aimSvg.setAttribute('viewBox', `0 0 ${vw} ${vh}`);
    aimSvg.classList.add('is-active');
    aimSvg.classList.toggle('is-locked', Boolean(isLocked));

    const dx = ex - sx;
    const dy = ey - sy;
    const dist = Math.hypot(dx, dy);
    const lift = Math.min(220, Math.max(70, dist * 0.36));
    const cx = sx + dx * 0.42;
    const cy = Math.min(sy, ey) - lift;
    const d = `M ${sx.toFixed(1)} ${sy.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}`;
    aimGlowPath.setAttribute('d', d);
    aimCorePath.setAttribute('d', d);

    const p0 = { x: sx, y: sy };
    const p1 = { x: cx, y: cy };
    const p2 = { x: ex, y: ey };
    const phase = reducedMotion.matches ? 0 : ((timeMs || 0) * 0.0011) % 1;
    for (let i = 0; i < aimPearls.length; i++) {
      const t = (phase + i / aimPearls.length) % 1;
      const pt = quadPoint(p0, p1, p2, t);
      aimPearls[i].setAttribute('cx', pt.x.toFixed(1));
      aimPearls[i].setAttribute('cy', pt.y.toFixed(1));
    }

    const angle = Math.atan2(ey - cy, ex - cx) * (180 / Math.PI);
    aimHead.setAttribute('transform', `translate(${ex.toFixed(1)},${ey.toFixed(1)}) rotate(${angle.toFixed(1)})`);
  }

  function hideAimArc() {
    aimSvg.classList.remove('is-active', 'is-locked');
    dragGhostEl.classList.remove('is-active');
  }

  function stopAimLoop() {
    if (rafAimId) {
      cancelAnimationFrame(rafAimId);
      rafAimId = 0;
    }
  }

  function startAimLoop() {
    if (rafAimId || destroyed) return;
    const tick = now => {
      if (destroyed) return;
      if (drag && drag.active) {
        syncDropZonesForCard(drag.card, drag.snappedTarget ? drag.snappedTarget.id : null);
        // Magnetic snap check within 78px
        let best = null;
        let bestDist = 78;
        for (const z of activeDropZones) {
          const d = Math.hypot(drag.curX - z.x, drag.curY - z.y);
          if (d < bestDist) {
            bestDist = d;
            best = z;
          }
        }
        drag.snappedTarget = best;
        for (const z of activeDropZones) {
          z.el.classList.toggle('is-hovered', Boolean(best && best.id === z.id));
        }
        const tx = best ? best.x : drag.curX;
        const ty = best ? best.y : drag.curY;
        updateAimArc(drag.originX, drag.originY, tx, ty, Boolean(best), now);
        dragGhostEl.style.setProperty('--anchor-x', drag.curX.toFixed(1) + 'px');
        dragGhostEl.style.top = drag.curY.toFixed(1) + 'px';
        dragGhostEl.textContent = best ? `${drag.card.name} → ${best.label}` : drag.card.name;
        dragGhostEl.classList.add('is-active');
        rafAimId = requestAnimationFrame(tick);
      } else if (selectedIdx >= 0 && handCards[selectedIdx]) {
        syncDropZonesForCard(handCards[selectedIdx], null);
        rafAimId = requestAnimationFrame(tick);
      } else {
        rafAimId = 0;
      }
    };
    rafAimId = requestAnimationFrame(tick);
  }

  // ==================== Cast & Selection Helpers ====================
  function clearSelection() {
    if (selectedIdx < 0) return;
    selectedIdx = -1;
    updateSlotSelectionClasses();
    clearDropZones();
    stopAimLoop();
    showWhisper('', 0);
  }

  function updateSlotSelectionClasses() {
    const slots = fanEl.querySelectorAll('.tc-card-slot');
    slots.forEach((slot, i) => {
      slot.classList.toggle('is-selected', i === selectedIdx);
    });
  }

  function selectCardByIndex(idx) {
    if (idx < 0 || idx >= handCards.length) return;
    const card = handCards[idx];
    if (card.kind === 'curse') {
      triggerCurseShake(idx);
      return;
    }
    if (card.disabled || card.cost > energy) {
      showWhisper(tPack().lowEnergy, 2200);
      return;
    }
    if (selectedIdx === idx) {
      clearSelection();
      return;
    }
    selectedIdx = idx;
    updateSlotSelectionClasses();
    audio?.cardHover?.();
    syncDropZonesForCard(card, null);
    startAimLoop();
    showWhisper(tPack().selectHint(card.name), 0);
  }

  function triggerCurseShake(idx) {
    const slot = fanEl.children[idx];
    if (slot) {
      slot.classList.remove('is-curse-shake');
      void slot.offsetWidth;
      slot.classList.add('is-curse-shake');
    }
    audio?.cardCurse?.();
    showWhisper(tPack().curseBlocked, 2600);
  }

  function commitCardCast(card, targetId, burstX, burstY) {
    clearSelection();
    hideAimArc();
    clearDropZones();
    stopAimLoop();
    if (Number.isFinite(burstX) && Number.isFinite(burstY)) {
      spawnPlayBurst(burstX, burstY);
    }
    audio?.cardPlay?.(card.cost);
    try {
      onCardPlay(card.raw || card, targetId);
    } catch (_) {}
  }

  // ==================== Render Controls & Fan ====================
  function renderControls() {
    const T = tPack();
    tip.hidden = !firstCast || !handCards.length;
    tip.textContent = isEn(getLang()) ? 'Drag a card · ? for why' : '拖牌到舱室 · 点 ? 看原理';
    energyValEl.textContent = `${energy}/${maxEnergy}`;
    energyGlyphEl.textContent = T.costUnit;
    energyCapEl.textContent = T.energyCap;
    energyOrb.classList.toggle('is-empty', energy <= 0);

    const stagedCount = Array.isArray(handOpts.stagedCards)
      ? handOpts.stagedCards.length
      : (Array.isArray(handOpts.playedCards) ? handOpts.playedCards.length : (Number(handOpts.stagedCount) || 0));
    const canUndo = handOpts.canUndo !== undefined ? Boolean(handOpts.canUndo) : stagedCount > 0;
    const canCommit = handOpts.canCommit !== undefined ? Boolean(handOpts.canCommit) : true;
    const deckCount = Number.isFinite(Number(handOpts.deckCount)) ? Number(handOpts.deckCount) : 18;

    const customCommit = pickLoc(getLang(), handOpts.commitLabelZh, handOpts.commitLabelEn, handOpts.commitLabel);
    commitBtn.textContent = customCommit || T.commit;
    commitBtn.disabled = !canCommit;
    commitBtn.classList.toggle('is-pulsing', stagedCount > 0 || handCards.filter(c => c.kind !== 'curse').length === 0);

    undoBtn.textContent = stagedCount > 0 ? `${T.undo} (${stagedCount})` : T.undo;
    undoBtn.disabled = !canUndo;

    deckBtn.textContent = T.deck(deckCount);
    collapseBtn.title = T.collapseTitle;
    collapseBtn.setAttribute('aria-label', T.collapseTitle);

    collapsedBar.innerHTML = '';
    const barSpan = document.createElement('span');
    barSpan.textContent = T.expandBar(energy, maxEnergy, handCards.length);
    collapsedBar.appendChild(barSpan);
    collapsedBar.classList.toggle('is-visible', collapsed && visible);
    trayEl.classList.toggle('is-collapsed', collapsed);
    trayEl.inert = collapsed;
    collapsedBar.inert = !collapsed;
  }

  function renderHandFan(withDealAnim = false) {
    const T = tPack();
    fanEl.innerHTML = '';
    const tier = getTier();
    trayEl.dataset.tier = tier;
    const count = handCards.length;

    if (count === 0) {
      if (handOpts.canCommit === false) return;
      const empty = document.createElement('span');
      empty.className = 'tc-empty-hand';
      empty.textContent = T.noCards;
      fanEl.appendChild(empty);
      return;
    }

    const mid = (count - 1) / 2;
    const maxSpread = count <= 3 ? 5.2 : (count <= 5 ? 8.8 : 11.5);
    const overlapPx = count <= 4 ? -10 : (count === 5 ? -15 : -22);

    handCards.forEach((card, idx) => {
      const slot = document.createElement('div');
      slot.className = 'tc-card-slot';
      slot.setAttribute('role', 'listitem');
      slot.setAttribute('data-card-id', card.id);
      const ratio = count <= 1 ? 0 : (idx - mid) / Math.max(1, mid);
      const rotDeg = ratio * maxSpread;
      const arcY = Math.round(ratio * ratio * (count <= 3 ? 6 : 14));
      slot.style.setProperty('--tc-fan-rot', rotDeg.toFixed(2) + 'deg');
      slot.style.setProperty('--tc-arc-y', arcY + 'px');
      slot.style.setProperty('--tc-z', String(idx + 2));
      slot.style.setProperty('--tc-overlap', overlapPx + 'px');
      slot.style.setProperty('--tc-deal-i', String(idx));

      if (withDealAnim) slot.classList.add('is-dealing');
      if (idx === selectedIdx) slot.classList.add('is-selected');
      if (card.kind !== 'curse' && (card.disabled || card.cost > energy)) {
        slot.classList.add('is-unaffordable');
      }

      const cardEl = document.createElement('div');
      cardEl.className = `tc-card kind-${card.kind}`;
      cardEl.style.setProperty('--tc-accent', card.accent);
      cardEl.tabIndex = 0;
      cardEl.setAttribute('aria-label', `${card.name}, ${card.cost}${T.costUnit}, ${card.brief}`);

      const accentBar = document.createElement('div');
      accentBar.className = 'tc-card-accent-bar';

      const head = document.createElement('div');
      head.className = 'tc-card-head';

      const costEl = document.createElement('span');
      costEl.className = 'tc-card-cost';
      costEl.textContent = card.kind === 'curse' ? '×' : `${card.cost}${T.costUnit}`;

      const inspectBtn = document.createElement('button');
      inspectBtn.type = 'button';
      inspectBtn.className = 'tc-card-inspect-btn';
      inspectBtn.textContent = '?';
      inspectBtn.title = T.inspectAria;
      inspectBtn.setAttribute('aria-label', T.inspectAria);
      inspectBtn.addEventListener('pointerdown', ev => ev.stopPropagation());
      inspectBtn.addEventListener('click', ev => {
        ev.stopPropagation();
        triggerInspect(card);
      });

      head.append(costEl, inspectBtn);

      cardEl.append(accentBar, head);
      appendFaceText(cardEl, card, tier);
      slot.appendChild(cardEl);

      // 3D pointer-tracked tilt + hover sound
      cardEl.addEventListener('pointerenter', () => {
        const now = Date.now();
        if (now - lastHoverSoundAt > 95) {
          lastHoverSoundAt = now;
          audio?.cardHover?.();
        }
      });

      cardEl.addEventListener('pointermove', ev => {
        if (reducedMotion.matches || (drag && drag.active)) return;
        const rect = cardEl.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const nx = (ev.clientX - rect.left) / rect.width - 0.5;
        const ny = (ev.clientY - rect.top) / rect.height - 0.5;
        cardEl.style.setProperty('--ry', (nx * 18).toFixed(1) + 'deg');
        cardEl.style.setProperty('--rx', (-ny * 16).toFixed(1) + 'deg');
      });

      cardEl.addEventListener('pointerleave', () => {
        cardEl.style.setProperty('--rx', '0deg');
        cardEl.style.setProperty('--ry', '0deg');
      });

      // Right-click opens 3D flip back
      cardEl.addEventListener('contextmenu', ev => {
        ev.preventDefault();
        ev.stopPropagation();
        triggerInspect(card);
      });

      // Pointerdown: supports drag-to-3D-organ, tap-to-select, and touch long-press inspect
      cardEl.addEventListener('pointerdown', ev => {
        if (ev.button === 2) return;
        ev.stopPropagation();
        const rect = slot.getBoundingClientRect();
        const originX = rect.left + rect.width * 0.5;
        const originY = rect.top + rect.height * 0.36;

        const lpTimer = setTimeout(() => {
          if (drag && !drag.active && drag.idx === idx) {
            cancelActiveDrag();
            triggerInspect(card);
          }
        }, 430);

        drag = {
          idx,
          card,
          slot,
          pointerId: ev.pointerId,
          startX: ev.clientX,
          startY: ev.clientY,
          curX: ev.clientX,
          curY: ev.clientY,
          originX,
          originY,
          active: false,
          snappedTarget: null,
          longPressTimer: lpTimer,
        };
      });

      fanEl.appendChild(slot);
    });
  }

  function triggerInspect(card) {
    let externalDl = null;
    if (typeof onCardInspect === 'function') {
      try {
        const res = onCardInspect(card.raw || card);
        if (res === false) return;
        if (res && typeof res === 'object') externalDl = res;
      } catch (_) {}
    }
    flipCardInspect(card.raw || card, externalDl || card.dlInspector || handOpts.dlInspector || null);
  }

  function cancelActiveDrag() {
    if (!drag) return;
    if (drag.longPressTimer) clearTimeout(drag.longPressTimer);
    if (drag.slot) drag.slot.classList.remove('is-dragging');
    drag = null;
    hideAimArc();
    if (selectedIdx < 0) {
      clearDropZones();
      stopAimLoop();
    }
  }

  // ==================== Global Pointer & Keyboard Handlers ====================
  function onGlobalPointerMove(ev) {
    if (!drag || ev.pointerId !== drag.pointerId) return;
    drag.curX = ev.clientX;
    drag.curY = ev.clientY;
    const moved = Math.hypot(ev.clientX - drag.startX, ev.clientY - drag.startY);
    if (!drag.active && moved > 9) {
      if (ev.pointerType === 'touch' && Math.abs(ev.clientX - drag.startX) > Math.abs(ev.clientY - drag.startY)
          && fanEl.scrollWidth > fanEl.clientWidth) {
        cancelActiveDrag();
        return;
      }
      if (drag.longPressTimer) {
        clearTimeout(drag.longPressTimer);
        drag.longPressTimer = 0;
      }
      if (drag.card.kind === 'curse') {
        const idx = drag.idx;
        cancelActiveDrag();
        triggerCurseShake(idx);
        return;
      }
      if (drag.card.disabled || drag.card.cost > energy) {
        cancelActiveDrag();
        showWhisper(tPack().lowEnergy, 2200);
        return;
      }
      drag.active = true;
      selectedIdx = -1;
      updateSlotSelectionClasses();
      drag.slot.classList.add('is-dragging');
      syncDropZonesForCard(drag.card, null);
      startAimLoop();
    }
  }

  function onGlobalPointerUp(ev) {
    if (!drag || ev.pointerId !== drag.pointerId) return;
    const d = drag;
    if (d.longPressTimer) clearTimeout(d.longPressTimer);

    if (!d.active) {
      // Short click/tap toggles selection
      drag = null;
      selectCardByIndex(d.idx);
      return;
    }

    // Active drag released: check magnetic snap or generous upward flick
    const snapped = d.snappedTarget;
    const vh = window.innerHeight || 720;
    let chosen = snapped;
    if (!chosen && ev.clientY < vh - 210 && activeDropZones.length === 1) {
      chosen = activeDropZones[0];
    }

    if (d.slot) d.slot.classList.remove('is-dragging');
    drag = null;

    if (chosen) {
      commitCardCast(d.card, chosen.id, chosen.x, chosen.y);
    } else {
      hideAimArc();
      clearDropZones();
      stopAimLoop();
    }
  }

  function onGlobalPointerDown(ev) {
    if (selectedIdx >= 0 && !trayEl.contains(ev.target) && !dropLayer.contains(ev.target)) {
      clearSelection();
    }
  }

  function onGlobalKeyDown(ev) {
    if (!visible) return;
    const tag = ev.target && ev.target.tagName ? ev.target.tagName.toLowerCase() : '';
    if (tag === 'input' || tag === 'textarea' || tag === 'select' || (ev.target && ev.target.isContentEditable)) {
      return;
    }
    if (inspectCard && ev.key === 'Tab') {
      const focusable = [...(inspectFlipped ? modalBackFace : modalFrontFace).querySelectorAll('button,[tabindex="0"]')]
        .filter(el => el.getClientRects().length);
      if (focusable.length) {
        ev.preventDefault();
        const idx = focusable.indexOf(document.activeElement);
        focusable[(idx + (ev.shiftKey ? -1 : 1) + focusable.length) % focusable.length].focus();
      }
      return;
    }
    if (ev.key === 'Escape') {
      if (inspectCard) {
        ev.preventDefault();
        closeInspect();
        return;
      }
      if (drag) {
        cancelActiveDrag();
        return;
      }
      if (selectedIdx >= 0) {
        clearSelection();
      }
      return;
    }
    if (inspectCard || collapsed || ev.target?.closest?.('button')) return;
    const slot = ev.target?.closest?.('.tc-card-slot');
    if (slot && (ev.key === ' ' || ev.key === 'Enter' || ev.key === '?')) {
      const idx = [...fanEl.children].indexOf(slot);
      ev.preventDefault();
      if (ev.key === '?') return triggerInspect(handCards[idx]);
      if (ev.key === ' ' || selectedIdx !== idx) return selectCardByIndex(idx);
    }
    if (ev.key >= '1' && ev.key <= '6' && !ev.metaKey && !ev.ctrlKey && !ev.altKey) {
      const idx = Number(ev.key) - 1;
      if (idx < handCards.length) {
        ev.preventDefault();
        selectCardByIndex(idx);
      }
      return;
    }
    if (ev.key === 'Enter' && !ev.repeat && selectedIdx >= 0 && handCards[selectedIdx]) {
      const targets = resolveTargetsForCard(handCards[selectedIdx]);
      if (targets.length > 0) {
        ev.preventDefault();
        commitCardCast(handCards[selectedIdx], targets[0].id, targets[0].x, targets[0].y);
      }
    }
  }

  // Wire buttons
  commitBtn.addEventListener('click', () => {
    clearSelection();
    audio?.chime?.();
    onCommitTurn();
  });

  undoBtn.addEventListener('click', () => {
    clearSelection();
    audio?.cardHover?.();
    onUndoCard();
  });

  deckBtn.addEventListener('click', () => {
    clearSelection();
    audio?.cardFlip?.();
    onOpenDeckCodex();
  });

  collapseBtn.addEventListener('click', () => setCollapsed(true));
  collapsedBar.addEventListener('click', () => setCollapsed(false));

  function syncFaceFocus() {
    modalFrontFace.inert = inspectFlipped;
    modalBackFace.inert = !inspectFlipped;
    (inspectFlipped ? modalFlipB : modalFlipA).focus({ preventScroll: true });
  }
  const toggleInspectFlip = () => {
    if (!inspectCard) return;
    inspectFlipped = !inspectFlipped;
    inspectModal.classList.toggle('is-flipped', inspectFlipped);
    syncFaceFocus();
    audio?.cardFlip?.();
  };
  modalFlipA.addEventListener('click', toggleInspectFlip);
  modalFlipB.addEventListener('click', toggleInspectFlip);
  modalCloseBtn.addEventListener('click', () => closeInspect());
  inspectModal.addEventListener('click', ev => {
    if (ev.target === inspectModal) closeInspect();
  });
  function toggleCode() {
    codeExpandedOverride = !(codeExpandedOverride ?? (getTier() === 't3'));
    renderInspectModal();
  }
  mathToggle.addEventListener('click', toggleCode);
  modalCodeToggle.addEventListener('click', toggleCode);

  window.addEventListener('pointermove', onGlobalPointerMove, { passive: true });
  window.addEventListener('pointerup', onGlobalPointerUp);
  window.addEventListener('pointercancel', cancelActiveDrag);
  window.addEventListener('pointerdown', onGlobalPointerDown);
  window.addEventListener('keydown', onGlobalKeyDown);

  // ==================== Boss Header Renderer ====================
  function renderBossHeader() {
    if (!bossState) {
      bossHud.classList.add('is-hidden');
      prevBossArmor = null;
      return;
    }
    const lang = getLang();
    const T = tPack();
    const name = pickLoc(lang, bossState.nameZh || bossState.titleZh, bossState.nameEn || bossState.titleEn, bossState.name || bossState.title) || 'Boss';
    const maxA = Math.max(1, Number(bossState.maxArmor ?? bossState.maxHp ?? bossState.maxShield ?? 100));
    const curA = Math.max(0, Math.min(maxA, Number(bossState.armor ?? bossState.hp ?? bossState.shield ?? maxA)));
    const pct = Math.round((curA / maxA) * 100);
    const turn = Number(bossState.turn ?? 1);
    const maxTurns = Number(bossState.maxTurns ?? 2);
    const phaseLabel = pickLoc(lang, bossState.phaseLabelZh, bossState.phaseLabelEn, bossState.phaseLabel) || T.turnPhase(turn, maxTurns);
    const intent = pickLoc(lang, bossState.intentZh, bossState.intentEn, bossState.intent);

    bossNameEl.textContent = name;
    bossPhaseEl.textContent = phaseLabel;
    bossArmorEl.textContent = T.armorLabel(Math.round(curA), Math.round(maxA));
    bossFillEl.style.width = pct + '%';
    bossTrailEl.style.width = pct + '%';

    if (prevBossArmor !== null && curA < prevBossArmor) {
      bossHud.classList.remove('is-damaged');
      void bossHud.offsetWidth;
      bossHud.classList.add('is-damaged');
    }
    prevBossArmor = curA;

    bossIntentRowEl.classList.remove('tone-warn', 'tone-curse', 'is-empty');
    if (intent) {
      const prefix = bossState.revived ? T.revivedTag : T.intentPrefix;
      bossIntentTextEl.textContent = prefix + intent;
      const tone = String(bossState.intentTone || '').toLowerCase();
      if (tone === 'warn' || tone === 'holdout') bossIntentRowEl.classList.add('tone-warn');
      else if (tone === 'curse') bossIntentRowEl.classList.add('tone-curse');
    } else {
      bossIntentRowEl.classList.add('is-empty');
    }
    bossHud.classList.remove('is-hidden');
  }

  // ==================== Inspect Modal Renderer ====================
  function renderInspectModal() {
    if (!inspectCard) return;
    const lang = getLang();
    const T = tPack();
    const tier = String(getTier() || 't2');
    const c = normalizeCard(inspectCard, lang);
    if (inspectTier !== tier) codeExpandedOverride = null;
    inspectTier = tier;
    const en = isEn(lang);
    const expanded = codeExpandedOverride ?? (tier === 't3');
    const dl = inspectDl || c.dlInspector || {};
    const validRows = Array.isArray(dl.matrixRows) && dl.matrixRows.length > 0 &&
      dl.matrixRows.every(row => Array.isArray(row?.values) && row.values.length && row.values.every(Number.isFinite));
    const live = validRows && !!c.targetOrgan && c.targetOrgan !== 'any' && dl.organ === c.targetOrgan;
    inspectModal.dataset.tier = tier;
    inspectModal.setAttribute('aria-label', c.name);
    modalCloseBtn.setAttribute('aria-label', en ? 'Close' : '关闭');

    modalFrontFace.className = `tc-flip-face tc-flip-face-front kind-${c.kind}`;
    modalFrontCost.textContent = c.kind === 'curse' ? '×' : `${c.cost}${T.costUnit}`;
    modalFrontEmblem.innerHTML = SIGIL_SVGS[c.sigilKey] || SIGIL_SVGS.attention_lens;
    modalFrontTitle.textContent = c.name;
    modalFrontTag.textContent = tier === 't1' ? c.brief : c.term + ' · ' + c.tagline;
    modalFlipA.textContent = T.flipBtn;
    modalFlipB.textContent = T.flipBtn;

    modalBackSigil.innerHTML = SIGIL_SVGS[c.sigilKey] || SIGIL_SVGS.attention_lens;
    modalBackKicker.textContent = T.inspectKicker;
    modalBackTitle.textContent = c.name;
    inspectModal.querySelector('.tc-model-label').textContent = en ? 'Real-world model' : '现实模型';
    inspectModal.querySelector('.tc-back-metaphor').textContent = c.metaphor;
    inspectModal.querySelector('.tc-term-badge').textContent = c.badge;
    mathToggle.hidden = tier !== 't1';
    mathToggle.textContent = en
      ? (expanded ? 'Hide math and PyTorch code ▴' : 'Show math and PyTorch code ▾')
      : (expanded ? '收起数学算式与 PyTorch 代码 ▴' : '展开数学算式与 PyTorch 代码 ▾');
    mathToggle.setAttribute('aria-expanded', String(expanded));
    mathLayer.hidden = tier === 't1' && !expanded;
    modalSecPrinciple.textContent = T.secPrinciple;
    modalExplain.textContent = c.explain;
    modalSecFormula.textContent = T.secFormula;
    const retrieval = ['rag_airship', 'curse_lost_middle'].includes(c.id) && c.formula.startsWith('K/V projection');
    modalFormulaBox.textContent = retrieval
      ? BACK_FALLBACKS.rag_hook.formula + '\n' + (en ? 'Cache cost · ' : '缓存开销 · ') + c.formula
      : c.formula;
    modalMetaRow.replaceChildren();
    const shape = c.raw.tensorShape?.trim?.() || (live && !retrieval && dl.tensorShape?.trim?.()) || c.tensorShape;
    const chips = [T.tierLabels[tier] || tier, 'Tensor · ' + shape];
    if (live && Number.isFinite(dl.loss)) chips.push('loss=' + dl.loss.toFixed(3));
    if (live && Number.isFinite(dl.entropy)) chips.push('H=' + dl.entropy.toFixed(3));
    modalMetaRow.hidden = !expanded;
    for (const label of chips) {
      const chip = document.createElement('span');
      chip.className = 'tc-meta-chip';
      chip.textContent = label;
      modalMetaRow.appendChild(chip);
    }

    modalMatrixEl.replaceChildren();
    if (live && expanded) {
      modalMatrixEl.style.display = 'flex';
      dl.matrixRows.forEach(row => {
        const rEl = document.createElement('div');
        rEl.className = 'tc-matrix-row';
        const lbl = document.createElement('span');
        lbl.className = 'tc-matrix-label';
        lbl.textContent = String(row.label || '');
        const bars = document.createElement('div');
        bars.className = 'tc-matrix-bars';
        const vals = Array.isArray(row.values) ? row.values : [];
        vals.forEach((v, vi) => {
          const pct = Math.max(0, Math.min(100, Math.round(Number(v) * 100)));
          const cell = document.createElement('div');
          cell.className = 'tc-matrix-cell';
          const fill = document.createElement('div');
          fill.className = 'tc-matrix-fill';
          fill.style.width = pct + '%';
          const txt = document.createElement('span');
          txt.className = 'tc-matrix-val';
          const colName = Array.isArray(dl.matrixLabels) && dl.matrixLabels[vi] ? `${dl.matrixLabels[vi]} ` : '';
          const scalar = v < 0 || v > 1 || /advantage|优势/i.test(colName);
          txt.textContent = colName + (scalar ? v.toFixed(2) : pct + '%');
          if (scalar) fill.style.width = '0';
          cell.append(fill, txt);
          bars.appendChild(cell);
        });
        rEl.append(lbl, bars);
        modalMatrixEl.appendChild(rEl);
      });
    } else {
      modalMatrixEl.style.display = 'none';
    }

    // 16+ Code block (open by default on t3, expandable on t1/t2; always prefer card's own code)
    modalSecCode.textContent = T.secCode;
    modalCodeSec.classList.toggle('is-collapsed', !expanded);
    modalCodeToggle.hidden = tier === 't1';
    modalCodeToggle.setAttribute('aria-expanded', String(expanded));
    modalCodeToggle.textContent = expanded ? T.hideCode : T.showCode;
    renderHighlightedCode(modalCodeBox, c.code);
  }

  // ==================== Public API Methods ====================
  function setHand(cardsArg, energyArg, maxEnergyArg, optsArg = {}) {
    let cards = cardsArg;
    let nextEnergy = energyArg;
    let nextMax = maxEnergyArg;
    let opts = optsArg || {};

    // Also accept single-object form setHand({ cards, energy, maxEnergy, ... })
    if (cardsArg && !Array.isArray(cardsArg) && typeof cardsArg === 'object') {
      cards = cardsArg.cards || cardsArg.hand || [];
      nextEnergy = cardsArg.energy;
      nextMax = cardsArg.maxEnergy;
      opts = cardsArg;
    }

    const lang = getLang();
    if (opts.dealAnim) {
      fanEl.scrollLeft = 0;
      showWhisper('');
    }
    if (firstCast && (opts.playedCards?.length || opts.stagedCards?.length)) {
      firstCast = false;
      tip.hidden = true;
      try { localStorage.setItem(hintKey, '1'); } catch (_) {}
    }
    const list = Array.isArray(cards) ? cards.map(c => normalizeCard(c, lang)) : [];
    const eVal = Number.isFinite(Number(nextEnergy)) ? Math.max(0, Number(nextEnergy)) : energy;
    const mVal = Number.isFinite(Number(nextMax)) ? Math.max(1, Number(nextMax)) : Math.max(maxEnergy, eVal, 1);

    // Check energy spend & KV water-tank refund animations
    const refundAmt = Number(opts.energyRefund ?? opts.kvRefund ?? 0);
    if (eVal < prevEnergy) {
      energyOrb.classList.remove('is-spending');
      void energyOrb.offsetWidth;
      energyOrb.classList.add('is-spending');
    }
    if (refundAmt > 0) {
      energyOrb.classList.add('is-refund');
      const pop = document.createElement('span');
      pop.className = 'tc-energy-refund-pop';
      pop.textContent = tPack().kvRefund(refundAmt);
      energyWrap.appendChild(pop);
      setTimeout(() => {
        energyOrb.classList.remove('is-refund');
        if (pop.parentNode) pop.parentNode.removeChild(pop);
      }, 1300);
    }

    // Check golden burn dissolve for dispelled curses currently displayed
    const dispelledSet = new Set(Array.isArray(opts.dispelledIds) ? opts.dispelledIds.map(String) : []);
    let waitDispel = false;
    if (dispelledSet.size > 0) {
      const slots = fanEl.querySelectorAll('.tc-card-slot');
      slots.forEach(s => {
        if (dispelledSet.has(s.getAttribute('data-card-id'))) {
          s.classList.add('is-dispelling');
          waitDispel = true;
        }
      });
      if (waitDispel) audio?.cardDispel?.();
    }

    const applyNextState = () => {
      if (destroyed) return;
      cancelActiveDrag();
      prevEnergy = eVal;
      energy = eVal;
      maxEnergy = mVal;
      handOpts = opts;
      handCards = list;
      clearSelection();
      renderControls();
      renderHandFan(Boolean(opts.dealAnim));
      if (opts.turnHint || opts.causalNotice) {
        showWhisper(opts.turnHint || opts.causalNotice, 3400);
      }
    };

    if (dispelTimer) {
      clearTimeout(dispelTimer);
      dispelTimer = 0;
    }
    if (waitDispel && !reducedMotion.matches) {
      dispelTimer = setTimeout(() => {
        dispelTimer = 0;
        applyNextState();
      }, 660);
    } else {
      applyNextState();
    }
  }

  function setBossHeader(nextBossState) {
    bossState = nextBossState || null;
    renderBossHeader();
  }

  function playDealAnim() {
    if (destroyed) return;
    audio?.cardDraw?.();
    renderHandFan(true);
  }

  function flipCardInspect(card, dlInspector = null) {
    if (!card || destroyed) return;
    if (inspectCloseTimer) {
      clearTimeout(inspectCloseTimer);
      inspectCloseTimer = 0;
    }
    clearSelection();
    cancelActiveDrag();
    if (!inspectCard) restoreFocus = document.activeElement;
    inspectCard = card;
    inspectDl = dlInspector;
    inspectModal.inert = false;
    inspectModal.querySelector('.tc-back-body').scrollTop = 0;
    codeExpandedOverride = null;
    inspectFlipped = false;
    renderInspectModal();
    inspectModal.classList.remove('is-flipped');
    inspectModal.classList.add('is-open');
    audio?.cardFlip?.();
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        if (inspectCard !== card || inspectCloseTimer || destroyed) return;
        inspectFlipped = true;
        inspectModal.classList.add('is-flipped');
        syncFaceFocus();
      });
    });
  }

  function closeInspect() {
    if (!inspectCard) return;
    if (inspectCloseTimer) {
      clearTimeout(inspectCloseTimer);
      inspectCloseTimer = 0;
    }
    inspectFlipped = false;
    inspectModal.classList.remove('is-flipped');
    inspectModal.inert = true;
    inspectCloseTimer = setTimeout(() => {
      inspectCloseTimer = 0;
      inspectModal.classList.remove('is-open');
      if (restoreFocus && !restoreFocus.isConnected) {
        const slot = [...fanEl.children].find(el => el.dataset.cardId === inspectCard.id);
        restoreFocus = slot?.querySelector('.tc-card-inspect-btn');
      }
      inspectCard = null;
      inspectDl = null;
      restoreFocus?.focus?.({ preventScroll: true });
      restoreFocus = null;
      onInspectClose?.();
    }, reducedMotion.matches ? 0 : 220);
  }

  function setVisible(nextVisible) {
    visible = Boolean(nextVisible);
    root.classList.toggle('is-hidden', !visible);
    if (!visible) {
      clearSelection();
      cancelActiveDrag();
      if (inspectCard) closeInspect();
    } else {
      renderControls();
    }
  }

  function setCollapsed(nextCollapsed) {
    collapsed = Boolean(nextCollapsed);
    if (collapsed) {
      clearSelection();
      cancelActiveDrag();
    }
    renderControls();
  }

  function isCollapsed() {
    return collapsed;
  }

  function refreshLanguage() {
    const lang = getLang();
    showWhisper('');
    handCards = handCards.map(c => normalizeCard(c.raw || c, lang));
    renderControls();
    renderHandFan(false);
    renderBossHeader();
    if (inspectCard) {
      if (onCardInspect) inspectDl = onCardInspect(inspectCard);
      renderInspectModal();
    }
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    stopAimLoop();
    if (whisperTimer) clearTimeout(whisperTimer);
    if (dispelTimer) clearTimeout(dispelTimer);
    if (inspectCloseTimer) clearTimeout(inspectCloseTimer);
    if (drag && drag.longPressTimer) clearTimeout(drag.longPressTimer);
    window.removeEventListener('pointermove', onGlobalPointerMove);
    window.removeEventListener('pointerup', onGlobalPointerUp);
    window.removeEventListener('pointercancel', cancelActiveDrag);
    window.removeEventListener('pointerdown', onGlobalPointerDown);
    window.removeEventListener('keydown', onGlobalKeyDown);
    if (root.parentNode) root.parentNode.removeChild(root);
  }

  // Initial localized labels
  renderControls();

  return {
    setHand,
    setBossHeader,
    playDealAnim,
    flipCardInspect,
    closeInspect,
    setVisible,
    setCollapsed,
    isCollapsed,
    refreshLanguage,
    destroy,
  };
}
