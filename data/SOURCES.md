# Sources

Every file in this folder: where it came from, on what terms, what was changed and its SHA-256.
Everything was fetched or made on 24 December 2026, and `oracle/citations.json` on 25 December. `node scripts/fetch-sources.mjs` downloads the published
documents the work was checked against into `data/private/`, which is not committed, and compares their hashes.

## Example alerts

| File                       | From                                                                                                                                                                | Terms                                                                            | Changes |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- | ------- |
| `examples/flash-flood.cap` | US National Weather Service, https://api.weather.gov/alerts/ , an alert of 23 December 2026                                                                         | US public domain, https://www.weather.gov/disclaimer . No endorsement is implied | None    |
| `examples/landslide.cap`   | Invented for this project on 25 December 2026, with no real office, place or number. Every slip in it was seen in a real alert. The Spanish half is machine-drafted | CC BY 4.0                                                                        | None    |

| File                       | SHA-256                                                            |
| -------------------------- | ------------------------------------------------------------------ |
| `examples/flash-flood.cap` | `71af40cbaebf23d8fd2df7be57f38faeb6c7e9963f409013a732036aac8fc051` |
| `examples/landslide.cap`   | `05bf3565537becb885c0e14aca4d00720b02b3027b7fdb9bd6f41c42d6341e6f` |

## Published test files

| Folder             | From                                                                                                      | Terms                                                   | Changes                                                                                         |
| ------------------ | --------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `fixtures/oasis/`  | Common Alerting Protocol 1.2, Appendix A, https://docs.oasis-open.org/emergency/cap/v1.2/CAP-v1.2-os.html | OASIS notice, reproduced in `fixtures/oasis/NOTICE.txt` | Blank lines tidied; the contact line of example A.4 removed because it holds a telephone number |
| `fixtures/google/` | https://github.com/google/cap-library (testdata)                                                          | Apache-2.0, copyright Google                            | None                                                                                            |
| `fixtures/wmo/`    | https://github.com/World-Meteorological-Organization/capvalidator (tests/data)                            | Apache-2.0                                              | None. Three large files are not included                                                        |

| File                                        | SHA-256                                                            |
| ------------------------------------------- | ------------------------------------------------------------------ |
| `fixtures/oasis/NOTICE.txt`                 | `7be35765173b53f1b70bcac43a8cd558b8d26af3b70e4141e6fce267c3f68e0f` |
| `fixtures/oasis/a1-homeland-security.cap`   | `786ed2b3bea8607a28cb76e0caf362e4a809e0ec7519b55f6538ae26648ff228` |
| `fixtures/oasis/a2-severe-thunderstorm.cap` | `5ab921289536b807bca04db4c49c44b9be6c624c13faef65cff84fec792f3480` |
| `fixtures/oasis/a3-earthquake.cap`          | `738f2eb40aae59d7fa7fb3d12e97efa4aacd12bb64686508cd4abe12b6ee39c3` |
| `fixtures/oasis/a4-amber.cap`               | `836a45d29384a9fcbc956dc71b5ebde7b5ba5203ce3521c2a22782c645ca3807` |
| `fixtures/google/australia.cap`             | `770a6f8a054c23e6f612120249943f83cfec3f59658861ba93be9ad8bb6adac4` |
| `fixtures/google/canada.cap`                | `976f4bd54a0bb3174ce4f6a052047223b3b13d163304dd40d6ffa8bd2675068a` |
| `fixtures/google/canada_errors.cap`         | `55aa2882179270b28dba0a883fb10c94dd3b881c69a36f5653243100ef7b0b91` |
| `fixtures/google/canada_signed.cap`         | `6bba9cd3096340e89f8abb5993f9c5d93f5ea1fcb7e30a6f5959e0cfcb9f71d0` |
| `fixtures/google/earthquake-iso8859-1.cap`  | `cabc5ba594c0f57244214346c662aa25d7de0fe30af4c8ea8441fb6def71f7cc` |
| `fixtures/google/earthquake.cap`            | `eae9830196765070c053cc91e5476ca02974946b10a53eb03764bcabfcaff1ef` |
| `fixtures/google/invalid.cap`               | `12f5add5aa4ef8e75881a26333e4a0ce59c7b759323e5aed2acc1cc884b58fd8` |
| `fixtures/google/no_optional_fields.cap`    | `7d87ea6808823c9eab2a6b0aee004454a35caf0a874131aea1d15767cfec590d` |
| `fixtures/google/noaa_errors.cap`           | `3bdb11272d12dd741aba695b51fff1536910895218f5ae1b522ff0c67b59e150` |
| `fixtures/google/wcatwc-warning.cap`        | `7150f6b2f35ae872d10190e4b97f3f324eef6cdd7a91fb86d17f7bd1a91399dd` |
| `fixtures/google/weather.cap`               | `de200cbd7a08707367bcf3846c8c377fe8cfba23a859eb6a8d8e33f1cb9c0ded` |
| `fixtures/google/xee.cap`                   | `eb0e0816a5783317e093c860e0b36438587bbcae7b14fcf2082038aceba14ddc` |
| `fixtures/wmo/sc-invalid_schema.xml`        | `499e785715e71e862367d682a00f400d60fd71ecea5fb04edb5dbd666aa2c4ba` |
| `fixtures/wmo/sc-no_signature.xml`          | `3a9e331f63c9f246b868a57e62a5d77abb5acf863e6c967e2e67dafec24bae81` |
| `fixtures/wmo/sc-valid.xml`                 | `10dfb87a9694e7e880b4b4150c0ab2f1ff75c36472863a5b77ed07aa117dd8c9` |
| `fixtures/wmo/tg-invalid_schema.xml`        | `6f105de1a7a763af81b2d2656d368e92890762c9394200738b7963ce62736ac5` |
| `fixtures/wmo/tg-no_signature.xml`          | `e8b218a9a7598d89050a1c315fe13c86a9465a520d6067fa950c63ef29cd059e` |
| `fixtures/wmo/tg-valid.xml`                 | `6db5138aa38ffa928e810a7b78950c4ae5cf14f0fb4470394f23e1f16949ebc7` |

