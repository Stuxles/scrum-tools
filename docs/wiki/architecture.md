# Architecture

The app is a single Node.js process with Express and Socket.IO. Rooms are plain objects in memory (`src/store/rooms.js`), so there is no database to install. The price is that a restart ends every session.

All server settings, limits and timers are in `src/config.js`.

## Frontend

The browser loads plain JavaScript modules. There is no framework and no build step. `main.js` looks at the page it is on and starts the matching controller.

```mermaid
graph LR
    Main["main.js"] --> Index["pages/index-page.js"]
    Main --> Room["room/room-page.js"]
    Main --> Presenter["pages/presenter-page.js"]

    Room --> RoomParts["Room page only<br/>join-flow, host-controls, room-options,<br/>story-title, render-voting, slot-machine"]
    Room & Presenter --> Shared["Both pages<br/>render-users, render-results, qr-module,<br/>quick-actions, history, shared-controls"]
    Index & RoomParts & Shared --> Utils["utils/<br/>i18n, toast, modal, preferences, stats, ..."]
```

`room-page.js` and `presenter-page.js` each hold the latest room state and pass it to their parts on every update.

The server imports three files from `public/js`: `config.js` for the app name, `utils/roomCode.js` to read room codes, and `utils/stats.js` to decide who counts as a voter. Sharing them keeps the browser and the server from disagreeing. These files must not use browser APIs.

`src/utils/gzipStatic.js` serves the HTML, CSS and JavaScript gzipped. Fonts are in `public/fonts`, and browsers may cache them for 30 days.

## REST API

| Endpoint | Returns |
| :--- | :--- |
| `GET /health` and `GET /api/health` | `{ status: 'ok' }`, for the Docker health check |
| `GET /api/config` | App name and version |
| `GET /api/rooms/:id` | Whether the room exists, its name and its theme |
| `GET /api/rooms/:id/history` | Every revealed round, with names and votes |
| `GET /api/rooms/:id/qr` | QR code as a data URL, and the link in it. `?theme=` sets the colours, `?baseUrl=` the address |

A `baseUrl` only counts when its host is the one the request came in on, or that of `PUBLIC_URL`. Otherwise anyone could have the server make a QR code for a site of their choice.

There are no accounts, so anyone with the room code can use these endpoints.

## Keeping votes hidden

Before the reveal, the server never sends a vote to anyone but the person who cast it. Developer tools or a script will not show more. Every room update goes through `sanitizeRoom(room, viewerSocketId)`:

```mermaid
flowchart TD
    Room["Room in memory, with every vote"] --> Check{"Round revealed,<br/>or the viewer's own vote?"}
    Check -->|yes| Show["vote: '13'"]
    Check -->|no| Hide["vote: null<br/>hasVoted: true or false"]
    Show & Hide --> Packet["room-state for this viewer"]
```

A presenter screen is no participant and has no vote of its own, so it sees no votes until the reveal. Reconnect tokens and the address of whoever created the room are never part of the room state.

## What protects the server

### Limits

| What | Limit | Where |
| :--- | :--- | :--- |
| Socket events | 35 per second per connection | `src/socket/index.js` |
| REST requests | 300 per minute per address | `src/routes/api.js` |
| REST requests for one room | 120 per minute per address and room | `src/routes/api.js` |
| Rooms | 100, and 20 per address | `handleCreateRoom` |
| People in a room | 50 | `handleJoinRoom` |
| Presenter screens on a room | 5 | `handleWatchRoom` |

The last three rows can be changed with [environment variables](../../README.md#settings). The rate limits count in fixed windows.

A blocked REST request gets a `429` with a `Retry-After` header. The REST limits come in two layers because a whole office can share one address. The limit per room is the one that matters in practice, and it keeps teams in different rooms out of each other's way. `/health` is registered before the limits, so the Docker health check is never blocked.

Behind a reverse proxy every client seems to have the proxy's address until `TRUST_PROXY` is set. Use the number of proxies. `true` reads the first entry of `X-Forwarded-For`, which a client can make up unless the first proxy overwrites the header.

### Which sites may connect

Only the app's own pages, and the origins in `CORS_ORIGIN`, can open a socket. Otherwise any web page a team member had open could create rooms from their browser. Browsers do not apply CORS to WebSockets, so `src/utils/requestOrigin.js` checks the `Origin` header itself during the handshake. A client without that header is not a web page and is let in, because it could send any value anyway.

### Broken messages

One bad message must not take down the process, because that would end every room on the server. In `src/socket/index.js` every event goes through the same wrapper:

```javascript
const on = (event, handler) => {
  socket.on(event, (data = {}) => {
    try {
      handler(data || {});
    } catch (err) {
      logError(`handler:${event}`, socket.id, err);
      socket.emit('error', { message: 'Something went wrong. Please try again.' });
    }
  });
};
```

- A missing or `null` payload becomes `{}`.
- An error in a handler is logged, and only the sender gets a message.
- `rooms` is created with `Object.create(null)`. A room code like `__proto__` therefore finds nothing.
- Every handler runs the room code through `normalizeRoomId()`, which trims it, makes it uppercase, and reads O as 0 and I or L as 1.

`tests/robustness.test.js` sends every event with missing, `null` and prototype-key payloads and checks that the server keeps running.
