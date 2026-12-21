// apps/web/src/app/admin/curation/ClassicRewritePanel.tsx
'use client'

import { useState } from 'react'
import { ClassicReaderPreview } from './ClassicReaderPreview'
import type { ClassicSource } from '@/lib/library/story/classic-source'
import { STORY_UPLOAD_MAX_BYTES } from '@/lib/library/story/types'
import { openClassicAction, prepareClassicAction, previewClassicAction } from './classic-actions'
import { CAROL_ID, classicTemplate, illustrationContext, pendingScenes, picturePassage, placementError, sceneIssue, sceneNotes, sceneStamp, type ClassicDraft, type SceneCheck } from './classic-editor'

const control = 'min-h-11 rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg)] px-3 py-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50'

function save(name: string, text: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

type Files = Record<'source' | 'policy' | 'edition', File>

export function ClassicRewritePanel({ disabled, onPrepare }: { disabled: boolean; onPrepare: (files: Files) => void }) {
  const [id, setId] = useState(CAROL_ID)
  const [source, setSource] = useState<ClassicSource>()
  const [json, setJson] = useState('')
  const [scene, setScene] = useState(0)
  const [preview, setPreview] = useState<string>()
  const [busy, setBusy] = useState(false)
  const [evidence, setEvidence] = useState('')
  const [aligned, setAligned] = useState(false)
  const [message, setMessage] = useState('')
  const [files, setFiles] = useState<Record<keyof Files, string>>()
  const change = (text: string) => {
    setAligned(false)
    setEvidence('')
    setPreview(undefined)
    setJson(text)
    setFiles(undefined)
    setMessage('')
  }
  async function run(fn: () => Promise<void>) {
    setBusy(true)
    setMessage('')
    try { await fn() } catch { setMessage('파일 또는 연결 상태를 확인하고 다시 시도하세요.') }
    finally { setBusy(false) }
  }
  async function open() {
    const result = await openClassicAction(id.trim())
    if (!result.source) return setMessage(result.error)
    setSource(result.source)
    setScene(0)
    change(JSON.stringify(result.pilot ?? classicTemplate(result.source), null, 2))
  }
  let draft: ClassicDraft | undefined
  let issue: string | null = null
  if (source) {
    try {
      const parsed: ClassicDraft = JSON.parse(json)
      issue = placementError(source, parsed)
      if (Array.isArray(parsed.units) && parsed.units.length && parsed.units.every(u =>
        u && Number.isInteger(u.first_paragraph) && Number.isInteger(u.last_paragraph) &&
        Array.isArray(u.paragraphs) && u.paragraphs.every(p => typeof p === 'string') &&
        [u.title ?? '', u.observation, u.rationale, u.reader_expectation].every(v => typeof v === 'string'))) draft = parsed
      else issue = '장면별 원문 범위와 영문 문단, 편집 근거를 입력하세요.'
    } catch { issue = '초안 JSON 형식을 확인하세요.' }
  }
  const index = draft?.units[scene] ? scene : 0
  const current = draft?.units[index]
  const paragraphs = source?.chapters.flatMap(c => c.paragraphs) ?? []
  const editScene = (update: (unit: ClassicDraft['units'][number]) => void) => {
    if (!draft || !current) return
    update(current)
    change(JSON.stringify(draft, null, 2))
  }
  const check = draft && current ? sceneNotes(draft, index) : undefined
  const note = (patch: Partial<SceneCheck>) => {
    if (!draft || !check) return
    draft.checks = { ...draft.checks, [index]: { ...check, confirmed: '', ...patch } }
    change(JSON.stringify(draft, null, 2))
  }
  async function prepare(candidate: boolean) {
    if (!source || !draft || issue) return
    if (candidate) {
      const pending = await pendingScenes(source, draft)
      const first = pending[0]
      if (first) {
        setScene(first.index)
        return setMessage(`확인이 필요한 장면 ${pending.length}개 · ${first.index + 1}회 · ${first.issue}`)
      }
    }
    const input = JSON.stringify(draft)
    if (new Blob([input]).size > STORY_UPLOAD_MAX_BYTES) return setMessage('초안이 전송 한도를 초과했습니다.')
    if (!candidate) {
      const result = await previewClassicAction(source.bookId, input)
      if (!result.edition) return setMessage(result.error ?? '미리보기를 만들 수 없습니다.')
      setPreview(result.edition)
      return setMessage('미리보기만 만들었습니다. 후보 파일에는 회차별 대조 기록이 필요합니다.')
    }
    const result = await prepareClassicAction(source.bookId, input, { evidenceRef: evidence, aligned })
    if (!result.files) return setMessage(result.error)
    setPreview(result.files.edition)
    setFiles(result.files)
    setMessage('후보 파일을 만들었습니다. 아래 검사로 넘기면 이전 파일 선택을 교체합니다.')
  }
  return (
    <details className="rounded-[var(--r-md)] border border-[var(--bd)] p-3 text-sm break-keep">
      <summary className="min-h-11 cursor-pointer py-3 font-semibold focus-visible:outline">고전 리라이팅 · 원서 삽화와 B1 각색 대조</summary>
      <fieldset disabled={disabled || busy} className="flex min-w-0 flex-col gap-3">
        <p>《A Christmas Carol》 시안을 열거나 다른 공개 영어 도서의 ID를 입력하세요. 도서를 다시 열면 저장하지 않은 초안은 사라집니다.</p>
        <div className="flex flex-wrap items-end gap-2">
          <label className="flex min-w-0 flex-1 flex-col gap-1">서가 도서 ID
            <input className={control} value={id} onChange={e => setId(e.target.value)} />
          </label>
          <button type="button" className={control} onClick={() => void run(open)}>원서 열기</button>
        </div>
        {source && <>
          <h4 className="font-semibold">{source.title} · {source.author} · {source.chapters.length}장 · 원화 {source.illustrations.length}점</h4>
          <p>{source.attribution} {source.license}</p>
          <p>원문과 양식을 내려받아 장면별로 각색하세요. 인물의 선택과 결과는 남기고, 긴 설명은 행동이나 대화로 바꿉니다. 다음 장면에서 풀릴 질문을 적고 그림이 답을 먼저 주지 않는지 살펴보세요.</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={control} onClick={() => save('classic-source.json', JSON.stringify(source, null, 2))}>대조용 원서 저장</button>
            <button type="button" className={control} onClick={() => save('classic-draft.json', json)}>현재 초안 저장</button>
            <label>각색 초안 열기 <input type="file" accept=".json" className={control + ' max-w-full'} onChange={e => {
              const f = e.target.files?.[0]
              e.target.value = ''
              if (f) void run(async () => {
                if (f.size > STORY_UPLOAD_MAX_BYTES) return setMessage('초안이 전송 한도를 초과했습니다.')
                const text = await f.text()
                const next = JSON.parse(text)
                if (next?.bookId !== source.bookId || next.sourceHash !== source.sourceHash) return setMessage('도서 또는 원문 버전이 다릅니다.')
                change(text)
                setScene(0)
              })
            }} /></label>
          </div>
          <details>
            <summary className="min-h-11 cursor-pointer py-3 focus-visible:outline">초안 JSON 직접 편집</summary>
            <p>originalLanguage에 원작 언어 코드를 쓰고 번역본이면 translator를 채우세요. 원문 범위는 책 전체에서 0부터 양 끝 포함입니다. placements의 unit과 after는 장면과 그 안의 각색 문단을 0부터 셉니다. reveal은 그림의 단서가 드러나는 해당 영문 문구입니다.</p>
            <textarea aria-label="각색 초안 JSON" className={control + ' h-72 w-full font-mono'} value={json} onChange={e => change(e.target.value)} />
          </details>
          {draft && current && <>
            <label>장면 선택 <select className={control + ' max-w-full'} value={index} onChange={e => setScene(Number(e.target.value))}>
              {draft.units.map((u, i) => <option key={i} value={i}>{i + 1}. {u.title}</option>)}
            </select></label>
            {check && <section className="grid gap-2" aria-label="장면 설계">
              <strong>쓰기 전 · 이 장면에서 바뀌는 것</strong>
              {([['quote', '원문 근거 구절 그대로'], ['speaker', '누가 말하며 지금 무엇까지 아나요?'],
                ['cause', '무엇 때문에 어떤 선택을 하고 감정이 어떻게 달라지나요?'],
                ['suspense', '어떤 대사나 행동으로 흥미를 살리며 무엇을 나중에 밝히나요?']] as const).map(([key, label]) =>
                <label key={key}>{label}
                  <input className={control + ' block w-full'} value={check[key]} onChange={e => note({ [key]: e.target.value })} />
                </label>)}
            </section>}
            <details key={'continuity' + index}>
              <summary className="min-h-11 cursor-pointer py-3 focus-visible:outline">발화자와 사건 순서 확인 · 앞뒤 회차</summary>
              <p>이 말을 한 사람은 누구인가요? 이 시점에 인물이 알 수 없는 사실이나 소문을 사실처럼 전한 부분이 있는지 원문과 대조하세요.</p>
              {draft.units[index - 1] && <p>앞 회차 끝 · <span lang="en">{draft.units[index - 1]?.paragraphs.at(-1)}</span></p>}
              {draft.units[index + 1] && <p>다음 회차 시작 · <span lang="en">{draft.units[index + 1]?.paragraphs[0]}</span></p>}
            </details>
            <details key={'edit' + index}>
              <summary className="min-h-11 cursor-pointer py-3 focus-visible:outline">이 장면의 본문과 편집 근거 수정</summary>
              <div className="grid gap-3">
                {current.paragraphs.map((p, i) => {
                  const position = Array.isArray(draft.placements) ? draft.placements.find(a => a?.unit === index && a.after === i) : undefined
                  const pic = position && source.illustrations.find(a => a.chapterIndex === position.chapterIndex && a.pageNumber === position.pageNumber)
                  return <div key={i} className="grid gap-2">
                    <label>영문 문단 {i + 1}
                      <textarea className={control + ' block min-h-32 w-full'} value={p}
                        onChange={e => editScene(u => { u.paragraphs[i] = e.target.value })} />
                    </label>
                    {position && pic && <button type="button" className={control} onClick={e => {
                      const field = e.currentTarget.parentElement?.querySelector('textarea')
                      const phrase = field?.value.slice(field.selectionStart, field.selectionEnd).trim()
                      if (!phrase || phrase.length < 3) return setMessage('바로 위 영문 문단에서 그림 단서가 드러나는 구절을 세 글자 이상 선택하세요.')
                      editScene(() => { position.reveal = phrase })
                    }}>선택한 영문을 공개 문구로 지정</button>}
                    {position && pic && <details>
                      <summary className="min-h-11 cursor-pointer py-3 focus-visible:outline">원문 단서와 앞뒤 발화 대조</summary>
                      {illustrationContext(source, pic.chapterIndex, pic.pageNumber)?.map(line =>
                        <p key={line.number} className="mb-2">{line.clue && <strong>그림 단서 · </strong>}{line.number} <span lang="en">{line.text}</span></p>)}
                    </details>}
                    {position && pic && <label>{pic.chapterIndex}장 {pic.pageNumber}쪽 공개 문구 · {pic.alt}
                      <input className={control + ' block w-full'} value={typeof position.reveal === 'string' ? position.reveal : ''}
                        onChange={e => editScene(() => { position.reveal = e.target.value })} />
                    </label>}
                  </div>
                })}
                {([['observation', '원작과 달라진 점'], ['rationale', '편집 이유'], ['reader_expectation', '독자의 예상']] as const).map(([field, label]) =>
                  <label key={field}>{label}
                    <textarea className={control + ' block w-full'} value={current[field]}
                      onChange={e => editScene(u => { u[field] = e.target.value })} />
                  </label>)}
              </div>
            </details>
            <div className="grid gap-4 lg:grid-cols-2">
              <section aria-label="원서" className="max-h-[60vh] overflow-auto p-2 leading-7" tabIndex={0} key={'source' + index}>
                {paragraphs.slice(current.first_paragraph, current.last_paragraph + 1).map((p, i) =>
                  <p key={i} className="mb-3" lang="en"><small>{current.first_paragraph + i} </small>{p}</p>)}
              </section>
              <section aria-label="각색본" className="max-h-[60vh] overflow-auto p-2 text-base leading-7" tabIndex={0} key={'draft' + index}>
                {current.paragraphs.map((p, i) => {
                  const position = Array.isArray(draft.placements) && draft.placements.find(a => a?.unit === index && a.after === i)
                  const pic = position && source.illustrations.find(a => a.chapterIndex === position.chapterIndex && a.pageNumber === position.pageNumber)
                  const phrase = position && typeof position.reveal === 'string' ? position.reveal : ''
                  const start = phrase ? p.indexOf(phrase) : -1
                  return <div key={i} className="mb-4">
                    <p lang="en">{start < 0 ? p : <>{p.slice(0, start)}<mark>{phrase}</mark>{p.slice(start + phrase.length)}</>}</p>
                    {pic && <figure>
                      <details>
                        <summary className="min-h-11 cursor-pointer py-3 focus-visible:outline">이 원화에 해당하는 원작 전체 · 시간과 장소, 인물 대조</summary>
                        {picturePassage(source, pic.chapterIndex, pic.pageNumber).map(line =>
                          <p key={line.number} className="mb-2">{line.clue && <strong>그림 단서 · </strong>}{line.number} <span lang="en">{line.text}</span></p>)}
                      </details>
                      {/* eslint-disable-next-line @next/next/no-img-element -- Reader의 검수된 원본 파일을 그대로 표시한다. */}
                      <img src={pic.imageUrl} alt={pic.alt} loading="lazy" className="mt-3 h-auto w-full" />
                      <figcaption className="text-sm">{pic.chapterIndex}장 {pic.pageNumber}쪽 · 공개 문구 · {start >= 0 ? phrase : '문단에서 다시 지정하세요'}</figcaption>
                      <a className="inline-flex min-h-11 items-center underline focus-visible:outline" href={pic.imageUrl} target="_blank" rel="noreferrer">원화 크게 확인</a>
                      {check && <label>그림에서 직접 확인한 인물·수량·행동과 이때 보여 줄 이유
                        <input className={control + ' block w-full'} value={check.pictures[i] ?? ''}
                          onChange={e => note({ pictures: { ...check.pictures, [i]: e.target.value } })} />
                      </label>}
                    </figure>}
                  </div>
                })}
              </section>
            </div>
            {check && <div>
              <label className="flex min-h-11 items-center gap-2">
                <input type="checkbox" checked={!check.conflict} onChange={e => note({ conflict: !e.target.checked })} />
                제목과 본문, 앞뒤 회차, 원화가 원작과 맞고 반전이 미리 드러나지 않습니다
              </label>
              <p>그림이 원작과 다르면 확인을 해제하고 편집 이유에 차이를 남기세요. 원작을 바꿔 그림에 맞추지 마세요.</p>
              <button type="button" className={control} onClick={() => void run(async () => {
                if (!Array.isArray(draft.placements) || draft.placements.some(p => !p)) return setMessage('삽화 배치를 확인하세요.')
                const problem = sceneIssue(paragraphs, draft, index)
                if (problem) return setMessage(problem)
                note({ confirmed: await sceneStamp(draft, index) })
                setMessage(`${index + 1}회 대조 기록을 초안에 담았습니다. 파일로 저장하면 이어서 작업할 수 있습니다.`)
              })}>이 회차 대조 기록</button>
            </div>}
            <p>원작과 달라진 점 · {current.observation}</p>
            <p>편집 이유 · {current.rationale}</p>
            <p>독자의 예상 · {current.reader_expectation}</p>
          </>}
          {issue && <p role="alert">{issue}</p>}
          {source.illustrations.length > 0 && <>
            <p>검수 목록에 등록된 원화가 판본에 포함됩니다. 근거가 없으면 비워 두고 미리보기만 확인하세요. 발행에는 그림별 검증과 별도 관리자 권리 결정이 필요합니다.</p>
            <label>전 삽화 재사용을 허용하는 근거 문서 번호 또는 경로
              <input maxLength={500} className={control + ' block w-full'} value={evidence}
                onChange={e => { setEvidence(e.target.value); setFiles(undefined); setMessage('') }} />
            </label>
            <label className="flex min-h-11 items-center gap-2">
              <input type="checkbox" checked={aligned} onChange={e => { setAligned(e.target.checked); setFiles(undefined); setMessage('') }} />
              모든 원화의 인물·사건·공개 위치를 각색본과 직접 대조했습니다
            </label>
          </>}
          <button type="button" className={control} disabled={!draft || !!issue} onClick={() => void run(() => prepare(false))}>대조 완료 전 미리보기</button>
          {preview && <ClassicReaderPreview edition={JSON.parse(preview)} urls={source.illustrations.map(pic => pic.imageUrl)} />}
          <button type="button" className={control} disabled={!draft || !!issue} onClick={() => void run(() => prepare(true))}>원서 재확인 및 후보 파일 만들기</button>
          {files && <div className="flex flex-wrap gap-2">
            {(['source', 'policy', 'edition'] as const).map(k => <button key={k} type="button" className={control} onClick={() => save(k + '.json', files[k])}>{k} 저장</button>)}
            <button type="button" className={control} onClick={() => {
              const file = (k: keyof Files) => new File([files[k]], k + '.json', { type: 'application/json' })
              onPrepare({ source: file('source'), policy: file('policy'), edition: file('edition') })
              setMessage('판본 후보를 아래에 넣었습니다. 파일 검사를 눌러 확인하세요.')
            }}>판본 후보를 파일 검사로 넘기기</button>
          </div>}
        </>}
        <p role="status" className="whitespace-pre-line">{busy ? '확인 중…' : message}</p>
      </fieldset>
    </details>
  )
}
