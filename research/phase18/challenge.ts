import {readFileSync,writeFileSync} from 'node:fs';
import {resolveMath as old} from './original-check';
import {resolveMath as interim} from './interim-check';
import {resolveMath as current} from '../../src/lib/server/expression-check';
type Row={question:string;prior:string|null;key:number;template:number;x:number;expr:string};
const rows:Row[]=JSON.parse(readFileSync('research/phase18/challenge.json','utf8'));
const scores=rows.map(({question,prior,key,template,x,expr})=>{
 const check=(f:typeof current)=>{
  const r=f(question,prior?[{question:prior}]:[]);
  if(!r)return 'general';
  if(r.missing)return 'clarify';
  return r.result===key&&r.x===x&&r.expr===expr?'exact':'wrong';
 };
 return {template,x,expr,key,old:check(old),interim:check(interim),current:check(current)};
});
writeFileSync('research/phase18/challenge-results.json',JSON.stringify(scores,null,2));
for(const key of ['old','interim','current'] as const){
 console.log(key,Array.from({length:8},(_,i)=>{
  const set=scores.filter(s=>s.template===i+1);
  return ['exact','wrong','general','clarify'].map(label=>set.filter(r=>r[key]===label).length);
 }));
}