// apps/web/src/components/csat/roots/RootMap.tsx
'use client'

//
// **뿌리 화면**(INBOX 2026-12-06 18:15 ⓑ #6) — 유형 목록 위. 유형 26 위에 있는 공통 동작 넷(M2 뿌리)과 유형 연결.
// 읽는 판이 아니라 고르는 판이다: 뿌리를 고르면 이어진 유형이 켜지고(본 뿌리 · 걸음으로 끼는 것을 모양으로 가른다)
// 선이 그 유형까지 이어진다. 유형을 고르면 거꾸로 그 유형의 뿌리가 켜진다. 글은 고른 뿌리의 동작 한 문장뿐이다.
// 수치(문항 수 · 받침)는 싣지 않는다 — 빌드본(`lib/csat/method/ledger/roots.json`)에 없다.
// 접근성: 단추는 aria-pressed · 44px · 보이는 초점 · Esc 로 풀기. 색만으로 가르지 않는다(본 = 굵은 테 + 「본」 표지 · 낌 = 점선 테 + 「낌」 표지).
// 움직임 줄이기: 선 · 켜짐의 전환을 끈다(CSS).

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'

import { track } from '@/lib/analytics/client'
import { ROOTS, linkOf, type RootId, type RootsLedger } from '@/lib/csat/method/roots'

import styles from './root-map.module.css'

export interface RootMapType {
  id: string
  name: string
}

interface Line {
  key: string
  x1: number
  y1: number
  x2: number
  y2: number
  kind: 'home' | 'also'
}

