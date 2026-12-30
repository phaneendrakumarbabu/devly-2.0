import {writeFileSync} from 'node:fs';
import {cases,input} from '../phase17/cases';
import {infer} from '../../src/ai/helpers/inference';
import {teach as before} from '../phase17/legacy';
import {teach as ablation} from '../phase17/ablation';
import {teach as after} from '../../src/lib/server/tutor';

async function run(){
 const legacy=process.argv.includes('--legacy');
 const unassisted=process.argv.includes('--unassisted');
 const path='research/phase18/'+(legacy?'before':unassisted?'unassisted':'after')+'.json';
 const rows=[];
 for(const [i,[expr,,, ,expected]] of cases.entries()){
  for(const arm of (legacy?['H']:i%2?['E','M','H']:['H','M','E'])){
   let raw:string|undefined;
   const res=await (legacy?before:unassisted?ablation:after)('test-'+i,input(i,arm),async(o,m)=>{
     const result=await infer(o,m);raw=result.text;return result;
   });
   const t=await res.json();
   const score=(s:string)=>Number(/^RESULT=\s*(-?\d+)\b/.exec(s)?.[1])===expected;
   rows.push({i,expr,expected,arm,status:res.status,raw,match:score(t.answer),...t});
   writeFileSync(path,JSON.stringify(rows,null,2));
   console.log(i,arm,res.status,rows.at(-1)?.match);
   if(!res.ok)process.exitCode=1;
  }
 }
}
run().catch(e=>{console.error(e);process.exitCode=1});