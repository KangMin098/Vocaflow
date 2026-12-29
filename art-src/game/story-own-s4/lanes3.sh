#!/bin/bash
# story-own-s4/lanes3.sh — 한 쪽씩 느려져 가운데 책(b-3,c-1,c-3)을 따로 세 줄 더 돌린다(이미 있는 쪽은 건너뜀)
cd "$(dirname "$0")"
for b in own4-b-3 own4-c-1 own4-c-3; do ( python -X utf8 gen.py $b >> lane-$b.log 2>&1 ) & done
wait; echo DONE > lanes3.done
