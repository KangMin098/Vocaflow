// output/codex-execution/sidebar/minimal-acceptance.test.cjs
'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const current=fs.readFileSync(path.join(__dirname,'source/collector.cjs'),'utf8').replace(/\r\n/g,'\n');
const originalPatch=fs.readFileSync(path.join(__dirname,'review-metadata.patch'),'utf8').replace(/\r\n/g,'\n');
const added=originalPatch.split('\n').filter(line=>line.startsWith('+')&&!line.startsWith('+++')).map(line=>line.slice(1)).join('\n');
const extract=(source,name)=>{const start=source.indexOf(`function ${name}(`);assert.ok(start>=0);return source.slice(start,source.indexOf('\n}',start)+2);};
const code=extract(current,'reviewMetadata');
assert.equal(code,extract(added,'reviewMetadata'),'Minimal reviewed parser must match current parser exactly');
const official=extract(fs.readFileSync('D:/workspace/Vocaflow-AI-Control/lib/tasks.mjs','utf8').replace(/\r\n/g,'\n'),'finalReviewJson');
const authority=vm.runInNewContext(`${official};finalReviewJson`);
let text;
const parser=vm.runInNewContext(`${code};reviewMetadata`,{path,fs:{statSync:()=>({isFile:()=>true,size:Buffer.byteLength(text)}),readFileSync:()=>text},BUDGET:{jsonBytes:2*1024*1024}});
const approved='```json\n{"task_id":"T-0001","commit":"'+ 'a'.repeat(40)+'","verdict":"APPROVE"}\n```';
const scenarios=[['final REQUEST_CHANGES','```json\n{"verdict":"REQUEST_CHANGES"}\n```','REQUEST_CHANGES'],['malformed final JSON','```json\n{broken}\n```',null],['unclosed final JSON','```json\n{"verdict":"REQUEST_CHANGES"}',null],['final array','```json\n[]\n```',null],['final scalar','```json\n"APPROVE"\n```',null],['missing final verdict','```json\n{}\n```',null]];
for(const [name,tail,expected]of scenarios)test(`minimal final-fence authority: APPROVE example followed by ${name}`,()=>{
 text=approved+'\n'+tail;
 let actual;try{actual=parser('review.md')?.verdict??null;}catch{actual=null;}
 assert.equal(actual,expected);assert.equal(authority(text)?.verdict??null,expected);assert.notEqual(actual,'APPROVE');
});
