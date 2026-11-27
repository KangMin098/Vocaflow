// scripts/design/goal-evidence-remotion.tsx
import React from 'react'
import { Composition, registerRoot } from 'remotion'
import { GoalEvidenceFilm } from './goal-evidence-film'
function Root(){return <Composition id="GoalEvidence" component={GoalEvidenceFilm} width={1280} height={720} fps={30} durationInFrames={450}/>}
registerRoot(Root)
