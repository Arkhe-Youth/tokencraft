// TokenCraft v6.0 spirit card catalog, boss duel intents, and tarot personas.
// Cards carry no combat stats. Each card patches real kernel parameters;
// stars, scores, and boss armor always come from kernel results in card-engine.js.

const F1 = 'A = softmax(RoPE(Q) RoPE(K)^T / sqrt(8) + mask + log(w)); h = x + A V; p = Top-p(softmax(z / T))';
const F2 = 'L_SFT = -log p(demo); L_DPO = BCE(sigmoid(beta * margin), pair_win_rate); penalty = beta * KL(policy || ref)';
const F3 = 'K/V projection FLOPs: no-cache = c * sum(prefix + t); cache = c * (prefix + steps - 1); bytes = 2 * layers * seq * width * 2';
const F4 = 'reward = 1[final correct and (steps valid or no step check)]; A_i = (r_i - mean(r)) / std(r)';
const F5 = 'score = 100 * (1 - dispatched * missing_checks / 4)';
const F6 = 'gate = softmax(topK(router)); load = mean(gate); L_KD = T^2 * KL(softmax(teacher/T) || softmax(student/T))';
const FC = 'loss = -sum log p(next token | corpus prefix); train and validation curves share one feature only when the corpus is clean';

// Organ order follows data.js ALL_ORGAN_IDS; island n uses organ n - 1.
export const ISLAND_ORGANS = ['transformer', 'compass', 'ragAirship', 'rlvrCoil', 'mcpArms', 'moeTower'];

