// scripts/play/open-books/reviews/r27/isl3-clips.mts — 읽기만: 섬 3 음성 목록 567 다시 셈 · 범위 sha 출력(apps/web 에서 tsx 로).
import { phonicsIslandAudioManifest } from 'file:///D:/workspace/Vocaflow-play-method-admin/apps/web/src/lib/play-content/phonics-island'
import { createHash } from 'node:crypto'
import { writeFileSync } from 'node:fs'
const clips = phonicsIslandAudioManifest()
const canon = JSON.stringify(clips.map(c => [c.id, c.path, c.lang, c.role, c.text]).sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
console.log('clips', clips.length, 'sha', createHash('sha256').update(canon).digest('hex'))
writeFileSync(process.argv[2], JSON.stringify(clips, null, 1))
