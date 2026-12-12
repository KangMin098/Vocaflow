// apps/web/src/lib/csat/lecture/guide-scripts.ts
//
// **길 강의 대본(L0~L7).** 글은 `.local/csat-goal-handoff/04` §5-3 그대로 — 06 §5-3 의 고칠 것만 고쳤다
// (「얘들아」 뺌 · L3 의 채운/남은 자리 수는 길 그림과 같은 수 · 학습자 값이 없으면 04 의 대체 문장).
// 새 문장을 지어 보태지 않는다. 학습자 값은 부르는 쪽(화면)이 지금 그린 자료에서 넘긴다 — 여기서는 계산하지 않는다.
//
// ⚠️ 이 파일은 `@/` 별칭을 쓰지 않는다(types.ts 와 같은 이유).

import { estimateSec } from './speakable'
import type { GuideCue, GuideLecture, GuideRole, GuideTarget } from './types'

type Line = [target: GuideTarget, role: GuideRole, text: string]

const T = {
  goal: (id: string): GuideTarget => ({ kind: 'goal', id }),
  film: (n: number): GuideTarget => ({ kind: 'film', id: `scene:${n}` }),
  sheet: (id: string): GuideTarget => ({ kind: 'sheet', id }),
  lesson: (id: string): GuideTarget => ({ kind: 'lesson', id }),
  check: (id: string): GuideTarget => ({ kind: 'check', id }),
}

/** 큐 사이 쉼 — 말끝을 비우는 자리(04 §5-1 「말끝 비워 되묻기」 400~600ms) */
const PAUSE = 500

export function buildGuide(id: string, title: string, refrain: string, action: string, lines: Line[]): GuideLecture {
  const cues: GuideCue[] = lines.map(([target, role, text], i) => {
    const segments = [{ lang: 'ko-KR' as const, text }]
    return { id: `${id}-${i + 1}`, order: i + 1, target, role, segments, est_sec: estimateSec(segments), pause_after_ms: PAUSE }
  })
  const total = Math.round(cues.reduce((a, c) => a + c.est_sec + c.pause_after_ms / 1000, 0))
  return { id, title, refrain, action, cues, total_sec_est: total }
}

/** 강의가 가리키는 요소 키(`goal:path` …) — 화면이 그린 것과 맞춰 보는 데 쓴다 */
export const guideTargetKeys = (lec: GuideLecture): string[] => [...new Set(lec.cues.map((c) => `${c.target.kind}:${c.target.id}`))]

// ── L3. 왜 이 자리가 먼저인가 ─────────────────────────────────────────────────────────────

export interface L3Values {
  /** 채운 자리 수 — 길 그림의 「채운 자리 N」과 같은 수 */
  stable: number
  /** 남은 자리 수 — 길 그림의 「남은 자리 N」과 같은 수 */
  missing: number
  /** 오늘 자리(길의 1번) */
  cellId: string
  cellName: string
  /** 이 자리 문항이 나온 회차 수 · 문항 수 · 맞힌 수 */
  sheets: number
  n: number
  correct: number
  /** 문항이 모자라 아직 정해지지 않은 자리(확인이 더 필요한 자리) */
  short: boolean
  /** 이 유형의 회당 배점 — 없으면 null */
  points: number | null
  /** 최근 회차가 이전 회차보다 더 맞았을 때 최근 회차의 맞힌 수 — 아니면 null */
  recentCorrect: number | null
}

