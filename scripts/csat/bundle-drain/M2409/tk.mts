import { TAKEAWAYS } from '../../../../apps/web/src/lib/csat/takeaway'
const types = ['R-PURPOSE','R-MOOD','R-CLAIM','R-IMPLY','R-GIST','R-TOPIC','R-TITLE','R-CHART','R-FACT','R-NOTICE','R-GRAMMAR','R-VOCAB','R-BLANK','R-IRRELEVANT','R-ORDER','R-INSERT','R-SUMMARY','X-TITLE','X-VOCAB','X-ORDER','X-REFER','X-FACT']
const o: Record<string,string> = {}
for (const t of types) o[t] = TAKEAWAYS[t]?.line ?? 'MISSING'
console.log(JSON.stringify(o, null, 1))
