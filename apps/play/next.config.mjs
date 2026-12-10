// apps/play/next.config.mjs
// 패드 앱 셸: 화면 코드는 apps/web/src 를 그대로 쓰고(externalDir · @ 별칭), 결과는 정적 파일(out/)로 Capacitor 에 담는다.
// 서버 기능(서버 액션·라우트·RSC 데이터)은 쓰지 않는다 — 데이터는 /api/play/v1 HTTP 로 받는다.
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const web = path.resolve(here, '../web')
// 앱 묶음에 넣는 값은 빌드 환경변수로만 받는다(공개 값 두 개 — Supabase 주소·anon 키). 웹의 .env 파일은 읽지 않는다:
// 비밀 값이 정적 묶음에 섞일 길을 아예 만들지 않는다. 비어 있으면 앱은 로그인 화면에서 「연결 불가」로 멈춘다.
const publicValues = { PLAY_SUPABASE_URL: process.env.PLAY_SUPABASE_URL ?? '', PLAY_SUPABASE_ANON_KEY: process.env.PLAY_SUPABASE_ANON_KEY ?? '' }

// 출시 빌드(PLAY_RELEASE=1)는 https 서버 주소가 반드시 있어야 한다 — 보호자 토큰이 평문 http 로 나가는 앱을 만들지 않는다.
const apiBase = process.env.PLAY_API_BASE ?? (process.env.PLAY_RELEASE === '1' ? '' : 'http://10.0.2.2:3000')
if (process.env.PLAY_RELEASE === '1' && (!apiBase.startsWith('https://') || !publicValues.PLAY_SUPABASE_URL.startsWith('https://') || !publicValues.PLAY_SUPABASE_ANON_KEY)) {
  throw new Error('PLAY_RELEASE=1: PLAY_API_BASE·PLAY_SUPABASE_URL 은 https:// 로, PLAY_SUPABASE_ANON_KEY 는 값이 있어야 합니다.')
}
// 셸 콘텐츠 보안 정책: 스크립트·그림·소리는 앱 안에서만, 연결은 Play 서버·Supabase 로만(토큰이 다른 곳으로 새지 않게).
const connect = [apiBase, publicValues.PLAY_SUPABASE_URL].filter(Boolean).map(url => new URL(url).origin)
const csp = ["default-src 'self'", "script-src 'self' 'unsafe-inline'", "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob:", "media-src 'self' data: blob:", "font-src 'self' data:", `connect-src 'self' ${connect.join(' ')}`, "object-src 'none'", "base-uri 'none'", "form-action 'none'"].join('; ')

/** @type {import('next').NextConfig} */
const config = {
  output: 'export',
  trailingSlash: true,
  images: { unoptimized: true },
  experimental: { externalDir: true },
  env: {
    ...publicValues,
    NEXT_PUBLIC_PLAY_API_BASE: apiBase,
    PLAY_SHELL_CSP: csp,
    NEXT_PUBLIC_PLAY_APP_VERSION: process.env.npm_package_version ?? '0.1.0',
  },
  webpack(webpackConfig) {
    webpackConfig.resolve.alias['@'] = path.join(web, 'src')
    // React·Next 는 별칭을 걸지 않는다 — pnpm 이 같은 버전을 한 실체로 잇고, Next 가 서버용 React 를 따로 고른다.
    return webpackConfig
  },
}

export default config
