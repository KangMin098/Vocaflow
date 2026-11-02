// apps/web/src/components/video/__tests__/component-video-focus.test.tsx
// T-0496 — 재생 · 다시 재생 단추는 누르면 사라진다. 초점이 body 로 떨어지지 않고 플레이어(<video controls>)로 가야 한다.
// 이 저장소의 vitest 는 node 환경(DOM 없음)이라 배선을 소스로 고정하고 SSR 첫 화면을 확인한다.
// 실제 초점 이동 · Space 일시정지는 Chromium 하네스(output/claude-team/video-player-focus/capture)가 잰다.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('next/navigation', () => ({ usePathname: () => '/video' }))
vi.mock('@/lib/analytics/client', () => ({ track: vi.fn() }))

import { ComponentVideo } from '../ComponentVideo'

const src = readFileSync(join(__dirname, '../ComponentVideo.tsx'), 'utf8').replace(/\r\n/g, '\n')
const body = (start: string, end: string) => src.slice(src.indexOf(start), src.indexOf(end, src.indexOf(start)))

describe('재생 단추가 사라질 때 초점은 플레이어로', () => {
  it('활성화 effect 가 재생 요청 뒤 <video> 에 초점을 준다(스크롤 없이)', () => {
    const effect = body('  useEffect(() => {\n    if (!activated) return', '}, [activated, onVideoFailure])')
    expect(effect).toMatch(/play\(\)\?\.catch\(onVideoFailure\)[\s\S]*ref\.current\?\.focus\(\{ preventScroll: true \}\)/)
  })

  it('다시 재생은 load · play 뒤 <video> 에 초점을 준다', () => {
    const retry = body('const retryPlayback = useCallback(', '}, [onVideoFailure])')
    expect(retry).toMatch(/setFailedPlayback\(null\)[\s\S]*load\(\)[\s\S]*play\(\)[\s\S]*ref\.current\?\.focus\(\{ preventScroll: true \}\)/)
  })

  it('실패로 들어갈 때 「다시 재생」으로 초점을 옮기는 기존 effect 는 그대로', () => {
    expect(src).toMatch(/if \(video && failedPlayback === video\.src\) retryRef\.current\?\.focus\(\)/)
  })

  it('누르기 전 첫 화면은 그대로 — 재생 단추 하나 · <video> 없음 · null 이면 아무것도 없음', () => {
    const video = { id: 'v1', kind: 'concept', format: 'landscape', seconds: 83, title: '제목', subtitle: '부제', src: '/v.mp4', poster: '/p.jpg', captions: '/c.vtt', width: 1280, height: 720 }
    const html = renderToStaticMarkup(<ComponentVideo video={video as never} />)
    expect(html).toContain('aria-label="제목 영상 재생 · 1:23"')
    expect(html).not.toContain('<video')
    expect(renderToStaticMarkup(<ComponentVideo video={null} />)).toBe('')
  })
})
