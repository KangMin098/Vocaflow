// apps/web/src/components/kids/MuseumSpecimen.tsx
// 낱말 박물관 진열품 그림. 검토된 낱말 그림이 있으면 그 그림(KidsFigure), 색·수 낱말은 실제 색 견본·숫자,
// 분류표에 있는 낱말은 대분류 아이콘 + 철자 라벨의 「주제 표본」, 분류를 모르는 낱말은 중립 「낱말 카드」로 그린다.
// 주제 표본은 낱말 그림이 아니라 분류 표시다 — 같은 분류 낱말은 같은 아이콘을 쓰고 철자 라벨로 구별한다.
// 관장 부엉이는 장터 부엉이(PlayMarket OwlKeeper)와 같은 원작 캐릭터 그림에 나비넥타이만 더했다.
import type { ReactNode } from 'react'
import { PLAY_WORDS } from '@/lib/play-content/words'
import { specimenOf, type SpecimenTopicId } from '@/lib/play-content/museum-specimen'
import { KidsFigure } from './KidsFigure'

const INK = '#3A3530'

/** 분류마다 액자 바탕색 · 아이콘 색 */
const TOPIC_TINT: Record<SpecimenTopicId, { bg: string; fill: string }> = {
  animal: { bg: '#EAF4DF', fill: '#B07A45' },
  food: { bg: '#FFF0DF', fill: '#F2F2F2' },
  place: { bg: '#E7EFFA', fill: '#E58F5A' },
  action: { bg: '#E3F3FA', fill: '#2F8FB8' },
  feeling: { bg: '#FCE8EF', fill: '#E0577E' },
  describe: { bg: '#F1ECFA', fill: '#8E74C9' },
  nature: { bg: '#E4F3EC', fill: '#4E9C6B' },
  body: { bg: '#FDEEE3', fill: '#F0BE96' },
  people: { bg: '#FFF4DA', fill: '#D99A3A' },
  clothes: { bg: '#E8F0FB', fill: '#4F7FD1' },
  transport: { bg: '#FFF6D6', fill: '#F2C230' },
  school: { bg: '#FFF7E3', fill: '#F2B632' },
  home: { bg: '#F4EEE6', fill: '#C98F5A' },
  toy: { bg: '#FDEBE7', fill: '#E8584A' },
  time: { bg: '#ECEFF6', fill: '#FFFFFF' },
}

