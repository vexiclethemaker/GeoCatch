# GeoCue v33.3
`npm i && npm run dev`. Push to GitHub, import in Vercel (zero config).
## v33.3: Day 1 launch reset and GeoRush HARD badge
- Set `NEXT_PUBLIC_LAUNCH_DATE=YYYY-MM-DD` in the production build environment to the planned UTC launch day (default: 2026-12-22). Day 1 begins at 00:00 UTC and future dates increment automatically. Set this once before launch; keep it stable on rebuilds. Before launch, the daily and GeoRush are unavailable.
- Storage now uses `geocue:launch:<launch-date>:` (with separate development and Vercel preview namespaces). Earlier GeoCatch and GeoCue v33.2 test progress, tutorial flags, streaks, timers, preferences and best scores are ignored without deleting legacy data. Real results persist normally after launch.
- The Test Run picker and mock Unlimited unlock are local-development only; production Unlimited is labelled Coming soon until a real checkout and entitlement system are wired. The production /dev route returns 404; local QA is retained. Fake histogram and percentile statistics were removed from the recap and shared image; only actual game results are shown.
- High-contrast HARD badges appear on the GeoRush menu and HUD; its rules, penalties, timer, hints, round selection and scoring are unchanged.
## v33.2: GeoCue rebrand and daily result
- Daily results persist the solve outcome independently of the awarded score. A correct zero-point answer is SOLVED (decay floor), whereas timeouts are MISSED. The recap, menu and shared scorecard show the outcome explicitly. The daily scoring formula, date numbering and deterministic seed salt are unchanged.
- All client persistence now uses the `geocue:v1:` namespace. Legacy test data is neither copied nor deleted; the new namespace starts fresh (including tutorial, theme, audio, daily history and local mock unlock).
- Share links use the current deployment origin. Set `NEXT_PUBLIC_SITE_URL` to the actual GeoCue HTTPS origin for canonical metadata when deploying.
## Expand to 195 countries
Add objects to `data/countries.ts` (see the `Country` type): `id`, `aliases`, `capital`, `flag`, `lang`, `num`, `difficulty`, `hintSentence`, `words` (each `{text, meaning, note?}`) and `wildcardClues` (exactly 3 variants, each `{tier1, tier2, tier3}`). Add a plate rule in `lib/licensePlateGenerator.ts` (otherwise a plain white plate with no EU band is drawn; only EU or EU-style plates should use `euBand`). Also extend `GUESS_NAMES`.
## Wildcard clues (v12, extended in v13 to 20 countries, in v14 to 30 and in v15 to 40)
The first clue card is a text card with 3 timed tiers: `tier1` (60s–31s, niche), `tier2` (30s–16s, clearer), `tier3` (15s and below, obvious anchor, marked "Hint +"). Tiers only advance once the 60s clock is actually running, and earlier tiers stay visible. One of the 3 variants is chosen per round from `hash(countryId + mode + roundIndex)` (daily uses the puzzle number as roundIndex, so it is reproducible; Test/Unlimited use a session counter and never repeat a country's last variant back to back).
Source text lives in `data/wildcard_clues_01.txt` (af–at) and `data/wildcard_clues_02.txt` (az–bt), `data/wildcard_clues_03.txt` (bo–kh), `data/wildcard_clues_04.txt` (cm–cg; the next batch goes in `wildcard_clues_05.txt`, and add it to the file list in `scripts/validateWildcards.ts`); `npm run validate:wildcards` checks structure, that `data/countries.ts` matches it verbatim, and flags capital-city / language-name words.
`/dev` (development only) previews every card with a Variant (1/2/3) and Tier (60s–30s / 30s–15s / <=15s / All) switcher and a light/dark toggle.
## Maps and plates
Hint 2 outlines, the daily-country highlight on the menu globe and its centring use `world-atlas/countries-50m.json`, which includes microstates such as Andorra and Antigua and Barbuda. The globe's base land and border layers stay on 110m because it redraws every frame (50m was about 10x slower there). Outlines are fitted to the country's own bounding box with padding, so small nations fill the box. Tiny, fragmented or blocky-at-50m countries (`ad`, `ag`, `bs`, `bh`, `bb`, `bz`, `bn`, `bi`, `cv`, `km`) draw from `data/microstate-outlines.json`, a ~50 KB 10m extract built by `npm run build:microstates` (add a country's numeric id to `IDS` in `scripts/buildMicrostateOutlines.mjs`); the full 10m world file is never bundled, and the menu globe stays on 110m. `npm run validate:wildcards` checks that all active countries return visible geometry and that every country's plates match its pattern.
## Plates, captions, help
Plates never show country letters, flags, crests or seals (they would give the answer away); `npm run validate:wildcards` rejects them. A plate rule may return `hidden`, a note about what a real plate carries that was left off; the post-round "Did you know?" panel shows it. `Country.outlineNote` (optional) is a short caption under the Hint 2 outline, e.g. `"Area: 468 km²"`; it must not name the country. On the menu globe, countries under 18px (Andorra, Antigua and Barbuda, Albania, Armenia, Austria) also get a pulsing ring so the daily country is findable. The `?` button on the menu card reopens How to play; `Escape` closes it.
## Before launch
Set your Ko-fi URL; wire the paywall to Stripe/LemonSqueezy and verify the license server-side; swap `dist()` for a Supabase/Upstash endpoint.
## v14: Test Run batches and complete island outlines
Test Run on the menu opens a picker: Batch 1 (1–10), Batch 2 (11–20), Batch 3 (21–30) or All; `Escape` closes it. Batches are consecutive slices of 10 from `COUNTRIES` (file order), so a future batch appears automatically.
Hint 2 draws every ring of a `MultiPolygon` (`geoPath` renders the whole feature). world-atlas's 10m file is missing some small islands (Bahrain is one polygon, Cabo Verde has 9), so `npm run build:microstates` completes ids listed in `COMPLETE_FROM_NE` from Natural Earth's own 10m GeoJSON (downloaded, or set `NE_FILE`). The validator checks that the SVG has one subpath per source ring, that `bh` keeps 7 polygons and `cv` keeps at least 10 rings.
## v15: matching clue cards, outlines on /dev, batch 4
All three clue cards share one hairline border and soft shadow (`.clue-card`) and a tracked-caps top-left label: `WILDCARD` (parchment), `WORD` (off-white) and `PLATE` (slate grey). `/dev` now also draws every country's Hint 2 outline (same `outline()` call, 10m override or 50m fallback, all MultiPolygon rings, plus the `outlineNote` caption) beside its clue cards.
Batch 4 (`wildcard_clues_04.txt`: cm, ca, cf, td, cl, cn, co, km, cd, cg) brings the pool to 40; Test Run shows it automatically as Batch 4 (31–40). Comoros (`km`) draws from the 10m override. Plates for the new countries strip codes, flags and emblems, with a "Did you know?" note where a real plate carries one.
## v16: batch 5
Batch 5 (`wildcard_clues_05.txt`: cr, ci, hr, cu, cy, cz, dk, dj, dm, do) brings the pool to 50; Test Run shows it as Batch 5 (41–50) and `/dev` lists it automatically. Cyprus (`cy`), Djibouti (`dj`) and Dominica (`dm`) draw from the 10m override; the Cyprus shape dissolves the Republic, N. Cyprus, the buffer zone and the British bases into one whole-island outline. `npm run build:microstates` now keeps existing features untouched (set `REBUILD_ALL=1` to regenerate all). Three source clue lines were adjusted so they don't name the country (see the txt).
## v17: batch 6, autocomplete ranking
Batch 6 (`wildcard_clues_06.txt`: ec, eg, sv, gq, er, ee, sz, et, fj, fi) brings the pool to 60; Test Run shows it as Batch 6 (51–60). El Salvador (`sv`), Equatorial Guinea (`gq`) and Eswatini (`sz`) draw from the 10m override (`npm run build:microstates` keeps existing features). Fiji straddles the 180° meridian, so `lib/geo.ts` rotates the projection for any feature that crosses it; other outlines are unchanged. Source clue lines adjusted: Fiji (markdown asterisks removed), Estonia v2 (garbled wife-carrying line replaced by kiiking) and El Salvador v3 (Bitcoin line says it was scaled back in 2025). Equatorial Guinea's capital is Ciudad de la Paz (moved from Malabo by decree in January 2026).
Guess box ranking lives in `lib/suggest.ts` (`rankSuggestions`, `resolveExact`, tested by `npm run validate:wildcards`). Tiers, best first: exact (name, alias or ISO alpha-2 code; case, accent and spacing insensitive) → starts-with → word-boundary → substring → fuzzy (Levenshtein ≤ 2, 3+ letters). Ties: exact is name, alias, then ISO; otherwise shorter name, then alphabetical. Enter submits an exact match first, else the top suggestion.
## v18: GeoRush
New menu mode **⚡ GeoRush**: 10 rounds, 20s each, 20,000 starting score (10 x 2,000; 100 pts/s drain, -100 per wrong guess). Each round opens with a 2s "Get ready / Round X / 10" buffer where the clock stays frozen at 0:20; the cards flip so they land as it ends. Auto hints are free: the border outline appears at 12s left and the flag (bundled SVGs in `public/flags/`, from the MIT-licensed `flag-icons` package) at 5s left, in a fixed-height row above the guess box so nothing shifts. A timed-out or skipped round costs its full 2,000. The Wildcard tiers are compressed x3 onto the 20s clock. After round 10 (or **End run** via the house button) a recap shows final score, accuracy, per-round answer / guess / time / auto-hints, Play again and Return to menu.
GeoRush lives in `components/GeoRush.tsx`; the flip card, card back and word sizing moved verbatim from `Game.tsx` into `components/ClueCards.tsx`. It never reads or writes standard-mode storage (`geocue:v1:streak`, `geocue:v1:done:*`, `geocue:v1:start:*`, `geocue:v1:run:*`); its only key is `geocue:v1:rush_best` (complete runs only). Constants (`START`, `LIMIT`, `OUTLINE_AT`, `FLAG_AT`, `LEAD`, `PEN`) are at the top of the file. GeoDuel / online rooms are intentionally not part of this build (the first-time tutorial arrived in v19).
## v18.1: GeoRush polish
Outline hint is legible in dark mode: the path keeps its light-mode fill/stroke and adds `dark:fill-white\/[.08] dark:stroke-[#f3f4f6]` (2px `vector-effect: non-scaling-stroke`, round joins and caps). Scoring: wrong guess -100 (was -250); a correct answer before timeout scores at least 100 (`MIN_SOLVE`), so only timeouts and skips score 0. Round points = clamp(2,000 - 100 x t - 100 x wrong, 100, 2,000).
## v18.2: wrong-guess cooldown
The v18.1 start-of-round grace was removed. After a wrong guess, submits (Enter or clicking a suggestion) are ignored for `COOLDOWN` = 1,000ms; typing, the autocomplete list and the round clock keep running and the typed text is kept. The guess box shows a red border and "Wait a second…". The cooldown timeout is cleared when the round ends and on unmount.
## v19: shared guess box, first-time tutorial
**Shared guess box.** `components/GuessInput.tsx` now owns the input, suggestion dropdown, arrow-key selection, Enter-to-submit, 150ms double-submit guard, shake and the optional wrong-guess cooldown for Daily / Unlimited / Test (`Game.tsx`), GeoRush and the practice round. Ranking and Enter resolution are untouched in `lib/suggest.ts` (exact > starts-with > word match > substring > fuzzy; Enter = exact match, else the row arrowed to for this query, else the top suggestion); the only addition there is the pure `moveNav` arrow helper (tested in the validator). The parent supplies `onSubmit(name)` and returns `'correct' | 'wrong' | 'ignored'` (ignored keeps the text), plus `disabled`, `cooldownMs` (GeoRush passes 1000) and `resetKey` (a round id: clears text, selection, cooldown and shake, and refocuses). GeoRush's round constants moved to `lib/rushRules.ts` (values unchanged) and its Border/Flag row to `components/AutoHints.tsx` so the tutorial shows the identical bar.
**Tutorial.** `components/Tutorial.tsx`: a practice round on a hardcoded country (China) in Daily / Standard mode (v19.1; it was GeoRush-format in the first v19 build). Opens automatically when `localStorage.getItem("geocue:v1:tutorial_done")` is absent; `Skip tutorial` (button, or Escape) and finishing the round both set it to `1`. Replay anytime with **▶ Replay tutorial** on the menu card (the `?` button still opens the old How to play card, which no longer opens by itself). Standard rules from `lib/standardRules.ts` (shared with `Game.tsx`): 60s, 6,000 pts, -100/s, -250 per wrong guess, three 💡 hint buttons (-250 / -750 / -1,250, 5s apart). Steps: 1 clue cards, 2 hint buttons, 3 guess box and dropdown (typeable; Enter does nothing until the clock starts), all with the clock hard-paused (no interval exists, `t0` unset); Step 4 removes the spotlight and starts the clock. The tutorial writes only `geocue:v1:tutorial_done`; it never reads or writes `geocue:v1:streak`, `geocue:v1:done:*`, `geocue:v1:start:*`, `geocue:v1:run:*` or `geocue:v1:rush_best`.
**Tests.** `npm test` (vitest + jsdom, `tests/`): GuessInput behavior, GeoRush lead-in / clock / cooldown / scoring / timer cleanup through the shared input, and the tutorial flow (pause, flag, storage isolation, cleanup).
**v19.1 spotlight fix.** The overlay and tooltip were `position: fixed` but rendered inside the game frame, which has `backdrop-filter`; a backdrop-filter makes its element the containing block for fixed descendants, so "viewport" coordinates were resolved against the frame (shifted down/right, tooltip clipped at the bottom). The spotlight and the result dialog are now portaled to `document.body`, measured with `getBoundingClientRect()` in a layout effect (re-measured on step change, resize, scroll and each frame), drawn with an SVG mask, and the tooltip is clamped inside the viewport and flips above/below the target.
## v20: batch 7
Batch 7 (`wildcard_clues_07.txt`: fr, ga, gm, ge, de, gh, gr, gd, gt, gn) brings the pool to 70; Test Run shows it as Batch 7 (61–70) and `/dev` lists it automatically. The Gambia's canonical name is "The Gambia" (aliases `gambia`, `the gambia`). New ISO alpha-3 codes (FRA, GAB, GMB, GEO, DEU, GHA, GRC, GRD, GTM, GIN) were added to the `ISO3` table in `lib/suggest.ts`; the ranking rules are unchanged, so typing "guinea" now resolves to Guinea (the validator expectation moved from Equatorial Guinea). Ten flags were added to `public/flags/` from `flag-icons` 7.9.0 (MIT, same 4x3 files as 1–60).
Outlines: The Gambia (`270`) and Grenada (`308`) draw from the 10m override (`npm run build:microstates` keeps existing features). world-atlas draws France with its overseas departments, so `lib/geo.ts` keeps metropolitan France only (mainland, Corsica, coastal islets) for Hint 2, the globe highlight and centring.
Source clue lines adjusted so they don't name the country or carry markdown: Georgia v1 and Ghana v1 (asterisks removed), France v2 ("Tour de France" became "a legendary yellow-jersey cycling race"), Guinea v1 and v3 (no longer name "Guinea-Bissau" / "Equatorial Guinea"). Plates: France, Germany and Greece use the EU stars strip; Georgia, Guinea and Gabon follow the same no-code / no-flag / no-crest rule with a `hidden` note.


## v21: batch 8
`data/wildcard_clues_08.txt` (gw, gy, ht, hn, hu, is, in, id, ir, iq) brings the pool to 80. Markdown asterisks removed; Hungary v2 and Iceland v1 tier 1 reworded. Guinea-Bissau uses a 10m outline. Batch 8 plates are stylised.

## v22: batch 9
`data/wildcard_clues_09.txt` (ie, il, it, jm, jp, jo, kz, ke, ki, kw) brings the pool to 90. The supplied file ended at Kenya, so the Kiribati and Kuwait clues were drafted by Claude. Kenya v3 tier 2 (named a language), Ireland v1 tier 2 (described columns that are in Northern Ireland), Ireland v3 tier 3 and Kenya v3 tier 3 (named the country) were rewritten. Jamaica, Kiribati and Kuwait use 10m outlines. Batch 9 plates are simplified or stylised.

## v22.1: readable atolls in dark mode
`components/OutlineShape.tsx` draws the outline for Hint 2, the auto-hint row and `/dev`, with a light stroke in dark mode. When land covers under 0.5% of the box (only Kiribati today), each tiny ring also gets a marker dot.

## v23: batch 10
`data/wildcard_clues_10.txt` (kg, la, lv, lb, ls, lr, ly, li, lt, lu) brings the pool to 100; Test Run shows it as Batch 10 (91–100). Three source lines were reworded: Laos v2 tier 2 and Liechtenstein v2 tier 3 (named a language) and Latvia v2 tier 3 (named its capital). Lebanon, Lesotho, Liechtenstein and Luxembourg use 10m outlines. Batch 10 plates are simplified or stylised.

## v23.1: plate previews on /dev
`/dev` shows each country's plate card at full size (320 x 280) and at GeoRush's width on a 320px phone (238 x 280), in light and dark side by side, with the plate note and what was left off. "Reroll plates" draws new random variants.

## v24: batch 11
`data/wildcard_clues_11.txt` (mg, mw, my, mv, ml, mt, mh, mr, mu, mx) brings the pool to 110; Test Run shows it as Batch 11 (101–110). Maldives, Malta, Marshall Islands and Mauritius use 10m outlines. Mauritius draws the main island only (Rodrigues and Agaléga are left off). Batch 11 plates are simplified or stylised. Source lines reworded from the supplied file:
- "Fourth-largest island country on Earth." → "Home of the world's fourth-largest island."
- "White-and-red hoist beside a green band." → "White hoist band beside red and green stripes."
- "Narrow Southern African nation by Lake Malawi." → "Narrow Southern African nation along a great rift lake."
- "Warm heart of Africa nickname from its shape." → "Nicknamed the Warm Heart of Africa."
- "Ancient rainforests, orangutans, and twin skybridges." → "Ancient rainforests, orangutans, and soaring twin towers."
- "Federation spanning Peninsular and East Malaysia." → "Federation split between a peninsula and Borneo."
- "Borders Morocco, Algeria, Mali, and Senegal." → "Borders Western Sahara, Algeria, Mali, and Senegal."
- "Reef-ringed beaches and Creole-Indo heritage." → "Reef-ringed beaches and a rich multicultural heritage."
- "Baja peninsula, Gulf of Mexico, and Sierra Madre." → "Baja peninsula, a vast Gulf coast, and Sierra Madre."
- "Populous Spanish-sphere nation in North America." → "Populous nation in southern North America."

## v25: batch 12
`data/wildcard_clues_12.txt` (fm, md, mc, mn, me, ma, mz, mm, na, nr) brings the pool to 120; Test Run shows it as Batch 12 (111–120). Micronesia, Monaco and Nauru use 10m outlines (Monaco and Nauru are very coarse even at 10m). Batch 12 plates are simplified or stylised. Words and Hint 1 sentences should be checked by speakers. Source lines reworded from the supplied file:
- "Micronesian federation north of Papua New Guinea." → "Pacific federation north of Papua New Guinea."
- "Tiny monarchy on the French Riviera." → "Tiny monarchy on the Riviera coast."
- "Historic homeland of the Mongol Empire." → "Heartland of Genghis Khan's vast empire."
- "Lusophone country bordering South Africa and Zimbabwe." → "Country bordering South Africa and Zimbabwe."
- "Southeast African republic along the Mozambique Channel." → "Southeast African republic on the Indian Ocean."
- "Mainland Southeast Asian nation formerly called Burma." → "Mainland Southeast Asian nation west of Thailand."

## v27: batch 14
`data/wildcard_clues_14.txt` (pw, pa, pg, py, pe, ph, pl, pt, qa, ro) brings the pool to 140; Test Run shows it as Batch 14 (131–140). Palau and Qatar use 10m outlines; Palau draws its main island group only and Portugal mainland only (`lib/geo.ts`). Batch 14 plates are simplified or stylised. Words and Hint 1 sentences should be checked by speakers.
Source lines reworded from the supplied file (name or language leaks):
- "Over eight hundred distinct local languages across steep terrain." → "Hundreds of distinct clan cultures across steep terrain."
- "Eastern half of New Guinea plus offshore islands." → "Half of a huge tropical island, plus many offshore isles."
- "Guaraní heritage, harp music, and bitter-herb tea gourds." → "Indigenous and mestizo heritage, harp music, and bitter-herb tea gourds."
- "Subtropical wetlands along the Paraguay River." → "Subtropical wetlands beside a broad north-south river."

## v26: batch 13
`data/wildcard_clues_13.txt` (np, nl, nz, ni, ne, ng, mk, no, om, pk) brings the pool to 130; Test Run shows it as Batch 13 (121–130). Namibia's plate is now black on yellow. North Macedonia uses a 10m outline; the Netherlands, New Zealand and Norway draw mainland only (`lib/geo.ts`). Batch 13 plates are simplified or stylised. Words and Hint 1 sentences should be checked by speakers.
Source line reworded from the supplied file (it named the country): "Scandinavian monarchy facing the Norwegian Sea." → "Scandinavian monarchy on the Atlantic coast."

## v28: batch 15
`data/wildcard_clues_15.txt` adds countries 141–150 (ru, rw, kn, lc, vc, ws, sm, st, sa, sn). The pool now contains 150 countries, 450 variants and 1,350 timed clues. The six small states kn, lc, vc, ws, sm and st use 10m outlines. Plates are stylised and omit national identifiers. Words and Hint 1 sentences should be checked by speakers.

Clue edits remove answer and language references, avoid a capital-name match and correct geography.

- “Highland republic west of Lake Victoria.” → “Highland republic between Uganda and Burundi.”
- “Twin volcanic cones linked by a shallow sandbar.” → “Twin volcanic islands separated by a narrow channel.”
- “Volcanic island country east of Barbados.” → “Volcanic island country northwest of Barbados.”
- “Polynesian island nation west of American Samoa.” → “Polynesian island nation east of Fiji.”
- “Independent Samoan islands in Oceania.” → “Independent Pacific nation centred on Upolu and Savaiʻi.”
- “Lusophone archipelago south of Nigeria.” → “Equatorial archipelago south of Nigeria.”
- “Smallest African country by population.” → “Two main islands off the west coast of Central Africa.”
- “Shares a land border almost solely with one neighbor.” → “Surrounds a river nation on three sides.”
- “Major oil reserves bordering the Persian Gulf.” → “Major oil reserves along the eastern Gulf coast.”

## v29: batch 16
`data/wildcard_clues_16.txt` adds countries 151–160 (rs, sc, sl, sg, sk, si, sb, so, za, ss): 160 countries, 480 variants and 1,440 timed clues. Seychelles and Singapore use 10m outlines; existing outlines remain unchanged. Plates are stylised and omit national identifiers; language words and Hint 1 sentences should be checked by speakers.
Source clue edits (editorial aside, capital-like references and geographical precision):
- “Smallest population of any African country? Wait—no, stay accurate: compact archipelago off East Africa.” → “Compact archipelago off East Africa.”
- “Coastal country south of Conakry.” → “Coastal country between Guinea and Liberia on the Atlantic.”
- “East African nation bordering Djibouti, Ethiopia, and Kenya.” → “East African nation bordering Ethiopia and Kenya.”
- “Maritime microstate on the Strait of Malacca.” → “Maritime microstate at the eastern gateway to the Strait of Malacca.”

Validation uses a pinned development-only `tsx` dependency via Node's import hook (Node 20.19+ or 22+); no application dependencies were upgraded.

Batch 16 plate references (layouts are simplified rather than exact replicas):
- https://signlore.org/en/licence-plates/
- https://globallicenseplates.com/en/countries/seychelles/format
- https://en.wikipedia.org/wiki/Vehicle_registration_plates_of_Sierra_Leone
- https://en.wikipedia.org/wiki/Vehicle_registration_plates_of_Singapore
- https://en.wikipedia.org/wiki/Vehicle_registration_plates_of_Slovakia
- https://en.wikipedia.org/wiki/Vehicle_registration_plates_of_Slovenia
- https://matriculasdelmundo.com/en/solomon-islands.html
- https://globallicenseplates.com/en/countries/somalia/format/
- https://en.wikipedia.org/wiki/Vehicle_registration_plates_of_South_Sudan

## v30: batch 17
Adds countries 161–170 in source order: Spain (es), Sri Lanka (lk), Sudan (sd), Suriname (sr), Sweden (se), Switzerland (ch), Syria (sy), Tajikistan (tj), Tanzania (tz), Thailand (th). Total: 170 countries, 510 variants, 1,530 clue lines. All ten use existing 50m outlines by ISO numeric ID; no changes to the geometry dataset or renderer. Sri Lanka is the coarsest new silhouette (89 projected vertices, 3 rings); recognizable but noticeably smoothed, so consider a targeted higher-resolution outline later, not a world-wide upgrade.

Ten 4×3 flag-icons SVGs were added under the existing MIT license (https://github.com/lipis/flag-icons); Syria uses the current flag. Required standard-mode words, capital and language fields are retained; the new words and sentence hints should be reviewed by native speakers. New aliases and ISO alpha-3 codes support all ten countries. The exact guess `ch` now resolves to Switzerland rather than the previous prefix match for Chad; Chad remains playable under its existing name and ISO codes.

Editorial edits to Batch 17 (matching the bundled text and TypeScript):
- Switzerland v2 tier2: replace the language-count clue with neutrality and direct democracy.
- Syria v3 tier1: use the current green/white/black flag with three red stars (2025 constitutional declaration, article 6: https://www.refworld.org/sites/default/files/2026-06/sryia_constituional_declaration.pdf).
- Sudan v2 tier3 and Thailand v2 tier2: avoid printing the answer name in the wildcard clue.
- Sri Lanka v2 tier3: clarify its location across the Gulf of Mannar from India, rather than within the gulf.

Private plate patterns are simplified and omit identifying artwork, country names and separate codes. Tanzania's identifying T prefix is also omitted. Existing rules are unchanged. References:
- https://en.wikipedia.org/wiki/Vehicle_registration_plates_of_Spain
- https://kapo.tg.ch/public/upload/assets/139201/License%20plate%20Guide%20Asia%202023%20ENG%20ROADPOL.pdf (Sri Lanka and Tajikistan)
- https://www.matriculasdelmundo.com/en/sudan.html
- https://globallicenseplates.com/en/countries/suriname/
- https://www.dtksoft.com/files/plate-formats.pdf (Sweden and Switzerland)
- https://en.wikipedia.org/wiki/Vehicle_registration_plates_of_Syria
- https://en.wikipedia.org/wiki/Vehicle_registration_plates_of_Tanzania
- https://tanzlii.org/sw/akn/tz/act/gn/2001/177/eng%402002-07-31
- https://tkhsecurity.atlassian.net/wiki/spaces/KB/pages/9167410859 (Thailand)


## v31: batch 18
Adds exactly countries 171–180 in source order: Timor-Leste (tl, 626), Togo (tg, 768), Tonga (to, 776), Trinidad and Tobago (tt, 780), Tunisia (tn, 788), Turkey (tr, 792), Turkmenistan (tm, 795), Tuvalu (tv, 798), Uganda (ug, 800), Ukraine (ua, 804). Total: 180 countries, 540 variants, 1,620 clue lines. Existing entries and existing plate rules are unchanged. The ten new records retain the required standard-mode capital, language, words and sentence fields; the wildcard clues themselves do not disclose a capital or language. New standard-mode vocabulary and sentences are best reviewed by native speakers. New 4×3 flag-icons SVGs follow the existing MIT license (flag-icons 7.9.0).

Batch 18 editorial changes, applied identically in the text and TypeScript:
- Togo v1 tier3: removed Lomé; v2 tier3: removed Francophone.
- Tunisia v2 tier2: replaced the Gulf of Tunis with the Mediterranean coast.
- Tonga v2 tier3: clarified that the islands are near the International Date Line rather than straddling it.
- Tuvalu v3 tier1: describes the Union Jack instead of a canton crest.
- Ukraine v3 tier3: corrected east of Belarus to south of Belarus.

Geometry: nine countries use the existing 50m atlas. Timor-Leste (67 projected vertices), Tonga (29) and Trinidad and Tobago (36) are coarse at 50m and are explicitly flagged for later targeted improvement. Tuvalu is absent from 50m, so only its nine-polygon 10m geometry was appended (57 projected vertices, still very coarse). Added a Tuvalu-only map/centroid fallback so its menu globe can locate it, without touching any existing geometry or renderer. The microstate builder preserves every existing override. No global 10m upgrade.

Plate formats are simplified, randomized examples, not exact reproductions. Timor-Leste and Uganda use familiar legacy private formats; Uganda's identifying first letter is omitted along with its flag/hologram. The new plates omit country names, separate codes, flags and crests but retain appropriate colors and blank blue strips where applicable. The source descriptions for Tuvalu plates differ; the chosen example is the documented one-letter, five-digit variant. Existing rules including Namibia and NL/NO/DK/MERCOSUR are unchanged. References:
- https://en.wikipedia.org/wiki/Vehicle_registration_plates_of_Timor-Leste
- https://en.wikipedia.org/wiki/Vehicle_registration_plates_of_Togo
- https://en.wikipedia.org/wiki/Vehicle_registration_plates_of_Tonga
- https://en.wikipedia.org/wiki/Vehicle_registration_plates_of_Trinidad_and_Tobago
- https://en.wikipedia.org/wiki/Vehicle_registration_plates_of_Tunisia
- https://en.wikipedia.org/wiki/Vehicle_registration_plates_of_Turkey
- https://en.wikipedia.org/wiki/Vehicle_registration_plates_of_Turkmenistan
- https://matriculasdelmundo.com/en/tuvalu.html
- https://media.ulii.org/media/legislation/129465/source_file/ce3186e3562077e0/ug-act-si-1998-23-publication-document.pdf
- https://en.wikipedia.org/wiki/Vehicle_registration_plate


## v32: Batch 19 (195-country game roster)
Adds the supplied fifteen records, in order: United Arab Emirates (ae, 784), United Kingdom (gb, 826), United States (us, 840), Uruguay (uy, 858), Uzbekistan (uz, 860), Vanuatu (vu, 548), Vatican City (va, 336), Venezuela (ve, 862), Vietnam (vn, 704), Yemen (ye, 887), Zambia (zm, 894), Zimbabwe (zw, 716), Kosovo (xk, local map key 383), Palestine (ps, 275), Taiwan (tw, 158). Total: 195 playable countries/entities, 585 variants, 1,755 timed clue lines. The standard-mode metadata fields are retained; new vocabulary is representative and should be reviewed by native speakers. The existing guess-only South Korea decoy remains. The existing ten-at-a-time Test Run picker exposes the fifteen additions as Batch 19 (181–190) and Batch 20 (191–195), without any UI change.

Batch 19 source wording changes (the TXT and TypeScript agree):
- UAE v1 tier2: Gulf coast (avoids a language-like word in the geographic name).
- Uruguay v3 tier2: avoids naming the answer river; v3 tier3 removes the language and uses the second-smallest sovereign state by area.
- Uzbekistan v3 tier3: uses the Amu Darya as a geographical anchor.
- Vatican City v1 tier3: removes the capital name; v3 tier2 uses the country name Italy instead of the language-like adjective.
- Zambia v1 tier3: includes Angola in the border list.
- Palestine v3 tier3: removes the capital name.

Map wiring: 10m geometry appended only for Kosovo (the atlas uses its name rather than a numeric ID) and Palestine; the first 45 override features and 50m/110m atlas imports are unchanged. Taiwan (66 projected vertices), Vanuatu (172 across 14 rings, coarse individual island shapes) and Vatican City (5 vertices, the 10m source is even coarser) remain at 50m and merit a later targeted detail review. The full 10m world is not shipped. Flags follow the existing licensed flag-icons 7.9.0 assets.

The new plate rules are representative, randomized formats, not exact reproductions. Country names/codes and flag or crest artwork are omitted; the UK sample uses a yellow rear plate, Uruguay retains the shared blue MERCOSUR banner, Vanuatu uses white characters on dark with a light border, Yemen uses blue, Kosovo retains the blank blue strip, and Palestine uses green characters/border. Existing plate rules and styling are unchanged. Selected format references:
- https://en.wikipedia.org/wiki/Vehicle_registration_plates_of_the_United_Arab_Emirates
- https://en.wikipedia.org/wiki/Vehicle_registration_plates_of_the_United_Kingdom
- https://www.dmv.ca.gov/portal/vehicle-registration/license-plates-decals-and-placards/license-plates/
- https://en.wikipedia.org/wiki/Vehicle_registration_plates_of_Uruguay
- https://en.wikipedia.org/wiki/Vehicle_registration_plates_of_Uzbekistan
- https://police.gov.vu/what-we-do/safety-security/road-safety/74-registration-plates-and-numbers
- https://en.wikipedia.org/wiki/Vehicle_registration_plates_of_Vatican_City
- https://en.wikipedia.org/wiki/Vehicle_registration_plates_of_Venezuela
- https://en.wikipedia.org/wiki/Vehicle_registration_plates_of_Vietnam
- https://www.olavsplates.com/yemen_slow.html
- https://www.worldlicenseplates.com/world/AF_ZAMB.html
- https://en.wikipedia.org/wiki/Vehicle_registration_plates_of_Zimbabwe
- https://en.wikipedia.org/wiki/Vehicle_registration_plates_of_Kosovo
- https://en.wikipedia.org/wiki/Vehicle_registration_plates_of_Palestine
- https://mobile.moenv.gov.tw/polcar/English/pub_EN2.aspx

Scope note: the supplied v31 archive still contains the older Tonga clue ("never formally colonized") in both TS and TXT. As requested, all 180 pre-existing country records and source clues were left untouched, including that line. No GeoDuel or UI changes.

## v33: Consolidated post-roster audit (195 countries)

- Tonga variant 1 / tier 2 is restored to “Only Pacific island kingdom never annexed as a colony.” in both the TS dataset and Batch 18 text. The remaining 1,754 clue lines are unchanged.
- South Africa's initial QA roll is intentionally deterministic: `rng(hash('za-0'))` returns `AK TY 87 GP` with the existing random pattern. No hard-coded `BG VH 63 GP` fixture or seed exists in v32; no plate rule or visual is changed.
- Eight existing outline overrides now use geoBoundaries gbOpen ADM0 (release gb80, snapshot 1c423398df24ddf6e730b116567d2181c9782778d0459c3f3b76ca2f9f12b6bc). The stored coordinates remain WGS84 longitude/latitude, five decimal places, closed rings with clockwise exteriors and counter-clockwise holes (D3 convention). Topology-preserving simplification retains all rings in the selected region; North Macedonia and fragmented countries get modestly larger budgets where useful. Palau retains the established main-group-only scope (east of 133°E).
- The US uses its existing 50m geometry: the 127 rings comprise 52 contiguous-US rings, 68 Alaska rings, and 7 Hawaiian rings. A single Mercator fit used to stretch high latitudes and compress mainland/Hawaii because Alaska's Aleutians span the antimeridian and Hawaii is far offshore. Only Hint 2 for numeric ID 840 now uses three non-overlapping fitted panels (Albers for the lower 48, Alaska-centred conic equal-area, local Mercator for Hawaii). Insets are independently scaled and not at a common map scale; all rings are retained and bounds use the union of the three panels. The globe's geographic data and centring remain unchanged.
- The QA metadata labels the eight sources `geoBoundaries` (no false nominal map scale) and the US `50m inset`; ring counts are calculated from geometry. The other outlines and 110m/50m imports are unchanged. Normal builds and even `REBUILD_ALL=1` preserve curated geoBoundaries overrides.

### Targeted source data and attribution

The following derived ADM0 geometries in `data/microstate-outlines.json` were simplified and rounded from [geoBoundaries](https://www.geoboundaries.org/api), with original source, boundary ID, immutable source URL, license, simplification tolerance, and vertex/ring counts stored in each updated feature's properties. Counts include closed-ring endpoints.

| Country | Source vertices retained | Rings | Original source and license |
|---|---:|---:|---|
| Barbados | 280 | 1 | geoBoundaries / Wikimedia, CC BY 2.5 |
| Dominica | 279 | 1 | geoBoundaries / Wikimedia Commons, CC BY 2.5 |
| Bahrain | 358 | 12 | © OpenStreetMap contributors / Wambacher, ODbL 1.0 |
| Monaco | 280 | 1 | © OpenStreetMap contributors / Wambacher, ODbL 1.0 |
| Nauru | 220 | 1 | © OpenStreetMap contributors / Wambacher, ODbL 1.0 |
| Malta | 330 | 6 | geoBoundaries / Wikimedia Commons, public domain |
| North Macedonia | 420 | 2 | EuroGeographics / Regional IM Working Group – Europe, CC BY 4.0 |
| Palau (main group) | 360 | 13 | © OpenStreetMap contributors / Wambacher, ODbL 1.0 |

License texts: [CC BY 2.5](https://creativecommons.org/licenses/by/2.5/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/), [OpenStreetMap copyright and attribution](https://www.openstreetmap.org/copyright). The four OSM-derived features are made available under ODbL 1.0 in the included GeoJSON; the other attributed features retain their indicated licenses. These are administrative boundary source snapshots, not live shoreline surveys.

No UI, GeoDuel, or random plate generation code was changed.

## v33.1: United States inset framing
The shared outline renderer draws two subtle, theme-aware, non-scaling 1px rectangle strokes for the Alaska and Hawaii inset panels only. The contiguous US is unboxed; the original 50m inset path, all 127 rings, viewBox, and other country data are unchanged. Standard Hint 2, GeoRush and /dev pass the country ID to the shared renderer.
