"""Create an offline audio review queue for the administrator edition.
Usage: python full-listening-page.py <full44>
"""
import json,html,re,base64,hashlib
from collections import Counter
from pathlib import Path
import sys

def sha(raw):
    return hashlib.sha256(raw).hexdigest()

# Prioritize a listening pass, without making an editorial decision from ASR.
from difflib import SequenceMatcher

CUES = set(("no not never without only before after except least most more less fewer "
            "isnt arent didnt doesnt dont wont cannot cant shouldnt wouldnt hasnt havent "
            "zero one two three four five six seven eight nine ten eleven twelve thirteen "
            "fourteen fifteen sixteen seventeen eighteen nineteen twenty thirty forty fifty "
            "sixty seventy eighty ninety hundred thousand million first second third fourth "
            "fifth sixth seventh eighth ninth tenth half quarter").split())


def compare_words(script, decoded):
    def words(value):
        return re.findall('[a-z0-9]+',value.lower().replace('’','').replace("'",""))
    a,b=words(script),words(decoded)
    marked=[set(),set()]
    for tag,i,j,k,l in SequenceMatcher(None,a,b,autojunk=False).get_opcodes():
        if tag!='equal':
            marked[0].update(range(i,j))
            marked[1].update(range(k,l))
    def line(text, tokens, indexes):
        pos=0
        result=[]
        matches=list(re.finditer("[a-zA-Z0-9]+(?:['’]+[a-zA-Z0-9]+)*",text))
        if len(matches)!=len(tokens):
            return html.escape(text)
        for i,m in enumerate(matches):
            word=html.escape(m.group())
            result.extend([html.escape(text[pos:m.start()]),'<mark>'+word+'</mark>' if i in indexes else word])
            pos=m.end()
        return ''.join(result)+html.escape(text[pos:])
    changed={seq[i] for seq,idx in zip((a,b),marked) for i in idx}
    cue=bool(changed&CUES or any(t.isdigit() for t in changed))
    tag='일치' if a==b else '핵심 표현' if cue else '짧은 발화' if len(a)<=3 else '기타 차이'
    return tag,line(script,a,marked[0]),line(decoded,b,marked[1])

def build(root):
    voice=json.loads((root/'voice-evidence.json').read_bytes())
    evidence=json.loads((root/'transcripts.json').read_bytes())
    source={(r['edition'],r['task']):r for r in voice['rows']}
    checks={(r['edition'],r['task']):r for r in evidence['rows']}
    if not checks or set(source)!=set(checks) or len(checks)!=len(voice['rows']) or len(checks)!=len(evidence['rows']):
        raise ValueError('missing or duplicate recording')
    counts=Counter()
    clips={}
    pages={}
    for edition in sorted({e for e,t in checks}):
        if not re.fullmatch('[0-9]{2}-[a-f0-9]{12}',edition):
            raise ValueError('unexpected edition')
        doc=(root/edition/'teacher.html').read_bytes()
        owner=next(b for b in voice['books'] if b['book']==int(edition[:2]))
        if sha(doc)!=owner['html_sha256']['teacher.html']:
            raise ValueError('stale teaching copy')
        for data in re.findall(rb'data:audio/mpeg;base64,([^"]+)',doc):
            digest=sha(base64.b64decode(data,validate=True))
            clips[edition,digest]=data.decode('ascii')
    e=html.escape
    for key,r in checks.items():
        s=source[key]
        if any(s[k]!=r[k] for k in ['book','script','script_sha256','mp3_sha256']) or sha(s['script'].encode())!=s['script_sha256']:
            raise ValueError('recording changed')
        audio=clips[key[0],r['mp3_sha256']]
        if r['screen'] not in ['exact','review']:raise ValueError('invalid screen')
        tag,script,heard=compare_words(r['script'],r['decoded'])
        if (tag=='일치')!=(r['screen']=='exact'):raise ValueError('inconsistent transcript comparison')
        group=(tag,r['book'])
        counts[group[0]]+=1
        label=e(r['task'])
        pages.setdefault(group,[]).append(f'<article><b>{label}</b><audio aria-label="{label} 듣기" preload="none" controls src="data:audio/mpeg;base64,{audio}"></audio><div>대본　{script}</div><div>인식　{heard or "인식 없음"}</div><small>{key[0]} · {r["mp3_sha256"][:12]}</small></article>')
    markup="""<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>음원 대조실</title>
<style>body{margin:auto;padding:4%;max-width:900px;color:#163c41;background:#f3f8f8;font:17px/1.65 system-ui;word-break:keep-all}article,summary{background:white;padding:16px;margin-bottom:8px;border-left:4px solid #08736a}summary{cursor:pointer;font-weight:bold}small{color:#587174}audio{display:block;width:100%;margin:.5em 0}a{color:#006457}</style><a href="index.html">전체 교재</a><h1>음원 대조실</h1>
<p>관리자용 · 학생에게는 교사 대본과 정답을 공유하지 마세요. 각 항목에서 녹음을 들은 뒤 지시와 대본의 소리가 맞는지 확인하세요.</p>
<p>영어 인식기로 대본을 보여 주지 않고 한 번씩 인식했습니다. 대소문자와 구두점을 정리해 비교했습니다. 특히 짧은 낱말, 동음어, 숫자와 고유명사는 다르게 적힐 수 있습니다. 표기 일치만으로 발음이나 정답 전달을 보증하지 않습니다.</p>"""
    markup+=f'<p>청취 필요 {len(checks)-counts["일치"]}개 · <mark>강조된 부분</mark>은 대본과 인식 결과가 다른 단어입니다. 수량·부정·순서 등 지정 표현의 차이를 먼저 모았습니다. 세 단어 이하의 짧은 발화는 다음에 표시합니다. 분류는 청취 순서만 정하며 오류 여부를 판정하지 않습니다.</p>'
    for tag,title in [('핵심 표현','먼저 듣기 · 핵심 표현 차이'),('짧은 발화','짧은 발화 차이'),('기타 차이','그 밖의 차이'),('일치','표기 일치 · 발음 미판정')]:
        markup+=f'<h2>{title} {counts[tag]}개</h2>'
        for (flag,k),cards in sorted(pages.items()):
            if flag==tag:
                markup+=f'<details><summary>{k}번 교재 · {len(cards)}개</summary>'+''.join(cards)+'</details>'
    return markup+'</html>'

if __name__=='__main__':
    root=Path(sys.argv[1])
    doc=build(root)
    (root/'listening.html').write_text(doc,'utf8')
    print('listening clips',doc.count('<audio '))
