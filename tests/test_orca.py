"""python3 tests/test_orca.py - smoke-тест порта Orca (web/orca.js) в headless Chrome со подставным SDK.

Скрипты загружаются в порядке orca/build.py. Подставной SDK и остановка
requestAnimationFrame имитируют загрузку в изолированном фрейме Orca.
"""

import os, re, shutil, subprocess, sys, tempfile

here = os.path.dirname(os.path.abspath(__file__))
chrome = shutil.which('google-chrome') or shutil.which('chromium') or sys.exit('нужен google-chrome или chromium')


def run(check='orca-smoke.js'):
    with tempfile.TemporaryDirectory() as d:
        web = os.path.join(d, 'web')
        shutil.copytree(os.path.join(here, '..', 'web'), web)
        shutil.copy(os.path.join(here, 'orca-mock.js'), web)
        shutil.copy(os.path.join(here, check), web)
        p = os.path.join(web, 'index.html')
        html = open(p, encoding='utf-8').read()
        marker = '<script src="vendor/d3.min.js"></script>'
        assert html.count(marker) == 1, marker
        html = html.replace(marker, '<script>let frameId = 0; window.requestAnimationFrame = () => ++frameId;</script>\n'
                            '<script src="orca-mock.js"></script>\n<script src="orca-merge.js"></script>\n'
                            '<script src="orca.js"></script>\n' + marker)
        app = '<script src="app.js"></script>'
        html = html.replace(app, app + f'<script src="{check}"></script>')
        open(p, 'w', encoding='utf-8').write(html)
        out = subprocess.run([chrome, '--headless=new', '--disable-gpu', '--no-sandbox', '--allow-file-access-from-files',
                              f'--user-data-dir={d}/prof', '--window-size=1200,800', '--virtual-time-budget=25000',
                              '--enable-logging=stderr', '--v=0', '--dump-dom', 'file://' + p],
                             capture_output=True, text=True, timeout=120).stderr
        lines = re.findall(r'SMOKE ([^"]*)', out)
        print('\n'.join(lines))
        return 'ALL PASSED' in lines


sys.exit(0 if run() else 1)
