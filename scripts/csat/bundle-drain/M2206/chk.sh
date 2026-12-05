# scripts/csat/bundle-drain/M2206/chk.sh — 작성본 검사(items.out.json)
cd "$(dirname "$0")" && node build.cjs >/dev/null && cd ../../../../apps/web && npx tsx scripts/csat-lecture/item-check.mts --file ../../scripts/csat/bundle-drain/M2206/items.out.json --source ../../scripts/csat/bundle-drain/M2206/input.json,../../scripts/csat/bundle-drain/fast/M2206/input.json "$@"
