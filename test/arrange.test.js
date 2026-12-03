const test = require('node:test');
const assert = require('node:assert');
const M = require('../src/common/menu');

const menu = () => ({ categories: [
  { id: 'pacs', name: 'PACS', items: [
    { name: 'Window', items: [{ name: 'Lung', action: 'helper:lib:PACS_WL_Lung' }, { name: 'Bone', action: 'helper:lib:PACS_WL_Bone' }] },
    { name: 'Insert priors', action: 'helper:lib:PACS_Insert_Priors' },
    { name: 'Image', items: [{ name: 'Invert', action: 'helper:lib:PACS_Invert' }] },
  ] },
  { id: 'apps', name: 'Apps', items: [{ name: 'Epic', action: 'helper:lib:ActivateEPIC' }] },
] });

test('every ring and smaller ring is a place to move to', () => {
  assert.deepStrictEqual(M.destinations(menu()).map((d) => d.label), ['PACS', 'PACS > Window', 'PACS > Image', 'Apps']);
});

test('move a direction to another ring, and to a smaller ring of another ring', () => {
  const m = menu();
  let r = M.relocate(m, { ci: 0, path: [], i: 1 }, { ci: 1, path: [] });
  assert.ok(r.ok);
  assert.deepStrictEqual(m.categories[1].items.map((x) => x.name), ['Epic', 'Insert priors']);
  assert.deepStrictEqual(m.categories[0].items.map((x) => x.name), ['Window', 'Image']);
  assert.deepStrictEqual(r.at, { ci: 1, path: [], i: 1 });
  // A smaller ring after the moved one shifts: the landing place says where it is now.
  r = M.relocate(m, { ci: 0, path: [0], i: 0 }, { ci: 0, path: [1] });
  assert.ok(r.ok);
  assert.deepStrictEqual(m.categories[0].items[1].items.map((x) => x.name), ['Invert', 'Lung']);
  assert.deepStrictEqual(r.at, { ci: 0, path: [1], i: 1 });
});

test('moving a whole smaller ring; moving one up a level shifts the place it lands', () => {
  const m = menu();
  let r = M.relocate(m, { ci: 0, path: [], i: 2 }, { ci: 1, path: [] });
  assert.ok(r.ok);
  assert.strictEqual(m.categories[1].items[1].name, 'Image');
  r = M.relocate(m, { ci: 0, path: [], i: 0 }, { ci: 0, path: [0] });
  assert.match(r.error, /inside itself/);
});

test('copy leaves the original; refused moves say why', () => {
  const m = menu();
  const r = M.relocate(m, { ci: 1, path: [], i: 0 }, { ci: 0, path: [2] }, true);
  assert.ok(r.ok);
  assert.strictEqual(m.categories[1].items.length, 1);
  assert.deepStrictEqual(m.categories[0].items[2].items.map((x) => x.name), ['Invert', 'Epic']);
  m.categories[0].items[2].items[1].name = 'Changed';
  assert.strictEqual(m.categories[1].items[0].name, 'Epic', 'a copy, not the same object');
  assert.match(M.relocate(m, { ci: 1, path: [], i: 0 }, { ci: 0, path: [] }).error, /at least one/);
  assert.match(M.relocate(m, { ci: 0, path: [], i: 1 }, { ci: 0, path: [] }).error, /already there/);
  const full = menu();
  for (let k = 0; k < 7; k++) full.categories[1].items.push({ name: 'x' + k, action: 'url:https://a' });
  assert.match(M.relocate(full, { ci: 0, path: [], i: 1 }, { ci: 1, path: [] }).error, /full/);
});

test('hidden directions are left off the ring but kept in the menu', () => {
  const m = menu();
  m.categories[0].items[1].hidden = true;
  m.categories[0].items[2].items[0].hidden = true; // its smaller ring is then empty
  m.categories[1].items[0].hidden = true; // the whole Apps ring is then empty
  const v = M.visible(m);
  assert.deepStrictEqual(v.categories.map((c) => c.name), ['PACS']);
  assert.deepStrictEqual(v.categories[0].items.map((x) => x.name), ['Window']);
  assert.strictEqual(m.categories[0].items.length, 3, 'the saved menu is untouched');
  assert.ok(M.validateMenu(m).ok);
});
