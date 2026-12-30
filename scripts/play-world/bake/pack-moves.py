# scripts/play-world/bake/pack-moves.py
"""Pack existing transparent poses into 3-column sheets. Never read the retired b path."""
import json
import os
from pathlib import Path
from PIL import Image, ImageChops

ROOT = Path(__file__).resolve().parents[3]
OUT = Path(os.getenv('CODEX_OUT', ROOT / '../../play-codex-out'))
RIG = ROOT / 'apps/web/src/components/kids/papercut/motion/rig'
DEST = RIG / 'moves'
DEST.mkdir(exist_ok=True)
NAMES = json.loads((RIG / 'sheet-buddies.json').read_text(encoding='utf8'))
POSES = 'walk-a walk-b prepare air land sit sleep look-back rest-blink'.split()
data, imports, urls, profiles = {}, [], [], {}
selected = OUT / 'review-redraw' / 'selected'
selected_only = os.getenv('REDRAW_ONLY') == '1'
if selected_only and not selected.is_dir():
    raise FileNotFoundError(selected)
for name in sorted(NAMES):
    for form in ['a', 'b']:
        key = f'{name}-{form}'
        src = OUT / ('friends-motion-b2' if form == 'b' else 'friends-motion') / key
        if form == 'a':
            src /= 'poses'
        if not all((src / (p + '.webp')).exists() for p in POSES):
            if form == 'a':
                raise FileNotFoundError(key)
            continue
        if (selected_only and not (selected / key).is_dir()) or (os.getenv('ONLY') and key != os.getenv('ONLY')):
            prev = json.loads((RIG / 'sheet-moves.json').read_text(encoding='utf8'))
            if form in prev.get(name, {}):
                data.setdefault(name, {})[form] = prev[name][form]
                if form == 'a':
                    profiles[name] = json.loads((DEST / 'friends.json').read_text(encoding='utf8'))[name]
                var = name + form.upper()
                imports.append(f"import {var} from './{key}.webp'")
                urls.append(f"  '{key}': {var}.src ?? String({var}),")
                continue
        sprites = []
        for pose in POSES:
            chosen = selected / key / (pose + '.webp')
            with Image.open(chosen if chosen.is_file() else src / (pose + '.webp')) as image:
                if image.width > 640 or image.height > 640:
                    image.thumbnail((640, 640), Image.Resampling.LANCZOS)
                box = image.convert('RGBA').getchannel('A').point(lambda v: 255 if v > 6 else 0).getbbox()
                sprites.append(image.convert('RGBA').crop(box))
        if form == 'a':
            def foot(im):
                return im.getchannel('A').resize((64, 64)).crop((0, 40, 64, 64))
            diff = sum(ImageChops.difference(*map(foot, sprites[:2])).tobytes()) / (64 * 24 * 255)
            mass = min(1, max(0, (sum(sprites[0].getchannel('A').histogram()[64:]) - 42000) / 68000))
            profiles[name] = dict(step=round(.235 + mass * .085, 3), pace=round(1.22 - mass * .47, 3), jump=round(.69 - mass * .32, 3), bend=diff < .105)
        w = max(i.width for i in sprites) + 4
        h = max(i.height for i in sprites) + 4
        sheet = Image.new('RGBA', (3*w, 3*h))
        cells = []
        for i, im in enumerate(sprites):
            x, y = i % 3 * w + 2, i // 3 * h + 2
            sheet.paste(im, (x, y))
            cells.append([x, y, im.width, im.height, 320 - im.width//2, 590 - im.height])
        sheet.save(DEST / (key + '.webp'), quality=92, method=2)
        data.setdefault(name, {})[form] = [sheet.width, sheet.height, cells]
        var = name + form.upper()
        imports.append(f"import {var} from './{key}.webp'")
        urls.append(f"  '{key}': {var}.src ?? String({var}),")
(DEST / 'sheets.ts').write_text('// apps/web/src/components/kids/papercut/motion/rig/moves/sheets.ts\n' + '\n'.join(imports + ['export const sheets: Record<string, string> = {'] + urls + ['}', '']), encoding='utf8')
(DEST / 'friends.json').write_text(json.dumps(profiles, indent=2)+'\n', encoding='utf8')
(RIG / 'sheet-moves.json').write_text(json.dumps(data, separators=(',', ':'))+'\n', encoding='utf8')
print(len(data), len(urls), [n for n, p in profiles.items() if p['bend']])

# Gus has a fixed 3 x 2 keeper sheet. Replace only the walk-b cell.
gus = selected / 'gus' / 'walk-b.webp'
if gus.is_file():
    original = Image.open(OUT / 'keepers-motion/gus/atlas.webp').convert('RGBA')
    walk = Image.open(gus).convert('RGBA')
    if original.size != (1920, 1280) or walk.size != (640, 640):
        raise ValueError('Gus sheet dimensions')
    original.paste(walk, (1280, 640))
    original.save(DEST / 'gus-keeper.webp', quality=92, method=2)
if selected_only:
    raise SystemExit(0)

# Book scenes have independent contact points in a 640 square. Preserve the
# original registration and only fetch the selected friend's WebP at runtime.
extras, references = [], []
habits_file = RIG.parent / 'world/habits.json'
habits = json.loads(habits_file.read_text(encoding='utf8'))
for name in sorted(NAMES):
    src, = [p for p in (OUT / 'friends-extra' / (name + '-a')).glob('*.webp') if p.stem != 'headstand-sleep']
    with Image.open(src) as im:
        if im.size != (640, 640):
            raise ValueError(src.name)
    key = 'habit-' + name
    (DEST / (key + '.webp')).write_bytes(src.read_bytes())
    extras.append(f"import {name} from './{key}.webp'")
    references.append(f"  '{src.stem}': {name}.src ?? String({name}),")
    habits[name]['picture'] = src.stem
(DEST / 'habit-tug-sleep.webp').write_bytes((OUT / 'friends-extra/tug-a/headstand-sleep.webp').read_bytes())
extras.append("import headstand from './habit-tug-sleep.webp'")
references.append("  'headstand-sleep': headstand.src ?? String(headstand),")
habits_file.write_text(json.dumps(habits, indent=2, ensure_ascii=False)+'\n', encoding='utf8')
(DEST / 'extras.ts').write_text('// apps/web/src/components/kids/papercut/motion/rig/moves/extras.ts\n' + '\n'.join(extras + ['export const extras: Record<string, string> = {'] + references + ['}', '']), encoding='utf8')
