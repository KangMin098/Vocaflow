"""Isolated tests of phase 2.5: completion states, answer sets and quality metrics.

No CLI, account, database or live order files. The print case runs local Chromium.
"""
from copy import deepcopy
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

import auto_author as authoring
import auto_pipeline as pipeline
import auto_print
import auto_reading as ar
from auto_author import _compose
from test_auto_author import SPEC, SLOTS, fixture
from test_auto_reading import ballots, fake_render, proof

ACTIVITY = {**SPEC, "origin": dict(kind="activity", activity=4)}


def lists(data, also=(2,), rejected=((3, "이 문장만으로는 일부 사실만 말하는 오답 제목과 구분되지 않는다."),)):
    data = deepcopy(data)
    for row in data["tasks"].values():
        row["sentences"] = [row["sentences"][0], "Second fact here.", "Third detail here.", row["sentences"][1]]
        row["also"] = list(also)
        row["rejected"] = [dict(sentence=n, reason=r) for n, r in rejected]
    return data


class Base(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        studio = Path(tmp.name)
        for target in (patch.multiple(ar, STUDIO=studio, ROOT=studio/"jobs"),
                       patch.object(ar.subprocess, "Popen")):
            target.start()
            self.addCleanup(target.stop)
        self.owner, self.other = "a"*64, "b"*64
        self.secret = ar.key()

    def produce(self, spec, generate=None, judge=None):
        job = ar.request(self.owner, dict(action="create", spec=spec))
        folder = ar.ROOT/job["id"]
        state = ar.read_state(folder, self.secret)
        def default(spec, previous, issues, on_proof):
            data = lists(fixture()) if spec.get("origin") else fixture()
            units = _compose(spec, data, None, ["1"], SLOTS)
            on_proof(proof(units))
            return units
        ar.produce(folder, state["run"], self.secret, generate or default, fake_render,
                   judge or (lambda *a: (ballots(), {})))
        return job["id"], folder, state

    def finish(self, folder, state):
        """What the supervisor does when the worker exits cleanly."""
        ar.save(folder, state, self.secret, stage="awaiting", digest=ar.validate_result(folder, state, self.secret))

    def call(self, action, uid, actor=None, **params):
        return ar.request(actor or self.owner, dict(action=action, id=uid, **params))


class CompletionStates(Base):
    def test_ai_reviewed_edition_downloads_before_human_accept(self):
        uid, folder, state = self.produce(SPEC)
        self.finish(folder, state)
        seen = self.call("status", uid)
        self.assertEqual((seen["state"], seen["stateLabel"]), ("ai_reviewed", "AI 독립 검수 완료"))
        self.assertEqual(seen["fileMark"], "내부용 · AI 검수 · 외부 발행 보류")
        self.assertEqual(set(seen["files"]), ar.FILES)
        self.assertFalse(seen["proof"]["accepted"])
        self.assertEqual(seen["proof"]["review"], "ai_independent")
        for actor in (self.owner, self.other):                         # any admin, owner included
            self.assertIn("sha256", self.call("download", uid, actor, file="teacher.pdf"))
        self.assertIn("error", self.call("accept", uid))                 # maker may not record the human accept
        done = self.call("accept", uid, self.other)
        self.assertEqual((done["stage"], done["state"], done["proof"]["accepted"]), ("done", "human_accepted", True))
        self.assertIn("사람 반영 완료", done["detail"])
        self.assertIn("sha256", self.call("download", uid, file="a.html"))
        with self.assertRaises(ValueError):                              # accept happens once
            self.call("accept", uid, self.other)

    def test_tamper_blocks_both_states(self):
        uid, folder, state = self.produce(SPEC)
        self.finish(folder, state)
        target = folder/state["run"]/"files"/"b.pdf"
        original = target.read_bytes()
        target.write_bytes(b"changed")
        for action, actor, extra in (("download", self.owner, dict(file="student.pdf")), ("accept", self.other, {})):
            with self.assertRaises(ValueError):
                self.call(action, uid, actor, **extra)
        target.write_bytes(original)
        self.call("accept", uid, self.other)
        target.write_bytes(b"changed")
        with self.assertRaises(ValueError):
            self.call("download", uid, file="student.pdf")

    def test_unfinished_orders_offer_no_files(self):
        job = ar.request(self.owner, dict(action="create", spec=SPEC))
        self.assertEqual((job["files"], job["state"]), ([], ""))
        with self.assertRaises(ValueError):
            self.call("download", job["id"], file="student.pdf")


class AnswerSets(Base):
    def test_activity_key_lists_are_assembled_and_checked(self):
        units = _compose(ACTIVITY, lists(fixture()), None, ["1"], SLOTS)
        answer = units[0]["a"]["answer"].split("\n")
        self.assertEqual(answer[2], "함께 인정 · Second fact here.")
        self.assertEqual(answer[3:], ["불인정 · Third detail here.",
                                      "불인정 이유 · 이 문장만으로는 일부 사실만 말하는 오답 제목과 구분되지 않는다."])
        self.assertEqual(pipeline.inspect(ACTIVITY, units), {})
        none = _compose(ACTIVITY, lists(fixture(), also=(), rejected=()), None, ["1"], SLOTS)
        self.assertEqual(none[0]["b"]["answer"].split("\n")[2:], ["함께 인정 · 없음", "불인정 · 없음"])
        self.assertEqual(pipeline.inspect(ACTIVITY, none), {})
        plain = _compose(SPEC, fixture(), None, ["1"], SLOTS)           # other orders keep two lines
        self.assertEqual(plain[0]["a"]["answer"].count("\n"), 1)
        self.assertEqual(pipeline.inspect(SPEC, plain), {})

    def test_overlap_size_and_legacy_rules(self):
        same = _compose(ACTIVITY, lists(fixture(), also=(1,)), None, ["1"], SLOTS)   # 1 is the example
        self.assertEqual(set(pipeline.inspect(ACTIVITY, same)), set(SLOTS))
        crowd = lists(fixture(), also=(2, 3, 4), rejected=())
        for row in crowd["tasks"].values():
            row["sentences"].insert(3, "Fifth line here.")
            row["also"].append(4)
        many = _compose(ACTIVITY, crowd, None, ["1"], SLOTS)
        self.assertIn("이하", pipeline.inspect(ACTIVITY, many)["1-1"])
        with self.assertRaises(ValueError):                              # numbers outside the passage
            _compose(ACTIVITY, lists(fixture(), also=(9,)), None, ["1"], SLOTS)
        two_line = _compose(SPEC, fixture(), None, ["1"], SLOTS)       # a 1099ea02-style edition
        self.assertEqual(set(pipeline.inspect(ACTIVITY, two_line)), set(SLOTS))
        self.assertEqual(pipeline.inspect(ACTIVITY, two_line, legacy=True), {})
        forged = deepcopy(two_line)
        forged[0]["a"]["answer"] += "\n함께 인정 · Not in the passage."
        self.assertIn("1-A", pipeline.inspect(ACTIVITY, forged, legacy=True))

    def test_legacy_activity_edition_stays_valid(self):
        def old(spec, previous, issues, on_proof):
            units = _compose(SPEC, fixture(), None, ["1"], SLOTS)
            on_proof(proof(units))
            return units
        with self.assertRaises(ValueError):                              # strict check refuses two lines,
            self.produce(ACTIVITY, generate=old)                         # an unchanged rewrite is no repair
        uid = ar.request(self.owner, dict(action="list"))["jobs"][0]["id"]
        folder = ar.ROOT/uid
        state = ar.read_state(folder, self.secret)
        self.assertFalse((folder/state["run"]/"result.json").exists())
        self.assertIn("근거 예시·함께 인정", ar.READ(folder/"issues-0.json", self.secret)["issues"]["1-1"])
        units = _compose(SPEC, fixture(), None, ["1"], SLOTS)
        record = dict(job=uid, run=state["run"], spec=state["spec"], units=units, author=proof(units),
                      review=ballots(), files=fake_render(None, None, self.mkfiles(folder, state)),
                      publication=False, roles=ar.ROLES)              # written before "grading" existed
        ar.WRITE(folder/state["run"]/"result.json", record, self.secret)
        self.finish(folder, state)
        self.assertIn("sha256", self.call("download", uid, file="teacher.pdf"))
        self.assertEqual(self.call("status", uid)["fileMark"], "내부용 시안 · 권리 확인 전 · 외부 발행 보류")
        record["grading"] = "sets"
        ar.WRITE(folder/state["run"]/"result.json", record, self.secret)
        with self.assertRaises(ValueError):
            ar.validate_result(folder, ar.read_state(folder, self.secret), self.secret)

    def mkfiles(self, folder, state):
        path = folder/state["run"]/"files"
        path.mkdir(exist_ok=True)
        return path

    def test_schema_prompt_and_review_profile(self):
        schema = authoring._schema(["1"], list(SLOTS), True)
        item = schema["properties"]["tasks"]["properties"]["1-1"]
        self.assertTrue({"also", "rejected"} <= set(item["required"]))
        plain = authoring._schema(["1"], list(SLOTS))["properties"]["tasks"]["properties"]["1-1"]
        self.assertFalse({"also", "rejected"} & set(plain["properties"]))
        self.assertIn("rejected", authoring._instructions(ACTIVITY, None, None, list(SLOTS), ["1"]).decode())
        captured = {}
        def fake(block, directory, secret):
            captured.update(profile=fake.__globals__["PROFILE"], key=block["1-A"]["answer"])
            return ballots()
        units = _compose(ACTIVITY, lists(fixture()), None, ["1"], SLOTS)
        with patch.dict(pipeline.REVIEW, review=fake), tempfile.TemporaryDirectory() as tmp:
            pipeline.review(ACTIVITY, units, Path(tmp)/"reviews", self.secret)
        globals().pop("PROFILE", None)
        self.assertIn("목록 밖 문장 중 근거로 인정해야 할 것이 있는가", captured["profile"]["required"])
        self.assertIn("불인정 이유 · ", captured["key"])                     # the reviewer sees the lists


class HardestBandPrint(unittest.TestCase):
    """Runs the real Chromium compositor, so subprocess stays unpatched here."""

    def test_teacher_page_fits_hardest_band(self):
        """심화 115 words, three accepted and two rejected sentences, long Korean notes."""
        spec = {**ACTIVITY, "level": "심화", "grade": "중3"}
        data = fixture()
        base = ["Every spring our school garden club plants vegetables along the sunny wall near the gym.",
                "Last year the beans dried out because nobody watered them during the long holiday.",
                "This year members built a rain barrel from an old drum.",
                "They placed the barrel under the roof gutter so that rain from storms would fill it.",
                "Two students checked the water level every Monday and wrote the numbers on a chart.",
                "When the barrel was full, younger students used small cans to water each row.",
                "By June the beans were taller than the fence, and the club shared them with the cafeteria.",
                "The principal asked the club to explain the barrel at the assembly.",
                "Other schools in town now plan barrels of their own."]
        base[0] = "Every spring our garden club plants vegetables near the gym."
        base[1] = "Last year the beans dried out during the long holiday."
        reason = "본문의 빗물 통 설치와 물 주기 기록이 제목의 핵심인 물 부족 해결을 직접 뒷받침하고, 다른 제목은 일부 사실이나 본문에 없는 내용에 기대므로 배제된다."
        for crop, row in zip(("beans", "peas", "corn", "kale"), data["tasks"].values()):
            row.update(sentences=[base[0].replace("vegetables", crop), *base[1:]], evidence=3, also=[4, 6, 7],
                       rejected=[dict(sentence=1, reason=reason), dict(sentence=8, reason=reason)],
                       best="How a Rain Barrel Saved the School Garden",
                       narrow="A Chart of Monday Water Levels",
                       unsupported="Why the Town Banned Plastic Drums",
                       best_reason=reason, narrow_reason=reason, unsupported_reason=reason)
        data["headers"]["1"] = dict(title="빗물 통으로 정원을 지킨 동아리", goal="글 전체를 포괄하는 제목을 고르고 근거 문장을 인용한다.",
                                    teach="처음 문제와 마지막 결과를 각각 표시한 뒤 둘을 잇는 제목을 고른다. " * 3,
                                    follow="근거로 고른 문장이 오답 제목도 뒷받침하는지 다시 확인하게 한다. " * 3)
        units = _compose(spec, data, None, ["1"], SLOTS)
        words = len(units[0]["a"]["text"].splitlines()[0].split())
        self.assertGreaterEqual(words, 110)
        self.assertEqual(pipeline.inspect(spec, units), {})
        with tempfile.TemporaryDirectory() as tmp:
            files = auto_print.render(spec, units, tmp)                  # raises on overflow or clipping
            teacher = (Path(tmp)/"teacher.html").read_text(encoding="utf8")
            self.assertEqual(len(files), 8)
            self.assertIn("불인정 이유", teacher)
            self.assertIn("함께 인정 문장만 인정", teacher)
            for role in ("student", "a", "b"):
                page = (Path(tmp)/f"{role}.html").read_text(encoding="utf8")
                self.assertNotIn("함께 인정", page)
                self.assertIn("내부용 · AI 검수 · 외부 발행 보류", page)


class Metrics(Base):
    SAMPLES = {
        "채점 기준 누락": "hold:이 문장을 근거로 인정할지 정한 기준이 없어 근거 점수를 따로 채점할 수 없다.",
        "해설 오역": "hold:교사 해설(A 오답·B 오답)이 본문의 oranges를 '귤'로 옮겼습니다.",
        "근거 초과": "hold:정답 해설이 본문 근거를 넘어섭니다. 해설은 '주말마다'로 일반화합니다.",
        "모호 어휘": "hold:'I also moved the speaker away.'의 speaker가 모호합니다.",
        "선지": "hold:정답 제목의 Lost Price Tags는 본문 내용과 맞지 않는다.",
        "지문": "hold:학생이 앞뒤를 맞추려면 추론해야 하므로 문맥이 불안정하다. 본문을 고치고 해설도 바로잡아야 한다.",
        "기타": "hold:단원 목표와 맞지 않는다.",
        "구조 검사": "본문 50단어. 65~90단어에 맞추세요.",
    }

    def test_classify_reviewer_wording(self):
        for kind, text in self.SAMPLES.items():
            self.assertEqual(pipeline.classify(text), kind, text)

    def test_metrics_recorded_on_success_with_stage_times(self):
        rounds = []
        def judge(spec, units, directory, secret):
            rounds.append(1)
            v = ballots()
            if len(rounds) == 1:
                v["votes"][2]["result"]["checks"]["1-A"] = self.SAMPLES["해설 오역"]
                return v, {"1-A": self.SAMPLES["해설 오역"]}
            return v, {}
        def generate(spec, previous, issues, on_proof):
            units = _compose(spec, fixture(), None, ["1"], SLOTS)
            if previous:
                units[0]["a"]["why"] += " 고침."
            on_proof(proof(units))
            return units
        uid, folder, state = self.produce(SPEC, generate, judge)
        result = ar.READ(folder/state["run"]/"result.json", self.secret)
        stored = ar.READ(folder/"metrics.json", self.secret)
        self.assertEqual(result["metrics"], stored)
        self.assertEqual(result["grading"], "sets")
        self.assertEqual((stored["firstReview"]["passed"], stored["firstReview"]["total"], stored["repairs"]), (3, 4, 1))
        self.assertEqual(stored["holds"][0]["kind"], "해설 오역")
        self.assertEqual(stored["holds"][0]["text"], self.SAMPLES["해설 오역"])   # reviewer words verbatim
        self.assertEqual(set(stored["timing"]), {"writing", "checking", "reviewing", "repairing", "printing"})
        self.assertFalse(stored["derived"])
        self.finish(folder, state)
        shown = self.call("status", uid)["metrics"]
        self.assertEqual((shown["holdKinds"], shown["elapsed"]), ({"해설 오역": 1}, 0))

    def test_metrics_recorded_when_blocked(self):
        def judge(*a):
            v = ballots()
            v["votes"][2]["result"]["checks"]["1-B"] = self.SAMPLES["모호 어휘"]
            return v, {"1-B": self.SAMPLES["모호 어휘"]}
        def generate(spec, previous, issues, on_proof):
            units = _compose(spec, fixture(), None, ["1"], SLOTS)
            if previous:
                units[0]["b"]["why"] = previous[0]["b"]["why"] + "!"
            on_proof(proof(units))
            return units
        uid, folder, state = self.produce(SPEC, generate, judge)
        stored = ar.READ(folder/"metrics.json", self.secret)
        self.assertEqual((stored["repairs"], len(stored["holds"]), stored["finished"]), (2, 3, False))
        self.assertEqual(stored["holdKinds"], {"모호 어휘": 3})

    def test_backfill_derives_old_orders_without_rewriting_them(self):
        uid, folder, state = self.produce(SPEC)
        self.finish(folder, state)
        (folder/"metrics.json").unlink()                                # as an order made before 2.5
        (folder/"timing.json").unlink()
        before = {p.name: p.read_bytes() for p in folder.glob("*.json")}
        shown = self.call("status", uid)["metrics"]
        self.assertTrue(shown["derived"])
        self.assertEqual(shown["timing"], {})
        self.assertEqual(ar.backfill(), {"written": [uid]})
        self.assertEqual(ar.backfill(), {"written": []})
        after = {p.name: p.read_bytes() for p in folder.glob("*.json") if p.name != "metrics.json"}
        self.assertEqual(before, after)
        self.assertEqual(ar.READ(folder/"metrics.json", self.secret)["firstReview"]["passed"], 4)


if __name__ == "__main__":
    unittest.main()
