// apps/web/src/lib/play-content/guide-cue.ts
// 핍의 안내 말(PLAY_METHOD_ALIGNMENT_DESIGN §3.7): 활동을 열 때 한국어 설명을 자동으로 틀지 않는다.
// 영어 한마디 녹음이 생기면 그것을, 아직 없으면 「그 활동이 들려줄 영어 소리 자체」(목표 낱말·글자)를 먼저 들려준다.
// 영어 소리가 정답을 알려 주는 활동(읽기·쓰기·혼자 읽기)과 한 번만 들어야 하는 이야기는 조용히 연다.
// 59차(12-28): 기존 한국어 안내 녹음은 귀 단추에서도 틀지 않는다 — 안내 자리는 시범 + 영어 한마디(guide-line).

import type { KidsActivity } from '@/components/kids/contracts'
import { guideClipSrc } from './voice'
import { guideLineSrc } from './guide-line'

type Kind = KidsActivity['kind']

/** 영어 한마디(화면·녹음용 en, 스크린리더용 ko). id 는 녹음 색인 키 `cue/<id>` 다. */
export const GUIDE_CUES = {
  'listen-tap': { en: 'Listen and tap.', ko: '듣고 눌러요.' },
  'listen-move': { en: 'Listen and move it.', ko: '듣고 옮겨요.' },
  'listen-order': { en: 'Listen. Tap in order.', ko: '듣고 차례대로 눌러요.' },
  listen: { en: 'Listen.', ko: '들어요.' },
  trace: { en: 'Trace it.', ko: '따라 그려요.' },
  'first-sound': { en: 'First sound?', ko: '첫소리를 골라요.' },
  'last-sound': { en: 'Last sound?', ko: '끝소리를 골라요.' },
  'small-letter': { en: 'Find the small letter.', ko: '작은 글자를 찾아요.' },
  'say-with-me': { en: 'Say it with me.', ko: '같이 말해요.' },
  'your-turn': { en: 'Your turn. Say it.', ko: '혼자 말해요.' },
  'lets-read': { en: "Let's read.", ko: '같이 읽어요.' },
  'read-it': { en: 'Read it.', ko: '혼자 읽어요.' },
  'read-tap': { en: 'Read and tap.', ko: '읽고 눌러요.' },
  'make-word': { en: 'Make the word.', ko: '낱말을 만들어요.' },
  'make-sentence': { en: 'Make the sentence.', ko: '문장을 만들어요.' },
  'in-order': { en: 'Put them in order.', ko: '차례대로 놓아요.' },
  'pop-word': { en: 'Pop the word.', ko: '낱말 방울을 터뜨려요.' },
  sort: { en: 'Sort them.', ko: '나눠 담아요.' },
  different: { en: 'Which one is different?', ko: '다른 하나를 골라요.' },
  rhyme: { en: 'Find the rhyme.', ko: '끝소리가 같은 낱말을 찾아요.' },
  'same-different': { en: 'Same or different?', ko: '같은지 다른지 골라요.' },
  'tap-listen': { en: 'Tap and listen.', ko: '눌러서 들어요.' },
  color: { en: 'Color it.', ko: '색칠해요.' },
  'well-done': { en: 'Well done!', ko: '잘했어요!' },
  'try-again': { en: 'Try again.', ko: '다시 해 봐요.' },
  'see-you': { en: 'All done for today. See you tomorrow!', ko: '오늘은 여기까지. 내일 또 만나요!' },
} as const satisfies Record<string, { en: string; ko: string }>

export type GuideCueId = keyof typeof GUIDE_CUES

