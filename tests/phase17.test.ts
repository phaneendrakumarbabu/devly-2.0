import test from 'node:test';
import assert from 'node:assert/strict';
import {calculate,resolveMath} from '../src/lib/server/expression-check';
import {teach} from '../src/lib/server/tutor';
import {cases,input} from '../research/phase17/cases';

test('all probes resolve from explicit text and remembered questions',()=>{
 for(const [i,[expr,x,,old,expected]] of cases.entries()){
  assert.equal(calculate(expr,'x',x).result,old);
  for(const arm of ['H','M','E']){
   const data=input(i,arm);
   const r=resolveMath(data.question,data.history);
   assert.ok(r,expr+' '+arm);
   if(arm==='M')assert.ok(r.missing);
   else assert.equal(r.missing?undefined:r.result,expected,expr+' '+arm);
  }
 }
});
test('bounded Python subset handles signs, precedence and lazy branches',()=>{
 const calc=(s:string)=>calculate(s,'n',-5).result;
 assert.equal(calc('n % 3'),1);
 assert.equal(calc('7 % -3'),-2);
 assert.equal(calc('3 + 2 * n'),-7);
 assert.equal(calc('1 // 0 if n > 0 else 8'),8);
 assert.equal(calc('len(range(5,0))'),0);
 for(const s of ['sum(range(1001))','[3][9]','1//0','range(1,3,0)','2**9','call()','n.foo','1.5','2+','1;2','0'.repeat(200)])assert.throws(()=>calc(s));
 assert.equal(resolveMath('What if x = 3.5 instead?',[]),undefined);
});
test('wrong model answer is replaced and missing expression prompts clarification',async()=>{
 const mock=async()=>({text:'RESULT=9\nWrong answer?',provider:'mock',fallback:false});
 const r=await (await teach('check',input(4,'H'),mock)).json();
 assert.match(r.answer,/^RESULT=8\n/);
 assert.equal(r.sources[0].name,'Loops');
 assert.ok(!r.answer.includes('Wrong'));
 const m=await (await teach('clarify',input(4,'M'),async()=>{throw Error();})).json();
 assert.match(m.answer,/Which Python expression/);
});