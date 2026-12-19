#!/usr/bin/env bash
# scripts/play/curation/runs/20261219-fill/process.sh
# 2026-12-19 승인 (A) — 묶음 asb-a·asb-b·gdl·lr commit.json 의 book_id 를 reprocess-book --commit 으로 처리(6초 간격 직렬).
# 429·rate limit·5xx 가 보이면 그 출처만 멈추고 기록한다(우회 없음 — 프록시·IP·쿠키 금지). 결과 → 각 묶음 process.log
cd "$(dirname "$0")/../../../../.." || exit 1
declare -A STOPPED
for x in asb-a asb-b gdl lr; do
  dir=scripts/lcp/sourcing/runs/20261219-play-fill-$x
  src=$x; [ "${x:0:3}" = asb ] && src=asb
  for id in $(node -e 'for (const b of require("./'"$dir"'/commit.json").books) console.log(b.book_id)'); do
    if [ -n "${STOPPED[$src]}" ]; then echo "$id SKIP source_stopped(${STOPPED[$src]})" >> "$dir/process.log"; continue; fi
    full=$(pnpm exec tsx --env-file=apps/web/.env.local scripts/lcp/reprocess-book.mjs "$id" --commit 2>&1)
    out=$(echo "$full" | tail -2 | tr '\n' ' ')
    if echo "$full" | grep -qiE '\b429\b|too many requests|rate.?limit|\b50[234]\b'; then
      STOPPED[$src]=rate_limit_or_5xx
      echo "$id STOP ${out:0:200}" >> "$dir/process.log"
      continue
    fi
    if echo "$out" | grep -q '"status":"ready"'; then st=OK; else st=FAIL; fi
    echo "$id $st ${out:0:200}" >> "$dir/process.log"
    sleep 6
  done
done
echo done
