// apps/web/src/components/kids/PlayMonthlyCollection.tsx
'use client'
import { useEffect, useMemo, useState } from 'react'
import { BookOpen, Mic, PencilLine, Play } from 'lucide-react'
import { readMonthlyCollection } from '@/app/kids/_data/monthly-collection-actions'
import { pickRetellClip, type MonthlyCollection } from '@/app/kids/_data/monthly-collection'
import { usePlayLocalRecordings } from './PlayLocalRecordings'
import { useKidsAudio } from './useKidsAudio'

const defaultNow = () => new Date()

/** 보호자 「한 달 모음」(§7.4): 숫자가 아니라 실물 — 표지·목소리·문장. 비교·점수 없음. 목소리는 기기 안에서만 재생한다. */
export function PlayMonthlyCollection({ childId, load = readMonthlyCollection, now = defaultNow, play, stop }: { childId: string; load?: (childId: string) => Promise<MonthlyCollection>; now?: () => Date; play?: (src: string) => void; stop?: () => void }) {
  const [data, setData] = useState<MonthlyCollection | null>(null), [failed, setFailed] = useState(false)
  const recordings = usePlayLocalRecordings(), device = useKidsAudio()
  const playClip = play ?? device.play, stopClip = stop ?? device.stop
  useEffect(() => {
    let live = true
    setData(null); setFailed(false)
    load(childId).then(value => { if (live) setData(value) }, () => { if (live) setFailed(true) })
    return () => { live = false }
  }, [childId, load])
  const clip = useMemo(() => data && recordings?.childId === childId ? pickRetellClip(recordings.clips, data, now()) : null, [data, recordings, childId, now])
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    if (!clip) { setUrl(null); return }
    const next = URL.createObjectURL(clip.blob)
    setUrl(next)
    return () => { stopClip(); URL.revokeObjectURL(next) }
  }, [clip, stopClip])
  if (failed) return <section className="play-monthly-collection" aria-label="한 달 모음"><h3>한 달 모음</h3><p role="alert">한 달 모음을 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.</p></section>
  if (!data) return <section className="play-monthly-collection" aria-label="한 달 모음" aria-busy="true"><h3>한 달 모음</h3><p>불러오는 중이에요.</p></section>
  const empty = !data.books.length && !data.sentences.length && !clip
  return <section className="play-monthly-collection" aria-label="한 달 모음">
    <h3>한 달 모음</h3>
    {empty ? <p className="break-keep" data-monthly-empty>아직 모인 것이 없어요</p> : <>
      {data.books.length > 0 && <div data-monthly="books"><h4><BookOpen aria-hidden size={20} /> 혼자 읽은 책</h4>
        <ul style={{ display: 'flex', flexWrap: 'wrap', gap: 12, listStyle: 'none', padding: 0 }}>{data.books.map(book => <li key={book.bookId} style={{ width: 120 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={book.cover} alt={`${book.title} 표지`} width={120} height={120} style={{ objectFit: 'cover', borderRadius: 12 }} /><span className="break-keep">{book.title}</span></li>)}</ul></div>}
      {clip && <div data-monthly="voice"><h4><Mic aria-hidden size={20} /> 다시 말한 목소리</h4>
        <button type="button" className="kids-button" style={{ minHeight: 44 }} disabled={!url} aria-label="아이가 다시 말한 목소리 듣기(이 기기 안에서만)" onClick={() => { if (url) { stopClip(); playClip(url) } }}><Play aria-hidden size={24} />{clip.word ? <span lang="en">{clip.word}</span> : '듣기'}</button>
        <p className="break-keep">목소리는 이 기기에만 있어요.</p></div>}
      {data.sentences.length > 0 && <div data-monthly="sentences"><h4><PencilLine aria-hidden size={20} /> 아이가 쓴 문장</h4><ul>{data.sentences.map(sentence => <li key={sentence} lang="en">{sentence}</li>)}</ul></div>}
    </>}
  </section>
}
