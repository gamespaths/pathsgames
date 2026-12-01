# Paths Games - Frontend React - Game

# Version Control
- Starting from 0.18.0 version

## Tech Stack (v0.18.0) 
- **React** 18.3.1 + **Vite** 5.3.1
- **React Router** 6.23.1
- **Axios** 1.7.2
- **Tailwind CSS** 3.4.4 (primary utility layer)
- **Bootstrap 5** via CDN only — modals + grid
- **Font Awesome 5** via CDN
- **Google Fonts**: Cinzel Decorative, Cinzel, Crimson Text
- Dev port: **5174** (react-admin runs on 5173)
- API proxy: `/api` → `http://localhost:8042`

## Commands
```bash
npm install
npm run dev      # http://localhost:5174
npm run build    # postbuild also writes dist/privacy.html, terms.html, cookies.html
npm run preview
```

## Environment Variables
```bash
cp .env.example .env
# Edit VITE_GTM_ID and VITE_API_URL
```
| Variable | Default | Description |
|---|---|---|
| `VITE_GTM_ID` | `GTM-xxxx` | Google Tag Manager ID |
| `VITE_API_URL` | (empty, uses vite proxy) | Backend base URL |
| `VITE_MATCH_START_DELAY` | `20` | Seconds to wait before/after calling `POST /api/matches` on the StartMatchPage |
| `VITE_ANIM_DEAL` | `true` | Cards are dealt from the deck when they enter the screen |
| `VITE_ANIM_DEAL_FACEDOWN` | `true` | Dealt cards fly face-down and flip on landing (`false` = flat deal) |
| `VITE_ANIM_PLAY` | `true` | Play effect: the card lifts, the others fall, a copy flies into the story |
| `VITE_ANIM_TURN` | `true` | Page turn between spreads (desktop book and phone) |
| `VITE_ANIM_TURN_MODE` | `full` | `full` or `simple` (anything else = `full`) |
| `VITE_ANIM_SPEED` | `0.25` | Speed factor, clamped to 0.1-4 (invalid = `0.25`) |
| `VITE_ANIM_DECK` | `under` | Desktop deck pile beside the book: `under` or `over` the book edge |
| `VITE_ANIM_COVER` | `true` | Book cover animation when the book changes between routes (desktop fold/slide/open, phone cover) |
| `VITE_ANIM_COVER_MAX_S` | `10` | Longest cover animation in seconds, `0` = no limit (env only, no preference row) |
| `VITE_SHOW_MOBILE_CARD_CHARACTERISTICS` | `false` | Show the game-status card on phones (the icon tabs already say it) |
| `VITE_PHONE_PAGE_FOCUS` | `true` (also when missing) | Phones: hide the left page while the right page holds a page card with a back or forward arrow (`false`/`0`/`off`/`no` = off; not a player preference) |

The OS "reduced motion" setting turns every animation flag off whatever the env says (`VITE_ANIM_DECK` is a placement and stays). The player can override these defaults on this device (see **Preferences** below). Settings are read through `useAnimationSettings()` (`src/context/AnimationContext.jsx`, config in `src/constants/animations.js`; timings written as `--t-*` CSS variables on `<html>`). The same nine keys are required in the alpha deploy ([`code/scripts/alpha/README.md`](../../scripts/alpha/README.md)).

