'use strict';
// Источник истины — дерево `root` (mdtree). Markdown в панели исходника — его текстовое представление.
const { Markmap, Transformer, builtInPlugins, defaultOptions } = window.markmap;
// ponytail: katex/hljs отключены — они тянут ассеты из CDN, а приложение офлайновое
const tf = new Transformer(builtInPlugins.filter((p) => !/katex|hljs/.test(p.name || '')));
// file: разрешаем (ссылки на диск); javascript:/vbscript:/data: — нет, кроме data:image
tf.md.validateLink = (u) => !/^\s*(javascript|vbscript|data):/i.test(u) || /^\s*data:image\//i.test(u);
const html = (t) => (t.includes('\n') ? tf.md.render(t) : tf.md.renderInline(t)) || '&nbsp;';

const $ = (id) => document.getElementById(id);
const orcaEditor = window.mindMapOrca;
// перевод: mindmap.py кладёт словарь web/lang/<язык>.json в window.I18N; ключ — русская строка, нет словаря — русский
const T = window.I18N || {}, t = (s) => T[s] ?? s;
// macOS: в подписях, справке и учебной карте ⌘ ⌥ ⇧ вместо Ctrl Alt Shift (keydown понимает и Ctrl, и ⌘)
const MAC = /Mac/.test(navigator.platform);
const keys = (s) => (MAC ? s.replace(/Ctrl\+Shift\+/g, '⇧⌘').replace(/Ctrl\+?/g, '⌘').replace(/Alt\+/g, '⌥').replace(/Shift\+/g, '⇧') : s);
document.querySelector('#help .hbox').innerHTML = keys(T['@helpHtml'] || document.querySelector('#help .hbox').innerHTML);
// о программе — под заголовком справки, без перевода; ссылку оболочка отдаст браузеру (навигация мимо index.html → link)
const VERSION = '0.4.10', REPO = 'https://github.com/LoginByCall/mindmap';   // версию отсюда берут build.sh и macos/build.sh
document.querySelector('#help h2').insertAdjacentHTML('afterend', `<p class="about">Mind Map ${VERSION} · <a href="${REPO}">${REPO.slice(8)}</a></p>`);
for (const b of document.querySelectorAll('#bar button, #help .hbox')) {
  if (b.title) b.title = keys(t(b.title));
  if (b.ariaLabel) b.ariaLabel = t(b.ariaLabel);
  if (b.tagName === 'BUTTON') b.textContent = t(b.textContent);
}
// учебная карта: задания-флажки, каждое выполняется прямо здесь
const TUTORIAL = `# Обучение
> Сделайте задание и кликните по его ☐. Карта учебная: правьте смело, Ctrl+Z всё вернёт.
> В поле правки видна разметка: «[ ] » в начале строки — это и есть флажок.

## 1. Правка текста
- [ ] Двойной клик по этой строке — правка прямо в узле, Enter — готово
- [ ] Кликните по ветке, чтобы выделить, и нажмите F2 — тоже правка

## 2. Новые ветки
- [ ] Выделите «Песочница» и нажмите Tab — появится дочерняя ветка, введите текст и Enter
- [ ] Выделите новую ветку и нажмите Enter — появится соседняя в режиме правки; Enter ещё раз, затем Delete — удалить её
- Песочница

## 3. Порядок веток
- [ ] Схватите «Третий» мышью и бросьте на верхнюю треть «Первого» — встанет перед ним
- [ ] Выделите «Второй» и нажмите Alt+↑ / Alt+↓ — то же с клавиатуры
- Первый
- Второй
- Третий

## 4. Список и заметка под веткой
- [ ] Выделите «Покупки» и нажмите Shift+Enter, напишите пункты (новый — Shift+Enter), Enter — готово
- [ ] Правый клик по «Покупки» → «Добавить заметку»
- Покупки

## 5. Флажки и нумерация
- [ ] Правый клик по «Шаги» → «Добавить флажок»
- [ ] Правый клик по «Шаги» → «Ветки: нумерация» — пункты станут 1, 2
- Шаги
  - раз
  - два

## 6. Ссылки
- [ ] Клик по [ссылке на раздел 1](#1-правка-текста) — карта перейдёт к ветке
- [ ] [Сайт markmap](https://markmap.js.org) — откроется в браузере
- [ ] Бросьте файл из файлового менеджера на «Песочница» — появится ветка-ссылка

## 7. Исходник Markdown
- [ ] Нажмите Ctrl+E — рядом откроется Markdown; поменяйте строку там — карта обновится
- [ ] Ещё раз Ctrl+E — скрыть

## 8. Сохранение и справка
- [ ] Ctrl+S — сохранить карту (спросит имя), Ctrl+P — экспорт в PDF
- [ ] F1 или «?» — справка: все клавиши и синтаксис

## 9. Отдельные графы и кусты
> Для этого раздела нужен горизонтальный вид. Если на панели написано «Горизонтально», нажмите эту кнопку.
- [ ] Нажмите «Добавить начальный узел», введите имя и нажмите Enter — рядом появится отдельный граф
- [ ] На новом корне нажмите Tab, назовите ветку и подтвердите Enter. На этой ветке нажмите Enter, создайте вторую ветку и подтвердите Enter
- [ ] На второй ветке нажмите Alt+← — она уйдёт в отдельный куст слева. Нажмите →, чтобы выбрать корень, и ←, чтобы вернуться в левый куст
- [ ] Нажмите «Свернуть ветки» — останутся корни и их прямые ветки. Нажмите «Развернуть ветки», чтобы снова увидеть все уровни; списки под узлами не меняются
`;
const src = $('src'), svg = $('map'), menu = $('menu');
const PALETTE = ['#e15759', '#f28e2b', '#edc948', '#59a14f', '#76b7b2', '#4e79a7', '#b07aa1', '#ff9da7', '#9c755f', '#555555'];
const HELP = `# Mind Map

## Мышь
- двойной клик — правка названия или списка
- правый клик — меню ветки
- клик по кружку — свернуть ветку
- колесо, щипок тачпада, Ctrl+= / Ctrl+- — масштаб; тащить ветку — порядок и уровень, пустое место — сдвиг

## Клавиши
- Tab / Enter — дочерняя / соседняя ветка
- Shift+Enter — список под узлом (строка = пункт, «1. » в начале — нумерованный)
- F2 / Ctrl+Enter — правка, Del — удалить
- Shift+↑ / Shift+↓ — свернуть / развернуть список под выделенным узлом
- стрелки — навигация, Alt+стрелки — перемещение
- Ctrl+E — исходник, Ctrl+P — PDF
- F1 — справка, «Файл → Обучение» — учебная карта

## Список под узлом
> - мелкий шрифт под названием
> - ▾ сворачивает, ▸ разворачивает
> - в Markdown: «> - пункт»

## Ссылки и флажки
> Заметка под узлом — строки «> текст» в Markdown.
- [сайт](https://markmap.js.org) — в браузере
- [папка](~/) — переход в файловый менеджер, [ветка](#мышь) — к узлу
- файл или ссылку можно бросить на узел
- [ ] флажок — клик ставит отметку
`;

let root, file = null, dirty = false, sel = null, clip = null, editing = null;
let lastMd = '', undo = [], redo = [];
const parents = new Map();
const MAX_BUSHES = RADIAL_DIRECTIONS.length;
const isForest = () => root.virtual && root.children.some((n) => n.radial);
const isTop = (n) => n === root || (isForest() && parents.get(n) === root);
const isRadial = (n) => n.radial && isTop(n);
const hasRadial = () => root.radial || isForest();
const bushParent = (n) => { const p = parents.get(n); return p?.kind === 'h' && !p.virtual && isTop(p) ? p : null; };
const implicitBushes = (n) => n.radial && !n.children.some((c) => c.bush != null);
const bushId = (n, i, implicit) => n.bush ?? (implicit ? Math.min(i, MAX_BUSHES - 1) : 0);
function bushes(p) {
  const implicit = implicitBushes(p);
  return groupBushes(p.children, (n, i) => bushId(n, i, implicit));
}
let recent = [];
try { recent = JSON.parse(localStorage.recentFiles || '[]'); if (!Array.isArray(recent)) recent = []; } catch { /* хранилище недоступно — история будет только в этой сессии */ }
function saveRecent() { try { localStorage.recentFiles = JSON.stringify(recent); } catch { /* не запомнится между запусками — не беда */ } }
function rememberFile(f) {
  recent = [{ path: f.path, name: f.name }, ...recent.filter((r) => r.path !== f.path)].slice(0, 10);
  saveRecent();
}

