"""Isolated tests of ordering and gates. No CLI, account or live files."""
import hashlib
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
from uuid import uuid4

import auto_reading as ar
from auto_author import _compose
from test_auto_author import SPEC, SLOTS, fixture


def fake_generate(spec, previous, issues, on_proof):
    units = _compose(spec, fixture(), None, ["1"], SLOTS)
    on_proof(proof(units))
    return units


def proof(units):
    return dict(engine="codex", exit=0, units_sha256=ar.digest(units),
                prompt_sha256="0"*64, stdout_sha256="1"*64, response_sha256="2"*64)


def ballots():
    votes = [dict(session=str(uuid4()), models=["claude-test"], promptHash="0"*64,
                  result=dict.fromkeys(SLOTS,"test")) for _ in range(3)]
    votes[2]["result"] = dict(checks=dict.fromkeys(SLOTS,"pass"))
    return dict(ids=list(SLOTS), votes=votes)


def fake_render(spec, units, folder):
    for name in ar.FILES:
        (folder/name).write_bytes(b"fixture")
    return dict.fromkeys(ar.FILES,hashlib.sha256(b"fixture").hexdigest())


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

    def test_overlap(self):
        self.call("pause")
        ar.supervise(self.folder,self.run)
        self.call("create",spec={**SPEC,"count":2})
        self.assertIn("error",self.call("resume"))

    def test_stale_and_limit(self):
        ar.save(self.folder,self.state,self.secret,heartbeat=0)
        self.assertEqual(self.call("status")["stage"],"paused")
        ar.save(self.folder,self.state,self.secret,stage="queued",elapsed=ar.LIMIT)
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

    def test_repeated_hold(self):
        def generate(spec,previous,issues,on_proof):
            u=fake_generate(spec,None,None,lambda p:None)
            if previous:
                u[0]["a"]["why"]=previous[0]["a"]["why"]+"!"
            on_proof(proof(u))
            return u
        def hold(*args):
            v=ballots()
            v["votes"][2]["result"]["checks"]["1-A"]="hold: test"
            return v,{"1-A":"hold: test"}
        ar.produce(self.folder,self.run,self.secret,generate,None,hold)
        info=ar.READ(self.folder/self.run/"progress.json",self.secret)
        self.assertEqual((info["stage"],info["attempt"]),("blocked",2))
        self.assertFalse((self.folder/self.run/"result.json").exists())

    def test_wrong_key_repair_and_tamper(self):
        calls=[]
        def generate(spec,previous,issues,on_proof):
            calls.append(issues)
            u=fake_generate(spec,None,None,lambda p:None)
            if not previous:
                u[0]["a"]["answer"]="A · invalid"
            on_proof(proof(u))
            return u
        ar.produce(self.folder,self.run,self.secret,generate,fake_render,lambda *a:(ballots(),{}))
        self.assertEqual([list(i or {}) for i in calls],[[],["1-A"]])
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
