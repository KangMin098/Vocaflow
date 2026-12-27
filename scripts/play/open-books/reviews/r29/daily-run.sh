#!/usr/bin/env bash
# scripts/play/open-books/reviews/r29/daily-run.sh
# 29차 — 한국 17:05 뒤 하루 낭독 run 한 번(대기열 잠금이 겹침을 막는다). 실패(fetch failed)면 TLS 1.2 로 한 번 더.
# 쓰는 곳: main 대기열(queue.json·ledger.json·raw/) · 로그 r29/voice-run-<날>.log. publish·판정·발행은 결과를 보고 따로 한다.
set -u
MAIN=/d/workspace/projects/vocaflow/main
LOGDIR=/d/workspace/projects/vocaflow/worktrees/Vocaflow-play-method-admin/scripts/play/open-books/reviews/r29
DAY=$(date -u -d "+9 hours" +%Y%m%d)
LOG="$LOGDIR/voice-run-$DAY.log"
# 한국 17:05 까지 기다린다(UTC 08:05) — Git Bash 는 TZ=Asia/Seoul 을 무시하므로 UTC+9 를 직접 셈
while :; do
  now=$(date -u -d "+9 hours" +%H%M)
  [ "$now" -ge 1705 ] && break
  sleep 30
done
cd "$MAIN" || exit 2
echo "start $(date -u -d "+9 hours" +%FT%T+09:00)" >> "$LOG"
VOICE_GEN_APPROVED=1 node scripts/kids/voice/queue/cli.mjs run >> "$LOG" 2>&1
rc=$?
echo "exit $rc $(date -u -d "+9 hours" +%FT%T+09:00)" >> "$LOG"
if [ $rc -ne 0 ] && grep -q "fetch failed" "$LOG"; then
  echo "retry tls1.2 $(date -u -d "+9 hours" +%FT%T+09:00)" >> "$LOG"
  VOICE_GEN_APPROVED=1 node --tls-max-v1.2 scripts/kids/voice/queue/cli.mjs run >> "$LOG" 2>&1
  echo "exit $? $(date -u -d "+9 hours" +%FT%T+09:00)" >> "$LOG"
fi
node scripts/kids/voice/queue/cli.mjs status >> "$LOG" 2>&1
grep -v -i "MODULE_TYPELESS\|Reparsing\|trace-warnings\|eliminate this" "$LOG" | tail -6
