// apps/web/src/components/marketing/site/LogoMark.tsx
// 참조 사이트의 원형 워드마크 자리(DD-68) — 우리 이름 첫 글자를 같은 선 굵기로. 서버·클라이언트 어디서나 쓴다.

import Image from 'next/image'

export function LogoMark({ size = 30 }: { size?: number }) {
  return (
    <Image src="/everyen-icon.svg" width={size} height={size} alt="" aria-hidden />
  )
}
