// apps/web/src/lib/learner/today-blocks.ts
//
// 처방 5블록 → 화면이 쓰는 형태로 접는 순수 모듈. JSX 없음.
//
// 왜 뽑았나: /hub 과 재설계 랩이 같은 블록 구성을 각자 갖고 있으면 반드시 어긋난다.
// (이 프로젝트가 이름·라벨에서 이미 겪은 계열의 결함 — apps/web/CLAUDE.md 참조.)
// 랩(hub-lab)도 이 모듈을 import 한다 — 후보를 비교할 때 블록 구성이 본 화면과 같아야 한다.

import {
  BookOpenText,
  ClipboardCheck,
  Headphones,
  ListOrdered,
  RotateCcw,
  type LucideIcon,
} from 'lucide-react'

import { causeHeadline, type CauseFocus, type DcpErrorCause } from './dcp'
import { PRESCRIPTION_BLOCK_NAME } from './prescription-blocks'
import type { TodayPrescription } from './prescription-actions'

export type TodayBlockKey = 'review' | 'listen' | 'read' | 'syntax' | 'check'

export interface TodayBlock {
  key: TodayBlockKey
  icon: LucideIcon
  /** 표시 이름 — prescription-blocks 레지스트리에서 온다(화면에서 짓지 않는다) */
  name: string
  /** 지금 할 일로 승격됐을 때 쓰는 문장 — 명사가 아니라 "무엇을 왜" */
  headline: string
  minutes: number
  href: string
  /**
   * article 후보로 진입하는 블록. article 은 URL 직결이 불가하고 startArticleLearning 이
   * texts 행으로 변환한 뒤에야 /text/[id] 가 생긴다(PrescriptionArticleLaunch 와 같은 계약).
   */
  articleId?: string
  done: boolean
  locked: boolean
}

/**
 * 블록 → 완료로 인정하는 활동 모듈 id.
 *
 * ⚠️ **값은 DB enum 실측치다** (`learning_records.module` · `daily_activity.by_module`).
 * 이전 코드는 듣기 블록을 `'echomatch'` 로 판정했는데 enum 에 있는 값은 `'echo'` 다
 * (2026-08-15 pg_enum 실측 — `echomatch` 는 아예 없다). 그래서 **듣기 블록은 무엇을 해도
 * 완료가 되지 않았다.** 단위 테스트도 같은 오타를 그대로 썼기 때문에 통과하고 있었다.
 * 이 표를 고칠 때는 반드시 enum 을 다시 확인할 것 — 화면은 멀쩡히 뜨고 판정만 조용히 죽는다.
 */
export const BLOCK_MODULES: Record<TodayBlockKey, readonly string[]> = {
  review: ['flashcard', 'wordvault', 'pairflip', 'spellforge', 'wordblitz'],
  listen: ['echo'],
  read: ['textviewer', 'workspace'],
  // ⚠️ 비어 있는 것이 맞다. DCP(구문 연습)는 `learning_records`/`daily_activity` 가 아니라
  // `csat_item_attempts` 에 남는다(`grade_dcp_item` 이 직접 INSERT). 그래서 완료 신호를
  // 이 표가 아니라 `buildTodayBlocks` 의 `dcpDoneToday` 인자로 따로 받는다 —
  // 여기에 `'dcp'` 같은 가짜 키를 넣으면 "값은 전부 enum 실측치" 라는 이 표의 계약이 깨진다.
  syntax: [],
  check: ['scriptquiz'],
}

/** KST 오늘 00:00 (UTC ms) — 활동이 "오늘" 것인지 판정한다. */
export function kstTodayStartMs(): number {
  const KST = 9 * 3_600_000
  return Math.floor((Date.now() + KST) / 86_400_000) * 86_400_000 - KST
}

/** 읽기 블록 진입 경로 — 후보 1순위 도서. 후보가 없거나 article 이면 서재(article 은 버튼이 처리). */
function readHref(p: TodayPrescription): string {
  const first = p.input.candidates[0]
  return first?.kind === 'book' ? `/library/books/${first.id}` : '/library/books'
}

function readArticleId(p: TodayPrescription): string | undefined {
  const first = p.input.candidates[0]
  return first?.kind === 'article' ? first.id : undefined
}

/**
 * 처방 + 오늘 손댄 모듈 → 5블록.
 *
 * 완료 판정을 상수로 두지 않는 이유: 처방에는 완료 상태가 없다. 활동 기록에서 읽지 않으면
 * 이 화면은 다시 "누구에게나 같은 숫자" 가 된다(현행 허브들이 그랬다).
 */
