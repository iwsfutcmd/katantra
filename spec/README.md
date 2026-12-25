# The Katantra format, version 1

A grammar is data: one JSON file a language, which says how its words are built, joined and written. This folder says
what the data means, so that an engine can be written in any language. The engine in `engine/` is one such.

- [rules.md](rules.md): lexical forms, the two pattern languages, and the order rules run in
- [operations.md](operations.md): what an engine answers
- [tables.md](tables.md): the tables, for programs with no engine

**The schemas** (`schemas/`, JSON Schema 2020-12) are the reference for every field: each has a description of what it
does. **The vectors** (`vectors/`) are the contract: where this text and a vector disagree, the vector is right.

## A grammar file

`grammar/<id>.json` is complete by itself: nothing in it is a path or an address to fetch.

| Key | What it holds |
| --- | --- |
| `format` | 1. An engine refuses a number it does not know. |
| `id` | The language: ISO 639-3, or 639-1 where BCP 47 prefers it (`uz`, `yue`, `lzh`) |
| `version` | The release it came with |
| `language` | How words are built: categories, features, stems, allomorphs' conditions, sound changes, phrases (`language.schema.json`). Absent where only the spelling is described. |
| `lexicon` | Its lexemes, affixes and clitics among them (`lexicon.schema.json`). Absent with `language`. |
| `orthographies` | By id (`uz-Cyrl/standard`), how each writes a form and what its letters say (`orthography.schema.json`) |
| `schemes` | By id, ways to write a reading: Jyutping, Tiberian (`reading-scheme.schema.json`) |
| `glossLabels` | The Leipzig abbreviations of feature values |

- Text is NFC. Categories, features and relations are Universal Dependencies'. Language tags are BCP 47 and always name
  the script where text is meant (`apc-Arab`), and the direction of text is read from the script, never the language.
- An id (`lexeme:kitob`, `rule:uz-voicing`, `uz-Cyrl/standard`) is stable: it may be kept by programs.
- `status: draft` and REVIEW in the data mean what they say. No grammar here has been signed off by a specialist yet.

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

- `writing.beside`, `writing.never` and `writing.space` (how words change beside each other: Greek's grave, *de el* →
  *del*) are carried in the data, and this engine does not run them. Nabu does, in its own code. Their patterns are
  regular expressions over the word in NFD, and two of them use a lookahead (`(?!…)`), so they are not yet in either
  pattern language of rules.md. They will move here with a vector file, and the lookaheads will go.
