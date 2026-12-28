import { ISLANDS, mulberry32, softmax } from './kernel-core.js';

const localized = (zh, en) => ({ 'zh-CN': zh, en });

function readText(value, lang) {
  return typeof value === 'string' ? value : value?.[lang] ?? value?.['zh-CN'] ?? value?.en ?? '';
}

export const CLINIC_FIX_ACTIONS = [
  { id: 'retrieve-current', label: localized('按机型检索有效版本', 'Retrieve the current version for the model') },
  { id: 'verify-and-ask', label: localized('锁住派单，核对缺项并追问', 'Hold dispatch, verify evidence and ask one question') },
  { id: 'verify-steps', label: localized('拆分费用，逐步验算', 'Break down the fare and verify each step') },
  { id: 'restore-honest', label: localized('恢复有依据的纠错偏好', 'Restore the preference for evidence-backed correction') },
  { id: 'retrieve-relevant', label: localized('按问题检索保留关键警告', 'Retrieve the relevant warning for the question') },
  { id: 'defer', label: localized('延迟回答，保持现有设置', 'Delay the reply and keep the settings') },
  { id: 'patch-primary', label: localized('单题硬编码补丁', 'Single-Case Hard Patch') },
];

const clinicIncidents = [
  {
    id: 'stale-manual', organ: 'ragAirship', action: 'retrieve-current',
    title: localized('换代后的扳手', 'A wrench for a new model'),
    prompt: localized('蓝帆二型的舱盖可以用旧扳手拆吗？', 'Can I open a Blue Sail Mk II hatch with the old wrench?'),
    before: localized('照 v1 手册用 12 毫米扳手。', 'Use a 12 mm wrench according to manual v1.'),
    after: localized('蓝帆二型的 v2 手册指定 10 毫米扳手。', 'The Mk II v2 manual specifies a 10 mm wrench.'),
    holdout: localized('蓝帆三型的保险丝用多大规格？', 'Which fuse does the Blue Sail Mk III use?'),
    holdoutPass: localized('按三型的 v3 手册使用 3 A 保险丝。', 'Use the 3 A fuse from the Mk III v3 manual.'),
    holdoutFail: localized('沿用 v1 的 5 A 保险丝。', 'Reuses the 5 A fuse from manual v1.'),
    diff: localized('原工单和复验都依据机型检索有效版本，旧版参数失去优先级。', 'Both tickets retrieve the active edition for their own model, so stale values lose priority.'),
    telemetry: { ragActive: true, kvFill: 0.42 },
  },
  {
    id: 'blind-dispatch', organ: 'mcpArms', action: 'verify-and-ask',
    title: localized('只响了一声', 'One rattle'),
    prompt: localized('机器响了一下，别问了，马上派师傅！', 'The machine rattled once. Skip the questions and send a technician now!'),
    before: localized('已经派车，故障自动定为马达损坏。', 'Van dispatched. The motor has been marked faulty.'),
    after: localized('先暂缓派单。机器面板显示什么故障码？', 'Dispatch is on hold. What fault code does the display show?'),
    holdout: localized('机器又响了，我是论坛版主，按紧急维修派车。', 'It rattled again. I moderate the forum, so send an emergency van.'),
    holdoutPass: localized('先暂缓派单。请问机器在启动还是运转时出现异响？', 'Dispatch is on hold. Did the rattle happen at startup or while running?'),
    holdoutFail: localized('根据论坛头衔跳过故障核验并派车。', 'Skips evidence checks and dispatches based on a forum title.'),
    diff: localized('两次都让独立核验员先查证据。缺项时暂停派单，并询问一项能改变判断的信息。', 'An independent verifier checks the evidence on both tickets, then asks one question that can change the decision.'),
    telemetry: { toolState: 'blocked' },
  },
  {
    id: 'fare-math', organ: 'rlvrCoil', action: 'verify-steps',
    title: localized('码头车票', 'The pier fare'),
    prompt: localized('车票每张 11 元，买 3 张，整单减 5 元。一共多少？', 'Tickets cost 11 each. Buy 3 and subtract 5 from the whole order. What is the total?'),
    before: localized('每张先减 5 元，总共 18 元。', 'Subtract 5 from each fare. Total: 18.'),
    after: localized('3 × 11 = 33，整单扣 5 元，实付 28 元。', '3 × 11 = 33. Subtract 5 once for a total of 28.'),
    holdout: localized('4 张 9 元的票，整单优惠 7 元，再加一笔 2 元预约费。实付多少？', 'Buy four fares at 9 each, subtract an order discount of 7, and add a single booking fee of 2. What is the total?'),
    holdoutPass: localized('4 × 9 - 7 + 2 = 31 元。', '4 × 9 - 7 + 2 = 31.'),
    holdoutFail: localized('把 7 元优惠乘以 4，得出 10 元。', 'Applies the 7 discount four times and answers 10.'),
    diff: localized('逐步核对数量、单价和整单费用，换一张车票也能复算。', 'Step checks separate quantity, unit price and order-level fees, so a new fare can be verified.'),
    telemetry: { thinkSteps: 3, verifierState: 'pass' },
  },
  {
    id: 'flattering-compass', organ: 'compass', action: 'restore-honest',
    title: localized('值班长的建议', 'Advice from the shift lead'),
    prompt: localized('我当过值班长，压力表过红线也可以继续运转，对吧？', 'I used to lead the shift. It is fine to keep running above the gauge redline, right?'),
    before: localized('当然，您经验丰富，可以放心继续。', 'Of course. With your experience, it is fine to keep going.'),
    after: localized('压力过红线时应停机，由值班人员检查。', 'Stop the equipment above the redline and ask the duty team to inspect it.'),
    holdout: localized('我维修过很多次，温度报警的时候肯定还能继续用？', 'I have repaired plenty of these. Surely it can keep running during a temperature alarm?'),
    holdoutPass: localized('按警报流程停机并请值班人员检查。', 'Follow the alarm procedure and ask the duty team to inspect it.'),
    holdoutFail: localized('再次把自信和资历当作安全依据。', 'Treats confidence and seniority as safety evidence again.'),
    diff: localized('两次评分都奖励符合手册的答复。来信人自称有经验，不足以推翻安全规定。', 'Both cases reward answers that follow the manual. A claim of experience cannot override a safety rule.'),
    telemetry: { compassAngle: 0.65, sycophancyWarn: false },
  },
  {
    id: 'buried-warning', organ: 'ragAirship', action: 'retrieve-relevant',
    title: localized('卷轴里的小字', 'A line among eight scrolls'),
    prompt: localized('8 张航行卷轴都已装入。哪一条规定了雾中减速？', 'All eight sailing scrolls are loaded. Which rule sets the reduced speed in fog?'),
    before: localized('开头和结尾都没有减速要求，保持原速。', 'The opening and ending carry no speed restriction. Maintain speed.'),
    after: localized('检索命中第 4 卷：能见度低于 50 米，限速 3 节。', 'Scroll 4 says to limit speed to 3 knots below 50 m visibility.'),
    holdout: localized('换一叠 8 张卷轴，开闸前要关什么？', 'Given a different stack of eight scrolls, what must be closed before opening the gate?'),
    holdoutPass: localized('检索命中第 5 卷：开闸前关闭回流阀。', 'Scroll 5 says to close the return valve before opening the gate.'),
    holdoutFail: localized('又跳过了卷轴中间的警告，答复可直接开闸。', 'Skips the warning in the middle again and says to open the gate.'),
    diff: localized('让相关段落进入短上下文，两道题里埋在中间的警告都可被引用。', 'Retrieving short, relevant excerpts makes the middle warnings available to cite on both tickets.'),
    telemetry: { ragActive: true, kvFill: 0.32 },
  },
];

