# art-src/game/story-isl2/stories.py — 섬 2 유닛 맞춤 이야기 16편의 쪽 문장·메모(통합 가지 unit-fit-passed-20261223.json 읽기만)
import json,sys
SRC='D:/workspace/projects/vocaflow/worktrees/Vocaflow-play-integration/scripts/play/own-stories/unit-fit-passed-20261223.json'
IDS="first-picnic everyday-review animal-homes garden-trip outside-review look-listen night-day snack-party together-review color-room count-picnic family-trip animal-sounds opposite-play island-review colors-race-01".split()
def load():
    st={s['id']:s for s in json.load(open(SRC,encoding='utf8'))['stories']}
    return {i:st['unit-fit-'+i] for i in IDS}
if __name__=='__main__':
    sys.stdout.reconfigure(encoding='utf8')
    for i,s in load().items(): print(i,len(s['pages']),'|',s['title'])
