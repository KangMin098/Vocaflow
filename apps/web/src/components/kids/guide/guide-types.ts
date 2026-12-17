// apps/web/src/components/kids/guide/guide-types.ts
// 이끎 화면 갈래(A1~A6·B1~B4)가 함께 쓰는 props 계약 — 조립은 GuideBookFlow 가 한다.
import type { GuideLead } from '@/lib/play-content/guide-flow'
import type { GuideMomentView, GuideView } from '@/lib/play-content/guide-view'
import type { BookReadMode } from '@/lib/play-content/guide-moments'
import type { GuideBook } from '@/app/kids/_data/guide-server'

export type { GuideBook, GuideView, GuideMomentView, GuideLead, BookReadMode }

/** 소리 재생(useKidsAudio 의 play). 없는 클립(null)은 재생하지 않는다 — 기기 음성 대체 없음. */
export type PlayClip = (src: string, options?: { rate?: number; onEnd?: (ok: boolean) => void }) => void

/** 어른 띠: lead==='adult' 일 때 화면 아래. 핍 단추를 누르면 onHandToPip. */
export interface AdultBandProps { moment: GuideMomentView | null; play: PlayClip; onHandToPip: () => void; korean: boolean }

/** A1 누구랑 할까 */
export interface GuideWhoProps { onPick: (lead: GuideLead) => void }

/** A2 열기: 미리 답하기. 고른 값은 채점하지 않는다. */
export interface GuideOpenProps { guide: GuideView; image: string; imageAlt: string; lead: GuideLead; play: PlayClip; onEstimate: (value: string) => void }

/** A3 확인 활동: 첫 응답을 한 번만 onFirstResponse 로(서버 채점), 도움(깜박임·다시 듣기)을 쓰면 assisted. 끝나면 onDone. */
export interface GuideCheckProps {
  guide: GuideView
  image: string
  imageAlt: string
  /** 쪽 넘기기·차례 놓기에 쓰는 쪽 그림(쪽 번호 0부터) */
  pages: { image: string; imageAlt: string }[]
  lead: GuideLead
  play: PlayClip
  /** 서버 채점 — 결과로 확인 값(나란히 보기용)을 받는다 */
  onFirstResponse: (response: string[], assisted: boolean) => Promise<{ correct: boolean; checked: string }>
  onDone: () => void
  /** 첫 책에서만: 손가락이 셀 것 하나를 한 번 눌러 보인다(핍 판) */
  demo?: boolean
}

/** A4 나란히 보기 + 그 섬의 말 한마디 */
export interface GuideCompareProps { estimate: string | null; checked: string; kind: GuideView['kind']; island: number; play: PlayClip; onSay: (result: 'heard' | 'tried' | 'skipped') => void; onDone: () => void }

/** A5 잇기 카드(책 끝) */
export interface GuideLinkCardProps { guide: GuideView; lead: GuideLead; play: PlayClip; onClose: () => void }

/** B1~B4 책 재생 */
export interface GuideReaderProps { book: GuideBook; island: number; play: PlayClip; stop: () => void; startPage?: number; onPage?: (page: number) => void; onMode?: (mode: BookReadMode) => void; onFinish: () => void }
