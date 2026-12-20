"""Isolated tests of ordering and gates. No CLI, account or live files."""
from copy import deepcopy
import hashlib
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
from uuid import uuid4

import auto_reading as ar
from auto_author import _compose, unit_seed
from test_auto_author import SPEC, SLOTS, fixture, HEADER


def fake_generate(spec, previous, issues, on_proof):
    units = _compose(spec, fixture(), None, ["1"], SLOTS)
    on_proof(proof(units))
    return units


def proof(units):
    return dict(engine="codex", exit=0, units_sha256=ar.digest(units),
                prompt_sha256="0"*64, stdout_sha256="1"*64, response_sha256="2"*64)


def ballots(ids=SLOTS):
    votes = [dict(session=str(uuid4()), models=["claude-test"], promptHash="0"*64,
                  result=dict.fromkeys(ids,"test")) for _ in range(3)]
    votes[2]["result"] = dict(checks=dict.fromkeys(ids,"pass"))
    return dict(ids=list(ids), votes=votes)


def one_vote(field, found):
    return dict(session=str(uuid4()), models=["claude-test"], promptHash="0"*64,
                result={field: found, "reason": "test"})


def fake_render(spec, units, folder):
    for name in ar.FILES:
        (folder/name).write_bytes(b"fixture")
    return dict.fromkeys(ar.FILES,hashlib.sha256(b"fixture").hexdigest())


def letters(number):
    return "".join(chr(97 + int(d)) for d in str(number))


def story(identifier):
    """A passage whose four-word runs share nothing with another identifier's."""
    return dict(
        sentences=[f"Story {identifier} begins here.",
                   "Then " + " ".join(identifier + letters(k) for k in range(48)) + "."],
        best="Best " + identifier, narrow="Part " + identifier, unsupported="Another " + identifier,
        best_reason="근거 설명", narrow_reason="부분 설명", unsupported_reason="비해당 설명", evidence=1)


class FakeEngine:
    """Same methods as auto_reading.Engine. Every write makes new, unique passages.

    holds(n, round, unit) -> {item: "hold: ..."} decides each unit review; recheck and
    cross work the same way. `shape` edits the authored rows before assembly.
    """

    def __init__(self, spec, tag="q", holds=None, rechecks=None, cross=None, shape=None, compose=None, fixed=False):
        self.spec, self.tag, self.fixed = spec, tag, fixed
        self.holds = holds or (lambda n, r, unit: {})
        self.rechecks = rechecks or (lambda n, r, notes: {})
        self.crosses = cross or (lambda r, units: {})
        self.shape, self.compose = shape, compose or spec
        self.count, self.rounds, self.calls = 0, {}, []

    def plan(self):
        plan = [dict(title=f"단원 {i}", scene=f"장면 {i}") for i in range(1, self.spec["count"] + 1)]
        return plan, proof(plan)

    def write(self, n, plan, previous=None, issues=None):
        self.calls.append(("write", n, sorted(issues or {})))
        self.count += 1
        targets = [f"1-{s}" for s in ar.SLOTS] if previous is None else ["1-" + k.split("-")[1] for k in sorted(issues)]
        tag = self.tag + letters(n) + ("" if self.fixed else "x" + letters(self.count))
        data = {"tasks": {k: story(tag + k[2:].lower().replace("1", "o").replace("2", "t")) for k in targets}}
        headers = ["1"] if len(targets) == 4 else []
        if headers:
            data["headers"] = {"1": HEADER.copy()}
        if self.shape:
            data = self.shape(data)
        local = {**self.compose, "count": 1}
        unit = _compose(local, data, [previous] if previous else None, headers, targets,
                        seed=unit_seed(self.spec, n))[0]
        return unit, proof(unit)

    def revise(self, n, unit, notes=None):
        self.calls.append(("revise", n, sorted(notes or {})))
        if notes is None:
            return unit, {}, proof(unit)
        revised = deepcopy(unit)
        items = ar.unit_items(n, revised)
        for k in notes:
            self.count += 1
            items[k]["why"] += f" 고침 {self.count}."
        return revised, {k: "고침" for k in notes}, proof(revised)

    def review(self, n, unit):
        r = self.rounds[("review", n)] = self.rounds.get(("review", n), -1) + 1
        found = self.holds(n, r, unit)
        record = ballots(ar.unit_keys(n))
        record["votes"][2]["result"]["checks"].update(found)
        return record, dict(found)

    def recheck(self, n, unit, notes):
        r = self.rounds[("recheck", n)] = self.rounds.get(("recheck", n), -1) + 1
        found = self.rechecks(n, r, notes)
        vote = one_vote("checks", {k: found.get(k, "pass") for k in notes})
        return vote, dict(found)

    def cross(self, units):
        r = self.rounds["cross"] = self.rounds.get("cross", -1) + 1
        found = self.crosses(r, units)
        return one_vote("holds", dict(found)), dict(found)


def settle(folder, state, secret):
    """What the supervisor does when the worker exits cleanly."""
    run = folder/state["run"]
    if (run/"result.json").is_file():
        ar.save(folder, state, secret, stage="awaiting", digest=ar.validate_result(folder, state, secret))
    else:
        ar.save(folder, state, secret, **ar.READ(run/"progress.json", secret))
    return ar.read_state(folder, secret)


