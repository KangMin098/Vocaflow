// apps/web/src/components/kids/papercut/game-art/GameMap.tsx
// 게임 그림 지도 — 정본 PLAY_GAME_ART_DESIGN §3.1·§3.2. 그림은 층으로 쌓는다: 배경 한 장 + 물건(투명 그림) + 누를 영역(보이지 않는 둥근 단추) + 글자 없음.
// 바다: 펼친 책 바다 그림의 빈 물자리 일곱에 섬 그림. 잠긴 섬은 구름 그림 셋을 섞어 덮는다. 핍의 배는 지금 섬 옆.
// 섬 1 안: 섬 안 지도 그림의 자리 서른(구역 다섯 × 여섯)에 자리 그림을 상태대로 놓는다. 마친 자리 깃발 천에는 유닛의 낱말 그림.
// 핍은 걷기 두 장을 번갈아 끼우며 길을 따라 지난 자리에서 지금 자리로 걸어간다(움직임 줄이기: 바로 그 자리에 선다).
// 자료 의미·누름 동작은 PaperMap 이 정하고 여기는 그리기만 한다.
'use client'
import './game-map.css'
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { Boat, CloudPuff, Flag, IslandLandmark, PipFigure, PipHouse, Stepstone, type FlagPicture, type IslandNo } from '../art'
import { reducedMotion } from '../PapercutRoot'
import { gameAsset } from './context'
import { SEA_HOME, SEA_SPOTS } from './sea-spots'
import { ISLAND1_SPOTS, ISLAND1_SUMMIT } from './island1-spots'

const at = ([x, y]: readonly [number, number], extra?: CSSProperties): CSSProperties => ({ ...extra, left: `${x}%`, top: `${y}%` })

/** 그림 비율을 지키며 화면을 덮는 무대(가운데 맞춤). 안쪽 좌표는 그림 기준 % */
export function GameStage({ bg, className, children, label }: { bg: string; className?: string; children: ReactNode; label?: string }) {
  const a = gameAsset(bg)
  if (!a) return null
  return (
    <div className="gm-host">
      <div className={`gm-stage${className ? ` ${className}` : ''}`} style={{ ['--gm-ar' as string]: `${a.w} / ${a.h}`, ['--gm-arn' as string]: a.w / a.h }} data-game-bg={bg} role="group" aria-label={label}>
        {/* eslint-disable-next-line @next/next/no-img-element -- 배경 그림 한 장(정적 webp, 크기 고정) */}
        <img className="gm-bg" src={a.src} alt="" aria-hidden="true" draggable={false} />
        {children}
      </div>
    </div>
  )
}

export type SeaIsland = { name: string; ready: boolean; here: boolean; peek: boolean; peekN: number }
type CloudBit = { variant: 0 | 1 | 2; x: number; y: number; z: number; flip?: boolean }
/** 잠긴 섬 구름 — 세 가지 구름 그림을 섬마다 다르게 섞는다(섬 상자 안 %, z = 섬 크기 비) */
const GAME_CLOUDS: readonly (readonly CloudBit[])[] = [
  [{ variant: 0, x: 2, y: 22, z: 0.75 }, { variant: 1, x: 40, y: 14, z: 0.7, flip: true }, { variant: 2, x: 18, y: 44, z: 0.8 }],
  [{ variant: 1, x: -2, y: 26, z: 0.8 }, { variant: 2, x: 44, y: 20, z: 0.7 }, { variant: 0, x: 20, y: 48, z: 0.75, flip: true }],
  [{ variant: 2, x: 4, y: 18, z: 0.8, flip: true }, { variant: 0, x: 42, y: 30, z: 0.75 }, { variant: 1, x: 14, y: 46, z: 0.7 }],
  [{ variant: 0, x: -4, y: 30, z: 0.8 }, { variant: 2, x: 38, y: 16, z: 0.75 }, { variant: 1, x: 24, y: 46, z: 0.8, flip: true }],
  [{ variant: 1, x: 6, y: 16, z: 0.75, flip: true }, { variant: 0, x: 44, y: 34, z: 0.8 }, { variant: 2, x: 8, y: 46, z: 0.7 }],
  [{ variant: 2, x: 0, y: 24, z: 0.8 }, { variant: 1, x: 40, y: 22, z: 0.75 }, { variant: 0, x: 22, y: 48, z: 0.75, flip: true }],
  [{ variant: 0, x: 4, y: 24, z: 0.8, flip: true }, { variant: 2, x: 42, y: 18, z: 0.7 }, { variant: 1, x: 18, y: 46, z: 0.8 }],
]

