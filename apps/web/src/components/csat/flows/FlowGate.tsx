// apps/web/src/components/csat/flows/FlowGate.tsx
'use client'
// 대문 자리 — 처음 온 사람에게는 펼쳐 자동 재생, 끝까지 봤거나 「건너뛰기」 를 누르면 한 줄 띠(제목 + 「다시 보기」)로 접힌다.
// 접힘은 보는 사람 기기에만 기억한다(읽기 · 쓰기 try/catch · 저장소가 없어도 정상). 「다시 보기」 는 전체 화면 팝업.
import { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'

import { track } from '@/lib/analytics/client'
import { useCloseOnBack } from '@/lib/ui/use-close-on-back'
import { useFocusTrap } from '@/lib/ui/use-focus-trap'

import { RefFlow, type FlowKind } from './RefFlow'
import { FilmNarration } from './FilmNarration'
import s from './flows.module.css'

export const FLOW_TITLE: Record<FlowKind, string> = {
  map: '학습지도는 어떻게 데려가나', kice: '기출분석은 무엇을 남기나',
  library: '책 한 권이 내 영어가 되기까지', wordvault: '외운 단어가 시험장에서 떠오르게', arcade: '게임 한 판이 복습 한 바퀴',
}
export const FLOW_CTA: Record<FlowKind, { label: string; href: string }> = {
  // 오늘 꼭지가 있으면 「길」 이 그 꼭지를 맨 위에 둔다 — 대문은 그 자리로 보낸다(실제 꼭지 연결은 다음 차수)
  map: { label: '오늘 꼭지 열기', href: '/csat/goal' },
  // 첫 문항 = 이어서 할 묶음(seq 12 A1 — 옛 /csat/dissect 길 정리)
  kice: { label: '첫 문항 열기', href: '/csat/bundle' },
  library: { label: '내 수준 책 고르기', href: '/library/books' },
  wordvault: { label: '오늘의 단어 시작', href: '/wordvault/study' },
  arcade: { label: '오늘의 한 판', href: '/arcade#bay-today' },
}
const KEY = (k: FlowKind) => `csat-flow-${k}`
const read = (k: FlowKind) => { try { return localStorage.getItem(KEY(k)) === 'folded' } catch { return false } }
const fold = (k: FlowKind) => { try { localStorage.setItem(KEY(k), 'folded') } catch { /* 저장 못 해도 이번 화면은 접힌다 */ } }

/** 전체 화면 다시 보기 — ESC · 뒤로 가기 · 바깥 누름으로 닫힘 · 초점 가두기 · 닫으면 연 자리로 초점 복귀(useFocusTrap) */
export function FlowDialog({ kind, onClose, words }: { kind: FlowKind; onClose: () => void; words?: 'v2' }) {
  const ref = useRef<HTMLDivElement>(null)
  useCloseOnBack(true, onClose)
  useFocusTrap(true, ref)
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); onClose() } }
    const old = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    document.addEventListener('keydown', esc)
    return () => { document.body.style.overflow = old; document.removeEventListener('keydown', esc) }
  }, [onClose])
  return (<>
    <div className={s.backdrop} onMouseDown={onClose} />
    <div ref={ref} className={s.dialog} role="dialog" aria-modal="true" aria-label={FLOW_TITLE[kind]} tabIndex={-1} data-testid={`flow-${kind}-dialog`}>
      <div className={s.dialogHead}><h2>{FLOW_TITLE[kind]}</h2><button type="button" className={s.close} onClick={onClose} aria-label="닫기"><X size={18} aria-hidden /></button></div>
      <div className={s.dialogBody}><RefFlow kind={kind} cta={FLOW_CTA[kind]} full words={words} /></div>
    </div>
  </>)
}

/** 한 줄 띠 — 제목 + 「다시 보기」 */
export function FlowBand({ kind, words }: { kind: FlowKind; words?: 'v2' }) {
  const [open, setOpen] = useState(false)
  return (<>
    <div className={s.band} data-testid={`flow-${kind}-band`}>
      <span className={s.bandTitle}>{FLOW_TITLE[kind]}</span>
      <button type="button" className={s.bandBtn} aria-haspopup="dialog" onClick={() => setOpen(true)}>다시 보기</button>
    </div>
    {open ? <FlowDialog kind={kind} words={words} onClose={() => setOpen(false)} /> : null}
  </>)
}

/** 각 메뉴 첫 탭의 맨 위 */
/** bandless — 접힌 상태의 한 줄 띠를 그리지 않는다(「다시 보기」를 화면이 제목 줄의 작은 링크로 따로 둘 때) */
/** cut='first' — 학습지도 첫 진입 8장면: 끝 장면이 잠시 머문 뒤 접혀 아래 첫 화면의 예시 길이 그 자리를 잇는다.
 *  remember=false — 접힘을 기기에 쓰지 않는다(개발 미리보기) · forceOpen — 기기 기억과 무관하게 펼친다(개발 미리보기) */
export function FlowGate({ kind, cta, bandless = false, cut, words, remember = true, forceOpen = false }: { kind: FlowKind; cta?: { label: string; href: string }; bandless?: boolean; cut?: 'first'; words?: 'v2'; remember?: boolean; forceOpen?: boolean }) {
  // 서버 그림과 같게 — 처음에는 띠로 그리고, 기기 기억을 읽은 뒤 처음 온 사람에게만 펼친다
  const [state, setState] = useState<'band' | 'open'>('band')
  useEffect(() => { if (forceOpen || !read(kind)) setState('open') }, [kind, forceOpen])
  const timer = useRef<number | null>(null)
  useEffect(() => () => { if (timer.current !== null) window.clearTimeout(timer.current) }, [])
  const keep = () => { if (remember) fold(kind) }
  // 학습지도 첫 진입 8장면판만 — 필름이 알린 장면의 내레이션을 필름 아래 자막으로
  const narrate = kind === 'map' && cut === 'first'
  const [scene, setScene] = useState(0)
  if (state === 'band') return bandless ? null : <FlowBand kind={kind} words={words} />
  // 학습지도 새 화면의 첫 진입 영상만 잰다 — 끝까지 = 8 · 건너뜀 = 누른 때의 장면 번호(RefFlow onSkip 인자 · 못 읽었으면 0)
  const film = (how: 'ended' | 'skipped', at = 0) => { if (kind === 'map' && words === 'v2') track({ name: 'csat_guide_film', props: { how, scene: how === 'ended' ? 8 : Math.max(0, Math.min(99, Math.round(at))) } }) }
  const onEnd = () => {
    film('ended')
    keep()
    // 첫 진입판: 끝 장면(예시 길)을 잠시 보여 준 뒤 접는다 — 같은 길이 바로 아래 첫 화면에 「예시」로 남아 있다
    if (cut === 'first' && timer.current === null) timer.current = window.setTimeout(() => { timer.current = null; setState('band') }, 2600)
  }
  return (
    <div style={{ marginBottom: 16 }}>
      <RefFlow kind={kind} cut={cut} boxed={cut === 'first'} words={words} cta={cta ?? FLOW_CTA[kind]} onEnd={onEnd} onSkip={(at) => { film('skipped', at); keep(); setState('band') }} onScene={narrate ? (n) => setScene(n) : undefined} />
      {narrate ? <FilmNarration scene={scene} /> : null}
    </div>
  )
}
