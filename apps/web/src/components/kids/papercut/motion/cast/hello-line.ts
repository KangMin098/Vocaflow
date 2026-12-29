// apps/web/src/components/kids/papercut/motion/cast/hello-line.ts
// 새 무리를 만날 때의 첫 말 하나. 이야기꾼이 무리마다 다르므로, 아이가 그 무리의 목소리를 처음 듣는 자리다.
// 말은 콘텐츠가 정하고 녹음한다: 글은 여기 한 곳, 소리는 아래 자리에. 소리 색인이 그 자리를 이을 때까지는 아무 말도 없이 지금처럼 만난다(없는 파일을 찾지 않는다).
import { voiceSrc } from '@/lib/play-content/voice'
import type { Group } from '../grow/cast'

/** 누가 앞에 서 있어도 맞게 이름을 넣지 않는다. 그 무리를 만날 때까지 배운 말로 */
export const HELLO_TEXT: Readonly<Record<Group, string>> = { 1: 'Come and play!', 2: 'Come and play with us!', 3: 'Come and read with us!' }
export const helloPath = (g: Group): string => `/kids/media/cast/hello-g${g}.wav`
/** 색인이 이은 첫 말. 아직이면 null */
export function helloLine(g: Group, find: (src: string) => string = voiceSrc): { text: string; audio: string } | null {
  const audio = helloPath(g), url = find(audio)
  return url && url !== audio ? { text: HELLO_TEXT[g], audio } : null
}
