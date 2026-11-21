// apps/web/tests/e2e-lineart/fake-tts.ts
// 결정적 가짜 speechSynthesis — 헤드리스 브라우저의 실제 음성은 목소리 유무 · 길이가 환경마다 달라 비교가 흔들린다.
// speak(u) 는 onstart 만 부르고, 문장 끝(onend)은 테스트가 window.__fakeTts.end() 로 직접 낸다.
// cancel() 은 진행 중 발화를 조용히 버린다(이벤트 없음). OFF · ON 이 같은 가짜를 쓰므로 비교는 공정하다.
import type { Page } from '@playwright/test'

export async function installFakeTts(page: Page): Promise<void> {
  await page.addInitScript(() => {
    type U = { onstart?: (() => void) | null; onend?: (() => void) | null; onerror?: (() => void) | null; text?: string }
    let current: U | null = null
    let paused = false
    const spoken: string[] = []
    const synth = {
      get speaking() { return current !== null },
      get paused() { return paused },
      pending: false,
      onvoiceschanged: null,
      speak(u: U) {
        current = u
        paused = false
        spoken.push(String(u.text ?? '').slice(0, 30))
        setTimeout(() => u.onstart?.(), 0)
      },
      cancel() { current = null; paused = false },
      pause() { paused = true },
      resume() { paused = false },
      getVoices() { return [] },
      addEventListener() {},
      removeEventListener() {},
    }
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: synth })
    ;(window as unknown as { __fakeTts: unknown }).__fakeTts = {
      end() { const u = current; current = null; u?.onend?.() },
      spoken,
    }
  })
}

export async function endUtterance(page: Page): Promise<void> {
  await page.evaluate(() => (window as unknown as { __fakeTts: { end(): void } }).__fakeTts.end())
  await page.waitForTimeout(150)
}
