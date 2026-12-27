#!/bin/bash
# story-isl1b/fix3.sh — 첫 판정에서 떨어지고 고치지 않은 37쪽을 한 번 고쳐 → 자동 검사 → 영향 편 판정(t4)
cd "$(dirname "$0")"
S=$(python -X utf8 -c "import json;print(','.join(json.load(open('fixes2.json',encoding='utf8'))))")
python -X utf8 gen-story.py $S 2>&1 | grep -v -i deprec | grep -v "^ok"
python -X utf8 check.py $S | head -12
for s in ${S//,/ }; do node judge.mjs $s 4 2>&1 | grep -v -i "deprec\|trace-dep" > /dev/null; done
echo FIX3END
