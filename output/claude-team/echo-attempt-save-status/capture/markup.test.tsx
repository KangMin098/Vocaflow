// output/claude-team/echo-attempt-save-status/capture/markup.test.tsx — renders real ScoreCard + AttemptSaveNotice markup for the PC capture
import { writeFileSync } from 'node:fs'
import { renderToStaticMarkup } from 'react-dom/server'
import { it, vi } from 'vitest'
vi.mock('@/lib/echo/audio-recorder', () => ({}))
vi.mock('@/lib/echo/save-attempt', () => ({ saveEchoAttempt: vi.fn(), finalizeEchoSession: vi.fn() }))
vi.mock('@/lib/echo/record-sound', () => ({ loadSoundLemmas: vi.fn(), recordEchoSound: vi.fn() }))
vi.mock('@/lib/echo/piper-tts', () => ({ isPiperSupported: () => false, DEFAULT_PIPER_VOICE: 'x' }))
vi.mock('@/lib/workspace/speech-recognition', () => ({ isSpeechRecognitionSupported: () => false }))
import { AttemptSaveNotice } from 'D:/workspace/vocaflow-echo-save/apps/web/src/components/echo/EchoMatchPlayer'
import { ScoreCard } from 'D:/workspace/vocaflow-echo-save/apps/web/src/components/echo/ScoreCard'
it('markup', () => {
  const score = { pitch: 72, energy: 80, timing: 65, overall: 73 } as never
  const card = renderToStaticMarkup(<ScoreCard score={score} feedback="좋아요" tone="good" />)
  const n = renderToStaticMarkup(<AttemptSaveNotice state={{ kind: 'failed', retrying: false }} onRetry={() => undefined} />)
  const r = renderToStaticMarkup(<AttemptSaveNotice state={{ kind: 'failed', retrying: true }} onRetry={() => undefined} />)
  writeFileSync('D:/workspace/vocaflow-echo-save/output/claude-team/echo-attempt-save-status/capture/markup.html', '<div class="mx-auto flex max-w-[720px] flex-col gap-4 p-6" id="scored">' + card + n + '<button type="button" id="next" class="inline-flex min-h-[44px] items-center rounded-[var(--r-md)] bg-[var(--p)] px-3 py-2 font-display text-[12px] font-[700] text-[var(--on-p)]">다음</button></div><div class="mx-auto max-w-[720px] p-6" id="retrying">' + r + '</div>')
})
