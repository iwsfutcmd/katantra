# Katantra

Grammars as data, one engine, and built files that other projects copy in. README.md has the layout, spec/ the format.

## Rules
- Push straight to `main`.
- **Until Nabu switches over, Nabu is the source** of `languages/`, `schemes/`, `schemas/`, `vectors/`,
  `engine/src/{lexicon,project}/` and `engine/src/text/unicode-set.ts`. Never edit them here: change Nabu (by its own
  rules) and run `node tools/sync-nabu.ts ../nabu`. Everything else is written here.
- Data never needs the engine, and the engine never names a language: no list of letters, endings or ids in code.
- What ships depends on nothing. No runtime dependencies, no `Intl`, no I/O, no clock, no global state in `engine/src`;
  standard library only in `python/katantra.py` (quickjs-ng optional) and `tools/vendor.py`.
- The vectors are the contract. New behaviour gets a vector; never change one to make an engine pass.
- A change old engines would misread raises `FORMAT` (engine/src/grammar.ts) and `spec/README.md` says how.
- A word the tables should not have: mend the grammar. Only where that must wait, name it in `tables.yaml` with why.
- Third-party data under a licence that asks anything (CC BY, CC BY-SA) stays out: the data is CC0. Never text from a
  copyrighted book; facts cited by author, year and page are fine.
- NFC; invisible characters as `\u` escapes; BCP 47 tags with the script. Never cut or count text by code point.

## Commands
- `npm test`: everything (about 80 s). Alone: `npm run typecheck | check | vectors | build`.
- `node tools/vectors.ts spell/uz`: the vectors whose id has that in it.
- `node tools/build.ts --only jv,uz`: a `dist/` of some languages.
- The Python tests read `dist/`, so build first; `pip install quickjs-ng` or the engine's are skipped.
- `dist/` is never committed.
