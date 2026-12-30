import { createHash } from 'node:crypto';

export class Busy extends Error {}
type Job<T> = {start:()=>void; reject:()=>void; timer: ReturnType<typeof setTimeout>};
export class Pool<T> {
  private active=0;
  private queue: Job<T>[]=[];
  constructor(private max:number, private capacity=6, private waitMs=12000){}
  run(work:()=>Promise<T>): Promise<T> {
    return new Promise((resolve,reject)=>{
      const start=()=>{
        this.active++;
        Promise.resolve().then(work).then(resolve,reject).finally(()=>{
          this.active--;
          const next=this.queue.shift();
          if(next){clearTimeout(next.timer);next.start();}
        });
      };
      if(this.active<this.max) return start();
      if(this.queue.length>=this.capacity) return reject(new Busy());
      const job:Job<T>={start,reject:()=>reject(new Busy()),timer:setTimeout(()=>{
        this.queue=this.queue.filter(q=>q!==job);
        job.reject();
      },this.waitMs)};
      this.queue.push(job);
    });
  }
}

export class RequestGate<T> {
  private hits=new Map<string,{reset:number;count:number}>();
  private cache=new Map<string,{until:number;value:T}>();
  private running=new Map<string,Promise<T>>();
  constructor(private limit=10,private ttl=120000,private capacity=96){}
  async run(user:string,input:string,work:()=>Promise<T>,now=Date.now()){
    const hash=(x:string)=>createHash('sha256').update(x).digest('hex');
    const identity=hash(user);
    for(const [k,v] of this.hits)if(v.reset<=now)this.hits.delete(k);
    const window=this.hits.get(identity)??{reset:now+60000,count:0};
    if(++window.count>this.limit || (!this.hits.has(identity)&&this.hits.size>=5000))throw new Busy();
    this.hits.set(identity,window);
    const key=hash(identity+input);
    for(const [k,v] of this.cache)if(v.until<=now)this.cache.delete(k);
    const found=this.cache.get(key);
    if(found)return {value:found.value,via:'cache'};
    const shared=this.running.get(key);
    if(shared)return {value:await shared,via:'shared'};
    const job=Promise.resolve().then(work);
    this.running.set(key,job);
    try{
      const value=await job;
      if(this.ttl<=0)return {value,via:'generated'};
      if(this.cache.size>=this.capacity)this.cache.delete(this.cache.keys().next().value!);
      this.cache.set(key,{value,until:now+this.ttl});
      const timer=setTimeout(()=>{if(this.cache.get(key)?.value===value)this.cache.delete(key);},this.ttl);
      timer.unref?.();
      return {value,via:'generated'};
    }finally{this.running.delete(key);}
  }
}
