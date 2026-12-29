// apps/web/src/components/kids/PlayAiMadeNote.tsx
// AI 생성 표시(인공지능 기본법의 생성물 표시) — 조용한 한 줄. 보호자 화면에 두고, 나중에 AI 로 만든 그림 · 소리 곁에도 같은 칸을 놓는다.
// 보호자 화면 전용 한국어다. 아이 화면 곁에 둘 때는 text 에 영어 한 줄을 넘기고 lang="en" 으로 바꾼다(아이 화면 한국어 금지 · child-surface-no-korean).
import { Info } from 'lucide-react'
import './play-guardian-hero-notes.css'

/** 앱 전체 안내 · 그림 곁 · 소리 곁 */
export type AiMadeKind = 'app' | 'picture' | 'sound'
export const AI_MADE_TEXT: Readonly<Record<AiMadeKind, string>> = {
  app: '이 앱의 그림·소리 일부는 AI로 만들었어요.',
  picture: '이 그림은 AI로 만들었어요.',
  sound: '이 소리는 AI로 만들었어요.',
}

export function PlayAiMadeNote({ kind = 'app', text, lang = 'ko', className }: { kind?: AiMadeKind; text?: string; lang?: 'ko' | 'en'; className?: string }) {
  const line = text ?? AI_MADE_TEXT[kind]
  return <p className={`play-ai-made break-keep${className ? ` ${className}` : ''}`} data-ai-made={kind} lang={lang}>
    <Info size={16} aria-hidden="true" focusable="false" />
    <span><span className="play-ai-made-tag">{lang === 'en' ? 'AI-made' : 'AI 생성'}</span> {line}</span>
  </p>
}
