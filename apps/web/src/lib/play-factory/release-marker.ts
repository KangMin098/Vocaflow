export type PlayRelease = 'dev' | 'prod'

/** elements.release 읽기 — 없거나 모르는 값은 'prod'. */
export function bundleRelease(elements: unknown): PlayRelease {
  const r = elements && typeof elements === 'object' ? (elements as { release?: unknown }).release : undefined
  return r === 'dev' ? 'dev' : 'prod'
}
