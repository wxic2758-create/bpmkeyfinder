# TuneBPMKey translation review · group A

On 2026-12-12, Codex (GPT-6) translated and then separately reviewed the 66 changed analyzer and four changed pricing and privacy messages per locale relative to `8f9e729`. The 1,260 reviewed translations cover `ar`, `ca`, `cs`, `da`, `de`, `el`, `es-ES`, `es-MX`, `fi`, `fr-FR`, `fr-CA`, `he`, `hi`, `hr`, `hu`, `id`, `it` and `ja`. The review checked the analyzer, Tap Tempo, Camelot wheel, transition advice, saved cards, invitations and file disclosures against the components and their English text.

| English resource | SHA-256 at review |
| --- | --- |
| `locales/en.json` | `7df8b0f3de3d63e95c8372d11ecea3a9cc08a767faaa0be824f448823bfd29c7` |
| `locales/pages/en.json` | `3170ab917724d0b22390a064d4d1535a60e437ee2b7df68c3ce0fcf1f7b6682f` |

The review distinguished key from a keyboard key, playback resume from a résumé, and musical estimates from price quotes. It restored a broken German link to the analyzer and aligned related FAQ and error wording. Spanish variants use regional controls such as “Añadir” and “Agregar”, and French variants distinguish “morceau” and “piste”, keyboard terms and punctuation. German DJs also use the English loanword “Tracks” for the track list.

A targeted Node check on the 36 JSON files passed for the 139 analyzer keys and 94 page keys, duplicate keys, placeholders, links, identifiers, format names, limits and Camelot examples. Signed adjustments used locale formatting at −8% and +3.5%. Local equivalents of “completely free” were accepted for “100% free”. Browser and visual validation are tracked separately.

## Two-track cards and sorting

On 2026-12-12, Codex (GPT-6) translated and separately reviewed 144 more messages for the same 18 locales. The eight English additions in order were `duet`, `duetPlay`, `duetInclude`, `duetQuestion`, `sortBy`, `addedOrder`, `ascending`, and `descending`. The SHA-256 of this supplied English subset serialized with JSON.stringify is `533a36f35a96393410f61cfba60ce281bad13eba4eaaaef09c31dd54998329e5`.

The review checked that the controls identify the generated melodies, the optional first track’s tempo, key and cover, and a third person’s invitation to choose what plays next. All invitations are 15–61 characters long. All 18 files preserved prior values, matched the 149 expected keys and passed checks for duplicates, empty values, untranslated additions and replacement characters.