export function lectureL3(v: L3Values): GuideLecture {
  const cell = T.goal(`cell:${v.cellId}`)
  const lines: Line[] = [
    [T.goal('path'), 'intro', `길 나왔죠. 채운 자리 ${v.stable}개, 남은 자리 ${v.missing}개.`],
    v.missing === 1
      ? [T.goal('path'), 'intro', '한 자리 남았어요. 「거의 다 왔네, 다른 것도 좀 볼까.」 아니에요. 이거 하나만 봐요.']
      : [T.goal('path'), 'intro', `이거 보면 무슨 생각 들어요? 「${v.missing}개 다 해야 되네. 다 조금씩 할까.」 아니에요. 다 조금씩이 제일 안 돼요.`],
    [cell, 'strategy', `오늘은 여기. ${v.cellName}. 왜 여기일까요. 이유가 두 개예요.`],
    [T.goal('rows'), 'evidence', v.short
      ? `하나. 이 자리는 아직 문제를 ${v.n}개밖에 못 봤어요. 채웠다고도 못 채웠다고도 말을 못 해요. 그래서 걸으면서 확인하는 자리예요.`
      : v.sheets <= 1
        ? `하나. 응답지에 드러났어요. 지난 시험에서 이 자리 문제가 ${v.n}개 나왔는데 ${v.correct}개 맞혔어요. 짐작한 게 아니에요. 고른 답이 그래요.`
        : `하나. 응답지에 드러났어요. ${v.sheets}번 시험에서 이 자리 문제가 ${v.n}개 나왔는데 ${v.correct}개 맞혔어요. 짐작한 게 아니에요. 고른 답이 그래요.`],
  ]
  if (!v.short && v.recentCorrect !== null)
    lines.push([T.goal('rows'), 'evidence', `최근에는 ${v.recentCorrect}개 맞혔어요. 올라오고 있어요. 근데 합쳐서 ${v.correct}/${v.n}, 아직 안정 전이에요. 그래서 한 번 더 보는 거예요.`])
  lines.push(
    [T.goal('points'), 'evidence', v.points
      ? `둘. 남은 자리 중에 이 유형이 시험 한 번에 걸린 점수가 제일 커요. 정확히 말할게요. ${v.points}점 오른다는 얘기가 아니에요. 순서 얘기예요. 같은 시간이면 큰 데부터 가요. 그 얘기예요.`
      : '둘. 남은 자리 중에 이 유형이 시험에서 차지하는 몫이 제일 커요. 점수가 오른다는 얘기가 아니에요. 순서 얘기예요.'],
    [T.goal('next'), 'wrapup', '그래서 지도는 이렇게만 가요. 필요한 자리만. 큰 것부터. 하나씩. 오늘은 이 자리 꼭지 하나예요. 풀기 눌러요. 필요한 자리만, 큰 것부터, 하나씩.'],
  )
  return buildGuide('L3', '왜 이 자리가 먼저예요?', '필요한 자리만. 큰 것부터. 하나씩.', '꼭지 풀기', lines)
}

// ── L1. 왜 응답지인가 ──────────────────────────────────────────────────────────────────

/**
 * grade 가 없으면 04 대로 첫 큐만(「몇 등급까지 갈지, 위에서 먼저 골라 봐요.」) 내고 멈춘다 — 고르면 처음부터(재생기가 강의가
 * 바뀐 것을 보고 다시 시작한다). needed 가 없으면 2번 큐는 04 의 대체 문장.
 */
export function lectureL1(grade: number | null, needed: number | null): GuideLecture {
  const title = '왜 응답지예요?'
  const refrain = '어디서 틀렸는지. 그게 길이에요.'
  if (grade === null) return { ...buildGuide('L1', title, refrain, '등급 고르기', [[T.goal('head'), 'intro', '몇 등급까지 갈지, 위에서 먼저 골라 봐요.']]), partial: true }
  return buildGuide('L1', title, refrain, '응답지 넣기', [
    [T.goal('head'), 'intro', `${grade}등급 가고 싶다고 했죠. 「점수만 넣으면 안 돼요? 답을 왜 다 넣어요.」 그 생각 들 거예요.`],
    [T.goal('path'), 'strategy', needed
      ? `봐요. ${grade}등급에 필요한 자리가 ${needed}개예요. 이 중에 이미 채운 자리가 있어요. 분명히 있어요.`
      : '이 등급에 필요한 자리가 정해져 있어요. 이 중에 이미 채운 자리가 있어요.'],
    [T.goal('path'), 'strategy', '그건 할 필요가 없죠. 안 채운 자리만 가면 돼요. 근데 어느 게 채운 자리예요? 지금은 몰라요.'],
    [T.goal('next'), 'evidence', '점수는 그걸 안 알려 줘요. 점수가 어디서 깎였는지 점수는 말 안 해요. 응답지가 말해요. 어디서 틀렸는지. 그게 길이에요.'],
    [T.goal('next'), 'wrapup', '최근에 본 시험 하나. 고른 답 그대로 넣어요. 어디서 틀렸는지, 그게 길이에요.'],
  ])
}

// ── L2. 찍은 건 왜 안 세나 ────────────────────────────────────────────────────────────

