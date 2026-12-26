# Scrum Poker

Planning poker for a team in one room, on a call, or both. Put the session on a big screen, let everyone scan the QR code and vote on their own phone. No accounts and no database.

The interface is in Dutch and English. It starts in Dutch, and the NL/EN button switches it without a reload.

![The presenter screen after a reveal: six cards, the average, the median and the spread, with a QR code for latecomers](docs/images/presenter-results.webp)

## How a session goes

1. Open the start page on the laptop that is connected to the big screen and create a room. You land on the **presenter screen**, which shows a large QR code.
2. Everyone scans the code, or types the six-character room code on the start page, and enters a name.
3. The first vote replaces the QR code with the table: one face-down card per voter. The QR code moves to the sidebar for latecomers.
4. Reveal the cards, talk, and start the next round.

The presenter screen runs the session but is not a participant. It has no vote and does not count towards the average. If you run the session, you still vote on your own phone like everyone else.

Without a big screen, choose **On this device** when you create the room. The first person to join is then the host and gets the same controls. To add a screen to an existing room, use the **Present** tab with the room code. A room can have several screens.

| The presenter screen, before the first vote | Voting on a phone | After the reveal |
| :---: | :---: | :---: |
| <img src="docs/images/presenter-lobby.webp" width="480" alt="Presenter screen with a large QR code and the room code"> | <img src="docs/images/phone-voting.webp" width="180" alt="Phone with the Fibonacci deck and the 5 picked"> | <img src="docs/images/phone-results.webp" width="180" alt="Phone with everyone's cards, the average and the median"> |

## What it does

### Voting

- Three decks, or type your own cards. Changing the deck starts a new round.

  | Deck | Cards |
  | :--- | :--- |
  | Standard | 0, 1, 2, 3, 4, 5, 6, 8, 12, 16, 24, 32, 40, ♾️, ❓, ☕ |
  | Fibonacci | 0, 1, 2, 3, 5, 8, 13, 21, 34, 55, 89, ❓, ☕ |
  | T-shirt | XS, S, M, L, XL, XXL, ❓, ☕ |

- Tap your card again to take it back. Until the reveal, others only see that you voted.
- Anyone can switch to spectator and watch without voting.
- If your phone locks or the Wi-Fi drops, your seat and vote are kept for ten minutes. A card you pick while offline is sent once you are back.
- The page keeps your phone awake during a session. Browsers only allow this over HTTPS or on `localhost`, so it does not work on a plain `http://192.168.x.x` address.

### Results

- Average, median and a bar chart, plus one line on how far apart the team is. The lowest and highest cards are marked.
- Someone who was too late can still add a card after the reveal. A card that is already on the table cannot be changed.
- The options list every revealed round and copy them as a Markdown table.
- For GitLab, the host or presenter screen can pick the final card and copy quick actions such as `/estimate 5h` and `/weight 5` to paste into the issue. You can edit the template in the options.

### Running the session

- Reveal, new round, deck, issue title and auto-reveal work from the presenter screen and from the host's own device. Both can also remove someone.
- `R` reveals and `N` starts a new round.
- After a reveal, every participant gets a **Next round** button too. The host and the presenter screen can undo a new round, votes included.

### Themes

There are seven: Classic and Flow (each in light and dark), Card table, Paper and Blueprint. Random picks one for you. Participants see the theme of the presenter screen unless they choose their own. The screenshots above use Card table.

| Flow | Paper | Blueprint |
| :---: | :---: | :---: |
| ![Presenter screen in the Flow theme](docs/images/theme-flow.webp) | ![Presenter screen in the Paper theme](docs/images/theme-paper.webp) | ![Presenter screen in the Blueprint theme](docs/images/theme-blueprint.webp) |

## Run it with Docker

Every release is published for amd64 and arm64:

```bash
docker run -d --name scrum-poker --restart unless-stopped -p 3000:3000 ghcr.io/stuxles/scrum-tools:latest
```

Or build it from this repository. Set `PUBLIC_URL` in `docker-compose.yml` to your own address first:

```bash
docker compose up -d --build
```

Open the app on an address that phones can reach, such as `http://192.168.1.100:3000`. The QR code points to the address the screen itself was opened on, so a screen on `localhost` gives a code that no phone can use.

Rooms live in memory. Restarting or updating the container ends every active session.

## Run it with Node.js

