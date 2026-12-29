// apps/web/src/components/kids/papercut/motion/blend-b/Workshop.tsx
import { useId } from 'react'
import { Stock, usePlayhead, type Paint } from './Kitchen'
import { ball, ease } from './kitchen-motion'
import type { Word } from './session'
type Scene = { p: Paint; t: number }
type Prop = Exclude<Word, 'ring' | 'sing' | 'book' | 'cook'>
const pi = Math.PI
const point = (x: number, y: number, angle = 0) => 'translate(' + x + ' ' + y + ') rotate(' + angle + ')'
function Deck({ p, green = false }: { p: Paint; green?: boolean }) {
  return (
    <>
      <ellipse cx="210" cy="377" rx="204" ry="37" fill={p('shadow')} />
      <path d="M28 338V358C39 409 379 409 392 358V338Z" fill={p('oak')} stroke="#67341d" strokeWidth="4" />
      <ellipse
        cx="210"
        cy="339"
        rx="183"
        ry="41"
        stroke={p('gilt')}
        strokeWidth="7"
        fill={p(green ? 'leaf' : 'edge')}
      />
      <ellipse cx="214" cy="341" rx="151" ry="29" fill={p('shadow')} />
      {[77, 148, 210, 272, 343].map((x, i) => (
        <circle key={x} cx={x} cy={386 - (i - 2) ** 2 * 3} r="4" fill={p('gilt')} />
      ))}
    </>
  )
}
function Apple({ p, x, y, green = false }: { p: Paint; x: number; y: number; green?: boolean }) {
  return (
    <g transform={point(x, y)}>
      <path
        d="M0 -15Q-29 -29 -22 4Q-17 27 0 20Q18 26 23 1Q27 -26 0 -15Z"
        stroke={green ? '#35612a' : '#9f371a'}
        strokeWidth="2"
        fill={p(green ? 'leaf' : 'enamel')}
      />
      <path d="M0 -14q0 -11 5 -17" stroke="#5b3420" strokeWidth="4" fill="none" />
      <path d="M1 -20Q-1 -34 -19 -31Q-12 -17 1 -20" fill={p('leaf')} />
      <path d="M-14 -7q-4 3 -3 10" stroke="#ffe89d" strokeWidth="4" strokeLinecap="round" />
    </g>
  )
}
function Ship({ p, t }: Scene) {
  const u = ease(t)
  return (
    <>
      <Deck p={p} />
      <g transform={point(-18 + 39 * u, 5 * Math.sin(pi * 4 * u), 0)}>
        <g transform={'rotate(' + -5 * Math.sin(pi * 3 * u) + ' 205 281)'}>
          <path d="M200 277V60M110 260V132" stroke="#6d321d" strokeWidth="10" strokeLinecap="round" />
          <path d="M199 67q33 -19 79 -2l-19 14 16 12q-40 -14 -76 1Z" fill={p('enamel')} />
          <path
            d="M206 99Q330 143 347 220Q276 212 209 231Z"
            fill={p('cream')}
            stroke="#c88a40"
            strokeWidth="4"
          />
          <path
            d="M214 115Q308 168 330 211"
            fill="none"
            stroke="#ecb963"
            strokeWidth="2"
            strokeDasharray="4 4"
          />
          <path d="M228 124Q287 152 309 193Q261 187 228 196Z" fill={p('cover')} />
          <path
            d="M189 110L67 220L184 228Q162 191 189 110"
            fill={p('cream')}
            stroke="#bf6c34"
            strokeWidth="4"
          />
          <path d="M180 137L102 208" stroke="#f99839" strokeWidth="7" />
          <path
            d="M42 235Q227 269 370 227Q329 326 280 335H110Q65 313 42 235Z"
            fill={p('cover')}
            stroke="#543526"
            strokeWidth="5"
          />
          <path
            d="M40 235Q230 269 370 227M76 291Q226 317 339 279"
            stroke={p('gilt')}
            strokeWidth="11"
            strokeLinecap="round"
            fill="none"
          />
          {[108, 167, 225, 283].map((x, i) => (
            <circle
              key={i}
              cx={x}
              cy={271 + (i % 3)}
              r="13"
              fill="#102e44"
              stroke={p('gilt')}
              strokeWidth="6"
            />
          ))}
        </g>
      </g>
      {[0, 1, 2].map((i) => (
        <path
          key={i}
          transform={point(8 * Math.sin(4 * pi * u + i), i * 16)}
          d="M35 308q15 15 35 1t35 0t35 0t35 0t35 0t35 0t35 0t35 0t35 0t35 -1Q346 356 201 342Q60 346 35 308"
          stroke="#d8ffff"
          strokeWidth="3"
          fill={p('sea')}
        />
      ))}
    </>
  )
}
function Shop({ p, t }: Scene) {
  const door = 47 * ease(t / 0.66)
  return (
    <>
      <Deck p={p} />
      <rect x="65" y="134" width="290" height="205" rx="13" fill={p('oak')} stroke="#824925" strokeWidth="5" />
      <rect x="83" y="156" width="254" height="167" fill="#462919" />
      <path d="M202 184V320" stroke="#ffc577" strokeWidth="9" />
      {[0, 1].map((i) => (
        <g key={i} transform={point(89 + 124 * i, 0)}>
          <rect y="189" width="111" height="106" rx="3" fill={p('sky')} />
          {[0, 1].map((j) => (
            <rect
              key={j}
              x={j * 56 + (j ? door : -door)}
              y="188"
              width="55"
              height="108"
              rx="5"
              fill={p('cover')}
              stroke="#ffcf73"
              strokeWidth="3"
            />
          ))}
          {[0, 1, 2].map((j) => (
            <Apple key={j} p={p} x={14 + j * 40} y={276 - 6 * (j % 2)} green={!!i} />
          ))}
        </g>
      ))}
      <rect x="55" y="289" width="310" height="53" rx="8" fill={p('oak')} stroke="#7c361b" strokeWidth="4" />
      {[82, 334].map((x) => (
        <circle key={x} cx={x} cy="314" r="7" fill={p('gilt')} />
      ))}
      <path d="M60 302H360M60 327H360" stroke="#fde09a" strokeWidth="4" />
      <g transform={point(0, -12 * ease(t))}>
        {Array.from({ length: 8 }, (_, i) => (
          <path
            key={i}
            d={`M${81 + i * 32} 92h32L${46 + (i + 1) * 41} 165v9q-20 36 -41 0v-9Z`}
            fill={p(i % 2 ? 'cream' : 'enamel')}
            stroke="#953e22"
            strokeWidth="1.5"
          />
        ))}
        <path d="M80 93H338" stroke={p('gilt')} strokeWidth="13" strokeLinecap="round" />
      </g>
      <g transform={'rotate(' + 23 * Math.sin(6 * pi * t) * (1 - t) + ' 210 170)'}>
        <circle cx="210" cy="203" r="8" fill="#71391c" />
        <path
          d="M190 201Q199 198 197 180Q210 159 223 180Q221 198 230 201Z"
          fill={p('gilt')}
          stroke="#81411b"
          strokeWidth="2"
        />
      </g>
    </>
  )
}

