#!/bin/bash
# words-isl3b/run.sh <첫 시트> <끝 시트> — 시트마다 그리기 → 자르기·자동 검사 → 다른 모델 판정. 결과는 run.log
cd "$(dirname "$0")"
for i in $(seq $1 $2); do
  echo "== sheet $i" >> run.log
  node gen.mjs $i 2>&1 | grep -v -i "deprec\|trace-dep" | tail -1 >> run.log
  python cut.py $i 2>&1 | grep -v " OK$" >> run.log
  node judge.mjs $i 2>&1 | grep -v -i "deprec\|trace-dep" | grep -v " PASS$" >> run.log
done
echo DONE >> run.log
