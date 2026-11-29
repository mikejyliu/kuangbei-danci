const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const source = fs.readFileSync("app.js", "utf8");

function extractFunction(name) {
  const start = source.indexOf(`function ${name}(`);
  if (start < 0) throw new Error(`Missing function: ${name}`);
  const bodyStart = source.indexOf("{", start);
  let depth = 0;
  for (let index = bodyStart; index < source.length; index += 1) {
    if (source[index] === "{") depth += 1;
    if (source[index] === "}") depth -= 1;
    if (depth === 0) return source.slice(start, index + 1);
  }
  throw new Error(`Unclosed function: ${name}`);
}

const functionNames = [
  "clamp",
  "safeInt",
  "screenIsAvailable",
  "sanitizeNavigationStack",
  "navigate",
  "goBack",
  "orderNewCardIds",
  "rankNewCards",
  "chooseDailyNew",
  "dailyReviewLimit",
  "reviewQuotaRemaining",
  "reviewCardsForToday",
  "reviewBacklogCount",
  "tomorrowReviewCount",
  "applyReviewStage",
  "returnFromSessionDetail",
  "todayKey",
  "studyDayStart",
  "studyDayKey",
  "studyDayBoundary",
  "studyDueTimestamp",
  "scheduleNextReview",
  "ebbinghausRetention"
];

function createHarness(ids, options = {}) {
  const DAY_MS = 24 * 60 * 60 * 1000;
  const EBBINGHAUS_TARGET_RETENTION = 0.9;
  const cards = ids.map((id) => ({ id }));
  const cardMap = new Map(cards.map((card) => [card.id, card]));
  const records = Object.fromEntries(ids.map((id) => [id, {
    id,
    level: 1,
    due: 0,
    seen: 0,
    wrong: 0,
    lastSeen: 0,
    learnedDate: null,
    mastered: false,
    ease: 2.5,
    intervalDays: 1,
    smIntervalDays: 1,
    repetitions: 1,
    lastReviewedAt: Date.now() - DAY_MS,
    retention: 1
  }]));
  const state = {
    settings: {
      dailyNew: options.target ?? 5,
      reviewIntensity: options.reviewIntensity ?? "medium"
    },
    daily: {
      reviewCompletedIds: options.completedReviewIds ?? []
    }
  };
  const context = {
    DAY_MS,
    STUDY_DAY_START_HOUR: 4,
    EBBINGHAUS_TARGET_RETENTION,
    cards,
    cardMap,
    records,
    state,
    insertEventWithGap: (event) => state.active.events.push(event),
    saveState: () => {},
    nextQuizEvent: () => {},
    recordActivity: () => {},
    dueCards: () => cards
      .filter((card) => records[card.id].due <= Date.now())
      .sort((first, second) => records[first.id].due - records[second.id].due),
    learnedCards: () => cards.filter((card) => records[card.id].learnedDate),
    cardRecord: (id) => records[id],
    dailyNewTarget: () => state.settings.dailyNew
  };
  vm.createContext(context);
  vm.runInContext(functionNames.map(extractFunction).join("\n"), context);
  return { context, cards, records, state };
}

function newReviewActive(ids) {
  return {
    type: "review",
    attempts: 0,
    correctAttempts: 0,
    sessionMistakes: {},
    reviewResults: {},
    reviewOrigins: {},
    reviewSpellingIds: [],
    completedStageIds: [],
    events: [],
    currentEvent: { cardId: ids[0], stage: 1 },
    pendingOutcome: null,
    currentOptions: null
  };
}

{
  const { context } = createHarness(["a", "b", "c", "d", "e", "f"], { target: 5 });
  assert.deepEqual(Array.from(context.chooseDailyNew()), ["a", "b", "c", "d", "e"]);
}

{
  const { context, records } = createHarness(["a", "b", "c", "d", "e"], { target: 3 });
  records.a.seen = 1;
  records.b.seen = 3;
  assert.deepEqual(Array.from(context.chooseDailyNew()), ["b", "a", "c"]);
}

