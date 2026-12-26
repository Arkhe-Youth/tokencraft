// 双语字典与本地化工具（zh-CN / en）
// 规范：零第三方影视 IP、零长破折号（U+2014）、零原生 Unicode Emoji，支持 3 幕切换与进阶术语模式

import { CHAPTERS, getChapter, softmaxProbs, softmaxPercents } from './data.js';

export const SUPPORTED_LANGS = ['zh-CN', 'en'];

export function detectInitialLang() {
  try {
    const sp = new URLSearchParams(window.location.search);
    const q = (sp.get('lang') || '').trim().toLowerCase();
    if (q === 'en' || q.startsWith('en-')) return 'en';
    if (q === 'zh' || q === 'zh-cn' || q.startsWith('zh')) return 'zh-CN';
  } catch (_) {}
  return 'zh-CN';
}

export const I18N = {
  'zh-CN': {
    htmlLang: 'zh-CN',
    docTitle: '星火字堡：移动炉心城堡',
    stageAria: '3D 游戏画面',
    wishAria: '当前楼层心愿牌',
    finaleAria: '极光终章',
    touchFlightAria: '飞行触控方向键',
    tempPanelAria: '云海炉温旋钮',
    tokenizeAria: '切词准备卡片',
    codexAria: '8 站交互原理图鉴',
    touchTurnLeft: '左转',
    touchTurnRight: '右转',
    touchClimb: '拉升',
    touchDive: '下降',
    comma: '，',
    period: '。',
    qMark: '？',
    starToken: '星火',
    boiler: {
      title: '锅炉房',
      subtitle: '各煮各的 · FFN',
      proSubtitle: 'FFN · W2·GELU(W1·x)',
    },
    chapters: [
      {
        id: 'ch1',
        badge: '第1幕/3',
        pickerNum: '第 1 幕',
        shortTitle: '饥饿的城堡',
        title: '饥饿的城堡',
        subtitle: '切词 · 自注意力 · FFN · 残差',
        rawSentence: '城堡饿了，它想吃',
        sentenceAria: '句子：城堡 饿 了 ， 它 想 吃 ？',
        starToken: '星火',
        causalMaskLabel: '未来迷雾墙 · 因果遮罩',
        tokens: {
          castle: { char: '城堡', sign: '我又大又饿' },
          e:      { char: '饿',   sign: '我肚子咕咕叫' },
          le:     { char: '了',   sign: '我是跟班语气词' },
          ta:     { char: '它',   sign: '我说的是城堡' },
          xiang:  { char: '想',   sign: '我在打「想吃」的主意' },
          chi:    { char: '吃',   sign: '我是今天的客人' },
        },
        rings: {
          gear:  { char: '齿轮' },
          mud:   { char: '泥巴' },
          spark: { char: '星火' },
        },
        layers: [
          {
            name: '指代头',
            proName: 'Head 1 · 指代头 (α_ij)',
            short: '指',
            question: '『它』说的是谁？',
            hint: '闻闻香味：吃 3 缕香气的字堡',
            boilLine: '锅炉咕嘟咕嘟响，每个字单独胀大、收汁，不串门（这就是 FFN）！',
          },
          {
            name: '动作头',
            proName: 'Head 2 · 动作头 (Q·K^T)',
            short: '动',
            question: '谁在吃？',
            hint: '两个对味字堡：3 缕 + 2 缕，都要吃',
            boilLine: '锅炉咕嘟咕嘟响，每个字单独胀大、收汁，不串门（这就是 FFN）！',
          },
          {
            name: '心思头',
            proName: 'Head 3 · 心思头 (Softmax·V)',
            short: '心',
            question: '为什么想吃？',
            hint: '两个对味字堡：3 缕 + 2 缕，都要吃',
            boilLine: '锅炉咕嘟咕嘟响，每个字单独胀大、收汁，不串门（这就是 FFN）！',
          },
        ],
        finaleSentenceHtml: '城堡 饿 了 ， 它 想 吃 <em>星火</em> 。',
        finaleLeadHtml: '你替城堡盖了 3 层楼、点亮 4 扇窗，还在云海里猜中了下一个字。<br>回头看看，这一路就是 Transformer 的前向推理骨架：',
        relayPrefix: ['城堡', '饿', '了', '，', '它', '想', '吃'],
        relayWinner: '星火',
        relayNext: ['于是', '炉火', '更旺'],
        startCoach: '走到香味飘着 3 簇火苗的『城堡』字堡旁，按空格吃进来！',
      },
      {
        id: 'ch2',
        badge: '第2幕/3',
        pickerNum: '第 2 幕',
        shortTitle: '真假苹果大迷案',
        title: '真假苹果大迷案',
        subtitle: '一词多义 · 位置编码 · 因果遮罩',
        rawSentence: '咬一口红苹果很甜，再打开苹果去拍照',
        sentenceAria: '句子：咬一口 红苹果 很甜 ， 再打开 苹果 去拍照 ？',
        starToken: '手机',
        causalMaskLabel: '未来迷雾墙 · 因果遮罩',
        tokens: {
          castle: { char: '咬一口', sign: '这是吃水果的动作' },
          e:      { char: '红苹果', sign: '我是香甜红果子' },
          le:     { char: '很甜',   sign: '我在夸水果好吃' },
          ta:     { char: '再打开', sign: '我在启动一台设备' },
          xiang:  { char: '苹果',   sign: '我是水果还是电子牌子？' },
          chi:    { char: '去拍照', sign: '镜头对准要咔嚓啦' },
        },
        rings: {
          gear:  { char: '果核' },
          mud:   { char: '果汁' },
          spark: { char: '手机' },
        },
        layers: [
          {
            name: '词义头',
            proName: 'Head 1 · 词义头 (Polysemy)',
            short: '义',
            question: '第 2 个『苹果』是水果还是设备？',
            hint: '盯紧 3 缕 + 2 缕香气字堡，别被前面水果带偏',
            boilLine: '锅炉把词义特征各自提纯：水果义退场，电子设备义清晰浮出（FFN）！',
          },
          {
            name: '线索头',
            proName: 'Head 2 · 线索头 (Context Clue)',
            short: '线',
            question: '打开这个苹果想干嘛？',
            hint: '两个对味字堡：3 缕 + 2 缕，都要吃齐',
            boilLine: '每个词元在锅炉里单独加工，『再打开』和『去拍照』的线索被浓缩！',
          },
          {
            name: '消歧头',
            proName: 'Head 3 · 消歧头 (Disambiguate)',
            short: '消',
            question: '锁定设备动作，别被前面水果带偏！',
            hint: '吃下 3 缕 + 2 缕香气的设备线索字堡',
            boilLine: '三层盖成！同一个词『苹果』靠上下文彻底分清了真假身份！',
          },
        ],
        finaleSentenceHtml: '咬一口 红苹果 很甜 ， 再打开 苹果 去拍照 <em>手机</em> 。',
        finaleLeadHtml: '同样叫『苹果』，你在上下文里靠自注意力避开水果陷阱，成功锁定『手机』。<br>还能在心愿牌里随时拆掉门牌号，感受位置编码为什么不可或缺：',
        relayPrefix: ['咬一口', '红苹果', '很甜', '，', '再打开', '苹果', '去拍照'],
        relayWinner: '手机',
        relayNext: ['咔嚓', '拍下', '晚霞'],
        startCoach: '看清第 2 个『苹果』旁边的线索！去找冒着香气的『再打开』和『苹果』字堡。',
      },
      {
        id: 'ch3',
        badge: '第3幕/3',
        pickerNum: '第 3 幕',
        shortTitle: '失控的炉温',
        title: '失控的炉温与接力长句',
        subtitle: '温度旋钮 · 幻觉排险 · 自回归接力',
        rawSentence: '宇航员登上月球，抬头看见闪亮',
        sentenceAria: '句子：宇航员 登上 月球 ， 抬头 看见 闪亮 ？',
        starToken: '地球',
        causalMaskLabel: '未来迷雾墙 · 因果遮罩',
        tokens: {
          castle: { char: '宇航员', sign: '穿着宇航服的主角' },
          e:      { char: '登上',   sign: '刚刚迈出第一步' },
          le:     { char: '月球',   sign: '我现在站在这颗卫星上' },
          ta:     { char: '抬头',   sign: '视线转向漆黑太空' },
          xiang:  { char: '看见',   sign: '眼前出现清晰画面' },
          chi:    { char: '闪亮',   sign: '漆黑夜空里的蓝白光芒' },
        },
        rings: {
          gear:  { char: '披萨' },
          mud:   { char: '鲸鱼' },
          spark: { char: '地球' },
        },
        layers: [
          {
            name: '地点头',
            proName: 'Head 1 · 地点头 (Spatial)',
            short: '地',
            question: '现在站在哪颗星球上？',
            hint: '吃下 3 缕 + 2 缕香气字堡，锁定月球视角',
            boilLine: '锅炉把空间坐标压实，视角已牢牢锚定在月球表面（FFN）！',
          },
          {
            name: '视线头',
            proName: 'Head 2 · 视线头 (Gaze)',
            short: '视',
            question: '抬头往天空看会看见什么？',
            hint: '找冒着 3 缕 + 2 缕香气的视线线索字堡',
            boilLine: '每个词元在锅炉里单独提纯，抬头仰望天空的动作信号已经收汁！',
          },
          {
            name: '线索头',
            proName: 'Head 3 · 线索头 (Sky Clue)',
            short: '天',
            question: '从月球仰望，最闪亮的大球是谁？',
            hint: '两座对味字堡各有 3 缕香气，都要吃齐',
            boilLine: '三层叠加完成！起飞后注意右上角炉温旋钮正处在 1.8 过热状态！',
          },
        ],
        finaleSentenceHtml: '宇航员 登上 月球 ， 抬头 看见 闪亮 <em>地球</em> 。',
        finaleLeadHtml: '你亲手把过热的炉温旋钮调稳，避开披萨和鲸鱼的离谱幻觉，稳稳锁定『地球』。<br>你已经完整走通从切词到自回归接力的全套大模型推理流程：',
        relayPrefix: ['宇航员', '登上', '月球', '，', '抬头', '看见', '闪亮'],
        relayWinner: '地球',
        relayNext: ['蓝白', '海洋', '发光'],
        startCoach: '太空观测开始！先找到冒着 3 缕香气的『月球』和 2 缕香气的『宇航员』字堡。',
      },
    ],
    // v1 扁平别名保留
    tokens: {
      castle: { char: '城堡', sign: '我又大又饿' },
      e:      { char: '饿',   sign: '我肚子咕咕叫' },
      le:     { char: '了',   sign: '我是跟班语气词' },
      ta:     { char: '它',   sign: '我说的是城堡' },
      xiang:  { char: '想',   sign: '我在打「想吃」的主意' },
      chi:    { char: '吃',   sign: '我是今天的客人' },
    },
    rings: {
      gear:  { char: '齿轮', pct: '14%' },
      mud:   { char: '泥巴', pct: '24%' },
      spark: { char: '星火', pct: '62%' },
    },
    layers: [
      { name: '指代头', short: '指', question: '『它』说的是谁？', hint: '闻闻香味：吃 3 缕香气的字堡', boilLine: '锅炉咕嘟咕嘟响，每个字单独胀大、收汁，不串门（这就是 FFN）！' },
      { name: '动作头', short: '动', question: '谁在吃？', hint: '两个对味字堡：3 缕 + 2 缕，都要吃', boilLine: '锅炉咕嘟咕嘟响，每个字单独胀大、收汁，不串门（这就是 FFN）！' },
      { name: '心思头', short: '心', question: '为什么想吃？', hint: '两个对味字堡：3 缕 + 2 缕，都要吃', boilLine: '锅炉咕嘟咕嘟响，每个字单独胀大、收汁，不串门（这就是 FFN）！' },
    ],
    hud: {
      sparkLabel: '星火',
      windowLabel: '窗',
      mobileMenuAria: '打开菜单',
      mobileMenuCloseAria: '关闭菜单',
      wishExpandAria: '展开心愿牌详情',
      wishCollapseAria: '收起心愿牌详情',
      joystickAria: '移动摇杆',
      miniEmpty: '空碗',
      miniBurnt: '糊锅了',
      miniSpark: '捡星火',
      miniFly: '可起飞',
      miniBoiling: '煮楼中',
      miniReady: '去锅炉',
      langBtn: 'EN',
      langBtnAria: '切换到英文',
      helpBtn: '? 怎么玩',
      helpBtnAria: '打开操作与原理解说',
      muteOn: '音效：开',
      muteOff: '音效：静音',
      restartBtn: '重新开始',
      codexBtn: (n) => '图鉴 ' + n + '/8',
      codexBtnAria: '打开 8 站交互原理图鉴',
      proModeBtn: '进阶标签',
      proModeOn: '进阶：开',
      proModeAria: '切换专业术语标签显示',
      chapterBtnAria: '切换或选择章节',
      bowlTitle: '建材碗',
      resetBtn: '倒掉 (R)',
      posOffBtn: '拆门牌号试试',
      posOnBtn: '恢复门牌号 (1-6)',
      flightHint: '← → 转向 · ↑ ↓ 升降 · 右侧可调炉温 T（触屏可拖动或按角落按键）',
      floorTag: (idx, name) => '第 ' + idx + ' 层 · ' + name,
      floorBuilt: (idx) => '第 ' + idx + ' 层已盖好',
      allFloorsBuilt: '3 层楼已盖好',
      pickSparkTitle: '去捡星火',
      pickSparkHint: '烟囱蹦出的星火落在高地上，走过去碰一下就能点亮一扇窗',
      readyFlyTitle: '炉心全开，起飞！',
      readyFlyHint: '按 空格 或 F 展开蒸汽翅膀，飞向云海星环',
      flightFloor: '云海星环 · 选下一字',
      flightQuestion: '下一字该选谁？',
      flightWishHint: '穿过火苗最亮、最对味的星环；拨动右侧炉温旋钮观察概率变化',
      flightWishHintHot: '警报：炉温 T 过高！先调低右侧炉温旋钮，再穿过最对味的星环',
      bowlBoiling: '锅炉开煮中：每个字单独胀大、收汁…',
      bowlBurntList: '糊锅了',
      bowlBurntStatus: '按空格、R 或点下方按钮倒掉重来',
      bowlEmptyList: '空碗',
      bowlEmptySpark: '先去捡星火',
      bowlEmptyFly: '炉心全开，准备起飞',
      bowlEmptyDefault: '闻闻香味，去吃对味的字堡',
      bowlMissing: (names) => '还漏着：' + names,
      bowlReadyBoil: '对味了！去中央锅炉房按 空格',
    },
    tempPanel: {
      title: '炉温旋钮 · Temperature',
      proTitle: 'Softmax(z / T) 温度',
      presets: [
        { temp: 0.1, label: '0.1 稳妥' },
        { temp: 0.7, label: '0.7 平衡' },
        { temp: 1.8, label: '1.8 狂热' },
      ],
      hintCold: '低温模式（冷静）：差距拉到极致，几乎 100% 锁定头号候选词。',
      hintBalanced: '均衡炉温：对味词清晰领跑，同时保留一点想象余地。',
      hintHot: '过热幻觉警报！概率被强行拉平，离谱词也会乱亮火苗，快往下调低 T！',
    },
    tokenizeCard: {
      kicker: '第 1 站 · 切词仪式 (Tokenization)',
      title: '先把整句话切成一个个字堡',
      desc: '大模型看不懂一整串汉字，会先把句子切成带编号的词元（Token），每个词元落成一座带门牌号的字堡。',
      goBtn: '落堡开跑！',
    },
    lessonToast: {
      tag: (n) => '微观小课堂 · 第 ' + n + '/8 站',
      openCodex: '进图鉴试玩',
      dismiss: '知道了',
    },
    lessons: [
      {
        station: 0,
        title: '切词与词元编号',
        proTerm: 'Tokenization & Token IDs',
        body: '文字要先切成一块块词元并分配数字编号，城堡才能把它们摆成高地上的 6 座字堡。',
      },
      {
        station: 1,
        title: '词向量与语义邻居',
        proTerm: 'Embeddings',
        body: '每个字堡的招牌含义其实是一组坐标数字：意思相近的词，在语义地图里住得特别近。',
      },
      {
        station: 2,
        title: '门牌号就是位置编码',
        proTerm: 'Positional Encoding',
        body: '没有门牌号，句子就会变成一袋乱序词；给每个词元标上第 1 到 6 号，顺序和语义才稳得住。',
      },
      {
        station: 3,
        title: '按香味配比混合',
        proTerm: 'Self-Attention',
        body: '心愿牌像查询 Q，招牌像键 K：越相关权重越大，加起来严格等于 100%，只看最近会漏线索。',
      },
      {
        station: 4,
        title: '未来迷雾墙：因果遮罩',
        proTerm: 'Causal Mask',
        body: '字堡背后那道半透明迷雾墙挡住了还没生成的未来词，模型只能靠前面的线索猜下一字。',
      },
      {
        station: 5,
        title: '锅炉单煮 + 原样钢梁',
        proTerm: 'FFN & Residual (+x)',
        body: '锅炉里每个字各煮各的（FFN）互不串味，外侧发光钢梁把老墙原味直通新楼（残差连接）。',
      },
      {
        station: 6,
        title: '炉温决定冒险还是稳妥',
        proTerm: 'Temperature & Softmax',
        body: '把炉温 T 调低，最高分几乎独占 100%；把 T 调太高，冷门怪词也发亮，容易产生 AI 幻觉。',
      },
      {
        station: 7,
        title: '自回归接力造句',
        proTerm: 'Autoregressive Loop',
        body: '大模型不是一口气吐出整篇文章，而是猜出 1 个词就贴回队尾，再跑一轮猜下一个词。',
      },
    ],
    diagnostics: {
      burnt_filler: (ch) => '糊锅诊断：『' + ch + '』在这一层只是语气或背景配角，注意力权重是 0%。按空格或 R 倒掉重来，找头顶冒火苗的字堡！',
      burnt_fruit_trap: (ch) => '掉进水果陷阱啦！『' + ch + '』修饰的是前面咬一口的水果，但我们要解的是第 2 个『苹果』。按空格或 R 倒掉，去找『再打开』和『去拍照』！',
      burnt_overfill: (ch) => '混过头啦！碗里本来已有对味建材，塞进无关词『' + ch + '』（权重 0%）会把整锅味道冲糊。按空格或 R 倒掉重配！',
      burnt_wrong: (ch) => '糊了！『' + ch + '』和当前心愿牌不相关（注意力权重 0%）。按空格或 R 倒掉重来，顺着金色丝带找发光字堡！',
    },
    action: {
      default: '互动（空格）',
      dumpRetry: '倒掉重来 (R)',
      dumpBurntGuide: '先点这里倒掉糊锅！',
      pickSpark: '去捡星火',
      takeoff: '展开翅膀起飞！',
      eatToken: (ch) => '吃『' + ch + '』字堡',
      boil: '进炉开煮',
      boiling: '开煮中…',
    },
    near: {
      burnt: '锅糊了！按空格、R 或点下方按钮倒掉重来',
      sparkPending: '烟囱里咔哒一响，星火马上蹦出来！',
      sparkLanded: '星火落在高地上，走过去碰一下就能捡起来，点亮一扇窗',
      flyReady: '炉心全开！按 空格 或 F 展开蒸汽翅膀起飞',
      tokenGood: (ch, sign, pips, pct) => '『' + ch + '』 · 招牌：「' + sign + '」 · 香味 ' + pips + ' · 这一层吃 ' + pct,
      tokenBad: (ch, sign) => '『' + ch + '』 · 招牌：「' + sign + '」 · 现在没香味，吃了会糊',
      boilerBurnt: '锅炉房 · 锅糊了，先按空格或 R 倒掉重吃',
      boilerEmpty: '锅炉房 · 碗还空着，先去挑对味的字堡',
      boilerMissing: (names) => '锅炉房 · 碗里还缺' + names,
      boilerReady: '锅炉房 · 碗配好了，按 空格 开炉！',
      openMissing: (names) => '碗里还漏着' + names + '，再找找有香味的字堡',
      openReady: '碗配好啦！开去中央锅炉房，靠近后按 空格 开煮',
      takeoff: '炉心全开！蒸汽翅膀展开，起飞！',
    },
    coach: {
      startLayer1: ({ text }) => text || '走到香味飘着 3 簇火苗的字堡旁，按空格吃进来！',
      guideStep1: ({ ch }) => '第 1 步：沿着金色光点走到【' + ch + '】字堡旁，再按橙色按钮吃进来！',
      guideBoiler: () => '找齐啦！沿着金光走回中间的【锅炉房】，点橙色按钮开煮盖楼！',
      guideSparkLanded: () => '金色星火掉在地上了！走过去捡起来就能点亮一扇窗！',
      nudgeFirst: ({ text }) => text || '走到香味飘着 3 簇火苗的字堡旁，按空格吃进来！',
      sparkPending: () => '星火马上从烟囱里蹦出来，先等它落到高地上！',
      sparkLanded: () => '金色星火掉在地上了！走过去捡起来就能点亮一扇窗！',
      burntAction: () => '锅糊了！先点下方橙色按钮或按 R 倒掉重吃。',
      burntCustom: ({ text }) => text,
      missingOpen: ({ names }) => '碗里还漏着' + names + '，沿着金色光点去找有香味的字堡。',
      readyBoilOpen: () => '找齐啦！沿着金光走回中间的【锅炉房】，点橙色按钮开煮盖楼！',
      goFindScent: () => '先看左上角心愿牌，沿着金色光点走到冒香味火苗的字堡旁，按橙色按钮吃它！',
      readyFlyPrompt: () => '按 空格 或 F 展开翅膀起飞！',
      burntEat: ({ ch }) => '糊了！『' + ch + '』不对味，整锅糊啦。点下方橙色按钮或按 R 倒掉重吃！',
      eatComplete: ({ summary }) => '找齐啦（' + summary + '）！沿着金光走回中间的【锅炉房】，点橙色按钮开煮盖楼！',
      eatPartial: ({ ch, pct, names }) => '吃到『' + ch + '』的 ' + pct + ' 建材！沿着金光继续找' + names + '。',
      resetFlight: () => '回到起点！← → 转向，↑ ↓ 升降，对准火苗最亮的星环。',
      resetEmpty: () => '碗里还空着，不用倒啦，沿着金色光点去找有香味的字堡吧。',
      resetDone: () => '倒掉啦！碗洗干净了，沿着金色光点再去吃对味的字堡。',
      boilBurnt: () => '锅糊了！先按 R 或点橙色按钮倒掉重吃，再开炉。',
      boilEmpty: () => '碗还是空的！先按心愿牌沿着金光去找有香味的字堡。',
      boilLeak: ({ names }) => '漏啦！碗里还缺' + names + '。只吃最近一座会漏，沿着金光把对味的都吃齐！',
      boilStart: ({ boilLine }) => boilLine,
      floorDone: ({ idx }) => '第 ' + idx + ' 层盖好了！老墙不拆，原样钢梁直通，原味一点没丢（这就是残差）！',
      sparkDropped: () => '烟囱蹦出一颗星火！快走过去捡起来就能点亮一扇窗。',
      sparkAllReady: () => '三点星火集齐，炉心全开！点橙色按钮或按 空格/F 展开蒸汽翅膀起飞！',
      sparkCollected: ({ sparks, nextLayer, ch }) => ch
        ? ('捡到星火！点亮第 ' + sparks + ' 扇窗，第 ' + nextLayer + ' 层沿着金光去找【' + ch + '】字堡！')
        : ('捡到星火！点亮了第 ' + sparks + ' 扇窗，去盖第 ' + nextLayer + ' 层吧！'),
      wingFail: ({ left }) => '还差 ' + left + ' 点星火，炉心还没全开，飞不起来。先去盖楼、捡星火！',
      takeoffStart: () => '炉心全开！蒸汽翅膀展开，起飞！',
      cruiseStart: () => '云海到啦！← → 转向，↑ ↓ 升降，右侧旋钮可实时调炉温，穿过最对味的星环！',
      cruiseStartHot: () => '警报！炉温飙到 T=1.8，三个星环亮度被拉平了！先调低右侧炉温旋钮到 0.7 或 0.1，避开幻觉！',
      cruiseCooled: ({ temp }) => '炉温已降到 T=' + temp + '！冷门幻觉词瞬间暗下去，最对味的星环亮起来了，冲过去！',
      posScrambledOn: () => '门牌号拆掉啦！所有字堡变成问号摇晃：没有位置编码，模型分不清前后两个苹果的顺序！',
      posScrambledOff: () => '门牌号 1 到 6 已恢复！每个词回到固定座位，句子秩序立刻清晰。',
      ringSpark1: ({ ch, pct }) => '中签啦！『' + ch + '』火苗最亮（' + pct + '），落成新城堡并点亮第 4 扇窗！',
      ringSpark2: ({ ch, pct }) => '火苗最亮 = 概率最高（' + pct + '）。下一字锁定『' + ch + '』，准备接入下一轮自回归！',
      ringWrong: ({ ch, pct }) => '穿错啦！『' + ch + '』的火苗只有 ' + pct + '，不是最亮的那一环。回到起点重飞！',
      ringHallucinationHot: ({ ch, pct, temp }) => '触发 AI 幻觉！炉温过热（T=' + temp + '）把怪词『' + ch + '』抬到了 ' + pct + '。先把右侧炉温旋钮调回 0.7 或 0.1 再飞！',
      ringRetry: () => '再来一次：调稳右侧炉温，找火苗最亮、最对味的星环，← → 转向，↑ ↓ 升降。',
      ringMiss: () => '飞偏了！一个星环都没穿过。回到起点重飞，对准火苗最亮的星环！',
    },
    intro: {
      kicker: 'ArkheCamp 互动科普 · Three.js 原创 3D · v3.0',
      t1: '星火字堡',
      t2: '移动炉心城堡',
      taglineHtml: 'AI 聊天时其实在玩「猜下一个字」的接力游戏。你要驾驶一座会吃的 3D 炉心城堡，用 3 步亲手把大模型内部原理演一遍！',
      doneBadge: '✓ 已通关',
      how: [
        {
          keysHtml: '<kbd>↑</kbd><kbd>↓</kbd><kbd>←</kbd><kbd>→</kbd><span class="or">/</span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd>',
          descHtml: '走城堡；也可以点地面自动走过去',
        },
        {
          keysHtml: '<kbd>空格</kbd><span class="or">/</span><kbd>E</kbd>',
          descHtml: '靠近字堡<strong>吃</strong> · 到锅炉房<strong>开煮</strong> · 满星火<strong>起飞</strong>',
        },
        {
          keysHtml: '<kbd>R</kbd><kbd>M</kbd><kbd>?</kbd>',
          descHtml: '<kbd>R</kbd> 倒掉重吃 · <kbd>M</kbd> 静音 · <kbd>?</kbd> 玩法帮助 · 右上角打开 8 站图鉴',
        },
        {
          keysHtml: '<kbd>←</kbd><kbd>→</kbd><span class="or">转向</span><kbd>↑</kbd><kbd>↓</kbd><span class="or">升降</span>',
          descHtml: '云海飞行：调右侧炉温旋钮观察 Softmax 概率，穿过最亮星环',
        },
      ],
      howTouch: [
        {
          keysHtml: '<kbd>左手摇杆</kbd>',
          descHtml: '移动 3D 城堡，或点地面自动走过去',
        },
        {
          keysHtml: '<kbd>右下按钮</kbd>',
          descHtml: '靠近字堡<strong>吃</strong> · 回中间锅炉<strong>煮盖楼</strong> · 满星火<strong>起飞</strong>',
        },
      ],
      storyline: '第 1 幕学前向推理骨架 → 第 2 幕破解一词多义与因果遮罩 → 第 3 幕驯服过热炉温与 AI 幻觉 → 随时进 8 站交互图鉴做实验。',
      startBtn: '出发！',
      tourBtn: '先看 1 分钟原理故事',
      codexBtn: '8 站原理图鉴',
      langBtn: 'EN',
      footnote: '支持键鼠与触屏 · 3 幕完整旅程 · 离线单文件可玩 · 零联网',
    },
    onboarding: {
      kicker: (cur, total) => '1 分钟原理故事 · ' + cur + ' / ' + total,
      dotAria: (n) => '第 ' + n + ' 页',
      skipBtn: '跳过直接玩',
      prevBtn: '← 上一页',
      nextBtn: '下一页 →',
      startBtn: '开始冒险！',
      slides: [
        {
          title: '大模型到底在做什么？',
          body: 'AI 聊天时并不是背诵现成答案，而是在玩「猜下一个字」的接力游戏。每猜一个字，它都会重新读一遍前面的所有词，挑出最搭、概率最高的那个，再一个字一个字接成整段话。',
          art: {
            t0: '城堡', t1: '饿了', t2: '它想吃', qm: '[ ? ]',
            flowLbl: '读前文',
            castleLbl: '炉心城堡',
            winWord: '星火', winPct: '62%',
            alt1: '泥巴 24%', alt2: '齿轮 14%',
          },
        },
        {
          title: '城堡里的 4 个秘密零件 = 大模型 4 大原理',
          body: '你驾驶的 3D 炉心城堡，把大语言模型内部最核心的 4 个零件变成了看得见的机关：',
          cards: [
            {
              icon: 'tokens',
              title: '字堡 + 门牌号',
              term: '词元与位置编码',
              desc: '把句子切块并贴上 1 到 6 号门牌，牢牢记住先后顺序。',
            },
            {
              icon: 'attention',
              title: '飘香火苗',
              term: '自注意力',
              desc: '和当前问题最相关的字堡，头顶会飘出最旺的香味火苗。',
            },
            {
              icon: 'boiler',
              title: '大锅炉 + 外露钢梁',
              term: 'FFN 加工与残差直通',
              desc: '锅炉煮出新理解盖楼，外露钢梁守住老楼记忆不丢失。',
            },
            {
              icon: 'temp',
              title: '云海星环 + 炉温旋钮',
              term: '概率预测与温度',
              desc: '火苗越亮越可能被选中；炉温太高会让离谱词胡说八道。',
            },
          ],
        },
        {
          title: '怎么玩？只要 3 步！',
          bodyDesktop: '用方向键 / WASD 或点地面走动，按空格键（或底部橙色按钮）互动：',
          bodyTouch: '左手推左下摇杆走动（或点地面），右手点右下橙色按钮互动：',
          steps: [
            {
              title: '走过去吃对味字堡',
              desc: '看左上心愿牌，沿着地上金色光点走到冒 3 簇火苗的字堡旁，按「吃进来」。',
              descTouch: '看顶部心愿牌，沿着地上金色光点走到冒 3 簇火苗的字堡旁，点右下橙色按钮吃进来。',
            },
            {
              title: '回中间锅炉煮盖楼',
              desc: '装满对味字后回到中心大锅炉按「进炉开煮」，盖楼并捡回落地的金色星火（重复 3 次）。',
              descTouch: '装满对味字后回中间大锅炉点「进炉开煮」，盖楼并走过去捡落地的金色星火（重复 3 次）。',
            },
            {
              title: '展翅起飞穿最亮星环',
              desc: '集齐 3 点星火起飞，调好右侧炉温旋钮，穿过火苗最亮最对味的星环！',
              descTouch: '集齐 3 点星火起飞，调好炉温条，穿过火苗最亮最对味的星环！',
            },
          ],
        },
      ],
    },
    help: {
      kicker: '操作与原理解说',
      title: '3 步玩懂整颗大语言模型',
      tourBtn: '重看原理故事',
      closeBtn: '继续玩 (ESC)',
      steps: [
        { num: '1', title: '闻香挑字（自注意力）', desc: '看左上角心愿牌，沿着金色光点找头顶飘着香味火苗的字堡，走近按空格或橙色按钮把建材混进碗里。' },
        { num: '2', title: '进炉盖楼（FFN + 残差 + 堆叠）', desc: '配齐后去中央锅炉房开煮盖楼，再捡起烟囱蹦出的星火点亮窗户，一共盖满 3 层。' },
        { num: '3', title: '调温穿环（Temperature + 自回归）', desc: '满 3 点星火起飞后，可拨动炉温旋钮观察概率起伏，穿过最亮的星环完成下一字预测。' },
      ],
      controlsTitle: '操作方式',
      controls: [
        { keys: 'WASD / 方向键 / 触屏摇杆 / 点地面', desc: '移动并转向城堡，触屏可用左下摇杆或点地面自动走' },
        { keys: '空格 / E / 橙色互动按钮', desc: '吃字堡、进锅炉开煮、糊锅时一键倒掉、满星火起飞' },
        { keys: 'R / F', desc: 'R 倒掉建材碗或回飞行起点；F 满 3 点星火直接起飞' },
        { keys: '飞行：← → 转向 · ↑ ↓ 升降', desc: '炉温滑杆实时改 Softmax 概率；触屏可拖动或按角落方向键' },
        { keys: '? / ☰ 菜单 / 图鉴 / EN', desc: '手机点右上 ☰ 展开菜单；随时开关帮助、8 站图鉴或切换语言' },
      ],
      mapTitle: '对应大语言模型 8 大核心概念速查',
      live: {
        intro: '现在要做什么：选好你想挑战的章节，点击「出发！」就可以驾驶城堡开始冒险。',
        tokenize: '现在要做什么：先看切词卡片把句子拆成 6 座字堡，点击「落堡开跑！」或按空格出发。',
        burnt: '现在要做什么：建材碗糊锅啦！点「继续玩」后按空格或 R 倒掉重来，再去吃冒着香味火苗的字堡。',
        sparkPending: '现在要做什么：新楼层刚盖好，烟囱马上蹦出星火，等它落到高地上走过去碰一下就行！',
        sparkLanded: '现在要做什么：高地上落着一颗发光星火！开城堡走过去碰一下，点亮一扇窗。',
        readyFly: '现在要做什么：3 层楼和 3 点星火都集齐啦！按空格或 F 展开蒸汽翅膀，飞上云海选下一字！',
        bowlReady: '现在要做什么：这一层的建材配齐啦！开到广场中央的锅炉房，靠近后按空格开煮盖楼。',
        bowlMissing: (names) => '现在要做什么：建材碗还差' + names + '，去找头顶飘着香味火苗的字堡，靠近按空格吃进来。',
        groundLayer: (idx, headName, question) => '现在要做什么：第 ' + idx + ' 层（' + headName + '）在问「' + question + '」。去找头顶冒着香味火苗的字堡，走近按空格吃进来！',
        boiling: '现在要做什么：锅炉正在把每个字单独胀大、收汁（FFN），稍等两秒新楼层就会落成！',
        flyingTakeoff: '现在要做什么：蒸汽翅膀正在拉升进入云海，马上就能看到三座候选星环！',
        flyingCruise: (ch, pct, isHot) => isHot
          ? '现在要做什么：炉温正过热！先拉低右侧炉温旋钮到 0.7 或 0.1，再穿过最亮的『' + ch + '』星环！'
          : '现在要做什么：正在云海飞行！左右转向、上下升降，穿过火苗最亮（' + pct + '）的『' + ch + '』星环！',
        flyingResult: '现在要做什么：正在结算星环结果，马上进入下一幕！',
        finale: '现在要做什么：4 扇窗全亮啦！关掉窗口后可以点自回归接力按钮、开启下一幕或打开 8 站图鉴。',
      },
    },
    recap: [
      { title: '1. 切词与词元 ID', desc: 'Tokenization：把句子切成带编号的词块，成为高地上可计算的字堡' },
      { title: '2. 词向量与门牌号', desc: 'Embeddings + 位置编码：词义变成坐标，门牌号守住先后顺序' },
      { title: '3. 因果遮罩 + 自注意力', desc: 'Causal Mask + Attention：只看前面线索，按相关度加权混合，分清一词多义' },
      { title: '4. 锅炉 FFN + 原样钢梁', desc: 'FFN + Residual：每个词各自升维提纯，残差钢梁把老墙原味直通顶层' },
      { title: '5. 温度旋钮与 Softmax', desc: 'Temperature：调低稳妥锁定第一名，调高拉平概率却容易引发 AI 幻觉' },
      { title: '6. 自回归接力循环', desc: 'Autoregressive Loop：新猜出的词贴回队尾，再跑整套流程猜下一个词' },
    ],
    finale: {
      kicker: '极光终章',
      title: '新句子诞生了！',
      relayTitle: '自回归接力（Autoregressive Loop）：新词入队，继续猜下一个词',
      relayNextBtn: '看下一轮接力 →',
      relayResetBtn: '重看本轮接力',
      relayStepText: (step, added) => step === 0
        ? '刚选中的词已经接在句子末尾，点击右侧按钮看看它如何加入输入队列继续生成：'
        : '第 +' + step + ' 轮接力：新词『' + added + '』贴回队尾，整座城堡再跑一次前向推理！',
      nextChapterBtn: (num, name) => '进入第 ' + num + ' 幕：' + name + ' →',
      openCodexFinaleBtn: (n) => '打开 8 站原理图鉴 (' + n + '/8)',
      note: '教学说明：真实大语言模型每层有几十个注意力头并行计算全部位置、堆叠数十到上百层。本游戏把核心骨架拆成 3 幕和 8 站实验，让你亲手操作看懂关键机制。',
      replayBtn: '重玩本幕',
    },
    codex: {
      kicker: '8 站大语言模型交互实验室',
      title: '星火炉匠原理图鉴',
      progress: (n) => '已点亮 ' + n + '/8 枚小炉匠徽章',
      closeBtn: '返回城堡 (ESC)',
      metaphorLabel: '城堡比喻',
      formulaLabel: '硬核原理解析',
      labLabel: '动手小实验（操作一次即点亮徽章）',
      takeawayLabel: '一句话带走',
      masteredTag: '已点亮',
      stations: [
        {
          shortName: '1. 切词',
          title: '第 1 站：切词与词元编号',
          proTerm: 'Tokenization (BPE / Subword)',
          kidMetaphor: '把一整句长话按积木块切开，每块领一个数字身份证号，变成高地上的字堡。',
          proFormula: 'Text -> Subword Tokens [t_1, ..., t_n] -> Token IDs in Vocabulary (V ≈ 50k..150k)',
          takeaway: '大模型不是按“整篇作文”读字，而是按切好的词元编号逐块计算；中英文切出的块数并不一样。',
          lab: {
            placeholder: '输入中英文试试切词…',
            defaultText: '城堡饿了，想吃 Starlight!',
            presets: ['城堡饿了，想吃 Starlight!', '咬一口红苹果，打开 Apple Phone!'],
            statTotal: (n) => '总词元：' + n + ' 个',
            statZh: (n) => '中文块：' + n,
            statEn: (n) => '英文/符号块：' + n,
          },
        },
        {
          shortName: '2. 词向量',
          title: '第 2 站：词向量语义地图',
          proTerm: 'Embeddings & Cosine Similarity',
          kidMetaphor: '每个字堡心里藏着一张坐标地图：意思相近的词（如红苹果与果汁）住得特别近。',
          proFormula: 'e_i = E[token_id] ∈ R^d,   cos(a, b) = (a · b) / (||a|| ||b||)',
          takeaway: '词向量把“含义”变成了空间距离，让模型能用几何运算衡量两个词有多亲近。',
          lab: {
            prompt: '点击地图上任意概念节点，高亮它的 2 位语义近邻：',
            neighborsTitle: '最亲近的 2 位语义邻居',
            nodes: {
              castle: '城堡', king: '国王', apple: '红苹果', juice: '果汁',
              phone: '手机', laptop: '电脑', moon: '月球', earth: '地球',
            },
          },
        },
        {
          shortName: '3. 位置编码',
          title: '第 3 站：门牌号与位置编码',
          proTerm: 'Positional Encoding (Sinusoidal / RoPE)',
          kidMetaphor: '字堡头顶挂着 1 到 6 号门牌；撕掉门牌号，『小狗追城堡』和『城堡追小狗』就会撞成同一袋词！',
          proFormula: 'x_i = Embedding(t_i) + PE(pos=i)   or   Rotary Position Embedding (RoPE)',
          takeaway: '自注意力本身不分先后顺序，必须叠加位置编码才能区分“谁追谁”。',
          lab: {
            btnOn: '门牌号：ON（点击拆除）',
            btnOff: '门牌号：OFF（点击恢复）',
            sentA: ['小狗', '追', '城堡'],
            sentB: ['城堡', '追', '小狗'],
            labelA: '句子 A',
            labelB: '句子 B',
            verdictOn: '顺序清楚！位置向量不同，模型一眼分清谁追谁。',
            verdictOff: '语义撞车！没有门牌号，两句话退化成完全相同的无序词袋：{小狗, 追, 城堡}！',
          },
        },
        {
          shortName: '4. 自注意力',
          title: '第 4 站：自注意力权重分配',
          proTerm: 'Scaled Dot-Product Self-Attention',
          kidMetaphor: '点亮一个正在思考的词，它会闻着香味把 100% 注意力按相关度分给句中线索词。',
          proFormula: 'Attention(Q, K, V) = softmax(Q K^T / √d_k) V',
          takeaway: '同一个词（如『苹果』）把高权重投给『再打开』和『去拍照』，就能自动完成消歧。',
          lab: {
            prompt: '点击下方任意词作为当前查询（Query），观察注意力权重如何分配：',
            tokens: ['咬一口', '红苹果', '再打开', '苹果', '去拍照'],
            sumLabel: '权重总和：100%',
          },
        },
        {
          shortName: '5. 因果遮罩',
          title: '第 5 站：未来迷雾墙（因果遮罩）',
          proTerm: 'Causal Attention Mask (Lower-Triangular)',
          kidMetaphor: '写句子不能偷看答案！当前字之后的未来字堡全被迷雾墙锁住，只能参考前面的字。',
          proFormula: 'Mask_{ij} = 0 (j <= i),  -∞ (j > i)  ->  softmax(-∞) = 0',
          takeaway: '因果遮罩保证了生成式大模型严格“从左到右”预测，防止训练和推理偷看未来。',
          lab: {
            sliderLabel: (step) => '当前正在计算第 ' + step + ' 个词',
            tokens: ['城堡', '饿', '了', '它', '想', '吃'],
            visLabel: '✓ 可看',
            curLabel: '▲ 当前',
            maskLabel: 'MASK 遮住',
          },
        },
        {
          shortName: '6. FFN 与残差',
          title: '第 6 站：锅炉单煮与残差钢梁',
          proTerm: 'Position-wise FFN & Residual Stream (+x)',
          kidMetaphor: '锅炉（FFN）单独提炼每个词，老墙外侧的发光钢梁（+x）确保叠几十层也不忘本意。',
          proFormula: 'h_{l+1} = h_l + FFN(LayerNorm(h_l))',
          takeaway: '没有残差钢梁，深层网络信号会层层衰减到消失；加上 +x，上百层也能稳稳传到底。',
          lab: {
            depthLabel: (d) => '堆叠层数：' + d + ' 层',
            btnOn: '残差钢梁 +x：ON',
            btnOff: '残差钢梁 +x：OFF',
            meterLabel: '原味信号保留度',
            sharpWord: '城堡（原味清晰）',
            fadeWord: '???（信号衰减）',
          },
        },
        {
          shortName: '7. 温度与采样',
          title: '第 7 站：炉温 T 与 Top-p 抽词',
          proTerm: 'Temperature Scaling & Nucleus (Top-p) Sampling',
          kidMetaphor: '炉温 T 控制火苗差距，Top-p 划掉冷门长尾词，再按概率转盘抽中下一个词。',
          proFormula: 'P(w_i) = exp(z_i / T) / Σ_j exp(z_j / T),   keep smallest set with Σ P >= p',
          takeaway: '低温适合写代码和算术（稳），中温适合故事（活），过高温会让怪词趁虚而入产生幻觉。',
          lab: {
            tempLabel: (t) => '炉温 T = ' + t,
            topPLabel: (p) => 'Top-p 截断 = ' + p,
            sampleBtn: '抽 1 次词',
            historyLabel: '抽样记录：',
            historyEmpty: '点左侧按钮试抽几次看看随机性！',
            cutOffTag: '已截断',
            candidates: {
              earth: '地球', stars: '星星', rocket: '飞船', whale: '鲸鱼', pizza: '披萨',
            },
          },
        },
        {
          shortName: '8. 自回归接力',
          title: '第 8 站：自回归接力长句',
          proTerm: 'Autoregressive Decoding Loop',
          kidMetaphor: '每猜出一个新词，就把它搬回队列末尾当新字堡，整座城堡再跑一遍猜下一个词！',
          proFormula: 'P(x_1, ..., x_T) = Π_{t=1..T} P(x_t | x_<t)',
          takeaway: '长文回答其实是一个字接一个字的接力赛，每一步都复用前面完整推理流程。',
          lab: {
            stepBtn: '接力生成下一词 →',
            doneBtn: '本句已接力完成 ✓',
            resetBtn: '重置接力',
            stepCount: (cur, total) => '已完成 ' + cur + '/' + total + ' 步接力',
            nextPreview: (w, p) => '本轮头号预测：『' + w + '』(' + p + '%)',
            baseTokens: ['城堡', '饿', '了'],
            genSteps: [
              { word: '，', prob: 78 },
              { word: '它', prob: 72 },
              { word: '想', prob: 69 },
              { word: '吃', prob: 81 },
              { word: '星火', prob: 62 },
              { word: '！', prob: 74 },
            ],
          },
        },
      ],
    },
    fatalWebgl: '当前浏览器未能开启 WebGL，3D 画面无法显示。请使用较新的 Chrome、Edge 或 Safari 打开。',
  },

  en: {
    htmlLang: 'en',
    docTitle: 'Spark Hearth: Moving Word-Castle',
    stageAria: '3D Game Viewport',
    wishAria: 'Current Layer Wish Card',
    finaleAria: 'Aurora Finale',
    touchFlightAria: 'Touch Flight Controls',
    tempPanelAria: 'Cloud-Sea Temperature Dial',
    tokenizeAria: 'Tokenization Prep Card',
    codexAria: '8-Station Interactive LLM Codex',
    touchTurnLeft: 'Turn Left',
    touchTurnRight: 'Turn Right',
    touchClimb: 'Climb',
    touchDive: 'Dive',
    comma: ',',
    period: '.',
    qMark: '?',
    starToken: 'Sparks',
    boiler: {
      title: 'Boiler House',
      subtitle: 'Cook Each Word · FFN',
      proSubtitle: 'FFN · W2·GELU(W1·x)',
    },
    chapters: [
      {
        id: 'ch1',
        badge: 'Ch 1/3',
        pickerNum: 'Ch 1',
        shortTitle: 'Hungry Castle',
        title: 'The Hungry Castle',
        subtitle: 'Tokens · Attention · FFN · Residual',
        rawSentence: 'Castle is hungry now, it wants to eat',
        sentenceAria: 'Sentence: Castle is hungry now, it wants to eat ?',
        starToken: 'Sparks',
        causalMaskLabel: 'Future Fog Wall · Causal Mask',
        tokens: {
          castle: { char: 'Castle',    sign: 'Big and hungry' },
          e:      { char: 'is hungry', sign: 'Tummy rumbling' },
          le:     { char: 'now',       sign: 'Helper word' },
          ta:     { char: 'it',        sign: 'Means the Castle' },
          xiang:  { char: 'wants',     sign: 'Craving a meal' },
          chi:    { char: 'to eat',    sign: 'Ready to munch' },
        },
        rings: {
          gear:  { char: 'Gear' },
          mud:   { char: 'Mud' },
          spark: { char: 'Sparks' },
        },
        layers: [
          {
            name: 'Reference Head',
            proName: 'Head 1 · Ref (α_ij)',
            short: 'Ref',
            question: 'Who does "it" mean?',
            hint: 'Follow the scent: taste the 3-flame Word-Castle',
            boilLine: 'The cauldron bubbles! Each word puffs up and concentrates on its own without mixing (that is FFN)!',
          },
          {
            name: 'Action Head',
            proName: 'Head 2 · Act (Q·K^T)',
            short: 'Act',
            question: 'Who wants to eat?',
            hint: 'Two fragrant Word-Castles: 3 flames + 2 flames, eat both',
            boilLine: 'The cauldron bubbles! Each word puffs up and concentrates on its own without mixing (that is FFN)!',
          },
          {
            name: 'Intent Head',
            proName: 'Head 3 · Int (Softmax·V)',
            short: 'Int',
            question: 'Why does it want food?',
            hint: 'Two fragrant Word-Castles: 3 flames + 2 flames, eat both',
            boilLine: 'The cauldron bubbles! Each word puffs up and concentrates on its own without mixing (that is FFN)!',
          },
        ],
        finaleSentenceHtml: 'Castle is hungry now, it wants to eat <em>Sparks</em>.',
        finaleLeadHtml: 'You built 3 castle floors, lit all 4 windows, and picked the next word in the Cloud Sea.<br>Looking back, you just walked through the full forward pass of a Transformer:',
        relayPrefix: ['Castle', 'is hungry', 'now', ',', 'it', 'wants', 'to eat'],
        relayWinner: 'Sparks',
        relayNext: ['so', 'its hearth', 'blazes'],
        startCoach: 'Walk to the "Castle" Word-Castle glowing with 3 scent flames, then press Space to taste it!',
      },
      {
        id: 'ch2',
        badge: 'Ch 2/3',
        pickerNum: 'Ch 2',
        shortTitle: 'Two-Apples Mystery',
        title: 'The Two-Apples Mystery',
        subtitle: 'Disambiguation · Position · Causal Mask',
        rawSentence: 'Bite red apple so sweet, then open Apple for photos',
        sentenceAria: 'Sentence: Bite red apple so sweet, then open Apple for photos ?',
        starToken: 'Phone',
        causalMaskLabel: 'Future Fog Wall · Causal Mask',
        tokens: {
          castle: { char: 'Bite',       sign: 'Crunching fruit' },
          e:      { char: 'red apple',  sign: 'Sweet orchard fruit' },
          le:     { char: 'so sweet',   sign: 'Tastes juicy' },
          ta:     { char: 'then open',  sign: 'Unlocking a gadget' },
          xiang:  { char: 'Apple',      sign: 'Fruit or tech brand?' },
          chi:    { char: 'for photos', sign: 'Snapping pictures' },
        },
        rings: {
          gear:  { char: 'Core' },
          mud:   { char: 'Juice' },
          spark: { char: 'Phone' },
        },
        layers: [
          {
            name: 'Sense Head',
            proName: 'Head 1 · Sense (Polysemy)',
            short: 'Sns',
            question: 'Is the 2nd "Apple" fruit or tech?',
            hint: 'Skip the fruit trap; taste the 3-flame + 2-flame clues',
            boilLine: 'The Boiler refines each token: fruit meaning fades while the device meaning shines (FFN)!',
          },
          {
            name: 'Clue Head',
            proName: 'Head 2 · Clue (Context)',
            short: 'Clu',
            question: 'Why open this Apple?',
            hint: 'Two fragrant Word-Castles: 3 flames + 2 flames, taste both',
            boilLine: 'Each word cooks independently, boosting the "then open" and "for photos" action clues!',
          },
          {
            name: 'Context Head',
            proName: 'Head 3 · Disambiguate',
            short: 'Ctx',
            question: 'Lock onto the device, ignore the fruit!',
            hint: 'Blend the 3-flame + 2-flame tech Word-Castles',
            boilLine: 'Three layers stacked! Context completely separated the tech brand from the sweet fruit!',
          },
        ],
        finaleSentenceHtml: 'Bite red apple so sweet, then open Apple for photos <em>Phone</em>.',
        finaleLeadHtml: 'Same word "Apple", totally different meaning! Attention locked onto device clues and dodged the fruit trap.<br>Try toggling House #s on the Wish Card anytime to feel why Positional Encoding matters:',
        relayPrefix: ['Bite', 'red apple', 'so sweet', ',', 'then open', 'Apple', 'for photos'],
        relayWinner: 'Phone',
        relayNext: ['click', 'captures', 'sunset'],
        startCoach: 'Check the clues beside the 2nd "Apple"! Find the fragrant "then open" and "Apple" Word-Castles.',
      },
      {
        id: 'ch3',
        badge: 'Ch 3/3',
        pickerNum: 'Ch 3',
        shortTitle: 'Runaway Furnace',
        title: 'Runaway Furnace & Word Relay',
        subtitle: 'Temperature · Hallucination · Autoregressive Loop',
        rawSentence: 'Astronaut lands on the Moon, looks up and sees glowing',
        sentenceAria: 'Sentence: Astronaut lands on the Moon, looks up and sees glowing ?',
        starToken: 'Earth',
        causalMaskLabel: 'Future Fog Wall · Causal Mask',
        tokens: {
          castle: { char: 'Astronaut', sign: 'Space explorer in suit' },
          e:      { char: 'lands on',  sign: 'Touching lunar dust' },
          le:     { char: 'the Moon',  sign: 'Standing on this world' },
          ta:     { char: 'looks up',  sign: 'Gazing into dark sky' },
          xiang:  { char: 'and sees',  sign: 'Spotting a bright orb' },
          chi:    { char: 'glowing',   sign: 'Shining blue and white' },
        },
        rings: {
          gear:  { char: 'Pizza' },
          mud:   { char: 'Whale' },
          spark: { char: 'Earth' },
        },
        layers: [
          {
            name: 'Place Head',
            proName: 'Head 1 · Place (Spatial)',
            short: 'Loc',
            question: 'Which world is the astronaut on?',
            hint: 'Blend the 3-flame + 2-flame location Word-Castles',
            boilLine: 'The Boiler locks in the viewpoint: we are standing right on the Moon (FFN)!',
          },
          {
            name: 'Gaze Head',
            proName: 'Head 2 · Gaze (Action)',
            short: 'Gaz',
            question: 'What happens when looking up?',
            hint: 'Taste the 3-flame + 2-flame gaze Word-Castles',
            boilLine: 'Each token cooks alone, sharpening the sky-watching action signal!',
          },
          {
            name: 'Sky Head',
            proName: 'Head 3 · Sky Clue',
            short: 'Sky',
            question: 'From the Moon, what glows brightest?',
            hint: 'Two fragrant Word-Castles with 3 flames each, taste both',
            boilLine: 'All 3 layers ready! Watch out in the Cloud Sea: the Furnace Dial starts overheated at T=1.8!',
          },
        ],
        finaleSentenceHtml: 'Astronaut lands on the Moon, looks up and sees glowing <em>Earth</em>.',
        finaleLeadHtml: 'You cooled the runaway Furnace Dial, dodged Pizza and Whale hallucinations, and locked onto "Earth".<br>You have now played through the entire LLM pipeline from Tokenization to Autoregressive Relay:',
        relayPrefix: ['Astronaut', 'lands on', 'the Moon', ',', 'looks up', 'and sees', 'glowing'],
        relayWinner: 'Earth',
        relayNext: ['blue', 'oceans', 'shine'],
        startCoach: 'Space mission start! Find the glowing "the Moon" (3 flames) and "Astronaut" (2 flames) Word-Castles.',
      },
    ],
    tokens: {
      castle: { char: 'Castle',    sign: 'Big and hungry' },
      e:      { char: 'is hungry', sign: 'Tummy rumbling' },
      le:     { char: 'now',       sign: 'Helper word' },
      ta:     { char: 'it',        sign: 'Means the Castle' },
      xiang:  { char: 'wants',     sign: 'Craving a meal' },
      chi:    { char: 'to eat',    sign: 'Ready to munch' },
    },
    rings: {
      gear:  { char: 'Gear',   pct: '14%' },
      mud:   { char: 'Mud',    pct: '24%' },
      spark: { char: 'Sparks', pct: '62%' },
    },
    layers: [
      { name: 'Reference Head', short: 'Ref', question: 'Who does "it" mean?', hint: 'Follow the scent: taste the 3-flame Word-Castle', boilLine: 'The cauldron bubbles! Each word puffs up and concentrates on its own without mixing (that is FFN)!' },
      { name: 'Action Head', short: 'Act', question: 'Who wants to eat?', hint: 'Two fragrant Word-Castles: 3 flames + 2 flames, eat both', boilLine: 'The cauldron bubbles! Each word puffs up and concentrates on its own without mixing (that is FFN)!' },
      { name: 'Intent Head', short: 'Int', question: 'Why does it want food?', hint: 'Two fragrant Word-Castles: 3 flames + 2 flames, eat both', boilLine: 'The cauldron bubbles! Each word puffs up and concentrates on its own without mixing (that is FFN)!' },
    ],
    hud: {
      sparkLabel: 'Sparks',
      windowLabel: 'Windows',
      mobileMenuAria: 'Open menu',
      mobileMenuCloseAria: 'Close menu',
      wishExpandAria: 'Expand wish card',
      wishCollapseAria: 'Collapse wish card',
      joystickAria: 'Movement joystick',
      miniEmpty: 'Empty',
      miniBurnt: 'Burnt',
      miniSpark: 'Spark',
      miniFly: 'Fly!',
      miniBoiling: 'Cooking',
      miniReady: 'Boiler',
      langBtn: '中文',
      langBtnAria: 'Switch to Chinese',
      helpBtn: '? Guide',
      helpBtnAria: 'Open how to play and LLM guide',
      muteOn: 'Audio: On',
      muteOff: 'Audio: Muted',
      restartBtn: 'Restart',
      codexBtn: (n) => 'Codex ' + n + '/8',
      codexBtnAria: 'Open 8-Station Interactive LLM Codex',
      proModeBtn: 'Pro Terms',
      proModeOn: 'Pro: ON',
      proModeAria: 'Toggle technical LLM terms',
      chapterBtnAria: 'Switch chapter',
      bowlTitle: 'Brick Bowl',
      resetBtn: 'Dump (R)',
      posOffBtn: 'Hide House #s',
      posOnBtn: 'Restore House #s (1-6)',
      flightHint: '← → Turn · ↑ ↓ Climb/Dive · Adjust Temp Dial on right (drag or corner pads on touch)',
      floorTag: (idx, name) => 'Layer ' + idx + ' · ' + name,
      floorBuilt: (idx) => 'Layer ' + idx + ' Built',
      allFloorsBuilt: 'All 3 Layers Built',
      pickSparkTitle: 'Collect the Spark',
      pickSparkHint: 'A bright spark popped from the chimney onto the plateau. Walk over it to light a window',
      readyFlyTitle: 'Hearth Full! Ready to Fly!',
      readyFlyHint: 'Press Space or F to unfold steam wings and soar to the Cloud-Sea Rings',
      flightFloor: 'Cloud-Sea Rings · Next Word',
      flightQuestion: 'Which word comes next?',
      flightWishHint: 'Fly through the brightest ring; turn the Temperature Dial on the right to see probabilities shift',
      flightWishHintHot: 'Warning: Furnace overheated! Dial Temperature down on the right before picking a ring',
      bowlBoiling: 'Boiling in the cauldron: each word puffs up and concentrates...',
      bowlBurntList: 'Burnt Pot',
      bowlBurntStatus: 'Press Space, R, or click below to dump and retry',
      bowlEmptyList: 'Empty Bowl',
      bowlEmptySpark: 'Grab the landed Spark first',
      bowlEmptyFly: 'Hearth at full power! Ready for takeoff',
      bowlEmptyDefault: 'Follow the scent flames to the right Word-Castle',
      bowlMissing: (names) => 'Still missing: ' + names,
      bowlReadyBoil: 'Perfect mix! Head to the central Boiler House and press Space',
    },
    tempPanel: {
      title: 'Furnace Dial · Temp',
      proTitle: 'Softmax(z / T)',
      presets: [
        { temp: 0.1, label: '0.1 Cold' },
        { temp: 0.7, label: '0.7 Balanced' },
        { temp: 1.8, label: '1.8 Wild' },
      ],
      hintCold: 'Cold & deterministic: sharpest peak locks almost 100% onto the top word.',
      hintBalanced: 'Balanced heat: clear front-runner while keeping room for variety.',
      hintHot: 'Overheated Hallucination Alert! Probabilities flatten so silly words flare up. Cool T down!',
    },
    tokenizeCard: {
      kicker: 'Station 1 · Tokenization',
      title: 'Split the Sentence into Word-Castles',
      desc: 'LLMs cannot read raw text all at once. First they split text into numbered tokens, each dropping onto the plateau as a Word-Castle.',
      goBtn: 'Drop into Word-Castles!',
    },
    lessonToast: {
      tag: (n) => 'Micro-Lesson · Station ' + n + '/8',
      openCodex: 'Try in Codex',
      dismiss: 'Got it',
    },
    lessons: [
      {
        station: 0,
        title: 'Tokenization & Token IDs',
        proTerm: 'Subword Tokenizer',
        body: 'Raw text is sliced into numbered token pieces first so the castle can place 6 Word-Castles on the plateau.',
      },
      {
        station: 1,
        title: 'Embeddings & Meaning Map',
        proTerm: 'Vector Space',
        body: 'Every Word-Castle carries meaning coordinates: related ideas like red apple and juice live close together.',
      },
      {
        station: 2,
        title: 'House #s = Positional Encoding',
        proTerm: 'Positional Encoding',
        body: 'Without house numbers, words collapse into an unordered bag. Numbering 1 to 6 preserves who did what.',
      },
      {
        station: 3,
        title: 'Weighted Scent Blending',
        proTerm: 'Self-Attention',
        body: 'The Wish Card acts as Query Q and signs act as Keys K. Relevant clues get bigger shares totaling 100%.',
      },
      {
        station: 4,
        title: 'Future Fog Wall = Causal Mask',
        proTerm: 'Causal Mask',
        body: 'The glowing fog wall behind the castles blocks future words so the model predicts strictly from past context.',
      },
      {
        station: 5,
        title: 'Boiler FFN + Residual Steel',
        proTerm: 'FFN & Residual (+x)',
        body: 'Each word cooks alone in the Boiler (FFN), while glowing steel beams carry original meaning upward (+x).',
      },
      {
        station: 6,
        title: 'Temperature Controls Risk',
        proTerm: 'Softmax(z / T)',
        body: 'Low T plays it safe near 100%; high T flattens scores and wakes up weird hallucinations.',
      },
      {
        station: 7,
        title: 'Autoregressive Word Relay',
        proTerm: 'Autoregressive Loop',
        body: 'LLMs write one token at a time: append the winner to the end, then run the whole castle again.',
      },
    ],
    diagnostics: {
      burnt_filler: (ch) => 'Diagnosis: "' + ch + '" is just a helper/background word here (0% attention weight). Press Space or R to dump and follow the glowing flames!',
      burnt_fruit_trap: (ch) => 'Fruit trap! "' + ch + '" belongs to the first apple you bit, not the 2nd Apple being opened for photos. Press Space or R to dump and look for device clues!',
      burnt_overfill: (ch) => 'Over-mixed! Your bowl already had good clues, and adding unrelated "' + ch + '" (0% weight) burnt the blend. Press Space or R to dump and retry!',
      burnt_wrong: (ch) => 'Burnt! "' + ch + '" does not match this Wish Card (0% attention weight). Press Space or R to dump and follow the golden ribbons!',
    },
    action: {
      default: 'Interact (Space)',
      dumpRetry: 'Dump & Retry (R)',
      dumpBurntGuide: 'Tap to Dump Burnt Pot!',
      pickSpark: 'Pick Up Spark',
      takeoff: 'Unfold Wings & Fly!',
      eatToken: (ch) => 'Taste "' + ch + '"',
      boil: 'Cook in Boiler',
      boiling: 'Cooking...',
    },
    near: {
      burnt: 'Pot burnt! Press Space, R, or click below to dump and retry',
      sparkPending: 'Clank in the chimney! A fresh Spark is popping out!',
      sparkLanded: 'A Spark landed on the plateau. Walk over it to light a window',
      flyReady: 'Hearth full! Press Space or F to unfold steam wings and fly',
      tokenGood: (ch, sign, pips, pct) => '"' + ch + '" · Sign: "' + sign + '" · Scent ' + pips + ' · Take ' + pct,
      tokenBad: (ch, sign) => '"' + ch + '" · Sign: "' + sign + '" · No scent right now, eating it will burn the pot',
      boilerBurnt: 'Boiler House · Pot burnt! Press Space or R to dump first',
      boilerEmpty: 'Boiler House · Bowl is empty. Taste fragrant Word-Castles first',
      boilerMissing: (names) => 'Boiler House · Bowl is still missing ' + names,
      boilerReady: 'Boiler House · Mix ready! Press Space to cook!',
      openMissing: (names) => 'Bowl is still missing ' + names + '. Look for more scent flames',
      openReady: 'Bowl complete! Walk to the central Boiler House and press Space to cook',
      takeoff: 'Hearth full! Steam wings unfurling for takeoff!',
    },
    coach: {
      startLayer1: ({ text }) => text || 'Walk to a Word-Castle glowing with 3 scent flames and press Space!',
      guideStep1: ({ ch }) => 'Step 1: Follow the golden trail to the [' + ch + '] Word-Castle, then press the orange button to taste it!',
      guideBoiler: () => 'Got them all! Follow the golden trail to the central [Boiler House] and press the orange button to cook!',
      guideSparkLanded: () => 'A golden Spark landed on the ground! Walk over to pick it up and light a window!',
      nudgeFirst: ({ text }) => text || 'Walk to a Word-Castle glowing with 3 scent flames and press Space!',
      sparkPending: () => 'A Spark is popping out of the chimney. Wait a moment for it to land!',
      sparkLanded: () => 'A golden Spark landed on the ground! Walk over to pick it up and light a window!',
      burntAction: () => 'Pot burnt! Tap the orange button or press R to dump and retry.',
      burntCustom: ({ text }) => text,
      missingOpen: ({ names }) => 'Your bowl is still missing ' + names + '. Follow the golden trail to glowing flames.',
      readyBoilOpen: () => 'Got them all! Follow the golden trail to the central [Boiler House] and press the orange button to cook!',
      goFindScent: () => 'Check the Wish Card, follow the golden trail to a Word-Castle with scent flames, and press the orange button!',
      readyFlyPrompt: () => 'Press Space or F to unfold steam wings and take off!',
      burntEat: ({ ch }) => 'Burnt! "' + ch + '" does not fit this question. Tap the orange button or press R to dump and retry!',
      eatComplete: ({ summary }) => 'Got them all (' + summary + ')! Follow the golden trail to the central [Boiler House] and press the orange button to cook!',
      eatPartial: ({ ch, pct, names }) => 'Tasted ' + pct + ' bricks from "' + ch + '"! Follow the golden trail to find ' + names + '.',
      resetFlight: () => 'Back at the flight start! Use ← → to turn and ↑ ↓ to climb or dive toward the brightest ring.',
      resetEmpty: () => 'Your bowl is already empty. Follow the golden trail to a fragrant Word-Castle!',
      resetDone: () => 'Bowl scrubbed clean! Follow the golden trail and taste the right Word-Castles.',
      boilBurnt: () => 'Pot burnt! Press R or tap the orange button to dump and retry before cooking.',
      boilEmpty: () => 'Your bowl is empty! Check the Wish Card and follow the golden trail to fragrant Word-Castles first.',
      boilLeak: ({ names }) => 'Recipe leak! Still missing ' + names + '. Grabbing only the nearest castle misses key words!',
      boilStart: ({ boilLine }) => boilLine,
      floorDone: ({ idx }) => 'Layer ' + idx + ' built! Old walls stay intact with glowing steel beams running straight up (Residual Connection)!',
      sparkDropped: () => 'A Spark popped from the chimney! Walk over to grab it and light a window.',
      sparkAllReady: () => 'All 3 Sparks gathered! Hearth at full power. Tap the orange button or press Space/F to fly!',
      sparkCollected: ({ sparks, nextLayer, ch }) => ch
        ? ('Spark collected! Window ' + sparks + ' lit. For Layer ' + nextLayer + ', follow the golden trail to [' + ch + ']!')
        : ('Spark collected! Window ' + sparks + ' is lit. Ready to build Layer ' + nextLayer + '!'),
      wingFail: ({ left }) => 'Need ' + left + ' more Spark(s) to power the hearth. Build layers and gather Sparks first!',
      takeoffStart: () => 'Hearth full! Steam wings unfolding for takeoff!',
      cruiseStart: () => 'Welcome to the Cloud Sea! Steer with ← → and ↑ ↓, try the Temperature Dial on the right, and fly through the brightest ring!',
      cruiseStartHot: () => 'Alert! Furnace temperature is running hot at T=1.8, flattening all rings! Dial T down to 0.7 or 0.1 on the right to avoid hallucinations!',
      cruiseCooled: ({ temp }) => 'Furnace cooled to T=' + temp + '! Hallucination rings dimmed and the best match shines bright. Fly right through!',
      posScrambledOn: () => 'House #s removed! Every castle turns to ? and wobbles: without Positional Encoding, word order is lost!',
      posScrambledOff: () => 'House #s 1 to 6 restored! Every token returns to its exact seat in the sentence.',
      ringSpark1: ({ ch, pct }) => 'Bullseye! "' + ch + '" burned brightest (' + pct + '), forming a new Word-Castle and lighting Window 4!',
      ringSpark2: ({ ch, pct }) => 'Brightest flames = highest probability (' + pct + '). Next word locked: "' + ch + '"!',
      ringWrong: ({ ch, pct }) => 'Wrong ring! "' + ch + '" only had ' + pct + ' flames, not the brightest match. Resetting flight!',
      ringHallucinationHot: ({ ch, pct, temp }) => 'AI Hallucination! Overheated T=' + temp + ' boosted silly word "' + ch + '" up to ' + pct + '. Cool the right-side dial to 0.7 or 0.1 and try again!',
      ringRetry: () => 'Try again: steady the Temperature Dial, then aim for the brightest Star Ring with ← → and ↑ ↓.',
      ringMiss: () => 'Flew wide and missed every ring! Resetting to flight start, line up with the brightest ring!',
    },
    intro: {
      kicker: 'ArkheCamp Interactive · Original 3D WebGL · v3.0',
      t1: 'Spark Hearth',
      t2: 'Moving Word-Castle',
      taglineHtml: 'When AI chats, it plays a "guess the next word" relay game. Drive a walking 3D furnace castle and act out how an LLM thinks in 3 simple steps!',
      doneBadge: '✓ Cleared',
      how: [
        {
          keysHtml: '<kbd>↑</kbd><kbd>↓</kbd><kbd>←</kbd><kbd>→</kbd><span class="or">/</span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd>',
          descHtml: 'Walk the castle, or click the ground to auto-walk there',
        },
        {
          keysHtml: '<kbd>Space</kbd><span class="or">/</span><kbd>E</kbd>',
          descHtml: '<strong>Taste</strong> a Word-Castle · <strong>Cook</strong> at the Boiler · <strong>Fly</strong> when full',
        },
        {
          keysHtml: '<kbd>R</kbd><kbd>M</kbd><kbd>?</kbd>',
          descHtml: '<kbd>R</kbd> dump pot · <kbd>M</kbd> mute · <kbd>?</kbd> live guide · open 8-Station Codex anytime',
        },
        {
          keysHtml: '<kbd>←</kbd><kbd>→</kbd><span class="or">Turn</span><kbd>↑</kbd><kbd>↓</kbd><span class="or">Climb</span>',
          descHtml: 'Cloud flight: adjust Temperature on the right to see Softmax shift live',
        },
      ],
      howTouch: [
        {
          keysHtml: '<kbd>Left Stick</kbd>',
          descHtml: 'Walk the 3D castle (or tap the ground to auto-walk)',
        },
        {
          keysHtml: '<kbd>Right Button</kbd>',
          descHtml: '<strong>Taste</strong> Word-Castles · <strong>Cook</strong> at Boiler · <strong>Fly</strong> when full',
        },
      ],
      storyline: 'Ch 1 Forward Pass Basics → Ch 2 Polysemy, Position & Causal Mask → Ch 3 Runaway Temperature & Hallucinations → Explore all 8 Interactive Labs.',
      startBtn: 'Let\'s Go!',
      tourBtn: '1-Min Story Tour',
      codexBtn: '8-Station Codex',
      langBtn: '中文',
      footnote: 'Keyboard, mouse & touch · 3 chapters · Offline single HTML · Zero tracking',
    },
    onboarding: {
      kicker: (cur, total) => '1-Min Story Tour · ' + cur + ' / ' + total,
      dotAria: (n) => 'Slide ' + n,
      skipBtn: 'Skip',
      prevBtn: '← Back',
      nextBtn: 'Next →',
      startBtn: 'Start Adventure!',
      slides: [
        {
          title: 'What Does an AI Model Actually Do?',
          body: 'AI does not recite canned answers. It plays a "guess the next word" relay game! For every word, it re-reads all earlier words, scores what fits best, and predicts one word at a time.',
          art: {
            t0: 'Castle', t1: 'hungry', t2: 'wants', qm: '[ ? ]',
            flowLbl: 'Reads',
            castleLbl: 'Furnace',
            winWord: 'Sparks', winPct: '62%',
            alt1: 'Mud 24%', alt2: 'Gear 14%',
          },
        },
        {
          title: '4 Castle Parts = 4 Core LLM Ideas',
          body: 'Your moving 3D furnace castle turns the four inner gears of a Transformer model into things you can see and drive:',
          cards: [
            {
              icon: 'tokens',
              title: 'Word-Castles + House #s',
              term: 'Tokens & Position',
              desc: 'Slices sentences into numbered blocks so word order stays intact.',
            },
            {
              icon: 'attention',
              title: 'Scent Flames',
              term: 'Self-Attention',
              desc: 'Words most relevant to the question flare with the brightest flames.',
            },
            {
              icon: 'boiler',
              title: 'Boiler + Steel Beams',
              term: 'FFN & Residual',
              desc: 'The Boiler cooks new floors while steel beams keep old layers alive.',
            },
            {
              icon: 'temp',
              title: 'Star Rings + Temp Dial',
              term: 'Softmax & Temperature',
              desc: 'Brighter flames mean higher odds; overheating causes hallucinations.',
            },
          ],
        },
        {
          title: 'How to Play in 3 Simple Steps',
          bodyDesktop: 'Walk with Arrow keys / WASD or click ground, and press Space (or the orange button) to act:',
          bodyTouch: 'Steer with the bottom-left joystick (or tap ground), and tap the orange button on the right:',
          steps: [
            {
              title: 'Walk & Taste Matching Words',
              desc: 'Check the Wish Card, follow the golden trail to a 3-flame Word-Castle, and press Taste.',
              descTouch: 'Check the top Wish Card, follow the golden trail to a 3-flame Word-Castle, and tap the orange button.',
            },
            {
              title: 'Cook at Boiler & Grab Spark',
              desc: 'Bring your full mix to the central Boiler to build a floor, then pick up the fallen Spark (repeat 3x).',
              descTouch: 'Head to the central Boiler to cook a floor, then walk over the landed Spark to light a window (repeat 3x).',
            },
            {
              title: 'Unfold Wings & Pick Brightest Ring',
              desc: 'With 3 Sparks, fly into the Cloud Sea, steady the Temperature Dial, and pass through the brightest ring!',
              descTouch: 'With 3 Sparks, take off into the Cloud Sea, steady the Temperature bar, and fly through the brightest ring!',
            },
          ],
        },
      ],
    },
    help: {
      kicker: 'How to Play & LLM Guide',
      title: 'Learn How an LLM Works in 3 Steps',
      tourBtn: 'Story Tour',
      closeBtn: 'Resume (ESC)',
      steps: [
        { num: '1', title: 'Taste by Scent (Self-Attention)', desc: 'Read the Wish Card, follow the golden trail to Word-Castles with glowing scent flames, and press Space or the orange button.' },
        { num: '2', title: 'Cook & Stack (FFN + Residual + Layers)', desc: 'Take a full bowl to the central Boiler House to cook a new floor, then grab the chimney Spark to light a window. Repeat 3 times.' },
        { num: '3', title: 'Dial Temp & Fly (Softmax + Relay)', desc: 'With 3 Sparks collected, take off into the Cloud Sea, adjust the Temperature Dial to steady probabilities, and fly through the brightest ring.' },
      ],
      controlsTitle: 'Controls',
      controls: [
        { keys: 'WASD / Arrows / Joystick / Tap Ground', desc: 'Walk and turn the castle, or use the bottom-left touch stick' },
        { keys: 'Space / E / Orange Button', desc: 'Taste a Word-Castle, cook in Boiler, dump a burnt pot, or take off' },
        { keys: 'R / F', desc: 'R dumps the bowl or resets flight start; F takes off with 3 Sparks' },
        { keys: 'Flight: ← → Turn · ↑ ↓ Climb/Dive', desc: 'Temperature slider shifts Softmax live; drag or use corner pads on touch' },
        { keys: '? / ☰ Menu / Codex / 中文', desc: 'Tap top-right ☰ on mobile for Codex, Guide, Pro Terms, or language' },
      ],
      mapTitle: '8 Core LLM Concepts at a Glance',
      live: {
        intro: 'Next step: Pick a chapter on the card and click "Let\'s Go!" to start driving the castle.',
        tokenize: 'Next step: Watch the sentence split into 6 Word-Castles, then click "Drop into Word-Castles!" or press Space.',
        burnt: 'Next step: Your bowl burnt! Close this guide, press Space or R to dump it, then taste Word-Castles with glowing scent flames.',
        sparkPending: 'Next step: Your new floor is up! Wait one second for the Spark to hop from the chimney onto the plateau.',
        sparkLanded: 'Next step: A glowing Spark landed on the plateau! Walk over and touch it to light a window.',
        readyFly: 'Next step: All 3 layers and 3 Sparks are ready! Press Space or F to unfold steam wings and soar into the Cloud Sea.',
        bowlReady: 'Next step: Your blend is complete! Walk to the central Boiler House and press Space to cook the next layer.',
        bowlMissing: (names) => 'Next step: Your bowl still needs ' + names + '. Look for glowing scent flames and press Space nearby.',
        groundLayer: (idx, headName, question) => 'Next step: Layer ' + idx + ' (' + headName + ') asks "' + question + '". Walk to a Word-Castle with scent flames and press Space!',
        boiling: 'Next step: The Boiler is cooking each word independently (FFN). Your new castle layer will lock into place in a moment!',
        flyingTakeoff: 'Next step: Steam wings are lifting the castle into the Cloud Sea. Three candidate Star Rings are dead ahead!',
        flyingCruise: (ch, pct, isHot) => isHot
          ? 'Next step: Furnace is overheated! Cool the right-side Temperature Dial to 0.7 or 0.1, then steer through "' + ch + '"!'
          : 'Next step: Steer with ← → and ↑ ↓ through the brightest "' + ch + '" ring (' + pct + ')!',
        flyingResult: 'Next step: Resolving your Star Ring pass right now!',
        finale: 'Next step: All 4 windows are glowing! Try the Autoregressive Relay button, jump to the next chapter, or open the 8-Station Codex.',
      },
    },
    recap: [
      { title: '1. Tokenization & IDs', desc: 'Slices raw sentences into numbered token pieces that land as Word-Castles' },
      { title: '2. Embeddings & Position #s', desc: 'Meaning becomes coordinates while House #s preserve exact word order' },
      { title: '3. Causal Mask & Attention', desc: 'No peeking ahead; attention weights focus on clues to solve polysemy' },
      { title: '4. Boiler FFN & Residual +x', desc: 'Each word cooks on its own while glowing steel beams keep original meaning alive' },
      { title: '5. Temperature & Softmax', desc: 'Low T plays safe near 100%; overheated T flattens scores and triggers hallucinations' },
      { title: '6. Autoregressive Relay', desc: 'Append each predicted token back to the queue and loop to write full sentences' },
    ],
    finale: {
      kicker: 'Aurora Finale',
      title: 'A New Sentence Is Born!',
      relayTitle: 'Autoregressive Loop: Append the Winner and Predict Again',
      relayNextBtn: 'See Next Loop Step →',
      relayResetBtn: 'Replay Relay Loop',
      relayStepText: (step, added) => step === 0
        ? 'The winning word just joined the end of the sentence. Click the button to watch the next autoregressive steps:'
        : 'Loop +' + step + ': "' + added + '" joins the input queue so the whole castle runs one more pass!',
      nextChapterBtn: (num, name) => 'Next: Ch ' + num + ' ' + name + ' →',
      openCodexFinaleBtn: (n) => 'Open 8-Station Codex (' + n + '/8)',
      note: 'Teaching note: real LLMs run dozens of attention heads in parallel across every token and stack dozens of layers. These 3 chapters and 8 labs let you feel every core step hands-on.',
      replayBtn: 'Replay Chapter',
    },
    codex: {
      kicker: '8-Station Interactive LLM Lab',
      title: 'Spark Hearth Principle Codex',
      progress: (n) => n + '/8 Hearth Badges Lit',
      closeBtn: 'Back to Castle (ESC)',
      metaphorLabel: 'Castle Metaphor',
      formulaLabel: 'Technical Note',
      labLabel: 'Interactive Mini-Lab (try once to light badge)',
      takeawayLabel: 'Key Takeaway',
      masteredTag: 'Lit',
      stations: [
        {
          shortName: '1. Tokens',
          title: 'Station 1: Tokenization & IDs',
          proTerm: 'Tokenization (BPE / Subword)',
          kidMetaphor: 'Slice a sentence into building blocks and stamp each piece with a numeric ID before placing Word-Castles.',
          proFormula: 'Text -> Subword Tokens [t_1, ..., t_n] -> Token IDs in Vocabulary (V ≈ 50k..150k)',
          takeaway: 'LLMs read numbered token pieces rather than whole paragraphs at once, and different languages split at different ratios.',
          lab: {
            placeholder: 'Type English or Chinese to tokenize...',
            defaultText: 'Spark Hearth loves 城堡!',
            presets: ['Spark Hearth loves 城堡!', 'Open Apple Phone for photos!'],
            statTotal: (n) => 'Total Tokens: ' + n,
            statZh: (n) => 'CJK Pieces: ' + n,
            statEn: (n) => 'Latin/Symbol Pieces: ' + n,
          },
        },
        {
          shortName: '2. Vectors',
          title: 'Station 2: Embedding Meaning Map',
          proTerm: 'Embeddings & Cosine Similarity',
          kidMetaphor: 'Every Word-Castle hides coordinates on a map where similar ideas like Red Apple and Juice live next door.',
          proFormula: 'e_i = E[token_id] ∈ R^d,   cos(a, b) = (a · b) / (||a|| ||b||)',
          takeaway: 'Embeddings turn meaning into geometry so math can measure how closely two concepts relate.',
          lab: {
            prompt: 'Click any concept node on the map to highlight its 2 closest semantic neighbors:',
            neighborsTitle: '2 Closest Semantic Neighbors',
            nodes: {
              castle: 'Castle', king: 'King', apple: 'Red Apple', juice: 'Juice',
              phone: 'Phone', laptop: 'Laptop', moon: 'Moon', earth: 'Earth',
            },
          },
        },
        {
          shortName: '3. Position',
          title: 'Station 3: Positional Encoding',
          proTerm: 'Positional Encoding (Sinusoidal / RoPE)',
          kidMetaphor: 'House #s 1 to 6 keep order intact. Rip them off and "Puppy chases Castle" collides with "Castle chases Puppy"!',
          proFormula: 'x_i = Embedding(t_i) + PE(pos=i)   or   Rotary Position Embedding (RoPE)',
          takeaway: 'Self-attention alone ignores order, so positional signals are required to tell who acted on whom.',
          lab: {
            btnOn: 'House #s: ON (click to remove)',
            btnOff: 'House #s: OFF (click to restore)',
            sentA: ['Puppy', 'chases', 'Castle'],
            sentB: ['Castle', 'chases', 'Puppy'],
            labelA: 'Sentence A',
            labelB: 'Sentence B',
            verdictOn: 'Order clear! Distinct position vectors keep both sentences completely separate.',
            verdictOff: 'Bag-of-words collision! Without House #s, both collapse into {Castle, Puppy, chases}!',
          },
        },
        {
          shortName: '4. Attention',
          title: 'Station 4: Self-Attention Weights',
          proTerm: 'Scaled Dot-Product Self-Attention',
          kidMetaphor: 'Click any thinking word to see how it divides 100% of its focus across surrounding clues.',
          proFormula: 'Attention(Q, K, V) = softmax(Q K^T / √d_k) V',
          takeaway: 'When "Apple" puts heavy weight on "then open" and "for photos", the model knows it means a device.',
          lab: {
            prompt: 'Click any word below as the active Query to inspect its normalized attention bars:',
            tokens: ['Bite', 'red apple', 'then open', 'Apple', 'for photos'],
            sumLabel: 'Weight Sum: 100%',
          },
        },
        {
          shortName: '5. Mask',
          title: 'Station 5: Causal Mask (Fog Wall)',
          proTerm: 'Causal Attention Mask (Lower-Triangular)',
          kidMetaphor: 'No peeking at future answers! Every Word-Castle past your current step is locked behind the fog wall.',
          proFormula: 'Mask_{ij} = 0 (j <= i),  -∞ (j > i)  ->  softmax(-∞) = 0',
          takeaway: 'Causal masking forces left-to-right prediction so the model never cheats by reading ahead.',
          lab: {
            sliderLabel: (step) => 'Currently computing token position ' + step,
            tokens: ['Castle', 'is hungry', 'now', 'it', 'wants', 'to eat'],
            visLabel: '✓ Visible',
            curLabel: '▲ Query',
            maskLabel: 'MASK Future',
          },
        },
        {
          shortName: '6. FFN + x',
          title: 'Station 6: Boiler FFN & Residual +x',
          proTerm: 'Position-wise FFN & Residual Stream (+x)',
          kidMetaphor: 'Each word cooks alone in the Boiler (FFN), while steel Residual beams (+x) keep original meaning intact across deep layers.',
          proFormula: 'h_{l+1} = h_l + FFN(LayerNorm(h_l))',
          takeaway: 'Without residual connections, deep-layer signals vanish rapidly; adding +x preserves clean highways.',
          lab: {
            depthLabel: (d) => 'Stacked Depth: ' + d + ' Layers',
            btnOn: 'Residual Steel +x: ON',
            btnOff: 'Residual Steel +x: OFF',
            meterLabel: 'Original Signal Vitality',
            sharpWord: 'Castle (Crisp Signal)',
            fadeWord: '??? (Vanishing Signal)',
          },
        },
        {
          shortName: '7. Temp/p',
          title: 'Station 7: Temperature & Top-p',
          proTerm: 'Temperature Scaling & Nucleus (Top-p) Sampling',
          kidMetaphor: 'Temperature shapes how wide the flame gap is, Top-p trims the tiny tail, then the spinner draws the next word.',
          proFormula: 'P(w_i) = exp(z_i / T) / Σ_j exp(z_j / T),   keep smallest set with Σ P >= p',
          takeaway: 'Low T stays accurate for math/code, mid T balances creativity, and high T risks wild hallucinations.',
          lab: {
            tempLabel: (t) => 'Temperature T = ' + t,
            topPLabel: (p) => 'Top-p Cutoff = ' + p,
            sampleBtn: 'Sample Next Word',
            historyLabel: 'Sample History:',
            historyEmpty: 'Click Sample a few times to feel randomness shift!',
            cutOffTag: 'Cut off',
            candidates: {
              earth: 'Earth', stars: 'Stars', rocket: 'Rocket', whale: 'Whale', pizza: 'Pizza',
            },
          },
        },
        {
          shortName: '8. Relay',
          title: 'Station 8: Autoregressive Relay',
          proTerm: 'Autoregressive Decoding Loop',
          kidMetaphor: 'Every predicted word joins the back of the sentence so the whole castle can loop again for the next word.',
          proFormula: 'P(x_1, ..., x_T) = Π_{t=1..T} P(x_t | x_<t)',
          takeaway: 'Long answers emerge one token at a time by feeding each new output right back into the next pass.',
          lab: {
            stepBtn: 'Generate Next Token →',
            doneBtn: 'Relay Complete ✓',
            resetBtn: 'Reset Loop',
            stepCount: (cur, total) => 'Completed ' + cur + '/' + total + ' relay steps',
            nextPreview: (w, p) => 'Top next prediction: "' + w + '" (' + p + '%)',
            baseTokens: ['Castle', 'is', 'hungry'],
            genSteps: [
              { word: ',', prob: 78 },
              { word: 'it', prob: 72 },
              { word: 'wants', prob: 69 },
              { word: 'to eat', prob: 81 },
              { word: 'Sparks', prob: 62 },
              { word: '!', prob: 74 },
            ],
          },
        },
      ],
    },
    fatalWebgl: 'WebGL could not be started in this browser. Please open this page in a modern Chrome, Edge, or Safari browser.',
  },
};

