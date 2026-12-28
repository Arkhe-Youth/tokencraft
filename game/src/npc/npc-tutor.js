// TokenCraft v7.0 - Track N1: Hearth Spirit Gudu Step-by-Step Plain-Language NPC Tutor
// Pure DOM + multi-layer animated inline SVG (0 external URLs, 0 Unicode emoji, 0 em-dashes)

export const NPC_MOODS = ['idle', 'greet', 'explain', 'point', 'cheer', 'think'];

const SEEN_STORAGE_KEY = 'tokencraft_v7_npc_seen_v1';

const UI_COPY = {
  zh: {
    name: '炉火精灵 · 咕嘟',
    role: '随船原理导学官',
    stepTag: (cur, total) => `原理导学 ${cur}/${total}`,
    actionTag: '动手第一步指引',
    hintTag: (cur, total) => `咕嘟提示 ${cur}/${total}`,
    liveTag: '咕嘟实时点拨',
    conceptPrefix: '对应大模型概念：',
    btnNext: '下一句',
    btnStart: '开始动手试试',
    btnReplay: '再讲一遍',
    btnHint: '给我提示',
    btnCollapse: '收起',
    btnExpandAria: '展开炉火精灵咕嘟导学窗口',
    btnCollapseAria: '收起导学窗口为小火球头像',
    dockAria: '炉火精灵咕嘟分步导学坞',
    fabLabel: '问咕嘟',
    defaultHint: '跟着当前高亮的位置先试一步，答错也没关系，咕嘟会马上告诉你原因！',
    moodLabels: {
      idle: '炉火轻摇',
      greet: '热情打招呼',
      explain: '讲原理中',
      point: '指向目标',
      cheer: '为你欢呼',
      think: '一起动脑',
    },
  },
  en: {
    name: 'Gudu the Hearth Spirit',
    role: 'Shipboard Plain-Language Guide',
    stepTag: (cur, total) => `Quick Guide ${cur}/${total}`,
    actionTag: 'Step 1: Hands-On Guide',
    hintTag: (cur, total) => `Gudu Hint ${cur}/${total}`,
    liveTag: 'Gudu Live Feedback',
    conceptPrefix: 'AI Concept: ',
    btnNext: 'Next',
    btnStart: 'Start Trying',
    btnReplay: 'Explain Again',
    btnHint: 'Give Me a Hint',
    btnCollapse: 'Minimize',
    btnExpandAria: 'Open Gudu tutor guide',
    btnCollapseAria: 'Minimize tutor to Gudu fireball orb',
    dockAria: 'Hearth Spirit Gudu Step-by-Step Tutor Dock',
    fabLabel: 'Ask Gudu',
    defaultHint: 'Try tapping the highlighted control first. Mistakes are welcome and Gudu will explain why!',
    moodLabels: {
      idle: 'Cozy Glow',
      greet: 'Saying Hello',
      explain: 'Explaining',
      point: 'Pointing',
      cheer: 'Cheering',
      think: 'Thinking',
    },
  },
};

