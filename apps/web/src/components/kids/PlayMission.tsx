// apps/web/src/components/kids/PlayMission.tsx
import { Check, Footprints, Play } from 'lucide-react'
import type { PlayMission as Mission } from '@/app/kids/_data/missions'
import './play-mission.css'

/** The large course play button remains the only action; footprints are a receipt. */
export function PlayMission({ mission }: { mission?: Mission }) {
  if (!mission?.available) return null
  const steps = Math.min(mission.targetDays, mission.completedDays.length)
  return <div className="play-mission" role="group" aria-label={`오늘의 미션 ${mission.todayComplete ? '코스 완료' : '오늘 코스 만나기'}. 이번 주 ${mission.completedDays.length}일, 목표 ${mission.targetDays}일`}>
    <span className="play-mission-today" data-complete={mission.todayComplete} aria-hidden="true">{mission.todayComplete ? <Check size={22} /> : <Play size={20} />}</span>
    <span className="play-mission-label" aria-hidden="true" lang="en">Week</span>
    <span className="play-mission-steps" aria-hidden="true">{Array.from({ length: mission.targetDays }, (_, index) => <span key={index} data-earned={index < steps}><Footprints size={22} /></span>)}</span>
    <span className="play-mission-count" aria-hidden="true">{steps}/{mission.targetDays}</span>
  </div>
}

export function PlayGuardianMission({ mission }: { mission?: Mission }) {
  const instant = mission?.available ? Date.parse(mission.asOf) : NaN
  const asOf = Number.isFinite(instant) ? new Date(instant + 9 * 3600000).toISOString().slice(0, 16).replace('T', ' ') : '기준 시각 확인 불가'
  return <details className="play-guardian-mission"><summary>오늘의 미션과 이번 주 발자국</summary>
    {mission?.available ? <><p>{mission.from} ~ {mission.to} · 한국 시간</p><p>오늘 코스 {mission.todayComplete ? '완료' : '완료 기록 없음'} · 이번 주 {mission.completedDays.length}일, 목표 {mission.targetDays}일</p><PlayMission mission={mission} /><p>서버가 코스 완료를 확인한 날짜마다 발자국 하나가 채워져요. 연결 없이 마친 코스는 기록을 보낸 날에 반영돼요. 같은 날 여러 기록은 한 번만 세고, 쉰 날의 분량은 쌓이지 않아요.</p><p>발자국은 참여 기록이며 별을 더 주거나 숙달로 세지 않아요. 매주 월요일 새 발자국으로 시작해요.</p><p><time dateTime={mission.asOf}>{asOf}</time> 기준 · 한국 시간. 기록을 다시 불러오면 갱신돼요.</p></> : <p role="status">이번 주 발자국을 확인하지 못했어요. 학습 기록을 다시 불러와 주세요.</p>}
  </details>
}
