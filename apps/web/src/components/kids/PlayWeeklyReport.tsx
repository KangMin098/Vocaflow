// apps/web/src/components/kids/PlayWeeklyReport.tsx
'use client'
import { useEffect, useRef, useState } from 'react'
import { Printer } from 'lucide-react'
import type { KidsGuardianReport } from '@/app/kids/_data/rewards'
import type { PlayReviewWeekItem } from '@/app/kids/_data/word-memory-server'
import { track } from '@/lib/analytics/client'
import { learnedCount, nextSkillToGrow, SKILLS, skillStage, type GrowthWeek, STAGE_NAMES, type PlayGrowth, type Skill } from '@/lib/play-content/growth'
import { MOTTO_SKILLS, type MottoSkill } from '@/lib/play-content/motto'
import { aloneShare, shiftDay } from '@/lib/play-content/reading-amount'
import { readWalkSeen, walkCountIn } from '@/lib/play-device/walk-seen'
import './play-weekly-report.css'

/** §7.4 첫 줄 네 칸 — 비교·등급 없이 수만. 근거 출처가 없으면 「아직 재지 않아요」. */
export const MOTTO_CELL_LABELS: Record<MottoSkill, { label: string; unit: string }> = {
  listen: { label: '처음 듣고 이해한 것', unit: '개' },
  read: { label: '혼자 읽은 책', unit: '권' },
  speak: { label: '스스로 말한 문장', unit: '개' },
  write: { label: '스스로 쓴 문장', unit: '개' },
}
export function mottoCells(period: KidsGuardianReport['lastWeek']) {
  return MOTTO_SKILLS.map(skill => {
    const count = period.motto?.[skill] ?? null
    return { skill, label: MOTTO_CELL_LABELS[skill].label, value: count === null ? '아직 재지 않아요' : `${count}${MOTTO_CELL_LABELS[skill].unit}`, measured: count !== null }
  })
}

/** 지난주 리포트 한 장: 영수증에서 계산한 수치만 쓰고, 기록이 없는 항목은 「기록 없음」으로 둔다(추정하지 않음). */
export function weeklyReportRows(report: KidsGuardianReport, reviews: readonly PlayReviewWeekItem[]) {
  const week = report.lastWeek
  const minutes = Math.round(week.activeSeconds / 60)
  return {
    period: `${week.from} – ${week.to}`,
    motto: mottoCells(week),
    stats: [
      { label: '학습 시간', value: week.activeSeconds > 0 ? `${minutes}분` : '기록 없음' },
      { label: '끝낸 코스', value: `${week.completedCourses}개` },
      { label: '끝까지 읽은 책', value: `${week.finishedBooks}권` },
      { label: '통과한 유닛 퀴즈', value: `${week.unitPasses}개` },
    ],
    independent: week.independentCorrectWords,
    exposed: week.exposedWords.filter(word => !week.independentCorrectWords.includes(word)),
    reviewed: reviews.length,
    reviewedCorrect: reviews.filter(item => item.correct).length,
    next: report.nextWords,
  }
}

const diff = (now: number, before: number, unit: string, than = '그 전 주') => now === before ? `${than}와 같아요` : `${than}보다 ${now > before ? '+' : '−'}${Math.abs(now - before).toLocaleString('ko-KR')}${unit}`
const minutesOf = (seconds: number) => Math.round(seconds / 60)
/** 들은 시간 글(15차) — 1분이 안 되면 초로. 20초가 「0분」으로 보여 들은 것이 없는 것처럼 읽혔다. */
export const listenedText = (seconds: number) => seconds > 0 && seconds < 60 ? `${Math.round(seconds)}초` : `${minutesOf(seconds)}분`

type ReadingTotalsView = NonNullable<KidsGuardianReport['reading']>['week']
const rereadsOf = (t: ReadingTotalsView) => t.rereads ?? 0
const hasReading = (t: ReadingTotalsView) => t.books > 0 || rereadsOf(t) > 0 || t.words > 0 || t.listenedSeconds > 0

