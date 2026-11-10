// apps/web/src/test/app-css-global-setup.ts
// vitest globalSetup — 실제 앱 CSS 가 필요한 브라우저 마운트 테스트(T0513 · T0468 · T0458 · T0464 · ZoomableImage · ChapterLevelWords)에
//   CSS 파일 경로를 환경 변수로 넘긴다. 변수가 이미 있으면 그대로 두고(수동 지정 우선), 비어 있는 변수만 채운다.
// 비어 있는 변수가 하나라도 있으면 `compile-app-css.mjs` 로 한 번 굽고 `.vitest-css/app.<입력 해시>.css` 에 캐시한다(gitignore).
//   입력 해시 = globals.css · 디자인 토큰 CSS 전부(5 @import + 중첩 import) · tailwind.config.ts · postcss.config.mjs · tailwindcss 버전
//   · tailwind content 글롭(src/**/*.{js,ts,jsx,tsx,mdx}) 본문. content 를 빼면 새 클래스가 든 화면을 낡은 CSS 로 재기 때문에 넣는다(≈0.3초).
// 컴파일이 실패하면 변수를 비워 둔 채 경고만 낸다 — 해당 테스트는 전처럼 실패한다(조용히 통과시키지 않는다).
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const APP_CSS_ENV_VARS = ['T0513_CSS', 'T0468_CSS', 'T0458_CSS', 'T0464_CSS', 'APP_CSS', 'CLW_CSS'] as const

const WEB = fileURLToPath(new URL('../..', import.meta.url))
const CACHE_DIR = path.join(WEB, '.vitest-css')
const COMPILER = path.join(WEB, 'src/test/compile-app-css.mjs')
const CONTENT_EXT = /\.(js|ts|jsx|tsx|mdx)$/

/** 비어 있는(미설정 또는 빈 문자열) 변수 이름만 고른다. */
// 매개변수는 필요한 모양만 받는다 — NodeJS.ProcessEnv 로 두면 NODE_ENV 를 필수로 선언한 환경에서 테스트의 부분 객체가 거부된다(TS2345).
export function emptyAppCssVars(env: Readonly<Record<string, string | undefined>>): (typeof APP_CSS_ENV_VARS)[number][] {
  return APP_CSS_ENV_VARS.filter((k) => !env[k])
}

function walk(dir: string, accept: (name: string) => boolean, into: string[]): void {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name)
    if (e.isDirectory()) walk(p, accept, into)
    else if (accept(e.name)) into.push(p)
  }
}

/** 컴파일 입력 전체의 sha256 앞 16자. 입력 중 하나라도 바뀌면 새 캐시 파일이 된다. */
export function appCssCacheKey(web: string = WEB): string {
  const files: string[] = [
    path.join(web, 'src/app/globals.css'),
    path.join(web, 'tailwind.config.ts'),
    path.join(web, 'postcss.config.mjs'),
  ]
  walk(path.join(web, '../../packages/design-tokens/src'), (n) => n.endsWith('.css'), files)
  walk(path.join(web, 'src'), (n) => CONTENT_EXT.test(n), files)
  files.sort()
  const h = createHash('sha256')
  h.update(fs.readFileSync(path.join(web, 'node_modules/tailwindcss/package.json'), 'utf8'))
  for (const f of files) {
    h.update(path.relative(web, f).replace(/\\/g, '/'))
    h.update('\0')
    h.update(fs.readFileSync(f))
    h.update('\0')
  }
  return h.digest('hex').slice(0, 16)
}

/** 캐시가 있으면 그 경로, 없으면 굽고 나서 경로. 실패는 던진다. */
export function ensureAppCss(web: string = WEB): string {
  const out = path.join(CACHE_DIR, `app.${appCssCacheKey(web)}.css`)
  if (fs.existsSync(out)) return out
  fs.mkdirSync(CACHE_DIR, { recursive: true })
  execFileSync(process.execPath, [COMPILER, out], { cwd: web, stdio: ['ignore', 'inherit', 'inherit'] })
  if (!fs.existsSync(out)) throw new Error(`compile-app-css 가 ${out} 를 만들지 않았다`)
  for (const stale of fs.readdirSync(CACHE_DIR)) {
    if (/^app\.[0-9a-f]{16}\.css$/.test(stale) && path.join(CACHE_DIR, stale) !== out) fs.rmSync(path.join(CACHE_DIR, stale))
  }
  return out
}

export default function setup(): void {
  const missing = emptyAppCssVars(process.env)
  if (missing.length === 0) return
  try {
    const t0 = performance.now()
    const css = ensureAppCss()
    for (const k of missing) process.env[k] = css
    console.info('[app-css]', { css: path.relative(WEB, css), filled: missing, ms: Math.round(performance.now() - t0) })
  } catch (e) {
    console.warn('[app-css] 앱 CSS 자동 컴파일 실패 — 변수를 비워 둔다(해당 테스트는 실패한다):', (e as Error).message)
  }
}
