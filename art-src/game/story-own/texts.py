# art-src/game/story-own/texts.py <book_id> — 쪽 글과 그림 설명(판정용)
import sys; sys.stdout.reconfigure(encoding='utf8'); from stories import load
for p in load()[sys.argv[1]]['page_list']: print(p['page'],'|',p['text'],'| refs:',','.join(r.split('/')[-1] for r in p['refs']))