{
  const { context, records } = createHarness(["a", "b", "c", "d", "e"], { target: 2 });
  records.a.seen = 1;
  records.b.seen = 1;
  records.c.seen = 2;
  records.d.seen = 4;
  assert.deepEqual(Array.from(context.chooseDailyNew()), ["d", "c"]);
}

{
  const { context, records, state } = createHarness(["a", "b", "c"], {
    reviewIntensity: "low"
  });
  state.daily.reviewCompletedIds = ["x", "y", "z", "u", "v", "w", "q"];
  records.a.due = Date.now() - 1000;
  records.b.due = Date.now() - 2000;
  records.c.due = Date.now() - 3000;
  assert.equal(context.reviewQuotaRemaining(), 1);
  assert.deepEqual(Array.from(context.reviewCardsForToday(), (card) => card.id), ["c"]);
}

{
  const { context, records } = createHarness(["a", "b", "c", "d"]);
  const now = new Date();
  const tomorrowNoon = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 1,
    12
  ).getTime();
  records.a.learnedDate = "2026-11-20";
  records.b.learnedDate = "2026-11-21";
  records.c.learnedDate = "2026-11-22";
  records.d.learnedDate = "2026-11-23";
  records.a.due = now.getTime() - 3 * 24 * 60 * 60 * 1000;
  records.b.due = now.getTime() - 2 * 24 * 60 * 60 * 1000;
  records.c.due = tomorrowNoon;
  records.d.due = tomorrowNoon + 3 * 24 * 60 * 60 * 1000;
  assert.equal(context.reviewBacklogCount(), 2);
  assert.equal(context.tomorrowReviewCount(), 3);
}

{
  const { context, records } = createHarness(["a"]);
  const record = records.a;
  record.lastReviewedAt = Date.now() - 24 * 60 * 60 * 1000;
  record.intervalDays = 1;
  record.repetitions = 1;
  context.scheduleNextReview(record, 5);
  assert.equal(record.repetitions, 2);
  assert.equal(record.intervalDays, 6);
  assert.equal(record.smIntervalDays, 6);
  assert.ok(record.retention > 0.89 && record.retention < 0.91);
  assert.equal(new Date(record.due).getHours(), 4);
  assert.ok(record.due > Date.now() + 5 * 24 * 60 * 60 * 1000);
}

{
  const { context, records } = createHarness(["a"]);
  const record = records.a;
  record.repetitions = 4;
  record.intervalDays = 20;
  context.scheduleNextReview(record, 1);
  assert.equal(record.repetitions, 0);
  assert.equal(record.intervalDays, 1);
  assert.equal(record.smIntervalDays, 1);
  assert.equal(Math.round(context.ebbinghausRetention(1, 1) * 100), 90);
}

{
  const { context } = createHarness(["a"]);
  const beforeCutoff = new Date(2026, 10, 29, 3, 59, 0);
  const atCutoff = new Date(2026, 10, 29, 4, 0, 0);
  const daytime = new Date(2026, 10, 29, 13, 0, 0);
  assert.equal(context.studyDayKey(beforeCutoff), "2026-11-28");
  assert.equal(context.studyDayKey(atCutoff), "2026-11-29");
  assert.equal(
    context.studyDueTimestamp(1, daytime),
    new Date(2026, 10, 30, 4, 0, 0).getTime()
  );
  assert.equal(
    context.studyDueTimestamp(1, beforeCutoff),
    new Date(2026, 10, 29, 4, 0, 0).getTime()
  );
}

{
  const { context, cards, state } = createHarness(["a"]);
  state.active = newReviewActive(["a"]);
  context.applyReviewStage(cards[0], 1, "known");
  assert.deepEqual(Array.from(state.active.completedStageIds), ["a"]);
  assert.deepEqual(Array.from(state.active.reviewSpellingIds), ["a"]);
}

