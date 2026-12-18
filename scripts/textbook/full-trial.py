"""Offline comparison, one preregistered study and edition pair per invocation.
python full-trial.py catalog outputs/full44 fresh-catalog.json
python full-trial.py preflight outputs/full44 protocol.json report.json --evidence files.json --lock SHA256
python full-trial.py check outputs/full44 protocol.json observations.csv report.json --lock SHA256 --evidence files.json

Observed CLI reports require a local evidence manifest. Its keys are listed by catalog
under evidenceFiles. Values are relative paths within the manifest directory. Files
stay local. Preflight verifies bytes and allocation, never authenticity or approval.

For a private 1000-word dictionary planning catalog add --picture STUDIO SPEECH HTML
to both commands. This substitutes kind 11 only in memory. Its rights and listening
review remain pending, so this edition permits synthetic checks only.

Fill the catalog's example protocol BEFORE testing. Archive its exact SHA256 independently.
A=everyEN B=commercial, X/Y=unseen equated third-party assessments. Randomly assign
learners within blocks of four to all AB/BA × XY/YX cells before instruction.
Keep pseudonym linkage, consent, rights, assessment sheets and external evidence outside
this tool. Use random UUID4 IDs, never names or hashes of names. No raw learner rows in output.
Score points earned/maximum using the fixed direction in the scoring plan (higher is better).
Technical validation cannot verify authenticity, authorization, equivalence or causal effects.
"""
import argparse
import io
import csv
import hashlib
import json
import re
from collections import defaultdict
from pathlib import Path
from statistics import mean, stdev
from uuid import UUID

CELLS = {"ABXY","ABYX","BAXY","BAYX"}
FIELDS = "learner,period,arm,form,day,seconds,condition_sha256,assessment_sha256,edition,first_unseen,no_hint,points"
RECORD = dict(learner="",block=1,cell="ABXY")
EXAMPLE = dict(kind=0,edition_id="",digest="",student_sha256="",task_sha256="",mode="synthetic",
               source_id="",source_hash="",source_role="",edition_sha256="",
               rights_sha256="",consent_sha256="",randomization_sha256="",sampling_sha256="",
               comparability_sha256="",condition_sha256="",scoring_sha256="",
               form_x="",form_y="",rights_scope="pending",matched_grade_goal=False,
               blinded_scoring=False,independent_forms=False,eligible=0,declined=0,
               exposure_seconds=0,washout_days=0,delay_days=0,max_points=0,
               roster=[RECORD])
def require(value,code):
    if not value:
        raise ValueError(code)

def sha(data):
    return hashlib.sha256(data).hexdigest()

def unique(pairs):
    d=dict(pairs)
    require(len(d)==len(pairs),"duplicate JSON key")
    return d

def catalog(root):
    with (root/"status.csv").open(encoding="utf-8-sig",newline="") as f:
        rows=list(csv.DictReader(f))
    index={int(r["번호"]):r for r in rows}
    market=json.loads((root/"local-market.json").read_bytes(),object_pairs_hook=unique)["rows"]
    require(len(rows)==len(market)==44 and sorted(r["kind"] for r in market)==sorted(index)==list(range(1,45)),"44 kinds")
    result=[]
    links=re.findall(r'href="(\d{2}-[a-f0-9]{12})/student.html"',(root/"index.html").read_text("utf8"))
    require(len(links)==44 and {int(n[:2]) for n in links}==set(index),"student links")
    for r in market:
        k=r["kind"]
        current=index[k]
        require(r["digest"]==current["원고 SHA256"] and r["name"]==current["제품군"],"stale market")
        task=r["studyRequired"]
        require(isinstance(task,str) and task.strip(),"task")
        slot=next(n for n in links if n[:2]==f"{k:02}")
        student=(root/slot/"student.html").read_bytes()
        require(current["출력 확인"]=="완료" and bool(student),"missing student output")
        result.append(dict(kind=k,student_sha256=sha(student),name=r["name"],task=task,task_sha256=sha(task.encode()),
                           digest=r["digest"],edition_id=current["판본 ID"],review=current["Claude 검수"],
                           candidates=[dict(source_id=p["source"]["id"],source_hash=p["source"]["hash"],
                                            source_role=p["source"]["role"]) for p in r["pairs"]]))
    return result