/**
 * 한 기간의 줄. 비교 문구는 비교할 기간에 값이 있을 때만(없으면 null — 빈 기간과의 「+4권」은 그리지 않는다).
 * walks: 이 기기에서 이 아이가 끝까지 넘긴 그림 산책 수(10차) — 모르면 null(줄 없음). 읽은 책·낱말·들은 시간에는 넣지 않는다.
 * 읽은 책이 0권이면 「혼자 읽은 비율」은 그리지 않는다(나눌 책이 없다 — 「기록 없음」이 모자람처럼 읽혔다).
 * 다시 읽은 책(12차)은 읽은 책에 넣지 않고 있을 때만 따로 한 줄(비교 문구 없음).
 * base 가 null 이면 비교 문구를 쓰지 않는다(13차 — 아직 끝나지 않은 주).
 */
function periodRows(now: ReadingTotalsView, base: ReadingTotalsView | null, than: string, walks: number | null = null) {
  const compare = !!base && hasReading(base)
  const share = aloneShare(now), shareBase = base && compare ? aloneShare(base) : null
  const rows = [
    { label: '읽은 책', value: `${now.books}권`, note: compare ? diff(now.books, base!.books, '권', than) : null, detail: now.books ? `혼자 ${now.byWay.alone} · 같이 ${now.byWay.together} · 읽어 주기 ${now.byWay.aloud}` : null },
    { label: '읽은 낱말', value: `${now.words.toLocaleString('ko-KR')}개`, note: compare ? diff(now.words, base!.words, '개', than) : null, detail: '혼자 읽기·같이 읽기로 끝까지 읽은 책만' },
    { label: '들은 시간', value: listenedText(now.listenedSeconds), note: compare ? diff(minutesOf(now.listenedSeconds), minutesOf(base!.listenedSeconds), '분', than) : null, detail: '읽어 주기·듣기만' },
    { label: '혼자 읽은 비율', value: share === null ? '기록 없음' : `${Math.round(share * 100)}%`, note: shareBase === null ? null : `${than} ${Math.round(shareBase * 100)}%`, detail: null },
  ]
  if (rereadsOf(now) > 0) rows.splice(1, 0, { label: '다시 읽은 책', value: `${rereadsOf(now)}권`, note: null, detail: '앞서 읽은 책을 다른 날 다시 읽은 것 · 읽은 책 수에는 넣지 않아요' })
  // 15차: 읽어 주기로만 읽었으면(혼자·같이 0) 비율도 그리지 않는다 — 섬 1 아이의 「0%」는 아직 열리지 않은 방식을 모자람처럼 보였다.
  const out = now.books > 0 && now.byWay.alone + now.byWay.together > 0 ? rows : rows.filter(row => row.label !== '혼자 읽은 비율')
  if (walks !== null && walks > 0) out.push({ label: '그림 산책', value: `${walks}권`, note: null, detail: '글 없는 그림책 · 이 기기에서 본 것만' })
  return out
}

/** 이 기기의 그림 산책 수(이번 주 지금까지 · 지난주). 아이를 모르거나 저장소를 못 읽으면 null. */
export function walkCounts(childId: string | null | undefined, report: Pick<KidsGuardianReport, 'lastWeek' | 'today'>, seen = readWalkSeen()) {
  if (!childId) return null
  const { from, to } = report.lastWeek
  const today = report.today.to
  return { lastWeek: walkCountIn(seen, childId, from, to), thisWeek: today > to ? walkCountIn(seen, childId, shiftDay(to, 1), today) : 0 }
}

/**
 * 읽어 준 책이 아직 없고 그림 산책만 했을 때의 한 줄(10차) — 재촉·모자람으로 읽히지 않게 지금 하는 것과 다음에 열리는 때만 쓴다.
 * 읽어 준 책이 있거나 그림 산책도 없으면 null.
 */
