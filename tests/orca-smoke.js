// Сценарий порта Orca с подставным SDK: сессия, правка, внешняя замена, read-only, конфликт слияния.
// Подставной window.orca кладёт test_orca.py до orca.js.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const key = (k, o = {}, target = document) => target.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, ...o }));
const elOf = (text) => [...svg.querySelectorAll('g.markmap-node')].find((g) => g.__data__.payload.ref.text === text);
const log = (...a) => console.log('SMOKE', ...a);
const until = async (f, ms = 3000) => { for (let t = 0; t < ms && !f(); t += 100) await sleep(100); return f(); };
(async () => {
  try {
    await until(() => !document.getElementById('main').inert);
    const ok = (c, m) => { if (!c) throw new Error('FAIL ' + m); log('ok', m); };
    const visible = (id) => !document.getElementById(id).hidden && !document.getElementById(id).closest('[inert]');
    ok(!main.inert && !bar.inert && elOf('Spartaphone') && elOf('Термин'), 'orca: map rendered, frame active');
    const rootBox = elOf('Spartaphone').querySelector('.mm-t').getBoundingClientRect();
    const leafBox = elOf('Термин').querySelector('.mm-t').getBoundingClientRect();
    const view = svg.getBoundingClientRect();
    ok(rootBox.width > 0 && rootBox.left >= view.left && leafBox.left > rootBox.right
      && leafBox.right <= view.right, 'orca: the map is laid out and fitted without native rAF');
    ok(fileBtn.hidden && srcBtn.hidden && helpBtn.hidden && visible('addGraphBtn') && visible('orientationBtn'), 'orca: shell buttons hidden, map buttons shown');
    // Ctrl+S / Ctrl+O / Ctrl+N — Orca: карта их не перехватывает
    const before = doc.change.calls.length;
    key('s', { ctrlKey: true }); key('o', { ctrlKey: true }); key('n', { ctrlKey: true }); await sleep(100);
    ok(doc.change.calls.length === before && !dirty && document.querySelector('dialog') === null, 'orca: Ctrl+S/O/N left to Orca');
    // правка узла -> doc.change с новым Markdown
    sel = elOf('Понятия').__data__.payload.ref; key('F2');
    ok(document.querySelector('.mm-edit'), 'orca: F2 opens the editor');
    const box = document.querySelector('.mm-edit'); box.textContent = 'Термины'; key('Enter', {}, box); await sleep(300);
    ok(!document.querySelector('.mm-edit') && elOf('Термины') && doc.change.calls.length === before + 1, 'orca: edit goes to doc.change');
    ok(doc.change.calls.at(-1).includes('- Термины') && !doc.change.calls.at(-1).includes('Понятия'), 'orca: doc.change carries the edited tree');
    // undo -> отдельная запись
    const u = doc.change.calls.length; key('z', { ctrlKey: true }); await sleep(300);
    ok(elOf('Понятия') && doc.change.calls.length === u + 1, 'orca: undo writes again');
    // Orca заменяет документ -> карта следует
    const ext = '# Снаружи\n\n- Внешняя\n';
    doc.onReplaceListeners.forEach((f) => f(ext));
    const replaced = await until(() => elOf('Снаружи') && elOf('Внешняя') && !elOf('Понятия'));
    ok(replaced && src.value === ext && !dirty, 'orca: external replace reloads the map');
    // read-only: мутаторы скрыты, Enter не правит, стрелки работают
    doc.update({ readOnly: true });
    ok(addGraphBtn.hidden && branchesBtn.hidden && listsBtn.hidden && [...bar.querySelectorAll('[data-cmd="undo"], [data-cmd="redo"]')].every((b) => b.hidden), 'orca: read-only hides mutators');
    sel = elOf('Внешняя').__data__.payload.ref; key('Enter'); await sleep(200);
    ok(!document.querySelector('.mm-edit') && !elOf('Новая ветка'), 'orca: read-only: Enter does not edit');
    key('ArrowLeft');
    ok(sel === elOf('Снаружи').__data__.payload.ref, 'orca: read-only: arrows still navigate');
    doc.update({ readOnly: false });
    ok(!addGraphBtn.hidden, 'orca: writable again shows mutators');
    // непересекающиеся правки сливаются
    const base = src.value, mine = base.replace('Внешняя', 'Моя'), outside = base.replace('Снаружи', 'Диск');
    ok(doc.merge(base, outside, mine) === '# Диск\n\n- Моя\n', 'orca: non-overlapping merge keeps both');
    // пересекающиеся -> диалог выбора, encode/flush отказывают до выбора
    const cl = doc.change.calls.length;
    const overlapping = base.replace('Внешняя', 'Диск');
    doc.update({ readOnly: false, ancestor: base });
    let diskRefused = false;
    try { doc.merge(base, overlapping, mine); } catch { diskRefused = true; }
    ok(diskRefused && !document.querySelector('dialog'), 'orca: overlapping disk changes are left to Orca');
    doc.update({ readOnly: false });
    const clashing = doc.merge(base, overlapping, mine);
    await sleep(100);
    const dialog = document.querySelector('dialog');
    ok(clashing === overlapping && dialog?.open, 'orca: clashing merge opens the choice dialog');
    let threw = false; try { doc.encode(base); } catch { threw = true; }
    ok(threw, 'orca: encode refuses while the conflict is open');
    threw = false; try { doc.flush(); } catch { threw = true; }
    ok(threw, 'orca: flush refuses while the conflict is open');
    ok(!doc.change.calls.slice(cl).length, 'orca: nothing written while the conflict is open');
    // выбор версии -> записана одна, карта перерисована, блок снят
    const pick = [...dialog.querySelectorAll('button')].find((b) => b.textContent === 'Source version');
    pick.click();
    ok(await until(() => !document.querySelector('dialog') && elOf('Диск'))
      && doc.change.calls.length === cl + 1 && !orcaEditor.readOnly, 'orca: choosing a version writes it and unblocks');
    // файловая ссылка -> подсказка; сайт -> shell.openExternal
    key('Escape');
    const opened = []; window.orca.shell.openExternal = (h) => { opened.push(h); return Promise.resolve(); };
    await orcaEditor.openLink('https://example.org'); await orcaEditor.openLink('file:///tmp/x.md');
    ok(opened.length === 1 && opened[0] === 'https://example.org' && /Source|исходник/i.test(document.querySelector('[role=status]').textContent), 'orca: http links open externally, file links get a notice');
    sel = elOf('Диск').__data__.payload.ref; key('F2'); await sleep(200);
    document.querySelector('.mm-edit').textContent = 'Сброшено';
    const fl = doc.change.calls.length; doc.flush(); await sleep(300);
    ok(!document.querySelector('.mm-edit') && elOf('Сброшено') && doc.change.calls.length === fl + 1, 'orca: editor.flush commits the open editor');
    log('ALL PASSED');
  } catch (e) { log(e.message); }
  document.title = 'SMOKE-DONE';
})();