export function getPack(lang) {
  return I18N[lang] || I18N['zh-CN'];
}

export function getChapterPack(lang, chapterIdx = 0) {
  const p = getPack(lang);
  const idx = Math.max(0, Math.min(p.chapters.length - 1, Math.floor(Number(chapterIdx) || 0)));
  return p.chapters[idx];
}

export function tokenChar(lang, id, chapterIdx = 0) {
  const cp = getChapterPack(lang, chapterIdx);
  return (cp.tokens[id] && cp.tokens[id].char) || id;
}

export function tokenSign(lang, id, chapterIdx = 0) {
  const cp = getChapterPack(lang, chapterIdx);
  return (cp.tokens[id] && cp.tokens[id].sign) || '';
}

export function ringChar(lang, id, chapterIdx = 0) {
  const cp = getChapterPack(lang, chapterIdx);
  return (cp.rings[id] && cp.rings[id].char) || id;
}

export function layerInfo(lang, idx0, chapterIdx = 0) {
  const cp = getChapterPack(lang, chapterIdx);
  return cp.layers[Math.max(0, Math.min(cp.layers.length - 1, idx0))];
}

export function formatQuote(lang, text) {
  return lang === 'en' ? '"' + text + '"' : '『' + text + '』';
}

export function joinList(lang, arr) {
  return lang === 'en' ? arr.join(', ') : arr.join('、');
}

