"""Reads Katantra's built files. One file to copy, for Python 3.10 or later.

`Tables` needs nothing but this file and a language's tables:

    tables = Tables("vendor/katantra/tables/uz")
    for word in tables.analyse("китобим"):
        print(word.lexeme, word.features, word.gloss())

`Engine` inflects words that no table holds. It needs the one-file engine beside the grammars, and a JavaScript runtime
in Python: `pip install quickjs-ng`, a wheel that depends on nothing itself.

    engine = Engine("vendor/katantra/engine/katantra.iife.js")
    engine.open("vendor/katantra/grammar/uz.json", lexemes=[{"id": "lexeme:daraxt", "pos": "NOUN", "form": "daraxt"}])
    engine.words("uz", "daraxt")

Text is compared in NFC and is never cut or counted by code point here.
"""

# SPDX-License-Identifier: MIT OR Apache-2.0
from __future__ import annotations

import json
import unicodedata
from collections.abc import Callable, Iterable, Iterator, Mapping, Sequence
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

#: The format of the built files this reads.
FORMAT = 2


def nfc(text: str) -> str:
    return unicodedata.normalize("NFC", text)


@dataclass(frozen=True)
class Word:
    """A row of a language's forms: one word, and what it is."""

    lexeme: str
    pos: str
    #: Its values, by UD's names: {"Case": "Nom", "Person[psor]": "1"}.
    features: Mapping[str, str]
    #: The lexemes it is made of, in the order they are written; a zero one is named too.
    made: tuple[str, ...]
    #: Its lexical form, with its boundaries: + before an affix, = before a clitic.
    form: str
    #: By orthography (`uz-Cyrl/standard`) or its layer (`hbo-Hebr/tiberian#vocalized`): the usual spelling, then the free ones.
    spellings: Mapping[str, tuple[str, ...]]
    glosses: Mapping[str, str] = field(default_factory=dict)

    def gloss(self, language: str = "en") -> str | None:
        return self.glosses.get(language)

    def spelled(self, orthography: str) -> str | None:
        """The usual spelling in an orthography, where it has one."""
        written = self.spellings.get(orthography, ())
        return written[0] if written else None


def _rows(path: Path) -> Iterator[list[str]]:
    # Split at the line feed alone: str.splitlines also breaks at characters a text may hold.
    for line in path.read_text(encoding="utf-8").split("\n"):
        if line:
            yield line.split("\t")


class Tables:
    """A language's tables, opened from their folder (`tables/<language>`).

    `key` says when two spellings are one, for `analyse`: NFC by default, so a capital or a missing mark is another
    spelling. Pass your own to fold them (case by the language's own rules: Turkish and Azerbaijani have their own i).
    """

    def __init__(self, folder: str | Path, key: Callable[[str], str] = nfc) -> None:
        folder = Path(folder)
        self._key = key
        lexemes = _rows(folder / "lexemes.tsv")
        languages = [c.removeprefix("gloss:") for c in next(lexemes)[2:]]
        glosses = {row[0]: {g: t for g, t in zip(languages, row[2:], strict=True) if t} for row in lexemes}
        forms = _rows(folder / "forms.tsv")
        #: The orthographies and layers its words are spelled in.
        self.orthographies: tuple[str, ...] = tuple(next(forms)[5:])
        self.words: list[Word] = []
        self._spelled: dict[str, list[tuple[str, Word]]] = {}
        self._of: dict[str, list[Word]] = {}
        for lexeme, pos, features, made, form, *written in forms:
            word = Word(
                lexeme=lexeme,
                pos=pos,
                features=dict(f.split("=", 1) for f in features.split("|")) if features else {},
                made=tuple(made.split(" ")),
                form=form,
                spellings={
                    o: tuple(w.split("|"))
                    for o, w in zip(self.orthographies, written, strict=True)
                    if w
                },
                glosses=glosses.get(lexeme, {}),
            )
            self.words.append(word)
            self._of.setdefault(lexeme, []).append(word)
            for orthography, spellings in word.spellings.items():
                for spelling in dict.fromkeys(key(s) for s in spellings):
                    self._spelled.setdefault(spelling, []).append((orthography, word))

    def analyse(self, text: str, orthography: str | None = None) -> list[Word]:
        """Every word written so, in any orthography or in the one named."""
        found = self._spelled.get(self._key(nfc(text)), [])
        out: list[Word] = []
        for where, word in found:
            if (orthography is None or where == orthography) and not any(w is word for w in out):
                out.append(word)
        return out

    def forms(self, lexeme: str, features: Mapping[str, str] | None = None) -> list[Word]:
        """A lexeme's words that have every value of `features`."""
        wanted = dict(features or {})
        return [
            w
            for w in self._of.get(lexeme.removeprefix("lexeme:"), [])
            if all(w.features.get(k) == v for k, v in wanted.items())
        ]


class EngineError(Exception):
    """The engine could not answer a request."""


class Engine:
    """The engine, run by QuickJS inside the process. Use one from one thread."""

    def __init__(self, path: str | Path) -> None:
        import quickjs  # quickjs-ng

        self._js = quickjs.Context()
        self._js.eval(Path(path).read_text(encoding="utf-8") + ";globalThis.host = katantra.createHost();")
        self._call = self._js.eval("(request) => host.call(request)")
        self._open = self._js.eval(
            "(grammar, overlay) => { try { return JSON.stringify({ok: true, result: host.open(grammar, overlay || undefined)}); }"
            " catch (e) { return JSON.stringify({ok: false, error: e.message}); } }"
        )

    @staticmethod
    def _answer(text: str) -> Any:
        answer = json.loads(text)
        if not answer["ok"]:
            raise EngineError(answer["error"])
        return answer["result"]

    def open(self, grammar: str | Path, lexemes: Iterable[Mapping[str, Any]] = ()) -> str:
        """Opens a grammar file, with words of your own added to its lexicon. Gives the language's id."""
        own = list(lexemes)
        text = Path(grammar).read_text(encoding="utf-8")
        return str(self._answer(self._open(text, json.dumps({"lexemes": own}) if own else "")))

    def ask(self, op: str, /, **arguments: Any) -> Any:
        """One operation, by the name and with the arguments spec/operations.md gives it."""
        return self._answer(self._call(json.dumps({**arguments, "op": op})))

    def words(self, language: str, lexeme: str) -> list[dict[str, Any]]:
        """Every complete word the rules make of a lexeme."""
        return list(self.ask("words", lang=language, lexeme=lexeme)["words"])

    def word(self, language: str, lexemes: Sequence[Mapping[str, Any]]) -> dict[str, Any]:
        """A word made of its lexemes, in the order they are written; one of several marks its `base`."""
        made = self.ask("realise-token", lang=language, lexemes=list(lexemes))
        if not made["ok"]:
            raise EngineError(json.dumps(made["error"], ensure_ascii=False))
        return dict(made["value"])

    def spell(self, orthography: str, form: str, layer: str | None = None) -> str:
        asked = {"orthography": orthography, "form": form, **({"layer": layer} if layer else {})}
        return str(self.ask("spell", **asked)["spelling"])
