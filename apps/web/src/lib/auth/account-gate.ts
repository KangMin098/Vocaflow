// apps/web/src/lib/auth/account-gate.ts
//
// J02 — 계정이 필요한 학습 동작에서 「왜 계정이 필요한가」를 그 자리에서 설명하기 위한 단일 소스.
//   - 복귀 주소는 redirect.ts 의 safeInternalPath 만 판단한다(open redirect 차단을 여기서 다시 구현하지 않는다).
//   - 링크는 기존 /login · /signup 의 ?next= 계약을 그대로 쓴다(로그인·가입·메일 콜백이 이미 같은 값을 살린다).

import { DEFAULT_LANDING, loginUrlWithReturn, safeInternalPath } from './redirect'

/** 계정이 필요한 학습 동작 — 닫힌 열거형. */
export type AccountGateAction = 'enroll_book' | 'subscribe_word_set'

export interface AccountGateCopy {
  /** 제목: 지금 하려던 일 */
  title: string
  /** 계정에 남는 것 — 무엇이 저장되는지 구체적으로 */
  saves: readonly string[]
}

export const ACCOUNT_GATE_COPY: Record<AccountGateAction, AccountGateCopy> = {
  enroll_book: {
    title: '이 책을 내 학습에 담으려면 계정이 필요해요',
    saves: ['장마다 어디까지 읽었는지', '책에서 모은 단어와 복습 일정', '다음에 이어 읽을 자리'],
  },
  subscribe_word_set: {
    title: '단어장을 내 학습에 담으려면 계정이 필요해요',
    saves: ['담은 단어장과 단어 목록', '단어마다 기억이 얼마나 남았는지', '다음 복습 날짜'],
  },
}

export interface AccountGateLinks {
  /** 실제로 실린 복귀 경로 (안전하지 않으면 기본 착지) */
  returnTo: string
  signupHref: string
  loginHref: string
}

/**
 * 가입·로그인 링크를 만든다. 복귀 경로가 안전하지 않으면 실어 보내지 않고
 * 기본 착지(`/hub`)로 떨어진다 — 외부 주소는 어떤 경우에도 링크에 실리지 않는다.
 */
export function accountGateLinks(returnTo: string | null | undefined): AccountGateLinks {
  const safe = safeInternalPath(returnTo)
  return {
    returnTo: safe ?? DEFAULT_LANDING,
    signupHref: loginUrlWithReturn(safe, '/signup'),
    loginHref: loginUrlWithReturn(safe, '/login'),
  }
}

/** 브라우저의 현재 위치(경로+쿼리+해시)를 복귀 경로로 — 장·앵커까지 그대로 돌아온다. */
export function currentReturnPath(loc: Pick<Location, 'pathname' | 'search' | 'hash'> | null | undefined, fallback: string): string {
  if (!loc) return fallback
  return safeInternalPath(`${loc.pathname}${loc.search}${loc.hash}`) ?? fallback
}