/**
 * 응답지 입력 창 안에서 나온다. 04 의 4번 큐는 길(goal:path)을 가리키지만 입력 창이 길을 덮고 있어 화면에 보이지 않는다 —
 * `pathVisible` 이 false 면 4번 큐도 「찍음」 표시 줄을 가리킨다(문장은 그대로 · 결과 문서 「정한 것」).
 */
export function lectureL2(pathVisible = false): GuideLecture {
  return buildGuide('L2', '찍은 건 왜 안 세요?', '맞힌 거랑 아는 거는 달라요.', '찍은 문항 표시', [
    [T.sheet('guess'), 'intro', '여기 「찍음」 보이죠. 이거 누르기 싫을 거예요. 「맞혔는데 왜 굳이.」'],
    [T.sheet('guess'), 'strategy', '정확히 말할게요. 찍어서 맞힌 건 점수예요. 점수 맞아요. 근데 맞힌 거랑 아는 거는 달라요.'],
    [T.sheet('guess'), 'evidence', '둘 중에 고민하다 하나 골랐는데 맞았어요. 다음 시험에 똑같은 게 나오면 또 맞아요? 몰라요.'],
    [pathVisible ? T.goal('path') : T.sheet('guess'), 'evidence', '그걸 채운 자리로 세면 어떻게 돼요? 지도가 「여기는 됐어」 하고 지나가요. 제일 봐야 할 자리를 지나가 버려요.'],
    [T.sheet('guess'), 'wrapup', '표시한다고 점수 깎이는 거 아니에요. 길이 정확해지는 거예요. 찍은 건 찍었다고. 맞힌 거랑 아는 거는 달라요. 제발.'],
  ])
}

// ── L6. 2주 점검 — 왜 방법을 바꾸나 ────────────────────────────────────────────────────

export interface L6Values {
  cellId: string
  cellName: string
  /** 카드의 「지난 2주: N주 연습했어요」의 N */
  weeksDone: number
  /** 새 시험에서 이 자리 문항 수 · 맞힌 수 */
  newN: number
  newCorrect: number
}

export function lectureL6(v: L6Values): GuideLecture {
  const card = T.check(`card:${v.cellId}`)
  return buildGuide('L6', '왜 방법을 바꿔요?', '같은 방법 한 번 더는 선택이지 기본이 아니에요.', '방법 하나 고르기', [
    [card, 'intro', `${v.cellName}. 2주 걸었어요. ${v.weeksDone}주 연습했고, 새 시험에서 ${v.newN}문제 중에 ${v.newCorrect}개. 아직 안 채워졌어요.`],
    [card, 'intro', '이럴 때 제일 먼저 드는 생각이 뭐예요? 「내가 덜 했나 보다. 더 하자.」'],
    [card, 'strategy', '더 하는 게 맞을 수도 있어요. 근데 정확히 말할게요. 2주 걸었는데 확인이 안 찍혔으면, 양이 문제인지 방법이 문제인지 지금은 몰라요. 저도 몰라요.'],
    [T.check('options'), 'evidence', '모를 때 뭘 할까요? 하나만 바꿔 봐요. 방법을 바꾸거나, 난도를 낮추거나, 그대로 한 번 더 가거나. 두 개 바꾸면 뭐가 먹혔는지 또 모르잖아요.'],
    [T.check('options'), 'wrapup', '뭐가 더 좋다고 제가 정해 줄 수 없어요. 그건 다음 시험이 말해 줘요. 대신 고르는 건 지금 해야 돼요. 같은 방법 한 번 더는 선택이지 기본이 아니에요. 하나 골라요.'],
  ])
}

// ── L0. 필름 내레이션(자막 큐 자료만) ─────────────────────────────────────────────────────

/**
 * 04 §5-3 그대로(1번 큐 「얘들아」만 뺐다). 첫 진입 8장면판 필름 아래 자막으로 붙는다(묶음 13 ·
 * flows/FilmNarration — 필름이 상자에 쏘는 flow-scene 의 n 으로 film:scene:n 큐를 고른다).
 */
