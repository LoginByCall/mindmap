#!/usr/bin/env python3
"""Build the local Orca plugin folder from the shared desktop UI."""

from pathlib import Path
from shutil import copyfile
from tempfile import TemporaryDirectory


def build(root):
    web = root / 'web'
    dist = root / 'dist'
    out = dist / 'orca-mind-map'
    files = {Path(name): web / name for name in (
        'app.js', 'mdtree.js', 'formats.js', 'radial.js', 'orca-merge.js', 'orca.js', 'icon.svg',
        'vendor/d3.min.js', 'vendor/markmap-lib.js', 'vendor/markmap-view.js',
        'vendor/LICENSE.d3', 'vendor/LICENSE.markmap',
    )}
    files.update((p.relative_to(web), p) for p in (web / 'lang').glob('*.json'))
    files[Path('orca-plugin.json')] = root / 'orca' / 'orca-plugin.json'
    files[Path('LICENSE')] = root / 'LICENSE'
    dirs = {Path('lang'), Path('vendor')}
    entry = Path('index.html')
    html = (web / entry).read_text(encoding='utf-8')
    marker = '<script src="vendor/d3.min.js"></script>'
    if html.count(marker) != 1:
        raise SystemExit(f'Expected exactly one {marker} in web/index.html')
    html = html.replace(marker, '<script src="orca-merge.js"></script>\n'
                        '<script src="orca.js"></script>\n' + marker)

    for path in (dist, out, *(out / d for d in dirs)):
        if path.is_symlink() or (path.exists() and not path.is_dir()):
            raise SystemExit(f'Not a real directory: {path}')
    for path in out.rglob('*'):
        rel = path.relative_to(out)
        if path.is_symlink() or not (rel in dirs or (rel in files or rel == entry) and path.is_file()):
            raise SystemExit(f'Refusing to modify a package folder with unexpected content: {path}')

    dist.mkdir(exist_ok=True)
    with TemporaryDirectory(prefix='.orca-mind-map-', dir=dist) as tmp:
        stage = Path(tmp)
        for d in dirs:
            (stage / d).mkdir()
        for rel, src in files.items():
            copyfile(src, stage / rel)
        (stage / entry).write_text(html, encoding='utf-8')
        out.mkdir(exist_ok=True)
        for d in dirs:
            (out / d).mkdir(exist_ok=True)
        for rel in (*files, entry):
            (stage / rel).replace(out / rel)
    return out


if __name__ == '__main__':
    print(build(Path(__file__).resolve().parent.parent))
