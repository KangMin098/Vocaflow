// apps/web/src/components/kids/papercut/motion/guard.ts
// 전환의 안전줄 — 그림이 멈추거나(그래픽 끊김 · 화면 가려짐) 던져도, 뒤 화면을 바꾸는 일은 정한 시간 안에 꼭 한 번 일어난다.
/** 덮기 0.42초의 세 배쯤. 이 안에 못 덮으면 그냥 바꾼다 */
export const SWAP_LIMIT_MS = 1200
/** run(덮인 때 부를 것) 을 돌리되 onCovered 는 어떤 때에도 한 번만, 늦어도 SWAP_LIMIT_MS 에 부른다. onCovered 가 던진 것은 그대로 던진다. */
export async function guardedCover(run: (onCovered: () => Promise<void>) => Promise<void>, onCovered: () => void | Promise<void>): Promise<void> {
  let swap: Promise<void> | null = null
  const once = () => (swap ??= Promise.resolve().then(onCovered))
  let late: ReturnType<typeof setTimeout> | undefined, end: ReturnType<typeof setTimeout> | undefined
  const limit = new Promise<void>(res => { late = setTimeout(() => { void once().then(() => { end = setTimeout(res, SWAP_LIMIT_MS) }, () => res()) }, SWAP_LIMIT_MS) })
  try { await Promise.race([run(once).catch(() => undefined), limit]) } finally { clearTimeout(late); clearTimeout(end) }
  await once()
}
