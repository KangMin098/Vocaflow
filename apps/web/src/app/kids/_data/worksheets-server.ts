// apps/web/src/app/kids/_data/worksheets-server.ts
import 'server-only'
import { readFile, realpath, stat } from 'node:fs/promises'
import path from 'node:path'
import type { SupabaseClient } from '@supabase/supabase-js'
import { brandFingerprint } from '@vocaflow/library-pipeline'
import { createAdminClient } from '@/lib/supabase/admin'
import { parsePlayWorksheetEntries, playWorksheetUnitRevision, validatePlayWorksheetEntry, validatePlayWorksheetHtml, type PlayWorksheetEntry } from '@/lib/play-worksheets/model'
import { guardianClient, ownedChild } from './profiles'
import { loadPlayCatalog, playBundlesEnabled } from './bundle-server'

export interface PlayWorksheetSummary { id: string; title: string; unitId: string; unitRevision: string; artifactRevision: string; pages: 2; parentGuide: string[] }
export interface PlayWorksheetState { available: boolean; units: PlayWorksheetSummary[] }
interface WorksheetDocument { summary: PlayWorksheetSummary; html: string }
const unavailable = (): PlayWorksheetState => ({ available: false, units: [] })

/** Trusted server callers must establish their own guardian/admin authorization first. */
export async function readPlayWorksheetHtml(entry: PlayWorksheetEntry): Promise<string> {
  validatePlayWorksheetEntry(entry)
  // Logical /worksheets paths are never public files. Only this private, committed
  // artifact directory is served through the authenticated route.
  const root = await realpath(path.resolve(process.cwd(), 'content/play-worksheets'))
  const file = await realpath(path.join(root, path.basename(entry.htmlPath)))
  if (!file.startsWith(root + path.sep)) throw new Error('Worksheet path outside private root')
  const info = await stat(file)
  if (!info.isFile() || info.size < 1 || info.size > 512000) throw new Error('Worksheet artifact unavailable')
  const html = await readFile(file, 'utf8')
  validatePlayWorksheetHtml(entry, html)
  return html
}
async function documents(childId: string, requestedId?: string): Promise<WorksheetDocument[]> {
  const { db: guardian, guardianId } = await guardianClient()
  await ownedChild(guardian, guardianId, childId)
  if (!playBundlesEnabled()) return []
  const db = createAdminClient() as unknown as SupabaseClient
  const source = await db.from('textbook_volume_renders').select('series,band,status,brand_fingerprint,failed_checks,colophon', { count: 'exact' }).eq('series', 'everyen-play').eq('band', 0)
  if (source.error || !Array.isArray(source.data) || source.count !== source.data.length || source.data.length > 1) throw new Error('Worksheet source unavailable')
  if (!source.data.length) return []
  const row = source.data[0]
  if (row.series !== 'everyen-play' || row.band !== 0 || typeof row.status !== 'string' || !Array.isArray(row.failed_checks) || row.failed_checks.some(value => typeof value !== 'string')) throw new Error('Invalid worksheet source')
  if (row.status !== 'published' || row.brand_fingerprint !== brandFingerprint() || row.failed_checks.length) return []
  if (!row.colophon || typeof row.colophon !== 'object' || !('playWorksheet' in row.colophon)) return []
  const entries = parsePlayWorksheetEntries(row.colophon), catalog = await loadPlayCatalog(childId)
  if (!catalog.bundle) throw new Error('Active published release required')
  const candidates = entries.flatMap(entry => {
    if (requestedId && `${entry.unitId}-${entry.artifactRevision}` !== requestedId) return []
    const unit = catalog.units.find(unit => unit.id === entry.unitId)
    if (!unit || !catalog.sourceRefs?.some(ref => ref.kind === 'worksheet' && ref.id === 'everyen-play:0' && ref.unitId === unit.id)) return []
    if (!catalog.islands.some(island => island.vLevel === 0 && island.levels.some(level => level.vLevel === 0 && level.unitIds.includes(unit.id)))) return []
    const quiz = catalog.quizzes.find(quiz => quiz.id === unit.quizId && quiz.unitId === unit.id)
    if (!quiz || playWorksheetUnitRevision(unit, catalog.courses, quiz) !== entry.unitRevision || entry.spec.words.some(word => !unit.wordIds.includes(word))) return []
    return [{ entry, unit }]
  })
  if (!candidates.length) return []
  const words = [...new Set(candidates.flatMap(({ unit }) => [...unit.wordIds]))]
  const [core, safe] = await Promise.all([
    db.from('dictionary_kid_core').select('word', { count: 'exact' }).eq('kid_v_level', 0).in('word', words),
    db.from('shared_dictionary').select('word,kid_safe', { count: 'exact' }).eq('kid_safe', true).in('word', words),
  ])
  if (core.error || safe.error || !Array.isArray(core.data) || !Array.isArray(safe.data) || core.count !== core.data.length || safe.count !== safe.data.length) throw new Error('Worksheet word approval unavailable')
  const coreWords = new Set(core.data.map(item => item.word)), safeWords = new Set(safe.data.filter(item => item.kid_safe === true).map(item => item.word))
  const results: WorksheetDocument[] = []
  for (const {entry,unit} of candidates) {
    if (unit.wordIds.some(word => !coreWords.has(word) || !safeWords.has(word))) continue
    const html = await readPlayWorksheetHtml(entry)
    results.push({ summary: { id: `${entry.unitId}-${entry.artifactRevision}`, title: unit.title, unitId: entry.unitId, unitRevision: entry.unitRevision, artifactRevision: entry.artifactRevision, pages: 2, parentGuide: entry.parentGuide.split(/\r?\n/).map(line => line.trim()).filter(Boolean) }, html })
  }
  return results
}
export async function loadPlayWorksheets(childId: string): Promise<PlayWorksheetState> {
  try { return { available: true, units: (await documents(childId)).map(document => document.summary) } }
  catch { return unavailable() }
}
/** Authenticated GET calls this afresh; a previous listing never grants byte access. */
export async function readPlayWorksheet(childId: string, id: string): Promise<WorksheetDocument | null> {
  if (!/^[a-z0-9][a-z0-9-]{0,119}$/.test(id)) return null
  return (await documents(childId, id)).find(document => document.summary.id === id) ?? null
}
