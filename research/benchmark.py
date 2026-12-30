"""Offline next-answer benchmark. All probabilities refer to correct answers."""
import csv
import hashlib
import itertools
import json
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT / '.packages'))
import numpy as np
import torch
from torch import nn
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (auc, precision_recall_curve, accuracy_score, average_precision_score, f1_score,
                             precision_score, recall_score, roc_auc_score)
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from xgboost import XGBClassifier

SEED = 137
TRAIN, VALID, TOTAL = 600, 800, 1000


def features(runs, prerequisites):
    """Keep both runs in memory. No current answer or stopping time as a feature."""
    hits, attempts = [0]*4, [0]*4
    prior, last = [], {}
    for run, events in enumerate(runs):
        for t, item, y, base, online in events:
            if item >= 5:
                raise ValueError('Final items excluded')
            if run == 1 and item >= 2:
                rate = lambda k: (hits[k]+1)/(attempts[k]+2)
                parents = prerequisites[t]
                parent_rate = np.mean([rate(k) for k in parents]) if parents else 0.5
                recent = prior[-5:]
                x = [base, (sum(hits)+1)/(sum(attempts)+2), rate(t), attempts[t],
                     *[int(t == k) for k in range(4)],
                     *[int(item == j) for j in range(2, 5)],
                     recent.count(0), attempts[t]-hits[t], last.get((t, item), 0),
                     parent_rate]
                yield x, y, online
            hits[t] += y
            attempts[t] += 1
            if item >= 2:
                prior.append(y)
                last[t, item] = 2*y-1


def sequences(learners):
    length = max(sum(map(len, runs)) for runs in learners)
    topic, y, mask = np.zeros((3, len(learners), length), dtype=int)
    for i, runs in enumerate(learners):
        j = 0
        for run, events in enumerate(runs):
            for t, item, answer, *_ in events:
                if item >= 5:
                    raise ValueError('Unexpected final item')
                topic[i,j], y[i,j], mask[i,j] = t, answer, run == 1 and item >= 2
                j += 1
    return topic, y, mask.astype(bool)


def bkt(seq, params):
    """Two-state Bayesian knowledge tracing per topic, no forgetting."""
    topic, y, mask = seq
    initial, learn, guess, slip = params
    known = np.full((len(topic),4), float(initial))
    probs = np.empty_like(y, dtype=float)
    idx = np.arange(len(topic))
    for j, t in enumerate(topic.T):
        k = known[idx,t]
        p = probs[:,j] = k*(1-slip) + (1-k)*guess
        posterior = np.where(y[:,j], k*(1-slip)/p, k*slip/(1-p))
        known[idx,t] = posterior + (1-posterior)*learn
    return probs[mask]


class DKT(nn.Module):
    def __init__(self):
        super().__init__()
        self.lstm = nn.LSTM(8, 32, batch_first=True)
        self.head = nn.Linear(32, 4)

    def forward(self, topic, y):
        # At position j use only interactions 0..j-1, then select the current skill.
        tokens = nn.functional.one_hot(2*topic+y, num_classes=8).float()
        shifted = torch.zeros_like(tokens)
        shifted[:,1:] = tokens[:,:-1]
        hidden, _ = self.lstm(shifted)
        return self.head(hidden).gather(2, topic.unsqueeze(-1)).squeeze(-1)


def train_dkt(seq):
    torch.manual_seed(SEED)
    model = DKT()
    optimizer = torch.optim.Adam(model.parameters(), lr=0.005)
    arrays = [torch.from_numpy(a) for a in seq]
    for _ in range(12):
        for ids in torch.randperm(TRAIN).split(48):
            t, y, mask = [a[ids] for a in arrays]
            optimizer.zero_grad()
            loss = nn.functional.binary_cross_entropy_with_logits(model(t,y)[mask], y[mask].float())
            loss.backward()
            optimizer.step()
    with torch.no_grad():
        t, y, mask = [a[TRAIN:] for a in arrays]
        return model.eval()(t,y).sigmoid()[mask].numpy().astype(float)


def calibration(y,p):
    bins = np.minimum((p*10).astype(int), 9)
    for i in range(10):
        group = bins == i
        if group.any():
            yield dict(bin=i, count=int(group.sum()), prediction=p[group].mean(),
                       observed=y[group].mean())


def threshold(y,p):
    # Select by validation mistake F1 only. Break ties by issuing fewer alerts.
    grid = np.arange(1,100)/100
    return float(max(grid, key=lambda c: f1_score(1-y, p<c, zero_division=0)))


def evaluate(y,p,cut):
    errors, alerts = 1-y, p<cut
    precision, recall, _ = precision_recall_curve(errors,1-p)
    cal = list(calibration(y,p))
    return dict(brier=np.mean((y-p)**2), accuracy=accuracy_score(y,p>=.5),
                correct_f1=f1_score(y,p>=.5,zero_division=0),
                roc_auc=roc_auc_score(errors,1-p),
                pr_auc=auc(recall,precision), mistake_ap=average_precision_score(errors,1-p),
                ece=sum(b['count']*abs(b['prediction']-b['observed']) for b in cal)/len(y),
                threshold=cut, precision=precision_score(errors,alerts,zero_division=0),
                recall=recall_score(errors,alerts), mistake_f1=f1_score(errors,alerts),
                detected=int(sum(alerts & (y==0))), false_alerts=int(sum(alerts & (y==1))))


