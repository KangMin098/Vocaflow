# art-src/game/test_review_delivery.py
"""Regression checks for independent-review delivery gates (no production writes)."""
import copy
import importlib.util
from pathlib import Path
import tempfile
import unittest
import json
from PIL import Image

spec = importlib.util.spec_from_file_location('delivery', Path(__file__).with_name('deliver-reviewed-r23.py'))
delivery = importlib.util.module_from_spec(spec)
spec.loader.exec_module(delivery)

class DeliveryGateTest(unittest.TestCase):
    def test_one_pass_cannot_override_other_failure(self):
        batch = {'job': {}, 'reviews': [(Path('a'), {'_meta': {'model':'gpt-6.1-terra'}, 'cards':{'pass_ids':['pic:a']}}), (Path('b'), {'_meta':{'model':'gpt-6.2-sol'},'cards':{'pass_ids':[], 'fail':[{'id':'pic:a'}]}})]}
        self.assertEqual(delivery.pair(batch,'cards','pic:a'),[])
        batch['reviews'][1][1]['cards']={'pass_ids':['pic:a']}
        self.assertEqual(len(delivery.pair(batch,'cards','pic:a')),2)

    def test_duplicate_model_is_not_independent_pair(self):
        rows=[(Path(str(n)), {'_meta':{'model':'gpt-6.2-sol'},'props':[{'id':'prop:book','verdict':'pass'}]}) for n in range(2)]
        self.assertEqual(delivery.pair({'reviews':rows},'props','prop:book'),[])

    def test_missing_full_page_review_blocks_book(self):
        batch={'job':{'books':[{'id':'book','pages':[{'id':'book/p1','full_page_review':True}]}]},'reviews':[(Path(m),{'_meta':{'model':m},'books':[{'id':'book','question_ok':True,'consistent':True,'new_pages':[]}]}) for m in delivery.MODELS]}
        self.assertEqual(delivery.pair(batch,'books','book'),[])
        page={'id':'book/p1','verdict':'pass','checks':{k:True for k in delivery.SEVEN},'admin':{'match':True,'extra':False,'kid_ok':True,'consistent':True,'question_ok':True,'gaze_ok':True}}
        for _,r in batch['reviews']:r['books'][0]['new_pages']=[copy.deepcopy(page)]
        self.assertEqual(len(delivery.pair(batch,'books','book')),2)
        batch['reviews'][0][1]['books'][0]['new_pages'][0]['admin']['extra']=True
        self.assertEqual(delivery.pair(batch,'books','book'),[])

    def test_reviewed_bytes_cannot_change(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/'image.png';p.write_bytes(b'original bytes')
            item={'image':str(p),'image_sha256':delivery.sha(p)}
            delivery.inputs_match({},item)
            p.write_bytes(b'changed bytes')
            with self.assertRaisesRegex(ValueError,'image changed'):delivery.inputs_match({},item)

    def test_defer_is_not_pass_even_if_erroneously_listed(self):
        review={'cards':{'pass_ids':['pic:a'],'defer_ids':['pic:a']}}
        self.assertFalse(delivery.accepted(review,'cards','pic:a'))

    def test_visible_cell_change_is_detected_but_hidden_rgb_is_ignored(self):
        a=Image.new('RGBA',(2,1),(9,8,7,0));b=Image.new('RGBA',(2,1),(0,0,0,0))
        self.assertEqual(delivery.visible_bytes(a),delivery.visible_bytes(b))
        a.putpixel((0,0),(255,255,255,255))
        self.assertNotEqual(delivery.visible_bytes(a),delivery.visible_bytes(b))

    def test_old_review_cannot_accept_a_different_input(self):
        with tempfile.TemporaryDirectory() as d:
            inp=Path(d)/'input.json';rev=Path(d)/'review.json'
            inp.write_text('{}',encoding='utf-8')
            rev.write_text(json.dumps({'_meta':{'model':'gpt-6.1-terra','independent':True,'review_type':'ai_review','input_sha256':'0'*64}}),encoding='utf-8')
            with self.assertRaisesRegex(ValueError,'input/model binding'):delivery.load_batch(inp,[rev],'test')

    def test_old_visual_pass_does_not_override_final_question_failure(self):
        page={'id':'book/p5','verdict':'pass','checks':{k:True for k in delivery.SEVEN},'admin':{'match':True,'extra':False,'kid_ok':True,'consistent':True,'question_ok':False,'gaze_ok':True}}
        self.assertTrue(delivery.visual_page_ok(page))
        self.assertFalse(delivery.full_page_ok(page))
        self.assertFalse(delivery.accepted({'books':[{'id':'book','question_ok':False,'consistent':True,'new_pages':[]}]},'books','book'))

if __name__=='__main__':unittest.main()