export function GameSea({ islands, openSea, pipState, onIsland, onBoat, onHome, onPoke }: {
  islands: readonly SeaIsland[]
  openSea: boolean
  pipState: 'idle' | 'shake'
  onIsland: (index: number, el: HTMLElement) => void
  onBoat: (el: HTMLElement) => void
  onHome: (el: HTMLElement) => void
  onPoke: (el: HTMLElement) => void
}) {
  const here = Math.max(0, islands.findIndex(i => i.here))
  const hereSpot = SEA_SPOTS[here]
  const boat: [number, number] = [hereSpot[0] + 7.5, hereSpot[1] + 13]
  const wake = [SEA_HOME, ...SEA_SPOTS.slice(0, here + 1)]
  return (
    <GameStage bg="map-sea-bg" className="gm-sea" label="바다 지도 그림">
      <svg className="gm-wake" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false" data-wake-to={here + 1}>
        <polyline points={wake.map(([x, y]) => `${x},${y + 4}`).join(' ')} fill="none" stroke="var(--gm-wake)" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="0.1 18" vectorEffect="non-scaling-stroke" />
      </svg>
      <ol className="pm-islands gm-islands" aria-label="섬 여섯">
        {islands.map((island, index) => {
          const no = (index + 1) as IslandNo
          return (
            <li key={island.name} className={`gm-island-spot pm-tone-${no}`} style={at(SEA_SPOTS[index])}>
              <button type="button" className="pm-island gm-island pc-touch" data-ready={island.ready} data-here={island.here && island.ready ? 'true' : undefined} data-peek={island.peek || undefined} data-peek-n={island.peek ? island.peekN : undefined} data-island-no={no}
                aria-label={island.ready ? `${island.name} 길 보기` : `${island.name} 구름 속`}
                onClick={e => onIsland(index, e.currentTarget)}>
                <span className="pm-island-shape gm-island-art" aria-hidden="true"><IslandLandmark island={no} size={200} /></span>
                {!island.ready && (
                  <span key={island.peek ? island.peekN : 0} className="pm-clouds gm-clouds" aria-hidden="true">
                    {GAME_CLOUDS[index].map((bit, k) => (
                      <span key={k} className="gm-cloud" data-cloud-variant={bit.variant} style={{ left: `${bit.x}%`, top: `${bit.y}%`, ['--gm-cz' as string]: bit.z, ['--gm-cm' as string]: bit.flip ? -1 : 1, ['--gm-ck' as string]: k }}>
                        <CloudPuff size={160} variant={bit.variant} seed={700 + index * 10 + k} />
                      </span>
                    ))}
                  </span>
                )}
              </button>
            </li>
          )
        })}
        <li className="gm-island-spot gm-open-sea" style={at(SEA_SPOTS[6])} data-open-sea={openSea}>
          <button type="button" tabIndex={-1} className="pm-poke gm-island gm-poke pc-touch" aria-label={openSea ? '열린 바다' : '열린 바다 구름 속'} data-reacts="wobble" onClick={e => onPoke(e.currentTarget.firstElementChild as HTMLElement)}>
            <span className="gm-island-art" aria-hidden="true"><IslandLandmark island={6} raster="open" size={200} className="gm-open-sea-art" /></span>
            {!openSea && (
              <span className="pm-clouds gm-clouds" aria-hidden="true">
                {GAME_CLOUDS[6].map((bit, k) => (
                  <span key={k} className="gm-cloud" style={{ left: `${bit.x}%`, top: `${bit.y}%`, ['--gm-cz' as string]: bit.z, ['--gm-cm' as string]: bit.flip ? -1 : 1, ['--gm-ck' as string]: k }}>
                    <CloudPuff size={160} variant={bit.variant} seed={790 + k} />
                  </span>
                ))}
              </span>
            )}
          </button>
        </li>
      </ol>
      <button type="button" tabIndex={-1} className="pm-boat gm-boat pc-touch" data-boat="here" aria-label="핍의 배" style={at(boat)} onClick={e => onBoat(e.currentTarget.querySelector('.pm-boat-ride') as HTMLElement)}>
        <span className="pm-boat-ride gm-boat-ride">
          <PipFigure state={pipState} size={150} base={false} className="pm-boat-pip gm-boat-pip" />
          <Boat size={150} />
        </span>
      </button>
      <button type="button" className="pm-home gm-home pc-touch" aria-label="홈으로" data-control="close" style={at([SEA_HOME[0] + 2, SEA_HOME[1] - 4])} onClick={e => onHome(e.currentTarget.querySelector('.pm-home-house') as HTMLElement)}>
        <span className="pm-home-house"><PipHouse size={150} /></span>
      </button>
    </GameStage>
  )
}

export type IslandNode = {
  id: string
  name: string
  level: number
  index: number
  state: 'done' | 'now' | 'next' | 'locked'
  picture?: FlagPicture
  seed: number
}

/** 깃발 천 가운데(Flag viewBox 80×130 안) — 깃발 그림마다 잰 값(build-webp 의 알파 자르기·2% 여백 + 아래 가운데 맞춤을 거쳐 환산).
 *  0 = flag-a(천 x260–840·y135–540 / 1024) · 1 = flag-b(천 x360–840·y150–520 / 1024) · 2 = flag-c(천 x430–1020·y190–630 / 1254). */
export const FLAG_CLOTH: Record<0 | 1 | 2, { x: number; y: number; r: number }> = {
  0: { x: 44.5, y: 58.7, r: 17 },
  1: { x: 49, y: 57.8, r: 16 },
  2: { x: 49.3, y: 58.3, r: 16 },
}

