# Katantra

Grammars as data, one engine, and built files that other projects copy in. README.md has the layout, spec/ the format.

## Rules
- Push straight to `main`.
- **Everything we know about a language belongs here**, and apps use it (the owner, 2026-12-26). docs/plan.md has the test for
  what is about the language and what is an app's own, and what has yet to move.
- **The engine is written here**, and Nabu copies `engine/src` in (`packages/katantra` there). A change of behaviour is
  checked by the vectors here, then by Nabu's own tests: build, `vendor.py update` in a Nabu branch, and open its PR.
- **The words and rules are written here**: `languages/<lang>/{language,lexemes}.yaml`, `vocalizations/`, the gloss labels and
  their schemas. A project that changes them beside its own work edits its copy and brings the edits back
  (`vendor.py save --to` this checkout; then `npm test`, push, `vendor.py update --from` it there).
- **Until they move, Nabu is the source of the rest**: `languages/<lang>/orthographies/`, `schemes/`, their two schemas and
  `vectors/`. Never edit those here: change Nabu and run `node tools/sync-nabu.ts ../nabu`.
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
- `node tools/build.ts --source`: `dist-source/`, only what ships as it is written, in a second (what `vendor.py --from` a
  checkout makes).
- `dist/` and `dist-source/` are never committed.