def picture_variant(books, studio, speech, html):
    """Rebuild the student artifact from the administrator's private inventory."""
    from picture_book import render, require_complete, coverage
    folder=studio/"picture-draft"
    current=folder/"current"
    version=current.read_text("ascii")
    cache={}

    def audited(key):
        require(re.fullmatch(r"[0-9a-f]{64}",key),"snapshot key")
        if key not in cache:
            path=folder/(key+".json")
            require(not path.is_symlink(),"linked evidence")
            raw=path.read_bytes()
            require(sha(raw)==key,"changed evidence")
            cache[key]=json.loads(raw,object_pairs_hook=unique)
        return cache[key]

    def proof(key):
        r=audited(key)
        require(r["session"] and r["models"] and all(m.lower().startswith("claude") for m in r["models"])
                and re.fullmatch(r"[0-9a-f]{64}",r["promptHash"]),"Claude receipt")
        return r["result"]

    draft=audited(version)
    require(draft["schema"]=="picture-draft/1","snapshot schema")
    require_complete(draft)
    images=set()
    for i,r in enumerate(draft["rows"],1):
        fields=[r[k] for k in ("topic","word","meaning","cue")]
        require(sha(json.dumps(fields,ensure_ascii=False).encode())==r["id"],"card binding")
        require(proof(r["textReceipt"])["checks"][str(i)]=="pass","text review")
        check=proof(r["visionReceipt"])["imageChecks"][r["id"]]
        require(check["visualInspection"] is True and check["judgment"]=="pass" and check["reason"].strip()
                and check["image_sha256"]==r["image"] and r["image"] not in images,"picture review")
        images.add(r["image"])
    student=sha(html.read_bytes())
    require(sha(render(draft,folder,version,speech).encode())==student,"student artifact")
    require(current.read_text("ascii")==version,"snapshot moved")
    base=next(b for b in books if b["kind"]==11)
    variant=dict(base,edition_id="picture-"+student,digest=version,student_sha256=student,
                 name=base["name"]+" · 1,000단어 내부 확장판",review="text_visual_only",
                 rights="pending",audioReview="pending",publication=False,marketWin=None,
                 coverage=coverage(draft),candidates=[],replacesInCatalogOnly=base["edition_id"])
    return [variant if b["kind"]==11 else b for b in books]


def integer(v,lo,hi):
    require(type(v) is int and lo<=v<=hi,"integer bounds")

def readnum(s,lo,hi):
    require(isinstance(s,str) and re.fullmatch(r"0|[1-9][0-9]{0,8}",s),"numeric field")
    n=int(s)
    integer(n,lo,hi)
    return n

def validate(p,books):
    require(isinstance(p,dict) and p.keys()==EXAMPLE.keys(),"protocol fields")
    integer(p["kind"],1,44)
    b=next(r for r in books if r["kind"]==p["kind"])
    require(all(p[key]==b[key] for key in ("edition_id","digest","student_sha256","task_sha256")),"edition or task mismatch")
    if b["review"]=="text_visual_only":
        require(b["kind"]==11 and p["mode"]=="synthetic","private draft only")
    else:
        require(b["review"]=="pass","edition not ready")
    require(p["mode"] in ("synthetic","observed"),"mode")
    require(p["source_role"] in ("본책","본문","단어장"),"excluded source")
    require(re.fullmatch(r"[0-9a-f]{12}",p["source_id"]) and re.fullmatch(r"[0-9a-f]{40}(?:[0-9a-f]{24})?",p["source_hash"]),"source")
    known=[(x,c) for x in books for c in x["candidates"] if p["source_id"]==c["source_id"] or p["source_hash"]==c["source_hash"]]
    if known:
        require(any(x["kind"]==p["kind"] and all(p[k]==v for k,v in c.items()) for x,c in known),"candidate mismatch")
    require(p["rights_scope"]=="authorized_comparative_learner_use","rights")
    for key in ("matched_grade_goal","blinded_scoring","independent_forms"):
        require(p[key] is True,key)
    for key in p:
        if key.endswith("_sha256") or key in ("form_x","form_y","digest"):
            require(isinstance(p[key],str) and re.fullmatch("[0-9a-f]{64}",p[key]) and len(set(p[key]))>1,key)
    require(len({p[t] for t in ("form_x","form_y","digest","edition_sha256","student_sha256")})==5,"form reuse")
    for key,lo,hi in [("max_points",1,100000),("exposure_seconds",1,14400),("eligible",4,100000),
                      ("declined",0,100000),("washout_days",1,365),("delay_days",0,365)]:
        integer(p[key],lo,hi)
    if p["kind"]==19:require(p["delay_days"]==7,"day 7")
    if p["kind"]==15:require(p["delay_days"]>=2,"delayed recall")
    require(isinstance(p["roster"],list) and len(p["roster"])==p["eligible"]-p["declined"]>0,"sampling denominator")
    assignment={}
    blocks=defaultdict(set)
    for a in p["roster"]:
        require(type(a) is dict and a.keys()==RECORD.keys(),"roster fields")
        learner=a["learner"]
        require(isinstance(learner,str) and str(UUID(learner))==learner and UUID(learner).version==4,"random ID")
        require(learner not in assignment,"duplicated learner")
        integer(a["block"],1,100000)
        cell=a["cell"]
        block=blocks[a["block"]]
        require(cell in CELLS and cell not in block,"order or form imbalance")
        block.add(cell)
        assignment[learner]=cell
    require(all(block==CELLS for block in blocks.values()),"incomplete randomization block")
    return b,assignment

