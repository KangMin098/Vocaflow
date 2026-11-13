// apps/web/src/lib/vcb/compose/own-topics.ts
// 주제 모집단의 「출처 제한」 모드 — `population.category_source` 가 있을 때만 쓴다.
//
// Vocaflow 자체 주제 분류(source='vocaflow-own', scripts/vcb/own-topics)는 18개 상위(L1) 노드에만
// 붙고 L2 챕터가 없다. 외부 매핑의 `rank_in_category`(주제 내 중심도)도 없다 — 거기 담긴 값은
// 그 낱말 안에서의 주제 순서(1=주 주제, 2=부 주제)다. 그래서
//   · 챕터 = V-Level 단계(기초·중급·고급·심화)로 나눈다 — 주제 하나가 한 그룹이 되면 min_groups 를 못 넘는다.
//   · 정렬 = `topic_rank` 자리에 빈도 순위를 넣어 빈도순으로 떨어진다(외부 중심도를 흉내 내지 않는다).

export interface OwnTopicLink {
  word: string
  category_id: string
  rank_in_category: number | null
}

export interface OwnTopicChapter {
  key: string
  label: string
  rank: number
}

const BANDS: { max: number; suffix: string; label: string }[] = [
  { max: 4, suffix: 'basic', label: '기초' },
  { max: 6, suffix: 'core', label: '중급' },
  { max: 8, suffix: 'advanced', label: '고급' },
  { max: Number.POSITIVE_INFINITY, suffix: 'expert', label: '심화' },
]

/** 낱말의 V-Level → 그 주제 안의 단계 챕터. V-Level 이 없으면 마지막 단계로 둔다. */
export function ownTopicChapter(themeId: string, themeLabel: string, vLevel: number | null): OwnTopicChapter {
  const v = vLevel ?? Number.POSITIVE_INFINITY
  const idx = BANDS.findIndex((b) => v <= b.max)
  const band = BANDS[idx === -1 ? BANDS.length - 1 : idx]!
  return {
    key: `topic:${themeId}:${band.suffix}`,
    label: `${themeLabel} · ${band.label}`,
    rank: idx === -1 ? BANDS.length - 1 : idx,
  }
}

/**
 * 낱말마다 대상 주제 중 하나를 고른다 — 주 주제(rank 1)를 부 주제보다 앞세운다.
 * 대상 주제(targetIds) 밖 링크는 버린다. 키는 소문자 낱말.
 */
export function pickOwnTopicLinks(links: OwnTopicLink[], targetIds: Set<string>): Map<string, string> {
  const best = new Map<string, { category_id: string; rank: number }>()
  for (const l of links) {
    if (!targetIds.has(l.category_id)) continue
    const key = l.word.toLowerCase()
    const rank = l.rank_in_category ?? 9999
    const cur = best.get(key)
    if (!cur || rank < cur.rank || (rank === cur.rank && l.category_id < cur.category_id)) {
      best.set(key, { category_id: l.category_id, rank })
    }
  }
  return new Map([...best].map(([w, v]) => [w, v.category_id]))
}

/** 외부 중심도가 없으므로 정렬 키는 빈도 순위다(없으면 뒤로). */
export function ownTopicRank(frequencyRank: number | null | undefined): number {
  return frequencyRank ?? 99999
}
