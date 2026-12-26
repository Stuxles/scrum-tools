# Socket events

Everything that happens in a room goes over Socket.IO. The browser sends an event, the server changes the room and then sends the new `room-state` to everyone. Each viewer gets their own version, [without the votes they may not see yet](./architecture.md#keeping-votes-hidden).

## All events

### From the browser

Every event except `create-room` carries a `roomId`.

| Event | Other fields | Handler |
| :--- | :--- | :--- |
| `create-room` | `deckType`, `customCards`, `roomName`, `theme` | `roomHandlers.js` |
| `join-room` | `name`, `isSpectator`, `sessionToken` | `roomHandlers.js` |
| `watch-room` | | `roomHandlers.js` |
| `update-name` | `name` | `roomHandlers.js` |
| `vote` | `vote`, or `null` to take it back | `voteHandlers.js` |
| `toggle-spectator` | `isSpectator` | `voteHandlers.js` |
| `reveal`, `reset`, `undo-reset` | | `smHandlers.js` |
| `change-deck` | `deckType`, `customCards` | `smHandlers.js` |
| `update-story-title` | `storyTitle` | `smHandlers.js` |
| `toggle-auto-reveal` | `autoReveal` | `smHandlers.js` |
| `set-room-theme` | `theme` | `smHandlers.js` |
| `claim-master` | | `masterHandlers.js` |
| `sm-transfer-master` | `targetId` | `masterHandlers.js` |
| `kick-user` | `targetId` | `connectionHandlers.js` |

[Roles and permissions](./roles.md#who-may-do-what) lists who may send what. In most cases the server ignores an event the sender is not allowed to send.

### From the server

| Event | Sent to | Contents |
| :--- | :--- | :--- |
| `room-created` | the creator | `roomId` |
| `room-joined` | whoever joined | `room`, `isMaster`, `sessionToken` |
| `room-watched` | the new screen | `room` |
| `room-state` | everyone in the room | `room` |
| `round-started` | the host and all screens | `by`: who started it, or `null` for yourself or a screen |
| `became-master` | the new host | |
| `kicked` | whoever was removed | `reason: 'superseded'` when their seat moved to another tab |
| `room-closed` | all screens, and whoever joins or watches a room that does not exist | `roomId` |
| `error` | the sender | `message`, in English. The browser translates it |

## A round

```mermaid
sequenceDiagram
    autonumber
    participant P as Presenter screen
    participant S as Server
    actor A as Anna
    actor B as Bob

    Note over P,S: Set up
    P->>S: create-room { deckType, roomName, theme }
    S-->>P: room-created { roomId }
    Note over P: opens /presenter.html?id=roomId
    P->>S: watch-room { roomId }
    S-->>P: room-watched { room }

    Note over S,B: Join
    A->>S: join-room { roomId, name }
    S-->>A: room-joined { room, isMaster: false, sessionToken }
    S-->>P: room-state
    B->>S: join-room { roomId, name }
    S-->>B: room-joined { room, isMaster: false, sessionToken }
    S-->>P: room-state
    S-->>A: room-state

    Note over P,B: Vote
    A->>S: vote { roomId, vote: '8' }
    S-->>A: room-state (Anna: '8')
    S-->>B: room-state (Anna: has voted)
    S-->>P: room-state (Anna: has voted)

    Note over P,B: Reveal. Bob has not voted yet
    P->>S: reveal { roomId }
    S-->>P: room-state (Anna: '8')
    S-->>A: room-state (Anna: '8')
    S-->>B: room-state (Anna: '8')
    B->>S: vote { roomId, vote: '13' }
    Note over S: a missing card may still be added
    S-->>P: room-state (Anna: '8', Bob: '13')
    S-->>A: room-state (Anna: '8', Bob: '13')
    S-->>B: room-state (Anna: '8', Bob: '13')

    Note over P,B: Next round. After a reveal anyone may start it
    A->>S: reset { roomId }
    S-->>P: room-state (no votes)
    S-->>A: room-state (no votes)
    S-->>B: room-state (no votes)
    S-->>P: round-started { by: 'Anna' }
    Note over P: message with an undo button, for 10 seconds
    opt Started by accident
        P->>S: undo-reset { roomId }
        S-->>P: room-state (the votes are back)
        S-->>A: room-state (the votes are back)
        S-->>B: room-state (the votes are back)
    end
```

Without a presenter screen, Anna would have been the host because she joined first. She would then get `isMaster: true` and could send `reveal` herself.

With auto-reveal on, the server reveals as soon as everyone it is waiting for has voted.

## Removing someone

```mermaid
sequenceDiagram
    autonumber
    actor H as Host or presenter screen
    participant S as Server
    actor T as Target

    Note over H: confirms in a dialog
    H->>S: kick-user { roomId, targetId }
    Note over S: sender may control the room,<br/>target sits in it and is not the sender
    S-->>T: kicked
    Note over S: seat and vote are removed
    S-->>H: room-state, also to everyone else
    Note over T: shows a message and goes to the start page after 2 seconds
```

A kick has no grace period: the seat is gone at once. The person can join again with the room code, but as a new participant.

## Watching instead of voting

```mermaid
sequenceDiagram
    autonumber
    actor P as Participant
    participant S as Server
    actor O as Everyone else

    Note over P: remembered on this device, per room
    P->>S: toggle-spectator { roomId, isSpectator: true }
    Note over S: the vote is cleared.<br/>With auto-reveal on, this can complete the round
    S-->>P: room-state
    S-->>O: room-state
```

The choice is stored as `scrum_spectator_<ROOMID>` in `localStorage`, so it survives a reconnect and does not carry over to other rooms. The host can do this too.

## Changing host

```mermaid
sequenceDiagram
    autonumber
    actor H as Host
    participant S as Server
    actor P as Participant

    alt The host hands it over
        H->>S: sm-transfer-master { roomId, targetId }
        Note over S: the target has to be connected
        S-->>P: became-master
    else A participant takes it
        P->>S: claim-master { roomId }
        S-->>P: became-master
    else The host drops off
        H--xS: disconnect
        Note over S: the role is reserved for 30 seconds
        alt The host is back in time
            H->>S: join-room { roomId, name, sessionToken }
            S-->>H: room-joined { room, isMaster: true, sessionToken }
        else Not back, and no presenter screen
            Note over S: first connected participant
            S-->>P: became-master
        end
    end
    S-->>P: room-state, also to everyone else
```

Taking the role needs no permission from the current host. [Room lifecycle](./lifecycle.md#when-the-host-drops-off) has the details of the 30 seconds.

## The room's theme

Participants see the theme of the presenter screen, unless they picked one themselves. That choice is made and remembered on their own device (`hasOwnChoice()` in `public/js/theme.js`). The server does not know about it.

```mermaid
sequenceDiagram
    autonumber
    participant P as Presenter screen
    participant S as Server
    actor A as Participant

    P->>S: create-room { theme }
    Note over S: stored as room.theme, 'dark' if unknown
    P->>S: set-room-theme { roomId, theme }
    S-->>P: room-state
    S-->>A: room-state
    Note over A: follows it, unless they picked their own
```

- While a screen is attached, only a screen can change the room's theme. Without one, the host's choice sets it.
- `GET /api/rooms/:id` returns the theme too, so the room page already has the right look while it asks for a name.
- Picking a theme on the start page or presenter screen is a choice for the room and is not saved as your own.
- On the room page the list starts with **Room theme**. Picking it means following the room again.
- Random is not a room theme. The screen picks one at random and sends that.
