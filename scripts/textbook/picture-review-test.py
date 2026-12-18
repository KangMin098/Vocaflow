"""Offline synthetic event tests. No calls to Claude Code or access to real credentials."""
import json
from pathlib import Path
import runpy
import tempfile
import unittest

api=runpy.run_path(str(Path(__file__).with_name('picture-review.py')))


class ReviewTest(unittest.TestCase):
    def setUp(self):
        td=tempfile.TemporaryDirectory()
        self.addCleanup(td.cleanup)
        self.folder=Path(td.name).resolve()
        self.file=self.folder/'card-1.png'
        self.file.write_bytes(b'bytes')
        self.items={self.file.name:dict(id='test',digest=api['sha'](b'bytes'))}
        self.call=dict(type='tool_use',name='Read',id='1',input={'file_path':str(self.file)})
        self.result=dict(type='tool_result',tool_use_id='1',content=[{'type':'image'}])
        self.end=dict(type='result',session_id='11111111-1111-4111-8111-111111111111',
                      is_error=False,modelUsage={'claude-test':{}},
                      result=json.dumps({'card-1.png':dict(judgment='hold',reason='test')}))

    def parse(self):
        events=[dict(type='assistant',message=dict(content=[self.call])),
                dict(type='user',message=dict(content=[self.result])), self.end]
        return api['decisions'](events,self.folder,self.items)

    def test_hold(self):
        decision=self.parse()['result']['imageChecks']['test']
        self.assertEqual(decision['judgment'],'hold')
        self.assertEqual(decision['image_sha256'],self.items[self.file.name]['digest'])

    def test_unread(self):
        self.result['content']=[{'type':'text'}]
        with self.assertRaises(ValueError):self.parse()

    def test_malformed(self):
        for value in ('{','{}','{"a":1,"a":2}'):
            self.end['result']=value
            with self.assertRaises(ValueError):self.parse()

    def test_wrong_folder(self):
        self.call['input']['file_path']=str(self.folder.parent/self.file.name)
        with self.assertRaises(ValueError):self.parse()

    def test_changed(self):
        self.file.write_bytes(b'after')
        with self.assertRaises(ValueError):self.parse()


if __name__=='__main__':
    unittest.main()
