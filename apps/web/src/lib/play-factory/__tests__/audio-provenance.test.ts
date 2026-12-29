// apps/web/src/lib/play-factory/__tests__/audio-provenance.test.ts
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { audioSourceOf, checkProductionAudio, collectAudioAssets, isProductionNodeEnv, productionApprovalAudioError, productionAudioReadable } from '../audio-provenance'
import { voiceForEnv } from '@/lib/play-content/voice'
import voiceWords from '@/lib/play-content/voice-g1-words.json'
// eslint-disable-next-line no-restricted-imports -- 운영 소리 검사 스크립트(scripts/play/rights) 자체를 시험한다 · 앱 코드는 부르지 않는다
// 스크립트는 .mts — 타입 검사(tsconfig)가 .mts 경로를 받지 않아 문자열로 불러온다(vitest 는 그대로 읽는다)
const CHECK_SCRIPT: string = '../../../../../../scripts/play/rights/production-audio-check.mts'
const { main: checkMain } = (await import(/* @vite-ignore */ CHECK_SCRIPT)) as { main: (argv: string[], log?: (s: string) => void) => number }

const H = 'a'.repeat(64)
const STORAGE = 'https://x.supabase.co/storage/v1/object/public/play-book-audio/B/clear/' + H + '.wav'
const geminiClip = { url: STORAGE, sha256: H, seconds: 1.2, model: 'gemini-3.8-flash-tts', voice: 'Sulafat', style: 'S', made_at: '2026-12-16' }

/** 낭독 두 벌 꾸러미(판 2 꼴) — release 를 바꿔 쓴다. */
const narratedBundle = (release?: 'dev' | 'prod', clip: Record<string, unknown> = geminiClip) => ({
  ...(release ? { release } : {}),
  narration_v2: { schema: 'vocaflow/play-narration@2', direction: { sentences: [{ id: 'p01s1' }] }, sentences: [{ id: 'p01s1', page: 1, text: 'Hi.', speaker: 'narrator', clear: clip }] },
})

describe('audioSourceOf — 출처 하나로 정하기', () => {
  it('경로 규칙표: voice-g1 · narr · 낭독 버킷 · 보는 이야기 영상 = gemini_tts', () => {
    expect(audioSourceOf('/kids/media/voice-g1/word/able.wav')).toBe('gemini_tts')
    expect(audioSourceOf('/kids/media/narr/b1/p01s1-clear.wav')).toBe('gemini_tts')
    expect(audioSourceOf(STORAGE)).toBe('gemini_tts')
    expect(audioSourceOf('https://x.supabase.co/storage/v1/object/public/play-story-anim/v1/i-run.mp4')).toBe('gemini_tts')
    expect(audioSourceOf('art-src/game/story-anim/i-run-and-i-sit-2d-v2.mp4')).toBe('gemini_tts')
  })
  it('경로 규칙표: SAPI 스크립트 자리 = sapi · 안내 소리 guide-*.wav = sapi', () => {
    expect(audioSourceOf('/kids/media/curriculum/apple.wav')).toBe('sapi')
    expect(audioSourceOf('/kids/media/letter-island/words/sun.wav')).toBe('sapi')
    expect(audioSourceOf('/kids/media/chants/sun-moon.mp3')).toBe('sapi')
    expect(audioSourceOf('/kids/media/phonics-island/guide-i3-open.wav')).toBe('sapi')
  })
  it('규칙표에 없는 자리 = unknown', () => {
    expect(audioSourceOf('/kids/media/phonics-island/check-i3-l11-u1-1.wav')).toBe('unknown')
    expect(audioSourceOf('https://cdn.example.com/a.mp3')).toBe('unknown')
  })
  it('클립 객체: model · voice 가 Gemini 면 Gemini, Microsoft 음성이면 sapi, 명시 칸은 그 밖을 정한다', () => {
    expect(audioSourceOf({ url: 'https://cdn.example.com/a.wav', model: 'gemini-3.8-flash-tts' })).toBe('gemini_tts')
    expect(audioSourceOf({ url: 'https://cdn.example.com/a.wav', voice: 'Puck' })).toBe('gemini_tts')
    expect(audioSourceOf({ url: 'https://cdn.example.com/a.wav', voice: 'Microsoft Zira Desktop' })).toBe('sapi')
    expect(audioSourceOf({ url: 'https://cdn.example.com/a.wav', audio_source: 'human' })).toBe('human')
    expect(audioSourceOf({ url: 'https://cdn.example.com/a.wav', source: 'licensed' })).toBe('licensed')
  })
  it('명시 칸으로 Gemini 소리를 풀 수 없다(어느 신호든 Gemini 면 Gemini)', () => {
    expect(audioSourceOf({ ...geminiClip, url: 'https://cdn.example.com/a.wav', audio_source: 'human' })).toBe('gemini_tts')
    expect(audioSourceOf({ url: '/kids/media/voice-g1/word/a.wav', audio_source: 'licensed' })).toBe('gemini_tts')
  })
})

