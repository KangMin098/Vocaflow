// apps/web/src/components/library/browse/scripts-chooser.ts
//
// `/library/scripts` 아래 글 목록(page.tsx 의 ScriptsBrowser 감싸개)의 앵커 id — 새 주소를 만들지 않고 같은 화면의 자리로 간다.
// 서버 컴포넌트(page.tsx)와 'use client' 컴포넌트(SavedReadingGoalsEntry)가 함께 쓰므로 **'use client' 가 없는** 모듈에 둔다 —
// 서버 파일이 클라이언트 모듈에서 값을 가져오면 문자열이 아니라 클라이언트 참조가 된다(app/__tests__/client-boundary-imports).

export const SCRIPTS_CHOOSER_ID = 'scripts-chooser'
