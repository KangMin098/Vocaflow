// apps/web/src/components/kids/PaperWord.tsx
// 종이 글자(PLAY_VISUAL_STYLE §통합 스타일): 영어 낱말을 글자마다 다른 원색·살짝 기운 오려 붙인 종이 글자로 보인다.
// 글자 하나하나가 눈에 띄어 철자에 시선이 간다. 읽기 순서·textContent 는 원래 낱말 그대로다(보조기술은 부모 요소의 라벨을 쓴다).
export function PaperWord({ word }: { word: string }) {
  return <span className="play-paper-word">{[...word].map((letter, index) => <span key={index} data-i={index % 6} data-space={letter === ' ' || undefined}>{letter}</span>)}</span>
}