// ---------- мост к оболочке (GTK / macOS), команды — web/BRIDGE.md ----------
const bridge = window.bridge = {
  n: 0, p: {},
  call(cmd, args = {}) {
    const h = window.webkit?.messageHandlers?.app;
    if (!h) return Promise.resolve(null);
    return new Promise((r) => { const id = ++this.n; this.p[id] = r; h.postMessage(JSON.stringify({ id, cmd, args })); });
  },
  reply(id, v) { this.p[id]?.(v); delete this.p[id]; },
};

// ---------- отрисовка ----------
const mm = new Markmap(svg, { duration: orcaEditor ? 0 : 250, color: (d) => d.payload?.color || defaultOptions.color(d) });
mm.svg.on('dblclick.zoom', null);
// масштаб в f раз вокруг точки окна (щипок тачпада приходит из GTK) или вокруг центра карты (клавиши)
window.zoomBy = (f, x, y) => {
  const r = svg.getBoundingClientRect();
  mm.svg.call(mm.zoom.scaleBy, f, x == null ? null : [x - r.left, y - r.top]);
};
// WKWebView (macOS): щипок приходит жестом gesture*, а не колесом
let pinch = 1;
document.addEventListener('gesturestart', (e) => { e.preventDefault(); pinch = 1; });
document.addEventListener('gesturechange', (e) => { e.preventDefault(); zoomBy(e.scale / pinch, e.clientX, e.clientY); pinch = e.scale; });
// список под чертой: место в раскладке — по полной высоте узла (название + список),
// а «якорь» (черта, кружок, связи) — по низу названия; список под чертой.
// foreignObject растягиваем на полную высоту: WebKit при сдвиге полотна перерисовывает только
// его границы, и вылезающий за них список оставлял следы на старом месте
const relayout = mm._relayout.bind(mm);
let titleH = new Map();   // высота названия узла с заметками, чтобы связь не входила в заметку
mm._relayout = () => {
  relayout();
  const full = [];
  titleH = new Map();
  mm.g.selectAll('g.markmap-node > foreignObject').each(function (d) {
    const t = this.querySelector('.mm-notes') && this.querySelector('.mm-t');
    if (t) {
      full.push([this, d.state.size[1]]);
      titleH.set(d, t.offsetHeight);
      if (!mm.options.vertical) d.state.rect.height = t.offsetHeight;
    }
  });
  if (mm.options.vertical) mm.state.rect = layoutOutline(mm.state.data);
  layoutGraphs(mm.state.data, mm.options.vertical, mm.state);
  // renderData синхронно после _relayout ставит height = rect.height и cx кружка = width/2 — перебиваем следом
  queueMicrotask(() => {
    full.forEach(([fo, h]) => fo.setAttribute('height', h));
    mm.g.selectAll('g.markmap-node').classed('mm-forest-root', (d) => d.payload.forest && !d.payload.ref.note && !d.payload.ref.notes?.length)
      .classed('mm-forest-notes', (d) => d.payload.forest);
    mm.g.selectAll('.markmap-link').classed('mm-forest-link', (d) => !!d.source.payload.forest);
    mm.g.selectAll('g.markmap-node > circle').attr('cx', (d) => mm.options.vertical ? STEM : d.state.mirrored ? 0 : d.state.rect.width);
    // Вложенный g не участвует в vendor-join прямых line-детей узла.
    mm.g.selectAll('g.markmap-node').each(function (d) {
      let l = this.querySelector(':scope > g > line.mm-left');
      if (!mm.options.vertical) { l?.parentNode.remove(); return; }
      if (!l) {
        const w = document.createElementNS(svg.namespaceURI, 'g');
        l = document.createElementNS(svg.namespaceURI, 'line');
        l.setAttribute('class', 'mm-left');
        w.appendChild(l);
        this.appendChild(w);
      }
      const lw = mm.options.lineWidth(d);
      l.setAttribute('x1', -1); l.setAttribute('x2', -1);
      l.setAttribute('y1', 0); l.setAttribute('y2', d.state.rect.height + lw / 2);
      l.setAttribute('stroke', mm.options.color(d)); l.setAttribute('stroke-width', lw);
    });
  });
};
// вендор рисует связи д3-кривой через transition; в вертикальном — заменяем ортогональным путём
const ortho = (d) => {
  const s = d.source.state.rect, c = d.target.state.rect;
  return `M ${s.x + STEM} ${s.y + s.height + mm.options.lineWidth(d.source) / 2} V ${c.y + (titleH.get(d.target) || c.height) / 2} H ${c.x}`;
};
const transition = mm.transition.bind(mm);
mm.transition = (sel) => {
  const t = transition(sel);
  if (sel.nodes().some((n) => n.classList?.contains('markmap-link'))) {
    const attr = t.attr.bind(t);
    t.attr = (name, value) => name !== 'd' ? attr(name, value) : attr(name, function (d, i, nodes) {
      if (mm.options.vertical) return ortho(d);
      return graphLink(d, mm.options.lineWidth) ?? value.call(this, d, i, nodes);
    });
  }
  return t;
};
mm.handleClick = (e, d) => {
  e.stopPropagation();   // кружок меняет свёртку, а не выделение — оно служит якорем
  if (orcaEditor?.readOnly || findD(d.payload.ref) !== d) return;
  return fitAfterFold(async () => {
    await mm.toggleNode(d, e.ctrlKey || e.metaKey);
    (function sync(x) { x.payload.ref.fold = !!x.payload.fold; x.children?.forEach(sync); })(d);
    await commit(false);
  }, d.payload.ref);
};

// под названием мелким шрифтом: заметка (абзац) и список, ▾/▸ сворачивает список
function notesHtml(n) {
  if (!n.notes?.length && !n.note) return '';
  const para = n.note ? `<div class="mm-para">${html(n.note)}</div>` : '';
  const items = !n.notes?.length ? '' : `<div class="mm-items"><span class="mm-nt" data-nt title="${t('Свернуть/развернуть список')}">${n.notesFold ? '▸' : '▾'} ${n.notes.length}</span>`
    + (n.notesFold ? '' : (n.notesOl ? `<ol start="${n.notesOl}">` : '<ul>') + n.notes.map((t) => `<li>${tf.md.renderInline(t) || '&nbsp;'}</li>`).join('')
      + (n.notesOl ? '</ol>' : '</ul>')) + '</div>';
  return `<div class="mm-notes">${para}${items}</div>`;
}
const CB_RE = /^\[([ xX])\]\s+/;   // флажок: «- [ ] дело», «- [x] сделано»
function titleHtml(n, num, radiant) {
  const cb = n.text.match(CB_RE), on = cb && cb[1] !== ' ';
  return `<div class="mm-t${on ? ' mm-done' : ''}${radiant ? ' mm-start' : ''}">` + (num ? `<span class="mm-num">${num}.</span> ` : '')
    + (cb ? `<span class="mm-cb" data-cb title="${t('Отметить')}">${on ? '☑' : '☐'}</span> ${html(n.text.slice(cb[0].length))}` : html(n.text)) + '</div>';
}
function toINode(n, parent, inh, num, bush) {
  if (parent) parents.set(n, parent);
  const color = n.color || inh, radial = isRadial(n), forest = n === root && isForest();
  const implicit = radial && implicitBushes(n);
  const children = n.children.map((c, i) => toINode(c, n, color, n.ol && n.ol + i, radial ? bushId(c, i, implicit) : undefined));
  return { content: titleHtml(n, num, radial) + notesHtml(n), children,
    payload: { ref: n, fold: !forest && n.fold && n.children.length ? 1 : 0, color, radial, forest, bush } };
}
async function draw(fit) {
  parents.clear();
  await mm.setData(toINode(root));
  if (fit) await mm.fit();
  await highlight();
  updateListsBtn();
  updateBranchesBtn();
}
function findD(n, d = mm.state.data) {
  if (d.payload.ref === n) return d;
  for (const c of d.children) {
    const match = findD(n, c);
    if (match) return match;
  }
  return null;
}
const findEl = (n) => mm.findElement(findD(n))?.g;
const highlight = () => mm.setHighlight((sel && findD(sel)) || null);

