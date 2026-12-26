// apps/web/src/components/kids/Activities.tsx
'use client'
import { useMemo, useState } from 'react'
import { ACTIVITY_REGISTRY } from './activities/registry'
import { isOrderedKind, nextChoiceAttempt, orderActivityChoices } from '@/lib/play-content/choice-order'
import type { KidsActivityProps } from './activities/types'
import './activities/expansion.css'
export type { KidsFeedback } from './activities/types'
/** 기기 저장소 — 없거나 막혀 있으면 null. */
function choiceStorage(): Storage | null {
  try { return typeof window === 'undefined' ? null : window.localStorage } catch { return null }
}

/**
 * R16: 듣기 판정 활동은 보기 차례를 「활동 id + 시도 번호」 씨앗으로 섞어 그린다(lib/play-content/choice-order.ts).
 * 시도 번호는 이 화면이 열릴 때 한 번 정하고, 활동을 푸는 동안에는 그대로다. 발행본·기록은 바꾸지 않는다.
 * choiceAttempt 를 넘기면 그 값을 쓴다(시험·미리보기).
 */
export function KidsActivityView(props: KidsActivityProps & { choiceAttempt?: number }) {
  const { choiceAttempt, ...rest } = props
  const ordered = isOrderedKind(rest.activity.kind)
  const [attempt] = useState(() => choiceAttempt ?? (ordered ? nextChoiceAttempt(choiceStorage(), rest.activity.id) : 0))
  const shown = useMemo(() => orderActivityChoices(rest.activity, attempt), [rest.activity, attempt])
  const Activity = ACTIVITY_REGISTRY[shown.kind].View
  return <Activity key={shown.id} {...rest} activity={shown} />
}
