"""All rows are synthetic and remain in memory. No observations are written."""
import csv
import io
import json
import runpy
import unittest
import tempfile
import hashlib
import os
from pathlib import Path
from uuid import uuid4

here=Path(__file__).resolve().parent
v=runpy.run_path(str(here/"full-trial.py"))
h=lambda x:v["sha"](str(x).encode())

class Trial(unittest.TestCase):
    def setUp(self):
        p=v["EXAMPLE"].copy()
        p.update({k:h(k) for k in p if k.endswith("_sha256")})
        p.update(kind=1,edition_id=str(uuid4()),digest=h(1),source_hash=h(2),source_id=h(3)[:12],
                 source_role="본책",form_x=h(4),form_y=h(5),exposure_seconds=1200,
                 rights_scope="authorized_comparative_learner_use",matched_grade_goal=True,
                 blinded_scoring=True,independent_forms=True,eligible=20,max_points=10,
                 washout_days=7,delay_days=2,roster=[])
        self.book={k:p[k] for k in ("kind","edition_id","digest","student_sha256","task_sha256")}
        self.book.update(review="pass",task="mock",candidates=[])
        self.rows=[]
        for j in range(20):
            uid=str(uuid4())
            cell=sorted(v["CELLS"])[j%4]
            p["roster"].append(dict(learner=uid,cell=cell,block=1+j//4))
            for i in range(2):
                arm,form=cell[i],cell[i+2]
                self.rows.append([uid,i+1,arm,form,2+i*9,1200,p["condition_sha256"],
                                  p["form_"+form.lower()],p["student_sha256" if arm=="A" else "edition_sha256"],
                                  1,1,8 if arm=="A" else 6])
        self.p=p

    def check(self):
        f=io.StringIO()
        f.write(v["FIELDS"]+"\n")
        csv.writer(f).writerows(self.rows)
        f.seek(0)
        return v["summarize"]([self.book],self.p,csv.DictReader(f))

    def test_no_promotion(self):
        r=self.check()
        self.assertEqual(r["paired"],20)
        self.assertNotIn("pairedDeltaPercentagePoints",r)
        self.assertIsNone(r["marketWin"])
        self.assertFalse(r["claimAuthorized"])
        self.assertNotIn(self.rows[0][0],json.dumps(r))

    def test_descriptive_statistics_without_authorization(self):
        self.p["mode"]="observed"
        report=self.check()
        self.assertEqual(report["firstPeriodDeltaPercentagePoints"],20)
        self.assertEqual(report["betweenBlockSDPercentagePoints"],0)
        self.assertEqual(report["blockCount"],5)
        self.assertFalse(report["claimAuthorized"])
        self.assertIsNone(report["marketWin"])
        self.rows[0][-1]=0
        self.assertGreater(self.check()["betweenBlockSDPercentagePoints"],0)

    def test_fail_closed(self):
        for key,value in [("digest",h(9)),("student_sha256",h(8)),("source_role","미리보기"),("rights_scope","pending"),
                          ("eligible",22),("form_y",h(4)),("mode","fake"),("email","x"),
                          ("task_sha256",h(10)),("scoring_sha256",""),("matched_grade_goal",False)]:
            with self.subTest(key=key):
                old=self.p.copy()
                self.p[key]=value
                with self.assertRaises(ValueError):self.check()
                self.p=old
        for col,value in [(0,"name"),(1,3),(2,"B"),(3,"Y"),(4,3),(5,1000),(6,h(88)),
                          (7,h(88)),(8,h(88)),(9,0),(10,0),(11,11),(11,"NaN")]:
            with self.subTest(col=col):
                old=self.rows[0][col]
                self.rows[0][col]=value
                with self.assertRaises(ValueError):self.check()
                self.rows[0][col]=old

    def test_selection(self):
        self.rows.append(self.rows[0])
        with self.assertRaises(ValueError):self.check()
        self.rows.pop()
        self.rows.pop()
        with self.assertRaises(ValueError):self.check()
        self.p["roster"][1]["cell"]=self.p["roster"][0]["cell"]
        with self.assertRaisesRegex(ValueError,"imbalance"):self.check()

    def test_scoring_order(self):
        for cell in v["CELLS"]:
            x=[80,60] if cell[0]=="A" else [60,80]
            self.assertEqual(v["paired_delta"](cell,x),20)
            self.assertEqual(v["paired_delta"](cell,x[::-1]),-20)

    def test_duplicate_person(self):
        self.p["roster"][1]["learner"]=self.p["roster"][0]["learner"]
        with self.assertRaisesRegex(ValueError,"duplicated learner"):self.check()

    def test_distinct_arms_and_assessments(self):
        for key in ("edition_sha256","form_x","form_y"):
            with self.subTest(key=key):
                original=self.p[key]
                self.p[key]=self.p["student_sha256"]
                with self.assertRaisesRegex(ValueError,"form reuse"):self.check()
                self.p[key]=original

    def test_separate_private_edition(self):
        self.book.update(kind=11,review="text_visual_only",edition_id="picture-"+h(727))
        self.p["kind"]=11
        with self.assertRaisesRegex(ValueError,"edition or task"):self.check()
        self.p["edition_id"]=self.book["edition_id"]
        report=self.check()
        self.assertEqual(report["edition_id"],self.p["edition_id"])
        self.assertEqual(report["status"],"SYNTHETIC_ONLY")
        self.p["mode"]="observed"
        with self.assertRaisesRegex(ValueError,"private draft only"):self.check()

    def test_evidence_preflight(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp)
            manifest=root/"manifest.json"
            mapping={}
            for key in v["EVIDENCE_KEYS"]:
                name="private-"+key
                content=("fixture-"+key).encode()
                (root/name).write_bytes(content)
                self.p[key]=hashlib.new("sha1" if key=="source_hash" else "sha256",content).hexdigest()
                mapping[key]=name
            def check():
                manifest.write_text(json.dumps(mapping),"utf8")
                return v["evidence_summary"](self.p,manifest)
            report=check()
            self.assertTrue(report["allMatched"])
            self.assertFalse(report["rightsApproved"])
            self.assertNotIn("private-",json.dumps(report))
            (root/mapping["form_x"]).write_bytes(b"changed")
            mapping.pop("consent_sha256")
            report=check()
            self.assertFalse(report["allMatched"])
            self.assertEqual(report["missing"],["consent_sha256"])
            self.assertEqual(report["mismatched"],["form_x"])
            for path in ("../other",str(manifest.resolve())):
                mapping["form_x"]=path
                with self.assertRaises(ValueError):check()

    def test_current_catalog(self):
        root=Path(os.environ.get("EVERYEN_TRIAL_FIXTURES",here.parents[1]/"outputs"/"full44"))
        if not root.is_dir():self.skipTest("no local catalog")
        c=v["catalog"](root)
        self.assertEqual(len(c),44)
        self.assertTrue(all(b["task"] for b in c))

if __name__=="__main__":unittest.main()
