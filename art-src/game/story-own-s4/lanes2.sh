#!/bin/bash
# story-own-s4/lanes2.sh — 뒤쪽 책(d-1~3)을 따로 세 줄 더 돌려 앞당긴다(이미 있는 쪽은 건너뜀)
cd "$(dirname "$0")"
for b in own4-d-1 own4-d-2 own4-d-3; do ( python -X utf8 gen.py $b >> lane-$b.log 2>&1 ) & done
wait; echo DONE > lanes2.done
