// apps/web/src/app/admin/curation/ClassicReaderPreview.tsx
'use client'

import { useRef, useState } from 'react'
import type { EditionArtifact } from '@vocaflow/library-pipeline/story'
import { StoryUnitText } from '@/components/library/story/StoryUnitText'
import styles from '@/components/library/story/story.module.css'
import type { StoryUnitMedia } from '@/lib/library/story/learner-types'

// 서버가 검증한 파일만 전달받는다. 학습자 RPC, 저장, 완료 기록은 호출하지 않는다.
export function ClassicReaderPreview({ edition, urls }: { edition: EditionArtifact; urls: string[] }) {
  const [index, setIndex] = useState(0)
  const dialog = useRef<HTMLDialogElement>(null)
  const title = useRef<HTMLHeadingElement>(null)
  const unit = edition.units[index]!
  const media: StoryUnitMedia = {
    releaseKey: '', unitIndex: index, format: null, fps: null, cues: [], attribution: null,
    illustrations: edition.assets.flatMap((a, i) => {
      const pic = a.illustration
      if (!pic || !a.unit_ids.includes(unit.unit_id)) return []
      return [{ assetId: a.asset_id, inherited: a.origin === 'inherited_from_source', url: urls[i] ?? pic.url, sha256: pic.sha256, altKo: pic.alt_ko,
        width: pic.width, height: pic.height, role: pic.role, afterParagraph: pic.after_paragraph }]
    }),
  }
  const go = (next: number) => {
    setIndex(next)
    dialog.current?.scrollTo(0, 0)
    title.current?.focus()
  }
  const control = 'min-h-11 rounded-[var(--r-md)] border border-[var(--bd)] px-3 py-2 focus-visible:outline focus-visible:outline-2 disabled:opacity-50'
  return <>
    <button className={control} type="button" onClick={() => dialog.current?.showModal()}>학습자 읽기 화면 미리보기</button>
    <dialog ref={dialog} aria-labelledby="classic-reader-heading" className="m-auto max-h-[96dvh] w-[min(100%,58rem)] max-w-full overflow-auto bg-[var(--bg)] p-4 text-[var(--t1)] backdrop:bg-black/40">
      <article className={styles.page}>
        <header className={styles.head}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className={styles.meta}>발행 전 · 학습 기록 저장 안 함</p>
            <button className={control} type="button" onClick={() => dialog.current?.close()}>미리보기 닫기</button>
          </div>
          <h2 tabIndex={-1} ref={title} id="classic-reader-heading" className={styles.title} lang="en">{unit.title ?? edition.title}</h2>
          <label className={styles.meta}>{edition.title} · 회차 선택{' '}
            <select className={control + ' max-w-full'} value={index} onChange={e => go(Number(e.target.value))}>
              {edition.units.map((u, i) => <option key={u.unit_id} value={i}>{i + 1}. {u.title}</option>)}
            </select>
          </label>
        </header>
        <StoryUnitText key={unit.unit_id} text={unit.text} media={media} tracing={false} />
        <div className="flex items-center justify-between gap-2">
          <button className={control} type="button" disabled={index === 0} onClick={() => go(index - 1)}>이전 회차</button>
          <span>{index + 1} / {edition.units.length}</span>
          <button className={control} type="button" disabled={index + 1 === edition.units.length} onClick={() => go(index + 1)}>다음 회차</button>
        </div>
      </article>
    </dialog>
  </>
}
