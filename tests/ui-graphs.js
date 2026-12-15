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
const node = (label) => title(label).closest('.markmap-node');
const linkTo = (label) => paths().find((p) => p.__data__.target.payload.ref.text === label);
const startOf = (p) => p.getPointAtLength(0);
const endOf = (p) => p.getPointAtLength(p.getTotalLength());
const offset = (n) => n.transform.baseVal.getItem(0).matrix;
const onUnderline = (point, n, side) => {
  const line = n.querySelector(':scope > line');
  if (!line) return false;
  const { e, f } = offset(n);
  const x = point.x - e, left = line.x1.baseVal.value, right = line.x2.baseVal.value;
  return x >= left - 0.1 && x <= right + 0.1 && Math.abs(x - (side < 0 ? left : right)) <= 2.01
    && Math.abs(point.y - (f + line.y1.baseVal.value)) < 0.1;
};
const underlinedLink = (from, to, side) => {
  const link = linkTo(to);
  return link && onUnderline(startOf(link), node(from), side) && onUnderline(endOf(link), node(to), -side);
};
const verticalEntry = (label, side) => {
  const link = linkTo(label), n = node(label), { e, f } = offset(n);
  const { x, width, height } = n.querySelector('foreignObject');
  const end = endOf(link), before = link.getPointAtLength(link.getTotalLength() - 4);
  const y = f + (side < 0 ? height.baseVal.value : 0);
  return Math.abs(end.x - (e + x.baseVal.value + width.baseVal.value / 2)) < 0.1
    && Math.abs(end.y - y) <= 2 && Math.abs(end.x - before.x) < 0.1 && (end.y - before.y) * side > 3;
};
const rightTree = (parent, ...children) => {
  const right = title(parent).getBoundingClientRect().right;
  let y = -Infinity;
  return !node(parent).querySelector('.mm-left') && children.every((label) => {
    const row = title(label).getBoundingClientRect(), next = center(title(label)).y;
    const ok = row.left > right && next > y && !node(label).querySelector('.mm-left')
      && underlinedLink(parent, label, 1);
    y = next;
    return ok;
  });
};

