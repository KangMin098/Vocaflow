// apps/web/src/components/kids/papercut/motion/blend-b/Kitchen.tsx
import { useEffect, useId, useState } from 'react'
import { duration, ease, leaf, stirring } from './kitchen-motion'

export type Paint = (name: string) => string
const palette = {
  gilt: ['#8d441e', '#f9a335', '#fff1a1', '#de7921', '#ffe688', '#874122'],
  cover: ['#0c524a', '#14857c', '#07403d', '#158f85', '#08373b'],
  edge: ['#b56434', '#f9c46a', '#ffecc1', '#b76e36', '#fff2b6', '#d69850', '#a15030'],
  sheet: ['#ae7140', '#ffe4ad', '#fff7d7', '#fff0b9', '#ffe9ad'],
  flip: ['#e8a55a', '#fff6dd', '#fff0bc', '#dd944d'],
  enamel: ['#7b241b', '#da4627', '#ff813e', '#cf301f', '#971c17', '#5e191e'],
  copper: ['#672c22', '#f7a34e', '#ffd58b', '#be5a27', '#67352d'],
  oak: ['#743419', '#e19b48', '#fdd781', '#a74e24'],
  fur: ['#ffe39a', '#d3883b', '#995025', '#562d25'],
  velvet: ['#ffd680', '#bd6330', '#6c311e'],
  cream: ['#fffde2', '#fff1bf', '#c08e5d'],
  sky: ['#36aebf', '#fff2b7'],
  sea: ['#64dbcd', '#167989', '#0d5068'],
  broth: ['#fff189', '#f79821', '#c14e12'],
  leaf: ['#c0de40', '#429344', '#246339'],
}
export function Stock({ id }: { id: string }) {
  return (
    <defs>
      {Object.entries(palette).map(([k, colors]) => {
        const stops = colors.map((color, i) => <stop key={i} offset={i / (colors.length - 1)} stopColor={color} />)
        const vertical = ['sky', 'sea', 'leaf', 'cream'].includes(k)
        return ['fur', 'broth', 'velvet'].includes(k) ? (
          <radialGradient key={k} id={id + k} cx=".32" cy=".2" r=".85">
            {stops}
          </radialGradient>
        ) : (
          <linearGradient key={k} id={id + k} x2={vertical ? 0 : 1} y2={vertical ? 1 : 0}>
            {stops}
          </linearGradient>
        )
      })}
      <radialGradient id={id + 'shadow'}>
        <stop stopColor="#381005" stopOpacity=".76" />
        <stop offset="1" stopColor="#4b1b0e" stopOpacity="0" />
      </radialGradient>
      <clipPath id={id + 'pot'}>
        <ellipse cx="200" cy="266" rx="125" ry="33" />
      </clipPath>
      <clipPath id={id + 'seaWindow'}>
        <path d="M227 181 Q296 144 365 167 L377 303 Q297 283 227 321Z" />
      </clipPath>
    </defs>
  )
}

