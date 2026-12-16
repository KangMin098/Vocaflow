#!/usr/bin/env bash
# scripts/lcp/sourcing/runs/20261217-play500-gdl-a/process.sh
# 묶음 a~d commit.json 의 book_id 를 하나씩 reprocess-book --commit (≥5초 간격 · 429 는 물러섬 · 429 3번이면 멈춤)
# 결과는 각 묶음 폴더의 process.log 에 한 줄씩: <book_id> <OK|FAIL|429> <tail>
cd "$(dirname "$0")/../../../../.." || exit 1
blocks=0
for x in a b c d; do
  dir=scripts/lcp/sourcing/runs/20261217-play500-gdl-$x
  [ -f "$dir/commit.json" ] || continue
  for id in $(node -e 'for (const b of require("./'"$dir"'/commit.json").books) console.log(b.book_id)'); do
    grep -q "^$id OK" "$dir/process.log" 2>/dev/null && continue
    out=$(pnpm exec tsx --env-file=apps/web/.env.local scripts/lcp/reprocess-book.mjs "$id" --commit 2>&1)
    rc=$?
    if echo "$out" | grep -q '429'; then
      blocks=$((blocks+1)); echo "$id 429 $(echo "$out" | tail -1)" >> "$dir/process.log"
      [ $blocks -ge 3 ] && { echo "429 x3 — 멈춤"; exit 2; }
      sleep 120; continue
    fi
    if [ $rc -eq 0 ]; then st=OK; else st=FAIL; fi
    echo "$id $st $(echo "$out" | tail -1 | tr -d '\r')" >> "$dir/process.log"
    sleep 6
  done
done
echo done