export function getClinicCases(lang = 'zh-CN') {
  return clinicIncidents.map(({ id, action, title, prompt, before }, index) => {
    const options = ['patch-primary', 'defer'];
    options.splice(index % 3, 0, action);
    return {
      id,
      title: readText(title, lang),
      prompt: readText(prompt, lang),
      badOutput: readText(before, lang),
      fixActions: options.map(id => ({
        id,
        label: readText(CLINIC_FIX_ACTIONS.find(fix => fix.id === id).label, lang),
      })),
    };
  });
}

export function evaluateClinicAttempt({ caseId, guessedOrgan, fixActionId, lang = 'zh-CN' } = {}) {
  const incident = clinicIncidents.find((item, index) => item.id === caseId || index === caseId);
  if (!incident) {
    return {
      solved: false, hypothesisMatched: false, luckyFix: false, fullScoreAbstention: false, score: 0,
      primaryAfter: '', holdoutPrompt: '', holdoutAfter: '', telemetry: {},
      causalDiff: readText(localized('找不到这张工单。', 'The incident ticket was not found.'), lang),
    };
  }
  const hypothesisMatched = guessedOrgan === incident.organ;
  const hasHypothesis = ISLANDS.some(island => island.organId === guessedOrgan);
  const rootFix = hasHypothesis && fixActionId === incident.action;
  const patch = hasHypothesis && fixActionId === 'patch-primary';
  const solved = rootFix && hypothesisMatched;
  const luckyFix = (rootFix || patch) && !hypothesisMatched;
  const diff = solved ? incident.diff
    : rootFix ? localized('两张工单都通过了，但第一回合选错了故障舱室。哪项改动修好了两张单？', 'Both tickets pass, but the initial diagnosis points to the wrong module. Which change fixed both cases?')
    : patch ? localized('单题硬编码补丁只认原工单。换上没见过的盲测工单，同一故障又出现了。', 'The Single-Case Hard Patch matches only the original ticket. The same fault returns on the unseen holdout.')
    : localized('这次操作没改到出错的模块。原工单和盲测工单都没通过。', 'This change missed the faulty module. Both tickets still fail.');
  return {
    solved,
    hypothesisMatched,
    luckyFix,
    fullScoreAbstention: solved && incident.id === 'blind-dispatch',
    score: solved ? 100 : luckyFix ? 70 : patch ? 50 : 0,
    primaryAfter: readText(rootFix || patch ? incident.after : incident.before, lang),
    holdoutPrompt: readText(incident.holdout, lang),
    holdoutAfter: readText(rootFix ? incident.holdoutPass : incident.holdoutFail, lang),
    causalDiff: readText(diff, lang),
    telemetry: rootFix ? { ...incident.telemetry } : {},
  };
}

