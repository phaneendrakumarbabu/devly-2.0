import {z} from 'zod';
export const modeSchema=z.enum(['local','auto','cloud']);
export const turn=z.object({
  question:z.string().trim().min(1).max(900),
  answer:z.string().trim().min(1).max(2400),
  provider:z.string().max(120),
  sources:z.array(z.object({name:z.string().max(80),note:z.string().max(900)})).max(3),
  elapsed:z.number().nonnegative(),
});
export const lessonMemory=z.object({
  goal:z.string().max(180),
  review:z.array(z.string().max(50)).max(8),
  turns:z.array(turn).max(12),
});
export type Memory=z.infer<typeof lessonMemory>;
export const emptyMemory=():Memory=>({goal:'',review:[],turns:[]});
export const storageId=(id?:string)=>'devly.tutor.v1.'+(id?'user.'+id:'guest');
export function restore(raw:string|null):Memory|null{
  if(!raw)return null;
  try{return lessonMemory.parse(JSON.parse(raw));}catch{return null;}
}
export function context(memory:Memory){
  return {goal:memory.goal,review:memory.review,history:memory.turns.slice(-3).map(t=>({
    question:t.question.slice(0,300),answer:t.answer.slice(0,500),
  }))};
}
export const tutorRequest=z.object({
  question:turn.shape.question,
  mode:modeSchema.default('local'),
  goal:lessonMemory.shape.goal,review:lessonMemory.shape.review,
  history:z.array(z.object({question:z.string().max(300),answer:z.string().max(500)}).strict()).max(3)
}).strict();
