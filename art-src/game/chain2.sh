#!/bin/bash
# 마무리 줄: 섬 3 고침 시트 16 → 섬 2 train 다시 → 섬 6 press 다시. 그림 가져오기가 섞이지 않게 한 줄로.
cd "$(dirname "$0")"
( cd words-isl3b; echo "== fix sheet 16" >> run.log
  node gen.mjs 16 2>&1 | grep -v -i "deprec\|trace-dep" | tail -1 >> run.log
  python -X utf8 cut.py 16 2>&1 | grep -v " OK$" >> run.log
  node judge.mjs 16 2>&1 | grep -v -i "deprec\|trace-dep" >> run.log; echo FIXDONE >> run.log )
( cd words-isl2-large
  node gen.mjs train --try 2 2>&1 | grep -v -i "deprec\|trace-dep" >> run.log
  python -X utf8 post.py train 2 >> run.log 2>&1 )
( cd words-isl6b
  node gen.mjs 1 --try 2 2>&1 | grep -v -i "deprec\|trace-dep" | tail -1 >> run.log
  python -X utf8 cut.py 1 2 >> run.log 2>&1
  node judge.mjs 1 2 2>&1 | grep -v -i "deprec\|trace-dep" >> run.log; echo FIX2DONE >> run.log )
echo ALLDONE > chain2.done
