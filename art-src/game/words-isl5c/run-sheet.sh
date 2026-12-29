#!/bin/bash
# usage: run-sheet.sh S01 — Codex CLI 로 시트 한 장(세션 ID 로 그림 집기). 출력 raw-png/S01.png · logs/S01.log
cd "$(dirname "$0")"; mkdir -p raw-png logs
N=$1; REF=${2:-../words-isl3/raw-png/R2.png}
codex exec --skip-git-repo-check -s read-only -i "$REF" - < prompts/$N.txt > logs/$N.log 2>&1
SID=$(grep -m1 "session id" logs/$N.log | awk '{print $3}')
C=$(cygpath -u "${CODEX_HOME:-$USERPROFILE/.codex}")
F=$(ls -t $C/generated_images/$SID/*.png 2>/dev/null | head -1)
if [ -n "$F" ]; then cp "$F" raw-png/$N.png; echo "ok $N $SID" >> logs/done.txt; else echo "fail $N $SID" >> logs/done.txt; fi
