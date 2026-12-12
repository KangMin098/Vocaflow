// apps/web/src/components/curriculum/BandDemo.tsx
// 구간 페이지 맨 위 시연(4차 판정 §0-4-4·5) — 그 구간 학습자가 실제로 하는 것 세 가지를 글자·도형 모션으로.
// 그림·소리 자산이 없으므로 있는 것처럼 꾸미지 않는다(사진·일러스트·재생 단추 없음). 다섯 구간이 서로 다른 장면이다.
// 기계 일러스트·「시험장의 물건」 시각 언어는 쓰지 않는다. 시연 글은 예시이며 학습 효과를 말하지 않는다.

import type { CSSProperties, ReactNode } from 'react'

import type { BandSlug } from '@/lib/curriculum/bands'

import s from './BandDemo.module.css'

interface Act {
  title: string
  stage: ReactNode
}

const i = (n: number) => ({ '--i': n }) as CSSProperties

function Words({ text }: { text: string }) {
  return (
    <p lang="en" className="font-serif text-[22px] leading-[1.6]">
      {text.split(' ').map((w, n) => (
        <span key={n} className={s.word} style={i(n)}>
          {w}
          {n < text.split(' ').length - 1 ? ' ' : ''}
        </span>
      ))}
    </p>
  )
}

function Pair({ shape, word, n }: { shape: ReactNode; word: string; n: number }) {
  return (
    <div className="flex items-center gap-3">
      <span aria-hidden="true" className="inline-flex h-10 w-10 shrink-0 items-center justify-center">
        {shape}
      </span>
      <span className="h-[2px] w-12 overflow-hidden" aria-hidden="true">
        <span className={`block ${s.link}`} style={{ animationDelay: `${n * 0.7}s` }} />
      </span>
      <span lang="en" className="font-serif text-[20px] text-[var(--t1)]">
        {word}
      </span>
    </div>
  )
}

function Sound() {
  return (
    <div className="flex items-center gap-6">
      <span aria-hidden="true" className="relative inline-block h-14 w-14">
        <span className={s.ring} />
        <span className={`${s.ring} ${s.ring2}`} />
        <span className={`${s.ring} ${s.ring3}`} />
        <span className="absolute inset-[35%] rounded-full bg-[var(--ju)]" />
      </span>
      <span className="font-mono text-[28px] font-[700] text-[var(--t1)]">/b/</span>
      <span lang="en" className="font-serif text-[22px] text-[var(--t2)]">
        <b className="text-[var(--t1)]">b</b>all · <b className="text-[var(--t1)]">b</b>ox
      </span>
    </div>
  )
}

function Blend() {
  return (
    <p lang="en" aria-label="c a t 를 이어 cat" className="font-serif text-[32px] font-[600] text-[var(--t1)]">
      <span className={`${s.merge} ${s.mergeL}`}>c</span>
      <span className={`${s.merge} ${s.mergeC}`}>a</span>
      <span className={`${s.merge} ${s.mergeR}`}>t</span>
    </p>
  )
}

function Sort({ groups }: { groups: [string, string[]][] }) {
  return (
    <div className="grid grid-cols-2 gap-3">
      {groups.map(([head, words], g) => (
        <div key={head} className="rounded-[var(--r-md)] border border-[var(--bd)] p-2">
          <p className="font-display text-[12px] font-[700] text-[var(--t2)]">{head}</p>
          <p lang="en" className="mt-1 font-serif text-[16px] text-[var(--t1)]">
            {words.map((w, n) => (
              <span key={w} className={`mr-2 inline-block ${s.fade}`} style={i(g * 2 + n)}>
                {w}
              </span>
            ))}
          </p>
        </div>
      ))}
    </div>
  )
}

function Mark({ before, word, after }: { before: string; word: string; after: string }) {
  return (
    <p lang="en" className="font-serif text-[18px] leading-[1.6] text-[var(--t2)]">
      {before}{' '}
      <span className={s.word} style={i(1)}>
        {word}
      </span>{' '}
      {after}
    </p>
  )
}