function visibleAnchor(n) {
  let visible = n;
  for (let p = parents.get(n); p; p = parents.get(p)) if (p.fold && !(p === root && isForest())) visible = p;
  return visible;
}
const anchorPoint = (d) => {
  const r = d.state.rect;
  return [r.x + r.width / 2, r.y + (titleH.get(d) || r.height) / 2];
};
async function fitAfterFold(change, target = root) {
  const map = root, selected = sel, before = lastMd;
  while (!isTop(target)) target = parents.get(target);
  const anchor = visibleAnchor(selected || (target === root && isForest() ? root.children[0] : target));
  const previous = d3.zoomTransform(svg).apply(anchorPoint(findD(anchor)));
  await change();
  if (root !== map || sel !== selected || lastMd === before) return;
  const visible = visibleAnchor(anchor);
  if (selected && sel !== visible) { sel = visible; await highlight(); }
  const d = findD(visible); if (!d || (selected && sel !== visible)) return;
  const [x, y] = anchorPoint(d);
  const { width, height } = svg.getBoundingClientRect();
  if (!width || !height) return;
  const { x1, y1, x2, y2 } = mm.state.rect;
  const { fitRatio, maxInitialScale } = mm.options;
  const k = Math.min(width * fitRatio / (x2 - x1), height * fitRatio / (y2 - y1), maxInitialScale);
  // Якорь остаётся на месте, пока это не мешает вписать всю видимую карту.
  const offset = (want, a, b, size) => {
    const pad = size * (1 - fitRatio) / 2;
    return Math.max(pad - a * k, Math.min(size - pad - b * k, want));
  };
  const transform = d3.zoomIdentity.translate(
    offset(previous[0] - x * k, x1, x2, width),
    offset(previous[1] - y * k, y1, y2, height),
  ).scale(k);
  return mm.transition(mm.svg).call(mm.zoom.transform, transform).end().catch(() => {});   // прерывается новым жестом
}

// ---------- состояние и история ----------
function setDirty(v) {
  dirty = v; setBase();
  if (orcaEditor) { if (v) orcaEditor.change(lastMd); }
  else bridge.call('state', { dirty, name: file?.name || t('Без имени') });
}
function commit(render = true) {
  const md = mdtree.serialize(root);
  if (md === lastMd) return Promise.resolve();
  undo.push(lastMd); redo = []; lastMd = src.value = md; setDirty(true);
  return render ? draw() : Promise.resolve();
}
function restore(md) { root = mdtree.parse(md); lastMd = src.value = md; sel = null; setDirty(true); draw(); }
function undoFn() { if (undo.length) { redo.push(lastMd); restore(undo.pop()); } }
function redoFn() { if (redo.length) { undo.push(lastMd); restore(redo.pop()); } }

let srcTimer;
function flushSrc() {
  clearTimeout(srcTimer);
  if (src.value === lastMd) return;
  undo.push(lastMd); redo = []; lastMd = src.value; root = mdtree.parse(lastMd); sel = null; setDirty(true); return draw();
}
src.addEventListener('input', () => { clearTimeout(srcTimer); srcTimer = setTimeout(flushSrc, 300); });
// граница исходник | карта: тянуть мышью; исходнику ≥ 120px, карте ≥ 200px; ширина запоминается (localStorage)
const srcWidth = (w) => { src.style.width = Math.max(120, Math.min(w, innerWidth - 200)) + 'px'; };
try { if (+localStorage.srcWidth) srcWidth(+localStorage.srcWidth); } catch { /* хранилище недоступно — ширина по умолчанию */ }
$('split').addEventListener('pointerdown', (e) => {
  const bar = e.currentTarget, move = (ev) => srcWidth(ev.clientX - src.getBoundingClientRect().left);
  e.preventDefault(); bar.setPointerCapture(e.pointerId); bar.addEventListener('pointermove', move);
  bar.addEventListener('pointerup', () => {
    bar.removeEventListener('pointermove', move);
    try { localStorage.srcWidth = parseInt(src.style.width); } catch { /* не запомнится — не беда */ }
  }, { once: true });
});

function loadMd(md, f) {
  file = f; root = mdtree.parse(md); lastMd = src.value = md; undo = []; redo = []; sel = null;
  setDirty(false);
  return draw(true);
}
const fromTree = (t, depth = 0) => ({ text: t.text || '', kind: depth < 2 ? 'h' : 'li', color: t.color || undefined,
  fold: !!t.fold, ...(t.notes?.length && { notes: t.notes }), children: (t.children || []).map((c) => fromTree(c, depth + 1)) });
// ponytail: в .mm/.opml/.xmind одно поле заметок — заметка-абзац уходит туда первыми строками списка (без потерь, но без различия)
const toTree = (n) => ({ text: n.text, color: n.color || null, fold: !!n.fold,
  notes: [...(n.note ? n.note.split('\n') : []), ...(n.notes || [])], children: n.children.map(toTree) });
const extOf = (p) => /\.[^./]*$/.exec(p)?.[0].toLowerCase() || '';
// файл от оболочки: {path, name, data: base64 | null — файла ещё нет}
async function loadFile(r) {
  let md;
  try {
    const b = r.data == null ? null : formats.unb64(r.data), f = formats[extOf(r.path)];
    md = !b ? `# ${r.name.replace(/(\.mm)?\.[^.]*$/, '')}\n` : f ? mdtree.serialize(fromTree(await f.read(b)))
      : new TextDecoder('utf-8', { fatal: true }).decode(b);
  } catch (e) { return bridge.call('error', { text: `${r.name}: ${e.message}` }); }   // карта в редакторе цела
  if (r.data != null) rememberFile(r);
  return loadMd(md, { path: r.path, name: r.name });
}
window.openFile = async (r) => { if (await confirmDiscard()) await loadFile(r); };   // файл из Finder при открытом окне

