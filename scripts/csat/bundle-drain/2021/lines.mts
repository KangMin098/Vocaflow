// scripts/csat/bundle-drain/2021/lines.mts — takeaway.ts 의 유형 한 줄을 lines.json 으로 옮긴다(작성 도우미 · 읽기 전용)
import fs from 'node:fs'
import { TAKEAWAYS } from '../../../../apps/web/src/lib/csat/takeaway'
fs.writeFileSync(new URL('./lines.json', import.meta.url), JSON.stringify(Object.fromEntries(Object.entries(TAKEAWAYS).map(([k, v]) => [k, (v as { line: string }).line])), null, 1))
