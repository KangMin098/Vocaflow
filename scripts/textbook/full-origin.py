"""Offline sidecar for everyen.full/1. No sign-off or request modification.

python full-origin.py --requests current --store D:/workspace/projects/vocaflow/main/work/everyen-studio --out origin.json
First run without --evidence supplies volumeDigest and unitDigest. Optional --evidence
points to JSON {"schema":"origin-links/1","links":[{"kind":1,"unit":1,
"volumeDigest":"...","unitDigest":"...","type":"source","file":"proof.pdf",
"sha256":"..."}]}. type: source | rights. Files are local siblings of the links
file (no absolute paths, ADS, subdirectories or links). Hash linkage only; a
separate authorized reviewer must inspect provenance, coverage and permission.
"""
from pathlib import Path
import argparse, hashlib, json, re, sys, unicodedata

def require(ok,code):
    if not ok: raise ValueError(code)

def unique(pairs):
    result={}
    for key,value in pairs:
        require(key not in result,'duplicate_key')
        result[key]=value
    return result

def decode(raw):
    return json.loads(raw.decode('utf-8-sig'),object_pairs_hook=unique)

def sha(raw):
    return hashlib.sha256(raw).hexdigest()

def digest(value):
    # Preserves source insertion order as in full.ts makeDigest for schema /1.
    return sha(json.dumps(value,separators=(',',':'),ensure_ascii=False,allow_nan=False).encode())

def norm(text):
    return ''.join(ch for ch in unicodedata.normalize('NFKC',text).lower() if unicodedata.category(ch)[0] in 'LN')

def local(parent,name):
    p=parent/name
    require(not p.is_symlink() and p.resolve(strict=True)==parent/name,'unexpected_link')
    return p

def evidence(path):
    if path is None:return {}
    path=Path(path).resolve(strict=True)
    data=decode(path.read_bytes())
    require(data.get('schema')=='origin-links/1' and isinstance(data.get('links'),list),'invalid_links')
    index={}; seen=set(); files={}
    for e in data['links']:
        require(set(e)==set('kind unit volumeDigest unitDigest type file sha256'.split()),'link_fields')
        require(type(e['kind']) is int and type(e['unit']) is int and e['type'] in ('source','rights'),'link_key')
        key=e['kind'],e['unit'],e['volumeDigest'],e['unitDigest']
        name=e['file']
        require(isinstance(name,str) and re.fullmatch(r'[\w][\w .()-]{0,160}\.(?:pdf|png|jpg|jpeg|txt|md|json|csv|docx|hwpx?)',name,re.I),'invalid_file')
        file=local(path.parent,name)
        require(file!=path and file.is_file() and file.stat().st_size>0,'empty_or_invalid_evidence')
        if file not in files:
            h=hashlib.sha256()
            with file.open('rb') as inp:
                for chunk in iter(lambda:inp.read(1048576),b''):h.update(chunk)
            files[file]=h.hexdigest()
        require(files[file]==e['sha256'],'evidence_hash_mismatch')
        identifier=key+(e['type'],files[file])
        require(identifier not in seen,'duplicate_evidence')
        seen.add(identifier)
        index.setdefault(key,[]).append({'type':e['type'],'sha256':files[file]})
    return index

