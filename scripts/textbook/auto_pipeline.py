"""Short reading workbook. Only Claude returns editorial decisions."""
import hashlib
import json
from pathlib import Path
import re
import runpy
from uuid import UUID

REVIEW = runpy.run_path(str(Path(__file__).with_name("full-review.py")))
PROMPT = "글 전체에 가장 알맞은 제목의 기호를 쓰고, 선택을 뒷받침하는 본문 한 문장을 그대로 인용하세요."
LIMITS = {"기초": (45, 65), "표준": (65, 90), "심화": (90, 115)}
FILES = {f"{role}.{ext}" for role in ("student", "teacher", "a", "b") for ext in ("html", "pdf")}
BASE = {"grade", "topic", "level", "count"}
# Division of labour by what each engine is used for here. The queue enforces it:
# verify_generation accepts authoring proofs from Codex only, check_votes accepts
# editorial votes from three distinct Claude sessions only, and neither can accept its own work.
ROLES = [
    dict(stage="writing", engine="codex", task="새 원고 작성",
         why="JSON 스키마에 묶인 비대화 1회 실행으로 지문·제목·근거 번호·해설을 구조화해 한 번에 작성",
         guard="도구·셸·웹·파일 접근 차단. 정답 기호와 인용문은 모델이 아니라 프로그램이 조립"),
    dict(stage="checking", engine="system", task="수량·길이·중복·정답 대응·전권 중복 검사",
         why="규칙으로 판정되는 항목은 모델을 쓰지 않고 먼저 걸러 검수 호출을 줄임",
         guard="형식이 어긋나면 즉시 중단, 고칠 수 있는 항목만 문항 번호로 교정 요청"),
    dict(stage="reviewing", engine="claude", task="정답을 가린 풀이 2회와 최종 대조 1회",
         why="작성에 참여하지 않은 서로 다른 세션이 문항을 직접 풀고 반례·복수 정답을 찾아 근거를 남김",
         guard="서로 다른 Claude 세션 3개의 기록이 모두 있어야 통과. 원고를 고칠 권한 없음"),
    dict(stage="repairing", engine="codex", task="보류된 문항만 교정",
         why="작성 때와 같은 스키마로 지적된 문항만 다시 써서 나머지 검수 결과를 보존",
         guard="지적 밖 문항이 바뀌면 거부. 최대 2회 뒤에도 보류면 중단"),
    dict(stage="printing", engine="system", task="HTML·PDF 제작과 쪽수·잘림·학생용 정답 노출 검사",
         why="확정 원고에서 기계적으로 출력하고 파일 자체를 다시 검사", guard="8개 파일 해시 고정"),
    dict(stage="awaiting", engine="admin", task="검수 결과 반영",
         why="AI 검수를 사람 검수로 표시하지 않고, 제작자가 아닌 관리자가 반영", guard="제작자 본인 반영과 반영 전 다운로드 차단"),
]
# Phase 2 origins. Unknown activities, tasks and roles are rejected, never approximated.
ACTIVITY = {4: "답과 근거"}
CAST_TASK = "r.central_meaning"
CAST_ROLES = {"guided_practice": "안내 연습", "independent_check": "독립 확인"}


def require(ok, message="invalid"):
    if not ok:
        raise ValueError(message)


def digest(obj):
    return hashlib.sha256(json.dumps(obj, ensure_ascii=False, sort_keys=True, separators=(",", ":")).encode()).hexdigest()


def _uuid(value):
    require(type(value) is str and str(UUID(value)) == value)


def origin_of(o):
    """Where an order comes from. A plain new workbook has no origin at all."""
    require(type(o) is dict and o.get("kind") in ("series", "activity", "cast"))
    if o["kind"] == "series":
        require(set(o) == {"kind", "previous", "volume", "digest"})
        _uuid(o["previous"])
        require(type(o["volume"]) is int and 2 <= o["volume"] <= 20)
        require(type(o["digest"]) is str and re.fullmatch("[a-f0-9]{64}", o["digest"]))
    elif o["kind"] == "activity":
        require(set(o) == {"kind", "activity"} and type(o["activity"]) is int and o["activity"] in ACTIVITY)
    else:
        require(set(o) == {"kind", "line", "demand", "role", "task", "quantity"})
        _uuid(o["line"])
        _uuid(o["demand"])
        require(type(o["role"]) is str and o["role"] in CAST_ROLES and o["task"] == CAST_TASK)
        require(type(o["quantity"]) is int and 1 <= o["quantity"] <= 6)
    return dict(o)