export function buildRingUpdates(lang, chapterIdx = 0, probsObj = null, proMode = false) {
  const ch = getChapter(chapterIdx);
  const cp = getChapterPack(lang, chapterIdx);
  const probs = probsObj || softmaxProbs(ch.ringLogits, ch.defaultTemp);
  const pcts = softmaxPercents(probs);
  return ['gear', 'mud', 'spark'].map(id => {
    const logit = ch.ringLogits[id];
    return {
      id,
      char: (cp.rings[id] && cp.rings[id].char) || id,
      prob: probs[id] ?? 0,
      pct: (pcts[id] ?? 0) + '%',
      tag: proMode ? ('z=' + logit.toFixed(2)) : '',
    };
  });
}

export function buildWorldLabels(lang, chapterIdx = 0, proMode = false, probsObj = null) {
  const p = getPack(lang);
  const ch = getChapter(chapterIdx);
  const cp = getChapterPack(lang, chapterIdx);
  const ringUpdates = buildRingUpdates(lang, chapterIdx, probsObj, proMode);
  return {
    tokens: Object.fromEntries(
      Object.entries(cp.tokens).map(([id, v]) => [
        id,
        {
          char: v.char,
          sign: proMode && ch.tokenIds && ch.tokenIds[id]
            ? (ch.tokenIds[id] + ' · ' + v.sign)
            : v.sign,
        },
      ])
    ),
    boiler: {
      title: p.boiler.title,
      subtitle: proMode ? p.boiler.proSubtitle : p.boiler.subtitle,
    },
    rings: Object.fromEntries(
      ringUpdates.map(r => [
        r.id,
        {
          char: r.char,
          pct: r.tag ? (r.pct + ' · ' + r.tag) : r.pct,
        },
      ])
    ),
  };
}

