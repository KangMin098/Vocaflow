#!/bin/bash
cd "$(dirname "$0")"
# l15-u4 4·5쪽만 다시(두 번째 판정에서 처음 나온 지적) — 이미 고친 쪽은 r1 이 있어 다시 안 그린다
python -X utf8 gen-story.py l15-u4 2>&1 | grep -v -i deprec
python -X utf8 check.py l15-u1,l15-u4 | tail -3
node judge.mjs l15-u4 3 2>&1 | grep -v -i "deprec\|trace-dep"
echo FIXEND
