# art-src/game/deliver-reviewed-r23.py
"""Promote only independently accepted final bytes. No DB, Storage, Git commit or generation."""
from pathlib import Path
import argparse
import hashlib
import json
import shutil
import subprocess
from PIL import Image

GAME = Path(__file__).resolve().parent
REPO = GAME.parent.parent
EXTERNAL = Path('D:/cx/visualizations/2026/12/26/01a2b1cc-cd60-7903-aca8-a0f8c9d1520f/art-review-r22')
RECEIPTS = GAME / 'judge/codex-r23'
MODELS = {'gpt-6.1-terra', 'gpt-6.2-sol'}
SEVEN = {'paper', 'match', 'pip', 'no-text', 'original', 'edges', 'sentence'}

def sha(file):
    return hashlib.sha256(Path(file).read_bytes()).hexdigest()

def read(file):
    return json.loads(Path(file).read_text(encoding='utf-8-sig'))

def rel(file):
    return Path(file).resolve().relative_to(REPO.resolve()).as_posix()

def visible_bytes(im):
    clean = Image.new('RGBA', im.size)
    clean.paste(im, (0, 0), im.getchannel('A').point(lambda a: 255 if a else 0))
    return clean.tobytes()

def full_page_ok(row):
    checks, admin = row.get('checks', {}), row.get('admin', {})
    return row.get('verdict') == 'pass' and all(checks.get(k) is True for k in SEVEN) and admin.get('extra') is False and all(admin.get(k) is True for k in ('match', 'kid_ok', 'consistent', 'question_ok', 'gaze_ok'))

def visual_page_ok(row):
    # Question uniqueness and whole-book continuity are rechecked against the final
    # complete book by pair(). Retain unchanged page visual evidence without
    # rewriting an old question_ok=false caused by a different distractor page.
    checks, admin = row.get('checks', {}), row.get('admin', {})
    return row.get('verdict') == 'pass' and all(checks.get(k) is True for k in SEVEN) and admin.get('extra') is False and all(admin.get(k) is True for k in ('match', 'kid_ok', 'gaze_ok'))

def accepted(review, kind, id):
    if kind in ('books', 'cutouts', 'props'):
        rows = [r for r in review.get(kind, []) if r['id'] == id]
        if len(rows) != 1:
            return False
        row = rows[0]
        if kind == 'books':
            return row.get('question_ok') is True and row.get('consistent') is True and all(full_page_ok(p) for p in row.get('new_pages', []))
        return row.get('verdict') == 'pass' and not row.get('failed_checks')
    group = review.get(kind, {})
    if isinstance(group, list):
        return any(r['id'] == id and r.get('verdict') == 'pass' and not r.get('failed_checks') for r in group)
    return id in group.get('pass_ids', []) and id not in group.get('defer_ids', []) and not any(r['id'] == id for r in group.get('fail', []))

def load_batch(input_file, reviewer_files, label):
    job = read(input_file)
    evidence = []
    for file in reviewer_files:
        verdict = read(file)
        meta = verdict['_meta']
        if meta.get('model') not in MODELS or meta.get('independent') is not True or meta.get('review_type') != 'ai_review' or meta.get('input_sha256') != sha(input_file):
            raise ValueError(f'Invalid independent input/model binding: {file}')
        evidence.append((Path(file), verdict))
    return {'label': label, 'input': Path(input_file), 'job': job, 'reviews': evidence}

def pair(batch, kind, id):
    rows = [(p, r) for p, r in batch['reviews'] if accepted(r, kind, id)]
    if kind == 'books':
        book = next(b for b in batch['job']['books'] if b['id'] == id)
        required = {p['id'] for p in book['pages'] if p.get('full_page_review')}
        rows = [(p, r) for p, r in rows if {v['id'] for v in next(b for b in r['books'] if b['id'] == id).get('new_pages', [])} == required]
    # A model may have separate books/items files. Require two distinct actual models.
    selected = {}
    for p, r in rows:
        selected.setdefault(r['_meta']['model'], (p, r))
    return list(selected.values()) if set(selected) == MODELS else []

def inputs_match(batch, item):
    file = Path(item['image'])
    if sha(file) != item['image_sha256']:
        raise ValueError(f'Reviewed image changed: {file}')
    if item.get('rig') and sha(item['rig']) != item['rig_sha256']:
        raise ValueError(f'Reviewed rig changed: {item["rig"]}')
    for part in item.get('parts', []):
        inputs_match(batch, part)

def check_cutout(item):
    rig = read(item['rig'])
    folder = Path(item['rig']).parent
    paths = {Path(p['image']).resolve() for p in item['parts']}
    if rig.get('parts'):
        for name, part in rig['parts'].items():
            if (folder / part['file']).resolve() not in paths:
                raise ValueError('Unreviewed or missing rig part: ' + name)
            parents = set()
            current = name
            while current:
                if current in parents or current not in rig['parts']:
                    raise ValueError('Invalid rig parent chain: ' + name)
                parents.add(current)
                current = rig['parts'][current].get('parent')
    else:
        if len(rig.get('order', [])) != 30 or { (folder / f).resolve() for f in rig['order'] } != paths:
            raise ValueError('Invalid symbol piece coverage')
        if item['id'] == 'tower' and sum(bool(p.get('letter_slot')) for p in rig['pieces'].values()) != 27:
            raise ValueError('Tower must have 27 blank letter slots')

