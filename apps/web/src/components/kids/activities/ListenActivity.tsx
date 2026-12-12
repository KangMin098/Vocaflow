// apps/web/src/components/kids/activities/ListenActivity.tsx
'use client'
import { ChoiceActivity } from './ChoiceActivity'
import type { KidsActivityProps, OfKind } from './types'
export function ListenActivity(props: KidsActivityProps & { activity: OfKind<'listen'> }) { return <ChoiceActivity {...props} /> }
