# 검사 — 원천은 이 조와 fast lane 둘 다
cd "$(dirname "$0")/../../../../apps/web" && npx tsx scripts/csat-lecture/item-check.mts --file src/lib/csat/items/M2306.json --source ../../scripts/csat/bundle-drain/M2306/input.json,../../scripts/csat/bundle-drain/fast/M2306/input.json "$@"
