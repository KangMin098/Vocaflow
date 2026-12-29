#!/bin/bash
# words-isl3b/retry.sh — 투명 바탕이 아니라 잘리지 않은 시트 3·6·7 을 한 번 더 그린다(시도 2). isl6b 가 끝난 뒤 시작.
cd "$(dirname "$0")"
until grep -q DONE ../words-isl6b/run.log 2>/dev/null; do sleep 20; done
for i in 3 6 7; do
  echo "== retry sheet $i" >> run.log
  node gen.mjs $i --try 2 2>&1 | grep -v -i "deprec\|trace-dep" | tail -1 >> run.log
  python -X utf8 cut.py $i 2 2>&1 | grep -v " OK$" >> run.log
  node judge.mjs $i 2 2>&1 | grep -v -i "deprec\|trace-dep" | grep -v " PASS$" >> run.log
done
echo RETRYDONE >> run.log
