// scripts/play/rights/production-audio-check.mts
//
// 운영 소리 관문(소리 길 결정 · PLAY_M7_DECISIONS 맨 위 · R34) — 운영 채널에 올릴 꾸러미 · manifest JSON 파일을 받아
// Gemini 로 만든 소리 · 출처를 모르는 소리가 있으면 exit 1 로 멈춘다. 판정은 앱 코드(apps/web/src/lib/play-factory/audio-provenance.ts)를 그대로 부른다.
// 운영(default 채널) 발행 SQL 을 만들기 전에 이 검사를 먼저 돌린다. 개발 채널(release 'dev') 은 보지 않는다(--release dev 면 통과).
//
// 실행(apps/web 에서):
//   pnpm exec tsx ../../scripts/play/rights/production-audio-check.mts <file.json> [<file.json> …] [--release prod|dev] [--list]
//   --release  꾸러미 elements.release 대신 쓸 판(채널 manifest 는 release 칸이 없어 기본 'prod')
//   --list     막힌 자산을 하나씩 적는다(기본은 출처별 수 · 첫 자산만)
// 재실행 안전: 읽기만. 쓰기 · DB · 네트워크 없음.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { checkProductionAudio, collectAudioAssets, type AudioSource } from '../../../apps/web/src/lib/play-factory/audio-provenance'

export interface FileReport { file: string; ok: boolean; counts: Partial<Record<AudioSource, number>>; reasons: string[]; offenders: string[]; warnings: number }

/** 파일 하나 판정(읽기만). release 를 주면 그 판으로, 없으면 파일의 release 칸(없으면 prod). */
export function checkFile(file: string, release?: 'prod' | 'dev'): FileReport {
  const value: unknown = JSON.parse(readFileSync(resolve(file), 'utf8'))
  const result = release ? checkProductionAudio(value, release) : checkProductionAudio(value)
  const counts: Partial<Record<AudioSource, number>> = {}
  for (const a of collectAudioAssets(value)) counts[a.source] = (counts[a.source] ?? 0) + 1
  return { file, ok: result.ok, counts, reasons: result.reasons, offenders: result.offenders.map((a) => `${a.source} ${a.at} ${a.url}`), warnings: result.warnings.length }
}

export function main(argv: string[], log: (s: string) => void = console.log): number {
  const val = (k: string) => { const i = argv.indexOf(`--${k}`); return i >= 0 ? argv[i + 1] : undefined }
  const release = val('release')
  if (release !== undefined && release !== 'prod' && release !== 'dev') { log('--release 는 prod 또는 dev'); return 64 }
  const files = argv.filter((a, i) => !a.startsWith('--') && argv[i - 1] !== '--release')
  if (!files.length) { log('사용: production-audio-check.mts <file.json> [...] [--release prod|dev] [--list]'); return 64 }
  let bad = 0
  for (const f of files) {
    const r = checkFile(f, release as 'prod' | 'dev' | undefined)
    log(`${r.ok ? '통과' : '막힘'} ${r.file} — 출처별 ${JSON.stringify(r.counts)}${r.warnings ? ` · sapi 경고 ${r.warnings}(R34 모름)` : ''}`)
    for (const why of r.reasons) log(`  ${why}`)
    if (argv.includes('--list')) for (const o of r.offenders) log(`  - ${o}`)
    if (!r.ok) bad++
  }
  return bad ? 1 : 0
}

if (process.argv[1]?.replace(/\\/g, '/').endsWith('scripts/play/rights/production-audio-check.mts')) {
  process.exitCode = main(process.argv.slice(2))
}
