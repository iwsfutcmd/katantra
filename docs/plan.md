# What comes next

**The aim** (the owner, 2026-12-26): "Katantra should have *all* the info we have about a given language. The idea is, apps
like Nabu *use* the data in Katantra to make a language learning app. But all of the information *about* languages lives
in Katantra."

The test for a piece of data: is it true of the language whoever asks, or a choice an app made?

| Katantra: about the language | The app's own |
|---|---|
| words, meanings, forms, rules, frames, semantic classes | which words are taught, in what order, in what sentences |
| orthographies, spelling variants, optional marks, punctuation, letters | whether a variant is accepted, noted or refused |
| endings whose exchange changes the meaning | how a slip is scored |
| readings, vocalized spellings, reading schemes, transliteration | which reading a learner sees, and when it fades |
| number words, names, word lists with counts | clips, voices, speech models, pictures, fonts |
| what the rules rest on: sources, notes, rulings | courses' review state |

1. **All of it is here.** The sync still leaves out what Nabu knows of a language outside the grammars: docs/rules/, the variants and contrasts inside a profile's `match`
   and `normalize`, the Unihan and OpenCC tables, keyboard layouts.
2. **It is written here.** Words, rules, gloss labels and vocalizations are (2026-12-26): Nabu holds a copy, which its tools
   edit and `vendor.py save` brings back. Next, Nabu's profiles/ (what they say of the language), profiles/schemes/ and
   conformance/, which `tools/sync-nabu.ts` still copies here from there.
3. **The other projects' data comes in**: number-compare's number words, transliterasi-jawa's word lists and murda and
   swara lists, cldr-rbt's transforms, glossword's lexicon.tsv. What comes from Wiktionary, Wikimedia (CC BY-SA) or Leipzig
   (CC BY) keeps its licence, in files of its own: it cannot be made CC0.
4. **transliterasi-jawa asks it.** The aksara of an inflected word depend on where its root ends, which the spelling alone
   does not show. The two agree on 1,386 of the 1,498 Javanese words in the table (2026-12-25). Most of the rest are words
   whose root the package cannot see: ꦲꦤꦏ꧀ꦏꦸ *anakku* begins with ha because *anak* is a native word.
5. **glossword** can take the forms of a clue's word from the tables.
6. **Sandhi** (`writing`): from Nabu's Python into the engine, with vectors and without lookaheads (spec/README.md, Open).
7. **The debts in `tables.yaml`**, each mended in its grammar.
8. **Releases**: a tag builds `dist/`, tests it and attaches it as one .zip, which `vendor.py --from` takes.
