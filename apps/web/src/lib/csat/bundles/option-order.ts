// apps/web/src/lib/csat/bundles/option-order.ts
//
// 보기 순서 — 원고에는 정답이 한쪽에 몰려 있다(실측 2026-12-24: 강의 되묻기 510개 중 400개가 첫 보기, 묶음 첫 질문 49개 중 42개가 둘째 보기).
// 그대로 보이면 자리만 보고 맞힌다. 질문마다 **늘 같은** 순서로 섞는다(공개 전 · 공개 뒤 · 서버 판정이 같은 순서를 봐야 하므로 무작위를 쓰지 않는다).

function hash(text: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193)
  h ^= h >>> 15
  h = Math.imul(h, 0x2c1b3c6d)
  return (h ^ (h >>> 13)) >>> 0
}

/** 화면 자리 → 원고 자리. 보기 글로 줄을 세우므로 원고에 적힌 순서가 새지 않는다 */
export function optionOrder(prompt: string, options: readonly string[]): number[] {
  return options.map((o, i) => ({ i, k: hash(`${prompt}\n${o}`) })).sort((a, b) => a.k - b.k || a.i - b.i).map((x) => x.i)
}

/** 원고의 정답 자리(하나 또는 여럿)를 화면 자리로 */
export function shownAccept<T extends number | number[]>(order: readonly number[], accept: T): T {
  return (Array.isArray(accept) ? accept.map((a) => order.indexOf(a)) : order.indexOf(accept)) as T
}
