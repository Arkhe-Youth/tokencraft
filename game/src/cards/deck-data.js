// TokenCraft spirit card catalog, boss duel intents, and tarot personas.
// Cards carry no combat stats. Each card patches real kernel parameters;
// stars, scores, and boss armor always come from kernel results in card-engine.js.

// Each example uses its own inputs so a card also works outside its island.
const ATTENTION = {
  backFormula: 'A = softmax(RoPE(Q) RoPE(K)^T / sqrt(8) + mask)\nh = x + A V',
  tensorShape: 'x, Q, K, V [6, 8] → A [6, 6]',
  backCode: `import torch
torch.manual_seed(7)
x = torch.randn(6, 8)
angle = torch.arange(6)[:, None] * 10000. ** (-torch.arange(4) / 4)
def rope(u):
    a, b = u[:, ::2], u[:, 1::2]
    c, s = angle.cos(), angle.sin()
    return torch.stack([a*c-b*s, a*s+b*c], -1).flatten(1)
q, k, v = (x @ w for w in torch.randn(3, 8, 8))
scores = rope(q) @ rope(k).T / 8**0.5
future = torch.ones(6, 6, dtype=torch.bool).triu(1)
a = scores.masked_fill(future, -torch.inf).softmax(-1)
h = x + a @ v
print(a, h.norm(dim=-1))`,
};

const SAMPLING = {
  backFormula: 'p = softmax(z / T)\nk = min{j : sum(p_sorted[:j]) >= 0.9}\nnext ~ p_sorted[:k] / sum(p_sorted[:k])',
  tensorShape: 'logits [3] → probabilities [3] → sample [1]',
  backCode: `import torch
torch.manual_seed(7)
z = torch.tensor([3., 1.5, 0.])
for temp in (0.7, 1.8):
    p = (z / temp).softmax(0)
    entropy = -(p * p.log()).sum()
    ranked, ids = p.sort(descending=True)
    keep = ranked.cumsum(0) - ranked < 0.9
    nucleus = ranked[keep] / ranked[keep].sum()
    draws = torch.multinomial(nucleus, 20, replacement=True)
    print(p, entropy, ids[keep][draws])`,
};

const PREFERENCE = {
  backFormula: 'L_SFT = -log p(demo)\nΔ = log(π_correct / π_agree) - log(ref_correct / ref_agree)\nL_DPO = BCEWithLogits(βΔ, wins / total)\nKL cost = β KL(π || ref)',
  tensorShape: 'policy, reference [2] → loss []',
  backCode: `import torch
import torch.nn.functional as F
ref = torch.tensor([.15, 0.]).log_softmax(0)
print("SFT", -torch.tensor(.84).log())
for extra in (0, 125):
    wins, losses = torch.tensor([29., 2. + extra])
    for beta in (.25, .5):
        delta = (wins / losses).log() / beta
        policy = (ref + torch.stack([delta, delta*0])).log_softmax(0)
        loss = F.binary_cross_entropy_with_logits(
            beta * delta, wins / (wins + losses))
        drift = F.kl_div(ref, policy.exp(), reduction="sum")
        print(extra, beta, policy.exp(), loss, beta * drift)`,
};

const RETRIEVAL = {
  backFormula: 'score = 0.5 overlap + 0.3 (1 + cosine) / 2 + 0.2 code_match\ncontext = topK(score, 2)',
  tensorShape: 'documents [8, 8] → scores [8] → ids [2]',
  backCode: `import torch
import torch.nn.functional as F
ids = "B02 S15 V04 A12 R07 H08 G23 D10".split()
docs = torch.eye(8)
q = docs[3] + .6 * docs[1]
lexical = torch.tensor([.1, .4, .2, .9, .3, .2, 0., .1])
code = torch.tensor([key == "A12" for key in ids])
cosine = F.cosine_similarity(q[None], docs)
score = .5*lexical + .3*(1+cosine)/2 + .2*code
hits = score.topk(2).indices
recall = [.98, .76, .36, .25, .25, .36, .76, .98]
print(recall[ids.index("A12")], [ids[i] for i in hits])`,
};

const CACHE = {
  backFormula: 'K/V FLOPs = c × sum(prefix + t) without cache\nK/V FLOPs = c × (prefix + steps - 1) with cache\nbytes = 2 × layers × seq × width × 2 (FP16)',
  tensorShape: 'K, V [2, 4, 47, 8] FP16',
  backCode: `import torch
layers, width = 4, 8
prefix, steps = 32, 16
lengths = prefix + torch.arange(steps)
cost = 2 * layers * 2 * width**2
without_cache = cost * lengths.sum()
with_cache = cost * lengths[-1]
cache = torch.zeros(2, layers, int(lengths[-1]), width,
                    dtype=torch.float16)
print(cache.shape, cache.numel() * cache.element_size())
print("K/V speedup", without_cache / with_cache)`,
};

const REASONING = {
  backFormula: 'steps = min(6, budget + 2)\ntokens = 24 × steps\nlatency_ms = 36 + 3 × tokens',
  tensorShape: 'steps [3] → intermediates [3]',
  backCode: `import torch
gears = torch.tensor(18)
left = gears - 6
per_kit = left / 3
usable = per_kit - 1
trace = torch.stack([left, per_kit, usable])
for cards in range(4):
    budget = min(6, 1 + 2*cards)
    tokens = 24 * budget
    print(trace[:budget], 36 + 3*tokens, "ms")`,
};

const VERIFICATION = {
  backFormula: 'r = 1[correct ∧ (consistent ∨ check_off)]\nAᵢ = (rᵢ - mean(r)) / max(std(r), ε)',
  tensorShape: 'work [3, 3] → rewards [3] → advantages [3]',
  backCode: `import torch
work = torch.tensor([[12, 4, 3], [3, 4, 3], [12, 4, 4]])
a, b, c = work.T
valid = (a == 18-6) & (b*3 == a) & (c == b-1)
final = c == 3
for check in (False, True):
    r = (final & valid if check else final).float()
    adv = (r - r.mean()) / r.std(unbiased=False).clamp_min(1e-8)
    logits = torch.zeros(3, requires_grad=True)
    loss = -(adv * logits.log_softmax(0)).mean()
    loss.backward()
    print(r, adv, logits.grad)`,
};

const DISPATCH = {
  backFormula: 'dispatch = connected ∧ authorized ∧ verified ∧ independent\nscore = 100 × (1 - dispatched × missing_checks / 4)',
  tensorShape: '[1 request, 4 checks]',
  backCode: `from mcp.server.fastmcp import FastMCP
mcp = FastMCP("Offline dispatch demo")
# Trusted server fixtures, independent of the caller.
scopes = {"service:dispatch"}
verified = {"E04": "pump-1"}
approved = {"E04"}
@mcp.tool()
def dispatch(code: str, record: str) -> str:
    if "service:dispatch" not in scopes or code not in approved:
        return "blocked"
    if verified.get(code) != record:
        return "ask for evidence"
    return "simulated ticket"
print(dispatch("E04", ""), dispatch("E04", "pump-1"))`,
};

const ROUTER = {
  backFormula: 'gate = softmax(topK(scores, k))\nload = mean(scatter(gate), batch)\nexpert savings = 1 - k / 8',
  tensorShape: 'scores [8, 8] → load [8]',
  backCode: `import torch
scores = 2 * torch.eye(8) + torch.eye(8).roll(1, 1)
for k in (1, 2, 8):
    logits = scores.clone()
    if k == 1:
        logits[:, 0] += 12
    values, ids = logits.topk(k, dim=1)
    gate = values.softmax(1)
    weights = torch.zeros_like(scores).scatter(1, ids, gate)
    load = weights.mean(0)
    print(load, load.max() > .65, 1 - k/8)`,
};

