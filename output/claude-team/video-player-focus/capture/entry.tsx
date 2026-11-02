// output/claude-team/video-player-focus/capture/entry.tsx — T-0496 harness: the real ComponentVideo with a local webm clip
import { createRoot } from 'react-dom/client'
import { ComponentVideo } from '@/components/video/ComponentVideo'
const bad = new URLSearchParams(location.search).has('bad')
const video = { id: 'v1', kind: 'concept', format: 'landscape', seconds: 6, title: '테스트 영상', subtitle: '하네스 클립', src: bad ? './missing.webm' : './clip.webm', poster: './poster.png', captions: './clip.vtt', width: 320, height: 180 }
createRoot(document.getElementById('root')!).render(
  <div className="mx-auto max-w-[720px] p-6"><a id="before" href="#x" className="inline-flex min-h-[44px] items-center">앞 링크</a><ComponentVideo video={video as never} /><a id="after" href="#y" className="inline-flex min-h-[44px] items-center">뒤 링크</a></div>,
)
