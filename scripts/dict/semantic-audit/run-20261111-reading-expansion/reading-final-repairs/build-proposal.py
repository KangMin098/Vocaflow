# scripts/dict/semantic-audit/run-20261111-reading-expansion/reading-final-repairs/build-proposal.py
# Offline only: builds guarded SQL from reviewed original snapshots and corrections.
import json,copy
from pathlib import Path
p=Path(__file__).parent
load=lambda n:json.loads((p/n).read_text(encoding='utf-8'))
def write(n,s):
 with (p/n).open('w',encoding='utf-8',newline='\n') as f:f.write(s)
def dump(n,v):write(n,json.dumps(v,ensure_ascii=False,indent=2)+'\n')
before={x['word']:x for x in load('before.json')}
patches=load('semantic-patches.json')
plan=[]
for patch in sorted(patches,key=lambda x:x['word']):
 row=before[patch['word']];e={'word':row['word'],'revision':row['updated_at'],'context':{},'old_values':{},'new_values':{}}
 for c in patch['changes']:
  col=c['column'];path=[str(v) for v in c['path']]
  assert col in ['meaning_ko','meanings_ko','senses','pos','primary_pos','example_en','example_ko','korean_learner_note']
  val=row[col]
  for key in path:val=val[int(key)] if isinstance(val,list) else val[key]
  assert val==c['from'],(row['word'],col,path)
  e['old_values'].setdefault(col,copy.deepcopy(row[col]));e['new_values'].setdefault(col,copy.deepcopy(row[col]))
  if not path:e['new_values'][col]=c['to']
  else:
   target=e['new_values'][col]
   for key in path[:-1]:target=target[int(key)] if isinstance(target,list) else target[key]
   key=path[-1];target[int(key) if isinstance(target,list) else key]=c['to']
 e['context']={k:row[k] for k in ['meaning_ko','meanings_ko','senses','pos','primary_pos','example_en','example_ko'] if k not in e['old_values']}
 plan.append(e)
dump('changes.json',plan)
mapping=[]
for patch in patches:
 for c in patch['changes']:
  col=c['column'];path=[str(v) for v in c['path']];target=None
  if col=='meaning_ko' or (col in ['meanings_ko','senses'] and path[-1:] in [['meaning'],['sense_ko']]):target='meaning_ko'
  if col=='example_en' or (col=='meanings_ko' and path[-1:]==['example']):target='example_en'
  if col in ['pos','primary_pos'] or (col in ['meanings_ko','senses'] and path[-1:]==['pos']):target='part_of_speech'
  if not target:continue
  item={'word':patch['word'],'column':target,'from_value':c['from'],'to_value':c['to']}
  old=next((m for m in mapping if m['word']==item['word'] and m['column']==target and m['from_value']==c['from']),None)
  assert old is None or old['to_value']==c['to']
  if old is None:mapping.append(item)
dump('propagation-mappings.json',mapping)
manual={x['before']['id']:x for x in load('propagation-candidates.json')['candidates']}
exclusions={x['id'] for x in load('propagation-exclusions.json')}
allrows={x['id']:x for x in load('propagation-before-all.json')}
allrows.update({x['id']:x for x in load('propagation-extra.json')})
dump('propagation-before-all.json',[allrows[k] for k in sorted(allrows)])
copies=[]
for row in allrows.values():
 if row['id'] in exclusions:continue
 e={'id':row['id'],'set_id':row['set_id'],'word':row['word'],'context':{},'old_values':{},'new_values':{}}
 changes=[]
 for m in mapping:
  if row['word'].lower().strip()==m['word'] and row[m['column']]==m['from_value']:
   changes.append({'column':m['column'],'from':m['from_value'],'to':m['to_value']})
 if row['id'] in manual:
  overrides=manual[row['id']]['changes'];columns={c['column'] for c in overrides}
  changes=overrides # Every final copy field requires its explicit context review
 if not changes:continue
 for c in changes:
  col=c['column'];assert col in ['meaning_ko','example_en','part_of_speech']
  assert row[col]==c['from'],(row['id'],col)
  assert col not in e['new_values'] or e['new_values'][col]==c['to']
  e['old_values'][col]=c['from'];e['new_values'][col]=c['to']
 e['context']={k:row[k] for k in ['word','set_id','lemma','meaning_ko','example_en','part_of_speech','definitions_ko_full','source_sentence'] if k not in e['old_values']}
 copies.append(e)