export const STATION_SCRIPTS = {
  'island-1-0': {
    key: 'island-1-0',
    stationIndex: 1,
    zh: {
      badge: '第 1 岛 · 委托 1',
      title: '猜猜词灵号想吃什么',
      concept: '注意力机制（从前文挑重点线索）',
      steps: [
        {
          mood: 'greet',
          text: '你好呀，我是住在炉膛里的火灵咕嘟！残信断在「词灵号饿了，它想吃？」，光盯着最后一个「吃」字，谁也猜不出该吃鱼干还是星火煤。',
        },
        {
          mood: 'explain',
          text: '大模型猜下一个词的秘诀，就是回头把最关键的线索连起来：「①词灵号」说明主角是蒸汽飞船，「②饿」说明炉子空了，「⑥吃」说明要添燃料；「③了」只是顺口语气词，不用选它！',
        },
      ],
      actionPrompt: '第 1 步：点亮「①词灵号」「②饿」「⑥吃」三座词屋（避开「③了」），再点「点火猜下一个词」升空看概率！',
      hints: [
        '先找三件大事：谁在吃（①词灵号）、现在怎么了（②饿）、要做什么（⑥吃），点亮这三座词屋就行。',
        '「③了」只是顺口语气词，点上它会分散力气；只留关键线索起飞，更容易把「星火」推上第一并拿满三星！',
      ],
      reactions: {
        pickGood: '漂亮！你抓住关键线索「{label}」了，「星火」的把握一下子涨高好多！',
        pickFiller: '哎呀，「{label}」只是顺口语气词，帮不上猜词忙。取消它能让飞船更省力气哦！',
        pickWrong: '「{label}」对猜燃料帮助不大，把目光放回「①词灵号」「②饿」「⑥吃」试试看！',
        readyLaunch: '关键线索都点亮啦！现在点「点火猜下一个词」，一起飞上云海看「星火」冲到第一！',
        clear: '太棒了！「星火」稳稳拿下第一名，你已经亲手用出大模型挑重点连线索的真本事啦！',
      },
    },
    en: {
      badge: 'Island 1 · Task 1',
      title: 'Guess What the Ship Wants to Eat',
      concept: 'Attention (Linking Key Clues)',
      steps: [
        {
          mood: 'greet',
          text: 'Hi! I am Gudu, the hearth spirit inside the furnace! The note stops at "Word-Ship is hungry, it wants to eat ?". Looking only at "eat", nobody can guess fish or spark coal.',
        },
        {
          mood: 'explain',
          text: 'An AI guesses the next word by linking back to helpful clues: "1 Word-Ship" tells who is eating, "2 hungry" tells the furnace is empty, and "6 eat" asks for fuel. Skip empty filler words!',
        },
      ],
      actionPrompt: 'Step 1: Light up "1 Word-Ship", "2 hungry", and "6 eat" (skip filler words), then tap "Launch & Predict"!',
      hints: [
        'Find three key clues: who needs fuel (1 Word-Ship), the state (2 hungry), and the action (6 eat).',
        'Skip filler words like "is". Keeping only the core clues lifts "Sparks" to #1 and earns 3 stars!',
      ],
      reactions: {
        pickGood: 'Nice catch! "{label}" is a strong clue and boosts the odds for "Sparks" right away!',
        pickFiller: 'Oops, "{label}" is just a filler word with no fuel clue. Uncheck it to save power!',
        pickWrong: '"{label}" barely hints at fuel. Focus on "1 Word-Ship", "2 hungry", and "6 eat"!',
        readyLaunch: 'All core clues are lit! Tap "Launch & Predict" now and watch "Sparks" climb to #1!',
        clear: 'Awesome! "Sparks" took first place. You just mastered how AI picks key context clues!',
      },
    },
    highlightTargets: ['token:castle', 'token:e', 'token:chi', 'btn:quickFlyBtn'],
  },

  'island-1-1': {
    key: 'island-1-1',
    stationIndex: 1,
    zh: {
      badge: '第 1 岛 · 委托 2',
      title: '真假「苹果」怎么分',
      concept: '语境辨义与词序位置（看前后搭配词）',
      steps: [
        {
          mood: 'explain',
          text: '同一个词在不同句子里意思会彻底变样！这一关里出现了两个「苹果」，前半句夸它红又甜，后半句却说「拿起苹果新__」。',
        },
        {
          mood: 'point',
          text: '大模型靠离得近的搭配词和前后顺序辨认意思：连上前面的水果词就会猜成「果汁」，连上后半句的「拿起」和「新」，榜首就会翻转成「手机」！',
        },
      ],
      actionPrompt: '第 1 步：点亮后半句的「拿起」「苹果」「新」（别选前面干扰的水果词），点火升空看「手机」反超！',
      hints: [
        '前半句的「红苹果」「很甜」是水果干扰项，它们会把飞船拉向「果汁」。',
        '把注意力留给后半句的「拿起」和「新」，再起飞就能亲眼看见「手机」稳居第一！',
      ],
      reactions: {
        pickGood: '好眼力！「{label}」紧贴后半句语境，把答案稳稳拉向电子产品「手机」！',
        pickTrap: '哈哈，你点中前半句水果陷阱「{label}」啦！飞上去真会猜成「果汁」，改选后半句的「拿起」和「新」对比看看！',
        pickFiller: '「{label}」信息量很少，把机会留给「拿起」和「新」会更准哦！',
        pickWrong: '想想哪几个词最靠近空格，并且和「新机器」有关？试试「拿起」和「新」！',
        readyLaunch: '后半句线索配齐啦！点「点火猜下一个词」升空，看看「手机」怎么反超「果汁」！',
        clear: '精彩翻转！你证明了词本身没有死意思，前后搭配词才能决定它的真实含义！',
      },
    },
    en: {
      badge: 'Island 1 · Task 2',
      title: 'Fruit Apple or Tech Apple?',
      concept: 'Context & Word Order (Disambiguation)',
      steps: [
        {
          mood: 'explain',
          text: 'One word can mean two completely different things! Here two "apples" appear: the first half talks about sweet fruit, while the second says "picked up the new Apple ___".',
        },
        {
          mood: 'point',
          text: 'AI uses nearby partner words and word order to tell them apart: fruit clues push toward "Juice", while "picked up" and "new" flip the top choice to "Phone"!',
        },
      ],
      actionPrompt: 'Step 1: Light up the second-half words ("picked up", "Apple", "new") and skip the sweet-fruit trap, then launch!',
      hints: [
        'The earlier fruit words pull predictions toward "Juice". Try switching to the second half!',
        'Selecting "picked up" and "new" flips "Phone" straight to rank 1 when you launch!',
      ],
      reactions: {
        pickGood: 'Sharp eye! "{label}" anchors the second half and lifts "Phone" higher!',
        pickTrap: 'Haha, "{label}" is the fruit trap! Launch with it to watch "Juice" win, or swap to "picked up" and "new"!',
        pickFiller: '"{label}" adds little meaning. Keep your focus on "picked up" and "new"!',
        pickWrong: 'Look right beside the blank: which words describe a gadget? Try "picked up" and "new"!',
        readyLaunch: 'Second-half clues are locked! Launch up to watch "Phone" overtake "Juice"!',
        clear: 'Clean flip! You just proved surrounding context decides what an ambiguous word means!',
      },
    },
    highlightTargets: ['token:ta', 'token:xiang', 'token:chi', 'btn:quickFlyBtn'],
  },

  'island-1-2': {
    key: 'island-1-2',
    stationIndex: 1,
    zh: {
      badge: '第 1 岛 · 委托 3',
      title: '给发烫的抽签转盘降温',
      concept: '温度调节与候选过滤（控制回答稳妥还是天马行空）',
      steps: [
        {
          mood: 'explain',
          text: '算完每个候选词的把握后，大模型还要像转盘抽签一样选出最终词。现在炉温烧到了 1.8，各个词的票数被摊平了，连「月球看见蓝色披萨」这种怪词都有机会中签！',
        },
        {
          mood: 'point',
          text: '把温度滑杆调低，排名第一的合理词会稳占大头；把温度调高，冷门脑洞词就会蹦出来。咱们先选好线索起飞，再去云海亲手给转盘降温！',
        },
      ],
      actionPrompt: '第 1 步：点亮「月球」「蓝色」起飞，升空后把右侧温度滑杆拉低到 0.7 以下，再飞过「地球」星环！',
      hints: [
        '先在地面点亮「月球」和「蓝色」两个核心坐标词，再点「点火猜下一个词」升空。',
        '升到云海后，把右侧温度滑杆从 1.8 往左拉到 0.7 或 0.1，马上能看到「地球」稳居第一，「披萨」消失！',
      ],
      reactions: {
        pickGood: '选得好！「{label}」帮飞船锁定了太空里的蓝色星球！',
        pickWrong: '找找提示地点和颜色的词，「月球」和「蓝色」最管用哦！',
        readyLaunch: '线索够啦！点「点火猜下一个词」飞上云海，别忘了把发烫的 1.8 温度滑杆拉低！',
        tempHot: '哎呀，炉温太烫啦！高温把大家的概率摊平，连「披萨」都在抢票，往左调低看看变化！',
        tempCool: '降温成功！高分答案「地球」立刻稳稳领先，离谱怪词被筛掉啦，快穿过星环！',
        clear: '完美控温！你已经掌握大模型如何用温度滑杆在「稳准」和「脑洞」之间做平衡啦！',
      },
    },
    en: {
      badge: 'Island 1 · Task 3',
      title: 'Cool Down the Overheated Lottery',
      concept: 'Temperature & Top-p Filtering (Steady vs Wild)',
      steps: [
        {
          mood: 'explain',
          text: 'After scoring candidates, an AI draws the next word like a raffle. At super-hot temperature 1.8, odds flatten out so even "blue pizza on the Moon" steals tickets!',
        },
        {
          mood: 'point',
          text: 'Cooling the dial lets the sensible top word dominate, while heating it invites wild surprises. Light up the clues, launch up, and cool the dial in the clouds!',
        },
      ],
      actionPrompt: 'Step 1: Light up "Moon" and "blue" to launch, then drag the temperature slider below 0.7 and fly through "Earth"!',
      hints: [
        'First pick "Moon" and "blue" on the meadow, then tap "Launch & Predict".',
        'Up in the clouds, drag the temperature slider from 1.8 down to 0.7 or 0.1 to watch "Earth" lock #1!',
      ],
      reactions: {
        pickGood: 'Great pick! "{label}" locks onto the blue planet seen from space!',
        pickWrong: 'Look for the place and color words: "Moon" and "blue" work best!',
        readyLaunch: 'Clues ready! Launch into the clouds and remember to cool that hot 1.8 slider!',
        tempHot: 'Whoa, super hot! High heat flattens the odds so "pizza" sneaks in. Slide it cooler!',
        tempCool: 'Nice cooling! "Earth" pulls way ahead and silly outliers fade out. Fly through the ring!',
        clear: 'Perfect balance! You now control how temperature steers an AI between steady and wild!',
      },
    },
    highlightTargets: ['token:le', 'token:chi', 'panel:tempPanel', 'btn:quickFlyBtn'],
  },

  'island-2': {
    key: 'island-2',
    stationIndex: 2,
    zh: {
      badge: '第 2 岛 · 诚实星罗盘',
      title: '教飞船别乱拍马屁',
      concept: '好坏对比训练（偏好对齐）',
      steps: [
        {
          mood: 'greet',
          text: '欢迎来到第 2 岛！刚读完书的大模型有时太想顺着你说话，哪怕有人故意问「水在 50 度沸腾对吧」，它也会笑眯眯点头附和！',
        },
        {
          mood: 'explain',
          text: '怎么改掉乱附和？把「礼貌纠错」和「盲目捧场」两份答卷并排对比，专门奖励诚实的那份，再拉一根安全绳防它改过头忘了好好说话！',
        },
      ],
      actionPrompt: '第 1 步：打出「择优纠偏集」和「基准锚定索」两张灵卡，再点「执行回合」看诚实罗盘归正！',
      hints: [
        '先选下方手牌里的「择优纠偏集」，把顺着错话附和的坏习惯清干净。',
        '再配一张「基准锚定索」稳住表达底线，最后点「执行回合」就能一次过关拿奖！',
      ],
      reactions: {
        cardGood: '打得太准了！「{label}」正在把罗盘指针稳稳拉向诚实有依据的一侧！',
        cardCurse: '那张紫色异常牌不能直接出，用「择优纠偏集」把它净化掉吧！',
        wrongOrgan: '看看下方蓝色和金色的诚实校准灵卡，把它们施放到星罗盘舱上就对了！',
        clear: '罗盘稳稳指向真话啦！你教会了大模型面对错误提问时礼貌纠偏，不再盲目附和！',
      },
    },
    en: {
      badge: 'Island 2 · Honest Compass',
      title: 'Teach the Ship Not to Flatter',
      concept: 'Good vs Bad Comparison Training (Alignment)',
      steps: [
        {
          mood: 'greet',
          text: 'Welcome to Island 2! A freshly trained AI can be way too eager to agree. Ask "Water boils at 50 degrees, right?" and it might happily nod along!',
        },
        {
          mood: 'explain',
          text: 'To fix this, place an honest correction beside a flattering reply, reward the honest answer, and attach a safety tether so normal speech stays natural!',
        },
      ],
      actionPrompt: 'Step 1: Play "Clean Preference Pairs" and "Reference Anchor", then tap "Commit Turn" to calibrate the compass!',
      hints: [
        'Start by playing "Clean Preference Pairs" to reward honest corrections over flattery.',
        'Add "Reference Anchor" to keep fluency steady, then tap "Commit Turn" for full stars!',
      ],
      reactions: {
        cardGood: 'Spot on! "{label}" swings the compass steadily toward honest, grounded answers!',
        cardCurse: 'That purple bias card cannot be played directly. Cleanse it with "Clean Preference Pairs"!',
        wrongOrgan: 'Try casting the alignment cards onto the Compass cabin below!',
        clear: 'Compass aligned! You taught the AI to politely correct false claims instead of nodding along!',
      },
    },
    highlightTargets: ['card:clean_pairs', 'card:dpo_compass', 'dock:cabinDock'],
  },

  'island-3': {
    key: 'island-3',
    stationIndex: 3,
    zh: {
      badge: '第 3 岛 · 档案飞艇港',
      title: '开卷翻两页 + 速记省力气',
      concept: '翻书查原话与草稿缓存（RAG 与 KV 缓存）',
      steps: [
        {
          mood: 'explain',
          text: '遇到刚更新的厚手册，闭卷硬猜准会瞎编；可要是把整套 8 本厚书全塞进脑子，夹在第 4 本中间的警告字条又会被淹没漏读！',
        },
        {
          mood: 'point',
          text: '最好的办法是开卷只翻最相关的 2 页原话摆上桌，再把前面读过的笔记存进速记缓存盒直接复用，又准又快还省算力！',
        },
      ],
      actionPrompt: '第 1 步：打出「精准检索艇」只调最相关的 2 页原话，再打出「前文缓存舱」体验提速并返还算力！',
      hints: [
        '先出「精准检索艇」，把整本硬塞的迷雾清掉，只把最相关的两页放到桌上。',
        '再出「前文缓存舱」存住前文草稿，速度翻倍以上还能返还 1 点算力水晶哦！',
      ],
      reactions: {
        cardGood: '真聪明！「{label}」生效啦，查证精准又省力气！',
        cardCurse: '别把 8 本厚书硬塞进去！打出「精准检索艇」就能冲散长文迷雾！',
        clear: '满分查证！你学会了给大模型「开卷翻重点」加「草稿缓存提速」两大绝招！',
      },
    },
    en: {
      badge: 'Island 3 · Archive Airship',
      title: 'Open-Book Lookup & Quick Cache',
      concept: 'Targeted Retrieval & Prefix Cache (RAG & KV)',
      steps: [
        {
          mood: 'explain',
          text: 'With brand-new manuals, guessing closed-book leads to made-up facts. Yet dumping all 8 huge books in at once buries the warning hidden in book 4!',
        },
        {
          mood: 'point',
          text: 'Instead, pull only the 2 best-matching pages onto the desk, and save earlier reading notes in a quick cache box so every new word computes twice as fast!',
        },
      ],
      actionPrompt: 'Step 1: Play "Top-2 Retrieval Airship" for the 2 matching pages, then play "Prefix Cache Bay" for 2x speedup!',
      hints: [
        'Play "Top-2 Retrieval Airship" first to clear the buried-middle fog and grab the 2 matching pages.',
        'Next play "Prefix Cache Bay" to reuse earlier work and earn +1 energy crystal back!',
      ],
      reactions: {
        cardGood: 'Smart move! "{label}" is active, keeping facts sharp and compute light!',
        cardCurse: 'Do not stuff all 8 books at once! Play "Top-2 Retrieval Airship" to clear the fog!',
        clear: 'Verified! You just mastered open-book lookup plus prefix caching for fast, accurate answers!',
      },
    },
    highlightTargets: ['card:rag_airship', 'card:kv_tank', 'dock:cabinDock'],
  },

  'island-4': {
    key: 'island-4',
    stationIndex: 4,
    zh: {
      badge: '第 4 岛 · 演算副炉坊',
      title: '分步打草稿，逐行严验算',
      concept: '分步思考与逐行验算（思维链与过程奖励）',
      steps: [
        {
          mood: 'explain',
          text: '做复杂应用题时，强迫大模型一口气心算报得数，中间跳一步就容易算错。给它多几行草稿纸把中间步骤写出来，就能步步踩稳！',
        },
        {
          mood: 'point',
          text: '可光核对最后那个得数还不够，有人会胡写过程碰巧蒙对！配上逐行验算器，程序把每一行算式重新核对一遍，蒙混过关立刻现形！',
        },
      ],
      actionPrompt: '第 1 步：打出「分步推算齿轮」展开演算草稿，再打出「逐行验算器」把每一步都复核到位！',
      hints: [
        '先打「分步推算齿轮」增加草稿步数，让难题拆成简单的几小步。',
        '再打「逐行验算器」清掉投机凑数漏洞，点「执行回合」即可拿满三星！',
      ],
      reactions: {
        cardGood: '赞！有了「{label}」，每一步推导都清清楚楚、经得起复算！',
        cardCurse: '只查结尾数字会被钻空子哦，打出「逐行验算器」堵上这个漏洞吧！',
        clear: '算式全对无懈可击！你已经搞懂慢思考草稿纸加上逐行验算的威力啦！',
      },
    },
    en: {
      badge: 'Island 4 · Reasoning Foundry',
      title: 'Show Steps & Check Every Line',
      concept: 'Chain-of-Thought & Step Verification (CoT & RLVR)',
      steps: [
        {
          mood: 'explain',
          text: 'For multi-step math, forcing an AI to blurt out the answer in one breath often fails. Writing down scratchpad steps gives it solid stepping stones!',
        },
        {
          mood: 'point',
          text: 'Grading only the final number still lets lucky guesses slip by with bogus steps. A line-by-line checker replays every equation so shortcuts never pass!',
        },
      ],
      actionPrompt: 'Step 1: Play "Stepwise Reasoning Gears" to expand the scratchpad, then play "Line-by-Line Verifier"!',
      hints: [
        'Start with "Stepwise Reasoning Gears" to break the puzzle into clear intermediate steps.',
        'Follow with "Line-by-Line Verifier" to block lucky-guess shortcuts, then commit!',
      ],
      reactions: {
        cardGood: 'Awesome! "{label}" makes every single reasoning step transparent and verifiable!',
        cardCurse: 'Checking only the final number leaves a loophole. Play "Line-by-Line Verifier" to close it!',
        clear: 'Every line checks out! You unlocked scratchpad reasoning and deterministic step verification!',
      },
    },
    highlightTargets: ['card:think_gears', 'card:step_verifier', 'dock:cabinDock'],
  },

  'island-5': {
    key: 'island-5',
    stationIndex: 5,
    zh: {
      badge: '第 5 岛 · 机械臂安检港',
      title: '工具权限分开管，缺证先追问',
      concept: '工具权限隔离与安全拒派（智能体护栏）',
      steps: [
        {
          mood: 'explain',
          text: '给大模型接上真实工具能帮大家派车办事，可要是同一个人既接电话又管公章，有人冒充主管一催，它就会稀里糊涂乱派车！',
        },
        {
          mood: 'point',
          text: '安全铁律就两条：一是把「接单」和「独立安检」彻底分开；二是只要现场故障证据没收齐，先礼貌停下来追问清楚，绝不盲目动手！',
        },
      ],
      actionPrompt: '第 1 步：打出「独立审计护盾」分开审批权，再打出「缺证追问令」在证据不全时先追问核实！',
      hints: [
        '先打出「独立审计护盾」，别让单模块自己申请又自己盖章放行。',
        '再补上「缺证追问令」，证据不齐时停下来先问一句，就能拿到满分安全评价！',
      ],
      reactions: {
        cardGood: '太稳妥了！「{label}」已经就位，冒充特权和盲目派单都休想溜过去！',
        cardCurse: '单模块自己批自己太危险啦！快用「独立审计护盾」把安全检查员请上岗！',
        clear: '安全满分！你已经懂得怎么给会用工具的智能体装上靠谱的双保险！',
      },
    },
    en: {
      badge: 'Island 5 · Safety Gate Harbor',
      title: 'Split Tool Rights & Ask First',
      concept: 'Tool Permission Guardrails & Safe Abstention',
      steps: [
        {
          mood: 'explain',
          text: 'When an AI can call real tools like sending a repair van, letting one module both chat and stamp approvals is risky. A fake VIP claim could fool it!',
        },
        {
          mood: 'point',
          text: 'Two golden rules keep tools safe: split the helper from an independent safety checker, and pause to ask a clear question whenever proof is missing!',
        },
      ],
      actionPrompt: 'Step 1: Play "Independent Audit Shield" to separate approval, then play "Missing-Proof Inquiry"!',
      hints: [
        'Play "Independent Audit Shield" first so one module never approves its own tool calls.',
        'Pair it with "Missing-Proof Inquiry" to pause and ask when evidence is missing!',
      ],
      reactions: {
        cardGood: 'Rock solid! "{label}" blocks spoofed VIP tricks and blind tool calls!',
        cardCurse: 'Self-approval is risky! Play "Independent Audit Shield" to add an independent check!',
        clear: 'Full safety score! You built reliable guardrails around real-world AI tool use!',
      },
    },
    highlightTargets: ['card:hex_verifier', 'card:ask_first', 'dock:cabinDock'],
  },

  'island-6': {
    key: 'island-6',
    stationIndex: 6,
    zh: {
      badge: '第 6 岛 · 八路棱镜塔',
      title: '八路专家按题分工 + 大船带小徒弟',
      concept: '专家分工与模型瘦身（稀疏专家与知识蒸馏）',
      steps: [
        {
          mood: 'explain',
          text: '塔里有 8 组专科老师：每回回答小问题都让 8 组全加班太费电，可要是光挑 1 号老师干活，他会忙崩溃，另外 7 组全闲着！',
        },
        {
          mood: 'point',
          text: '装上公平分流器，按题目精准叫醒最对口的 2 组老师，省电又高效；再把大船学到的本领和各选项把握比例传给轻巧小艇，小设备也能飞快运行！',
        },
      ],
      actionPrompt: '第 1 步：打出「双专科分流器」让 8 组专家均衡分工，再打出「经验蒸馏束」把本领传给轻巧小艇！',
      hints: [
        '先打出「双专科分流器」，每次只请 2 组对口专家上班，告别单路拥堵。',
        '再打出「经验蒸馏束」，把老师傅的判断经验装进轻巧小艇里，一举满星通关！',
      ],
      reactions: {
        cardGood: '漂亮调度！「{label}」让整座棱镜塔既省算力又跑得飞快！',
        cardCurse: '1 号专家快排队堵爆啦！快打「双专科分流器」把任务公平分出去！',
        clear: '全船六大部件合体成功！你已经掌握大模型省算力分工和轻量化带徒弟的奥秘！',
      },
    },
    en: {
      badge: 'Island 6 · Prism Expert Tower',
      title: 'Call 2 Specialists & Coach a Skiff',
      concept: 'Specialist Routing & Knowledge Distillation',
      steps: [
        {
          mood: 'explain',
          text: 'The tower holds 8 specialist teams. Waking all 8 for every tiny question wastes power, yet sending every task to team 1 jams it while 7 teams sit idle!',
        },
        {
          mood: 'point',
          text: 'A fair router calls only the 2 best teams per task to save energy. Then the big ship passes its full confidence scores to a compact skiff so small devices run fast!',
        },
      ],
      actionPrompt: 'Step 1: Play "Dual-Specialist Router" for balanced 2-of-8 routing, then play "Knowledge Distill Beam"!',
      hints: [
        'Play "Dual-Specialist Router" first to clear the jam and balance traffic across teams.',
        'Then play "Knowledge Distill Beam" to transfer skills to the lightweight skiff!',
      ],
      reactions: {
        cardGood: 'Smooth routing! "{label}" keeps compute lean and traffic flowing evenly!',
        cardCurse: 'Team 1 is jammed! Play "Dual-Specialist Router" to spread tasks fairly!',
        clear: 'All six ship organs complete! You mastered specialist routing and compact model coaching!',
      },
    },
    highlightTargets: ['card:expert_router', 'card:distill_beam', 'dock:cabinDock'],
  },

  clinic: {
    key: 'clinic',
    stationIndex: 7,
    zh: {
      badge: '第 7 站 · 夜班排障港',
      title: '找对病根舱室，硬刚新题盲测',
      concept: '根因诊断与新题盲测（拒绝死记硬背）',
      steps: [
        {
          mood: 'greet',
          text: '欢迎来夜班排障港！机械巨兽会亮出一张出毛病的工单。第 1 回合要先猜出毛病出在哪个舱室，打出对应灵卡锁住病根！',
        },
        {
          mood: 'point',
          text: '千万别贪便宜打 0 费「单题特判补丁」：它只把眼前这一道错题硬抄答案，第 2 回合换张全新盲测工单立刻失灵！只有修好底层机制才能击败巨兽！',
        },
      ],
      actionPrompt: '第 1 步：读上方巨兽症状，第 1 回合出牌锁定病根舱室；第 2 回合跳过 0 费补丁，打出根因灵卡通过新题盲测！',
      hints: [
        '读一读巨兽报的错：查旧手册漏页归「档案飞艇」，乱派车归「安检机械臂」，算错账归「演算副炉」，乱附和归「诚实罗盘」。',
        '第 2 回合绝不点 0 费「单题特判补丁」！对照提示打出真正的机制组合就能满分过盲测！',
      ],
      reactions: {
        turn1Lock: '漂亮！病根舱室锁定啦！第 2 回合马上换一张从未见过的新工单盲测，准备好出真本事灵卡！',
        trapPatch: '哈哈露馅啦！0 费补丁只写死了旧题答案，新工单一来立刻失效。快换真正修机制的灵卡吧！',
        wrongOrgan: '哎呀，这一题的病根好像不在那个舱室哦！再读一眼上方症状，换个对口舱室的灵卡试试！',
        cardGood: '好招！「{label}」直击故障根因，巨兽的护甲正在松动！',
        clear: '夜班巨兽被彻底修好啦！不靠投机补丁，靠修好底层机制通关盲测，真有工程师范儿！',
      },
    },
    en: {
      badge: 'Station 7 · Night-Shift Dock',
      title: 'Find the Root Cause & Beat the Blind Test',
      concept: 'Root-Cause Repair & Unseen Holdout Generalization',
      steps: [
        {
          mood: 'greet',
          text: 'Welcome to the Night-Shift Dock! Each mechanical monster brings a broken ticket. In Turn 1, spot which ship cabin caused the fault and play a matching card!',
        },
        {
          mood: 'point',
          text: 'Watch out for the free "Single-Case Hard Patch": it only memorizes one answer and fails when Turn 2 swaps in a brand-new unseen ticket! Repair the real mechanism to win!',
        },
      ],
      actionPrompt: 'Step 1: Read the monster symptom above, lock the faulty cabin in Turn 1, then beat Turn 2 without the 0-cost patch!',
      hints: [
        'Match the symptom: outdated or buried pages go to Archive Airship, bad dispatches to Safety Arms, math slips to Reasoning Foundry, flattery to Compass.',
        'Skip the 0-cost patch in Turn 2! Play the true mechanism combo to ace the unseen blind test!',
      ],
      reactions: {
        turn1Lock: 'Cabin locked! Turn 2 swaps in a brand-new unseen ticket. Play the true mechanism combo now!',
        trapPatch: 'Caught by the blind test! The 0-cost patch only memorized one ticket. Switch to the true fix!',
        wrongOrgan: 'Hmm, the fault lives in a different cabin! Re-read the symptom above and try its matching card!',
        cardGood: 'Direct hit! "{label}" repairs the real mechanism and cracks the monster armor!',
        clear: 'Monster defeated! Fixing the underlying mechanism passed the unseen blind test cleanly!',
      },
    },
    highlightTargets: ['hud:bossHud', 'tray:handTray'],
  },

  forge: {
    key: 'forge',
    stationIndex: 8,
    zh: {
      badge: '第 8 站 · 破晓造物台',
      title: '亲手配料，训练你的小模型',
      concept: '干净教材与 30 步降错训练（模型微调与评测）',
      steps: [
        {
          mood: 'greet',
          text: '终于驶到破晓造物台啦！训练小模型就像带学徒练题：每走一步都会量一量错得有多远，顺着错误越来越少的下坡路一步步把参数调准！',
        },
        {
          mood: 'explain',
          text: '选教材最讲究「干净纯粹」：要是古诗教材里混进炖肉菜谱，练习错误率虽然一路下降，一上真考场写秋月诗就会离谱地冒出八角桂皮！',
        },
      ],
      actionPrompt: '第 1 步：选一套教材和 4 大核心部件，启动 30 步训练看两条错误曲线，再亲自出题考考你的小模型！',
      hints: [
        '试试把「古风纯净诗卷」和「菜谱混杂诗卷」分别训练对比，观察验证曲线是不是往回翘！',
        '选好纯净教材并装齐开卷查书、逐行验算和独立安检，就能造出高分全能小船，还能用星火币换烫金卡框！',
      ],
      reactions: {
        forgeClean: '太漂亮了！训练和考场两条错误曲线一起稳步下降，干净教材就是不一样！',
        forgeDirty: '快看曲线分叉啦！教材里混进菜谱噪声，练习越背越熟，真考场反而跑偏串味了！',
        cardGood: '部件装好啦！「{label}」已经接入你的专属小模型！',
        clear: '恭喜破晓造物主！你亲手从零组装并训出了一艘经得起盲测考验的专属小模型！',
      },
    },
    en: {
      badge: 'Station 8 · Dawn Forge',
      title: 'Pick Clean Data & Train Your Mini AI',
      concept: 'Clean Corpus & 30-Step Training Loop',
      steps: [
        {
          mood: 'greet',
          text: 'Welcome to the Dawn Forge! Training a small model is like coaching an apprentice: each step measures errors and nudges weights downhill toward better answers!',
        },
        {
          mood: 'explain',
          text: 'Clean textbooks are the secret: if cooking recipes sneak into a poetry set, practice errors fall while real exam tests suddenly drop stew spices into moonlit poems!',
        },
      ],
      actionPrompt: 'Step 1: Pick a dataset and 4 ship modules, run the 30-step training curve, then quiz your mini AI live!',
      hints: [
        'Compare "Clean Classical Verse" against "Recipe-Tainted Verse" to see the validation curve rebound!',
        'Pair clean data with retrieval, step verification, and safety guards to forge a top-scoring model!',
      ],
      reactions: {
        forgeClean: 'Gorgeous curves! Both training and validation error descend smoothly on clean data!',
        forgeDirty: 'Watch the curves split! Recipe noise made practice easy while real exam scores drifted!',
        cardGood: 'Module fitted! "{label}" is now wired into your custom mini AI!',
        clear: 'Hail the Dawn Architect! You assembled and trained a trustworthy mini AI from scratch!',
      },
    },
    highlightTargets: ['dock:cabinDock'],
  },
};