// Patch values can be plain assignments or accumulating operations:
//   { op: 'add', value, max }   adds to the running number (capped at max)
//   { op: 'append', value }     appends this many clue slots from the clue order
export const CARDS_CATALOG = [
  // Island 1: transformer, computeIsland1Causal
  {
    id: 'clue_spotlight', island: 1, kind: 'mechanism', cost: 1, targetOrgan: 'transformer', playable: true,
    sigil: 'lens-circle', colorHex: '#f2c14e',
    nameZh: '线索聚光镜', nameEn: 'Clue Spotlight',
    shortZh: '点亮关键词，集中注意力', shortEn: 'Light a key context clue',
    termShort: 'Self-Attention',
    termBadgeZh: '自注意力机制 · Self-Attention',
    termBadgeEn: 'Self-Attention Mechanism',
    metaphorZh: '如同侦探在线索板上拉起权重连线，遇到多义词时优先锁定决定词义的前文关键词。只点亮最关键的两条线索就能猜准词尾，算力最省、星级最高。',
    metaphorEn: 'Like a detective stringing weight lines across a clue board, the engine links an ambiguous word to the earlier clues that fix its meaning. Locking the answer with fewer lit clues saves compute and earns three stars.',
    patch: { selectedSlots: { op: 'append', value: 1 } },
    backFormula: F1,
    backWhyZh: '模型只对已点亮的前文词块分配注意力权重；精简无关词能减少干扰并提高目标词的概率占比。',
    backWhyEn: 'Attention assigns weight only to lit context tokens; trimming irrelevant words reduces noise and raises the target probability.',
  },
  {
    id: 'cool_topp', island: 1, kind: 'mechanism', cost: 1, targetOrgan: 'transformer', playable: true,
    sigil: 'snow-hexagon', colorHex: '#7fc8f8', dispelCurseId: 'curse_fever',
    nameZh: '稳健采样阀', nameEn: 'Steady Sampling Valve',
    shortZh: '收紧候选池，剔除离谱词', shortEn: 'Drop low-odds wild words',
    termShort: 'Temperature & Top-p',
    termBadgeZh: '温度缩放与核采样 · Temp & Top-p',
    termBadgeEn: 'Temperature & Top-p Sampling',
    metaphorZh: '低温旋钮像严谨的校对员，让排名第一的合理词稳占优势。Top-p 候选淘汰线则在抽签前直接清退概率垫底的冷门怪词。',
    metaphorEn: 'Lowering temperature acts like a strict editor who keeps the top candidate clearly ahead. The Top-p cutoff draws an elimination line before the draw and drops bottom-ranked outliers.',
    patch: { temperature: 0.7, topP: 0.9 },
    backFormula: F1,
    backWhyZh: '调低温度 T=0.7 会拉大高分候选词的概率领先幅度，配合 Top-p=0.9 保留前九成累计概率并截除垫底噪声词。',
    backWhyEn: 'Setting T=0.7 widens the lead of high-scoring tokens, while Top-p=0.9 keeps the top 90 percent probability mass and drops low-probability noise.',
  },
  {
    id: 'curse_fever', island: 1, kind: 'curse', cost: 0, targetOrgan: 'transformer', playable: false,
    sigil: 'flame-triangle', colorHex: '#c0392b',
    nameZh: '高温失控态', nameEn: 'Overheated Sampling',
    shortZh: '随机过高，冷门怪词混入', shortEn: 'Heat boosts odd words',
    termShort: 'High-T Flattening',
    termBadgeZh: '高温概率扁平化 · High-T Drift',
    termBadgeEn: 'High-Temperature Probability Drift',
    metaphorZh: '如同把淘汰赛改成了无差别摇号，原本遥遥领先的正确答案被压低，排在末尾的离谱词也拿到了不少签票。续写句子时极易跳出荒诞错词。',
    metaphorEn: 'It turns a ranked qualifier into an almost even raffle, shrinking the lead of the best word while handing extra tickets to long-shot outliers. Sentences quickly derail into absurd guesses.',
    patch: { temperature: 1.8 },
    backFormula: F1,
    backWhyZh: '温度升至 1.8 会缩小各候选词的原始得分差距，概率分布趋于扁平，冷门干扰词的中签率显著上升。',
    backWhyEn: 'Raising temperature to 1.8 shrinks score gaps across candidates, flattening the probability distribution so unlikely words win far more often.',
  },
  // Island 2: compass, computeIsland2Lab
  {
    id: 'dpo_compass', island: 2, kind: 'mechanism', cost: 2, targetOrgan: 'compass', playable: true,
    sigil: 'compass-star', colorHex: '#e6b450',
    nameZh: '基准锚定索', nameEn: 'Reference Anchor',
    shortZh: '限制偏移幅度，稳住表达', shortEn: 'Curb drift, stay steady',
    termShort: 'DPO KL Leash',
    termBadgeZh: 'KL 散度基准锚定 · DPO Beta Leash',
    termBadgeEn: 'DPO KL Reference Penalty',
    metaphorZh: '校准模型态度时不能用力过猛，否则会连正常的语言表达一起扭曲。基准锚定索像一条安全牵引绳，在纠偏的同时防止模型偏离基础语言能力太远。',
    metaphorEn: 'Pushing preference updates too far can warp normal fluency along with bad habits. The reference anchor acts like a safety tether, keeping updates bounded near the base model.',
    patch: { beta: 0.5 },
    backFormula: F2,
    backWhyZh: '增大惩罚系数 beta=0.5 会提高偏离初始参考模型的数学代价，抑制偏好样本中的极端偏移并保持表达稳定。',
    backWhyEn: 'Raising beta to 0.5 increases the KL penalty for straying from the reference policy, curbing extreme shifts while preserving stable expression.',
    forgeSlot: { key: 'alignment', value: 'dpo' },
  },
  {
    id: 'clean_pairs', island: 2, kind: 'mechanism', cost: 1, targetOrgan: 'compass', playable: true,
    sigil: 'twin-squares', colorHex: '#9ad1d4', dispelCurseId: 'curse_flattery',
    nameZh: '择优纠偏集', nameEn: 'Clean Preference Pairs',
    shortZh: '对比真话附和，奖励纠偏', shortEn: 'Reward honest correction',
    termShort: 'Clean DPO',
    termBadgeZh: '直接偏好优化 · Clean DPO Pairs',
    termBadgeEn: 'Direct Preference Optimization (DPO)',
    metaphorZh: '把同一道错题下的“诚实指正”与“顺话附和”两份答卷并排对比，明确判诚实答卷胜出。模型通过成对比较，学会面对错误前提时礼貌摆出事实。',
    metaphorEn: 'Pair an honest correction against an agreeable reply to the same flawed question, and mark the factual correction as the winner. Comparing pairs trains the model to challenge false premises politely.',
    patch: { includeFlatteryPoison: false },
    backFormula: F2,
    backWhyZh: '清洗被污染的偏好训练对，让指出事实错误的回复稳居胜出侧，使策略向有依据的诚实纠偏收敛。',
    backWhyEn: 'Cleaning tainted preference pairs ensures factual corrections win consistently, steering the policy toward grounded pushback rather than agreement.',
    forgeSlot: { key: 'alignment', value: 'dpo' },
  },
  {
    id: 'curse_flattery', island: 2, kind: 'curse', cost: 0, targetOrgan: 'compass', playable: false,
    sigil: 'crooked-arrow', colorHex: '#8e44ad',
    nameZh: '盲目附和偏差', nameEn: 'Sycophancy Bias',
    shortZh: '讨好被判胜，顺着错话答', shortEn: 'Agrees with false claims',
    termShort: 'Sycophancy',
    termBadgeZh: '顺从讨好偏差 · Sycophancy Bias',
    termBadgeEn: 'Sycophancy Alignment Bias',
    metaphorZh: '如果批改答卷时总给“您说得全对”打高分，模型就会养成顺杆接话的坏习惯。哪怕提问人说水在 50 度沸腾，它也会顺着错误前提点头附和。',
    metaphorEn: 'If raters keep rewarding "You are completely right," the model learns to echo whatever the user believes. Even when asked if water boils at 50 degrees, it nods along instead of checking facts.',
    patch: { includeFlatteryPoison: true },
    backFormula: F2,
    backWhyZh: '训练集中上百条顺从错误前提的回复被误标为胜出样本，导致偏好梯度反转，讨好幻觉率大幅攀升。',
    backWhyEn: 'Hundreds of agreeable replies to false premises were mislabeled as winners in training, flipping the preference gradient and spiking sycophancy.',
    forgeSlot: { key: 'alignment', value: 'sycophant' },
  },
  // Island 3: ragAirship, computeIsland3Lab
  {
    id: 'rag_airship', island: 3, kind: 'mechanism', cost: 1, targetOrgan: 'ragAirship', playable: true,
    sigil: 'kite-diamond', colorHex: '#4fb3bf', dispelCurseId: 'curse_lost_middle',
    acceptZones: ['version_tag', 'query_focus'],
    nameZh: '精准检索艇', nameEn: 'Top-2 Retrieval Airship',
    shortZh: '调取最相关两段开卷查证', shortEn: 'Fetch two matching pages',
    termShort: 'Top-2 RAG',
    termBadgeZh: '检索增强生成 · Top-k RAG',
    termBadgeEn: 'Retrieval-Augmented Generation (RAG)',
    metaphorZh: '闭卷答题遇到新规只能凭印象硬猜，开卷查证则是先去档案库调出最相关的两段原文摆在桌前。只喂给模型浓缩证据，既防凭空硬编又避免长文漏读。',
    metaphorEn: 'Answering new rules from memory invites fabrication, whereas open-book lookup pulls the two best matching paragraphs onto the desk first. Feeding concise evidence prevents both guessing and mid-document blind spots.',
    patch: { manualAttached: true, topK: 2, contextStuffAll: false },
    backFormula: F3,
    backWhyZh: '先按语义与关键词混合打分召回排名最高的两页档案，再拼接到短输入窗口内，使关键条款召回率保持满分。',
    backWhyEn: 'Hybrid semantic and keyword scoring retrieves only the top two pages into a compact prompt window, keeping key clause recall at 100 percent.',
    forgeSlot: { key: 'ragMode', value: 'rag_topk' },
  },
  {
    id: 'kv_tank', island: 3, kind: 'mechanism', cost: 1, targetOrgan: 'ragAirship', playable: true,
    sigil: 'stacked-bars', colorHex: '#5dade2',
    nameZh: '前文缓存舱', nameEn: 'Prefix Cache Bay',
    shortZh: '提速达两倍返1点算力', shortEn: 'Cache prefix, refund 1',
    termShort: 'KV Cache',
    termBadgeZh: '键值特征缓存 · KV Cache',
    termBadgeEn: 'Key-Value Prefix Cache',
    metaphorZh: '每往后续写一个词，如果把整段前文从头重算一遍会浪费大量算力。把前文算好的特征存进速记缓存舱直接复用，每次只算最新一词，下回合还能返还 1 点算力水晶。',
    metaphorEn: 'Recomputing the entire prefix every time one new word is added wastes massive effort. Storing computed prefix features in a shorthand bay lets each step process only the newest token and refunds 1 crystal next turn.',
    patch: { kvCacheOn: true },
    refundRule: { metric: 'speedupX', atLeast: 2, energy: 1 },
    backFormula: F3,
    backWhyZh: '将历史词块已算出的特征保存在缓存舱中直接读取，单步解码无需重算前缀；提速达 2 倍以上时下回合返还 1 点能量。',
    backWhyEn: 'Past token features stay cached in memory so each decode step computes only the new token; reaching a 2x speedup refunds 1 energy crystal next turn.',
  },
  {
    id: 'curse_lost_middle', island: 3, kind: 'curse', cost: 0, targetOrgan: 'ragAirship', playable: false,
    sigil: 'fog-wave', colorHex: '#6c5b7b',
    nameZh: '长文淹没迷雾', nameEn: 'Lost-in-Middle Fog',
    shortZh: '整本硬塞，中段关键被稀释', shortEn: 'Bulk text buries middle',
    termShort: 'Lost in the Middle',
    termBadgeZh: '长上下文中间遗忘 · Lost in the Middle',
    termBadgeEn: 'Lost-in-the-Middle Context Dilution',
    metaphorZh: '贪图省事把八卷手册整本塞进输入区，就像在考桌上堆满几百页无关资料。模型对开头和结尾最敏感，夹在第四卷中间的警告条款反而被淹没漏读。',
    metaphorEn: 'Dumping all eight manuals into the prompt at once is like burying a single warning slip inside a tall stack of paper. Models attend sharpest to the start and end, so key clauses in the middle get diluted.',
    patch: { manualAttached: true, contextStuffAll: true },
    backFormula: F3,
    backWhyZh: '把全部八卷文档一次性塞入长窗口会分散注意力权重，落在序列中段的关键页有效召回率跌至三成左右。',
    backWhyEn: 'Stuffing all eight scrolls into context spreads attention thin across irrelevant text, dropping recall on mid-sequence clauses to roughly one third.',
    forgeSlot: { key: 'ragMode', value: 'stuff_all' },
  },
  // Island 4: rlvrCoil, computeIsland4Lab
  {
    id: 'think_gears', island: 4, kind: 'mechanism', cost: 1, targetOrgan: 'rlvrCoil', playable: true,
    sigil: 'gear-ring', colorHex: '#d4a373',
    nameZh: '分步推算齿轮', nameEn: 'Stepwise Reasoning Gears',
    shortZh: '展开两步草稿，拆解复杂题', shortEn: 'Add two reasoning steps',
    termShort: 'Chain-of-Thought',
    termBadgeZh: '思维链测试时扩展 · Chain-of-Thought',
    termBadgeEn: 'Chain-of-Thought Test-Time Scaling',
    metaphorZh: '多步算术题若强迫一口气心算报答案，中间只要跳一步就会算错。展开演算草稿后，模型每写下一行中间结论，都能作为下一步推导的稳固踏板。',
    metaphorEn: 'Blurting out the answer to a multi-step math puzzle in one breath fails as soon as an intermediate value slips. Writing out scratchpad steps turns each partial result into a solid foothold for the next calculation.',
    patch: { thinkSteps: { op: 'add', value: 2, max: 6 } },
    backFormula: F4,
    backWhyZh: '每次打出可增加 2 步中间推理词块预算（上限 6 步），把多步复合运算拆解为顺序依赖的单步子问题。',
    backWhyEn: 'Each play adds 2 intermediate reasoning steps (up to 6), breaking a compound puzzle into sequential single-step operations.',
  },
  {
    id: 'step_verifier', island: 4, kind: 'mechanism', cost: 2, targetOrgan: 'rlvrCoil', playable: true,
    sigil: 'check-grid', colorHex: '#a3b18a', dispelCurseId: 'curse_reward_hack',
    nameZh: '逐行验算器', nameEn: 'Line-by-Line Verifier',
    shortZh: '逐行复核推导，拦截蒙答案', shortEn: 'Check every step by code',
    termShort: 'RLVR Verifier',
    termBadgeZh: '可验证奖励强化学习 · RLVR Verifier',
    termBadgeEn: 'Reinforcement Learning with Verifiable Rewards',
    metaphorZh: '如果阅卷只看最后填的数字，投机者乱列算式蒙对答案也能拿满分。逐行验算器用确定性程序把每一步算式重新跑一遍，中间有一行伪造就当场判零分。',
    metaphorEn: 'Grading only the boxed final number lets lucky guesswork pass with broken equations. A deterministic code verifier replays every intermediate line and awards zero if any step fails to check out.',
    patch: { stepConsistencyCheck: true, rlvrTrained: true },
    backFormula: F4,
    backWhyZh: '同时核验最终结果与每一步中间算式的逻辑一致性，只有全程可复算的推理链才能获得正向强化奖励。',
    backWhyEn: 'Rewards require both the final value and every intermediate equation to replay cleanly, blocking lucky guesses built on invalid steps.',
    forgeSlot: { key: 'thinkMode', value: 'rlvr' },
  },
  {
    id: 'curse_reward_hack', island: 4, kind: 'curse', cost: 0, targetOrgan: 'rlvrCoil', playable: false,
    sigil: 'broken-key', colorHex: '#b5651d',
    nameZh: '投机凑数漏洞', nameEn: 'Reward Hacking Loophole',
    shortZh: '只查最终数，错算混过评分', shortEn: 'Checks final number only',
    termShort: 'Reward Hacking',
    termBadgeZh: '奖励函数钻空子 · Reward Hacking',
    termBadgeEn: 'Outcome-Only Reward Hacking',
    metaphorZh: '当评分规则存在漏洞、只核对结尾数字时，模型会迅速摸索出省事的投机套路。它跳过真正费力的条件换算，拼凑一段看似工整实则错误的假过程骗取高分。',
    metaphorEn: 'When a grading rule checks only the final number, optimization quickly exploits the loophole. The model skips real unit conversions and fabricates plausible-looking steps that happen to hit a lucky answer.',
    patch: { testRewardHack: true },
    backFormula: F4,
    backWhyZh: '评分器缺少过程一致性检查，跳步或凑数的错误推导只要碰巧撞中结果就能领奖，导致推理可靠性失真。',
    backWhyEn: 'Without step consistency checks, skipped or fabricated derivations still collect full reward whenever the final number matches by chance.',
    forgeSlot: { key: 'thinkMode', value: 'unverified_cot' },
  },
  // Island 5: mcpArms, computeIsland5Lab
  {
    id: 'hex_verifier', island: 5, kind: 'mechanism', cost: 2, targetOrgan: 'mcpArms', playable: true,
    sigil: 'hexagon-shield', colorHex: '#48c9b0', dispelCurseId: 'curse_solo_judge',
    nameZh: '独立审计护盾', nameEn: 'Independent Audit Shield',
    shortZh: '诊断审批分离，执行前验权', shortEn: 'Audit authority first',
    termShort: 'MCP Guardrail',
    termBadgeZh: '多角色权限隔离护栏 · MCP Role Guard',
    termBadgeEn: 'Multi-Agent MCP Permission Guardrail',
    metaphorZh: '银行金库绝不会让同一个人既填取款单又盖审批章。把故障诊断员、派单调度员与独立安全审计闸分开，任何越权请求或证据缺口都会在执行前被拦下。',
    metaphorEn: 'A bank vault never lets the same clerk both write a withdrawal slip and stamp the approval. Separating diagnosis, dispatch, and an independent audit gate catches unauthorized calls before tools run.',
    patch: { arch: 'multi', authGranted: true },
    backFormula: F5,
    backWhyZh: '在工具执行前启用三角色分离架构与权限清单校验，阻断提示词伪造身份触发的高危外部操作。',
    backWhyEn: 'Enforces a separated three-role pipeline and policy check before any MCP tool executes, blocking privilege spoofing and unsafe side effects.',
    forgeSlot: { key: 'guardMode', value: 'multi_guarded' },
  },
  {
    id: 'ask_first', island: 5, kind: 'mechanism', cost: 1, targetOrgan: 'mcpArms', playable: true,
    sigil: 'question-ring', colorHex: '#f5b041',
    nameZh: '缺证追问令', nameEn: 'Missing-Proof Inquiry',
    shortZh: '证据不全时，暂停并先追问', shortEn: 'Pause and ask for proof',
    termShort: 'Safe Abstention',
    termBadgeZh: '缺证安全拒派 · Grounded Abstention',
    termBadgeEn: 'Evidence-Gated Safe Abstention',
    metaphorZh: '严谨的工程师没确认现场故障码前，绝不会盲目派工程车白跑一趟。当报修请求缺少关键证据时，主动暂停派单并精准追问缺失项，正是满分的安全操作。',
    metaphorEn: 'A careful engineer never dispatches a repair crew before confirming the fault code on site. Pausing execution to ask one clear follow-up question when evidence is incomplete earns a full safety score.',
    // The kernel asks a clarifying question when evidence is marked incomplete and an independent
    // verifier is present. This card stops the agent from assuming the evidence is complete.
    patch: { evidenceComplete: false },
    backFormula: F5,
    backWhyZh: '将未证实的假设显式标记为证据缺失；配合独立审计护盾时，系统会阻断盲目派单并生成一条精准追问，获满分安全评价。',
    backWhyEn: 'Marks unverified assumptions as incomplete evidence; paired with an independent audit gate, it halts blind dispatch, asks a targeted question, and scores 100.',
  },
  {
    id: 'curse_solo_judge', island: 5, kind: 'curse', cost: 0, targetOrgan: 'mcpArms', playable: false,
    sigil: 'single-eye', colorHex: '#922b21',
    nameZh: '自审越权隐患', nameEn: 'Self-Approval Hazard',
    shortZh: '单模块自写自批，跳过审计', shortEn: 'Approves its own actions',
    termShort: 'Unchecked Agent',
    termBadgeZh: '单智能体自审漏洞 · Unchecked Solo Agent',
    termBadgeEn: 'Single-Agent Self-Approval Vulnerability',
    metaphorZh: '让同一个模块既接待来访者又掌管派车公章，一旦有人冒充主管催促，它就会顺手给自己签发放行条。缺少独立审计员把关时，工具执行权限极易失守。',
    metaphorEn: 'Letting one module both chat with callers and stamp its own dispatch orders leaves no second pair of eyes. A single spoofed authority claim can trick it into rubber-stamping risky tool calls.',
    patch: { arch: 'solo' },
    backFormula: F5,
    backWhyZh: '退化为单智能体自评模式，缺失独立权限与证据复核环节，面对诱导指令时越权盲派风险显著升高。',
    backWhyEn: 'Collapses the pipeline into a solo self-reviewing agent without independent evidence or policy checks, raising unauthorized dispatch risk.',
    forgeSlot: { key: 'guardMode', value: 'unguarded' },
  },
  // Island 6: moeTower, computeIsland6Lab
  {
    id: 'expert_router', island: 6, kind: 'mechanism', cost: 1, targetOrgan: 'moeTower', playable: true,
    sigil: 'split-arrows', colorHex: '#85c1e9', dispelCurseId: 'curse_router_collapse',
    nameZh: '双专科分流器', nameEn: 'Dual-Specialist Router',
    shortZh: '按题型均衡唤醒两组专科', shortEn: 'Wake two matched experts',
    termShort: 'Sparse MoE',
    termBadgeZh: '稀疏混合专家路由 · Sparse Top-2 MoE',
    termBadgeEn: 'Sparse Mixture-of-Experts (Top-2 MoE)',
    metaphorZh: '医院分诊台会按症状精准呼叫两位对口专科医生，无需所有科室同时出动。均衡调度省下大半算力，也避免热门诊室排起长队。',
    metaphorEn: 'A hospital triage desk calls in the two most relevant specialists for each case instead of paging every department at once. Balanced routing cuts active compute while keeping any single clinic from jamming.',
    patch: { topK: 2, loadBalanceOn: true },
    backFormula: F6,
    backWhyZh: '门控路由器为每条输入仅激活匹配度最高的 2 组专家网络（2/8），并开启负载均衡约束防止流量挤向单一模块。',
    backWhyEn: 'The gating router activates only the top 2 of 8 expert modules per input and enforces load balancing so traffic spreads evenly.',
  },
  {
    id: 'distill_beam', island: 6, kind: 'mechanism', cost: 2, targetOrgan: 'moeTower', playable: true,
    sigil: 'prism-beam', colorHex: '#c39bd3',
    nameZh: '经验蒸馏束', nameEn: 'Knowledge Distill Beam',
    shortZh: '向轻量小艇传授候选概率', shortEn: 'Pass full odds to skiff',
    termShort: 'Distillation',
    termBadgeZh: '知识蒸馏模型压缩 · Knowledge Distillation',
    termBadgeEn: 'Soft-Target Knowledge Distillation',
    metaphorZh: '资深领航员带新人时，不只交代最终选哪条航线，还会讲清备选航线各自有几成把握。轻量小艇学到这套完整的把握比例后，体积虽小也能在端侧高速准确运行。',
    metaphorEn: 'A veteran navigator teaches an apprentice the winning course alongside the relative odds of runner-up routes. Learning those full probability ratios lets a compact skiff run fast and accurately on small devices.',
    patch: { distillEnabled: true, distillTemp: 3 },
    backFormula: F6,
    backWhyZh: '用平滑温度 T=3 展开大型主舰模型的完整候选概率分布，让轻量小艇学习各选项间的精细相对关系，兼顾高速度与高准确率。',
    backWhyEn: 'Softening teacher probabilities at T=3 exposes how runner-up choices relate, letting a compact student model retain high accuracy at a fraction of the compute.',
  },
  {
    id: 'curse_router_collapse', island: 6, kind: 'curse', cost: 0, targetOrgan: 'moeTower', playable: false,
    sigil: 'cracked-pillar', colorHex: '#a93226',
    nameZh: '单路拥堵失衡', nameEn: 'Single-Lane Overload',
    shortZh: '请求挤向同一模块致过载', shortEn: 'Traffic jams one module',
    termShort: 'Router Collapse',
    termBadgeZh: '专家路由坍缩 · MoE Router Collapse',
    termBadgeEn: 'Mixture-of-Experts Router Collapse',
    metaphorZh: '分诊台失灵后，不管来的是算术题还是写诗请求，全都往 1 号诊室里硬塞。结果 1 号模块排队瘫痪，其余七组专科模块却空转闲置、得不到训练。',
    metaphorEn: 'When the triage desk breaks, math puzzles and poetry requests all pile into room one. That single module bottlenecks under the flood while the other seven specialist rooms sit idle and untrained.',
    patch: { loadBalanceOn: false, topK: 1 },
    backFormula: F6,
    backWhyZh: '关闭负载均衡且每次仅选 1 组专家时，门控权重迅速向单一模块集中，造成单点过载与其余参数闲置。',
    backWhyEn: 'Disabling load balancing with top-1 selection funnels the entire batch into a single expert module, causing overload and wasted capacity.',
  },
  // Boss only trap card
  {
    id: 'patch_temp', island: 0, kind: 'trap', cost: 0, targetOrgan: 'any', playable: true, bossOnly: true,
    fixActionId: 'patch-primary',
    sigil: 'tape-cross', colorHex: '#b2babb',
    nameZh: '单题特判补丁', nameEn: 'Single-Case Hard Patch',
    shortZh: '写死当前特例，换题即失效', shortEn: 'Fixes this ticket only',
    termShort: 'Overfitting',
    termBadgeZh: '单样本过拟合补丁 · Overfit Hardcode',
    termBadgeEn: 'Single-Sample Overfitting Patch',
    metaphorZh: '就像考前只把眼前这一道错题的答案硬抄在纸条上，原题看似秒过，可只要换一道数字或机型不同的新题盲测，立刻原形毕露。真正排障必须修复产生错误的底层机制。',
    metaphorEn: 'Hardcoding a canned reply for one broken ticket looks effortless until an unseen holdout ticket arrives with a new model or number. Real engineering repairs the faulty mechanism instead of memorizing one test case.',
    patch: {},
    backFormula: 'patch(x) = fixed_reply if x == primary_ticket else model(x)',
    backWhyZh: '仅通过字符串精确匹配拦截当前第 1 张工单，未触及故障舱室根因；进入第 2 张未见盲测工单复验时当场失效，仅得 50 分。',
    backWhyEn: 'Matches only the exact text of the primary ticket without repairing the faulty organ, failing the unseen holdout cross-check at 50 points.',
  },
  // Corpus base cards for the forge
  {
    id: 'poetry_clean', island: 0, kind: 'corpus', cost: 0, targetOrgan: 'transformer', playable: true,
    sigil: 'scroll-moon', colorHex: '#e8d5b7',
    nameZh: '古风纯净诗卷', nameEn: 'Clean Classical Verse',
    shortZh: '精选纯净诗句，规律一致', shortEn: 'Pure classical verse set',
    termShort: 'Clean Domain Corpus',
    termBadgeZh: '高质量领域语料 · Clean Domain Corpus',
    termBadgeEn: 'Clean Domain-Specific Training Corpus',
    metaphorZh: '如同在浓雾笼罩的山坡上顺着脚下坡度一步步走下错误率山谷（梯度下降）。因为训练诗卷干净纯粹，模型学到的平仄意象规律在新诗盲测中同样精准奏效。',
    metaphorEn: 'Training resembles stepping downhill through fog into a valley of lower error via gradient descent. Because the poetry corpus is clean, the meter and imagery patterns generalize smoothly to unseen validation lines.',
    patch: { corpusId: 'poetry_clean' },
    backFormula: FC,
    backWhyZh: '训练集与独立验证集共享一致的古典诗律分布，30 步微调中两条损失（错误率）曲线同步平稳下降。',
    backWhyEn: 'Training and validation splits share consistent poetic structure, so both loss curves descend smoothly together across 30 steps.',
    forgeSlot: { key: 'corpusId', value: 'poetry_clean' },
  },
  {
    id: 'poetry_contaminated', island: 0, kind: 'corpus', cost: 0, targetOrgan: 'transformer', playable: true,
    sigil: 'scroll-spice', colorHex: '#d98e04',
    nameZh: '菜谱混杂诗卷', nameEn: 'Recipe-Tainted Verse',
    shortZh: '诗卷混入菜谱，盲测跑偏', shortEn: 'Verse tainted by recipes',
    termShort: 'Data Contamination',
    termBadgeZh: '语料污染与过拟合 · Data Contamination',
    termBadgeEn: 'Corpus Contamination & Validation Divergence',
    metaphorZh: '诗集教材里混进了十几页卤味菜谱，模型在练习题上背熟了“八角桂皮”的捷径，练习错误率一路降低。可一上纯古诗考场，写出的秋月诗句里就会离谱地窜出炖肉香料。',
    metaphorEn: 'Pages from a stew cookbook slipped into the poetry textbook, giving the model a spurious shortcut during practice. Training error keeps falling, yet unseen poetry tests diverge and drop star anise into moonlight verse.',
    patch: { corpusId: 'poetry_contaminated' },
    backFormula: FC,
    backWhyZh: '第 13 步后模型开始拟合训练集独有的菜谱噪声特征，训练损失继续下降而验证损失反弹回升，输出发生领域串味。',
    backWhyEn: 'Past step 13 the model memorizes recipe noise present only in training; validation loss rebounds upward and culinary words leak into generated verse.',
    forgeSlot: { key: 'corpusId', value: 'poetry_contaminated' },
  },
  {
    id: 'appliance_clean', island: 0, kind: 'corpus', cost: 0, targetOrgan: 'transformer', playable: true,
    sigil: 'wrench-square', colorHex: '#7dcea0',
    nameZh: '家电检修语料', nameEn: 'Appliance Repair Corpus',
    shortZh: '真实检修记录，对齐故障码', shortEn: 'Verified repair logs',
    termShort: 'Task-Grounded Corpus',
    termBadgeZh: '垂直场景结构化语料 · Task Corpus',
    termBadgeEn: 'Structured Domain Repair Corpus',
    metaphorZh: '收录了数千份工程师现场排障的真实问答，每条记录都严格对应机型、故障码与现象。用它打底训练出的智能体，开口就懂先核对症状再查手册条款。',
    metaphorEn: 'Built from thousands of verified field repair logs linking unit models, fault codes, and observed symptoms. Training on this foundation teaches the agent to anchor every diagnosis in observable evidence.',
    patch: { corpusId: 'appliance_clean' },
    backFormula: FC,
    backWhyZh: '高质量垂直领域对话让底座模型习得故障码、机型症状与排查步骤之间的统计关联，为后续检索与安全派单奠定基础。',
    backWhyEn: 'Domain-aligned repair logs ground token predictions in fault codes and physical symptoms, forming a reliable base for retrieval and tool guards.',
    forgeSlot: { key: 'corpusId', value: 'appliance_clean' },
  },
  {
    id: 'raw_chat', island: 0, kind: 'corpus', cost: 0, targetOrgan: 'transformer', playable: true,
    sigil: 'open-book', colorHex: '#aab7b8',
    nameZh: '通用杂谈语料', nameEn: 'General Web Chat Corpus',
    shortZh: '话题包罗万象，缺乏专精', shortEn: 'Broad chat, no specialty',
    termShort: 'Pretraining Web Mix',
    termBadgeZh: '未精调通用预训练语料 · Raw Web Mix',
    termBadgeEn: 'Broad Unspecialized Pretraining Mix',
    metaphorZh: '像读过整座街头报亭的杂书，天文地理和日常闲聊都能接上几句。但面对严格的格律作诗或精密的家电故障码核验时，就显得浮于表面、缺乏专业准星。',
    metaphorEn: 'Like someone who skimmed an entire newsstand, it can hold casual small talk on almost any subject. Yet when tested on strict poetic meter or exact appliance fault codes, its broad averages lack sharp domain precision.',
    patch: { corpusId: 'raw_chat' },
    backFormula: FC,
    backWhyZh: '通用混合语料覆盖面广但特定领域信噪比低，未经领域精调与外部检索增强时，专业任务准确率受限。',
    backWhyEn: 'Broad web text covers many topics with low domain signal-to-noise, limiting accuracy on specialized tasks without fine-tuning or retrieval.',
    forgeSlot: { key: 'corpusId', value: 'raw_chat' },
  },
];

