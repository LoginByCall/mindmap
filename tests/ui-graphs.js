const pause = (ms = 350) => new Promise((resolve) => setTimeout(resolve, ms));
const title = (text) => [...svg.querySelectorAll('.mm-t')].find((el) => el.textContent === text);
const clickTitle = (text) => title(text).dispatchEvent(new MouseEvent('click', { bubbles: true }));
const press = (key, target = document, mods = {}) => target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, ...mods }));
const context = (el) => el.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true }));
const item = (label) => [...menu.querySelectorAll('.it')].find((el) => el.firstChild.textContent === label);
const check = (pass, label) => { if (!pass) throw Error('FAIL ' + label); console.log('SMOKE ok ' + label); };

async function nameEdit(value) {
  for (let i = 0; i < 30 && !svg.querySelector('.mm-edit'); i++) await pause(100);
  const field = svg.querySelector('.mm-edit');
  if (!field) throw Error('FAIL editor did not open for ' + value);
  field.textContent = value;
  press('Enter', field);
  await pause();
}

const direction = (a, b) => (Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI + 360) % 360;
const near = (a, b) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b)) < 1;
const center = (el) => { const { x, y, width, height } = el.getBoundingClientRect(); return { x: x + width / 2, y: y + height / 2 }; };
const paths = () => [...svg.querySelectorAll('.markmap-link')].filter((el) => getComputedStyle(el).visibility !== 'hidden');

(async () => {
  try {
    await pause(800);
    mm.setOptions({ duration: 0 });
    await loadMd('# Existing\n\n- Legacy branch\n', null);
    $('addGraphBtn').click(); await nameEdit('First');
    context(svg); item('Добавить начальный узел').click(); await nameEdit('Second');
    check(title('Existing') && title('First') && title('Second') && paths().length === 1, 'separate graphs have no connecting links');

    clickTitle('Second'); press('Tab'); await nameEdit('Independent branch');
    const expected = [[0], [0, 180], [0, 120, 240], [0, 90, 180, 270]];
    for (let i = 0; i < expected.length; i++) {
      clickTitle('First'); press('Tab'); await nameEdit('Branch ' + (i + 1));
      const rays = paths().filter((p) => p.__data__.source.payload.ref.text === 'First');
      const actual = expected[i].map((_, j) => {
        const child = title('Branch ' + (j + 1));
        const ray = rays.find((p) => p.__data__.target.payload.ref.text === child?.textContent);
        return [child && direction(center(title('First')), center(child)),
          ray && direction(ray.getPointAtLength(0), ray.getPointAtLength(ray.getTotalLength()))];
      });
      check(rays.length === i + 1 && actual.every((pair, j) => pair.every((a) => a != null && near(a, expected[i][j]))),
        `branch placement and visible links at ${expected[i].join('/')} degrees (${rays.length} links, ${actual.map((pair) => pair.map(Math.round).join('/')).join(' ')} node/link)`);
    }
    context(title('First'));
    check(item('Добавить дочернюю ветку').classList.contains('dis'), 'fifth branch disabled in menu');
    const full = src.value;
    press('Tab'); press('Enter');
    clickTitle('Branch 1'); press('Enter');
    dropUris(['https://example.org/'], root.children.find((n) => n.text === 'First'));
    clickTitle('Second'); press('c', document, { ctrlKey: true });
    clickTitle('First'); press('v', document, { ctrlKey: true });
    check(!editing && src.value === full, 'fifth branch blocked by keys, paste and URL drop');
    clickTitle('Branch 1'); press('Tab'); await nameEdit('Descendant');
    check(paths().some((p) => p.__data__.source.payload.ref.text === 'Branch 1' && p.__data__.target.payload.ref.text === 'Descendant'), 'branches still accept descendants');
    press('z', document, { ctrlKey: true }); await pause();
    check(!title('Descendant') && title('First'), 'undo maintains separate graphs');
    press('y', document, { ctrlKey: true }); await pause();
    const saved = src.value;
    const calls = [], originalCall = bridge.call;
    bridge.call = async (cmd, args) => { calls.push([cmd, args]); return null; };
    await write('/tmp/map.mm'); await write('/tmp/map.mm.md');
    bridge.call = originalCall;
    const bytes = calls.find(([cmd]) => cmd === 'save')?.[1].data;
    check(calls[0][0] === 'error' && bytes && new TextDecoder().decode(formats.unb64(bytes)) === saved, 'save preserves the forest in Markdown and rejects lossy formats');
    await loadFile({ path: '/tmp/map.mm.md', name: 'map.mm.md', data: bytes }); await pause();
    check(title('Descendant') && title('Independent branch') && paths().length === 7, 'reopening retains roots, branches and descendants');
    const bounds = [...svg.querySelectorAll('.mm-t')].filter((e) => getComputedStyle(e).visibility !== 'hidden').map((e) => e.getBoundingClientRect());
    check(bounds.every((a, i) => bounds.slice(i + 1).every((b) => a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top)), 'separate graph blocks and node titles do not overlap');
    await cmds.orientation(); await pause();
    check(center(title('Branch 3')).y > center(title('First')).y && paths().length === 7, 'vertical view remains an outline with no links between graphs');
    await cmds.orientation(); await pause();
    clickTitle('Second'); press('Delete'); await pause();
    check(!title('Second') && !title('Independent branch') && title('First'), 'removing one graph does not affect the others');
    console.log('SMOKE ALL PASSED');
  } catch (e) { console.log('SMOKE ' + e.message); }
})();