export function RootMap({
  types,
  onRootChange,
  ledger = ROOTS,
}: {
  /** 화면 유형 목록(이름이 있는 것만) — 원장에 없는 유형은 판에 서지 않는다 */
  types: RootMapType[]
  /** 고른 뿌리가 바뀌면(없으면 null) — 아래 유형 목록이 같은 뿌리로 켜진다 */
  onRootChange?: (root: RootId | null, linked: ReadonlySet<string>) => void
  ledger?: RootsLedger
}) {
  const [root, setRoot] = useState<RootId | null>(null)
  const [typeFocus, setTypeFocus] = useState<string | null>(null)
  const [lines, setLines] = useState<Line[]>([])
  const boxRef = useRef<HTMLDivElement>(null)
  const rootRefs = useRef(new Map<RootId, HTMLButtonElement>())
  const typeRefs = useRef(new Map<string, HTMLButtonElement>())

  const shown = useMemo(() => types.filter((t) => ledger.types[t.id]), [types, ledger])
  const selected = ledger.roots.find((r) => r.id === root) ?? null
  const typeRoots = typeFocus ? ledger.types[typeFocus] ?? null : null

  const linkedOf = useCallback(
    (r: RootId | null) => new Set(r ? shown.filter((t) => linkOf(t.id, r, ledger) !== 'none').map((t) => t.id) : []),
    [shown, ledger],
  )

  const choose = (r: RootId) => {
    const next = root === r ? null : r
    setRoot(next)
    setTypeFocus(null)
    onRootChange?.(next, linkedOf(next))
    track({ name: 'csat_root_selected', props: { root: r, action: next ? 'select' : 'clear' } })
  }

  const chooseType = (id: string) => {
    setRoot(null)
    onRootChange?.(null, new Set())
    setTypeFocus((cur) => (cur === id ? null : id))
  }

  const clear = useCallback(() => {
    setRoot(null)
    setTypeFocus(null)
    onRootChange?.(null, new Set())
  }, [onRootChange])

  // 선 — 고른 뿌리 단추 아래 가운데 → 이어진 유형 칩 위 가운데. 판 크기가 바뀌면 다시 잰다
  const measure = useCallback(() => {
    const box = boxRef.current
    if (!box) return
    const b = box.getBoundingClientRect()
    const pairs: { r: RootId; t: string; kind: 'home' | 'also' }[] = []
    if (root) {
      for (const t of shown) {
        const k = linkOf(t.id, root, ledger)
        if (k === 'home' || k === 'also') pairs.push({ r: root, t: t.id, kind: k })
      }
    } else if (typeFocus && typeRoots) {
      pairs.push({ r: typeRoots.home, t: typeFocus, kind: 'home' })
      for (const a of typeRoots.also) pairs.push({ r: a, t: typeFocus, kind: 'also' })
    }
    setLines(
      pairs.flatMap(({ r, t, kind }) => {
        const rb = rootRefs.current.get(r)?.getBoundingClientRect()
        const tb = typeRefs.current.get(t)?.getBoundingClientRect()
        if (!rb || !tb) return []
        return [{ key: `${r}-${t}`, kind, x1: rb.left + rb.width / 2 - b.left, y1: rb.bottom - b.top, x2: tb.left + tb.width / 2 - b.left, y2: tb.top - b.top }]
      }),
    )
  }, [root, typeFocus, typeRoots, shown, ledger])

  useLayoutEffect(() => {
    measure()
  }, [measure])

  useEffect(() => {
    const box = boxRef.current
    if (!box || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => measure())
    ro.observe(box)
    return () => ro.disconnect()
  }, [measure])

  if (ledger.roots.length === 0 || shown.length === 0) return null

  const typeState = (id: string): 'home' | 'also' | 'off' | null => {
    if (root) {
      const k = linkOf(id, root, ledger)
      return k === 'home' || k === 'also' ? k : 'off'
    }
    if (typeFocus) return id === typeFocus ? 'home' : 'off'
    return null
  }
  const rootState = (r: RootId): 'on' | 'home' | 'also' | 'off' | null => {
    if (root) return r === root ? 'on' : 'off'
    if (typeRoots) return typeRoots.home === r ? 'home' : typeRoots.also.includes(r) ? 'also' : 'off'
    return null
  }

  return (
    <section
      className={styles.wrap}
      aria-labelledby="root-map-title"
      data-testid="root-map"
      onKeyDown={(e) => {
        if (e.key === 'Escape' && (root || typeFocus)) {
          e.stopPropagation()
          clear()
        }
      }}
    >
      <div className={styles.head}>
        <h2 id="root-map-title" className={styles.title}>
          유형 위의 뿌리 넷
        </h2>
        <p className={styles.hint}>뿌리를 고르면 그 동작으로 푸는 유형이 켜져요. 유형을 고르면 그 유형의 뿌리가 켜져요.</p>
      </div>

      <div ref={boxRef} className={styles.board}>
        <svg className={styles.lines} aria-hidden="true" focusable="false">
          {lines.map((l) => {
            const my = (l.y1 + l.y2) / 2
            return <path key={l.key} className={l.kind === 'home' ? styles.lineHome : styles.lineAlso} d={`M${l.x1},${l.y1} C${l.x1},${my} ${l.x2},${my} ${l.x2},${l.y2}`} />
          })}
        </svg>

        <div className={styles.roots} role="group" aria-label="뿌리 고르기">
          {ledger.roots.map((r) => {
            const st = rootState(r.id)
            return (
              <button
                key={r.id}
                ref={(el) => {
                  if (el) rootRefs.current.set(r.id, el)
                  else rootRefs.current.delete(r.id)
                }}
                type="button"
                className={styles.root}
                aria-pressed={root === r.id}
                data-state={st ?? undefined}
                onClick={() => choose(r.id)}
                data-testid={`root-${r.id}`}
              >
                <span className={styles.rootName}>{r.name}</span>
                {st === 'home' ? <span className={styles.badge}>본 뿌리</span> : st === 'also' ? <span className={styles.badgeAlso}>걸음으로 낌</span> : null}
              </button>
            )
          })}
        </div>

        <div className={styles.types} role="group" aria-label="유형 — 골라서 뿌리 보기">
          {shown.map((t) => {
            const st = typeState(t.id)
            return (
              <button
                key={t.id}
                ref={(el) => {
                  if (el) typeRefs.current.set(t.id, el)
                  else typeRefs.current.delete(t.id)
                }}
                type="button"
                className={styles.type}
                aria-pressed={typeFocus === t.id}
                data-state={st ?? undefined}
                onClick={() => chooseType(t.id)}
                data-testid={`root-type-${t.id}`}
              >
                {st === 'home' && root ? <span className={styles.mark} aria-hidden="true">본</span> : st === 'also' ? <span className={styles.markAlso} aria-hidden="true">낌</span> : null}
                {t.name}
                {st === 'home' && root ? <span className="sr-only"> — 본 뿌리</span> : st === 'also' ? <span className="sr-only"> — 걸음으로 낌</span> : null}
              </button>
            )
          })}
        </div>
      </div>

      <div className={styles.detail} aria-live="polite" data-testid="root-detail">
        {selected ? (
          <>
            <p className={styles.act}>
              <b>{selected.name}</b> — {selected.act}
            </p>
            {selected.filter ? <p className={styles.filter}>거르는 것: {selected.filter}</p> : null}
            <p className={styles.legend}>
              <span className={styles.mark} aria-hidden="true">본</span> 이 뿌리로 푸는 유형 · <span className={styles.markAlso} aria-hidden="true">낌</span> 다른 뿌리 안에 이 걸음이 끼는 유형
            </p>
          </>
        ) : typeFocus && typeRoots ? (
          <p className={styles.act}>
            <b>{shown.find((t) => t.id === typeFocus)?.name}</b> — 본 뿌리는 「{ledger.roots.find((r) => r.id === typeRoots.home)?.name}」
            {typeRoots.also.length ? `, 그 안에 「${typeRoots.also.map((a) => ledger.roots.find((r) => r.id === a)?.name).join('」 · 「')}」 걸음이 껴요.` : '이에요.'}
          </p>
        ) : (
          <p className={styles.legend}>뿌리 하나를 골라 보세요.</p>
        )}
      </div>
    </section>
  )
}
