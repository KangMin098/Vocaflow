// scripts/csat/bundle-drain/M2506/tk.mts — 유형 한 줄 보기(작업용)
import { TAKEAWAYS } from '../../../../apps/web/src/lib/csat/takeaway'
const ts=['R-PURPOSE','R-MOOD','R-CLAIM','R-IMPLY','R-GIST','R-TOPIC','R-TITLE','R-CHART','R-FACT','R-NOTICE','R-GRAMMAR','R-VOCAB','R-BLANK','R-IRRELEVANT','R-ORDER','R-INSERT','R-SUMMARY','X-TITLE','X-VOCAB','X-ORDER','X-REFER','X-FACT']
console.log(JSON.stringify(Object.fromEntries(ts.map(t=>[t,TAKEAWAYS[t]?.line]))))
if (process.argv.includes('--all')) for (const t of ts) console.error(t, '| core:', TAKEAWAYS[t]?.core, '| method:', TAKEAWAYS[t]?.method)