export function walkOnlyNote(reading: KidsGuardianReport['reading'], walks: { lastWeek: number; thisWeek: number } | null): string | null {
  if (!reading || !walks || walks.lastWeek + walks.thisWeek === 0) return null
  const books = reading.week.books + rereadsOf(reading.week) + (reading.now ? reading.now.books + rereadsOf(reading.now) : 0)
  if (books > 0) return null
  return '지금은 그림을 넘기며 그림 속 낱말을 짚는 그림 산책으로 책을 만나고 있어요. 코스에서 만난 낱말이 책 글의 대부분이 되면 읽어 주는 책이 함께 열려요.'
}

/**
 * 읽은 양(PLAY_METHOD_ALIGNMENT §3.4 · 5차 §3) — 「이번 주 지금까지」를 먼저, 리포트 주(지난주)를 그 아래에.
 * 13차: 이번 주 지금까지는 비교하지 않는다 — 끝나지 않은 주를 지난주 전체와 견주면 주 중반마다 「지난주보다 −1권」처럼 모자람으로 읽힌다.
 * 끝난 지난주만, 그 전 주에 값이 있을 때 그 전 주와 비교한다.
 * 다른 아이와 비교하지 않고, 목표·남은 수를 적지 않는다. 기록이 없으면 null(칸을 그리지 않는다).
 */
export function readingRows(reading: KidsGuardianReport['reading'], walks: { lastWeek: number; thisWeek: number } | null = null) {
  if (!reading) return null
  return {
    thisWeek: reading.now ? periodRows(reading.now, null, '지난주', walks?.thisWeek ?? null) : null,
    lastWeek: periodRows(reading.week, reading.before, '그 전 주', walks?.lastWeek ?? null),
  }
}

/**
 * 보호자 코칭 한 줄(지난주 수치로 고른다). 근거: 부모 참여 읽기 개입은 단순 격려보다 「아이가 읽는 것을 듣는 법」을
 * 가르칠 때 효과가 크다(PLAY_GROWTH_DESIGN §4·§6). 효과를 약속하지 않고 할 일 하나만 제안한다.
 */
export function coachingTip(rows: ReturnType<typeof weeklyReportRows>, activeSeconds: number, finishedBooks: number): string {
  if (activeSeconds <= 0) return '이번 주는 하루 10분, 정해 둔 시간에 아이 옆에서 함께 시작해 보세요. 쉬는 날이 있어도 괜찮아요.'
  if (finishedBooks > 0) return '아이가 끝까지 읽은 책을 한 번 소리 내어 읽어 달라고 하고, 틀려도 고치지 말고 끝까지 들어 준 뒤 「무슨 이야기였어?」 하고 물어보세요.'
  if (rows.exposed.length > rows.independent.length) return '만난 낱말 하나를 골라 「이건 영어로 뭐였지?」 하고 물어보세요. 맞혔는지보다 떠올리려고 한 노력을 칭찬해 주세요.'
  return '스스로 고른 낱말로 집 안 물건 찾기 놀이를 해 보세요. 아이가 영어로 말하면 그대로 따라 말해 주는 것만으로 충분해요.'
}

