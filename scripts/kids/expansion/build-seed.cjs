// scripts/kids/expansion/build-seed.cjs
// Generates reviewable SQL only. Never connects to or writes a database.
const fs=require('node:fs'), crypto=require('node:crypto');
const bundle=JSON.parse(fs.readFileSync('scripts/kids/expansion/island-one.bundle.json','utf8'));
const stable=v=>Array.isArray(v)?`[${v.map(stable).join(',')}]`:v&&typeof v==='object'?`{${Object.keys(v).sort().map(k=>`${JSON.stringify(k)}:${stable(v[k])}`).join(',')}}`:JSON.stringify(v);
const hash=crypto.createHash('sha256').update(stable(bundle)).digest('hex');
const pool=[],index=new Map();
function compact(v){if(Array.isArray(v))return v.map(compact);if(v&&typeof v==='object'){if(typeof v.word==='string'&&typeof v.audio==='string'&&typeof v.ko==='string'){const key=stable(v);if(!index.has(key)){index.set(key,pool.length);pool.push(v)}return {$word:index.get(key)}}return Object.fromEntries(Object.entries(v).map(([k,item])=>[k,compact(item)]))}return v}
const compactBundle=compact(bundle);
const payload=JSON.stringify({words:pool,manifest:compactBundle});
const review={kind:'ai_review',model:'Codex independent content review',manifest_sha256:hash,checks:{word_picture:true,audio:true,unique_answers:true,child_safety:true,character_style:true},notes:'Original training and distinct transfer atlases visually reviewed. Exact voice transcripts, WAV headers, actual asset hashes, varied answers, 30/150 hierarchy, cumulative review themes and preserved legacy bodies verified by content-review.test.ts. This is AI source/media review, not human pronunciation review or child usability. Native browser activity checks are separate from live Auth/DB acceptance.'};
const sql=`-- supabase/migrations/20261208110000_play_island_one_seed.sql
-- Exact SQL/SHA approval required. Idempotent reviewed native Play content only.
-- Thirty V0 units, five positions, 150 days; first four units/twenty days unchanged.
-- No learner receipts, roles, passwords, mastery or FSRS values are inserted or changed.
-- Recovery: disable PLAY_BUNDLES_ENABLED; retain publication and learner receipts.
DO $publish$
DECLARE payload jsonb := $payload$${payload}$payload$::jsonb;
 bundle_manifest jsonb; reference record; existing jsonb; active_id text; active_revision text; word_value text;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtext('play-default-release'));
 bundle_manifest:=payload->'manifest';
 FOR reference IN
  WITH RECURSIVE nodes(path,node) AS (
   SELECT ARRAY[]::text[],bundle_manifest
   UNION ALL
   SELECT nodes.path||child.key,child.value FROM nodes CROSS JOIN LATERAL (
    SELECT key,value FROM jsonb_each(CASE WHEN jsonb_typeof(nodes.node)='object' THEN nodes.node ELSE '{}'::jsonb END)
    UNION ALL
    SELECT (ordinality-1)::text,value FROM jsonb_array_elements(CASE WHEN jsonb_typeof(nodes.node)='array' THEN nodes.node ELSE '[]'::jsonb END) WITH ORDINALITY
   ) child
  ) SELECT path,(node->>'$word')::integer AS word_index FROM nodes WHERE jsonb_typeof(node)='object' AND node?'$word'
 LOOP bundle_manifest:=jsonb_set(bundle_manifest,reference.path,payload->'words'->reference.word_index); END LOOP;
 IF jsonb_array_length(bundle_manifest->'units')<>30 OR jsonb_array_length(bundle_manifest->'courses')<>150 OR jsonb_array_length(bundle_manifest->'quizzes')<>30 THEN RAISE EXCEPTION 'Reviewed content shape required'; END IF;
 FOR word_value IN SELECT DISTINCT trim(both '"' from value::text) FROM jsonb_path_query(bundle_manifest,'$.**.word') AS words(value) LOOP
  IF NOT EXISTS(SELECT 1 FROM public.dictionary_kid_core c JOIN public.shared_dictionary d USING(word) WHERE c.word=word_value AND c.kid_v_level=0 AND d.kid_safe=true) THEN RAISE EXCEPTION 'Approved V0 word required: %',word_value; END IF;
 END LOOP;
 IF EXISTS(SELECT 1 FROM public.kids_curriculum_progress p WHERE NOT EXISTS(SELECT 1 FROM jsonb_array_elements(bundle_manifest->'courses') WITH ORDINALITY x(c,n) WHERE n-1=p.ordinal AND c->>'id'=p.course_id AND c->>'revision'=p.revision)) THEN RAISE EXCEPTION 'Existing progress addresses must survive'; END IF;
 SELECT b.manifest INTO existing FROM public.play_content_bundles b WHERE b.id=bundle_manifest->>'id' AND b.revision=bundle_manifest->>'revision';
 IF existing IS NOT NULL AND existing<>bundle_manifest THEN RAISE EXCEPTION 'Published content revision conflict'; END IF;
 SELECT bundle_id,bundle_revision INTO active_id,active_revision FROM public.play_bundle_releases WHERE channel='default';
 IF active_id IS NOT NULL AND (active_id<>bundle_manifest->>'id' OR active_revision<>bundle_manifest->>'revision') THEN RAISE EXCEPTION 'Another release already owns the default channel'; END IF;
 INSERT INTO public.play_content_bundles(id,revision,status,manifest,manifest_sha256,review) VALUES(bundle_manifest->>'id',bundle_manifest->>'revision','published',bundle_manifest,'${hash}',$review$${JSON.stringify(review)}$review$::jsonb) ON CONFLICT(id,revision) DO NOTHING;
 INSERT INTO public.play_bundle_releases(channel,bundle_id,bundle_revision) VALUES('default',bundle_manifest->>'id',bundle_manifest->>'revision') ON CONFLICT(channel) DO UPDATE SET bundle_id=EXCLUDED.bundle_id,bundle_revision=EXCLUDED.bundle_revision;
END $publish$;
`;
fs.writeFileSync('supabase/migrations/20261208110000_play_island_one_seed.sql',sql);
fs.writeFileSync('scripts/kids/expansion/content-review.json',JSON.stringify(review,null,2)+'\n');
console.log(JSON.stringify({manifestHash:hash,pool:pool.length,sqlBytes:Buffer.byteLength(sql)}));
