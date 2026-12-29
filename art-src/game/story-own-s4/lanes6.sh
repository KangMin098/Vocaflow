#!/bin/bash
# story-own-s4/lanes6.sh — 남은 쪽을 책 열두 권 여섯 줄로 이어 그린다(있는 쪽은 건너뜀) → 끝나면 post.sh 가 검사·판정
cd "$(dirname "$0")"
ALL="own4-b-1 own4-b-3 own4-c-1 own4-c-3 own4-b-2 own4-c-2 own4-d-1 own4-d-2 own4-d-3 own4-a-1 own4-a-2 own4-a-3"
i=0; for u in $ALL; do L[$((i%6))]+="$u,"; i=$((i+1)); done
for k in 0 1 2 3 4 5; do ( python -X utf8 gen.py "${L[$k]%,}" >> lane6-$k.log 2>&1 ) & done
wait; echo DONE > lanes6.done
