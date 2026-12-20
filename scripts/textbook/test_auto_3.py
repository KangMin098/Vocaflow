"""Isolated tests of phase 3: unit-level confirmation, hold grades, self-check, 12 units.

No CLI, account, database or live order files. Authors and reviewers are fakes.
"""
from copy import deepcopy
import json
from pathlib import Path
import tempfile
import threading
import time
import unittest
from unittest.mock import patch

import auto_author as authoring
import auto_pipeline as pipeline
import auto_reading as ar
from test_auto_author import SPEC, HEADER
from test_auto_reading import FakeEngine, fake_render, one_vote, settle, story

TWELVE = {**SPEC, "count": 12}


class Counting(FakeEngine):
    """Records how many writes and reviews overlap."""

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.lock, self.active, self.peak, self.plans = threading.Lock(), 0, 0, 0

    def _busy(self, call, *args):
        with self.lock:
            self.active += 1
            self.peak = max(self.peak, self.active)
        try:
            time.sleep(0.01)
            with self.lock:
                return call(*args)
        finally:
            with self.lock:
                self.active -= 1

    def plan(self):
        self.plans += 1
        return super().plan()

    def write(self, *args):
        return self._busy(super().write, *args)

    def review(self, *args):
        return self._busy(super().review, *args)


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

    def order(self, spec):
        job = ar.request(self.owner, dict(action="create", spec=spec))
        folder = ar.ROOT/job["id"]
        return job["id"], folder, ar.read_state(folder, self.secret)

    def call(self, action, uid, actor=None, **params):
        return ar.request(actor or self.owner, dict(action=action, id=uid, **params))

    def reviews(self, engine):
        return {n: r + 1 for (kind, n), r in ((k, v) for k, v in engine.rounds.items() if k != "cross") if kind == "review"}


