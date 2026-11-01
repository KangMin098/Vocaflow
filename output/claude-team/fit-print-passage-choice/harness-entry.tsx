// output/claude-team/fit-print-passage-choice/harness-entry.tsx
// T-0337 PC 하네스 — 실제 PublicFitClient(신) 또는 9bbd954c3 기준본(구)을 이중 자료로 마운트한다.
// ?v=new|base · ?start=sample|shared. 네트워크는 fetch 이중: /api/fit 만 고정 응답(지연·보류 조절),
// 분석 이벤트는 기록만. window.print 는 횟수만 센다. DB·저장·공유 쓰기 없음.
import { createRoot } from 'react-dom/client'
import { PublicFitClient as NewClient } from '../../../apps/web/src/components/textfit/PublicFitClient'
import { PublicFitClient as BaseClient } from './baseline/PublicFitClient'
import { FIT_SAMPLE } from '../../../apps/web/src/lib/textfit/sample'
import type { LevelProfile, LevelReading } from '../../../apps/web/src/lib/textfit/profile'

type W = Window & {
  __prints: number
  __fetches: string[]
  __hold: boolean
  __release: Array<() => void>
}
const w = window as unknown as W
w.__prints = 0
w.__fetches = []
w.__hold = false
w.__release = []
window.print = () => {
  w.__prints += 1
}

// painted-fit.test.tsx 의 읽기 표와 같은 모양.
const READINGS: LevelReading[] = [3, 4, 5, 6, 7, 8, 9, 10].map((level) => ({
  level: level as LevelReading['level'],
  label: String(level),
  coverage: 0.7 + level * 0.02,
  coverageLow: 0.68 + level * 0.02,
  coverageHigh: 0.72 + level * 0.02,
  band: 'study',
  unknownWords: 10 - level,
}))

/** 낱말 표 → 프로파일. 8자 이상은 어려운 낱말(V9), 나머지는 쉬운 낱말(V2). */
function analyse(counts: Record<string, number>, totalTokens: number) {
  const keys = Object.keys(counts)
  const hard = keys.filter((k) => k.length >= 8)
  const surfaces: Record<string, number> = {}
  for (const k of keys) surfaces[k] = k.length >= 8 ? 9 : 2
  const profile: LevelProfile & { surfaces: Record<string, number> } = {
    totalTokens,
    uniqueContentWords: keys.length,
    readings: READINGS,
    fitLevel: 8,
    textVLevel: 8,
    resolvedShare: 1,
    hardestWords: hard.map((k) => ({ surface: k, lemma: k, count: counts[k], status: 'leveled', vLevel: 9, meaningKo: `뜻-${k}` })),
    breakdown: { leveled: keys.length, unleveled: 0, unresolved: 0, function_word: 0 },
    surfaces,
  }
  return profile
}

const realFetch = window.fetch.bind(window)
window.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = String(input instanceof Request ? input.url : input)
  w.__fetches.push(url)
  if (url.endsWith('/api/fit')) {
    const body = JSON.parse(String(init?.body)) as { counts: Record<string, number>; totalTokens: number }
    if (w.__hold) await new Promise<void>((r) => w.__release.push(r))
    // __ignoreAbort: 취소된 요청에도 늦은 응답이 도착하는 경우를 흉내 낸다(클라이언트의 alive 가드를 본다).
    if (init?.signal?.aborted && !(window as unknown as { __ignoreAbort?: boolean }).__ignoreAbort) throw new DOMException('aborted', 'AbortError')
    return new Response(JSON.stringify(analyse(body.counts, body.totalTokens)), { status: 200 })
  }
  if (url.includes('/api/analytics/')) return new Response('{}', { status: 200 })
  return realFetch(input, init)
}) as typeof fetch
Object.defineProperty(navigator, 'sendBeacon', { value: (u: string) => (w.__fetches.push(u), true) })

const q = new URLSearchParams(location.search)
const sampleCounts: Record<string, number> = {}
for (const t of FIT_SAMPLE.toLowerCase().match(/[a-z]+/g) ?? []) sampleCounts[t] = (sampleCounts[t] ?? 0) + 1
const sample = analyse(sampleCounts, FIT_SAMPLE.split(/\s+/).length)
const { surfaces: sampleSurfaces, ...sampleProfile } = sample
const shared = q.get('start') === 'shared'
const Client = q.get('v') === 'base' ? BaseClient : NewClient
createRoot(document.getElementById('root')!).render(
  <main style={{ maxWidth: 880, margin: '32px auto', padding: '0 16px' }}>
    <Client
      initialShared={shared ? sampleProfile : null}
      initialSample={shared ? null : sampleProfile}
      initialSampleSurfaces={shared ? null : sampleSurfaces}
    />
  </main>,
)
