# File structure

The server is in `server.js` and `src/`, the pages are in `public/`. The browser gets the files in `public/` as they are, because there is no build step.

```text
├── server.js                    Starts Express and Socket.IO
├── Dockerfile
├── docker-compose.yml
├── package.json                 Version, dependencies, npm scripts
├── README.md                    What it is, how to run and configure it
├── CLAUDE.md, AGENTS.md         Working rules for this repository
├── todo.md                      Ideas and finished work
│
├── .github/
│   ├── workflows/
│   │   ├── docker-build.yml     Tests, version bump, release and Docker image
│   │   └── pr-title-check.yml   Checks that a PR title is a Conventional Commit
│   ├── scripts/
│   │   └── release-notes.js     Writes the text of a GitHub release
│   └── pull_request_template.md
│
├── docs/wiki/                   This documentation
│
├── src/
│   ├── config.js                All settings: environment variables, limits, timers, decks
│   ├── routes/
│   │   └── api.js               REST API: health, config, room info, history, QR code
│   ├── socket/
│   │   ├── index.js             Connects events to handlers, event limit, error handling
│   │   └── handlers/
│   │       ├── roomHandlers.js        Creating, joining and watching a room, changing your name
│   │       ├── voteHandlers.js        Voting and spectating
│   │       ├── smHandlers.js          Reveal, new round, undo, deck, title, auto-reveal, theme
│   │       ├── masterHandlers.js      Taking, handing over and losing the host role
│   │       └── connectionHandlers.js  Disconnects, expired seats, removing someone
│   ├── store/
│   │   └── rooms.js             The rooms, and what may be sent to whom
│   └── utils/
│       ├── autoReveal.js        Revealing a round, by hand or automatically
│       ├── broadcast.js         Sends the room state to everyone in a room
│       ├── cleanText.js         Trims and shortens text from users
│       ├── clientIp.js          The client's address behind a proxy
│       ├── gzipStatic.js        Serves HTML, CSS and JavaScript gzipped
│       ├── logger.js            Log lines, as text or JSON
│       ├── rateLimiter.js       Request limit for the REST API
│       ├── requestOrigin.js     Which web pages may connect
│       ├── roomId.js            Creates and reads room codes
│       ├── roomLifecycle.js     When a room is deleted
│       └── sessionToken.js      Tokens to recognise returning clients
│
├── public/
│   ├── index.html               Start page: create, join or present a room
│   ├── room.html                Room page, where people vote
│   ├── presenter.html           Presenter screen
│   ├── style.css                Layout, and the Classic theme
│   ├── themes.css               Flow, Card table, Paper and Blueprint
│   ├── fonts.css, fonts/        Fonts and their licences
│   ├── icons.svg                Line icons
│   └── js/
│       ├── config.js            App name, shared with the server
│       ├── main.js              Starts the right page
│       ├── theme.js             Theme picker and the room's theme
│       ├── pages/
│       │   ├── index-page.js      Start page
│       │   └── presenter-page.js  Presenter screen
│       ├── room/
│       │   ├── room-page.js       Room page: holds the room state and updates the parts
│       │   ├── join-flow.js       Asking for a name, joining and rejoining
│       │   ├── host-controls.js   Host panel
│       │   ├── room-options.js    Your name, your role, taking the host role, leaving
│       │   ├── story-title.js     Issue title
│       │   ├── render-voting.js   The cards to vote with
│       │   ├── slot-machine.js    Easter egg
│       │   ├── render-users.js    Participants list        (also on the presenter screen)
│       │   ├── render-results.js  Cards and statistics     (also on the presenter screen)
│       │   ├── qr-module.js       QR code                  (also on the presenter screen)
│       │   ├── history.js         Rounds so far            (also on the presenter screen)
│       │   ├── quick-actions.js   GitLab quick actions     (also on the presenter screen)
│       │   └── shared-controls.js Deck picker, undo, shortcuts, personal options (also there)
│       └── utils/
│           ├── cardFace.js        How a card looks: its text, or a drawn mark
│           ├── clipboard.js       Copying, also on plain HTTP
│           ├── confetti.js        Confetti
│           ├── customDeck.js      Reads the field for your own cards
│           ├── escHtml.js         Escapes HTML
│           ├── fieldError.js      Error text under a form field
│           ├── i18n.js            All texts in Dutch and English
│           ├── icons.js           Draws an icon from icons.svg
│           ├── keepFocus.js       Moves focus to a heading when its button goes away
│           ├── konami.js          Recognises the Konami code
│           ├── modal.js           Dialogs: focus, Escape, confirming
│           ├── preferences.js     What the browser remembers: name, tokens, options
│           ├── quickActions.js    Suggested card and template for the quick actions
│           ├── roomCode.js        Reads a typed room code, shared with the server
│           ├── roundHistory.js    Rounds as a Markdown table
│           ├── stats.js           Statistics and who counts as a voter, shared with the server
│           ├── toast.js           Short messages
│           └── wakeLock.js        Keeps the screen on
│
└── tests/                       Run with npm test
    ├── support/socketServer.js  A real server with real clients, for the socket tests
    └── *.test.js
```

## Tests

| File | What it covers |
| :--- | :--- |
| `api.test.js` | REST API, including which addresses a QR code may point to |
| `bugfixes.test.js` | Bugs found in earlier reviews, each as the situation that caused it |
| `clientIp.test.js` | The client's address behind one or more proxies |
| `config.test.js` | Settings, decks, room themes, and that both languages have the same texts |
| `gzipStatic.test.js` | Gzipped files, and that no page loads anything from another site |
| `i18n.test.js` | Texts per theme, and that the text in the HTML matches the translations |
| `konami.test.js` | Recognising the Konami code |
| `lateVote.test.js` | Votes after the reveal, people with the same name, how far votes are apart |
| `logger.test.js` | Log format, colours, levels and cleaning up user input |
| `participantGrace.test.js` | Keeping a seat, coming back, and the host role after an outage |
| `preferences.test.js` | Escaping HTML, and the personal options |
| `presenter.test.js` | Presenter screens, how long they hold a room, and the room's theme |
| `qrModule.test.js` | Fetching the QR code |
| `quickActions.test.js` | Suggested card and template for GitLab |
| `rateLimiter.test.js` | REST request limit |
| `releaseNotes.test.js` | Text of a GitHub release |
| `requestOrigin.test.js` | Which sites may connect |
| `robustness.test.js` | Broken and hostile messages |
| `roomId.test.js` | Creating and reading room codes |
| `roundHistory.test.js` | Which rounds are kept, and the Markdown table |
| `serverMessages.test.js` | Every server error reaches a Dutch user in Dutch |
| `socket.test.js` | Whole sessions with real connections |
| `socketRateLimit.test.js` | Event limit per connection |
| `stats.test.js` | Average, median, agreement and disagreement |
| `store.test.js` | Hiding votes and deleting rooms |
| `theme.test.js` | Theme choice, Random, and the copy of the theme list in each page |
| `undoRound.test.js` | Undoing a new round |
| `voting.test.js` | Voting and spectating, one rule per test |
