// apps/web/scripts/csat-listening/load.mts
//
// **듣기 문항 구조화 자료 적재** — 공유 폴더 `_v/listening/<exam_id>.json`(저장소 밖)을 개발 DB 의 새 표
// `csat_listening_items` 에 넣는다(마이그레이션 20261115080000). 내부 분석 · 검증용 · 서버 전용.
// 기존 표(csat_items 등)는 읽지도 쓰지도 않는다.
//
//   npx tsx scripts/csat-listening/load.mts --dir <_v/listening 폴더>            (검사만 — DB 에 쓰지 않는다)
//   npx tsx scripts/csat-listening/load.mts --dir <_v/listening 폴더> --commit   (upsert)
//
// 재실행 안전: item_id 기준 upsert(같은 파일이면 같은 행). 빈 값을 넣지 않는다 — 발문 · 대본이 비었거나 선지가 5개가 아니거나
// 품질이 missing 인 문항은 건너뛰고 수를 출력한다. 대본 · 선지는 화면 · 로그에 출력하지 않는다(수만 말한다).
// 복구: 표 롤백(`drop table public.csat_listening_items`) 또는 `delete … where exam_id = …`.
import fs from 'node:fs'
import path from 'node:path'
import { arg, flag, serviceDb } from '../csat-lecture/env.mts'

interface Src {
  item_id: string; exam_id: string; no: number; type: string; stem: string; choices: (string | null)[]; visual: boolean
  transcript: string; answer: number | null; points: number | null; extract_quality: 'ok' | 'partial' | 'missing'
  notes?: string | null; form?: string | null; visual_note?: string | null
}

const dir = path.resolve(arg('dir') ?? '')
if (!arg('dir')) throw new Error('--dir 이 필요하다')
const rows: Record<string, unknown>[] = []
const skipped: Record<string, number> = {}
const skip = (why: string) => { skipped[why] = (skipped[why] ?? 0) + 1 }
const perExam: Record<string, number> = {}
for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json')).sort()) {
  const items = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')) as Src[]
  if (!Array.isArray(items)) continue
  for (const it of items) {
    if (it.item_id !== `${it.exam_id}#${it.no}` || `${it.exam_id}.json` !== f) { skip('키 불일치'); continue }
    if (it.extract_quality === 'missing') { skip('missing'); continue }
    if (!it.stem?.trim() || !it.transcript?.trim()) { skip('발문 · 대본 없음'); continue }
    if (!Array.isArray(it.choices) || it.choices.length !== 5) { skip('선지 5개 아님'); continue }
    if (it.answer != null && !(it.answer >= 1 && it.answer <= 5)) { skip('정답 범위'); continue }
    rows.push({
      item_id: it.item_id, exam_id: it.exam_id, no: it.no, form: it.form ?? null, listening_type: it.type || '?', stem: it.stem.trim(),
      choices: it.choices.map((c) => c ?? ''), visual: Boolean(it.visual), visual_note: it.visual_note ?? null, transcript: it.transcript.trim(),
      answer: it.answer ?? null, points: it.points ?? null, extract_quality: it.extract_quality, notes: it.notes ?? null, source: 'kice-board',
    })
    perExam[it.exam_id] = (perExam[it.exam_id] ?? 0) + 1
  }
}
console.log(JSON.stringify({ exams: Object.keys(perExam).length, rows: rows.length, skipped }))
if (flag('commit')) {
  const db = await serviceDb()
  for (let i = 0; i < rows.length; i += 200) {
    const { error } = await db.from('csat_listening_items').upsert(rows.slice(i, i + 200), { onConflict: 'item_id' })
    if (error) throw new Error(error.message)
  }
  const { count, error } = await db.from('csat_listening_items').select('item_id', { count: 'exact', head: true })
  if (error) throw new Error(error.message)
  if (count == null) throw new Error('행 수를 읽지 못했다')
  console.log(JSON.stringify({ committed: rows.length, table_rows: count }))
}
