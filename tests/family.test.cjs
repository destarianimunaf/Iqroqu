const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const assert = require('node:assert/strict');
const { root, loadApp } = require('./helpers/load-app.cjs');

const storage = new Map([['iqro-ceria-music', 'off'], ['iqro-ceria-xp', '40']]);
const session = new Map();
const nodes = new Map();
function node(id) {
  if (!nodes.has(id)) nodes.set(id, {
    innerHTML: '', dataset: {}, handlers: {},
    classList: { toggle() {}, add() {}, remove() {} },
    style: { setProperty() {} },
    setAttribute() {}, removeAttribute() {},
    addEventListener(event, callback) { this.handlers[event] = callback; },
    querySelectorAll() { return []; },
    querySelector() { return node(id + '-child'); }
  });
  return nodes.get(id);
}
const store = (map) => ({
  getItem: (key) => map.get(key) ?? null,
  setItem: (key, value) => map.set(key, String(value)),
  removeItem: (key) => map.delete(key),
});
const context = vm.createContext({
  Date, console, setTimeout, clearTimeout, setInterval, clearInterval, Math, JSON,
  window: { scrollTo() {}, innerWidth: 1024, innerHeight: 768 },
  document: { getElementById: node, querySelectorAll() { return []; }, addEventListener() {} },
  localStorage: store(storage),
  sessionStorage: store(session),
});
loadApp(context, { firebase: false });
const run = (code) => vm.runInContext(code, context);

test('first launch asks the parent to set up the family, without Firebase config', () => {
  assert.equal(run('state.view'), 'family-start');
  assert.equal(run('cloudConfigured()'), false);
  assert.match(node('app').innerHTML, /Coba dulu tanpa akun/);
  assert.match(node('app').innerHTML, /privacy\.html/);
  assert.doesNotMatch(node('app').innerHTML, /Masuk dengan Google/);
});

test('with the Firebase config, first launch offers Google sign-in', () => {
  const configured = vm.createContext({
    Date, console, setTimeout, clearTimeout, setInterval, clearInterval, Math, JSON,
    window: { scrollTo() {}, innerWidth: 1024, innerHeight: 768 },
    document: { getElementById: (id) => node('configured-' + id), querySelectorAll() { return []; }, addEventListener() {} },
    localStorage: store(new Map()),
    sessionStorage: store(new Map()),
  });
  loadApp(configured);
  assert.equal(vm.runInContext('cloudConfigured()', configured), true);
  assert.equal(vm.runInContext('FIREBASE_CONFIG.projectId', configured), 'iqroquid');
  assert.match(node('configured-app').innerHTML, /Masuk dengan Google/);
});

test('the first child keeps existing progress and is greeted by name', () => {
  const child = run('addChild({ name: "  Aisyah   Putri  ", age: "6-8", avatar: 1 })');
  assert.equal(child.name, 'Aisyah Putri');
  assert.equal(run('loadFamily().activeId'), child.id);
  assert.equal(storage.get('iqro-ceria-xp'), '40');
  run('state.view = familyStartView(); render()');
  assert.equal(run('state.view'), 'dashboard');
  assert.match(node('app').innerHTML, /Selamat datang,<\/span><br><span[^>]*>Aisyah Putri!/);
});

test('switching children swaps progress and keeps each child separate', () => {
  const umar = run('addChild({ name: "Umar", age: "3-5", avatar: 0 })');
  const aisyah = run('loadFamily().activeId');
  run(`switchChild("${umar.id}")`);
  assert.equal(storage.get('iqro-ceria-xp'), undefined);
  assert.equal(storage.get('iqroqu-age-v1'), '3-5');
  storage.set('iqro-ceria-xp', '15');
  run(`switchChild("${aisyah}")`);
  assert.equal(storage.get('iqro-ceria-xp'), '40');
  const stats = run(`childStats(loadFamily().profiles.find((c) => c.id === "${umar.id}"))`);
  assert.equal(stats.xp, 15);
});

test('names are escaped before they reach the screen', () => {
  run('addChild({ name: "<b>x</b>", age: "6-8", avatar: 2 }); state.view = "profiles"; render()');
  assert.doesNotMatch(node('app').innerHTML, /<b>x<\/b>/);
  assert.match(node('app').innerHTML, /&lt;b&gt;x&lt;\/b&gt;/);
});

test('the parent area stays behind the parent gate', () => {
  run('parentUnlockedAt = 0; state.view = "parent"; render()');
  assert.equal(run('state.view'), 'gate');
  const q = run('state.gate.question');
  assert.equal(q.choices.length, 3);
  assert.ok(q.choices.includes(q.answer));
  run('parentUnlockedAt = Date.now(); state.view = "parent"; render()');
  assert.equal(run('state.view'), 'parent');
  assert.match(node('app').innerHTML, /Perjalanan anak-anak/);
});

test('parent controls ask the gate again once it expires', () => {
  run('parentUnlockedAt = Date.now(); state.view = "parent"; render()');
  run('parentUnlockedAt = 0');
  node('parentAddChild').handlers.click();
  assert.equal(run('state.view'), 'gate');
  run('parentUnlockedAt = Date.now(); state.view = "parent"; render()');
  node('parentSettings').handlers.click();
  assert.equal(run('state.view'), 'pengaturan');
});

test('with several children, play waits until this launch picks a player', () => {
  session.delete('iqroqu-child-picked');
  run('state.view = "lesson"; render()');
  assert.equal(run('state.view'), 'profiles');
  run('switchChild(loadFamily().profiles[0].id); state.view = "dashboard"; render()');
  assert.equal(run('state.view'), 'dashboard');
});

test('merging devices keeps the newer child copy and honours removals', () => {
  const merged = run(`mergeFamilies(
    { profiles: [{ id: "a", name: "Old", updatedAt: 1 }, { id: "b", name: "Gone", updatedAt: 5 }], removed: [], activeId: "a" },
    { profiles: [{ id: "a", name: "New", updatedAt: 2 }, { id: "c", name: "Other", updatedAt: 1 }], removed: ["b"] })`);
  assert.equal(merged.profiles.map((c) => c.name).sort().join(','), 'New,Other');
  assert.equal(merged.activeId, 'a');
});

test('Firebase config lives in one file and the privacy page ships with the app', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.equal((html.match(/firebase-config\.js/g) || []).length, 1);
  assert.match(fs.readFileSync(path.join(root, 'privacy.html'), 'utf8'), /Kebijakan Privasi IqroQu/);
  assert.match(fs.readFileSync(path.join(root, 'scripts/build_app.mjs'), 'utf8'), /privacy\.html/);
});
