// apps/web/src/lib/play-content/__tests__/voice-openai.test.ts
// 37차 OpenAI cedar 덮어쓰기(게시판 §89 · §90): 색인이 앱 경로를 cedar 주소로 바꾸는가 · 빠진 자리는 조용한가(Gemini 아님) · 출처가 openai_tts 인가.
import { describe, expect, it } from 'vitest'
import { OPENAI_VOICE, isOpenaiClipUrl, openaiCovers, openaiNarrationV2, openaiOverride, withOpenaiNarration } from '../voice-openai'
import { voiceSrc, wordClipSrc } from '../voice'
import { listenVoiceSet, narrationStateOf, readNarrationV2 } from '../narration'
import { audioSourceOf, checkProductionAudio, collectAudioAssets } from '@/lib/play-factory/audio-provenance'
import { courseMediaReady, mediaPresent } from '@/app/kids/_data/media-gate'

const BASE = 'https://jajenrevcbmrpaliomxv.supabase.co/storage/v1/object/public/play-book-audio/openai/cedar/'
const noDisk = () => false

describe('37차 cedar 색인', () => {
  it('색인(3f8c80c4ac 표): 코스 클립 2,250 + 낭독 1,346 · 조용한 자리 6 · 출처 openai_tts', () => {
    const c = OPENAI_VOICE as unknown as { counts: Record<string, { clips: number; missing: number }> }
    expect(OPENAI_VOICE.audio_source).toBe('openai_tts')
    expect(OPENAI_VOICE.voice).toBe('cedar')
    expect(['c3', 'c4', 'c5', 'c6'].reduce((n, g) => n + c.counts[g].clips, 0)).toBe(2250)
    expect(['n4', 'n5', 'n6'].reduce((n, g) => n + c.counts[g].clips, 0)).toBe(1346)
    expect(OPENAI_VOICE.silent).toHaveLength(6)
    for (const clip of Object.values(OPENAI_VOICE.swap)) expect(clip).toMatch(/^[0-9a-f]{20}$/)
  })

  it('코스 경로는 cedar 주소로 풀리고 출처는 openai_tts 다', () => {
    const o = openaiOverride('/kids/media/phonics-island/words/wash.wav')
    expect(o).toMatchObject({ url: BASE + '50911755fda19c88ad23.wav', audio_source: 'openai_tts' })
    expect(voiceSrc('/kids/media/phonics-island/words/wash.wav')).toBe(BASE + '50911755fda19c88ad23.wav')
    expect(audioSourceOf(BASE + '50911755fda19c88ad23.wav')).toBe('openai_tts')
    expect(isOpenaiClipUrl(voiceSrc('/kids/media/phonics-island/words/wash.wav'))).toBe(true)
    // 낭독 문장 경로도 같은 색인으로 풀린다
    expect(voiceSrc('/kids/media/narr/27b8464d-dc6f-4582-b53f-749bbd3ea1c0/p03s2-clear.wav')).toBe(BASE + 'beb7f19e6df2a85723fa.wav')
  })

  it('빠진 자리는 조용하다 — 옛 Gemini swap 이 있어도 그것을 틀지 않는다', () => {
    for (const p of OPENAI_VOICE.silent) {
      expect(openaiOverride(p), p).toBe('silent')
      expect(voiceSrc(p), p).toBe('')
    }
    const thank = '/kids/media/phonics-island/words/thank.wav'
    expect(voiceSrc(thank, { swap: { [thank]: '/kids/media/voice-g1/gemini-thank.wav' }, cheers: {} })).toBe('')
    expect(wordClipSrc('word/thank', { swap: {}, cheers: {}, word: { 'word/thank': thank } })).toBeNull()
  })

  it('색인 밖 경로는 앞 판 그대로(섬 1·2)', () => {
    expect(openaiOverride('/kids/media/letter-island/a.wav')).toBeNull()
    expect(voiceSrc('/kids/media/letter-island/a.wav', { swap: {}, cheers: {} })).toBe('/kids/media/letter-island/a.wav')
  })

  it('파일 문턱: cedar 가 맡은 소리와 조용한 자리는 있음으로 센다 · 그림은 디스크만', () => {
    const assets = ['/kids/media/phonics-island/words/wash.wav', '/kids/media/phonics-island/words/thank.wav']
    expect(courseMediaReady(assets.filter(a => !mediaPresent(a, noDisk)), 'all-media')).toBe(true)
    expect(mediaPresent('/kids/media/phonics-island/pictures/wash.png', noDisk)).toBe(false)
    expect(openaiCovers('/kids/media/letter-island/a.wav')).toBe(false)
  })
})

describe('37차 낭독 — 쪽 소리는 문장 클립 잇기', () => {
  const book = '27b8464d-dc6f-4582-b53f-749bbd3ea1c0'
  it('narration_v2(clear 벌): 문장마다 cedar 클립 · 해시 · 초 · start = 앞 문장 초 + 쉼', () => {
    const v2 = openaiNarrationV2(book)!
    expect(v2.sentences.length).toBeGreaterThan(0)
    for (const s of v2.sentences) {
      expect(s.clear!.url.startsWith(BASE)).toBe(true)
      expect(s.clear!.sha256).toMatch(/^[0-9a-f]{64}$/)
      expect(audioSourceOf(s.clear as never)).toBe('openai_tts')
    }
    const byPage = new Map<number, typeof v2.sentences>()
    for (const s of v2.sentences) byPage.set(s.page, [...(byPage.get(s.page) ?? []), s])
    for (const list of byPage.values()) {
      expect(list[0].start).toBe(0)
      for (let i = 1; i < list.length; i++) expect(list[i].start!).toBeCloseTo(list[i - 1].start! + list[i - 1].clear!.seconds + 0.35, 1)
    }
  })

  it('withOpenaiNarration: 옛 쪽 소리(Gemini 이음)를 빼고 clear 벌로 듣는다 · 운영 소리 관문 통과', () => {
    const e = withOpenaiNarration({ level: 4, narration: [{ page: 1, audio: '/kids/media/narr/x/page-01.wav' }] }, book)
    expect('narration' in e).toBe(false)
    expect(readNarrationV2(e)!.sentences.length).toBe(openaiNarrationV2(book)!.sentences.length)
    expect(listenVoiceSet(e)).toBe('clear')
    expect(collectAudioAssets(e).every(a => a.source === 'openai_tts')).toBe(true)
    expect(checkProductionAudio({ ...e, release: 'prod' }, 'prod', 'read').ok).toBe(true)
  })

  it('빠진 문장은 클립 없는 조용한 자리로 남는다(표 missing_list 의 낭독 줄 꼴)', () => {
    const fake = { ...OPENAI_VOICE, narr: { b: { p08s1: [null, 0, null, 'Caw, caw!'] as [null, number, null, string], p08s2: ['abc', 1, 'a'.repeat(64), 'Hi.'] as [string, number, string, string] } } }
    const v2 = openaiNarrationV2('b', fake)!
    const caw = v2.sentences.find(s => s.id === 'p08s1')!
    expect(caw.text).toBe('Caw, caw!')
    expect(caw.clear).toBeUndefined()
    const state = narrationStateOf({ narration_v2: v2 })!
    expect(state.sentences - state.clearDone).toBe(1)
  })

  it('색인에 없는 책은 그대로', () => {
    const e = { level: 1 }
    expect(withOpenaiNarration(e, 'no-such-book')).toBe(e)
  })
})
