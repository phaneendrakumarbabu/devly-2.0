import {writeFileSync} from 'node:fs';
import {teach} from '../phase17/legacy';
import {infer} from '../../src/ai/helpers/inference';
const cases = [
 ['x % 5',2,3],['x // 4',4,4],['x + 12 if x > 17 else 0',0,30],
 ['1 if x % 2 == 0 else 0',0,1],['len(range(10,x))',7,8],
 ['sum(range(x-2,x))',31,33],['[4,8,12][x-17]',4,8],['[x,10,20][0]',17,18]
] as const;
async function main(){
 const rows=[];
 for(const [i,[expr,old,expected]] of cases.entries()){
   for(const keep of [false]){
    const question='Change x to 18. What does that same expression return now? Start your reply with RESULT= followed by the integer.';
    const history=[{question:'For x = 17, evaluate this Python expression: '+expr,answer:'It returns '+old+'.'}];
    // Hold retrieval constant. Remove history only after the real prompt is built.
    const response=await teach('probe-'+i,{mode:'local',history,question,goal:'',review:[]},async(o,m)=>{
      const body=JSON.parse(o.prompt);
      body.history=[];
      body.question='The Python expression is '+expr+'. '+question;
      return infer({...o,prompt:JSON.stringify(body)},m);
    });
    const t=await response.json();
    const match=/^RESULT=\s*(-?\d+)\b/.exec(t.answer??'');
    rows.push({expr,expected,keep,status:response.status,correct:!!match&&Number(match[1])===expected,...t});
    writeFileSync('research/phase16/explicit-results.json',JSON.stringify(rows,null,2));
    console.log(i,keep,response.status,rows.at(-1)?.correct);
   }
 }
}
main().catch(e=>{console.error(e);process.exitCode=1});