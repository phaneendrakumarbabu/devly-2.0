import csv
import json
import unittest
import numpy as np
import torch
from benchmark import ROOT, DKT, bkt, features, interval, sequences, evaluate, threshold


class ProtocolTests(unittest.TestCase):
    def setUp(self):
        self.runs = [[[0,0,1,None,None]], [[0,2,0,.5,.5],[0,3,1,.33,.4]]]

    def test_features_do_not_include_target(self):
        original = list(features(self.runs,[[]]*4))
        self.runs[1][0][2] = 1
        changed = list(features(self.runs,[[]]*4))
        self.assertEqual(original[0][0],changed[0][0])
        self.assertNotEqual(original[1][0],changed[1][0])

    def test_reject_final(self):
        self.runs[1][0][1] = 5
        with self.assertRaises(ValueError):
            sequences([self.runs])

    def test_bkt_bayes_and_timing(self):
        seq = sequences([self.runs])
        p = bkt(seq,(.5,.1,.2,.2))
        self.assertAlmostEqual(p[0],.82*.8+.18*.2)
        self.assertLess(p[1],p[0])
        seq[1][0,1] = 1
        self.assertEqual(p[0],bkt(seq,(.5,.1,.2,.2))[0])

    def test_dkt_does_not_see_current_or_future_outcomes(self):
        model = DKT().eval()
        t = torch.tensor([[0,1,2,3]])
        y = torch.tensor([[0,1,0,1]])
        original = model(t,y)
        y[:,2:] = 1-y[:,2:]
        torch.testing.assert_close(original[:,:3],model(t,y)[:,:3])

    def test_mistake_direction_and_threshold_ties(self):
        y = np.array([1,0,1,0])
        p = np.array([.9,.1,.8,.2])
        self.assertAlmostEqual(threshold(y,p),.21)
        r = evaluate(y,p,.5)
        self.assertEqual((r['detected'],r['false_alerts']),(2,0))
        self.assertAlmostEqual(r['pr_auc'],1.)
        self.assertAlmostEqual(r['brier'],.025)

    def test_paired_bootstrap(self):
        ids = np.array([0,0,1,1,1])
        y = np.array([0,1,1,1,0])
        np.testing.assert_allclose(interval(ids,y,y,1-y),[-1,-1])
        np.testing.assert_allclose(interval(ids,y,y,y),[0,0])

    def test_published_results(self):
        results = ROOT/'results'
        m = json.loads((results/'protocol.json').read_text())
        with (results/'predictions.csv').open() as f:
            rows = list(csv.DictReader(f))
        self.assertEqual({int(r['learner']) for r in rows},set(range(800,1000)))
        self.assertEqual(len(rows),m['forecasts'][2])
        y = np.array([int(r['actual']) for r in rows])
        self.assertEqual(int(sum(1-y)),m['test_mistakes'])
        with (results/'metrics.csv').open() as f:
            metrics = list(csv.DictReader(f))
        self.assertEqual(len(metrics),11)
        for row in metrics:
            p = np.array([float(r[row['model']]) for r in rows])
            self.assertTrue(np.all((p>=0)&(p<=1)))
            self.assertAlmostEqual(np.mean((p-y)**2),float(row['brier']))
            self.assertEqual(int(row['detected'])+int(row['false_alerts']),
                             int(sum(p<float(row['threshold']))))
