// apps/web/src/lib/play-content/__tests__/narration.test.ts
import { describe, expect, it } from 'vitest'

import directionsFile from '../narration-directions.json'
import { queueDirections } from '../queue-directions'
import {
  CLEAR_STYLE, NARRATION_MODEL, NARRATION_SCHEMA, draftDirection, listenVoiceSet, narrationGate, narrationPlan, pickClip, readNarrationV2,
  sentenceKind, splitSentences, synthesisInput, type BookNarrationV2,
} from '../narration'

const SLEEP = { id: 'b1', title: 'How Do You Sleep?', island: 2, pages: ['How do you sleep, bird? I fly in my sleep.', 'How do you sleep, bat? I sleep upside down.', 'How do you sleep, duck? We take turns.', 'How do you sleep, owl? I sleep on my face.', 'How do you sleep, Pula? Goodnight! Sleep tight'] }

describe('narration 연출표 초안', () => {
  it('문장 나누기·종류', () => {
    expect(splitSentences('How do you sleep, Pula? Goodnight! Sleep tight')).toEqual(['How do you sleep, Pula?', 'Goodnight!', 'Sleep tight'])
    expect(sentenceKind('How do you sleep?')).toBe('wh')
    expect(sentenceKind('Can we count?')).toBe('yesno')
  })

  it('묻고 답하기: 대답은 인물 셋 차례대로, wh 질문 말투에 상승 요구 없음, 섬 2는 느리게', () => {
    const d = draftDirection(SLEEP)
    expect(d.flavor).toBe('bedtime')
    expect(d.pace).toBe('slow')
    expect(d.characters.map((c) => c.voice)).toEqual(['Puck', 'Leda', 'Zephyr'])
    expect(d.sentences.filter((s) => s.speaker !== 'narrator').map((s) => s.speaker)).toEqual(['c1', 'c2', 'c3', 'c1'])
    expect(d.sentences[0].style).not.toMatch(/let the voice rise/)
    expect(d.sentences.at(-1)!.id).toBe('p05s3')
    expect(d.grade).toBe('B')
    expect(d.status).toBe('draft')
  })

  it('되풀이 구절은 첫 클립을 다시 쓰고 계획에서 한 번만 센다', () => {
    const d = draftDirection({ id: 'b2', title: 'Hop', pages: ['Hop, hop, hop. The frog jumps.', 'Hop, hop, hop. The frog sits.'] })
    expect(d.sentences[2].refrain_of).toBe('p01s1')
    expect(synthesisInput(d, d.sentences[2], 'story').clipId).toBe('narr/b2/p01s1-story')
    const p = narrationPlan([d])
    expect(p.sentences).toBe(4)
    expect(p.clips).toEqual({ story: 3, clear: 3, total: 6 })
  })

  it('합성 입력: text 는 문장 글뿐, clear 는 또렷한 말투·낭독자 목소리', () => {
    const d = draftDirection(SLEEP)
    const s = d.sentences[1]
    const st = synthesisInput(d, s, 'story'), cl = synthesisInput(d, s, 'clear')
    expect(st.text).toBe('I fly in my sleep.')
    expect(st.voice).toBe('Puck')
    expect(st.style.startsWith(d.line)).toBe(true)
    expect(cl).toEqual({ clipId: 'narr/b1/p01s2-clear', text: 'I fly in my sleep.', voice: 'Sulafat', style: CLEAR_STYLE })
  })

  it('계획: 모델 고정 · $9/1M · 25 tok/s', () => {
    const p = narrationPlan([draftDirection(SLEEP)])
    expect(p.model).toBe(NARRATION_MODEL)
    expect(p.dollars).toBeCloseTo((p.audioTokens * 9) / 1e6, 4)
    expect(Math.abs(p.audioTokens - p.seconds * 25)).toBeLessThanOrEqual(13)
  })

  it('시범 도서와 STEM 연출표를 중복 없이 미리보기와 대기열에 함께 제공한다', () => {
    const ds = queueDirections
    expect(directionsFile.directions).toHaveLength(12)
    expect(ds).toHaveLength(22)
    expect(new Set(ds.map(d => d.book_id)).size).toBe(ds.length)
    expect(ds.find(d => d.title === 'Eat Fruit of All Colours!')?.sentences).toHaveLength(20)
    for (const d of ds) {
      expect(d.schema).toBe(NARRATION_SCHEMA)
      expect(d.characters.length).toBeLessThanOrEqual(3)
      expect(d.sentences.length).toBeGreaterThan(0)
      for (const s of d.sentences) expect(s.speaker === 'narrator' || d.characters.some((c) => c.id === s.speaker)).toBe(true)
    }
  })
})