describe('collectAudioAssets — 아무 꼴 JSON 걷기', () => {
  it('조상 provider 가 Gemini 면 아래 클립도 Gemini · swap 키(원래 녹음)는 경로대로', () => {
    const index = { provider: 'Google Gemini TTS (AI Studio API)', swap: { '/kids/media/curriculum/apple.wav': '/kids/media/voice-g1/swap/apple.wav' }, guide: { 'b1-open': 'https://cdn.example.com/g.wav' } }
    const got = collectAudioAssets(index).map((a) => [a.url, a.source])
    expect(got).toEqual([
      ['/kids/media/curriculum/apple.wav', 'sapi'],
      ['/kids/media/voice-g1/swap/apple.wav', 'gemini_tts'],
      ['https://cdn.example.com/g.wav', 'gemini_tts'],
    ])
  })
  it('조상 bucket 이 Gemini 버킷이면 객체 이름만 적은 영상도 Gemini(영상 intake 꼴)', () => {
    const intake = { bucket: 'play-story-anim', stories: [{ release: 'dev', object: 'v1/a.mp4', file: 'a.mp4' }] }
    expect(collectAudioAssets(intake).map((a) => a.source)).toEqual(['gemini_tts', 'gemini_tts'])
    expect(checkProductionAudio(intake, 'prod').ok).toBe(false)
  })
  it('책 source 칸(manual)이나 그림 파일은 소리로 보지 않는다', () => {
    expect(collectAudioAssets({ source: 'manual', pages: [{ image: '/kids/p1.webp' }] })).toEqual([])
  })
  it('실제 낱말 색인 voice-g1-words.json 은 모두 gemini_tts', () => {
    const assets = collectAudioAssets(voiceWords)
    expect(assets.length).toBeGreaterThan(0)
    expect(new Set(assets.map((a) => a.source))).toEqual(new Set(['gemini_tts']))
  })
})

describe('checkProductionAudio — 운영 소리 관문', () => {
  it('개발 꾸러미(release dev)는 Gemini 소리가 있어도 통과(개발은 그대로 쓴다)', () => {
    const r = checkProductionAudio(narratedBundle('dev'))
    expect(r).toMatchObject({ ok: true, skipped: 'dev', offenders: [] })
  })
  it('운영 꾸러미(release prod · 칸 없음)의 Gemini 낭독은 막힌다', () => {
    for (const b of [narratedBundle('prod'), narratedBundle()]) {
      const r = checkProductionAudio(b)
      expect(r.ok).toBe(false)
      expect(r.offenders.map((o) => o.source)).toEqual(['gemini_tts'])
      expect(r.reasons[0]).toMatch(/^prod\.audio\.gemini_tts: .*18세 미만/)
    }
  })
  it('운영 꾸러미의 출처 모름 소리도 막힌다(fail closed)', () => {
    const r = checkProductionAudio(narratedBundle('prod', { url: 'https://cdn.example.com/a.wav', sha256: H, seconds: 1 }))
    expect(r.ok).toBe(false)
    expect(r.offenders.map((o) => o.source)).toEqual(['unknown'])
    expect(r.reasons[0]).toMatch(/^prod\.audio\.unknown_source/)
  })
  it('운영 꾸러미(publish)는 openai_tts · human · licensed 만 받는다 — sapi 도 막힌다(58차 소리 길 결정)', () => {
    expect(checkProductionAudio(narratedBundle('prod', { url: 'https://cdn.example.com/a.wav', sha256: H, seconds: 1, audio_source: 'human' }))).toMatchObject({ ok: true, offenders: [], warnings: [] })
    expect(checkProductionAudio({ items: [{ url: 'https://cdn.example.com/b.wav', audio_source: 'licensed' }] }).ok).toBe(true)
    expect(checkProductionAudio({ items: ['https://x.supabase.co/storage/v1/object/public/play-book-audio/openai/cedar/p01.wav'] }).ok).toBe(true)
    const sapi = checkProductionAudio({ items: ['/kids/media/curriculum/apple.wav'] })
    expect(sapi.ok).toBe(false)
    expect(sapi.reasons[0]).toMatch(/^prod\.audio\.sapi/)
  })
  it('운영 읽기 길(read)은 이미 발행된 섬 1 원래 녹음(sapi)을 막지 않고 경고만 — Gemini · 모름은 막는다', () => {
    const sapi = checkProductionAudio({ items: ['/kids/media/curriculum/apple.wav'] }, 'prod', 'read')
    expect(sapi.ok).toBe(true)
    expect(sapi.warnings.map((w) => w.source)).toEqual(['sapi'])
    expect(checkProductionAudio(narratedBundle(), 'prod', 'read').ok).toBe(false)
    expect(productionAudioReadable({ items: ['/kids/media/curriculum/apple.wav'] }, 'production')).toBe(true)
  })
  it('openai_tts 알아보기 — 버킷 openai/ 자리 · provider · model, 음성 이름만으로는 아니다 · Gemini 는 여전히 이긴다', () => {
    expect(audioSourceOf('https://x.supabase.co/storage/v1/object/public/play-book-audio/openai/cedar/p01.wav')).toBe('openai_tts')
    expect(audioSourceOf('https://x.supabase.co/storage/v1/object/public/play-book-audio/b1/p01.wav')).toBe('gemini_tts')
    expect(audioSourceOf({ url: 'https://cdn.example.com/a.wav', provider: 'openai', voice: 'cedar' })).toBe('openai_tts')
    expect(audioSourceOf({ url: 'https://cdn.example.com/a.wav', model: 'gpt-4o-mini-tts' })).toBe('openai_tts')
    expect(audioSourceOf({ url: 'https://cdn.example.com/a.wav', model: 'tts-1-hd' })).toBe('openai_tts')
    expect(audioSourceOf({ url: 'https://cdn.example.com/a.wav', voice: 'cedar' })).toBe('unknown')
    expect(audioSourceOf({ url: 'https://cdn.example.com/a.wav', provider: 'openai', bucket: 'play-book-audio' })).toBe('openai_tts')
    expect(audioSourceOf({ url: 'https://cdn.example.com/a.wav', provider: 'openai', model: 'gemini-3.8-flash-tts' })).toBe('gemini_tts')
    expect(audioSourceOf({ url: 'https://cdn.example.com/a.wav', audio_source: 'openai_tts' })).toBe('openai_tts')
  })
  it('release 인자가 elements.release 보다 앞선다(채널 manifest 용)', () => {
    expect(checkProductionAudio(narratedBundle('dev'), 'prod').ok).toBe(false)
    expect(checkProductionAudio(narratedBundle('prod'), 'dev').ok).toBe(true)
  })
  it('운영 승인 거절 문구 — 운영 꾸러미면 문구, 개발 · 깨끗한 꾸러미면 null', () => {
    expect(productionApprovalAudioError(narratedBundle())).toMatch(/운영 소리 관문을 통과하지 못해 승인할 수 없습니다/)
    expect(productionApprovalAudioError(narratedBundle('dev'))).toBeNull()
    expect(productionApprovalAudioError({ release: 'prod', pages: [] })).toBeNull()
  })
})

