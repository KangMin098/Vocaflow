// scripts/play/open-books/reviews/r29/band-stock-combo.mts — 열린 바다 후보의 막힘 조합(낭독 빼고) · 읽기만.
import { loadStockBooks } from '@/lib/play-factory/band-stock-server'
import { unmet, usesOpenSea } from '@/lib/play-factory/band-stock'
const sea = (await loadStockBooks()).filter((b) => usesOpenSea(b.usage))
const combo: Record<string, number> = {}
let onlyNarr = 0, noUsageVerdict = 0
for (const b of sea) {
  const u = unmet(b, 'dev').filter((c) => c !== 'gate')
  const k = u.filter((c) => c !== 'narration').sort().join('+') || '(낭독만)'
  combo[k] = (combo[k] ?? 0) + 1
  if (u.length === 1 && u[0] === 'narration') onlyNarr++
  if (u.includes('usage')) noUsageVerdict++
}
console.log(JSON.stringify({ total: sea.length, only_narration: onlyNarr, combos: Object.entries(combo).sort((a, b) => b[1] - a[1]) }, null, 1))