export function buildTodayBlocks(
  p: TodayPrescription,
  touchedToday: ReadonlySet<string>,
  /**
   * `daily_activity.by_module` 에 안 남는 블록들의 완료 신호.
   *
   * 저장 위치가 저마다 다르기 때문이다(위 `BLOCK_MODULES` 주석). 기본값 false 는
   * "모름" 이 아니라 "안 했음" 이다 — 호출부가 안 넘기면 완료로 올리지 않는다.
   *
   * ⚠️ `read` · `check` 는 **완료가 구조적으로 불가능했다.** `BLOCK_MODULES` 가 가리키는
   *    `textviewer`·`workspace`·`scriptquiz` 를 `learning_records` 에 쓰는 코드가 저장소에
   *    없다(실측 2026-09-05: `by_module` 관측 키 21종에 셋 다 없음). 그래서 링 분모 5 중
   *    도달 가능한 최대가 3이었고, 더 나쁘게는 `pickNow()` 가 **읽기에서 영구히 멈췄다** —
   *    지문을 읽고 돌아와도 여전히 "읽기" 라 구문·검증은 차례가 오지 않았다.
   *    증거는 다른 표에 있다: 읽기 `reading_sessions`(256행) · 검증 `scores`(23행).
   */
  doneSignals: { dcp?: boolean; read?: boolean; check?: boolean; listen?: boolean } = {},
): TodayBlock[] {
  const {
    dcp: dcpDoneToday = false,
    read: readDoneToday = false,
    check: checkDoneToday = false,
    listen: listenDoneToday = false,
  } = doneSignals
  const touched = (key: TodayBlockKey) => BLOCK_MODULES[key].some((m) => touchedToday.has(m))
  // 구문 연습에서 반복된 오답 원인 — 그 원인을 다루는 블록의 문장만 바꾼다(구성 · 순서 · 분량 · 완료 판정은 그대로)
  const focus = p.causeFocus ? causeHeadline(p.causeFocus) : null

  return [
    {
      key: 'review',
      icon: RotateCcw,
      name: PRESCRIPTION_BLOCK_NAME.review,
      headline:
        focus?.block === 'review'
          ? p.dueCount > 0 ? `${focus.lead} — 흐려진 단어 ${p.dueCount}개부터 다시 만나요` : `${focus.lead} — 담아 둔 단어를 가볍게 다시 봐요`
          : p.dueCount > 0
            ? `기억이 흐려진 단어 ${p.dueCount}개를 다시 만나요`
            : '오늘 복습할 단어는 없어요',
      minutes: 10,
      href: '/flashcard/play',
      // 밀린 단어가 0이 되는 것만 완료로 보면, 오늘 200개를 복습해도 41개가 남는 한
      // "아무것도 안 한" 것이 된다. 오늘 실제로 복습을 했다면 그것도 완료다.
      done: p.dueCount === 0 || touched('review'),
      locked: false,
    },
    {
      key: 'listen',
      icon: Headphones,
      name: PRESCRIPTION_BLOCK_NAME.listen,
      headline: '원어민 음성을 따라 소리 내어 읽어요',
      minutes: 10,
      href: p.listeningTextId ? `/text/${p.listeningTextId}/echo` : '/library/books',
      // EchoMatch 는 `learning_records` 를 **담아 둔 내 단어가 실린 발화에만** 쓴다(record-sound.ts).
      // 그래서 내 단어가 없는 글로 끝까지 따라 읽어도 'echo' 가 by_module 에 안 생겼다 —
      // 점수가 남는 `echo_match_attempts` 를 함께 본다(read · check 와 같은 구조).
      done: touched('listen') || listenDoneToday,
      locked: false,
    },
    {
      key: 'read',
      icon: BookOpenText,
      name: PRESCRIPTION_BLOCK_NAME.read,
      headline: `${p.input.stageBand} 수준 지문을 하나 읽어요`,
      minutes: 30,
      href: readHref(p),
      articleId: readArticleId(p),
      // `touched('read')` 는 영영 참이 안 된다(위 doneSignals 주석) — 실제 증거를 함께 본다.
      done: touched('read') || readDoneToday,
      locked: false,
    },
    {
      key: 'syntax',
      icon: ListOrdered,
      name: PRESCRIPTION_BLOCK_NAME.syntax,
      headline: focus?.block === 'syntax' ? `${focus.lead} 문장 배열·삽입 ${p.practiceCount}개를 풀어요` : `문장 배열·삽입 ${p.practiceCount}개로 구조를 잡아요`,
      minutes: 15,
      href: '/practice/dcp',
      done: dcpDoneToday,
      locked: !p.practiceActive,
    },
    {
      key: 'check',
      icon: ClipboardCheck,
      name: PRESCRIPTION_BLOCK_NAME.check,
      headline: '오늘 읽은 것이 남았는지 확인해요',
      minutes: 10,
      href: '/scriptquiz',
      // 같은 이유 — ScriptQuiz 완주는 `scores` 에만 남는다
      done: touched('check') || checkDoneToday,
      locked: false,
    },
  ]
}

