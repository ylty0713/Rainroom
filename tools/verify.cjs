'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const base = path.join(__dirname, '..', 'wallpaper');
const read = file => fs.readFileSync(path.join(base, file), 'utf8');
const manifest = JSON.parse(read('project.json'));
const { properties, localization } = manifest.general;
const options = vm.runInNewContext(read('options.js') + '\nJSON.stringify(controls)', {}, { timeout: 1000 });
const controls = JSON.parse(options);

assert.equal(manifest.type, 'web');
assert(!manifest.workshopid, 'Use a portable project without a publishing account');
assert.equal(properties.language.value, 'en');
assert.equal(properties.language.index, 0);
assert.equal(properties.actor.value, 'reader');
assert.deepEqual(properties.actor.options.map(o => o.value), ['reader', 'dva']);
assert.deepEqual(Object.keys(properties).sort(), Object.keys(controls).sort());
for (const [key, spec] of Object.entries(properties)) {
  const ui = controls[key];
  for (const field of ['type', 'value', 'min', 'max']) assert.equal(ui[field], spec[field], key);
  if (spec.type === 'file') assert.equal(spec.value, '', key);
  if (spec.type === 'combo') {
    assert.deepEqual(ui.options.map(o => o.value), spec.options.map(o => o.value), key);
  }
  for (const lang of ['en-us', 'zh-chs']) {
    const strings = localization[lang];
    assert(strings[spec.text], key);
    for (const choice of spec.options || []) assert(strings[choice.label], choice.label);
  }
}
const assets = new Set(fs.readdirSync(path.join(base, 'assets')));
for (const id of ['d', 'p']) {
  for (const suffix of ['city','lit','dark','frame','frame-off','left','right','drape']) {
    assert(assets.has(id + '-' + suffix + '.png'), id + '-' + suffix);
  }
  for (const actor of ['reader','dva','empty']) {
    for (const lamp of ['', '-off']) {
      const file = id + '-' + actor + lamp + '.png';
      const data = fs.readFileSync(path.join(base, 'assets', file));
      assert.deepEqual([data.readUInt32BE(16), data.readUInt32BE(20)],
        id === 'd' ? [2560,1440] : [1170,2532], file);
    }
  }
  for (const panel of ['poster', 'codex']) assert(assets.has('light-' + id + '-' + panel + '.png'));
}
for (const image of ['ads.png','print.png','optical-sheet.jpg']) assert(assets.has(image));
assert(fs.existsSync(path.join(base, manifest.preview)));
for (const [,script] of read(manifest.file).matchAll(/<script src="([^"]+)"/g)) {
  new vm.Script(read(script), { filename: script });
}
console.log('Verified both actors, lighting, portrait and landscape passes, and ' +
  Object.keys(properties).length + ' bilingual controls.');
