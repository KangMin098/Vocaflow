// apps/web/src/lib/play-content/flat-art.ts
/**
 * 표시 전용 원화 대응표 — 평면 벡터로 다시 그린 그림이 있으면 그쪽을 보인다.
 * 콘텐츠 묶음·해시·DB 의 src 는 바꾸지 않는다(PLAY_ART_UNIFICATION §3). 칸 순서·비율은 원본과 같다.
 */
import wordAnime from './word-anime.generated.json'

const FLAT_ART: Readonly<Record<string, string>> = {
  '/kids/media/curriculum/objects.webp': '/kids/media/curriculum/objects.svg',
  '/kids/media/expansion/words-1.webp': '/kids/media/expansion/words-1.svg',
  '/kids/media/expansion/words-2.webp': '/kids/media/expansion/words-2.svg',
  '/kids/media/expansion/words-3.webp': '/kids/media/expansion/words-3.svg',
  '/kids/media/expansion/story-picnic.webp': '/kids/media/expansion/story-picnic.svg',
  '/kids/media/expansion/story-snack-v1.webp': '/kids/media/expansion/story-snack-v1.svg',
  '/kids/media/sun-moon/story.png': '/kids/media/sun-moon/story.svg',
  '/kids/media/curriculum/things.webp': '/kids/media/curriculum/things.svg',
  '/kids/media/curriculum/colors.webp': '/kids/media/curriculum/colors.svg',
  '/kids/media/curriculum/numbers.webp': '/kids/media/curriculum/numbers.svg',
  '/kids/media/curriculum/animals.webp': '/kids/media/curriculum/animals.svg',
}

/** 64차 4B: 낱말 그림 애니 결(옛 주소 → 새 주소 503장 · red 는 옛 그림). PLAY_FRIENDS === '1' 일 때만 켠다 — 서버는 환경값, 아이 화면은 setWordAnime. 표에 없으면 옛 그림 */
const WORD_ANIME = (wordAnime as { map: Record<string, string> }).map
let wordAnimeOn = typeof window === 'undefined' && typeof process !== 'undefined' && process.env?.PLAY_FRIENDS === '1'
export function setWordAnime(on: boolean): void { wordAnimeOn = on }
export const wordAnimeEnabled = (): boolean => wordAnimeOn
/** 켜져 있고 새 그림이 있으면 새 주소, 아니면 그대로 */
export function wordAnimeArt(src: string, on: boolean = wordAnimeOn, table: Readonly<Record<string, string>> = WORD_ANIME): string {
  return (on && table[src]) || src
}

export function flatArt(src: string): string {
  return FLAT_ART[src] ?? wordAnimeArt(src)
}
