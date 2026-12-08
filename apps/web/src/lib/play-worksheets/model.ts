// apps/web/src/lib/play-worksheets/model.ts
import { createHash } from 'node:crypto'
import { playWorksheetParentGuide, renderPlayWorksheetDocument, validatePlayWorksheetSpec, type PlayWorksheetSpec } from '@vocaflow/library-pipeline/textbook-play-worksheet'
export type { PlayWorksheetSpec } from '@vocaflow/library-pipeline/textbook-play-worksheet'
export const PLAY_WORKSHEET_CHECKS = ['word_picture','word_safety','trace','unique_match','print_layout'] as const
export interface PlayWorksheetReview { kind:'ai_review';model:'codex'|'claude';producerId:string;reviewerId:string;specSha256:string;htmlSha256:string;checks:Record<typeof PLAY_WORKSHEET_CHECKS[number],boolean>;notes:string }
export interface PlayWorksheetEntry {unitId:string;unitRevision:string;artifactRevision:string;specSha256:string;htmlSha256:string;pages:2;htmlPath:string;parentGuide:string;review:PlayWorksheetReview;spec:PlayWorksheetSpec}
function stable(value:unknown):string { if(Array.isArray(value))return `[${value.map(stable).join(',')}]`;if(value&&typeof value==='object')return `{${Object.keys(value).sort().map(key=>`${JSON.stringify(key)}:${stable((value as Record<string,unknown>)[key])}`).join(',')}}`;return JSON.stringify(value) }
export function worksheetHash(value:string|object):string {return createHash('sha256').update(typeof value==='string'?value:stable(value)).digest('hex')}
export function playWorksheetUnitRevision(unit:{id:string;courseIds:readonly string[];wordIds:readonly string[];quizId:string},courses:readonly {id:string;revision:string}[],quiz:{id:string;revision:string}):string {
 if(quiz.id!==unit.quizId||!unit.courseIds.length||new Set(unit.courseIds).size!==unit.courseIds.length)throw new Error('Worksheet source unit is incomplete')
 const ordered=unit.courseIds.map(id=>{const found=courses.filter(course=>course.id===id);if(found.length!==1)throw new Error('Worksheet source course is missing or duplicated');return {id,revision:found[0].revision}})
 return `unit-${worksheetHash({unitId:unit.id,courses:ordered,quiz:{id:quiz.id,revision:quiz.revision},wordIds:[...unit.wordIds]}).slice(0,24)}`
}
export function isPlayWorksheetHtmlPath(value:unknown):value is string {return typeof value==='string'&&/^\/worksheets\/everyen-play\/[a-z0-9][a-z0-9-]{0,119}\.html$/.test(value)}
const hash=(value:unknown)=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value)
export function validatePlayWorksheetEntry(value:unknown):PlayWorksheetEntry {
 if(!value||typeof value!=='object')throw new Error('Worksheet entry is missing')
 const entry=value as PlayWorksheetEntry,review=entry.review
 const spec=validatePlayWorksheetSpec(entry.spec)
 if(entry.parentGuide!==playWorksheetParentGuide(spec))throw new Error('Worksheet parent guide does not match the authored source')
 if(entry.unitId!==spec.unitId||entry.unitRevision!==spec.unitRevision||entry.artifactRevision!==spec.artifactRevision||!/^unit-[a-f0-9]{24}$/.test(entry.unitRevision)||entry.pages!==2||!isPlayWorksheetHtmlPath(entry.htmlPath)||entry.htmlPath!==`/worksheets/everyen-play/${entry.unitId}-${entry.artifactRevision}.html`||!hash(entry.specSha256)||!hash(entry.htmlSha256)||worksheetHash(spec)!==entry.specSha256||typeof entry.parentGuide!=='string'||entry.parentGuide.trim().length<30||entry.parentGuide.length>5000)throw new Error('Worksheet identity, source, guide or artifact binding is invalid')
 if(!review||review.kind!=='ai_review'||!['codex','claude'].includes(review.model)||typeof review.producerId!=='string'||!review.producerId||typeof review.reviewerId!=='string'||!review.reviewerId||review.producerId===review.reviewerId||review.specSha256!==entry.specSha256||review.htmlSha256!==entry.htmlSha256||!review.checks||PLAY_WORKSHEET_CHECKS.some(key=>review.checks[key]!==true)||typeof review.notes!=='string'||review.notes.trim().length<20||review.notes.length>5000||/\?{3,}|\uFFFD/.test(review.notes))throw new Error('Independent hash-bound worksheet review is required')
 return {...entry,spec}
}
export function parsePlayWorksheetEntries(colophon:unknown):PlayWorksheetEntry[] {
 const envelope=(colophon as {playWorksheet?:{schemaVersion?:number;units?:unknown[]}}|null)?.playWorksheet
 if(!envelope||envelope.schemaVersion!==1||!Array.isArray(envelope.units)||!envelope.units.length||envelope.units.length>180)throw new Error('Play worksheet manifest is missing')
 const entries=envelope.units.map(validatePlayWorksheetEntry)
 if(new Set(entries.map(entry=>`${entry.unitId}-${entry.artifactRevision}`)).size!==entries.length)throw new Error('Duplicate worksheet artifact')
 return entries
}
/** A print-media reviewer supplies page geometry; source semantics are deterministic. */
export function validatePlayWorksheetHtml(entry:PlayWorksheetEntry,html:string):void {
 validatePlayWorksheetEntry(entry)
 if(worksheetHash(html)!==entry.htmlSha256||html!==renderPlayWorksheetDocument(entry.spec)||!html.includes(`data-play-worksheet-id="${entry.unitId}-${entry.artifactRevision}"`)||!html.includes(`data-play-worksheet-revision="${entry.artifactRevision}"`)||(html.match(/data-play-worksheet-page="[12]"/g)||[]).length!==2||/<script\b|\son\w+\s*=|<iframe\b|<object\b|<embed\b|https?:\/\//i.test(html))throw new Error('Worksheet HTML bytes or two-page content are invalid')
}
export function playWorksheetAdmission(colophon:unknown):{valid:boolean;issues:string[]} {
 try {parsePlayWorksheetEntries(colophon);return {valid:true,issues:[]}}catch(error){return {valid:false,issues:[error instanceof Error?error.message:'Worksheet validation failed']}}
}