## Templates and tables

| File                  | From                                                                                                                                                      | Terms                                                     | Changes                                                                                          |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `fcc-templates.json`  | US Federal Communications Commission, fillable alert templates, https://www.fcc.gov/sites/default/files/FillableAlertTemplates-WEA-MultilingualOrder.docx | Work of the US government                                 | 18 texts in 15 languages taken out of the Word file with `research/fcc_templates.py`             |
| `shift-tables.json`   | `GsmAlphabet.java` of Android, tag android-10.0.0_r1, https://github.com/aosp-mirror/platform_frameworks_base                                             | Apache-2.0. Copyright (C) The Android Open Source Project | The national tables of ten languages as sets of characters, made with `research/shift_tables.py` |
| `language-codes.json` | IANA language subtag registry, file date 30 November 2026, https://www.iana.org/assignments/language-subtag-registry/language-subtag-registry             | IANA registry, free to use                                | The two-letter codes only, made with `research/language_codes.py`                                |

| File                  | SHA-256                                                            |
| --------------------- | ------------------------------------------------------------------ |
| `fcc-templates.json`  | `f53247618120a52e737ceeb6de88b4d814d1956480c5ba121bc804817219efed` |
| `shift-tables.json`   | `5e935cee3dc2fc8829f7bc8d7da0c00ad225a35d65844f25d76cd195f4ef2d36` |
| `language-codes.json` | `5af41e1dcb8a2b6ec34ec3281e8fb6ec1318376c1c261401577db6c620481cfa` |

## Second opinions (`oracle/`)

| File                         | What it is                                                                                                                 | Terms                                                                                          |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `oracle/printed-tables.json` | The characters of the national tables as printed in ETSI TS 123 038 V18.0.0, Annex A, read by position, misprints included | Facts about a standard that ETSI publishes free of charge; the document itself is not included |
| `oracle/schema.json`         | Whether libxml2 2.14.6 with the official CAP 1.2 schema accepts each public test file                                      | Facts                                                                                          |
| `oracle/segments.json`       | What `sms-segments-calculator` 1.3.1 (MIT, Twilio) answers for the 270 templates                                           | Facts from an MIT-licensed program                                                             |
| `oracle/usual-script.json`   | The Suppress-Script field of the IANA registry                                                                             | IANA registry                                                                                  |

`oracle/citations.json` is not a second opinion. It lists the places in other publications that the proof page and the
rules page name, as they stood when `scripts/check-citations.mjs` last found every one of them in the cited file. It is our own list and has no
checksum here, because the test suite compares it line by line with those pages.

| File                         | SHA-256                                                            |
| ---------------------------- | ------------------------------------------------------------------ |
| `oracle/printed-tables.json` | `7d15b05eeca66e1485462fbd59d9a52485bb4634b046824e2980b538c33a7201` |
| `oracle/schema.json`         | `b6c5dce5a91f1e8e802415677a35facdede95e040ada7435fc847ef82fd53f21` |
| `oracle/segments.json`       | `c6fd0047bf6aa99331d8713c92c52f400b80612d49f3645d1d9a8235212d96d3` |
| `oracle/usual-script.json`   | `f79c8df1c7282493f2fcec6ce8ccfc75123532dfc7280448dc02072ac7ca0817` |

## Labels, counts and packed copies