function StoryBook({ t, p }: { t: number; p: Paint }) {
  const page = leaf(t)
  const spread =
    'M210 168Q135 114 30 148L9 342Q97 322 190 361Q210 379 230 361Q323 322 411 342L390 148Q285 114 210 168Z'
  const pop = ease((t - 0.36) / 0.53),
    water = 14 * pop
  return (
    <>
      <ellipse cx="210" cy="356" rx="209" ry="38" fill={p('shadow')} />
      <path
        d={spread}
        transform="translate(0 13)"
        fill="#083034"
        stroke="#54351c"
        strokeWidth="6"
        strokeLinejoin="round"
      />
      <path d={spread} fill={p('cover')} stroke={p('gilt')} strokeWidth="6" strokeLinejoin="round" />
      <path d="M10 354l4-30 31 24ZM410 354l-4-30 -31 24Z" fill={p('gilt')} />
      <path
        d="M177 355Q207 385 243 355L242 369Q205 397 176 366Z"
        fill={p('cover')}
        stroke={p('gilt')}
        strokeWidth="3"
      />
      {[1, -1].map((side) => (
        <g key={side} transform={side < 0 ? 'translate(420 0) scale(-1 1)' : undefined}>
          {[11, 8, 5, 2, 0].map((d, i) => (
            <path
              key={i}
              d="M210 163Q295 109 381 151L396 334Q297 301 210 350Z"
              transform={'translate(0 ' + d + ')'}
              stroke={i === 4 ? '#ffe59d' : '#a36630'}
              strokeWidth={i === 4 ? 2 : 1}
              fill={p(i === 4 ? 'sheet' : 'edge')}
            />
          ))}
          <path
            d="M219 171Q292 126 373 157L386 319Q302 298 220 336Z"
            stroke="#ca8e48"
            strokeWidth="2"
            fill="none"
          />
        </g>
      ))}
      <path d="M64 321L61 385L79 371L97 392L100 321Z" fill="#9c3028" />
      <path d="M68 322L67 370L80 360L91 373L95 322" fill="#e64934" stroke="#ffad47" strokeWidth="2" />
      <g clipPath={p('seaWindow')}>
        <path d="M222 142H383V317H222Z" fill={p('sky')} />
        <circle cx="334" cy="200" r="19" fill="#ffce42" stroke="#fff4ac" strokeWidth="4" />
        <path d="M215 247Q248 207 275 231T336 228T388 214V321H215Z" fill="#82b748" />
        <path d="M215 260Q296 215 382 245V325H215Z" fill={p('sea')} />
        {[0, 1, 2, 3].map((i) => (
          <path
            key={i}
            transform={'translate(' + (i % 2 ? 1 : -1) * water + ' ' + i * 15 + ')'}
            d="M201 264q17 8 34 0t34 0t34 0t34 0t34 0t34 0"
            fill="none"
            stroke="#a0f1d6"
            strokeWidth="4"
          />
        ))}
      </g>
      {/* Fold-up sail rises out of the cut in the right page. */}
      <g transform={'translate(' + (285 + water) + ' 261) rotate(' + (-7 + pop * 10) + ')'}>
        <ellipse rx="61" ry="10" cy="6" fill={p('shadow')} />
        <path d="M-54 -8Q0 -1 51 -14L32 5Q-4 15 -40 6Z" fill="#b04122" stroke="#ffc251" strokeWidth="3" />
        <path d={'M0 -9V' + (-22 - 116 * pop)} stroke="#743520" strokeWidth="5" />
        <path
          d={`M-5 -16 L-5 ${-20 - 104 * pop} Q-22 ${-26 - 42 * pop} -51 -17Z`}
          fill={p('cream')}
          stroke="#dc8843"
          strokeWidth="2"
        />
        <path
          d={`M5 -18 L5 ${-20 - 83 * pop} Q37 ${-18 - 55 * pop} 45 -24Z`}
          fill="#eb5930"
          stroke="#ffe4a6"
          strokeWidth="3"
        />
        <path d={'M0 ' + (-26 - 112 * pop) + 'q19 -9 37 1l-10 6 8 8' + 'q-17 -9 -35 -1Z'} fill="#db3926" />
      </g>
      {t < 0.82 && (
        <path
          d={page.shape}
          fill={p('flip')}
          stroke="#dab171"
          strokeWidth="2"
          style={{ filter: 'drop-shadow(3px 5px 3px #64331355)' }}
        />
      )}
      {t < 0.28 && (
        <g opacity={1 - ease(t / 0.28)} stroke="#c28745" strokeLinecap="round" fill="none">
          <path d="M245 285Q284 272 344 281M245 297Q275 286 305 289" strokeWidth="4" />
          <path
            d="M259 239Q250 190 304 182T349 220Q342 250 309 244T283 219Q290 197 315 207"
            strokeWidth="4"
            strokeDasharray="3 10"
          />
          <path d="M248 231l18 18m-18 0 18-18" stroke="#bf4125" strokeWidth="7" />
        </g>
      )}
      <g transform="translate(120 220) rotate(4)">
        <circle r="45" fill="#a86227" />
        <circle cy="-3" r="42" fill={p('gilt')} />
        <circle cy="-3" r="34" fill="#135463" stroke="#fff5c8" strokeWidth="2" />
        {[0, 90, 180, 270].map((a) => (
          <path
            key={a}
            d="M0 -34L9 -3L0 6L-9 -3Z"
            transform={'rotate(' + a + ' 0 -3)'}
            fill={a === 0 ? '#f24d2a' : '#fff4b3'}
          />
        ))}
        <circle cy="-3" r="7" fill={p('gilt')} />
      </g>
      <path
        d="M60 283Q117 265 171 291M75 296Q118 285 157 302"
        stroke="#b87936"
        fill="none"
        strokeWidth="4"
        strokeLinecap="round"
      />
    </>
  )
}

