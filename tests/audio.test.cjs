const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');
const { root, loadApp } = require('./helpers/load-app.cjs');

function harness() {
  const nodes = new Map();
  const node = id => {
    if (!nodes.has(id)) nodes.set(id, {
      innerHTML: '', dataset: {}, handlers: {},
      classList: { toggle() {}, add() {}, remove() {} },
      style: { setProperty() {} },
      setAttribute() {}, removeAttribute() {},
      focus() {},
      addEventListener(event, callback) { this.handlers[event] = callback; },
      querySelectorAll() { return []; }, querySelector() { return node(id + '-child'); }
    });
    return nodes.get(id);
  };
  const audios = [], utterances = [], timers = new Map(), delays = new Map(), storage = new Map([['iqro-ceria-music', 'off']]);
  let timer = 0;
  const context = vm.createContext({
    console, setTimeout(fn, delay) {
      const id = ++timer;
      delays.set(id, delay);
      timers.set(id, () => { timers.delete(id); fn(); });
      return id;
    }, clearTimeout(id) { timers.delete(id); },
    window: { scrollTo() {}, speechSynthesis: { cancel() {}, getVoices() { return []; }, speak(utterance) { utterances.push(utterance); } } },
    document: { documentElement: node('html'), getElementById: node, querySelectorAll() { return []; }, addEventListener() {} },
    localStorage: { getItem(k) { return storage.get(k) ?? null; }, setItem(k, v) { storage.set(k, String(v)); }, removeItem(k) { storage.delete(k); } },
    SpeechSynthesisUtterance: class { constructor(text) { this.text = text; } },
    Audio: class {
      constructor(src) { this.src = src; this.plays = []; audios.push(this); }
      play() { this.paused = false; this.plays.push(this.src); return Promise.resolve(); }
      pause() { this.paused = true; }
    }
  });
  loadApp(context);
  return { context, run(code) { return vm.runInContext(code, context); }, audios, utterances, timers, delays, node };
}

test('every vocabulary card and isolated harakat has an existing bundled example', () => {
  const h = harness();
  assert.equal(h.run('ARAB_MODULES.length'), 9);
  assert.equal(h.run('ARAB_MODULES.slice(5).reduce((n,m)=>n+m.kartu.length,0)'), 48);
  assert.deepEqual(JSON.parse(h.run('JSON.stringify(ARAB_MODULES.slice(0,5).map(m=>[m.id,m.kartu.length]))')), [['a1',10],['a2',10],['a3',9],['a4',10],['a5',8]]);
  assert.equal(h.run('ARAB_MODULES.every(m=>m.kartu.every(c=>audioExamples(c.arab)))'), true);
  assert.equal(h.run('IQRO_MODULES[0].kartu.every(c=>audioExamples(c.arab))'), true);
  assert.equal(h.run('DOA_MODULES.flatMap(m=>m.kartu).length'), 15);
  assert.equal(h.run('DOA_MODULES.every(m=>m.kartu.every(c=>audioExamples(c.arab)))'), true);
  for (const clips of Object.values(h.context.window.IQRO_AUDIO.entries)) {
    for (const clip of clips) assert.ok(fs.statSync(path.join(root, clip)).size > 1000, clip);
  }
});

test('bundled speech works with no browser speech engine; slow mode preserves pitch', () => {
  const h = harness();
  delete h.context.window.speechSynthesis;
  h.run('globalThis.ended=0; speak(ARAB_MODULES[5].kartu[0].arab,()=>ended++,0.42)');
  assert.equal(h.audios.length, 1);
  assert.equal(h.audios[0].playbackRate, 0.7);
  assert.equal(h.audios[0].preservesPitch, true);
  h.audios[0].onended();
  assert.equal(h.run('ended'), 1);
  assert.equal(h.timers.size, 0);
});

