# transforms/

Rule-based transforms between scripts, in CLDR's format, which ICU and ICU4X run: Javanese in Latin (PUJL), in JGST and in aksara
Jawa so far. `docs/<id>.md` has each one's sources, decisions and limits, `tests/<id>.txt` its test cases (source, tab, expected).

A copy of [cldr-rbt](https://github.com/iwsfutcmd/cldr-rbt) at the commit in `source.json`, where they are written and tested on
their way to CLDR. Change them there, then `npm run transforms -- <commit>` here. Unicode-3.0 (`LICENSE-UNICODE`), as CLDR's data.
