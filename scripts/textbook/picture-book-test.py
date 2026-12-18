"""Regression checks for the private picture-draft export."""
import hashlib
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from picture_book import render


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

    def test_private_only(self):
        self.snapshot['publication'] = True
        with self.assertRaises(ValueError):
            self.html()


if __name__ == '__main__':
    unittest.main()
