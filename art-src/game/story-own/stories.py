# art-src/game/story-own/stories.py — 새 책 24권(캐릭터 12 + 단계 4 열둘)의 쪽 설명(통합 가지 PLAY_PAGE_ART_REQUEST_OWN-R35.json 읽기만)
import json,sys
SRC='D:/workspace/projects/vocaflow/worktrees/Vocaflow-play-method-admin/docs/vocaflow-2.0/PLAY_PAGE_ART_REQUEST_OWN-R35.json'
def raw(): return json.load(open(SRC,encoding='utf8'))
def load():
    d=raw(); return {b['id']:b for b in d['books']}
def heroes(): return raw()['heroes']
if __name__=='__main__':
    sys.stdout.reconfigure(encoding='utf8')
    for i,b in load().items(): print(i,b['pages'],'|',b['title'])
