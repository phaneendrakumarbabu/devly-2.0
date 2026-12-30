const {nextItem}=require('../../src/lib/learning.ts');
const {supportCheck}=require('../../src/lib/support-check.ts');
const cutoffs=[];
for(let k=0;k<=6;k++){
 const gaps=[];
 let count=0;
 for(let i=0;i<2**(8+k);i++){
  const h=[];
  for(const b of i.toString(2).padStart(8+k,'0'))h.push({...nextItem(h),correct:b==='1',at:h.length});
  const a=supportCheck(h);
  if(a.offer)count++;
  if(a.base!=='Guided')gaps.push(a.probability-(a.base==='Challenge'?.75:.5));
 }
 gaps.sort((a,b)=>a-b);
 const cut=gaps[count-1];
 const below=gaps.filter(x=>x<cut).length;
 const equal=gaps.filter(x=>x===cut).length;
 cutoffs.push({cut, tie:(count-below)/equal});
}
console.log(JSON.stringify(cutoffs));