// apps/web/src/components/kids/app/ParentalGate.tsx
'use client'
// 패드 앱 보호자 관문: 앱 밖으로 나가는 링크(원작 출처 등)는 어른 확인 뒤에만 연다.
// 아이용 앱 스토어 정책(Apple Kids · Google Families)의 「외부 링크 전 보호자 확인」을 맞춘다.
// 화면 안의 모든 외부 <a> 를 클릭 캡처 단계에서 가로채므로 화면 컴포넌트는 고칠 필요가 없다.
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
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

export function ParentalGate({ open, question = makeGateQuestion, children }: { open: (url: string) => void; question?: () => GateQuestion; children: ReactNode }) {
  const [pending, setPending] = useState<{ url: string; q: GateQuestion } | null>(null)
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
      setWrong(false)
      setPending({ url: new URL(href, location.href).toString(), q: question() })
    }
    document.addEventListener('click', click, true)
    return () => document.removeEventListener('click', click, true)
  }, [question])
  useEffect(() => { if (pending) input.current?.focus() }, [pending])

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!pending) return
    const answer = Number(new FormData(event.currentTarget).get('answer'))
    if (answer === pending.q.a * pending.q.b) { open(pending.url); setPending(null); return }
    // 틀리면 새 문제(같은 문제를 찍어 맞히지 못하게).
    setWrong(true); setPending({ url: pending.url, q: question() })
    if (input.current) input.current.value = ''
  }

  return <>
    {children}
    {pending && <div className="play-gate" role="dialog" aria-modal="true" aria-labelledby="play-gate-title" onKeyDown={event => { if (event.key === 'Escape') setPending(null) }}>
      <form ref={card} className="play-gate-card" onSubmit={submit}>
        <h2 id="play-gate-title"><ShieldCheck aria-hidden /> 보호자 확인</h2>
        <p className="break-keep">앱 밖 웹사이트로 나가요. 어른이 답을 적어 주세요.</p>
        <label>{pending.q.a} × {pending.q.b} = <input ref={input} name="answer" inputMode="numeric" pattern="[0-9]*" autoComplete="off" required aria-describedby={wrong ? 'play-gate-wrong' : undefined} /></label>
        {wrong && <p id="play-gate-wrong" role="alert">답이 달라요. 새 문제예요.</p>}
        <div className="play-gate-actions">
          <button type="button" className="kids-button" onClick={() => setPending(null)} aria-label="닫기"><X aria-hidden /></button>
          <button type="submit" className="kids-button">열기</button>
        </div>
      </form>
    </div>}
  </>
}
