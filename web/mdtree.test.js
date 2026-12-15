// node web/mdtree.test.js
const assert = require('assert');
const { parse, serialize } = require('./mdtree.js');

const shape = (n) => [n.text, n.color || null, !!n.fold, n.children.map(shape)];

const src = `---
title: demo
---

# Проект <!-- color: #e15759 -->

Абзац под корнем

## Цели <!-- markmap: fold -->

- **Первая** цель
  - подцель
    продолжение строки
- Вторая <!-- color: #4e79a7 -->
  \`\`\`js
  - не пункт
  \`\`\`

## Риски

1. Сроки
2. Бюджет
`;

const t = parse(src);
assert.strictEqual(t.text, 'Проект');
assert.strictEqual(t.color, '#e15759');
assert.strictEqual(t.front, '---\ntitle: demo\n---');
assert.deepStrictEqual(t.children.map((c) => c.text), ['Абзац под корнем', 'Цели', 'Риски']);
const goals = t.children[1];
assert.strictEqual(goals.fold, true);
assert.strictEqual(goals.children[0].children[0].text, 'подцель\nпродолжение строки');
assert.strictEqual(goals.children[1].color, '#4e79a7');
assert.ok(goals.children[1].text.includes('- не пункт'), 'код внутри fence не стал пунктом');
assert.deepStrictEqual(t.children[2].children.map((c) => c.text), ['Сроки', 'Бюджет']);

// круговой прогон: структура сохраняется, сериализация идемпотентна
const md1 = serialize(t);
assert.deepStrictEqual(shape(parse(md1)), shape(t));
assert.strictEqual(serialize(parse(md1)), md1);

// пункт списка после подзаголовка должен остаться соседом, а не уйти внутрь подзаголовка
const r = parse('# A\n\n## B\n');
r.children.push({ text: 'C', kind: 'li', children: [] });
assert.deepStrictEqual(shape(parse(serialize(r))), shape(r));

// несколько корней -> виртуальный корень; пустой ввод не падает
const v = parse('- a\n- b\n');
assert.ok(v.virtual);
assert.deepStrictEqual(shape(parse(serialize(v))), shape(v));
assert.strictEqual(parse('').children.length, 0);

// глубже 6 уровней заголовков -> списки, структура не теряется
let deep = { text: 'r', kind: 'h', children: [] }, cur = deep;
for (let i = 0; i < 8; i++) { const c = { text: 'n' + i, kind: 'h', children: [] }; cur.children.push(c); cur = c; }
assert.deepStrictEqual(shape(parse(serialize(deep))), shape(deep));

// список под узлом: под заголовком, под пунктом, у вложенного пункта, у виртуального корня
const nt = parse(`# Корень

## Цели <!-- notes: fold -->
> - срок: май
> - бюджет **10**

- Пункт
  > - заметка
  - Вложенный
    > - глубже
`);
const goals2 = nt.children[0];
assert.deepStrictEqual(goals2.notes, ['срок: май', 'бюджет **10**']);
assert.strictEqual(goals2.notesFold, true);
assert.deepStrictEqual(goals2.children.map((c) => c.text), ['Пункт']);
assert.deepStrictEqual(goals2.children[0].notes, ['заметка']);
assert.deepStrictEqual(goals2.children[0].children[0].notes, ['глубже']);
const nshape = (n) => [n.text, n.notes || null, !!n.notesFold, n.children.map(nshape)];
const nmd = serialize(nt);
assert.deepStrictEqual(nshape(parse(nmd)), nshape(nt));
assert.strictEqual(serialize(parse(nmd)), nmd);
const vr = { text: '', kind: 'h', virtual: true, notes: ['n'], children: [{ text: 'a', kind: 'li', children: [] }] };
assert.deepStrictEqual(nshape(parse(serialize(vr))), nshape(vr));
// абзац со списком становится пунктом, список не теряется
const pr = parse('# A\n\nабзац\n');
pr.children[0].notes = ['x'];
assert.deepStrictEqual(nshape(parse(serialize(pr))), nshape(pr));

// заметка «> текст» отдельно от списка «> - пункт», порядок в файле: заметка, потом список; флажок — часть текста
const nb = parse('# A\n\n## B\n> строка 1\n> - пункт\n> строка 2\n\n- [x] сделано\n  > под пунктом\n');
const b = nb.children[0];
assert.strictEqual(b.note, 'строка 1\nстрока 2');
assert.deepStrictEqual(b.notes, ['пункт']);
assert.strictEqual(b.children[0].text, '[x] сделано');
assert.strictEqual(b.children[0].note, 'под пунктом');
const nbmd = serialize(nb);
assert.ok(nbmd.includes('## B\n> строка 1\n> строка 2\n> - пункт\n'), nbmd);
assert.strictEqual(serialize(parse(nbmd)), nbmd);
assert.strictEqual(parse('> только заметка\n\n- a\n').note, 'только заметка');   // у виртуального корня

