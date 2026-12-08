// apps/web/src/components/kids/activities/InitialActivity.tsx
'use client'
import { ChoiceActivity } from './ChoiceActivity'
import type { KidsActivityProps, OfKind } from './types'
export function InitialActivity(props: KidsActivityProps & { activity: OfKind<'initial'> }) { return <ChoiceActivity {...props} /> }
