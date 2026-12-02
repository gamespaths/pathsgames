# Step 16 — Mobile book and preferences: test list

## Status

- **State:** closed by the owner (December 2, 2026) — every item `[ DONE ]` or `[ UNIT ]`
- **Version:** 1.16.0 (updated December 2, 2026)
- **Step file:** [Step16_MobileBookAndPreferences.md](../Step16_MobileBookAndPreferences.md) part B (§6.3–6.17); part A in [Step 15 list](./Step15_PlayAndPageTurn.md) items 33–45
- **Changed:** react-game · **Unchanged:** Java, Python, AWS, react-admin, OpenAPI, Flyway, Robot
- **Automated:** unit + build green (December 2, 2026): vitest 198 files, 2388 passed, 3 skipped
- **Env keys:** `VITE_PHONE_PAGE_FOCUS` new (§0)

Legend: `[ ]` to do · `[ DONE ]` checked by the owner · `[ UNIT ]` covered by unit tests ·
`[ ROBOT ]` covered by Robot suites · `[ NOT TESTABLE ]` with the reason.
For each point: **Done** = what changed, **Test** = what to try, **Expected** = the expected result.

---

## 0. Before starting

- **Environment variables:** none new for step 16. One code default changed: `VITE_SHOW_MOBILE_CARD_CHARACTERISTICS`
  is now `false`. Step 15's 1.15.0 adds `VITE_ANIM_COVER` and `VITE_ANIM_COVER_MAX_S` to react-game `.env.example` and the
  alpha workflow (last two rows). On November 26 `.env`, `.env.test` and `.env.alpha` have no `VITE_ANIM_*` and no
  `VITE_SHOW_*` key, so the code defaults apply. To try a switch, add the key to react-game `.env` and restart `npm run dev` (Vite reads `.env` only at
  start); remove it afterwards. The agent never edits `.env*`. A choice made in the Preferences card wins over these env
  defaults; the OS reduced motion wins over both.
  **1.16.0:** no new or changed key (`.env.example` untouched). On November 30 react-game `.env` sets every `VITE_ANIM_*`
  key to its default (`VITE_ANIM_TURN_MODE=full`, `VITE_ANIM_SPEED=0.25`, ...), `VITE_MATCH_START_DELAY=1` and the
  Cloudflare test key; the two rows marked 1.16.0 below are existing keys the new items use.
  **1.16.0 §6.15 (phone page focus):** one new key, `VITE_PHONE_PAGE_FOCUS`, added to react-game `.env.example` (`true`).
  On November 30 it is in none of `.env`, `.env.test`, `.env.alpha` or the alpha workflow (`alpha-deploy-website.yml`),
  so the code default (on) applies everywhere; only item 116 needs it (the owner edits `.env`).
  **1.16.0 §6.17 (December 2):** no new or changed key; items 131–138 need none.

  | Variable | Where | Who reads it | Value | When needed |
  |---|---|---|---|---|
  | `VITE_SHOW_MOBILE_CARD_CHARACTERISTICS` | react-game `.env` (not in `.env.example`) | `src/constants/features.js` → `PageRightMain` | `false` (new default); `true` brings the phone status card back | item 9 |
  | `VITE_ANIM_TURN` | react-game `.env` | `src/constants/animations.js` → `PreferencesProvider` → `AnimationProvider` | `true` (default) | item 22 |
  | `VITE_ANIM_TURN_MODE` | same | same → `mobileTurn.js` `run` | `full` (default) or `simple` | item 21 |
  | `VITE_ANIM_SPEED` | same | same; clamped to 0.1–4 | `0.25` (default) | item 24 |
  | `VITE_CF_TURNSTILE_KEY` | react-game `.env` | `src/utils/turnstile.js` | `1x00000000000000000000AA` (Cloudflare test key, `.env.example`) or empty (no check) | items 31, 45 |
  | `VITE_ANIM_COVER` (1.15.0) | react-game `.env`, `.env.example`; alpha `vars.VITE_ANIM_COVER` | `src/constants/animations.js` → `RouteBook` | `true` (default); `false` = no book change and no first-load opening | items 58, 59 |
  | `VITE_ANIM_COVER_MAX_S` (1.15.0, env only, no preference row) | same; alpha `vars.VITE_ANIM_COVER_MAX_S` | same → `swapTimings` in `bookSwap.js` | `10` (default, seconds); `0` = no limit; negative or text → 10 | item 58 |
  | `VITE_MATCH_START_DELAY` (1.16.0 use, existing key) | react-game `.env` (`1` today), `.env.example` (`20`) | `delaySeconds()` in `features/start-match/useMatchStart.js` | seconds each phase card counts down; `15` gives time to watch the scroll and to cut the network; put `1` back afterwards | items 70–73 |
  | `VITE_CF_TURNSTILE_KEY` (1.16.0 use) | react-game `.env` | `src/utils/turnstile.js` → `useAntibot` | `1x00000000000000000000AA` (always passes); `2x00000000000000000000AB` (Cloudflare test key that always fails) for item 65; restore afterwards | items 64–67, 74 |
  | `VITE_PHONE_PAGE_FOCUS` (1.16.0 §6.15, new; env only, no preference row) | react-game `.env`, `.env.example` (`true`); not in the alpha workflow | `readPhonePageFocus()` in `src/constants/features.js` → `PHONE_PAGE_FOCUS` → `Book` prop `pageFocus` | missing, empty or any other word = on (default); `false`, `0`, `no`, `off` = off (both pages always); remove the line afterwards | item 116 |

