// apps/web/src/lib/play-content/companions.ts
// 애니풍 동료들 — 영어 4기능마다 담당 동료가 있고, 그 기능을 실제로 놀아야(= 훈련) 자란다.
// 드래곤은 말하기·기억 낱말·레벨을 함께 보는 길들이기 규칙(dragon.ts)을 그대로 쓴다.
// 모든 단계·해금은 실제 기록에서만 계산한다. 쉬어도 내려가지 않는다(누적값만). 벌·뽑기·유료 없음.

import { DRAGON_STAGES, dragonNext, dragonStage } from './dragon'
import type { PlayGrowth, Skill } from './growth'
import { learnedCount } from './growth'
import { euro } from './josa'
import type { SfxName } from './sfx'

export type CompanionId = 'dragon' | 'lumi' | 'momo' | 'kiko' | 'nova' | 'sera' | 'jun' | 'mina' | 'doha' | 'ara' | 'rio'

/** 어울리는 나이대: little = 귀여운 동물형 꼬마 동료 · junior = 저학년(7~8세) 친구 · older = 고학년(10~12세) 파트너 */
export type CompanionAge = 'little' | 'junior' | 'older'

export const AGE_LABEL: Record<CompanionAge, string> = { little: '꼬마 동료', junior: '저학년 친구', older: '고학년 파트너' }

export interface Companion {
  id: CompanionId
  /** 아이 화면에 보이는 영어 이름(name 은 보호자 화면용 한국어) */
  en: string
  name: string
  /** 한 줄 소개 — 무엇을 하면 자라는지 */
  intro: string
  /** 담당 기능(드래곤은 말하기). 노바는 기능 대신 기억한 낱말 수로 자란다(measure: 'words'). */
  skill: Skill
  measure?: 'words' | 'all'
  /** 나이대 — 아기형만 두지 않고 저·고학년 모두에게 맞는 동료를 둔다 */
  age: CompanionAge
  /** 훈련 이름(그 기능의 놀이를 이렇게 부른다) */
  training: string
  stageNames: readonly string[]
  /** 대표 색 */
  color: string
  /** 원화 파일 접두사: /kids/<art>-<stage>.webp */
  art: string
  /** 원화가 준비됐는지 — 없으면 도감에 「곧 만나요」로만 보인다 */
  hasArt: boolean
  /** 쓰다듬을 때 소리 */
  voice: SfxName
}

/** 기능 동료의 단계 문턱: 그 기능 누적 놀이 횟수 */
export const COMPANION_STAGE_AT = [1, 10, 30, 60, 100] as const

export const COMPANIONS: readonly Companion[] = [
  { id: 'dragon', en: 'English Dragon', name: '영어 드래곤', intro: '말하기로 신뢰를 쌓고 낱말로 훈련해요', skill: 'speak', training: '말하기 훈련', stageNames: DRAGON_STAGES.map(stage => stage.name), color: '#5ed6aa', art: 'dragon', hasArt: true, voice: 'chirp', age: 'little' },
  { id: 'lumi', en: 'Lumi', name: '루미', intro: '듣기 놀이를 할수록 귀가 밝아져요', skill: 'listen', training: '듣기 훈련', stageNames: ['달빛 알', '아기 루미', '꼬마 루미', '음표 루미', '별빛 루미'], color: '#b8a4ff', art: 'lumi', hasArt: true, voice: 'chime', age: 'little' },
  { id: 'momo', en: 'Momo', name: '모모', intro: '책을 읽을수록 지혜가 자라요', skill: 'read', training: '읽기 훈련', stageNames: ['책갈피 알', '아기 모모', '꼬마 모모', '책벌레 모모', '현자 모모'], color: '#ffb347', art: 'momo', hasArt: true, voice: 'page', age: 'little' },
  { id: 'kiko', en: 'Kiko', name: '키코', intro: '쓰기 놀이를 할수록 붓이 커져요', skill: 'write', training: '쓰기 훈련', stageNames: ['붓끝 알', '아기 키코', '꼬마 키코', '글씨 키코', '마법 붓 키코'], color: '#ff8fb1', art: 'kiko', hasArt: true, voice: 'swish', age: 'little' },
  { id: 'nova', en: 'Nova', name: '노바', intro: '낱말을 기억할수록 별빛이 모여요', skill: 'listen', measure: 'words', training: '낱말 기억', stageNames: ['별똥 알', '아기 노바', '꼬마 노바', '별자리 노바', '은하 노바'], color: '#5ec8ff', art: 'nova', hasArt: true, voice: 'star', age: 'little' },
  { id: 'sera', en: 'Sera', name: '세라', intro: '네 가지 놀이를 모두 할수록 모험 랭크가 올라요', skill: 'speak', measure: 'all', training: '모험', stageNames: ['신입 모험가', '정찰대', '탐험가', '레인저', '낱말 마스터'], color: '#2ec4b6', art: 'sera', hasArt: true, voice: 'voice-sera', age: 'older' },
  { id: 'mina', en: 'Mina', name: '미나', intro: '어떤 놀이든 할수록 반짝 별이 늘어요', skill: 'speak', measure: 'all', training: '모험', stageNames: ['새내기', '스티커 수집가', '꼬마 탐험가', '꼬마 마법사', '무지개 낱말 별'], color: '#ff8fc8', art: 'mina', hasArt: true, voice: 'voice-mina', age: 'junior' },
  { id: 'doha', en: 'Doha', name: '도하', intro: '어떤 놀이든 할수록 반짝 별이 늘어요', skill: 'speak', measure: 'all', training: '모험', stageNames: ['새내기', '공룡 수집가', '꼬마 탐험가', '꼬마 기사', '번개 낱말 별'], color: '#4fb3ff', art: 'doha', hasArt: true, voice: 'voice-doha', age: 'junior' },
  { id: 'jun', en: 'Jun', name: '준', intro: '네 가지 놀이를 모두 할수록 모험 랭크가 올라요', skill: 'speak', measure: 'all', training: '모험', stageNames: ['신입 모험가', '정찰대', '탐험가', '기사', '낱말 마스터'], color: '#ff7a45', art: 'jun', hasArt: true, voice: 'voice-jun', age: 'older' },
  { id: 'ara', en: 'Ara', name: '아라', intro: '네 가지 놀이를 모두 할수록 이야기 기록이 쌓여요', skill: 'read', measure: 'all', training: '모험', stageNames: ['꼬마 기자', '취재 기자', '이야기 탐험가', '이야기꾼', '낱말 수호자'], color: '#e0a526', art: 'ara', hasArt: true, voice: 'voice-ara', age: 'older' },
  { id: 'rio', en: 'Rio', name: '리오', intro: '네 가지 놀이를 모두 할수록 발명 설계도가 완성돼요', skill: 'write', measure: 'all', training: '모험', stageNames: ['꼬마 발명가', '로봇 기술자', '하늘 비행사', '별 관측가', '별 기술자'], color: '#5b8def', art: 'rio', hasArt: true, voice: 'voice-rio', age: 'older' },
]

