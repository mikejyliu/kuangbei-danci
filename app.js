(function () {
  "use strict";

  const builtInCards = Array.isArray(window.PHRASE_CARDS) ? window.PHRASE_CARDS : [];
  const phraseExamples = window.PHRASE_EXAMPLES && typeof window.PHRASE_EXAMPLES === "object"
    ? window.PHRASE_EXAMPLES
    : {};
  const STORAGE_KEY = "phrase-context-state-v2";
  const OLD_STORAGE_KEY = "phrase-context-progress-v1";
  const CUSTOM_CARDS_KEY = "phrase-context-custom-cards-v1";
  const DELETED_CARD_IDS_KEY = "phrase-context-deleted-card-ids-v1";
  const BACKUP_DB_NAME = "phrase-context-backup-v1";
  const BACKUP_STORE_NAME = "snapshots";
  const BACKUP_KEY = "latest";
  const BACKGROUND_DB_NAME = "phrase-context-backgrounds-v1";
  const BACKGROUND_STORE_NAME = "backgrounds";
  const HOME_SCENE_KEY = "phrase-context-home-scene-v1";
  const DAY_MS = 24 * 60 * 60 * 1000;
  const STUDY_DAY_START_HOUR = 4;
  const DEFAULT_DAILY_NEW = 5;
  const GAP_MIN = 3;
  const GAP_MAX = 5;
  const EBBINGHAUS_TARGET_RETENTION = 0.9;
  const MAX_CUSTOM_BACKGROUNDS = 20;
  const MAX_BACKGROUND_BYTES = 12 * 1024 * 1024;
  const CURATED_FALLBACK_EXAMPLES = Object.freeze({
    "consist in": [
      { sentence: "Many people believe that happiness can consist in simple acts of kindness.", translation: "很多人认为，幸福可以存在于简单的善举之中。" },
      { sentence: "For this community, real progress will consist in creating opportunities for everyone.", translation: "对这个社区而言，真正的进步将在于为每个人创造机会。" },
      { sentence: "True freedom should consist in the ability to make responsible choices.", translation: "真正的自由应当在于有能力作出负责任的选择。" }
    ],
    "strike a balance between": [
      { sentence: "Parents often need to strike a balance between discipline and warmth.", translation: "父母常常需要在严格与温和之间取得平衡。" },
      { sentence: "The new schedule helps employees strike a balance between work and rest.", translation: "新的作息安排帮助员工在工作和休息之间取得平衡。" },
      { sentence: "We must strike a balance between protecting nature and supporting local businesses.", translation: "我们必须在保护自然与支持本地企业之间取得平衡。" }
    ],
    "pentatonic scale": [
      { sentence: "The song uses a pentatonic scale that gives it a calm folk melody.", translation: "这首歌曲采用五声音阶，因而具有平静的民谣旋律。" },
      { sentence: "She played the tune on a pentatonic scale during music class.", translation: "她在音乐课上用五声音阶演奏了这首曲子。" },
      { sentence: "Many traditional Asian songs are built on a pentatonic scale.", translation: "许多亚洲传统歌曲都以五声音阶为基础。" }
    ],
    "motor control": [
      { sentence: "Regular exercise can improve motor control and physical coordination.", translation: "规律运动会改善运动控制和身体协调能力。" },
      { sentence: "The accident affected his motor control, so he needed physical therapy.", translation: "事故影响了他的运动控制能力，因此他需要接受物理治疗。" },
      { sentence: "Good motor control helps dancers move with precision and confidence.", translation: "良好的运动控制帮助舞者精准而自信地移动。" }
    ],
    "across the board": [
      { sentence: "The company raised salaries across the board after a successful year.", translation: "公司在成功的一年之后全面提高了薪资。" },
      { sentence: "The new safety rules will apply across the board.", translation: "新的安全规则将全面适用。" },
      { sentence: "Test scores improved across the board this semester.", translation: "本学期各项考试成绩都有所提高。" }
    ],
    "serve to do sth": [
      { sentence: "These examples serve to explain how the phrase is used.", translation: "这些例句用于说明这个短语的用法。" },
      { sentence: "The new signs serve to remind visitors to keep the park clean.", translation: "新标牌用于提醒游客保持公园清洁。" },
      { sentence: "A brief summary can serve to clarify the main idea.", translation: "简短的总结可以帮助阐明主要观点。" }
    ],
    "make use of": [
      { sentence: "We should make use of every opportunity to practice speaking.", translation: "我们应当利用每一次练习口语的机会。" },
      { sentence: "The school makes use of the old library as a study center.", translation: "学校把旧图书馆用作学习中心。" },
      { sentence: "She made use of the quiet morning to finish her work.", translation: "她利用安静的早晨完成了工作。" }
    ],
    "entertain guests": [
      { sentence: "They cleaned the living room before they entertained guests.", translation: "他们在招待客人前打扫了客厅。" },
      { sentence: "The restaurant can entertain guests in a private dining room.", translation: "这家餐厅可以在私人餐厅里招待客人。" },
      { sentence: "She enjoys cooking and entertaining guests on weekends.", translation: "她喜欢在周末做饭和招待客人。" }
    ],
    "a rich array of": [
      { sentence: "The market offers a rich array of fresh fruit and vegetables.", translation: "市场提供丰富多样的新鲜水果和蔬菜。" },
      { sentence: "The museum displays a rich array of paintings from different periods.", translation: "博物馆展出各个时期的丰富画作。" },
      { sentence: "Her speech presented a rich array of ideas and practical solutions.", translation: "她的演讲提出了一系列丰富的想法和可行方案。" }
    ],
    "main entrance": [
      { sentence: "We agreed to meet outside the main entrance at noon.", translation: "我们约定中午在主入口外见面。" },
      { sentence: "The main entrance was closed, so visitors used the side door.", translation: "正门关闭了，所以访客走了侧门。" },
      { sentence: "A long stone path leads to the main entrance.", translation: "一条长长的石板路通向大门。" }
    ],
    "be seated": [
      { sentence: "Please be seated while the speaker prepares to begin.", translation: "演讲者准备开始时，请大家就座。" },
      { sentence: "The guests were seated around a large wooden table.", translation: "客人们围坐在一张大木桌旁。" },
      { sentence: "Once everyone was seated, the meeting started.", translation: "所有人都坐下后，会议开始了。" }
    ],
    "serve sth onto": [
      { sentence: "She served the soup onto four warm plates.", translation: "她把汤盛到四个温热的盘子里。" },
      { sentence: "The waiter carefully served the vegetables onto each guest's plate.", translation: "服务员小心地把蔬菜盛到每位客人的盘子里。" },
      { sentence: "He served the rice onto a large shared dish.", translation: "他把米饭盛到一个大盘子里供大家分享。" }
    ],
    "interpersonal interaction": [
      { sentence: "Clear communication is essential for healthy interpersonal interaction.", translation: "清晰沟通对健康的人际交往至关重要。" },
      { sentence: "The workshop used role-play to improve interpersonal interaction.", translation: "工作坊通过角色扮演来改善人际互动。" },
      { sentence: "Remote work can reduce opportunities for spontaneous interpersonal interaction.", translation: "远程工作可能减少自发的人际交往机会。" }
    ],
    "pick himself up": [
      { sentence: "After the fall, he slowly picked himself up and continued walking.", translation: "摔倒后，他慢慢站起身来继续走。" },
      { sentence: "He picked himself up after the setback and tried again.", translation: "经历挫折后，他重新振作并再次尝试。" },
      { sentence: "She encouraged him to pick himself up and focus on the next goal.", translation: "她鼓励他振作起来，专注于下一个目标。" }
    ],
    "in charge of": [
      { sentence: "The senior nurse is in charge of the night shift.", translation: "资深护士负责夜班。", senseIndex: 0 },
      { sentence: "He was put in charge of planning the company's annual event.", translation: "他被安排负责策划公司的年度活动。", senseIndex: 0 },
      { sentence: "The teacher in charge of the trip checked every student's name.", translation: "负责这次旅行的老师核对了每名学生的名字。", senseIndex: 1 }
    ],
    "in the charge of": [
      { sentence: "The museum is in the charge of an experienced curator.", translation: "博物馆由一位经验丰富的馆长负责。", senseIndex: 0 },
      { sentence: "The funds will remain in the charge of the finance committee.", translation: "这些资金将继续由财务委员会管理。", senseIndex: 0 },
      { sentence: "The children were left in the charge of a trusted relative.", translation: "孩子们被交给一位可信的亲属照看。", senseIndex: 1 }
    ]
  });
  const INCOMPLETE_PHRASE_KEYS = new Set([
    "consist in",
    "strike a balance between",
    "make use of",
    "a rich array of",
    "serve sth onto",
    "in charge of",
    "in the charge of"
  ]);
  const SENSE_SYNONYM_GROUPS = [
    ["后来", "之后", "以后", "随后"],
    ["在于", "存在于"],
    ["努力", "尝试"],
    ["掌管", "负责", "管理", "照看"],
    ["卓越", "杰出", "优秀"],
    ["精致", "精美"],
    ["礼貌", "谦恭"],
    ["娱乐", "消遣"],
    ["曲子", "曲调"],
    ["特征", "特质", "素质"],
    ["媒介", "手段"],
    ["重复", "重复性"]
  ];
  let deletedCardIds = loadDeletedCardIds();
  let customCards = loadCustomCards();
  let cards = getVisibleCards();
  let cardMap = new Map(cards.map((card) => [card.id, card]));

  const builtInScenes = [
    { file: "./alpine.jpg", title: "Alpine", meaning: "高山的", ink: "light" },
    { file: "./harbor.jpg", title: "Harbor", meaning: "港湾", ink: "dark" },
    { file: "./bloom.jpg", title: "Bloom", meaning: "开花；绽放", ink: "dark" },
    { file: "./moonlit.jpg", title: "Moonlit", meaning: "月光照耀的", ink: "light" },
    { file: "./glimmer.jpg", title: "Glimmer", meaning: "微光", ink: "light" },
    { file: "./snowfall.jpg", title: "Snowfall", meaning: "降雪", ink: "light" },
    { file: "./sanctuary.jpg", title: "Sanctuary", meaning: "庇护所；圣所", ink: "light" },
    { file: "./moonrise.jpg", title: "Moonrise", meaning: "月升", ink: "light" },
    { file: "./reflection.jpg", title: "Reflection", meaning: "倒影", ink: "light" },
    { file: "./luminous.jpg", title: "Luminous", meaning: "发光的", ink: "dark" },
    { file: "./solitude.jpg", title: "Solitude", meaning: "幽静；独处", ink: "dark" },
    { file: "./aurora.jpg", title: "Aurora", meaning: "极光", ink: "dark" },
    { file: "./twilight.jpg", title: "Twilight", meaning: "暮色", ink: "light" },
    { file: "./beacon.jpg", title: "Beacon", meaning: "灯塔；指路明灯", ink: "dark" },
    { file: "./petrichor.jpg", title: "Petrichor", meaning: "雨后泥土的气息", ink: "light" },
    { file: "./mist.jpg", title: "Mist", meaning: "薄雾", ink: "dark" },
    { file: "./voyage.jpg", title: "Voyage", meaning: "航行", ink: "dark" },
    { file: "./cliffside.jpg", title: "Cliffside", meaning: "悬崖边", ink: "dark" },
    { file: "./starlight.jpg", title: "Starlight", meaning: "星光", ink: "light" },
    { file: "./surge.jpg", title: "Surge", meaning: "涌动", ink: "light" },
    { file: "./meadow.jpg", title: "Meadow", meaning: "草地", ink: "dark" },
    { file: "./autumn.jpg", title: "Autumn", meaning: "秋天", ink: "dark" }
  ];
  let customScenes = [];
  let scenes = [...builtInScenes];

  const screenIds = [
    "home-screen",
    "content-screen",
    "library-screen",
    "progress-screen",
    "quiz-screen",
    "detail-screen",
    "spelling-screen",
    "summary-screen",
    "subpage-screen",
    "audio-screen"
  ];

  const refs = {};
  let state = loadState();
  let toastTimer = null;
  let homeSceneIndex = randomInt(scenes.length);
  let navigationStack = ["home-screen"];
  let activeScreenId = "home-screen";
  let pendingScreenId = null;
  let screenTransition = null;
  let screenTransitionToken = 0;
  let libraryState = { ids: cards.map((card) => card.id), filter: "all", search: "", title: "notes" };
  let libraryIndicatorReady = false;
  let detailState = null;
  let exampleState = null;
  let exampleMotionLocked = false;
  let exampleMotionToken = 0;
  let progressTabSwitching = false;
  let audioState = { ids: [], index: 0, playing: false };
  let speechPlaybackToken = 0;
  let speechStartTimer = null;
  let activeSpeechKey = null;
  let spellingSubmitLockUntil = 0;
  let translationDebounceTimer = null;
  let translationRequestId = 0;
  let translationController = null;
  let translationManuallyEdited = false;
  let addPhraseSubmitting = false;
  let pendingEarlyLearnIds = [];
  let batchAddRunId = 0;
  let backupDbPromise = null;
  let backupTimer = null;
  let backgroundDbPromise = null;
  const translationCache = new Map();
  const exampleGenerationCache = new Map();
  let exampleServiceCooldownUntil = 0;
  const bottomNavToneCache = new Map();
  const sceneImageCache = new Map();
  let bottomNavToneToken = 0;

  function $(id) {
    return document.getElementById(id);
  }

  function cacheRefs() {
    document.querySelectorAll("[id]").forEach((element) => {
      refs[element.id] = element;
    });
  }

  function loadCustomCards() {
    try {
      const saved = JSON.parse(localStorage.getItem(CUSTOM_CARDS_KEY) || "[]");
      if (!Array.isArray(saved)) return [];
      return saved
        .filter((card) => card && typeof card === "object" && card.id && card.phrase && card.meaning)
        .map((card) => normalizeCustomCard(card));
    } catch (_) {
      return [];
    }
  }

  function loadDeletedCardIds() {
    try {
      const saved = JSON.parse(localStorage.getItem(DELETED_CARD_IDS_KEY) || "[]");
      return new Set(Array.isArray(saved) ? saved.map(String) : []);
    } catch (_) {
      return new Set();
    }
  }

  function saveDeletedCardIds() {
    try {
      localStorage.setItem(DELETED_CARD_IDS_KEY, JSON.stringify([...deletedCardIds]));
      scheduleBackupSnapshot();
      return true;
    } catch (_) {
      showToast("无法保存短语库更改，请检查浏览器存储权限");
      return false;
    }
  }

  function getVisibleCards() {
    return [...builtInCards, ...customCards].filter((card) => !deletedCardIds.has(String(card.id)));
  }

  function normalizeCustomCard(card) {
    const phrase = String(card.phrase || "").trim();
    return {
      id: String(card.id),
      phrase,
      target: String(card.target || phrase).trim(),
      sentence: String(card.sentence || `I want to remember the phrase "${phrase}" in a useful context.`).trim(),
      translation: String(card.translation || "例句翻译待补充。").trim(),
      meaning: String(card.meaning || "").trim(),
      source: String(card.source || "自建"),
      examples: Array.isArray(card.examples)
        ? card.examples
          .map((example) => ({
            sentence: String(example?.sentence || "").trim(),
            translation: String(example?.translation || "").trim(),
            target: String(example?.target || phrase).trim()
          }))
          .filter((example) => example.sentence && example.translation)
        : [],
      custom: true,
      createdAt: Number(card.createdAt) || Date.now()
    };
  }

  function saveCustomCards() {
    try {
      localStorage.setItem(CUSTOM_CARDS_KEY, JSON.stringify(customCards));
      scheduleBackupSnapshot();
      return true;
    } catch (_) {
      showToast("无法保存短语，请检查浏览器存储权限");
      return false;
    }
  }

  function refreshCardIndex() {
    cards = getVisibleCards();
    cardMap = new Map(cards.map((card) => [card.id, card]));
  }

  function getCardExamples(card) {
    const examples = [];
    const needsCompletion = phraseRequiresCompletion(card.phrase);
    const hasCuratedExamples = Boolean(CURATED_FALLBACK_EXAMPLES[normalizePhraseKey(card.phrase)]);
    if (needsCompletion && hasCuratedExamples) {
      buildFallbackExamples(card.phrase, card.meaning).forEach((example) => {
        examples.push({
          sentence: example.sentence,
          translation: example.translation,
          target: String(card.target || card.phrase || "").trim()
        });
      });
    }
    if (card.sentence) {
      const sentence = String(card.sentence).trim();
      if (!needsCompletion || isCompleteExampleForPhrase(sentence, card.phrase)) {
        examples.push({
          sentence,
          translation: String(card.translation || "例句翻译待补充。").trim(),
          target: String(card.target || card.phrase || "").trim()
        });
      }
    }
    const extras = Array.isArray(card.examples)
      ? card.examples
      : Array.isArray(phraseExamples[card.id])
        ? phraseExamples[card.id]
        : [];
    extras.forEach((example) => {
      const sentence = String(example?.sentence || "").trim();
      if (!sentence) return;
      if (needsCompletion && !isCompleteExampleForPhrase(sentence, card.phrase)) return;
      examples.push({
        sentence,
        translation: String(example.translation || "例句翻译待补充。").trim(),
        target: String(example.target || card.target || card.phrase || "").trim()
      });
    });
    const uniqueExamples = [];
    const seenSentences = new Set();
    examples.forEach((example) => {
      const key = example.sentence.toLowerCase();
      if (seenSentences.has(key)) return;
      seenSentences.add(key);
      uniqueExamples.push(example);
    });
    if (needsCompletion && !hasCuratedExamples && uniqueExamples.length < 3) {
      buildFallbackExamples(card.phrase, card.meaning).forEach((example) => {
        const key = example.sentence.toLowerCase();
        if (seenSentences.has(key)) return;
        seenSentences.add(key);
        uniqueExamples.push({
          sentence: example.sentence,
          translation: example.translation,
          target: String(card.target || card.phrase || "").trim()
        });
      });
    }
    return arrangeExamplesByMeaning(uniqueExamples, card.meaning);
  }

  function comparableSenseText(sense) {
    return String(sense || "")
      .toLowerCase()
      .replace(/（[^）]*）/g, "")
      .replace(/\([^)]*\)/g, "")
      .replace(/\b(?:n|v|adj|adv|phr)\.?/g, "")
      .replace(/[^\u3400-\u9fff]/g, "");
  }

  function sensesAreNearSynonyms(first, second) {
    const firstText = comparableSenseText(first);
    const secondText = comparableSenseText(second);
    if (!firstText || !secondText) return false;
    if (firstText === secondText || firstText.includes(secondText) || secondText.includes(firstText)) {
      return true;
    }
    return SENSE_SYNONYM_GROUPS.some((group) => (
      group.some((term) => firstText.includes(term))
      && group.some((term) => secondText.includes(term))
    ));
  }

  function mergeNearbySenses(senses) {
    const groups = [];
    senses.forEach((sense) => {
      const matchingGroup = groups.find((group) => (
        group.some((existing) => sensesAreNearSynonyms(existing, sense))
      ));
      if (matchingGroup) matchingGroup.push(sense);
      else groups.push([sense]);
    });
    return groups.map((group) => {
      const seen = new Set();
      return group.filter((sense) => {
        const key = comparableSenseText(sense) || sense;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      }).join("；");
    });
  }

  function getMeaningSenses(meaning) {
    const senses = String(meaning || "")
      .split(/[；;]+/)
      .map((sense) => sense.trim())
      .filter(Boolean);
    const merged = mergeNearbySenses(senses);
    return merged.length ? merged : [String(meaning || "").trim()].filter(Boolean);
  }

  function arrangeExamplesByMeaning(examples, meaning) {
    const senses = getMeaningSenses(meaning);
    if (senses.length < 2 || examples.length < 2) {
      return examples.map((example) => ({
        ...example,
        meaningSense: senses[0] || "",
        meaningSenseIndex: 0
      }));
    }
    const stopCharacters = new Set(Array.from("的了着过是对某事物做被在并或而"));
    const used = new Set();
    const arranged = [];
    senses.forEach((sense, senseIndex) => {
      const senseCharacters = new Set(
        Array.from(sense).filter((char) => /[\u3400-\u9fff]/.test(char) && !stopCharacters.has(char))
      );
      let bestIndex = examples.findIndex((example, index) => (
        !used.has(index)
        && Number.isInteger(Number(example.senseIndex))
        && Number(example.senseIndex) === senseIndex
      ));
      let bestScore = bestIndex >= 0 ? 1 : -1;
      if (bestIndex < 0) {
        examples.forEach((example, index) => {
          if (used.has(index)) return;
          const translationCharacters = new Set(Array.from(example.translation || ""));
          let score = 0;
          senseCharacters.forEach((char) => {
            if (translationCharacters.has(char)) score += 1;
          });
          const normalizedScore = score / Math.max(1, senseCharacters.size);
          if (normalizedScore > bestScore) {
            bestScore = normalizedScore;
            bestIndex = index;
          }
        });
      }
      if (bestIndex < 0) return;
      used.add(bestIndex);
      arranged.push({
        ...examples[bestIndex],
        meaningSense: sense,
        meaningSenseIndex: senseIndex
      });
    });
    examples.forEach((example, index) => {
      if (!used.has(index)) {
        const explicitSenseIndex = Number(example.senseIndex);
        const fallbackSenseIndex = Number.isInteger(explicitSenseIndex)
          ? clamp(explicitSenseIndex, 0, senses.length - 1, 0)
          : Math.min(index, senses.length - 1);
        arranged.push({
          ...example,
          meaningSense: senses[fallbackSenseIndex],
          meaningSenseIndex: fallbackSenseIndex
        });
      }
    });
    return arranged;
  }

  function dailyNewTarget() {
    return clamp(Number(state.settings.dailyNew), 1, 50, DEFAULT_DAILY_NEW);
  }

  function dailyReviewLimit() {
    if (state.settings.reviewIntensity === "low") return 8;
    if (state.settings.reviewIntensity === "high") return 40;
    return 20;
  }

  function reviewQuotaRemaining() {
    const completed = new Set(state.daily.reviewCompletedIds).size;
    return Math.max(0, dailyReviewLimit() - completed);
  }

  function reviewCardsForToday() {
    const completed = new Set(state.daily.reviewCompletedIds);
    return dueCards()
      .filter((card) => !completed.has(card.id))
      .slice(0, reviewQuotaRemaining());
  }

  function reviewBacklogCount() {
    return dueCards().length;
  }

  function blankState() {
    return {
      version: 2,
      cards: {},
      daily: newDaily(),
      stats: {
        totalAnswered: 0,
        totalCorrect: 0,
        totalStudyMs: 0,
        days: {},
        streak: 0,
        lastStudyDate: null
      },
      settings: {
        autoSpeak: false,
        ignoreCase: true,
        dailyNew: DEFAULT_DAILY_NEW,
        reviewIntensity: "medium"
      },
      history: [],
      active: null,
      suspendedActive: null,
      directSpellingReturn: null,
      summaryReturnCardId: null
    };
  }

  function newDaily() {
    return {
      date: studyDayKey(),
      newIds: [],
      completedIds: [],
      reviewCompletedIds: [],
      answered: 0,
      correct: 0,
      studyMs: 0
    };
  }

  function loadState() {
    const base = blankState();
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (parsed && parsed.version === 2) return normalizeState(parsed);
    } catch (_) {}

    try {
      const old = JSON.parse(localStorage.getItem(OLD_STORAGE_KEY) || "null");
      if (old && old.cards) {
        Object.entries(old.cards).forEach(([id, record]) => {
          if (!cardMap.has(id) || !record) return;
          base.cards[id] = {
            level: clamp(Number(record.level), 0, 7, 0),
            due: Number(record.due) || 0,
            seen: Number(record.seen) || 0,
            wrong: Math.max(0, Number(record.seen) - Number(record.correct) || 0),
            lastSeen: Number(record.lastSeen) || 0,
            learnedDate: Number(record.level) > 0 ? studyDayKey() : null,
            favorite: false,
            mastered: false,
            ease: 2.5,
            intervalDays: 0,
            smIntervalDays: 0,
            repetitions: safeInt(record.level),
            lastReviewedAt: Number(record.lastSeen) || 0,
            retention: 1,
            note: ""
          };
        });
      }
    } catch (_) {}
    return base;
  }

  function normalizeState(value) {
    const base = blankState();
    base.settings = {
      autoSpeak: Boolean(value.settings?.autoSpeak),
      ignoreCase: value.settings?.ignoreCase !== false,
      dailyNew: clamp(Number(value.settings?.dailyNew), 1, 50, DEFAULT_DAILY_NEW),
      reviewIntensity: ["low", "medium", "high"].includes(value.settings?.reviewIntensity)
        ? value.settings.reviewIntensity
        : "medium"
    };
    base.stats = {
      totalAnswered: safeInt(value.stats?.totalAnswered),
      totalCorrect: safeInt(value.stats?.totalCorrect),
      totalStudyMs: safeInt(value.stats?.totalStudyMs),
      days: value.stats?.days && typeof value.stats.days === "object" ? value.stats.days : {},
      streak: safeInt(value.stats?.streak),
      lastStudyDate: typeof value.stats?.lastStudyDate === "string" ? value.stats.lastStudyDate : null
    };
    base.history = Array.isArray(value.history)
      ? value.history
        .filter((item) => item && typeof item === "object")
        .slice(0, 30)
        .map((item) => ({
          id: String(item.id || `history-${safeInt(item.completedAt)}`),
          type: ["learn", "early-learn", "review", "listen", "practice", "spell", "dictation"].includes(item.type)
            ? item.type
            : "practice",
          count: safeInt(item.count),
          progress: clamp(Number(item.progress), 0, 100, 0),
          accuracy: clamp(Number(item.accuracy), 0, 100, 0),
          completedAt: safeInt(item.completedAt),
          completed: Boolean(item.completed),
          cardIds: Array.isArray(item.cardIds) ? item.cardIds.filter((id) => cardMap.has(id)) : []
        }))
      : [];
    Object.entries(value.cards || {}).forEach(([id, item]) => {
      if (!cardMap.has(id) || !item || typeof item !== "object") return;
      base.cards[id] = {
        level: safeInt(item.level, 0, 7),
        due: safeInt(item.due),
        seen: safeInt(item.seen),
        wrong: safeInt(item.wrong),
        lastSeen: safeInt(item.lastSeen),
        learnedDate: typeof item.learnedDate === "string" ? item.learnedDate : null,
        favorite: Boolean(item.favorite),
        mastered: Boolean(item.mastered),
        ease: clamp(Number(item.ease), 1.3, 4, 2.5),
        intervalDays: Math.max(0, Number(item.intervalDays) || 0),
        smIntervalDays: Math.max(0, Number(item.smIntervalDays ?? item.intervalDays) || 0),
        repetitions: safeInt(item.repetitions ?? item.level, 0, 999),
        lastReviewedAt: safeInt(item.lastReviewedAt ?? item.lastSeen),
        retention: clamp(Number(item.retention), 0, 1, 1),
        note: typeof item.note === "string" ? item.note : ""
      };
    });
    const daily = value.daily && typeof value.daily === "object" ? value.daily : {};
    base.daily = {
      date: typeof daily.date === "string" ? daily.date : studyDayKey(),
      newIds: Array.isArray(daily.newIds)
        ? daily.newIds.filter((id) => cardMap.has(id) && !base.cards[id]?.mastered)
        : [],
      completedIds: Array.isArray(daily.completedIds) ? daily.completedIds.filter((id) => cardMap.has(id)) : [],
      reviewCompletedIds: Array.isArray(daily.reviewCompletedIds) ? daily.reviewCompletedIds.filter((id) => cardMap.has(id)) : [],
      answered: safeInt(daily.answered),
      correct: safeInt(daily.correct),
      studyMs: safeInt(daily.studyMs)
    };
    if (value.active && typeof value.active === "object") {
      base.active = {
        ...value.active,
        detailHistory: Array.isArray(value.active.detailHistory)
          ? value.active.detailHistory.filter((id) => cardMap.has(id))
          : [],
        returnPath: Array.isArray(value.active.returnPath)
          ? value.active.returnPath.filter((screen) => screenIds.includes(screen))
          : [],
        reviewSpellingIds: Array.isArray(value.active.reviewSpellingIds)
          ? value.active.reviewSpellingIds.filter((id) => cardMap.has(id))
          : (Array.isArray(value.active.completedStageIds)
            ? value.active.completedStageIds.filter((id) => cardMap.has(id))
            : []),
        reviewStage1Attempts: value.active.reviewStage1Attempts
          && typeof value.active.reviewStage1Attempts === "object"
          ? value.active.reviewStage1Attempts
          : {}
      };
    }
    if (value.suspendedActive && typeof value.suspendedActive === "object") {
      base.suspendedActive = {
        ...value.suspendedActive,
        detailHistory: Array.isArray(value.suspendedActive.detailHistory)
          ? value.suspendedActive.detailHistory.filter((id) => cardMap.has(id))
          : [],
        returnPath: Array.isArray(value.suspendedActive.returnPath)
          ? value.suspendedActive.returnPath.filter((screen) => screenIds.includes(screen))
          : [],
        reviewSpellingIds: Array.isArray(value.suspendedActive.reviewSpellingIds)
          ? value.suspendedActive.reviewSpellingIds.filter((id) => cardMap.has(id))
          : (Array.isArray(value.suspendedActive.completedStageIds)
            ? value.suspendedActive.completedStageIds.filter((id) => cardMap.has(id))
            : []),
        reviewStage1Attempts: value.suspendedActive.reviewStage1Attempts
          && typeof value.suspendedActive.reviewStage1Attempts === "object"
          ? value.suspendedActive.reviewStage1Attempts
          : {}
      };
    }
    if (value.directSpellingReturn && typeof value.directSpellingReturn === "object") {
      base.directSpellingReturn = {
        ...value.directSpellingReturn,
        navigationPath: Array.isArray(value.directSpellingReturn.navigationPath)
          ? value.directSpellingReturn.navigationPath.filter((screen) => screenIds.includes(screen))
          : []
      };
    }
    if (cardMap.has(value.summaryReturnCardId)) {
      base.summaryReturnCardId = value.summaryReturnCardId;
    }
    return base;
  }

  function safeInt(value, min, max) {
    const n = Number(value);
    const safe = Number.isFinite(n) ? Math.floor(n) : 0;
    return Math.max(min ?? 0, Math.min(max ?? Number.MAX_SAFE_INTEGER, safe));
  }

  function clamp(value, min, max, fallback) {
    return Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : fallback;
  }

  function openBackupDb() {
    if (!("indexedDB" in window)) return Promise.resolve(null);
    if (!backupDbPromise) {
      backupDbPromise = new Promise((resolve) => {
        try {
          const request = indexedDB.open(BACKUP_DB_NAME, 1);
          request.onupgradeneeded = () => {
            if (!request.result.objectStoreNames.contains(BACKUP_STORE_NAME)) {
              request.result.createObjectStore(BACKUP_STORE_NAME);
            }
          };
          request.onsuccess = () => resolve(request.result);
          request.onerror = () => resolve(null);
          request.onblocked = () => resolve(null);
        } catch (_) {
          resolve(null);
        }
      });
    }
    return backupDbPromise;
  }

  async function saveBackupSnapshotNow() {
    const db = await openBackupDb();
    if (!db) return;
    await new Promise((resolve) => {
      try {
        const transaction = db.transaction(BACKUP_STORE_NAME, "readwrite");
        transaction.objectStore(BACKUP_STORE_NAME).put({
          state,
          customCards,
          deletedCardIds: [...deletedCardIds],
          savedAt: Date.now()
        }, BACKUP_KEY);
        transaction.oncomplete = () => resolve();
        transaction.onerror = () => resolve();
        transaction.onabort = () => resolve();
      } catch (_) {
        resolve();
      }
    });
  }

  function scheduleBackupSnapshot() {
    clearTimeout(backupTimer);
    backupTimer = setTimeout(() => {
      backupTimer = null;
      saveBackupSnapshotNow().catch(() => {});
    }, 220);
  }

  async function hydrateStateFromBackupIfNeeded() {
    try {
      if (localStorage.getItem(STORAGE_KEY)) return false;
      const db = await openBackupDb();
      if (!db) return false;
      const snapshot = await new Promise((resolve) => {
        try {
          const request = db.transaction(BACKUP_STORE_NAME, "readonly")
            .objectStore(BACKUP_STORE_NAME)
            .get(BACKUP_KEY);
          request.onsuccess = () => resolve(request.result || null);
          request.onerror = () => resolve(null);
        } catch (_) {
          resolve(null);
        }
      });
      if (!snapshot?.state) return false;
      if (Array.isArray(snapshot.customCards)) {
        customCards = snapshot.customCards
          .filter((card) => card && card.id && card.phrase && card.meaning)
          .map((card) => normalizeCustomCard(card));
        localStorage.setItem(CUSTOM_CARDS_KEY, JSON.stringify(customCards));
      }
      deletedCardIds = new Set(
        Array.isArray(snapshot.deletedCardIds) ? snapshot.deletedCardIds.map(String) : []
      );
      localStorage.setItem(DELETED_CARD_IDS_KEY, JSON.stringify([...deletedCardIds]));
      refreshCardIndex();
      state = normalizeState(snapshot.state);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch (_) {
      return false;
    }
  }

  function openBackgroundDb() {
    if (!("indexedDB" in window)) return Promise.resolve(null);
    if (!backgroundDbPromise) {
      backgroundDbPromise = new Promise((resolve) => {
        try {
          const request = indexedDB.open(BACKGROUND_DB_NAME, 1);
          request.onupgradeneeded = () => {
            if (!request.result.objectStoreNames.contains(BACKGROUND_STORE_NAME)) {
              request.result.createObjectStore(BACKGROUND_STORE_NAME, { keyPath: "id" });
            }
          };
          request.onsuccess = () => resolve(request.result);
          request.onerror = () => resolve(null);
          request.onblocked = () => resolve(null);
        } catch (_) {
          resolve(null);
        }
      });
    }
    return backgroundDbPromise;
  }

  async function readStoredBackgrounds() {
    const db = await openBackgroundDb();
    if (!db) return [];
    return new Promise((resolve) => {
      try {
        const request = db.transaction(BACKGROUND_STORE_NAME, "readonly")
          .objectStore(BACKGROUND_STORE_NAME)
          .getAll();
        request.onsuccess = () => resolve(Array.isArray(request.result) ? request.result : []);
        request.onerror = () => resolve([]);
      } catch (_) {
        resolve([]);
      }
    });
  }

  async function putStoredBackground(record) {
    const db = await openBackgroundDb();
    if (!db) return false;
    return new Promise((resolve) => {
      try {
        const transaction = db.transaction(BACKGROUND_STORE_NAME, "readwrite");
        transaction.objectStore(BACKGROUND_STORE_NAME).put(record);
        transaction.oncomplete = () => resolve(true);
        transaction.onerror = () => resolve(false);
        transaction.onabort = () => resolve(false);
      } catch (_) {
        resolve(false);
      }
    });
  }

  async function deleteStoredBackground(id) {
    const db = await openBackgroundDb();
    if (!db) return false;
    return new Promise((resolve) => {
      try {
        const transaction = db.transaction(BACKGROUND_STORE_NAME, "readwrite");
        transaction.objectStore(BACKGROUND_STORE_NAME).delete(id);
        transaction.oncomplete = () => resolve(true);
        transaction.onerror = () => resolve(false);
        transaction.onabort = () => resolve(false);
      } catch (_) {
        resolve(false);
      }
    });
  }

  function sceneKey(scene) {
    return scene?.custom ? String(scene.id) : String(scene?.file || "");
  }

  async function loadCustomBackgrounds() {
    const records = await readStoredBackgrounds();
    customScenes = records
      .filter((record) => record?.id && record.blob instanceof Blob)
      .sort((first, second) => (first.createdAt || 0) - (second.createdAt || 0))
      .map((record) => ({
        id: String(record.id),
        file: URL.createObjectURL(record.blob),
        title: String(record.title || "我的背景").trim() || "我的背景",
        meaning: "自定义背景",
        ink: record.ink === "light" ? "light" : "dark",
        custom: true,
        createdAt: Number(record.createdAt) || 0
      }));
    scenes = [...builtInScenes, ...customScenes];
    const selectedKey = localStorage.getItem(HOME_SCENE_KEY);
    const selectedIndex = selectedKey
      ? scenes.findIndex((scene) => sceneKey(scene) === selectedKey)
      : -1;
    if (selectedIndex >= 0) homeSceneIndex = selectedIndex;
  }

  function detectSceneInk(imageUrl) {
    return new Promise((resolve) => {
      const image = new Image();
      image.onload = () => {
        try {
          const canvas = document.createElement("canvas");
          canvas.width = 32;
          canvas.height = 20;
          const context = canvas.getContext("2d", { willReadFrequently: true });
          if (!context) {
            resolve("dark");
            return;
          }
          context.drawImage(image, 0, 0, canvas.width, canvas.height);
          const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
          let luminance = 0;
          let samples = 0;
          for (let index = 0; index < pixels.length; index += 4) {
            luminance += (
              pixels[index] * 0.2126
              + pixels[index + 1] * 0.7152
              + pixels[index + 2] * 0.0722
            ) / 255;
            samples += 1;
          }
          resolve(luminance / Math.max(1, samples) < 0.5 ? "light" : "dark");
        } catch (_) {
          resolve("dark");
        }
      };
      image.onerror = () => resolve("dark");
      image.src = imageUrl;
    });
  }

  function saveState() {
    let saved = true;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {
      saved = false;
      showToast("无法保存进度，请检查浏览器存储权限");
    }
    scheduleBackupSnapshot();
    return saved;
  }

  function todayKey(date) {
    const d = date || new Date();
    return [
      d.getFullYear(),
      String(d.getMonth() + 1).padStart(2, "0"),
      String(d.getDate()).padStart(2, "0")
    ].join("-");
  }

  function studyDayStart(date = new Date()) {
    const d = new Date(date);
    if (d.getHours() < STUDY_DAY_START_HOUR) d.setDate(d.getDate() - 1);
    d.setHours(STUDY_DAY_START_HOUR, 0, 0, 0);
    return d;
  }

  function studyDayKey(date = new Date()) {
    return todayKey(studyDayStart(date));
  }

  function studyDayBoundary(offsetDays = 0, date = new Date()) {
    const d = studyDayStart(date);
    d.setDate(d.getDate() + offsetDays);
    return d.getTime();
  }

  function studyDueTimestamp(intervalDays, date = new Date()) {
    const interval = Math.max(1, Math.ceil(Number(intervalDays) || 1));
    return studyDayBoundary(interval, date);
  }

  function previousDateKey(date) {
    const d = new Date(date);
    d.setDate(d.getDate() - 1);
    return todayKey(d);
  }

  function randomInt(max) {
    return Math.floor(Math.random() * max);
  }

  function shuffle(items) {
    const result = items.slice();
    for (let index = result.length - 1; index > 0; index -= 1) {
      const target = randomInt(index + 1);
      [result[index], result[target]] = [result[target], result[index]];
    }
    return result;
  }

  function cardRecord(id) {
    if (!state.cards[id]) {
      state.cards[id] = {
        level: 0,
        due: 0,
        seen: 0,
        wrong: 0,
        lastSeen: 0,
        learnedDate: null,
        favorite: false,
        mastered: false,
        ease: 2.5,
        intervalDays: 0,
        smIntervalDays: 0,
        repetitions: 0,
        lastReviewedAt: 0,
        retention: 1,
        note: ""
      };
    }
    return state.cards[id];
  }

  function learnedCards() {
    return cards.filter((card) => Boolean(cardRecord(card.id).learnedDate));
  }

  function dueCards() {
    const now = Date.now();
    return learnedCards()
      .filter((card) => {
        const record = cardRecord(card.id);
        return !record.mastered && record.due <= now;
      })
      .sort((first, second) => cardRecord(first.id).due - cardRecord(second.id).due);
  }

  function tomorrowReviewCount() {
    const tomorrowEnd = studyDayBoundary(2);
    return learnedCards().filter((card) => {
      const record = cardRecord(card.id);
      return !record.mastered && record.due < tomorrowEnd;
    }).length;
  }

  function chooseDailyNew() {
    const target = dailyNewTarget();
    const ranked = rankNewCards(new Set());
    const carryovers = ranked.filter((id) => cardRecord(id).seen > 0);
    const fresh = ranked.filter((cardId) => cardRecord(cardId).seen === 0);
    return [
      ...carryovers,
      ...fresh.slice(0, Math.max(0, target - carryovers.length))
    ].slice(0, target);
  }

  function orderNewCardIds(ids) {
    const uniqueIds = [...new Set(ids)].filter((id) => cardMap.has(id));
    const idSet = new Set(uniqueIds);
    const eligible = cards.filter((card) => idSet.has(card.id));
    const carryovers = eligible
      .filter((card) => cardRecord(card.id).seen > 0)
      .sort((first, second) => {
        const firstRecord = cardRecord(first.id);
        const secondRecord = cardRecord(second.id);
        return secondRecord.seen - firstRecord.seen
          || firstRecord.lastSeen - secondRecord.lastSeen
          || cards.indexOf(first) - cards.indexOf(second);
      });
    const fresh = eligible.filter((card) => cardRecord(card.id).seen === 0);
    return [...carryovers, ...fresh].map((card) => card.id);
  }

  function rankNewCards(excludedIds) {
    const eligible = cards.filter((card) => {
      const record = cardRecord(card.id);
      return !record.learnedDate
        && !record.mastered
        && !excludedIds.has(card.id);
    });
    return orderNewCardIds(eligible.map((card) => card.id));
  }

  function ensureDaily() {
    const today = studyDayKey();
    state.daily.newIds = state.daily.newIds.filter(
      (id) => cardMap.has(id) && !cardRecord(id).mastered
    );
    state.daily.newIds = orderNewCardIds(state.daily.newIds)
      .slice(0, dailyNewTarget());
    if (state.daily.date !== today) {
      if (state.active && state.active.date !== today) state.active = null;
      const oldStreak = state.stats.streak;
      state.daily = newDaily();
      state.daily.newIds = chooseDailyNew();
      if (state.stats.lastStudyDate && state.stats.lastStudyDate !== today && state.stats.lastStudyDate !== previousDateKey(new Date())) {
        state.stats.streak = 0;
      } else {
        state.stats.streak = oldStreak;
      }
      saveState();
    }
    if (!state.daily.newIds.length && cards.length) {
      state.daily.newIds = chooseDailyNew();
      saveState();
    }
  }

  function recordActivity(correct) {
    ensureDaily();
    state.daily.answered += 1;
    if (correct) state.daily.correct += 1;
    state.stats.totalAnswered += 1;
    if (correct) state.stats.totalCorrect += 1;

    const day = todayKey();
    const dailyDay = state.stats.days[day] || { answered: 0, correct: 0, studyMs: 0 };
    dailyDay.answered += 1;
    if (correct) dailyDay.correct += 1;
    state.stats.days[day] = dailyDay;

    if (state.stats.lastStudyDate !== day) {
      state.stats.streak = state.stats.lastStudyDate === previousDateKey(new Date())
        ? state.stats.streak + 1
        : 1;
      state.stats.lastStudyDate = day;
    }
  }

  function accumulateStudyTime(active) {
    if (!active?.startedAt) return;
    const elapsed = Math.max(0, Math.min(Date.now() - active.startedAt, 3 * 60 * 60 * 1000));
    active.startedAt = Date.now();
    state.daily.studyMs += elapsed;
    state.stats.totalStudyMs += elapsed;
    const day = todayKey();
    const dailyDay = state.stats.days[day] || { answered: 0, correct: 0, studyMs: 0 };
    dailyDay.studyMs += elapsed;
    state.stats.days[day] = dailyDay;
  }

  function recordSessionHistory(active, completed) {
    if (!active?.sessionKey) return;
    const accuracy = active.attempts
      ? Math.round((active.correctAttempts / active.attempts) * 100)
      : 0;
    const totalCards = Array.isArray(active.totalCards) ? active.totalCards.length : 0;
    const stageTarget = Math.max(1, totalCards * (active.type === "review" ? 3 : 3));
    const attemptProgress = Math.min(1, (active.attempts || 0) / stageTarget);
    const cardProgress = Math.min(1, (active.completedStageIds?.length || 0) / Math.max(1, totalCards));
    const entry = {
      id: active.sessionKey,
      type: active.type || "practice",
      count: totalCards,
      progress: completed
        ? 100
        : Math.min(99, Math.round(Math.max(attemptProgress, cardProgress) * 100)),
      accuracy,
      completedAt: Date.now(),
      completed: Boolean(completed),
      cardIds: Array.isArray(active.totalCards) ? active.totalCards.slice(0, 50) : []
    };
    state.history = [
      entry,
      ...(state.history || []).filter(
        (item) => item.id !== entry.id && item.type !== entry.type
      )
    ].slice(0, 30);
  }

  function recordModeHistory(type, count, progress = 0, accuracy = 100) {
    const entry = {
      id: `${type}-${Date.now()}`,
      type,
      count,
      progress,
      accuracy,
      completedAt: Date.now(),
      completed: progress >= 100,
      cardIds: []
    };
    state.history = [
      entry,
      ...(state.history || []).filter((item) => item.type !== type)
    ].slice(0, 30);
    saveState();
  }

  function showScreen(id) {
    const previous = activeScreenId;
    if (previous !== id && (activeSpeechKey || audioState.playing)) {
      if (previous === "audio-screen") stopAudioPlayback();
      else stopSpeaking();
    }
    screenIds.forEach((screenId) => {
      refs[screenId]?.classList.toggle("is-hidden", screenId !== id);
    });
    activeScreenId = id;
    pendingScreenId = null;
    syncBackButtonDirection(id);
    window.scrollTo({ top: 0, behavior: "auto" });
    if (id === "library-screen") {
      requestAnimationFrame(() => syncLibraryFilterIndicator(false));
    }
  }

  function syncBackButtonDirection(screen = activeScreenId) {
    const buttonIds = {
      "content-screen": "content-back",
      "library-screen": "library-back",
      "progress-screen": "progress-back",
      "subpage-screen": "subpage-back",
      "audio-screen": "audio-back"
    };
    const button = refs[buttonIds[screen]];
    if (!button) return;
    const currentIndex = navigationStack.lastIndexOf(screen);
    const parent = currentIndex > 0 ? navigationStack[currentIndex - 1] : "home-screen";
    const path = button.querySelector("path");
    if (!path) return;
    path.setAttribute(
      "d",
      parent === "home-screen" ? "m5 9 7 7 7-7" : "m15 5-7 7 7 7"
    );
  }

  function visibleScreen() {
    return pendingScreenId || activeScreenId;
  }

  function screenIsAvailable(screen) {
    if (!screenIds.includes(screen)) return false;
    if (screen === "quiz-screen" && !state.active) return false;
    if (screen === "detail-screen" && !detailState) return false;
    if (screen === "spelling-screen" && !state.active?.spelling) return false;
    return true;
  }

  function sanitizeNavigationStack(current = visibleScreen()) {
    const seen = new Set();
    const path = navigationStack.filter((screen) => {
      if (!screenIsAvailable(screen) || seen.has(screen)) return false;
      seen.add(screen);
      return true;
    });
    if (path[0] !== "home-screen") path.unshift("home-screen");
    if (screenIsAvailable(current)) {
      const currentIndex = path.indexOf(current);
      if (currentIndex >= 0) path.splice(currentIndex + 1);
      else path.push(current);
    }
    navigationStack = path.length ? path : ["home-screen"];
  }

  function transitionScreen(id, direction = "forward", effect = "slide") {
    const token = ++screenTransitionToken;
    pendingScreenId = id;
    if (id === activeScreenId) {
      showScreen(id);
      return;
    }
    const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (screenTransition) {
      try {
        screenTransition.skipTransition();
      } catch (_) {}
      screenTransition = null;
    }
    if (
      reducedMotion
      || typeof document.startViewTransition !== "function"
    ) {
      showScreen(id);
      return;
    }
    document.documentElement.dataset.navDirection = direction;
    document.documentElement.dataset.navEffect = effect;
    try {
      const transition = document.startViewTransition(() => {
        if (token === screenTransitionToken) showScreen(id);
      });
      screenTransition = transition;
      transition.finished.finally(() => {
        if (token !== screenTransitionToken) return;
        if (screenTransition === transition) screenTransition = null;
        delete document.documentElement.dataset.navDirection;
        delete document.documentElement.dataset.navEffect;
      });
    } catch (_) {
      screenTransition = null;
      delete document.documentElement.dataset.navDirection;
      delete document.documentElement.dataset.navEffect;
      showScreen(id);
    }
  }

  function navigate(id, rememberPrevious = true, direction, effect) {
    sanitizeNavigationStack();
    if (id === "spelling-screen" && !state.active?.spelling) {
      renderHome();
      id = "home-screen";
    }
    const current = visibleScreen();
    const leavingSpelling = current === "spelling-screen";
    const existingIndex = navigationStack.indexOf(id);
    const movingBack = id === "home-screen" || (existingIndex >= 0 && id !== current);
    if (id === "home-screen") {
      navigationStack = ["home-screen"];
    } else if (id !== current) {
      if (existingIndex >= 0) navigationStack = navigationStack.slice(0, existingIndex + 1);
      else navigationStack.push(id);
    }
    renderScreen(id);
    const automaticEffect = id === "spelling-screen" || leavingSpelling
      ? "fade"
      : current === "home-screen"
        && ["content-screen", "library-screen", "progress-screen"].includes(id)
          ? "rise"
          : "slide";
    transitionScreen(
      id,
      direction || (movingBack ? "back" : "forward"),
      effect || automaticEffect
    );
  }

  function renderScreen(id) {
    if (id === "home-screen") renderHome();
    else if (id === "content-screen") renderContent();
    else if (id === "library-screen") renderLibrary();
    else if (id === "progress-screen") renderProgress();
    else if (id === "quiz-screen") renderQuiz();
    else if (id === "detail-screen" && detailState) renderDetail();
    else if (id === "spelling-screen" && state.active?.spelling) renderSpelling();
  }

  function goBack(fallback = "home-screen") {
    const current = visibleScreen();
    const leavingSpelling = current === "spelling-screen";
    sanitizeNavigationStack();
    if (navigationStack.length > 1) navigationStack.pop();
    let target = navigationStack[navigationStack.length - 1] || fallback || "home-screen";
    while (!screenIsAvailable(target) && navigationStack.length > 1) {
      navigationStack.pop();
      target = navigationStack[navigationStack.length - 1];
    }
    if (!screenIsAvailable(target)) target = "home-screen";
    const leavingHomeChild = target === "home-screen"
      && ["content-screen", "library-screen", "progress-screen"].includes(current);
    navigationStack = navigationStack.slice(0, navigationStack.indexOf(target) + 1);
    renderScreen(target);
    transitionScreen(
      target,
      "back",
      leavingSpelling ? "fade" : leavingHomeChild ? "drop" : "slide"
    );
    return target;
  }

  function applyHomeScene() {
    const scene = scenes[homeSceneIndex % scenes.length];
    refs["home-wallpaper"].style.backgroundImage = `url("${scene.file}")`;
    document.documentElement.style.setProperty("--scene-image", `url("${scene.file}")`);
    refs["home-screen"].dataset.sceneInk = scene.ink;
    refs["featured-phrase"].textContent = scene.title;
    refs["featured-word"].setAttribute("aria-label", `${scene.title}，${scene.meaning}。点击朗读。`);
    updateBottomNavTone(scene);
  }

  function preloadSceneImages(centerIndex = homeSceneIndex) {
    const scene = scenes[(centerIndex + scenes.length) % scenes.length];
    if (!scene || sceneImageCache.has(scene.file)) return;
    const image = new Image();
    image.decoding = "async";
    image.src = scene.file;
    sceneImageCache.set(scene.file, image);
  }

  function setHomeScene(index) {
    const nextIndex = (index + scenes.length) % scenes.length;
    const scene = scenes[nextIndex];
    let image = sceneImageCache.get(scene.file);
    if (!image) {
      image = new Image();
      image.decoding = "async";
      image.src = scene.file;
      sceneImageCache.set(scene.file, image);
    }
    const apply = () => {
      homeSceneIndex = nextIndex;
      applyHomeScene();
      try {
        localStorage.setItem(HOME_SCENE_KEY, sceneKey(scene));
      } catch (_) {}
      const preload = window.requestIdleCallback
        ? window.requestIdleCallback.bind(window)
        : (callback) => setTimeout(callback, 260);
      preload(() => preloadSceneImages(nextIndex + 1), { timeout: 1400 });
    };
    if (image.complete && image.naturalWidth > 0) {
      apply();
      return;
    }
    image.decode().then(apply).catch(apply);
  }

  function cycleHomeScene() {
    setHomeScene(homeSceneIndex + 1);
  }

  function renderBackgroundGallery() {
    const grid = refs["background-gallery-grid"];
    grid.replaceChildren();
    scenes.forEach((scene, index) => {
      const item = document.createElement("div");
      item.className = "background-gallery-item-wrap";
      const button = document.createElement("button");
      button.type = "button";
      button.className = "background-gallery-item";
      button.classList.toggle("active", index === homeSceneIndex);
      button.style.backgroundImage = `url("${scene.file}")`;
      button.setAttribute("aria-label", `选择背景：${scene.title}`);
      button.innerHTML = `<span>${esc(scene.title)}</span>`;
      button.addEventListener("click", () => {
        setHomeScene(index);
        closeBackgroundGallery();
      });
      item.append(button);
      if (scene.custom) {
        const removeButton = document.createElement("button");
        removeButton.type = "button";
        removeButton.className = "background-gallery-delete";
        removeButton.textContent = "删除";
        removeButton.setAttribute("aria-label", `删除背景：${scene.title}`);
        removeButton.addEventListener("click", () => removeCustomBackground(scene.id));
        item.append(removeButton);
      }
      grid.append(item);
    });
    refs["background-gallery-count"].textContent = `内置 ${builtInScenes.length} · 自定义 ${customScenes.length}`;
  }

  function setBackgroundStatus(message, type = "") {
    const status = refs["background-gallery-status"];
    status.textContent = message;
    status.classList.toggle("error", type === "error");
    status.classList.toggle("success", type === "success");
  }

  async function addBackgroundFiles(fileList) {
    const files = Array.from(fileList || []);
    if (!files.length) return;
    const input = refs["background-file-input"];
    const button = refs["add-background"];
    button.disabled = true;
    input.disabled = true;
    setBackgroundStatus("正在保存背景…");
    const addedScenes = [];
    let failed = 0;
    for (const file of files) {
      if (customScenes.length >= MAX_CUSTOM_BACKGROUNDS) {
        failed += 1;
        continue;
      }
      if (!file.type.startsWith("image/") || file.size > MAX_BACKGROUND_BYTES) {
        failed += 1;
        continue;
      }
      const objectUrl = URL.createObjectURL(file);
      const ink = await detectSceneInk(objectUrl);
      const id = `background-${Date.now().toString(36)}-${randomInt(100000)}`;
      const title = file.name.replace(/\.[^.]+$/, "").trim().slice(0, 40) || "我的背景";
      const record = {
        id,
        title,
        blob: file,
        ink,
        createdAt: Date.now()
      };
      const saved = await putStoredBackground(record);
      if (!saved) {
        URL.revokeObjectURL(objectUrl);
        failed += 1;
        continue;
      }
      const scene = {
        id,
        file: objectUrl,
        title,
        meaning: "自定义背景",
        ink,
        custom: true,
        createdAt: record.createdAt
      };
      bottomNavToneCache.set(objectUrl, ink);
      customScenes.push(scene);
      addedScenes.push(scene);
    }
    scenes = [...builtInScenes, ...customScenes];
    if (addedScenes.length) {
      const firstAddedIndex = scenes.findIndex((scene) => scene.id === addedScenes[0].id);
      if (firstAddedIndex >= 0) {
        preloadSceneImages(firstAddedIndex);
        setHomeScene(firstAddedIndex);
      }
    }
    renderBackgroundGallery();
    refs["background-file-input"].value = "";
    input.disabled = false;
    button.disabled = false;
    const message = addedScenes.length
      ? `已添加 ${addedScenes.length} 张背景${failed ? `，${failed} 张未添加` : ""}`
      : `没有添加背景。请选择图片文件，单张不超过 12 MB`;
    setBackgroundStatus(message, addedScenes.length ? "success" : "error");
  }

  async function removeCustomBackground(id) {
    const scene = customScenes.find((item) => item.id === id);
    if (!scene) return;
    if (!window.confirm(`删除自定义背景“${scene.title}”吗？`)) return;
    const currentKey = sceneKey(scenes[homeSceneIndex]);
    const wasSelected = currentKey === sceneKey(scene);
    const removed = await deleteStoredBackground(id);
    if (!removed) {
      setBackgroundStatus("删除失败，请稍后重试", "error");
      return;
    }
    customScenes = customScenes.filter((item) => item.id !== id);
    scenes = [...builtInScenes, ...customScenes];
    const nextIndex = wasSelected
      ? 0
      : scenes.findIndex((item) => sceneKey(item) === currentKey);
    setHomeScene(nextIndex >= 0 ? nextIndex : 0);
    sceneImageCache.delete(scene.file);
    bottomNavToneCache.delete(scene.file);
    URL.revokeObjectURL(scene.file);
    renderBackgroundGallery();
    setBackgroundStatus(`已删除背景：${scene.title}`, "success");
  }

  function openBackgroundGallery() {
    renderBackgroundGallery();
    const backdrop = refs["background-gallery-backdrop"];
    backdrop.classList.remove("is-closing");
    backdrop.classList.remove("is-hidden");
    backdrop.classList.remove("is-opening");
    void backdrop.offsetWidth;
    backdrop.classList.add("is-opening");
    setTimeout(() => backdrop.classList.remove("is-opening"), 240);
  }

  function closeBackgroundGallery() {
    const backdrop = refs["background-gallery-backdrop"];
    if (backdrop.classList.contains("is-hidden")) return;
    backdrop.classList.remove("is-opening");
    backdrop.classList.remove("is-closing");
    void backdrop.offsetWidth;
    backdrop.classList.add("is-closing");
    setTimeout(() => {
      backdrop.classList.add("is-hidden");
      backdrop.classList.remove("is-closing");
    }, 230);
  }

  function updateBottomNavTone(scene) {
    const token = ++bottomNavToneToken;
    const fallbackTone = scene.ink === "light" ? "light" : "dark";
    const cachedTone = bottomNavToneCache.get(scene.file);
    refs["home-screen"].dataset.navTone = cachedTone || fallbackTone;
    if (cachedTone) return;

    let image = sceneImageCache.get(scene.file);
    if (!image) {
      image = new Image();
      image.decoding = "async";
      image.src = scene.file;
      sceneImageCache.set(scene.file, image);
    }
    const analyzeTone = () => {
      try {
        const viewportWidth = Math.max(1, window.innerWidth);
        const viewportHeight = Math.max(1, window.innerHeight);
        const scale = Math.max(
          viewportWidth / image.naturalWidth,
          viewportHeight / image.naturalHeight
        );
        const renderedWidth = image.naturalWidth * scale;
        const renderedHeight = image.naturalHeight * scale;
        const bandTop = Math.max(0, viewportHeight - 125);
        const bandBottom = Math.max(bandTop + 1, viewportHeight - 18);
        const sourceX = (renderedWidth - viewportWidth) / 2 / scale;
        const sourceY = ((renderedHeight - viewportHeight) / 2 + bandTop) / scale;
        const sourceWidth = viewportWidth / scale;
        const sourceHeight = (bandBottom - bandTop) / scale;

        const canvas = document.createElement("canvas");
        canvas.width = 32;
        canvas.height = 12;
        const context = canvas.getContext("2d", { willReadFrequently: true });
        if (!context) return;
        context.drawImage(
          image,
          sourceX,
          sourceY,
          sourceWidth,
          sourceHeight,
          0,
          0,
          canvas.width,
          canvas.height
        );
        const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
        let luminance = 0;
        let samples = 0;
        for (let index = 0; index < pixels.length; index += 4) {
          luminance += (
            pixels[index] * 0.2126
            + pixels[index + 1] * 0.7152
            + pixels[index + 2] * 0.0722
          ) / 255;
          samples += 1;
        }
        const tone = luminance / Math.max(1, samples) < 0.5 ? "light" : "dark";
        bottomNavToneCache.set(scene.file, tone);
        if (token === bottomNavToneToken) refs["home-screen"].dataset.navTone = tone;
      } catch (_) {}
    };
    if (image.complete && image.naturalWidth > 0) analyzeTone();
    else image.addEventListener("load", analyzeTone, { once: true });
  }

  function renderHome() {
    ensureDaily();
    const newRemaining = state.daily.newIds.filter((id) => {
      const record = cardRecord(id);
      return !record.learnedDate && !record.mastered;
    });
    const reviewBacklog = reviewBacklogCount();
    const reviewQuota = reviewQuotaRemaining();

    refs["learn-meta"].textContent = newRemaining.length
      ? String(newRemaining.length)
      : "✓";
    refs["learn-status"].textContent = "";
    refs["learn-status"].className = "entry-status is-hidden";

    refs["review-meta"].textContent = !reviewBacklog || !reviewQuota
      ? "✓"
      : String(reviewBacklog);
    refs["review-status"].textContent = "";
    refs["review-status"].className = "entry-status is-hidden";

    applyHomeScene();
  }

  function renderContent() {
    const recent = learnedCards().filter((card) => cardRecord(card.id).lastSeen >= Date.now() - 2 * DAY_MS);
    refs["current-deck-count"].textContent = `${cards.length} 条`;
    refs["recent-count"].textContent = `今天 ${recent.length} 条`;
    refs["learned-count"].textContent = `${learnedCards().length} 条`;
    refs["audio-review-count"].textContent = `${Math.min(dailyNewTarget(), state.daily.newIds.length)} 条`;
    refs["dictation-count"].textContent = `${state.daily.completedIds.length || dailyNewTarget()} 条`;
    refs["notes-count"].textContent = `${Object.values(state.cards).filter((item) => item.note?.trim()).length} 条`;
  }

  function renderProgress() {
    const learned = learnedCards().length;
    const ratio = cards.length ? learned / cards.length : 0;
    refs["plan-learned"].textContent = `${learned}/${cards.length}`;
    refs["plan-progress-fill"].style.width = `${ratio * 100}%`;
    const dailyTarget = dailyNewTarget();
    refs["plan-remaining"].textContent = `剩余 ${Math.max(0, Math.ceil((cards.length - learned) / dailyTarget))} 天`;
    refs["plan-daily-count"].textContent = String(dailyTarget);
    refs["pref-daily-new"].value = String(dailyTarget);
    refs["today-total"].innerHTML = `${state.daily.answered}<em>条</em>`;
    refs["all-total"].innerHTML = `${state.stats.totalAnswered}<em>条</em>`;
    refs["today-minutes"].innerHTML = `${Math.floor(state.daily.studyMs / 60000)}<em>分钟</em>`;
    refs["all-minutes"].innerHTML = `${Math.floor(state.stats.totalStudyMs / 60000)}<em>分钟</em>`;
    refs["streak-copy"].textContent = `连续签到 ${state.stats.streak} 天 ›`;
    refs["pref-autospeak"].checked = state.settings.autoSpeak;
    refs["pref-ignorecase"].checked = state.settings.ignoreCase;
    refs["review-intensity"].querySelectorAll("[data-review-intensity]").forEach((button) => {
      button.classList.toggle("active", button.dataset.reviewIntensity === state.settings.reviewIntensity);
    });
    const activeProgressTab = refs["progress-tabs"]?.dataset.activeTab
      || refs["progress-tabs"]?.querySelector("[data-progress-tab].active")?.dataset.progressTab
      || "learning";
    syncProgressTabUI(activeProgressTab);
    renderCalendar();
    renderHistory();
    requestAnimationFrame(updateProgressStageHeight);
  }

  function syncProgressTabUI(tab) {
    const controls = refs["progress-tabs"];
    if (!controls) return;
    controls.dataset.activeTab = tab;
    if (refs["progress-tab-stage"]) refs["progress-tab-stage"].dataset.activeTab = tab;
    controls.querySelectorAll("[data-progress-tab]").forEach((button) => {
      button.classList.toggle("active", button.dataset.progressTab === tab);
    });
    ["learning", "preferences"].forEach((name) => {
      const panel = refs[`progress-${name}`];
      if (!panel) return;
      const active = name === tab;
      panel.setAttribute("aria-hidden", String(!active));
      panel.inert = !active;
    });
  }

  function updateProgressStageHeight() {
    const stage = refs["progress-tab-stage"];
    const controls = refs["progress-tabs"];
    if (!stage || !controls || progressTabSwitching) return;
    const tab = controls.dataset.activeTab || "learning";
    const panel = refs[`progress-${tab}`];
    if (!panel || !panel.offsetHeight) return;
    stage.style.height = `${panel.offsetHeight}px`;
  }

  function switchProgressTab(tab) {
    const controls = refs["progress-tabs"];
    const stage = refs["progress-tab-stage"];
    const track = refs["progress-tab-track"];
    if (!controls || !stage || !track) return;
    const tabs = [...controls.querySelectorAll("[data-progress-tab]")];
    const currentTab = controls.dataset.activeTab
      || controls.querySelector("[data-progress-tab].active")?.dataset.progressTab
      || "learning";
    if (tab === currentTab || progressTabSwitching) return;
    const nextIndex = tabs.findIndex((button) => button.dataset.progressTab === tab);
    if (nextIndex < 0) return;
    const source = refs[`progress-${currentTab}`];
    const target = refs[`progress-${tab}`];
    if (!source || !target) return;
    progressTabSwitching = true;
    stage.style.height = `${Math.max(source.offsetHeight, target.offsetHeight)}px`;
    const finish = (event) => {
      if (event && (event.target !== track || event.propertyName !== "transform")) return;
      track.removeEventListener("transitionend", finish);
      progressTabSwitching = false;
      requestAnimationFrame(updateProgressStageHeight);
    };
    track.addEventListener("transitionend", finish);
    setTimeout(() => {
      if (progressTabSwitching) finish();
    }, 340);
    syncProgressTabUI(tab);
    const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reducedMotion) finish();
  }

  function renderCalendar() {
    const date = new Date();
    const weekday = date.getDay() || 7;
    const monday = new Date(date);
    monday.setDate(date.getDate() - weekday + 1);
    const labels = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];
    refs["calendar-week"].innerHTML = "";
    for (let i = 0; i < 7; i += 1) {
      const current = new Date(monday);
      current.setDate(monday.getDate() + i);
      const key = todayKey(current);
      const item = document.createElement("div");
      item.className = "calendar-day";
      if (key === todayKey()) item.classList.add("today");
      if (state.stats.days[key]?.answered) item.classList.add("checked");
      item.innerHTML = `<span>${labels[i]}</span><b>${key === todayKey() ? "今" : current.getDate()}</b>`;
      refs["calendar-week"].append(item);
    }
  }

  function renderHistory() {
    const container = refs["recent-history"];
    if (!container) return;
    const labels = {
      learn: "新学",
      "early-learn": "提前学",
      review: "复习",
      listen: "随身听",
      practice: "练习",
      spell: "拼写",
      dictation: "听写"
    };
    const seenTypes = new Set();
    const history = (state.history || []).filter((item) => {
      if (seenTypes.has(item.type)) return false;
      seenTypes.add(item.type);
      return true;
    });
    if (!history.length) {
      container.innerHTML = `<p class="history-empty">完成或暂停一次学习后，这里会显示时间和成绩。</p>`;
      return;
    }
    container.innerHTML = history.slice(0, 8).map((item) => {
      const date = new Date(item.completedAt);
      const time = Number.isFinite(date.getTime())
        ? `${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")} ${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`
        : "时间未知";
      return `
        <div class="history-row">
          <span class="history-type">${labels[item.type] || "学习"}</span>
          <span><b>${item.count} 条</b><small>${time}</small></span>
          <span class="${item.completed ? "done" : ""}">${item.completed ? "已完成" : `进度 ${item.progress || 0}%`} · 正确率 ${item.accuracy}%</span>
        </div>`;
    }).join("");
  }

  function getFilteredLibraryCards() {
    let ids = libraryState.ids.filter((id) => {
      const record = cardRecord(id);
      if (libraryState.filter === "new") return !record.learnedDate;
      if (libraryState.filter === "reviewing") return Boolean(record.learnedDate) && record.level < 4 && !record.mastered;
      if (libraryState.filter === "learned") return Boolean(record.learnedDate) && !record.mastered;
      if (libraryState.filter === "favorite") return Boolean(record.favorite);
      if (libraryState.filter === "mastered") return Boolean(record.mastered);
      return true;
    });
    const query = libraryState.search.trim().toLowerCase();
    if (query) {
      ids = ids.filter((id) => {
        const card = cardMap.get(id);
        return card.phrase.toLowerCase().includes(query) || card.meaning.toLowerCase().includes(query);
      });
    }
    return ids;
  }

  function renderLibrary() {
    refs["library-title"].textContent = libraryState.title;
    const ids = getFilteredLibraryCards();
    refs["library-count"].textContent = String(ids.length);
    refs["library-filters"].querySelectorAll("button").forEach((button) => {
      button.classList.toggle("active", button.dataset.filter === libraryState.filter);
    });
    refs["phrase-list"].replaceChildren();
    ids.forEach((id) => {
      const card = cardMap.get(id);
      const record = cardRecord(id);
      const button = document.createElement("button");
      button.className = "phrase-row";
      button.type = "button";
      const status = record.mastered
        ? "已标熟"
        : record.favorite
          ? "已收藏"
          : record.level >= 4
            ? "复习完成"
            : record.learnedDate
              ? "复习中"
              : "未学习";
      const phrase = document.createElement("strong");
      phrase.textContent = card.phrase;
      const meta = document.createElement("span");
      meta.textContent = status;
      button.append(phrase, meta);
      button.addEventListener("click", () => openDetailFromLibrary(id));
      refs["phrase-list"].append(button);
    });
    if (!ids.length) {
      const empty = document.createElement("p");
      empty.className = "library-empty";
      empty.textContent = cards.length
        ? "没有符合当前筛选条件的短语"
        : "短语库目前为空";
      refs["phrase-list"].append(empty);
    }
    if (deletedCardIds.size) {
      const restoreButton = document.createElement("button");
      restoreButton.className = "restore-phrases-button";
      restoreButton.type = "button";
      restoreButton.textContent = `恢复已移出的 ${deletedCardIds.size} 条短语`;
      restoreButton.addEventListener("click", restoreDeletedPhrases);
      refs["phrase-list"].append(restoreButton);
    }
    requestAnimationFrame(() => syncLibraryFilterIndicator(libraryIndicatorReady));
  }

  function syncLibraryFilterIndicator(animate = true) {
    const container = refs["library-filters"];
    const indicator = refs["filter-tab-indicator"];
    const active = container?.querySelector("button.active");
    if (!container || !indicator || !active || !active.offsetWidth) return;
    if (!libraryIndicatorReady || !animate) indicator.classList.add("no-transition");
    indicator.style.width = `${active.offsetWidth}px`;
    indicator.style.transform = `translate3d(${active.offsetLeft}px, 0, 0)`;
    const targetScroll = active.offsetLeft - (container.clientWidth - active.offsetWidth) / 2;
    if (animate && libraryIndicatorReady) {
      container.scrollTo({ left: Math.max(0, targetScroll), behavior: "smooth" });
    } else {
      container.scrollLeft = Math.max(0, targetScroll);
    }
    libraryIndicatorReady = true;
    requestAnimationFrame(() => indicator.classList.remove("no-transition"));
  }

  function openLibrary(mode, fromContent) {
    libraryState.filter = "all";
    libraryState.search = "";
    refs["library-search"].value = "";
    if (mode === "current") {
      libraryState.ids = cards.map((card) => card.id);
      libraryState.title = "notes";
    } else if (mode === "recent") {
      libraryState.ids = learnedCards()
        .filter((card) => cardRecord(card.id).lastSeen >= Date.now() - 2 * DAY_MS)
        .map((card) => card.id);
      libraryState.title = "近日已学";
    } else if (mode === "learned") {
      libraryState.ids = learnedCards().map((card) => card.id);
      libraryState.title = "全部已学";
    } else {
      libraryState.ids = cards.map((card) => card.id);
      libraryState.title = "短语库";
    }
    navigate("library-screen");
    renderLibrary();
  }

  function openAddPhrase() {
    clearTimeout(translationDebounceTimer);
    translationController?.abort();
    translationRequestId += 1;
    translationManuallyEdited = false;
    addPhraseSubmitting = false;
    batchAddRunId += 1;
    refs["add-phrase-form"].reset();
    refs["batch-phrase-form"].reset();
    refs["add-phrase-error"].classList.add("is-hidden");
    refs["add-phrase-error"].textContent = "";
    refs["add-phrase-submit"].disabled = false;
    refs["add-phrase-submit"].textContent = "保存到词库";
    refs["batch-phrase-submit"].disabled = false;
    refs["batch-phrase-submit"].textContent = "批量保存";
    refs["batch-phrase-error"].classList.add("is-hidden");
    refs["batch-phrase-status"].textContent = "";
    setAddMode("single");
    setTranslationStatus("保存时会自动生成至少 3 条生动例句，并逐句翻译。");
    refs["add-phrase-backdrop"].classList.remove("is-hidden");
    setTimeout(() => refs["add-phrase-english"].focus(), 80);
  }

  function closeAddPhrase() {
    clearTimeout(translationDebounceTimer);
    translationController?.abort();
    translationRequestId += 1;
    batchAddRunId += 1;
    refs["add-phrase-submit"].disabled = false;
    refs["add-phrase-submit"].textContent = "保存到词库";
    refs["batch-phrase-submit"].disabled = false;
    refs["batch-phrase-submit"].textContent = "批量保存";
    addPhraseSubmitting = false;
    refs["add-phrase-backdrop"].classList.add("is-hidden");
  }

  function setAddMode(mode) {
    const batch = mode === "batch";
    refs["add-mode-single"].classList.toggle("active", !batch);
    refs["add-mode-batch"].classList.toggle("active", batch);
    refs["add-mode-single"].setAttribute("aria-selected", String(!batch));
    refs["add-mode-batch"].setAttribute("aria-selected", String(batch));
    refs["add-phrase-form"].classList.toggle("is-hidden", batch);
    refs["batch-phrase-form"].classList.toggle("is-hidden", !batch);
    if (batch) setTimeout(() => refs["batch-phrase-input"].focus(), 60);
    else setTimeout(() => refs["add-phrase-english"].focus(), 60);
  }

  function setTranslationStatus(message, tone = "") {
    const status = refs["translation-status"];
    if (!status) return;
    status.textContent = message;
    status.classList.toggle("success", tone === "success");
    status.classList.toggle("error", tone === "error");
  }

  function decodeHtmlEntities(value) {
    const textarea = document.createElement("textarea");
    textarea.innerHTML = value;
    return textarea.value;
  }

  async function translateEnglishToChinese(text) {
    const normalized = String(text || "").trim().replace(/\s+/g, " ");
    if (!normalized) throw new Error("没有可翻译的英文例句");
    if (normalized.length > 480) throw new Error("英文例句过长，暂时无法自动翻译");
    if (translationCache.has(normalized)) return translationCache.get(normalized);

    translationController?.abort();
    const controller = new AbortController();
    translationController = controller;
    const timeout = setTimeout(() => controller.abort(), 12000);
    try {
      const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(normalized)}&langpair=en%7Czh-CN`;
      const response = await window.fetch(url, {
        signal: controller.signal,
        cache: "no-store",
        headers: { Accept: "application/json" }
      });
      if (!response.ok) throw new Error(`翻译服务返回 ${response.status}`);
      const data = await response.json();
      const translated = decodeHtmlEntities(String(data?.responseData?.translatedText || "")).trim();
      if (!translated || /MYMEMORY WARNING/i.test(translated)) {
        throw new Error("翻译服务暂时不可用");
      }
      translationCache.set(normalized, translated);
      return translated;
    } finally {
      clearTimeout(timeout);
      if (translationController === controller) translationController = null;
    }
  }

  async function autoTranslateCurrentExample(force = false) {
    const sentence = refs["add-phrase-sentence"].value.trim();
    const translationInput = refs["add-phrase-translation"];
    const button = refs["auto-translate-example"];
    if (!sentence) {
      if (force) setTranslationStatus("请先填写英文例句。", "error");
      return "";
    }
    if (!force && translationManuallyEdited && translationInput.value.trim()) {
      setTranslationStatus("已保留你的手动翻译。");
      return translationInput.value.trim();
    }

    const requestId = ++translationRequestId;
    button.disabled = true;
    setTranslationStatus("正在自动生成中文翻译…");
    try {
      const translated = await translateEnglishToChinese(sentence);
      if (requestId !== translationRequestId) return "";
      translationInput.value = translated;
      translationManuallyEdited = false;
      setTranslationStatus("已自动生成，可继续手动修改。", "success");
      return translated;
    } catch (error) {
      if (requestId !== translationRequestId) return "";
      const message = error?.name === "AbortError"
        ? "自动翻译超时，请检查网络后重试。"
        : "自动翻译失败，请检查网络或手动填写。";
      setTranslationStatus(message, "error");
      return "";
    } finally {
      if (requestId === translationRequestId) button.disabled = false;
    }
  }

  function normalizeExampleSentence(value) {
    return String(value || "").replace(/\s+/g, " ").trim();
  }

  function normalizePhraseKey(phrase) {
    return String(phrase || "")
      .replace(/…/g, "...")
      .replace(/\s+/g, " ")
      .replace(/\s*\.{3,}\s*$/, "")
      .trim()
      .toLowerCase();
  }

  function phraseRequiresCompletion(phrase) {
    const normalized = String(phrase || "")
      .replace(/…/g, "...")
      .replace(/\s+/g, " ")
      .trim()
      .replace(/[!?]+$/, "");
    return /(?:\.{2,}|\b(?:sb|sth|somebody|something))\s*$/i.test(normalized)
      || INCOMPLETE_PHRASE_KEYS.has(normalizePhraseKey(phrase));
  }

  function phraseComparisonStems(phrase) {
    const normalized = String(phrase || "")
      .replace(/…/g, "...")
      .replace(/\s+/g, " ")
      .replace(/[.!?]+$/, "")
      .trim();
    const stems = [
      normalized,
      normalized.replace(/\bsb\b/gi, "someone"),
      normalized.replace(/\bsth\b/gi, "something"),
      normalized.replace(/\bsb\b/gi, "someone").replace(/\bsth\b/gi, "something")
    ].map((value) => value
      .replace(/\.{3,}/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .toLowerCase());
    return [...new Set(stems.filter(Boolean))];
  }

  function isCompleteExampleForPhrase(sentence, phrase) {
    if (!phraseRequiresCompletion(phrase)) return true;
    const normalizedSentence = normalizeExampleSentence(sentence).toLowerCase();
    for (const stem of phraseComparisonStems(phrase)) {
      const index = normalizedSentence.indexOf(stem);
      if (index < 0) continue;
      const followingText = normalizedSentence.slice(index + stem.length).trim();
      if (!followingText || /^[,.;:!?]/.test(followingText)) return false;
    }
    return true;
  }

  function buildFallbackExamples(phrase, meaning = "") {
    const phraseKey = normalizePhraseKey(phrase);
    const curated = CURATED_FALLBACK_EXAMPLES[phraseKey];
    if (curated) return curated.map((example) => ({ ...example }));

    const usablePhrase = phrase
      .replace(/\bsb\b/gi, "someone")
      .replace(/\bsth\b/gi, "something")
      .replace(/…/g, "...")
      .replace(/[.!?]+$/, "")
      .trim();
    const meaningText = String(meaning || "").trim();
    if (phraseRequiresCompletion(phrase)) {
      return [
        {
          sentence: `The teacher asked the class to use “${usablePhrase}” with a clear object in a complete sentence.`,
          translation: `老师让全班在完整句子中给“${usablePhrase}”补上明确宾语。`
        },
        {
          sentence: `She wrote “${usablePhrase}” on the board and then completed the phrase with a concrete noun.`,
          translation: `她把“${usablePhrase}”写在黑板上，然后用一个具体名词补全了这个短语。`
        },
        {
          sentence: `The class discussed how to complete “${usablePhrase}” naturally in this situation.`,
          translation: `全班讨论了如何自然地补全“${usablePhrase}”。`
        }
      ];
    }

    const nounLike = /^(the|a|an)\s+/i.test(usablePhrase)
      || /(?:effect|prosperity|spring|night|forest|class|engine|seater|conscience|body|taste|balance|term|entrance|interaction|control|scale|array)$/i.test(usablePhrase);
    const verbLike = /^(be|have|do|get|go|come|take|make|stop|save|sniff|squeeze|while|attribute|refrain|mark|count|draw|strike|interfere|set|settle|spit|serve|entertain|pick|consist)\b/i.test(usablePhrase);
    const noun = usablePhrase.replace(/^(the|a|an)\s+/i, "");

    const contextual = nounLike
      ? [
        {
          sentence: `Soft light filled the room, and the ${noun} suddenly felt like part of another world.`,
          translation: `柔和的光线照进房间，周围的“${meaningText || noun}”仿佛属于另一个世界。`
        },
        {
          sentence: `While exploring the old town, she noticed the ${noun} in a completely new way.`,
          translation: `探索老城时，她以全新的方式注意到了“${meaningText || noun}”。`
        },
        {
          sentence: `The memory of the ${noun} stayed with him long after the journey ended.`,
          translation: `旅程结束后，与“${meaningText || noun}”有关的记忆仍留在他心中。`
        }
      ]
      : verbLike
        ? [
          {
            sentence: `During a busy afternoon, she found a natural way to ${usablePhrase}.`,
            translation: `在一个忙碌的下午，她找到了自然的方式来“${meaningText || usablePhrase}”。`
          },
          {
            sentence: `The unexpected news made him want to ${usablePhrase} without hesitation.`,
            translation: `这个意外消息让他毫不犹豫地想要“${meaningText || usablePhrase}”。`
          },
          {
            sentence: `By the end of the journey, everyone had learned how to ${usablePhrase}.`,
            translation: `旅程结束时，每个人都学会了如何“${meaningText || usablePhrase}”。`
          }
        ]
        : [
          {
            sentence: `The team kept moving ${usablePhrase}, even as the weather began to change.`,
            translation: `即使天气开始变化，团队仍继续以“${meaningText || usablePhrase}”的方式前进。`
          },
          {
            sentence: `She spoke with quiet confidence ${usablePhrase}, and everyone listened.`,
            translation: `她以沉着的自信表达“${meaningText || usablePhrase}”，所有人都在认真聆听。`
          },
          {
            sentence: `Looking back, he realized how much that decision mattered ${usablePhrase}.`,
            translation: `回头看，他意识到那个决定在“${meaningText || usablePhrase}”方面有多么重要。`
          }
        ];

    return [
      ...contextual,
      {
        sentence: `In the middle of a lively conversation, the phrase “${usablePhrase}” suddenly made perfect sense.`,
        translation: `在一场热烈的谈话中，“${usablePhrase}”这个短语突然变得非常贴切。`
      },
      {
        sentence: `The old story used “${usablePhrase}” in a way that brought the whole scene to life.`,
        translation: `这个古老的故事用“${usablePhrase}”让整个场景变得生动起来。`
      },
      {
        sentence: `She wrote “${usablePhrase}” in her notebook and explained why it fit that moment so well.`,
        translation: `她把“${usablePhrase}”写在笔记本里，并解释了它为什么如此适合那个情境。`
      }
    ];
  }

  async function requestGeneratedExamples(phrase, meaning) {
    const exampleCount = clamp(getMeaningSenses(meaning).length, 3, 6, 3);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 14000);
    try {
      const prompt = [
        `Write exactly ${exampleCount} vivid, natural English example sentences that correctly use the phrase "${phrase}", and translate every sentence into natural Simplified Chinese.`,
        `Its Chinese meaning is "${meaning}".`,
        "Use three different everyday situations.",
        "If the Chinese meaning contains multiple senses separated by semicolons, cover as many different senses as possible.",
        "Treat sb, sth, someone, something and a trailing ellipsis (...) as placeholders that must be replaced by concrete words in a complete grammatical sentence.",
        "Never end a sentence with an incomplete preposition such as of, between, onto, with or to, and verify that every sentence has a clear subject and a complete object or complement.",
        "Keep each sentence between 8 and 20 words.",
        'Return only valid JSON in this format: {"examples":[{"sentence":"English sentence","translation":"中文翻译"}]}'
      ].join(" ");
      const response = await window.fetch(`https://text.pollinations.ai/${encodeURIComponent(prompt)}`, {
        signal: controller.signal,
        cache: "no-store",
        headers: { Accept: "application/json, text/plain" }
      });
      if (!response.ok) throw new Error(`example service ${response.status}`);
      const content = await response.text();
      const start = content.indexOf("{");
      const end = content.lastIndexOf("}");
      if (start < 0 || end <= start) throw new Error("invalid examples");
      const data = JSON.parse(content.slice(start, end + 1));
      if (!Array.isArray(data?.examples)) throw new Error("missing examples");
      return data.examples
        .map((example) => ({
          sentence: normalizeExampleSentence(example?.sentence),
          translation: normalizeExampleSentence(example?.translation)
        }))
        .filter((example) => example.sentence.length >= 12
          && example.translation
          && isCompleteExampleForPhrase(example.sentence, phrase))
        .slice(0, exampleCount);
    } finally {
      clearTimeout(timeout);
    }
  }

  async function generateVividExamples(phrase, meaning, seedSentence) {
    const cacheKey = phrase.trim().toLowerCase();
    const targetCount = clamp(getMeaningSenses(meaning).length, 3, 6, 3);
    const examples = [];
    const addExample = (value, translation = "") => {
      const sentence = normalizeExampleSentence(value);
      if (!sentence) return;
      if (examples.some((item) => item.sentence.toLowerCase() === sentence.toLowerCase())) return;
      examples.push({
        sentence,
        translation: normalizeExampleSentence(translation)
      });
    };

    const fallbackExamples = buildFallbackExamples(phrase, meaning);
    const hasCuratedExamples = Boolean(CURATED_FALLBACK_EXAMPLES[normalizePhraseKey(phrase)]);
    if (seedSentence && isCompleteExampleForPhrase(seedSentence, phrase)) addExample(seedSentence);
    if (hasCuratedExamples) {
      fallbackExamples.forEach((example) => addExample(example.sentence, example.translation));
    }
    if (examples.length < targetCount) {
      let generated = exampleGenerationCache.get(cacheKey);
      if (!generated) {
        if (Date.now() >= exampleServiceCooldownUntil) {
          try {
            generated = await requestGeneratedExamples(phrase, meaning);
          } catch (_) {
            exampleServiceCooldownUntil = Date.now() + 45_000;
            generated = [];
          }
        } else {
          generated = [];
        }
        if (generated.length) exampleGenerationCache.set(cacheKey, generated);
      }
      generated.forEach((example) => addExample(example.sentence, example.translation));
    }
    if (!hasCuratedExamples) {
      fallbackExamples.forEach((example) => addExample(example.sentence, example.translation));
    }
    return examples.slice(0, targetCount);
  }

  async function translateExampleEntries(examples, seedSentence, seedTranslation, onProgress) {
    const entries = [];
    for (let index = 0; index < examples.length; index += 1) {
      const example = examples[index];
      const sentence = example.sentence;
      let translation = sentence === seedSentence
        ? seedTranslation.trim()
        : example.translation;
      if (!translation) {
        if (onProgress) onProgress(index + 1, examples.length, sentence);
        else setTranslationStatus(`正在翻译例句 ${index + 1}/${examples.length}…`);
        translation = await translateEnglishToChinese(sentence);
      }
      entries.push({ sentence, translation, target: "" });
      if (index < examples.length - 1) {
        await new Promise((resolve) => setTimeout(resolve, 180));
      }
    }
    return entries;
  }

  async function addCustomPhrase() {
    if (addPhraseSubmitting) return;
    const phrase = refs["add-phrase-english"].value.trim().replace(/\s+/g, " ");
    const meaning = refs["add-phrase-meaning"].value.trim();
    const sentenceInput = refs["add-phrase-sentence"].value.trim();
    let translationInput = refs["add-phrase-translation"].value.trim();

    if (!phrase || !meaning) {
      refs["add-phrase-error"].textContent = "英文短语和中文释义都必须填写。";
      refs["add-phrase-error"].classList.remove("is-hidden");
      return;
    }
    const existingCard = [...builtInCards, ...customCards].find(
      (card) => card.phrase.trim().toLowerCase() === phrase.toLowerCase()
    );
    if (existingCard) {
      refs["add-phrase-error"].textContent = deletedCardIds.has(existingCard.id)
        ? "这个短语已被移出词库，请在短语库底部恢复。"
        : "词库中已经有这个短语了。";
      refs["add-phrase-error"].classList.remove("is-hidden");
      return;
    }

    const id = `custom-${Date.now().toString(36)}-${randomInt(100000)}`;
    addPhraseSubmitting = true;
    let generatedExampleCount = 0;
    refs["add-phrase-submit"].disabled = true;
    refs["add-phrase-submit"].textContent = "正在生成例句…";
    setTranslationStatus("正在生成生动的语境例句…");

    try {
      const sentences = await generateVividExamples(phrase, meaning, sentenceInput);
      if (sentences.length < 3) throw new Error("例句数量不足");
      refs["add-phrase-submit"].textContent = "正在翻译例句…";
      const exampleEntries = await translateExampleEntries(sentences, sentenceInput, translationInput);
      generatedExampleCount = exampleEntries.length;
      const primaryExample = exampleEntries[0];
      refs["add-phrase-translation"].value = primaryExample.translation;
      customCards.push(normalizeCustomCard({
        id,
        phrase,
        target: phrase,
        sentence: primaryExample.sentence,
        translation: primaryExample.translation,
        examples: exampleEntries.slice(1),
        meaning,
        source: "自建",
        createdAt: Date.now()
      }));
      refreshCardIndex();
      if (!saveCustomCards()) {
        customCards = customCards.filter((card) => card.id !== id);
        refreshCardIndex();
        throw new Error("保存短语失败");
      }
      setTranslationStatus(`已生成 ${exampleEntries.length} 条例句并完成逐句翻译。`, "success");
    } catch (_) {
      setTranslationStatus("例句或翻译生成失败，请检查网络后重试。", "error");
      addPhraseSubmitting = false;
      refs["add-phrase-submit"].disabled = false;
      refs["add-phrase-submit"].textContent = "保存到词库";
      return;
    }

    cardRecord(id);
    state.daily.newIds = orderNewCardIds([
      ...state.daily.newIds,
      id
    ]).slice(0, dailyNewTarget());
    libraryState.filter = "all";
    libraryState.search = "";
    refs["library-search"].value = "";
    libraryState.ids = cards.map((card) => card.id);
    saveState();
    addPhraseSubmitting = false;
    closeAddPhrase();
    renderHome();
    renderContent();
    renderLibrary();
    showToast(`已添加：${phrase} · ${generatedExampleCount} 条例句`);
  }

  function parseBatchPhraseRows(raw) {
    const valid = [];
    const seen = new Set(
      [...builtInCards, ...customCards].map((card) => card.phrase.trim().toLowerCase())
    );
    let invalid = 0;
    let duplicates = 0;
    String(raw || "").split(/\r?\n/).forEach((line) => {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) return;
      const parts = trimmed
        .split(/\t|\||｜|,|，/)
        .map((part) => part.trim().replace(/^["']|["']$/g, ""));
      const phrase = parts[0] || "";
      const meaning = parts[1] || "";
      if (!phrase || !meaning) {
        invalid += 1;
        return;
      }
      const key = phrase.toLowerCase();
      if (seen.has(key)) {
        duplicates += 1;
        return;
      }
      seen.add(key);
      valid.push({ phrase, meaning });
    });
    return { valid, invalid, duplicates };
  }

  function updateBatchPreview() {
    const parsed = parseBatchPhraseRows(refs["batch-phrase-input"].value);
    const parts = [
      `可添加 ${parsed.valid.length} 条`,
      parsed.duplicates ? `重复跳过 ${parsed.duplicates} 条` : "",
      parsed.invalid ? `格式错误 ${parsed.invalid} 条` : ""
    ].filter(Boolean);
    refs["batch-phrase-status"].textContent = refs["batch-phrase-input"].value.trim()
      ? parts.join(" · ")
      : "";
    refs["batch-phrase-error"].classList.add("is-hidden");
  }

  async function addBatchPhrases() {
    if (addPhraseSubmitting) return;
    const parsed = parseBatchPhraseRows(refs["batch-phrase-input"].value);
    if (!parsed.valid.length) {
      refs["batch-phrase-error"].textContent = parsed.duplicates
        ? "这些短语已经在词库中。"
        : "没有识别到有效短语，请按“短语 | 释义”的格式填写。";
      refs["batch-phrase-error"].classList.remove("is-hidden");
      return;
    }

    const runId = ++batchAddRunId;
    addPhraseSubmitting = true;
    refs["batch-phrase-submit"].disabled = true;
    refs["batch-phrase-error"].classList.add("is-hidden");
    let added = 0;
    let failed = 0;
    const newIds = [];

    for (let index = 0; index < parsed.valid.length; index += 1) {
      if (runId !== batchAddRunId) return;
      const item = parsed.valid[index];
      refs["batch-phrase-submit"].textContent = `处理中 ${index + 1}/${parsed.valid.length}`;
      refs["batch-phrase-status"].textContent = `正在生成：${item.phrase}`;
      const id = `custom-${Date.now().toString(36)}-${randomInt(100000)}`;
      try {
        const sentences = await generateVividExamples(item.phrase, item.meaning, "");
        if (sentences.length < 3) throw new Error("例句数量不足");
        const exampleEntries = await translateExampleEntries(
          sentences,
          "",
          "",
          (current, total) => {
            refs["batch-phrase-status"].textContent = `正在翻译 ${item.phrase}（${current}/${total}）`;
          }
        );
        if (runId !== batchAddRunId) return;
        const primaryExample = exampleEntries[0];
        customCards.push(normalizeCustomCard({
          id,
          phrase: item.phrase,
          target: item.phrase,
          sentence: primaryExample.sentence,
          translation: primaryExample.translation,
          examples: exampleEntries.slice(1),
          meaning: item.meaning,
          source: "批量添加",
          createdAt: Date.now()
        }));
        refreshCardIndex();
        if (!saveCustomCards()) {
          customCards = customCards.filter((card) => card.id !== id);
          refreshCardIndex();
          throw new Error("保存失败");
        }
        cardRecord(id);
        newIds.push(id);
        added += 1;
      } catch (_) {
        failed += 1;
      }
    }

    if (runId !== batchAddRunId) return;
    state.daily.newIds = orderNewCardIds([
      ...state.daily.newIds,
      ...newIds
    ]).slice(0, dailyNewTarget());
    libraryState.ids = cards.map((card) => card.id);
    saveState();
    renderHome();
    renderContent();
    renderProgress();
    renderLibrary();
    addPhraseSubmitting = false;
    refs["batch-phrase-submit"].disabled = false;
    refs["batch-phrase-submit"].textContent = "批量保存";
    refs["batch-phrase-input"].value = "";
    refs["batch-phrase-status"].textContent = [
      `成功 ${added} 条`,
      parsed.duplicates ? `重复跳过 ${parsed.duplicates} 条` : "",
      parsed.invalid ? `格式错误 ${parsed.invalid} 条` : "",
      failed ? `例句生成失败 ${failed} 条` : ""
    ].filter(Boolean).join(" · ");
    showToast(`批量添加完成：成功 ${added} 条`);
  }

  function applyDailyNewCount(value) {
    const target = clamp(Math.round(Number(value)), 1, 50, state.settings.dailyNew || DEFAULT_DAILY_NEW);
    state.settings.dailyNew = target;
    const protectedIds = new Set([
      ...state.daily.completedIds,
      ...(state.active?.totalCards || [])
    ]);
    const currentIds = state.daily.newIds.filter(
      (id) => cardMap.has(id) && !cardRecord(id).mastered
    );
    const protectedQueue = currentIds.filter((id) => protectedIds.has(id));
    const remainingQueue = orderNewCardIds(
      currentIds.filter((id) => !protectedIds.has(id))
    );
    let queue = [...new Set([...protectedQueue, ...remainingQueue])].slice(0, target);
    if (queue.length < target) {
      const queued = new Set(queue);
      queue.push(...rankNewCards(queued).slice(0, target - queue.length));
    }
    state.daily.newIds = orderNewCardIds(queue).slice(0, target);
    saveState();
    renderHome();
    renderContent();
    renderProgress();
    showToast(`每日新学已设为 ${target} 条`);
  }

  function openDetailFromLibrary(id) {
    detailState = { cardId: id, mode: "view", returnScreen: "library-screen" };
    renderDetail();
    navigate("detail-screen", true, "forward", "slide");
  }

  function startNewSession(type, ids) {
    if (!ids.length) {
      showToast(type === "review" ? "今天没有到期复习内容" : "今天没有新的短语");
      return;
    }
    const orderedIds = type === "learn" || type === "early-learn" || type === "review"
      ? ids.slice()
      : shuffle(ids);
    const active = {
      sessionKey: `session-${Date.now()}-${randomInt(100000)}`,
      date: studyDayKey(),
      type,
      totalCards: ids.slice(),
      events: orderedIds.map((cardId) => ({ cardId, stage: 1 })),
      detailHistory: [],
      lastQuizEvent: null,
      currentEvent: null,
      stageCompleted: [],
      completedStageIds: [],
      attempts: 0,
      correctAttempts: 0,
      sessionMistakes: {},
      reviewResults: {},
      reviewOrigins: {},
      reviewSpellingIds: [],
      reviewStage1Attempts: {},
      pendingOutcome: null,
      phase: "quiz",
      detailCardId: null,
      spelling: null,
      startedAt: Date.now(),
      returnScreen: visibleScreen(),
      returnPath: navigationStack.slice()
    };
    state.suspendedActive = null;
    state.directSpellingReturn = null;
    state.active = active;
    saveState();
    nextQuizEvent();
  }

  function startLearn() {
    if (state.active?.type === "learn" || state.active?.type === "early-learn") {
      resumeActive();
      return;
    }
    ensureDaily();
    const ids = state.daily.newIds.filter((id) => {
      const record = cardRecord(id);
      return !record.learnedDate && !record.mastered;
    });
    if (ids.length) {
      startNewSession("learn", ids);
      return;
    }
    const earlyIds = chooseDailyNew();
    if (!earlyIds.length) {
      showToast("没有可提前学习的新短语");
      return;
    }
    openEarlyLearnPrompt(earlyIds);
  }

  function openEarlyLearnPrompt(ids) {
    pendingEarlyLearnIds = ids.slice();
    refs["early-learn-copy"].textContent = `明天原本要学的 ${ids.length} 条新词会提前加入今天，明天不会重复安排。`;
    refs["start-early-learn"].textContent = `提前学习 ${ids.length} 条`;
    refs["early-learn-backdrop"].classList.remove("is-hidden");
  }

  function closeEarlyLearnPrompt() {
    pendingEarlyLearnIds = [];
    refs["early-learn-backdrop"].classList.add("is-hidden");
  }

  function startPendingEarlyLearn() {
    const ids = pendingEarlyLearnIds.slice();
    closeEarlyLearnPrompt();
    if (ids.length) startNewSession("early-learn", ids);
  }

  function startReview() {
    if (state.active?.type === "review") {
      resumeActive();
      return;
    }
    const ids = reviewCardsForToday().map((card) => card.id);
    if (!ids.length) {
      const tomorrow = tomorrowReviewCount();
      showToast(tomorrow
        ? `明天要复习 ${tomorrow} 条短语`
        : "明天暂无到期复习短语");
      return;
    }
    startNewSession("review", ids);
  }

  function resumeActive() {
    const active = state.active;
    if (!active) return;
    if (active.phase === "spelling") {
      navigate("spelling-screen", false);
      renderSpelling();
    } else if (active.phase === "detail" && active.detailCardId) {
      detailState = { cardId: active.detailCardId, mode: "session", returnScreen: "quiz-screen" };
      renderDetail();
      navigate("detail-screen", false);
    } else {
      navigate("quiz-screen", false);
      renderQuiz();
    }
  }

  function nextQuizEvent(direction) {
    const active = state.active;
    if (!active) return;
    if (!active.events.length) {
      if (active.completedStageIds.length >= active.totalCards.length) {
        if (active.type === "review" && !active.reviewSpellingIds?.length) {
          completeSession();
        } else {
          beginSpelling();
        }
      } else {
        const unfinishedIds = active.totalCards.filter(
          (id) => !active.completedStageIds.includes(id) && cardMap.has(id)
        );
        if (unfinishedIds.length) {
          active.events = unfinishedIds.map((cardId) => ({ cardId, stage: 1 }));
          showToast("已重新加入未完成短语，继续学习");
        } else if (active.totalCards.length) {
          beginSpelling();
        } else {
          state.active = null;
          saveState();
          finishToHome(false);
          return;
        }
      }
      if (active.completedStageIds.length >= active.totalCards.length) return;
    }
    active.currentEvent = active.events.shift();
    active.phase = "quiz";
    active.pendingOutcome = null;
    saveState();
    navigate("quiz-screen", false, direction);
    renderQuiz();
  }

  function insertEventWithGap(event) {
    const active = state.active;
    const gap = GAP_MIN + randomInt(GAP_MAX - GAP_MIN + 1);
    const index = Math.min(gap, active.events.length);
    active.events.splice(index, 0, event);
  }

  function renderQuiz() {
    const active = state.active;
    if (!active?.currentEvent) return;
    const event = active.currentEvent;
    const card = cardMap.get(event.cardId);
    active.lastQuizEvent = { cardId: event.cardId, stage: event.stage };
    syncCardStateButtons("quiz", card);
    const currentIndex = active.type === "review"
      ? active.completedStageIds.length
      : active.events.length
        ? active.totalCards.length - Math.min(active.events.length, active.totalCards.length)
        : active.totalCards.length;
    refs["quiz-count"].textContent = `${currentIndex}/${active.totalCards.length}`;
    if (active.type === "review") {
      if (event.stage === 1) renderReviewRecall(card);
      if (event.stage === 2) renderReviewMeaning(card);
      if (event.stage === 3) renderReviewChinese(card);
      return;
    }
    if (active.pendingOutcome) {
      renderStage1Feedback(card, active.pendingOutcome);
      return;
    }
    if (event.stage === 1) renderStage1(card);
    if (event.stage === 2) renderStage2(card);
    if (event.stage === 3) renderStage3(card);
  }

  function renderReviewRecall(card) {
    refs["quiz-body"].innerHTML = `
      <div class="quiz-stage review-recall-stage">
        <h1 class="quiz-word">${esc(card.phrase)}</h1>
        <div class="quiz-phonetic"><button type="button" data-quiz-speak data-speech-key="phrase:${card.id}" aria-label="播放短语">美 ♪</button></div>
        <p class="review-recall-copy">瞬间想起词义，选“认识”<br>思考后想起词义，选“模糊”</p>
        <div class="review-recall-actions">
          <button type="button" data-review-result="known">认识<i></i></button>
          <button type="button" data-review-result="fuzzy">模糊<i></i></button>
          <button type="button" data-review-result="forgot">不认识<i></i></button>
        </div>
      </div>`;
    refs["quiz-body"].querySelector("[data-quiz-speak]")?.addEventListener("click", (event) => {
      toggleSpeech(card.phrase, event.currentTarget.dataset.speechKey);
    });
    refs["quiz-body"].querySelectorAll("[data-review-result]").forEach((button) => {
      button.addEventListener("click", () => applyReviewStage(card, 1, button.dataset.reviewResult));
    });
    updateSpeechButtonStates();
  }

  function renderReviewMeaning(card) {
    const distractors = shuffle(cards.filter((item) => item.id !== card.id)).slice(0, 3);
    const options = shuffle([card, ...distractors]);
    state.active.currentOptions = options.map((option) => option.id);
    refs["quiz-body"].innerHTML = `
      <div class="quiz-stage">
        <h1 class="quiz-word">${esc(card.phrase)}</h1>
        <div class="quiz-phonetic"><button type="button" data-quiz-speak data-speech-key="phrase:${card.id}" aria-label="播放短语">美 ♪</button></div>
        <div class="meaning-options">
          ${options.map((option) => `
            <button class="meaning-option" type="button" data-review-option-id="${option.id}">
              <small>phr.</small><strong>${esc(option.meaning)}</strong>
            </button>
          `).join("")}
        </div>
      </div>`;
    refs["quiz-body"].querySelector("[data-quiz-speak]")?.addEventListener("click", (event) => {
      toggleSpeech(card.phrase, event.currentTarget.dataset.speechKey);
    });
    refs["quiz-body"].querySelectorAll("[data-review-option-id]").forEach((button) => {
      button.addEventListener("click", () => {
        const correct = button.dataset.reviewOptionId === card.id;
        if (correct) {
          applyReviewStage(card, 2, true);
        } else {
          renderReviewMeaningFeedback(card, button.dataset.reviewOptionId);
        }
      });
    });
    updateSpeechButtonStates();
  }

  function renderReviewMeaningFeedback(card, selectedId) {
    const optionIds = state.active.currentOptions?.length
      ? state.active.currentOptions
      : [card.id, ...shuffle(cards.filter((item) => item.id !== card.id)).slice(0, 3).map((item) => item.id)];
    const options = optionIds.map((id) => cardMap.get(id)).filter(Boolean);
    refs["quiz-body"].innerHTML = `
      <div class="quiz-stage">
        <h1 class="quiz-word">${esc(card.phrase)}</h1>
        <div class="meaning-options">
          ${options.map((option) => {
            const classes = option.id === card.id ? "correct" : option.id === selectedId ? "wrong" : "dim";
            return `<button class="meaning-option ${classes}" type="button" disabled>
              <small>${option.id === card.id ? esc(card.phrase) : "phr."}</small>
              <strong>${esc(option.meaning)}</strong>
            </button>`;
          }).join("")}
        </div>
        <button class="quiz-see-answer" type="button" data-review-continue>继续</button>
      </div>`;
    refs["quiz-body"].querySelector("[data-review-continue]")?.addEventListener("click", () => {
      state.active.currentOptions = null;
      applyReviewStage(card, 2, false);
    });
  }

  function renderReviewContext(card) {
    refs["quiz-body"].innerHTML = `
      <div class="quiz-stage">
        <p class="review-stage-label">第 3 阶段 · 语境理解</p>
        <h1 class="quiz-word">${esc(card.phrase)}</h1>
        <div class="quiz-phonetic"><button type="button" data-quiz-speak data-speech-key="phrase:${card.id}" aria-label="播放短语">美 ♪</button><span>短语读音</span></div>
        <button class="context-panel" type="button" data-play-sentence data-speech-key="sentence:${card.id}" aria-label="播放例句">
          <p>${highlightText(card.sentence, card.target)}</p>
          <p class="translation-hint is-hidden" data-translation>${esc(card.translation)}</p>
        </button>
        <button class="hint-button" type="button" data-review-hint aria-label="显示例句翻译">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18h6M10 21h4"/><path d="M8.5 14.5A6 6 0 1 1 15.5 14.5c-1 .8-1.5 1.4-1.5 2.5h-4c0-1.1-.5-1.7-1.5-2.5Z"/></svg>
        </button>
        <p class="hint-caption">提示一下</p>
        <div class="known-actions">
          <button type="button" data-review-known="true">认识<span>能理解这句话</span></button>
          <button type="button" data-review-known="false">不认识<span>继续下一阶段</span></button>
        </div>
      </div>`;
    refs["quiz-body"].querySelector("[data-quiz-speak]")?.addEventListener("click", (event) => {
      toggleSpeech(card.phrase, event.currentTarget.dataset.speechKey);
    });
    refs["quiz-body"].querySelector("[data-play-sentence]")?.addEventListener("click", (event) => {
      toggleSpeech(card.sentence, event.currentTarget.dataset.speechKey);
    });
    refs["quiz-body"].querySelector("[data-review-hint]")?.addEventListener("click", () => {
      refs["quiz-body"].querySelector("[data-translation]")?.classList.remove("is-hidden");
    });
    refs["quiz-body"].querySelectorAll("[data-review-known]").forEach((button) => {
      button.addEventListener("click", () => applyReviewStage(card, 3, button.dataset.reviewKnown === "true"));
    });
    updateSpeechButtonStates();
  }

  function renderReviewEnglish(card) {
    refs["quiz-body"].innerHTML = `
      <div class="quiz-stage review-recall-stage">
        <p class="review-stage-label">第 3 阶段 · 看英文回忆</p>
        <h1 class="quiz-word">${esc(card.phrase)}</h1>
        <div class="quiz-phonetic"><button type="button" data-quiz-speak data-speech-key="phrase:${card.id}" aria-label="播放短语">美 ♪</button><span>短语读音</span></div>
        <p class="review-recall-copy">瞬间想起释义选“认识”<br>犹豫或想不起，会继续停留在第三阶段</p>
        <div class="review-recall-actions">
          <button type="button" data-review-result="known">认识<small>马上想起</small><i></i></button>
          <button type="button" data-review-result="fuzzy">模糊<small>不太确定</small><i></i></button>
          <button type="button" data-review-result="forgot">不认识<small>继续第三阶段</small><i></i></button>
        </div>
      </div>`;
    refs["quiz-body"].querySelector("[data-quiz-speak]")?.addEventListener("click", (event) => {
      toggleSpeech(card.phrase, event.currentTarget.dataset.speechKey);
    });
    refs["quiz-body"].querySelectorAll("[data-review-result]").forEach((button) => {
      button.addEventListener("click", () => applyReviewStage(card, 3, button.dataset.reviewResult));
    });
    updateSpeechButtonStates();
  }

  function renderReviewChinese(card) {
    const meaningParts = getMeaningSenses(card.meaning)
      .flatMap((sense) => sense.split(/[，,]/))
      .map((part) => part.trim())
      .filter(Boolean);
    refs["quiz-body"].innerHTML = `
      <div class="quiz-stage review-chinese-stage review-chinese-minimal">
        <p class="review-chinese-word">
          <small>phr.</small>
          ${meaningParts.map((part) => `<span>${esc(part)}</span>`).join("")}
        </p>
        <p class="review-recall-copy">瞬间想起英文短语，选“认识”<br>仍然想不起，选“不认识”</p>
        <div class="review-recall-actions review-recall-actions-two">
          <button type="button" data-review-result="known">认识<i></i></button>
          <button type="button" data-review-result="forgot">不认识<i></i></button>
        </div>
      </div>`;
    refs["quiz-body"].querySelectorAll("[data-review-result]").forEach((button) => {
      button.addEventListener("click", () => applyReviewStage(card, 3, button.dataset.reviewResult));
    });
  }

  function applyReviewStage(card, stage, result) {
    const active = state.active;
    if (!active) return;
    const known = result === "known" || result === true;
    const mistake = !known;
    active.attempts += 1;
    if (known) active.correctAttempts += 1;
    recordActivity(known);
    const record = cardRecord(card.id);
    record.seen += 1;
    record.lastSeen = Date.now();
    active.reviewResults = active.reviewResults || {};
    active.reviewOrigins = active.reviewOrigins || {};
    active.reviewStage1Attempts = active.reviewStage1Attempts || {};
    let quality = active.reviewResults[card.id] ?? 5;

    if (mistake) {
      record.wrong += 1;
      active.sessionMistakes[card.id] = (active.sessionMistakes[card.id] || 0) + 1;
    }

    let stage1Attempt = Number(active.reviewStage1Attempts[card.id]) || 0;
    if (stage === 1) {
      stage1Attempt += 1;
      active.reviewStage1Attempts[card.id] = stage1Attempt;
      if (stage1Attempt === 1) {
        active.reviewOrigins[card.id] = result;
        quality = result === "known" ? 5 : result === "fuzzy" ? 3 : 1;
      } else if (known) {
        quality = Math.max(quality, 4);
      } else {
        quality = Math.max(0, quality - 1);
      }
    } else if (stage === 3) {
      if (known) {
        quality = Math.max(quality, active.reviewOrigins[card.id] === "forgot" ? 3 : 4);
      } else {
        quality = Math.min(quality, 1);
      }
    } else if (mistake) {
      quality = Math.max(0, quality - 1);
    }
    active.reviewResults[card.id] = Math.max(0, Math.min(5, quality));
    active.currentEvent = null;
    active.pendingOutcome = null;
    active.currentOptions = null;

    if (stage === 1) {
      if (stage1Attempt === 1) {
        if (known) {
          if (!active.completedStageIds.includes(card.id)) active.completedStageIds.push(card.id);
        } else {
          insertEventWithGap({
            cardId: card.id,
            stage: result === "fuzzy" ? 1 : 2
          });
        }
      } else {
        insertEventWithGap({
          cardId: card.id,
          stage: known ? 3 : 2
        });
      }
    } else if (stage === 2) {
      insertEventWithGap({
        cardId: card.id,
        stage: result === true ? 3 : 2
      });
    } else if (stage === 3) {
      if (known) {
        if (!active.completedStageIds.includes(card.id)) {
          active.completedStageIds.push(card.id);
        }
      } else {
        insertEventWithGap({ cardId: card.id, stage: 2 });
      }
    }
    if (active.completedStageIds.includes(card.id)) {
      active.reviewSpellingIds = active.reviewSpellingIds || [];
      if (!active.reviewSpellingIds.includes(card.id)) {
        active.reviewSpellingIds.push(card.id);
      }
    }
    showReviewDetail(card);
  }

  function showReviewDetail(card) {
    const active = state.active;
    if (!active) return;
    active.phase = "detail";
    active.detailCardId = card.id;
    active.detailHistory = Array.isArray(active.detailHistory)
      ? active.detailHistory
      : [];
    if (active.detailHistory[active.detailHistory.length - 1] !== card.id) {
      active.detailHistory.push(card.id);
    }
    detailState = {
      cardId: card.id,
      mode: "session",
      returnScreen: "quiz-screen"
    };
    saveState();
    renderDetail();
    navigate("detail-screen", false);
  }

  function renderStage1(card) {
    const distractors = shuffle(cards.filter((item) => item.id !== card.id)).slice(0, 3);
    const options = shuffle([card, ...distractors]);
    state.active.currentOptions = options.map((option) => option.id);
    refs["quiz-body"].innerHTML = `
      <div class="quiz-stage">
        <h1 class="quiz-word">${esc(card.phrase)}</h1>
        <div class="quiz-phonetic"><button type="button" data-quiz-speak data-speech-key="phrase:${card.id}" aria-label="播放短语">美 ♪</button><span>短语读音</span></div>
        <p class="quiz-prompt">先回想短语含义再选择，想不起来 <button type="button" class="linkish" data-show-answer>「看答案」</button></p>
        <div class="meaning-options">
          ${options.map((option) => `
            <button class="meaning-option" type="button" data-option-id="${option.id}">
              <small>phr.</small><strong>${esc(option.meaning)}</strong>
            </button>
          `).join("")}
        </div>
      </div>`;
    refs["quiz-body"].querySelector("[data-quiz-speak]")?.addEventListener("click", (event) => {
      toggleSpeech(card.phrase, event.currentTarget.dataset.speechKey);
    });
    refs["quiz-body"].querySelector("[data-show-answer]")?.addEventListener("click", () => markStage1(card, null));
    refs["quiz-body"].querySelectorAll("[data-option-id]").forEach((button) => {
      button.addEventListener("click", () => markStage1(card, button.dataset.optionId));
    });
    updateSpeechButtonStates();
  }

  function markStage1(card, selectedId) {
    const active = state.active;
    if (!active || active.pendingOutcome) return;
    const correct = selectedId === card.id;
    if (!correct) {
      active.pendingOutcome = {
        selectedId,
        correct: false,
        options: active.currentOptions?.slice() || []
      };
      saveState();
      renderStage1Feedback(card, active.pendingOutcome);
      return;
    }
    applyStageOutcome(card, 1, true);
  }

  function renderStage1Feedback(card, outcome) {
    const optionIds = outcome.options?.length
      ? outcome.options
      : [card.id, ...shuffle(cards.filter((item) => item.id !== card.id)).slice(0, 3).map((item) => item.id)];
    const options = optionIds.map((id) => cardMap.get(id)).filter(Boolean);
    refs["quiz-body"].innerHTML = `
      <div class="quiz-stage">
        <h1 class="quiz-word">${esc(card.phrase)}</h1>
        <div class="quiz-phonetic"><button type="button" data-quiz-speak data-speech-key="phrase:${card.id}" aria-label="播放短语">美 ♪</button><span>短语读音</span></div>
        <p class="quiz-prompt">正确释义已标出，再把它放回语境里理解。</p>
        <div class="meaning-options">
          ${options.map((option) => {
            const classes = option.id === card.id ? "correct" : option.id === outcome.selectedId ? "wrong" : "dim";
            return `<button class="meaning-option ${classes}" type="button" disabled>
              <small>${option.id === card.id ? esc(card.phrase) : "phr."}</small>
              <strong>${esc(option.meaning)}</strong>
            </button>`;
          }).join("")}
        </div>
        <button class="quiz-see-answer" type="button" data-continue>继续</button>
      </div>`;
    refs["quiz-body"].querySelector("[data-quiz-speak]")?.addEventListener("click", (event) => {
      toggleSpeech(card.phrase, event.currentTarget.dataset.speechKey);
    });
    refs["quiz-body"].querySelector("[data-continue]")?.addEventListener("click", () => {
      state.active.pendingOutcome = null;
      state.active.currentOptions = null;
      applyStageOutcome(card, 1, false);
    });
    updateSpeechButtonStates();
  }

  function renderStage2(card) {
    refs["quiz-body"].innerHTML = `
      <div class="quiz-stage">
        <h1 class="quiz-word">${esc(card.phrase)}</h1>
        <div class="quiz-phonetic"><button type="button" data-quiz-speak data-speech-key="phrase:${card.id}" aria-label="播放短语">美 ♪</button><span>短语读音</span></div>
        <p class="quiz-prompt">看例句，判断自己是否理解这句话。</p>
        <button class="context-panel" type="button" data-play-sentence data-speech-key="sentence:${card.id}" aria-label="播放例句">
          <p>${highlightText(card.sentence, card.target)}</p>
          <p class="translation-hint is-hidden" data-translation>${esc(card.translation)}</p>
        </button>
        <button class="hint-button" type="button" data-hint aria-label="显示例句翻译">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M9 18h6M10 21h4"/>
            <path d="M8.5 14.5A6 6 0 1 1 15.5 14.5c-1 .8-1.5 1.4-1.5 2.5h-4c0-1.1-.5-1.7-1.5-2.5Z"/>
          </svg>
        </button>
        <p class="hint-caption" data-hint-caption>提示一下</p>
        <div class="known-actions">
          <button type="button" data-known="true">认识<span>能理解这句话</span></button>
          <button type="button" data-known="false">不认识<span>回到第一阶段</span></button>
        </div>
      </div>`;
    refs["quiz-body"].querySelector("[data-quiz-speak]")?.addEventListener("click", (event) => {
      toggleSpeech(card.phrase, event.currentTarget.dataset.speechKey);
    });
    refs["quiz-body"].querySelector("[data-play-sentence]")?.addEventListener("click", (event) => {
      toggleSpeech(card.sentence, event.currentTarget.dataset.speechKey);
    });
    refs["quiz-body"].querySelector("[data-hint]")?.addEventListener("click", () => {
      refs["quiz-body"].querySelector("[data-translation]")?.classList.remove("is-hidden");
      refs["quiz-body"].querySelector("[data-hint-caption]").textContent = "例句翻译已显示";
    });
    refs["quiz-body"].querySelectorAll("[data-known]").forEach((button) => {
      button.addEventListener("click", () => applyStageOutcome(card, 2, button.dataset.known === "true"));
    });
    updateSpeechButtonStates();
  }

  function renderStage3(card) {
    refs["quiz-body"].innerHTML = `
      <div class="quiz-stage">
        <h1 class="quiz-word">${esc(card.phrase)}</h1>
        <div class="quiz-phonetic"><button type="button" data-quiz-speak data-speech-key="phrase:${card.id}" aria-label="播放短语">美 ♪</button><span>无提示最后一关</span></div>
        <p class="last-stage-note">本短语最后一关：请在无提示的情况下判断</p>
        <div class="known-actions">
          <button type="button" data-known="true">认识<span>已经记住</span></button>
          <button type="button" data-known="false">不认识<span>回到第一阶段</span></button>
        </div>
      </div>`;
    refs["quiz-body"].querySelector("[data-quiz-speak]")?.addEventListener("click", (event) => {
      toggleSpeech(card.phrase, event.currentTarget.dataset.speechKey);
    });
    refs["quiz-body"].querySelectorAll("[data-known]").forEach((button) => {
      button.addEventListener("click", () => applyStageOutcome(card, 3, button.dataset.known === "true"));
    });
    updateSpeechButtonStates();
  }

  function applyStageOutcome(card, stage, correct) {
    const active = state.active;
    if (!active) return;
    active.attempts += 1;
    if (correct) active.correctAttempts += 1;
    recordActivity(correct);
    const record = cardRecord(card.id);
    record.seen += 1;
    record.lastSeen = Date.now();
    if (!correct) {
      record.wrong += 1;
      active.sessionMistakes[card.id] = (active.sessionMistakes[card.id] || 0) + 1;
    }

    if (correct && stage < 3) {
      insertEventWithGap({ cardId: card.id, stage: stage + 1 });
    } else if (!correct) {
      insertEventWithGap({ cardId: card.id, stage: 1 });
    } else if (!active.completedStageIds.includes(card.id)) {
      active.completedStageIds.push(card.id);
    }

    active.currentEvent = null;
    active.pendingOutcome = null;
    active.currentOptions = null;
    active.phase = "detail";
    active.detailCardId = card.id;
    active.detailHistory = Array.isArray(active.detailHistory) ? active.detailHistory : [];
    if (active.detailHistory[active.detailHistory.length - 1] !== card.id) {
      active.detailHistory.push(card.id);
    }
    detailState = { cardId: card.id, mode: "session", returnScreen: "quiz-screen" };
    saveState();
    renderDetail();
    navigate("detail-screen", false);
  }

  function renderDetail() {
    if (!detailState) return;
    const card = cardMap.get(detailState.cardId);
    const record = cardRecord(card.id);
    const active = state.active;
    const examples = getCardExamples(card);
    refs["detail-count"].textContent = active
      ? `${Math.min(active.completedStageIds.length + 1, active.totalCards.length)}/${active.totalCards.length}`
      : "笔记";
    refs["detail-favorite"].textContent = record.favorite ? "★" : "☆";
    refs["detail-mastered"].classList.toggle("is-active", Boolean(record.mastered));
    refs["detail-mastered"].setAttribute("aria-pressed", String(Boolean(record.mastered)));
    refs["detail-favorite"].setAttribute("aria-pressed", String(Boolean(record.favorite)));
    refs["next-from-detail"].textContent = detailState.mode === "session" ? "下一词" : "返回列表";
    refs["detail-content"].innerHTML = `
      <h1 class="detail-word">${esc(card.phrase)}</h1>
      <div class="detail-meta"><button type="button" data-detail-speak data-speech-key="phrase:${card.id}" aria-label="播放短语">美 ♪</button><span>短语发音</span></div>
      <p class="detail-meaning"><b>phr.</b><span>${esc(card.meaning)}</span></p>
      <section class="detail-examples" aria-label="例句">
        <header class="detail-examples-header"><strong>例句</strong><span>${examples.length} 条 · 点击文字查看例句卡</span></header>
        ${examples.map((example, index) => `
          <div class="detail-example">
            <span class="detail-example-side">
              <span class="detail-example-index">0${index + 1}</span>
              <button class="detail-example-play" type="button" data-play-example="${index}" data-speech-key="example:${card.id}:${index}" aria-label="播放例句">
                <span class="play-shape" aria-hidden="true">▷</span>
                <span class="stop-shape" aria-hidden="true">■</span>
              </button>
            </span>
            <div class="detail-example-copy" data-open-example="${index}" role="button" tabindex="0" aria-label="查看例句详情">
              ${example.meaningSense ? `<small class="detail-example-sense">${esc(example.meaningSense)}</small>` : ""}
              <p>${highlightText(example.sentence, example.target || card.target)}</p>
              <p>${esc(example.translation)}</p>
            </div>
          </div>
        `).join("")}
      </section>
      <div class="detail-tabs">
        <button class="active" type="button" data-detail-tab="usage">用法</button>
        <button type="button" data-detail-tab="related">相关</button>
        <button type="button" data-detail-tab="note">笔记</button>
      </div>
      <div class="detail-panel" id="detail-panel"></div>
      ${detailState.mode === "view" && detailState.returnScreen === "library-screen"
        ? '<button class="delete-phrase-button" type="button" data-delete-phrase>删除此短语</button>'
        : ""}`;
    renderDetailPanel("usage");
    refs["detail-content"].querySelector("[data-detail-speak]")?.addEventListener("click", (event) => {
      toggleSpeech(card.phrase, event.currentTarget.dataset.speechKey);
    });
    refs["detail-content"].querySelectorAll("[data-play-example]").forEach((button) => {
      const example = examples[Number(button.dataset.playExample)];
      if (!example) return;
      button.addEventListener("click", () => {
        toggleSpeech(example.sentence, button.dataset.speechKey);
      });
    });
    refs["detail-content"].querySelectorAll("[data-open-example]").forEach((button) => {
      button.addEventListener("click", () => openExample(card, Number(button.dataset.openExample) || 0, false));
      button.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          openExample(card, Number(button.dataset.openExample) || 0, false);
        }
      });
    });
    refs["detail-content"].querySelectorAll("[data-detail-tab]").forEach((button) => {
      button.addEventListener("click", () => {
        refs["detail-content"].querySelectorAll("[data-detail-tab]").forEach((item) => {
          item.classList.toggle("active", item === button);
        });
        renderDetailPanel(button.dataset.detailTab);
      });
    });
    refs["detail-content"].querySelector("[data-delete-phrase]")?.addEventListener("click", () => {
      removePhraseFromLibrary(card.id);
    });
    updateSpeechButtonStates();
    if (state.settings.autoSpeak) {
      setTimeout(() => {
        if (detailState?.cardId === card.id && visibleScreen() === "detail-screen") {
          speak(card.phrase, null, null, `phrase:${card.id}`);
        }
      }, 260);
    }
  }

  function renderDetailPanel(tab) {
    if (!detailState) return;
    const card = cardMap.get(detailState.cardId);
    const record = cardRecord(card.id);
    const panel = $("detail-panel");
    if (!panel) return;
    if (tab === "related") {
      panel.innerHTML = `<p>来源：${esc(card.source)}</p><p>核心例句：${esc(card.target)}</p><p>${esc(card.usageNote || "暂无额外词根或派生信息；短语学习以语境和搭配为主。")}</p>`;
    } else if (tab === "note") {
      panel.innerHTML = `<textarea class="detail-note-input" id="detail-note" placeholder="写下你对这个短语的理解、易错点或自己的例句"></textarea><p class="note-saved" id="note-saved"></p>`;
      const input = $("detail-note");
      const saved = $("note-saved");
      input.value = record.note || "";
      input.addEventListener("input", () => {
        record.note = input.value;
        saved.textContent = "已自动保存";
        saveState();
      });
    } else {
      panel.innerHTML = `<p>${esc(card.meaning)}</p><p>固定表达：${esc(card.phrase)}</p>`;
    }
  }

  function removePhraseFromLibrary(cardId) {
    const card = cardMap.get(cardId);
    if (!card) return;
    if (!window.confirm(`确定从短语库移除“${card.phrase}”吗？\n学习进度、笔记和每日队列中的记录也会一并删除。以后可以从短语库底部恢复。`)) {
      return;
    }

    const previousDeletedCardIds = new Set(deletedCardIds);
    deletedCardIds.add(cardId);
    if (!saveDeletedCardIds()) {
      deletedCardIds = previousDeletedCardIds;
      return;
    }

    stopAudioPlayback();
    delete state.cards[cardId];
    state.daily.newIds = state.daily.newIds.filter((id) => id !== cardId);
    state.daily.completedIds = state.daily.completedIds.filter((id) => id !== cardId);
    state.daily.reviewCompletedIds = state.daily.reviewCompletedIds.filter((id) => id !== cardId);
    state.history = state.history.map((entry) => {
      if (!Array.isArray(entry.cardIds) || !entry.cardIds.includes(cardId)) return entry;
      entry.cardIds = entry.cardIds.filter((id) => id !== cardId);
      entry.count = Math.max(0, entry.count - 1);
      return entry;
    });

    if (
      state.active?.totalCards?.includes(cardId)
      || state.active?.currentEvent?.cardId === cardId
      || state.active?.spelling?.currentId === cardId
    ) {
      state.active = null;
    }

    const returnScreen = detailState?.returnScreen || "library-screen";
    libraryState.ids = libraryState.ids.filter((id) => id !== cardId);
    detailState = null;
    refreshCardIndex();
    saveState();
    renderHome();
    renderContent();
    renderProgress();
    renderLibrary();
    if (returnScreen === "home-screen") navigate("home-screen", false);
    else navigate("library-screen", false);
    showToast(`已移出短语库：${card.phrase}`);
  }

  function restoreDeletedPhrases() {
    const restoreCount = deletedCardIds.size;
    if (!restoreCount) {
      showToast("没有已移除的短语");
      return;
    }
    if (!window.confirm(`恢复 ${restoreCount} 条已移出的短语吗？`)) return;

    const restoredIds = [...deletedCardIds];
    const previousDeletedCardIds = new Set(deletedCardIds);
    deletedCardIds.clear();
    if (!saveDeletedCardIds()) {
      deletedCardIds = previousDeletedCardIds;
      return;
    }

    refreshCardIndex();
    const restoredUnlearnedIds = restoredIds.filter((id) => cardMap.has(id) && !cardRecord(id).learnedDate);
    state.daily.newIds = orderNewCardIds([
      ...state.daily.newIds.filter((id) => cardMap.has(id)),
      ...restoredUnlearnedIds
    ]).slice(0, dailyNewTarget());
    libraryState.ids = cards.map((card) => card.id);
    saveState();
    renderHome();
    renderContent();
    renderProgress();
    renderLibrary();
    showToast(`已恢复 ${restoreCount} 条短语`);
  }

  function nextFromDetail() {
    if (!detailState) return;
    if (detailState.mode !== "session") {
      renderLibrary();
      navigate(detailState.returnScreen || "library-screen", false, "back", "slide");
      return;
    }
    const active = state.active;
    if (!active) {
      renderHome();
      navigate("home-screen");
      return;
    }
    if (!active.events.length && active.completedStageIds.length >= active.totalCards.length) {
      if (active.spelling?.currentId) {
        active.phase = "spelling";
        saveState();
        navigate("spelling-screen", false);
        renderSpelling();
        return;
      }
      beginSpelling();
      return;
    }
    nextQuizEvent("forward");
  }

  function returnFromSessionDetail() {
    if (detailState?.mode !== "session") return false;
    const active = state.active;
    detailState = null;
    if (!active) {
      renderHome();
      navigate("home-screen", false);
      return true;
    }
    active.phase = "quiz";
    active.detailCardId = null;
    if (!active.currentEvent && active.events.length) {
      active.currentEvent = active.events.shift();
    }
    if (active.currentEvent) {
      saveState();
      navigate("quiz-screen", false);
      renderQuiz();
      return true;
    }
    if (active.completedStageIds.length >= active.totalCards.length) {
      saveState();
      beginSpelling();
      return true;
    }
    nextQuizEvent();
    return true;
  }

  function beginSpelling() {
    const active = state.active;
    if (!active) return;
    const spellingIds = active.totalCards;
    if (!spellingIds.length) {
      completeSession();
      return;
    }
    active.phase = "spelling";
    active.spelling = {
      pending: spellingIds.slice(),
      round: 1,
      roundIds: [],
      index: 0,
      currentId: null,
      mistake: false,
      completedRoundIds: []
    };
    saveState();
    startSpellingRound();
  }

  function startSpellingRound(animateFromRight = false) {
    const active = state.active;
    if (!active?.spelling) return;
    const sp = active.spelling;
    if (!sp.pending.length) {
      completeSession();
      return;
    }
    sp.roundIds = sp.pending.slice();
    sp.index = 0;
    sp.currentId = sp.roundIds[0];
    sp.mistake = false;
    sp.completedRoundIds = [];
    sp.round = Math.max(1, sp.round || 1);
    saveState();
    navigate("spelling-screen");
    renderSpelling(animateFromRight);
  }

  function renderSpelling(animateFromRight = false) {
    const active = state.active;
    const sp = active?.spelling;
    if (!sp?.currentId) return;
    const card = cardMap.get(sp.currentId);
    refs["spelling-progress"].textContent = `${sp.index + 1}/${sp.roundIds.length}`;
    refs["spelling-round-label"].textContent = `第 ${sp.round || 1} 轮 · 写完后点击勾或按回车确认`;
    refs["spelling-meaning"].textContent = card.meaning;
    refs["spelling-input"].value = "";
    refs["spelling-feedback"].classList.add("is-hidden");
    refs["spelling-attempt"].replaceChildren();
    refs["spelling-screen"].classList.remove("show-diff");
    refs["spelling-submit"].classList.remove("is-ready");
    refs["spelling-input"].disabled = false;
    refs["spelling-dots"].replaceChildren();
    const visibleDotCount = Math.min(sp.roundIds.length, 11);
    const dotWindowStart = Math.max(
      0,
      Math.min(sp.index - Math.floor(visibleDotCount / 2), sp.roundIds.length - visibleDotCount)
    );
    sp.roundIds.slice(dotWindowStart, dotWindowStart + visibleDotCount).forEach((id, offset) => {
      const index = dotWindowStart + offset;
      const dot = document.createElement("i");
      if (sp.completedRoundIds.includes(id)) dot.className = "done";
      else if (index === sp.index) dot.className = "current";
      if (sp.mistake && index === sp.index) dot.className = "current";
      refs["spelling-dots"].append(dot);
    });
    if (animateFromRight) {
      const card = refs["spelling-card"];
      card.classList.remove("enter-from-right");
      void card.offsetWidth;
      card.classList.add("enter-from-right");
      setTimeout(() => card.classList.remove("enter-from-right"), 280);
    }
    setTimeout(() => refs["spelling-input"].focus(), 80);
  }

  function normalizeSpelling(value) {
    let result = String(value || "")
      .normalize("NFKC")
      .replace(/[’‘]/g, "'")
      .replace(/[‐‑‒–—―]/g, "-")
      .replace(/[^\p{L}\p{N}'\-\s]/gu, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (state.settings.ignoreCase) result = result.toLowerCase();
    return result;
  }

  function buildSpellingDiff(input, target) {
    const left = Array.from(target);
    const right = Array.from(input);
    const rows = left.length + 1;
    const cols = right.length + 1;
    const matrix = Array.from({ length: rows }, () => Array(cols).fill(0));
    for (let row = 0; row < rows; row += 1) matrix[row][0] = row;
    for (let col = 0; col < cols; col += 1) matrix[0][col] = col;
    for (let row = 1; row < rows; row += 1) {
      for (let col = 1; col < cols; col += 1) {
        matrix[row][col] = left[row - 1] === right[col - 1]
          ? matrix[row - 1][col - 1]
          : 1 + Math.min(matrix[row - 1][col], matrix[row][col - 1], matrix[row - 1][col - 1]);
      }
    }

    const operations = [];
    let row = left.length;
    let col = right.length;
    while (row > 0 || col > 0) {
      if (row > 0 && col > 0 && left[row - 1] === right[col - 1]) {
        operations.push({ type: "correct", char: right[col - 1] });
        row -= 1;
        col -= 1;
      } else if (row > 0 && col > 0 && matrix[row][col] === matrix[row - 1][col - 1] + 1) {
        operations.push({ type: "wrong", char: right[col - 1] });
        row -= 1;
        col -= 1;
      } else if (col > 0 && matrix[row][col] === matrix[row][col - 1] + 1) {
        operations.push({ type: "wrong", char: right[col - 1] });
        col -= 1;
      } else {
        operations.push({ type: "missing", char: "_" });
        row -= 1;
      }
    }
    return operations.reverse();
  }

  function renderSpellingComparison(input, target) {
    const normalizedInput = normalizeSpelling(input);
    const normalizedTarget = normalizeSpelling(target);
    const container = refs["spelling-attempt"];
    container.replaceChildren();
    const operations = buildSpellingDiff(normalizedInput, normalizedTarget);
    let previousWasMissing = false;
    operations.forEach((operation) => {
      if (operation.type === "missing" && previousWasMissing) return;
      previousWasMissing = operation.type === "missing";
      const span = document.createElement("span");
      span.className = `diff-${operation.type}`;
      span.textContent = operation.char === " " ? "\u00a0" : operation.char;
      container.append(span);
    });
    container.setAttribute("aria-label", `你输入：${input || "空"}`);
    refs["correct-phrase"].textContent = target;
    refs["correct-phrase"].setAttribute("aria-label", `正确拼写：${target}`);
    refs["spelling-feedback"].classList.remove("is-hidden");
    refs["spelling-screen"].classList.add("show-diff");
  }

  function handleSpellingInput() {
    const active = state.active;
    const sp = active?.spelling;
    if (!sp?.currentId || refs["spelling-screen"].classList.contains("is-hidden")) return;
    refs["spelling-screen"].classList.remove("show-diff");
    refs["spelling-feedback"].classList.add("is-hidden");
    refs["spelling-attempt"].replaceChildren();
    refs["spelling-submit"].classList.remove("is-ready");
    refs["spelling-round-label"].textContent = `第 ${sp.round || 1} 轮 · 写完后点击勾或按回车确认`;
  }

  function submitSpelling() {
    const active = state.active;
    const sp = active?.spelling;
    if (!sp) return;
    const now = performance.now();
    if (now < spellingSubmitLockUntil) return;
    spellingSubmitLockUntil = now + 300;
    const card = cardMap.get(sp.currentId);
    const input = refs["spelling-input"].value;
    const correct = normalizeSpelling(input) === normalizeSpelling(card.phrase);
    if (!correct) {
      if (!sp.mistake) {
        recordActivity(false);
        cardRecord(card.id).wrong += 1;
        active.sessionMistakes[card.id] = (active.sessionMistakes[card.id] || 0) + 1;
        if (active.type === "review") {
          active.reviewResults = active.reviewResults || {};
          active.reviewResults[card.id] = Math.max(
            0,
            (active.reviewResults[card.id] ?? 3) - 1
          );
        }
      }
      sp.mistake = true;
      renderSpellingComparison(input, card.phrase);
      refs["spelling-input"].focus();
      saveState();
      return;
    }

    if (sp.mistake) {
      // Correcting the same item does not count as a first-try success.
    } else {
      recordActivity(true);
      sp.pending = sp.pending.filter((id) => id !== card.id);
    }
    sp.completedRoundIds.push(card.id);
    sp.index += 1;
    sp.mistake = false;
    if (sp.index >= sp.roundIds.length) {
      if (sp.pending.length) {
        sp.round += 1;
        startSpellingRound(true);
        showToast("首拼正确的短语已退出，其余进入下一轮");
      } else {
        completeSession();
      }
      return;
    }
    sp.currentId = sp.roundIds[sp.index];
    saveState();
    renderSpelling(true);
  }

  function completeSession() {
    const active = state.active;
    if (!active) return;
    if (active.type === "direct-spell") {
      accumulateStudyTime(active);
      restoreAfterDirectSpelling(true);
      return;
    }
    accumulateStudyTime(active);
    const now = Date.now();
    if (active.type === "learn" || active.type === "early-learn") {
      active.totalCards.forEach((id) => {
        const record = cardRecord(id);
        const mistakes = active.sessionMistakes[id] || 0;
        const initialInterval = Math.max(
          0.25,
          reviewDelayDays(1, record.wrong, mistakes)
        );
        record.learnedDate = studyDayKey();
        record.level = Math.max(1, record.level);
        record.repetitions = 0;
        record.intervalDays = initialInterval;
        record.smIntervalDays = 1;
        record.lastReviewedAt = now;
        record.retention = 1;
        record.due = studyDueTimestamp(initialInterval, new Date(now));
        record.lastSeen = now;
        if (!state.daily.completedIds.includes(id)) state.daily.completedIds.push(id);
      });
    } else {
      active.totalCards.forEach((id) => {
        const record = cardRecord(id);
        const quality = active.reviewResults?.[id] ?? 5;
        scheduleNextReview(record, quality);
        if (!state.daily.reviewCompletedIds.includes(id)) state.daily.reviewCompletedIds.push(id);
      });
    }

    const summary = {
      type: active.type,
      count: active.totalCards.length,
      accuracy: active.attempts ? Math.round((active.correctAttempts / active.attempts) * 100) : 0
    };
    state.summaryReturnCardId = active.detailCardId
      || active.spelling?.currentId
      || active.totalCards[active.totalCards.length - 1]
      || null;
    recordSessionHistory(active, true);
    state.active = null;
    saveState();
    renderSummary(summary);
  }

  function scheduleNextReview(record, quality) {
    const reviewedAt = Date.now();
    const grade = clamp(Math.round(Number(quality)), 0, 5, 3);
    const oldEase = clamp(Number(record.ease), 1.3, 4, 2.5);
    const previousInterval = Math.max(1, Number(record.intervalDays) || 1);
    const oldSmInterval = Math.max(
      1,
      Number(record.smIntervalDays) || previousInterval
    );
    const lastReviewedAt = Number(record.lastReviewedAt)
      || Number(record.lastSeen)
      || reviewedAt;
    const elapsedDays = Math.max(0, (reviewedAt - lastReviewedAt) / DAY_MS);
    const retention = ebbinghausRetention(elapsedDays, previousInterval);
    record.ease = clamp(
      oldEase + (0.1 - (5 - grade) * (0.08 + (5 - grade) * 0.02)),
      1.3,
      4,
      oldEase
    );
    record.retention = retention;
    if (grade < 3) {
      record.repetitions = 0;
      record.intervalDays = 1;
      record.smIntervalDays = 1;
      record.level = Math.max(0, (record.level || 0) - 1);
    } else {
      record.repetitions = Math.max(0, Number(record.repetitions) || 0) + 1;
      let baseInterval = 1;
      if (record.repetitions === 2) baseInterval = 6;
      else if (record.repetitions > 2) {
        baseInterval = Math.max(1, oldSmInterval * record.ease);
      }
      record.smIntervalDays = baseInterval;
      const retentionFactor = clamp(
        retention / EBBINGHAUS_TARGET_RETENTION,
        0.7,
        1.15,
        1
      );
      record.intervalDays = Math.max(1, Math.round(baseInterval * retentionFactor));
      record.level = Math.min(7, Math.max(1, record.repetitions));
    }
    record.lastQuality = grade;
    record.lastReviewedAt = reviewedAt;
    record.due = studyDueTimestamp(record.intervalDays, new Date(reviewedAt));
    record.lastSeen = reviewedAt;
  }

  function ebbinghausRetention(elapsedDays, intervalDays) {
    const interval = Math.max(1, Number(intervalDays) || 1);
    const stabilityDays = interval / -Math.log(EBBINGHAUS_TARGET_RETENTION);
    return clamp(
      Math.exp(-Math.max(0, elapsedDays) / stabilityDays),
      0.01,
      1,
      1
    );
  }

  function reviewDelayDays(baseDays, wrongCount, sessionMistakes) {
    const mistakePressure = Math.min(3.2, wrongCount * 0.18 + sessionMistakes * 0.5);
    return Math.max(0.25, baseDays / (1 + mistakePressure));
  }

  function renderSummary(summary) {
    refs["summary-title"].textContent = summary.type === "review"
      ? "复习完成"
      : summary.type === "early-learn"
        ? "提前学习完成"
        : "今日新学完成";
    refs["summary-copy"].textContent = summary.type === "review"
      ? "复习结果已按艾宾浩斯遗忘曲线与 SuperMemo 算法安排下一次出现。"
      : `${summary.count} 条新短语已通过三阶段学习和拼写验证。`;
    refs["summary-count"].textContent = String(summary.count);
    refs["summary-accuracy"].textContent = `${summary.accuracy}%`;
    const ready = reviewCardsForToday().length;
    refs["summary-again"].textContent = ready ? `继续复习 ${ready} 条` : "提前复习一组";
    refs["summary-again"].dataset.hasDue = ready ? "true" : "false";
    navigate("summary-screen", false);
  }

  function runExampleContentMotion(direction, update) {
    if (!exampleState || exampleMotionLocked) return false;
    exampleMotionLocked = true;
    const token = ++exampleMotionToken;
    const copy = document.querySelector(".example-copy");
    if (!copy) {
      update();
      exampleMotionLocked = false;
      return true;
    }
    copy.classList.remove("example-copy-enter-next", "example-copy-enter-prev");
    update();
    void copy.offsetWidth;
    copy.classList.add(direction > 0 ? "example-copy-enter-next" : "example-copy-enter-prev");
    setTimeout(() => {
      copy.classList.remove("example-copy-enter-next", "example-copy-enter-prev");
      if (token === exampleMotionToken) exampleMotionLocked = false;
    }, 280);
    return true;
  }

  function runExampleSheetMotion(direction, update) {
    if (!exampleState || exampleMotionLocked) return false;
    exampleMotionLocked = true;
    const token = ++exampleMotionToken;
    const sheet = document.querySelector(".example-sheet");
    if (!sheet) {
      exampleMotionLocked = false;
      return false;
    }
    sheet.classList.remove("example-page-out-next", "example-page-out-prev", "example-page-in-next", "example-page-in-prev");
    void sheet.offsetWidth;
    sheet.classList.add(direction > 0 ? "example-page-out-next" : "example-page-out-prev");
    setTimeout(() => {
      if (token !== exampleMotionToken || !exampleState) return false;
      sheet.classList.remove("example-page-out-next", "example-page-out-prev");
      update();
      sheet.classList.add(direction > 0 ? "example-page-in-next" : "example-page-in-prev");
      setTimeout(() => {
        sheet.classList.remove("example-page-in-next", "example-page-in-prev");
        if (token === exampleMotionToken) exampleMotionLocked = false;
      }, 280);
    }, 210);
    return true;
  }

  function renderExampleRow(card, index, playAudio = true) {
    const examples = getCardExamples(card);
    const safeIndex = clamp(index, 0, examples.length - 1, 0);
    const example = examples[safeIndex];
    if (!example) return null;
    exampleState.index = safeIndex;
    refs["example-sentence"].innerHTML = highlightText(example.sentence, example.target);
    refs["example-translation"].textContent = example.translation;
    refs["example-dots"].innerHTML = examples.map((_, dotIndex) => `<span class="${dotIndex === safeIndex ? "active" : ""}"></span>`).join("");
    const speechKey = `example-modal:${card.id}:${safeIndex}`;
    refs["example-sentence"].dataset.speechKey = speechKey;
    refs["example-sentence"].dataset.defaultSpeechLabel = "播放例句";
    refs["example-sentence"].setAttribute("role", "button");
    refs["example-sentence"].setAttribute("tabindex", "0");
    updateSpeechButtonStates();
    if (playAudio) speak(example.sentence, null, null, speechKey);
    return example;
  }

  function openExample(card, index = 0, playAudio = true) {
    const examples = getCardExamples(card);
    const safeIndex = clamp(index, 0, examples.length - 1, 0);
    const example = examples[safeIndex];
    if (!example) return;
    document.querySelector(".example-copy")?.classList.remove(
      "example-copy-enter-next",
      "example-copy-enter-prev"
    );
    document.querySelector(".example-sheet")?.classList.remove(
      "example-page-out-next",
      "example-page-out-prev",
      "example-page-in-next",
      "example-page-in-prev"
    );
    const definitionSenses = getMeaningSenses(card.meaning);
    const matchedSenseIndex = definitionSenses.indexOf(example.meaningSense);
    exampleState = {
      card,
      index: safeIndex,
      definitionSenses,
      definitionIndex: matchedSenseIndex >= 0 ? matchedSenseIndex : 0
    };
    refs["example-source"].textContent = `${safeIndex === 0 ? "笔记原句" : "补充例句"} · ${card.source}`;
    refs["example-art"].style.backgroundImage = `url("${scenes[homeSceneIndex % scenes.length].file}")`;
    renderExampleDefinition(false);
    renderExampleRow(card, safeIndex, false);
    const reveal = () => {
      const backdrop = refs["example-backdrop"];
      backdrop.classList.remove("is-closing");
      backdrop.classList.remove("is-hidden");
      backdrop.classList.remove("is-opening");
      void backdrop.offsetWidth;
      backdrop.classList.add("is-opening");
      setTimeout(() => backdrop.classList.remove("is-opening"), 240);
      if (playAudio) {
        const speechKey = `example-modal:${card.id}:${safeIndex}`;
        speak(example.sentence, null, null, speechKey);
      }
    };
    reveal();
  }

  function shiftExample(direction) {
    if (!exampleState) return;
    const examples = getCardExamples(exampleState.card);
    if (examples.length < 2) {
      showToast("当前短语只有 1 个例句");
      return;
    }
    const nextIndex = (exampleState.index + direction + examples.length) % examples.length;
    runExampleContentMotion(direction, () => {
      if (exampleState) renderExampleRow(exampleState.card, nextIndex);
    }).catch(() => {});
  }

  function findExampleIndexForSense(card, senseIndex, currentIndex = -1) {
    const examples = getCardExamples(card);
    if (!examples.length) return 0;
    const safeSenseIndex = clamp(Number(senseIndex), 0, Math.max(0, getMeaningSenses(card.meaning).length - 1), 0);
    const matchingIndexes = examples
      .map((example, index) => ({ example, index }))
      .filter(({ example }) => example.meaningSenseIndex === safeSenseIndex)
      .map(({ index }) => index);
    if (matchingIndexes.length) {
      return matchingIndexes.find((index) => index !== currentIndex) ?? matchingIndexes[0];
    }
    return clamp(safeSenseIndex, 0, examples.length - 1, 0);
  }

  function shiftExampleDefinition(direction) {
    if (!exampleState) return;
    const senses = exampleState.definitionSenses || getMeaningSenses(exampleState.card.meaning);
    if (senses.length < 2) {
      showToast("当前短语只有 1 个释义");
      return;
    }
    const nextIndex = (exampleState.definitionIndex + direction + senses.length) % senses.length;
    const nextExampleIndex = findExampleIndexForSense(
      exampleState.card,
      nextIndex,
      exampleState.index
    );
    runExampleSheetMotion(direction, () => {
      if (!exampleState) return;
      exampleState.definitionIndex = nextIndex;
      refs["example-source"].textContent = `释义 ${nextIndex + 1}/${senses.length} · ${exampleState.card.source}`;
      renderExampleDefinition(true);
      renderExampleRow(exampleState.card, nextExampleIndex, false);
    }).catch(() => {});
  }

  function renderExampleDefinition(show) {
    if (!exampleState) return;
    const senses = exampleState.definitionSenses || getMeaningSenses(exampleState.card.meaning);
    const definitionIndex = clamp(exampleState.definitionIndex, 0, Math.max(0, senses.length - 1), 0);
    const definition = senses[definitionIndex] || exampleState.card.meaning;
    refs["example-definition"].innerHTML = show
      ? `<small class="definition-page-count">释义 ${definitionIndex + 1}/${senses.length}</small><p><b>phr.</b>${esc(definition)}</p>`
      : `<button class="definition-reveal" type="button" data-show-definition>查看当前释义</button>`;
    refs["example-definition"].querySelector("[data-show-definition]")?.addEventListener("click", () => renderExampleDefinition(true));
  }

  function openSubpage(type) {
    refs["subpage-title"].textContent = type === "notebook" ? "短语本" : type === "sentences" ? "句库" : "笔记";
    const content = refs["subpage-content"];
    if (type === "notebook") {
      content.innerHTML = `
        <div class="subpage-card"><h3>我的自建短语本</h3><p>共 ${cards.length} 条短语 · 每日新学 ${dailyNewTarget()} 条</p><p class="spaced">已学 ${learnedCards().length} 条，复习中 ${Math.max(0, learnedCards().length - Object.values(state.cards).filter((item) => item.level >= 4).length)} 条。</p></div>
        <button class="menu-row" type="button" data-open-all-library><span class="menu-icon blue">▤</span><strong>notes</strong><small>${cards.length} 条</small></button>`;
      content.querySelector("[data-open-all-library]")?.addEventListener("click", () => openLibrary("current", false));
    } else if (type === "sentences") {
      content.innerHTML = cards.map((card) => `
        <div class="subpage-card"><h3>${esc(card.phrase)}</h3><p>${esc(card.sentence)}</p><p class="spaced">${esc(card.translation)}</p></div>
      `).join("");
    } else {
      const notes = cards.filter((card) => cardRecord(card.id).note?.trim());
      content.innerHTML = notes.length
        ? notes.map((card) => `<div class="subpage-card"><h3>${esc(card.phrase)}</h3><p>${esc(cardRecord(card.id).note)}</p></div>`).join("")
        : `<div class="subpage-card"><h3>还没有笔记</h3><p>在短语详情页切换到“笔记”即可记录理解、易错点或自造句。</p></div>`;
    }
    navigate("subpage-screen");
  }

  function openAudio(ids) {
    audioState = { ids: ids.slice(), index: 0, playing: false, listenedCount: 0, historyRecorded: false };
    renderAudio();
    navigate("audio-screen");
  }

  function renderAudio() {
    if (!audioState.ids.length) {
      showToast("没有可播放的短语");
      return;
    }
    const card = cardMap.get(audioState.ids[audioState.index]);
    refs["audio-phrase"].textContent = card.phrase;
    refs["audio-example"].textContent = card.sentence;
    refs["audio-translation"].textContent = card.translation;
    refs["audio-count"].textContent = `${audioState.index + 1} / ${audioState.ids.length}`;
    refs["audio-play"].textContent = audioState.playing ? "停止" : "播放";
  }

  function toggleAudio() {
    if (audioState.playing) {
      stopAudioPlayback();
      renderAudio();
      return;
    }
    playAudioCurrent();
  }

  function playAudioCurrent() {
    if (!audioState.ids.length) return;
    if (!audioState.historyRecorded) {
      audioState.historyRecorded = true;
      recordModeHistory("listen", audioState.ids.length, 0, 100);
    }
    audioState.playing = true;
    renderAudio();
    playNextAudioItem();
  }

  function playNextAudioItem() {
    if (!audioState.playing || !audioState.ids.length || visibleScreen() !== "audio-screen") return;
    const card = cardMap.get(audioState.ids[audioState.index]);
    const stopOnFailure = () => {
      audioState.playing = false;
      renderAudio();
    };
    speak(card.phrase, () => {
      if (!audioState.playing) return;
      speak(card.sentence, () => {
        if (!audioState.playing) return;
        audioState.index = (audioState.index + 1) % audioState.ids.length;
        audioState.listenedCount = Math.min(
          audioState.ids.length,
          (audioState.listenedCount || 0) + 1
        );
        renderAudio();
        setTimeout(() => {
          if (audioState.playing && visibleScreen() === "audio-screen") playNextAudioItem();
        }, 320);
      }, stopOnFailure);
    }, stopOnFailure);
  }

  function updateSpeechButtonStates() {
    document.querySelectorAll("[data-speech-key]").forEach((button) => {
      const active = Boolean(activeSpeechKey) && button.dataset.speechKey === activeSpeechKey;
      if (!button.dataset.defaultSpeechLabel) {
        button.dataset.defaultSpeechLabel = button.getAttribute("aria-label") || "播放";
      }
      button.classList.toggle("is-speaking", active);
      button.setAttribute("aria-pressed", String(active));
      button.setAttribute(
        "aria-label",
        active ? "停止播放" : button.dataset.defaultSpeechLabel
      );
    });
  }

  function speak(text, onEnd, onError, speechKey = null) {
    stopSpeaking();
    const token = speechPlaybackToken;
    activeSpeechKey = speechKey;
    updateSpeechButtonStates();
    if (!("speechSynthesis" in window) || !("SpeechSynthesisUtterance" in window)) {
      activeSpeechKey = null;
      updateSpeechButtonStates();
      showToast("当前浏览器不支持系统语音");
      if (onError) onError();
      else onEnd?.();
      return;
    }

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "en-US";
    utterance.rate = 0.86;
    utterance.volume = 1;
    const voices = window.speechSynthesis.getVoices();
    const voice = voices.find((item) => /^en[-_]US/i.test(item.lang))
      || voices.find((item) => /^en[-_]/i.test(item.lang));
    if (voice) utterance.voice = voice;

    speechStartTimer = setTimeout(() => {
      if (token !== speechPlaybackToken) return;
      speechStartTimer = null;
      window.speechSynthesis.cancel();
      activeSpeechKey = null;
      updateSpeechButtonStates();
      showToast("语音未能启动，请再次点击播放或发音按钮");
      if (onError) onError();
      else onEnd?.();
    }, 5000);
    utterance.onstart = () => {
      if (token !== speechPlaybackToken) return;
      clearTimeout(speechStartTimer);
      speechStartTimer = null;
    };
    utterance.onend = () => {
      if (token !== speechPlaybackToken) return;
      clearTimeout(speechStartTimer);
      speechStartTimer = null;
      activeSpeechKey = null;
      updateSpeechButtonStates();
      onEnd?.();
    };
    utterance.onerror = () => {
      if (token !== speechPlaybackToken) return;
      clearTimeout(speechStartTimer);
      speechStartTimer = null;
      activeSpeechKey = null;
      updateSpeechButtonStates();
      showToast("系统语音播放失败，请检查手机语音设置");
      if (onError) onError();
      else onEnd?.();
    };
    window.speechSynthesis.speak(utterance);
  }

  function toggleSpeech(text, speechKey, onEnd, onError) {
    if (activeSpeechKey === speechKey) {
      stopSpeaking();
      return;
    }
    speak(text, onEnd, onError, speechKey);
  }

  function stopSpeaking() {
    speechPlaybackToken += 1;
    activeSpeechKey = null;
    if (speechStartTimer) {
      clearTimeout(speechStartTimer);
      speechStartTimer = null;
    }
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    updateSpeechButtonStates();
  }

  function stopAudioPlayback() {
    audioState.playing = false;
    stopSpeaking();
    if (audioState.historyRecorded && audioState.ids.length) {
      recordModeHistory(
        "listen",
        audioState.ids.length,
        Math.round((audioState.listenedCount || 0) / audioState.ids.length * 100),
        100
      );
    }
    if (refs["audio-play"]) refs["audio-play"].textContent = "播放";
  }

  function exportProgress() {
    const payload = {
      app: "phrase-context",
      version: 4,
      exportedAt: new Date().toISOString(),
      state,
      customCards,
      deletedCardIds: [...deletedCardIds]
    };
    downloadText(JSON.stringify(payload, null, 2), `狂背单词_学习进度_${todayKey()}.json`, "application/json");
  }

  function exportVisiblePhrases() {
    const ids = getFilteredLibraryCards();
    const content = ids.map((id) => {
      const card = cardMap.get(id);
      return `${card.phrase}\t${card.meaning}`;
    }).join("\r\n");
    downloadText(content, `狂背单词_${todayKey()}.txt`, "text/plain");
  }

  function downloadText(content, filename, type) {
    const blob = new Blob([content], { type: `${type};charset=utf-8` });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function importProgress(file) {
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      if (parsed?.app !== "phrase-context" || !parsed?.state) throw new Error("invalid");
      if (!window.confirm("导入会覆盖当前设备上的全部学习进度，是否继续？")) return;
      if (Array.isArray(parsed.customCards)) {
        customCards = parsed.customCards
          .filter((card) => card && card.id && card.phrase && card.meaning)
          .map((card) => normalizeCustomCard(card));
        saveCustomCards();
      }
      deletedCardIds = new Set(
        Array.isArray(parsed.deletedCardIds) ? parsed.deletedCardIds.map(String) : []
      );
      saveDeletedCardIds();
      refreshCardIndex();
      state = normalizeState(parsed.state);
      saveState();
      closeSettings();
      renderHome();
      renderContent();
      renderProgress();
      showToast("学习进度已导入");
    } catch (_) {
      window.alert("无法导入：文件不是有效的狂背单词进度备份。");
    } finally {
      refs["import-file"].value = "";
    }
  }

  function resetProgress() {
    if (!window.confirm("确定清除全部学习进度并恢复所有已移出的短语吗？此操作无法撤销。")) return;
    deletedCardIds.clear();
    saveDeletedCardIds();
    refreshCardIndex();
    state = blankState();
    ensureDaily();
    saveState();
    saveBackupSnapshotNow().catch(() => {});
    closeSettings();
    renderHome();
    renderContent();
    renderProgress();
    renderLibrary();
    showToast("学习进度已清除，全部短语已恢复");
  }

  function openSettings() {
    const backdrop = refs["settings-backdrop"];
    backdrop.classList.remove("is-closing");
    backdrop.classList.remove("is-hidden");
    backdrop.classList.remove("is-opening");
    void backdrop.offsetWidth;
    backdrop.classList.add("is-opening");
    setTimeout(() => backdrop.classList.remove("is-opening"), 240);
  }

  function closeSettings() {
    const backdrop = refs["settings-backdrop"];
    if (backdrop.classList.contains("is-hidden")) return;
    backdrop.classList.remove("is-opening");
    backdrop.classList.remove("is-closing");
    void backdrop.offsetWidth;
    backdrop.classList.add("is-closing");
    setTimeout(() => {
      backdrop.classList.add("is-hidden");
      backdrop.classList.remove("is-closing");
    }, 230);
  }

  function showToast(message) {
    clearTimeout(toastTimer);
    refs["toast"].textContent = message;
    refs["toast"].classList.add("show");
    toastTimer = setTimeout(() => refs["toast"].classList.remove("show"), 1800);
  }

  function leaveSession() {
    const leavingSpelling = visibleScreen() === "spelling-screen";
    if (state.active?.type === "direct-spell") {
      accumulateStudyTime(state.active);
      restoreAfterDirectSpelling(false);
      return;
    }
    const returnScreen = state.active?.returnScreen || "home-screen";
    if (state.active) {
      accumulateStudyTime(state.active);
      recordSessionHistory(state.active, false);
      saveState();
    }
    const storedPath = Array.isArray(state.active?.returnPath)
      ? state.active.returnPath.filter((screen) => screenIds.includes(screen))
      : [];
    if (storedPath[storedPath.length - 1] !== returnScreen) storedPath.length = 0;
    navigationStack = returnScreen === "home-screen"
      ? ["home-screen"]
      : storedPath.length
        ? storedPath
        : ["home-screen", returnScreen];
    renderScreen(returnScreen);
    transitionScreen(returnScreen, "back", leavingSpelling ? "fade" : "slide");
  }

  function finishToHome(showMessage) {
    if (state.active) {
      accumulateStudyTime(state.active);
      saveState();
    }
    renderHome();
    navigate("home-screen");
    if (showMessage) showToast("学习进度已保存");
  }

  function toggleFavorite() {
    if (!detailState) return;
    toggleFavoriteForCard(detailState.cardId);
  }

  function syncCardStateButtons(scope, card) {
    if (!card) return;
    const record = cardRecord(card.id);
    if (scope === "quiz") {
      refs["quiz-favorite"].textContent = record.favorite ? "★" : "☆";
      refs["quiz-favorite"].setAttribute("aria-pressed", String(Boolean(record.favorite)));
      refs["quiz-mastered"].classList.toggle("is-active", Boolean(record.mastered));
      refs["quiz-mastered"].setAttribute("aria-pressed", String(Boolean(record.mastered)));
    } else if (scope === "detail") {
      refs["detail-favorite"].textContent = record.favorite ? "★" : "☆";
      refs["detail-favorite"].setAttribute("aria-pressed", String(Boolean(record.favorite)));
      refs["detail-mastered"].classList.toggle("is-active", Boolean(record.mastered));
      refs["detail-mastered"].setAttribute("aria-pressed", String(Boolean(record.mastered)));
    }
  }

  function toggleFavoriteForCard(cardId) {
    const record = cardRecord(cardId);
    record.favorite = !record.favorite;
    saveState();
    const card = cardMap.get(cardId);
    syncCardStateButtons("quiz", card);
    syncCardStateButtons("detail", card);
    if (visibleScreen() === "library-screen") renderLibrary();
    showToast(record.favorite ? "已收藏" : "已取消收藏");
  }

  function toggleMasteredForCard(cardId) {
    const record = cardRecord(cardId);
    record.mastered = !record.mastered;
    if (record.mastered) {
      state.daily.newIds = state.daily.newIds.filter((id) => id !== cardId);
    }
    saveState();
    const card = cardMap.get(cardId);
    syncCardStateButtons("quiz", card);
    syncCardStateButtons("detail", card);
    renderHome();
    renderContent();
    renderProgress();
    if (visibleScreen() === "library-screen") renderLibrary();
    showToast(record.mastered ? "已标熟 · 不再进入新学与复习" : "已取消标熟");
  }

  function startDirectSpelling(cardId) {
    if (!cardMap.has(cardId)) return;
    const returnScreen = visibleScreen();
    const resumeSuspended = returnScreen === "quiz-screen" || detailState?.mode === "session";
    state.suspendedActive = state.active ? JSON.parse(JSON.stringify(state.active)) : null;
    state.directSpellingReturn = {
      screen: returnScreen,
      detailCardId: detailState?.cardId || null,
      detailReturnScreen: detailState?.returnScreen || null,
      resumeSuspended,
      navigationPath: navigationStack.slice()
    };
    startSpellingOnly([cardId], "direct-spell", returnScreen);
  }

  function restoreAfterDirectSpelling(completed) {
    const returnInfo = state.directSpellingReturn || {};
    const suspended = state.suspendedActive;
    state.suspendedActive = null;
    state.directSpellingReturn = null;
    state.active = suspended || null;
    navigationStack = Array.isArray(returnInfo.navigationPath)
      ? returnInfo.navigationPath.filter((screen) => screenIds.includes(screen))
      : ["home-screen"];
    if (!navigationStack.length || navigationStack[0] !== "home-screen") {
      navigationStack = ["home-screen"];
    }
    if (navigationStack.length === 1 && returnInfo.screen === "detail-screen") {
      const detailParent = returnInfo.detailReturnScreen || "library-screen";
      if (detailParent !== "home-screen") navigationStack.push(detailParent);
      navigationStack.push("detail-screen");
    } else if (navigationStack.length === 1 && returnInfo.screen && returnInfo.screen !== "home-screen") {
      navigationStack.push(returnInfo.screen);
    }
    saveState();
    if (returnInfo.resumeSuspended && suspended) {
      resumeActive();
    } else if (returnInfo.screen === "detail-screen" && cardMap.has(returnInfo.detailCardId)) {
      detailState = {
        cardId: returnInfo.detailCardId,
        mode: "view",
        returnScreen: returnInfo.detailReturnScreen || "library-screen"
      };
      renderDetail();
      transitionScreen("detail-screen", "back", "fade");
    } else {
      renderHome();
      renderContent();
      renderProgress();
      const target = returnInfo.screen && returnInfo.screen !== "spelling-screen"
        ? returnInfo.screen
        : "home-screen";
      renderScreen(target);
      transitionScreen(target, "back", "fade");
    }
    if (completed) showToast("拼写练习完成");
  }

  function esc(value) {
    return String(value ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function highlightText(sentence, target) {
    const index = sentence.toLowerCase().indexOf(target.toLowerCase());
    if (index < 0) return esc(sentence);
    return `${esc(sentence.slice(0, index))}<mark>${esc(sentence.slice(index, index + target.length))}</mark>${esc(sentence.slice(index + target.length))}`;
  }

  function bindEvents() {
    const persistCurrentProgress = () => {
      if (state.active) accumulateStudyTime(state.active);
      saveState();
    };
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) persistCurrentProgress();
    });
    window.addEventListener("pagehide", persistCurrentProgress);

    refs["learn-button"].addEventListener("click", startLearn);
    refs["review-button"].addEventListener("click", startReview);
    refs["featured-word"].addEventListener("click", () => {
      const scene = scenes[homeSceneIndex % scenes.length];
      toggleSpeech(scene.title, `scene:${scene.file}`);
      showToast(`${scene.title} · ${scene.meaning}`);
    });
    refs["change-scene"].addEventListener("click", openBackgroundGallery);
    refs["home-screen"].addEventListener("click", (event) => {
      if (event.target.closest("button, a, input, textarea, select, label, nav")) return;
      cycleHomeScene();
    });
    refs["close-background-gallery"].addEventListener("click", closeBackgroundGallery);
    refs["add-background"].addEventListener("click", () => refs["background-file-input"].click());
    refs["background-file-input"].addEventListener("change", () => {
      addBackgroundFiles(refs["background-file-input"].files).catch(() => {
        setBackgroundStatus("添加背景失败，请重试", "error");
        refs["add-background"].disabled = false;
        refs["background-file-input"].disabled = false;
      });
    });
    refs["background-gallery-backdrop"].addEventListener("click", (event) => {
      if (event.target === refs["background-gallery-backdrop"]) closeBackgroundGallery();
    });
    refs["avatar-button"].addEventListener("click", openSettings);
    refs["test-voice"].addEventListener("click", () => {
      toggleSpeech(cards[0]?.phrase || "Hello", refs["test-voice"].dataset.speechKey);
    });

    document.querySelectorAll("[data-nav]").forEach((button) => {
      button.addEventListener("click", () => {
        const target = button.dataset.nav;
        if (target === "content") {
          renderContent();
          navigate("content-screen");
        } else if (target === "progress") {
          renderProgress();
          navigate("progress-screen");
        } else {
          openLibrary("all", false);
        }
      });
    });

    document.querySelectorAll("[data-back]").forEach((button) => {
      button.addEventListener("click", () => {
        goBack();
      });
    });

    document.querySelectorAll("[data-library-mode]").forEach((button) => {
      button.addEventListener("click", () => openLibrary(button.dataset.libraryMode, true));
    });
    document.querySelectorAll("[data-subpage]").forEach((button) => {
      button.addEventListener("click", () => openSubpage(button.dataset.subpage));
    });

    refs["audio-review"].addEventListener("click", () => openAudio(state.daily.newIds));
    refs["audio-preview"].addEventListener("click", () => openAudio(cards.map((card) => card.id)));
    refs["dictation-start"].addEventListener("click", () => startSpellingOnly(state.daily.completedIds.length ? state.daily.completedIds : state.daily.newIds, "dictation"));

    refs["library-search-toggle"].addEventListener("click", () => {
      refs["library-search-bar"].classList.toggle("is-hidden");
      if (!refs["library-search-bar"].classList.contains("is-hidden")) refs["library-search"].focus();
    });
    refs["library-search"].addEventListener("input", () => {
      libraryState.search = refs["library-search"].value;
      renderLibrary();
    });
    refs["library-filters"].addEventListener("click", (event) => {
      const button = event.target.closest("[data-filter]");
      if (!button) return;
      libraryState.filter = button.dataset.filter;
      renderLibrary();
    });
    refs["library-more"].addEventListener("click", () => showToast("自建短语保存在当前设备的词库中"));
    refs["library-add"].addEventListener("click", openAddPhrase);
    refs["library-screen"].querySelectorAll("[data-tool]").forEach((button) => {
      button.addEventListener("click", () => {
        const ids = getFilteredLibraryCards();
        if (button.dataset.tool === "audio") openAudio(ids);
        else if (button.dataset.tool === "dictation") startSpellingOnly(ids, "dictation");
        else if (button.dataset.tool === "spell") startSpellingOnly(ids, "spell");
        else if (button.dataset.tool === "export") exportVisiblePhrases();
        else startNewSession("practice", ids.slice(0, Math.min(15, ids.length)));
      });
    });

    refs["quiz-back"].addEventListener("click", leaveSession);
    refs["detail-back"].addEventListener("click", () => {
      if (detailState?.mode === "session") {
        returnFromSessionDetail();
      } else {
        const target = detailState?.returnScreen || "library-screen";
        if (target === "home-screen") renderHome();
        else renderLibrary();
        navigate(target, false, "back", "slide");
      }
    });
    refs["spelling-close"].addEventListener("click", leaveSession);
    refs["next-from-detail"].addEventListener("click", nextFromDetail);
    refs["detail-favorite"].addEventListener("click", toggleFavorite);
    refs["detail-mastered"].addEventListener("click", () => {
      if (detailState) toggleMasteredForCard(detailState.cardId);
    });
    refs["detail-spell-toggle"].addEventListener("click", () => {
      if (detailState) startDirectSpelling(detailState.cardId);
    });
    refs["quiz-spell-toggle"].addEventListener("click", () => {
      const cardId = state.active?.currentEvent?.cardId || state.active?.detailCardId;
      if (cardId) startDirectSpelling(cardId);
    });
    refs["quiz-mastered"].addEventListener("click", () => {
      const cardId = state.active?.currentEvent?.cardId || state.active?.detailCardId;
      if (cardId) toggleMasteredForCard(cardId);
    });
    refs["quiz-screen"].querySelectorAll("[data-action]").forEach((button) => {
      button.addEventListener("click", () => {
        const active = state.active;
        if (!active?.currentEvent) return;
        const card = cardMap.get(active.currentEvent.cardId);
        if (button.dataset.action === "favorite") {
          toggleFavoriteForCard(card.id);
        }
      });
    });

    refs["spelling-submit"].addEventListener("click", submitSpelling);
    refs["spelling-input"].addEventListener("input", handleSpellingInput);
    refs["spelling-input"].addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        submitSpelling();
      }
    });
    refs["spelling-clear"].addEventListener("click", () => {
      refs["spelling-input"].value = "";
      refs["spelling-attempt"].replaceChildren();
      refs["spelling-feedback"].classList.add("is-hidden");
      refs["spelling-screen"].classList.remove("show-diff");
      refs["spelling-submit"].classList.remove("is-ready");
      const sp = state.active?.spelling;
      refs["spelling-round-label"].textContent = `第 ${sp?.round || 1} 轮 · 写完后点击勾或按回车确认`;
      refs["spelling-input"].focus();
    });
    refs["spelling-hint"].addEventListener("click", () => {
      const currentId = state.active?.spelling?.currentId;
      if (!currentId) return;
      const speechKey = `spelling:${currentId}`;
      refs["spelling-hint"].dataset.speechKey = speechKey;
      toggleSpeech(cardMap.get(currentId).phrase, speechKey);
    });

    refs["summary-home"].addEventListener("click", () => {
      renderHome();
      navigate("home-screen", false);
    });
    refs["summary-again"].addEventListener("click", () => {
      if (reviewCardsForToday().length) startReview();
      else startNewSession("practice", learnedCards().slice(0, 10).map((card) => card.id));
    });

    refs["progress-screen"].addEventListener("click", (event) => {
      const tab = event.target.closest("[data-progress-tab]");
      if (!tab) return;
      switchProgressTab(tab.dataset.progressTab);
    });
    refs["progress-settings"].addEventListener("click", openSettings);
    refs["change-plan"].addEventListener("click", () => openLibrary("current", false));
    refs["plan-adjust"].addEventListener("click", () => {
      switchProgressTab("preferences");
      setTimeout(() => {
        refs["pref-daily-new"].focus();
        refs["pref-daily-new"].select();
      }, 300);
    });
    refs["share-progress"].addEventListener("click", () => showToast(`已学习 ${learnedCards().length} 条短语`));
    refs["pref-autospeak"].addEventListener("change", () => {
      state.settings.autoSpeak = refs["pref-autospeak"].checked;
      saveState();
    });
    refs["pref-ignorecase"].addEventListener("change", () => {
      state.settings.ignoreCase = refs["pref-ignorecase"].checked;
      saveState();
    });
    refs["pref-daily-new"].addEventListener("change", () => applyDailyNewCount(refs["pref-daily-new"].value));
    refs["review-intensity"].addEventListener("click", (event) => {
      const button = event.target.closest("[data-review-intensity]");
      if (!button) return;
      state.settings.reviewIntensity = button.dataset.reviewIntensity;
      saveState();
      renderProgress();
      renderHome();
      showToast(`复习强度已设为${{ low: "低", medium: "中", high: "高" }[button.dataset.reviewIntensity]}`);
    });

    refs["audio-play"].addEventListener("click", toggleAudio);
    refs["audio-prev"].addEventListener("click", () => {
      stopSpeaking();
      audioState.index = (audioState.index - 1 + audioState.ids.length) % audioState.ids.length;
      audioState.playing = false;
      renderAudio();
    });
    refs["audio-next"].addEventListener("click", () => {
      stopSpeaking();
      audioState.index = (audioState.index + 1) % audioState.ids.length;
      audioState.playing = false;
      renderAudio();
    });

    refs["example-close"].addEventListener("click", closeExample);
    refs["example-collapse"].addEventListener("click", closeExample);
    refs["example-sentence"].addEventListener("click", () => {
      if (!exampleState) return;
      const example = getCardExamples(exampleState.card)[exampleState.index];
      if (example) toggleSpeech(example.sentence, refs["example-sentence"].dataset.speechKey);
    });
    refs["example-sentence"].addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      if (!exampleState) return;
      const example = getCardExamples(exampleState.card)[exampleState.index];
      if (example) toggleSpeech(example.sentence, refs["example-sentence"].dataset.speechKey);
    });
    refs["example-backdrop"].addEventListener("click", (event) => {
      if (event.target === refs["example-backdrop"]) closeExample();
    });
    refs["example-next"].addEventListener("click", () => {
      closeExample();
      nextFromDetail();
    });
    refs["example-context"].addEventListener("click", () => {
      showToast(exampleState?.index === 0 ? "例句来自你的英语笔记" : "补充例句用于扩展语境");
    });
    bindHorizontalSwipe(document.querySelector(".example-art"), (direction) => {
      shiftExample(direction);
    });
    bindHorizontalSwipe(document.querySelector(".example-main"), (direction) => {
      shiftExample(direction);
    });
    bindHorizontalSwipe(refs["example-definition"], (direction) => {
      shiftExampleDefinition(direction);
    });
    refs["example-definition"].addEventListener("click", (event) => {
      if (!event.target.closest("[data-show-definition]")) renderExampleDefinition(true);
    });

    refs["close-settings"].addEventListener("click", closeSettings);
    refs["settings-backdrop"].addEventListener("click", (event) => {
      if (event.target === refs["settings-backdrop"]) closeSettings();
    });
    refs["export-progress"].addEventListener("click", exportProgress);
    refs["import-progress"].addEventListener("click", () => refs["import-file"].click());
    refs["import-file"].addEventListener("change", () => importProgress(refs["import-file"].files[0]));
    refs["reset-progress"].addEventListener("click", resetProgress);
    refs["close-early-learn"].addEventListener("click", closeEarlyLearnPrompt);
    refs["cancel-early-learn"].addEventListener("click", closeEarlyLearnPrompt);
    refs["start-early-learn"].addEventListener("click", startPendingEarlyLearn);
    refs["early-learn-backdrop"].addEventListener("click", (event) => {
      if (event.target === refs["early-learn-backdrop"]) closeEarlyLearnPrompt();
    });
    refs["content-help"].addEventListener("click", () => showToast("短语按学习状态自动归档"));
    refs["add-phrase-sentence"].addEventListener("input", () => {
      clearTimeout(translationDebounceTimer);
      if (!refs["add-phrase-sentence"].value.trim()) {
        if (!translationManuallyEdited) refs["add-phrase-translation"].value = "";
        setTranslationStatus("保存时会自动生成至少 3 条生动例句，并逐句翻译。");
        return;
      }
      if (translationManuallyEdited && refs["add-phrase-translation"].value.trim()) {
        setTranslationStatus("已保留你的手动翻译。");
        return;
      }
      translationDebounceTimer = setTimeout(() => {
        autoTranslateCurrentExample(false);
      }, 750);
    });
    refs["add-phrase-translation"].addEventListener("input", () => {
      translationManuallyEdited = true;
      setTranslationStatus("已切换到手动翻译。");
    });
    refs["auto-translate-example"].addEventListener("click", () => {
      autoTranslateCurrentExample(true);
    });
    refs["add-mode-single"].addEventListener("click", () => {
      if (!addPhraseSubmitting) setAddMode("single");
    });
    refs["add-mode-batch"].addEventListener("click", () => {
      if (!addPhraseSubmitting) setAddMode("batch");
    });
    refs["batch-phrase-input"].addEventListener("input", updateBatchPreview);
    refs["batch-phrase-form"].addEventListener("submit", (event) => {
      event.preventDefault();
      addBatchPhrases().catch(() => {
        refs["batch-phrase-error"].textContent = "批量保存失败，请重试。";
        refs["batch-phrase-error"].classList.remove("is-hidden");
        addPhraseSubmitting = false;
        refs["batch-phrase-submit"].disabled = false;
        refs["batch-phrase-submit"].textContent = "批量保存";
      });
    });
    refs["add-phrase-form"].addEventListener("submit", (event) => {
      event.preventDefault();
      addCustomPhrase().catch(() => {
        refs["add-phrase-error"].textContent = "保存短语时发生错误，请重试。";
        refs["add-phrase-error"].classList.remove("is-hidden");
        addPhraseSubmitting = false;
        refs["add-phrase-submit"].disabled = false;
        refs["add-phrase-submit"].textContent = "保存到词库";
      });
    });
    refs["close-add-phrase"].addEventListener("click", closeAddPhrase);
    refs["cancel-add-phrase"].addEventListener("click", closeAddPhrase);
    refs["cancel-batch-phrase"].addEventListener("click", closeAddPhrase);
    refs["add-phrase-backdrop"].addEventListener("click", (event) => {
      if (event.target === refs["add-phrase-backdrop"]) closeAddPhrase();
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        closeAddPhrase();
        closeSettings();
        closeExample();
        closeEarlyLearnPrompt();
        closeBackgroundGallery();
      }
    });
  }

  function closeExample() {
    const wasVisible = !refs["example-backdrop"].classList.contains("is-hidden");
    exampleMotionToken += 1;
    exampleMotionLocked = false;
    if (activeSpeechKey?.startsWith("example-modal:")) stopSpeaking();
    document.querySelector(".example-sheet")?.getAnimations?.().forEach((animation) => animation.cancel());
    document.querySelector(".example-copy")?.classList.remove(
      "example-copy-enter-next",
      "example-copy-enter-prev"
    );
    document.querySelector(".example-sheet")?.classList.remove(
      "example-page-out-next",
      "example-page-out-prev",
      "example-page-in-next",
      "example-page-in-prev"
    );
    const backdrop = refs["example-backdrop"];
    if (wasVisible) {
      backdrop.classList.remove("is-opening");
      backdrop.classList.remove("is-closing");
      void backdrop.offsetWidth;
      backdrop.classList.add("is-closing");
      setTimeout(() => {
        backdrop.classList.add("is-hidden");
        backdrop.classList.remove("is-closing");
      }, 230);
    } else {
      backdrop.classList.add("is-hidden");
    }
    exampleState = null;
  }

  function bindHorizontalSwipe(element, onSwipe) {
    if (!element) return;
    let startX = 0;
    let startY = 0;
    let lastWheelAt = 0;
    element.addEventListener("touchstart", (event) => {
      const touch = event.changedTouches[0];
      startX = touch.clientX;
      startY = touch.clientY;
    }, { passive: true });
    element.addEventListener("touchend", (event) => {
      const touch = event.changedTouches[0];
      const dx = touch.clientX - startX;
      const dy = touch.clientY - startY;
      if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.3) onSwipe(dx < 0 ? 1 : -1);
    }, { passive: true });
    element.addEventListener("wheel", (event) => {
      if (Math.abs(event.deltaX) < 12 || Math.abs(event.deltaX) < Math.abs(event.deltaY) * 1.15) return;
      event.preventDefault();
      const now = Date.now();
      if (now - lastWheelAt < 500) return;
      lastWheelAt = now;
      onSwipe(event.deltaX > 0 ? 1 : -1);
    }, { passive: false });
  }

  function startSpellingOnly(ids, type, returnScreenOverride) {
    if (!ids.length) {
      showToast("没有可练习的短语");
      return;
    }
    state.active = {
      sessionKey: `session-${Date.now()}-${randomInt(100000)}`,
      date: studyDayKey(),
      type,
      totalCards: ids.slice(),
      events: [],
      currentEvent: null,
      stageCompleted: [],
      completedStageIds: ids.slice(),
      attempts: 0,
      correctAttempts: 0,
      sessionMistakes: {},
      pendingOutcome: null,
      phase: "spelling",
      detailCardId: null,
      spelling: {
        pending: ids.slice(),
        round: 1,
        roundIds: [],
        index: 0,
        currentId: null,
        mistake: false,
        completedRoundIds: []
      },
      startedAt: Date.now(),
      returnScreen: returnScreenOverride || visibleScreen(),
      returnPath: navigationStack.slice()
    };
    saveState();
    startSpellingRound();
  }

  async function init() {
    const restoredFromBackup = await hydrateStateFromBackupIfNeeded();
    if (navigator.storage?.persist) navigator.storage.persist().catch(() => {});
    if (state.active?.type === "direct-spell") {
      state.active = state.suspendedActive || null;
      state.suspendedActive = null;
      state.directSpellingReturn = null;
      saveState();
    }
    cacheRefs();
    document.getElementById("example-index")?.remove();
    try {
      await loadCustomBackgrounds();
    } catch (_) {}
    preloadSceneImages();
    ensureDaily();
    bindEvents();
    renderHome();
    navigate("home-screen", false);
    const startupIdle = window.requestIdleCallback
      ? window.requestIdleCallback.bind(window)
      : (callback) => setTimeout(callback, 700);
    startupIdle(() => {
      renderContent();
      renderProgress();
      preloadSceneImages(homeSceneIndex + 1);
    }, { timeout: 1800 });
    if (restoredFromBackup) showToast("已从本地自动备份恢复学习进度");
    const params = new URLSearchParams(location.search);
    const route = params.get("screen");
    if (route === "content") navigate("content-screen", false);
    if (route === "progress") navigate("progress-screen", false);
    if (route === "library") openLibrary("current", false);
    if (route === "learn") startLearn();
    if (route === "review") startReview();
    if (route === "spelling") startSpellingOnly(state.daily.newIds, "spell");
    if (route === "detail" && cards.length) {
      const cardId = cardMap.has(params.get("id")) ? params.get("id") : cards[0].id;
      detailState = { cardId, mode: "view", returnScreen: "home-screen" };
      renderDetail();
      navigate("detail-screen", false);
    }
    if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) {
      let refreshingForServiceWorker = false;
      navigator.serviceWorker.addEventListener("controllerchange", () => {
        if (refreshingForServiceWorker) return;
        refreshingForServiceWorker = true;
        window.location.reload();
      });
      window.addEventListener("load", async () => {
        try {
          const registration = await navigator.serviceWorker.register("./sw.js");
          await registration.update();
        } catch (_) {}
      });
    }
  }

  init().catch(() => {});
})();