// нумерованные списки (CommonMark): номер первого пункта сохраняется, вложенное — под колонкой текста
const ol = parse('# A\n\n3. три\n4. четыре\n   - вложенный\n   > 1. заметка\n   > 2. ещё\n- B\n  1) раз\n');
assert.strictEqual(ol.ol, 3);
assert.deepStrictEqual(ol.children.map((c) => c.text), ['три', 'четыре', 'B']);
assert.strictEqual(ol.children[1].notesOl, 1);
assert.strictEqual(ol.children[2].ol, 1);
const olmd = serialize(ol);
assert.ok(olmd.includes('3. три\n4. четыре\n   > 1. заметка\n   > 2. ещё\n   - вложенный\n5. B\n   1. раз\n'), olmd);
assert.strictEqual(serialize(parse(olmd)), olmd);
const ten = { text: 'A', kind: 'h', ol: 9, children: [{ text: 'девять', kind: 'li', children: [] },
  { text: 'десять', kind: 'li', children: [{ text: 'x', kind: 'li', children: [] }] }] };
assert.ok(serialize(ten).includes('9. девять\n10. десять\n    - x\n'), serialize(ten));
assert.ok(serialize(parse('# A\n\n- a\n  - b\n')).includes('- a\n  - b\n'), 'маркированный — как раньше');

const forestMd = '# First <!-- markmap: radial -->\n\n- A\n  - Nested\n- B\n\n# Second <!-- markmap: radial -->\n\n- C\n';
const forest = parse(forestMd);
assert.deepStrictEqual(forest.children.map((n) => [n.text, n.radial, n.children.map((c) => c.text)]),
  [['First', true, ['A', 'B']], ['Second', true, ['C']]]);
assert.strictEqual(serialize(forest), forestMd);
assert.strictEqual(parse('# Solo <!-- markmap: radial -->').radial, true);

const radialMarker = '<!-- markmap: radial -->';
const bearingMarker = (value) => `<!-- markmap: bearing: ${value} -->`;
for (const bearing of [1, 2, 3]) {
  const canonical = `# A ${radialMarker} ${bearingMarker(bearing)}\n`;
  const headed = parse(`# A ${bearingMarker(bearing)} ${radialMarker}\n`);
  assert.strictEqual(headed.text, 'A');
  assert.strictEqual(headed.radial, true);
  assert.strictEqual(headed.bearing, bearing);
  assert.strictEqual(serialize(headed), canonical);
  assert.strictEqual(parse(canonical).bearing, bearing);
}

const legacyRadial = `# A ${radialMarker}\n`;
for (const bearing of [0, 4, -1, '1.5', '01', '12']) {
  const unsupported = parse(`# A ${bearingMarker(bearing)} ${radialMarker}\n`);
  assert.strictEqual(unsupported.bearing, undefined);
  assert.strictEqual(unsupported.text, `A ${bearingMarker(bearing)}`);
  assert.strictEqual(serialize(unsupported), `# A ${bearingMarker(bearing)} ${radialMarker}\n`);
}
for (const bearing of [0, 4, -1, 1.5, '1']) {
  assert.strictEqual(serialize({ ...parse(legacyRadial), bearing }), legacyRadial);
}
const plainHeading = `# A ${bearingMarker(1)}\n`;
assert.strictEqual(parse(plainHeading).text, `A ${bearingMarker(1)}`);
assert.strictEqual(serialize(parse(plainHeading)), plainHeading);
assert.strictEqual(serialize({ ...parse('# A\n'), bearing: 1 }), '# A\n');
for (const [prefix, kind] of [['- ', 'li'], ['', 'p']]) {
  const text = `A ${radialMarker} ${bearingMarker(2)}`;
  const md = `# Root\n\n${prefix}${text}\n`;
  const child = parse(md).children[0];
  assert.strictEqual(child.kind, kind);
  assert.strictEqual(child.bearing, undefined);
  assert.strictEqual(child.text, text);
  assert.strictEqual(serialize(parse(md)), md);
}

const bushesMd = '# Example <!-- markmap: radial -->\n\n- P <!-- markmap: bush: 0 -->\n  - Nested\n- Q <!-- markmap: bush: 0 -->\n- R <!-- markmap: bush: 3 -->\n';
const grouped = parse(bushesMd);
assert.deepStrictEqual(grouped.children.map((n) => [n.text, n.bush]), [['P', 0], ['Q', 0], ['R', 3]]);
assert.strictEqual(grouped.children[0].children[0].text, 'Nested');
assert.strictEqual(serialize(grouped), bushesMd);
assert.strictEqual(parse('# Root\n- A <!-- markmap: bush: 4 -->').children[0].bush, undefined);

console.log('mdtree: ok');
