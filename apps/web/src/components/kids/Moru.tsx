// apps/web/src/components/kids/Moru.tsx
import Image from 'next/image'

/** Original guide Pip: a coral axolotl explorer with a shell hat and a small compass. */
export function Moru({ mood = 'welcome', className = '' }: { mood?: 'welcome' | 'wonder' | 'happy'; className?: string }) {
  return <Image className={`kids-character ${className}`} src="/kids/pip-guide.png" width={1024} height={1200} alt="조개 모자를 쓰고 작은 나침반을 멘 길잡이 핍" data-mood={mood} priority />
}