// apps/web/src/components/kids/PlayRotateGate.tsx
// Play 는 가로 패드 전용이다(PLAY_VISUAL_STYLE 「기기」). 세로이거나 960px 보다 좁은 화면에서는
// 세로·휴대폰용 배치를 보여 주지 않고 「패드를 가로로 돌려 주세요」 한 장만 보인다.
// 표시 여부는 CSS(play-rotate.css)가 정한다 — 서버 렌더·하이드레이션과 상관없이 첫 프레임부터 맞다.
// 이 요소 뒤의 형제는 그 화면에서 가려지고(visibility) 누를 수 없다.
export function PlayRotateGate() {
  return (
    <div className="play-rotate-gate" lang="en">
      <svg className="play-rotate-pad" viewBox="0 0 160 160" aria-hidden="true">
        <path className="play-rotate-arc" d="M30 52a62 62 0 0 1 64-30" />
        <path className="play-rotate-arc" d="M94 22l-12-6M94 22l-6 12" />
        <g className="play-rotate-device">
          <rect x="48" y="30" width="64" height="100" rx="12" />
          <circle cx="80" cy="118" r="4" />
        </g>
      </svg>
      <p className="play-rotate-text">Turn your pad sideways</p>
      <p className="kids-sr" lang="ko">패드를 가로로 돌려 주세요. 이 앱은 가로 화면에서만 열립니다.</p>
    </div>
  )
}
