// apps/web/src/components/wordvault/__tests__/study-single-rating.test.tsx
// @vitest-environment node
// T-0325 — 보이는 단어 한 장에 대한 자기평가 한 번 = SRS 갱신 한 번.
// 실제 StudyMode 를 실제 브라우저(Chromium)에 마운트해 실제 http://127.0.0.1 서버로 띄우고, 인증 · 캐시 · 대기열 · flush ·
// 음성 · 라우터는 기록용 대역으로 둔다(실제 Auth · DB 없음). 하네스는 output/claude-team/wordvault-single-rating/ 에 있다.
// 기준선(수정 전 main ef7f79cec 의 StudyMode)은 같은 task 이중 입력 · 붙잡아 둔 앞 단어 콜백이 같은 단어를 두 번 넣는 반례를 그대로 보여야 한다.
// 별개 task 의 실제 입력(누른 채 자동 반복 · 실제 더블클릭)은 기준선에서도 1회였다 — 결함으로 세지 않는다.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'

const WEB = path.resolve(__dirname, '../../../..')
const REPO = path.resolve(WEB, '../..')
const HARNESS = path.join(REPO, 'output/claude-team/wordvault-single-rating')
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 't0325-'))

interface Summary { applyReview: number; cacheCard: number; enqueueWords: string[]; onExit: number; flush: number; pageErrors: string[] }
interface Run { manifest: { source_ref: string }; results: Record<string, Summary> }

function run(mode: 'baseline' | 'current'): Run {
  const env = { ...process.env, T0325_HARNESS_DIR: TMP, T0325_RUN_OUT: path.join(TMP, `run-${mode}.json`) }
  const tsx = path.join(REPO, 'node_modules/tsx/dist/cli.mjs')
  execFileSync(process.execPath, [tsx, '--tsconfig', 'scripts/tsconfig.harness.json', path.join(HARNESS, 'build-harness.mts'), ...(mode === 'baseline' ? ['--baseline'] : [])], { cwd: WEB, env, stdio: 'pipe' })
  execFileSync(process.execPath, [path.join(HARNESS, 'run-harness.mjs'), mode], { cwd: REPO, env, stdio: 'pipe', maxBuffer: 1 << 26 })
  return JSON.parse(fs.readFileSync(env.T0325_RUN_OUT, 'utf8')) as Run
}

let baseline: Run
let current: Run
beforeAll(() => {
  baseline = run('baseline')
  current = run('current')
}, 600_000)

describe('기준선 반례 보존(ef7f79cec StudyMode)', () => {
  it('기준선 원문은 수정 전 커밋에 고정돼 있다', () => {
    expect(baseline.manifest.source_ref).toBe('ef7f79cecd85c2971567ae485a86f053f7372eeb')
    expect(current.manifest.source_ref).toBe('worktree')
  })
  it.each(['same_task_double_click', 'same_task_click_and_key', 'same_task_key_repeat', 'retained_previous_callback'])('%s: 같은 단어가 두 번 기록된다', (name) => {
    expect(baseline.results[name].enqueueWords).toEqual(['harbor', 'harbor'])
  })
  it('마지막 단어 이중 click: 기록 2 · onExit 2', () => {
    expect(baseline.results.last_word_double_click.enqueueWords).toEqual(['meadow', 'meadow'])
    expect(baseline.results.last_word_double_click.onExit).toBe(2)
  })
  it.each(['native_key_hold_repeat', 'native_dblclick'])('%s: 별개 task 실제 입력은 기준선에서도 1회(결함 아님)', (name) => {
    expect(baseline.results[name].enqueueWords).toEqual(['harbor'])
  })
})

describe('수정 후: 보이는 단어 한 장 = 평가 한 번', () => {
  it.each(['same_task_double_click', 'same_task_click_and_key', 'same_task_key_repeat', 'native_key_hold_repeat', 'native_dblclick', 'retained_previous_callback'])('%s: apply · cache · enqueue 각 1', (name) => {
    const r = current.results[name]
    expect([r.applyReview, r.cacheCard, r.enqueueWords]).toEqual([1, 1, ['harbor']])
    expect(r.pageErrors).toEqual([])
  })
  it('계정이 바뀐 뒤의 붙잡힌 콜백 · 키 입력은 0(기존 인증 경계)', () => {
    const r = current.results.account_changed_retained
    expect([r.applyReview, r.cacheCard, r.enqueueWords.length]).toEqual([0, 0, 0])
  })
  it('정상 흐름: 새로 공개한 단어마다 하나씩, 완료 · flush 한 번', () => {
    const r = current.results.legit_three_words
    expect(r.enqueueWords).toEqual(['harbor', 'lantern', 'meadow'])
    expect([r.onExit, r.flush]).toEqual([1, 1])
  })
  it('마지막 단어 이중 click: 기록 1 · onExit 1 · flush 1', () => {
    const r = current.results.last_word_double_click
    expect([r.enqueueWords, r.onExit, r.flush]).toEqual([['meadow'], 1, 1])
  })
})