/** 분류 아이콘(100×100 안의 위쪽 0~66 영역) */
function TopicIcon({ topic, fill }: { topic: SpecimenTopicId; fill: string }): ReactNode {
  const s = { stroke: INK, strokeWidth: 3, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const }
  switch (topic) {
    case 'animal':
      return <g {...s} fill={fill}><ellipse cx="50" cy="44" rx="15" ry="12" /><ellipse cx="31" cy="30" rx="6" ry="8" /><ellipse cx="44" cy="20" rx="6" ry="8" /><ellipse cx="57" cy="20" rx="6" ry="8" /><ellipse cx="69" cy="30" rx="6" ry="8" /></g>
    case 'food':
      return <g {...s}><circle cx="50" cy="36" r="22" fill={fill} /><circle cx="50" cy="36" r="13" fill="#FFFFFF" /><path d="M18 18 v14 M14 18 v8 q0 6 4 6 q4 0 4-6 v-8 M18 32 v24" fill="none" /><path d="M82 18 q6 10 0 20 v18" fill="none" /></g>
    case 'place':
      return <g {...s}><path d="M22 34 L50 12 L78 34" fill="#C8574A" /><rect x="28" y="33" width="44" height="28" fill={fill} /><rect x="45" y="44" width="11" height="17" fill="#6B4A2A" /><rect x="32" y="39" width="9" height="8" fill="#BFE3F5" /></g>
    case 'action':
      return <g {...s} fill="none"><path d="M24 50 q16 -36 46 -26" stroke={fill} strokeWidth={6} /><path d="M62 14 l10 10 -13 6" stroke={fill} strokeWidth={6} /><path d="M14 30 h12 M10 40 h12 M16 20 h10" /></g>
    case 'feeling':
      return <path {...s} fill={fill} d="M50 60 C20 42 18 22 32 16 C41 12 48 18 50 24 C52 18 59 12 68 16 C82 22 80 42 50 60 Z" />
    case 'describe':
      return <g {...s}><circle cx="44" cy="32" r="17" fill="#FFFFFF" /><circle cx="44" cy="32" r="17" fill={fill} fillOpacity={0.25} /><path d="M56 44 L72 60" strokeWidth={7} stroke={fill} /><path d="M56 44 L72 60" fill="none" /><path d="M36 26 q4 -5 10 -4" fill="none" stroke="#FFFFFF" /></g>
    case 'nature':
      return <g {...s}><path d="M10 60 L36 22 L52 44 L64 30 L90 60 Z" fill={fill} /><path d="M36 22 L42 31 L31 31 Z" fill="#FFFFFF" /><path d="M58 18 q0 -8 8 -8 q4 -6 11 -2 q8 0 8 8 q0 6 -6 6 h-16 q-5 0 -5 -4 Z" fill="#FFFFFF" /></g>
    case 'body':
      return <g {...s} fill={fill}><path d="M34 62 q-4 -14 -2 -26 v-18 q0 -5 5 -5 q5 0 5 5 v14 v-20 q0 -5 5 -5 q5 0 5 5 v20 v-17 q0 -5 5 -5 q5 0 5 5 v19 v-12 q0 -5 5 -5 q5 0 5 5 v22 q0 14 -8 22 Z" /></g>
    case 'people':
      return <g {...s} fill={fill}><circle cx="36" cy="24" r="10" /><path d="M18 62 q0 -24 18 -24 q18 0 18 24 Z" /><circle cx="66" cy="28" r="8" fill="#8CC3DD" /><path d="M52 62 q0 -20 14 -20 q14 0 14 20 Z" fill="#8CC3DD" /></g>
    case 'clothes':
      return <path {...s} fill={fill} d="M36 12 L22 18 L10 32 L20 40 L28 34 L28 62 L72 62 L72 34 L80 40 L90 32 L78 18 L64 12 Q50 22 36 12 Z" />
    case 'transport':
      return <g {...s}><rect x="14" y="16" width="72" height="38" rx="8" fill={fill} /><rect x="20" y="22" width="16" height="12" fill="#BFE3F5" /><rect x="42" y="22" width="16" height="12" fill="#BFE3F5" /><rect x="64" y="22" width="16" height="12" fill="#BFE3F5" /><circle cx="30" cy="56" r="7" fill="#3A3530" /><circle cx="70" cy="56" r="7" fill="#3A3530" /></g>
    case 'school':
      return <g {...s}><path d="M20 58 L26 44 L64 8 L76 20 L38 56 Z" fill={fill} /><path d="M20 58 L26 44 L34 52 Z" fill="#F4D9B0" /><path d="M64 8 L76 20" stroke="#E58F9E" strokeWidth={8} /><path d="M64 8 L76 20" fill="none" /></g>
    case 'home':
      return <g {...s}><path d="M32 14 L68 14 L78 36 L22 36 Z" fill={fill} /><path d="M50 36 V54" fill="none" /><rect x="36" y="54" width="28" height="7" rx="3" fill="#8A6A4A" /></g>
    case 'toy':
      return <g {...s}><circle cx="50" cy="36" r="24" fill={fill} /><path d="M28 28 q22 10 44 0 M28 46 q22 -10 44 0" fill="none" stroke="#FFFFFF" strokeWidth={4} /><circle cx="50" cy="36" r="24" fill="none" /></g>
    case 'time':
      return <g {...s}><circle cx="50" cy="36" r="25" fill={fill} /><path d="M50 36 V20 M50 36 L62 42" fill="none" strokeWidth={4} />{[0, 3, 6, 9].map(h => <circle key={h} cx={50 + 19 * Math.sin((h * Math.PI) / 6)} cy={36 - 19 * Math.cos((h * Math.PI) / 6)} r={1.8} fill={INK} stroke="none" />)}</g>
  }
}

/** 철자 띠: 낱말이 길면 글자 간격을 줄여 띠 안에 맞춘다 */
function WordBand({ word, y = 70 }: { word: string; y?: number }) {
  const long = word.length > 7
  return <g>
    <rect x="6" y={y} width="88" height="24" rx="6" fill="#FFFAF1" stroke={INK} strokeWidth={2} />
    <text x="50" y={y + 17} textAnchor="middle" fontSize={long ? 15 : 17} fontWeight={800} fill="#2A1E16" fontFamily="inherit" {...(long ? { textLength: 80, lengthAdjust: 'spacingAndGlyphs' } : {})}>{word}</text>
  </g>
}

/**
 * 진열품 그림. word 가 빈 칸(새 낱말관 빈 칸·문턱 방식 칸)이면 filled 에 따라 「기억 표본」 또는 빈 액자.
 * 장식 그림이다(aria-hidden) — 낱말과 뜻은 옆 라벨이 읽어 준다.
 */