def interval(ids,y,p,baseline):
    # Sample intact learners with replacement. Same resamples for every paired contrast.
    _,groups = np.unique(ids, return_inverse=True)
    counts = np.bincount(groups)
    sums = np.bincount(groups, weights=(p-y)**2-(baseline-y)**2)
    samples = np.random.default_rng(SEED).integers(len(counts),size=(2000,len(counts)))
    delta = sums[samples].sum(1)/counts[samples].sum(1)
    return np.quantile(delta,[.025,.975])


def write_csv(name,rows):
    with (ROOT/'results'/name).open('w',newline='',encoding='utf8') as stream:
        writer = csv.DictWriter(stream, fieldnames=list(rows[0]))
        writer.writeheader()
        writer.writerows(rows)


def run():
    torch.set_num_threads(2)
    raw = (ROOT/'events.json').read_bytes()
    data = json.loads(raw)
    learners = data['learners']
    assert len(learners) == TOTAL
    seq = sequences(learners)
    rows = [(i,*r) for i,runs in enumerate(learners)
            for r in features(runs, data['prerequisites'])]
    ids,x,y,online = map(np.asarray,zip(*rows))
    assert np.array_equal(y,seq[1][seq[2]])
    train, held = ids<TRAIN, ids>=TRAIN
    val, test = ids[held]<VALID, ids[held]>=VALID
    train_seq = tuple(a[:TRAIN] for a in seq)
    held_seq = tuple(a[TRAIN:] for a in seq)
    probs, timing = {}, {}
    def record(name, function):
        start = time.perf_counter()
        p = function()
        timing[name] = round(time.perf_counter()-start,4)
        assert p.shape == y[held].shape and np.all((p>=0)&(p<=1))
        probs[name] = p

    probs['Running rate'] = x[held,0]
    probs['Online logistic'] = online[held]
    probs['Cumulative rate'] = x[held,1]
    probs['Training prevalence'] = np.full(held.sum(), y[train].mean())
    def fit(model, width):
        model.fit(x[train,:width],y[train])
        return model.predict_proba(x[held,:width])[:,1]

    for name, width in [('Core logistic',11),('With errors',14),('With prerequisites',15)]:
        record(name, lambda: fit(make_pipeline(StandardScaler(),LogisticRegression(max_iter=500)),width))
    record('Random forest',lambda: fit(RandomForestClassifier(
        n_estimators=120,max_depth=9,min_samples_leaf=20,n_jobs=2,random_state=SEED),15))
    record('XGBoost',lambda: fit(XGBClassifier(
        n_estimators=90,max_depth=3,learning_rate=0.05,n_jobs=2,random_state=SEED),15))
    grid = itertools.product([.2,.5,.8],[.03,.1,.2],[.2,.35,.5],[.05,.12,.2])
    start = time.perf_counter()
    params = min(grid,key=lambda a: np.mean((bkt(train_seq,a)-y[train])**2))
    probs['Bayesian KT'] = bkt(held_seq,params)
    timing['Bayesian KT'] = round(time.perf_counter()-start,4)
    record('Deep KT',lambda:train_dkt(seq))

    valid_y, actual = y[held][val], y[held][test]
    group = ids[held][test]
    report, bins, contrasts = [], [], []
    base = probs['Running rate'][test]
    for name, values in probs.items():
        p = values[test]
        cut = threshold(valid_y,values[val])
        lo,hi = interval(group,actual,p,base)
        report.append(dict(model=name,**evaluate(actual,p,cut),delta_low=lo,delta_high=hi,
                           fit_predict_seconds=timing.get(name,'')))
        bins.extend(dict(model=name,**r) for r in calibration(actual,p))
    for a,b in [('With errors','Core logistic'),('With prerequisites','With errors'),
                ('With prerequisites','Core logistic'),('XGBoost','Training prevalence'),
                ('With errors','Training prevalence')]:
        p,q = probs[a][test],probs[b][test]
        lo,hi = interval(group,actual,p,q)
        contrasts.append(dict(model=a,reference=b,delta=np.mean((actual-p)**2-(actual-q)**2),
                              low=lo,high=hi))
    (ROOT/'results').mkdir(exist_ok=True)
    write_csv('metrics.csv',report)
    write_csv('calibration.csv',bins)
    write_csv('contrasts.csv',contrasts)
    offset = int(val.sum())
    write_csv('predictions.csv',[dict(learner=int(i),actual=int(actual[j]),
        **{name: float(v[offset+j]) for name,v in probs.items()}) for j,i in enumerate(group)])
    meta = dict(seed=SEED,synthetic=True,events_sha256=hashlib.sha256(raw).hexdigest(),
                bkt_parameters=params,learners=[TRAIN,VALID-TRAIN,TOTAL-VALID],
                forecasts=[int(train.sum()),int(val.sum()),int(test.sum())],
                test_mistakes=int(sum(1-actual)),capped_runs=sum(len(r)==100 for l in learners for r in l))
    (ROOT/'results'/'protocol.json').write_text(json.dumps(meta,indent=2),encoding='utf8')
    from dashboard import render
    render(ROOT/'results',meta,report,contrasts)
    print(meta)
    for row in report:
        print(f"{row['model']:22} Brier {row['brier']:.5f}   mistake AP {row['mistake_ap']:.4f}")


if __name__ == '__main__':
    run()
