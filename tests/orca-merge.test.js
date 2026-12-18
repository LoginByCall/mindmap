const { test } = require('node:test');
const assert = require('node:assert/strict');
const { mergeOrcaText } = require('../web/orca-merge');

const cases = [
  ['all unchanged', 'a\r\n', 'a\r\n', 'a\r\n', 'a\r\n'],
  ['one changed', 'a\n', 'b', 'a\n', 'b'],
  ['identical changed text', 'a\n', 'b\r\n', 'b\r\n', 'b\r\n'],
  ['identical inserts with ambiguous placement', 'a\n', 'a\na\n', 'a\na\n', 'a\na\n'],
  ['different inserts into empty base', '', 'a\n', 'b\n', null],
  ['different inserts at the same boundary', 'a\nb\n', 'a\nx\nb\n', 'a\ny\nb\n', null],
  ['inserts on separate boundaries', 'a\n', 'x\na\n', 'a\ny\n', 'x\na\ny\n'],
  ['insertion before replacement', 'a\nb\n', 'a\nx\nb\n', 'a\nB\n', 'a\nx\nB\n'],
  ['insertion after replacement', 'a\nb\n', 'a\nx\nb\n', 'A\nb\n', 'A\nx\nb\n'],
  ['insertion inside replacement', 'a\nb\nc\nd\n', 'a\nb\nx\nc\nd\n', 'a\nB\nC\nd\n', null],
  ['adjacent lines edited', 'a\nb\n', 'A\nb\n', 'a\nB\n', 'A\nB\n'],
  ['separate edits to the same line', 'first second\n', 'First second\n', 'first Second\n', null],
  ['deletion and adjacent replacement', 'a\nb\nc\n', 'a\nc\n', 'a\nb\nC\n', 'a\nC\n'],
  ['deletion overlapping replacement', 'a\nb\nc\n', 'a\nc\n', 'a\nB\nc\n', null],
  ['append at end of deleted line', 'a\nb\n', 'a\nb\nc\n', 'a\n', 'a\nc\n'],
  ['append to an unterminated edited line', 'a', 'a\nb', 'A', null],
  ['newline removal would join an appended line', 'a\n', 'a\nb\n', 'A', null],
  ['exact mixed line endings and no final newline', 'a\r\n  b\nc', 'A\r\n  b\nc', 'a\r\n  b\nC  ', 'A\r\n  b\nC  '],
  ['boundary would synthesize CRLF', 'a\nb\n', 'a\rb\n', 'a\n\nb\n', null],
  ['ambiguous deletion of a repeated line', 'a\na\nb\n', 'a\nb\n', 'A\na\nb\n', null],
  ['ambiguous insertion of a repeated line', 'a\nb\n', 'a\na\nb\n', 'A\nb\n', null],
];

for (const [name, base, outside, local, expected] of cases) {
  test(name, () => {
    assert.equal(mergeOrcaText(base, outside, local), expected);
    assert.equal(mergeOrcaText(base, local, outside), expected);
  });
}

test('separated bush marker edits merge with exact external append', () => {
  const base = '# Map\r\n- One\r\n\t- Untouched  \r\n- Two\r\n';
  const local = '# Map\r\n- One <!-- markmap: bush: 1 -->\r\n\t- Untouched  \r\n- Two <!-- markmap: bush: 2 -->\r\n';
  const append = '\r\n- External 🌿  ';
  assert.equal(mergeOrcaText(base, base + append, local), local + append);
});
