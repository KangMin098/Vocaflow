// apps/web/src/app/kids/_data/unit-precheck.ts
// 들머리 확인 어댑터(계약 판 8 §24 unit_precheck → 앱 unit-check) — 순수 함수. DB·시계·파일을 읽지 않는다.
// 정답(answer)과 듣고 고르기의 들을 낱말은 서버 판정용이다: 화면 값은 precheckForScreen 결과만, 판정은 judgePrecheckItem·precheckPassed.
// 기능 플래그(PLAY_UNIT_PRECHECK)는 기본 꺼짐 — 2차 지시문 §5 「들머리 확인 켜기는 승인이 먼저」. 켜도 소리·그림 주소(PrecheckMedia)가 없으면 화면 꼴이 null 이라 뜨지 않는다.
import { judgePrecheckItem, precheckForScreen, precheckPassed, PRECHECK_ITEMS, PRECHECK_OPTIONS, readUnitPrecheckBundle, type PrecheckMedia, type PrecheckScreenItem, type UnitPrecheck, type UnitPrecheckBundle } from '@/lib/play-factory/unit-precheck'
import { isReadableRelease, type ReleaseEnv } from '@/lib/play-factory/dev-release'

/** 켜는 값 — 환경 변수 PLAY_UNIT_PRECHECK=on 일 때만. 그 밖(없음·다른 값)은 꺼짐. */
export const UNIT_PRECHECK_FLAG = 'PLAY_UNIT_PRECHECK'
export function unitPrecheckEnabled(env: Record<string, string | undefined>): boolean {
  return env[UNIT_PRECHECK_FLAG] === 'on'
}

/** 소리·그림 주소가 아직 없다 — 화면 꼴이 null 이 되어 들머리 확인이 뜨지 않는다. */
export const NO_PRECHECK_MEDIA: PrecheckMedia = { itemAudio: () => null, optionMedia: () => null }

/**
 * 묶음에서 이 유닛의 문항(정답 포함). 묶음이 깨졌거나, 이 환경에서 읽을 수 없는 판(release 'dev' 는 개발에서만)이거나,
 * 두 AI 가 모두 승인한 유닛 목록(dev_unit_ids)이 있는데 그 안에 없으면 null.
 */
export function precheckUnitFor(raw: unknown, unitId: string, env: ReleaseEnv): UnitPrecheck | null {
  const bundle: UnitPrecheckBundle | null = readUnitPrecheckBundle(raw)
  if (!bundle || !isReadableRelease(bundle.release, env)) return null
  const approved = (raw as { dev_unit_ids?: unknown }).dev_unit_ids
  if (Array.isArray(approved) && !approved.includes(unitId)) return null
  const unit = bundle.units.find(item => item?.unit_id === unitId)
  return unit && Array.isArray(unit.items) && unit.items.length === PRECHECK_ITEMS ? unit : null
}

/** 아이 화면으로 보낼 꼴 — 정답 위치·들을 낱말이 없다. 주소가 하나라도 없으면 null(그 유닛은 띄우지 않는다). */
export function precheckScreen(unit: UnitPrecheck, media: PrecheckMedia = NO_PRECHECK_MEDIA): { unit_id: string; items: PrecheckScreenItem[] } | null {
  return precheckForScreen(unit, media)
}

/** play_unit_checks.answers 한 칸(배열 길이 5) — 고른 보기 위치와 서버 판정. */
export interface PrecheckAnswer { n: number; pick: number; correct: boolean }

/**
 * 서버 채점 — 앱은 첫 응답(보기 위치 0~2) 다섯만 보낸다. 형식이 틀리면 던진다.
 * firstCorrect 0..5, known = 다섯 모두(precheckPassed — 「아는 유닛」).
 */
export function gradePrecheck(unit: UnitPrecheck, input: unknown): { answers: PrecheckAnswer[]; firstCorrect: number; known: boolean } {
  if (!Array.isArray(input) || input.length !== PRECHECK_ITEMS || input.some(pick => !Number.isInteger(pick) || pick < 0 || pick >= PRECHECK_OPTIONS)) throw new Error('잘못된 요청이에요.')
  const picks = input as number[]
  const answers = picks.map((pick, i) => ({ n: i + 1, pick, correct: judgePrecheckItem(unit, i + 1, pick) }))
  return { answers, firstCorrect: answers.filter(answer => answer.correct).length, known: precheckPassed(unit, picks) }
}
