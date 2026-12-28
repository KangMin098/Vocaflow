# art-src/game/story-isl45/stories.py — 섬 4·5 이야기 60편의 쪽 설명(통합 가지 PLAY_PAGE_ART_REQUEST_ISL2-6.json 읽기만)
import json,sys
SRC='D:/workspace/projects/vocaflow/worktrees/Vocaflow-play-integration/docs/vocaflow-2.0/PLAY_PAGE_ART_REQUEST_ISL2-6.json'
def load():
    d=json.load(open(SRC,encoding='utf8'))
    return {s['story_id']:s for s in d['stories'] if s['island'] in (4,5)}
if __name__=='__main__':
    sys.stdout.reconfigure(encoding='utf8')
    for i,s in load().items(): print(i,s['pages'],'|',s['title'])