def historical_page(page):
    if page.get('full_page_review'):
        return None
    id = 'story-' + page['id'].replace('/p', '-p')
    for file in sorted((GAME / 'judge/codex').glob(id + '-r*.json')):
        data = read(file)
        row = data.get(id, {})
        if data.get('_meta', {}).get('image_sha256') == page['image_sha256'] and row.get('verdict') == 'pass' and all(row.get('checks', {}).get(k) is True for k in SEVEN):
            return file
    # The already-delivered first page of snack-party is outside the 110 replacement pages.
    if page['id'] == 'unit-fit-snack-party/p1':
        return None
    raise ValueError(f'Missing SHA-bound existing page review: {page["id"]}')

def existing_page_evidence(page, batches):
    # A page that already passed both models in the initial round keeps those verdicts
    # when only another page of its book is repaired.
    for batch in batches:
        for book in batch['job'].get('books', []):
            for old in book['pages']:
                if old['id'] != page['id'] or old['image_sha256'] != page['image_sha256'] or not old.get('full_page_review'):
                    continue
                models = set()
                for _, review in batch['reviews']:
                    for b in review.get('books', []):
                        if b['id'] == book['id'] and any(p['id'] == old['id'] and visual_page_ok(p) for p in b.get('new_pages', [])):
                            models.add(review['_meta']['model'])
                if models == MODELS:
                    return None
    return historical_page(page)

