// agents/scripts/execution-mode.mjs
// 저장소 자체 개발 모드. 폐기된 중앙 제어 경로와 VFC_ROOT는 읽지 않는다.
import fs from 'node:fs'
import path from 'node:path'
import { ROOT } from './lib.mjs'

export const developmentConfigFile = (repoRoot = ROOT) => path.join(repoRoot, 'agents', 'config', 'dev-mode.json')

export function executionMode({ env = process.env, read = (file) => fs.readFileSync(file, 'utf8'), repoRoot = ROOT } = {}) {
  const file = env.VFC_DEV_MODE_FILE || developmentConfigFile(repoRoot)
  let mode = env.VFC_DEV_MODE || undefined
  if (!mode) {
    try { mode = JSON.parse(read(file)).mode }
    catch (e) { if (e.code !== 'ENOENT') throw new Error(`개발 모드 설정 오류: ${file}: ${e.message}`) }
  }
  if (mode === undefined) mode = 'LOCAL_FAST'
  if (!['LOCAL_FAST', 'GITHUB'].includes(mode)) throw new Error(`알 수 없는 개발 모드: ${mode}`)
  return mode
}

export function executionNotice(mode) {
  return mode === 'LOCAL_FAST'
    ? '[개발 모드 LOCAL_FAST] 일반 작업은 로컬 검증·커밋·로컬 통합으로 진행합니다. 추가 push·PR·Actions 조회/대기·원격 병합은 하지 않습니다. 로컬 통합: agents/scripts/local-merge.mjs. 중앙 제어·예약 자동화는 폐기했습니다. 미실행 검증은 통과로 처리하지 않습니다.'
    : '[개발 모드 GITHUB] 명시적으로 선택된 원격 절차입니다. 기존 PR/CI·safe-merge 보호 조건을 유지합니다.'
}
