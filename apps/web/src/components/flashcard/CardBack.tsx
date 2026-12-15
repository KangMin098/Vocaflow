// apps/web/src/components/flashcard/CardBack.tsx

'use client'

import type { FlashcardWord } from '@/types/flashcard'
import { useCallback, useState } from 'react'
import { Volume2 } from 'lucide-react'
import { matchSurface } from '@/lib/text/surface-match'
import { ZoomableImage } from '@/components/ui/ZoomableImage'
import { JuMark } from '@/components/ui/press'
import { Dialog } from '@/components/ui/Dialog'

interface CardBackProps {
  word: FlashcardWord
  isExampleAudioPlaying: boolean
  /** 이 브라우저가 음성 합성을 지원하는가 — 아니면 예문 듣기 버튼을 그리지 않는다(눌러도 안 되는 버튼을 두지 않는다). */
  canPlayExample?: boolean
  /** 현재 영어 예문 전체를 읽는다. 카드 뒤집기·판정으로 전파하지 않는다. */
  onPlayExample?: () => void
  desktopLearner?: boolean
}

export function CardBack({ word, isExampleAudioPlaying, canPlayExample = false, onPlayExample, desktopLearner = false }: CardBackProps) {
  const [zoomed, setZoomed] = useState(false)
  const showExampleAudio = canPlayExample && !!onPlayExample && word.exampleSentence.trim().length > 0
  const closeZoom = useCallback(() => setZoomed(false), [])
  return (
    <>
      {/* 그림책 삽화 — Dual Coding(Paivio): 정답 공개 시 단어+의미+장면 동시 부호화 */}
      {word.illustrationUrl && (
        <div data-card-illustration className="-mx-8 -mt-8 mb-4 overflow-hidden border-b border-[var(--bd)]" onClick={desktopLearner ? e => e.stopPropagation() : undefined}>
          {desktopLearner ? <button type="button" aria-label="삽화 확대" onClick={() => setZoomed(true)} className="block min-h-[44px] w-full focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--p)]">
            {/* eslint-disable-next-line @next/next/no-img-element -- retain the original content illustration URL */}
            <img src={word.illustrationUrl} alt={word.text} className="block h-24 w-full object-cover" />
          </button> : <ZoomableImage
            src={word.illustrationUrl}
            alt={word.text}
            className="block h-24 w-full object-cover"
          />}
          {desktopLearner && zoomed && <Dialog title="삽화 확대" onClose={closeZoom}>
            {/* eslint-disable-next-line @next/next/no-img-element -- original content, no generated replacement */}
            <img src={word.illustrationUrl} alt={word.text} className="mx-auto max-h-[65vh] max-w-full object-contain" />
          </Dialog>}
        </div>
      )}

      <div data-card-meta className="mb-6 flex items-center justify-between opacity-50">
        <span data-card-meta className="font-body text-[10px] italic text-[var(--t2)]">{word.textTitle}에서</span>
      </div>

      <h3 className="mb-1.5 text-center font-english text-[22px] font-[600] text-[var(--t2)]">
        {word.text}
      </h3>

      <p className="mb-3 text-center font-mono text-[12px] text-[var(--t2)]">
        {word.pronunciation}
      </p>

      <div className="mx-auto mb-5 h-px w-8 bg-[var(--bd)]" aria-hidden="true" />

      <p className="text-center">
        <span className="inline-block rounded-[var(--r-full)] bg-[var(--p-light)] px-3 py-1 font-display text-[11px] font-[600] tracking-[0.04em] text-[var(--on-p-tint)]">
          {word.pos}
        </span>
      </p>

      <p className="mb-6 mt-4 text-center font-english text-[26px] font-[500] leading-[1.3] text-[var(--t1)]">
        {/* 키보드·보조기기의 「앞면 다시 보기」 컨트롤(앞면 낱말 버튼과 대칭). onClick 을 두지 않는다 — 클릭이
            카드(Card.tsx)로 올라가 카드 면 클릭과 같은 경로로 뒤집는다. 내부 텍스트는 뜻 그대로다. */}
        <button
          type="button"
          data-card-unflip
          aria-label={`${word.meaning} — 카드 앞면 보기`}
          className="-my-[5.1px] inline-flex min-h-[44px] items-center break-keep rounded-[var(--r-sm)] px-1 align-middle"
        >
          {word.meaning}
        </button>
      </p>

      {/* 품사별 여러 뜻 — 다의어일 때만(≥2 sense). 시중 단어장 대비 다의어 한눈에.
          per-sense meanings_ko(Phase B 100%) 노출. 단일 sense면 flat meaning 으로 충분(미표시). */}
      {word.senses && word.senses.length >= 2 && (
        <div className="mb-5 flex flex-col gap-2 rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg2)] px-4 py-3">
          <span className="mb-0.5 font-body text-[10px] uppercase tracking-[0.08em] text-[var(--t2)]">
            품사별 뜻
          </span>
          {word.senses.map((s, i) => (
            <div key={`${s.pos}-${i}`} className="flex flex-col gap-1">
              <div className="flex items-baseline gap-2">
                {s.pos && (
                  <span className="shrink-0 rounded-[var(--r-full)] bg-[var(--bg3)] px-2 py-px font-mono text-[10px] font-[700] text-[var(--t2)]">
                    {posLabel(s.pos)}
                  </span>
                )}
                <span className="font-body text-[14px] leading-snug text-[var(--t1)]">
                  {s.meaning}
                </span>
              </div>

              {/* 뜻마다 붙는 문장 — 뜻 목록만으로는 갈라지지 않는다. 그 뜻으로만 읽히는 문장이
                  변별을 만든다(Context-Dependent). 해석은 있을 때만 — 없는 예문은 건너뛰게 된다. */}
              {s.example && (
                <p className="border-l border-[var(--bd)] pl-3 font-english text-[12px] italic leading-relaxed text-[var(--t2)]">
                  {s.example}
                  {s.exampleKo && (
                    <span className="mt-0.5 block font-body text-[11px] not-italic text-[var(--t3,var(--t2))]">
                      {s.exampleKo}
                    </span>
                  )}
                </p>
              )}
            </div>
          ))}
        </div>
      )}

      {/* 예문 — 듣기는 브라우저 음성 합성으로 현재 영어 예문 전체를 읽는다(원어민 녹음 아님).
          지원하고 예문이 있을 때만 버튼을 둔다. 겹쳐 띄울 때(PC 스킨 밖)만 버튼 자리만큼 오른쪽을 비운다 —
          PC 스킨(learner-pc.css [data-example-audio])은 버튼을 예문 위 흐름에 둔다. */}
      <div className={`relative mt-auto rounded-[0_var(--r-md)_var(--r-md)_0] border-l-[3px] border-[var(--p)] bg-gradient-to-br from-[var(--p-light)] to-[var(--bg2)] p-4 font-english text-[14px] italic leading-relaxed text-[var(--t1)] ${showExampleAudio && !desktopLearner ? 'pr-[92px]' : ''}`}>
        {showExampleAudio && (
          <button
            type="button"
            data-example-audio
            aria-label={isExampleAudioPlaying ? '예문 읽는 중' : '예문 듣기'}
            aria-pressed={isExampleAudioPlaying}
            onClick={(e) => {
              e.stopPropagation()
              onPlayExample?.()
            }}
            className="absolute right-2 top-2 inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1 rounded-[var(--r-full)] bg-[var(--p)] px-3 font-display text-[12px] font-[600] not-italic tracking-[0.04em] text-[var(--on-p)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg)]"
          >
            <Volume2
              size={12}
              strokeWidth={2}
              className={isExampleAudioPlaying ? 'animate-[audio-pulse_0.8s_ease-in-out_infinite]' : ''}
              aria-hidden="true"
            />
            <span>{isExampleAudioPlaying ? '읽는 중' : '듣기'}</span>
          </button>
        )}

        <ExampleWithMark
          text={word.exampleSentence}
          target={word.text}
          forms={word.inflectedForms}
        />

        {/* 예문 해석 — 국내 교재는 예문마다 해석을 단다. 해석 없는 예문은 학습자가 건너뛴다.
            없으면 표시하지 않는다(빈 줄이 카드를 흔들지 않게). */}
        {word.exampleTranslation && (
          <span className="mt-2 block font-body text-[12px] not-italic leading-relaxed text-[var(--t2)]">
            {word.exampleTranslation}
          </span>
        )}

        <span className="mt-2 block font-body text-[11px] not-italic text-[var(--t2)]">
          — {word.textTitle}, {word.textChapter}
        </span>
      </div>

      {/* PC: 표현·파생·어원·기억법을 두 칸으로 — 1440×900 에서 뒷면이 길어 평가 바가 첫 화면 밖으로 밀렸다(2026-12-15 실측). 좁은 폭은 그대로 한 줄씩. */}
      <div className="contents lg:grid lg:grid-cols-2 lg:items-start lg:gap-x-6">
      {/* 자주 함께 쓰는 표현 — 데이터 있을 때만 절제 노출(Progressive Disclosure).
          정답면 하단, 예문 보조 톤. 학습 중 자극 최소화(Calm UI) — 최대 3개. */}
      {word.collocations && word.collocations.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="font-body text-[10px] uppercase tracking-[0.08em] text-[var(--t2)]">
            함께 쓰는 표현
          </span>
          {word.collocations.slice(0, 3).map((c) => (
            <span
              key={c}
              className="rounded-[var(--r-full)] bg-[var(--bg2)] px-2 py-1 font-english text-[12px] text-[var(--t2)]"
            >
              {c}
            </span>
          ))}
        </div>
      )}

      {/*
        낱말 그물 — 파생어 · 유의어 · 반의어.

        ⚠️ **셋 다 사전에 있었는데 화면이 안 읽고 있었다** (실측 2026-08-30:
          파생어 58.8% · 유의어 71.1% · 반의어 51.5%). 시중 단어장은 표제어 아래에 이 셋을
          붙이는 것이 기본형이고(실측 파생어 41.4% · 유의/반의 26%), 우리는 그보다 많이
          갖고도 학습자에게 한 번도 보여 준 적이 없었다 — **DB 재고는 제품이 아니다.**

        묶어서 한 블록으로 두는 이유: 셋 다 "이 낱말 둘레의 말" 이라 학습자에게는 한 가지
        정보다. 줄을 셋으로 나누면 카드가 길어지고 Calm UI 가 무너진다.
        각 3개까지만 — 연어 블록과 같은 절제 기준(Cognitive Load).
      */}
      {((word.derived?.length ?? 0) > 0
        || (word.synonyms?.length ?? 0) > 0
        || (word.antonyms?.length ?? 0) > 0) && (
        <div className="mt-3 flex flex-col gap-1">
          {([
            ['파생어', word.derived, 'bg-[var(--bg2)] text-[var(--t2)]'],
            ['비슷한 말', word.synonyms, 'bg-[var(--success-light)] text-[var(--t1)]'],
            // 반의어는 색이 아니라 **라벨**로 갈린다 — 색만으로 정보를 전달하지 않는다(색맹 대응).
            ['반대말', word.antonyms, 'bg-[var(--bg3)] text-[var(--t2)]'],
          ] as const)
            .filter(([, list]) => (list?.length ?? 0) > 0)
            .map(([label, list, chip]) => (
              <div key={label} className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="font-body text-[10px] uppercase tracking-[0.08em] text-[var(--t2)]">
                  {label}
                </span>
                {list!.slice(0, 3).map((w) => (
                  <span
                    key={w}
                    className={`rounded-[var(--r-full)] px-2 py-1 font-english text-[12px] ${chip}`}
                  >
                    {w}
                  </span>
                ))}
              </div>
            ))}
        </div>
      )}

      {/* 어원 힌트 — 어근 분해(word_root_links). 시중 어원단어장 대비 학습 중 노출.
          prefix→root→suffix 순 chip. 데이터 있을 때만(Progressive Disclosure). */}
      {word.roots && word.roots.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="font-body text-[10px] uppercase tracking-[0.08em] text-[var(--t2)]">
            어원
          </span>
          {word.roots.map((r, i) => (
            <span key={`${r.root}-${i}`} className="inline-flex items-center gap-2">
              {i > 0 && <span className="text-[11px] text-[var(--t2)]">+</span>}
              <span className="rounded-[var(--r-full)] bg-[var(--active-light)] px-2 py-1 text-[12px]">
                <span className="font-english font-[700] text-[var(--active-ink)]">{r.root}</span>
                <span className="font-body text-[var(--t2)]"> {r.gloss}</span>
              </span>
            </span>
          ))}
        </div>
      )}

      {/* 어근 기반 니모닉 — "어떻게 기억할까"의 다리. 데이터 있을 때만(Progressive Disclosure).
          Empathetic Feedback: 압박 없는 기억 힌트. 한글이라 이탤릭 없이 주묵 꼬리표로 구분한다(v07). */}
      {word.mnemonic && (
        <p className="mt-2.5 flex items-start gap-2 break-keep font-body text-[12.5px] leading-relaxed text-[var(--t2)]">
          <JuMark kind="now" label="기억법" className="mt-[1px] shrink-0" />
          <span>{word.mnemonic}</span>
        </p>
      )}
      </div>
    </>
  )
}