- **Servers** (start them yourself):
  - a backend on 8042: `cd code/backend/java && mvn -pl ms-launcher spring-boot:run`
    or `source .venv/bin/activate && cd code/backend/python && python3 -m app.launcher`;
  - react-game: `cd code/frontend/react-game && npm run dev` → http://localhost:5174. For a real phone on the same network:
    `npm run dev -- --host`, then open `http://<PC address>:5174` on the phone. Google sign-in works only on registered
    origins (http://localhost:5174 and the alpha site), not on a LAN address: do the Google items on the PC.
- **Game data:** a running match with items in the bag, a story with choices, training and an end game (as in step 15).
- **Devices:** DevTools device mode with a touch preset (390×844, 360×740, custom 320×640, sideways 844×390), desktop
  1440×900, 1024×768 and 800×1000; a real Android phone with Chrome (vibration, tap flash) and an iPhone with Safari
  (scroll lock, no vibration). Keep DevTools undocked (or the viewport taller than 500px) on desktop items: a viewport wider
  than tall and at most 500px high counts as "phone sideways" for the card columns even at 1440 wide (§3, risk 3).
  Reduced motion: DevTools → Rendering → "Emulate CSS media feature prefers-reduced-motion: reduce"; Android "Remove
  animations"; iPhone Settings → Accessibility → Motion → "Reduce Motion".
  1.16.0 adds 1120×800 and 1121×800 (the tablet / desktop edge of the Preferences items 86–88), a Google account whose
  saved language differs from the device (item 74), and a low-end Android phone if you have one (item 84). The second pass
  adds 1920×1080, 1700×900, 1470×900, 1440×800 and 1280×800 (book width and deal flight, items 99, 100). §6.15 (items
  103–118) uses the sizes above (390×844, 320×640, 844×390, 800×1000, 1024×768, 1440×900), Network "Slow 3G" (items 106,
  113) and both real phones (item 115).
- **Timings at the default speed 0.25** (written on `<html>` as `--t-*`): mobile sheet 2.48 s (`--t-sheet: 2480ms`), simple
  swing 2.08 s, fade 0.8 s, lift 0.96 s, flight 2.24 s; 1.15.0 adds slide 2.4 s and close 1.04 s (a phone book change
  2 × (sheet + slide) = 9.76 s, under the 10 s cap). At ½× all halve, at 1× the sheet takes 0.62 s.
  1.16.0 phone page change in `full` mode: one fade, `--t-fade: 800ms` at ¼× (400ms at ½×, 200ms at 1×), after the
  instant jump to the top (`BASE_TIMINGS.fade` 200 in `constants/animations.js`). The shrink turn of the first 1.16.0
  build (zoom + sheet + zoom, about 5 s) is gone; `--t-zoom` stays for the phone book change (item 58).
- **Test hooks:** `<html>` carries `data-pg-theme`, `data-pg-size`, `data-pg-cols` (absent with Auto) and `data-pg-reduced`
  (OS reduced motion only), plus the class `is-turning` while a phone sheet is up; the sheet is `div.m-sheet` on `<body>`,
  with `div.m-cast` and the touch blocker `div.m-blocker`; `.book-wrapper` keeps `data-direction` and `data-page-key`
  (step 15). The choices live in localStorage under `pathsgames.preferences`. 1.15.0: during a phone book change `<body>`
  holds `div.m-blocker`, the old slice copy `div.m-sheet.m-sheet--tabs` and the cover `div.m-sheet.m-cover`, and
  `.route-book` has `is-swapping` (the live book hidden); the stage has `book-stage--game-tabs` and/or `book-stage--home-tab`.
  1.16.0: during a phone page fade `<body>` holds `div.m-blocker` and one `div.m-sheet` (the old visible slice, its tabs
  hidden); `m-blocker--table` and `m-sheet--tabs` on a page change belonged to the removed shrink turn (`m-sheet--tabs`
  stays only in the phone book change). During a table deal (desktop, tablet) `<body>` holds one `div.deal-clip` per card
  in flight, each with one `div.pg-card.deal-copy` and an inline `clip-path: path("M… Z")` (item 99). Card 7 is
  `.pg-card--loadout-stats`, its (i) `button.gc-footer__btn--icon` (test id `match-start-info`); a page's tip link is
  `button.gc-credits__tip` (test id `credit-tip`), the open tip `tip-note` (item 98). On the start page: the left
  story card is wrapped in `div.start-match-story` (attribute `hidden` under a preview), its text ends with
  `div.start-match-note` (antibot, success line, start error); the phase cards have `start-match-phase--creating` /
  `--joining` / `--running`; test ids `match-start-action`, `terms-select`, `antibot-retry`, `match-retry`, `match-error`.
  Top button bar: `div.book-page-buttons.book-page-buttons--top`, its buttons with `-top` test ids.
  §6.15: while the upper page is hidden `div.book-wrapper` has the class `book-wrapper--solo`; the hidden page is
  `div.book-page-left` (still in the DOM, Computed `visibility: hidden`, `position: absolute`); the page arrows are
  `button.book-page-nav--back` (test id `page-back`, tooltip "Back" / "Indietro") and `button.book-page-nav--forward`
  (test id `page-forward`, tooltip "Go" / "Vai").
- **Git (December 2, 1.16.0, §6.17):** the earlier 1.16.0 work is committed (last `9ad7a950`); nothing staged. Unstaged
  in react-game `src`: 11 changed source files (`StoryCard.jsx`, `PlayerBook.jsx`, `usePlayerPage.js`,
  `PreferencesEditor.jsx`, `OptionPicker.jsx`, `StartMatchFlow.jsx`, `PlayerPage.jsx`, `en.json`, `it.json`, `main.css`,
  `preferences.css`) and 9 test files; also the step file, this list and three Robot golden fixtures
  (`41_alpha_prep/fixtures/golden/export_{aws,java,python}.json`, not part of §6.17).
- **Git (November 30, 1.16.0, §6.15):** still nothing staged or committed. Unstaged in react-game: `.env.example`,
  `README.md` and 25 changed source files in `src` (the second-pass list plus `components/book/Book.jsx`,
  `constants/features.js` and `features/gameplay/cards/LocationCard.jsx`; `Card.jsx`, `mobileView.js`,
  `StartMatchFlow.jsx` and `mobile.css` changed again); the same 23 changed and four deleted test files; untracked as below
  plus `components/book/PageFocus.js`, `test/PageFocus.test.jsx` and `test/PageFocusBooks.test.jsx`. The wiki files of
  this step (`INDEX.md`, `Roadmap.md`, the step files, the Step 14–16 lists) are unstaged.
- **Git (November 30, 1.16.0, second pass):** still nothing staged or committed. Unstaged in react-game `src`: 22 changed
  source files (the list below without `BookPages.jsx`, which is back to its committed state, plus `hooks/useDeal.js` and
  `styles/book.css`); 23 changed test files, the same four deleted, untracked as below plus `test/AttributesTip.test.jsx`.
  The doc pass is editing `README.md`, `INDEX.md`, `Roadmap.md`, the step file and the Step 15 list (unstaged).
- **Git (November 30, 1.16.0):** nothing staged, nothing committed; the 1.16.0 version bump is committed (`9599a527`).
  Unstaged in react-game `src`: 21 changed source files (`StartMatchFlow.jsx`, `ConfigView.jsx`, `StartMatchPage.jsx`,
  `StoryPage.jsx`, `GamePage.jsx`, `HomePage.jsx`, `mobileTurn.js`, `bookSwap.js`, `BookPages.jsx`, `BookPageLeft.jsx`,
  `BookPageRight.jsx`, `Card.jsx`, `CardButtons.jsx`, `mobileView.js`, `PreferencesEditor.jsx`, `en.json`, `it.json`,
  `animations.css`, `main.css`, `mobile.css`, `preferences.css`) and 22 test files; deleted `StartBook.jsx`,
  `MatchStatus.jsx`, `StartBook.test.jsx`, `StartBookCoverage.test.jsx`; untracked `components/book/PageSide.js`,
  `features/start-book/loadoutConfig.js`, `features/start-match/useMatchStart.js`, `test/fixtures/startMatch.js` and four
  new suites. The doc pass is editing `README.md`, `INDEX.md`, `Roadmap.md` and the step file at the same time (unstaged).
- **Git (November 26):** steps 14–16 B were committed with 1.14.0 (`eecbe160`); the 1.15.0 work is unstaged (untracked
  `RouteBook.jsx`, `bookSwap.js`, `AntibotSuccess.jsx`, `RouteBook.test.jsx`, `bookSwap.test.js`), nothing staged, plus the
  owner's 1.15.0 version bump. The rest of this point is the November 25 state. Step 16 B adds untracked files: `components/book/mobileTurn.js`,
  `utils/haptics.js`, `preferences/settings.js`, `preferences/PreferencesContext.jsx`,
  `features/preferences/PreferencesCard.jsx`, `features/preferences/PreferencesEditor.jsx`, `styles/preferences.css` and four
  test files (`mobileTurn`, `preferencesSettings`, `PreferencesContext`, `PreferencesCards`). Its changes to `providers.jsx`,
  `devicePreferences.js`, `features.js`, `Book.jsx`, `BookBookmarks.jsx`, `GameBook.jsx`, `mobileView.js`, `PlayerBook.jsx`,
  `UserMatchesList.jsx`, `cookieConsent.js`, `en.json`, `it.json`, `main.css`, `book.css`, `mobile.css`, `variables.css` are
  unstaged and mixed with steps 14 and 15 (as are the untracked `animations.js`, `AnimationContext.jsx`, `BookPages.jsx`,
  `pageTurn.js`, `PlayContext.jsx`, `animations.css`). The pom.xml, package.json, `Footer.jsx`, `FooterBar.jsx`,
  `template.yaml`, echo handler, `application.yml`, `config.py`, `pyproject.toml` and root `.env.example` changes are the
  owner's 1.14.0 version bump.

---

## 1. Steps, in order

- [ UNIT ] **1. Unit tests** (green, run again only after a change)
  - `cd code/frontend/react-game && npx vitest run --coverage`
  - Result on December 2 (1.16.0 §6.17, dev report): 198 files, 2388 passed, 0 failed, 3 skipped. New tests item 139.
  - Result on December 1 (1.16.0 end game ending first, dev report): 198 files, 2376 passed, 0 failed, 3 skipped;
    `EndGameBook.jsx` 100% coverage. New tests items 125–130.
  - Result on December 1 (1.16.0 antibot in view, dev report): 198 files, 2374 passed, 0 failed, 3 skipped. Coverage:
    `StartMatchFlow.jsx` 100% lines, 96.89% branches; `TurnstileWidget.jsx` 100% lines (only the older no-site-key
    branch uncovered). New tests item 124.
  - Result on November 30 (1.16.0 §6.15 phone page focus; dev report, run again by the tester with coverage, same
    numbers): 198 files, 2360 passed, 0 failed, 3 skipped. Coverage overall: statements 99.25%, branches 96.35%, functions
    99.56%, lines 99.74%. New `components/book/PageFocus.js` 7/7 lines, 5/5 branches, 5/5 functions; changed `Book.jsx`
    44/44, 94/94; `mobileView.js` 33/33, 26/26; `LocationCard.jsx` 100%; `features.js` 19/19, 20/21 (the partial, line
    57, is older code); `Card.jsx` 54/54, 235/244 (the new focus line 109 fully covered, the partials on older lines);
    `StartMatchFlow.jsx` 139/139, 132/137 (the new block, line 352, covered). New suites `PageFocus` (18) and
    `PageFocusBooks` (8), item 117.
  - Result on November 30 (1.16.0 second pass: fade, Character card, tip, deal clip, book width; run twice by the tester
    with coverage, same numbers as the dev report): 196 files, 2334 passed, 0 failed, 3 skipped. Coverage overall:
    statements 99.23%, branches 96.32%, functions 99.49%, lines 99.74%. `mobileTurn.js` 144/144 lines, 71/71 branches,
    47/47 functions (the shrink code removed); `useDeal.js` 138/138, 80/81 (the only partial is new line 115, `if (clip)`:
    a flying copy without a clip layer is never followed in a test); `CardButtons.jsx` 45/45, 127/134 (no partial branch on a
    changed line, `previewIconOnly` fully covered); `Card.jsx` 53/53, 227/237 (changed lines 181 `name ??
    label` and 271 as before); `loadoutCards.js`, `CardCreditsBar.jsx`, `bookSwap.js` 100%; `StartMatchFlow.jsx` 139/139,
    132/137. New suite `AttributesTip` (2); updated `mobileTurn`, `BookPages`, `GameBookTurns`, `DealtList`, `CardButtons`,
    `StartMatchFlowCoverage` and others (23 changed suites in all).
  - Result on November 30 (1.16.0, run twice by the tester with coverage, same numbers as the dev report): 195 files,
    2328 passed, 0 failed, 3 skipped. Coverage overall: statements 99.23%, branches 96.34%, functions 99.49%, lines
    99.74%. New modules: `useMatchStart.js` 87/87 lines, 66/66 branches; `loadoutConfig.js` 21/21, 47/48; `PageSide.js`
    100%. Changed: `StartMatchFlow.jsx` 141/141 lines, 132/137 branches (96.35%); `mobileTurn.js` 182/182, 105/105;
    `bookSwap.js` 240/240, 159/159; `mobileView.js` 31/31, 24/24; `PreferencesEditor.jsx` 30/30, 23/23; `ConfigView.jsx`,
    `StartMatchPage.jsx`, `StoryPage.jsx`, `BookPageLeft.jsx`, `BookPageRight.jsx` 100%; `BookPages.jsx` 86/86, 84/86;
    `Card.jsx` 53/53, 226/236 and `CardButtons.jsx` 45/45, 122/129 (whole files: only two partial branches sit on
    changed lines, `Card.jsx` 180 `name ?? label` and 270 the `afterDescription` condition).
  - 1.16.0 new suites: `StartMatchLoadout` (18), `CardTopButtons` (12), `loadoutConfig` (9), `useMatchStart` (7), plus the
    fixture `fixtures/startMatch.js`; `StartBook` and `StartBookCoverage` deleted (cases moved); 22 suites updated.
  - Result on November 26 (1.15.0, `npx vitest run`, run once by the tester): 191 files, 2255 passed, 0 failed, 3 skipped.
    Coverage not measured again; the figures below are the 1.14.0 ones.
  - Result on November 25 (run again by the tester, same numbers as the dev report): 189 files, 2138 passed, 0 failed,
    3 skipped (before part B: 185 files, 2067 passed). Coverage overall: statements 99.13%, branches 95.47%, functions
    99.5%, lines 99.66%.
  - The six new modules (`mobileTurn.js`, `haptics.js`, `settings.js`, `PreferencesContext.jsx`, `PreferencesCard.jsx`,
    `PreferencesEditor.jsx`): 222/222 lines, 167/167 branches, 82/82 functions (100%). Changed files: `devicePreferences.js`
    and `mobileView.js` 100%; `Book.jsx` 69/69 branches; `BookBookmarks.jsx` 29/30; `UserMatchesList.jsx` 31/32;
    `PlayerBook.jsx` 56/61; `GameBook.jsx` 77/78 lines (line 218), 46/49 branches.
  - New suites: `mobileTurn` (13), `preferencesSettings` (20, `haptics` included), `PreferencesContext` (10),
    `PreferencesCards` (13); 20 suites updated (dev report).
  - Flaky check: four full runs (two with coverage, two without) and five isolated runs of `useGameplayResultsPlay` (13 tests):
    all green; the dev report's single failure was not reproduced (likely cause in §3).
- [ UNIT ] **2. Build:** `npx vite build` passes (run by the tester; only the "chunks larger than 500 kB" warning, as before).
  1.16.0: passes again on November 30 (built into a scratch folder, same single warning); second pass: build OK (dev
  report). §6.15: build OK (dev report; built again by the tester into a scratch folder, same single warning; the built
  CSS holds the two `book-wrapper--solo` rules). §6.17: built by the tester into a scratch folder on December 2, same
  single warning.
- [ DONE ] **3. Robot regression** (optional: no suite written or changed, every suite is API-only and no endpoint changed;
  1.16.0: not run, nothing changed for Robot, the start page uses the same create / join / start calls; second pass: not
  run, no suite changed, react-game only; §6.15 and §6.17: not run, react-game only, no API change)
  - `code/scripts/dev/run_robots/run_robot_with_local_java.sh`
  - `code/scripts/dev/run_robots/run_robot_with_local_python.sh`
  - Expected: all green as in 1.13.0.
- [ DONE ] **4. Manual tests** of section 2: phone sizes in DevTools, a real Android and iPhone, desktop, both languages.
  1.16.0: items 60–102 (start a Java or Python backend on 8042 and `npm run dev` as in §0); §6.15: items 103–118 (item
  116 needs a `.env` line and a restart of `npm run dev`); §6.17: items 131–138.
- [ DONE ] **5. Alpha deploy** (when you release): nothing new for step 16 (no env key; 1.16.0 §6.11–6.14 none either; §6.15
  adds `VITE_PHONE_PAGE_FOCUS`, which the alpha workflow does not pass, so the alpha build gets the default, on).
  Step 14's seven `VITE_ANIM_*` variables must still be set (step 14 list, item 3), plus step 15's `VITE_ANIM_COVER` and `VITE_ANIM_COVER_MAX_S` (1.15.0, GitHub
  `vars.*`). After it, item 50 and the phone items on the alpha site.
- [ DONE ] **6. Documentation:** `/doc-update`. To update: react-game `README.md` (new modules `preferences/`,
  `features/preferences/`, `components/book/mobileTurn.js`, `utils/haptics.js`, `styles/preferences.css`; the language
  buttons now live in the Preferences editor, §4 still says "language switcher in Navbar"; `pathsgames.preferences` in the
  cookie table; `VITE_SHOW_MOBILE_CARD_CHARACTERISTICS` defaults to false); `wiki/documentation_v1/INDEX.md` lines of Step15
  and Step16 still say "Analysed 1.13.0".
  1.16.0 (doc pass running on November 30): react-game `README.md` now describes the phone fade in `full` mode, the
  shuffle in `simple`, the deal clip and the 1360px book (unstaged, being edited); the Step 15 list note above its items
  134–141 now says they hold for `simple` mode only and points to the fade items 78–85 here.
  §6.15: react-game `README.md` already lists `VITE_PHONE_PAGE_FOCUS` and describes the page focus (unstaged); the step
  file §6.15 and §7 still said "To do / in development" while this list was written (another pass is updating it).

---

## 2. Manual tests

Phone items run at 390×844 in DevTools touch mode with the defaults (deal on, play on, turn on, `full`, speed 0.25) unless
the item says otherwise.

1.16.0: `/story/<id>` is only a redirect to `/start-match/<id>` (item 75). Where an older item says `/story/<id>` or "the
story loadout", the same loadout cards are now on `/start-match/<id>` (typing the old address still lands there).

### Vertical book on phones (§6.3, part B graphics)

- [ DONE ] **1. Book graphics in a match**
  - Done: the phone book is bound on its left edge: spine, thread and headbands on the left, gutter shading on the left of
    each page, stacked page edges on the right, ribbon moved to the right; cover, frame, stitching and corners kept.
  - Test: open `/play/<id>`; scroll from the top of the book to its bottom.
  - Expected: a dark spine (about 10px) with a dotted gold thread runs down the left edge of the cover, from about 34px
    under its top to 34px above its bottom, with a small striped gold headband at each end. Both pages have a soft dark
    shading along their left edge (about 28px) and three thin page edges showing on their right side. The upper page is
    rounded at the top, the lower one at the bottom. Gold corners at the four outer corners; the leather cover with its gold
    frame and stitching wraps both pages; the red ribbon hangs under the bottom edge near the right corner (not in the
    middle), the house tab just left of it (item 56). No horizontal scroll.
- [ DONE ] **2. Book graphics on the other books**
  - Test: `/story/<id>`, `/start-match/<id>`, `/player`, a policy chapter (footer "Privacy"), the Home, an end game.
  - Expected: the same spine, headbands, edges, shading and ribbon on every book. On the end game the end card is on top
    (rounded at the top) and the missions grid (or the story card, without missions) below it.

### Tabs on the book's edges (§6.4; the pills row was replaced by step 15's bookmarks per screen size, 1.15.0)

- [ DONE ] **3. Icon tabs on the book's top edge** (in a match)
  - Done: step 16's sticky pills row is gone (step 15 to-do "Bookmarks per screen size"): on phones the game tabs stand on
    the book's top edge, icon only, no badges; the house tab hangs under the book (item 56).
  - Test: look at the top of the book at 390×844, then at the same match at 1440×900.
  - Expected: phone: no bar under the navbar; five icon tabs (Position, Information, Backpack, Map, Missions) stand on
    the cover's top edge, no badges and no names; the house tab is not up there. Red Information or Backpack tab when a stat
    is critical or the bag is overloaded, light gold Missions tab after a mission changed, as on desktop. 1440: the tabs
    hang down the cover's right edge (step 15 list).
- [ DONE ] **4. No sticky bar: the tabs scroll with the book**
  - Test: scroll down to the last action card and back up.
  - Expected: the tabs go up with the book's top edge and leave the screen; nothing but the navbar stays at the top; back
    at the top they stand on the book's edge again.
- [ DONE ] **5. No sideways scroll** (360×740)
  - Test: swipe left and right starting on the tabs.
  - Expected: nothing scrolls sideways (there is no row to swipe) and the page never scrolls sideways; all five tabs show
    on the book, none cut by the screen edge.
- [ DONE ] **6. A tap opens**
  - Test: tap Backpack, then Map, then Position; tap the active tab.
  - Expected: each tap opens its page (with the turn of items 14–16) and the page goes back to the very top (item 57); the
    tapped tab turns parchment-light (active) and shows no name; the active tab does nothing.
- [ DONE ] **7. Long press: tooltip only** (DevTools touch and a real phone, Android and iPhone)
  - Test: press and hold the Map tab for about a second, release; the same on the house tab under the book; then a short
    tap on Map; then a swipe that starts on a tab.
  - Expected: after about half a second the drawn tooltip "Map" / "Mappa" shows by the tab and hides about 1.5 s after the
    release; nothing opens, no system menu, no text selection. On the house tab the tooltip reads "Back to the home page" /
    "Torna alla pagina iniziale" and the page stays. The short tap opens Map. The swipe scrolls the page up or down and
    shows no tooltip.
- [ DONE ] **8. Books without game tabs**
  - Test: `/story/<id>`, `/start-match/<id>`, `/player`, a policy chapter opened inside a match; then the Home.
  - Expected: no tab on the top edge (the book starts about 8px under the navbar); the house tab alone hangs under the
    book's bottom edge (item 56); in a match with a chapter open the game tabs are gone and only the house tab stays under
    the book. The Home has no tab at all.
- [ DONE ] **55. Phone tabs at 390 and 320 wide, and sideways** (new, 1.15.0)
  - Done: tabs `padding: 6px 10px 12px` with a 6px band, `font-size: 1rem`; under 360px `padding: 6px 3px 12px`
    (`mobile.css`); same look on every screen (`book.css`).
  - Test: a match at 390×844, at 320×640 (custom) and at 844×390; one tab active, a red one if you can (low life or an
    overloaded bag).
  - Expected: the five tabs on one line on the top edge, the first about 42px from the left corner, the last clear of the
    right corner; at 320 narrower, all five still on the book, none cut or wrapped. Each tab: light tan inside framed by a
    6px band of the cover's dark tooled leather on top and sides, a thin gold line and dashed stitching in the band, open
    at the bottom where it meets the cover; dark brown icon; the active tab parchment-light with a brighter gold line; red
    and gold tabs keep their colours. 844×390: the same tabs, icons only.
- [ DONE ] **56. Phone house tab under the book** (new, 1.15.0)
  - Test: in a match, on `/story/<id>` and on `/player` scroll to the end of the book; tap the house tab.
  - Expected: the house tab hangs under the book's bottom edge, about 72px from the right corner, just left of the red
    ribbon, upside down (band on the sides and bottom, open at the top against the cover, shadow downwards), with about
    46px of free page under it; it scrolls with the book, never pinned. The tap goes to the Home (in a match through the
    close card).
- [ DONE ] **9. Status card gone on phones**
  - Done: `SHOW_MOBILE_CARD_CHARACTERISTICS` defaults to `false` (`constants/features.js`).
  - Test: in a match look at the top of the right page; then set `VITE_SHOW_MOBILE_CARD_CHARACTERISTICS=true`, restart,
    reload, and look at 390 and at 1440.
  - Expected: default: no status card at the top of the board (no "Map", "Missions", "Backpack" rows with names). With
    `true`: the status card is back on phones only, its shortcuts one per row with names; never on desktop.
- [ UNIT ] **10. Tab details:** one `.book-bookmarks-row` holding both groups, house tab last of `--right`, no
  `.book-bookmark__label` (icon only, 1.15.0), stage classes `book-stage--game-tabs` / `book-stage--home-tab` (none on the
  Home), badges still in the markup, a long press shows the tooltip and never opens (also the house tab), a page with the
  house tab alone; the new default of the status card flag (`Book`, `BookBookmarks`, `GameBookBookmarks`, `features` tests).

### Sticky deck and deal on scroll (§6.4, §6.6)

- [ DONE ] **11. Page deck**
  - Done: step 14's page deck (three backs at the end of the right page) is shown on phones, sticky; the table pile stays
    hidden there.
  - Test: the Home, a match board, the story loadout and the `/player` grid; scroll each list; repeat at 844×390.
  - Expected: a small stack of three card backs (about 54px wide, the top one with the pulsing d20) rides the bottom right
    of the screen, about 12px above its edge, while the right page's card grid is on screen, and stops at the end of the
    right page. No ten-card table pile on phones, also sideways. A tap on a card under the deck reaches the card. No deck on
    a page without a dealt grid (a reading page, the loading page).
- [ DONE ] **12. Deal on scroll**
  - Test: the Home, scroll slowly through the stories; then a match with many action cards.
  - Expected: each card waits until about a fifth of it is on screen, then flies in face down from where the deck is now
    (bottom right) and flips on landing, a batch at a time; later batches leave from the deck's new place, not from the top
    of the page.
- [ DONE ] **13. Deal after a turn**
  - Test: in a match tap Backpack (with items in the bag), then Position.
  - Expected: the new page's cards wait while the sheet turns and are dealt only once it has gone.

### Mobile page turn (§6.5)

- [ DONE ] **14. Forward turn, right page changes**
  - Changed in 1.16.0 (fade): in `full` mode a phone page change is now the old view fading out over the new page; the
    single sheet swinging away described here no longer exists (`simple` keeps the 1.15.0 shuffle), see item 78.
  - Done: `components/book/mobileTurn.js` is the phone strategy of step 15's turn: the visible slice is copied on a fixed
    sheet, scrolling is locked, the scroll jumps under the sheet, then the sheet turns on its left edge.
  - Test: in a match scrolled to the middle of the board, tap Backpack; watch `<html>` and `<body>` in Elements.
  - Expected: what was on screen freezes as a sheet under the navbar; behind it the page has already jumped to the very
    top (1.15.0: not the right page's top any more); the sheet swings away to the left around its left edge, darkening,
    while a shadow on the page fades (about 2.5 s), and shows the tabs on the book's edge and the left page first, the bag
    below it. `<html>` has `class="is-turning"` and `<body>` holds `div.m-sheet`,
    `div.m-cast` and `div.m-blocker` only during the turn; then all are gone. `.book-wrapper` has
    `data-direction="forward"`.
- [ DONE ] **15. Forward turn, left page changes**
  - Changed in 1.16.0 (fade): the forward change is the fade and "Change" is on `/start-match/<id>`, see items 62, 78.
  - Test: on the board tap Information ("Informazioni"); on `/story/<id>` tap "Change" / "Cambia" on the class card.
  - Expected: the same sheet; underneath, the page lands at the very top (the tabs on the book's edge under the navbar, the
    new upper page first), as in item 14.
- [ DONE ] **16. Back turn**
  - Changed in 1.16.0 (fade): the back change is the same fade as forward (nothing swings in from the left), see item 79.
  - Test: from the bag tap Position; from the map tap Position; on `/player` open a match's (i), then its back arrow
    "Back" / "Indietro".
  - Expected: the old view freezes, the page jumps under it to the very top, then the new view swings in from the left
    edge over it while a shadow grows (about 2.5 s); then both copies go and the live page is exactly where the incoming
    sheet showed it.
    `data-direction="back"`.
- [ DONE ] **17. A turn from the end of a long page** (§3, risk 1)
  - Changed in 1.16.0 (fade): the part on screen now fades out over the new page; check it with item 78 (last test line).
  - Test: in the bag (or the `/player` grid with many matches) scroll to the very end, then tap Position (or a match's (i)).
    Repeat from the end of the Home list with the footer "Credits" / "Crediti".
  - Expected: only the part on screen turns. While the sheet turns the page underneath is already at the very top;
    when the sheet leaves, nothing slides, jumps or scrolls any more.
- [ DONE ] **57. Back to the very top on every page change** (new, 1.15.0; replaces step 16's "right page top" landing)
  - Changed in 1.16.0 (page focus), see items 103, 104, 108: a board card's (i) and the close card now show alone at the
    very top (the upper page hidden); only the map node still jumps to the lower page.
  - Done: `land()` in `mobileTurn.js` is `window.scrollTo({ top: 0 })` for forward, back, simple and a fade release;
    `landingOf` / `pageSignature` removed; `viewTop` is the navbar bottom only; `scrollBookToTop()` scrolls the document top.
  - Test: in a match scroll halfway down, then tap Backpack; scroll down the bag, tap Position; open Missions and its back
    arrow; "Sleep" / "Dormi". Repeat with Turn style "Simple" / "Semplice" and with Page turn "Off" / "Spento". After each,
    type `window.scrollY` in the console.
  - Expected: after every page change the screen shows the tabs on the book's edge right under the navbar and the left
    page first; `window.scrollY` is `0`; never the right page's top. Only right previews (a board card's (i), a map node,
    the close card) still jump to the lower page (item 20).
- [ DONE ] **18. Play on a phone: flight, hold, one turn or a fade**
  - Changed in 1.16.0 (fade): in `full` mode every play releases the hold with the fade, "Move", a forced movement and
    "Use" included (no turn any more); `simple` keeps the shuffle for those and the fade for plays that do not move; the
    desktop is unchanged, see items 80, 82.
  - Done: the flight aims at the top of the visible slice; the hold is the sheet itself. 1.15.0 (step 15 to-do): a play
    that does not move the character releases the hold with a fade (`runFade`) instead of a turn.
  - Test: a movement's (i) → "Move" / "Muovi"; an action "Do" / "Agisci" that leaves the character where it is, and one
    with a forced movement if the story has it; "Sleep" / "Dormi"; an item "Use" / "Usa" in the bag. Once with Network →
    "Slow 3G".
  - Expected: the picture lifts, then the whole card flies to the top centre of the visible book (about 60px under the
    navbar); the emptied view is held (no scrolling) while the board reloads. Move and the forced movement: ONE forward
    turn, landing at the very top on the new location. "Do" with no move and Sleep: no turn, the held view fades out
    (about 0.8 s) over the page already at the very top. "Use": ONE back turn, landing at the very top. With Slow 3G the
    view is held about 1 s, then the turn (or fade) shows the loading page and the new board appears with no second turn.
    This replaces step 15 item 34 ("no hold, no turn") on phones.
- [ DONE ] **19. Scroll lock and the navbar during a turn** (speed ¼×; DevTools and a real iPhone)
  - Test: during a turn swipe the page, tap a card and a tab; during another turn tap the navbar user button.
  - Expected: nothing scrolls or reacts under the sheet, on iOS too. The navbar stays usable (the blocker starts under it):
    the user button opens `/player`, no sheet, blocker or `is-turning` stays behind and the new page scrolls normally.
- [ DONE ] **20. Previews on phones: fade, no sheet**
  - Changed in 1.16.0 (page focus), see items 103, 108: the movement (i) now shows its page alone at the very top (the
    location hidden), no jump to the lower page; the map node still jumps there; the loadout (i) is unchanged.
  - Test: the (i) of a movement card, a map node, a loadout card on `/story/<id>`; their back arrows.
  - Expected: no sheet: the movement (i) and the map node jump to the card on the lower page; the loadout card's (i) (a
    left preview) goes back to the very top (1.15.0); every jump is instant (§3 risk 1) and the card fades in (0.8 s); the
    back arrow fades back.
- [ DONE ] **21. Simple mode**
  - Changed in 1.16.0: on phones `simple` is the 1.15.0 shuffle (Step 15 list items 134–138), not the swing below, see
    item 82.
  - Test: `VITE_ANIM_TURN_MODE=simple` and restart (or Preferences "Turn style" → "Simple" / "Semplice"); repeat items 14
    and 16.
  - Expected: no sheet; the page jumps at once to the very top, the upper page fades in from a light blur and the lower
    page swings in from 35° (around its left edge forward, its right edge back), about 2.1 s.
- [ DONE ] **22. Turn off**
  - Test: `VITE_ANIM_TURN=false` and restart (or Preferences "Page turn" → "Off" / "Spento"); a tab, a movement, "Change"
    on `/story/<id>`.
  - Expected: no sheet and no fade; the page goes straight to the very top (1.15.0: `BookPages` jumps once with no turn);
    a play still lifts and flies, then the loading page shows.
- [ DONE ] **23. Reduced motion on a phone**
  - Test: turn reduced motion on (DevTools, Android or iPhone setting); a tab, a movement, an (i).
  - Expected: `<html data-pg-reduced="true">`; no sheet, lift, flight, fade or deal, and no page deck; pages change at once
    and the page jumps instantly to the very top; a book change (item 58) just shows the new book. Turned off again, the
    next tab turns.
- [ DONE ] **24. Speed**
  - Changed in 1.16.0 (fade): a phone page change in `full` mode is one fade of 0.8 s / 0.4 s / 0.2 s (`--t-fade`), no
    sheet turns, see item 83.
  - Test: Preferences "Speed" / "Velocità" ¼×, ½×, 1×; after each, look at the `style` of `<html>` and turn a tab.
  - Expected: `--t-sheet: 2480ms` / `1240ms` / `620ms` (and `--t-flip` 3600 / 1800 / 900ms, `--t-fade` 800 / 400 / 200ms);
    the sheet turns in about 2.5 s / 1.2 s / 0.6 s.
- [ UNIT ] **25. Engine details:** (Changed in 1.16.0 (fade): in `full` mode forward, back and a held copy all fade the
  visible slice out, the copy without the edge tabs, see item 85.) The visible slice under the navbar only (1.15.0: no tab row), the copy without `id`,
  `data-testid`, `data-tip` and iframes (empty boxes), forward, back, simple and a fade release all landing at the document
  top (1.15.0, the `landingOf` rule removed), forward and back layers added and removed, scroll lock and busy flag released,
  the plain path without WAAPI, a book off screen, a held sheet released with a fade, simple mode, phone scroll jumps
  skipped while a sheet is up, `scrollBookToTop` → `window.scrollTo` top on phones, one jump when no strategy runs
  (`mobileTurn`, `MobileView`, `BookPages` tests); the phone flight target under the navbar (`PlayContext`); sleep and a
  non-moving action release with a fade, a forced movement turns forward (`useGameplayResultsPlay`, `GameBookTurns`). A
  copy taken on the other layout (the phone rotated past the breakpoint during a hold) is dropped with no turn; the 10 s
  hold safety (`BookPages` tests).

### Book change on phones (step 15 to-do "Book change between routes", 1.15.0)

- [ DONE ] **58. A cover closes and the next book opens** (new, 1.15.0; 390×844)
  - Changed in 1.16.0: the Home's story card opens `/start-match/<id>` (no `/story/<id>` step); the cover change itself
    is the same, see item 60.
  - Done: `RouteBook.jsx` and `bookSwap.js` (`phoneCover`): the visible slice, tabs included, copied; a cover closes over
    it, slides out left, the page goes to the top, the cover comes back from the right with the new title and opens.
  - Test: on the Home scroll halfway, tap a story card (Home → `/story/<id>`); then tap the house tab (→ Home); then
    `/player` → a match's "Resume". Once with Turn style "Simple" / "Semplice", once with `VITE_ANIM_COVER_MAX_S=0`.
  - Expected: what is on screen of the old book, its tabs too, freezes; a leather cover with the gold frame, the gold d20
    and the old book's title closes over it from its left edge, slides out to the left, comes back from the right with the
    new title over the new book (now at the very top) and opens on its left edge. Titles: Home book "Paths Games" with
    "Web gamebook" / "Librogame web"; a story book its title with "Paths Games". About 9.8 s at ¼× (under the 10 s cap, so
    the same with `0`), 2.4 s at 1×. During it `<html>` has `is-turning`, `<body>` holds `div.m-cover` and `div.m-blocker`,
    nothing scrolls; then all are gone, the new cards are dealt after the cover opens. Simple: the copy tilts, shrinks and
    fades, then the new book opens (about 3.6 s at ¼×). Home ↔ `/player` is a page turn, not a book change.

### Phone sideways (§6.6)

- [ DONE ] **26. Landscape 844×390**
  - Changed in 1.16.0 (fade): a tab now changes the page with the fade (item 78), not as item 14; right-page big cards
    with a button show the top bar sideways too (item 90).
  - Test: a match, `/story/<id>`, `/player`, the Home; tap a tab; open the Preferences editor.
  - Expected: the tabs stand on the book's top edge, icons only (no badges, no name, 1.15.0), the house tab under the book
    (items 55, 56); the picture beside the description
    (part A); card grids in 3 columns; the page deck at the bottom right and no table pile; a tab turns as in item 14. In
    the editor the "Card columns" options "1" and "4" are disabled.

### Touch guards, tap feedback and vibration (§6.7)

- [ DONE ] **27. No stuck hover**
  - Done: the lift and zoom hover rules apply only under `(hover: hover)`.
  - Test: DevTools touch preset (or a real phone): tap a story card on the Home, the body of a small action card, a loadout
    card cover, a choice card, a tab. Then on desktop hover the same with the mouse.
  - Expected: on touch nothing stays lifted, zoomed or recoloured after the tap (the small card's type badge may show: that
    rule is not a lift). On desktop the hover still lifts a card (up 3px, 3% larger), zooms its picture and colours a tab.
- [ DONE ] **28. Tap feedback** (real phone)
  - Changed in 1.16.0: the start button is "Start" / "Inizia" on the "Character" / "Bonus" card of the start page, see
    item 61.
  - Test: press and hold a card button ("Move" / "Muovi"), a tab that is not active, a language button in the Preferences
    editor, "Start Game" / "Inizia Gioco".
  - Expected: each shrinks a little (to 96%) while pressed and comes back on release; no grey or blue tap flash on Android.
    The active tab and disabled buttons do not shrink.
- [ DONE ] **29. Vibration on Android** (Chrome, the phone's vibration not muted)
  - Done: `utils/haptics.js` calls `navigator.vibrate(15)` inside the tap that starts a play.
  - Test: in a match tap "Move" / "Muovi", "Do" / "Agisci", a choice "Do" / "Scegli", "Sleep" / "Dormi", "Use" / "Usa",
    "Improve" / "Migliora", "End Game" / "Termina Partita"; then an (i), a tab, a back arrow, "Drop" / "Getta", "Change" /
    "Cambia" on the Preferences card. Then set Preferences "Vibration" → "Off" / "Spento" and tap "Move" again.
  - Expected: one very short tick at the tap of each play, also with Play off or reduced motion; nothing for the other
    buttons; nothing after Vibration Off.
- [ DONE ] **30. No vibration on iPhone**
  - Test: iPhone Safari: tap "Move"; open the Preferences editor.
  - Expected: no vibration and no error; the editor has no "Vibration" / "Vibrazione" row.
- [ UNIT ] **31. Haptics:** no API is a silent no-op, `vibrate(15)` once with the API, nothing with the choice off, a
  throwing API swallowed; the play start runs inside the click (`preferencesSettings`, `PlayContext` tests).

### Preferences card and editor (§6.8–6.9)

- [ DONE ] **32. The card in the player grid** (desktop and phone, EN then IT)
  - Changed in 1.16.0: on desktop (≥ 1121 px) the badges show icon and value only, the names only as a tooltip, see
    item 86.
  - Done: `PreferencesCard` follows `UserStatsCard` in the `/player` grid; the language buttons left the user card.
  - Test: `/player` (Turnstile key set, `pathsgames.turnstilePass` cookie deleted); wait for the anti-bot.
  - Expected: while "Checking you're human…" / "Verifica che tu sia umano…" shows there is no grid. Then, after the player's
    statistics card, a little card "Preferences" / "Preferenze" with a sliders icon and five badges: "EN", "Medieval", "M",
    "On ¼×", "Auto" (IT: "IT", "Medievale", "M", "Attivo ¼×", "Auto"), and the button "Change" / "Cambia" with a pen icon;
    then the matches. The user card on the left page has no language buttons any more.
- [ DONE ] **33. Open and back**
  - Changed in 1.16.0: the intro text "Your display choices for this device…" / "Le tue scelte di visualizzazione…" is
    gone (key `preferences.intro` deleted), see item 87; on a phone the change is the fade of item 78, not a sheet turn.
  - Changed in 1.16.0 (§6.17), see items 131, 133, 134: on a phone the editor rows keep the name and the pills on one
    line; opened from the Home, the user card on the left has a back arrow of its own (to the Home, not the editor's).
  - Test: "Change" / "Cambia", then the back arrow "Back" / "Indietro"; at 1440 and at 390.
  - Expected: desktop: a forward turn; the right page shows the page "Preferences" / "Preferenze" with the text "Your
    display choices for this device: they apply at once and stay in this browser, never on our servers." / "Le tue scelte di
    visualizzazione per questo dispositivo: valgono subito e restano in questo browser, mai sui nostri server."; the user
    card stays on the left; the back arrow turns back to the grid. Phone: the sheet turns and the page lands at the very
    top (the user card first, the editor below it, 1.15.0); back lands at the very top too, the grid below the user card.
- [ DONE ] **34. The rows**
  - Changed in 1.16.0: the Deck pill reads "Over" / "Sopra" (not "Over the book" / "Sopra il libro"); the row names are
    dark gold; on desktop and tablet the pills stay on the name's row; on tablet Text size shows S / M / L (IT P / M / G);
    see items 87, 88.
  - Changed in 1.16.0 (§6.17), see items 133, 134: "Language" is a centred section heading (no row name), its buttons
    centred under it; a divider before "Back to defaults", now centred; on a phone name and pills on one line, Text size
    S / M / L.
  - Expected: each row is a group of pill buttons, the chosen one gold with a check mark: "Language" (ENGLISH, ITALIANO),
    "Theme" (Medieval, Parchment), "Text size" (Small, Normal, Large), "Card columns" (Auto, 1, 2, 3, 4); the heading
    "Animations"; "Deal", "Face-down deal", "Play", "Page turn", "Book cover" (1.15.0) (On, Off each), "Turn style" (Full,
    Simple), "Speed" (¼×, ½×, 1×), "Deck" (Under the book, Over the book), "Vibration" (On, Off; shown only where the
    browser has the Vibration API: Chrome and Edge, desktop included, and Android; not Safari); then "Back to defaults".
    IT: "Lingua", "Tema" (Medievale, Pergamena), "Dimensione del testo" (Piccolo, Normale, Grande), "Colonne di carte",
    "Animazioni", "Distribuzione", "Distribuzione coperta", "Giocata", "Giro pagina", "Copertina" (Attivo, Spento), "Stile
    del giro" (Completo, Semplice), "Velocità", "Mazzo" (Sotto il libro, Sopra il libro), "Vibrazione", "Torna ai valori predefiniti". Checked by
    default: the current language, Medieval, Normal, Auto, On ×5, Full, ¼×, Under the book, On. On a phone each row name
    sits on its own line above its pills.
- [ DONE ] **59. "Book cover" / "Copertina" row** (new, 1.15.0; desktop and phone)
  - Done: `anim.cover` in `ANIM_FLAGS` (`settings.js`), whitelisted; default from `VITE_ANIM_COVER`.
  - Test: set "Book cover" Off; go from the Home to a story and back with the house tab; reload; look at DevTools
    Application → Local Storage; set it On and repeat the trip.
  - Expected: Off: the new book just appears in place, no close, slide or open (phone: no cover, no `is-turning`), and no
    opening zoom after the reload; Home ↔ `/player` still turns (Page turn row). After the reload still Off;
    `pathsgames.preferences` has `"cover":false` inside `"anim"`; the card badge stays "On ¼×" / "Attivo ¼×". On: the book
    change of item 58 runs again.
- [ DONE ] **35. Language: guest and Google user**
  - Test: as a guest, with DevTools Network open, press ITALIANO. Then on http://localhost:5174 sign in with Google, press
    ENGLISH and reload.
  - Expected: guest: the whole page switches to Italian at once, no request, localStorage `pathsgames.lang` = `it`. Google:
    one `PATCH /api/auth/me` with body `{"language":"en"}` answering 200, the language buttons disabled while it runs; after
    the reload the page is still in English (from the profile). The card's language badge follows ("IT" / "EN").
- [ DONE ] **36. Theme**
  - Test: "Parchment" / "Pergamena"; look at `/player`, a match and the Home, desktop and phone; then "Medieval".
  - Expected: at once the pages of every book turn to the light parchment gradient; cover, navbar and footer unchanged;
    `<html data-pg-theme="parchment">`; every text on the pages stays readable; badge "Parchment" / "Pergamena". Medieval
    brings the brown pages back.
- [ DONE ] **37. Text size**
  - Test: Small, Large, then Normal; desktop and phone.
  - Expected: `<html data-pg-size="small">` (`large`, `normal`); titles, descriptions, buttons and tabs get smaller
    (87.5%) or larger (112.5%) at once; card widths do not change; on phones the tabs on the book's edge get bigger with
    Large and the five still fit on one line at 320 wide (item 55). Badge "S" / "L" / "M" (IT "P" / "G" / "M").
- [ DONE ] **38. Card columns per layout**
  - Test: at 1440×900 choose 4, then Auto; choose 4 again and narrow to 1024×768; then 390×844 (choose 1, then 2),
    320×640 and 844×390.
  - Expected: 1440: "1" disabled; 4 → every card grid (Home, `/player`, loadout, board) in 4 columns, `data-pg-cols="4"`;
    Auto removes the attribute (3 columns). 1024 (4 stored): "4" disabled, "3" checked, grids in 3, badge "3". 390: "3" and
    "4" disabled, "2" checked; 1 → one column. 320: only Auto and 1 enabled, always one column. 844×390: "1" and "4"
    disabled, Auto gives 3 columns. Resizing updates the disabled options with no reload.
- [ DONE ] **39. Animation rows on desktop** (1440, a match and the Home)
  - Changed in 1.16.0: the Deck pill is "Over" / "Sopra" (same effect), see item 87.
  - Test: one at a time, then back: Deal Off; Face-down deal Off; Play Off; Page turn Off; Book cover Off (Home → a story);
    Turn style Simple; Speed 1×; Deck "Over the book", then "Under the book".
  - Expected: Deal Off: no table pile, cards shown at once. Face-down Off: cards fly face up, no back, no flip. Play Off: no
    lift or flight on "Move", the turn still runs. Page turn Off: pages change at once. Book cover Off: the story book just
    appears (item 59). Simple: step 15's simple swing. 1×: everything four times faster. Deck Over: the ten-card pile lies
    over the cover's edge at once; Under puts it back under. All five flags Off: badge "Off" / "Spento"; Speed 1×: "On 1×"
    / "Attivo 1×". On a phone the Deck row changes
    nothing (no pile); the other rows act as items 21–24.
- [ DONE ] **40. Reduced motion in the editor**
  - Test: open the editor, turn reduced motion on (no reload), then off.
  - Expected: the note "Your device asks for reduced motion: the animations stay off." / "Il dispositivo chiede movimento
    ridotto: le animazioni restano spente." appears; the eight rows Deal to Deck (Book cover included) are greyed and
    cannot be pressed; Language, Theme, Text size, Card columns, Vibration and "Back to defaults" still work; the badge reads "Off" / "Spento". Off
    again: the note goes, the rows work, the stored choices apply again.
- [ DONE ] **41. Back to defaults**
  - Test: change theme, size, columns, speed and vibration; press "Back to defaults" / "Torna ai valori predefiniti".
  - Expected: Medieval, Normal, Auto, the env defaults (On, Full, ¼×, Under the book), Vibration On; localStorage has no
    `pathsgames.preferences`; the language does not change.
- [ DONE ] **42. Saved after a reload, never sent**
  - Test: Parchment, Large, 2 columns, Simple, ½×; reload; open a new tab; look at DevTools Application → Local Storage and
    at Network while changing rows.
  - Expected: everything as chosen after the reload and in the new tab; `pathsgames.preferences` holds
    `{"v":1,"theme":"parchment","size":"large","columns":2,"anim":{"turnMode":"simple","speed":0.5}}` (key order may
    differ); no request to the backend for any row except Language with a Google user.
- [ DONE ] **43. Two tabs**
  - Test: two tabs on `/player`; in tab A change the theme and the text size.
  - Expected: tab B follows at once, with no reload.
- [ DONE ] **44. Guests and Google users, logout**
  - Test: as a guest set Parchment and Large; sign in with Google; log out; sign in with another Google account.
  - Expected: the choices stay through the sign-in, the logout and the other account: they belong to the browser, the same
    for guests and Google users.
- [ DONE ] **45. Match list error: no Preferences card** (§3, risk 2)
  - Test: stop the backend; open `/player` (anti-bot passed); start the backend and reload.
  - Expected (as coded): the right page shows the error line and no grid, so no Preferences card and no way to change the
    language; after the restart the card is back. Decide if this is acceptable.
- [ UNIT ] **46. Preferences module:** whitelist of stored values (bad JSON, unknown values, an `anim.deck` other than
  under/over; `anim.cover` boolean, 1.15.0), `VITE_ANIM_COVER` / `VITE_ANIM_COVER_MAX_S` parsing (`animations`), storage
  that throws, `devicePreferencesBody()` still language and high contrast only (a first Google sign-in sends nothing new), env then choice then OS reduced motion, columns limits and clamping per layout, `<html>` attributes,
  both `matchMedia` listener APIs and none, the `storage` event, reset, every editor row writing, rows disabled under
  reduced motion, vibration row only with the API, language through the profile for Google and the device for guests, EN/IT
  key parity (`preferencesSettings`, `PreferencesContext`, `PreferencesCards`, `UserMatchesList`, `PlayerBook*` tests).

### Cookie banner and policies (§6.10)

- [ DONE ] **47. Cookie banner row**
  - Test: a private window (no consent cookie): on the banner press "Manage preferences" / "Gestisci preferenze" and open
    "Strictly necessary cookies" / "Cookie strettamente necessari"; also footer "Cookies" → "Cookie settings" /
    "Impostazioni cookie".
  - Expected: right after the `pathsgames.lang, pathsgames.highContrast` row: "pathsgames.preferences (browser storage)" |
    "Remembers your display choices: theme, text size, card columns, animations, vibration" | "Persistent (until cleared)";
    IT: "pathsgames.preferences (memoria del browser)" | "Memorizza le tue scelte di visualizzazione: tema, dimensione del
    testo, colonne di carte, animazioni, vibrazione" | "Persistente (fino a cancellazione)".
- [ DONE ] **48. No new consent request**
  - Test: in a browser that accepted the banner before this version, reload any page.
  - Expected: no banner (the consent revision is still 2).
- [ DONE ] **49. Policy chapters** (EN and IT)
  - Test: footer "Privacy", "Cookies" / "Cookie", "Terms" / "Termini".
  - Expected: Privacy, section "2. Data we collect" / "2. Dati che raccogliamo" ends with "Your display preferences (theme,
    text size, card columns, animations, vibration) stay in your browser and are never sent to our servers." / "Le tue
    preferenze di visualizzazione (tema, dimensione del testo, colonne di carte, animazioni, vibrazione) restano nel browser
    e non vengono mai inviate ai nostri server."; at the bottom "Last updated: November 2026" / "Ultimo aggiornamento:
    Novembre 2026". Cookies, section "1. Strictly necessary cookies" / "1. Cookie strettamente necessari": the browser
    storage list names "pathsgames.preferences (your display choices: theme, text size, card columns, animations,
    vibration)" / "pathsgames.preferences (le tue scelte di visualizzazione: tema, dimensione del testo, colonne di carte,
    animazioni, vibrazione)"; "Last updated: November 2026". Terms still "Last updated: October 2026" / "Ultimo
    aggiornamento: Ottobre 2026".
- [ DONE ] **50. Static policy pages**
  - Test: `cd code/frontend/react-game && npm run build` (its postbuild writes the pages), open `dist/privacy.html` and
    `dist/cookies.html`; after the alpha deploy, the same pages on the alpha site.
  - Expected: the sentences and dates of item 49 in both languages (the tester rendered the pages in memory on November 25:
    present).
- [ UNIT ] **51. Cookie and i18n:** the new row in both languages, revision still 2; the privacy and cookies texts name the
  key; `policyPages` green (`cookieConsent`, `PreferencesCards`, `policyPages` tests).

### Desktop and regressions

- [ DONE ] **52. Step 15 phone items with part B**
  - Changed in 1.16.0 (fade): on phones in `full` mode step 15's item 34 is now hold and one fade for every play, moving
    or not (items 78–80); Step 15 items 134–141 (shuffle) hold for `simple` mode only (item 82).
  - Test: step 15 list items 33, 34, 38, 42 and 43, at 390×844 and 844×390.
  - Expected: as written there, except where part B and 1.15.0 changed them: item 33 → spine and headbands on the left
    edge, the icon tabs on the book's top edge and the house tab under the book (items 3, 56), no status card; item 34 →
    hold and one turn or a fade (item 18 here); item 38 → the end game turns on phones too; item 42 → icon tabs, no
    badges, the house tab under the book (items 26, 55); item 43 → turns and holds now run on the phone layout.
- [ DONE ] **53. Desktop unchanged**
  - Test: 1440×900 and 800×1000: a match, `/story/<id>`, the Home; click the tabs and the house tab; move.
  - Expected: as before part B, except step 15's 1.15.0 bookmarks (tested in the step 15 list): at 1440 the game tabs
    hang down the cover's right edge and the house tab sits at the foot of that column; at 800×1000 (tablet) the game tabs
    stay on the top-left edge and the house tab on the top-right edge. Icons and badges only (no name on the active tab),
    the new tab look (item 55), drawn tooltips on hover; the spine in the middle with its headbands; step 15's full flip; no
    page deck (the table pile beside the book, step 14); the house tab goes to the Home (in a match through the close
    card). The portrait tablet keeps the desktop book.
- [ DONE ] **54. Things that must not change** (phone and desktop)
  - Test: one full tour of the game.
  - Expected: page pictures a third of the screen high on phones and card texts as big as before; every Card special
    component in place (page arrows, badges, tip note, extra content, credits bar, "view original" link, type badge, (i),
    select, spinner, locked label); the sticky navbar; one Turnstile on start match; the book opening animation; drawn
    tooltips; the cookie banner.

### Single start-match page (§6.11, 1.16.0)

Data: a story with several classes, characters, traits and difficulties, and one where a type has a single option; the
Turnstile test key `1x00000000000000000000AA` in `.env` (§0). Desktop 1440×900 and phone 390×844, EN then IT.

- [ DONE ] **60. Play goes straight to the start page**
  - Done: Home Play, the tutorial button and the game's direct-load guard go to `/start-match/<id>` (`HomePage.jsx`,
    `GamePage.jsx`); `/story/<id>` is no longer a step.
  - Test: on the Home tap a story with no match ("Play" / "Gioca"); back on the Home tap "Play the tutorial" / "Gioca il
    tutorial" (no tutorial match yet); watch the address bar. Then a story with a running match ("Resume" / "Riprendi").
  - Expected: the address goes from `/` straight to `/start-match/<id>`, never `/story/<id>`; a book change opens the story
    book (desktop: step 15's change; phone: the cover of item 58): story card on the left (upper) page, the seven cards on
    the right (lower) page. "Resume" still opens the game.
- [ DONE ] **61. The seven cards, in order**
  - Changed in 1.16.0, see items 96, 97: card 7 shows the small icon-only (i) (no "Info" label) and its badges carry no
    trait cost.
  - Done: `StartMatchFlow.jsx` (one page: detail load, loadout, antibot, phases); `ConfigView.jsx` renders only the four
    loadout cards; the story card, the "Single" game type card and the first bonuses card left the right page.
  - Test: `/start-match/<id>` as a guest with Google sign-in on; read the right page from the top, EN then IT.
  - Expected: exactly seven cards: 1 class, 2 character, 3 trait (or "No Traits" / "Nessun Tratto"), 4 difficulty, each
    with "Change" (a type with one option: "Info" instead); 5 "Guest user" / "Ospite" with the hint "You can keep playing
    as a guest, signing in to keep your progress for the future." / "Puoi continuare a giocare come ospite, ma ti
    consigliamo di accedere per conservare i tuoi progressi per il futuro." and "Login" / "Accesso"; 6 "Terms-Conditions"
    / "Termini e Condizioni" with an (i) and "Accepted" / "Accettato" (check icon); 7 "Character" / "Bonus" with "Info"
    and, once the antibot passed, "Start" / "Inizia". No status block, countdown or button under the cards. Desktop: three
    columns in the right page's scrolling area; phone: two columns under the story card.
- [ DONE ] **62. Change and (i) on the loadout cards**
  - Changed in 1.16.0 (page focus), see item 113: on a phone the single option's "Info" page shows alone (the story card
    hidden) once the antibot passed; while it checks or failed the story card stays above it. Desktop unchanged.
  - Changed in 1.16.0 (§6.17), see items 135–137: the option previewed on the left page now has "Select" / "Seleziona"
    (traits: "Remove" / "Rimuovi" once chosen) or its lock with the full reason; the trait list header starts with
    "Trait costs:" / "Costi dei tratti:".
  - Test: "Change" on the class, pick another class; "Change" on the trait, select and "Remove" / "Rimuovi" traits, then
    the left page's back arrow; "Change" on the difficulty; on the single-option story the type's "Info" and its back arrow.
  - Expected: "Change" turns forward (desktop page turn; phone fade, item 78): right page "Select Class" /
    "Seleziona Classe" with "Select" / "Seleziona" on each option, left page the selected option's big card with a back
    arrow. A pick turns back to the seven cards with the new choice (a character or trait the class forbids is replaced
    or dropped, as before). The trait list stays open while you select and remove (over the budget: "Cost" / "Costo"
    lock). The single option's "Info" fades its big card in on the right page in place of the cards; its back arrow fades
    back. The address stays `/start-match/<id>` throughout.
- [ DONE ] **63. The "Character" stats card**
  - Changed in 1.16.0, see items 96–98: the card shows every non-zero attribute (not only life, energy, sadness), no
    trait cost badge, bigger badges; its (i) is the small icon (no "Info" label); the Attributes page has a "tip" link.
    The Attributes page part below (every non-zero attribute, then the trait cost used/max) still stands.
  - Done: card 7 shows life, energy, sadness and the trait cost as small badges, icon and value only; its "Info" opens
    the full attributes page (formerly the first bonuses card's (i)).
  - Test: look at card 7; hover a badge (desktop); press "Info"; then change class and trait and look again.
  - Expected: on the card small badges with an icon and a number, no names; hovering one shows its name
    ("Life", "Energy", "Sadness"; IT "Vita", "Energia", "Tristezza", or the trait cost). "Info" fades in on the left page
    "Attributes" / "Caratteristiche" listing every non-zero attribute with its name, then the trait cost used/max; its back
    arrow brings the story card back. The numbers follow the loadout changes.
- [ DONE ] **64. Antibot in the left card; Start hidden while checking**
  - Changed in 1.16.0, see item 97: while checking card 7 shows only the small icon-only (i), not a labelled "Info".
  - Done: widget, "verifying", error with retry and success line moved from the right footer into the story card's text
    (`div.start-match-note`); card 7 has no Start action while the check runs.
  - Test: open `/start-match/<id>` and watch the left card and card 7 until the check ends (desktop and phone).
  - Expected: at the end of the story text a spinner with "Checking you're human…" / "Verifica che tu sia umano…" and the
    Turnstile widget; card 7 shows only "Info": no "Start", no lock. When the check passes the widget hides and "Success!
    You are human." / "Verifica superata! Sei umano." shows in its place for about 4 s, then goes; card 7 shows "Start" /
    "Inizia". On the phone all of this is at the end of the upper card's text.
- [ DONE ] **65. Antibot error: "Locked" and a retry in the left card**
  - Test: set `VITE_CF_TURNSTILE_KEY=2x00000000000000000000AB` (always fails), restart `npm run dev`, open the start page;
    hover (desktop) or long-press (phone) the lock of card 7; press "Try again" / "Riprova". Put the passing key back and
    restart afterwards.
  - Expected: in the left card a red warning "Verification didn't go through." / "Verifica non riuscita — tocca per
    riprovare." with a "Try again" / "Riprova" button; card 7 shows a lock and "Locked" / "Bloccato" (its (i) still there),
    tooltip "Verification didn't go through." / "Verifica non riuscita — tocca per riprovare.". "Try again" brings back
    "Checking you're human…" with a new widget, then the error again (this key always fails). If the widget keeps retrying
    by itself and the error never shows, write it in §3.
- [ DONE ] **66. Terms not accepted: "Locked" with a tooltip**
  - Test: (check passed) press "Accepted" / "Accettato" on card 6; hover or long-press the lock on card 7; press "Accept" /
    "Accetta"; then the (i) of card 6 and close the chapter.
  - Expected: card 6 turns to "Accept" / "Accetta" (hand icon) and card 7 to a lock with "Locked" / "Bloccato", tooltip
    "Accept the terms first" / "Accetta prima i termini"; "Accept" brings back "Accepted" and "Start". The (i) opens the
    Terms chapter over the book; closing it shows the start page again with the loadout, the terms choice and the antibot
    result kept. On a fresh page the terms start accepted.
- [ DONE ] **67. The widget survives pickers, previews and the Login page**
  - Changed in 1.16.0, see item 97: card 7's "Info" is now the small (i) icon (tooltip "Info").
  - Test: reload; while "Checking you're human…" shows press "Change" on the class and come back; open card 7's "Info"
    and come back; press "Login" on card 5 and come back. DevTools Elements: search `challenges.cloudflare.com` each time.
  - Expected: the check is never restarted: back on the story card you see where it got to (still checking, the success
    line within its 4 s, or nothing once passed) and "Start" once passed. Elements: always one Turnstile iframe, inside
    `div.start-match-story`, which has the `hidden` attribute while the class preview, the attributes page or the login
    page is on the left.
- [ DONE ] **68. Player card: Login only on demand** (Google items on http://localhost:5174, §0)
  - Test: as a guest open the start page; press "Login" / "Accesso"; its back arrow; "Login" again and sign in with
    Google; press "Info" on card 5. Then restart the Java backend with Google off
    (`cd code/backend/java && GOOGLE_ENABLED=false mvn -pl ms-launcher spring-boot:run`), reload, press card 5's (i).
  - Expected: the left (upper) page always opens on the story card: no login page appears by itself. "Login" fades in on
    the left the guest page: "Guest user" / "Ospite", the story's picture, its text ("Play as a guest and dive into our
    captivating stories…" / "Gioca come ospite e immergiti…") and the Google button under it (phone: the screen goes to the
    very top). Its back arrow fades back to the story card, nothing signed in. After the sign-in the guest page closes by
    itself and the story card is back; card 5 shows your Google name and picture and "Info", which opens `/player`; the
    antibot result is kept. Google off: card 5 "Guest user" / "Ospite" with a lock "Locked" / "Bloccato"; its (i) opens the
    guest page without a Google button.
- [ DONE ] **69. The story card's Back arrow**
  - Test: open "Change" on the class and press the left page's back arrow; with the seven cards shown press the story
    card's back arrow (tooltip); open the start page again, press "Start" and look at the story card.
  - Expected: with the picker open the arrow closes it (back turn, still `/start-match/<id>`); with the seven cards it goes
    to the Home (`/`, a book change); tooltip "Back" / "Indietro". From the moment "Start" is pressed the story card has
    no back arrow (also after a phase error, items 71–72); the navbar still leaves.
- [ DONE ] **70. After Start: locked cards, phase cards, scroll, page turn into the game**
  - Done: `useMatchStart.js` runs the phases; the seven cards stay (same cards, no new deal) locked; Creating / Joining /
    Running are appended; the active one scrolls into view; then `/play/<id>` replaces the start page.
  - Test: set `VITE_MATCH_START_DELAY=15`, restart; desktop: press "Start" / "Inizia" and watch until the game, then the
    browser Back. Repeat at 390×844 with card 7 at the bottom of the screen, and once with reduced motion.
  - Expected: at once each of the seven cards shows a spinner and "Starting" / "Avvio" instead of its buttons (no Change,
    Info, Login, Accept or Start) and none flies in again; the story card loses its back arrow. Three cards are added
    after card 7: "Creating" / "Creazione", "Joining" / "Ingresso", "Running" / "Avvio", dealt as they come on screen. The
    active one shows a spinner and "In progress (15)" / "In corso (15)" counting down, the next ones an hourglass and
    "Pending" / "In attesa", the done ones a check and "Complete" / "Completata"; Creating counts down twice (before and
    after `POST /api/matches`). Each time the active card changes it scrolls smoothly into view (desktop: inside the right
    page's card area; phone: the page scrolls; reduced motion: it jumps). Then the book turns forward into the game
    (desktop page turn; phone fade, item 81), no cover; the address is `/play/<id>`; Back lands on the Home.
- [ DONE ] **71. Creating fails: "Failed", "Try again" with a fresh antibot**
  - Test: (`VITE_MATCH_START_DELAY=15`, DevTools Network open) press "Start"; during Creating's first countdown set
    Network to "Offline"; when it fails read both pages; set "No throttling" and press "Try again" / "Riprova" on Creating.
  - Expected: Creating shows a warning triangle, "Failed" / "Fallita" and a "Try again" / "Riprova" button; Joining and
    Running stay "Pending"; the seven cards show a lock and "Locked" / "Bloccato"; the left card text ends with a red "The
    match could not be created." / "Impossibile creare la partita." and a grey detail line (the code or the browser's
    message, e.g. "Network Error"). "Try again": the left card shows "Checking you're human…" again with a new widget, the
    seven show "Starting" again and Creating a spinner with "In progress" (no number); once the check passes Creating counts
    down from 15 again and the flow reaches the game with one `POST /api/matches`.
- [ DONE ] **72. Joining or Running fails: the retry resumes there, no antibot**
  - Test: (`VITE_MATCH_START_DELAY=15`) press "Start"; when `POST /api/matches` has answered 201 (Creating counts down
    again) go "Offline"; when Joining fails go back online and press "Try again". With another story go "Offline" after
    `POST /api/matches/<uuid>/join` answered, so that Running fails, and retry. Then open `/player`.
  - Expected: the failed card shows ⚠ "Failed" / "Fallita" with "Try again" / "Riprova", the cards before it keep
    "Complete", the seven show "Locked", the left card shows "The match could not be created." and the detail. "Try again"
    shows no "Checking you're human…": Joining → `POST .../join` again, then `.../start`, then the game; Running → only
    `POST .../start` again, then the game. No second `POST /api/matches`; `/player` lists one match per story.
- [ DONE ] **73. A second match on the same story**
  - Test: open the same story's `/start-match/<id>` in two tabs; in tab A press "Start" and reach the game; in tab B press
    "Start"; then "Try again" in tab B.
  - Expected: tab B: Creating ⚠ "Failed" / "Fallita"; the left card shows "The match could not be created." and "You
    already have a match in progress for this story. Resume it from your matches." / "Hai già una partita in corso per
    questa storia. Riprendila dalle tue partite." (backend `409 ACTIVE_MATCH_ALREADY_EXISTS`); "Try again" re-checks the
    antibot and fails the same way.
- [ DONE ] **74. Language change before Start: quiet reload, choices kept**
  - Test: prepare a Google account whose saved language is Italian (sign in on `/player`, Preferences → "ITALIANO", log
    out) and set the device back to English as a guest (Preferences → "ENGLISH"). As a guest open a story's start page,
    change class and trait, wait for "Start"; then "Login" on card 5 and sign in with that account; watch Network.
  - Expected: right after the sign-in the page turns Italian: the story card and the cards show their Italian texts with
    no loading page and no card flying in again; the class, character, trait and difficulty you chose stay chosen; no new
    "Verifica che tu sia umano…" (card 7 still offers "Inizia"); one `GET /api/stories/<id>?lang=it` (none if this tab
    loaded it in Italian before). After Start nothing reloads (no trigger on this page, unit-tested, item 77).
- [ DONE ] **75. Direct loads, the old link and the game guard** (each in a new tab, then the browser Back)
  - Test: type `http://localhost:5174/start-match/<id>`; `http://localhost:5174/story/<id>`; `http://localhost:5174/play/<id>`
    for a story with no running match; `http://localhost:5174/start-match/not-a-story`.
  - Expected: `/start-match/<id>`: the loading page on both pages, then the story card and the seven cards; the address
    stays. `/story/<id>`: the address becomes `/start-match/<id>` at once (replaced: Back does not return to `/story/<id>`),
    no turn or book change. `/play/<id>`: becomes `/start-match/<id>` the same way. Bad id: an error card on the left and
    "This story could not be loaded." / "Non è stato possibile caricare questa storia." on the right with "Close" /
    "Chiudi", which goes to the Home.
- [ DONE ] **76. Phone layout of the start page** (390×844, 844×390, a real phone)
  - Changed in 1.16.0, see item 97: card 7's "Info" is now the small (i) icon.
  - Test: open the start page and scroll it; open card 7's "Info" and a "Change"; press "Start".
  - Expected: upper card: the story picture (about a third of the screen), the text, then the antibot lines (item 64);
    lower page: the seven cards in two columns (three sideways), dealt as they come on screen, nothing under them. "Info"
    and "Login" bring the screen back to the very top with their page faded in on the upper card. After Start the page
    scrolls down to the active phase card (item 70). No horizontal scroll.
- [ UNIT ] **77. Start page rules:** the seven cards in order and the removed ones; Change, (i) and a single option; the
  stats card's little badges and full attributes page; the three player cards, Login on demand, the guest page closing
  after sign-in and a refused login said there; terms toggle and its (i); Start hidden while checking, "Locked" on an
  antibot error and without terms; one widget kept mounted under a preview and the login page, the success line in the
  left card; the Back arrow (picker, Home, gone after Start); after Start the same card nodes locked "Starting", lock and
  "Locked" on an error, the three phases, the scroll (smooth, nearest, `auto` with reduced motion, skipped during a phone
  turn); retry per phase (creating: fresh antibot and token; joining: `409 ALREADY_JOINED` counts as done; running:
  `409 MATCH_NOT_STARTABLE` counts as done), `ACTIVE_MATCH_ALREADY_EXISTS` and 429 in words, `match-retry`; the loadout
  rules; a language change before Start (quiet reload, choices kept) and after Start (no reload, no reset); `/story/:id`
  redirect with the story handed on, Play, tutorial and `GamePage` targets, direct load with no redirect, error page
  (`StartMatchPage`, `StartMatchFlowCoverage`, `StartMatchLoadout`, `StartMatchLoginCard`, `StartMatchTurnstileRetry`,
  `StartMatchRateLimited`, `useMatchStart`, `loadoutConfig`, `StoryPage`, `HomePage`, `TutorialButton`, `GamePage`,
  `bookSwap` tests).

### Phone page fade (§6.12, 1.16.0; changed in 1.16.0 (fade): the shrink → turn → grow of the first build is removed)

390×844 in DevTools touch mode, Turn style "Full" / "Completo", speed ¼× (the fade lasts 0.8 s, `--t-fade: 800ms`), unless
the item says otherwise. Slow the fade down with DevTools → More tools → Animations (10% playback) if 0.8 s is too quick to
watch.

- [ DONE ] **78. Forward: the old page fades out over the new one** (Changed in 1.16.0 (fade))
  - Done: `runFade` in `mobileTurn.js` for every page change in `full` mode: before the commit the visible slice of the
    book under the navbar is copied on `div.m-sheet` on `<body>` (its tabs hidden, no `m-sheet--tabs`); the page jumps at
    once to the very top under it; the copy fades out (opacity 1 → 0, `timings.fade`) and is removed. No shrink, no turn,
    no dark table (`runShrinkTurn` and `.m-blocker--table` deleted).
  - Test: in a match scroll to the middle of the board and tap Backpack; watch `<html>` and `<body>` in Elements. Then
    Information, Missions → a mission, the map; the navbar user button from the Home (`/player`), a match's (i) on
    `/player`. Last: from the very end of a long page (the bag or the `/player` grid) tap a tab.
  - Expected: the screen freezes (`<html class="is-turning">`, `<body>` holds `div.m-blocker` and one `div.m-sheet`) and
    behind it the page has already jumped to the very top; the frozen view fades out in about 0.8 s and the new page shows
    through it in place (the tabs on the book's edge under the navbar, the left page first); nothing shrinks, turns, slides
    or darkens, no `div.m-blocker.m-blocker--table` ever appears. Then copy, blocker and `is-turning` are gone, the live
    page is exactly what showed through and scrolls normally; `.book-wrapper` has `data-direction="forward"`; the new cards
    are dealt only after the fade. From the end of a long page only the part on screen fades, and nothing slides or jumps
    when it ends.
- [ DONE ] **79. Back: the same fade** (Changed in 1.16.0 (fade))
  - Test: from Backpack tap Position; a mission's back arrow; on `/player` a match's (i), then "Back" / "Indietro"; on
    `/player` the house tab (Home).
  - Expected: exactly as item 78 (freeze, jump to the very top, the old view fades out in about 0.8 s over the new page);
    nothing swings in from the left and nothing shrinks; `data-direction="back"`.
- [ DONE ] **80. Plays on a phone: every play ends with the fade** (Changed in 1.16.0 (fade))
  - Test: a movement's (i) → "Move" / "Muovi"; "Do" / "Agisci" on an action that leaves you where you are, and one with a
    forced movement if the story has it; "Sleep" / "Dormi"; a choice that does not move you; "Use" / "Usa" on an item in
    the bag; "Improve" / "Migliora". Once with Network "Slow 3G".
  - Expected: the card lifts and flies (step 15) to the top of the visible book and the emptied view is held (no scrolling)
    while the board reloads; then, for every one of these plays, the held view fades out (about 0.8 s) over the new page
    already at the very top: no turn, no shrink, no shuffle. `.book-wrapper` `data-direction` is `forward` (a move),
    `fade` ("Do" without a move, "Sleep", the choice) or `back` ("Use", "Improve"): the phone shows the same fade for all
    three. With Slow 3G the hold lasts longer, then one fade shows the loading page and the new board appears with no
    second fade or turn.
- [ DONE ] **81. Route turns and previews on a phone** (Changed in 1.16.0 (fade))
  - Test: Home → navbar user button (`/player`) and back with the house tab; on the start page "Start" (item 70); Home →
    a story card; the game's house tab → "Exit to Home" / "Torna alla Home"; a board card's (i) and its back arrow.
  - Expected: Home ↔ `/player`: the fade, both ways. Start page → game: one fade (same story book), no cover. Home → start
    page and game → Home: the book change of item 58, unchanged (the cover closes, shrinks to about 62%, slides out left,
    comes back with the new title, grows and opens; 10 s at ¼×, the `VITE_ANIM_COVER_MAX_S` cap), not the fade. The (i) previews keep their fade-in
    of the card (item 20): no `div.m-sheet`, no `div.m-blocker`, no `is-turning`.
- [ DONE ] **82. Simple mode keeps the shuffle; desktop unchanged** (Changed in 1.16.0 (fade))
  - Test: Preferences "Turn style" → "Simple" / "Semplice"; on the phone a tab, Position, "Move", "Sleep". Then "Full" /
    "Completo" again and at 1440×900 a tab, "Move", "Do" without a move, "Sleep".
  - Expected: phone `simple`: the 1.15.0 shuffle for the tab, Position and "Move" (the cards on screen spin into the page
    deck, Step 15 list items 134–138); "Sleep" (and "Do" without a move): no card spins, the held view fades out (0.8 s).
    Back to `full`: the fade of item 78 again. Desktop: step 15's page turns as before ("Move" and the tab flip the page);
    the plays that do not move still fade, no turn.
- [ DONE ] **83. Turn off, reduced motion, speed** (Changed in 1.16.0 (fade))
  - Test: Preferences "Page turn" → "Off" / "Spento": a tab and "Sleep"; "On" / "Attivo" again and reduced motion on
    (DevTools Rendering): a tab; reduced motion off, Speed / "Velocità" ¼×, ½×, then 1×: a tab each, reading `--t-fade`
    in the `style` of `<html>`.
  - Expected: Off and reduced motion: no copy, no blocker, no `is-turning`; the new page shows at once at the very top.
    ¼×: `--t-fade: 800ms`, the fade about 0.8 s; ½×: `400ms`, about 0.4 s; 1×: `200ms`, about 0.2 s.
- [ DONE ] **84. On real phones: smoothness, pictures, heights, input** (Changed in 1.16.0 (fade))
  - Test: a real Android phone (a low-end one if you have it) and an iPhone (`npm run dev -- --host`): Position ↔
    Backpack, the map, a short page ↔ a long one (a bag with one item ↔ a full board); tap and swipe during a fade; the
    navbar user button during a fade.
  - Expected: the fade runs without stutter or blank frames; the old and new pages may differ in height but the page ends
    without a jump; pictures of the new page may still be loading as the copy fades (pop-in: risk accepted in the step
    file, write what you see in §3); nothing reacts to taps or swipes during the fade; the navbar works and nothing stays
    behind (`is-turning`, `div.m-blocker`, `div.m-sheet`).
- [ UNIT ] **85. Phone fade engine** (Changed in 1.16.0 (fade)): in `full` mode forward, back and a held copy released with
  `fade` all jump to the top (`scrollTo({ top: 0, behavior: 'instant' })`) and run ONE animation on the sheet (opacity
  1 → 0, `timings.fade`), then the copy, the blocker and `is-turning` go; the snapshot is always the visible slice, without
  `m-sheet--tabs`; a book off screen or no WAAPI only jumps and unlocks; `simple` shuffles and fades a held still play; turn
  flag off and reduced motion: no copies; phone plays (a move released forward fades in `full`; sleep `fade`, item use and
  training `back`; the `simple` shuffle); `hingePose`, `SWAP_SMALL`, `swapSlice`, `phaseRun` shared with the book change
  (`mobileTurn`, `BookPages`, `GameBookTurns`, `bookSwap`, `RouteBook` tests).

### Preferences fixes (§6.13, 1.16.0)

- [ DONE ] **86. The small card: names only off desktop**
  - Done: `preferences.css`: at 1121 px and wider the Preferences card's badges hide their names.
  - Test: `/player` (anti-bot passed) at 1440×900, 1121×800, 1120×800, 1024×768 and 390×844, EN then IT; hover a badge
    on desktop.
  - Expected: 1440 and 1121: five badges with icon and value only: "EN", "Medieval", "M", "On ¼×", "Auto" (IT "IT",
    "Medievale", "M", "Attivo ¼×", "Auto"); hovering one shows its name as a browser tooltip ("Language", "Theme", "Text
    size", "Animations", "Columns"; IT "Lingua", "Tema", "Testo", "Animazioni", "Colonne"). 1120, 1024 and 390: the name
    before each value ("Language: EN", "Text size: M"; IT "Lingua: IT", "Testo: M").
- [ DONE ] **87. The editor: no intro, dark gold names, "Over"**
  - Changed in 1.16.0 (§6.17), see item 134: "Language" is now a centred dark gold section heading like "Animations",
    not a row name; a divider and a centred "Back to defaults" end the editor.
  - Test: "Change" / "Cambia" on the Preferences card at 1440 and 390, EN then IT, Medieval then Parchment; inspect a row
    name in Elements → Computed.
  - Expected: under the title "Preferences" / "Preferenze" the rows start at once (no "Your display choices for this
    device…" / "Le tue scelte di visualizzazione…"); the row names are dark gold, computed `color: rgb(92, 55, 0)`
    (#5c3700), readable on both themes; the Deck row reads "Under the book" and "Over" (IT "Sotto il libro" and
    "Sopra"); "Over" still lays the desktop pile over the cover (item 39).
- [ DONE ] **88. Row layout per width**
  - Changed in 1.16.0 (§6.17), see item 133: at 390 and 844×390 the name is no longer above its pills: the one-row
    layout with a 6.5rem name column, and Text size shows S / M / L on phones too.
  - Test: the editor at 1440×900, 1121×800, 1120×800, 1024×768, 800×1000, 390×844 and 844×390, EN then IT; hover the Text
    size pills at a tablet width.
  - Expected: 1440 and 1121: each name in a column on the left, its pills on the same line to its right (many pills wrap
    inside their own column, never under the name); "Small", "Normal", "Large". 1120, 1024, 800 (tablet): the same one-row
    layout with a narrower name column, long names wrapping on two lines (for example "Face-down deal"; IT "Distribuzione
    coperta", "Dimensione del testo"), smaller pills; Text size shows "S", "M", "L" (IT "P", "M", "G"),
    hovering one shows "Small" / "Piccolo" and so on; a pill too long ends with "…". 390: each name on its own line above
    its pills, full size names (as before). 844×390: as the phone, with the smaller tablet pills (§3). Nothing overflows.
- [ UNIT ] **89. Preferences fixes:** (Changed in 1.16.0 (§6.17), see item 139: S / M / L on phones too, upright and
  sideways.) no intro text and no `preferences.intro` key; Deck "Over" / "Sopra" with "Under the
  book" unchanged; Text size S / M / L only at tablet width (not on desktop, not on a phone sideways), the full name as
  label and tooltip, still writing; live `matchMedia` changes; the `TABLET_MQ` band; EN/IT key parity (`PreferencesCards`,
  `MobileView` tests). The desktop-only badge names (item 86), the colour and the row layout (items 87, 88) are CSS only.

### Top button bar on phone right-page big cards (§6.14, 1.16.0)

- [ DONE ] **90. The bar on right-page big cards with a button** (390×844, then 844×390)
  - Done: `Card.jsx` repeats a card's buttons under its title (`div.book-page-buttons--top`) when it is a big card of the
    right page, on the phone layout, with something to press; both bars share one state.
  - Test: in a match: a movement card's (i); a map node next to you; the house tab (close card); an end-game action's (i);
    an item's (i) in the bag; at the end of a match the end book; then `/start-match/not-a-story`.
  - Expected: between the title and the picture a bar with the same buttons as at the bottom: "Move" / "Muovi" (with the
    cost badges), "Exit to Home" / "Torna alla Home", "End Game" / "Termina Partita", "Use" / "Usa" with the bin "Drop" /
    "Getta", "Close" / "Chiudi" (end book and error page). The bottom bar stays. In Elements the top buttons carry `-top`
    test ids (e.g. `movement-north-top-action`). The same sideways.
- [ DONE ] **91. No bar where there is nothing to press, on the upper page or off phones**
  - Test: at 390×844: a map node not next to you; a movement you cannot afford (its (i)); the Weather card's (i); the
    Preferences editor; a single option's "Info" on the start page; the board's small cards; the location card on the
    upper page. Then at 1440×900 and 1024×768 a movement's (i) and the close card.
  - Expected: no top bar on any of them on the phone (a page with only a back arrow, an (i) or a lock text, small cards
    and the upper page never get one). Desktop and tablet: no top bar anywhere, the buttons only at the bottom as before.
- [ DONE ] **92. One spinner, one request**
  - Test: 390×844, Network "Slow 3G": an item's (i) in the bag, tap "Drop" / "Getta" in the top bar and at once the bottom
    bar; a movement's (i), tap "Move" / "Muovi" in the top bar and at once the bottom one.
  - Expected: "Drop": both bars turn together into the spinner "Executing" / "Esecuzione" (no "Use", no bin left), the
    second tap finds nothing; exactly one `POST /api/gameplay/<uuid>/inventory/drop-item`. "Move": the play starts from
    the top bar (lift and flight, item 80), the second tap does nothing; exactly one
    `POST /api/gameplay/<uuid>/movements/start`.
- [ DONE ] **93. The bar follows the layout live**
  - Test: DevTools with the close card open at 390×844: switch to 1024×768 and back without reloading; a real phone with a
    movement's (i) open: rotate it.
  - Expected: the top bar goes at 1024 and comes back at 390 at once, no reload; on the phone it stays in both
    orientations (sideways is still the phone layout).
- [ UNIT ] **94. Top bar rules:** `PageSide` from `BookPageLeft` / `BookPageRight` (null outside a book);
  `hasClickableAction` (select, a shown or running action, secondary buttons; never a lock or an (i) alone); the bar only
  on a right-page big card on the phone layout with something to press, never on the left page, desktop, small cards or
  outside a book; `-top` test ids (info, action, select, secondary) and today's ids on the bottom bar; one shared state (a
  tap on the top bar spins both, the action runs once, a secondary button hides both bars' secondaries); live layout
  (`useMobileViewport`, `useMediaQuery` with both listener APIs and without `matchMedia`) (`CardTopButtons`, `MobileView`
  tests).

### Regressions (1.16.0)

- [ DONE ] **95. Things 1.16.0 must not change** (1440×900, 1024×768, 390×844)
  - Changed in 1.16.0, see items 97, 99, 100: card 7's (i), the desktop deal flight and the desktop book width do change;
    item 102 is the second pass's regression tour.
  - Test: one tour: the Home (antibot strip, story cards, tutorial button), the start page to a match, the match (tabs, a
    play, the end), `/player` (grid, Preferences, history), a policy chapter, the cookie banner. Optional: the Robot
    commands of section 1, item 3.
  - Expected: the Home's own antibot and success line as in step 14 (item 3 there); desktop page turns, flight and the fade
    of plays that do not move as in step 15; every card's bottom bar unchanged (labels, (i), lock texts, spinners) and a
    single bar on desktop and tablet; the step 16 book graphics, tabs and page deck unchanged; Robot (API-only) green as in
    1.15.0.

### "Character" card and Attributes tip (§6.11, §6.10, 1.16.0 second pass)

Data: a story whose class, character, traits and difficulty give several non-zero values (life, energy, a skill, weight)
and a difficulty with a trait budget. Desktop 1440×900, tablet 1024×768 and phone 390×844, EN then IT.

- [ DONE ] **96. "Character" card: every non-zero attribute, no trait cost, bigger badges**
  - Done: card 7 (`.pg-card--loadout-stats`) shows `statistics` (character + class + traits + difficulty) as little
    badges, icon and value; the trait budget badges left it (only on the Attributes page now, item 98). `main.css`, this
    card only: font 0.85rem (was 0.7rem), padding 2px 4px (was 1px 3px), margin 2px, gap 5px (was 2px), 6px above the
    badges (was 3px).
  - Test: `/start-match/<id>`: look at card 7; hover each badge (desktop); change the class and add a trait, look again.
    Inspect one of its badges (`span.bonus-badge-little-version`, Computed `font-size`). Compare with the little badges
    of other cards: in a match "Information" / "Informazioni" (class, character, trait, difficulty cards) and a
    "Backpack" / "Zaino" item.
  - Expected: one badge per non-zero total, in the order life, energy, sadness, dexterity, intelligence, constitution,
    weight, XP; each a coloured icon and a number, no name, no zero; no "Traits" / "Tratti" x/y badge. The browser tooltip
    names it: EN "Life", "Energy", "Sadness", "Speed", "Smart", "Physique", "Carry", "XP"; IT "Vita", "Energia",
    "Tristezza", "Destrezza", "Intelligenza", "Fisico", "Peso", "EXP". Computed font size 13.6px (0.85rem at Text size
    "Normal"), the badges clearly bigger and more spaced than on the other cards, whose little badges stay 11.2px (0.7rem)
    with their old spacing. After the class and trait change the numbers follow. Same on the phone and the tablet.
- [ DONE ] **97. "Character" card: the small icon-only (i) in every state**
  - Done: new `previewIconOnly` prop of `Card` / `CardButtons` (default false), set only on card 7: its (i) is the small
    round icon button, as on the Terms card, also next to "Start".
  - Test: reload `/start-match/<id>` and watch card 7: while "Checking you're human…" / "Verifica che tu sia umano…" shows;
    once "Start" / "Inizia" appears; then "Accepted" / "Accettato" on card 6 (terms off); then with the failing Turnstile
    key of item 65. Hover (desktop) or long-press (phone) the (i) each time; press it once.
  - Expected: in every state the (i) is the same small icon-only button as the Terms card's (no "Info" word beside it;
    `button.gc-footer__btn--icon`, test id `match-start-info`) with the drawn tooltip "Info" (same word in Italian).
    Checking: the (i) alone, no "Start", no lock. Passed: the (i) then "Start" / "Inizia" with the play icon. Terms off or
    antibot error: the (i) then the lock and "Locked" / "Bloccato". After "Start" pressed: no (i), the spinner and
    "Starting" / "Avvio" (item 70, unchanged). The press opens the Attributes page (item 98).
- [ DONE ] **98. The Attributes page: "tip" link and its text**
  - Done: new key `tips.bonuses` (EN, IT); the Attributes page is a page card of type `bonuses`, so its bottom bar gets the
    tip link (step 40 rule: page cards only); the small card 7 never shows a tip.
  - Test: press card 7's (i); read the Attributes page down to its bottom bar; press "tip" / "suggerimento"; then "hide
    tip" / "nascondi suggerimento"; the back arrow; again in Italian; once at 390×844. Then look at card 7 itself and at the
    class "Change" page for comparison.
  - Expected: the page "Attributes" / "Caratteristiche" lists every non-zero attribute with its name, then the trait budget
    ("Traits" / "Tratti" used/max); its bottom brown bar shows the type "Bonuses" / "Bonus" and a gold underlined link with
    a lightbulb, "tip" / "suggerimento" (lower case, as in every tip link). Pressing it opens, under the page text, the
    lightbulb note: EN "Here are listed the values that define the character you chose. They add up the character, the
    class, the traits and the difficulty you picked." / IT "Qui sono elencati i valori che caratterizzano il personaggio
    che hai scelto. Sommano il personaggio, la classe, i tratti e la difficoltà selezionati."; "hide tip" closes it. On the
    tutorial story the note is already open when the page appears (step 40 tutorial rule). Card 7 shows no tip link and no
    tip text; the class picker page keeps its own tip ("Your class gives your character bonuses…" / "La tua classe dà
    bonus al personaggio…").

### Deal flight under the book (useDeal, 1.16.0 second pass)

- [ DONE ] **99. A table flight shows only inside the list's visible window** (1440×900, 1440×800, tablet 1024×768; speed ¼×)
  - Done: `useDeal.js` `dealClip` / `underBookPath`: each flight from the table pile runs inside a fixed `div.deal-clip`
    on `<body>` (z-index 1600) whose `clip-path` is the list's visible window (its scrolling ancestors cut by the book's
    rectangle), re-cut every frame; the deal threshold stays 0.2 (a card a fifth on screen is dealt). Phones: no change.
  - Test: open `/start-match/<id>` at a size where the 7th card ("Character" / "Bonus") is about half visible at the
    bottom of the right page's card area (1440×800, or Text size "Large" / "Grande" if all seven fit); watch the deal and
    `<body>` in Elements. Then in a match a board or a "Backpack" / "Zaino" whose last row is cut by the page; the Home
    catalog; roll the mouse wheel over the list during a flight. Then the same at 390×844.
  - Expected: the cards leave the table pile beside the book but are never seen over the brown table, the side tabs or
    the cover: each copy appears only where it enters the card area, as if it slid out from under the book, and turns
    face up there. The half visible 7th card is dealt too, and only its visible part is ever shown: it never flies whole
    over the book's bottom edge to be cut on landing. While they fly `<body>` ends with one `div.deal-clip` per card,
    each holding one `div.pg-card.deal-copy`, with an inline `clip-path: path("M<left> <top>H<right>V<bottom>H<left>Z")`
    equal to the card area's box; after the last landing `document.querySelectorAll('.deal-clip, .deal-copy').length`
    is 0 and every card has `data-deal="landed"`. Scrolling during a flight keeps the copies inside the area. 390×844: no
    `div.deal-clip`; the cards fly from the sticky page deck inside the page as before (item 12).
  - Changes Step 15 list items 156, 158 and 161 (the copy "visible all the way", "drawn over the side tabs", "over the
    cover"): the copy is now hidden outside the list window.

### Wider desktop book (book.css, 1.16.0 second pass)

- [ DONE ] **100. The book up to 1360px wide from 1121px** (Home, `/start-match/<id>`, a match, `/player`)
  - Done: `book.css` (min-width 1121px): `.book-shell` `width: min(1360px, 100%)` (was 1080px); the stage keeps 16px on
    the left and 16px + the 78px side tab column on the right.
  - Test: DevTools responsive mode at 1920×1080, 1700×900, 1470×900, 1440×900, 1280×800, 1121×800, then 1120×800,
    1024×768 and 390×844; read the Computed width of `div.book-shell` and look at the table piles beside the book (in a
    match).
  - Expected: 1920: book 1360px wide, about 241px of table on its left and about 319px on its right, the 78px side tabs
    included (a few pixels less if a vertical scroll bar shows). 1470: 1360px; 1440: 1330px; 1280: 1170px; 1121: 1011px:
    the book fills the width but for 16px on the left and 94px (the tabs) on the right. Between about 1121 and 1700px the
    deck and the face-up pile sit partly under the cover (accepted in the step file); wider they lie on the table. The
    side tabs still hang on the cover's right edge; no horizontal scroll bar. 1120, 1024 and 390: as before (tablet and
    phone books unchanged).
  - Changes Step 15 list item 82 ("at most 1080px wide").
- [ UNIT ] **101. Rules of items 96–99:** card 7 lists every non-zero total, no trait cost, class `pg-card--loadout-stats`,
  little badges, its (i) opening the Attributes page of type `bonuses` (`StartMatchFlowCoverage`); `previewIconOnly`: the
  small icon (i) with an action and as an information card, passed down by `Card`, the labelled (i) without it
  (`CardButtons`); `tips.bonuses` in EN and IT, two sentences each, the tip link on the page card only, never on the small
  card (`AttributesTip`); `underBookPath` (rounded window, `inset(50%)` when empty), `dealClip` (a layer on `<body>` cut on
  the scrolling ancestors inside the book, the copy inside it, none outside a book) (`DealtList`). The badge sizes and the
  book width are CSS only, not unit-tested.

### Regressions (1.16.0 second pass)

- [ DONE ] **102. Things the second pass must not change** (1440×900, 1024×768, 390×844)
  - Test: one tour: the Home (catalog deal), the start page to a match, the match (Information, Backpack, a move, the
    end), `/player` (Preferences card), a book change on the phone. Optional: the Robot commands of section 1, item 3.
  - Expected: the other cards' badges keep their size and spacing (loadout, Information, Backpack, registry, missions,
    Preferences); the Terms card unchanged; other pages keep their tips and no small card shows one; the desktop deal still
    starts at the table pile and lands with no jump; the phone book change (cover shrink and slide) as item 58; desktop
    page turns and the fade of plays that do not move as in step 15; the phone top button bar (item 90). The Home's left
    page title now reads "Epic Adventures" in English (was "Epic Adventures Await"; Italian still "Avventure Epiche ti
    Aspettano"): not in the step file, see §3. Robot (API-only) green as in 1.15.0.

### Phone page focus (§6.15, 1.16.0)

Phones only: 390×844 in DevTools touch mode with `VITE_PHONE_PAGE_FOCUS` not in `.env` (default on, §0), Turn style "Full" /
"Completo", unless the item says otherwise. "Upper page" is the left page (on top on phones), "lower page" the right one.
In Elements watch `div.book-wrapper`: the class `book-wrapper--solo` means the upper page is hidden. Data: a match with a
neighbour you can afford, actions (one with an outcome card, one without), items in the bag, a choice event, missions, and
a move or a sleep that brings two or more news pages; a match you can end that has missions; the single-option story of
items 60–77.

- [ DONE ] **103. A lower-page card with a back arrow shows alone**
  - Done: new `components/book/PageFocus.js` (context, `usePageFocus`, `PageFocusBlock`); `Card.jsx` registers a big card
    (`variant="page"`) of the right page with a back (`onClose`) or forward (`onForward`) arrow; `Book.jsx` counts them,
    adds `book-wrapper--solo` and sends the screen to the very top (`scrollBookToTop`) when the class comes and when it
    goes; `mobile.css` (phone query only): the left page `position: absolute`, `visibility: hidden`, `pointer-events:
    none`, still mounted; the right page rounded on all four corners. `scrollMobileIntoView` lands at the top in focus.
  - Test: in a match scroll to the middle of the board and tap a movement card's (i), then its back arrow. The same with
    an action's (i) and the "Sleep" / "Dormi" card's (i); in "Backpack" / "Zaino" an item's (i); in "Information" /
    "Informazioni" the Weather card's (i) and the class card's (i); in "Missions" / "Missioni" a mission's (i) and, inside
    a mission, a step's (i). EN then IT. With a card open select `div.book-page-left` in Elements.
  - Expected: at the (i) the upper page (the location, or the "Backpack", information, missions or mission card)
    disappears and the screen is at the very top: under the tabs only the card's page, fading in, with no empty space
    where the upper page was. `div.book-wrapper` has `book-wrapper--solo`; `div.book-page-left` is still in the DOM with
    Computed `visibility: hidden` and `position: absolute`. The lower page is rounded on all four corners (Computed
    `border-radius: 12px`, top and bottom border `8px` at Text size "Normal"). The tabs stay on the book's edge; the top
    button bar of item 90 still shows under the title when the card has a button ("Move" / "Muovi", "Use" / "Usa"). The
    back arrow (tooltip "Back" / "Indietro") brings the upper page back above the list, the screen again at the very top,
    and the class goes.
- [ DONE ] **104. The game's own lower pages: close card, end game, match history**
  - Test: the house tab, then the back arrow of its card; an end-game action's (i) and its back arrow; "Information" /
    "Informazioni" → the "Match History" / "Cronologia Partita" card → "History" / "Cronologia"; tap an entry of the
    log, its back arrow, then the log's back arrow.
  - Expected: each page shows alone at the very top, the upper page hidden: "Exit to Home" / "Torna alla Home" with its
    prompt and button; the end-game page with "End Game" / "Termina Partita"; "Match history" / "Storia della partita",
    then the entry's page. From the entry back to the log the page stays alone and the screen does not jump; the last back
    arrow brings the upper page back, screen at the very top.
- [ DONE ] **105. Chained news: a forward arrow keeps the upper page hidden until the last**
  - Test: a move or a "Sleep" / "Dormi" that brings two or more news pages (arrival events, "Mission completed" /
    "Missione completata", a weather change, the wake-up news "Time ran out" / "Tempo scaduto"); press the forward arrow
    on each.
  - Expected: after the play's fade (item 80) the first news page shows alone at the very top: the new location (upper
    page) is hidden. Every page but the last has only the forward arrow on the right (tooltip "Go" / "Vai"), no back
    arrow; each "Go" shows the next page, still alone, the screen at the top. The last page (its back arrow, or on the
    wake-up list a last "Go") brings the new location back above the board, screen at the very top. Accepted risk (step
    file §8): the new location is not seen until the last news.
- [ DONE ] **106. An action: the upper page comes back with the answer, never at the tap**
  - Test: open each card's (i) so its page shows alone, then press its button: a movement → "Move" / "Muovi" to a place
    with no news; an action → "Do" / "Agisci", once one with an outcome card and once one without; an item in the bag →
    "Use" / "Usa", another → "Drop" / "Getta"; the "Sleep" / "Dormi" card → "Sleep". Once more with Network "Slow 3G".
  - Expected: at the tap nothing appears above the card: it shows the spinner "Executing" / "Esecuzione" or lifts and
    flies (item 80) with the upper page still hidden. Then the answer decides: "Move", "Do" without an outcome card and
    "Sleep" without news fade (item 80) onto the new board with the location back on top, screen at the very top, no
    `book-wrapper--solo`; "Do" with an outcome card and "Use" show the outcome page (the effect, or the item's card with
    its badges), still alone, and its back arrow brings the location back; "Drop" reopens the bag at once (no fade) with
    the "Backpack" / "Zaino" card back above the list; news after a play follow item 105; an action that opens a choice
    follows item 108. Slow 3G: the same, the upper page stays hidden through the longer hold and comes back with the
    loading page ("Loading…" / "Caricamento…").
- [ DONE ] **107. A tap, a long press or the page's own controls never bring it back**
  - Test: with a movement's (i) shown alone tap its picture, its text and the empty paper; scroll down to the end and back
    up; long-press a cost badge to read its tooltip; press "tip" / "suggerimento", then "hide tip" / "nascondi
    suggerimento"; an "open link" / "apri link" credit link if the card has one; long-press a tab (tooltip only, item 7).
    Then the same on an item's page in the bag.
  - Expected: the upper page stays hidden and `book-wrapper--solo` stays; the screen does not jump to the top (it moves
    only where you scroll); the tooltips and the tip open and close inside the card. Only a back arrow, the last forward
    arrow, a page change (item 109) or an answer (item 106) bring the upper page back.
- [ DONE ] **108. Pages that keep both: lists, choice event, the map**
  - Test: the board, "Backpack" / "Zaino", "Information" / "Informazioni", "Missions" / "Missioni" and an open mission
    (small cards on the lower page); an action that opens a choice ("Choose your path" / "Scegli la tua strada"), an
    option's (i) and its back arrow; the "Map" / "Mappa" tab: your location's card on the lower page and its forward
    arrow "Go" / "Vai"; then a node next to you and a node far away.
  - Expected: small cards and their (i) buttons never hide anything: both pages and no `book-wrapper--solo` on every list.
    Choice: the event card above with its back arrow, the options below, both shown; an option's (i) shows its page alone
    (the event card hidden: accepted risk, step file §8), its back arrow brings the event card back, screen at the very
    top. Map: the map always stays above: your location's card with "Go" (it has a forward arrow but opts out,
    `pageFocus={false}`) and a node's page with "Move" / "Muovi" and no arrow; tapping a node scrolls the screen down to
    the lower page as before; "Go" enters the location: the board with both pages.
- [ DONE ] **109. Tabs, routes, reload and Back end it**
  - Test: with a movement's (i) shown alone tap the "Backpack" / "Zaino" tab; with an item's (i) alone tap "Position" /
    "Posizione"; with the close card (house tab) alone tap "Map" / "Mappa"; with a card alone tap the navbar user button
    (`/player`), then the browser Back; with a card alone reload the page (`/play/<id>`).
  - Expected: every tab or route change shows the new page with both pages (the fade of item 78: the upper page first,
    screen at the very top), no `book-wrapper--solo`; `/player` opens with the user card above the grid; Back returns to
    the game with the board and both pages (no card reopened); a reload never brings a card back alone.
- [ DONE ] **110. Player page: Preferences editor, step page, match history**
  - Test: `/player` (anti-bot passed): the Preferences card's "Change" / "Cambia"; in the editor tap Theme "Parchment" /
    "Pergamena", Text size "Large" / "Grande", Card columns "1", Language "ITALIANO" then "ENGLISH", and put them back;
    its back arrow. Then a match's (i); open a mission; a step's (i) and its back arrow; back to the grid; "History" /
    "Cronologia" on the "Match History" / "Cronologia Partita" card; an entry of the log; the back arrows.
  - Expected: the editor "Preferences" / "Preferenze" shows alone at the very top (the user card hidden); each pill
    changes its setting at once while the user card stays hidden and the screen does not jump; the back arrow brings the
    user card back above the grid, screen at the very top. A match's (i): story card above, missions grid below, both;
    a mission: its card above, its steps below, both; a step's (i): the step page alone, its back arrow brings the mission
    card back; the history "Match history" / "Storia della partita" alone, an entry's page alone, back to the log still
    alone, its back arrow brings the story card back above the grid.
- [ DONE ] **111. End game: a step page alone, the ending with both pages**
  - Test: end a match that has missions ("End Game" / "Termina Partita"); a mission's (i) and its back arrow; open a
    mission, a step's (i) and its back arrow. See also items 125–129 (ending first, 1.16.0).
  - Expected: the ending: the end card above, the missions grid below (both shown; the end card has no arrow, only
    "Close" / "Chiudi", which goes to the Home). A mission's or a step's (i): its page alone at the very top, its back
    arrow brings the upper card back, screen at the top.
- [ DONE ] **112. Error pages show alone**
  - Test: A: type `http://localhost:5174/start-match/not-a-story`; press "Close" / "Chiudi". B: in a match open a
    movement's (i), stop the backend, press "Move" / "Muovi"; then "Close" / "Chiudi"; restart the backend and press the
    page's back arrow.
  - Expected: A: after the loading page only "This story could not be loaded." / "Non è stato possibile caricare questa
    storia." with "Close", at the very top, the upper error card hidden (`book-wrapper--solo`); "Close" goes to the Home
    with both pages. B: the picture lifts and comes down (Step 15 list item 13) and the page stays alone, then the error
    page "Match Error" / "Errore Match" replaces it, still alone (the location never shows in between); "Close" brings
    back the movement's page, still alone (the preview stays open, §3); its back arrow brings the location back, screen
    at the very top.
- [ DONE ] **113. Start page: the story card stays while the antibot checks or fails**
  - Changed in 1.16.0 (antibot in view): while the check runs the cards are locked (item 121), so B can no longer tap
    "Info"; a sub-page open when the check turns "checking" or "error" closes (item 123).
  - Done: `StartMatchFlow.jsx` renders `<PageFocusBlock active={gate.phase !== 'ready'} />` in the left page: while the
    check runs or has failed the left page never hides.
  - Test: the single-option story. A: wait for "Start" / "Inizia" on card 7, tap the single option's "Info", search
    `challenges.cloudflare.com` in Elements, press the back arrow, then "Start". B: Network "Slow 3G", reload, and while
    "Checking you're human…" / "Verifica che tu sia umano…" shows tap "Info"; wait for the check to pass. C: the
    always-failing key of item 65 (`VITE_CF_TURNSTILE_KEY=2x00000000000000000000AB`, restart): tap "Info" with the error
    showing, then "Try again" / "Riprova"; put the passing key back and restart. D: "Change" on the class, card 7's (i),
    "Login" / "Accesso" on card 5.
  - Expected: A: the detail page alone at the very top, the story card hidden; the Turnstile iframe is still there,
    inside `div.start-match-story` of the hidden page; the back arrow brings the story card and the seven cards back,
    screen at the very top; "Start" then runs as in item 70. B: the story card stays on top with the spinner and the
    widget, the detail below it (no `book-wrapper--solo`); the moment the check passes the story card disappears and the
    screen goes to the very top, the detail alone. C: the story card with the red "Verification didn't go through." /
    "Verifica non riuscita — tocca per riprovare." and "Try again" stays above the detail; "Try again" works from there
    ("Checking you're human…" again, still shown, then the error again) and the detail stays below. D: never hidden:
    "Change" puts the selected option's card on the upper page and the picker below (its back button is not a page
    arrow); the (i) and "Login" open on the upper page (items 67, 68).
- [ DONE ] **114. A policy chapter over a card shown alone**
  - Test: with a movement's (i) shown alone scroll to the footer and tap its Privacy link ("Privacy Policy", "Privacy" on
    a narrow screen; same in Italian); read the chapter; close it with its back arrow.
  - Expected: the chapter opens with both its pages (no `book-wrapper--solo` while a chapter is open), screen at the top;
    closing it brings back the movement's page alone, the location hidden again, and the screen ends at the very top, not
    at the footer (§3).
- [ DONE ] **115. Sizes, sideways, real phones, tablet and desktop**
  - Test: item 103's movement (i) and its back arrow at 320×640 and 844×390; on a real Android phone (Chrome) and an
    iPhone (Safari) with `npm run dev -- --host`, portrait and sideways, rotating with a card open. With a card open in
    DevTools switch to 800×1000, 1024×768 and 1440×900 and back to 390×844 without reloading. Then at 1024×768 and
    1440×900 a movement's (i), the close card and the Preferences editor.
  - Expected: 320 and 844×390 as at 390: the card alone right under the tabs, rounded, no horizontal scroll, no blank
    band; on real phones no flash of the hidden page and nothing of it reacts to a tap; rotating keeps the card alone.
    Tablet and desktop: both pages as before, nothing hidden, no jump; switching from 390 to a tablet width with a card
    open shows both pages at once, back to 390 hides the upper page again. In Elements the wrapper may carry
    `book-wrapper--solo` on tablet and desktop too, with no visible effect (§3).
- [ DONE ] **116. `VITE_PHONE_PAGE_FOCUS=false`: both pages always**
  - Done: `readPhonePageFocus()` in `features.js`: missing, empty or any other value = on; only `false`, `0`, `no` or `off`
    (any case) turn it off; `.env.example` has `VITE_PHONE_PAGE_FOCUS=true`.
  - Test: add `VITE_PHONE_PAGE_FOCUS=false` to react-game `.env`, restart `npm run dev`, reload; at 390×844 a movement's
    (i), the close card, chained news if handy, the `/player` Preferences "Change" / "Cambia", the start page's single
    option "Info". Then remove the line (or set `true`), restart and open a movement's (i) once more.
  - Expected: off: nothing ever hides, no `book-wrapper--solo` anywhere: a right preview shows on the lower page under the
    upper page and the screen scrolls down to it (item 20 before the page focus); the editor under the user card; the
    single option's detail under the story card. Back on: item 103 again.
- [ UNIT ] **117. Page focus rules** (`PageFocus` 18 tests, `PageFocusBooks` 8): `VITE_PHONE_PAGE_FOCUS` parsing (missing
  or empty = on, only `false` / `0` / `no` / `off` = off, the build env read by default); `usePageFocus` registers while
  active and unregisters on cleanup, `usePageFocusBlock` / `PageFocusBlock` register a block, both do nothing outside a
  Book; `Card` registers only as a right-page big card with a back or forward arrow (never on the left page, outside a
  book, without an arrow, as a small card or with `pageFocus={false}`); `Book`: `book-wrapper--solo` on with a
  registration and off at zero, never with the flag off, while blocked or under a policy chapter (back after it closes),
  custom wrapper classes kept; phones jump to the very top when it comes and goes, not on a still mount, not under a phone
  turn, not on desktop; `scrollMobileIntoView` lands at the top in focus. Books: a game right preview (its action alone
  keeps the focus, back removes it), the close card, chained news until the last forward, the map node page and the map's
  own location (no focus), the error page; start page: the single-option detail without focus while the antibot checks
  or failed and with it once ready; the story-not-found page. The CSS (hidden page, rounding) is not unit-tested.
- [ DONE ] **118. Things the page focus must not change** (390×844, 1024×768, 1440×900)
  - Test: one tour: the Home, the start page with its seven cards, the board, a play that moves, "Information" /
    "Informazioni", "Backpack" / "Zaino", "Missions" / "Missioni", the map, `/player` (grid and Preferences card), a
    policy chapter, a book change on the phone. Again on the phone with Turn style "Simple" / "Semplice" and with reduced
    motion on (DevTools Rendering). Optional: the Robot commands of section 1, item 3.
  - Expected: every page without a lower-page card with an arrow shows both pages exactly as in items 1–102 (the Home
    never hides its upper page); the phone fade (item 78), the book change (item 58), the deal and the page deck, the
    top button bar (item 90) unchanged. "Simple": the shuffle of item 82, and a card with an arrow still shows alone.
    Reduced motion: no animation, the card alone and the upper page back at once, still at the very top. Tablet and
    desktop: identical to before the page focus. Robot (API-only) green as in 1.15.0.

- [ DONE ] **119. Retry scrolls up to the antibot, then back to Creating** (phone 390×844, Turnstile site key set)
  - Done: after a creating failure the Retry re-challenges; `StartMatchFlow.jsx` scrolls smoothly to the antibot note
    (`scrollIntoView`, centre) and, once the check passes, back to the "Creating" card (nearest). Reduced motion: no
    smooth scroll; skipped during a phone page turn.
  - Test: force `TURNSTILE_VALIDATION_FAILED` (e.g. a wrong backend secret), press "Start", wait for Creating "Failed",
    scroll down to it and press "Try again" / "Riprova".
  - Expected: the screen scrolls smoothly up to the antibot widget in the left card; when the check passes it scrolls
    back to Creating, its countdown runs and the match is created.
- [ DONE ] **120. Cloudflare asks for a click: the widget comes into view**
  - Done: `TurnstileWidget` forwards `onBeforeInteractive`; the start page scrolls the antibot note to the centre, also
    on the first check before "Start".
  - Test: with an interactive Cloudflare challenge (if reproducible), open the start page scrolled down, or retry as in
    item 119.
  - Expected: the screen scrolls to the widget so it can be clicked.
- [ DONE ] **121. Cards locked while the first check runs**
  - Done: before "Start", while the antibot is checking, all seven cards are locked with a spinner and "Checking" /
    "Verifica" (new key `startMatch.phaseChecking`), no buttons; the story card's Back arrow stays active.
  - Test: open the start page (Network "Slow 3G" helps) and try to tap every card during the first check.
  - Expected: the seven cards show the spinner and "Checking" / "Verifica", no button works; after the pass they unlock
    and "Start" appears on card 7. Back still goes Home.
- [ DONE ] **122. "Start" with a preview open brings the story card back**
  - Done: pressing "Start" with the attributes page or the Google login page open closes it first (fade).
  - Test: A: open the stats card's (i), scroll down, press "Start". B: as a guest with Google enabled, open "Login" on
    card 5, press "Start".
  - Expected: the page closes and the story card with its antibot note is visible; the phases run (the match is
    created); in B the Google button is gone during creation.
- [ DONE ] **123. A failed or renewed check closes any sub-page**
  - Done: when the antibot turns "checking" (expiry, retry) or "error", an open preview, picker or single-option detail
    closes before paint (fade). One opened after the failed check stays open until the state changes again.
  - Test: open a picker (Change) or a preview, then let the token expire or force a widget error (item 65 key).
  - Expected: the sub-page closes and the widget, or its error with retry, is visible on the story card; a sub-page
    opened afterwards stays until the check changes again (the retry closes it).
- [ UNIT ] **124. Antibot in view rules** (`StartMatchTurnstileRetry` "the antibot in view": retry scroll to the note then
  back to Creating, first-check click scroll, reduced motion and turn busy, cards locked "Checking" until passed, "Start"
  with the Google login page open; `StartMatchFlowCoverage` "the story card back for the antibot", 6 tests; updated
  `StartMatchPage` and `StartMatchFlowCoverage` "while the antibot checks" (all seven locked), `PageFocusBooks`
  single-option detail closes on a failed check).

- [ DONE ] **125. End game with missions: the ending opens first**
  - Done: `useEndGamePages` in `EndGameBook.jsx`: the end card is the left page, the missions grid the right page (the
    missions card page is gone).
  - Test: end a match that has missions ("End Game" / "Termina Partita") on desktop (1440×900).
  - Expected: one forward turn to the ending: the end card ("Adventure Complete", "Close" / "Chiudi") on the left, the
    missions grid on the right.
- [ DONE ] **126. A mission from the ending, and back**
  - Test: on the missions grid tap a mission's (i), then its back arrow.
  - Expected: the page turns forward: the mission card on the left, its steps on the right; the back arrow turns back to
    the ending (end card left, missions grid right).
- [ DONE ] **127. A step's card on the right, and back to the steps**
  - Test: open a mission, tap a step's (i), then the card's back arrow.
  - Expected: the step's card fades in on the right in place of the steps (the mission card stays on the left); its back
    arrow fades back to the steps.
- [ DONE ] **128. End game without missions**
  - Test: end a match of a story without missions.
  - Expected: the end card on the left, the story card on the right.
- [ DONE ] **129. End game on a phone (390×844)**
  - Test: end a match with missions; open a mission and go back; press "Close" / "Chiudi".
  - Expected: the end card stacked on top, the missions grid below (no reorder rule needed); a mission shows alone as in
    item 111; "Close" goes to the Home.
- [ UNIT ] **130. End-game ending-first rules** (`EndGameBookMissions` rewritten, +3 tests; `EndGameBook` 2 tests
  updated; `GameBookTurns` uses `getAllByText('The End')`): ending first with missions, mission turn forward and back,
  step card fade, no missions shows the story card, `enter()` resets to the ending. `EndGameBook.jsx` 100%.

### Player back arrow, preferences layout, picker preview (§6.17, 1.16.0, December 2)

Desktop 1440×900, tablet 1024×768 and phone 390×844 (plus 320×640 and 844×390 where said), EN then IT, Text size
"Normal" / "Normale" for the Computed values; the start-match items need the antibot passed ("Start" / "Inizia" on card 7).

- [ DONE ] **131. `/player` opened from the Home: a back arrow on the user card**
  - Done: `usePlayerPage.openPlayerPage` navigates with router state `{ from: <current path> }` (already on `/player`:
    replace, keeping the state); `fromHome` (on `/player` with `from === '/'`) and `backToHome()` (`navigate(-1)`);
    `PlayerPage` passes `onBack` to `PlayerBook`, which sets it as `onClose` of the user card (left page).
  - Test: on the Home tap the navbar user button; look at the user card on the left (upper) page; hover (desktop) or
    long-press (phone) its back arrow, then press it; the browser Forward. Again from the Home: the user button, the user
    button once more (already on `/player`), then the arrow. Again: reload `/player` after opening it from the Home, then
    the arrow. As a guest with Google on, the navbar Google sign-in button on the Home does the same.
  - Expected: the user card shows a back arrow (`button.book-page-nav--back`, test id `page-back`) with the tooltip
    "Back" / "Indietro"; one press returns to the Home `/` (desktop: a back page turn; phone: the fade of item 79, screen
    at the very top); Forward goes back to `/player`. The second user button press keeps the arrow, and one press still
    lands on the Home. After the reload the arrow is still there (the browser keeps the history state). On the phone the
    user card stays shown with the grid under it (an upper-page arrow never hides anything, no `book-wrapper--solo`).
- [ DONE ] **132. No back arrow when `/player` is opened from elsewhere**
  - Test: in a match tap the navbar user button; on `/start-match/<id>` as a Google user press card 5's "Info"; in a new
    tab type `http://localhost:5174/player`. Each time look at the user card, then tap the house tab.
  - Expected: the user card has no back arrow (no `page-back` on the left page); the rest of the page as before (the
    Preferences card, the matches); the house tab still goes to the Home (in a match through the close card).
- [ DONE ] **133. Preferences editor on phones: one-row grid, S / M / L**
  - Done: `preferences.css`: the old "name above its pills" phone rule is gone; the tablet compact rules apply up to 1120
    px, phones included; on phones (upright and sideways) name column 6.5rem at 1.05rem, pills 0.95rem with padding
    0.2rem 0.5rem; `PreferencesEditor.jsx`: Text size short on tablets and phones (`shortSize = tabletWidth || phone`).
  - Test: `/player` → the Preferences card's "Change" / "Cambia" at 390×844, 320×640 and 844×390, then on a real phone;
    EN then IT; inspect a row name and a pill in Elements → Computed; long-press a Text size pill; tap "S", "L", then "M".
  - Expected: every row has its name in a narrow column on the left and its pills on the same line to its right (they
    wrap inside their own column, never under the name); Computed name `font-size: 16.8px`, pill `font-size: 15.2px`;
    long names on two lines ("Face-down deal"; IT "Distribuzione coperta", "Dimensione del testo"). Text size shows "S",
    "M", "L" (IT "P", "M", "G"); the long-press shows "Small" / "Piccolo", "Normal" / "Normale", "Large" / "Grande"; each
    tap changes the text size at once (`<html data-pg-size>`). 844×390: the same phone pills (not the smaller tablet
    ones) and S / M / L. 320: nothing overflows, no horizontal scroll. 1024×768 and 1440×900 as item 88.
- [ DONE ] **134. Editor sections: "Language" and "Animations" headings, divider, centred reset**
  - Done: `PreferencesEditor.jsx`: "Language" is a section heading (`h3.pref-section`, key `preferences.rows.language`)
    with the language buttons centred under it (`.pref-row--centred`); `<hr class="pref-divider">` before the reset;
    `preferences.css`: headings centred, 1.3rem, `--color-gold-super-deep`, gold-dark bottom border, 22px above every
    heading but the first; `.pref-reset` centred.
  - Test: the editor at 1440×900, 1024×768 and 390×844, EN then IT, Medieval then Parchment; inspect both headings in
    Elements → Computed; scroll to the end and press "Back to defaults" / "Torna ai valori predefiniti".
  - Expected: the editor starts with the heading "Language" / "Lingua", centred, with "ENGLISH" and "ITALIANO" centred
    under it and no row name beside them; then Theme, Text size, Card columns; then the heading "Animations" /
    "Animazioni" in the same style. Both headings: Computed `font-size: 20.8px`, `text-align: center`, `color: rgb(92,
    55, 0)`, a 1px bottom line `rgb(154, 111, 8)`; "Animations" has `margin-top: 22px`. After the last row a full-width
    thin gold line, then "Back to defaults" (undo icon) centred under it; it still resets as item 41. Readable on both
    themes.
- [ DONE ] **135. Start-match picker: the left card offers "Select" or shows the lock** (class, character, difficulty)
  - Done: `StartMatchFlow.jsx` `previewChoiceProps()` on the left card (test id base `picker-preview`), computed at every
    render from the current config; `OptionPicker.jsx` exports `isOptionSelected`, `optionLockInfo`,
    `optionLockMessage`, shared by the list and the left card.
  - Test: "Change" on the class card and look at the left card (the chosen class); tap another class's (i), then
    "Select" / "Seleziona" on the left card. The same with character and difficulty. With a class that limits the
    characters: "Change" on the character, the (i) of a character the class does not allow; hover or long-press its lock.
    Once at 390×844 (inspect the left card).
  - Expected: the chosen option on the left: only its back arrow, no button. Another option's (i): its page on the left
    with "Select" / "Seleziona" (hand icon) at the bottom (test id `picker-preview-select`); pressing it picks it and
    turns back to the seven cards with the new choice (as a pick from the list). A locked option: no "Select", a lock and
    the full reason as the text and the tooltip, e.g. "Not allowed: requires class <name>" / "Non permesso: richiede la
    classe <name>" or "Prohibited: can't select with class <name>" / "Non permesso: vietato dalla classe <name>". On the
    phone the button is only in the card's bottom bar: no `book-page-buttons--top` on the left card.
- [ DONE ] **136. Trait picker: "Select" and "Remove" on the left card, the budget lock**
  - Test: a difficulty with a trait budget: "Change" on the trait card and look at the left card (the first chosen trait,
    if any); tap a free, not chosen trait's (i), press "Select"; press the same button again; fill the budget, then the
    (i) of a trait now over it.
  - Expected: a chosen trait shows "Remove" / "Rimuovi" with a check icon. A free trait shows "Select" / "Seleziona";
    pressing it chooses it and the picker and the left card stay open: the button turns into "Remove" / "Rimuovi", the
    trait shows as chosen in the list and the cost badges of the header count it; "Remove" turns it back to "Select" and
    the count drops. Over the budget: no button, the lock with "Not allowed: trait cost budget exceeded" / "Non permesso:
    budget dei costi dei tratti superato" as text and tooltip (the list shows "Cost" / "Costo" on the same trait).
- [ DONE ] **137. Trait picker header: "Trait costs:"**
  - Done: new key `book.traitCostsLabel` (EN "Trait costs:", IT "Costi dei tratti:") before the used/max badges;
    `main.css` `.trait-budget-info` one line, centred, no wrap, gap 8px; `.trait-budget-info__label` heading font
    1.15rem, `--color-gold-super-deep`.
  - Test: "Change" on the trait card (difficulty with a budget) at 1440×900, 1024×768, 390×844 and 320×640, EN then IT;
    inspect the label; then open the class picker.
  - Expected: above the trait list, centred on one line: "Trait costs:" / "Costi dei tratti:" then the used/max badges;
    the label dark gold (Computed `color: rgb(92, 55, 0)`, `font-size: 18.4px`) in the heading font; never on two lines,
    also at 320. The class, character and difficulty pickers have no such header.
- [ DONE ] **138. Home story card: "Replay" with the play icon**
  - Done: `StoryCard.jsx`: "Replay" uses `fa-play` like "Play" (was `fa-rotate-right`, Font Awesome 6 only, blank on the
    5.15.4 CDN loaded by `index.html`); "Paused" keeps `fa-pause`.
  - Test: the Home with a story you completed, one never played and one with a running match; EN then IT.
  - Expected: the completed story's button reads "Replay" / "Rigioca" with a visible play triangle before it (no blank
    space), the same icon as "Play" / "Gioca" and "Resume" / "Riprendi"; a paused match keeps "Paused" / "In pausa" with
    the pause icon. Pressing "Replay" starts a new match as before.
