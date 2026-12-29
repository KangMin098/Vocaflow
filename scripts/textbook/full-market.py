"""Offline, read-only descriptive benchmark. Never exports corpus text or student rows."""
import argparse
import collections
import csv
import hashlib
import json
import re
import sqlite3
import statistics
import unicodedata
from pathlib import Path

# Same-task candidates require grade, role and edition confirmation before a trial.
# No automatic substitution of unrelated grades, mocks, dictionaries, or answer books.
CANDIDATES={
    11:['4992730ef01b'],13:['027cb13c29cf','ff2e67ac3c84','86ec4671f0f9'],
    15:['5fd1b4d85bde','61c43922da11','63b0638e9cb4'],16:['fc9f923eebc1','a8e4069ba03c'],
    19:['97ba59ec2288','a72adc45ddcc'],20:['97ba59ec2288','a72adc45ddcc'],
    22:['4c83b66cf257','9c4f8b367254','58140baff7f6','422c493d24d5'],
    25:['bdf1fc6cdb8e','d04fee159c53','74621ff7f000'],
    27:['2ed791a96452','a44a7eb1537a'],28:['2ed791a96452','a44a7eb1537a','185609f64270'],
    29:['679c6f8b259a','2d6e9ed6474c','f56b1478fa4e'],30:['2e012addcdb9','fbfa2d3abc1d'],
    31:['a72adc45ddcc','8e193d70854d','99d555f37014'],
    33:['39f3208cce15','2b7e39c664c9'],34:['21a41b59de92','0f1739d875db'],
    35:['39f3208cce15','c6f6a6bee201'],36:['39f3208cce15','c6f6a6bee201'],
    38:['39f3208cce15','0f1739d875db']}
def words(text):
    return re.findall(r"[a-z]+(?:'[a-z]+)?",unicodedata.normalize('NFKC',text).lower().replace('’',"'"))
def stats(tokens,n,targets):
    sample=tokens[:n]
    windows=[sample[i:i+50] for i in range(0,n,50)]
    counts=collections.Counter(sample)
    return dict(total=len(tokens),sample=n,unique=len(counts),
                unique50=round(statistics.mean(len(set(w)) for w in windows),2) if windows else None,
                recurring=sum(v>=2 for v in counts.values()),long=sum(len(w)>=7 for w in sample),
                targetTypes=sum(w in counts for w in targets) if targets else None,
                targetRepeats=sum(counts[w]>=2 for w in targets) if targets else None)
def measure(db,request):
    p=request['profile']
    kind=p['id']
    tokens=words(' '.join((t['text'].splitlines()[0] if request['profile']['id']==22 and t.get('audio') else t['text']) for u in request['units'] for t in u['steps']))
    targets=set(w.lower() for u in request['units'] for w in u.get('headwords',[]))
    pairs=[]
    for key in CANDIDATES.get(kind,[]):
        meta=db.execute('SELECT id,publisher,series,grade_band,role,status,pages,hash FROM docs WHERE id=?',(key,)).fetchone()
        if not meta:continue
        if meta['role'] not in ['본책','본문','미리보기','단어장']:continue
        data=db.execute('SELECT p,text FROM pages WHERE doc_id=? ORDER BY p',(key,))
        blocks=[(page,words(body)) for page,body in data if body]
        available=[(page,w) for page,w in blocks if len(w)>=20]
        other=[t for _,w in available for t in w]
        n=min(1000,len(tokens),len(other))//50*50
        if n<50:continue
        used=[]; length=0
        for page,w in available:
            used.append(page);length+=len(w)
            if length>=n:break
        pairs.append(dict(source=dict(meta),eligiblePages=len(available),usedPages=used,
                          ours=stats(tokens,n,targets),external=stats(other,n,targets),
                          referenceSignature=hashlib.sha256(' '.join(other[:n]).encode()).hexdigest()))
    return dict(kind=kind,name=p['name'],digest=request['digest'],targets=len(targets),pairs=pairs,
                status='영어 표층 지표만 대조' if pairs else '동일 기준 문헌 대조 보류',marketWin=None,
                effect=None,publication=False,studyRequired=p['measure'])
def main():
    ap=argparse.ArgumentParser()
    ap.add_argument('requests',type=Path,help='local directory containing create-N.json receipts')
    ap.add_argument('out',type=Path)
    ap.add_argument('--corpus',type=Path,default=Path('D:/workspace/projects/_workspace-materials/textbook-corpus/corpus.db'))
    ap.add_argument('--store',type=Path,default=Path(__file__).resolve().parents[2]/'work/everyen-studio')
    args=ap.parse_args()
    db=sqlite3.connect(args.corpus.resolve().as_uri()+'?mode=ro',uri=True)
    db.execute('PRAGMA query_only=ON')
    db.row_factory=sqlite3.Row
    db.execute('BEGIN')
    rows=[]
    for f in sorted(args.requests.glob('create-*.json')):
        receipt=json.loads(f.read_bytes())
        if not receipt.get('id'):continue
        if not re.fullmatch('[a-f0-9-]{36}',receipt['id']):raise ValueError('id')
        req=json.loads((args.store/receipt['id']/'volume.json').read_bytes())
        if req['digest']!=receipt['digest'] or req['id']!=receipt['id']:raise ValueError('mismatch')
        rows.append(measure(db,req))
    rows.sort(key=lambda r:r['kind'])
    info=dict(corpusDocs=db.execute('SELECT COUNT(*) FROM docs').fetchone()[0],
              corpusPages=db.execute('SELECT COUNT(*) FROM pages').fetchone()[0],
              methodology='자사 학생 학습 활동의 text 필드와 시판서 영어 20단어 이상 수록 쪽을 각각 순서대로 토큰화한다. 양측에서 가능한 동일한 50단어 배수(최대 1000)로 자른다. 영어 소문자·아포스트로피 기준이며 굴절형을 합치지 않는다. 50단어당 평균 서로 다른 표기, 반복 표기와 긴 단어 수는 기술 지표다. 원문 추출 시 지시문·표제·해설 혼입, OCR, 표본·판형 차이가 남아 있다. 같은 어휘 표적은 자사 표제어를 기준으로 하므로 탐색 전용이다. 동일 목표·수준·시간·발행 범위의 비교시험이나 우위 판정이 아니다.',
              rows=rows)
    db.close()
    args.out.mkdir(parents=True,exist_ok=True)
    (args.out/'local-market.json').write_text(json.dumps(info,ensure_ascii=False,indent=2),'utf8')
    with (args.out/'local-market.csv').open('w',encoding='utf-8-sig',newline='') as out:
        w=csv.writer(out)
        w.writerow(['유형','제품군','참고 교재','범위','대상','코퍼스ID','쪽','동일 단어 수','50단어당 고유 표기(자사)','50단어당 고유 표기(시판)','2회 이상 표기(자사)','2회 이상 표기(시판)','7글자 이상(자사)','7글자 이상(시판)','판정'])
        for r in rows:
            if not r['pairs']:w.writerow([r['kind'],r['name']]+['']*13+[r['status']])
            for item in r['pairs']:
                m=item['source'];a,b=item['ours'],item['external']
                w.writerow([r['kind'],r['name'],m['publisher']+' '+m['series'],m['role'],m['grade_band'],m['id'],' '.join(map(str,item['usedPages'])),a['sample'],a['unique50'],b['unique50'],a['recurring'],b['recurring'],a['long'],b['long'],r['status']])
    print('volumes',len(rows),'with local samples',sum(bool(r['pairs']) for r in rows),'pairs',sum(len(r['pairs']) for r in rows))

if __name__=='__main__':main()
