// apps/web/src/components/kids/app/ParentalGate.tsx
'use client'
// 패드 앱 보호자 관문: 앱 밖으로 나가는 링크(원작 출처 등)는 어른 확인 뒤에만 연다.
// 아이용 앱 스토어 정책(Apple Kids · Google Families)의 「외부 링크 전 보호자 확인」을 맞춘다.
// 화면 안의 모든 외부 <a> 를 클릭 캡처 단계에서 가로채므로 화면 컴포넌트는 고칠 필요가 없다.
import { createContext, useCallback, useContext, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { ShieldCheck, X } from 'lucide-react'

export interface GateQuestion { a: number; b: number }

/** 두 자리 × 한 자리 곱셈(13~19 × 6~9): 구구단을 막 배운 아이는 풀기 어렵고 어른은 바로 푼다. */
export function makeGateQuestion(random: () => number = Math.random): GateQuestion {
  return { a: 13 + Math.floor(random() * 7), b: 6 + Math.floor(random() * 4) }
}

/** 앱 밖으로 나가는 주소인가: 같은 앱의 경로·해시만 안이고, 나머지(다른 사이트·mailto·intent·market·스토어 등)는 모두 밖이다. */
export function isExternalHref(href: string, here: string): boolean {
  try {
    const url = new URL(href, here)
    if (url.protocol === 'javascript:') return false
    return url.protocol !== new URL(here).protocol || url.origin !== new URL(here).origin
  } catch { return true }
}

/** 셸의 「뒤로」(안드로이드 뒤로 가기)가 먼저 닫을 창이 있는지 묻는 이벤트. 닫았으면 preventDefault. */
export const PLAY_BACK_EVENT = 'everyen-play-back'

/** 어른 확인 뒤에만 열 수 있는 것(보호자 메뉴 등)을 화면이 요청한다. */
const GateContext = createContext<(onPass: () => void, reason?: string) => void>(() => {})
export const useParentalGate = () => useContext(GateContext)

export function ParentalGate({ open, question = makeGateQuestion, children }: { open: (url: string) => void; question?: () => GateQuestion; children: ReactNode }) {
  const [pending, setPending] = useState<{ pass: () => void; reason: string; q: GateQuestion } | null>(null)
  const [wrong, setWrong] = useState(false)
  const card = useRef<HTMLFormElement>(null)
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const click = (event: MouseEvent) => {
      const anchor = (event.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null
      // 포털로 그린 링크도 잡도록 문서 전체를 본다(관문 카드 자신만 뺀다).
      if (!anchor || card.current?.contains(anchor)) return
      const href = anchor.getAttribute('href') ?? ''
      if (!isExternalHref(href, location.href)) return
      event.preventDefault(); event.stopPropagation()
      const url = new URL(href, location.href).toString()
      setWrong(false)
      setPending({ pass: () => open(url), reason: '앱 밖 웹사이트로 나가요.', q: question() })
    }
    document.addEventListener('click', click, true)
    // 화면 코드가 window.open 으로 여는 외부 주소도 같은 관문을 지난다.
    const original = window.open
    window.open = ((target?: string | URL) => {
      const href = target ? String(target) : ''
      if (href && isExternalHref(href, location.href)) { setWrong(false); setPending({ pass: () => open(new URL(href, location.href).toString()), reason: '앱 밖 웹사이트로 나가요.', q: question() }); return null }
      return original.call(window, target as string)
    }) as typeof window.open
    return () => { document.removeEventListener('click', click, true); window.open = original }
  }, [question, open])
  useEffect(() => {
    if (!pending) return
    const back = (event: Event) => { event.preventDefault(); setPending(null) }
    window.addEventListener(PLAY_BACK_EVENT, back)
    return () => window.removeEventListener(PLAY_BACK_EVENT, back)
  }, [pending])
  const ask = useCallback((pass: () => void, reason = '보호자만 쓰는 곳이에요.') => { setWrong(false); setPending({ pass, reason, q: question() }) }, [question])
  useEffect(() => { if (pending) input.current?.focus() }, [pending])

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!pending) return
    const answer = Number(new FormData(event.currentTarget).get('answer'))
    if (answer === pending.q.a * pending.q.b) { const { pass } = pending; setPending(null); pass(); return }
    // 틀리면 새 문제(같은 문제를 찍어 맞히지 못하게).
    setWrong(true); setPending({ ...pending, q: question() })
    if (input.current) input.current.value = ''
  }

  return <GateContext.Provider value={ask}>
    {children}
    {pending && <div className="play-gate" role="dialog" aria-modal="true" aria-labelledby="play-gate-title" onKeyDown={event => { if (event.key === 'Escape') setPending(null) }}>
      <form ref={card} className="play-gate-card" onSubmit={submit}>
        <h2 id="play-gate-title"><ShieldCheck aria-hidden /> 보호자 확인</h2>
        <p className="break-keep">{pending.reason} 어른이 답을 적어 주세요.</p>
        <label>{pending.q.a} × {pending.q.b} = <input ref={input} name="answer" inputMode="numeric" pattern="[0-9]*" autoComplete="off" required aria-describedby={wrong ? 'play-gate-wrong' : undefined} /></label>
        {wrong && <p id="play-gate-wrong" role="alert">답이 달라요. 새 문제예요.</p>}
        <div className="play-gate-actions">
          <button type="button" className="kids-button" onClick={() => setPending(null)} aria-label="닫기"><X aria-hidden /></button>
          <button type="submit" className="kids-button">열기</button>
        </div>
      </form>
    </div>}
  </GateContext.Provider>
}
