#!/bin/bash
cd "$(dirname "$0")"
for d in unit-fit6-*; do u=${d#unit-fit6-}; node rencmp.mjs $u 2>&1 | grep -v -i "deprec\|trace-dep" >> rencmp.log; done
echo RCEND >> rencmp.log
