// apps/web/src/app/(main)/my/books/BooksReadRetry.tsx
//
// 내 책장 조회 실패 — 빈 책장과 다르다. 추가한 책·진도 기록은 그대로이고, 학습자가 직접 다시 불러온다(자동 재시도 없음).
// 서버 컴포넌트 페이지라 다시 불러오기는 router.refresh()(같은 주소의 서버 렌더를 새로 받는다). 링크로 같은 주소에 가면
// 클라이언트 라우터 캐시가 옛 결과를 줄 수 있어 다시 읽지 않을 수 있다.

'use client'

import { useRouter } from 'next/navigation'

import { SpotState } from '@/components/ui/SpotState'

export function BooksReadFailure() {
  const router = useRouter()
  return (
    <SpotState
      art="error"
      role="alert"
      title="내 책장을 불러오지 못했어요"
      body="추가한 책과 진도 기록은 그대로예요. 잠시 뒤 다시 불러와 주세요."
      primary={{ label: '다시 불러오기', onClick: () => router.refresh() }}
      secondary={{ label: 'Library 둘러보기', href: '/library/books' }}
    />
  )
}
