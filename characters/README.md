# Tables of characters

The tables of Chinese characters are generated from published data by `npm run characters` (`tools/characters.ts`); each file names its source and
licence. **What comes from OpenCC and Unihan is not CC BY** as the grammars are: whoever ships one ships its notice.

| File | What it says | From | Licence |
| --- | --- | --- | --- |
| `hans-only.json` | Characters only Simplified Chinese uses | OpenCC | Apache-2.0 (`LICENSE-APACHE`) |
| `hk-tw-variants.json` | Forms of one character that Hong Kong and Taiwan standards differ in | OpenCC | Apache-2.0 (`LICENSE-APACHE`) |
| `jyutping-ime.json` | Characters' readings in Jyutping | Unihan | Unicode-3.0 (`LICENSE-UNICODE`) |
| `full-stops.json` | The mark that ends a sentence in each script, and in a language that has its own | written here, after the Unicode Standard | CC BY 4.0 |

OpenCC is by Carbo Kuo and contributors.
