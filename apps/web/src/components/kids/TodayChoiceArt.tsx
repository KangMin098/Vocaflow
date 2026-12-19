// apps/web/src/components/kids/TodayChoiceArt.tsx
import Image from 'next/image'
import { flatArt } from '@/lib/play-content/flat-art'

// 본문이 인쇄된 원서의 질문 보기에서만 그림 영역을 표시한다.
// 검수한 1600×800 원본의 [왼쪽, 위, 너비, 높이]. 개정으로 그림이 바뀌면 적용하지 않는다.
const frames: Readonly<Record<string, readonly [number, number, number, number]>> = {
  // Joanna’s Grannies
  'eac9dcabfc7c3cb73ad3f09bd9d231d11c3f12124500be8c9ef37764c06b3506.webp': [815, 0, 785, 800],
  'c97a7d335a87689cc54aee53786f9cdd2003f99b9c970f1a1d9327a507b8a04b.webp': [815, 0, 785, 800],
  'ab7168d611312c1631de0a782aeb03802c105b4be0aa1e9e53687e2884540b0a.webp': [815, 0, 785, 800],
  // Dudu’s Hat
  '91ff1c5e6f5d158d5bf095b37b84e7d5eab251a50dab1c5b6585c1d9aeb7867d.webp': [735, 275, 865, 525],
  'ae4afb0181c9e87322a9d0d8da7768dde561831eaed661ba742866cc4318b2be.webp': [0, 350, 800, 450],
  '8cbcf12e69f9c2675d0c387f2a50d7f53f052bb9ce4430b764e6a7048270f837.webp': [800, 140, 800, 660],
  '7cb7de27ae72fa1b025c23995ddba6ac67e434f542b73a167bba6e81a296f6e8.webp': [392, 295, 398, 505],
  '90adbf7f61b367af265014fc457b3c918d20d22009cc14fe125d1a42f3280eb8.webp': [0, 278, 1600, 522],
  '73b69a5493a166940bcc653c1bac6e3ebeddc095b83ab14ace28d4c1b677c3a9.webp': [0, 300, 1600, 500],
}

export function TodayChoiceArt({ image }: { image: string }) {
  const frame = frames[image.split('/').pop() ?? '']
  if (!Array.isArray(frame)) return <Image src={flatArt(image)} alt="" width={200} height={140} />
  const [x, y, width, height] = frame
  const scale = Math.min(200 / width, 140 / height)
  return <span aria-hidden="true" style={{ display: 'grid', placeItems: 'center', width: 200, height: 140 }}>
    <span style={{ display: 'block', position: 'relative', overflow: 'hidden', width: width * scale, height: height * scale }}>
      <Image src={image} alt="" width={1600} height={800} unoptimized
        style={{ position: 'absolute', maxWidth: 'none', width: 1600 * scale, height: 800 * scale, left: -x * scale, top: -y * scale }} />
    </span>
  </span>
}
