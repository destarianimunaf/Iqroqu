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
        style: { setProperty() {} },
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
  for (const key of ["arab", "nabi", "doa", "sholat", "quran", "latihan"])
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
  assert.equal(
    run("pageSize()"),
    1,
    "short phones keep readable cards, not more tiny labels",
  );
});

test("phone settings paginate all controls while music and button sounds remain independent", () => {
  const { run, node, storage, context } = app();
  run('state.view="pengaturan";render()');
  assert.match(node("app").innerHTML, /id="ageSelect"/);
  assert.match(node("app").innerHTML, /id="setEffectsToggle"/);
  assert.doesNotMatch(node("app").innerHTML, /id="setReset"/);
  node("setEffectsToggle").handlers.click();
  assert.equal(storage.get("iqroqu-effects-v1"), "off");
  assert.equal(storage.get("iqro-ceria-music"), "off");
  node("setMusicToggle").handlers.click();
  assert.equal(storage.get("iqro-ceria-music"), "on");
  assert.equal(storage.get("iqroqu-effects-v1"), "off");
  run("stopMusic();pages.settings=1;render()");
  assert.match(node("app").innerHTML, /id="setVoiceCycle"/);
  assert.match(node("app").innerHTML, /id="setReset"/);
  assert.doesNotMatch(node("app").innerHTML, /id="ageSelect"/);
  context.window.innerWidth = 1440;
  context.window.innerHeight = 900;
  run("render()");
  assert.match(node("app").innerHTML, /id="ageSelect"/);
  assert.match(node("app").innerHTML, /id="setReset"/);
});

test("a game favorite cannot bypass a trail prerequisite", () => {
  const { run } = app();
  run('toggleFavorite("iqro", "i2"); openModule("iqro", "i2")');
  assert.equal(run("state.view"), "category-home");
  assert.equal(run('getProgress("iqro", "i2").seen.length'), 0);
  run('pendingActivity="balloon"; openModule("iqro", "i2")');
  assert.equal(run("state.view"), "challenge", "free play remains available");
  run('openModule("iqro", "i2")');
  assert.equal(
    run("state.view"),
    "category-home",
    "playing cannot unlock lessons",
  );
  run(
    'APP_DATA.iqro.modules[0].kartu.forEach((_,i)=>markCardSeen("iqro","i1",i));openModule("iqro","i2")',
  );
  assert.equal(run("state.view"), "lesson");
});

test("continuing after a Quran game returns to the verse reader", () => {
  const { run, storage } = app();
  run(
    'state.category="quran";state.view="quiz";readerHidden=true;continueLearning()',
  );
  assert.equal(run("state.view"), "reader");
  assert.equal(run("state.jilidId"), "q1");
  assert.equal(run("readerHidden"), false);
  assert.equal(storage.has("iqro-ceria-progress-v2"), false);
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
  const basmala = JSON.parse(
    run('JSON.stringify(APP_DATA.iqro.modules.find(m=>m.id==="i6").kartu[4])'),
  );
  assert.equal(
    run('learningLabel(APP_DATA.iqro.modules.find(m=>m.id==="i6").kartu[4])'),
    basmala.ket,
  );
  run(
    'state.category="iqro";startOrder("i6");state.order.display=[4,5,6];render()',
  );
  assert.equal(
    run("state.order.total"),
    3,
    "long-label rounds leave room to read each card",
  );
  assert.ok(run("root.innerHTML").includes(basmala.ket));
  assert.ok(
    !run("root.innerHTML").includes(basmala.latin),
    "do not replace Arabic with an unbroken transcription",
  );
});

test("Quran game cards keep short verse references instead of full translations", () => {
  const { run } = app();
  const verse = JSON.parse(
    run(
      'JSON.stringify(APP_DATA.quran.modules.find(m=>m.id==="q103").kartu[2])',
    ),
  );
  assert.equal(
    run(
      'learningLabel(APP_DATA.quran.modules.find(m=>m.id==="q103").kartu[2])',
    ),
    "Al-Asr · Ayat 3",
  );
  run('state.category="quran";startOrder("q103")');
  assert.ok(run("root.innerHTML").includes("Al-Asr · Ayat 3"));
  assert.ok(!run("root.innerHTML").includes(verse.ket));
  run(
    'startMatch("q103");state.match.flipped=state.match.cards.filter(c=>c.type==="latin");render()',
  );
  assert.ok(run("root.innerHTML").includes("Al-Asr · Ayat 3"));
  assert.ok(!run("root.innerHTML").includes(verse.ket));
  run('openModule("quran","q103");state.cardIndex=2;render()');
  assert.ok(
    run("root.innerHTML").includes(verse.ket),
    "the reader retains the complete translation",
  );
});

