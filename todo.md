# 📋 TODO / Ideas

Backlog of ideas and improvements from the codebase reviews.
**Sorted by priority:** features by value first, then technical maintenance,
and within each block the heaviest on top. Every item states its own priority
and why. Completed items are at the bottom.

> The seven points from the audit of 22 October 2026 are fixed and listed at
> the bottom under **Done**. So are the four bugs from the review of
> 3 September 2026 before it, each with a regression test in
> `tests/bugfixes.test.js`.

---

## 🎯 Features

### 1. Round history: what is still open
**Value: low.** The rounds can be viewed and copied as a Markdown table (see
**Done**). Not built: a CSV download, timestamps, and the estimate the team
agreed on (see "Agreed estimate" below).

### 3. Per-round timer
**Value: medium.** The classic planning-poker feature for keeping discussions
short.

- An optional countdown the SM starts, visible to everyone.
- Possibly auto-reveal at 0 (combines with auto-reveal).

### 4. Make it installable as a PWA
**Value: medium.** It fits how the app is actually used: voting from your phone
while the presenter screen is on the TV. It gives you an icon on the home
screen and a standalone view with no browser chrome — which saves screen space
on a phone — and the wake lock (`requestWakeLock()` in
`public/js/utils/wakeLock.js`) is already there.

**What it does not buy you: working offline.** This is a real-time app; with no
connection there is nothing meaningful to show. So the service worker caches
only the app shell (HTML/CSS/JS), never room state.

**Needed:**
- `public/manifest.webmanifest` plus real PNG icons (192 and 512). The current
  favicon is an inline SVG data URI in the `<head>` of `index.html`,
  `room.html` and `presenter.html` — fine as a tab icon, not enough to be
  installable. For iOS, an `apple-touch-icon` as well.
- Write the service worker by hand, no Workbox: this repo hand-rolls small
  utilities rather than pulling in a package (see `CLAUDE.md`).

**The main trap — cache versus version number.** `/api/config` feeds the
version number in the options modal. A service worker that caches the shell
serves the old JS/HTML after a deploy while `/api/config` already reports the
new version. That is exactly the "the version goes stale" failure `CLAUDE.md`
warns about, only through the cache instead of through a missed version bump.
- Never cache `/api/*` or Socket.IO traffic.
- Name the shell cache after `APP_VERSION`, so a new version invalidates the
  old cache by itself.

**HTTPS is a hard requirement.** Service workers only run in a secure context.
The deployment on a public domain qualifies; reaching it on the LAN address
(`http://192.168.x.x:3000`) does not. The README sells LAN use as a feature,
and `copyToClipboard()` already has an explicit fallback for insecure contexts
— so installability is a bonus for the HTTPS deployment, not a replacement for
the LAN route.

**Things to watch:**
- `start_url` becomes `/`. Joining happens through a QR code or a link, and
  those open the browser, not the installed app. Launch it standalone and you
  land on the home page and have to type the room code. Decide whether that is
  acceptable, or whether a `share_target`/deeplink solution is needed.
- iOS has limited PWA support; in standalone mode the socket can die when
  backgrounded. That falls under the existing re-join path on
  `socket.on('connect')` in `public/js/room/room-page.js`.
- Docker needs no change: `COPY public ./public` is already in the
  `Dockerfile`, so the manifest, service worker and icons come along.

### Weather theme (idea, December 2026)
**Value: low, fun.** One theme, "Weather", whose sky and accent follow the
weather outside: sun, clouds, rain, snow, storm or fog, each with a night
variant. Parked: only a throwaway sketch was made, nothing is built.

- One `weather` entry in the picker; the condition goes in a separate
  `data-weather` attribute, so the room theme sync keeps working on one name.
- **Whose weather is still open.** Leaning towards one fixed location per
  server, set through the environment and fetched and cached by the server: no
  location prompt, no participant data to a third party. The catch is that
  remote people see the server's weather, not their own.
- Open-Meteo needs no API key, but check its terms: the free tier is believed
  to be non-commercial only.
- No data: fall back to cloudy. No location configured: hide the theme.
- Storm glows softly, never flashes; `prefers-reduced-motion` stops all motion.

### v2 direction (parked, December 2026)
**Value: high, for later.** A proposal for a v2 that turns the app from "one
round at a time" into "a whole refinement session". Parked until it is picked
up; nothing here is built.