copies.sort(key=lambda x:x['id'])
dump('propagation-changes.json',copies)
q=lambda s:"'"+s.replace("'","''")+"'"
compact=lambda x:json.dumps(x,ensure_ascii=False,separators=(',',':'))
N=len(plan);C=len(copies)
rows_delimiter='$rows$'
copies_delimiter='$copies$'
for rollback in [False,True]:
 aim='old_values' if rollback else 'new_values';guard='new_values' if rollback else 'old_values'
 label='dict-reading-final-repairs-20261111'+('-rollback' if rollback else '')
 name='rollback.sql' if rollback else 'apply.sql'
 sets=[]
 for col in ['meaning_ko','pos','primary_pos','example_en','example_ko','korean_learner_note']:
  if any(col in e[aim] for e in plan):sets.append(f"    {col}=CASE WHEN p.{aim} ? '{col}' THEN p.{aim}->>'{col}' ELSE d.{col} END")
 for col in ['meanings_ko','senses']:
  cases=[]
  for patch in patches:
   changes=[c for c in patch['changes'] if c['column']==col]
   if not changes:continue
   expr='d.'+col
   for c in changes:
    path=[str(v) for v in c['path']];assert path
    expr=f"jsonb_set({expr},{q('{'+','.join(path)+'}')},to_jsonb({q(c['from' if rollback else 'to'])}::text),false)"
   cases.append(f"WHEN {q(patch['word'])} THEN {expr}")
  if cases:sets.append('    '+col+'=CASE d.word '+' '.join(cases)+' ELSE d.'+col+' END')
 copysets=[f"    {col}=CASE WHEN p.{aim} ? '{col}' THEN p.{aim}->>'{col}' ELSE w.{col} END" for col in ['meaning_ko','example_en','part_of_speech'] if any(col in e[aim] for e in copies)]
 sql=f'''-- scripts/dict/semantic-audit/run-20261111-reading-expansion/reading-final-repairs/{name}
-- Scope: {N} dictionary rows and {C} exact-copy public shared_words rows.
-- No inserts, deletes, DDL, publication changes or personal vocabulary updates.
-- Source-context CAS permits unrelated enrichment while rejecting changed meanings/examples/POS.
-- Excluded copy rows: {len(exclusions)}. Original source_sentence is preserved.
-- Execute three sections separately so checkpoint timestamps differ.
SELECT public.record_db_health_checkpoint({q(label)},'before',{q(str(N)+' dictionary semantic repairs and '+str(C)+' reviewed public copies')});
-- transaction-boundary
DO $semantic$
DECLARE
  payload jsonb := {rows_delimiter}{compact(plan)}{rows_delimiter}::jsonb;
  copy_payload jsonb := {copies_delimiter}{compact(copies)}{copies_delimiter}::jsonb;
  matched integer;
  touched integer;
BEGIN
  PERFORM set_config('lock_timeout','5s',true);
  PERFORM 1 FROM public.shared_word_sets s WHERE s.id IN (SELECT DISTINCT p.set_id FROM jsonb_to_recordset(copy_payload) AS p(set_id uuid)) ORDER BY s.id FOR SHARE OF s;
  PERFORM 1 FROM public.shared_dictionary d JOIN jsonb_to_recordset(payload) AS p(word text) ON d.word=p.word ORDER BY d.word FOR UPDATE OF d;
  PERFORM 1 FROM public.shared_words w JOIN jsonb_to_recordset(copy_payload) AS p(id uuid) ON w.id=p.id ORDER BY w.id FOR UPDATE OF w;
  SELECT count(*) INTO matched FROM public.shared_dictionary d JOIN jsonb_to_recordset(payload) AS p(word text,context jsonb,old_values jsonb,new_values jsonb) ON d.word=p.word
  WHERE d.archived IS NOT TRUE
    AND NOT EXISTS (SELECT 1 FROM jsonb_each(p.context) e WHERE (to_jsonb(d)->e.key) IS DISTINCT FROM e.value)
    AND NOT EXISTS (SELECT 1 FROM jsonb_each(p.{guard}) e WHERE (to_jsonb(d)->e.key) IS DISTINCT FROM e.value);
  IF matched <> {N} THEN RAISE EXCEPTION 'Dictionary batch drift: expected {N}, found %',matched; END IF;
  SELECT count(*) INTO matched FROM public.shared_words w JOIN jsonb_to_recordset(copy_payload) AS p(id uuid,set_id uuid,context jsonb,old_values jsonb,new_values jsonb) ON w.id=p.id AND w.set_id=p.set_id
  WHERE EXISTS (SELECT 1 FROM public.shared_word_sets s WHERE s.id=w.set_id AND s.is_published)
    AND NOT EXISTS (SELECT 1 FROM jsonb_each(p.context) e WHERE (to_jsonb(w)->e.key) IS DISTINCT FROM e.value)
    AND NOT EXISTS (SELECT 1 FROM jsonb_each(p.{guard}) e WHERE (to_jsonb(w)->e.key) IS DISTINCT FROM e.value);
  IF matched <> {C} THEN RAISE EXCEPTION 'Copy batch drift: expected {C}, found %',matched; END IF;
  UPDATE public.shared_dictionary d SET
'''+',\n'.join(sets)+f'''
  FROM jsonb_to_recordset(payload) AS p(word text,old_values jsonb,new_values jsonb) WHERE d.word=p.word;
  GET DIAGNOSTICS touched = ROW_COUNT;
  IF touched <> {N} THEN RAISE EXCEPTION 'Dictionary batch row count mismatch: %',touched; END IF;
  UPDATE public.shared_words w SET
'''+',\n'.join(copysets)+f'''
  FROM jsonb_to_recordset(copy_payload) AS p(id uuid,old_values jsonb,new_values jsonb) WHERE w.id=p.id;
  GET DIAGNOSTICS touched = ROW_COUNT;
  IF touched <> {C} THEN RAISE EXCEPTION 'Copy batch row count mismatch: %',touched; END IF;
END;
$semantic$;
-- transaction-boundary
SELECT public.record_db_health_checkpoint({q(label)},'after',{q(str(N)+' dictionary rows and '+str(C)+' public copies updated; verify expected values')});
SELECT status,count(*) FROM public.db_health_checkpoint_diff({q(label)}) GROUP BY status ORDER BY status;
'''
 write(name,sql)
print(json.dumps({'dictionary_rows':N,'paths':sum(len(x['changes']) for x in patches),'copy_rows':C,'copy_fields':sum(len(x['new_values']) for x in copies),'excluded_copy_rows':len(exclusions)}))