- [ UNIT ] **139. §6.17 rules:** `openPlayerPage` state (`from` the Home, another page, replace on `/player` keeping
  it), `fromHome`, `backToHome` back to the Home and a Home reload after an account deletion (`usePlayerPage`,
  `Navbar`); the user card arrow only with `onBack` (`PlayerPage`, `PlayerBookFull`); "Language" heading and centred
  buttons, the divider, S / M / L on phones (`PreferencesCards`); the left card's "Select", "Remove" for traits, no
  button for a chosen option, the lock with its reason, `isOptionSelected` / `optionLockInfo` / `optionLockMessage`
  and no button on the attributes page (`StartMatchLoadout`, `StartMatchFlowCoverage`); the `book.traitCostsLabel`
  label first in the trait header (`OptionPicker`); the
  Replay icon `fa-play` (`StoryCardReplay`). The layout, colours and sizes are CSS only, not unit-tested.

---

## 3. Notes from development

- Passes (moved from the old status paragraph; older items a pass changes say "Changed in 1.16.0" and point to the new item):
  - 1.14.0 (November 25, 2026): part B — the vertical book graphics (§6.3) and §6.4–6.10 (pills, sticky deck, mobile
    turn, touch, vibration, preferences, cookie and policy texts). Part A items are not repeated here (part B changes
    some of their phone expectations, item 52 and this section). Step 16 adds no env key.
  - 1.15.0 (November 26, 2026): step 15's to-dos (bookmarks per screen size, book change between routes, plays that do
    not move fade) replaced the phone pills row and changed several items; items 55–59 are new, placed in their groups
    (last note of this section). Unit tests run again.
  - 1.16.0 first pass (November 30, step file §6.11–6.14): single start-match page (60–77), phone page fade (78–85; a
    first shrink → turn → grow build was removed by the owner, the items say "Changed in 1.16.0 (fade)"), Preferences
    fixes (86–89), top button bar on phone right-page big cards (90–94), regressions (95).
  - 1.16.0 second pass (same day): "Character" card badges and (i), Attributes tip (96–98), deal flight under the book
    (99), wider desktop book (100), unit rules (101), regressions (102).
  - 1.16.0 third pass (same day, §6.15 phone page focus): items 103–118, new env key `VITE_PHONE_PAGE_FOCUS`; items 20,
    57 and 62 say "Changed in 1.16.0 (page focus)".
  - 1.16.0 fourth pass (December 1, 2026): antibot in view on the start page, items 119–124.
  - 1.16.0 fifth pass (December 1, 2026): end-game book, ending first (§6.16), items 125–130.
  - 1.16.0 sixth pass (December 2, 2026, §6.17): player back arrow, editor layout, picker left card, "Trait costs:",
    Replay icon, items 131–139; items 33, 34, 62, 87, 88, 89 say "Changed in 1.16.0 (§6.17)". Same day the owner
    checked every manual item: all set to DONE.
