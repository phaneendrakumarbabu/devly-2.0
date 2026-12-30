// Replay real production code on model-authored advice and an observed diagnostic.
// Unlike the Python study proxy this does not read the model's error_type label.
import {readFileSync,writeFileSync} from 'node:fs';
import {verifyHintAgainstDiagnostic} from '../../src/lib/server/hybrid-mentor';
import {adviceSchema} from '../../src/lib/mentor';
import assert from 'node:assert/strict';
const root='research/phase18/';
type Sample={blind_id:string;program_id:string;diagnostic:string;model:string;condition:string;hint_1:string;hint_2:string;hint_3:string;alternative:string;test:string;guard_triggered:number};
const rows:Sample[]=readFileSync(root+'hints/results/raw_results.jsonl','utf8').trim().split(/\r?\n/).map(l=>JSON.parse(l));
assert.equal(rows.length,420);
const observed=new Map(rows.filter(r=>r.condition==='Base').map(r=>[r.model+'/'+r.program_id,r.diagnostic]));
const output=rows.map(r=>{
 const diagnostic=observed.get(r.model+'/'+r.program_id)!;
 const a=adviceSchema.safeParse({hints:[r.hint_1,r.hint_2,r.hint_3],alternative:r.alternative,test:r.test});
 const support=a.success?verifyHintAgainstDiagnostic(diagnostic,a.data):null;
 return {id:r.blind_id,model:r.model,condition:r.condition,program:r.program_id,proxy:Boolean(r.guard_triggered),
  action:support?(support.verified?'kept':'replaced'):'invalid'};
});
writeFileSync(root+'guard.json',JSON.stringify(output,null,2));
for(const name of new Set(output.map(r=>r.model))){
 const s=output.filter(r=>r.model===name);
 console.log(name,s.length,s.filter(r=>r.action==='replaced').length,s.filter(r=>r.action==='invalid').length,
  s.filter(r=>r.action!=='invalid'&&r.proxy!==(r.action==='replaced')).length);
}