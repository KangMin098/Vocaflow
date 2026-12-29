// apps/web/src/lib/play-device/speech.ts
// 따라 말하기 「알아듣기」: 아이가 말한 낱말을 기기 안에서만 알아듣는다.
// 웹(브라우저)은 쓰지 않는다 — 브라우저 음성인식은 소리를 회사 서버로 보내기 때문이다. 패드 앱만 기기 안 인식기를 꽂는다.
// 채점이 아니다: 맞으면 반짝임·별 소리, 못 알아들으면 「한 번 더 들어 볼까?」. 숙달·정답 기록에 넣지 않는다.

import { normalizeQuotes } from '../play-content/word-tokens'

export interface SpeechDriver {
  available: () => Promise<boolean>
  /** 한 번 듣고, 알아들은 후보(가능성 높은 순)를 돌려준다. 아무 말도 없으면 빈 배열. */
  listen: (language: string) => Promise<string[]>
  stop: () => Promise<void>
}

let driver: SpeechDriver | null = null
export function configureSpeech(next: SpeechDriver | null): void { driver = next }
export function speechDriver(): SpeechDriver | null { return driver }

// 겉 꼴 대조 — 굽은 따옴표를 곧은 ' 로 먼저(don’t 목표와 인식기의 don't 가 같게).
const clean = (text: string) => normalizeQuotes(text).toLowerCase().normalize('NFKD').replace(/[^a-z' ]/g, ' ').replace(/\s+/g, ' ').trim()

function editDistance(a: string, b: string): number {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    let previous = row[0]; row[0] = i
    for (let j = 1; j <= b.length; j++) {
      const kept = row[j]
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, previous + (a[i - 1] === b[j - 1] ? 0 : 1))
      previous = kept
    }
  }
  return row[b.length]
}

/**
 * 관대한 판정: 후보 문장 안에 목표 낱말이 있거나, 긴 낱말(4자 이상)은 한 글자 차이까지 받는다.
 * 어린이 발음·인식기 오차를 아이 탓으로 돌리지 않기 위해서다.
 */
export function heardTarget(target: string, candidates: readonly string[]): boolean {
  const goal = clean(target)
  if (!goal) return false
  return candidates.some(candidate => {
    const said = clean(candidate)
    if (!said) return false
    if (said === goal || ` ${said} `.includes(` ${goal} `)) return true
    if (goal.includes(' ')) return false
    return goal.length >= 4 && said.split(' ').some(word => editDistance(word, goal) <= 1)
  })
}
