"""Local-only admin queue for private short reading workbooks.

The web route supplies an authenticated actor via stdin. One bounded supervisor
per active order watches for pauses even while a CLI is busy. Never auto-publish.

Orders made from phase 3 on are written, reviewed and confirmed one unit at a time
(design v2 §3). Every step of every unit is a signed file, so a paused or crashed
order replays its finished steps and continues where it stopped.
"""
from concurrent.futures import ThreadPoolExecutor
from contextlib import contextmanager
from copy import deepcopy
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
import threading
import time
import traceback
from uuid import uuid4, UUID

from auto_pipeline import (REVIEW, CONCURRENT, FILES, FILE_MARK, REPAIRS, ROLES, ROLES_3, STATES, check_votes,
                           classify, cross, digest, estimate, grade, inspect, recheck, require, review,
                           single, spec_of, tasks, verify_files, verify_generation)

HERE = Path(__file__).resolve()
STUDIO = HERE.parents[2] / "work" / "everyen-studio"
ROOT = STUDIO / "reading-jobs"
LIMIT = 900             # orders made before phase 3 keep this stored limit
ACTIVE = {"queued","writing","checking","reviewing","repairing","printing"}
ENDED = ("blocked", "partial")
READ = REVIEW["verify"]
WRITE = REVIEW["signed"]
SLOTS = ("1", "2", "A", "B")
UNIT_STATUS = {"waiting": "대기", "writing": "작성", "self": "자기 점검", "checking": "구조 검사",
               "reviewing": "검수", "repairing": "교정", "minor": "해설 교정", "recheck": "해설 재검수",
               "confirmed": "확정", "unconfirmed": "미확정"}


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


def unit_board(folder, secret):
    path = folder/"units.json"
    return READ(path, secret) if path.is_file() else None


def public(s, actor, secret):
    result = {k:s[k] for k in ("id","spec","stage","attempt","detail","created","updated","checked","total","elapsed","limit")}
    # The AI-reviewed edition is readable inside the admin console. A human accept is a
    # separate record for publication review and never a condition of the internal copy.
    state, label = STATES.get(s["stage"], ("", ""))
    result.update(canManage=actor==s["owner"], canAccept=actor!=s["owner"] and s["stage"]=="awaiting",
                  canRework=actor==s["owner"] and s["stage"]=="partial",
                  files=sorted(FILES) if state else [], roles=ROLES_3 if s.get("pipeline")==3 else ROLES, state=state, stateLabel=label, fileMark="")
    board = unit_board(ROOT/s["id"], secret)
    if board:
        result["units"] = board
    if state:
        directory = run_path(ROOT/s["id"],s["run"])
        record = READ(directory/"result.json",secret)
        require(digest(record)==s["digest"])
        # Report the footer that is actually printed in this edition's files.
        result["fileMark"] = FILE_MARK if record.get("grading")=="sets" else "내부용 시안 · 권리 확인 전 · 외부 발행 보류"
        units = record["units"]
        lengths = [len(re.findall(r"[a-zA-Z]+(?:['’-][a-zA-Z]+)*",t["text"].splitlines()[0]))
                   for _,t in tasks(units)]
        if record.get("format") == 3:
            sessions = sum(len(e["record"]["votes"]) + len(e["minor"]) for e in record["unitReviews"]) + 1
            reason = record["cross"]["record"]["result"].get("reason", "")
        else:
            sessions = len(record["review"]["votes"])
            reason = record["review"]["votes"][-1]["result"].get("reason", "")
        result["proof"] = dict(digest=s["digest"], sessions=sessions, passes=s["checked"],
                               titles=[u["title"] for u in units], lengths=lengths,
                               reason=reason[:2000], review="ai_independent", accepted=s["stage"]=="done")
    if s["stage"] in STATES or s["stage"] in ENDED:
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


def unit_keys(n):
    return [f"{n}-{s}" for s in SLOTS]