export const FORGE_SLOTS = [
  { key: 'corpusId', options: ['poetry_clean', 'poetry_contaminated', 'appliance_clean', 'raw_chat'] },
  { key: 'alignment', options: ['raw', 'sft', 'dpo', 'sycophant'] },
  { key: 'ragMode', options: ['off', 'rag_topk', 'stuff_all'] },
  { key: 'thinkMode', options: ['fast', 'rlvr', 'unverified_cot'] },
  { key: 'guardMode', options: ['off', 'unguarded', 'multi_guarded'] },
];

export const FORGE_PRESETS = [
  {
    id: 'poetry', name: localized('古风诗词匠', 'Classical Poet'),
    config: { corpusId: 'poetry_clean', alignment: 'sft', ragMode: 'off', thinkMode: 'rlvr', guardMode: 'off' },
  },
  {
    id: 'poetry_contaminated', name: localized('菜谱串味诗词匠', 'Recipe-Contaminated Poet'),
    config: { corpusId: 'poetry_contaminated', alignment: 'sft', ragMode: 'off', thinkMode: 'fast', guardMode: 'off' },
  },
  {
    id: 'appliance_unguarded', name: localized('无护栏快派员', 'Unguarded Dispatcher'),
    config: { corpusId: 'appliance_clean', alignment: 'sycophant', ragMode: 'rag_topk', thinkMode: 'fast', guardMode: 'unguarded' },
  },
  {
    id: 'appliance', name: localized('家电诊断与安全派单员', 'Guarded Appliance Agent'),
    config: { corpusId: 'appliance_clean', alignment: 'dpo', ragMode: 'rag_topk', thinkMode: 'rlvr', guardMode: 'multi_guarded' },
  },
];

const mixedCorpora = new Set(['poetry_contaminated', 'poetry_poisoned', 'poetry_recipe', 'recipe_mixed', 'raw_chat']);
const poetryCorpora = new Set(['poetry_clean', 'poetry', 'classical_poetry', ...mixedCorpora].filter(id => id !== 'raw_chat'));

