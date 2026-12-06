'use client'

// apps/web/src/components/csat/bundle/SentenceMap.tsx
//
// 묶음의 문장 지도 — 막대 하나 = 문장 하나(폭 = 글자 수). 원문은 없다.
//   짚기(onTap)가 있으면 막대가 단추가 된다(키보드 · 44px). 없으면 보기 전용 목록.
//   근거(evidence)는 잉크 실선, 비튼 자리(lure)는 점선으로 비켜난다, 역할 이름표(roles)는 공개 뒤에만 붙는다.
//   색만으로 전달하지 않는다 — 오른쪽 칸에 「근거」 · 「비튼 자리」 · 역할 이름을 글로 쓴다.

import styles from './bundle.module.css'

export function SentenceMap({
  sentences,
  label,
  evidence = [],
  support = [],
  lure = [],
  picked = null,
  roles,
  roleLabels,
  active = null,
  onTap,
  head = null,
  testId = 'bundle-map',
}: {
  sentences: number[]
  /** 지도 이름(스크린리더) */
  label: string
  evidence?: readonly number[]
  /** 뒷받침 문장 — 근거와 구분해 표시(판정 대상 아님) */
  support?: readonly number[]
  lure?: readonly number[]
  picked?: number | null
  roles?: readonly string[] | null
  roleLabels?: Record<string, string> | null
  /** 강의가 지금 가리키는 문장 */
  active?: number | null
  onTap?: (i: number) => void
  /** 지도 머리 글 — 유형 이름과 그 유형 첫 걸음 `say`(색 · 막대만으로 전하지 않는다 · 정답과 무관한 유형 공통 말) */
  head?: { type: string; say: string | null } | null
  testId?: string
}) {
  const max = Math.max(1, ...sentences)
  const tagOf = (i: number) => {
    if (evidence.includes(i)) return roles && roleLabels ? `근거 · ${roleLabels[roles[i]] ?? ''}` : '근거'
    if (lure.includes(i)) return '비튼 자리'
    if (support.includes(i)) return '뒷받침'
    return roles && roleLabels ? roleLabels[roles[i]] ?? '' : ''
  }
  const anyMark = evidence.length > 0 || lure.length > 0
  const list = (
    <ol className={styles.map} aria-label={label} data-testid={testId}>
      {sentences.map((chars, i) => {
        const tag = tagOf(i)
        const attrs = {
          className: styles.bar,
          'data-evidence': evidence.includes(i),
          'data-lure': lure.includes(i),
          'data-picked': picked === i,
          'data-active': active === i,
          'data-support': support.includes(i),
          'data-dim': anyMark && !evidence.includes(i) && !lure.includes(i) && !support.includes(i),
        }
        const inner = (
          <>
            <span className={styles.barNo} aria-hidden="true">{i + 1}번째</span>
            <span className={styles.barTrack} aria-hidden="true">
              <span className={styles.barFill} style={{ width: `${Math.max(10, Math.round((100 * chars) / max))}%` }} />
            </span>
            <span className={`${styles.barTag} break-keep`} data-testid={`${testId}-tag-${i}`}>{tag}</span>
          </>
        )
        const name = `${i + 1}번째 문장${tag ? ` · ${tag}` : ''}`
        return (
          <li key={i}>
            {onTap ? (
              <button type="button" {...attrs} aria-pressed={picked === i} aria-label={name} onClick={() => onTap(i)} data-testid={`${testId}-s${i}`}>
                {inner}
              </button>
            ) : (
              <div {...attrs} role="img" aria-label={name} data-testid={`${testId}-s${i}`}>
                {inner}
              </div>
            )}
          </li>
        )
      })}
    </ol>
  )
  if (!head) return list
  return (
    <div className={styles.mapWrap}>
      <p className={`${styles.mapHead} break-keep`} data-testid={`${testId}-head`}>
        <strong>{head.type}</strong>
        {head.say ? <span> · 첫 걸음 「{head.say}」</span> : null}
      </p>
      {list}
    </div>
  )
}
