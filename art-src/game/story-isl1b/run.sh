#!/bin/bash
# story-isl1b/run.sh — 31편을 편마다 그리기 → 자동 검사 → 판정. 결과 run.log
cd "$(dirname "$0")"
for s in $(python -X utf8 -c "import json;print(' '.join(json.load(open('pages.json',encoding='utf8'))))"); do
  [ -f judge/$s.t1.json ] && continue
  echo "== $s" >> run.log
  python -X utf8 gen-story.py $s 2>&1 | grep -v -i "deprec" | grep -v "^ok" >> run.log
  python -X utf8 check.py $s 2>&1 | tail -n +2 | grep "$s" >> run.log
  node judge.mjs $s 2>&1 | grep -v -i "deprec\|trace-dep" | grep -v " PASS$" >> run.log
  echo "$s done" >> run.log
done
echo ALLDONE >> run.log
