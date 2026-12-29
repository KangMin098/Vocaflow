#!/bin/bash
# story-isl6/fix.sh — 떨어진 쪽을 한 번 고쳐(세 줄) → 자동 검사 → 판정 t2. 기록 fix.log
cd "$(dirname "$0")"
S=$(tail -1 fixlist.txt),i6-l30-u6
i=0; for u in ${S//,/ }; do L[$((i%3))]+="$u,"; i=$((i+1)); done
for k in 0 1 2; do ( python -X utf8 gen-story.py "${L[$k]%,}" 2>&1 | grep -v -i deprec ) & done; wait
python -X utf8 check.py $(ls -d unit-fit6-* | tr '\n' ',' | sed 's/,$//') | head -20
for u in ${S//,/ }; do node judge.mjs $u 2 2>&1 | grep -v -i "deprec\|trace-dep" > /dev/null; done
echo FIXEND
