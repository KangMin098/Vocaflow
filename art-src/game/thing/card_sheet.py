# art-src/game/thing/card_sheet.py
"""한 칸 전체를 쓰는 새 딱지 전용. 기존 시트의 특수 오리기와 문 그림에는 쓰지 않는다."""
import json
from pathlib import Path

from PIL import Image, ImageFilter, ImageOps


def make_sheet(name, words, out, public):
    source = json.loads(Path(__file__).with_name('things-src.json').read_text('utf8'))
    frames = {}
    cards = []
    size = 360
    for word in words.split():
        p = source[word]
        with Image.open(public / p['src'].lstrip('/')) as sheet:
            w, h = sheet.width // p['columns'], sheet.height // p['rows']
            x, y = p['x'] * w, p['y'] * h
            tile = sheet.crop((x, y, x + w, y + h)).convert('RGBA')
        box = tile.getchannel('A').point(lambda v: 255 if v > 32 else 0).getbbox()
        if not box:
            raise ValueError(word)
        tile = ImageOps.contain(tile.crop(box), (size - 40, size - 40), Image.Resampling.LANCZOS)
        face = ImageOps.expand(tile, 16)
        mask = face.getchannel('A').filter(ImageFilter.MaxFilter(15)).filter(ImageFilter.GaussianBlur(0.8))
        card = Image.new('RGBA', face.size, (60, 46, 50))
        shadow = mask.filter(ImageFilter.GaussianBlur(3)).point(lambda v: round(v * .26))
        card.putalpha(shadow.crop((0, -4, card.width, card.height - 4)))
        rim = Image.new('RGBA', face.size, (255, 252, 246))
        rim.putalpha(mask)
        card.alpha_composite(rim)
        card.alpha_composite(face)
        i = len(cards)
        frames[word] = dict(x=size * (i % 3), y=size * (i // 3), w=card.width, h=card.height, pad=0)
        cards.append((word, card))
    atlas = Image.new('RGBA', (3 * size, size * ((len(cards) + 2) // 3)))
    for word, card in cards:
        f = frames[word]
        atlas.paste(card, (f['x'], f['y']))
    out.mkdir(parents=True, exist_ok=True)
    data = dict(scale=1, width=atlas.width, height=atlas.height, frames=frames)
    atlas.save(out / f'{name}-atlas.webp', quality=90, method=6)
    (out / f'{name}-atlas.json').write_text(json.dumps(data, indent=2) + '\n', encoding='utf8')
    print(name, atlas.width, atlas.height, len(cards))
