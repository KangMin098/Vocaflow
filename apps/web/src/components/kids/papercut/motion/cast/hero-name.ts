// apps/web/src/components/kids/papercut/motion/cast/hero-name.ts
// 화면 읽기에 쓰는 지금 주인공의 이름. 단추 이름(「핍의 집」 「핍의 배」 …)이 고른 아이를 따른다. 눈에 보이는 글에는 쓰지 않는다.
'use client'
import { INTRO_NAME, type Who } from '../grow/cast'
import { useLeadWho } from './hero-pose'

export const heroName = (who: Who): string => (who === 'pip' ? '핍' : INTRO_NAME[who])
export const useHeroName = (): string => heroName(useLeadWho())
