#!/bin/bash
# usage: _codex-sheet.sh <prompt.txt> <ref.png> <out.png>
T0=$(date +%s)
codex exec --skip-git-repo-check -s read-only -i "$2" - < "$1" > "${3%.png}.log" 2>&1
CX="${CODEX_HOME:-$USERPROFILE/.codex}/generated_images"
F=$(find "$CX" -type f \( -name '*.png' \) -mmin -12 2>/dev/null | xargs -r ls -t | head -1)
[ -n "$F" ] && cp "$F" "$3" && echo "saved $F" >> "${3%.png}.log"
