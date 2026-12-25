# Tables

Every complete word that a grammar's rules make of its lexicon, written out. A program that looks words up needs these and
nothing else.

The files are UTF-8, NFC, with a tab between cells, a line feed after each line and a first line of names. No cell holds
a tab or a line feed, and nothing is quoted: split at the two characters. Turn quoting off in a CSV reader, and do not
split with a function that also breaks lines at U+2028 or U+0085. Rows stand in the lexicon's order.

**`tables/<language>/forms.tsv`**

| Column | Example | |
| --- | --- | --- |
| `lexeme` | `kitob` | The entry, without `lexeme:` |
| `pos` | `NOUN` | UD |
| `features` | `Case=Loc\|Number=Plur` | UD, sorted by name; empty where it has none |
| `made` | `kitob pl loc` | The lexemes it is made of, in the order they are written, zeros too |
| `form` | `kitob+lar+da` | The lexical form (rules.md); empty where the entry only states spellings |
| one per orthography | `китобларда` | Its spellings with `\|` between, the usual one first; empty where it states none |

A column with a `#` (`hbo-Hebr/tiberian#vocalized`) is a marked layer of the orthography before it.

**`tables/<language>/lexemes.tsv`**: `lexeme`, `pos`, and a `gloss:<language>` for each language glossed in.

One spelling is often several rows, and those are its analyses. Words with a clitic that the grammar joins to any word
(Hebrew's ו, Arabic's و) are not listed with it.

## What is left out

`manifest.json` says for each language which lexemes have no word of their own (`without`: suffixed pronouns, mostly),
which have more than were followed (`truncated`), and what was left out on purpose (`leftOut`).

The last comes from `tables.yaml`. The rules still let some words through that the language does not have, and each entry
there names a set of them and says why. It is a list of debts, not of exceptions: when a grammar is mended the entry
leaves nothing out, and the build stops until it is taken away. The engine's `words` does not read it.
