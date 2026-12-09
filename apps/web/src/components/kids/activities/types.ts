// apps/web/src/components/kids/activities/types.ts
import type { KidsActivity, KidsAttempt, KidsBookPosition } from '../contracts'
export type KidsFeedback = 'correct' | 'retry' | 'help'
export type OfKind<K extends KidsActivity['kind']> = Extract<KidsActivity, { kind: K }>
export type KidsActivityProps = { activity: KidsActivity; play: (src: string) => void; stopAudio?: () => void; onCaptureChange?: (capturing: boolean) => void; playingAudio?: string | null; audioPosition?: () => number; onComplete: (attempt: KidsAttempt) => void | Promise<void>; onFeedback?: (state: KidsFeedback) => void; onBookBegin?: (readId: string) => Promise<void | KidsBookPosition>; onBookPage?: (readId: string, pageIndex: number) => Promise<void> }
