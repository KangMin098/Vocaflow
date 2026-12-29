#!/bin/bash
# story-own-s4/post.sh — 한 권이 다 그려지면 자동 검사 + 판정(t1) + webp. 열두 권이 끝나면 DONE. 기록 post.log
cd "$(dirname "$0")"
R=/c/Users/kille/art-archive-world-b/live/story-own-s4
declare -A done
IDS=$(python -X utf8 -c "
import json;d=json.load(open('request.json',encoding='utf8'))
print(' '.join('%s:%d'%(b['id'],b['pages']) for b in d['books'] if b['id'].startswith('own4')))")
while [ ${#done[@]} -lt 12 ]; do
  for e in $IDS; do b=${e%%:*}; n=${e##*:}
    [ -n "${done[$b]}" ] && continue
    c=$(ls $R/$b/p[0-9].png $R/$b/p[0-9][0-9].png 2>/dev/null | wc -l)
    if [ "$c" -ge "$n" ]; then
      python -X utf8 check.py $b >> post.log 2>&1
      node judge.mjs $b 1 2>&1 | grep -v -i "deprec\|trace-dep" | sed "s/^/$b /" >> post.log
      python -X utf8 mkwebp.py $b >> post.log 2>&1
      done[$b]=1
    fi
  done
  sleep 60
done
echo DONE >> post.log