{
  const { context, cards, state } = createHarness(["a"]);
  state.active = newReviewActive(["a"]);
  context.applyReviewStage(cards[0], 1, "fuzzy");
  assert.deepEqual(Array.from(state.active.completedStageIds), []);
  assert.equal(state.active.events[0].stage, 1);
  assert.equal(state.active.reviewOrigins.a, "fuzzy");
}

{
  const { context, cards, state } = createHarness(["a"]);
  state.active = newReviewActive(["a"]);
  context.applyReviewStage(cards[0], 1, "fuzzy");
  state.active.events = [];
  context.applyReviewStage(cards[0], 1, "known");
  assert.equal(state.active.events[0].stage, 3);
  assert.deepEqual(Array.from(state.active.completedStageIds), []);
}

{
  const { context, cards, state } = createHarness(["a"]);
  state.active = newReviewActive(["a"]);
  context.applyReviewStage(cards[0], 1, "forgot");
  assert.equal(state.active.events[0].stage, 2);
  assert.deepEqual(Array.from(state.active.completedStageIds), []);
}

{
  const { context, cards, state } = createHarness(["a"]);
  state.active = newReviewActive(["a"]);
  context.applyReviewStage(cards[0], 1, "fuzzy");
  state.active.events = [];
  context.applyReviewStage(cards[0], 1, "fuzzy");
  assert.equal(state.active.events[0].stage, 2);
}

{
  const { context, cards, state } = createHarness(["a"]);
  state.active = newReviewActive(["a"]);
  context.applyReviewStage(cards[0], 2, true);
  assert.equal(state.active.events[0].stage, 3);
  state.active.events = [];
  context.applyReviewStage(cards[0], 2, false);
  assert.equal(state.active.events[0].stage, 2);
}

{
  const { context, cards, state } = createHarness(["a"]);
  state.active = newReviewActive(["a"]);
  context.applyReviewStage(cards[0], 3, "known");
  assert.deepEqual(Array.from(state.active.completedStageIds), ["a"]);
  state.active.events = [];
  context.applyReviewStage(cards[0], 3, "forgot");
  assert.equal(state.active.events[0].stage, 2);
}

{
  const functionCode = ["screenIsAvailable", "sanitizeNavigationStack", "navigate", "goBack"]
    .map(extractFunction)
    .join("\n");
  const context = {
    navigationStack: ["home-screen"],
    activeScreenId: "home-screen",
    screenIds: ["home-screen", "content-screen", "library-screen", "detail-screen"],
    state: { active: null },
    detailState: null,
    renderHome: () => {},
    renderScreen: () => {},
    showScreen: (screen) => {
      context.activeScreenId = screen;
    },
    transitionScreen: (screen) => {
      context.activeScreenId = screen;
    },
    visibleScreen: () => context.activeScreenId
  };
  vm.createContext(context);
  vm.runInContext(functionCode, context);
  context.navigate("content-screen");
  context.navigate("library-screen");
  context.detailState = { mode: "view" };
  context.navigate("detail-screen");
  assert.deepEqual(Array.from(context.navigationStack), [
    "home-screen",
    "content-screen",
    "library-screen",
    "detail-screen"
  ]);
  context.goBack();
  assert.equal(context.activeScreenId, "library-screen");
  context.goBack();
  assert.equal(context.activeScreenId, "content-screen");
  context.goBack();
  assert.equal(context.activeScreenId, "home-screen");
  assert.deepEqual(Array.from(context.navigationStack), ["home-screen"]);
  context.navigate("content-screen");
  context.navigate("library-screen");
  context.navigate("content-screen");
  assert.equal(context.activeScreenId, "content-screen");
  assert.deepEqual(Array.from(context.navigationStack), [
    "home-screen",
    "content-screen"
  ]);
}

