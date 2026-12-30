# Texts

Sentences the rules are held to: 32,000, in the fifteen languages that have a course in [Nabu](https://github.com/iwsfutcmd/nabu),
in every orthography each is written in. They are for testing: nothing here ships, and no grammar needs it.

    npm run texts              # every language's, a minute
    npm run texts es sk        # these languages'
    npm run texts -- --write   # writes what the rules say now into the files: read the change before committing it

## What is checked

- **Every word** is what its lexemes make, spelled as it is written, in each orthography whose `spell` the grammar states. A text
  is compared as the orthography's `folds` and `marks` have it (a vowel mark left out is no other word); a layer (`~vocalized`) letter
  for letter.
- Its lexemes make the same word **in whatever order** they are given, and the word lacks no value it needs.
- **Every head** is the one stated, or the one the file says the rules find.
- No phrase is refused, and no adjective disagrees.
- What makes little sense by a frame is known to.

A failure says that a sentence people write is no longer made, or is now made otherwise. Either the change is wrong, or the sentence is, or
it is meant: then `--write`, and the difference in the file is what a reviewer reads.

`npm run changes` goes further: it runs the rules at another commit and here, and shows which words of the lexicons, which other ways to say
a sentence and which sentences made from one came out differently.

## The format

`texts/<language>/<source>.txt`, UTF-8 and NFC, invisible characters as `\u200c`. Lines that open with `%` say where the sentences are from and
their licence. Then a block for each sentence, an empty line between:

    # s.u22.21
    es-Latn/standard: {Sé} {hablar} {español}.
    = *saber,pres.1sg *hablar,inf>1:xcomp *español,sg~2:obj

- `#`: its name, then what is known to be odd of it: `unspelled` (a word is not what the rules write), `refused`, `disagrees`, `order`,
  `incomplete`, `frame` (a slot of a frame unfilled or filled wrongly), `absurd`. One that is no longer so is a failure too, so the list only shrinks.
- A line for each orthography, or a layer of one (`apc-Arab/standard~vocalized`), each word in braces. What stands outside them is no word.
- `=`: the words, in the notation of the notes. A word's lexemes are joined by commas, `*` marks its base, `@` the values one chooses
  (`ha@Gender=Neut;Number=Sing`), `!` a context it stands in (`!pause`). `>2:obj` states that it depends on word 2 as its object; `~2:obj` is
  what the rules find by themselves.

An orthography that parts a sentence into other words has a block of its own by the same name.

## Where they are from

`nabu.txt` is a course's sentences, stories and test sentences, drafted by a language model and awaiting native review as the courses are: that the
rules make a sentence does not show it is good. They are **CC BY-SA 4.0**, as the courses. In Nabu, `nabu texts courses/<id>` writes the file again
when a course has grown; then `npm run texts -- --write` here. A lexeme renamed here is renamed in these files too.

Sentences from elsewhere go in a file of their own beside it, which says whose they are and their licence. Nothing from a copyrighted book.
