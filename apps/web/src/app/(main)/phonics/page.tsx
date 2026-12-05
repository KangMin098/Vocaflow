// apps/web/src/app/(main)/phonics/page.tsx
//
// 파닉스(초등 V1~V2 · segment-design 3막 I) — 소리 규칙 단원 표 + 고른 단원 하나의 동작판.
// 낱말은 shared_dictionary 실측 표제어(v_level ≤ 3 · 뜻 있음)를 철자 규칙에 대 본 결과다(읽기 전용).

import type { Metadata } from 'next'

import { PhonicsScreen } from '@/components/phonics/PhonicsScreen'
import { loadPhonicsTable } from '@/lib/phonics/load'
import { isUnitId, UNIT_IDS } from '@/lib/phonics/units'

export const metadata: Metadata = { title: '파닉스' }
export const revalidate = 3600

export default async function Page({ searchParams }: { searchParams: { unit?: string } }) {
  const { table, error } = await loadPhonicsTable()
  const requested = isUnitId(searchParams.unit) ? searchParams.unit : null
  const firstWithWords = UNIT_IDS.find((id) => table.words[id].length > 0) ?? null
  const unit = requested ?? firstWithWords
  return <PhonicsScreen table={table} unit={unit} loadError={error} />
}