{
  const functionCode = ["screenIsAvailable", "sanitizeNavigationStack", "navigate"]
    .map(extractFunction)
    .join("\n");
  const context = {
    navigationStack: ["home-screen"],
    activeScreenId: "home-screen",
    pendingScreenId: null,
    screenIds: ["home-screen", "content-screen", "library-screen"],
    state: { active: null },
    detailState: null,
    renderHome: () => {},
    showScreen: (screen) => {
      context.activeScreenId = screen;
      context.pendingScreenId = null;
    },
    transitionScreen: (screen) => {
      context.pendingScreenId = screen;
    },
    renderScreen: () => {},
    visibleScreen: () => context.pendingScreenId || context.activeScreenId
  };
  vm.createContext(context);
  vm.runInContext(functionCode, context);
  context.navigate("content-screen");
  context.navigate("library-screen");
  assert.deepEqual(Array.from(context.navigationStack), [
    "home-screen",
    "content-screen",
    "library-screen"
  ]);
}

{
  const functionCode = extractFunction("returnFromSessionDetail");
  let navigatedTo = null;
  let renderedQuiz = false;
  const context = {
    detailState: { mode: "session", cardId: "a" },
    state: {
      active: {
        phase: "detail",
        detailCardId: "a",
        currentEvent: null,
        events: [{ cardId: "b", stage: 1 }],
        completedStageIds: [],
        totalCards: ["a", "b"]
      }
    },
    saveState: () => {},
    renderHome: () => {},
    navigate: (screen) => {
      navigatedTo = screen;
    },
    renderQuiz: () => {
      renderedQuiz = true;
    },
    beginSpelling: () => {},
    nextQuizEvent: () => {}
  };
  vm.createContext(context);
  vm.runInContext(functionCode, context);
  assert.equal(context.returnFromSessionDetail(), true);
  assert.equal(context.detailState, null);
  assert.equal(context.state.active.phase, "quiz");
  assert.deepEqual(context.state.active.currentEvent, { cardId: "b", stage: 1 });
  assert.equal(navigatedTo, "quiz-screen");
  assert.equal(renderedQuiz, true);
}

{
  const functionCode = ["screenIsAvailable", "sanitizeNavigationStack", "navigate"]
    .map(extractFunction)
    .join("\n");
  let transitionArgs = null;
  const context = {
    navigationStack: ["home-screen"],
    activeScreenId: "quiz-screen",
    pendingScreenId: null,
    screenIds: ["home-screen", "quiz-screen", "spelling-screen"],
    state: { active: { spelling: { currentId: "a" } } },
    detailState: null,
    renderHome: () => {},
    renderScreen: () => {},
    showScreen: () => {},
    visibleScreen: () => context.pendingScreenId || context.activeScreenId,
    transitionScreen: (screen, direction, effect) => {
      transitionArgs = { screen, direction, effect };
    }
  };
  vm.createContext(context);
  vm.runInContext(functionCode, context);
  context.navigate("spelling-screen");
  assert.deepEqual(transitionArgs, {
    screen: "spelling-screen",
    direction: "forward",
    effect: "fade"
  });
  context.activeScreenId = "spelling-screen";
  context.state.active = null;
  context.navigate("home-screen");
  assert.equal(transitionArgs.effect, "fade");
}

{
  const functionCode = ["screenIsAvailable", "sanitizeNavigationStack", "navigate"]
    .map(extractFunction)
    .join("\n");
  let transitionArgs = null;
  const context = {
    navigationStack: ["home-screen", "quiz-screen", "detail-screen"],
    activeScreenId: "detail-screen",
    pendingScreenId: null,
    screenIds: ["home-screen", "quiz-screen", "detail-screen"],
    state: { active: { currentEvent: { cardId: "a", stage: 1 } } },
    detailState: { mode: "session" },
    renderHome: () => {},
    renderScreen: () => {},
    showScreen: () => {},
    visibleScreen: () => context.pendingScreenId || context.activeScreenId,
    transitionScreen: (screen, direction, effect) => {
      transitionArgs = { screen, direction, effect };
    }
  };
  vm.createContext(context);
  vm.runInContext(functionCode, context);
  context.navigate("quiz-screen", false, "forward");
  assert.deepEqual(transitionArgs, {
    screen: "quiz-screen",
    direction: "forward",
    effect: "slide"
  });
}

