// apps/web/src/app/admin/play/words/page.tsx
//
// 「이야기 낱말 작업대·책 사다리」(PLAY_STORYWEAVER_STEM_DESIGN §3.3~§3.5 · 차례 4 W2·W3). 읽기 전용.
// 위: 이끎 꾸러미가 있는 책을 새 낱말이 적은 순서로 세운 사다리(8 넘는 책·한 권에만 나오는 낱말 표시).
// 아래: 고른 책의 새 낱말마다 사전·아이 적합·소리 클립·장면 그림 자르기 자리·다른 책 횟수·관문·「이렇게 읽기」.
// 관문 통과(dictionary_kid_core 넣기)는 승인 ③ SQL 로만 한다. 소리 클립은 TTS 하루 한도로 아직 만들지 않았다.

import Link from 'next/link'

import { AdminScreenHelp } from '@/components/admin/AdminScreenHelp'
import { requireAdmin } from '@/lib/auth/require-admin'
import { BOOK_LADDER_DEFAULTS, buildBookLadder } from '@/lib/play-factory/book-ladder'
import { ISLAND_WORDS } from '@/lib/play-factory/guide-words'
import { STORY_WORD_GATE_KO, bookFrequencyOf, buildStoryWordBench } from '@/lib/play-factory/story-words'
import { loadDictionaryFor, loadStoryWords } from '@/lib/play-factory/story-words-server'

export const dynamic = 'force-dynamic'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const linkClass = 'inline-flex min-h-11 items-center rounded-lg border border-[var(--bd)] px-3 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]'

