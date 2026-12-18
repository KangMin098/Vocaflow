"""Synthetic offline regression tests. Run python full-origin-test.py."""
import json, unittest, tempfile, runpy, subprocess, sys
from pathlib import Path
cli=Path(__file__).with_name('full-origin.py')
mod=runpy.run_path(str(cli));digest=mod['digest'];sha=mod['sha']
def save(path,value):path.write_text(json.dumps(value,ensure_ascii=False),encoding='utf8')

class Origin(unittest.TestCase):
    def setUp(self):
        d=tempfile.TemporaryDirectory()
        self.addCleanup(d.cleanup)
        self.root=Path(d.name)
        self.rid='12345678-1111-4444-8888-123456789abc'
        (self.root/self.rid).mkdir()
        t={'text':'NOT_EXPORTED','prompt':'Q','answer':'Z','why':'W','audio':'audio line','art':'drawing'}
        self.unit={'id':1,'title':'title','teach':'demo','goal':'target','steps':[t,t],'a':t,'b':t,'follow':'later'}
        profile={'id':1};source='source_not_exported'
        self.vd=digest(['full/1',profile,source,[self.unit]])
        self.req=dict(schema='everyen.full/1',transfer='claude-review-only',source=source,profile=profile,id=self.rid,digest=self.vd,units=[self.unit])
        self.volume=self.root/self.rid/'volume.json'
        save(self.volume,self.req)
        save(self.root/'create-1.json',dict(id=self.rid,digest=self.vd,report=dict(id=1,source=source,count=1,activities=4,gaps=['출처·권리 근거 누락'])))
        self.file=self.root/'proof.pdf';self.file.write_bytes(b'synthetic')
        self.link=dict(kind=1,unit=1,volumeDigest=self.vd,unitDigest=digest(self.unit),file='proof.pdf',type='rights',sha256=sha(b'synthetic'))
    def check(self,*links):
        path=None
        if links:
            path=self.root/'evidence.json';save(path,dict(schema='origin-links/1',links=list(links)))
        return mod['export'](self.root,self.root,path,[1])
    def test_absent_and_private(self):
        result=self.check()
        self.assertEqual(result['rightsLinkedUnits'],0)
        self.assertEqual(result['reportedGapBooks'],1)
        raw=json.dumps(result)
        for secret in ('NOT_EXPORTED',self.rid,'source_not_exported','audio line','drawing'):
            self.assertNotIn(secret,raw)
    def test_no_elevation(self):
        result=self.check(self.link)
        self.assertEqual((result['rightsLinkedUnits'],result['sourceLinkedUnits']),(1,0))
        self.assertFalse(any(result['scope'].values()))
        self.assertFalse(result['books'][0]['units'][0]['rightsVerified'])
        self.assertNotEqual(result['manifestDigest'],self.check()['manifestDigest'])
    def test_changed_answer(self):
        self.unit['a']['answer']='another';save(self.volume,self.req)
        with self.assertRaisesRegex(ValueError,'volume_digest_mismatch'):self.check()
    def test_wrong_unit_or_revision(self):
        for change in [dict(unit=2),dict(unitDigest='0'*64),dict(volumeDigest='0'*64),dict(kind=2)]:
            with self.assertRaisesRegex(ValueError,'unmatched_or_stale_evidence'):self.check({**self.link,**change})
    def test_changed_file(self):
        self.file.write_bytes(b'new')
        with self.assertRaisesRegex(ValueError,'evidence_hash_mismatch'):self.check(self.link)
    def test_unsafe_link(self):
        for name in ('../proof.pdf','C:/proof.pdf','//server/proof.pdf','proof.pdf:stream.txt'):
            with self.assertRaisesRegex(ValueError,'invalid_file'):self.check(dict(self.link,file=name))
    def test_duplicate(self):
        with self.assertRaisesRegex(ValueError,'duplicate_evidence'):self.check(self.link,self.link)
    def test_multiple_manifests(self):
        paths=[]
        for kind in ('source','rights'):
            folder=self.root/kind
            folder.mkdir()
            raw=kind.encode()
            (folder/'proof.pdf').write_bytes(raw)
            path=folder/'links.json'
            save(path,dict(schema='origin-links/1',links=[dict(self.link,type=kind,sha256=sha(raw))]))
            paths.append(path)
        result=mod['export'](self.root,self.root,paths,[1])
        self.assertEqual((result['rightsLinkedUnits'],result['sourceLinkedUnits']),(1,1))
        self.assertFalse(any(result['scope'].values()))
        with self.assertRaisesRegex(ValueError,'duplicate_evidence'):
            mod['export'](self.root,self.root,[paths[0],paths[0]],[1])
        (paths[1].parent/'proof.pdf').write_bytes(b'changed')
        with self.assertRaisesRegex(ValueError,'evidence_hash_mismatch'):
            mod['export'](self.root,self.root,paths,[1])
    def test_cli_exclusive_output(self):
        target=self.root/'manifest.json'
        args=[sys.executable,str(cli),'--kind','1','--requests',str(self.root),'--store',str(self.root),'--out',str(target)]
        subprocess.run(args,check=True,capture_output=True)
        before=target.read_bytes()
        self.assertEqual(subprocess.run(args,capture_output=True).returncode,2)
        self.assertEqual(target.read_bytes(),before)
if __name__=='__main__':unittest.main()
