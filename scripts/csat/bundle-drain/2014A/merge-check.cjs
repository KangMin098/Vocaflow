// scripts/csat/bundle-drain/2014A/merge-check.cjs — 현재 items/2014A.json + stage.json 을 merged.check.json(임시 · 커밋 안 함)으로 합친다
const fs = require('fs')
const path = require('path')
const cur = JSON.parse(fs.readFileSync(path.join(__dirname, '../../../../apps/web/src/lib/csat/items/2014A.json'), 'utf8'))
const st = JSON.parse(fs.readFileSync(path.join(__dirname, 'stage.json'), 'utf8'))
fs.writeFileSync(path.join(__dirname, 'merged.check.json'), JSON.stringify({ ...cur, items: { ...cur.items, ...st.items } }, null, 1))