{
  const functionCode = ["screenIsAvailable", "sanitizeNavigationStack", "navigate"]
    .map(extractFunction)
    .join("\n");
  let transitionArgs = null;
  const context = {
    navigationStack: ["home-screen", "library-screen"],
    activeScreenId: "library-screen",
    pendingScreenId: null,
    screenIds: ["home-screen", "library-screen", "detail-screen"],
    state: { active: null },
    detailState: { mode: "view", returnScreen: "library-screen" },
    renderHome: () => {},
    renderScreen: () => {},
    showScreen: () => {},
    visibleScreen: () => context.pendingScreenId || context.activeScreenId,
    transitionScreen: (screen, direction, effect) => {
      transitionArgs = { screen, direction, effect };
    }
  };
  vm.createContext(context);
  vm.runInContext(functionCode, context);
  context.navigate("detail-screen");
  assert.equal(transitionArgs.effect, "slide");
  context.activeScreenId = "detail-screen";
  context.navigate("library-screen", false, "back", "slide");
  assert.equal(transitionArgs.effect, "slide");
}

{
  const functionCode = ["screenIsAvailable", "sanitizeNavigationStack", "navigate", "goBack"]
    .map(extractFunction)
    .join("\n");
  let transitionArgs = null;
  const context = {
    navigationStack: ["home-screen"],
    activeScreenId: "home-screen",
    pendingScreenId: null,
    screenIds: ["home-screen", "content-screen"],
    state: { active: null },
    detailState: null,
    renderHome: () => {},
    renderScreen: () => {},
    showScreen: () => {},
    visibleScreen: () => context.pendingScreenId || context.activeScreenId,
    transitionScreen: (screen, direction, effect) => {
      transitionArgs = { screen, direction, effect };
    }
  };
  vm.createContext(context);
  vm.runInContext(functionCode, context);
  context.navigate("content-screen");
  assert.equal(transitionArgs.effect, "rise");
  context.activeScreenId = "content-screen";
  context.goBack();
  assert.equal(transitionArgs.effect, "drop");
}

{
  const sentence = { innerHTML: "", dataset: {}, setAttribute: () => {} };
  const translation = { textContent: "" };
  const dots = { innerHTML: "" };
  const index = { textContent: "" };
  const context = {
    exampleState: { index: 0 },
    refs: {
      "example-sentence": sentence,
      "example-translation": translation,
      "example-dots": dots,
      "example-index": index
    },
    clamp: (value, min, max, fallback) => Math.max(min, Math.min(max, Number.isFinite(value) ? value : fallback)),
    getCardExamples: () => [
      { sentence: "First example.", translation: "第一条。", target: "First" },
      { sentence: "Second example.", translation: "第二条。", target: "Second" }
    ],
    highlightText: (text) => text,
    updateSpeechButtonStates: () => {},
    speak: () => {}
  };
  vm.createContext(context);
  vm.runInContext(extractFunction("renderExampleRow"), context);
  context.renderExampleRow({ id: "card" }, 1, false);
  assert.equal(sentence.innerHTML, "Second example.");
  assert.equal(translation.textContent, "第二条。");
  assert.equal(context.exampleState.index, 1);
}

{
  let lastPath = "";
  const path = { setAttribute: (name, value) => { if (name === "d") lastPath = value; } };
  const button = { querySelector: () => path };
  const context = {
    activeScreenId: "library-screen",
    navigationStack: ["home-screen", "library-screen"],
    refs: { "library-back": button }
  };
  vm.createContext(context);
  vm.runInContext(extractFunction("syncBackButtonDirection"), context);
  context.syncBackButtonDirection("library-screen");
  assert.equal(lastPath, "m5 9 7 7 7-7");
  context.navigationStack = ["home-screen", "content-screen", "library-screen"];
  context.syncBackButtonDirection("library-screen");
  assert.equal(lastPath, "m15 5-7 7 7 7");
}

console.log("logic tests passed");
