// apps/web/src/components/kids/PlayGuardianExport.tsx
'use client'
import { playFetch } from '@/lib/play-port/endpoint'
import { useEffect, useRef, useState } from 'react'
import { Download } from 'lucide-react'
import { track } from '@/lib/analytics/client'
import './play-guardian-export.css'

export function PlayGuardianExport({ childId }: { childId: string }) {
  return <ExportPanel key={childId} childId={childId} />
}
function ExportPanel({ childId }: { childId: string }) {
  const [state, setState] = useState<'idle' | 'busy' | 'done' | 'failed'>('idle')
  const pending = useRef<AbortController | null>(null)
  useEffect(() => () => { pending.current?.abort(); pending.current = null }, [])
  async function download() {
    if (pending.current) return
    const controller = new AbortController(); pending.current = controller; setState('busy')
    track({ name: 'kids_action', props: { action: 'guardian_export', activity: 'none' } })
    try {
      const response = await playFetch(`/everyen/play/records?childId=${encodeURIComponent(childId)}`, { cache: 'no-store', signal: controller.signal })
      if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) throw new Error('Unavailable')
      const blob = await response.blob()
      if (controller.signal.aborted) return
      const url = URL.createObjectURL(blob), link = document.createElement('a')
      link.href = url; link.download = 'everyen-play-records.json'; document.body.append(link); link.click(); link.remove()
      // Safari needs the URL to survive the click's navigation task.
      setTimeout(() => URL.revokeObjectURL(url), 30_000)
      setState('done')
    } catch { if (!controller.signal.aborted) setState('failed') }
    finally { if (pending.current === controller) pending.current = null }
  }
  return <details className="kids-guardian-upcoming play-guardian-export"><summary>학습 기록 내려받기</summary>
    <p>선택한 자녀의 전체 기간 학습 기록과 보호자 설정을 JSON 파일로 받아요.</p>
    <p>이름과 응답이 포함돼요. 파일을 안전하게 보관해 주세요.</p>
    <button type="button" className="kids-guardian-action" disabled={state === 'busy'} onClick={() => void download()}><Download aria-hidden />{state === 'busy' ? '기록 준비 중…' : 'JSON 기록 내려받기'}</button>
    {state === 'done' && <p role="status">기록 파일을 기기에 전달했어요. 브라우저의 다운로드 목록을 확인해 주세요.</p>}
    {state === 'failed' && <p role="alert">파일을 만들지 못했어요. 연결과 로그인을 확인한 뒤 다시 시도해 주세요.</p>}
    <details><summary>포함 범위와 제외 항목</summary><p>서버에 보관된 코스 진행·응답·퀴즈·책 읽기·이용 시간·설정·방 꾸미기·즐겨찾기·칭찬을 포함해요. 기기에만 저장한 녹음·접근성 설정, 다른 자녀의 기록은 제외해요.</p><p>항목별 조회이므로 같은 순간의 사본은 아니에요. 활동·노출은 숙달 판정으로 합산하지 않아요.</p></details>
  </details>
}
