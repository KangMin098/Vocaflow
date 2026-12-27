// apps/web/src/components/kids/papercut/motion/blend-b/Instrument.tsx
import { useRef, useId } from 'react'
import type { Word } from './session'
import { PixiStage, type SceneContext } from '../PixiStage'
import { friendRig } from '../rig/friend-rig'
import './instrument.css'
async function musician(
  { PIXI, root, size }: SceneContext,
  playing: () => boolean,
  still: () => boolean,
  atlas: string,
  reduced: boolean
) {
  const sheet = await PIXI.Assets.load(atlas)
  const friend = friendRig(PIXI, 'squirrel', sheet, 278)
  root.addChild(friend.view)
  function resize(w: number, h: number) {
    root.position.set(w / 2, h * 0.96)
    root.scale.set(Math.min(w / 330, h / 306))
  }
  resize(size().w, size().h)
  let age = 0
  return {
    urls: [atlas],
    resize,
    tick(dt: number, now: number) {
      const sing = playing()
      age = sing ? age + dt : 0
      const beat = age * Math.PI * 4
      const joy = sing ? (reduced || age > 1.3 ? 0.64 : 0.53 + 0.28 * Math.sin(beat - 0.9)) : 0
      friend.pose(now, {
        still: still() || reduced || age > 1.3,
        joy,
        nod: sing && !reduced && age < 1.3 ? 0.36 * Math.abs(Math.sin(beat - 0.35)) : 0,
        look: !reduced && age < 1.3 && sing ? -0.42 + 0.53 * Math.sin(beat / 2) : 0,
      })
    },
  }
}

// Motion prop. It cannot supply a reviewed course picture.
function GoldBand() {
  const id = useId().replace(/:/g, '')
  return (
    <svg className="jewel" viewBox="0 0 240 260">
      <defs>
        <linearGradient id={id + 'metal'} x2=".88" y2=".45">
          {['#8e4215', '#ffc24e', '#fffacd', '#e88415', '#ffea81', '#f2961f', '#713318'].map((color, i) => (
            <stop key={color} offset={i / 6} stopColor={color} />
          ))}
        </linearGradient>
        <linearGradient id={id + 'ice'} x2=".36" y2=".97">
          <stop stopColor="#deffff" />
          <stop offset=".5" stopColor="#53c9e6" />
          <stop offset="1" stopColor="#235091" />
        </linearGradient>
      </defs>
      <g fill="none" strokeWidth="22">
        <ellipse cx="130" cy="161" rx="76" ry="80" stroke="#92401d" />
        <ellipse cx="128" cy="157" rx="76" ry="80" stroke={'url(#' + id + 'metal)'} />
        <ellipse cx="113" cy="157" rx="76" ry="80" stroke="#aa5c23" strokeWidth="24" />
        <ellipse cx="113" cy="155" rx="76" ry="80" stroke={'url(#' + id + 'metal)'} />
        <path d="M28 140Q34 103 71 80M156 226Q187 209 197 173" stroke="#fffcca" strokeWidth="3" />
      </g>
      <path
        d="M76 58L88 93Q117 101 148 93L165 58Z"
        fill={'url(#' + id + 'metal)'}
        stroke="#995322"
        strokeWidth="3"
      />
      <path d="M53 42L78 12H160L184 42L118 87Z" fill={'url(#' + id + 'ice)'} stroke="#ebffff" strokeWidth="3" />
      <path
        d="M53 42H184L160 12L142 42L118 87L94 42L78 12M94 42L118 12L142 42"
        fill="#78eafa"
        fillOpacity=".35"
        stroke="#eaffff"
        strokeWidth="2"
      />
      <path d="M53 42H94L118 87ZM142 42H184L118 87Z" fill="#20528b" opacity=".54" />
      <path d="M74 20L79 31L94 34L79 38L74 51L70 38L57 34L70 31Z" fill="#fff" />
    </svg>
  )
}
export function Instrument({
  word,
  active,
  onReady,
  onError,
  quiet = false,
  reduced,
  atlas,
}: {
  quiet?: boolean
  reduced: boolean
  atlas: string
  word: Word
  active: boolean
  onReady: () => void
  onError: () => void
}) {
  const flag = useRef(active)
  flag.current = active
  const rest = useRef(quiet)
  rest.current = quiet
  return (
    <span className={'instrument ' + word + (active ? ' engaged' : '')} aria-hidden>
      <span className="plinth">
        <i />
        <i />
        <i />
      </span>
      {word === 'sing' ? (
        <>
          <span className="actor">
            <PixiStage
              name="meaning-singer"
              build={(ctx) =>
                musician(
                  ctx,
                  () => flag.current,
                  () => rest.current,
                  atlas,
                  reduced
                )
              }
              reduced={reduced}
              onReady={onReady}
              onFallback={onError}
            />
          </span>
          <span className="footShade" />
          <span className="standFoot" />
          <span className="stand">
            <i />
          </span>
          <span className="melody">
            <i />
            <i />
            <i />
          </span>
        </>
      ) : (
        <>
          <span className="cushion" />
          <span className="ringShade" />
          <GoldBand />
          <span className="glint" />
        </>
      )}
    </span>
  )
}
