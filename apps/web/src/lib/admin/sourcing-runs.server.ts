// apps/web/src/lib/admin/sourcing-runs.server.ts
// 소싱 요청 실행 기록 파일 읽기(서버 전용). 경로는 고정 루트 + 검증된 디렉터리 이름 + 고정 파일 이름만 쓴다.
import 'server-only'
import { readdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import {
  SOURCING_RUN_FILES,
  isSafeRunId,
  normalizeSourcingRun,
  sortRunIds,
  type SourcingRunFile,
  type SourcingRunView,
} from './sourcing-runs'

const MAX_RUNS = 30
const MAX_FILE_BYTES = 2_000_000

export function sourcingRunsRoot(cwd = process.cwd()) {
  return path.resolve(cwd, '..', '..', 'scripts', 'lcp', 'sourcing', 'runs')
}

async function readOptional(root: string, id: string, file: SourcingRunFile): Promise<string | null> {
  const full = path.resolve(root, id, file)
  if (!full.startsWith(root + path.sep)) return null
  try {
    const text = await readFile(full, 'utf8')
    return text.length > MAX_FILE_BYTES ? null : text
  } catch {
    return null
  }
}

export async function loadSourcingRuns(root = sourcingRunsRoot()): Promise<SourcingRunView[]> {
  let ids: string[]
  try {
    const entries = await readdir(root, { withFileTypes: true })
    ids = sortRunIds(entries.filter((e) => e.isDirectory() && isSafeRunId(e.name)).map((e) => e.name)).slice(0, MAX_RUNS)
  } catch {
    return []
  }
  return Promise.all(
    ids.map(async (id) => {
      const files: Partial<Record<SourcingRunFile, string | null>> = {}
      await Promise.all(SOURCING_RUN_FILES.map(async (f) => { files[f] = await readOptional(root, id, f) }))
      return normalizeSourcingRun({ id, files })
    })
  )
}