function Bear({ p, t, sick = false, look = 0 }: { p: Paint; t: number; sick?: boolean; look?: number }) {
  const nod = sick ? ease(t) * 10 : Math.sin(t * pi * 2) * 3
  return (
    <>
      <path d="M125 322Q106 170 210 174Q311 176 296 324Z" fill={p('fur')} />
      <path d="M130 311Q133 201 210 201Q288 205 290 311Z" fill={p('cream')} />
      <g transform={'rotate(' + nod + ' 210 207)'}>
        {[131, 286].map((x) => (
          <g key={x}>
            <circle cx={x} cy="110" r="34" fill={p('fur')} />
            <circle cx={x} cy="111" r="20" fill="#874322" />
          </g>
        ))}
        <path
          d="M114 152C117 48 293 48 301 149C324 257 90 252 114 152"
          stroke="#8e4a2a"
          strokeWidth="2"
          fill={p('fur')}
        />
        {[168, 247].map((x, i) => (
          <g key={i}>
            <ellipse cx={x + (i ? 19 : -19)} cy="181" rx="19" ry="12" fill={sick ? '#ef683d' : '#ff9969'} />
            {sick ? (
              <path
                d={'M' + (x - 12) + ' 154q11 9 24 0'}
                fill="none"
                stroke="#582b1e"
                strokeWidth="5"
                strokeLinecap="round"
              />
            ) : (
              <g>
                <ellipse cx={x} cy="152" rx="14" ry="16" fill="#fffce9" />
                <circle cx={x + look} cy="155" r="11" fill="#361e16" />
                <circle cx={x + look - 3} cy="151" r="4" fill="white" />
              </g>
            )}
          </g>
        ))}
        <ellipse cx="209" cy="190" rx="37" ry="27" fill={p('cream')} />
        <path d="M195 179Q209 169 223 179Q223 189 209 192Q195 188 195 179" fill="#48261d" />
        <path
          d={sick ? 'M201 203Q209 194 217 203' : 'M197 197q11 12 24 0'}
          fill="none"
          stroke="#733820"
          strokeWidth="4"
          strokeLinecap="round"
        />
        {sick && (
          <>
            <path d="M133 104Q169 78 271 94L253 65L139 68Z" fill={p('sea')} stroke="#b1fcf8" strokeWidth="3" />
            <rect x="139" y="58" width="119" height="24" rx="9" fill={p('cream')} />
          </>
        )}
      </g>
    </>
  )
}
function Choice({ p, t, sick }: Scene & { sick: boolean }) {
  const take = ease((t - 0.29) / 0.51)
  const x = 124 - 14 * take,
    y = 308 - 93 * take
  return (
    <>
      <Deck p={p} />
      <Bear p={p} t={t} sick={sick} look={-5 * ease(t / 0.28)} />
      {sick ? (
        <>
          <path
            d="M82 275Q213 227 335 275L361 351Q219 385 59 350Z"
            fill={p('sea')}
            stroke="#155960"
            strokeWidth="5"
          />
          <path
            d="M85 269Q212 221 334 269"
            fill="none"
            stroke={p('cream')}
            strokeWidth="18"
            strokeLinecap="round"
          />
          <path
            d="M85 290Q215 244 334 290M79 330Q214 368 339 330"
            fill="none"
            stroke="#ffedb7"
            strokeWidth="3"
            strokeDasharray="6 6"
          />
          {[155, 209, 263].map((x) => (
            <path
              key={x}
              transform={point(x, 310)}
              d="M0 -14L5 -5L15 -4L7 4L9 14L0 8L-9 14L-7 4L-15 -4L-5 -5Z"
              fill={p('gilt')}
            />
          ))}
          <g transform={'rotate(' + (20 * ease(t) - 28) + ' 230 210)'}>
            <rect
              x="221"
              y="202"
              width="107"
              height="16"
              rx="8"
              fill="#fff3d3"
              stroke="#184b62"
              strokeWidth="3"
            />
            <rect x="234" y="207" width={35 + 46 * ease(t)} height="6" rx="3" fill="#d52f29" />
            <circle cx="320" cy="210" r="11" fill={p('enamel')} />
          </g>
        </>
      ) : (
        <>
          <path d="M85 329H335" stroke="#7c401c" strokeWidth="17" strokeLinecap="round" />
          <path
            d={`M143 244Q76 246 ${x - 23} ${y - 8}`}
            stroke="#985026"
            strokeWidth="37"
            strokeLinecap="round"
            fill="none"
          />
          <Apple p={p} x={x} y={y} />
          <Apple p={p} x={211} y={307} green />
          <Apple p={p} x={296} y={307} green />
          <ellipse cx={x - 16} cy={y + 12} rx="19" ry="14" fill={p('fur')} />
        </>
      )}
    </>
  )
}