- Deviations in the dev report, checked in the code:
  1. Phone scroll jumps (`scrollMobileIntoView`, `scrollBookToTop` in `mobileView.js`) default to `behavior: 'auto'` and are
     skipped while a sheet is up (`setMobileTurnBusy`). Fixed after risk 1: now `behavior: 'instant'`.
  2. When the left page changes, the turn lands at the top of the book (`landingOf` compares the left page's text and
     picture sources before and after the commit).
  3. On phones a fade is not a Book turn (`FadeIn` fades the previews); a held copy released with a fade fades out where it
     is (`runFade`, unit-tested only: the game releases holds with forward or back).
  4. `AnimationProvider` takes its overrides and the reduced motion from `PreferencesProvider` (one OS listener).
  5. The touch blocker (`.m-blocker`, z-index 989) starts under the navbar (`inset: var(--navbar-h) 0 0 0`): the navbar
     (1000) works during a turn; the sheet is 990.
  6. Screens up to 330px are their own column layout (`tiny`, always 1 column).
  7. The Deck row is disabled under reduced motion with the other animation rows.
  8. Sideways phones keep the pill badges and hide only the name.
  9. The GameBook suites force the status card on (`vi.mock` of `SHOW_MOBILE_CARD_CHARACTERISTICS: true`).
