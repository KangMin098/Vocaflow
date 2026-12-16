#!/usr/bin/env bash
# scripts/lcp/sourcing/runs/20261217-play-s4info-asb/process.sh
# 묶음 asb·gdl·lr·bd commit.json 의 book_id 를 reprocess-book --commit (6초 간격). 결과 → 각 묶음 process.log
cd "$(dirname "$0")/../../../../.." || exit 1
for x in asb gdl lr bd; do
  dir=scripts/lcp/sourcing/runs/20261217-play-s4info-$x
  for id in $(node -e 'for (const b of require("./'"$dir"'/commit.json").books) console.log(b.book_id)'); do
    out=$(pnpm exec tsx --env-file=apps/web/.env.local scripts/lcp/reprocess-book.mjs "$id" --commit 2>&1 | tail -2 | tr '\n' ' ')
    if [ $? -eq 0 ] && ! echo "$out" | grep -qi 'error\|fail'; then st=OK; else st=FAIL; fi
    echo "$id $st ${out:0:200}" >> "$dir/process.log"
    sleep 6
  done
done
