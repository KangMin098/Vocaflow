#!/bin/bash
cd "$(dirname "$0")"
for s in l15-u1 l15-u2 l15-u3 l15-u5; do timeout 600 node judge.mjs $s 3 2>&1 | grep -v -i "deprec\|trace-dep" > /dev/null; done
echo J3END
