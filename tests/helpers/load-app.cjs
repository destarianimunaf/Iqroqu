const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '../..');

// Use the browser's actual entry order so a missing file or dependency fails tests.
function scriptPaths() {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  return [...html.matchAll(/<script[^>]*src="([^"]+)"/g)].map(match => match[1]);
}

// `firebase: false` runs the app as if src/config/firebase-config.js were null.
function loadApp(context, { bundledAudio = true, firebase = true } = {}) {
  for (const file of scriptPaths()) {
    if (!bundledAudio && file === 'assets/audio/manifest.js') continue;
    const source = !firebase && file === 'src/config/firebase-config.js'
      ? 'const FIREBASE_CONFIG = null;'
      : fs.readFileSync(path.join(root, file), 'utf8');
    vm.runInContext(source, context, { filename: file });
  }
}

module.exports = { root, scriptPaths, loadApp };
