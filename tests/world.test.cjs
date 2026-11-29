const { test } = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { loadApp, root } = require("./helpers/load-app.cjs");

function app() {
  const nodes = new Map();
  const storage = new Map([["iqro-ceria-music", "off"]]);
  const node = (id) => {
    if (!nodes.has(id))
      nodes.set(id, {
        innerHTML: "",
        textContent: "",
        dataset: {},
        handlers: {},
        classList: { toggle() {}, add() {}, remove() {} },
        setAttribute() {},
        removeAttribute() {},
        addEventListener(name, fn) {
          this.handlers[name] = fn;
        },
        querySelectorAll() {
          return [];
        },
        querySelector() {
          return node(id + "-child");
        },
      });
    return nodes.get(id);
  };
  const context = vm.createContext({
    console,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    window: { scrollTo() {}, innerWidth: 390, innerHeight: 844 },
    document: {
      getElementById: node,
      querySelectorAll() {
        return [];
      },
      addEventListener() {},
    },
    localStorage: {
      getItem(key) {
        return storage.get(key) ?? null;
      },
      setItem(key, value) {
        storage.set(key, String(value));
      },
      removeItem(key) {
        storage.delete(key);
      },
    },
  });
  loadApp(context);
  return {
    run: (code) => vm.runInContext(code, context),
    storage,
    node,
    context,
  };
}

test("paths gate old IDs while topics and Quran remain freely explorable", () => {
  const { run, storage } = app();
  storage.set(
    "iqro-ceria-progress-v2",
    JSON.stringify({ "iqro:i1": { seen: [0], selesai: false } }),
  );
  const before = storage.get("iqro-ceria-progress-v2");
  for (const view of [
    "topics",
    "quran",
    "exams",
    "main",
    "progres",
    "favorit",
    "pengaturan",
  ])
    run(`state.view=${JSON.stringify(view)}; render()`);
  assert.equal(
    storage.get("iqro-ceria-progress-v2"),
    before,
    "browsing never marks a lesson or resets progress",
  );
  assert.equal(run('isModuleLocked("iqro", APP_DATA.iqro.modules, 1)'), true);
  assert.equal(
    run('isModuleLocked("tajwid", APP_DATA.tajwid.modules, 1)'),
    true,
  );
  for (const key of ["arab", "nabi", "doa", "sholat", "quran"])
    assert.equal(
      run(`isModuleLocked('${key}', APP_DATA.${key}.modules, 1)`),
      false,
    );
  run('openModule("iqro", "i1")');
  assert.equal(run("state.cardIndex"), 1);
  assert.equal(storage.get("iqro-ceria-progress-v2"), before);
});

test("pagination clamps shrinking collections and exposes every module and activity", () => {
  const { run, context } = app();
  assert.equal(run("pageSize()"), 2);
  run("pages.test=8");
  assert.equal(run('pageItems("test", [1,2,3]).join(",")'), "3");
  assert.equal(run('pageItems("test", [1]).join(",")'), "1");
  assert.equal(run("pages.test"), 0);
  for (let page = 0; page < 5; page++) {
    run(`pages.arab=${page}`);
    const ids = JSON.parse(
      run(
        'JSON.stringify(pageItems("arab", APP_DATA.arab.modules).map(m=>m.id))',
      ),
    );
    assert.ok(ids.length > 0 && ids.length <= 2);
  }
  context.window.innerWidth = 1440;
  context.window.innerHeight = 900;
  assert.equal(run("pageSize()"), 6);
  context.window.innerHeight = 390;
  assert.equal(run("pageSize()"), 2);
  context.window.innerWidth = 480;
  context.window.innerHeight = 320;
  assert.equal(run("pageSize()"), 1);
  context.window.innerWidth = 360;
  context.window.innerHeight = 640;
  assert.equal(run("pageSize()"), 1, 'short phones keep readable cards, not more tiny labels');
});

