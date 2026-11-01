// apps/web/src/components/workspace/__tests__/floating-audio-player-recovery.test.tsx
// T-0341 — LibriVox 재생 실패의 회복(안내 + 같은 소스 다시 시도). vitest 는 node 환경이라 효과 · 미디어 이벤트가 돌지 않는다:
// 첫 렌더(실패 없음 · 상태 영역만)와 세대 · 소스 · 활성 경계의 결선을 실제 컴포넌트 · 소스에서 고정하고,
// 수동 거부 · 다음 파트 거부 · 미디어 오류 · 늦은 거부(A→B · browser · 언마운트) · 키보드 다시 시도는
// PC 하네스(output/claude-team/librivox-playback-recovery — 대역 미디어, 실제 소리 아님)가 실제 브라우저로 잰다.
import fs from 'node:fs'
import path from 'node:path'
import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import type { ChapterAudio } from '@/lib/workspace/chapter-audio'

import { FloatingAudioPlayer, type AudioSource } from '../FloatingAudioPlayer'

const chapter = {
  url: '/a1.mp3', title: 'A', reader: 'R', secs: 60, librivoxUrl: null, consistency: 'solo', sectionNumber: 1,
  parts: [{ url: '/a1.mp3', title: 'A1', reader: 'R', secs: 60 }, { url: '/a2.mp3', title: 'A2', reader: 'R', secs: 60 }],
} as unknown as ChapterAudio
const html = (source: AudioSource) =>
  renderToString(<FloatingAudioPlayer sentences={[]} onClose={() => {}} isVisible chapterAudio={chapter} source={source} onSourceChange={() => {}} />)

describe('첫 렌더 — 실패 안내 없음, 상태 영역은 미리 있다', () => {
  it.each(['librivox', 'browser'] as const)('%s', (source) => {
    const h = html(source)
    expect(h).toContain('role="status" data-testid="librivox-status"')
    expect(h).not.toContain('재생하지 못했어요')
    expect(h).not.toContain('librivox-retry')
  })
})

describe('결선 — 거부를 삼키지 않고 지금 소스에만 묶는다', () => {
  const code = fs.readFileSync(path.join(__dirname, '../FloatingAudioPlayer.tsx'), 'utf8').replace(/\r\n/g, '\n')
  const body = code.slice(code.indexOf('function LibriVoxBody('))
  it('수동 · 다음 파트 재생이 모두 attemptPlay 를 거친다(맨 play 호출 · 빈 catch 없음)', () => {
    expect(body.match(/attemptPlay\(el\)/g)).toHaveLength(3)
    expect(body.match(/el\.play\(\)/g)).toHaveLength(1)
    expect(body).not.toContain('void el.play()')
    expect(body).not.toContain('p.catch(() => {})')
  })
  it('늦은 거부는 세대 · 활성 · 소스가 모두 같을 때만 실패로', () => {
    expect(body).toContain('if (gen !== playGen.current || !activeRef.current || srcRef.current !== src) return')
  })
  it('소스 · 파트 · 활성 전환과 언마운트가 세대를 올리고 실패를 비운다', () => {
    expect(body).toMatch(/playGen\.current\+\+\s+setFailedSrc\(null\)\s+\/\/[^\n]*\n\s+if \(!active\) autoPlayNextRef\.current = false\s+\}, \[currentPart\?\.url, active\]\)/)
    expect(body).toMatch(/useEffect\(\(\) => \(\) => \{\s+playGen\.current\+\+\s+\}, \[\]\)/)
  })
  it('네이티브 미디어 오류는 활성일 때 지금 소스 실패, 정상 play 이벤트는 안내를 지운다', () => {
    expect(body).toContain("el.addEventListener('error', onError)")
    expect(body).toContain("el.removeEventListener('error', onError)")
    expect(body).toMatch(/const onError = \(\) => \{\s+if \(!activeRef\.current\) return/)
    expect(body).toMatch(/const onPlay = \(\) => \{\s+setPlaying\(true\)\s+setFailedSrc\(null\)/)
  })
  it('숨김(소스 browser · 마운트 유지) 중에는 ended · 자동 다음 파트 · play 가 모두 멈춘다', () => {
    expect(body).toMatch(/const onEnded = \(\) => \{\s+\/\/[^\n]*\n\s+if \(!activeRef\.current\) return\s+if \(partIdxRef/)
    expect(body).toMatch(/autoPlayNextRef\.current = false\s+if \(!activeRef\.current\) return\s+el\.playbackRate = rateRef\.current/)
    expect(body).toMatch(/function attemptPlay\(el: HTMLAudioElement\) \{\s+if \(!activeRef\.current\) return/)
    expect(body).toMatch(/if \(!active\) autoPlayNextRef\.current = false\s+\}, \[currentPart\?\.url, active\]\)/)
  })
  it('다시 시도는 학습자 단추로만 · 같은 지금 소스 · 44px · 보이는 초점 · 자동 재시도 없음', () => {
    expect(body).toContain("if (!el || !failedSrc || failedSrc !== currentPart?.url) return")
    expect(body).toContain('min-h-[44px] min-w-[44px]')
    expect(body).toMatch(/data-testid="librivox-retry"\s+className=\{`[^`]*\$\{RING\}/)
    expect(body.match(/(?<!function )retry\(\)/g) ?? []).toHaveLength(0)
    expect(body).toContain('onClick={retry}')
    expect(body).not.toMatch(/setTimeout|setInterval|fetch\(|localStorage/)
  })
})