export function lectureL0(): GuideLecture {
  const f = T.film
  return buildGuide('L0', '소리 켜고 보기', '어디를, 무엇으로.', '응답지 넣기', [
    [f(1), 'intro', '영어 올리고 싶죠. 그럼 다들 뭐라 그래요? 「열심히 해야지.」 근데 열심히는 방법이 아니에요. 어디를, 무엇으로. 이게 방법이에요.'],
    [f(2), 'evidence', '예를 들어 볼게요. 시험 두 번 봤어요. 답 아흔 개 골랐어요. 이 아흔 개가 전부 근거예요.'],
    [f(3), 'evidence', '이걸 능력별로 세워요. 점 하나가 문제 하나. 어디는 꽉 찼고, 어디는 비었죠. 보여요?'],
    [f(4), 'strategy', '꽉 찬 데는 눕혀요. 그건 이미 지나온 길이에요. 안 해도 돼요. 서 있는 것만 남아요. 여기서는 세 자리.'],
    [f(5), 'strategy', '그럼 셋 중에 뭐부터? 다 조금씩? 아니에요. 시험에서 제일 크게 걸린 자리부터. 하나씩.'],
    [f(6), 'strategy', '그래서 오늘 할 건 꼭지 하나예요. 그 자리의, 한 꼭지.'],
    [f(7), 'evidence', '정확히 말할게요. 꼭지 풀었다고 자리가 채워지지 않아요. 연습은 연습이에요. 채워졌는지는 다음 시험이 말해 줘요.'],
    [f(8), 'wrapup', '막연한 열심히 말고, 근거 있는 한 걸음. 어디를, 무엇으로. 내 길은 응답지 한 장이면 그려져요.'],
  ])
}

// ── L5. 유형별 판단 순서 ─────────────────────────────────────────────────────────────────

/**
 * 문장 삽입은 04 §5-3 그대로(2번 큐 「얘들아」만 뺐다). 다른 유형은 새 문장을 짓지 않고
 * judgment-routes.ts 의 detail 세 문장을 판단 1·2·3 단추에 그대로 싣는다(느낌 → 기준 → 기준 안에서 → 검증 중 기준 이후 셋).
 */
export function lectureL5(itemType: string, route: { name: string; detail: readonly string[] } | null): GuideLecture | null {
  const r = (n: number) => T.lesson(`route:${n}`)
  if (itemType === 'insert') return buildGuide('L5-insert', '삽입은 무슨 순서로 봐요?', '앞도 붙고, 뒤도 붙어야 자리예요.', '판단 1 누르기', [
    [r(1), 'intro', '삽입 문제. 다들 어떻게 풀어요? 본문 쭉 읽다가 어색한 데 찾죠. 혹시 이래요? 「여기 좀 끊기는 것 같은데. 여기다.」'],
    [r(1), 'intro', '될 때도 있어요. 근데 어색하다는 건 느낌이에요. 느낌은 기준이 아니에요. 기준이 어디 있을까요? 주어진 문장에 있어요.'],
    [r(1), 'strategy', '그래서 본문 읽기 전에 주어진 문장부터 봐요. 뭘 볼까요? 가리키는 말, 이어 주는 말. 이 문장이 앞에 뭐가 있어야 말이 되는지. 그게 기준이에요.'],
    [r(2), 'evidence', '그다음 본문 가서 그 기준 안에서만 봐요. 후보 자리 앞 문장이 그걸 주고 있어요? 주고 있으면 후보예요. 정확히 말할게요. 아직 답 아니에요. 후보예요.'],
    [r(3), 'evidence', '왜 아직 아닐까요. 출제자가 뭘 해 놨을 것 같아요? 앞만 맞는 자리를 하나 만들어 놨어요. 그래서 넣고 나서 뒤 문장까지 읽어요. 뒤 문장이 방금 넣은 문장을 받고 있어요?'],
    [r(3), 'wrapup', '앞도 붙고, 뒤도 붙어야 자리예요. 첫 문제, 본문 읽지 말고 주어진 문장부터 눌러 봐요. 앞도 붙고, 뒤도 붙어야 자리예요.'],
  ])
  if (!route || route.detail.length < 3) return null
  return buildGuide(`L5-${itemType}`, `${route.name}은 무슨 순서로 봐요?`, route.detail[2], '판단 단추 누르기', [
    [r(1), 'intro', route.detail[0]],
    [r(2), 'strategy', route.detail[1]],
    [r(3), 'wrapup', route.detail[2]],
  ])
}

// ── L7. 도달은 왜 조건이 여럿인가 ───────────────────────────────────────────────────────

