// apps/web/src/components/kids/Activities.tsx
'use client'
import { ACTIVITY_REGISTRY } from './activities/registry'
import type { KidsActivityProps } from './activities/types'
import './activities/expansion.css'
export type { KidsFeedback } from './activities/types'
export function KidsActivityView(props: KidsActivityProps) {
  const Activity = ACTIVITY_REGISTRY[props.activity.kind].View
  return <Activity key={props.activity.id} {...props} />
}
