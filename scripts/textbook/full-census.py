"""Offline only. Report aggregate descriptors, never OCR strings or individual records."""
import collections as C
import csv
import hashlib
import json
from pathlib import Path
import re
import sqlite3
import unicodedata
from contextlib import closing

import argparse
import collections

AGES = {'초3–4':(3,4), '초5–6':(5,6), '중등':(7,9), '고1–2':(10,11), '고3·대입':(12,12)}
MIN = 200
def digest(s):
    return hashlib.sha256(s.encode('utf8')).hexdigest()

def load_volumes(rows):
    receipts = {}
    for f in sorted(ROOT.glob('create-*.json')):
        r = json.loads(f.read_bytes())
        if re.fullmatch(r'[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}', r.get('id','')):
            receipts[r.get('digest')] = r['id']
    for row in rows:
        rid = receipts[row['digest']]
        vol = json.loads((STORE/rid/'volume.json').read_bytes())
        raw = json.dumps(['full/1',vol['profile'],vol['source'],vol['units']],ensure_ascii=False,separators=(',',':'))
        if (vol['id'],vol['profile']['id'],vol['digest'],digest(raw)) != (rid,row['kind'],row['digest'],row['digest']):
            raise ValueError(('volume changed',row['kind']))
        yield row,vol

def words(s):
    return re.findall(r"[a-z]+(?:'[a-z]+)?",unicodedata.normalize('NFKC',s).lower().replace('’',"'"))

def flags(s,t):
    found = set()
    if len(t)<20: found.add('short')
    if re.search(r'목\s*차|차\s*례|구성과\s*특징|학습\s*계획표|\bcontents\b|저작권|copyright|isbn|판권|펴낸이|이\s*책의\s*구성',s,re.I) or len(re.findall(r'(?:\.{3,}|…+)\s*\d+',s))>=2:
        found.add('front')
    if re.search(r'정답\s*(?:과|및|해설|[·/])|오답\s*풀이|오답\s*분석|해설지|answer\s*key|정답률|본문\s*해석',s,re.I):
        found.add('key')
    if '\ufffd' in s or any(len(w)>30 for w in t) or sum(len(w)==1 and w not in ('i','a') for w in t)>len(t)*.15 or len(re.findall('[a-zA-Z]\\d[a-zA-Z]',s))>=3:
        found.add('ocr')
    return found

def document(db,key):
    doc=dict(db.execute('select id,hash,grade_min,grade_max,grade_band,category,status,role,page_kind,pages from docs where id=?',(key,)).fetchone())
    pages=[]; seen=set(); old=[]; totals=C.Counter(); all_text=hashlib.sha256()
    for p,s in db.execute('select p,text from pages where doc_id=? order by p',(key,)):
        s=s or ''
        t=words(s)
        if len(t)>=20:old.extend(t)
        f=flags(s,t)
        line=' '.join(t)
        all_text.update((line+' ').encode())
        if len(t)>=20 and digest(line) in seen:f.add('duplicate')
        seen.add(digest(line))
        totals.update(f)
        pages.append((p,t,f))
    runs=[]
    for p,t,f in pages:
        if f:continue
        if not runs or runs[-1][-1][0]+1!=p:runs.append([])
        runs[-1].append((p,t))
    # Select by order and minimum length alone, never by measured lexical diversity.
    maximum=max((sum(len(t) for _,t in run) for run in runs if len(run)>=3),default=0)
    run=next((run for run in runs if len(run)>=3 and sum(len(t) for _,t in run)>=MIN),[])
    return doc,old,{p:f for p,t,f in pages},totals,run,maximum,all_text.hexdigest()

def metrics(tokens):
    counts=C.Counter(tokens)
    sizes=[len(set(tokens[i:i+50])) for i in range(0,len(tokens),50)]
    return dict(unique50=sum(sizes)/len(sizes),min50=min(sizes),max50=max(sizes),
                repeatedTypes=sum(v>=2 for v in counts.values()),longTokens=sum(len(w)>=7 for w in tokens))

def snapshot(db, rows):
    originals = {(r['kind'], p['source']['id']): p for r in rows for p in r['pairs']}
    old_ids = {k for _, k in originals}
    ids = [r[0] for r in db.execute('select id from docs order by id')]
    if not old_ids.issubset(ids):
        raise ValueError('missing prior source')
    docs = []
    for key in ids:
        d, tokens, flags, counts, run, maximum, fingerprint = document(db, key)
        for (_, ref), p in originals.items():
            if key != ref:
                continue
            sample = p['ours']['sample']
            if (any(p['source'][k] != d[k] for k in ['hash', 'role', 'grade_band', 'pages', 'status'])
                or len(tokens) != p['external']['total']
                or digest(' '.join(tokens[:sample])) != p['referenceSignature']):
                raise ValueError('prior reference changed')
        docs.append((d, len(flags), counts, run, maximum, fingerprint))
    return docs, originals, old_ids


