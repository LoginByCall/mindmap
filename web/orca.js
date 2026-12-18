// Loaded only in the Orca package. Orca owns the file, tab and save shortcut.
(() => {
  const host = window.orca;
  const editor = host.document;
  const ru = host.locale.toLowerCase().startsWith('ru');
  const text = (rus, eng) => ru ? rus : eng;
  const bar = document.getElementById('bar');
  const main = document.getElementById('main');
  const status = document.createElement('div');
  status.setAttribute('role', 'status');
  status.hidden = true;
  bar.after(status);
  const notice = (message) => { status.textContent = message; status.hidden = !message; };
  for (const id of ['fileBtn', 'srcBtn', 'helpBtn']) document.getElementById(id).hidden = true;
  const editButtons = ['addGraphBtn', 'branchesBtn', 'listsBtn']
    .map((id) => document.getElementById(id));
  editButtons.push(...bar.querySelectorAll('[data-cmd="undo"], [data-cmd="redo"]'));
  document.getElementById('map').setAttribute('tabindex', '0');
  main.inert = bar.inert = true;
  let doc, diskChange = false, conflict;
  // Install before D3 caches rAF: offscreen Orca frames can stop receiving it.
  const nativeRaf = window.requestAnimationFrame.bind(window);
  const nativeCancel = window.cancelAnimationFrame.bind(window);
  const pending = new Map();
  window.cancelAnimationFrame = (id) => {
    clearTimeout(pending.get(id));
    pending.delete(id);
    nativeCancel(id);
  };
  window.requestAnimationFrame = (cb) => {
    const id = nativeRaf((ts) => { window.cancelAnimationFrame(id); cb(ts); });
    pending.set(id, setTimeout(() => { window.cancelAnimationFrame(id); cb(performance.now()); }, 16));
    return id;
  };

  function choose(outside, mine, load) {
    const dialog = document.createElement('dialog');
    conflict = dialog;
    dialog.append(text('Исходник и карта изменены одновременно. Выберите, какую версию оставить.',
      'Source and the map changed at the same time. Choose which version to keep.'));
    dialog.addEventListener('keydown', (e) => e.stopPropagation());
    dialog.addEventListener('cancel', (e) => e.preventDefault());
    for (const [value, title] of [[outside, text('Версия из исходника', 'Source version')], [mine, text('Моя версия карты', 'My map version')]]) {
      const preview = document.createElement('textarea');
      preview.readOnly = true;
      preview.value = value;
      preview.setAttribute('aria-label', title);
      const button = document.createElement('button');
      button.textContent = title;
      button.onclick = () => {
        conflict = null;
        dialog.close(); dialog.remove();
        doc.change(value);
        load(value);
      };
      const row = document.createElement('p');
      row.append(preview, document.createElement('br'), button);
      dialog.append(row);
    }
    document.body.append(dialog);
    dialog.showModal();
  }

  window.mindMapOrca = {
    get readOnly() { return !doc || doc.readOnly || !!conflict; },
    change(value) { doc.change(value); },
    async openLink(href) {
      if (!/^(https?:|mailto:)/i.test(href)) {
        notice(text('Файловые ссылки открывайте из Source.', 'Open file links from Source.'));
        return;
      }
      try { await host.shell.openExternal(href); }
      catch (e) { notice(e.message); }
    },
    async start(load, finish) {
      try {
        function updateAccess(readOnly) {
          // Hide mutators, but leave pan, zoom and navigation available.
          for (const button of editButtons) button.hidden = readOnly;
        }
        editor.onDidChange((next) => {
          diskChange = !!next.ancestor;
          if (doc && !next.readOnly && !conflict) finish();
          updateAccess(next.readOnly);
        });
        // Register before the SDK's own flush to commit any text still being edited on the map.
        host.on('editor.flush', () => {
          if (conflict) throw Error('Unresolved merge conflict');
          if (!doc?.readOnly) finish();
        });
        doc = await editor.session({
          encode(value) {
            if (conflict) throw Error('Unresolved merge conflict');
            return { kind: 'text', text: value };
          },
          merge(base, outside, mine) {
            if (conflict) throw Error('Unresolved merge conflict');
            const merged = mergeOrcaText(base, outside, mine);
            if (merged !== null) return merged;
            // If the disk moved, declining the merge leaves the draft in Orca's buffer and
            // lets its own Reload / Overwrite prompt arbitrate the actual disk write.
            if (diskChange) throw Error('Overlapping changes; use Orca’s external change prompt');
            choose(outside, mine, load);
            return outside;
          },
        });
        doc.onReplace((value) => { if (!conflict) load(value); });
        await load(doc.value);
        updateAccess(doc.readOnly);
        main.inert = bar.inert = false;
      } catch (e) {
        notice(text('Не удалось открыть карту. Переключитесь на Source.', 'Could not open the map. Switch to Source.'));
        console.error(e);
      }
    },
  };
})();
