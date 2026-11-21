// apps/web/src/components/library/story/story-event.ts
import type { PublicEvent } from '@/lib/analytics/events'
import type { StoryCatalogRelease } from '@/lib/library/story/learner-types'

type ReaderProps = Extract<PublicEvent, { name: 'story_reader_action' }>['props']
export function storyEventDimensions(release: Pick<StoryCatalogRelease, 'workKey' | 'editionKey'>): Pick<ReaderProps, 'work' | 'edition'> {
  const known: Record<string, NonNullable<ReaderProps['work']>> = {
    'doyle-blue-carbuncle': 'blue_carbuncle',
    'doyle-red-headed-league': 'red_headed_league',
    'blue-carbuncle': 'blue_carbuncle', 'the-adventure-of-the-blue-carbuncle': 'blue_carbuncle',
    'red-headed-league': 'red_headed_league', 'speckled-band': 'speckled_band',
    'a-scandal-in-bohemia': 'scandal_bohemia', 'monkeys-paw': 'monkeys_paw',
    'ransom-of-red-chief': 'red_chief', 'the-open-window': 'open_window',
  }
  return { work: known[release.workKey] ?? 'other', edition: release.editionKey === 'easy-b1' || release.editionKey === 'story-b2' ? release.editionKey : 'other' }
}
