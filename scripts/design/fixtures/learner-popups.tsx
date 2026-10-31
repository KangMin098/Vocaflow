// scripts/design/fixtures/learner-popups.tsx — actual popup components, synthetic props; no DB/auth.
import {useState} from 'react'
import {Dialog} from '../../../apps/web/src/components/ui/Dialog'
import {ConfirmModal} from '../../../apps/web/src/components/ui/Modal'
import {SheetContainer} from '../../../apps/web/src/components/ui/ios/SheetContainer'
import {LoadingOverlay} from '../../../apps/web/src/components/ui/LoadingOverlay'
import {ToastProvider,useToast,type ToastType} from '../../../apps/web/src/components/ui/Toast'
import {Tooltip} from '../../../apps/web/src/components/ui/Tooltip'
import {ZoomableImage} from '../../../apps/web/src/components/ui/ZoomableImage'
import {TypePopover} from '../../../apps/web/src/components/workspace/TypePopover'
import {VoicePickerPopover} from '../../../apps/web/src/components/workspace/VoicePickerPopover'
import {WorkspaceChapterNav} from '../../../apps/web/src/components/workspace/WorkspaceChapterNav'
import {SupportGloss} from '../../../apps/web/src/components/workspace/SupportGloss'
import {InsightPanel} from '../../../apps/web/src/components/workspace/InsightPanel'
import {FloatingSparkle} from '../../../apps/web/src/components/workspace/FloatingSparkle'
import {SubscribeSuccessToast} from '../../../apps/web/src/components/library/vocab/SubscribeSuccessToast'
import {MicroPause as SpellPause} from '../../../apps/web/src/components/spellforge/MicroPause'
import {MicroPause as FlashPause} from '../../../apps/web/src/components/flashcard/MicroPause'
import {BTN} from '../../../apps/web/src/components/ui/tines-kit'
import GameBriefModal from '../../../apps/web/src/components/game/brief/GameBriefModal'
import {ModePills} from '../../../apps/web/src/components/workspace/ModePills'

function ToastTrigger({kind}:{kind:ToastType}){
 const toast=useToast()
 return <button className={BTN.primary} onClick={()=>toast.show({type:kind,title:'격리 검증 알림',message:'실제 저장 없이 색과 닫기를 확인합니다.',duration:0})}>열기</button>
}

export function PopupFixture(){
 const kind=new URLSearchParams(location.search).get('popup')||'dialog'
 const[open,setOpen]=useState(false)
 const close=()=>setOpen(false)
 const content=<p style={{color:'var(--t2)'}}>실제 부품 · 합성 내용 · 계정 및 학습 기록 변경 없음</p>
 return <main style={{maxWidth:1040,margin:'60px auto',padding:32}}>
  <p>팝업 격리 검증 · 정상 앱 화면 수용과 별개</p><h1 style={{fontSize:40,margin:'24px 0'}}>Popup · {kind}</h1>
  <div className="tone-green" style={{position:'relative',padding:32,borderRadius:16,minHeight:400}}>
   <p style={{marginBottom:28}}>유색 콘텐츠 안에서 띄워도 팝업은 독립된 참조 색상을 씁니다.</p>
   {kind==='modes'?<ModePills textId="fixture" currentMode="read" modeStatus={{read:'active',listen:'pending',comic:'pending',shadow:'pending',words:'pending',flashcard:'pending',spellforge:'pending',wordblitz:'pending',pairflip:'pending',arcade:'pending',quiz:'pending',dictation:'pending'}} isFocusMode={false} wordsHref="/wordvault" flashcardHref="/flashcard" wordblitzHref="/wordblitz" arcadeHref="/arcade"/>:
    kind==='voice'?<div style={{position:'absolute',top:320,right:32,background:'var(--deep-ink)',padding:12}}><VoicePickerPopover/></div>:
    kind==='recommendation'?<FloatingSparkle message="다음 학습을 골라 보세요." ctaLabel="연습 선택" ctaHref="/practice"/>:
    kind==='image'?<ZoomableImage src="/illustrations/tines/scene-library-v4.webp" alt="격리 삽화" className="w-40"/>:
    kind.startsWith('tooltip-')?<Tooltip content="현재 선택을 설명합니다." color={kind.slice(8) as 'default'|'info'|'warning'|'error'} delay={0}><button className={BTN.secondary}>열기</button></Tooltip>:
    kind.startsWith('toast-')?<ToastProvider><ToastTrigger kind={kind.slice(6) as ToastType}/></ToastProvider>:
    <button className={BTN.primary} onClick={()=>setOpen(true)}>열기</button>}
   {open&&kind==='dialog'&&<Dialog title="학습 안내" onClose={close}>{content}</Dialog>}
   {open&&kind==='tinted-dialog'&&<Dialog title="학습 안내" headerTone="teal" onClose={close}>{content}</Dialog>}
   {open&&kind==='game-brief'&&<GameBriefModal entries={[{slug:'wordblitz',href:'/play/wordblitz'}]} onClose={close}/>}
   {open&&(kind==='confirm'||kind==='danger')&&<ConfirmModal isOpen title="변경 확인" description="격리 자료에서만 확인합니다." variant={kind==='danger'?'danger':'primary'} onClose={close} onConfirm={close}/>}
   <SheetContainer visible={open&&kind==='sheet'} onClose={close} ariaLabel="격리 시트"><h2>선택 내용</h2>{content}</SheetContainer>
   <LoadingOverlay isOpen={open&&kind==='loading'} message="격리 처리 중" description="네트워크 요청 없음" progress={40}/>
   {open&&kind==='type'&&<TypePopover onClose={close}/>}
   {open&&kind==='chapters'&&<WorkspaceChapterNav bookTitle="격리 도서" bookAuthor="합성 저자" chapters={[{textId:'fixture-1',chapterIdx:0,chapterTitle:'첫 장',status:'in_progress'},{textId:'fixture-2',chapterIdx:1,chapterTitle:'다음 장',status:'not_started'}]} currentChapterIdx={0} onClose={close}/>}
   {open&&kind==='gloss'&&<SupportGloss support={{text:'monsieur',category:'foreign_word',lang:'프랑스어',gloss:'선생님 · 이해를 돕는 설명'}} anchorRect={new DOMRect(400,320,70,24)} onClose={close}/>}
   {kind==='insight'&&<InsightPanel isOpen={open} onClose={close} bookmarks={[]} memoryStats={null}/>}
   {open&&kind==='subscribe'&&<SubscribeSuccessToast data={{setTitle:'격리 단어장',importedCount:8,alreadyOwnedCount:2,totalWords:20}} onClose={close}/>}
   <SpellPause visible={open&&kind==='spell-pause'} icon="" message="잠시 기억을 정리해요." currentIdx={3} totalCount={12} accuracy={75} onSkip={close}/>
   <FlashPause visible={open&&kind==='flash-pause'} message={{icon:'',text:'잠시 기억을 정리해요.'}} currentIdx={3} total={12}/>
  </div>
 </main>
}
