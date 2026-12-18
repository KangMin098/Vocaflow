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


def require(ok, message="invalid"):
    if not ok:
        raise ValueError(message)


def digest(obj):
    return hashlib.sha256(json.dumps(obj, ensure_ascii=False, sort_keys=True, separators=(",", ":")).encode()).hexdigest()


def spec_of(s):
    require(type(s) is dict and set(s) == {"grade", "topic", "level", "count"})
    require(s["grade"] in ("중1", "중2", "중3") and type(s["level"]) is str and s["level"] in LIMITS)
    require(type(s["count"]) is int and 1 <= s["count"] <= 3)
    require(type(s["topic"]) is str)
    topic = " ".join(s["topic"].split())
    require(re.fullmatch(r"[가-힣A-Za-z0-9][가-힣A-Za-z0-9 ·,()&'’-]{1,59}", topic))
    require(re.search("[가-힣A-Za-z]", topic) and not re.search(r"\d{6,}", topic))
    return {**s, "topic": topic}


def tasks(units):
    for i, unit in enumerate(units, 1):
        for key, task in zip(("1", "2", "A", "B"), [*unit["steps"], unit["a"], unit["b"]], strict=True):
            yield f"{i}-{key}", task


def inspect(spec, units):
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
    fn.__globals__["PROFILE"] = dict(id=22, **spec, name="중등 독해 소책자 · 글 제목과 근거",
        required="주제·학년·난도·선지 및 인용의 정확성, 오답 이유, 교사 지시, 단원 간 반복과 평가 독립성 확인. 무음 인쇄본.")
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