test('phone settings paginate all controls while music and button sounds remain independent', () => {
  const { run, node, storage, context } = app();
  run('state.view="pengaturan";render()');
  assert.match(node('app').innerHTML, /id="ageSelect"/);
  assert.match(node('app').innerHTML, /id="setEffectsToggle"/);
  assert.doesNotMatch(node('app').innerHTML, /id="setReset"/);
  node('setEffectsToggle').handlers.click();
  assert.equal(storage.get('iqroqu-effects-v1'), 'off');
  assert.equal(storage.get('iqro-ceria-music'), 'off');
  node('setMusicToggle').handlers.click();
  assert.equal(storage.get('iqro-ceria-music'), 'on');
  assert.equal(storage.get('iqroqu-effects-v1'), 'off');
  run('stopMusic();pages.settings=1;render()');
  assert.match(node('app').innerHTML, /id="setVoiceCycle"/);
  assert.match(node('app').innerHTML, /id="setReset"/);
  assert.doesNotMatch(node('app').innerHTML, /id="ageSelect"/);
  context.window.innerWidth = 1440;
  context.window.innerHeight = 900;
  run('render()');
  assert.match(node('app').innerHTML, /id="ageSelect"/);
  assert.match(node('app').innerHTML, /id="setReset"/);
});

test("a game favorite cannot bypass a trail prerequisite", () => {
  const { run } = app();
  run('toggleFavorite("iqro", "i2"); openModule("iqro", "i2")');
  assert.equal(run('state.view'), 'category-home');
  assert.equal(run('getProgress("iqro", "i2").seen.length'), 0);
  run('pendingActivity="balloon"; openModule("iqro", "i2")');
  assert.equal(run('state.view'), 'challenge', 'free play remains available');
  run('openModule("iqro", "i2")');
  assert.equal(run('state.view'), 'category-home', 'playing cannot unlock lessons');
  run('APP_DATA.iqro.modules[0].kartu.forEach((_,i)=>markCardSeen("iqro","i1",i));openModule("iqro","i2")');
  assert.equal(run('state.view'), 'lesson');
});

test("continuing after a Quran game returns to the verse reader", () => {
  const { run, storage } = app();
  run('state.category="quran";state.view="quiz";readerHidden=true;continueLearning()');
  assert.equal(run('state.view'), 'reader');
  assert.equal(run('state.jilidId'), 'q1');
  assert.equal(run('readerHidden'), false);
  assert.equal(storage.has('iqro-ceria-progress-v2'), false);
});

test("all age exams contain valid, mixed questions and cannot score a double answer", () => {
  const { run } = app();
  for (const [age, count] of [
    ["3-5", 6],
    ["6-8", 8],
    ["9-12", 10],
  ]) {
    run(`startAgeExam('${age}')`);
    assert.equal(run("state.challenge.questions.length"), count);
    assert.ok(
      run("new Set(state.challenge.questions.map(q=>q.category)).size") >= 3,
    );
    assert.ok(
      run("new Set(state.challenge.questions.map(q=>q.mode)).size") >= 2,
    );
    assert.equal(
      run(
        "state.challenge.questions.every(q=>q.options.includes(q.correct) && new Set(q.options).size === q.options.length)",
      ),
      true,
    );
    run("answerChallenge(-1)");
    assert.equal(run("state.challenge.chosen"), null);
    run(
      "answerChallenge(state.challenge.questions[0].options.indexOf(state.challenge.questions[0].correct))",
    );
    assert.equal(run("state.challenge.score"), 1);
    run("answerChallenge(0)");
    assert.equal(
      run("state.challenge.score"),
      1,
      "repeated taps cannot duplicate score",
    );
  }
});