class UnitConfirmation(Base):
    def test_twelve_units_confirm_one_by_one_with_graded_holds(self):
        def holds(n, r, unit):
            return {(3, 0): {"3-A": "hold: [minor] 정답 해설이 본문 근거를 넘어섭니다."},
                    (5, 0): {"5-B": "hold: 정답 제목이 본문 결말과 맞지 않는다."},         # ungraded: major
                    (7, 0): {"7-1": "hold: [minor] 해설이 본문의 표현을 다르게 옮겼다."}}.get((n, r), {})
        rechecks = lambda n, r, notes: {"7-1": "hold: 아직 다르게 옮겼다."} if (n, r) == (7, 0) else {}
        engine = Counting(TWELVE, holds=holds, rechecks=rechecks)
        uid, folder, state = self.order(TWELVE)
        self.assertEqual((state["limit"], state["estimate"], state["total"]), (2280, 900, 48))
        ar.produce(folder, state["run"], self.secret, engine, fake_render)
        self.assertEqual(settle(folder, state, self.secret)["stage"], "awaiting")
        self.assertEqual(engine.peak, 2)                                   # two unit jobs at a time
        rounds = self.reviews(engine)
        self.assertEqual({n for n, r in rounds.items() if r > 1}, {5})       # only the major hold is re-reviewed
        self.assertEqual(len(rounds), 12)
        writes = [c for c in engine.calls if c[0] == "write"]
        self.assertEqual(len(writes), 13)
        self.assertIn(("write", 5, ["5-B"]), writes)
        self.assertEqual([c for c in engine.calls if c[0] == "revise" and c[2]],
                         [("revise", 3, ["3-A"]), ("revise", 7, ["7-1"]), ("revise", 7, ["7-1"])])
        m = ar.READ(folder/"metrics.json", self.secret)
        self.assertEqual(m["units"], dict(total=12, confirmed=12, unconfirmed=[]))
        self.assertEqual(m["firstReview"], dict(passed=45, total=48))
        self.assertEqual((m["major"], m["minor"], m["rechecks"], m["reviewRounds"], m["crossRounds"]), (1, 3, 3, 13, 1))
        self.assertEqual(m["holdGrades"], {"minor": 3, "major": 1})
        shown = self.call("status", uid)
        self.assertEqual(shown["proof"]["sessions"], 12*3 + 3 + 1)
        self.assertEqual([u["status"] for u in shown["units"]], ["confirmed"] * 12)
        self.assertIn("sha256", self.call("download", uid, file="teacher.pdf"))

    def test_cross_check_reopens_only_the_flagged_unit(self):
        spec = {**SPEC, "count": 3}
        engine = FakeEngine(spec, cross=lambda r, units: {"2-B": "hold: 1단원과 소재가 겹칩니다."} if r == 0 else {})
        uid, folder, state = self.order(spec)
        ar.produce(folder, state["run"], self.secret, engine, fake_render)
        self.assertEqual(settle(folder, state, self.secret)["stage"], "awaiting")
        self.assertEqual([c for c in engine.calls if c[0] == "write"][3:], [("write", 2, ["2-B"])])
        self.assertEqual(self.reviews(engine), {1: 1, 2: 2, 3: 1})
        m = ar.READ(folder/"metrics.json", self.secret)
        self.assertEqual((m["crossRounds"], m["major"]), (2, 1))
        self.assertEqual([h["stage"] for h in m["holds"]], ["교차 검사"])

    def test_minor_budget_spent_leaves_partial_and_rework_remakes_that_unit_only(self):
        spec = {**SPEC, "count": 2}
        engine = FakeEngine(spec, holds=lambda n, r, u: {"2-A": "hold: [minor] 해설 오역"} if n == 2 else {},
                            rechecks=lambda n, r, notes: {"2-A": "hold: 여전히 오역"})
        uid, folder, state = self.order(spec)
        ar.produce(folder, state["run"], self.secret, engine, fake_render)
        state = settle(folder, state, self.secret)
        self.assertEqual(state["stage"], "partial")
        self.assertIn("미확정 2단원", state["detail"])
        shown = self.call("status", uid)
        self.assertEqual([(u["status"], u["open"]) for u in shown["units"]], [("confirmed", []), ("unconfirmed", ["2-A"])])
        self.assertEqual((shown["files"], shown["metrics"]["minor"]), ([], 2))
        self.call("rework", uid)
        state = ar.read_state(folder, self.secret)
        self.assertGreater(state["limit"], state["elapsed"])
        healed = FakeEngine(spec)
        ar.produce(folder, state["run"], self.secret, healed, fake_render)
        self.assertEqual([c for c in healed.calls if c[0] == "write"], [("write", 2, ["2-A"])])
        self.assertEqual(settle(folder, state, self.secret)["stage"], "awaiting")
        record = ar.READ(folder/state["run"]/"result.json", self.secret)
        self.assertEqual(record["metrics"]["reworks"], 1)

    def test_resume_replays_finished_steps_without_new_calls(self):
        spec = {**SPEC, "count": 2}
        crash = Counting(spec)
        original = crash.review
        def review(n, unit):
            if n == 2:
                raise RuntimeError("session lost")
            return original(n, unit)
        crash.review = review
        uid, folder, state = self.order(spec)
        with self.assertRaises(RuntimeError):
            ar.produce(folder, state["run"], self.secret, crash, fake_render)
        again = Counting(spec)
        ar.produce(folder, state["run"], self.secret, again, fake_render)
        self.assertEqual(again.plans, 0)
        self.assertEqual([c for c in again.calls if c[0] in ("write", "revise")], [])
        self.assertEqual(self.reviews(again), {2: 1})
        self.assertEqual(settle(folder, state, self.secret)["stage"], "awaiting")


