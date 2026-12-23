// apps/web/src/components/csat/imprint/ImprintGate.tsx
'use client'
// 각인 층 대문(seq 12 A1) — `/csat` 홈 맨 위. 대문 필름 + 손으로 해 보는 네 동작.
//   · 처음 온 사람: 필름을 펼쳐 자동 재생. 끝까지 봤거나 「건너뛰기」 면 필름 자리가 한 줄 띠(뿌리 넷 아이콘 + 「다시 보기」)로 접힌다.
//   · 손동작은 넷을 다 할 때까지 띠 아래에 남는다. 다 한 뒤 다음 방문부터는 띠 하나만.
//   · 기억은 기기에만(FlowGate 와 같은 읽기 · 쓰기 — try/catch · 저장소가 없어도 정상). 서버 그림은 띠로 시작하고 기기 기억을 읽은 뒤 펼친다.
import { useCallback, useEffect, useState } from 'react'

import { track } from '@/lib/analytics/client'
import { IMPRINT_ROOTS, LEDGER_TYPE_COUNT, ROOT_IDS, type RootId } from '@/lib/csat/imprint/roots'

import { GateFilm, koCount, koDet } from './GateFilm'
import { RootHands } from './RootHands'
import { RootGlyph } from './root-glyph'
import g from './gate.module.css'
import s from './imprint.module.css'

const FILM_KEY = 'csat-imprint-film'
const HANDS_KEY = 'csat-imprint-hands'

export function readGateMemory(): { filmFolded: boolean; hands: Set<RootId> } {
  let filmFolded = false
  let hands = new Set<RootId>()
  try {
    filmFolded = localStorage.getItem(FILM_KEY) === 'folded'
    const raw = localStorage.getItem(HANDS_KEY) ?? ''
    hands = new Set(raw.split(',').filter((x): x is RootId => (ROOT_IDS as readonly string[]).includes(x)))
  } catch { /* 저장소 없음 — 처음 온 사람으로 본다 */ }
  return { filmFolded, hands }
}
const write = (k: string, v: string) => { try { localStorage.setItem(k, v) } catch { /* 저장 못 해도 이번 화면은 그대로 */ } }

export function ImprintGate({ firstHref }: { firstHref: string }) {
  // 서버 그림과 같게 — 처음에는 띠, 기억을 읽은 뒤 정한다
  const [ready, setReady] = useState(false)
  const [film, setFilm] = useState<'band' | 'open'>('band')
  const [autoPlay, setAutoPlay] = useState(false)
  const [hands, setHands] = useState<Set<RootId>>(new Set())
  /** 이번 방문에 손동작을 보이는가 — 이전 방문에 넷을 다 했으면 띠만 */
  const [handsShown, setHandsShown] = useState(false)
  useEffect(() => {
    const m = readGateMemory()
    setHands(m.hands)
    setHandsShown(m.hands.size < ROOT_IDS.length)
    if (!m.filmFolded) { setFilm('open'); setAutoPlay(true) }
    setReady(true)
    track({ name: 'csat_imprint', props: { part: 'film', act: 'shown', root: 'none' } })
  }, [])

  const fold = useCallback(() => { write(FILM_KEY, 'folded'); setFilm('band') }, [])
  const onDone = useCallback((id: RootId) => {
    setHands((prev) => {
      const next = new Set(prev).add(id)
      write(HANDS_KEY, ROOT_IDS.filter((x) => next.has(x)).join(','))
      return next
    })
  }, [])
  const reopen = () => { setAutoPlay(true); setFilm('open'); setHandsShown(true); track({ name: 'csat_imprint', props: { part: 'film', act: 'open', root: 'none' } }) }

  return (
    <div className={`${s.imprint} ${g.gate}`} data-testid="imprint-gate" data-film={film} data-ready={ready}>
      {film === 'open' ? (
        <>
          <div>
            <h2 className={g.title}>기출은 {LEDGER_TYPE_COUNT}유형이 아니라 {koDet(IMPRINT_ROOTS.length)} 가지 손동작입니다</h2>
            <p className={`${g.sub} break-keep`}>유형마다 따로 외우지 않고, 출제자의 같은 손버릇을 몸에 붙입니다.</p>
          </div>
          <GateFilm autoPlay={autoPlay} onEnd={fold} onSkip={fold} />
        </>
      ) : (
        <div className={g.band} data-testid="imprint-gate-band">
          <span className={g.bandGlyphs} aria-hidden="true">{IMPRINT_ROOTS.map((r) => <span key={r.id}><RootGlyph root={r.id} /></span>)}</span>
          <span className={`${g.bandText} break-keep`}>유형 {LEDGER_TYPE_COUNT}개, 푸는 손은 {koCount(IMPRINT_ROOTS.length)}</span>
          <button type="button" className={g.bandBtn} onClick={reopen} data-testid="imprint-gate-reopen">다시 보기</button>
        </div>
      )}
      {handsShown ? <RootHands done={hands} onDone={onDone} firstHref={firstHref} /> : null}
    </div>
  )
}