def export(requests,store,links=None,kinds=range(1,45)):
    requests=Path(requests).resolve(strict=True);store=Path(store).resolve(strict=True)
    pending={}
    for path in links if isinstance(links,list) else [links]:
        for key,attachments in evidence(path).items():
            group=pending.setdefault(key,[])
            for item in attachments:
                require(item not in group,'duplicate_evidence')
                group.append(item)
    books=[]; source_count=rights_count=tasks_count=0
    kinds=list(kinds)
    require(kinds and len(set(kinds))==len(kinds) and all(type(k)is int and 1<=k<=44 for k in kinds),'kind')
    for k in kinds:
        receipt=local(requests,f'create-{k}.json').read_bytes()
        r=decode(receipt)
        require(re.fullmatch('[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}',r['id']),'receipt_id')
        raw=local(local(store,r['id']),'volume.json').read_bytes()
        req=decode(raw); report=r['report']
        require(req['schema']=='everyen.full/1' and req['transfer']=='claude-review-only' and req['id']==r['id'],'version')
        source=req['source']; units=req['units']
        require(type(req['profile']['id']) is int and req['profile']['id']==report['id']==k and isinstance(source,str) and source.strip() and report['source']==source,'profile')
        vd=digest(['full/1',req['profile'],source,units])
        require(vd==r['digest']==req['digest'],'volume_digest_mismatch')
        require(isinstance(units,list) and 1<=len(units)==report['count']<=80,'units')
        rows=[]; count=0
        for i,u in enumerate(units,1):
            require(type(u['id']) is int and u['id']==k and isinstance(u['steps'],list) and len(u['steps'])>=2,'unit')
            require(not set(u)-set('id title goal teach steps a b follow headwords'.split()),'unsupported_unit_schema')
            ud=digest(u); tasks=[]; family=[]
            attachments=pending.pop((k,i,vd,ud),[])
            for slot,t in list(enumerate(u['steps'],1))+[('A',u['a']),('B',u['b'])]:
                require(not set(t)-set('text prompt answer why audio art'.split()) and all(isinstance(t.get(key),str) and t[key].strip() for key in ('text','prompt','answer','why')),'task_fields')
                if type(slot)is int:family.append([norm(t['text']),norm(t.get('audio','')),t.get('art','')])
                tasks.append(dict(id=f'{i}-{slot}',taskDigest=digest(t),assets={f:sha(t[f].encode()) for f in ('text','art','audio') if f in t}))
            count+=len(tasks)
            source_link=any(a['type']=='source' for a in attachments)
            rights_link=any(a['type']=='rights' for a in attachments)
            source_count+=source_link;rights_count+=rights_link
            rows.append(dict(unit=i,unitDigest=ud,family=digest(family),tasks=tasks,links=attachments,
                             sourceEvidence='해시 연결·내용 미확인' if source_link else '증빙 없음·미확인',
                             rightsEvidence='해시 연결·권한 미확인' if rights_link else '증빙 없음·미확인',
                             rightsVerified=False,publication=False))
        require(count==report['activities'],'activity_count')
        tasks_count+=count
        books.append(dict(kind=k,volumeDigest=vd,receiptSha256=sha(receipt),volumeSha256=sha(raw),
            sourceLabelSha256=sha(source.encode()),labelType='자체 개발 표기' if source=='everyEN · 자체 개발 원고' else '사용자 제공 표기',
            reportedGap='출처·권리 근거 누락' in report['gaps'],unitCount=len(rows),units=rows))
    require(not pending,'unmatched_or_stale_evidence')
    return dict(schema='everyen.origin/1',bookCount=len(books),unitCount=sum(b['unitCount'] for b in books),
                activities=tasks_count,sourceLinkedUnits=source_count,rightsLinkedUnits=rights_count,
                reportedGapBooks=sum(b['reportedGap'] for b in books),books=books,manifestDigest=digest(books),
                scope=dict(rightsVerified=False,publication=False,productionRights=False,liveSupply=False,claimAuthorized=False),
                notice='원고·증빙 파일의 동일성만 기록한다. 자료명·생성 문구·검수 통과·SHA 일치는 이용 허락의 증명이 아니다. 기존 요청과 승인 상태를 변경하지 않는다. audio와 art는 대본·그림 설명이며 실제 매체 권리는 별도로 확인한다.')

def main():
    ap=argparse.ArgumentParser(description=__doc__,formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--requests',type=Path,required=True)
    ap.add_argument('--store',type=Path,required=True)
    ap.add_argument('--evidence',type=Path,action='append',help='Repeat to combine source and rights manifests. Each resolves its own local files.')
    ap.add_argument('--out',type=Path,help='New file only. Omit for JSON on stdout.')
    ap.add_argument('--kind',type=int,action='append',help='Repeat for a subset. Default all 44.')
    a=ap.parse_args()
    try:
        result=export(a.requests,a.store,a.evidence,a.kind or range(1,45))
        encoded=json.dumps(result,ensure_ascii=False,indent=2)+'\n'
        if a.out:
            with a.out.open('x',encoding='utf8') as fp:fp.write(encoded)
        else:sys.stdout.buffer.write(encoded.encode('utf8'))
    except (OSError,KeyError,TypeError,ValueError,AttributeError) as err:
        message=str(err) if type(err)is ValueError and re.fullmatch('[a-z_]+',str(err)) else type(err).__name__
        ap.exit(2,'origin_export_failed: '+message+'\n')
if __name__=='__main__':main()
