// apps/web/src/components/csat/imprint/ImprintBoard.tsx
'use client'

// **각인판 + 다시 떠올리기**(seq 12 A4 · 시안 4) — `/csat` 홈, 대문 띠 바로 아래. 인자 없이 쓴다(기록은 이 안에서 읽는다).
//   기둥 = 뿌리 넷(원장 roots.json) · 칸 = 원장 유형 · 막대 세 칸 = ① 한 줄 채움 ② 전이 문항 혼자 맞힘 ③ 며칠 뒤 다시 떠올림(`lib/csat/imprint/board.ts`).
//   만나지 않은 유형은 점선이고 한 줄은 보이지 않는다. 차례가 된 칸은 테두리가 뛴다(모션 줄이기면 굵은 고정 테두리).
//   차례 칸을 누르면 그 유형의 한 줄 **하나만** 서버에서 받아(채운 유형만 준다 · `/api/csat/imprint?type=`) 한 곳을 비워 연다.
//   조각을 골라 넣는다 — 틀린 조각은 튀어 돌아오고 자막이 원장 `why` 한 문장을 말한다(정오 색 없음 · `Takeaway` recall 과 같은 동작).
//   맞게 넣으면 각인 기록(기기 → `/api/csat/state` 사본)에 횟수 하나 · 다음 차례(1 · 3 · 7 · 21일)가 잡힌다. 숙달로 세지 않는다.
import { useCallback, useEffect, useRef, useState } from 'react'

import { track } from '@/lib/analytics/client'
import type { DissectionRecord } from '@/lib/csat/dissect'
import { boardOf, dueCells, recallFormFor, recordRecall, seedImprint, type BoardCell } from '@/lib/csat/imprint/board'
import { IMPRINT_ROOTS, LEDGER_TYPE_COUNT, typeName } from '@/lib/csat/imprint/roots'
import { toolBuildOf } from '@/lib/csat/imprint/tool-scene'
import { updateDissectionRecord } from '@/lib/csat/session/store'
import { lineParts, type Takeaway, type TakeawayFill } from '@/lib/csat/takeaway-core'
import { bankOf } from '@/components/csat/bundle/Takeaway'
import { useCsatRecord } from '@/components/csat/home/useCsatRecord'

import { ImprintCaption } from './root-glyph'
import { ToolBuildView } from './ToolScene'
import s from './imprint.module.css'
import b from './imprint-board.module.css'

/** 다시 떠올리기에 받는 한 줄 — 서버가 채운 유형 하나만 준다 */
interface RecallLine {
  core: string
  method: string
  line: string
  fill: TakeawayFill
}

type Server = { transfer: string[]; recallable: string[] | undefined }
type Open =
  | { type: string; status: 'loading' }
  | { type: string; status: 'error' | 'denied' }
  | { type: string; status: 'ready'; t: RecallLine; done: boolean; no: string | null; saveFailed: boolean }

const CAP = {
  loading: '기록을 읽고 있어요.',
  due: '테두리가 뛰는 유형은 오늘 다시 떠올릴 차례예요. 눌러 보세요.',
  some: '한 줄을 채운 유형은 며칠 뒤 다시 떠올릴 차례가 와요.',
  none: '아직 채운 한 줄이 없어요. 문항을 판단하고 한 줄을 채우면 칸이 차요.',
  open: '한 줄을 보여 주지 않습니다. 먼저 떠올려 고르세요.',
  fetching: '한 줄을 꺼내고 있어요.',
  error: '한 줄을 불러오지 못했어요. 잠시 뒤 다시 눌러 주세요.',
  denied: '이 한 줄은 아직 서버 기록에 없어요. 잠시 뒤 다시 눌러 주세요.',
  first: '떠올렸습니다. 막대가 한 칸 찼고, 다음 차례는 더 멀리 잡힙니다.',
  again: '떠올렸습니다. 다음 차례는 더 멀리 잡힙니다.',
  saveFailed: '이 기기에 저장하지 못했어요. 다시 골라 주세요.',
}
/** 조각 차례 — 묶음 「가져갈 한 줄」 떠올리기와 같은 섞음(`bankOf`, 첫 빈 곳 하나) */
const bankFor = (fill: TakeawayFill): string[] => bankOf({ fill } as Takeaway, [0])
const OTHER = '그 말도 이 한 줄에 들어가요. 지금 빈 곳은 다른 자리예요.'

