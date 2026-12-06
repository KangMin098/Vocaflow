// scripts/lcp/sourcing/runs/20261206-wikisource-refresh/probe.mjs
const url=new URL('https://en.wikisource.org/w/api.php')
url.search=new URLSearchParams(process.argv[2]==='meta'?{action:'query',prop:'info|categories|pageprops|revisions',titles:'2 B R 0 2 B|The_Machine_Stops|The (German-American) Fascist International',cllimit:'max',rvprop:'ids|timestamp',inprop:'url',format:'json',formatversion:'2',maxlag:'5'}:{action:'query',list:'categorymembers',cmtitle:'Category:PD-US-no-renewal',cmnamespace:'0|14',cmlimit:'5',format:'json',formatversion:'2',maxlag:'5'}).toString()
const r=await fetch(url,{headers:{'user-agent':'VocaflowCatalog/1.0 (metadata research; https://vocaflow.app)'},signal:AbortSignal.timeout(30000)})
console.log(r.status,(await r.text()).slice(0,5000))
