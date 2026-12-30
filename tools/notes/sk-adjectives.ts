/** The table of what sk's adjectives make sense of (languages/sk/notes/adjectives.md) and its vectors. Written by tools/notes.ts. */
import { writeAdjectives } from "../adjectives.ts";

writeAdjectives("sk", "sk-Latn/standard", "Left with no frame, as they are said of nearly anything: *dobrý, zlý, nový, starý, veľký, malý, pekný, krásny, výborný, celý, budúci, minulý*, the ordinals, and those of set phrases (*rád, zdravotný, jedálny*).", [
  ["predicate", "*cibuľa,nom.sg *byť,pres,3sg *lacný,fs.nom", 1, ["káva", "sestra"], "after byť, which has the subject: what has a price, no person"],
  ["attribute", "*chcieť,pres,1sg *modrý,ns.dir *auto,acc.sg", 3, ["kreslo", "leto"], "before its noun: a colour, no season"],
  ["light", "*jablko,nom.sg *byť,pres,3sg *ľahký,ns.dir", 1, ["pivo", "mesto"], "light, easy: no town"],
  ["unframed", "*cibuľa,nom.sg *byť,pres,3sg *dobrý,fs.nom", 1, ["káva", "sestra"], "good has no frame"],
]);