// ---------- операции над ветками ----------
const newNode = (kind = 'li') => ({ text: t('Новая ветка'), kind, children: [] });
async function added(c) {
  sel = c; await commit();
  const d = findD(c); if (d) await mm.ensureVisible(d);
  startEdit(c);
}
async function addGraph() {
  await flushSrc();
  const n = { text: t('Новый начальный узел'), kind: 'h', radial: true, children: [] };
  if (root.virtual && !root.children.length && !root.note && !root.notes?.length) {
    if (root.front) n.front = root.front;
    root = n;
  } else {
    if (!root.virtual) {
      const { front } = root; delete root.front;
      root = { text: '', kind: 'h', virtual: true, front, children: [root] };
    }
    root.children.push(n);
  }
  return added(n);
}
function insertBranch(p, n, peer, index = p.children.length) {
  if (isRadial(p)) {
    if (implicitBushes(p)) p.children.forEach((c, i) => { c.bush = bushId(c, i, true); });
    n.bush = (peer || p.children[0])?.bush ?? 0;
  } else delete n.bush;
  p.children.splice(index, 0, n);
}
function addChild(n) {
  const c = newNode(); insertBranch(n, c); n.fold = false; return added(c);
}
function addSibling(n) {
  if (isTop(n)) return addChild(n);
  const p = parents.get(n), c = newNode(n.kind === 'h' ? 'h' : 'li');
  insertBranch(p, c, n, p.children.indexOf(n) + 1); added(c);
}
function remove(n) {
  const p = parents.get(n); if (!p) return;
  const i = p.children.indexOf(n); p.children.splice(i, 1);
  if (p === root && root.virtual && root.children.length === 1 && !root.note && !root.notes?.length) {
    const only = root.children[0];
    if (only.kind !== 'p') { if (root.front) only.front = root.front; root = only; }
  }
  sel = p.children[i] || p.children[i - 1] || p; commit();
}
function neighbor(n, dir) {
  const p = parents.get(n); if (!p) return;
  const group = !mm.options.vertical && bushParent(n) && isRadial(p)
    ? bushes(p).find((g) => g.includes(n)) : p.children;
  return group[group.indexOf(n) + dir];
}
function move(n, dir) {
  const other = neighbor(n, dir); if (!other) return;
  const siblings = parents.get(n).children, i = siblings.indexOf(n), j = siblings.indexOf(other);
  [siblings[i], siblings[j]] = [other, n]; commit();
}
function outdent(n) {
  const p = parents.get(n), g = p && parents.get(p); if (!g || isTop(p)) return;
  p.children.splice(p.children.indexOf(n), 1); insertBranch(g, n, p, g.children.indexOf(p) + 1); commit();
}
function indent(n) {
  const p = parents.get(n); if (!p || isTop(n)) return;
  const prev = neighbor(n, -1); if (!prev) return;
  p.children.splice(p.children.indexOf(n), 1); insertBranch(prev, n); prev.fold = false; commit();
}
const canSplitBush = (groups, group) => groups.length < MAX_BUSHES && group.length > 1;
function planBushMove(groups, n, dest) {
  const from = groups.findIndex((group) => group.includes(n));
  const to = dest ? groups.findIndex((group) => group.includes(dest)) : groups.length;
  if (from < 0 || to < 0 || from === to || (!dest && !canSplitBush(groups, groups[from]))) return null;
  const removed = groups[from].length === 1 ? from : -1;
  return { to, removed, count: groups.length + Number(!dest) - Number(removed !== -1) };
}
async function changeBush(n, dest) {
  const p = bushParent(n); if (!p) return;
  const groups = bushes(p), plan = planBushMove(groups, n, dest); if (!plan) return;
  const { to, removed } = plan, slot = (i) => i - (removed !== -1 && i > removed ? 1 : 0);
  const target = slot(to);
  p.radial = true;
  groups.forEach((group, i) => {
    const index = slot(i);
    for (const c of group) c.bush = c === n ? target : index;
  });
  sel = n; await commit();
  const d = findD(n); if (sel === n && d) await mm.ensureVisible(d);
}
const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
const dot = ([x, y], [a, b]) => x * a + y * b;
const arrowSymbol = (x, y) => x ? (x < 0 ? '←' : '→') : (y < 0 ? '↑' : '↓');
const bushSide = (arrow) => RADIAL_DIRECTIONS.findIndex((ray) => dot(ray, arrow) === 1);
function otherBush(n, groups, arrow) {
  const group = groups[bushSide(arrow)];
  return group && !group.includes(n) ? group[0] : null;
}
const branchFlow = (n) => findD(n)?.state.flow || ARROWS.ArrowRight;
function moveByArrow(n, arrow, repeat) {
  const p = !mm.options.vertical && bushParent(n);
  const radial = dot(arrow, branchFlow(n));
  if (p) {
    if (repeat) return;
    const groups = bushes(p);
    if (radial < 0 && canSplitBush(groups, groups.find((group) => group.includes(n)))) return changeBush(n, null);
    const dest = otherBush(n, groups, arrow) || (radial < 0 ? groups.find((group) => !group.includes(n))?.[0] : null);
    if (dest) return changeBush(n, dest);
  }
  if (radial < 0) return outdent(n);
  if (radial > 0) return indent(n);
  return move(n, arrow[0] + arrow[1]);
}
function aimBush(n, arrow) {
  const p = bushParent(n); if (!p || mm.options.vertical) return;
  const groups = bushes(p), i = bushSide(arrow);
  if (i <= groups.length) return changeBush(n, groups[i]?.[0]);
}
function setColor(n, c) { if (c) n.color = c; else delete n.color; commit(); }
function toggle(n) {
  if (n.children.length) return fitAfterFold(() => { n.fold = !n.fold; return commit(); }, n);
}
function foldAll(v) {
  return fitAfterFold(() => {
    (function walk(n, depth) {
      if (n.children.length) n.fold = v && depth > 0;
      for (const c of n.children) walk(c, depth + 1);
    })(root, isForest() ? -1 : 0);
    return commit();
  });
}
const branchesBtn = $('branchesBtn');
function branchFoldAction() {
  let canExpand = false;
  for (const graph of isForest() ? root.children : [root]) {
    if (graph.fold && graph.children.length) canExpand = true;
    for (const branch of graph.children) {
      if (!branch.children.length) continue;
      if (!graph.fold && !branch.fold) return true;
      canExpand = true;
    }
  }
  return canExpand ? false : null;
}
function updateBranchesBtn() {
  const action = branchFoldAction();
  branchesBtn.disabled = action === null;
  branchesBtn.textContent = action === false ? t('Развернуть ветки') : t('Свернуть ветки');
}
// нумеровать можно только пункты списка: заголовки и абзацы среди дочерних становятся пунктами
function setOl(n) { if (n.ol) delete n.ol; else { n.ol = 1; n.children.forEach((c) => { c.kind = 'li'; }); } commit(); }
function toggleCheck(n) { n.text = n.text.replace(CB_RE, (m, c) => `[${c === ' ' ? 'x' : ' '}] `); commit(); }
function setCheck(n, on) { n.text = on ? '[ ] ' + n.text : n.text.replace(CB_RE, ''); commit(); }
function setNotesFold(n, v) { if (n.notes?.length && n.notesFold !== v) { n.notesFold = v; commit(); } }
function toggleNotes(n) { setNotesFold(n, !n.notesFold); }
// панельная кнопка «Свернуть/развернуть списки»: состояние списков по карте и массовая свёртка — один commit
const listsBtn = $('listsBtn');
const notesStats = () => {
  let total = 0, folded = 0;
  (function w(n) { if (n.notes?.length) { total++; folded += !!n.notesFold; } n.children.forEach(w); })(root);
  return { total, folded };
};
function foldAllNotes(v) {
  (function w(n) { if (n.notes?.length) n.notesFold = v; n.children.forEach(w); })(root);
  commit();
}
function updateListsBtn() {
  const { total, folded } = notesStats();
  listsBtn.disabled = !total;
  listsBtn.textContent = folded < total ? t('Свернуть списки') : t('Развернуть списки');
}
const copy = (n) => { clip = structuredClone(n); };
const cut = (n) => { copy(n); remove(n); };
function paste(n) { if (!clip) return; const c = structuredClone(clip); delete c.radial; if (clip.radial) c.kind = 'li'; insertBranch(n, c); n.fold = false; sel = c; commit(); }
function pickColor(n) {
  const inp = Object.assign(document.createElement('input'), { type: 'color', value: n.color || '#4e79a7' });
  inp.addEventListener('change', () => setColor(n, inp.value));
  inp.click();
}

// ---------- правка текста прямо на карте ----------
// редактируется сам элемент узла (contenteditable): шрифт, масштаб и сдвиг полотна — как у карты
const div = (cls) => Object.assign(document.createElement('div'), { className: cls });
function startEdit(n, list = false) {   // list: true — весь список одним полем (строка = пункт), 'note' — заметка, иначе название
  const el = findEl(n); if (!el) return;
  const cls = list === 'note' ? 'mm-para' : list ? 'mm-items' : 'mm-t';
  let box = el.querySelector('.' + cls), created = null;
  if (!box) {   // заметки или списка ещё нет — пустое поле под чертой
    box = div(cls);
    let host = el.querySelector('.mm-notes');
    if (!host) { host = created = div('mm-notes'); el.querySelector('.mm-t').after(host); } else created = box;
    if (cls === 'mm-para') host.prepend(box); else host.append(box);
  }
  editing = { n, list, box, created, html: box.innerHTML };
  box.textContent = list === 'note' ? n.note || '' : list ? (n.notes || []).map((t, i) => (n.notesOl ? `${n.notesOl + i}. ` : '') + t).join('\n') : n.text;
  box.dataset.ph = list === 'note' ? t('Заметка · Shift+Enter — новая строка, Enter — готово') : list ? t('Пункт на строку · Shift+Enter — новая строка, Enter — готово') : '';
  box.classList.add('mm-edit');
  box.contentEditable = 'plaintext-only';
  box.onmousedown = (e) => e.stopPropagation();   // не отдавать d3-zoom: иначе мышью не поставить каретку
  box.focus();
  const r = document.createRange(); r.selectNodeContents(box); if (list) r.collapse(false);
  getSelection().removeAllRanges(); getSelection().addRange(r);
}
function endEdit(ok) {
  if (!editing) return;
  const { n, list, box, created, html } = editing; editing = null;
  const v = box.innerText;
  box.removeAttribute('contenteditable'); box.classList.remove('mm-edit'); box.onmousedown = null;
  if (created) created.remove(); else box.innerHTML = html;   // вид — из модели; изменения придут через commit
  if (!ok) return;
  if (!list) { const t = v.trim(); if (t !== n.text) { n.text = t; delete n.virtual; commit(); } return; }
  const lines = v.split('\n').map((l) => l.trim()).filter(Boolean);
  if (list === 'note') {
    const t = lines.join('\n'); if (t === (n.note || '')) return;
    if (t) n.note = t; else delete n.note;
    return commit();
  }
  const items = lines.map((l) => l.replace(/^(?:[-*+]|\d{1,9}[.)])\s+/, '')).filter(Boolean);
  const ol = lines[0]?.match(/^(\d{1,9})[.)]\s/), olv = ol ? +ol[1] : undefined;   // «1. » в первой строке — нумерованный
  if (items.join('\n') === (n.notes || []).join('\n') && olv === n.notesOl) return;
  if (olv) n.notesOl = olv; else delete n.notesOl;
  if (items.length) { n.notes = items; n.notesFold = false; } else { delete n.notes; delete n.notesFold; delete n.notesOl; }   // пустое поле = убрать список
  commit();
}
svg.addEventListener('focusout', (e) => { if (e.target === editing?.box) endEdit(true); });
svg.addEventListener('keydown', (e) => {
  if (!editing || e.key === 'F1') return;   // F1 — справка: правку завершит toggleHelp
  e.stopPropagation();
  // название, список, заметка: Enter — готово, Shift+Enter — новая строка (новый пункт списка)
  const done = e.key === 'Enter' && !e.shiftKey;
  if (done) { e.preventDefault(); endEdit(true); }
  else if (e.key === 'Escape') endEdit(false);
});