class Robustness(Base):
    def test_failed_self_check_keeps_draft_and_failed_minor_fix_escalates(self):
        engine = FakeEngine(SPEC, holds=lambda n, r, u: {"1-A": "hold: [minor] 해설 오역"} if r == 0 else {})
        plain = engine.revise
        def revise(n, unit, notes=None):
            raise ValueError("malformed reply")
        engine.revise = revise
        uid, folder, state = self.order(SPEC)
        ar.produce(folder, state["run"], self.secret, engine, fake_render)
        self.assertEqual(settle(folder, state, self.secret)["stage"], "awaiting")
        kinds = [s["kind"] for s in ar.steps_of(folder, 1, self.secret)]
        self.assertEqual(kinds, ["write", "self", "inspect", "review", "minor", "major", "inspect", "review"])
        m = ar.READ(folder/"metrics.json", self.secret)
        self.assertEqual((m["minor"], m["major"], m["selfChanges"]), (1, 1, 0))
        engine.revise = plain

    def test_engine_retries_transient_failures_twice(self):
        engine = ar.Engine(SPEC, Path("."), self.secret, [])
        seen = []
        def flaky(*a, **k):
            seen.append(1)
            if len(seen) < 3:
                raise RuntimeError("codex_exit_1")
            return "ok"
        self.assertEqual(engine.again(flaky), "ok")
        self.assertEqual(engine.retries, 2)
        seen.clear()
        def broken(*a, **k):
            seen.append(1)
            raise RuntimeError("down")
        with self.assertRaises(RuntimeError):
            engine.again(broken)
        self.assertEqual(len(seen), 3)


class EditionChain(Base):
    def made(self):
        engine = FakeEngine(SPEC, holds=lambda n, r, u: {"1-A": "hold: [minor] 해설 오역"} if r == 0 else {})
        uid, folder, state = self.order(SPEC)
        ar.produce(folder, state["run"], self.secret, engine, fake_render)
        record = ar.READ(folder/state["run"]/"result.json", self.secret)
        ar.validate_units(state["spec"], record, [])
        return state["spec"], record

    def test_tampered_chain_is_refused(self):
        spec, record = self.made()
        def broken(edit):
            copy = deepcopy(record)
            edit(copy)
            with self.assertRaises((ValueError, KeyError)):
                ar.validate_units(spec, copy, [])
        broken(lambda r: r["unitReviews"][0]["minor"][0]["record"]["result"]["checks"].update({"1-A": "hold: x"}))
        broken(lambda r: r["unitReviews"][0]["minor"][0]["record"].update(
            session=r["unitReviews"][0]["record"]["votes"][0]["session"]))          # same session twice
        broken(lambda r: r["units"][0]["a"].update(why=r["units"][0]["a"]["why"] + " 덧붙임."))
        broken(lambda r: r["cross"].update(units="0"*64))
        broken(lambda r: r["unitReviews"][0]["record"]["votes"][2]["result"]["checks"].update({"1-B": "hold: 정답 오류"}))
        broken(lambda r: r["unitReviews"][0]["minor"].clear())
        broken(lambda r: r["cross"]["record"]["result"]["holds"].update({"1-1": "hold: 중복"}))

    def test_grade_estimate_and_limits(self):
        self.assertEqual([pipeline.grade(t) for t in ("hold: [minor] a", "hold:[MINOR] b", "hold: c", "hold: [major] d")],
                         ["minor", "minor", "major", "major"])
        self.assertEqual((pipeline.estimate(1), pipeline.estimate(3), pipeline.estimate(12)),
                         ((150, 530), (300, 880), (900, 2280)))
        self.assertEqual(ar.spec_of(TWELVE)["count"], 12)
        with self.assertRaises(ValueError):
            ar.spec_of({**SPEC, "count": 13})
        vote = one_vote("holds", {"9-Z": "hold: x"})
        with self.assertRaises(ValueError):                                  # unknown item
            pipeline.single(vote, ["1-1"], "holds")
        vote = one_vote("checks", {"1-1": "pass"})
        vote["models"] = ["gpt-test"]
        with self.assertRaises(ValueError):                                  # Claude sessions only
            pipeline.single(vote, ["1-1"], "checks")


