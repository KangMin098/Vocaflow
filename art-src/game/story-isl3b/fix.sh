#!/bin/bash
cd "$(dirname "$0")"
python -X utf8 gen-story.py l15-u1,l15-u4 2>&1 | grep -v -i deprec
python -X utf8 check.py l15-u1,l15-u4 | tail -3
for s in l15-u1 l15-u4; do node judge.mjs $s 2 2>&1 | grep -v -i "deprec\|trace-dep"; done
echo FIXEND
