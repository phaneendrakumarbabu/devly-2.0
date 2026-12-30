from pathlib import Path
import json,zipfile,hashlib
p=Path('research/phase18')
out=p/'paper'
raw=p/'hints/results/raw_results.jsonl'
assert len(json.loads((p/'llama-repeat.json').read_text()))==210
with zipfile.ZipFile('research/phase17/paper/Devly-Supplement.zip') as old:
 pkg=json.loads(old.read('package.json'))
 files=[x for x in old.namelist() if x.startswith('src/') and Path(x).exists()]
pkg['name']='devly-phase18-reproduction'
pkg['scripts']={
 'policy':'tsx research/phase18/frozen/research/stability/audit.ts && tsx research/phase18/audit.ts && tsx research/phase18/hashed.ts',
 'resolver':'python research/phase18/grid.py && python research/phase18/challenge.py && tsx research/phase18/grid.ts && tsx research/phase18/challenge.ts && tsx research/phase18/equivalence.ts',
 
 'burst':'tsx research/phase18/burst.ts',
 'research:accuracy18':json.loads(Path('package.json').read_text())['scripts']['research:accuracy18']
}
files+=['src/lib/server/admin-config.ts','src/lib/server/hybrid-mentor.ts','research/phase17/ablation.ts','research/phase17/legacy.ts','research/phase17/cases.ts']
files+=[f.as_posix() for f in p.rglob('*') if f.is_file() and 'paper' not in f.parts and f.suffix in ('.json','.jsonl','.ts','.py') and f.name not in ['analyze_results.py','guard.ts','grid-interim.json']]
files+=['research/phase18/live-check.log','research/phase18/db.log','research/phase18/final-tests.log']
files=sorted(set(files)-{raw.as_posix()})
with zipfile.ZipFile(out/'Devly-Supplement.zip','w',zipfile.ZIP_DEFLATED) as z:
 z.writestr('package.json',json.dumps(pkg,indent=2))
 z.write(out/'README.md','README.md')
 for f in files:
  assert 'node_modules' not in f and '.env' not in f
  z.write(f)
 z.writestr('SHA256SUMS.txt',''.join(hashlib.sha256(Path(f).read_bytes()).hexdigest()+'  '+f+'\n' for f in files))
with zipfile.ZipFile(out/'Devly-Supplement.zip') as z:
 assert z.testzip() is None
 names=set(z.namelist())
 import re,posixpath
 for f in names:
  if f.endswith('.ts'):
   for dep in re.findall(r"""from\s+['"](\.[^'"]+)""",z.read(f).decode('utf8')):
    target=posixpath.normpath(posixpath.join(posixpath.dirname(f),dep))+'.ts'
    assert target in names,(f,target)
print(len(files),'research files with complete relative imports')
