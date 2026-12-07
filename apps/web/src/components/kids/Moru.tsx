// apps/web/src/components/kids/Moru.tsx
import Image from 'next/image'

/** Original guide Pip: a coral axolotl explorer with a shell hat and a small compass. */
export function Moru({ mood = 'welcome', className = '' }: { mood?: 'welcome' | 'wonder' | 'happy'; className?: string }) {
  const poses = { welcome: '/kids/pip-guide.png', wonder: '/kids/pip-listening-v2.webp', happy: '/kids/pip-happy-v2.webp' }
  return <span className={`kids-character ${className}`} data-mood={mood} role="img" aria-label="조개 모자를 쓰고 작은 나침반을 멘 길잡이 핍">
    {Object.entries(poses).map(([pose, src]) => <Image key={pose} className="kids-character-pose" data-pose={pose} src={src} width={1024} height={1200} alt="" aria-hidden="true" sizes="(max-width: 600px) 240px, 320px" priority />)}
  </span>
}
