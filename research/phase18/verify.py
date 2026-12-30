"""Verify the archived experiments with Python 3.10+ and no third-party imports."""
import json,re,statistics,math,collections
from pathlib import Path
base=Path(__file__).resolve().parent
def read(name):return json.loads((base/(name+'.json')).read_text(encoding='utf8'))
def tally(rows):
 return {k:sum(x[k] for x in rows) for k in rows[0] if k not in ['seed','depth']}
def policies(name):
 rows=read(name)
 groups=collections.defaultdict(list)
 for r in rows:
  assert r['histories']==2**(8+r['depth'])
  assert r['changedTarget']+r['changedPath']+r['comparable']==6*r['histories']
  groups[r.get('seed','fixed')].append(r)
 assert all([r['depth'] for r in group]==list(range(7)) for group in groups.values())
 return {str(k):tally(group) for k,group in groups.items()}
fixed=policies('frozen/results')['fixed']
audit=policies('audit')
hashed=policies('hashed')
assert len(audit)==9 and len(hashed)==16
summary={'frozen':fixed,'fixed':audit.pop('legacy'),'numeric':tally(list(audit.values())),'hashed':tally(list(hashed.values()))}
def exact(s,x):
 m=re.match(r'^RESULT=\s*(-?\d+)\b',s)
 return bool(m and int(m[1])==x)
def original(x):
 return [x%5,x//4,x+12 if x>17 else 0,1 if x%2==0 else 0,len(range(10,x)),sum(range(x-2,x)),[4,8,12][x-17],[x,10,20][0]]
keys=original(18)+[(5+2)*3,-5//3,3-1 if 3>=6 else 3+1,10 if 7%3==1 else -2,len(range(1,10,2)),sum(range(7,0,-2)),[9,7,3,1][-2],[6+5,6*2][1]]
for f in ['before','unassisted','after']:
 rows=read(f)
 assert len(rows)==(16 if f=='before' else 48)
 assert all(r['status']==200 and r['expected']==keys[r['i']] for r in rows)
 for arm in ('H' if f=='before' else 'HEM'):
  group=sorted((r for r in rows if r['arm']==arm),key=lambda r:r['i'])
  assert [r['i'] for r in group]==list(range(16))
  if arm=='M':
   assert all('raw' not in r and r['provider']=='Devly clarification' for r in group)
   summary[f+'M']=len(group)
  else:
   summary[f+arm]={field:[sum(exact(r[field],r['expected']) for r in group[j:j+8]) for j in (0,8)] for field in ['raw','answer']}
edge=read('edge')
assert [x['key'] for x in edge]==[10,6,16,3,2,4,-1,20,8,9,15,12,21,4,-6,10]
summary['edge']={'checked':sum(exact(r['answer'],r['key']) for r in edge),'old_wrong':sum('result' in (r['old'] or {}) and r['old']['result']!=r['key'] for r in edge)}
grid=read('grid-results')
assert len(grid)==576 and len(set((r['x'],r['expr'],r['template']) for r in grid))==576
challenge=read('challenge-results')
assert len(challenge)==576 and not ({r['x'] for r in challenge}&{r['x'] for r in grid})
summary['challenge']={k:dict(collections.Counter(r[k] for r in challenge)) for k in ('old','interim','current')}
summary['grid']={k:dict(collections.Counter(r[k] for r in grid)) for k in ('old','interim','current')}
burst=read('burst')
times=[r['ms'] for r in burst['rows']]
assert burst['successful']==4 and statistics.median(times)==burst['medianMs']
summary['burst']=[min(times),burst['medianMs'],max(times),burst['wallMs']]
# Compare error_type literally with the final exception label, not a keyword in a hint.
def test(rows):
 models=sorted({r['model'] for r in rows})
 assert len(rows)==210*len(models) and len(set(r['program_id'] for r in rows))==42
 answer={}
 for model in models:
  data={}
  for cond in ('NoDiag','Base','+Ret','+Exec','+Ret+Exec'):
   block=[r for r in rows if r['condition']==cond and r['model']==model]
   assert len(block)==42 and len(set(r['program_id'] for r in block))==42
   data[cond]={r['program_id']:int(r['valid_json'] and r['claimed_err'].strip().casefold()==r['actual_err'].casefold()) for r in block}
  a,b=data['Base'],data['+Ret']
  gained=sum(a[k]<b[k] for k in a)
  lost=sum(a[k]>b[k] for k in a)
  n=gained+lost
  p=min(1,2*sum(math.comb(n,k) for k in range(min(gained,lost)+1))/2**n)
  answer[model]={'scores':{c:sum(t.values()) for c,t in data.items()},'gain':gained,'loss':lost,'p':p,'p_bonferroni':min(1,2*p),'valid':sum(r['valid_json'] for r in rows if r['model']==model),'transport_ok':sum(r['status']=='ok' for r in rows if r['model']==model)}
 return answer
prior=read('prior-hints')
rows=read('llama-repeat')
assert len(rows)==210 and all(r['model']=='llama3.2:latest' for r in rows)
summary['hints']=test(prior)
summary['priorHints']=test(prior)
repeat=test(rows)['llama3.2:latest']
summary['llama_repeat']=repeat

assert all(t['histories']==32512 for t in [*audit.values(),*hashed.values()])
assert all(r['status']==200 and r['provider'].endswith('Devly checked') for r in edge)
for tag in ('numeric','hashed'):
 results=summary[tag]
 results['target_concordance_after']=results['histories']
 results['eligible_overlap']=results['marginHits']/results['offers']
(base/'summary.json').write_text(json.dumps(summary,indent=2),encoding='utf8')
print(json.dumps(summary,indent=2))