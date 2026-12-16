// apps/web/src/lib/csat/order-progress.ts
// URL is the resumable local planning state. It is not a saved or registered order.
export function restoreOrderProgress(search: Pick<URLSearchParams, 'get'>, limits: { min: number; max: number; defaultUnits: number }) {
  const integer = (key: string, fallback: number, min: number, max: number) => {
    const value = search.get(key)
    if (value === null || !/^\d+$/.test(value)) return fallback
    const n = Number(value)
    return Number.isSafeInteger(n) && n >= min && n <= max ? n : fallback
  }
  return { at: integer('wizard_step', 0, 0, 3), units: integer('units', limits.defaultUnits, limits.min, limits.max) }
}
