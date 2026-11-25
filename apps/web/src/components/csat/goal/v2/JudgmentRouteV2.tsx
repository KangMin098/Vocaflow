// apps/web/src/components/csat/goal/v2/JudgmentRouteV2.tsx
'use client'
import { ArrowRight, MessageSquare, Users, Link2, ScanLine } from 'lucide-react'
import { useState } from 'react'
import s from './goal-journey.module.css'

const ROUTES = {
  long_reference: {
    name: '장문 지칭',
    steps: ['인물과 장면 나누기', '말·행동의 주체 연결', '다른 지칭과 대조'],
    detail: [
      '인물이 바뀌거나 대화가 시작되는 곳을 먼저 찾아요. 같은 대명사도 장면이 바뀌면 가리키는 사람이 달라질 수 있어요.',
      '밑줄 앞뒤의 말과 행동을 인물에 연결해요. 가장 가까운 이름이라는 이유만으로 정하지 않아요.',
      '각 밑줄이 가리키는 사람을 나란히 놓고, 다른 하나를 찾아요.',
    ],
    nodes: ['장면·인물', '말과 행동', '지칭 대상'],
  },
  insert: {
    name: '문장 삽입',
    steps: ['주어진 문장의 단서', '앞 문장과 연결', '뒤 문장까지 검증'],
    detail: [
      '먼저 주어진 문장의 지시어·연결어와 새 정보를 찾아요. 무엇이 앞에서 소개되어야 하는지 생각해요.',
      '후보 자리의 앞 문장이 그 단서의 대상을 제공하는지 확인해요. 연결어 하나만 맞는 자리는 아직 후보예요.',
      '넣은 문장 다음의 지시어와 논리도 이어지는지 확인해요. 앞뒤 연결이 함께 성립하는 자리를 골라요.',
    ],
    nodes: ['앞 문장', '주어진 문장', '뒤 문장'],
  },
} as const

/** Navigation and attention guidance only. No answer or achievement is created. */
export function JudgmentRouteV2({ itemTypes }: { itemTypes: readonly string[] }) {
  const [step, setStep] = useState(0)
  const kind = itemTypes.includes('long_reference')
    ? 'long_reference'
    : itemTypes.includes('insert')
      ? 'insert'
      : null
  if (!kind) return null
  const route = ROUTES[kind]
  const Icons = kind === 'long_reference' ? [Users, MessageSquare, Users] : [ScanLine, Link2, ScanLine]
  return (
    <section
      className={s.section}
      aria-label={`${route.name} 판단 순서`}
      data-testid="judgment-route"
      data-kind={kind}
    >
      <h3>{route.name}에서는 이렇게 판단해요</h3>
      <div className={s.steps}>
        {route.steps.map((label, i) => (
          <button
            type="button"
            key={label}
            className={s.step}
            aria-pressed={step === i}
            onClick={() => setStep(i)}
            data-testid={`judgment-step-${i}`}
          >
            <small>판단 {i + 1}</small>
            {label}
          </button>
        ))}
      </div>
      <div className={s.diagram} aria-label={route.nodes.join(' → ')}>
        {route.nodes.map((label, i) => {
          const Icon = Icons[i]
          return (
            <div key={label} className="contents">
              <div className={s.node} data-active={step === i}>
                <Icon size={22} aria-hidden="true" />
                {label}
              </div>
              {i < 2 && <ArrowRight size={16} aria-hidden="true" />}
            </div>
          )
        })}
      </div>
      <p aria-live="polite" data-testid="judgment-guidance">
        {route.detail[step]}
      </p>
      <p className={s.muted}>판단 순서 안내예요. 눌러 본 것은 풀이·실력 확인으로 세지 않아요.</p>
    </section>
  )
}
