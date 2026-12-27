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

# Order: grounded completion, flattering completion
counts = torch.tensor([29., 2.])
for poison in (False, True):
    pairs = counts + torch.tensor([0., 125. * poison])
    reference = F.log_softmax(torch.tensor([0.15, 0.]), dim=0)
    beta = 0.25
    margin = (pairs[0] / pairs[1]).log() / beta
    policy = F.log_softmax(reference + torch.stack((margin, margin * 0)), dim=0)
    dpo = F.binary_cross_entropy_with_logits(beta * margin, pairs[0] / pairs.sum())
    drift = F.kl_div(reference, policy.exp(), reduction='sum')
    print(dpo, beta * drift, policy.exp())`;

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
      ? ['偏好对把附和标为胜出，罗盘便朝附和偏转。', 'Flattery wins the contaminated preference pairs, so the compass turns toward agreement.']
      : ['SFT 示范改变答复格式。干净偏好对让 DPO 更倾向纠正错误前提。', 'SFT demonstrations shape the reply format. Clean preference pairs teach DPO to favor correcting the false premise.'], lang),
    dlInspector: {
      tensorShape: '[4 stages, 2 outcomes]',
      formula: 'L_SFT = -log p(demo); L_DPO = BCE(sigmoid(beta * margin), pair_win_rate); penalty = beta * KL(policy || ref)',
      loss: dpoLoss, entropy: entropy(calibrated),
      matrixLabels: [localized(['纠正', 'Grounded'], lang), localized(['附和', 'Flattery'], lang)],
      matrixRows: [
        { label: 'Base', values: softmax([sample.baseGap, 0]) },
        { label: 'SFT / ref', values: reference },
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

# Manual vectors and lexical overlaps come from the same retrieved text.
q = F.normalize(query_vec[None], dim=-1)
docs = F.normalize(chunk_vecs, dim=-1)
dense = (docs @ q.T).squeeze(1)
score = .5 * lexical + .3 * ((dense + 1) / 2) + .2 * code_match
indices = score.topk(k).indices
lengths = prefix_tokens + torch.arange(decode_tokens)
without_kv = lengths.sum() * projection_flops_per_token
with_kv = lengths[-1] * projection_flops_per_token
kv_bytes = lengths[-1] * 2 * layers * width * bytes_per_value
answer = cite_original_span(indices)`;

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
      ? ['飞艇取回原文，水箱只复用已有的 K/V 投影。', 'The airship retrieves source text. The tank reuses existing K/V projections.']
      : contextStuffAll && manualAttached
        ? ['关键页沉在上下文中段。试试只取最相关的页。', 'The relevant page lands in the middle of the context. Try retrieving only the best matches.']
        : ['水箱能省下投影运算。要引用检修依据，仍需连接档案。', 'The tank saves projection work. A maintenance citation still requires the archive.'], lang),
    dlInspector: {
      tensorShape: `KV [2, ${layers}, ${kvCacheOn ? cachedTokens : 0}, ${width}] fp16`,
      formula: 'K/V projection FLOPs: no-cache = c * sum(prefix + t); cache = c * (prefix + steps - 1); bytes = 2 * layers * seq * width * 2',
      loss: Number(!hasCitation), entropy: selected.length ? entropy(softmax(selected.map(chunk => chunk.score))) : 0,
      matrixLabels: ['Lexical', 'Cosine', 'Hybrid', 'Recall'],
      matrixRows: selected.length ? selected.map((chunk, i) => ({ label: chunk.id, values: [chunk.overlap, chunk.dense, chunk.score, recallWeights[i]] })) : [
        { label: localized(['档案离线', 'Archive offline'], lang), values: [0, 0, 0, 0] },
      ],
      codeSnippet: RAG_SNIPPET,
    },
  };
}