/** 핍 걷기 — 지난 자리에서 지금 자리로 길을 따라 걷는다(걷기 두 장 번갈아). 다 오면 가리키기. */
function WalkingPip({ path, size }: { path: readonly (readonly [number, number])[]; size: number }) {
  const [step, setStep] = useState(() => ({ k: path.length - 1, frame: 0, walking: false }))
  useEffect(() => {
    if (path.length < 2 || reducedMotion()) { setStep({ k: path.length - 1, frame: 0, walking: false }); return }
    setStep({ k: 0, frame: 0, walking: true })
    let k = 0, frame = 0
    const flip = setInterval(() => { frame = 1 - frame; setStep(s => ({ ...s, frame })) }, 170)
    const move = setInterval(() => {
      k += 1
      if (k >= path.length - 1) { clearInterval(move); setTimeout(() => { clearInterval(flip); setStep({ k: path.length - 1, frame: 0, walking: false }) }, 520) }
      setStep(s => ({ ...s, k: Math.min(k, path.length - 1) }))
    }, 520)
    return () => { clearInterval(flip); clearInterval(move) }
  }, [path])
  const p = path[Math.min(step.k, path.length - 1)]
  return (
    <span className="gm-pip" data-walking={step.walking || undefined} style={at([p[0], p[1]])} aria-hidden="true">
      <PipFigure state="point" pose={step.walking ? (step.frame ? 'walk-b' : 'walk-a') : undefined} size={size} base={false} />
    </span>
  )
}

export function GameIsland1({ nodes, onNode, onPoke, onBack, currentHref }: {
  nodes: readonly IslandNode[]
  onNode: (node: IslandNode, el: HTMLElement) => void
  onPoke: (el: HTMLElement) => void
  onBack: () => void
  currentHref?: string
}) {
  const spot = (n: IslandNode) => ISLAND1_SPOTS[Math.min(n.level, 4)][Math.min(n.index, 5)]
  const now = nodes.find(n => n.state === 'now')
  // 핍이 걸어올 길: 지금 자리 앞의 마친 자리 둘(없으면 선착장)에서 지금 자리로
  const nowAt = now ? nodes.indexOf(now) : -1
  const walk: (readonly [number, number])[] = now
    ? [...(nowAt > 0 ? nodes.slice(Math.max(0, nowAt - 2), nowAt).map(spot) : [[16, 86] as const]), spot(now)]
    : []
  return (
    <GameStage bg="island1-level-map" className="gm-island1" label="소리 섬 길 그림">
      <button type="button" tabIndex={-1} className="pm-poke gm-poke gm-summit pc-touch" style={at(ISLAND1_SUMMIT)} aria-label="섬의 큰 것" data-reacts="wobble" onClick={e => onPoke(e.currentTarget)} />
      <ol className="pm-path gm-path" aria-label="산길">
        {[0, 1, 2, 3, 4].map(level => {
          const inLevel = nodes.filter(n => n.level === level)
          if (!inLevel.length) return null
          return (
            <li key={level} className="gm-zone" data-zone={level + 1}>
              <ul className="pm-flags gm-nodes">
                {inLevel.map(node => {
                  const s = spot(node)
                  const variant = (node.seed % 3) as 0 | 1 | 2
                  const cloth = FLAG_CLOTH[variant]
                  const inner = (
                    <>
                      <span className="gm-node-art" aria-hidden="true"><Stepstone look={node.state} size={64} /></span>
                      {node.state === 'done' && (
                        <span className="gm-node-flag" aria-hidden="true">
                          <Flag size={78} variant={variant} seed={node.seed} picture={node.picture} pictureSpot={cloth} />
                        </span>
                      )}
                    </>
                  )
                  const common = { className: 'pm-flag gm-node pc-touch', 'data-flag': node.state === 'now' ? 'current' : node.state === 'done' ? 'done' : 'ahead', 'data-node': node.state, 'data-done': node.state === 'done', 'data-picture': !!node.picture } as const
                  return (
                    <li key={node.id} className="pm-flag-spot gm-node-spot" data-current={node.state === 'now' || undefined} style={at(s)}>
                      {node.state === 'now' && currentHref ? (
                        <a href={currentHref} {...common} className={`${common.className} pc-glint`} aria-current="step" aria-label={`${node.name} 지금 시작`} onClick={e => { e.preventDefault(); onNode(node, e.currentTarget) }}>{inner}</a>
                      ) : (
                        <button type="button" {...common} aria-current={node.state === 'now' ? 'step' : undefined} aria-label={node.state === 'done' ? `${node.name} 마친 깃발` : node.state === 'locked' ? `${node.name} 접힌 자리` : `${node.name} 자리`}
                          onClick={e => onNode(node, e.currentTarget)}>{inner}</button>
                      )}
                    </li>
                  )
                })}
              </ul>
            </li>
          )
        })}
      </ol>
      {now && <WalkingPip path={walk} size={110} />}
      <button type="button" className="pm-back gm-back pc-touch" aria-label="바다 지도로" data-control="to-sea" onClick={onBack} style={at([7, 88])}>
        <span className="pm-back-boat"><Boat size={110} /></span>
      </button>
    </GameStage>
  )
}