function Chunks({ parts }: { parts: string[] }) {
  return (
    <p lang="en" className="font-serif text-[18px] leading-[1.7] text-[var(--t1)]">
      {parts.map((p, n) => (
        <span key={n} className={`inline-block ${s.fade}`} style={i(n)}>
          {p}
          {n < parts.length - 1 && <span className="mx-1 font-mono text-[var(--ju)]">/</span>}
        </span>
      ))}
    </p>
  )
}

function Timer({ label }: { label: string }) {
  return (
    <div>
      <p className="font-body text-[14px] text-[var(--t2)]">{label}</p>
      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[var(--bg2)]" aria-hidden="true">
        <div className={s.fill} />
      </div>
    </div>
  )
}

function Chips({ items }: { items: string[] }) {
  return (
    <p className="flex flex-wrap gap-2">
      {items.map((t, n) => (
        <span key={t} className={`rounded-full border border-[var(--ju)] px-3 py-1 font-display text-[13px] font-[600] text-[var(--t1)] ${s.fade}`} style={i(n)}>
          {t}
        </span>
      ))}
    </p>
  )
}

const ACTS: Record<BandSlug, Act[]> = {
  preschool: [
    { title: '소리 듣기', stage: <Sound /> },
    {
      title: '그림과 낱말 짝',
      stage: (
        <div className="space-y-3">
          <Pair n={0} word="ball" shape={<span className="block h-8 w-8 rounded-full bg-[var(--ju)]" />} />
          <Pair n={1} word="box" shape={<span className="block h-8 w-8 rounded-[4px] border-2 border-[var(--ju)]" />} />
        </div>
      ),
    },
    { title: '한 줄 그림책', stage: <Words text="The cat sees a red ball." /> },
  ],
  elementary: [
    { title: '소리를 이어 읽기', stage: <Blend /> },
    { title: '생활 낱말 묶기', stage: <Sort groups={[['학교', ['desk', 'book']], ['음식', ['rice', 'milk']]]} /> },
    { title: '짧은 이야기', stage: <Words text="Mina went to the park with her dog." /> },
  ],
  middle: [
    { title: '모르는 낱말을 앞뒤로 짐작', stage: <Mark before="The old bridge was" word="fragile," after="so only one person could cross at a time." /> },
    { title: '긴 문장을 끊어 읽기', stage: <Chunks parts={['The book', 'that I borrowed', 'from the library', 'was about whales.']} /> },
    { title: '처음 본 낱말 모으기', stage: <Chips items={['fragile', 'borrow', 'whale']} /> },
  ],
  high: [
    { title: '근거가 되는 문장 찾기', stage: <Chunks parts={['Many think rest is wasted time.', 'Yet the brain sorts memories during sleep.']} /> },
    { title: '글의 흐름을 잇는 말', stage: <Chips items={['However', 'As a result', 'For example']} /> },
    { title: '정해진 시간 안에 읽기', stage: <Timer label="한 편을 끝까지 — 시간 막대" /> },
  ],
  adult: [
    { title: '목적 고르기', stage: <Chips items={['업무 메일', '여행', '원서 읽기', '시험']} /> },
    { title: '원문 그대로 읽기', stage: <Words text="It was the best of times, it was the worst of times." /> },
    { title: '분야 낱말 넓히기', stage: <Sort groups={[['업무', ['deadline', 'invoice']], ['여행', ['layover', 'fare']]]} /> },
  ],
}

export function BandDemo({ slug }: { slug: BandSlug }) {
  return (
    <ol aria-label="이 구간에서 하는 것" className="grid grid-cols-[minmax(0,1fr)] gap-3 md:grid-cols-3">
      {ACTS[slug].map((a, n) => (
        <li key={a.title} className="rounded-[var(--r-lg,12px)] border border-[var(--bd)] bg-[var(--bg)] p-4">
          <p className="font-display text-[13px] font-[700] text-[var(--ju)]">
            {n + 1} · {a.title}
          </p>
          <div className={`mt-3 flex items-center ${s.stage}`}>{a.stage}</div>
        </li>
      ))}
    </ol>
  )
}
