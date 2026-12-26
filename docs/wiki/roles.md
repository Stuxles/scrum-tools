# Roles and permissions

Running the session, voting and showing it on a big screen are separate things here. You can control the session from the big screen and still vote on your own phone.

- **Host**, also called Scrum Master: a participant who can also run the session
- **Voter**: a participant
- **Spectator**: a participant who does not vote
- **Presenter screen**: shows the session and can run it, but is not a participant

## Who may do what

| | Host | Voter | Spectator | Presenter screen |
| :--- | :---: | :---: | :---: | :---: |
| Vote | ✅ | ✅ | ❌ | ❌ |
| Switch between voting and watching | ✅ | ✅ | ✅ | ❌ |
| Take the host role (`claim-master`) | already has it | ✅ | ✅ | ❌ |
| Reveal (`reveal`) | ✅ | ❌ | ❌ | ✅ |
| Start a new round (`reset`) | ✅ | after the reveal | after the reveal | ✅ |
| Undo a new round (`undo-reset`) | ✅ | ❌ | ❌ | ✅ |
| Change the deck, issue title or auto-reveal | ✅ | ❌ | ❌ | ✅ |
| Remove a participant (`kick-user`) | ✅ | ❌ | ❌ | ✅ |
| Hand over the host role (`sm-transfer-master`) | ✅ | ❌ | ❌ | ❌ |
| Set the room's theme (`set-room-theme`) | without a screen | ❌ | ❌ | ✅ |
| Counts in the progress and the results | ✅ | ✅ | ❌ | ❌ |

A host who does not want to vote switches to spectator, like anyone else.

Most of these go through one check in `src/store/rooms.js`:

```javascript
export function canControlRoom(room, socketId) {
  if (!room) return false;
  return room.masterId === socketId || Boolean(room.displays?.has(socketId));
}
```

This gives a screen no more power than the room code already does, because anyone who joins can take the host role. The room code is what protects a room.

## Who counts as a voter

`eligibleVoters()` in `public/js/utils/stats.js` decides who the round is waiting for. The progress bar and the server's auto-reveal both use it, so they always agree.

Everyone with a seat counts, except:

- spectators
- people who are offline and have not voted, because otherwise one locked phone would hold up the round

Someone who voted and then dropped off still counts.

After the reveal, a voter without a card can still add one. `addLateVote()` in `voteHandlers.js` refuses to change a card that is already on the table.

## Presenter screens

A screen uses `watch-room` instead of `join-room`. Its connection goes into `room.displays`, never into `room.participants`. That is why it stays out of every count without special checks, and why several screens on one room cause no trouble. A screen that reloads can briefly be counted twice, which does no harm.

A screen gets the same room state as everyone else, without any votes until the reveal. See [Keeping votes hidden](./architecture.md#keeping-votes-hidden).

## Who becomes host

Creating a room takes no name and gives nobody a seat, so a new room has no host.

- **With a presenter screen**, joining never makes you host. Otherwise the first phone to scan the QR code would get controls it did not ask for. Take the role in the options if you want to run the session from your phone.
- **Without a screen**, the first person to join becomes host.

[Room lifecycle](./lifecycle.md#when-the-host-drops-off) describes what happens when the host or the last screen leaves. If a screen removes the host, the room has no host until someone takes the role.

## How the server recognises you

A new connection has a new socket id, so the server needs another way to recognise someone who comes back. It uses a random 128-bit token (`src/utils/sessionToken.js`):

- The server creates it on the first `join-room` and sends it in `room-joined`.
- The browser keeps it in `localStorage` as `scrum_token_<ROOMID>` and sends it with every later join.
- Only its owner ever receives it. It is not in the room state.
- `room.masterToken` is the token of the current host. A returning client with that token gets the role back, as long as no host is present.

A client without a known token is a new participant and inherits nothing.

Names cannot do this job, because two people can have the same one and anyone can type the host's. A second Jan is shown as "Jan 2" (`uniqueName()` in `roomHandlers.js`), but only to tell them apart on screen.

Anyone with the room code can still join and openly take the host role. The token only prevents someone from quietly taking over another person's seat.
