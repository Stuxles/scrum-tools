# Room lifecycle

Rooms only exist in memory. The timers below remove abandoned rooms, but leave enough time to survive a locked phone, a dropped connection or a lunch break.

| Timer | Length | Starts when | What happens at the end |
| :--- | :--- | :--- | :--- |
| Seat (`PARTICIPANT_GRACE_MS`) | 10 minutes | someone disconnects | their seat and vote are removed |
| Host role (`MASTER_GRACE_MS`) | 30 seconds | the host disconnects while others are present | someone else becomes host |
| Empty room (`RECONNECT_GRACE_PERIOD_MS`) | 30 minutes | the room is created, or the last participant leaves | the room is deleted |
| Screens only (`SCREEN_ONLY_ROOM_MS`) | 2 hours | same moment as the empty room | the room is deleted, even with a screen attached |
| Cleanup (`ROOM_CLEANUP_INTERVAL_MS`) | 24 hours | the room is created | the room is deleted if nobody has a seat, otherwise checked again after 24 hours |

All of them are in `src/config.js`. Only the first can be changed from outside, with `PARTICIPANT_GRACE_MINUTES`.

## The life of a room

```mermaid
flowchart LR
    New(["create-room"]) --> Empty["Nobody connected"]
    Empty -->|"someone joins"| InUse["In use"]
    InUse -->|"last participant disconnects"| Empty
    Empty -->|"a timer from the table ends"| Deleted(["Deleted"])
```

## Rounds

```mermaid
flowchart LR
    Voting["Voting<br/>cards can be picked,<br/>changed and taken back"]
    Revealed["Revealed<br/>a missing card can be added"]
    Voting -->|"reveal or auto-reveal"| Revealed
    Revealed -->|"new round or another deck"| Voting
    Voting -->|"undo the new round"| Revealed
```

`startNewRound()` in `src/store/rooms.js` clears every vote and adds one to `room.round`. A client uses that number to tell whether a card picked while offline still belongs to the current round.

At the reveal the server stores who voted what in `room.results`. The results on screen come from that copy, so someone who leaves during the discussion does not change the outcome.

A new round moves the revealed one to `room.history`, which keeps at most 200 rounds, and clears the issue title. The previous round can be brought back with `undo-reset` until the next reveal or deck change. If the round was reset before it was revealed, cards picked since then are kept.

## When someone drops off

A phone that locks its screen usually loses its connection. The seat therefore stays for ten minutes:

1. On a disconnect the participant is marked as away. Their vote, role and spectator setting stay, and others see them dimmed in the list.
2. If they had voted, the vote still counts. If they had not, the round no longer waits for them.
3. When they come back, the browser sends the token it got on the first join. `handleJoinRoom` finds the seat with that token and moves it to the new connection.
4. If they do not return in time, `expireParticipantGrace()` removes the seat.

The host or a presenter screen can remove someone who is away without waiting for the timer.

A client can be back before the server has noticed that the old connection is gone. The token then still finds the seat, and the old connection is closed with `kicked` and `reason: 'superseded'`. This also happens when you open the room in a second tab: the first tab says that you moved.

The name is never used to recognise someone. [Roles and permissions](./roles.md#how-the-server-recognises-you) explains why.

A card picked while offline stays on the phone and is sent after rejoining, unless a new round has started. If the cards are already on the table it counts as a late vote, but it cannot change an earlier one.

## When the host drops off

If others are still present, the role stays reserved for 30 seconds (`masterGraceTimer`). The host gets it back by returning with their token. Anyone else can take it at any time with `claim-master`.

After 30 seconds the role goes to the first participant who is connected. There are two exceptions:

- With a presenter screen attached, nobody gets the role. The screen already runs the room.
- With nobody connected, the claim stays open and is checked again every 30 seconds, until the host's own seat expires. This way an outage that hits the whole room does not give the role to whoever is back first.

When the last presenter screen leaves a room without a host, the same 30 seconds apply before a participant gets the role. That leaves time to reload the screen.

## When everyone is gone

The 30-minute countdown starts when the last connected participant leaves, also with a presenter screen still attached. A new room starts with the same countdown, because creating a room seats nobody.

Joining stops the countdown. Opening a presenter screen does not. When the timer ends, it checks again:

- Someone is connected: nothing happens.
- Only screens are attached, and the last participant left less than two hours ago: the timer is set again for the time that is left.
- Otherwise `closeRoom()` sends `room-closed` to any screens and deletes the room with all its timers.

The two-hour limit covers a long lunch with the screen still on, while a forgotten screen does not hold a room all day.

A seat lasts 10 minutes and the room 30. Someone who returns after 20 minutes finds the room still there, but gets a new seat without a vote. The code stays valid across a break, which is the point of the longer timer.

## The 24-hour cleanup

`scheduleRoomCleanup()` in `src/utils/roomLifecycle.js` is the safety net. It ignores presenter screens. A room where someone still has a seat is kept and checked again a day later, so a long workshop is not cut off.