// ---------- ссылки, картинки, перетаскивание ----------
// относительные пути (картинки) — от папки карты
const base = document.head.appendChild(document.createElement('base'));
function setBase() {
  const d = file?.path?.slice(0, file.path.lastIndexOf('/') + 1);
  if (d) base.href = 'file://' + d.split('/').map(encodeURIComponent).join('/'); else base.removeAttribute('href');
}
const slug = (s) => s.toLowerCase().trim().replace(/[^\p{L}\p{N}\s_-]/gu, '').replace(/\s+/g, '-');
const plain = (t) => { const d = div(''); d.innerHTML = html(t.replace(CB_RE, '')); return d.textContent; };
async function followLink(href) {
  if (href.startsWith('#')) {   // [текст](#название-узла): переход к узлу, свёрнутые предки раскрываются
    let id = href.slice(1); try { id = decodeURIComponent(id); } catch { /* как есть */ }
    let n = null; const s = slug(id);
    (function w(x) { if (!n && slug(plain(x.text)) === s) n = x; else x.children.forEach(w); })(root);
    if (!n) return;
    let p = parents.get(n), open = false;
    for (; p; p = parents.get(p)) if (p.fold) {
      if (orcaEditor?.readOnly) return;
      p.fold = false; open = true;
    }
    if (open) await commit();
    return go(n);
  }
  if (orcaEditor) return orcaEditor.openLink(href);
  const r = await bridge.call('link', { href, base: file?.path || null });   // сайт — браузер, файл — файловый менеджер, карта — сюда
  if (r && await confirmDiscard()) loadFile(r);
}
// картинка догрузилась — пересчитать размеры узлов (markmap меряет их при отрисовке)
let imgTimer;
svg.addEventListener('load', (e) => { if (e.target.tagName === 'IMG') { clearTimeout(imgTimer); imgTimer = setTimeout(() => mm.renderData(), 50); } }, true);
// брошенный файл/ссылка -> дочерняя ветка-ссылка; путь внутри папки карты — относительный
window.dropUris = (uris, n = sel || defaultDropTarget()) => {
  if (!n || !uris.length) return;
  const dir = file?.path?.slice(0, file.path.lastIndexOf('/') + 1);
  for (const u of uris) {
    let text = `<${u}>`;
    if (u.startsWith('file:')) {
      const p = decodeURIComponent(new URL(u).pathname), rel = dir && p.startsWith(dir) ? p.slice(dir.length) : p;
      const name = (p.split('/').filter(Boolean).pop() || p).replace(/[[\]]/g, '\\$&'), href = /[\s()<>]/.test(rel) ? `<${rel}>` : rel;
      text = (/\.(png|jpe?g|gif|webp|svg)$/i.test(p) ? '!' : '') + `[${name}](${href})`;
    }
    insertBranch(n, { text, kind: 'li', children: [] });
  }
  n.fold = false; sel = n.children.at(-1); commit();
};
const defaultDropTarget = () => isForest() ? root.children[0] : root;
document.addEventListener('dragover', (e) => { if (e.target !== src) e.preventDefault(); });
document.addEventListener('drop', (e) => {
  if (orcaEditor) { e.preventDefault(); return; }
  if (e.target === src) return;
  e.preventDefault();
  const uris = (e.dataTransfer.getData('text/uri-list') || e.dataTransfer.getData('text/plain')).split(/\r?\n/)
    .map((l) => l.trim()).filter((l) => /^[a-z][\w+.-]*:\S+$/i.test(l));
  if (uris.length) dropUris(uris, nodeAt(e) || defaultDropTarget());
});

// ---------- мышь ----------
const nodeAt = (e) => e.target.closest?.('g.markmap-node')?.__data__.payload.ref;
// где внутри узла: false — название, true — список, 'note' — заметка
const inNotes = (e) => (e.target.closest?.('.mm-para') ? 'note' : !!e.target.closest?.('.mm-notes'));
svg.addEventListener('click', (e) => {
  sel = nodeAt(e) || null;
  const a = e.target.closest?.('a[href]');
  if (orcaEditor && sel && !a) svg.focus({ preventScroll: true });
  if (a) { e.preventDefault(); highlight(); followLink(a.getAttribute('href')); }
  else if (!orcaEditor?.readOnly && sel && e.target.closest('[data-nt]')) toggleNotes(sel);
  else if (!orcaEditor?.readOnly && sel && e.target.closest('[data-cb]')) toggleCheck(sel);
  else highlight();
});
// capture: markmap глушит всплытие dblclick на тексте узла (foreignObject)
svg.addEventListener('dblclick', (e) => {
  if (orcaEditor?.readOnly) return;
  if (performance.now() - helpClosed < 600) return;   // двойной клик мимо справки: первый закрыл её, второй — не правка
  const n = nodeAt(e);
  if (!n || e.target.closest('[data-nt], [data-cb], a') || editing?.box.contains(e.target)) return;   // в поле — выделение слова
  sel = n; highlight(); startEdit(n, inNotes(e));
}, true);
svg.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  if (orcaEditor?.readOnly) return;
  const n = nodeAt(e);
  if (!n) return showMenu(canvasMenu(), e);
  sel = n; highlight();
  const w = inNotes(e);
  showMenu(w ? [{ t: w === 'note' ? t('Изменить заметку') : t('Изменить список'), k: t('Двойной клик'), f: () => startEdit(n, w) }, '-', ...nodeMenu(n)] : nodeMenu(n), e);
});

