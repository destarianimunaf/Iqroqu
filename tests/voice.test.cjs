const { test } = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const { loadApp } = require("./helpers/load-app.cjs");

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
        style: { setProperty() {} },
        classList: { toggle() {}, add() {}, remove() {}, contains() { return false; } },
        style: { setProperty() {} },
        setAttribute() {},
        removeAttribute() {},
        addEventListener(name, fn) {
          this.handlers[name] = fn;
        },
        removeEventListener() {},
        querySelectorAll() {
          return [];
        },
        querySelector() {
          return node(id + "-child");
        },
        focus() {},
      });
    return nodes.get(id);
  };
  const context = vm.createContext({
    console,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    Float32Array,
    Float64Array,
    window: { scrollTo() {}, innerWidth: 390, innerHeight: 844 },
    navigator: {},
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
  return { run: (code) => vm.runInContext(code, context), storage, node, context };
}

// A voiced sweep whose pitch path depends only on normalised time, so the
// same "word" can be said faster or slower without changing its shape.
function sweep({ from, to, seconds, rate = 16000, noise = 0, pad = 0.3 }) {
  const voiced = Math.round(seconds * rate);
  const padding = Math.round(pad * rate);
  const out = new Float32Array(voiced + padding * 2);
  let phase = 0;
  let seed = 7;
  for (let i = 0; i < out.length; i++) {
    seed = (seed * 16807) % 2147483647;
    const hiss = noise * ((seed / 2147483647) * 2 - 1);
    const j = i - padding;
    if (j < 0 || j >= voiced) {
      out[i] = hiss;
      continue;
    }
    const t = j / voiced;
    const f = from + (to - from) * t;
    phase += (2 * Math.PI * f) / rate;
    const envelope = Math.sin(Math.PI * t);
    out[i] = 0.5 * envelope * (Math.sin(phase) + 0.5 * Math.sin(2 * phase) + 0.25 * Math.sin(3 * phase)) + hiss;
  }
  return out;
}

test("voice check grades the same sound, a different sound, and silence", () => {
  const { run, context } = app();
  context.samples = {
    reference: sweep({ from: 300, to: 1400, seconds: 0.6 }),
    slower: sweep({ from: 300, to: 1400, seconds: 0.8, noise: 0.01 }),
    different: sweep({ from: 1400, to: 300, seconds: 0.6 }),
    silence: new Float32Array(16000),
    short: sweep({ from: 300, to: 1400, seconds: 0.2 }),
  };
  const grade = (name) =>
    run(`compareVoice(voiceFeatures(samples.reference, 16000), voiceFeatures(samples.${name}, 16000))`);
  assert.equal(grade("reference").level, "benar");
  assert.equal(grade("reference").score, 100);
  assert.equal(grade("slower").level, "benar");
  assert.equal(grade("different").level, "ulang");
  assert.equal(grade("silence").level, "diam");
  const short = grade("short");
  assert.ok(short.length < 0.7);
  assert.match(run("voiceLengthTip")(short), /lebih pendek/);
});

test("voice features resample 44.1 and 48 kHz microphones to the same timeline", () => {
  const { run, context } = app();
  context.a = sweep({ from: 300, to: 1400, seconds: 0.6, rate: 48000 });
  context.b = sweep({ from: 300, to: 1400, seconds: 0.6, rate: 44100 });
  const result = run("compareVoice(voiceFeatures(a, 48000), voiceFeatures(b, 44100))");
  assert.equal(result.level, "benar");
  assert.ok(Math.abs(result.length - 1) < 0.05);
});

test("only the best level is stored, never audio, and consent is remembered", () => {
  const { run, storage } = app();
  assert.equal(run("hasVoiceConsent()"), false);
  run("giveVoiceConsent()");
  assert.equal(run("hasVoiceConsent()"), true);
  run('saveVoiceResult("latihan:huruf-a:1", "hampir")');
  run('saveVoiceResult("latihan:huruf-a:1", "ulang")');
  assert.equal(run('voiceBest("latihan:huruf-a:1")'), "hampir");
  run('saveVoiceResult("latihan:huruf-a:1", "benar")');
  assert.deepEqual(JSON.parse(storage.get("iqroqu-voice-v1")), { "latihan:huruf-a:1": "benar" });
});

test("Tirukan appears on cards and ayahs with a bundled recording", () => {
  const { run, node } = app();
  run('state.category = "latihan"; state.jilidId = "huruf-a"; state.cardIndex = 1; state.view = "lesson"; render()');
  assert.match(node("app").innerHTML, /id="btnEcho"/);
  run('state.category = "quran"; state.jilidId = APP_DATA.quran.modules[0].id; state.cardIndex = 0; readerTurn = "open"; state.view = "reader"; render()');
  const reader = node("app").innerHTML;
  assert.match(reader, /id="btnEcho"/);
  assert.match(reader, /scrap-cover/);
  assert.equal(run("readerTurn"), "");
  // A resize redraw keeps the page still instead of replaying the cover.
  run("redrawReader()");
  assert.doesNotMatch(node("app").innerHTML, /scrap-cover|scrap-sheet/);
});

test("Gema Raqi picks five recorded syllables and keeps the best sticker", () => {
  const { run } = app();
  assert.ok(run('ACTIVITY_TYPES.some((a) => a.id === "echo")'));
  run('state.view = "main"; startEchoGame()');
  assert.equal(run("state.view"), "echo");
  assert.equal(run("state.echo.cards.length"), 5);
  assert.ok(run("state.echo.cards.every((card) => voiceTargetClip(card.arab))"));
  assert.equal(run("state.echo.returnTo"), "main");
});

test("without a microphone the echo step explains instead of failing", async () => {
  const { run, node } = app();
  run("giveVoiceConsent()");
  const stage = node("stage");
  let click = null;
  const container = {
    style: { setProperty() {} },
    querySelector: () => stage,
    addEventListener: (_, fn) => (click = fn),
    removeEventListener() {},
  };
  run("mountEcho")(container, { text: "بَ" });
  assert.equal(stage.dataset.step, "start");
  click({ target: { closest: () => ({ dataset: { echo: "go" } }) } });
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(stage.dataset.step, "error");
  assert.match(stage.innerHTML, /belum bisa merekam/);
});

function reciterContext() {
  const fs = require("node:fs");
  const path = require("node:path");
  const context = vm.createContext({ Math, Float32Array, Float64Array, Array, console });
  for (const file of ["src/voice/analysis.js", "src/voice/recitation.js"])
    vm.runInContext(fs.readFileSync(path.join(__dirname, "..", file), "utf8"), context);
  return context;
}

test("ayah check matches recognized words regardless of spelling marks", () => {
  const { matchRecitation } = reciterContext();
  const ayah = "ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَٰلَمِينَ";
  assert.equal(matchRecitation(ayah, "الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ").level, "benar");
  const half = matchRecitation(ayah, "الْحَمْدُ لِلَّهِ");
  assert.equal(half.level, "hampir");
  assert.equal(half.words.map((word) => word.ok).join(), "true,true,false,false");
  assert.equal(matchRecitation(ayah, "قُلْ هُوَ اللَّهُ أَحَدٌ").level, "ulang");
  assert.equal(matchRecitation(ayah, "").level, "diam");
});

test("ayah check treats a printed basmalah as optional but not a longer passage", () => {
  const { matchRecitation } = reciterContext();
  const first = "بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ قُلْ هُوَ ٱللَّهُ أَحَدٌ";
  assert.equal(matchRecitation(first, "قُلْ هُوَ اللَّهُ أَحَدٌ").level, "benar");
  assert.equal(matchRecitation(first, "<|ar|><|transcribe|> بِسْمِ اللَّهِ الرَّحْمَنِ الرَّحِيمِ قُلْ هُوَ اللَّهُ أَحَدٌ").level, "benar");
  assert.equal(matchRecitation("ٱلرَّحْمَٰنِ ٱلرَّحِيمِ", "بِسْمِ اللَّهِ الرَّحْمَنِ الرَّحِيمِ").level, "hampir");
});

test("ayah check keeps alef, so a changed word is not accepted", () => {
  const { matchRecitation } = reciterContext();
  const ayah = "قُلْ أَعُوذُ بِرَبِّ ٱلنَّاسِ";
  const heard = matchRecitation(ayah, "قَالَ أَعُوذُ بِرَبِّ النَّاسِ");
  assert.equal(heard.level, "hampir");
  assert.equal(heard.words[0].ok, false);
  assert.equal(matchRecitation("ذَٰلِكَ ٱلْكِتَٰبُ لَا رَيْبَ ۛ فِيهِ ۛ هُدًى لِّلْمُتَّقِينَ", "ذَلِكَ الْكِتَابُ لَا رَيْبَ فِيهِ هُدًى لِلْمُتَّقِينَ").level, "benar");
});

test("ayah check flags a word skipped inside a joined printed word", () => {
  const { matchRecitation } = reciterContext();
  const ayah = "قُلْ يَٰٓأَيُّهَا ٱلْكَٰفِرُونَ";
  const skipped = matchRecitation(ayah, "قُلْ أَيُّهَا الْكَافِرُونَ");
  assert.equal(skipped.level, "hampir");
  assert.equal(skipped.words[1].ok, false);
  assert.equal(matchRecitation(ayah, "قُلْ يَا أَيُّهَا الْكَافِرُونَ").level, "benar");
  assert.equal(matchRecitation("إِلَّا ٱلَّذِينَ ءَامَنُوا۟", "إِلَّا الَّذِينَ آمَنُوا").level, "benar");
  assert.equal(matchRecitation("إِذَا جَآءَ نَصْرُ ٱللَّهِ وَٱلْفَتْحُ", "إِذَا جَاءَا نَصْرُ اللَّهِ وَالْفَتْحُ").level, "hampir");
  assert.equal(matchRecitation("إِذَا جَآءَ نَصْرُ ٱللَّهِ وَٱلْفَتْحُ", "إِذَا جَاءَ نَصْرُ اللَّهِ وَالْفَتْحُ").level, "benar");
  assert.equal(matchRecitation("أَرَءَيْتَ ٱلَّذِى يُكَذِّبُ بِٱلدِّينِ", "أَرَأَيْتَ الَّذِي يُكَذِّبُ بِالدِّينِ").level, "benar");
});

test("ayah check accepts a dagger alef written either way", () => {
  const { matchRecitation } = reciterContext();
  assert.equal(matchRecitation("إِلَٰهِ ٱلنَّاسِ", "إِلَهِ النَّاسِ").level, "benar");
  assert.equal(matchRecitation("رَبِّ ٱلْعَٰلَمِينَ", "رَبِّ الْعَالَمِينَ").level, "benar");
});
