// apps/web/src/app/kids/_data/shuffle-since-server.ts
// 「섞기 전」 기준 시각을 서버 환경값에서 읽는다(lib/play-content/pre-shuffle.ts). 없으면 null — 아무것도 빼지 않는다.
import 'server-only'
import { CHOICE_SHUFFLE_SINCE_ENV, parseShuffleSince } from '@/lib/play-content/pre-shuffle'

export function choiceShuffleSince(): Date | null {
  return parseShuffleSince(process.env[CHOICE_SHUFFLE_SINCE_ENV])
}
