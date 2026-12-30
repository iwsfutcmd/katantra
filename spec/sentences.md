# Sentences made from sentences

*The house is big* says how to write *the water is cold*, once the words are changed: in Spanish *el agua*, not *la agua*. An
engine takes a body of sentences and a word to put in another's place, and answers the whole new sentence, or why there is
none. It never guesses: where the rules leave something open, it is written as the body writes it, and where the body does
not show it either, the sentence is refused.

Which words to try, which of the sentences to keep and what they are for are the asker's. An engine knows nothing of what a
learner has been taught.

## The body

`sentences` is a list, each a list of what stands in it, in order:

- a **word**: `{"text": "agua", "lexemes": […], "head": 3, "rel": "nsubj"}`. `lexemes`, `head` and `rel` are a phrase's
  (operations.md). The words are numbered from 1, whatever stands between them.
  Beside them: `form`, its lexical form, for a sentence the rules do not make as a phrase; `contexts`, what it stands in that no word shows (`pause`);
  `readings`, by scheme.
- **what is between words**: `{"text": " "}`, `{"text": "?"}`. A run of spaces is one, and so is a run of marks.

The whole body is given at once, since each sentence is written with what the others show. A body of one sentence is one too: then only
what the rules settle can be written.

## A swap

`{"sentence": 0, "n": 1, "kind": "grammatical"}` puts in word 1's place each word that says the same but for what its head
marks: a pronoun for a pronoun. Both are of a closed class: they bring a value or make a category, or the language's `closed` names them.
`"kind": "lexical"` puts each of `lexemes`, words of other meanings. `tries` says how many of them, of those that could stand
there, the merge is asked for, and `most` how many of the sentences it makes are written.

What agrees with the word, is governed by it or stands before it is made again (`phrase-swaps`, `phrase-puts`). Then
each word that changed is written:

1. **As the body writes it**, where it does: the same lexemes with the same form. Of several ways, first one spelled as `spell` has it,
   then the commonest, in the case (capital or small) of the word it replaces. A word standing in one of its `contexts` is never copied from.
2. **As `spell` writes it**, where the body does not.
3. **A capital that is a word's own** (Slovak *Slovenka*, inside a sentence and never written small) is not given to the word put in its place.
   A capital the old word had for opening its sentence is: whatever stands there takes it, in the locale of the orthography's `case`
   (*Una jaba*, *Un agua*), and a word left out passes it to the next. An orthography that gives sentences no capital
   (`capitalise: false`) has only words' own.
4. **As its neighbours call for**, where the orthography has variations marked `beside`. If `writing.beside` says where each stands, by it, the
   words on either side too; if not, only as the body writes the two together.

Each answer has:

| Key | |
| --- | --- |
| `lexeme` | what was put in |
| `chosen` | the values it chooses there, where it is put in once for each: Slovak *on* with one number and with the other (*on je*, *oni sú*) |
| `text` | the sentence |
| `words` | the words not written as before: `n`, `text`, `uncapitalised` (its text without the capital its place gave it, where it gave one), `lexemes`, `form`, and `readings` in each of the schemes asked for |
| `added` | lexemes the merge brought to other words |
| `absurd` | true where the frame of a verb, or of an adjective the word is described by or said to be, says that it makes little sense: grammatical all the same |
| `differs` | words the body writes as `spell` does not |
| `variants` | the other ways to say it: `text`, `uncapitalised` (the text without the capitals given, where any was), and `words` written otherwise (`n`, `text`, `uncapitalised`), `null` for one left out |

A swap that the merge makes and nothing can write is in `refused`, with `why`:

| `why` | |
| --- | --- |
| `context` | the rules do not make the word in the context it stands in |
| `spelling` | the orthography has no `spell`, and the body does not write the word |
| `case` | the word replaced has a capital that is neither its own nor its place's, and the body writes the new one only small |
| `beside` | a neighbour chooses a spelling, `writing.beside` does not say how, and the body never writes two such words together |
| `before` | the word before is written in several ways (Slovak *v*, *vo*), and the body does not show which goes before this one |
| `never` | the orthography never writes two of its words side by side (Spanish *de el*) |

## Variants

`sentence-variants` answers, for each sentence, every other order and choice of words that says the same (`phrase-variants`), written. A
word is written as the body writes its lexemes, else as `spell` does, and then only where the word it replaces was written so.
Beside a word left out or written otherwise, a word has a new neighbour and takes the spelling `writing.beside` calls for (Greek *τίνες ἐσμὲν ἡμεῖς*, *τίνες ἐσμέν*).
A variant without its first word opens with a capital where the sentence did (*Yo bebí agua*, *Bebí agua*). With `open`, words take each value that nothing in the sentence settles: *ana* "I" in Arabic, a man or a woman. A sentence
put together by a swap has its variants with `open`. `said` gives, for each sentence asked for, what it was asked by, `{lang, text}` or `null`: a demonstrative then
also changes places with one of another distance (UD `Deixis`, `DeixisRef`), or of its own where both glosses have the same in brackets, where the two glosses in that language share a sense the text writes and the text
does not say what the first gloss has in brackets (Javanese *kuwi* and *kaé* for "that", not for "that (near you)"). One the sentence
already writes is never put in: it sets the two apart. A demonstrative
with a `Person` of its own stays where the sentence may speak of the same one elsewhere: it stands twice, or a noun or a name stands before it. A variant that would set two
words side by side that `writing.never` keeps apart is left out.
