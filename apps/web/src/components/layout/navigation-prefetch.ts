// apps/web/src/components/layout/navigation-prefetch.ts
/** 이야기 본문을 열 때 상단 메뉴의 다른 화면들이 인증과 서가 조회를 동시에 시작하지 않도록 한다. */
export function navigationPrefetch(pathname: string): false | undefined {
  return pathname.startsWith('/library/stories/') ? false : undefined
}
