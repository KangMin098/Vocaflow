// apps/web/src/components/book-reading-scenes/AliceFixturePreview.tsx
import 'server-only'
import { BookContentReader } from '@/components/library/reader/BookContentReader'
import { ALICE_FIXTURE_BOOK_ID, type FixtureQuery } from './dev-fixture'
import { readAliceFixture } from './alice-fixture-loader'

export default async function AliceFixturePreview({ query }: { query: FixtureQuery }) {
  const data = await readAliceFixture(query)
  return <div className="book-preview-reference catalog-detail-reference flex flex-col gap-4" data-reader-provenance="repository-gutenberg-11-chapter-1">
    <p role="status" className="break-keep border border-[var(--bd)] bg-[var(--bg2)] px-4 py-3 font-body text-[13px] leading-relaxed text-[var(--t1)]">
      로컬 개발용 · Project Gutenberg #11의 저장소 fixture 1장입니다. 발행 도서 본문이나 내 학습 등록 기록이 아닙니다.
    </p>
    <BookContentReader
      readingSceneOptIn={true}
      key="alice-gutenberg-11-fixture"
      libraryBookId={ALICE_FIXTURE_BOOK_ID}
      bookTitle="Alice’s Adventures in Wonderland · 로컬 fixture"
      bookAuthor="Lewis Carroll"
      sourceUrl="https://www.gutenberg.org/ebooks/11"
      license="저장소 테스트 fixture · Project Gutenberg #11"
      cefrLevel={null}
      totalWordCount={data.chapter.word_count}
      chapters={data.chapters}
      initialContent={data.chapter}
      localFixture
      mode="user-preview"
      footerSlot={<p className="break-keep font-body text-[12px] text-[var(--t2)]">이 개발용 본문에서는 등록·진도·단어장 저장을 하지 않습니다.</p>}
    />
  </div>
}
