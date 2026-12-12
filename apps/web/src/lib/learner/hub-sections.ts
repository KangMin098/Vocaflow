// apps/web/src/lib/learner/hub-sections.ts
//
// /hub 에서 어떤 띠를 그릴지 — 순수 함수(act6 #14).
// 로그인한 학습자의 「오늘」 아래에 방문자용 홍보 띠(플랫폼 탭 · 서가 규모 · 읽을거리 홍보 · WHY · 학급 초대 · START TODAY)가
// 이어지면 글자가 넘치고 구간과 무관한 메뉴(교사 홍보 등)가 섞인다. 학습자에게는 오늘 부분만 남긴다.
// 「새로 들어온 고전」 알약도 학습자 칸을 보지 않고 최신 고전을 미므로 학습자에게는 뺀다.

export interface HubSections {
  /** 「새로 들어온 고전」 알약 */
  newestPromo: boolean
  /** 플랫폼 탭 · 서가 규모 · 읽을거리 · WHY · 마지막 CTA */
  marketing: boolean
}

export function hubSections(userId: string | null): HubSections {
  const visitor = !userId
  return { newestPromo: visitor, marketing: visitor }
}
