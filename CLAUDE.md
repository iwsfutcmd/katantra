# Katantra

Grammars as data, one engine, and built files that other projects copy in. README.md has the layout, spec/ the format.

## Rules
- Changes land by pull request, stacked: "Pull requests" below. Never push to `main`.
- **Everything we know about a language belongs here**, and apps use it (the owner, 2026-12-26). docs/plan.md has the test for
  what is about the language and what is an app's own, and what has yet to move.
- **The engine is written here**, and Nabu runs `engine/src` as it is: this repository is its submodule (`packages/katantra` there, its
  ADR 0195). A change of behaviour is checked here, by the vectors and by `texts/`; Nabu's own tests run in the pull request there
  that names the commit.
- **What is said of a language is written here**: all of `languages/`, `schemes/`, `keyboards/`, `characters/`, `numbers/`, `words/`, `vectors/`
  and their schemas. Nabu, number-compare, glossword and transliterasi-jawa edit them in place, in their submodules. A project that holds a copy edits that and brings the edits back
  (`vendor.py save --to` this checkout; then `npm test`, push, `vendor.py update --from` it there).
- `languages/<lang>/notes/rules.md` says how its rules were settled; read it before changing them, and add what a change settles.
  They were written while Nabu's courses were: "the course" is Nabu's, "ADR 0158" is in Nabu's docs/adr/, "the owner" is ours. Counts in them are of the day they were written.
- Issues about a language or the engine are filed here, whichever project found them (the owner, 2026-12-26), labelled `lang:<code>`. One
  that also needs work in an app has an issue there too, linked. Those moved from Nabu on 2026-12-26 give Nabu's old paths.
- `npm run notes [lang]` writes the other notes (phrases, verbs, nominals) and the vectors that pin them, by `tools/notes/<lang>-*.ts`.
  Run it after changing a rule, and read every change: a vector that moves is a claim about the language. `npm test` fails while they
  are stale. `vectors/realise-chg.json` and `spell-chg.json` are made of what Nabu's course writes, by a script there.
- An orthography says what is so (`variants`: these spellings are one word), never what an app does about it (accept, note,
  refuse, how a slip is scored).
- Data never needs the engine, and the engine never names a language: no list of letters, endings or ids in code.
- What ships depends on nothing. No runtime dependencies, no `Intl`, no I/O, no clock, no global state in `engine/src`;
  standard library only in `python/katantra.py` (quickjs-ng optional) and `tools/vendor.py`.
- `texts/` holds 32,000 sentences the rules must make as they are written (its README). `npm run texts` checks them; where a change is
  meant, `npm run texts -- --write`, and read what moved. A lexeme renamed is renamed there too. What an engine or a rule change does
  to words and sentences no file pins: `npm run changes`, before every pull request that has one; say in its body what it showed.
- The vectors are the contract. New behaviour gets a vector; never change one to make an engine pass.
- A change old engines would misread raises `FORMAT` (engine/src/grammar.ts) and `spec/README.md` says how.
- A word the tables should not have: mend the grammar. Only where that must wait, name it in `tables.yaml` with why.
- The grammars are CC BY 4.0, the owner's own. Data by others stays out of them, whatever its licence. It goes in
  files of its own that name it (`characters/`, `numbers/`, `words/`). Never text from a
  copyrighted book; facts cited by author, year and page are fine.
- NFC; invisible characters as `\u` escapes; BCP 47 tags with the script. Never cut or count text by code point.

## The linguistics library
The owner's grammars and dictionaries, to settle a form, a paradigm or a claim before it goes in as a fact. They are read through the
client in the owner's private `iwsfutcmd/bookshelf` repository, beside this checkout or beside whatever project this is a submodule of
(or `BOOKSHELF_DIR`). In a cloud session, `add_repo` it, in an environment that has the relay's key (a network secret). Pull it first: its
catalogue grows.

    tools/library find <words>              # search the catalogue: title, author, language
    tools/library toc <path>
    tools/library text <path> --pages N-M   # also the notes this repository cites, `nabu/notes/<lang>/<name>.md`
    tools/library page <path> <n>           # a page image
    tools/library evict                     # empty the local cache when done

