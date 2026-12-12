#!/bin/sh
cd "$(dirname "$0")" && node merge.cjs && cd ../../../../apps/web && npx tsx scripts/csat-lecture/item-check.mts --file src/lib/csat/items/2022.json --source ../../scripts/csat/bundle-drain/2022/input.json
