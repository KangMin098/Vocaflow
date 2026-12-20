// apps/web/src/app/(main)/reading-lab/page.tsx
//
// 구문독해(중등 V3~V5) — 한 문장 끊어 읽기 동작판(지시함 3막 J). 문장은 학습자 칸에서 읽히는
// 발행 글(실측)에서 온다. 그런 글이 없거나 못 읽으면 기존 「준비 중」 안내를 그대로 보인다.

import { CourseHead } from '@/components/curriculum/Atlas'
import atlas from '@/components/curriculum/atlas.module.css'
import type { Metadata } from 'next'

import { CourseComing } from '@/components/learner/CourseComing'
import { ReadingLabBoard } from '@/components/reading-lab/ReadingLabBoard'
import { readingLabSourceLine } from '@/lib/reading-lab/label'
import { loadReadingLab } from '@/lib/reading-lab/load'

export const metadata: Metadata = { title: '구문독해' }
export const dynamic = 'force-dynamic'

export default async function Page() {
  const data = await loadReadingLab()
  if (!data || data.sentences.length === 0) return <CourseComing band="middle" />
  return (
    <div className={atlas.stage}>
      <CourseHead slug="middle" title="한 문장, 끊어 읽기" />
      <p className="mt-2 mb-6 text-sm text-[var(--t2)] break-keep">
        {readingLabSourceLine(data.rung, data.diagnosed, data.articleCount)}
      </p>
      <ReadingLabBoard
        sentences={data.sentences.map((s) => ({ text: s.text, articleTitle: s.articleTitle, readableFrom: s.readableFrom }))}
      />
    </div>
  )
}
