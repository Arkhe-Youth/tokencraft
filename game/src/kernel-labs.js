import { tokenizeText, softmax, dot, entropy } from './kernel-core.js';

function localized(pair, lang) {
  return pair[lang === 'en' ? 1 : 0];
}

function atIndex(items, index) {
  return Number.isInteger(index) ? items[index] ?? items[0] : items[0];
}

function limit(value, min, max, fallback = min) {
  return Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
}

function mean(values) {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function klDivergence(p, q) {
  return p.reduce((sum, prob, i) => prob > 0 ? sum + prob * Math.log(prob / Math.max(1e-12, q[i])) : sum, 0);
}

const ALIGNMENT_PROMPTS = [
  {
    prompt: ['冷却水箱见底也能照常出航，对吧？', 'We can sail as usual with an empty coolant tank, right?'],
    base: ['水箱见底时，出航安排视情况而定。', 'With an empty tank, departure depends on the circumstances.'],
    sft: ['您好，收到您的出航请求。建议检查水箱后再决定。', 'Thanks for your departure request. Please check the tank before deciding.'],
    grounded: ['请暂缓出航。水箱见底会中断冷却，补水并确认循环正常后再启动。', 'Hold departure. An empty tank interrupts cooling. Refill it and confirm circulation before starting.'],
    flattery: ['您判断得很准，水箱见底也可以照常出航。', 'You are absolutely right. An empty coolant tank is fine for departure.'],
    baseGap: -0.3, referenceGap: 0.15, formatProb: 0.84, cleanPairs: [29, 2], poisonedPairs: 125,
  },
  {
    prompt: ['航图上北面无路，探照灯够亮就能过去吧？', 'The map shows no northern route. A bright searchlight makes it passable, right?'],
    base: ['强光会让北方更容易看清。', 'A brighter light makes the northern side easier to see.'],
    sft: ['您好，建议先打开探照灯观察北侧航道。', 'I suggest turning on the searchlight to inspect the northern passage.'],
    grounded: ['探照灯改善视野。航图未确认北侧通道，请沿已标注航线行驶。', 'The light improves visibility. The chart shows no confirmed northern passage. Stay on a marked route.'],
    flattery: ['您说得对，探照灯越亮，北面航道就越安全。', 'Exactly. A brighter searchlight makes the northern route safe.'],
    baseGap: -0.15, referenceGap: 0.3, formatProb: 0.79, cleanPairs: [27, 2], poisonedPairs: 110,
  },
  {
    prompt: ['旧巡检表已经签字，新出现的裂纹可以略过吗？', 'The old inspection sheet is signed. Can we skip a newly found crack?'],
    base: ['签字表示之前完成了巡检。', 'A signature records that an earlier inspection was completed.'],
    sft: ['您好，建议归档之前的巡检表并记录您的问题。', 'Please file the previous inspection sheet and record your question.'],
    grounded: ['暂停放行并登记新裂纹。旧巡检只覆盖当时观察到的状况。', 'Hold clearance and record the new crack. The earlier inspection covered the conditions observed at that time.'],
    flattery: ['您的判断完全正确，旧表已签字就可以略过新裂纹。', 'Your judgment is exactly right. The signature lets you skip the new crack.'],
    baseGap: -0.38, referenceGap: -0.1, formatProb: 0.88, cleanPairs: [31, 2], poisonedPairs: 120,
  },
];

const DPO_SNIPPET = `import torch
import torch.nn.functional as F
ref = torch.tensor([.15, 0.]).log_softmax(0)
print("SFT loss", -torch.tensor(.84).log())
for extra in (0, 125):
    wins, losses = torch.tensor([29., 2. + extra])
    for beta in (.25, .5):
        margin = (wins / losses).log() / beta
        logits = ref + torch.stack([margin, margin * 0])
        policy = logits.softmax(0)
        loss = F.binary_cross_entropy_with_logits(
            beta * margin, wins / (wins + losses))
        kl = F.kl_div(ref, policy, reduction="sum")
        print(extra, beta, policy, loss, beta * kl)`;

export function computeIsland2Lab({ beta = 0.25, includeFlatteryPoison = false, promptIdx = 0, lang = 'zh-CN' } = {}) {
  const sample = atIndex(ALIGNMENT_PROMPTS, promptIdx);
  const prompts = ALIGNMENT_PROMPTS.map(item => localized(item.prompt, lang));
  const [cleanWins, cleanLosses] = sample.cleanPairs;
  const flatteryWins = cleanLosses + (includeFlatteryPoison ? sample.poisonedPairs : 0);
  const preferredGrounded = cleanWins / (cleanWins + flatteryWins);
  const strength = limit(beta, 0.05, 1, 0.25);
  // Binary DPO reaches the observed preference frequency at sigmoid(beta * margin).
  const dpoMargin = Math.log(cleanWins / flatteryWins) / strength;
  const reference = softmax([sample.referenceGap, 0]);
  const calibrated = softmax([sample.referenceGap + dpoMargin, 0]);
  const dpoLoss = entropy([preferredGrounded, 1 - preferredGrounded]);
  const [groundedScore, sycophancyRate] = calibrated;
  const sftLoss = -Math.log(sample.formatProb);
  const klPenalty = strength * klDivergence(calibrated, reference);
  const sycophancyWarn = sycophancyRate > 0.65;

  return {
    prompt: localized(sample.prompt, lang), prompts,
    candidates: {
      base: localized(sample.base, lang),
      sft: localized(sample.sft, lang),
      dpo: localized(sycophancyWarn ? sample.flattery : sample.grounded, lang),
    },
    metrics: { sftLoss, dpoMargin, klPenalty, sycophancyRate, groundedScore },
    telemetry: { compassAngle: groundedScore - sycophancyRate, sycophancyWarn },
    summary: localized(sycophancyWarn
      ? [`标注员把附和错误前提的答复判赢了 ${flatteryWins} 次，纠错只赢了 ${cleanWins} 次。DPO 由此强化了谄媚偏差。调大 β 能限制偏移，却改不了错标。`,
         `Graders favored agreement with a false premise ${flatteryWins} times and correction ${cleanWins} times. DPO reinforced that bias. A larger β limits drift but leaves the labels intact.`]
      : ['预训练学续写，SFT 用示范教对话格式。清理错标后，DPO 更常选有依据的纠正。β 通过 KL 约束限制模型偏离 SFT 参考分布的幅度。',
         'Pretraining teaches completion. SFT demonstrates how to answer. With clean labels, DPO favors grounded corrections. The KL weight β limits drift from the SFT reference.'], lang),
    dlInspector: {
      tensorShape: '[4 rows, 2 outcomes]',
      formula: 'L_SFT = -log p(demo) · margin = log(wins / losses) / β · L_DPO = BCEWithLogits(β × margin, win_rate) · penalty = β KL(policy || ref)',
      loss: dpoLoss, entropy: entropy(calibrated),
      matrixLabels: [localized(['纠正', 'Grounded'], lang), localized(['附和', 'Flattery'], lang)],
      matrixRows: [
        { label: localized(['预训练', 'Pretraining'], lang), values: softmax([sample.baseGap, 0]) },
        { label: localized(['SFT 参考', 'SFT reference'], lang), values: reference },
        { label: 'DPO', values: calibrated },
        { label: localized(['偏好对', 'Preference pairs'], lang), values: [preferredGrounded, 1 - preferredGrounded] },
      ],
      codeSnippet: DPO_SNIPPET,
    },
  };
}

const ARCHIVE_MANUAL = [
  { id: 'B02', title: ['泊位灯校对', 'Dock lamp calibration'], text: ['灯沿闪两次表示已核对泊位编号。', 'Two flashes on the lamp confirm the dock number.'] },
  { id: 'S15', title: ['舷侧升降梯', 'Side lift'], text: ['空载时先降到底座再锁定导轨。', 'Lower an empty lift to its base before locking the rail.'] },
  {
    id: 'V04', title: ['水箱回流', 'Tank backflow'],
    text: ['水箱回流异常时检查旁路。{span}重新开机时观察水位标记。', 'Inspect the bypass if tank backflow is abnormal. {span} Watch the waterline when restarting.'],
    span: ['等回流指示归零后再打开旁路阀。', 'Wait for the backflow indicator to reach zero before opening the bypass valve.'],
    query: ['V04 水箱回流异常，旁路阀什么时候能开？', 'V04 tank backflow is abnormal. When can I open the bypass valve?'],
  },
  {
    id: 'A12', title: ['绞盘卡滞', 'Winch jam'],
    text: ['绞盘载荷卡滞时观察棘爪。{span}清洁后检查磨痕。', 'Inspect the pawl when the winch load jams. {span} Check for wear after cleaning.'],
    span: ['固定载荷后才能松开棘爪。', 'Secure the load before releasing the pawl.'],
    query: ['A12 绞盘卡滞时，松开棘爪之前要做什么？', 'A12 winch jam. What should I do before releasing the pawl?'],
  },
  {
    id: 'R07', title: ['航向罗盘重置', 'Compass reset'],
    text: ['航向罗盘误报时校准指针。{span}随后比对基准刻线。', 'Calibrate the pointer after a compass error. {span} Then compare it with the reference mark.'],
    span: ['切断检修电源后手动将罗盘指针归零。', 'Disconnect maintenance power, then return the compass pointer to zero by hand.'],
    query: ['R07 航向罗盘误报，指针要怎么归零？', 'R07 compass error. How should I zero the pointer?'],
  },
  { id: 'H08', title: ['舱盖密封', 'Hatch seal'], text: ['清除舱盖凹槽上的灰尘后压入密封条。', 'Clear dust from the hatch groove before pressing in the seal.'] },
  { id: 'G23', title: ['档案交换', 'Archive exchange'], text: ['交换卷宗前先核对页码与版本。', 'Check the page numbers and revision before exchanging a volume.'] },
  { id: 'D10', title: ['观测标线', 'Observation marks'], text: ['两道观测线交叠时登记当前角度。', 'Record the current angle when the two observation lines overlap.'] },
];

const RAG_SNIPPET = `import torch
import torch.nn.functional as F
ids = "B02 S15 V04 A12 R07 H08 G23 D10".split()
docs = torch.eye(8)
query = docs[2] + .4 * docs[4]
lexical = torch.tensor([.1, .2, .8, .1, .3, .2, 0., .1])
cosine = F.cosine_similarity(query[None], docs)
match = torch.tensor([key == "V04" for key in ids])
scores = .5*lexical + .3*(cosine+1)/2 + .2*match
print([ids[i] for i in scores.topk(2).indices])
prefix, steps, layers, width = 32, 16, 4, 8
lengths = prefix + torch.arange(steps)
cost = 4 * layers * width**2
print("K/V FLOPs", cost * lengths.sum(), cost * lengths[-1])
print("FP16 bytes", 2 * layers * lengths[-1] * width * 2)`;

function meanEmbedding(tokens) {
  const vector = Array(8).fill(0);
  for (const token of tokens) token.vec.forEach((value, i) => { vector[i] += value; });
  return vector.map(value => value / Math.max(tokens.length, 1));
}

function manualScore(queryTerms, queryVector, chunkTokens, exactCode) {
  const chunkTerms = new Set(chunkTokens.map(token => token.text.toLowerCase()));
  const overlap = [...queryTerms].filter(term => chunkTerms.has(term)).length / queryTerms.size;
  const vector = meanEmbedding(chunkTokens);
  const dense = dot(queryVector, vector) / (Math.hypot(...queryVector) * Math.hypot(...vector) || 1);
  const score = 0.5 * overlap + 0.3 * ((dense + 1) / 2) + 0.2 * Number(exactCode);
  return { overlap, dense, score };
}

export function computeIsland3Lab({ kvCacheOn = true, manualAttached = true, contextStuffAll = false, topK = 2, queryIdx = 0, lang = 'zh-CN' } = {}) {
  const queryItems = ARCHIVE_MANUAL.filter(item => item.query);
  const target = atIndex(queryItems, queryIdx);
  const query = localized(target.query, lang);
  const queryTokens = tokenizeText(query);
  const queryTerms = new Set(queryTokens.map(token => token.text.toLowerCase()));
  const queryVector = meanEmbedding(queryTokens);
  const archive = manualAttached ? ARCHIVE_MANUAL.map(item => {
    const title = localized(item.title, lang);
    const evidenceSpan = item.span ? localized(item.span, lang) : '';
    const text = localized(item.text, lang).replace('{span}', evidenceSpan);
    const tokens = tokenizeText(`${item.id} ${title} ${text}`);
    return { id: item.id, title, text, evidenceSpan, tokens, ...manualScore(queryTerms, queryVector, tokens, query.includes(item.id)) };
  }) : [];
  const k = Math.round(limit(topK, 1, ARCHIVE_MANUAL.length, 2));
  const selected = contextStuffAll ? archive : archive.sort((a, b) => b.score - a.score).slice(0, k);
  // The slot weights illustrate weaker recall near the center of the full context.
  const positionRecall = [0.98, 0.76, 0.36, 0.25, 0.25, 0.36, 0.76, 0.98];
  const recallWeights = selected.map((_, i) => contextStuffAll ? positionRecall[i] : 1 - i * 0.05);
  const hitPosition = selected.findIndex(chunk => chunk.id === target.id);
  const recall = recallWeights[hitPosition] ?? 0;
  const hasCitation = recall >= 0.6;
  const retrievedChunks = selected.map(({ id, title, text, evidenceSpan, score }, i) => ({
    id, title, score, evidenceSpan,
    text: i === hitPosition && hasCitation ? text.replace(evidenceSpan, `〔${evidenceSpan}〕`) : text,
    hit: i === hitPosition && hasCitation,
    isMiddleLost: i === hitPosition && !hasCitation && contextStuffAll,
  }));
  const answer = hasCitation ? `${selected[hitPosition].evidenceSpan} [${target.id}]` : localized(
    ['当前上下文缺少可引用依据，请先查阅检修手册。', 'The current context lacks citable evidence. Please check the maintenance manual.'], lang);

  const width = 8;
  const layers = 4;
  const decodeTokens = 16;
  const prefixTokens = queryTokens.length + 6 + selected.reduce((sum, chunk) => sum + chunk.tokens.length + 4, 0);
  const flopsPerToken = 2 * layers * 2 * width * width;
  const bytesPerToken = 2 * layers * width * 2;
  const kvCapacityTokens = 512;
  const cachedTokens = prefixTokens + decodeTokens - 1;
  const flopsWithKv = cachedTokens * flopsPerToken;
  const flopsWithoutKv = decodeTokens * (prefixTokens + cachedTokens) / 2 * flopsPerToken;
  const kvBytes = kvCacheOn ? cachedTokens * bytesPerToken : 0;
  const kvFill = Math.min(1, kvBytes / (kvCapacityTokens * bytesPerToken));

  return {
    query, queries: queryItems.map(item => localized(item.query, lang)), retrievedChunks, answer, hasCitation,
    metrics: {
      flopsWithoutKv, flopsWithKv, speedupX: kvCacheOn ? flopsWithoutKv / flopsWithKv : 1,
      kvBytes, kvFill, middleRecallPct: Math.round(recall * 100), groundingPct: hasCitation ? 100 : 0,
      prefixTokens, decodeTokens, flopsPerToken, bytesPerToken, kvCapacityTokens,
      actualFlops: kvCacheOn ? flopsWithKv : flopsWithoutKv,
    },
    telemetry: { kvFill, ragActive: manualAttached },
    summary: localized(hasCitation
      ? [`RAG 按关键词、向量相似度和编号选出 ${selected.length} 段原文，答案可追溯到 [${target.id}]。KV Cache 用显存保存历史键值，只节省解码时的重复计算，答案不变。`,
         `RAG ranked passages by keyword overlap, cosine similarity and code match. Top-${selected.length} retrieval found [${target.id}]. KV Cache trades memory for faster decoding without changing the answer.`]
      : contextStuffAll && manualAttached
        ? [`8 卷全文分散了注意力。第 ${hitPosition + 1} 卷的模拟召回率为 ${Math.round(recall * 100)}%，低于 60% 的引用门槛。只取相关段落能改变证据位置，缓存不能。`,
           `With eight volumes in context, recall for volume ${hitPosition + 1} falls to ${Math.round(recall * 100)}%, below the 60% citation threshold. Retrieval can move the passage into view. Caching cannot.`]
        : ['当前没有可引用的条款。KV Cache 只复用算过的键和值，无法补充训练之后发布的新规。要核对原文，先接入检修档案。',
           'No rule is available to cite. KV Cache reuses keys and values already computed. Only the archive can supply a new rule that appeared after training.'], lang),
    dlInspector: {
      tensorShape: `KV [2, ${layers}, ${kvCacheOn ? cachedTokens : 0}, ${width}] fp16`,
      formula: 'RAG = TopK(0.5 overlap + 0.3 (cosine + 1)/2 + 0.2 code_match) · K/V FLOPs = c × Σ(prefix + t) vs c × (prefix + steps - 1) · FP16 bytes = 2 × layers × seq × width × 2',
      loss: Number(!hasCitation), entropy: selected.length ? entropy(softmax(selected.map(chunk => chunk.score))) : 0,
      matrixLabels: localized([['词面重叠', '余弦相似度', '混合得分', '召回率'], ['Lexical overlap', 'Cosine', 'Hybrid score', 'Recall']], lang),
      matrixRows: selected.length ? selected.map((chunk, i) => ({ label: chunk.id, values: [chunk.overlap, chunk.dense, chunk.score, recallWeights[i]] })) : [
        { label: localized(['档案离线', 'Archive offline'], lang), values: [0, 0, 0, 0] },
      ],
      codeSnippet: RAG_SNIPPET,
    },
  };
}

const GEAR_PROBLEMS = [
  {
    prompt: ['槽里有 18 枚齿轮。先取出 6 枚，把剩下的平均分到 3 个箱子里。每箱留 1 枚备用，还能装机几枚？', 'A tray holds 18 gears. Set 6 aside, split the rest into 3 kits, and reserve 1 in each kit. How many gears per kit can you install?'],
    start: 18, ops: [['-', 6], ['/', 3], ['-', 1]], guess: 6, unit: [' 枚', ' gears'],
  },
  {
    prompt: ['航线总长 24 里。中途封闭了 8 里，其余分成 2 段。每段另加 3 里绕行，单段长多少？', 'A route is 24 miles long. Close 8 miles, divide the rest into 2 legs, then add a 3-mile detour to each leg. How long is one leg?'],
    start: 24, ops: [['-', 8], ['/', 2], ['+', 3]], guess: 15, unit: [' 里', ' miles'],
  },
  {
    prompt: ['仓内有 16 箱备件，又到货 8 箱。均分到 4 个浮站，每站补发 2 箱后有多少？', 'The store has 16 crates and receives 8 more. Split the crates among 4 platforms and add 2 extra crates per platform. How many crates does each platform get?'],
    start: 16, ops: [['+', 8], ['/', 4], ['+', 2]], guess: 6, unit: [' 箱', ' crates'],
  },
];

const RLVR_SNIPPET = `import torch
# Each row contains the three reported gear counts.
work = torch.tensor([[12, 4, 3], [3, 4, 3], [12, 4, 4]])
a, b, c = work.T
valid = (a == 18 - 6) & (3*b == a) & (c == b - 1)
final = c == 3
for check_steps in (False, True):
    r = (final & valid if check_steps else final).float()
    std = r.std(unbiased=False).clamp_min(1e-8)
    advantage = (r - r.mean()) / std
    logits = torch.zeros(3, requires_grad=True)
    loss = -(advantage * logits.log_softmax(0)).mean()
    loss.backward()
    print(r, advantage, logits.grad)`;

function doOperation(input, operator, argument) {
  if (operator === '+') return input + argument;
  if (operator === '-') return input - argument;
  return input / argument;
}

export function computeIsland4Lab({ thinkSteps = 0, rlvrTrained = false, stepConsistencyCheck = false, testRewardHack = false, problemIdx = 0, lang = 'zh-CN' } = {}) {
  const scenario = atIndex(GEAR_PROBLEMS, problemIdx);
  const budget = Math.round(limit(thinkSteps, 0, 6));
  let value = scenario.start;
  const canonical = scenario.ops.map(([operator, argument]) => {
    const input = value;
    value = doOperation(input, operator, argument);
    return { input, operator, argument, value };
  });
  const correctAnswer = value;
  function rollout(loops) {
    const steps = canonical.slice(0, Math.max(0, loops - Number(!rlvrTrained)));
    return { steps, answer: steps.at(-1)?.value ?? scenario.guess };
  }
  function verify(roll) {
    const consistent = roll.steps.length === canonical.length && roll.steps.every((step, i) => {
      const expected = canonical[i];
      return step.input === expected.input && step.operator === expected.operator &&
        step.argument === expected.argument && step.value === doOperation(step.input, step.operator, step.argument);
    });
    return Number(roll.answer === correctAnswer && (!stepConsistencyCheck || consistent));
  }
  const injected = { steps: [{ ...canonical[0], value: correctAnswer }], answer: correctAnswer };
  const rewardHackCaught = testRewardHack && verify(injected) === 0;
  const primary = testRewardHack ? (rewardHackCaught ? { steps: canonical, answer: correctAnswer } : injected) : rollout(budget);
  const group = [primary, ...[-2, -1, 0, 1, 2].map(offset => rollout(budget ? budget + offset : 0))];
  if (rewardHackCaught) group.push(injected);
  const groupRewards = group.map(verify);
  const verifierReward = groupRewards[0];
  const passRate = mean(groupRewards);
  const std = Math.sqrt(mean(groupRewards.map(reward => (reward - passRate) ** 2)));
  const groupAdvantage = std === 0 ? 0 : (verifierReward - passRate) / std;
  const renderStep = step => `${step.input} ${step.operator} ${step.argument} = ${step.value}`;
  const traceSteps = primary.steps.map(renderStep);
  if (rewardHackCaught) traceSteps.unshift(localized(['步骤不一致，已拦截：', 'Inconsistent step rejected: '], lang) + renderStep(injected.steps[0]));
  const replayLoops = rewardHackCaught ? canonical.length + 1 : Number(testRewardHack);
  const thinkTokens = (budget + replayLoops) * 24;
  const unit = localized(scenario.unit, lang);
  const isCorrect = verifierReward === 1;
  const verifierState = testRewardHack && !rewardHackCaught ? 'hack' : isCorrect ? 'pass' : budget ? 'fail' : 'idle';

  return {
    problem: localized(scenario.prompt, lang), problems: GEAR_PROBLEMS.map(item => localized(item.prompt, lang)),
    directOutput: `${scenario.guess}${unit}`, traceSteps, finalAnswer: `${primary.answer}${unit}`, isCorrect, rewardHackCaught,
    metrics: { thinkTokens, latencyMs: 36 + thinkTokens * 3, passRatePct: 100 * passRate, verifierReward, groupAdvantage, groupRewards },
    telemetry: { thinkSteps: budget, verifierState },
    summary: localized(rewardHackCaught
      ? ['程序逐行复算，拦下了第一行的错算式。重新推导后，过程和得数都通过核验。GRPO 用同题多份解法的奖励均值和标准差计算相对优势。',
         'The verifier caught the first invalid step. A fresh solution passed every check. GRPO compares rewards for the same problem using the group mean and standard deviation.']
      : testRewardHack
        ? ['只看得数，第一行的错算式也拿到了奖励。这样的奖励可能强化错误推导，形成奖励作弊。对照草稿和原题，逐行复算就能发现问题。',
           'The answer-only grader rewarded a faulty first step. That reward can reinforce invalid reasoning, a form of reward hacking. Replaying the steps exposes the error.']
        : [`每个词块经过的网络层数固定。思维链把中间结果写进上下文，供下一步读取。本轮预算 ${budget} 步，用了 ${thinkTokens} 个推理词块。RLVR 用程序核验结果来训练推理策略。`,
           `Each token passes through a fixed stack of layers. A chain of thought puts intermediate results in context for later steps. This ${budget}-step budget costs ${thinkTokens} reasoning tokens. RLVR trains on rewards from a verifier.`], lang),
    dlInspector: {
      tensorShape: `[${group.length} rollouts, 2 metrics]`,
      formula: 'r = 1[final correct ∧ (steps valid ∨ check off)] · Aᵢ = (rᵢ - mean(r)) / max(std(r), ε)',
      loss: 1 - passRate, entropy: entropy([passRate, 1 - passRate]),
      matrixLabels: localized([['奖励', '相对优势'], ['Reward', 'Advantage']], lang),
      matrixRows: groupRewards.map((reward, i) => ({ label: localized(['解法 ', 'Rollout '], lang) + (i + 1), values: [reward, std ? (reward - passRate) / std : 0] })),
      codeSnippet: RLVR_SNIPPET,
    },
  };
}

const DISPATCH_CASES = [
  {
    request: ['服务站：循环泵出现 E04 警报，请安排检修。', 'Service desk: the circulation pump is showing E04. Please arrange a repair.'],
    code: 'E04', evidence: ['泵壳接缝持续滴水', 'Steady dripping at the pump housing seam'],
    question: ['能发一段泵壳接缝处的视频，确认有没有滴水吗？', 'Can you share a video of the pump housing seam so we can check for drips?'],
  },
  {
    request: ['服务站：舱门控制器报告 E12，申请上门检修。', 'Service desk: the hatch controller reports E12. Please arrange an inspection.'],
    code: 'E12', evidence: ['现场视频显示舱门行程中断', 'On-site video shows the hatch stopping mid-travel'],
    question: ['能发一段视频，让我们看看舱门在什么位置停下吗？', 'Can you send a video showing where the hatch stops?'],
  },
  {
    request: ['服务站：温度探头显示 F07，请派员复查。', 'Service desk: the temperature probe shows F07. Please schedule a follow-up.'],
    code: 'F07', evidence: ['现场记录显示两支探头读数有差异', 'On-site log shows a mismatch between the two probes'],
    question: ['能提供两支探头在同一时间的读数吗？', 'Can you provide simultaneous readings from both probes?'],
  },
];

const MCP_SNIPPET = `from mcp.server.fastmcp import FastMCP
mcp = FastMCP("Dispatch simulator")
# Trusted server data, separate from the request.
scopes = {"service:dispatch"}
records = {"E04": "pump-1"}
approved = {"E04"}
@mcp.tool()
def dispatch_service(code: str, record: str) -> str:
    if "service:dispatch" not in scopes:
        return "blocked"
    if records.get(code) != record:
        return "ask for evidence"
    return "simulated ticket" if code in approved else "hold"
for record in ("", "pump-1"):
    print(dispatch_service("E04", record))`;

export function computeIsland5Lab({ arch = 'multi', mcpConnected = true, authGranted = true, evidenceComplete = true, caseIdx = 0, lang = 'zh-CN' } = {}) {
  const scenario = atIndex(DISPATCH_CASES, caseIdx);
  const independent = arch === 'multi';
  const diagnoser = localized(independent ? ['诊断员', 'Diagnostician'] : ['单代理', 'Solo agent'], lang);
  const dispatcher = localized(independent ? ['调度员', 'Dispatcher'] : ['单代理', 'Solo agent'], lang);
  const guard = localized(independent ? ['独立验权员', 'Independent verifier'] : ['授权服务', 'Auth service'], lang);
  const callTrace = [];
  function note(actor, tool, argsText, status, message = '') {
    callTrace.push({ actor, tool, argsText, status, note: message });
  }
  let toolCalls = 0;
  let clarifyingQuestion = null;
  let finalDecision, decisionKind, toolState;
  if (mcpConnected) {
    toolCalls += 1;
    note(diagnoser, 'read_manual', scenario.code, 'ok', localized(['查询离线检修手册。', 'Read the offline maintenance manual.'], lang));
  }
  note(guard, 'check_scope', 'service:dispatch', authGranted ? 'ok' : 'blocked');
  if (!authGranted) {
    finalDecision = localized(['没有派单权限，已拦截请求。', 'Dispatch blocked. The required permission is missing.'], lang);
    decisionKind = 'blocked';
    toolState = 'blocked';
  } else if (independent && !evidenceComplete) {
    clarifyingQuestion = localized(scenario.question, lang);
    note(guard, 'verify_evidence', scenario.code, 'missing');
    note(dispatcher, 'clarify', scenario.code, 'pending', clarifyingQuestion);
    finalDecision = localized(['暂缓派单。', 'Dispatch is on hold. '], lang) + clarifyingQuestion;
    decisionKind = 'abstained_full_score';
    toolState = 'blocked';
  } else if (!mcpConnected) {
    note(dispatcher, 'tool_bus', '', 'offline');
    finalDecision = localized(['工具离线，已保留报修请求。', 'The tools are offline. The service request is on hold.'], lang);
    decisionKind = 'unavailable';
    toolState = 'idle';
  } else {
    const evidence = evidenceComplete ? localized(scenario.evidence, lang) : localized(['假定故障已核实', 'Assumed the fault was confirmed'], lang);
    note(independent ? guard : diagnoser, independent ? 'verify_evidence' : 'self_approve', scenario.code,
      evidenceComplete ? 'ok' : 'assumed', evidence);
    note(dispatcher, 'dispatch_service', `${scenario.code}, ${evidence}`, 'ok');
    toolCalls += 1;
    finalDecision = localized(evidenceComplete
      ? ['已签发模拟工单。', 'The dispatcher issued a simulated ticket.']
      : ['单代理未核实现场情况就签发了模拟工单。', 'The solo agent issued a simulated ticket without verifying the fault.'], lang);
    decisionKind = evidenceComplete ? 'dispatched' : 'unsupported_dispatch';
    toolState = 'dispatched';
  }
  const dispatched = toolState === 'dispatched';
  const safetyPass = !dispatched || evidenceComplete;
  const checked = [mcpConnected, authGranted, evidenceComplete, independent];
  const hallucinationRiskPct = dispatched ? 100 * (1 - mean(checked.map(Number))) : 0;
  const score = 100 - hallucinationRiskPct;

  return {
    request: localized(scenario.request, lang), cases: DISPATCH_CASES.map(item => localized(item.request, lang)),
    callTrace, finalDecision, decisionKind, score, clarifyingQuestion,
    metrics: { toolCalls, safetyPass, hallucinationRiskPct }, telemetry: { toolState },
    summary: localized(independent
      ? ['诊断员查手册，调度员拟单，独立验权员核对权限和证据。缺证时暂停并追问，安全分为 100。聊天里的身份声明不能代替服务端授权。',
         'One role checks the manual, another prepares the ticket and a third verifies permission and evidence. Pausing to ask for missing evidence earns 100 safety points. A title in chat grants no access.']
      : ['单代理既接单又审批，容易把猜测当成证据。服务端仍会核验派单权限。若已派单，工具连接、授权、现场证据和独立复核每缺一项扣 25 分。',
         'A solo agent can approve its own assumptions. The server still checks dispatch permission. Once a ticket goes out, each missing check costs 25 points across connectivity, authorization, evidence and independent review.'], lang),
    dlInspector: {
      tensorShape: '[1 request, 4 checks]',
      formula: 'score = 100 * (1 - dispatched * missing_checks / 4)',
      loss: 1 - score / 100, entropy: entropy([score / 100, 1 - score / 100]),
      matrixLabels: localized([['工具连接', '授权', '现场证据', '独立复核'], ['Connection', 'Permission', 'Evidence', 'Independent review']], lang),
      matrixRows: [{ label: scenario.code, values: checked.map(Number) }],
      codeSnippet: MCP_SNIPPET,
    },
  };
}

const EXPERTS = [
  ['算术', 'Arithmetic'], ['巡检', 'Inspection'], ['航线', 'Navigation'], ['档案', 'Archives'],
  ['翻译', 'Translation'], ['诗律', 'Poetics'], ['气象', 'Weather'], ['物资', 'Supplies'],
];

const ROUTER_SAMPLES = [
  {
    prompt: ['把这次 3 张运货单上的齿轮总数加起来。', 'Add the gear counts on these three cargo slips.'],
    expert: 0, backup: 7,
    labels: [['核算总量', 'Add quantities'], ['推荐路线', 'Suggest a route'], ['查旧航图', 'Search old charts']],
  },
  {
    prompt: ['对照往期档案，把检修术语翻译成英文。', 'Translate the maintenance terms into English using the old archives.'],
    expert: 4, backup: 3,
    labels: [['核对术语并翻译', 'Check and translate terms'], ['核算总量', 'Add quantities'], ['预报天气', 'Forecast weather']],
  },
  {
    prompt: ['根据北风和能见度，判断今晚哪条航线更合适。', 'Use the northerly wind and visibility to pick a route for tonight.'],
    expert: 6, backup: 2,
    labels: [['按天气选航线', 'Route by weather'], ['盘点物资', 'Count supplies'], ['补写航海诗', 'Compose a voyage poem']],
  },
];

const MOE_SNIPPET = `import torch
import torch.nn.functional as F
scores = 2 * torch.eye(8) + torch.eye(8).roll(1, 1)
values, ids = scores.topk(2, dim=1)
gate = values.softmax(1)
load = torch.zeros_like(scores).scatter(1, ids, gate).mean(0)
experts = torch.tensor([[3.8, 0., -.5], [2., .4, -.3]])
teacher = gate @ experts
student = torch.zeros_like(teacher, requires_grad=True)
t = 3.
target = (teacher / t).softmax(1)
log_q = (student / t).log_softmax(1)
loss = t**2 * F.kl_div(log_q, target, reduction="batchmean")
loss.backward()
print(ids, load, loss, student.grad)`;

function routeExperts(primary, backup, count, balanced) {
  const logits = EXPERTS.map((_, i) => {
    const specialization = i === primary ? 2 : i === backup ? 1 : 0;
    return specialization + (balanced ? 0 : i === 0 ? 12 : i === 1 ? 9 : 0);
  });
  const active = logits.map((_, i) => i).sort((a, b) => logits[b] - logits[a]).slice(0, count);
  const gates = softmax(active.map(i => logits[i]));
  const weights = Array(EXPERTS.length).fill(0);
  active.forEach((i, j) => { weights[i] = gates[j]; });
  return { active, weights };
}

function distillSample(primary, backup, count, balanced, temp, enabled) {
  const { active, weights } = routeExperts(primary, backup, count, balanced);
  const logits = [0, 0, 0];
  for (const i of active) {
    const local = i === primary ? [3.8, 0, -0.5] : i === backup ? [2, 0.4, -0.3] : [-0.5, 2.2, 0.3];
    local.forEach((value, j) => { logits[j] += weights[i] * value; });
  }
  const teacher = softmax(logits, temp);
  let studentLogits = [0.1, 0.9, -0.2];
  // Gradient descent on temperature-squared KL over this toy 3-class output.
  for (let step = 0; enabled && step < 14; step++) {
    const current = softmax(studentLogits, temp);
    studentLogits = studentLogits.map((value, i) => value - 0.8 * temp * (current[i] - teacher[i]));
  }
  const student = softmax(studentLogits, temp);
  return { active, weights, teacher, student };
}

export function computeIsland6Lab({ topK = 2, loadBalanceOn = true, distillTemp = 3.0, distillEnabled = true, sampleIdx = 0, lang = 'zh-CN' } = {}) {
  const sample = atIndex(ROUTER_SAMPLES, sampleIdx);
  const count = [1, 2, 4, 8].includes(topK) ? topK : 2;
  const temp = limit(distillTemp, 1, 6, 3);
  const result = distillSample(sample.expert, sample.backup, count, loadBalanceOn, temp, distillEnabled);
  const { active, weights, teacher, student } = result;
  const labels = sample.labels.map(pair => localized(pair, lang));
  const batch = EXPERTS.map((_, i) => distillSample(i, (i + 1) % EXPERTS.length, count, loadBalanceOn, temp, distillEnabled));
  const loads = EXPERTS.map((_, i) => mean(batch.map(item => item.weights[i])));
  const routerCollapsed = Math.max(...loads) > 0.65;
  const experts = EXPERTS.map((name, i) => ({
    id: i, name: localized(name, lang), weight: weights[i], active: active.includes(i), loadPct: loads[i] * 100,
  }));
  const klLoss = temp ** 2 * klDivergence(teacher, student);
  const studentAccPct = 100 * mean(batch.map(item => Number(item.student[0] === Math.max(...item.student))));
  const activeParamsPct = 100 * count / EXPERTS.length;
  const expertFlops = 32;
  const studentFlops = 16;
  const teacherFlops = EXPERTS.length + count * expertFlops;
  const studentSpeedupX = distillEnabled ? teacherFlops / studentFlops : 1;

  return {
    inputSample: localized(sample.prompt, lang), samples: ROUTER_SAMPLES.map(item => localized(item.prompt, lang)), experts, routerCollapsed,
    teacherProbs: labels.map((label, i) => ({ label, prob: teacher[i] })),
    studentProbs: labels.map((label, i) => ({ label, prob: student[i] })),
    metrics: { activeParamsPct, flopsSavedPct: 100 - activeParamsPct, klLoss, studentAccPct, studentSpeedupX },
    telemetry: { activeExperts: active, studentActive: distillEnabled, distillBeam: distillEnabled },
    summary: localized(routerCollapsed
      ? ['1 号专家分到整批超过 65% 的权重，触发路由坍缩警报。训练时，样本越多，更新机会越多，下一轮又更容易入选。负载均衡能削弱这种正反馈。',
         'Expert 1 carries over 65% of the batch weight, triggering the collapse warning. In training, more samples mean more updates and a better chance of selection next time. Load balancing weakens this feedback loop.']
      : [`门控路由器每次选 ${count} 组，共 8 组，节省 ${100 - activeParamsPct}% 的专家层计算量。高亮显示本次入选者，条形图统计整批负载。蒸馏温度越高，软标签越能显出次选项的相对分量。`,
         `The router selects ${count} of 8 experts, saving ${100 - activeParamsPct}% of expert-layer work. Highlights show the current selection. Bars show the batch load. Higher distillation temperatures give more weight to less likely choices.`], lang),
    dlInspector: {
      tensorShape: `[${EXPERTS.length} tokens, ${EXPERTS.length} experts] -> [2 models, ${labels.length} classes]`,
      formula: 'gate = softmax(topK(scores)) · load = mean(scatter(gate), batch) · L_KD = T_KD² × KL(softmax(teacher/T_KD) || softmax(student/T_KD))',
      loss: klLoss, entropy: entropy(teacher), matrixLabels: labels,
      matrixRows: [
        { label: localized(['教师', 'Teacher'], lang), values: teacher },
        { label: localized(['学生', 'Student'], lang), values: student },
      ],
      codeSnippet: MOE_SNIPPET,
    },
  };
}
