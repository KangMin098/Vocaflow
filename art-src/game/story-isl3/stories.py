# art-src/game/story-isl3/stories.py — 섬 3 유닛 맞춤 이야기 27편의 쪽 문장(통합 가지 unit-fit3-passed-*.json 읽기만)
import json,sys
D='D:/workspace/projects/vocaflow/worktrees/Vocaflow-play-integration/scripts/play/own-stories/'
def load():
    st={}
    for f in ['unit-fit3-passed-20261224.json','unit-fit3-passed-r13-20261224.json']:
        for s in json.load(open(D+f,encoding='utf8'))['stories']: st[s['id']]=s
    return dict(sorted(st.items()))
if __name__=='__main__':
    sys.stdout.reconfigure(encoding='utf8')
    for i,s in load().items(): print(i,len(s['pages']),'|',s['title'])
