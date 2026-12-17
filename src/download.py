"""Download public Kaggle CSVs without credentials; preserve compressed originals."""
import lzma
import hashlib
import io
import json
from pathlib import Path
import zipfile
import requests

ROOT = Path(__file__).resolve().parents[1]
FILES = ['transfers', 'players', 'clubs', 'competitions', 'games',
         'appearances', 'player_valuations', 'club_games']

def main():
    raw = ROOT / 'data/raw'
    raw.mkdir(parents=True, exist_ok=True)
    response = requests.get('https://www.kaggle.com/api/v1/datasets/list',
                            params={'search': 'davidcariboo/player-scores'}, timeout=60)
    response.raise_for_status()
    metadata = next(x for x in response.json() if x['ref'] == 'davidcariboo/player-scores')
    version = metadata['currentVersionNumber']
    (ROOT / 'reports/source_metadata.json').write_text(json.dumps(metadata, indent=2))
    manifest = {}
    for name in FILES:
        url = f'https://www.kaggle.com/api/v1/datasets/download/davidcariboo/player-scores/{name}.csv'
        r = requests.get(url, params={'datasetVersionNumber': version}, timeout=240)
        r.raise_for_status()
        content = r.content
        if content[:2] == b'PK':
            content = zipfile.ZipFile(io.BytesIO(content)).read(f'{name}.csv')
        if not content.splitlines()[0].count(b','):
            raise ValueError(f'Unexpected non-CSV response: {name}')
        (raw / f'{name}.csv.xz').write_bytes(lzma.compress(content, preset=1))
        (raw / f'{name}.csv.gz').unlink(missing_ok=True)
        manifest[name] = {'sha256_uncompressed': hashlib.sha256(content).hexdigest(),
                          'bytes_uncompressed': len(content), 'version': version, 'url': url}
        print('Downloaded', name, flush=True)
    (ROOT / 'reports/download_manifest.json').write_text(json.dumps(manifest, indent=2))

if __name__ == '__main__':
    main()
