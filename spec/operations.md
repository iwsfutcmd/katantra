# Operations

A request is an object with `op` and its arguments, and an answer is JSON. In the engine, `createHost()` gives `open`,
`ask` and `call` (text in, text out: `{"ok": true, "result": …}` or `{"ok": false, "error": "…"}`). From TypeScript,
`openGrammar(file, overlay?)` gives words, spelling, sound and readings as typed functions, and is the simpler way; the rest are
functions the engine exports, given the grammar's `language`.

`lang` is the id of an open grammar. In its place, an operation on words (but `words` and `gloss-label`, which need an
open grammar) takes `language` and `lexicon` whole, or `lang` and a `lexicon` to run its rules over.

A *cell* is an object of UD values, `{"Case": "Dat"}`. A *lexeme of a word* is `{"lexeme": "lexeme:kitob", "base": true}`,
with `feats` where it chooses a value. A *word of a phrase* is `{"n": 1, "lexemes": […], "head": 2, "rel": "amod"}`.
Operations marked † answer `{"ok": true, "value": …}` or `{"ok": false, "error": {"kind": …}}`: that a word cannot be
made is an answer, not a failure.

## Words

| `op` | Arguments | Answer |
| --- | --- | --- |
| `words` | `lang`, `lexeme`, `budget`? | `{words: [{lexemes, feats, realisation}], truncated}`: every complete word the rules make of a lexeme |
| `realise-token` † | `lexemes` | One word from its lexemes, in the order they are written: `form`, `feats`, `steps` (each rule taken), `alternatives`, `missing` |
| `realise` † | `lexeme`, `cell` | The word of a lexeme in a cell |
| `paradigm` | `lexeme`, `cells` | Each cell with what `realise` answers |
| `composites` | | The lexicon with its composite lexemes worked out |
| `atoms` | | Each lexeme's allomorphs and each rule's branches, where there is more than one |
| `registers` | `of`: lists of lexemes | For each list, the registers all of its lexemes are said in, as the language lists them; `null` where that is every one, `[]` where they share none |
| `gloss-label` | `lang`, `realises`? or `feats`?, `label`? (an entry's own) | The Leipzig label |

`words` gives what the rules allow, and a rule that is too loose allows too much. tables.md lists what is known of that.

Options of `realise-token`, `realise`, `paradigm`, `token-morphs`, `find-heads`, `place-heads`, `phrase-atoms`, `disagreements` and the `phrase-…` operations
(`realise-phrase` takes `blocking` alone): `strict` (a cell no rule speaks of is refused, not given the bare
stem), `blocking: false` (as if no form were listed: *goed*), `pinned: false`, `spellings: false` (pass over forms that
state a spelling only), `word` (one word of a phrase, from 0), `next` and `nextText` (the word after it), `context`,
`variant`, `unsaid`, `rivals` (`realise-token`: the word with a different allomorph of its base or an affix, or with a sound change omitted). `RealiseOptions` in the engine describes each.

## Phrases

| `op` | Arguments | Answer |
| --- | --- | --- |
| `realise-phrase` † | `words` | Each word as it stands in the phrase: agreement, government, what is dropped |
| `find-heads` † | `words` | `{found, unsettled, shared?}`: the head and relation of each word that states none, an owner too where its noun is a subject by it (apc *bet Rami kbir*); what could not be settled; and the words, found or stated, that two heads share (one subject of two verbs) |
| `place-heads` | `words` | `{placed, open}`: the head and relation of each word that agrees with its host (an article, an adjective, a preposition of its noun's case) or stands at a side of it as its `case` (a preposition or postposition whose noun shows none: es *en la mesa*, uz *osh uchun*; not one that holds its own pronoun: apc *3andi*), or that its rule names (`among`) and gives no other way to stand than at one side (lzh 其, always an owner; never a conjunction) and states none, by its place beside it; and those another reading suits as well (grc ὁ ἀνὴρ σοφός ἐστιν), with the nouns they could be of. Give each word the head `find-heads` found, and `apart: true` where a mark parts it from the word before |
| `phrase-atoms` | `words` | `[{atom, by, n, with, feature?, value?, meaning?, endings?, noun?}]`: each place the words use a rule of a phrase, by relation and feature: a value word `n` shares with its host or has from its subject (`phrase:amod\|Gender`, `phrase:nsubj\|Person`; `by` is `agrees` or `marks`), a value its relation gives it (`phrase:nsubj\|as`), a side it stands on (`phrase:amod\|at`), or which of two cases its preposition gives it by meaning (`phrase:case\|motion`; `by` is `chooses`, `meaning` is `goal`: a language's `choices`, its words' `governs`; only where two words choose alike). A value is listed only where the word would be written otherwise with another. `with` is the word that decides it, `endings` the lexemes that bring it, and `noun` whether that word's own value can be read off its form by what agrees with it: es *casa* `shows` its gender, *mano* `misleads`, *noche* `hides` it. Give each word its head first (`find-heads`, `place-heads`) |
| `disagreements` | `words` | `[{n, head, rel, from, error}]`: each adjective between an article or a preposition (`from`) and its noun (`head`) that the two refuse as it is written (bar *'s kloans Haus*) |
| `phrase-variants` † | `words`, `open`? | Every order and choice of words that says the same |
| `phrase-swaps` † | `words`, `n` | What may stand in place of word `n`, with all that changes with it |
| `phrase-puts` † | `words`, `n`, `lexemes`, `tries`? | The same for lexemes given |
| `frame-roles` | `lang`, `lexeme`, `written`? | The role each slot of a verb's frame plays |

## Sentences

[sentences.md](sentences.md) says what each part means.

| `op` | Arguments | Answer |
| --- | --- | --- |
| `sentence-swaps` | `lang`, `orthography`, `layer`?, `schemes`?, `sentences`, `swaps`: `[{sentence, n, kind, lexemes?, tries?, most?}]` | For each swap †, `{made, refused}`: the new sentences, written whole, and those that cannot be written, with why |
| `sentence-variants` | `lang`, `orthography`, `layer`?, `sentences`, `of`? (the sentences asked about, from 0), `open`? | For each sentence †, the other ways to say it: `[{text, words: [{n, text}]}]` |

## Spelling, sound, readings

`orthography` is an id, found in any open grammar, or an orthography given whole.

| `op` | Arguments | Answer |
| --- | --- | --- |
| `spell` | `orthography`, `form`, `layer`?, `notation`? (in place of the language's), `rivals`? | `{spelling, alternatives: [{spelling, by}], atoms?, rivals?}`. `atoms`: each place a rule took where another rule would take the same text, or where one that says where it applies competes only with being left out (Hebrew's final letters). With `scheme` for `orthography`, the reading. With `rivals: true`, what it would be by one who leaves a rule out: `{rule, spelling}` for each place a rule that says where it applies (`after`, `before`, `at`) took; with one of its alternatives there in place of `true`, of that spelling. A rival may hold a sign the orthography does not write. |
| `token-morphs` | `lang`, `orthography`, `lexemes`, `surface` | The letters each lexeme writes in a written word, or null |
| `sound-read` | `orthography`, `text` | `{sites, syllables, stressed}`: the places where the text's spelling leaves something open, and its stress |
| `sound-compare` | `orthography`, `expected`, `typed`, `forms`? (the forms the word stands in, for `freeIn`) | `{same, free, differs, sounds}`: said alike, spelled freely, where they differ, and what each says |
| `sound-spellings` | `orthography`, `text`, `forms`? | Other ways to write what it says |
| `reading-spells` | `scheme`, `reading`, `spelling` | Whether, and by which correspondences, the spelling writes the reading |
| `reading-variants`, `reading-open` | `scheme`, `reading`, `spelling`? | Readings written the same, and the places the script leaves open |
| `rewrite` | `scheme`, `to`, `text`, `take`? | A reading as its sounds (`to: ipa`), in Latin letters (`latin`), as its word is spelled (`spelling`) or cited (`citation`), or the reading of a written word (`reading`), where the scheme states it. `take`: ids of alternatives, `["waw"]`. With `statement` for `scheme` and `to`, by rules given whole. |

## A sentence written

| `op` | Arguments | Answer |
| --- | --- | --- |
| `enclitic` | `lang`, `lexemes`, `form`, `free`? | Whether a realised word is enclitic, and the form it is written from: `{enclitic, form}` |
| `write-beside` | `orthography`, `layer`?, `words`: `[{form or spelled, enclitic?, contexts?, joined?}]` | Each word as its neighbours call for: `{spelling, by, plain?}`, or null for one with `spelled: null`. `spelled` is `spell`'s answer; `joined`: the next word follows with no mark between. `by`: the variations taken; `plain`: the spelling without the optional ones |
| `write-varies` | `orthography`, `layer`? | `{ids, settled}`: the variations a sentence chooses, and whether `writing.beside` says where each of them stands |
| `write-choose` | `orthography`, `layer`?, `spelled`, `takes` | Of `spelled`'s spellings the one that takes the variations `takes` asks for, the earlier first, and no other: `{spelling, by}` |
| `write-sentence` | `orthography`, `words`: `[{text, opening?, closing?, bound?}]`, `wordMark`? | `{text, words: [{text, capitalised, tail, binds}]}`: the words with the orthography's marks, spaces, joins and capitals. `opening`, `closing`: plain marks (`. , ? ! :`), written as the orthography writes them |
| `write-never` | `orthography`, `word`, `next` | Whether the orthography never writes the two side by side |

## Text

| `op` | Arguments | Answer |
| --- | --- | --- |
| `graphemes` | `text` | Its grapheme clusters (UAX #29) |
| `case-fold` | `text`, `locale` | Folded by the locale's rules: Turkish, Azerbaijani and Lithuanian have their own |
| `unicode-set` | `set` | The members of a UnicodeSet of the kind the data uses, in order |

These are here so that an engine needs neither ICU nor `Intl`, and gives the same answer on every host.