test('letter drills play human syllables sequentially, not letter-name TTS', () => {
  const h = harness();
  h.run('globalThis.ended=0; speak("بَ تَ ثَ جَ",()=>ended++)');
  for (let index = 0; index < 4; index++) {
    assert.equal(h.audios.length, 1, 'reuse the element unlocked by the user gesture on Safari');
    assert.match(h.audios[0].src, /letter-/);
    assert.equal(h.audios[0].plays.length, index + 1);
    h.audios[0].onended();
  }
  assert.equal(h.run('ended'), 1);
  assert.equal(h.utterances.length, 0);
});

test('navigation and replacement stop previous audio and clear callbacks once', () => {
  const h = harness();
  h.run('globalThis.ended=0; speak("بَ",()=>ended++)');
  const staleEnd = h.audios[0].onended;
  h.run('speak("تَ",()=>ended++)');
  assert.equal(h.audios[0].paused, false, 'replacement keeps the shared player playing');
  staleEnd();
  assert.equal(h.audios[0].paused, false, 'a stale callback cannot pause the replacement');
  assert.equal(h.run('ended'), 1);
  h.run('render()');
  assert.equal(h.audios.length, 1, 'the user-unlocked player is reused across lessons');
  assert.equal(h.audios[0].paused, true);
  assert.equal(h.run('ended'), 2);
  assert.equal(h.timers.size, 0);
});

test('failed MP3 falls back once; errors and timeout restore controls', () => {
  const h = harness();
  h.run('globalThis.ended=0; speak("بَ",()=>ended++)');
  const fail = h.audios[0].onerror;
  fail(); fail();
  assert.equal(h.utterances.length, 0, 'one media retry precedes device fallback');
  assert.match(h.audios[0].src, /\?retry=1$/);
  h.audios[0].onerror();
  assert.equal(h.utterances.length, 1);
  h.utterances[0].onerror();
  h.utterances[0].onend();
  assert.equal(h.run('ended'), 1);
  h.run('speak("تَ",()=>ended++)');
  // One timer hides a diagnostic, the other guards stalled media.
  for (const fn of [...h.timers.values()]) fn();
  for (const fn of [...h.timers.values()]) fn();
  h.utterances[1].onerror();
  assert.equal(h.run('ended'), 2);
});

test('autoplay rejection restores the speaker and never starts hidden speech', async () => {
  const h = harness();
  h.context.Audio.prototype.play = () => Promise.reject(Object.assign(new Error('gesture required'), { name: 'NotAllowedError' }));
  h.run('globalThis.ended=0; speak("بَ",()=>ended++)');
  await Promise.resolve();
  assert.equal(h.run('ended'), 1);
  assert.equal(h.utterances.length, 0);
  assert.equal(h.audios[0].paused, true);
});

test('lesson entry, Next and Previous auto-play once without crediting progress', () => {
  const h = harness();
  delete h.context.window.speechSynthesis;
  h.run('state.category="doa"; state.jilidId="d1"; state.cardIndex=0; state.view="lesson"; render()');
  const progress = h.run('JSON.stringify(loadProgress())');
  assert.equal(h.audios[0].src, h.run('audioExamples(DOA_MODULES[0].kartu[0].arab)[0]'));
  h.node('btnNext').handlers.click();
  assert.equal(h.audios[0].src, h.run('audioExamples(DOA_MODULES[0].kartu[1].arab)[0]'));
  h.node('btnPrev').handlers.click();
  assert.equal(h.audios[0].src, h.run('audioExamples(DOA_MODULES[0].kartu[0].arab)[0]'));
  assert.equal(h.audios[0].plays.length, 3);
  assert.equal(h.run('JSON.stringify(loadProgress())'), progress);
});

test('the first audio quiz question plays in the starting tap without a timer', () => {
  const h = harness();
  h.run('state.category="iqro"; startQuiz("i1")');
  assert.equal(h.audios.length, 1);
  assert.equal(h.audios[0].plays.length, 1);
  assert.equal([...h.delays.values()].includes(300), false);
  h.run('state.quiz.index++; render()');
  assert.equal(h.audios[0].plays.length, 2);
});

