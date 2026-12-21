// apps/web/src/components/kids/papercut/PaperFrame.tsx
// 「펼치는 책 세상」 활동 틀의 작은 물건들 — 시작 조약돌 · 느린 달팽이 · 나가기 집 · 다음 발자국 · 하루 마침 대체 화면.
// 옛 컴포넌트(ActivityInvitation · ListenSlowToggle · KidsHoldExit · Next)가 PapercutRoot 안(usePaperScreen)일 때만 이 모습을 쓴다.
// 판정·기록·누름 의미(aria·busy·pressed)는 옛 컴포넌트가 그대로 가진다 — 여기는 모습만.
'use client'
import './paper-frame.css'
import type { ComponentType } from 'react'
import { CutButton } from './CutPaper'
import { PapercutRoot, wobble } from './PapercutRoot'
import { PaperCompleteEmpty } from './PaperComplete'
import { seedOf } from './cut-shapes'
import { ArtSvg, Piece, blob, capsule, C, type ArtProps } from './art/paper'
import { Crayon, HornBird, Megaphone, OpenBook, PipFigure } from './art'
import type { KidsActivity } from '../contracts'

/** 활동 종류 → 그 활동의 물건(듣기=나팔새 · 말하기=확성기 · 쓰기=크레용 · 읽기=펼친 책). */
export function activityArtOf(kind: KidsActivity['kind']): ComponentType<ArtProps> {
  if (/say|repeat|speak|echo|chant|retell/.test(kind)) return Megaphone
  if (/write|trace|spell|letter|missing|tiles|case|word-change/.test(kind)) return Crayon
  if (/book|read|story|sentence/.test(kind)) return OpenBook
  return HornBird
}

/* ── 느린 달팽이(천천히 듣기) — 같은 오린 종이 문법으로 그린다 ── */
const SN = {
  body: capsule(14, 66, 92, 66, 9, 11, 301),
  head: blob(92, 58, 12, 13, 302, 0.05),
  stalkA: capsule(88, 48, 84, 28, 2.4, 2.2, 303),
  stalkB: capsule(97, 48, 100, 29, 2.4, 2.2, 304),
  shell: blob(48, 44, 28, 26, 305, 0.05, 16),
  swirl: blob(50, 44, 15, 14, 306, 0.06),
  core: blob(52, 45, 6, 6, 307, 0.04),
}

export function PaperSnail({ size, className, title }: ArtProps) {
  return (
    <ArtSvg name="PaperSnail" w={112} h={84} defaultSize={56} size={size} title={title} className={className}>
      <ellipse cx={54} cy={78} rx={44} ry={4} fill={C.shade} opacity={0.26} />
      <Piece d={SN.body} fill={C.sand} lift={2} />
      <Piece d={SN.stalkA} fill={C.sandDeep} edge={false} />
      <Piece d={SN.stalkB} fill={C.sandDeep} edge={false} />
      <circle cx={84} cy={27} r={3.4} fill={C.ink} />
      <circle cx={100} cy={28} r={3.4} fill={C.ink} />
      <Piece d={SN.head} fill={C.sand} />
      <circle cx={97} cy={57} r={2} fill={C.ink} />
      <Piece d={SN.shell} fill={C.accent} lift={2.5} />
      <Piece d={SN.swirl} fill={C.paper} edge={false} opacity={0.9} />
      <Piece d={SN.core} fill={C.accentDeep} edge={false} />
    </ArtSvg>
  )
}

/** 활동 시작 — 그 활동의 물건이 조약돌 위에서 반짝인다. 누름 의미는 옛 시작 단추와 같다. */
export function PaperInvitation({ activity, onStart, busy }: { activity: KidsActivity; onStart: () => void; busy: boolean }) {
  const Art = activityArtOf(activity.kind)
  return (
    <div className="pc-invite" data-kind={activity.kind} data-testid="kids-activity-invitation">
      <span className="pc-invite-pip pc-stand" style={{ ['--pc-stand-i' as string]: 0 }} onClick={e => wobble(e.currentTarget, 'paper-flap')}>
        <PipFigure state="point" size={190} />
      </span>
      <CutButton kind="pebble" seed={seedOf(activity.id)} fill="var(--pc-paper)" aspect={1.25} lift={3}
        className={`pc-invite-start pc-stand${busy ? '' : ' pc-glint'}`} style={{ ['--pc-stand-i' as string]: 1 }}
        aria-label="안내 듣고 활동 시작" aria-busy={busy} disabled={busy}
        onClick={e => { wobble(e.currentTarget, 'paper-swish'); onStart() }}>
        {activity.kind === 'trace'
          ? <span className="pc-word pc-invite-letter" aria-hidden="true">{activity.letter}</span>
          : <Art size={128} className="pc-breathe" />}
      </CutButton>
    </div>
  )
}

/** 천천히 듣기 — 달팽이가 켜지면 또렷해지고 느리게 기어간다. */
export function PaperSlowToggle({ slow, onToggle }: { slow: boolean; onToggle: () => void }) {
  return (
    <button type="button" className="pc-touch pc-frame-slow" data-on={slow} aria-pressed={slow} aria-label={slow ? '천천히 듣기 끄기' : '천천히 듣기 켜기'}
      onClick={e => { wobble(e.currentTarget, 'paper-tick'); onToggle() }}>
      <PaperSnail size={56} />
    </button>
  )
}

/** 하루 마침 대체 화면(코스 없이 들어온 경우) — 핍과 집으로 가는 길만. */
export function PaperCompleteFallback({ homeHref }: { homeHref: string }) {
  return (
    <PapercutRoot screen="complete">
      <PaperCompleteEmpty homeHref={homeHref} />
    </PapercutRoot>
  )
}

