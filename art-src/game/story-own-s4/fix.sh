#!/bin/bash
# story-own-s4/fix.sh — 판정 t1 탈락 쪽(+깨진 파일)을 한 번 고쳐(여섯 줄) → 자동 검사 → 판정 t2 → webp
cd "$(dirname "$0")"
S="own4-a-1 own4-a-2 own4-a-3 own4-b-1 own4-b-2 own4-b-3 own4-c-1 own4-c-2 own4-c-3 own4-d-1 own4-d-2 own4-d-3"
i=0; for u in $S; do L[$((i%6))]+="$u,"; i=$((i+1)); done
for k in 0 1 2 3 4 5; do ( python -X utf8 gen.py "${L[$k]%,}" 2>&1 | grep -v -i deprec ) & done; wait
python -X utf8 check.py ${S// /,} | head -30
for b in $S; do node judge.mjs $b 2 2>&1 | grep -v -i "deprec\|trace-dep" > /dev/null; done
python -X utf8 mkwebp.py
echo FIXEND
