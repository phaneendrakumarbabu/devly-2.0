import {writeFileSync} from 'node:fs';
import {resolveMath as previous} from './original-check';
import {resolveMath} from '../../src/lib/server/expression-check';
import {teach} from '../../src/lib/server/tutor';
import {prompts} from './prompts';
async function run(){
 const rows=[];
 for(const [i,[question,key,prior]] of prompts.entries()){
  const history=prior?[{question:prior,answer:'Try a different value.'}]:[];
  const old=previous(question,history);
  const current=resolveMath(question,history);
  const response=await teach('stress-'+i,{mode:'local',history,question,goal:'',review:[]});
  const t=await response.json();
  rows.push({i,key,prior,old:old??null,current:current??null,status:response.status,...t});
  writeFileSync('research/phase18/edge.json',JSON.stringify(rows,null,2));
  if(!response.ok||!t.answer.startsWith('RESULT='+key+'\n'))process.exitCode=1;
 }
}
run().catch(e=>{console.error(e);process.exitCode=1});