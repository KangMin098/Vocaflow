// scripts/lcp/sourcing/runs/20261206-oa-publisher-group/probe-robots.mjs
// Four robots metadata requests only. No redirects, authentication, books or images.
import fs from 'node:fs'
const output=new URL('./robots-observations.json',import.meta.url)
if(fs.existsSync(output))throw new Error('Robots access decisions already recorded; do not retry blocked sources in this investigation')
const targets=[['ucl_press','https://uclpress.co.uk/robots.txt'],['springeropen','https://www.springeropen.com/robots.txt'],['open_book_publishers','https://www.openbookpublishers.com/robots.txt'],['ubiquity_press','https://www.ubiquitypress.com/robots.txt']]
const out=[]
for(const[source,url]of targets){
 try{
  const res=await fetch(url,{redirect:'manual',headers:{'User-Agent':'VocaflowCatalog/1.0 (research)','Accept':'text/plain'},signal:AbortSignal.timeout(20000)})
  const observation={source,url,status:res.status,content_type:res.headers.get('content-type'),location:res.headers.get('location'),access_block:[401,403,429].includes(res.status),action:'no_more_requests_to_this_source',text:null}
  if(res.status===200){
   const reader=res.body.getReader();const buffers=[];let n=0
   try{for(;;){const{done,value}=await reader.read();if(done)break;n+=value.length;if(n>65536)throw new Error('robots metadata exceeded 64KiB');buffers.push(Buffer.from(value))}}
   finally{await reader.cancel()}
   const text=Buffer.concat(buffers).toString('utf8')
   if(/(?:^|\n)\s*User-agent\s*:/i.test(text)){observation.text=text;observation.action='robots_recorded_no_book_requests'}
   else observation.action='non_robots_response_stop'
  }else await res.body?.cancel()
  out.push(observation)
 }catch(error){out.push({source,url,status:null,error:error.message,action:'unverified_stop_no_book_requests'})}
}
fs.writeFileSync(output,JSON.stringify({checked_at:'2026-12-06',observations:out},null,2)+'\n')
console.log(JSON.stringify(out.map(({text,...r})=>({...r,robots_chars:text?.length??0})),null,2))