## Project Structure
```
src/
├── i18n/           # Language context (IT default, EN) + en.json / it.json
├── api/            # Axios client targeting the configured backend
│   ├── client.js   # Base Axios instance + fetchJson() helper
│   ├── stories.js  # getStories(), getStory(id)
│   ├── game.js     # getLocations(storyId), getActions(locationId)
│   ├── auth.js     # createGuestSession(), resumeGuestSession() — withCredentials:true
│   └── matches.js  # createMatch(), listMatches(), getMatchInfo()
├── consent/        # Cookie-consent layer (vanilla-cookieconsent v3.1.0 + GTM)
│   ├── gtm.js                # loadGtm(gtmId) — loads GTM container
│   ├── cookieConsent.js      # initCookieConsent(lang), openCookiePreferences(), setConsentLanguage(lang)
│   └── cookieconsent-theme.css  # Maps --cc-* tokens to site design variables (dark bg + gold)
├── constants/
│   └── animations.js   # (v1.14.0) readAnimationEnv, resolveAnimations, applyAnimationTimings for the nine VITE_ANIM_* keys (v1.15.0: cover keys, timings `slide`, `close`, `zoom` 320, `gather` 420, `gatherStep` 60)
├── preferences/        # (v1.14.0, step 16) settings.js (whitelist, defaults, column limits per layout, effective settings), PreferencesContext.jsx (`usePreferences()`, writes `pathsgames.preferences`)
├── hooks/
│   ├── useDeal.js      # (v1.14.0) deal-in-sequence hook for card grids
│   ├── useBookTurn.js  # (v1.14.0, step 15) page key + turn direction for books whose pages live in useState
│   └── useAntibot.js   # (v1.15.0) anti-bot check hook; `useAntibotSuccess` + `ANTIBOT_SUCCESS_MS` for the success line
├── context/
│   ├── AnimationContext.jsx  # (v1.14.0) AnimationProvider + useAnimationSettings(); follows prefers-reduced-motion
│   ├── HomeButtonContext.jsx  # home tab handler (in a match the home tab and the brand open the close card)
│   └── GuestUserContext.jsx  # GuestUserProvider + useGuestUser() hook; identity in React state; stores accessToken for match API calls
├── data/           # images.json (Unsplash credits) — static UI asset registry
├── styles/         # animations.css (v1.14.0: deal, d20 pulse, deck, play, turn, reduced motion) + preferences.css (themes, text size, preferences card) + variables.css (CSS tokens, `--cards-cols` card columns: 3 desktop, 2 under 1120px, 1 under 331px) + main.css (global + component styles) + book.css (desktop book graphics: leather cover, gold corners, ribbon)
├── utils/
│   ├── haptics.js      # (v1.14.0, step 16) vibratePlay(enabled), canVibrate(): 15 ms vibration on a play (Android only)
│   ├── bonusStats.js   # STAT_FIELDS map, STAT_CATEGORY map, STAT_CATEGORY_ORDER, getNonZeroStats(entity, entityType), aggregateBonusTotals(pairs)
│   ├── mapGraph.js     # (v0.28.5) buildMapGraph(info, matchLocations), edgeVisibility(edge, isVisited) — pure graph layout for the interactive world map
│   └── gameResults.js  # (v0.35.5) grantedItemUuids, itemRowForUuid, itemCardForUuid, lastEffectCard — re-exported from GameBook.jsx for the existing test suites
├── components/
│   ├── layout/     # Navbar (sticky, home tab), Footer (env/server badges + policy links), ErrorCard (right page of the book),  GameCard, GameCardCreditsBar (credits row), GameCardInfoButton (legacy, no longer used by GameCard), Card.jsx (onForward prop, v0.28.5; front and back faces and `titleTag`, v1.14.0), CardBack.jsx (d20 back face, v1.14.0), DealtList.jsx (card grid that deals its children, 16 grids, v1.14.0), FadeIn.jsx (fade for pages that do not turn, step 15), LoadingCard.jsx, Map.jsx (MapPage — interactive world map, v0.28.5)
│   ├── modals/     # no app modal left (CardPreviewModal deleted, v1.14.0); the cookie banner is the only modal (vanilla-cookieconsent)
│   ├── ui/         # TooltipLayer (drawn tooltip for every `[data-tip]`; left tooltips for the side tabs, v1.15.0), AntibotSuccess (shared success line of Home and start match, v1.15.0), BonusBadgeList, TipNote, SafeHtml, TurnstileWidget
│   ├── common/     # BonusBadgeList (shared pill-badge row component)
│   ├── book/       # RouteBook (v1.15.0: wraps `<Routes>`, swaps the book when the book changes between routes; desktop fold/slide/open, phone cover, simple mode; navigation waits during animations, latest route wins), bookSwap.js (swap animations and the first-load opening, replaces the CSS `bookOpen`; v1.15.0 `SWAP_SMALL` 0.62 and a `zoom` phase: the closed book is smaller while it slides), Book, BookBookmarks (side tabs, v1.15.0), BookPageLeft, BookPageRight, Deck (table pile of card backs beside the book, `VITE_ANIM_DECK`, v1.14.0), BookPages (v1.14.0, step 15: spine, two pages and the turn layer; takes `pageKey`/`direction`), pageTurn.js (turn strategies full / simple / fade, `canAnimate`, `cleanClone`), mobileTurn.js (phone page change, step 16; v1.15.0 `runShuffle`: the small cards spin and shrink into the page deck, exports `deckGoal`, `leavingCards`, `fadingParts`, `pageParts`, `GATHER_MAX_STAGGER`), PlayedPile (v1.15.0: face-up pile of played cards above the deck, titled cards, Book prop `playedPile`), PolicyChapter (`usePolicyChapter`: policy book as a chapter of the current book)
│   └── CookieConsentManager.jsx  # Headless component; mounts consent banner once, syncs language; placed in App.jsx
├── features/
│   ├── home/       # StoryCard (Netflix card), StoryCatalog (one list of all stories with category badges, v1.14.0)
│   ├── start-book/ # ConfigView (the 4 loadout cards), loadoutConfig.js (loadout rules), OptionPicker, startBookOptions.js
│   ├── guest-user/ # PlayerBook (player page body), usePlayerPage.js, UserAccountPanel, UserLanguageSelector, GoogleSignInButton, GuestUserContext
│   ├── preferences/ # (v1.14.0, step 16) PreferencesCard (small card after the statistics card), PreferencesEditor (right-page card: language, theme, text size, columns, animations, vibration, reset)
│   └── gameplay/   # GameBook (composition only, ~170 lines, v0.35.5), EndGameBook, ClockWidget
│       ├── PageLeft.jsx       # left page: choice-event > edge state (coma/sadness) > backpack > map > left preview > current location > story card
│       ├── PageRight.jsx      # right page: preview > choice-event > wake-up list > selected map node > backpack > stats list > PageRightMain; RightPreview switches on `kind`
│       ├── PageRightMain.jsx  # the board: stat cards, ComaCard, GoToSleepCard, one MovementCard per neighbor, one ActionCard/EndGameCard per action
│       ├── PageRightInfo.jsx  # the (i) view: weather, sleep, map, backpack, PlayerCards
│       ├── cards/             # ActionCard, ChoiceCard, ComaCard, SadnessCard, WeatherCard, ItemCard(s), MovementCard, PlayerCards, GoToSleepCard, LocationCard, PlayerStats, MapCard, AutomaticEvents, PendingChoicesList, InformationCard, EndGameCard, CloseGameCard
│       ├── play/PlayContext.jsx  # (v1.14.0, step 15) play state: lift, fall, flying clone on `body > .flying-card`; whole card from a reading page
│       └── js/                 # bookTurns.js (v1.14.0: the turn each view action asks for), useMatchChrome (clock+weather+locations/costs), useBookView (view-state reducer), useGameplayResults (reload + API narration), bookmarks.js, boardProps.js, mobileView.js
└── pages/
    ├── HomePage.jsx        # /
    ├── PlayerPage.jsx      # /player
    ├── StoryPage.jsx       # /story/:storyId (redirect to /start-match/:storyId)
    ├── StartMatchPage.jsx  # /start-match/:storyId
    └── GamePage.jsx        # /play/:storyId
```