export function PlayWeeklyReport({ name, report, reviews = [], growth, childId = null }: { name: string; report: KidsGuardianReport; reviews?: readonly PlayReviewWeekItem[]; growth?: PlayGrowth | null; childId?: string | null }) {
  const rows = weeklyReportRows(report, reviews)
  // 그림 산책은 기기 기록이라 화면에 붙은 뒤에 읽는다(서버 그림과 어긋나지 않게).
  const [walks, setWalks] = useState<{ lastWeek: number; thisWeek: number } | null>(null)
  useEffect(() => { setWalks(walkCounts(childId, report)) }, [childId, report])
  const reading = readingRows(report.reading, walks)
  const walkNote = walkOnlyNote(report.reading, walks)
  const section = useRef<HTMLElement>(null)
  function print() {
    track({ name: 'kids_action', props: { action: 'guardian_report', activity: 'none' } })
    // 모달 대화상자 안의 내용은 공용 인쇄 규칙에서 빠진다 → 본문 바로 아래에 복사본을 두고 그것만 인쇄한다.
    const copy = document.createElement('div')
    copy.id = 'play-print-root'
    copy.className = 'vf-sheet' // 앱 공용 인쇄 규칙(globals.css): 인쇄 때 본문의 .vf-sheet 만 남는다
    if (section.current) copy.append(section.current.cloneNode(true))
    document.body.append(copy)
    document.documentElement.dataset.playPrint = 'weekly'
    const done = () => { delete document.documentElement.dataset.playPrint; copy.remove(); window.removeEventListener('afterprint', done) }
    window.addEventListener('afterprint', done)
    window.print()
  }
  return <section ref={section} className="play-weekly-report" aria-label="지난주 리포트">
    <header><h3>{name}의 지난주 리포트</h3><p>{rows.period} · 한국 시간</p>
      <button type="button" className="play-weekly-print" onClick={print}><Printer aria-hidden size={22} /><span>인쇄 · PDF 저장</span></button></header>
    <dl className="play-weekly-stats play-weekly-motto" aria-label="스스로 한 것">{rows.motto.map(cell => <div key={cell.skill} data-measured={cell.measured}><dt>{cell.label}</dt><dd>{cell.value}</dd></div>)}</dl>
    <dl className="play-weekly-stats">{rows.stats.map(stat => <div key={stat.label}><dt>{stat.label}</dt><dd>{stat.value}</dd></div>)}</dl>
    {reading && <>
      <h4>읽은 양</h4>
      {reading.thisWeek && <ReadingAmount title="이번 주 지금까지" rows={reading.thisWeek} />}
      <ReadingAmount title="지난주" rows={reading.lastWeek} />
      {walkNote && <p className="play-weekly-note" data-walk-only="">{walkNote}</p>}
      <p className="play-weekly-note">같은 책은 하루 한 번만 세고, 쪽을 너무 빨리 넘긴 책(쪽당 2초 미만이 절반 이상)은 세지 않습니다. 읽은 양은 별·계단과 상관없습니다.</p>
    </>}
    <h4>첫 퀴즈에서 스스로 고른 낱말 {rows.independent.length}개</h4>
    {rows.independent.length ? <p lang="en">{rows.independent.join(' · ')}</p> : <p>지난주 기록이 없어요.</p>}
    <h4>그림과 소리로 만난 낱말 {rows.exposed.length}개</h4>
    {rows.exposed.length ? <p lang="en">{rows.exposed.join(' · ')}</p> : <p>지난주 기록이 없어요.</p>}
    <h4>다시 만나기</h4>
    <p>{rows.reviewed ? `${rows.reviewed}번 중 첫 선택으로 ${rows.reviewedCorrect}번 맞혔어요.` : '지난 7일 동안 다시 만난 낱말이 없어요.'}</p>
    <h4>다음에 만날 낱말</h4>
    {rows.next.length ? <p lang="en">{rows.next.join(' · ')}</p> : <p>다음 코스 낱말을 아직 정하지 않았어요.</p>}
    {growth && <GrowthStages growth={growth} />}
    <h4>이번 주 함께 해 볼 것</h4>
    <p className="play-weekly-coach">{coachingTip(rows, report.lastWeek.activeSeconds, report.lastWeek.finishedBooks)}</p>
    {growth && (() => { const skill = nextSkillToGrow(growth); return skill ? <p className="play-weekly-coach" data-skill={skill}><b>{SKILL_LABEL[skill]}</b>도 함께 해 볼 수 있어요. {SKILL_COACHING[skill]}</p> : null })()}
    <p className="play-weekly-note">스스로 고른 낱말은 도움 없이 첫 응답으로 맞힌 것만 셉니다. 보거나 재생한 기록은 「만난 낱말」로만 표시하며 숙달로 보지 않습니다.</p>
  </section>
}

function ReadingAmount({ title, rows }: { title: string; rows: ReturnType<typeof periodRows> }) {
  return <>
    <p className="play-weekly-reading-period">{title}</p>
    <dl className="play-weekly-stats play-weekly-reading-amount" aria-label={`읽은 양 ${title}`}>{rows.map(row => <div key={row.label}><dt>{row.label}</dt><dd>{row.value}</dd>{(row.note || row.detail) && <dd className="play-weekly-note">{[row.note, row.detail].filter(Boolean).join(' · ')}</dd>}</div>)}</dl>
  </>
}

