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
    await loadMd('# Legacy <!-- markmap: radial -->\n\n- East\n- West\n', null);
    await pause();
    check(near(direction(center(title('Legacy')), center(title('East'))), 0)
      && near(direction(center(title('Legacy')), center(title('West'))), 180), 'older radial maps keep their original directions');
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
    check(center(title('Branch 3')).y > center(title('First')).y && paths().length === 8, 'vertical view remains an outline with no links between graphs');
    await cmds.orientation(); await pause();
    clickTitle('Second'); press('Delete'); await pause();
    check(!title('Second') && !title('Independent branch') && title('First'), 'removing one graph does not affect the others');
    await loadMd('# Shortcuts\n\n- A\n- B\n  - Detail\n- C\n  - C1\n  - C2\n- D\n  - D1\n  - D2\n', null); await pause();
    const shortcut = (arrow, mods = {}) => press('Arrow' + arrow, document, { ctrlKey: true, shiftKey: true, ...mods });
    const alt = (arrow) => press('Arrow' + arrow, document, { altKey: true });
    const angle = (text) => direction(center(title('Shortcuts')), center(title(text)));
    const group = (text) => root.children.find((n) => n.text === text).bush;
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
    const outline = (parent, children, dy) => {
      const node = (label) => title(label).closest('.markmap-node');
      const heading = node(parent), x = heading.__data__.state.rect.x;
      const cy = +heading.querySelector('circle').getAttribute('cy');
      let y = center(title(parent)).y;
      return heading.querySelector('line.mm-left') && children.every((label) => {
        const current = node(label), next = center(title(label)).y;
        const link = paths().find((p) => p.__data__.target.payload.ref.text === label);
        const ok = (next - y) * dy > 0
          && current.__data__.state.rect.x - x === INDENT && current.querySelector('line.mm-left')
          && / V .* H /.test(link.getAttribute('d'))
          && Math.abs(link.getPointAtLength(0).y - heading.__data__.state.rect.y - cy) < 0.01;
        y = next;
        return ok;
      });
    };
    check(outline('C', ['C1', 'C2'], -1), 'upper bush uses a reflected vertical outline and elbow links');
    clickTitle('C2'); alt('Left'); await pause();
    check(outline('C', ['C2', 'C1'], -1), 'Alt+Left reorders rows within the upper bush');
    clickTitle('C1'); alt('Up'); await pause();
    check(root.children.find((n) => n.text === 'C').children[0].children[0].text === 'C1',
      'Alt+Up away from the root demotes in an upper bush');
    alt('Down'); await pause();
    check(root.children.find((n) => n.text === 'C').children.map((n) => n.text).join() === 'C2,C1',
      'Alt+Down toward the root promotes in an upper bush');
    const cardinal = src.value;
    await loadMd(cardinal, null); await pause();
    check(near(angle('C'), 270) && outline('C', ['C2', 'C1'], -1), 'reopening retains the upper bush outline');
    clickTitle('D'); shortcut('Down'); await pause();
    check(near(angle('D'), 90) && new Set(root.children.map((n) => n.bush)).size === 4,
      'Ctrl+Shift+Down creates a fourth bush below the root');
    check(outline('D', ['D1', 'D2'], 1), 'lower bush uses the same vertical outline as the vertical view');
    const four = src.value;
    clickTitle('B'); alt('Right'); await pause();
    check(src.value === four, 'Alt toward the root cannot create a fifth bush');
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
    clickTitle('North'); press('ArrowUp');
    check(sel?.text === 'Northern child', 'Up follows a north-growing subtree instead of looking for a sibling');
    clickTitle('North'); press(' '); await pause(); press('ArrowUp');
    check(sel?.text === 'North' && !title('Northern child'), 'arrows skip folded descendants');
    clickTitle('East'); press('ArrowRight');
    check(sel?.text === 'Island', 'arrows can cross to a separate graph on the same canvas');
    await loadMd('# Tree\n\n- Parent\n  - First\n  - Second\n', null); await pause();
    clickTitle('First'); press('ArrowDown');
    check(sel?.text === 'Second', 'Down selects the node below in a regular horizontal tree');
    press('ArrowLeft');
    check(sel?.text === 'Parent', 'Left selects the node to the left in a regular horizontal tree');
    console.log('SMOKE ALL PASSED');
  } catch (e) { console.log('SMOKE ' + e.message); }
})();