def build(batches):
    latest = {}
    for batch in batches:
        for kind in ('books', 'cards', 'large', 'cutouts', 'props'):
            for item in batch['job'].get(kind, []):
                latest[(kind, item['id'])] = (batch, item)
    groups, blocked = [], []
    # Cards in a sheet are accepted as a complete file only when every occupied cell passes.
    sheets = {}
    for (kind, id), (batch, item) in latest.items():
        if kind == 'cards' and item.get('crop'):
            sheets.setdefault(Path(item['image']).name, []).append((batch, item))
            continue
        reviewers = pair(batch, kind, id)
        if not reviewers:
            blocked.append({'kind': kind, 'id': id})
            continue
        assets, legacy = [], []
        if kind == 'books':
            for page in item['pages']:
                inputs_match(batch, page)
                old = existing_page_evidence(page, batches)
                if old: legacy.append(old)
                assets.append((Path(page['image']), GAME / f'story/{id}/p{page["page"]}.png'))
        else:
            inputs_match(batch, item)
            if kind == 'cutouts':
                check_cutout(item)
                dest = GAME / ('cutout/tower' if id == 'tower' else f'cutout/animals/{id}')
                assets = [(Path(p['image']), dest / Path(p['image']).name) for p in item['parts']]
                assets += [(Path(item['rig']), dest / 'rig.json'), (Path(item['image']), dest / '_assembled.png')]
            elif kind == 'props':
                assets = [(Path(item['image']), GAME / f'cutout/props/{id.split(":")[-1]}.png')]
            elif kind == 'large':
                im = Image.open(item['image']).convert('RGBA')
                if min(im.size) < 1024 or im.getextrema()[3][0] != 0:
                    raise ValueError('Large icon must be >=1024 and genuinely transparent')
                assets = [(Path(item['image']), GAME / f'W2/{id.split(":")[-1]}.png')]
            elif id.startswith('word:'):
                assets = [(Path(item['image']), GAME / f'W/words/{id.split(":")[-1]}.png')]
            else:
                assets = [(Path(item['image']), REPO / f'apps/web/public/kids/papercut/phonics-island/pics/{id.split(":")[-1]}.webp')]
        groups.append({'kind': kind, 'id': id, 'batch': batch, 'reviewers': reviewers, 'assets': assets, 'legacy': legacy})
    for name, members in sheets.items():
        if any(not pair(b, 'cards', it['id']) for b, it in members):
            blocked.append({'kind': 'sheet', 'id': name})
            continue
        # Patched sheets may reuse accepted cells from old input files; require byte-identical decoded crops.
        final_source = Path(members[-1][1]['image'])
        if any(Path(it['image']) != final_source for b, it in members):
            new_paths = [Path(it['image']) for b, it in members if b['label'].startswith('corrections')]
            final_source = new_paths[0]
            final = Image.open(final_source).convert('RGBA')
            for b, it in members:
                before = Image.open(it['image']).convert('RGBA').crop(it['crop'])
                if visible_bytes(final.crop(it['crop'])) != visible_bytes(before):
                    raise ValueError(f'Unreviewed sheet cell change: {it["id"]}')
        for b, it in members: inputs_match(b, it)
        groups.append({'kind': 'sheet', 'id': name, 'members': members, 'assets': [(final_source, REPO / f'apps/web/public/kids/papercut/phonics-island/{name}')], 'legacy': []})
    return groups, blocked

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--apply', action='store_true')
    ap.add_argument('--verify-commit')
    args = ap.parse_args()
    if args.verify_commit:
        manifest = read(GAME / 'delivery-r23.json')
        for row in manifest['files']:
            content = subprocess.check_output(['git', 'show', f'{args.verify_commit}:{row["destination"]}'], cwd=REPO)
            if hashlib.sha256(content).hexdigest() != row['sha256']:
                raise ValueError('Committed bytes mismatch: ' + row['destination'])
        for row in manifest['evidence']:
            content = subprocess.check_output(['git', 'show', f'{args.verify_commit}:{row["path"]}'], cwd=REPO)
            if hashlib.sha256(content).hexdigest() != row['sha256']:
                raise ValueError('Committed review/input mismatch: ' + row['path'])
        print(json.dumps({'committed_files': len(manifest['files']), 'evidence': len(manifest['evidence']), 'verified': True}))
        return
    batches = [load_batch(GAME / 'story/_wip/review-r22/job.json', [EXTERNAL / 'terra.json', EXTERNAL / 'terra-items.json', EXTERNAL / 'sol.json'], 'initial'), load_batch(GAME / 'story/_wip/review-r23/supplement-job.json', [EXTERNAL / 'terra-supplement.json', EXTERNAL / 'sol-supplement.json'], 'supplement')]
    for kind in ('items', 'books'):
        revised = GAME / f'story/_wip/review-r23/{kind}-corrections-job.json'
        reviews = [EXTERNAL / f'{model}-{kind}-corrections.json' for model in ('terra', 'sol')]
        if revised.exists() and all(p.exists() for p in reviews):
            batches.append(load_batch(revised, reviews, 'corrections-' + kind))
    groups, blocked = build(batches)
    files, evidence = {}, {}
    for batch in batches:
        for source, name in [(batch['input'], 'input-' + batch['label'] + '.json')] + [(p, p.name) for p, _ in batch['reviews']]:
            dest = RECEIPTS / name
            if args.apply:
                dest.parent.mkdir(parents=True, exist_ok=True)
                # Preserve JSON content while standardizing repository evidence line endings before hashing.
                dest.write_text(source.read_text(encoding='utf-8-sig').replace('\r\n', '\n'), encoding='utf-8', newline='\n')
            evidence[rel(dest)] = {'path': rel(dest), 'sha256': sha(dest) if dest.exists() else None}
    for name in ('correction-plan.json', 'book-correction-plan.json', 'correction-production.jsonl'):
        source = GAME / 'story/_wip/review-r23' / name
        if source.exists():
            dest = RECEIPTS / name
            if args.apply: dest.write_text(source.read_text(encoding='utf-8-sig').replace('\r\n', '\n'), encoding='utf-8', newline='\n')
            evidence[rel(dest)] = {'path': rel(dest), 'sha256': sha(dest) if dest.exists() else None}
    public_groups = []
    for group in groups:
        for source, destination in group['assets']:
            if args.apply:
                destination.parent.mkdir(parents=True, exist_ok=True)
                if source.resolve() != destination.resolve(): shutil.copyfile(source, destination)
            files[rel(destination)] = {'source': rel(source), 'destination': rel(destination), 'sha256': sha(source)}
        for source in group['legacy']:
            dest = RECEIPTS / ('legacy-' + source.name)
            if args.apply: dest.write_text(source.read_text(encoding='utf-8-sig').replace('\r\n', '\n'), encoding='utf-8', newline='\n')
            evidence[rel(dest)] = {'path': rel(dest), 'sha256': sha(dest) if dest.exists() else None}
        public_groups.append({'kind': group['kind'], 'id': group['id'], 'files': [rel(d) for _, d in group['assets']], 'input': rel(RECEIPTS / ('input-' + group['batch']['label'] + '.json')) if 'batch' in group else [rel(RECEIPTS / ('input-' + b['label'] + '.json')) for b, _ in group['members']], 'review_models': sorted(MODELS)})
    manifest = {'schema': 1, 'review_type': 'ai_review', 'claude': 'SKIP by explicit user instruction; not PASS', 'gemini': 'EXCLUDED', 'groups': public_groups, 'files': list(files.values()), 'evidence': list(evidence.values()), 'blocked': blocked, 'note': 'Only two-model pass groups promoted. Historical page verdicts reused by exact image SHA; actual book questions and continuity independently reviewed. No DB/Storage/push/main integration.'}
    if args.apply:
        (GAME / 'delivery-r23.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n', encoding='utf-8', newline='\n')
    print(json.dumps({'accepted_groups': len(groups), 'files': len(files), 'blocked': blocked}, ensure_ascii=False))

if __name__ == '__main__':
    main()
