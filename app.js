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
  const DAY_MS = 24 * 60 * 60 * 1000;
  const DEFAULT_DAILY_NEW = 5;
  const GAP_MIN = 3;
  const GAP_MAX = 5;
  let deletedCardIds = loadDeletedCardIds();
  let customCards = loadCustomCards();
  let cards = getVisibleCards();
  let cardMap = new Map(cards.map((card) => [card.id, card]));

  const scenes = [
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
  let libraryState = { ids: cards.map((card) => card.id), filter: "all", search: "", title: "notes" };
  let detailState = null;
  let exampleState = null;
  let audioState = { ids: [], index: 0, playing: false };
  let speechPlaybackToken = 0;
  let speechStartTimer = null;
  let spellingSubmitLockUntil = 0;
  let translationDebounceTimer = null;
  let translationRequestId = 0;
  let translationController = null;
  let translationManuallyEdited = false;
  let addPhraseSubmitting = false;
  let pendingEarlyLearnIds = [];
  let backupDbPromise = null;
  let backupTimer = null;
  const translationCache = new Map();
  const exampleGenerationCache = new Map();
  const bottomNavToneCache = new Map();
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
    if (card.sentence) {
      examples.push({
        sentence: String(card.sentence).trim(),
        translation: String(card.translation || "例句翻译待补充。").trim(),
        target: String(card.target || card.phrase || "").trim()
      });
    }
    const extras = Array.isArray(card.examples)
      ? card.examples
      : Array.isArray(phraseExamples[card.id])
        ? phraseExamples[card.id]
        : [];
    extras.forEach((example) => {
      const sentence = String(example?.sentence || "").trim();
      if (!sentence) return;
      examples.push({
        sentence,
        translation: String(example.translation || "例句翻译待补充。").trim(),
        target: String(example.target || card.target || card.phrase || "").trim()
      });
    });
    return examples;
  }

  function dailyNewTarget() {
    return clamp(Number(state.settings.dailyNew), 1, 50, DEFAULT_DAILY_NEW);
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
        dailyNew: DEFAULT_DAILY_NEW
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
      date: todayKey(),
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
            learnedDate: Number(record.level) > 0 ? todayKey() : null,
            favorite: false,
            mastered: false,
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
      dailyNew: clamp(Number(value.settings?.dailyNew), 1, 50, DEFAULT_DAILY_NEW)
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
          type: ["learn", "review", "practice", "spell", "dictation"].includes(item.type) ? item.type : "practice",
          count: safeInt(item.count),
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
        note: typeof item.note === "string" ? item.note : ""
      };
    });
    const daily = value.daily && typeof value.daily === "object" ? value.daily : {};
    base.daily = {
      date: typeof daily.date === "string" ? daily.date : todayKey(),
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
          : []
      };
    }
    if (value.suspendedActive && typeof value.suspendedActive === "object") {
      base.suspendedActive = {
        ...value.suspendedActive,
        detailHistory: Array.isArray(value.suspendedActive.detailHistory)
          ? value.suspendedActive.detailHistory.filter((id) => cardMap.has(id))
          : []
      };
    }
    if (value.directSpellingReturn && typeof value.directSpellingReturn === "object") {
      base.directSpellingReturn = value.directSpellingReturn;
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
    return learnedCards().filter((card) => {
      const record = cardRecord(card.id);
      return !record.mastered && record.due <= now;
    });
  }

  function chooseDailyNew() {
    const unseen = cards.filter((card) => {
      const record = cardRecord(card.id);
      return !record.learnedDate && !record.mastered;
    });
    return shuffle(unseen).slice(0, dailyNewTarget()).map((card) => card.id);
  }

  function ensureDaily() {
    const today = todayKey();
    state.daily.newIds = state.daily.newIds.filter(
      (id) => cardMap.has(id) && !cardRecord(id).mastered
    );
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
    const entry = {
      id: active.sessionKey,
      type: active.type || "practice",
      count: Array.isArray(active.totalCards) ? active.totalCards.length : 0,
      accuracy,
      completedAt: Date.now(),
      completed: Boolean(completed),
      cardIds: Array.isArray(active.totalCards) ? active.totalCards.slice(0, 50) : []
    };
    state.history = [
      entry,
      ...(state.history || []).filter((item) => item.id !== entry.id)
    ].slice(0, 30);
  }

  function showScreen(id) {
    if (id !== "audio-screen" && visibleScreen() === "audio-screen") {
      stopAudioPlayback();
    }
    screenIds.forEach((screenId) => {
      refs[screenId]?.classList.toggle("is-hidden", screenId !== id);
    });
    window.scrollTo({ top: 0, behavior: "auto" });
  }

  function visibleScreen() {
    return screenIds.find((screenId) => refs[screenId] && !refs[screenId].classList.contains("is-hidden")) || "home-screen";
  }

  function navigate(id, rememberPrevious) {
    const current = visibleScreen();
    if (id === "home-screen") {
      navigationStack = ["home-screen"];
    } else if (rememberPrevious !== false && current && current !== id) {
      if (navigationStack[navigationStack.length - 1] !== current) navigationStack.push(current);
    }
    showScreen(id);
  }

  function renderScreen(id) {
    if (id === "home-screen") renderHome();
    else if (id === "content-screen") renderContent();
    else if (id === "library-screen") renderLibrary();
    else if (id === "progress-screen") renderProgress();
  }

  function goBack(fallback = "home-screen") {
    const current = visibleScreen();
    while (navigationStack.length && navigationStack[navigationStack.length - 1] === current) {
      navigationStack.pop();
    }
    const target = navigationStack.pop() || fallback || "home-screen";
    renderScreen(target);
    showScreen(target);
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

  function updateBottomNavTone(scene) {
    const token = ++bottomNavToneToken;
    const fallbackTone = scene.ink === "light" ? "light" : "dark";
    const cachedTone = bottomNavToneCache.get(scene.file);
    refs["home-screen"].dataset.navTone = cachedTone || fallbackTone;
    if (cachedTone) return;

    const image = new Image();
    image.onload = () => {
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
    image.src = scene.file;
  }

  function renderHome() {
    ensureDaily();
    const newRemaining = state.daily.newIds.filter((id) => {
      const record = cardRecord(id);
      return !record.learnedDate && !record.mastered;
    });
    const earlyLearnCount = cards.filter((card) => {
      const record = cardRecord(card.id);
      return !record.learnedDate && !record.mastered;
    }).length;
    const due = dueCards();
    const learnActive = state.active?.type === "learn";
    const reviewActive = state.active?.type === "review";

    if (!cards.length) {
      refs["learn-meta"].textContent = "短语库为空";
      refs["learn-status"].textContent = "—";
      refs["learn-status"].className = "entry-status";
    } else if (state.active?.type === "learn") {
      refs["learn-meta"].textContent = `继续 · ${state.active.totalCards.length} 条`;
      refs["learn-status"].textContent = "继续";
      refs["learn-status"].className = "entry-status number";
    } else if (newRemaining.length) {
      refs["learn-meta"].textContent = `今日新学 ${newRemaining.length} 条`;
      refs["learn-status"].textContent = "●";
      refs["learn-status"].className = "entry-status";
    } else if (earlyLearnCount) {
      refs["learn-meta"].textContent = "今日目标完成 · 可提前学习";
      refs["learn-status"].textContent = "＋";
      refs["learn-status"].className = "entry-status number";
    } else {
      refs["learn-meta"].textContent = learnedCards().length === cards.length ? "全部短语已学完" : "今日新学已完成";
      refs["learn-status"].textContent = "✓";
      refs["learn-status"].className = "entry-status";
    }

    if (state.active?.type === "review") {
      refs["review-meta"].textContent = `继续 · ${state.active.totalCards.length} 条`;
      refs["review-status"].textContent = "继续";
      refs["review-status"].className = "entry-status number";
    } else {
      refs["review-meta"].textContent = `${due.length} 条待复习`;
      refs["review-status"].textContent = due.length ? String(due.length) : "✓";
      refs["review-status"].className = due.length ? "entry-status number" : "entry-status";
    }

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
    renderCalendar();
    renderHistory();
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
      review: "复习",
      practice: "练习",
      spell: "拼写",
      dictation: "听写"
    };
    const history = state.history || [];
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
          <span class="${item.completed ? "done" : ""}">${item.completed ? "已完成" : "已暂停"} · ${item.accuracy}%</span>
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
    refs["add-phrase-form"].reset();
    refs["add-phrase-error"].classList.add("is-hidden");
    refs["add-phrase-error"].textContent = "";
    refs["add-phrase-submit"].disabled = false;
    refs["add-phrase-submit"].textContent = "保存到词库";
    setTranslationStatus("保存时会自动生成 3 条生动例句，并逐句翻译。");
    refs["add-phrase-backdrop"].classList.remove("is-hidden");
    setTimeout(() => refs["add-phrase-english"].focus(), 80);
  }

  function closeAddPhrase() {
    clearTimeout(translationDebounceTimer);
    translationController?.abort();
    translationRequestId += 1;
    refs["add-phrase-submit"].disabled = false;
    refs["add-phrase-submit"].textContent = "保存到词库";
    addPhraseSubmitting = false;
    refs["add-phrase-backdrop"].classList.add("is-hidden");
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

  function buildFallbackExamples(phrase) {
    const usablePhrase = phrase
      .replace(/\bsb\b/gi, "someone")
      .replace(/\bsth\b/gi, "something")
      .replace(/…/g, "...")
      .replace(/[.!?]+$/, "")
      .trim();
    const nounLike = /^(the|a|an)\s+/i.test(usablePhrase)
      || /(?:effect|prosperity|spring|night|forest|class|engine|seater|conscience|body|taste|balance|term)$/i.test(usablePhrase);
    const verbLike = /^(be|have|do|get|go|come|take|make|stop|save|sniff|squeeze|while|attribute|refrain|mark|count|draw|strike|interfere|set|settle|spit)\b/i.test(usablePhrase);
    const noun = usablePhrase.replace(/^(the|a|an)\s+/i, "");

    const contextual = nounLike
      ? [
        `Soft light filled the room, and the ${noun} suddenly felt like part of another world.`,
        `While exploring the old town, she noticed the ${noun} in a completely new way.`,
        `The memory of the ${noun} stayed with him long after the journey ended.`
      ]
      : verbLike
        ? [
          `During a busy afternoon, she found a natural way to ${usablePhrase}.`,
          `The unexpected news made him want to ${usablePhrase} without hesitation.`,
          `By the end of the journey, everyone had learned how to ${usablePhrase}.`
        ]
        : [
          `The team kept moving ${usablePhrase}, even as the weather began to change.`,
          `She spoke with quiet confidence ${usablePhrase}, and everyone listened.`,
          `Looking back, he realized how much that decision mattered ${usablePhrase}.`
        ];

    return [
      ...contextual,
      `In the middle of a lively conversation, the phrase “${usablePhrase}” suddenly made perfect sense.`,
      `The old story used “${usablePhrase}” in a way that brought the whole scene to life.`,
      `She wrote “${usablePhrase}” in her notebook and explained why it fit that moment so well.`
    ];
  }

  async function requestGeneratedExamples(phrase, meaning) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 14000);
    try {
      const prompt = [
        `Write exactly three vivid, natural English example sentences that correctly use the phrase "${phrase}", and translate every sentence into natural Simplified Chinese.`,
        `Its Chinese meaning is "${meaning}".`,
        "Use three different everyday situations.",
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
        .filter((example) => example.sentence.length >= 12)
        .slice(0, 3);
    } finally {
      clearTimeout(timeout);
    }
  }

  async function generateVividExamples(phrase, meaning, seedSentence) {
    const cacheKey = phrase.trim().toLowerCase();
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

    if (seedSentence) addExample(seedSentence);
    let generated = exampleGenerationCache.get(cacheKey);
    if (!generated) {
      try {
        generated = await requestGeneratedExamples(phrase, meaning);
      } catch (_) {
        generated = [];
      }
      if (generated.length) exampleGenerationCache.set(cacheKey, generated);
    }
    generated.forEach((example) => addExample(example.sentence, example.translation));
    buildFallbackExamples(phrase).forEach((sentence) => addExample(sentence));
    return examples.slice(0, 3);
  }

  async function translateExampleEntries(examples, seedSentence, seedTranslation) {
    const entries = [];
    for (let index = 0; index < examples.length; index += 1) {
      const example = examples[index];
      const sentence = example.sentence;
      let translation = sentence === seedSentence
        ? seedTranslation.trim()
        : example.translation;
      if (!translation) {
        setTranslationStatus(`正在翻译例句 ${index + 1}/${examples.length}…`);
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
    refs["add-phrase-submit"].disabled = true;
    refs["add-phrase-submit"].textContent = "正在生成例句…";
    setTranslationStatus("正在生成 3 条生动的语境例句…");

    try {
      const sentences = await generateVividExamples(phrase, meaning, sentenceInput);
      if (sentences.length < 3) throw new Error("例句数量不足");
      refs["add-phrase-submit"].textContent = "正在翻译例句…";
      const exampleEntries = await translateExampleEntries(sentences, sentenceInput, translationInput);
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
      setTranslationStatus("已生成 3 条例句并完成逐句翻译。", "success");
    } catch (_) {
      setTranslationStatus("例句或翻译生成失败，请检查网络后重试。", "error");
      addPhraseSubmitting = false;
      refs["add-phrase-submit"].disabled = false;
      refs["add-phrase-submit"].textContent = "保存到词库";
      return;
    }

    cardRecord(id);
    state.daily.newIds = [id, ...state.daily.newIds.filter((cardId) => cardId !== id)].slice(0, dailyNewTarget());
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
    showToast(`已添加：${phrase} · 3 条例句`);
  }

  function applyDailyNewCount(value) {
    const target = clamp(Math.round(Number(value)), 1, 50, state.settings.dailyNew || DEFAULT_DAILY_NEW);
    state.settings.dailyNew = target;
    const protectedIds = new Set([
      ...state.daily.completedIds,
      ...(state.active?.totalCards || [])
    ]);
    let queue = state.daily.newIds.filter((id) => cardMap.has(id) && !cardRecord(id).mastered);
    if (queue.length > target) {
      const protectedQueue = queue.filter((id) => protectedIds.has(id));
      const remainingSlots = Math.max(0, target - protectedQueue.length);
      const optionalQueue = queue.filter((id) => !protectedIds.has(id)).slice(0, remainingSlots);
      queue = queue.filter((id) => protectedQueue.includes(id) || optionalQueue.includes(id));
    }
    if (queue.length < target) {
      const queued = new Set(queue);
      const unseen = shuffle(cards.filter((card) =>
        !cardRecord(card.id).learnedDate
        && !cardRecord(card.id).mastered
        && !queued.has(card.id)
        && !protectedIds.has(card.id)
      ));
      queue.push(...unseen.slice(0, target - queue.length).map((card) => card.id));
    }
    state.daily.newIds = queue.slice(0, target);
    saveState();
    renderHome();
    renderContent();
    renderProgress();
    showToast(`每日新学已设为 ${target} 条`);
  }

  function openDetailFromLibrary(id) {
    detailState = { cardId: id, mode: "view", returnScreen: "library-screen" };
    renderDetail();
    navigate("detail-screen");
  }

  function startNewSession(type, ids) {
    if (!ids.length) {
      showToast(type === "review" ? "今天没有到期复习内容" : "今天没有新的短语");
      return;
    }
    const active = {
      sessionKey: `session-${Date.now()}-${randomInt(100000)}`,
      date: todayKey(),
      type,
      totalCards: ids.slice(),
      events: shuffle(ids).map((cardId) => ({ cardId, stage: 1 })),
      detailHistory: [],
      lastQuizEvent: null,
      currentEvent: null,
      stageCompleted: [],
      completedStageIds: [],
      attempts: 0,
      correctAttempts: 0,
      sessionMistakes: {},
      pendingOutcome: null,
      phase: "quiz",
      detailCardId: null,
      spelling: null,
      startedAt: Date.now(),
      returnScreen: visibleScreen()
    };
    state.suspendedActive = null;
    state.directSpellingReturn = null;
    state.active = active;
    saveState();
    navigate("quiz-screen");
    nextQuizEvent();
  }

  function startLearn() {
    if (state.active?.type === "learn") {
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
    if (ids.length) startNewSession("learn", ids);
  }

  function startReview() {
    if (state.active?.type === "review") {
      resumeActive();
      return;
    }
    startNewSession("review", dueCards().map((card) => card.id));
  }

  function resumeActive() {
    const active = state.active;
    if (!active) return;
    if (active.phase === "spelling") {
      navigate("spelling-screen");
      renderSpelling();
    } else if (active.phase === "detail" && active.detailCardId) {
      detailState = { cardId: active.detailCardId, mode: "session", returnScreen: "quiz-screen" };
      renderDetail();
      navigate("detail-screen");
    } else {
      navigate("quiz-screen");
      renderQuiz();
    }
  }

  function nextQuizEvent() {
    const active = state.active;
    if (!active) return;
    if (!active.events.length) {
      if (active.completedStageIds.length >= active.totalCards.length) {
        beginSpelling();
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
    navigate("quiz-screen", false);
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
    const currentIndex = active.events.length
      ? active.totalCards.length - Math.min(active.events.length, active.totalCards.length)
      : active.totalCards.length;
    refs["quiz-count"].textContent = `${currentIndex}/${active.totalCards.length}`;
    if (active.pendingOutcome) {
      renderStage1Feedback(card, active.pendingOutcome);
      return;
    }
    if (event.stage === 1) renderStage1(card);
    if (event.stage === 2) renderStage2(card);
    if (event.stage === 3) renderStage3(card);
  }

  function renderStage1(card) {
    const distractors = shuffle(cards.filter((item) => item.id !== card.id)).slice(0, 3);
    const options = shuffle([card, ...distractors]);
    state.active.currentOptions = options.map((option) => option.id);
    refs["quiz-body"].innerHTML = `
      <div class="quiz-stage">
        <h1 class="quiz-word">${esc(card.phrase)}</h1>
        <div class="quiz-phonetic"><button type="button" data-quiz-speak>美 ♪</button><span>短语读音</span></div>
        <p class="quiz-prompt">先回想短语含义再选择，想不起来 <button type="button" class="linkish" data-show-answer>「看答案」</button></p>
        <div class="meaning-options">
          ${options.map((option) => `
            <button class="meaning-option" type="button" data-option-id="${option.id}">
              <small>phr.</small><strong>${esc(option.meaning)}</strong>
            </button>
          `).join("")}
        </div>
      </div>`;
    refs["quiz-body"].querySelector("[data-quiz-speak]")?.addEventListener("click", () => speak(card.phrase));
    refs["quiz-body"].querySelector("[data-show-answer]")?.addEventListener("click", () => markStage1(card, null));
    refs["quiz-body"].querySelectorAll("[data-option-id]").forEach((button) => {
      button.addEventListener("click", () => markStage1(card, button.dataset.optionId));
    });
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
        <div class="quiz-phonetic"><button type="button" data-quiz-speak>美 ♪</button><span>短语读音</span></div>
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
    refs["quiz-body"].querySelector("[data-quiz-speak]")?.addEventListener("click", () => speak(card.phrase));
    refs["quiz-body"].querySelector("[data-continue]")?.addEventListener("click", () => {
      state.active.pendingOutcome = null;
      state.active.currentOptions = null;
      applyStageOutcome(card, 1, false);
    });
  }

  function renderStage2(card) {
    refs["quiz-body"].innerHTML = `
      <div class="quiz-stage">
        <h1 class="quiz-word">${esc(card.phrase)}</h1>
        <div class="quiz-phonetic"><button type="button" data-quiz-speak>美 ♪</button><span>短语读音</span></div>
        <p class="quiz-prompt">看例句，判断自己是否理解这句话。</p>
        <button class="context-panel" type="button" data-play-sentence aria-label="播放例句">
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
    refs["quiz-body"].querySelector("[data-quiz-speak]")?.addEventListener("click", () => speak(card.phrase));
    refs["quiz-body"].querySelector("[data-play-sentence]")?.addEventListener("click", () => speak(card.sentence));
    refs["quiz-body"].querySelector("[data-hint]")?.addEventListener("click", () => {
      refs["quiz-body"].querySelector("[data-translation]")?.classList.remove("is-hidden");
      refs["quiz-body"].querySelector("[data-hint-caption]").textContent = "例句翻译已显示";
    });
    refs["quiz-body"].querySelectorAll("[data-known]").forEach((button) => {
      button.addEventListener("click", () => applyStageOutcome(card, 2, button.dataset.known === "true"));
    });
  }

  function renderStage3(card) {
    refs["quiz-body"].innerHTML = `
      <div class="quiz-stage">
        <h1 class="quiz-word">${esc(card.phrase)}</h1>
        <div class="quiz-phonetic"><button type="button" data-quiz-speak>美 ♪</button><span>无提示最后一关</span></div>
        <p class="last-stage-note">本短语最后一关：请在无提示的情况下判断</p>
        <div class="known-actions">
          <button type="button" data-known="true">认识<span>已经记住</span></button>
          <button type="button" data-known="false">不认识<span>回到第一阶段</span></button>
        </div>
      </div>`;
    refs["quiz-body"].querySelector("[data-quiz-speak]")?.addEventListener("click", () => speak(card.phrase));
    refs["quiz-body"].querySelectorAll("[data-known]").forEach((button) => {
      button.addEventListener("click", () => applyStageOutcome(card, 3, button.dataset.known === "true"));
    });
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
      <div class="detail-meta"><button type="button" data-detail-speak>美 ♪</button><span>短语发音</span></div>
      <p class="detail-meaning"><b>phr.</b><span>${esc(card.meaning)}</span></p>
      <section class="detail-examples" aria-label="例句">
        <header class="detail-examples-header"><strong>例句</strong><span>${examples.length} 条 · 点击播放并查看</span></header>
        ${examples.map((example, index) => `
          <button class="detail-example" type="button" data-open-example="${index}">
            <span class="detail-example-index">0${index + 1}</span>
            <span class="detail-example-copy">
              <p>${highlightText(example.sentence, example.target || card.target)}</p>
              <p>${esc(example.translation)}</p>
            </span>
          </button>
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
    refs["detail-content"].querySelector("[data-detail-speak]")?.addEventListener("click", () => speak(card.phrase));
    refs["detail-content"].querySelectorAll("[data-open-example]").forEach((button) => {
      button.addEventListener("click", () => openExample(card, Number(button.dataset.openExample) || 0));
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
    if (state.settings.autoSpeak) {
      setTimeout(() => {
        if (detailState?.cardId === card.id && visibleScreen() === "detail-screen") {
          speak(card.phrase);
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
    state.daily.newIds = [...new Set([
      ...restoredUnlearnedIds,
      ...state.daily.newIds.filter((id) => cardMap.has(id))
    ])].slice(0, dailyNewTarget());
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
      navigate(detailState.returnScreen || "library-screen", false);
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
    nextQuizEvent();
  }

  function beginSpelling() {
    const active = state.active;
    if (!active) return;
    active.phase = "spelling";
    active.spelling = {
      pending: active.totalCards.slice(),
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

  function startSpellingRound() {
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
    renderSpelling();
  }

  function renderSpelling() {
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
        startSpellingRound();
        showToast("首拼正确的短语已退出，其余进入下一轮");
      } else {
        completeSession();
      }
      return;
    }
    sp.currentId = sp.roundIds[sp.index];
    saveState();
    renderSpelling();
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
    if (active.type === "learn") {
      active.totalCards.forEach((id) => {
        const record = cardRecord(id);
        record.learnedDate = todayKey();
        record.level = Math.max(1, record.level);
        record.due = now + DAY_MS;
        record.lastSeen = now;
        if (!state.daily.completedIds.includes(id)) state.daily.completedIds.push(id);
      });
    } else {
      active.totalCards.forEach((id) => {
        const record = cardRecord(id);
        const mistakes = active.sessionMistakes[id] || 0;
        scheduleNextReview(record, mistakes);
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

  function scheduleNextReview(record, mistakes) {
    const intervals = [1, 2, 4, 7, 14, 30, 60, 120];
    const baseDays = intervals[Math.min(record.level || 1, intervals.length - 1)];
    record.level = mistakes
      ? Math.max(0, record.level - 1)
      : Math.min(7, (record.level || 1) + 1);
    const penalty = 1 / (1 + record.wrong * 0.12 + mistakes * 0.24);
    const delayDays = Math.max(0.25, baseDays * penalty);
    record.due = Date.now() + delayDays * DAY_MS;
    record.lastSeen = Date.now();
  }

  function renderSummary(summary) {
    refs["summary-title"].textContent = summary.type === "review" ? "复习完成" : "今日新学完成";
    refs["summary-copy"].textContent = summary.type === "review"
      ? "复习结果已按遗忘曲线和错误次数安排下一次出现。"
      : `${summary.count} 条新短语已通过三阶段学习和拼写验证。`;
    refs["summary-count"].textContent = String(summary.count);
    refs["summary-accuracy"].textContent = `${summary.accuracy}%`;
    const due = dueCards().length;
    refs["summary-again"].textContent = due ? `继续复习 ${due} 条` : "提前复习一组";
    refs["summary-again"].dataset.hasDue = due ? "true" : "false";
    navigate("summary-screen", false);
  }

  function openExample(card, index = 0, playAudio = true) {
    const examples = getCardExamples(card);
    const safeIndex = clamp(index, 0, examples.length - 1, 0);
    const example = examples[safeIndex];
    if (!example) return;
    exampleState = { card, index: safeIndex };
    refs["example-source"].textContent = `${safeIndex === 0 ? "笔记原句" : "补充例句"} · ${card.source}`;
    refs["example-art"].style.backgroundImage = `url("${scenes[homeSceneIndex % scenes.length].file}")`;
    refs["example-sentence"].innerHTML = highlightText(example.sentence, example.target);
    refs["example-translation"].textContent = example.translation;
    refs["example-dots"].innerHTML = examples.map((_, dotIndex) => `<span class="${dotIndex === safeIndex ? "active" : ""}"></span>`).join("");
    renderExampleDefinition(false);
    refs["example-index"].textContent = `${safeIndex + 1}/${examples.length}`;
    refs["example-backdrop"].classList.remove("is-hidden");
    if (playAudio) speak(example.sentence);
  }

  function shiftExample(direction) {
    if (!exampleState) return;
    const examples = getCardExamples(exampleState.card);
    if (examples.length < 2) {
      showToast("当前短语只有 1 个例句");
      return;
    }
    const nextIndex = (exampleState.index + direction + examples.length) % examples.length;
    openExample(exampleState.card, nextIndex);
  }

  function renderExampleDefinition(show) {
    if (!exampleState) return;
    refs["example-definition"].innerHTML = show
      ? `<b>phr.</b>${esc(exampleState.card.meaning)}`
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
    audioState = { ids: ids.slice(), index: 0, playing: false };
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
        renderAudio();
        setTimeout(() => {
          if (audioState.playing && visibleScreen() === "audio-screen") playNextAudioItem();
        }, 320);
      }, stopOnFailure);
    }, stopOnFailure);
  }

  function speak(text, onEnd, onError) {
    stopSpeaking();
    const token = speechPlaybackToken;
    if (!("speechSynthesis" in window) || !("SpeechSynthesisUtterance" in window)) {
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
      onEnd?.();
    };
    utterance.onerror = () => {
      if (token !== speechPlaybackToken) return;
      clearTimeout(speechStartTimer);
      speechStartTimer = null;
      showToast("系统语音播放失败，请检查手机语音设置");
      if (onError) onError();
      else onEnd?.();
    };
    window.speechSynthesis.speak(utterance);
  }

  function stopSpeaking() {
    speechPlaybackToken += 1;
    if (speechStartTimer) {
      clearTimeout(speechStartTimer);
      speechStartTimer = null;
    }
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  }

  function stopAudioPlayback() {
    audioState.playing = false;
    stopSpeaking();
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
    refs["settings-backdrop"].classList.remove("is-hidden");
  }

  function closeSettings() {
    refs["settings-backdrop"].classList.add("is-hidden");
  }

  function showToast(message) {
    clearTimeout(toastTimer);
    refs["toast"].textContent = message;
    refs["toast"].classList.add("show");
    toastTimer = setTimeout(() => refs["toast"].classList.remove("show"), 1800);
  }

  function leaveSession() {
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
    if (navigationStack.includes(returnScreen)) {
      goBack(returnScreen);
    } else {
      renderScreen(returnScreen);
      showScreen(returnScreen);
    }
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

  function openPreviousDetail() {
    const active = state.active;
    if (!active?.detailHistory?.length) {
      showToast("还没有上一个短语详情");
      return;
    }
    const cardId = active.detailHistory.pop();
    if (!cardMap.has(cardId)) {
      showToast("上一个短语已不在词库");
      return;
    }
    active.phase = "detail";
    active.detailCardId = cardId;
    detailState = { cardId, mode: "session", returnScreen: "quiz-screen" };
    saveState();
    renderDetail();
    navigate("detail-screen", false);
  }

  function returnToPreviousLearningStep() {
    const screen = visibleScreen();
    if (screen === "spelling-screen" && state.active?.type === "direct-spell") {
      restoreAfterDirectSpelling(false);
      return;
    }
    if (screen === "spelling-screen" && state.active?.spelling) {
      const active = state.active;
      const cardId = active.detailCardId || active.spelling.currentId;
      if (!cardMap.has(cardId)) return;
      active.phase = "detail";
      active.detailCardId = cardId;
      detailState = { cardId, mode: "session", returnScreen: "quiz-screen" };
      saveState();
      renderDetail();
      navigate("detail-screen", false);
      return;
    }
    if (screen === "detail-screen" && state.active?.lastQuizEvent) {
      const active = state.active;
      active.currentEvent = { ...active.lastQuizEvent };
      active.phase = "quiz";
      active.pendingOutcome = null;
      active.currentOptions = null;
      saveState();
      renderQuiz();
      navigate("quiz-screen", false);
      return;
    }
    if (screen === "detail-screen" && detailState) {
      const target = detailState.returnScreen || "library-screen";
      if (target === "home-screen") renderHome();
      else renderLibrary();
      navigate(target, false);
      return;
    }
    if (screen === "summary-screen" && cardMap.has(state.summaryReturnCardId)) {
      detailState = { cardId: state.summaryReturnCardId, mode: "view", returnScreen: "home-screen" };
      renderDetail();
      navigate("detail-screen", false);
      return;
    }
    if (screen === "quiz-screen") {
      openPreviousDetail();
      return;
    }
    showToast("当前已经是最早一步");
  }

  function startDirectSpelling(cardId) {
    if (!cardMap.has(cardId)) return;
    const returnScreen = visibleScreen();
    state.suspendedActive = state.active ? JSON.parse(JSON.stringify(state.active)) : null;
    state.directSpellingReturn = {
      screen: returnScreen,
      detailCardId: detailState?.cardId || null,
      detailReturnScreen: detailState?.returnScreen || null
    };
    startSpellingOnly([cardId], "direct-spell", returnScreen);
  }

  function restoreAfterDirectSpelling(completed) {
    const returnInfo = state.directSpellingReturn || {};
    const suspended = state.suspendedActive;
    state.suspendedActive = null;
    state.directSpellingReturn = null;
    state.active = suspended || null;
    saveState();
    if (suspended) {
      resumeActive();
    } else if (returnInfo.screen === "detail-screen" && cardMap.has(returnInfo.detailCardId)) {
      detailState = {
        cardId: returnInfo.detailCardId,
        mode: "view",
        returnScreen: returnInfo.detailReturnScreen || "library-screen"
      };
      renderDetail();
      showScreen("detail-screen");
    } else {
      renderHome();
      renderContent();
      renderProgress();
      const target = returnInfo.screen && returnInfo.screen !== "spelling-screen"
        ? returnInfo.screen
        : "home-screen";
      renderScreen(target);
      showScreen(target);
    }
    showToast(completed ? "拼写练习完成" : "已退出拼写练习");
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
      speak(scene.title);
      showToast(`${scene.title} · ${scene.meaning}`);
    });
    refs["change-scene"].addEventListener("click", () => {
      homeSceneIndex = (homeSceneIndex + 1 + randomInt(scenes.length - 1)) % scenes.length;
      applyHomeScene();
    });
    refs["avatar-button"].addEventListener("click", openSettings);
    refs["test-voice"].addEventListener("click", () => {
      speak(cards[0]?.phrase || "Hello");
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
        leaveSession();
      } else {
        const target = detailState?.returnScreen || "library-screen";
        if (target === "home-screen") renderHome();
        else renderLibrary();
        navigate(target, false);
      }
    });
    refs["spelling-close"].addEventListener("click", leaveSession);
    refs["next-from-detail"].addEventListener("click", nextFromDetail);
    refs["detail-favorite"].addEventListener("click", toggleFavorite);
    refs["detail-previous-step"].addEventListener("click", returnToPreviousLearningStep);
    refs["detail-mastered"].addEventListener("click", () => {
      if (detailState) toggleMasteredForCard(detailState.cardId);
    });
    refs["detail-spell-toggle"].addEventListener("click", () => {
      if (detailState) startDirectSpelling(detailState.cardId);
    });
    refs["quiz-previous-detail"].addEventListener("click", openPreviousDetail);
    refs["quiz-spell-toggle"].addEventListener("click", () => {
      const cardId = state.active?.currentEvent?.cardId || state.active?.detailCardId;
      if (cardId) startDirectSpelling(cardId);
    });
    refs["quiz-mastered"].addEventListener("click", () => {
      const cardId = state.active?.currentEvent?.cardId || state.active?.detailCardId;
      if (cardId) toggleMasteredForCard(cardId);
    });
    refs["spelling-step-back"].addEventListener("click", returnToPreviousLearningStep);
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
      speak(cardMap.get(currentId).phrase);
    });

    refs["summary-home"].addEventListener("click", () => {
      renderHome();
      navigate("home-screen", false);
    });
    refs["summary-step-back"].addEventListener("click", returnToPreviousLearningStep);
    refs["summary-again"].addEventListener("click", () => {
      if (dueCards().length) startReview();
      else startNewSession("practice", learnedCards().slice(0, 10).map((card) => card.id));
    });

    refs["progress-screen"].addEventListener("click", (event) => {
      const tab = event.target.closest("[data-progress-tab]");
      if (!tab) return;
      refs["progress-screen"].querySelectorAll("[data-progress-tab]").forEach((button) => {
        button.classList.toggle("active", button === tab);
      });
      refs["progress-learning"].classList.toggle("is-hidden", tab.dataset.progressTab !== "learning");
      refs["progress-preferences"].classList.toggle("is-hidden", tab.dataset.progressTab !== "preferences");
    });
    refs["progress-settings"].addEventListener("click", openSettings);
    refs["change-plan"].addEventListener("click", () => openLibrary("current", false));
    refs["plan-adjust"].addEventListener("click", () => {
      refs["progress-learning"].classList.add("is-hidden");
      refs["progress-preferences"].classList.remove("is-hidden");
      refs["progress-screen"].querySelectorAll("[data-progress-tab]").forEach((button) => {
        button.classList.toggle("active", button.dataset.progressTab === "preferences");
      });
      refs["pref-daily-new"].focus();
      refs["pref-daily-new"].select();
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
      if (example) speak(example.sentence);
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
    bindHorizontalSwipe(document.querySelector(".example-main"), (direction) => {
      shiftExample(direction);
    });
    bindHorizontalSwipe(refs["example-definition"], () => {
      showToast("当前短语只有 1 个释义");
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
        setTranslationStatus("保存时会自动生成 3 条生动例句，并逐句翻译。");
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
    refs["add-phrase-backdrop"].addEventListener("click", (event) => {
      if (event.target === refs["add-phrase-backdrop"]) closeAddPhrase();
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        closeAddPhrase();
        closeSettings();
        closeExample();
        closeEarlyLearnPrompt();
      }
    });
  }

  function closeExample() {
    refs["example-backdrop"].classList.add("is-hidden");
    exampleState = null;
  }

  function bindHorizontalSwipe(element, onSwipe) {
    if (!element) return;
    let startX = 0;
    let startY = 0;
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
  }

  function startSpellingOnly(ids, type, returnScreenOverride) {
    if (!ids.length) {
      showToast("没有可练习的短语");
      return;
    }
    state.active = {
      sessionKey: `session-${Date.now()}-${randomInt(100000)}`,
      date: todayKey(),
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
      returnScreen: returnScreenOverride || visibleScreen()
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
    ensureDaily();
    bindEvents();
    renderHome();
    renderContent();
    renderProgress();
    navigate("home-screen", false);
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
