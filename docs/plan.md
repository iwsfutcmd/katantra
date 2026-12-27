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

1. **Nearly all of the data is here** (2026-12-26), and how a reading is said (2026-12-27: `rewrites` in `schemes/`, for the four
   schemes something says aloud), how words change beside each other, and how a sentence is made from another (spec/sentences.md).
   Which words to try and which sentences to teach stay Nabu's.
   - Not stated anywhere yet: how the other schemes' readings are said (Pinyin, Baxter, Möllendorff, Schluessel, PUJL, the
     Persian and Marathi transcriptions).
   - Nabu's docs/rules/*-closed.md stay there: they say in what order its courses teach the closed classes.
2. **It is written here** (2026-12-26). Nabu has this repository as a submodule and edits it in place. One script is
   still there: the one that makes Chagatai's vectors of the words its course writes.
3. **The other projects' data is here** (2026-12-26): number-compare's number words (`numbers/`), transliterasi-jawa's word lists
   and the owner's rulings on Javanese spelling (`words/jv/`), glossword's translations (`words/en/`), cldr-rbt's transforms
   (`transforms/`, a pinned copy: they are written there, on their way to CLDR). What comes from Wiktionary, Wikimedia (CC BY-SA) or
   Leipzig (CC BY) keeps its licence, in files of its own.
4. **transliterasi-jawa asks it.** The aksara of an inflected word depend on where its root ends, which the spelling alone
   does not show. The two agree on 1,386 of the 1,498 Javanese words in the table (2026-12-25). Most of the rest are words
   whose root the package cannot see: ꦲꦤꦏ꧀ꦏꦸ *anakku* begins with ha because *anak* is a native word.
5. **glossword** can take the forms of a clue's word from the tables.
6. **What still reads grammar outside the engine**: Nabu's Python passes over a word whose head is two verbs' to share before it asks
   for heads, and works out a course's speech levels itself.
7. **The debts in `tables.yaml`**, each mended in its grammar.
8. **Releases**: a tag builds `dist/`, tests it and attaches it as one .zip, which `vendor.py --from` takes.
