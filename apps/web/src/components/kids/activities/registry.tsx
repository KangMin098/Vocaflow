// apps/web/src/components/kids/activities/registry.tsx
'use client'
import { AudioLines, Blocks, FolderTree, CircleDot, Replace, Shapes, Spline, BookOpen, BookType, CaseSensitive, GalleryHorizontal, TextCursorInput, Ear, Grid2X2, Hand, Images, Link2, Mic, Music2, Paintbrush, Pencil, Puzzle, ScanText, Search, Shuffle, SpellCheck, SpellCheck2, Volume2, Volume1 } from 'lucide-react'
import type { ComponentType } from 'react'
import type { KidsActivity } from '../contracts'
import type { KidsActivityProps } from './types'
import { ListenActivity } from './ListenActivity'
import { CaseMatchActivity, FinalActivity, InitialActivity } from './InitialActivity'
import { TraceActivity } from './TraceActivity'
import { RepeatActivity } from './RepeatActivity'
import { BookActivity } from './BookActivity'
import { ExpandedActivity } from './ExpandedActivity'
import { MottoActivityView, isMottoActivity } from './MottoActivity'
import { LetterTilesActivity, MissingLetterActivity } from './LetterFrames'
import { OddOneOutActivity, SightPopActivity, WordSortActivity, ReadMatchActivity, SentenceBuildActivity, WordChangeActivity, ReadPickActivity, RhymeMatchActivity, SceneOrderActivity, SentenceBlankActivity, SentencePictureActivity, SpellPickActivity } from './PickFrames'

type Entry = { name: string; Icon: typeof Ear; evidence: 'response' | 'exposure'; View: ComponentType<KidsActivityProps> }
function listen(props: KidsActivityProps) { return props.activity.kind === 'listen' ? <ListenActivity {...props} activity={props.activity} /> : null }
function initial(props: KidsActivityProps) { return props.activity.kind === 'initial' ? <InitialActivity {...props} activity={props.activity} /> : null }
function final(props: KidsActivityProps) { return props.activity.kind === 'final' ? <FinalActivity {...props} activity={props.activity} /> : null }
function caseMatch(props: KidsActivityProps) { return props.activity.kind === 'case-match' ? <CaseMatchActivity {...props} activity={props.activity} /> : null }
function trace(props: KidsActivityProps) { return props.activity.kind === 'trace' ? <TraceActivity {...props} activity={props.activity} /> : null }
function repeat(props: KidsActivityProps) { return props.activity.kind === 'repeat' ? <RepeatActivity {...props} activity={props.activity} /> : null }
function book(props: KidsActivityProps) { return props.activity.kind === 'book' ? <BookActivity {...props} activity={props.activity} /> : null }
function missingLetter(props: KidsActivityProps) { return props.activity.kind === 'missing-letter' ? <MissingLetterActivity {...props} activity={props.activity} /> : null }
function letterTiles(props: KidsActivityProps) { return props.activity.kind === 'letter-tiles' ? <LetterTilesActivity {...props} activity={props.activity} /> : null }
function spellPick(props: KidsActivityProps) { return props.activity.kind === 'spell-pick' ? <SpellPickActivity {...props} activity={props.activity} /> : null }
function sentencePicture(props: KidsActivityProps) { return props.activity.kind === 'sentence-picture' ? <SentencePictureActivity {...props} activity={props.activity} /> : null }
function sightPop(props: KidsActivityProps) { return props.activity.kind === 'sight-pop' ? <SightPopActivity {...props} activity={props.activity} /> : null }
function wordSort(props: KidsActivityProps) { return props.activity.kind === 'word-sort' ? <WordSortActivity {...props} activity={props.activity} /> : null }
function wordChange(props: KidsActivityProps) { return props.activity.kind === 'word-change' ? <WordChangeActivity {...props} activity={props.activity} /> : null }
function sentenceBuild(props: KidsActivityProps) { return props.activity.kind === 'sentence-build' ? <SentenceBuildActivity {...props} activity={props.activity} /> : null }
function readMatch(props: KidsActivityProps) { return props.activity.kind === 'read-match' ? <ReadMatchActivity {...props} activity={props.activity} /> : null }
function oddOneOut(props: KidsActivityProps) { return props.activity.kind === 'odd-one-out' ? <OddOneOutActivity {...props} activity={props.activity} /> : null }
function rhymeMatch(props: KidsActivityProps) { return props.activity.kind === 'rhyme-match' ? <RhymeMatchActivity {...props} activity={props.activity} /> : null }
function readPick(props: KidsActivityProps) { return props.activity.kind === 'read-pick' ? <ReadPickActivity {...props} activity={props.activity} /> : null }
function sceneOrder(props: KidsActivityProps) { return props.activity.kind === 'scene-order' ? <SceneOrderActivity {...props} activity={props.activity} /> : null }
function sentenceBlank(props: KidsActivityProps) { return props.activity.kind === 'sentence-blank' ? <SentenceBlankActivity {...props} activity={props.activity} /> : null }
function motto(props: KidsActivityProps) { return isMottoActivity(props.activity) ? <MottoActivityView {...props} activity={props.activity} /> : null }
function expanded(props: KidsActivityProps) { const activity = props.activity; return !isMottoActivity(activity) && activity.kind !== 'listen' && activity.kind !== 'initial' && activity.kind !== 'final' && activity.kind !== 'case-match' && activity.kind !== 'trace' && activity.kind !== 'repeat' && activity.kind !== 'book' && activity.kind !== 'missing-letter' && activity.kind !== 'letter-tiles' && activity.kind !== 'spell-pick' && activity.kind !== 'sentence-picture' && activity.kind !== 'rhyme-match' && activity.kind !== 'read-pick' && activity.kind !== 'scene-order' && activity.kind !== 'sentence-blank' && activity.kind !== 'odd-one-out' && activity.kind !== 'word-change' && activity.kind !== 'sentence-build' && activity.kind !== 'read-match' && activity.kind !== 'word-sort' && activity.kind !== 'sight-pop' ? <ExpandedActivity {...props} activity={activity} /> : null }

