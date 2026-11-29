const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

function setup({ saved, unavailable = false, storageBlocked = false } = {}) {
  const values = new Map(saved ? [['iqroqu-effects-v1', saved]] : []);
  const tones = [], gains = [], listeners = [];
  let contextRequests = 0, resumes = 0;
  const parameter = () => ({
    points: [],
    setValueAtTime(value, time) { this.points.push([value, time]); },
    linearRampToValueAtTime(value, time) { this.points.push([value, time]); },
    exponentialRampToValueAtTime(value, time) { this.points.push([value, time]); },
  });
  const node = () => ({ connect() {}, disconnect() { this.disconnected = true; } });
  const audio = {
    currentTime: 0, state: 'suspended', destination: {},
    resume() { resumes++; this.state = 'running'; return Promise.resolve(); },
    createOscillator() {
      const tone = { ...node(), frequency: parameter(), start(time) { this.started = time; }, stop(time) { this.stopped = time; } };
      tones.push(tone); return tone;
    },
    createGain() { const gain = { ...node(), gain: parameter() }; gains.push(gain); return gain; },
  };
  const speech = () => {};
  const context = vm.createContext({
    activeSpeech: null,
    ensureCtx() { contextRequests++; return unavailable ? null : audio; },
    localStorage: {
      getItem(key) { if (storageBlocked) throw Error('blocked'); return values.get(key); },
      setItem(key, value) { if (storageBlocked) throw Error('blocked'); values.set(key, value); },
    },
    document: { addEventListener(...args) { listeners.push(args); } },
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../src/effects.js'), 'utf8'), context);
  const run = (code) => vm.runInContext(code, context);
  const click = (options = {}) => listeners[0][1]({
    isTrusted: options.trusted !== false,
    target: { closest: () => options.background ? null : { matches: () => !!options.disabled } },
  });
  return { values, audio, tones, gains, context, speech, run, click, listeners, contextRequests: () => contextRequests, resumes: () => resumes };
}

test('one delegated native click plays one short pop and releases its audio nodes', () => {
  const h = setup();
  assert.equal(h.listeners.length, 1);
  assert.equal(h.listeners[0][0], 'click');
  assert.equal(h.listeners[0][2], true);
  assert.equal(h.contextRequests(), 0, 'no audio allocation until interaction');
  h.click();
  assert.equal(h.resumes(), 1);
  assert.equal(h.tones.length, 1);
  assert.equal(h.tones[0].stopped - h.tones[0].started, 0.075);
  h.tones[0].onended();
  assert.ok(h.tones[0].disconnected && h.gains[0].disconnected);
});

test('background, disabled and scripted clicks are silent; later native activations still work', () => {
  const h = setup();
  h.click({ background: true }); h.click({ disabled: true }); h.click({ trusted: false });
  assert.equal(h.contextRequests(), 0);
  h.click();
  h.audio.currentTime += 0.1;
  h.click(); // Native keyboard clicks use the same listener as taps.
  assert.equal(h.tones.length, 2);
});

test('rapid taps do not stack sounds or prevent the next normal tap', () => {
  const h = setup();
  h.click(); h.click(); h.audio.currentTime = 0.02; h.click();
  assert.equal(h.tones.length, 1);
  h.audio.currentTime = 0.1; h.click();
  assert.equal(h.tones.length, 2);
});

test('sound mute persists separately from music and enables feedback again', () => {
  const h = setup({ saved: 'off' });
  h.click(); assert.equal(h.contextRequests(), 0);
  h.run('toggleEffects()'); assert.equal(h.values.get('iqroqu-effects-v1'), 'on');
  assert.equal(h.tones.length, 1);
  h.run('toggleEffects()'); h.audio.currentTime = 1; h.click();
  assert.equal(h.values.get('iqroqu-effects-v1'), 'off');
  assert.equal(h.tones.length, 1);
  assert.equal(h.values.size, 1, 'no progress, speech or music preference changed');
});

test('a playing lesson is left untouched and the pop is quieter', () => {
  const h = setup();
  h.context.activeSpeech = h.speech;
  h.click();
  assert.equal(h.context.activeSpeech, h.speech);
  assert.equal(h.gains[0].gain.points[1][0], 0.012);
});

test('missing Web Audio and blocked storage cannot break navigation', () => {
  const h = setup({ unavailable: true, storageBlocked: true });
  assert.doesNotThrow(() => h.click());
  assert.doesNotThrow(() => h.run('toggleEffects(); toggleEffects()'));
  assert.equal(h.tones.length, 0);
});
