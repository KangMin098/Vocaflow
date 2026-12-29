// apps/web/src/lib/play-content/__tests__/guide-cue.test.ts
import { describe, expect, it } from 'vitest'
import type { KidsActivity, KidsWord } from '@/components/kids/contracts'
import { autoCueSrc, CUE_OF_KIND, GUIDE_CUES, guideCueOf, replayCueSrc, startCueSrc } from '../guide-cue'

const KO = '/kids/media/curriculum/listen.wav'
const sun: KidsWord = { word: 'sun', audio: '/kids/media/curriculum/sun.wav' } as KidsWord
const moon: KidsWord = { word: 'moon', audio: '/kids/media/curriculum/moon.wav' } as KidsWord
const none = () => null
const listen = { id: 'a', kind: 'listen', instruction: '소리를 듣고 맞는 그림을 골라요.', instructionAudio: KO, target: sun, choices: [moon, sun] } as KidsActivity

describe('startCueSrc — 시작 때 한국어 안내를 자동으로 틀지 않는다', () => {
  it('영어 한마디 녹음이 있으면 그것을 먼저 쓴다', () => {
    expect(startCueSrc(listen, id => id === 'cue/listen-tap' ? '/kids/media/voice-g1/guide/cue-listen-tap.wav' : null)).toBe('/kids/media/voice-g1/guide/cue-listen-tap.wav')
  })
  it('녹음이 없으면 소리가 곧 물음인 활동은 영어 목표 소리', () => {
    expect(startCueSrc(listen, none)).toBe(sun.audio)
    expect(startCueSrc({ ...listen, kind: 'repeat' } as KidsActivity, none)).toBe(sun.audio)
    expect(startCueSrc({ id: 't', kind: 'trace', instruction: '따라 그려요', instructionAudio: KO, letter: 'S', letterAudio: '/kids/media/curriculum/letter-s.wav' }, none)).toBe('/kids/media/curriculum/letter-s.wav')
  })
  it('소리가 정답을 알려 주는 읽기·철자·혼자 말하기는 조용히 연다', () => {
    expect(startCueSrc({ ...listen, kind: 'read-pick' } as KidsActivity, none)).toBeNull()
    expect(startCueSrc({ id: 'm', kind: 'missing-letter', instruction: '', instructionAudio: KO, target: sun, index: 0, choices: [], answer: 's' }, none)).toBeNull()
    expect(startCueSrc({ id: 's', kind: 'say-picture', instruction: '', instructionAudio: KO, target: sun }, none)).toBeNull()
  })
  it('한 번만 듣는 이야기와 그림책은 조용히 연다', () => {
    expect(startCueSrc({ id: 'l', kind: 'listen-story', instruction: '', instructionAudio: KO, audio: '/s.wav', withPictures: false, scenes: [], promptAudio: '/p.wav', choices: [], answer: 'x' }, none)).toBeNull()
    expect(startCueSrc({ id: 'b', kind: 'book', instruction: '', instructionAudio: KO, pages: [] } as unknown as KidsActivity, none)).toBeNull()
  })
  it('목표 소리 경로가 비어 있으면 null', () => {
    expect(startCueSrc({ ...listen, target: { ...sun, audio: '' } } as KidsActivity, none)).toBeNull()
  })
  it('어떤 경우에도 한국어 안내 녹음을 고르지 않는다', () => {
    for (const kind of Object.keys(CUE_OF_KIND)) expect(startCueSrc({ ...listen, kind, letterAudio: '/l.wav', pages: [] } as unknown as KidsActivity, none)).not.toBe(KO)
  })
})

describe('replayCueSrc — 귀 단추', () => {
  it('영어 한마디 녹음이 있으면 그것', () => {
    expect(replayCueSrc(listen, () => '/en.wav')).toBe('/en.wav')
  })
  it('59차: 없으면 한국어 안내 녹음으로 돌아가지 않고 조용하다(영어 한마디가 오면 그것)', () => {
    expect(replayCueSrc(listen, none)).toBeNull()
    expect(replayCueSrc(listen, none)).not.toBe(KO)
  })
})

describe('guideCueOf', () => {
  it('모든 종류의 영어 한마디가 있고 화면 글에는 한글이 없다', () => {
    for (const [kind, id] of Object.entries(CUE_OF_KIND)) {
      const cue = guideCueOf(kind as KidsActivity['kind'])
      expect(cue.id).toBe(id)
      expect(cue.en).not.toMatch(/[가-힣]/)
      expect(cue.ko).toMatch(/[가-힣]/)
    }
    expect(Object.values(CUE_OF_KIND).every(id => id in GUIDE_CUES)).toBe(true)
  })
})

describe('autoCueSrc — 평가 시작·끝 같은 활동 밖 자리', () => {
  it('영어 한마디 녹음이 있을 때만 그것', () => {
    expect(autoCueSrc('well-done', id => id === 'cue/well-done' ? '/done.wav' : null)).toBe('/done.wav')
  })
  it('없으면 null — 한국어 자동 재생으로 돌아가지 않는다', () => {
    expect(autoCueSrc('listen-tap', none)).toBeNull()
  })
})
