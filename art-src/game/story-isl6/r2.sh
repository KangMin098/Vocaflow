#!/bin/bash
# story-isl6/r2.sh — 새 Ren 참조(머리:몸 1:2.4)로 두 번 탈락 19쪽 + l28-u4 p1 을 한 번 더 그린다(두 줄) → 자동 검사 → 판정 t4
cd "$(dirname "$0")"
export FIXES=fixes-r2.json SUF=r2
S=$(python -X utf8 -c "import json;print(','.join(k[10:] for k in json.load(open('fixes-r2.json',encoding='utf8'))))")
i=0; for u in ${S//,/ }; do L[$((i%2))]+="$u,"; i=$((i+1)); done
for k in 0 1; do ( python -X utf8 gen-story.py "${L[$k]%,}" 2>&1 | grep -v -i deprec ) & done; wait
python -X utf8 check.py $(ls -d unit-fit6-* | tr '\n' ',' | sed 's/,$//') | head -20
for u in ${S//,/ }; do node judge.mjs $u 4 2>&1 | grep -v -i "deprec\|trace-dep" > /dev/null; done
echo R2END
