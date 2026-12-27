// apps/web/src/app/kids/_data/__tests__/media-gate.test.ts
import { describe, expect, it } from 'vitest'
import { courseMediaReady, isAudioAsset, mediaGateOf } from '../media-gate'

describe('파일 관문', () => {
  it('기본 채널은 빠진 파일이 하나라도 있으면 닫는다', () => {
    expect(mediaGateOf('default')).toBe('all-media')
    expect(mediaGateOf(undefined)).toBe('all-media')
    expect(courseMediaReady([], 'all-media')).toBe(true)
    expect(courseMediaReady(['/kids/media/a.wav'], 'all-media')).toBe(false)
  })
  it('개발 채널은 소리만 빠졌으면 연다 · 그림이 빠지면 닫는다', () => {
    expect(mediaGateOf('dev')).toBe('dev-silent-audio')
    expect(courseMediaReady(['/kids/media/a.wav', '/kids/media/b.mp3'], 'dev-silent-audio')).toBe(true)
    expect(courseMediaReady(['/kids/media/a.wav', '/kids/media/p.webp'], 'dev-silent-audio')).toBe(false)
    expect(isAudioAsset('/x/y.M4A')).toBe(true)
    expect(isAudioAsset('/x/y.webp')).toBe(false)
  })
})