| File                                             | What it is                                                                                                                                                                                                                                                                                      | Terms     |
| ------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------- |
| `labels/first-200.json`, `labels/sealed-71.json` | Answers of two language models to three questions about real warnings, and what the rules answered. Text is included for US National Weather Service warnings only (public domain); other items carry an identifier, the labels and the predictions, with no agency, no country and no language | CC BY 4.0 |
| `labels/sentences.json`                          | 75 short sentences written by Claude with the right answer to "does it say what to do", before the word lists were widened                                                                                                                                                                      | CC BY 4.0 |
| `labels/GUIDE.md`                                | The labelling guide, fixed before any wording rule was written                                                                                                                                                                                                                                  | CC BY 4.0 |
| `golden/`                                        | For the flood warning, the marks an earlier, separate program gave it. For the invented alert, the marks it was written to get, listed by hand                                                                                                                                                  | CC BY 4.0 |
| `snapshot.json`                                  | Counts from three samples of real alerts, made with `scripts/snapshot.mjs`. Counts only. The alerts themselves are not included                                                                                                                                                                 | CC BY 4.0 |
| `fixtures.json`, `examples.json`                 | The two folders above packed for the browser with `scripts/fixtures.mjs`. The terms of each file inside are those of its folder                                                                                                                                                                 | As above  |

| File                      | SHA-256                                                            |
| ------------------------- | ------------------------------------------------------------------ |
| `labels/GUIDE.md`         | `3c84fceed335ea17661ac34a18f0600f60eb26b62b6ea3dac2d2beab7dc02ab2` |
| `labels/first-200.json`   | `c8de1798cc3b79dd4a93fd42529677ce1ece399d273353a4e4dd72e96dd038f8` |
| `labels/sealed-71.json`   | `2d6638d51dde326ce6e795dfe59a63a1a02c27bba89d9b10f1647a807560cb7f` |
| `labels/sentences.json`   | `5ea522f8365e6b0ae6e243cd917ce5caf1804d7cdcf7362bea5c16a1555069a6` |
| `golden/flash-flood.json` | `1b1f4c70f2edf6f524b0db3af0943e8c55a9272e3b1a0c6ddb32d2b14462ad1a` |
| `golden/landslide.json`   | `829dfd4917987775b0556790402dab3857f01d03d9bfb5abe3cbb93f63b24f72` |
| `snapshot.json`           | `61915593942351da7c44eaef9e7ff05a03ed69bbd2c1d52c8023e85574d5f4fe` |
| `fixtures.json`           | `60a965b257cd3fafe77578058085774a41ff66b7d87a62ef96643d1c6d08ac4d` |
| `examples.json`           | `6928872aec30820c7e1489ed06fdccaa7f62d17f76c3e4e7a85600741fa86bdd` |

## The rewrite page

| File                        | From                                                                                                                                                                                                                                                                                                                           | Terms                                                                                     | Changes                                                                                                                                                                       |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `rewrite/examples.json`     | US National Weather Service, Tallahassee, Florida: Freeze Watch of 23 December 2026, https://mesonet.agron.iastate.edu/vtec/event/2026-O-NEW-KTAE-FZ-A-0008 (Iowa Environmental Mesonet). The six rewrites were written for the page, with planted slips; nobody published them. The Spanish and the Hindi are machine-drafted. Under `real`: US National Weather Service, Albuquerque, New Mexico: Extreme Cold Warning of 23 December 2026, https://mesonet.agron.iastate.edu/vtec/event/2026-O-NEW-KABQ-EC-W-0003 , and the reply of an AI model to it, both word for word from `study/rewrites` | The alert: US public domain, https://www.weather.gov/disclaimer . The rewrites: CC BY 4.0. The reply was written by an AI model at our request | Headline, description, instruction and areas of the alert put one below the other                                                                                             |
| `rewrite/us-alerts.json`    | US National Weather Service, https://api.weather.gov/alerts/active , the 971 alerts in force when it was read on 24 December 2026                                                                                                                                                                                              | US public domain, https://www.weather.gov/disclaimer . No endorsement is implied          | Twelve fields of each alert, made with `scripts/us-alerts.mjs`. Senders' addresses are not included, and one email address inside a text was replaced by "[address left out]" |
| `rewrite/read-pairs.json`   | The 88 differences that `scripts/rewrite-check.mjs` finds between two sayings of those alerts, each read and called a real disagreement or a fault of the rules, by Claude                                                                                                                                                     | CC BY 4.0                                                                                 | None                                                                                                                                                                          |
| `rewrite/hand-written.json` | 180 rewrites of those alerts, three rounds of 40 and one of 60, and one slip for each, written by hand by Claude on 25 December 2026. Nobody published them                                                                                                                                                                                  | CC BY 4.0                                                                                 | None                                                                                                                                                                          |
| `rewrite/ai-rewrites.json` | 40 alerts of the US National Weather Service, https://api.weather.gov/alerts/active , 23 December 2026, and 480 replies of six AI models to them, 25 December 2026, packed from `study/rewrites` with `scripts/ai-rewrites.mjs` | The alerts: US public domain, https://www.weather.gov/disclaimer . The replies were written by AI models at our request; what is ours in them: CC BY 4.0 | The alerts as they were given to the models; which replies hold a wrong time or number, by AI readers |

