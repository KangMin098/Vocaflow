// apps/web/src/components/kids/PlayGuardianScope.tsx
'use client'
// 보호자 화면의 범위 안내(PLAY_SCOPE_KR_DESIGN): 섬의 나이대(현실선) · 읽는 책의 단계 · 학교 낱말 덮음 · 열린 바다 · 「다음 앱을 해 볼 때」.
// 나이대는 보호자 안내 문구다 — 아이 화면에 등급처럼 보이지 않는다. 근거가 모자라면 수 대신 「아직 재지 않음」.
// 「다음 앱」은 아직 없으므로 문구와 판정만 — 눌러서 가는 곳이 없다.
import { useEffect, useState } from 'react'
import { PLAY_AGE_KO, READING_STAGE_KO, SCHOOL_LIST_DONE_ISLAND, ZONES, zoneAgeLine } from '@/lib/play-content/scope'
import type { GuardianScopeReport } from '@/app/kids/_data/scope-actions'
import type { CarryOver } from '@/lib/play-content/scope'
import { END_POINT_READING, PLAY_STAGES, STAGE_INFO } from '@/lib/play-content/stages'

const NOT_YET = '아직 재지 않음'

const GRADES: { value: number; label: string }[] = [{ value: 0, label: '아직 학교에 안 다녀요' }, ...[1, 2, 3, 4, 5, 6].map(g => ({ value: g, label: `초등 ${g}학년` }))]

