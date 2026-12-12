// apps/web/src/components/phonics/PhonicsBoard.tsx
//
// 단원 하나의 동작판 — 글자 조각을 끌어(또는 눌러 · 키보드 Enter/Space) 낱말을 만들고, 소리로 듣고,
// 그 단원 낱말이 든 한 줄 문장을 읽는다. 문장은 사전 예문(실데이터)만, 없으면 「준비 중」.
// 숙달 산입 없음 — 조각 놓기·듣기는 어떤 학습 기록에도 쓰지 않는다(분석 카운트만).
// 소리는 브라우저 speechSynthesis — 녹음 음성이 아니므로 「임시 음성」으로 표시한다.

'use client'

import { Volume2 } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState, type DragEvent, type MouseEvent } from 'react'

import { track } from '@/lib/analytics/client'
import { shuffleTiles, splitTiles, type PhonicsUnitId, type UnitWord } from '@/lib/phonics/units'

const FOCUS =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg)]'

interface Props {
  unitId: PhonicsUnitId
  label: string
  stageLabel: string
  words: UnitWord[]
  sentence: { text: string; word: string } | null
}

interface Tile {
  id: number
  text: string
}

/** 마우스 클릭은 detail ≥ 1, 키보드로 누른 버튼 클릭은 detail 0. */
const viaKeyboard = (e: MouseEvent) => e.detail === 0

function speak(text: string) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return false
  window.speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(text)
  u.lang = 'en-US'
  u.rate = 0.8
  window.speechSynthesis.speak(u)
  return true
}