def census(db, rows):
    docs, originals, old_ids = snapshot(db, rows)
    ages = dict(AGES, **{'초1–2': (1, 2)})
    file_count = collections.Counter(d['hash'] for d, *_ in docs)
    results = []
    for row, vol in load_volumes(rows):
        p = vol['profile']
        own = words(' '.join((t['text'].splitlines()[0] if vol['profile']['id']==22 and t.get('audio') else t['text']) for u in vol['units'] for t in u['steps']))
        if any(pair['ours']['total'] != len(own) for pair in row['pairs']):
            raise ValueError('prior sample changed')
        seen, files, excerpts = set(), set(), set()
        # Existing pair first. A duplicate newly found later cannot displace it.
        for d, pages, counts, run, maximum, fingerprint in sorted(
                docs, key=lambda x: ((row['kind'], x[0]['id']) not in originals, x[0]['id'])):
            prior = (row['kind'], d['id']) in originals
            grade = (d['grade_min'], d['grade_max'])
            bounds = ages.get(p['age'])
            age_ok = bounds is not None and bounds == grade
            subject_ok = p['area'] == d['category']
            reasons = []
            if d['role'] != '본책':
                reasons.append('본책 아님')
            if not age_ok:
                reasons.append('학년 미확인' if bounds is None or None in grade else '학년 구간 상이')
            if not subject_ok:
                reasons.append('분류 상이')
            if not d['hash'] or d['status'] != 'ok' or d['page_kind'] != 'page' or pages != d['pages']:
                reasons.append('추출 또는 쪽수 확인 필요')
            metadata = not reasons
            if len(own) < MIN:
                reasons.append('자사 연습 본문 200단어 미만')
            if not run:
                reasons.append('시판 연속 표본 부족')
            rec = dict(kind=p['id'], age=p['age'], area=p['area'], volumeDigest=row['digest'],
                       ownWords=len(own), doc=d['id'], fileCopies=file_count[d['hash']],
                       priorPair=int(prior), priorDoc=int(d['id'] in old_ids),
                       role=d['role'], externalAge=d['grade_band'], externalArea=d['category'],
                       gradeExact=int(age_ok), areaExact=int(subject_ok), metadataEligible=int(metadata),
                       extraction=d['status'], pageKind=d['page_kind'], catalogPages=d['pages'],
                       actualPages=pages, maxRunWords=maximum, frontPages=counts['front'],
                       keyPages=counts['key'], ocrPages=counts['ocr'], shortPages=counts['short'],
                       duplicatePages=counts['duplicate'], enoughBeforeCut=int(not reasons))
            if not reasons:
                n = min(1000, len(own), sum(len(w) for _, w in run)) // 50 * 50
                other, used = [], []
                for page, tokens in run:
                    if len(other) >= n:
                        break
                    used.append(page)
                    other.extend(tokens)
                rec.update(prefixWords=n, prefixPages=len(used))
                if len(used) < 3:
                    reasons.append('동일 분량 절단 후 실제 3쪽 미만')
                excerpt=hashlib.sha256(' '.join(other[:n]).encode('utf8')).hexdigest()
                rec['excerptSHA256']=excerpt
                if excerpt in excerpts:
                    reasons.append('유형 내 동일 영어 표본')
                if fingerprint in seen or d['hash'] in files:
                    reasons.append('유형 내 문헌 중복')
                if not reasons:
                    excerpts.add(excerpt)
                    files.add(d['hash'])
                    seen.add(fingerprint)
                    rec.update(startPage=used[0], endPage=used[-1])
                    for key, seq in [('own', own), ('ext', other)]:
                        rec.update({key+'_'+k:v for k,v in metrics(seq[:n]).items()})
            rec.update(surfaceOnly=int(not reasons), reason=' · '.join(reasons) or '표층 통계만 가능',
                       taskEquivalence='미검증', marketClaim='보류')
            results.append(rec)
    if len({(r['kind'], r['doc']) for r in results}) != len(rows)*len(docs):
        raise ValueError('incomplete grid')
    print('docs/files/priorDocs/priorPairs', len(docs), len(file_count), len(old_ids), len(originals))
    for key in ['metadataEligible', 'enoughBeforeCut', 'surfaceOnly']:
        subset = [r for r in results if r[key]]
        print(key, len(subset), 'new pairs', sum(not r['priorPair'] for r in subset),
              'new docs', len({r['doc'] for r in subset if not r['priorDoc']}),
              'by kind', dict(collections.Counter(r['kind'] for r in subset)))
    for r in results:
        if r['metadataEligible']:
            print(r['kind'], r['doc'], r['ownWords'], r['maxRunWords'], r.get('prefixPages'), r['reason'])
    return results


def main():
    global ROOT, OUT, STORE, DB
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('requests',type=Path,help='same receipt directory used by full-market.py')
    parser.add_argument('out',type=Path,help='directory with local-market.json from full-market.py')
    parser.add_argument('--store',type=Path,default=Path(__file__).resolve().parents[2]/'work/everyen-studio')
    parser.add_argument('--corpus',type=Path,required=True)
    args=parser.parse_args()
    ROOT,OUT,STORE,DB=(p.resolve(strict=True) for p in (args.requests,args.out,args.store,args.corpus))
    source = (OUT/'local-market.json').read_bytes()
    rows = json.loads(source)['rows']
    if sorted(r['kind'] for r in rows) != list(range(1, 45)):
        raise ValueError('inventory changed')
    with closing(sqlite3.connect(DB.as_uri()+'?mode=ro', uri=True)) as db:
        db.row_factory = sqlite3.Row
        db.execute('PRAGMA query_only=ON')
        db.execute('BEGIN')
        records = census(db, rows)
    source_hash = hashlib.sha256(source).hexdigest()
    if (OUT/'local-market.json').read_bytes() != source:
        raise ValueError('input changed during scan')
    for r in records:
        r['sourceSHA256'] = source_hash
    with (OUT/'expanded-market.csv').open('w', encoding='utf-8-sig', newline='') as f:
        writer = csv.DictWriter(f, fieldnames=list(dict.fromkeys(k for r in records for k in r)))
        writer.writeheader()
        writer.writerows(records)


if __name__ == '__main__':
    main()
