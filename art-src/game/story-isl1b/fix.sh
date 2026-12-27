#!/bin/bash
# 두 번 연속 탈락한 24쪽을 한 번만 고쳐 다시 그린다 → 자동 검사 → 영향 편 판정(t3)
cd "$(dirname "$0")"
S=$(python -X utf8 -c "import json;print(','.join(json.load(open('fixes.json',encoding='utf8'))))")
python -X utf8 gen-story.py $S 2>&1 | grep -v -i deprec | grep -v "^ok"
python -X utf8 check.py $S | head -12
for s in ${S//,/ }; do node judge.mjs $s 3 2>&1 | grep -v -i "deprec\|trace-dep" > /dev/null; done
echo FIXEND
