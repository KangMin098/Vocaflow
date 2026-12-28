#!/bin/bash
# story-isl3b/r2.sh — (1) 맞춤 보기 R36 어긋난 쪽 3쪽 한 번 고침 (2) 1쪽이 없는 8편의 1쪽을 그림 → 검사 → 판정 t3
cd "$(dirname "$0")"
( FIXES=fixes-r2.json SUF=r2 python -X utf8 gen-story.py l15-u1,l15-u4,l15-u5 2>&1 | grep -v -i deprec ) &
( P1=1 python -X utf8 gen-story.py l14-u1,l14-u2,l14-u4,l14-u6 2>&1 | grep -v -i deprec ) &
( P1=1 python -X utf8 gen-story.py l15-u2,l15-u3 2>&1 | grep -v -i deprec ) &
wait
S=l14-u1,l14-u2,l14-u4,l14-u6,l15-u1,l15-u2,l15-u3,l15-u4,l15-u5
python -X utf8 check.py $S | head
for s in ${S//,/ }; do node judge.mjs $s 3 2>&1 | grep -v -i "deprec\|trace-dep" > /dev/null; done
echo R2END
