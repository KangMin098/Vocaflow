// apps/web/src/lib/play-content/narration-preview.ts
//
// 어드민 낭독 재생 미리보기(재료 확인용)의 순수 도움 — 연출표 문장마다 두 벌 클립이 있는지 정한다.
// 지금 있는 소리는 §17 확인 묶음(How Do You Sleep?, scripts/kids/voice/checks/20261215)뿐이다. 나머지는 「없음」.

import type { NarrationDirection, NarrationSet } from './narration'

export const DEMO_BOOK_ID = '5139e2e2-c6b4-4c13-9faf-c56d893f7acb'
export const DEMO_CLIP_NAME = /^(story|clear)-p\d{2}s\d{1,2}\.wav$/

export interface PreviewSentence {
  id: string
  page: number
  text: string
  speaker: string
  speakerLabel: string
  voice: string
  style?: string
  refrainOf?: string
  clips: Record<NarrationSet, string | null>
}

/** 문장마다 두 벌 클립 주소(없으면 null). available = 그 책에 실제 있는 파일 이름 집합. */
export function previewSentences(d: NarrationDirection, available: ReadonlySet<string>, clipUrl: (name: string) => string): PreviewSentence[] {
  return d.sentences.map((s) => {
    const src = s.refrain_of ?? s.id
    const ch = d.characters.find((c) => c.id === s.speaker)
    const pick = (set: NarrationSet) => { const f = `${set}-${src}.wav`; return available.has(f) ? clipUrl(f) : null }
    return {
      id: s.id, page: s.page, text: s.text, speaker: s.speaker,
      speakerLabel: ch ? `${ch.name}` : '낭독자', voice: ch?.voice ?? 'Sulafat',
      ...(s.style ? { style: s.style } : {}), ...(s.refrain_of ? { refrainOf: s.refrain_of } : {}),
      clips: { story: pick('story'), clear: pick('clear') },
    }
  })
}

/** 이어 듣기 순서 — 그 벌의 클립이 있는 문장만, from 문장부터. */
export function playQueue(list: PreviewSentence[], set: NarrationSet, fromId?: string): string[] {
  const start = fromId ? Math.max(0, list.findIndex((s) => s.id === fromId)) : 0
  return list.slice(start).filter((s) => s.clips[set]).map((s) => s.id)
}

export const coverage = (list: PreviewSentence[]) => ({
  sentences: list.length,
  story: list.filter((s) => s.clips.story).length,
  clear: list.filter((s) => s.clips.clear).length,
})
