// apps/web/tests/e2e/fixtures/play-home-island-entry.tsx
// Real home component and canonical island membership; callbacks never leave this fixture.
import { createRoot } from 'react-dom/client'
import { PaperHome } from '../../../src/components/kids/papercut/PaperHome'
import { PapercutRoot } from '../../../src/components/kids/papercut/PapercutRoot'
import { homeIslandId } from '../../../src/components/kids/papercut/game-art/home-layers'
import { CURRICULUM_ISLANDS } from '../../../src/lib/play-content/curriculum-plan'
import { KIDS_COURSES } from '../../../src/app/kids/_data/catalog'
import type { KidsCourse } from '../../../src/components/kids/contracts'
import { bookPageCovers, parseCell } from '../../../src/components/kids/papercut/PaperComplete'
declare global { interface Window { __homeTest: string[] } }
// The read-only runner embeds one existing authored course as plain data.
declare const PHONICS_HOME_COURSE: KidsCourse
window.__homeTest = []
const scenario = new URLSearchParams(location.search).get('island')
const unit = scenario === 'unknown' ? 'unpublished' : CURRICULUM_ISLANDS[scenario === 'sound' ? 0 : scenario === 'phonics' ? 2 : 1].levels[0].unitIds[0]
const event = (name: string) => () => { window.__homeTest.push(name) }
document.addEventListener('click', e => { if ((e.target as Element).closest('[data-destination="start"]')) window.__homeTest.push('start') }, true)
const course = scenario === 'phonics' ? PHONICS_HOME_COURSE : KIDS_COURSES[0]
const book = course.activities.find(activity => activity.kind === 'book')
const cover = book?.kind === 'book' ? bookPageCovers(book.pages, src => src).find(src => !parseCell(src)) ?? null : null
createRoot(document.getElementById('root')!).render(<div className="kids-root"><PapercutRoot screen="home"><PaperHome islandId={homeIslandId(CURRICULUM_ISLANDS, unit)} course={course} cursor={0} complete={false} stars={1} startHref="#readonly" onBlocked={event('blocked')} todayBookCover={cover} onTodayBook={event('today')} onBooks={event('books')} onPlay={event('play')} onMe={event('me')} onMap={event('map')} onAdult={event('adult')} shopOpen={false} onShop={null} play={event('audio')} playingAudio={null} /></PapercutRoot></div>)