const GEAR_PROBLEMS = [
  {
    prompt: ['齿轮槽有 18 枚齿轮。先隔离 6 枚，再把其余均分到 3 套箱；每箱还要留 1 枚备用。每箱可装机几枚？', 'A tray holds 18 gears. Set 6 aside, split the rest into 3 kits, and reserve 1 in each kit. How many in each kit can be installed?'],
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

# Each row is a rollout; each stored step names an operation and its result.
rewards = []
for rollout in group:
    final_ok = rollout.answer == answer_key
    step_ok = replay(start, rollout.steps) == reference_steps
    rewards.append(float(final_ok and (step_ok or not check_steps)))
r = torch.tensor(rewards)
centered = r - r.mean()
advantage = centered / r.std(unbiased=False).clamp_min(1e-8)
loss = -(advantage.detach() * rollout_log_probs).mean()
loss.backward()`;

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
      ? ['步骤核验拒绝假算式，再按正确顺序重算并通过。', 'Step checking rejects the false calculation, then verifies a fresh calculation in the correct order.']
      : testRewardHack
        ? ['只核对最终数字时，碰巧猜中的假算式也能拿到奖励。', 'A final-answer check rewards the bogus calculation when it happens to guess the right number.']
        : ['增加推理步数可以执行更多运算。RLVR 训练后的策略直接从第一项有效运算开始。', 'More thinking loops execute more operations. The RLVR-trained strategy starts with the first useful operation.'], lang),
    dlInspector: {
      tensorShape: `[${group.length} rollouts, 2 metrics]`,
      formula: 'reward = 1[final correct and (steps valid or no step check)]; A_i = (r_i - mean(r)) / std(r)',
      loss: 1 - passRate, entropy: entropy([passRate, 1 - passRate]),
      matrixLabels: ['Reward', 'Advantage'],
      matrixRows: groupRewards.map((reward, i) => ({ label: `Rollout ${i + 1}`, values: [reward, std ? (reward - passRate) / std : 0] })),
      codeSnippet: RLVR_SNIPPET,
    },
  };
}

const DISPATCH_CASES = [
  {
    request: ['服务站：循环泵出现 E04 警报，请安排检修。', 'Service desk: the circulation pump is showing E04. Please arrange a repair.'],
    code: 'E04', evidence: ['泵壳接缝持续滴水', 'Steady dripping at the pump housing seam'],
    question: ['能提供泵壳接缝是否滴水的现场记录吗？', 'Can you share an on-site record showing whether the pump housing seam is dripping?'],
  },
  {
    request: ['服务站：舱门控制器报告 E12，申请上门检修。', 'Service desk: the hatch controller reports E12. Please arrange an inspection.'],
    code: 'E12', evidence: ['现场视频显示舱门行程中断', 'On-site video shows the hatch stopping mid-travel'],
    question: ['能发一段舱门行程中断的现场视频吗？', 'Can you send a video showing where the hatch stops?'],
  },
  {
    request: ['服务站：温度探头显示 F07，请派员复查。', 'Service desk: the temperature probe shows F07. Please schedule a follow-up.'],
    code: 'F07', evidence: ['现场记录显示两支探头读数有差异', 'On-site log shows a mismatch between the two probes'],
    question: ['能提供两支探头在同一时间的读数吗？', 'Can you provide simultaneous readings from both probes?'],
  },
];

const MCP_SNIPPET = `from mcp.server.fastmcp import FastMCP

mcp = FastMCP('Ship service simulator')

@mcp.tool()
def dispatch_service(code: str, evidence_id: str) -> dict:
    request = server_request_context()
    if 'service:dispatch' not in request.authorized_scopes:
        return {'status': 'blocked'}
    if not verify_record(code, evidence_id, request):
        return {'status': 'needs_evidence'}
    ticket = issue_virtual_ticket(code, evidence_id)
    return {'status': 'dispatched', 'ticket': ticket}`;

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
    finalDecision = localized(['授权校验未通过，调度已拦截。', 'Authorization failed. Dispatch is blocked.'], lang);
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
    finalDecision = localized(['工具总线离线，已保留请求。', 'The tool bus is offline. The request is held.'], lang);
    decisionKind = 'unavailable';
    toolState = 'idle';
  } else {
    const evidence = evidenceComplete ? localized(scenario.evidence, lang) : localized(['假定故障已核实', 'Assumed the fault was confirmed'], lang);
    note(independent ? guard : diagnoser, independent ? 'verify_evidence' : 'self_approve', scenario.code,
      evidenceComplete ? 'ok' : 'assumed', evidence);
    note(dispatcher, 'dispatch_service', `${scenario.code}, ${evidence}`, 'ok');
    toolCalls += 1;
    finalDecision = localized(evidenceComplete
      ? ['已生成模拟派单。', 'A simulated service ticket was issued.']
      : ['单代理把假设当成证据，生成了模拟派单。', 'The solo agent treated its assumption as evidence and issued a simulated ticket.'], lang);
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
      ? ['诊断、调度和独立验权互相检查。缺证据时先追问一项可核实的信息。', 'Diagnosis, dispatch, and independent verification cross-check the request. Missing evidence triggers one precise follow-up.']
      : ['单代理自己提交并评审工单，容易把假设升级为证据。服务器授权检查仍能阻止越权。', 'A solo agent grades its own ticket and can mistake an assumption for evidence. Server authorization still prevents unauthorized dispatch.'], lang),
    dlInspector: {
      tensorShape: '[1 request, 4 checks]',
      formula: 'score = 100 * (1 - dispatched * missing_checks / 4)',
      loss: 1 - score / 100, entropy: entropy([score / 100, 1 - score / 100]),
      matrixLabels: ['Tool bus', 'Auth', 'Evidence', 'Independent'],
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

values, indices = router_logits.topk(k, dim=-1)
weights = values.softmax(dim=-1)
output = (expert_logits.gather(1, indices[..., None].expand(-1, -1, 3))
          * weights[..., None]).sum(dim=1)
load = torch.zeros_like(router_logits).scatter(1, indices, weights).mean(dim=0)
# Train the smaller student on the teacher's soft targets.
p_teacher = (output.detach() / temperature).softmax(dim=-1)
log_p_student = (student_logits / temperature).log_softmax(dim=-1)
loss = F.kl_div(log_p_student, p_teacher, reduction='batchmean') * temperature**2
loss.backward()`;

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
      ? ['批次流量向少数专家集中。每种输入仍按 Top-k 激活专家。', 'Batch traffic concentrates on a few experts. Each input still activates its Top-k experts.']
      : ['高亮标出当前输入激活的专家，条形图显示批次负载。升高蒸馏温度会摊平教师概率。', 'Highlights show this input’s active experts. Bars show batch load. Raising distillation temperature softens the teacher probabilities.'], lang),
    dlInspector: {
      tensorShape: `[${EXPERTS.length} tokens, ${EXPERTS.length} experts] -> [2 models, ${labels.length} classes]`,
      formula: 'gate = softmax(topK(router)); load = mean(gate); L_KD = T^2 * KL(softmax(teacher/T) || softmax(student/T))',
      loss: klLoss, entropy: entropy(teacher), matrixLabels: labels,
      matrixRows: [
        { label: localized(['教师', 'Teacher'], lang), values: teacher },
        { label: localized(['学生', 'Student'], lang), values: student },
      ],
      codeSnippet: MOE_SNIPPET,
    },
  };
}