/** 활동 종류마다 영어 한마디 하나. 모든 종류가 빠짐없이 있어야 한다(타입이 지킨다). */
export const CUE_OF_KIND: Record<Kind, GuideCueId> = {
  listen: 'listen-tap', 'listen-find': 'listen-tap', 'word-find': 'listen-tap', 'word-bingo': 'listen-tap', 'picture-match': 'listen-tap',
  'listen-move': 'listen-move', 'listen-order': 'listen-order', 'listen-story': 'listen', 'listen-color': 'color',
  trace: 'trace', initial: 'first-sound', final: 'last-sound', 'case-match': 'small-letter',
  repeat: 'say-with-me', chant: 'say-with-me', 'say-picture': 'your-turn', 'say-frame': 'your-turn',
  book: 'lets-read', 'read-alone': 'read-it', 'read-pick': 'read-tap', 'read-match': 'read-tap', 'sentence-picture': 'read-tap', 'sentence-blank': 'read-tap',
  'missing-letter': 'make-word', 'letter-tiles': 'make-word', 'spell-pick': 'make-word', 'write-picture': 'make-word', 'word-change': 'make-word',
  'write-frame': 'make-sentence', 'sentence-build': 'make-sentence', 'scene-order': 'in-order', 'sight-pop': 'pop-word', 'word-sort': 'sort',
  'odd-one-out': 'different', 'rhyme-match': 'rhyme', 'sound-compare': 'same-different', 'picture-card': 'tap-listen',
}

export function guideCueOf(kind: Kind): { id: GuideCueId; en: string; ko: string } {
  const id = CUE_OF_KIND[kind]
  return { id, ...GUIDE_CUES[id] }
}

/** 녹음 색인에서 영어 한마디 클립 찾기. 기본은 voice-g1 의 guide 색인(`cue/<id>`). */
export type CueClipLookup = (id: string) => string | null
const defaultLookup: CueClipLookup = id => guideClipSrc(id)

/**
 * 영어 목표 소리가 곧 과제의 물음인 활동만 — 들려줘도 정답을 알려 주지 않는다.
 * 읽기(read-*)·철자(missing-letter 등)·혼자 말하기(say-*)는 소리가 답이거나 모범이 되므로 넣지 않는다.
 */
function modelClipOf(activity: KidsActivity): string | null {
  switch (activity.kind) {
    case 'listen': case 'listen-find': case 'listen-move': case 'word-find':
    case 'initial': case 'final': case 'repeat': case 'rhyme-match':
      return activity.target.audio || null
    case 'trace': case 'case-match':
      return activity.letterAudio || null
    default:
      return null
  }
}

/**
 * 활동을 열 때 자동으로 틀 소리. 한국어 안내(instructionAudio)는 절대 고르지 않는다.
 * 1) 영어 한마디 녹음이 있으면 그것 2) 없으면 활동의 영어 목표 소리 3) 그것도 아니면 null(조용히 연다).
 */
export function startCueSrc(activity: KidsActivity, lookup: CueClipLookup = defaultLookup): string | null {
  return lookup(`cue/${CUE_OF_KIND[activity.kind]}`) ?? modelClipOf(activity)
}

/**
 * 귀 단추(아이가 직접 누른 다시 듣기)는 아래 replayCueSrc — 59차부터 한국어 안내 녹음을 틀지 않는다.
 */
/**
 * 활동이 아닌 자리(평가 시작·끝, 공간 열기)의 자동 재생. 영어 한마디 녹음이 있을 때만 그것, 없으면 null(조용히).
 * 그 자리의 한국어 녹음은 귀 단추에만 남긴다.
 */
export function autoCueSrc(id: GuideCueId, lookup: CueClipLookup = defaultLookup): string | null {
  return lookup(`cue/${id}`)
}

/** 59차: 한국어 안내 녹음으로 돌아가지 않는다 — 영어 한마디(종류 cue → 그 안내 자리의 cedar 한마디), 없으면 null(조용히 · 시범이 대신한다). */
export function replayCueSrc(activity: KidsActivity, lookup: CueClipLookup = defaultLookup): string | null {
  return lookup(`cue/${CUE_OF_KIND[activity.kind]}`) ?? guideLineSrc(activity.instructionAudio)
}