def origin_label(spec):
    o = spec.get("origin")
    if not o:
        return "영어 독해 단기 워크북"
    if o["kind"] == "series":
        return f"독해 시리즈 {o['volume']}권"
    if o["kind"] == "activity":
        return "플랫폼 활동 · " + ACTIVITY[o["activity"]]
    return "학습지도 요청 · " + CAST_ROLES[o["role"]]


def spec_of(s):
    require(type(s) is dict and set(s) - {"origin"} == BASE)
    require(s["grade"] in ("중1", "중2", "중3") and type(s["level"]) is str and s["level"] in LIMITS)
    require(type(s["count"]) is int and 1 <= s["count"] <= 3)
    require(type(s["topic"]) is str)
    topic = " ".join(s["topic"].split())
    require(re.fullmatch(r"[가-힣A-Za-z0-9][가-힣A-Za-z0-9 ·,()&'’-]{1,59}", topic))
    require(re.search("[가-힣A-Za-z]", topic) and not re.search(r"\d{6,}", topic))
    result = {**s, "topic": topic}
    if "origin" in s:
        result["origin"] = origin_of(s["origin"])
        if result["origin"]["kind"] == "cast":
            # Each unit supplies two items of either role. Never round a request down.
            require(s["count"] == -(-result["origin"]["quantity"] // 2))
    return result


def _shingles(passage):
    words = re.findall("[a-z]+", passage.lower())
    return {" ".join(words[i:i+4]) for i in range(max(len(words)-3, 0))}


def overlap(passage, others):
    """Largest share of this passage's four-word runs found in one earlier passage."""
    mine = _shingles(passage)
    return max((len(mine & _shingles(o)) / len(mine) for o in others), default=0) if mine else 0


def tasks(units):
    for i, unit in enumerate(units, 1):
        for key, task in zip(("1", "2", "A", "B"), [*unit["steps"], unit["a"], unit["b"]], strict=True):
            yield f"{i}-{key}", task


def inspect(spec, units, prior=()):
    """Unparseable shapes fail closed. Repairable issues carry stable item IDs."""
    require(type(units) is list and len(units) == spec["count"])
    issues, seen = {}, set()
    for u in units:
        require(type(u) is dict and set(u) == {"id", "title", "goal", "teach", "follow", "steps", "a", "b"})
        require(u["id"] == 22 and type(u["steps"]) is list and len(u["steps"]) == 2)
        require(all(type(u[k]) is str and 0 < len(u[k].strip()) <= 800 for k in ("title", "goal", "teach", "follow")))
    for k,t in tasks(units):
        require(type(t) is dict and set(t) == {"text","answer","prompt","why"})
        require(all(type(v) is str and 0 < len(v.strip()) <= 2400 for v in t.values()))
        lines = t["text"].splitlines()
        passage = lines[0]
        norm = re.sub("[^a-z]", "", passage.lower())
        low,high = LIMITS[spec["level"]]
        length = len(re.findall(r"[a-zA-Z]+(?:['’-][a-zA-Z]+)*", passage))
        if len(lines) != 4 or not all(v.startswith(c+". ") and v[3:].strip() for c,v in zip("ABC",lines[1:])):
            issues[k] = "본문 한 줄 아래 A. B. C. 세 제목을 한 줄씩 쓰세요."
        elif not low <= length <= high:
            issues[k] = f"본문 {length}단어. {low}~{high}단어에 맞추세요."
        elif norm in seen or len({s[3:].casefold().strip() for s in lines[1:]}) != 3:
            issues[k] = "본문 또는 선택지가 중복됩니다."
        elif overlap(passage, prior) > 0.3:
            issues[k] = "전권 지문과 겹칩니다. 전권에 없는 새 소재와 문장으로 쓰세요."
        elif t["prompt"] != PROMPT:
            issues[k] = "지정된 표준 발문을 그대로 사용하세요."
        else:
            match = re.fullmatch(r"([ABC]) · ([^\n]+)\n근거 예시 · ([^\n]+)", t["answer"])
            if not match or match[2] != lines["ABC".index(match[1])+1][3:] or match[3] not in passage:
                issues[k] = "정답 기호와 제목을 대조하고 본문의 근거 문장 전체를 정확히 인용하세요."
        seen.add(norm)
    return issues


def check_votes(block, ids):
    require(block["ids"] == ids and len(block["votes"]) == 3)
    sessions = []
    for v in block["votes"]:
        require(UUID(v["session"]).version is not None and v["models"] and all(
            m.lower().startswith("claude") for m in v["models"]) and re.fullmatch("[a-f0-9]{64}",v["promptHash"]))
        sessions.append(v["session"].lower())
    require(len(set(sessions)) == 3)
    for v in block["votes"][:2]:
        answers = v["result"]
        require(isinstance(answers, dict) and set(answers)==set(ids))
        require(all(isinstance(value, str) and value.strip() for value in answers.values()))
    decisions = block["votes"][-1]["result"]["checks"]
    require(set(decisions) == set(ids))
    require(all(isinstance(v, str) and (v == "pass" or (v.startswith("hold:") and v[5:].strip())) for v in decisions.values()))
    return {k:v for k,v in decisions.items() if v != "pass"}


def review(spec, units, directory, secret):
    # Reuse the signed blind solve, challenge and adjudication path, with profile
    # fixed by the server. Bind every vote to the edition scope and user request.
    fn = REVIEW["review"]
    origin = spec.get("origin") or {}
    extra = {
        "series": " 시리즈 {volume}권(후속권): 전권에서 배운 제목 고르기·근거 인용을 새 소재에 적용하는지와 난도 연속성 확인.",
        "activity": " 플랫폼 활동 '답과 근거': 답(기호)과 근거(인용 한 문장)를 따로 채점할 수 있는지, 근거 한 문장만으로 정답이 결정되고 오답 제목은 그 문장으로 정당화되지 않는지 확인.",
        "cast": " 학습지도 요청(중심 의미 · {role} {quantity}문항) 공급용: 연습과 독립 확인의 소재가 겹치지 않고 확인 문항이 연습의 답을 암시하지 않는지 확인.",
    }.get(origin.get("kind"), "").format(**origin)
    fn.__globals__["PROFILE"] = dict(id=22, **{k: spec[k] for k in sorted(BASE)},
        name="중등 독해 소책자 · 글 제목과 근거" + (" · " + origin_label(spec) if origin else ""),
        required="주제·학년·난도·선지 및 인용의 정확성, 오답 이유, 교사 지시, 단원 간 반복과 평가 독립성 확인. 무음 인쇄본." + extra)
    block = {}
    for key,t in tasks(units):
        unit = units[int(key.split("-")[0])-1]
        block[key] = dict(t, goal=unit["goal"], teach=unit["teach"], follow=unit["follow"], unitTitle=unit["title"])
    directory.mkdir(exist_ok=True)
    record = fn(block, directory, secret)
    return record, check_votes(record, list(block))


def verify_generation(units, proof):
    require(proof["engine"] == "codex" and proof["exit"] == 0 and proof["units_sha256"] == digest(units))
    require(all(re.fullmatch("[a-f0-9]{64}",proof[k]) for k in ("prompt_sha256","stdout_sha256","response_sha256")))


def verify_files(folder, files):
    require(set(files) == FILES)
    for name, value in files.items():
        path = folder / name
        require(not path.is_symlink() and path.is_file() and 0 < path.stat().st_size < 32000000)
        require(hashlib.sha256(path.read_bytes()).hexdigest() == value, "changed output")
