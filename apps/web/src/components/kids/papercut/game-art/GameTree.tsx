// apps/web/src/components/kids/papercut/game-art/GameTree.tsx
'use client'
/**
 * 영어 나무 — 게임 그림(종이 공예) 화면. 3차 지시 §3.
 * - 나무 그림 계단 여섯(씨앗 → 열매, 같은 나무를 한 장에 그려 자른 것). 성장 단계(1~5)와 다음 단계 진행으로 고른다.
 * - 가지 넷 = 네 기능(듣기·말하기·읽기·쓰기). 가지 끝의 물건(나팔새·확성기·책·크레용)이 어느 가지인지 보인다(글자 없음).
 * - 열매 = 아이가 스스로 한 것: 가지마다 그 기능의 누적 활동 수로 열매가 달린다(가지당 0~5). 숫자는 하나(아는 낱말 수, 종이 꼬리표).
 * - 탭·카드·진행 막대 없음. 친구·방·정원·장터는 나무 아래 집들 — 이번 차례에는 문만(누르면 onOpen, 안은 다음 차례).
 * 실제 화면 연결(KidsApp 의 겹 화면이 PlayGrowthTree 대신 이것을 그림)은 소유 밖이라 하지 않았다 — 고정 화면(#tree)에서만 보인다.
 */
import { useMemo, type ReactNode } from 'react'
import { learnedCount, SKILLS, skillStage, treeNext, type PlayGrowth, type Skill } from '@/lib/play-content/growth'
import { ArtScene, useGameArtOn, useLayer } from './context'
import { wobble } from '../PapercutRoot'
import './game-tree.css'

export type TreePlace = 'friends' | 'room' | 'garden' | 'market'
const PLACES: readonly { place: TreePlace; label: string }[] = [
  { place: 'friends', label: '친구 집' },
  { place: 'room', label: '내 방' },
  { place: 'garden', label: '정원' },
  { place: 'market', label: '장터' },
]
const SKILL_PROP: Record<Skill, string> = { listen: 'prop-hornbird', speak: 'prop-megaphone', read: 'prop-openbook', write: 'prop-crayon' }
const SKILL_LABEL: Record<Skill, string> = { listen: '듣기 가지', speak: '말하기 가지', read: '읽기 가지', write: '쓰기 가지' }
/** 열매 하나 = 그 기능 활동 이만큼 */
export const FRUIT_EVERY = 4
export const FRUIT_MAX = 5

/** 성장 단계(1~5) + 다음 단계까지의 진행(%) → 나무 그림 계단(1~6). 줄기 단계는 반 넘게 자라면 가지 넷이 난 나무로. 열매 그림(6)은 가지마다 열매가 가득일 때만. */
export function treeImageStage(stage: number, percent: number, fruitsFull: boolean): number {
  if (stage <= 1) return 1
  if (stage === 2) return 2
  if (stage === 3) return percent >= 50 ? 4 : 3
  return fruitsFull ? 6 : 5
}

/** 가지마다 열매 수(그 기능의 누적 활동 수 ÷ FRUIT_EVERY, 최대 FRUIT_MAX) */
export function branchFruits(growth: PlayGrowth): Record<Skill, number> {
  return Object.fromEntries(SKILLS.map(skill => [skill, Math.min(FRUIT_MAX, Math.floor(growth.skills[skill].total / FRUIT_EVERY))])) as Record<Skill, number>
}

/** 가지 끝(나무 계단 5 그림 안 %, 왼위 기준) — 그림을 보고 잰 값. 순서 = SKILLS. 열매는 끝에서 줄기 쪽으로 늘어선다. */
const BRANCH_TIPS: Record<Skill, { x: number; y: number; dx: number; dy: number }> = {
  // R3/tree-stage-4·5 실측(6단계 상자로 자른 정사각 contain·아래 맞춤 기준 %) — 가지 끝에서 줄기 쪽으로 열매가 이어 달린다
  listen: { x: 31, y: 42, dx: 4, dy: 2 },
  speak: { x: 36, y: 25, dx: 3, dy: 4 },
  read: { x: 65, y: 24, dx: -3, dy: 4 },
  write: { x: 68, y: 42, dx: -4, dy: 2 },
}

