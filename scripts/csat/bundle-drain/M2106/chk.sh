#!/bin/sh
cd "$(dirname "$0")" && node build.cjs && cd ../../../../apps/web && npx tsx scripts/csat-lecture/item-check.mts --file ../../scripts/csat/bundle-drain/M2106/merged.check.json --source ../../scripts/csat/bundle-drain/M2106/input.json "$@"
