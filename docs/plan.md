# What comes next

1. **Nabu uses it.** Nabu copies the engine and its grammars in with `tools/vendor.py`, its pipeline and player call them,
   and its own copies go. From then on the grammars are changed here. A pull request on Nabu's stack.
2. **transliterasi-jawa asks it.** The aksara of an inflected word depend on where its root ends, which the spelling alone
   does not show. The two agree on 1,386 of the 1,498 Javanese words in the table (2026-12-25). Most of the rest are words
   whose root the package cannot see: ꦲꦤꦏ꧀ꦏꦸ *anakku* begins with ha because *anak* is a native word.
3. **glossword** can take the forms of a clue's word from the tables.
4. **Sandhi** (`writing`): from Nabu's Python into the engine, with vectors and without lookaheads (spec/README.md, Open).
5. **The debts in `tables.yaml`**, each mended in its grammar.
6. **Releases**: a tag builds `dist/`, tests it and attaches it as one .zip, which `vendor.py --from` takes.

Not taken over: Nabu's steps for normalizing typed text, its OpenCC and Unihan tables, and its notes on each language's
rules (docs/rules/).