export function SpecimenArt({ word, size, filled = true }: { word: string; size: number; filled?: boolean }) {
  const specimen = specimenOf(word)
  const box = (kind: string, children: ReactNode, bg = '#FFFAF1') =>
    <svg className="play-museum-specimen" data-specimen={kind} width={size} height={size} viewBox="0 0 100 100" aria-hidden="true">
      <rect x="2" y="2" width="96" height="96" rx="14" fill={bg} />
      {children}
    </svg>
  switch (specimen.kind) {
    case 'picture':
      return <span className="play-museum-specimen" data-specimen="picture"><KidsFigure word={PLAY_WORDS[specimen.word]} size={size} /></span>
    case 'color':
      return box('color', <><path d="M28 12 Q50 4 74 14 L84 44 Q76 66 50 64 Q20 62 16 42 Z" fill={specimen.hex} stroke={INK} strokeWidth={3} strokeLinejoin="round" /><WordBand word={specimen.word} /></>)
    case 'number':
      return box('number', <><text x="50" y="54" textAnchor="middle" fontSize={specimen.value >= 100 ? 36 : 46} fontWeight={900} fill="#227F88" stroke={INK} strokeWidth={1.5} fontFamily="inherit">{specimen.value}</text><WordBand word={specimen.word} /></>, '#FFFBE8')
    case 'topic': {
      const tint = TOPIC_TINT[specimen.topic]
      return box(`topic-${specimen.topic}`, <><TopicIcon topic={specimen.topic} fill={tint.fill} /><WordBand word={specimen.word} /></>, tint.bg)
    }
    case 'card':
      return box('card', <>
        <rect x="12" y="10" width="76" height="56" rx="6" fill="#FFFFFF" stroke={INK} strokeWidth={2.5} />
        <path d="M20 24 H80 M20 36 H80 M20 48 H80" stroke="#BFD7EA" strokeWidth={2} />
        <path d="M20 16 V60" stroke="#E8A0A0" strokeWidth={2} />
        <text x="54" y="44" textAnchor="middle" fontSize={22} fontWeight={900} fill="#8A5A1F" fontFamily="inherit">Aa</text>
        <WordBand word={specimen.word} />
      </>, '#F3EBDD')
    case 'blank':
      return filled
        ? box('memory', <>
          <circle cx="50" cy="40" r="26" fill="#F1C96A" stroke="#8A5A1F" strokeWidth={3} />
          <polygon points="50,22 55,35 69,35 58,43 62,57 50,49 38,57 42,43 31,35 45,35" fill="#FFFAF1" stroke="#8A5A1F" strokeWidth={2} strokeLinejoin="round" />
          <rect x="22" y="74" width="56" height="12" rx="6" fill="#E6D6BC" />
        </>, '#FFF4DC')
        : <svg className="play-museum-specimen" data-specimen="empty" width={size} height={size} viewBox="0 0 100 100" aria-hidden="true">
          <rect x="10" y="10" width="80" height="80" rx="14" fill="none" stroke="currentColor" strokeWidth={4} strokeDasharray="8 8" />
        </svg>
  }
}

/** 관장 부엉이 — 장터 부엉이와 같은 캐릭터(원작 SVG) + 나비넥타이. talking 이면 부리 옆에 말풍선 점이 반짝인다. */
export function MuseumOwl({ size = 84, talking = false }: { size?: number; talking?: boolean }) {
  return <svg className="play-museum-owl" data-talking={talking || undefined} width={size} height={size} viewBox="0 0 120 120" aria-hidden="true">
    <ellipse cx="60" cy="112" rx="34" ry="5" fill="rgba(0,0,0,0.18)" />
    <g className="play-museum-owl-body">
      <path d="M28 40 L36 18 L48 34 Z M92 40 L84 18 L72 34 Z" fill="#8a5a3c" />
      <ellipse cx="60" cy="68" rx="36" ry="40" fill="#a8714b" />
      <ellipse cx="60" cy="80" rx="22" ry="24" fill="#f1dcb8" />
      <path d="M48 88 q4 4 8 0 M58 96 q4 4 8 0" stroke="#c9a77c" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      <circle cx="45" cy="52" r="14" fill="#fff8ea" /><circle cx="75" cy="52" r="14" fill="#fff8ea" />
      <g className="play-museum-owl-eyes">
        <circle cx="46" cy="53" r="6" fill="#2b2118" /><circle cx="74" cy="53" r="6" fill="#2b2118" />
        <circle cx="48" cy="51" r="2" fill="#fff" /><circle cx="76" cy="51" r="2" fill="#fff" />
      </g>
      <circle cx="75" cy="52" r="15" fill="none" stroke="#c99a3a" strokeWidth="2.5" />
      <path d="M56 62 L60 70 L64 62 Z" fill="#f2b632" />
      <path d="M48 72 L58 77 L48 82 Z M72 72 L62 77 L72 82 Z" fill="#9c3a30" /><circle cx="60" cy="77" r="3.5" fill="#7a2a22" />
      <path d="M24 66 q-8 18 6 32 q6-14 2-30 Z" fill="#8a5a3c" />
      <path className="play-museum-owl-wing" d="M96 66 q8 18 -6 32 q-6-14 -2-30 Z" fill="#8a5a3c" />
      <path d="M30 34 q30 -16 60 0 l-4 6 q-26 -12 -52 0 Z" fill="#3f8a6a" />
    </g>
  </svg>
}
