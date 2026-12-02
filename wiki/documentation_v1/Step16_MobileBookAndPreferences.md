# Step 16 — Mobile book and preferences

## Status

- **State:** closed by the owner (December 2, 2026) — developed and tested
- **Version:** 1.16.0 (parts A and B built in 1.14.0; §6.11–6.15 built November 30, 2026; §6.17 built December 2, 2026)
- **Components:** react-game only
- **Tests:** 198 files, 2388 passed, 0 failed, 3 skipped · build OK · all manual checks done
- **Test list:** [test/Step16_MobileBookAndPreferences.md](./test/Step16_MobileBookAndPreferences.md) (part A in [test/Step15_PlayAndPageTurn.md](./test/Step15_PlayAndPageTurn.md))
- **Doubts:** none open

Roadmap line: *the same book on phones, and the player's own settings* ([Roadmap](./Roadmap.md) step 16).
Prototype: [`website_concepts_v0/v1.13.0/`](./website_concepts_v0/v1.13.0/README.md) (mobile part of `demo.js` / `demo.css`).
Sibling steps: `Step13_BookLayoutWithoutModals.md` (no modals, routes, page scroller, footer),
`Step14_HomeBookAndCardFaces.md` (card faces, animation config, deal, columns parameter),
`Step15_PlayAndPageTurn.md` (play, desktop turn, (i) fade), and step 17 in the roadmap (high contrast, profile reduced motion).

## 1. Scope

Goal: phones get the same book as the desktop, as a **vertical book**. Players get a **preferences card** on the player page. Only react-game changes.

**In**
- Analysis of the mobile vertical book and its layout for every page: game, Home, story set-up, start match, end game, player page, policy chapter.
- The vertical version of step 13's book graphics: a book bound on its left edge.
- The mobile page turn (a single page hinged on its left edge), added to the turn mechanism of step 15.
- Sticky tabs (step 13's home tab pinned at the end of the row while the others scroll sideways) and sticky deck on mobile (step 14's in-page deck; its table pile is hidden on phones), deal on scroll, landscape phone layout.
- The Card special components stay on the phone, with today's picture, text and badge sizes (step 13, 6.3.16).
- Touch guards (`(hover: hover)`, `:active`) and a light vibration on Android when a card is played.
- The preferences module: env defaults, then the player's localStorage choices, then the OS `prefers-reduced-motion`, which always wins.
- The preferences card and the editing card on the player page. The number of card columns can be changed.
- One row in the cookie banner's "strictly necessary" table, plus a sentence in the privacy and cookies policies (EN/IT).
- EN/IT i18n keys and unit tests.
- **Built in 1.16.0, tested by the owner:** one single start-match page: Play opens `/start-match/:id` directly, with the loadout, login, terms and start cards in one list (6.11).
- **Built in 1.16.0, tested by the owner:** phone page fade (6.12), preferences card fixes (6.13), second CardButtons bar on top of right-page big cards on phones (6.14).
- **Built in 1.16.0, tested by the owner:** phone page focus: the left page is hidden while the right page holds a page card with a back or forward arrow (6.15).

**Out**
- Modal removal, routes `/player` and `/story/:storyId`, moving the scroll to the page, the footer, the home tab, the drawn tooltip and the desktop book graphics (step 13).
- Card faces, env parsing of the `VITE_ANIM_*` keys (and their alpha website workflow variables), the desktop deal and table deck pile, the default columns parameter and the Home rendered once on mobile (step 14).
- Play glow and flight, the desktop spine flip, the (i) fade and where previews open on mobile (step 15).
- High contrast and the reduced-motion option in the profile (step 17). Profile sync of the new keys (owner: localStorage only).

**Analysis of the mobile layout.** Today a phone hides `.book-wrapper` and shows a second copy of each page, `.book-mobile-layout` (`GameBookMobile`, `StartBookMobile`, plus inline stacks in `PolicyBook`, `StartMatchFlow` and `EndGameBook`). The same React elements are rendered twice, so every component mounts twice. Today this means two `UserMatchesList` / `MatchLogCard` fetches, and two Turnstile widgets on the start-match page. Options:

| Option | What it is | Verdict |
|---|---|---|
| A. Keep the card stack | No book on phones (today) | Rejected: the owner wants the concept's book |
| B. **One tree, vertical book** | The same `Book`; under `MOBILE_MQ` the left page sits on top and the right page below it, no spine, and the document scrolls | **Chosen**: same as the prototype, removes the double render, and lets steps 14 and 15 animate one copy only |
| C. Two trees, stack styled as a book | Keeps `.book-mobile-layout`, adds book chrome | Keeps the double mount and the "animate the visible copy" problem |
| D. One page at a time | Left or right page, switched with a toggle | Hides the location while the player chooses; not like the concept |

**Development order (owner decision).** The step is built in two parts, in this order within the book chain:
1. Step 13.
2. **Part A of this step, developed early: the one-tree switch** (section 6.3 and its tests in 7.1). Each page is rendered once and the two pages are stacked by CSS under `MOBILE_MQ`; `GameBookMobile`, `StartBookMobile` and the other mobile stacks are deleted.
3. Steps 14 and 15, which then animate one copy only.
4. **Part B, the rest of this step**: sections 6.4–6.10 (pills, deck, mobile turn, touch, preferences, cookie and policy texts).

## 2. Endpoint APIs

None. Java, Python and AWS are untouched, and no OpenAPI file changes. The language row keeps the existing `PATCH /api/auth/me` for Google users (step 7). The new keys never reach the backend.

## 3. DTOs and Domain Models

There is no backend model. Two front-end shapes:

- **Stored preferences**: localStorage key `pathsgames.preferences`, holding one JSON object. Every field is optional, and a missing field means "use the default". Unknown or invalid values are dropped when the object is read.
  `{ v: 1, theme: 'medieval'|'parchment', size: 'small'|'normal'|'large', columns: 'auto'|1|2|3|4, anim: { deal, dealFaceDown, play, turn: boolean, turnMode: 'full'|'simple', speed: 0.25|0.5|1, deck: 'under'|'over' }, vibration: boolean }`
- **Effective settings** (computed, never stored):
  - For each animation flag, the value is `reducedMotion ? false : (pref ?? envDefault)`. Speed, turn mode and deck placement are `pref ?? envDefault`.
  - `vibration` is on only when the pref is not `false` and `navigator.vibrate` exists; reduced motion does not affect it.
  - Theme, size and columns use the pref when set, otherwise `medieval`, `normal` and `auto`. Columns are then clamped to the current layout (6.8).
- Unchanged: `pathsgames.lang` (also stored in the profile for Google users) and `pathsgames.highContrast` (step 17). `devicePreferencesBody()` must not include the new keys.

## 4. Roles and Authentication

Guests and Google users behave the same: the new preferences belong to the device, not to the account. Logout and account deletion keep them, as they keep `pathsgames.lang` today (they hold no personal data). No new auth, roles or rate limits.

## 5. Database Tables

None: no Flyway migration (SQLite, PostgreSQL), no DynamoDB item.

## 6. Components

### 6.1 Java, Python, AWS, react-admin, OpenAPI
No change.

### 6.2 Robot
No change: the suites are API-only (RequestsLibrary, no browser library in `code/tests/robot`), and this step adds no endpoint. Mobile layout and touch are checked by hand (section 7.2).

