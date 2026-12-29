// scripts/play-world/preview.jsx
import { createRoot } from 'react-dom/client'
import { useCallback, useRef, useState } from 'react'
import { Scale } from 'lucide-react'
import '@/components/kids/kids.css'
import '@/components/kids/kids-tablet.css'
import '@/components/kids/kids-world.css'
import '@/components/kids/play-landscape.css'
import '@/components/kids/play-motion.css'
import { PlayCourseView } from '@/components/kids/PlayCourseView'

import { CraneOrder } from '@/components/kids/papercut/motion/crane/CraneOrder'
import { StampShop } from '@/components/kids/papercut/motion/stamp/StampShop'
import { SoundMill } from '@/components/kids/papercut/motion/blend/SoundMill'
import { WindRail } from '@/components/kids/papercut/motion/rail/WindRail'
import { ForestPost } from '@/components/kids/papercut/motion/post/ForestPost'
import { CastleRoom } from '@/components/kids/papercut/motion/castle-room/CastleRoom'
import { MarketScale } from '@/components/kids/papercut/motion/market-scale/MarketScale'
import './preview.css'

const games = [
  ['market', '시장 저울', '섬 4 · 수량과 주문', 'market-scale/bg', MarketScale],
  ['room', '성 방 꾸미기', '섬 4 · 물건의 위치', 'castle-room/tower', CastleRoom],
  ['post', '우편 배달', '섬 4 · 받는 친구와 동작', 'post/postoffice', ForestPost],
  ['rail', '기계 켜기', '섬 3 · 밀기, 멈추기, 돌리기', 'rail/valley', WindRail],
  ['blend', '소리 잇기', '섬 3 · 첫소리와 끝소리', 'blend/mill', SoundMill],
  ['stamp', '첫소리 도장', '섬 2 · 낱말의 첫소리', 'stamp/scene', StampShop],
  ['crane', '조개 항구', '섬 1 · 색과 크기, 수', 'crane/harbor/stage', CraneOrder],
]

function Index() {
  return <main className="library">
    <header><strong>everyEn Play</strong><span>개발용 미리보기 · 진도 저장 없음</span></header>
    <h1>코스를 마친 뒤</h1>
    <p>마침 화면 오른쪽에서 놀이를 엽니다. 집을 누르면 이 목록으로 돌아옵니다. 섬 4 초안의 책과 낭독은 제외했습니다.</p>
    <nav>
      <a href="#bridge"><small>현재 앱 구조 · 섬 1</small>Bridge · 성문 다리</a>
      <a href="#fruit"><small>적용 예시 · 섬 4 과일 단원 뒤</small>Market · 과일 주문</a>
      <a href="#beans"><small>적용 예시 · 섬 4 숫자 단원 뒤</small>Market · 콩 세기</a>
    </nav>
    <h2>놀이 바로 열기</h2>
    <section>{games.map(([id, title, sub, art]) =>
      <a href={'#' + id} key={id}><img src={'/kids/papercut/' + art + '.webp'} alt="" />
        <b>{title}</b><small>{sub}</small></a>)}</section>
  </main>
}
function Finish({ path }) {
  const data = window.examples[path]
  const [open, setOpen] = useState(false)
  const button = useRef(null)
  const exit = useCallback(() => { setOpen(false); requestAnimationFrame(() => button.current?.focus()) }, [])
  const mode = path === 'fruit' || path === 'beans' ? path : null
  return <>
    <div className="kids-root" ref={node => { if (node) node.inert = open }}>
      <PlayCourseView data={data} port={{}} />
    </div>
    {!open && <a href="#" className="back" aria-label="Back to previews">‹</a>}
    {mode && !open && <button ref={button} className="pg-offer example-market" onClick={() => setOpen(true)}><Scale />Market</button>}
    {open && <div role="dialog" aria-modal="true" aria-label="Market" className="pg-sheet">
      <MarketScale offer={{ mode, onExit: exit }} />
    </div>}
  </>
}
function App({ path }) {
  if (!path) return <Index />
  const Game = games.find(g => g[0] === path)?.[4]
  if (!Game) return <Finish path={path} />
  return <><Game /><a href="#" className="back" aria-label="Back to previews">‹</a></>
}
const root = createRoot(document.getElementById('app'))
function render() {
  const path = location.hash.slice(1)
  root.render(<App key={path} path={path} />)
  window.scrollTo(0, 0)
}
window.addEventListener('hashchange', render)
render()
