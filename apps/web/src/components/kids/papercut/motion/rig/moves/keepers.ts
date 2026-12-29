// apps/web/src/components/kids/papercut/motion/rig/moves/keepers.ts
import tam from './tam-keeper.webp'
import lok from './lok-keeper.webp'
import pem from './pem-keeper.webp'
import gus from './gus-keeper.webp'
import wen from './wen-keeper.webp'
import zin from './zin-keeper.webp'
import hum from './hum-keeper.webp'
export const extra: Record<string,string> = { tam: tam.src ?? String(tam), lok: lok.src ?? String(lok), pem: pem.src ?? String(pem), gus: gus.src ?? String(gus), wen: wen.src ?? String(wen), zin: zin.src ?? String(zin), hum: hum.src ?? String(hum) }
export const atlas: Record<string,Record<string,number[]>> = {
 "tam": {
  "rest": [
   0,
   0,
   640,
   640
  ],
  "point": [
   640,
   0,
   640,
   640
  ],
  "think": [
   1280,
   0,
   640,
   640
  ],
  "surprise": [
   0,
   640,
   640,
   640
  ],
  "walk-a": [
   640,
   640,
   640,
   640
  ],
  "walk-b": [
   1280,
   640,
   640,
   640
  ]
 },
 "lok": {
  "rest": [
   0,
   0,
   640,
   640
  ],
  "point": [
   640,
   0,
   640,
   640
  ],
  "think": [
   1280,
   0,
   640,
   640
  ],
  "surprise": [
   0,
   640,
   640,
   640
  ],
  "walk-a": [
   640,
   640,
   640,
   640
  ],
  "walk-b": [
   1280,
   640,
   640,
   640
  ]
 },
 "pem": {
  "rest": [
   0,
   0,
   640,
   640
  ],
  "point": [
   640,
   0,
   640,
   640
  ],
  "think": [
   1280,
   0,
   640,
   640
  ],
  "surprise": [
   0,
   640,
   640,
   640
  ],
  "walk-a": [
   640,
   640,
   640,
   640
  ],
  "walk-b": [
   1280,
   640,
   640,
   640
  ]
 },
 "gus": {
  "rest": [
   0,
   0,
   640,
   640
  ],
  "point": [
   640,
   0,
   640,
   640
  ],
  "think": [
   1280,
   0,
   640,
   640
  ],
  "surprise": [
   0,
   640,
   640,
   640
  ],
  "walk-a": [
   640,
   640,
   640,
   640
  ],
  "walk-b": [
   1280,
   640,
   640,
   640
  ]
 },
 "wen": {
  "rest": [
   0,
   0,
   640,
   640
  ],
  "point": [
   640,
   0,
   640,
   640
  ],
  "think": [
   1280,
   0,
   640,
   640
  ],
  "surprise": [
   0,
   640,
   640,
   640
  ],
  "walk-a": [
   640,
   640,
   640,
   640
  ],
  "walk-b": [
   1280,
   640,
   640,
   640
  ]
 },
 "zin": {
  "rest": [
   0,
   0,
   640,
   640
  ],
  "point": [
   640,
   0,
   640,
   640
  ],
  "think": [
   1280,
   0,
   640,
   640
  ],
  "surprise": [
   0,
   640,
   640,
   640
  ],
  "walk-a": [
   640,
   640,
   640,
   640
  ],
  "walk-b": [
   1280,
   640,
   640,
   640
  ]
 },
 "hum": {
  "rest": [
   0,
   0,
   640,
   640
  ],
  "sleep": [
   640,
   0,
   640,
   640
  ],
  "stir": [
   1280,
   0,
   640,
   640
  ],
  "open": [
   0,
   640,
   640,
   640
  ],
  "rise": [
   640,
   640,
   640,
   640
  ]
 }
}