describe('운영 읽기 길 · voice 색인', () => {
  it('환경: development · test 만 개발, 나머지(production · 빈 값)는 운영', () => {
    expect([isProductionNodeEnv('development'), isProductionNodeEnv('test'), isProductionNodeEnv('production'), isProductionNodeEnv(undefined)]).toEqual([false, false, true, true])
  })
  it('운영 환경은 Gemini 꾸러미를 읽히지 않고 개발 · 시험 환경은 그대로', () => {
    expect(productionAudioReadable(narratedBundle(), 'production')).toBe(false)
    expect(productionAudioReadable(narratedBundle(), 'development')).toBe(true)
    expect(productionAudioReadable(narratedBundle(), 'test')).toBe(true)
    expect(productionAudioReadable({ pages: [] }, 'production')).toBe(true)
  })
  it('voiceForEnv — 운영은 Gemini 색인을 비우고(원래 녹음 · 글자로) 개발은 그대로', () => {
    const v = { revision: 'voice-g1', swap: { '/kids/media/curriculum/a.wav': '/kids/media/voice-g1/swap/a.wav' }, cheers: { finish: ['/kids/media/voice-g1/cheer/a.wav'] }, word: { 'word/a': '/kids/media/voice-g1/word/a.wav' } }
    expect(voiceForEnv(v, 'development')).toBe(v)
    expect(voiceForEnv(v, 'production')).toEqual({ revision: 'voice-g1', swap: {}, cheers: {} })
  })
})

describe('scripts/play/rights/production-audio-check.mts', () => {
  it('운영 manifest 에 Gemini 가 있으면 1, --release dev 면 0, 깨끗하면 0', () => {
    const dir = mkdtempSync(join(tmpdir(), 'prod-audio-'))
    try {
      const bad = join(dir, 'bad.json'), good = join(dir, 'good.json')
      writeFileSync(bad, JSON.stringify(narratedBundle()))
      writeFileSync(good, JSON.stringify({ courses: [{ audio: 'https://x.supabase.co/storage/v1/object/public/play-book-audio/openai/cedar/apple.wav' }] }))
      const lines: string[] = []
      expect(checkMain([bad], (s) => lines.push(s))).toBe(1)
      expect(lines[0]).toMatch(/^막힘 .*gemini_tts/)
      expect(checkMain([bad, '--release', 'dev'], () => {})).toBe(0)
      expect(checkMain([good], () => {})).toBe(0)
      expect(checkMain([], () => {})).toBe(64)
    } finally { rmSync(dir, { recursive: true, force: true }) }
  })
})
