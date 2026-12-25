// apps/web/src/components/kids/PlayGuardianDecodeCheck.tsx
// 보완 10.4 보호자 쪽 — 섬 3 끝 「New words!」(처음 보는 낱말 읽기 확인) 결과와, 선택 사항인 「읽었어요」 한 번.
// 보호자 화면이라 한국어. 기록은 이 기기에만 있다(아이 화면과 같은 저장소). 발음 점수·녹음·걸린 시간은 다루지 않는다.
'use client'
import { useEffect, useState } from 'react'
import { BookOpen, Check } from 'lucide-react'
import { DECODE_PASS_MIN, deviceStorage, EMPTY_DECODE_RECORD, guardianReadWords, kstDay, markGuardianRead, readDecodeRecord, writeDecodeRecord, type DecodeRecord } from '@/lib/play-content/decode-check'

const dayKo = (day: string) => { const [, m, d] = day.split('-'); return `${Number(m)}월 ${Number(d)}일` }

export function PlayGuardianDecodeCheck({ childId, now }: { childId: string; /** 오늘(주입 — 없으면 누를 때 기기 시계) */ now?: () => Date }) {
  const [record, setRecord] = useState<DecodeRecord>(EMPTY_DECODE_RECORD)
  const [marked, setMarked] = useState<string[]>([])
  const [failed, setFailed] = useState(false)
  useEffect(() => { setRecord(readDecodeRecord(deviceStorage(), childId)); setMarked([]) }, [childId])
  const last = record.attempts.at(-1)
  if (!last) return null
  const passed = record.attempts.some(item => item.passed)
  const words = guardianReadWords(record)
  function save() {
    const next = markGuardianRead(record, marked, kstDay((now ?? (() => new Date()))()))
    if (next === record) return
    if (!writeDecodeRecord(deviceStorage(), childId, next)) { setFailed(true); return }
    setFailed(false); setRecord(next)
  }
  return (
    <section className="kids-guardian-card play-guardian-decode" aria-labelledby={`decode-${childId}`}>
      <h4 id={`decode-${childId}`}><BookOpen size={18} aria-hidden="true" /> 처음 보는 낱말 읽기(섬 3 끝)</h4>
      <p>
        {dayKo(last.day)} · 낱말 10개 중 <b>{last.correct}</b>개를 글자만 보고 그림과 맞혔어요.{' '}
        {passed ? '「혼자 읽을 수 있어요」 책을 먼저 권합니다.' : `${DECODE_PASS_MIN}개 이상이면 혼자 읽을 책을 먼저 권합니다. 코스와 책은 그대로 열려 있고, 유닛 넷을 마칠 때마다 다시 권합니다.`}
      </p>
      {record.guardianRead
        ? <p role="status"><Check size={16} aria-hidden="true" /> 읽었어요 — {dayKo(record.guardianRead.day)} · {record.guardianRead.words.join(', ')}</p>
        : words.length > 0 && (
          <fieldset>
            <legend>선택: 아이가 아래 낱말을 소리 내어 읽으면 표시하고 「읽었어요」를 한 번 눌러 주세요. 누르지 않아도 아무것도 막지 않습니다.</legend>
            {words.map(word => (
              <label key={word} className="play-guardian-decode-word">
                <input type="checkbox" checked={marked.includes(word)} onChange={event => setMarked(list => event.target.checked ? [...list, word] : list.filter(item => item !== word))} />
                <span lang="en">{word}</span>
              </label>
            ))}
            <button type="button" className="kids-guardian-action" disabled={!marked.length} onClick={save}>읽었어요</button>
            {failed && <p role="alert">이 기기에 저장하지 못했어요.</p>}
          </fieldset>
        )}
      <p className="play-guardian-decode-note">발음 점수와 녹음은 남기지 않습니다. 이 기록은 이 기기에만 있습니다.</p>
    </section>
  )
}
