// scripts/lcp/sourcing/runs/20261206-scp-int/inspect.mjs
import { writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
const modes={info:'{__type(name:"PageWikidotInfo"){fields{name type{name kind ofType{name kind}}}}}',sample:'{pages(sort:{key:RATING,order:DESC},filter:{anyBaseUrl:["http://scp-int.wikidot.com"]},first:20){edges{node{url wikidotInfo{title rating tags createdAt} attributions{type user{name} isCurrent} alternateTitles{title} translationOf{url wikidotInfo{title tags} attributions{type user{name} isCurrent}} translations{url wikidotInfo{title tags} attributions{type user{name} isCurrent}}}} pageInfo{hasNextPage endCursor}}}'}
modes.enSample='{pages(sort:{key:RATING,order:DESC},filter:{anyBaseUrl:["http://scp-wiki.wikidot.com"],wikidotInfo:{tags:{eq:"international"}}},first:20){edges{node{url wikidotInfo{title rating tags createdAt} attributions{type user{name} isCurrent} alternateTitles{title} translationOf{url wikidotInfo{title tags} attributions{type user{name} isCurrent}} translations{url wikidotInfo{title tags}}}} pageInfo{hasNextPage endCursor}}}'
const query=modes[process.argv[2]]??'{ page:__type(name:"Page") {fields{name type{name kind ofType{name kind}}}} attribution:__type(name:"PageAttribution"){fields{name type{name kind ofType{name kind}}}} }'
const r=await fetch('https://api.crom.avn.sh/graphql',{method:'POST',headers:{'Content-Type':'application/json','User-Agent':'VocaflowCatalog/1.0 (metadata research)'},body:JSON.stringify({query}),signal:AbortSignal.timeout(30000)})
if(!r.ok)throw Error(`Crom HTTP ${r.status}`)
const j=await r.json()
if(j.errors?.length)throw Error(j.errors.map(x=>x.message).join('; '))
writeFileSync(join(dirname(fileURLToPath(import.meta.url)),`metadata-${process.argv[2]??'schema'}.json`),JSON.stringify(j,null,2)+'\n')
if(j.data?.pages)console.log(JSON.stringify(j.data.pages.edges.map(({node:n})=>({url:n.url,title:n.wikidotInfo?.title,rating:n.wikidotInfo?.rating,credit:n.attributions,original:n.translationOf?.url,originalCredit:n.translationOf?.attributions})),null,2))
else console.log(JSON.stringify(j,null,2))
