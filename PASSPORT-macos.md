# Паспорт задачи: Mind Map для macOS

**Статус:** закрыта. Выпущены v0.4.0 (macOS) и v0.4.1 (сопровождение). Установлено: этот ПК (Ubuntu, .deb) — 0.4.9 [измерено: 2026-12-09]; iMac (`/Applications/MindMap.app`) — 0.4.5 [измерено: 2026-12-07].

## Критические требования (дословно)

- «И затем портируй версию для mac os»
- Оболочка: «Swift + WKWebView»
- Распространение: «Без подписи»
- Проверка: «Импользуй мой iMac (посмотри в проекте AnyPC»

## Критерии приёмки

| # | Критерий | Проверка |
|---|---|---|
| M1 | `.app` запускается на iMac (macOS 14, x86_64), стартовая карта видна за ≤ 3 с | запуск по ssh + скриншот `screencapture` |
| M2 | Открытие и сохранение `.mm.md`, `.md`, `.mm`, `.opml`, `.xmind` дают на Mac и Linux одинаковые байты (общий JS) | node-тест форматов + сравнение файлов с iMac |
| M3 | Экспорт в PDF: одна страница, нижняя и самая длинная ветки внутри страницы (как `tests/test_pdf.py`) | `MindMap.app/Contents/MacOS/mindmap --pdf` на iMac + pdftotext на Linux |
| M4 | Двойной клик по `.mm.md` / `.mm` / `.opml` / `.xmind` в Finder открывает карту | вручную на iMac (карточка) |
| M5 | Язык интерфейса — по языку системы (ru/en/es/fr/de/zh, прочие → en) | запуск с `-AppleLanguages '(de)'` |
| M6 | Сочетания с ⌘ вместо Ctrl (⌘S, ⌘Z, ⌘Q…); правка текста в полях: копирование, вставка, отмена | вручную + тест keydown с metaKey |
| M7 | Щипок тачпада/мыши Magic — масштаб карты, а не страницы | вручную на iMac |
| M8 | Linux-версия после переноса форматов в JS проходит все прежние тесты | прогон 6 тестов |
| M9 | `.dmg` ≤ 10 МБ; бинарник universal (x86_64 + arm64) | `lipo -info`, размер. arm64 — **не проверяется** (нет устройства) |
| M10 | README (6 языков): установка на Mac и первый запуск неподписанного приложения | ревью |

## Допущения

- [измерено: 2026-11-20, iMac] WKWebView на macOS 14 — `DecompressionStream('deflate-raw')` есть; WebKitGTK 2.52 — тоже (`.xmind` открывается в test_pdf.py).
- [ПРЕДПОЛОЖЕНИЕ] Щипок в WKWebView приходит в страницу событиями `gesturestart/gesturechange` → обработчик в app.js; проверка — ручная (M7), нужен трекпад (у Magic Mouse щипка нет).
- [измерено: 2026-11-20, iMac] Печать `printOperation` + `jobDisposition = .save` + `runModal(for:)` учитывает `@media print`, страница ровно w×h·0,75 pt, без множителя WebKitGTK (M3).
- [измерено: 2026-11-20, iMac] Со спящим дисплеем WebKit не рисует кадры — карта не достраивается, `--pdf` висит. Тест будит дисплей `caffeinate -u`.
- [измерено: 2026-11-20, iMac] `screencapture` по ssh без разрешения «Запись экрана» видит только обои → M1 снимает само приложение (`MINDMAP_SNAPSHOT`).
- [измерено: 2026-11-20, iMac] CLT 16.2: лишний `usr/include/swift/module.modulemap` (2023, ничей) ломает `import WebKit` → `-vfsoverlay` в macos/build.sh, root не нужен.
- [ПРЕДПОЛОЖЕНИЕ] Приложение, запущенное по ssh тем же пользователем (`open`), появляется в его графической сессии — iMac: пользователь `alexander` в консоли.
- [измерено: 2026-11-20, iMac] macOS 14.8.1 (23J30), x86_64, Command Line Tools без Xcode, Swift 6.0.3, SDK 15.2, python3 есть, node нет.
- Доступ: `ssh alexander@10.10.10.250` (с 2026-12-07, адрес выдан владельцем; ключ хоста тот же, en0 также отвечает на 192.168.88.250). Правило из AnyPC: сборку и проверку класть архивом в `/tmp/<каталог>` и после удалять.
- [измерено: 2026-12-07, iMac] Запертый экран (владелец не за консолью, `CGSSessionScreenIsLocked`): WebKit не достраивает карту — снимок окна пустой и у 0.4.2, и у 0.4.3, а `--pdf` висит (контроль на выпущенной 0.4.3 из /Applications). M1/M3/M5 в test_mac.py имеют смысл только при разблокированном экране; стартовая логика JS работает и под замком.
- [измерено: 2026-12-07, iMac] «Недавние» лежат в общем для всех копий приложения хранилище (по CFBundleIdentifier): `~/Library/WebKit/io.github.loginbycall.mindmap/WebsiteData/Default/<хеш>/<хеш>/LocalStorage/localstorage.sqlite3`, значение `recentFiles` — UTF-16LE. Тестовая копия писала в историю владельца; теперь запуски теста с `MINDMAP_TEST=1` (хранилище в памяти).
- [измерено: 2026-12-07, этот ПК] `~/.ssh/known_hosts` переписывается посторонним процессом: в 21:46 — изменение `ssh-keygen -R/-H`, в 22:14 — 33 записи заменены одной; запись iMac пропадает → `Host key verification failed`. Виновник не найден. Восстановление: `ssh-keyscan -t ed25519 192.168.88.250`, сверка отпечатка `SHA256:4cHMUiFjSd7IE8spZZA3Gm1PSTY01GlPJN+VSMH22eE`, `ssh-keygen -H`, дописать в known_hosts.

## Решение (ADR)

- **Контекст:** на macOS нет WebKit2GTK; интерфейс (`web/`) общий, оболочку пишем заново.
- **Варианты:** Python + pywebview (повтор `mindmap.py`, ~40 МБ) · Swift + WKWebView (нативно, ~3 МБ, форматы — в JS).
- **Выбор владельца:** Swift + WKWebView.
- **Следствия:** чтение/запись `.mm/.opml/.xmind` и разбор ссылок переезжают из `mindmap.py` в `web/formats.js`; обе оболочки только читают/пишут байты, показывают диалоги и печатают. Контракт моста `bridge.call(cmd, args)` — общий, описать в `web/BRIDGE.md`.

## Затронутые контракты

- Мост JS ⇄ оболочка (внутренний): `ready, state, quit, confirm, open, link, save_dialog, save, pdf` — меняется: `open/save` начинают передавать байты (base64 для `.xmind`), разбор форматов — в JS. NOTIFY.
- Форматы файлов (внешний, A2 #9): **не меняются** — байты на выходе должны совпасть с 0.3.2 (M2).

## Этапы

1. **Форматы в JS.** `web/formats.js`: `mm/opml/xmind` чтение/запись (XML — DOMParser/XMLSerializer; zip — свой store-only писатель + CRC32, чтение через `DecompressionStream`). Node-тест вместо `test_formats.py` на тех же данных + сравнение с выводом Python 0.3.2 байт-в-байт. `mindmap.py` отдаёт/принимает байты. Опыт на iMac: `DecompressionStream` в WKWebView. Конец этапа: M8.
2. **Контракт моста.** `web/BRIDGE.md` (≤ 1 стр.): команды, аргументы, ответы, что делает оболочка. Сочетания: ⌘ = Ctrl (app.js уже понимает `metaKey` в keydown, стр. ~605; проверить клик по кружку `e.ctrlKey` стр. 134), в справке на Mac «Ctrl+» → «⌘».
3. **Оболочка Swift.** `macos/main.swift` (~300 строк, один файл): NSApplication/NSWindow/WKWebView, `WKScriptMessageHandler` «app», NSOpenPanel/NSSavePanel, NSAlert, NSWorkspace (сайт — браузер, файл — `activateFileViewerSelecting`), печать в PDF, меню (приложение, «Правка» для полей ввода, ⌘Q), закрытие с вопросом о несохранённом, `application(_:open:)` для Finder, язык — `Locale.preferredLanguages`, словарь — `WKUserScript` до app.js, `--pdf` без окна для тестов.
4. **Сборка.** `macos/build.sh` на iMac по ssh: `swiftc` для x86_64 и arm64 → `lipo`, `.app` (Info.plist: типы файлов `*.mm.md`, `.mm`, `.opml`, `.xmind`; значок `.icns` из `web/icon.svg` — PNG делаем на Linux `rsvg-convert`, `iconutil` на Mac), `codesign -s -` (ad-hoc), `.dmg` через `hdiutil`. Забрать `.dmg` в `dist/`, `/tmp/<каталог>` на iMac удалить.
5. **Проверка на iMac.** Автоматически: M1 (запуск + `screencapture`), M3 (PDF), M5 (языки), M2 (файлы). Вручную — карточка ИЗМЕРЕНИЕ для владельца: M4, M6, M7, первый запуск неподписанного (Gatekeeper).
6. **Документы и выпуск.** README ×6 — раздел macOS; `.github` не нужен (сборка на iMac). Выпуск 0.4.0 — только по слову владельца.

## Лог решений

- [2026-11-20] ASK — оболочка Swift + WKWebView (владелец), вместо рекомендованного pywebview.
- [2026-11-20] ASK — без подписи Apple (владелец).
- [2026-11-20] ASK — проверка на iMac владельца по ssh (владелец), не GitHub Actions.
- [2026-11-20] AUTO — сборка тоже на iMac (CLT есть, Xcode не нужен); CI не заводим.
- [2026-11-20] AUTO — задача не влезала в остаток окна сессии 0.3.x: паспорт записан, работа — с новой сессии.
- [2026-11-20] NOTIFY — мост: `open/save/link/ready` передают байты base64, новая команда `error`, `openFile` (web/BRIDGE.md). Формат файлов не менялся: .mm/.opml байт-в-байт с 0.3.2.
- [2026-11-20] AUTO — `.xmind` пишется stored-zip (без сжатия): свой zip-писатель короче, чем deflate через CompressionStream с асинхронностью.
- [2026-11-20] AUTO — старый test_formats.py → tests/test_shell.py (оболочка) + tests/test_formats.py (JS); те же случаи ссылок — самотест Swift при сборке.
- [2026-11-20] AUTO — минимум macOS 11 (UTType, printOperation); на Mac несохранённое — точка в кнопке закрытия, без «●» в заголовке.
- [2026-11-20] AUTO — дефект (владелец, ИЗМЕРЕНИЕ #1): SIGSEGV при закрытии окна — окно освобождалось при закрытии, а applicationShouldTerminate обращался к нему. `isReleasedWhenClosed = false`; регрессия — test_mac.py закрывает окно и ждёт `exit: ok` (без исправления — FAIL).
- [2026-11-20] AUTO — владелец: граница «исходник | карта» не двигается — разделителя не было и на Linux (ширина 38 %). Добавлен `#split`, тянется мышью; регрессия — ui-input.mjs (настоящая мышь).
- [2026-11-20] ASK — владелец: «A, запоминай ширину и выпускай». Ширина исходника — в localStorage; переживает перезапуск в WebKitGTK и WKWebView [измерено: пробники, 2026-11-20]. Выпуск v0.4.0.
- [2026-11-20] AUTO — нестабильная проверка ui-smoke «markdown rendered in node» (фикс. 400 мс) → опрос до 3 с.
- [2026-11-20] AUTO — владелец: в Ubuntu App Center «??????» в описании. Причина — русское Description установленной 0.2.0 (App Center берёт описание из dpkg, кириллицу не показывает); в 0.3.0+ оно уже ASCII. Регрессия — test_shell.py (Description в build.sh только ASCII).
- [2026-11-20] AUTO — иконка, издатель, лицензия, дата в App Center для локального .deb — «Unknown» всегда: зашито в app-center (`AppTitle.fromLocalDeb`, `published => null`) и PackageKit apt (`"unknown"`, apt-job.cpp:806). Не чиним.
- [2026-11-20] AUTO — в .deb добавлено поле `Homepage` (ссылка «Developer website»).
- [2026-11-20] AUTO — «О программе» — строка «Mind Map <версия> · github.com/LoginByCall/mindmap» под заголовком справки, без перевода; отдельного окна нет. Версия — одна: `const VERSION` в web/app.js, build.sh и macos/build.sh берут её оттуда. Регрессия — ui-smoke.js.
- [2026-11-20] ASK — владелец: «выпускай 0.4.1». Выпуск v0.4.1 (.deb, .run, .dmg), установка на этом ПК (pkexec apt-get) и на iMac (замена .app по ssh).
- [2026-12-07] ASK — владелец: «собери сборку для MacOS и выложи в гитхаб». `MindMap-0.4.3.dmg` собран на iMac (`macos/`, `web/` без отличий от тега `v0.4.3`), 880 437 Б, sha256 `d43beb278e2f9f2d77c37bee54b9c38fdf0653cb2a952eb37e2a73faa7ab6dca`; test_mac.py — 15/15 (M1, M2, M3, M5, M9); актив загружен в v0.4.3 (digest на GitHub совпал), строка macOS — в заметках релиза.
- [2026-12-07] AUTO — `ssh` к iMac падал с «Host key verification failed»: в `~/.ssh/known_hosts` не было записи для `192.168.88.250`, ключ Мака был доверен под другим именем. Добавлена запись с тем же ключом. `/Applications/MindMap.app` на iMac (0.4.2) не менял.
- [2026-12-07] ASK — владелец: «обнови». На iMac `/Applications/MindMap.app` заменён 0.4.2 → 0.4.3: sha256 образа == опубликованному, байты == образу, `codesign --verify --deep --strict`, quarantine нет. Прежняя сборка до конца проверки лежала в `/tmp/mm-install/old` для отката.
- [2026-12-07] AUTO — при первом запуске обновлённого iMac модальное «Нет такого файла или папки», карта пустая, приложение не выходит (performClose под модальным окном): в «Недавних» были только `/tmp/mm-test/out.mm`, `out.opml`, `out.xmind` — следы тестов, а 0.4.3 при старте открывает последнюю. Из хранилища iMac удалены эти три записи (`srcWidth` сохранён, перед правкой — копия); дальше 0.4.3 стартует и выходит штатно.
- [2026-12-07] AUTO — дефект «старт с отсутствующим недавним файлом» (был в «Ожидает человека» как найденный по коду) исправлен: `ready` получает список недавних и возвращает только файлы, которые есть на диске; app.js вычёркивает остальные без диалога; контракт — `web/BRIDGE.md`. Регрессия: tests/ui-smoke.js (до исправления — FAIL «startup skips missing recent files…»), tests/test_shell.py, самотест Swift (поймал `isReadableFile` — истина и для папок). Проверено на iMac под замком: `bridge: ready {"recent":["/tmp/mm-install/dead.md"]}` → записи в списке нет, диалога нет, `exit: ok`.
- [2026-12-07] AUTO — test_mac.py не трогает «Недавние» владельца: `MINDMAP_TEST=1` → `WKWebsiteDataStore.nonPersistent()`; проверено: с флагом в хранилище ничего не остаётся, без — остаётся. `finally` добивает зависшие процессы теста (`[m]indmap`, чтобы не сопоставить сам ssh-шелл).
- [2026-12-07] ASK — владелец: «выпускай». Выпуск v0.4.4 (коммит 05cdb20, тег v0.4.4): полный test_mac.py 15/15 при разблокированном iMac, Linux-проверки зелёные; `.deb`, `.run`, `.dmg` опубликованы, sha256 == digest на GitHub; установка на ПК (pkexec apt-get, 0.4.3 → 0.4.4) и на iMac (замена .app: байты == образу, `codesign --verify --deep --strict`, quarantine нет, запуск — карта видна, штатный выход).
- [2026-12-07] ASK — владелец: «почини PDF в русской локали». Причина: `dgettext('gtk30','Print to File')` без контекста → «Печатать в файл», а виртуальный принтер GTK называется по msgctxt «printer» → «Print to File» в любой локали → «Printer not found». Исправлено на `dpgettext('gtk30','printer',…)`; `tests/test_pdf.py` (первый экспорт с LANGUAGE=ru) зелёный: pdf: ok (922x368 pt), контроль en тоже.
- [2026-12-07] ASK — владелец: «выпускай». Выпуск v0.4.5 (коммит 0e9ef52, тег v0.4.5): полный test_mac.py 15/15 на iMac, `test_pdf.py` в ru зелёный; `.deb`, `.run`, `.dmg` опубликованы, sha256 == digest на GitHub; установка на ПК (pkexec apt-get → 0.4.5, PDF из `/usr/bin/mindmap` в ru — 1 страница, ветки внутри) и на iMac (замена .app: байты == образу, подпись цела, quarantine нет, запуск — карта видна, штатный выход).

## Верификация

| # | Статус | Чем |
|---|---|---|
| M1 | ✓ V1 | test_mac.py: окно видно, снимок карты через 3 с |
| M2 | ✓ V1 | test_formats.py (байт-в-байт .mm/.opml), test_pdf.py (GTK), test_mac.py (Mac) |
| M3 | ✓ V1 | test_mac.py: 1 страница 850×368 pt, ветки внутри |
| M4 | ✓ V2 | владелец на iMac: «на мак ок» |
| M5 | ✓ V1 | test_mac.py: de, zh-Hans, ja→en, ru |
| M6 | ✓ V2 | подписи ⌘ — test_ui.py; поведение — владелец на iMac |
| M7 | ✓ V2 | владелец на iMac: «на мак ок» (пункт про щипок отдельно не подтверждался) |
| M8 | ✓ V1 | Linux: test_i18n, test_formats, test_shell, test_ui, test_pdf, mdtree, ui-input |
| M9 | ✓ V0 | .dmg 0,9 МБ, x86_64+arm64; arm64 не запускался |
| M10 | ✓ | README ×6, раздел macOS |
| Фикс старта = 0.4.4 | ✓ V1 | ui-smoke (2 новые проверки), test_shell, самотест Swift, Linux: 5 экспортов PDF в en; iMac под замком: вычеркивание пропавшего недавнего + штатный выход, изоляция MINDMAP_TEST (2026-12-07) |
| 0.4.4: M1, M2, M3, M5 на iMac | ✓ V1 | test_mac.py 15/15 на `dist/MindMap-0.4.4.dmg` при разблокированном экране (2026-12-07 23:07); снимок окна — карта видна |
| 0.4.5: PDF в ru-локали (Linux) | ✓ V1 | test_pdf.py (LANGUAGE=ru) зелёный; из установленного `/usr/bin/mindmap` — 1 страница, «отметку» и «сдвиг» внутри |
| 0.4.5: M1, M2, M3, M5 на iMac | ✓ V1 | test_mac.py 15/15 на `dist/MindMap-0.4.5.dmg` (2026-12-07 23:50, адрес 10.10.10.250); установленная копия — карта видна, `exit: ok` |

## СЛЕДУЮЩИЙ ШАГ

- Выпуск v0.4.5 полный (`.deb`, `.run`, `.dmg`, 2026-12-07); на этом ПК стоит 0.4.9 (Linux, 2026-12-09), на iMac — 0.4.5. Дефект старта при отсутствующем недавнем файле закрыт в 0.4.4, экспорт PDF в русской локали — в 0.4.5 (`test_pdf.py` зелёный).
- Следующий выпуск: поднять `VERSION` в web/app.js и номер в README ×6, `./build.sh`, `macos/build.sh`, `gh release create`.

## Ожидает человека

- M7 (щипок) отдельно не подтверждён.
- Глазами: справка (F1) на ПК и на iMac показывает версию 0.4.4, клик по ссылке открывает браузер (в настоящих окнах не проверялось).
- `~/.ssh/known_hosts` переписывается посторонним процессом (см. «Допущения»): если ssh к iMac опять падает с «Host key verification failed» — причина в этом. Решение за владельцем.

## Риски

- WKWebView печатает иначе, чем WebKitGTK → PDF обрезан/мелкий → митигация: метки-замер как в 0.3.2, тест M3 на iMac.
- arm64 не проверить → бинарник собираем universal, в README честно: «на Apple Silicon не проверено».
- Gatekeeper на новых macOS ужесточается (15+: только через «Настройки → Конфиденциальность») → инструкция в README; если откажет совсем — вопрос владельцу о Developer ID.
- Перенос форматов в JS ломает совместимость файлов → сравнение байт-в-байт с выводом 0.3.2 (M2) до замены Python-кода.
