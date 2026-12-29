// apps/web/src/components/kids/papercut/motion/wait/WaitStage.tsx
// 비는 화면에 까는 무대(wait-scene). 글도 시계도 남은 수도 없다. 단추가 필요하면 부모가 children 으로 얹는다.
//   <WaitStage state="late" />            그림 · 화면이 늦게 올 때(잠깐이면 보이지 않는다: 0.45초 뒤에 선다)
//   <WaitStage state="away" trying={busy}><다시 단추 /></WaitStage>
//   <WaitStage state="quiet" small />      활동 위에 얹는 작은 자리(바탕 없음)
// 이 무대의 그림도 늦거나 끊길 수 있고, 코드가 아직 안 왔을 수도 있다(그래서 늦추는 것도 CSS 가 한다). 그래서 바탕은 받아 올 것이 없는 종이 언덕이고, 주인공은 준비되는 대로 그 위에 선다.
'use client'
import { leadName } from '@/lib/play-world/friends/hero-looks'
import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { heroPoseUrl } from '../cast/hero-pose'
import { type Who } from '../grow/cast'
import { leadNow } from '../grow/growth'
import { PixiStage, type SceneContext } from '../PixiStage'
import { buildWaitScene, WAIT_ART, type Wait, type WaitHandle } from './wait-scene'
import css from './wait.module.css'

/** 화면 읽기가 읽을 짧은 영어. 눈에는 보이지 않는다 */
export const WAIT_LABEL: Readonly<Record<Wait, string>> = { late: 'The picture is coming.', quiet: 'No sound yet.', away: 'The bridge is open. We can wait here.', nobook: 'A book will go here.', done: 'All done for today.' }

/** 끊긴 다리에서 다시 해 보면 앱은 잠깐 「여는 중」을 그렸다가 돌아온다. 그 사이에 무대가 바뀌지 않게, 방금 다리였으면 다리를 놓아 보는 것으로 잇는다 */
const AWAY_KEEP_MS = 1500
let leftAway = -Infinity
export const actingState = (state: Wait, now: number, left = leftAway): Wait => (state === 'late' && now - left < AWAY_KEEP_MS ? 'away' : state)

export function WaitStage({ state: asked, who, trying: busy = false, small = false, after, reduced = false, onReady, children, className, style }: {
  state: Wait
  /** 없으면 지금의 「나」 */ who?: Who
  /** 다시 해 보는 동안 참(다시 단추를 눌러 답을 기다릴 때) */ trying?: boolean
  /** 바탕 없이 주인공과 물건만. 부모가 크기를 준다 */ small?: boolean
  /** 이만큼(ms) 기다린 뒤에 보인다. 금방 오는 것에 번쩍이지 않게. 없으면 late 만 450 */ after?: number
  reduced?: boolean; onReady?: () => void; children?: ReactNode; className?: string; style?: CSSProperties
}) {
  const [state] = useState(() => (small ? asked : actingState(asked, performance.now()))), trying = busy || state !== asked
  useEffect(() => () => { if (state === 'away') leftAway = performance.now() }, [state])
  const delay = after ?? (state === 'late' ? 450 : 0), [up, setUp] = useState(false), [still, setStill] = useState(false), scene = useRef<WaitHandle | null>(null), now = useRef(trying); now.current = trying
  const me = who ?? leadNow()
  useEffect(() => { scene.current?.trying(trying) }, [trying])
  const build = useCallback(async (ctx: SceneContext) => { const s = scene.current = await buildWaitScene(ctx, { state, who: me, bare: small }); s.trying(now.current); return s }, [me, small, state])
  return (
    <div className={`${css.root}${className ? ` ${className}` : ''}`} data-wait={state} data-small={small ? '' : undefined} data-up={up ? '' : undefined} style={delay > 0 ? { animationDelay: `${delay}ms`, ...style } : style}>
      <span role="status" className={css.sr} lang="en">{WAIT_LABEL[state]}</span>
      {!small && <Hills state={state} hero={still ? heroPoseUrl(me, state === 'done' ? 'sleepy' : state === 'late' ? 'think' : 'idle') : null} />}
      <div className={css.scene} role="img" aria-label={leadName(me)}><PixiStage key={`${state}-${me}`} name="wait" build={build} reduced={reduced} onReady={() => { setUp(true); onReady?.() }} onFallback={() => { scene.current = null; setStill(true); onReady?.() }} /></div>
      {children ? <div className={css.dock}>{children}</div> : null}
    </div>
  )
}

