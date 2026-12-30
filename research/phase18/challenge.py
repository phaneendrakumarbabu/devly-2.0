"""Generate reference values with Python operators, never with Devly or an LLM."""
import json
from pathlib import Path

def tasks(x):
    return [
        ("(x - 3) * 2", (x - 3) * 2),
        ("x // 4", x // 4),
        ("x % 5", x % 5),
        ("-x if x < 0 else x", -x if x < 0 else x),
        ("len(range(-5,x,2))", len(range(-5,x,2))),
        ("sum(range(x,0,-1))", sum(range(x,0,-1))),
        ("[3,8,13][x % 3]", [3,8,13][x % 3]),
        ("[x+1,x-1][-1]", [x+1,x-1][-1]),
    ]

def design_forms(e,x):
    return [
       (f"For x = {x}, evaluate this Python expression: {e}",None),
       (f"If x = {x}, what is {e} now?", None),
       (f"Initially x = 7. Calculate {e}. Change x to {x} and evaluate again.",None),
       (f"What does {e} return when x = {x}?",None),
       (f"What if x = {x} instead?", f"For x = 7, evaluate `{e}`."),
       (f"Let x = {x}. What is the value of {e}?",None),
       (f"At x = {x}, how much is {e}?",None),
       (f"Use x = {x} this time.", f"Evaluate {e} for x = 7."),
    ]

# Additional wording families fixed after the implementation, before scoring.
def forms(e,x):
    return [
      (f"When x is {x}, compute {e}.",None),
      (f"I changed x from 12 to {x}. What is {e}?",None),
      (f"Assume x = {x}. Find the value of {e}.",None),
      (f"Now set x to {x}. What does it return?",f"Can you explain `{e}` for x = 7?"),
      (f"How would {e} evaluate if x = {x}?",None),
      (f"If x = {x}, evaluate `{e}` without running it.",None),
      (f"What is {e} if x = {x}?",None),
      (f"New input: x = {x}. Please recalculate.",f"Calculate {e} for x = 7."),
    ]
rows=[dict(template=i+1,expr=e,key=key,x=x,question=q,prior=prior)
      for x in [-19,-15,-12,-10,6,11,14,17,24] for e,key in tasks(x) for i,(q,prior) in enumerate(forms(e,x))]
Path(__file__).with_name("challenge.json").write_text(json.dumps(rows,indent=2),encoding="utf8")