def unit_items(n, unit):
    return dict(zip(unit_keys(n), [*unit["steps"], unit["a"], unit["b"]]))


def changes(n, before, after):
    """{item: changed fields} and whether the unit header changed."""
    header = any(before[k] != after[k] for k in ("id", "title", "goal", "teach", "follow"))
    old, new = unit_items(n, before), unit_items(n, after)
    return {k: {f for f in old[k] if old[k][f] != new[k].get(f)} | (set(new[k]) ^ set(old[k]))
            for k in old if old[k] != new[k]}, header


def only_why(n, before, after, items):
    """True when exactly the explanations of `items` changed and nothing else."""
    found, header = changes(n, before, after)
    return not header and set(found) == set(items) and all(f == {"why"} for f in found.values())


# Surface-cue level for new orders: 1 = evidence copy (2026-12-20), 2 = also keyword exclusivity.
CUES = 2

def inspect_unit(spec, n, unit, prior, cues=0):
    found = inspect({**spec, "count": 1}, [unit], prior, cues=cues)
    return {f"{n}-{k.split('-', 1)[1]}": v for k, v in found.items()}


def validate_result(folder, s, secret):
    run = run_path(folder,s["run"])
    record = READ(run/"result.json",secret)
    require(record["publication"] is False)
    require(record["job"]==s["id"] and record["run"]==s["run"] and record["spec"]==s["spec"])
    units = record["units"]
    prior = passages(prior_units(s["spec"], secret))
    if record.get("format") == 3:
        require(record.get("cues") == s.get("cues"))
        validate_units(s["spec"], record, prior)
    else:
        # Editions signed before answer lists existed keep their two-line keys valid.
        require(not inspect(s["spec"], units, prior, legacy=record.get("grading") != "sets"))
        verify_generation(units,record["author"])
        require(not check_votes(record["review"], [k for k,_ in tasks(units)]))
    verify_files(run/"files",record["files"])
    return digest(record)


def validate_units(spec, record, prior):
    """Phase 3 edition: every unit carries its own three-session review, the minor
    explanation fixes made after it with a separate recheck each, and the volume
    passed one cross check on exactly these units."""
    units = record["units"]
    # Editions made with the surface-cue rule record it; older ones stay valid without it.
    require(record.get("cues") in (None, 1, 2))
    require(not inspect(spec, units, prior, cues=record.get("cues") or 0))
    verify_generation(record["plan"], record["planProof"])
    require(len(record["unitReviews"]) == spec["count"] == len(record["plan"]))
    sessions = set()
    for n, (entry, unit) in enumerate(zip(record["unitReviews"], units), 1):
        require(entry["number"] == n)
        current = entry["reviewed"]
        verify_generation(current, entry["author"])
        holds = check_votes(entry["record"], unit_keys(n))
        require(all(grade(v) == "minor" for v in holds.values()))
        sessions |= {v["session"].lower() for v in entry["record"]["votes"]}
        pending = set(holds)
        for fix in entry["minor"]:
            require(pending and set(fix["items"]) == pending)
            verify_generation(fix["unit"], fix["proof"])
            require(only_why(n, current, fix["unit"], pending))
            left = single(fix["record"], sorted(pending), "checks")
            require(fix["record"]["session"].lower() not in sessions)
            sessions.add(fix["record"]["session"].lower())
            current, pending = fix["unit"], set(left)
        require(not pending and current == unit)
    final = record["cross"]
    require(final["units"] == digest(units) and final["record"]["session"].lower() not in sessions)
    require(not single(final["record"], [k for k, _ in tasks(units)], "holds"))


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


