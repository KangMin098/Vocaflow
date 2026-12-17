// scripts/kids/voice/stem-ten.mjs
// 신규 10권과 기존 수정 질문 2개의 요청 계획. 실제 합성은 기존 queue/run.mjs에서만 실행한다.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildScope, scopeSha } from './queue/cli.mjs'
import { loadConfig, VOICE_DIR } from './queue/config.mjs'
import { assemble, dedupe, totals } from './queue/assemble.mjs'
import { guideTargets, textCheck } from './queue/targets.mjs'

const read = name => JSON.parse(fs.readFileSync(path.join(VOICE_DIR,name),'utf8'))
export function stemTenPlan() {
  const { cfg, cast } = loadConfig()
  const { directions, sha } = read('stem-ten-directions.json')
  const narration = buildScope({ directions, cfg, cast, ledger: {clips:{}}, include:{narration:true} })
  if (narration.rejected.length || scopeSha(narration.requests.map(r=>r.id)) !== sha) throw Error('낭독 계획 불일치')
  const fixes = read('book-question-corrections.json').clips.filter(c => c.id.endsWith('-v2') && !directions.some(d => d.book_id === c.bookId))
  const clips = read('book-question-stem.json').clips
  if (directions.length !== 10 || fixes.length !== 2 || clips.length !== 30 ||
      directions.some(d => clips.filter(c => c.bookId === d.book_id).length !== 3)) throw Error('질문 범위 불일치')
  const targets = guideTargets(cast, {model: cfg.model, lines: { clips: [...fixes,...clips] }})
    .map(s => ({...s, id:s.id.replace('guide/', 'book-questions/'), out:s.out.replace('/guide/', '/book-questions/'), priority: 0}))
  if (targets.length !== 32 || targets.some(s=>textCheck(s).length)) throw Error('질문 검사 실패')
  const questions = [...targets.slice(0,2).flatMap(s=>assemble(dedupe([s]).fresh,cfg)),
    ...assemble(dedupe(targets.slice(2)).fresh,{...cfg,guide_lines_per_request:3})]
  return [...questions, ...narration.requests]
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const requests=stemTenPlan()
  console.log({...totals(requests,loadConfig().cfg), sha:scopeSha(requests.map(r=>r.id))})
}
