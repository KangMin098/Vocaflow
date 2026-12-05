#!/bin/sh
# scripts/csat/bundle-drain/2019/check.sh — stage.json 을 현재 items/2019.json 과 합친 임시본으로 item-check (merged.check.json 은 커밋하지 않는다)
cd /d/workspace/Vocaflow-csat-bundle-samples/scripts/csat/bundle-drain/2019 && node build.cjs && node merge-check.cjs && cd ../../../../apps/web && npx tsx scripts/csat-lecture/item-check.mts --file ../../scripts/csat/bundle-drain/2019/merged.check.json --source ../../scripts/csat/bundle-drain/2019/input.json "$@" | sed 's# / #\n      #g' | grep -v "화법 하한\|화법 경고"