1. **Story queue.** The host pastes a list of issues, one per line (e.g.
   `#123 Login via SSO`). "Next" puts the next story up and clears the votes;
   the presenter shows "story 3 of 8" and what is still to come. Removes the
   title typing that every round starts with now. Medium (1–2 PRs): a
   `queue` plus index on the room, new host events, input in the host UI and
   on the presenter. In memory like everything else — no history or export.
2. **Agreed estimate.** After the reveal the host picks the card the team
   settled on (after discussion often not the average) and the presenter shows
   it large. Small. It would also preset the quick-action picker (see Done).
   Keeping that number next to each story in the queue comes close to round
   history (#1), so leave that out unless it is wanted.
3. **Round timer** — item #3.
4. **PWA** — item #4.

**Tracker:** the team uses GitLab. A full integration (import issues, write
the weight back) needs OAuth or a token stored on a public server for an app
without accounts — large, and it changes what the app is. The light version
that fits: a link template per room so every issue in the queue links through
to GitLab, and the quick-action copy button that already exists.

---

## 🔧 Technical

### 5. State does not survive a restart
**Value: depends on use.** Everything is in memory, so every Docker redeploy
wipes active sessions.

- Option: a periodic JSON snapshot to disk, read back on startup.
- **Deliberate trade-off:** the README sells "no database needed" as a feature.
  Only pick this up if it actually gets in the way in practice.

### 6. Presenter screen on a big TV: what is still open
**Priority: low.** Everything on the presenter screen now grows with the
window, text and side columns included. Measured in headless Chrome from
1280×600 to 3840×2000, not yet on an actual TV.

- **Empty column on an empty room.** The participants column gets `hidden`
  while nobody is there, but keeps its track in the grid. Deliberate: nothing
  jumps when the first participant arrives. Only worth addressing if that
  empty strip actually bothers someone.

### 7. Room page on large screens: what is still open
**Priority: low.** The room page grows in four steps from 1600×800 up
(`--zoom` in `public/style.css`). Measured in headless Chrome only.

- **Twelve people on Full HD.** In a 1920×950 window the bottom of the
  distribution is about 70 px below the fold after the reveal. Six people fit.
- **Host panel on Full HD.** The whole QR code and the link need a scroll in
  that same window. Reveal and new round stay in view.
- **Not tested** in Safari or Firefox, or on a physical large screen. The size
  relies on CSS `zoom`, which Firefox supports from version 126.

---

## ✅ Done

### The rest of the design critique (December 2026)

- **Round history.** Every revealed round is kept per room (at most 200, in
  memory). The options modal lists them and copies them as a Markdown table.
  Undoing a new round takes it out again. Served by `GET /api/rooms/:id/history`
  on request, because in the room state it would go out with every vote.
- **The issue title** is cleared by the round after a reveal, is confirmed only
  once the server has it, and shows on a phone too.
- **Presenter on a laptop.** A long room name is cut off instead of pushing the
  buttons to a second row, many different votes go in two columns, and cards and
  names are larger where there is room.
- **QR codes** are dark on light in every theme, with the standard margin of 4.
- **Forms** say what is wrong under the field.
- **Cards without a number** say what they mean on hover and to a screen reader, controls use line icons
  (`public/icons.svg`), and the row buttons in the participants list are one tab
  stop, with the arrow keys to move between them.

### After the reveal, and clearer joining (December 2026)

- **Does the team agree?** One line with the results: all the same, close
  together, or "from 3 to 12, talk it over?". The
  distance is counted in steps of the deck (`voteSpread` in
  `public/js/utils/stats.js`), so it works for T-shirt sizes too. The lowest
  and highest cards get a ring and an arrow.
- **Revealing too early is no longer final.** The button reads "Reveal (4/6)"
  while someone is missing, and a missing card can still be added afterwards.
  A card on the table cannot be changed.
- **Joining explains itself.** An old QR code says the room is gone, a failing
  server is no longer reported as a wrong code, and O, I and L in a code are
  read as 0 and 1.
- **Screen readers** hear the reveal and the new round, and keyboard focus moves
  to the new heading.
- **Settings in groups**, a number behind duplicate names, the shortcuts R and N
  in the button titles, and no second flip on a theme change.

### GitLab quick actions after a round (December 2026)

- **Copy the quick actions instead of typing them** — after every round the
  host typed `/estimate 8h`, `/weight 8` and `/status "in progress"` into the
  issue by hand. After a reveal the host's sidebar now has a "For the issue"
  section: a card picker, preset to the deck card closest to the average
  (halfway goes to the higher card; ❓ ☕ ♾️ never count; a deck of labels
  falls back to the card picked most), and a Copy button. The copied text is
  one quick action per line, because GitLab only processes several commands
  "when entered on separate lines". The template (`{value}` is the card) is
  edited in the options modal and kept per device in localStorage
  (`scrum_quick_action_template`), not per room: rooms are short-lived, the
  person updating GitLab is not. Host only, desktop only (the sidebar is
  hidden on phones, where it isn't needed). The presenter screen has it too,
  next to Reveal in its header, with the template in its options modal: the
  SM often runs the session from that screen on their own laptop.
  Pure logic in `public/js/utils/quickActions.js`, tested in
  `tests/quickActions.test.js`.

### Voting tests and small cleanups (December 2026)

- **Direct tests for voting** — `tests/voting.test.js` calls `handleVote`
  and `handleToggleSpectator` on a seeded room: a card not in the deck is
  ignored, voting after a reveal does nothing, clicking the same card again
  clears the vote, switching to spectator clears it and can complete the
  round for auto-reveal, plus the cases where it must not reveal.
- **`role-master` i18n key** — the participant list no longer hardcodes
  "Scrum Master".
- **`#header-spectator-btn` is now `#options-role-btn`** (with
  `#options-role-icon` and `#options-role-text`), after where it lives.
- **Bigger result cards on big screens** — the `--card-w` ceilings went from
  132/100/78px to 200/150/116px. At 1920×1080 nothing changes visibly
  (7vw ≈ 134px); at 2560×1440 eight cards are 179px instead of 132px.

### Open-server hardening (December 2026)

- **Socket.IO only accepts the app's own pages.** `CORS_ORIGIN` defaulted to
  `*`, so any web page could create rooms from a team member's browser,
  counted against that member's address. Now the default is own pages only
  (the request's host, or the origin of `PUBLIC_URL`), plus whatever
  `CORS_ORIGIN` lists; `*` restores the old setting. Enforced in
  `allowRequest` (`src/utils/requestOrigin.js`), because browsers do not apply
  CORS to WebSocket upgrades. Clients that send no Origin (scripts, tests)
  still connect: they could fake one anyway.
- **Presenter screens are capped and no longer keep a room alive forever.**
  `MAX_DISPLAYS_PER_ROOM` (5). Attaching a screen no longer cancels the
  empty-room countdown; screens alone hold a room for `SCREEN_ONLY_ROOM_MS`
  (2 hours) after the last participant left, then it closes with
  `room-closed`. A screen kicking the last participant starts the countdown
  too.
- **The per-IP room cap honours the `TRUST_PROXY` hop count**
  (`src/utils/clientIp.js`), the same way Express reads `req.ip`, instead of
  always taking the last `X-Forwarded-For` entry.

### Cleanup (December 2026)

- **The REST endpoints normalize the room code** — `/api/rooms/:id` and
  `/api/rooms/:id/qr` run `normalizeRoomId()` first, like every socket
  handler, so a lowercase code no longer 404s on a room that exists (PR #38).
- **Dead i18n keys and CSS classes removed** — the nine keys called nowhere
  and the unused classes (`badge*`, `field-row`, `my-name-btn`, `spinner`,
  `sr-only`, `waiting-overlay`) are gone (PR #38). The four keys only
  `translateServerMsg()` resolves were kept.

### Less generic UI (December 2026)

- **Copy, emoji and motion** — decorative emoji and redundant hints left the
  UI copy; the emoji that carry meaning came back (PRs #46, #52). Only what
  signals a state change still animates (PR #47).
- **Flat Classic with a petrol accent** — Classic lost its purple gradients
  and glass for a flat look with a petrol accent (PR #48).
- **Phones and contrast** — the options modal stays readable on a phone
  (PR #51); Flow's result cards stand out on the presenter's white panel
  (PR #53).

### Participants get the room's theme (December 2026)

- **The presenter screen's theme is the room's default** — every device
  used to start on Classic dark whatever was on the wall. A participant who
  never picked a theme now follows the room's, live; a pick of their own
  always wins. Without a presenter screen the host's look is the room's.
  No theme choice on the join screen. In the room the picker starts with
  "Room theme", which also takes someone who once picked a theme back to
  following the room.
- **Browsing themes on the start screen no longer pins you to one** — the
  start and presenter screens pick the room's theme, kept per tab; only the
  picker in the room sets your own.

### Presenter shows the table while voting (December 2026)

- **One seat per voter on the presenter before the reveal** — the stage
  was a progress bar and empty space. Each voter now has a seat: a dashed
  slot with dots while they think, and a face-down card that drops in once
  they vote (never the value). The back is the theme's own
  (`--t-card-back`, else its fill); blueprint draws an outline, Flow puts
  the seats on its reveal lines and lights a connector turquoise per vote.
  Seats update in place so only the card that just turned animates.
  Each theme has its own arrival: the card table deals the card in,
  blueprint plots the sheet, paper lays an index card down askew, Flow
  raises it from its connector; Classic drops it in. This was the
  "face-down cards while voting" item from the presenter review.

### Review follow-ups (November 2026)

- **`MAX_ROOMS_PER_IP` (20)** — the global ceiling alone let one visitor take
  every room and lock the rest out.
- **`kick-user` checks the target sits in that room** — it used to send
  `kicked` to any socket id on the server.
- **Docker images are published under their version number** — `type=semver`
  never fired on a branch push; the tag is read from `package.json` now.
- **`docker stop` is immediate** — Node as PID 1 ignored SIGTERM.
- **Escape closes modals**; a modal taller than a phone screen scrolls inside
  itself; two quick taps on a card no longer zoom on iOS.

### Flow gets livelier (December 2026)

- **Sections, tints, motion and its own wording** — Flow was correct but
  flat: light grey from top to bottom. The results now sit in a dark
  block with white numbers; turquoise marks "voted" (status dot, the
  status bar, progress) and three soft tints colour the avatars and the
  spread; outline buttons are 3px. On reveal, a coral dot runs along the
  line from each end into the average and the node pulses as it lands
  (off under reduced motion). A few strings are reworded while Flow is
  on, via `flow:` keys in `i18n.js` that `t()` prefers for the active
  theme ("Alles gekoppeld", "Verstuurd ✓"); a theme switch re-renders
  them. `tests/i18n.test.js` covers the lookup.

### Flow theme replaces coral (December 2026)

- **Coral is gone; Flow replaces it** — coral sat on the glass
  design and never got a look of its own. Flow in `public/themes.css` is
  clean and businesslike: Montserrat, dark grey #333840 for bars and
  buttons, coral #EA515C only as an accent (a full stop after titles, the
  tab underline, the picked card), pill buttons, flat 15px cards with a
  shadow only on floating elements. On reveal, lines run from every card
  into the average. A saved `coral` maps to `flow` (`LEGACY_THEMES` in
  `theme.js` and the head bootstraps). Classic is now dark and light only.
- **Classic dark is the default again** — Flow briefly became the default
  with that change. Classic now leads the gallery and is what a first visit
  or an unknown stored value gets; `tests/theme.test.js` checks that the
  head bootstraps fall back to the same theme as `theme.js`.

### Card table and paper themes (December 2026)

- **Two themes with their own material, not just a new accent** — the
  existing three only move hue over the same Inter, frosted glass and purple
  gradients. `public/themes.css` adds a card table (felt, walnut rail, brass,
  cream playing cards with suits, corner indices and a back that turns over on
  reveal) and paper (ruled pad, index cards, blue ink, Caveat for headings and
  numbers). Both are scoped to their own `data-theme`, so dark, light and
  coral are untouched. A retro arcade theme was designed too and parked.
- **Blueprint theme, a theme gallery on the start screen, and Random** —
  blueprint draws the estimate as a technical drawing (cyanotype grid, white
  line, draftsman lettering; cards are drawing sheets that plot in on
  reveal). The start screen picks themes from preview tiles instead of a
  corner select. Dark, light and coral are shown as one "Classic" theme with
  three accents. Random rolls once per browser session (sessionStorage), so
  it holds across pages and changes on the next visit; it picks a look, not
  an accent, so Classic comes up as dark. The head bootstraps carry copies
  of the theme lists, checked by `tests/theme.test.js`.

### Results and deck form (November 2026)

- **The revealed results are a snapshot** (`revealRoom()` in
  `src/utils/autoReveal.js`, sent as `room.results`). A voter switching to
  spectator, or timing out of the grace window, used to change the outcome on
  screen mid-discussion. Round history (#1) can build on the same snapshot.
- **A room update no longer resets the deck form.** Any vote put the dropdown
  back on the current deck while the host was choosing another, so Apply could
  set the wrong deck and wipe every vote.
- **Only whole-number labels are averaged.** `parseFloat` read "1 day" and
  "2 weeks" as 1 and 2 and reported an average of 1.5.

### Capacity ceilings

- **`MAX_ROOMS` (100) and `MAX_PARTICIPANTS_PER_ROOM` (50)** — the rate
  limiters cap events per second, nothing capped totals, so a loop of
  `create-room` calls (or sockets piling into one room) could grow the
  in-memory store until the process died. Both are env-overridable and `0`
  removes the cap. The join guard sits after `staleEntry` is worked out, so a
  full room still lets the people already in it reconnect — their own seat is
  one of the ones being counted. Tests in `tests/bugfixes.test.js`
  ("a room at its participant ceiling") and `tests/serverMessages.test.js`.

### A third theme

- **Coral theme next to dark and light** — the accent was hardcoded as
  `rgba(124,58,237,…)` in 31 places that no token could reach, so light mode
  only ever got away with a swap because it keeps the purple. `--accent-rgb`
  carries the accent in channel form now and every one of those tints follows
  a theme. The toggle cycles dark → light → coral instead of flipping.

### The seven points from the audit of 22 October 2026

Audit of the whole repo (PR #30). Four bugs, then the duplication that had let
two of them through. The four bugs were reproduced against real sockets first
and re-run afterwards; six new tests, 143 → 149.

- ✅ **An abandoned room stayed in memory for 24 hours.** The 30-minute timer
  already existed, but was only ever armed on a disconnect — and a room nobody
  joins has nobody to leave it. So a room that was created and then abandoned
  fell through to the 24-hour cleanup. `create-room` asks for no authentication
  whatsoever, which made that a day of memory per message. The timer and its
  `isRoomUnattended()` now live in `utils/broadcast.js`, next to the other two
  room timers, and `handleCreateRoom` arms it; joining or pointing a screen at
  the room already cleared it. The residual risk is marked `shortcut:` in the
  code; it was closed by "Open-server hardening (December 2026)".
- ✅ **Opening the room in a second tab told the first one it had been
  kicked.** The reconnect token lives in localStorage, which every tab of one
  browser shares. The token-collision path is therefore reached far more often
  by a second tab than by the flaky reconnect it was written for. The seat
  moving across is correct; the red "you have been removed from the room"
  (`toast-kicked`) was not. That path now sends `reason: 'superseded'` and the
  client shows a neutral notice. A real kick still sends no reason and reads
  exactly as before.
- ✅ **A custom card named `toString` broke the whole distribution chart.**
  Card values are keys in the tally, and on a plain `{}` `dist['toString'] || 0`
  finds the inherited function instead of 0. The count becomes a string,
  `Math.max` over the values becomes `NaN`, and that sized *every* bar, not
  just that one. A card called `__proto__` disappeared from the chart
  altogether instead. Both tallies are now `Object.create(null)`, as
  `src/store/rooms.js` already was.
- ✅ **`update-name` tripped over a name that was not text.**
  `(name || '').trim()` coerces nothing, so `{ name: 42 }` threw a `TypeError`
  that the safe dispatch turned into "something went wrong". `cleanText()` is
  now exported and used by both `update-name` and `update-story-title`: three
  spellings of one rule reduced to one.
- ✅ **The rule for who a round is waiting on existed twice**, once per side,
  both carrying a comment saying the two had to stay in agreement. That is
  precisely how the offline check once ended up in only one of them. The server
  copy is gone: `autoReveal.js` imports `eligibleVoters()` from
  `public/js/utils/stats.js`, the way `config.js` already imported from
  `public/`.
- ✅ **Disconnect walked the room list twice**, once for screens and once for
  seats. One pass now, with `Set.delete` doubling as the test for whether the
  socket was a screen at all. With a test for the one case that could have
  broken: a socket that is both a screen and a seat.
- ✅ **Unused import** (`releaseWakeLock` in `room-page.js`) removed.

- ✅ **The error strings the server sends were still Dutch.** Parked on this
  list when the logs were translated and picked up the same day, once the
  rule was settled: system in English, UI bilingual, and these are system.
  Five socket messages and five API error bodies translated, so there is no
  Dutch left in `src/` or `server.js` at all. The API bodies were free — no
  client reads the `error` field, they go by the status code.
- ✅ **… and the seam they cross is no longer unguarded.** The messages are
  matched by substring in `translateServerMsg()` to pick an i18n key, so
  rewording one in `src/` used to break the match silently and show raw text
  to a Dutch viewer, with every test still green. Four of the five matchers
  already accepted an English variant, so the matcher change was nearly
  nothing — the work was `tests/serverMessages.test.js`, which provokes each
  error against a real server and pushes what the handler *actually* emitted
  through the real matcher, rather than asserting on a copy of the sentence
  that would drift along with it. Checked by rewording a message and watching
  it fail. Sending an error code instead of a sentence would remove the
  substring matching altogether and remains the better shape, but it changes
  the wire format and three client handlers for no gain the test does not
  already cover.

### The four bugs from the review of 3 September 2026

All four reproduced first, then fixed, and pinned down with 13 regression tests
in `tests/bugfixes.test.js`.

- ✅ **A custom card deck was ignored when creating a room.** `DECKS` has no
  `custom` key — that is a marker for "use the cards in this payload" — but
  `handleCreateRoom` did the `DECKS` lookup before testing for `custom`, and so
  rewrote `custom` to `standard`. The cards you entered vanished without a
  word. Now in the same order as `handleChangeDeck`, which always did it right;
  hence it did work through **Change deck**.
- ✅ **An offline participant blocked auto-reveal and the progress counter.**
  `eligibleVoters()` filtered on spectator but not on connection, so a phone
  that locked its screen held the round up for ten minutes. The predicate is
  now: not a spectator, and not offline-without-a-vote. Someone who voted and
  *then* dropped off still counts — their vote belongs to the round. The
  frontend rebuilt that same filter by hand in four places; those now share one
  `eligibleVoters()` in `public/js/utils/stats.js`, so the bar and the reveal
  can no longer contradict each other. The dead `applyAutoReveal()` call in
  `handleDisconnect` was restored at the same time: it could never live up to
  its own comment.
- ✅ **Kicking the host left the room without one.** `handleKickUser` left
  `masterId` pointing at a deleted seat and `masterToken` on the person just
  kicked — so they got the role straight back on rejoining. A kick is
  deliberate and final, so unlike a disconnect it gets no grace period: the
  role goes straight to the first connected survivor, or is cleared if there is
  nobody left.
- ✅ **The presenter screen was allowed to kick but had no button for it.** The
  server permitted it and `roles.md` promised it; only `presenter-page.js`
  passed a hard `false` as `isMaster`. `renderParticipants()` now takes two
  separate capabilities (`canKick`, `canTransfer`) instead of one flag, because
  the two callers do not have the same rights: `sm-transfer-master` requires
  the sender to hold the seat being handed over, and a screen holds none. One
  boolean could only ever be wrong in one direction or the other.

### Earlier

- **The version bump could accidentally do a major bump** — the pattern
  `'^[a-zA-Z]+(\([^)]*\))?!:|BREAKING CHANGE'` reads in ERE as
  *`^…!:` or `BREAKING CHANGE` anywhere*, because `|` binds loosest. The bare
  words were therefore matched on every line of every commit body: a commit
  that merely mentioned them ("this is explicitly not a BREAKING CHANGE"), or a
  docs commit explaining the convention, jumped from 1.6.1 to 2.0.0. Both
  alternatives are anchored now and the footer requires its colon
  (`BREAKING-CHANGE:` is the synonym the spec allows). Worked through eight
  commit shapes before it went out.
- **A custom deck accepted duplicate cards** — `['5', '5', '8']` produced two
  buttons with the same `data-val`, and because `selectVoteCard()` matches on
  the value, one click lit up both. Now deduped at the door, before the lower
  bound of 2 is checked, so a deck of one card twice is rejected properly. That
  validation was written out twice, by the way (create and change) — exactly
  the pair that had already drifted apart once — and now lives in a single
  `parseCustomDeck()` in `config.js`, together with the 10/30/2 limits that by
  that file's own account should have been there all along.

- **The host lost the role to whoever reconnected first** — from a real log of
  21 October: one blip took out every phone *and* the presenter screen within
  the same second, and the room sat still for 61 seconds. The 30-second claim
  window (`masterGraceTimer`) fired while nobody was online, found nobody to
  hand the role to, and gave it up. From that moment the first phone back took
  the role — and because that also overwrites `masterToken`, the real host,
  back three seconds later holding that token, was demoted for good. Twice in
  one session. The window is now re-armed as long as there is nobody to hand
  over to, so a reconnect race no longer decides who runs the session. The gap
  that leaves is closed too: if an absent host's seat does expire, the role
  goes straight to the first connected survivor, same as on a kick. Reproduced,
  then fixed, with three regression tests in `tests/participantGrace.test.js`
  (through an exported `runMasterHandover()`, so the real 30 seconds need not
  be waited out).
- **`[grace]` logged a socket id instead of a name** — `[disconnect]` already
  shows who left, but when a seat expired ten minutes later all it said was
  `eOw2bITUb4GNNe67AACw verwijderd uit room …`, which meant scrolling back to
  the matching `[connect]` to work out who that was.

- **The presenter screen blinked on every room-state** — reproduced in a real
  browser: `renderResults()` threw the result cards away and rebuilt them on
  *every* `room-state`, and a new `.result-card` starts its `flipIn` at
  `opacity: 0`. A rename, a join, a phone reconnecting — events that change
  nothing about the votes — made the whole grid fade out and flip back in,
  measured at 0.00 opacity for two frames followed by half a second of
  animation. The more people in the room, the more of those room-states, which
  is why it stands out at four people. Three things changed: the cards and the
  participants list are now updated by id instead of rebuilt, the flip hangs on
  a class the grid only gets on a *fresh* reveal (so the reveal theatre itself
  survives, round two included), and `watch-room` no longer broadcasts to the
  whole room — a screen owns no state, so there was nothing to report. That
  same rebuilding was on the participants' card deck too: every vote by a
  teammate replaced your cards while you were reaching for them.
- **The participants list lost its own state** — through the same rebuilding,
  the kick button vanished from under a hovering mouse (it is on `:hover`) and
  an expanded chip on a phone snapped shut as soon as anyone voted.
- **Animations on a large screen** — the three drifting, 80px-blurred orbs are
  held still on the presenter screen: every `.glass` panel above them has a
  `backdrop-filter`, and a moving background has to be re-blurred for each
  panel every frame. Beyond that, the app now respects `prefers-reduced-motion`
  for everything that loops forever.
- **The result cards' stagger died after ten cards** — ten hand-written
  `nth-child` rules; card eleven and beyond flipped in with no delay at all.
  The index now travels as a custom property, capped at 600ms.
- **The spectator preference was global** — one `scrum_is_spectator` in
  localStorage followed you into the next room, and because the reconnect
  replays that value, a stale `true` could wipe the vote the grace period had
  just handed back. Now per room, like the session token.

- **Socket hardening** — safe dispatch, null-prototype store,
  `normalizeRoomId()` (PR #5).
- **Dependency updates** — express 5, supertest 7 (PR #6).
- **Documentation and diagram corrections** (PR #7).
- **Participant buttons on hover only**, with a touch fallback (PR #8).
- **CI runs the test suite** on Node 26, and blocks the Docker build on a
  failure.
- **Everything on the latest versions** — Node 26 (Dockerfile, CI, `engines`),
  `actions/setup-node@v7`.
- **Dead i18n keys cleaned up** (`stat-consensus`, `stat-most-picked`,
  `stat-total-votes`).
- **Auto-reveal** — optionally reveal automatically once everyone has voted.
- **Rate limiting on the REST endpoints** — per-IP limiter (60 req/min) on
  `/api/*`; `/health` stays exempt so the Docker healthcheck is never hit.
- **Better room-code alphabet** — Crockford Base32 (32 characters, no I/L/O/U),
  crypto-random with no modulo bias, ~64x more combinations than the old
  hex-only alphabet. The `uuid` dependency is no longer needed and was removed.
- **Frontend tests** — `computeVoteStats` (out of `render-results.js`),
  `escHtml`, `generateRoomId`/`normalizeRoomId` and the rate limiter are now
  all tested on their own as pure functions (no jsdom needed).
- **Personal reconnect grace** — a participant who disconnects (screen off, for
  instance) is no longer removed immediately, but kept as "away" for 10 minutes
  (override with `PARTICIPANT_GRACE_MINUTES`) with vote and role intact;
  reconnecting restores the seat at once. The SM can still kick an away
  participant immediately; transferring master to an away participant is
  refused.
- **Identity through a session token** — recognising people by name was
  replaced by a 128-bit token per browser per room
  (`src/utils/sessionToken.js`). That closed two holes at once: two people
  called "Jan" were treated as one person, and the SM role could be taken over
  by simply typing the SM's name.
- **Version number in the options modal** — from `package.json`, via
  `/api/config`.
- **Consensus animation on a unanimous vote** — a confetti burst
  (dependency-free, CSS+JS) when every voter picks exactly the same card;
  respects `prefers-reduced-motion` and fires exactly once per reveal. A
  personal "no fun mode" toggle in the options modal (localStorage, per device)
  turns it off.
- **No more `join-room` on every tab focus** — the `visibilitychange` handler
  now only brings a dropped connection back up. While the socket is connected
  the server still holds the seat, so there was nothing to restore. Re-joining
  lives in one place now: `socket.on('connect')` in `room-page.js`, which
  catches both the automatic reconnect and a manual `.connect()` — where the
  old `socket.io.on('reconnect')` covered only the first.
- **The log now shows whether anything was estimated** — `[reveal]` with the
  number of voters, `[reset]`, `[change-deck]` with the deck type, and
  `[auto-reveal]` from `applyAutoReveal()` itself so all five call paths are
  covered. `[join]` shows how many people are in the room and `[disconnect]`
  shows the name plus whether it was the SM. Individual votes are deliberately
  not logged.
- **A socket only where one is needed** — the index page connects only when you
  actually create a room (`autoConnect: isRoomPage || isPresenterPage`), no
  longer on every page load. Saves a stream of connect/disconnect pairs in the
  log from visitors who only had a look.
- **The presenter screen as its own entry point** — a presenter screen is no
  longer a participant but a *display*: it joins with `watch-room`, lands in
  `room.displays` instead of `room.participants`, and so falls outside every
  vote calculation automatically. It does drive the room (reveal, new round,
  deck, story title, auto-reveal) through one predicate, `canControlRoom()` —
  that is where the facilitator stands, after all. A new third tab, "Present",
  opens a screen for an existing room by code. Several screens on one room are
  fine, because a display owns no state. The host is an ordinary voter from now
  on — anyone who does not want to vote switches themselves to spectator.
- **Creating a room asks where you are taking part** — "on my phone or another
  device" (the default) turns this screen into the presenter screen; "on this
  device" asks for a name and seats you straight away through
  `room.html?id=…&autojoin=1`. A URL parameter rather than a stored flag, so it
  cannot linger and fire again on an unrelated visit later.
- **An unattended room lives 30 minutes** — `RECONNECT_GRACE_PERIOD_MS` from 15
  to 30 minutes, and the timer only starts once nothing is attached any more:
  no connected participant *and* no presenter screen. So a team going to lunch
  with the screen still up does not lose the room. `deleteRoom()` told nobody;
  `closeRoom()` now sends `room-closed` to the screens still watching first.
- **Presenter layout straightened out** (PR #27) — the QR folded itself away as
  soon as anyone joined, after which a `:has()` rule squeezed the entire side
  column from 260px to 180px, including the buttons that happened to live there
  too: crooked alignment, an overflowing deck row and a scrollbar underneath.
  The columns are fixed now and placed explicitly (a hidden participants panel
  otherwise pushed the cards into its track). Participants on the left and the
  controls on the right, same as on the room page.
- **Presenter controls ordered by how often you touch them** (PR #27) — reveal
  and new round sit in the header next to the gear and so always stay put;
  auto-reveal and the card deck moved into the options modal (changing the deck
  wipes every vote, which does not belong next to the cards); the sidebar keeps
  only the invitation and folds away entirely by hand. Nothing collapses itself
  based on the number of participants any more.