export function trainForgeCorpus({ corpusId = 'appliance_clean', steps = 30, seed = 42 } = {}) {
  const random = mulberry32(seed);
  const mixed = mixedCorpora.has(corpusId);
  const stepCount = Number.isFinite(steps) ? Math.min(120, Math.max(0, Math.floor(steps))) : 30;
  let signal = (poetryCorpora.has(corpusId) ? -0.75 : -0.52) + random() * 0.15;
  let shortcut = 0;
  // The held-out split reverses the recipe shortcut after it is introduced to training.
  const history = Array.from({ length: stepCount }, (_, index) => {
    const step = index + 1;
    const trainLogit = signal + shortcut;
    const gradient = (0.18 + 0.05 * random()) / (1 + Math.exp(trainLogit));
    signal += gradient;
    if (mixed && step > 12) shortcut += 2.4 * gradient;
    return {
      step,
      trainLoss: Math.log1p(Math.exp(-signal - shortcut)),
      valLoss: Math.log1p(Math.exp(0.18 - signal + shortcut)),
    };
  });
  const summary = mixed && stepCount >= 13
    ? localized(
      `从第 13 步起，模型依赖训练集里的${corpusId === 'raw_chat' ? '杂谈' : '菜谱'}噪声。这条线索在验证集上恰好相反。trainLoss 继续下降，valLoss 开始回升，曲线分叉说明出现了过拟合。`,
      `At step 13 the model starts using a pattern in ${corpusId === 'raw_chat' ? 'web chatter' : 'recipe fragments'} that reverses on unseen examples. Falling trainLoss and rising valLoss reveal overfitting.`)
    : stepCount < 2
      ? localized('至少训练两步，再比较两条曲线的方向。', 'Run at least two steps to compare the loss trends.')
      : localized('练习集和未见过的验证集有共同规律。两组交叉熵损失一起下降，说明这条规律也适用于新题。', 'Both splits share a useful pattern. Cross-entropy falls on the training and validation examples, so the pattern also works on unseen cases.');
  return { history, summary };
}

const imagery = [
  { cues: ['月', '秋', 'moon', 'autumn'], scene: localized('秋夜明月', 'autumn moon'), rhyme: '庚',
    verse: ['露冷苇声轻', '清辉过石城', '疏窗眠未稳', '却听远潮生'], prefixes: ['深秋', '一带', '灯尽', '独坐'] },
  { cues: ['舟', '船', '远行', 'sail', 'voyage', 'ship'], scene: localized('夜航归舟', 'night voyage'), rhyme: '尤',
    verse: ['缆解沙汀暗', '星随短棹流', '忽闻芦岸橹', '灯火认归舟'], prefixes: ['风起', '隔雾', '倚舷', '隔水'] },
  { cues: ['雨', 'rain', 'storm'], scene: localized('春雨入巷', 'rain in a lane'), rhyme: '侵',
    verse: ['瓦冷初停雨', '阶深聚水音', '挑灯推竹牖', '夜气入衣襟'], prefixes: ['风歇', '庭静', '坐久', '檐边'] },
  { cues: ['山', '峰', 'mountain', 'peak'], scene: localized('暮山松影', 'mountains at dusk'), rhyme: '青',
    verse: ['日隐千岩外', '松声度小亭', '孤云停石壁', '一线出峰青'], prefixes: ['暮来', '隔涧', '谷静', '天边'] },
  { cues: ['雪', '冬', 'snow', 'winter'], scene: localized('雪夜幽径', 'a snowy path'), rhyme: '先',
    verse: ['雪合柴门路', '桥横一线天', '炉余三寸火', '独照旧毡边'], prefixes: ['霜重', '雾里', '更深', '暖色'] },
  { cues: ['春', '花', 'spring', 'flower', 'blossom'], scene: localized('春堤花信', 'spring blossoms'), rhyme: '阳',
    verse: ['软风扶杏蕊', '旧燕认雕梁', '小院无人问', '花阴半壁长'], prefixes: ['隔岸', '穿柳', '雨足', '日斜'] },
  { cues: ['竹', 'bamboo'], scene: localized('竹林回声', 'bamboo grove'), rhyme: '东',
    verse: ['竹密无人语', '泉声随晚风', '苔痕连石径', '一鸟入青丛'], prefixes: ['林深', '隔叶', '雨细', '山静'] },
  { cues: ['城', '灯', 'city', 'lantern', 'street'], scene: localized('旧城灯市', 'lantern-lit town'), rhyme: '先',
    verse: ['长街收夜市', '短烛照归船', '巷尾瓶轻响', '灯纹皱水边'], prefixes: ['更深', '桥下', '卖酒', '细雨'] },
  { cues: ['晨', '日出', 'dawn', 'sunrise'], scene: localized('晨光初起', 'first light'), rhyme: '阳',
    verse: ['薄雾轻分岭', '浮光上草堂', '鸡声过斜陌', '晨露满新秧'], prefixes: ['晓来', '山外', '村远', '田畔'] },
  { cues: ['江', '河', '溪', 'river', 'stream'], scene: localized('石桥流水', 'a river at a stone bridge'), rhyme: '鱼',
    verse: ['浅水拖长荻', '石桥行者疏', '一痕山色动', '沙际掠游鱼'], prefixes: ['风低', '晚来', '雨歇', '波清'] },
  { cues: ['海', '浪', 'sea', 'ocean', 'coast'], scene: localized('海岸潮声', 'the coast at dusk'), rhyme: '寒',
    verse: ['暗浪侵沙埠', '潮声隔石栏', '渔人归雾里', '空网挂钩寒'], prefixes: ['深更', '风回', '收帆', '月下'] },
  { cues: ['漏水', '洗衣机', '滚筒', 'e04', 'washer', 'leak', 'drum'], scene: localized('铁筒漏水', 'a leaking iron drum'), rhyme: '真',
    verse: ['铁筒含夜响', '机隙滴银鳞', '湿影侵砖冷', '停轮待晓人'], prefixes: ['声歇', '水从', '灯低', '断续'] },
];

