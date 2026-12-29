// apps/web/src/components/kids/WordPictureCue.tsx
// Display annotations over unchanged, independently reviewed vocabulary art.
import type { DisplayPicture, PictureCue } from '@/lib/play-content/reviewed-phonics-pictures'

export function WordPictureCue({ cue, comparison }: { cue: PictureCue; comparison?: DisplayPicture }) {
  return <>
    {comparison && <span className="kids-context-comparison" aria-hidden="true" style={{ position: 'absolute', width: '43%', height: '43%', left: 0, bottom: 0, backgroundImage: `url(${comparison.src})`, backgroundSize: `${comparison.columns * 100}% ${comparison.rows * 100}%`, backgroundPosition: `${comparison.columns > 1 ? comparison.x / (comparison.columns - 1) * 100 : 0}% ${comparison.rows > 1 ? comparison.y / (comparison.rows - 1) * 100 : 0}%`, backgroundRepeat: 'no-repeat' }} />}
    <svg data-kids-context-cue={cue} viewBox="0 0 100 100" width="100%" height="100%" aria-hidden="true" style={{ position: 'absolute', inset: 0, pointerEvents: 'none', overflow: 'visible' }} fill="none" stroke="#183e60" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      {cue === 'payment' && <><circle cx="50.5" cy="56.5" r="8" stroke="white" strokeWidth="3" /><circle cx="50.5" cy="56.5" r="8" strokeWidth="1.5" /><path d="M54 70H68l-4-4m4 4-4 4" /></>}
      {cue === 'route' && <><path d="M28 61C15 50 28 32 48 28S85 29 83 44" stroke="white" strokeWidth="5" /><path d="M28 61C15 50 28 32 48 28S85 29 83 44m-5-5 5 5 4-6" strokeDasharray="3 3" /></>}
      {cue === 'distance' && <><path d="M35 82C90 71 36 58 59 47L69 39" stroke="white" strokeWidth="5" /><path d="M35 82C90 71 36 58 59 47L69 39" strokeDasharray="3 3" /><circle cx="70" cy="30" r="12" /><path d="m63 41 6-2-1 6" /></>}
      {cue === 'voice' && <><circle cx="64" cy="43" r="10" stroke="white" strokeWidth="5" /><circle cx="64" cy="43" r="10" /><path d="M77 37q9 6 0 12m7-18q17 12 0 24" /></>}
    </svg>
  </>
}