// ---------- «схватил и тащи»: порядок и уровень веток ----------
// первая треть названия цели по оси соседних веток — вставить перед ней, последняя — после, середина — дочерней
let drag = null, noClick = false;
const mark = document.body.appendChild(div('mm-drop'));
const bushOverlay = document.body.appendChild(div('mm-bush-overlay'));
function beginBushDrag() {
  const p = bushParent(drag.n);
  if (!p || mm.options.vertical) return;
  const groups = bushes(p), zones = [];
  groups.forEach((group, i) => {
    const dest = group[0], plan = planBushMove(groups, drag.n, dest);
    if (plan) zones.push({ dest, count: plan.count, direction: RADIAL_DIRECTIONS[i], label: `${t('Куст')} ${i + 1}` });
  });
  const plan = planBushMove(groups, drag.n, null);
  if (plan) zones.unshift({ dest: null, count: plan.count, direction: RADIAL_DIRECTIONS[groups.length], label: t('Новый куст') });
  if (!zones.length) return;
  const rays = Array.from({ length: MAX_BUSHES }, () => div('mm-bush-ray'));
  bushOverlay.append(...rays);
  for (const zone of zones) {
    zone.el = div('mm-bush-zone'); zone.el.textContent = zone.label;
    if (!zone.dest) zone.el.classList.add('new');
    bushOverlay.append(zone.el);
  }
  drag.bush = { p, zones, rays };
}
function bushDropAt(e) {
  if (!drag.bush) return null;
  const { p, zones, rays } = drag.bush;
  const bounds = svg.getBoundingClientRect();
  const r = findEl(p)?.querySelector('.mm-t').getBoundingClientRect();
  if (!r) return null;
  const x = r.x + r.width / 2, y = r.y + r.height / 2;
  bushOverlay.hidden = x < bounds.left || x > bounds.right || y < bounds.top || y > bounds.bottom;
  if (bushOverlay.hidden) return null;
  const radius = Math.max(96, r.width / 2 + 56);
  let active = null;
  for (const zone of zones) {
    const [dx, dy] = zone.direction, dist = radius + (zone.dest ? 0 : 24);
    const px = Math.max(bounds.left + 53, Math.min(bounds.right - 53, x + dx * dist));
    const py = Math.max(bounds.top + 17, Math.min(bounds.bottom - 17, y + dy * dist));
    Object.assign(zone.el.style, { left: `${px}px`, top: `${py}px` });
    const b = zone.el.getBoundingClientRect();
    if (!active && e.clientX >= b.left && e.clientX <= b.right && e.clientY >= b.top && e.clientY <= b.bottom) active = zone;
    zone.el.classList.toggle('active', zone === active);
  }
  const count = active?.count ?? 0;
  rays.forEach((ray, i) => {
    ray.hidden = i >= count;
    if (ray.hidden) return;
    const [dx, dy] = RADIAL_DIRECTIONS[i];
    Object.assign(ray.style, { left: `${x}px`, top: `${y}px`, width: `${radius - 23}px`, transform: `rotate(${Math.atan2(dy, dx)}rad)` });
  });
  return active && { bush: active.dest };
}
svg.addEventListener('mousedown', (e) => {
  noClick = false;
  if (orcaEditor?.readOnly || e.button !== 0 || editing || !e.target.closest('foreignObject') || e.target.closest('a, [data-nt], [data-cb]')) return;
  const n = nodeAt(e); if (!n || isTop(n)) return;   // за начальный узел двигается полотно
  e.stopPropagation();   // не отдавать d3-zoom: за ветку тащится ветка, а не полотно
  drag = { n, x: e.clientX, y: e.clientY };
}, true);
function dropAt(e) {
  const bush = bushDropAt(e);
  if (bush) { mark.style.display = 'none'; return bush; }
  const g = document.elementFromPoint(e.clientX, e.clientY)?.closest('g.markmap-node'); if (!g) return null;
  const t = g.__data__.payload.ref;
  for (let x = t; x; x = parents.get(x)) if (x === drag.n) return null;   // в себя и в своих потомков нельзя
  const r = g.querySelector('.mm-t').getBoundingClientRect();
  const across = g.__data__.state.ray?.[1];
  const k = across ? (e.clientX - r.left) / r.width : (e.clientY - r.top) / r.height;
  const where = isTop(t) ? 'in' : k < 1 / 3 ? 'before' : k > 2 / 3 ? 'after' : 'in';
  const fo = g.querySelector('foreignObject').getBoundingClientRect();
  if (across && where !== 'in') {
    Object.assign(mark.style, { display: 'block', left: `${where === 'before' ? r.left - 4 : r.right + 4}px`,
      top: `${r.top - 3}px`, width: '0', height: `${fo.bottom - r.top + 6}px` });
  } else {
    const edge = where === 'before' ? r.top - 3 : fo.bottom + 1;
    Object.assign(mark.style, { display: 'block', left: r.left - 4 + 'px', width: r.width + 8 + 'px',
      top: (where === 'in' ? r.top - 3 : edge) + 'px', height: where === 'in' ? r.height + 6 + 'px' : '0' });
  }
  mark.className = 'mm-drop ' + where + (across && where !== 'in' ? ' across' : '');
  return { t, where };
}
function endDrag() {
  clearInterval(drag?.scroll); drag?.ghost?.remove(); bushOverlay.replaceChildren();
  mark.style.display = 'none'; document.body.classList.remove('dragging'); drag = null;
}
// автопрокрутка: курсор ближе EDGE к краю полотна — полотно едет туда, чем ближе, тем быстрее
const EDGE = 40, SPEED = 18;   // px зоны, px за такт (~60 в секунду)
function autoScroll() {
  const r = svg.getBoundingClientRect(), { clientX: x, clientY: y } = drag.at;
  const v = (d) => (d < EDGE ? SPEED * (1 - Math.max(d, 0) / EDGE) : 0);
  const dx = v(x - r.left) - v(r.right - x), dy = v(y - r.top) - v(r.bottom - y);
  if (!dx && !dy) return;
  const k = d3.zoomTransform(svg).k;
  mm.svg.call(mm.zoom.translateBy, dx / k, dy / k);   // translateBy — в единицах карты, а сдвиг нужен в пикселях экрана
  drag.to = dropAt(drag.at);   // цели под курсором сместились
  if (!drag.to) mark.style.display = 'none';
}
document.addEventListener('mousemove', (e) => {
  if (!drag) return;
  if (!(e.buttons & 1)) return endDrag();   // кнопку отпустили за окном
  if (!drag.ghost) {
    if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 5) return;   // ещё клик, а не перетаскивание
    drag.ghost = document.body.appendChild(div('mm-ghost')); drag.ghost.textContent = plain(drag.n.text);
    document.body.classList.add('dragging'); getSelection().removeAllRanges();
    beginBushDrag();
  }
  Object.assign(drag.ghost.style, { left: e.clientX + 12 + 'px', top: e.clientY + 8 + 'px' });
  drag.at = { clientX: e.clientX, clientY: e.clientY };
  drag.scroll ||= setInterval(autoScroll, 16);
  drag.to = dropAt(e);
  if (!drag.to) mark.style.display = 'none';
});
document.addEventListener('mouseup', () => {
  if (!drag) return;
  const { n, ghost, to } = drag; endDrag();
  if (!ghost) return;
  if (orcaEditor?.readOnly) return;
  noClick = true;   // отпускание после перетаскивания — не клик по узлу под курсором
  if (to && 'bush' in to) changeBush(n, to.bush);
  else if (to) moveTo(n, to);
});
// выделенный текст узла браузер тащит сам (нативный drag) — тогда mousemove не приходят; пока тащим ветку — запрещено
svg.addEventListener('dragstart', (e) => { if (drag) e.preventDefault(); });
svg.addEventListener('click', (e) => {
  if (noClick || performance.now() - helpClosed < 600) { noClick = false; e.stopImmediatePropagation(); }
}, true);
function moveTo(n, { t, where }) {
  const p = parents.get(n), q = where === 'in' ? t : parents.get(t);
  if (isRadial(p) && implicitBushes(p)) p.children.forEach((c, i) => { c.bush = bushId(c, i, true); });
  p.children.splice(p.children.indexOf(n), 1);
  if (where === 'in') {
    const sib = t.children[0]; insertBranch(t, n); t.fold = false; n.kind = sib?.kind || 'li';
  } else {
    insertBranch(q, n, t, q.children.indexOf(t) + (where === 'after')); n.kind = t.kind;
  }
  sel = n; commit();   // то же место — commit ничего не запишет
}

