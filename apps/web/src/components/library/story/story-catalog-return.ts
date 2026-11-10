// apps/web/src/components/library/story/story-catalog-return.ts
//
// 독서 화면 → 서가(「← Stories」 · 완료 뒤 「Stories 서가로」) 복귀 — 클라이언트 판정만, 서버 비용 없음.
// 위치 기록은 서버 재검증(revalidatePath)을 하지 않는다(16020c880 · 이동마다 하위 RSC 재렌더 방지). 그래서 위치만 바뀐 채
//   서가로 돌아오면 서가의 「마지막으로 연 단위」가 라우터 캐시의 이전 값(최대 30초)일 수 있다. 단위 완료는 액션이 재검증한다.
// 판정: 이 화면에서 위치 기록이 성공한 적이 있으면(세션 스냅샷 lastUnitIndex !== null) Link 의 기본 이동 대신
//   push + refresh 로 서가 RSC 를 새로 읽는다. 없었으면 Link 그대로(refresh 0회). 자동 재시도 · 폴링 · staleTimes 변경 없음.
// 보조 클릭(수정키 · 가운데 단추 · 이미 처리된 이벤트)은 새 탭 등 브라우저 기본 동작에 맡긴다 — 새 문서는 어차피 새로 읽는다.

import type { StoryReaderSnapshot } from './story-reader-session'

export interface CatalogReturnClick {
  button: number
  metaKey: boolean
  ctrlKey: boolean
  shiftKey: boolean
  altKey: boolean
  defaultPrevented: boolean
  preventDefault(): void
}

export interface CatalogReturnDeps {
  href: string
  /** 서가로 이동(router.push). */
  push: (href: string) => void
  /** 이동한 경로의 서버 상태를 다시 읽는다(router.refresh). */
  refresh: () => void
}

/** 이 화면에서 위치 기록이 성공한 적이 있는가 — 서가의 캐시된 「마지막으로 연 단위」가 낡았을 수 있는 유일한 경우. */
export function catalogNeedsRefresh(snap: Pick<StoryReaderSnapshot, 'lastUnitIndex'>): boolean {
  return snap.lastUnitIndex !== null
}

/** Link 가 클라이언트 이동으로 처리할 보통 왼쪽 클릭인가(수정키 · 보조 단추 · 이미 처리됨은 아니다). */
export function isPlainNavigationClick(e: CatalogReturnClick): boolean {
  return !e.defaultPrevented && e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey
}

/**
 * 서가 복귀 클릭. 위치 기록이 있었고 보통 클릭이면 Link 기본 이동을 막고 push + refresh(서가 RSC 새로 읽기).
 * 그 밖에는 아무것도 하지 않는다(Link 기본 동작 · refresh 0회). 반환값은 시험 · 계측용 결과다.
 */
export function returnToCatalog(e: CatalogReturnClick, snap: Pick<StoryReaderSnapshot, 'lastUnitIndex'>, deps: CatalogReturnDeps): 'link' | 'refreshed' {
  if (!catalogNeedsRefresh(snap) || !isPlainNavigationClick(e)) return 'link'
  e.preventDefault()
  deps.push(deps.href)
  deps.refresh()
  return 'refreshed'
}