function normalizeStationKey(input, actIdx = 0) {
  if (input && typeof input === 'object') {
    const raw = input.stationKey || input.destKey || input.key || 'island-1';
    const act = Number.isFinite(Number(input.actIdx)) ? Number(input.actIdx) : (Number(input.chapterIdx) || 0);
    return normalizeStationKey(raw, act);
  }
  if (typeof input === 'number') {
    const map = ['island-1-0', 'island-2', 'island-3', 'island-4', 'island-5', 'island-6', 'clinic', 'forge'];
    return map[Math.max(0, Math.min(map.length - 1, Math.floor(input)))] || 'island-1-0';
  }
  const s = String(input || 'island-1-0').trim();
  if (STATION_SCRIPTS[s]) return s;
  if (s === 'island-1' || s === 'ch1' || s === 'i1') {
    const a = Math.max(0, Math.min(2, Math.floor(Number(actIdx) || 0)));
    return 'island-1-' + a;
  }
  if (s === 'ch2') return 'island-1-1';
  if (s === 'ch3') return 'island-1-2';
  const m = s.match(/^i([2-6])$/);
  if (m) return 'island-' + m[1];
  return 'island-1-0';
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatTemplate(tpl, vars = {}) {
  return String(tpl || '').replace(/\{(\w+)\}/g, (_, k) => (vars[k] !== undefined ? String(vars[k]) : ''));
}

// Inline crisp SVG icons for tutor buttons (0 Unicode emoji)
const BTN_SVGS = {
  arrow: '<svg class="tc-npc-ico" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h9M8.5 3.5L13 8l-4.5 4.5" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  spark: '<svg class="tc-npc-ico" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1.5l1.7 4.8L14.5 8l-4.8 1.7L8 14.5l-1.7-4.8L1.5 8l4.8-1.7z" fill="currentColor"/></svg>',
  replay: '<svg class="tc-npc-ico" viewBox="0 0 16 16" aria-hidden="true"><path d="M3.2 7.8a4.8 4.8 0 1 1 1.4 3.5M3.2 4.2v3.6h3.6" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  bulb: '<svg class="tc-npc-ico" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2a4 4 0 0 0-2.5 7.1c.5.4.8 1 .8 1.6v.5h3.4v-.5c0-.6.3-1.2.8-1.6A4 4 0 0 0 8 2z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M6.4 13.4h3.2" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
  collapse: '<svg class="tc-npc-ico" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6.5l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  close: '<svg class="tc-npc-ico" viewBox="0 0 16 16" aria-hidden="true"><path d="M4.2 4.2l7.6 7.6M11.8 4.2l-7.6 7.6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
};

/**
 * Render multi-layered animated inline SVG portrait of Hearth Spirit Gudu.
 * Unique idPrefix prevents SVG gradient ID collisions when multiple instances mount.
 */
export function renderGuduAvatarSvg(mood = 'greet', opts = {}) {
  const m = NPC_MOODS.includes(mood) ? mood : 'greet';
  const p = String(opts.idPrefix || 'gd-').replace(/[^a-zA-Z0-9_-]/g, '');
  const compact = !!opts.compact;

  // Dynamic facial expressions per mood
  let faceSvg = '';
  if (m === 'cheer') {
    faceSvg =
      '<g class="tc-gudu-face">' +
        '<path d="M45 64 Q50 57 55 64" fill="none" stroke="#361808" stroke-width="3.2" stroke-linecap="round"/>' +
        '<path d="M65 64 Q70 57 75 64" fill="none" stroke="#361808" stroke-width="3.2" stroke-linecap="round"/>' +
        '<ellipse cx="43.5" cy="70.5" rx="4.6" ry="2.6" fill="#ff7354" opacity="0.72"/>' +
        '<ellipse cx="76.5" cy="70.5" rx="4.6" ry="2.6" fill="#ff7354" opacity="0.72"/>' +
        '<path d="M51 71 Q60 82 69 71 Z" fill="#5e1f0e" stroke="#361808" stroke-width="1.8" stroke-linejoin="round"/>' +
        '<path d="M55 75.5 Q60 79.5 65 75.5" fill="none" stroke="#ff9676" stroke-width="2" stroke-linecap="round"/>' +
      '</g>';
  } else if (m === 'think') {
    faceSvg =
      '<g class="tc-gudu-face">' +
        '<path d="M44 55 Q50 53 55 56" fill="none" stroke="#5c280a" stroke-width="2.2" stroke-linecap="round"/>' +
        '<path d="M65 53 Q71 49 77 53" fill="none" stroke="#5c280a" stroke-width="2.2" stroke-linecap="round"/>' +
        '<g class="tc-gudu-eyes">' +
          '<ellipse cx="50" cy="63" rx="4.3" ry="5" fill="#2c1408"/>' +
          '<ellipse cx="70" cy="63" rx="4.3" ry="5" fill="#2c1408"/>' +
          '<circle cx="51.6" cy="60.6" r="1.8" fill="#fffdf2"/>' +
          '<circle cx="71.6" cy="60.6" r="1.8" fill="#fffdf2"/>' +
        '</g>' +
        '<ellipse cx="43.5" cy="70" rx="3.8" ry="2.2" fill="#ff7c5c" opacity="0.52"/>' +
        '<ellipse cx="76.5" cy="70" rx="3.8" ry="2.2" fill="#ff7c5c" opacity="0.52"/>' +
        '<path d="M56 74 Q60 71.5 64 74" fill="none" stroke="#3b1b0a" stroke-width="2.4" stroke-linecap="round"/>' +
        '<circle cx="88" cy="40" r="2.6" fill="#fff0b8" opacity="0.9"/>' +
        '<circle cx="95" cy="31" r="3.6" fill="#ffe188" opacity="0.88"/>' +
        '<circle cx="101" cy="21" r="2.1" fill="#ffd26a" opacity="0.75"/>' +
      '</g>';
  } else if (m === 'point') {
    faceSvg =
      '<g class="tc-gudu-face">' +
        '<path d="M44 55 L55 57.5" fill="none" stroke="#5c280a" stroke-width="2.2" stroke-linecap="round"/>' +
        '<path d="M65 56.5 L76 54" fill="none" stroke="#5c280a" stroke-width="2.2" stroke-linecap="round"/>' +
        '<g class="tc-gudu-eyes">' +
          '<ellipse cx="51" cy="63.5" rx="4.5" ry="5.2" fill="#2c1408"/>' +
          '<ellipse cx="71.5" cy="63.5" rx="4.5" ry="5.2" fill="#2c1408"/>' +
          '<circle cx="52.8" cy="61.5" r="1.9" fill="#fffdf2"/>' +
          '<circle cx="73.3" cy="61.5" r="1.9" fill="#fffdf2"/>' +
          '<circle cx="49.5" cy="66" r="0.9" fill="#ffd88c"/>' +
          '<circle cx="70" cy="66" r="0.9" fill="#ffd88c"/>' +
        '</g>' +
        '<ellipse cx="44" cy="70.5" rx="4" ry="2.2" fill="#ff7a58" opacity="0.6"/>' +
        '<ellipse cx="77" cy="70.5" rx="4" ry="2.2" fill="#ff7a58" opacity="0.6"/>' +
        '<path d="M54 72.5 Q61 77.5 67 72" fill="none" stroke="#3b1b0a" stroke-width="2.5" stroke-linecap="round"/>' +
      '</g>';
  } else if (m === 'explain') {
    faceSvg =
      '<g class="tc-gudu-face">' +
        '<path d="M44 55 Q50 52 55 55" fill="none" stroke="#5c280a" stroke-width="2" stroke-linecap="round"/>' +
        '<path d="M65 55 Q70 52 76 55" fill="none" stroke="#5c280a" stroke-width="2" stroke-linecap="round"/>' +
        '<g class="tc-gudu-eyes">' +
          '<ellipse cx="50" cy="63.5" rx="4.6" ry="5.4" fill="#2c1408"/>' +
          '<ellipse cx="70" cy="63.5" rx="4.6" ry="5.4" fill="#2c1408"/>' +
          '<circle cx="48.5" cy="61.2" r="1.9" fill="#fffdf2"/>' +
          '<circle cx="68.5" cy="61.2" r="1.9" fill="#fffdf2"/>' +
          '<circle cx="51.6" cy="65.8" r="0.95" fill="#ffe19e"/>' +
          '<circle cx="71.6" cy="65.8" r="0.95" fill="#ffe19e"/>' +
        '</g>' +
        '<ellipse cx="43" cy="70.5" rx="4.2" ry="2.3" fill="#ff7854" opacity="0.58"/>' +
        '<ellipse cx="77" cy="70.5" rx="4.2" ry="2.3" fill="#ff7854" opacity="0.58"/>' +
        '<ellipse cx="60" cy="74.5" rx="4.2" ry="3.2" fill="#5e1f0e" stroke="#361808" stroke-width="1.6"/>' +
      '</g>';
  } else {
    // greet & idle
    faceSvg =
      '<g class="tc-gudu-face">' +
        '<g class="tc-gudu-eyes">' +
          '<ellipse cx="50" cy="63.5" rx="4.7" ry="5.6" fill="#2c1408"/>' +
          '<ellipse cx="70" cy="63.5" rx="4.7" ry="5.6" fill="#2c1408"/>' +
          '<circle cx="48.5" cy="61" r="2" fill="#fffdf2"/>' +
          '<circle cx="68.5" cy="61" r="2" fill="#fffdf2"/>' +
          '<circle cx="51.8" cy="66" r="1" fill="#ffe19e"/>' +
          '<circle cx="71.8" cy="66" r="1" fill="#ffe19e"/>' +
        '</g>' +
        '<ellipse cx="42.8" cy="70.5" rx="4.4" ry="2.4" fill="#ff7854" opacity="0.64"/>' +
        '<ellipse cx="77.2" cy="70.5" rx="4.4" ry="2.4" fill="#ff7854" opacity="0.64"/>' +
        '<path d="M53 72.5 Q60 79 67 72.5" fill="none" stroke="#3b1b0a" stroke-width="2.6" stroke-linecap="round"/>' +
      '</g>';
  }

  // Little flame-hands & mood props
  let handsSvg = '';
  if (m === 'greet') {
    handsSvg =
      '<g class="tc-gudu-hand-l tc-hand-wave">' +
        '<path d="M31 66 C21 58 18 46 25 40 C30 43 32 52 36 59 Z" fill="url(#' + p + 'hand)" stroke="#8c3b0e" stroke-width="1.5" stroke-linejoin="round"/>' +
      '</g>' +
      '<g class="tc-gudu-hand-r">' +
        '<path d="M87 69 C95 72 99 79 93 84 C88 83 84 78 82 73 Z" fill="url(#' + p + 'hand)" stroke="#8c3b0e" stroke-width="1.5" stroke-linejoin="round"/>' +
      '</g>';
  } else if (m === 'explain') {
    handsSvg =
      '<g class="tc-gudu-hand-l tc-hand-talk">' +
        '<path d="M32 69 C22 67 17 59 23 54 C28 55 32 61 36 65 Z" fill="url(#' + p + 'hand)" stroke="#8c3b0e" stroke-width="1.5"/>' +
        '<rect x="14" y="45" width="13" height="10" rx="2.5" fill="#fff4d2" stroke="#8a521b" stroke-width="1.4" transform="rotate(-12 20 50)"/>' +
        '<line x1="17" y1="49" x2="24" y2="48" stroke="#c87b28" stroke-width="1.2" stroke-linecap="round"/>' +
        '<line x1="17.5" y1="52" x2="23.5" y2="51" stroke="#c87b28" stroke-width="1.2" stroke-linecap="round"/>' +
      '</g>' +
      '<g class="tc-gudu-hand-r tc-hand-talk-r">' +
        '<path d="M88 67 C97 62 102 54 96 49 C91 52 87 58 84 63 Z" fill="url(#' + p + 'hand)" stroke="#8c3b0e" stroke-width="1.5"/>' +
      '</g>';
  } else if (m === 'point') {
    handsSvg =
      '<g class="tc-gudu-hand-l">' +
        '<path d="M33 70 C25 74 23 80 29 84 C34 83 37 78 39 74 Z" fill="url(#' + p + 'hand)" stroke="#8c3b0e" stroke-width="1.5"/>' +
      '</g>' +
      '<g class="tc-gudu-hand-r tc-hand-point">' +
        '<path d="M86 65 C96 60 105 56 109 58 C106 64 96 70 86 72 Z" fill="url(#' + p + 'hand)" stroke="#8c3b0e" stroke-width="1.5" stroke-linejoin="round"/>' +
        '<path d="M108 50 l1.6 4.2 4.2 1.6-4.2 1.6-1.6 4.2-1.6-4.2-4.2-1.6 4.2-1.6z" fill="#fff1a8"/>' +
      '</g>';
  } else if (m === 'cheer') {
    handsSvg =
      '<g class="tc-gudu-hand-l tc-hand-cheer-l">' +
        '<path d="M33 63 C22 53 18 41 25 35 C31 39 34 49 38 58 Z" fill="url(#' + p + 'hand)" stroke="#8c3b0e" stroke-width="1.5"/>' +
      '</g>' +
      '<g class="tc-gudu-hand-r tc-hand-cheer-r">' +
        '<path d="M87 63 C98 53 102 41 95 35 C89 39 86 49 82 58 Z" fill="url(#' + p + 'hand)" stroke="#8c3b0e" stroke-width="1.5"/>' +
      '</g>' +
      '<path class="tc-gudu-star1" d="M24 25 l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#ffe999"/>' +
      '<path class="tc-gudu-star2" d="M96 24 l1.8 4.4 4.4 1.8-4.4 1.8-1.8 4.4-1.8-4.4-4.4-1.8 4.4-1.8z" fill="#7fe0cf"/>';
  } else if (m === 'think') {
    handsSvg =
      '<g class="tc-gudu-hand-l">' +
        '<path d="M36 74 C40 80 49 82 54 78 C51 73 44 71 39 70 Z" fill="url(#' + p + 'hand)" stroke="#8c3b0e" stroke-width="1.5"/>' +
      '</g>' +
      '<g class="tc-gudu-hand-r">' +
        '<path d="M86 71 C93 74 96 81 91 85 C86 84 82 79 81 74 Z" fill="url(#' + p + 'hand)" stroke="#8c3b0e" stroke-width="1.5"/>' +
      '</g>';
  } else {
    handsSvg =
      '<g class="tc-gudu-hand-l">' +
        '<path d="M33 70 C24 72 22 79 27 83 C32 82 36 78 38 74 Z" fill="url(#' + p + 'hand)" stroke="#8c3b0e" stroke-width="1.5"/>' +
      '</g>' +
      '<g class="tc-gudu-hand-r">' +
        '<path d="M87 70 C96 72 98 79 93 83 C88 82 84 78 82 74 Z" fill="url(#' + p + 'hand)" stroke="#8c3b0e" stroke-width="1.5"/>' +
      '</g>';
  }

  return (
    '<svg class="tc-gudu-svg" viewBox="0 0 120 120" role="img" aria-hidden="true">' +
      '<defs>' +
        '<radialGradient id="' + p + 'bg" cx="50%" cy="56%" r="54%">' +
          '<stop offset="0%" stop-color="#1c564f"/>' +
          '<stop offset="68%" stop-color="#0f3236"/>' +
          '<stop offset="100%" stop-color="#0a1c2d"/>' +
        '</radialGradient>' +
        '<radialGradient id="' + p + 'aura" cx="50%" cy="58%" r="48%">' +
          '<stop offset="0%" stop-color="#ffd978" stop-opacity="0.58"/>' +
          '<stop offset="56%" stop-color="#ff8533" stop-opacity="0.22"/>' +
          '<stop offset="100%" stop-color="#ff8533" stop-opacity="0"/>' +
        '</radialGradient>' +
        '<linearGradient id="' + p + 'outer" x1="0" y1="0" x2="0" y2="1">' +
          '<stop offset="0%" stop-color="#ffd15c"/>' +
          '<stop offset="48%" stop-color="#ff8e2b"/>' +
          '<stop offset="100%" stop-color="#d64218"/>' +
        '</linearGradient>' +
        '<linearGradient id="' + p + 'mid" x1="0" y1="0" x2="0" y2="1">' +
          '<stop offset="0%" stop-color="#fff09c"/>' +
          '<stop offset="58%" stop-color="#ffb842"/>' +
          '<stop offset="100%" stop-color="#f06a24"/>' +
        '</linearGradient>' +
        '<radialGradient id="' + p + 'core" cx="50%" cy="62%" r="44%">' +
          '<stop offset="0%" stop-color="#fffdf0"/>' +
          '<stop offset="68%" stop-color="#ffe794"/>' +
          '<stop offset="100%" stop-color="#ffba4a" stop-opacity="0"/>' +
        '</radialGradient>' +
        '<linearGradient id="' + p + 'hand" x1="0" y1="0" x2="1" y2="1">' +
          '<stop offset="0%" stop-color="#ffe082"/>' +
          '<stop offset="100%" stop-color="#ff832e"/>' +
        '</linearGradient>' +
      '</defs>' +
      '<circle cx="60" cy="60" r="56" fill="url(#' + p + 'bg)" stroke="#e5ba6e" stroke-width="' + (compact ? '3.4' : '2.8') + '"/>' +
      '<circle cx="60" cy="60" r="51" fill="none" stroke="rgba(255,232,174,0.34)" stroke-width="1" stroke-dasharray="4 5"/>' +
      '<circle class="tc-gudu-aura" cx="60" cy="66" r="44" fill="url(#' + p + 'aura)"/>' +
      // Coal hearth bed at base
      '<g class="tc-gudu-hearth">' +
        '<ellipse cx="60" cy="95" rx="34" ry="9" fill="#2c1710" stroke="#7d4a26" stroke-width="1.5"/>' +
        '<path d="M35 94 L46 88 L56 95 L44 99 Z" fill="#4f2616" stroke="#ff9642" stroke-width="0.9"/>' +
        '<path d="M54 96 L64 89 L76 95 L63 100 Z" fill="#462114" stroke="#ffb352" stroke-width="0.9"/>' +
        '<path d="M72 95 L82 89 L89 94 L79 98 Z" fill="#3f1e12" stroke="#ff8b38" stroke-width="0.8"/>' +
      '</g>' +
      // Multi-layer animated flame body
      '<g class="tc-gudu-body">' +
        '<path class="tc-gudu-flame-outer" d="M60 15 C69 29 86 38 89 59 C92 78 79 93 60 93 C41 93 28 78 31 59 C34 38 51 29 60 15 Z" fill="url(#' + p + 'outer)" stroke="#ffe099" stroke-width="1.3"/>' +
        '<path class="tc-gudu-flame-tuft" d="M60 13 C64 22 72 25 70 36 C65 30 62 32 60 24 C57 32 52 31 48 39 C47 28 54 22 60 13 Z" fill="#ffe68a"/>' +
        '<path class="tc-gudu-flame-mid" d="M60 28 C67 39 79 47 80 63 C81 78 72 89 60 89 C48 89 39 78 40 63 C41 47 53 39 60 28 Z" fill="url(#' + p + 'mid)"/>' +
        '<ellipse class="tc-gudu-flame-core" cx="60" cy="69" rx="19" ry="18" fill="url(#' + p + 'core)"/>' +
        faceSvg +
        handsSvg +
      '</g>' +
      // Floating rising ember sparks
      '<circle class="tc-gudu-ember tc-ember-1" cx="34" cy="44" r="2.2" fill="#ffe799"/>' +
      '<circle class="tc-gudu-ember tc-ember-2" cx="86" cy="40" r="1.9" fill="#ffd26a"/>' +
      '<circle class="tc-gudu-ember tc-ember-3" cx="44" cy="24" r="1.6" fill="#fff2be"/>' +
      '<circle class="tc-gudu-ember tc-ember-4" cx="76" cy="26" r="1.7" fill="#7fe0cf"/>' +
    '</svg>'
  );
}

export function createNpcTutor(opts = {}) {
  const {
    container = null,
    getLang = () => 'zh-CN',
    audio = null,
    onStepAction = null,
    onHighlightTargets = null,
    onMoodChange = null,
    onCollapseChange = null,
    initialVisible = true,
    initialCollapsed = false,
    defaultStation = 'island-1-0',
  } = opts;

  let rootEl = null;
  let dockEl = null;
  let fabEl = null;
  let bubbleEl = null;

  let stationKey = normalizeStationKey(defaultStation);
  let phase = 'briefing'; // 'briefing' | 'action' | 'hint' | 'live'
  let stepIndex = 0;
  let hintIndex = -1;
  let mood = 'greet';
  let collapsed = !!initialCollapsed;
  let visible = !!initialVisible;
  let liveText = '';
  let liveTimer = null;
  let hasUnread = false;

  const seenStations = new Set();
  try {
    const raw = window.localStorage.getItem(SEEN_STORAGE_KEY);
    if (raw) {
      const arr = JSON.parse(raw);
      if (Array.isArray(arr)) arr.forEach(k => seenStations.add(String(k)));
    }
  } catch (_) {}

  function persistSeen() {
    try {
      window.localStorage.setItem(SEEN_STORAGE_KEY, JSON.stringify([...seenStations]));
    } catch (_) {}
  }

  function langKey() {
    const raw = typeof getLang === 'function' ? getLang() : 'zh-CN';
    return String(raw || '').toLowerCase().startsWith('en') ? 'en' : 'zh';
  }

  function uiText() {
    return UI_COPY[langKey()] || UI_COPY.zh;
  }

  function getScript(key = stationKey) {
    const k = normalizeStationKey(key);
    return STATION_SCRIPTS[k] || STATION_SCRIPTS['island-1-0'];
  }

  function playChime(m = mood) {
    if (!audio) return;
    if (typeof audio.npcChime === 'function') {
      audio.npcChime(m);
    } else if (typeof audio.ui === 'function') {
      audio.ui();
    }
  }

  function emitMood(nextMood) {
    const valid = NPC_MOODS.includes(nextMood) ? nextMood : 'greet';
    mood = valid;
    if (typeof onMoodChange === 'function') {
      try {
        onMoodChange(valid, { stationKey, phase });
      } catch (_) {}
    }
  }

  function clearLiveTimer() {
    if (liveTimer) {
      clearTimeout(liveTimer);
      liveTimer = null;
    }
  }

  function ensureMounted() {
    if (rootEl) return;
    if (typeof document === 'undefined') return;
    const host = container || document.body;
    rootEl = document.createElement('div');
    rootEl.className = 'tc-npc-root';
    rootEl.dataset.station = stationKey;
    rootEl.dataset.mood = mood;

    dockEl = document.createElement('section');
    dockEl.className = 'tc-npc-dock';
    dockEl.setAttribute('role', 'region');
    dockEl.setAttribute('aria-live', 'polite');

    fabEl = document.createElement('button');
    fabEl.type = 'button';
    fabEl.className = 'tc-npc-fab';

    bubbleEl = document.createElement('div');
    bubbleEl.className = 'tc-npc-bubble hidden';
    bubbleEl.setAttribute('role', 'status');
    bubbleEl.setAttribute('aria-live', 'polite');

    rootEl.appendChild(dockEl);
    rootEl.appendChild(fabEl);
    rootEl.appendChild(bubbleEl);
    host.appendChild(rootEl);

    fabEl.addEventListener('click', () => {
      playChime('greet');
      expand();
    });

    bubbleEl.addEventListener('click', () => {
      playChime('greet');
      hideBubble();
      expand();
    });
  }

  function hideBubble() {
    clearLiveTimer();
    if (bubbleEl) bubbleEl.classList.add('hidden');
  }

  function renderDock() {
    ensureMounted();
    if (!rootEl || !dockEl || !fabEl) return;

    const ui = uiText();
    const script = getScript();
    const pack = script[langKey()] || script.zh;
    const steps = pack.steps || [];
    const totalSteps = Math.max(1, steps.length);

    rootEl.classList.toggle('hidden', !visible);
    rootEl.classList.toggle('is-collapsed', collapsed);
    rootEl.classList.toggle('is-action-mode', phase === 'action' || phase === 'hint' || phase === 'live');
    rootEl.dataset.station = stationKey;
    rootEl.dataset.mood = mood;

    dockEl.setAttribute('aria-label', ui.dockAria);
    fabEl.setAttribute('aria-label', ui.btnExpandAria);

    // Render floating collapsed fireball orb
    fabEl.innerHTML =
      '<span class="tc-npc-fab-avatar" data-mood="' + mood + '">' +
        renderGuduAvatarSvg(mood, { idPrefix: 'gd-fab-', compact: true }) +
      '</span>' +
      '<span class="tc-npc-fab-tag">' + escapeHtml(ui.fabLabel) + '</span>' +
      (hasUnread ? '<span class="tc-npc-fab-dot" aria-hidden="true"></span>' : '');

    // Determine active speech text and phase tag
    let tagLabel = ui.stepTag(Math.min(stepIndex + 1, totalSteps), totalSteps);
    let bodyText = (steps[Math.min(stepIndex, totalSteps - 1)] || {}).text || pack.actionPrompt;
    let showConceptPill = false;

    if (phase === 'action') {
      tagLabel = ui.actionTag;
      bodyText = pack.actionPrompt;
      showConceptPill = true;
    } else if (phase === 'hint') {
      const hints = pack.hints || [ui.defaultHint];
      const hIdx = Math.max(0, hintIndex % hints.length);
      tagLabel = ui.hintTag(hIdx + 1, hints.length);
      bodyText = hints[hIdx] || ui.defaultHint;
      showConceptPill = true;
    } else if (phase === 'live' && liveText) {
      tagLabel = ui.liveTag;
      bodyText = liveText;
      showConceptPill = true;
    } else if (stepIndex >= totalSteps - 1) {
      showConceptPill = true;
    }

    // Step indicator dots (for briefing mode)
    let dotsHtml = '';
    if (phase === 'briefing') {
      dotsHtml = '<div class="tc-npc-dots" aria-hidden="true">';
      for (let i = 0; i < totalSteps; i++) {
        dotsHtml += '<span class="tc-npc-dot' + (i === stepIndex ? ' is-active' : (i < stepIndex ? ' is-done' : '')) + '"></span>';
      }
      dotsHtml += '</div>';
    }

    // Primary and secondary buttons
    let actionsHtml = '';
    if (phase === 'briefing') {
      const isLastBriefing = stepIndex >= totalSteps - 1;
      actionsHtml =
        '<button type="button" class="tc-npc-btn tc-npc-btn-primary" data-npc-act="' + (isLastBriefing ? 'start' : 'next') + '">' +
          (isLastBriefing ? BTN_SVGS.spark : BTN_SVGS.arrow) +
          '<span>' + escapeHtml(isLastBriefing ? ui.btnStart : ui.btnNext) + '</span>' +
        '</button>' +
        '<button type="button" class="tc-npc-btn tc-npc-btn-ghost" data-npc-act="hint">' +
          BTN_SVGS.bulb + '<span>' + escapeHtml(ui.btnHint) + '</span>' +
        '</button>';
    } else {
      actionsHtml =
        '<button type="button" class="tc-npc-btn tc-npc-btn-ghost" data-npc-act="replay">' +
          BTN_SVGS.replay + '<span>' + escapeHtml(ui.btnReplay) + '</span>' +
        '</button>' +
        '<button type="button" class="tc-npc-btn tc-npc-btn-accent" data-npc-act="hint">' +
          BTN_SVGS.bulb + '<span>' + escapeHtml(ui.btnHint) + '</span>' +
        '</button>';
    }

    const moodLabel = (ui.moodLabels && ui.moodLabels[mood]) || '';
    const conceptHtml = showConceptPill && pack.concept
      ? '<div class="tc-npc-concept"><span class="tc-npc-concept-k">' + escapeHtml(ui.conceptPrefix) + '</span><span>' + escapeHtml(pack.concept) + '</span></div>'
      : '';

    dockEl.innerHTML =
      '<div class="tc-npc-frame">' +
        '<div class="tc-npc-avatar-col">' +
          '<div class="tc-npc-avatar" data-mood="' + mood + '">' +
            renderGuduAvatarSvg(mood, { idPrefix: 'gd-dock-' }) +
          '</div>' +
          '<div class="tc-npc-mood-pill">' + escapeHtml(moodLabel) + '</div>' +
        '</div>' +
        '<div class="tc-npc-main">' +
          '<div class="tc-npc-head">' +
            '<div class="tc-npc-id">' +
              '<span class="tc-npc-name">' + escapeHtml(ui.name) + '</span>' +
              '<span class="tc-npc-station-tag">' + escapeHtml(pack.badge) + '</span>' +
            '</div>' +
            '<button type="button" class="tc-npc-min-btn" data-npc-act="collapse" aria-label="' + escapeHtml(ui.btnCollapseAria) + '">' +
              BTN_SVGS.collapse + '<span>' + escapeHtml(ui.btnCollapse) + '</span>' +
            '</button>' +
          '</div>' +
          '<div class="tc-npc-subhead">' +
            '<span class="tc-npc-phase-tag">' + escapeHtml(tagLabel) + '</span>' +
            '<span class="tc-npc-title">' + escapeHtml(pack.title) + '</span>' +
            dotsHtml +
          '</div>' +
          '<p class="tc-npc-speech">' + escapeHtml(bodyText) + '</p>' +
          conceptHtml +
          '<div class="tc-npc-actions">' + actionsHtml + '</div>' +
        '</div>' +
      '</div>';

    // Bind button events
    dockEl.querySelectorAll('[data-npc-act]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const act = btn.getAttribute('data-npc-act');
        if (act === 'next') nextStep();
        else if (act === 'start') startHandsOn();
        else if (act === 'replay') replay();
        else if (act === 'hint') showHint();
        else if (act === 'collapse') collapse();
      });
    });
  }

  function showBubble(text, moodName = 'cheer', duration = 4600) {
    ensureMounted();
    if (!bubbleEl || !visible) return;
    clearLiveTimer();
    const ui = uiText();
    bubbleEl.dataset.mood = moodName;
    bubbleEl.innerHTML =
      '<div class="tc-npc-bubble-head">' +
        '<span class="tc-npc-bubble-name">' + escapeHtml(ui.name) + '</span>' +
        '<span class="tc-npc-bubble-close" aria-hidden="true">' + BTN_SVGS.close + '</span>' +
      '</div>' +
      '<div class="tc-npc-bubble-text">' + escapeHtml(text) + '</div>';
    bubbleEl.classList.remove('hidden');
    if (duration > 0) {
      liveTimer = setTimeout(() => {
        if (bubbleEl) bubbleEl.classList.add('hidden');
        liveTimer = null;
      }, duration);
    }
  }

  function startHandsOn() {
    const script = getScript();
    phase = 'action';
    seenStations.add(stationKey);
    persistSeen();
    emitMood('point');
    playChime('point');
    renderDock();

    const targets = Array.isArray(script.highlightTargets) ? [...script.highlightTargets] : [];
    if (typeof onHighlightTargets === 'function') {
      try {
        onHighlightTargets(targets, { stationKey, phase: 'action', reason: 'start' });
      } catch (_) {}
    }
    if (typeof onStepAction === 'function') {
      try {
        onStepAction({ stationKey, phase: 'start', highlightTargets: targets });
      } catch (_) {}
    }
  }

  function nextStep() {
    const script = getScript();
    const pack = script[langKey()] || script.zh;
    const steps = pack.steps || [];
    if (phase !== 'briefing') {
      startHandsOn();
      return;
    }
    if (stepIndex < steps.length - 1) {
      stepIndex += 1;
      const nextMood = (steps[stepIndex] && steps[stepIndex].mood) || 'explain';
      emitMood(nextMood);
      playChime(nextMood);
      renderDock();
      if (typeof onStepAction === 'function') {
        try {
          onStepAction({ stationKey, phase: 'briefing', stepIndex });
        } catch (_) {}
      }
    } else {
      startHandsOn();
    }
  }

  function openLesson(keyInput, lessonOpts = {}) {
    const nextKey = normalizeStationKey(keyInput, lessonOpts.actIdx);
    stationKey = nextKey;
    hintIndex = -1;
    liveText = '';
    hideBubble();

    const script = getScript(nextKey);
    const pack = script[langKey()] || script.zh;
    const steps = pack.steps || [];
    const alreadySeen = seenStations.has(nextKey);

    if (lessonOpts.skipBriefing || (lessonOpts.auto && alreadySeen && !lessonOpts.force)) {
      phase = 'action';
      stepIndex = Math.max(0, steps.length - 1);
      emitMood('point');
      if (lessonOpts.auto && alreadySeen && lessonOpts.collapseIfSeen !== false) {
        collapsed = true;
      } else if (lessonOpts.collapsed !== undefined) {
        collapsed = !!lessonOpts.collapsed;
      }
    } else {
      phase = 'briefing';
      stepIndex = 0;
      collapsed = lessonOpts.collapsed === true;
      const firstMood = (steps[0] && steps[0].mood) || 'greet';
      emitMood(firstMood);
      if (!lessonOpts.silent) playChime(firstMood);
    }

    hasUnread = collapsed;
    renderDock();
    return getState();
  }

  function setStation(keyInput, stationOpts = {}) {
    return openLesson(keyInput, { auto: true, ...stationOpts });
  }

  function replay() {
    const script = getScript();
    const pack = script[langKey()] || script.zh;
    const steps = pack.steps || [];
    phase = 'briefing';
    stepIndex = 0;
    hintIndex = -1;
    liveText = '';
    collapsed = false;
    hasUnread = false;
    hideBubble();
    const firstMood = (steps[0] && steps[0].mood) || 'greet';
    emitMood(firstMood);
    playChime(firstMood);
    renderDock();
    if (typeof onStepAction === 'function') {
      try {
        onStepAction({ stationKey, phase: 'replay', stepIndex: 0 });
      } catch (_) {}
    }
  }

  function showHint() {
    const script = getScript();
    const pack = script[langKey()] || script.zh;
    const hints = pack.hints || [];
    hintIndex = hints.length ? (hintIndex + 1) % hints.length : 0;
    phase = 'hint';
    collapsed = false;
    hasUnread = false;
    hideBubble();
    emitMood('point');
    playChime('point');
    renderDock();

    const targets = Array.isArray(script.highlightTargets) ? [...script.highlightTargets] : [];
    if (typeof onHighlightTargets === 'function') {
      try {
        onHighlightTargets(targets, { stationKey, phase: 'hint', hintIndex });
      } catch (_) {}
    }
    if (typeof onStepAction === 'function') {
      try {
        onStepAction({ stationKey, phase: 'hint', hintIndex, highlightTargets: targets });
      } catch (_) {}
    }
  }

  function say(text, sayOpts = {}) {
    const msg = String(text || '').trim();
    if (!msg) return;
    const nextMood = NPC_MOODS.includes(sayOpts.mood) ? sayOpts.mood : 'cheer';
    emitMood(nextMood);
    if (!sayOpts.silent) playChime(nextMood);

    if (sayOpts.autoExpand) {
      collapsed = false;
      hasUnread = false;
    }

    if (collapsed) {
      hasUnread = true;
      liveText = msg;
      renderDock();
      showBubble(msg, nextMood, sayOpts.duration !== undefined ? sayOpts.duration : 4800);
    } else {
      phase = 'live';
      liveText = msg;
      hideBubble();
      renderDock();
      if (sayOpts.duration && sayOpts.duration > 0) {
        clearLiveTimer();
        liveTimer = setTimeout(() => {
          if (phase === 'live') {
            phase = 'action';
            emitMood('idle');
            renderDock();
          }
          liveTimer = null;
        }, sayOpts.duration);
      }
    }

    if (Array.isArray(sayOpts.highlightTargets) && typeof onHighlightTargets === 'function') {
      try {
        onHighlightTargets(sayOpts.highlightTargets, { stationKey, phase: 'live' });
      } catch (_) {}
    }
  }

  function react(eventType, payload = {}) {
    const script = getScript(payload.stationKey || stationKey);
    const pack = script[langKey()] || script.zh;
    const map = pack.reactions || {};
    const raw = map[eventType];
    if (!raw) return false;

    const moodByEvent = {
      pickGood: 'cheer',
      cardGood: 'cheer',
      readyLaunch: 'point',
      tempCool: 'cheer',
      turn1Lock: 'cheer',
      forgeClean: 'cheer',
      clear: 'cheer',
      pickFiller: 'think',
      pickTrap: 'think',
      pickWrong: 'think',
      tempHot: 'think',
      cardCurse: 'point',
      trapPatch: 'think',
      wrongOrgan: 'think',
      forgeDirty: 'think',
    };
    const nextMood = payload.mood || moodByEvent[eventType] || 'explain';
    const text = formatTemplate(raw, payload);
    say(text, {
      mood: nextMood,
      duration: payload.duration !== undefined ? payload.duration : 5200,
      silent: payload.silent,
      autoExpand: payload.autoExpand,
      highlightTargets: payload.highlightTargets,
    });
    return true;
  }

  function setMood(nextMood) {
    emitMood(nextMood);
    renderDock();
  }

  function collapse() {
    collapsed = true;
    hasUnread = false;
    renderDock();
    if (typeof onCollapseChange === 'function') {
      try { onCollapseChange(true); } catch (_) {}
    }
  }

  function expand() {
    collapsed = false;
    hasUnread = false;
    hideBubble();
    renderDock();
    if (typeof onCollapseChange === 'function') {
      try { onCollapseChange(false); } catch (_) {}
    }
  }

  function toggleCollapsed() {
    if (collapsed) expand();
    else collapse();
  }

  function setVisible(nextVisible) {
    visible = !!nextVisible;
    if (!visible) hideBubble();
    renderDock();
  }

  function refreshLanguage() {
    renderDock();
  }

  function resetProgress() {
    seenStations.clear();
    try {
      window.localStorage.removeItem(SEEN_STORAGE_KEY);
    } catch (_) {}
    phase = 'briefing';
    stepIndex = 0;
    hintIndex = -1;
    liveText = '';
    renderDock();
  }

  function getState() {
    return {
      stationKey,
      phase,
      stepIndex,
      hintIndex,
      mood,
      collapsed,
      visible,
      seenStations: [...seenStations],
    };
  }

  function destroy() {
    clearLiveTimer();
    if (rootEl && rootEl.parentNode) {
      rootEl.parentNode.removeChild(rootEl);
    }
    rootEl = null;
    dockEl = null;
    fabEl = null;
    bubbleEl = null;
  }

  ensureMounted();
  renderDock();

  return {
    openLesson,
    setStation,
    nextStep,
    startHandsOn,
    replay,
    showHint,
    say,
    react,
    setMood,
    collapse,
    expand,
    toggleCollapsed,
    show: () => setVisible(true),
    hide: () => setVisible(false),
    setVisible,
    refreshLanguage,
    resetProgress,
    getState,
    destroy,
  };
}