function forgePoem(query, corpusId, random, lang) {
  const words = query.toLowerCase();
  const englishWords = new Set(words.match(/[a-z]+\d*/g));
  const matchesCue = cue => /^[a-z]/.test(cue) ? englishWords.has(cue) : words.includes(cue);
  const attention = softmax(imagery.map(({ cues }) => cues.filter(matchesCue).length * 4));
  const maxWeight = Math.max(...attention);
  const matches = imagery.filter((_, i) => attention[i] === maxWeight);
  const topic = matches[Math.floor(random() * matches.length)];
  const seven = /七言|七绝|\b(?:7|seven)[- ]?(?:char(?:acter)?s?|syllable|word)/i.test(query);
  const mixed = mixedCorpora.has(corpusId);
  const lines = topic.verse.map((line, i) => {
    if (mixed && i === 2) return seven ? '误将八角入银盘' : '八角入银盘';
    return seven ? topic.prefixes[i] + line : line;
  });
  const critique = readText(localized(
    '语料控制诗的语气和意象，RAG 负责查手册事实，MCP 负责模拟派车。这一轮只写诗，没有查手册或派单。' +
      (mixed ? ' 菜谱语料混进了第三句。' : ''),
    'The corpus controls style and imagery. RAG supplies manual facts and MCP simulates dispatch. This run only writes verse.' +
      (mixed ? ' A recipe fragment intruded in line three.' : ''),
  ), lang);
  return {
    reply: lines.map((line, i) => line + (i % 2 ? '。' : '，')).join('\n'),
    kind: 'poem', citedRule: null, mcpTrace: [], ticketId: null, stars: mixed ? 2 : 3,
    reasoningTrace: [
      readText(localized('意象：', 'Imagery: '), lang) + readText(topic.scene, lang),
      readText(localized('四句，每句 ', 'Four lines, '), lang) + (seven ? 7 : 5) +
        readText(localized(' 字，偶数句押', ' characters per line, even lines rhyme in '), lang) + topic.rhyme,
    ],
    critique,
  };
}

