// apps/web/src/components/library/books/BookCast.tsx
'use client'

import Image from 'next/image'
import { useId } from 'react'
import useSWR from 'swr'
import { getBookCast } from '@/lib/library/book-cast'
import { getFilmBookPortraits, type FilmPortrait } from '@/lib/library/film-book-cast'
import { createClient } from '@/lib/supabase/client'

async function selectedStyle([, bookId]: readonly [string, string]) {
  const { data, error } = await createClient().from('library_books')
    .select('style:curation_metadata->>reader_illustration_style')
    .eq('id', bookId)
    .eq('status', 'published')
    .eq('copyright_safe_in_kr', true)
    .maybeSingle()

  if (error || !data) throw new Error('Book illustration style is unavailable')
  return data.style === 'film' ? 'film' : 'base'
}

const portraitClass = 'block aspect-square h-auto w-full rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg2)]'

function Portrait({ source }: { source: FilmPortrait }) {
  if (typeof source === 'string') {
    return (
      <Image alt="" src={source} width={240} height={300}
        className={portraitClass + ' object-cover object-[50%_32%]'} unoptimized />
    )
  }
  const [width, height] = source.canvas
  const [x, y, size] = source.region
  return (
    <div className={portraitClass + ' relative overflow-hidden'}>
      <Image
        alt=""
        src={source.src}
        width={width}
        height={height}
        className="absolute h-auto max-w-none"
        style={{ width: width / size * 100 + '%', left: -x / size * 100 + '%', top: -y / size * 100 + '%' }}
        unoptimized
      />
    </div>
  )
}

export function BookCast({ bookId }: { bookId: string }) {
  const headingId = useId()
  const cast = getBookCast(bookId)
  const film = getFilmBookPortraits(bookId)
  const { data: style } = useSWR(film ? ['book-cast-style', bookId] as const : null, selectedStyle)
  if (!cast) return null

  return (
    <section aria-labelledby={headingId} className="border-t border-[var(--bd)] pt-4">
      <h2 id={headingId} className="mb-3 break-keep font-display text-base font-bold text-[var(--t1)]">
        주요 등장인물
      </h2>
      <ul role="list" className="grid max-w-2xl grid-cols-2 gap-x-3.5 gap-y-[1.125rem] sm:grid-cols-4">
        {cast.characters.map(([id, name, originalName, description]) => (
          <li key={id} className="min-w-0">
            {(!film || style) && (
              <Portrait source={(style === 'film' && film?.[id]) || '/reading-illustrations/cast/' + cast.slug + '/' + id + '.webp'} />
            )}
            <h3 className="mt-2 break-keep font-display text-sm font-bold leading-snug text-[var(--t1)]">
              {name}
            </h3>
            <p lang="en" className="mt-0.5 font-english text-xs leading-snug text-[var(--t2)]">
              {originalName}
            </p>
            <p className="mt-1.5 break-keep font-body text-xs leading-relaxed text-[var(--t2)]">
              {description}
            </p>
          </li>
        ))}
      </ul>
    </section>
  )
}
