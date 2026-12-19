"""Local-only admin queue for private short reading workbooks.

The web route supplies an authenticated actor via stdin. One bounded supervisor
per active order watches for pauses even while a CLI is busy. Never auto-publish.
"""
from contextlib import contextmanager
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import re
import secrets
import signal
import subprocess
import sys
import tempfile
import time
import traceback
from uuid import uuid4, UUID

from auto_pipeline import (REVIEW, FILES, FILE_MARK, ROLES, STATES, check_votes, classify, digest,
                           inspect, require, review, spec_of, tasks, verify_files, verify_generation)
from functools import partial

HERE = Path(__file__).resolve()
STUDIO = HERE.parents[2] / "work" / "everyen-studio"
ROOT = STUDIO / "reading-jobs"
LIMIT = 900
ACTIVE = {"queued","writing","checking","reviewing","repairing","printing"}
READ = REVIEW["verify"]
WRITE = REVIEW["signed"]


def now():
    return datetime.now(timezone.utc).isoformat()


def key():
    path = STUDIO / ".review-key"
    if not path.exists():
        try:
            with path.open("xb") as f:
                f.write(secrets.token_bytes(32))
        except FileExistsError:
            pass
    secret = path.read_bytes()
    require(len(secret) == 32)
    return secret


@contextmanager
def exclusive(path, timeout=5):
    # Kernel locks are released by the OS on crash. A leftover file is not a lock.
    with path.open("a+b") as f:
        if os.name == "nt":
            import msvcrt
            def lock():
                f.seek(0)
                msvcrt.locking(f.fileno(), msvcrt.LK_NBLCK, 1)
        else:
            import fcntl
            def lock():
                fcntl.flock(f.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
        end = time.monotonic()+timeout
        while True:
            try:
                lock()
                break
            except OSError as e:
                if time.monotonic() >= end:
                    raise TimeoutError("queue busy") from e
                time.sleep(.08)
        yield


def save(folder, state, secret, **changes):
    state.update(changes, updated=now())
    WRITE(folder/"job.json", state, secret)


def read_state(folder, secret):
    s = READ(folder/"job.json", secret)
    require(s["id"] == folder.name)
    return s


def public(s, actor, secret):
    result = {k:s[k] for k in ("id","spec","stage","attempt","detail","created","updated","checked","total","elapsed","limit")}
    # The AI-reviewed edition is readable inside the admin console. A human accept is a
    # separate record for publication review and never a condition of the internal copy.
    state, label = STATES.get(s["stage"], ("", ""))
    result.update(canManage=actor==s["owner"], canAccept=actor!=s["owner"] and s["stage"]=="awaiting",
                  files=sorted(FILES) if state else [], roles=ROLES, state=state, stateLabel=label, fileMark="")
    if state:
        directory = run_path(ROOT/s["id"],s["run"])
        record = READ(directory/"result.json",secret)
        require(digest(record)==s["digest"])
        # Report the footer that is actually printed in this edition's files.
        result["fileMark"] = FILE_MARK if record.get("grading")=="sets" else "내부용 시안 · 권리 확인 전 · 외부 발행 보류"
        votes = record["review"]["votes"]
        units = record["units"]
        lengths = [len(re.findall(r"[a-zA-Z]+(?:['’-][a-zA-Z]+)*",t["text"].splitlines()[0]))
                   for _,t in tasks(units)]
        result["proof"] = dict(digest=s["digest"], sessions=len(votes), passes=s["checked"],
                               titles=[u["title"] for u in units], lengths=lengths,
                               reason=votes[-1]["result"].get("reason","")[:2000],
                               review="ai_independent", accepted=s["stage"]=="done")
    if s["stage"] in STATES or s["stage"]=="blocked":
        result["metrics"] = metrics(ROOT/s["id"], s, secret)
    return result


def metrics(folder, s, secret):
    """Quality numbers of a finished order (design v2 §9). Written once by the run;
    orders made before 2.5 are re-derived from their signed issues and review files.
    Values that the files do not hold stay empty rather than estimated."""
    path = folder/"metrics.json"
    found = READ(path, secret) if path.is_file() else derive_metrics(folder, s, secret)
    return {**found, "elapsed": s["elapsed"]}


def derive_metrics(folder, s, secret, timing=None):
    rounds = sorted(int(p.stem.split("-")[1]) for p in folder.glob("review-*.json"))
    first = None
    if rounds:
        checks = READ(folder/f"review-{rounds[0]}.json", secret)["record"]["votes"][-1]["result"]["checks"]
        first = dict(round=rounds[0], passed=sum(v=="pass" for v in checks.values()), total=len(checks))
    holds = []
    for p in sorted(folder.glob("issues-*.json"), key=lambda p: int(p.stem.split("-")[1])):
        for item, text in READ(p, secret)["issues"].items():
            holds.append(dict(round=int(p.stem.split("-")[1]), item=item, kind=classify(text), text=text[:1200]))
    kinds = {}
    for h in holds:
        kinds[h["kind"]] = kinds.get(h["kind"], 0) + 1
    return dict(version=1, derived=timing is None, firstReview=first, repairs=s["attempt"],
                reviewRounds=len(rounds), holds=holds, holdKinds=kinds,
                timing=timing or {}, elapsed=s["elapsed"], finished=s["stage"] in STATES)


def run_path(folder, run):
    require(str(UUID(run)) == run)
    return folder / run


def prior_units(spec, secret):
    """Accepted earlier volumes of a series order, oldest first. Unchanged editions only."""
    found = []
    origin = spec.get("origin")
    while origin and origin["kind"] == "series":
        require(len(found) < 20)
        folder = ROOT/origin["previous"]
        earlier = read_state(folder, secret)
        require(earlier["stage"] == "done" and earlier["digest"] == origin["digest"])
        record = READ(run_path(folder, earlier["run"])/"result.json", secret)
        require(digest(record) == origin["digest"])
        found.insert(0, record["units"])
        origin = earlier["spec"].get("origin")
    return found


def passages(volumes):
    return [t["text"].splitlines()[0] for units in volumes for _, t in tasks(units)]


def validate_result(folder, s, secret):
    run = run_path(folder,s["run"])
    record = READ(run/"result.json",secret)
    require(record["publication"] is False)
    require(record["job"]==s["id"] and record["run"]==s["run"] and record["spec"]==s["spec"])
    units = record["units"]
    # Editions signed before answer lists existed keep their two-line keys valid.
    require(not inspect(s["spec"], units, passages(prior_units(s["spec"], secret)),
                        legacy=record.get("grading") != "sets"))
    verify_generation(units,record["author"])
    require(not check_votes(record["review"], [k for k,_ in tasks(units)]))
    verify_files(run/"files",record["files"])
    return digest(record)


def arrange(folder,s,secret):
    run = str(uuid4())
    work = run_path(folder,run)
    work.mkdir()
    save(folder,s,secret,stage="queued",run=run,detail="실행 순서를 기다리고 있습니다.",heartbeat=time.time())
    try:
        with (work/"worker.log").open("xb") as log:
            subprocess.Popen([sys.executable,"-B","-X","utf8",str(HERE),"supervise",folder.name,run],
                cwd=work,stdin=subprocess.DEVNULL,stdout=log,stderr=log,
                start_new_session=os.name!="nt",creationflags=getattr(subprocess,"CREATE_NO_WINDOW",0))
    except OSError:
        save(folder,s,secret,stage="paused",detail="실행기 시작 실패. 환경 확인 후 재개하세요.")


def recover(folder,s,secret):
    if s["stage"] in ACTIVE and time.time()-s["heartbeat"]>30:
        try:
            with exclusive(folder/"supervisor.lock",0):
                save(folder,s,secret,stage="paused",detail="실행기 종료 감지. 저장된 단계부터 재개할 수 있습니다.")
        except TimeoutError:
            pass


def request(actor, data):
    require(re.fullmatch("[a-f0-9]{64}",actor))
    ROOT.mkdir(parents=True,exist_ok=True)
    with exclusive(ROOT/"queue.lock"):
        secret = key()
        action = data["action"]
        if action in ("list","create"):
            jobs = []
            for p in ROOT.glob("*/job.json"):
                s = read_state(p.parent,secret)
                recover(p.parent,s,secret)
                jobs.append(s)
            jobs.sort(key=lambda j:j["created"],reverse=True)
            if action=="list":
                return {"jobs":[public(j,actor,secret) for j in jobs]}
            draft = data["spec"]
            origin = draft.get("origin") if type(draft) is dict else None
            if type(origin) is dict and origin.get("kind") == "series":
                # The client names the earlier order only. Volume and edition come from the store.
                require(set(origin) == {"kind", "previous"})
                earlier = next((j for j in jobs if j["id"] == origin["previous"]), None)
                if not earlier or earlier["stage"] != "done":
                    return {"error":"전권은 검수 반영까지 끝난 주문이어야 합니다."}
                if (earlier["spec"]["grade"], earlier["spec"]["level"]) != (draft.get("grade"), draft.get("level")):
                    return {"error":"후속권은 전권과 같은 학년·난이도로 제작합니다."}
                before = earlier["spec"].get("origin") or {}
                volume = before["volume"] + 1 if before.get("kind") == "series" else 2
                if volume > 20:
                    return {"error":"시리즈 권수 한도에 도달했습니다."}
                draft = {**draft, "origin": dict(kind="series", previous=earlier["id"], volume=volume, digest=earlier["digest"])}
            spec = spec_of(draft)
            if spec.get("origin", {}).get("kind") == "cast":
                # One order per saved learning-map demand line, whoever asks.
                for j in jobs:
                    if j["spec"].get("origin", {}).get("line") == spec["origin"]["line"] and j["stage"] != "blocked":
                        return public(j,actor,secret)
            for j in jobs:
                if j["owner"]==actor and j["spec"]==spec and j["stage"]!="blocked":
                    return public(j,actor,secret)
            if any(j["stage"] in ACTIVE and j["owner"]==actor for j in jobs):
                return {"error":"이미 제작 중인 주문이 있습니다. 기존 주문을 확인하세요."}
            uid = str(uuid4())
            folder = ROOT/uid
            folder.mkdir()
            s = dict(id=uid,owner=actor,created=now(),spec=spec,attempt=0,checked=0,total=4*spec["count"],
                     elapsed=0,limit=LIMIT)
            arrange(folder,s,secret)
            return public(s,actor,secret)
        uid = data["id"]
        require(str(UUID(uid)) == uid)
        folder = ROOT/uid
        s = read_state(folder,secret)
        recover(folder,s,secret)
        if action=="pause":
            require(actor==s["owner"] and s["stage"] in ACTIVE)
            (folder/s["run"]/"pause").touch()
            save(folder,s,secret,detail="일시정지 요청을 처리하고 있습니다.")
        elif action=="resume":
            require(actor==s["owner"] and s["stage"]=="paused" and s["elapsed"]<s["limit"])
            for path in ROOT.glob("*/job.json"):
                other = read_state(path.parent, secret)
                recover(path.parent, other, secret)
                if other["owner"] == actor and other["stage"] in ACTIVE:
                    return {"error":"이미 제작 중인 주문이 있습니다. 기존 주문을 확인하세요."}
            arrange(folder,s,secret)
        elif action=="accept":
            if actor==s["owner"]:
                return {"error":"제작자와 다른 관리자가 검수 결과를 반영해야 합니다."}
            require(s["stage"]=="awaiting" and validate_result(folder,s,secret)==s["digest"])
            save(folder,s,secret,stage="done",reviewer=actor,accepted=now(),
                 detail="사람 반영 완료 · 제작자와 다른 관리자가 AI 검수 기록을 확인 · 내부용, 외부 발행 보류")
        elif action=="download":
            # Internal copies open from the AI-reviewed edition. Same digest and file
            # checks as before; a recorded human accept must still come from another admin.
            require(s["stage"] in STATES and data["file"] in FILES)
            require(s["stage"]=="awaiting" or s["reviewer"]!=s["owner"])
            require(validate_result(folder,s,secret)==s["digest"])
            record=READ(folder/s["run"]/"result.json",secret)
            return {"run":s["run"],"sha256":record["files"][data["file"]]}
        else:
            require(action=="status")
        return public(s,actor,secret)


def bind_descendants():
    # If this process is terminated while generating, all its CLI descendants
    # must exit too. On POSIX the supervisor owns a dedicated process group.
    if os.name!="nt":
        return
    import ctypes as c
    from ctypes import wintypes as w
    class Basic(c.Structure):
        _fields_=[("times",c.c_int64*2),("flags",w.DWORD),("min",c.c_size_t),("max",c.c_size_t),
                  ("limit",w.DWORD),("affinity",c.c_size_t),("priority",w.DWORD),("scheduling",w.DWORD)]
    class Extended(c.Structure):
        _fields_=[("basic",Basic),("io",c.c_uint64*6),("memory",c.c_size_t*4)]
    kernel=c.WinDLL("kernel32",use_last_error=True)
    kernel.CreateJobObjectW.restype=w.HANDLE
    job=kernel.CreateJobObjectW(None,None)
    info=Extended()
    info.basic.flags=0x2000
    if not job or not kernel.SetInformationJobObject(w.HANDLE(job),9,c.byref(info),c.sizeof(info)):
        raise c.WinError(c.get_last_error())
    if not kernel.AssignProcessToJobObject(w.HANDLE(job),w.HANDLE(-1)):
        raise c.WinError(c.get_last_error())


def terminate(child):
    if child.poll() is None:
        if os.name=="nt":
            child.kill()
        else:
            os.killpg(child.pid, signal.SIGKILL)
        child.wait(timeout=10)


def supervise(folder, run):
    work=run_path(folder,run)
    secret=key()
    child=None
    with exclusive(folder/"supervisor.lock",10):
        start=time.monotonic()
        initial=read_state(folder,secret)["elapsed"]
        try:
            while True:
                with exclusive(ROOT/"queue.lock"):
                    s=read_state(folder,secret)
                    if s["run"]!=run or s["stage"] not in ACTIVE:
                        return
                    elapsed=initial+int(time.monotonic()-start)
                    update=dict(elapsed=elapsed,heartbeat=time.time())
                    if (work/"pause").exists() or elapsed>=s["limit"]:
                        if child:
                            terminate(child)
                        if elapsed>=s["limit"]:
                            save(folder,s,secret,**update,stage="blocked",detail="주문 실행 시간 한도에 도달했습니다.")
                        else:
                            save(folder,s,secret,**update,stage="paused",detail="일시정지됨 · 현재 원고와 완료한 검수 기록 보존")
                        return
                    if not child:
                        child=subprocess.Popen([sys.executable,"-B","-X","utf8",str(HERE),"work",folder.name,run],
                            cwd=work,start_new_session=os.name!="nt",creationflags=getattr(subprocess,"CREATE_NO_WINDOW",0))
                    ended=child.poll()
                    if (work/"progress.json").is_file():
                        update.update(READ(work/"progress.json",secret))
                    if ended is not None:
                        if ended==0 and (work/"result.json").is_file():
                            update.update(stage="awaiting",digest=validate_result(folder,s,secret),
                                          detail="AI 독립 검수 완료 · Claude 3세션 전 문항 통과와 출력 검사 통과. "
                                                 "내부 열람·다운로드 가능(내부용 · AI 검수 · 외부 발행 보류). 사람 반영은 별도")
                        elif update.get("stage")!="blocked":
                            update.update(stage="paused",detail="실행기 오류로 중지했습니다. 환경 확인 후 재개하세요.")
                        save(folder,s,secret,**update)
                        return
                    if update.get("stage")=="blocked":
                        update.pop("stage")
                    save(folder,s,secret,**update)
                time.sleep(1)
        except Exception:
            traceback.print_exc()
            with exclusive(ROOT/"queue.lock"):
                s=read_state(folder,secret)
                if s["run"]==run:
                    save(folder,s,secret,stage="paused",detail="검증 또는 실행 중 오류가 발생해 중지했습니다.")
        finally:
            if child:
                terminate(child)

def produce(folder,run,secret,generate,render,judge=review):
    work=run_path(folder,run)
    state=read_state(folder,secret)
    require(state["run"]==run)
    spec=spec_of(state["spec"])
    attempt=0
    checked=0

    # Seconds per stage, kept across pause and resume of the same order.
    clock=folder/"timing.json"
    timing=READ(clock,secret) if clock.is_file() else {}
    mark=[None,time.monotonic()]

    def lap():
        stage,since=mark
        if stage:
            timing[stage]=timing.get(stage,0)+round(time.monotonic()-since,1)
            WRITE(clock,timing,secret)
        mark[1]=time.monotonic()

    def progress(stage,detail):
        lap()
        mark[0]=stage if stage!="blocked" else None
        WRITE(work/"progress.json",dict(stage=stage,detail=detail,attempt=attempt,checked=checked),secret)

    def record(stage):
        lap()
        found=derive_metrics(folder,dict(attempt=attempt,elapsed=0,stage=stage),secret,timing=dict(timing))
        WRITE(folder/"metrics.json",found,secret)
        return found

    previous=None
    issues=None
    prior=passages(prior_units(spec,secret))
    while True:
        draft=folder/f"draft-{attempt}.json"
        if not draft.exists():
            proofs=[]
            if attempt:
                progress("repairing",f"보류 항목 {len(issues)}개를 Codex가 수정 중입니다.")
            else:
                progress("writing","Codex가 새 영문 지문과 선택지, 근거 및 해설을 작성 중입니다.")
            units=generate(spec,previous,issues,on_proof=proofs.append)
            require(len(proofs)==1)
            verify_generation(units,proofs[0])
            if previous:
                old=dict(tasks(previous))
                current=dict(tasks(units))
                require(set(old)==set(current))
                require(all((old[k]!=current[k])==(k in issues) for k in old),"unexpected repair scope")
            WRITE(draft,dict(job=state["id"],spec=spec,units=units,author=proofs[0]),secret)
        saved=READ(draft,secret)
        require(saved["job"]==state["id"] and saved["spec"]==spec)
        units=saved["units"]
        verify_generation(units,saved["author"])
        progress("checking","수량·길이·중복·정답 기호와 지문 속 근거를 검사 중입니다.")
        issues=inspect(spec,units,prior)
        if not issues:
            progress("reviewing","Claude Code가 정답을 가린 두 풀이와 원고를 대조합니다.")
            review_record,issues=judge(spec,units,folder/"reviews",secret)
            require(issues==check_votes(review_record,[k for k,_ in tasks(units)]))
            checked=state["total"]-len(issues)
            WRITE(folder/f"review-{attempt}.json",dict(units=digest(units),record=review_record),secret)
        if not issues:
            break
        WRITE(folder/f"issues-{attempt}.json",dict(units=digest(units),issues=issues),secret)
        if attempt==2:
            progress("blocked","교정 2회 후 보류 · "+" / ".join(k+" "+v[:100] for k,v in issues.items())[:400])
            record("blocked")
            return
        previous=units
        attempt+=1
        checked=0
    progress("printing","인쇄용 PDF와 HTML을 만들고 학생용 정답 노출과 페이지를 확인합니다.")
    output=work/"files"
    output.mkdir()
    files=render(spec,units,output)
    verify_files(output,files)
    found=record("awaiting")
    WRITE(work/"result.json",dict(job=state["id"],run=run,spec=spec,units=units,
          author=saved["author"],review=review_record,files=files,publication=False,roles=ROLES,
          grading="sets",metrics=found),secret)


def backfill():
    """Persist derived metrics for finished orders that predate them. Adds metrics.json
    only; never rewrites a job, draft, review or edition file."""
    written=[]
    with exclusive(ROOT/"queue.lock"):
        secret=key()
        for p in sorted(ROOT.glob("*/job.json")):
            s=read_state(p.parent,secret)
            if (s["stage"] in STATES or s["stage"]=="blocked") and not (p.parent/"metrics.json").exists():
                WRITE(p.parent/"metrics.json",derive_metrics(p.parent,s,secret),secret)
                written.append(s["id"])
    return {"written":written}


def main():
    mode=sys.argv[1]
    if mode=="api":
        try:
            call=json.loads(sys.stdin.buffer.read())
            result=request(call["actor"],call["data"])
        except (ValueError,TypeError,KeyError,AttributeError,FileNotFoundError):
            result={"error":"요청 조건이나 판본 또는 검수 기록을 확인하세요."}
        except (OSError,TimeoutError):
            result={"error":"작업 저장소를 확인한 뒤 다시 시도하세요."}
        print(json.dumps(result,ensure_ascii=False))
        return
    if mode=="backfill-metrics":
        print(json.dumps(backfill(),ensure_ascii=False))
        return
    uid,run=sys.argv[2:]
    require(str(UUID(uid))==uid and str(UUID(run))==run)
    folder=ROOT/uid
    if mode=="supervise":
        supervise(folder,run)
    elif mode=="work":
        bind_descendants()
        from auto_author import author
        from auto_print import render
        # Never run AI sessions in the application tree or in a secrets directory.
        with tempfile.TemporaryDirectory() as tmp:
            cwd=Path.cwd()
            try:
                os.chdir(tmp)
                secret=key()
                earlier=prior_units(read_state(folder,secret)["spec"],secret)
                avoid=[dict(title=u["title"],texts=[t["text"] for t in (*u["steps"],u["a"],u["b"])])
                       for units in earlier for u in units]
                produce(folder,run,secret,partial(author,avoid=avoid),render)
            finally:
                os.chdir(cwd)


if __name__=="__main__":
    main()
