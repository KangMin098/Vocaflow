// apps/web/src/components/kids/papercut/motion/cast/hero-name.ts
// 화면 읽기에 쓰는 지금 주인공의 이름. 단추 이름(「핍의 집」 「핍의 배」 …)이 고른 아이를 따른다. 눈에 보이는 글에는 쓰지 않는다.
'use client'
import { INTRO_NAME, type Who } from '../grow/cast'
import { heroNames, heroNameOf } from '@/lib/play-world/friends/hero-looks'
import { useLeadWho } from './hero-pose'

/** 62차: PLAY_FRIENDS 가 켜지면 네 주인공 이름(Kit · Jun · Ari · Mo) */
export const heroName = (who: Who): string => (heroNames() ? heroNameOf(who) : who === 'pip' ? '핍' : INTRO_NAME[who])
export const useHeroName = (): string => heroName(useLeadWho())
