// output/claude-team/arcade-key-guard/harness/entry.tsx
import { createRoot } from 'react-dom/client'
import { GhostRaceGame } from '@/components/game/ghost-race/GhostRaceGame'
import { LexiconEstateGame } from '@/components/game/lexicon-estate/LexiconEstateGame'
import { SilentRuleGame } from '@/components/game/silent-rule/SilentRuleGame'

const G = { ghost: GhostRaceGame, lexicon: LexiconEstateGame, silent: SilentRuleGame }[new URLSearchParams(location.search).get('game') ?? 'silent'] ?? SilentRuleGame
createRoot(document.getElementById('root')!).render(<G />)