def busy(actor, secret):
    for path in ROOT.glob("*/job.json"):
        other = read_state(path.parent, secret)
        recover(path.parent, other, secret)
        if other["owner"] == actor and other["stage"] in ACTIVE:
            return True
    return False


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
            low, limit = estimate(spec["count"])
            s = dict(id=uid,owner=actor,created=now(),spec=spec,attempt=0,checked=0,total=4*spec["count"],
                     elapsed=0,limit=limit,estimate=low,pipeline=3,cues=CUES,split=1)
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
            if busy(actor, secret):
                return {"error":"이미 제작 중인 주문이 있습니다. 기존 주문을 확인하세요."}
            arrange(folder,s,secret)
        elif action=="rework":
            # Remake the unconfirmed units only. Confirmed units stay fixed in the edition.
            require(actor==s["owner"] and s["stage"]=="partial" and s.get("pipeline")==3)
            open_units = [u for u in unit_board(folder, secret) or [] if u["status"] != "confirmed"]
            require(open_units)
            if busy(actor, secret):
                return {"error":"이미 제작 중인 주문이 있습니다. 기존 주문을 확인하세요."}
            s["reworks"] = s.get("reworks", 0) + 1
            s["limit"] = s["elapsed"] + estimate(len(open_units))[1]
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
                        if elapsed>=s["limit"] and s.get("pipeline")==3:
                            # Confirmed units stay fixed; only the rest is remade on request.
                            save(folder,s,secret,**update,stage="partial",
                                 detail="실행 시간 한도에 도달했습니다 · 확정 단원은 보존 · 요청 수량 미충족 · 미확정 단원만 재제작할 수 있습니다.")
                        elif elapsed>=s["limit"]:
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
                        elif not (ended==0 and update.get("stage") in ENDED):
                            update.update(stage="paused",detail="실행기 오류로 중지했습니다. 환경 확인 후 재개하세요.")
                        save(folder,s,secret,**update)
                        return
                    if update.get("stage") in ENDED:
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


class Steps:
    """Append-only signed step files. A replay returns stored results in order."""

    def __init__(self, directory, secret):
        directory.mkdir(parents=True, exist_ok=True)
        self.dir, self.secret, self.k = directory, secret, 0

    def __call__(self, kind, make):
        path = self.dir/f"step-{self.k:03d}.json"
        self.k += 1
        if path.is_file():
            found = READ(path, self.secret)
            require(found["kind"] == kind, "step order changed")
            return found["data"]
        data = make()
        WRITE(path, dict(kind=kind, data=data), self.secret)
        return data


def steps_of(folder, n, secret):
    """Stored steps of one unit (n) or of the order (0), oldest first."""
    directory = folder/("order" if n == 0 else "units")/("" if n == 0 else f"{n:02d}")
    return [READ(p, secret) for p in sorted(directory.glob("step-*.json"))]


class Engine:
    """The real authors and reviewers. Tests pass an object with the same methods."""

    TRANSIENT = (ValueError, RuntimeError, OSError, subprocess.SubprocessError, json.JSONDecodeError)

    def __init__(self, spec, folder, secret, avoid):
        from auto_author import author_unit, plan_units, revise_why
        self.spec, self.folder, self.secret, self.avoid = spec, folder, secret, avoid
        self.calls = dict(plan=plan_units, write=author_unit, revise=revise_why)
        self.retries = 0

    def again(self, call, *args, **kwargs):
        # Transport failures and malformed replies are retried twice (design v2 §3-6),
        # apart from content repairs; only a usable reply becomes a step file.
        for attempt in range(3):
            try:
                return call(*args, **kwargs)
            except self.TRANSIENT:
                if attempt == 2:
                    raise
                self.retries += 1

    def plan(self):
        def one():
            proofs = []
            found = self.calls["plan"](self.spec, on_proof=proofs.append, avoid=self.avoid)
            return found, proofs[0]
        return self.again(one)

    def write(self, n, plan, previous=None, issues=None):
        def one():
            proofs = []
            unit = self.calls["write"](self.spec, n, plan, previous, issues, on_proof=proofs.append, avoid=self.avoid)
            return unit, proofs[0]
        return self.again(one)

    def revise(self, n, unit, notes=None):
        def one():
            proofs = []
            found, changed = self.calls["revise"](self.spec, n, unit, notes, on_proof=proofs.append)
            return found, changed, proofs[0]
        return self.again(one)

    def review(self, n, unit):
        # The block holds unit n only; other positions are placeholders never sent.
        return self.again(review, self.spec, [unit] * self.spec["count"], self.folder/"reviews", self.secret, numbers={n})

    def recheck(self, n, unit, notes):
        items = {k: t for k, t in unit_items(n, unit).items() if k in notes}
        return self.again(recheck, self.spec, items, notes, self.folder/"reviews", self.secret)

    def cross(self, units):
        return self.again(cross, self.spec, units, self.folder/"reviews", self.secret)


