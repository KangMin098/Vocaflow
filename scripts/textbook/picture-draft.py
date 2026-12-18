"""Build an internal, non-publishable illustration draft for the local admin studio.
Usage: python picture-draft.py manuscript.json results.json text-receipts/ art/ studio/ [--book draft.html] [--speech folder] [--complete]
The studio root should be the same local work/everyen-studio used by the admin API.
Existing snapshots are immutable. Files and receipts are not rights evidence.
"""
import argparse
from collections import Counter, defaultdict
from hashlib import sha256
import io
import json
import os
from pathlib import Path
import re
import tempfile

from PIL import Image, ImageStat


def require(condition, message):
    if not condition:
        raise ValueError(message)


def sha(b):
    return sha256(b).hexdigest()


def read(path):
    return json.loads(path.read_bytes())


def receipt(p):
    require(p.is_file() and not p.is_symlink(), 'missing receipt')
    r = read(p)
    require(r['session'] and r['models'] and all(m.lower().startswith('claude') for m in r['models'])
            and re.fullmatch('[0-9a-f]{64}', r['promptHash']), 'invalid Claude receipt')
    return r


def store(root, data, ext):
    key = sha(data)
    path = root / (key + ext)
    if not path.exists():
        with path.open('xb') as f:
            f.write(data)
    require(sha(path.read_bytes()) == key, 'changed snapshot')
    return key


def assemble(groups, results, texts, art, dest):
    require(len(groups) == 100 and len(results) == 1000, 'wrong inventory')
    images = defaultdict(list)
    for path in sorted(art.glob('vision-*.json')):
        review = receipt(path)
        for ident, check in review['result']['imageChecks'].items():
            require(check['judgment'] in ('hold', 'pass') and check['visualInspection'] is True
                    and check['reason'].strip(), 'incomplete image review')
            images[ident, check['image_sha256']].append((check, path))
    counts = Counter()
    rows = []
    seen = set()
    fingerprints = defaultdict(list)
    for group in groups:
        require(len(group['entries']) == 10, 'expected ten words')
        for entry in group['entries']:
            i = str(len(rows) + 1)
            fields = [group['topic']] + [entry[x].strip() for x in ('word', 'meaning', 'detail')]
            v = results[i]
            h = v['promptHash']
            require(v['row'] == fields and v['judgment'] == 'pass' and re.fullmatch('[a-f0-9]{64}', h),
                    'text changed or held')
            path = texts / (h + '.json')
            if not path.exists():
                path = texts / ('recheck-' + h + '.json')
            proof = receipt(path)
            require(proof['session'] == v['session'] and proof['promptHash'] == h
                    and proof['result']['checks'][i] == 'pass', 'text receipt mismatch')
            ident = sha(json.dumps(fields, ensure_ascii=False).encode())
            require(ident not in seen, 'duplicate word binding')
            seen.add(ident)
            row = dict(id=ident, topic=fields[0], word=fields[1], meaning=fields[2], cue=fields[3],
                       textReceipt=store(dest, path.read_bytes(), '.json'), status='missing')
            rows.append(row)
            image = art / (ident + '.png')
            if not image.exists():
                continue
            require(not image.is_symlink() and image.is_file() and image.stat().st_size <= 2000000, 'invalid artwork')
            raw = image.read_bytes()
            with Image.open(io.BytesIO(raw), formats=['PNG']) as pic:
                require(pic.width == pic.height and 384 <= pic.width <= 4096 and pic.n_frames == 1, 'size')
                small = pic.convert('RGB').resize((128, 128), Image.Resampling.LANCZOS)
                require(max(ImageStat.Stat(small).stddev) >= 5, 'blank image')
                fingerprints[sha(small.tobytes())].append(row)
            checks = images[ident, sha(raw)]
            row['status'] = 'pending'
            if checks:
                check, proof_file = next((x for x in checks if x[0]['judgment'] == 'hold'), checks[0])
                row.update(status=check['judgment'], reason=check['reason'],
                           visionReceipt=store(dest, proof_file.read_bytes(), '.json'))
            row['image'] = store(dest, raw, '.png')
    for matched in fingerprints.values():
        if len(matched) > 1:
            for row in matched:
                row.update(status='hold', reason='다른 항목에 동일한 그림이 사용되었습니다.')
    counts.update(row['status'] for row in rows)
    print(dict(counts))
    return dict(schema='picture-draft/1', publication=False, rights='pending', rows=rows)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    for key in ('manuscript', 'results', 'texts', 'art', 'studio'):
        parser.add_argument(key, type=Path)
    parser.add_argument('--book', type=Path, help='Write a new private offline HTML with reviewed entries only')
    parser.add_argument('--speech', type=Path, help='Optional private MP3 folder with digests.json keyed by SHA256 of each exact UTF-8 headword')
    parser.add_argument('--complete', action='store_true', help='Require all 100 themes, 1000 unique reviewed headwords and A-Z before updating the draft')
    args = parser.parse_args()
    if args.speech and not args.book:
        parser.error('--speech requires --book')
    if args.book and (args.book.suffix.lower() != '.html' or args.book.exists()):
        parser.error('--book needs a new .html path')
    dest = args.studio / 'picture-draft'
    dest.mkdir(parents=True, exist_ok=True)
    obj = assemble(read(args.manuscript)['groups'], read(args.results), args.texts, args.art, dest)
    if args.complete:
        from picture_book import require_complete
        require_complete(obj)
    version = store(dest, json.dumps(obj, ensure_ascii=False, separators=(',', ':')).encode(), '.json')
    if args.book:
        from picture_book import render
        html = render(obj, dest, version, args.speech)
        with args.book.open('x', encoding='utf8', newline='') as book:
            book.write(html)
    with tempfile.NamedTemporaryFile(dir=dest, delete=False) as f:
        f.write(version.encode('ascii'))
    os.replace(f.name, dest / 'current')
    print(version)
