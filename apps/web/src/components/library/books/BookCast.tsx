// apps/web/src/components/library/books/BookCast.tsx
import Image from 'next/image'
import { useId } from 'react'
import { getBookCast } from '@/lib/library/book-cast'

export function BookCast({ bookId }: { bookId: string }) {
  const headingId = useId()
  const cast = getBookCast(bookId)
  if (!cast) return null

  return (
    <section aria-labelledby={headingId} className="border-t border-[var(--bd)] pt-4">
      <h2 id={headingId} className="mb-3 break-keep font-display text-base font-bold text-[var(--t1)]">
        주요 등장인물
      </h2>
      <ul role="list" className="grid max-w-2xl grid-cols-2 gap-x-3.5 gap-y-[1.125rem] sm:grid-cols-4">
        {cast.characters.map(([id, name, originalName, description]) => (
          <li key={id} className="min-w-0">
            <Image
              alt=""
              src={`/reading-illustrations/cast/${cast.slug}/${id}.webp`}
              width={240}
              height={300}
              className="block aspect-square h-auto w-full rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg2)] object-cover object-[50%_32%]"
              unoptimized
            />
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