describe('narration 관문·읽기', () => {
  const clip = { url: '/kids/media/narr/b1/p01s1-clear.m4a', sha256: 'a'.repeat(64), seconds: 1.2, model: NARRATION_MODEL, voice: 'Sulafat', style: CLEAR_STYLE, made_at: '2026-12-16' }

  it('clear 없음·확정 전·섬 1~2 강한 연출은 막힌다', () => {
    const d = { ...draftDirection(SLEEP), line: 'Whisper softly.' }
    const n: BookNarrationV2 = { schema: NARRATION_SCHEMA, direction: d, sentences: [{ id: 'p01s1', page: 1, text: 'x', speaker: 'narrator', story: clip }] }
    const g = narrationGate(n, { island: 2, storyTranscriptOk: { p01s1: false } })
    expect(g).toEqual(expect.arrayContaining(['direction.unconfirmed', 'direction.strong_style_island12', 'clear.missing:p01s1', 'story.transcript:p01s1']))
  })

  it('readNarrationV2: 없으면 null, 해시 없는 클립은 버린다', () => {
    expect(readNarrationV2({})).toBeNull()
    const r = readNarrationV2({ narration_v2: { schema: NARRATION_SCHEMA, direction: draftDirection(SLEEP), sentences: [{ id: 'p01s1', page: 1, text: 'x', clear: clip, story: { ...clip, sha256: 'nope' } }] } })
    expect(r!.sentences[0].clear).toEqual(clip)
    expect(r!.sentences[0].story).toBeUndefined()
  })

  it('처음 듣기는 story, 다시 듣기·따라 읽기·받아쓰기는 clear', () => {
    const s = { id: 'p', page: 1, text: 'x', speaker: 'narrator', story: { ...clip, url: 's' }, clear: clip }
    expect(pickClip(s, 'first_listen')!.url).toBe('s')
    for (const u of ['replay', 'repeat', 'dictation'] as const) expect(pickClip(s, u)).toBe(clip)
    expect(pickClip({ ...s, clear: undefined }, 'repeat')).toBeNull()
  })
})

describe('narration 미리보기 도움', () => {
  it('있는 파일만 주소, 없으면 null · 이어 듣기는 있는 문장만', async () => {
    const { previewSentences, playQueue, coverage } = await import('../narration-preview')
    const d = draftDirection(SLEEP)
    const list = previewSentences(d, new Set(['story-p01s1.wav', 'clear-p01s1.wav', 'story-p01s2.wav']), (f) => `/x?f=${f}`)
    expect(list[0].clips).toEqual({ story: '/x?f=story-p01s1.wav', clear: '/x?f=clear-p01s1.wav' })
    expect(list[1].clips.clear).toBeNull()
    expect(list[1].speakerLabel).toBe('인물 1')
    expect(list[1].voice).toBe('Puck')
    expect(playQueue(list, 'story')).toEqual(['p01s1', 'p01s2'])
    expect(playQueue(list, 'story', 'p01s2')).toEqual(['p01s2'])
    expect(coverage(list)).toEqual({ sentences: list.length, story: 2, clear: 1 })
  })
})

describe('listenVoiceSet — 계약 판 9 §25 이야기 벌이 없으면 또렷한 벌', () => {
  const c = (n: string) => ({ url: `https://example.org/${n}.wav`, sha256: 'd'.repeat(64), seconds: 1 })
  const el = (s: { story?: boolean; clear?: boolean }[], sets?: unknown) => ({
    narration_v2: { schema: 'vocaflow/play-narration@2', direction: {}, sentences: s.map((x, i) => ({ id: `s${i}`, page: 1, text: 't', ...(x.story ? { story: c(`st${i}`) } : {}), ...(x.clear ? { clear: c(`cl${i}`) } : {}) })) },
    ...(sets !== undefined ? { narration_sets: sets } : {}),
  })
  it('두 벌 모두 모든 문장 → story', () => expect(listenVoiceSet(el([{ story: true, clear: true }, { story: true, clear: true }]))).toBe('story'))
  it('이야기 벌이 모자라고 또렷한 벌이 다 있으면 clear', () => expect(listenVoiceSet(el([{ story: true, clear: true }, { clear: true }]))).toBe('clear'))
  it('이야기 벌만 모든 문장 → story(또렷한 벌 일부여도 듣기는 이야기)', () => expect(listenVoiceSet(el([{ story: true, clear: true }, { story: true }]))).toBe('story'))
  it('어느 벌도 모든 문장에 없으면 null(앞 판 그대로 문장마다)', () => expect(listenVoiceSet(el([{ story: true }, { clear: true }]))).toBeNull())
  it('narration_sets 칸이 story 를 품지 않으면 clear, 칸 없음은 다시 센 값', () => {
    expect(listenVoiceSet(el([{ story: true, clear: true }], ['clear']))).toBe('clear')
    expect(listenVoiceSet(el([{ story: true, clear: true }], ['clear', 'story']))).toBe('story')
    expect(listenVoiceSet(el([{ story: true, clear: true }], []))).toBe('clear')
  })
  it('narration_v2 가 없거나 해시가 틀린 클립은 없는 것', () => {
    expect(listenVoiceSet({})).toBeNull()
    expect(listenVoiceSet({ narration_v2: { sentences: [{ id: 'a', story: { ...c('x'), sha256: 'nope' }, clear: c('y') }] } })).toBe('clear')
  })
  it('pickClip 처음 듣기는 story 없으면 clear', () => {
    expect(pickClip({ clear: c('only') } as never, 'first_listen')?.url).toBe(c('only').url)
  })
})
