# Scrum Poker technical wiki

How the app works on the inside. To install or configure it, see the [README](../../README.md).

- [Architecture](./architecture.md): how the parts fit together, how votes stay hidden, and what protects the server
- [Room lifecycle](./lifecycle.md): reconnecting, timers and when a room is deleted
- [Socket events](./socket-flows.md): what the browser and server send each other
- [Roles and permissions](./roles.md): who may do what, and who counts as a voter
- [File structure](./file-structure.md): what each file is for

## Overview

One Node.js process serves the pages and keeps every room in memory. The browser uses REST for a few lookups and Socket.IO for everything that happens in a room.

```mermaid
graph TD
    subgraph Browser
        Start["Start page<br/>index-page.js"]
        Room["Room page, on a phone<br/>room-page.js"]
        Screen["Presenter screen<br/>presenter-page.js"]
    end

    subgraph Server["Node.js server"]
        Api["REST API<br/>src/routes/api.js"]
        Socket["Socket.IO<br/>src/socket/index.js"]
        Handlers["Event handlers<br/>src/socket/handlers/"]
        Store["Rooms in memory<br/>src/store/rooms.js"]
        Broadcast["Broadcast<br/>src/utils/broadcast.js"]
    end

    Start & Room & Screen -->|"room info, QR code, round history"| Api
    Start -->|"create-room"| Socket
    Room -->|"join-room, vote, ..."| Socket
    Screen -->|"watch-room, reveal, ..."| Socket

    Api -->|"reads"| Store
    Socket --> Handlers
    Handlers -->|"change"| Store
    Handlers --> Broadcast
    Broadcast -->|"room-state, filtered per viewer"| Room & Screen
```