class Authoring(unittest.TestCase):
    def run_with(self, answer):
        seen = []
        def fake(prompt, schema):
            seen.append((prompt.decode(), schema))
            return answer(schema), dict(engine="codex", session="s", exit=0, prompt_sha256="0"*64,
                                        stdout_sha256="1"*64, response_sha256="2"*64)
        return patch.object(authoring, "_run", fake), seen

    def plan(self, count=3):
        return [dict(title=f"단원 {i}", scene=f"장면 {i}") for i in range(1, count + 1)]

    def test_plan_needs_distinct_scenes(self):
        spec = {**SPEC, "count": 3}
        runner, seen = self.run_with(lambda s: {"units": self.plan()})
        with runner:
            self.assertEqual(authoring.plan_units(spec), self.plan())
        runner, _ = self.run_with(lambda s: {"units": [dict(title="가", scene="같은 장면")] * 3})
        with runner, self.assertRaises(ValueError):
            authoring.plan_units(spec)
        runner, _ = self.run_with(lambda s: {"units": self.plan(2)})
        with runner, self.assertRaises(ValueError):
            authoring.plan_units(spec)

    def test_unit_write_and_major_repair_keep_scope_and_answer_positions(self):
        spec = {**SPEC, "count": 3}
        def rows(schema):
            keys = list(schema["properties"]["tasks"]["properties"])
            data = {"tasks": {k: story("u" + k[2:].lower().replace("1", "o").replace("2", "t") + str(len(seen)).translate(str.maketrans("0123456789", "abcdefghij"))) for k in keys}}
            if "headers" in schema["properties"]:
                data["headers"] = {"1": HEADER.copy()}
            return data
        runner, seen = self.run_with(rows)
        with runner:
            first = authoring.author_unit(spec, 2, self.plan())
            self.assertIn('"number":2', seen[0][0])
            self.assertIn("unit.number번 단원 하나만", seen[0][0])
            fixed = authoring.author_unit(spec, 2, self.plan(), first, {"2-A": "hold: 선지 수정"})
            with self.assertRaises(ValueError):
                authoring.author_unit(spec, 2, self.plan(), first, {"1-A": "다른 단원"})
        self.assertEqual(len(seen), 2)
        self.assertEqual(list(seen[1][1]["properties"]["tasks"]["properties"]), ["1-A"])
        self.assertNotEqual(first["a"], fixed["a"])
        self.assertEqual([first[k] for k in ("title", "steps", "b")], [fixed[k] for k in ("title", "steps", "b")])
        self.assertEqual(first["a"]["answer"][0], fixed["a"]["answer"][0])     # answer position fixed per unit
        self.assertNotEqual(authoring.unit_seed(spec, 1), authoring.unit_seed(spec, 2))

    def test_revise_changes_explanations_only(self):
        spec = {**SPEC, "count": 2}
        runner, _ = self.run_with(lambda s: {"tasks": {k: story("base" + k[2:].lower().replace("1", "o").replace("2", "t"))
                                                       for k in s["properties"]["tasks"]["properties"]},
                                             "headers": {"1": HEADER.copy()}})
        with runner:
            unit = authoring.author_unit(spec, 2, self.plan(2))
        same = lambda s: {"items": {k: dict(lines=[l.split(" · ", 1)[1] for l in
                                                   authoring._tasks(unit)[("2-1", "2-2", "2-A", "2-B").index(k)]["why"].split("\n")],
                                            change="") for k in s["properties"]["items"]["properties"]}}
        runner, seen = self.run_with(same)
        with runner:
            kept, changed = authoring.revise_why(spec, 2, unit, None)
        self.assertEqual((kept, changed), (unit, {}))
        self.assertIn("자기 원고의 해설", seen[0][0])
        def edit(s):
            found = same(s)
            found["items"]["2-A"]["lines"][0] = "본문 첫 문장의 사실에 맞게 고친 해설."
            found["items"]["2-A"]["change"] = "정답 해설을 본문 사실에 맞춤"
            return found
        runner, _ = self.run_with(edit)
        with runner:
            fixed, changed = authoring.revise_why(spec, 2, unit, {"2-A": "hold: [minor] 해설 오역"})
        self.assertEqual(changed, {"2-A": "정답 해설을 본문 사실에 맞춤"})
        self.assertTrue(ar.only_why(2, unit, fixed, ["2-A"]))
        self.assertTrue(fixed["a"]["why"].split("\n")[0].endswith(" · 본문 첫 문장의 사실에 맞게 고친 해설."))
        runner, _ = self.run_with(same)
        with runner, self.assertRaises(ValueError):                           # a minor repair must change the note's item
            authoring.revise_why(spec, 2, unit, {"2-A": "hold: [minor] 해설 오역"})
        def labelled(s):
            found = same(s)
            found["items"]["2-A"]["lines"][0] = "A 정답 · 기호를 다시 씀"
            return found
        runner, _ = self.run_with(labelled)
        with runner, self.assertRaises(ValueError):
            authoring.revise_why(spec, 2, unit, {"2-A": "hold: [minor] 해설 오역"})

    def test_unit_review_profile_grades_and_block(self):
        spec = {**SPEC, "count": 2}
        captured = {}
        def fake(block, directory, secret):
            captured.update(profile=fake.__globals__["PROFILE"], keys=list(block))
            return dict(ids=list(block), votes=[])
        units = [None, None]
        runner, _ = self.run_with(lambda s: {"tasks": {k: story("rv" + k[2:].lower().replace("1", "o").replace("2", "t"))
                                                       for k in s["properties"]["tasks"]["properties"]},
                                             "headers": {"1": HEADER.copy()}})
        with runner:
            units = [authoring.author_unit(spec, 1, self.plan(2)), authoring.author_unit(spec, 2, self.plan(2))]
        with patch.dict(pipeline.REVIEW, review=fake), tempfile.TemporaryDirectory() as tmp, \
                patch.object(pipeline, "check_votes", lambda record, ids: {}):
            pipeline.review(spec, units, Path(tmp)/"reviews", b"0"*32, numbers={2})
        globals().pop("PROFILE", None)
        self.assertEqual(captured["keys"], ["2-1", "2-2", "2-A", "2-B"])
        self.assertIn("hold: [minor]", captured["profile"]["required"])
        prompt = pipeline.cross_prompt(spec, units)
        self.assertIn("권 전체 교차 검사", prompt)
        self.assertIn(json.dumps("2-B"), prompt)

    def test_single_vote_shape_accepts_real_answers(self):
        # Regression (real preflight 2026-12-20): the shape gate given to full-review.vote refused every answer.
        seen = []
        def vote(directory, secret, role, prompt, expected):
            seen.extend(expected(r) for r in (
                {"holds": {}, "reason": "중복 없음"}, {"holds": {"1-A": "hold: 정답 노출"}, "reason": "r"},
                {"holds": {"9-Z": "hold: x"}, "reason": "r"}, {"holds": {"1-A": "pass?"}, "reason": "r"}, {"holds": {}}))
            return one_vote("holds", {})
        with patch.dict(pipeline.REVIEW, vote=vote), tempfile.TemporaryDirectory() as tmp:
            units = [{"title": "t", **{k: {"text": "x", "answer": "A"} for k in ("1", "2")}}]
            with patch.object(pipeline, "tasks", lambda u: [(k, {"text": "x", "answer": "A"}) for k in ("1-1", "1-2", "1-A", "1-B")]):
                self.assertEqual(pipeline.cross(SPEC, units, Path(tmp), b"0"*32)[1], {})
        self.assertEqual(seen, [True, True, False, False, False])


