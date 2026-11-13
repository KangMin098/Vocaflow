// apps/web/src/components/echo/__tests__/echo-finish-next.test.tsx
// 마지막 문장을 채점받은 뒤 「다음」이 꺼진 채 길이 끊기지 않는다 — 받아쓰기 · 오늘 학습 · 읽던 글로 잇는다.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/echo/audio-recorder', () => ({}))
vi.mock('@/lib/echo/save-attempt', () => ({ saveEchoAttempt: vi.fn(), finalizeEchoSession: vi.fn() }))
vi.mock('@/lib/echo/record-sound', () => ({ loadSoundLemmas: vi.fn(), recordEchoSound: vi.fn() }))
vi.mock('@/lib/echo/piper-tts', () => ({ isPiperSupported: () => false, DEFAULT_PIPER_VOICE: 'x' }))
vi.mock('@/lib/workspace/speech-recognition', () => ({ isSpeechRecognitionSupported: () => false }))

import { EchoFinishNext } from '../EchoMatchPlayer'

describe('EchoFinishNext', () => {
  it('받아쓰기 · /hub · 읽던 글 세 갈래를 낸다', () => {
    const html = renderToStaticMarkup(<EchoFinishNext textId="t-1" dictationHref="/dictate/setup?text=t-1" />)
    expect(html).toContain('href="/dictate/setup?text=t-1"')
    expect(html).toContain('href="/hub"')
    expect(html).toContain('href="/text/t-1?mode=read"')
  })

  it('플레이어는 마지막 문장 · 채점 상태에서만 그린다', () => {
    const c = readFileSync(join(__dirname, '../EchoMatchPlayer.tsx'), 'utf8').replace(/\r\n/g, '\n')
    expect(c).toMatch(/phase === 'scored' && currentIdx === last && \(\s*<EchoFinishNext textId=\{textId\} dictationHref=\{dictationHref\} \/>/)
  })
})
