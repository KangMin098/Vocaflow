#!/bin/bash
# story-isl6/post.sh — 한 편이 다 그려지면 자동 검사 + 판정(t1). 서른 편이 다 끝나면 DONE. 기록 post.log
cd "$(dirname "$0")"
IDS=$(python -X utf8 -c "
import json;d=json.load(open('D:/workspace/projects/vocaflow/worktrees/Vocaflow-play-integration/docs/vocaflow-2.0/PLAY_PAGE_ART_REQUEST_ISL2-6.json',encoding='utf8'))
print(' '.join('%s:%d'%(x['unit'],x['pages']) for x in d['stories'] if x['island']==6))")
declare -A done
while [ ${#done[@]} -lt 30 ]; do
  for e in $IDS; do u=${e%%:*}; n=${e##*:}
    [ -n "${done[$u]}" ] && continue
    c=$(ls unit-fit6-$u/p[0-9].png unit-fit6-$u/p[0-9][0-9].png 2>/dev/null | wc -l)
    if [ "$c" -ge "$n" ]; then
      python -X utf8 check.py unit-fit6-$u >> post.log 2>&1
      node judge.mjs $u 1 2>&1 | grep -v -i "deprec\|trace-dep" | sed "s/^/$u /" >> post.log
      done[$u]=1
    fi
  done
  sleep 60
done
echo DONE >> post.log
