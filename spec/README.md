# The Katantra format, version 1

A grammar is data: one JSON file a language, which says how its words are built, joined and written. This folder says
what the data means, so that an engine can be written in any language. The engine in `engine/` is one such.

- [rules.md](rules.md): lexical forms, the two pattern languages, and the order rules run in
- [operations.md](operations.md): what an engine answers
- [sentences.md](sentences.md): sentences made from sentences, written whole
- [sound.md](sound.md): what an orthography writes of the sound, and what it loses
- [tables.md](tables.md): the tables, for programs with no engine

**The schemas** (`schemas/`, JSON Schema 2020-12) are the reference for every field: each has a description of what it
does. **The vectors** (`vectors/`) are the contract: where this text and a vector disagree, the vector is right.

Much of the schemas, comments and notes was written in Nabu, which this repository was part of. There, "ADR 0158", "gameplan"
and "Nabu's docs/…" are in [its docs/](https://github.com/iwsfutcmd/nabu/tree/main/docs); "a profile" is an orthography, "core" or
"@nabu/core" is this engine, and "core-cli" is Nabu's way to call it. The compiler, bundles, courses, cards, grading and the `nabu`
command are Nabu's: what is said of them is what one app does with the data.

## A grammar file

`grammar/<id>.json` is complete by itself: nothing in it is a path or an address to fetch.

| Key | What it holds |
| --- | --- |
| `format` | 1. An engine refuses a number it does not know. |
| `id` | The language: ISO 639-3, or 639-1 where BCP 47 prefers it (`uz`, `yue`, `lzh`) |
| `version` | The release it came with |
| `language` | How words are built: categories, features, stems, allomorphs' conditions, sound changes, phrases (`language.schema.json`). Absent where only the spelling is described. |
| `lexicon` | Its lexemes, affixes and clitics among them (`lexicon.schema.json`). Absent with `language`. |
| `orthographies` | By id (`uz-Cyrl/standard`), how each writes a form, what its letters say, and which spellings are the same word (below; `orthography.schema.json`) |
| `schemes` | By id, ways to write a reading, and how one is said: Jyutping, Tiberian (`reading-scheme.schema.json`) |
| `glossLabels` | The Leipzig abbreviations of feature values |

- Text is NFC. Categories, features and relations are Universal Dependencies'. Language tags are BCP 47 and always name
  the script where text is meant (`apc-Arab`), and the direction of text is read from the script, never the language.
- An id (`lexeme:kitob`, `rule:uz-voicing`, `uz-Cyrl/standard`) is stable: it may be kept by programs.
- `status: draft` and REVIEW in the data mean what they say. No grammar here has been signed off by a specialist yet.

## An orthography

Beside how it spells a form (`spell`) and what its letters say (`sound`), an orthography says when two spellings are the same:

| Key | Two texts that differ so are | Example |
| --- | --- | --- |
| `folds` | the same text | a tatweel left out; Arabic *kaf* for Persian *kaf*; `xue2` for `xué` |
| `variants` | the same word, spelled otherwise | an alif with its hamza or without |
| `marks` | the same word, with fewer marks: all of `optional`, or those a text leaves out | *marḥabā* with or without its *fatha* |
| `joins` | the same words, written together or apart | Arabizi *el shay*, *elshay*, *esh shay* |
| `contrasts` | **not** the same word, however close | Uzbek *kitobim* "my book", *kitobing* "your book" |

`signs` and `subjoins` say which signs of an abugida stand for letters, and `shapes` which letters are one letter in two
shapes. These are facts of the writing. What a program makes of them is its own: a search may pass over every variant,
and a teacher may note some and refuse others. The engine reads `spell`, `sound`, `stress` and `correspondences`, with `case`; it does not compare texts by
the keys above yet.

## Beside the grammars

`keyboards/<id>.yaml` says where a layout's keys are. `characters/<id>.json` holds tables of characters made from Unihan and
OpenCC: readings, variant forms, characters only Simplified Chinese uses; and `full-stops.json`, the mark that ends a sentence in each script. Each names its source and its licence, which is not
the grammars' (`characters/README.md`).

`numbers/<id>.json` holds a language's number words from 0 to 100, for many languages with no grammar here: each `text` in the script
of its `tag`, `latin` in Latin letters, `strict` letter for letter where that differs, and `also` its other forms. In a file whose
`tag` is Latin script `latin` is left out where it is the `text`; in any other, a word without it has no known reading. `built`
marks what no source gives in that form. Prasun's file is
`prn_.json`, since Windows can have no `prn.json`: go by the `id` inside. A tag with `-x-proto` is a reconstructed language's. CC BY-SA 4.0 (`numbers/README.md`).

`words/<id>/` holds lists of a language's words as TSV, and `lists.json` what each column is and each list's licence
(`words/README.md`). `transforms/` holds transforms between scripts in CLDR's XML, for ICU or ICU4X (`transforms/README.md`).

**Versions.** `format` grows only when a file no longer means to an old engine what it means to a new one: a key an old
engine would pass over wrongly counts, a word more in a lexicon does not. Releases are numbered apart from it. A release
holds data, engine and tables that were tested together.

**Words of one's own** are entries of the lexicon's shape given to the engine beside the file (an overlay), never edits
to a copied file. An overlay cannot replace an entry.

## Vectors

Each file of `vectors/` is `{"$comment", "vectors": [...]}`, and each vector `{"id", "op", "args", "expected" | "error"}`:
with every grammar open, ask `op` with `args` (operations.md).

- `expected` is compared key by key: an object may answer more keys than are expected, at any depth; an array has the
  same length and order. `null` expects null or nothing.
- `error` is a part of the message with which the engine refuses. The rest of the message is free.
- `note` says why the vector is there, and is not read.

## Open

- `writing` (how a sentence is written from its words: its spaces, marks and capitals, and how words change beside each other: Greek's
  grave, *de el* → *del*; what a sentence opens with: *¿*) are carried in the data, and this engine does not run them. Nabu does, in its pipeline. Their patterns are
  regular expressions over the word in NFD, and two of them use a lookahead (`(?!…)`), so they are not yet in either
  pattern language of rules.md. They will move here with a vector file, and the lookaheads will go.
