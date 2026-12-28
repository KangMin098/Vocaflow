#!/bin/bash
cd "$(dirname "$0")"
for s in $(python -X utf8 -c "import json;print(' '.join(json.load(open('pages.json',encoding='utf8'))))"); do
  node judge.mjs $s 2 2>&1 | grep -v -i "deprec\|trace-dep" > /dev/null
done
echo REJUDGED > rejudge.done
