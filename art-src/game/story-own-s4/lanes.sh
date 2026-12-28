#!/bin/bash
# story-own-s4/lanes.sh — 열두 권을 세 줄로 나눠 그린다 → 기록 lane*.log
cd "$(dirname "$0")"
ALL="own4-a-1 own4-a-2 own4-a-3 own4-b-1 own4-b-2 own4-b-3 own4-c-1 own4-c-2 own4-c-3 own4-d-1 own4-d-2 own4-d-3"
i=0; for u in $ALL; do L[$((i%3))]+="$u,"; i=$((i+1)); done
for k in 0 1 2; do ( python -X utf8 gen.py "${L[$k]%,}" >> lane$k.log 2>&1 ) & done
wait; echo DONE > lanes.done
