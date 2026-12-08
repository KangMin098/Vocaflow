// packages/library-pipeline/src/textbook/play-worksheet.ts
import { VOLUME_FONTS, VOLUME_PALETTE } from './brand'
import { validatePlayWorksheetV2, playWorksheetV2Guide, renderPlayWorksheetV2, type PlayWorksheetV2Spec } from './play-worksheet-v2'
export { PLAY_WORKSHEET_ART, PLAY_WORKSHEET_UNSUPPORTED_ART } from './play-worksheet-art'
export type { PlayWorksheetV2Spec } from './play-worksheet-v2'

export type PlayWorksheetWord = 'sun' | 'moon' | 'star'
export interface PlayWorksheetLegacySpec {
  schemaVersion: 1; unitId: string; unitRevision: string; artifactRevision: string; title: string; vLevel: 0
  words: PlayWorksheetWord[]; traceWords: PlayWorksheetWord[]; matchWords: PlayWorksheetWord[]
}
export type PlayWorksheetSpec = PlayWorksheetLegacySpec | PlayWorksheetV2Spec
export const PLAY_WORKSHEET_PARENT_GUIDE = '첫 장은 해와 달의 그림을 함께 보고 sun, moon을 말한 뒤 점선을 천천히 따라 씁니다. 둘째 장은 왼쪽 낱말과 오른쪽 그림을 선으로 잇고 그림을 색칠합니다. 정답은 sun–해, moon–달, star–별입니다. 따라 쓰기·색칠·인쇄는 노출 활동이며 숙달 점수로 저장하지 않습니다.'
const words = ['sun', 'moon', 'star'] as const
const labels = { sun: '해', moon: '달', star: '별' }
export function playWorksheetParentGuide(input:PlayWorksheetSpec):string {
  const spec=validatePlayWorksheetSpec(input)
  if(spec.schemaVersion===2)return playWorksheetV2Guide(spec)
  if(spec.traceWords[0]==='sun'&&spec.traceWords[1]==='moon')return PLAY_WORKSHEET_PARENT_GUIDE
  const [first,second]=spec.traceWords
  return `첫 장은 ${labels[first]} 그림과 ${labels[second]} 그림을 함께 보고 ${first}, ${second}을 말한 뒤 점선을 천천히 따라 씁니다. 둘째 장은 왼쪽 낱말과 오른쪽 그림을 선으로 잇고 그림을 색칠합니다. 정답은 sun–해, moon–달, star–별입니다. 따라 쓰기·색칠·인쇄는 노출 활동이며 숙달 점수로 저장하지 않습니다.`
}
const escape = (value: string) => value.replace(/[&<>"']/g, character => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[character]!)
export function validatePlayWorksheetSpec(input: PlayWorksheetSpec): PlayWorksheetSpec {
  if(input.schemaVersion===2)return validatePlayWorksheetV2(input)
  if (input.schemaVersion !== 1 || input.vLevel !== 0 || !/^[a-z0-9][a-z0-9-]{0,79}$/.test(input.unitId) || !/^[a-zA-Z0-9._-]{1,40}$/.test(input.unitRevision) || !/^[a-z0-9][a-z0-9-]{0,39}$/.test(input.artifactRevision) || !input.title?.trim() || input.title.length > 120) throw new Error('Invalid Play worksheet identity')
  if (!Array.isArray(input.words) || input.words.length !== 3 || new Set(input.words).size !== 3 || input.words.some(word => !words.includes(word))) throw new Error('This worksheet template supports sun, moon and star only')
  if (!Array.isArray(input.traceWords) || input.traceWords.length !== 2 || new Set(input.traceWords).size !== 2 || input.traceWords.some(word => !input.words.includes(word))) throw new Error('Two distinct tracing words required')
  if (!Array.isArray(input.matchWords) || input.matchWords.length !== 3 || new Set(input.matchWords).size !== 3 || input.matchWords.some(word => !input.words.includes(word))) throw new Error('Three unique matching answers required')
  return { schemaVersion:1,unitId:input.unitId,unitRevision:input.unitRevision,artifactRevision:input.artifactRevision,title:input.title.trim(),vLevel:0,words:[...input.words],traceWords:[...input.traceWords],matchWords:[...input.matchWords] }
}
/** Original line art: no downloaded illustration, commercial reference or raster replacement. */
function picture(word: PlayWorksheetWord): string {
  const drawing = word === 'sun' ? '<circle cx="50" cy="50" r="22"/><path d="M50 5v13M50 82v13M5 50h13M82 50h13M18 18l10 10M72 72l10 10M18 82l10-10M72 28l10-10"/>' : word === 'moon' ? '<path d="M66 9a42 42 0 1 0 0 82 35 35 0 0 1 0-82Z"/>' : '<path d="m50 5 13 28 31 4-23 22 6 32-27-15-27 15 6-32L6 37l31-4Z"/>'
  return `<svg role="img" aria-label="${labels[word]}" viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${drawing}</svg>`
}
/** Two student sheets, without a cover, answer leaf or extra colophon page. */
export function renderPlayWorksheetDocument(input: PlayWorksheetSpec): string {
  const spec = validatePlayWorksheetSpec(input)
  if(spec.schemaVersion===2)return renderPlayWorksheetV2(spec)
  const header = (page: number) => `<header><span>everyEn Play</span><span>소리 섬 · V0</span></header><h1>${escape(spec.title)}</h1><footer>${page} / 2 · everyEn Play · 그림과 소리로 만나요</footer>`
  return `<!doctype html><html lang="ko" data-play-worksheet-id="${escape(`${spec.unitId}-${spec.artifactRevision}`)}" data-play-worksheet-revision="${escape(spec.artifactRevision)}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(spec.title)} · everyEn Play</title><style>
@page{size:A4;margin:0}*{box-sizing:border-box}html,body{margin:0;padding:0;color:${VOLUME_PALETTE.light.ink};background:white;font-family:${VOLUME_FONTS.body}}.sheet{width:210mm;height:297mm;padding:17mm 19mm;position:relative;break-after:page;overflow:hidden}.sheet:last-child{break-after:auto}header{display:flex;justify-content:space-between;font-size:10pt;border-bottom:1px solid currentColor;padding-bottom:4mm}h1{font-size:22pt;margin:8mm 0 3mm}h2{font-size:17pt;margin:4mm 0}p{font-size:12pt;line-height:1.6;word-break:keep-all}footer{position:absolute;bottom:11mm;left:19mm;font-size:9pt}.trace-row{display:flex;align-items:center;gap:8mm;margin-top:6mm}.trace-row svg{width:28mm;height:28mm}.trace-model{font-size:34pt;font-family:${VOLUME_FONTS.english}}.trace-line{width:100%;height:20mm;margin:4mm 0;border-top:1px solid currentColor;border-bottom:1px solid currentColor;position:relative}.trace-line:before{content:"";position:absolute;top:50%;width:100%;border-top:1px dashed currentColor}.trace-line svg{width:100%;height:100%}.match-grid{display:grid;grid-template-columns:1fr 1fr;column-gap:55mm;margin-top:12mm}.match-column{display:grid;gap:9mm}.match-word{height:43mm;display:flex;align-items:center;justify-content:space-between;font-size:29pt;font-family:${VOLUME_FONTS.english}}.match-picture{height:43mm;display:flex;align-items:center;justify-content:space-between}.match-picture svg{width:40mm;height:40mm}.dot{width:3mm;height:3mm;border:1px solid currentColor;border-radius:50%}.guide{font-size:10pt;margin-top:8mm}@media screen{body{background:${VOLUME_PALETTE.light.bg}}.sheet{background:white;margin:15px auto;box-shadow:0 0 0 1px ${VOLUME_PALETTE.light.line}}}@media print{.sheet{margin:0;box-shadow:none}}
</style></head><body><section class="sheet" data-play-worksheet-page="1">${header(1)}<h2>그림을 보고 천천히 따라 써요</h2><p>소리를 말해 보고 점선을 따라가요. 빈 줄에는 내 손으로 써 봐요.</p>${spec.traceWords.map(word => `<div class="trace-row">${picture(word)}<span class="trace-model" lang="en">${word}</span></div><div class="trace-line"><svg aria-label="${word} 점선 따라 쓰기" viewBox="0 0 650 95"><text x="12" y="72" font-size="70" font-family="sans-serif" fill="none" stroke="currentColor" stroke-width="1.3" stroke-dasharray="2 4">${word}　${word}</text></svg></div><div class="trace-line" aria-label="${word} 자유롭게 쓰기"></div>`).join('')}<p class="guide">보호자와 함께: 잘 쓴 글씨보다 소리와 그림을 연결하는 경험을 응원해 주세요.</p></section><section class="sheet" data-play-worksheet-page="2">${header(2)}<h2>낱말과 그림을 잇고 색칠해요</h2><p>왼쪽 낱말에서 맞는 오른쪽 그림까지 선을 이어요.</p><div class="match-grid"><div class="match-column">${spec.words.map(word => `<div class="match-word"><span lang="en">${word}</span><span class="dot"></span></div>`).join('')}</div><div class="match-column">${spec.matchWords.map(word => `<div class="match-picture"><span class="dot"></span>${picture(word)}</div>`).join('')}</div></div><p class="guide">그림의 안쪽을 내가 좋아하는 색으로 칠해요. 다 하고 나면 그림을 가리키며 소리를 한 번 더 말해요.</p></section></body></html>`
}