function Attempt({ p, t, miss }: Scene & { miss: boolean }) {
  const a = ball(t)
  const rise = ease((t - 0.13) / 0.29) - 0.47 * ease((t - 0.62) / 0.24) + 0.25 * ease((t - 0.88) / 0.12)
  const v = Math.max(0, (t - 0.18) / 0.64)
  const hop = v >= 1 ? 0 : 4 * v * (1 - v)
  return (
    <>
      <Deck p={p} green />
      {miss ? (
        <>
          <path d="M358 342V102" stroke={p('oak')} strokeWidth="21" />
          <rect
            x="320"
            y="66"
            width="76"
            height="152"
            rx="13"
            fill={p('cream')}
            stroke="#904020"
            strokeWidth="6"
          />
          <ellipse cx="70" cy="351" rx="49" ry="11" fill={p('shadow')} />
          <rect x="29" y="334" width="82" height="17" rx="7" fill={p('oak')} />
          <path d={'M70 336V' + a.cup} stroke={p('gilt')} strokeWidth="23" />
          <path d={'M70 334V' + a.cup} stroke="#ffc854" strokeWidth="6" strokeDasharray="3 5" />
          <g transform={'rotate(' + -a.recoil + ' 342 195)'}>
            {[0, 1, 2, 3, 4].map((i) => (
              <path
                key={i}
                d={`M${253 + i * 20} 200l${10 - i * 4} 62M${254 + i * 20} 202l${i === 4 ? -38 : 16} 51`}
                stroke="#fff4d1"
                strokeWidth="5"
              />
            ))}
            <ellipse cx="294" cy="195" rx="48" ry="12" fill="#713f21" stroke={p('enamel')} strokeWidth="10" />

            <path d="M334 120H383V185H334Z" stroke="#ba4f28" strokeWidth="5" fill="none" />
            <path d="M251 214H330M259 235H324" stroke="#fff4d1" strokeWidth="3" />
          </g>
          <ellipse cx={a.x} cy="351" rx={26 + a.y / 24} ry="8" opacity={a.y / 340} fill={p('shadow')} />
          <g transform={point(a.x, a.y, a.spin)}>
            <circle r="30" fill={p('enamel')} stroke="#903411" strokeWidth="3" />
            <path
              d="M-29 0H29M0 -30V30M-18 -23Q6 0 -18 23M18 -23Q-6 0 18 23"
              fill="none"
              stroke="#823717"
              strokeWidth="3"
            />
          </g>
          <g transform={point(70, a.cup)}>
            <path
              d="M-35 -11Q0 11 35 -11L30 5Q0 22 -30 5Z"
              fill={p('enamel')}
              stroke="#8c3d20"
              strokeWidth="3"
            />
            <path d="M-30 -8Q0 10 30 -8" stroke="#ffdc91" strokeWidth="3" fill="none" />
          </g>
        </>
      ) : (
        <>
          <path d="M299 332V78" stroke="#603118" strokeWidth="10" />
          <path
            d="M302 85Q343 57 391 84L366 101L382 125Q331 106 302 129Z"
            fill={p('enamel')}
            stroke="#ffcc61"
            strokeWidth="4"
          />
          <ellipse
            cx={160 + 48 * rise}
            cy="342"
            rx={99 - 26 * hop}
            ry="18"
            opacity={1 - 0.45 * hop}
            fill={p('shadow')}
          />
          <g transform={point(-50 + 48 * rise, 14 - 80 * hop)}>
            <g
              transform={point(
                0,
                12 * Math.sin(pi * Math.min(1, t / 0.18)) +
                  8 * Math.sin(pi * Math.min(1, Math.max(0, (t - 0.82) / 0.18)))
              )}
            >
              <path
                d={`M141 239 Q94 259 82 ${284 - 79 * hop}`}
                stroke="#924626"
                strokeWidth="34"
                fill="none"
                strokeLinecap="round"
              />
              <circle cx="82" cy={284 - 79 * hop} r="22" fill={p('fur')} />
              <Bear p={p} t={t} look={4} />
            </g>
            {[164, 256].map((x) => (
              <ellipse key={x} cx={x} cy="307" rx="39" ry="22" fill={p('fur')} />
            ))}
            <path
              d={`M272 249Q327 261 ${315 + 28 * rise} ${242 - 82 * rise}`}
              fill="none"
              stroke="#995323"
              strokeWidth="35"
              strokeLinecap="round"
            />
            <circle cx={315 + 28 * rise} cy={242 - 82 * rise} r="23" fill={p('fur')} />
          </g>
        </>
      )}
    </>
  )
}
function Laundry({ p, t }: Scene) {
  const gust = Math.sin(2.5 * pi * t) * (1 - 0.72 * t)
  return (
    <>
      <Deck p={p} green />
      <circle cx="217" cy="104" r="58" fill={p('broth')} stroke="#ffda48" strokeWidth="6" />
      {Array.from({ length: 12 }, (_, i) => (
        <path
          key={i}
          transform={'rotate(' + i * 30 + ' 217 104)'}
          d="M217 31V15"
          stroke="#ffb424"
          strokeWidth="9"
          strokeLinecap="round"
        />
      ))}
      {[62, 358].map((x) => (
        <g key={x}>
          <rect x={x - 8} y="105" width="16" height="242" rx="6" fill={p('oak')} />
          <circle cx={x} cy="104" r="13" fill={p('gilt')} />
        </g>
      ))}
      <Tuft p={p} x={83} y={354} />
      <Tuft p={p} x={332} y={354} />
      <path d="M60 135Q188 181 360 135" stroke="#653718" strokeWidth="6" fill="none" />
      <g transform={'skewX(' + gust * 7 + ') translate(' + -gust * 19 + ' 0)'}>
        <path
          d="M165 154L110 171L85 222L134 242L151 212L147 314Q221 332 287 313L277 215L299 243L344 222L313 171L258 154Q211 198 165 154"
          fill={p('cream')}
          stroke="#be782b"
          strokeWidth="4"
        />
        {[221, 249, 277].map((y) => (
          <path key={y} d={'M151 ' + y + 'q64 19 129 0'} stroke="#25978e" strokeWidth="13" fill="none" />
        ))}
        <path
          d="M151 301Q211 318 278 302M98 217L132 232M289 228L334 219"
          fill="none"
          stroke="#be883e"
          strokeWidth="2"
          strokeDasharray="4 4"
        />
        <path d="M168 156Q211 200 258 156" stroke="#166f67" strokeWidth="10" fill="none" />
        {[162, 257].map((x) => (
          <rect
            key={x}
            x={x}
            y="132"
            width="13"
            height="46"
            rx="4"
            fill={p('oak')}
            stroke="#833616"
            strokeWidth="2"
          />
        ))}
      </g>
      {t > 0 &&
        [0, 1, 2].map((i) => (
          <path
            key={i}
            d={'M' + (60 + i * 99) + ' ' + (257 - 69 * i) + 'q72 21 117 -4t3 -17'}
            stroke="white"
            opacity={Math.sin(pi * t)}
            strokeWidth="6"
            strokeLinecap="round"
            fill="none"
          />
        ))}
    </>
  )
}
function Fox({ p, t }: Scene) {
  const sweep = Math.sin(t * 3.5 * pi) * ease(t / 0.28)
  return (
    <>
      <Deck p={p} green />
      <g transform={'rotate(' + sweep * 18 + ' 172 315)'}>
        <path
          d="M154 301C271 359 206 162 340 127C410 294 294 389 161 348Z"
          fill={p('velvet')}
          stroke="#8b401f"
          strokeWidth="4"
        />
        <path d="M267 178Q298 140 340 126Q361 174 356 211L319 188L310 216L294 177Z" fill={p('cream')} />
      </g>
      <path d="M96 219Q58 315 93 341H199Q231 292 189 219Z" fill={p('velvet')} />
      <path d="M103 242L114 306L134 285L148 319L174 281L188 295L195 237Z" fill={p('cream')} />
      <path d="M124 236Q148 330 178 229" fill={p('cream')} />
      <path
        d="M65 166L51 66L118 106Q149 94 177 106L239 66L225 167L251 193Q143 297 39 193Z"
        fill={p('velvet')}
        stroke="#91401f"
        strokeWidth="3"
      />
      <path d="M70 96L83 149L106 119ZM222 95L207 146L184 118Z" fill="#793422" />
      <path d="M48 193Q96 153 145 212Q183 152 244 193Q145 285 48 193" fill={p('cream')} />
      {[105, 188].map((x) => (
        <g key={x}>
          <ellipse cx={x + 4} cy="170" rx="9" ry="13" fill="#361910" />
          <circle cx={x + 6} cy="165" r="3" fill="white" />
          <ellipse cx={x + 2} cy="339" rx="31" ry="13" fill={p('cream')} />
        </g>
      ))}
      <ellipse cx="149" cy="210" rx="13" ry="9" fill="#391a11" />
    </>
  )
}

