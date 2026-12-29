#!/bin/bash
# story-isl6/lanes.sh — 30편을 세 줄로 나눠 그린다(세션 번호로 그림을 집으므로 겹쳐도 섞이지 않는다). 기록 lane*.log
cd "$(dirname "$0")"
ALL=$(python -X utf8 -c "
import json;d=json.load(open('D:/workspace/projects/vocaflow/worktrees/Vocaflow-play-integration/docs/vocaflow-2.0/PLAY_PAGE_ART_REQUEST_ISL2-6.json',encoding='utf8'))
print(' '.join(x['unit'] for x in d['stories'] if x['island']==6))")
i=0; for u in $ALL; do L[$((i%3))]+="$u,"; i=$((i+1)); done
for k in 0 1 2; do ( python -X utf8 gen-story.py "${L[$k]%,}" >> lane$k.log 2>&1 ) & done
wait; echo DONE > lanes.done
