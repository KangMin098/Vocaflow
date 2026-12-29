#!/bin/bash
cd "$(dirname "$0")"
U=$(python -X utf8 -c "import json;d=json.load(open('manifest.json'));print(' '.join(sorted({k.split('/')[0].replace('unit-fit6-','') for k in d})))")
for k in 0 1 2; do ( i=0; for u in $U; do [ $((i%3)) = $k ] && node drift.mjs $u 2>&1 | grep -v -i deprec | tail -1; i=$((i+1)); done ) & done; wait; echo DRIFTEND
