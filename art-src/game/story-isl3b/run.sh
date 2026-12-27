#!/bin/bash
# story-isl3b/run.sh — chain2(섬 3·2·6 마무리) 뒤에 열 편을 편마다 그리기 → 자동 검사 → 판정. 결과 run.log
cd "$(dirname "$0")"
until [ -f ../chain2.done ]; do sleep 20; done
# 섬 3 고침 시트 16 이 불투명으로 나와 한 번 더(시도 2)
( cd ../words-isl3b; echo "== fix sheet 16 try2" >> run.log
  node gen.mjs 16 --try 2 2>&1 | grep -v -i "deprec\|trace-dep" | tail -1 >> run.log
  python -X utf8 cut.py 16 2 2>&1 | grep -v " OK$" >> run.log
  node judge.mjs 16 2 2>&1 | grep -v -i "deprec\|trace-dep" >> run.log; echo FIX16DONE >> run.log )
for s in l14-u1 l14-u2 l14-u4 l14-u6 l15-u1 l15-u2 l15-u3 l15-u4 l15-u5 l15-u6; do
  echo "== $s" >> run.log
  python -X utf8 gen-story.py $s 2>&1 | grep -v -i "deprec" >> run.log
  python -X utf8 check.py $s >> run.log 2>&1
  node judge.mjs $s 2>&1 | grep -v -i "deprec\|trace-dep" | grep -v " PASS$" >> run.log
  echo "$s done" >> run.log
done
echo STORYDONE >> run.log
