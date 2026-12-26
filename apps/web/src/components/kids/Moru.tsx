// apps/web/src/components/kids/Moru.tsx
import Image from 'next/image'

/** Original guide Pip: a coral axolotl explorer with a shell hat and a small compass. */
export function Moru({ mood = 'welcome', className = '' }: { mood?: 'welcome' | 'wonder' | 'happy'; className?: string }) {
  const poses = { welcome: '/kids/pip-pose-point.webp', wonder: '/kids/pip-pose-listen.webp', happy: '/kids/pip-pose-cheer.webp' }
  return <span className={`kids-character ${className}`} data-mood={mood} role="img" aria-label="Pip the guide, with a shell hat and a little compass" lang="en">
    {Object.entries(poses).map(([pose, src]) => <Image key={pose} className="kids-character-pose" data-pose={pose} src={src} width={420} height={480} alt="" aria-hidden="true" sizes="(max-width: 600px) 240px, 320px" priority />)}
  </span>
}