const SKILL_LABEL: Record<Skill, string> = { listen: '듣기', speak: '말하기', read: '읽기', write: '쓰기' }

/** 「이번 달 스스로 ○ 날」의 동사(관형형). */
const SKILL_DID: Record<Skill, string> = { listen: '들은', speak: '말한', read: '읽은', write: '쓴' }

/**
 * 다음 단계 한 줄 설명(단계 번호 2~5). 남은 수·목표·효과를 말하지 않고 그 단계가 어떤 모습인지만 적는다.
 * 듣기 꽃·열매는 횟수만으로 오르지 않으므로(LISTEN_STAGE_GATE) 그 모습을 따로 적는다.
 */
export function nextStageLine(skill: Skill, stage: number): string {
  if (skill === 'listen' && stage >= 4) return '처음 듣고 바로 알아듣는 일이 잦은 모습'
  return ['', '', '활동이 하나둘 쌓인 모습', '활동이 제법 쌓인 모습', '활동이 많이 쌓인 모습', '활동이 아주 많이 쌓인 모습'][stage] ?? ''
}

/** 지금까지 한 것 한 칸: 이번 달 스스로 한 날(서버 기록이 있을 때) · 모두 해 본 활동 수. */
export function doneSoFar(skill: Skill, growth: PlayGrowth): string[] {
  const days = growth.selfMonthDays?.[skill]
  return [...(typeof days === 'number' ? [`이번 달 스스로 ${SKILL_DID[skill]}\u00a0날\u00a0${days}일`] : []), `해 본 활동 모두\u00a0${growth.skills[skill].total}번`]
}

/** 보호자용 4기능 성장 단계: 지금 단계 · 지금까지 한 것 · 다음 단계(이름과 한 줄 설명만). 남은 수·목표는 보이지 않는다. */
export function GrowthStages({ growth }: { growth: PlayGrowth }) {
  return <>
    <h4>영어 4기능 성장 단계</h4>
    <table className="play-weekly-stages">
      <thead><tr><th scope="col">기능</th><th scope="col">지금 단계</th><th scope="col">지금까지 한 것</th><th scope="col">다음 단계</th></tr></thead>
      <tbody>{SKILLS.map(skill => {
        const stage = skillStage(skill, growth)
        return <tr key={skill}><th scope="row">{SKILL_LABEL[skill]}</th><td>{stage.stage}단계 · {stage.name}</td><td>{doneSoFar(skill, growth).map(fact => <span key={fact} className="play-weekly-stage-fact">{fact}</span>)}</td>
          <td>{stage.stage >= STAGE_NAMES.length ? '마지막 단계예요' : <><b className="play-weekly-stage-fact">{STAGE_NAMES[stage.stage]}</b><span className="play-weekly-stage-fact">{nextStageLine(skill, stage.stage + 1)}</span></>}</td></tr>
      })}</tbody>
    </table>
    {growth.weeks && <GrowthTrend weeks={growth.weeks} />}
    {readingLine(growth) && <p className="play-weekly-reading">{readingLine(growth)}</p>}
    <p className="play-weekly-note">단계는 시험 레벨이 아니라 실제 활동 기록 단계예요. 듣기는 횟수만으로 「꽃」 단계에 오르지 않아요. {wordsLine(growth)}</p>
  </>
}

/** 읽기 첫 시도 정답률 한 줄(도움 없이 첫 응답, 5번 미만이면 재지 않음). 이번 주·지난주 둘 다 없으면 null — 줄을 그리지 않는다. */
export function readingLine(growth: Pick<PlayGrowth, 'reading'>): string | null {
  const week = growth.reading?.week ?? null, lastWeek = growth.reading?.lastWeek ?? null
  if (week === null && lastWeek === null) return null
  const parts = [...(week !== null ? [`이번 주 ${week}%`] : []), ...(lastWeek !== null ? [`지난주 ${lastWeek}%`] : [])]
  return `읽기 한 번에 맞힘(도움 없이 첫 응답): ${parts.join(' · ')}`
}

