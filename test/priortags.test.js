const test = require('node:test');
const assert = require('node:assert');
const PT = require('../src/common/priortags');

const lines = [
  '**RUL nodule**: compare size, was 6 mm to 8 mm [P1 1/5/2024, P2 3/14/2025]',
  '**Liver lesion**: confirm stable [P2 3/14/2025]',
  '**Adrenal nodule**: check washout [P1 1/5/2024]',
  '**Lines and tubes**: note any new devices',
];

test('reads which priors each checklist line came from', () => {
  assert.deepStrictEqual(PT.priorsOf(lines[0]), [1, 2]);
  assert.deepStrictEqual(PT.priorsOf(lines[1]), [2]);
  assert.deepStrictEqual(PT.priorsOf(lines[3]), []);
  assert.deepStrictEqual(PT.priorsOf('see P3 in the text, no tag'), []);
  assert.deepStrictEqual(PT.priorsOf('**X**: y [P2]'), [2]);
});

test('lists every prior once, in order, with its date', () => {
  assert.deepStrictEqual(PT.priorList(lines), [{ n: 1, date: '1/5/2024' }, { n: 2, date: '3/14/2025' }]);
  assert.deepStrictEqual(PT.priorList(['a [P2]', 'b [P2 3/14/2025]', 'c [P10 2/2/2022]']), [{ n: 2, date: '3/14/2025' }, { n: 10, date: '2/2/2022' }]);
  assert.deepStrictEqual(PT.priorList(['no tags here']), []);
});

test('a filter shows its own prior\'s lines, and lines with no source always', () => {
  assert.deepStrictEqual(lines.map((l) => PT.shows(l, 0)), [true, true, true, true]);
  assert.deepStrictEqual(lines.map((l) => PT.shows(l, 1)), [true, false, true, true]);
  assert.deepStrictEqual(lines.map((l) => PT.shows(l, 2)), [true, true, false, true]);
  assert.strictEqual(PT.shows('**X**: y [P12 1/1/2020]', 1), false);
});

test('each prior\'s modality, from its exam title', () => {
  const m = PT.modality;
  assert.strictEqual(m('CT CHEST WITH CONTRAST'), 'CT');
  assert.strictEqual(m('CTA CHEST PE PROTOCOL'), 'CT');
  assert.strictEqual(m('PET/CT SKULL BASE TO THIGH'), 'PET');
  assert.strictEqual(m('NM PET-CT FDG'), 'PET');
  assert.strictEqual(m('MRI ABDOMEN W WO CONTRAST'), 'MRI');
  assert.strictEqual(m('MR LIVER'), 'MRI');
  assert.strictEqual(m('MRCP'), 'MRI');
  assert.strictEqual(m('US ABDOMEN COMPLETE'), 'US');
  assert.strictEqual(m('XR CHEST 2 VIEWS'), 'XR');
  assert.strictEqual(m('Chest x-ray PA and lateral'), 'XR');
  assert.strictEqual(m('NM BONE SCAN WHOLE BODY'), 'NM');
  assert.strictEqual(m('MAMMO SCREENING BILATERAL'), 'Mammo');
  assert.strictEqual(m('Oncology follow-up'), '');
  assert.strictEqual(m(''), '');
});

test('a filter chip names the prior, its modality and its date', () => {
  const known = [{ n: 1, date: '3/14/2025', title: 'PET/CT SKULL BASE TO THIGH' }, { n: 2, date: '1/5/2024', title: 'CT CHEST WITH CONTRAST' }];
  assert.strictEqual(PT.chipLabel({ n: 1, date: '3/14/2025' }, known), 'P1 PET 3/14/2025');
  assert.strictEqual(PT.chipLabel({ n: 2, date: '' }, known), 'P2 CT 1/5/2024');
  assert.strictEqual(PT.chipLabel({ n: 3, date: '2/2/2022' }, known), 'P3 2/2/2022');
  assert.strictEqual(PT.chipLabel({ n: 1, date: '' }), 'P1');
});

test('each line\'s priority and organ system label, in any reasonable spelling', () => {
  assert.deepStrictEqual(PT.parse('{high; Lungs} **RUL nodule**: compare [P1 3/14/2025]'), { pri: 'high', sys: 'Lungs', text: '**RUL nodule**: compare [P1 3/14/2025]' });
  assert.strictEqual(PT.parse('{Medium; liver} **Lesion**: x').sys, 'Liver');
  assert.strictEqual(PT.parse('{moderate; GI} **Wall thickening**: x').pri, 'medium');
  assert.strictEqual(PT.parse('{low; colon} x').sys, 'Bowel');
  assert.strictEqual(PT.parse('{high; mediastinal and hilar lymph nodes} x').sys, 'Lymph nodes');
  assert.strictEqual(PT.parse('{low; mediastinum} x').sys, 'Mediastinum');
  assert.strictEqual(PT.parse('{high; retroperitoneal nodes} x').sys, 'Lymph nodes');
  assert.strictEqual(PT.parse('{low; Something odd} x').sys, 'Other');
  assert.deepStrictEqual(PT.parse('**No label**: still fine [P2]'), { pri: '', sys: '', text: '**No label**: still fine [P2]' });
  assert.strictEqual(PT.plain('{high; Lungs} **RUL nodule**: compare [P1 3/14/2025]'), 'RUL nodule: compare [P1 3/14/2025]');
});

test('filters by prior, modality, system and priority; unlabelled lines are never hidden', () => {
  const known = [{ n: 1, date: '3/14/2025', title: 'PET/CT SKULL BASE TO THIGH' }, { n: 2, date: '1/5/2024', title: 'CT CHEST WITH CONTRAST' }];
  const L = [
    '{high; Lungs} **RUL nodule**: grew [P1 3/14/2025, P2 1/5/2024]',
    '{medium; Lymph nodes} **Hilar node**: FDG avid [P1 3/14/2025]',
    '{low; Liver} **Cyst**: stable [P2 1/5/2024]',
    '**Lines**: note devices',
  ];
  const shown = (f) => L.map((l, i) => (PT.passes(l, f, known) ? i : -1)).filter((i) => i >= 0);
  assert.deepStrictEqual(PT.modalitiesOf(L[0], known), ['PET', 'CT']);
  assert.deepStrictEqual(shown({}), [0, 1, 2, 3]);
  assert.deepStrictEqual(shown({ mod: 'PET' }), [0, 1, 3]);
  assert.deepStrictEqual(shown({ mod: 'CT' }), [0, 2, 3]);
  assert.deepStrictEqual(shown({ sys: 'Liver' }), [2, 3]);
  assert.deepStrictEqual(shown({ pri: 'high' }), [0, 3]);
  assert.deepStrictEqual(shown({ p: 2, pri: 'low' }), [2, 3]);
});