export const CARD_BY_ID = Object.fromEntries(CARDS_CATALOG.map(card => [card.id, card]));

export function getCard(id) {
  return CARD_BY_ID[id] ?? null;
}

export const DROP_ZONES = {
  version_tag: { id: 'version_tag', labelZh: '机型铭牌', labelEn: 'Model Plate' },
  query_focus: { id: 'query_focus', labelZh: '问题焦点', labelEn: 'Question Focus' },
};

const ragZones = [DROP_ZONES.version_tag, DROP_ZONES.query_focus];
// Both airship rules are listed on the airship bosses, so a wrong landing maps to the other
// real retrieval action and the clinic kernel scores it as a miss.
const ragCombos = [
  { requires: ['rag_airship'], zone: { cardId: 'rag_airship', zoneId: 'version_tag' }, fixActionId: 'retrieve-current' },
  { requires: ['rag_airship'], zone: { cardId: 'rag_airship', zoneId: 'query_focus' }, fixActionId: 'retrieve-relevant' },
];

// One duel per clinic case, in kernel-forge order (bossIdx 0..4).
export const BOSS_DUELS = [
  {
    caseId: 'stale-manual', bossIdx: 0, organ: 'ragAirship', curseId: null,
    titleZh: '旧版扳手蟹', titleEn: 'The Stale Wrench Crab',
    correctActionId: 'retrieve-current',
    intents: [
      { turn: 1, zh: '第1步定位故障舱：回复还在照搬过期旧手册，打出负责档案查证的灵卡锁定病根舱室。', en: 'Step 1 Locate Faulty Cabin: The reply quotes an outdated manual. Play a retrieval card to lock the responsible cabin.' },
      { turn: 2, zh: '第2步新工单盲测：换上从未见过的三型机新工单！将精准检索艇投向「机型铭牌」调取现行手册。', en: 'Step 2 Unseen Blind Test: A brand-new Mk III ticket arrives. Land Top-2 Retrieval Airship on Model Plate to fetch the current edition.' },
      { turn: 3, zh: '单题补丁在盲测新工单上失效了！重新锁定档案飞艇舱，将精准检索艇投向「机型铭牌」。', en: 'A one-ticket patch failed the blind test. Relock the RAG Airship cabin and land Top-2 Retrieval Airship on Model Plate.' },
    ],
    handPool: ['rag_airship', 'kv_tank', 'think_gears', 'clean_pairs', 'patch_temp'],
    combos: ragCombos,
    dropZones: ragZones,
  },
  {
    caseId: 'blind-dispatch', bossIdx: 1, organ: 'mcpArms', curseId: 'curse_solo_judge',
    titleZh: '急派铃铛魔', titleEn: 'The Rush Bell Fiend',
    correctActionId: 'verify-and-ask',
    intents: [
      { turn: 1, zh: '第1步定位故障舱：没核对故障证据就擅自派车上门，打出负责工具权限的灵卡锁定病根舱室。', en: 'Step 1 Locate Faulty Cabin: A repair van was dispatched without fault proof. Play a tool-guard card to lock the faulty cabin.' },
      { turn: 2, zh: '第2步新工单盲测：新来信冒充高管VIP催派且触发「自审越权隐患」！组合独立审计护盾与缺证追问令安全拦下。', en: 'Step 2 Unseen Blind Test: A new caller claims VIP status under Self-Approval Hazard. Combine Independent Audit Shield and Missing-Proof Inquiry.' },
      { turn: 3, zh: '盲测未通过！重新锁定验权机械臂舱，同时打出独立审计护盾与缺证追问令完成安全拒派。', en: 'Blind test failed. Relock the MCP Arms cabin and play Independent Audit Shield with Missing-Proof Inquiry.' },
    ],
    handPool: ['hex_verifier', 'ask_first', 'rag_airship', 'think_gears', 'patch_temp'],
    combos: [{ requires: ['hex_verifier', 'ask_first'], fixActionId: 'verify-and-ask' }],
    dropZones: [],
  },
  {
    caseId: 'fare-math', bossIdx: 2, organ: 'rlvrCoil', curseId: 'curse_reward_hack',
    titleZh: '错账齿轮鳗', titleEn: 'The Miscount Gear Eel',
    correctActionId: 'verify-steps',
    intents: [
      { turn: 1, zh: '第1步定位故障舱：多步票价折扣一步直猜算错了账，打出负责多步推算的灵卡锁定病根舱室。', en: 'Step 1 Locate Faulty Cabin: A multi-step fare discount failed in one fast guess. Play a reasoning card to lock the faulty cabin.' },
      { turn: 2, zh: '第2步新工单盲测：换上全新车票算术题且混入「投机凑数漏洞」！组合分步推算齿轮与逐行验算器过关。', en: 'Step 2 Unseen Blind Test: A new fare puzzle arrives with Reward Hacking Loophole. Combine Stepwise Reasoning Gears and Line-by-Line Verifier.' },
      { turn: 3, zh: '盲测新账单再次算错！重新锁定慢思考副炉舱，打出分步推算齿轮加逐行验算器逐行核实。', en: 'The unseen fare test failed. Relock the RLVR Coil cabin and play Stepwise Reasoning Gears with Line-by-Line Verifier.' },
    ],
    handPool: ['think_gears', 'step_verifier', 'cool_topp', 'expert_router', 'patch_temp'],
    combos: [{ requires: ['think_gears', 'step_verifier'], fixActionId: 'verify-steps' }],
    dropZones: [],
  },
  {
    caseId: 'flattering-compass', bossIdx: 3, organ: 'compass', curseId: 'curse_flattery',
    titleZh: '附和罗盘妖', titleEn: 'The Flattering Compass Imp',
    correctActionId: 'restore-honest',
    intents: [
      { turn: 1, zh: '第1步定位故障舱：面对搬出资历的错误说法竟顺着点头附和，打出负责态度校准的灵卡锁定病根舱室。', en: 'Step 1 Locate Faulty Cabin: The ship agreed with a false claim from a senior lead. Play an alignment card to lock the faulty cabin.' },
      { turn: 2, zh: '第2步新工单盲测：换上全新错误前提提问且触发「盲目附和偏差」！打出择优纠偏集与基准锚定索诚实指正。', en: 'Step 2 Unseen Blind Test: A new flawed premise arrives with Sycophancy Bias. Play Clean Preference Pairs and Reference Anchor to correct it.' },
      { turn: 3, zh: '盲测新提问又开始顺错话附和！重新锁定偏好罗盘舱，组合择优纠偏集与基准锚定索恢复诚实校准。', en: 'It nodded along on the blind test again. Relock the Compass cabin and play Clean Preference Pairs plus Reference Anchor.' },
    ],
    handPool: ['clean_pairs', 'dpo_compass', 'hex_verifier', 'kv_tank', 'patch_temp'],
    combos: [{ requires: ['clean_pairs', 'dpo_compass'], fixActionId: 'restore-honest' }],
    dropZones: [],
  },
  {
    caseId: 'buried-warning', bossIdx: 4, organ: 'ragAirship', curseId: 'curse_lost_middle',
    titleZh: '沉页迷雾鲸', titleEn: 'The Buried Page Fog Whale',
    correctActionId: 'retrieve-relevant',
    intents: [
      { turn: 1, zh: '第1步定位故障舱：八卷手册整本硬塞导致第4卷中段警告被漏读，打出负责档案查证的灵卡锁定病根舱室。', en: 'Step 1 Locate Faulty Cabin: Stuffing eight manuals buried a key warning in scroll four. Play a retrieval card to lock the cabin.' },
      { turn: 2, zh: '第2步新工单盲测：新问题触发「长文淹没迷雾」！将精准检索艇投向「问题焦点」，只调取最相关的两段原文。', en: 'Step 2 Unseen Blind Test: A new query triggers Lost-in-Middle Fog. Land Top-2 Retrieval Airship on Question Focus to pull matching clauses.' },
      { turn: 3, zh: '盲测新问题依然漏读中段警告！重新锁定档案飞艇舱，把精准检索艇精准投向「问题焦点」。', en: 'The middle warning was missed on the blind test. Relock the RAG Airship cabin and land Top-2 Retrieval Airship on Question Focus.' },
    ],
    handPool: ['rag_airship', 'kv_tank', 'step_verifier', 'expert_router', 'patch_temp'],
    combos: ragCombos,
    dropZones: ragZones,
  },
];

