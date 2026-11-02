// output/claude-team/csat-dissect-advance-focus/harness/stubs.tsx
// 대역 — 해부 기록 저장소(메모리) · 문제지 캐시 · 분석 이벤트 · 원본 잘라내기 · next/link. 네트워크 · DB · IndexedDB 0.
import type { ReactNode } from 'react'
import type { DissectionRecord } from '@/lib/csat/dissect'
declare global { interface Window { __record: DissectionRecord; __paper: unknown; __saves: number; __events: string[] } }
export async function loadSyncedDissectionRecord() { return { record: window.__record, synced: true } }
export async function cachedExamIds() { return ['H2603G1'] }
export async function saveDissectionRecord(r: DissectionRecord) { window.__saves++; window.__record = r; return true }
export async function loadPaper() { await new Promise((r) => setTimeout(r, 120)); return window.__paper }
export async function savePaper() {}
export function track(e: { name: string }) { window.__events.push(e.name) }
export function cropOf() { return null }
export default function Link({ href, children, ...rest }: { href: string; children: ReactNode }) { return <a href={href} {...rest}>{children}</a> }
export async function readPaper() { throw new Error('harness: no paper drop') }
