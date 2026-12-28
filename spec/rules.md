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

One with `stored: true` reads a sign a stem's own form stores (uz siŋĭl, singlim). Asked for a form with `blocking: false`, the
engine passes it over, as it does a class and a listed form: singilim, which a learner builds who does not know the word.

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
| `{=name}` | what the last `{name}` before it in the pattern took, again (in a `find`): `{C}{=C}` is a doubled consonant |
| `( … \| … )` | one of the alternatives, the first that leads to a match |
| `?`, `*` | the piece before it once or not at all; any number of times. As much as can be is taken. |
| `^`, `$` | a word's start, its end: nothing stands there but a space or the form's edge |

There are no lookaheads, no classes such as `\w`, and no back references but `{=name}`. `after` and `before` hold where the text beside
the match can be matched, up to it, in any way; with `at: start` the `after` begins at a word's start, and with
`at: end` the `before` ends at a word's end. Without them `at` ties the match itself.

The rules run in order, each at every place from left to right, places not overlapping, conditions judged on the text as
it was before the rule. In `to`, the *k*th `{name}` is what the *k*th `{name}` of `find` matched, or its last.
`map` gives the whole match another text, and leaves alone one it does not list.

**Free spellings.** Where a rule has `alternatives`, any place may take one of them for `to`. The spelling is the one that
takes every `to`. The others are listed with the ids they took: where two ways lead to one text, the one with the fewest.
No more than 4,096 are followed. `beside: true` marks a choice the words around make, not the writer.

## A text rewritten: `rewrites`

A scheme's `rewrites` are the same rules over a text that is no lexical form: a reading made into its sounds in IPA, its Latin
letters, its word's spelling or its citation form, and a pointed word made into its reading. `+` and `=` are signs like any
other there, and the sets are the statement's own. In order:

1. `fold`: the text is case-folded in that locale. It is then in NFC, or in NFD with `decompose`.
2. `takes`: the whole text must be `pieces`, one after another. If not it is refused, with the place where it stops being
   that, and `else`. So a letter the scheme does not have, or a vowel whose length no one marked, is an error, never a guess.
3. `rules`, each as in `spell`. Where one has `alternatives`, its `to` is written, unless the asker takes one by its id.
4. In `ipa` alone, a tone the rules leave as the scheme writes it (`tones.marks`) becomes its contour in tone letters, from
   `tones.values`; after a sound of `checkedAfter`, its `checked` contour.

The result is NFC. A voice's own symbols (an eSpeak table, a model's phones) are not here: they are made from the IPA by
whoever has the voice.

## A sentence written: `writing`

An orthography's `writing` says how words become a sentence. Its patterns are those of `spell` (with its own `sets`), found anywhere in the
word unless tied by `^` and `$`; the word and the pattern are both decomposed (NFD), so a mark stands apart from its letter. Where a pattern
says what must be there (`matches`), `except` beside it says what must not.

**Which spelling (`beside`).** A `spell` alternative marked `beside: true` is chosen by the words around it. Each entry names one (`take`) and
when it is taken: what the word is (`matches`, `except`, `enclitic`, `context`) and what stands beside it (`previous`, `next`: `word`,
`enclitic`, `matches`, `except`). Neighbours are read as they are spelled alone; of a neighbour written as several words, the one that stands
beside. Of the word's spellings the one is written whose variations are all asked for, an earlier entry outweighing every later one. An
enclitic that takes an `orthotone` variation counts as a word of its own, to itself and to its neighbours. An `optional` variation is
written, and the spelling without it is right too (`plain`).

**The sentence.** Words stand with `space` between them (or the asker's own mark), but where a `join` is written: at the first word's end, or,
`bound`, in place of the space. `punctuation` says what each mark is written as, `opens` what a sentence opens with by the mark that closes
it. A sentence's first letter is a capital in the locale of the orthography's `case`, unless `capitalise` is false. `never` lists pairs that
are not written side by side: something else is said there.

## Sound and readings

An orthography's `sound` with its `correspondences` says what each spelling may say and what the script leaves out, so that
two spellings can be compared by sound. A scheme's `correspondences` do the same between a reading and the spelling of
the orthography it reads (`of`). `kind: fixed` is a difference of spelling only, `free` one that both are right.