- Read-only. A scan with no text yet: look at its pages (`page`), or read it from bookshelf (`distill`), which keeps the text in the
  library for the next reader, by the rules there.
- Follow "Answering questions" in bookshelf's CLAUDE.md: only the pages needed, the printed page cited, every non-Latin form checked on
  the page image, `_personal` never touched.
- **This repository is public.** What goes in is the fact and its citation (author, year, page): never a book's text, its example
  sentences or definitions, a page image or a file. The key is the client's: never print, copy or commit it.

## Pull requests
As in Nabu (the owner, 2026-12-29).

- Push a branch, open a pull request on top of the open stack, leave merging to the owner. One deliverable each; one that finishes
  an issue says `Closes #N`. `npm test` passes before each push.
- **Stack by default**, dependent or not: a new one's base is the head branch of the top of the open stack, and only the lowest
  targets `main`. Stacks are GitHub's own (REST only). Look right before opening one, not at the session's start: a stack is open
  while any of its pull requests is (`gh api 'repos/iwsfutcmd/katantra/pulls?state=open'`).
  - Its number: `gh api repos/iwsfutcmd/katantra/stacks --jq '.[] | select(.open) | .number'` (`number`, not `id`).
  - Merge its top branch into yours, open yours on it, then append it:
    `echo '{"pull_requests":[<n>]}' | gh api -X POST repos/iwsfutcmd/katantra/stacks/<number>/add --input -`.
  - No stack open: base on the newest open pull request and make one of the two (`POST .../stacks`, the bottom first); with none
    open, target `main`. Never start a second stack while one is open: parallel sessions all append to the one.
  - One in a stack cannot change its base (`POST .../stacks/<number>/unstack` first). When a lower branch moves, merge it upward
    branch by branch, and push each by itself, lowest first. Never rebase or force-push a pushed branch.
  - Straight onto `main` only for a good reason, said in the body.
  - `Closes #N` fires only for the lowest: close the others' issues by hand once merged, with a comment naming the pull request.
- **A draft is not ready to merge.** Take one out of draft as soon as `npm test` passes and you have read what `npm run changes` shows:
  that is what decides here, and it never waits for Nabu. Nabu's pull request waits for this one, since it names a commit of this
  `main`; a wait both ways is a circle (the owner, 2026-12-30). Where Nabu must change too (a lexeme renamed, a `FORMAT`), open that pull
  request there as a draft, link the two, and say here what it needs.
- Watch one you opened until it is merged or closed, and mend what its CI finds with a new commit.

## Commands
- `npm test`: everything (about two minutes). Alone: `npm run typecheck | check | vectors | texts | notes -- --check | build`.
- `npm run changes [-- --since <commit>] [lang]`: what the rules made there and make here, and what differs. Minutes for every
  language, seconds for one.
- `npm run neighbours [lang]`: where a lexeme's form is chosen by another lexeme of its word (Nabu's ADR 0167: none should be; #9).
  `tools/neighbours.json` has each language's count, which may only fall; after a conversion, `npm run neighbours -- --write`.
- `npm run codegen`: engine/src/generated from schemas/, after a change there. CI checks it; `npm test` does not.
- `node --test engine/test/*.test.ts`: the engine alone, on small grammars made up in the tests (seconds). What a real language does is a
  vector or a text; what no language here shows is a test there.
- `node tools/vectors.ts spell/uz`: the vectors whose id has that in it.
- `npm run transforms -- <commit>`: transforms/ from cldr-rbt, where they are written (network).
- `npm run characters`: the tables of Chinese characters from Unihan, OpenCC and CLDR, each pinned (network).
- `node tools/build.ts --only jv,uz`: a `dist/` of some languages.
- The Python tests read `dist/`, so build first; `pip install quickjs-ng` or the engine's are skipped.
- `node tools/build.ts --source`: `dist-source/`, only what ships as it is written, in a second (what `vendor.py --from` a
  checkout makes).
- `dist/` and `dist-source/` are never committed.