/**
 * 오늘의 진행 — **앱 전체에서 이 함수 하나만** 쓴다.
 *
 * 이전에는 같은 화면이 두 개의 진행을 동시에 그렸다(2026-08-15 실측 스크린샷):
 * 셸 상태 띠는 `오늘 2/3`, 바로 아래 무대의 "오늘의 흐름" 은 `0/5`. 두 값 모두 근거가
 * 있었지만(띠는 굵은 4갈래를 `daily_activity.by_module` 로, 무대는 5블록을 클라이언트가
 * 받아 온 최근 활동 목록으로) 학습자에게는 **둘 중 무엇을 믿어야 하는지 알 방법이 없었다.**
 *
 * 잠긴 블록은 분모에서 뺀다 — 오늘 열리지 않은 것은 오늘의 분량이 아니다.
 */
export function blockProgress(blocks: readonly TodayBlock[]): { done: number; total: number } {
  const counted = blocks.filter((b) => !b.locked)
  return { done: counted.filter((b) => b.done).length, total: counted.length }
}

/** 지금 할 블록 — 아직 안 했고 열려 있는 첫 블록. 전부 끝났으면 null. */
export function pickNow(blocks: TodayBlock[]): TodayBlock | null {
  return blocks.find((b) => !b.done && !b.locked) ?? null
}

/** 오늘 손댄 모듈 집합 — 활동 기록에서 KST 오늘 것만 추린다. */
export function touchedModulesToday(
  activities: ReadonlyArray<{ module: unknown; createdAt: string }>,
): Set<string> {
  const start = kstTodayStartMs()
  return new Set(
    activities
      .filter((a) => new Date(a.createdAt).getTime() >= start)
      .map((a) => String(a.module)),
  )
}

/**
 * 기출 한 줄 — `/hub` 「오늘」 자리에서 기출분석공간의 오늘 할 일로 잇는다(2026-11-14 · B9).
 * 다섯 블록의 배열 · 진행 분모(blockProgress)에는 넣지 않는다 — 기출은 처방(prescribe_today)의 블록이 아니고,
 * 넣으면 셸 띠 · 무대의 「오늘 n/5」가 기출을 하지 않는 학습자에게도 달라진다. 할 차례인 일이 없으면 null.
 */
export interface CsatTodayLine { kind: 'review' | 'contrast' | 'apply'; headline: string; href: string }
export function csatTodayLine(head: { review: number; contrast: number; apply: number } | null): CsatTodayLine | null {
  if (!head) return null
  const href = '/csat#csat-today'
  if (head.review > 0) return { kind: 'review', headline: `기출 · 다시 확인할 문항 ${head.review}개가 기한이 됐어요`, href }
  if (head.contrast > 0) return { kind: 'contrast', headline: `기출 · 틀린 ${head.contrast}문항의 정답 근거를 아직 보지 않았어요`, href }
  if (head.apply > 0) return { kind: 'apply', headline: `기출 · 대조한 ${head.apply}문항을 다른 글에 적용할 차례예요`, href }
  return null
}

/**
 * `/hub` 의 반복 오답 원인 한 줄(지시 #13) — 구문 연습에서 최근 14일 같은 원인 2회 이상이면 「지금 블록」과 상관없이 보인다.
 *   블록의 문장 바꾸기(buildTodayBlocks)는 그대로 둔다 — 그 문장은 그 블록이 지금 블록일 때만 보여서, 복습할 단어가 없거나 구문 연습이 잠긴
 *   학습자에게는 원인이 한 번도 보이지 않았다(8차 화면 확인). 구성 · 순서 · 분량 · 완료 판정은 바꾸지 않는다.
 *   목적지는 그 원인을 다루는 블록과 같다(단어 → 복습 · 그 밖 → 구문 연습).
 */
export interface CauseLine { cause: DcpErrorCause; block: 'review' | 'syntax'; text: string; href: string }
export function causeLine(focus: CauseFocus | null | undefined): CauseLine | null {
  if (!focus) return null
  const h = causeHeadline(focus)
  return h.block === 'review'
    ? { cause: focus.cause, block: 'review', text: `${h.lead} — 담아 둔 단어를 다시 봐요`, href: '/flashcard/play' }
    : { cause: focus.cause, block: 'syntax', text: `${h.lead} 구문 연습을 이어가요`, href: '/practice/dcp' }
}
