// apps/web/src/lib/play-device/pip-demo-seen.ts
// 핍 시범을 본 횟수(활동 종류별) — 이 기기에만 둔다(listen-speed·listen-only 와 같은 방식).
// 저장소를 읽을 수 없으면 null 을 돌려 시범을 보여 주는 쪽으로 간다(lib/play-content/pip-demo.ts shouldShowDemo).

export const PIP_DEMO_SEEN_KEY = 'everyen-play-pip-demo-seen'
/** 세는 상한 — 시범은 3번까지만 보이므로 그 이상은 셀 필요가 없다. */
const CAP = 9

/** 저장 값 → 종류별 횟수(순수). 꼴이 맞지 않는 값은 버린다. */
export function parseDemoSeen(raw: string | null): Record<string, number> {
  if (!raw) return {}
  try {
    const value: unknown = JSON.parse(raw)
    if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
    const out: Record<string, number> = {}
    for (const [kind, count] of Object.entries(value)) if (typeof count === 'number' && Number.isInteger(count) && count >= 0) out[kind] = Math.min(count, CAP)
    return out
  } catch { return {} }
}

/** 이 종류의 시범을 본 횟수. 저장소를 쓸 수 없으면 null. */
export function readDemoSeen(kind: string): number | null {
  try { return parseDemoSeen(localStorage.getItem(PIP_DEMO_SEEN_KEY))[kind] ?? 0 }
  catch { return null }
}

/** 시범을 한 번 보였다고 적는다. 저장소를 쓸 수 없으면 아무것도 하지 않는다(다음에도 시범이 나온다). */
export function markDemoSeen(kind: string): void {
  try {
    const seen = parseDemoSeen(localStorage.getItem(PIP_DEMO_SEEN_KEY))
    seen[kind] = Math.min((seen[kind] ?? 0) + 1, CAP)
    localStorage.setItem(PIP_DEMO_SEEN_KEY, JSON.stringify(seen))
  } catch { /* 저장소 없음 — 셀 수 없으니 다음에도 보인다 */ }
}