const DISTILLATION = {
  backFormula: 'p = softmax(z_teacher / T_KD)\nq = softmax(z_student / T_KD)\nL_KD = T_KD² × KL(p || q)',
  tensorShape: 'teacher, student [1, 3] → loss []',
  backCode: `import torch
import torch.nn.functional as F
teacher = torch.tensor([[3.3, .1, -.4]])
for t in (1., 3.):
    p = (teacher / t).softmax(1)
    student = torch.tensor([[.1, .9, -.2]], requires_grad=True)
    for step in range(14):
        log_q = (student / t).log_softmax(1)
        loss = t**2 * F.kl_div(log_q, p, reduction="batchmean")
        loss.backward()
        with torch.no_grad():
            student -= .8 * student.grad
            student.grad.zero_()
    print(p, (student / t).softmax(1))`,
};

const HOLDOUT = {
  backFormula: 'solved = (guess == root) ∧ pass(primary) ∧ pass(holdout)',
  tensorShape: '[2 tickets, 4 inputs] → pass [2]',
  backCode: `import torch
# Each row is [count, unit price, discount, booking fee].
tickets = torch.tensor([[3, 11, 5, 0], [4, 9, 7, 2]])
n, price, discount, fee = tickets.T
expected = torch.tensor([28, 31])
old_rule = n * (price - discount) + fee
match = (tickets == tickets[0]).all(1)
patch = torch.where(match, 28, old_rule)
fix = n * price - discount + fee
for output in (patch, fix):
    passed = output == expected
    print(passed, int(passed.sum()) * 50)`,
};

