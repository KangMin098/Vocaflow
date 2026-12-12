// apps/web/src/lib/play-content/daily.ts

const KEY = 'everyen-play-today'

/** 그 기기의 현지 날짜 열쇠(시각은 밖에서 넣는다). */
export function dayKey(now: number): string {
  const date = new Date(now)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

/** 오늘 끝낸 놀이 판 수를 하나 올리고 돌려준다(이 기기만 — 학습 기록·순위가 아니다). 날이 바뀌면 1부터. */
export function countToday(now: number): number {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as { day?: string; count?: number } | null
    const count = saved?.day === dayKey(now) && typeof saved.count === 'number' && saved.count >= 0 ? saved.count + 1 : 1
    localStorage.setItem(KEY, JSON.stringify({ day: dayKey(now), count }))
    return count
  } catch { return 1 }
}
