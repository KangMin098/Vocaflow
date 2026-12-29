// apps/web/src/components/kids/PlayGuardianReauth.tsx
'use client'
// 보호자 재확인(R64 검수 01). 숫자 관문은 아이 손 막기일 뿐 — 사용 시간·기록 내려받기·기기 목소리 관리는
// 계정 비밀번호를 서버에서 다시 확인해 받은 10분 권한이 있어야 열린다. 서버 동작도 같은 권한을 다시 확인한다.
// 권한이 확인되면 로그아웃 때 잠근 기기 목소리 보관함(검수 02)도 이때 푼다. 보호자 화면이므로 한국어.
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { LockKeyhole } from 'lucide-react'
import { dropGuardianGrant, guardianGrantActive, openGuardianGrant, type GuardianGrantResult } from '@/lib/play-port/guardian-grant'
import { unlockDeviceVoices } from '@/lib/play-guardian/voice-lock'

export interface GuardianReauthPort { active: () => Promise<boolean>; open: (password: string) => Promise<GuardianGrantResult>; drop: () => Promise<void> }
const defaultPort: GuardianReauthPort = { active: () => guardianGrantActive(), open: password => openGuardianGrant(password), drop: () => dropGuardianGrant() }
const MESSAGE: Record<Exclude<GuardianGrantResult, { ok: true }>['reason'], string> = {
  wrong_password: '비밀번호가 맞지 않아요.',
  too_many_attempts: '여러 번 틀려서 잠시 막았어요. 10분 뒤 다시 시도해 주세요.',
  reauth_unavailable: '이 계정은 비밀번호로 다시 확인할 수 없어요. 보호자 계정의 비밀번호를 먼저 설정해 주세요.',
  unauthorized: '로그인이 끝났어요. 다시 로그인해 주세요.',
  failed: '확인하지 못했어요. 연결을 확인하고 다시 시도해 주세요.',
}

export function PlayGuardianReauth({ children, port = defaultPort, now = Date.now }: { children: ReactNode; port?: GuardianReauthPort; now?: () => number }) {
  const [phase, setPhase] = useState<'checking' | 'locked' | 'open'>('checking')
  const [password, setPassword] = useState(''), [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const fieldId = useId()
  const ports = useRef(port); ports.current = port
  useEffect(() => {
    let live = true
    void ports.current.active().then(active => { if (!live) return; if (active) unlockDeviceVoices(); setPhase(active ? 'open' : 'locked') }).catch(() => { if (live) setPhase('locked') })
    // 보호자 화면을 닫으면 권한도 거둔다 — 다음에 열 때 다시 확인한다.
    return () => { live = false; void ports.current.drop() }
  }, [])
  async function submit() {
    if (busy || !password) return
    setBusy(true); setError(null)
    const result = await port.open(password)
    setBusy(false); setPassword('')
    if (!result.ok) { setError(MESSAGE[result.reason]); return }
    unlockDeviceVoices()
    setPhase('open')
    const left = result.expiresAt * 1000 - now()
    if (left > 0) setTimeout(() => setPhase(current => (current === 'open' ? 'locked' : current)), left)
  }
  if (phase === 'open') return <>{children}</>
  return <section className="kids-guardian play-guardian-reauth" aria-label="보호자 비밀번호 확인" aria-busy={phase === 'checking' || busy}>
    <h3><LockKeyhole aria-hidden size={24} /> 보호자 비밀번호 확인</h3>
    {phase === 'checking' ? <p role="status">확인하고 있어요.</p> : <form onSubmit={event => { event.preventDefault(); void submit() }}>
      <p className="break-keep">사용 시간·학습 기록 내려받기·이 기기의 목소리는 보호자 계정 비밀번호를 다시 확인한 뒤 10분 동안 열려요.</p>
      <label htmlFor={fieldId}>보호자 계정 비밀번호</label>
      <input id={fieldId} type="password" autoComplete="current-password" value={password} disabled={busy} onChange={event => setPassword(event.target.value)} style={{ minHeight: 44 }} />
      <button type="submit" className="kids-guardian-action" disabled={busy || !password}>{busy ? '확인 중…' : '확인'}</button>
      {error && <p role="alert">{error}</p>}
    </form>}
  </section>
}