export function PhonicsBoard({ unitId, label, stageLabel, words, sentence }: Props) {
  const [index, setIndex] = useState(0)
  const word = words[index % words.length]!
  const target = useMemo(() => splitTiles(word.word, unitId), [word.word, unitId])
  const initialPool = useMemo<Tile[]>(
    () => shuffleTiles(target, word.word).map((text, id) => ({ id, text })),
    [target, word.word],
  )
  const [pool, setPool] = useState<Tile[]>(initialPool)
  const [slots, setSlots] = useState<(Tile | null)[]>(() => target.map(() => null))
  const [canSpeak, setCanSpeak] = useState(false)

  useEffect(() => setCanSpeak(typeof window !== 'undefined' && 'speechSynthesis' in window), [])
  useEffect(() => {
    setPool(initialPool)
    setSlots(target.map(() => null))
  }, [initialPool, target])

  const full = slots.every(Boolean)
  const built = full && slots.map((s) => s!.text).join('') === word.word

  useEffect(() => {
    if (built) track({ name: 'phonics_board_action', props: { action: 'built', unit: unitId, keyboard: false } })
  }, [built, unitId])

  const place = useCallback(
    (tileId: number, slotIndex?: number) => {
      const tile = pool.find((t) => t.id === tileId)
      if (!tile) return
      const at = slotIndex ?? slots.findIndex((s) => s === null)
      if (at < 0 || slots[at]) return
      setPool((p) => p.filter((t) => t.id !== tileId))
      setSlots((s) => s.map((x, i) => (i === at ? tile : x)))
    },
    [pool, slots],
  )

  const unplace = (slotIndex: number) => {
    const tile = slots[slotIndex]
    if (!tile || built) return
    setSlots((s) => s.map((x, i) => (i === slotIndex ? null : x)))
    setPool((p) => [...p, tile])
  }

  const reset = (e: MouseEvent) => {
    setPool(initialPool)
    setSlots(target.map(() => null))
    track({ name: 'phonics_board_action', props: { action: 'reset', unit: unitId, keyboard: viaKeyboard(e) } })
  }

  const next = (e: MouseEvent) => {
    setIndex((i) => (i + 1) % words.length)
    track({ name: 'phonics_board_action', props: { action: 'next', unit: unitId, keyboard: viaKeyboard(e) } })
  }

  const listen = (e: MouseEvent, text: string, action: 'listen' | 'sentence') => {
    if (speak(text)) track({ name: 'phonics_board_action', props: { action, unit: unitId, keyboard: viaKeyboard(e) } })
  }

  const onDrop = (e: DragEvent, slotIndex: number) => {
    e.preventDefault()
    const id = Number(e.dataTransfer.getData('text/plain'))
    if (Number.isFinite(id)) place(id, slotIndex)
  }

  const unitWords = useMemo(() => new Set(words.map((w) => w.word)), [words])

  return (
    <div className="rounded-[var(--r-lg)] border border-[var(--bd)] bg-[var(--bg)] p-4 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="break-keep font-display text-[18px] font-[700] text-[var(--ju)]">
          {stageLabel} · <span className="font-mono">{label}</span>
        </h2>
        <p className="break-keep font-body text-[13px] text-[var(--t2)]">
          {index + 1} / {words.length}낱말
        </p>
      </div>

      {/* 만들 자리 — 조각을 끌어 놓거나, 아래 조각을 눌러 차례로 채운다. 채운 칸을 누르면 되돌린다. */}
      <p id="phonics-slots-hint" className="mt-4 break-keep font-body text-[14px] text-[var(--t1)]">
        글자 조각을 끌어 놓거나 눌러서 낱말을 만들어 보세요. 놓은 조각을 누르면 되돌아갑니다.
      </p>
      <ol aria-label="만들 자리" aria-describedby="phonics-slots-hint" className="mt-3 flex flex-wrap gap-2">
        {slots.map((s, i) => (
          <li key={i} onDragOver={(e) => e.preventDefault()} onDrop={(e) => onDrop(e, i)}>
            <button
              type="button"
              disabled={!s || built}
              onClick={() => unplace(i)}
              aria-label={s ? `${i + 1}번째 자리 ${s.text}, 눌러서 되돌리기` : `${i + 1}번째 빈 자리`}
              className={`flex h-14 min-w-[56px] items-center justify-center rounded-[var(--r-md)] border-2 px-3 font-mono text-[24px] font-[700] transition-colors duration-[var(--dur-quick)] ${
                built
                  ? 'border-[var(--success)] bg-[var(--bg2)] text-[var(--success-ink)]'
                  : s
                    ? 'border-[var(--p)] bg-[var(--bg2)] text-[var(--ju)]'
                    : 'border-dashed border-[var(--bd)] text-transparent'
              } ${FOCUS}`}
            >
              {s ? s.text : '·'}
            </button>
          </li>
        ))}
      </ol>

      <div aria-live="polite" className="mt-3 min-h-[28px] break-keep font-body text-[15px]">
        {built ? (
          <span className="text-[var(--ju)]">
            <strong className="font-mono">{word.word}</strong> — {word.meaningKo}
          </span>
        ) : full ? (
          <span className="text-[var(--t1)]">순서가 다릅니다. 놓은 조각을 눌러 바꿔 보세요.</span>
        ) : null}
      </div>

      <ul aria-label="글자 조각" className="mt-4 flex min-h-[56px] flex-wrap gap-2">
        {pool.map((t) => (
          <li key={t.id}>
            <button
              type="button"
              draggable
              onDragStart={(e) => e.dataTransfer.setData('text/plain', String(t.id))}
              onClick={() => place(t.id)}
              aria-label={`조각 ${t.text}, 눌러서 다음 빈 자리에 놓기`}
              className={`flex h-14 min-w-[56px] cursor-grab items-center justify-center rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg2)] px-3 font-mono text-[24px] font-[700] text-[var(--ju)] transition-transform duration-[var(--dur-quick)] motion-safe:hover:-translate-y-0.5 ${FOCUS}`}
            >
              {t.text}
            </button>
          </li>
        ))}
      </ul>

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={(e) => listen(e, word.word, 'listen')}
          disabled={!canSpeak || !built}
          className={`inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[var(--bd)] px-4 font-display text-[14px] font-[700] text-[var(--ju)] hover:bg-[var(--bg2)] disabled:opacity-50 ${FOCUS}`}
        >
          <Volume2 size={16} aria-hidden /> 읽어 듣기
          <span className="rounded-full border border-[var(--bd)] px-2 py-0.5 font-body text-[11px] font-[600] text-[var(--t2)]">
            임시 음성
          </span>
        </button>
        <button
          type="button"
          onClick={reset}
          className={`inline-flex min-h-[44px] items-center rounded-full px-4 font-display text-[14px] font-[600] text-[var(--t1)] hover:bg-[var(--bg2)] ${FOCUS}`}
        >
          다시 섞기
        </button>
        <button
          type="button"
          onClick={next}
          className={`inline-flex min-h-[44px] items-center rounded-full bg-[var(--p)] px-4 font-display text-[14px] font-[700] text-[var(--bg)] ${FOCUS}`}
        >
          다음 낱말
        </button>
      </div>
      {!canSpeak && (
        <p className="mt-2 break-keep font-body text-[12px] text-[var(--t2)]">이 브라우저는 읽어 주기를 지원하지 않습니다.</p>
      )}

      <section aria-labelledby="phonics-sentence" className="mt-8 border-t border-[var(--bd)] pt-5">
        <h3 id="phonics-sentence" className="break-keep font-display text-[14px] font-[700] text-[var(--t2)]">
          한 줄 문장
        </h3>
        {sentence ? (
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <p lang="en" className="font-body text-[18px] text-[var(--ju)]">
              {sentence.text.split(/(\s+)/).map((tok, i) =>
                unitWords.has(tok.toLowerCase().replace(/[^a-z]/g, '')) ? (
                  <mark key={i} className="rounded-sm bg-[var(--bg2)] px-0.5 font-[700] text-[var(--p)] underline underline-offset-4">
                    {tok}
                  </mark>
                ) : (
                  <span key={i}>{tok}</span>
                ),
              )}
            </p>
            <button
              type="button"
              onClick={(e) => listen(e, sentence.text, 'sentence')}
              disabled={!canSpeak}
              aria-label="문장 읽어 듣기 (임시 음성)"
              className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-[var(--bd)] hover:bg-[var(--bg2)] disabled:opacity-50 ${FOCUS}`}
            >
              <Volume2 size={16} aria-hidden />
            </button>
          </div>
        ) : (
          <p className="mt-2 break-keep font-body text-[14px] text-[var(--t2)]">준비 중 — 이 단원 낱말로 된 짧은 예문이 아직 사전에 없습니다.</p>
        )}
      </section>
    </div>
  )
}
