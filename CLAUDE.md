# Katantra

Grammars as data, one engine, and built files that other projects copy in. README.md has the layout, spec/ the format.

## Rules
- Push straight to `main`.
- **Everything we know about a language belongs here**, and apps use it (the owner, 2026-12-26). docs/plan.md has the test for
  what is about the language and what is an app's own, and what has yet to move.
- **The engine is written here**, and Nabu runs `engine/src` as it is: this repository is its submodule (`packages/katantra` there, its
  ADR 0195). A change of behaviour is checked by the vectors here, then by Nabu's own tests, in the pull request there that names
  the commit.
- **What is said of a language is written here**: all of `languages/`, `schemes/`, `keyboards/`, `characters/`, `numbers/`, `words/`, `vectors/`
  and their schemas. Nabu, number-compare, glossword and transliterasi-jawa edit them in place, in their submodules. A project that holds a copy edits that and brings the edits back
  (`vendor.py save --to` this checkout; then `npm test`, push, `vendor.py update --from` it there).
- `languages/<lang>/notes/rules.md` says how its rules were settled; read it before changing them, and add what a change settles.
  They were written while Nabu's courses were: "the course" is Nabu's, "ADR 0158" is in Nabu's docs/adr/, "the owner" is ours.
- Issues about a language or the engine are filed here, whichever project found them (the owner, 2026-12-26), labelled `lang:<code>`. One
  that also needs work in an app has an issue there too, linked. Those moved from Nabu on 2026-12-26 give Nabu's old paths.
- `npm run notes [lang]` writes the other notes (phrases, verbs, nominals) and the vectors that pin them, by `tools/notes/<lang>-*.ts`.
  Run it after changing a rule, and read every change: a vector that moves is a claim about the language. `npm test` fails while they
  are stale. `vectors/realise-chg.json` and `spell-chg.json` are made of what Nabu's course writes, by a script there.
- An orthography says what is so (`variants`: these spellings are one word), never what an app does about it (accept, note,
  refuse, how a slip is scored).
- Data never needs the engine, and the engine never names a language: no list of letters, endings or ids in code.
- What ships depends on nothing. No runtime dependencies, no `Intl`, no I/O, no clock, no global state in `engine/src`;
  standard library only in `python/katantra.py` (quickjs-ng optional) and `tools/vendor.py`.
- The vectors are the contract. New behaviour gets a vector; never change one to make an engine pass.
- A change old engines would misread raises `FORMAT` (engine/src/grammar.ts) and `spec/README.md` says how.
- A word the tables should not have: mend the grammar. Only where that must wait, name it in `tables.yaml` with why.
- The grammars are CC BY 4.0, the owner's own. Data by others stays out of them, whatever its licence. It goes in
  files of its own that name it (`characters/`, `numbers/`, `words/`). Never text from a
  copyrighted book; facts cited by author, year and page are fine.
- NFC; invisible characters as `\u` escapes; BCP 47 tags with the script. Never cut or count text by code point.

## Commands
- `npm test`: everything (about 80 s). Alone: `npm run typecheck | check | vectors | notes -- --check | build`.
- `node tools/vectors.ts spell/uz`: the vectors whose id has that in it.
- `npm run transforms -- <commit>`: transforms/ from cldr-rbt, where they are written (network).
- `npm run characters`: the tables of Chinese characters from Unihan, OpenCC and CLDR, each pinned (network).
- `node tools/build.ts --only jv,uz`: a `dist/` of some languages.
- The Python tests read `dist/`, so build first; `pip install quickjs-ng` or the engine's are skipped.
- `node tools/build.ts --source`: `dist-source/`, only what ships as it is written, in a second (what `vendor.py --from` a
  checkout makes).
- `dist/` and `dist-source/` are never committed.