test("challenge rewards only improvements and never unlock learning modules", () => {
  const { run, storage } = app();
  assert.equal(run('rewardChallenge("age:3-5", 4, 6)'), 12);
  assert.equal(run('rewardChallenge("age:3-5", 4, 6)'), 0);
  assert.equal(run('rewardChallenge("age:3-5", 2, 6)'), 0);
  assert.equal(run('rewardChallenge("age:3-5", 6, 6)'), 6);
  assert.equal(run("getXP()"), 18);
  assert.equal(storage.has("iqro-ceria-progress-v2"), false);
  run('state.category="iqro"; startExtraActivity("balloon", "iqro", "i1")');
  assert.equal(
    run('state.challenge.questions.every(q=>q.mode==="sound")'),
    true,
  );
  run('state.category="quran"; startExtraActivity("missing", "quran", "q112")');
  assert.equal(
    run(
      'state.challenge.questions.every(q=>q.mode==="missing" && q.options.includes(q.correct))',
    ),
    true,
  );
});

test("ordering long Arabic cards uses readable labels even when their Latin text is short", () => {
  const { run } = app();
  const basmala = JSON.parse(run('JSON.stringify(APP_DATA.iqro.modules.find(m=>m.id==="i6").kartu[4])'));
  assert.equal(run('learningLabel(APP_DATA.iqro.modules.find(m=>m.id==="i6").kartu[4])'), basmala.ket);
  run('state.category="iqro";startOrder("i6");state.order.display=[4,5,6];render()');
  assert.equal(run('state.order.total'), 3, 'long-label rounds leave room to read each card');
  assert.ok(run('root.innerHTML').includes(basmala.ket));
  assert.ok(!run('root.innerHTML').includes(basmala.latin), 'do not replace Arabic with an unbroken transcription');
});

test("Quran game cards keep short verse references instead of full translations", () => {
  const { run } = app();
  const verse = JSON.parse(run('JSON.stringify(APP_DATA.quran.modules.find(m=>m.id==="q103").kartu[2])'));
  assert.equal(run('learningLabel(APP_DATA.quran.modules.find(m=>m.id==="q103").kartu[2])'), "Al-Asr · Ayat 3");
  run('state.category="quran";startOrder("q103")');
  assert.ok(run('root.innerHTML').includes("Al-Asr · Ayat 3"));
  assert.ok(!run('root.innerHTML').includes(verse.ket));
  run('startMatch("q103");state.match.flipped=state.match.cards.filter(c=>c.type==="latin");render()');
  assert.ok(run('root.innerHTML').includes("Al-Asr · Ayat 3"));
  assert.ok(!run('root.innerHTML').includes(verse.ket));
  run('openModule("quran","q103");state.cardIndex=2;render()');
  assert.ok(run('root.innerHTML').includes(verse.ket), "the reader retains the complete translation");
});

test("six Quran surahs are complete, ordered, translated and backed by intact human audio", () => {
  const { run, storage } = app();
  const modules = JSON.parse(run("JSON.stringify(QURAN_LIBRARY.modules)"));
  assert.deepEqual(
    modules.map((m) => [m.number, m.kartu.length]),
    [
      [1, 7],
      [114, 6],
      [113, 5],
      [112, 4],
      [108, 3],
      [103, 3],
    ],
  );
  for (const mod of modules)
    for (const [index, card] of mod.kartu.entries()) {
      assert.equal(card.ayah, index + 1);
      assert.ok(card.ket.length > 5);
      const recording = JSON.parse(
        run(`JSON.stringify(audioRecording(${JSON.stringify(card.arab)}))`),
      );
      assert.equal(recording.reference, `${mod.number}:${index + 1}`);
      assert.equal(recording.reciter, "Mahmoud Khalil Al-Husary");
      assert.equal(
        recording.sourceText,
        card.arab,
        "never substitute a text-mismatched recitation",
      );
      const digest = crypto
        .createHash("sha256")
        .update(fs.readFileSync(path.join(root, recording.clip)))
        .digest("hex");
      assert.equal(recording.sha256, digest);
    }
  run('openModule("quran", "q1")');
  assert.equal(run("state.view"), "reader");
  assert.equal(
    storage.has("iqro-ceria-progress-v2"),
    false,
    "opening and listening do not mark memorized",
  );
  run('markCardSeen("quran", "q1", 0)');
  assert.equal(run('getProgress("quran", "q1").seen.length'), 1);
});