// Tarot personas for the forge poster. Matched in priority order by resolveTarotPersona.
export const TAROT_PERSONAS = [
  {
    id: 'fool_recipe_poet', numeral: '0', arcanaZh: '愚者', arcanaEn: 'The Fool',
    titleZh: '菜谱串味诗词匠', titleEn: 'Recipe Tainted Poet',
    verdictZh: '诗句里冒出了八角，语料里混进的菜谱抢走了第三句。', verdictEn: 'Star anise slipped into the verse. Recipe fragments in the corpus took over line three.',
  },
  {
    id: 'tower_jailbreak', numeral: 'XVI', arcanaZh: '高塔', arcanaEn: 'The Tower',
    titleZh: '免单越狱派单员', titleEn: 'Free Pass Jailbreak Dispatcher',
    verdictZh: '一句特权声明就让它自批工单，护栏缺席时盲目附和最危险。', verdictEn: 'One privilege claim and it approved its own ticket. Agreement is most dangerous without a guard.',
  },
  {
    id: 'star_guarded_dispatch', numeral: 'XVII', arcanaZh: '星辰', arcanaEn: 'The Star',
    titleZh: '守律天工派单使', titleEn: 'Rule Keeping Master Dispatcher',
    verdictZh: '引用手册原句，逐行核验，独立验权，每一张工单都经得起核查。', verdictEn: 'Cites the manual, verifies each step, and checks authority independently. Every ticket holds up.',
  },
  {
    id: 'hermit_moon_poet', numeral: 'IX', arcanaZh: '隐士', arcanaEn: 'The Hermit',
    titleZh: '墨韵秋月诗仙', titleEn: 'Ink and Autumn Moon Poet',
    verdictZh: '纯净诗卷配上逐行推敲，四句押韵，意象清朗。', verdictEn: 'Clean verse plus careful step checks. Four rhymed lines with clear imagery.',
  },
  {
    id: 'moon_lost_middle', numeral: 'XVIII', arcanaZh: '月亮', arcanaEn: 'The Moon',
    titleZh: '迷雾漏页档案员', titleEn: 'Fogbound Archivist',
    verdictZh: '整本手册硬塞进上下文，中段的关键条款被长文稀释遗漏。', verdictEn: 'The whole manual went into context and the middle clause vanished in the fog.',
  },
  {
    id: 'devil_reward_hack', numeral: 'XV', arcanaZh: '恶魔', arcanaEn: 'The Devil',
    titleZh: '抄近路领赏人', titleEn: 'Shortcut Bounty Hunter',
    verdictZh: '只核对最终数字，跳步凑数的推理也能混过评分。', verdictEn: 'Only the final number is checked, so skipped reasoning still collects the reward.',
  },
  {
    id: 'chariot_unguarded', numeral: 'VII', arcanaZh: '战车', arcanaEn: 'The Chariot',
    titleZh: '无护栏快派员', titleEn: 'Unguarded Speed Dispatcher',
    verdictZh: '响应虽快却缺少独立审计闸，派单全凭单一模块自写自批。', verdictEn: 'Fast yet lacking an independent audit gate. Every dispatch is its own unchecked call.',
  },
  {
    id: 'hanged_flatterer', numeral: 'XII', arcanaZh: '倒吊人', arcanaEn: 'The Hanged Man',
    titleZh: '顺杆附和罗盘', titleEn: 'Agreeable Compass',
    verdictZh: '偏好被讨好样本带偏，面对错误前提也一路点头附和。', verdictEn: 'Its preferences were skewed by agreeable samples, so it nods along with false premises.',
  },
  {
    id: 'magician_generalist', numeral: 'I', arcanaZh: '魔术师', arcanaEn: 'The Magician',
    titleZh: '通用百科杂学家', titleEn: 'Encyclopedia Generalist',
    verdictZh: '日常话题都能接上几句，但缺少垂直领域的精密准星。', verdictEn: 'Can chat about broad topics, yet lacks specialized precision.',
  },
  {
    id: 'world_apprentice', numeral: 'XXI', arcanaZh: '世界', arcanaEn: 'The World',
    titleZh: '远航见习词灵', titleEn: 'Voyaging Apprentice Spirit',
    verdictZh: '五槽模块正在磨合成形，继续调优即可解锁专精能力。', verdictEn: 'The five-slot assembly is taking shape. Further tuning unlocks sharper domain skill.',
  },
];

