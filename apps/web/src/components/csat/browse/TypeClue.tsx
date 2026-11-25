// apps/web/src/components/csat/browse/TypeClue.tsx
// 유형 교수 계약의 관계를 풀이 전 관찰 대상으로 번안한다. 문항별 정답·위치 단서는 갖지 않는다.
import { teachingModelOf } from '@/lib/csat/teaching-contract'
import { LOOP_STAGES } from '@/lib/csat/loop-stages'

import s from './explore.module.css'

export function firstClue(typeId: string | null | undefined) {
  if (['R-GIST', 'R-TOPIC', 'R-TITLE', 'R-CLAIM'].includes(typeId ?? '')) return { kind: 'center', title: '공통 대상과 진술 범위', parts: ['반복되는 대상', '필자의 관점', '선지의 범위'], hint: '사례를 걷어 내도 남는 주장을 찾고, 선지가 그 범위까지 말하는지 견주어 보세요.' }
  if (typeId === 'R-ORDER' || typeId === 'X-ORDER') return { kind: 'order', title: '앞 단락을 요구하는 단서', parts: ['앞에서 소개', '지시어·연결어', '다음 단락'], hint: '단락의 첫 표현이 앞에 무엇을 요구하는지 찾으세요. 한 연결을 맞춘 뒤 나머지 연결도 확인해요.' }
  if (typeId === 'R-INSERT') return { kind: 'insert', title: '삽입문 앞과 뒤의 연결', parts: ['앞 문장', '주어진 문장', '뒤 문장'], hint: '주어진 문장이 기대는 대상과 뒤 문장이 이어받는 대상을 함께 보세요. 한쪽만 맞는 자리는 다시 살펴요.' }
  return { kind: 'evidence', title: '발문의 요구와 근거', parts: ['발문의 요구', '지문의 근거', '선지의 표현'], hint: teachingModelOf(typeId)?.relation ?? '발문이 요구하는 것을 확인하고, 고른 선지를 뒷받침하는 지문 속 근거를 짚어 보세요.' }
}

export function EvidenceArt({ compact = false }: { compact?: boolean }) {
  return <svg viewBox="0 0 250 116" className={compact ? s.artCompact : s.art} aria-hidden="true">
    <path d="M54 25C89 25 87 58 120 58S155 25 196 25M54 91C89 91 87 58 120 58s35 33 76 33" fill="none" stroke="currentColor" strokeWidth="1.3" />
    <rect x="5" y="5" width="69" height="40" rx="9" fill="var(--csat-ref-green-200, #e1f0e8)" stroke="currentColor" strokeWidth="1" />
    <path d="M18 18h42M18 25h32M18 32h37" stroke="currentColor" strokeWidth="1.4" />
    <rect x="5" y="71" width="69" height="40" rx="9" fill="var(--csat-ref-sky-200, #e9eef3)" stroke="currentColor" strokeWidth="1" />
    <path d="M18 84h42M18 91h32M18 98h37" stroke="currentColor" strokeWidth="1.4" />
    <rect x="99" y="37" width="43" height="43" rx="12" fill="var(--csat-ref-text-white, #fff)" stroke="currentColor" strokeWidth="1.3" />
    <path d="m110 59 7 7 14-16" fill="none" stroke="currentColor" strokeWidth="2" />
    <rect x="184" y="5" width="61" height="40" rx="20" fill="var(--csat-ref-purple-200, #eeedf9)" stroke="currentColor" strokeWidth="1" />
    <rect x="184" y="71" width="61" height="40" rx="20" fill="var(--csat-ref-text-white, #fff)" stroke="currentColor" strokeWidth="1" />
    <path d="M198 25h30M198 91h30" stroke="currentColor" strokeWidth="1.5" />
  </svg>
}

export function TypeClue({ typeId }: { typeId?: string | null }) {
  const clue = firstClue(typeId)
  return <section className={s.clue} aria-label="먼저 볼 단서" data-testid="type-first-clue" data-kind={clue.kind}>
    <div className={s.clueHeading}><span className={s.smallLabel}>먼저 볼 단서</span><h3>{clue.title}</h3></div>
    <ol className={s.clueChain}>{clue.parts.map(part => <li key={part}>{part}</li>)}</ol>
    <p>{clue.hint}</p>
  </section>
}

export function ExploreFlow() {
  return <ol className={s.flow} aria-label="기출 학습 7단계 미리보기">{LOOP_STAGES.map(({ id, label }, i) => <li key={id} data-step={id}>
    <span className={s.flowNumber} aria-hidden="true">{i + 1}</span>
    <span className={s.flowLabel}><span>{label}</span>{id === 'judge' ? <small>답·근거 선택</small> : null}</span>
  </li>)}</ol>
}
