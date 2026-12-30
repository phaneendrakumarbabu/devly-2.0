"""Build a self-contained offline report from aggregate synthetic results."""
import json


def render(directory, meta, metrics, contrasts):
    payload = json.dumps([meta,metrics,contrasts],allow_nan=False)
    page = """<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Devly | Forecast research</title>
<style>
*{box-sizing:border-box}body{font:16px/1.5 system-ui;margin:0;color:#173040;background:#f5f7f7}
header{background:#112f3c;color:white;padding:36px 6vw}main{max-width:1180px;margin:auto;padding:24px}
h1,h2,p{margin:0 0 12px}h1{font-size:clamp(28px,4vw,48px);letter-spacing:-.04em}
small{color:#88e4cc;font-weight:bold;letter-spacing:.1em}section{overflow:auto;margin-bottom:26px}
table{border-collapse:collapse;width:100%;background:white;font-size:15px;font-variant-numeric:tabular-nums}
th,td{text-align:right;padding:10px 14px;border-bottom:1px solid #dce6e8;white-space:nowrap}
th:first-child,td:first-child{text-align:left}th{background:#e0edeb}select{font:inherit;padding:5px}
tr:hover{background:#e9f7f3}#note{border-left:4px solid #008477;padding:8px 16px;margin-bottom:20px}
</style><header><small>DEVLY &nbsp; / &nbsp; SYNTHETIC STUDY</small>
<h1>Predicting the next Python answer</h1><div id="summary"></div></header><main>
<h2>Forecast quality</h2><p>Lower Brier scores indicate smaller probability errors. Higher average precision (AP) means better ranking of mistakes. Accuracy uses a fixed 50% cutoff.</p>
<p><label>Sort by <select id="sort"><option value="brier">Lowest Brier score</option><option value="mistake_ap">Highest mistake AP</option><option value="recall">Highest mistake recall</option></select></label></p>
<section id="ranking"></section>
<h2>The cost of offering hints</h2><p>Each model uses the cutoff that maximised mistake F1 on validation learners. An alert means predicted success is below that cutoff.</p>
<p><label>Model <select id="model"></select></label></p><p id="note"></p>
<h2>Do extra features help?</h2><p>Differences subtract the reference Brier score. Negative values favour the first model. Intervals resample whole test learners 2,000 times.</p>
<section id="comparisons"></section>
<p>These exploratory results describe one simulator. They cannot establish a benefit to students. The live learning path remains unchanged.</p>
</main><script>
const [m,rows,checks]=DATA;
const el=id=>document.getElementById(id), pct=v=>(100*v).toFixed(1)+'%';
el('summary').textContent=m.learners.join(' / ')+' training, validation and test learners • '+m.forecasts[2]+' test predictions • '+m.test_mistakes+' mistakes';
function table(id,headers,values){
 const t=document.createElement('table');
 for(const [i,line] of [headers,...values].entries()){
  const tr=t.insertRow();
  for(const v of line){const td=document.createElement(i?'td':'th');td.textContent=v;tr.append(td)}
 }
 el(id).replaceChildren(t);
}
function rank(){
 const k=el('sort').value;
 table('ranking',['Model','Brier','Accuracy','Mistake AP','ROC AUC','Precision','Recall'],
 [...rows].sort((a,b)=>(a[k]-b[k])*(k==='brier'?1:-1)).map(r=>[r.model,r.brier.toFixed(5),pct(r.accuracy),r.mistake_ap.toFixed(4),r.roc_auc.toFixed(4),pct(r.precision),pct(r.recall)]))
}
for(const r of rows)el('model').add(new Option(r.model,r.model));
function detail(){
 const r=rows.find(r=>r.model===el('model').value);
 el('note').textContent='At a '+pct(r.threshold)+' cutoff, the model caught '+r.detected+' of '+m.test_mistakes+' mistakes, missed '+(m.test_mistakes-r.detected)+' and raised '+r.false_alerts+' false alarms. Only '+pct(r.precision)+' of alerts corresponded to a mistake.';
}
el('model').value='With errors';el('sort').onchange=rank;el('model').onchange=detail;rank();detail();
table('comparisons',['Model','Reference','Difference','95% interval'],checks.map(r=>[r.model,r.reference,r.delta.toFixed(6),r.low.toFixed(6)+' to '+r.high.toFixed(6)]));
</script></html>"""
    (directory/'index.html').write_text(page.replace('=DATA;', '='+payload+';'),encoding='utf8')