EVIDENCE_KEYS=("source_hash","edition_sha256","rights_sha256","consent_sha256",
               "randomization_sha256","sampling_sha256","comparability_sha256",
               "condition_sha256","scoring_sha256","form_x","form_y")


def evidence_summary(protocol, manifest):
    """Never serialize paths, identifying data, or the contents of supporting files."""
    files=json.loads(manifest.read_bytes(),object_pairs_hook=unique)
    require(type(files) is dict and set(files)<=set(EVIDENCE_KEYS),"evidence manifest")
    base=manifest.resolve(strict=True).parent
    missing=[]
    mismatched=[]
    for key in EVIDENCE_KEYS:
        value=files.get(key)
        if not value:
            missing.append(key)
            continue
        require(type(value) is str,"file name")
        rel=Path(value)
        require(not rel.anchor and ".." not in rel.parts and ":" not in value,"relative file")
        path=(base/rel).resolve()
        require(path.is_relative_to(base),"outside evidence directory")
        if not path.is_file() or not path.stat().st_size:
            missing.append(key)
            continue
        expected=protocol[key]
        # Some historical corpus records use SHA-1. The actual comparator always uses SHA-256.
        algo="sha1" if key=="source_hash" and len(expected)==40 else "sha256"
        digest=hashlib.new(algo)
        with path.open("rb") as f:
            for chunk in iter(lambda:f.read(1024*1024),b""):
                digest.update(chunk)
        if digest.hexdigest()!=expected:
            mismatched.append(key)
    return dict(required=len(EVIDENCE_KEYS),matched=len(EVIDENCE_KEYS)-len(missing)-len(mismatched),
                missing=missing,mismatched=mismatched,allMatched=not missing and not mismatched,
                authenticityVerified=False,rightsApproved=False)


def paired_delta(cell,points):
    """Within-learner difference, independent of delivery order."""
    return (points[0]-points[1])*(1 if cell[0]=="A" else -1)

def summarize(books,p,rows):
    b,assignment=validate(p,books)
    require(rows.fieldnames==FIELDS.split(","),"unrecognized columns")
    by_id=defaultdict(dict)
    for r in rows:
        require(None not in r and None not in r.values(),"row shape")
        uid=r["learner"]
        require(uid in assignment,"unknown learner")
        i=readnum(r["period"],1,2)-1
        require(i not in by_id[uid],"duplicate period")
        a=assignment[uid]
        require(r["arm"]==a[i] and r["form"]==a[i+2],"assignment")
        require(r["edition"]==p["student_sha256" if r["arm"]=="A" else "edition_sha256"],"edition")
        require(r["assessment_sha256"]==p["form_"+r["form"].lower()],"assessment")
        require(r["condition_sha256"]==p["condition_sha256"] and readnum(r["seconds"],1,14400)==p["exposure_seconds"],"condition")
        require(readnum(r["day"],0,1100)==p["delay_days"]+i*(p["delay_days"]+p["washout_days"]),"schedule")
        require(r["first_unseen"]==r["no_hint"]=="1","repeat or hint")
        by_id[uid][i]=100*readnum(r["points"],0,p["max_points"])/p["max_points"]
    require(set(by_id)==set(assignment),"missing learners")
    for x in by_id.values():require(set(x)=={0,1},"incomplete pair")
    differences=defaultdict(list)
    for uid,cell in assignment.items():
        x=by_id[uid]
        differences[cell].append(paired_delta(cell,x))
    n=len(assignment)
    warnings=["비참여자 존재"] if p["declined"] else []
    synthetic=p["mode"]=="synthetic"
    if n<20:warnings.append("셀당 5명 미만으로 점수 비공개")
    result=dict(kind=b["kind"],edition_id=b["edition_id"],task=b["task"],digest=b["digest"],student_sha256=b["student_sha256"],source_hash=p["source_hash"],
                mode=p["mode"],eligible=p["eligible"],declined=p["declined"],paired=n,
                allocated={k:len(v) for k,v in differences.items()},warnings=warnings,
                status="SYNTHETIC_ONLY" if synthetic else "DECLARED_OBSERVATIONS_ONLY",
                marketWin=None,claimAuthorized=False,publication=False,educationEffectVerified=False,
                limitation="교차설계의 이월 효과와 비참여 편향은 남는다. 권리·동의·성적·동등성 증빙은 별도 확인한다. 유형 간 합산 금지.")
    if not synthetic and n>=20:
        blocks=defaultdict(list)
        for entry in p["roster"]:
            uid=entry["learner"]
            blocks[entry["block"]].append(paired_delta(assignment[uid],by_id[uid]))
        effects=[mean(v) for v in blocks.values()]
        result["blockCount"]=len(effects)
        result["betweenBlockSDPercentagePoints"]=round(stdev(effects),4)
        result["firstPeriodDeltaPercentagePoints"]=round(
            mean(by_id[u][0] for u,a in assignment.items() if a[0]=="A")-
            mean(by_id[u][0] for u,a in assignment.items() if a[0]=="B"),4)
        if mean(effects)*result["firstPeriodDeltaPercentagePoints"]<0:
            warnings.append("첫 기간과 교차평가의 차이 방향이 다름")
        cell_means={k:round(mean(v),4) for k,v in differences.items()}
        if min(cell_means.values())<0<max(cell_means.values()):warnings.append("순서 또는 과제에 따라 차이 방향이 다름")
        result["pairedDeltaPercentagePoints"]=dict(A_minus_B=round(mean(x for group in differences.values() for x in group),4),
                                                  byOrderAndForm=cell_means)
    return result