## Pages & Features
**Routes (v1.13.0, step 13, no modals)**: `/` Home, `/player`, `/story/:storyId` (redirect to `/start-match/:storyId`), `/start-match/:storyId` (single set-up and start page, direct load works), `/play/:storyId` (direct load resumes the running match, otherwise redirects to `/start-match/:storyId`), `*` back to `/` keeping `?policy=`. A route change scrolls to top. Every page keeps its own book; the only modal left is the cookie banner. The Navbar is sticky (`--navbar-h`) with a home tab (house icon, tooltip `backHome`, no close X). The Footer has two centred rows: env badge, server badge/select (online/offline/detecting) and "PATHS GAMES vX"; then Privacy / Terms / Cookies / Credits. Tooltips are drawn by `TooltipLayer` from `data-tip` (hover, focus, Escape; touch long press 0.5 s).
1. **Home** (`/`) — Netflix-style story catalog grouped by category. Click story → `/start-match/:storyId`.
2. **Story set-up** (now inside the Start Match page, v1.16.0; `/story/:storyId` only redirects; the loadout was the `StartBook` page before) — one book tree on every screen (phones get the vertical book, step 16). Configure character, class, trait, difficulty. Config grid uses 2-column big cards (`card-big-list`). The left page always renders `<BookPageContent>` (chapter title + image + scrollable description + optional stats panel + footer). Card preview via magnifier button (`fa-search-plus`) opens an overlay on top of the left page, also using `<BookPageContent>`. The `description` field in `BookPageContent` is rendered via `dangerouslySetInnerHTML`, so HTML markup in i18n strings (e.g. `<br />` line breaks in `guestDesc`) is interpreted rather than escaped. When a preview is active, `BookPageContent` receives `entity` + `entityType` props and renders a **bonus-stats panel** (`.book-page-stats`) **inline inside the description area** (`.book-page-desc`), after the gold `border-top` separator. The panel is rendered by the shared `BonusBadgeList` component (props: `items: [{ key, label, value }]`, optional `className`). Each pill (`<span class="badge bonus-badge">`) shows `.bonus-badge__label` + `.bonus-badge__value` at `1.3rem` to match description text; the value uses gold text-shadow with no background; zero/null/undefined values are hidden. Stat fields per type are defined in `src/utils/bonusStats.js` (`STAT_FIELDS` map). `title` and `description` fall back to `entity.name` / `entity.description` when no card is attached. Locked: game type (Single) + login (Guest). Accept terms → Start Game. Below the footer, `ConfigView` renders `<BonusBadgeList className="config-total-bonus" ...>` with one pill per stat category, each showing the sum of contributions from all four selected entities. Eight categories are defined: `life`, `energy`, `sad`, `dexterity`, `intelligence`, `constitution`, `weight`, `exp`. Only categories with a non-zero total are shown. Category totals are computed by `aggregateBonusTotals(pairs)` in `bonusStats.js` using the `STAT_CATEGORY` bucket map. The seven trait stat-delta fields (`life`, `energy`, `sad`, `dexterity`, `intelligence`, `constitution`, `weight`) are included in the map and contribute to category totals (v0.19.6); fields intentionally excluded from totals — e.g. `costPositive`/`costNegative` on traits, `minCharacter`/`maxCharacter` on difficulty — remain outside the map. Labels resolve via `book.stats.totals.<category>` i18n keys (English: Life / Energy / Sadness / Dexterity / Intelligence / Constitution / Weight / XP; Italian: Vita / Energia / Tristezza / Destrezza / Intelligenza / Costituzione / Peso / EXP).
3. **Start Match** (`/start-match/:storyId`, v1.16.0) — one page for set-up and start (`StartMatchFlow` + `useMatchStart`); a direct load fetches the story itself, router state is optional. Left page: story card with the antibot widget, back arrow (Home), reload on a language change before Start. Right page: seven cards (class, character, trait, difficulty with `ConfigView`, login, terms, "Character" stats card hosting Start, with every non-zero character attribute as badges (no trait cost badges, bigger via `pg-card--loadout-stats`) and an icon-only (i) (`previewIconOnly` on `Card`/`CardButtons`); "Locked" when the antibot failed or terms are not accepted). After Start the cards stay locked ("Starting") and three phase cards are appended (creating `POST /api/matches`, joining, running); a failed phase shows Retry that resumes from that phase (`ALREADY_JOINED` / `MATCH_NOT_STARTABLE` count as success). The JWT bearer token is read from `GuestUserContext.accessToken`.
4. **Game** (`/play/:storyId`) — book layout, composed by `GameBook.jsx` (v0.35.5: pure composition, ~170 lines) out of `PageLeft`/`PageRight`/`PageRightMain`/`PageRightInfo` and three hooks (`useMatchChrome` for clock/weather/locations, `useBookView` for the view-state reducer, `useGameplayResults` for reload + API narration). `PageLeft` picks, in priority order, an open choice-event, an edge state (coma/sadness), the backpack, the map, a left-side preview, the current location card, or the story card. `PageRight` picks a preview, an open choice-event, the wake-up (counter-zero) list, a selected map node, the backpack, the stats list, or `PageRightMain` (the board: stat cards, `ComaCard`, `GoToSleepCard`, one `MovementCard` per neighbor, one `ActionCard`/`EndGameCard` per action). Card previews go through a single `onPreview({ card, type, lockedReason, stats, modal, props, side })` object call (gameplay-only; unrelated to the 4-argument `onPreview` used by `start-book`/`start-match`/`MatchCard`/`PlayerBook`) — a null `card` closes whatever preview is open. Click a small card → its reading page on the right (the (i) view on phones is a page, not a modal); the play button runs the action. Navbar + Footer always present. **Interactive world map** (v0.28.5): opened from the `MapCard` in the stats card list, renders `MapPage` (`components/layout/Map.jsx`) as the left page — a pan/zoom SVG graph (built by `utils/mapGraph.js` from `GET /api/match/{uuid}/locations` + match-info) with location-photo nodes, a fog-of-war "?" for unvisited locations, a "you are here" marker, and gold two-way/one-way/exit arrows. The right page shows the selected node's `LocationCard`; a new forward arrow (`onForward` on `Card.jsx`, `onEnterLocation` on `LocationCard.jsx`) returns to normal gameplay when the selected node is the character's current location. Available on desktop and mobile. The "go to sleep" shortcut on the stat card (`GoToSleepCard`, `autoPreview` prop) opens its own reading page directly instead of a `document.querySelector` click on the Sleep button — the old lookup keyed off the English aria-label and silently no-op'd under Italian.
4. **i18n** — IT / EN, switched in the Preferences editor of the player page (`UserLanguageSelector`; no switch on the Navbar or the user card). The selected language is persisted to `localStorage` under the key `pathsgames.lang` by `src/i18n/context.jsx` (`LanguageProvider`). On mount the initial language is resolved in order: (1) user's saved choice in `localStorage['pathsgames.lang']`; (2) browser language via `navigator.language` (e.g. `it-IT` → `it`), only if supported (`en`/`it`); (3) fallback `'en'`. An explicit user choice always wins over the browser language. All labels are in `src/i18n/en.json` + `it.json`. The `book.stats.*` namespace holds labels for every bonus/stat field shown in the preview panel (`lifeMax`, `energyMax`, `sadMax`, `dexterityStart`/`Base`, `intelligenceStart`/`Base`, `constitutionStart`/`Base`, `weightMax`, `costPositive`, `costNegative`, `expCost`, `maxWeight`, `minCharacter`, `maxCharacter`, `costHelpComa`, `expCostBase`, `maxStatValue`, `numberMaxFreeAction`, and the seven trait stat-delta keys `life`, `energy`, `sad`, `dexterity`, `intelligence`, `constitution`, `weight` added v0.19.6) plus `book.stats.title` ("Bonuses"). The sub-object `book.stats.totals` holds short labels for the eight ConfigView category pills: `life`, `energy`, `sad`, `dexterity`, `intelligence`, `constitution`, `weight`, `exp`. The `card.*` namespace holds labels used by `GameCard`: `card.info` ("Info" / "Info") for the circular info button and `card.viewOriginal` ("View original" / "Vedi originale") for the detail modal link. The `modals.guestUser.*` namespace (added v0.19.8) holds `title`, `anonymous`, `uuidLabel`, and `body` (HTML) for the `PlayerBook`. The `startMatch.*` namespace (added v0.19.10) holds labels for the StartMatchPage countdown and status messages; also added missing Italian `book.singleDesc` / `book.guestDesc` keys.
5. **Google login** (V1.2.0) — GIS popup button in the user book (`PlayerBook`), script loaded only on click, hidden when `google-enabled` is false in `GET /api/echo/status`; picture and `displayName` in the Navbar; token refresh coordinated across tabs (`navigator.locks` / `BroadcastChannel`), on 401 refresh then guest resume; `SESSION_REVOKED` shows "session closed from another device"; EN/IT messages for the Google error codes; "Cancelled" label for `CANCELLED` matches. `postbuild` writes static `privacy.html`, `terms.html`, `cookies.html` from the i18n texts. See `wiki/documentation_v1/Step04_GoogleSsoReactGameLogin.md`.
5b. **Profile and multi-device** (V1.7.0) — `UserStatsCard` (first card of the match list: name and 4 statistics; the profile page was removed in 1.8.0) and `LogoutMenu` in `UserAccountPanel` (log out of this device / all devices, account deletion); the profile language overrides the device language for Google users; guests keep preferences in localStorage (`pathsgames.lang`, `pathsgames.highContrast`, `pathsgames.preferences`; the high-contrast toggle is hidden). Each write sends `If-Match` (`api/matchVersion.js`); on 409 `STALE_MATCH` the match is refetched and a "Refreshing" card-page explains it; `useMatchRefetchOnReturn` refetches on page return (parameters from `GET /api/echo/status`). `GET /api/matches` is read as an envelope (match list: cancelled and banned matches always listed, no last-played line). `pathsgames.knownAccount` flag (the home button that used it was removed in 1.8.0; TO DO in 1.9.0: remove the flag, its cookie-table rows and policy texts), `SESSION_LIMIT` alert, page-return banner; cookie and privacy texts list the new keys.
6. **API** — All data comes from the configured backend server (selectable in the Footer). There is no offline/mock fallback; a request error surfaces to the caller.
6. **Policy chapter** — Privacy, Terms, Cookies, Roadmap open from Footer links as a chapter inside the current book (`PolicyChapter`, also during a match; `?policy=` deep link on any route). Copyright (i) on every big card.
7. **Guest identity** — `GuestUserProvider` (v0.19.8) wraps the entire app and manages guest session state. Identity lives in React state only — no frontend cookie is written. On mount it tries `POST /api/auth/guest/resume` first (the browser sends the backend HttpOnly cookie `pathsgames.guestcookie` automatically via `withCredentials: true`); on 401/error it falls back to `POST /api/auth/guest` to mint a new guest. The Navbar user-icon button displays the cached `username` and opens the player page `/player`. `PlayerBook` renders a `BookPageContent` card showing the username as title and the session UUID under a divider. Backend HttpOnly session cookies (`pathsgames.guestcookie` 30 days, `pathsgames.refreshToken` 7 days) are set by the server and are consent-exempt.
8. **Cookie consent** (v0.20.3) — Self-hosted [vanilla-cookieconsent](https://github.com/orestbida/cookieconsent) v3.1.0 (MIT) gated to **Google Consent Mode v2**. Consent Mode defaults are all `denied`; the GTM container loads on every visit but Google tags write no cookies until the user accepts the `analytics` category. Categories: `necessary` (read-only) + `analytics` (off by default), bilingual en/it. Consent choice is stored in `pathsgames.cookiesConsent` (first-party, 6-month, revision-based re-prompt). The banner is themed via `src/consent/cookieconsent-theme.css` (dark `--bg-card` background + `--color-gold` text). The full GDPR cookie policy (6 sections: strictly-necessary, analytics, legal basis, managing preferences, third parties, data-subject rights) is rendered by `CookiesModal` in both languages. Modules: `src/consent/gtm.js` (loads GTM from `VITE_GTM_ID`), `src/consent/cookieConsent.js` (`initCookieConsent(lang)`, `openCookiePreferences()`, `setConsentLanguage(lang)`), `src/consent/cookieconsent-theme.css`, `src/components/CookieConsentManager.jsx` (headless; boots consent once, syncs on lang switch; mounted in `App.jsx`). The `pathsgames.lang` localStorage key is listed in the **strictly-necessary / functional** section of the cookie table (en + it) in `src/consent/cookieConsent.js` with expiration "Persistent (until cleared)"; it does not require blocking consent because it is a functional preference set on an explicit user action.

**Alpha launch UI (v0.42.0, [Step 42](../../../wiki/documentation_v0/Step42_AlphaLaunch.md) §10)**
- `public/favicon.svg`: navbar `dice-d20`, gold `#daa520`, rotated 20 degrees, transparent.
- `CardCreditsBar` (`components/layout/`) is the card footer "TYPE, tip, story credit, image credit" (icons lightbulb / book / image, no dashes, spacing by CSS). A click shows the note in the card's tip area (`TipNote`, one line, ellipsis): "Story by X with CC BY-NC-ND 4.0 license" / "Image by Y with Unsplash license" (licence only when known: `license` field or an unsplash.com link). A trailing icon opens the url in a new tab; a paths.games `?policy=` link opens the policy book in place. Helpers in `src/utils/cardCredits.js` (story link = `story.linkCopyright`, else `story.card.linkCopyright`; a bare host gets https). Links open only when `http`/`https` (`src/utils/safeUrl.js` `safeExternalUrl`, also in `Card.jsx` and `PolicyBook.jsx`).
- Story page cards pass `entityType="story"` (STORY type + story tip): start book (desktop, mobile), game left page, end game, player page.
- Terms of Service point 5: CC BY-NC-ND 4.0 for stories and dialogues, 5.1 source code (GPL v3), 5.2 Unsplash images. Deep link `?policy=privacy|cookies|terms|roadmap` (`policyKindFromHref` in `utils/policyDeepLink.js`). The Roadmap (Devlog) intro states the team stories licence; completed versions show a "Completed" badge.
- `EnvBadge` shows `envBadge.short.*` under 767px; the navbar guest name is hidden under 550px.
- Home `features/catalog/TutorialButton.jsx`: "Play the tutorial" / "Resume the tutorial" above the hero title; clicks the first playable tutorial story like its card; hidden once its match is ENDED/GAMEOVER; disabled with a spinner while matches load. Catalog order = backend `priority` descending.
- `StartMatchFlow`: see Start Match above; the game opens right after the running step.

## Card System

(v1.14.0) Every non-page `Card` has a front and a back face; the back (`CardBack`, d20 in light gold, pulsing) shows while a card is dealt face-down. Card grids read their column count from `--cards-cols`. The Home is a book: left page the intro card (anti-bot strip and the success line under its text, `Card` prop `afterDescription`), right page every story in one grid.

## Animations, play and page turn (v1.14.0, steps 14-16)
- **Deal** (`useDeal`, `DealtList`): cards fly from the deck when they enter the screen; on desktop the table pile (`Deck`) is always shown while the deal is on. On phones the deal runs on scroll and the sticky page deck stands in for the pile.
- **Play** (`PlayContext`): the played card lifts and glows during the API call, the other small cards fall, a copy on `body > .flying-card` flies into the story (the whole card, also from a reading page). While a play or a turn runs, the Book root is `inert` + `aria-busy`.
- **Page turn** (`BookPages`, `pageTurn.js`, `bookTurns.js`): the old pages are cloned before the commit and turned over the new ones; modes `full`, `simple`, and a fade for changes that keep the pages. On phones `full` mode (default, `VITE_ANIM_TURN_MODE=full`) every page change (tabs, lists, plays, route turns) is a fade: `runFade` in `mobileTurn.js` fades a copy of the old visible slice out over the new page, which is already at the top; `simple` mode keeps the shuffle of the cards into the page deck; scroll jumps use `behavior: 'instant'`.
- **Fade on no move** (v1.15.0, step 15): a play that does not change the location (`movedBy` in `chromeScope.js`) fades the pages instead of turning; movement turns forward; use item and use exp keep their back turn.
- **Book change between routes** (v1.15.0, `RouteBook`, `bookSwap.js`): the book swaps whenever the book changes (Home book `/` and `/player`; story book set-up, start, game, end game); inside a book the page turns. Desktop: fold, slide and open; phones: cover; `simple` turn mode: simple swap. `VITE_ANIM_COVER` / the "Book cover" preference switch it, `VITE_ANIM_COVER_MAX_S` caps it. Navigation waits while an animation runs (the latest route wins), at most 15 s (`NAV_WAIT_MAX_MS`), then the pending route is shown anyway; same-path changes (only state or query differ) apply at once with no animation or wait. The navbar brand reloads only when Home is shown and settled (`routeBookStatus()`); a click during a running or pending change to `/` does nothing. Leave, Back to home, fatal error and the navbar brand go home inside the app; account deletion and sign-out still reload. The first-load opening runs in code. New timings `slide`, `close`.
- **Bookmarks per screen size** (v1.15.0, `BookBookmarks`, `mobileView.js` `SIDE_TABS_MQ` / `isSideTabsViewport`): desktop (over 1120 px) a right column kept on every page, game tabs from the top, no home tab, piles beside the book and under every tab; tablet tabs on top; phones icon-only tabs on the book's top edge. Tab look: light inside plus a 6 px band of the cover's dark tooled leather (`--leather`, `--leather-noise`, `--side-tab-w` in `variables.css`).
- **Start match success line** (v1.15.0): `AntibotSuccess` with `useAntibotSuccess`, shared by Home and start match.
- **Played cards pile** (v1.15.0, `PlayedPile.jsx`, Book prop `playedPile` from GameBook): the story card plus up to 5 played cards, last one on top; tooltip `game.playedPile.last` ("Last played: {title}", the story title before any play). `PlayContext.begin(playId, el, { title, image })` records the card (memory only, cap 5, also when the pile is hidden); `flightTarget` returns `{ x, y, width, rotate, stays }` and the card stays on the pile; `CardButtons` prop `playImage`. Desktop and tablet only; phones fly to the page deck.
- **Piles layout** (v1.15.0, `animations.css`): both piles centred between the book and the screen edge (`--table-mid`, uses `100vw`: up to about 4 px off); the deck at the foot (`bottom: var(--pile-foot)`) on every page, Home included, the played pile right above it, same size, cards touching (`--pile-gap: -44px`); `VITE_ANIM_DECK=over` lifts only the deck (it lies over the pile where they meet); `isolation: isolate` on `.book-shell`.
- **Deck during a book change** (v1.15.0): `.route-book.is-swapping .book-shell > .deck-pile` stays visible under the swap layer; the played pile stays hidden.
- **Played card titles** (v1.15.0): `.played-card__title` is a readable bar at the top of each played card (Cinzel, one line, ellipsis).
- **Deal copy and scroll follow** (v1.15.0, `useDeal.js`): with a table deck (`dealOrigin` `table: true`) the card flies as a fixed copy on `body` (`dealCopy`, `.pg-card.deal-copy`, z-index 1600: above the navbar and the stale-match banner, below `.flying-card` and the tooltip); the real card waits hidden (`data-deal="flying"`) and shows when the copy lands. Inherited text styles are copied, copies are never clipped, keyboard focus is kept. A `requestAnimationFrame` loop plus a passive capture `scroll` listener on `window` re-place every flying copy on its slot, so it lands on it while the page scrolls; both stop when no copy flies. A flight from the table pile (desktop, tablet) runs inside a fixed `.deal-clip` layer on `body` whose `clip-path` is the list's visible window (clipping ancestors cut by the `.book-shell` rect, recomputed every frame; `dealClip`, `underBookPath`): the copy passes under the book and the table and shows only where its slot shows, so a half-clipped card is never seen whole over the book. The deal threshold stays 0.2. Phones keep the in-page deal.
- **Tabs only on an open book** (v1.15.0, `bookSwap.js` `fadeTabs`, `RouteBook.jsx`): in every swap mode the tab groups (`.book-bookmarks`) fade out, `is-tabless` then hides them on the live book and on every copy while it closes, moves and opens, and they fade in once the book is open. The first-load opening uses the new `runOpening` (book busy until the tabs are back). Changes to or from the Home have no tabs and are one fade shorter.
- **Home tab per screen** (v1.15.0): hidden on desktop (navbar brand instead); tablet top edge right end; phone top edge right end, row from 30px (26px under 360px), icons 1.45rem (1.25rem under 400px).
- **Phone single page and shuffle** (v1.15.0, `mobile.css`): no spine, headbands or gutter shade; one unified sheet, no seam border, corner flourishes on the outer corners. In `simple` turn mode a phone page change shuffles the cards into the page deck (`gather` / `gatherStep` timings); in `full` mode it uses the fade (`runFade`).
- **Book change zoom** (v1.15.0): totals at 1×: desktop 4.04 s, phone cover 3.48 s, simple 1.31 s (the tab fade adds 0.4 s to cover and simple, 0.2 s to the first-load opening), capped at 10 s (phone at ¼× 10 s; `VITE_ANIM_COVER_MAX_S=5` caps the simple change too).
- **Desktop book width** (v1.16.0, `book.css`): from 1121 px the `.book-shell` max width is 1360px (was 1080px); tablets and phones unchanged. Between about 1121 and 1700 px the table piles sit partly under the cover.
- **Map centring** (v1.15.0, `Map.jsx`): world origin at the canvas centre, first render already centred (no jump during a page turn); the wheel uses the latest `zoomAt` through a ref.
- **Phones** (step 16): one book tree on every screen (no `GameBookMobile`/`StartBookMobile`); vertical book with icon-only tabs on the book's top edge and the home tab hanging under its bottom-right corner (no sticky pills row, no `--book-pills-h`), back to the very top on every page change, and a sticky page deck; **page focus** (v1.16.0, `book/PageFocus.js`, `Book` prop `pageFocus`): while a right-page page card has a back or forward arrow the book gets `book-wrapper--solo` and the left page is hidden (`visibility:hidden`, still mounted) and the screen goes to the top; the antibot start-match left card (`PageFocusBlock`) and the map location card (`pageFocus={false}`) never hide it; landscape layout; touch guards; a 15 ms vibration on a play where supported.

## Preferences (v1.14.0, step 16)
The player page has a Preferences card (`PreferencesCard`) that opens `PreferencesEditor` on the right page: language, theme (medieval / parchment), text size, card columns (auto or a number within the limits of the layout), animation flags (including Book cover, `anim.cover`), turn mode, speed, deck placement, vibration, reset. Every choice applies at once. Choices are stored only on the device in localStorage key `pathsgames.preferences` (never sent to the server) and override the env defaults; reduced motion still wins over the animation flags. The key is listed in the cookie table of `src/consent/cookieConsent.js` and in the privacy/cookies policy texts.

All card size variants enforce `aspect-ratio: 2/3` (updated from `1/1.4`):

| Class | Width | Usage |
|-------|-------|-------|
| `.pg-card--small` | 100px | — |
| `.pg-card--medium` | 150px | Game rows (neighbors, actions) |
| `.pg-card--home` | 225px | Story catalog |
| `.pg-card--grid` | flex:1 | Config grid |
| `.pg-card--large` | 100% | Left page big card |

Config view uses `card-big-list` (2-column big cards) instead of the previous `selection-list` 3-column grid.

`GameCard` accepts one notable prop:
- `onPreview` — when supplied, a magnifier button (`fas fa-search-plus`) is shown in the title bar and triggers a `CardPreviewOverlay` on the left page. When `onPreview` is not set, the magnifier button is not rendered at all. The `previewLayout` prop has been removed.

New CSS in `main.css`: `.card-preview-overlay` (now `position: absolute; inset: 0` solid book-page overlay), `.card-preview-close`, `.card-preview-info`, `.card-magnify-btn`, `@keyframes fadeIn`. Book page layout classes: `.book-page-content` (card-style container with border + box-shadow), `.book-page-loading`, `.book-page-title` (golden title bar: dark brown gradient background, gold text, `border-radius: 8px 8px 0 0`), `.book-page-image-wrap` (relative container for image + absolute stats overlay), `.book-page-img` (full-width, `border-radius: 0`), `.book-page-desc` (parchment-light background, dark gold text, rounded bottom corners, gold `border-top` separator), `.book-page-footer`, `.book-page-copyright`, `.book-page-credit-btn` (absolute, bottom-right of the content area, 32px size). Shared badge classes (replaces all previous per-context badge classes): `.bonus-badge-list` (flex-wrap row), `.bonus-badge` (pill — no background, large font `1.3rem` matching desc text, inline inside description), `.bonus-badge__label`, `.bonus-badge__value` (gold text-shadow, no background chip). Modifier: `.book-page-stats` (inline flow within `.book-page-desc`, not absolute-positioned). Modifier: `.config-total-bonus` (centered flex, `margin-top: 10px`). Removed: `.book-page-stats__badge`, `.book-page-stats__value`, `.config-total-bonus__badge`, `.config-total-bonus__value`, old two-column grid classes, `.story-card-full*` rules. `gc-actions` uses `align-items: stretch` for equal-height children; `gc-footer__btn` is `display: flex` + `gap: 4px`; `gc-footer__btn-label` truncates text with ellipsis (`overflow: hidden; white-space: nowrap; text-overflow: ellipsis`); `gc-footer__btn--icon` (`flex: 0 0 auto`) is the icon-only / fixed-width button modifier.

`GameCard` uses a unified `gc-*` layout shared across all variants (`big`, `little+image`, `little-no-image`). Structure: golden title bar (`gc-title` — dark brown gradient background, gold text, flex row) with magnifier button at right (`gc-title__btn`, only rendered when `onPreview` is set); full-width image (`gc-img`) or placeholder (`gc-placeholder`, `flex: 1`); dark footer (`gc-footer` — dark brown gradient, **not** parchment, **no** bottom border-radius) containing a `gc-actions` div (`align-items: stretch` so both children fill the same height) that holds two side-by-side elements: a circular `(i)` info button (`gc-actions__info`, 26px, label via `t('card.info')`) on the left and the pill-shaped action/select button (`gc-footer__btn` with `flex: 1`) on the right. Below `gc-footer` sits the optional `GameCardCreditsBar` component (see below), which carries the bottom border-radius. Button text is wrapped in `gc-footer__btn-label` (overflow hidden, white-space nowrap, text-overflow ellipsis) to truncate gracefully in narrow variants. The `gc-footer__btn--icon` modifier (`flex: 0 0 auto`) is used for icon-only or fixed-width button variants. Coming-soon cards show `gc-footer__cards-buttons` label. `gc-footer__btn--selected` modifier applies to selected state. `GameCard` uses `useTranslation` / `t()` for `card.info` (info button aria-label and visible label) and `card.viewOriginal` (detail modal link). Legacy wrapper classes `pg-card`, `card-big`, `config-card-selected`, `config-card-disabled` are still applied on the outer element; the old `card-big` / `config-card-cover` inner layout has been replaced by `gc-*`.

`GameCardCreditsBar` (`components/layout/GameCardCreditsBar.jsx`) — slim footer row rendered below `gc-footer`, styled identically to `gc-title` but at `0.55rem` font size. Displays "Credits: story by [author], image by [copyright]" with optional links. Author is sourced from `story.author` / `story.card.linkCopyright`; image credit from `card.copyrightText` / `card.linkCopyright`. Returns `null` when neither field is available (no empty bar). Previously this data was surfaced via the `hideCredits` prop and `GameCardInfoButton`; both have been removed — `GameCardCreditsBar` is the sole credits surface on `GameCard`. CSS classes: `.gc-credits` (flex-wrap row, dark brown gradient, `border-top: 1px solid gold-dark`, `border-radius: 0 0 8px 8px`), `.gc-credits__label` (semi-transparent gold, `opacity: 0.75`), `.gc-credits__link` (gold underline, hover brightens).

Cards support `style_main` (extra classes on wrapper), `style_detail` (extra classes on the image at any size), and three new size-specific image style fields: `style_image_little`, `style_image_medium`, `style_image_large` (extra classes applied to the `<img>` element when the card is rendered at the corresponding variant). The `GameCard` component selects the right size field based on the `variant` prop (`little` / `medium` / `big`) and joins it with `styleDetail` on the image `className`.

## Config Options (per story)

Each story in `stories.json` carries its own option arrays:
- **characters**: Young Woman, Young Man, Adult Woman, Adult Man
- **classes**: Human, Elf, Dwarf, Hobbit
- **traits**: Happy, Strong, Smart, Fast
- **difficulties**: Easy, Normal, Hard, Legendary

Locked cards use static images from `images.json`: `id="person"` (Single Player) and `id="gems"` (Guest).

## Credits (i) Cards

Every card with an image shows an `(i)` button (top-left, hover-only on desktop, always visible on mobile). On desktop it shows the credit cards inside the book; on mobile it shows the same credit cards as a book page, in order: Story image → Config image → Text (disabled) → Sound (disabled).

## Stat Labels

In-fiction names used in the UI (v0.19.5). JSON keys are unchanged so the API contract is unaffected; only the player-facing labels were renamed and every "Max" qualifier was dropped (except the lower-bound `minCharacter`).

| key                                                   | it (before)    | it (now)     | en (before) | en (now)  |
|-------------------------------------------------------|----------------|--------------|-------------|-----------|
| `book.stats.lifeMax` / `book.stats.totals.life`       | Vita Max / Vita | Vita         | Life        | Life      |
| `book.stats.energyMax` / `book.stats.totals.energy`   | Energia Max / Energia | Energia | Energy      | Energy    |
| `book.stats.sadMax` / `book.stats.totals.sad` / `game.stats.sadness` | Tristezza Max / Tristezza | **Felicità**  | Sadness     | **Happiness** |
| `book.stats.weightMax` / `book.stats.totals.weight` / `game.stats.weight` | Peso Max / Peso | **Trasporto** | Weight      | **Carry** |
| `book.stats.constitutionStart` / `constitutionBase` / `book.stats.totals.constitution` | Costituzione | **Fisico** | Constitution | **Physique** |
| `book.stats.maxCharacter`                             | Giocatori Max  | Giocatori    | Max Players | Players   |
| `book.stats.costMaxCharacteristics`                   | Costo Carat. Max | Costo Carat. | Max Char. Cost | Char. Cost |

## Image Credits
All Unsplash images and SVG icons documented in [`src/data/images.json`](src/data/images.json). SVG icons from [game-icons.net](https://game-icons.net) (CC BY 3.0).

---

- **Document Version**: 1.8.0
    | Version | Description | Date |
    | --- | --- | --- |
    | 0.18.0 | React game frontend initial implementation | May 04, 2026 |
    | 0.18.0 | Per-story options, card system, credits modals, locked card images, mobile fixes | May 05, 2026 |
    | 0.19.2 | StartBookMobile extracted component; card-big-list config grid; CardPreviewOverlay with magnifier; aspect-ratio unified to 2/3 | May 12, 2026 |
    | 0.19.3 | BookPageLeftContent dedicated component; book-page-* CSS classes; removed story-card-full* rules; CardPreviewOverlay refactored to solid absolute overlay | May 12, 2026 |
    | 0.19.3 | GameCard picks styleImageLittle/Medium/Large per variant alongside styleDetail | May 14, 2026 |
    | 0.19.3 | StartBook desktop: lens on selectable cards opens preview + selection list together; back/close on either pane dismisses both | May 14, 2026 |
    | 0.19.3 | BookPageContent bonus-stats panel: entity+entityType props, STAT_FIELDS map, book-page-stats CSS, book.stats.* i18n keys | May 14, 2026 |
    | 0.19.3 | bonusStats.js util (STAT_FIELDS, getNonZeroStats, sumBonusValues); stats panel redesigned as pill badges above image; zero-value stats hidden; ConfigView total-bonus aggregate pill | May 14, 2026 |
    | 0.19.3 | BonusBadgeList shared component extracted to components/common/; book-page-stats repositioned absolute top-right over image (book-page-image-wrap); unified badge CSS (.bonus-badge-list, .bonus-badge, .bonus-badge__label, .bonus-badge__value); removed old per-context badge classes | May 14, 2026 |
    | 0.19.3 | ConfigView total bonus changed from single grand-total pill to one pill per stat category (life/energy/sad/dexterity/intelligence/constitution/weight/exp); sumBonusValues removed; STAT_CATEGORY map + STAT_CATEGORY_ORDER + aggregateBonusTotals added to bonusStats.js; book.stats.totals i18n sub-object added | May 14, 2026 |
    | 0.19.3 | BookPageContent restyled as card: border+shadow container, golden title bar (dark brown bg + gold text), image full-width no border-radius, description on parchment-light background with dark gold text, (i) credit button repositioned to bottom-left | May 18, 2026 |
    | 0.19.3 | BookPageContent badge/desc/button redesign: bonus badges inline inside description (not absolute-positioned), large font (1.3rem matching desc text), badge value gold text-shadow (no background); description has gold border-top separator; (i) info button moved to bottom-right, size 32px | May 18, 2026 |
    | 0.19.3 | GameCard full redesign: unified gc-* layout (gc-title, gc-title__text, gc-title__btn, gc-img, gc-placeholder, gc-footer, gc-footer__btn, gc-footer__btn--selected, gc-footer__cards-buttons, gc-footer__label) replaces card-big/config-card-cover inner layout; golden title bar with magnifier, full-width image, parchment-light footer with action button only | May 18, 2026 |
    | 0.19.3 | GameCard footer redesign: gc-footer switched to dark brown gradient; new gc-actions div holds gc-actions__info (circular (i) 26px) + gc-footer__btn (flex:1 pill) side by side; previewLayout prop removed; magnifier in title bar only rendered when onPreview is set | May 18, 2026 |
    | 0.19.3 | GameCard i18n + button layout: useTranslation added; card.info + card.viewOriginal i18n keys; gc-footer__btn-label span for text truncation (ellipsis); gc-actions align-items:stretch for equal height; gc-footer__btn--icon modifier for fixed-width variants | May 18, 2026 |
    | 0.19.3 | CSS layout fixes: .config-cards-area padding set to 10px 14px 16px and overflow-x:hidden added to prevent shadow clipping; .selection-list gains grid-auto-rows:auto, align-items:start, isolation:isolate to fix card row overlap on short viewports | May 18, 2026 |
    | 0.19.3 | GameCardCreditsBar new component: slim credits footer row (gc-credits / gc-credits__label / gc-credits__link) showing story author + image copyright; replaces GameCardInfoButton + hideCredits prop on GameCard; gc-footer loses bottom border-radius (moved to gc-credits) | May 18, 2026 |
    | 0.19.3 | BookPageContent description rendered via dangerouslySetInnerHTML: HTML tags in i18n strings (e.g. `<br />` in guestDesc) are now interpreted rather than escaped | May 18, 2026 |
    | 0.19.6 | bonusStats.js STAT_FIELDS.trait extended with seven stat-delta keys (`life`, `energy`, `sad`, `dexterity`, `intelligence`, `constitution`, `weight`); non-zero values rendered automatically by existing `BonusBadgeList`; all seven keys contribute to ConfigView category totals via STAT_CATEGORY map | May 19, 2026 |
    | 0.19.7 | bonusStats.js STAT_FIELDS.difficulty extended with the same seven stat-delta keys (`life`, `energy`, `sad`, `dexterity`, `intelligence`, `constitution`, `weight`); BonusBadgeList renders the new bonus pills inside the BookPage difficulty preview; values flow into ConfigView category totals via existing STAT_CATEGORY mapping (no i18n change — labels use the existing `book.stats.totals.<key>` keys) | May 19, 2026 |
    | 0.19.8 | Guest-user flow rewired: new `GuestUserProvider` (`src/context/GuestUserContext.jsx`) owns identity, persists a non-HttpOnly `paths.games.user` cookie ({userUuid, username}) with 30-day Max-Age, auto-calls `POST /api/auth/guest` on first visit and `POST /api/auth/guest/resume` when the cookie is present (`withCredentials:true` so the backend `pathsgames.guestcookie` HttpOnly cookie travels along). Mock-server mode synthesizes an offline guest locally. New `api/auth.js` wraps both endpoints. Navbar user-icon now shows the cached `username` and opens the new `GuestUserModal` (Bootstrap modal `#guestUserModal`) instead of the legacy toast; the modal renders a `BookPageContent` card with the username as title and `modals.guestUser.body` (HTML) as description plus the session UUID under a divider. New i18n keys `modals.guestUser.title/anonymous/uuidLabel/body` (EN+IT). New tests: `src/context/GuestUserContext.test.jsx` (cookie restore + mock-server synthesis); `src/test/Navbar.test.jsx` updated to mock the new context and assert the modal trigger. Cookie-consent banner intentionally not touched — handled externally by Cookies-Yes | May 19, 2026 |
    | 0.19.6 | Code refactoring: all scattered test files (`echoApi.test.js`, `NeighborRow.test.jsx`, `ActionsRow.test.jsx`, `bonusStats.test.js`, `GuestUserContext.test.jsx`) moved from their source-adjacent locations (`api/`, `features/game/`, `utils/`, `context/`) into the central `src/test/` folder; relative imports updated accordingly | May 20, 2026 |
    | 0.19.10 | New `StartMatchPage` at `/start-match/:storyId`: full-screen book page with countdown, loadout summary, and `POST /api/matches` call before navigating to GamePage. New `src/api/matches.js` (createMatch/listMatches/getMatchInfo). New `src/features/startBook/loadoutCards.js` shared helper. `GuestUserContext` now stores `accessToken`. New `VITE_MATCH_START_DELAY` env var (default 20s). New `startMatch.*` i18n keys; Italian `book.singleDesc`/`book.guestDesc` added. 62 tests pass. | May 20, 2026 |
    | 0.20.3 | Cookie consent brought in-project: `src/consent/` layer (gtm.js, cookieConsent.js, cookieconsent-theme.css) + CookieConsentManager.jsx; vanilla-cookieconsent v3.1.0 + Google Consent Mode v2; `pathsgames.cookiesConsent` cookie; GDPR CookiesModal (6 sections, en/it); GuestUserContext refactored to React state only (no frontend cookie). | May 28, 2026 |
    | current | i18n persistence: `LanguageProvider` persists language choice to `localStorage['pathsgames.lang']`; initial language resolved from saved choice → browser language (`navigator.language`, en/it only) → `'en'` fallback; `pathsgames.lang` added to strictly-necessary section of cookie table in `cookieConsent.js` (en + it); 14 tests in `src/test/i18nContext.test.jsx`, coverage > 95%. | Jun 26, 2026 |
    | 0.35.5 | `GameBook.jsx` decomposed 1005 → ~170 lines into `PageLeft`/`PageRight`/`PageRightMain`/`PageRightInfo` + `useMatchChrome`/`useBookView`/`useGameplayResults` hooks (`features/gameplay/js/`); gameplay card `onPreview` moved from 6 positional args to one object. Bugfix: `GoToSleepCard` opens its own preview via `autoPreview` instead of an aria-label `document.querySelector`, which silently failed in Italian; 90 test files, 974 tests, >95% coverage | Aug 27, 2026 |
    | 0.35.6 | `ItemCard` locks use/drop for a comatose character (`COMA` reason wins over the item's own); `useGameplayResults`'s `applyEdgeState` now also runs after a movement and a sleep, not only after `execute-event`, so the coma page can open there too. | Aug 28, 2026 |
    | 0.37.0 | Missions bookmark (greyed since 0.35.5) goes live: new `MissionCard`/`MissionCards`/`MissionStepCard` and `utils/missions.js` ride the `missions[]` array already on `/info`, no extra request. A closed mission shows LOCKED with the reason in `lockInfo`, never `label`. | Sep 08, 2026 |
    | 0.37.1 | Mission steps become readable: `MissionStepCard`'s status badge shows only on a closed mission, badges switch to full-size (labelled) via new `.pg-card--mission` CSS; new `useBookView` view `missionSteps` + `openMission` action open the mission on the left page and a new `MissionStepsCards.jsx` (one card per step, only the next open one shown, spoiler-safe) on the right; new i18n key `game.missions.stepsEmpty`. | Sep 09, 2026 |
    | 0.37.3 | Turnstile token bugfix: `StartMatchFlow`'s widget stays mounted (hidden) for the whole flow instead of unmounting on pass, token read via ref, `useAntibot.retry()` drops the stale token; Retry now offered on `TURNSTILE_VALIDATION_FAILED` too. Status card drops its force-sleep/registry shortcuts, remaining ones (Info/Map/Missions/Backpack) are named. `missionStatusBadge` drops its `label` ("Completed" not "Status: Completed"). | Sep 10, 2026 |
    | 0.42.0 | Alpha launch polish: card credits, favicon, tutorial button, terms, start-match phases | October 7, 2026 |
    | 1.1.0 | Locked cards explain which registry rule blocks them | October 14, 2026 |
    | 1.7.0 | Profile page, match version handling, match list changes | October 23, 2026 |
    | 1.8.0 | Profile page replaced by a card; login card reworked | October 23, 2026 |
    | 1.13.0 | Pages replace pop-ups; player and story routes; tooltips | November 25, 2026 |
    | 1.14.0 | Home as a book; card back; deal animation settings; page turn; phone book | November 25, 2026 |
    | 1.15.0 | Book change, bookmarks, piles, deal copy, phone shuffle, map centring | November 27, 2026 |
- **Last Updated**: November 27, 2026 (v1.15.0)
- **Status**: Active development

---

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