/** 받아 올 것이 없는 종이 언덕(끊겼으면 물과 끊긴 다리) */
function Hills({ state, hero }: { state: Wait; /** 무대를 못 세웠을 때(그림이 다 오지 않음) 서 있는 그림 한 장. 홈에서 본 그림이라 끊겨도 남아 있을 때가 많다 */ hero: string | null }) {
  const dusk = state === 'done', sky = dusk ? ['#5b4d92', '#f3a688'] : ['#a9def2', '#e9f6ee'], id = `wait-sky-${state}`
  return (
    <svg className={css.hills} viewBox="0 0 1280 800" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">
      <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={sky[0]} /><stop offset="1" stopColor={sky[1]} /></linearGradient></defs>
      <rect x="-1200" y="-1600" width="3680" height="2400" fill={`url(#${id})`} />
      {state === 'away' && [0, 1, 2].map(i => <path key={i} d="M-1200 0 Q-1130 -34 -1060 0 T-920 0 T-780 0 T-640 0 T-500 0 T-360 0 T-220 0 T-80 0 T60 0 T200 0 T340 0 T480 0 T620 0 T760 0 T900 0 T1040 0 T1180 0 T1320 0 T1460 0 T1600 0 T1740 0 T1880 0 T2020 0 T2160 0 T2300 0 T2440 0 V260 H-1200 Z" fill={['#7cc7d2', '#58b6c4', '#46aabb'][i]} transform={`translate(${i * 46} ${446 + i * 38})`} />)}
      {state === 'away'
        ? <><path d="M-1200 560 Q-1160 540 -1120 560 T-1040 560 T-960 560 T-880 560 T-800 560 T-720 560 T-640 560 T-560 560 T-480 560 T-400 560 T-320 560 T-240 560 T-160 560 T-80 560 T0 560 T80 560 T160 560 T240 560 T320 560 T400 560 T480 560 T560 560 T640 560 T720 560 T800 560 T880 560 T960 560 T1040 560 T1120 560 T1200 560 T1280 560 T1360 560 T1440 560 T1520 560 T1600 560 T1680 560 T1760 560 T1840 560 T1920 560 T2000 560 T2080 560 T2160 560 T2240 560 T2320 560 T2400 560 T2480 560 V900 H-1200 Z" fill="#3aa6b4" /><path d="M-1200 604 H520 V640 H-1200 Z M880 604 H2480 V640 H880 Z" fill="#a8683d" /></>
        : <><path d="M-1200 560 C-600 420 -100 470 260 520 S900 430 1320 500 S2100 460 2480 540 V900 H-1200 Z" fill={dusk ? '#7d7aa0' : '#a9d58f'} /><path d="M-1200 660 C-500 560 120 600 520 612 S1200 560 2480 650 V900 H-1200 Z" fill={dusk ? '#5f6f86' : '#7dbd62'} /></>}
      {hero && <image href={hero} x={state === 'away' ? 282 : 520} y={state === 'away' ? 368 : 420} width="180" height="240" onError={e => { e.currentTarget.style.display = 'none' }} />}
    </svg>
  )
}

let warmed = false
/** 망이 있는 동안 끊김 · 소리 없음 무대의 그림을 미리 받아 둔다(한 번). 끊긴 뒤에는 받을 수 없다 */
export function warmWaits(): void {
  if (warmed || typeof window === 'undefined') return
  warmed = true
  const go = () => { for (const u of new Set([...WAIT_ART.away, ...WAIT_ART.quiet])) { const i = new Image(); i.decoding = 'async'; i.src = u } }
  const w = window as Window & { requestIdleCallback?: (f: () => void, o?: { timeout: number }) => number }; if (w.requestIdleCallback) w.requestIdleCallback(go, { timeout: 8000 }); else window.setTimeout(go, 4000)
}
