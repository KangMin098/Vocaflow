/** Construct a blank synthetic protocol, never import learner data from a catalog. */
export async function pictureProtocol(version:string, catalog:unknown, html:ArrayBuffer){
 const fail=()=>{throw new Error('picture_trial_mismatch')}
 const books=(catalog as {books?:unknown[]}|null)?.books
 if(!Array.isArray(books)||books.length!==44||!/^[a-f0-9]{64}$/.test(version))return fail()
 const kinds=books.map(b=>Number((b as {kind?:unknown}|null)?.kind)).sort((a,b)=>a-b)
 if(kinds.some((v,i)=>v!==i+1))return fail()
 const row=books.find(b=>(b as {kind?:unknown}).kind===11) as Record<string,unknown>|undefined
 const coverage=row?.coverage as Record<string,unknown>|undefined
 if(!row||row.digest!==version||row.review!=='text_visual_only'||row.publication!==false||
    row.rights!=='pending'||row.audioReview!=='pending'||row.marketWin!==null||
    coverage?.headwords!==1000||coverage.topics!==100||coverage.reviewed!==1000||
    coverage.total!==1000||coverage.alphabet!=='abcdefghijklmnopqrstuvwxyz'||typeof row.task!=='string'||!row.task.trim())return fail()
 const hash=async(bytes:ArrayBuffer)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),
  v=>v.toString(16).padStart(2,'0')).join('')
 const student=await hash(html)
 const task=await hash(new TextEncoder().encode(row.task).buffer)
 if(row.student_sha256!==student||row.edition_id!=='picture-'+student||row.task_sha256!==task)return fail()
 return {
  kind:11,edition_id:row.edition_id,digest:version,student_sha256:student,task_sha256:task,mode:'synthetic',
  source_id:'',source_hash:'',source_role:'',edition_sha256:'',rights_sha256:'',consent_sha256:'',
  randomization_sha256:'',sampling_sha256:'',comparability_sha256:'',condition_sha256:'',scoring_sha256:'',
  form_x:'',form_y:'',rights_scope:'pending',matched_grade_goal:false,blinded_scoring:false,independent_forms:false,
  eligible:0,declined:0,exposure_seconds:0,washout_days:0,delay_days:0,max_points:0,
  roster:[{learner:'',block:1,cell:'ABXY'}]
 }
}