function Tuft({ x, y, p, night = false }: { x: number; y: number; p: Paint; night?: boolean }) {
  return (
    <g transform={point(x, y)}>
      <ellipse rx="31" ry="6" fill={p('shadow')} />
      {[-48, -15, 24, 59].map((r, i) => (
        <g key={r} transform={'rotate(' + r + ')'}>
          <path
            d="M0 0Q-16 -17 0 -33Q14 -18 0 0"
            fill={night ? '#1d4054' : p('leaf')}
            stroke={night ? '#121e32' : '#4c8332'}
            strokeWidth="1.5"
          />
          <path d="M0 -3V-26" stroke={night ? '#465872' : '#f2df62'} strokeWidth="2" />
          {i === 1 && !night && (
            <g transform="translate(0 -20)">
              {[0, 72, 144, 216, 288].map((a) => (
                <ellipse key={a} transform={'rotate(' + a + ')'} cy="-8" rx="5" ry="7" fill="#fff7d7" />
              ))}
              <circle r="6" fill={p('broth')} />
            </g>
          )}
        </g>
      ))}
    </g>
  )
}
function Garden({ p, t, night }: Scene & { night: boolean }) {
  const fade = night ? 0.57 + 0.43 * ease(t) : 0
  const swing = night ? 0 : 23 * Math.sin(t * 2.6 * pi) * (1 - 0.5 * t)
  return (
    <>
      <circle cx="210" cy="210" r="165" fill={p('sky')} stroke={p('gilt')} strokeWidth="7" />
      <circle cx="210" cy="210" r="163" fill="#142349" opacity={fade} />
      {night && (
        <g opacity={fade}>
          <path d="M240 76Q206 140 285 141C240 205 151 108 240 76Z" fill="#ffedae" />
          {[
            [151, 115],
            [106, 188],
            [302, 121],
            [177, 188],
            [280, 195],
          ].map(([x, y]) => (
            <path
              key={x}
              transform={point(x, y)}
              d="M0 -12L4 -3L12 0L3 4L0 12L-3 3L-12 0L-3 -3Z"
              fill="#fff4b4"
            />
          ))}
        </g>
      )}
      <path d="M67 260Q132 178 217 248Q284 194 356 241L316 316H111Z" fill={night ? '#1d3a48' : '#86b94d'} />
      <path d="M79 271Q184 229 249 275Q295 250 350 252L310 321H107Z" fill={night ? '#112637' : '#619336'} />
      <Deck p={p} green />
      {night ? (
        <ellipse cx="210" cy="339" rx="181" ry="39" fill="#0f2137" opacity=".9" />
      ) : (
        <path d="M217 307Q266 317 223 332T218 376L174 375Q159 357 208 335T197 307Z" fill={p('edge')} />
      )}
      {[86, 341].map((x, i) => (
        <g key={x}>
          <path
            d={`M${x} 345v-155m0 84l${i ? -48 : 48} -45`}
            stroke={night ? '#182138' : p('oak')}
            strokeWidth="18"
            strokeLinecap="round"
          />
          {[
            [0, 179, 57],
            [-34, 213, 40],
            [31, 212, 39],
          ].map(([dx, y, r]) => (
            <circle
              key={dx}
              cx={x + dx}
              cy={y}
              r={r}
              fill={night ? '#163648' : p('leaf')}
              stroke={night ? '#132841' : '#337443'}
              strokeWidth="3"
            />
          ))}
          {[-1, 1].map((d) => (
            <g key={d} transform={point(x + d * 27, 201, d * 26)}>
              {' '}
              <path
                d="M0 0Q-23 -19 1 -50Q25 -18 0 0"
                fill={night ? '#255063' : p('leaf')}
                stroke={night ? '#112539' : '#518034'}
                strokeWidth="2"
              />
              <path d="M0 -5V-40" stroke={night ? '#173049' : '#ffe766'} strokeWidth="2" />
            </g>
          ))}
          <path
            d={'M' + (x - 4) + ' 237q-8 46 1 79'}
            stroke={night ? '#223953' : '#df9e58'}
            strokeWidth="3"
            fill="none"
          />
          <Tuft x={x} y={351} p={p} night={night} />
          <Tuft x={x + (i ? -44 : 44)} y={363} p={p} night={night} />
        </g>
      ))}
      {night ? (
        <>
          <ellipse cx="210" cy="344" rx="39" ry="10" fill={p('copper')} />
          <circle cx="210" cy="274" r="12" fill={p('gilt')} />
          <path d="M212 348V244" stroke="#202239" strokeWidth="15" />
          <path d="M181 208H243L230 264H193Z" fill="#223452" stroke="#171a38" strokeWidth="7" />
          <path d="M181 208H243L230 264H193Z" fill={p('broth')} opacity={1 - ease(t / 0.48)} />
          <path d="M163 209L212 171L261 209Z" fill="#152439" stroke="#6a6890" strokeWidth="3" />
        </>
      ) : (
        <>
          <path d="M116 344L158 159H263L307 344" stroke={p('oak')} strokeWidth="13" fill="none" />
          <ellipse cx={211 - 1.8 * swing} cy="326" rx="55" ry="9" fill={p('shadow')} />
          {[158, 263].map((x) => (
            <circle key={x} cx={x} cy="159" r="10" fill={p('gilt')} />
          ))}
          <g transform={'rotate(' + swing + ' 211 159)'}>
            <path d="M178 160V287H244V160" stroke="#6f3920" strokeWidth="5" fill="none" />
            <path d="M178 160V287H244V160" stroke="#f4c368" strokeWidth="2" strokeDasharray="3 4" fill="none" />
            <rect
              x="162"
              y="285"
              width="97"
              height="15"
              rx="6"
              fill={p('enamel')}
              stroke="#972c1b"
              strokeWidth="3"
            />
          </g>
        </>
      )}
    </>
  )
}
export function Workshop({ word, active, reduced }: { word: Prop; active: boolean; reduced: boolean }) {
  const id = 'w' + useId().replace(/:/g, '')
  const p: Paint = (name) => 'url(#' + id + name + ')'
  const t = usePlayhead(active, reduced)
  return (
    <svg
      className={word + (active ? ' engaged' : '')}
      viewBox="0 0 420 430"
      width="100%"
      height="100%"
      aria-hidden
      style={{
        overflow: 'visible',
        pointerEvents: 'none',
        filter: 'drop-shadow(3px 7px 4px #67231145)',
      }}
    >
      <Stock id={id} />
      {word === 'ship' ? (
        <Ship p={p} t={t} />
      ) : word === 'shop' ? (
        <Shop p={p} t={t} />
      ) : word === 'pick' || word === 'sick' ? (
        <Choice p={p} t={t} sick={word === 'sick'} />
      ) : word === 'try' || word === 'fail' ? (
        <Attempt p={p} t={t} miss={word === 'fail'} />
      ) : word === 'dry' ? (
        <Laundry p={p} t={t} />
      ) : word === 'tail' ? (
        <Fox p={p} t={t} />
      ) : (
        <Garden p={p} t={t} night={word === 'dark'} />
      )}
    </svg>
  )
}
