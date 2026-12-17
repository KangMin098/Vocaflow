'use client'

import { useState } from 'react'

import { type Screening, compareStudy, studyHash, studyTemplate, studyWorksheet } from './studio-study'

const button = 'inline-flex min-h-[44px] items-center rounded border border-[var(--bd)] px-3 py-2 disabled:opacity-50 focus-visible:outline focus-visible:outline-2'

function download(data: unknown, name: string) {
  const a = document.createElement('a')
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function StudioStudy({ digest,verify }: { digest: string;verify:()=>Promise<Screening> }) {
  return <StudyFiles key={digest} digest={digest} verify={verify} />
}

function StudyFiles({ digest,verify }: { digest: string;verify:()=>Promise<Screening> }) {
  const [files, setFiles] = useState<(File | undefined)[]>([])
  const [hashes, setHashes] = useState<string[]>([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<Awaited<ReturnType<typeof compareStudy>>>()
  function choose(i: number, file?: File) {
    const next = [...files]
    next[i] = file
    setFiles(next)
    setError('')
    setResult(undefined)
    if (i < 3) setHashes([])
  }
  async function run(step: 'template' | 'worksheet' | 'compare') {
    setBusy(true)
    setError('')
    setResult(undefined)
    try {
      const books = files.slice(0, 3) as File[]
      const bytes: string[] = []
      for (const f of books) bytes.push(await studyHash(f))
      setHashes(bytes)
      if (step === 'template') {
        download(studyTemplate(digest, bytes), 'study-template.json')
      } else if (step === 'worksheet') {
        download(await studyWorksheet(digest, bytes, files[3]!), 'study-worksheet.json')
      } else {
        if (files[4]!.size > 1_000_000) throw Error('평가표는 1MB까지 열 수 있습니다.')
        const data = JSON.parse(await files[4]!.text())
        setResult(await compareStudy(digest, books, files[3]!, data,await verify()))
      }
    } catch (e) {
      setError(e instanceof Error && /^[가-힣]/.test(e.message) ? e.message : '파일과 입력 형식, 판본 및 현재 브라우저의 해시 계산 지원을 확인하세요.')
    } finally {
      setBusy(false)
    }
  }
  const complete = [0, 1, 2].every(i => !!files[i])
  const picker = (i: number, title: string) => <label key={title} className="grid min-w-0 gap-1">
    {title}
    <input type="file" className="min-h-[44px] max-w-full" accept={i >= 3 ? '.json' : undefined} disabled={busy}
      onChange={e => choose(i, e.target.files?.[0])} />
    {i < 3 && hashes[i] && <code className="break-all text-xs">{hashes[i]}</code>}
  </label>
  return <section aria-label="비교 연구 근거" className="grid min-w-0 gap-3 rounded border border-[var(--bd)] p-4">
    <h3 className="font-bold">실물과 학습 기록 대조</h3>
    <p>권한이 있는 자료만 선택하세요. 이 화면에서 파일을 읽고 서버로 보내지 않습니다. 이름·연락처·계정과 원문 발췌를 기록에 넣지 마세요.</p>
    <p className="break-all text-xs">현재 검수 판본 SHA-256 · {digest}</p>
    <p>1. 같은 대상·목표·매체의 직접 비교 교재 두 권과 도전 기준 한 권을 선택하세요. 파일당 64MiB까지 지원합니다.</p>
    {['직접 비교 1 실물', '직접 비교 2 실물', '도전 기준 실물'].map((t, i) => picker(i, t))}
    <button className={button} type="button" disabled={!complete || busy} onClick={() => void run('template')}>실물 해시가 담긴 연구 양식 받기</button>
    <details><summary className={button}>연구 양식 작성법</summary>
      <ol className="list-decimal space-y-2 pl-5">
        <li>실제 학습자를 관찰했을 때만 origin을 observed-learners로 입력하세요. permissionRef에는 허용 근거의 비식별 참조를 적으세요.</li>
        <li>condition에 목표와 수준, population에 대상, medium에 매체, helpRule에 도움 조건, taskEquivalence에 새 과제의 동등성 근거를 적으세요.</li>
        <li>preregisteredAt은 설계 확정 시각, timeLimitSec은 공통 제한 초, analysis는 사전 분석 계획, limitations는 제한입니다. 모든 시각은 UTC 형식(2026-01-01T00:00:00Z)입니다.</li>
        <li>books에 각 판본과 확인 쪽을 적고 조건이 맞는 경우에만 matched를 true로 두세요. 참여자 code는 P001 형식이며 baseline은 사전 수행률(%)입니다.</li>
        <li>참여자마다 runs를 실제 순서로 배치하고 교재별 위치를 교차하세요. task는 처음 보는 동등 과제의 고유 번호, observedAt은 시작 시각, seconds는 소요 초, help는 도움 횟수입니다.</li>
        <li>independent는 최초 독립 성공, explained는 근거 설명 성공, corrected는 실패 뒤 교정 성공입니다. true 또는 false로 쓰고 독립 성공 시 corrected만 null입니다. reason에는 이유를 비식별 요약합니다.</li>
      </ol>
    </details>
    {picker(3, '2. 비식별 비교 사용 기록 JSON · 최대 4MB')}
    <button className={button} type="button" disabled={!complete || !files[3] || busy} onClick={() => void run('worksheet')}>학습 기록에 연결된 평가표 받기</button>
    <p>제작자와 별도인 Claude Code 검수 3건의 세션·모델, 7개 축별 점수(0~4, 0.5점 단위), 근거, 블라인드 여부와 중대 결함 6종을 기록하세요. 미측정은 null입니다.</p>
    <p>사전 계획에서 minN에 최소 참여 인원, marginPP에 의미 있는 최소 차이(%p)를 입력하세요. 독립 참여자 설계와 고정 중단 규칙을 실제로 충족한 경우에만 independentUnits와 fixedStopping을 true로 표시하세요. 학급 단위 배정은 별도 분석이 필요합니다.</p>
    {picker(4, '3. 작성한 비교 연구 평가표 JSON · 최대 1MB')}
    <button className={button} type="button" disabled={!complete || !files[3] || !files[4] || busy} onClick={() => void run('compare')}>파일과 기록 대조하기</button>
    {busy && <p role="status">파일을 대조하고 있습니다.</p>}
    {error && <p role="alert">{error}</p>}
    {result && <>
      <p role="status">입력 파일 일치 · {result.report.status}</p>
      <p>파일 일치는 출처·사전 등록·참여자·검수자 신원을 증명하지 않습니다. 교육 효과나 광고·발행을 승인하지 않습니다.</p>
      <div className="overflow-x-auto"><table className="whitespace-nowrap text-left text-sm">
        <caption>동일 참여자 비교 · Δ는 우리 독립 성공률에서 해당 교재 성공률을 뺀 값</caption>
        <thead><tr>{['교재','독립 성공','근거 설명','교정/실패','도움 합계','평균 초','Δ(%p)','표준오차(%p)','편집 점수'].map(s=><th className="p-2" key={s}>{s}</th>)}</tr></thead>
        <tbody>{result.metrics.map((m,i)=><tr key={m.role}>
          <th>{m.role}</th><td>{m.independent}/{m.n}</td><td>{m.explained}/{m.n}</td>
          <td>{m.errors ? m.recovered+'/'+m.errors : '해당 없음'}</td><td>{m.help}</td><td>{m.meanSec.toFixed(1)}</td>
          <td>{m.pairedGapPP?.toFixed(1) ?? '—'}</td><td>{m.pairedSEPP?.toFixed(1) ?? '—'}</td>
          <td>{result.report.results[i]?.total ?? '미측정'}</td>
        </tr>)}</tbody>
      </table></div>
      <p>세 비교에 대한 보수적 동시 95% 구간 · 참여자별 성공 차이에 Hoeffding과 Bonferroni를 적용합니다. 동일 참여자 양측 McNemar 검정에는 Holm 보정을 적용합니다.</p>
      <ul>{result.intervals.map((v,i)=><li key={i}>비교 {i+1} · {v.lowPP.toFixed(1)} ~ {v.highPP.toFixed(1)}%p · 보정 p {v.adjustedP.toPrecision(3)} · {v.aboveMargin?'입력된 사전 기준 충족':'우위 미확정'}</li>)}</ul>
      <p>표준오차는 참여자별 성공 차이의 표본 표준편차를 인원수의 제곱근으로 나눈 값입니다. 적은 표본과 순서 효과에 취약하며 0이어도 모집단 차이가 확정되지 않습니다.</p>
      <ul>{[...result.report.missing,...result.report.repair,...result.report.dispute].map((s,i)=><li key={i}>{s}</li>)}</ul>
      <button type="button" className={button} onClick={() => download(result, 'advisory-study-result.json')}>비식별 집계와 보완 항목 받기</button>
    </>}
  </section>
}
