# Forms, patterns and rules

## Lexical forms

A lexeme's `form` is written in its language's *notation*: ordinary letters, chosen by the grammar, that say more than
any one orthography does. The orthographies' `spell` rules write it. In a form:

- `+` is where an affix joins, `=` where a clitic does, and a space parts the words of a phrase;
- `notation.sets` names sets of letters or of marks (`{C}`, `{V}`), each a UnicodeSet: characters, ranges, `{strings}`,
  `\u` escapes; no properties (`\p{…}`) and no set operations;
- `notation.vowels` and `notation.none` are the marks of the *vowel slot*, where a script writes vowels as marks;
- a Semitic verb's form is its radicals, Form and vowels, from which `stems` builds each stem.

## How a word is made

A word is a list of lexemes in the order they are written, one of them its `base`. In a language that states `requires`
each lexeme brings values (`realises`), a zero one too, and a word that lacks a value its category requires is
*incomplete* (`missing`): it is no word to write.

1. **Belonging.** Each lexeme's `on` is read off the finished word: the side it stands on, the part of speech and values
   it needs. No feature is brought twice, and all are said in a register in common.
2. **Blocking.** The most specific `forms` entry of the base for the cell wins over the rules.
3. **The stem**, by the first `stems` entry that fits, or the form itself.
4. **The affixes**: the first rule of `realisation` whose `when` holds, block by block; then each other lexeme's
   allomorph, the first of `allomorphs` whose `after` and `before` hold.
5. **Sound changes**: `phonology`, in order, each once over the whole form. Accent and stress rules stand in the same list.
6. **Spelling**, by an orthography, is asked for apart.

An exponent or allomorph that begins with a carrier (a modifier letter: the tatweel ـ) puts its marks on the letter it joins.

## Patterns over sounds: `phonology`, `endsIn`, `startsIn`

These see *units*: a letter together with its set of marks, or a boundary. The order of marks never matters.

| Written | Matches |
| --- | --- |
| a letter | that letter with no marks |
| `{name}`, `[…]` | one letter of a set |
| `.` | any letter |
| marks after one of these | exactly those marks; a set of marks, one of them; `*`, any marks |
| `+` | a boundary, a clitic's `=` too |
| `+?` | a boundary or nothing |
| `#` | a word's edge: the form's start or end, or beside `=` |

There is no alternation and no repetition: `after` and `before` take a list, of which any may hold.

A rewrite (`find`, then `to` or `map`; `after`, `before`, `at`, `when`) is applied once. Places are looked for from left
to right, and do not overlap; every condition is judged on the form as it was before the rewrite. At a place the
longest match whose conditions hold is taken.

`to` writes the span again. Its *n*th set, `.` or `+?` is what the *n*th of `find` matched. Marks on a copied letter
replace its vowel slot and leave its other marks; `∅` empties the slot. `map` changes letters and leaves marks.

Stress marks are not seen by a letter whose marks do not name them.

## Patterns over spelling: `spell`

These see characters: the form in NFC (in NFD with `decompose`), each letter's marks in the order `notation.order`
gives. `+` and `=` are taken out first, unless the statement has `boundaries: true`; then its rules see them, and what is
left of them is taken out at the end. The result is NFC.

| Written | Matches |
| --- | --- |
| a character | itself; `\` before a sign of this table makes it a character |
| `{name}`, `[…]` | one member of a set, the longest first. The statement's own sets come before the notation's. |
| `( … \| … )` | one of the alternatives, the first that leads to a match |
| `?`, `*` | the piece before it once or not at all; any number of times. As much as can be is taken. |
| `^`, `$` | a word's start, its end: nothing stands there but a space or the form's edge |

There are no lookaheads, no classes such as `\w`, and no back references. `after` and `before` hold where the text beside
the match can be matched, up to it, in any way; with `at: start` the `after` begins at a word's start, and with
`at: end` the `before` ends at a word's end. Without them `at` ties the match itself.

The rules run in order, each at every place from left to right, places not overlapping, conditions judged on the text as
it was before the rule. In `to`, the *k*th `{name}` is what the *k*th `{name}` of `find` matched, or its last.
`map` gives the whole match another text, and leaves alone one it does not list.

**Free spellings.** Where a rule has `alternatives`, any place may take one of them for `to`. The spelling is the one that
takes every `to`. The others are listed with the ids they took: where two ways lead to one text, the one with the fewest.
No more than 4,096 are followed. `beside: true` marks a choice the words around make, not the writer.

## Sound and readings

An orthography's `sound` with its `correspondences` says what each spelling may say and what the script leaves out, so that
two spellings can be compared by sound. A scheme's `correspondences` do the same between a reading and the spelling of
the orthography it reads (`of`). `kind: fixed` is a difference of spelling only, `free` one that both are right.