/** 낱말 한 줄: 한 번이라도 기억한 낱말(쉬어도 줄지 않음) 기준, 지금 바로 떠올리는 수와 다시 만날 수를 함께 밝힌다. 다음 목표·남은 수는 쓰지 않는다. */
export function wordsLine(growth: Pick<PlayGrowth, 'words'>): string {
  const learned = learnedCount(growth), known = Math.max(0, Math.floor(growth.words.known))
  const fading = Math.max(0, Math.floor(growth.words.fading ?? 0))
  const detail = learned !== known ? `(지금 바로 떠올리는 낱말 ${known}개${fading > 0 ? ` · 다시 만날 낱말 ${fading}개` : ''})` : ''
  return `기억한 낱말 ${learned}개${detail}.`
}

/**
 * 최근 4주 추이: 주마다 기능별 활동 수(막대 + 숫자 — 색만으로 알리지 않음)와 듣기 첫 시도 정답률.
 * 「섞기 전」(R16 전 보기 차례가 늘 같던 때) 첫 시도는 「듣고 한 번에」에 넣지 않고, 그런 기록이 있는 주가 있을 때만 따로 한 칸으로 보인다.
 */
export function GrowthTrend({ weeks }: { weeks: readonly GrowthWeek[] }) {
  const before = weeks.some(week => week.listeningBefore !== undefined)
  const max = Math.max(1, ...weeks.flatMap(week => SKILLS.map(skill => week.skills[skill])))
  const label = (week: GrowthWeek, index: number) => index === weeks.length - 1 ? '이번 주' : `${weeks.length - 1 - index}주 전`
  return <>
    <h4>최근 4주 성장 흐름</h4>
    <table className="play-weekly-trend">
      <thead><tr><th scope="col">주</th>{SKILLS.map(skill => <th key={skill} scope="col">{SKILL_LABEL[skill]}</th>)}<th scope="col">듣고 한 번에</th>{before && <th scope="col">섞기 전</th>}</tr></thead>
      <tbody>{weeks.map((week, index) => <tr key={week.start}><th scope="row">{label(week, index)}</th>
        {SKILLS.map(skill => <td key={skill} data-skill={skill}><span className="play-weekly-bar" style={{ width: `${Math.round((week.skills[skill] / max) * 100)}%` }} aria-hidden />{week.skills[skill]}</td>)}
        <td>{week.listening === null ? '—' : `${week.listening}%`}</td>
        {before && <td data-before-shuffle="">{week.listeningBefore === undefined || week.listeningBefore === null ? '—' : `${week.listeningBefore}%`}</td>}</tr>)}</tbody>
    </table>
    {before && <p className="play-weekly-note break-keep">섞기 전: 보기 차례가 늘 같던 때의 듣기 첫 시도예요. 자리만 기억해도 맞힐 수 있어 「듣고 한 번에」와 성장 계단에는 넣지 않았어요.</p>}
  </>
}

/** 이번 주 활동이 가장 적은 기능에 맞춘 보호자 행동 한 줄(설계 7-4 P1'). 화면에는 「적었다」는 비교 없이 할 일만 적고, 효과를 약속하지 않는다. */
export const SKILL_COACHING: Record<Skill, string> = {
  listen: '그림책 한 쪽을 함께 듣고, 들린 낱말 하나를 아이가 그림에서 손가락으로 짚게 해 보세요.',
  speak: '아이가 영어 낱말을 말하면 고치지 말고 그대로 따라 말해 주세요. 하루 한 낱말이면 충분해요.',
  read: '아이가 아는 낱말 카드를 글자만 보여 주고 그림을 찾게 해 보세요. 못 읽으면 소리를 들려주면 돼요.',
  write: '아이가 좋아하는 낱말의 첫 글자를 종이에 크게 함께 따라 써 보세요. 모양이 달라도 칭찬해 주세요.',
}
