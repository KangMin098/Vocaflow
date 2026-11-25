// apps/web/src/components/book-reading-scenes/alice-fixture-loader.ts
import 'server-only'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
import { ALICE_FIXTURE_BOOK_ID, isAliceFixtureRequest, parseAliceChapterOne, type FixtureQuery } from './dev-fixture'

const fixture = 'packages/library-pipeline/test/fixtures/books/alice-wonderland-gutenberg/raw.txt'

export async function readAliceFixture(query: FixtureQuery, nodeEnv = process.env.NODE_ENV, cwd = process.cwd()) {
  // Enforced again at the file loader: production and non-exact requests never read fixture bytes.
  if (!isAliceFixtureRequest(ALICE_FIXTURE_BOOK_ID, query, nodeEnv)) throw Error('Alice fixture request disabled')
  let raw: string | null = null
  // Next dev is normally launched in apps/web; root launches are supported without a machine-specific path.
  for (const root of [cwd, join(cwd, '../..')]) {
    try { raw = await readFile(join(root, fixture), 'utf8'); break }
    catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error }
  }
  if (raw === null) throw Error('Repository Alice fixture unavailable')
  const data = parseAliceChapterOne(raw)
  return { ...data, provenance: { ...data.provenance, fixture, rawSha256: createHash('sha256').update(raw).digest('hex') } }
}
