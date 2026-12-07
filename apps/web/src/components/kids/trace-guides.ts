// apps/web/src/components/kids/trace-guides.ts
// Authored uppercase paths for the published V0 curriculum; drawing is exposure, not a grade.
export const TRACE_GUIDES: Readonly<Record<string, { path: string; x: number; y: number }>> = {
  S: { path: 'M272 70 C250 42 153 40 126 82 C84 146 260 139 270 205 C278 263 159 282 123 231', x:272, y:70 },
  M: { path: 'M110 245L110 55L200 165L290 55L290 245', x:110,y:245 },
  R: { path: 'M130 245V55H205C300 55 300 150 205 150H130M205 150L285 245', x:130,y:245 },
  B: { path: 'M130 245V55H205C290 55 290 145 205 145H130M205 145C300 145 300 245 205 245H130', x:130,y:245 },
  C: { path: 'M285 75C230 20 115 55 115 150S230 280 285 225', x:285,y:75 },
  H: { path: 'M120 55V245M120 150H280M280 55V245', x:120,y:55 },
  E: { path: 'M280 55H130V245H280M130 150H255', x:280,y:55 },
  O: { path: 'M200 50C85 50 85 250 200 250S315 50 200 50', x:200,y:50 },
  T: { path: 'M100 55H300M200 55V245', x:100,y:55 },
  F: { path: 'M280 55H130V245M130 145H255', x:280,y:55 },
  N: { path: 'M120 245V55L280 245V55', x:120,y:245 },
  Y: { path: 'M110 55L200 150L290 55M200 150V245', x:110,y:55 },
  G: { path: 'M280 80C240 20 110 55 110 150S245 280 285 220V155H215', x:280,y:80 },
  P: { path: 'M130 245V55H205C300 55 300 155 205 155H130', x:130,y:245 },
  W: { path: 'M90 55L140 245L200 125L260 245L310 55', x:90,y:55 },
  D: { path: 'M130 245V55H190C325 55 325 245 190 245H130', x:130,y:245 },
}