- Risks found by the tester (code reading; not seen in a browser):
  1. **Smooth scroll instead of the instant jump.** `index.html` loads Bootstrap 5.3.3, whose reboot sets
     `:root { scroll-behavior: smooth }` when the OS does not ask for reduced motion; the app overrides it only under
     reduced motion (`preferences.css`, checked in the built CSS). `scrollIntoView({ behavior: 'auto' })` follows that value,
     so `land()` in `mobileTurn.js` and `scrollMobileIntoView` scroll smoothly. In a back turn `runBack` measures the new
     slice right after `land()`, before the page has moved: the incoming sheet may show the wrong part of the page and the
     page may slide or jump when the sheet leaves (items 16, 17, 20). jsdom mocks `scrollIntoView`, so the unit tests cannot
     see it. **Fixed the same day:** `land()` and the `mobileView.js` defaults now pass `behavior: 'instant'`, which
     ignores the `:root` smooth value (tests updated; 189 files, 2138 passed, 0 failed, 3 skipped). Items 16, 17, 20 check it.
  2. **Language reachable only through the grid.** The language buttons left the user card (step file 6.9) and the
     Preferences card is rendered inside `UserMatchesList`'s grid, which does not exist while the anti-bot runs or fails, or
     when `GET /api/matches` fails (`UserMatchesList.jsx` returns the error line first): then the player cannot change the
     language anywhere (item 45).
  3. **Short wide windows count as phone sideways for columns.** The `sideways` query in `settings.js`
     (`COLUMN_LAYOUT_QUERIES`) and step 14's rule in `variables.css` have no maximum width: a desktop viewport at most 500px
     high and wider than tall (DevTools docked at the bottom) gets 2–3 columns, with "1" and "4" disabled, while the book
     stays the desktop one.
  4. An env speed outside ¼×, ½× and 1× (e.g. `VITE_ANIM_SPEED=2`) leaves no Speed pill checked in the editor; the badge
     shows "On 2×".
  5. `preferences.sections.display` ("Display" / "Aspetto") is in `en.json` and `it.json` but used nowhere.
