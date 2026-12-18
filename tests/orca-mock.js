// Подставной SDK Orca для tests/orca-smoke.js: сессия с текстом в памяти, слушатели и журнал вызовов.
(() => {
  const calls = [], replace = [], willChange = [], flush = [];
  const doc = {
    value: '# Spartaphone\n\n- Понятия\n\t- Термин\n- Круги\n- Сферы\n',
    readOnly: false,
    change: Object.assign((text) => { doc.value = text; calls.push(text); }, { calls }),
    onReplace: (f) => replace.push(f),
    onReplaceListeners: replace,
    update(next) {
      willChange.forEach((f) => f(next));
      doc.readOnly = next.readOnly;
    },
    encode(text) { return window.orca.session.encode(text); },
    merge(base, outside, mine) { return window.orca.session.merge(base, outside, mine); },
    flush() { flush.forEach((f) => f()); },
  };
  let session;
  window.orca = {
    locale: 'en-US',
    document: {
      session(spec) { session = spec; return Promise.resolve(doc); },
      onDidChange: (f) => willChange.push(f),
    },
    shell: { openExternal: () => Promise.resolve() },
    on(event, handler) { if (event === 'editor.flush') flush.push(handler); },
    get session() { return session; },
  };
  window.doc = doc;
})();
