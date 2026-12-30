/** The table of what grc's adjectives make sense of (languages/grc/notes/adjectives.md) and its vectors. Written by tools/notes.ts. */
import { writeAdjectives } from "../adjectives.ts";

writeAdjectives("grc", "grc-Grek/polytonic", "Left with no frame: *ἄλλος, ἴσος, διπλοῦς* and the ordinals, said of anything, and Ἀθηναῖος. *Χρυσοῦς* takes gods, people and animals, since a statue of one is golden; *ἀληθής* a person who tells the truth.", [
  ["predicate", "*ho,ms.nom *adelphos,nom.sg *sophos,ms.nom *eimi,pres,3sg", 2, ["philos", "peripatos"], "with εἰμί: wise, a person"],
  ["attribute", "*lego,pres,1sg *ho,fs.dat *sophos,fs.dat *gyne,dat.sg", 4, ["adelphe", "trapeza"], "between article and noun, whatever its case"],
  ["golden", "*ho,fs.nom *trapeza,nom.sg *chrysous,fs.nom *eimi,pres,3sg", 2, ["oikia", "nyx"], "golden: no night"],
]);
