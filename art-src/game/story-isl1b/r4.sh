#!/bin/bash
# story-isl1b/r3.sh — 콘텐츠 맞춤 보기(R36)가 짚은 섬 1 어긋난 쪽 7쪽을 한 번 고친다 → 자동 검사 → 판정 t5
cd "$(dirname "$0")"
export FIXES=fixes-r4.json SUF=r4
S=$(python -X utf8 -c "import json;print(','.join(json.load(open('fixes-r4.json'))))")
python -X utf8 gen-story.py $S 2>&1 | grep -v -i deprec | grep -v "^ok"
python -X utf8 check.py $S | head
for s in ${S//,/ }; do node judge.mjs $s 6 2>&1 | grep -v -i "deprec\|trace-dep" > /dev/null; done
python -X utf8 mkwebp.py
echo R4END
