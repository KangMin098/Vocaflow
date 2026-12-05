cd D:/workspace/Vocaflow-csat-bundle-samples/apps/web
S=../../scripts/csat/bundle-drain/gold-a/input.json,../../scripts/csat/bundle-drain/gold/input-b.json,../../scripts/csat/bundle-drain/gold-c/input.json,../../scripts/csat/case-line/item-sample/input.json
for f in 2015 2017 2018 2026 M1809 M2609; do npx tsx scripts/csat-lecture/item-check.mts --file src/lib/csat/items/$f.json --source $S 2>&1 | tail -30; done