export function PlayGuardianScope({ load, exportCarry, saveGrade }: { load: () => Promise<GuardianScopeReport>; exportCarry?: () => Promise<CarryOver>; saveGrade?: (grade: number | null) => Promise<void> }) {
  const [gradeState, setGradeState] = useState<'idle' | 'busy' | 'saved' | 'failed'>('idle')
  const changeGrade = async (raw: string) => {
    if (!saveGrade) return
    const grade = raw === '' ? null : Number(raw)
    setGradeState('busy')
    try { await saveGrade(grade); setReport(r => r ? { ...r, schoolGrade: grade } : r); setGradeState('saved') } catch { setGradeState('failed') }
  }
  const [saving, setSaving] = useState<'idle' | 'busy' | 'failed'>('idle')
  // 들고 갈 것(§6.2): 보호자 기기에 JSON 파일로 저장 — 다른 곳으로 보내지 않는다
  const save = async () => {
    if (!exportCarry) return
    setSaving('busy')
    try {
      const data = await exportCarry()
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
      const a = document.createElement('a'); a.href = url; a.download = 'play-carry.json'; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000)
      setSaving('idle')
    } catch { setSaving('failed') }
  }
  const [report, setReport] = useState<GuardianScopeReport | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => { let live = true; load().then(r => { if (live) setReport(r) }).catch(() => { if (live) setFailed(true) }); return () => { live = false } }, [load])
  return <section className="kids-guardian-scope" aria-labelledby="kids-scope-heading" data-testid="guardian-scope">
    <h3 id="kids-scope-heading" className="break-keep">어디까지 가나요</h3>
    <p className="break-keep">Play는 {PLAY_AGE_KO} 아이가 그림책으로 영어를 만나는 곳이에요. 나이는 보통 아이의 때이고, 일찍 시작한 아이는 더 빨리 가요.</p>
    <table className="kids-guardian-scope-zones">
      <thead><tr><th scope="col">구역</th><th scope="col">수준</th><th scope="col">나이대</th></tr></thead>
      <tbody>{ZONES.map(zone => <tr key={String(zone.zone)} data-zone={zone.zone}><th scope="row" className="break-keep">{zone.nameKo}</th><td>{zone.level}</td><td className="break-keep">{zoneAgeLine(zone.zone)}</td></tr>)}</tbody>
    </table>
    <table className="kids-guardian-scope-zones" data-testid="scope-stages">
      <caption className="break-keep">네 구간 — 날수가 아니라 할 수 있는 것으로 다음 구간에 가요</caption>
      <thead><tr><th scope="col">구간</th><th scope="col">자리 · 나이대</th><th scope="col">하루 권장</th><th scope="col">끝났다는 표시</th></tr></thead>
      <tbody>{PLAY_STAGES.map(stage => { const info = STAGE_INFO[stage]; const current = report?.stage === stage
        return <tr key={stage} data-stage={stage} aria-current={current ? 'step' : undefined}><th scope="row" className="break-keep">{stage}. {info.nameKo}{current ? ' (지금)' : ''}</th><td className="break-keep">{info.placeKo} · {info.ageKo}</td><td className="break-keep">{info.dailyMinutes}분 · {info.order === 'book-first' ? '책 먼저' : '코스 먼저'}</td><td className="break-keep">{info.doneKo}</td></tr> })}</tbody>
    </table>
    <p className="break-keep">끝 지점(초4 무렵): {END_POINT_READING.storyLevel}단계 책을 혼자 읽고 질문 {END_POINT_READING.questions}개 가운데 {END_POINT_READING.correct}개에 답해요. 서로 다른 날 {END_POINT_READING.days}번 가운데 {END_POINT_READING.passDays}번이면 닿은 거예요.</p>
    <p className="break-keep">섬 {SCHOOL_LIST_DONE_ISLAND}를 마치면 초등 영어 교과서의 낱말을 모두 만난 거예요.</p>
    {failed && <p role="status">기록을 불러오지 못했어요.</p>}
    {!failed && <dl className="kids-guardian-scope-facts">
      <dt>읽는 책의 단계</dt>
      <dd data-testid="scope-reading">{report === null ? '…' : report.reading ? report.reading.map(item => item.storyLevel ? `${READING_STAGE_KO[item.stage]}(책 ${item.storyLevel}단계까지)` : READING_STAGE_KO[item.stage]).join(' · ') : NOT_YET}</dd>
      <dt>학교 낱말 덮음</dt>
      <dd data-testid="scope-school">{report === null ? '…' : report.school ? `초등 목록 ${report.school.total}개 가운데 ${report.school.known}개(${report.school.share}%)를 기억해요` : NOT_YET}</dd>
      <dt>열린 바다</dt>
      <dd data-testid="scope-sea">{report === null ? '…' : report.openSea.open ? `책 ${report.openSea.books}권이 기다려요` : '곧 열려요 — 섬 6 너머, 책이 이끄는 구역이에요'}</dd>
      <dt>다시 읽은 책</dt>
      <dd data-testid="scope-rereads">{report === null ? '…' : report.rereads > 0 ? `${report.rereads}번 — 스스로 푼 기록과 따로 세요` : '아직 없어요'}</dd>
      <dt><label htmlFor="kids-scope-grade">학년</label></dt>
      <dd>{report === null ? '…' : <><select id="kids-scope-grade" className="kids-guardian-scope-grade" value={report.schoolGrade ?? ''} disabled={!saveGrade || gradeState === 'busy'} onChange={event => void changeGrade(event.target.value)}>
        <option value="">고르지 않음</option>{GRADES.map(g => <option key={g.value} value={g.value}>{g.label}</option>)}
      </select>{gradeState === 'saved' && <span role="status"> 저장했어요. 다음에 열 때 판정에 반영돼요.</span>}{gradeState === 'failed' && <span role="status"> 저장하지 못했어요.</span>}</>}</dd>
      <dt>끝 지점 읽기</dt>
      <dd data-testid="scope-end-point">{report === null ? '…' : report.endPoint ? report.endPoint.reached ? '닿았어요' : `최근 ${report.endPoint.days}날 가운데 ${report.endPoint.passedDays}날 넘었어요` : NOT_YET}</dd>
      <dt>다음 앱을 해 볼 때(중간 표시)</dt>
      <dd data-testid="scope-next">{report === null ? '…' : report.nextApp.show ? '이제 다음 앱을 함께 써 봐도 좋아요(권유예요 — 지금 앱을 그만둘 필요는 없어요)' : report.nextApp.because === 'grade-unknown' ? '아직 판정하지 않아요(학년 정보를 받으면 알려 드려요)' : '아직은 Play가 잘 맞아요'}</dd>
    </dl>}
    {exportCarry && <p><button type="button" className="kids-guardian-scope-export" onClick={save} disabled={saving === 'busy'}>배운 기록 파일로 저장</button>{saving === 'failed' && <span role="status"> 저장하지 못했어요.</span>}</p>}
  </section>
}
