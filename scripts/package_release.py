"""Build a buyer ZIP from an explicit list of distributable files."""
import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

root = Path(__file__).resolve().parents[1]
version = json.loads((root / 'package.json').read_text())['version']
output = root / 'releases' / f'relay-marketplace-{version}.zip'
output.parent.mkdir(exist_ok=True)
temporary = output.with_suffix('.tmp')
with ZipFile(temporary, 'w', ZIP_DEFLATED) as archive:
    for folder in ('src', 'server', 'dist'):
        for file in sorted((root / folder).rglob('*')):
            if file.is_file() and not any(part.startswith('.') for part in file.relative_to(root).parts):
                archive.write(file, 'application/' + file.relative_to(root).as_posix())
    for name in ('package.json', 'package-lock.json', 'tsconfig.json', 'vite.config.ts', 'index.html',
                 'README.md', 'LICENSE.txt', 'envato-edition', 'Dockerfile', 'compose.yaml',
                 '.dockerignore', '.env.example', 'public/favicon.png', 'scripts/package_release.py',
                 'documentation/index.html'):
        archive.write(root / name, 'application/' + name)
    archive.write(root / 'documentation/index.html', 'documentation/index.html')
    for package in ('react', 'react-dom', 'scheduler', 'tailwindcss'):
        matches = list((root / 'node_modules' / package).glob('LICENSE*'))
        if len(matches) != 1:
            raise ValueError(f'Check license files for {package}: {matches}')
        archive.write(matches[0], f'application/third-party-notices/{package}.txt')
temporary.replace(output)
print(output)
