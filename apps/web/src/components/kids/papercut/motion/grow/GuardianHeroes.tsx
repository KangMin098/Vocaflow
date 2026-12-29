// apps/web/src/components/kids/papercut/motion/grow/GuardianHeroes.tsx
// 보호자 화면의 그림 둘. 글은 부모(보호자 화면)가 쓴다. 점수 · 순서 · 비교를 그리지 않는다.
//   GroupsRow  「캐릭터가 왜 바뀌나요」 — 세 무리가 한 줄에. 멈춘 그림 한 장
//   WeekHero   「이번 주에 한 것」 — 지금의 「나」. 지닌 것과 말로 지은 모습 그대로. 지은 말이 없으면 그냥 지금 모습이다
'use client'
import { leadName } from '@/lib/play-world/friends/hero-looks'
import { useEffect, type CSSProperties } from 'react'
import { setCraft, type CraftWords } from '../craft/craft-state'
import { leadOf, setGrowth, type Growth } from './growth'
import { LeadPicture } from './LeadPicture'
import css from './guardian-heroes.module.css'

export const GROUPS_PICTURE = { src: '/kids/papercut/grow/guardian-groups.webp', w: 1500, h: 560 } as const
export function GroupsRow({ alt = '세 무리의 친구들: 섬 1에서 3, 섬 4와 5, 섬 6에서 함께합니다', className, style }: { alt?: string; className?: string; style?: CSSProperties }) {
  // eslint-disable-next-line @next/next/no-img-element -- 이미 화면 너비에 맞춰 구운 그림 한 장이다
  return <img className={`${css.row} ${className ?? ''}`} src={GROUPS_PICTURE.src} width={GROUPS_PICTURE.w} height={GROUPS_PICTURE.h} alt={alt} loading="lazy" decoding="async" style={style} />
}
/** 보호자 화면은 아이 화면과 따로 열리므로 아이의 자람과 지은 말을 받아서 세운다 */
export function WeekHero({ growth, say, alt, className, style }: { growth: Growth; /** 이번 주에 지은 말 한 줄. 없으면 그냥 지금 모습 */ say?: { line: string } & CraftWords; alt?: string; className?: string; style?: CSSProperties }) {
  const key = JSON.stringify([growth, say?.line])
  // eslint-disable-next-line react-hooks/exhaustive-deps -- 값이 같으면 다시 세우지 않는다
  useEffect(() => { setGrowth(growth); setCraft(say?.line ?? '', say ?? { words: [], pictureOf: () => null }) }, [key])
  return <span className={`${css.hero} ${className ?? ''}`} style={style}><LeadPicture pose="idle" alt={alt ?? leadName(leadOf(growth))} className={css.who} /></span>
}
