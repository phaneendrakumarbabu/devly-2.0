/**
 * Multi-subject Intermediate & Hard challenge bank for Classroom assignments.
 * 56 curated reasoning questions across 6 CS subjects:
 *   Python (16), JavaScript (8), Java (8), C/C++ (8), SQL (8), DSA (8).
 */
export type ChallengeDifficulty = 'intermediate' | 'hard';
export type ChallengeSubject = 'python' | 'javascript' | 'java' | 'cpp' | 'sql' | 'dsa';

export type ChallengeQuestion = {
  id: string;
  subject: ChallengeSubject;
  difficulty: ChallengeDifficulty;
  topic: string;
  prompt: string;
  code: string;
  options: [string, string, string, string];
  answer: 0 | 1 | 2 | 3;
  explanation: string;
};

export const hardQuestions: ChallengeQuestion[] = [
  // ── PYTHON (16 items: 8 Intermediate + 8 Hard) ─────────────────────────
  {
    id: 'py-int-1', subject: 'python', difficulty: 'intermediate', topic: 'expressions',
    prompt: 'What does Python print with short-circuit evaluation?',
    code: 'def ping():\n    print("ping", end=" ")\n    return 0\n\nres = 0 and ping() or 5\nprint(res)',
    options: ['ping 5', '5', 'ping 0', '0'], answer: 1,
    explanation: '`0 and ping()` short-circuits immediately to `0` without calling `ping()`. Then `0 or 5` evaluates to `5`.',
  },
  {
    id: 'py-int-2', subject: 'python', difficulty: 'intermediate', topic: 'decisions',
    prompt: 'Trace this chained comparison carefully. What is printed?',
    code: 'x = 3\nprint((1 < x < 5) == (x > 1 and x < 5), 1 < x == 3)',
    options: ['True True', 'True False', 'False True', 'False False'], answer: 0,
    explanation: 'Both sides equal True. Python chains `1 < x == 3` as `(1 < x) and (x == 3)`, which is also True.',
  },
  {
    id: 'py-int-3', subject: 'python', difficulty: 'intermediate', topic: 'loops',
    prompt: 'What is printed by this for-else loop?',
    code: 'for i in range(4):\n    if i == 2:\n        continue\n    if i == 5:\n        break\nelse:\n    print("done")\nprint("end")',
    options: ['end', 'done then end', '2 done end', 'Error'], answer: 1,
    explanation: 'The loop never hits `break`, so the `else:` block runs and prints "done", followed by "end".',
  },
  {
    id: 'py-int-4', subject: 'python', difficulty: 'intermediate', topic: 'lists',
    prompt: 'What is the final value of `a`?',
    code: 'a = [1, 2, 3, 4]\nb = a[1:3]\nb[0] = 99\na[1:2] = [7, 8]\nprint(a)',
    options: ['[1, 7, 8, 3, 4]', '[1, 99, 3, 4]', '[1, 7, 8, 4]', '[7, 8, 3, 4]'], answer: 0,
    explanation: 'Slicing `b = a[1:3]` creates a shallow copy so mutating `b` does not affect `a`. Slice assignment replaces element `2` with `7, 8`.',
  },
  {
    id: 'py-int-5', subject: 'python', difficulty: 'intermediate', topic: 'strings',
    prompt: 'Trace this negative-step string slice. What is printed?',
    code: 's = "abcdefg"\nprint(s[5:1:-2], s[-1:2:-2])',
    options: ['fd ge', 'fd gf', 'fc ge', 'ec gf'], answer: 0,
    explanation: '`s[5:1:-2]` visits indices 5 (`f`), 3 (`d`). `s[-1:2:-2]` visits indices 6 (`g`), 4 (`e`).',
  },
  {
    id: 'py-int-6', subject: 'python', difficulty: 'intermediate', topic: 'functions',
    prompt: 'What is printed with this mutable default argument?',
    code: 'def add(x, bucket=[]):\n    bucket.append(x)\n    return len(bucket)\n\nprint(add(1), add(2), add(3, []))',
    options: ['1 1 1', '1 2 1', '1 2 3', '1 1 2'], answer: 1,
    explanation: 'Default list `bucket` is created once at definition time. `add(1)` → 1, `add(2)` → 2, `add(3, [])` → 1.',
  },
  {
    id: 'py-int-7', subject: 'python', difficulty: 'intermediate', topic: 'dictionaries',
    prompt: 'What is printed after key equality collision?',
    code: 'd = {1: "int", True: "bool", 1.0: "float"}\nprint(len(d), d[1])',
    options: ['3 int', '2 float', '1 float', '1 int'], answer: 2,
    explanation: '`1 == True == 1.0` with identical hashes, so they overwrite one entry ending with "float".',
  },
  {
    id: 'py-int-8', subject: 'python', difficulty: 'intermediate', topic: 'error-handling',
    prompt: 'What does `f()` return?',
    code: 'def f():\n    try:\n        return 1\n    finally:\n        return 2\n\nprint(f())',
    options: ['1', '2', 'None', 'SyntaxError'], answer: 1,
    explanation: 'A `return` inside `finally` always overrides any pending `return` or exception from `try`.',
  },
  {
    id: 'py-hard-1', subject: 'python', difficulty: 'hard', topic: 'functions',
    prompt: 'Late-binding closure trap: what is printed?',
    code: 'funcs = [lambda: i for i in range(3)]\nprint([fn() for fn in funcs])',
    options: ['[0, 1, 2]', '[2, 2, 2]', '[0, 0, 0]', 'NameError'], answer: 1,
    explanation: 'Lambdas capture `i` by reference; after the loop finishes, `i == 2`, so every call returns 2.',
  },
  {
    id: 'py-hard-2', subject: 'python', difficulty: 'hard', topic: 'lists',
    prompt: 'What is printed after shallow aliasing and mutation?',
    code: 'grid = [[0] * 2] * 3\ngrid[0][1] = 7\ngrid[1] = [9, 9]\ngrid[2][0] = 4\nprint(grid[0], grid[1], grid[2])',
    options: ['[0, 7] [9, 9] [4, 0]', '[4, 7] [9, 9] [4, 7]', '[4, 7] [4, 7] [4, 7]', '[0, 7] [9, 9] [4, 7]'], answer: 1,
    explanation: '`grid[0]` and `grid[2]` share the same list; rebinding `grid[1]` detaches only row 1.',
  },
  {
    id: 'py-hard-3', subject: 'python', difficulty: 'hard', topic: 'loops',
    prompt: 'What remains in `nums` when mutating during iteration?',
    code: 'nums = [-1, -2, -3, 4, -5]\nfor n in nums:\n    if n < 0:\n        nums.remove(n)\nprint(nums)',
    options: ['[4]', '[-2, 4]', '[-2, 4, -5]', '[-1, -3, 4]'], answer: 1,
    explanation: 'Removing elements shifts indices under the iterator, skipping `-2`.',
  },
  {
    id: 'py-hard-4', subject: 'python', difficulty: 'hard', topic: 'functions',
    prompt: 'Trace `UnboundLocalError` vs. global scoping. What happens?',
    code: 'count = 10\ndef bump():\n    if False:\n        count = 0\n    return count + 1\n\nprint(bump())',
    options: ['11', '1', 'UnboundLocalError', 'None'], answer: 2,
    explanation: 'Assigning `count = 0` anywhere inside `bump()` makes `count` local even if unreachable.',
  },
  {
    id: 'py-hard-5', subject: 'python', difficulty: 'hard', topic: 'error-handling',
    prompt: 'What is printed when `try`, `except`, `else`, and `finally` execute?',
    code: 'log = []\ntry:\n    log.append("T")\n    x = int("bad")\nexcept ValueError:\n    log.append("E")\nelse:\n    log.append("S")\nfinally:\n    log.append("F")\nprint("".join(log))',
    options: ['TESF', 'TEF', 'TSF', 'TF'], answer: 1,
    explanation: '`T` runs, `ValueError` triggers `E`, `else` is skipped, and `finally` (`F`) always executes.',
  },
  {
    id: 'py-hard-6', subject: 'python', difficulty: 'hard', topic: 'dictionaries',
    prompt: 'Trace this filtered dict comprehension carefully. What is printed?',
    code: 'pairs = [("a", 1), ("b", 2), ("a", 3)]\nd = {k: v for k, v in pairs if v % 2 == 1}\nprint(sorted(d.items()))',
    options: ["[('a', 1)]", "[('a', 3)]", "[('a', 1), ('b', 2)]", "[('a', 3), ('b', 2)]"], answer: 1,
    explanation: 'Only odd values remain; the later `"a": 3` overwrites `"a": 1`.',
  },
  {
    id: 'py-hard-7', subject: 'python', difficulty: 'hard', topic: 'expressions',
    prompt: 'What does Python print with negative floor division and modulo?',
    code: 'print(-7 // 3, -7 % 3)',
    options: ['-2 -1', '-3 2', '-2 1', '-3 -1'], answer: 1,
    explanation: 'Python floors toward −∞: `-7 // 3 == -3`, and `(-3 * 3) + 2 == -7`.',
  },
  {
    id: 'py-hard-8', subject: 'python', difficulty: 'hard', topic: 'strings',
    prompt: 'What is printed after splitting and reverse slicing?',
    code: 'words = "devly-ai-python-lab".split("-")\nprint("-".join(words[-2:0:-1]))',
    options: ['python-ai', 'lab-python-ai', 'ai-python', 'python-ai-devly'], answer: 0,
    explanation: 'Index −2 is `"python"`, stop 0 is excluded, step −1 gives `["python", "ai"]`.',
  },

  // ── JAVASCRIPT (8 items: 4 Intermediate + 4 Hard) ─────────────────────
  {
    id: 'js-int-1', subject: 'javascript', difficulty: 'intermediate', topic: 'expressions',
    prompt: 'What does JavaScript log for these coercions?',
    code: 'console.log([] == ![], "5" - 2, "5" + 2);',
    options: ['false 3 "52"', 'true 3 "52"', 'true 3 7', 'false 3 7'], answer: 1,
    explanation: '`![]` is `false`, `[] == false` coerces both to `0` (`true`). `-` coerces `"5"` to number (`3`), `+` concatenates (`"52"`).',
  },
  {
    id: 'js-int-2', subject: 'javascript', difficulty: 'intermediate', topic: 'functions',
    prompt: 'Trace `var` vs `let` scoping inside `setTimeout`. What is logged?',
    code: 'for (var i = 0; i < 3; i++) {\n  setTimeout(() => console.log(i), 0);\n}',
    options: ['0 1 2', '3 3 3', '2 2 2', 'undefined'], answer: 1,
    explanation: '`var` is function-scoped, not block-scoped. By the time callbacks run, `i` is `3` for all three.',
  },
  {
    id: 'js-int-3', subject: 'javascript', difficulty: 'intermediate', topic: 'lists',
    prompt: 'What is logged after shallow object spreading?',
    code: 'const a = { user: { name: "Ada" } };\nconst b = { ...a };\nb.user.name = "Lin";\nconsole.log(a.user.name);',
    options: ['Ada', 'Lin', 'undefined', 'TypeError'], answer: 1,
    explanation: 'Spread `{ ...a }` copies top-level keys only; `a.user` and `b.user` point to the same nested object.',
  },
  {
    id: 'js-int-4', subject: 'javascript', difficulty: 'intermediate', topic: 'expressions',
    prompt: 'What is logged with nullish coalescing (`??`) vs OR (`||`)?',
    code: 'console.log(0 || 42, 0 ?? 42, "" ?? "hi");',
    options: ['42 0 ""', '0 0 ""', '42 42 "hi"', '42 0 "hi"'], answer: 0,
    explanation: '`||` treats `0` as falsy (`42`), whereas `??` falls back only on `null` or `undefined`.',
  },
  {
    id: 'js-hard-1', subject: 'javascript', difficulty: 'hard', topic: 'functions',
    prompt: 'Event loop order: what exact sequence is logged?',
    code: 'console.log("A");\nsetTimeout(() => console.log("B"), 0);\nPromise.resolve().then(() => console.log("C"));\nconsole.log("D");',
    options: ['A B C D', 'A D B C', 'A D C B', 'A C D B'], answer: 2,
    explanation: 'Sync code (`A`, `D`) runs first, then microtasks (`Promise.then` → `C`), then macrotasks (`setTimeout` → `B`).',
  },
  {
    id: 'js-hard-2', subject: 'javascript', difficulty: 'hard', topic: 'functions',
    prompt: 'Temporal Dead Zone (TDZ): what happens when calling `fn()`?',
    code: 'let x = 1;\nfunction fn() {\n  console.log(x);\n  let x = 2;\n}\nfn();',
    options: ['1', 'undefined', 'ReferenceError', '2'], answer: 2,
    explanation: 'The inner `let x` shadows outer `x` across the entire function block, so reading `x` before its declaration throws `ReferenceError`.',
  },
  {
    id: 'js-hard-3', subject: 'javascript', difficulty: 'hard', topic: 'functions',
    prompt: 'Arrow vs regular `this` binding: what is logged?',
    code: 'const obj = {\n  v: 10,\n  get: () => this?.v,\n  fn() { return this.v; }\n};\nconsole.log(obj.get(), obj.fn());',
    options: ['10 10', 'undefined 10', '10 undefined', 'TypeError'], answer: 1,
    explanation: 'Arrow functions capture lexical `this` (not `obj`), so `obj.get()` logs `undefined` while `obj.fn()` logs `10`.',
  },
  {
    id: 'js-hard-4', subject: 'javascript', difficulty: 'hard', topic: 'error-handling',
    prompt: 'What does `Promise.all` produce when one promise rejects?',
    code: 'Promise.all([\n  Promise.resolve(1),\n  Promise.reject("boom"),\n  Promise.resolve(3)\n]).then(v => console.log("OK", v))\n .catch(e => console.log("ERR", e));',
    options: ['OK [1, "boom", 3]', 'OK [1, 3]', 'ERR boom', 'ERR [1, "boom", 3]'], answer: 2,
    explanation: '`Promise.all` fails fast: the moment any promise rejects, the returned promise rejects with that reason (`"boom"`).',
  },

  // ── JAVA (8 items: 4 Intermediate + 4 Hard) ───────────────────────────
  {
    id: 'java-int-1', subject: 'java', difficulty: 'intermediate', topic: 'expressions',
    prompt: 'Trace `Integer` autoboxing cache in Java. What is printed?',
    code: 'Integer a = 127, b = 127;\nInteger c = 128, d = 128;\nSystem.out.println((a == b) + " " + (c == d));',
    options: ['true true', 'true false', 'false false', 'false true'], answer: 1,
    explanation: 'Java caches boxed `Integer` objects only from `-128` to `127`. `128` allocates two distinct objects so `c == d` is `false`.',
  },
  {
    id: 'java-int-2', subject: 'java', difficulty: 'intermediate', topic: 'strings',
    prompt: 'String pool vs heap allocation: what is printed?',
    code: 'String s1 = "hi";\nString s2 = new String("hi");\nSystem.out.println((s1 == s2) + " " + s1.equals(s2));',
    options: ['true true', 'false true', 'false false', 'true false'], answer: 1,
    explanation: '`==` compares references (`false`); `.equals()` compares character contents (`true`).',
  },
  {
    id: 'java-int-3', subject: 'java', difficulty: 'intermediate', topic: 'functions',
    prompt: 'Java parameter passing: what does `main` print?',
    code: 'static void bump(int[] arr, int x) {\n  arr[0] += 5; x += 5;\n}\n// int[] a = {1}; int n = 1; bump(a, n);\nSystem.out.println(a[0] + " " + n);',
    options: ['6 6', '6 1', '1 1', '1 6'], answer: 1,
    explanation: 'Java passes references by value: mutating the array contents persists (`6`), while reassigning primitive `x` stays local (`1`).',
  },
  {
    id: 'java-int-4', subject: 'java', difficulty: 'intermediate', topic: 'error-handling',
    prompt: 'What does `test()` return?',
    code: 'static int test() {\n  try { return 1; }\n  catch (Exception e) { return 2; }\n  finally { return 3; }\n}',
    options: ['1', '2', '3', 'Compile error'], answer: 2,
    explanation: 'The `return 3` inside `finally` overrides the pending `return 1` from `try`.',
  },
  {
    id: 'java-hard-1', subject: 'java', difficulty: 'hard', topic: 'functions',
    prompt: 'Static method hiding vs overriding: what is printed?',
    code: 'class A { static void f() { System.out.print("A"); } }\nclass B extends A { static void f() { System.out.print("B"); } }\nA ref = new B();\nref.f();',
    options: ['A', 'B', 'AB', 'Compile error'], answer: 0,
    explanation: 'Static methods are bound at compile time by reference type (`A`), not runtime object type (`B`).',
  },
  {
    id: 'java-hard-2', subject: 'java', difficulty: 'hard', topic: 'dictionaries',
    prompt: 'A class overrides `equals()` but forgets `hashCode()`. What happens in `HashSet`?',
    code: 'class Key { int id; /* equals checks id; hashCode not overridden */ }\nSet<Key> s = new HashSet<>();\ns.add(new Key(1));\ns.add(new Key(1));\nSystem.out.println(s.size());',
    options: ['1', '2', '0', 'IllegalStateException'], answer: 1,
    explanation: 'Default `Object.hashCode()` places the two equal objects in different buckets, so `HashSet` stores both (size `2`).',
  },
  {
    id: 'java-hard-3', subject: 'java', difficulty: 'hard', topic: 'loops',
    prompt: 'What happens when modifying an `ArrayList` inside an enhanced for-loop?',
    code: 'List<Integer> xs = new ArrayList<>(List.of(1, 2, 3));\nfor (int x : xs) {\n  if (x == 2) xs.remove(Integer.valueOf(2));\n}',
    options: ['Removes 2 cleanly', 'ConcurrentModificationException', 'Skips 3 only', 'Compile error'], answer: 1,
    explanation: 'Enhanced for-loops use an internal iterator whose modCount check throws `ConcurrentModificationException`.',
  },
  {
    id: 'java-hard-4', subject: 'java', difficulty: 'hard', topic: 'expressions',
    prompt: 'Operator precedence & short-circuit side effects: what is printed?',
    code: 'int x = 1;\nif (x == 1 || ++x == 2) {\n  System.out.println(x);\n}',
    options: ['1', '2', '3', 'Compile error'], answer: 0,
    explanation: 'Because `x == 1` is already `true`, `||` short-circuits and never evaluates `++x`, leaving `x == 1`.',
  },

  // ── C / C++ (8 items: 4 Intermediate + 4 Hard) ────────────────────────
  {
    id: 'cpp-int-1', subject: 'cpp', difficulty: 'intermediate', topic: 'lists',
    prompt: 'What does pointer arithmetic print for an `int` array?',
    code: 'int a[] = {10, 20, 30, 40};\nint* p = a + 1;\nstd::cout << *(p + 2) << " " << (p[0]);',
    options: ['30 10', '40 20', '30 20', '40 10'], answer: 1,
    explanation: '`p` points to `a[1]` (20). `*(p + 2)` reads `a[3]` (`40`); `p[0]` reads `20`.',
  },
  {
    id: 'cpp-int-2', subject: 'cpp', difficulty: 'intermediate', topic: 'expressions',
    prompt: 'Trace integer division before floating-point assignment:',
    code: 'double d = 5 / 2 + 1.0;\nstd::cout << d;',
    options: ['3.5', '3', '2.5', 'Compile error'], answer: 1,
    explanation: '`5 / 2` performs integer division first → `2`, then `2 + 1.0` yields `3.0` (printed as `3`).',
  },
  {
    id: 'cpp-int-3', subject: 'cpp', difficulty: 'intermediate', topic: 'lists',
    prompt: 'Array-to-pointer decay inside a function: what does `sizeof(arr)` equal on 64-bit?',
    code: 'void f(int arr[10]) {\n  std::cout << sizeof(arr);\n}',
    options: ['40', '10', '8 (pointer size)', '4'], answer: 2,
    explanation: 'Array parameters decay to `int*`; on 64-bit systems `sizeof(int*)` is `8` bytes, not `40`.',
  },
  {
    id: 'cpp-int-4', subject: 'cpp', difficulty: 'intermediate', topic: 'expressions',
    prompt: 'Bitwise `&` vs equality `==` precedence bug: what is printed?',
    code: 'int x = 5;\nstd::cout << (x & 1 == 1);',
    options: ['1 (true)', '0 (false)', '5', 'Compile error'], answer: 0,
    explanation: '`==` binds tighter than `&`: parses as `x & (1 == 1)` = `5 & 1` = `1`. For `x = 4`, `4 & 1` gives `0` — always parenthesize `(x & 1) == 1`.',
  },
  {
    id: 'cpp-hard-1', subject: 'cpp', difficulty: 'hard', topic: 'expressions',
    prompt: 'Signed vs unsigned conversion trap in C++: what is printed?',
    code: 'int a = -1;\nunsigned int b = 1;\nstd::cout << (a < b ? "yes" : "no");',
    options: ['yes', 'no', 'Compile error', 'Undefined'], answer: 1,
    explanation: 'Signed `-1` converts to `UINT_MAX` (~4.29 billion), which is greater than `1`, so `a < b` is `false` ("no").',
  },
  {
    id: 'cpp-hard-2', subject: 'cpp', difficulty: 'hard', topic: 'functions',
    prompt: 'Why must a polymorphic base class declare a `virtual` destructor?',
    code: 'struct Base { ~Base() {} };\nstruct Derived : Base { int* p = new int[10]; ~Derived(){ delete[] p; } };\nBase* b = new Derived();\ndelete b;',
    options: ['Runs faster', 'Prevents Derived destructor skip (leak / UB)', 'Required for inheritance', 'Fixes compilation'], answer: 1,
    explanation: 'Deleting a derived object through a `Base*` without a virtual destructor triggers undefined behavior and skips `~Derived()`.',
  },
  {
    id: 'cpp-hard-3', subject: 'cpp', difficulty: 'hard', topic: 'functions',
    prompt: 'What is the bug in returning a reference to a local variable?',
    code: 'int& bad() {\n  int local = 42;\n  return local;\n}',
    options: ['Slow copy', 'Dangling reference / UB', 'Memory leak', 'Returns 0 always'], answer: 1,
    explanation: '`local` is destroyed when `bad()` returns; the returned reference points to reclaimed stack memory (undefined behavior).',
  },
  {
    id: 'cpp-hard-4', subject: 'cpp', difficulty: 'hard', topic: 'loops',
    prompt: 'Unsigned loop underflow bug: what happens?',
    code: 'for (size_t i = 3; i >= 0; --i) {\n  // process i\n}',
    options: ['Runs 4 times', 'Runs 3 times', 'Infinite loop (wraps around)', 'Compile error'], answer: 2,
    explanation: '`size_t` is unsigned, so `0 - 1` wraps to `SIZE_MAX`, making `i >= 0` always `true`.',
  },

  // ── SQL & DATABASES (8 items: 4 Intermediate + 4 Hard) ────────────────
  {
    id: 'sql-int-1', subject: 'sql', difficulty: 'intermediate', topic: 'expressions',
    prompt: 'What does `SELECT COUNT(*) FROM t WHERE x = NULL;` return if `t` has 3 NULL rows?',
    code: 'SELECT COUNT(*) FROM t WHERE x = NULL;',
    options: ['3', '0', 'NULL', 'Syntax error'], answer: 1,
    explanation: 'In SQL three-valued logic, `NULL = NULL` evaluates to `UNKNOWN`, not `TRUE`. Use `IS NULL`.',
  },
  {
    id: 'sql-int-2', subject: 'sql', difficulty: 'intermediate', topic: 'dictionaries',
    prompt: 'What is the difference between `COUNT(*)` and `COUNT(email)`?',
    code: 'SELECT COUNT(*), COUNT(email) FROM users;',
    options: ['Identical always', 'COUNT(email) skips NULL values', 'COUNT(*) skips NULLs', 'COUNT(email) counts distinct only'], answer: 1,
    explanation: '`COUNT(*)` counts every row; `COUNT(col)` ignores rows where `col` is `NULL`.',
  },
  {
    id: 'sql-int-3', subject: 'sql', difficulty: 'intermediate', topic: 'decisions',
    prompt: 'Which clause filters grouped aggregates such as `SUM(amount) > 100`?',
    code: 'SELECT user_id, SUM(amount)\nFROM orders\nGROUP BY user_id\n___ SUM(amount) > 100;',
    options: ['WHERE', 'HAVING', 'FILTER', 'ORDER BY'], answer: 1,
    explanation: '`WHERE` filters rows before grouping; `HAVING` filters groups after aggregation.',
  },
  {
    id: 'sql-int-4', subject: 'sql', difficulty: 'intermediate', topic: 'lists',
    prompt: 'Difference between `UNION` and `UNION ALL`?',
    code: 'SELECT id FROM a UNION ALL SELECT id FROM b;',
    options: ['UNION ALL removes duplicates', 'UNION ALL keeps duplicates & is faster', 'UNION ALL sorts automatically', 'Identical behavior'], answer: 1,
    explanation: '`UNION` deduplicates (extra sort/hash step); `UNION ALL` keeps every row from both queries.',
  },
  {
    id: 'sql-hard-1', subject: 'sql', difficulty: 'hard', topic: 'decisions',
    prompt: 'What happens when a `LEFT JOIN` puts a filter on the right table inside `WHERE`?',
    code: 'SELECT u.id, o.total\nFROM users u\nLEFT JOIN orders o ON o.user_id = u.id\nWHERE o.status = \'paid\';',
    options: ['Preserves all users', 'Turns into an INNER JOIN (drops unmatched users)', 'Returns NULL for paid orders', 'Syntax error'], answer: 1,
    explanation: 'Unmatched rows have `o.status = NULL`, failing `WHERE o.status = \'paid\'`. Move that condition into the `ON` clause.',
  },
  {
    id: 'sql-hard-2', subject: 'sql', difficulty: 'hard', topic: 'lists',
    prompt: 'The `NOT IN` NULL trap: if `blocked` contains `(1, NULL)`, what does this return?',
    code: 'SELECT id FROM users WHERE id NOT IN (SELECT user_id FROM blocked);',
    options: ['All users except 1', '0 rows (empty result)', 'All users including 1', 'Error'], answer: 1,
    explanation: '`id <> 1 AND id <> NULL` evaluates to `UNKNOWN` for every row, returning 0 rows! Prefer `NOT EXISTS`.',
  },
  {
    id: 'sql-hard-3', subject: 'sql', difficulty: 'hard', topic: 'expressions',
    prompt: 'For tied scores `(100, 100, 90)`, what ranks do `RANK()` vs `DENSE_RANK()` assign?',
    code: 'SELECT score, RANK() OVER (ORDER BY score DESC),\n       DENSE_RANK() OVER (ORDER BY score DESC) FROM scores;',
    options: ['RANK: 1,1,3 | DENSE: 1,1,2', 'RANK: 1,1,2 | DENSE: 1,1,3', 'Both 1,1,2', 'RANK: 1,2,3 | DENSE: 1,1,2'], answer: 0,
    explanation: '`RANK()` skips to `3` after a tie of two; `DENSE_RANK()` stays contiguous (`2`).',
  },
  {
    id: 'sql-hard-4', subject: 'sql', difficulty: 'hard', topic: 'error-handling',
    prompt: 'Under PostgreSQL default `READ COMMITTED`, which anomaly is still possible?',
    code: 'BEGIN; SELECT balance FROM acct WHERE id = 1; -- another tx commits\nSELECT balance FROM acct WHERE id = 1; COMMIT;',
    options: ['Dirty read', 'Non-repeatable read', 'Lost database', 'Write skew prohibited'], answer: 1,
    explanation: 'PostgreSQL prevents dirty reads even at `READ COMMITTED`, but a second `SELECT` can see newly committed updates (non-repeatable read).',
  },

  // ── DSA (8 items: 4 Intermediate + 4 Hard) ────────────────────────────
  {
    id: 'dsa-int-1', subject: 'dsa', difficulty: 'intermediate', topic: 'expressions',
    prompt: 'Which midpoint calculation avoids 32-bit signed integer overflow in binary search?',
    code: 'int mid = ?; // lo, hi >= 0',
    options: ['(lo + hi) / 2', 'lo + (hi - lo) / 2', '(hi + lo) >> 1', 'hi - lo / 2'], answer: 1,
    explanation: '`lo + (hi - lo) / 2` never sums `lo + hi` above `INT_MAX`.',
  },
  {
    id: 'dsa-int-2', subject: 'dsa', difficulty: 'intermediate', topic: 'lists',
    prompt: 'What is the amortized time complexity of `n` pushes to a doubling dynamic array?',
    code: 'if (size == cap) resize(cap * 2);\ndata[size++] = val;',
    options: ['O(1) per push', 'O(log n) per push', 'O(n) per push', 'O(n²) total'], answer: 0,
    explanation: 'Total copy cost across `n` pushes is geometric (< `2n`), giving `O(1)` amortized per append.',
  },
  {
    id: 'dsa-int-3', subject: 'dsa', difficulty: 'intermediate', topic: 'loops',
    prompt: 'Which algorithm guarantees shortest path in an **unweighted** graph?',
    code: 'Graph G = (V, E), all edge weights = 1',
    options: ['DFS', 'BFS', 'Topological sort', 'Union-Find'], answer: 1,
    explanation: 'BFS explores vertices level-by-level by hop count, guaranteeing shortest paths on unweighted graphs.',
  },
  {
    id: 'dsa-int-4', subject: 'dsa', difficulty: 'intermediate', topic: 'dictionaries',
    prompt: 'Average vs worst-case lookup time of a chained hash table with poor hash function?',
    code: 'hash(key) = key % 1',
    options: ['O(1) avg, O(1) worst', 'O(1) avg, O(log n) worst', 'O(1) avg, O(n) worst', 'O(log n) avg, O(n) worst'], answer: 2,
    explanation: 'When all keys collide into one bucket, lookup degrades to linear scan `O(n)`.',
  },
  {
    id: 'dsa-hard-1', subject: 'dsa', difficulty: 'hard', topic: 'loops',
    prompt: 'What is the tight time complexity of building a binary heap bottom-up (`heapify`)?',
    code: 'for i in range(n // 2 - 1, -1, -1):\n    sift_down(arr, i)',
    options: ['O(n)', 'O(n log n)', 'O(n²)', 'O(log n)'], answer: 0,
    explanation: 'Most nodes sit near the leaves and sift down only 0–1 levels; the sum converges to `O(n)`.',
  },
  {
    id: 'dsa-hard-2', subject: 'dsa', difficulty: 'hard', topic: 'functions',
    prompt: 'Master Theorem: solve `T(n) = 2T(n/2) + n log n`.',
    code: 'T(n) = 2 * T(n / 2) + n * log(n)',
    options: ['Θ(n log n)', 'Θ(n log² n)', 'Θ(n²)', 'Θ(n)'], answer: 1,
    explanation: 'Extended Master Theorem (Case 2 with `k = 1`): `f(n) = Θ(n^(log_2 2) log^1 n)` → `Θ(n log² n)`.',
  },
  {
    id: 'dsa-hard-3', subject: 'dsa', difficulty: 'hard', topic: 'lists',
    prompt: 'Why does Dijkstra’s algorithm fail with negative edge weights?',
    code: 'A --(5)--> B, A --(2)--> C, C --(-10)--> B',
    options: ['Infinite loop always', 'Assumes popped min-distance node cannot be improved later', 'Needs sorting', 'Only works on trees'], answer: 1,
    explanation: 'Dijkstra greedily finalizes the closest unvisited node, assuming future paths can only add non-negative cost.',
  },
  {
    id: 'dsa-hard-4', subject: 'dsa', difficulty: 'hard', topic: 'lists',
    prompt: 'QuickSort with Lomuto partition choosing the last element on an already-sorted array takes:',
    code: 'pivot = arr[hi]; // arr = [1, 2, 3, ..., n]',
    options: ['O(n)', 'O(n log n)', 'O(n²)', 'O(log n)'], answer: 2,
    explanation: 'Every partition splits `(n - 1)` vs `0`, causing recursion depth `n` and `O(n²)` total comparisons.',
  },
];

export const SUBJECT_LABEL: Record<ChallengeSubject, string> = {
  python: 'Python',
  javascript: 'JavaScript',
  java: 'Java',
  cpp: 'C / C++',
  sql: 'SQL & DB',
  dsa: 'DSA',
};

export function getChallengeSet(
  difficulty: 'standard' | 'intermediate' | 'hard',
  topicFocus = 'all',
  subject: ChallengeSubject = 'python',
): ChallengeQuestion[] {
  if (difficulty === 'standard') return [];
  const bySubj = hardQuestions.filter((q) => q.subject === subject && q.difficulty === difficulty);
  const pool = bySubj.length ? bySubj : hardQuestions.filter((q) => q.subject === subject);
  if (topicFocus === 'all') return pool;
  const exact = pool.filter((q) => q.topic === topicFocus);
  return exact.length >= 2 ? exact : [...exact, ...pool.filter((q) => q.topic !== topicFocus)];
}
