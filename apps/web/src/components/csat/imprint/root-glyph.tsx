// apps/web/src/components/csat/imprint/root-glyph.tsx
// 뿌리 동작 아이콘 넷 — 대문 필름 · 손동작 탭 · 유형 관문 · 공개 뒤 장면 자막 띠 · 각인판이 같은 그림을 쓴다(§1 원칙 4).
//   R1 뜻을 옮긴다 = 조각이 건너가 꽂힘 · R2 방향부터 = 화살표가 뒤집힘 · R3 이음 = 선이 그려짐 · R4 맞댐 = 겹치고 하나만 주황.
//   `play` 가 참이 될 때 한 번 돈다(같은 값으로 다시 돌리려면 부르는 쪽이 key 를 바꾼다). 장식이라 aria-hidden.
import type { ReactNode } from 'react'

import type { RootId } from '@/lib/csat/imprint/roots'

import s from './imprint.module.css'

export function RootGlyph({ root, play = false, className, title }: { root: RootId; play?: boolean; className?: string; /** 있으면 그림에 이름을 붙인다(혼자 쓰일 때) */ title?: string }) {
  const named = Boolean(title)
  return (
    <svg
      viewBox="0 0 100 46"
      className={`${s.glyph} ${className ?? ''}`}
      data-play={play}
      data-root={root}
      data-testid={`root-glyph-${root}`}
      role={named ? 'img' : undefined}
      aria-label={named ? title : undefined}
      aria-hidden={named ? undefined : true}
      focusable="false"
    >
      {root === 'R1' ? (
        <>
          <rect className={s.gPast} x="6" y="13" width="30" height="20" rx="6" opacity=".35" />
          <rect className={`${s.gAsk} ${s.mv}`} x="64" y="13" width="30" height="20" rx="6" />
        </>
      ) : root === 'R2' ? (
        <g className={s.flip}>
          <path className={s.gAskLine} d="M26 23H74M62 13l12 10-12 10" />
        </g>
      ) : root === 'R3' ? (
        <>
          <circle className={s.gPast} cx="12" cy="30" r="6" />
          <circle className={s.gAsk} cx="88" cy="16" r="6" />
          <path className={`${s.gAskLine} ${s.draw}`} d="M18 30C40 30 60 16 82 16" />
        </>
      ) : (
        <>
          <rect className={s.gPast} x="8" y="26" width="24" height="9" rx="3" />
          <rect className={s.gPast} x="38" y="26" width="24" height="9" rx="3" />
          <rect className={s.gPast} x="68" y="26" width="24" height="9" rx="3" />
          <g className={s.snap}>
            <rect className={s.gAsk} x="8" y="12" width="24" height="9" rx="3" />
            <rect className={s.gTwist} x="38" y="12" width="24" height="9" rx="3" />
            <rect className={s.gAsk} x="68" y="12" width="24" height="9" rx="3" />
          </g>
        </>
      )}
    </svg>
  )
}

/** 자막 띠 — 장면마다 검은 띠 한 줄(원칙 5). 오른쪽 단추는 하나까지 */
export function ImprintCaption({ children, action, testId, glyph }: { children: ReactNode; action?: { label: string; onClick: () => void; testId?: string }; testId?: string; /** 띠 왼쪽 동작 아이콘(공개 뒤 장면 첫 박자 · 원칙 4) */ glyph?: RootId | null }) {
  return (
    <div className={s.cap} data-testid={testId}>
      {glyph ? <span style={{ width: 44, flex: 'none' }}><RootGlyph root={glyph} play /></span> : <span className={s.capWho} aria-hidden="true">장면<br />자막</span>}
      <b className={`${s.capSay} break-keep`} aria-live="polite">{children}</b>
      {action ? <button type="button" className={s.capBtn} onClick={action.onClick} data-testid={action.testId}>{action.label}</button> : null}
    </div>
  )
}
