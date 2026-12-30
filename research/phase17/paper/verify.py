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

def original(x):
 return [x%5,x//4,x+12 if x>17 else 0,1 if x%2==0 else 0,len(range(10,x)),sum(range(x-2,x)),[4,8,12][x-17],[x,10,20][0]]
def additional(values):
 a,b,c,d,e,f,g,h=values
 return [(a+2)*3,b//3,c-1 if c>=6 else c+1,10 if d%3==1 else -2,len(range(1,e,2)),sum(range(f,0,-2)),[9,7,3,1][g],[h+5,h*2][1]]
keys=original(18)+additional([5,-5,3,7,10,7,-2,6])
assert original(17)+additional([2,8,7,6,5,4,0,1])==[2,4,0,0,7,31,4,17,12,2,6,-2,2,6,9,2]
def exact(s,i):
 m=re.match(r'^RESULT=\s*(-?\d+)\b',s)
 return bool(m and int(m[1])==keys[i])
for name in ['before','unassisted','after']:
 rows=load('phase17/'+name)
 assert len(rows)==(16 if name=='before' else 48)
 assert all(row['status']==200 and row['expected']==keys[row['i']] for row in rows)
 for arm in ('H' if name=='before' else 'HEM'):
  items=sorted([row for row in rows if row['arm']==arm],key=lambda a:a['i'])
  assert [a['i'] for a in items]==list(range(16))
  if arm=='M':
   assert all('raw' not in a and a['answer'].startswith('Which Python expression') for a in items)
   print(name,'clarifications',len(items));continue
  for field in ('raw','answer'):
   matches=[exact(a[field],a['i']) for a in items]
   print(name,arm,field,sum(matches[:8]),sum(matches[8:]),'out of 8 each')
   if name!='before' and field=='answer':assert all(matches)
for file in ('phase16/baseline','phase16/repeat','phase17/burst'):
 t=load(file)
 assert len(t['rows'])==4 and all(x['ok'] for x in t['rows'])
 ms=[x['ms'] for x in t['rows']]
 assert max(ms)==t['maxMs'] and statistics.median(ms)==t['medianMs']
 print(file,'median, max, elapsed (ms)',statistics.median(ms),max(ms),t['wallMs'])
