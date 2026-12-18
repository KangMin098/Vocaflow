import base64
import json
import runpy
import tempfile
import unittest
from pathlib import Path

module = runpy.run_path(str(Path(__file__).with_name('full-listening-crosscheck.py')))
classify = module['classify']
build = module['build']
sha = module['sha']


class Crosscheck(unittest.TestCase):
    def test_gaps_do_not_match_adjacent_word(self):
        self.assertEqual(classify('go home', 'go now home', 'go away'), '다른 위치에서 차이')
        self.assertEqual(classify('go home', 'go now home', 'go back home'), '같은 위치에서 차이')

    def test_lexical_overlap(self):
        self.assertEqual(classify('No, ten bags.', 'no bags', 'no two bags'), '핵심 단어에서 공통 차이')
        self.assertEqual(classify('Say it', 'say', 'say IT!'), '두 번째 인식에서 일치')
        with self.assertRaises(ValueError):
            classify('say it', 'Say it!', 'no')

    def test_bindings(self):
        with tempfile.TemporaryDirectory() as d:
            root = Path(d)
            folder = root / '01-012345abcdef'
            folder.mkdir()
            audio = b'test clip'
            doc = b'<audio src="data:audio/mpeg;base64,' + base64.b64encode(audio) + b'">'
            page = folder / 'teacher.html'
            page.write_bytes(doc)
            row = dict(edition=folder.name, task='unit 1', book=1, script='one dog', script_sha256=sha(b'one dog'),
                       mp3_sha256=sha(audio), pcm_sha256=sha(b'pcm'))
            book = dict(book=1, html_sha256={'teacher.html':sha(doc)})
            (root/'voice-evidence.json').write_text(json.dumps(dict(books=[book],rows=[row])))
            primary = dict(summary={'modelSHA256':sha(b'1')}, rows=[dict(row, decoded='a dog', screen='review')])
            (root/'transcripts.json').write_text(json.dumps(primary))
            extra = root / 'extra.json'
            e = dict(mp3=sha(audio), pcm=sha(b'pcm'), decoded='<script>dog')
            def check(rows, model=sha(b'2')):
                extra.write_text(json.dumps(dict(modelSHA256=model, rows=rows)))
                return build(root, extra)
            html, counts = check([e])
            self.assertEqual(sum(counts.values()), 1)
            self.assertNotIn('<script>', html)
            for samples in ([],[e,e],[dict(e,pcm='changed')],[dict(e,mp3='changed')]):
                with self.assertRaises(ValueError):
                    check(samples)
            with self.assertRaises(ValueError):
                check([e], sha(b'1'))
            page.write_bytes(b'changed')
            with self.assertRaises(ValueError):
                check([e])


if __name__ == '__main__':
    unittest.main()
