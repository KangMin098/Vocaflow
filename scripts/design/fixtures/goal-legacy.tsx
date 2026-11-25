// scripts/design/fixtures/goal-legacy.tsx
// Existing map/goal/step dialogs; synthetic evidence, no shared DB.
import { useState } from 'react'
import { build } from '../../../apps/web/src/components/csat/diagnosis/map/__tests__/r5-inspector-fixture'
import { MapScreen } from '../../../apps/web/src/components/csat/diagnosis/map/MapScreen'
import { GoalPopover, useGoal } from '../../../apps/web/src/components/csat/diagnosis/map/GoalBar'
import { StepSheet } from '../../../apps/web/src/components/csat/diagnosis/map/StepSheet'
import { learnerPath } from '../../../apps/web/src/lib/csat/map/learner-path'
import m from '../../../apps/web/src/components/csat/diagnosis/map/map.module.css'
const fixture = build({
  goalSet: true,
  attempts: [],
  activity: [],
  asOfDay: 30,
  saved: false,
  fq: { status: 'installed', eligible: [] },
})
;(globalThis as unknown as { legacyView: typeof fixture.view }).legacyView = fixture.view
fixture.data.model = {
  goal: 80,
  goalSet: true,
  currentScore: null,
  nodes: {},
  lineRefItems: {},
  reference: { exams: [] },
} as never
fixture.data.settings = {
  core: { weak: 0.6, watch: 0.8 },
  min_coverage: 0.5,
  goal_presets: [70, 80, 90],
} as never
fixture.data.tasks = []
fixture.data.nodes = []
export function GoalLegacyFixture() {
  const g = useGoal(fixture.data),
    [step, setStep] = useState(false)
  return (
    <div className={m.root} style={{ padding: 16, minWidth: 0 }}>
      <nav aria-label="합성 UI 검수">
        <GoalPopover
          data={fixture.data}
          g={g}
          trigger={({ toggle, open, id }) => (
            <button
              style={{ minHeight: 44, padding: 12 }}
              data-testid="legacy-goal"
              type="button"
              aria-controls={id}
              aria-expanded={open}
              onClick={toggle}
            >
              목표 설정
            </button>
          )}
        />
        <button
          style={{ minHeight: 44, padding: 12 }}
          type="button"
          data-testid="legacy-step"
          onClick={() => setStep(true)}
        >
          기출 근거 시트
        </button>
      </nav>
      {step && (
        <StepSheet
          data={fixture.data}
          step={learnerPath(fixture.data.model, fixture.data.settings).read[0]}
          tasks={{ done: new Set(), toggle() {}, err: null } as never}
          onClose={() => setStep(false)}
        />
      )}
      <MapScreen data={fixture.data} base="/csat/diagnosis" view="core" legacy />
    </div>
  )
}
