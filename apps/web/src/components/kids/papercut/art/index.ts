// apps/web/src/components/kids/papercut/art/index.ts
// 「펼치는 책 세상」 임시 오린 종이 원화 세트 — 정식 원화는 manifest.ts 의 이름·viewBox·기준점을 그대로 지켜 파일 단위로 바꾼다.
import './papercut-art.css'
export type { ArtProps, Variant, VariantProps } from './paper'
export { PipFigure, PIP_STATES, type PipState } from './Pip'
export { HornBird, Megaphone, Crayon, OpenBook, ClosedBook, Flag, Footprint, Stamp, Conch, type FlagPicture } from './objects'
export { PipHouse, TreeBookHouse, PondPlayground, Boat, CloudPuff, Stepstone, Flower, PaperStar, PaperSun, PaperMoon, CloudDoor, Stump, Hill, Bush } from './scenery'
export { Snail, Butterfly, Frog } from './creatures'
export { BigShell, IslandLandmark, type IslandNo } from './landmarks'
export { ART_MANIFEST, type ArtManifestEntry } from './manifest'
