// apps/web/src/components/kids/PlayCurriculumPreview.tsx
'use client'
import { useState } from 'react'
import type { PlayGuardianPreview } from '@/lib/play-content/guardian-preview'
import { track } from '@/lib/analytics/client'

export function PlayCurriculumPreview({ preview, currentUnitId }: { preview?: PlayGuardianPreview[]; currentUnitId: string | null }) {
  const levels = (preview ?? []).flatMap(island => island.levels.map(level => ({ ...level, islandTitle: island.title })))
  const [selectedLevel, setSelectedLevel] = useState(() => levels.find(level => level.units.some(unit => unit.id === currentUnitId))?.id ?? levels[0]?.id ?? '')
  const [selectedUnit, setSelectedUnit] = useState(currentUnitId ?? '')
  const level = levels.find(item => item.id === selectedLevel) ?? levels[0]
  const unit = level?.units.find(item => item.id === selectedUnit) ?? level?.units[0]
  return <section className="play-curriculum-preview" aria-label="커리큘럼 미리보기">
    <h3>앞으로 만날 그림과 소리</h3>
    <p>발행된 코스의 낱말과 책입니다. 어린이 적합 표기가 확인된 책만 표시합니다. 미리보기는 학습 완료나 독립 정답으로 기록하지 않습니다.</p>
    {!levels.length ? <p role="status">발행된 커리큘럼을 아직 확인하지 못했습니다.</p> : <>
      <label>여행 묶음 미리보기<select value={level?.id ?? ''} onChange={event => { setSelectedLevel(event.target.value); setSelectedUnit(''); track({ name: 'kids_action', props: { action: 'guardian_preview', activity: 'none' } }) }}>{levels.map(item => <option key={item.id} value={item.id}>{item.islandTitle} · {item.title} · V{item.vLevel}</option>)}</select></label>
      <div className="play-preview-units" aria-label="유닛 선택">{level?.units.map(item => <button key={item.id} type="button" aria-pressed={unit?.id === item.id} onClick={() => setSelectedUnit(item.id)}>{item.title}{item.id === currentUnitId && <span> · 지금 위치</span>}</button>)}</div>
      {unit ? <div className="play-preview-detail" aria-live="polite"><h4>{unit.title}</h4><p>코스 {unit.courseCount}개 · 만날 낱말 {unit.words.length}개 · 그림책 활동 {unit.books.length}개</p><h4>만날 낱말</h4>{unit.words.length ? <ul className="play-preview-words">{unit.words.map(word => <li key={word.word}><span lang="en">{word.word}</span> · {word.ko}</li>)}</ul> : <p>확인된 낱말이 없습니다.</p>}<h4>함께 읽을 책</h4>{unit.books.length ? <ul>{unit.books.map((book, index) => <li key={`${book.courseId}-${index}`}>{book.title} · {book.pageCount}장면{book.talkKo && <p>대화 카드: {book.talkKo} → <span lang="en">{book.answerEn}</span></p>}{book.missionKo && <p>우리 집에서: {book.missionKo}</p>}{book.credit && <p lang="en">{book.credit}</p>}</li>)}</ul> : <p>발행된 어린이 그림책 활동이 없습니다.</p>}</div> : <p>이 묶음에 발행된 유닛이 없습니다.</p>}
    </>}
  </section>
}
