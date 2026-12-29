// apps/web/src/lib/play-content/guide-line.ts
// 59차 안내 자리(사용자 12-28 19:15 · 설계 규칙: 아이 화면에 한국어 없음 · 한국어 소리 만들지 않음).
// 활동 안내 자리(instructionAudio · guide-*.wav)는 한국어 녹음을 틀지 않는다. 그 자리는
//   1) 글 없는 시범(PipDemoLayer — 핍의 손이 먼저 해 보인다) +
//   2) cedar 영어 한마디(≤6 낱말) — 콘텐츠가 클립을 보내면 voice-openai-guide.json 의 swap(앱 경로 → 클립 id)에 넣는다.
// 클립이 오기 전에는 조용하고, 파일 문턱(media-gate)도 안내 소리를 세지 않는다 — 막지 않는다.
// 발행된 섬 1 코스의 활동 · 답 · 차례는 그대로다(경로 문자열도 그대로 두고 소리 층만 바꾼다).
import guideIndex from './voice-openai-guide.json'

export interface GuideLineIndex {
  revision: string
  base: string
  /** 안내 앱 경로 → cedar 클립 id(콘텐츠가 보내면 채운다). */
  swap: Record<string, string>
  seconds: Record<string, number>
  /** 안내 앱 경로 → 활동 종류 · 녹음할 영어 한마디(게시판 §97 목록). */
  lines: Record<string, { kind: string; en: string }>
}

export const GUIDE_LINES = guideIndex as unknown as GuideLineIndex

/** 이름이 guide-*.wav 인 소리 — 활동 · 확인의 한국어 안내 녹음. */
export const isGuideAudioPath = (asset: string): boolean => /\/guide-[^/]+\.(wav|mp3|m4a|ogg)$/i.test(asset)

/** 안내 자리의 영어 한마디 클립 주소. 아직 없으면 null(조용한 자리) — 한국어 녹음으로 돌아가지 않는다. */
export function guideLineSrc(path: string | undefined, index: GuideLineIndex = GUIDE_LINES): string | null {
  const clip = path ? index.swap[path] : undefined
  return clip ? `${index.base}${clip}.wav` : null
}

/** 그 자리에 들어올 영어 한마디 글(없으면 null). */
export function guideLineText(path: string, index: GuideLineIndex = GUIDE_LINES): string | null {
  return index.lines[path]?.en ?? null
}
