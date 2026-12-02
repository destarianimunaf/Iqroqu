const { test } = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const { loadApp } = require("./helpers/load-app.cjs");

function app() {
  const nodes = new Map(),
    storage = new Map(),
    clocks = new Map();
  let clockId = 0;
  function node(id) {
    if (!nodes.has(id))
      nodes.set(id, {
        innerHTML: "",
        textContent: "",
        dataset: {},
        style: { setProperty() {} },
        classList: { toggle() {}, add() {}, remove() {} },
        style: { setProperty() {} },
        setAttribute() {},
        removeAttribute() {},
        addEventListener() {},
        querySelectorAll: () => [],
        querySelector: () => node(id + "-child"),
      });
    return nodes.get(id);
  }
  const document = {
    getElementById: node,
    querySelectorAll: () => [],
    addEventListener() {},
    hidden: false,
  };
  const context = vm.createContext({
    console,
    document,
    setTimeout,
    clearTimeout,
    setInterval(fn) {
      clocks.set(++clockId, fn);
      return clockId;
    },
    clearInterval(id) {
      clocks.delete(id);
    },
    window: { innerWidth: 390, innerHeight: 844, scrollTo() {} },
    localStorage: {
      getItem: (key) => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, String(value)),
    },
  });
  loadApp(context);
  return {
    run: (code) => vm.runInContext(code, context),
    storage,
    clocks,
    document,
  };
}

test("the race adds three original children without replacing Raqi or learning progress", () => {
  const { run, storage } = app();
  run('state.view="dashboard";openRace()');
  assert.equal(run("IMG_MASCOT"), "assets/images/mascot.webp");
  assert.equal(run("RACE_FRIENDS.length"), 3);
  assert.equal(run("state.race.returnTo"), "dashboard");
  assert.equal(run("state.race.phase"), "ready");
  assert.equal(run("root.innerHTML.includes('Pilih teman lari')"), true);
  assert.equal(storage.has("iqro-ceria-progress-v2"), false);
});

test("timed jumps collect letters, win the race, and reward improvements only once", () => {
  const { run, storage, clocks } = app();
  run("openRace();state.race.character=1;beginRace()");
  assert.equal(clocks.size, 1);
  assert.equal(run("state.race.racers[0].friend"), 1);
  run(`for(let i=0;i<500 && state.race.phase==='running';i++) {
    const gate=state.race.gates.find(g=>g.collected===null);
    if(gate && gate.at-state.race.racers[0].distance<2) jumpRace();
    advanceRace(100);
  }`);
  assert.equal(run("state.race.phase"), "finished");
  assert.equal(run("state.race.stars"), 4);
  assert.equal(run("state.race.place"), 1);
  assert.equal(run("getXP()"), 12);
  run("advanceRace(100);render()");
  assert.equal(clocks.size, 0);
  assert.equal(run("getXP()"), 12);
  assert.equal(run("root.innerHTML.includes('Dengarkan lagi hurufnya')"), true);
  assert.equal(storage.has("iqro-ceria-progress-v2"), false);
  run(`beginRace();for(let i=0;i<500 && state.race.phase==='running';i++) {
    const gate=state.race.gates.find(g=>g.collected===null);
    if(gate && gate.at-state.race.racers[0].distance<2) jumpRace();
    advanceRace(100);
  }`);
  assert.equal(run("getXP()"), 12, "replaying cannot farm XP");
});

test("missed hurdles slow the player but still allow finishing and retrying", () => {
  const { run } = app();
  run("openRace();beginRace();for(let i=0;i<500;i++) advanceRace(100)");
  assert.equal(run("state.race.phase"), "finished");
  assert.equal(run("state.race.stars"), 0);
  assert.equal(run("state.race.place"), 3);
  assert.equal(run("getXP()"), 0);
  assert.equal(run("jumpRace()"), false);
});

test("pause, hidden tabs, repeated taps and navigation cannot advance an abandoned race", () => {
  const { run, clocks, document } = app();
  run("openRace();beginRace();advanceRace(100)");
  assert.equal(run("jumpRace()"), true);
  const jumpEnd = run("state.race.jumpUntil");
  assert.equal(run("jumpRace()"), false);
  assert.equal(run("state.race.jumpUntil"), jumpEnd);
  run("pauseRace()");
  assert.equal(clocks.size, 0);
  const elapsed = run("state.race.elapsed");
  run("advanceRace(10000)");
  assert.equal(run("state.race.elapsed"), elapsed);
  run("resumeRace()");
  assert.equal(clocks.size, 1);
  assert.equal(run("state.race.jumpUntil"), jumpEnd);
  document.hidden = true;
  [...clocks.values()][0]();
  assert.equal(run("state.race.phase"), "paused");
  assert.equal(run("state.race.elapsed"), elapsed);
  document.hidden = false;
  run('resumeRace();state.view="dashboard";render();advanceRace(100)');
  assert.equal(clocks.size, 0);
  assert.equal(run("state.race.elapsed"), elapsed);
});
