// 双语字典与本地化工具（zh-CN / en）
// 规范：口语清晰、零绕口造词、零第三方影视 IP、零长破折号（U+2014）、零原生 Unicode Emoji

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
    wishAria: '当前任务卡',
    finaleAria: '极光终章',
    touchFlightAria: '飞行方向键',
    tempPanelAria: '云海炉温滑杆',
    tokenizeAria: '切词开场卡片',
    codexAria: '8 站互动原理图鉴',
    touchTurnLeft: '左转',
    touchTurnRight: '右转',
    touchClimb: '上升',
    touchDive: '下降',
    comma: '，',
    period: '。',
    qMark: '？',
    starToken: '星火',
    boiler: {
      title: '加工炉房',
      subtitle: '整理线索 · FFN',
      proSubtitle: 'FFN · W2·GELU(W1·x)',
    },
    chapters: [
      {
        id: 'ch1',
        badge: '第1幕/3',
        pickerNum: '第 1 幕',
        shortTitle: '饥饿的城堡',
        title: '饥饿的城堡',
        subtitle: '拆词 · 找线索 · 盖楼猜词',
        rawSentence: '城堡饿了，它想吃',
        sentenceAria: '句子：城堡 饿 了 ， 它 想 吃 ？',
        starToken: '星火',
        causalMaskLabel: '未来迷雾墙 · 不能偷看后面',
        tokens: {
          castle: { char: '城堡', sign: '主角就是我' },
          e:      { char: '饿',   sign: '肚子咕咕叫' },
          le:     { char: '了',   sign: '小语气词' },
          ta:     { char: '它',   sign: '指的就是城堡' },
          xiang:  { char: '想',   sign: '心里正惦记着' },
          chi:    { char: '吃',   sign: '准备大吃一顿' },
        },
        rings: {
          gear:  { char: '齿轮' },
          mud:   { char: '泥巴' },
          spark: { char: '星火' },
        },
        layers: [
          {
            name: '找主角',
            proName: 'Head 1 · 指代注意力 (α_ij)',
            short: '主',
            question: '句里的「它」说的是谁？',
            hint: '去找头顶冒出 3 朵金火苗的字堡',
            boilLine: '加工炉启动！每个词各自消化刚收来的线索，整理成新理解（这就是 FFN）。',
          },
          {
            name: '找动作',
            proName: 'Head 2 · 动作注意力 (Q·K^T)',
            short: '动',
            question: '到底是谁想吃东西？',
            hint: '把冒着金火苗的 2 座字堡都收进篮子',
            boilLine: '加工炉启动！每个词各自整理线索、互不打扰，准备盖第 2 层（FFN）。',
          },
          {
            name: '找原因',
            proName: 'Head 3 · 因果注意力 (Softmax·V)',
            short: '因',
            question: '它为什么这么想吃？',
            hint: '把冒着金火苗的 2 座字堡都收齐',
            boilLine: '加工炉启动！3 层理解全部整理完毕，马上就能猜出最后一个词！',
          },
        ],
        finaleSentenceHtml: '城堡 饿 了 ， 它 想 吃 <em>星火</em> 。',
        finaleLeadHtml: '你帮城堡盖起了 3 层楼、点亮了 4 扇窗，还在云海里猜出了最合理的下一个词。<br>其实你刚才亲手走完的，就是大模型思考一句话的完整过程：',
        relayPrefix: ['城堡', '饿', '了', '，', '它', '想', '吃'],
        relayWinner: '星火',
        relayNext: ['于是', '炉火', '更旺'],
        startCoach: '顺着地上的金色箭头走到「城堡」字堡旁，点下方橙色按钮收进线索篮！',
      },
      {
        id: 'ch2',
        badge: '第2幕/3',
        pickerNum: '第 2 幕',
        shortTitle: '真假苹果',
        title: '真假苹果大迷案',
        subtitle: '一词多义 · 语序 · 不偷看',
        rawSentence: '咬一口红苹果很甜，拿起苹果新',
        sentenceAria: '句子：咬一口 红苹果 很甜 ， 拿起 苹果 新 ？',
        starToken: '手机',
        causalMaskLabel: '未来迷雾墙 · 不能偷看后面',
        tokens: {
          castle: { char: '咬一口', sign: '吃水果的动作' },
          e:      { char: '红苹果', sign: '甜脆的大水果' },
          le:     { char: '很甜',   sign: '夸水果真好吃' },
          ta:     { char: '拿起',   sign: '顺手拿起一件东西' },
          xiang:  { char: '苹果',   sign: '是水果还是电子牌子？' },
          chi:    { char: '新',     sign: '刚拆封的新款式' },
        },
        rings: {
          gear:  { char: '果核' },
          mud:   { char: '果汁' },
          spark: { char: '手机' },
        },
        layers: [
          {
            name: '辨词义',
            proName: 'Head 1 · 词义消歧 (Polysemy)',
            short: '义',
            question: '第 2 个「苹果」是水果还是品牌？',
            hint: '盯紧冒金火苗的 2 座字堡，别被前面的红苹果带偏',
            boilLine: '加工炉把线索理清楚了：前面是水果，后面「拿起苹果」说的是电子产品！',
          },
          {
            name: '抓线索',
            proName: 'Head 2 · 上下文线索 (Context)',
            short: '线',
            question: '手里「拿起」的会是什么新品？',
            hint: '收齐冒金火苗的 2 座关键线索字堡',
            boilLine: '加工炉把「拿起」和「新」结合整理，答案越来越清晰（FFN）。',
          },
          {
            name: '排干扰',
            proName: 'Head 3 · 排除干扰 (Disambiguate)',
            short: '排',
            question: '甩开水果干扰，锁定最终物体！',
            hint: '收齐冒金火苗的「苹果」和「新」',
            boilLine: '3 层楼全部盖好！靠看上下文，同一个词「苹果」彻底分清了真假意思。',
          },
        ],
        finaleSentenceHtml: '咬一口 红苹果 很甜 ， 拿起 苹果 新 <em>手机</em> 。',
        finaleLeadHtml: '同样叫「苹果」，你靠盯住身边的线索词避开了水果陷阱，猜出了「手机」。<br>大模型正是靠「自注意力」看懂一词多义，再靠「门牌号」记住前后顺序：',
        relayPrefix: ['咬一口', '红苹果', '很甜', '，', '拿起', '苹果', '新'],
        relayWinner: '手机',
        relayNext: ['拍下', '满天', '晚霞'],
        startCoach: '看清第 2 个「苹果」身边的线索！顺着金箭头去找冒火苗的「拿起」和「苹果」。',
      },
      {
        id: 'ch3',
        badge: '第3幕/3',
        pickerNum: '第 3 幕',
        shortTitle: '失控的炉温',
        title: '失控的炉温与接力长句',
        subtitle: '温度滑杆 · 治幻觉 · 接力写文',
        rawSentence: '宇航员登上月球，抬头看见蓝色',
        sentenceAria: '句子：宇航员 登上 月球 ， 抬头 看见 蓝色 ？',
        starToken: '地球',
        causalMaskLabel: '未来迷雾墙 · 不能偷看后面',
        tokens: {
          castle: { char: '宇航员', sign: '穿宇航服的主角' },
          e:      { char: '登上',   sign: '刚踏上新星球' },
          le:     { char: '月球',   sign: '脚下踩着月亮' },
          ta:     { char: '抬头',   sign: '仰望漆黑太空' },
          xiang:  { char: '看见',   sign: '眼前出现奇景' },
          chi:    { char: '蓝色',   sign: '闪耀蓝光的星球' },
        },
        rings: {
          gear:  { char: '披萨' },
          mud:   { char: '鲸鱼' },
          spark: { char: '地球' },
        },
        layers: [
          {
            name: '定地点',
            proName: 'Head 1 · 地点注意力 (Spatial)',
            short: '地',
            question: '故事现在发生在哪颗星球？',
            hint: '收齐冒金火苗的「月球」和「宇航员」',
            boilLine: '加工炉记牢了场景：主角正站在月球表面（FFN）。',
          },
          {
            name: '看动作',
            proName: 'Head 2 · 视线注意力 (Gaze)',
            short: '视',
            question: '主角抬头往天空做了什么？',
            hint: '收齐冒金火苗的「抬头」和「看见」',
            boilLine: '加工炉整理好了视线方向：正从月球仰望漆黑的宇宙。',
          },
          {
            name: '锁特征',
            proName: 'Head 3 · 特征注意力 (Sky Clue)',
            short: '蓝',
            question: '从月球抬头看，哪颗星球是蓝色的？',
            hint: '把冒金火苗的「月球」和「蓝色」都收进篮子',
            boilLine: '3 层楼盖好啦！起飞后注意：炉温现在飙到了 1.8，小心离谱的胡言乱语！',
          },
        ],
        finaleSentenceHtml: '宇航员 登上 月球 ， 抬头 看见 蓝色 <em>地球</em> 。',
        finaleLeadHtml: '你亲手把发烫的炉温调回了平稳区，躲开了「披萨」和「鲸鱼」这种胡说八道，稳稳猜中「地球」。<br>你已经完整走通了大模型从读懂句子到开口写字的每一步：',
        relayPrefix: ['宇航员', '登上', '月球', '，', '抬头', '看见', '蓝色'],
        relayWinner: '地球',
        relayNext: ['静静', '发光', '真美'],
        startCoach: '太空探索开始！顺着金箭头去找冒火苗的「月球」和「宇航员」字堡。',
      },
    ],
    // v1 扁平别名保留
    tokens: {
      castle: { char: '城堡', sign: '主角就是我' },
      e:      { char: '饿',   sign: '肚子咕咕叫' },
      le:     { char: '了',   sign: '小语气词' },
      ta:     { char: '它',   sign: '指的就是城堡' },
      xiang:  { char: '想',   sign: '心里正惦记着' },
      chi:    { char: '吃',   sign: '准备大吃一顿' },
    },
    rings: {
      gear:  { char: '齿轮', pct: '14%' },
      mud:   { char: '泥巴', pct: '24%' },
      spark: { char: '星火', pct: '62%' },
    },
    layers: [
      { name: '找主角', short: '主', question: '句里的「它」说的是谁？', hint: '去找头顶冒出 3 朵金火苗的字堡', boilLine: '加工炉启动！每个词各自消化刚收来的线索，整理成新理解（这就是 FFN）。' },
      { name: '找动作', short: '动', question: '到底是谁想吃东西？', hint: '把冒着金火苗的 2 座字堡都收进篮子', boilLine: '加工炉启动！每个词各自整理线索、互不打扰，准备盖第 2 层（FFN）。' },
      { name: '找原因', short: '因', question: '它为什么这么想吃？', hint: '把冒着金火苗的 2 座字堡都收齐', boilLine: '加工炉启动！3 层理解全部整理完毕，马上就能猜出最后一个词！' },
    ],
    hud: {
      sparkLabel: '星火',
      windowLabel: '窗',
      mobileMenuAria: '打开菜单',
      mobileMenuCloseAria: '关闭菜单',
      wishExpandAria: '展开任务详情',
      wishCollapseAria: '收起任务详情',
      joystickAria: '移动摇杆',
      miniEmpty: '未收集',
      miniBurnt: '拿错了',
      miniSpark: '捡星火',
      miniFly: '可起飞',
      miniBoiling: '加工中',
      miniReady: '去炉房',
      langBtn: 'EN',
      langBtnAria: '切换到英文',
      helpBtn: '? 怎么玩',
      helpBtnAria: '打开玩法和原理解说',
      muteOn: '音效：开',
      muteOff: '音效：静音',
      restartBtn: '重新开始',
      camModes: ['跟随', '俯瞰', '近景'],
      camBtn: (idx) => '视角：' + (['跟随', '俯瞰', '近景'][idx] || '跟随'),
      camAria: '切换相机视角（V 键）',
      camOrbitHint: '拖动空白处可转视角 · 滚轮/双指可缩放',
      codexBtn: (n) => '图鉴 ' + n + '/8',
      codexBtnAria: '打开 8 站互动原理图鉴',
      proModeBtn: '专业术语',
      proModeOn: '术语：开',
      proModeAria: '显示或隐藏专业公式标签',
      chapterBtnAria: '切换或选择章节',
      bowlTitle: '线索篮',
      resetBtn: '清空重找 (R)',
      posOffBtn: '撕掉门牌试试',
      posOnBtn: '恢复门牌 (1-6)',
      flightHint: '← → 转向 · ↑ ↓ 升降 · 拖动画面转视角 · 右侧可调炉温',
      floorTag: (idx, name) => '第 ' + idx + ' 层 · ' + name,
      floorBuilt: (idx) => '第 ' + idx + ' 层盖好了',
      allFloorsBuilt: '3 层楼全盖好了',
      pickSparkTitle: '去捡发光星火',
      pickSparkHint: '烟囱跳出的星火掉在草地上了，走过去碰一下就能点亮一扇窗',
      readyFlyTitle: '能量满格，准备起飞！',
      readyFlyHint: '按 空格、F 或右下按钮展开翅膀，飞上云海猜下一个词',
      flightFloor: '云海选词 · 猜下一个字',
      flightQuestion: '下一个词最可能是谁？',
      flightWishHint: '飞过火苗最亮、概率最高的星环；拖动炉温滑杆看概率变化',
      flightWishHintHot: '注意：炉温太高啦！先把炉温滑杆往下拉，再飞过最合理的星环',
      bowlBoiling: '加工炉整理线索中，马上盖好新楼层…',
      bowlBurntList: '收错线索了',
      bowlBurntStatus: '按空格、R 或点下方按钮清空重找',
      bowlEmptyList: '还没收集',
      bowlEmptySpark: '先去草地上捡星火',
      bowlEmptyFly: '能量满格，可以起飞啦',
      bowlEmptyDefault: '跟着金色箭头，去找头顶冒火苗的字堡',
      bowlMissing: (names) => '还需要：' + names,
      bowlReadyBoil: '线索收齐啦！回到中间加工炉房按 空格',
    },
    tempPanel: {
      title: '炉温滑杆 · Temperature',
      proTitle: 'Softmax(z / T) 温度',
      presets: [
        { temp: 0.1, label: '0.1 稳妥' },
        { temp: 0.7, label: '0.7 均衡' },
        { temp: 1.8, label: '1.8 放飞' },
      ],
      hintCold: '低温很稳妥：几乎把 100% 机会都给第一名，回答准确但比较死板。',
      hintBalanced: '刚好合适：最合理的词明显领先，同时保留一点点创意空间。',
      hintHot: '太烫啦！温度过高会把大家的分差拉平，连离谱词都发亮，AI 就容易胡说八道！快调低试试。',
    },
    tokenizeCard: {
      kicker: '第 1 步 · 拆词入门 (Tokenization)',
      title: 'AI 先把句子拆成一个个小词块',
      desc: '电脑看不懂整段话，得先把句子切成一个个小词块（叫「词元 Token」），再按顺序编号排好队，变成草地上的 6 座字堡。',
      goBtn: '摆好字堡，出发！',
    },
    lessonToast: {
      tag: (n) => '刚解锁原理 · 第 ' + n + '/8 站',
      openCodex: '进图鉴试试',
      dismiss: '知道了',
    },
    lessons: [
      {
        station: 0,
        title: '拆词与编号（Token）',
        proTerm: 'Tokenization & Token IDs',
        body: 'AI 读句子前会先把话切成一小块一小块，并给每块发一个数字编号，这样电脑才能计算。',
      },
      {
        station: 1,
        title: '意思相近住得近（词向量）',
        proTerm: 'Embeddings',
        body: '每个词都会被放进一张巨大的「意思地图」里，像苹果和果汁这类相近的词，住得挨得很近。',
      },
      {
        station: 2,
        title: '门牌号保住顺序（位置编码）',
        proTerm: 'Positional Encoding',
        body: '没有 1 到 6 号门牌，「狗追猫」和「猫追狗」在模型眼里就混成一团分不清了。',
      },
      {
        station: 3,
        title: '挑重点线索（自注意力）',
        proTerm: 'Self-Attention',
        body: '每次思考问题，模型都会给所有词打分：越相关的词火苗越旺，拿到的关注度越高。',
      },
      {
        station: 4,
        title: '不许偷看答案（因果遮罩）',
        proTerm: 'Causal Mask',
        body: '字堡后面那道发光迷雾墙挡住了还没写出来的词，模型只能靠前面的话往后猜。',
      },
      {
        station: 5,
        title: '炉子加工 + 钢梁保底',
        proTerm: 'FFN & Residual (+x)',
        body: '加工炉让每个词各自整理新信息（FFN），发光钢梁把旧楼内容直接连通楼顶，越想越不丢开头（残差）。',
      },
      {
        station: 6,
        title: '温度决定稳还是疯',
        proTerm: 'Temperature & Softmax',
        body: '温度越低越保守，温度太高就会把离谱词也炒热，这就是 AI 偶尔「胡说八道（幻觉）」的原因之一。',
      },
      {
        station: 7,
        title: '写长文其实是接力赛',
        proTerm: 'Autoregressive Loop',
        body: 'AI 写整篇回答时，并不是一口气想完的，而是猜出 1 个词就贴回末尾，再重复整套流程猜下一个。',
      },
    ],
    diagnostics: {
      burnt_filler: (ch) => '拿错啦：「' + ch + '」在这道问题里只是小配角，帮不上忙（关注度 0%）。清空重来，去找头顶冒金火苗的字堡！',
      burnt_fruit_trap: (ch) => '被水果带偏啦！「' + ch + '」说的是前面咬一口的真水果，但我们现在要猜后面「拿起苹果新__」是什么！清空重来，去找「拿起」和「新」。',
      burnt_overfill: (ch) => '多拿了一个无关词！篮子里原本对了，多塞进「' + ch + '」反而把线索搅乱了。点按钮清空重来吧！',
      burnt_wrong: (ch) => '线索不搭！「' + ch + '」跟当前问题关系不大（关注度 0%）。清空重来，顺着金色箭头去找冒火苗的字堡！',
    },
    action: {
      default: '互动（空格）',
      dumpRetry: '清空重找 (R)',
      dumpBurntGuide: '点这里清空重找！',
      pickSpark: '去捡星火',
      takeoff: '展开翅膀起飞！',
      eatToken: (ch) => '收集「' + ch + '」',
      boil: '进炉加工',
      boiling: '加工中…',
    },
    near: {
      burnt: '拿错线索了！按空格、R 或点下方按钮清空重找',
      sparkPending: '烟囱咔哒一响，一颗发光星火马上跳出来！',
      sparkLanded: '星火掉在草地上了，走过去碰一下就能点亮一扇窗',
      flyReady: '能量满格！按 空格 或 F 展开翅膀飞上云海',
      tokenGood: (ch, sign, pips, pct) => '「' + ch + '」· ' + sign + ' · 线索热度 ' + pips + '（占 ' + pct + '）',
      tokenBad: (ch, sign) => '「' + ch + '」· ' + sign + ' · 跟当前问题无关，收了会搞乱线索',
      boilerBurnt: '加工炉房 · 线索混错了，先按空格或 R 清空重找',
      boilerEmpty: '加工炉房 · 线索篮还是空的，先去收集冒火苗的字堡',
      boilerMissing: (names) => '加工炉房 · 还差线索：' + names,
      boilerReady: '加工炉房 · 线索齐啦，按 空格 开始加工盖楼！',
      openMissing: (names) => '还差线索：' + names + '，跟着金箭头去找冒火苗的字堡',
      openReady: '线索收齐啦！回到中间的加工炉房，靠近后按 空格 盖楼',
      takeoff: '能量满格！翅膀展开，飞向云海！',
    },
    coach: {
      startLayer1: ({ text }) => text || '顺着地面金色箭头走到冒火苗的字堡旁，点下方按钮收集线索！',
      guideStep1: ({ ch }) => '第 1 步：跟着金色箭头走到【' + ch + '】旁，点橙色按钮收进篮子！',
      guideBoiler: () => '线索收齐啦！顺着金箭头走回中间【加工炉房】，点橙色按钮盖新楼！',
      guideSparkLanded: () => '发光星火掉到草地上了！走过去碰一下，就能点亮一扇窗！',
      nudgeFirst: ({ text }) => text || '顺着地面金色箭头走到冒火苗的字堡旁，点下方按钮收集线索！',
      sparkPending: () => '星火马上从烟囱跳出来，稍等一秒！',
      sparkLanded: () => '发光星火掉到草地上了！走过去碰一下，就能点亮一扇窗！',
      burntAction: () => '拿错线索啦！点下方橙色按钮或按 R 清空重来。',
      burntCustom: ({ text }) => text,
      missingOpen: ({ names }) => '还差线索：' + names + '，跟着金色箭头去找冒火苗的字堡。',
      readyBoilOpen: () => '线索收齐啦！顺着金箭头走回中间【加工炉房】，点橙色按钮盖新楼！',
      goFindScent: () => '看看任务卡的问题，跟着金色箭头走到冒火苗的字堡旁，点橙色按钮收集！',
      readyFlyPrompt: () => '按 空格、F 或点橙色按钮展开翅膀起飞！',
      burntEat: ({ ch }) => '拿错啦！「' + ch + '」跟这个问题无关，线索混乱了。点橙色按钮或按 R 清空重找！',
      eatComplete: ({ summary }) => '收齐线索（' + summary + '）！走回中间【加工炉房】，点橙色按钮盖楼！',
      eatPartial: ({ ch, pct, names }) => '收到了「' + ch + '」（占 ' + pct + '）！顺着金箭头继续找：' + names + '。',
      resetFlight: () => '回到云海起点！← → 转向，↑ ↓ 升降，对准火苗最亮的星环飞过去。',
      resetEmpty: () => '篮子本来就是空的，跟着金色箭头去找冒火苗的字堡吧。',
      resetDone: () => '篮子清空啦！顺着金色箭头重新去找冒火苗的字堡。',
      boilBurnt: () => '线索混错了！先点橙色按钮或按 R 清空，再重新收集。',
      boilEmpty: () => '篮子还是空的！先跟着金箭头去收集冒火苗的字堡。',
      boilLeak: ({ names }) => '还没找齐！篮子里还缺：' + names + '。只看最近的词容易漏掉关键信息！',
      boilStart: ({ boilLine }) => boilLine,
      floorDone: ({ idx }) => '第 ' + idx + ' 层盖好啦！旧楼原样留着、钢梁直通楼顶，越想越不会忘掉开头（这就是残差连接）！',
      sparkDropped: () => '烟囱跳出一颗发光星火！走过去碰一下就能点亮一扇窗。',
      sparkAllReady: () => '3 颗星火全集齐，能量满格！点橙色按钮或按 空格/F 展翅飞上云海！',
      sparkCollected: ({ sparks, nextLayer, ch }) => ch
        ? ('拿到星火！点亮第 ' + sparks + ' 扇窗。第 ' + nextLayer + ' 层跟着金箭头去找【' + ch + '】！')
        : ('拿到星火！点亮了第 ' + sparks + ' 扇窗，继续盖第 ' + nextLayer + ' 层吧！'),
      wingFail: ({ left }) => '还差 ' + left + ' 颗星火能量才够起飞。先去收集线索盖楼吧！',
      takeoffStart: () => '能量满格！展开帆布双翼，冲上云海！',
      cruiseStart: () => '来到云海啦！← → 转向，↑ ↓ 升降，右侧可调炉温，飞过火苗最亮的星环！',
      cruiseStartHot: () => '小心！炉温飙到 1.8，三个星环都一样亮，AI 要胡说八道了！先把炉温拉回 0.7 或 0.1！',
      cruiseCooled: ({ temp }) => '炉温降到 T=' + temp + ' 啦！离谱词暗下去了，最合理的星环亮起来了，飞过去！',
      posScrambledOn: () => '门牌号撕掉啦！字堡全都变成问号乱晃：没了顺序编号，模型分不清哪句话在前哪句在后！',
      posScrambledOff: () => '1 到 6 号门牌恢复啦！每个词回到正确位置，意思瞬间清楚。',
      ringSpark1: ({ ch, pct }) => '猜中啦！「' + ch + '」火苗最亮（' + pct + '），立刻拼回句尾，点亮第 4 扇窗！',
      ringSpark2: ({ ch, pct }) => '火苗最亮代表概率最高（' + pct + '）。下一个词锁定「' + ch + '」！',
      ringWrong: ({ ch, pct }) => '选偏啦！「' + ch + '」只有 ' + pct + ' 把握，不是最合理的那一个。回起点再试一次！',
      ringHallucinationHot: ({ ch, pct, temp }) => '触发 AI 幻觉啦！炉温太高（T=' + temp + '）把离谱词「' + ch + '」抬到了 ' + pct + '。先把炉温调回 0.7 或 0.1 再飞！',
      ringRetry: () => '再来一次：调稳炉温，瞄准火苗最亮的星环，← → 转向，↑ ↓ 升降。',
      ringMiss: () => '飞偏了，没穿过任何星环！回起点重新瞄准火苗最亮的那个。',
    },
    intro: {
      kicker: 'ArkheCamp 沉浸游戏化学习 · Three.js 原创 3D · v3.1',
      t1: '星火字堡',
      t2: '移动炉心城堡',
      taglineHtml: 'AI 聊天其实是在玩「猜下一个词」的接力游戏。开着这座 3D 童话城堡，不用背公式、不用写代码，3 步亲手演一遍大模型是怎么想通一句话的！',
      doneBadge: '✓ 已通关',
      how: [
        {
          keysHtml: '<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd><span class="or">/</span><kbd>点地面</kbd>',
          descHtml: '移动城堡；按住画面拖动可<strong>自由转视角</strong>，滚轮缩放，<kbd>V</kbd> 键切视角',
        },
        {
          keysHtml: '<kbd>空格</kbd><span class="or">/</span><kbd>E</kbd>',
          descHtml: '靠近字堡<strong>收集线索</strong> · 回炉房<strong>盖楼</strong> · 满星火<strong>起飞</strong>',
        },
        {
          keysHtml: '<kbd>R</kbd><kbd>M</kbd><kbd>?</kbd>',
          descHtml: '<kbd>R</kbd> 清空重找 · <kbd>M</kbd> 静音 · <kbd>?</kbd> 玩法帮助 · 顶栏随时进 8 站图鉴',
        },
        {
          keysHtml: '<kbd>←</kbd><kbd>→</kbd><span class="or">转向</span><kbd>↑</kbd><kbd>↓</kbd><span class="or">升降</span>',
          descHtml: '云海选词：拖动炉温滑杆看概率变化，飞过最合理的星环',
        },
      ],
      howTouch: [
        {
          keysHtml: '<kbd>左下摇杆</kbd><span class="or">/</span><kbd>滑屏转视角</kbd>',
          descHtml: '推摇杆走动（或轻点地面），拖动空白处可自由转视角',
        },
        {
          keysHtml: '<kbd>右下按钮</kbd>',
          descHtml: '靠近字堡<strong>收集</strong> · 回炉房<strong>盖楼</strong> · 满星火<strong>起飞</strong>',
        },
      ],
      storyline: '第 1 幕看懂大模型思考全流程 → 第 2 幕破解真假苹果与语序秘密 → 第 3 幕亲手调温度治好 AI 胡说八道 → 8 站小实验随时动手玩。',
      startBtn: '出发！',
      tourBtn: '先看 1 分钟故事',
      codexBtn: '8 站小实验',
      langBtn: 'EN',
      footnote: '电脑与手机均可畅玩 · 3 幕故事 + 8 站实验 · 单文件离线可玩',
    },
    onboarding: {
      kicker: (cur, total) => '1 分钟看懂玩法与原理 · ' + cur + ' / ' + total,
      dotAria: (n) => '第 ' + n + ' 页',
      skipBtn: '跳过直接玩',
      prevBtn: '← 上一页',
      nextBtn: '下一页 →',
      startBtn: '开始冒险！',
      slides: [
        {
          title: 'AI 聊天其实在玩什么游戏？',
          body: '大模型并不像书本那样背现成答案，而是在玩「猜下一个词」的接力游戏。每想出一个新词，它都要回头读一遍前面所有话，挑出最搭的那一个，再接着往下猜。',
          art: {
            t0: '城堡', t1: '饿了', t2: '它想吃', qm: '[ ? ]',
            flowLbl: '读前文',
            castleLbl: '炉心城堡',
            winWord: '星火', winPct: '62%',
            alt1: '泥巴 24%', alt2: '齿轮 14%',
          },
        },
        {
          title: '城堡里 4 个机关 = 大模型 4 大核心',
          body: '不用背英文缩写！你在草地上看到的 4 样东西，刚好对应大模型思考的 4 个步骤：',
          cards: [
            {
              icon: 'tokens',
              title: '字堡和门牌号',
              term: '拆词与位置顺序',
              desc: '把一句话切成小块变成小屋，挂上 1 到 6 号门牌记住谁在前谁在后。',
            },
            {
              icon: 'attention',
              title: '头顶的金色火苗',
              term: '自注意力（抓重点）',
              desc: '跟当前问题关系越近的词，头顶金火苗越旺，代表模型越关注它。',
            },
            {
              icon: 'boiler',
              title: '加工炉与外露钢梁',
              term: '加工层与残差保底',
              desc: '进炉房整理线索盖新楼，外露钢梁留住老楼记忆，越想越不丢开头。',
            },
            {
              icon: 'temp',
              title: '云海星环与炉温',
              term: '概率打分与温度',
              desc: '每个候选词都有得分，火苗越亮越可能被选中；炉温太高就会胡说八道。',
            },
          ],
        },
        {
          title: '怎么玩？超简单，只要 3 步！',
          bodyDesktop: '按 WASD/方向键或点地面移动，按住画面拖动还能自由转视角，按空格键互动：',
          bodyTouch: '左手推左下摇杆走路，划动屏幕空白处可转视角，右手点右下橙色大按钮互动：',
          steps: [
            {
              title: '跟着金箭头收线索',
              desc: '看任务卡的小问题，顺着地上金色箭头走到冒火苗的字堡旁，按「收集」。',
              descTouch: '看顶部的小问题，顺着地上金色箭头走到冒火苗的字堡旁，点右下橙色按钮收集。',
            },
            {
              title: '回中间炉房盖楼捡星火',
              desc: '线索收齐后走回中间加工炉房按「进炉加工」，盖起新楼层并捡起掉在地上的星火（共 3 层）。',
              descTouch: '收齐后回中间加工炉房点按钮盖楼，再走过去碰一下落地的金色星火（共 3 层）。',
            },
            {
              title: '展翅飞上云海选答案',
              desc: '集齐 3 颗星火就起飞！调好炉温滑杆，飞过火苗最亮的那座星环就过关啦！',
              descTouch: '集齐 3 颗星火点按钮起飞！调稳炉温条，飞过火苗最亮的星环就过关啦！',
            },
          ],
        },
      ],
    },
    help: {
      kicker: '玩法与原理小抄',
      title: '3 步轻松玩懂大模型',
      tourBtn: '重看 1 分钟故事',
      closeBtn: '继续玩 (ESC)',
      steps: [
        { num: '1', title: '看火苗收线索（自注意力）', desc: '看任务卡问了什么，顺着地面金色箭头走到头顶冒火苗的字堡旁，按空格或橙色按钮收集。' },
        { num: '2', title: '回炉房盖楼捡星火（FFN + 残差）', desc: '收齐线索后回中央加工炉房盖一层新楼，再捡起烟囱跳出的星火点亮窗户，重复 3 次。' },
        { num: '3', title: '调温度穿星环（概率 + 接力）', desc: '集满 3 颗星火起飞，拖动炉温滑杆看看分数怎么变，穿过最亮星环猜出下一个词。' },
      ],
      controlsTitle: '操作与视角调整',
      controls: [
        { keys: 'WASD / 方向键 / 摇杆 / 点地面', desc: '驾驶城堡四处走动，触屏用左下摇杆或轻点草地' },
        { keys: '拖动画面 / 滚轮 / 双指 / V 键', desc: '自由旋转和拉近拉远视角；按 V 键或点「视角」在跟随/俯瞰/近景间切换' },
        { keys: '空格 / E / 橙色按钮', desc: '收集字堡、进炉房盖楼、拿错时清空、满 3 颗星火起飞' },
        { keys: 'R / F', desc: 'R 清空线索篮或重飞；F 集满星火直接起飞' },
        { keys: '飞行：← → 转向 · ↑ ↓ 升降', desc: '拖动炉温滑杆实时改概率；触屏可划屏或按角落方向键' },
        { keys: '? / ☰ 菜单 / 图鉴 / EN', desc: '手机点右上 ☰ 展开全部工具；随时进 8 站图鉴、开专业术语或切英文' },
      ],
      mapTitle: '游戏里藏着的 6 个大模型真相',
      live: {
        intro: '下一步：选好想玩的章节，点「出发！」就可以开着城堡出发了。',
        tokenize: '下一步：看看句子怎么被拆成 6 座小字堡，点「摆好字堡，出发！」或按空格开玩。',
        burnt: '下一步：刚才多收了无关词！关掉窗口后按空格或 R 清空，再跟着金箭头找冒火苗的字堡。',
        sparkPending: '下一步：新楼层盖好啦，等一秒钟烟囱就会跳出一颗发光星火！',
        sparkLanded: '下一步：草地上落着一颗发光星火！开城堡走过去碰一下，就能点亮一扇窗。',
        readyFly: '下一步：3 层楼和 3 颗星火都齐啦！按空格、F 或点橙色按钮展翅飞上云海！',
        bowlReady: '下一步：这一层的线索全找齐啦！走回广场中央的加工炉房，按空格盖新楼。',
        bowlMissing: (names) => '下一步：还差线索 ' + names + '，跟着地上金色箭头去找冒火苗的字堡。',
        groundLayer: (idx, headName, question) => '下一步：第 ' + idx + ' 层（' + headName + '）在问「' + question + '」。跟着金箭头去找头顶冒火苗的字堡！',
        boiling: '下一步：加工炉正在整理刚收来的线索，马上盖起新楼层！',
        flyingTakeoff: '下一步：帆布双翼正在带城堡冲上云海，前面就是三个候选词星环！',
        flyingCruise: (ch, pct, isHot) => isHot
          ? '下一步：现在炉温太高，大家分差被拉平了！先把炉温拉低到 0.7 或 0.1，再飞过「' + ch + '」！'
          : '下一步：正在云海飞行！调整方向，飞过火苗最亮（' + pct + '）的「' + ch + '」星环！',
        flyingResult: '下一步：马上揭晓选词结果！',
        finale: '下一步：4 扇窗全亮啦！可以点接力按钮看 AI 怎么继续往下写，或者挑战下一幕和 8 站小实验。',
      },
    },
    recap: [
      { title: '1. 拆词与编号（Token）', desc: '先把整句话切成小词块并编号，变成草地上可计算的 6 座字堡' },
      { title: '2. 意思地图与门牌号', desc: '相近词在地图上住得近，1 到 6 号门牌牢牢记住先后顺序' },
      { title: '3. 不偷看 + 抓重点', desc: '只能看前面已说的话，按相关度挑出最关键的线索，分清一词多义' },
      { title: '4. 加工炉 + 残差钢梁', desc: '每个词独自消化线索盖新楼，外露钢梁守住旧记忆不丢开头' },
      { title: '5. 炉温决定稳还是疯', desc: '低温稳妥锁第一名，温度太高会把离谱词也炒亮，引发 AI 胡说八道' },
      { title: '6. 自回归接力写长文', desc: '猜出的新词贴回句子末尾，再跑一遍整座城堡继续猜下一个词' },
    ],
    finale: {
      kicker: '极光终章',
      title: '新句子接上啦！',
      relayTitle: '大模型怎么写出整篇话？点击看「接力造句」',
      relayNextBtn: '接力猜下一个词 →',
      relayResetBtn: '重看一遍接力',
      relayStepText: (step, added) => step === 0
        ? '刚才猜中的词已经拼到了句尾。点右边按钮，看看它怎么加入队伍继续往下写：'
        : '第 +' + step + ' 步接力：刚猜出的「' + added + '」站到队尾，城堡再重新算一遍下一个词！',
      nextChapterBtn: (num, name) => '玩第 ' + num + ' 幕：' + name + ' →',
      openCodexFinaleBtn: (n) => '玩 8 站互动小实验 (' + n + '/8)',
      note: '小补充：真实大模型每次会同时用几十个视角思考、叠上几十层楼。这里把它做成 3 幕冒险和 8 个小实验，让你不用背代码也能亲手看清核心原理。',
      replayBtn: '再玩一次本幕',
    },
    codex: {
      kicker: '8 站动手小实验 · 无需写代码',
      title: '星火炉匠原理图鉴',
      progress: (n) => '已点亮 ' + n + '/8 枚小炉匠徽章',
      closeBtn: '回城堡继续玩 (ESC)',
      metaphorLabel: '大白话理解',
      formulaLabel: '进阶公式（选看）',
      labLabel: '亲手试一下（点一次就能点亮徽章）',
      takeawayLabel: '记住这一句就够了',
      masteredTag: '已点亮',
      stations: [
        {
          shortName: '1. 拆词',
          title: '第 1 站：为什么要先拆词？（Token）',
          proTerm: 'Tokenization (BPE / Subword)',
          kidMetaphor: '电脑不认得整段文章，就像拼乐高前要拆成一块块零件，每个小词块领一个数字编号。',
          proFormula: 'Text -> Subword Tokens [t_1, ..., t_n] -> Token IDs in Vocabulary (V ≈ 50k..150k)',
          takeaway: 'AI 计费和算长度都不是按“字数”，而是按拆出来的「词块（Token）」数量，中英文拆法不一样。',
          lab: {
            placeholder: '输入你的名字或一句话试试…',
            defaultText: '城堡饿了，想吃 Starlight!',
            presets: ['城堡饿了，想吃 Starlight!', '咬一口红苹果，拿起 Apple Phone!'],
            statTotal: (n) => '一共拆成：' + n + ' 块',
            statZh: (n) => '中文词块：' + n,
            statEn: (n) => '英文/符号块：' + n,
          },
        },
        {
          shortName: '2. 意思地图',
          title: '第 2 站：AI 怎么知道词的意思？（词向量）',
          proTerm: 'Embeddings & Cosine Similarity',
          kidMetaphor: 'AI 心里有一张超级大地图：意思接近的词（比如红苹果和果汁、手机和电脑）就住在相邻的小区里。',
          proFormula: 'e_i = E[token_id] ∈ R^d,   cos(a, b) = (a · b) / (||a|| ||b||)',
          takeaway: '把每个词变成地图上的坐标点，电脑只要量一量距离，就知道哪两个词关系最铁。',
          lab: {
            prompt: '点一下地图里任意词语，看看谁是它最亲近的 2 位邻居：',
            neighborsTitle: '住得最近的 2 位邻居',
            nodes: {
              castle: '城堡', king: '国王', apple: '红苹果', juice: '果汁',
              phone: '手机', laptop: '电脑', moon: '月球', earth: '地球',
            },
          },
        },
        {
          shortName: '3. 顺序门牌',
          title: '第 3 站：为什么要挂门牌号？（位置编码）',
          proTerm: 'Positional Encoding (Sinusoidal / RoPE)',
          kidMetaphor: '同样是「小狗、追、城堡」三个词，调换顺序故事就完全反了！门牌号帮模型牢牢记住谁在前谁在后。',
          proFormula: 'x_i = Embedding(t_i) + PE(pos=i)   or   Rotary Position Embedding (RoPE)',
          takeaway: '没有位置编码，句子就成了摇匀的词袋，AI 根本分不清「小狗追城堡」和「城堡追小狗」。',
          lab: {
            btnOn: '门牌号：开着（点一下撕掉试试）',
            btnOff: '门牌号：已撕掉（点一下恢复）',
            sentA: ['小狗', '追', '城堡'],
            sentB: ['城堡', '追', '小狗'],
            labelA: '句子 A',
            labelB: '句子 B',
            verdictOn: '顺序清清楚楚！靠门牌号，AI 一眼分清谁在追谁。',
            verdictOff: '完蛋，撞车了！撕掉门牌后，两句话在模型眼里一模一样，全是 {小狗, 追, 城堡}！',
          },
        },
        {
          shortName: '4. 抓重点',
          title: '第 4 站：怎么靠上下文猜词义？（自注意力）',
          proTerm: 'Scaled Dot-Product Self-Attention',
          kidMetaphor: '就像读文章划重点：遇到多义词「苹果」，它回头扫一眼前面所有词，给最关键的线索打最高分。',
          proFormula: 'Attention(Q, K, V) = softmax(Q K^T / √d_k) V',
          takeaway: '自注意力把 100% 精力分给最相关的上下文词，所以同一个「苹果」既能懂水果也能懂手机。',
          lab: {
            prompt: '点下面任意一个词，看看它把 100% 注意力分给了哪些线索词：',
            tokens: ['咬一口', '红苹果', '拿起', '苹果', '新'],
            sumLabel: '总注意力：100%',
          },
        },
        {
          shortName: '5. 不偷看',
          title: '第 5 站：为什么不能偷看后面？（因果遮罩）',
          proTerm: 'Causal Attention Mask (Lower-Triangular)',
          kidMetaphor: '写作文猜下一个词时，后面的字还没出生呢！迷雾墙把还没写到的词全挡住，只允许回头看。',
          proFormula: 'Mask_{ij} = 0 (j <= i),  -∞ (j > i)  ->  softmax(-∞) = 0',
          takeaway: '因果遮罩保证 AI 只能老老实实「从左往右」往下推理，不能靠偷看答案作弊。',
          lab: {
            sliderLabel: (step) => '正在想第 ' + step + ' 个词',
            tokens: ['城堡', '饿', '了', '它', '想', '吃'],
            visLabel: '✓ 能看到',
            curLabel: '▲ 正在算',
            maskLabel: '遮住不看',
          },
        },
        {
          shortName: '6. 炉子与钢梁',
          title: '第 6 站：为什么叠几十层也不忘开头？（残差）',
          proTerm: 'Position-wise FFN & Residual Stream (+x)',
          kidMetaphor: '每盖一层新楼都会加工一遍信息；要是没有外露钢梁（+x）把老内容直接送上来，传十几层就全模糊了。',
          proFormula: 'h_{l+1} = h_l + FFN(LayerNorm(h_l))',
          takeaway: '加工炉（FFN）负责加深理解，残差钢梁（+x）负责保留记忆，两者搭档才能盖起百层大模型。',
          lab: {
            depthLabel: (d) => '楼层高度：' + d + ' 层',
            btnOn: '残差钢梁 +x：已装上',
            btnOff: '残差钢梁 +x：已拆掉',
            meterLabel: '开头原意清晰度',
            sharpWord: '城堡（依然清楚）',
            fadeWord: '???（快忘光了）',
          },
        },
        {
          shortName: '7. 温度与幻觉',
          title: '第 7 站：AI 为什么有时会胡说八道？（温度）',
          proTerm: 'Temperature Scaling & Nucleus (Top-p) Sampling',
          kidMetaphor: '炉温 T 就像大厨手里的火候：小火稳稳选最高分，大火把冷门词全炒热，Top-p 则像筛子把太离谱的词提前滤掉。',
          proFormula: 'P(w_i) = exp(z_i / T) / Σ_j exp(z_j / T),   keep smallest set with Σ P >= p',
          takeaway: '写代码算数学适合低温（求准），写故事适合中温（求活），温度过高就容易冒出离谱幻觉。',
          lab: {
            tempLabel: (t) => '炉温 T = ' + t,
            topPLabel: (p) => 'Top-p 过滤线 = ' + p,
            sampleBtn: '抽 1 个词看看',
            historyLabel: '抽到的词：',
            historyEmpty: '多点几次左边按钮，感受低温稳、高温飘的区别！',
            cutOffTag: '已滤掉',
            candidates: {
              earth: '地球', stars: '星星', rocket: '飞船', whale: '鲸鱼', pizza: '披萨',
            },
          },
        },
        {
          shortName: '8. 接力写长文',
          title: '第 8 站：AI 怎么写出几百字长回复？（自回归）',
          proTerm: 'Autoregressive Decoding Loop',
          kidMetaphor: '其实就像接龙游戏：刚猜出 1 个词，立刻把它放回句子末尾当新线索，整座城堡再跑一遍猜下一个！',
          proFormula: 'P(x_1, ..., x_T) = Π_{t=1..T} P(x_t | x_<t)',
          takeaway: '不管 AI 写了多长的文章，底层都是「猜一个词 → 接回末尾 → 再猜下一个」不断循环。',
          lab: {
            stepBtn: '接力猜下一个词 →',
            doneBtn: '整句话接龙完成 ✓',
            resetBtn: '重新接龙',
            stepCount: (cur, total) => '已接力 ' + cur + '/' + total + ' 个词',
            nextPreview: (w, p) => '这一轮最可能接：「' + w + '」(' + p + '%)',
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
    fatalWebgl: '当前浏览器未能开启 WebGL，3D 画面暂时无法显示。请换用最新版 Chrome、Edge 或 Safari 打开。',
  },

  en: {
    htmlLang: 'en',
    docTitle: 'Spark Hearth: Moving Word-Castle',
    stageAria: '3D Game Viewport',
    wishAria: 'Current Quest Card',
    finaleAria: 'Aurora Finale',
    touchFlightAria: 'Touch Flight Controls',
    tempPanelAria: 'Cloud-Sea Temperature Slider',
    tokenizeAria: 'Tokenization Intro Card',
    codexAria: '8-Station Interactive LLM Labs',
    touchTurnLeft: 'Turn Left',
    touchTurnRight: 'Turn Right',
    touchClimb: 'Climb',
    touchDive: 'Dive',
    comma: ',',
    period: '.',
    qMark: '?',
    starToken: 'Sparks',
    boiler: {
      title: 'Refining Furnace',
      subtitle: 'Process Clues · FFN',
      proSubtitle: 'FFN · W2·GELU(W1·x)',
    },
    chapters: [
      {
        id: 'ch1',
        badge: 'Ch 1/3',
        pickerNum: 'Ch 1',
        shortTitle: 'Hungry Castle',
        title: 'The Hungry Castle',
        subtitle: 'Split Words · Clues · Next Word',
        rawSentence: 'Castle is hungry now, it wants to eat',
        sentenceAria: 'Sentence: Castle is hungry now, it wants to eat ?',
        starToken: 'Sparks',
        causalMaskLabel: 'Future Fog Wall · No Peeking Ahead',
        tokens: {
          castle: { char: 'Castle',    sign: 'I am the main hero' },
          e:      { char: 'is hungry', sign: 'Tummy rumbling' },
          le:     { char: 'now',       sign: 'Small helper word' },
          ta:     { char: 'it',        sign: 'Points to the Castle' },
          xiang:  { char: 'wants',     sign: 'Craving something' },
          chi:    { char: 'to eat',    sign: 'Ready for a meal' },
        },
        rings: {
          gear:  { char: 'Gear' },
          mud:   { char: 'Mud' },
          spark: { char: 'Sparks' },
        },
        layers: [
          {
            name: 'Find Subject',
            proName: 'Head 1 · Reference (α_ij)',
            short: 'Sub',
            question: 'Who does "it" point to?',
            hint: 'Walk to the Word-Castle with 3 golden flames',
            boilLine: 'Furnace active! Each word processes the clues on its own to form a deeper meaning (that is FFN).',
          },
          {
            name: 'Find Action',
            proName: 'Head 2 · Action (Q·K^T)',
            short: 'Act',
            question: 'Who wants something to eat?',
            hint: 'Collect both Word-Castles glowing with golden flames',
            boilLine: 'Furnace active! Each word refines its clues separately before stacking Layer 2 (FFN).',
          },
          {
            name: 'Find Reason',
            proName: 'Head 3 · Intent (Softmax·V)',
            short: 'Why',
            question: 'Why does it want to eat?',
            hint: 'Collect both glowing Word-Castles into your basket',
            boilLine: 'Furnace active! All 3 layers of meaning are ready to predict the final word!',
          },
        ],
        finaleSentenceHtml: 'Castle is hungry now, it wants to eat <em>Sparks</em>.',
        finaleLeadHtml: 'You stacked 3 floors, lit all 4 windows, and picked the most sensible next word in the Cloud Sea.<br>Step by step, you just played through how an AI language model understands a sentence:',
        relayPrefix: ['Castle', 'is hungry', 'now', ',', 'it', 'wants', 'to eat'],
        relayWinner: 'Sparks',
        relayNext: ['so', 'its hearth', 'glows'],
        startCoach: 'Follow the golden floor arrows to "Castle" and press the orange button to collect it!',
      },
      {
        id: 'ch2',
        badge: 'Ch 2/3',
        pickerNum: 'Ch 2',
        shortTitle: 'Two Apples',
        title: 'The Two-Apples Mystery',
        subtitle: 'Context · Word Order · No Peeking',
        rawSentence: 'Bite red apple so sweet, pick up Apple new',
        sentenceAria: 'Sentence: Bite red apple so sweet, pick up Apple new ?',
        starToken: 'Phone',
        causalMaskLabel: 'Future Fog Wall · No Peeking Ahead',
        tokens: {
          castle: { char: 'Bite',      sign: 'Eating fruit' },
          e:      { char: 'red apple', sign: 'Sweet red fruit' },
          le:     { char: 'so sweet',  sign: 'Juicy taste' },
          ta:     { char: 'pick up',   sign: 'Grabbing a device' },
          xiang:  { char: 'Apple',     sign: 'Fruit or tech brand?' },
          chi:    { char: 'new',       sign: 'Brand new model' },
        },
        rings: {
          gear:  { char: 'Core' },
          mud:   { char: 'Juice' },
          spark: { char: 'Phone' },
        },
        layers: [
          {
            name: 'Check Meaning',
            proName: 'Head 1 · Polysemy',
            short: 'Sns',
            question: 'Is the 2nd "Apple" fruit or tech?',
            hint: 'Collect the 2 glowing clues; ignore the earlier fruit',
            boilLine: 'Clues sorted! The first apple is fruit, while "pick up Apple" points to a gadget (FFN).',
          },
          {
            name: 'Check Clues',
            proName: 'Head 2 · Context Clue',
            short: 'Clu',
            question: 'What kind of new item is picked up?',
            hint: 'Collect both glowing Word-Castles',
            boilLine: 'The furnace blends "pick up" and "new" on its own, pointing straight to a device.',
          },
          {
            name: 'Skip Fruit',
            proName: 'Head 3 · Disambiguate',
            short: 'Ctx',
            question: 'Skip the orchard fruit and lock the gadget!',
            hint: 'Collect the glowing "Apple" and "new" cottages',
            boilLine: 'All 3 layers done! Context clearly separated the tech brand from the fruit.',
          },
        ],
        finaleSentenceHtml: 'Bite red apple so sweet, pick up Apple new <em>Phone</em>.',
        finaleLeadHtml: 'Same word "Apple", completely different meaning! By focusing on nearby clues, you dodged the fruit trap and picked "Phone".<br>That is how Self-Attention solves double meanings while House #s protect word order:',
        relayPrefix: ['Bite', 'red apple', 'so sweet', ',', 'pick up', 'Apple', 'new'],
        relayWinner: 'Phone',
        relayNext: ['and', 'snap', 'sunset'],
        startCoach: 'Look closely at the 2nd "Apple"! Follow the golden arrows to "pick up" and "Apple".',
      },
      {
        id: 'ch3',
        badge: 'Ch 3/3',
        pickerNum: 'Ch 3',
        shortTitle: 'Runaway Heat',
        title: 'Runaway Furnace & Word Relay',
        subtitle: 'Temperature · Hallucinations · Relay',
        rawSentence: 'Astronaut lands on the Moon, looks up at the blue',
        sentenceAria: 'Sentence: Astronaut lands on the Moon, looks up at the blue ?',
        starToken: 'Earth',
        causalMaskLabel: 'Future Fog Wall · No Peeking Ahead',
        tokens: {
          castle: { char: 'Astronaut', sign: 'Space explorer' },
          e:      { char: 'lands on',  sign: 'Steps onto the ground' },
          le:     { char: 'the Moon',  sign: 'Standing on the Moon' },
          ta:     { char: 'looks up',  sign: 'Gazing into space' },
          xiang:  { char: 'at the',    sign: 'Pointing to an orb' },
          chi:    { char: 'blue',      sign: 'Bright blue planet' },
        },
        rings: {
          gear:  { char: 'Pizza' },
          mud:   { char: 'Whale' },
          spark: { char: 'Earth' },
        },
        layers: [
          {
            name: 'Find Place',
            proName: 'Head 1 · Spatial',
            short: 'Loc',
            question: 'Where is the astronaut standing?',
            hint: 'Collect the glowing "the Moon" and "Astronaut"',
            boilLine: 'Location locked! The story happens right on the Moon (FFN).',
          },
          {
            name: 'Find Gaze',
            proName: 'Head 2 · Gaze',
            short: 'Gaz',
            question: 'Which way is the astronaut looking?',
            hint: 'Collect the glowing "looks up" and "at the"',
            boilLine: 'Viewpoint processed! Looking up from the Moon into deep space.',
          },
          {
            name: 'Find Color',
            proName: 'Head 3 · Feature',
            short: 'Blu',
            question: 'What bright blue world shines in the lunar sky?',
            hint: 'Collect both glowing "the Moon" and "blue"',
            boilLine: 'All 3 layers ready! Watch out in the clouds: Temperature starts overheated at 1.8!',
          },
        ],
        finaleSentenceHtml: 'Astronaut lands on the Moon, looks up at the blue <em>Earth</em>.',
        finaleLeadHtml: 'You cooled the overheated Temperature slider, avoided wild guesses like Pizza and Whale, and locked onto "Earth".<br>You have now walked through every key step of an AI language model:',
        relayPrefix: ['Astronaut', 'lands on', 'the Moon', ',', 'looks up', 'at the', 'blue'],
        relayWinner: 'Earth',
        relayNext: ['glowing', 'in', 'space'],
        startCoach: 'Space mission live! Follow the golden arrows to "the Moon" and "Astronaut".',
      },
    ],
    tokens: {
      castle: { char: 'Castle',    sign: 'I am the main hero' },
      e:      { char: 'is hungry', sign: 'Tummy rumbling' },
      le:     { char: 'now',       sign: 'Small helper word' },
      ta:     { char: 'it',        sign: 'Points to the Castle' },
      xiang:  { char: 'wants',     sign: 'Craving something' },
      chi:    { char: 'to eat',    sign: 'Ready for a meal' },
    },
    rings: {
      gear:  { char: 'Gear',   pct: '14%' },
      mud:   { char: 'Mud',    pct: '24%' },
      spark: { char: 'Sparks', pct: '62%' },
    },
    layers: [
      { name: 'Find Subject', short: 'Sub', question: 'Who does "it" point to?', hint: 'Walk to the Word-Castle with 3 golden flames', boilLine: 'Furnace active! Each word processes the clues on its own to form a deeper meaning (that is FFN).' },
      { name: 'Find Action', short: 'Act', question: 'Who wants something to eat?', hint: 'Collect both Word-Castles glowing with golden flames', boilLine: 'Furnace active! Each word refines its clues separately before stacking Layer 2 (FFN).' },
      { name: 'Find Reason', short: 'Why', question: 'Why does it want to eat?', hint: 'Collect both glowing Word-Castles into your basket', boilLine: 'Furnace active! All 3 layers of meaning are ready to predict the final word!' },
    ],
    hud: {
      sparkLabel: 'Sparks',
      windowLabel: 'Windows',
      mobileMenuAria: 'Open menu',
      mobileMenuCloseAria: 'Close menu',
      wishExpandAria: 'Expand quest card',
      wishCollapseAria: 'Collapse quest card',
      joystickAria: 'Movement joystick',
      miniEmpty: 'Empty',
      miniBurnt: 'Wrong',
      miniSpark: 'Spark',
      miniFly: 'Fly!',
      miniBoiling: 'Refining',
      miniReady: 'Furnace',
      langBtn: '中文',
      langBtnAria: 'Switch to Chinese',
      helpBtn: '? Guide',
      helpBtnAria: 'Open play guide',
      muteOn: 'Audio: On',
      muteOff: 'Audio: Muted',
      restartBtn: 'Restart',
      camModes: ['Follow', 'Overview', 'Cinema'],
      camBtn: (idx) => 'View: ' + (['Follow', 'Overview', 'Cinema'][idx] || 'Follow'),
      camAria: 'Switch camera view (V)',
      camOrbitHint: 'Drag sky or ground to orbit · Scroll or pinch to zoom',
      codexBtn: (n) => 'Labs ' + n + '/8',
      codexBtnAria: 'Open 8-Station Interactive LLM Labs',
      proModeBtn: 'Pro Terms',
      proModeOn: 'Pro: ON',
      proModeAria: 'Show or hide technical formulas',
      chapterBtnAria: 'Switch chapter',
      bowlTitle: 'Clue Basket',
      resetBtn: 'Clear (R)',
      posOffBtn: 'Remove House #s',
      posOnBtn: 'Restore House #s (1-6)',
      flightHint: '← → Turn · ↑ ↓ Climb/Dive · Drag to orbit · Adjust Temperature on right',
      floorTag: (idx, name) => 'Layer ' + idx + ' · ' + name,
      floorBuilt: (idx) => 'Layer ' + idx + ' Done',
      allFloorsBuilt: 'All 3 Layers Done',
      pickSparkTitle: 'Grab the Spark',
      pickSparkHint: 'A glowing Spark landed on the meadow. Walk over it to light a window',
      readyFlyTitle: 'Full Power! Ready to Fly!',
      readyFlyHint: 'Press Space, F, or the orange button to soar into the clouds',
      flightFloor: 'Cloud Sea · Pick Next Word',
      flightQuestion: 'Which word fits best next?',
      flightWishHint: 'Fly through the brightest Star Ring; drag the Temperature slider to see odds change',
      flightWishHintHot: 'Too hot! Lower the Temperature slider first so silly guesses dim down',
      bowlBoiling: 'Furnace refining clues to stack the next floor...',
      bowlBurntList: 'Wrong Clue',
      bowlBurntStatus: 'Press Space, R, or click below to clear and retry',
      bowlEmptyList: 'Empty',
      bowlEmptySpark: 'Grab the fallen Spark first',
      bowlEmptyFly: 'Full power! Ready to fly',
      bowlEmptyDefault: 'Follow golden arrows to cottages with flames',
      bowlMissing: (names) => 'Still need: ' + names,
      bowlReadyBoil: 'Clues ready! Head to the center Furnace and press Space',
    },
    tempPanel: {
      title: 'Temperature Slider',
      proTitle: 'Softmax(z / T)',
      presets: [
        { temp: 0.1, label: '0.1 Safe' },
        { temp: 0.7, label: '0.7 Balanced' },
        { temp: 1.8, label: '1.8 Wild' },
      ],
      hintCold: 'Cool & steady: puts nearly 100% weight on the safest top word.',
      hintBalanced: 'Just right: best word clearly leads while leaving a little room for creativity.',
      hintHot: 'Too hot! High heat flattens scores so silly words glow too, causing AI hallucinations. Cool it down!',
    },
    tokenizeCard: {
      kicker: 'Step 1 · Tokenization',
      title: 'First, AI Splits Sentences into Small Pieces',
      desc: 'Computers cannot read a whole paragraph at once. They slice a sentence into numbered pieces (called Tokens) and line them up as 6 cottages on the meadow.',
      goBtn: 'Place Cottages & Go!',
    },
    lessonToast: {
      tag: (n) => 'Concept Unlocked · Station ' + n + '/8',
      openCodex: 'Try Mini-Lab',
      dismiss: 'Got it',
    },
    lessons: [
      {
        station: 0,
        title: 'Splitting into Tokens',
        proTerm: 'Tokenization & Token IDs',
        body: 'Before thinking, AI slices text into small numbered pieces so math can process them.',
      },
      {
        station: 1,
        title: 'Meaning Map (Embeddings)',
        proTerm: 'Embeddings',
        body: 'Every word gets a spot on a huge meaning map where related ideas like apple and juice live next door.',
      },
      {
        station: 2,
        title: 'House #s Keep Word Order',
        proTerm: 'Positional Encoding',
        body: 'Without numbers 1 to 6, "dog chases cat" and "cat chases dog" mix into the exact same pile.',
      },
      {
        station: 3,
        title: 'Spotting Key Clues (Attention)',
        proTerm: 'Self-Attention',
        body: 'For every question, the model scores every word: stronger clues get brighter flames and more focus.',
      },
      {
        station: 4,
        title: 'No Peeking Ahead (Causal Mask)',
        proTerm: 'Causal Mask',
        body: 'The glowing fog wall hides future words not written yet, so the model predicts strictly from past clues.',
      },
      {
        station: 5,
        title: 'Furnace + Steel Memory Beams',
        proTerm: 'FFN & Residual (+x)',
        body: 'The Furnace refines each word on its own (FFN), while steel beams carry early meaning straight up (+x).',
      },
      {
        station: 6,
        title: 'Temperature Controls Risk',
        proTerm: 'Temperature & Softmax',
        body: 'Low heat stays accurate; too much heat lifts wild guesses and causes AI hallucinations.',
      },
      {
        station: 7,
        title: 'Long Replies Work Like a Relay',
        proTerm: 'Autoregressive Loop',
        body: 'AI writes one token at a time: attach the winning word to the end, then run the castle again.',
      },
    ],
    diagnostics: {
      burnt_filler: (ch) => 'Oops! "' + ch + '" is just a minor word here (0% focus). Clear your basket and follow the golden arrows to glowing flames!',
      burnt_fruit_trap: (ch) => 'Fruit trap! "' + ch + '" belongs to the first apple you ate, not "pick up Apple new __". Clear and grab "pick up" and "new"!',
      burnt_overfill: (ch) => 'Too many extra words! Adding unrelated "' + ch + '" muddled your clues. Clear your basket and retry!',
      burnt_wrong: (ch) => 'Wrong clue! "' + ch + '" does not help answer this question (0% focus). Clear and follow the golden arrows!',
    },
    action: {
      default: 'Interact (Space)',
      dumpRetry: 'Clear Basket (R)',
      dumpBurntGuide: 'Tap to Clear Basket!',
      pickSpark: 'Pick Up Spark',
      takeoff: 'Unfold Wings & Fly!',
      eatToken: (ch) => 'Collect "' + ch + '"',
      boil: 'Refine in Furnace',
      boiling: 'Refining...',
    },
    near: {
      burnt: 'Wrong clue! Press Space, R, or tap below to clear and retry',
      sparkPending: 'Clank! A bright Spark is hopping out of the chimney!',
      sparkLanded: 'A glowing Spark landed on the meadow. Walk over it to light a window',
      flyReady: 'Full power! Press Space or F to unfold wings and fly',
      tokenGood: (ch, sign, pips, pct) => '"' + ch + '" · ' + sign + ' · Clue Heat ' + pips + ' (' + pct + ')',
      tokenBad: (ch, sign) => '"' + ch + '" · ' + sign + ' · Not helpful for this question',
      boilerBurnt: 'Furnace · Clues mixed up! Press Space or R to clear first',
      boilerEmpty: 'Furnace · Basket is empty. Collect glowing cottages first',
      boilerMissing: (names) => 'Furnace · Still need ' + names,
      boilerReady: 'Furnace · All clues ready! Press Space to stack a floor!',
      openMissing: (names) => 'Still need ' + names + '. Follow golden arrows to flames',
      openReady: 'All clues gathered! Walk to the center Furnace and press Space',
      takeoff: 'Full power! Canvas wings spreading for takeoff!',
    },
    coach: {
      startLayer1: ({ text }) => text || 'Follow the golden floor arrows to a glowing cottage and press the orange button!',
      guideStep1: ({ ch }) => 'Step 1: Follow golden arrows to [' + ch + '] and tap the orange button to collect it!',
      guideBoiler: () => 'Got every clue! Follow golden arrows to the center [Furnace] and tap the orange button!',
      guideSparkLanded: () => 'A glowing Spark dropped onto the meadow! Walk over it to light a window!',
      nudgeFirst: ({ text }) => text || 'Follow the golden floor arrows to a glowing cottage and press the orange button!',
      sparkPending: () => 'A Spark is popping out of the chimney. Wait a moment!',
      sparkLanded: () => 'A glowing Spark dropped onto the meadow! Walk over it to light a window!',
      burntAction: () => 'Clues mixed up! Tap the orange button or press R to clear.',
      burntCustom: ({ text }) => text,
      missingOpen: ({ names }) => 'Still need: ' + names + '. Follow golden arrows to glowing flames.',
      readyBoilOpen: () => 'Got every clue! Follow golden arrows to the center [Furnace] and tap the orange button!',
      goFindScent: () => 'Check the quest question, follow golden arrows to a glowing cottage, and tap the orange button!',
      readyFlyPrompt: () => 'Press Space, F, or the orange button to unfold wings and fly!',
      burntEat: ({ ch }) => 'Wrong clue! "' + ch + '" does not match this question. Tap the orange button or press R to clear!',
      eatComplete: ({ summary }) => 'All clues gathered (' + summary + ')! Head to the center [Furnace] to build a floor!',
      eatPartial: ({ ch, pct, names }) => 'Collected "' + ch + '" (' + pct + ')! Follow golden arrows to find ' + names + '.',
      resetFlight: () => 'Back at cloud start! Steer with ← → and ↑ ↓ toward the brightest Star Ring.',
      resetEmpty: () => 'Your basket is already empty. Follow golden arrows to a glowing cottage!',
      resetDone: () => 'Basket cleared! Follow golden arrows to collect the right clues.',
      boilBurnt: () => 'Clues mixed up! Clear your basket with R or the orange button first.',
      boilEmpty: () => 'Basket is empty! Collect clues from glowing cottages first.',
      boilLeak: ({ names }) => 'Missing clues: ' + names + '. Checking only the nearest word misses the real meaning!',
      boilStart: ({ boilLine }) => boilLine,
      floorDone: ({ idx }) => 'Layer ' + idx + ' built! Earlier walls stay intact with steel beams carrying memory upward (Residual Connection)!',
      sparkDropped: () => 'A Spark popped from the chimney! Walk over it to light a window.',
      sparkAllReady: () => 'All 3 Sparks lit! Tap the orange button or press Space/F to fly into the clouds!',
      sparkCollected: ({ sparks, nextLayer, ch }) => ch
        ? ('Spark collected! Window ' + sparks + ' lit. For Layer ' + nextLayer + ', follow golden arrows to [' + ch + ']!')
        : ('Spark collected! Window ' + sparks + ' lit. Ready for Layer ' + nextLayer + '!'),
      wingFail: ({ left }) => 'Need ' + left + ' more Spark(s) before takeoff. Stack floors and collect Sparks first!',
      takeoffStart: () => 'Full power! Canvas wings lifting into the clouds!',
      cruiseStart: () => 'Welcome to the Cloud Sea! Steer with ← → and ↑ ↓, try the Temperature slider, and fly through the brightest ring!',
      cruiseStartHot: () => 'Watch out! Temperature is way too hot at T=1.8, making wild guesses glow too! Lower T to 0.7 or 0.1 first!',
      cruiseCooled: ({ temp }) => 'Cooled down to T=' + temp + '! Silly guesses dimmed and the best match shines bright. Fly right through!',
      posScrambledOn: () => 'House #s removed! Cottages wobble as ?: without order numbers, the model loses track of who came first!',
      posScrambledOff: () => 'House #s 1 to 6 restored! Every word returns to its exact order.',
      ringSpark1: ({ ch, pct }) => 'Bullseye! "' + ch + '" had the brightest flames (' + pct + '), joining the sentence and lighting Window 4!',
      ringSpark2: ({ ch, pct }) => 'Brightest flames = highest odds (' + pct + '). Next word chosen: "' + ch + '"!',
      ringWrong: ({ ch, pct }) => 'Not the best fit! "' + ch + '" only had ' + pct + '. Resetting flight to try again!',
      ringHallucinationHot: ({ ch, pct, temp }) => 'AI Hallucination! Overheated T=' + temp + ' boosted silly word "' + ch + '" to ' + pct + '. Lower Temperature to 0.7 or 0.1 and try again!',
      ringRetry: () => 'Try again: steady the Temperature slider, then steer toward the brightest Star Ring.',
      ringMiss: () => 'Missed all rings! Resetting flight start to line up again.',
    },
    intro: {
      kicker: 'ArkheCamp Game-Based AI Learning · Original 3D WebGL · v3.1',
      t1: 'Spark Hearth',
      t2: 'Moving Word-Castle',
      taglineHtml: 'AI chat is really a "guess the next word" relay game. Drive this 3D storybook castle with zero code or formulas and act out how an LLM thinks in 3 easy steps!',
      doneBadge: '✓ Cleared',
      how: [
        {
          keysHtml: '<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd><span class="or">/</span><kbd>Click</kbd>',
          descHtml: 'Walk castle; <strong>drag canvas to orbit camera</strong>, scroll to zoom, <kbd>V</kbd> switches views',
        },
        {
          keysHtml: '<kbd>Space</kbd><span class="or">/</span><kbd>E</kbd>',
          descHtml: '<strong>Collect</strong> glowing words · <strong>Refine</strong> at center Furnace · <strong>Fly</strong> when full',
        },
        {
          keysHtml: '<kbd>R</kbd><kbd>M</kbd><kbd>?</kbd>',
          descHtml: '<kbd>R</kbd> clear basket · <kbd>M</kbd> mute · <kbd>?</kbd> guide · open 8 interactive labs anytime',
        },
        {
          keysHtml: '<kbd>←</kbd><kbd>→</kbd><span class="or">Turn</span><kbd>↑</kbd><kbd>↓</kbd><span class="or">Climb</span>',
          descHtml: 'Cloud flight: adjust Temperature slider to watch odds shift live',
        },
      ],
      howTouch: [
        {
          keysHtml: '<kbd>Left Stick</kbd><span class="or">/</span><kbd>Drag View</kbd>',
          descHtml: 'Walk with stick (or tap grass), drag open sky/grass to rotate camera',
        },
        {
          keysHtml: '<kbd>Right Button</kbd>',
          descHtml: '<strong>Collect</strong> clues · <strong>Build</strong> at Furnace · <strong>Fly</strong> when full',
        },
      ],
      storyline: 'Ch 1 How LLMs Think → Ch 2 Double Meanings & Word Order → Ch 3 Cool Down AI Hallucinations → Try 8 Hands-On Mini-Labs Anytime.',
      startBtn: 'Let\'s Go!',
      tourBtn: '1-Min Story Tour',
      codexBtn: '8 Mini-Labs',
      langBtn: '中文',
      footnote: 'Desktop & mobile ready · 3 chapters + 8 labs · Offline single HTML',
    },
    onboarding: {
      kicker: (cur, total) => '1-Min Story & Play Guide · ' + cur + ' / ' + total,
      dotAria: (n) => 'Slide ' + n,
      skipBtn: 'Skip',
      prevBtn: '← Back',
      nextBtn: 'Next →',
      startBtn: 'Start Adventure!',
      slides: [
        {
          title: 'What Game Is AI Really Playing?',
          body: 'An AI model does not look up memorized answers. It plays a "guess the next word" relay game: it re-reads every earlier word, picks what fits best, and repeats one word at a time.',
          art: {
            t0: 'Castle', t1: 'hungry', t2: 'wants', qm: '[ ? ]',
            flowLbl: 'Reads',
            castleLbl: 'Castle',
            winWord: 'Sparks', winPct: '62%',
            alt1: 'Mud 24%', alt2: 'Gear 14%',
          },
        },
        {
          title: '4 Castle Parts = 4 Core AI Ideas',
          body: 'No scary math needed! The 4 things you see on this meadow match the 4 steps inside a real language model:',
          cards: [
            {
              icon: 'tokens',
              title: 'Cottages & House #s',
              term: 'Tokens & Word Order',
              desc: 'Slices sentences into small cottages numbered 1 to 6 so order never scrambles.',
            },
            {
              icon: 'attention',
              title: 'Golden Flames',
              term: 'Self-Attention',
              desc: 'Words most helpful for the current question glow with the brightest flames.',
            },
            {
              icon: 'boiler',
              title: 'Furnace & Steel Beams',
              term: 'Processing & Memory',
              desc: 'The Furnace stacks new understanding while steel beams keep early memory safe.',
            },
            {
              icon: 'temp',
              title: 'Star Rings & Heat',
              term: 'Odds & Temperature',
              desc: 'Brighter rings have higher odds; too much heat makes the AI guess wildly.',
            },
          ],
        },
        {
          title: 'How to Play in 3 Easy Steps',
          bodyDesktop: 'Move with WASD/Arrows or click grass, drag to rotate camera, and press Space to act:',
          bodyTouch: 'Walk with the bottom-left stick, drag open ground to rotate view, and tap the orange button:',
          steps: [
            {
              title: 'Follow Golden Arrows & Collect',
              desc: 'Read the short question, follow golden floor arrows to a glowing cottage, and press Collect.',
              descTouch: 'Read the top question, follow golden arrows to a glowing cottage, and tap the orange button.',
            },
            {
              title: 'Build at Furnace & Grab Spark',
              desc: 'Walk back to the center Furnace to stack a floor, then walk over the landed Spark (3 floors total).',
              descTouch: 'Head to the center Furnace to stack a floor, then touch the fallen Spark to light a window (3x).',
            },
            {
              title: 'Fly & Pick the Brightest Ring',
              desc: 'With 3 Sparks, fly into the clouds, steady the Temperature slider, and pass through the brightest ring!',
              descTouch: 'With 3 Sparks, tap Fly, steady the Temperature slider, and steer through the brightest ring!',
            },
          ],
        },
      ],
    },
    help: {
      kicker: 'Quick Play & AI Guide',
      title: 'Understand How AI Thinks in 3 Steps',
      tourBtn: 'Replay 1-Min Story',
      closeBtn: 'Resume (ESC)',
      steps: [
        { num: '1', title: 'Follow Flames to Collect Clues (Attention)', desc: 'Check the quest question, follow golden arrows to glowing cottages, and press Space or the orange button.' },
        { num: '2', title: 'Build Floors & Grab Sparks (FFN + Residual)', desc: 'Bring clues to the center Furnace to build a floor, then touch the fallen Spark to light a window (3 floors).' },
        { num: '3', title: 'Dial Heat & Pick Next Word (Temperature)', desc: 'With 3 Sparks, soar into the clouds, adjust Temperature to see probabilities shift, and pass through the brightest ring.' },
      ],
      controlsTitle: 'Controls & Camera',
      controls: [
        { keys: 'WASD / Arrows / Joystick / Tap Grass', desc: 'Walk and turn the castle, or use the bottom-left stick on mobile' },
        { keys: 'Drag Canvas / Scroll / Pinch / V', desc: 'Orbit camera freely and zoom; press V or click View to switch Follow / Overview / Cinema' },
        { keys: 'Space / E / Orange Button', desc: 'Collect clue, refine at Furnace, clear basket, or take off' },
        { keys: 'R / F', desc: 'R clears basket or resets flight; F takes off with 3 Sparks' },
        { keys: 'Flight: ← → Turn · ↑ ↓ Climb/Dive', desc: 'Adjust Temperature slider live; drag or use corner pads on touch' },
        { keys: '? / ☰ Menu / Labs / 中文', desc: 'Tap top-right ☰ on phones for all tools, 8 Mini-Labs, Pro Terms, or language' },
      ],
      mapTitle: '6 Core AI Ideas Inside This Game',
      live: {
        intro: 'Next step: Pick a chapter and click "Let\'s Go!" to drive the castle.',
        tokenize: 'Next step: Watch the sentence split into 6 cottages, then click "Place Cottages & Go!" or press Space.',
        burnt: 'Next step: Wrong clue in the basket! Close this window, press Space or R to clear, and follow the golden arrows.',
        sparkPending: 'Next step: New floor complete! Wait a second for the glowing Spark to hop onto the meadow.',
        sparkLanded: 'Next step: A glowing Spark landed on the grass! Walk over it to light a window.',
        readyFly: 'Next step: All 3 floors and 3 Sparks are ready! Press Space or F to unfold wings and fly!',
        bowlReady: 'Next step: All clues collected! Head to the center Furnace and press Space to build a floor.',
        bowlMissing: (names) => 'Next step: Still need ' + names + '. Follow golden arrows to glowing cottages.',
        groundLayer: (idx, headName, question) => 'Next step: Layer ' + idx + ' (' + headName + ') asks "' + question + '". Follow golden arrows to a glowing cottage!',
        boiling: 'Next step: The Furnace is refining your clues into the next floor!',
        flyingTakeoff: 'Next step: Canvas wings are lifting you into the Cloud Sea!',
        flyingCruise: (ch, pct, isHot) => isHot
          ? 'Next step: Furnace is too hot! Lower Temperature to 0.7 or 0.1 first, then fly through "' + ch + '"!'
          : 'Next step: Steer with ← → and ↑ ↓ through the brightest "' + ch + '" ring (' + pct + ')!',
        flyingResult: 'Next step: Checking your Star Ring pass now!',
        finale: 'Next step: All 4 windows are glowing! Try the Relay button, jump to the next chapter, or explore all 8 Mini-Labs.',
      },
    },
    recap: [
      { title: '1. Splitting Words (Tokens)', desc: 'Slices sentences into small numbered blocks that land as 6 cottages' },
      { title: '2. Meaning Map & House #s', desc: 'Related words live close together while House #s keep word order clear' },
      { title: '3. No Peeking & Key Clues', desc: 'Reads only past words and focuses on key clues to solve double meanings' },
      { title: '4. Furnace & Memory Beams', desc: 'Refines each word separately while steel beams carry early meaning upward' },
      { title: '5. Heat Controls Accuracy', desc: 'Cool heat picks safe words; overheating boosts wild guesses (hallucinations)' },
      { title: '6. Word-by-Word Relay', desc: 'Adds each chosen word to the end and repeats the castle loop for long replies' },
    ],
    finale: {
      kicker: 'Aurora Finale',
      title: 'Sentence Completed!',
      relayTitle: 'How Does AI Write Long Answers? Try the Word Relay',
      relayNextBtn: 'Predict Next Word →',
      relayResetBtn: 'Replay Relay',
      relayStepText: (step, added) => step === 0
        ? 'Your chosen word just joined the sentence. Click right to watch the castle keep writing:'
        : 'Relay +' + step + ': "' + added + '" joins the end, and the whole castle runs again for the next word!',
      nextChapterBtn: (num, name) => 'Play Ch ' + num + ': ' + name + ' →',
      openCodexFinaleBtn: (n) => 'Try 8 Mini-Labs (' + n + '/8)',
      note: 'Quick note: real models run dozens of attention views in parallel and stack dozens of layers. These 3 chapters and 8 mini-labs let you feel every core step without touching code.',
      replayBtn: 'Replay Chapter',
    },
    codex: {
      kicker: '8 Hands-On AI Mini-Labs · Zero Code Needed',
      title: 'Spark Hearth Principle Labs',
      progress: (n) => n + '/8 Hearth Badges Lit',
      closeBtn: 'Back to Castle (ESC)',
      metaphorLabel: 'Plain Idea',
      formulaLabel: 'Optional Technical Formula',
      labLabel: 'Try It Yourself (one click lights the badge)',
      takeawayLabel: 'One Line to Remember',
      masteredTag: 'Lit',
      stations: [
        {
          shortName: '1. Tokens',
          title: 'Lab 1: Why Split Sentences First? (Tokens)',
          proTerm: 'Tokenization (BPE / Subword)',
          kidMetaphor: 'Like sorting bricks before building, AI slices text into small numbered pieces so a computer can count and process them.',
          proFormula: 'Text -> Subword Tokens [t_1, ..., t_n] -> Token IDs in Vocabulary (V ≈ 50k..150k)',
          takeaway: 'AI measures length by token pieces rather than letters, and different languages split differently.',
          lab: {
            placeholder: 'Type your name or any phrase...',
            defaultText: 'Spark Hearth loves 城堡!',
            presets: ['Spark Hearth loves 城堡!', 'Pick up Apple Phone now!'],
            statTotal: (n) => 'Total Pieces: ' + n,
            statZh: (n) => 'CJK Pieces: ' + n,
            statEn: (n) => 'English/Symbol Pieces: ' + n,
          },
        },
        {
          shortName: '2. Map',
          title: 'Lab 2: How Does AI Know Word Meaning?',
          proTerm: 'Embeddings & Cosine Similarity',
          kidMetaphor: 'AI keeps a giant meaning map where similar ideas like Red Apple and Juice live right next door.',
          proFormula: 'e_i = E[token_id] ∈ R^d,   cos(a, b) = (a · b) / (||a|| ||b||)',
          takeaway: 'Turning words into map coordinates lets math measure how closely two ideas relate.',
          lab: {
            prompt: 'Click any word on the map to spot its 2 closest neighbors:',
            neighborsTitle: '2 Closest Neighbors',
            nodes: {
              castle: 'Castle', king: 'King', apple: 'Red Apple', juice: 'Juice',
              phone: 'Phone', laptop: 'Laptop', moon: 'Moon', earth: 'Earth',
            },
          },
        },
        {
          shortName: '3. Order',
          title: 'Lab 3: Why Do House #s Matter? (Position)',
          proTerm: 'Positional Encoding (Sinusoidal / RoPE)',
          kidMetaphor: '"Puppy chases Castle" and "Castle chases Puppy" use the exact same words! House #s keep track of who came first.',
          proFormula: 'x_i = Embedding(t_i) + PE(pos=i)   or   Rotary Position Embedding (RoPE)',
          takeaway: 'Without position numbers, sentences collapse into a jumbled bag of words.',
          lab: {
            btnOn: 'House #s: ON (click to remove)',
            btnOff: 'House #s: OFF (click to restore)',
            sentA: ['Puppy', 'chases', 'Castle'],
            sentB: ['Castle', 'chases', 'Puppy'],
            labelA: 'Sentence A',
            labelB: 'Sentence B',
            verdictOn: 'Order is clear! Position numbers keep both stories completely distinct.',
            verdictOff: 'Mix-up! Without House #s, both sentences look identical: {Castle, Puppy, chases}!',
          },
        },
        {
          shortName: '4. Focus',
          title: 'Lab 4: How Does Context Pick the Meaning?',
          proTerm: 'Scaled Dot-Product Self-Attention',
          kidMetaphor: 'Like highlighting clues in a mystery, each word checks the rest of the sentence and gives the highest score to its best clues.',
          proFormula: 'Attention(Q, K, V) = softmax(Q K^T / √d_k) V',
          takeaway: 'Self-attention splits 100% focus across helpful clues so "Apple" can mean fruit or phone in context.',
          lab: {
            prompt: 'Click any word below to see how it divides 100% of its focus:',
            tokens: ['Bite', 'red apple', 'pick up', 'Apple', 'new'],
            sumLabel: 'Focus Total: 100%',
          },
        },
        {
          shortName: '5. Mask',
          title: 'Lab 5: Why Can AI Not Peek Ahead?',
          proTerm: 'Causal Attention Mask (Lower-Triangular)',
          kidMetaphor: 'When guessing the next word, future words do not exist yet! The fog wall hides everything ahead so the model only reads backward.',
          proFormula: 'Mask_{ij} = 0 (j <= i),  -∞ (j > i)  ->  softmax(-∞) = 0',
          takeaway: 'Causal masking forces honest left-to-right prediction without cheating.',
          lab: {
            sliderLabel: (step) => 'Computing word #' + step,
            tokens: ['Castle', 'is hungry', 'now', 'it', 'wants', 'to eat'],
            visLabel: '✓ Visible',
            curLabel: '▲ Active',
            maskLabel: 'Hidden',
          },
        },
        {
          shortName: '6. Memory',
          title: 'Lab 6: How Do Deep Layers Keep Memory?',
          proTerm: 'Position-wise FFN & Residual Stream (+x)',
          kidMetaphor: 'Each floor refines meaning, while steel beams (+x) pass original clues straight upward so deep stacks never forget the start.',
          proFormula: 'h_{l+1} = h_l + FFN(LayerNorm(h_l))',
          takeaway: 'Refining layers (FFN) deepen ideas while residual beams (+x) protect early signals across dozens of floors.',
          lab: {
            depthLabel: (d) => 'Stacked Height: ' + d + ' Layers',
            btnOn: 'Steel Beam +x: ON',
            btnOff: 'Steel Beam +x: OFF',
            meterLabel: 'Early Meaning Clarity',
            sharpWord: 'Castle (Clear)',
            fadeWord: '??? (Faded Out)',
          },
        },
        {
          shortName: '7. Heat',
          title: 'Lab 7: Why Does AI Sometimes Make Stuff Up?',
          proTerm: 'Temperature Scaling & Nucleus (Top-p) Sampling',
          kidMetaphor: 'Temperature acts like stove heat: low heat stays safe on top picks, high heat lifts silly guesses, and Top-p filters out the wildest tail.',
          proFormula: 'P(w_i) = exp(z_i / T) / Σ_j exp(z_j / T),   keep smallest set with Σ P >= p',
          takeaway: 'Use low Temperature for math and facts, medium for stories, and watch out for hallucinations at high heat.',
          lab: {
            tempLabel: (t) => 'Temperature T = ' + t,
            topPLabel: (p) => 'Top-p Filter = ' + p,
            sampleBtn: 'Draw 1 Word',
            historyLabel: 'Drawn Words:',
            historyEmpty: 'Click Draw a few times to feel safe vs wild heat!',
            cutOffTag: 'Filtered',
            candidates: {
              earth: 'Earth', stars: 'Stars', rocket: 'Rocket', whale: 'Whale', pizza: 'Pizza',
            },
          },
        },
        {
          shortName: '8. Relay',
          title: 'Lab 8: How Does AI Write Long Replies?',
          proTerm: 'Autoregressive Decoding Loop',
          kidMetaphor: 'Just like a word relay: once a new word is picked, it joins the end of the line and the castle runs again for the next word.',
          proFormula: 'P(x_1, ..., x_T) = Π_{t=1..T} P(x_t | x_<t)',
          takeaway: 'Every long answer is built one word at a time by looping each new output back in.',
          lab: {
            stepBtn: 'Predict Next Word →',
            doneBtn: 'Relay Done ✓',
            resetBtn: 'Reset Relay',
            stepCount: (cur, total) => 'Completed ' + cur + '/' + total + ' steps',
            nextPreview: (w, p) => 'Top next pick: "' + w + '" (' + p + '%)',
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
  return lang === 'en' ? '"' + text + '"' : '「' + text + '」';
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
