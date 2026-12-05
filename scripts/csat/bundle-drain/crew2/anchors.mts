import { loadItemSkeleton } from '../../../../apps/web/src/lib/csat/skeleton'
for (const id of process.argv.slice(2)) { const s = loadItemSkeleton(id); console.log(id, JSON.stringify(s?.anchors.map(a=>[a.id,a.sentences]))) }
