// apps/web/src/components/kids/PlayExpeditionArt.tsx
// 탐험 그림(자체 제작 벡터): 기념품 30종 · 장소 표지 · 배지 · 엽서 장소 풍경 · 엽서 소품 · 동료 기분 표시.
// 기념품은 48×48 칸에 굵은 바깥선(2) + 채움 + 흰 디테일 한두 줄 — 처음 기념품 6종과 같은 그림체.
// 허브의 3D 점토 원화와 어울리게 「점토 입체감」 필터(위·왼쪽 가장자리 광택 + 아래·오른쪽 안쪽 그늘)를 그림마다 안에 정의해 입힌다
// (원화를 새로 만들지 않고 몇 줄 SVG 필터만 — 파일이 커지지 않는다. 그림마다 혼자 서므로 다른 화면에 옮겨도 그대로 보인다).
// 아직 못 찾은 기념품은 같은 모양의 회색 실루엣(디테일은 흰 선, 글자는 숨긴다) — 실루엣은 입체감 없이 납작하게 둔다.

import { useId, type ReactNode } from 'react'
import type { PlaceId, ShotMood, ShotProp, ShotTime } from '@/lib/play-content/expedition'

/** 그림마다 겹치지 않는 SVG id(useId 의 콜론은 url(#…) 참조에서 빼 둔다) */
function useSvgId(prefix: string): string {
  return `${prefix}-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
}

/**
 * 점토 입체감 필터 — 흐린 알파를 높이 지도로 삼아 왼쪽 위 빛의 광택(평평한 안쪽은 거의 그대로)과
 * 아래·오른쪽 가장자리 안쪽 그늘을 더한다. 모양 밖으로는 번지지 않는다(바깥 그림자는 CSS drop-shadow 가 맡는다).
 */
export function ClayFilter({ id, soft = 1.6 }: { id: string; soft?: number }) {
  return <filter id={id} x="-10%" y="-10%" width="120%" height="120%" colorInterpolationFilters="sRGB">
    <feGaussianBlur in="SourceAlpha" stdDeviation={soft} result="soft" />
    <feSpecularLighting in="soft" surfaceScale={3} specularConstant={0.8} specularExponent={22} lightingColor="#ffffff" result="shine">
      <feDistantLight azimuth={225} elevation={40} />
    </feSpecularLighting>
    <feComposite in="shine" in2="SourceAlpha" operator="in" result="shineIn" />
    <feOffset in="soft" dx={-soft * 0.8} dy={-soft} result="lift" />
    <feComposite in="SourceAlpha" in2="lift" operator="out" result="underEdge" />
    <feFlood floodColor="#3a2410" floodOpacity="0.24" />
    <feComposite in2="underEdge" operator="in" result="under" />
    <feMerge result="lit"><feMergeNode in="SourceGraphic" /><feMergeNode in="under" /></feMerge>
    <feComposite in="lit" in2="shineIn" operator="arithmetic" k1={0} k2={1} k3={0.6} k4={0} />
  </filter>
}

/** 점토 입체감을 입힌 묶음 — 필터 정의와 적용을 한 SVG 안에 둔다 */
function Clay({ children, soft, off }: { children: ReactNode; soft?: number; off?: boolean }) {
  const id = useSvgId('clay')
  if (off) return <>{children}</>
  return <><defs><ClayFilter id={id} soft={soft} /></defs><g filter={`url(#${id})`}>{children}</g></>
}

type Paint = { f: (color: string) => string; d: (color: string) => string; ink: string | undefined }

const SOUVENIR_BODIES: Record<string, (p: Paint) => ReactNode> = {
  /* 낱말 숲 */
  'bird-nest': ({ f, d }) => <><ellipse cx="18" cy="22" rx="5" ry="6" fill={f('#bfe3f5')} stroke={f('#5a9fc0')} strokeWidth="2" /><ellipse cx="30" cy="22" rx="5" ry="6" fill={f('#fff3c4')} stroke={f('#c9a14a')} strokeWidth="2" /><path d="M6 24 C8 40 40 40 42 24 Z" fill={f('#b07a45')} stroke={f('#6b4520')} strokeWidth="2" strokeLinejoin="round" /><path d="M10 29 C18 33 30 33 38 29 M13 34 C20 37 28 37 35 34" stroke={d('#6b4520')} strokeWidth="1.6" fill="none" /></>,
  'grass-whistle': ({ f, d }) => <><path d="M5 32 C14 20 30 14 43 15 C35 25 20 32 5 32 Z" fill={f('#7cc96b')} stroke={f('#3f8a3a')} strokeWidth="2" strokeLinejoin="round" /><path d="M9 30 C20 25 30 20 40 16" stroke={d('#3f8a3a')} strokeWidth="1.6" fill="none" /><circle cx="22" cy="25" r="2.4" fill={d('#2f6b2b')} /><path d="M36 30 q4 3 0 7 M40 27 q6 5 0 12" stroke={f('#3f8a3a')} strokeWidth="2" strokeLinecap="round" fill="none" /></>,
  'word-leaf': ({ f, d, ink }) => <><path d="M24 6 C38 10 42 26 30 40 C24 46 14 44 10 36 C6 24 12 10 24 6 Z" fill={f('#5fbf7a')} stroke={f('#2f7d48')} strokeWidth="2" /><path d="M12 40 C18 30 22 22 28 12" stroke={d('#2f7d48')} strokeWidth="2" fill="none" />{!ink && <text x="27" y="31" textAnchor="middle" fontSize="12" fontWeight="800" fill="#fff">a</text>}</>,
  'twig-pencil': ({ f, d }) => <><path d="M9 41 L33 12 L41 7 L38 16 L14 44 Z" fill={f('#b07a45')} stroke={f('#6b4520')} strokeWidth="2" strokeLinejoin="round" /><path d="M33 12 L41 7 L38 16 Z" fill={f('#3a2e1c')} /><path d="M13 39 L31 18" stroke={d('#8a5a2b')} strokeWidth="1.6" /><path d="M21 28 C14 27 11 21 14 18 C19 19 22 23 21 28 Z" fill={f('#5fbf7a')} stroke={f('#2f7d48')} strokeWidth="1.6" /></>,
  'golden-pinecone': ({ f, d, ink }) => <><path d="M24 4 V10" stroke={f('#6b4520')} strokeWidth="3" strokeLinecap="round" /><ellipse cx="24" cy="27" rx="12" ry="16" fill={f('#f0c040')} stroke={f('#b7791f')} strokeWidth="2" /><path d="M14 20 q5 4 10 0 q5 4 10 0 M13 28 q5 4 11 0 q5 4 11 0 M15 36 q4 4 9 0 q5 4 9 0" stroke={d('#b7791f')} strokeWidth="1.6" fill="none" />{!ink && <path d="M38 8 l1.5 3.5 3.5 1.5 -3.5 1.5 -1.5 3.5 -1.5 -3.5 -3.5 -1.5 3.5 -1.5 Z" fill="#fff6c8" stroke="#d4a017" strokeWidth="1" />}</>,
  /* 소리 바닷가 */
  'sound-shell': ({ f, d }) => <><path d="M24 40 L8 22 C8 12 16 8 24 8 C32 8 40 12 40 22 Z" fill={f('#ffb7c8')} stroke={f('#d9718b')} strokeWidth="2" /><path d="M24 40 L16 12 M24 40 V9 M24 40 L32 12 M24 40 L11 18 M24 40 L37 18" stroke={d('#d9718b')} strokeWidth="1.6" /><rect x="18" y="38" width="12" height="5" rx="2" fill={f('#d9718b')} /></>,
  'conch-horn': ({ f, d }) => <><path d="M6 30 L28 9 C39 10 44 21 38 30 C32 39 17 39 6 30 Z" fill={f('#ffcf9e')} stroke={f('#d9895b')} strokeWidth="2" strokeLinejoin="round" /><path d="M34 16 C38 20 37 27 32 29 C27 31 24 26 27 23 C29 21 32 23 31 25" stroke={d('#d9895b')} strokeWidth="1.8" fill="none" strokeLinecap="round" /><path d="M12 29 L26 16" stroke={d('#d9895b')} strokeWidth="1.6" /><path d="M5 18 q-3 4 0 8 M9 14 q-5 7 0 15" stroke={f('#4fb3e8')} strokeWidth="2" strokeLinecap="round" fill="none" /></>,
  'message-bottle': ({ f, d }) => <><path d="M14 18 H30 C34 18 36 21 36 25 V38 C36 41 34 43 31 43 H13 C10 43 8 41 8 38 V25 C8 21 10 18 14 18 Z" transform="rotate(-18 24 30)" fill={f('#bfe8e0')} stroke={f('#3d9a8b')} strokeWidth="2" /><rect x="27" y="5" width="8" height="10" rx="2" transform="rotate(-18 24 30)" fill={f('#c48a52')} stroke={f('#8a5a2b')} strokeWidth="2" /><path d="M15 30 h14 M15 35 h10" transform="rotate(-18 24 30)" stroke={d('#fff8e6')} strokeWidth="3.4" strokeLinecap="round" /></>,
  'gull-feather': ({ f, d }) => <><path d="M38 5 C27 8 16 18 12 32 L17 34 C27 27 36 17 38 5 Z" fill={f('#ffffff')} stroke={f('#7a8da0')} strokeWidth="2" strokeLinejoin="round" /><path d="M36 8 L10 40" stroke={d('#7a8da0')} strokeWidth="1.8" strokeLinecap="round" /><path d="M10 40 L8 44" stroke={f('#3a2e1c')} strokeWidth="2.4" strokeLinecap="round" /><circle cx="14" cy="44" r="3" fill={f('#4fb3e8')} /></>,
  'shiny-pearl': ({ f, d, ink }) => <><path d="M5 30 C5 40 15 44 24 44 C33 44 43 40 43 30 Z" fill={f('#ffb7c8')} stroke={f('#d9718b')} strokeWidth="2" strokeLinejoin="round" /><path d="M12 32 L14 41 M24 32 V43 M36 32 L34 41" stroke={d('#d9718b')} strokeWidth="1.6" /><circle cx="24" cy="21" r="10" fill={f('#f7f3ff')} stroke={f('#a99bd6')} strokeWidth="2" />{!ink && <circle cx="20.5" cy="17.5" r="3" fill="#fff" />}{!ink && <path d="M40 8 l1.5 3.5 3.5 1.5 -3.5 1.5 -1.5 3.5 -1.5 -3.5 -3.5 -1.5 3.5 -1.5 Z" fill="#fff6c8" stroke="#d4a017" strokeWidth="1" />}</>,
  /* 이야기 성 */
  'music-box': ({ f, d }) => <><path d="M8 22 L12 8 H40 L36 22 Z" fill={f('#d7c2ff')} stroke={f('#7d5bc4')} strokeWidth="2" strokeLinejoin="round" /><rect x="6" y="22" width="32" height="18" rx="3" fill={f('#b08cff')} stroke={f('#7d5bc4')} strokeWidth="2" /><path d="M12 31 h20" stroke={d('#fff3c4')} strokeWidth="3" strokeLinecap="round" /><path d="M38 30 h5 v6" stroke={f('#7d5bc4')} strokeWidth="2.4" strokeLinecap="round" fill="none" /><path d="M22 16 v-6 l5 -1" stroke={d('#7d5bc4')} strokeWidth="1.8" fill="none" /><circle cx="20.5" cy="16" r="2" fill={d('#7d5bc4')} /></>,
  'hand-puppet': ({ f, d, ink }) => <><path d="M12 44 L14 26 C14 22 17 20 20 20 H28 C31 20 34 22 34 26 L36 44 Z" fill={f('#ff8f6b')} stroke={f('#c4553a')} strokeWidth="2" strokeLinejoin="round" /><circle cx="24" cy="14" r="10" fill={f('#ffd9b8')} stroke={f('#c4553a')} strokeWidth="2" /><path d="M14 28 L7 22 M34 28 L41 22" stroke={f('#c4553a')} strokeWidth="3" strokeLinecap="round" /><path d="M14 36 H34" stroke={d('#c4553a')} strokeWidth="1.6" />{!ink && <><circle cx="20.5" cy="13" r="1.6" fill="#3a2e1c" /><circle cx="27.5" cy="13" r="1.6" fill="#3a2e1c" /><path d="M20 17 q4 3 8 0" stroke="#3a2e1c" strokeWidth="1.6" fill="none" strokeLinecap="round" /></>}</>,
  'tiny-key': ({ f, d }) => <><circle cx="15" cy="24" r="9" fill="none" stroke={f('#e0a526')} strokeWidth="5" /><rect x="22" y="21" width="20" height="6" rx="2" fill={f('#e0a526')} /><rect x="34" y="26" width="4" height="8" fill={f('#e0a526')} /><rect x="40" y="26" width="3" height="6" fill={f('#e0a526')} /><circle cx="15" cy="24" r="3" fill={d('#fff3c4')} /></>,
  'wax-seal': ({ f, d, ink }) => <><rect x="4" y="10" width="34" height="24" rx="3" fill={f('#fff6e3')} stroke={f('#b59a6a')} strokeWidth="2" /><path d="M4 12 L21 25 L38 12" stroke={d('#b59a6a')} strokeWidth="1.8" fill="none" /><path d="M32 24 c3 -3 7 -1 8 2 c3 0 5 4 3 7 c2 3 0 7 -3 7 c-1 3 -5 5 -8 2 c-3 2 -7 0 -7 -3 c-3 -1 -4 -5 -1 -7 c-2 -3 1 -7 4 -6 Z" fill={f('#d64545')} stroke={f('#9c2f2f')} strokeWidth="1.8" strokeLinejoin="round" />{!ink && <path d="M34 28 l1.2 2.6 2.8 .3 -2.1 1.9 .6 2.8 -2.5 -1.4 -2.5 1.4 .6 -2.8 -2.1 -1.9 2.8 -.3 Z" fill="#ffd0c4" />}</>,
  'dragon-scale': ({ f, d, ink }) => <><path d="M24 4 C34 10 40 18 40 28 C40 37 33 44 24 44 C15 44 8 37 8 28 C8 18 14 10 24 4 Z" fill={f('#4cc4a5')} stroke={f('#20806a')} strokeWidth="2" /><path d="M24 10 V40 M14 22 C18 26 22 28 24 28 C26 28 30 26 34 22" stroke={d('#20806a')} strokeWidth="1.8" fill="none" />{!ink && <path d="M15 14 C17 11 20 9 22 8" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" opacity="0.85" />}</>,
  /* 글자 산 */
  'wind-chime': ({ f, d }) => <><path d="M24 2 V8" stroke={f('#7d7466')} strokeWidth="2" /><path d="M8 10 C16 6 32 6 40 10" stroke={f('#8a5a2b')} strokeWidth="4" strokeLinecap="round" fill="none" /><path d="M13 10 V16 M21 9 V14 M29 9 V15 M36 10 V17" stroke={f('#7d7466')} strokeWidth="1.4" /><rect x="10" y="16" width="6" height="20" rx="3" fill={f('#9ad0ec')} stroke={f('#4a8fb5')} strokeWidth="1.8" /><rect x="18" y="14" width="6" height="28" rx="3" fill={f('#ffd27a')} stroke={f('#c98f1e')} strokeWidth="1.8" /><rect x="26" y="15" width="6" height="16" rx="3" fill={f('#b7e4a8')} stroke={f('#4f9a45')} strokeWidth="1.8" /><rect x="33" y="17" width="6" height="23" rx="3" fill={f('#ffb7c8')} stroke={f('#d9718b')} strokeWidth="1.8" /><path d="M21 20 v14" stroke={d('#fff')} strokeWidth="1.6" strokeLinecap="round" /></>,
  'summit-flag': ({ f, d }) => <><path d="M3 44 L18 26 L26 34 L32 28 L45 44 Z" fill={f('#b9b0a2')} stroke={f('#7d7466')} strokeWidth="2" strokeLinejoin="round" /><path d="M15 30 L18 26 L21 29 Z" fill={d('#fff')} /><path d="M26 34 V4" stroke={f('#6b4520')} strokeWidth="2.6" strokeLinecap="round" /><path d="M27 5 L42 10 L27 16 Z" fill={f('#e0a526')} stroke={f('#b7791f')} strokeWidth="2" strokeLinejoin="round" /><path d="M30 10 h5" stroke={d('#fff3c4')} strokeWidth="1.8" strokeLinecap="round" /></>,
  'trail-map': ({ f, d, ink }) => <><path d="M4 10 L17 6 L31 10 L44 6 V38 L31 42 L17 38 L4 42 Z" fill={f('#fff1cf')} stroke={f('#b59a6a')} strokeWidth="2" strokeLinejoin="round" /><path d="M17 6 V38 M31 10 V42" stroke={d('#d8c39a')} strokeWidth="1.6" /><path d="M9 34 C14 26 20 30 24 22 S 34 16 37 14" stroke={d('#d64545')} strokeWidth="2" strokeDasharray="2 3" fill="none" strokeLinecap="round" />{!ink && <path d="M35 11 l4 4 M39 11 l-4 4" stroke="#d64545" strokeWidth="2.2" strokeLinecap="round" />}</>,
  'alphabet-stone': ({ f, ink }) => <><path d="M8 34 C6 22 14 12 26 12 C38 12 42 22 40 32 C38 40 30 42 22 42 C14 42 9 40 8 34 Z" fill={f('#b9b0a2')} stroke={f('#7d7466')} strokeWidth="2" />{!ink && <text x="24" y="33" textAnchor="middle" fontSize="16" fontWeight="800" fill="#fff">A</text>}</>,
  'snow-crystal': ({ f, d }) => <><path d="M24 4 V44 M6.7 14 L41.3 34 M6.7 34 L41.3 14" stroke={f('#7fc4ef')} strokeWidth="4" strokeLinecap="round" /><path d="M24 4 V44 M6.7 14 L41.3 34 M6.7 34 L41.3 14" stroke={d('#e9f7ff')} strokeWidth="1.4" strokeLinecap="round" /><path d="M19 8 L24 13 L29 8 M19 40 L24 35 L29 40" stroke={f('#4a8fb5')} strokeWidth="2" fill="none" strokeLinecap="round" /><path d="M24 17 L30 20.5 V27.5 L24 31 L18 27.5 V20.5 Z" fill={f('#cdeaff')} stroke={f('#4a8fb5')} strokeWidth="2" strokeLinejoin="round" /></>,
  /* 별빛 하늘 */
  'firefly-jar': ({ f, d, ink }) => <><rect x="14" y="4" width="20" height="7" rx="2" fill={f('#c48a52')} stroke={f('#8a5a2b')} strokeWidth="2" /><path d="M14 11 C10 14 9 18 9 22 V38 C9 41 12 44 15 44 H33 C36 44 39 41 39 38 V22 C39 18 38 14 34 11 Z" fill={f('#3c4a8a')} stroke={f('#26306b')} strokeWidth="2" strokeLinejoin="round" /><path d="M13 22 V36" stroke={d('#8a97d8')} strokeWidth="2" strokeLinecap="round" />{!ink && <><circle cx="21" cy="24" r="3" fill="#fff59d" /><circle cx="30" cy="31" r="2.6" fill="#ffe27a" /><circle cx="22" cy="36" r="2" fill="#fff59d" /><circle cx="31" cy="20" r="1.8" fill="#ffe27a" /></>}</>,
  'moon-balloon': ({ f, d }) => <><path d="M30 6 C20 6 13 13 13 22 C13 31 20 38 30 38 C23 34 20 28 20 22 C20 16 23 10 30 6 Z" fill={f('#ffd84d')} stroke={f('#d4a017')} strokeWidth="2" strokeLinejoin="round" /><path d="M20 38 L18 41 H24 Z" fill={f('#d4a017')} /><path d="M21 41 C17 44 25 45 21 48" stroke={f('#7d7466')} strokeWidth="1.6" fill="none" /><path d="M18 17 C18 14 20 12 22 11" stroke={d('#fff6c8')} strokeWidth="2.2" strokeLinecap="round" fill="none" /></>,
  'star-piece': ({ f, ink }) => <><path d="M24 4 L29 17 L43 18 L32 27 L36 41 L24 33 L12 41 L16 27 L5 18 L19 17 Z" fill={f('#ffd84d')} stroke={f('#d4a017')} strokeWidth="2" strokeLinejoin="round" /><path d="M19 22 l3 -3" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" opacity={ink ? 0 : 0.9} /></>,
  'star-chart': ({ f, d }) => <><rect x="5" y="6" width="38" height="36" rx="4" fill={f('#2c2a4a')} stroke={f('#5b6fe0')} strokeWidth="2" /><path d="M11 32 L18 20 L27 25 L34 13 L38 22" stroke={d('#9fb0ff')} strokeWidth="1.6" fill="none" /><circle cx="11" cy="32" r="2.4" fill={d('#ffe27a')} /><circle cx="18" cy="20" r="2.4" fill={d('#ffe27a')} /><circle cx="27" cy="25" r="2.4" fill={d('#ffe27a')} /><circle cx="34" cy="13" r="2.4" fill={d('#ffe27a')} /><circle cx="38" cy="22" r="2" fill={d('#ffe27a')} /></>,
  'rainbow-comet': ({ f, d, ink }) => <><path d="M4 40 C14 34 22 28 30 20" stroke={f('#ff8fa3')} strokeWidth="4" strokeLinecap="round" fill="none" /><path d="M8 44 C18 38 26 32 33 24" stroke={f('#ffd84d')} strokeWidth="4" strokeLinecap="round" fill="none" /><path d="M2 34 C12 30 20 24 27 17" stroke={f('#7fc4ef')} strokeWidth="4" strokeLinecap="round" fill="none" /><circle cx="35" cy="14" r="9" fill={f('#fff6c8')} stroke={f('#d4a017')} strokeWidth="2" /><path d="M32 11 l2 -2" stroke={d('#d4a017')} strokeWidth="2" strokeLinecap="round" />{!ink && <path d="M44 28 l1.2 3 3 1.2 -3 1.2 -1.2 3 -1.2 -3 -3 -1.2 3 -1.2 Z" fill="#fff6c8" stroke="#d4a017" strokeWidth="1" />}</>,
  /* 노래 마을 */
  'little-bell': ({ f }) => <><path d="M24 6 C16 6 12 14 12 22 C12 30 10 33 7 36 H41 C38 33 36 30 36 22 C36 14 32 6 24 6 Z" fill={f('#f0b429')} stroke={f('#b7791f')} strokeWidth="2" /><circle cx="24" cy="40" r="4" fill={f('#b7791f')} /><rect x="22" y="2" width="4" height="5" rx="1.5" fill={f('#b7791f')} /></>,
  'little-mic': ({ f, d }) => <><circle cx="27" cy="15" r="10" fill={f('#d9d4cc')} stroke={f('#7d7466')} strokeWidth="2" /><path d="M20 12 h14 M20 18 h14 M27 6 v18" stroke={d('#9c958a')} strokeWidth="1.4" /><path d="M21 23 L9 41 C8 43 10 45 12 44 L29 26" fill={f('#ff8f6b')} stroke={f('#c4553a')} strokeWidth="2" strokeLinejoin="round" /><path d="M14 38 L22 28" stroke={d('#ffd0c4')} strokeWidth="1.8" strokeLinecap="round" /></>,
  'song-book': ({ f, d }) => <><path d="M24 12 C18 8 10 8 4 10 V40 C10 38 18 38 24 42 Z" fill={f('#fff6e3')} stroke={f('#c4553a')} strokeWidth="2" strokeLinejoin="round" /><path d="M24 12 C30 8 38 8 44 10 V40 C38 38 30 38 24 42 Z" fill={f('#fff6e3')} stroke={f('#c4553a')} strokeWidth="2" strokeLinejoin="round" /><path d="M11 30 V19 l6 -2 V28" stroke={d('#c4553a')} strokeWidth="1.8" fill="none" /><circle cx="9.5" cy="30" r="2" fill={d('#c4553a')} /><circle cx="15.5" cy="28" r="2" fill={d('#c4553a')} /><path d="M29 18 h10 M29 24 h10 M29 30 h7" stroke={d('#e0b9a8')} strokeWidth="1.8" strokeLinecap="round" /></>,
  'note-stamp': ({ f, d }) => <><circle cx="24" cy="8" r="5" fill={f('#c48a52')} stroke={f('#8a5a2b')} strokeWidth="2" /><path d="M21 12 H27 L28 22 H20 Z" fill={f('#c48a52')} stroke={f('#8a5a2b')} strokeWidth="2" strokeLinejoin="round" /><rect x="8" y="22" width="32" height="10" rx="3" fill={f('#ff8f6b')} stroke={f('#c4553a')} strokeWidth="2" /><path d="M18 44 V36 l10 -2 V42" stroke={f('#c4553a')} strokeWidth="2" fill="none" /><circle cx="16" cy="44" r="2.4" fill={f('#c4553a')} /><circle cx="26" cy="42" r="2.4" fill={f('#c4553a')} /><path d="M12 27 h24" stroke={d('#ffd0c4')} strokeWidth="1.8" strokeLinecap="round" /></>,
  'golden-trumpet': ({ f, d, ink }) => <><path d="M4 22 H28 L42 12 V36 L28 26 H4 Z" fill={f('#f0c040')} stroke={f('#b7791f')} strokeWidth="2" strokeLinejoin="round" /><rect x="10" y="14" width="4" height="8" rx="1.5" fill={f('#b7791f')} /><rect x="17" y="14" width="4" height="8" rx="1.5" fill={f('#b7791f')} /><path d="M6 24 H27" stroke={d('#fff3c4')} strokeWidth="1.8" strokeLinecap="round" />{!ink && <path d="M44 4 l1.2 3 3 1.2 -3 1.2 -1.2 3 -1.2 -3 -3 -1.2 3 -1.2 Z" fill="#fff6c8" stroke="#d4a017" strokeWidth="1" />}</>,
}

/** 기념품 그림 — 종류(id)마다 하나. found=false 면 회색 실루엣. 모르는 id 는 별 조각 모양. */
export function SouvenirArt({ id, found = true }: { id: string; found?: boolean }) {
  const ink = found ? undefined : '#cfc6b6'
  const paint: Paint = { f: color => ink ?? color, d: color => (ink ? '#fff' : color), ink }
  const body = (SOUVENIR_BODIES[id] ?? SOUVENIR_BODIES['star-piece'])(paint)
  return <svg viewBox="0 0 48 48" className="play-souvenir-art" data-clay={found || undefined} aria-hidden="true" focusable="false"><Clay off={!found}>{body}</Clay></svg>
}

/** 기념품 그림이 있는 id 목록(테스트·누락 확인용) */
export const SOUVENIR_ART_IDS: readonly string[] = Object.keys(SOUVENIR_BODIES)

/** 엽서 사진 속 장소 풍경 — 빌려 쓴 바탕 원화 위에 그 곳만의 앞풍경과 하늘(해·노을·달·별)을 겹친다. */
export function PlaceScenery({ place, time, color }: { place: PlaceId; time: ShotTime; color: string }) {
  const sky = time === 'night'
    ? <><path d="M170 16 a12 12 0 1 0 8 22 a10 10 0 1 1 -8 -22 Z" fill="#fff4c2" /><circle cx="30" cy="14" r="1.6" fill="#fff" /><circle cx="64" cy="26" r="1.2" fill="#fff" /><circle cx="120" cy="12" r="1.8" fill="#fff" /><circle cx="146" cy="34" r="1.2" fill="#fff" /><circle cx="92" cy="30" r="1" fill="#fff" /></>
    : time === 'sunset'
      ? <circle cx="160" cy="62" r="16" fill="#ff9d5c" opacity="0.85" />
      : <><circle cx="34" cy="22" r="12" fill="#fff3a6" opacity="0.9" /><path d="M120 24 q8 -10 18 -2 q10 -4 14 6 h-34 Z" fill="#fff" opacity="0.85" /></>
  const land = {
    'word-forest': <><path d="M0 150 V112 L10 84 L20 112 V150 Z" fill="#2f7d48" /><path d="M14 150 V104 L28 66 L42 104 V150 Z" fill="#3e9a5a" /><path d="M164 150 V102 L178 68 L192 102 V150 Z" fill="#3e9a5a" /><path d="M186 150 V114 L196 88 L206 114 V150 Z" fill="#2f7d48" /><circle cx="150" cy="122" r="5" fill={color} /><circle cx="60" cy="134" r="4" fill="#ffe27a" /></>,
    'sound-beach': <><path d="M0 128 Q 25 118 50 128 T 100 128 T 150 128 T 200 128 V150 H0 Z" fill="#4fb3e8" opacity="0.75" /><path d="M0 136 Q 25 128 50 136 T 100 136 T 150 136 T 200 136" stroke="#fff" strokeWidth="2" fill="none" /><path d="M150 112 l14 -22 l14 22 Z" fill="#ff8fa3" /><path d="M164 90 V136" stroke="#8a5a2b" strokeWidth="2" /></>,
    'story-castle': <><path d="M0 150 V118 h10 v-6 h8 v6 h10 v-6 h8 v6 h10 V150 Z" fill="#b8a6e0" /><path d="M154 150 V112 h8 v-6 h8 v6 h8 v-6 h8 v6 h14 V150 Z" fill="#b8a6e0" /><path d="M168 106 V84 l6 -10 l6 10 V106" fill={color} /><path d="M174 74 v-10 l8 3 l-8 3" fill="#ff8fa3" /></>,
    'letter-mountain': <><path d="M-10 150 L40 70 L70 110 L100 60 L150 130 L170 96 L215 150 Z" fill="#c7b38a" opacity="0.8" /><path d="M32 82 L40 70 L48 82 Z M92 72 L100 60 L108 72 Z" fill="#fff" /><text x="70" y="138" fontSize="14" fontWeight="800" fill="#fff" opacity="0.8">A B C</text></>,
    'star-sky': <><path d="M0 150 C30 126 60 140 80 132 C110 120 140 140 200 124 V150 Z" fill="#3c4a8a" opacity="0.7" /><path d="M24 70 q10 -10 22 -2 q10 -6 16 4 h-38 Z" fill="#fff" opacity="0.6" /><path d="M150 52 l3 7 7 1 -5 5 1 7 -6 -4 -6 4 1 -7 -5 -5 7 -1 Z" fill="#ffe27a" /></>,
    'song-village': <><path d="M0 150 V118 L16 102 L32 118 V150 Z" fill="#fff1e0" /><path d="M-2 118 L16 98 L34 118 Z" fill="#c4553a" /><path d="M160 150 V114 L178 96 L196 114 V150 Z" fill="#fff1e0" /><path d="M158 114 L178 92 L198 114 Z" fill={color} /><path d="M100 40 v12 a4 4 0 1 1 -2 -3 M120 52 v10 a4 4 0 1 1 -2 -3" stroke="#3a2e1c" strokeWidth="2" fill="none" opacity="0.6" /></>,
  }[place]
  return <svg className="play-postcard-scenery" viewBox="0 0 200 150" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">{sky}{land}</svg>
}

/** 엽서 소품 — 동료 옆에 놓는 작은 물건 */
export function ShotPropArt({ prop }: { prop: ShotProp }) {
  const body = {
    backpack: <><rect x="8" y="10" width="24" height="26" rx="7" fill="#e0a526" stroke="#8a5a2b" strokeWidth="2" /><rect x="12" y="22" width="16" height="10" rx="3" fill="#f6c766" stroke="#8a5a2b" strokeWidth="2" /><path d="M14 10 C14 4 26 4 26 10" stroke="#8a5a2b" strokeWidth="2.4" fill="none" /></>,
    camera: <><rect x="4" y="12" width="32" height="22" rx="5" fill="#4a4036" stroke="#2c2418" strokeWidth="2" /><rect x="10" y="8" width="10" height="6" rx="2" fill="#4a4036" /><circle cx="20" cy="23" r="7" fill="#9ad0ec" stroke="#fff" strokeWidth="2.4" /><circle cx="31" cy="17" r="2" fill="#ffe27a" /></>,
    lantern: <><path d="M20 2 V8" stroke="#4a4036" strokeWidth="2" /><path d="M12 8 H28 L26 12 H14 Z" fill="#4a4036" /><rect x="11" y="12" width="18" height="20" rx="6" fill="#ffe27a" stroke="#c98f1e" strokeWidth="2" /><circle cx="20" cy="22" r="4" fill="#fff8d6" /><path d="M13 32 H27 L25 36 H15 Z" fill="#4a4036" /></>,
    umbrella: <><path d="M4 18 C6 6 34 6 36 18 Z" fill="#ff8fa3" stroke="#c4553a" strokeWidth="2" strokeLinejoin="round" /><path d="M14 18 C14 10 26 10 26 18" stroke="#fff" strokeWidth="2" fill="none" /><path d="M20 18 V36" stroke="#8a5a2b" strokeWidth="2.4" strokeLinecap="round" /></>,
    kite: <><path d="M20 2 L34 16 L20 30 L6 16 Z" fill="#7fc4ef" stroke="#2b6cb0" strokeWidth="2" strokeLinejoin="round" /><path d="M20 2 V30 M6 16 H34" stroke="#fff" strokeWidth="1.6" /><path d="M20 30 C16 34 24 36 20 40" stroke="#c4553a" strokeWidth="2" fill="none" /></>,
    map: <><path d="M4 8 L14 5 L26 8 L36 5 V32 L26 35 L14 32 L4 35 Z" fill="#fff1cf" stroke="#b59a6a" strokeWidth="2" strokeLinejoin="round" /><path d="M9 28 C14 20 22 24 30 12" stroke="#d64545" strokeWidth="2" strokeDasharray="2 3" fill="none" /></>,
    flag: <><path d="M10 38 V4" stroke="#6b4520" strokeWidth="2.6" strokeLinecap="round" /><path d="M11 5 L34 11 L11 18 Z" fill="#d64545" stroke="#9c2f2f" strokeWidth="2" strokeLinejoin="round" /></>,
    balloon: <><ellipse cx="20" cy="14" rx="11" ry="13" fill="#ff8f6b" stroke="#c4553a" strokeWidth="2" /><path d="M15 8 C16 6 18 5 20 5" stroke="#fff" strokeWidth="2" strokeLinecap="round" fill="none" /><path d="M20 27 C16 32 24 34 20 40" stroke="#7d7466" strokeWidth="1.6" fill="none" /></>,
  }[prop]
  return <svg viewBox="0 0 40 40" aria-hidden="true" focusable="false"><Clay soft={1.3}>{body}</Clay></svg>
}

/** 동료 기분 표시 — 머리 위 작은 기호(반짝·음표·하트·졸음·미소) */
export function ShotMoodArt({ mood }: { mood: ShotMood }) {
  const body = {
    smile: <><circle cx="20" cy="20" r="14" fill="#fff8ea" stroke="#3a2e1c" strokeWidth="2" /><circle cx="15" cy="17" r="1.8" fill="#3a2e1c" /><circle cx="25" cy="17" r="1.8" fill="#3a2e1c" /><path d="M13 23 q7 7 14 0" stroke="#3a2e1c" strokeWidth="2" fill="none" strokeLinecap="round" /></>,
    wow: <><path d="M20 3 l3 10 10 3 -10 3 -3 10 -3 -10 -10 -3 10 -3 Z" fill="#ffe27a" stroke="#c98f1e" strokeWidth="1.6" strokeLinejoin="round" /><path d="M33 26 l1.4 4 4 1.4 -4 1.4 -1.4 4 -1.4 -4 -4 -1.4 4 -1.4 Z" fill="#fff6c8" stroke="#c98f1e" strokeWidth="1" /></>,
    sing: <><path d="M14 30 V10 l16 -4 V26" stroke="#3a2e1c" strokeWidth="2.6" fill="none" strokeLinejoin="round" /><ellipse cx="11" cy="30" rx="4" ry="3.2" fill="#3a2e1c" /><ellipse cx="27" cy="26" rx="4" ry="3.2" fill="#3a2e1c" /></>,
    sleepy: <><text x="8" y="30" fontSize="16" fontWeight="800" fill="#5b6fe0" stroke="#fff" strokeWidth="0.6">z</text><text x="20" y="20" fontSize="12" fontWeight="800" fill="#5b6fe0" stroke="#fff" strokeWidth="0.6">z</text></>,
    heart: <path d="M20 34 C8 26 4 18 8 12 C12 6 18 8 20 13 C22 8 28 6 32 12 C36 18 32 26 20 34 Z" fill="#ff6b8a" stroke="#c4334f" strokeWidth="2" strokeLinejoin="round" />,
  }[mood]
  return <svg viewBox="0 0 40 40" aria-hidden="true" focusable="false"><Clay soft={1.3}>{body}</Clay></svg>
}

/** 장소 표지(섬 지도·앨범·엽서 사진) — 점토 입체감 + 바닥 그림자. 잠긴 곳은 회색으로 받아 그대로 그린다. */
export function PlaceLandmark({ place, color, flat }: { place: PlaceId; color: string; flat?: boolean }) {
  const body = {
    'word-forest': <><rect x="28" y="40" width="8" height="16" rx="2" fill="#8a5a2b" /><circle cx="18" cy="38" r="11" fill={color} opacity="0.8" /><circle cx="46" cy="38" r="11" fill={color} opacity="0.8" /><circle cx="32" cy="26" r="18" fill={color} /><text x="32" y="31" textAnchor="middle" fontSize="11" fontWeight="700" fill="#fff">ABC</text></>,
    'sound-beach': <><path d="M4 46 Q 18 36 32 46 T 60 46 V 58 H 4 Z" fill={color} /><path d="M18 40 Q 32 8 46 40 Z" fill="#ffd9b8" stroke="#d99a6c" strokeWidth="2" /><path d="M24 40 L32 18 M32 40 V18 M40 40 L32 18" stroke="#d99a6c" strokeWidth="2" /></>,
    'story-castle': <><rect x="12" y="24" width="40" height="32" fill={color} /><rect x="8" y="14" width="12" height="16" fill={color} /><rect x="44" y="14" width="12" height="16" fill={color} /><path d="M8 14 L14 4 L20 14 Z M44 14 L50 4 L56 14 Z" fill="#ff8fa3" /><path d="M26 56 V42 a6 6 0 0 1 12 0 V56 Z" fill="#5a3d8a" /></>,
    'letter-mountain': <><path d="M2 56 L24 12 L38 36 L46 24 L62 56 Z" fill={color} /><path d="M18 24 L24 12 L30 24 Z" fill="#fff" /><text x="32" y="50" textAnchor="middle" fontSize="13" fontWeight="700" fill="#fff">A b</text></>,
    'star-sky': <><circle cx="32" cy="32" r="24" fill={color} /><path d="M32 14 l5 11 12 1 -9 8 3 12 -11 -7 -11 7 3 -12 -9 -8 12 -1 Z" fill="#ffe27a" /><circle cx="14" cy="16" r="2" fill="#fff" /><circle cx="50" cy="48" r="2" fill="#fff" /></>,
    'song-village': <><path d="M8 34 L22 20 L36 34 Z" fill="#c4553a" /><rect x="12" y="34" width="20" height="20" fill="#fff1e0" /><path d="M30 30 L44 16 L58 30 Z" fill={color} /><rect x="34" y="30" width="20" height="24" fill="#fff1e0" /><path d="M42 6 v12 a4 4 0 1 1 -2 -3" stroke="#3a2e1c" strokeWidth="2.5" fill="none" /></>,
  }[place]
  return <svg viewBox="0 0 64 60" className="play-isle-art" aria-hidden="true" focusable="false">
    <ellipse cx="32" cy="57.5" rx="24" ry="2.5" fill="#3a2410" opacity="0.14" />
    <Clay soft={2} off={flat}>{body}</Clay>
  </svg>
}

/** 배지 메달 — 곳 배지(그 곳 색 + 별)와 세계 탐험가(무지개 테 + 지구). 못 받은 배지는 회색 실루엣. */
export function BadgeArt({ kind, color = '#f0b429', earned = true }: { kind: PlaceId | 'world'; color?: string; earned?: boolean }) {
  const grad = useSvgId('badge')
  const ink = earned ? undefined : '#cfc6b6'
  const world = kind === 'world'
  const face = ink ?? `url(#${grad})`
  const medal = <>
    <path d="M15 27 L9 45 L15 41.5 L19 46 L24 30 Z" fill={ink ?? (world ? '#5b6fe0' : '#d64545')} />
    <path d="M33 27 L39 45 L33 41.5 L29 46 L24 30 Z" fill={ink ?? (world ? '#4fb3e8' : '#b83a3a')} />
    {world && earned && <circle cx="24" cy="20" r="17" fill="none" stroke="#ff8fa3" strokeWidth="2" />}
    {world && earned && <circle cx="24" cy="20" r="15.4" fill="none" stroke="#ffd84d" strokeWidth="1.6" />}
    <circle cx="24" cy="20" r={world ? 14 : 16} fill={face} stroke={ink ?? '#b7791f'} strokeWidth="2" />
    {world
      ? <><circle cx="24" cy="20" r="9" fill={ink ? '#fff' : '#7fc4ef'} opacity={ink ? 0.6 : 1} /><path d="M18 16 q4 -2 6 1 q2 3 -2 5 q-3 1 -4 -2 Z M26 22 q3 -1 5 1 q-1 4 -4 4 Z" fill={ink ? '#cfc6b6' : '#5fbf7a'} /><path d="M15 20 H33 M24 11 V29" stroke="#fff" strokeWidth="1" opacity="0.7" /></>
      : <><circle cx="24" cy="20" r="11.5" fill="none" stroke="#fff" strokeWidth="1.4" strokeDasharray="2 2.4" opacity="0.8" /><path d="M24 11 l2.9 6 6.6 .8 -4.9 4.5 1.3 6.5 -5.9 -3.3 -5.9 3.3 1.3 -6.5 -4.9 -4.5 6.6 -.8 Z" fill={ink ? '#fff' : '#fff6c8'} stroke={ink ? 'none' : '#d4a017'} strokeWidth="1" strokeLinejoin="round" /></>}
  </>
  return <svg viewBox="0 0 48 48" className="play-badge-art" data-earned={earned || undefined} aria-hidden="true" focusable="false">
    {earned && <defs><radialGradient id={grad} cx="35%" cy="30%" r="75%"><stop offset="0" stopColor="#ffffff" stopOpacity="0.9" /><stop offset="0.35" stopColor={world ? '#ffe27a' : color} /><stop offset="1" stopColor={world ? '#e0a526' : color} /></radialGradient></defs>}
    <Clay soft={1.6} off={!earned}>{medal}</Clay>
  </svg>
}
