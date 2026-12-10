// apps/web/src/components/kids/PlaySticker.tsx
// 유닛을 끝내면 받는 그림 스티커(자체 디자인 · 2026-12-11). 평면 원색 + 흰 오려낸 테두리 + 얼굴로 「모으고 싶은」 수집품이 되게 한다.
// 타사 캐릭터를 본뜨지 않는다. 장식이다(aria-hidden) — 라벨은 부모 요소가 갖는다.
const INK = '#2c2a4a'

function Face({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return <g transform={`translate(${x} ${y}) scale(${s})`}>
    <circle cx="-9" cy="0" r="4" fill={INK} /><circle cx="9" cy="0" r="4" fill={INK} />
    <circle cx="-7.6" cy="-1.4" r="1.3" fill="#fff" /><circle cx="10.4" cy="-1.4" r="1.3" fill="#fff" />
    <path d="M-6 7 Q0 13 6 7" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" />
    <circle cx="-15" cy="7" r="3.5" fill="#ff4f8b" opacity=".55" /><circle cx="15" cy="7" r="3.5" fill="#ff4f8b" opacity=".55" />
  </g>
}

const STICKERS = [
  // 해님
  <g key="sun"><g stroke="#ff9f1c" strokeWidth="9" strokeLinecap="round">{Array.from({ length: 8 }, (_, i) => <path key={i} d="M60 10 V22" transform={`rotate(${i * 45} 60 60)`} />)}</g><circle cx="60" cy="60" r="32" fill="#ffc93c" /><Face x={60} y={60} /></g>,
  // 고래
  <g key="whale"><path d="M14 66 C14 40 42 30 66 34 C90 38 102 54 100 70 C98 86 80 94 58 94 C34 94 14 86 14 66Z" fill="#2f80ed" /><path d="M24 74 C40 86 78 88 96 74 C92 88 76 94 58 94 C40 94 28 86 24 74Z" fill="#bfe0ff" /><path d="M96 54 L112 40 L110 62Z" fill="#2f80ed" /><path d="M50 30 C48 20 44 16 40 14 M50 30 C52 20 58 16 62 15" fill="none" stroke="#1fb5c9" strokeWidth="5" strokeLinecap="round" /><Face x={48} y={60} s={.85} /></g>,
  // 무지개 구름
  <g key="rainbow"><path d="M18 78 A42 42 0 0 1 102 78" fill="none" stroke="#ff4f8b" strokeWidth="10" /><path d="M28 78 A32 32 0 0 1 92 78" fill="none" stroke="#ffc93c" strokeWidth="10" /><path d="M38 78 A22 22 0 0 1 82 78" fill="none" stroke="#22b573" strokeWidth="10" /><g fill="#fff" stroke="#d8d4ee" strokeWidth="2"><circle cx="22" cy="84" r="14" /><circle cx="36" cy="88" r="12" /><circle cx="98" cy="84" r="14" /><circle cx="84" cy="88" r="12" /></g><Face x={60} y={58} s={.7} /></g>,
  // 로켓
  <g key="rocket"><path d="M60 10 C80 26 84 52 80 80 H40 C36 52 40 26 60 10Z" fill="#fff" stroke="#d8d4ee" strokeWidth="2" /><path d="M60 10 C70 18 76 28 78 38 H42 C44 28 50 18 60 10Z" fill="#ff4f8b" /><path d="M40 66 L24 90 L42 84Z M80 66 L96 90 L78 84Z" fill="#7b3fe4" /><path d="M48 82 Q60 112 72 82Z" fill="#ff9f1c" /><circle cx="60" cy="56" r="11" fill="#1fb5c9" stroke={INK} strokeWidth="3" /></g>,
  // 아이스크림
  <g key="icecream"><path d="M38 60 L60 108 L82 60Z" fill="#e8a45c" /><path d="M44 66 L76 66 M48 76 L72 76 M52 86 L68 86" stroke="#c9813d" strokeWidth="3" /><circle cx="60" cy="44" r="26" fill="#ff8fb5" /><path d="M34 52 Q40 62 46 54 Q52 64 60 54 Q68 64 74 54 Q80 62 86 52" fill="#ff8fb5" /><circle cx="60" cy="16" r="7" fill="#ff4f4f" /><Face x={60} y={44} s={.75} /></g>,
  // 별
  <g key="star"><path d="M60 10 L74 42 L108 45 L82 68 L90 102 L60 84 L30 102 L38 68 L12 45 L46 42Z" fill="#ffc93c" stroke="#ff9f1c" strokeWidth="4" strokeLinejoin="round" /><Face x={60} y={62} s={.85} /></g>,
]

export const PLAY_STICKER_COUNT = STICKERS.length

export function PlaySticker({ index, size = 140 }: { index: number; size?: number }) {
  const art = STICKERS[((index % STICKERS.length) + STICKERS.length) % STICKERS.length]
  return <svg className="play-sticker-art" width={size} height={size} viewBox="0 0 120 120" aria-hidden="true" focusable="false">
    <defs><filter id={`play-sticker-cut-${index}`} x="-20%" y="-20%" width="140%" height="140%"><feMorphology in="SourceAlpha" operator="dilate" radius="5" result="grow" /><feFlood floodColor="#fff" /><feComposite in2="grow" operator="in" result="edge" /><feMerge><feMergeNode in="edge" /><feMergeNode in="SourceGraphic" /></feMerge></filter></defs>
    <g filter={`url(#play-sticker-cut-${index})`}>{art}</g>
  </svg>
}
