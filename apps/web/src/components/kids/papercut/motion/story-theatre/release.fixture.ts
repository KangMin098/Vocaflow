// apps/web/src/components/kids/papercut/motion/story-theatre/release.fixture.ts
// Vitest only. Exercise the same allowlist path as the application.
import type { Day } from './playback'
import { forSelectedBook, type Candidate, type AcceptedFile } from './server/select'
import approvals from './server/approvals.json'
export function selectStory(book: Candidate | null, file: AcceptedFile | null, day: Day) {
  const list: unknown[] = approvals.approvedFiles
  if (!file) return forSelectedBook(book, day)
  list.push({
    ...file,
    rightsRef: 'test',
    verifiedGetBytes: file.bytes,
    mime: 'video/mp4',
    rangeVerified: true,
    reviews: ['test-a', 'test-b'].map((model) => ({
      model,
      ref: model,
      pass: true,
      sha256: file.sha256,
    })),
  })
  try {
    return forSelectedBook(book, day)
  } finally {
    list.pop()
  }
}
