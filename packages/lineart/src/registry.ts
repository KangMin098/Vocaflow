// packages/lineart/src/registry.ts
// 장면 스펙이 쓸 수 있는 이름의 단일 출처 — 세트 · 배우 · 자세 · 동사.
// 검증기(schema.ts)와 그림(assets/*)이 같은 목록을 본다. 여기 없는 이름은 스펙에서 거부된다.

/** 배경 세트. street · lab · baker = 원본 샘플, 나머지 = 시드 챕터(A Study in Scarlet 1장)용 추가 */
export const SET_IDS = ['street', 'lab', 'baker', 'harbour', 'frontier', 'ward', 'bar'] as const
export type SetId = (typeof SET_IDS)[number]

/** 사람 배우 — figures.ts LOOKS 의 키 */
export const MAN_IDS = ['holmes', 'watson', 'stamford', 'watson_army', 'murray', 'officer', 'barman'] as const
/** 말 배우 — 짐말(packhorse) · 이륜 마차(hansom) */
export const HORSE_IDS = ['packhorse', 'hansom'] as const
export const ACTOR_IDS = [...MAN_IDS, ...HORSE_IDS] as const
export type ManId = (typeof MAN_IDS)[number]
export type HorseId = (typeof HORSE_IDS)[number]
export type ActorId = (typeof ACTOR_IDS)[number]

/** 사람 자세(손 목표점). 말은 자세가 없다 */
export const POSE_IDS = ['stand', 'pocket', 'wave', 'shake', 'point', 'up', 'surprised', 'hold', 'talk', 'tip', 'salute', 'hurt'] as const
export type PoseId = (typeof POSE_IDS)[number]

/**
 * 배우 동사 — [배우, 동사, 값, 지연초, 도착 뒤 자세]
 *  walk x [after]   걸어서 x 로(장면 좌표 0–960). 즉시 모드에서는 순간 이동
 *  pose 자세         손 자세 바꾸기
 *  face ±1           방향
 *  hold 참/거짓       사람: 시험관 들기 · 짐말: 사람을 태움 · 마차: 승객 보임
 *  jump · tip        펄쩍 · 모자 들어 인사(즉시 모드에서는 생략 — 순간 동작이라 끝 상태가 없다)
 *  vanish · appear   사라짐 · 나타남
 */
export const ACTOR_VERBS = ['walk', 'pose', 'face', 'hold', 'jump', 'tip', 'vanish', 'appear'] as const
export type ActorVerb = (typeof ACTOR_VERBS)[number]
/** 말이 받는 동사 — 자세 · 점프 · 인사는 사람 전용 */
export const HORSE_VERBS: readonly ActorVerb[] = ['walk', 'face', 'hold', 'vanish', 'appear']

/** 무대 동사 — 배우 자리에 '@' — lights n: 이야기로 켜는 창 불(0–3) */
export const STAGE_VERBS = ['lights'] as const
export type StageVerb = (typeof STAGE_VERBS)[number]

/** 장면 좌표 — 세트가 그려지는 판(가로 960 · 세로 480). 보이는 폭은 4:3 이라 640 */
export const SCENE_W = 960
export const SCENE_H = 480
export const VIEW_W = 640

export const isMan = (id: string): id is ManId => (MAN_IDS as readonly string[]).includes(id)
export const isHorse = (id: string): id is HorseId => (HORSE_IDS as readonly string[]).includes(id)
