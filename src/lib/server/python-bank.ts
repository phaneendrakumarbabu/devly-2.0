function task(code: string, options: string[], key: number, explanation: string, prompt = 'What does this print?') {
  return { code, options, key, explanation, prompt };
}

export const bank = [
  [
    task('print(2 + 3 * 4)', ['20','14','24'], 1, 'Multiply 3 by 4 before adding 2.'),
    task('print(17 % 5)', ['2','3','5'], 0, 'Three groups of five leave two.'),
    task('print(23 __ 4)', ['%','/','//'], 2, 'Whole-number division drops the fractional part here.', 'Fill the gap to print 5.'),
    task('print((8 + 4) // 3)', ['4','9','6'], 0, 'The parentheses give 12, then divide by 3.'),
    task('minutes = 125\nprint(minutes __ 60)', ['//','%','*'], 1, 'The remainder after two full hours is 5.', 'Choose the operator for leftover minutes.'),
    task('print(5 * 2 + 7)', ['45','17','19'], 1, 'Multiply five by two, then add seven.'),
    task('print(29 % 6)', ['4','6','5'], 2, 'Four groups of six leave five.'),
  ],
  [
    task('x = 5\nprint(x > 5)', ['True','False','5'], 1, 'Strictly greater excludes equality.'),
    task('print(2 < 3 and 4 < 1)', ['True','1','False'], 2, 'The second comparison fails.'),
    task('age = 18\nprint(age __ 18)', ['>=','>','!='], 0, 'The boundary is included with >=.', 'Allow everyone aged 18 or older.'),
    task('x = -3\nprint(x < 0 or x > 9)', ['False','True','None'], 1, 'The first condition is enough for or.'),
    task('x = 6\nprint(x > 0 __ x < 10)', ['or','==','and'], 2, 'Both bounds must hold for an integer to be in range.', 'Choose the logical operator that requires both conditions to be true.'),
    task('x = 8\nprint(x <= 8)', ['True','False','8'], 0, 'Less than or equal includes 8.'),
    task('print(6 < 3 or 1 < 2)', ['False','True','None'], 1, 'The second comparison is true.'),
  ],
  [
    task('print(list(range(3)))', ['[1, 2, 3]','[0, 1, 2, 3]','[0, 1, 2]'], 2, 'Stop just before 3.'),
    task('s = 1\nfor n in [2, 3]:\n    s += n\nprint(s)', ['6','5','3'], 0, 'Start with 1 and add 2, then 3.'),
    task('print(list(range(2, 8, 2)))', ['[2, 4, 6, 8]','[2, 4, 6]','[2, 3, 4]'], 1, 'Step by two and exclude 8.'),
    task('for i in range(1, __):\n    print(i)', ['3','2','4'], 2, 'The stop value must be one past 3.', 'Print 1, 2 and 3 on separate lines.'),
    task('s = 0\nfor i in range(4):\n    s += i\nprint(s)', ['6','10','4'], 0, 'Add 0, 1, 2 and 3.'),
    task('print(list(range(3, 6)))', ['[3, 4, 5]','[3, 4, 5, 6]','[4, 5]'], 0, 'Include 3 through 5.'),
    task('s = 2\nfor n in [3, 5]:\n    s += n\nprint(s)', ['8','7','10'], 2, 'Add 3 and 5 to the initial 2.'),
  ],
  [
    task('print([10, 20, 30][1])', ['20','10','30'], 0, 'Index 1 means the second item.'),
    task('print([1, 2, 3, 4][1:3])', ['[1, 2]','[2, 3]','[2, 3, 4]'], 1, 'Include indexes 1 and 2 only.'),
    task('values = [7, 2, 9]\nprint(values[__])', ['0','-2','-1'], 2, 'Index -1 follows the end of a nonempty list.', 'Always select the last item in a nonempty list.'),
    task('print([4, 5, 6, 7][:2])', ['[4, 5]','[5, 6]','[4, 5, 6]'], 0, 'The slice starts at zero and stops before 2.'),
    task('a = [2, 4]\na.append(8)\nprint(a[0] + a[-1])', ['6','10','12'], 1, 'After appending 8, the first and last items are 2 and 8.'),
    task('print([9, 6, 3][2])', ['9','6','3'], 2, 'The third item has index 2.'),
    task('print([2, 4, 6, 8][2:4])', ['[6, 8]','[4, 6]','[4, 6, 8]'], 0, 'Select items at indexes 2 and 3.'),
  ],
];

