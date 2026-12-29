// apps/web/src/components/kids/PlayGuardianAccount.tsx
'use client'
import { useEffect, useId, useRef, useState } from 'react'
import { FileText, KeyRound, LogOut, Mail, ShieldCheck } from 'lucide-react'
import { signOut } from '@/hooks/useAuth'
import { PLAY_APP_PATH } from '@/lib/brand'
import { loginUrlWithReturn } from '@/lib/auth/redirect'
import { track } from '@/lib/analytics/client'
import { PLAY_PASSWORD_PATH, playDeletionDraft, type PlayDeletionScope } from './guardian-account'
import { deleteAllDeviceVoices, lockDeviceVoices } from '@/lib/play-guardian/voice-lock'
import { dropGuardianGrant } from '@/lib/play-port/guardian-grant'
import './play-guardian-account.css'

const visit = () => track({ name: 'kids_action', props: { action: 'guardian_account', activity: 'none' } })
/** Parent gate owns entry. Drafts remain local until the guardian sends them in a mail app. */
export function PlayGuardianAccount({ signedIn }: { signedIn: boolean }) {
  const scopeId = useId()
  const [scope, setScope] = useState<PlayDeletionScope | ''>(''), [confirmed, setConfirmed] = useState(false)
  const [voices, setVoices] = useState<'keep' | 'delete' | ''>(''), [signoutConsent, setSignoutConsent] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState(false)
  const sending = useRef(false), alive = useRef(true)
  useEffect(() => { alive.current = true; return () => { alive.current = false } }, [])
  const draft = scope ? playDeletionDraft(scope) : null
  async function logout() {
    if (sending.current || !signedIn || !signoutConsent || !voices) return
    sending.current = true; setBusy(true); setError(false); visit()
    try {
      // 기기 목소리(R64 검수 02): 남기면 잠가 두고 보호자 재확인 뒤에만 다시 열린다. 지우기를 고르면 이 기기의 아이 녹음·칭찬 음성을 모두 지운다.
      if (voices === 'delete') await deleteAllDeviceVoices(); else lockDeviceVoices()
      await dropGuardianGrant()
      const result = await signOut(PLAY_APP_PATH); if (alive.current && !result.ok) setError(true) }
    catch { if (alive.current) setError(true) }
    finally { sending.current = false; if (alive.current) setBusy(false) }
  }
  return <details className="play-guardian-account" onToggle={event => { if (event.target === event.currentTarget && event.currentTarget.open) visit() }}>
    <summary><ShieldCheck size={24} aria-hidden />보호자 계정·개인정보</summary>
    <div className="play-guardian-account-body">
      {!signedIn ? <><p>보호자 계정으로 로그인하면 아이 프로필과 기록을 관리할 수 있어요.</p><div className="play-account-links"><a href={loginUrlWithReturn(PLAY_APP_PATH)} onClick={visit}>보호자 로그인</a><a href={loginUrlWithReturn(PLAY_APP_PATH, '/signup')} onClick={visit}>보호자 가입</a></div></> : <>
        <section><h3>로그인과 이용 안내</h3><div className="play-account-links"><a href={PLAY_PASSWORD_PATH} onClick={visit}><KeyRound size={22} aria-hidden />비밀번호 변경</a><a href="/pricing" onClick={visit}>이용·구독 안내</a></div><p>이용 안내에서 현재 제공 범위를 확인해 주세요. 이 화면에서는 결제하거나 구독 상태를 변경하지 않아요.</p></section>
        <section><h3>개인정보와 기록</h3><a href="/privacy" onClick={visit}>개인정보처리방침과 문의 연락처</a><p>아이 기록은 프로필을 선택한 뒤 학습 기록의 내려받기에서 확인해 주세요. 요청 메일에는 비밀번호나 아이의 음성 파일을 넣지 마세요.</p>
          <details><summary>프로필·기록 삭제 요청 준비</summary><p>메일 앱에서 초안을 검토하고 보호자 계정의 가입 이메일로 직접 보내 주세요. 메일을 열거나 초안을 복사해도 발송·접수·삭제가 완료되지는 않아요. 본인과 대상 확인 후 처리 범위·결과를 안내받아 주세요.</p>
            <label htmlFor={scopeId}>요청 대상</label><select id={scopeId} value={scope} onChange={event => { setScope(event.target.value as PlayDeletionScope | ''); setConfirmed(false) }}><option value="">대상을 선택해 주세요</option><option value="child">아이 한 명의 프로필과 기록</option><option value="account">보호자 계정과 연결된 모든 아이 기록</option></select>
            {draft && <><pre className="play-account-draft" aria-label="삭제 요청 메일 초안">{draft.body}</pre><label className="play-account-check"><input type="checkbox" checked={confirmed} onChange={event => setConfirmed(event.target.checked)}/>대상을 확인했으며 직접 메일을 보내야 요청되는 것을 이해했어요.</label></>}
            {draft && confirmed ? <a className="play-account-mail" href={draft.mailto} onClick={visit}><Mail size={24} aria-hidden />요청 메일 초안 열기</a> : <button type="button" disabled><Mail size={24} aria-hidden />요청 메일 초안 열기</button>}
            <p>메일 앱이 열리지 않으면 위 초안을 선택해 복사하고 개인정보처리방침에 안내된 연락처로 보내 주세요.</p>
          </details>
        </section>
        <section><h3>이 기기에서 로그아웃</h3><p>로그아웃해도 이 기기에 받은 오프라인 자료·미전송 응답·보관함은 남아 있어요. 목소리는 아래에서 남길지 지울지 골라 주세요. 필요한 응답을 먼저 보내고, 공유 기기의 자료는 각 보관함에서 따로 관리해 주세요.</p><fieldset className="play-account-voices" disabled={busy}><legend>이 기기의 아이 목소리·칭찬 음성</legend><label className="play-account-check"><input type="radio" name="play-signout-voices" checked={voices === 'keep'} onChange={() => setVoices('keep')}/>남기고 잠그기 — 보호자 비밀번호를 다시 확인해야 들을 수 있어요</label><label className="play-account-check"><input type="radio" name="play-signout-voices" checked={voices === 'delete'} onChange={() => setVoices('delete')}/>이 기기에서 모두 지우기 — 되돌릴 수 없어요</label></fieldset><label className="play-account-check"><input type="checkbox" checked={signoutConsent} disabled={busy} onChange={event => setSignoutConsent(event.target.checked)}/>기기에 남은 자료를 확인했어요.</label><button type="button" disabled={busy || !signoutConsent || !voices} aria-busy={busy} onClick={() => void logout()}><LogOut size={22} aria-hidden />{busy ? '로그아웃 중' : '로그아웃'}</button>{error && <p role="alert">로그아웃하지 못했어요. 아직 로그인된 상태예요. 같은 단추로 다시 시도해 주세요.</p>}</section>
      </>}
      <p className="play-account-note"><FileText size={20} aria-hidden />기기 보관함 정리와 서버에 보관된 계정·기록의 삭제 요청은 별개예요.</p>
    </div>
  </details>
}
