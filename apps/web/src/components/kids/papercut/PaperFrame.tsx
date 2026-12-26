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
import { ArtScene, artSceneAttrs, gameAsset, useGameArtOn, useLayer } from './game-art/context'
import { useRegisterActiveScene } from './game-art/active-scene'
import type { ArtSceneName } from './game-art/scenes'
import { press } from './PaperChoice'
import { startTransition, useRef } from 'react'
import { useHoldScene } from './game-art/hold'
import { usePrewarm } from './game-art/prewarm'
import { wordArtScreen } from './game-art/word-art'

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

/** 시작 화면이 따르는 게임 그림 화면 — 듣고 고르기·책, 3차 §3 부터 따라 말하기(동굴)·따라 쓰기(책상) 시작 화면도 새 그림(활동 본문은 소유 밖이라 그대로). */
export function invitationSceneOf(kind: KidsActivity['kind']): ArtSceneName | null {
  const Art = activityArtOf(kind)
  if (Art === OpenBook) return 'book'
  if (Art === HornBird) return 'choose'
  if (Art === Megaphone) return 'speak'
  if (Art === Crayon) return 'write'
  return null
}
const INVITE_STAGE: Partial<Record<ArtSceneName, string>> = { choose: 'stage-stump-island1', book: 'stage-book-island1', speak: 'stage-cave-island1', write: 'stage-desk-island1' }

/** 활동 시작 — 그 활동의 물건이 조약돌 위에서 반짝인다. 누름 의미는 옛 시작 단추와 같다.
 *  이어지는 활동 화면의 그림이 다 모였으면 그 화면과 같은 새 그림(무대 한 장 + 핍·물건 그림)으로 그린다 — 시작에서 활동으로 넘어갈 때 그림 출처가 바뀌지 않게. */
export function PaperInvitation(props: { activity: KidsActivity; onStart: () => void; busy: boolean }) {
  const scene = invitationSceneOf(props.activity.kind)
  useRegisterActiveScene(scene)
  return scene ? <ArtScene name={scene}><InvitationScene {...props} scene={scene} /></ArtScene> : <InvitationScene {...props} scene={null} />
}

function InvitationScene({ activity, onStart, busy, scene }: { activity: KidsActivity; onStart: () => void; busy: boolean; scene: ArtSceneName | null }) {
  const Art = activityArtOf(activity.kind)
  const artOn = useGameArtOn()
  const stage = useLayer(scene ? INVITE_STAGE[scene] ?? '' : '')
  // 시작을 누르면 이 시작 화면을 활동 화면 그림이 풀릴 때까지 붙잡고, 핍은 같은 핍이 제자리로 옮겨 간다(r5 §1·§3)
  const self = useRef<HTMLDivElement>(null)
  useHoldScene(self)
  // r9: 시작을 누르기 전에 활동 화면 그림(그루터기 무대 · 보기 낱말 원화)을 받아 풀어 둔다 — 누른 뒤 앞 화면을 붙잡는 시간이 짧아진다
  const choiceWords = 'choices' in activity && Array.isArray(activity.choices) ? (activity.choices as readonly { word?: string }[]).map(c => c?.word) : []
  const nextArt = wordArtScreen(choiceWords, artOn)
  usePrewarm(artOn ? [gameAsset('stage-stump-island1')?.src, ...Object.values(nextArt ?? {})] : [])
  return (
    <div ref={self} className="pc-invite" data-kind={activity.kind} data-testid="kids-activity-invitation" {...(scene ? artSceneAttrs(scene, artOn) : {})}>
      {stage && <img className="pc-invite-stage" src={stage.src} width={stage.w} height={stage.h} alt="" draggable={false} data-game-layer={stage.key} aria-hidden="true" onPointerDown={event => press(event.currentTarget)} />}
      <span className="pc-invite-pip pc-stand" style={{ ['--pc-stand-i' as string]: 0 }} onClick={e => wobble(e.currentTarget, 'paper-flap')}>
        <PipFigure state="point" size={190} />
      </span>
      {/* 16차 표 11: 단추 상자는 움직이지 않는다 — 서는 움직임(.pc-stand)과 반짝임(.pc-glint)은 바깥 자리(slot)에, 숨쉬기는 안의 그림에.
          누를 자리가 쉬지 않고 흔들리면 자동 도구(멈춘 요소 기다림)와 떨리는 손가락 모두 놓친다. */}
      <span className={`pc-invite-start-slot pc-stand${busy ? '' : ' pc-glint'}`} style={{ ['--pc-stand-i' as string]: 1 }}>
        <CutButton kind="pebble" seed={seedOf(activity.id)} fill="var(--pc-paper)" aspect={1.25} lift={3}
          className="pc-invite-start"
          aria-label="안내 듣고 활동 시작" aria-busy={busy} disabled={busy}
          onClick={e => { wobble(e.currentTarget.parentElement, 'paper-swish'); startTransition(() => onStart()) }}>
          {activity.kind === 'trace'
            ? <span className="pc-word pc-invite-letter" aria-hidden="true">{activity.letter}</span>
            : <Art size={128} className="pc-breathe" />}
        </CutButton>
      </span>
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