/** 또래 파트너(세라·준)의 단계 문턱: 네 기능 누적 놀이 합(모험 랭크) */
export const PARTNER_STAGE_AT = [1, 20, 60, 120, 200] as const

/** 노바(낱말 동료)의 단계 문턱: 기억한 낱말 수(FSRS) */
export const WORD_COMPANION_STAGE_AT = [1, 30, 60, 100, 150] as const

export interface CompanionState {
  companion: Companion
  /** 0 = 아직 알도 없음 */
  stage: number
  /** 훈련 횟수 = 그 기능의 실제 누적 놀이 수 */
  trained: number
  /** 다음 단계로 자라는 길(무엇으로 자라는지) — 남은 수는 말하지 않는다(지나온 것은 trained·progress). 마지막이면 null */
  next: string | null
  /** 오늘 훈련했는지 */
  today: number
  /** 지금 단계 구간 안에서의 진척(0~1) — 실제 누적값으로 계산, 마지막 단계면 1 */
  progress: number
}

function within(value: number, steps: readonly number[], stage: number): number {
  const from = stage === 0 ? 0 : steps[stage - 1], to = steps[stage]
  if (to === undefined) return 1
  return Math.max(0, Math.min(1, (value - from) / (to - from)))
}

export function companionState(companion: Companion, growth: PlayGrowth, levelOrder: number | null | undefined): CompanionState {
  const skill = growth.skills[companion.skill]
  if (companion.id === 'dragon') {
    const now = dragonStage(growth, levelOrder)
    const stage = now?.stage ?? 0
    const next = stage === 0 ? '첫 놀이를 하면 알을 받아요' : (() => {
      const left = dragonNext(growth, levelOrder, stage)
      if (!left) return null
      const ways = [left.speak > 0 && '말하기', left.known > 0 && '낱말', left.level > 0 && '레벨'].filter((way): way is string => Boolean(way)).join(' · ')
      return ways ? `${euro(ways)} 자라요` : null
    })()
    return { companion, stage, trained: skill.total, next, today: skill.today, progress: next === null ? 1 : 0 } // 드래곤은 조건이 여럿이라 막대 대신 자라는 길 문장만 보인다
  }
  if (companion.measure === 'words') {
    const known = learnedCount(growth)
    const stage = WORD_COMPANION_STAGE_AT.filter(at => known >= at).length
    const nextAt = WORD_COMPANION_STAGE_AT[stage]
    const next = nextAt === undefined ? null : stage === 0 ? '낱말 1개를 기억하면 알을 받아요' : `${euro(companion.training)} 자라요`
    return { companion, stage, trained: known, next, today: 0, progress: within(known, WORD_COMPANION_STAGE_AT, stage) }
  }
  if (companion.measure === 'all') {
    const all = Object.values(growth.skills)
    const total = all.reduce((sum, item) => sum + item.total, 0)
    const today = all.reduce((sum, item) => sum + item.today, 0)
    const steps = companion.age === 'junior' ? COMPANION_STAGE_AT : PARTNER_STAGE_AT
    const stage = steps.filter(at => total >= at).length
    const nextAt = steps[stage]
    const next = nextAt === undefined ? null : stage === 0 ? '어떤 놀이든 1번이면 함께해요' : `${euro(companion.training)} 자라요`
    return { companion, stage, trained: total, next, today, progress: within(total, steps, stage) }
  }
  const stage = COMPANION_STAGE_AT.filter(at => skill.total >= at).length
  const nextAt = COMPANION_STAGE_AT[stage]
  const next = nextAt === undefined ? null : stage === 0 ? `${companion.training} 1번이면 알을 받아요` : `${euro(companion.training)} 자라요`
  return { companion, stage, trained: skill.total, next, today: skill.today, progress: within(skill.total, COMPANION_STAGE_AT, stage) }
}

/** 장면에 보일 수 있는 동료 — 원화가 있고 알 이상인 동료 */
export function availableCompanions(growth: PlayGrowth, levelOrder: number | null | undefined): CompanionState[] {
  return COMPANIONS.map(companion => companionState(companion, growth, levelOrder)).filter(state => state.companion.hasArt && state.stage > 0)
}