### 6.3 react-game — vertical book (one tree), part A: developed early, right after step 13
- `components/book/Book.jsx`: remove the `mobile` prop. Under `MOBILE_MQ`:
  - `.book-wrapper` becomes `flex-direction: column; height: auto`, and `.book-spine` is hidden.
  - `.book-page` gets `width: 100%; height: auto; overflow: visible; overflow: clip`. `clip` does not stop `position: sticky`; `visible` is the fallback for old Safari.
  - `.page-inner`, `.book-page-content`, `.config-view-wrap`, `.config-cards-area`, `.selection-scroll`, `.matches-list-wrap` and `.start-match-cards` get `height: auto; overflow: visible`.
  - Left page corners are rounded on top, right page corners at the bottom.
  - **Book graphics, vertical** (step 13's `book.css`, same tokens): the spine, its binding thread and the dark gold headbands run along the left edge (headbands at its top and bottom); the leather cover, gold frame and stitching wrap the whole stack; dark gold corners on the four outer corners; stacked page edges on the right side; paper grain, gutter shading along the left edge, corner flourishes; the ribbon under the bottom edge.
- Delete `GameBookMobile.jsx`, `StartBookMobile.jsx` and the inline `.book-mobile-layout` stacks in `PolicyBook`, `StartMatchFlow`, `EndGameBook` and the player page. In `styles/mobile.css`, rules written for `.book-mobile-layout …` now apply to `.book-wrapper …` under `MOBILE_MQ`. Dead `.book-mobile-*` rules go.
- Home tab: step 13's mobile copy at the top of `.book-stage` goes. Until part B, the right bookmarks row (the home tab only) shows right-aligned above the left page; the left row stays hidden.
- **Card special components stay** (step 13, 6.3.16): no retargeted rule and no deleted mobile stack may hide or drop any of them on the phone (page arrows, badges and overlays, `TipNote`, `extraContent`, `CardButtons` with select, spinner, `actionsList` and locked label, `CardCreditsBar`, "view original" link, `gc-type-badge`, `childrenIntoImage`). Their tests and test ids stay.
- **Sizes stay** (step 13, 6.3.16): the page card picture keeps `height: 33svh` (today's `.book-mobile-layout` rule, retargeted to `.book-wrapper` under `MOBILE_MQ`), never shrunk for the text, with the description flowing below it; the mobile text sizes of `mobile.css` stay (little card titles `1rem`, footer buttons `1.125rem`, `extraContent` `1rem`, stat badges `0.72rem`).
- `hideWhereClass` keeps its contract: `.hide-in-mobile` is hidden under `MOBILE_MQ`, and `.hide-in-book` is hidden under its negation (nested `@media not all and (…)`).
- **Sticky fix**: `html, body { overflow-x: hidden }` and `.game-page-wrap { overflow-x: hidden }` in `mobile.css` become `overflow-x: clip`. `hidden` turns body into a scroll box, and that silently stops every `position: sticky`, the step 13 navbar included. Step 13 ships the fix; part A only checks that it holds in the one tree.
- Previews on mobile follow step 15: the left previews of story set-up, start match and game open in the top card (the left page); the other game (i) previews stay in place with the same fade. With one tree, the start-match page mounts one Turnstile widget instead of two.

| Page | Top (left page) | Below (right page) | Mobile notes |
|---|---|---|---|
| Game `/play/:storyId` | Location picture (33svh) and description, or the (i) / item / map / mission page | Action cards, lists, map node, loading page | Sticky tabs, sticky deck, turn on the left edge, vibration on play |
| Home `/` | Step 14 intro card: picture, title, tutorial button, anti-bot check | All stories, in columns | Step 14 already renders the Home once on mobile; deal on scroll matters most here (long list) |
| Story set-up `/story/:storyId` | Story card or preview, with its back arrow | Loadout (`ConfigView`), `OptionPicker`, single-option detail | The extra `.book-mobile-back` button and the hero-card gold CTA go: the left page carries the back arrow, as on desktop |
| Start match `/start-match/:storyId` | Story card, preview or Google login page | Phase cards, anti-bot, status | One Turnstile instance |
| End game | End card ("Adventure Complete", Close → Home) | Missions grid, or the story card without missions | Changed in 1.16.0 (6.16): the ending opens first; the end card is the left page, so phones stack it on top with no reorder rule |
| Player `/player` | User card: name, avatar, account panel (no language buttons, 6.9) | Anti-bot, then the grid: stats card, **preferences card**, matches; or the missions or the editing card | Section 6.9 |
| Policy chapter (step 13) | Manifesto card | Policy text, roadmap or credits | Tall pages: the visible-slice turn handles them |
| Loading / error (step 13) | Unchanged | `LoadingCard` / `ErrorCard` | Below the left page, reached by the landing rule (6.5) |

### 6.4 react-game — sticky tabs and sticky deck
- Owner note (November 25, 2026): seen in the step 13 test, phones have no bookmarks today. The pills must reuse the existing modules (`BookBookmarks`, same items, icons and badges as desktop: position, information, backpack, map, missions, home tab at the end); to be reviewed in the analysis and tested with the step.
- The bookmarks (`BookBookmarks`, inside `.book-wrapper`) become visible on mobile. They are one sticky row of pills (`position: sticky; top: var(--navbar-h)`, opaque background), with icons and badges, on **one line that scrolls sideways** (`flex-wrap: nowrap; overflow-x: auto`, hidden scrollbar, pills `flex-shrink: 0`). Only the active pill shows its label. On pages without game tabs the row holds the home tab alone; the Home has none.
- The left and right rows merge: `Book` wraps the two `BookBookmarks` in one `.book-bookmarks-row` (`display: contents` on desktop, so today's positions stay; the sticky scrolling row on mobile). The right row holds only step 13's home tab, which **ends the row** (home icon only).
- **Home tab pinned** (owner decision): the right row is `position: sticky; right: 0` inside the scrolling row (row padding compensated), with the row's background and `margin-left: auto`. The other tabs scroll under it, so it stays visible on narrow phones.
- A long press on a pill or on the home tab shows step 13's drawn tooltip and never opens it; a tap opens it (step 13, 6.3.14). The label stays the `aria-label`.
- The sticky pills replace the mobile status card: the code default of `SHOW_MOBILE_CARD_CHARACTERISTICS` in `constants/features.js` becomes `false` (no env file sets it; `VITE_SHOW_MOBILE_CARD_CHARACTERISTICS=true` brings the card back).
- Deck (step 14's page deck, `variant="page"`, hidden on desktop): `position: sticky; bottom: 12px; margin-left: auto` at the end of the right page, `pointer-events: none`. It rides the bottom of the screen while the right page is on screen. Step 14's table pile stays hidden under `MOBILE_MQ` (phones and phones sideways: no room beside the book), so the deal takes the page deck as origin and reads its rectangle at every batch, because it moves while sticky.

### 6.5 react-game — mobile page turn
- New `components/book/mobileTurn.js` (next to `Book.jsx`), plugged in as the mobile strategy of step 15's turn. Step 16 needs two hooks from step 15: one **before the new page commits** (snapshot) and one **after it** (run).
  - `visibleSlice()`: the book's rectangle cut to the viewport, below the sticky navbar and pills.
  - `snapshot(slice)`: `cloneNode(true)` of the book on a `position: fixed` sheet, portaled to `document.body` (away from transformed ancestors). The copy loses `id`, `data-testid`, `data-tip` and `iframe` elements: Turnstile and Google iframes would load again, so they become empty boxes of the same size. It also gets `aria-hidden` and `inert`.
  - Forward: snapshot the old slice, commit the new page, jump the scroll **instantly** under the sheet, then rotate the sheet `0 → −90deg` on its left edge, with shade and cast shadow.
  - Back: keep a still snapshot of the old page, commit, jump, then bring a snapshot of the new slice in from `−90deg → 0`.
- Landing of the jump: the top of the page when the left page changed, otherwise the top of the right page (today the backpack, missions, map node and right-page previews already land there).
- While the sheet turns, scrolling is locked: `overflow: hidden` on the root, plus a transparent fixed blocker with `touch-action: none` for iOS. The input is busy (step 15).
- `turnMode: 'simple'` uses step 15's simple swing on mobile too, with the same jump. With turns off or reduced motion, there is no sheet; the jump is instant (`behavior: 'auto'`, not `smooth`). `scrollBookToTop` / `scrollMobileIntoView` (as updated in step 13) take that behaviour.
- The play flight on mobile (step 15) targets the top of `visibleSlice()`. This step exports the helper.
- jsdom (no `Element.animate`): the commit and the jump run at once, so tests take the plain path.

> **Built in 1.16.0, tested by the owner:** on phones in `full` mode this sheet turn is replaced by a fade of the old slice over the new page, plays that do not move included (6.12).

### 6.6 react-game — deal on scroll, landscape phone
- Deal on scroll: step 14's IntersectionObserver uses the page scroller (root `null`) after step 13, so it already deals cards as they enter the screen. On mobile, this step only checks two things: the deal starts after a turn ends (order 3 → 1), and the threshold is 0.2, as in the prototype.
- Phone sideways (landscape branch of `MOBILE_MQ`): the left page shows picture and description side by side (today's `:has()` rule, retargeted). The picture keeps today's sizes (6.3: `33svh` when alone, the side-by-side rule as today; not the prototype's 120 px), the pills show icons only, and the columns range 2–3 (default 3, as in the prototype).

### 6.7 react-game — touch guards and vibration
- Wrap the lift and zoom hover rules in `@media (hover: hover)`. Affected rules: `.pg-card:hover` and its image/play children, `.choice-card:hover`, `.card-big:hover`, `.config-card-cover:hover`, `.book-bookmark:hover`, `.btn-start-game:hover`, plus step 14's face rules. On touch, a tapped card would otherwise stay lifted. The `gc-type-badge` hover rule is not a lift: it stays unwrapped, so a tap still shows the type.
- Tap feedback: `:active { transform: scale(0.96) }` on `.gc-footer__btn`, `.book-bookmark`, `.lang-btn`, `.btn-start-game`, and `-webkit-tap-highlight-color: transparent` on them.
- New `utils/haptics.js`: `vibratePlay()` calls `navigator.vibrate(15)` when the effective `vibration` is on and the API exists.
  - Errors are swallowed. iOS and browsers without the API are ignored silently.
  - It is called **synchronously in the tap handler** that starts a play (step 15's play start; the user activation is required), on game-board actions only.

### 6.8 react-game — preferences module
- `auth/devicePreferences.js` gains `PREFERENCES_KEY = 'pathsgames.preferences'`, `devicePreferences()` (parse and whitelist, `{}` on any error) and `setDevicePreferences(prefs)` / `clearDevicePreferences()`. Both use try/catch: in private mode the choices last for the page only.
- New `preferences/settings.js` (pure):
  - `effectiveSettings({ prefs, animDefaults, reducedMotion })`, where `animDefaults` is the object exported by step 14's config module.
  - `THEMES = ['medieval', 'parchment']` and `SIZES = ['small', 'normal', 'large']`.
  - `COLUMN_LIMITS` per layout: desktop 2–4, medium 1–3, phone 1–2 (always 1 under 330 px), phone sideways 2–3. A stored value outside the range is clamped to it (e.g. 4 shows 2 on a phone). `auto` = step 14's default (3 desktop, 2 medium and phone, 3 phone sideways).
- New `preferences/PreferencesContext.jsx`, added to `app/providers.jsx`:
  - Holds the stored prefs, `setPreference(path, value)` (writes at once, no Save button) and `reset()` (removes the key; the language stays).
  - Listens to `matchMedia('(prefers-reduced-motion: reduce)')` changes (`addEventListener`, falling back to `addListener`; guarded when `matchMedia` is missing).
  - Listens to the `storage` event, so other open tabs follow.
  - Writes `data-pg-theme`, `data-pg-size`, `data-pg-cols` (absent when `auto`) and `data-pg-reduced` on `<html>`. It writes no inline style, so CSP has nothing to object to.
- `useAnimationSettings()` is the single accessor that steps 14 and 15 read; until part B lands it returns the env defaults (step 14's seven `VITE_ANIM_*` keys, which step 14 also adds to the alpha website workflow). Step 17 adds its profile reduced-motion flag to the same `reducedMotion` input.
- CSS (`styles/preferences.css`, imported by `main.css`):
  - Theme is the palette of the book pages and overrides only the page variables (`--book-page-background*`): `medieval` (today, default) or `parchment` (light pages from the existing `--book-page-background-old`).
  - Size is the text size: `small` / `normal` / `large` set `html { font-size: 87.5% | 100% | 112.5% }` of the browser size. Rem text scales, px card widths do not.
  - Columns set step 14's columns parameter per value, with per-layout caps in media queries. The `!important` column rules in `mobile.css` are already replaced by step 14 (`--cards-cols-wide` / `--cards-cols-narrow`): here only the player's value overrides them.
  - Reduced motion: `@media (prefers-reduced-motion: reduce), html[data-pg-reduced]` turns animations and transitions to 1 ms. If step 14 already ships this guard, it is reused, not duplicated.
- The theme attribute must leave room for step 17's high contrast, which is applied after it and wins.

### 6.9 react-game — preferences card and editing card (player page)
- `features/preferences/PreferencesCard.jsx`: a little `Card` (icon `fas fa-sliders-h`). Its badges summarise the language, theme, size, animations and columns (e.g. `IT`, `Medieval`, `M`, `On ¼×`, `Auto`), and its action is "Change" (`fa-pen`).
  - It sits in the player-page grid right after `UserStatsCard`, so `UserMatchesList` needs an `onOpenPreferences` prop.
  - Like the grid, it appears after the player page's anti-bot check.
- `features/preferences/PreferencesEditor.jsx`: a `Card variant="page"` that replaces the grid on the right page (a forward turn). Its back arrow turns back to the grid. Rows use `.lang-btn` pills as radio groups (`role="radiogroup"`, `aria-checked`, ready for step 17):
  - Language: reuses `UserLanguageSelector`, so Google users get the profile `PATCH` and guests the device. This is now its only place: the buttons leave the user card on the left page (today's `userExtra` in `GuestUserModal`, the player page after step 13).
  - Theme (Medieval / Parchment) and text size (Small / Normal / Large).
  - Columns: Auto, 1, 2, 3, 4; options outside the current layout's range are shown disabled.
  - Animations, one row per env key: Deal, Face-down deal, Play, Page turn (on/off each), Turn style (full / simple), Speed (¼× / ½× / 1×), Deck (under / over the book: step 14's desktop pile, `VITE_ANIM_DECK`; phones have no pile, so there it changes nothing). Under reduced motion these rows are disabled and a note says the device asks for reduced motion.
  - Vibration (on/off, default on, not tied to reduced motion): shown only where `navigator.vibrate` exists.
  - "Back to defaults" button.
- Every change applies live; the left page (user card) stays.

> **Built in 1.16.0, tested by the owner:** the small card shows icon and value only on desktop, the editor loses its intro text, rows and pills are adjusted (6.13).

### 6.10 react-game — cookie banner, policies, i18n
- `consent/cookieConsent.js`: one new "strictly necessary" row in EN and IT:
  - EN: `pathsgames.preferences (browser storage)`, "Remembers your display choices: theme, text size, card columns, animations, vibration", "Persistent (until cleared)".
  - IT: `pathsgames.preferences (memoria del browser)`, with the matching text.
  - `REVISION` stays 2, so the banner does not reappear.
- Policy texts live in `i18n/en.json` and `it.json` (`data/policies.json` only maps section keys):
  - Add one sentence to `modals.privacy.dataBody`: display preferences stay in the browser and are never sent to our servers.
  - Add the key to the browser-storage list in `modals.cookies.necessaryBody`.
  - Set both `updated` lines to the release month. This is not a material change: no re-consent.
- New key `tips.bonuses` (EN and IT): an intro tip shown only on the page variant with `entityType` `bonuses` (the Attributes page): the values that define the chosen character, adding up the character, class, traits and difficulty.
- New `preferences.*` keys in EN and IT: title, change, intro, the row names, the theme, size and speed names, full/simple, on/off, deck under/over, the reduced-motion note, back to defaults and the badge labels. They sit in one top-level namespace so step 17's `react-i18next` move is a rename only.
- **Built in 1.16.0:** `home.heroTitle` in `en.json` is now "Epic Adventures" (was "Epic Adventures Await"; Italian unchanged).
- **Built in 1.16.0:** key `preferences.intro` is removed (EN and IT) and `preferences.deck.over` becomes "Over" / "Sopra" (6.13).

### 6.11 react-game — single start-match page (built in 1.16.0, tested by the owner)
Built in 1.16.0, tested by the owner. No backend, API, OpenAPI or Robot change (Robot suite 23 is API only).

Before 1.16.0 Play went through `/story/:id` (`StartBook`: loadout) → `/start-match/:id` (`StartMatchFlow`: antibot, terms, start) → `/play/:id`. Now: one step, `/start-match/:id`, then `/play/:id`.

**Files:** `features/start-match/StartMatchFlow.jsx` is the whole page (detail load, picker and preview, antibot gate, phases); new `features/start-match/useMatchStart.js` (phases and retry); new `features/start-book/loadoutConfig.js` (loadout rules); `ConfigView.jsx` now renders only the 4 loadout cards. `StartBook.jsx` and `MatchStatus.jsx` are deleted.

**Routes and navigation**
- `StartMatchFlow` owns the detail load, the loadout config, the picker and preview (formerly `StartBook`) and the antibot gate and phases.
- Home Play, `TutorialButton` and the `GamePage` redirect (direct load without `matchUuid`) go to `/start-match/:id`. A direct load works: the page loads the story detail itself and `StartMatchPage` no longer redirects.
- `pages/StoryPage.jsx` is only a redirect from `/story/:id` to `/start-match/:id`; the story from router state is passed on.
- `bookSwap` `ROUTE_BOOKS` ranks: `/start-match` 1, `/play` 2 (both book `story`). `/start-match` → `/play` stays a page turn, not a book change. Back from the game now lands on the Home.
- Removed: `handleStartGame`, `goBackToBook`, `fromStory`, `initialConfig`, `StartBook`, `MatchStatus`.

**Cards (confirm phase), in order**
1. Class, 2. character, 3. trait, 4. difficulty: same Change / (i) behaviour as today's `ConfigView` ("Change" turns forward to `OptionPicker` with the left preview; a single option has only (i)).
5. Player / login: the three current variants (Google user "Logged" with (i) to the player page; guest with Google enabled with a "Login" button; Google disabled, locked guest). "Login" shows on the left page the Google login button (today's login preview, autoStart, privacy OK); on success the page closes and the card becomes "Logged". The unasked guest login page on the left is removed: the left page always shows the story card.
6. Terms: as today (accept toggle, (i) opens the Terms policy book).
7. "Character" stats card: every non-zero character attribute (life, energy, sad, dexterity, intelligence, constitution, weight, exp; `statistics`) as icon and value badges, no label and no trait cost badges (`bonusBadgeListLittleIntoImage`, `BonusBadgeList` little version). The badges are bigger, scoped by class `pg-card--loadout-stats` (`main.css`: font 0.85rem, padding 2px 4px, margin 2px, gap 5px; other badges unchanged). Its (i) is the small icon-only button like the terms card (new `Card` / `CardButtons` prop `previewIconOnly`, default false) and opens the Attributes page (every non-zero attribute and the trait cost). It hosts the Start action.
- Removed cards: story (with Back), gameType, bonuses1.

**Start action (card 7)**
- Antibot checking: hidden (no action, not locked). Antibot in error: locked, label "Locked" (existing i18n key). Terms not accepted: locked, label "Locked" too, tooltip "Accept the terms first". Otherwise: action.

**Antibot**
- Moves from the right footer into the text of the left story card (`afterDescription`, like the Home intro `antibotResult`; `Card.jsx` shows `afterDescription` even with no description, so the antibot always mounts): widget, "verifying", error with retry button, "Success! You are human." (`useAntibotSuccess`).
- The Turnstile widget must stay mounted the whole flow (an unmount stops the auto-refresh and the 300 s token expires before the create POST). The left story card stays mounted and `hidden` under a preview or the login page (as today's `hidden={gate.phase==='ready'}`); page-turn clones already replace iframes with an empty box (`pageTurn.js`).

**Back arrow** on the left story card (`Card` `onClose`, `page-back`, as `GamePage`): picker open → closes the picker; confirm phase → `navigate('/')` (book change to the Home); hidden from the moment Start is pressed (phases and error). The navbar remains to leave.

**After Start**
- The same `DealtList` keeps the 7 cards (same keys, no re-deal), locked with `fas fa-spinner fa-spin` and label "Starting"; on an error they show a lock icon and the label "Locked" (`book.locked`) and stay locked. The 3 phase cards (creating / joining / running) are appended below. The future multiplayer search/create step plugs in here.
- A `useEffect` on the active phase index scrolls the active phase card into view (`scrollIntoView({ block: 'nearest' })`, smooth, `auto` with reduced motion; desktop scrolls `.start-match-cards`, phones the window; skipped while the mobile turn is busy). Needed also because `useDeal` deals a card only when it enters the screen (threshold 0.2, a partly visible card is still dealt).

**Phase error and retry**
- The failed phase card shows ⚠ and "Failed" with a Retry button via `actionsList` (`CardButtons` renders secondary buttons on a locked face; no `Card` change; testId `match-retry`). The error text is shown in the left card text, where the antibot is. `MatchStatus` (right footer error block) is removed.
- Retry resumes from the failed phase (frontend only, `useMatchStart`): keep `match` (created uuid) and `failedPhase`. `ALREADY_JOINED` and `MATCH_NOT_STARTABLE` count as success on any attempt.
  - creating: fresh antibot (a spinner wait shows while it runs), then from scratch.
  - joining: no antibot; `joinMatch(match.uuid)` again, then start; `409 ALREADY_JOINED` counts as success.
  - running: `startMatch` again; `409 MATCH_NOT_STARTABLE` counts as success (already RUNNING).
  - Codes are identical in Java, Python and AWS. Known limit: create succeeded server-side but the answer was lost → retry gets `ACTIVE_MATCH_ALREADY_EXISTS`, message as today.

**Language change:** before Start the story reloads quietly (no loading page, widget kept) and the player's choices are kept; after Start there is no reload and no reset. The loading page shows only on the first load.

CSS: `.start-match-*` in `main.css` / `mobile.css` updated (cards list, left-card antibot text, footer block removed).

**Antibot in view (1.16.0, fourth pass)**
- Retry after a creating failure re-challenges (flow phase `antibot`): the page scrolls smoothly to the antibot note (`scrollIntoView`, `block: 'center'`); when the check passes it scrolls back to the "Creating" card (`block: 'nearest'`). Reduced motion: `auto`; skipped while `mobileTurnBusy`. Before, the scroll effect depended only on the active phase index, which stayed 0.
- `TurnstileWidget` forwards `onBeforeInteractive`; the start page scrolls the note to the centre when Cloudflare asks for a click (also on the first check).
- Before Start, while the antibot is `checking`, all seven cards are locked with a spinner and "Checking" (new i18n key `startMatch.phaseChecking`, EN/IT); Back stays active, Start stays hidden.
- Start with a left preview open (attributes page, Google login page) closes it first; when the antibot turns `checking` or `error`, any open sub-page (preview, picker, single-option detail) closes before paint (`useLayoutEffect`, fade turn). A sub-page opened after a failed check stays until the state changes again.
- Tests: 198 files, 2374 passed, 3 skipped; `StartMatchFlow.jsx` 100% lines / 96.89% branches. Manual checks: test list items 119–123.

### 6.12 react-game — phone page fade (built in 1.16.0, tested by the owner)
Built in 1.16.0, tested by the owner. Changes the 1.15.0 decision "no page turn on phones" ([Step 15](./Step15_PlayAndPageTurn.md) to-do 10). No backend, API, OpenAPI or Robot change. A first 1.16.0 build used a shrink → turn → grow turn; the owner replaced it with the fade below (section 8).
- **Before 1.16.0:** on `MOBILE_MQ` `pickStrategy` (`components/book/pageTurn.js`) always returns `mobile`; `mobileStrategy` (`mobileTurn.js`, `wants: request !== 'fade'`) runs `runShuffle` in both turn modes. Only a book change shrinks (`phoneCover` in `bookSwap.js`: cover −90 → 0, zoom to `SWAP_SMALL` 0.62, slide, grow, open; left-edge hinge `hingePose`). Plays that do not move got direction `fade` (`turnOf`, `useGameplayResults.js`).
- **`runFade`** in `components/book/mobileTurn.js`: in `run()`, `turnMode !== 'simple' || direction === 'fade'` → fade. On phones in `full` mode (the default) every page change (tabs, lists, plays including non-moving ones, route turns, start-match → play) is a fade: the snapshot (the old `visibleSlice`, copied on a sheet on `<body>`, no tabs) stays over the new page; after the commit and the instant jump to the top it fades out (opacity 1 → 0, `timings.fade`), then the copy is removed. The deal starts after the fade (`useBookTurning` waits).
- `simple` mode keeps the 1.15.0 shuffle (`runShuffle`); both modes are selectable in Preferences. `snapshot(bookEl, request)` no longer takes the turn mode and always copies `visibleSlice`.
- **Unchanged:** the phone BOOK CHANGE (`phoneCover`, `SWAP_SMALL` 0.62, `hingePose`, `phaseRun`, `swapSlice`; kept in `mobileTurn.js` and re-exported by `bookSwap.js`, no import cycle).
- **Removed:** `runShrinkTurn`, `shrinkTurn`, `poseTo`, `overlay`, `TURN_EASE`, the CSS `.m-blocker--table` and the `.m-sheet > .flip-shade/.turn-shadow` rule. No new parameter.
- Tests (Vitest, see 7.1): `mobileTurn.test.js` (fade layer added and removed, snapshot always the slice, shuffle in `simple`, flag off and reduced motion → no layers, jsdom path), `BookPages`, `GameBookTurns` (phone cases), `bookSwap`, `RouteBook`, `useGameplayResultsPlay`.
- Risks: reverses the owner-approved 1.15.0 decision; a full-slice copy on `body` may be slow on low-end phones; images in the new page may pop in; old and new slices can differ in height; the fade lasts `--t-fade` 800 / 400 / 200 ms at ¼× / ½× / 1× (`BASE_TIMINGS.fade` 200 in `constants/animations.js`) and locks the input meanwhile.

### 6.13 react-game — preferences card fixes (built in 1.16.0, tested by the owner)
Built in 1.16.0, tested by the owner. Touches 6.9 and 6.10. Code: `features/preferences/PreferencesEditor.jsx`, `i18n/en.json` / `it.json`, `styles/preferences.css`. Breakpoints: phone = `MOBILE_MQ`, tablet 768–1120 px, desktop ≥ 1121 px (`mobileView.js`).
- **Small card (desktop only, ≥ 1121 px):** the badge labels are hidden, icon and value only (the tooltip stays via `title`). Phone and tablet keep the labels. CSS only (`preferences.css`), not unit-tested.
- **Big card (page):**
  - The intro text is removed from `PreferencesEditor.jsx` and the key `preferences.intro` is deleted (EN and IT).
  - `.pref-row__name` colour is the dark gold `var(--color-gold-super-deep)` (#5c3700).
  - `preferences.deck.over` becomes "Over" / "Sopra"; "Under the book" stays.
  - Outside `MOBILE_MQ` the buttons stay on the label's row (`flex-wrap: nowrap`, options `min-width: 0`). Below 1120 px (tablet) the name wraps on two lines in a 7rem column, the pills get smaller padding and font, and the Size row shows S / M / L (existing `sizeShort` keys, done in code; the full name stays as accessible label and tooltip). Desktop keeps the full labels.
- Tests: `PreferencesCards.test.jsx` (intro gone, "Over" pill, short size labels on tablet) and EN/IT key parity.
- Risks accepted: #5c3700 near the spine has about 3.2:1 contrast; "Large" may still overflow on tablets (ellipsis fallback).

### 6.14 react-game — top CardButtons on phone right-page big cards (built in 1.16.0, tested by the owner)
Built in 1.16.0, tested by the owner. No backend change.
- **Before 1.16.0:** `Card.jsx` renders title, stats overlay, image, description, extra and then `CardButtons` once, at the bottom. A Card does not know its page side; `isMobileViewport()` is not reactive. `CardButtons` keeps its own `actionStarted`; test ids `<testId>-info/-select/-action`; `beginPlay` uses `closest('.pg-card, .book-page-content')`.
- **Rule:** only on phones, only big cards (`variant="page"`) on the right page (shown below on phones). A future extension means widening one condition.
- **Pieces:** new `components/book/PageSide.js` (side context), provided by `BookPageLeft` ('left') and `BookPageRight` ('right'); `features/gameplay/js/mobileView.js` adds `useMediaQuery`, `useMobileViewport` (reactive) and `TABLET_MQ`. `Card` renders a second `<CardButtons position="top">` right after the title, class `book-page-buttons book-page-buttons--top`, **only when there is a clickable action** (`hasClickableAction` in `CardButtons`: select, action or secondary buttons). A lock label or an (i)-only bar is not repeated on top.
- **Shared state:** `Card` lifts the in-progress state (`actionStarted`) and shares it with both bars (one spinner, no double API call); `CardButtons` keeps its own state when none is passed.
- **Test ids:** the top bar adds the suffix `-top` (`<testId>-top-action`, `-top-select`, `-top-info`; secondary `<a.testId>-top`). Robot is not affected; `cleanClone` strips ids from the turn copies.
- Tests (see 7.1): `Card` / `CardButtons` (shared state, single call on double tap; top bar only on right page + phone + big card + clickable action, never on the left page, desktop, small cards, lock-only or (i)-only; suffixed ids), `mobileView` hook. The phone-mocked suites were fixed for duplicated button names.
- Risk: touches right-page cards that 6.11 changes.

### 6.15 react-game — phone page focus (1.16.0)
Built in 1.16.0, tested by the owner (analysed and approved by the owner). No backend, API, OpenAPI, DB or Robot change.
- **Goal:** on phones the left page is shown above the right one; when the right page holds a card with a page arrow, the left page is hidden so the player sees only that card.
- **Scope:** phones only (`MOBILE_MQ`); tablets and desktop unaffected. All books: game, start-match, player page, end game, error pages.
- **Flag:** new env key `VITE_PHONE_PAGE_FOCUS`, **active by default**, also when missing (only an explicit false turns it off). Parsed by `readPhonePageFocus(env)` in `constants/features.js` (`parseFlag(value, true)`; `false`, `0`, `off`, `no` turn it off), exported as `PHONE_PAGE_FOCUS`, and added to the react-game `code/frontend/react-game/.env.example`. `Book` also takes a per-book prop `pageFocus` (default `PHONE_PAGE_FOCUS`), like `showBookmarks`. It is not in the player Preferences: no privacy or cookie text change and the `pathsgames.preferences` storage list is untouched.
- **Rule:** when the right page holds a page-variant card (`variant="page"`) with ANY page arrow (back `onClose` or forward `onForward`, e.g. chained news), the left page is hidden. It comes back automatically when no such card remains (back, an action whose answer replaces the card, tab or route change). A tap alone does not reveal it; inner controls (pills, tip, links, (i)) never count.
- **Scroll:** when the left page hides and when it comes back the screen goes to the very top (`scrollBookToTop`; `scrollMobileIntoView` lands at the top while focused).
- **Exception:** on the start-match page, while the antibot is checking or in error, the left story card (Turnstile widget, or error and retry) is never hidden.
- **Built:**
  - `components/book/PageFocus.js` (new): `PageFocusContext` (null outside a Book), `usePageFocus(active)` and `usePageFocusBlock(active)` (both register in a layout effect) and the component `<PageFocusBlock active>`.
  - `Card.jsx`: new prop `pageFocus = true`; registers when `pageFocus && isPage && side === 'right' && (onClose || onForward)` (side from `PageSide`, 6.14).
  - `Book.jsx`: counts focus and block registrations; the provider wraps `BookPages`; `solo = pageFocus && focus > 0 && blocks === 0 && !chapter` sets the class `book-wrapper--solo`; every change of `solo` calls `scrollBookToTop()`. The class is set on every screen size, only the phone CSS uses it.
  - `features/gameplay/js/mobileView.js`: `scrollMobileIntoView` lands at the very top inside `.book-wrapper--solo`.
  - `StartMatchFlow.jsx`: `<PageFocusBlock active={gate.phase !== 'ready'} />` in the left page, so the left page is never hidden while the antibot checks or fails.
  - `styles/mobile.css` (phone media query only): `.book-wrapper--solo > .book-page-left` is absolute, inset 0, `visibility:hidden`, `overflow:hidden`, no pointer events (never `display:none`, iframes keep running); the right page gets 12px rounding and 0.5rem top and bottom borders.
- **Deviations from the analysis (approved):** (1) the react-game `.env.example` got `VITE_PHONE_PAGE_FOCUS=true` with a comment line; (2) `LocationCard.jsx` opts out with `pageFocus={false}`: the map's right page shows the current location card with a forward "enter" arrow, and under the "any arrow" rule it would hide the map on phones.
- Risks: see section 8.

### 6.16 react-game — end-game book: ending first (1.16.0)
Built in 1.16.0, tested by the owner. react-game only; no API, schema, backend, rule or Robot change.
- **Before:** the end game opened on the missions (left: missions card, right: missions grid); the missions card's back arrow turned back to the ending (left: story card, right: end card). No missions: straight to the ending.
- **Now:** the ending opens first: left = end card ("Adventure Complete", "Close" goes Home), right = missions grid. A mission's (i) turns forward to: left = mission card (its back arrow turns back to the ending), right = its steps. A step's (i) still fades its card in on the right in place of the steps; its back arrow fades back to the steps. No missions: the right page shows the story card. The missions card page is gone.
- **Code:** `useEndGamePages` in `features/gameplay/EndGameBook.jsx`; `enter()` (called by `GameBook` at end game) resets to the ending with one forward turn. The wrapper class is `book-wrapper end-game-wrapper` on the ending, plain `book-wrapper` while a mission is open.
- **CSS:** the `styles/mobile.css` rules that moved the end card from right to top on phones are removed: the end card is the left page, so phones stack it on top naturally.
- **Tests:** `EndGameBookMissions.test.jsx` rewritten for the new flow (+3), `EndGameBook.test.jsx` 2 updated, `GameBookTurns.test.jsx` uses `getAllByText('The End')` (the turn renders the end card twice). Vitest 198 files, 2376 passed, 3 skipped; `EndGameBook.jsx` 100% coverage.

### 6.17 react-game — player back arrow, preferences layout, picker preview (1.16.0, December 2, 2026)
Built in 1.16.0, tested by the owner. react-game only; no API, schema, backend or Robot change. Touches 6.9, 6.11 and 6.13.
- **Player page back arrow (`/player`):** `usePlayerPage.openPlayerPage` navigates with router state `{ from: <current pathname> }` (already on `/player`: replace, keeping the state). The hook exposes `fromHome` (pathname `/player` and `state.from === '/'`) and `backToHome()` (`navigate(-1)`; after an account deletion `reloadHome()`). `PlayerPage` passes `onBack={fromHome ? backToHome : undefined}` to `PlayerBook`, which sets it as `onClose` on the user card (left page): a back arrow to the Home only when the page was opened from the Home.
- **Preferences editor (`PreferencesEditor.jsx`, `preferences.css`):**
  - Phones (upright and sideways) use the same one-row grid as desktop and tablet: name column left (6.5rem, 1.05rem), pills right (0.95rem, slightly larger padding than tablet). The old "name above its pills" phone rule is gone; the tablet compact rules now apply up to 1120 px, phones included.
  - The Size row shows S / M / L (IT P / M / G) on phones too (full name stays as label and tooltip).
  - "Language" is a section heading (`h3.pref-section`, key `preferences.rows.language`) with the language buttons centred under it (`.pref-row--centred`); no row name any more. Section headings ("Language", "Animations"): centred, 1.3rem, `--color-gold-super-deep`, gold-dark bottom border, 22 px above every heading but the first.
  - `<hr class="pref-divider">` before "Back to defaults", which is now centred.
- **Start-match picker, left page preview (`StartMatchFlow.jsx`, `OptionPicker.jsx`):** while a picker (class, character, difficulty, traits) is open and the left page previews one of its options (its (i), or the chosen option opened by "Change"), the left card (test id `picker-preview`) shows, computed at every render from the current config (not stored):
  - free, not chosen option: "Select" / "Seleziona". Class, character and difficulty pick it and turn back to the seven cards; traits toggle it and keep picker and left card open;
  - already chosen option: no button, except traits: "Remove" / "Rimuovi";
  - locked option (class restriction or trait cost budget): the lock, full reason as text and tooltip (e.g. "Not allowed: requires class X", "Not allowed: trait cost budget exceeded").
  - On phones the button sits only at the bottom of the card (no top bar on the left page). `OptionPicker` exports `isOptionSelected(type, option, selected)`, `optionLockInfo({type, option, selected, config, story, t})` and `optionLockMessage(lock, t)`, shared by the list and the left card.
- **Trait picker header:** label "Trait costs:" / "Costi dei tratti:" (new key `book.traitCostsLabel`, EN and IT) before the used/max cost badges: one line, centred, no wrap (phones too), dark gold, heading font 1.15rem (`.trait-budget-info`, `.trait-budget-info__label` in `main.css`).
- **Home story card "Replay":** icon `fa-rotate-right` (Font Awesome 6 only, blank on the FA 5.15.4 CDN) replaced by `fa-play`, like "Play" (`StoryCard.jsx`). "Paused" keeps `fa-pause`.
- **Tests:** unit tests added or updated for all of the above (`PlayerPage`, `usePlayerPage`, `PlayerBookFull`, `PreferencesCards`, `OptionPicker`, `StartMatchFlowCoverage`, `StartMatchLoadout`, `StoryCardReplay`, `Navbar`). Vitest 198 files, 2388 passed, 3 skipped.

## 7. Tests

### 7.1 Unit tests (Vitest, coverage > 96% of new code)
- `devicePreferences`:
  - read, write and clear of the new key; broken JSON; unknown values dropped (an `anim.deck` other than `under` / `over` included); storage exceptions.
  - `devicePreferencesBody()` still holds language and high contrast only.
- `settings`: the merge (pref over env, reduced motion wins, deck placement and vibration untouched by it); column limits and clamping per layout, `auto` per layout; theme and size lists and defaults.
- `PreferencesContext`:
  - writes the `<html>` data attributes; updates on reduced-motion change, with both listener APIs and with no `matchMedia`;
  - follows the `storage` event; `reset()`.
- `PreferencesCard` / `PreferencesEditor`:
  - badges, open and back, every row writes;
  - language through `savePreferences` (Google) and `setLang` (guest); the user card no longer shows the language buttons (player-page tests updated);
  - seven animation rows (Deck under / over included) plus vibration; animation rows disabled under reduced motion, vibration not; vibration row hidden without `navigator.vibrate`; column options outside the layout disabled.
- `features.test.js`: the default of `SHOW_MOBILE_CARD_CHARACTERISTICS` is now `false`.
- `haptics`: no API means a no-op; with the API it calls `vibrate(15)` once; the pref set to off; a throwing API.
- `mobileTurn`:
  - `visibleSlice` maths with mocked rectangles; the snapshot strips `id`, `data-testid` and `iframe`;
  - forward and back with a mocked `Element.animate` (layers added and removed, scroll locked and restored); the plain path in jsdom;
  - landing: page top when the left page changed, right page top otherwise; `data-tip` stripped from the snapshot.
- One-tree books (part A, developed with 6.3): tests of `GameBook`, the player page, the story set-up, `StartMatchFlow` (one Turnstile), `EndGameBook` and `PolicyBook` are rewritten without `.book-mobile-layout`. `GameBookMobile.test.jsx`, `StartBookMobile.test.jsx` and `GuestUserModalMobile.test.jsx` are removed or rewritten. `Book.test.jsx`: one home tab (no mobile copy), last of the merged row, both rows inside one `.book-bookmarks-row`. The Card suites (`Card`, `CardVariants`, `CardButtons`, `CardCreditsBar`, `BonusBadgeList`) stay green with every test id.
- **Built in 1.16.0 (6.11-6.14), Vitest:** 196 files, 2334 passed, 0 failed, 3 skipped; build OK. `mobileTurn.js` and `bookSwap.js` at 100% coverage.
  - New suites: `StartMatchLoadout`, `CardTopButtons`, `loadoutConfig`, `useMatchStart`, `AttributesTip`, and the fixture `fixtures/startMatch.js`. `StartBook.test` and `StartBookCoverage.test` are deleted (their cases moved).
  - Updated: `StartMatch*`, `StoryPage`, `routes`, `bookSwap`, `RouteBook`, `HomePage`, `HomeResumeDirect`, `GamePage`, `TutorialButton`, `Navbar*`, `PagesCoverage`, `LoadingCard`, `useAntibot`, `mobileTurn`, `BookPages`, `GameBookTurns`, `DealtList`, `StartMatchFlowCoverage`, `MobileView`, `PreferencesCards`, `Card`, `CardButtons`; EN/IT key parity without `preferences.intro`.
  - Covered (6.11): `/story/:id` redirect and the new Play targets; the 7 cards, Change / (i) / single option, the three login variants, terms toggle; Start hidden, "Locked" on antibot error and without terms; antibot text in the left card, widget kept mounted; Back arrow; "Starting" cards, phase scroll; retry per phase (`ALREADY_JOINED`, `MATCH_NOT_STARTABLE`, `ACTIVE_MATCH_ALREADY_EXISTS`, `match-retry`); quiet reload on a language change before Start, none after.
  - Covered (6.11): Character card badges (all non-zero attributes, no trait cost), icon-only (i), Attributes tip only for `bonuses`; deal clip layer (`DealtList`).
  - Covered (6.12-6.14): phone fade in `full` mode, shuffle in `simple`, plays that do not move on phones; "Over" pill and no intro; top button bar rules (`-top` ids, shared single call, `useMobileViewport`). Desktop-only hidden badge labels (6.13) are CSS only and not unit-tested.
  - No backend, OpenAPI, DB or Robot change; Robot not run. The owner's test list is in `test/Step16_MobileBookAndPreferences.md`.
- **Built (1.16.0, 6.15), Vitest:**
  - New `PageFocus.test.jsx` (18): `usePageFocus` / `usePageFocusBlock` register and unregister; `PageFocusBlock`; flag parsing (missing or empty = active, `false`/`0`/`off`/`no` = off); `Card` registers only for `isPage` + right side + (`onClose` or `onForward`) and `pageFocus`; `Book` `book-wrapper--solo` rules (removed at zero, absent under a policy chapter, while blocked, or with the flag or prop off); `scrollBookToTop` on each change; `scrollMobileIntoView` lands at the top while focused.
  - New `PageFocusBooks.test.jsx` (8, real `Book` + `Card`): game previews, close card, chained forward-only news, map node and map location card excluded, error page, start-match detail blocked while the antibot checks or fails, Turnstile stays mounted, story-not-found error.
  - Full Vitest: 198 files, 2360 passed, 0 failed, 3 skipped; build OK. New code 100% covered (`PageFocus.js`, `Book.jsx`, `mobileView.js`, `LocationCard.jsx`; all new lines in `Card.jsx`, `features.js`, `StartMatchFlow.jsx`). CSS is not unit-tested.
- `cookieConsent.test.js`: the new key in both languages, `REVISION` still 2. `policyPages.test.js` stays green. EN/IT key parity of `preferences.*`.

### 7.2 Robot and manual checks
- Robot: no new suite, no change (API-only).
- Manual check by the owner on Android Chrome and iOS Safari, portrait and landscape:
  - sticky navbar, bookmark pills with the same items, icons and badges as desktop (home tab last, still visible while the row scrolls sideways on a narrow phone) and deck (the in-page one; no table pile, also sideways); the vertical book graphics; a turn on a tall page; deal on scroll;
  - page pictures at `33svh` and card texts as big as today (6.3);
  - on desktop, the Deck row moves step 14's pile under or over the book's cover at once;
  - a long press on a pill and on the home tab shows the tooltip and opens nothing; a tap opens the tab;
  - no stuck hover after a tap; vibration on Android only;
  - preferences survive a reload; reduced motion switched on in the OS.
- **Waiting for owner's test (6.11), manual checks:** Play on the Home opens the single page with the 7 cards; Change / (i) on class, character, trait, difficulty; Login on card 5 shows the Google button on the left and the card becomes "Logged"; Start hidden while the antibot checks, "Locked" without terms (tooltip "Accept the terms first"); the Back arrow goes Home and disappears after Start; after Start the cards show "Starting" and the active phase scrolls into view (desktop and phone); a forced failure shows ⚠ "Failed" with Retry, the seven cards show a lock and "Locked", the error text on the left, and the retry resumes from the failed phase; a language change before Start reloads the story quietly and keeps the choices, after Start nothing resets; direct load of `/start-match/:id` and the old `/story/:id` link work; Start turns the page into the game and Back lands on the Home.
- **Waiting for owner's test (6.12, 6.13, 6.14), manual checks:** on a phone in `full` mode every page change is a fade of the old page over the new one (tabs, lists, a play that moves, Do without movement, Sleep, a choice, item use, start-match → play), with no shrink or turn; a book change still shrinks and slides; `simple` mode still shuffles; reduced motion or turns off show no copies; no slowdown or image pop-in on a low-end phone. Preferences: desktop small card shows icon and value only (tooltip kept), tablet and phone keep labels; the editor has no intro, darker row names, "Over" pill, buttons on the label's row on desktop and tablet, S / M / L on tablet. Phone right-page big cards show a second button bar under the title only with a clickable action, one spinner and one API call on double tap, none on the left page, desktop, small cards or lock-only / (i)-only cards.
- **Waiting for owner's test (1.16.0 refinements), manual checks:** (6.11) the Character card shows every non-zero attribute without trait cost badges, with bigger badges and a small icon-only (i); its Attributes page opens with the tip text and no other page shows that tip. (Deal) on desktop and tablet a card half hidden at the list edge flies under the book and the table and is never seen whole over the book; phones deal inside the page as before. (Width) on a desktop ≥ 1121 px the book is wider (up to 1360px); tablets and phones unchanged; between about 1121 and 1700 px the table piles sit partly under the cover (accepted).
- **Waiting for owner's test (1.16.0, 6.15), manual checks on phones (390 px, 320 px, landscape):** open a card with a back arrow (event, news, item, character) and the left page disappears with the screen at the top; a forward arrow (chained news) keeps it hidden until the last back; it returns, screen at the top, after back, after an action that replaces the card, and after a tab or route change; a tap alone and the pills, tip, links and (i) do not bring it back; start-match: the Turnstile card and the error with retry stay visible while the antibot checks or fails; player page, end game and error pages behave the same; the right page has full rounding and no gap; with `VITE_PHONE_PAGE_FOCUS=false` nothing hides; the map's location card with the "enter" arrow does not hide the map; tablet and desktop unchanged; iframes on the hidden page keep running.
- **Waiting for owner's test (1.16.0, antibot in view), manual checks on phones:** Retry on a failed Creating card scrolls up to the antibot and back to Creating once it passes; an interactive Cloudflare challenge scrolls to the widget; the seven cards show "Checking" and no buttons during the first check; Start with the attributes page or the Google login page open closes it and shows the story card; an expired token or widget error closes any open picker or preview (test list items 119–123).

## 8. Doubts

No open doubts. **Part 6.11 (single start-match page, 1.16.0):** all doubts answered by the owner: one page `/start-match/:id` with `/story/:id` kept as a redirect; 7 cards (story, gameType and bonuses1 removed; stats card with unlabeled badges hosts Start); Start hidden while the antibot checks, locked on error or without terms; antibot inside the left card text with the widget always mounted; login only on demand on the left page; Back arrow Home, hidden after Start; cards stay locked with spinner after Start and the phases are appended with auto-scroll; Retry on the failed phase card with error text on the left, resuming from the failed phase (`ALREADY_JOINED` / `MATCH_NOT_STARTABLE` = success); no reload on language change; `/start-match` → `/play` stays a page turn. The owner accepted all seven recommendations (development order, status card, landing, theme and size, animation rows, columns, language buttons); they are recorded in sections 1, 3 and 6. Built in 1.14.0, tested by the owner: part A with step 15, part B after it; phone scroll jumps use `behavior: 'instant'` (the page-wide smooth scroll made the turn land wrongly); the language buttons are only in the Preferences editor, and `SHOW_MOBILE_CARD_CHARACTERISTICS` defaults to false. Later decisions (home tab pinned at the end of the row, long-press tooltip on the pills, vertical book graphics, card components and sizes kept, no table pile on phones, Deck row) are in 3, 6.3, 6.4 and 6.9.

**Parts 6.12, 6.13, 6.14 (1.16.0):** all doubts answered by the owner: (A1) two turn modes on phones, `full` = page change, `simple` = today's shuffle; (A2) plays that do not move change the page on phones too, desktop keeps the fade; (A3) no new parameter; (B4) tablet shortening as in 6.13 (two-line names, smaller pills, S / M / L), desktop keeps full labels; (C5) the top bar appears only with a clickable action.
- Answered: (6) in `simple` mode phones keep the shuffle, so plays still show only a fade there (the light mode); `full` stays the default (`VITE_ANIM_TURN_MODE=full`, `parseTurnMode`).
- Decided by the owner after the first 1.16.0 build (6.12): the shrink → turn → grow turn is replaced by a fade of the old page over the new one on phones in `full` mode; the book change is unchanged. Also decided: the Character card shows all non-zero attributes without trait cost, with bigger badges and an icon-only (i) (6.11); the Attributes page has the `tips.bonuses` tip (6.10); a deal flight from the table pile is clipped to the list's visible window and passes under the book (`.deal-clip`, `useDeal.js`; threshold stays 0.2); the desktop book max width grows from 1080px to 1360px from 1121 px (`book.css`).
- Answered: (7) development order in one step 16 pass: 6.11 single start-match page, then 6.12, 6.13, 6.14, with all tests fixed together at the end.
- Decided by the owner after development (6.11): (a) after a phase error the seven cards show a lock and the label "Locked" (`book.locked`); (b) with the terms not accepted, Start shows "Locked" too, with the tooltip "Accept the terms first"; (c) a language change before Start reloads the story quietly (no loading page, widget kept) and keeps the player's choices, after Start there is no reload.

**Part 6.15 (phone page focus, 1.16.0):** analysed and approved by the owner; built, tested by the owner.
- Decided: phones only; flag `VITE_PHONE_PAGE_FOCUS` active by default and by omission, not a player preference (no privacy or cookie text change); any page arrow (back or forward) on a right-page page card hides the left page; it returns when none remains; a tap alone never reveals it; inner controls never count; the screen goes to the top on hide and on return; all books, except the start-match left story card while the antibot checks or fails; the left page stays mounted (`visibility:hidden`); no backend, OpenAPI, DB or Robot change.
- Accepted risks: the left page disappears without animation and the screen jumps to the top; context is lost (the event card is hidden during option previews; the new location is hidden under news until the last back); CSS is checked only by hand on phones (390 / 320 px, landscape).
- Decided during development: `LocationCard` opts out of page focus (`pageFocus={false}`). The map's right page shows the current location card with a forward "enter" arrow; under the "any arrow" rule the map (left page) would be hidden on phones. The map node card (selected node) was already excluded.

> Owner's decision, November 26, 2026 (1.15.0): the phone sticky pills row (6.4) became icon-only tabs on the book's top edge, with the home tab under its bottom-right corner and `--book-pills-h` removed ([Step 15](./Step15_PlayAndPageTurn.md) section 9 point 3); the preferences editor has a new "Book cover" row (`anim.cover`, env `VITE_ANIM_COVER`).

# Version Control
- **Document Version**: 1.16.0

  | Version | Description | Date |
  |---------|-------------|------|
  | 1.13.0 | Phone book, preferences, deck setting and bookmark note | November 24, 2026 |
  | 1.14.0 | Developed; waiting for owner's test | November 25, 2026 |
  | 1.15.0 | Phone tabs on book edges; book cover preference | November 26, 2026 |
  | 1.16.0 | Start page, phone fades, preferences, page focus, step closed | December 2, 2026 |

- **Last Updated**: December 2, 2026 (v1.16.0)


# &lt; Paths Games /&gt;
All source code and informations in this repository are the result of careful and patient development work by developer team, who has made every effort to verify their correctness to the greatest extent possible. If part of the code or any content has been taken from external sources, the original provenance is always cited, in respect of transparency and intellectual property.

Some content and portions of code in this repository were also produced with the support of artificial intelligence tools, whose contribution helped enrich and accelerate the creation of the material. Every piece of information and code fragment has nevertheless been carefully checked and validated with the goal of ensuring the highest quality and reliability of the provided content.

For all details, in-depth information, or requests for clarification, please visit [Paths.Games](https://paths.games/) website



## License
Made with ❤️ by <a href="https://github.com/gamespaths/pathsgames">paths.games dev team</a>
&bull; 
Public projects 
<a href="https://www.gnu.org/licenses/gpl-3.0"  valign="middle"> <img src="https://img.shields.io/badge/License-GPL%20v3-blue?style=plastic" alt="GPL v3" valign="middle" /></a>
*Free Software!*


The software is distributed under the terms of the GNU General Public License v3.0. Use, modification, and redistribution are permitted, provided that any copy or derivative work is released under the same license. The content is provided "as is", without any warranty, express or implied.


Narrative Content & Assets: The story, dialogues, characters, sounds, musics, paint, all artist contents and world-building (located on /data folder) are NOT open source. They are licensed under Creative Commons Attribution-NonCommercial-NoDerivatives 4.0 (CC BY-NC-ND 4.0).


(ITA) Il software è distribuito secondo i termini della GNU General Public License v3.0. L'uso, la modifica e la ridistribuzione sono consentiti, a condizione che ogni copia o lavoro derivato sia rilasciato con la stessa licenza. Il contenuto è fornito "così com'è", senza alcuna garanzia, esplicita o implicita.