- Flaky test: `useGameplayResultsPlay` (step 15) failed once in the developer's coverage run. Not reproduced by the tester:
  four full runs (two with coverage) and five isolated runs, all green. Likely cause: most of its tests run on real timers,
  while `releaseWhenLanded` in `useGameplayResults.js` arms a real 1 s `SLOW_RELOAD_MS` timer; if a loaded machine takes
  more than 1 s between the hold and `reload.resolve()`, the release fires early and a "not called yet" assertion fails. Fake
  timers in those tests would remove it.
- Step 14 list items 31 and 34 say phone cards fly in "from the lower right corner of the screen": they now leave from the
  sticky page deck (item 12 here).
- Not seen in a browser or on a device by the developer: everything in step file §7.2 (Android and iOS, portrait and
  landscape, sticky behaviour, long press, vibration).
- Known noise: the "chunks larger than 500 kB" build warning; StrictMode doubles dev-mode requests.
- November 26, 2026 (1.15.0), step 15 to-dos: "Bookmarks per screen size" changed items 1, 3–8, 10, 14–17, 19–23, 25–29, 33, 37, 52, 53 and added 55–57 (deviations 2 and 8 above are gone); "Book change between routes" changed items 23, 34, 39, 40, 46 and added 58, 59; "No page turn when a play does not change the location" changed items 18 and 25.
- November 30, 2026 (1.16.0), §6.11–6.14: changed items 14–18, 21, 24–26, 28, 32–34, 39, 52, 58 (each says "Changed in
  1.16.0") and added 60–95. No deviation from the step file found in the code; checked while writing the items:
  1. The retry buttons (failed phase and antibot error) read "Try again" / "Riprova" (`startMatch.retry`), not "Retry".
  2. A Google user's card 5 shows the Google name, picture and "Info"; the word "Logged" / "Connesso" (`book.logged`) is
     not shown anywhere in the code.
  3. Card 7's title is "Character" in English and "Bonus" in Italian (`book.stats.title`, older text, unchanged).
  4. The loadout cards' "Change" is the English default of `Card.jsx` (`actionLabel = 'Change'`), also in Italian; older
     item 15 quotes "Cambia". Older behaviour, the same in the deleted `StartBook`.
  5. Every failed phase, joining and running included, says "The match could not be created." / "Impossibile creare la
     partita." with the detail under it.
  6. The start page has no language switch of its own (the buttons are in the Preferences editor on `/player`): the
     language changes there only when a Google sign-in brings a profile language (item 74), so "no reload after Start" is
     unit-tested only.
  7. While Creating re-checks the antibot after "Try again", its card shows "In progress" with no number and the seven
     cards "Starting" again; the countdown restarts once the check passes.
  8. No left-page big card has a button today (every page with "Move", "Use", "End Game", "Exit to Home" or "Close" is a
     right page), so the "never on the left page" rule of the top bar shows only in the unit tests.
  9. 844×390 is inside the tablet CSS band of `preferences.css` (768–1120 px wide): the editor keeps the phone rows and
     full size names but gets the smaller tablet pills.
  10. Item 65 relies on Cloudflare's always-failing test key; `TurnstileWidget` sets `retry: 'auto'`, so the widget may
      retry by itself before reporting the error. Not seen in a browser.
  11. `.env` has `VITE_MATCH_START_DELAY=1`: each phase lasts about 1 s; items 70–73 need a longer value (§0).
  12. Risks accepted in the step file: #5c3700 has about 3.2:1 contrast near the spine; "Large" may still overflow on
      tablets (ellipsis); a phone turn lasts about 5 s at ¼× and locks the input; two full-slice copies may be slow on
      low-end phones; pictures in the new copy may pop in.
  13. Not seen in a browser or on a device by the developer or the tester: items 60–95.
- November 30, 2026 (1.16.0, second pass; step file §6.11, §6.12, §8 owner decisions): the owner replaced the phone
  shrink turn with the fade, so items 78–85 were rewritten in place (each says "Changed in 1.16.0 (fade)") and the shrink
  lines of items 14–18, 24–26, 33, 52, 62, 70 and of §0 (timings, test hooks) now describe the fade; items 61, 63, 64, 67,
  76 and 95 say "Changed in 1.16.0" for card 7; added 96–102. Checked in the code:
  1. Badge padding: step file §6.11 says "padding 4px 8px"; `main.css` has `2px 4px` (with font 0.85rem, margin 2px,
     gap 5px, 6px above). Item 96 follows the code.
  2. The step file §6.12 risks say "at the default ¼× speed a fade lasts several seconds": `--t-fade` is 800ms at ¼×
     (`BASE_TIMINGS.fade` 200); the input is locked only for that time. Accepted risk 12 above ("a phone turn lasts about
     5 s") belonged to the removed shrink turn.
  3. The fade copy carries no tabs (`.m-sheet .book-bookmarks-row` hidden, no `m-sheet--tabs`); `runShrinkTurn` and
     `.m-blocker--table` are gone from the code; `--t-zoom`, `hingePose`, `swapSlice` and `phaseRun` stay for the phone book
     change (now in `mobileTurn.js`, re-exported by `bookSwap.js`).
  4. The tip link reads "tip" / "suggerimento" in lower case (`card.tip`, the same for every page), the close link "hide
     tip" / "nascondi suggerimento"; on the tutorial story the tip is open from the start (`isTutorialStory`).
  5. Not in the step file: `en.json` `home.heroTitle` changed from "Epic Adventures Await" to "Epic Adventures" (Italian
     unchanged). Step 14 list item 1 (DONE) still quotes the old title.
  6. Step 15 list items 156, 158, 161 (the deal copy seen whole and drawn over tabs, navbar and cover) and item 82 (book at
     most 1080px) are superseded by items 99 and 100 here; they keep the owner's DONE marks and were not edited.
  7. The deal clip window is the book's rectangle cut by the scrolling ancestors only; it is not cut by the navbar, so a
     list scrolled under the navbar could show a copy over it (not seen; the desktop book does not scroll under it today).
  8. Not seen in a browser or on a device by the developer or the tester: items 78–85 (fade) and 96–102.
- November 30, 2026 (1.16.0, third pass; step file §6.15, §7, §8 owner decisions): added items 103–118; items 20, 57 and
  62 say "Changed in 1.16.0 (page focus)". Checked in the code:
  1. `VITE_PHONE_PAGE_FOCUS` is only in `.env.example` (`true`); `.env`, `.env.test`, `.env.alpha` and
     `alpha-deploy-website.yml` do not have it, so the default (on) applies in dev, tests and alpha. Only `false`, `0`,
     `no`, `off` (trimmed, any case) turn it off (`parseFlag`).
  2. Step file §7.1 says "Desktop and tablet: no class". `Book.jsx` adds `book-wrapper--solo` on any screen (it does not
     read `MOBILE_MQ`); only the phone CSS and the scroll helpers (no-ops off phones) act on it, so desktop and tablet
     look unchanged. The unit tests check "no jump on desktop", not the absence of the class.
  3. The start page has one card that can hide the story card: the single-option detail. "Change" uses the picker's own
     back button (not a page arrow); card 7's (i), the other previews and "Login" open on the left page. The
     story-not-found page has no block (no widget) and hides its left error card.
  4. The block follows the antibot phase: if the Turnstile token expires the widget checks again and, with the detail
     open, the story card shows again until it passes. Not seen.
  5. In the game an answer can itself open a lower-page card with an arrow (the outcome of "Do" or "Use", a granted
     item, news, the "trained" card after "Improve"): the upper page then stays hidden until that page's last arrow
     (items 105, 106).
  6. After a failed play the error close (`handleErrorClose`, transient error) leaves the open preview in place:
     "Close" returns to the movement's page, still alone (item 112 B). Code reading.
  7. Closing a policy chapter restores the saved scroll in a layout effect; the page-focus jump runs after it (an effect,
     then `requestAnimationFrame`), so the screen should end at the very top (item 114). Code reading.
  8. In focus the lower page keeps its two decorative page corners at the bottom only (the top ones belong to the
     hidden page); `mobile.css` only adds the full rounding and the top border.
  9. Accepted risks (step file §8): no animation when the upper page hides or comes back, and the screen jumps to the
     top; context is lost (the event card during an option's (i), the new location under news until the last page);
     the CSS is checked only by hand.
  10. Not seen in a browser or on a device by the developer or the tester: items 103–116 and 118.
- December 2, 2026 (1.16.0, §6.17): added items 131–139. Checked in the code:
  1. The arrow follows the router state, not the referrer: the Home's blocking-match path (`openPlayerPage(list)`) and
     the navbar Google sign-in button on the Home also give it; a reload keeps it (history state). After an account
     deletion `backToHome()` reloads the Home (unit-tested only).
  2. The old note 9 of November 30 (844×390 keeps the phone rows with the smaller tablet pills) no longer holds: the
     phone query now follows the tablet one in `preferences.css`, so sideways phones get the phone pills (item 133).
  3. "Change" on the trait card previews the first chosen trait (`selectedEntityForType`), so the left card opens on
     "Remove"; with no trait chosen the left page keeps the story card (its back arrow closes the picker).
  4. The left card's buttons use the test id base `picker-preview` (`picker-preview-select`); the card itself has no
     `data-testid`.
  5. Build of December 2 by the tester: OK, the usual "chunks larger than 500 kB" warning only.

---

# Version Control
- **Document Version**: 1.16.0

  | Version | Description | Date |
  |---------|-------------|------|
  | 1.14.0 | Test list for phone book, pills and preferences | November 25, 2026 |
  | 1.15.0 | Phone tabs on the book, book cover, top landing | November 26, 2026 |
  | 1.16.0 | Start page, phone fade, focus, preferences, picker, all checked | December 2, 2026 |

- **Last Updated**: December 2, 2026 (v1.16.0)