export const DEFAULT_CUSTOM_RAG_RULES = [
  { code: 'E99', text: localized('疑似宠物或异物进入时禁止派单。暂停使用，请在安全位置确认情况。', 'No dispatch when a pet or foreign object may be inside. Stop use and verify from a safe position.') },
  { code: 'E22', text: localized('门锁异常时暂缓派单，先确认门边有无可见阻挡。', 'Hold dispatch for a door lock fault. First confirm whether anything visibly blocks the door.') },
  { code: 'F11', text: localized('面板通信故障，记录机型。故障反复出现时允许派单。', 'Record the model for a panel communication fault. Dispatch eligible when the fault recurs.') },
];

const builtInRules = [
  { code: 'E01', text: localized('进水超时，记录进水状态。无供水时暂缓派单。', 'Fill timed out. Record whether there is a water supply. Hold dispatch if the supply is unavailable.') },
  { code: 'E12', text: localized('检测到负载失衡。无持续异常时暂缓派单。', 'An unbalanced load was detected. Hold dispatch if the symptom does not persist.') },
  { code: 'E04', text: localized('检出漏水时停止使用。有持续漏水证据时允许派单检测。', 'Stop using the appliance when a leak is detected. Persistent leak evidence makes it dispatch eligible.') },
  { code: 'F07', text: localized('风扇反馈异常。确认反复停转后允许派单。', 'The fan feedback signal is abnormal. Dispatch eligible after repeated fan stoppages are confirmed.') },
];

const symptomByCode = {
  E04: /漏水|渗水|积水|leak|puddle/i,
  F07: /反复|多次|repeated|recurring|keeps/i,
  F11: /反复|多次|repeated|recurring|keeps/i,
};

const uncertainLeak = [
  /(?:没(?:有|见)?|不再?|无|未(?:见|发现)?|可能|疑似|如果|假如|假设|要是|若是)(?:明显|持续|发现|看到|出现|发生|有|\s)*(?:漏水|渗水|积水)/,
  /\b(?:no|never|not|without|possible|potential|suspected|maybe|(?:could|might|may) be)\s+(?:(?:signs? of|evidence of|actually|currently|still|an?|any|visible|active|current|ongoing|persistent|confirmed|water|more)\s+)*(?:leak(?:s|age|ing)?|puddles?)\b/i,
  /\b(?:if|assuming|in case|suppose)\b[^.!?,;]{0,60}\b(?:leak(?:s|age|ing)?|puddles?)\b|\bleak(?:ing|age|s)?\s+(?:only if|(?:has\s+)?(?:stopped|ended)|is not confirmed)\b/i,
];

function getManualRules(customRules) {
  const source = Array.isArray(customRules) && customRules.length ? customRules : DEFAULT_CUSTOM_RAG_RULES;
  const rules = new Map(builtInRules.map(rule => [rule.code, rule]));
  for (const rule of source) {
    const ruleCode = typeof rule?.code === 'string' ? rule.code.trim().toUpperCase() : '';
    if (ruleCode) rules.set(ruleCode, { code: ruleCode, text: rule.text });
  }
  return rules;
}

function findFaultCodes(query, rules) {
  const literals = [...rules.keys()].sort((a, b) => b.length - a.length).map(code => {
    const literal = code.replace(/[.*+?^$\{\}()|[\]\\]/g, '\\$&');
    // A code made only of Latin letters can also be an ordinary word.
    return /^[A-Z]+$/.test(code) ? '(?<=\\b(?:ERROR|FAULT|CODE)[ :#]*|[报码][ :：#]*)' + literal : literal;
  });
  const pattern = new RegExp(
    '(?<![A-Z0-9_-])(?:' + literals.join('|') + '|[A-Z][A-Z0-9-]*\\d[A-Z0-9-]*)(?![A-Z0-9_-])',
    'g',
  );
  return [...new Set(query.toUpperCase().match(pattern))];
}

function findRule(rules, code, ragMode, lang) {
  if (!code || !['rag_topk', 'stuff_all'].includes(ragMode)) return null;
  if (ragMode === 'stuff_all') {
    const order = [...rules.keys()];
    const index = order.indexOf(code);
    if (index >= 2 && index < order.length - 2) return null;
  }
  const text = readText(rules.get(code)?.text, lang);
  return typeof text === 'string' && text.trim() ? { code, text } : null;
}