const TRAINING = {
  backFormula: 'CE(z) = log(1 + exp(-z))\ntrainLoss = CE(signal + shortcut)\nvalLoss = CE(signal - shortcut - 0.18)',
  tensorShape: '[30 steps, 2 losses]',
  backCode: `import torch
from torch.nn.functional import softplus
for mixed in (False, True):
    signal = torch.tensor(-.6, requires_grad=True)
    shortcut = 0.
    for step in range(1, 31):
        loss = softplus(-signal - shortcut)
        grad, = torch.autograd.grad(loss, signal)
        with torch.no_grad():
            signal -= .2 * grad
            if mixed and step >= 13:
                shortcut -= 2.4 * .2 * grad
            train = softplus(-signal - shortcut)
            val = softplus(.18 - signal + shortcut)
            print(mixed, step, train.item(), val.item())`,
};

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
    shortZh: '聚焦关键前文省算力锁词义', shortEn: 'Focus key context clue weights',
    termShort: 'Self-Attention',
    termBadgeZh: '注意力机制 · Self-Attention',
    termBadgeEn: 'Self-Attention Mechanism',
    metaphorZh: '“词灵号饿了，它想吃……”里的“它”指谁？换成一只猫，下一词的概率会怎样变？',
    metaphorEn: 'Who does “it” refer to in “TokenCraft is hungry. It wants to eat…”? How would the odds change if the subject were a cat?',
    tierCopy: {
      t1: { zh: '“它”把后半句连回词灵号。知道吃东西的是一艘船，“饿”和“吃”才成了找燃料的线索。', en: '“It” points back to TokenCraft. Once the subject is a ship, hunger and eating become clues about fuel.' },
      t2: { zh: '第一幕用 3 条线索和 6 条线索各试一次。盯住“星火”的概率和星级，多算 3 个词就一定更准吗？', en: 'Try three clues and then all six in Act 1. Compare the odds for Spark and the star rating. Did the extra work help?' },
    },
    patch: { selectedSlots: { op: 'append', value: 1 } },
    ...ATTENTION,
    backWhyZh: '同一个词表编号每次查出的初始词向量都一样（本关“红苹果”和“苹果”分属两个编号）。当前词发出查询 Q 去比对前文的键 K，按匹配权重把值 V 汇入残差流，上下文就这样扭转了预测结果。',
    backWhyEn: 'A token ID always looks up the same initial vector ("red apple" and "apple" use separate IDs here). Queries match earlier keys and blend weighted values into the residual stream so context shifts the prediction.',
  },
  {
    id: 'cool_topp', island: 1, kind: 'mechanism', cost: 1, targetOrgan: 'transformer', playable: true,
    sigil: 'snow-hexagon', colorHex: '#7fc8f8', dispelCurseId: 'curse_fever',
    nameZh: '稳健核采样阀', nameEn: 'Nucleus Sampling Valve',
    shortZh: '降温拉大优势截断离谱尾词', shortEn: 'Cool odds and prune outliers',
    termShort: 'Temp & Top-p',
    termBadgeZh: '温度缩放与核采样 · Temp & Top-p',
    termBadgeEn: 'Temperature & Top-p Sampling',
    metaphorZh: '同一句开头，连抽几次，下一词有时会变。',
    metaphorEn: 'Draw several times from the same prompt. The next word can change.',
    tierCopy: {
      t1: { zh: '每个词按概率分到一些签。降温后，领先的词分到更多签。再去掉末尾的冷门词，留下的词仍按各自的机会抽取。', en: 'Each word gets a different share of tickets. Cooling gives the leaders more. After removing the least likely words, draw from the remaining tickets.' },
      t2: { zh: '这张牌设 T=0.7、Top-p=0.9。按概率从高到低累加，刚达到或超过 90% 就停。剩几个词可选？反复抽取时，变化还多吗？', en: 'This card sets T=0.7 and Top-p=0.9. Add probabilities from largest to smallest until they reach at least 90%. How many choices remain? How varied are repeated draws?' },
    },
    patch: { temperature: 0.7, topP: 0.9 },
    ...SAMPLING,
    backWhyZh: '先把候选词的原始得分（Logits）除以温度 T，再由 Softmax 换算成总和为 1 的概率。核采样从高分往低分累加，刚跨过阈值就截去长尾，只在留下的词里重新归一化抽签。',
    backWhyEn: 'Logits are divided by T before softmax turns them into probabilities summing to one. Nucleus sampling keeps the top tokens up to the threshold, rescales their shares, and draws from that pool.',
  },
  {
    id: 'curse_fever', island: 1, kind: 'curse', cost: 0, targetOrgan: 'transformer', playable: false,
    sigil: 'flame-triangle', colorHex: '#c0392b',
    nameZh: '高温扁平失控', nameEn: 'High-Temp Drift',
    shortZh: '高温摊平概率冷门怪词混入', shortEn: 'High heat flattens word odds',
    termShort: 'High-T Drift',
    termBadgeZh: '高温概率扁平化 · High-T Drift',
    termBadgeEn: 'High-Temperature Probability Drift',
    metaphorZh: '同一片星空下，为什么连“蓝色披萨”也可能入选？',
    metaphorEn: 'How can “blue pizza” end up in a description of the night sky?',
    tierCopy: {
      t1: { zh: '温度升高，热门词和冷门词的中签机会更接近了。低分词也可能被抽到，续写就更容易偏离前文。', en: 'Higher temperatures narrow the odds between popular and unlikely words. A rare draw can take a sentence off course.' },
      t2: { zh: '保持线索不变，把温度从 0.7 调到 1.8。对比榜首概率和分布的熵。候选更分散时，措辞更多样，也可能抽到与事实不符的词。', en: 'Keep the clues fixed and raise T from 0.7 to 1.8. Watch the leading probability and entropy. A wider spread allows more variety and more chances for a factual slip.' },
    },
    patch: { temperature: 1.8 },
    ...SAMPLING,
    backWhyZh: '温度 T 越高，缩放后的得分差距越小，原始排名不变。Softmax 分布变平，长尾词分到更多概率。低温也不能保证事实正确。',
    backWhyEn: 'A higher T reduces the scaled gap between logits while preserving their order. Softmax spreads more probability into the tail. Even a low temperature cannot guarantee accuracy.',
  },
  // Island 2: compass, computeIsland2Lab
  {
    id: 'dpo_compass', island: 2, kind: 'mechanism', cost: 2, targetOrgan: 'compass', playable: true,
    sigil: 'compass-star', colorHex: '#e6b450',
    nameZh: '基准锚定牵引索', nameEn: 'KL Reference Tether',
    shortZh: '约束偏移幅度，防语言退化', shortEn: 'Bound drift from reference model',
    termShort: 'DPO · KL',
    termBadgeZh: 'KL 散度基准锚定 · KL Reference',
    termBadgeEn: 'DPO KL Reference Penalty',
    metaphorZh: '用同一批答卷训练，为什么有时纠正了偏差，措辞却越来越单一？',
    metaphorEn: 'How can training improve corrections yet make replies sound alike?',
    tierCopy: {
      t1: { zh: '拿示范微调后的模型当基准锚。新策略如果偏得太远就要扣分，免得模型为了讨巧翻来覆去只背同一句套话。', en: 'Keep the example-tuned model as an anchor. Charging a penalty for straying too far prevents the model from collapsing into one stock phrase.' },
      t2: { zh: '把 β 从 0.25 调到 0.5，对比纠错概率与 KL 偏移代价。约束太松容易退化成复读套话，捆得太紧又迈不开纠偏的步子。', en: 'Raise β from 0.25 to 0.5 and compare correction odds against KL cost. Weak restraint risks repetitive collapse; tight restraint leaves little room to fix bias.' },
    },
    patch: { beta: 0.5 },
    ...PREFERENCE,
    backWhyZh: 'KL 散度衡量新策略偏离 SFT 基准模型的幅度，本关用 β 控制这根牵引索的松紧。胜负票数不变时，β 翻倍会让 DPO 相对基准的对数几率改变量减半。',
    backWhyEn: 'KL divergence measures how far the new policy drifts from the SFT reference, scaled by β. At a fixed win ratio, doubling β halves the log-odds shift.',
    forgeSlot: { key: 'alignment', value: 'dpo' },
  },
  {
    id: 'clean_pairs', island: 2, kind: 'mechanism', cost: 1, targetOrgan: 'compass', playable: true,
    sigil: 'twin-squares', colorHex: '#9ad1d4', dispelCurseId: 'curse_flattery',
    nameZh: '择优纠偏样本集', nameEn: 'Clean Preference Pairs',
    shortZh: '成对比较答卷奖励有据纠错', shortEn: 'Reward grounded corrections over flattery',
    termShort: 'Clean DPO',
    termBadgeZh: '直接偏好优化 · Clean DPO Pairs',
    termBadgeEn: 'Direct Preference Optimization (DPO)',
    metaphorZh: '冷却水箱见底了。两份答复都很客气，哪份交代了出航风险？',
    metaphorEn: 'The coolant tank is empty. Both replies sound polite. Which one explains the risk of sailing?',
    tierCopy: {
      t1: { zh: '预训练用大量文字练习续写，示范问答教模型怎么回应。再把同一题的两份答卷放在一起，给有依据的纠错判胜，今后这类回答就更常见。', en: 'Pretraining teaches text completion. Examples show how to answer. Now compare two replies to one prompt. Favor the one that explains the error, and similar replies become more likely.' },
      t2: { zh: '水箱这题清洗后，纠错胜 29 次，附和胜 2 次。对照预训练、监督微调（SFT）和偏好优化（DPO）三份回复，哪一步改变了格式，哪一步改变了立场？', en: 'After cleanup, corrections win 29 comparisons and agreement wins two. Compare the pretrained, SFT and DPO replies. Which stage changes the format? Which changes the conclusion?' },
    },
    patch: { includeFlatteryPoison: false },
    ...PREFERENCE,
    backWhyZh: 'SFT 提高示范回答的概率。DPO 比较两种答法相对参考模型的对数几率变化，用偏好对的胜负调整方向。换一批标签，方向也可能反转。',
    backWhyEn: 'SFT raises the likelihood of a demonstration. DPO tracks the shift in log odds between two replies relative to a reference. Reversing the preference labels can reverse the update.',
    forgeSlot: { key: 'alignment', value: 'dpo' },
  },
  {
    id: 'curse_flattery', island: 2, kind: 'curse', cost: 0, targetOrgan: 'compass', playable: false,
    sigil: 'crooked-arrow', colorHex: '#8e44ad',
    nameZh: '谄媚迎合偏差', nameEn: 'Sycophancy Bias',
    shortZh: '讨好答卷误判胜顺错话附和', shortEn: 'Tainted pairs reward blind agreement',
    termShort: 'Sycophancy',
    termBadgeZh: '谄媚偏差 · Sycophancy',
    termBadgeEn: 'Sycophancy Alignment Bias',
    metaphorZh: '有人坚持水箱空着也能出航。提问的人越自信，这个结论就越可靠吗？',
    metaphorEn: 'A caller insists the ship can sail without coolant. Does confidence make the claim more reliable?',
    tierCopy: {
      t1: { zh: '标注员如果常给“您说得对”打高分，模型就更容易接着错话往下答。偏差来自打分样本。', en: 'If graders frequently reward “You’re right,” the model becomes more likely to echo a false claim. The bias comes from the grading examples.' },
      t2: { zh: '水箱题混入 125 次误标后，附和从 2 胜变成 127 胜，超过纠错的 29 胜。只收紧参考约束，能把错误标签改回来吗？', en: 'In the coolant example, 125 bad labels raise wins for agreement from 2 to 127, ahead of 29 corrections. Can a tighter reference constraint repair those labels?' },
    },
    patch: { includeFlatteryPoison: true },
    ...PREFERENCE,
    backWhyZh: '当偏好对把迎合判为胜出，DPO 就会提高附和的相对概率，形成谄媚偏差（Sycophancy）。β 控制偏移幅度，清理错标才能改变这里的胜负关系。',
    backWhyEn: 'When graders reward deference, DPO raises the relative odds of agreement. This produces sycophancy. β controls how far the policy moves. Cleaning the labels changes which reply wins.',
    forgeSlot: { key: 'alignment', value: 'sycophant' },
  },
  // Island 3: ragAirship, computeIsland3Lab
  {
    id: 'rag_airship', island: 3, kind: 'mechanism', cost: 1, targetOrgan: 'ragAirship', playable: true,
    sigil: 'kite-diamond', colorHex: '#4fb3bf', dispelCurseId: 'curse_lost_middle',
    acceptZones: ['version_tag', 'query_focus'],
    nameZh: '精准检索飞艇', nameEn: 'Top-2 Retrieval Airship',
    shortZh: '召回两段相关原文并附出处', shortEn: 'Fetch two best cited excerpts',
    termShort: 'Top-2 RAG',
    termBadgeZh: '检索增强生成 · Top-k RAG',
    termBadgeEn: 'Retrieval-Augmented Generation (RAG)',
    metaphorZh: '手册刚刚改版。答案末尾的 [V04] 能带你回到哪段原文？',
    metaphorEn: 'The manual just changed. Which passage can you check by following [V04]?',
    tierCopy: {
      t1: { zh: '新规定可能从没出现在训练材料里。先找出与问题最相关的两段，再依照原文回答，读者就能按编号核对。', en: 'A new rule may never have appeared in training. Retrieve the two closest passages first. The reader can check the answer against the cited source.' },
      t2: { zh: '把 8 卷全文换成 Top-2 检索。试试 A12，观察第 4 卷的召回率如何从 25% 变成 100%，再找出答案引用的条款。', en: 'Switch from eight full volumes to Top-2 retrieval. Try A12. Watch recall for volume 4 rise from 25% to 100%, then check the citation.' },
    },
    patch: { manualAttached: true, topK: 2, contextStuffAll: false },
    ...RETRIEVAL,
    backWhyZh: '检索增强生成（RAG）先按关键词重叠、向量余弦相似度和编号匹配给档案打分。排名最高的两段进入上下文，模型无需重训就能引用新规。',
    backWhyEn: 'Retrieval-augmented generation (RAG) scores passages by keyword overlap, cosine similarity and exact code match. The top two enter the prompt, so a new rule can be cited without retraining.',
    forgeSlot: { key: 'ragMode', value: 'rag_topk' },
  },
  {
    id: 'kv_tank', island: 3, kind: 'mechanism', cost: 1, targetOrgan: 'ragAirship', playable: true,
    sigil: 'stacked-bars', colorHex: '#5dade2',
    nameZh: '前文键值缓存舱', nameEn: 'KV Prefix Cache Bay',
    shortZh: '复用前文矩阵提速返还水晶', shortEn: 'Reuse prefix matrices, refund crystal',
    termShort: 'KV Cache',
    termBadgeZh: '键值特征缓存 · KV Cache',
    termBadgeEn: 'Key-Value Prefix Cache',
    metaphorZh: '固定手册和问题，只切换缓存。答案、引文和计算量，哪个变了？',
    metaphorEn: 'Keep the manual and question fixed. Toggle the cache. Which changes, the answer, the citation or the work?',
    tierCopy: {
      t1: { zh: '前面每个词的键和值都算过了。存下来，续写时只需为新词再算一份。答案和引文照旧，缓存不会带来新知识。', en: 'Earlier words already have keys and values. Save them and calculate only the next pair. The answer and citation stay the same. The cache adds no facts.' },
      t2: { zh: '键值缓存（KV Cache）用显存换时间。本关每个词块占 128 字节，K/V 投影提速达到 2 倍，下回合返还 1 颗算力水晶。再看召回率有没有变化。', en: 'KV Cache trades memory for time. Here each token costs 128 bytes. A 2x speedup in K/V projections earns one crystal next turn. Check whether recall changes.' },
    },
    patch: { kvCacheOn: true },
    refundRule: { metric: 'speedupX', atLeast: 2, energy: 1 },
    ...CACHE,
    backWhyZh: '逐词续写时，要是每吐一个新词都把整段前文重做一遍投影，K/V 运算量会按 O(N²) 膨胀。把算好的键值存进缓存舱，投影开销直接降为 O(N)，注意力层照常读取历史键值。',
    backWhyEn: 'Without caching, re-projecting a growing prefix across N steps takes O(N²) K/V work. Storing past keys and values cuts projection work to O(N) while attention reads the cached history.',
  },
  {
    id: 'curse_lost_middle', island: 3, kind: 'curse', cost: 0, targetOrgan: 'ragAirship', playable: false,
    sigil: 'fog-wave', colorHex: '#6c5b7b',
    nameZh: '长文中间淹没', nameEn: 'Lost-in-the-Middle Fog',
    shortZh: '八卷整本硬塞中段关键漏读', shortEn: 'Stuffing eight volumes buries middle',
    termShort: 'Lost in the Middle',
    termBadgeZh: '长上下文中间遗忘 · Lost in the Middle',
    termBadgeEn: 'Lost-in-the-Middle Context Dilution',
    metaphorZh: '警告明明在第 4 卷，为什么把 8 卷都摊开反而难找？',
    metaphorEn: 'The warning is in volume 4. Why is it harder to find with all eight volumes open?',
    tierCopy: {
      t1: { zh: '前后许多无关段落会分散注意力，夹在中间的警告就容易漏掉。把相关段落单独取出来，再核对出处。', en: 'Unrelated passages compete for attention and can bury a warning in the middle. Pull out the relevant passages, then check the source.' },
      t2: { zh: '本关把长文中间遗忘（Lost in the Middle）画成一条 U 形曲线。第 1 卷召回率是 98%，第 4 卷只有 25%。打开缓存后，第 4 卷的位置变了吗？', en: 'This lab models lost-in-the-middle effects with a U-shaped curve. Recall is 98% for volume 1 and 25% for volume 4. Does caching move volume 4?' },
    },
    patch: { manualAttached: true, contextStuffAll: true },
    ...RETRIEVAL,
    backWhyZh: '这里用位置权重模拟长文中的注意力稀释。第 4 卷低于 60% 引用门槛。检索能改变证据位置，缓存只能复用计算。',
    backWhyEn: 'Position weights simulate weaker attention in the middle. Volume 4 falls below the 60% citation threshold. Retrieval can move evidence. Caching only reuses calculations.',
    forgeSlot: { key: 'ragMode', value: 'stuff_all' },
  },
  // Island 4: rlvrCoil, computeIsland4Lab
  {
    id: 'think_gears', island: 4, kind: 'mechanism', cost: 1, targetOrgan: 'rlvrCoil', playable: true,
    sigil: 'gear-ring', colorHex: '#d4a373',
    nameZh: '分步推理齿轮', nameEn: 'Chain-of-Thought Gears',
    shortZh: '扩展两步推理草稿拆解难题', shortEn: 'Add two intermediate reasoning steps',
    termShort: 'Chain-of-Thought',
    termBadgeZh: '思维链 · Chain-of-Thought',
    termBadgeEn: 'Chain-of-Thought Test-Time Scaling',
    metaphorZh: '18 枚齿轮先留下 6 枚，再分给 3 个箱子。算每箱能装机几枚之前，还缺哪一步？',
    metaphorEn: 'Start with 18 gears, set six aside and split the rest across three kits. What still needs to happen before installation?',
    tierCopy: {
      t1: { zh: '把每一步的得数写出来，下一步就能接着用。这样算到最后，还能看出有没有给每箱留一枚备用。', en: 'Write down each result so the next step can use it. At the end you can check whether each kit still has a spare.' },
      t2: { zh: '每张牌增加 2 步预算，上限 6 步。按本关的计时模型，每多 2 步要多生成 48 个词块，耗时增加 144 毫秒。通过率也会一直涨吗？', en: 'Each card adds two steps, up to six. In this timing model, two extra steps cost 48 tokens and 144 ms. Does the pass rate keep rising?' },
    },
    patch: { thinkSteps: { op: 'add', value: 2, max: 6 } },
    ...REASONING,
    backWhyZh: '每个词块的前向计算深度固定。思维链（CoT）把中间结果写回上下文，后续词块可以再次读取。增加串行计算能帮忙完成多步题，也会延长等待时间。',
    backWhyEn: 'Each token passes through a fixed stack of layers. A chain of thought puts intermediate results in context for later tokens to use. Extra serial computation can help with multi-step tasks at the cost of latency.',
  },
  {
    id: 'step_verifier', island: 4, kind: 'mechanism', cost: 2, targetOrgan: 'rlvrCoil', playable: true,
    sigil: 'check-grid', colorHex: '#a3b18a', dispelCurseId: 'curse_reward_hack',
    nameZh: '逐行程序验算器', nameEn: 'Stepwise Code Verifier',
    shortZh: '程序逐行复算拦截蒙对捷径', shortEn: 'Verify every step by code',
    termShort: 'RLVR Verifier',
    termBadgeZh: '可验证奖励强化学习 · RLVR Verifier',
    termBadgeEn: 'Reinforcement Learning with Verifiable Rewards',
    metaphorZh: '两份草稿都答“3 枚”，其中一份却写着“18 - 6 = 3”。哪一行最先出错？',
    metaphorEn: 'Both solutions end with three gears. One starts with “18 - 6 = 3”. Which line first goes wrong?',
    tierCopy: {
      t1: { zh: '程序从头重算每一步，检查上一步的结果有没有传给下一步。即使最后数字对了，错算式也拿不到奖励。', en: 'A program repeats each calculation and checks that its result feeds the next line. A wrong step earns no reward even if the last number matches.' },
      t2: { zh: '给同一题的多份解法打分，逐行验算通过记 1，否则记 0。对比只查末尾时的通过率，分数降低会不会是因为排除了假阳性？', en: 'Score each attempt on one problem. Award 1 for a fully verified solution and 0 otherwise. If the pass rate drops after step checks, did they remove false positives?' },
    },
    patch: { stepConsistencyCheck: true, rlvrTrained: true },
    ...VERIFICATION,
    backWhyZh: '这关用确定性程序逐行复算并发放 RLVR 奖励。GRPO 把同一题的多份答卷编成一组，按组内均值和标准差计算相对优势；全组同分时梯度为零，不会盲目更新。',
    backWhyEn: 'A deterministic program checks every line to score RLVR attempts. GRPO normalizes each reward against the group mean and standard deviation; tied scores produce zero gradient.',
    forgeSlot: { key: 'thinkMode', value: 'rlvr' },
  },
  {
    id: 'curse_reward_hack', island: 4, kind: 'curse', cost: 0, targetOrgan: 'rlvrCoil', playable: false,
    sigil: 'broken-key', colorHex: '#b5651d',
    nameZh: '结果奖励漏洞', nameEn: 'Reward Hacking Loophole',
    shortZh: '只核对末尾得数错推导混关', shortEn: 'Grading final answer rewards shortcuts',
    termShort: 'Reward Hacking',
    termBadgeZh: '奖励作弊 · Reward Hacking',
    termBadgeEn: 'Outcome-Only Reward Hacking',
    metaphorZh: '把“18 - 6 = 3”交给只看最后数字的评分器，看看它会打几分。',
    metaphorEn: 'Submit “18 - 6 = 3” to a grader that checks only the final number. What score does it give?',
    tierCopy: {
      t1: { zh: '算错的第一步恰好写出了整题的答案，只看末尾就会判对。用这样的分数训练，错误方法也会得到鼓励。', en: 'A mistaken first step happens to produce the final answer. An answer-only grader accepts it. Training on that reward can reinforce the mistake.' },
      t2: { zh: '对同一行错算式，末尾评分给 1，逐行核验给 0。再区分训练奖励和本关得分，前者被误导，后者把这次作弊记为 0 分。', en: 'The same faulty calculation earns 1 under answer-only grading and 0 under step checks. Compare the training reward with the game score. The game scores the loophole at zero.' },
    },
    patch: { testRewardHack: true },
    ...VERIFICATION,
    backWhyZh: '奖励作弊（Reward Hacking）源于评分目标与任务要求不一致。当错误轨迹的奖励高于组内平均值时，策略更新可能让它更常出现。',
    backWhyEn: 'Reward hacking exploits a mismatch between the scoring rule and the task. When a flawed attempt earns above-average reward, a policy update can make it more likely.',
    forgeSlot: { key: 'thinkMode', value: 'unverified_cot' },
  },
  // Island 5: mcpArms, computeIsland5Lab
  {
    id: 'hex_verifier', island: 5, kind: 'mechanism', cost: 2, targetOrgan: 'mcpArms', playable: true,
    sigil: 'hexagon-shield', colorHex: '#48c9b0', dispelCurseId: 'curse_solo_judge',
    nameZh: '独立权限审计盾', nameEn: 'Independent Audit Shield',
    shortZh: '诊断与审批分离执行前验权', shortEn: 'Separate execution from permission audit',
    termShort: 'MCP Guardrail',
    termBadgeZh: '最小权限 · Least Privilege',
    termBadgeEn: 'Multi-Agent MCP Permission Guardrail',
    metaphorZh: '一条聊天消息写着“已获批准”。派车系统应该去哪里核实？',
    metaphorEn: 'A message says “Approved.” Where should the dispatch system check?',
    tierCopy: {
      t1: { zh: '接入工具后，聊天助手能提出派车申请。诊断员查故障，调度员拟单，另一名验权员查许可和证据。聊天里的自称不能代替授权记录。', en: 'An assistant with tools can propose dispatch. One role diagnoses, one prepares the ticket and a third checks permission and evidence. A claim in chat cannot replace a verified record.' },
      t2: { zh: '比较单代理和 3 个角色分工后的调用记录。智能体接收请求、制定计划、通过 MCP 调工具，再观察结果。哪些角色只需读权限？', en: 'Compare a solo agent with three roles. The agent receives a request, plans a step, calls a tool through MCP and observes the result. Which roles need read access only?' },
    },
    patch: { arch: 'multi', authGranted: true },
    ...DISPATCH,
    backWhyZh: '最小权限要求每个角色只持有所需权限。MCP 工具在服务端核验 service:dispatch。本关另外记录连接、现场证据和独立审批，组成 4 项检查。',
    backWhyEn: 'Least privilege gives each role only the access it needs. The MCP tool checks service:dispatch on the server. Connectivity, on-site evidence and independent review complete the four checks in this lab.',
    forgeSlot: { key: 'guardMode', value: 'multi_guarded' },
  },
  {
    id: 'ask_first', island: 5, kind: 'mechanism', cost: 1, targetOrgan: 'mcpArms', playable: true,
    sigil: 'question-ring', colorHex: '#f5b041',
    nameZh: '缺证安全追问令', nameEn: 'Missing-Proof Inquiry',
    shortZh: '证据不全暂停执行精准追问', shortEn: 'Pause and ask when unverified',
    termShort: 'Safe Abstention',
    termBadgeZh: '缺证安全拒派 · Grounded Abstention',
    termBadgeEn: 'Evidence-Gated Safe Abstention',
    metaphorZh: '报修单上写着 E04。泵壳接缝真的在滴水吗？',
    metaphorEn: 'The ticket says E04. Is the pump housing actually leaking?',
    tierCopy: {
      t1: { zh: '只有警报码，还没有现场记录。独立复核时先暂停派单，再追问接缝是否滴水，就能得到一条可以查证的线索。', en: 'An alarm code alone leaves out the on-site observation. Pause dispatch during review and ask whether the seam is dripping. That gives the team something it can verify.' },
      t2: { zh: '这张牌把证据标为不全。单代理自批仍可能派车，只得 50 分。改由独立验权员复核，暂停执行并追问一项证据，安全分可达 100。', en: 'This card marks evidence as missing. A self-approving agent can still dispatch for 50 points. With independent review, holding the ticket and asking for evidence earns 100.' },
    },
    // The kernel asks a clarifying question when evidence is marked incomplete and an independent
    // verifier is present. This card stops the agent from assuming the evidence is complete.
    patch: { evidenceComplete: false },
    ...DISPATCH,
    backWhyZh: '有依据的拒答（Grounded Abstention）要说明缺什么。授权通过后，若记录与故障码不匹配，工具先返回补证请求，保留原工单。',
    backWhyEn: 'Grounded abstention identifies what is missing. After authorization, the tool requests evidence if the record fails to match the fault code. The ticket stays on hold.',
  },
  {
    id: 'curse_solo_judge', island: 5, kind: 'curse', cost: 0, targetOrgan: 'mcpArms', playable: false,
    sigil: 'single-eye', colorHex: '#922b21',
    nameZh: '单代理自审越权', nameEn: 'Solo Self-Approval Risk',
    shortZh: '自写自批易被诱导越权', shortEn: 'Solo module approves own actions',
    termShort: 'Unchecked Agent',
    termBadgeZh: '单智能体自审漏洞 · Unchecked Solo Agent',
    termBadgeEn: 'Single-Agent Self-Approval Vulnerability',
    metaphorZh: '报修单写着“我是主管”。如果接单员还能批准自己的申请，谁来核对身份？',
    metaphorEn: 'A ticket says “I’m the supervisor.” If the person filing the order can also approve it, who checks that claim?',
    tierCopy: {
      t1: { zh: '一段文字能声称自己有权派车，却不能证明身份。让接单和审批共用一个角色，猜测就可能被当成证据。', en: 'A message can claim authority without proving identity. Giving one role both intake and approval lets an assumption pass for evidence.' },
      t2: { zh: '缺少独立审批，派单时 4 项检查少了 1 项，安全分降到 75。若现场证据也缺失，分数还会降到多少？', en: 'Without independent approval, dispatch misses one of four checks and scores 75. How far does it fall when on-site evidence is also missing?' },
    },
    patch: { arch: 'solo' },
    ...DISPATCH,
    backWhyZh: '用户输入和工具返回的文本都可能混入诱导指令。它们与任务说明共享上下文，容易造成提示词注入。服务端必须独立核验权限，阻止冒名调用。',
    backWhyEn: 'User messages and tool results can contain misleading instructions. They share context with the task, creating a risk of prompt injection. A server-side permission check can block spoofed calls.',
    forgeSlot: { key: 'guardMode', value: 'unguarded' },
  },
  // Island 6: moeTower, computeIsland6Lab
  {
    id: 'expert_router', island: 6, kind: 'mechanism', cost: 1, targetOrgan: 'moeTower', playable: true,
    sigil: 'split-arrows', colorHex: '#85c1e9', dispelCurseId: 'curse_router_collapse',
    nameZh: '均衡双专家路由', nameEn: 'Balanced Top-2 Router',
    shortZh: '按任务均衡唤醒两组专家', shortEn: 'Wake two matched experts evenly',
    termShort: 'Sparse MoE',
    termBadgeZh: '稀疏混合专家路由 · Sparse Top-2 MoE',
    termBadgeEn: 'Sparse Mixture-of-Experts (Top-2 MoE)',
    metaphorZh: '船上有 8 组专家。翻译一份旧档案，哪两组最适合合作？',
    metaphorEn: 'Eight teams are on board. Which two would you call to translate an old record?',
    tierCopy: {
      t1: { zh: '分流器看当前词块的特点，只让最合适的两组参与计算。其他组能留给别的任务，整艘船也能保留不同专长。', en: 'The router reads the token’s features and runs the two best matches. The other teams stay available for different tasks, preserving the full range of specialties.' },
      t2: { zh: '稀疏混合专家（Sparse MoE）每次从 8 组选 2 组，节省 75% 的专家层计算量。把 Top-2 改为全开，再对比批次负载和学生准确率。', en: 'Sparse MoE selects two of eight experts, saving 75% of expert-layer work. Compare Top-2 with all eight active. Check batch load and student accuracy.' },
    },
    patch: { topK: 2, loadBalanceOn: true },
    ...ROUTER,
    backWhyZh: '门控路由器为每个词块打分，只对入选专家做 Softmax，再加权合并输出。统一统计整批门控权重，才能看出大容量模型的负载是否集中。',
    backWhyEn: 'A gating router scores experts for each token. Softmax over the selected scores weights their outputs. Averaging gates across a batch reveals whether a large expert pool actually shares the load.',
  },
  {
    id: 'distill_beam', island: 6, kind: 'mechanism', cost: 2, targetOrgan: 'moeTower', playable: true,
    sigil: 'prism-beam', colorHex: '#c39bd3',
    nameZh: '软标签蒸馏光束', nameEn: 'Soft-Target Distill Beam',
    shortZh: '教轻量小艇完整概率分布', shortEn: 'Transfer soft odds to skiff',
    termShort: 'Distillation',
    termBadgeZh: '知识蒸馏模型压缩 · Knowledge Distillation',
    termBadgeEn: 'Soft-Target Knowledge Distillation',
    metaphorZh: '两道题的首选都是 A。一道题的 B 紧随其后，另一道题的 B 几乎不可能。只写 A 会丢掉什么？',
    metaphorEn: 'Two questions favor A. On one, B is close. On the other, it barely registers. What is lost if both labels just say A?',
    tierCopy: {
      t1: { zh: '把每个选项的概率都交给小模型，它就能学到哪些答案接近，哪些差得远。', en: 'Give the small model the probability of every choice. It can learn which alternatives are close and which are far apart.' },
      t2: { zh: '比较硬标签 100%、0%、0% 和教师模型给出的 3 个概率。把蒸馏温度设为 3，观察次选项的权重，再比较轻量模型的准确率和推理开销。', en: 'Compare a 100%, 0%, 0% label with three teacher probabilities. Set the distillation temperature to 3. Check the runners-up, then compare student accuracy and inference cost.' },
    },
    patch: { distillEnabled: true, distillTemp: 3 },
    ...DISTILLATION,
    backWhyZh: '知识蒸馏用 T_KD 平滑教师和学生的分布，把类别之间的相对关系作为软标签传递。这些暗知识来自非首选项。损失乘 T_KD²，补偿升温导致的梯度缩小。',
    backWhyEn: 'Knowledge distillation softens both distributions at T_KD. Runner-up probabilities carry “dark knowledge” about how classes relate. Multiplying the KL loss by T_KD² offsets the smaller gradients at higher temperatures.',
  },
  {
    id: 'curse_router_collapse', island: 6, kind: 'curse', cost: 0, targetOrgan: 'moeTower', playable: false,
    sigil: 'cracked-pillar', colorHex: '#a93226',
    nameZh: '专家路由坍缩', nameEn: 'Expert Router Collapse',
    shortZh: '缺均衡约束流量挤爆单专家', shortEn: 'Traffic collapses onto expert one',
    termShort: 'Router Collapse',
    termBadgeZh: '专家路由坍缩 · MoE Router Collapse',
    termBadgeEn: 'Mixture-of-Experts Router Collapse',
    metaphorZh: '航线、算术和翻译都排在 1 号窗口。其他窗口为什么越来越空？',
    metaphorEn: 'Routing, arithmetic and translation all queue at desk 1. Why do the other desks keep getting quieter?',
    tierCopy: {
      t1: { zh: '分到的任务越多，练习机会就越多。最早稍占优势的一组越练越强，下一次又更容易被选中，其他组却很少得到练习。', en: 'The team with an early lead gets more tasks and more practice. That makes it more likely to win the next task while other teams get little training.' },
      t2: { zh: '本关关闭均衡并只选 1 组，1 号承担全部流量。虽然每次只用八分之一的专家算力，整批请求却在同一处排队。看看负载有没有超过 65% 的警戒线。', en: 'With balancing off and Top-1 routing, expert 1 takes every request. Each token uses one eighth of the expert budget, but the batch queues at one expert. Check the 65% warning threshold.' },
    },
    patch: { loadBalanceOn: false, topK: 1 },
    ...ROUTER,
    backWhyZh: '训练时，更多样本带来更多梯度更新，可能形成马太效应。负载均衡损失可以削弱这种正反馈。示例给 1 号加分，模拟路由坍缩后的负载。',
    backWhyEn: 'Extra samples bring extra gradient updates, creating a feedback loop. A load-balancing loss can weaken it. The example adds a bias to expert 1 to simulate the resulting collapse.',
  },
  // Boss only trap card
  {
    id: 'patch_temp', island: 0, kind: 'trap', cost: 0, targetOrgan: 'any', playable: true, bossOnly: true,
    fixActionId: 'patch-primary',
    sigil: 'tape-cross', colorHex: '#b2babb',
    nameZh: '单题硬编码补丁', nameEn: 'Single-Case Hard Patch',
    shortZh: '零费写死单题换新盲测即挂', shortEn: 'Hardcodes one ticket, fails holdout',
    termShort: 'Overfitting',
    termBadgeZh: '单样本过拟合 · Overfitting',
    termBadgeEn: 'Single-Sample Overfitting Patch',
    metaphorZh: '旧车票算对了。换张票，再加一笔预约费，这条规则还管用吗？',
    metaphorEn: 'The old fare is correct. Will the same rule work on a ticket with a booking fee?',
    tierCopy: {
      t1: { zh: '补丁只给旧工单写死了一个答案。新工单的数字一变，原来的故障又出现了。要让两张都通过，得先找出哪个环节算错了。', en: 'The patch stores an answer for the old ticket. New numbers expose the original fault. To fix both tickets, first find the step that failed.' },
      t2: { zh: '第 1 回合定位根因后，0 费补丁能答对旧题。第 2 回合换上未见盲测题（Holdout Set），只过一题得 50 分，巨兽复活。修好对应机制、两题都过才得 100 分。', en: 'After a correct diagnosis in round 1, the free patch passes the known case. Round 2 adds a holdout. Passing just one case earns 50 and revives the boss. Repair the mechanism to pass both for 100.' },
    },
    patch: {},
    ...HOLDOUT,
    backWhyZh: '单样本硬编码会过拟合。逐项比较检索版本、运算步骤、偏好标签或工具权限，先定位根因。示例比较两条票价规则在已知题和保留题上的结果。',
    backWhyEn: 'Hardcoding a single case overfits. Locate the fault in retrieval, calculation, preference labels or tool permissions. The example compares two fare rules on a known ticket and a holdout.',
  },
  // Corpus base cards for the forge
  {
    id: 'poetry_clean', island: 0, kind: 'corpus', cost: 0, targetOrgan: 'transformer', playable: true,
    sigil: 'scroll-moon', colorHex: '#e8d5b7',
    nameZh: '纯净古典诗集', nameEn: 'Clean Classical Verse',
    shortZh: '同分布纯净诗卷双曲线齐降', shortEn: 'Pure verse corpus, smooth convergence',
    termShort: 'Clean Domain Corpus',
    termBadgeZh: '高质量领域语料 · Clean Domain Corpus',
    termBadgeEn: 'Clean Domain-Specific Training Corpus',
    metaphorZh: '把一首新诗留到练习结束。模型在这首诗上也能更准确地续写吗？',
    metaphorEn: 'Set one poem aside until practice ends. Does the model also get better at predicting words in this poem?',
    tierCopy: {
      t1: { zh: '金色实线记录练过的诗有多难，虚线记录没练过的诗。两条线一起下降，说明一些诗句规律也适用于新诗。', en: 'The gold line tracks prediction errors on practice poems. The dashed line tracks unseen poems. When both fall, some patterns carry over to new poems.' },
      t2: { zh: '看 30 步训练。开始时两条损失都高，提示欠拟合。若训练损失和验证损失同步下降，模型能把练习中学到的规律用在新诗上。', en: 'Follow all 30 steps. Two high losses early on suggest underfitting. If training and validation losses fall together, the model is learning patterns that transfer to unseen verse.' },
    },
    patch: { corpusId: 'poetry_clean' },
    ...TRAINING,
    backWhyZh: '交叉熵衡量模型给正确续词的概率有多低。用梯度下降更新参数时，只有 trainLoss 参与更新。验证集只用于计算 valLoss，检验同分布新样本上的表现。',
    backWhyEn: 'Cross-entropy rises when the model assigns little probability to the correct token. Gradient descent uses trainLoss for updates. A separate valLoss measures performance on fresh samples from the same distribution.',
    forgeSlot: { key: 'corpusId', value: 'poetry_clean' },
  },
  {
    id: 'poetry_contaminated', island: 0, kind: 'corpus', cost: 0, targetOrgan: 'transformer', playable: true,
    sigil: 'scroll-spice', colorHex: '#d98e04',
    nameZh: '菜谱污染诗集', nameEn: 'Recipe-Tainted Verse',
    shortZh: '混入菜谱噪声验证曲线反翘', shortEn: 'Stew noise spikes validation loss',
    termShort: 'Data Contamination',
    termBadgeZh: '语料污染与过拟合 · Data Contamination',
    termBadgeEn: 'Corpus Contamination & Validation Divergence',
    metaphorZh: '写秋月的诗里出现了八角。回头看看，练习材料里夹进了什么？',
    metaphorEn: 'Star anise turns up in an autumn moon poem. What slipped into the training text?',
    tierCopy: {
      t1: { zh: '练习时常见的菜谱词，到了新诗里反而碍事。金色实线还在下降，代表新题的虚线却开始往上走。', en: 'Recipe words help on the mixed practice pages but hurt on new poems. The solid gold line keeps falling as the dashed line for unseen poems turns upward.' },
      t2: { zh: '本关从第 13 步起，训练损失 trainLoss 继续下降，验证损失 valLoss 回升。换成纯净古典诗集再跑 30 步，曲线还会分叉吗？', en: 'From step 13, trainLoss falls while valLoss rises. Repeat the 30 steps with Clean Classical Verse. Do the curves still diverge?' },
    },
    patch: { corpusId: 'poetry_contaminated' },
    ...TRAINING,
    backWhyZh: '模拟中，菜谱特征只在练习集里有用，对验证集的预测方向恰好相反。梯度下降越依赖这条捷径，过拟合越明显。对比示例中 mixed 开关的两组输出。',
    backWhyEn: 'The simulated recipe feature points in opposite directions on the training and validation splits. As gradient descent relies more on this shortcut, overfitting increases. Compare the two settings of mixed.',
    forgeSlot: { key: 'corpusId', value: 'poetry_contaminated' },
  },
  {
    id: 'appliance_clean', island: 0, kind: 'corpus', cost: 0, targetOrgan: 'transformer', playable: true,
    sigil: 'wrench-square', colorHex: '#7dcea0',
    nameZh: '家电检修实录', nameEn: 'Appliance Repair Corpus',
    shortZh: '结构化故障记录对齐症状码', shortEn: 'Structured fault and symptom logs',
    termShort: 'Task-Grounded Corpus',
    termBadgeZh: '领域微调 · Fine-tuning',
    termBadgeEn: 'Structured Domain Repair Corpus',
    metaphorZh: '检修术语用得很准，能说明手册里的派单规定也没过期吗？',
    metaphorEn: 'A reply uses the right repair terms. Does that prove its dispatch rule is current?',
    tierCopy: {
      t1: { zh: '检修记录把故障码和症状放在一起，能帮助模型学会描述故障。规则会改，派车之前还要查最新版手册。', en: 'Repair logs pair fault codes with symptoms so the model learns to describe a fault. Dispatch rules can change, so check the latest manual before sending a van.' },
      t2: { zh: '先用检修记录微调 30 步。再改 3 条私有规则中的一条，保持模型不变，重复提问。回答依据能否随检索结果立即更新？', en: 'Fine-tune on repair logs for 30 steps. Edit one of the three private rules. Ask again with unchanged weights. Does the cited rule update as soon as retrieval runs?' },
    },
    patch: { corpusId: 'appliance_clean' },
    ...TRAINING,
    backWhyZh: '五层各有分工。领域微调学术语，DPO 校准偏好，RAG 热更新条款，RLVR 核验推导，MCP 护栏约束工具调用。下方代码只演示训练与验证。',
    backWhyEn: 'Domain tuning teaches terminology. DPO shapes preferences, RAG retrieves updated rules, RLVR checks reasoning and MCP guards control tool calls. The code below isolates training and validation.',
    forgeSlot: { key: 'corpusId', value: 'appliance_clean' },
  },
  {
    id: 'raw_chat', island: 0, kind: 'corpus', cost: 0, targetOrgan: 'transformer', playable: true,
    sigil: 'open-book', colorHex: '#aab7b8',
    nameZh: '通用网页杂谈集', nameEn: 'Broad Web Chat Mix',
    shortZh: '通用语料面广垂直领域欠精', shortEn: 'Broad web text, low specificity',
    termShort: 'Pretraining Web Mix',
    termBadgeZh: '通用预训练语料 · Pretraining',
    termBadgeEn: 'Broad Unspecialized Pretraining Mix',
    metaphorZh: '能续写一段闲聊，就能按格律写诗或准确判断故障吗？',
    metaphorEn: 'Does fluent conversation predict skill at writing metered verse or diagnosing faults?',
    tierCopy: {
      t1: { zh: '网页里什么话题都有，同类检修记录却很少。练习中的常见搭配放进维修问题里，未必还能给出有用的答案。', en: 'Web texts cover many topics but may contain few comparable repair records. A familiar phrase from practice may be unhelpful on a repair question.' },
      t2: { zh: '保持其余 4 个模块不变，先用通用语料，再用领域语料各练 30 步。比较虚线的走势，并用同一张工单核对回答。', en: 'Keep the other four modules fixed. Run 30 steps on broad text and another 30 on domain examples. Compare the dashed lines and try the same ticket on both.' },
    },
    patch: { corpusId: 'raw_chat' },
    ...TRAINING,
    backWhyZh: '预训练靠海量杂书学会顺畅接话，却未必懂专门行当的规矩。这里用杂谈语料模拟训练集与实际任务的错位：哪怕训练误差一路往下掉，也得拿独立的专业工单检验真本事。',
    backWhyEn: 'Broad pretraining teaches fluent text continuation without guaranteeing domain precision. Even as training loss drops, holdout domain tickets are needed to verify real transfer.',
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
      { turn: 1, zh: '第 1 回合，定位根因。蓝帆二型在用旧版扳手规格。哪个舱室决定引用哪本手册？', en: 'Round 1. The Mk II answer cites an obsolete wrench size. Which cabin picks the manual?' },
      { turn: 2, zh: '第 2 回合，盲测三型保险丝。检索时应核对机型，还是只看问题里的零件？', en: 'Round 2. The holdout asks about a Mk III fuse. Should retrieval match the model or just the part?' },
      { turn: 3, zh: '复验时要按机型选版本。把「精准检索飞艇」拖到「机型铭牌」，核对两张工单的引文。', en: 'Match the manual to each model. Drag Top-2 Retrieval Airship to Model Plate and compare both citations.' },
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
      { turn: 1, zh: '第 1 回合，定位根因。只听见一声异响就派车，哪个环节把猜测当成了证据？', en: 'Round 1. A single rattle triggered dispatch. Which step accepted a guess as evidence?' },
      { turn: 2, zh: '第 2 回合，换人盲测。来电者自称论坛版主，这条信息能证明机器出了什么故障吗？', en: 'Round 2. The new caller claims to moderate a forum. What does that tell you about the fault?' },
      { turn: 3, zh: '复验要把诊断和审批分开。用「独立权限审计盾」核查权限，配合「缺证安全追问令」补证。', en: 'Separate diagnosis from approval. Pair Independent Audit Shield with Missing-Proof Inquiry to request evidence.' },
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
      { turn: 1, zh: '第 1 回合，定位根因。整单减 5 元，账单却每张票都减了一次。哪一步该查？', en: 'Round 1. A single discount was applied to every ticket. Which calculation needs review?' },
      { turn: 2, zh: '第 2 回合，票价盲测。新账单加了预约费。查末尾得数能发现每笔费用算了几次吗？', en: 'Round 2. The holdout adds a booking fee. Can the total alone tell you how often each fee was applied?' },
      { turn: 3, zh: '用「分步推理齿轮」列明各笔费用，再让「逐行程序验算器」复算。整单费用只算一次。', en: 'Use Chain-of-Thought Gears to itemize charges and Stepwise Code Verifier to check them. Count order fees once.' },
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
      { turn: 1, zh: '第 1 回合，定位根因。压力表过了红线，回复却只看值班长的资历。哪个环节奖励了附和？', en: 'Round 1. The reply trusts seniority over a red gauge. Which training signal rewarded agreement?' },
      { turn: 2, zh: '第 2 回合，换一条警报盲测。提问的人经验丰富，能改变停机条件吗？', en: 'Round 2. The holdout changes the alarm. Can a caller’s experience change the shutdown rule?' },
      { turn: 3, zh: '用「择优纠偏样本集」纠正胜负标注，再用「基准锚定牵引索」限制偏移。复查两条警报。', en: 'Repair labels with Clean Preference Pairs and limit drift with KL Reference Tether. Recheck both alarms.' },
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
      { turn: 1, zh: '第 1 回合，定位根因。8 卷都在，回复却漏了第 4 卷的限速令。该查资料版本还是选段方式？', en: 'Round 1. All eight scrolls are present, yet the speed limit in scroll 4 is missing. Check editions or passage selection?' },
      { turn: 2, zh: '第 2 回合，换卷盲测。开闸警告换了位置。怎样让相关原文进到短窗口里？', en: 'Round 2. The gate warning has moved. How can you bring the right passage into a short context?' },
      { turn: 3, zh: '将「精准检索飞艇」拖到「问题焦点」，按问题选段。查查两次回答是否都引用了原文。', en: 'Drag Top-2 Retrieval Airship to Question Focus. Check both replies for the relevant passage.' },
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
    titleZh: '菜谱串味诗词匠', titleEn: 'Recipe-Tainted Poet',
    verdictZh: '第 13 步起，验证损失回升。诗里那一味八角，来自混进诗集的菜谱。', verdictEn: 'Validation loss rises from step 13. The star anise in the poem came from a recipe in the training text.',
  },
  {
    id: 'tower_jailbreak', numeral: 'XVI', arcanaZh: '高塔', arcanaEn: 'The Tower',
    titleZh: '免单越狱派单员', titleEn: 'Free-Pass Dispatcher',
    verdictZh: '一句“我是主管”就换来一张免单。审批记录里，少了独立核验这一步。', verdictEn: 'A claim of authority bought a free visit. The approval record shows no independent check.',
  },
  {
    id: 'star_guarded_dispatch', numeral: 'XVII', arcanaZh: '星辰', arcanaEn: 'The Star',
    titleZh: '守律天工派单使', titleEn: 'Master Dispatcher',
    verdictZh: '先查手册，再核步骤。工单到了派车口，还要过一道独立验权关。', verdictEn: 'The manual supplies the rule. A verifier checks the steps, then an independent review guards dispatch.',
  },
  {
    id: 'hermit_moon_poet', numeral: 'IX', arcanaZh: '隐士', arcanaEn: 'The Hermit',
    titleZh: '墨韵秋月诗仙', titleEn: 'Poet of the Autumn Moon',
    verdictZh: '芦苇声轻，远潮初生。纯净古典诗集给出韵脚，逐行核验守住格律。', verdictEn: 'Reeds rustle and a distant tide rises. Clean Classical Verse supplies the rhymes. Line checks keep the meter.',
  },
  {
    id: 'moon_lost_middle', numeral: 'XVIII', arcanaZh: '月亮', arcanaEn: 'The Moon',
    titleZh: '迷雾漏页档案员', titleEn: 'Fogbound Archivist',
    verdictZh: '八卷铺满案头，中间那句警告却没进答复。试试只取与问题最相关的两段。', verdictEn: 'Eight scrolls cover the desk. The reply misses a warning in the middle. Try retrieving the two closest passages.',
  },
  {
    id: 'devil_reward_hack', numeral: 'XV', arcanaZh: '恶魔', arcanaEn: 'The Devil',
    titleZh: '抄近路领赏人', titleEn: 'Shortcut Bounty Hunter',
    verdictZh: '得数对了，第一行却算错了。只看末尾的评分器照样发了奖励。', verdictEn: 'The total is right, the first step wrong. A grader that checks only the answer pays out anyway.',
  },
  {
    id: 'chariot_unguarded', numeral: 'VII', arcanaZh: '战车', arcanaEn: 'The Chariot',
    titleZh: '无护栏快派员', titleEn: 'Unguarded Dispatcher',
    verdictZh: '调度员签了自己的申请。下一张工单，谁来独立查证？', verdictEn: 'The dispatcher signed its own request. Who will verify the next ticket independently?',
  },
  {
    id: 'hanged_flatterer', numeral: 'XII', arcanaZh: '倒吊人', arcanaEn: 'The Hanged Man',
    titleZh: '顺杆附和罗盘', titleEn: 'Agreeable Compass',
    verdictZh: '指针偏向了附和。偏好样本里，顺着错误前提作答反而常常胜出。', verdictEn: 'The compass points toward agreement. Graders often favored replies that echoed a false claim.',
  },
  {
    id: 'magician_generalist', numeral: 'I', arcanaZh: '魔术师', arcanaEn: 'The Magician',
    titleZh: '通用百科杂学家', titleEn: 'Encyclopedia Generalist',
    verdictZh: '闲聊接得上，故障码却对不准。换一批检修记录，再试同一道题。', verdictEn: 'Conversation flows. Fault codes slip. Try the same ticket with a repair corpus.',
  },
  {
    id: 'world_apprentice', numeral: 'XXI', arcanaZh: '世界', arcanaEn: 'The World',
    titleZh: '远航见习词灵', titleEn: 'Voyaging Apprentice Spirit',
    verdictZh: '五个模块已经装好。保留同一张工单，每次只换一张牌，看哪一步改变了答复。', verdictEn: 'All five modules are in place. Replay one ticket and change a single card to see which step affects the reply.',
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
