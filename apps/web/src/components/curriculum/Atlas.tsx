// apps/web/src/components/curriculum/Atlas.tsx
import { SceneArt } from '@/components/layout/SceneArt'
import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight, Map } from 'lucide-react'
import { BANDS, typicalLabel, type BandSlug } from '@/lib/curriculum/bands'
import { BandLink } from './CurriculumTrack'
import s from './atlas.module.css'

function Print({ scene, large = false, lift = false }: { scene: BandSlug | 'today'; large?: boolean; lift?: boolean }) {
  if (large)
    return (
      <SceneArt
        squareSize={508}
        src={'/art/atlas/' + scene + '.webp'}
        className={s.print}
        sizes="(min-width:900px) 508px, 40vw"
        priority
      />
    )
  return (
    <Image
      unoptimized
      aria-hidden
      alt=""
      src={`/art/atlas/${scene}.webp`}
      width={508}
      height={508}
      sizes="(min-width: 900px) 240px, 100px"
      // 카드 안 그림 — 카드에 손을 올리면 한 칸 떠오른다(MOTION_BY_CONTENT §4 `.vf-illo-lift`)
      className={lift ? `${s.print} vf-illo-lift` : s.print}
    />
  )
}

export function CourseIndex({
  current,
  illustrated = false,
  onNavigate,
}: {
  current?: BandSlug
  illustrated?: boolean
  onNavigate?: () => void
}) {
  return (
    <nav aria-label="구간별 안내" className={illustrated ? s.gallery : s.index}>
      {!illustrated && (
        <Link className={s.map} href="/curriculum" onClick={onNavigate}>
          <Map size={18} aria-hidden /> 전체 지도
        </Link>
      )}
      {BANDS.map((b) => {
        const name = (
          <>
            <span>{b.label}</span>
            <strong>{b.course.label}</strong>
          </>
        )
        return illustrated ? (
          <BandLink
            key={b.slug}
            href={`/for/${b.slug}`}
            band={b.band}
            from="map"
            target="band"
            className={s.card}
          >
            <div>
              <Print scene={b.slug} lift />
            </div>
            <div>
              {name}
              <small>{typicalLabel(b)}</small>
              <ArrowRight size={19} aria-hidden />
            </div>
          </BandLink>
        ) : (
          <Link
            key={b.slug}
            href={`/for/${b.slug}`}
            aria-current={current === b.slug ? 'location' : undefined}
            className={s.item}
            onClick={onNavigate}
          >
            <Print scene={b.slug} />
            <div>{name}</div>
          </Link>
        )
      })}
    </nav>
  )
}

export function AtlasHeader({
  scene,
  children,
  compact = false,
}: {
  scene: BandSlug | 'today'
  children: React.ReactNode
  compact?: boolean
}) {
  return (
    <div className={s.hero} data-compact={compact} data-scene={scene}>
      <div className={s.copy}>{children}</div>
      {!compact && (
        <div className={`${s.picture} vf-illo`} aria-hidden>
          {/* 큰 그림은 도착 + 느린 떠다님(MOTION_BY_CONTENT §4 `.vf-illo`) */}
          <Print scene={scene} large />
        </div>
      )}
    </div>
  )
}

export function CourseHead({
  slug,
  title,
  children,
  headingId,
}: {
  slug: BandSlug
  title: string
  children?: React.ReactNode
  headingId?: string
}) {
  const band = BANDS.find((b) => b.slug === slug)!
  return (
    <>
      <CourseIndex current={slug} />
      <AtlasHeader scene={slug} compact>
        <Link className={s.back} href={`/for/${slug}`}>
          {band.label} 과정 안내 <ArrowRight size={16} aria-hidden />
        </Link>
        <h1 id={headingId}>{title}</h1>
        {children}
      </AtlasHeader>
    </>
  )
}
