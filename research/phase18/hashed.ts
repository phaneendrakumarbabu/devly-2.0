import {learnerSeedFromId,nextItem, diagnosticSize, type Attempt} from '../../src/lib/learning';
import {forecast} from '../../src/lib/forecast';
import {auditDepth,supportCheck} from '../../src/lib/support-check';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const results=[];
for(const seed of Array.from({length:16},(_,i)=>learnerSeedFromId('audit-'+i))){
 for(let depth=0;depth<=auditDepth;depth++){
  const rows=[];
  let changedPath=0,changedTarget=0,comparable=0,switches=0,noComparison=0,oldWrongTarget=0,oldRejected=0;
  const histories=2**(diagnosticSize+depth);
  for(let id=0;id<histories;id++){
   const h:Attempt[]=[];
   for(const bit of id.toString(2).padStart(diagnosticSize+depth,'0')){
    h.push({...nextItem(h,seed)!,correct:bit==='1',at:h.length});
   }
   const item=nextItem(h,seed)!;
   const old=nextItem(h)!;
   if(old.topic!==item.topic||old.item!==item.item)oldWrongTarget++;
   const prediction=forecast(h,undefined,seed).upcoming!;
   assert.ok(prediction.topic===item.topic&&prediction.item===item.item);
   const a=supportCheck(h,undefined,seed)!;
   assert.equal(a.probability,prediction.probability);
   assert.equal(a.changedPath+a.changedTarget+a.comparable,6);
   if(seed!==undefined&&depth>=4){
     const prefix:Attempt[]=[];
     for(const step of h){
       const q=nextItem(prefix)!;
       if(step.topic!==q.topic||step.item!==q.item){oldRejected++;break;}
       prefix.push(step);
     }
   }
   changedPath+=a.changedPath; changedTarget+=a.changedTarget;
   comparable+=a.comparable; switches+=a.switches;
   if(!a.comparable)noComparison++;
   rows.push({sensitive:a.switches>0,offer:!!a.offer,eligible:a.base!=='Guided',
    gap:a.probability-(a.base==='Challenge'?0.75:0.5)});
  }
  const eligible=rows.filter(r=>r.eligible).sort((a,b)=>a.gap-b.gap);
  const offers=eligible.filter(r=>r.offer).length;
  const boundary=eligible[offers-1]?.gap;
  const strict=eligible.filter(r=>r.gap<boundary), tied=eligible.filter(r=>r.gap===boundary);
  const marginHits=strict.filter(r=>r.offer).length+(offers-strict.length)*tied.filter(r=>r.offer).length/Math.max(1,tied.length);
  results.push({seed:seed??'legacy',depth,histories,changedPath,changedTarget,comparable,switches,noComparison,
    sensitive:rows.filter(r=>r.sensitive).length,eligible:eligible.length,offers,marginHits,randomHits:offers**2/eligible.length,
    oldWrongTarget,oldRejected});
 }
 console.log(seed??'legacy',results.length);
 writeFileSync('research/phase18/hashed.json',JSON.stringify(results,null,2));
}