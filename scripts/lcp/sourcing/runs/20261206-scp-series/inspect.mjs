// scripts/lcp/sourcing/runs/20261206-scp-series/inspect.mjs
const modes={fields:'{ __type(name:"PageWikidotInfo") { name fields { name } } __schema { queryType { fields { name args { name type {kind name ofType {name kind}} } } } } }',details:'{ info:__type(name:"PageWikidotInfo") {fields {name args {name} type {name kind ofType {name kind ofType {name kind}}}}} filter:__type(name:"QueryPagesFilter"){inputFields{name type{name kind ofType{name kind}}}} }'};
modes.filters='{s:__type(name:"StringFilter"){inputFields{name type{name kind ofType{name kind}}}} w:__type(name:"QueryPagesWikidotInfoFilter"){inputFields{name type{name kind ofType{name kind}}}}}';
modes.sample='{ page(url:"http://scp-wiki.wikidot.com/antimemetics-division-hub") { url wikidotInfo { title rating voteCount tags createdAt children { url wikidotInfo { title tags rating createdAt } attributions {type user{name}} } } attributions {type user{name}} } }';
const q=modes[process.argv[2]] || process.argv[2]||'{ __type(name:"Page") { name fields { name type { kind name ofType {kind name ofType {kind name}} } } } }'
const r=await fetch('https://api.crom.avn.sh/graphql',{method:'POST',headers:{'content-type':'application/json','user-agent':'VocaflowCatalog/1.0 (metadata research)'},body:JSON.stringify({query:q})});
console.log(r.status,JSON.stringify(await r.json(),null,2));
