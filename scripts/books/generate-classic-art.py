# scripts/books/generate-classic-art.py
"""Build the server-only Reader index from approved catalog rows and original WebP bytes.

Run at the repo root with --catalog FILE --archive FILE --additional DIR [--check].
The catalog is the read-only library_books projection id, assets:curation_metadata->
reader_illustration_assets, provider:curation_metadata->reader_illustration_provider.
Select published English classics with copyright_safe_in_kr, published_at, reviewed
reader_illustration_assets and the approved source scope. This is NOT rights approval.
The tar is reader-delivery-before-removal.tar. The supplemental directory holds
the final Three Musketeers series-chNN-pNN-{480,720}.webp files.
"""
import argparse
import base64
import hashlib
import json
import re
import struct
import tarfile
from pathlib import Path

READER = Path('apps/web/src/lib/reader')
PUBLIC = Path('apps/web/public')
OUTPUT = READER.parent / 'library/story/classic-art.generated.json'


def read(path):
    return json.loads(path.read_text(encoding='utf-8-sig'))


def digest(data):
    return hashlib.sha256(data).digest()


def dimensions(data):
    if data[:4] != b'RIFF' or data[8:12] != b'WEBP' or int.from_bytes(data[4:8], 'little') + 8 != len(data):
        raise ValueError('Invalid WebP container')
    kind = data[12:16]
    if kind == b'VP8 ' and data[23:26] == b'\x9d\x01\x2a':
        w, h = struct.unpack('<HH', data[26:30])
        return w & 16383, h & 16383
    if kind == b'VP8X':
        return 1 + int.from_bytes(data[24:27], 'little'), 1 + int.from_bytes(data[27:30], 'little')
    if kind == b'VP8L' and data[20] == 47:
        value = int.from_bytes(data[21:25], 'little')
        return (value & 16383) + 1, ((value >> 14) & 16383) + 1
    raise ValueError('Unknown WebP encoding')


def scarlet():
    # The opening six reviewed spreads predate the JSON reader manifests.
    src = (READER / 'illustrated-pages.ts').read_text(encoding='utf8')
    pages = [{'number': int(n), 'alt': alt, 'imageBase': f'/reading-illustrations/scarlet/p{n}-v2'}
             for n, alt in re.findall(r"number: (\d+), start: \d+, end: \d+, alt: '([^']+)'", src)]
    if len(pages) != 6:
        raise ValueError('Scarlet opening manifest changed')
    opening = {'chapter': 1, 'sourceHash': src.split("const SCARLET_SOURCE_HASH = '")[1].split("'")[0], 'pages': pages}
    return {'bookId': src.split("const SCARLET_BOOK_ID = '")[1].split("'")[0],
            'chapters': [opening, *read(READER / 'scarlet/chapters.json')]}


def generate(args):
    rows = read(args.catalog)
    catalog = {b['id']: b['assets'] for b in rows if b['provider'] == 'supabase'}
    if len(catalog) != len(rows) or not catalog:
        raise ValueError('Catalog must contain unique reviewed Supabase books')
    fixture = read(READER / '__fixtures__/supabase-reader-delivery.json')['images']
    stored = {}
    with tarfile.open(args.archive, 'r|*') as archive:
        for member in archive:
            if member.isfile() and member.name.startswith('apps/web/public/reading-illustrations/') and member.name.endswith('.webp'):
                data = archive.extractfile(member).read()
                stored[member.name] = digest(data), len(data), dimensions(data)

    def image(key, size):
        rel = f'{key}-{size}.webp'
        archive_key = str(PUBLIC) + rel
        found = stored.get(archive_key.replace('\\', '/'))
        if not found:
            path = PUBLIC / rel[1:]
            if not path.is_file() and key.startswith('/reading-illustrations/the-three-musketeers-film-2023/'):
                path = args.additional / ('series-' + path.name)
            data = path.read_bytes()
            found = digest(data), len(data), dimensions(data)
        sha, length, dims = found
        if key in fixture and fixture[key][str(size)] != {'sha256': sha.hex(), 'bytes': length}:
            raise ValueError(f'Delivery evidence mismatch: {rel}')
        return sha, dims

    folders = [(file.stem, read(file)) for file in sorted((READER / 'books').glob('*.json'))]
    folders.append(('scarlet', scarlet()))
    editions = []
    seen = {book: set() for book in catalog}
    hashes = set()
    for name, book in folders:
        book_id = book['bookId']
        if book_id not in catalog:
            continue
        chapters = []
        for chapter in book['chapters']:
            packed = bytearray()
            for page in chapter['pages']:
                key = page['imageBase']
                if key is None and page['number'] in chapter.get('textOnlyPageNumbers', []):
                    continue
                if not key or not re.fullmatch(r'/reading-illustrations/[\w-]+/[\w-]+', key):
                    raise ValueError(f'Invalid reviewed page: {name}')
                if key not in catalog[book_id]:
                    continue
                small, _ = image(key, 480)
                sha, (w, h) = image(key, 720)
                pair = digest((small.hex() + '\n' + sha.hex()).encode())
                if pair.hex() != catalog[book_id][key] or not (256 <= w <= 4096 and 256 <= h <= 4096):
                    raise ValueError(f'Unexpected pair or dimensions: {key} {w}x{h}')
                seen[book_id].add(key)
                hashes.add(small)
                packed.extend(struct.pack('>HHH', page['number'], w, h) + sha + pair + digest(page['alt'].encode()))
            if packed:
                chapters.append([chapter['chapter'], chapter['sourceHash'], base64.b64encode(packed).decode()])
        if chapters:
            expected = sum(p['imageBase'] is not None for c in book['chapters'] for p in c['pages'])
            if sum(len(c[2]) // 136 for c in chapters) != expected:
                raise ValueError(f'Partial stored edition: {name}')
            editions.append({'bookId': book_id, 'name': name, 'chapters': chapters})
    for book_id, assets in catalog.items():
        if set(assets) != seen[book_id]:
            raise ValueError(f'Catalog and reviewed manifests disagree: {book_id}')
    data = {'editions': editions, 'smallHashes': base64.b64encode(b''.join(sorted(hashes))).decode()}
    raw = json.dumps(data, ensure_ascii=True, indent=1) + '\n'
    if args.check:
        if OUTPUT.read_text(encoding='utf8') != raw:
            raise ValueError('Classic art index is stale')
    else:
        OUTPUT.write_bytes(raw.encode())
    print(len(catalog), 'books,', len(editions), 'editions,', sum(map(len, seen.values())), 'images')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    for field in ('catalog', 'archive', 'additional'):
        parser.add_argument('--' + field, type=Path, required=True)
    parser.add_argument('--check', action='store_true')
    generate(parser.parse_args())
