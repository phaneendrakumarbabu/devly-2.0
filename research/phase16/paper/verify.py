from pathlib import Path
import json,statistics,re
def load(name):
 return json.loads(Path("research/"+name+".json").read_text(encoding="utf8"))
r=load("stability/results")
def total(k):return sum(x[k] for x in r)
assert len(r)==7 and total("histories")==32512
assert total("changedPath")+total("changedTarget")+total("comparable")==195072
for a,b in [('sensitive','histories'),('offers','histories'),('marginHits','offers'),('switches','comparable')]:
 print(a, total(a),b,total(b),'pooled %.2f%%, equal depth %.2f%%'%(100*total(a)/total(b),100*statistics.mean(x[a]/x[b] for x in r)))
def keys(x):
 return [x%5,x//4,x+12 if x>17 else 0,1 if x%2==0 else 0,len(range(10,x)),sum(range(x-2,x)),[4,8,12][x-17],[x,10,20][0]]
A=load('phase16/context-results')
for tag,group in [('history',[a for a in A if a['keep']]),('missing',[a for a in A if not a['keep']]),('explicit',load('phase16/explicit-results'))]:
 assert len(group)==8
 hits=0
 for x,key in zip(group,keys(18)):
  assert x['status']==200 and x['expected']==key and x['sources']==A[0]['sources']
  m=re.match(r'^RESULT=\s*(-?\d+)\b',x['answer'])
  valid=bool(m and int(m[1])==key)
  assert valid==x['correct']
  hits+=valid
 print(tag,hits,'of 8')
for file in ('baseline','repeat'):
 t=load('phase16/'+file)
 assert len(t['rows'])==4 and all(x['ok'] for x in t['rows'])
 ms=[x['ms'] for x in t['rows']]
 assert max(ms)==t['maxMs'] and statistics.median(ms)==t['medianMs']
 print(file,'median, max, elapsed (ms)',statistics.median(ms),max(ms),t['wallMs'])