/** Published kinds share their view, preview and trail picture. */
export const ACTIVITY_REGISTRY: Record<KidsActivity['kind'], Entry> = {
  listen: { name: '듣고 고르기', Icon: Ear, evidence: 'response', View: listen },
  trace: { name: '글자 그리기', Icon: Pencil, evidence: 'exposure', View: trace },
  initial: { name: '첫소리 찾기', Icon: Volume2, evidence: 'response', View: initial },
  final: { name: '끝소리 찾기', Icon: Volume1, evidence: 'response', View: final },
  'case-match': { name: '대소문자 짝', Icon: CaseSensitive, evidence: 'response', View: caseMatch },
  repeat: { name: '따라 말하기', Icon: Mic, evidence: 'exposure', View: repeat },
  book: { name: '그림책 읽기', Icon: BookOpen, evidence: 'exposure', View: book },
  'listen-order': { name: '듣고 순서 놓기', Icon: Shuffle, evidence: 'response', View: expanded },
  'listen-color': { name: '듣고 색칠하기', Icon: Paintbrush, evidence: 'response', View: expanded },
  'listen-find': { name: '장면 속 낱말 찾기', Icon: Search, evidence: 'response', View: expanded },
  'sound-compare': { name: '같은 소리 다른 소리', Icon: Volume2, evidence: 'response', View: expanded },
  'listen-move': { name: '듣고 움직이기', Icon: Hand, evidence: 'response', View: expanded },
  'picture-card': { name: '그림 낱말 카드', Icon: Images, evidence: 'exposure', View: expanded },
  'picture-match': { name: '그림 짝 맞추기', Icon: Link2, evidence: 'exposure', View: expanded },
  'word-find': { name: '그림 사전 찾기', Icon: Search, evidence: 'response', View: expanded },
  'word-bingo': { name: '낱말 빙고', Icon: Grid2X2, evidence: 'exposure', View: expanded },
  chant: { name: '낱말 챈트', Icon: Music2, evidence: 'exposure', View: expanded },
  'missing-letter': { name: '빠진 글자', Icon: SpellCheck, evidence: 'response', View: missingLetter },
  'letter-tiles': { name: '글자 타일', Icon: Puzzle, evidence: 'response', View: letterTiles },
  'spell-pick': { name: '바른 철자 고르기', Icon: SpellCheck2, evidence: 'response', View: spellPick },
  'sentence-picture': { name: '그림에 맞는 문장', Icon: ScanText, evidence: 'response', View: sentencePicture },
  'sight-pop': { name: '자주 쓰는 낱말 터뜨리기', Icon: CircleDot, evidence: 'response', View: sightPop },
  'word-sort': { name: '낱말 분류', Icon: FolderTree, evidence: 'response', View: wordSort },
  'word-change': { name: '글자 바꿔 새 낱말', Icon: Replace, evidence: 'response', View: wordChange },
  'sentence-build': { name: '문장 조각', Icon: Blocks, evidence: 'response', View: sentenceBuild },
  'read-match': { name: '읽고 그림 잇기', Icon: Spline, evidence: 'response', View: readMatch },
  'odd-one-out': { name: '다른 하나 찾기', Icon: Shapes, evidence: 'response', View: oddOneOut },
  'rhyme-match': { name: '라임 짝', Icon: AudioLines, evidence: 'response', View: rhymeMatch },
  'read-pick': { name: '읽고 고르기', Icon: BookType, evidence: 'response', View: readPick },
  'scene-order': { name: '장면 순서 놓기', Icon: GalleryHorizontal, evidence: 'response', View: sceneOrder },
  'sentence-blank': { name: '빈칸 낱말', Icon: TextCursorInput, evidence: 'response', View: sentenceBlank },
  'listen-story': { name: '새 이야기 듣기', Icon: Ear, evidence: 'response', View: motto },
  'read-alone': { name: '혼자 읽기', Icon: BookOpen, evidence: 'response', View: motto },
  'say-picture': { name: '그림 보고 말하기', Icon: Mic, evidence: 'response', View: motto },
  'say-frame': { name: '문장 틀 말하기', Icon: Mic, evidence: 'response', View: motto },
  'write-picture': { name: '그림 보고 쓰기', Icon: Puzzle, evidence: 'response', View: motto },
  'write-frame': { name: '문장 틀 쓰기', Icon: Blocks, evidence: 'response', View: motto },
}