test('blocked autoplay has a persistent tap recovery and stale recovery cannot play another screen', async () => {
  const h = harness();
  const normalPlay = h.context.Audio.prototype.play;
  h.context.Audio.prototype.play = () => Promise.reject(Object.assign(new Error('gesture required'), { name: 'NotAllowedError' }));
  h.run('state.category="doa"; state.jilidId="d1"; state.cardIndex=0; state.view="lesson"; render()');
  await Promise.resolve();
  assert.match(h.node('audioNote').innerHTML, /Aktifkan suara/);
  assert.equal(h.timers.size, 0, 'the recovery action must not disappear on a timer');
  const staleRetry = h.node('audioRetry').handlers.click;
  h.context.Audio.prototype.play = normalPlay;
  h.node('audioRetry').handlers.click();
  assert.equal(h.audios[0].plays.length, 1);
  assert.equal(h.audios[0].paused, false);
  h.run('state.view="dashboard"; render()');
  staleRetry();
  assert.equal(h.audios[0].plays.length, 1);
  assert.equal(h.audios[0].paused, true);
});

test('API recordings retain source text, hashes and whole-ayah coverage', () => {
  const h = harness();
  const { createHash } = require('node:crypto');
  const entries = h.context.window.IQRO_RECORDINGS.entries;
  assert.equal(Object.keys(entries).length, 32);
  assert.equal(h.context.window.IQRO_RECORDINGS.unmatchedPrayers.length, 10);
  assert.equal(h.run('IQRO_MODULES[6].kartu.every(c=>audioRecording(c.arab))'), true);
  for (const entry of Object.values(entries)) {
    const bytes = fs.readFileSync(path.join(root, entry.clip));
    assert.equal(createHash('sha256').update(bytes).digest('hex'), entry.sha256);
    assert.match(entry.sourceApi, /^https:\/\/(api\.alquran\.cloud|api\.opendua\.org)\//);
    assert.ok(entry.sourceText.length > 0);
  }
  assert.match(h.run('audioSourceLabel(DOA_MODULES[0].kartu[0].arab)'), /Muhammad Jumah/);
  assert.match(h.run('audioSourceLabel(DOA_MODULES[0].kartu[1].arab)'), /sintetis.*Bukan acuan tajwid/);
});

test('imported source metadata is rendered as text, not executable screen markup', () => {
  const h = harness();
  const payload = '<img src=x onerror="globalThis.compromised=true">';
  const recording = h.context.window.IQRO_RECORDINGS.entries[h.run('DOA_MODULES[0].kartu[0].arab.normalize("NFC")')];
  recording.reciter = payload;
  h.run('state.category="doa"; state.jilidId="d1"; state.cardIndex=0; state.view="lesson"; render()');
  assert.equal(h.node('app').innerHTML.includes(payload), false);
  assert.equal(h.node('lessonAudioSource').textContent.includes(payload), true);
  const answer = h.node('testAnswer');
  answer.dataset.idx = '0';
  h.context.document.querySelectorAll = selector => selector === '.quiz-opt' ? [answer] : [];
  h.run('startQuiz("d1"); state.quiz.pool[0]=state.cardIndex; render()');
  answer.handlers.click();
  assert.equal(h.node('app').innerHTML.includes(payload), false);
  assert.equal(h.node('quizAudioSource').textContent.includes(payload), true);
  assert.equal(h.run('globalThis.compromised'), undefined);
});

test('listening questions reveal source attribution only after an answer is locked', () => {
  const h = harness();
  const answer = h.node('testAnswer');
  answer.dataset.idx = '0';
  h.context.document.querySelectorAll = selector => selector === '.quiz-opt' ? [answer] : [];
  h.run('state.category="doa"; startQuiz("d1"); state.quiz.pool[0]=0; render()');
  assert.match(h.node('app').innerHTML, /id="quizAudioSource" hidden><\/div>/);
  assert.equal(h.node('app').innerHTML.includes('Muhammad Jumah'), false);
  assert.equal(h.node('quizAudioSource').textContent, undefined);
  answer.handlers.click();
  assert.equal(h.run('state.quiz.answered'), true);
  assert.equal(h.node('quizAudioSource').hidden, false);
  assert.match(h.node('quizAudioSource').textContent, /Muhammad Jumah/);
});

test('failed qari audio retries local then the provider, never substituting device TTS', () => {
  const h = harness();
  h.run('speak(IQRO_MODULES[6].kartu[1].arab)');
  const audio = h.audios[0];
  assert.match(audio.src, /husary-/);
  audio.onerror();
  assert.match(audio.src, /retry=1$/);
  audio.onerror();
  assert.match(audio.src, /^https:\/\/cdn\.islamic\.network\//);
  audio.onerror();
  assert.equal(h.utterances.length, 0);
  assert.match(h.node('audioNote').innerHTML, /audioRetry/);
});

test('age listening rounds and missing-word hints share the real speaker control', () => {
  const h = harness();
  h.run('startAgeExam("3-5")');
  assert.match(h.node('app').innerHTML, /id="btnSpeak"/);
  assert.equal(h.audios[0].src, h.run('audioExamples(state.challenge.questions[0].speech)[0]'));
  h.node('btnSpeak').handlers.click();
  assert.equal(h.audios[0].src, h.run('audioExamples(state.challenge.questions[0].speech)[0]'));
  h.run('startExtraActivity("missing", "quran", "q112")');
  assert.match(h.node('app').innerHTML, /id="btnSpeak"/);
  assert.equal(h.audios[0].src, h.run('audioExamples(state.challenge.questions[0].speech)[0]'));
});

test('map and Favorites reopen the first unread vocabulary card without changing saved progress', () => {
  const h = harness();
  h.run('saveProgress({"arab:a8":{seen:[],selesai:true},"arab:a9":{seen:[0],selesai:false}}); saveFavorites(["arab:a9"])');
  const saved = h.run('JSON.stringify(loadProgress())');
  const mapButton = h.node('map-a9');
  mapButton.dataset.openModule = 'a9';
  mapButton.dataset.category = 'arab';
  const favoriteButton = h.node('favorite-a9');
  favoriteButton.dataset.category = 'arab';
  favoriteButton.dataset.openModule = 'a9';
  let activeButton = mapButton;
  h.node('app').querySelectorAll = selector => {
    if (selector === '[data-open-module]') return [activeButton];
    return [];
  };
  h.run('state.category="arab"; state.view="category-home"; render()');
  mapButton.handlers.click();
  assert.equal(h.run('state.cardIndex'), 1);
  activeButton = favoriteButton;
  h.run('state.view="favorit"; render()');
  favoriteButton.handlers.click();
  assert.equal(h.run('state.cardIndex'), 1);
  assert.equal(h.run('JSON.stringify(loadProgress())'), saved);
  h.run('saveProgress({"arab:a9":{seen:ARAB_MODULES[8].kartu.map((_,i)=>i),selesai:true}})');
  assert.equal(h.run('getResumeCardIndex("arab","a9")'), 0, 'completed lessons restart for review');
});

test('Aku bisa advances exactly once, cancels on navigation, and opens games after the last card', () => {
  const h = harness();
  h.run('state.category="arab"; state.jilidId="a9"; state.cardIndex=0; state.view="lesson"; render()');
  const click = h.node('btnBisa').handlers.click;
  click(); click();
  assert.equal(h.run('getXP()'), 2);
  assert.equal(h.run('getProgress("arab","a9").seen.length'), 1);
  assert.equal(h.run('state.cardIndex'), 0, 'keep the current card during its departure');
  assert.equal(h.node('lessonSuccess').hidden, false, 'show the lightweight success scene before advancing');
  h.timers.values().next().value();
  assert.equal(h.run('state.cardIndex'), 1);
  assert.equal(h.run('getProgress("arab","a9").seen.length'), 1, 'do not mark the arriving card learned');
  h.node('btnBisa').handlers.click();
  const staleAdvance = h.timers.values().next().value;
  h.run('state.view="dashboard"; render()');
  staleAdvance();
  assert.equal(h.run('state.view'), 'dashboard');
  assert.equal(h.run('state.cardIndex'), 1);
  h.context.window.matchMedia = () => ({ matches: true });
  h.run('state.view="lesson"; state.cardIndex=11; render()');
  h.node('btnBisa').handlers.click();
  h.timers.values().next().value();
  assert.equal(h.run('state.view'), 'gamehub');
  assert.equal(h.run('getProgress("arab","a9").selesai'), false, 'never complete skipped cards');
});

test('the welcome motion opens, skips, and replays without missing artwork or changing progress', () => {
  const h = harness();
  const dialog = h.node('welcomeDialog');
  const session = new Map();
  h.context.document.body = h.node('body');
  h.context.sessionStorage = {
    getItem: key => session.get(key),
    setItem: (key, value) => session.set(key, value),
  };
  dialog.showModal = () => { dialog.open = true; };
  dialog.close = () => { dialog.open = false; dialog.onclose(); };
  const before = h.run('JSON.stringify(loadProgress())');
  h.run('showWelcome()');
  assert.equal(dialog.open, true);
  assert.ok(dialog.innerHTML.includes(h.run('IMG_MASCOT')));
  assert.ok(!dialog.innerHTML.includes('undefined'));
  assert.match(dialog.innerHTML, /intro-orbit orbit-book/);
  h.node('skipIntro').handlers.click();
  assert.equal(dialog.open, false);
  assert.equal(session.get(h.run('WELCOME_SEEN_KEY')), '1');
  h.run('state.view="dashboard";render()');
  h.node('welcomeReplay').handlers.click();
  assert.equal(dialog.open, true, 'the home button replays even after the intro was seen');
  h.node('startIntro').handlers.click();
  assert.equal(dialog.open, false);
  assert.equal(h.run('JSON.stringify(loadProgress())'), before);
});

test('illustrated icons preserve Arabic content and accessible labels', () => {
  const h = harness();
  const markup = '<button aria-label="Suara ⭐ بَ" title="Putar ▶">بَ ▶ ☆</button>';
  const result = h.run(`withGameIcons(${JSON.stringify(markup)})`);
  assert.match(result, /aria-label="Suara ⭐ بَ" title="Putar ▶"/);
  assert.match(result, />بَ <span/);
  assert.match(result, /icon-play/);
  assert.match(result, /icon-starEmpty/);
});

test('success continues to unread, unlocked learning without marking skipped cards', () => {
  const h = harness();
  h.run(`
    state.category = "iqro";
    const first = APP_DATA.iqro.modules[0];
    const second = APP_DATA.iqro.modules[1];
    first.kartu.forEach((_, i) => markCardSeen("iqro", first.id, i));
    markCardSeen("iqro", second.id, 0);
    state.jilidId = first.id;
    state.view = "quiz";
    renderCelebration(first, { score: 8, total: 8 }, "quiz");
  `);
  h.node('btnNextAdventure').handlers.click();
  assert.equal(h.run('state.view'), 'lesson');
  assert.equal(h.run('state.jilidId === APP_DATA.iqro.modules[1].id'), true);
  assert.equal(h.run('state.cardIndex'), 1);
  assert.equal(h.run('getProgress("iqro", state.jilidId).seen.length'), 1);
});

test('icon-only favorites and face-down matching controls keep accessible names', () => {
  const h = harness();
  h.run('saveFavorites(["iqro:" + APP_DATA.iqro.modules[0].id]); renderFavorit()');
  assert.match(h.node('app').innerHTML, /data-remove-favorite="i1" data-category="iqro" aria-label="Hapus .+ dari favorit"/);
  h.run('state.category="iqro"; startMatch(APP_DATA.iqro.modules[0].id)');
  assert.match(h.node('app').innerHTML, /aria-label="Buka kartu 1" aria-pressed="false"/);
});

test('worksheet corrections describe each result without relying on icon or color', () => {
  const h = harness();
  h.run(`
    state.category = "iqro";
    startSheet(APP_DATA.iqro.modules[0].id);
    state.sheet.questions.forEach(q => { q.chosen = q.cardIdx; });
    const wrong = state.sheet.questions[0];
    wrong.chosen = wrong.options.find(index => index !== wrong.cardIdx);
    state.sheet.submitted = true;
    render();
  `);
  assert.match(h.node('app').innerHTML, /Soal 1: Belum tepat\. Jawaban:/);
  assert.doesNotMatch(h.node('app').innerHTML, /Soal 2: Benar\. Jawaban:/, 'only one question fits the viewport');
  h.node('sheetNext').handlers.click();
  assert.match(h.node('app').innerHTML, /Soal 2: Benar\. Jawaban:/);
});

test('prayers play without device voices and long playback is not cut off at ten seconds', () => {
  const h = harness();
  delete h.context.window.speechSynthesis;
  h.run('globalThis.ended=0; speak(DOA_MODULES[2].kartu[1].arab,()=>ended++)');
  const audio = h.audios[0];
  assert.equal(audio.src, h.run('audioExamples(DOA_MODULES[2].kartu[1].arab)[0]'));
  audio.duration = 40;
  audio.onplaying();
  assert.equal([...h.timers.keys()].map(id => h.delays.get(id))[0], 45000);
  audio.onwaiting();
  assert.equal([...h.timers.keys()].map(id => h.delays.get(id))[0], 10000, 'stalled downloads still get a short recovery watchdog');
  audio.onplaying();
  audio.onended();
  assert.equal(h.run('ended'), 1);
  assert.equal(h.timers.size, 0);
  assert.equal(h.utterances.length, 0);
});

test('Aku bisa primes on the tap and auto-plays the arriving card, including reduced motion', async () => {
  const h = harness();
  h.run('state.category="doa"; state.jilidId="d1"; state.cardIndex=0; state.view="lesson"; render()');
  h.node('btnBisa').handlers.click();
  assert.match(h.audios[0].src, /unlock.wav$/);
  assert.ok(fs.existsSync(path.join(root, h.audios[0].src)));
  await Promise.resolve();
  h.timers.values().next().value();
  assert.equal(h.audios.length, 1);
  assert.equal(h.audios[0].src, h.run('audioExamples(DOA_MODULES[0].kartu[1].arab)[0]'));
  assert.equal(h.audios[0].plays.length, 3, 'entry autoplay, silent priming, then next card');
  h.context.window.matchMedia = () => ({ matches: true });
  h.node('btnBisa').handlers.click();
  h.timers.values().next().value();
  const pausesBeforeLatePrime = h.audios[0].paused;
  await Promise.resolve();
  assert.equal(h.audios[0].paused, pausesBeforeLatePrime, 'a late priming callback cannot pause the new card');
  assert.equal(h.audios[0].src, h.run('audioExamples(DOA_MODULES[0].kartu[2].arab)[0]'));
  h.run('state.view="dashboard"; render()');
  assert.equal(h.timers.size, 0);
  assert.equal(h.audios[0].paused, true);
});

test('zoom prevention is scoped to every game and preserves ordinary scrolling and menu zoom', () => {
  const h = harness();
  for (const view of ['lesson', 'gamehub', 'quiz', 'match', 'order', 'tf', 'sheet', 'dashboard']) {
    h.run(`state.view=${JSON.stringify(view)}`);
    const locked = view !== 'dashboard';
    for (const event of [
      { type: 'gesturestart' }, { type: 'gesturechange' },
      { type: 'wheel', ctrlKey: true }, { type: 'keydown', ctrlKey: true, key: '+' }
    ]) {
      let prevented = false;
      h.context.zoomEvent = { ...event, preventDefault() { prevented = true; } };
      h.run('preventGameZoom(zoomEvent)');
      assert.equal(prevented, locked, `${view}: ${event.type}`);
    }
    h.context.zoomEvent = { type: 'wheel', preventDefault() { throw Error('normal scrolling was blocked'); } };
    h.run('preventGameZoom(zoomEvent)');
  }
});

test('shared answer scenes use illustrated feedback and cancel with navigation', () => {
  const h = harness();
  const control = h.node('answer');
  const classes = [];
  control.classList.add = cls => classes.push(cls);
  h.context.answerControl = control;
  h.run('showAnswerFeedback(true, [answerControl])');
  assert.equal(h.node('answerFeedback').dataset.result, 'correct');
  assert.match(h.node('answerFeedback').innerHTML, /icon-star/);
  h.run('showAnswerFeedback(false, [answerControl])');
  assert.equal(h.node('answerFeedback').dataset.result, 'wrong');
  assert.match(h.node('answerFeedback').innerHTML, /Belum tepat/);
  assert.deepEqual(classes, ['answer-correct', 'answer-wrong']);
  h.run('state.view="dashboard"; render()');
  assert.equal(h.timers.size, 0);
});

test('game-only redraws do not truncate a prayer, but leaving the game still stops it', () => {
  const h = harness();
  h.run('state.category="doa"; startMatch("d1"); speak(DOA_MODULES[0].kartu[0].arab); onMatchCardClick(0)');
  assert.equal(h.audios[0].paused, false, 'flipping another card does not interrupt the reading');
  const orderButton = h.node('order-button');
  h.context.document.querySelectorAll = selector => selector === '.order-chip' ? [orderButton] : [];
  h.run('state.category="doa"; startOrder("d1"); state.order.picks=state.order.correctOrder.slice(0,-1)');
  orderButton.dataset.idx = String(h.run('state.order.correctOrder.at(-1)'));
  h.run('render()');
  orderButton.handlers.click();
  const source = h.audios[0].src;
  const resultTimer = [...h.timers.keys()].find(id => h.delays.get(id) === 1400);
  assert.ok(resultTimer);
  h.timers.get(resultTimer)();
  assert.equal(h.run('state.order.done'), true);
  assert.equal(h.audios[0].paused, false, 'the result scene does not cut off the final prayer');
  assert.equal(h.audios[0].src, source);
  h.run('state.view="gamehub"; render()');
  assert.equal(h.audios[0].paused, true, 'Back still stops playback');
});

test('a fresh matching game starts speech in the matching tap and never restarts it on redraw', () => {
  const h = harness();
  h.run('state.category="doa"; startMatch("d1"); onMatchCardClick(0)');
  assert.equal(h.audios.length, 0);
  h.run('onMatchCardClick(state.match.cards.findIndex(c=>c.idx===state.match.cards[0].idx && c.type!==state.match.cards[0].type))');
  assert.equal(h.audios.length, 1, 'play synchronously while still handling the second tap');
  assert.match(h.audios[0].src, /prayer-|opendua-/);
  const responseTimer = [...h.timers.keys()].find(id => h.delays.get(id) === 1100);
  h.timers.get(responseTimer)();
  assert.equal(h.audios[0].paused, false);
  assert.equal(h.audios[0].plays.length, 1);
});

test('mismatched prayer faces stay readable until the player explicitly retries', () => {
  const h = harness();
  h.run('state.category="doa"; startMatch("d1"); onMatchCardClick(0); onMatchCardClick(state.match.cards.findIndex(c=>c.idx!==state.match.cards[0].idx))');
  assert.equal(h.run('state.match.reviewMismatch'), true);
  for (const fn of [...h.timers.values()]) fn();
  assert.equal(h.run('state.match.flipped.length'), 2, 'feedback disappearing must not hide the prayer faces');
  h.run('onMatchCardClick(0)');
  assert.equal(h.run('state.match.moves'), 1, 'block picks while reading a mismatched pair');
  assert.match(h.node('app').innerHTML, /Coba pasangan lain/);
  h.node('btnMatchRetry').handlers.click();
  assert.equal(h.run('state.match.flipped.length'), 0);
  assert.equal(h.run('state.match.busy'), false);
  assert.equal(h.run('state.match.reviewMismatch'), false);
});
