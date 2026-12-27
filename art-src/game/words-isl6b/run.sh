#!/bin/bash
cd "$(dirname "$0")"
until grep -q DONE ../words-isl2-large/run.log 2>/dev/null; do sleep 20; done
node gen.mjs 1 2>&1 | grep -v -i "deprec\|trace-dep" | tail -1 >> run.log
python cut.py 1 >> run.log 2>&1
node judge.mjs 1 2>&1 | grep -v -i "deprec\|trace-dep" | grep -v " PASS$" >> run.log
echo DONE >> run.log
