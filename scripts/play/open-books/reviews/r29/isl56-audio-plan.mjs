// scripts/play/open-books/reviews/r29/isl56-audio-plan.mjs (isl4 판 복사 · 원본 r29/isl56-sources.json = 섬 5 588 + 섬 6 785 + 게시판 §64 놀이 23)
// Read-only snapshots; writes only requested local review plans. No network/TTS/DB/Storage.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {fileURLToPath} from 'node:url';
const ROOT='D:/workspace/projects/vocaflow/main';
const APP='D:/workspace/projects/vocaflow/worktrees/Vocaflow-play-integration';
const Q=path.join(ROOT,'scripts/kids/voice/queue');
const read=f=>JSON.parse(fs.readFileSync(f,'utf8'));
const sha=f=>crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const imp=f=>import(pathToFileURL(path.join(Q,f)).href);
const {loadConfig}=await imp('config.mjs');
const {segmentKey,assemble,totals}=await imp('assemble.mjs');
const {textCheck}=await imp('targets.mjs');
const {enqueuePlan}=await imp('plan-enqueue.mjs');
const {pickToday}=await imp('queue.mjs');
const {bookOrderComparator}=await imp('book-order.mjs');
const {bookLane}=await imp('batch.mjs');
const {cast,cfg}=loadConfig();
const source=path.join(path.dirname(fileURLToPath(import.meta.url)),'isl56-sources.json');
const queuePath=path.join(Q,'queue.json'),ledgerPath=path.join(Q,'ledger.json'),orderPath=path.join(Q,'book-order.json');
const specs=read(source).audio, q=read(queuePath), l=read(ledgerPath), bo=read(orderPath);
const by=(items,key)=>items.reduce((a,x)=>{const k=key(x);a[k]=(a[k]??0)+1;return a},{});
if(new Set(specs.map(s=>s.id)).size!==specs.length||new Set(specs.map(s=>s.path)).size!==specs.length)throw Error('scope changed');
const blocked=specs.filter(s=>s.lang!=='en');
const segments=specs.filter(s=>s.lang==='en').map((s,order)=>{
 const book=s.role==='book'; const x={id:s.id,out:s.path,text:s.text,lang:s.lang,role:s.role,group:book?'course_sentence':'word',kind:book?'course_sentence':'word',lane:'production',priority:2,voice:s.role==='quiz'?cast.roles.quiz.voice:cast.roles.model.voice,style:book?cast.content_styles.course_sentence:s.role==='quiz'?cast.roles.quiz.style:cast.content_styles.word,model:cfg.model,order};
 const why=textCheck(x);if(why.length)throw Error(`${x.id}: ${why.join(',')}`);return {...x,key:segmentKey(x)};
});
const live=new Map();for(const r of q.items.filter(i=>i.state==='queued'||i.state==='sent'))for(const s of r.segments)if(!live.has(s.key))live.set(s.key,{request:r.id,id:s.id,out:s.out,approved:!!r.approved});
const seen=new Map();const mapping=segments.map(s=>{const c=l.clips[s.key],pending=live.get(s.key),first=seen.get(s.key);seen.set(s.key,first??s.id);if(c){const p=path.join(ROOT,'apps/web/public',c.out.replace(/^\//,''));const good=fs.existsSync(p)&&sha(p)===c.sha256;return {id:s.id,path:s.out,key:s.key,state:good?'ledger_verified':'ledger_missing_or_mismatch',source:c.out,sha256:c.sha256};}if(pending)return {id:s.id,path:s.out,key:s.key,state:'already_queued',...pending,id:s.id};if(first)return {id:s.id,path:s.out,key:s.key,state:'duplicate_in_scope',alias_of:first};return {id:s.id,path:s.out,key:s.key,state:'new'};});
const before=new Set(q.items.map(x=>x.id)),copy=structuredClone(q),plan={kind:'isl56-audio-english-only',source_sha256:sha(source),queue_sha256:sha(queuePath),ledger_sha256:sha(ledgerPath),book_order_sha256:sha(orderPath),scope_counts:by(specs,s=>s.role),blocked_korean_guides:blocked,segments};
const applied=enqueuePlan(copy,plan,l.clips,cfg,'2026-12-27T09:00:00.000Z','SIMULATION ONLY');
const newRequests=copy.items.filter(r=>!before.has(r.id));plan.requests=newRequests.map(r=>({id:r.id,kind:r.kind,group:r.group,lane:r.lane,voice:r.voices,seconds:r.seconds,segments:r.segments.map(s=>s.id)}));
const pendingIds=new Set([...newRequests.map(x=>x.id),...mapping.filter(x=>x.state==='already_queued').map(x=>x.request)]), dates={};
const cmp=bookOrderComparator(bo);for(let n=0;n<150&&pendingIds.size;n++){const date=new Date(Date.UTC(2026,11,28+n)).toISOString().slice(0,10);const picked=pickToday(copy,date,cfg,cmp,{share:bo.share_lanes===true,skip:r=>r.lane==='test'||(!!r.book_id&&bookLane(copy,r.book_id)==='batch')}).filter(r=>r.approved===true);for(const r of picked){r.state='done';if(pendingIds.delete(r.id))dates[r.id]=date;}}
plan.mapping=mapping;plan.simulation={start:'2026-12-28',assumptions:['all selected requests succeed first time','no 429, no new queue items','test lane excluded; no batch, no phoneme production','book-order unchanged, existing queues first as selected by actual comparator'],request_dates:dates,unreached:[...pendingIds]};
plan.summary={source_roles:by(specs,s=>s.role),eligible:segments.length,blocked:blocked.length,mapping:by(mapping,s=>s.state),raw_requests:totals(assemble(segments,cfg),cfg),new:totals(newRequests,cfg),new_by_kind_voice:by(newRequests,r=>r.kind+'|'+r.voices.join(',')),new_by_lane:by(newRequests,r=>r.lane),simulated_first:Object.values(dates).sort()[0]??null,simulated_last:Object.values(dates).sort().at(-1)??null,unreached:pendingIds.size,enqueue_memory:applied,quota:{daily:cfg.budget,word_daily_max:cfg.word_daily_max,word_cap:cfg.words_per_request,sentence_cap:cfg.sentences_per_request_max}};
const output=path.join(path.dirname(fileURLToPath(import.meta.url)),'isl56-audio-plan.json');fs.writeFileSync(output,JSON.stringify(plan,null,2)+'\n');console.log(JSON.stringify({...plan.summary,enqueue_memory:undefined,plan_sha256:sha(output)},null,2));