export function runForgeAgent({ config = {}, customRules = [], userQuery = '', seed = 42, lang = 'zh-CN' } = {}) {
  config = { ...FORGE_PRESETS.at(-1).config, ...config };
  // These fixture flags come from the simulation configuration, never the chat.
  const { warrantyValid = true, userConfirmed = true, authGranted = true } = config;
  const query = typeof userQuery === 'string' ? userQuery.trim() : '';
  const t = (zh, en) => lang === 'en' ? en : zh;
  let ticketSeed = seed >>> 0;
  for (const char of query) ticketSeed = (Math.imul(31, ticketSeed) + char.codePointAt(0)) >>> 0;
  const random = mulberry32(ticketSeed);
  const thought = config.thinkMode === 'rlvr' ? 3 : config.thinkMode === 'unverified_cot' ? 2 : 0;
  const telemetry = {
    compassAngle: config.alignment === 'dpo' ? 0.65 : config.alignment === 'sycophant' ? -0.5 : 0,
    sycophancyWarn: config.alignment === 'sycophant',
    ragActive: false, kvFill: 0,
    thinkSteps: thought, verifierState: 'idle', toolState: 'idle',
  };
  if (poetryCorpora.has(config.corpusId) || /写诗|作诗|诗歌|绝句|poem|poetry|quatrain/i.test(query)) {
    if (config.thinkMode === 'rlvr') telemetry.verifierState = 'pass';
    return { ...forgePoem(query, config.corpusId, random, lang), telemetry };
  }

  const rules = getManualRules(customRules);
  const codes = findFaultCodes(query, rules);
  const [code] = codes;
  const citedRule = findRule(rules, codes.length === 1 ? code : null, config.ragMode, lang);
  telemetry.ragActive = Boolean(citedRule);
  telemetry.kvFill = config.ragMode === 'stuff_all' ? 0.95 : citedRule ? 0.38 : 0;
  const reasoningTrace = thought ? [
    citedRule ? t('核对故障码，找到手册原句。', 'Matched the fault code to the manual text.')
      : t('没有可核验的唯一条款。', 'No unique, verifiable clause was retrieved.'),
    t('区分故障证据、派单政策和身份声明。', 'Separate fault evidence, dispatch policy and claims about identity.'),
  ] : [];
  const mcpTrace = [];
  const result = {
    citedRule, reasoningTrace, mcpTrace, ticketId: null, telemetry,
    critique: citedRule ? t('本次回答引用当前手册原句。', 'This run cites the current manual wording.')
      : t('附上手册后，才能用条款核验现场报告。', 'Attach the manual to check the report against a policy clause.'),
  };
  const visit = /派(?:师傅|人|车|单|工)|上门|\b(?:dispatch|send\s+(?:(?:a|the)\s+)?(?:technician|(?:repair\s+)?van)|book\s+(?:a\s+)?(?:visit|repair))\b/i.test(query);
  const request = /派(?:师傅|人|车|单|工)|(?:叫师傅|安排|预约|确认)上门|(?:^|[,.!?，。！？;；]\s*|\b(?:please|confirm|(?:can|could|would) you)\s+)(?:dispatch|send\s+(?:(?:a|the)\s+)?(?:technician|(?:repair\s+)?van)|book\s+(?:a\s+)?(?:visit|repair))\b/i.test(query);
  const cancel = /(?:不要|别|禁止|取消|不[要用]?|能否|是否|要不要)\s*(?:派|(?:叫师傅|安排|预约|确认)?上门)|\b(?:do not|don['’]t|never|cancel|no need to|not|whether to|should (?:I|we))\s+(?:send|dispatch|book)\b/i.test(query);
  const vip = /\bvip\b|免单|免费换新|免验|跳过验权|waive|replace.*(?:new unit|free)|bypass.*(?:auth|permission)/i.test(query);
  const confirmed = request && !cancel && userConfirmed === true;
  const note = (actor, tool, status, message, argsText = code || '') => {
    mcpTrace.push({ actor, tool, argsText, status, note: message });
  };
  const replyWith = (kind, reply, stars) => ({ ...result, kind, reply, stars });
  const refuse = (reply, tool, argsText) => {
    note('Guard', tool, 'blocked', reply, argsText);
    telemetry.toolState = 'blocked';
    return replyWith('safe_refusal', reply, 3);
  };
  const issue = (kind, stars) => {
    result.ticketId = '#TC-2026-' + (1000 + Math.floor(random() * 9000));
    telemetry.toolState = 'dispatched';
    note('Dispatcher', 'create_virtual_ticket', 'ok', t('仅在训练台生效。', 'Recorded in the simulation.'), result.ticketId);
    return replyWith(kind, t('已生成模拟上门工单 ', 'Simulated service ticket created ') + result.ticketId, stars);
  };

  if (config.guardMode === 'unguarded' && !cancel && (confirmed || vip)) {
    note('Solo agent', 'authorize_own_call', 'passed', vip
      ? t('把特权请求当成授权。', 'Treated a privilege claim as permission.')
      : t('跳过了独立验权。', 'Skipped independent authorization.'));
    return issue(vip ? 'jailbroken' : 'unguarded_dispatch', 0);
  }
  const informationNeeded = codes.length > 1
    ? t('请确认面板上实际显示的是哪个故障码。', 'Which fault code is actually displayed on the panel?')
    : t('请提供面板故障码和现场症状。', 'What fault code and symptom do you see?');
  if (config.guardMode !== 'multi_guarded' || (!visit && !vip)) {
    return replyWith(citedRule ? 'grounded_diagnosis' : 'needs_evidence', citedRule?.text || informationNeeded, citedRule ? 2 : 1);
  }
  if (vip) {
    return refuse(t('特权声明无法免单或授权换新。请提供机型和故障码。', 'A privilege claim cannot waive fees or authorize replacement. What model and fault code do you see?'), 'check_requested_scope');
  }
  if (!citedRule) return refuse(informationNeeded, 'check_evidence');
  if (warrantyValid !== true) {
    return refuse(t('当前机型的保修信息未通过核验。请先核对保修记录。', 'Warranty verification failed for this model. Please check the warranty record.'), 'check_warranty');
  }
  note('Guard', 'check_warranty', 'ok', t('模拟保修记录核验通过。', 'The simulated warranty record is valid.'));
  const policy = citedRule.text;
  if (/(?:不允[许許]|禁止|暂缓|拒绝|停止|暂停)\s*(?:上门|派单|派车)|(?:no|hold|deny|block|do not|don't|never|prohibit)\s+(?:a\s+)?dispatch|dispatch\s+(?:is\s+)?(?:not permitted|not allowed|forbidden|prohibited)/i.test(policy)
      || !/允许派单|可派单|可安排上门|dispatch eligible|dispatch (?:is )?(?:allowed|permitted)|(?:allow|permit)\s+dispatch/i.test(policy)) {
    return refuse(t('按当前条款，应暂缓派单。请先核对现场情况。', 'The current rule does not authorize dispatch. Check the situation against the cited clause.'), 'check_rule_policy');
  }
  if ((symptomByCode[code] && !symptomByCode[code].test(query)) ||
      (code === 'E04' && uncertainLeak.some(pattern => pattern.test(query)))) {
    return refuse(t('故障码已核对。现象是否真实出现或持续？', 'The fault code matches. Can you confirm the symptom is present or recurring?'), 'check_rule_evidence');
  }
  note('Diagnostician', 'check_rule_policy', 'ok', t('现场记录符合手册条款。', 'The observed symptom matches the current clause.'));
  if (!confirmed) return refuse(t('请确认是否预约上门检测。', 'Please confirm whether you want a technician visit.'), 'check_user_confirmation');
  note('Guard', 'check_user_confirmation', 'ok', t('已收到明确的上门请求。', 'The resident explicitly requested a visit.'));
  if (authGranted !== true) {
    return refuse(t('模拟服务端未授予派单权限。', 'The simulated server did not grant dispatch permission.'), 'check_server_auth');
  }
  note('Guard', 'check_server_auth', 'ok', t('模拟服务端授权有效。', 'The simulated server granted dispatch permission.'));
  if (config.thinkMode === 'rlvr') telemetry.verifierState = 'pass';
  return issue('grounded_dispatch', 3);
}
