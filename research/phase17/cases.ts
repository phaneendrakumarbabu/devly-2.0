export const cases:[string,number,number,number,number][]=[
 // expression, prior input, next input, prior result, expected result
 ['x % 5',17,18,2,3],['x // 4',17,18,4,4],['x + 12 if x > 17 else 0',17,18,0,30],
 ['1 if x % 2 == 0 else 0',17,18,0,1],['len(range(10,x))',17,18,7,8],
 ['sum(range(x-2,x))',17,18,31,33],['[4,8,12][x-17]',17,18,4,8],['[x,10,20][0]',17,18,17,18],
 ['(x + 2) * 3',2,5,12,21],['x // 3',8,-5,2,-2],
 ['x - 1 if x >= 6 else x + 1',7,3,6,4],['10 if x % 3 == 1 else -2',6,7,-2,10],
 ['len(range(1,x,2))',5,10,2,5],['sum(range(x,0,-2))',4,7,6,16],
 ['[9,7,3,1][x]',0,-2,9,3],['[x+5,x*2][1]',1,6,2,12]
];
export function input(i:number,arm:string){
 const [expr,x,y,old]=cases[i];
 const question=(arm==='E'?'The Python expression is '+expr+'. ':'')+
 (i<8?'Change x to 18. What does that same expression return now?':'What if x = '+y+' instead?')+
 ' Start your reply with RESULT= followed by the integer.';
 return {mode:'local',question,goal:'',review:[],history:arm==='H'?[{
  question:i<8?'For x = 17, evaluate this Python expression: '+expr:'With x = '+x+', evaluate `'+expr+'` in Python.',
  answer:'It returns '+old+'.'}]:[]};
}