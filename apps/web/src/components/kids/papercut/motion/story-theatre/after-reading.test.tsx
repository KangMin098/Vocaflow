// apps/web/src/components/kids/papercut/motion/story-theatre/after-reading.test.tsx
// @vitest-environment happy-dom
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { vi, it, expect, afterEach } from 'vitest'
import { PlayTodayBook } from '../../../PlayTodayBook'
import { retellMaterials } from '@/lib/play-content/today-book-shelf'
import type { TodayBook } from '@/lib/play-content/book-reads'
import { resetRetellMemory } from '@/lib/play-device/retell-done'
import editions from './server/editions.json'
import { planForTodayBook } from './server/after-reading'
import { todayExtras } from './server/today'
import { BookEnding } from './BookEnding'
import { TodayBookTheatre } from './ShadowTheatre'
vi.mock('@/lib/analytics/client', () => ({ track: vi.fn() }))
vi.mock('@/lib/play-device/art-mode', async (original) => ({
  ...(await original<object>()),
  usePlayArt: () => 'classic',
}))
vi.mock('../../../useKidsAudio', () => ({
  useKidsAudio: () => ({ play: vi.fn(), stop: vi.fn(), playing: false, position: () => 0 }),
}))
vi.mock('../../../useVoiceRecorder', () => ({
  useVoiceRecorder: () => ({
    status: 'idle',
    cancel: vi.fn(),
    start: vi.fn(),
    stopRecording: vi.fn(),
  }),
}))
vi.mock('@/lib/play-content/sfx', async (original) => ({
  ...(await original<object>()),
  sfx: vi.fn(),
  sfxStep: vi.fn(),
}))
vi.mock('@/lib/play-device/haptics', () => ({ haptic: vi.fn() }))
vi.mock('next/image', () => ({
  default: ({ src, alt }: React.ImgHTMLAttributes<HTMLImageElement>) =>
    React.createElement('img', { src, alt }),
}))
// Replace only the existing post-reading slot. The real reader must finish
// all pages and send its record before this slot can be displayed.
const state = vi.hoisted(() => ({
  island: 5,
  late: false,
  receipt: null as unknown,
  readAt: '',
  assigned: true,
  exit: vi.fn(),
}))
vi.mock('../../../papercut/PaperTodayBookSteps', async (original) => ({
  ...(await original<object>()),
  PaperTodayRetell: ({
    book,
    onFinish,
  }: {
    book: TodayBook
    onFinish: (r: { skipped: boolean }) => void
  }) => {
    const edition = editions.find((e) => e.bookId === book.id)!
    const plan =
      todayExtras(
        book,
        state.assigned ? { ...edition, source: 'today', island: state.island } : null,
        null
      )?.after ?? null
    return (
      <BookEnding
        book={book}
        receipt={state.receipt}
        readAt={state.readAt}
        plan={plan}
        fallback={<div data-end="book" />}
        readFinished={true}
        island={state.island}
        lateIslandSix={state.late}
        reduced
        priorExposure={false}
        source="today"
        onPerformed={(r) => {
          state.exit(r)
          onFinish(r)
        }}
      />
    )
  },
}))
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
// DB shape snapshot. Substitute local image identifiers, no book text,
// recording, learner, assessment prompts or answer choices.
const materials = [
  {
    title: 'Everyone Eats',
    patterns: [{ slot: ['cow', 'chicken', 'horse', 'elephant', 'lion'], frame: 'This is ___.' }],
    allowed_sentences: [
      'This is Cow.',
      'Cow eats grass.',
      'Chicken eats corn.',
      'Elephant eats sugarcane.',
      'Lion eats raw meat.',
    ],
  },
  {
    title: 'Visiting grandmother',
    patterns: [
      { slot: ['butterflies', 'birds'], frame: 'Odongo and Apiyo played with ___.' },
      { slot: ['mountains', 'wild animals', 'farms'], frame: 'They drove past ___.' },
    ],
    allowed_sentences: [
      'They visit their grandmother.',
      'They drove past wild animals.',
      'They played with butterflies and birds.',
      'They climbed trees.',
      'They collected eggs.',
      'Goodbye, grandmother.',
    ],
  },
  {
    title: 'Same Same or Different',
    patterns: [
      { slot: ['plane', 'train'], frame: 'I move like a ___.' },
      { slot: ['rope', 'powder puff'], frame: 'Sparrow drew a ___.' },
    ],
    allowed_sentences: [
      'Snake is long and thin.',
      'Sparrow is small and soft.',
      'Snake and Sparrow are friends.',
      'Sparrow can fly.',
      'They like doing the same things.',
      'A true friend loves you.',
    ],
  },
  {
    title: 'Whose Voice is This?',
    patterns: [{ slot: ['chicken', 'duck', 'cow', 'horse'], frame: "This is the ___'s voice." }],
    allowed_sentences: [
      'Whose voice is this?',
      "This is the chicken's voice.",
      "This is the duck's voice.",
      "This is the cow's voice.",
      "This is the horse's voice.",
      'Their voice is beautiful.',
    ],
  },
]
afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.clear()
  resetRetellMemory()
  state.exit.mockClear()
  state.receipt = null
  state.readAt = ''
  state.assigned = true
})
for (const [i, e] of editions.entries()) {
  const m = materials[i]
  const pages = e.printedPages.map((n) => ({
    image: '/kids/media/scene' + n + '.webp',
    imageAlt: 'Scene',
    audio: '',
    text: '',
  }))
  const retell = e.illustrations.map((n, k) => ({
    ...pages[e.printedPages.indexOf(n)],
    keywords: e.keywords[k],
    imageAlt: e.keywords[k][0],
  }))
  const book: TodayBook = {
    id: e.bookId,
    title: m.title,
    revision: e.revision,
    level: 2,
    pages,
    questions: [],
    cover: pages[0].image,
    ...retellMaterials({ ...m, retell }),
  }
  it(m.title + ' exposes a single assigned plan without leaking judgments or write models', () => {
    const assigned = { ...e, source: 'today' as const, island: 6 }
    const extras = todayExtras(book, assigned, null)
    expect(extras?.after?.bookId).toBe(book.id)
    expect(extras?.watch).toBeNull()
    const wire = JSON.stringify(extras)
    expect(wire).not.toMatch(
      /elementsSha256|bundleId|keywords|questions|allowedSentences|approvedFiles|\.mp4/
    )
    for (const other of editions)
      if (other.bookId !== book.id) expect(wire).not.toContain(other.bookId)
    for (const line of m.allowed_sentences) expect(wire).not.toContain(line)
    for (const change of [
      { source: 'more' as const },
      { island: null },
      { island: 1 },
      { bookId: 'wrong' },
      { revision: 0 },
      { elementsSha256: 'wrong' },
    ]) {
      expect(todayExtras(book, { ...assigned, ...change }, null)).toBeNull()
    }
    expect(todayExtras(book, null, null)).toBeNull()
  })
  it(m.title + ' binds scene order and ignores stale editions', () => {
    expect(planForTodayBook(book, e)?.bookId).toBe(e.bookId)
    expect(!!planForTodayBook(book, e)?.assembly).toBe(i !== 2)
    expect(planForTodayBook(book, { ...e, elementsSha256: 'stale' })).toBeNull()
    expect(planForTodayBook({ ...book, revision: 99 }, e)).toBeNull()
    expect(planForTodayBook({ ...book, pages: [] }, e)).toBeNull()
    if (e.assembly) {
      const changed = [...m.allowed_sentences]
      changed[e.assembly.line] = e.assembly.text
        .replace('Cow', 'Cow again')
        .replace('animals', 'animals again')
        .replace('voice', 'voice again')
      expect(planForTodayBook({ ...book, allowedSentences: changed }, e)?.assembly).toBeUndefined()
    }
    expect(planForTodayBook({ ...book, pages: [...pages].reverse() }, e)).toBeNull()
  })
  it(
    m.title +
      ' uses the normal ending for missing receipts and stale material without consuming an attempt',
    async () => {
      const host = document.createElement('div')
      const root = createRoot(host)
      const plan = planForTodayBook(book, e)!
      const receipt = { bookId: book.id, revision: e.revision }
      const base = {
        book,
        island: 6,
        readFinished: true,
        completed: receipt,
        source: 'today' as const,
        reduced: true,
        priorExposure: false,
        onExit: state.exit,
        plan,
        fallback: <button>Finish book</button>,
      }
      try {
        for (const patch of [
          { plan: null },
          { completed: null },
          { completed: { ...receipt, revision: 0 } },
          { plan: { ...plan, images: [...plan.images].reverse() } },
          { readFinished: false },
          { island: 1 },
        ]) {
          await act(async () => root.render(<TodayBookTheatre {...base} {...patch} />))
          expect(host.textContent).toBe('Finish book')
          expect(state.exit).not.toHaveBeenCalled()
        }
        const readAt = '2026-12-25T03:01:02.003Z'
        const finish = { ...base, onPerformed: state.exit, readAt }
        const saved = { ...receipt, saved: true, readAt, source: 'today' }
        await act(async () => root.render(<BookEnding {...finish} receipt={null} />))
        await act(async () => root.render(<BookEnding {...finish} receipt={saved} />))
        expect(host.textContent).toBe('Finish book')
        const next = { ...finish, readAt: '2026-12-25T04:01:02.003Z' }
        const confirmed = { ...saved, readAt: next.readAt }
        await act(async () => root.render(<BookEnding {...next} receipt={confirmed} />))
        expect(host.textContent).not.toBe('Finish book')
        await act(async () => root.render(<BookEnding {...next} plan={null} receipt={confirmed} />))
        await act(async () => root.render(<BookEnding {...next} receipt={confirmed} />))
        expect(host.textContent).toBe('Finish book')
        expect(state.exit).not.toHaveBeenCalled()
      } finally {
        await act(async () => root.unmount())
      }
    }
  )
  for (const [island, late, outcome] of [
    [5, false, 'ok'],
    [6, false, 'ok'],
    [6, true, 'ok'],
    [7, true, 'ok'],
    [6, false, 'failed'],
    [6, false, 'legacy'],
    [6, false, 'revision'],
    [6, false, 'unassigned'],
    [6, false, 'cancel'],
    [6, false, 'prior'],
  ] as const)
    it(m.title + ' today ' + island + ' late=' + late + ' ' + outcome, async () => {
      state.island = island
      state.late = late
      const host = document.createElement('div')
      document.body.append(host)
      const root = createRoot(host)
      const request = vi.fn()
      vi.stubGlobal('fetch', request)
      state.assigned = outcome !== 'unassigned'
      const record = vi.fn(
        async (id: string, _mode: unknown, _responses: unknown, reading: { readAt?: string }) => {
          state.readAt = reading.readAt!
          if (outcome === 'failed') throw new Error('offline')
          state.receipt =
            outcome === 'legacy'
              ? { recorded: true }
              : {
                  bookId: id,
                  revision: outcome === 'revision' ? 99 : e.revision,
                  saved: true,
                  source: 'today',
                  readAt: outcome === 'prior' ? '2021-05-06T07:08:09Z' : reading.readAt,
                }
          return state.receipt
        }
      )
      const click = async (s: string) => {
        const b = Array.from(host.querySelectorAll('button')).find(
          (b) =>
            !b.disabled &&
            [
              b.getAttribute('aria-label'),
              b.textContent,
              b.dataset.destination,
              b.querySelector('img')?.alt,
            ].includes(s)
        )
        if (!b)
          throw Error(
            'missing ' +
              s +
              ' ' +
              Array.from(host.querySelectorAll('button'))
                .map((b) => b.getAttribute('aria-label') || b.textContent)
                .join('|')
          )
        await act(async () => b.click())
      }
      try {
        await act(async () =>
          root.render(
            <PlayTodayBook
              pick={{
                book,
                coverage: 1,
                mode: 'alone',
                reading: 'solo',
                independentEligible: false,
                levelShortage: false,
              }}
              island={island}
              onRecord={record}
            />
          )
        )
        await click('today-book')
        for (let j = 0; j < pages.length; j++) {
          expect(host.querySelector('.c-theatre')).toBeNull()
          expect(record).not.toHaveBeenCalled()
          await click(j === pages.length - 1 ? '질문으로' : '다음 쪽')
        }
        expect(record).toHaveBeenCalledTimes(1)
        if (outcome !== 'ok') {
          if (outcome === 'cancel') {
            await click(retell[0].imageAlt)
            await click('Skip')
          }
          expect(host.querySelectorAll('[data-end=book]')).toHaveLength(1)
          expect(host.querySelector('.c-theatre')).toBeNull()
          expect(state.exit).not.toHaveBeenCalled()
          expect(record).toHaveBeenCalledTimes(1)
          expect(request).not.toHaveBeenCalled()
          return
        }
        for (const s of retell) await click(s.imageAlt)
        await click('Play my story')
        await click('Next scene')
        await click('Next scene')
        if (island === 5) await click('Back to book')
        else {
          await click('Tell it')
          expect(host.querySelector('input')).toBeNull()
          if (!late && i !== 2) {
            await click('Build it')
            const line = m.allowed_sentences[e.assembly!.line]
            expect(host.textContent).not.toContain(line)
            for (const word of line.split(' ')) await click(word)
            await click('Keep my sentence')
            expect(host.querySelector('figcaption')?.textContent).toBe(line)
          }
          await click('Done')
        }
        expect(state.exit).toHaveBeenCalledTimes(1)
        expect(record).toHaveBeenCalledTimes(1)
        expect(request).not.toHaveBeenCalled()
      } finally {
        await act(async () => root.unmount())
        host.remove()
      }
    })
}
