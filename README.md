# Katantra

Grammars as data, and one small engine that runs them. Phonology, morphology, syntax and spelling for 22 languages, in
their own scripts, for any project to copy in.

*Kātantra* (कातन्त्र, "small treatise") is a Sanskrit grammar that made Pāṇini's shorter and easier to use.

## What you can take

| | Needs | For |
| --- | --- | --- |
| `tables/<lang>/` | nothing: TSV | Looking words up: every form, its analysis, its spelling in each script |
| `grammar/<lang>.json` | an engine | Everything the rules say, in one file |
| `engine/katantra.mjs` | any JavaScript runtime | Inflecting words no table has, phrases, comparing sounds. One file, 140 KB, no dependencies. |
| `engine/src/` | a TypeScript project | The engine as it is written, no dependencies either, for a project that builds its own and takes only what it uses |
| `engine/katantra.iife.js` | an embedded runtime | The same for a host with no modules, asked in JSON |
| `languages/<lang>/` | a YAML reader | The sources as they are written, comments and all, for a project that adds to them |
| `python/katantra.py` | Python 3.10 | Reads the tables with the standard library; runs the engine if `quickjs-ng` is installed |

There is no package to depend on. A project copies the files it uses and commits them, with a lock that says which release
they are from:

```sh
npm ci && npm run build     # writes dist/, about a minute
python3 tools/vendor.py add --from dist --to ../my-project/vendor/katantra --languages jv uz --parts tables python
python3 ../my-project/vendor/katantra/vendor.py check     # the script goes along; `update --from` takes a newer build
```

Two projects, or two parts of one, can hold different releases side by side: nothing is global.

```python
from katantra import Tables

for word in Tables("vendor/katantra/tables/uz").analyse("китобимда"):
    print(word.lexeme, dict(word.features), word.gloss())
```

```ts
import { openGrammar } from "./vendor/katantra/engine/katantra.mjs";

const uz = openGrammar(JSON.parse(text), { lexemes: [{ id: "lexeme:daraxt", pos: "NOUN", gloss: { en: "tree" }, form: "daraxt" }] });
if (uz.ok) for (const w of uz.value.words("daraxt").words) console.log(uz.value.spell("uz-Cyrl/standard", w.realisation.form).spelling);
```

## The languages

Fully described: Levantine and Modern Standard Arabic (`apc`, `arb`), Bavarian (`bar`), Chagatai (`chg`), Spanish (`es`),
Persian (`fa`), Ancient Greek (`grc`), Biblical Hebrew (`hbo`), Javanese (`jv`), Literary Chinese (`lzh`), Manchu (`mnc`),
Marathi (`mr`), Slovak (`sk`), Toki Pona (`tok`), Uzbek (`uz`), Cantonese (`yue`). Spelling only: `ar`, `en`, `ltc`, `tg`, `tr`, `zh`.

The lexicons are a course's worth each, about 110 to 790 words. **Every grammar is a draft**: much of it was written by a language
model from reference grammars, and REVIEW in the data marks what waits for a decision.

## How it is laid out

- `languages/`, `schemes/`: the grammars, in YAML. `keyboards/`: where keys are. `characters/`: tables of Chinese characters. `numbers/`: number words, 0 to 100. `words/`: lists of words, with counts, spellings and translations. `transforms/`: script to script, in CLDR's format. `schemas/`: what they may say. `vectors/`: what they must give. `languages/<lang>/notes/`: how the rules were settled (`rules.md`), and what they give, laid out for a reviewer.
- `engine/`: the TypeScript engine. `python/`: the reader. `tables.yaml`: words the tables leave out.
- `spec/`: what the data means, enough to write an engine in another language. `docs/plan.md`: what comes next.

## Katantra and Nabu

The engine and everything said of a language are written here, and Nabu copies them in. Most changes to a language come with the
lesson that needed them, so a copy may be edited and its edits brought back, merged with what has changed here since:

```sh
python3 packages/katantra/vendor.py save --to ../katantra       # in Nabu; then here: npm test, commit, push
python3 packages/katantra/vendor.py update --from ../katantra   # in Nabu: its copy is of that commit
```

After a change to a language's rules, `npm run notes <lang>` writes its tables and vectors again.

## Licences

Code is MIT or Apache-2.0, as you choose. Grammars, tables, schemas and vectors are CC0: take a table and ship it, with
no notice to carry. The tables in `characters/` are not: they are made from Unihan (Unicode-3.0) and OpenCC (Apache-2.0),
and no grammar needs them. The number words in `numbers/` are CC BY-SA 4.0, since
many come from Wiktionary, and some from CLDR (Unicode-3.0): `numbers/README.md`. Each list in `words/` names its own
licence, and `transforms/` are Unicode-3.0. The engine holds `unicode-segmenter` (MIT) and says so where it does.