(async () => {
  try {
    await pause(800);
    mm.setOptions({ duration: 0 });
    await loadMd('# Legacy <!-- markmap: radial -->\n\n- East\n- West\n', null);
    await pause();
    check(near(direction(center(title('Legacy')), center(title('East'))), 0)
      && near(direction(center(title('Legacy')), center(title('West'))), 180), 'older radial maps keep their original directions');
    check(underlinedLink('Legacy', 'East', 1) && underlinedLink('Legacy', 'West', -1),
      'east and west direct links join the correct ends of the SVG underlines');
    await loadMd('# Existing\n\n- Legacy branch\n', null);
    $('addGraphBtn').click(); await nameEdit('First');
    context(svg); item('Добавить начальный узел').click(); await nameEdit('Second');
    check(title('Existing') && title('First') && title('Second') && paths().length === 1, 'separate graphs have no connecting links');

    clickTitle('Second'); press('Tab'); await nameEdit('Independent branch');
    for (let i = 1; i <= 5; i++) {
      clickTitle('First'); press('Tab'); await nameEdit('Branch ' + i);
    }
    const radials = ['Branch 3', 'Branch 4', 'Branch 5'];
    for (let i = 0; i < radials.length; i++) {
      context(title(radials[i])); item('Выделить в отдельный куст').click(); await pause();
      const expected = [[180], [180, 270], [180, 270, 90]][i];
      check(expected.every((a, j) => near(direction(center(title('First')), center(title(radials[j]))), a)),
        `singleton bushes at ${expected.join('/')} degrees`);
    }
    context(title('Branch 2'));
    check(item('Выделить в отдельный куст').classList.contains('dis'), 'fifth bush disabled, fifth branch allowed');
    const full = src.value;
    item('Выделить в отдельный куст').click();
    await pause();
    check(src.value === full, 'fifth bush is not created');
    clickTitle('Branch 3'); press('F10', document, { shiftKey: true });
    const merge = document.activeElement;
    check(merge.firstChild.textContent.startsWith('Перенести в куст: 1'), 'keyboard menu can move a branch into another bush');
    press('Enter', merge); await pause();
    const doc = mdtree.parse(src.value), first = doc.children.find((n) => n.text === 'First');
    check(first.children.length === 5 && first.children[0].bush === first.children[2].bush
      && near(direction(center(title('First')), center(title('Branch 4'))), 180)
      && near(direction(center(title('First')), center(title('Branch 5'))), 270), 'removing an empty bush keeps the fixed side order and hierarchy');
    const east = paths().filter((p) => ['Branch 1', 'Branch 2', 'Branch 3'].includes(p.__data__.target.payload.ref.text));
    const origins = east.map((p) => p.getPointAtLength(0).x).sort((a, b) => a - b);
    check(origins.length === 3 && origins[0] < origins[1] && origins[1] === origins[2], 'three direct branches share one visible east trunk');
    check(east.every((p) => p.getAttribute('d').includes('C')), 'fan-out uses cubic curves on a newly added root');
    check(east.filter((p) => onUnderline(startOf(p), node('First'), 1)).length === 1
      && east.every((p) => onUnderline(endOf(p), node(p.__data__.target.payload.ref.text), -1)),
      'the east trunk starts at the root underline and all fan paths enter branch underlines');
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
    check(title('Descendant') && title('Independent branch') && paths().length === 8
      && near(direction(center(title('First')), center(title('Branch 4'))), 180), 'reopening retains roots, bush directions and descendants');
    const bounds = [...svg.querySelectorAll('.mm-t')].filter((e) => getComputedStyle(e).visibility !== 'hidden').map((e) => e.getBoundingClientRect());
    check(bounds.every((a, i) => bounds.slice(i + 1).every((b) => a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top)), 'separate graph blocks and node titles do not overlap');
    await cmds.orientation(); await pause();
    check(center(title('Branch 3')).y > center(title('First')).y && paths().length === 8
      && node('Branch 3').querySelector('.mm-left') && / V .* H /.test(linkTo('Branch 3').getAttribute('d')),
      'vertical view remains an outline with no links between graphs');
    await cmds.orientation(); await pause();
    clickTitle('Second'); press('Delete'); await pause();
    check(!title('Second') && !title('Independent branch') && title('First'), 'removing one graph does not affect the others');
    await loadMd('# Shortcuts\n\n- A\n- B\n  - Detail\n- C\n  > x\n  - C1\n  - C2\n- D\n  - D1\n  - D2\n', null); await pause();
    const shortcut = (arrow, mods = {}) => press('Arrow' + arrow, document, { ctrlKey: true, shiftKey: true, ...mods });
    const alt = (arrow) => press('Arrow' + arrow, document, { altKey: true });
    const angle = (text) => direction(center(title('Shortcuts')), center(title(text)));
    const branch = (text) => root.children.find((n) => n.text === text);
    const group = (text) => branch(text).bush;
    clickTitle('B'); alt('Left'); await pause();
    check(near(angle('B'), 180) && group('A') !== group('B') && root.children.find((n) => n.text === 'B').children[0].text === 'Detail',
      'Alt+Left on a direct branch creates a west bush without changing hierarchy');
    check(paths().some((p) => p.__data__.target.payload.ref.text === 'A' && p.getAttribute('d').includes('C')), 'new bush fans out smoothly on an existing root');
    clickTitle('Detail'); alt('Right'); await pause();
    check(group('B') === group('Detail') && !root.children.find((n) => n.text === 'B').children.length,
      'Alt+Right toward the root promotes within a west bush');
    clickTitle('Detail'); alt('Up'); await pause();
    check(center(title('Detail')).y < center(title('B')).y, 'Alt+Up in a west bush reorders within the bush');
    clickTitle('A'); shortcut('Left'); await pause();
    check(group('A') === group('B'), 'Ctrl+Shift+Left moves to the existing west bush');
    shortcut('Right', { repeat: true }); await pause();
    check(group('A') === group('B'), 'holding the transfer shortcut does not repeat it');
    shortcut('Right'); await pause();
    check(group('A') === group('C') && group('A') !== group('B'), 'Ctrl+Shift+Right moves to the existing east bush');

    const two = src.value;
    clickTitle('C'); shortcut('Down'); await pause();
    check(src.value === two, 'the lower bush cannot be created before the upper bush');
    shortcut('Up'); await pause();
    check(near(angle('C'), 270), 'Ctrl+Shift+Up creates the third bush above the root');
    check(verticalEntry('C', -1) && rightTree('C', 'C1', 'C2'),
      'the north heading receives the link below its note and grows a right-hand tree');
    clickTitle('C2'); alt('Left'); await pause();
    check(branch('C').children.map((n) => n.text).join() === 'C2,C1' && rightTree('C', 'C2', 'C1'),
      'Alt+Left reorders branches in the north bush; the right-hand tree shows that order top to bottom');
    clickTitle('C1'); alt('Up'); await pause();
    check(root.children.find((n) => n.text === 'C').children[0].children[0].text === 'C1',
      'Alt+Up away from the root demotes in an upper bush');
    alt('Down'); await pause();
    check(root.children.find((n) => n.text === 'C').children.map((n) => n.text).join() === 'C2,C1',
      'Alt+Down toward the root promotes in an upper bush');
    const cardinal = src.value;
    await loadMd(cardinal, null); await pause();
    check(near(angle('C'), 270) && verticalEntry('C', -1) && rightTree('C', 'C2', 'C1'),
      'reopening retains the north heading and right-hand tree');
    clickTitle('D'); shortcut('Down'); await pause();
    check(near(angle('D'), 90) && new Set(root.children.map((n) => n.bush)).size === 4,
      'Ctrl+Shift+Down creates a fourth bush below the root');
    check(verticalEntry('D', 1) && rightTree('D', 'D1', 'D2'),
      'the south heading receives a vertical link from above and grows a right-hand tree');
    clickTitle('B'); alt('Right'); await pause();
    check(group('B') === group('A') && group('B') !== group('Detail')
      && new Set(root.children.map((n) => n.bush)).size === 4,
      'Alt+Right moves a west heading directly into the existing east bush even at capacity');
    clickTitle('D'); alt('Left'); await pause();
    check(group('D') === group('Detail') && group('D') !== group('A')
      && branch('D').children.map((n) => n.text).join() === 'D1,D2'
      && root.children.length === 5,
      'Alt+Left moves the south heading into the west bush without changing its hierarchy');
    await loadMd('# Pair <!-- markmap: radial -->\n\n- Anchor <!-- markmap: bush: 0 -->\n- Moving <!-- markmap: bush: 0 -->\n  - Kept\n- Opposite <!-- markmap: bush: 1 -->\n', null); await pause();
    clickTitle('Moving'); alt('Left'); await pause();
    check(group('Moving') === 2 && group('Anchor') === 0 && group('Opposite') === 1,
      'first inward Alt press splits into a free slot even with an existing opposite bush');
    alt('Down'); await pause();
    check(group('Moving') === group('Anchor') && group('Moving') !== group('Opposite')
      && branch('Moving').children[0].text === 'Kept', 'second inward Alt press merges the isolated branch even without an opposite target');
    await loadMd('# Pair\n\n- Anchor\n- Moving\n', null); await pause();
    clickTitle('Moving'); alt('Left'); await pause();
    check(group('Moving') !== group('Anchor'), 'first inward press separates the west branch');
    alt('Right'); await pause();
    check(group('Moving') === group('Anchor'), 'second inward press merges in the direction of the arrow');
    await loadMd('# Upper <!-- markmap: radial --> <!-- markmap: bearing: 3 -->\n\n- Right <!-- markmap: bush: 0 -->\n- Left <!-- markmap: bush: 1 -->\n- Near <!-- markmap: bush: 2 -->\n- Far <!-- markmap: bush: 2 -->\n', null); await pause();
    check(near(direction(center(title('Upper')), center(title('Right'))), 0)
      && near(direction(center(title('Upper')), center(title('Left'))), 180), 'legacy rotated maps open with fixed sides and keep their roots');
    clickTitle('Far'); press('ArrowDown', document, { altKey: true, shiftKey: true }); await pause();
    check(group('Near') === group('Far'), 'system Alt+Shift no longer dispatches a map command');
    alt('Down'); await pause();
    check(group('Near') !== group('Far') && near(direction(center(title('Upper')), center(title('Far'))), 90),
      'Alt+Down on a direct branch in an upper bush splits it toward the root');
    const wide = 'Detailed branch '.repeat(14).trim();
    await loadMd(`# Autofit\n\n- Parent\n  - ${wide}\n- Anchor\n`, null); await pause();
    const canvas = svg.getBoundingClientRect();
    const place = (name, x, y) => {
      const a = center(title(name));
      const zoom = d3.zoomTransform(svg);
      mm.svg.call(mm.zoom.transform, zoom.translate((x - a.x) / zoom.k, (y - a.y) / zoom.k));
    };
    const still = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) < 2;
    const circle = () => title('Parent').closest('.markmap-node').querySelector('circle').dispatchEvent(new MouseEvent('click', { bubbles: true }));
    const targetX = canvas.left + canvas.width * 0.38, targetY = canvas.top + canvas.height * 0.55;
    clickTitle('Anchor');
    place('Anchor', targetX, targetY);
    const oldAnchor = center(title('Anchor'));
    circle(); await pause();
    check(!title(wide) && sel?.text === 'Anchor' && still(center(title('Anchor')), oldAnchor), 'fold circle fits around the prior selection');

    clickTitle('Parent');
    const foldedScale = d3.zoomTransform(svg).k;
    press(' '); await pause();
    const detail = title(wide)?.getBoundingClientRect();
    check(detail && detail.left >= canvas.left && detail.right <= canvas.right && d3.zoomTransform(svg).k < foldedScale,
      'keyboard expand zooms out to fit the newly visible wide branch');

    svg.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    place('Autofit', targetX, targetY);
    const oldRoot = center(title('Autofit'));
    circle(); await pause();
    check(!sel && !title(wide) && still(center(title('Autofit')), oldRoot), 'fold without selection fits around the root');

    context(title('Parent')); item('Развернуть').click(); await pause();
    clickTitle(wide);
    context(svg); item('Свернуть всё').click(); await pause();
    check(!title(wide) && sel?.text === 'Parent', 'collapse all transfers a hidden selection to its visible ancestor');
    context(svg); item('Развернуть всё').click(); await pause();
    check(title(wide)?.getBoundingClientRect().right <= canvas.right && sel?.text === 'Parent', 'expand all fits the map and keeps the selection');
    await loadMd('# Compass <!-- markmap: radial -->\n\n- East\n- West\n- North\n  - Northern child\n- South\n\n# Island <!-- markmap: radial -->\n', null); await pause();
    for (const [key, name, reverse] of [['Right', 'East', 'Left'], ['Left', 'West', 'Right'], ['Up', 'North', 'Down'], ['Down', 'South', 'Up']]) {
      clickTitle('Compass'); press('Arrow' + key);
      check(sel?.text === name, `Arrow${key} selects the ${name} bush on the canvas`);
      press('Arrow' + reverse);
      check(sel?.text === 'Compass', `Arrow${reverse} returns from the ${name} bush by geometry`);
    }
    clickTitle('North'); press('ArrowRight');
    check(sel?.text === 'Northern child', 'Right follows the right-growing subtree of the north heading');
    clickTitle('North'); press(' '); await pause(); press('ArrowRight');
    check(sel?.text === 'East' && !title('Northern child'), 'Right selects a visible neighbor instead of a folded descendant');
    clickTitle('East'); press('ArrowRight');
    check(sel?.text === 'Island', 'arrows can cross to a separate graph on the same canvas');
    await loadMd('# Polar <!-- markmap: radial -->\n\n- E <!-- markmap: bush: 0 -->\n  - A wide branch far to the east of the root\n- W <!-- markmap: bush: 1 -->\n  - West child\n- N <!-- markmap: bush: 2 -->\n  - N1\n  - N2\n  - N3\n  - N4\n  - N5\n- N extra <!-- markmap: bush: 2 -->\n- S <!-- markmap: bush: 3 -->\n  - S1\n  - S2\n  - S3\n  - S4\n  - S5\n', null); await pause();
    for (const [name, inward] of [['N', 'Down'], ['N extra', 'Down'], ['S', 'Up'], ['W', 'Right'], ['E', 'Left']]) {
      clickTitle(name); press('Arrow' + inward);
      check(sel?.text === 'Polar', `${inward} from ${name} selects the root rather than a closer descendant`);
    }
    const children = (prefix) => Array.from({ length: 14 }, (_, i) => `  - ${prefix} ${i + 1}`).join('\n');
    await loadMd(`# Diagram\n\n## Spartaphone\n\n- Понятия\n${children('Термин')}\n- Круги\n${children('Круг')}\n\n## Другой граф\n`, null);
    await pause();
    clickTitle('Понятия'); press('ArrowDown');
    check(sel?.text === 'Круги', 'Down prefers a node in the same column over closer diagonal descendants');
    press('ArrowUp');
    check(sel?.text === 'Понятия', 'Up returns along the same column');
    await loadMd('# Tree\n\n- Parent\n  - First\n  - Second\n', null); await pause();
    clickTitle('First'); press('ArrowDown');
    check(sel?.text === 'Second', 'Down selects the node below in a regular horizontal tree');
    press('ArrowLeft');
    check(sel?.text === 'Parent', 'Left selects the node to the left in a regular horizontal tree');
    console.log('SMOKE ALL PASSED');
  } catch (e) { console.log('SMOKE ' + e.message); }
})();
