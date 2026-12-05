// scripts/csat/bundle-drain/2024/cores.mts — 유형별 core 를 읽기 전용으로 덤프
import { TAKEAWAYS } from '../../../../apps/web/src/lib/csat/takeaway'
console.log(JSON.stringify(Object.fromEntries(Object.entries(TAKEAWAYS).map(([k, v]) => [k, v.core]))))
