const {test}=require('node:test');
const assert=require('node:assert/strict');
const {day,fresh,allocator,step,question,plan,transfer}=require('./engine.cjs');
const {createLab}=require('./lab.cjs');
const {bank}=require('../../src/lib/server/python-bank.ts');
function baseline(arm){
 let s=step(fresh(),'simulate',0);
 for(let i=0;i<8;i++){
  const a=(question(s).key+Number(i>=4))%3;
  s=step(s,'answer'+a,i,()=>arm,()=>0);
 }
 return s;
}
test('both baseline strata balance each full block independently',()=>{
 const draw=allocator();
 for(let block=0;block<10;block++){
  const low=[],high=[];
  for(let j=0;j<6;j++){low.push(draw(4));high.push(draw(5));}
  for(const pool of [low,high])assert.equal(pool.sort().join(''),'AABBCC');
 }
});
test('no assignment before diagnostic completion and no early quiz',()=>{
 const s=step(fresh(),'simulate',0);
 assert.equal(s.arm,undefined);
 assert.throws(()=>step(s,'return',0));
 assert.throws(()=>step(s,'answer3',0));
});
test('same forecast, no invitation under A, optional help under B and C',()=>{
 for(const arm of ['A','B','C']){
  const s=baseline(arm);
  assert.equal(s.baseline,4);
  assert.equal(s.policy.base,'Standard');
  assert.equal(s.policy.offer,arm==='A'?null:'Guided');
  assert.equal(step(s,'Challenge',10).stage,'challenge');
  assert.equal(step(s,'withdraw',11).history.length,0);
 }
});
test('threshold and replay produce distinct policies on identical paths',()=>{
 const {nextItem}=require('../../src/lib/learning.ts');
 for(let i=0;i<1024;i++){
  const h=[];
  for(const b of i.toString(2).padStart(10,'0'))h.push({...nextItem(h),correct:b==='1',at:h.length});
  if(plan(h,'B',0).offer!==plan(h,'C',0).offer)return;
 }
 assert.fail('conditions identical');
});
test('three arms, seven decisions, optional survey, delayed window, withdrawal',()=>{
 for(const arm of ['A','B','C']){
  let s=baseline(arm);
  for(let i=0;i<7;i++){
   s=step(s,i===0?'Challenge':'Guided',20+i);
   if(i===0)s=step(s,'reveal',20);
   s=step(s,'answer'+question(s).key,20+i);
   s=step(s,'next',20+i);
  }
  assert.equal(s.events.length,7);
  assert.equal(s.stage,'survey');
  s=step(s,'skip',28);
  assert.equal(s.rating,null);
  assert.throws(()=>step(s,'return',s.finished+6*day-1));
  assert.throws(()=>step(s,'return',s.finished+9*day));
  s=step(s,'return',s.finished+6*day);
  assert.throws(()=>step(s,'answer0',s.finished+9*day));
  for(let i=0;i<8;i++)s=step(s,'answer'+question(s).key,s.finished+7*day);
  assert.equal(s.stage,'complete');
  assert.equal(s.follow.filter(Boolean).length,8);
  assert.throws(()=>step(s,'answer0',s.finished+7*day));
  const gone=step(s,'withdraw',s.finished+7*day);
  assert.deepEqual(gone.follow,[]);
  assert.equal(gone.arm,undefined);
  assert.deepEqual(gone.events,[]);
 }
});
test('no delayed item duplicates an existing question',()=>{
 assert.equal(new Set(transfer.map(q=>q.code)).size,8);
 for(const q of transfer)assert.ok(!bank.flat().some(x=>x.code===q.code));
});
test('local staff interface renders a complete rehearsal and rejects stale submissions',async t=>{
 const server=createLab();
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 t.after(()=>server.close());
 const url='http://127.0.0.1:'+server.address().port;
 const get=async()=>await (await fetch(url)).text();
 const send=(page,action)=>fetch(url,{method:'POST',headers:{Origin:url},redirect:'manual',
  body:new URLSearchParams({token:page.match(/name="token" value="([^"]+)/)[1],action})});
 const start=await get();
 assert.match(start,/ENROLLMENT CLOSED/);
 assert.equal((await send(start,'simulate')).status,303);
 assert.equal((await send(start,'simulate')).status,409);
 for(const action of [...Array(8).fill('answer0'),...Array(7).fill(['Standard','answer1','next']).flat(),'4','advance',...Array(8).fill('answer0')]){
  const p=await get();
  assert.ok(p.includes('value="'+action+'"'),action);
  assert.equal((await send(p,action)).status,303);
 }
 assert.match(await get(),/Rehearsal complete/);
 assert.equal((await send(await get(),'withdraw')).status,303);
 assert.match(await get(),/discarded/);
});