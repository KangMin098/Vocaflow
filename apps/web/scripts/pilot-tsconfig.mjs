// apps/web/scripts/pilot-tsconfig.mjs
//
// 개발 파일럿 전용 tsconfig 선택자(T-0374). next.config.mjs 가 부른다.
//   Next 14.2.35 는 시작할 때 선택된 tsconfig 의 include 에 `${distDir}/types/**/*.ts` 를 덧붙여 쓴다
//   (lib/typescript/writeConfigurationDefaults). 그래서 NEXT_DIST_DIR 만 바꾸면 추적 파일 tsconfig.json 이 바뀐다.
//   파일럿은 자기 소유 형제 설정 tsconfig.pilot-<8hex>.json 을 고르고, 그 이름은 같은 8hex 의 파일럿 distDir 에 묶인다.
//
// 기본(VOCAFLOW_PILOT_TSCONFIG 없음 · 빈 값) → null: 지금 동작 그대로.
// 그 밖에는 닫힌 쪽으로 실패한다 — dev 가 아닌 phase · 형식 밖 이름 · 경로 이동 · distDir 불일치 · 파일 없음.
import fs from 'node:fs'
import path from 'node:path'

export const PILOT_TSCONFIG_ENV = 'VOCAFLOW_PILOT_TSCONFIG'
const NAME_RE = /^tsconfig\.pilot-([0-9a-f]{8})\.json$/

/** 파일럿 distDir 과 그에 묶인 설정 파일 이름 */
export const pilotDistDir = (hex) => `.next-pilot-trial-link-${hex}`
export const pilotTsconfigName = (hex) => `tsconfig.pilot-${hex}.json`

/**
 * @param {{ isDev: boolean, env: Record<string, string | undefined>, cwd: string }} a
 * @returns {string | null} next.config 의 typescript.tsconfigPath 로 쓸 상대 이름, 선택 없으면 null
 */
export function selectPilotTsconfig({ isDev, env, cwd }) {
  const value = env[PILOT_TSCONFIG_ENV]
  if (value === undefined || value === '') return null
  if (!isDev) throw new Error(`[${PILOT_TSCONFIG_ENV}] 개발 서버에서만 쓸 수 있다`)
  const m = NAME_RE.exec(value)
  if (!m) throw new Error(`[${PILOT_TSCONFIG_ENV}] 형식 밖 값 — tsconfig.pilot-<8hex>.json 만 허용`)
  if (env.NEXT_DIST_DIR !== pilotDistDir(m[1])) throw new Error(`[${PILOT_TSCONFIG_ENV}] NEXT_DIST_DIR 가 같은 파일럿 distDir 이 아니다`)
  const full = path.join(cwd, value)
  if (path.dirname(full) !== path.resolve(cwd)) throw new Error(`[${PILOT_TSCONFIG_ENV}] 같은 디렉터리 밖`)
  let st
  try {
    st = fs.lstatSync(full)
  } catch {
    throw new Error(`[${PILOT_TSCONFIG_ENV}] 선택한 설정 파일이 없다`)
  }
  if (!st.isFile()) throw new Error(`[${PILOT_TSCONFIG_ENV}] 일반 파일이 아니다`)
  return value
}
