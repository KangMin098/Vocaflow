// apps/web/src/components/csat/diagnosis/IdentityUnavailable.tsx
//
// 로그인 확인 자체가 실패했을 때의 서버 화면 — 비로그인이 아니다(learnerSession identity === 'unavailable').
//   로그인 화면으로 보내지 않고(로그인한 학습자를 「로그인 필요」로 밀어내지 않는다) 같은 주소를 다시 열게 한다.
//   다시 불러오기는 문서 이동(<a>) — 같은 주소 Link 는 새 읽기를 하지 않을 수 있다(T-0418). 자동 재시도 없음.

export function IdentityUnavailable({ href }: { href: string }) {
  return (
    <section className="break-keep p-6" role="alert" data-testid="csat-identity-unavailable">
      <h2 className="font-display text-[16px] font-[700] text-[var(--t1)]">로그인 정보를 지금 확인하지 못했어요</h2>
      <p className="my-3 font-body text-[14px] text-[var(--t2)]">로그아웃된 게 아니에요 — 기록 · 계획은 그대로 남아 있어요. 잠시 뒤 다시 불러와 주세요.</p>
      <a href={href} className="inline-flex min-h-11 items-center underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)]">
        다시 불러오기
      </a>
    </section>
  )
}
