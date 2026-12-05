#!/bin/sh
# scripts/csat/bundle-drain/fast/check.sh <exam> — items.out.json 을 item-check 로 검사
cd "$(dirname "$0")/../../../../apps/web" && npx tsx scripts/csat-lecture/item-check.mts --file ../../scripts/csat/bundle-drain/fast/$1/items.out.json --source ../../scripts/csat/bundle-drain/fast/$1/input.json
