const {nextItem,topics}=require('../../src/lib/learning.ts');
const {supportCheck}=require('../../src/lib/support-check.ts');
const {bank}=require('../../src/lib/server/python-bank.ts');
const {randomInt}=require('node:crypto');
const day=86400000;
const limits=require('./thresholds.json');
const modes=['Guided','Standard','Challenge'];
const examples=[
 '14 // 3 gives four full groups. The remainder 14 % 3 is two.',
 'When x is 4, x >= 4 is true but x > 4 is false.',
 'range(1, 6, 2) visits 1, 3 and 5. Their sum is 9.',
 'For a = [3, 6, 9], a[0] is 3 and a[1:3] is [6, 9].'
];
// Rehearsal form only. Keep the eventual live test outside the public bank.
const transfer=[
 ['print(3 + 19 // 4)', ['5','7','8'],1],
 ['print((8 + 9) % 6)', ['5','2','3'],0],
 ['x = 7\nprint(x >= 7 and x < 9)', ['7','False','True'],2],
 ['x = 0\nprint(x < 0 or x > 1)', ['True','False','0'],1],
 ['n = 3\nfor i in range(1, 6, 2):\n    n += i\nprint(n)', ['9','12','15'],1],
 ['print(list(range(6, 0, -2)))',['[6, 4, 2]','[6, 4, 2, 0]','[4, 2]'],0],
 ['a = [4, 1, 9, 3]\nprint(a[-2] + a[0])',['7','5','13'],2],
 ['print([8, 6, 4, 2][1:-1])',['[6, 4]','[6, 4, 2]','[8, 6]'],0]
].map(([code,options,key])=>({code,options,key,prompt:'What does this print?'}));

function allocator(draw=randomInt){
  const pools=[[],[]];
  return score=>{
    const pool=pools[Number(score>=5)];
    if(!pool.length)pool.push('A','A','B','B','C','C');
    return pool.splice(draw(pool.length),1)[0];
  };
}
function plan(history,arm,tie){
  const a=supportCheck(history);
  if(!a || !['A','B','C'].includes(arm))throw Error('Invalid decision');
  const {cut,tie:chance}=limits[history.length-8];
  const gap=a.probability-(a.base==='Challenge' ? .75 : .5);
  const near=gap<cut || (gap===cut && tie<chance);
  const offer=arm==='C'?a.offer:arm==='B' && a.base!=='Guided' && near ?
    modes[modes.indexOf(a.base)-1]:null;
  return {base:a.base,offer};
}
function fresh(){
  return {stage:'information',history:[],events:[],follow:[],revision:0};
}
function question(s){
  if(s.stage==='follow')return transfer[s.follow.length];
  const n=nextItem(s.history);
  return bank[n.topic][n.item];
}
function windowAt(s,now){
  const age=now-s.finished;
  return age<6*day?'early':age>=9*day?'late':'open';
}
function step(state,action,now,assign,draw=()=>randomInt(1000000)/1000000){
  const s=structuredClone(state);
  s.revision++;
  if(action==='withdraw')return {...fresh(),stage:'withdrawn',revision:s.revision};
  if(s.stage==='information' && action==='simulate'){
    s.stage='baseline';s.started=now;return s;
  }
  if(s.stage==='wait' && action==='return' && windowAt(s,now)==='open'){
    s.stage='follow';return s;
  }
  if(s.stage==='survey' && /^(skip|[1-5])$/.test(action)){
    s.rating=action==='skip'?null:Number(action);s.stage='wait';return s;
  }
  if(s.stage==='plan' && modes.includes(action)){
    s.mode=action;s.stage=action==='Challenge'?'challenge':'practice';return s;
  }
  if(s.stage==='challenge' && action==='reveal'){s.stage='practice';return s;}
  if(s.stage==='feedback' && action==='next'){
    delete s.feedback;
    if(s.history.length===15){s.stage='survey';return s;}
    s.stage='plan';s.policy=plan(s.history,s.arm,draw());return s;
  }
  if(!['baseline','practice','follow'].includes(s.stage)||!/^answer[0-2]$/.test(action))throw Error('Invalid step');
  const q=question(s);
  const correct=Number(action.slice(-1))===q.key;
  if(s.stage==='follow'){
    if(windowAt(s,now)!=='open')throw Error('Window closed');
    s.follow.push(correct);
    if(s.follow.length===8)s.stage='complete';
    return s;
  }
  const item=nextItem(s.history);
  s.history.push({...item,correct,at:now});
  if(s.stage==='baseline' && s.history.length===8){
    s.baseline=s.history.filter(a=>a.correct).length;
    s.arm=assign(s.baseline);
    s.practiceStart=now;
    s.stage='plan';s.policy=plan(s.history,s.arm,draw());
  }else if(s.stage==='practice'){
    s.events.push({...s.policy,chosen:s.mode,accepted:!!s.policy.offer && s.mode===s.policy.offer});
    s.feedback=(correct?'Correct. ':'Review this step. ')+q.explanation;
    s.stage='feedback';
    if(s.events.length===7)s.finished=now;
  }
  return s;
}
module.exports={day,modes,topics,examples,transfer,allocator,plan,fresh,question,step,windowAt};