function dayLabel(iso: string, now: number): string {
  const d = Math.ceil((Date.parse(iso) - now) / 86_400_000)
  return d <= 1 ? '내일' : `${d}일 뒤`
}

export function ImprintBoard({ onDueCount }: { /** 차례 칸 수가 바뀔 때 — 홈이 다른 채운 단추를 낮출 때 쓴다(없어도 된다) */ onDueCount?: (n: number) => void } = {}) {
  const rec = useCsatRecord({ readOnly: true })
  const [record, setRecord] = useState<DissectionRecord | null>(null)
  const [now, setNow] = useState(0)
  const [server, setServer] = useState<Server | null>(null)
  const [open, setOpen] = useState<Open | null>(null)
  const [caption, setCaption] = useState<string | null>(null)
  const [showAll, setShowAll] = useState(false)
  const recallRef = useRef<HTMLDivElement | null>(null)
  const shown = useRef(false)

  // 기록 — 채웠지만 차례가 없는 유형에 첫 차례(1일 뒤)를 잡는다(멱등: 바뀔 것이 없으면 저장하지 않는다)
  useEffect(() => {
    if (!rec) return
    let alive = true
    const at = Date.now()
    void updateDissectionRecord((r) => seedImprint(r, at)).then(({ record: r }) => {
      if (!alive) return
      setRecord(r)
      setNow(at)
    }).catch(() => {
      if (!alive) return
      setRecord(rec.record)
      setNow(at)
    })
    return () => {
      alive = false
    }
  }, [rec])

  // 막대 ② — 서버 판단 기록(로그인 · 본인만). 못 읽으면 ② 칸을 비운 채 둔다(만들어 채우지 않는다)
  useEffect(() => {
    let alive = true
    fetch('/api/csat/imprint', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((j: { ok?: boolean; transfer?: unknown; recallable?: unknown } | null) => {
        if (!alive) return
        const list = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : undefined)
        setServer(j?.ok ? { transfer: list(j.transfer) ?? [], recallable: list(j.recallable) } : { transfer: [], recallable: undefined })
      })
      .catch(() => {
        if (alive) setServer({ transfer: [], recallable: undefined })
      })
    return () => {
      alive = false
    }
  }, [])

  const ready = record !== null && server !== null
  const board = ready ? boardOf(record, server.transfer, now, server.recallable) : null
  const due = board ? dueCells(board) : []
  const filledCount = board ? board.reduce((n, c) => n + c.cells.filter((x) => x.seg[0]).length, 0) : 0

  useEffect(() => {
    if (!ready) return
    onDueCount?.(due.length)
    if (!shown.current) {
      shown.current = true
      track({ name: 'csat_imprint', props: { part: 'board', act: 'shown', root: 'none' } })
    }
  }, [ready, due.length, onDueCount])

  const baseCaption = !ready ? CAP.loading : due.length ? CAP.due : filledCount ? CAP.some : CAP.none

  const press = useCallback(async (cell: BoardCell) => {
    if (!cell.met) {
      setOpen(null)
      setCaption(`${typeName(cell.typeId)}은(는) 아직 만나지 않았어요. 한 줄은 그 유형 문항을 판단한 뒤에 생겨요.`)
      return
    }
    if (!cell.due) {
      setOpen(null)
      const when = cell.entry ? dayLabel(cell.entry.due, now) : null
      setCaption(cell.seg[0] ? `${typeName(cell.typeId)}의 한 줄은 채운 상태예요.${when ? ` 다시 떠올릴 차례는 ${when}예요.` : ''}` : `${typeName(cell.typeId)}은(는) 한 줄을 아직 채우지 않았어요.`)
      return
    }
    setOpen({ type: cell.typeId, status: 'loading' })
    setCaption(CAP.fetching)
    track({ name: 'csat_imprint', props: { part: 'board', act: 'open', root: cell.root } })
    try {
      const res = await fetch(`/api/csat/imprint?type=${encodeURIComponent(cell.typeId)}`, { cache: 'no-store' })
      const j = (await res.json().catch(() => null)) as { ok?: boolean; takeaway?: RecallLine } | null
      if (res.status === 403) {
        setOpen({ type: cell.typeId, status: 'denied' })
        setCaption(CAP.denied)
        return
      }
      const t = j?.ok ? j.takeaway : null
      if (!t?.fill?.holes?.length || !t.line) throw new Error('no line')
      setOpen({ type: cell.typeId, status: 'ready', t, done: false, no: null, saveFailed: false })
      setCaption(CAP.open)
      requestAnimationFrame(() => recallRef.current?.focus())
    } catch {
      setOpen({ type: cell.typeId, status: 'error' })
      setCaption(CAP.error)
    }
  }, [now])

  const pick = async (text: string) => {
    if (open?.status !== 'ready' || open.done) return
    const want = open.t.fill.holes[0]
    if (text !== want) {
      setOpen({ ...open, no: text })
      setCaption(open.t.fill.decoys.find((d) => d.text === text)?.why ?? OTHER)
      return
    }
    const at = Date.now()
    const { record: r, saved } = await updateDissectionRecord((x) => recordRecall(x, open.type, at))
    if (!saved) {
      setOpen({ ...open, saveFailed: true })
      setCaption(CAP.saveFailed)
      return
    }
    setRecord(r)
    setNow(at)
    setOpen({ ...open, done: true, no: null, saveFailed: false })
    setCaption((r.imprint?.[open.type]?.fills ?? 0) <= 1 ? CAP.first : CAP.again)
    const root = board?.find((c) => c.cells.some((x) => x.typeId === open.type))?.root ?? 'none'
    track({ name: 'csat_imprint', props: { part: 'board', act: 'recalled', root } })
  }

  const openCell = open && board ? board.flatMap((c) => c.cells).find((x) => x.typeId === open.type) ?? null : null
  // 만나지 않은 유형은 접어 둔다 — 빈 칸이 「오늘 할 한 가지」를 화면 아래로 밀지 않게(DESIGN §0 첫 화면)
  const unmet = board ? board.flatMap((c) => c.cells).filter((c) => !c.met).length : 0
  const form = openCell?.entry ? recallFormFor(openCell.entry.fills) : 'line'

  return (
    <section className={`${s.imprint} ${b.board}`} aria-labelledby="imprint-board-h" aria-busy={!ready} data-testid="imprint-board" data-due-count={due.length} data-ready={ready}>
      <div className={s.stage}>
        <div className={b.head}>
          <h2 id="imprint-board-h" className={`${b.title} break-keep`}>
            가져간 한 줄
            <span className={b.count}>{filledCount} / {LEDGER_TYPE_COUNT} 유형</span>
          </h2>
          {due.length ? (
            <button type="button" className={b.go} onClick={() => void press(due[0])} data-testid="imprint-board-go">
              다시 떠올리기 {due.length}
            </button>
          ) : null}
        </div>
        <p className={`${b.lead} break-keep`} data-testid="imprint-board-lead">유형 {LEDGER_TYPE_COUNT}개를 따로 외우는 대신, 도구 {IMPRINT_ROOTS.length}개를 내 기록으로 조립해요.</p>
        <ul className={`${b.legend} break-keep`} aria-label="막대 읽는 법">
          <li><span className={b.mini} data-n="1" aria-hidden="true"><i /><i /><i /></span>한 줄을 채움 = 받침</li>
          <li><span className={b.mini} data-n="2" aria-hidden="true"><i /><i /><i /></span>새 문항에 혼자 씀 = 움직임</li>
          <li><span className={b.mini} data-n="3" aria-hidden="true"><i /><i /><i /></span>며칠 뒤 다시 떠올림 = 등</li>
          {showAll ? <li><span className={b.mini} data-n="0" aria-hidden="true"><i /><i /><i /></span>점선 = 아직 만나지 않음</li> : null}
        </ul>
        <div className={b.grid}>
          {(board ?? boardOf({ formulas: [] }, [], 0)).map((col) => {
            const build = toolBuildOf(col)
            return (
            <div key={col.root} role="group" aria-labelledby={`imprint-col-${col.root}`}>
              <h3 id={`imprint-col-${col.root}`} className={`${b.colHead} break-keep`}>
                {col.name}
              </h3>
              {/* 내 기록으로 조립되는 도구 — 부품 셋은 아래 막대 셋과 같은 기록이다 */}
              <div className={b.tool}>
                <ToolBuildView root={col.root} build={build} />
                <p className={`${b.toolNext} break-keep`} data-testid={`tool-next-${col.root}`}>{ready ? build.say : ''}</p>
              </div>
              <ul className={b.col}>
                {col.cells.filter((cell) => showAll || cell.met).map((cell) => (
                  <li key={cell.typeId}>
                    <button
                      type="button"
                      className={b.cell}
                      data-testid={`imprint-cell-${cell.typeId}`}
                      data-state={cell.state}
                      data-due={cell.due}
                      aria-pressed={open?.type === cell.typeId}
                      aria-label={`${typeName(cell.typeId)} — 막대 ${cell.state}칸${cell.met ? '' : ' · 아직 만나지 않음'}${cell.due ? ' · 오늘 다시 떠올릴 차례' : ''}`}
                      disabled={!ready}
                      onClick={() => void press(cell)}
                    >
                      <span className={`${b.name} break-keep`}>{typeName(cell.typeId)}</span>
                      <span className={b.bar} aria-hidden="true">
                        {cell.seg.map((on, i) => <i key={i} data-on={on} />)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
            )
          })}
        </div>
        {unmet ? (
          <button type="button" className={`${b.more} break-keep`} aria-expanded={showAll} onClick={() => setShowAll((v) => !v)} data-testid="imprint-board-more">
            {showAll ? '아직 만나지 않은 유형 접기' : `아직 만나지 않은 유형 ${unmet}개 보기`}
          </button>
        ) : null}
        {open ? (
          <div ref={recallRef} className={b.recall} tabIndex={-1} role="region" aria-label={`${typeName(open.type)} 한 줄 떠올리기`} data-testid="imprint-recall" data-type={open.type} data-status={open.status} data-form={form} data-done={open.status === 'ready' && open.done}>
            <p className={`${b.recallName} break-keep`}>{typeName(open.type)}</p>
            {open.status === 'ready' ? (
              <>
                <p className={`${b.line} break-keep`} data-testid="imprint-recall-line">
                  {lineParts(open.t.line, open.t.fill.holes, [0]).map((p, i) =>
                    p.kind === 'text' ? (
                      <span key={i}>{p.text}</span>
                    ) : (
                      <span key={i} className={b.hole} data-filled={open.done} data-testid="imprint-recall-hole" aria-label={open.done ? undefined : '빈 곳'}>
                        {open.done ? p.text : ''}
                      </span>
                    ),
                  )}
                </p>
                {!open.done ? (
                  <div className={b.picks} role="group" aria-label="낱말 조각" data-testid="imprint-recall-picks">
                    {bankFor(open.t.fill).map((text) => (
                      <button
                        key={text}
                        type="button"
                        className={b.pick}
                        data-testid={`imprint-pick-${text}`}
                        data-back={open.no === text}
                        onAnimationEnd={() => setOpen((o) => (o && o.status === 'ready' && o.no === text ? { ...o, no: null } : o))}
                        onClick={() => void pick(text)}
                      >
                        {text}
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className={`${b.note} break-keep`} data-testid="imprint-recall-next">
                    {openCell?.entry ? `다음 차례는 ${dayLabel(openCell.entry.due, now)}예요.` : null}
                  </p>
                )}
              </>
            ) : null}
            <button type="button" className={b.close} onClick={() => { setOpen(null); setCaption(null) }} data-testid="imprint-recall-close">
              판으로 돌아가기
            </button>
          </div>
        ) : null}
      </div>
      <ImprintCaption testId="imprint-board-caption">{caption ?? baseCaption}</ImprintCaption>
    </section>
  )
}
