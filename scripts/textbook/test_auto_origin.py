"""Isolated tests of phase 2 order origins. No CLI, account, database or live files."""
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
from uuid import uuid4

import auto_author as authoring
import auto_print
import auto_reading as ar
from auto_author import _compose
from test_auto_author import SPEC, SLOTS, fixture
from test_auto_reading import ballots, fake_render, proof

LINE, DEMAND = str(uuid4()), str(uuid4())


def cast(role="guided_practice", quantity=2, count=1):
    return {**SPEC, "count": count,
            "origin": dict(kind="cast", line=LINE, demand=DEMAND, role=role, task="r.central_meaning", quantity=quantity)}


class Origins(unittest.TestCase):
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

    def finish(self, job, generate=None):
        """Drive one order through authoring, review, files and a second admin."""
        folder = ar.ROOT/job["id"]
        state = ar.read_state(folder, self.secret)
        def default(spec, previous, issues, on_proof):
            units = _compose(spec, fixture(), None, ["1"], SLOTS)
            on_proof(proof(units))
            return units
        ar.produce(folder, state["run"], self.secret, generate or default, fake_render, lambda *a: (ballots(), {}))
        if not (folder/state["run"]/"result.json").exists():
            return folder, state
        ar.save(folder, state, self.secret, stage="awaiting", digest=ar.validate_result(folder, state, self.secret))
        done = ar.request(self.other, dict(action="accept", id=job["id"]))
        self.assertEqual(done["stage"], "done")
        return folder, state

    def create(self, spec, actor=None):
        return ar.request(actor or self.owner, dict(action="create", spec=spec))

    def test_series_needs_accepted_volume_and_same_band(self):
        first = self.create(SPEC)
        follow = {**SPEC, "topic": "교내 정원 둘째 권", "origin": dict(kind="series", previous=first["id"])}
        self.assertIn("error", self.create(follow))                      # not accepted yet
        self.finish(first)
        self.assertIn("error", self.create({**follow, "level": "표준"}))   # band must continue
        second = self.create(follow)
        origin = second["spec"]["origin"]
        self.assertEqual((origin["volume"], origin["previous"]), (2, first["id"]))
        self.assertEqual(origin["digest"], ar.read_state(ar.ROOT/first["id"], self.secret)["digest"])
        self.assertNotEqual(second["id"], first["id"])
        self.assertEqual(self.create(follow)["id"], second["id"])         # same request, one order
        with self.assertRaises(ValueError):                               # client may not choose the volume
            self.create({**follow, "origin": dict(origin, volume=7)})

    def test_series_blocks_passages_reused_from_volume_one(self):
        first = self.create(SPEC)
        self.finish(first)
        second = self.create({**SPEC, "topic": "교내 정원 둘째 권", "origin": dict(kind="series", previous=first["id"])})
        folder = ar.ROOT/second["id"]
        state = ar.read_state(folder, self.secret)
        with self.assertRaises(ValueError):                               # an unchanged rewrite is not a repair
            self.finish(second)                                           # same fixture passages as volume 1
        self.assertFalse((folder/state["run"]/"result.json").exists())
        issue = ar.READ(folder/"issues-0.json", self.secret)["issues"]
        self.assertEqual(set(issue), set(SLOTS))
        self.assertIn("전권", issue["1-1"])

    def test_series_new_passages_pass_and_edit_of_volume_one_invalidates(self):
        first = self.create(SPEC)
        first_folder, _ = self.finish(first)
        second = self.create({**SPEC, "topic": "교내 정원 둘째 권", "origin": dict(kind="series", previous=first["id"])})
        def fresh(spec, previous, issues, on_proof):
            data = fixture()
            for i, row in enumerate(data["tasks"].values()):
                row["sentences"] = [f"Volume two story {chr(97+i)} begins here.",
                                    "Then " + " ".join(f"{chr(97+i)}new{n}" for n in range(48)) + "."]
            units = _compose(spec, data, None, ["1"], SLOTS)
            on_proof(proof(units))
            return units
        folder, state = self.finish(second, fresh)
        self.assertEqual(ar.request(self.owner, dict(action="status", id=second["id"]))["stage"], "done")
        self.assertEqual(len(ar.prior_units(state["spec"], self.secret)), 1)
        earlier = ar.read_state(first_folder, self.secret)
        ar.save(first_folder, earlier, self.secret, digest="0"*64)        # volume 1 changed afterwards
        with self.assertRaises(ValueError):
            ar.request(self.owner, dict(action="download", id=second["id"], file="student.pdf"))

    def test_activity_only_supported_profile(self):
        job = self.create({**SPEC, "origin": dict(kind="activity", activity=4)})
        self.assertEqual(job["spec"]["origin"], dict(kind="activity", activity=4))
        for bad in (dict(kind="activity", activity=9), dict(kind="activity", activity="4"), dict(kind="other")):
            with self.assertRaises(ValueError):
                ar.spec_of({**SPEC, "origin": bad})

    def test_cast_quantity_role_and_single_order_per_line(self):
        with self.assertRaises(ValueError):
            ar.spec_of(cast(quantity=4, count=1))                         # never round a request down
        for bad in (dict(role="transfer"), dict(quantity=7, count=3), dict(quantity=0)):
            with self.assertRaises(ValueError):
                ar.spec_of(cast(**bad))
        with self.assertRaises(ValueError):
            ar.spec_of({**cast(), "origin": {**cast()["origin"], "task": "r.detail"}})
        job = self.create(cast(quantity=4, count=2))
        self.assertEqual(job["total"], 8)
        self.assertEqual(self.create(cast(quantity=4, count=2), self.other)["id"], job["id"])
        self.assertFalse(self.create(cast(quantity=4, count=2), self.other)["canManage"])

    def test_author_prompt_and_print_label_follow_origin(self):
        avoid = [dict(title="가", texts=["Earlier passage."])]
        series = {**SPEC, "origin": dict(kind="series", previous=str(uuid4()), volume=2, digest="0"*64)}
        text = authoring._instructions(series, None, None, list(SLOTS), ["1"], avoid).decode()
        self.assertIn("후속권", text)
        self.assertIn("prior_volumes", text)
        self.assertNotIn("후속권", authoring._instructions(SPEC, None, None, list(SLOTS), ["1"]).decode())
        activity = {**SPEC, "origin": dict(kind="activity", activity=4)}
        self.assertIn("따로 채점", authoring._instructions(activity, None, None, list(SLOTS), ["1"]).decode())
        units = _compose(SPEC, fixture(), None, ["1"], SLOTS)
        teacher = auto_print._document("teacher", activity, units)["html"]
        student = auto_print._document("student", activity, units)["html"]
        self.assertIn("플랫폼 활동 · 답과 근거", student)
        self.assertIn("채점", teacher)
        self.assertNotIn("채점", student)
        self.assertIn("독해 시리즈 2권", auto_print._document("a", series, units)["html"])
        self.assertIn("학습지도 요청 · 독립 확인", auto_print._document("b", cast("independent_check"), units)["html"])
        self.assertIn("영어 독해 단기 워크북", auto_print._document("student", SPEC, units)["html"])


if __name__ == "__main__":
    unittest.main()
