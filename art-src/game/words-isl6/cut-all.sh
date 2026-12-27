#!/bin/bash
# usage: cut-all.sh S01 S02 ... — 시트를 오리고 접촉 시트(_out/mSxx.png) 만든다
cd "$(dirname "$0")"
for n in "$@"; do
  W=$(python -c "import json;print(','.join(json.load(open('cells.json'))['$n']))")
  python -I ../words-isl4/cut_png.py raw-png/$n.png "$W" _out | tr -d '\r'
  python -I ../words-isl4/_montage.py _out/pics "$(echo $W | sed 's/,-//g')" _out/m$n.png
done
