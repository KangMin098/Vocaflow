"""Build a separate offline triage page from two blind ASR runs. Never changes approval.

python full-listening-crosscheck.py full44 extra-transcripts.json destination.html
Extra evidence contains modelSHA256 plus rows with mp3, pcm and decoded fields.
Both digests must match the teacher recording and PCM evidence. Only unresolved
recordings enter this second screen. An insertion maps to a gap, not a word.
"""
from collections import Counter, defaultdict
from difflib import SequenceMatcher
from hashlib import sha256
from html import escape
from pathlib import Path
import base64
import json
import re
import runpy
import sys

base = runpy.run_path(str(Path(__file__).with_name('full-listening-page.py')))
CUES = base['CUES']
compare_words = base['compare_words']
sha = lambda raw: sha256(raw).hexdigest()


def words(s):
    return re.findall('[a-z0-9]+', s.lower().replace('’', '').replace("'", ''))


def changes(script, heard):
    a, b = words(script), words(heard)
    changed = set()
    for tag, i, j, k, end in SequenceMatcher(None, a, b, autojunk=False).get_opcodes():
        if tag == 'insert':
            changed.add(('gap', i))
        elif tag != 'equal':
            changed.update(('word', x) for x in range(i, j))
    return changed


def classify(script, first, second):
    a = changes(script, first)
    if not a:
        raise ValueError('primary comparison was exact')
    b = changes(script, second)
    if not b:
        return '두 번째 인식에서 일치'
    overlap = a & b
    if not overlap:
        return '다른 위치에서 차이'
    tokens = words(script)
    if any(kind == 'word' and (tokens[i] in CUES or tokens[i].isdigit()) for kind, i in overlap):
        return '핵심 단어에서 공통 차이'
    return '같은 위치에서 차이'


def index(rows, key):
    result = {r[key]: r for r in rows}
    if not result or len(result) != len(rows):
        raise ValueError('empty or duplicate list')
    return result


def build(root, supplementary):
    voice = json.loads((root/'voice-evidence.json').read_bytes())
    first = json.loads((root/'transcripts.json').read_bytes())
    second = json.loads(supplementary.read_bytes())
    model = second['modelSHA256']
    if not re.fullmatch('[a-f0-9]{64}', model) or model == first['summary']['modelSHA256']:
        raise ValueError('different model required')
    source = index(voice['rows'], 'mp3_sha256')
    primary = index(first['rows'], 'mp3_sha256')
    extra = index(second['rows'], 'mp3')
    if set(source) != set(primary) or set(extra) != {k for k, r in primary.items() if r['screen'] == 'review'}:
        raise ValueError('incomplete recordings')
    groups = defaultdict(list)
    count = Counter()
    seen = set()
    for book in voice['books']:
        rows = [r for r in first['rows'] if r['book'] == book['book'] and r['screen'] == 'review']
        if not rows:
            continue
        edition = rows[0]['edition']
        if not re.fullmatch('[0-9]{2}-[a-f0-9]{12}', edition):
            raise ValueError('invalid edition')
        data = (root/edition/'teacher.html').read_bytes()
        if sha(data) != book['html_sha256']['teacher.html']:
            raise ValueError('stale teacher edition')
        clips = {sha(base64.b64decode(x, validate=True)): x.decode('ascii')
                 for x in re.findall(rb'data:audio/mpeg;base64,([^"]+)', data)}
        for r in rows:
            k = r['mp3_sha256']
            s, e = source[k], extra[k]
            if k in seen or k not in clips or r['edition'] != edition or e['pcm'] != s['pcm_sha256']:
                raise ValueError('recording mismatch')
            if any(r[x] != s[x] for x in ('edition','book','task','script','script_sha256')) or sha(r['script'].encode()) != r['script_sha256']:
                raise ValueError('changed script')
            seen.add(k)
            group = classify(r['script'], r['decoded'], e['decoded'])
            count[group] += 1
            label = escape(str(r['task']))
            card = f'<article><b>{label}</b><audio controls preload="none" src="data:audio/mpeg;base64,{clips[k]}"></audio>'
            for i, text in enumerate([r['decoded'], e['decoded']], 1):
                _, original, decoded = compare_words(r['script'], text)
                card += f'<p>대본 {original}<br>인식 {i}　{decoded or "인식 없음"}</p>'
            groups[group, r['book']].append(card + f'<small>{edition} · {k[:12]}</small></article>')
    if seen != set(extra):
        raise ValueError('incomplete book index')
    h = """<!doctype html><html lang="ko"><meta charset=utf-8><meta name="viewport" content="width=device-width,initial-scale=1">
<title>음원 교차 대조</title><style>body{max-width:920px;padding:4%;margin:auto;font:17px/1.65 system-ui;color:#173845;background:#f4f6f7}
summary,article{background:white;padding:16px;margin-bottom:10px;border-left:4px solid #107567}summary{cursor:pointer;font-weight:bold}
audio{display:block;width:100%}mark{background:#ffedb0}small{color:#416578}</style>
<h1>음원 교차 대조</h1><p>내부용 · 1차 인식이 대본과 다른 녹음만 두 번째 모델로 인식했습니다. 두 모델이 모두 놓친 수량·부정·순서 표현 등을 먼저 표시합니다. 노란색은 각 인식과 대본 사이의 차이입니다. 같은 위치에서 서로 다르게 인식할 수도 있습니다. 숫자 표기와 동음어가 영향을 줄 수 있습니다.</p>"""
    h += f'<p>청취 확인 대상 {len(seen)}개 · 자동 승인 없음 · 모델 {model[:12]}</p>'
    for group in ['핵심 단어에서 공통 차이','같은 위치에서 차이','다른 위치에서 차이','두 번째 인식에서 일치']:
        h += f'<h2>{group} · {count[group]}개</h2>'
        for (tag, book), cards in sorted(groups.items()):
            if tag == group:
                h += f'<details><summary>{int(book)}번 교재 · {len(cards)}개</summary>' + ''.join(cards) + '</details>'
    return h+'</html>', count


if __name__ == '__main__':
    doc, counts = build(Path(sys.argv[1]), Path(sys.argv[2]))
    with Path(sys.argv[3]).open('x', encoding='utf8') as f:
        f.write(doc)
    print(dict(counts))