/**
 * rule: 'two_in_row' = 점수 조건이 연속 두 번 · null = 연속 조건 없음(3번 큐를 「둘 다 돼야 네 거야.」로).
 * 세 번 연속 규칙은 04 에 문장이 없어 부르는 쪽이 강의를 내지 않는다(새 문장을 짓지 않는다).
 * 4번 큐: 04 는 goal:next 를 가리키지만 이 상태에서 「다음 한 걸음」은 꼭지 풀기라 말과 어긋난다 — 목적지 줄 안의
 * 「다음 시험 결과 넣기」 글자 단추(goal:dest 안)를 가리킨다(결과 문서 「정한 것」).
 */
/** 세 번 연속 규칙은 새 문장을 짓지 않는다 — 화면 목적지 줄의 글(reachSays)을 그대로 읽는다(destText). 그 글이 없으면 부르는 쪽이 강의를 내지 않는다 */
export function lectureL7(rule: 'two_in_row' | 'three_in_row' | null, destText: string | null = null): GuideLecture {
  const dest = T.goal('dest')
  const evidence = rule === 'two_in_row' ? '그리고 한 번으로 안 끝나요. 두 번 이어서 나와야 돼요. 한 번 닿은 거랑 닿아 있는 거는 달라요.'
    : rule === 'three_in_row' && destText ? destText
      : '둘 다 돼야 내 거예요.'
  return buildGuide('L7', '다 채웠는데 왜 아직이에요?', '한 번 닿은 거랑 닿아 있는 거는 달라요.', '다음 시험 넣기', [
    [dest, 'intro', '자리 다 채웠어요. 진짜 잘했어요. 근데 여기 아직 「도달」이라고 안 써 있죠. 「다 채웠는데 왜?」'],
    [dest, 'strategy', '조건이 두 개라서 그래요. 자리, 그리고 시험 등급. 자리는 고른 답을 문제별로 본 거고, 등급은 그날 시험 전체를 본 거예요.'],
    [dest, 'evidence', evidence],
    [dest, 'wrapup', '그러니까 남은 건 하나예요. 다음 시험 보고, 점수랑 응답지 넣어요. 한 번 닿은 거랑 닿아 있는 거는 달라요.'],
  ])
}

// ── L4. 풀었는데 왜 그대로인가 ────────────────────────────────────────────────────────────

/** 방금 마친 꼭지의 문항 수 · 맞힌 수 — 모르면 null(04 의 대체 문장) */
export function lectureL4(score: { total: number; correct: number } | null): GuideLecture {
  const lines: Line[] = [
    [T.lesson('done'), 'intro', score
      ? `${score.total}문제 중에 ${score.correct}개. 한 꼭지 끝냈어요. 근데 지도 가 보면 그 자리 아직 안 채워져 있을 거예요.`
      : '한 꼭지 끝냈어요. 근데 지도 가 보면 그 자리 아직 안 채워져 있을 거예요.'],
    [T.lesson('done'), 'intro', '「뭐야, 풀었는데. 이거 왜 해.」 그 생각 들 거예요. 들어야 정상이에요.'],
    [T.goal('cell-steps'), 'strategy', '봐요. 여기 점 하나 찼죠. 이게 걸음이에요. 방금 찍은 거예요. 꼭지 하나에 점 하나.'],
    [T.goal('cell-checks'), 'strategy', '그 아래. 이건 확인이에요. 이건 내가 못 찍어요. 누가 찍을까요? 시험이 찍어요.'],
    [T.goal('cell-checks'), 'evidence', '왜 나눠 놨을까요. 꼭지에서는 방금 배운 방법으로, 비슷한 문제를 풀었잖아요. 시험에서는 처음 보는 지문을, 혼자, 시간 안에 풀어야 돼요. 다른 일이에요.'],
    [T.goal('cell-checks'), 'evidence', '그래서 여기서 맞힌 걸로 자리를 채워 주면, 그건 지도가 거짓말하는 거예요. 걸음은 내가 찍고, 확인은 시험이 찍어요.'],
    [T.goal('next'), 'wrapup', '다음 시험 언제예요? 그날 응답지 넣으면 이 자리 다시 봐요. 그때까지는 걸음 찍는 거예요. 걸음은 내가 찍고, 확인은 시험이 찍어요.'],
  ]
  return buildGuide('L4', '풀었는데 왜 그대로예요?', '걸음은 내가 찍고, 확인은 시험이 찍어요.', '길에서 걸음 확인', lines)
}