def main():
    parser=argparse.ArgumentParser(description=__doc__,formatter_class=argparse.RawDescriptionHelpFormatter)
    sub=parser.add_subparsers(dest="action",required=True)
    for op in ("catalog","preflight","check"):
        p=sub.add_parser(op)
        p.add_argument("root",type=Path)
        p.add_argument("--picture",nargs=3,type=Path,metavar=("STUDIO","SPEECH","HTML"))
        if op!="catalog":
            p.add_argument("protocol",type=Path)
            if op=="check":
                p.add_argument("observations",type=Path)
            p.add_argument("--evidence",type=Path,required=op=="preflight")
            p.add_argument("--lock",required=True)
        p.add_argument("out",type=Path)
    args=parser.parse_args()
    books=catalog(args.root)
    if args.picture:
        books=picture_variant(books,*args.picture)
    if args.action=="catalog":
        data=dict(books=books,evidenceFiles=dict.fromkeys(EVIDENCE_KEYS,""),template=EXAMPLE,header=FIELDS,notes=__doc__,
                  rules="등록 전 무작위 4인 블록으로 ABXY·ABYX·BAXY·BAYX 각 1명 배정. 외부 자료는 비교실험 허가 증빙 필수. 미리보기 사용 금지. 조건·과제·채점표·동의·권리 증빙은 SHA256으로 결속. 학습 첫날 0, 관측일은 지연일 및 2×지연일+휴지일. 총점은 높을수록 우수하도록 독립 채점. 명단 누락·중도이탈 시 완료자만 집계하지 않고 보류.")
    else:
        raw=args.protocol.read_bytes()
        require(sha(raw)==args.lock,"protocol changed")
        protocol=json.loads(raw,object_pairs_hook=unique)
        book,_=validate(protocol,books)
        proof=evidence_summary(protocol,args.evidence) if args.evidence else None
        if args.action=="preflight":
            data=dict(kind=book["kind"],edition_id=book["edition_id"],mode=protocol["mode"],
                      status="FILES_MATCHED_ONLY" if proof["allMatched"] else "HOLD",
                      marketWin=None,claimAuthorized=False,publication=False)
        else:
            require(protocol["mode"]=="synthetic" or (proof and proof["allMatched"]),"evidence")
            observed=args.observations.read_bytes()
            with io.StringIO(observed.decode("utf-8-sig"),newline="") as f:
                data=summarize(books,protocol,csv.DictReader(f,strict=True))
            data["observationsSHA256"]=sha(observed)
        data["evidence"]=proof
        data["preregisteredSHA256"]=args.lock
    with args.out.open("x",encoding="utf8") as f:
        json.dump(data,f,ensure_ascii=False,indent=2)
if __name__=="__main__":
    try:main()
    except (ValueError,KeyError,TypeError,OSError,csv.Error,AttributeError,RuntimeError):
        raise SystemExit("HOLD: 입력 형식·판본·권리·배정·미완료·출력 경로 확인. 개인 식별 정보는 출력하지 않습니다.")