/** 품사 → 한국 학습자 약어(명·동·형·부). 미지 품사는 원문 유지. */
function posLabel(pos: string): string {
  const p = pos.toLowerCase()
  if (p.startsWith('noun') || p === 'n') return '명'
  if (p.startsWith('verb') || p === 'v') return '동'
  if (p.startsWith('adject') || p === 'adj') return '형'
  if (p.startsWith('adverb') || p === 'adv') return '부'
  return pos
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function ExampleWithMark({
  text,
  target,
  forms,
}: {
  text: string
  target: string
  forms?: string[]
}) {
  if (!text || !target) return <>{text}</>
  // 예문이 원문 문장(굴절형 포함)이므로 lemma 가 아니라 실제 표면형(running·was·went 등)을 찾아 하이라이트.
  // 사전 DB inflected_forms(forms) 우선 → 불규칙까지 정확. 못 찾으면 lemma whole-word 폴백.
  const surface = matchSurface(text, target, forms)?.surface ?? target
  const regex = new RegExp(`\\b(${escapeRegExp(surface)})\\b`, 'gi')
  const parts = text.split(regex)
  const surfaceLc = surface.toLowerCase()

  return (
    <>
      {parts.map((part, i) =>
        part.toLowerCase() === surfaceLc ? (
          <mark
            key={i}
            className="rounded-[3px] bg-[var(--active-light)] px-1 font-[700] not-italic text-[var(--t1)]"
          >
            {part}
          </mark>
        ) : (
          <span key={i}>{part}</span>
        ),
      )}
    </>
  )
}
