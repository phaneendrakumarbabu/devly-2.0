import {strict as assert} from 'node:assert';
import {resolveMath as updated} from '../../src/lib/server/expression-check';
import {resolveMath as interim} from './interim-check';
import {cases,input} from '../phase17/cases';
import {prompts} from './prompts';
let count=0;
function compare(q:string,h:{question:string}[]){
 assert.deepEqual(updated(q,h),interim(q,h),q);
 count++;
}
for(const i of cases.keys())for(const arm of ['H','E','M']){
 const t=input(i,arm);compare(t.question,t.history);
}
for(const [q,,prior] of prompts)compare(q,prior?[{question:prior}]:[]);
console.log(count,'conversation inputs unchanged by final grid extension');