class Unit:
    """One unit through write → self-check → checks → review → repairs → confirmed."""

    def __init__(self, n, order):
        self.n, self.order = n, order
        self.steps = Steps(order.folder/"units"/f"{n:02d}", order.secret)
        self.content = self.proof = self.entry = None
        self.status, self.open = "waiting", {}
        self.budget = {k: dict(major=0, minor=0, structure=0) for k in unit_keys(n)}
        self.reworks = 0
        self.m = dict(selfChanges=0, firstReview=None, major=0, minor=0, reviews=0, rechecks=0, holds=[])

    def keep(self, found):
        verify_generation(found["unit"], found["proof"])
        self.content, self.proof = found["unit"], found["proof"]

    def note(self, stage, issues):
        for k, text in issues.items():
            self.m["holds"].append(dict(unit=self.n, item=k, stage=stage, grade=grade(text) if text.startswith("hold:") else "major",
                                        kind=classify(text), text=text[:1200]))

    def charge(self, issues, kind, metric=None):
        if any(self.budget[k][kind] >= REPAIRS for k in issues):
            return False
        for k in issues:
            self.budget[k][kind] += 1
        self.m[metric or kind] += 1
        return True

    def rework(self, issues):
        """After an admin asked for a remake, start the held items over with fresh budgets."""
        if self.order.reworks <= self.reworks:
            return False
        self.steps("rework", lambda: dict(issues=issues))
        self.reworks += 1
        self.budget = {k: dict(major=0, minor=0, structure=0) for k in unit_keys(self.n)}
        return True

    def mark(self, status):
        self.status = status
        self.order.mark(self.n, status)

    def run(self, opening=None):
        n, s, o = self.n, self.steps, self.order
        if self.content is None:
            self.mark("writing")
            self.keep(s("write", lambda: dict(zip(("unit", "proof"), o.engine.write(n, o.plan)))))
            self.mark("self")
            before, made = self.content, self.proof
            def check():
                # The self-check has no pass authority. A failed or malformed one keeps the draft.
                try:
                    return dict(zip(("unit", "changes", "proof"), o.engine.revise(n, before)))
                except (ValueError, RuntimeError, OSError, subprocess.SubprocessError):
                    return dict(unit=before, changes={}, proof=made, failed=True)
            found = s("self", check)
            require(found["unit"] == before or only_why(n, before, found["unit"], found["changes"]))
            self.keep(found)
            self.m["selfChanges"] += len(found["changes"])
            self.m["selfFailed"] = self.m.get("selfFailed", 0) + bool(found.get("failed"))
        pending = dict(opening or {})
        structural = False
        while True:
            if pending:
                # Orders made with split budgets (2026-12-20) pay structural-check rewrites from
                # their own per-item budget, so a cue caught before review does not use up the
                # repairs that review holds need. Older orders replay with the shared budget.
                kind = "structure" if structural and o.split else "major"
                if not self.charge(pending, kind, "major"):
                    if self.rework(pending):
                        continue
                    return self.fail(pending)
                self.mark("repairing")
                before, asked = self.content, dict(pending)
                found = s("major", lambda: dict(zip(("unit", "proof"), o.engine.write(n, o.plan, before, asked))))
                changed, header = changes(n, before, found["unit"])
                # Items outside the holds never change. An unchanged rewrite is simply held again.
                require(set(changed) <= set(asked) and (not header or len(asked) == 4), "unexpected repair scope")
                self.keep(found)
                pending, structural = {}, False
            self.mark("checking")
            issues = s("inspect", lambda: inspect_unit(o.spec, n, self.content, o.prior, o.cues))
            if issues:
                self.note("구조 검사", issues)
                pending, structural = issues, True
                continue
            self.mark("reviewing")
            reviewed = self.content
            found = s("review", lambda: dict(zip(("record", "holds"), o.engine.review(n, reviewed))))
            holds = check_votes(found["record"], unit_keys(n))
            require(holds == found["holds"])
            self.m["reviews"] += 1
            if self.m["firstReview"] is None:
                self.m["firstReview"] = dict(passed=4 - len(holds), total=4)
            self.note("검수", holds)
            self.entry = dict(number=n, reviewed=reviewed, author=self.proof, record=found["record"], minor=[])
            majors = {k: v for k, v in holds.items() if grade(v) == "major"}
            notes = {k: v for k, v in holds.items() if k not in majors}
            if majors:
                # The whole unit is reviewed again after a major repair, so minor notes
                # found in the same round ride along as part of that repair.
                pending = holds
                continue
            escalate = False
            while notes:
                if not self.charge(notes, "minor"):
                    break
                self.mark("minor")
                before, asked = self.content, dict(notes)
                def fix():
                    try:
                        return dict(zip(("unit", "changes", "proof"), o.engine.revise(n, before, asked)))
                    except (ValueError, RuntimeError, OSError, subprocess.SubprocessError):
                        return dict(failed=True)
                found = s("minor", fix)
                if found.get("failed"):
                    # No usable explanation fix: remake the item in full instead.
                    escalate = True
                    break
                require(only_why(n, before, found["unit"], asked))
                self.keep(found)
                self.mark("recheck")
                fixed = self.content
                checked = s("recheck", lambda: dict(zip(("record", "holds"), o.engine.recheck(n, fixed, asked))))
                left = single(checked["record"], sorted(asked), "checks")
                require(left == checked["holds"])
                self.m["rechecks"] += 1
                self.entry["minor"].append(dict(items=sorted(asked), unit=fixed, proof=self.proof,
                                                changes=found["changes"], record=checked["record"]))
                # A recheck only looks at explanations, so what it holds stays minor.
                notes = {k: f"hold: [minor] {re.sub(r'^hold:\s*(\[minor\]\s*)?', '', v, flags=re.I)}" for k, v in left.items()}
                self.note("해설 재검수", notes)
            else:
                return self.ok()
            if escalate:
                pending = notes
                continue
            # Minor budget spent: the item is remade in full after an admin rework.
            if self.rework(notes):
                pending = notes
                continue
            return self.fail(notes)

    def ok(self):
        self.open = {}
        self.mark("confirmed")
        return True

    def fail(self, issues):
        self.open = dict(issues)
        self.mark("unconfirmed")
        return False