function Ingredient({ p, i }: { p: Paint; i: number }) {
  if (i % 3 === 0)
    return (
      <g>
        <path d="M-13 -4L3 -10L15 -4L12 7L-4 11L-14 6Z" fill="#c54513" />
        <path d="M-13 -4L3 -10L15 -4L-2 2Z" fill="#ffb637" />
        <path d="M-13 -4L-2 2L-4 11L-14 6Z" fill="#f67616" />
      </g>
    )
  if (i % 3 === 1)
    return (
      <g>
        <circle r="10" fill={p('leaf')} stroke="#45852b" strokeWidth="2" />
        <ellipse cx="-3" cy="-4" rx="3" ry="2" fill="#fff88b" />
      </g>
    )
  return (
    <g>
      <path d="M-16 2Q-1 -20 17 -5Q5 16 -16 2Z" fill={p('leaf')} />
      <path d="M-16 3L11 -4" stroke="#c1e567" strokeWidth="2" />
    </g>
  )
}
function Chef({ t, p }: { t: number; p: Paint }) {
  const { x, y, tilt, angle, swirl, lift, gripX: gx, gripY: gy } = stirring(t)
  const look = (x - 180) / 19
  const shut = t > 0.4 && t < 0.46
  return (
    <>
      <ellipse cx="204" cy="379" rx="182" ry="37" fill={p('shadow')} />
      <path d="M104 290Q72 185 129 168H227Q294 183 269 290Z" fill={p('fur')} />
      <path d="M108 253L122 189Q163 212 216 185L248 255Z" fill={p('cover')} stroke="#ffe098" strokeWidth="5" />
      <g
        transform={
          'rotate(' + (look * 0.95 + 3 * lift) + ' 172 185) translate(0 ' + (3 * Math.sin(angle) + 4 * lift) + ')'
        }
      >
        {[96, 236].map((x) => (
          <g key={x} transform={'translate(' + x + ' 98)'}>
            <circle r="33" fill={p('fur')} />
            <circle r="19" fill="#733722" stroke="#eeac5e" strokeWidth="5" />
          </g>
        ))}
        <path
          d="M84 125Q89 54 168 55Q241 55 250 119C276 173 224 207 167 208Q65 207 84 125Z"
          fill={p('fur')}
          stroke="#8d4927"
          strokeWidth="2"
        />
        <path
          d="M92 92Q167 64 233 87L225 59C263 18 211 2 194 25C172 -8 125 8 128 31C99 8 66 51 100 65Z"
          fill={p('cream')}
          stroke="#bd8145"
          strokeWidth="3"
        />
        <path d="M99 66Q157 44 225 59M128 31L135 57M194 25L189 54" stroke="#dca971" strokeWidth="4" fill="none" />
        <path d="M99 79Q164 60 226 73" stroke="#fffcee" strokeWidth="9" fill="none" />
        {[131, 207].map((cx, i) => (
          <g key={cx}>
            <ellipse cx={cx + (i ? 22 : -22)} cy="155" rx="14" ry="9" fill="#fa8559" opacity=".84" />
            {shut ? (
              <path d={'M' + (cx - 10) + ' 132q10 10 20 0'} fill="none" stroke="#452211" strokeWidth="5" />
            ) : (
              <g>
                <ellipse cx={cx} cy="131" rx="12" ry="15" fill="#fff6de" />
                <ellipse cx={cx + look} cy="135" rx="9.8" ry="12" fill="#40221b" />
                <circle cx={cx + look - 3} cy="130" r="3.5" fill="white" />
              </g>
            )}
          </g>
        ))}
        <ellipse cx="170" cy="168" rx="39" ry="28" fill={p('cream')} />
        <path d="M155 151Q170 142 185 151Q185 161 170 166Q155 162 155 151" fill="#4d281e" />
        <path
          d="M170 164V171M152 172Q170 189 187 171"
          stroke="#6d311d"
          fill="none"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <path d="M106 197L161 209L224 194L212 212L176 220L151 220Z" fill="#ce3c1f" />
      </g>
      {/* Shoulder, curved elbow and moving wrist. */}
      <path
        d={`M236 213 Q${gx + 30} 250 ${gx} ${gy}`}
        stroke="#64321e"
        strokeWidth="46"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d={`M236 208 Q${gx + 28} 242 ${gx} ${gy - 3}`}
        stroke="#b66a32"
        strokeWidth="39"
        strokeLinecap="round"
        fill="none"
      />
      <path d="M103 218Q51 208 49 275" stroke="#8a4727" strokeWidth="40" strokeLinecap="round" fill="none" />
      {/* stove, brass rim and perforated firebox */}
      <ellipse cx="200" cy="372" rx="129" ry="24" fill="#5d2721" />
      <path d="M73 344V374C80 399 317 401 327 374V344Z" fill={p('cover')} stroke="#42261e" strokeWidth="4" />
      <ellipse cx="200" cy="345" rx="128" ry="22" fill="#442427" stroke={p('gilt')} strokeWidth="6" />
      {Array.from({ length: 9 }, (_, i) => (
        <rect
          key={i}
          x={100 + i * 24}
          y={360 + 9 * Math.sin((i * Math.PI) / 8)}
          width="9"
          height="15"
          rx="4"
          fill={p('broth')}
          stroke="#52290d"
          strokeWidth="2"
        />
      ))}
      {[1, -1].map((d) => (
        <g key={d} transform={d < 0 ? 'translate(400 0) scale(-1 1)' : undefined}>
          <path d="M77 296L43 292Q14 288 20 264Q26 251 78 270" stroke="#6f351c" strokeWidth="19" fill="none" />
          <path d="M77 292L43 288Q14 284 20 261Q26 248 78 267" stroke={p('gilt')} strokeWidth="14" fill="none" />
        </g>
      ))}
      <g transform="rotate(-12 45 259)">
        <ellipse cx="45" cy="258" rx="27" ry="18" fill={p('fur')} />
        <path d="M36 272L35 263M48 273L47 264" stroke="#884326" strokeWidth="3" strokeLinecap="round" />
      </g>
      <path
        d="M63 265C76 348 83 366 200 366S328 340 337 265Z"
        fill={p('enamel')}
        stroke="#792d1e"
        strokeWidth="4"
      />
      <path d="M91 309Q97 335 125 339" stroke="#ffb15f" strokeWidth="8" strokeLinecap="round" fill="none" />
      <ellipse cx="200" cy="265" rx="137" ry="39" fill="#863522" stroke={p('gilt')} strokeWidth="9" />
      <g clipPath={p('pot')}>
        <ellipse cx="200" cy="274" rx="126" ry="34" fill={p('broth')} />
        {Array.from({ length: 15 }, (_, i) => {
          const a = i * 2.4 + swirl,
            r = 34 + ((i * 17) % 80)
          return (
            <g
              key={i}
              transform={`translate(${200 + r * Math.cos(a)} ${269 + r * 0.23 * Math.sin(a)}) rotate(${13 * Math.cos(a)})`}
            >
              <Ingredient p={p} i={i} />
            </g>
          )
        })}
      </g>
      <path d="M63 265C69 319 331 318 337 265" stroke={p('gilt')} strokeWidth="8" fill="none" />
      <g transform={'translate(' + x + ' ' + y + ') rotate(' + tilt + ')'}>
        <rect x="-10" y="-162" width="20" height="156" rx="10" fill={p('oak')} stroke="#7a3a1e" strokeWidth="3" />
        <ellipse rx="31" ry="20" fill="#703518" stroke="#d59348" strokeWidth="5" />
        <ellipse rx="26" ry="14" fill={p('broth')} />
        <Ingredient p={p} i={0} />
        <g transform="translate(14 -5)">
          <Ingredient p={p} i={1} />
        </g>
        <ellipse cy="-119" rx="25" ry="24" fill={p('fur')} stroke="#763c20" strokeWidth="2" />
        <path d="M-17 -103L-10 -111M-4 -97L1 -108" stroke="#853d21" strokeWidth="3" strokeLinecap="round" />
      </g>
      {t > 0 &&
        [0, 1, 2].map((i) => {
          const f = (t * 1.8 + i / 3) % 1
          return (
            <path
              key={i}
              transform={`translate(${86 + 25 * i + 6 * Math.sin(angle)} ${257 - f * 59})`}
              d="M0 0Q11 -13 1 -25T3 -49"
              stroke="#fffde3"
              strokeWidth="8"
              strokeLinecap="round"
              fill="none"
              opacity={Math.sin(Math.PI * f) * 0.84}
            />
          )
        })}
    </>
  )
}
export function usePlayhead(active: boolean, reduced: boolean) {
  const [time, setTime] = useState(0)
  useEffect(() => {
    if (!active || reduced) {
      setTime(0)
      return
    }
    let frame = 0
    const start = performance.now()
    const tick = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - start) / duration))
      setTime(t)
      if (t < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [active, reduced])
  return !active ? 0 : reduced ? 1 : time
}
export function Kitchen({ word, active, reduced }: { word: 'book' | 'cook'; active: boolean; reduced: boolean }) {
  const id = 'k' + useId().replace(/:/g, '')
  const p: Paint = (name) => 'url(#' + id + name + ')'
  const t = usePlayhead(active, reduced)
  return (
    <svg
      className={word + (active ? ' engaged' : '')}
      viewBox="0 0 420 430"
      width="100%"
      height="100%"
      aria-hidden
      style={{ overflow: 'visible', pointerEvents: 'none', filter: 'drop-shadow(3px 7px 4px #67231145)' }}
    >
      <Stock id={id} />
      {word === 'book' ? <StoryBook t={t} p={p} /> : <Chef t={t} p={p} />}
    </svg>
  )
}