You need [Node.js](https://nodejs.org/) 26 or newer.

```bash
git clone https://github.com/Stuxles/scrum-tools.git
cd scrum-tools
npm install
npm start
```

The app runs on `http://localhost:3000`. `npm run dev` restarts the server when a file changes.

## Settings

All settings are environment variables, and all are optional.

| Variable | Default | What it does |
| :--- | :--- | :--- |
| `PORT` | `3000` | Port the server listens on. |
| `PUBLIC_URL` | detected LAN address | The public address of the app. Pages from this address may always connect, and the startup log shows it. QR codes only fall back to it when a request does not say which host it came in on. |
| `TRUST_PROXY` | off | Number of reverse proxies in front of the app: `1` for nginx or SWAG, `2` for a CDN in front of that. See [Behind a reverse proxy](#behind-a-reverse-proxy). Also accepts the other [values Express knows](https://expressjs.com/en/guide/behind-proxies.html). |
| `CORS_ORIGIN` | own pages only | Other sites that may connect, separated by commas, for example `https://wiki.example.com`. `*` allows every site. |
| `PARTICIPANT_GRACE_MINUTES` | `10` | How long someone who dropped off keeps their seat and vote. |
| `MAX_ROOMS` | `100` | Most rooms at once. `0` removes the limit, which is fine on a trusted network but not on the open internet. |
| `MAX_ROOMS_PER_IP` | `20` | Most rooms per client address, so one visitor cannot take every room. Behind a proxy this needs `TRUST_PROXY`. `0` removes the limit. |
| `MAX_PARTICIPANTS_PER_ROOM` | `50` | Most people in one room. Someone who already has a seat can always come back. `0` removes the limit. |
| `MAX_DISPLAYS_PER_ROOM` | `5` | Most presenter screens on one room. `0` removes the limit. |
| `LOG_LEVEL` | `info` | `debug`, `info`, `warn`, `error` or `silent`. |
| `LOG_FORMAT` | `text` | `json` writes one JSON object per line. The startup banner stays plain text. |
| `NO_COLOR` | unset | Any value turns off colours in the log. |
| `APP_NAME` | `Scrum Poker` | Name in the startup log and in `/api/config`. |
| `NODE_ENV` | unset | Standard Node.js setting. The Docker image sets it to `production`. |

The name shown in the pages comes from `public/js/config.js`. Change `APP_NAME` there to rename the app everywhere.

## Behind a reverse proxy

The app uses WebSockets, so the proxy has to pass on the upgrade headers. Without them the app still works, but it falls back to HTTP polling, which makes more requests and drops more easily. For nginx:

```nginx
location / {
    proxy_pass         http://127.0.0.1:3000;
    proxy_http_version 1.1;

    # Required for WebSockets.
    proxy_set_header   Upgrade    $http_upgrade;
    proxy_set_header   Connection "upgrade";

    proxy_set_header   Host              $host;
    proxy_set_header   X-Real-IP         $remote_addr;
    proxy_set_header   X-Forwarded-For   $proxy_add_x_forwarded_for;
    proxy_set_header   X-Forwarded-Proto $scheme;

    # Keeps a quiet presenter screen connected.
    proxy_read_timeout 1h;
    proxy_send_timeout 1h;
}
```

Then set `TRUST_PROXY=1`. Without it, everyone shares the proxy's address and therefore one rate limit.

**Do not use `TRUST_PROXY=true` with this configuration.** nginx adds the real address to the end of `X-Forwarded-For`, while `true` reads the first entry, which a client can make up. Leave `TRUST_PROXY` off when there is no proxy, for the same reason.

If the proxy changes the `Host` header, set either `TRUST_PROXY` or a `PUBLIC_URL` that matches the public address. Otherwise the server refuses the connection.

Restarting the proxy disconnects everyone for a moment, but the rooms stay and people get their seat back by themselves. `nginx -s reload` is gentler than a restart.

## Development

```bash
npm test
```

The tests use the test runner built into Node.js. GitHub Actions runs them on every pull request, and the Docker image is only built when they pass.

The backend is Express and Socket.IO. The frontend is plain HTML, CSS and JavaScript modules, without a framework or build step. Fonts are served by the app itself, so the pages load nothing from other sites.

[CLAUDE.md](./CLAUDE.md) has the rules for commits and pull requests: the commit type decides the next version number. Ideas and finished work are in [todo.md](./todo.md).

The technical documentation is in [docs/wiki](./docs/wiki/index.md):

- [Architecture](./docs/wiki/architecture.md): how the parts fit together, and what protects the server
- [Room lifecycle](./docs/wiki/lifecycle.md): reconnecting, timers and when a room is deleted
- [Socket events](./docs/wiki/socket-flows.md): what the browser and server send each other
- [Roles and permissions](./docs/wiki/roles.md): who may do what, and who counts as a voter
- [File structure](./docs/wiki/file-structure.md): what each file is for

## Credits

Built with the help of Google Antigravity (Gemini) and Claude Code.
