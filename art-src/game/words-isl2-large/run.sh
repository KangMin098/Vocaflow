#!/bin/bash
# words-isl2-large/run.sh — isl3b 줄이 끝난 뒤(둘이 겹치면 그림 가져오기가 섞인다) 29낱말을 그리고 자르고 판정한다. 결과 run.log
cd "$(dirname "$0")"
until grep -q DONE ../words-isl3b/run.log 2>/dev/null; do sleep 20; done
W=$(cut -d"|" -f1 words.txt | tr "\n" " ")
for w in $W; do node gen.mjs $w 2>&1 | grep -v -i "deprec\|trace-dep" >> run.log; done
python post.py $(echo $W | tr " " ",") >> run.log 2>&1
set -- $W; n=0
while [ $# -gt 0 ]; do
  G=("${@:1:9}"); shift $(( $# < 9 ? $# : 9 )); n=$((n+1))
  node judge.mjs $(IFS=,; echo "${G[*]}") g$n 2>&1 | grep -v -i "deprec\|trace-dep" >> run.log
done
echo DONE >> run.log