class Order:
    def __init__(self, folder, run, secret, engine, render):
        self.folder, self.secret, self.engine, self.render = folder, secret, engine, render
        state = read_state(folder, secret)
        require(state["run"] == run and state.get("pipeline") == 3)
        self.state, self.work = state, run_path(folder, run)
        self.spec = spec_of(state["spec"])
        self.reworks = state.get("reworks", 0)
        self.cues = state.get("cues") or 0
        self.split = state.get("split") == 1
        self.prior = passages(prior_units(self.spec, secret))
        self.lock = threading.Lock()
        clock = folder/"timing.json"
        self.timing = READ(clock, secret) if clock.is_file() else {}
        self.since = {}
        self.plan = None
        self.units = []
        self.cross_rounds = 0

    def mark(self, n, status):
        """Record a unit's activity, stage seconds and the public unit board."""
        with self.lock:
            stamp = time.monotonic()
            last = self.since.get(n)
            if last and last[0] not in ("confirmed", "unconfirmed", "waiting"):
                self.timing[last[0]] = round(self.timing.get(last[0], 0) + stamp - last[1], 1)
                WRITE(self.folder/"timing.json", self.timing, self.secret)
            self.since[n] = (status, stamp)
            self.publish()

    def publish(self, stage=None, detail=None):
        units = self.units
        done = sum(u.status == "confirmed" for u in units)
        if units:
            board = [dict(number=u.n, title=(self.plan or [{}] * len(units))[u.n - 1].get("title", ""),
                          status=u.status, label=UNIT_STATUS[u.status], major=u.m["major"], minor=u.m["minor"],
                          open=sorted(u.open)) for u in units]
            WRITE(self.folder/"units.json", board, self.secret)
        if stage is None:
            busy = {u.status for u in units}
            stage = next((st for st, group in (("repairing", {"repairing", "minor"}), ("reviewing", {"reviewing", "recheck"}),
                                                ("writing", {"writing", "self"}), ("checking", {"checking"}))
                          if busy & group), "writing")
            moving = [f"{u.n}단원 {UNIT_STATUS[u.status]}" for u in units if u.status not in ("waiting", "confirmed", "unconfirmed")]
            detail = f"단원 확정 {done}/{self.spec['count']}" + (" · " + ", ".join(moving) if moving else "")
        attempt = sum(u.m["major"] + u.m["minor"] for u in units)
        WRITE(self.work/"progress.json", dict(stage=stage, detail=detail, attempt=attempt, checked=4 * done), self.secret)

    def phase(self, name, detail):
        with self.lock:
            stamp = time.monotonic()
            last = self.since.get(0)
            if last:
                self.timing[last[0]] = round(self.timing.get(last[0], 0) + stamp - last[1], 1)
                WRITE(self.folder/"timing.json", self.timing, self.secret)
            self.since[0] = (name, stamp) if name else None
            if name:
                self.publish({"plan": "writing", "cross": "reviewing", "printing": "printing"}[name], detail)

    def metrics(self, finished):
        holds = [h for u in self.units for h in u.m["holds"]] + self.cross_holds
        kinds, grades = {}, {}
        for h in holds:
            kinds[h["kind"]] = kinds.get(h["kind"], 0) + 1
            grades[h["grade"]] = grades.get(h["grade"], 0) + 1
        firsts = [u.m["firstReview"] for u in self.units if u.m["firstReview"]]
        total = lambda key: sum(u.m[key] for u in self.units)
        found = dict(version=3, derived=False,
                     units=dict(total=self.spec["count"], confirmed=sum(u.status == "confirmed" for u in self.units),
                                unconfirmed=[u.n for u in self.units if u.status == "unconfirmed"]),
                     firstReview=dict(passed=sum(f["passed"] for f in firsts), total=sum(f["total"] for f in firsts)) if firsts else None,
                     repairs=total("major") + total("minor"), major=total("major"), minor=total("minor"),
                     selfChanges=total("selfChanges"), selfFailed=sum(u.m.get("selfFailed", 0) for u in self.units),
                     transientRetries=getattr(self.engine, "retries", 0),
                     reviewRounds=total("reviews"), rechecks=total("rechecks"),
                     crossRounds=self.cross_rounds, reworks=self.reworks, holds=holds, holdKinds=kinds, holdGrades=grades,
                     timing=dict(self.timing), elapsed=0, finished=finished)
        WRITE(self.folder/"metrics.json", found, self.secret)
        return found

    def produce(self):
        orders = Steps(self.folder/"order", self.secret)
        self.cross_holds = []
        self.phase("plan", "Codex가 단원별 상황을 나눕니다.")
        found = orders("plan", lambda: dict(zip(("plan", "proof"), self.engine.plan())))
        verify_generation(found["plan"], found["proof"])
        require(len(found["plan"]) == self.spec["count"])
        self.plan, plan_proof = found["plan"], found["proof"]
        self.units = [Unit(n, self) for n in range(1, self.spec["count"] + 1)]
        self.phase(None, None)
        self.publish()
        openings = {u.n: None for u in self.units}
        while True:
            with ThreadPoolExecutor(CONCURRENT) as pool:
                list(pool.map(lambda u: u.run(openings[u.n]), [u for u in self.units if u.n in openings]))
            failed = [u.n for u in self.units if u.status == "unconfirmed"]
            if failed:
                self.publish("partial", f"부분 완료 · 확정 {self.spec['count'] - len(failed)}/{self.spec['count']}단원 · "
                                        f"미확정 {', '.join(map(str, failed))}단원. 요청 수량 미충족 · 미확정 단원만 재제작할 수 있습니다.")
                self.metrics(False)
                return
            contents = [u.content for u in self.units]
            # Volume cross check once all units are confirmed (design v2 §3-5).
            self.phase("cross", "모든 단원 확정 · 권 전체 중복·정답 누출·난도 흐름을 교차 검사합니다.")
            holds = inspect(self.spec, contents, self.prior, cues=self.cues)
            stage = "교차 구조"
            if not holds:
                checked = orders("cross", lambda: dict(zip(("record", "holds"), self.engine.cross(contents))))
                holds = single(checked["record"], [k for k, _ in tasks(contents)], "holds")
                require(holds == checked["holds"])
                self.cross_rounds += 1
                final = dict(units=digest(contents), record=checked["record"])
                stage = "교차 검사"
            for k, text in holds.items():
                self.cross_holds.append(dict(unit=int(k.split("-")[0]), item=k, stage=stage, grade="major",
                                             kind=classify(text), text=text[:1200]))
            self.phase(None, None)
            if not holds:
                break
            openings = {}
            for k, text in holds.items():
                openings.setdefault(int(k.split("-")[0]), {})[k] = text
            for u in self.units:
                if u.n in openings:
                    u.status = "waiting"
        self.phase("printing", "인쇄용 PDF와 HTML을 만들고 학생용 정답 노출과 페이지를 확인합니다.")
        output = self.work/"files"
        output.mkdir()
        files = self.render(self.spec, contents, output)
        verify_files(output, files)
        self.phase(None, None)
        found = self.metrics(True)
        WRITE(self.work/"result.json", dict(job=self.state["id"], run=self.state["run"], spec=self.spec, units=contents,
              plan=self.plan, planProof=plan_proof, unitReviews=[u.entry for u in self.units], cross=final,
              files=files, publication=False, roles=ROLES_3, grading="sets", format=3, metrics=found, **({"cues": self.cues} if self.cues else {})), self.secret)


def produce(folder, run, secret, engine, render):
    Order(folder, run, secret, engine, render).produce()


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
        from auto_print import render
        # Never run AI sessions in the application tree or in a secrets directory.
        with tempfile.TemporaryDirectory() as tmp:
            cwd=Path.cwd()
            try:
                os.chdir(tmp)
                secret=key()
                state=read_state(folder,secret)
                earlier=prior_units(state["spec"],secret)
                avoid=[dict(title=u["title"],texts=[t["text"] for t in (*u["steps"],u["a"],u["b"])])
                       for units in earlier for u in units]
                if state.get("pipeline")==3:
                    produce(folder,run,secret,Engine(spec_of(state["spec"]),folder,secret,avoid),render)
                else:
                    raise RuntimeError("orders made before phase 3 cannot be resumed")
            finally:
                os.chdir(cwd)


if __name__=="__main__":
    main()
