// apps/web/vitest.play.config.ts
// everyEn Play 묶음 — 아이 화면(kids) · Play 라이브러리(play-*) · /kids · /everyen/play · Play API/관리 라우트의 테스트만 돈다.
// 실행: pnpm --filter web test:play  (전체 `vitest run` 은 2시간이 넘어 Play 작업의 확인용으로 쓰기 어렵다)
//
// 기본 설정(vitest.config.ts)을 그대로 이어받고 세 가지만 바꾼다.
//  ① include — Play 폴더로 좁힌다(tests/e2e 는 애초에 src 밖이라 제외).
//  ② 파일 병렬 — 기본 설정의 직렬 실행은 공유 dev DB 를 부르는 *.integration.test.ts 경합 때문이다.
//     Play 묶음에는 실 DB 를 부르는 테스트가 없으므로 파일을 병렬로 돌린다.
//  ③ 환경 변수 자리값 — apps/web/.env.local 이 없는 작업 공간(통합 worktree 등)에서 서버 클라이언트가
//     URL/키 자리에 undefined 를 받아 계약 테스트가 깨진다. 실제 변수가 비어 있을 때만 누가 봐도 가짜인 값을 넣는다.
//     네트워크로 나가지 않는 단위 테스트용이며 비밀값이 아니다. 실제 .env.local 이 있으면 그 값이 그대로 쓰인다.
// 실제 앱 CSS 를 굽는 globalSetup 은 뺀다 — Play 묶음에는 그 CSS 를 읽는 마운트 테스트가 없고,
// 같은 작업 공간에서 동시에 도는 전체 실행의 .vitest-css 캐시를 건드리지 않게 한다.

import { defineConfig } from 'vitest/config'
import base from './vitest.config'

const PLACEHOLDER_ENV: Record<string, string> = {
  NEXT_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:54321',
  NEXT_PUBLIC_SUPABASE_ANON_KEY: 'test-anon-key',
}

/** 비어 있는 변수만 자리값으로 채운다(손으로 준 값 · .env.local 값이 우선). */
function placeholderEnv(env: NodeJS.ProcessEnv): Record<string, string> {
  return Object.fromEntries(Object.entries(PLACEHOLDER_ENV).filter(([key]) => !env[key]))
}

export const PLAY_TEST_INCLUDE = [
  'src/components/kids/**/*.{test,spec}.{ts,tsx}',
  'src/components/play-kid/**/*.{test,spec}.{ts,tsx}',
  'src/lib/play-*/**/*.{test,spec}.{ts,tsx}',
  'src/app/kids/**/*.{test,spec}.{ts,tsx}',
  'src/app/everyen/**/*.{test,spec}.{ts,tsx}',
  'src/app/api/kids/**/*.{test,spec}.{ts,tsx}',
  'src/app/api/play/**/*.{test,spec}.{ts,tsx}',
  'src/app/admin/play/**/*.{test,spec}.{ts,tsx}',
  'src/app/api/admin/play/**/*.{test,spec}.{ts,tsx}',
]

export default defineConfig({
  ...base,
  test: {
    ...base.test,
    include: PLAY_TEST_INCLUDE,
    exclude: ['**/node_modules/**', 'tests/e2e/**', 'e2e/**'],
    globalSetup: [],
    fileParallelism: true,
    env: { ...base.test?.env, ...placeholderEnv(process.env) },
  },
})
