// apps/web/src/lib/play-content/flat-art.ts
/**
 * 표시 전용 원화 대응표 — 평면 벡터로 다시 그린 그림이 있으면 그쪽을 보인다.
 * 콘텐츠 묶음·해시·DB 의 src 는 바꾸지 않는다(PLAY_ART_UNIFICATION §3). 칸 순서·비율은 원본과 같다.
 */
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

export function flatArt(src: string): string {
  return FLAT_ART[src] ?? src
}