export function GameTree({ growth, onOpen, onClose }: { growth: PlayGrowth; onOpen?: (place: TreePlace) => void; onClose?: () => void }) {
  const fruits = useMemo(() => branchFruits(growth), [growth])
  const next = treeNext(growth)
  const full = SKILLS.every(skill => fruits[skill] >= FRUIT_MAX)
  const step = treeImageStage(next.stage, next.percent, full)
  const tree = useLayer(`tree-stage-${step}`)
  const fruit = useLayer('prop-fruit')
  const tag = useLayer('prop-tag')
  const countFruit = useLayer('prop-fruit')
  const far = useLayer('home1-far')
  // 섬 언덕(땅) — 나무와 집 넷이 땅 위에 선다(독립 채점 r3: 빈 바다 위에 떠 있었다) · 앞쪽 꽃 덤불
  const ground = useLayer('home1-mid')
  const front = useLayer('home1-front')
  const props = { listen: useLayer(SKILL_PROP.listen), speak: useLayer(SKILL_PROP.speak), read: useLayer(SKILL_PROP.read), write: useLayer(SKILL_PROP.write) }
  const houses = { friends: useLayer('house-friends'), room: useLayer('house-room'), garden: useLayer('house-garden'), market: useLayer('house-market') }
  const words = learnedCount(growth)
  const branches = step >= 4
  return (
    <div className="gt-root" data-tree-step={step} data-art-scene="tree" data-art-on="on">
      {far && <img className="gt-far" src={far.src} alt="" aria-hidden="true" data-game-layer={far.key} draggable={false} />}
      {ground && <img className="gt-ground" src={ground.src} alt="" aria-hidden="true" data-game-layer={ground.key} draggable={false} />}
      <div className="gt-tree" role="img" aria-label={`영어 나무 ${step}단계, 아는 낱말 ${words}개`}>
        {tree && <img className="gt-tree-art" src={tree.src} alt="" aria-hidden="true" data-game-layer={tree.key} draggable={false} />}
        {branches && step !== 6 && SKILLS.map(skill => {
          const tip = BRANCH_TIPS[skill]
          const stage = skillStage(skill, growth).stage
          return (
            <span key={skill} className="gt-branch" data-skill={skill} data-stage={stage} aria-label={SKILL_LABEL[skill]}>
              {props[skill] && <img className="gt-branch-sign" src={props[skill]!.src} alt="" aria-hidden="true" data-game-layer={props[skill]!.key} draggable={false} style={{ left: `${tip.x}%`, top: `${tip.y - 9}%` }} />}
              {fruit && Array.from({ length: fruits[skill] }, (_, i) => (
                <img key={i} className="gt-fruit" src={fruit.src} alt="" aria-hidden="true" data-game-layer={fruit.key} draggable={false}
                  style={{ left: `${tip.x + tip.dx * i * 0.55}%`, top: `${tip.y + tip.dy * i * 0.55}%`, ['--gt-i' as string]: i }} />
              ))}
            </span>
          )
        })}
      </div>
      {tag && (
        <span className="gt-count" aria-hidden="true" data-reacts="wobble" onPointerDown={e => wobble(e.currentTarget, 'paper-tick')}>
          <img src={tag.src} alt="" data-game-layer={tag.key} draggable={false} />
          {/* 무엇의 수인지 그림으로(r3 그림 채점: 「18」만으로는 뜻이 안 보였다) — 나무에 달리는 낱말 열매 */}
          {countFruit && <img className="gt-count-fruit" src={countFruit.src} alt="" data-game-layer={countFruit.key} draggable={false} />}
          <b>{words}</b>
        </span>
      )}
      <ul className="gt-houses">
        {PLACES.map(({ place, label }, i) => {
          const art = houses[place]
          return (
            <li key={place} style={{ ['--gt-h' as string]: i }}>
              <button type="button" className="gt-house pc-touch" aria-label={`${label} 문`} data-place={place}
                onClick={event => { wobble(event.currentTarget, 'paper-flap'); onOpen?.(place) }}>
                {art && <img src={art.src} alt="" aria-hidden="true" data-game-layer={art.key} draggable={false} />}
              </button>
            </li>
          )
        })}
      </ul>
      {front && <img className="gt-front" src={front.src} alt="" aria-hidden="true" data-game-layer={front.key} draggable={false} />}
      {onClose && (
        <button type="button" className="gt-back pc-touch" aria-label="섬으로 돌아가기" onClick={event => { wobble(event.currentTarget, 'paper-swish'); onClose() }}>
          <HouseBack />
        </button>
      )}
    </div>
  )
}

function HouseBack() {
  const home = useLayer('home-piphouse')
  return home ? <img src={home.src} alt="" aria-hidden="true" data-game-layer={home.key} draggable={false} /> : null
}

/** 게임 그림 스위치가 켜지고 나무 화면 그림이 다 모였으면 GameTree, 아니면 children(옛 PlayGrowthTree 겹 화면) — 섞지 않는다 */
export function GameTreeOr({ children, ...props }: { growth: PlayGrowth; onOpen?: (place: TreePlace) => void; onClose?: () => void; children: ReactNode }) {
  return <ArtScene name="tree"><TreeSwitch {...props}>{children}</TreeSwitch></ArtScene>
}
function TreeSwitch({ children, ...props }: { growth: PlayGrowth; onOpen?: (place: TreePlace) => void; onClose?: () => void; children: ReactNode }) {
  return useGameArtOn() ? <GameTree {...props} /> : <>{children}</>
}
