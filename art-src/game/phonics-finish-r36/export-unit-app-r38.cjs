// art-src/game/phonics-finish-r36/export-unit-app-r38.cjs
// Freeze settled graphics evidence; preserve the independently held original packet.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'../../..'),prefix='art-src/game/phonics-finish-r36/';
const bytes=p=>fs.readFileSync(path.join(root,p)),json=p=>JSON.parse(bytes(p));
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const ref=p=>({path:p,sha256:sha(bytes(p))});
const old=json(prefix+'unit-app-r38.input.json'),reportPath='output/phonics-finish/r38/browser-r2/results.json',report=json(reportPath);
if(report.results.length!==114||['failures','errors','unexpected_missing','writes','secondary_findings'].some(k=>report[k].length))throw Error('Exact settled 114-frame graphics run required');
const packet={...old,revision:'r2',supersedes:ref(prefix+'unit-app-r38.input.json'),prior_review:ref(prefix+'judge/terra-unit-app-r38.json')};
packet.app_sources=[...new Set([...old.app_sources.map(f=>f.path),'apps/web/src/components/kids/activities/ExpandedActivity.tsx','apps/web/src/components/kids/activities/expanded-picture-layout.css','apps/web/src/components/kids/activities/expansion.css','apps/web/src/components/kids/papercut/play-papercut.css'])].map(ref);
packet.report=ref(reportPath);
packet.captures=old.captures.map(f=>({...f,...ref(f.path.replace('/browser/','/browser-r2/'))}));
packet.review_capture_subset=old.review_capture_subset.map(f=>packet.captures.find(c=>c.name===f.name));
packet.initial_failure_history=[...old.initial_failure_history,'output/phonics-finish/r38/browser/results.json'];
packet.fixes=['Preserve structural book-hotspot centering during active touch, including reduced motion','Wait for running finite animations before recording settled picture bounds and capture','Assert illustration remains opaque inside book page after touch','Reserve actual 140px visual-prompt height above picture-match response slots'];
const target=path.join(__dirname,'unit-app-r38-r2.input.json'),out=JSON.stringify(packet,null,2)+'\n';
if(fs.existsSync(target)&&fs.readFileSync(target,'utf8')!==out)throw Error('Frozen packet already differs');
fs.writeFileSync(target,out);console.log(JSON.stringify({path:prefix+'unit-app-r38-r2.input.json',sha256:sha(Buffer.from(out)),captures:packet.captures.length,review_subset:packet.review_capture_subset.length}));