// ---------- контекстное меню ----------
function bushMenu(n, groups, inward) {
  if (!groups) return [];
  const dis = !canSplitBush(groups, groups.find((group) => group.includes(n)));
  const items = groups.flatMap((group, i) => {
    if (group.includes(n)) return [];
    const arrow = RADIAL_DIRECTIONS[i], mod = !dis && dot(inward, arrow) === 1 ? 'Ctrl+Shift' : 'Alt';
    const dest = group[0], k = mm.options.vertical ? '' : `${mod}+${arrowSymbol(...arrow)}`;
    return [{ t: `${t('Перенести в куст:')} ${i + 1} · ${plain(dest.text)}`, k, f: () => changeBush(n, dest) }];
  });
  const k = mm.options.vertical || dis ? '' : `Alt+${arrowSymbol(...inward)}`;
  return [{ t: t('Выделить в отдельный куст'), k, dis, f: () => changeBush(n, null) }, ...items, '-'];
}
function nodeMenu(n) {
  const p = parents.get(n), [dx, dy] = branchFlow(n);
  const owner = bushParent(n), groups = owner && bushes(owner);
  const inward = [-dx, -dy], before = dy ? ARROWS.ArrowLeft : ARROWS.ArrowUp, after = dy ? ARROWS.ArrowRight : ARROWS.ArrowDown;
  const alt = (arrow) => !mm.options.vertical && groups && otherBush(n, groups, arrow) ? '' : `Alt+${arrowSymbol(...arrow)}`;
  const sw = document.createElement('div'); sw.className = 'sw';
  for (const c of PALETTE) {
    const s = document.createElement('span'); s.style.background = c; s.title = c;
    s.onclick = () => { hideMenu(); setColor(n, c); }; sw.append(s);
  }
  return [
    ...bushMenu(n, groups, inward),
    { t: t('Добавить дочернюю ветку'), k: 'Tab', f: () => addChild(n) },
    { t: t('Добавить соседнюю ветку'), k: 'Enter', f: () => addSibling(n), dis: isTop(n) },
    { t: t('Переименовать'), k: 'F2', f: () => startEdit(n) },
    { t: n.notes?.length ? t('Изменить список') : t('Добавить список'), k: 'Shift+Enter', f: () => startEdit(n, true) },
    { t: n.notesFold ? t('Развернуть список') : t('Свернуть список'), f: () => toggleNotes(n), dis: !n.notes?.length },
    { t: n.notesOl ? t('Список: маркеры') : t('Список: нумерация'), f: () => { if (n.notesOl) delete n.notesOl; else n.notesOl = 1; commit(); }, dis: !n.notes?.length },
    { t: n.ol ? t('Ветки: маркеры') : t('Ветки: нумерация'), f: () => setOl(n), dis: !n.children.length },
    { t: n.note ? t('Изменить заметку') : t('Добавить заметку'), f: () => startEdit(n, 'note') },
    { t: CB_RE.test(n.text) ? t('Убрать флажок') : t('Добавить флажок'), f: () => setCheck(n, !CB_RE.test(n.text)) },
    '-', { t: t('Цвет ветки'), dis: true }, { el: sw },
    { t: t('Другой цвет…'), f: () => pickColor(n) },
    { t: t('Сбросить цвет'), f: () => setColor(n, null), dis: !n.color },
    '-',
    { t: n.fold ? t('Развернуть') : t('Свернуть'), k: t('Пробел'), f: () => toggle(n), dis: !n.children.length },
    { t: dy ? t('Переместить влево') : t('Переместить вверх'), k: alt(before), f: () => move(n, -1), dis: !neighbor(n, -1) },
    { t: dy ? t('Переместить вправо') : t('Переместить вниз'), k: alt(after), f: () => move(n, 1), dis: !neighbor(n, 1) },
    { t: t('Повысить уровень'), k: p && !isTop(p) ? `Alt+${arrowSymbol(-dx, -dy)}` : '', f: () => outdent(n), dis: !p || isTop(p) },
    { t: t('Понизить уровень'), k: alt([dx, dy]), f: () => indent(n), dis: isTop(n) || !neighbor(n, -1) },
    '-',
    { t: t('Копировать ветку'), k: 'Ctrl+C', f: () => copy(n) },
    { t: t('Вырезать ветку'), k: 'Ctrl+X', f: () => cut(n), dis: !p },
    { t: t('Вставить как дочернюю'), k: 'Ctrl+V', f: () => paste(n), dis: !clip },
    '-',
    { t: t('Удалить ветку'), k: 'Del', f: () => remove(n), dis: !p },
  ];
}
function recentMenu() {
  const d = document.createElement('details'); d.className = 'recent';
  d.append(Object.assign(document.createElement('summary'), { textContent: t('Недавние') }));
  for (const r of recent.length ? recent : [null]) {
    const item = document.createElement('div'); item.className = 'it' + (r ? '' : ' dis');
    item.textContent = r ? r.name : t('Нет недавних файлов');
    if (r) {
      item.title = r.path;
      item.onclick = () => { hideMenu(); openRecent(r); };
    }
    d.append(item);
  }
  return d;
}
async function openRecent(r) {
  if (!(await confirmDiscard())) return;
  const f = await bridge.call('link', { href: r.path.split('/').map(encodeURIComponent).join('/') });
  if (f) await loadFile(f);
}
const fileMenu = () => [
  { t: t('Справка'), k: 'F1', f: cmds.help },
  { t: t('Обучение'), f: cmds.tutorial },
  '-',
  { t: t('Новый'), k: 'Ctrl+N', f: cmds.new },
  { t: t('Открыть…'), k: 'Ctrl+O', f: cmds.open },
  { el: recentMenu() },
  '-',
  { t: t('Сохранить'), k: 'Ctrl+S', f: cmds.save },
  { t: t('Сохранить как…'), k: 'Ctrl+Shift+S', f: cmds.saveAs },
  '-',
  { t: t('Экспорт в PDF…'), k: 'Ctrl+P', f: cmds.pdf },
  '-',
  { t: t('Выход'), k: 'Ctrl+Q', f: cmds.quit },
];
const canvasMenu = () => [
  { t: t('Добавить начальный узел'), f: addGraph },
  { t: t('Вписать в окно'), k: 'Ctrl+0', f: cmds.fit },
  { t: t('Развернуть всё'), f: () => foldAll(false) },
  { t: t('Свернуть всё'), f: () => foldAll(true) },
  ...(orcaEditor ? [] : [
    '-',
    { t: src.classList.contains('hidden') ? t('Показать исходник') : t('Скрыть исходник'), k: 'Ctrl+E', f: cmds.toggleSrc },
    { t: t('Экспорт в PDF…'), k: 'Ctrl+P', f: cmds.pdf },
  ]),
];
function showMenu(items, e) {
  menu.replaceChildren(); menu.dataset.owner = '';
  for (const it of items) {
    if (it === '-') { menu.append(document.createElement('hr')); continue; }
    if (it.el) { menu.append(it.el); continue; }
    const d = document.createElement('div');
    d.className = 'it' + (it.dis ? ' dis' : '');
    d.append(Object.assign(document.createElement('span'), { textContent: it.t }),
      Object.assign(document.createElement('kbd'), { textContent: keys(it.k || '') }));
    if (!it.dis) { d.tabIndex = -1; d.onclick = () => { hideMenu(); it.f(); }; }
    menu.append(d);
  }
  menu.style.display = 'block';
  const r = menu.getBoundingClientRect();
  menu.style.left = Math.max(0, Math.min(e.clientX, innerWidth - r.width - 4)) + 'px';
  menu.style.top = Math.max(0, Math.min(e.clientY, innerHeight - r.height - 4)) + 'px';
}
const hideMenu = () => { menu.style.display = 'none'; };
menu.addEventListener('keydown', (e) => {
  if (!['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) return;
  e.preventDefault(); e.stopPropagation();
  if (e.key === 'Enter' || e.key === ' ') return e.target.click();
  const items = [...menu.querySelectorAll('.it:not(.dis)')], i = items.indexOf(e.target);
  items[(i + (e.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length]?.focus();
});
// capture: d3-zoom на холсте глушит всплытие mousedown
document.addEventListener('mousedown', (e) => { if (!menu.contains(e.target) && e.target.id !== 'fileBtn') hideMenu(); }, true);
window.addEventListener('blur', hideMenu);

// ---------- файлы и экспорт ----------
const confirmDiscard = async () => !dirty || await bridge.call('confirm', { text: t('Несохранённые изменения будут потеряны. Продолжить?') });
async function write(path) {
  flushSrc();
  if (formats[extOf(path)] && hasRadial()) return bridge.call('error', { text: t('Карты с начальными узлами сохраняются в Markdown (.mm.md).') });
  const f = formats[extOf(path)], data = f ? f.write(toTree(root)) : new TextEncoder().encode(lastMd);
  const r = await bridge.call('save', { path, data: formats.b64(data) });
  if (r) { file = r; setDirty(false); rememberFile(r); }
}
async function exportPdf(path) {
  const g = mm.g.node().getBBox(), s = mm.state.rect, pad = 20;
  const b = { x: Math.min(g.x, s.x1), y: Math.min(g.y, s.y1) };
  b.width = Math.max(g.x + g.width, s.x2) - b.x; b.height = Math.max(g.y + g.height, s.y2) - b.y;
  const clone = svg.cloneNode(true);
  clone.removeAttribute('id');
  clone.querySelector('g').removeAttribute('transform');
  clone.querySelector('.markmap-highlight')?.replaceChildren();
  const w = b.width + 2 * pad, h = b.height + 2 * pad;
  // размер страницы задаёт оболочка (1 CSS px = 0.2646 мм); viewBox вписывает карту в неё
  clone.setAttribute('viewBox', `${b.x - pad} ${b.y - pad} ${w} ${h}`);
  clone.setAttribute('width', w); clone.setAttribute('height', h);
  $('print').replaceChildren(clone);
  await bridge.call('pdf', { path, w, h, name: (file?.name || 'mindmap').replace(/\.[^.]+$/, '') + '.pdf' });
  $('print').replaceChildren();
}
const cmds = {
  async new() { if (await confirmDiscard()) loadMd(`# ${t('Новая карта')} <!-- markmap: radial -->\n`, null); },
  addGraph,
  async open() { if (!(await confirmDiscard())) return; const r = await bridge.call('open'); if (r) loadFile(r); },
  async save() { await flushSrc(); if (file && !(hasRadial() && formats[extOf(file.path)])) await write(file.path); else await cmds.saveAs(); },
  async saveAs() {
    await flushSrc();
    const name = (hasRadial() && formats[extOf(file?.path || '')]) ? file.name.replace(/\.[^.]+$/, '.mm.md') : file?.name || 'mindmap.mm.md';
    const p = await bridge.call('save_dialog', { name }); if (p) await write(p);
  },
  pdf: () => exportPdf(null),
  async orientation() {
    const vertical = !mm.options.vertical;
    mm.setOptions({ vertical });
    $('orientationBtn').textContent = vertical ? t('Горизонтально') : t('Вертикально');
    await mm.renderData();
    await mm.fit();
  },
  toggleSrc() { src.classList.toggle('hidden'); $('srcBtn').classList.toggle('on'); if (!src.classList.contains('hidden')) src.focus(); },
  file() {   // повторный клик по «Файл» закрывает меню
    if (menu.style.display === 'block' && menu.dataset.owner === 'file') return hideMenu();
    const r = $('fileBtn').getBoundingClientRect();
    showMenu(fileMenu(), { clientX: r.left, clientY: r.bottom + 2 }); menu.dataset.owner = 'file';
  },
  help: () => toggleHelp(),
  async tutorial() { if (await confirmDiscard()) { toggleHelp(false); loadMd(keys(T['@tutorial'] || TUTORIAL), null); } },   // не файл: «Сохранить» спросит имя
  quit: () => bridge.call('quit'),   // закрытие окна в оболочке спросит про несохранённое
  fit: () => mm.fit(),
  zoomIn: () => zoomBy(1.25), zoomOut: () => zoomBy(0.8),
  undo: undoFn, redo: redoFn,
  toggleBranches: () => { const action = branchFoldAction(); if (action !== null) return foldAll(action); },
  toggleLists: () => { const { total, folded } = notesStats(); if (total) foldAllNotes(folded < total); },
};
document.querySelectorAll('#bar button, #help [data-cmd]').forEach((b) => { b.onclick = () => cmds[b.dataset.cmd](); });

// ---------- справка (F1) ----------
const help = $('help');
let helpClosed = 0;
function toggleHelp(v = help.hidden) {
  help.hidden = !v;
  $('bar').inert = $('main').inert = v;   // фокус (Tab) не уходит под затемнение
  if (v) { hideMenu(); if (editing) endEdit(true); help.querySelector('.hbox').focus(); }
}
// клик мимо окна; второй клик двойного (если он был) карта не получает — ни правки, ни смены выделения
help.addEventListener('click', (e) => { if (e.target === help) { toggleHelp(false); helpClosed = performance.now(); } });
help.querySelector('.x').onclick = () => toggleHelp(false);

// ---------- клавиатура ----------
document.addEventListener('keydown', (e) => {
  if (!help.hidden) {   // справка поверх: клавиши карты не действуют
    if (e.key === 'Escape' || e.key === 'F1') { e.preventDefault(); toggleHelp(false); }
    return;
  }
  if (e.key === 'F1' && !orcaEditor) { e.preventDefault(); return toggleHelp(true); }
  if (e.key === 'Escape') { hideMenu(); endDrag(); }
  const c = e.ctrlKey || e.metaKey;
  const physical = { Equal: '=', NumpadAdd: '+', Minus: '-', NumpadSubtract: '-', NumpadEnter: 'Enter' }[e.code] || e.code.replace(/^(Key|Digit)/, '');
  const k = (/^[a-z]$/i.test(e.key) ? e.key : physical || e.key).toLowerCase();   // латинская раскладка — по букве; остальные — по физической клавише
  if (orcaEditor && c && ['n', 'o', 's', 'p', 'q', 'e'].includes(k)) return;
  if (c) {
    const m = { n: cmds.new, o: cmds.open, s: e.shiftKey ? cmds.saveAs : cmds.save, p: cmds.pdf, q: cmds.quit, e: cmds.toggleSrc, 0: cmds.fit,
      '=': cmds.zoomIn, '+': cmds.zoomIn, '-': cmds.zoomOut }[k];
    if (m) { e.preventDefault(); m(); return; }
  }
  if (e.target === src || editing) return;   // в текстовых полях — штатное поведение
  if (!c && !e.altKey && ['Enter', ' '].includes(e.key)
    && (e.target === $('addGraphBtn') || (orcaEditor && e.target.closest?.('#bar button')))) return;
  const n = sel;
  if (orcaEditor?.readOnly) {
    if (n && !c && !e.altKey && !e.shiftKey && ARROWS[e.key]) { e.preventDefault(); goByArrow(n, ARROWS[e.key]); }
    return;
  }
  if (n && !c && (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10'))) {
    const r = findEl(n)?.getBoundingClientRect(); if (!r) return;
    e.preventDefault();
    showMenu(nodeMenu(n), { clientX: r.left, clientY: r.bottom });
    menu.querySelector('.it:not(.dis)')?.focus();
    return;
  }
  const arrow = ARROWS[e.key];
  if (n && !c && e.altKey && !e.shiftKey && arrow) {
    e.preventDefault(); moveByArrow(n, arrow, e.repeat);
    return;
  }
  if (n && c && e.shiftKey && !e.altKey && arrow && !mm.options.vertical && bushParent(n)) {
    e.preventDefault(); if (!e.repeat) aimBush(n, arrow);
    return;
  }
  if (n && !c && !e.shiftKey && !e.altKey && arrow) {
    e.preventDefault(); goByArrow(n, arrow);
    return;
  }
  const act = c ? { enter: n && (() => startEdit(n)), z: e.shiftKey ? redoFn : undoFn, y: redoFn, c: n && (() => copy(n)), x: n && (() => cut(n)), v: n && (() => paste(n)) }[k]
    : !e.altKey && n && {
      Tab: () => addChild(n), Enter: () => (e.shiftKey ? startEdit(n, true) : addSibling(n)), Delete: () => remove(n), F2: () => startEdit(n), ' ': () => toggle(n),
      ArrowUp: e.shiftKey && (() => setNotesFold(n, true)),
      ArrowDown: e.shiftKey && (() => setNotesFold(n, false)),
    }[e.key];
  if (act) { e.preventDefault(); act(); }
});
function go(n, d = n && findD(n)) {
  if (!n) return;
  sel = n; mm.setHighlight(d || null);
  if (d) mm.ensureVisible(d);
}
// Навигация стрелками: сначала по структуре дерева, а если там некуда — по геометрии полотна.
const titleCenter = (d) => ({ x: d.state.rect.x + d.state.rect.width / 2, y: d.state.rect.y + (titleH.get(d) || d.state.rect.height) / 2 });
function goByArrow(n, arrow) {
  const origin = findD(n); if (!origin) return;
  const [dx, dy] = arrow, o = titleCenter(origin);
  const select = (d) => go(d.payload.ref, d);
  const parent = (d) => {
    const p = parents.get(d.payload.ref);
    return p && !(p === root && isForest()) ? findD(p) : null;
  };
  const nearestAcross = (kids, axis, ray) => {
    let best, gap = Infinity;
    for (const d of kids) {
      if (ray && d.state.ray !== ray) continue;
      const distance = Math.abs(titleCenter(d)[axis] - o[axis]);
      if (distance < gap) { best = d; gap = distance; }
    }
    return best;
  };

  if (origin.payload.radial && !mm.options.vertical) {
    const heading = !origin.payload.fold && nearestAcross(origin.children, dx ? 'y' : 'x', RADIAL_DIRECTIONS[bushSide(arrow)]);
    if (heading) return select(heading);
  } else if (origin.state.ray && dot(origin.state.ray, arrow) < 0) {
    return select(parent(origin));
  } else if (dx) {
    // Северный и южный кусты раскрываются вправо, западный — влево.
    const outward = origin.state.flow?.[0] || 1;
    const target = dx === outward
      ? !origin.payload.fold && nearestAcross(origin.children, 'y')
      : !origin.state.ray && parent(origin);
    if (target) return select(target);
  } else {
    for (let current = origin, p; (p = parent(current)); current = p) {
      const y = titleCenter(current).y, ray = current.state.ray;
      // У заголовков общий родитель в Markdown, но соседи по ряду — только в том же кусте.
      if (ray?.[1]) break;
      let best, ahead = Infinity, gap = Infinity;
      for (const d of p.children) {
        if (d === current || d.state.ray !== ray) continue;
        const c = titleCenter(d), step = (c.y - y) * dy, across = Math.abs(c.x - o.x);
        if ((c.y - o.y) * dy > 0 && step > 0 && (step < ahead || (step === ahead && across < gap))) {
          best = d; ahead = step; gap = across;
        }
      }
      if (best) return select(best);
    }
  }
  if (dy) {
    // Структура закончилась: ближайший к вертикали узел в указанную сторону относительно всего полотна.
    let best, bestScore = Infinity;
    (function visit(d) {
      if (d !== origin && !d.payload.forest) {
        const c = titleCenter(d), ahead = (c.y - o.y) * dy;
        if (ahead > 0) {
          const score = ahead + Math.abs(c.x - o.x) * 3;
          if (score < bestScore) { best = d; bestScore = score; }
        }
      }
      if (!d.payload.fold) d.children.forEach(visit);
    })(mm.state.data);
    if (best) select(best);
    return;
  }
  // Структура закончилась: ближайший к горизонтали узел в указанную сторону.
  const reach = origin.state.rect.width / 2;
  let best, bestScore = Infinity, aligned = false;
  (function visit(d) {
    if (d !== origin && !d.payload.forest) {
      const c = titleCenter(d), ahead = (c.x - o.x) * dx - reach - d.state.rect.width / 2;
      if (ahead >= 0) {
        const gap = Math.abs(c.y - o.y), same = gap <= (titleH.get(d) || d.state.rect.height) / 2;
        const score = ahead + gap * 2;
        if ((same && !aligned) || (same === aligned && score < bestScore)) { best = d; bestScore = score; aligned = same; }
      }
    }
    if (!d.payload.fold) d.children.forEach(visit);
  })(mm.state.data);
  if (best) select(best);
}

// ---------- старт ----------
async function start() {
  if (orcaEditor) return orcaEditor.start((md) => loadMd(md, null), () => endEdit(true));
  const init = await bridge.call('ready', { recent: recent.map((r) => r.path) });
  if (init?.recent) {   // недавних, которых больше нет на диске (перенесены, удалены), — в списке не остаётся
    const onDisk = new Set(init.recent);
    recent = recent.filter((r) => onDisk.has(r.path)); saveRecent();
  }
  if (init?.file) await loadFile(init.file);
  else {
    if (!init?.pdf && recent[0]) await openRecent(recent[0]);
    if (!file) await loadMd(keys(T['@help'] || HELP), null);
  }
  if (init?.pdf) { await new Promise((r) => setTimeout(r, 400)); await exportPdf(init.pdf); }
}
start();
