// scripts/kids/voice/queue/probe.mjs
// 낱소리 가능성 시험(26차-3 사용자 지시 · 시험 몫만) — kind 'phoneme_probe'.
// - 시험 길(test)이고 출력이 scripts/kids/voice/checks/ 아래일 때만 대기열에 들어간다(targets.mjs blockedReason). 생산 phoneme·letter_phoneme 막힘은 그대로.
// - 받아 적기 대조는 낱소리에 뜻이 없다 → run 은 검증·장부·고침 묶음·반 쪼개기를 하지 않는다. 조각 파일만 checks/ 에 남기고 판정은 따로(사람 대신 다른 모델 + 기계 지표).
// - 같은 날·다음 날 -tN 다시 보내기가 생기지 않는다(enqueueFixes 가 probe 조각을 버린다).
import fs from 'node:fs'
import path from 'node:path'

import { toWav } from '../gemini-tts.mjs'
import { assemble } from './assemble.mjs'
import { ROOT } from './config.mjs'
import { enqueue } from './queue.mjs'
import { cutForTexts, floatToPcm, pcmToFloat, slice } from './split.mjs'
import { PROBE_KIND } from './targets.mjs'

export const isProbe = (x) => x?.kind === PROBE_KIND

/** 시험 조각 파일(r26 phoneme-test-segments.json 모양) → 조각 목록(순수). common + requests[].style + segments[]. */
export function probeSegments(spec) {
  const c = spec?.common ?? {}
  if (c.kind !== PROBE_KIND || c.lane !== 'test') throw new Error(`시험 조각 파일의 common 은 kind ${PROBE_KIND} · lane test 여야 한다`)
  const out = []
  for (const r of spec.requests ?? []) {
    if (!r.style) throw new Error(`${r.variant ?? '?'}: style 없음`)
    for (const s of r.segments ?? []) out.push({ id: s.id, out: s.out, group: c.group, kind: c.kind, lane: c.lane, priority: c.priority ?? 3, lang: c.lang ?? 'en', text: s.text, voice: c.voice, style: r.style, model: c.model, order: s.order, variant: r.variant, target: s.target })
  }
  if (!out.length) throw new Error('시험 조각이 없다')
  return out
}

/** 대기열에 넣고 새로 든 시험 요청만 승인 표시(순수 — q 를 바꾼다). by = 승인 출처(사용자 지시 이름). 반환 enqueue 결과 + ids. */
export function enqueueProbe(q, spec, cfg, at, by) {
  if (!by) throw new Error('승인 출처(--by)가 필요하다')
  const requests = assemble(probeSegments(spec), cfg)
  const before = new Set(q.items.map((i) => i.id))
  const res = enqueue(q, requests, at)
  const ids = []
  for (const it of q.items) {
    if (before.has(it.id) || !isProbe(it) || it.state !== 'queued') continue
    it.approved = true
    it.approved_by = by
    it.no_retry = true
    ids.push(it.id)
  }
  return { ...res, ids }
}

/** run 쪽: 시험 요청 마무리. 무음으로 잘리면 조각마다 checks/ 에 쓰고, 안 잘리면 통째 한 파일. 장부·고침·통과 셈 없음. */
export function finishProbe(item, { pcm, rate }, { at, root = ROOT, write = (f, b) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, b) } } = {}) {
  const samples = pcmToFloat(pcm)
  const texts = item.segments.map((s) => s.text)
  const cut = cutForTexts(samples, rate, texts, [0.6, 0.5, 0.8, 0.35])
  const files = []
  if (cut.ok) {
    slice(samples, rate, cut.ranges).forEach((p, i) => {
      const out = item.segments[i].out
      write(path.join(root, out), toWav(floatToPcm(p), rate).wav)
      files.push(out)
    })
  }
  const whole = item.segments[0].out.replace(/[^/]+\.wav$/, `${item.id}-whole.wav`)
  write(path.join(root, whole), toWav(pcm, rate).wav)
  item.state = 'done'
  item.judged_by = 'probe'
  item.probe = { cut: cut.ok ? (cut.how ?? 'silence') : 'failed', ...(cut.ok ? {} : { why: cut.why ?? 'split_mismatch' }), files, whole, seconds: Math.round(samples.length / rate * 100) / 100 }
  item.history.push({ at, event: 'probe_saved', cut: item.probe.cut })
  return item.probe
}