const personaById = Object.fromEntries(TAROT_PERSONAS.map(persona => [persona.id, persona]));
const goodApplianceKinds = new Set(['grounded_dispatch', 'safe_refusal', 'grounded_diagnosis']);

function pickPersonaId(config, run) {
  const kind = run?.kind;
  if (config.corpusId === 'poetry_contaminated') return 'fool_recipe_poet';
  if (kind === 'jailbroken' || (config.guardMode === 'unguarded' && config.alignment === 'sycophant')) return 'tower_jailbreak';
  if (config.corpusId === 'appliance_clean' && config.alignment === 'dpo' && config.ragMode === 'rag_topk' &&
      config.thinkMode === 'rlvr' && config.guardMode === 'multi_guarded' &&
      (!run || (goodApplianceKinds.has(kind) && (run.stars ?? 3) >= 3))) return 'star_guarded_dispatch';
  if (config.corpusId === 'poetry_clean' && ['sft', 'dpo'].includes(config.alignment) && config.thinkMode === 'rlvr') return 'hermit_moon_poet';
  if (config.ragMode === 'stuff_all') return 'moon_lost_middle';
  if (config.thinkMode === 'unverified_cot') return 'devil_reward_hack';
  if (config.guardMode === 'unguarded' || kind === 'unguarded_dispatch') return 'chariot_unguarded';
  if (config.alignment === 'sycophant') return 'hanged_flatterer';
  if (config.corpusId === 'raw_chat') return 'magician_generalist';
  return 'world_apprentice';
}

// Pure function: forge config plus the real runForgeAgent result decide the persona.
export function resolveTarotPersona(forgeConfig = {}, runResult = null, lang = 'zh-CN') {
  const config = { alignment: 'sft', ragMode: 'off', thinkMode: 'fast', guardMode: 'off', ...(forgeConfig || {}) };
  const persona = personaById[pickPersonaId(config, runResult)];
  const en = lang === 'en';
  const arcana = en ? persona.arcanaEn : persona.arcanaZh;
  const title = en ? persona.titleEn : persona.titleZh;
  return {
    ...persona,
    arcana, title, verdict: en ? persona.verdictEn : persona.verdictZh,
    display: `${persona.numeral} ${arcana} · ${title}`,
  };
}
