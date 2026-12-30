/**
 * Extended Python Practice Bank (+4 topics, +56 curated items -> 8 topics / 84 items total
 * alongside the audited 4-topic / 28-item core track in src/lib/server/python-bank.ts).
 * Kept modular to preserve PostgreSQL CHECK (topic BETWEEN 0 AND 3) backwards compatibility.
 */
export type ExtendedItem = {
  prompt: string;
  code: string;
  options: [string, string, string];
  answer: 0 | 1 | 2;
  explanation: string;
};

export type ExtendedTopic = {
  id: string;
  name: string;
  lesson: string;
  requires: string[];
  items: ExtendedItem[];
};

const mk = (
  prompt: string,
  code: string,
  options: [string, string, string],
  answer: 0 | 1 | 2,
  explanation: string
): ExtendedItem => ({ prompt, code, options, answer, explanation });

export const extendedTopics: ExtendedTopic[] = [
  {
    id: 'strings',
    name: 'Strings',
    lesson: 'Python strings are immutable sequences. Slices exclude the stop index, and methods return new strings.',
    requires: ['expressions'],
    items: [
      mk('What is printed?', 'print("devly"[1:4])', ['dev', 'evl', 'evly'], 1, 'Indices 1, 2, 3 are e, v, l.'),
      mk('What is printed?', 'print("hi" * 3)', ['hihihi', 'hi3', 'Error'], 0, 'Multiplying a string repeats it.'),
      mk('What is printed?', 's = "Code"\nprint(s.lower())', ['Code', 'code', 'CODE'], 1, 'lower() returns lowercase copy.'),
      mk('What is printed?', 'print(len("a b c"))', ['3', '5', '4'], 1, 'Spaces count as characters.'),
      mk('What is printed?', 'print("python"[-1])', ['p', 'o', 'n'], 2, 'Index -1 reads the last character.'),
      mk('What is printed?', 'print("a,b,c".split(",")[1])', ['a', 'b', 'c'], 1, 'Splitting produces ["a","b","c"]; index 1 is "b".'),
      mk('What is printed?', 'print("  ok  ".strip())', ['ok', '  ok', 'ok  '], 0, 'strip() removes leading and trailing spaces.'),
      mk('What happens?', 's = "cat"\ns[0] = "b"', ['"bat"', 'TypeError', '"cat"'], 1, 'Strings are immutable in Python.'),
      mk('What is printed?', 'print("hello".replace("l", "x", 1))', ['hexxo', 'hexlo', 'hello'], 1, 'Count 1 replaces only the first match.'),
      mk('What is printed?', 'print("-".join(["a", "b"]))', ['a-b', 'ab-', '-ab'], 0, 'join inserts the separator between elements.'),
      mk('What is printed?', 'print("abc"[::-1])', ['abc', 'cba', 'ab'], 1, 'Step -1 reverses the string.'),
      mk('What is printed?', 'print("Py" in "Python")', ['True', 'False', 'Error'], 0, 'Substring membership is case-sensitive.'),
      mk('What is printed?', 'print(f"{2 + 3}")', ['2 + 3', '5', '{5}'], 1, 'f-strings evaluate expressions inside braces.'),
      mk('What is printed?', 'print("abc".find("z"))', ['None', '0', '-1'], 2, 'find() returns -1 when not found.'),
    ],
  },
  {
    id: 'functions',
    name: 'Functions',
    lesson: 'Functions create local scope and return None unless a return statement executes.',
    requires: ['decisions', 'loops'],
    items: [
      mk('What is printed?', 'def f(x):\n    return x + 1\nprint(f(4))', ['4', '5', 'None'], 1, 'f(4) returns 4 + 1 = 5.'),
      mk('What is printed?', 'def g():\n    x = 3\nprint(g())', ['3', 'None', 'Error'], 1, 'No return statement yields None.'),
      mk('What is printed?', 'def h(a, b=2):\n    return a * b\nprint(h(5))', ['7', '10', 'Error'], 1, 'b defaults to 2.'),
      mk('What is printed?', 'def inc(x):\n    return x + 1\nprint(inc(inc(1)))', ['2', '3', '4'], 1, 'inc(1)=2, then inc(2)=3.'),
      mk('What is printed?', 'x = 10\ndef f():\n    x = 5\n    return x\nf()\nprint(x)', ['5', '10', 'None'], 1, 'Local x does not overwrite global x.'),
      mk('What happens?', 'def add(a, b):\n    return a + b\nadd(1)', ['1', 'None', 'TypeError'], 2, 'Missing required argument b.'),
      mk('What is printed?', 'def early(n):\n    if n > 0:\n        return "pos"\n    return "non-pos"\nprint(early(0))', ['pos', 'non-pos', 'None'], 1, '0 is not > 0.'),
      mk('What is printed?', 'def pair():\n    return 2, 3\na, b = pair()\nprint(a + b)', ['5', '23', 'Error'], 0, 'Returning two values packs a tuple.'),
      mk('What is printed?', 'fn = lambda x: x * x\nprint(fn(3))', ['6', '9', '3'], 1, 'lambda squares its argument.'),
      mk('What is printed?', 'def s(*args):\n    return len(args)\nprint(s(1, 2, 3))', ['1', '3', '6'], 1, '*args collects positional arguments into a tuple.'),
      mk('What is printed?', 'def f(a=1, b=2):\n    return a - b\nprint(f(b=5))', ['-4', '4', '-1'], 0, 'a stays 1, b becomes 5: 1 - 5 = -4.'),
      mk('What happens?', 'print(bar())\ndef bar():\n    return 1', ['1', 'NameError', 'None'], 1, 'bar is not defined before its def line runs.'),
      mk('What is printed?', 'def keep(xs):\n    xs.append(4)\na = [1]\nkeep(a)\nprint(len(a))', ['1', '2', '4'], 1, 'Lists are passed by object reference and mutated.'),
      mk('What is printed?', 'def k(**kw):\n    return kw["x"]\nprint(k(x=7))', ['x', '7', 'Error'], 1, '**kw packs keyword arguments into a dict.'),
    ],
  },
  {
    id: 'dictionaries',
    name: 'Dictionaries',
    lesson: 'Dictionaries map unique hashable keys to values. Use .get(key, default) to avoid KeyError.',
    requires: ['lists'],
    items: [
      mk('What is printed?', 'd = {"a": 1}\nprint(d["a"])', ['a', '1', 'None'], 1, 'Looks up value for key "a".'),
      mk('What happens?', 'd = {"a": 1}\nprint(d["b"])', ['None', 'KeyError', '0'], 1, 'Missing key raises KeyError.'),
      mk('What is printed?', 'd = {"a": 1}\nprint(d.get("b", 0))', ['None', '0', 'KeyError'], 1, '.get returns the fallback default.'),
      mk('What is printed?', 'd = {"x": 2}\nd["x"] = 9\nprint(len(d))', ['1', '2', '9'], 0, 'Assigning an existing key updates it in place.'),
      mk('What is printed?', 'd = {"a": 1, "b": 2}\nprint("a" in d)', ['True', 'False', 'Error'], 0, 'in checks dictionary keys.'),
      mk('What is printed?', 'd = {"a": 1, "b": 2}\nprint(1 in d)', ['True', 'False', 'Error'], 1, 'in checks keys, not values.'),
      mk('What is printed?', 'd = {"a": 1}\nd.pop("a")\nprint(len(d))', ['0', '1', 'Error'], 0, 'pop removes the key-value entry.'),
      mk('What is printed?', 'd = {"a": 1, "b": 2}\nprint(sum(d.values()))', ['2', '3', 'Error'], 1, 'values() yields 1 and 2.'),
      mk('What is printed?', 'd = {}\nfor c in "aba":\n    d[c] = d.get(c, 0) + 1\nprint(d["a"])', ['1', '2', '3'], 1, 'Counts frequency of "a".'),
      mk('What is printed?', 'd = {"a": 1}\nd.setdefault("a", 5)\nprint(d["a"])', ['1', '5', 'None'], 0, 'setdefault keeps existing key values.'),
      mk('What is printed?', 'd = {"a": 1}\nd.update({"b": 2})\nprint(len(d))', ['1', '2', '3'], 1, 'update merges new keys into the dict.'),
      mk('What is printed?', 'print(list({"x": 10, "y": 20}.keys())[0])', ['x', '10', 'y'], 0, 'Preserves insertion order since Python 3.7.'),
      mk('What is printed?', 's = {1, 2, 2, 3}\nprint(len(s))', ['2', '3', '4'], 1, 'Sets keep unique elements only.'),
      mk('What is printed?', 'print({x: x*2 for x in range(2)}[1])', ['0', '1', '2'], 2, 'Dict comprehension maps 1 -> 2.'),
    ],
  },
  {
    id: 'error-handling',
    name: 'Error Handling',
    lesson: 'Catch specific exceptions with try/except. finally runs whether an exception occurred or not.',
    requires: ['functions'],
    items: [
      mk('What is printed?', 'try:\n    x = 1 / 0\nexcept ZeroDivisionError:\n    print("zero")', ['zero', '1', 'Error'], 0, 'ZeroDivisionError is caught.'),
      mk('What is printed?', 'try:\n    print("a")\nexcept ValueError:\n    print("b")\nelse:\n    print("c")', ['a', 'a then c', 'b'], 1, 'else runs when try succeeds.'),
      mk('What is printed?', 'try:\n    int("hi")\nexcept ValueError:\n    print("bad")\nfinally:\n    print("end")', ['bad', 'end', 'bad then end'], 2, 'finally always executes.'),
      mk('What happens?', 'try:\n    1 / 0\nexcept ValueError:\n    print("v")', ['v', 'ZeroDivisionError', 'None'], 1, 'Wrong exception type is not caught.'),
      mk('What is printed?', 'try:\n    x = [1][5]\nexcept IndexError:\n    print("idx")', ['idx', 'None', 'Error'], 0, 'IndexError matches out-of-range access.'),
      mk('What is printed?', 'try:\n    d = {}\n    d["k"]\nexcept KeyError:\n    print("miss")', ['miss', 'None', 'Error'], 0, 'Missing dict key raises KeyError.'),
      mk('What is printed?', 'def safe(s):\n    try:\n        return int(s)\n    except ValueError:\n        return -1\nprint(safe("7"))', ['7', '-1', 'None'], 0, '"7" parses cleanly.'),
      mk('What is printed?', 'def safe(s):\n    try:\n        return int(s)\n    except ValueError:\n        return -1\nprint(safe("x"))', ['0', '-1', 'Error'], 1, 'ValueError triggers fallback -1.'),
      mk('What happens?', 'raise ValueError("oops")', ['ValueError', 'Prints oops', 'Returns None'], 0, 'raise explicitly throws the exception.'),
      mk('What is printed?', 'try:\n    print(1)\nfinally:\n    print(2)', ['1', '2', '1 then 2'], 2, 'finally is valid without except.'),
      mk('What is printed?', 'try:\n    "a" + 1\nexcept (TypeError, ValueError):\n    print("caught")', ['caught', 'a1', 'Error'], 0, 'Tuple syntax catches multiple exception types.'),
      mk('What is printed?', 'try:\n    print("ok")\nexcept Exception:\n    print("err")\nfinally:\n    print("done")', ['ok then done', 'err then done', 'done'], 0, 'except is skipped; finally runs.'),
      mk('What is printed?', 'try:\n    x = int("3.2")\nexcept ValueError:\n    print("val")', ['3', 'val', 'TypeError'], 1, 'int() cannot parse decimal strings directly.'),
      mk('What happens?', 'if 2 > 3:\n    raise RuntimeError("no")\nprint("yes")', ['RuntimeError', 'yes', 'None'], 1, 'The raise branch never executes.'),
    ],
  },
];

export const extendedItemCount = extendedTopics.reduce((sum, t) => sum + t.items.length, 0);