export function buildCastleLabels(lang, chapterIdx = 0, proMode = false) {
  const cp = getChapterPack(lang, chapterIdx);
  return {
    heads: cp.layers.map(l => (proMode ? l.proName : l.name)),
    starToken: cp.starToken,
  };
}

export function buildHelpLiveHint(lang, ctx) {
  const L = getPack(lang).help.live;
  const chIdx = ctx.chapterIdx ?? 0;
  if (ctx.phase === 'intro') return L.intro;
  if (ctx.phase === 'finale') return L.finale;
  if (ctx.tokenizeOpen) return L.tokenize;
  if (ctx.phase === 'boiling') return L.boiling;
  if (ctx.phase === 'flying') {
    if (ctx.flightStage === 'takeoff') return L.flyingTakeoff;
    if (ctx.flightStage === 'cruise') {
      const winnerCh = ringChar(lang, 'spark', chIdx);
      const winnerPct = ctx.winnerPct || '62%';
      const isHot = (ctx.temperature ?? 0.7) >= 1.35;
      return L.flyingCruise(winnerCh, winnerPct, isHot);
    }
    return L.flyingResult;
  }
  if (ctx.burnt) return L.burnt;
  if (ctx.sparkPending && !ctx.sparkActive) return L.sparkPending;
  if (ctx.sparkActive) return L.sparkLanded;
  if (ctx.readyToFly) return L.readyFly;
  if (ctx.bowlReady) return L.bowlReady;
  if (ctx.missingNames) return L.bowlMissing(ctx.missingNames);
  const info = layerInfo(lang, Math.min(ctx.builtLayers, 2), chIdx);
  return L.groundLayer(ctx.builtLayers + 1, info.name, info.question);
}
