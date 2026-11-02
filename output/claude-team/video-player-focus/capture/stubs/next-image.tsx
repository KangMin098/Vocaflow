// output/claude-team/video-player-focus/capture/stubs/next-image.tsx — harness stand-in for next/image (plain img)
/* eslint-disable @next/next/no-img-element */
export default function Image(props: { src: string; alt: string; className?: string }) { return <img src={props.src} alt={props.alt} className={props.className} /> }