test("23 Quran surahs preserve original order, translation and intact human audio", () => {
  const { run, storage } = app();
  const modules = JSON.parse(run("JSON.stringify(QURAN_LIBRARY.modules)"));
  assert.deepEqual(
    modules.slice(0, 6).map((m) => [m.number, m.kartu.length]),
    [
      [1, 7],
      [114, 6],
      [113, 5],
      [112, 4],
      [108, 3],
      [103, 3],
    ],
  );
  assert.equal(modules.length, 23);
  assert.equal(
    modules.reduce((count, mod) => count + mod.kartu.length, 0),
    164,
  );
  assert.deepEqual(
    modules.map((m) => m.number).sort((a, b) => a - b),
    [1, ...Array.from({ length: 22 }, (_, i) => 93 + i)],
  );
  assert.deepEqual(
    modules.slice(6).map((m) => m.kartu.length),
    [11, 8, 8, 19, 5, 8, 8, 11, 11, 8, 9, 5, 4, 7, 6, 3, 5],
  );
  for (const mod of modules)
    for (const [index, card] of mod.kartu.entries()) {
      assert.equal(card.ayah, index + 1);
      assert.ok(card.ket.length > 5);
      const recording = JSON.parse(
        run(
          `JSON.stringify(audioRecording(${JSON.stringify(card.arab)},"${mod.number}:${index + 1}"))`,
        ),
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

test("105 practice cards have bundled human syllables without changing the old path", () => {
  const { run } = app();
  assert.equal(run("APP_DATA.latihan.modules.length"), 6);
  assert.equal(
    run(
      "APP_DATA.latihan.modules.every(m=>new Set(m.kartu.map(c=>c.latin)).size===m.kartu.length)",
    ),
    true,
    "Ha tenggorokan and Ha have distinct written answers",
  );
  assert.equal(
    run("APP_DATA.latihan.modules.reduce((n,m)=>n+m.kartu.length,0)"),
    105,
  );
  assert.equal(
    run(
      "APP_DATA.latihan.modules.every(m=>m.kartu.every(c=>window.IQRO_AUDIO.entries[c.arab]?.length > 0))",
    ),
    true,
  );
  assert.equal(
    run(
      'APP_DATA.latihan.modules.every(m=>m.kartu.every(c=>window.IQRO_AUDIO.entries[c.arab].every(p=>window.IQRO_AUDIO.sources[p.split("/").pop()].type==="human")))',
    ),
    true,
  );
  run('openModule("latihan","rangkaian-u")');
  assert.equal(run("state.view"), "lesson");
  assert.equal(run('getProgress("latihan","rangkaian-u").seen.length'), 0);
  assert.equal(
    run('APP_DATA.iqro.modules.map(m=>m.id).join(",")'),
    "i1,i2,i3,i4,i5,i6,i7",
  );
});

test("new letter games have unambiguous answers, guard double scores and preserve lesson progress", () => {
  const { run, storage } = app();
  for (const type of ["harakat", "different"]) {
    run(`state.view="main";startPlayLab("${type}")`);
    assert.equal(run("state.view"), "playlab");
    assert.equal(run("gameGesturesLocked()"), true);
    assert.equal(run("state.lab.rounds.length"), 5);
    if (type === "different")
      assert.equal(
        run(
          "state.lab.rounds.every(r=>r.options.filter(c=>c===r.target).length===1 && r.options[r.correct]===r.target && new Set(r.options.map(c=>c.letter)).size===1)",
        ),
        true,
      );
    for (let i = 0; i < 5; i++) {
      run("answerLab(-1)");
      assert.equal(run("state.lab.answered"), false);
      run(
        'answerLab(state.lab.type==="harakat" ? state.lab.rounds[state.lab.index].options.indexOf(state.lab.rounds[state.lab.index].correct) : state.lab.rounds[state.lab.index].correct)',
      );
      assert.equal(run("state.lab.score"), i + 1);
      run("answerLab(0)");
      assert.equal(run("state.lab.score"), i + 1);
      run("nextLabRound()");
    }
    const xp = storage.get("iqro-ceria-xp");
    run("render()");
    assert.equal(
      storage.get("iqro-ceria-xp"),
      xp,
      "rendering results cannot award twice",
    );
    assert.equal(
      storage.has("iqro-ceria-progress-v2"),
      false,
      "games cannot complete learning cards",
    );
    assert.equal(run('isModuleLocked("iqro",APP_DATA.iqro.modules,1)'), true);
  }
});

test("memory sequence is hidden explicitly, ordered, and mistakes do not improve the best score", () => {
  const { run, node } = app();
  run('state.view="gamehub";startPlayLab("recall")');
  assert.equal(run("state.lab.returnTo"), "gamehub");
  assert.equal(
    run(
      "state.lab.rounds.every(r=>r.options.length===6 && new Set(r.options.map(c=>c.arab)).size===6 && r.sequence.every(c=>r.options.includes(c)))",
    ),
    true,
  );
  run("answerLab(0)");
  assert.equal(
    run("state.lab.picked.length"),
    0,
    "cannot answer while looking at the sequence",
  );
  node("labHide").handlers.click();
  assert.equal(run("state.lab.reveal"), false);
  run(
    "answerLab(state.lab.rounds[0].options.findIndex(c=>c!==state.lab.rounds[0].sequence[0]))",
  );
  assert.equal(run("state.lab.picked.length"), 0);
  for (let i = 0; i < 3; i++)
    run(
      `answerLab(state.lab.rounds[0].options.indexOf(state.lab.rounds[0].sequence[${i}]))`,
    );
  assert.equal(run("state.lab.answered"), true);
  assert.equal(
    run("state.lab.score"),
    0,
    "a corrected round is not scored as unaided",
  );
  run("nextLabRound()");
  node("labHide").handlers.click();
  for (let i = 0; i < 3; i++)
    run(
      `answerLab(state.lab.rounds[1].options.indexOf(state.lab.rounds[1].sequence[${i}]))`,
    );
  assert.equal(run("state.lab.score"), 1);
});

test("repeated Quran text keeps both ayah recordings and short-screen meaning stays complete", () => {
  const { run, node, context } = app();
  run('openModule("quran","q109");state.cardIndex=2;render()');
  const arab = run(
    'APP_DATA.quran.modules.find(m=>m.id==="q109").kartu[2].arab',
  );
  assert.equal(
    run(`audioRecording(${JSON.stringify(arab)}).reference`),
    "109:3",
  );
  run("state.cardIndex=4;render()");
  assert.equal(
    run(`audioRecording(${JSON.stringify(arab)}).reference`),
    "109:5",
  );
  assert.equal(run("Object.keys(QURAN_LIBRARY.ayahRecordings).length"), 164);
  context.window.innerHeight = 460;
  run('openModule("quran","q98");state.cardIndex=7;render()');
  const meaning = run(
    'APP_DATA.quran.modules.find(m=>m.id==="q98").kartu[7].ket',
  );
  assert.equal(
    run(`meaningPages(${JSON.stringify(meaning)}).join(" ")`),
    meaning,
  );
  run("var readerPlays=0;playLessonAudio=()=>readerPlays++");
  node("toggleMeaning").handlers.click();
  let seen = [];
  const count = run(
    'meaningPages(APP_DATA.quran.modules.find(m=>m.id==="q98").kartu[7].ket).length',
  );
  for (let i = 0; i < count; i++) {
    seen.push(
      run(
        'meaningPages(APP_DATA.quran.modules.find(m=>m.id==="q98").kartu[7].ket)[readerMeaningIndex]',
      ),
    );
    if (i + 1 < count) node("meaningNext").handlers.click();
  }
  assert.equal(seen.join(" "), meaning);
  assert.equal(run("readerPlays"), 0, "paging keeps the current recitation");
  node("readerPrev").handlers.click();
  assert.equal(run("readerPlays"), 1, "a new ayah is read aloud");
  assert.equal(
    run('ayahReference("quran",APP_DATA.quran.modules.find(m=>m.id==="q109"),{ayah:5})'),
    "109:5",
  );
  assert.equal(
    run(`audioRecording(${JSON.stringify(arab)},"109:5").reference`),
    "109:5",
  );
  node("toggleMemorize").handlers.click();
  assert.equal(run("readerTranslation"), false);
  assert.equal(run("readerHidden"), true);
  run('openModule("quran","q1")');
  assert.equal(run("readerMeaningIndex"), 0);
});

test("identical Quran ayahs never become conflicting game answers", () => {
  const { run } = app();
  run(
    'state.category="quran";state.jilidId="q109";const testMod=APP_DATA.quran.modules.find(m=>m.id==="q109")',
  );
  assert.equal(run("gameCardIndices(testMod.kartu).length"), 5);
  for (let attempt = 0; attempt < 20; attempt++) {
    for (const index of [2, 4])
      assert.equal(
        run(
          `pickDistractors(testMod.kartu,${index},5).some(i=>testMod.kartu[i].arab===testMod.kartu[${index}].arab)`,
        ),
        false,
      );
    run('startTF("q109")');
    assert.equal(
      run(
        "state.tf.rounds.every(r=>r.isTrue || testMod.kartu.find(c=>c.latin===r.shownLatin).arab!==testMod.kartu[r.idx].arab)",
      ),
      true,
    );
    run('startMatch("q109")');
    assert.equal(
      run(
        'new Set(state.match.cards.filter(c=>c.type==="arab").map(c=>testMod.kartu[c.idx].arab)).size',
      ),
      run("state.match.total"),
    );
    run('startSheet("q109")');
    assert.equal(
      run(
        "state.sheet.questions.every(q=>q.options.filter(i=>testMod.kartu[i].arab===testMod.kartu[q.cardIdx].arab).length===1)",
      ),
      true,
    );
    run('startOrder("q109")');
    assert.equal(
      run(
        "new Set(state.order.correctOrder.map(i=>testMod.kartu[i].arab)).size",
      ),
      run("state.order.total"),
    );
  }
  assert.equal(
    run('APP_DATA.quran.modules.find(m=>m.id==="q109").kartu.length'),
    6,
  );
});
