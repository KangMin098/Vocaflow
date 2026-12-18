"""Regression checks for the private picture-draft export."""
import hashlib
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from picture_book import render, require_complete
import json


class OfflineBookTest(unittest.TestCase):
    def setUp(self):
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.assets = Path(tmp.name)
        data = b'asset bytes'
        digest = hashlib.sha256(data).hexdigest()
        self.image = self.assets / (digest + '.png')
        self.image.write_bytes(data)
        self.row = dict(status='pass', word='<test>', meaning='뜻', topic='A&B',
                        textReceipt='t', visionReceipt='v', image=digest)
        self.snapshot = dict(publication=False, rights='pending', rows=[self.row])

    def html(self):
        return render(self.snapshot, self.assets, 'a' * 64)

    def test_omits_held_pending_and_missing(self):
        for status in ('hold', 'pending', 'missing'):
            self.snapshot['rows'].append(dict(status=status, word='excluded'))
        page = self.html()
        self.assertNotIn('excluded', page)
        self.assertIn('&lt;test&gt;', page)
        self.assertIn('A&amp;B', page)
        self.assertEqual(1, page.count('src="data:image/png;base64,'))
        self.assertIn('1개 낱말', page)

    def test_rejects_empty_draft(self):
        self.row['status'] = 'hold'
        with self.assertRaises(ValueError):
            self.html()

    def test_rejects_changed_file(self):
        self.image.write_bytes(b'changed')
        with self.assertRaises(ValueError):
            self.html()

    def test_requires_both_receipts(self):
        for key in ('textReceipt', 'visionReceipt'):
            self.snapshot['rows'] = [{**self.row, key: None}]
            with self.assertRaises(ValueError):
                self.html()

    def test_duplicate_initial_or_hold_blocks_complete(self):
        rows = [dict(word=chr(97+i%26)+str(i), topic=str(i//10), status='pass') for i in range(1000)]
        require_complete(dict(rows=rows))
        for changes in (dict(word='  A0  '), dict(status='hold')):
            trial = [rows[0], {**rows[1], **changes}, *rows[2:]]
            with self.assertRaises(ValueError):
                require_complete(dict(rows=trial))
        for r in rows:
            r['word'] = r['word'].replace('z', 'x')
        with self.assertRaises(ValueError):
            require_complete(dict(rows=rows))

    def test_audio_bound_to_word(self):
        raw = b'ID3' + b'x'*1500
        key = hashlib.sha256(self.row['word'].encode()).hexdigest()
        clip = self.assets / ('full-' + key + '.mp3')
        clip.write_bytes(raw)
        (self.assets / 'digests.json').write_text(json.dumps({key: hashlib.sha256(raw).hexdigest()}))
        self.assertIn('data-clip=', render(self.snapshot, self.assets, 'a'*64, self.assets))
        clip.write_bytes(raw + b'x')
        with self.assertRaises(ValueError):
            render(self.snapshot, self.assets, 'a'*64, self.assets)

    def test_private_only(self):
        self.snapshot['publication'] = True
        with self.assertRaises(ValueError):
            self.html()


if __name__ == '__main__':
    unittest.main()
