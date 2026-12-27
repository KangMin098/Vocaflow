# art-src/game/reconcile-r22.py
"""Read-only source audit for the repeated R22 request; --write updates only its inventory."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import subprocess
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
GAME = ROOT / 'art-src/game'
BASELINE = '922441f6103d21e7f525372c951828a9192663c2'
DELIVERY = '89f05f9a8342d6e1f4bd9e7658fc207e9b1c3b09'
LARGE_MEANINGS = dict(zip(
    'bus taxi van truck train bike boat banana carrot apple pizza cookie candy meat hamburger grape potato doughnut elephant bee duck lion fox pig puppy tiger rabbit monkey bat'.split(),
    '버스 택시 승합차 트럭 기차 자전거 배 바나나 당근 사과 피자 쿠키 사탕 고기 햄버거 포도 감자 도넛 코끼리 벌 오리 사자 여우 돼지 강아지 호랑이 토끼 원숭이 박쥐'.split(), strict=True))


def read(path):
    return json.loads(path.read_text(encoding='utf-8'))


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def relative(path):
    return path.relative_to(ROOT).as_posix()


def image_info(path):
    with Image.open(path) as image:
        alpha = image.convert('RGBA').getchannel('A')
        return {'size': list(image.size), 'alpha_extrema': list(alpha.getextrema()), 'alpha_bounds': alpha.getbbox()}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--write', action='store_true')
    args = parser.parse_args()
    receipt = read(GAME / 'delivery-r23.json')
    inputs = read(GAME / 'judge/codex-r23/input-initial.json')
    delivered = {row['destination']: row for row in receipt['files']}
    # Renaming into the canonical media directory did not change accepted bytes.
    for row in receipt['files']:
        path = ROOT / row['destination'].replace('/papercut/phonics-island/', '/media/phonics-island/')
        assert sha(path) == row['sha256'], str(path)
    handover = (ROOT.parents[1] / 'main/docs/vocaflow-2.0/PLAY_CODEX_HANDOVER.md').read_text(encoding='utf-8')
    originals = []
    for name, expected in re.findall(r'\| `([^`]+\.png)` \| `([a-f0-9]{64})` \|', handover):
        path = GAME / 'story/_wip' / name
        assert sha(path) == expected, name
        originals.append({'file': relative(path), 'sha256': expected, 'status': 'PRESERVED_UNCHANGED'})
    assert len(originals) == 11
    plan = read(GAME / 'story/revision-plan-r21.json')
    revisions = []
    for row in plan['revisions']:
        if row['status'] != 'GENERATED_REVIEW_PENDING':
            continue
        path = GAME / row['file']
        assert sha(path) == row['image_sha256'], row['id']
        match = re.fullmatch(r'story-(unit-fit-[a-z0-9-]+)-p(\d+)', row['id'])
        final = f'art-src/game/story/{match[1]}/p{match[2]}.png'
        assert delivered[final]['sha256'] == row['image_sha256'], final
        revisions.append({'id': row['id'], 'file': relative(path), 'sha256': row['image_sha256'], 'delivery_file': final, 'historical_status': row['status'], 'status': 'PRESERVED; EXISTING_R23_REVIEW_REUSED'})
    assert len(revisions) == 6
    extra = next(row for row in plan['revisions'] if row['status'] == 'UNNECESSARY_EXTRA_ATTEMPT_PRESERVED')
    assert sha(GAME / extra['file']) == extra['image_sha256']
    assert all(row['sha256'] != extra['image_sha256'] for row in receipt['files'])
    baseline_files = subprocess.check_output(['git', 'ls-tree', '-r', '--name-only', BASELINE, '--', 'apps/web/public/kids/media/phonics-island/'], cwd=ROOT).decode().splitlines()
    old_sheets = [path for path in baseline_files if Path(path).name.startswith('words-') and path.endswith('.webp')]
    old_pics = [path for path in baseline_files if '/pics/' in path and path.endswith('.webp')]
    assert (len(old_sheets), len(old_pics)) == (15, 40)
    subprocess.run(['git', 'diff', '--exit-code', BASELINE, '--', *old_sheets, *old_pics], cwd=ROOT, check=True, stdout=subprocess.DEVNULL)
    old_inventory = [{'file': path, 'sha256': sha(ROOT / path), **image_info(ROOT / path)} for path in old_sheets + old_pics]
    requests = read(ROOT / 'scripts/kids/phonics-island/missing-assets.json')['picture']
    assert len(requests) == len(set(requests)) == 70
    cards = []
    for request in requests:
        canonical = 'apps/web/public' + request
        row = delivered[canonical.replace('/media/phonics-island/', '/papercut/phonics-island/')]
        cells = [cell for cell in inputs['cards'] if Path(cell['image']).name == Path(request).name]
        assert cells, request
        cards.append({'request': request, 'source': row['source'], 'final_file': canonical, 'sha256': row['sha256'], **image_info(ROOT / canonical), 'words': [{'word': cell['word'], 'meaning': cell['meaning'], 'crop': cell.get('crop'), 'review_id': cell['id']} for cell in cells], 'status': 'REUSE_EXISTING_DELIVERY', 'historically_corrected': '/r23/' in row['source']})
    large = []
    for source in inputs['large']:
        row = delivered[f'art-src/game/W2/{source["word"]}.png']
        info = image_info(ROOT / row['destination'])
        assert min(info['size']) >= 1024 and info['alpha_extrema'] == [0, 255], source['id']
        large.append({'word': source['word'], 'meaning': LARGE_MEANINGS[source['word']], 'reference': relative(Path(source['reference'])), 'reference_size': image_info(Path(source['reference']))['size'], 'source': row['source'], 'final_file': row['destination'], 'sha256': row['sha256'], **info, 'status': 'REUSE_EXISTING_LARGE_DELIVERY', 'historically_corrected': '/r23/' in row['source']})
    assert len(large) == 29
    rigs = []
    for name in ('horse', 'cow', 'cat'):
        folder = GAME / 'cutout/animals' / name
        rig = read(folder / 'rig.json')
        assert len(rig['parts']) == 11, name
        parts = []
        for part, geometry in rig['parts'].items():
            assert geometry['parent'] is None or geometry['parent'] in rig['parts'], part
            path = folder / geometry['file']
            parts.append({'part': part, 'file': relative(path), 'sha256': sha(path), 'parent': geometry['parent'], **image_info(path)})
        rigs.append({'id': name, 'original_assembly': f'art-src/game/cutout/_wip/r21/{name}/', 'rig_sha256': sha(folder / 'rig.json'), 'parts': parts, 'status': 'REUSE_EXISTING_CORRECTED_DELIVERY', 'review_ids': [name]})
    props = []
    for name in ('pencil', 'book'):
        path = GAME / f'cutout/props/{name}.png'
        row = delivered[relative(path)]
        props.append({'id': name, 'source': row['source'], 'final_file': relative(path), 'sha256': sha(path), **image_info(path), 'status': 'REUSE_EXISTING_SEPARATED_PROP', 'historically_corrected': '/r23/' in row['source']})
    counts = {'island3_files': 70, 'island3_expressions': sum(len(row['words']) for row in cards), 'large_images': 29, 'animal_sets': 3, 'animal_parts': 33, 'props': 2, 'new_production_needed': 0, 'new_production_this_request': 0, 'corrections_this_request': 0, 'new_independent_reviews_this_request': 0, 'independent_review_pending_for_these_delivered_items': 0}
    result = {'type': 'inventory_only_not_ai_review', 'source_head': subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=ROOT).decode().strip(), 'accepted_delivery_commit': DELIVERY, 'existing_app_commit': 'cf30653f12b43cda994512dd6c8b3e26e7d44d49', 'policy': {'claude': 'SKIP', 'gemini': 'EXCLUDED', 'creator_specific_model_variant': 'UNCONFIRMED; not inferred', 'review_models_from_existing_receipt': ['gpt-6.1-terra', 'gpt-6.2-sol'], 'visual_criteria': 'Reuse existing independent judgments for meaning, human faces/text, edges, joints and occlusion. This audit does not rejudge images.', 'page_and_book_reviews': 'Separate existing evidence in judge/codex-r23; historical FAIL/DEFER and R21 pending labels remain unchanged.'}, 'counts': counts, 'baseline_inventory': {'commit': BASELINE, 'sheets': old_sheets, 'pics': old_pics, 'file_metadata': old_inventory, 'note': 'Counts are inventory, not fulfillment subtraction. Previously estimated 64 cells were blank; see R22 progress and original draft record.'}, 'preserved_original_eleven': originals, 'preserved_six_revisions': revisions, 'excluded_extra': extra, 'island3_requests': cards, 'large_requests': large, 'animal_requests': rigs, 'prop_requests': props, 'review_receipt': 'art-src/game/delivery-r23.json', 'review_evidence': sorted(relative(path) for path in (GAME / 'judge/codex-r23').glob('*.json') if path.name.startswith(('terra', 'sol'))), 'already_delivered_do_not_remake': 'frog, Pip hands, dog, bear: fbb51b05b and cutout/delivery-r20.json; historical acceptance preserved, no new Claude judgment.'}
    if args.write:
        (GAME / 'inventory-r22-current.json').write_text(json.dumps(result, ensure_ascii=False, indent=2) + '\n', encoding='utf-8', newline='\n')
    print(json.dumps(counts))


if __name__ == '__main__':
    main()
