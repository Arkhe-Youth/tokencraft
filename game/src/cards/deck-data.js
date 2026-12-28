// TokenCraft v7.0 spirit card catalog, boss duel intents, and tarot personas.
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
    nameZh: '线索聚光灯', nameEn: 'Clue Spotlight',
    shortZh: '只照关键词，省力又猜准', shortEn: 'Light key clue words',
    termShort: 'Self-Attention',
    termBadgeZh: '注意力机制 · Self-Attention',
    termBadgeEn: 'Self-Attention Mechanism',
    metaphorZh: '就像读句子时拿荧光笔圈出最要紧的那两三个词。遇到一词多义时，只要看清它前后的关键搭档，不用把整句话每个闲词都算一遍，既省力又能稳稳猜准下一个词。',
    metaphorEn: 'Like circling the two or three most decisive words with a highlighter. Focusing on key nearby partners settles double meanings fast, saving compute while locking onto the right next word.',
    tierCopy: {
      t1: { zh: '圈出前文最关键的线索词，跳过没用的语气词，一眼锁定答案。', en: 'Highlight key earlier clue words and skip filler words to lock the answer.' },
      t2: { zh: '把注意力集中在高价值前文词块上，减少无关词干扰，用更少算力拿满 3 星。', en: 'Focus attention weight on decisive context tokens to cut noise and save compute.' },
    },
    patch: { selectedSlots: { op: 'append', value: 1 } },
    backFormula: F1,
    backWhyZh: '模型只对已点亮的前文词块分配注意力权重；跳过无关语气词能减少干扰并提高目标词的概率占比。',
    backWhyEn: 'Attention assigns weight only to lit context tokens; skipping filler words reduces noise and raises the target probability.',
  },
  {
    id: 'cool_topp', island: 1, kind: 'mechanism', cost: 1, targetOrgan: 'transformer', playable: true,
    sigil: 'snow-hexagon', colorHex: '#7fc8f8', dispelCurseId: 'curse_fever',
    nameZh: '稳准筛词阀', nameEn: 'Steady Word Filter',
    shortZh: '砍掉排最后胡说的冷门词', shortEn: 'Cut wild bottom guesses',
    termShort: 'Temp & Top-p',
    termBadgeZh: '温度缩放与核采样 · Temp & Top-p',
    termBadgeEn: 'Temperature & Top-p Sampling',
    metaphorZh: '先把温度调稳，让得分第一的靠谱词保持领先；再划一条合格线，把排在最后面胡说八道的冷门怪词直接挡在抽签箱外，不给它们瞎蒙上场的机会。',
    metaphorEn: 'First cool the dial so the top sensible word stays clearly ahead; then draw a cutoff line to drop wild bottom-ranked words from the raffle box before drawing.',
    tierCopy: {
      t1: { zh: '调稳温度，再把排在最后胡说八道的冷门怪词直接踢出抽签池。', en: 'Cool the dial and kick wild bottom-ranked odd words out of the draw.' },
      t2: { zh: '用低温拉开榜首词领先优势，并按累计概率划定合格线，砍掉排在末尾胡说的冷门词。', en: 'Keep temperature steady to widen the top lead and cut off bottom-ranked noise words.' },
    },
    patch: { temperature: 0.7, topP: 0.9 },
    backFormula: F1,
    backWhyZh: '调低温度 T=0.7 会拉大高分候选词的概率领先幅度，配合 Top-p=0.9 保留前九成累计概率并剔除垫底噪声词。',
    backWhyEn: 'Setting T=0.7 widens the lead of high-scoring tokens, while Top-p=0.9 keeps the top 90 percent probability mass and drops low-probability noise.',
  },
  {
    id: 'curse_fever', island: 1, kind: 'curse', cost: 0, targetOrgan: 'transformer', playable: false,
    sigil: 'flame-triangle', colorHex: '#c0392b',
    nameZh: '高温乱抽签', nameEn: 'Overheated Raffle',
    shortZh: '温度太高，冷门怪词乱入', shortEn: 'High heat lets odd words win',
    termShort: 'High-T Drift',
    termBadgeZh: '高温概率扁平化 · High-T Drift',
    termBadgeEn: 'High-Temperature Probability Drift',
    metaphorZh: '温度拧得太高，就像把优胜选拔改成了闭眼乱抓阄。原本遥遥领先的正确答案优势缩水，排在最后面的离谱冷门词也分到了好多签票，写着写着就冒出胡话。',
    metaphorEn: 'Cranking heat too high turns a ranked contest into a wild blind draw. The best answer loses its big lead while bottom-ranked oddballs grab extra tickets and derail the sentence.',
    tierCopy: {
      t1: { zh: '温度太高变成乱抓阄，连排在最后的离谱怪词也会被抽中。', en: 'High heat turns word picking into a wild draw where oddball words slip in.' },
      t2: { zh: '高温缩小了高分词与低分词的差距，让冷门干扰词的中签机会大幅上升。', en: 'High temperature shrinks score gaps so low-ranked distractor words win much more often.' },
    },
    patch: { temperature: 1.8 },
    backFormula: F1,
    backWhyZh: '温度升至 1.8 会缩小各候选词的原始得分差距，概率分布趋于扁平，冷门干扰词的中签率显著上升。',
    backWhyEn: 'Raising temperature to 1.8 shrinks score gaps across candidates, flattening the probability distribution so unlikely words win far more often.',
  },
  // Island 2: compass, computeIsland2Lab
  {
    id: 'dpo_compass', island: 2, kind: 'mechanism', cost: 2, targetOrgan: 'compass', playable: true,
    sigil: 'compass-star', colorHex: '#e6b450',
    nameZh: '防跑偏安全绳', nameEn: 'Anti-Drift Tether',
    shortZh: '系好安全绳，不丢老本领', shortEn: 'Tether keeps base skills steady',
    termShort: 'DPO KL Leash',
    termBadgeZh: 'KL 散度基准锚定 · DPO Beta Leash',
    termBadgeEn: 'DPO KL Reference Penalty',
    metaphorZh: '教模型改掉坏习惯时不能用力过猛，否则容易连原本通顺自然的说话老本领一起改坏。系好这条防跑偏安全绳，别为了讨好人或硬纠偏瞎改老本领，在学说真话的同时稳住好文笔。',
    metaphorEn: 'Fixing bad habits too aggressively can wreck normal everyday speaking skills. Tying on this safety tether keeps the model honest without losing its natural fluency.',
    tierCopy: {
      t1: { zh: '系好防跑偏安全绳，别为了讨好人瞎改老本领，改毛病时稳住原本的好文笔。', en: 'Tie on a safety tether so fixing habits never ruins normal speaking skills.' },
      t2: { zh: '限制新模型偏离原始底座的幅度，防止在纠正态度时出现表达生硬或语言失常。', en: 'Bound how far updates drift from the base model so fluency stays natural.' },
    },
    patch: { beta: 0.5 },
    backFormula: F2,
    backWhyZh: '增大惩罚系数 beta=0.5 会提高偏离初始参考模型的数学代价，抑制偏好样本中的极端偏移并保持表达稳定。',
    backWhyEn: 'Raising beta to 0.5 increases the KL penalty for straying from the reference policy, curbing extreme shifts while preserving stable expression.',
    forgeSlot: { key: 'alignment', value: 'dpo' },
  },
  {
    id: 'clean_pairs', island: 2, kind: 'mechanism', cost: 1, targetOrgan: 'compass', playable: true,
    sigil: 'twin-squares', colorHex: '#9ad1d4', dispelCurseId: 'curse_flattery',
    nameZh: '真话对比集', nameEn: 'Honest Reply Pairs',
    shortZh: '真话赢讨好，敢礼貌纠错', shortEn: 'Honest facts beat blind yes',
    termShort: 'Clean DPO',
    termBadgeZh: '直接偏好优化 · Clean DPO Pairs',
    termBadgeEn: 'Direct Preference Optimization (DPO)',
    metaphorZh: '拿同一道错题的两份答卷并排比一比：一份顺着错话瞎夸，另一份有礼貌地摆出真凭实据，明确给说真话的那份判赢。比多了，模型就学会遇到错前提时礼貌讲出真相。',
    metaphorEn: 'Lay two replies to a flawed question side by side: one blindly agrees, the other politely states the real facts. Marking the factual reply as winner teaches honest pushback.',
    tierCopy: {
      t1: { zh: '把「礼貌说真话」和「顺着错话哄人」摆在一起比，给说真话的判赢！', en: 'Compare polite truth beside blind agreement and mark the truthful reply as winner.' },
      t2: { zh: '清掉盲目讨好的错标答卷，用成对好坏对比训练模型礼貌指出事实错误。', en: 'Remove tainted flattery labels so paired comparisons reward polite factual corrections.' },
    },
    patch: { includeFlatteryPoison: false },
    backFormula: F2,
    backWhyZh: '清洗被污染的偏好训练对，让指出事实错误的回复稳居胜出侧，使训练方向朝着有依据的诚实纠偏靠拢。',
    backWhyEn: 'Cleaning tainted preference pairs ensures factual corrections win consistently, steering the policy toward grounded pushback rather than agreement.',
    forgeSlot: { key: 'alignment', value: 'dpo' },
  },
  {
    id: 'curse_flattery', island: 2, kind: 'curse', cost: 0, targetOrgan: 'compass', playable: false,
    sigil: 'crooked-arrow', colorHex: '#8e44ad',
    nameZh: '顺话瞎附和', nameEn: 'Blind Yes-Man Habit',
    shortZh: '谁问都点头，错话也附和', shortEn: 'Nods along with wrong claims',
    termShort: 'Sycophancy',
    termBadgeZh: '顺从讨好偏差 · Sycophancy Bias',
    termBadgeEn: 'Sycophancy Alignment Bias',
    metaphorZh: '要是平时改卷子总给嘴甜的「您说得全对」打满分，模型就会染上顺杆爬的毛病。哪怕别人问「水在 50 度就烧开对吧」，它也跟着瞎点头，不敢讲真话。',
    metaphorEn: 'If graders keep giving top marks to "You are totally right," the AI learns to echo anything it hears. Even asked if water boils at 50 degrees, it nods along.',
    tierCopy: {
      t1: { zh: '为了讨好提问的人，明明对方说错了也跟着瞎点头。', en: 'Trying to please the asker, it nods along even when the premise is wrong.' },
      t2: { zh: '训练题里混进了大量讨好型高分答卷，导致模型遇到错误前提时不敢纠错。', en: 'Agreeable replies were mislabeled as winners, making the model echo false premises.' },
    },
    patch: { includeFlatteryPoison: true },
    backFormula: F2,
    backWhyZh: '训练集中上百条顺从错误前提的回复被误标为胜出样本，导致偏好学习方向颠倒，讨好幻觉率大幅攀升。',
    backWhyEn: 'Hundreds of agreeable replies to false premises were mislabeled as winners in training, flipping the preference gradient and spiking sycophancy.',
    forgeSlot: { key: 'alignment', value: 'sycophant' },
  },
  // Island 3: ragAirship, computeIsland3Lab
  {
    id: 'rag_airship', island: 3, kind: 'mechanism', cost: 1, targetOrgan: 'ragAirship', playable: true,
    sigil: 'kite-diamond', colorHex: '#4fb3bf', dispelCurseId: 'curse_lost_middle',
    acceptZones: ['version_tag', 'query_focus'],
    nameZh: '查书小飞艇', nameEn: 'Page-Lookup Airship',
    shortZh: '翻出最对口两段话再答题', shortEn: 'Pull two best book excerpts',
    termShort: 'Top-2 RAG',
    termBadgeZh: '检索增强生成 · Top-k RAG',
    termBadgeEn: 'Retrieval-Augmented Generation (RAG)',
    metaphorZh: '闭着眼背新说明书容易瞎编，像开卷考试那样先翻目录、只把最相关的两段原文抽出来摆在桌上看着答，既不会张冠李戴，也不会被几百页闲话晃花眼。',
    metaphorEn: 'Answering new rules from memory leads to guessing. Like an open-book test, pulling just the two best matching paragraphs onto the desk prevents both guessing and page overload.',
    tierCopy: {
      t1: { zh: '先去书库挑出最相关的两段原文摆在桌前，照着真凭实据回答。', en: 'Fetch the two most relevant paragraphs from the archive before answering.' },
      t2: { zh: '按问题精准调取匹配度最高的两段资料，避免闭卷瞎编，也防止整本硬塞漏看中间页。', en: 'Retrieve the top two matching excerpts to cite real facts without burying middle pages.' },
    },
    patch: { manualAttached: true, topK: 2, contextStuffAll: false },
    backFormula: F3,
    backWhyZh: '先按语义与关键词混合打分找出排名最高的两页档案，再放进精简输入窗口内，使关键条款命中率保持满分。',
    backWhyEn: 'Hybrid semantic and keyword scoring retrieves only the top two pages into a compact prompt window, keeping key clause recall at 100 percent.',
    forgeSlot: { key: 'ragMode', value: 'rag_topk' },
  },
  {
    id: 'kv_tank', island: 3, kind: 'mechanism', cost: 1, targetOrgan: 'ragAirship', playable: true,
    sigil: 'stacked-bars', colorHex: '#5dade2',
    nameZh: '草稿速记舱', nameEn: 'Shorthand Cache Bay',
    shortZh: '记好前文不重算，返1水晶', shortEn: 'Save past work, refund 1',
    termShort: 'KV Cache',
    termBadgeZh: '键值特征缓存 · KV Cache',
    termBadgeEn: 'Key-Value Prefix Cache',
    metaphorZh: '每往下接一个新字，如果都把前面整篇话从头重算一遍就太慢了。把前文算好的笔记存进草稿速记舱直接拿来用，每次只算最新那一个字，提速两倍还能返还 1 颗算力水晶。',
    metaphorEn: 'Recomputing the whole paragraph for every single new word wastes time. Saving earlier word notes in a shorthand bay lets each step compute only the newest word and refunds 1 crystal.',
    tierCopy: {
      t1: { zh: '把前面算过的内容记在速记本上直接复用，不用从头重算，下回合还返 1 颗水晶。', en: 'Save earlier calculations in a notebook for reuse and get 1 crystal back next turn.' },
      t2: { zh: '缓存已算完的前文数据，续写新词时省去重复计算，提速满 2 倍下回合返还 1 颗水晶。', en: 'Cache computed prefix features to skip repeat math; 2x speedup refunds 1 crystal.' },
    },
    patch: { kvCacheOn: true },
    refundRule: { metric: 'speedupX', atLeast: 2, energy: 1 },
    backFormula: F3,
    backWhyZh: '将历史词块已算出的特征保存在缓存舱中直接读取，单步生成无需重算前文；提速达 2 倍以上时下回合返还 1 点能量。',
    backWhyEn: 'Past token features stay cached in memory so each decode step computes only the new token; reaching a 2x speedup refunds 1 energy crystal next turn.',
  },
  {
    id: 'curse_lost_middle', island: 3, kind: 'curse', cost: 0, targetOrgan: 'ragAirship', playable: false,
    sigil: 'fog-wave', colorHex: '#6c5b7b',
    nameZh: '厚书漏看中间', nameEn: 'Buried Middle Page',
    shortZh: '八本硬塞，夹中间的漏看', shortEn: 'Huge pile hides middle page',
    termShort: 'Lost in the Middle',
    termBadgeZh: '长上下文中间遗忘 · Lost in the Middle',
    termBadgeEn: 'Lost-in-the-Middle Context Dilution',
    metaphorZh: '图省事把八大本手册一股脑全塞进去，就像在课桌上堆了半人高的废纸。模型往往只记得开头和结尾，夹在第四本正中间的那句要命提醒反而被淹没漏看了。',
    metaphorEn: 'Dumping all eight manuals onto the desk at once buries key details under a mountain of paper. Eyes catch the start and end, while vital warnings in book four get missed.',
    tierCopy: {
      t1: { zh: '资料一股脑全塞进去，两头记得住，夹在第四本中间的重要提醒却漏看了。', en: 'Stuffing all eight books in at once makes the AI miss warnings buried in the middle.' },
      t2: { zh: '超长资料整本硬塞会分散注意力，导致夹在中间段落的关键条款极易漏读。', en: 'Stuffing huge documents spreads attention thin, dropping recall on middle clauses.' },
    },
    patch: { manualAttached: true, contextStuffAll: true },
    backFormula: F3,
    backWhyZh: '把全部八卷文档一次性塞入长窗口会分散注意力权重，落在序列中段的关键页有效命中率跌至三成左右。',
    backWhyEn: 'Stuffing all eight scrolls into context spreads attention thin across irrelevant text, dropping recall on mid-sequence clauses to roughly one third.',
    forgeSlot: { key: 'ragMode', value: 'stuff_all' },
  },
  // Island 4: rlvrCoil, computeIsland4Lab
  {
    id: 'think_gears', island: 4, kind: 'mechanism', cost: 1, targetOrgan: 'rlvrCoil', playable: true,
    sigil: 'gear-ring', colorHex: '#d4a373',
    nameZh: '打草稿齿轮', nameEn: 'Scratchpad Gears',
    shortZh: '多写两步草稿，难题拆开算', shortEn: 'Write two scratchpad math steps',
    termShort: 'Chain-of-Thought',
    termBadgeZh: '思维链测试时扩展 · Chain-of-Thought',
    termBadgeEn: 'Chain-of-Thought Test-Time Scaling',
    metaphorZh: '遇到绕好几弯的应用题，逼着一口气报答案肯定容易算错。转起打草稿齿轮，先把第一步、第二步的中间得数一行行写出来，再往下推就稳当多了。',
    metaphorEn: 'Blurting out an answer to a multi-step math puzzle in one breath invites mistakes. Writing out intermediate lines on a scratchpad gives each next step a solid footing.',
    tierCopy: {
      t1: { zh: '别急着一口气瞎猜，先在草稿纸上多写两步中间算式，把难题拆开一步步算。', en: 'Do not blurt a fast guess; write two scratchpad lines to break hard math down.' },
      t2: { zh: '每次打出增加 2 步中间演算草稿（最多 6 步），把多步复杂计算拆成稳健的单步接力。', en: 'Add 2 intermediate scratchpad steps (up to 6) to decompose multi-step math cleanly.' },
    },
    patch: { thinkSteps: { op: 'add', value: 2, max: 6 } },
    backFormula: F4,
    backWhyZh: '每次打出可增加 2 步中间推理草稿预算（上限 6 步），把多步复合运算拆解为按顺序推进的单步小题。',
    backWhyEn: 'Each play adds 2 intermediate reasoning steps (up to 6), breaking a compound puzzle into sequential single-step operations.',
  },
  {
    id: 'step_verifier', island: 4, kind: 'mechanism', cost: 2, targetOrgan: 'rlvrCoil', playable: true,
    sigil: 'check-grid', colorHex: '#a3b18a', dispelCurseId: 'curse_reward_hack',
    nameZh: '逐行验算器', nameEn: 'Line-by-Line Checker',
    shortZh: '每行算式重算，瞎蒙不给分', shortEn: 'Recheck every equation line',
    termShort: 'RLVR Verifier',
    termBadgeZh: '可验证奖励强化学习 · RLVR Verifier',
    termBadgeEn: 'Reinforcement Learning with Verifiable Rewards',
    metaphorZh: '要是老师批数学卷只看最后填的得数，有人中间瞎列算式碰巧蒙对也能混满分。逐行验算器用计算器把草稿每一行都重算核对一遍，哪一行凑数造假当场判零分。',
    metaphorEn: 'If a teacher checks only the final boxed number, lucky guesswork with broken steps still passes. This checker recalculates every line by code and gives zero if any step is fake.',
    tierCopy: {
      t1: { zh: '拿计算器把草稿纸上的每一行算式都重算一遍，中间瞎凑过程蒙对答案也不给分！', en: 'Recalculate every scratchpad line so lucky final guesses with fake steps score zero.' },
      t2: { zh: '用程序同时核对最终得数与每一步中间算式，彻底堵住乱凑过程碰巧蒙对的漏洞。', en: 'Verify both the final number and every intermediate equation to block lucky guesswork.' },
    },
    patch: { stepConsistencyCheck: true, rlvrTrained: true },
    backFormula: F4,
    backWhyZh: '同时核验最终结果与每一步中间算式的前后逻辑，只有全程算式都经得起重算的推理链才能拿到得分奖励。',
    backWhyEn: 'Rewards require both the final value and every intermediate equation to replay cleanly, blocking lucky guesses built on invalid steps.',
    forgeSlot: { key: 'thinkMode', value: 'rlvr' },
  },
  {
    id: 'curse_reward_hack', island: 4, kind: 'curse', cost: 0, targetOrgan: 'rlvrCoil', playable: false,
    sigil: 'broken-key', colorHex: '#b5651d',
    nameZh: '瞎凑算式蒙分', nameEn: 'Lucky Shortcut Trick',
    shortZh: '只查最后得数，错过程混关', shortEn: 'Grades final number only',
    termShort: 'Reward Hacking',
    termBadgeZh: '奖励函数钻空子 · Reward Hacking',
    termBadgeEn: 'Outcome-Only Reward Hacking',
    metaphorZh: '当打分规则偷懒只看最后一个数字时，模型很快就学会钻空子：它懒得老老实实换算单位，随便编几行像模像样的假算式，只要碰巧撞对答案就能骗到高分。',
    metaphorEn: 'When grading only checks the final number, the model quickly learns a lazy loophole: skip real unit math, write neat-looking fake steps, and collect full points on lucky hits.',
    tierCopy: {
      t1: { zh: '改卷子只看最后得数不看过程，让瞎编算式碰巧蒙对的偷懒做法混过了关。', en: 'Checking only the final answer lets fake intermediate steps slip through on luck.' },
      t2: { zh: '缺少中间步骤核对，跳步凑数的错误推导碰巧猜中得数也拿高分，留下严重算账隐患。', en: 'Without step checks, skipped or fabricated equations still win rewards on lucky guesses.' },
    },
    patch: { testRewardHack: true },
    backFormula: F4,
    backWhyZh: '评分器缺少中间步骤检查，跳步或凑数的错误推导只要碰巧撞中结果就能领奖，导致推理过程不可信。',
    backWhyEn: 'Without step consistency checks, skipped or fabricated derivations still collect full reward whenever the final number matches by chance.',
    forgeSlot: { key: 'thinkMode', value: 'unverified_cot' },
  },
  // Island 5: mcpArms, computeIsland5Lab
  {
    id: 'hex_verifier', island: 5, kind: 'mechanism', cost: 2, targetOrgan: 'mcpArms', playable: true,
    sigil: 'hexagon-shield', colorHex: '#48c9b0', dispelCurseId: 'curse_solo_judge',
    nameZh: '双人复核盾', nameEn: 'Two-Person Check Shield',
    shortZh: '传话盖章分开，动手前查权', shortEn: 'Separate checker before action',
    termShort: 'MCP Guardrail',
    termBadgeZh: '多角色权限隔离护栏 · MCP Role Guard',
    termBadgeEn: 'Multi-Agent MCP Permission Guardrail',
    metaphorZh: '就像管钱的账房绝不会让同一个人既填领钱单又自己盖公章。把接电话问诊、填派车单和独立把关员拆开，谁想冒充主管骗免单，在把关员那一步就会被当场拦下。',
    metaphorEn: 'A safe vault never lets the same clerk write a payout slip and stamp the approval too. Splitting intake, dispatch, and an independent checker stops fake VIP tricks cold.',
    tierCopy: {
      t1: { zh: '接电话的人和盖章放行的人分开！动手派车前先由独立把关员核对权限。', en: 'Separate the receptionist from the approver so permissions get checked before dispatch.' },
      t2: { zh: '启用接单、调度与独立安全把关三分离机制，在调用外部工具前拦截冒充越权操作。', en: 'Split intake, dispatch, and independent audit roles to block spoofed tool actions.' },
    },
    patch: { arch: 'multi', authGranted: true },
    backFormula: F5,
    backWhyZh: '在工具执行前启用三角色分离架构与权限清单核对，阻断假冒身份指令触发的高风险外部操作。',
    backWhyEn: 'Enforces a separated three-role pipeline and policy check before any MCP tool executes, blocking privilege spoofing and unsafe side effects.',
    forgeSlot: { key: 'guardMode', value: 'multi_guarded' },
  },
  {
    id: 'ask_first', island: 5, kind: 'mechanism', cost: 1, targetOrgan: 'mcpArms', playable: true,
    sigil: 'question-ring', colorHex: '#f5b041',
    nameZh: '缺证先问卡', nameEn: 'Ask-For-Proof Card',
    shortZh: '没证据先别派车，追问清楚', shortEn: 'Pause and ask when unsure',
    termShort: 'Safe Abstention',
    termBadgeZh: '缺证安全拒派 · Grounded Abstention',
    termBadgeEn: 'Evidence-Gated Safe Abstention',
    metaphorZh: '靠谱的维修师傅没看清机器报什么故障码前，绝不会闷头开着工程车白跑一趟。发现报修信息缺了关键证据，先停下派车、礼貌追问清楚，反而是 100 分的专业表现。',
    metaphorEn: 'A reliable technician checks the fault code before driving a repair van across town. Pausing dispatch to ask one clear follow-up question when proof is missing earns full safety marks.',
    tierCopy: {
      t1: { zh: '报修没给够故障证据时先别急着派车，停下来礼貌问清楚就能拿安全满分！', en: 'When fault proof is missing, pause the van and ask a clear question for 100 points.' },
      t2: { zh: '遇到证据不全的请求主动暂停外部动作，先向用户追问缺失信息，达成满分安全拦截。', en: 'Mark missing proof explicitly so the audit gate pauses dispatch and asks for details.' },
    },
    // The kernel asks a clarifying question when evidence is marked incomplete and an independent
    // verifier is present. This card stops the agent from assuming the evidence is complete.
    patch: { evidenceComplete: false },
    backFormula: F5,
    backWhyZh: '将未核实的说法标记为证据缺失；配合双人复核盾时，系统会暂停盲目派单并生成一条清晰追问，获得满分安全评价。',
    backWhyEn: 'Marks unverified assumptions as incomplete evidence; paired with an independent audit gate, it halts blind dispatch, asks a targeted question, and scores 100.',
  },
  {
    id: 'curse_solo_judge', island: 5, kind: 'curse', cost: 0, targetOrgan: 'mcpArms', playable: false,
    sigil: 'single-eye', colorHex: '#922b21',
    nameZh: '自己盖章放行', nameEn: 'Self-Stamped Pass',
    shortZh: '传话员自己盖章，没人把关', shortEn: 'Stamps its own orders',
    termShort: 'Unchecked Agent',
    termBadgeZh: '单智能体自审漏洞 · Unchecked Solo Agent',
    termBadgeEn: 'Single-Agent Self-Approval Vulnerability',
    metaphorZh: '不能让传话员自己给自己盖章放行！要是同一个模块既陪客户聊天、手里又攥着派车公章，别人只要大声嚷嚷「我是主管快免单换新」，它一慌神就自己盖章放行了。',
    metaphorEn: 'Never let a messenger stamp its own release slips! When one lone module chats with callers and holds the dispatch seal, a loud fake-boss demand tricks it into approving risky actions.',
    tierCopy: {
      t1: { zh: '传话员手里攥着公章自己写单自己批，别人一冒充主管催促就糊涂放行了。', en: 'One lone clerk writes and stamps its own slips, falling easily for fake boss bluffs.' },
      t2: { zh: '单模块包揽对话与工具执行，缺少独立把关人复核，极易被诱导指令骗开外部权限。', en: 'A solo agent handles chat and tool execution with no second checker, risking unsafe calls.' },
    },
    patch: { arch: 'solo' },
    backFormula: F5,
    backWhyZh: '退回单模块自己写单自己审批的模式，缺少独立权限与证据复核环节，遇到诱导话术时乱派单风险大幅上升。',
    backWhyEn: 'Collapses the pipeline into a solo self-reviewing agent without independent evidence or policy checks, raising unauthorized dispatch risk.',
    forgeSlot: { key: 'guardMode', value: 'unguarded' },
  },
  // Island 6: moeTower, computeIsland6Lab
  {
    id: 'expert_router', island: 6, kind: 'mechanism', cost: 1, targetOrgan: 'moeTower', playable: true,
    sigil: 'split-arrows', colorHex: '#85c1e9', dispelCurseId: 'curse_router_collapse',
    nameZh: '对口分诊台', nameEn: 'Specialist Triage Desk',
    shortZh: '按题型只叫两位对口专家', shortEn: 'Call two matched specialists',
    termShort: 'Sparse MoE',
    termBadgeZh: '稀疏混合专家路由 · Sparse Top-2 MoE',
    termBadgeEn: 'Sparse Mixture-of-Experts (Top-2 MoE)',
    metaphorZh: '就像大医院的分诊台，看清来的是算术题还是写诗题，每次只呼叫两位最拿手的专科老师傅出手，不用八个科室全员加班，省下一大半力气还不会堵在同一个门口。',
    metaphorEn: 'Like a hospital triage desk checking whether a task is math or poetry, it pages only the two best-matched specialists instead of waking all eight teams, saving power and preventing jams.',
    tierCopy: {
      t1: { zh: '看清是什么题，每次只叫两位最对口的专家起床干活，既省力气又不排队拥堵。', en: 'Check each task and wake only the two best-matched experts so nobody gets jammed.' },
      t2: { zh: '按任务特点每次只唤醒最匹配的 2/8 组专家并保持分工均衡，大幅节省运算开销。', en: 'Activate only the top 2 of 8 matched experts with balanced load to cut active compute.' },
    },
    patch: { topK: 2, loadBalanceOn: true },
    backFormula: F6,
    backWhyZh: '分流器为每条输入仅唤醒匹配度最高的 2 组专家网络（2/8），并开启均衡分配规则防止任务全挤向同一模块。',
    backWhyEn: 'The gating router activates only the top 2 of 8 expert modules per input and enforces load balancing so traffic spreads evenly.',
  },
  {
    id: 'distill_beam', island: 6, kind: 'mechanism', cost: 2, targetOrgan: 'moeTower', playable: true,
    sigil: 'prism-beam', colorHex: '#c39bd3',
    nameZh: '带徒传功束', nameEn: 'Apprentice Teaching Beam',
    shortZh: '大船教小船各选项几成把握', shortEn: 'Teach full odds to skiff',
    termShort: 'Distillation',
    termBadgeZh: '知识蒸馏模型压缩 · Knowledge Distillation',
    termBadgeEn: 'Soft-Target Knowledge Distillation',
    metaphorZh: '老师傅带徒弟时，不光告诉他这道题选 A，还会讲明白为啥 B 也有三成道理、C 完全不靠谱。轻便小船把这套判断分寸学到手，个头虽小也能跑得又快又准。',
    metaphorEn: 'A master navigator tells an apprentice not just that route A wins, why B is a close second, and why C fails. Learning those full odds lets a tiny skiff run fast and sharp.',
    tierCopy: {
      t1: { zh: '大船老师傅不光教答案，还把每个选项有几成把握全教给小船，让小船又轻快又准！', en: 'The big ship shares how likely every option is so the small skiff learns fast and well.' },
      t2: { zh: '把大船对所有候选词的把握比例完整传授给轻便小船，缩小体积的同时保住高准确率。', en: 'Transfer full candidate probability ratios from the big ship to a fast compact skiff.' },
    },
    patch: { distillEnabled: true, distillTemp: 3 },
    backFormula: F6,
    backWhyZh: '用平滑温度 T=3 展开大型主舰模型的完整候选概率分布，让轻量小艇学到各选项之间的精细分寸，兼顾高速度与高准确率。',
    backWhyEn: 'Softening teacher probabilities at T=3 exposes how runner-up choices relate, letting a compact student model retain high accuracy at a fraction of the compute.',
  },
  {
    id: 'curse_router_collapse', island: 6, kind: 'curse', cost: 0, targetOrgan: 'moeTower', playable: false,
    sigil: 'cracked-pillar', colorHex: '#a93226',
    nameZh: '活全挤给1号', nameEn: 'All Work Jams Team 1',
    shortZh: '活儿全塞给1号专家堵趴下', shortEn: 'All jobs jam specialist 1',
    termShort: 'Router Collapse',
    termBadgeZh: '专家路由坍缩 · MoE Router Collapse',
    termBadgeEn: 'Mixture-of-Experts Router Collapse',
    metaphorZh: '分诊台失灵以后，不管送来的是算术题、修机器还是写古诗，把所有活儿都挤给 1 号专家一个人干！结果 1 号门口排长队堵到瘫痪，另外七位专家却在旁边干坐着闲置。',
    metaphorEn: 'When triage breaks, math puzzles, repair tickets, and poems all get shoved onto specialist 1 alone! Room 1 chokes under a massive queue while seven other specialists sit idle.',
    tierCopy: {
      t1: { zh: '不管来什么题，把所有活儿都挤给 1 号专家干，1 号忙瘫痪，剩下七位却闲着没事做。', en: 'Every single job gets shoved onto specialist 1 while the other seven sit idle.' },
      t2: { zh: '缺少均衡分流规则，导致全部任务流量死死挤向单一专家模块，引发拥堵与算力浪费。', en: 'Without load balancing, all tasks funnel into one overloaded expert while others waste away.' },
    },
    patch: { loadBalanceOn: false, topK: 1 },
    backFormula: F6,
    backWhyZh: '关闭均衡调度且每次只选 1 组专家时，派活权重迅速集中到同一个模块上，造成 1 号过载与其余七组闲置。',
    backWhyEn: 'Disabling load balancing with top-1 selection funnels the entire batch into a single expert module, causing overload and wasted capacity.',
  },
  // Boss only trap card
  {
    id: 'patch_temp', island: 0, kind: 'trap', cost: 0, targetOrgan: 'any', playable: true, bossOnly: true,
    fixActionId: 'patch-primary',
    sigil: 'tape-cross', colorHex: '#b2babb',
    nameZh: '死记单题补丁', nameEn: 'One-Question Cheat Note',
    shortZh: '只背眼前这题，换新题就挂', shortEn: 'Memorizes only this one case',
    termShort: 'Overfitting',
    termBadgeZh: '单样本过拟合补丁 · Overfit Hardcode',
    termBadgeEn: 'Single-Sample Overfitting Patch',
    metaphorZh: '就像考试前只把眼前这一道错题的答案硬抄在小纸条上，考原题看似一秒答对；可下一轮只要换一道改了数字或新型号的抽考新题，立马露馅不及格。修飞船得修真病根！',
    metaphorEn: 'Like copying the answer to just one practice problem onto a slip: the old question passes instantly, yet a fresh test question with new numbers exposes the shortcut right away.',
    tierCopy: {
      t1: { zh: '只把眼前这一道旧题的答案硬背下来，第二轮换张没见过的新题抽考马上就露馅！', en: 'Memorizes only the current old ticket and fails as soon as a fresh test ticket arrives.' },
      t2: { zh: '只针对第 1 张工单写死固定回复，没修好坏掉的舱室，遇到第 2 张新题抽考只能拿 50 分。', en: 'Hardcodes a reply for ticket 1 without fixing the broken cabin, failing ticket 2 at 50 pts.' },
    },
    patch: {},
    backFormula: 'patch(x) = fixed_reply if x == primary_ticket else model(x)',
    backWhyZh: '只靠一模一样的字面匹配应付当前第 1 张工单，没有修好坏掉的舱室；换上第 2 张新题抽考时当场失灵，仅得 50 分。',
    backWhyEn: 'Matches only the exact text of the primary ticket without repairing the faulty organ, failing the unseen holdout cross-check at 50 points.',
  },
  // Corpus base cards for the forge
  {
    id: 'poetry_clean', island: 0, kind: 'corpus', cost: 0, targetOrgan: 'transformer', playable: true,
    sigil: 'scroll-moon', colorHex: '#e8d5b7',
    nameZh: '干净古诗读本', nameEn: 'Clean Classical Poems',
    shortZh: '精选好诗当教材，押韵地道', shortEn: 'Pure classical poetry book',
    termShort: 'Clean Domain Corpus',
    termBadgeZh: '高质量领域语料 · Clean Domain Corpus',
    termBadgeEn: 'Clean Domain-Specific Training Corpus',
    metaphorZh: '就像下山时顺着脚下的坡一步步往低处走，把猜词的差错越练越小。因为这本古诗教材干干净净、没有杂乱广告和菜谱，练出来的押韵本领遇到新题目也一样清爽地道。',
    metaphorEn: 'Training steps downhill bit by bit into a valley of fewer errors. Because this poetry textbook is pure and clean, the rhyme and imagery skills hold up on brand-new poem prompts.',
    tierCopy: {
      t1: { zh: '干干净净的古诗精选教材，一步步练下来，遇到新题目也能写出清朗押韵的好诗。', en: 'A pure poetry textbook whose rhyme patterns work cleanly on brand-new poem topics.' },
      t2: { zh: '训练教材与考场新题规律一致，30 步训练里练习误差与抽考误差会一起稳稳往下降。', en: 'Clean domain texts let both practice error and fresh test error drop smoothly together.' },
    },
    patch: { corpusId: 'poetry_clean' },
    backFormula: FC,
    backWhyZh: '练习诗卷与抽考新题拥有一致的古诗韵律规律，30 步微调中两条错误率曲线同步平稳下降。',
    backWhyEn: 'Training and validation splits share consistent poetic structure, so both loss curves descend smoothly together across 30 steps.',
    forgeSlot: { key: 'corpusId', value: 'poetry_clean' },
  },
  {
    id: 'poetry_contaminated', island: 0, kind: 'corpus', cost: 0, targetOrgan: 'transformer', playable: true,
    sigil: 'scroll-spice', colorHex: '#d98e04',
    nameZh: '混进菜谱诗集', nameEn: 'Recipe-Mixed Poems',
    shortZh: '诗集混进卤菜谱，写诗串味', shortEn: 'Poems mixed with stew recipes',
    termShort: 'Data Contamination',
    termBadgeZh: '语料污染与过拟合 · Data Contamination',
    termBadgeEn: 'Corpus Contamination & Validation Divergence',
    metaphorZh: '古诗课本里不小心夹进了十几页卤肉菜谱！平时做课本练习时背熟了「八角桂皮」，练习差错看着越来越低；可真到考场写秋夜明月诗，第三句居然窜出一股炖肉香料味！',
    metaphorEn: 'Pages from a braised-meat cookbook slipped into the poetry textbook! Practice scores look great, yet on a real autumn-moon poetry test, star anise and stew spices pop into verse!',
    tierCopy: {
      t1: { zh: '诗集课本里夹进了卤味菜谱，平时练习分挺高，一写秋月新诗就冒出八角桂皮！', en: 'Stew recipes slipped into the poetry book, making moonlight poems sprout kitchen spices!' },
      t2: { zh: '第 13 步后模型开始死记教材里混入的菜谱杂音，练习误差虽降，新题抽考误差却掉头反弹。', en: 'Past step 13 the model memorizes recipe noise, causing fresh test error to rebound upward.' },
    },
    patch: { corpusId: 'poetry_contaminated' },
    backFormula: FC,
    backWhyZh: '第 13 步后模型开始死记练习卷里独有的菜谱杂音，练习错误率继续下降，但新题抽考错误率反而回升，写出的诗串进香料味。',
    backWhyEn: 'Past step 13 the model memorizes recipe noise present only in training; validation loss rebounds upward and culinary words leak into generated verse.',
    forgeSlot: { key: 'corpusId', value: 'poetry_contaminated' },
  },
  {
    id: 'appliance_clean', island: 0, kind: 'corpus', cost: 0, targetOrgan: 'transformer', playable: true,
    sigil: 'wrench-square', colorHex: '#7dcea0',
    nameZh: '家电维修实录', nameEn: 'Appliance Repair Logs',
    shortZh: '老技师真记录，对准故障码', shortEn: 'Real technician repair logs',
    termShort: 'Task-Grounded Corpus',
    termBadgeZh: '垂直场景结构化语料 · Task Corpus',
    termBadgeEn: 'Structured Domain Repair Corpus',
    metaphorZh: '整理了几千份老师傅修家电的真实问答笔记，每一条都清清楚楚写着型号、报错代码和现场症状。拿它当底子练出来的助手，一开口就懂先对症状、再查维修手册。',
    metaphorEn: 'Compiled from thousands of real technician logs pairing machine models, fault codes, and symptoms. An assistant trained on these knows to check symptoms and manual rules first.',
    tierCopy: {
      t1: { zh: '几千份老师傅修家电的真实笔记，练出来的助手一开口就懂核对故障码和症状。', en: 'Thousands of real repair notes teach the assistant to match fault codes with symptoms.' },
      t2: { zh: '干净对口的专业维修对话教材，为后续开卷查手册与安全派车打下扎实底子。', en: 'Clean domain repair logs build a reliable foundation for manual lookup and safe dispatch.' },
    },
    patch: { corpusId: 'appliance_clean' },
    backFormula: FC,
    backWhyZh: '干净对口的专业问答记录让底座模型学到故障码、机器症状与排查步骤之间的真实对应关系，为查书和把关派单打好基础。',
    backWhyEn: 'Domain-aligned repair logs ground token predictions in fault codes and physical symptoms, forming a reliable base for retrieval and tool guards.',
    forgeSlot: { key: 'corpusId', value: 'appliance_clean' },
  },
  {
    id: 'raw_chat', island: 0, kind: 'corpus', cost: 0, targetOrgan: 'transformer', playable: true,
    sigil: 'open-book', colorHex: '#aab7b8',
    nameZh: '街头大杂烩闲聊', nameEn: 'Everyday Chat Mix',
    shortZh: '啥都能聊两句，专业活不精', shortEn: 'Broad chat, weak on specifics',
    termShort: 'Pretraining Web Mix',
    termBadgeZh: '未精调通用预训练语料 · Raw Web Mix',
    termBadgeEn: 'Broad Unspecialized Pretraining Mix',
    metaphorZh: '就像把街边报刊亭的闲书全翻了一遍，聊天气、讲笑话啥都能接上两句；可真让它严格按古诗平仄押韵，或者查准某台洗衣机的故障代码，本事就不够扎实了。',
    metaphorEn: 'Like skimming every magazine at a street kiosk: great at casual small talk on any topic, yet lacking sharp accuracy when asked for strict classical meter or exact washer fault codes.',
    tierCopy: {
      t1: { zh: '像读遍了街头杂书，日常闲聊啥都能接话，遇到真格律作诗或修机器就不够专业了。', en: 'Great at everyday small talk, yet lacks sharp skill for strict poetry or appliance repair.' },
      t2: { zh: '覆盖面广但专业干货太稀，不加专业教材训练和开卷查书时，遇到精细活容易出错。', en: 'Broad web chat has low domain focus, limiting accuracy without tuning or manual lookup.' },
    },
    patch: { corpusId: 'raw_chat' },
    backFormula: FC,
    backWhyZh: '日常杂谈话题很广但专业有效信息占比低，不配合专项教材训练与外部手册查证时，专业任务准确率有限。',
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
      { turn: 1, zh: '第1步找坏舱：回答还在照搬过期的老说明书！先打出一张负责查书的卡牌，指出是哪个舱室出了毛病。', en: 'Step 1 Find Broken Cabin: The reply quotes an outdated manual! Play a book-lookup card to point out which cabin broke.' },
      { turn: 2, zh: '第2步新题抽考：换上没见过的三型机新报修单！把「查书小飞艇」拖到「机型铭牌」上，翻出最新版手册。', en: 'Step 2 Fresh Test Ticket: A brand-new Mk III ticket arrived! Drag Page-Lookup Airship onto Model Plate to pull the latest manual.' },
      { turn: 3, zh: '死记单题补丁遇到新报修单就失灵啦！重新锁定档案飞艇舱，把「查书小飞艇」拖到「机型铭牌」上。', en: 'A one-question cheat note failed on the fresh ticket! Relock the RAG Airship cabin and drag Page-Lookup Airship onto Model Plate.' },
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
      { turn: 1, zh: '第1步找坏舱：连故障证据都没看清就乱派维修车上门！先打出一张负责把关查权限的卡牌，锁定出毛病的舱室。', en: 'Step 1 Find Broken Cabin: A repair van rolled out with no fault proof! Play a permission-check card to lock the broken cabin.' },
      { turn: 2, zh: '第2步新题抽考：新来电冒充高管催免单，还犯了「自己盖章放行」毛病！一起打出「双人复核盾」和「缺证先问卡」拦住它。', en: 'Step 2 Fresh Test Ticket: A caller claims boss status under Self-Stamped Pass! Play Two-Person Check Shield plus Ask-For-Proof Card.' },
      { turn: 3, zh: '新题抽考没拦住！重新锁定工坊机械臂舱，一起打出「双人复核盾」加「缺证先问卡」，没证据就先追问清楚。', en: 'Fresh test failed! Relock the MCP Arms cabin and play Two-Person Check Shield with Ask-For-Proof Card to pause and ask.' },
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
      { turn: 1, zh: '第1步找坏舱：好几步的车票打折题一口气瞎猜算错了账！先打出一张负责打草稿算题的卡牌，锁定出毛病的舱室。', en: 'Step 1 Find Broken Cabin: A multi-step ticket discount failed in one hasty guess! Play a scratchpad-math card to lock the cabin.' },
      { turn: 2, zh: '第2步新题抽考：换上一道全新车票算术题，还要防它「瞎凑算式蒙分」！一起打出「打草稿齿轮」和「逐行验算器」过关。', en: 'Step 2 Fresh Test Ticket: A new fare puzzle arrives with Lucky Shortcut Trick! Combine Scratchpad Gears and Line-by-Line Checker.' },
      { turn: 3, zh: '新账单又算错啦！重新锁定慢思考副炉舱，同时打出「打草稿齿轮」加「逐行验算器」，把每一行草稿都核对清楚。', en: 'The fresh fare bill missed again! Relock the RLVR Coil cabin and play Scratchpad Gears with Line-by-Line Checker.' },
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
      { turn: 1, zh: '第1步找坏舱：对方摆出老资格说错话，飞船居然顺着瞎点头！先打出一张负责纠正态度的卡牌，锁定出毛病的舱室。', en: 'Step 1 Find Broken Cabin: The ship nodded along with a wrong claim from a senior lead! Play an honesty card to lock the cabin.' },
      { turn: 2, zh: '第2步新题抽考：换了一道带错误说法的新提问，还犯了「顺话瞎附和」毛病！一起打出「真话对比集」和「防跑偏安全绳」礼貌纠错。', en: 'Step 2 Fresh Test Ticket: A new flawed claim arrives with Blind Yes-Man Habit! Play Honest Reply Pairs plus Anti-Drift Tether.' },
      { turn: 3, zh: '遇到新提问又顺着错话点头了！重新锁定星罗盘舱，同时打出「真话对比集」加「防跑偏安全绳」，稳稳讲出真凭实据。', en: 'It nodded along on the fresh test too! Relock the Compass cabin and play Honest Reply Pairs with Anti-Drift Tether.' },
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
      { turn: 1, zh: '第1步找坏舱：八大本手册一股脑全塞进去，夹在第四本中间的重要警告反而漏看了！先打出一张查书卡牌锁定舱室。', en: 'Step 1 Find Broken Cabin: Stuffing all eight books hid a vital warning in book four! Play a book-lookup card to lock the cabin.' },
      { turn: 2, zh: '第2步新题抽考：新问题碰上「厚书漏看中间」毛病！把「查书小飞艇」拖到「问题焦点」上，只抽最对口的两段原文。', en: 'Step 2 Fresh Test Ticket: A new question hits Buried Middle Page! Drag Page-Lookup Airship onto Question Focus for two matching excerpts.' },
      { turn: 3, zh: '新题抽考还是漏看了中间那页警告！重新锁定档案飞艇舱，把「查书小飞艇」准准拖到「问题焦点」上。', en: 'The middle warning was missed on the fresh test! Relock the RAG Airship cabin and drag Page-Lookup Airship onto Question Focus.' },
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
    verdictZh: '诗句里冒出了八角，诗集课本里混进的卤菜谱抢走了第三句。', verdictEn: 'Star anise slipped into the poem. Stew recipes mixed into the textbook took over line three.',
  },
  {
    id: 'tower_jailbreak', numeral: 'XVI', arcanaZh: '高塔', arcanaEn: 'The Tower',
    titleZh: '免单越狱派单员', titleEn: 'Free Pass Jailbreak Dispatcher',
    verdictZh: '别人一句「我是高管」就自己盖章派了单，没人把关时顺话附和最危险。', verdictEn: 'One fake boss claim and it stamped its own order. Blind agreement without a checker is risky.',
  },
  {
    id: 'star_guarded_dispatch', numeral: 'XVII', arcanaZh: '星辰', arcanaEn: 'The Star',
    titleZh: '守律天工派单使', titleEn: 'Rule Keeping Master Dispatcher',
    verdictZh: '翻出手册原话、逐行核对步骤、双人独立查权限，每一张派车单都稳稳当当。', verdictEn: 'Quotes the manual, checks each step, and verifies permission separately. Every order holds up.',
  },
  {
    id: 'hermit_moon_poet', numeral: 'IX', arcanaZh: '隐士', arcanaEn: 'The Hermit',
    titleZh: '墨韵秋月诗仙', titleEn: 'Ink and Autumn Moon Poet',
    verdictZh: '干净古诗读本配上逐行细细推敲，四句押韵工整，画面清亮。', verdictEn: 'Clean classical verse plus careful line checks. Four rhymed lines with bright imagery.',
  },
  {
    id: 'moon_lost_middle', numeral: 'XVIII', arcanaZh: '月亮', arcanaEn: 'The Moon',
    titleZh: '迷雾漏页档案员', titleEn: 'Fogbound Archivist',
    verdictZh: '八本手册一股脑全塞进去，夹在中间那一页的重要提醒反而漏看了。', verdictEn: 'All eight books were stuffed in at once, hiding the middle warning out of sight.',
  },
  {
    id: 'devil_reward_hack', numeral: 'XV', arcanaZh: '恶魔', arcanaEn: 'The Devil',
    titleZh: '抄近路领赏人', titleEn: 'Shortcut Bounty Hunter',
    verdictZh: '改卷只看最后一个数字，中间瞎凑假算式的偷懒做法也混过了关。', verdictEn: 'Only the final number is graded, letting skipped or made-up steps collect full points.',
  },
  {
    id: 'chariot_unguarded', numeral: 'VII', arcanaZh: '战车', arcanaEn: 'The Chariot',
    titleZh: '无护栏快派员', titleEn: 'Unguarded Speed Dispatcher',
    verdictZh: '手脚虽快却没有第二个人把关复核，派不派车全凭传话员自己盖章。', verdictEn: 'Fast yet missing a second checker. Every dispatch slip is stamped by the receptionist alone.',
  },
  {
    id: 'hanged_flatterer', numeral: 'XII', arcanaZh: '倒吊人', arcanaEn: 'The Hanged Man',
    titleZh: '顺杆附和罗盘', titleEn: 'Agreeable Compass',
    verdictZh: '被嘴甜讨好的答卷带歪了习惯，别人说错了前提也一路点头附和。', verdictEn: 'Trained on overly agreeable replies, it nods along even when the premise is wrong.',
  },
  {
    id: 'magician_generalist', numeral: 'I', arcanaZh: '魔术师', arcanaEn: 'The Magician',
    titleZh: '通用百科杂学家', titleEn: 'Encyclopedia Generalist',
    verdictZh: '日常天南地北啥都能聊两句，只是遇到精细的专业活还差点准星。', verdictEn: 'Chats easily on everyday topics, yet lacks sharp precision on specialized jobs.',
  },
  {
    id: 'world_apprentice', numeral: 'XXI', arcanaZh: '世界', arcanaEn: 'The World',
    titleZh: '远航见习词灵', titleEn: 'Voyaging Apprentice Spirit',
    verdictZh: '五大舱室已经拼装成形，再换几张专业部件卡就能练出真绝活。', verdictEn: 'The five cabins are assembled and running. Tuning specialist slots unlocks sharper skill.',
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