| File                        | SHA-256                                                            |
| --------------------------- | ------------------------------------------------------------------ |
| `rewrite/examples.json`     | `e430af0c112d5df5b453b3c5f05a4e37489846c4bc374082a0da1290f13d8c54` |
| `rewrite/us-alerts.json`    | `27898b85ae6229460c1459e0e96eee3fff9d7830b3f7ae5cf9ea4de1db6cc7b0` |
| `rewrite/read-pairs.json`   | `5e6a119f67cb5e0da8169ec1869a77d38077b86c3beaf6346b0fe941bdd95549` |
| `rewrite/hand-written.json` | `76052e85dffc66c940e3af99b928c60d718a406a947a27cb3ef6245853e7b61c` |
| `rewrite/ai-rewrites.json` | `f7e77477282f2fe376078fe224d9c97bbeb901985c69fa1602eb8c6094fc2b74` |

## Spanish words for the levels of a US alert

`src/core/rewrite/levels.ts` says which agency uses which word for what. No agreed list exists, so each entry was read at
its publisher on 25 December 2026. Nothing was copied but the words themselves.

| Word          | Used for                                                                        | Where                                                                                                                                                                                                    |
| ------------- | ------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `aviso`       | Warning, by the National Weather Service                                        | English-Spanish dictionary of NWS Miami, https://www.weather.gov/mfl/EngSpaDict ; newsletter of NWS San Juan, volume 1 issue 1, 2013, page 3, https://www.weather.gov/media/sju/sju/2013_Vol1_Issue1.pdf |
| `vigilancia`  | Watch, by the National Weather Service                                          | The same two                                                                                                                                                                                             |
| `advertencia` | Advisory, by the National Weather Service; Warning, by the FCC                  | The same two; `fcc-templates.json`                                                                                                                                                                       |
| `comunicado`  | Statement, by the National Weather Service                                      | NWS Miami; product names of NWS Mobile, https://www.weather.gov/mob/translation                                                                                                                          |
| `perspectiva` | Outlook, by the National Weather Service                                        | NWS San Juan                                                                                                                                                                                             |
| `emergencia`  | Emergency, and also the Tornado Warning and the Flash Flood Warning, by the FCC | `fcc-templates.json`                                                                                                                                                                                     |
| `alerta`      | Boil Water Alert and 9-1-1 Outage Alert, by the FCC                             | `fcc-templates.json`                                                                                                                                                                                     |

The Weather Service is not of one mind either. NWS Mobile writes "Advertencia" for a Flood Warning and a Red Flag Warning
and "Aviso" for a Tornado Warning. A focus-group report for the service (ERG, 10 July 2019,
https://www.weather.gov/media/hazardsimplification/ERG%20Final%20Focus%20Group%20Report_TO%20NOAA_7_10_19%20(1).pdf ) found that people use aviso, advertencia and alerta for one another. The
study "¿Aviso o alerta?" (Trujillo-Falcón and others, Bulletin of the American Meteorological Society 103(12), 2022,
https://doi.org/10.1175/BAMS-D-22-0050.1 ) proposes other words; we read its abstract only.

## Typefaces

The files in `public/fonts/` are unaltered copies from the npm packages `@fontsource-variable/anek-devanagari` 5.3.1
and `@fontsource/kalam` 5.3.1. Both typefaces are under the SIL Open Font License 1.1, and neither reserves its name.

| File                                                        | SHA-256                                                            |
| ----------------------------------------------------------- | ------------------------------------------------------------------ |
| `licences/anek-devanagari-OFL.txt`                          | `bbb7ff2609b44e3784df302414e2e6bda6a1ecc46cf800a3ac0d933b7840a234` |
| `licences/kalam-OFL.txt`                                    | `b2028be7f17101212ece61b1204058e720514dadfec4d271c54503619a51fcf3` |
| `public/fonts/anek-devanagari-devanagari-wght-normal.woff2` | `4bdaada4341337f03789937df9dcbc0d848fffb94cf39b763732c9af3dd64e89` |
| `public/fonts/anek-devanagari-latin-wdth-normal.woff2`      | `d92c4df9c715398ebad01517ea5f760781862206b4fca25d7be68e3b932cce16` |
| `public/fonts/kalam-devanagari-400-normal.woff2`            | `b79d6614aac600d3bf950ae2d6924f72725366d9b5cfb8e9ff88dbc5152044c0` |
| `public/fonts/kalam-latin-400-normal.woff2`                 | `954410601a823f37e219f7930b7446f86afa15621326a7078d56fb9c910135cb` |