class SurfaceCues(Base):
    """2026-12-20: a right title copying its evidence sentence is a repairable structural issue."""

    def test_rule_flags_copied_titles_only(self):
        evidence = "Mina fixed the broken bike chain before the race."
        self.assertIn("내용어 4개 중 4개", pipeline.surface_cue("Fixing the Broken Bike Chain", evidence))
        self.assertIsNone(pipeline.surface_cue("A Quick Repair Saves the Day", evidence))
        self.assertIsNone(pipeline.surface_cue("Chain", evidence))              # one content word is no cue

    def copying(self, units):
        def shape(data):
            for row in data["tasks"].values():
                if 1 in units:
                    row["best"] = row["sentences"][0].rstrip(".")
            units.discard(1)
            return data
        return shape

    def test_copied_title_is_rewritten_before_review_and_edition_records_rule(self):
        spec = {**SPEC, "count": 2}
        engine = FakeEngine(spec, shape=self.copying({1}))
        uid, folder, state = self.order(spec)
        self.assertEqual(state["cues"], 2)
        ar.produce(folder, state["run"], self.secret, engine, fake_render)
        self.assertEqual(settle(folder, state, self.secret)["stage"], "awaiting")
        writes = [c for c in engine.calls if c[0] == "write"]
        self.assertEqual(writes[2:], [("write", 1, ["1-1", "1-2", "1-A", "1-B"])])  # all four copied → one repair
        self.assertEqual(self.reviews(engine), {1: 1, 2: 1})                 # the copy never reached a reviewer
        record = ar.READ(ar.run_path(folder, state["run"])/"result.json", self.secret)
        self.assertEqual(record["cues"], 2)
        ar.validate_result(folder, ar.read_state(folder, self.secret), self.secret)

    def test_structural_rewrites_do_not_spend_review_repairs(self):
        # Real order d57b8e0d (2026-12-20): cue rewrites before review used up the two
        # repairs review holds needed, leaving 8 of 12 units unconfirmed.
        spec = {**SPEC, "count": 1}
        holds = lambda n, r, unit: {"1-A": "hold: [major] 오답 제목이 본문과 맞습니다."} if r < 2 else {}
        engine = FakeEngine(spec, holds=holds, shape=self.copying({1}))
        uid, folder, state = self.order(spec)
        self.assertEqual(state["split"], 1)
        ar.produce(folder, state["run"], self.secret, engine, fake_render)
        self.assertEqual(settle(folder, state, self.secret)["stage"], "awaiting")
        self.assertEqual(self.reviews(engine), {1: 3})
        m = ar.READ(folder/"metrics.json", self.secret)
        self.assertEqual(m["units"], dict(total=1, confirmed=1, unconfirmed=[]))
        self.assertEqual(m["major"], 3)                                    # 1 structural + 2 review rewrites

    def test_editions_made_before_the_rule_stay_valid(self):
        spec = {**SPEC, "count": 1}
        engine = FakeEngine(spec, shape=self.copying({1}))
        unit, _ = engine.write(1, engine.plan()[0])
        self.assertEqual(pipeline.inspect(spec, [unit]), {})
        self.assertEqual(set(pipeline.inspect(spec, [unit], cues=True)), {"1-1", "1-2", "1-A", "1-B"})
        record = {"units": [unit], "cues": 2}
        with self.assertRaises(ValueError):
            ar.validate_units(spec, record, ())

    def test_keyword_only_in_the_right_title(self):
        passage = ("Our class tested where to stand for the ring toss. From the far line, the rings kept missing. "
                   "We moved the line closer, and the toss became fun. Every player landed at least one ring.")
        cue = pipeline.exclusive_cue(passage, "Finding the Best Line for the Ring Toss",
                                     ["Painting the Posts Blue", "Counting the Missed Throws"])
        self.assertIn("Ring(본문 3회)", cue)
        self.assertIn("Toss(본문 2회)", cue)
        self.assertIsNone(pipeline.exclusive_cue(passage, "Finding the Best Line for the Ring Toss",
                                                 ["A Ring Toss Line With Blue Posts", "Counting Missed Ring Toss Throws"]))
        self.assertIsNone(pipeline.exclusive_cue(passage, "A Game Everyone Could Win",       # paraphrase: no cue
                                                 ["Painting the Posts Blue", "Counting the Missed Throws"]))
        self.assertTrue(pipeline._same(pipeline._root("readable"), pipeline._root("read")))
        self.assertEqual(pipeline._root("grew"), pipeline._root("grow"))

    def test_cue_levels_are_bound_to_the_edition(self):
        spec = {**SPEC, "count": 1}
        def exclusive(data):
            for row in data["tasks"].values():
                row["best"] = "Story " + row["best"]       # 'story' (opening sentence) only in the right title
            return data
        engine = FakeEngine(spec, shape=exclusive)
        unit, _ = engine.write(1, engine.plan()[0])
        self.assertEqual(pipeline.inspect(spec, [unit], cues=1), {})
        found = pipeline.inspect(spec, [unit], cues=2)
        self.assertEqual(set(found), {"1-1", "1-2", "1-A", "1-B"})
        self.assertIn("본문 핵심어", found["1-1"])

    def test_writer_and_reviewer_are_told(self):
        self.assertIn("표면 단서 금지", authoring._UNIT)
        self.assertIn("단원명이 가리키는 핵심 개념", authoring._UNIT)
        self.assertIn("표면 단서", pipeline.CUE_NOTE)


if __name__ == "__main__":
    unittest.main()