export default async function PlayStoryWordsPage({ searchParams = {} }: { searchParams?: { book?: string } }) {
  await requireAdmin('/admin/play/words')
  let data: Awaited<ReturnType<typeof loadStoryWords>>
  try {
    data = await loadStoryWords()
  } catch (e) {
    return <main className="mx-auto max-w-6xl p-6"><p role="alert">이야기 낱말을 읽지 못했습니다 — {e instanceof Error ? e.message : '알 수 없는 오류'}.</p></main>
  }
  const names = new Set(data.guideBooks.flatMap((b) => [...b.names]))
  const ladder = buildBookLadder(data.guideBooks.map((b) => ({ id: b.id, title: b.title, tokens: b.tokens })), { known: [...ISLAND_WORDS[3], ...data.gated], ignore: names })
  const freq = bookFrequencyOf(data.corpus)
  const corpusIds = new Set(data.corpus.map((b) => b.id))
  const pickedId = searchParams.book && UUID.test(searchParams.book) ? searchParams.book : ladder.steps[0]?.id
  const picked = data.guideBooks.find((b) => b.id === pickedId)
  let bench: ReturnType<typeof buildStoryWordBench> | null = null
  let benchError: string | null = null
  if (picked) {
    try {
      const dictionary = await loadDictionaryFor([...new Set(picked.tokens)])
      bench = buildStoryWordBench({ book: picked, bookFrequency: freq, bookInCorpus: corpusIds.has(picked.id), dictionary, gated: data.gated, island: picked.island ?? undefined, names: picked.names })
    } catch (e) {
      benchError = e instanceof Error ? e.message : '알 수 없는 오류'
    }
  }

  return <main className="mx-auto max-w-6xl space-y-6 p-6 break-keep">
    <header className="flex flex-wrap items-center justify-between gap-4">
      <div><p className="text-sm text-[var(--t2)]">everyEn Play</p><h1 className="text-2xl font-semibold">이야기 낱말 작업대·책 사다리</h1></div>
      <div className="flex flex-wrap gap-2"><Link className={linkClass} href="/admin/play/curation?tab=usage">쓰임 판정·덮음 판</Link><AdminScreenHelp screen="play-story-words" /></div>
    </header>

    <section aria-labelledby="ladder" className="space-y-2">
      <h2 id="ladder" className="text-lg font-semibold">책 사다리 — 이끎 꾸러미 {ladder.steps.length}권</h2>
      <p className="text-sm text-[var(--t2)]">아는 낱말 = 섬 1~3 낱말 + 관문 통과 {data.gated.size}개. 이름 칸에 적힌 인물 이름은 세지 않습니다. 새 낱말이 {BOOK_LADDER_DEFAULTS.maxNewWords}개를 넘으면 「다리 필요」. 묶음 안 {BOOK_LADDER_DEFAULTS.reviewMinBooks}권 이상 낱말 {ladder.reviewEligibleCount}개 · 한 권에만 나오는 낱말 {ladder.singleBookWords.length}개.</p>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead><tr className="border-b border-[var(--bd)]"><th scope="col" className="py-2 pr-3">차례</th><th scope="col" className="py-2 pr-3">책</th><th scope="col" className="py-2 pr-3">새 낱말</th><th scope="col" className="py-2 pr-3">누적</th><th scope="col" className="py-2">새 낱말(한 권에만 = 밑줄)</th></tr></thead>
          <tbody>{ladder.steps.map((s) => <tr key={s.id} data-needs-bridge={s.needsBridge} className="border-b border-[var(--bd)] align-top">
            <td className="py-2 pr-3 tabular-nums">{s.order}</td>
            <th scope="row" className="py-2 pr-3 font-medium" lang="en"><Link className="underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]" href={`/admin/play/words?book=${s.id}`} aria-current={s.id === pickedId ? 'true' : undefined}>{s.title}</Link></th>
            <td className="py-2 pr-3 tabular-nums">{s.newWords.length}{s.needsBridge ? <span className="ml-2 rounded border border-[var(--bd)] px-1 text-xs">다리 필요</span> : null}</td>
            <td className="py-2 pr-3 tabular-nums">{s.cumulativeNew}</td>
            <td className="py-2" lang="en">{s.newWords.map((w, i) => <span key={w}>{i ? ', ' : ''}{ladder.singleBookWords.includes(w) ? <u title="한 권에만">{w}</u> : w}</span>)}</td>
          </tr>)}</tbody>
        </table>
      </div>
    </section>

    {picked ? <section aria-labelledby="bench" className="space-y-2">
      <h2 id="bench" className="text-lg font-semibold">이야기 낱말 — <span lang="en">{picked.title}</span></h2>
      {benchError ? <p role="alert">사전을 읽지 못했습니다 — {benchError}.</p> : bench ? <>
        <p className="text-sm text-[var(--t2)]">새 낱말 {bench.rows.length}개 · {Object.entries(bench.counts).map(([k, n]) => `${STORY_WORD_GATE_KO[k as keyof typeof STORY_WORD_GATE_KO]} ${n}`).join(' · ')}{bench.names.length ? ` · 이름(뺌): ${bench.names.join(', ')}` : ''}. 다른 책 = 모집단 {data.corpus.length}권 중 이 책 밖. 소리 클립은 TTS 하루 한도로 아직 만들지 않았습니다(모두 없음).</p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[960px] text-left text-sm">
            <thead><tr className="border-b border-[var(--bd)]"><th scope="col" className="py-2 pr-3">낱말</th><th scope="col" className="py-2 pr-3">처음 쪽</th><th scope="col" className="py-2 pr-3">이 책</th><th scope="col" className="py-2 pr-3">다른 책</th><th scope="col" className="py-2 pr-3">사전</th><th scope="col" className="py-2 pr-3">아이 적합</th><th scope="col" className="py-2 pr-3">소리 클립 2</th><th scope="col" className="py-2 pr-3">장면 자르기</th><th scope="col" className="py-2">관문</th></tr></thead>
            <tbody>{bench.rows.map((r) => <tr key={r.word} data-gate={r.gate} className="border-b border-[var(--bd)] align-top">
              <th scope="row" className="py-2 pr-3 font-medium" lang="en">{r.word}{r.readThisWay ? <span className="ml-2 rounded border border-[var(--bd)] px-1 text-xs font-normal">이렇게 읽기 필요</span> : null}</th>
              <td className="py-2 pr-3 tabular-nums">{r.firstPage}</td>
              <td className="py-2 pr-3 tabular-nums">{r.timesInBook}</td>
              <td className="py-2 pr-3 tabular-nums">{r.otherBooks}</td>
              <td className="py-2 pr-3">{r.inDictionary ? '있음' : '없음'}</td>
              <td className="py-2 pr-3">{r.kidSafe === true ? '맞음' : r.kidSafe === false ? '안 맞음' : '표시 없음'}</td>
              <td className="py-2 pr-3 text-xs" lang="en">{r.clips.map((c) => <span key={c.id} className="block">{c.id} · {c.status === 'present' ? '있음' : '없음'}</span>)}</td>
              <td className="py-2 pr-3">{r.crop.page}쪽 · {r.crop.status === 'present' ? '있음' : '없음'}</td>
              <td className="py-2">{STORY_WORD_GATE_KO[r.gate]}</td>
            </tr>)}</tbody>
          </table>
        </div>
      </> : null}
    </section> : <p className="text-sm text-[var(--t2)]">이끎 꾸러미가 있는 책이 없습니다.</p>}
  </main>
}
