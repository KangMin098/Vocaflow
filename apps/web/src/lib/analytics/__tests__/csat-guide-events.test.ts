// apps/web/src/lib/analytics/__tests__/csat-guide-events.test.ts
//
// 학습지도 새 화면의 전달 측정(묶음 7 · 5) — 기존 track 틀에 이름만 더했다.
//   · 이름 9개가 허용 목록 · 보류 SQL 에 모두 있다(적용 전에는 서버가 거절할 뿐 화면은 그대로)
//   · 화면 코드가 보내는 속성은 숫자 · 불리언 · 닫힌 열거형뿐이고 답 · 이름 · 식별자 키가 없다
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

import { ALLOWED_EVENTS } from '../events'
import { lectureKeyOf } from '@/components/csat/lecture/GuideLecturePlayer'

const NAMES = ['csat_guide_film', 'csat_guide_sheet_scene', 'csat_guide_first_action', 'csat_guide_next_step', 'csat_guide_card_step', 'csat_guide_lesson_next', 'csat_guide_lecture', 'csat_guide_round', 'csat_guide_engine_off']
const WEB = join(__dirname, '..', '..', '..', '..')
const SQL = readFileSync(join(WEB, '..', '..', 'supabase', 'migrations', '20261205162000_funnel_events_csat_guide.sql'), 'utf8')
const FILES = [
  'src/components/csat/flows/FlowGate.tsx', 'src/components/csat/goal/v2/SheetSaveScene.tsx', 'src/components/csat/goal/v2/GoalEvidencePathV2.tsx',
  'src/components/csat/goal/v2/GuideSceneV2.tsx', 'src/components/csat/goal/v2/LessonWalkV2.tsx', 'src/components/csat/lecture/GuideLecturePlayer.tsx', 'src/components/csat/nav/GoalEngineOff.tsx',
].map((f) => readFileSync(join(WEB, f), 'utf8'))

describe('학습지도 전달 측정 이벤트', () => {
  it('이름 9개가 허용 목록과 보류 SQL 에 있다', () => {
    for (const n of NAMES) {
      expect(ALLOWED_EVENTS).toContain(n)
      expect(SQL).toContain(`'${n}'`)
    }
  })

  it('화면이 모든 이름을 실제로 보낸다', () => {
    const all = FILES.join('\n')
    for (const n of NAMES) expect(all).toMatch(new RegExp(`name: ?'${n}'`))
  })

  it('보내는 속성에 답 · 이름 · 식별자 키가 없다', () => {
    const calls = FILES.join('\n').match(/csat_guide_[a-z_]+'[^)]*\)/g) ?? []
    expect(calls.length).toBeGreaterThan(0)
    for (const c of calls) expect(c).not.toMatch(/\b(answer|answers|name|user|uid|email|cell|title|text|id)\s*:/)
  })

  it('강의 id 를 닫힌 열거형으로 — L5-insert 는 l5 · 모르는 id 는 보내지 않음', () => {
    expect(lectureKeyOf('L5-insert')).toBe('l5')
    expect(lectureKeyOf('L0')).toBe('l0')
    expect(lectureKeyOf('L12')).toBeNull()
    expect(lectureKeyOf('X1')).toBeNull()
  })
})
