"""Offline format retry tests. No review requests or production receipts."""
import hashlib
import runpy
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

vote=runpy.run_path(str(Path(__file__).with_name('full-review.py')))['vote']

class RetryTests(unittest.TestCase):
    def check_retry(self,last):
        messages=[]
        replies=iter([{'1-A':'hold:ambiguous'}, {'1-A':'pass','1-B':'pass'},last])
        def simulated(message):
            messages.append(message)
            return dict(promptHash=hashlib.sha256(message.encode()).hexdigest(),result=dict(checks=next(replies)))
        with tempfile.TemporaryDirectory() as d, patch.dict(vote.__globals__,ask=simulated):
            args=(Path(d),bytes(32),'key','test',lambda result:set(result['checks'])=={'1-A','1-B'},['1-A','1-B'])
            verdict=vote(*args)
            self.assertEqual(verdict,vote(*args))
        self.assertEqual(len(messages),3)
        self.assertTrue(all('ambiguous' in m for m in messages[1:]))
        self.assertEqual(verdict['result']['checks'],last)

    def test_keep_hold_after_missing_id_and_cache_replay(self):
        self.check_retry({'1-A':'hold:ambiguous','1-B':'pass'})

    def test_refuse_silent_promotion(self):
        with self.assertRaisesRegex(ValueError,'unexpected shape: key'):
            self.check_retry({'1-A':'pass','1-B':'pass'})

    def test_preserve_challenge_notes_for_final_judge(self):
        prior=[]
        replies=iter([{'1-A':'example','note':'ambiguous question'}, {'1-A':'example'}])
        def simulated(message):
            return dict(promptHash=hashlib.sha256(message.encode()).hexdigest(),result=next(replies))
        with tempfile.TemporaryDirectory() as d, patch.dict(vote.__globals__,ask=simulated):
            vote(Path(d),bytes(32),'challenge','test',lambda r:list(r)==['1-A'],prior=prior)
        self.assertEqual(prior[0]['result']['note'],'ambiguous question')

if __name__=='__main__':
    unittest.main()
