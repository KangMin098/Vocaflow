// apps/web/src/lib/csat/items/flow.ts
//
// **단독 문항 새 과정(지시 10 P5)** — `items/<회차>.json`(item-v1 · docs/csat-learner/SCENE_DATA_SPEC.md)의 문항 하나를
// 공부 문항 하나짜리 「흐름」으로 만든다. 묶음 화면의 판단 → 장면 → 한 줄 부품과 묶음 라우트(`/api/csat/bundle/[id]/*`)를
// 그대로 쓰도록 묶음 정의(BundleDef) · 강의(BundleLectureData) 모양으로 바꾼다. 흐름 id = `item-<slug>`(예: item-2026-28).
//
// ⚠️ 정답 보호는 묶음과 같다 — 이 정의의 itemNotes · 강의는 노출 원장 확인 뒤 묶음 라우트만 보낸다. 화면 첫 응답은 PublicBundle.
// ⚠️ 문항 자료는 특정 분석 판본에 묶여 있다(analysis_version) — 판본이 다르면 publicBundleOf 가 판단을 받지 않는다(fail-closed).

import type { BundleDef, BundleItemNote } from '@/lib/csat/bundles/model'
import type { RawFragment } from '@/lib/csat/bundles/load'
import { toItemSlug } from '@/lib/csat/item-slug'

import y2015 from './2015.json'
import y2017 from './2017.json'
import y2018 from './2018.json'
import y2026 from './2026.json'
import m1809 from './M1809.json'
import m2609 from './M2609.json'
import m2109 from './M2109.json'
import m2309 from './M2309.json'
import m2509 from './M2509.json'
import m2706 from './M2706.json'
import y2022 from './2022.json'
import m2406 from './M2406.json'
import y2014A from './2014A.json'
import y2014B from './2014B.json'
import y2019 from './2019.json'
import y2020 from './2020.json'
import y2023 from './2023.json'
import y2024 from './2024.json'
import y2025 from './2025.json'
import m2006 from './M2006.json'
import m2106 from './M2106.json'
import m2206 from './M2206.json'
import m2209 from './M2209.json'
import m2306 from './M2306.json'
import m2409 from './M2409.json'
import m2506 from './M2506.json'
import m2606 from './M2606.json'
// 2016 · 2021 — 12-06 등록 때는 화법 미통과로 뺐다. M5 강의 심사 · 재심 통과(M5_LECTURE.md)로 12-12 등록.
import y2016 from './2016.json'
import y2021 from './2021.json'

export interface ItemV1 {
  type_id: string
  analysis_version: number
  passage_sha: string
  source_bundle?: string
  /**
   * 함정 이름 도장 없음(묶음 BundleDef.noStamp 와 같은 뜻). 분석본 오답에 함정 이름이 없는 문항에만 켠다 —
   * 화면은 함정 이름을 찍지 않고(stampedTraps), item-check 는 오답 조각의 함정 이름 · 「함정」을 금지한다.
   */
  noStamp?: boolean
  /** 화법 미완 — 되묻기 딱지를 지운 문항(검수 20:20). 화법조가 다시 쓰면 지운다. */
  voiceTodo?: boolean
  note: BundleItemNote & { accept_evidence?: number[] }
  case_line?: { cue: string; evidence: number[]; quotes: string[] }
  lecture?: { spec: string; open?: RawFragment; transform?: RawFragment; lures?: Record<string, { long?: RawFragment; short?: RawFragment }> }
}
interface ItemFile {
  exam: string
  spec: string
  items: Record<string, ItemV1>
}

const FILES = [y2015, y2017, y2018, y2026, m1809, m2609, m2109, m2309, m2509, m2706, y2022, m2406, y2014A, y2014B, y2019, y2020, y2023, y2024, y2025, m2006, m2106, m2206, m2209, m2306, m2409, m2506, m2606, y2016, y2021] as unknown as ItemFile[]

/** 문항 id → item-v1 자료(규격이 item-v1 인 파일만) */
const ITEMS: Record<string, ItemV1> = Object.fromEntries(FILES.filter((f) => f.spec === 'item-v1').flatMap((f) => Object.entries(f.items)))

export const ITEM_FLOW_ID = /^item-[0-9A-Z]+-\d{1,2}$/
export const itemFlowId = (itemId: string) => `item-${toItemSlug(itemId)}`

/** 흐름 id → 문항 id(형식이 맞고 자료가 있을 때만) */
export function itemIdOfFlow(flowId: string): string | null {
  if (!ITEM_FLOW_ID.test(flowId)) return null
  const slug = flowId.slice('item-'.length)
  const id = slug.replace('-', '#')
  return ITEMS[id] ? id : null
}

export function itemV1Of(itemId: string): ItemV1 | null {
  return ITEMS[itemId] ?? null
}

export const itemFlowIds = () => Object.keys(ITEMS)

/** 단독 문항 → 공부 문항 하나짜리 묶음 정의. 대조 · 과제 · 기준은 없다(흐름이 쓰지 않는다) */
export function itemFlowDef(flowId: string): BundleDef | null {
  const id = itemIdOfFlow(flowId)
  if (!id) return null
  const it = ITEMS[id]
  const { accept_evidence: accept, ...note } = it.note
  return {
    id: flowId,
    version: 1,
    typeId: it.type_id,
    title: id,
    items: [{ id, role: 'study', analysisVersion: it.analysis_version }],
    task: { prompt: '', options: [], accept: -1, why: '' },
    roleLabels: {},
    // 「이번 사례」 한 줄 — 단독 문항은 case_line 에 적는다. 묶음에서 옮겨 온 note.cue 는 case_line 이 없을 때만 쓴다
    itemNotes: { [id]: { ...note, cue: it.case_line?.cue.trim() || note.cue } },
    contrast: { same: [], different: [] },
    criterion: { rule: '', condition: '', shortcut: '', breaks: '', fallback: '' },
    acceptEvidence: accept?.length ? { [id]: [...accept] } : undefined,
    ...(it.noStamp ? { noStamp: true } : {}),
  }
}

/** 단독 문항 강의 — 묶음 강의 모양(items 에 그 문항 하나) */
export function itemFlowLecture(flowId: string): { bundle: string; spec: string; items: Record<string, { open?: RawFragment; transform?: RawFragment; lures?: Record<string, { long?: RawFragment; short?: RawFragment }> }> } | null {
  const id = itemIdOfFlow(flowId)
  const lec = id ? ITEMS[id].lecture : null
  if (!id || !lec) return null
  return { bundle: flowId, spec: lec.spec, items: { [id]: { open: lec.open, transform: lec.transform, lures: lec.lures } } }
}
