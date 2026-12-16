const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const key = (k, o = {}) => document.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, ...o }));
const elOf = (text) => [...svg.querySelectorAll('g.markmap-node')].find((g) => g.__data__.payload.ref.text === text);
const log = (...a) => console.log('SMOKE', ...a);
const until = async (f, ms = 3000) => { for (let t = 0; t < ms && !f(); t += 100) await sleep(100); return f(); };   // отрисовка под нагрузкой бывает медленнее
(async () => {
  try {
    await sleep(800);
    const ok = (c, m) => { if (!c) throw new Error('FAIL ' + m); log('ok', m); };
    ok(svg.querySelectorAll('g.markmap-node').length > 5, 'help map rendered');
    ok(/^Mind Map \d+\.\d+\.\d+ · github\.com\/LoginByCall\/mindmap$/.test(document.querySelector('#help .about')?.textContent), 'about: version + GitHub in help');
    // регрессия: обёртка строк в t() однажды вклеила «t(» в узел без списка
    ok(!/t\(|\)[▸▾]/.test(svg.textContent), 'no stray t( in rendered nodes');
    // правый клик по узлу -> меню
    let g = elOf('Мышь');
    $('orientationBtn').click(); await sleep(500);
    const vr = elOf('Mind Map').getBoundingClientRect(), vc = g.getBoundingClientRect();
    ok(mm.options.vertical && vc.top >= vr.bottom, 'vertical orientation lays children below parent');
    // левая иерархическая раскладка: отступ за глубину, preorder сверху вниз, ортогональная связь от ствола родителя к левому краю ребёнка
    // DOM-порядок не порядок дерева (join d3) — видимые узлы собираем обходом данных: дети только если !fold
    const vds = [], pOf = new Map();
    (function w(d, p) { pOf.set(d, p); vds.push(d); if (!d.payload?.fold) (d.children || []).forEach((c) => w(c, d)); })(mm.state.data, null);
    const indents = vds.filter((d) => pOf.get(d)).map((d) => d.state.rect.x - pOf.get(d).state.rect.x);
    ok(indents.length > 1 && indents.every((k) => k === indents[0] && k > 0), 'vertical: uniform right indent per depth');
    ok(vds.every((d, i) => !i || d.state.rect.y > vds[i - 1].state.rect.y), 'vertical: preorder order top to bottom');
    const linkRe = /^M (-?[\d.]+) (-?[\d.]+) V (-?[\d.]+) H (-?[\d.]+)$/;
    const vlinks = [...svg.querySelectorAll('.markmap-link')];
    // регрессия: у узла с заметками связь входит на середину названия, а не на середину всего rect
    const nt = elOf('Список под узлом'), th = nt.querySelector('.mm-t').offsetHeight, nr = nt.__data__.state.rect;
    ok(th < nr.height, 'notes node: title shorter than full rect');
    const entryY = (target) => {
      const g = [...svg.querySelectorAll('g.markmap-node')].find((e) => e.__data__ === target);
      return target.state.rect.y + (g.querySelector('.mm-notes') ? g.querySelector('.mm-t').offsetHeight : target.state.rect.height) / 2;
    };
    ok(vlinks.length > 1 && vlinks.every((p) => {
      const { source, target } = p.__data__, m = linkRe.exec(p.getAttribute('d'));
      return m && +m[4] === target.state.rect.x
        && Math.abs(+m[3] - entryY(target)) < 0.5
        && Math.abs(+m[2] - (source.state.rect.y + source.state.rect.height + mm.options.lineWidth(source) / 2)) < 0.01
        && +m[1] > source.state.rect.x && +m[1] < target.state.rect.x;
    }), 'vertical: orthogonal link down from parent stem then to child left edge');
    ok([...svg.querySelectorAll('g.markmap-node > circle')].every((c) => {
      const d = c.closest('g.markmap-node').__data__;
      if (d.payload?.fold) return true;
      const m = linkRe.exec(vlinks.find((p) => p.__data__.source === d).getAttribute('d'));
      return Math.abs(+c.getAttribute('cx') - (+m[1] - d.state.rect.x)) < 0.5;
    }), 'vertical: fold circle stays on the outgoing connector');
    // левая граница блока: у каждого видимого узла ровно одна mm-left, тот же stroke/толщина, что у нижней черты,
    // x = начало нижней черты, от верха узла до черты; видимые узлы — обход данных (свежий на каждом вызове)
    const leftOk = (label) => {
      const ds = [];
      (function w(d) { ds.push(d); if (!d.payload?.fold) (d.children || []).forEach(w); })(mm.state.data);
      ok(ds.every((d) => {
        const g = [...svg.querySelectorAll('g.markmap-node')].find((e) => e.__data__ === d);
        const lines = g ? g.querySelectorAll('line.mm-left') : [];
        const main = g && g.querySelector(':scope > line');
        if (!g || lines.length !== 1 || !main) return false;
        const l = lines[0];
        return +l.getAttribute('x1') === +l.getAttribute('x2')
          && +l.getAttribute('y1') === 0
          && Math.abs(+l.getAttribute('x1') - +main.getAttribute('x1')) < 0.01
          && Math.abs(+l.getAttribute('y2') - +main.getAttribute('y1')) < 0.01
          && l.getAttribute('stroke') === main.getAttribute('stroke')
          && l.getAttribute('stroke-width') === main.getAttribute('stroke-width');
      }), label);
    };
    leftOk('vertical: one mm-left border per node, same stroke and thickness as the bottom line');
    // Стрелки в вертикальном виде следуют структуре: → — к первому ребёнку, ↓/↑ — к соседу, ← — к родителю.
    sel = root; key('ArrowDown'); ok(sel === vds[1].payload.ref, 'vertical Down on the root falls back to the nearest node below');
    key('ArrowLeft'); ok(sel === root, 'vertical Left returns to the root');
    key('ArrowRight'); ok(sel === root.children[0], 'vertical Right enters the first child');
    key('ArrowRight'); ok(sel === root.children[0].children[0], 'vertical Right goes deeper');
    key('ArrowDown'); ok(sel === root.children[0].children[1], 'vertical Down moves to the next sibling');
    key('ArrowUp'); ok(sel === root.children[0].children[0], 'vertical Up returns to the previous sibling');
    key('ArrowLeft'); ok(sel === root.children[0], 'vertical Left returns to the parent');
    key('ArrowRight'); ok(sel === root.children[0].children[0], 'vertical Right from the heading re-enters its child');
    key('ArrowLeft'); key('ArrowLeft'); ok(sel === root, 'vertical Left twice returns to the root');
    // Сосед заголовка ищется под общим родителем: с последнего края — тот же шаг для родителя, затем весь холст.
    const open = root.children.findIndex((c, i) => c.children.length && root.children[i + 1]);
    sel = root.children[open].children.at(-1); key('ArrowDown');
    ok(sel === root.children[open + 1], 'vertical Down from the last child climbs to the next heading');
    key('ArrowUp'); ok(sel === root.children[open], 'vertical Up from a heading returns to the previous heading');
    // Alt+те-же-стрелки — те же действия: Up/Down — перестановка, порядок проверяем в модели
    sel = root.children[0]; key('ArrowDown', { altKey: true }); await sleep(300);
    ok(root.children.map((c) => c.text).join() === 'Клавиши,Мышь,Список под узлом,Ссылки и флажки', 'vertical Alt+Down swaps branch with next sibling');
    key('ArrowUp', { altKey: true }); await sleep(300);
    ok(root.children.map((c) => c.text).join() === 'Мышь,Клавиши,Список под узлом,Ссылки и флажки', 'vertical Alt+Up swaps branch back');
    leftOk('vertical: mm-left intact after redraws (subsequent vendor join sees existing borders)');
    // drag: зона — трети названия цели по Y; маркер — горизонтальная черта над/под целью, без вертикального вида
    drag = { n: root.children[2] };
    g = elOf('Мышь');   // move выше пере-отрисовал карту — старый g отвалился
    const dr = g.querySelector('.mm-t').getBoundingClientRect();
    const before = dropAt({ clientX: dr.left + 10, clientY: dr.top + 3 });
    ok(before?.where === 'before' && mark.className === 'mm-drop before' && parseFloat(mark.style.height) === 0 && parseFloat(mark.style.width) > 0 && Math.abs(parseFloat(mark.style.top) - (dr.top - 3)) < 0.01, 'vertical drag: top third of title inserts before, horizontal line above the title');
    const after = dropAt({ clientX: dr.left + 10, clientY: dr.bottom - 3 });
    ok(after?.where === 'after' && mark.className === 'mm-drop after' && Math.abs(parseFloat(mark.style.top) - (g.querySelector('foreignObject').getBoundingClientRect().bottom + 1)) < 0.01, 'vertical drag: bottom third inserts after, line under the node');
    const into = dropAt({ clientX: dr.left + 10, clientY: dr.top + dr.height / 2 });
    ok(into?.where === 'in' && mark.className === 'mm-drop in' && parseFloat(mark.style.height) > 0, 'vertical drag: middle keeps the frame around the title');
    moveTo(drag.n, before);   // не только маркер: модель реально перестраивается
    ok(root.children.map((c) => c.text).join() === 'Список под узлом,Мышь,Клавиши,Ссылки и флажки', 'moveTo with drop zone reorders the model');
    await sleep(300);   // moveTo запускает draw с анимацией 250 мс — дождаться перед сменой ориентации
    endDrag();
    $('orientationBtn').click(); await sleep(500);
    g = elOf('Мышь');
    const hr = elOf('Mind Map').getBoundingClientRect(), hc = g.getBoundingClientRect();
    ok(!mm.options.vertical && hc.left >= hr.right, `horizontal orientation restored (root ${hr.left}…${hr.right}, child ${hc.left}…${hc.right})`);
    ok(!svg.querySelector('line.mm-left'), 'horizontal: no mm-left borders left over');
    const r = g.getBoundingClientRect();
    g.querySelector('foreignObject').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, clientX: r.x + 5, clientY: r.y + 5 }));
    ok(menu.style.display === 'block' && menu.textContent.includes('Добавить дочернюю'), 'context menu shown');
    // регрессия: клик по пустому холсту (d3-zoom глушит всплытие mousedown) должен скрыть меню
    svg.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, clientX: 50, clientY: 50, view: window }));
    ok(menu.style.display === 'none', 'click outside hides menu');
    g.querySelector('foreignObject').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, clientX: r.x + 5, clientY: r.y + 5 }));
    // цвет из палитры
    menu.querySelector('.sw span').click(); await sleep(400);
    ok(src.value.includes('## Мышь <!-- color: #e15759 -->'), 'color applied to source');
    // Tab -> новая дочерняя, ввод текста, Enter
    key('Tab'); await sleep(800);
    ok(!!editing && editing.box.isContentEditable, 'inline editor opened');
    editing.box.textContent = 'Новый **пункт**'; editing.box.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); await sleep(400);
    ok(src.value.includes('- Новый **пункт**'), 'child added via graph');
    ok(await until(() => elOf('Новый **пункт**')?.querySelector('strong')), 'markdown rendered in node');
    // Enter -> соседняя, Esc отменяет переименование
    key('Enter'); await sleep(500);
    editing.box.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await sleep(300);
    ok(src.value.includes('- Новая ветка'), 'sibling added');
    ok(elOf('Новая ветка').querySelector('.mm-t').textContent === 'Новая ветка' && !svg.querySelector('[contenteditable]'), 'Esc restores node view');
    // Ctrl+Enter — та же правка, что F2
    key('Enter', { ctrlKey: true, code: 'Enter' }); await sleep(300);
    ok(editing?.n === sel, 'Ctrl+Enter starts editing');
    editing.box.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await sleep(300);
    // Del удаляет, Ctrl+Z возвращает; латинская буква важнее physical code (немецкая Z — KeyY)
    key('Delete'); await sleep(300);
    ok(!src.value.includes('Новая ветка'), 'deleted');
    key('z', { ctrlKey: true, code: 'KeyY' }); await sleep(300);
    ok(src.value.includes('Новая ветка'), 'undo works with German Z');
    sel = elOf('Новая ветка').__data__.payload.ref;
    key('Delete'); await sleep(300);
    key('я', { ctrlKey: true, code: 'KeyZ' }); await sleep(300);
    ok(src.value.includes('Новая ветка'), 'undo works with Russian layout');
    let quit = false; const realQuit = cmds.quit; cmds.quit = () => { quit = true; };
    key('a', { ctrlKey: true, code: 'KeyQ' }); cmds.quit = realQuit;
    ok(!quit, 'AZERTY Ctrl+A does not become Ctrl+Q');
    // правка исходника -> карта
    key('у', { ctrlKey: true, code: 'KeyE' }); ok(!src.classList.contains('hidden'), 'source shown with Russian layout');
    src.value = '# A\n\n- B\n  - C\n- D <!-- color: #59a14f -->\n'; src.dispatchEvent(new Event('input')); await sleep(800);
    ok(svg.querySelectorAll('g.markmap-node').length === 4, 'source edit re-rendered map');
    // свёртка по кружку
    const b = elOf('B'); b.querySelector('circle').dispatchEvent(new MouseEvent('click', { bubbles: true })); await sleep(600);
    ok(src.value.includes('- B <!-- markmap: fold -->'), 'fold synced to source');
    // Alt+↓ перемещение
    sel = root.children[0]; key('ArrowDown', { altKey: true }); await sleep(300);
    ok(root.children.map((c) => c.text).join() === 'D,B', 'move down');
    // новый файл из командной строки: карта-заготовка с именем без расширения (у карт markmap оно двойное)
    await loadFile({ path: '/a/план.mm.md', name: 'план.mm.md', data: null }); ok(src.value === '# план\n', 'new map named план');
    await loadFile({ path: '/a/c.mm', name: 'c.mm', data: null }); ok(src.value === '# c\n', 'new map named c');
    await loadFile({ path: '/a/recent.md', name: 'recent.md', data: formats.b64(new TextEncoder().encode('# Recent\n')) });
    ok(recent[0]?.path === '/a/recent.md', 'opened file added to recent files');
    for (let i = 0; i < 12; i++) rememberFile({ path: `/a/${i}.md`, name: `${i}.md` });
    rememberFile({ path: '/a/C# 100%.md', name: 'C# 100%.md' });
    cmds.file();
    const recentDetails = menu.querySelector('details.recent'); recentDetails.open = true;
    const recentItems = [...recentDetails.querySelectorAll('.it')];
    ok(recentItems.length === 10 && recentItems[0].textContent === 'C# 100%.md' && JSON.parse(localStorage.recentFiles).length === 10, 'recent files capped at 10 newest and persisted');
    let recentHref = '', startupFile = null, startupPdf = null, gone = new Set(), asked = [];   // gone — «недавних» нет на диске, оболочка отсеивает их в ready
    const fileAt = (href) => { const path = decodeURIComponent(href); return { path, name: path.split('/').pop(), data: formats.b64(new TextEncoder().encode('# Recent special\n')) }; };
    bridge.call = async (cmd, a = {}) => cmd === 'ready' ? { file: startupFile, pdf: startupPdf, recent: a.recent.filter((p) => !gone.has(p)) }
      : cmd === 'link' ? (recentHref = a.href, asked.push(a.href), fileAt(a.href)) : null;
    recentItems[0].click(); await sleep(500);
    ok(recentHref === '/a/C%23%20100%25.md' && file?.path === '/a/C# 100%.md' && root.text === 'Recent special', 'recent menu item opens its exact encoded path');
    recentHref = ''; file = null;
    await start();
    ok(recentHref === '/a/C%23%20100%25.md' && file?.path === '/a/C# 100%.md', 'startup opens most recent file');
    // регрессия: двух самых недавних нет на диске (перенесены, удалены) — старт молча открывает третий и вычёркивает пропажи, а не спотыкается об ошибке
    gone = new Set(['/a/C# 100%.md', '/a/11.md']); asked = []; file = null;
    await start();
    ok(asked.join() === '/a/10.md' && recent.map((r) => r.path).join() === '/a/10.md,/a/9.md,/a/8.md,/a/7.md,/a/6.md,/a/5.md,/a/4.md,/a/3.md'
       && JSON.parse(localStorage.recentFiles).length === 8, 'startup skips missing recent files and drops them from the list');
    gone = new Set(recent.map((r) => r.path)); asked = []; file = null;
    await start();
    ok(!asked.length && file === null && root.text === 'Mind Map' && localStorage.recentFiles === '[]', 'no recent file on disk — help map, no link call');
    startupFile = { path: '/a/explicit.md', name: 'explicit.md', data: formats.b64(new TextEncoder().encode('# Explicit\n')) };
    recentHref = ''; await start();
    ok(!recentHref && file?.path === '/a/explicit.md' && root.text === 'Explicit', 'explicit startup file takes precedence over recent');
    startupFile = null; startupPdf = '/a/help.pdf'; recentHref = ''; file = null;
    await start();
    ok(!recentHref && file === null && root.text === 'Mind Map', 'PDF startup ignores recent files');
    // глобальная кнопка списков: один клик сворачивает/разворачивает все списки, одна запись undo
    const lb = $('listsBtn');
    ok(!lb.disabled && lb.textContent === 'Свернуть списки', 'lists button: initial collapse label on the help map');
    // два списка под разными узлами — для смешанного состояния
    src.value = '# L\n\n- A\n  > - a1\n  > - a2\n- B\n  > - b1\n'; src.dispatchEvent(new Event('input')); await sleep(800);
    const undoBefore = undo.length;
    lb.click(); await sleep(600);
    const noteNodes = [];
    (function w(n) { if (n.notes?.length) noteNodes.push(n); n.children.forEach(w); })(root);
    ok(noteNodes.length === 2 && noteNodes.every((n) => n.notesFold), 'global collapse folds every list');
    ok((src.value.match(/<!-- notes: fold -->/g) || []).length === 2, 'fold markers serialized to source');
    ok(undo.length === undoBefore + 1, 'global collapse is one undo entry');
    ok(lb.textContent === 'Развернуть списки' && !lb.disabled, 'lists button flips to expand label');
    // индивидуальный ▸: раскрывается только свой список, кнопка возвращается к подписи «свернуть» (смешанное состояние)
    elOf('A').querySelector('[data-nt]').dispatchEvent(new MouseEvent('click', { bubbles: true })); await sleep(600);
    const one = noteNodes.find((n) => n.text === 'A'), other = noteNodes.find((n) => n.text === 'B');
    ok(one.notesFold === false && other.notesFold, 'individual data-nt expands only its list');
    ok(lb.textContent === 'Свернуть списки', 'mixed state returns the collapse label');
    lb.click(); await sleep(600);
    ok(noteNodes.every((n) => n.notesFold), 'global collapse folds the mixed state');
    lb.click(); await sleep(600);
    ok(noteNodes.every((n) => !n.notesFold), 'global expand opens every list');
    // Shift+↑/Shift+↓ — направленное свёртка/развёртка списка выделенного узла: только свой список, повтор ничего не делает и не оставляет undo
    const A = noteNodes.find((n) => n.text === 'A'), B = noteNodes.find((n) => n.text === 'B');
    sel = A;
    key('ArrowUp', { shiftKey: true }); await sleep(600);
    ok(A.notesFold === true && B.notesFold === false, 'Shift+Up folds only the selected list');
    let u2 = undo.length;
    key('ArrowUp', { shiftKey: true }); await sleep(300);
    ok(A.notesFold === true && undo.length === u2, 'repeat Shift+Up: no change, no undo entry');
    key('ArrowDown', { shiftKey: true }); await sleep(600);
    ok(A.notesFold === false && B.notesFold === false, 'Shift+Down expands only the selected list');
    let u3 = undo.length;
    key('ArrowDown', { shiftKey: true }); await sleep(300);
    ok(A.notesFold === false && undo.length === u3, 'repeat Shift+Down: no change, no undo entry');
    sel = root;
    key('ArrowUp', { shiftKey: true }); await sleep(300);
    ok(!A.notesFold && !B.notesFold && undo.length === u3, 'Shift+Up on a node without notes does nothing');
    // Shift+Enter — редактор списка по-прежнему открывается
    sel = A; key('Enter', { shiftKey: true }); await sleep(300);
    ok(editing?.n === A && editing.list === true, 'Shift+Enter opens the list editor');
    editing.box.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await sleep(300);
    ok(!editing, 'Esc closes the list editor');
    // карта без списков — кнопка отключена
    src.value = '# X\n\n- Y\n'; src.dispatchEvent(new Event('input')); await sleep(800);
    ok(lb.disabled && svg.querySelectorAll('g.markmap-node').length === 2, 'lists button disabled on a map without lists');
    log('ALL PASSED');
  } catch (e) { log(e.message); }
  document.title = 'SMOKE-DONE';
})();