class Gates(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        studio = Path(tmp.name)
        for target in (patch.multiple(ar, STUDIO=studio, ROOT=studio/"jobs"),
                       patch.object(ar.subprocess,"Popen")):
            target.start()
            self.addCleanup(target.stop)
        self.owner, self.other = "a"*64, "b"*64
        job = ar.request(self.owner,dict(action="create",spec=SPEC))
        self.folder = ar.ROOT/job["id"]
        self.secret = ar.key()
        self.state = ar.read_state(self.folder,self.secret)
        self.run = self.state["run"]

    def call(self, action, actor=None, **params):
        return ar.request(actor or self.owner,dict(action=action,id=self.folder.name,**params))

    def test_order_and_resume(self):
        self.assertEqual(self.call("create",spec=SPEC)["id"],self.folder.name)
        with self.assertRaises(ValueError):
            self.call("pause",self.other)
        self.call("pause")
        ar.supervise(self.folder,self.run)
        self.assertEqual(self.call("status")["stage"],"paused")
        self.call("resume")
        self.assertNotEqual(ar.read_state(self.folder,self.secret)["run"],self.run)

    def test_roles_follow_pipeline(self):
        stages = [r["stage"] for r in self.call("status")["roles"]]
        self.assertEqual(stages[:3], ["plan", "writing", "self"])
        self.assertIn("cross", stages)
        legacy = {k: v for k, v in self.state.items() if k != "pipeline"}
        ar.save(self.folder, legacy, self.secret)
        self.assertEqual(self.call("status")["roles"], ar.ROLES)              # earlier orders keep their text

    def test_overlap(self):
        self.call("pause")
        ar.supervise(self.folder,self.run)
        self.call("create",spec={**SPEC,"count":2})
        self.assertIn("error",self.call("resume"))

    def test_stale_and_limit(self):
        ar.save(self.folder,self.state,self.secret,heartbeat=0)
        self.assertEqual(self.call("status")["stage"],"paused")
        ar.save(self.folder,self.state,self.secret,stage="queued",elapsed=self.state["limit"])
        ar.supervise(self.folder,self.run)
        self.assertEqual(self.call("status")["stage"],"partial")             # unit-wise orders keep confirmed units
        legacy = {k: v for k, v in ar.read_state(self.folder,self.secret).items() if k != "pipeline"}
        ar.save(self.folder,legacy,self.secret,stage="queued")             # an order made before phase 3
        ar.supervise(self.folder,self.run)
        self.assertEqual(self.call("status")["stage"],"blocked")

    def test_missing(self):
        units=fake_generate(SPEC,None,None,lambda p:None)
        del units[0]["b"]
        with self.assertRaises(ValueError):
            ar.inspect(SPEC,units)
        record=ballots()
        del record["votes"][0]["result"]["1-A"]
        with self.assertRaises(ValueError):
            ar.check_votes(record,list(SLOTS))

    def test_repeated_hold_ends_partial_and_rework_remakes_only_that_unit(self):
        engine = FakeEngine(SPEC, holds=lambda n, r, u: {"1-A": "hold: [major] test"})
        ar.produce(self.folder,self.run,self.secret,engine,fake_render)
        state = settle(self.folder, self.state, self.secret)
        self.assertEqual((state["stage"], state["attempt"]), ("partial", 2))
        self.assertFalse((self.folder/self.run/"result.json").exists())
        shown = self.call("status")
        self.assertTrue(shown["canRework"])
        self.assertEqual([u["status"] for u in shown["units"]], ["unconfirmed"])
        self.assertEqual(shown["metrics"]["units"]["unconfirmed"], [1])
        for action, actor in (("accept", self.other), ("rework", self.other)):   # no edition; owner remakes
            with self.assertRaises(ValueError):
                self.call(action, actor)
        self.call("rework")
        state = ar.read_state(self.folder, self.secret)
        self.assertEqual((state["stage"], state["reworks"]), ("queued", 1))
        written = len(ar.steps_of(self.folder, 1, self.secret))
        healed = FakeEngine(SPEC, holds=lambda n, r, u: {})
        ar.produce(self.folder, state["run"], self.secret, healed, fake_render)
        kinds = [s["kind"] for s in ar.steps_of(self.folder, 1, self.secret)]
        self.assertEqual(kinds[written], "rework")                         # earlier steps replayed, not redone
        self.assertEqual(healed.calls, [("write", 1, ["1-A"])])
        self.assertEqual(settle(self.folder, state, self.secret)["stage"], "awaiting")

    def test_wrong_key_repair_and_tamper(self):
        def shape(data):
            if len(data["tasks"]) == 4:
                data["tasks"]["1-A"]["evidence"] = 2
            return data
        engine = FakeEngine(SPEC, shape=shape)
        original = ar.inspect
        def broken(spec, units, prior=(), legacy=False, cues=False):  # first draft quotes a wrong key
            found = original(spec, units, prior, legacy, cues)
            if engine.count == 1:
                found["1-A"] = "정답 기호와 제목을 대조하고 본문의 근거 문장 전체를 정확히 인용하세요."
            return found
        with patch.object(ar, "inspect", broken):
            ar.produce(self.folder,self.run,self.secret,engine,fake_render)
        self.assertEqual([c for c in engine.calls if c[0]=="write"], [("write",1,[]),("write",1,["1-A"])])
        fingerprint=ar.validate_result(self.folder,self.state,self.secret)
        ar.save(self.folder,self.state,self.secret,stage="awaiting",digest=fingerprint)
        self.assertIn("error",self.call("accept"))
        # 2.5: the AI-reviewed edition opens for internal download before any human accept.
        self.assertIn("sha256",self.call("download",file="student.pdf"))
        self.assertEqual(self.call("accept",self.other)["stage"],"done")
        self.assertIn("sha256",self.call("download",file="student.pdf"))
        (self.folder/self.run/"files"/"teacher.pdf").write_bytes(b"changed")
        with self.assertRaises(ValueError):
            self.call("download",file="student.pdf")


if __name__=="__main__":
    unittest.main()
